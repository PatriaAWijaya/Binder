import type { AgentTask, AgentWait, CompanyDivisionRow, CompanyOrg } from "@openbot/contracts/ipc";
import type { AgentRun } from "@openbot/contracts/ipc-agent-runs";
import type { AppTextKey } from "@openbot/i18n";
import type { SidebarAgentState } from "@openbot/ui/features/sidebar/sidebar-types";
import {
  COMPANY_TASK_BLOCKED,
  type CompanyTaskStatus,
  companyAgentNodeId,
  companyTaskNodeId,
  companyTaskStatusOf,
} from "./company-workflow";

/**
 * The live control of the company workflow (W4, R4): what each agent and task does now,
 * what is blocked, and what each division and the company add up to. This module is pure:
 * it derives every signal from the task snapshot, the agent states, the runs and the waits
 * the caller read. It reads nothing from the canvas nodes: the canvas hides completed
 * tasks and past-the-limit tasks (W3, render-only), so a blocked task must never be read
 * from what the canvas shows.
 *
 * Precedence of one agent: blocked beats working, working beats waiting, waiting beats idle.
 * An agent with no task at all is idle, and idle is never blocked: an agent that has nothing
 * to do is not an agent that is stuck (R4).
 *
 * The counts count one live unit once, so the count and the blocked list always agree: the task
 * signals, plus the agent-level signal only where no task signal already names the same work.
 * A failed run with no task is read as the agent's own chat only when the agent has no task at
 * all: the lab database shows every failed task turn spawns null-taskId retry runs, so with
 * tasks present that run is a task run read through the task, never twice.
 *
 * The blocked thresholds come from `COMPANY_TASK_BLOCKED`. All three are decided
 * (K3, five-verdict gate fix, 10 Dec 2026). The `draft` flag stays for a future
 * threshold that is not decided yet; no item rests on one now.
 */

/** The live signal of one agent: what the control shows for it. */
export type CompanyLiveKind = "working" | "waiting" | "blocked" | "idle";
/** The live signal of one task: what the control shows for it. */
export type CompanyTaskKind = "working" | "waiting" | "completed" | "blocked" | "idle";

/** One reason, as text: the label key plus the free text that names it. The text shows as-is. */
export interface CompanyLiveReason {
  key: AppTextKey;
  detail?: string | undefined;
}

/** One blocked thing: what, who, since when, and why. The HUD lists these, and a click focuses the node. */
export interface CompanyBlockedItem {
  /** The canvas node the HUD click focuses: a task node, or the agent node. */
  nodeId: string;
  agentId: string;
  taskId: string | null;
  /** What is blocked: the task title, the wait note, or the agent name. */
  what: string;
  agentName: string;
  /** When it started to wait or fail, ISO text, or null when no time is known. */
  since: string | null;
  reason: CompanyLiveReason;
  /** True when the reason rests on a threshold Patria has not decided yet (K3). No threshold is a draft now: all three K3 thresholds are decided. */
  draft: boolean;
}

/** The live signal of one task, with its status and its reason. */
export interface CompanyTaskSignal {
  task: AgentTask;
  status: CompanyTaskStatus;
  kind: CompanyTaskKind;
  reason: CompanyLiveReason | null;
  /** When the signal started, ISO text, or null when no time is known. */
  since: string | null;
  /** True when the signal rests on a threshold Patria has not decided yet (K3). No threshold is a draft now: all three K3 thresholds are decided. */
  draft: boolean;
}

/** One agent's wait that is not about one task: a question, an approval, a takeover, a limit, an open wait. */
export interface CompanyAgentWait {
  reason: CompanyLiveReason;
  /** When the wait started, ISO text, or null when no time is known. */
  since: string | null;
}

/** The live signal of one agent: its tasks, its own waits, and its blocked items. */
export interface CompanyAgentSignal {
  agentId: string;
  name: string;
  kind: CompanyLiveKind;
  tasks: CompanyTaskSignal[];
  waiting: CompanyAgentWait[];
  blocked: CompanyBlockedItem[];
}

/** The counts of one division or of the company: tasks by bucket. */
export interface CompanyLiveCounts {
  running: number;
  waiting: number;
  completed: number;
  failed: number;
}

/** The aggregate of one division: the counts of its members plus its short blocked list. */
export interface CompanyDivisionAggregate extends CompanyLiveCounts {
  divisionId: string;
  name: string;
  blocked: CompanyBlockedItem[];
  /** True when any member works now. */
  alive: boolean;
}

