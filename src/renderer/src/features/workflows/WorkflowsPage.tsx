import type { AgentTask, AgentWait, CompanyOrg } from "@openbot/contracts/ipc";
import { AGENT_RUNS_DEFAULT_LIMIT, type AgentRun } from "@openbot/contracts/ipc-agent-runs";
import { WORKFLOWS_CAPABILITY } from "@openbot/contracts/team-protocol/workflows-v1";
import { Button } from "@openbot/ui";
import type { WorkflowNodeBlocker } from "@openbot/ui/features/workflows/workflow-board";
import { useText } from "@openbot/ui/text";
import { createEffect, createMemo, createSignal, createStore, onCleanup, onSettled, Show, untrack } from "solid-js";
import { useAuth } from "../account/account-context";
import { agentTasksPort } from "../agent-tasks/agent-tasks-port";
import { createAgentActivity } from "../agents/agent-activity";
import { useAgents } from "../agents/agents-context";
import { desktopCompanyOrgPort } from "../servers/company-org-port";
import { serverRoleCanAdminister, serverSupportsCapability } from "../servers/server-capabilities";
import { useServers } from "../servers/servers-context";
import { useUsage } from "../usage/usage-context";
import { useWindowPage } from "../window/window-page-context";
import { companyAgentNodeId } from "./company-workflow";
import { type CompanyLiveStatus, deriveCompanyLiveStatus } from "./company-workflow-status";
import {
  type CompanyWorkflowDeps,
  companyWorkflowCeoNodeId,
  companyWorkflowSyncStatus,
  runCompanyWorkflowSync,
} from "./company-workflow-sync";
import { WorkflowsCanvas } from "./WorkflowsCanvas";
import { desktopWorkflowHost, type WorkflowHost } from "./workflows-port";

/**
 * The workflows of one server on a page that covers the agent list. A joined server whose BINDER
 * does not serve `workflows-v1` shows a notice.
 */
export function WorkflowsPage(props: { serverId: string }) {
  const { t } = useText();
  const { servers } = useServers();
  const server = () => servers().find((entry) => entry.id === props.serverId);
  const supported = () => {
    const entry = server();
    return !entry || entry.kind === "local" || serverSupportsCapability(entry, WORKFLOWS_CAPABILITY);
  };
  /** A joined server that has not answered the compatibility check yet is not an older host. */
  const checking = () => {
    const entry = server();
    return entry?.kind === "remote" && !entry.compatibility?.hostAppVersion;
  };
  return (
    <Show
      when={supported() ? props.serverId : null}
      keyed
      fallback={
        <main class="window-page diagram-view diagram-flows-notice">
          <Show when={!checking()}>
            <p>{t("error.workflow.serverTooOld")}</p>
          </Show>
        </main>
      }
    >
      {(serverId) => (
        <DesktopWorkflowsCanvas
          serverId={serverId}
          host={desktopWorkflowHost(serverId, server)}
          admin={serverRoleCanAdminister(server())}
        />
      )}
    </Show>
  );
}

/** The snapshots the node status reads: the org, the tasks, the runs and the waits of each agent. */
interface LiveSnapshot {
  org: CompanyOrg | null;
  tasksByAgent: Record<string, readonly AgentTask[]>;
  runsByAgent: Record<string, readonly AgentRun[] | null>;
  waitsByAgent: Record<string, readonly AgentWait[] | null>;
  loaded: boolean;
}

