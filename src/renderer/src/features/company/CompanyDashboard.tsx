import { providerDisplayName } from "@openbot/contracts/agent-providers";
import type {
  AgentTask,
  AgentTaskState,
  CompanyDivisionRow,
  CompanyMemberRow,
  CompanyRow,
  HostAnalytics,
  ServerAuditEntry,
} from "@openbot/contracts/ipc";
import { analyticsDate, analyticsRange } from "@openbot/contracts/ipc";
import { AGENT_RUNS_MAX_LIMIT, type AgentRun, type AgentRunsPage } from "@openbot/contracts/ipc-agent-runs";
import { SERVER_AUDIT_CAPABILITY } from "@openbot/contracts/team-protocol/server-audit-v1";
import type { AppTextKey, AppTranslate } from "@openbot/i18n";
import { Button, Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@openbot/ui";
import type { SidebarAgentState } from "@openbot/ui/features/sidebar/sidebar-types";
import { usageCost } from "@openbot/ui/features/usage/usage-format";
import { PageHeader } from "@openbot/ui/features/window/PageHeader";
import { useText } from "@openbot/ui/text";
import { createEffect, createMemo, createSignal, createStore, For, Show } from "solid-js";
import { useTurns } from "../../turns";
import { agentTasksPort } from "../agent-tasks/agent-tasks-port";
import { createAgentActivity } from "../agents/agent-activity";
import { useAgents } from "../agents/agents-context";
import { desktopCompanyOrgPort } from "../servers/company-org-port";
import { serverCanAdminister } from "../servers/server-capabilities";
import { useServers } from "../servers/servers-context";
import { usagePort } from "../usage/usage-port";
import { createPageHeaderFrame } from "../window/page-header-frame";
import { useWindowPage } from "../window/window-page-context";
import { ensureCompanyWorkflow } from "../workflows/company-workflow";
import { useCompany } from "./company-context";
import {
  buildDivisionModelChoices,
  ceoModelPairOf,
  divisionModelChoiceLabel,
  divisionModelKey,
  splitDivisionModelKey,
} from "./division-model-choices";

/** The 14 days the dashboard charts cover. */
const CHART_DAYS = 14;

/** The newest activity rows the dashboard shows. */
const ACTIVITY_LIMIT = 10;

/** The newest tasks the dashboard shows. */
const RECENT_TASKS_LIMIT = 8;

const AGENT_STATE_LABELS = {
  working: "company.dashboard.agentWorking",
  waiting: "company.dashboard.agentWaiting",
  limited: "company.dashboard.agentLimited",
  responded: "company.dashboard.agentResponded",
  unread: "company.dashboard.agentUnread",
  routine: "company.dashboard.agentRoutine",
} as const satisfies Record<SidebarAgentState["kind"], AppTextKey>;

const TASK_STATE_LABELS = {
  running: "company.dashboard.taskRunning",
  queued: "company.dashboard.taskQueued",
  idle: "company.dashboard.taskIdle",
  closed: "company.dashboard.taskClosed",
} as const satisfies Record<AgentTaskState, AppTextKey>;

const MEMBER_ROLE_LABELS = {
  admin: "server.role.admin",
  member: "server.role.member",
} as const satisfies Record<"admin" | "member", AppTextKey>;

const ACCESS_LEVEL_LABELS = {
  none: "server.agentAccess.level.none",
  view: "server.agentAccess.level.view",
  chat: "server.agentAccess.level.chat",
  manage: "server.agentAccess.level.manage",
} as const satisfies Record<"none" | "view" | "chat" | "manage", AppTextKey>;

type Translate = AppTranslate;

/** The report range for all agents: `analyticsRange` needs an agent id, so the dashboard keeps only
 * the dates it computes and sends no `agentId` at all. An empty `agentId` is rejected by the host
 * parser (`parseHostAnalyticsInput`), which is why the charts and Month Spend never loaded (B7fix). */
function hostRange(days: number): { startDate: string; endDate: string; timeZone: string } {
  const { startDate, endDate, timeZone } = analyticsRange("", days);
  return { startDate, endDate, timeZone };
}

/** One line of the Recent Activity feed: an audit change, or a task that closed. */
interface ActivityItem {
  at: string;
  text: string;
  meta: string;
  /** The task the row opens, when the row is about a task at all. Audit rows have none. */
  taskId?: string | null;
}

/**
 * Reads the runs of every agent of one company, newest first per agent (the 3.1 read route
 * `agent:list-runs`, limit 500 so a busy company does not cut the 14 day charts off at 200).
 * A page of null means the host cannot report runs (no `agent-runs` capability); a throw
 * means the read failed, and the dashboard shows no partial run data as if it were complete.
 */
async function loadRuns(
  serverId: string,
  agentIds: readonly string[],
): Promise<{ runs: AgentRun[] | null; failed: boolean; unavailable: boolean }> {
  const pages = await Promise.all(
    agentIds.map(
      (agentId): Promise<{ ok: boolean; page: AgentRunsPage | null }> =>
        window.openbot.agent
          .listRuns({ agentId, limit: AGENT_RUNS_MAX_LIMIT }, serverId)
          .then((page) => ({ ok: true, page }))
          .catch(() => ({ ok: false, page: null })),
    ),
  );
  if (pages.some((result) => !result.ok)) return { runs: [], failed: true, unavailable: false };
  if (pages.some((result) => result.page === null)) return { runs: null, failed: false, unavailable: true };
  return { runs: pages.flatMap((result) => result.page?.runs ?? []), failed: false, unavailable: false };
}

/**
 * The line of an audit change, in plain text (the audit panel renders the same keys with
 * styled keywords). The audit log holds no task completions and no cost entries, so those
 * come from the task list instead, below.
 */
export function auditLine(entry: ServerAuditEntry, t: Translate): string {
  const change = entry.change;
  const step = (from: string, to: string) => `${from} ${t("server.audit.to")} ${to}`;
  switch (change.kind) {
    case "member-joined":
      return t("server.audit.memberJoined", {
        member: change.member.name,
        role: t(MEMBER_ROLE_LABELS[change.role]),
      });
    case "member-removed":
      return entry.actor?.id === change.member.id
        ? t("server.audit.memberLeft", { member: change.member.name })
        : t("server.audit.memberRemoved", { member: change.member.name });
    case "member-role":
      return t("server.audit.memberRole", {
        member: change.member.name,
        change: step(t(MEMBER_ROLE_LABELS[change.from]), t(MEMBER_ROLE_LABELS[change.to])),
      });
    case "role-created":
      return t("server.audit.roleCreated", { role: change.role.name });
    case "role-renamed":
      return t("server.audit.roleRenamed", { change: step(change.from, change.to) });
    case "role-deleted":
      return t("server.audit.roleDeleted", { role: change.role.name });
    case "role-member": {
      const values = { member: change.member.name, role: change.role.name };
      return change.added ? t("server.audit.roleMemberAdded", values) : t("server.audit.roleMemberRemoved", values);
    }
    case "agent-level":
      return t("server.audit.agentLevel", {
        agent: change.agent.name,
        role: change.role?.name ?? t("server.roles.everyone"),
        change: step(t(ACCESS_LEVEL_LABELS[change.from]), t(ACCESS_LEVEL_LABELS[change.to])),
      });
    case "ceo-contracted":
      return t("server.audit.ceoContracted", {
        agent: change.agent.name,
        model: change.model,
        provider: change.provider,
      });
    case "org-direction-approved":
      return t("server.audit.orgDirectionApproved", { direction: change.direction.name });
    case "org-proposal-decided": {
      const proposal = change.proposal.name;
      if (change.decision === "approved") return t("server.audit.orgProposalApproved", { proposal });
      if (change.decision === "changes_requested") return t("server.audit.orgProposalChangesRequested", { proposal });
      return t("server.audit.orgProposalRejected", { proposal });
    }
  }
}

/** The 14 dates of the chart range, oldest first, in local `YYYY-MM-DD`. */
function chartDates(): string[] {
  const { startDate } = analyticsRange("", CHART_DAYS);
  const start = new Date(`${startDate}T12:00:00Z`);
  const dates: string[] = [];
  for (let day = 0; day < CHART_DAYS; day += 1) {
    const date = new Date(start);
    date.setUTCDate(date.getUTCDate() + day);
    dates.push(date.toISOString().slice(0, 10));
  }
  return dates;
}

interface DashboardLoad {
  company: CompanyRow | null;
  analyticsMonth: HostAnalytics | null;
  tasks: AgentTask[];
  runs: AgentRun[] | null;
  runsFailed: boolean;
  runsUnavailable: boolean;
  audit: ServerAuditEntry[] | null;
  auditFailed: boolean;
  auditUnavailable: boolean;
  loaded: boolean;
}

/**
 * The company dashboard (B7, D18, section 15.4): the active company only, from data BINDER
 * already has. The numbers are honest about their source: Month spend is an estimate from
 * `HostAnalytics`, never a bill; a budget of 0 shows as no budget; the charts cover the last
 * 14 days from the run records (`agent_runs`) and from task close times; Recent Activity is the
 * audit log plus the tasks that closed, because the audit log holds neither. Pending Approvals
 * counts the tasks that wait for someone else to finish (Q4-(a)): a task with an unanswered
 * `awaitedReplies` request, or a task whose thread holds a waiting approval. What BINDER
 * does not have is not drawn: no announcements, and a host that cannot report runs leaves the
 * run charts unavailable instead of inventing numbers.
 */
export function CompanyDashboard() {
  const text = useText();
  const { t, format, errorMessage } = text;
  const windowPage = useWindowPage();
  const { selectedCompany, hasUserCompany, createCompany } = useCompany();
  const { activeServer, localServerHidden, serversLoaded } = useServers();
  const { agentList } = useAgents();
  const { agentStates } = createAgentActivity();
  const { approvals } = useTurns();
  /**
   * The host hides by default (D30-D34): the dashboard title must not name it. With a
   * visible company the title names that company; without one it names the dashboard.
   */
  const hostHidden = () => localServerHidden() && selectedCompany()?.kind === "local";
  const headerFrame = createPageHeaderFrame();
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const [load, setLoad] = createStore<DashboardLoad>({
    company: null,
    analyticsMonth: null,
    tasks: [],
    runs: null,
    runsFailed: false,
    runsUnavailable: false,
    audit: null,
    auditFailed: false,
    auditUnavailable: false,
    loaded: false,
  });
  const [loadError, setLoadError] = createSignal<string | null>(null);
  /** True while the company workflow is being made or found. */
  const [companyWorkflowBusy, setCompanyWorkflowBusy] = createSignal(false);

  /** Opens the company workflow (T1): makes and syncs it first, then opens the Workflows page on it. */
  async function openCompanyWorkflow(): Promise<void> {
    const id = serverId();
    if (!id || companyWorkflowBusy()) return;
    setCompanyWorkflowBusy(true);
    try {
      const workflowId = await ensureCompanyWorkflow({
        listWorkflows: () => window.openbot.workflows.list(id),
        getWorkflow: (workflowId) => window.openbot.workflows.get(workflowId, id),
        createWorkflow: (input) => window.openbot.workflows.create(input, id),
        saveGraph: (input) => window.openbot.workflows.saveGraph(input, id),
        readOrg: () => desktopCompanyOrgPort(id).org(),
        readDivisions: () =>
          desktopCompanyOrgPort(id)
            .divisions()
            .then((list) => list.divisions),
        readTasks: (agentId) =>
          agentTasksPort(id)
            .listTasks(agentId)
            .then((snapshot) => snapshot.tasks),
        title: t("workflow.company.title", { company: activeServer()?.name ?? id }),
      });
      windowPage.openWorkflows(null, { serverId: id, workflowId });
    } catch {
      // A failed ensure still opens the Workflows page: the person sees the library as it is.
      windowPage.openWorkflows(null);
    } finally {
      setCompanyWorkflowBusy(false);
    }
  }

  const serverId = () => selectedCompany()?.id;
  const agentIds = () => agentList().map((agent) => agent.id);
  let generation = 0;

  /** Reads every dashboard source for one company. A source that fails leaves its section honest, never invented. */
  async function loadDashboard(id: string, ids: readonly string[]): Promise<void> {
    const request = ++generation;
    const monthDays = new Date().getDate();
    const [company, analyticsMonth, tasks, runs, audit] = await Promise.all([
      desktopCompanyOrgPort(id)
        .read()
        .catch(() => null),
      usagePort()
        .agent.getHostAnalytics(hostRange(monthDays), id)
        .catch(() => null),
      Promise.all(
        ids.map((agentId) =>
          agentTasksPort(id)
            .listTasks(agentId)
            .then((snapshot) => snapshot.tasks)
            .catch((): AgentTask[] => []),
        ),
      ).then((lists) => lists.flat()),
      loadRuns(id, ids),
      (async () => {
        const server = activeServer();
        if (!server || !serverCanAdminister(server, SERVER_AUDIT_CAPABILITY))
          return { entries: null, failed: false, unavailable: true };
        try {
          const log = await window.openbot.hostAdmin.getAuditLog(id);
          return { entries: log.entries, failed: false, unavailable: false };
        } catch {
          return { entries: null, failed: true, unavailable: false };
        }
      })(),
    ]);
    if (request !== generation) return;
    setLoad((draft) => {
      draft.company = company;
      draft.analyticsMonth = analyticsMonth;
      draft.tasks = tasks;
      draft.runs = runs.runs;
      draft.runsFailed = runs.failed;
      draft.runsUnavailable = runs.unavailable;
      draft.audit = audit.entries;
      draft.auditFailed = audit.failed;
      draft.auditUnavailable = audit.unavailable;
      draft.loaded = true;
    });
    setLoadError(null);
  }

  createEffect(
    () => ({ id: serverId(), agents: agentIds() }),
    ({ id, agents }) => {
      if (!id) return;
      setLoad((draft) => {
        draft.loaded = false;
      });
      void loadDashboard(id, agents).catch((caught: unknown) => {
        setLoadError(errorMessage(caught, t("company.dashboard.sectionUnavailable")));
      });
    },
  );

  const dates = createMemo(chartDates);
  const agentById = createMemo(() => new Map(agentList().map((agent) => [agent.id, agent] as const)));

  /** The agent states, counted honestly: a routine that failed has no bucket of its own. */
  const agentCounts = createMemo(() => {
    let running = 0;
    let waiting = 0;
    let paused = 0;
    for (const agent of agentList()) {
      const state = agentStates()[agent.id];
      if (!state) continue;
      if (state.kind === "working") running += 1;
      else if (state.kind === "waiting" || state.kind === "responded" || state.kind === "unread") waiting += 1;
      else if (state.kind === "limited") paused += 1;
      else if (state.kind === "routine" && state.phase === "running") running += 1;
      else if (state.kind === "routine" && state.phase === "queued") waiting += 1;
    }
    return { running, waiting, paused };
  });

  const taskCounts = createMemo(() => {
    let running = 0;
    let queued = 0;
    for (const task of load.tasks) {
      if (task.state === "running") running += 1;
      else if (task.state === "queued") queued += 1;
    }
    return { running, queued };
  });

  /**
   * The tasks that wait for someone else to finish (Q4-(a)): a task with an unanswered
   * `awaitedReplies` request, or a task whose thread holds a waiting approval. The approvals
   * are the active server's, which is the company the dashboard shows. Only the host on this
   * computer sends `awaitedReplies`; a joined server still counts through its approvals.
   */
  const pendingApprovalCount = createMemo(() => {
    const waitingThreads = new Set(approvals().map((approval) => `${approval.agentId}:${approval.threadId}`));
    let count = 0;
    for (const task of load.tasks) {
      if ((task.awaitedReplies?.length ?? 0) > 0) count += 1;
      else if (waitingThreads.has(`${task.agentId}:${task.threadId}`)) count += 1;
    }
    return count;
  });

  const completedByDay = createMemo(() => {
    const counts = new Map<string, number>(dates().map((date) => [date, 0] as const));
    for (const task of load.tasks) {
      if (task.state !== "closed" || !task.closedAt) continue;
      const day = analyticsDate(new Date(task.closedAt), timeZone);
      if (counts.has(day)) counts.set(day, (counts.get(day) ?? 0) + 1);
    }
    return dates().map((date) => ({ date, value: counts.get(date) ?? 0 }));
  });

  const doneTotal = createMemo(() => completedByDay().reduce((sum, day) => sum + day.value, 0));

  /** The tasks by their current state, for the context line under Tasks by Status. */
  const taskStatusCounts = createMemo(() => {
    let running = 0;
    let queued = 0;
    let idle = 0;
    let done = 0;
    for (const task of load.tasks) {
      if (task.state === "running") running += 1;
      else if (task.state === "queued") queued += 1;
      else if (task.state === "idle") idle += 1;
      else if (task.state === "closed") done += 1;
    }
    return { running, queued, idle, done };
  });

  const workloadByAgent = createMemo(() => {
    const counts = new Map<string, number>();
    for (const task of load.tasks) {
      if (task.state === "closed") continue;
      counts.set(task.agentId, (counts.get(task.agentId) ?? 0) + 1);
    }
    return [...counts.entries()]
      .map(([agentId, value]) => ({ label: agentById().get(agentId)?.name ?? agentId, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 6);
  });

  const modelsInUse = createMemo(() => {
    const counts = new Map<string, number>();
    for (const agent of agentList()) {
      const label = `${providerDisplayName(agent.provider)} · ${agent.model}`;
      counts.set(label, (counts.get(label) ?? 0) + 1);
    }
    return [...counts.entries()]
      .map(([label, value]) => ({ label, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 6);
  });

  /** The day a finished run counts on: the day it finished, or the day it started. */
  function runDay(run: AgentRun): string {
    return analyticsDate(new Date(run.completedAt ?? run.startedAt), timeZone);
  }

  /**
   * The finished runs of the last 14 days. A run that still runs has no result yet and
   * counts in no chart: neither in a bar nor in the Success Rate denominator.
   */
  const finishedRuns = createMemo(() => {
    const days = new Set(dates());
    return (load.runs ?? []).filter((run) => run.status !== "running" && days.has(runDay(run)));
  });

  /** The finished runs by result, for the Run Activity legend and the Success Rate total. */
  const runResultCounts = createMemo(() => {
    let succeeded = 0;
    let failed = 0;
    let other = 0;
    for (const run of finishedRuns()) {
      if (run.status === "succeeded") succeeded += 1;
      else if (run.status === "failed") failed += 1;
      else other += 1;
    }
    return { succeeded, failed, other, total: succeeded + failed + other };
  });

  /** Run Activity: one stacked bar per day, split by result. */
  const runActivityByDay = createMemo(() => {
    const counts = new Map<string, { succeeded: number; failed: number; other: number }>(
      dates().map((date) => [date, { succeeded: 0, failed: 0, other: 0 }] as const),
    );
    for (const run of finishedRuns()) {
      const day = counts.get(runDay(run));
      if (!day) continue;
      if (run.status === "succeeded") day.succeeded += 1;
      else if (run.status === "failed") day.failed += 1;
      else day.other += 1;
    }
    return dates().map((date) => ({ date, ...(counts.get(date) ?? { succeeded: 0, failed: 0, other: 0 }) }));
  });

  /**
   * Success Rate: the share of finished runs that succeeded, per day. A day with no finished
   * run has no rate at all (null, not 0%): 0% means runs happened and all of them failed.
   */
  const successRateByDay = createMemo(() => {
    const totals = new Map<string, { succeeded: number; total: number }>(
      dates().map((date) => [date, { succeeded: 0, total: 0 }] as const),
    );
    for (const run of finishedRuns()) {
      const day = totals.get(runDay(run));
      if (!day) continue;
      day.total += 1;
      if (run.status === "succeeded") day.succeeded += 1;
    }
    return dates().map((date) => {
      const day = totals.get(date);
      return { date, value: day && day.total > 0 ? day.succeeded / day.total : null };
    });
  });

  const recentTasks = createMemo(() =>
    [...load.tasks].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, RECENT_TASKS_LIMIT),
  );

  const activity = createMemo(() => {
    const items: ActivityItem[] = [];
    for (const entry of load.audit ?? []) {
      items.push({
        at: entry.at,
        text: auditLine(entry, t),
        meta: entry.actor?.name ?? t("server.audit.unknownActor"),
      });
    }
    // The audit log holds no task completions: the tasks that closed join the feed as
    // themselves, newest first, with the agent that ran them. A closed task row opens
    // that task; an audit row has no run or task behind it and stays plain text.
    for (const task of load.tasks) {
      if (task.state !== "closed" || !task.closedAt) continue;
      const agent = agentById().get(task.agentId);
      items.push({
        at: task.closedAt,
        text: task.title,
        meta: `${agent?.name ?? task.agentId} · ${t("company.dashboard.taskClosed")}`,
        taskId: task.id,
      });
    }
    return items.sort((a, b) => b.at.localeCompare(a.at)).slice(0, ACTIVITY_LIMIT);
  });

  const monthSpend = () => load.analyticsMonth?.totals.estimatedCostUsd ?? null;
  const monthBudget = () => (load.company ? load.company.budgetMonthlyCents / 100 : null);

  function lastTask(agentId: string): AgentTask | undefined {
    return load.tasks
      .filter((task) => task.agentId === agentId)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
  }

  function timeOf(at: string): string {
    return format.date(new Date(at), { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  }

  /** Opens the page a stat card points at (Tahap 1, Perintah 1). */
  function openStat(target: "agents" | "tasks" | "usage" | "approvals") {
    // Q8 (Tahap 2, Perintah 3): the Agents Enabled card opens the agent list with no agent
    // auto-selected; the rail still restores the last selection.
    if (target === "agents") windowPage.showAgents({ noAutoSelect: true });
    else if (target === "tasks") windowPage.openTasks(null);
    else if (target === "usage") windowPage.openUsage(null);
    else windowPage.openApprovals();
  }

  /** The pointer and keyboard handling that makes a stat card open its page. */
  function statCardProps(target: "agents" | "tasks" | "usage" | "approvals") {
    return {
      role: "button" as const,
      tabIndex: 0,
      onClick: () => openStat(target),
      onKeyDown: (event: KeyboardEvent) => {
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        openStat(target);
      },
    };
  }

  return (
    <Show
      when={selectedCompany()}
      fallback={
        <section class="company-dashboard" aria-label={t("company.dashboard.title")}>
          <PageHeader title={t("company.dashboard.title")} onBack={() => windowPage.showAgents()} frame={headerFrame()}>
            <Button type="button" size="sm" onClick={() => windowPage.openCompanies()}>
              {t("company.dashboard.allCompanies")}
            </Button>
          </PageHeader>
          <p class="companies-empty">{t("company.page.empty")}</p>
          <Show when={serversLoaded() && !hasUserCompany()}>
            <div class="company-dashboard-create">
              <Button type="button" onClick={() => createCompany()}>
                {t("company.page.newCompany")}
              </Button>
            </div>
          </Show>
        </section>
      }
    >
      {(company) => (
        <section class="company-dashboard" aria-label={t("company.dashboard.title")}>
          <PageHeader
            title={hostHidden() ? t("company.dashboard.title") : company().name}
            onBack={() => windowPage.showAgents()}
            frame={headerFrame()}
          >
            <Button type="button" size="sm" variant="ghost" onClick={() => windowPage.openCompanies()}>
              {t("company.dashboard.allCompanies")}
            </Button>
          </PageHeader>
          <Show when={serversLoaded() && !hasUserCompany()}>
            <div class="company-dashboard-create">
              <p class="companies-empty">{t("company.page.empty")}</p>
              <Button type="button" onClick={() => createCompany()}>
                {t("company.page.newCompany")}
              </Button>
            </div>
          </Show>
          <Show when={loadError()}>
            {(message) => (
              <p class="companies-error" role="alert">
                {message()}
              </p>
            )}
          </Show>
          <Show when={load.loaded} fallback={<p class="companies-empty">{t("common.loading")}</p>}>
            <div class="company-dashboard-stats">
              <article class="company-dashboard-stat company-dashboard-stat-clickable" {...statCardProps("agents")}>
                <h2>{t("company.dashboard.agentsEnabled")}</h2>
                <p class="company-dashboard-stat-value">{agentList().length}</p>
                <p class="company-dashboard-stat-detail">
                  {t("company.dashboard.agentsEnabledDetail", {
                    running: agentCounts().running,
                    waiting: agentCounts().waiting,
                    paused: agentCounts().paused,
                  })}
                </p>
              </article>
              <article class="company-dashboard-stat company-dashboard-stat-clickable" {...statCardProps("tasks")}>
                <h2>{t("company.dashboard.tasksInProgress")}</h2>
                <p class="company-dashboard-stat-value">{taskCounts().running + taskCounts().queued}</p>
                <p class="company-dashboard-stat-detail">
                  {t("company.dashboard.tasksInProgressDetail", {
                    running: taskCounts().running,
                    queued: taskCounts().queued,
                  })}
                </p>
                <Sparkline
                  days={completedByDay()}
                  label={t("company.dashboard.tasksDoneTotal", { count: doneTotal() })}
                />
              </article>
              <article class="company-dashboard-stat company-dashboard-stat-clickable" {...statCardProps("usage")}>
                <h2>{t("company.dashboard.monthSpend")}</h2>
                <p class="company-dashboard-stat-value">{usageCost(monthSpend(), text)}</p>
                <p class="company-dashboard-stat-detail">
                  {t("company.dashboard.monthSpendEstimated")}
                  {" · "}
                  {monthBudget() === null
                    ? t("company.dashboard.sectionUnavailable")
                    : monthBudget() === 0
                      ? t("company.dashboard.noBudget")
                      : t("company.dashboard.monthSpendBudget", { budget: usageCost(monthBudget(), text) })}
                </p>
                <Show when={monthBudget() !== null && (monthBudget() ?? 0) > 0 && monthSpend() !== null}>
                  <div
                    class="company-dashboard-budget"
                    role="img"
                    aria-label={t("company.dashboard.budgetUsed", {
                      percent: format.percent(Math.min(1, (monthSpend() ?? 0) / (monthBudget() ?? 1))),
                    })}
                  >
                    <div
                      class="company-dashboard-budget-fill"
                      style={{ width: `${Math.min(100, ((monthSpend() ?? 0) / (monthBudget() ?? 1)) * 100)}%` }}
                    />
                  </div>
                  <p class="company-dashboard-stat-detail">
                    {t("company.dashboard.budgetUsed", {
                      percent: format.percent(Math.min(1, (monthSpend() ?? 0) / (monthBudget() ?? 1))),
                    })}
                  </p>
                </Show>
              </article>
              <article class="company-dashboard-stat company-dashboard-stat-clickable" {...statCardProps("approvals")}>
                <h2>{t("company.dashboard.pendingApprovals")}</h2>
                <p class="company-dashboard-stat-value">{pendingApprovalCount()}</p>
                <p class="company-dashboard-stat-detail">
                  {pendingApprovalCount() === 0
                    ? t("company.dashboard.pendingApprovalsNone")
                    : t("company.dashboard.pendingApprovalsDetail", { count: pendingApprovalCount() })}
                </p>
              </article>
            </div>

            <div class="company-dashboard-visuals">
              <section class="company-dashboard-section" aria-label={t("company.dashboard.agentStates")}>
                <h2 class="company-dashboard-section-title">{t("company.dashboard.agentStates")}</h2>
                <p class="company-dashboard-verdict">
                  {t("company.dashboard.agentsEnabledDetail", {
                    running: agentCounts().running,
                    waiting: agentCounts().waiting,
                    paused: agentCounts().paused,
                  })}
                </p>
                <Show
                  when={agentList().length > 0}
                  fallback={<p class="companies-empty">{t("company.dashboard.noAgents")}</p>}
                >
                  <DonutChart
                    total={agentList().length}
                    detailsLabel={t("company.dashboard.details")}
                    segments={[
                      { label: t("company.dashboard.agentWorking"), value: agentCounts().running, tone: "success" },
                      { label: t("company.dashboard.agentWaiting"), value: agentCounts().waiting, tone: "warning" },
                      { label: t("company.dashboard.agentLimited"), value: agentCounts().paused, tone: "danger" },
                      {
                        label: t("company.dashboard.agentIdle"),
                        value: Math.max(
                          0,
                          agentList().length - agentCounts().running - agentCounts().waiting - agentCounts().paused,
                        ),
                        tone: "muted",
                      },
                    ]}
                  />
                </Show>
              </section>

              <section class="company-dashboard-section" aria-label={t("company.dashboard.taskPipeline")}>
                <h2 class="company-dashboard-section-title">{t("company.dashboard.taskPipeline")}</h2>
                <p class="company-dashboard-verdict">
                  {t("company.dashboard.tasksByStatusDetail", {
                    running: taskStatusCounts().running,
                    queued: taskStatusCounts().queued,
                    idle: taskStatusCounts().idle,
                    done: taskStatusCounts().done,
                  })}
                </p>
                <Show
                  when={load.tasks.length > 0}
                  fallback={<p class="companies-empty">{t("company.dashboard.noTasks")}</p>}
                >
                  <FunnelChart
                    detailsLabel={t("company.dashboard.details")}
                    stages={[
                      { label: t("company.dashboard.taskQueued"), value: taskStatusCounts().queued, tone: "warning" },
                      { label: t("company.dashboard.taskRunning"), value: taskStatusCounts().running, tone: "accent" },
                      { label: t("company.dashboard.taskIdle"), value: taskStatusCounts().idle, tone: "muted" },
                      { label: t("company.dashboard.taskClosed"), value: taskStatusCounts().done, tone: "success" },
                    ]}
                  />
                </Show>
              </section>

              <section class="company-dashboard-section" aria-label={t("company.dashboard.workload")}>
                <h2 class="company-dashboard-section-title">{t("company.dashboard.workload")}</h2>
                <Show
                  when={workloadByAgent().length > 0}
                  fallback={
                    <HBarChart
                      rows={[{ label: t("company.dashboard.noTasks"), value: 0 }]}
                      detailsLabel={t("company.dashboard.details")}
                    />
                  }
                >
                  <HBarChart rows={workloadByAgent()} detailsLabel={t("company.dashboard.details")} />
                </Show>
              </section>

              <section class="company-dashboard-section" aria-label={t("company.dashboard.modelsInUse")}>
                <h2 class="company-dashboard-section-title">{t("company.dashboard.modelsInUse")}</h2>
                <Show
                  when={modelsInUse().length > 0}
                  fallback={<p class="companies-empty">{t("company.dashboard.noAgents")}</p>}
                >
                  <HBarChart rows={modelsInUse()} detailsLabel={t("company.dashboard.details")} />
                </Show>
              </section>
            </div>

            <div class="company-dashboard-people">
              <DivisionModelSection />

              <section class="company-dashboard-section" aria-label={t("company.dashboard.agentsTitle")}>
                <h2 class="company-dashboard-section-title">{t("company.dashboard.agentsTitle")}</h2>
                <Show
                  when={agentList().length > 0}
                  fallback={<p class="companies-empty">{t("company.dashboard.noAgents")}</p>}
                >
                  <details class="company-dashboard-fold">
                    <summary>{t("company.dashboard.details")}</summary>
                    <ul class="company-dashboard-agents">
                      <For each={agentList()}>
                        {(agent) => {
                          const task = () => lastTask(agent.id);
                          return (
                            <li>
                              <article
                                class="company-dashboard-agent"
                                data-working={agentStates()[agent.id]?.kind === "working" ? "" : undefined}
                              >
                                <header class="company-dashboard-agent-identity">
                                  <h3 class="company-dashboard-agent-name" dir="auto">
                                    {agent.name}
                                  </h3>
                                  <p class="company-dashboard-agent-model">
                                    {providerDisplayName(agent.provider)} · {agent.model}
                                  </p>
                                </header>
                                <p class="company-dashboard-agent-status">
                                  {(() => {
                                    const state = agentStates()[agent.id];
                                    return state ? t(AGENT_STATE_LABELS[state.kind]) : t("company.dashboard.agentIdle");
                                  })()}
                                </p>
                                <Show
                                  when={task()}
                                  fallback={
                                    <p class="company-dashboard-agent-task">{t("company.dashboard.noTasks")}</p>
                                  }
                                >
                                  {(last) => (
                                    <p class="company-dashboard-agent-task">
                                      <span class="company-dashboard-agent-task-label">
                                        {t("company.dashboard.agentLastTask")}
                                        {": "}
                                      </span>
                                      <Button
                                        type="button"
                                        variant="ghost"
                                        class="company-dashboard-agent-task-button"
                                        onClick={() => windowPage.openTasks(null, last().id)}
                                      >
                                        <span dir="auto">{last().title}</span>
                                        {" · "}
                                        {t(TASK_STATE_LABELS[last().state])}
                                      </Button>
                                    </p>
                                  )}
                                </Show>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => windowPage.openTasks(null)}
                                >
                                  {t("company.dashboard.viewAllTasks")}
                                </Button>
                              </article>
                            </li>
                          );
                        }}
                      </For>
                    </ul>
                  </details>
                </Show>
                <Button type="button" size="sm" variant="ghost" onClick={() => windowPage.openWorkflows(null)}>
                  {t("company.dashboard.viewAllRuns")}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={companyWorkflowBusy()}
                  onClick={() => void openCompanyWorkflow()}
                >
                  {t("company.dashboard.viewCompanyWorkflow")}
                </Button>
              </section>
            </div>

            <div class="company-dashboard-charts">
              <section class="company-dashboard-section" aria-label={t("company.dashboard.runActivityChart")}>
                <h2 class="company-dashboard-section-title">
                  {t("company.dashboard.runActivityChart")} · {t("company.dashboard.chartDays")}
                </h2>
                <Show
                  when={!load.runsFailed && !load.runsUnavailable}
                  fallback={<p class="companies-empty">{t("company.dashboard.sectionUnavailable")}</p>}
                >
                  <Show when={true}>
                    <StackedBarChart
                      days={runActivityByDay()}
                      total={t("company.dashboard.runsTotal", { count: runResultCounts().total })}
                      legend={[
                        {
                          label: t("company.dashboard.runSucceeded"),
                          count: format.number(runResultCounts().succeeded),
                          tone: "success",
                        },
                        {
                          label: t("company.dashboard.runFailed"),
                          count: format.number(runResultCounts().failed),
                          tone: "danger",
                        },
                        {
                          label: t("company.dashboard.runOther"),
                          count: format.number(runResultCounts().other),
                          tone: "muted",
                        },
                      ]}
                    />
                  </Show>
                </Show>
              </section>

              <section class="company-dashboard-section" aria-label={t("company.dashboard.tasksByStatusChart")}>
                <h2 class="company-dashboard-section-title">
                  {t("company.dashboard.tasksByStatusChart")} · {t("company.dashboard.chartDays")}
                </h2>
                <Show when={true}>
                  <BarChart
                    days={completedByDay()}
                    tone="success"
                    total={t("company.dashboard.tasksDoneTotal", { count: doneTotal() })}
                    detail={t("company.dashboard.tasksByStatusDetail", {
                      running: taskStatusCounts().running,
                      queued: taskStatusCounts().queued,
                      idle: taskStatusCounts().idle,
                      done: taskStatusCounts().done,
                    })}
                    formatValue={(value) => format.number(value)}
                  />
                </Show>
              </section>

              <section class="company-dashboard-section" aria-label={t("company.dashboard.successRateChart")}>
                <h2 class="company-dashboard-section-title">
                  {t("company.dashboard.successRateChart")} · {t("company.dashboard.chartDays")}
                </h2>
                <Show
                  when={!load.runsFailed && !load.runsUnavailable}
                  fallback={<p class="companies-empty">{t("company.dashboard.sectionUnavailable")}</p>}
                >
                  <Show when={true}>
                    <BarChart
                      days={successRateByDay()}
                      tone="warning"
                      scaleMax={1}
                      total={
                        runResultCounts().total > 0
                          ? format.percent(runResultCounts().succeeded / runResultCounts().total)
                          : format.percent(0)
                      }
                      detail={t("company.dashboard.successRateDetail", {
                        succeeded: runResultCounts().succeeded,
                        total: runResultCounts().total,
                      })}
                      formatValue={(value) => format.percent(value)}
                    />
                  </Show>
                </Show>
              </section>
            </div>

            <div class="company-dashboard-lists">
              <section class="company-dashboard-section" aria-label={t("company.dashboard.recentActivity")}>
                <h2 class="company-dashboard-section-title">{t("company.dashboard.recentActivity")}</h2>
                <Show
                  when={!load.auditFailed && !load.auditUnavailable}
                  fallback={
                    <p class="companies-empty">
                      {load.auditUnavailable
                        ? t("company.dashboard.noActivity")
                        : t("company.dashboard.sectionUnavailable")}
                    </p>
                  }
                >
                  <Show
                    when={activity().length > 0}
                    fallback={<p class="companies-empty">{t("company.dashboard.noActivity")}</p>}
                  >
                    <details class="company-dashboard-fold">
                      <summary>{t("company.dashboard.details")}</summary>
                      <ul class="company-dashboard-feed">
                        <For each={activity()}>
                          {(item) => (
                            <FeedRow
                              text={item.text}
                              meta={`${item.meta} · ${timeOf(item.at)}`}
                              taskId={item.taskId ?? null}
                              onOpenTask={(taskId) => windowPage.openTasks(null, taskId)}
                            />
                          )}
                        </For>
                      </ul>
                    </details>
                  </Show>
                </Show>
              </section>

              <section class="company-dashboard-section" aria-label={t("company.dashboard.recentTasks")}>
                <h2 class="company-dashboard-section-title">{t("company.dashboard.recentTasks")}</h2>
                <Show
                  when={recentTasks().length > 0}
                  fallback={<p class="companies-empty">{t("company.dashboard.noTasks")}</p>}
                >
                  <details class="company-dashboard-fold">
                    <summary>{t("company.dashboard.details")}</summary>
                    <ul class="company-dashboard-feed">
                      <For each={recentTasks()}>
                        {(task) => (
                          <FeedRow
                            text={task.title}
                            meta={`${agentById().get(task.agentId)?.name ?? task.agentId} · ${t(TASK_STATE_LABELS[task.state])} · ${timeOf(task.updatedAt)}`}
                            taskId={task.id}
                            onOpenTask={(taskId) => windowPage.openTasks(null, taskId)}
                          />
                        )}
                      </For>
                    </ul>
                  </details>
                </Show>
              </section>
            </div>
          </Show>
        </section>
      )}
    </Show>
  );
}

type ChartTone = "accent" | "success" | "warning" | "danger" | "muted";
const TONE_COLORS: Record<ChartTone, string> = {
  accent: "var(--openbot-accent)",
  success: "var(--openbot-success)",
  warning: "var(--openbot-warning)",
  danger: "var(--openbot-danger)",
  muted: "var(--openbot-text-muted)",
};

function DetailTable(props: { detailsLabel: string; rows: readonly { label: string; value: number }[] }) {
  return (
    <details class="company-dashboard-fold">
      <summary>{props.detailsLabel}</summary>
      <table class="company-dashboard-detail-table">
        <tbody>
          <For each={props.rows}>
            {(row) => (
              <tr>
                <th scope="row">{row.label}</th>
                <td>{row.value}</td>
              </tr>
            )}
          </For>
        </tbody>
      </table>
    </details>
  );
}

/** Donut of real counts. Zero segments draw nothing; the legend and folded table carry every label. */
function DonutChart(props: {
  total: number;
  detailsLabel: string;
  segments: readonly { label: string; value: number; tone: ChartTone }[];
}) {
  const R = 52;
  const C = 2 * Math.PI * R;
  const arcs = createMemo(() => {
    let offset = 0;
    return props.segments.map((segment) => {
      const fraction = props.total > 0 ? segment.value / props.total : 0;
      const arc = { ...segment, dash: fraction * C, offset: -offset * C };
      offset += fraction;
      return arc;
    });
  });
  const summary = () => props.segments.map((segment) => `${segment.label}: ${segment.value}`).join(", ");
  return (
    <div>
      <div class="company-dashboard-donut-wrap">
        <svg
          class="company-dashboard-donut"
          viewBox="0 0 140 140"
          width="140"
          height="140"
          role="img"
          aria-label={summary()}
        >
          <circle cx="70" cy="70" r={R} fill="none" stroke="var(--openbot-border)" stroke-width="20" />
          <For each={arcs()}>
            {(arc) => (
              <Show when={arc.value > 0}>
                <circle
                  cx="70"
                  cy="70"
                  r={R}
                  fill="none"
                  stroke={TONE_COLORS[arc.tone]}
                  stroke-width="20"
                  stroke-dasharray={`${Math.max(0, arc.dash - 2)} ${C - Math.max(0, arc.dash - 2)}`}
                  stroke-dashoffset={arc.offset}
                  transform="rotate(-90 70 70)"
                />
              </Show>
            )}
          </For>
          <text
            x="70"
            y="70"
            text-anchor="middle"
            dominant-baseline="central"
            fill="currentColor"
            font-size="30"
            font-weight="700"
          >
            {props.total}
          </text>
        </svg>
        <ul class="company-dashboard-chart-legend">
          <For each={props.segments}>
            {(segment) => (
              <li class="company-dashboard-chart-legend-item">
                <span
                  class="company-dashboard-chart-legend-dot"
                  style={{ background: TONE_COLORS[segment.tone] }}
                  aria-hidden="true"
                />
                {segment.label}: <b>{segment.value}</b>
              </li>
            )}
          </For>
        </ul>
      </div>
      <DetailTable detailsLabel={props.detailsLabel} rows={props.segments} />
    </div>
  );
}

/** Horizontal funnel: one bar per stage, width from the largest stage. */
function FunnelChart(props: {
  detailsLabel: string;
  stages: readonly { label: string; value: number; tone: ChartTone }[];
}) {
  const max = createMemo(() => Math.max(1, ...props.stages.map((stage) => stage.value)));
  const summary = () => props.stages.map((stage) => `${stage.label}: ${stage.value}`).join(", ");
  return (
    <div>
      <div class="company-dashboard-hbars" role="img" aria-label={summary()}>
        <For each={props.stages}>
          {(stage) => (
            <div class="company-dashboard-hbar-row">
              <span class="company-dashboard-hbar-label">{stage.label}</span>
              <div class="company-dashboard-hbar-track">
                <div
                  class="company-dashboard-hbar-fill"
                  style={{ width: `${(stage.value / max()) * 100}%`, background: TONE_COLORS[stage.tone] }}
                />
              </div>
              <b class="company-dashboard-hbar-value">{stage.value}</b>
            </div>
          )}
        </For>
      </div>
      <DetailTable detailsLabel={props.detailsLabel} rows={props.stages} />
    </div>
  );
}

/** Horizontal bars for ranked real counts, longest first. */
function HBarChart(props: { detailsLabel: string; rows: readonly { label: string; value: number }[] }) {
  const max = createMemo(() => Math.max(1, ...props.rows.map((row) => row.value)));
  const summary = () => props.rows.map((row) => `${row.label}: ${row.value}`).join(", ");
  return (
    <div>
      <div class="company-dashboard-hbars" role="img" aria-label={summary()}>
        <For each={props.rows}>
          {(row) => (
            <div class="company-dashboard-hbar-row">
              <span class="company-dashboard-hbar-label" dir="auto">
                {row.label}
              </span>
              <div class="company-dashboard-hbar-track">
                <div
                  class="company-dashboard-hbar-fill"
                  style={{ width: `${(row.value / max()) * 100}%`, background: TONE_COLORS.accent }}
                />
              </div>
              <b class="company-dashboard-hbar-value">{row.value}</b>
            </div>
          )}
        </For>
      </div>
      <DetailTable detailsLabel={props.detailsLabel} rows={props.rows} />
    </div>
  );
}

/** Small real trend line for a stat card. All-zero days draw a flat line, never an invented shape. */
function Sparkline(props: { days: readonly { date: string; value: number }[]; label: string }) {
  const points = createMemo(() => {
    const max = Math.max(1, ...props.days.map((day) => day.value));
    return props.days
      .map((day, index) => `${(index / Math.max(1, props.days.length - 1)) * 100},${26 - (day.value / max) * 22}`)
      .join(" ");
  });
  return (
    <svg
      class="company-dashboard-sparkline"
      viewBox="0 0 100 30"
      preserveAspectRatio="none"
      role="img"
      aria-label={props.label}
    >
      <polyline points={points()} fill="none" stroke={TONE_COLORS.success} stroke-width="2" />
    </svg>
  );
}

/** One bar per day, scaled to the largest day (or to `scaleMax` when the scale is fixed, as a rate is). A chart with no data draws no bars. A null value is a day with nothing to measure, not a zero: it draws no bar and its tooltip names only the date. */
function BarChart(props: {
  days: readonly { date: string; value: number | null }[];
  formatValue: (value: number) => string;
  tone?: "accent" | "success" | "warning";
  scaleMax?: number;
  total?: string;
  detail?: string;
}) {
  const max = () => props.scaleMax ?? Math.max(0, ...props.days.map((day) => day.value ?? 0));
  const total = () => props.total ?? props.formatValue(props.days.reduce((sum, day) => sum + (day.value ?? 0), 0));
  const toneClass =
    props.tone === "success"
      ? " company-dashboard-bar-success"
      : props.tone === "warning"
        ? " company-dashboard-bar-warning"
        : "";
  return (
    <div class="company-dashboard-chart">
      <p class="company-dashboard-chart-total">{total()}</p>
      <Show when={props.detail}>{(detail) => <p class="company-dashboard-chart-detail">{detail()}</p>}</Show>
      <div class="company-dashboard-bars" role="img" aria-label={total()}>
        <For each={props.days}>
          {(day) => (
            <div class="company-dashboard-bar-cell">
              <div
                class={`company-dashboard-bar${toneClass}`}
                style={{ height: `${day.value === null || max() === 0 ? 0 : (day.value / max()) * 100}%` }}
                title={day.value === null ? day.date : `${day.date}: ${props.formatValue(day.value)}`}
              />
              <span class="company-dashboard-bar-day">{day.date.slice(8, 10)}</span>
            </div>
          )}
        </For>
      </div>
    </div>
  );
}

interface RunActivityDay {
  date: string;
  succeeded: number;
  failed: number;
  other: number;
}

interface LegendItem {
  label: string;
  /** The count already formatted, so the chart stays free of the text context. */
  count: string;
  tone: "success" | "danger" | "muted";
}

/**
 * Run Activity: one stacked bar per day, Succeeded at the bottom, Failed above it, Other on
 * top (the attachment order). The legend names each result with its count, so the chart never
 * relies on colour alone (HIG). `legend` is a fixed triple in that same order, which is also
 * the order of the tooltip counts.
 */
function StackedBarChart(props: {
  days: readonly RunActivityDay[];
  total: string;
  legend: readonly [LegendItem, LegendItem, LegendItem];
}) {
  const max = () => Math.max(0, ...props.days.map((day) => day.succeeded + day.failed + day.other));
  return (
    <div class="company-dashboard-chart">
      <p class="company-dashboard-chart-total">{props.total}</p>
      <div class="company-dashboard-bars" role="img" aria-label={props.total}>
        <For each={props.days}>
          {(day) => {
            const dayTotal = day.succeeded + day.failed + day.other;
            const segment = (value: number) => `${dayTotal === 0 ? 0 : (value / dayTotal) * 100}%`;
            return (
              <div class="company-dashboard-bar-cell">
                <div
                  class="company-dashboard-bar-stack"
                  style={{ height: `${max() === 0 ? 0 : (dayTotal / max()) * 100}%` }}
                  title={`${day.date}: ${props.legend[0].label} ${day.succeeded}, ${props.legend[1].label} ${day.failed}, ${props.legend[2].label} ${day.other}`}
                >
                  <div
                    class="company-dashboard-bar-segment company-dashboard-bar-segment-other"
                    style={{ height: segment(day.other) }}
                  />
                  <div
                    class="company-dashboard-bar-segment company-dashboard-bar-segment-failed"
                    style={{ height: segment(day.failed) }}
                  />
                  <div
                    class="company-dashboard-bar-segment company-dashboard-bar-segment-succeeded"
                    style={{ height: segment(day.succeeded) }}
                  />
                </div>
                <span class="company-dashboard-bar-day">{day.date.slice(8, 10)}</span>
              </div>
            );
          }}
        </For>
      </div>
      <ul class="company-dashboard-chart-legend">
        <For each={props.legend}>
          {(item) => (
            <li class="company-dashboard-chart-legend-item">
              <span
                class={`company-dashboard-chart-legend-dot company-dashboard-chart-legend-dot-${item.tone}`}
                aria-hidden="true"
              />
              {item.label} {item.count}
            </li>
          )}
        </For>
      </ul>
    </div>
  );
}

/**
 * One row of a Recent feed: a button when the row opens a task, plain text when it has no
 * destination (an audit row has no run or task behind it). A button holds spans, not
 * paragraphs: a button only takes phrasing content.
 */
function FeedRow(props: { text: string; meta: string; taskId?: string | null; onOpenTask: (taskId: string) => void }) {
  const taskId = props.taskId;
  return (
    <li class="company-dashboard-feed-row">
      {taskId ? (
        <Button
          type="button"
          variant="ghost"
          class="company-dashboard-feed-button"
          onClick={() => props.onOpenTask(taskId)}
        >
          <span class="company-dashboard-feed-text" dir="auto">
            {props.text}
          </span>
          <span class="company-dashboard-feed-meta">{props.meta}</span>
        </Button>
      ) : (
        <>
          <p class="company-dashboard-feed-text" dir="auto">
            {props.text}
          </p>
          <p class="company-dashboard-feed-meta">{props.meta}</p>
        </>
      )}
    </li>
  );
}

/**
 * The division models (T4): one model per division, linked on the dashboard the chat card
 * navigates to after the last proposal. One model may serve several divisions, so the same
 * model stays selectable for every row: the choice never filters out a model another
 * division already uses. The options list the provider models and the models the agents
 * already use, so a division can take its head agent's model even when no provider lists
 * it. A division with no model yet shows the "No model yet" hint, with its head agent's
 * model beside it when the head has one.
 */
function DivisionModelSection() {
  const { t, errorMessage } = useText();
  const { selectedCompany } = useCompany();
  const { agentList, modelOptions } = useAgents();
  const [models, setModels] = createStore<{
    divisions: CompanyDivisionRow[];
    members: CompanyMemberRow[];
    company: CompanyRow | null;
    loaded: boolean;
    error: string | null;
    savingId: string | null;
  }>({
    divisions: [],
    members: [],
    company: null,
    loaded: false,
    error: null,
    savingId: null,
  });

  const serverId = () => selectedCompany()?.id ?? null;

  async function refresh(id: string): Promise<void> {
    try {
      const [divisions, members, company] = await Promise.all([
        desktopCompanyOrgPort(id).divisions(),
        desktopCompanyOrgPort(id).members(),
        desktopCompanyOrgPort(id).read(),
      ]);
      setModels((draft) => {
        draft.divisions = divisions.divisions;
        draft.members = members.members;
        draft.company = company;
        draft.loaded = true;
        draft.error = null;
      });
    } catch (caught: unknown) {
      setModels((draft) => {
        draft.error = errorMessage(caught, t("company.dashboard.sectionUnavailable"));
      });
    }
  }

  createEffect(
    () => serverId(),
    (id) => {
      if (id === null) return;
      void refresh(id);
    },
  );
  createEffect(
    () => serverId(),
    (id) => {
      if (id === null) return;
      const unsubscribe = desktopCompanyOrgPort(id).onChanged(() => {
        void refresh(id);
      });
      return unsubscribe;
    },
  );

  /** Every model a division can take: provider models, agent models, and the models the
   * divisions already link, so a linked model never vanishes from its own row. The CEO
   * model never offers (D29 §42). */
  const modelChoices = createMemo(() =>
    buildDivisionModelChoices({
      modelOptions: modelOptions(),
      agents: agentList(),
      divisions: models.divisions,
      ceoModel: ceoModelPairOf(models.company),
    }),
  );
  const choiceLabel = (key: string): string => divisionModelChoiceLabel(modelChoices(), key);
  const headModelOf = (division: CompanyDivisionRow): string | null => {
    const head = models.members.find(
      (member) =>
        member.divisionId === division.id &&
        member.orgRole === "division_head" &&
        member.principalType === "agent" &&
        member.status !== "archived",
    );
    if (!head) return null;
    const agent = agentList().find((candidate) => candidate.id === head.principalId);
    if (!agent) return null;
    return `${providerDisplayName(agent.provider)} · ${agent.model}`;
  };
  const linkedKeyOf = (division: CompanyDivisionRow): string | null =>
    division.modelProvider && division.modelModel
      ? divisionModelKey(division.modelProvider, division.modelModel)
      : null;

  /** The divisions with no model linked yet (D3): the aggregate warning above the list. */
  const missingModelCount = createMemo(
    () => models.divisions.filter((division) => !division.modelProvider || !division.modelModel).length,
  );

  async function linkModel(division: CompanyDivisionRow, key: string | null): Promise<void> {
    const id = serverId();
    if (id === null || models.savingId !== null) return;
    // A programmatic re-apply of the same value (the dashboard refresh after
    // a division-changed event) is not a save: without this guard the Select
    // onChange fires again and the save loops forever (#3).
    if (key === linkedKeyOf(division)) return;
    const { provider, model } = key === null ? { provider: null, model: null } : splitDivisionModelKey(key);
    setModels((draft) => {
      draft.savingId = division.id;
      draft.error = null;
    });
    try {
      const updated = await desktopCompanyOrgPort(id).divisionUpdate({
        divisionId: division.id,
        modelProvider: provider,
        modelModel: model,
      });
      setModels((draft) => {
        draft.divisions = draft.divisions.map((row) => (row.id === updated.id ? updated : row));
      });
    } catch (caught: unknown) {
      setModels((draft) => {
        draft.error = errorMessage(caught, t("company.divisionModel.updateFailed"));
      });
    } finally {
      setModels((draft) => {
        draft.savingId = null;
      });
    }
  }

  return (
    <section class="company-dashboard-section" aria-label={t("company.divisionModel.title")}>
      <h2 class="company-dashboard-section-title">{t("company.divisionModel.title")}</h2>
      <p class="company-dashboard-section-intro">{t("company.divisionModel.intro")}</p>
      <Show when={models.error !== null}>
        <p class="companies-error" role="alert">
          {models.error}
        </p>
      </Show>
      <Show when={models.loaded} fallback={<p class="companies-empty">{t("common.loading")}</p>}>
        <Show when={missingModelCount() > 0}>
          <p class="company-dashboard-division-models-warning" role="status">
            {t("company.divisionModel.missingCount", { count: missingModelCount() })}
          </p>
        </Show>
        <Show
          when={models.divisions.length > 0}
          fallback={<p class="companies-empty">{t("company.divisionModel.noDivisions")}</p>}
        >
          <ul class="company-dashboard-division-models">
            <For each={models.divisions}>
              {(division) => {
                const linkedKey = () => linkedKeyOf(division);
                const headModel = () => headModelOf(division);
                return (
                  <li class="company-dashboard-division-model">
                    <div class="company-dashboard-division-model-identity">
                      <h3 class="company-dashboard-division-model-name" dir="auto">
                        {division.name}
                      </h3>
                      <Show when={headModel() !== null}>
                        <p class="company-dashboard-division-model-head">
                          {t("company.divisionModel.headModel", { model: headModel() ?? "" })}
                        </p>
                      </Show>
                    </div>
                    <div class="company-dashboard-division-model-picker">
                      <label
                        class="company-dashboard-division-model-label"
                        for={`company-division-model-${division.id}`}
                      >
                        {t("company.divisionModel.chooseModel", { division: division.name })}
                      </label>
                      <Select<string>
                        options={modelChoices().map((choice) => choice.key)}
                        value={linkedKey()}
                        disabled={models.savingId === division.id}
                        onChange={(key) => void linkModel(division, key ?? null)}
                        itemComponent={(selectProps) => (
                          <SelectItem item={selectProps.item}>{choiceLabel(selectProps.item.rawValue)}</SelectItem>
                        )}
                      >
                        <SelectTrigger
                          id={`company-division-model-${division.id}`}
                          aria-label={t("company.divisionModel.chooseModel", { division: division.name })}
                        >
                          <SelectValue<string>>
                            {(state) => {
                              const value = state.selectedOption();
                              return value ? choiceLabel(value) : t("company.divisionModel.noModel");
                            }}
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent />
                      </Select>
                      <Show when={linkedKey() !== null}>
                        <Button
                          type="button"
                          variant="ghost"
                          disabled={models.savingId === division.id}
                          onClick={() => void linkModel(division, null)}
                        >
                          {t("company.divisionModel.unlink")}
                        </Button>
                      </Show>
                    </div>
                  </li>
                );
              }}
            </For>
          </ul>
        </Show>
      </Show>
    </section>
  );
}
