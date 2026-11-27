import { createEffect, createSignal, onCleanup, Show } from "solid-js";
import { useText } from "../../text";

/*
 * The app loading screen. It is a static screen: it shows a status line while the app loads, and it
 * ends at once when the app is ready. It has no animation: no rain, no hop, no bouncing balls, and
 * no enter or exit delay.
 */
const EXIT_LIMIT_MS = 3000;

export interface AppLoadingScreenProps {
  /** The app is ready: the screen ends at once. Remove the screen in `onExited`. */
  ready?: boolean | undefined;
  onExited?: (() => void) | undefined;
  /**
   * Heavy views can mount now. The screen still covers the window until it ends.
   */
  onMountViews?: (() => void) | undefined;
  /** What the screen waits for. The default is the app load. */
  label?: string;
}

export function AppLoadingScreen(props: AppLoadingScreenProps) {
  const { t } = useText();
  const [exited, setExited] = createSignal(false);
  let exitTimer: ReturnType<typeof setTimeout> | undefined;
  let disposed = false;
  let viewsMounted = false;

  function mountViews(): void {
    if (viewsMounted) return;
    viewsMounted = true;
    props.onMountViews?.();
  }

  function finishExit(): void {
    if (exited() || disposed) return;
    setExited(true);
    clearTimeout(exitTimer);
    mountViews();
    props.onExited?.();
  }

  onCleanup(() => {
    disposed = true;
    clearTimeout(exitTimer);
  });

  createEffect(
    () => props.ready,
    (ready) => {
      if (!ready || exited()) return;
      mountViews();
      // The screen ends at once, in a microtask, so the exit does not run inside this effect. The
      // timer is only a guard: if that exit never runs, it ends the screen EXIT_LIMIT_MS later, so
      // the screen cannot cover the app.
      exitTimer = setTimeout(finishExit, EXIT_LIMIT_MS);
      queueMicrotask(finishExit);
    },
  );

  return (
    <Show when={!exited()}>
      <main class="app-loading" role="status" aria-live="polite" aria-busy={props.ready ? "false" : "true"}>
        <div class="app-loading-stage">
          <p class="app-loading-status">{props.label ?? t("webClient.loading")}</p>
          <span class="account-login-edition">{t("app.edition.community")}</span>
        </div>
      </main>
    </Show>
  );
}
