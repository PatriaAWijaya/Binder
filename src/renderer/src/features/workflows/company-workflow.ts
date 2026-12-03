import type {
  CompanyOrg,
  WorkflowDetail,
  WorkflowEdge,
  WorkflowGraph,
  WorkflowNode,
  WorkflowSaveResult,
  WorkflowSummary,
} from "@openbot/contracts/ipc";
import { buildOrgForest } from "../servers/server-org-chart";

/**
 * The company workflow (T1): one ordinary workflow per company whose nodes are
 * the agents of the organisation, linked by their reporting lines. It lives in
 * the existing workflows system: no migration, no protocol change, no new table.
 * A node is kind `agent` with fields `agentId` and an empty `task` (the person
 * may type a task there and run it like any agent step). An edge is type `text`
 * from the manager node to the report node, which `WORKFLOW_PORTS` allows
 * (agent takes every port type in and sends `text` out).
 *
 * Identification is a deterministic title plus a graph-signature fallback, so a
 * rename does not lose the workflow. The worst case (title renamed AND graph
 * reshaped past recognition) only makes a second company workflow; the old one
 * stays as an ordinary manual workflow, with no data lost.
 */

/** The id of the node of one agent. Stable across syncs, so a move survives. */
export const companyAgentNodeId = (agentId: string) => `company-agent-${agentId}`;
/** The id of the edge of one reporting line. */
export const companyEdgeId = (fromAgentId: string, toAgentId: string) => `company-edge-${fromAgentId}-${toAgentId}`;

/** The width of an agent node on the canvas, and the pitch of the layout grid. */
const NODE_WIDTH = 304;
const COLUMN_PITCH = 360;
const ROW_PITCH = 320;
const LAYOUT_PAD = 60;

/** The agents of the org that become nodes: every agent that still exists. */
function workflowAgents(org: CompanyOrg) {
  return org.agents.filter((agent) => agent.status !== "terminated");
}

/** The agent id of a company node, or null when the node is not one. */
function nodeAgentId(node: WorkflowNode): string | null {
  if (!node.id.startsWith("company-agent-")) return null;
  const field = node.fields.agentId;
  return typeof field === "string" && field !== "" ? field : node.id.slice("company-agent-".length);
}

/** Lays the reporting forest out with workflow-scale constants. */
function layoutCompanyAgents(org: CompanyOrg): Map<string, { x: number; y: number }> {
  const agents = workflowAgents(org);
  const forest = buildOrgForest(
    agents,
    (agent) => agent.agentId,
    (agent) => (agent.unplaced ? null : agent.reportsToAgentId),
  );
  const positions = new Map<string, { x: number; y: number }>();
  const subtreeWidth = (node: { node: { agentId: string }; children: typeof forest }): number => {
    if (node.children.length === 0) return NODE_WIDTH;
    return node.children.reduce((sum, child) => sum + subtreeWidth(child), 0) + 56 * (node.children.length - 1);
  };
  const place = (node: { node: { agentId: string }; children: typeof forest }, left: number, top: number): void => {
    const width = subtreeWidth(node);
    positions.set(node.node.agentId, { x: left + (width - NODE_WIDTH) / 2, y: top });
    let childLeft = left;
    for (const child of node.children) {
      const childWidth = subtreeWidth(child);
      place(child, childLeft, top + ROW_PITCH);
      childLeft += childWidth + 56;
    }
  };
  let left = LAYOUT_PAD;
  for (const root of forest) {
    place(root, left, LAYOUT_PAD);
    left += subtreeWidth(root) + 56;
  }
  return positions;
}

/** Builds the whole company graph from the org, from scratch. */
export function buildCompanyWorkflowGraph(org: CompanyOrg): WorkflowGraph {
  const agents = workflowAgents(org);
  const positions = layoutCompanyAgents(org);
  const ids = new Set(agents.map((agent) => agent.agentId));
  const nodes: WorkflowNode[] = agents.map((agent) => ({
    id: companyAgentNodeId(agent.agentId),
    kind: "agent",
    at: positions.get(agent.agentId) ?? { x: LAYOUT_PAD, y: LAYOUT_PAD },
    fields: { agentId: agent.agentId, task: "" },
  }));
  const edges: WorkflowEdge[] = agents
    .filter(
      (agent): agent is CompanyOrg["agents"][number] & { reportsToAgentId: string } =>
        agent.reportsToAgentId !== null && !agent.unplaced && ids.has(agent.reportsToAgentId),
    )
    .map((agent) => ({
      id: companyEdgeId(agent.reportsToAgentId, agent.agentId),
      from: companyAgentNodeId(agent.reportsToAgentId),
      to: companyAgentNodeId(agent.agentId),
      type: "text",
    }));
  return { nodes, edges, strokes: [] };
}

/** The reporting edges of the org, as the company edges of a graph must be. */
function expectedCompanyEdges(org: CompanyOrg): WorkflowEdge[] {
  return buildCompanyWorkflowGraph(org).edges;
}

/**
 * Reconciles a company workflow graph with the org, keeping what the person
 * arranged: nodes that still belong keep their position and fields, nodes of
 * agents that left go away with their edges, new agents get a fresh slot, and
 * only the company edges (id prefix `company-edge-`) are rewritten. Edges and
 * nodes the person added by hand are left alone.
 */
