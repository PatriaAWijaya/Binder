import type { AgentTask, DraftAttachment } from "@openbot/contracts/ipc";
import type { AppTextKey } from "@openbot/i18n";
import {
  plainTaskTitle,
  TASKS_CLOSED_SHOWN,
  type TasksSectionId,
  taskSections,
  taskTone,
} from "@openbot/team-client/agent-tasks";
import { ArrowUp, Button, LoaderCircle, Mic, X } from "@openbot/ui";
import type { AgentProfile } from "@openbot/ui/data";
import { AgentAvatar } from "@openbot/ui/features/agents/AgentAvatar";
import { AgentSearchSelect, agentOf } from "@openbot/ui/features/agents/AgentSearchSelect";
import { AgentTaskMark, type AgentTaskWait, agentTaskStatus } from "@openbot/ui/features/conversation/AgentTasks";
import {
  ComposerAttachmentRow,
  type ComposerPendingImage,
} from "@openbot/ui/features/conversation/ComposerAttachmentRow";
import {
  ComposerEditor,
  type ComposerPasteResult,
  type ComposerSelection,
} from "@openbot/ui/features/conversation/ComposerEditor";
import { ComposerNotice } from "@openbot/ui/features/conversation/ComposerNotice";
import { ComposerStackCard } from "@openbot/ui/features/conversation/ComposerStackCard";
import type { SendShortcut } from "@openbot/ui/features/conversation/send-shortcut";
import {
  type VoicePhase,
  VoiceRecordingMorph,
  voiceButtonLabel,
} from "@openbot/ui/features/conversation/VoiceRecordingMorph";
import { PageHeader, type PageHeaderFrame } from "@openbot/ui/features/window/PageHeader";
import { useText } from "@openbot/ui/text";
import { createStore, createUniqueId, For, Show } from "solid-js";
import { createComposerRowsResize } from "../conversation/createComposerRowsResize";
import { TasksEmptyBoard, TasksEmptyPitch } from "./TasksEmpty";

/** The microphone of the Tasks composer. The page shows it; the app records and transcribes. */
export interface TasksVoice {
  phase: VoicePhase;
  levels: readonly number[];
  elapsedSeconds: number;
  /** The words the recording heard so far. */
  liveText: string;
  /** The download progress of the voice model, in percent, while the phase is "preparing". */
  modelProgress: number | null;
  onStart: () => void;
  onCancel: () => void;
  onFinish: () => void;
  /** True while another message box on the page records. */
  blocked?: boolean | undefined;
}

/** The task of the last start, in the line under the composer. */
interface TasksTook {
  task: AgentTask;
  /** True while the start waits: Undo cancels it, and the agent can change. */
  pending: boolean;
}

interface TasksPageProps {
  hostName: string;
  onBack?: (() => void) | undefined;
  /** In the app window, the header has no Back button and no server name. */
  frame?: PageHeaderFrame | undefined;
  agents: AgentProfile[];
  /** The tasks of all agents, also a start that waits. */
  tasks: readonly AgentTask[];
  /** Whether the task lists of all agents loaded. Only then does a page with no task show how tasks work. */
  loaded?: boolean | undefined;
  /** The agent of the next task. */
  agentId: string;
  onAgentChange: (agentId: string) => void;
  draft: string;
  onDraftChange: (text: string) => void;
  /** The files of the next task. The text names each one where it was added. */
  files?: readonly DraftAttachment[] | undefined;
  /** The files in the thumbnail row: each image, and each other file that the text no longer names. */
  rowFiles?: readonly DraftAttachment[] | undefined;
  /** The pasted images that still import, with their local previews. */
  pendingImages?: readonly ComposerPendingImage[] | undefined;
  onRemoveFile?: ((attachment: DraftAttachment) => void) | undefined;
  /** Receives pasted files and long text pastes, as `ComposerEditor` says. Without it, a file paste does nothing here. */
  onPasteFiles?:
    | ((files: File[], selection: ComposerSelection, text?: string) => Promise<ComposerPasteResult | undefined>)
    | undefined;
  /** Each change moves the focus to the composer. */
  focusRequest: number;
  /** The text of a start that failed. The draft is back in the composer. */
  startError: string | null;
  onDismissStartError: () => void;
  onStart: () => void;
  voice?: TasksVoice | undefined;
  took: TasksTook | null;
  onTookAgentChange: (agentId: string) => void;
  onUndo: () => void;
  onOpenTook: () => void;
  onDismissTook: () => void;
  /** Opens the task as a thread tab in its agent's chat, and leaves the page. */
  onSelect: (taskId: string) => void;
  /** What the task's running turn waits for from the person: an approval, or an answer in the chat. */
  waitOf?: ((task: AgentTask) => AgentTaskWait) | undefined;
  /** The user's send shortcut for the composer. */
  sendShortcut?: SendShortcut | undefined;
  /** The window draws the macOS window controls over the image viewer's top start corner. */
  macWindowControls?: boolean | undefined;
}

