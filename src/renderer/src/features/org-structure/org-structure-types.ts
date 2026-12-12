import { type AgentProviderRef, isAgentProviderRef } from "@openbot/contracts/agent-providers";
import type {
  AgentTask,
  CompanyDivisionRow,
  CompanyMemberRow,
  CompanyOrg,
  CompanyOrgRole,
  CompanyRow,
  OrgProposalRow,
} from "@openbot/contracts/ipc";
import type { AgentProfile } from "@openbot/ui/data";

/**
 * The task counts of one node (D23): running is `running`, waiting is `queued` (with a `hold`
 * reason when one is set), completed is `closed` + `completed`, failed is `closed` +
 * `failed`/`interrupted`. Anything else has no bucket: an `idle` agent with no task is not
 * counted as failed, and a task that closed without an outcome is not counted as completed.
 */
export interface OrgTaskSummary {
  running: number;
  waiting: number;
  completed: number;
  failed: number;
  total: number;
}

const EMPTY_TASK_SUMMARY: OrgTaskSummary = { running: 0, waiting: 0, completed: 0, failed: 0, total: 0 };

/** The D23 counts of one list of tasks. */
function summarizeTasks(tasks: readonly AgentTask[]): OrgTaskSummary {
  const summary: OrgTaskSummary = { ...EMPTY_TASK_SUMMARY };
  for (const task of tasks) {
    summary.total += 1;
    if (task.state === "running") summary.running += 1;
    else if (task.state === "queued") summary.waiting += 1;
    else if (task.state === "closed" && task.outcome === "completed") summary.completed += 1;
    else if (task.state === "closed" && (task.outcome === "failed" || task.outcome === "interrupted"))
      summary.failed += 1;
  }
  return summary;
}

/** Adds two summaries together, for a division or the CEO that aggregates its members. */
function addTaskSummaries(a: OrgTaskSummary, b: OrgTaskSummary): OrgTaskSummary {
  return {
    running: a.running + b.running,
    waiting: a.waiting + b.waiting,
    completed: a.completed + b.completed,
    failed: a.failed + b.failed,
    total: a.total + b.total,
  };
}

/** The status dot of a node: failed wins, then running, then completed, then nothing yet. */
export function taskSummaryTone(summary: OrgTaskSummary): "failed" | "running" | "completed" | "none" {
  if (summary.failed > 0) return "failed";
  if (summary.running > 0 || summary.waiting > 0) return "running";
  if (summary.completed > 0) return "completed";
  return "none";
}

/**
 * The model id without the provider prefix it already carries. Canonical model ids are
 * provider-prefixed (for example `opencode/beam-free`), so showing the provider next to
 * the full id repeats it (`opencode/opencode/beam-free`). The id is unchanged when it
 * carries no such prefix.
 */
export function modelIdWithoutProviderPrefix(provider: string | null, model: string): string {
  if (provider === null) return model;
  const prefix = `${provider}/`;
  return model.startsWith(prefix) ? model.slice(prefix.length) : model;
}

type OrgNodeKind = "agent" | "division";

/** One node of the organisation structure page (O1): an agent, or a division. */
export interface OrgStructureNode {
  /** `agent:<agentId>` or `division:<divisionId>`. */
  id: string;
  kind: OrgNodeKind;
  agentId: string | null;
  divisionId: string | null;
  name: string;
  /** The org role of an agent node, or null for a division node. */
  orgRole: CompanyOrgRole | null;
  /** The agent picture fields, so the card draws the same avatar as every other surface. */
  avatar: Pick<AgentProfile, "avatarSeed" | "avatarHue" | "avatarColor" | "avatarUrl"> | null;
  /** The model the card shows: the contract model for the CEO, the agent model otherwise. */
  model: string | null;
  provider: AgentProviderRef | null;
  isCeo: boolean;
  isHead: boolean;
  /** The parent node id, or null for the root (the CEO). */
  parentId: string | null;
  /** The agents this node aggregates: itself for an agent, its members for a division or the CEO. */
  memberAgentIds: string[];
  tasks: OrgTaskSummary;
  /** The division description, on division nodes only. */
  description: string | null;
  /** The head agent of a division, or null when none is assigned. */
  headAgentId: string | null;
  /** The display name of the division head, or null when none is assigned. */
  headName: string | null;
  /** The team of an agent member, from its membership row. */
  teamId: string | null;
  /** The membership row id of an agent node, for the detail panel. */
  createdAt: string | null;
  /** True while a proposal for this node waits for a decision: the card renders dimmed (D26). */
  pendingApproval: boolean;
  /** The proposal this node waits on, or null for a real node. */
  proposalId: string | null;
}

