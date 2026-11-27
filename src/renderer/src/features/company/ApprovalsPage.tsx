import type { AgentApproval, AgentTask, AgentTaskAwaitedReply } from "@openbot/contracts/ipc";
import type { AppTextKey } from "@openbot/i18n";
import { Button, ShieldCheck, Tabs } from "@openbot/ui";
import { AgentTaskMark, type AgentTaskWait, agentTaskStatus } from "@openbot/ui/features/conversation/AgentTasks";
import { PageHeader } from "@openbot/ui/features/window/PageHeader";
import { currentText, useText } from "@openbot/ui/text";
import { createEffect, createMemo, createSignal, createStore, For, Show } from "solid-js";
import { actionToast } from "../../action-toast";
import { useLayout } from "../../layout";
import { useNavigation } from "../../navigation";
import { useTurns } from "../../turns";
import { agentTasksPort } from "../agent-tasks/agent-tasks-port";
import { useAgentThreads } from "../agent-threads/agent-threads-context";
import { useAgents } from "../agents/agents-context";
import { useWindowPage } from "../window/window-page-context";
import { useCompany } from "./company-context";

/** The title of an approval, by its kind: the same words the chat approval card uses. */
function approvalTitleKey(approval: AgentApproval): AppTextKey {
  if (approval.kind === "file-change") return "prompt.approval.title.fileChange";
  if (approval.kind === "permissions") return "prompt.approval.title.permissions";
  return "prompt.approval.title.command";
}

/** One task of the company, with what waits on it. A row of the Approvals page. */
interface ApprovalRow {
  task: AgentTask;
  /** The first waiting approval of the task's thread, if one waits. */
  approval: AgentApproval | undefined;
  /** How many approvals wait on the task's thread. */
  approvalCount: number;
  /** The replies of other agents that have not come back yet. */
  awaited: AgentTaskAwaitedReply[];
  /** True when the task waits for another party to finish (Q4-(a)). */
  pending: boolean;
}

interface ApprovalsLoad {
  tasks: AgentTask[];
  loaded: boolean;
}

/**
 * The Approvals page (Tahap 2, Perintah 6): the tasks of the active company that wait for
 * another party to finish 100% (Q4-(a)), and all its tasks. A row is one task. The "Waits
 * for" column names the party; the "Problem note" column is separate (Q4-(b)) and never the
 * approval `reason`: it holds what is blocked — the command, the files or permissions, the
 * reply that still waits, or the error of the last turn that failed. Approve/Reject answer
 * the waiting approval through `RespondToApprovalInput`; a task that only waits for another
 * agent has no decision to make, so its row opens the task in its agent's chat instead.
 * Join requests stay in the Members queue, not here.
 */