/**
 * The composer of the Tasks page: the conversation composer, and the agent selector in its toolbar.
 * Enter starts the task and Shift+Enter adds a line. The microphone dictates the task, as in a chat.
 */
function TasksComposer(props: TasksPageProps) {
  const { t } = useText();
  const phase = (): VoicePhase => props.voice?.phase ?? "idle";
  const busy = () => phase() === "requesting" || phase() === "preparing" || phase() === "transcribing";
  const draftRows = createComposerRowsResize();
  const hasRow = () => (props.rowFiles?.length ?? 0) > 0 || (props.pendingImages?.length ?? 0) > 0;
  // A start of files only names them, so it has a title too.
  const canStart = () =>
    phase() === "recording" ||
    (phase() === "idle" && (plainTaskTitle(props.draft) !== "" || (props.files?.length ?? 0) > 0));
  const start = () => {
    if (canStart()) props.onStart();
  };
  const send = () => (
    <Button
      type="submit"
      variant="ghost"
      class="voice-button"
      aria-label={phase() === "recording" ? t("composer.send.voice") : t("conversation.tasks.page.start")}
      disabled={!canStart()}
    >
      <ArrowUp aria-hidden="true" />
    </Button>
  );
  return (
    <div class="composer-wrap tasks-page-composer">
      <div class="composer-stack">
        <ComposerStackCard when={props.startError}>
          {(body) => (
            <ComposerNotice
              tone="danger"
              title={t("conversation.tasks.error.start")}
              body={body()}
              onDismiss={props.onDismissStartError}
            />
          )}
        </ComposerStackCard>
      </div>
      <form
        ref={draftRows.form}
        class="composer"
        // One row, as the chat input. With files, the file row is above the text and the agent is under it.
        data-compact={hasRow() ? undefined : ""}
        data-has-attachments={hasRow() ? "" : undefined}
        onSubmit={(event) => {
          event.preventDefault();
          start();
        }}
      >
        <ComposerAttachmentRow
          attachments={props.rowFiles ?? []}
          pending={props.pendingImages}
          removeDisabled={phase() === "transcribing"}
          onRemove={(attachment) => props.onRemoveFile?.(attachment)}
          macWindowControls={props.macWindowControls}
        />
        <div class="composer-input-label" ref={draftRows.label}>
          <ComposerEditor
            agentId={undefined}
            agents={props.agents}
            value={props.draft}
            placeholder={t("conversation.tasks.page.ask")}
            ariaLabel={t("conversation.tasks.page.ask")}
            disabled={phase() === "transcribing"}
            focusRequest={props.focusRequest}
            dictation={{ text: props.voice?.liveText ?? "", final: phase() === "transcribing" }}
            sendShortcut={props.sendShortcut}
            onSubmit={start}
            onValueChange={props.onDraftChange}
            attachments={props.files ? [...props.files] : undefined}
            onPasteFiles={props.onPasteFiles}
          />
        </div>
        <div class="composer-toolbar">
          <div class="tasks-page-composer-agent">
            <AgentSearchSelect
              agents={props.agents}
              agentId={props.agentId}
              label={t("conversation.tasks.page.agent", {
                name: agentOf(props.agents, props.agentId)?.name ?? props.agentId,
              })}
              onChange={props.onAgentChange}
            />
          </div>
          <div class="composer-primary-actions">
            <Show when={props.voice} fallback={send()}>
              {(voice) => (
                <>
                  <Show when={phase() === "preparing"}>
                    <span class="voice-model-progress" role="status">
                      {t("composer.voice.progress", { progress: voice().modelProgress ?? 0 })}
                    </span>
                  </Show>
                  <VoiceRecordingMorph
                    recording={phase() === "recording"}
                    levels={[...voice().levels]}
                    elapsedSeconds={voice().elapsedSeconds}
                    onCancel={() => voice().onCancel()}
                    onFinish={() => voice().onFinish()}
                    onSend={start}
                    send={send()}
                  >
                    <Button
                      type="button"
                      variant="ghost"
                      class="dictation-button"
                      aria-label={t(voiceButtonLabel(phase()))}
                      disabled={busy() || voice().blocked === true}
                      onClick={() => voice().onStart()}
                    >
                      <Show when={busy()} fallback={<Mic aria-hidden="true" />}>
                        <LoaderCircle class="composer-spinner" aria-hidden="true" />
                      </Show>
                    </Button>
                  </VoiceRecordingMorph>
                </>
              )}
            </Show>
          </div>
        </div>
      </form>
    </div>
  );
}