export interface OrgStructureInput {
  company: CompanyRow;
  org: CompanyOrg;
  divisions: readonly CompanyDivisionRow[];
  members: readonly CompanyMemberRow[];
  agents: readonly AgentProfile[];
  tasksByAgent: ReadonlyMap<string, readonly AgentTask[]>;
  /** The proposals of the company: unapproved ones draw as dimmed nodes (D26). */
  proposals?: readonly OrgProposalRow[];
}

export interface OrgStructureModel {
  /** The contracted CEO node, or null when the company has none. */
  ceo: OrgStructureNode | null;
  /** Every node the diagram draws, CEO first, then divisions, then agents. */
  nodes: OrgStructureNode[];
  /** The agents whose reporting line is a cycle, listed below the chart like the U2 chart does. */
  unplacedAgents: OrgStructureNode[];
}

/**
 * Builds the nodes of the organisation structure page from the data BINDER already has (O1).
 * The contracted CEO is the root. A division hangs under the CEO. An agent hangs under its
 * division when it has one, under the agent it reports to when it has one, and otherwise
 * directly under the CEO, so the diagram always has one root. Humans are not nodes here: the
 * task status (D23) is agent work, and people keep their own chart in Members. Teams are not
 * nodes either: the design adds only the division as a new node kind, and a team still shows
 * in the detail panel of its members.
 */