/** The whole live status: every agent, every division, the company counts, and the blocked list. */
export interface CompanyLiveStatus {
  agents: CompanyAgentSignal[];
  divisions: CompanyDivisionAggregate[];
  company: CompanyLiveCounts & {
    blocked: number;
    /** The agents with no task at all: idle, and shown as such, never as blocked. */
    agentsWithNoTask: number;
  };
  blocked: CompanyBlockedItem[];
  /** The task nodes that work now, for the canvas pulse. */
  workingTaskNodeIds: ReadonlySet<string>;
}

/** What the derivation reads. A missing runs or waits entry means the host cannot report them. */
export interface CompanyLiveInput {
  org: CompanyOrg;
  divisions: readonly CompanyDivisionRow[];
  tasksByAgent: ReadonlyMap<string, readonly AgentTask[]>;
  agentStates: Readonly<Record<string, SidebarAgentState>>;
  runsByAgent: ReadonlyMap<string, readonly AgentRun[] | null>;
  waitsByAgent: ReadonlyMap<string, readonly AgentWait[] | null>;
  /** Now, in milliseconds. The caller passes it so the thresholds are testable. */
  now: number;
}

/** The hold label of a queued task, or null when the task has no hold. */
export function companyTaskHoldKey(hold: AgentTask["hold"]): AppTextKey | null {
  switch (hold) {
    case "task-limit":
      return "workflow.task.hold.taskLimit";
    case "agent-restarting":
      return "workflow.task.hold.agentRestarting";
    case "usage-limit":
      return "workflow.task.hold.usageLimit";
    case "server-busy":
      return "workflow.task.hold.serverBusy";
    case "agent-busy":
      return "workflow.task.hold.agentBusy";
    case "one-turn":
      return "workflow.task.hold.oneTurn";
    default:
      return null;
  }
}

/** The age of an ISO time in milliseconds, or null when the time does not parse. */
function ageMs(iso: string | null, now: number): number | null {
  if (iso === null) return null;
  const at = Date.parse(iso);
  return Number.isFinite(at) ? now - at : null;
}

/**
 * How many runs of one task failed in a row, newest first. A run that succeeded breaks the
 * streak. Only the newest runs are read (the caller limits them), so a streak that started
 * before the read window reads short; the caller notes that limit.
 */
function failedRunsInRow(runs: readonly AgentRun[], taskId: string): number {
  let streak: number = 0;
  for (const run of [...runs].sort((left, right) => right.startedAt.localeCompare(left.startedAt))) {
    if (run.taskId !== taskId) continue;
    if (run.status === "failed" || run.status === "other") {
      streak += 1;
      continue;
    }
    break;
  }
  return streak;
}

/** The newest run of one agent that has no task (its own chat), or null when there is none. */
function newestOwnChatRun(runs: readonly AgentRun[]): AgentRun | null {
  const own = runs.filter((run) => run.taskId === null);
  if (own.length === 0) return null;
  return [...own].sort((left, right) => right.startedAt.localeCompare(left.startedAt))[0] ?? null;
}

/** The live signal of one task, from the task itself plus its runs. */
function taskSignal(task: AgentTask, runs: readonly AgentRun[] | null, now: number): CompanyTaskSignal {
  const status = companyTaskStatusOf(task);
  const base: Omit<CompanyTaskSignal, "kind" | "reason" | "since" | "draft"> = { task, status };
  if (status === "running") {
    return { ...base, kind: "working", reason: null, since: task.updatedAt, draft: false };
  }
  if (status === "completed") {
    return { ...base, kind: "completed", reason: null, since: task.closedAt ?? task.updatedAt, draft: false };
  }
  if (status === "failed" || status === "interrupted") {
    return {
      ...base,
      kind: "blocked",
      reason: { key: "workflow.company.blocked.taskFailed", detail: task.error ?? undefined },
      since: task.closedAt ?? task.updatedAt,
      draft: false,
    };
  }
  if (status === "queued") {
    const age = ageMs(task.createdAt, now);
    if (age !== null && age > COMPANY_TASK_BLOCKED.queuedMs) {
      return {
        ...base,
        kind: "blocked",
        reason: { key: "workflow.company.blocked.queuedTooLong" },
        since: task.createdAt,
        draft: false,
      };
    }
    const holdKey = companyTaskHoldKey(task.hold);
    return {
      ...base,
      kind: "waiting",
      reason: { key: holdKey ?? "conversation.tasks.state.queued" },
      since: task.createdAt,
      draft: false,
    };
  }
  // An open task whose last turn failed twice in a row is blocked even when its outcome does not
  // say so yet (decided threshold, K3). A task the outcome already marks failed is blocked above.
  if (runs !== null && failedRunsInRow(runs, task.id) >= COMPANY_TASK_BLOCKED.failedInRow) {
    return {
      ...base,
      kind: "blocked",
      reason: { key: "workflow.company.blocked.failedTwice" },
      since: task.updatedAt,
      draft: false,
    };
  }
  return { ...base, kind: "idle", reason: null, since: null, draft: false };
}