/** The line under the composer after a start: the agent that took the task, Undo, and Open. */
function TaskTookLine(props: TasksPageProps & { took: TasksTook }) {
  const { t } = useText();
  const agent = () => agentOf(props.agents, props.took.task.agentId);
  return (
    <div class="tasks-page-took">
      <Show
        when={props.took.pending}
        fallback={
          <span class="tasks-page-took-agent">
            <AgentAvatar agent={agent()} class="tasks-page-avatar" />
            <span>{agent()?.name ?? props.took.task.agentId}</span>
          </span>
        }
      >
        <AgentSearchSelect
          agents={props.agents}
          agentId={props.took.task.agentId}
          label={t("conversation.tasks.page.reassign", {
            title: props.took.task.title,
            name: agent()?.name ?? props.took.task.agentId,
          })}
          onChange={props.onTookAgentChange}
        />
      </Show>
      <span class="tasks-page-took-text">{t("conversation.tasks.page.took", { title: props.took.task.title })}</span>
      <Show when={props.took.pending}>
        <Button type="button" variant="ghost" size="sm" onClick={() => props.onUndo()}>
          {t("conversation.tasks.page.undo")}
        </Button>
      </Show>
      <Button type="button" variant="ghost" size="sm" onClick={() => props.onOpenTook()}>
        {t("common.open")}
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon-xs"
        aria-label={t("conversation.tasks.page.dismiss")}
        onClick={() => props.onDismissTook()}
      >
        <X aria-hidden="true" />
      </Button>
    </div>
  );
}

/** One task in the list: its mark, title and state, and the face of its agent at the end. */
function TaskRow(props: { task: AgentTask; agent: AgentProfile | undefined; wait: AgentTaskWait; onOpen: () => void }) {
  const { t } = useText();
  const status = () => agentTaskStatus(props.task, t, props.wait);
  return (
    <Button
      type="button"
      variant="ghost"
      class="tasks-page-row"
      aria-label={t("conversation.tasks.page.row", {
        title: props.task.title,
        agent: props.agent?.name ?? props.task.agentId,
        status: status(),
      })}
      onClick={() => props.onOpen()}
    >
      <AgentTaskMark task={props.task} decorative />
      <span class="tasks-page-row-title" title={props.task.title}>
        {props.task.title}
      </span>
      <span class="tasks-page-status" data-tone={props.wait ? "attention" : taskTone(props.task)}>
        {status()}
      </span>
      <AgentAvatar agent={props.agent} class="tasks-page-avatar" />
    </Button>
  );
}

