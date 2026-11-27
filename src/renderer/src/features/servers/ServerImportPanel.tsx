import type { AgentImportPreview, AgentImportResult, BINDERDesktopApi } from "@openbot/contracts/ipc";
import { classifyFailure } from "@openbot/telemetry";
import { AgentImportSources } from "@openbot/ui/features/import/AgentImportSources";
import {
  type AgentImportPhase,
  type AgentImportSetup,
  AgentImportView,
} from "@openbot/ui/features/import/AgentImportView";
import { useText } from "@openbot/ui/text";
import { createEffect, createSignal, createStore, Match, onSettled, Switch } from "solid-js";
import { actionToast } from "../../action-toast";

/** Product name, the same in each language. */
const GROK_BOT = "Grok Bot";

/** The source on screen, so the dialog header reads `Import › Grok Bot`. */
export interface ServerImportDetail {
  title: string;
  back: () => void;
}

/** The way into Grok Bot this viewer chose last, so a user who set up the skill starts there. */
const SETUP_STORAGE_KEY = "openbot.agent-import.setup";

/** The setups Grok Bot offers. */
function readSetup(): AgentImportSetup {
  const setups: readonly AgentImportSetup[] = ["agent", "skill"];
  try {
    const stored = window.localStorage.getItem(SETUP_STORAGE_KEY);
    return setups.find((setup) => setup === stored) ?? "agent";
  } catch {
    return "agent";
  }
}

export type AgentImportCalls = BINDERDesktopApi["agentImport"] & {
  /** Opens the ready export agent's Grok Bot page. */
  openExportAgent(): void;
};

export interface ServerImportOptions {
  onOpenAgent: (agentId: string) => void;
  /** Closes the settings the panel is in. */
  onClose: () => void;
  /** The calls of a client with no `window.openbot`, such as the web client. */
  calls?: AgentImportCalls;
}

const desktopCalls = (): AgentImportCalls => ({
  ...window.openbot.agentImport,
  openExportAgent: () => void window.openbot.openExternal("grok-bot-export"),
});

interface ImportState {
  phase: AgentImportPhase;
  error: string | null;
  preview: AgentImportPreview | null;
  result: AgentImportResult | null;
}

/**
 * Server settings > Import. The user chooses where the agents are now: Grok Bot, or
 * another BINDER computer. An export file from Grok Bot takes the same steps: main opens
 * the file dialog and the host keeps the export under a token, so the panel holds the preview and
 * never a path. A preview left open when the panel closes is released.
 */
export function ServerImportPanel(
  props: ServerImportOptions & {
    serverId: string;
    /** The panel imports to a joined server, not to this computer. */
    onServer?: boolean | undefined;
    /** Opens the Transfer section, when the settings have one. */
    onOpenTransfer?: (() => void) | undefined;
    onDetailChange?: ((detail: ServerImportDetail | null) => void) | undefined;
  },
) {
  const { t, errorMessage } = useText();
  const calls = props.calls ?? desktopCalls();
  // The server the preview's token belongs to, fixed for the life of the panel.
  const serverId = props.serverId;

  const [source, setSource] = createSignal<"grok-bot" | null>(null);
  const [state, setState] = createStore<ImportState>({ phase: "idle", error: null, preview: null, result: null });
  const show = (next: ImportState) =>
    setState((draft) => {
      Object.assign(draft, next);
    });
  const release = () => {
    const token = state.preview?.token;
    if (token) void calls.discard(token, serverId).catch(() => undefined);
  };
  onSettled(() => release);
  const reset = () => {
    release();
    show({ phase: "idle", error: null, preview: null, result: null });
  };

  const [setup, setSetup] = createSignal<AgentImportSetup>(readSetup());
  const changeSetup = (next: AgentImportSetup) => {
    setSetup(next);
    try {
      window.localStorage.setItem(SETUP_STORAGE_KEY, next);
    } catch {
      // The choice is a convenience. Without storage, the panel opens on the default again.
    }
  };

  // Read once: the skill ships with the app and does not change while it runs.
  const [exportSkill, setExportSkill] = createSignal<string | null>(null);
  onSettled(() => {
    void calls
      .readSkill("grok-bot")
      .then((text) => setExportSkill(text))
      .catch(() => undefined);
  });

  const saveSkill = async () => {
    try {
      await calls.saveSkill("grok-bot");
    } catch (error) {
      actionToast.error(t("server.import.skillSaveFailed"), {
        ...{
          description: errorMessage(error, t("server.import.tryAgain")),
        },
        report: { operation: "team", source: "action", cause_code: classifyFailure(error) },
      });
    }
  };

  const choose = async () => {
    const open = state.preview;
    setState((draft) => {
      draft.phase = "reading";
      draft.error = null;
    });
    try {
      // Null when the user cancels the dialog. Main keeps the export that was open until then.
      const preview = (await calls.choose(serverId)) ?? open;
      show({ phase: preview ? "review" : "idle", error: null, preview, result: null });
    } catch (error) {
      // A check before the host read the new export can fail with the old one still open there.
      // A released token makes the discard do nothing.
      if (open) void calls.discard(open.token, serverId).catch(() => undefined);
      show({ phase: "idle", error: errorMessage(error, t("server.import.readFailed")), preview: null, result: null });
    }
  };

  const apply = async (keys: string[], channelKeys: string[]) => {
    const preview = state.preview;
    if (!preview) return;
    setState((draft) => {
      draft.phase = "importing";
      draft.error = null;
    });
    try {
      const result = await calls.apply({ token: preview.token, keys, channelKeys }, serverId);
      show({ phase: "done", error: null, preview: null, result });
    } catch (error) {
      // The token is spent either way, so the user chooses the export again.
      show({ phase: "idle", error: errorMessage(error, t("server.import.applyFailed")), preview: null, result: null });
    }
  };

  const backToSources = () => {
    reset();
    setSource(null);
  };
  // The dialog outlives this panel, so the cleanup clears a header that would name a source that is gone.
  createEffect(
    () => source(),
    (current) => {
      if (current === null) return;
      props.onDetailChange?.({ title: GROK_BOT, back: backToSources });
      return () => props.onDetailChange?.(null);
    },
  );

  return (
    <Switch>
      <Match when={source() === null}>
        <AgentImportSources
          transfer={Boolean(props.onOpenTransfer)}
          onServer={props.onServer}
          onGrok={() => setSource("grok-bot")}
          onTransfer={() => props.onOpenTransfer?.()}
        />
      </Match>
      <Match when={source() !== null}>
        <AgentImportView
          phase={state.phase}
          error={state.error}
          preview={state.preview}
          result={state.result}
          setup={setup()}
          exportSkill={exportSkill()}
          onSetupChange={(next) => changeSetup(next)}
          onOpenExportAgent={() => calls.openExportAgent()}
          onSaveExportSkill={() => void saveSkill()}
          onChoose={() => void choose()}
          onImport={(keys, channelKeys) => void apply(keys, channelKeys)}
          onCancel={reset}
          onDone={() => {
            backToSources();
            props.onClose();
          }}
          onOpenAgent={props.onOpenAgent}
        />
      </Match>
    </Switch>
  );
}
