import { AppLoadingShell } from "@openbot/ui/features/account/AppLoadingShell";
import { createLazyFileRoute } from "@tanstack/solid-router";
import { createSignal, lazy, onSettled, Show } from "solid-js";
import { showSavedAppearance } from "../../../../src/renderer/src/features/web-client/web-appearance-preference";
import "../../../../src/renderer/src/features/web-client/web-client.css";

const loadWebApp = () => import("@openbot/renderer-web");
// The saved language loads with the code, so the first screen is not English for a moment. If it
// fails, the web client starts in English and tries again when it shows the language.
const WebApp = lazy(() =>
  loadWebApp().then((module) =>
    module
      .loadSavedLanguage()
      .catch(() => undefined)
      .then(() => ({ default: module.WebApp })),
  ),
);

export const Route = createLazyFileRoute("/app")({ component: BrowserAppPage });
function BrowserAppPage() {
  const [mounted, setMounted] = createSignal(false);
  // The loading screen takes the saved theme at once. The public pages stay dark after the user leaves.
  onSettled(() => showSavedAppearance());
  onSettled(() => {
    void loadWebApp();
    // Show the shell before the web client starts: the page keeps this fallback while the web
    // client's code loads.
    setMounted(true);
  });
  return (
    <div id="root">
      <Show
        when={mounted()}
        fallback={
          <div class="web-app">
            <AppLoadingShell />
          </div>
        }
      >
        <WebApp />
      </Show>
    </div>
  );
}