/** The canvas with the agents, models and account of the desktop app. */
function DesktopWorkflowsCanvas(props: { serverId: string; host: WorkflowHost; admin: boolean }) {
  const { t } = useText();
  const { agentList, agentStatus, modelOptions } = useAgents();
  const { signedInAccount } = useAuth();
  const { servers } = useServers();
  const usage = useUsage();
  const windowPage = useWindowPage();
  const { agentStates } = createAgentActivity();
  /** The agents that work now: their canvas nodes and connections pulse (T1/T5). */
  const workingAgentIds = createMemo(
    () =>
      new Set(
        Object.entries(agentStates())
          .filter(([, state]) => state.kind === "working")
          .map(([id]) => id),
      ),
  );
  /**
   * The node status (W4, R4): the task, run and wait snapshots of every agent, read from the
   * host, never from the canvas nodes (the canvas hides completed and past-the-limit tasks).
   * A failed read keeps the last snapshot of that agent; a host that cannot report runs or
   * waits gives null, and the derivation skips the rules that need them. The canvas shows
   * the result on the nodes: a pulse while work runs, a blocker sign where work is stuck.
   */
  const [liveSnap, setLiveSnap] = createStore<LiveSnapshot>({
    org: null,
    tasksByAgent: {},
    runsByAgent: {},
    waitsByAgent: {},
    loaded: false,
  });
  let liveRequest = 0;
  const loadLive = async (): Promise<void> => {
    liveRequest += 1;
    const request = liveRequest;
    const serverId = props.serverId;
    const previous = untrack(() => liveSnap);
    const org = await desktopCompanyOrgPort(serverId)
      .org()
      .catch(() => null);
    if (request !== liveRequest) return;
    if (org === null) {
      setLiveSnap(() => ({
        org: null,
        tasksByAgent: {},
        runsByAgent: {},
        waitsByAgent: {},
        loaded: true,
      }));
      return;
    }
    const tasksByAgent: Record<string, readonly AgentTask[]> = { ...previous.tasksByAgent };
    const runsByAgent: Record<string, readonly AgentRun[] | null> = { ...previous.runsByAgent };
    const waitsByAgent: Record<string, readonly AgentWait[] | null> = { ...previous.waitsByAgent };
    await Promise.all(
      org.agents
        .filter((agent) => agent.status !== "terminated")
        .map(async (agent) => {
          const [tasks, runs, waits] = await Promise.all([
            agentTasksPort(serverId)
              .listTasks(agent.agentId)
              .then((snapshot) => snapshot.tasks)
              .catch(() => undefined),
            window.openbot.agent
              .listRuns({ agentId: agent.agentId, limit: AGENT_RUNS_DEFAULT_LIMIT }, serverId)
              .then((page) => page?.runs ?? null)
              .catch(() => undefined),
            window.openbot.agent
              .listWaits(agent.agentId, serverId)
              .then((snapshot) => snapshot.waits)
              .catch(() => undefined),
          ]);
          if (request !== liveRequest) return;
          if (tasks !== undefined) tasksByAgent[agent.agentId] = tasks;
          if (runs !== undefined) runsByAgent[agent.agentId] = runs;
          if (waits !== undefined) waitsByAgent[agent.agentId] = waits;
        }),
    );
    if (request !== liveRequest) return;
    setLiveSnap(() => ({ org, tasksByAgent, runsByAgent, waitsByAgent, loaded: true }));
  };
  /** The pause after a change before the live status reads again. */
  let liveTimer: ReturnType<typeof setTimeout> | undefined;
  const scheduleLiveLoad = () => {
    clearTimeout(liveTimer);
    liveTimer = setTimeout(() => void loadLive(), 500);
  };
  onCleanup(() => clearTimeout(liveTimer));
  // The server id is fixed for this mount, so the subscriptions are made once, in the body.
  const unsubscribeOrg = desktopCompanyOrgPort(props.serverId).onChanged(() => scheduleLiveLoad());
  const unsubscribeTasks = window.openbot.agent.onScopedEvent((scoped) => {
    if (scoped.serverId === props.serverId && scoped.event.type === "agent-tasks-changed") scheduleLiveLoad();
  });
  onCleanup(() => {
    unsubscribeOrg();
    unsubscribeTasks();
  });
  createEffect(
    () =>
      // A turn that starts or ends changes the runs and the waits, so the live status reads again.
      // Only the signal kinds are tracked: a progress tick of a running turn does not reload.
      Object.entries(agentStates())
        .filter(([, state]) => state.kind === "working" || state.kind === "waiting" || state.kind === "limited")
        .map(([agentId, state]) => `${agentId}:${state.kind}`)
        .sort()
        .join(","),
    () => {
      scheduleLiveLoad();
    },
  );
  /** The thresholds are time-based, so the derivation runs again each minute from the same snapshots. */
  const [nowTick, setNowTick] = createSignal(0);
  const nowTimer = setInterval(() => setNowTick((tick) => tick + 1), 60_000);
  onCleanup(() => clearInterval(nowTimer));
  const liveStatus = createMemo((): CompanyLiveStatus | null => {
    void nowTick();
    const snap = liveSnap;
    if (!snap.loaded || snap.org === null) return null;
    return deriveCompanyLiveStatus({
      org: snap.org,
      tasksByAgent: new Map(Object.entries(snap.tasksByAgent)),
      agentStates: agentStates(),
      runsByAgent: new Map(Object.entries(snap.runsByAgent)),
      waitsByAgent: new Map(Object.entries(snap.waitsByAgent)),
      now: Date.now(),
    });
  });
  /** The task nodes that work now: their canvas nodes pulse (W4, R4). */
  const workingTaskNodeIds = createMemo(() => liveStatus()?.workingTaskNodeIds);
  /**
   * The blockers of each canvas node. Every blocker signs the agent node, so it stays
   * visible even when its task node hides past the display limit, and a task blocker
   * also signs its own task node. No blocker, no sign: the canvas carries no panel.
   */
  const nodeBlockers = createMemo((): Readonly<Record<string, readonly WorkflowNodeBlocker[]>> => {
    const byNode: Record<string, WorkflowNodeBlocker[]> = {};
    for (const item of liveStatus()?.blocked ?? []) {
      const blocker: WorkflowNodeBlocker = {
        what: item.what,
        reasonKey: item.reason.key,
        detail: item.reason.detail,
        since: item.since,
        agentId: item.agentId,
      };
      const agentNodeId = companyAgentNodeId(item.agentId);
      const agentBlockers = byNode[agentNodeId] ?? [];
      agentBlockers.push(blocker);
      byNode[agentNodeId] = agentBlockers;
      if (item.nodeId !== agentNodeId) {
        const nodeBlockers = byNode[item.nodeId] ?? [];
        nodeBlockers.push(blocker);
        byNode[item.nodeId] = nodeBlockers;
      }
    }
    return byNode;
  });
  // The company workflow (T1) exists before the person looks for it: the background sync
  // runs it on every org event, and the page still makes and syncs it once per visit as
  // a safety net, in the background. A failure leaves the page as it was, and the banner
  // below says the sync is pending instead of failing silently (R5.4).
  const syncDeps = (): CompanyWorkflowDeps => {
    const server = () => servers().find((entry) => entry.id === props.serverId);
    return {
      listWorkflows: () => props.host.workflows.list(),
      getWorkflow: (workflowId) => props.host.workflows.get(workflowId),
      createWorkflow: (input) => props.host.workflows.create(input),
      saveGraph: (input) => props.host.workflows.saveGraph(input),
      readOrg: () => desktopCompanyOrgPort(props.serverId).org(),
      readDivisions: () =>
        desktopCompanyOrgPort(props.serverId)
          .divisions()
          .then((list) => list.divisions),
      readTasks: (agentId) =>
        agentTasksPort(props.serverId)
          .listTasks(agentId)
          .then((snapshot) => snapshot.tasks),
      title: t("workflow.company.title", { company: server()?.name ?? props.serverId }),
    };
  };
  onSettled(() => {
    void runCompanyWorkflowSync(props.serverId, syncDeps());
  });
  /** The last background sync: `pending` while one waits or runs, `failed` when it failed. */
  const syncStatus = () => companyWorkflowSyncStatus(props.serverId);
  /** The node of the contracted CEO, which carries the starting-point mark (R1). */
  const startingNodeIds = createMemo(() => {
    const nodeId = companyWorkflowCeoNodeId(props.serverId);
    return nodeId === undefined ? undefined : new Set([nodeId]);
  });
  /** The workflow that a notification asks this server's page to open. */
  const request = {
    workflowId: () => {
      const requested = usage.workflowRequest();
      return requested?.serverId === props.serverId ? requested.workflowId : undefined;
    },
    taken: usage.takeWorkflowRequest,
  };
  return (
    <div class="workflow-page">
      <Show when={syncStatus() === "pending" || syncStatus() === "failed"}>
        <div class="workflow-sync-banner" role="status">
          <span>{t(syncStatus() === "failed" ? "workflow.company.syncFailed" : "workflow.company.syncPending")}</span>
          <Button type="button" size="sm" onClick={() => void runCompanyWorkflowSync(props.serverId, syncDeps())}>
            {t("workflow.company.syncRetry")}
          </Button>
        </div>
      </Show>
      <WorkflowsCanvas
        host={props.host}
        serverId={props.serverId}
        admin={props.admin}
        agents={agentList()}
        models={modelOptions()}
        status={agentStatus()}
        self={signedInAccount()?.name ?? undefined}
        request={request}
        workingAgentIds={workingAgentIds()}
        workingTaskNodeIds={workingTaskNodeIds()}
        nodeBlockers={nodeBlockers()}
        startingNodeIds={startingNodeIds()}
        onOpenAgent={(agentId) =>
          windowPage.openOrgStructure(null, { serverId: props.serverId, nodeId: `agent:${agentId}` })
        }
      />
    </div>
  );
}
