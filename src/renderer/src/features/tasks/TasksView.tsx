import {
  expandAttachmentReferences,
  removeAttachmentReferences,
  serializeAttachmentReference,
} from "@openbot/contracts/attachment-references";
import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import type {
  AgentApproval,
  AgentTask,
  AgentTasksSnapshot,
  AttachmentDataInput,
  AttachmentSummary,
  DraftAttachment,
} from "@openbot/contracts/ipc";
import type { AppTextKey } from "@openbot/i18n";
import { plainTaskTitle, taskApproval } from "@openbot/team-client/agent-tasks";
import type { AgentProfile } from "@openbot/ui/data";
import type { AgentTaskWait } from "@openbot/ui/features/conversation/AgentTasks";
import type { AttachmentDownloads, AttachmentMediaSource } from "@openbot/ui/features/conversation/AttachmentCards";
import type { ComposerPasteResult, ComposerSelection } from "@openbot/ui/features/conversation/ComposerEditor";
import type { SendShortcut } from "@openbot/ui/features/conversation/send-shortcut";
import { TasksPage, type TasksVoice } from "@openbot/ui/features/tasks/TasksPage";
import { currentText } from "@openbot/ui/text";
import { createEffect, createMemo, createSignal, createStore, onCleanup, untrack } from "solid-js";
import { actionToast } from "../../action-toast";
import { usePlatform } from "../../platform";
import { readAgentSelection, writeAgentSelection } from "../agents/agent-selection";
import { insertAtSelection, insertPastedText, rowAttachments } from "../conversation/composer-draft";
import { importPastedFiles, type PastePreview, pastePreviewTracker } from "../conversation/stores/composer-actions";
import { createPageHeaderFrame } from "../window/page-header-frame";
import type { TaskEvent, TasksSource } from "./tasks-port";

/** How long a start waits before it reaches the agent. Undo cancels it in this time. */
const UNDO_MS = 6_000;
/** The draft key of the start composer, for its paste previews. */
const START_FILES = "start";
/** The agent last chosen on this page for each server, kept apart from the chat agent. */
const TASK_AGENT_STORAGE_KEY = "openbot:task-agent:v1";

/** What the voice of the composer can do on the page: read and change the draft, and start a task. */
export interface TasksVoiceControls {
  serverId: () => string;
  draft: () => string;
  setDraft: (text: string) => void;
  /** Starts a task with this text. False when the text has nothing to do. */
  start: (text: string) => boolean;
  showError: (message: string) => void;
  focus: () => void;
}

/**
 * The files of a task message: a start or a message to a task. Only a server that takes files in a
 * side thread has them: this computer, or a host with `agent-thread-files-v1`.
 */
export interface TaskFiles {
  accepted: () => boolean;
  import: (data: AttachmentDataInput[], serverId: string) => Promise<DraftAttachment[]>;
  discard: (id: string, serverId: string) => Promise<void>;
}

/**
 * The voice of the composer: one recording at a time. `submit` sends while the composer records:
 * the transcript starts the task.
 */
export type TasksVoiceAdapter = TasksVoice & {
  submit: () => void;
};

interface TasksViewProps {
  serverId: string;
  hostName: string;
  onBack?: (() => void) | undefined;
  source: TasksSource;
  agents: AgentProfile[];
  /** Absent where the client cannot record. */
  voice?: ((controls: TasksVoiceControls) => TasksVoiceAdapter) | undefined;
  onOpenLink: (url: string) => void;
  onAttachmentAction: (attachment: AttachmentSummary, action: "open" | "reveal" | "download") => void;
  /** Absent where the client cannot send files with a task message. */
  files?: TaskFiles | undefined;
  /** Loads the images of a client that gets no `previewUrl`. */
  mediaSource?: AttachmentMediaSource | undefined;
  /** The download state of attachments from a joined server. */
  downloads?: AttachmentDownloads | undefined;
  /** The waiting approvals of the server's agents. */
  approvals: readonly AgentApproval[];
  /** The task to open in its agent's chat, once (Tahap 1, Perintah 2). Taken when the task list holds it. */
  taskSelectRequest?: (() => { serverId: string; taskId: string } | undefined) | undefined;
  /** Takes the task select request. */
  onTakeTaskSelectRequest?: (() => void) | undefined;
  onRespondApproval: (approval: AgentApproval, decision: "accept" | "decline") => Promise<boolean>;
  /** Whether the task's running turn waits for a question or a browser takeover, which the chat answers. */
  waitsForAnswer?: ((task: AgentTask) => boolean) | undefined;
  /** Opens the task as a thread tab in its agent's chat, and leaves the page. */
  onOpenInChat?: ((task: AgentTask) => void) | undefined;
  sendShortcut?: SendShortcut | undefined;
}