export function syncCompanyWorkflowGraph(
  graph: WorkflowGraph,
  org: CompanyOrg,
): { graph: WorkflowGraph; changed: boolean } {
  const agents = workflowAgents(org);
  const ids = new Set(agents.map((agent) => agent.agentId));
  const positions = layoutCompanyAgents(org);
  const keptNodes: WorkflowNode[] = [];
  const keptAgentIds = new Set<string>();
  for (const node of graph.nodes) {
    const agentId = nodeAgentId(node);
    if (agentId === null) {
      keptNodes.push(node);
      continue;
    }
    if (!ids.has(agentId)) continue;
    keptNodes.push(node);
    keptAgentIds.add(agentId);
  }
  const taken = new Set(keptNodes.map((node) => `${node.at.x}:${node.at.y}`));
  for (const agent of agents) {
    if (keptAgentIds.has(agent.agentId)) continue;
    const wanted = positions.get(agent.agentId) ?? { x: LAYOUT_PAD, y: LAYOUT_PAD };
    let at = wanted;
    let shift = 0;
    while (taken.has(`${at.x}:${at.y}`) && shift < 100) {
      shift += 1;
      at = { x: wanted.x + shift * COLUMN_PITCH, y: wanted.y };
    }
    taken.add(`${at.x}:${at.y}`);
    keptNodes.push({
      id: companyAgentNodeId(agent.agentId),
      kind: "agent",
      at,
      fields: { agentId: agent.agentId, task: "" },
    });
  }
  const expected = expectedCompanyEdges(org);
  const keptEdges = graph.edges.filter((edge) => !edge.id.startsWith("company-edge-"));
  const next: WorkflowGraph = { nodes: keptNodes, edges: [...keptEdges, ...expected], strokes: graph.strokes };
  const byId = (list: readonly { id: string }[]) => [...list].sort((left, right) => left.id.localeCompare(right.id));
  const changed =
    JSON.stringify({ n: byId(next.nodes), e: byId(next.edges) }) !==
    JSON.stringify({ n: byId(graph.nodes), e: byId(graph.edges) });
  return { graph: next, changed };
}

/** The workflow of the library whose title is the company workflow title. */
export function findCompanyWorkflowId(summaries: readonly WorkflowSummary[], title: string): string | undefined {
  return summaries.find((summary) => summary.title === title)?.id;
}

/**
 * Whether a graph is the company workflow of this org: it has at least one
 * company node, every company node names an agent that still exists, and its
 * company edges are exactly the reporting lines of the org. A graph the
 * person reshaped past this is not recognised, and `ensureCompanyWorkflow`
 * then makes a fresh one instead of touching it.
 */
export function isCompanyWorkflowGraph(graph: WorkflowGraph, org: CompanyOrg): boolean {
  const agents = workflowAgents(org);
  const ids = new Set(agents.map((agent) => agent.agentId));
  const companyNodes = graph.nodes.filter((node) => node.id.startsWith("company-agent-"));
  if (companyNodes.length === 0) return false;
  for (const node of companyNodes) {
    const agentId = nodeAgentId(node);
    if (agentId === null || !ids.has(agentId)) return false;
  }
  const expected = expectedCompanyEdges(org);
  const companyEdges = graph.edges.filter((edge) => edge.id.startsWith("company-edge-"));
  if (companyEdges.length !== expected.length) return false;
  const expectedIds = new Set(expected.map((edge) => edge.id));
  return companyEdges.every((edge) => expectedIds.has(edge.id));
}

/** What `ensureCompanyWorkflow` needs: the workflows API, the org, and the title. */
export interface CompanyWorkflowDeps {
  listWorkflows: () => Promise<readonly WorkflowSummary[]>;
  getWorkflow: (workflowId: string) => Promise<WorkflowDetail>;
  createWorkflow: (input: { title: string; graph?: WorkflowGraph }) => Promise<WorkflowDetail>;
  saveGraph: (input: { workflowId: string; baseRevision: number; graph: WorkflowGraph }) => Promise<WorkflowSaveResult>;
  readOrg: () => Promise<CompanyOrg>;
  title: string;
}

/**
 * Finds the company workflow of this company, or makes it: by title first,
 * then by graph signature over the most recent workflows, then by creating a
 * fresh one from the org. A workflow that exists is synced with the org
 * first (a changed graph is saved on its current revision). Answers the id.
 */
export async function ensureCompanyWorkflow(deps: CompanyWorkflowDeps): Promise<string> {
  const org = await deps.readOrg();
  const summaries = await deps.listWorkflows();
  const byTitle = findCompanyWorkflowId(summaries, deps.title);
  if (byTitle !== undefined) {
    const detail = await deps.getWorkflow(byTitle);
    const synced = syncCompanyWorkflowGraph(detail.graph, org);
    if (synced.changed) {
      await deps.saveGraph({ workflowId: byTitle, baseRevision: detail.revision, graph: synced.graph });
    }
    return byTitle;
  }
  const recent = [...summaries].sort((left, right) => right.updatedAt.localeCompare(left.updatedAt)).slice(0, 20);
  for (const summary of recent) {
    const detail = await deps.getWorkflow(summary.id).catch(() => undefined);
    if (detail === undefined) continue;
    if (!isCompanyWorkflowGraph(detail.graph, org)) continue;
    const synced = syncCompanyWorkflowGraph(detail.graph, org);
    if (synced.changed) {
      await deps.saveGraph({ workflowId: summary.id, baseRevision: detail.revision, graph: synced.graph });
    }
    return summary.id;
  }
  const created = await deps.createWorkflow({ title: deps.title, graph: buildCompanyWorkflowGraph(org) });
  return created.summary.id;
}