/** The blocked item of a blocked task signal. */
function blockedTaskItem(signal: CompanyTaskSignal, agentName: string): CompanyBlockedItem {
  return {
    nodeId: companyTaskNodeId(signal.task.id),
    agentId: signal.task.agentId,
    taskId: signal.task.id,
    what: signal.task.title,
    agentName,
    since: signal.since,
    reason: signal.reason ?? { key: "workflow.company.blocked.taskFailed" },
    draft: signal.draft,
  };
}

/** The waits of one agent that are not about one task, from its sidebar state and its open waits. */
function agentWaits(
  agentId: string,
  state: SidebarAgentState | undefined,
  waits: readonly AgentWait[] | null,
  now: number,
): { waiting: CompanyAgentWait[]; blocked: CompanyBlockedItem[] } {
  const waiting: CompanyAgentWait[] = [];
  const blocked: CompanyBlockedItem[] = [];
  // The sidebar state names the wait and its reason; the open waits name how long it lasts.
  if (state?.kind === "waiting") {
    const key =
      state.reason === "question"
        ? "conversation.tasks.state.waitingAnswer"
        : state.reason === "approval"
          ? "conversation.tasks.state.waitingApproval"
          : "workflow.company.waiting.takeover";
    waiting.push({ reason: { key, detail: state.detail ?? undefined }, since: null });
  }
  if (state?.kind === "limited") {
    // A limit whose reset time passed without recovery is blocked (R4); a limit that still waits
    // for its reset is waiting.
    if (state.resetsAt !== null && state.resetsAt < now) {
      blocked.push({
        nodeId: companyAgentNodeId(agentId),
        agentId,
        taskId: null,
        what: "",
        agentName: "",
        since: new Date(state.resetsAt).toISOString(),
        reason: { key: "workflow.company.blocked.limitNotRecovered" },
        draft: false,
      });
    } else {
      waiting.push({ reason: { key: "workflow.company.waiting.limited" }, since: null });
    }
  }
  for (const wait of waits ?? []) {
    const age = ageMs(wait.createdAt, now);
    const what = wait.note.trim() !== "" ? wait.note : wait.requestText;
    // A wait for an answer past 48 hours is blocked (decided threshold, K3).
    if (age !== null && age > COMPANY_TASK_BLOCKED.waitingForUserMs) {
      blocked.push({
        nodeId: companyAgentNodeId(agentId),
        agentId,
        taskId: null,
        what,
        agentName: "",
        since: wait.createdAt,
        reason: { key: "workflow.company.blocked.waitingTooLong", detail: wait.note || undefined },
        draft: false,
      });
    } else {
      waiting.push({
        reason: { key: "workflow.company.waiting.wait", detail: what },
        since: wait.createdAt,
      });
    }
  }
  return { waiting, blocked };
}

