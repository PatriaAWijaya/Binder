/** A task step: one `AgentTask` mirrored on the canvas, under the agent that does it. */

import type { AppTextKey } from "@openbot/i18n";
import { Check, Clock3, ListChecks, LoaderCircle, Minus, Textarea, X } from "@openbot/ui";
import { Show, untrack } from "solid-js";
import { useText } from "../../text";
import { NodeBlockers } from "./WorkflowNodeBlocker";
import { Field, NodeShell, NodeToolbar, oneOf, useField, useLocked, useTextField } from "./workflow-node-parts";

/** The states a task node shows, as the company workflow sync writes them. */
export const TASK_NODE_STATUSES = [
  "running",
  "queued",
  "idle",
  "completed",
  "failed",
  "interrupted",
  "closed",
] as const;
export type TaskNodeStatus = (typeof TASK_NODE_STATUSES)[number];

/** The label of each task status. Failed and interrupted share one label, as on the org page. */
const STATUS_LABEL: Record<TaskNodeStatus, AppTextKey> = {
  running: "conversation.tasks.state.running",
  queued: "conversation.tasks.state.queued",
  idle: "conversation.tasks.state.new",
  completed: "orgStructure.taskCompleted",
  failed: "orgStructure.taskFailed",
  interrupted: "orgStructure.taskFailed",
  closed: "workflow.task.statusClosed",
};

/** The label of each queue hold, as the drain names it (W4, R4: the waiting reason is text). */
const HOLD_LABEL: Record<string, AppTextKey> = {
  "task-limit": "workflow.task.hold.taskLimit",
  "agent-restarting": "workflow.task.hold.agentRestarting",
  "usage-limit": "workflow.task.hold.usageLimit",
  "server-busy": "workflow.task.hold.serverBusy",
  "agent-busy": "workflow.task.hold.agentBusy",
  "one-turn": "workflow.task.hold.oneTurn",
};

/**
 * One task of an agent. The title is the task title, and the status line names what the
 * task does now — the sync writes both from the `AgentTask`, so a card the person edits
 * by hand keeps its own title until the sync owns it. The task runs in its own thread,
 * not in a workflow run, so the card has no run button: its status is the task's own.
 */
export function TaskNode(props: { id: string }) {
  const { t } = useText();
  const [title, setTitle] = useTextField(
    () => props.id,
    "title",
    untrack(() => ""),
  );
  const [status] = useField<TaskNodeStatus>(() => props.id, "status", "idle", oneOf(TASK_NODE_STATUSES));
  const [error] = useTextField(
    () => props.id,
    "error",
    untrack(() => ""),
  );
  /** Why the task waits in the queue, as the sync wrote it; empty unless the task is queued. */
  const [hold] = useTextField(
    () => props.id,
    "hold",
    untrack(() => ""),
  );
  const [locked, setLocked] = useLocked(() => props.id);
  const failed = () => status() === "failed" || status() === "interrupted";
  /** The status line: the status label, plus the hold reason while the task waits in the queue. */
  const statusText = () => {
    const label = t(STATUS_LABEL[status()]);
    if (status() !== "queued") return label;
    const holdKey = HOLD_LABEL[hold()];
    return holdKey === undefined ? label : `${label} — ${t(holdKey)}`;
  };
  return (
    <NodeShell
      id={props.id}
      label={t("workflow.task.title")}
      icon={<ListChecks aria-hidden="true" />}
      kind="task"
      inputs={["text"]}
      output="text"
      toolbar={<NodeToolbar id={props.id} name={t("workflow.task.title")} locked={locked()} onLock={setLocked} />}
    >
      <Field class="wfn-field-task">
        <Textarea
          class="wfn-input"
          aria-label={t("workflow.task.title")}
          placeholder={t("workflow.task.titlePlaceholder")}
          readonly={locked()}
          value={title()}
          onValueChange={setTitle}
        />
        <p class="wfn-task-status" data-status={status()}>
          <Show
            when={status() === "completed"}
            fallback={
              <Show
                when={failed()}
                fallback={
                  <Show
                    when={status() === "running"}
                    fallback={
                      <Show when={status() === "queued"} fallback={<Minus aria-hidden="true" />}>
                        <Clock3 aria-hidden="true" />
                      </Show>
                    }
                  >
                    <LoaderCircle aria-hidden="true" />
                  </Show>
                }
              >
                <X aria-hidden="true" />
              </Show>
            }
          >
            <Check aria-hidden="true" />
          </Show>
          <span>{statusText()}</span>
        </p>
        <Show when={failed() && error().trim() !== ""}>
          <p class="wfn-task-error">{error()}</p>
        </Show>
        <NodeBlockers id={props.id} />
      </Field>
    </NodeShell>
  );
}