const SECTION_TITLE = {
  needsYou: "conversation.tasks.section.needsYou",
  working: "conversation.tasks.section.working",
  waiting: "conversation.tasks.section.waiting",
  unread: "conversation.tasks.section.unread",
  read: "conversation.tasks.section.read",
  closed: "conversation.threads.archived",
} as const satisfies Record<TasksSectionId, AppTextKey>;

/** The tasks by what they need, each section with its heading. The archived tasks are faded. */
function TasksList(props: TasksPageProps) {
  const { t } = useText();
  const ids = createUniqueId();
  const [view, setView] = createStore({ showAllClosed: false });
  const waitOf = (task: AgentTask) => props.waitOf?.(task);
  const sections = () => taskSections(props.tasks, view.showAllClosed, undefined, (task) => waitOf(task) !== undefined);
  return (
    <For each={sections()} keyed={(section) => section.id}>
      {(section) => (
        <Show when={section().tasks.length > 0}>
          <section
            class="tasks-page-section"
            data-closed={section().id === "closed" ? "" : undefined}
            aria-labelledby={`${ids}-${section().id}`}
          >
            <h3 id={`${ids}-${section().id}`} class="tasks-page-section-heading">
              <span>{t(SECTION_TITLE[section().id])}</span>
              <span class="tasks-page-count">{section().count}</span>
            </h3>
            <ul class="tasks-page-list">
              <For each={section().tasks} keyed={(task) => task.id}>
                {(task) => (
                  <li data-arrived={props.took?.task.id === task().id ? "" : undefined}>
                    <TaskRow
                      task={task()}
                      agent={agentOf(props.agents, task().agentId)}
                      wait={waitOf(task())}
                      onOpen={() => props.onSelect(task().id)}
                    />
                  </li>
                )}
              </For>
            </ul>
            <Show when={section().id === "closed" && section().count > TASKS_CLOSED_SHOWN}>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                class="tasks-page-show-all"
                aria-expanded={view.showAllClosed ? "true" : "false"}
                onClick={() =>
                  setView((draft) => {
                    draft.showAllClosed = !draft.showAllClosed;
                  })
                }
              >
                {view.showAllClosed
                  ? t("conversation.tasks.showLess")
                  : t("conversation.tasks.showAll", { count: section().count })}
              </Button>
            </Show>
          </section>
        </Show>
      )}
    </For>
  );
}

/**
 * The Tasks page of a server, on desktop and on the web: one calm column for the tasks of all agents.
 * The composer is at the top, with the agent selector. Below it, the tasks by what they need. A start
 * can be undone for a few seconds. A task opens as a thread tab in its agent's chat.
 */
export function TasksPage(props: TasksPageProps) {
  const { t } = useText();
  const headingId = createUniqueId();
  // The first start adds a task that waits, so the page shows the list as soon as the user sends.
  const empty = () => props.loaded === true && props.tasks.length === 0;
  return (
    <section class="tasks-page" aria-labelledby={headingId} data-empty={empty() ? "" : undefined}>
      <div class="tasks-page-scroll">
        <div class="tasks-page-column">
          <PageHeader
            class="tasks-page-header"
            title={t("conversation.tasks.title")}
            hostName={props.hostName}
            headingId={headingId}
            onBack={props.onBack}
            frame={props.frame}
          />
          <Show when={empty()}>
            <TasksEmptyPitch />
          </Show>
          <TasksComposer {...props} />
          <div class="tasks-page-took-slot" aria-live="polite">
            <Show when={props.took}>{(took) => <TaskTookLine {...props} took={took()} />}</Show>
          </div>
          <TasksList {...props} />
          <Show when={empty()}>
            <TasksEmptyBoard agents={props.agents} />
          </Show>
        </div>
      </div>
    </section>
  );
}
