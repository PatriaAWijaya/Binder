import { WORKFLOWS_CAPABILITY } from "@openbot/contracts/team-protocol/workflows-v1";
import { useText } from "@openbot/ui/text";
import { createMemo, onSettled, Show } from "solid-js";
import { useAuth } from "../account/account-context";
import { createAgentActivity } from "../agents/agent-activity";
import { useAgents } from "../agents/agents-context";
import { desktopCompanyOrgPort } from "../servers/company-org-port";
import { serverRoleCanAdminister, serverSupportsCapability } from "../servers/server-capabilities";
import { useServers } from "../servers/servers-context";
import { useUsage } from "../usage/usage-context";
import { useWindowPage } from "../window/window-page-context";
import { ensureCompanyWorkflow } from "./company-workflow";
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
  // The company workflow (T1) exists before the person looks for it: the page
  // makes and syncs it once per visit, in the background, and a failure leaves
  // the page as it was.
  onSettled(() => {
    const server = () => servers().find((entry) => entry.id === props.serverId);
    void ensureCompanyWorkflow({
      listWorkflows: () => props.host.workflows.list(),
      getWorkflow: (workflowId) => props.host.workflows.get(workflowId),
      createWorkflow: (input) => props.host.workflows.create(input),
      saveGraph: (input) => props.host.workflows.saveGraph(input),
      readOrg: () => desktopCompanyOrgPort(props.serverId).org(),
      title: t("workflow.company.title", { company: server()?.name ?? props.serverId }),
    }).catch(() => undefined);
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
      onOpenAgent={(agentId) =>
        windowPage.openOrgStructure(null, { serverId: props.serverId, nodeId: `agent:${agentId}` })
      }
    />
  );
}