/** A start that waits for its Undo time. Its task shows in the list as queued. */
interface PendingStart {
  task: AgentTask;
  text: string;
  attachments: DraftAttachment[];
  clientMessageId: string;
  /** The server of the start. A server change commits it after `props.serverId` names the new one. */
  serverId: string;
  timer: ReturnType<typeof setTimeout>;
}

interface TasksViewState {
  /** The task list of each agent, by agent id. */
  snapshots: Record<string, AgentTasksSnapshot>;
  /** The files of the start composer's message box that the text does not name. */
  files: DraftAttachment[];
  pending: AgentTask | null;
  agentId: string;
  draft: string;
  focusRequest: number;
  startError: string | null;
  took: { taskId: string; pending: boolean } | null;
}

function toastError(error: unknown, fallback: AppTextKey): void {
  const { t, errorMessage } = currentText();
  actionToast.error(errorMessage(error, t(fallback)));
}

/**
 * The tasks of all agents of a server, on desktop and on the web. The page starts a task for the
 * chosen agent a few seconds after the send, so Undo can take it back; opening it or leaving the page
 * starts it at once.
 */
export function TasksView(props: TasksViewProps) {
  const [state, setState] = createStore<TasksViewState>({
    snapshots: {},
    files: [],
    pending: null,
    agentId: "",
    draft: "",
    focusRequest: 0,
    startError: null,
    took: null,
  });
  const { appInfo } = usePlatform();
  let pending: PendingStart | null = null;
  let generation = 0;
  const listRequests = new Map<string, number>();
  const [pastePreviews, setPastePreviews] = createSignal<readonly PastePreview[]>([]);
  const filesOf = () => state.files;
  const pendingImagesOf = () => pastePreviews().filter((preview) => preview.draftKey === START_FILES);
  const filesAccepted = () => props.files?.accepted() === true;

  function discardFiles(attachments: readonly DraftAttachment[], serverId: string): void {
    for (const attachment of attachments) void props.files?.discard(attachment.id, serverId).catch(() => undefined);
  }

  /** The text of the start composer's message box. */
  const textOf = () => state.draft;
  function setText(text: string): void {
    setState((draft) => {
      draft.draft = text;
    });
  }
  const rowFilesOf = () => rowAttachments(textOf(), filesOf());

  /**
   * Imports pasted files into the start composer's message box, and puts their references at the
   * selection, or at the end when the text changed. The files go to the server of the paste only.
   * `text` is the text of a long paste that `files` holds: when no file comes, that text goes at
   * the selection instead.
   */
  async function pasteFiles(
    files: ReadonlyArray<File | Promise<File>>,
    selection: ComposerSelection,
    text?: string,
  ): Promise<ComposerPasteResult | undefined> {
    const before = textOf();
    const fallback = (): ComposerPasteResult | undefined => {
      if (text === undefined) return;
      const result = insertPastedText(textOf(), text, { before, selection });
      if (result) setText(result.value);
      return result;
    };
    const port = props.files;
    if (!port || !filesAccepted()) return fallback();
    const current = generation;
    const serverId = untrack(() => props.serverId);
    const previews = pastePreviewTracker(START_FILES, setPastePreviews);
    try {
      const imported = await importPastedFiles(
        files,
        () => filesOf().length,
        (data) => port.import(data, serverId),
        previews.onAccepted,
      );
      if (current !== generation) {
        discardFiles(imported, serverId);
        return;
      }
      // Another paste can fill the box while this one imports.
      const accepted = imported.slice(0, Math.max(0, INPUT_LIMITS.attachments - filesOf().length));
      discardFiles(imported.slice(accepted.length), serverId);
      if (accepted.length < imported.length)
        actionToast.error(currentText().t("composer.error.attachmentLimit", { limit: INPUT_LIMITS.attachments }));
      if (!accepted.length) return fallback();
      setState((draft) => {
        draft.files = [...draft.files, ...accepted];
      });
      const references = accepted.map((file) => serializeAttachmentReference(file.name, file.id)).join(" ");
      const result = insertAtSelection(textOf(), references, { before, selection });
      // A message that would be too long keeps the files in the row only.
      if (result.value.length > INPUT_LIMITS.messageText) return;
      setText(result.value);
      return result;
    } catch (error) {
      if (current !== generation) return;
      toastError(error, "composer.error.keepAttachments");
      return fallback();
    } finally {
      previews.stop();
    }
  }

  function removeFile(attachment: DraftAttachment): void {
    setText(removeAttachmentReferences(textOf(), attachment.id));
    setState((draft) => {
      draft.files = draft.files.filter((file) => file.id !== attachment.id);
    });
    discardFiles(
      [attachment],
      untrack(() => props.serverId),
    );
  }

  /** Takes the files of the start composer out of the page state, for a message that carries them. */
  function takeFiles(): DraftAttachment[] {
    const taken = filesOf();
    if (taken.length)
      setState((draft) => {
        draft.files = [];
      });
    return taken;
  }

  /** Puts files back in front of the start composer's row, after a start that failed or was undone. */
  function returnFiles(attachments: readonly DraftAttachment[]): void {
    if (!attachments.length) return;
    setState((draft) => {
      draft.files = [...attachments, ...draft.files];
    });
  }

  // The agent chosen last on this server stays the default, so the user does not choose it again on each visit.
  const savedAgentId = createMemo(() => readAgentSelection(TASK_AGENT_STORAGE_KEY)[props.serverId] ?? "");
  const isListed = (id: string) => props.agents.some((agent) => agent.id === id);
  const agentId = () =>
    isListed(state.agentId) ? state.agentId : isListed(savedAgentId()) ? savedAgentId() : (props.agents[0]?.id ?? "");

  const tasks = createMemo<AgentTask[]>(() => {
    const listed = props.agents.flatMap((agent) => state.snapshots[agent.id]?.tasks ?? []);
    return state.pending ? [state.pending, ...listed] : listed;
  });
  const taskOf = (taskId: string) => tasks().find((task) => task.id === taskId);

  /** Stores a task list. A task that the list no longer has loses the took line that names it. */
  function setSnapshot(snapshot: AgentTasksSnapshot): void {
    const kept = new Set(snapshot.tasks.map((task) => task.id));
    const gone = (state.snapshots[snapshot.agentId]?.tasks ?? []).filter((task) => !kept.has(task.id));
    setState((draft) => {
      draft.snapshots[snapshot.agentId] = snapshot;
      for (const { id } of gone) {
        if (draft.took?.taskId === id) draft.took = null;
      }
    });
  }

  function applySnapshot(snapshot: AgentTasksSnapshot): void {
    listRequests.set(snapshot.agentId, (listRequests.get(snapshot.agentId) ?? 0) + 1);
    setSnapshot(snapshot);
  }

  /**
   * Applies a task event. The list event stores the lists; a conversation event has no reader
   * here now that the task detail is the agent's chat, which reads the conversation itself.
   */
  function applyEvent(event: TaskEvent): void {
    if (event.type === "agent-tasks-changed") applySnapshot(event.snapshot);
  }

  /** Reads the task lists of the agents. One toast tells of a failure, not one for each agent. */
  function loadLists(agentIds: readonly string[]): void {
    const serverId = props.serverId;
    const current = generation;
    const loads = agentIds.map((id) => {
      const request = (listRequests.get(id) ?? 0) + 1;
      listRequests.set(id, request);
      return props.source.list(id, serverId).then((snapshot) => {
        if (current !== generation || listRequests.get(id) !== request) return;
        setSnapshot(snapshot);
      });
    });
    void Promise.allSettled(loads).then((results) => {
      const failed = results.find((result) => result.status === "rejected");
      if (failed && current === generation) toastError(failed.reason, "conversation.tasks.error.load");
    });
  }

  /**
   * Adds a task that a start returned, so it shows before the list event arrives. A list read that started
   * before the task does not have it, so its answer no longer counts.
   */
  function rememberTask(task: AgentTask): void {
    listRequests.set(task.agentId, (listRequests.get(task.agentId) ?? 0) + 1);
    setState((draft) => {
      const snapshot = draft.snapshots[task.agentId];
      if (!snapshot) draft.snapshots[task.agentId] = { agentId: task.agentId, tasks: [task], limit: 1 };
      else if (!snapshot.tasks.some((entry) => entry.id === task.id)) snapshot.tasks.unshift(task);
    });
  }

  /**
   * Starts the waiting task now. The page shows the real task when the host returns it; a failure
   * puts the text back in an empty composer.
   */
  async function commit(): Promise<AgentTask | null> {
    const start = pending;
    if (!start) return null;
    pending = null;
    clearTimeout(start.timer);
    const current = generation;
    try {
      const task = await props.source.start(
        {
          agentId: start.task.agentId,
          text: start.text,
          clientMessageId: start.clientMessageId,
          ...(start.attachments.length ? { attachmentDraftIds: start.attachments.map((file) => file.id) } : {}),
        },
        start.serverId,
      );
      if (current !== generation) return task;
      rememberTask(task);
      setState((draft) => {
        if (draft.pending?.id === start.task.id) draft.pending = null;
        if (draft.took?.taskId === start.task.id) draft.took = { taskId: task.id, pending: false };
      });
      return task;
    } catch (error) {
      if (current !== generation) {
        toastError(error, "conversation.tasks.error.start");
        discardFiles(start.attachments, start.serverId);
        return null;
      }
      const { t, errorMessage } = currentText();
      setState((draft) => {
        if (draft.pending?.id === start.task.id) draft.pending = null;
        if (draft.took?.taskId === start.task.id) draft.took = null;
        if (!draft.draft.trim()) {
          draft.draft = start.text;
          draft.agentId = start.task.agentId;
          draft.focusRequest += 1;
        }
        draft.startError = errorMessage(error, t("conversation.tasks.error.start"));
      });
      returnFiles(start.attachments);
      return null;
    }
  }

  /** A start leaves the page at once: a send before it, the page closing, or a server change. */
  function commitNow(): void {
    if (pending) void commit();
  }

  function start(text: string): boolean {
    // A start of images only names them, as a side thread does. A file gives its name to the title.
    if (!plainTaskTitle(expandAttachmentReferences(text)))
      text = filesOf()
        .map((file) => serializeAttachmentReference(file.name, file.id))
        .join(" ");
    const title = plainTaskTitle(expandAttachmentReferences(text));
    const owner = agentId();
    if (!title || !owner) return false;
    commitNow();
    const clientMessageId = crypto.randomUUID();
    const now = new Date().toISOString();
    const task: AgentTask = {
      id: `pending:${clientMessageId}`,
      agentId: owner,
      threadId: "",
      origin: "user",
      title: title.slice(0, INPUT_LIMITS.agentTaskTitle),
      state: "queued",
      outcome: null,
      hold: null,
      activeTurnId: null,
      progress: null,
      error: null,
      queuedMessages: [],
      createdAt: now,
      updatedAt: now,
      closedAt: null,
    };
    pending = {
      task,
      text,
      attachments: takeFiles(),
      clientMessageId,
      serverId: props.serverId,
      timer: setTimeout(() => void commit(), UNDO_MS),
    };
    setState((draft) => {
      draft.pending = task;
      draft.took = { taskId: task.id, pending: true };
      draft.draft = "";
      draft.startError = null;
    });
    return true;
  }

  /** Takes the waiting start back: its text and agent return to the composer. */
  function undo(): void {
    const start = pending;
    if (!start) return;
    pending = null;
    clearTimeout(start.timer);
    setState((draft) => {
      draft.pending = null;
      draft.took = null;
      draft.draft = start.text;
      draft.agentId = start.task.agentId;
      draft.focusRequest += 1;
    });
    returnFiles(start.attachments);
  }

  /**
   * Opens a task as a thread tab in its agent's chat, and leaves the page (Q9, Tahap 2, Perintah 2/4):
   * the task detail is the agent's full chat page, not a panel beside the list. An archived task is
   * restored first, as in a thread tab. A start that still waits for its Undo time starts first.
   */
  async function openTaskInChat(task: AgentTask): Promise<void> {
    if (task.state === "closed") {
      const target = { agentId: task.agentId, taskId: task.id };
      if (!(await runAction(() => props.source.reopen(target, props.serverId), "conversation.threads.error.restore")))
        return;
    }
    props.onOpenInChat?.(task);
  }

  /** A row opens its task in the agent's chat. A waiting start opens once it starts. */
  function select(taskId: string): void {
    if (taskId === pending?.task.id) {
      void commit().then((task) => {
        if (task) void openTaskInChat(task);
      });
      return;
    }
    const task = taskOf(taskId);
    if (task) void openTaskInChat(task);
  }

  async function runAction(action: () => Promise<unknown>, fallback: AppTextKey): Promise<boolean> {
    const current = generation;
    try {
      await action();
      return true;
    } catch (error) {
      if (current === generation) toastError(error, fallback);
      return false;
    }
  }

  const voiceControls: TasksVoiceControls = {
    serverId: () => props.serverId,
    draft: () => state.draft,
    setDraft: (text) =>
      setState((draft) => {
        draft.draft = text;
      }),
    start,
    showError: (message) =>
      setState((draft) => {
        draft.startError = message;
      }),
    focus: () =>
      setState((draft) => {
        draft.focusRequest += 1;
      }),
  };
  const voice = untrack(() => props.voice?.(voiceControls));
  /** The microphone of the Tasks composer. The task detail is the chat now, so no task records here. */
  const composerVoice = voice;

  // The page stays open when the user switches the server, so the tasks clear, load and listen again.
  createEffect(
    () => props.serverId,
    (serverId) => {
      setState((draft) => {
        draft.snapshots = {};
        // The old server discarded the files, so the start text no longer names them.
        for (const file of draft.files) draft.draft = removeAttachmentReferences(draft.draft, file.id);
        draft.files = [];
        draft.pending = null;
        draft.took = null;
        // Agent IDs can repeat on two servers, so the new server starts from its own saved agent.
        draft.agentId = "";
      });
      // The agents of the new server load again, also an agent ID that the old server had.
      listRequests.clear();
      const unsubscribe = props.source.onEvent(serverId, applyEvent, () => {
        loadLists(props.agents.map((agent) => agent.id));
      });
      return () => {
        // A waiting start goes to the server it was sent on.
        commitNow();
        // The files of the start composer are drafts on the old server, so they go.
        discardFiles(
          untrack(() => state.files),
          serverId,
        );
        generation++;
        unsubscribe();
      };
    },
  );

  // A new agent loads its list; the agents that loaded keep theirs.
  createEffect(
    () => props.agents.map((agent) => agent.id),
    (ids) => {
      const missing = ids.filter((id) => !untrack(() => state.snapshots[id]) && !listRequests.has(id));
      if (missing.length > 0) untrack(() => loadLists(missing));
    },
  );

  // A tap on the last task of an agent card opens that task in its agent's chat (Tahap 1,
  // Perintah 2). The request waits until the task list holds the task, then it is taken once.
  createEffect(
    () => {
      const request = props.taskSelectRequest?.() ?? null;
      return {
        request,
        found: request !== null && request.serverId === props.serverId && taskOf(request.taskId) !== undefined,
      };
    },
    ({ request, found }) => {
      if (!request || !found) return;
      props.onTakeTaskSelectRequest?.();
      select(request.taskId);
    },
  );

  onCleanup(() => {
    commitNow();
    generation++;
  });

  /** What a running task waits for from the person. The chat answers a question or a browser takeover. */
  function waitOf(task: AgentTask): AgentTaskWait {
    if (task.state !== "running") return undefined;
    if (taskApproval(task, props.approvals)) return "approval";
    return props.waitsForAnswer?.(task) ? "answer" : undefined;
  }

  const took = () => {
    const current = state.took;
    const task = current ? taskOf(current.taskId) : undefined;
    return current && task ? { task, pending: current.pending } : null;
  };

  const headerFrame = createPageHeaderFrame();
  return (
    <TasksPage
      hostName={props.hostName}
      onBack={props.onBack}
      frame={headerFrame()}
      agents={props.agents}
      tasks={tasks()}
      // A list that did not load keeps its agent out, so a failed load does not show the empty page.
      // With no agents yet, the agent list did not load.
      loaded={props.agents.length > 0 && props.agents.every((agent) => state.snapshots[agent.id] !== undefined)}
      agentId={agentId()}
      onAgentChange={(id) => {
        writeAgentSelection(TASK_AGENT_STORAGE_KEY, props.serverId, id);
        setState((draft) => {
          draft.agentId = id;
        });
      }}
      draft={state.draft}
      onDraftChange={voiceControls.setDraft}
      files={filesOf()}
      rowFiles={rowFilesOf()}
      pendingImages={pendingImagesOf()}
      onRemoveFile={(attachment) => removeFile(attachment)}
      onPasteFiles={filesAccepted() ? (files, selection, text) => pasteFiles(files, selection, text) : undefined}
      focusRequest={state.focusRequest}
      startError={state.startError}
      onDismissStartError={() =>
        setState((draft) => {
          draft.startError = null;
        })
      }
      onStart={() => {
        if (voice && composerVoice?.phase === "recording") voice.submit();
        else start(state.draft);
      }}
      voice={composerVoice}
      took={took()}
      onTookAgentChange={(id) => {
        if (!pending) return;
        pending.task = { ...pending.task, agentId: id };
        writeAgentSelection(TASK_AGENT_STORAGE_KEY, props.serverId, id);
        setState((draft) => {
          if (draft.pending) draft.pending.agentId = id;
          draft.agentId = id;
        });
      }}
      onUndo={undo}
      onOpenTook={() => {
        const current = state.took;
        if (current) select(current.taskId);
      }}
      onDismissTook={() =>
        setState((draft) => {
          draft.took = null;
        })
      }
      waitOf={waitOf}
      sendShortcut={props.sendShortcut}
      macWindowControls={appInfo()?.platform === "darwin"}
      onSelect={select}
    />
  );
}
