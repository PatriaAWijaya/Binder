import { WORKFLOWS_CAPABILITY } from "@openbot/contracts/team-protocol/workflows-v1";
import { Button } from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import { createMemo, onSettled, Show } from "solid-js";
import { useAuth } from "../account/account-context";
import { agentTasksPort } from "../agent-tasks/agent-tasks-port";
import { createAgentActivity } from "../agents/agent-activity";
import { useAgents } from "../agents/agents-context";
import { desktopCompanyOrgPort } from "../servers/company-org-port";
import { serverRoleCanAdminister, serverSupportsCapability } from "../servers/server-capabilities";
import { useServers } from "../servers/servers-context";
import { useUsage } from "../usage/usage-context";
import { useWindowPage } from "../window/window-page-context";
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
        startingNodeIds={startingNodeIds()}
        onOpenAgent={(agentId) =>
          windowPage.openOrgStructure(null, { serverId: props.serverId, nodeId: `agent:${agentId}` })
        }
      />
    </div>
  );
}
