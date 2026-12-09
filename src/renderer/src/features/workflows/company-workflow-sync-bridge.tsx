import { WORKFLOWS_CAPABILITY } from "@openbot/contracts/team-protocol/workflows-v1";
import { useText } from "@openbot/ui/text";
import { createEffect, onCleanup } from "solid-js";
import { agentTasksPort } from "../agent-tasks/agent-tasks-port";
import { desktopCompanyOrgPort } from "../servers/company-org-port";
import { serverSupportsCapability } from "../servers/server-capabilities";
import { useServers } from "../servers/servers-context";
import { type CompanyWorkflowDeps, scheduleCompanyWorkflowSync } from "./company-workflow-sync";
import { desktopWorkflowHost } from "./workflows-port";

/**
 * The background sync of the company workflow (W1, R5): one subscriber to the organisation
 * events of every server, so a hire, an approval or a division change syncs the company
 * workflow even while the Workflows page is closed.
 *
 * A component rather than a context because it publishes nothing: it is a write-only edge
 * from the org events into the sync module. It renders `null` and sits inside
 * `ServersProvider`, above the server scope, so it outlives a server switch. It mounts
 * nothing per server view; the Workflows page keeps its own safety net for the visit.
 */
export function CompanyWorkflowSyncBridge() {
  const { t } = useText();
  const { servers } = useServers();
  /** The live subscription of each server, reconciled with the server list. */
  const subscriptions = new Map<string, () => void>();

  const syncDeps = (serverId: string): CompanyWorkflowDeps => {
    const server = () => servers().find((entry) => entry.id === serverId);
    const host = desktopWorkflowHost(serverId, server);
    return {
      listWorkflows: () => host.workflows.list(),
      getWorkflow: (workflowId) => host.workflows.get(workflowId),
      createWorkflow: (input) => host.workflows.create(input),
      saveGraph: (input) => host.workflows.saveGraph(input),
      readOrg: () => desktopCompanyOrgPort(serverId).org(),
      readDivisions: () =>
        desktopCompanyOrgPort(serverId)
          .divisions()
          .then((list) => list.divisions),
      readTasks: (agentId) =>
        agentTasksPort(serverId)
          .listTasks(agentId)
          .then((snapshot) => snapshot.tasks),
      title: t("workflow.company.title", { company: server()?.name ?? serverId }),
    };
  };

  // Two-arg form (Solid 2): the compute tracks the server list, the apply reconciles.
  createEffect(
    () => servers(),
    (live) => {
      const wanted = new Set<string>();
      for (const server of live) {
        // A joined server whose BINDER does not serve `workflows-v1` gets no sync: its
        // workflow calls would fail, and the page shows the "too old" notice instead.
        if (!serverSupportsCapability(server, WORKFLOWS_CAPABILITY)) continue;
        wanted.add(server.id);
        if (subscriptions.has(server.id)) continue;
        const deps = syncDeps(server.id);
        const unsubscribeOrg = desktopCompanyOrgPort(server.id).onChanged(() =>
          scheduleCompanyWorkflowSync(server.id, deps),
        );
        // A task change sends no org event, so the task nodes need their own
        // subscription (W3): a task made, finished or failed syncs the graph too.
        const unsubscribeTasks = window.openbot.agent.onScopedEvent((scoped) => {
          if (scoped.serverId === server.id && scoped.event.type === "agent-tasks-changed") {
            scheduleCompanyWorkflowSync(server.id, deps);
          }
        });
        subscriptions.set(server.id, () => {
          unsubscribeOrg();
          unsubscribeTasks();
        });
        // The first sync of this session, so the status is known even before any org event.
        scheduleCompanyWorkflowSync(server.id, deps);
      }
      for (const [serverId, unsubscribe] of subscriptions) {
        if (wanted.has(serverId)) continue;
        unsubscribe();
        subscriptions.delete(serverId);
      }
    },
  );

  onCleanup(() => {
    for (const unsubscribe of subscriptions.values()) unsubscribe();
    subscriptions.clear();
  });

  return null;
}