/** The live status of one company, from the snapshots the caller read. */
export function deriveCompanyLiveStatus(input: CompanyLiveInput): CompanyLiveStatus {
  const agents: CompanyAgentSignal[] = [];
  const blocked: CompanyBlockedItem[] = [];
  const workingTaskNodeIds = new Set<string>();
  const counts: CompanyLiveCounts = { running: 0, waiting: 0, completed: 0, failed: 0 };
  const agentCounts = new Map<string, CompanyLiveCounts & { alive: boolean }>();
  let agentsWithNoTask = 0;
  for (const agent of input.org.agents.filter((entry) => entry.status !== "terminated")) {
    const tasks = input.tasksByAgent.get(agent.agentId) ?? [];
    const runs = input.runsByAgent.get(agent.agentId) ?? null;
    const waits = input.waitsByAgent.get(agent.agentId) ?? null;
    const state = input.agentStates[agent.agentId];
    const taskSignals = tasks.map((task) => taskSignal(task, runs, input.now));
    const agentBlocked: CompanyBlockedItem[] = taskSignals
      .filter((signal) => signal.kind === "blocked")
      .map((signal) => blockedTaskItem(signal, agent.name));
    const own = agentWaits(agent.agentId, state, waits, input.now);
    // The agent name and the "what" of the agent-level items are filled here, where the name is known.
    for (const item of own.blocked) {
      item.agentName = agent.name;
      if (item.what === "") item.what = agent.name;
    }
    agentBlocked.push(...own.blocked);
    // A failed run in the agent's own chat blocks the agent, with the run's own error as the reason.
    // A run of a task is read through the task, never twice: the lab database shows every failed
    // task turn spawns null-taskId retry runs minutes after the task run, so a null-taskId run
    // only names the agent's own chat when the agent has no task at all.
    if (runs !== null && tasks.length === 0) {
      const ownRun = newestOwnChatRun(runs);
      if (ownRun !== null && (ownRun.status === "failed" || ownRun.status === "other")) {
        agentBlocked.push({
          nodeId: companyAgentNodeId(agent.agentId),
          agentId: agent.agentId,
          taskId: null,
          what: ownRun.summary ?? agent.name,
          agentName: agent.name,
          since: ownRun.completedAt ?? ownRun.startedAt,
          reason: { key: "workflow.company.blocked.runFailed", detail: ownRun.error ?? undefined },
          draft: false,
        });
      }
    }
    // The counts count one live unit once: the task signals, plus the agent-level signal only
    // where no task signal already names the same work. An agent that works on a task counts
    // through the task; an agent that works or waits with no task counts through itself. An
    // agent-level blocked item always counts: it is a distinct blocker the task signals do
    // not name, so the count and the blocked list always agree.
    const hasWorkingTask = taskSignals.some((signal) => signal.kind === "working");
    const hasWaitingTask = taskSignals.some((signal) => signal.kind === "waiting");
    const extraWorking = state?.kind === "working" && !hasWorkingTask;
    const extraWaiting = own.waiting.length > 0 && !hasWorkingTask && !hasWaitingTask;
    const agentCount: CompanyLiveCounts = {
      running: taskSignals.filter((signal) => signal.kind === "working").length + (extraWorking ? 1 : 0),
      waiting: taskSignals.filter((signal) => signal.kind === "waiting").length + (extraWaiting ? 1 : 0),
      completed: taskSignals.filter((signal) => signal.kind === "completed").length,
      // The agent's blocked list already holds its blocked tasks plus its agent-level items.
      failed: agentBlocked.length,
    };
    counts.running += agentCount.running;
    counts.waiting += agentCount.waiting;
    counts.completed += agentCount.completed;
    counts.failed += agentCount.failed;
    agentCounts.set(agent.agentId, { ...agentCount, alive: hasWorkingTask || extraWorking });
    for (const signal of taskSignals) {
      if (signal.kind === "working") {
        workingTaskNodeIds.add(companyTaskNodeId(signal.task.id));
      }
    }
    const working = taskSignals.some((signal) => signal.kind === "working") || state?.kind === "working";
    const waiting = taskSignals.some((signal) => signal.kind === "waiting") || own.waiting.length > 0;
    const kind: CompanyLiveKind =
      agentBlocked.length > 0 ? "blocked" : working ? "working" : waiting ? "waiting" : "idle";
    // "No task yet" names only the idle agents with no task: an agent with no task whose own
    // chat failed is blocked, not idle, and the blocked list names it.
    if (tasks.length === 0 && kind === "idle") agentsWithNoTask += 1;
    agents.push({
      agentId: agent.agentId,
      name: agent.name,
      kind,
      tasks: taskSignals,
      waiting: own.waiting,
      blocked: agentBlocked,
    });
    blocked.push(...agentBlocked);
  }
  const divisions: CompanyDivisionAggregate[] = input.divisions
    .filter((division) => division.status === "active")
    .map((division) => {
      const members = agents.filter(
        (agent) => input.org.agents.find((entry) => entry.agentId === agent.agentId)?.divisionId === division.id,
      );
      const memberCounts = members.map(
        (agent) => agentCounts.get(agent.agentId) ?? { running: 0, waiting: 0, completed: 0, failed: 0, alive: false },
      );
      const aggregate: CompanyDivisionAggregate = {
        divisionId: division.id,
        name: division.name,
        running: memberCounts.reduce((sum, count) => sum + count.running, 0),
        waiting: memberCounts.reduce((sum, count) => sum + count.waiting, 0),
        completed: memberCounts.reduce((sum, count) => sum + count.completed, 0),
        failed: memberCounts.reduce((sum, count) => sum + count.failed, 0),
        blocked: members.flatMap((agent) => agent.blocked),
        alive: memberCounts.some((count) => count.alive),
      };
      return aggregate;
    });
  // The blocked list reads oldest first, so the longest wait is on top.
  blocked.sort((left, right) => (left.since ?? "").localeCompare(right.since ?? ""));
  return {
    agents,
    divisions,
    company: { ...counts, blocked: blocked.length, agentsWithNoTask },
    blocked,
    workingTaskNodeIds,
  };
}
