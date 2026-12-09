/** A task step: one `AgentTask` mirrored on the canvas, under the agent that does it. */

import type { AppTextKey } from "@openbot/i18n";
import { Check, Clock3, ListChecks, LoaderCircle, Minus, Textarea, X } from "@openbot/ui";
import { Show, untrack } from "solid-js";
import { useText } from "../../text";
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
  const [locked, setLocked] = useLocked(() => props.id);
  const failed = () => status() === "failed" || status() === "interrupted";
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
          <span>{t(STATUS_LABEL[status()])}</span>
        </p>
        <Show when={failed() && error().trim() !== ""}>
          <p class="wfn-task-error">{error()}</p>
        </Show>
      </Field>
    </NodeShell>
  );
}