export function ApprovalsPage() {
  const { t, errorMessage } = useText();
  const windowPage = useWindowPage();
  const { selectedCompany } = useCompany();
  const { agentList } = useAgents();
  const { approvals, respondToApprovalRequest } = useTurns();
  const tabs = useAgentThreads();
  const { selectAgent } = useNavigation();
  const layout = useLayout();
  const [load, setLoad] = createStore<ApprovalsLoad>({ tasks: [], loaded: false });
  const [loadError, setLoadError] = createSignal<string | null>(null);
  /** The approval being answered, as `agentId:requestId`. Its buttons stay disabled until then. */
  const [answering, setAnswering] = createSignal<string | null>(null);

  const serverId = () => selectedCompany()?.id;
  const agentIds = () => agentList().map((agent) => agent.id);
  const agentById = createMemo(() => new Map(agentList().map((agent) => [agent.id, agent] as const)));
  let generation = 0;

  /** Reads the task lists of the company, as the dashboard does. A list that fails stays empty. */
  async function loadApprovals(id: string, ids: readonly string[]): Promise<void> {
    const request = ++generation;
    const lists = await Promise.all(
      ids.map((agentId) =>
        agentTasksPort(id)
          .listTasks(agentId)
          .then((snapshot) => snapshot.tasks)
          .catch((): AgentTask[] => []),
      ),
    );
    if (request !== generation) return;
    setLoad((draft) => {
      draft.tasks = lists.flat();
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
      void loadApprovals(id, agents).catch((caught: unknown) =>
        setLoadError(errorMessage(caught, t("company.dashboard.sectionUnavailable"))),
      );
    },
  );

  const rows = createMemo<ApprovalRow[]>(() => {
    const waiting = new Map<string, AgentApproval[]>();
    for (const approval of approvals()) {
      const key = `${approval.agentId}:${approval.threadId}`;
      const list = waiting.get(key) ?? [];
      list.push(approval);
      waiting.set(key, list);
    }
    return load.tasks
      .map((task) => {
        const threadApprovals = waiting.get(`${task.agentId}:${task.threadId}`) ?? [];
        const awaited = task.awaitedReplies ?? [];
        return {
          task,
          approval: threadApprovals[0],
          approvalCount: threadApprovals.length,
          awaited,
          pending: threadApprovals.length > 0 || awaited.length > 0,
        };
      })
      .sort((a, b) => b.task.updatedAt.localeCompare(a.task.updatedAt));
  });
  const pending = createMemo(() => rows().filter((row) => row.pending));

  /** The names of the agents a task waits for, in list order. */
  function recipientNames(awaited: readonly AgentTaskAwaitedReply[]): string {
    return awaited.map((reply) => agentById().get(reply.recipientAgentId)?.name ?? reply.recipientAgentId).join(", ");
  }

  /** Who the task waits for: the user, another agent, or both. */
  function waitsFor(row: ApprovalRow): string {
    if (row.approval && row.awaited.length > 0)
      return t("company.approvals.waitsApprovalAndReply", { name: recipientNames(row.awaited) });
    if (row.approval) return t("company.approvals.waitsApproval");
    if (row.awaited.length > 0) return t("company.approvals.waitsReplyKind");
    return "—";
  }

  /**
   * The problem note of a row (Q4-(b), a separate column, never the approval `reason`): what
   * is blocked. An approval first, since it is the decision at hand; then the error of a
   * turn that failed; then the reply that still waits.
   */
  function problemNote(row: ApprovalRow): string {
    const approval = row.approval;
    if (approval) {
      if (approval.kind === "command") return approval.command ?? t(approvalTitleKey(approval));
      if (approval.kind === "file-change") return approval.grantRoot ?? t("prompt.approval.agentWorkspace");
      const permissions = approval.permissions;
      if (permissions) {
        const details = [
          ...(permissions.network ? [t("prompt.approval.network")] : []),
          ...permissions.fileSystem.read.map((path) => t("prompt.approval.read", { path })),
          ...permissions.fileSystem.write.map((path) => t("prompt.approval.write", { path })),
        ];
        if (details.length > 0) return details.join(" · ");
      }
      return t(approvalTitleKey(approval));
    }
    if (row.task.error) return row.task.error;
    if (row.awaited.length > 0) return t("company.approvals.awaitedNote", { name: recipientNames(row.awaited) });
    return "—";
  }

  /** Answers the waiting approval of a row. False when the host could not take the answer. */
  async function answer(row: ApprovalRow, decision: "accept" | "decline"): Promise<void> {
    const approval = row.approval;
    if (!approval) return;
    const key = `${approval.agentId}:${approval.requestId}`;
    if (answering() !== null) return;
    setAnswering(key);
    try {
      await respondToApprovalRequest(approval.agentId, approval.requestId, decision, {
        onError: (error) => {
          const { t, errorMessage } = currentText();
          actionToast.error(errorMessage(error, t("app.errorStatus.approval")));
        },
      });
    } finally {
      setAnswering((current) => (current === key ? null : current));
    }
  }

  /**
   * Opens a task as a thread tab in its agent's chat, and leaves the page (Q9, Tahap 2): the
   * task detail is the agent's full chat page. An archived task is restored first, as in a
   * thread tab.
   */
  async function openTaskInChat(task: AgentTask): Promise<void> {
    const id = selectedCompany()?.id;
    if (task.state === "closed" && id) {
      try {
        await agentTasksPort(id).reopenTask({ agentId: task.agentId, taskId: task.id });
      } catch (error) {
        const { t, errorMessage } = currentText();
        actionToast.error(errorMessage(error, t("conversation.threads.error.restore")));
        return;
      }
    }
    tabs.open(task.agentId, task.id);
    layout.setSidebarView("agents");
    selectAgent(task.agentId);
    layout.setSidebarClosed(true);
  }

  return (
    <section class="company-dashboard" aria-label={t("company.approvals.title")}>
      {/* No header frame, as the Tahap 1 stub: `PageHeader` hides its Back button when the
          frame is `"window"` (the desktop top row), and this page always needs its way back
          to the dashboard. */}
      <PageHeader title={t("company.approvals.title")} onBack={() => windowPage.openDashboard()} />
      <Show when={selectedCompany()} fallback={<p class="companies-empty">{t("company.page.empty")}</p>}>
        <Show when={loadError()}>{(error) => <p class="companies-empty">{error()}</p>}</Show>
        <Show when={load.loaded} fallback={<p class="companies-empty">{t("common.loading")}</p>}>
          <Tabs.Root defaultValue="pending">
            <Tabs.List class="company-approvals-tabs" aria-label={t("company.approvals.title")}>
              <Tabs.Trigger value="pending" class="company-approvals-tab">
                {t("company.approvals.pending")} ({pending().length})
              </Tabs.Trigger>
              <Tabs.Trigger value="all" class="company-approvals-tab">
                {t("company.approvals.all")} ({rows().length})
              </Tabs.Trigger>
            </Tabs.List>
            <Tabs.Content value="pending">
              <ApprovalsTable
                rows={pending()}
                emptyText={t("company.approvals.empty")}
                waitsFor={waitsFor}
                problemNote={problemNote}
                answering={answering}
                onAnswer={answer}
                onOpen={openTaskInChat}
              />
            </Tabs.Content>
            <Tabs.Content value="all">
              <ApprovalsTable
                rows={rows()}
                emptyText={t("company.approvals.emptyAll")}
                waitsFor={waitsFor}
                problemNote={problemNote}
                answering={answering}
                onAnswer={answer}
                onOpen={openTaskInChat}
              />
            </Tabs.Content>
          </Tabs.Root>
        </Show>
      </Show>
    </section>
  );
}

/** The table of approval rows: task, who it waits for, its problem note, and its actions. */
function ApprovalsTable(props: {
  rows: readonly ApprovalRow[];
  emptyText: string;
  waitsFor: (row: ApprovalRow) => string;
  problemNote: (row: ApprovalRow) => string;
  answering: () => string | null;
  onAnswer: (row: ApprovalRow, decision: "accept" | "decline") => void;
  onOpen: (task: AgentTask) => void;
}) {
  const { t } = useText();
  const { agentList } = useAgents();
  const agentById = createMemo(() => new Map(agentList().map((agent) => [agent.id, agent] as const)));
  return (
    <Show
      when={props.rows.length > 0}
      fallback={
        <p class="companies-empty company-approvals-empty">
          <ShieldCheck aria-hidden="true" />
          {props.emptyText}
        </p>
      }
    >
      <table class="company-approvals-table">
        <thead>
          <tr>
            <th scope="col">{t("company.approvals.columnTask")}</th>
            <th scope="col">{t("company.approvals.columnWaitsFor")}</th>
            <th scope="col">{t("company.approvals.columnProblem")}</th>
            <th scope="col">{t("company.approvals.columnActions")}</th>
          </tr>
        </thead>
        <tbody>
          <For each={props.rows}>
            {(row) => {
              const task = () => row.task;
              const wait: AgentTaskWait = row.approval ? "approval" : undefined;
              const agent = () => agentById().get(task().agentId);
              const answeringKey = () => (row.approval ? `${row.approval.agentId}:${row.approval.requestId}` : null);
              const busy = () => answeringKey() !== null && props.answering() === answeringKey();
              return (
                <tr>
                  <td class="company-approvals-task">
                    <Button
                      type="button"
                      variant="ghost"
                      class="company-approvals-task-button"
                      aria-label={t("conversation.tasks.page.row", {
                        title: task().title,
                        agent: agent()?.name ?? task().agentId,
                        status: agentTaskStatus(task(), t, wait),
                      })}
                      onClick={() => props.onOpen(task())}
                    >
                      <AgentTaskMark task={task()} wait={wait} decorative />
                      <span class="company-approvals-task-title" title={task().title}>
                        {task().title}
                      </span>
                      <span class="company-approvals-task-agent">{agent()?.name ?? task().agentId}</span>
                    </Button>
                  </td>
                  <td>{props.waitsFor(row)}</td>
                  <td class="company-approvals-note">{props.problemNote(row)}</td>
                  <td>
                    <div class="company-approvals-actions">
                      <Show
                        when={row.approval}
                        fallback={
                          <Button type="button" variant="ghost" size="sm" onClick={() => props.onOpen(task())}>
                            {t("common.open")}
                          </Button>
                        }
                      >
                        <Button
                          type="button"
                          variant="default"
                          size="sm"
                          disabled={busy()}
                          onClick={() => props.onAnswer(row, "accept")}
                        >
                          {t("prompt.approval.allow")}
                        </Button>
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          disabled={busy()}
                          onClick={() => props.onAnswer(row, "decline")}
                        >
                          {t("prompt.approval.deny")}
                        </Button>
                      </Show>
                    </div>
                  </td>
                </tr>
              );
            }}
          </For>
        </tbody>
      </table>
    </Show>
  );
}
