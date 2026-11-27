import { useText } from "../../text";

/**
 * The background of the app loading screen. The server sends it while the web client's code loads.
 */
export function AppLoadingShell() {
  const { t } = useText();
  return (
    <main class="app-loading" role="status" aria-live="polite" aria-busy="true">
      <span class="sr-only">{t("webClient.loading")}</span>
    </main>
  );
}