export function buildOrgStructure(input: OrgStructureInput): OrgStructureModel {
  const { company, org, divisions, members, agents } = input;
  const agentById = new Map(agents.map((agent) => [agent.id, agent] as const));
  const memberByAgentId = new Map(
    members.filter((row) => row.principalType === "agent").map((row) => [row.principalId, row] as const),
  );
  const placedAgents = org.agents.filter((node) => !node.unplaced);
  const activeDivisions = divisions.filter((division) => division.status === "active");
  const placedAgentIds = new Set(placedAgents.map((node) => node.agentId));

  const tasksOf = (agentId: string): OrgTaskSummary => summarizeTasks(input.tasksByAgent.get(agentId) ?? []);

  const ceoOrgNode = placedAgents.find(
    (node) => node.isContractedCeo && (company.ceoAgentId === undefined || company.ceoAgentId === node.agentId),
  );
  const ceoAgentId = ceoOrgNode?.agentId ?? null;
  const ceoId = ceoAgentId === null ? null : `agent:${ceoAgentId}`;

  const nodes: OrgStructureNode[] = [];
  const byId = new Map<string, OrgStructureNode>();
  const addNode = (node: OrgStructureNode): OrgStructureNode => {
    nodes.push(node);
    byId.set(node.id, node);
    return node;
  };

  let ceo: OrgStructureNode | null = null;
  if (ceoOrgNode && ceoAgentId !== null) {
    const profile = agentById.get(ceoAgentId);
    ceo = addNode({
      id: `agent:${ceoAgentId}`,
      kind: "agent",
      agentId: ceoAgentId,
      divisionId: null,
      name: ceoOrgNode.name,
      orgRole: "ceo",
      avatar: profile ?? null,
      model: ceoOrgNode.contractModel ?? profile?.model ?? company.ceoModel ?? null,
      provider: profile?.provider ?? null,
      isCeo: true,
      isHead: false,
      parentId: null,
      memberAgentIds: [],
      tasks: EMPTY_TASK_SUMMARY,
      description: null,
      headAgentId: null,
      headName: null,
      teamId: ceoOrgNode.teamId,
      createdAt: memberByAgentId.get(ceoAgentId)?.createdAt ?? null,
      pendingApproval: false,
      proposalId: null,
    });
  }

  const headByDivisionId = new Map<string, CompanyMemberRow>();
  for (const row of members) {
    if (row.principalType === "agent" && row.orgRole === "division_head" && row.divisionId !== null) {
      headByDivisionId.set(row.divisionId, row);
    }
  }
  const divisionNodes = new Map<string, OrgStructureNode>();
  for (const division of activeDivisions) {
    const head = headByDivisionId.get(division.id);
    const headName = head ? (placedAgents.find((node) => node.agentId === head.principalId)?.name ?? null) : null;
    const node = addNode({
      id: `division:${division.id}`,
      kind: "division",
      agentId: null,
      divisionId: division.id,
      name: division.name,
      orgRole: null,
      avatar: null,
      model: null,
      provider: null,
      isCeo: false,
      isHead: false,
      parentId: ceoId,
      memberAgentIds: [],
      tasks: EMPTY_TASK_SUMMARY,
      description: division.description,
      headAgentId: head?.principalId ?? null,
      headName,
      teamId: null,
      createdAt: division.createdAt,
      pendingApproval: false,
      proposalId: null,
    });
    divisionNodes.set(division.id, node);
  }

  const agentNodes = new Map<string, OrgStructureNode>();
  for (const orgNode of placedAgents) {
    if (orgNode.agentId === ceoAgentId) continue;
    const profile = agentById.get(orgNode.agentId);
    const member = memberByAgentId.get(orgNode.agentId);
    const divisionId = orgNode.divisionId;
    let parentId: string | null = null;
    if (divisionId !== null && divisionNodes.has(divisionId)) {
      parentId = `division:${divisionId}`;
    } else if (orgNode.reportsToAgentId !== null && placedAgentIds.has(orgNode.reportsToAgentId)) {
      parentId = `agent:${orgNode.reportsToAgentId}`;
    } else {
      parentId = ceoId;
    }
    const node = addNode({
      id: `agent:${orgNode.agentId}`,
      kind: "agent",
      agentId: orgNode.agentId,
      divisionId,
      name: orgNode.name,
      orgRole: member?.orgRole ?? null,
      avatar: profile ?? null,
      model: profile?.model ?? null,
      provider: profile?.provider ?? null,
      isCeo: false,
      isHead: member?.orgRole === "division_head",
      parentId,
      memberAgentIds: [orgNode.agentId],
      tasks: tasksOf(orgNode.agentId),
      description: null,
      headAgentId: null,
      headName: null,
      teamId: orgNode.teamId,
      createdAt: member?.createdAt ?? null,
      pendingApproval: false,
      proposalId: null,
    });
    agentNodes.set(orgNode.agentId, node);
  }

  // Unapproved proposals draw as dimmed nodes (D26): a division proposal is a division node
  // under the CEO, and a head proposal is an agent node under its division — the real division
  // when its proposal is approved, else the pending division node, else the CEO. A revision
  // replaces the proposal it names, so the old row no longer waits. Documents, jobdesks and
  // tasks are not nodes: the proposals panel shows them, and the CEO detail shows the approved
  // documents. Rejected proposals close, and so do their dependents, so they draw nothing.
  const openProposals = (input.proposals ?? []).filter((proposal) => {
    if (proposal.status !== "pending" && proposal.status !== "changes_requested") return false;
    return !(input.proposals ?? []).some((other) => other.previousProposalId === proposal.id);
  });
  const pendingDivisionNodes = new Map<string, OrgStructureNode>();
  for (const proposal of openProposals) {
    if (proposal.kind !== "division" || proposal.analysisDivisionId === null) continue;
    const headProposal = openProposals.find(
      (other) => other.kind === "head" && other.analysisDivisionId === proposal.analysisDivisionId,
    );
    const node = addNode({
      id: `proposal-division:${proposal.id}`,
      kind: "division",
      agentId: null,
      divisionId: null,
      name: proposal.title,
      orgRole: null,
      avatar: null,
      model: null,
      provider: null,
      isCeo: false,
      isHead: false,
      parentId: ceoId,
      memberAgentIds: [],
      tasks: EMPTY_TASK_SUMMARY,
      description: proposal.body,
      headAgentId: null,
      headName: headProposal?.title ?? null,
      teamId: null,
      createdAt: proposal.proposedAt,
      pendingApproval: true,
      proposalId: proposal.id,
    });
    pendingDivisionNodes.set(proposal.analysisDivisionId, node);
  }
  for (const proposal of openProposals) {
    if (proposal.kind !== "head" || proposal.analysisDivisionId === null) continue;
    const approvedDivision = (input.proposals ?? []).find(
      (other) =>
        other.kind === "division" &&
        other.analysisDivisionId === proposal.analysisDivisionId &&
        other.status === "approved",
    );
    const pendingDivision = pendingDivisionNodes.get(proposal.analysisDivisionId);
    const parentId =
      approvedDivision?.targetId !== undefined && approvedDivision.targetId !== null
        ? `division:${approvedDivision.targetId}`
        : (pendingDivision?.id ?? ceoId);
    addNode({
      id: `proposal-head:${proposal.id}`,
      kind: "agent",
      agentId: null,
      divisionId: approvedDivision?.targetId ?? null,
      name: proposal.title,
      orgRole: "division_head",
      avatar: null,
      model: proposal.targetModel,
      provider:
        proposal.targetProvider !== null && isAgentProviderRef(proposal.targetProvider)
          ? proposal.targetProvider
          : null,
      isCeo: false,
      isHead: true,
      parentId,
      memberAgentIds: [],
      tasks: EMPTY_TASK_SUMMARY,
      description: proposal.jobdesk,
      headAgentId: null,
      headName: null,
      teamId: null,
      createdAt: proposal.proposedAt,
      pendingApproval: true,
      proposalId: proposal.id,
    });
  }

  // A division aggregates its member agents, including its head. The CEO aggregates everyone.
  for (const node of nodes) {
    if (node.kind !== "agent" || node.agentId === null) continue;
    if (node.divisionId !== null) {
      const division = divisionNodes.get(node.divisionId);
      if (division && !division.memberAgentIds.includes(node.agentId)) division.memberAgentIds.push(node.agentId);
    }
  }
  for (const division of divisionNodes.values()) {
    let summary: OrgTaskSummary = { ...EMPTY_TASK_SUMMARY };
    for (const agentId of division.memberAgentIds) summary = addTaskSummaries(summary, tasksOf(agentId));
    division.tasks = summary;
  }
  if (ceo !== null) {
    ceo.memberAgentIds = [...agentNodes.keys(), ...(ceoAgentId !== null ? [ceoAgentId] : [])];
    let summary: OrgTaskSummary = { ...EMPTY_TASK_SUMMARY };
    for (const agentId of ceo.memberAgentIds) summary = addTaskSummaries(summary, tasksOf(agentId));
    ceo.tasks = summary;
  }

  const unplacedAgents = org.agents
    .filter((node) => node.unplaced)
    .map((orgNode) => {
      const profile = agentById.get(orgNode.agentId);
      return {
        id: `agent:${orgNode.agentId}`,
        kind: "agent" as const,
        agentId: orgNode.agentId,
        divisionId: orgNode.divisionId,
        name: orgNode.name,
        orgRole: memberByAgentId.get(orgNode.agentId)?.orgRole ?? null,
        avatar: profile ?? null,
        model: profile?.model ?? null,
        provider: profile?.provider ?? null,
        isCeo: false,
        isHead: false,
        parentId: null,
        memberAgentIds: [orgNode.agentId],
        tasks: tasksOf(orgNode.agentId),
        description: null,
        headAgentId: null,
        headName: null,
        teamId: orgNode.teamId,
        createdAt: memberByAgentId.get(orgNode.agentId)?.createdAt ?? null,
        pendingApproval: false,
        proposalId: null,
      } satisfies OrgStructureNode;
    });

  return { ceo, nodes, unplacedAgents };
}

