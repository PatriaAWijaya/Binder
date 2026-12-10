import type {
  AgentTask,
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
 * W3 adds one node per task of an agent (R3, K2 option B): a task is a node of
 * kind `task` below its agent, with an edge from the agent node to it. The task
 * runs in its own thread, and a run through the node runs the task as a step of
 * the run, in sequence: the run starts the task's next turn and waits for its
 * outcome, and the nodes after it only start when the task is done (five-verdict
 * gate fix, 10 Dec 2026; the run engine owns this, `workflows.ts` `runTaskStep`).
 * Its geometry belongs to the sync, as the division bands do: the nodes sit below
 * their agent in the agent's column, and the agents below shift down when a
 * task block grows. A task that closed keeps its node with its final status
 * (K6); the canvas hides completed ones only while its filter is on. A task
 * the person made by hand is a manual node, as any other kind is, and the sync
 * leaves it alone. The graph reads real tasks only, never `org_proposal`.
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
/** The id of the node of one task. Stable across syncs, so a move survives. */
export const companyTaskNodeId = (taskId: string) => `company-task-${taskId}`;
/** The id of the edge from an agent to one of its tasks. */
export const companyTaskEdgeId = (agentId: string, taskId: string) => `company-task-edge-${agentId}-${taskId}`;

/**
 * The blocked thresholds of the live control (R4, K3). W4 reads them here.
 * All three are decided (K3, five-verdict gate fix, 10 Dec 2026): `queued` past
 * 24 hours was decided 8 Dec 2026, and `failedInRow` 2 and `waitingForUserMs`
 * 48 hours were decided by Patria's delegation of 10 Dec 2026 14:59 WIB. They
 * stay configuration, not code constants: change them here and the control
 * follows without a rebuild.
 */
export const COMPANY_TASK_BLOCKED = {
  /** A task that waits in the queue longer than this is blocked (decided, K3). */
  queuedMs: 24 * 60 * 60 * 1000,
  /** A task that fails this many times in a row is blocked (decided, K3). */
  failedInRow: 2,
  /** A task that waits for an answer from the user longer than this is blocked (decided, K3). */
  waitingForUserMs: 48 * 60 * 60 * 1000,
} as const;

/** The status a task node shows. */
export type CompanyTaskStatus = "running" | "queued" | "idle" | "completed" | "failed" | "interrupted" | "closed";

/**
 * The status of one task: what it does now, else what its last turn did. A task
 * whose turn ended keeps that outcome on the node while it stays open, so a
 * failed turn shows "Tidak berhasil" with its reason without waiting for the
 * user to close the task (W3 lab finding: a turn that fails leaves the task
 * `idle` with outcome `failed`, not `closed`). A task that closed before its
 * first turn ran has no outcome, so it shows `closed`. This differs from the
 * org page summary (D23) on purpose: the summary counts buckets, and only a
 * closed task counts as completed or failed there, while the node names one
 * task's latest result.
 */
export function companyTaskStatusOf(task: AgentTask): CompanyTaskStatus {
  if (task.state === "running") return "running";
  if (task.state === "queued") return "queued";
  if (task.outcome === "completed") return "completed";
  if (task.outcome === "failed") return "failed";
  if (task.outcome === "interrupted") return "interrupted";
  if (task.state === "closed") return "closed";
  return "idle";
}

/** Whether a stored task-node status is final: the task is closed, so its fields never change again. */
function isFinalCompanyTaskStatus(status: unknown): boolean {
  return status === "completed" || status === "failed" || status === "interrupted" || status === "closed";
}

/** The fields of one task node, from the task itself. The error shows only when the task failed; the hold shows only while the task waits in the queue (W4, R4: the waiting reason is text, never colour alone). The running progress is NOT stored here: a progress event would rewrite the graph on every tick (W3). */
function taskNodeFields(task: AgentTask): WorkflowNode["fields"] {
  return {
    taskId: task.id,
    agentId: task.agentId,
    title: task.title,
    status: companyTaskStatusOf(task),
    error: task.outcome === "failed" ? (task.error ?? "") : "",
    hold: task.state === "queued" ? (task.hold ?? "") : "",
  };
}

/** The width of an agent node on the canvas, and the pitch of the layout grid. */
const NODE_WIDTH = 304;
const COLUMN_PITCH = 360;
const ROW_PITCH = 320;
const LAYOUT_PAD = 60;
/** The padding of a division band around its members' column, and the height of one agent node. */
const DIVISION_PAD_X = 28;
const AGENT_NODE_HEIGHT = 192;
/** The height of one task node, and the gaps around the task block below its agent. */
const TASK_NODE_HEIGHT = 176;
const TASK_NODE_TOP_GAP = 24;
const TASK_NODE_GAP = 16;
/** The gap between an agent's block (agent node plus its tasks) and the next row. */
const ROW_GAP = ROW_PITCH - AGENT_NODE_HEIGHT;

/** The height of the task block below one agent, from how many tasks it has. */
function taskBlockHeight(taskCount: number): number {
  if (taskCount === 0) return 0;
  return TASK_NODE_TOP_GAP + taskCount * TASK_NODE_HEIGHT + (taskCount - 1) * TASK_NODE_GAP;
}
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
  taskCounts: ReadonlyMap<string, number> = new Map(),
): Map<string, DivisionBox> {
  const agents = workflowAgents(org);
  const boxes = new Map<string, DivisionBox>();
  const forestBottom =
    agents.length === 0
      ? LAYOUT_PAD
      : Math.max(
          ...agents.map(
            (agent) =>
              (positions.get(agent.agentId)?.y ?? LAYOUT_PAD) +
              AGENT_NODE_HEIGHT +
              taskBlockHeight(taskCounts.get(agent.agentId) ?? 0),
          ),
        );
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

/** Lays the reporting forest out with workflow-scale constants. A row sits below the
 * task blocks of the row above it, so a task block never covers the next row. */
function layoutCompanyAgents(
  org: CompanyOrg,
  taskCounts: ReadonlyMap<string, number> = new Map(),
): Map<string, { x: number; y: number }> {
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
      place(
        child,
        childLeft,
        top + AGENT_NODE_HEIGHT + taskBlockHeight(taskCounts.get(node.node.agentId) ?? 0) + ROW_GAP,
      );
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
  tasksByAgent: ReadonlyMap<string, readonly AgentTask[]> = new Map(),
): WorkflowGraph {
  const agents = workflowAgents(org);
  const taskCounts = new Map([...tasksByAgent].map(([agentId, tasks]) => [agentId, tasks.length]));
  const positions = layoutCompanyAgents(org, taskCounts);
  const active = workflowDivisions(divisions);
  const boxes = layoutDivisionBoxes(org, active, positions, taskCounts);
  const ids = new Set(agents.map((agent) => agent.agentId));
  const taskNodes: WorkflowNode[] = [];
  for (const agent of agents) {
    const tasks = tasksByAgent.get(agent.agentId) ?? [];
    const at = positions.get(agent.agentId) ?? { x: LAYOUT_PAD, y: LAYOUT_PAD };
    tasks.forEach((task, index) => {
      taskNodes.push({
        id: companyTaskNodeId(task.id),
        kind: "task",
        at: { x: at.x, y: at.y + AGENT_NODE_HEIGHT + TASK_NODE_TOP_GAP + index * (TASK_NODE_HEIGHT + TASK_NODE_GAP) },
        size: { width: NODE_WIDTH, height: TASK_NODE_HEIGHT },
        fields: taskNodeFields(task),
      });
    });
  }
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
    ...taskNodes,
  ];
  const edges: WorkflowEdge[] = [
    ...agents
      .filter(
        (agent): agent is CompanyOrg["agents"][number] & { reportsToAgentId: string } =>
          agent.reportsToAgentId !== null && !agent.unplaced && ids.has(agent.reportsToAgentId),
      )
      .map(
        (agent): WorkflowEdge => ({
          id: companyEdgeId(agent.reportsToAgentId, agent.agentId),
          from: companyAgentNodeId(agent.reportsToAgentId),
          to: companyAgentNodeId(agent.agentId),
          type: "text",
        }),
      ),
    ...agents.flatMap((agent) =>
      (tasksByAgent.get(agent.agentId) ?? []).map(
        (task): WorkflowEdge => ({
          id: companyTaskEdgeId(agent.agentId, task.id),
          from: companyAgentNodeId(agent.agentId),
          to: companyTaskNodeId(task.id),
          type: "text",
        }),
      ),
    ),
  ];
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
 *
 * Task nodes (W3) are reconciled the same way, except their geometry belongs
 * to the sync too: a task node sits below its agent in the agent's column, in
 * snapshot order, and the agents below shift down when a task block grows, so
 * a task block never covers the next row. A task node whose status is final
 * stays when its task leaves the snapshot (K6 full retention, five-verdict
 * gate fix, 10 Dec 2026); a task node with a live status that left the snapshot
 * names a deleted task and goes, and a task node whose agent left goes with it.
 * When the read of one agent failed, that agent has no entry in `tasksByAgent`:
 * its task nodes are kept as they are, never deleted on a failed read. Task edges
 * (id prefix `company-task-edge-`) are rewritten with the reporting edges; the person
 * added by hand is left alone.
 */
export function syncCompanyWorkflowGraph(
  graph: WorkflowGraph,
  org: CompanyOrg,
  divisions: readonly CompanyDivisionRow[],
  tasksByAgent: ReadonlyMap<string, readonly AgentTask[]> = new Map(),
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
    // A task node is rebuilt from the task list below on every sync, so it is
    // never kept here: keeping it would duplicate its id in the synced graph
    // (the rebuilt copy has the same id) and `saveGraph` would refuse the
    // graph as invalid on every sync after the first one (W3 lab finding).
    if (node.id.startsWith("company-task-")) continue;
    keptManualNodes.push(node);
  }
  // The tasks each agent shows, in snapshot order, plus the final-status nodes the
  // snapshot no longer names (K6 full retention). When the read of one agent
  // failed, that agent has no entry here: its task nodes are kept as they are,
  // never deleted on a failed read.
  const taskSpecs = new Map<string, { taskId: string; fields: WorkflowNode["fields"] }[]>();
  for (const agent of agents) {
    const tasks = tasksByAgent.get(agent.agentId);
    if (tasks === undefined) {
      taskSpecs.set(
        agent.agentId,
        graph.nodes
          .filter((node) => node.id.startsWith("company-task-") && node.fields.agentId === agent.agentId)
          .map((node) => ({ taskId: node.id.slice("company-task-".length), fields: node.fields })),
      );
      continue;
    }
    // The snapshot holds at most `INPUT_LIMITS.agentTasks` tasks, open first, so a
    // task outside it can only be closed or archived, and its fields never change
    // again: its node stays, with its stored fields, below the live ones. A node
    // with a live status outside the snapshot names a task that was deleted — an
    // open task always fits the snapshot — so it goes, and a deleted task leaves
    // no ghost.
    const seen = new Set(tasks.map((task) => task.id));
    const retained = graph.nodes
      .filter(
        (node) =>
          node.id.startsWith("company-task-") &&
          node.fields.agentId === agent.agentId &&
          !seen.has(node.id.slice("company-task-".length)) &&
          isFinalCompanyTaskStatus(node.fields.status),
      )
      .map((node) => ({ taskId: node.id.slice("company-task-".length), fields: node.fields }));
    taskSpecs.set(agent.agentId, [
      ...tasks.map((task) => ({ taskId: task.id, fields: taskNodeFields(task) })),
      ...retained,
    ]);
  }
  const taskCounts = new Map([...taskSpecs].map(([agentId, specs]) => [agentId, specs.length]));
  const positions = layoutCompanyAgents(org, taskCounts);
  const taken = new Set([...keptNodes, ...keptManualNodes].map((node) => `${node.at.x}:${node.at.y}`));
  // The task nodes of kept agents take their places too: a new agent never lands on one.
  for (const node of keptNodes) {
    const agentId = nodeAgentId(node);
    if (agentId === null) continue;
    const count = taskCounts.get(agentId) ?? 0;
    for (let index = 0; index < count; index += 1) {
      taken.add(
        `${node.at.x}:${node.at.y + AGENT_NODE_HEIGHT + TASK_NODE_TOP_GAP + index * (TASK_NODE_HEIGHT + TASK_NODE_GAP)}`,
      );
    }
  }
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
    const slotTaken = (place: { x: number; y: number }): boolean => {
      if (taken.has(`${place.x}:${place.y}`)) return true;
      const count = taskCounts.get(agent.agentId) ?? 0;
      for (let index = 0; index < count; index += 1) {
        if (
          taken.has(
            `${place.x}:${place.y + AGENT_NODE_HEIGHT + TASK_NODE_TOP_GAP + index * (TASK_NODE_HEIGHT + TASK_NODE_GAP)}`,
          )
        ) {
          return true;
        }
      }
      return false;
    };
    while (slotTaken(at) && shift < 100) {
      shift += 1;
      at = { x: wanted.x + shift * COLUMN_PITCH, y: wanted.y };
    }
    taken.add(`${at.x}:${at.y}`);
    const count = taskCounts.get(agent.agentId) ?? 0;
    for (let index = 0; index < count; index += 1) {
      taken.add(`${at.x}:${at.y + AGENT_NODE_HEIGHT + TASK_NODE_TOP_GAP + index * (TASK_NODE_HEIGHT + TASK_NODE_GAP)}`);
    }
    effectivePositions.set(agent.agentId, at);
    newAgentNodes.push({
      id: companyAgentNodeId(agent.agentId),
      kind: "agent",
      at,
      fields: { agentId: agent.agentId, task: "" },
    });
  }
  // Push-down: an agent below a task block shifts down until the row gap is
  // clear. The sweep runs top to bottom, and repeats until no agent moves, so
  // a shift that pushes one agent below another is settled in the next sweep.
  for (let pass = 0; pass < 10; pass += 1) {
    let moved = false;
    const ordered = [...effectivePositions.entries()].sort((a, b) => a[1].y - b[1].y || a[1].x - b[1].x);
    for (const [agentId] of ordered) {
      const current = effectivePositions.get(agentId);
      if (current === undefined) continue;
      let y = current.y;
      for (const [otherId, other] of effectivePositions) {
        if (otherId === agentId || other.y >= y) continue;
        if (other.x >= current.x + NODE_WIDTH || current.x >= other.x + NODE_WIDTH) continue;
        const clear = other.y + AGENT_NODE_HEIGHT + taskBlockHeight(taskCounts.get(otherId) ?? 0) + ROW_GAP;
        if (y < clear) y = clear;
      }
      if (y !== current.y) {
        effectivePositions.set(agentId, { x: current.x, y });
        moved = true;
      }
    }
    if (!moved) break;
  }
  const boxes = layoutDivisionBoxes(org, active, effectivePositions, taskCounts);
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
  // Task nodes: rebuilt below their agent on every sync, in snapshot order.
  const taskNodes: WorkflowNode[] = [];
  for (const agent of agents) {
    const at = effectivePositions.get(agent.agentId) ?? { x: LAYOUT_PAD, y: LAYOUT_PAD };
    (taskSpecs.get(agent.agentId) ?? []).forEach((spec, index) => {
      taskNodes.push({
        id: companyTaskNodeId(spec.taskId),
        kind: "task",
        at: { x: at.x, y: at.y + AGENT_NODE_HEIGHT + TASK_NODE_TOP_GAP + index * (TASK_NODE_HEIGHT + TASK_NODE_GAP) },
        size: { width: NODE_WIDTH, height: TASK_NODE_HEIGHT },
        fields: spec.fields,
      });
    });
  }
  const expected = expectedCompanyEdges(org);
  const keptEdges = graph.edges.filter(
    (edge) => !edge.id.startsWith("company-edge-") && !edge.id.startsWith("company-task-edge-"),
  );
  const taskEdges: WorkflowEdge[] = [];
  for (const agent of agents) {
    for (const spec of taskSpecs.get(agent.agentId) ?? []) {
      taskEdges.push({
        id: companyTaskEdgeId(agent.agentId, spec.taskId),
        from: companyAgentNodeId(agent.agentId),
        to: companyTaskNodeId(spec.taskId),
        type: "text",
      });
    }
  }
  const next: WorkflowGraph = {
    nodes: [
      ...divisionNodes,
      ...keptNodes.map((node) => {
        const agentId = nodeAgentId(node);
        const at = agentId === null ? undefined : effectivePositions.get(agentId);
        return at === undefined ? node : { ...node, at };
      }),
      ...keptManualNodes,
      ...newAgentNodes.map((node) => {
        const agentId = nodeAgentId(node);
        const at = agentId === null ? undefined : effectivePositions.get(agentId);
        return at === undefined ? node : { ...node, at };
      }),
      ...taskNodes,
    ],
    edges: [...keptEdges, ...expected, ...taskEdges],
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
  /** The tasks of one agent. A rejected read means the sync keeps that agent's task nodes as they are. */
  readTasks: (agentId: string) => Promise<readonly AgentTask[]>;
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
  // The tasks of every agent, read in parallel. A failed read leaves that
  // agent out of the map, and the sync keeps its task nodes as they are.
  const tasksByAgent = new Map<string, readonly AgentTask[]>();
  await Promise.all(
    org.agents.map(async (agent) => {
      const tasks = await deps.readTasks(agent.agentId).catch(() => undefined);
      if (tasks !== undefined) tasksByAgent.set(agent.agentId, tasks);
    }),
  );
  const summaries = await deps.listWorkflows();
  const byTitle = findCompanyWorkflowId(summaries, deps.title);
  if (byTitle !== undefined) {
    const detail = await deps.getWorkflow(byTitle);
    const synced = syncCompanyWorkflowGraph(detail.graph, org, divisions, tasksByAgent);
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
    const synced = syncCompanyWorkflowGraph(detail.graph, org, divisions, tasksByAgent);
    if (synced.changed) {
      await deps.saveGraph({ workflowId: summary.id, baseRevision: detail.revision, graph: synced.graph });
    }
    return summary.id;
  }
  const created = await deps.createWorkflow({
    title: deps.title,
    graph: buildCompanyWorkflowGraph(org, divisions, tasksByAgent),
  });
  return created.summary.id;
}
