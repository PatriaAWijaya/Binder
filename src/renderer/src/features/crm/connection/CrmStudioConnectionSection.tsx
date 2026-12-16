// CRM Studio connection panel on the Marketplace plugin page. CRM Studio has
// its own standalone UI; BINDER only shows the connection: daemon status,
// licence status, the six MCP tools for agents, a button that opens the
// standalone app, and install guidance when it is absent. No Dashboard,
// Database, Campaign, Chat, Setting, WhatsApp, scrape, posting, licence or
// migration surface lives in BINDER.

import type { CrmStudioStatus } from "@openbot/contracts/ipc";
import { Button } from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import { createSignal, onSettled, Show } from "solid-js";
import { appPort } from "../../../app-port";

const ENTITLEMENT_KEY = {
  owner: "plugin.crmStudio.entitlementOwner",
  active: "plugin.crmStudio.entitlementActive",
  grace: "plugin.crmStudio.entitlementGrace",
  expired: "plugin.crmStudio.entitlementExpired",
  none: "plugin.crmStudio.entitlementNone",
} as const;

export function CrmStudioConnectionSection() {
  const { t } = useText();
  const [status, setStatus] = createSignal<CrmStudioStatus | null>(null);
  const [busy, setBusy] = createSignal(false);

  const refresh = async () => {
    try {
      setStatus(await appPort().checkCrmStudio());
    } catch {
      setStatus({ state: "failed", reason: "unknown" });
    }
  };
  onSettled(() => void refresh());

  const connection = () => status()?.connection;
  const openStandalone = async () => {
    setBusy(true);
    try {
      setStatus(await appPort().openCrmStudio());
    } catch {
      await refresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-label={t("plugin.crmStudio.connectionTitle")}>
      <h3>{t("plugin.crmStudio.connectionTitle")}</h3>
      <p>{t("plugin.crmStudio.connectionBody")}</p>
      <Show when={connection()} fallback={<p>{t("plugin.crmStudio.checking")}</p>}>
        {(conn) => (
          <>
            <p>{conn().daemonRunning ? t("plugin.crmStudio.daemonRunning") : t("plugin.crmStudio.daemonStopped")}</p>
            <p>{t(ENTITLEMENT_KEY[conn().entitlement])}</p>
            <p>
              {conn().mcpConnected ? t("plugin.crmStudio.mcpConnected") : t("plugin.crmStudio.mcpDisconnected")}
              {conn().mcpPluginIds.length > 0 ? ` (${conn().mcpPluginIds.join(", ")})` : ""}
            </p>
            <Show when={conn().installed} fallback={<p>{t("plugin.crmStudio.installGuide")}</p>}>
              <Button type="button" variant="default" disabled={busy()} onClick={() => void openStandalone()}>
                {t("plugin.crmStudio.openStandalone")}
              </Button>
            </Show>
            <Button type="button" variant="outline" disabled={busy()} onClick={() => void refresh()}>
              {t("plugin.crmStudio.retry")}
            </Button>
          </>
        )}
      </Show>
    </section>
  );
}