export type OrgNodeTypeFilter = "all" | "agents" | "divisions";
export type OrgTaskFilter = "all" | "running" | "failed" | "completed";

export interface OrgVisibleFilter {
  query: string;
  type: OrgNodeTypeFilter;
  status: OrgTaskFilter;
}

/**
 * The nodes a filter shows, re-parented so the tree stays connected: a node that the filter
 * hides hands its visible children to its own visible parent (or to no parent, for a root).
 * A search keeps the matches and their ancestors; a status filter keeps the nodes that have
 * a task in that bucket and their ancestors. Filtering only hides the view, never the data.
 */
export function visibleOrgNodes(nodes: readonly OrgStructureNode[], filter: OrgVisibleFilter): OrgStructureNode[] {
  const byId = new Map(nodes.map((node) => [node.id, node] as const));
  const query = filter.query.trim().toLowerCase();
  const passesType = (node: OrgStructureNode): boolean => {
    if (filter.type === "agents") return node.kind === "agent";
    if (filter.type === "divisions") return node.kind === "division";
    return true;
  };
  const passesContent = (node: OrgStructureNode): boolean => {
    if (filter.status === "running" && node.tasks.running + node.tasks.waiting === 0) return false;
    if (filter.status === "failed" && node.tasks.failed === 0) return false;
    if (filter.status === "completed" && node.tasks.completed === 0) return false;
    if (query.length > 0) {
      const haystack = `${node.name} ${node.model ?? ""} ${node.orgRole ?? ""}`.toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    return true;
  };
  const visible = new Set<string>();
  for (const node of nodes) {
    if (!passesType(node) || !passesContent(node)) continue;
    visible.add(node.id);
    // Ancestors stay for context, but only when the type filter would show them: a division
    // never appears while the filter shows agents only, and the search keeps its own matches.
    let parentId = node.parentId;
    while (parentId !== null) {
      const parent = byId.get(parentId);
      if (!parent || !passesType(parent)) break;
      if (visible.has(parentId)) break;
      visible.add(parentId);
      parentId = parent.parentId;
    }
  }
  return nodes
    .filter((node) => visible.has(node.id))
    .map((node) => {
      let parentId = node.parentId;
      while (parentId !== null && !visible.has(parentId)) {
        parentId = byId.get(parentId)?.parentId ?? null;
      }
      return parentId === node.parentId ? node : { ...node, parentId };
    });
}
