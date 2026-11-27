import { toast } from "@openbot/ui";
import { GitHubStarToast } from "@openbot/ui/features/github-star/GitHubStarToast";
import { createSignal } from "solid-js";
import { appPort } from "../../app-port";

/**
 * How many successful agent turns pass before the star toast shows, once, per app.
 * Vonis Patria 25 Nov 2026 12:07 WIB: TUNDA 10 TURN BERHASIL. A successful turn is a
 * `turn-completed` event with status `completed` that is not quiet, does not continue, and is
 * not a routine turn; see `noteSuccessfulAgentTurn`. The count is per app, not per company:
 * it lives in this app profile's local storage, with no company or agent in the key.
 */
const SUCCESSFUL_TURNS_BEFORE_PROMPT = 10;
const STORAGE_KEY = "openbot:github-star-prompt:successful-turns";
/** The key the old send count used. Only its `shown` value migrates; a send count is not turns. */
const LEGACY_STORAGE_KEY = "openbot:github-star-prompt";
const PROMPTED = "shown";
const TOAST_ID = "github-star-prompt";

let shownThisSession = false;
/** The last turn already counted, so one turn that completes twice counts once. */
let lastCountedTurnId: string | null = null;

/** True after the star toast showed in this app session. Other prompts then wait for a later one. */
export function githubStarPromptShownThisSession(): boolean {
  return shownThisSession;
}

/**
 * Count one successful agent turn on this device. The tenth one asks for a star on GitHub, one
 * time only. The toast has no timer: it stays until the user answers or closes it. A turn that
 * failed, was interrupted, posted no reply, or continues into another turn counts nothing, and
 * neither does a routine turn. Blocked storage counts nothing, so a user never gets the question
 * on each start.
 */
export function noteSuccessfulAgentTurn(turnId: string): void {
  if (turnId === lastCountedTurnId) return;
  lastCountedTurnId = turnId;
  let turns: number;
  try {
    const legacy = window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (legacy === PROMPTED) {
      window.localStorage.setItem(STORAGE_KEY, PROMPTED);
      return;
    }
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === PROMPTED) return;
    turns = (Number.parseInt(saved ?? "0", 10) || 0) + 1;
    window.localStorage.setItem(STORAGE_KEY, turns >= SUCCESSFUL_TURNS_BEFORE_PROMPT ? PROMPTED : String(turns));
  } catch {
    return;
  }
  if (turns < SUCCESSFUL_TURNS_BEFORE_PROMPT) return;
  shownThisSession = true;

  // Sonner renders the content more than once, so the answer lives here and not in the toast.
  const [thanked, setThanked] = createSignal(false);
  const close = () => toast.dismiss(TOAST_ID);
  const star = () => {
    setThanked(true);
    void appPort().openExternal("github");
  };
  toast(() => <GitHubStarToast thanked={thanked()} onStar={star} onClose={close} />, {
    id: TOAST_ID,
    duration: Number.POSITIVE_INFINITY,
    unstyled: true,
    closeButton: false,
    class: "github-star-toast-host",
  });
}
