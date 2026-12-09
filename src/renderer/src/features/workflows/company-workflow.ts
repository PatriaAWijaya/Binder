import type {
  CompanyDivisionRow,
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
 * W2 adds one node per active division (R2, K1 option A): a division is a visual
 * container on the same canvas, not a step of the run, so it is kind `shape`
 * (an annotation kind: a run never goes through it), a rectangle whose text is
 * the division name, with no edge. Its geometry belongs to the sync: the node is
 * a header band laid above its members on every sync, from their agent positions.
 * The band is 128 px tall and as wide as the member column, so the centred shape
 * text (the division name) stays visible instead of hiding behind a member card
 * (W2 lab finding; the first shape surrounded the members and its text sat in the
 * middle of the box, covered by the member cards). A proposal that is still pending
 * never reaches this graph (K5): the graph is built from `org()` and `divisions()`
 * only, and proposals live in `org_proposal`, which neither read returns.
 *
 * Identification is a deterministic title plus a graph-signature fallback, so a
 * rename does not lose the workflow. The worst case (title renamed AND graph
 * reshaped past recognition) only makes a second company workflow; the old one
 * stays as an ordinary manual workflow, with no data lost.
 */

/** The id of the node of one agent. Stable across syncs, so a move survives. */
export const companyAgentNodeId = (agentId: string) => `company-agent-${agentId}`;
/** The id of the node of one division. Stable across syncs, so a move survives. */
export const companyDivisionNodeId = (divisionId: string) => `company-division-${divisionId}`;
/** The id of the edge of one reporting line. */
export const companyEdgeId = (fromAgentId: string, toAgentId: string) => `company-edge-${fromAgentId}-${toAgentId}`;

/** The width of an agent node on the canvas, and the pitch of the layout grid. */
const NODE_WIDTH = 304;
const COLUMN_PITCH = 360;
const ROW_PITCH = 320;
const LAYOUT_PAD = 60;
/** The padding of a division band around its members' column, and the height of one agent node. */
const DIVISION_PAD_X = 28;
const AGENT_NODE_HEIGHT = 192;
/** The height of a division header band: it fills the gap between two agent rows exactly. */
const DIVISION_BAND_HEIGHT = 128;
/** The size of a division box with no members yet: a band-shaped box, so it stays visible. */
const DIVISION_EMPTY_WIDTH = 208;
const DIVISION_EMPTY_HEIGHT = DIVISION_BAND_HEIGHT;

/** The divisions that become nodes: every division that is not archived. */
function workflowDivisions(divisions: readonly CompanyDivisionRow[]): CompanyDivisionRow[] {
  return divisions.filter((division) => division.status === "active");
}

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

/** The division id of a company division node, or null when the node is not one. */
function nodeDivisionId(node: WorkflowNode): string | null {
  if (!node.id.startsWith("company-division-")) return null;
  return node.id.slice("company-division-".length);
}

/** The box of one division node: its place and its size on the canvas. */
interface DivisionBox {
  at: { x: number; y: number };
  size: { width: number; height: number };
}

/**
 * Lays the division bands out above their members. A division with members gets a
 * header band as wide as its member column, 128 px tall, directly above the top
 * member row; a division with no members yet gets the default band-shaped box in
 * a row below the agent forest, so it is still visible. The band never overlaps a
 * member row: in the forest layout its top edge meets the bottom of the row above
 * (the row gap is exactly the band height). When the members sit on the top row
 * (kept places from before their reporting lines were set), the band lands above
 * y 0; the canvas fit includes it, so the name stays visible.
 */
function layoutDivisionBoxes(
  org: CompanyOrg,
  divisions: readonly CompanyDivisionRow[],
  positions: Map<string, { x: number; y: number }>,
): Map<string, DivisionBox> {
  const agents = workflowAgents(org);
  const boxes = new Map<string, DivisionBox>();
  const forestBottom =
    agents.length === 0
      ? LAYOUT_PAD
      : Math.max(...agents.map((agent) => (positions.get(agent.agentId)?.y ?? LAYOUT_PAD) + AGENT_NODE_HEIGHT));
  let emptyIndex = 0;
  for (const division of divisions) {
    const members = agents.filter((agent) => agent.divisionId === division.id);
    if (members.length === 0) {
      boxes.set(division.id, {
        at: { x: LAYOUT_PAD + emptyIndex * (DIVISION_EMPTY_WIDTH + 48), y: forestBottom + 64 },
        size: { width: DIVISION_EMPTY_WIDTH, height: DIVISION_EMPTY_HEIGHT },
      });
      emptyIndex += 1;
      continue;
    }
    const left = Math.min(...members.map((agent) => positions.get(agent.agentId)?.x ?? LAYOUT_PAD));
    const right = Math.max(...members.map((agent) => (positions.get(agent.agentId)?.x ?? LAYOUT_PAD) + NODE_WIDTH));
    const top = Math.min(...members.map((agent) => positions.get(agent.agentId)?.y ?? LAYOUT_PAD));
    boxes.set(division.id, {
      at: { x: left - DIVISION_PAD_X, y: top - DIVISION_BAND_HEIGHT },
      size: { width: right - left + 2 * DIVISION_PAD_X, height: DIVISION_BAND_HEIGHT },
    });
  }
  return boxes;
}

/** One division node: a rectangle shape whose text is the division name, with no edge. The shape is the header band above the members; its text is centred in the band. */
function divisionNode(division: CompanyDivisionRow, box: DivisionBox): WorkflowNode {
  return {
    id: companyDivisionNodeId(division.id),
    kind: "shape",
    at: box.at,
    size: box.size,
    fields: { shape: "rectangle", color: "ink", text: division.name },
  };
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

/** Builds the whole company graph from the org, from scratch. Division nodes come first, so they sit behind the agent nodes on the canvas. */
export function buildCompanyWorkflowGraph(
  org: CompanyOrg,
  divisions: readonly CompanyDivisionRow[] = [],
): WorkflowGraph {
  const agents = workflowAgents(org);
  const positions = layoutCompanyAgents(org);
  const active = workflowDivisions(divisions);
  const boxes = layoutDivisionBoxes(org, active, positions);
  const ids = new Set(agents.map((agent) => agent.agentId));
  const nodes: WorkflowNode[] = [
    ...active.map((division) =>
      divisionNode(
        division,
        boxes.get(division.id) ?? {
          at: { x: LAYOUT_PAD, y: LAYOUT_PAD },
          size: { width: DIVISION_EMPTY_WIDTH, height: DIVISION_EMPTY_HEIGHT },
        },
      ),
    ),
    ...agents.map(
      (agent): WorkflowNode => ({
        id: companyAgentNodeId(agent.agentId),
        kind: "agent",
        at: positions.get(agent.agentId) ?? { x: LAYOUT_PAD, y: LAYOUT_PAD },
        fields: { agentId: agent.agentId, task: "" },
      }),
    ),
  ];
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
 *
 * Division nodes (W2) are reconciled the same way, except their geometry
 * belongs to the sync: a division header band is laid above its members on every
 * sync, from the members' places as they stand on the canvas — never from the
 * fresh forest layout, which no longer matches the kept places once a
 * reporting line changes. Its text follows the division name on a rename,
 * and a division that was archived goes away. A shape the person changed
 * (its colour or its outline) keeps that change; only its text, place and
 * size are owned here. Division nodes sit first in the node list, behind the
 * agent nodes.
 */
export function syncCompanyWorkflowGraph(
  graph: WorkflowGraph,
  org: CompanyOrg,
  divisions: readonly CompanyDivisionRow[],
): { graph: WorkflowGraph; changed: boolean } {
  const agents = workflowAgents(org);
  const ids = new Set(agents.map((agent) => agent.agentId));
  const active = workflowDivisions(divisions);
  const activeIds = new Set(active.map((division) => division.id));
  // The agent nodes first: the ones that stay keep their place, and new agents
  // get a fresh slot from the forest layout. A division band is then laid above
  // the agent nodes as they ARE on the canvas — never above the fresh
  // forest layout, which no longer matches the kept places once a reporting
  // line changes (the sync keeps agent places by design, T1).
  const keptNodes: WorkflowNode[] = [];
  const keptAgentIds = new Set<string>();
  const keptDivisionIds = new Set<string>();
  const keptManualNodes: WorkflowNode[] = [];
  for (const node of graph.nodes) {
    const agentId = nodeAgentId(node);
    if (agentId !== null) {
      if (!ids.has(agentId)) continue;
      keptNodes.push(node);
      keptAgentIds.add(agentId);
      continue;
    }
    if (nodeDivisionId(node) !== null) continue;
    keptManualNodes.push(node);
  }
  const positions = layoutCompanyAgents(org);
  const taken = new Set([...keptNodes, ...keptManualNodes].map((node) => `${node.at.x}:${node.at.y}`));
  const effectivePositions = new Map<string, { x: number; y: number }>();
  for (const node of keptNodes) {
    const agentId = nodeAgentId(node);
    if (agentId === null) continue;
    effectivePositions.set(agentId, { x: node.at.x, y: node.at.y });
  }
  const newAgentNodes: WorkflowNode[] = [];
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
    effectivePositions.set(agent.agentId, at);
    newAgentNodes.push({
      id: companyAgentNodeId(agent.agentId),
      kind: "agent",
      at,
      fields: { agentId: agent.agentId, task: "" },
    });
  }
  const boxes = layoutDivisionBoxes(org, active, effectivePositions);
  const divisionNodes: WorkflowNode[] = [];
  for (const node of graph.nodes) {
    const divisionId = nodeDivisionId(node);
    if (divisionId === null) continue;
    if (!activeIds.has(divisionId)) continue;
    const division = active.find((entry) => entry.id === divisionId);
    const box = boxes.get(divisionId);
    if (division === undefined || box === undefined) continue;
    divisionNodes.push({
      ...node,
      at: box.at,
      size: box.size,
      fields: { ...node.fields, text: division.name },
    });
    keptDivisionIds.add(divisionId);
  }
  for (const division of active) {
    if (keptDivisionIds.has(division.id)) continue;
    const box = boxes.get(division.id);
    if (box === undefined) continue;
    divisionNodes.push(divisionNode(division, box));
  }
  const expected = expectedCompanyEdges(org);
  const keptEdges = graph.edges.filter((edge) => !edge.id.startsWith("company-edge-"));
  const next: WorkflowGraph = {
    nodes: [...divisionNodes, ...keptNodes, ...keptManualNodes, ...newAgentNodes],
    edges: [...keptEdges, ...expected],
    strokes: graph.strokes,
  };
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
 * then makes a fresh one instead of touching it. Division nodes (W2) do not
 * affect this check: they carry no edge and are not agent nodes.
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

/** What `ensureCompanyWorkflow` needs: the workflows API, the org, the divisions, and the title. */
export interface CompanyWorkflowDeps {
  listWorkflows: () => Promise<readonly WorkflowSummary[]>;
  getWorkflow: (workflowId: string) => Promise<WorkflowDetail>;
  createWorkflow: (input: { title: string; graph?: WorkflowGraph }) => Promise<WorkflowDetail>;
  saveGraph: (input: { workflowId: string; baseRevision: number; graph: WorkflowGraph }) => Promise<WorkflowSaveResult>;
  readOrg: () => Promise<CompanyOrg>;
  readDivisions: () => Promise<readonly CompanyDivisionRow[]>;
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
  const divisions = await deps.readDivisions();
  const summaries = await deps.listWorkflows();
  const byTitle = findCompanyWorkflowId(summaries, deps.title);
  if (byTitle !== undefined) {
    const detail = await deps.getWorkflow(byTitle);
    const synced = syncCompanyWorkflowGraph(detail.graph, org, divisions);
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
    const synced = syncCompanyWorkflowGraph(detail.graph, org, divisions);
    if (synced.changed) {
      await deps.saveGraph({ workflowId: summary.id, baseRevision: detail.revision, graph: synced.graph });
    }
    return summary.id;
  }
  const created = await deps.createWorkflow({ title: deps.title, graph: buildCompanyWorkflowGraph(org, divisions) });
  return created.summary.id;
}
