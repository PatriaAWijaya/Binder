// CRM Studio connection panel on the Marketplace plugin page. CRM Studio has
// its own standalone UI; BINDER only shows the connection: daemon status,
// licence status, the six MCP tools for agents, the Agent list where the
// user picks which agents use CRM Studio MCP, a button that opens the
// standalone app, and install guidance when it is absent. No Dashboard,
// Database, Campaign, Chat, Setting, WhatsApp, scrape, posting, licence or
// migration surface lives in BINDER.

import type { CrmStudioAgentRow, CrmStudioStatus } from "@openbot/contracts/ipc";
import { Button, Switch } from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import { createSignal, For, onCleanup, onSettled, Show } from "solid-js";
import { appPort } from "../../../app-port";
import { CRM_STUDIO_DOWNLOAD_URL } from "../../settings/marketplace-crm-connect";

const ENTITLEMENT_KEY = {
  owner: "plugin.crmStudio.entitlementOwner",
  active: "plugin.crmStudio.entitlementActive",
  grace: "plugin.crmStudio.entitlementGrace",
  expired: "plugin.crmStudio.entitlementExpired",
  none: "plugin.crmStudio.entitlementNone",
} as const;

const AGENT_STATUS_KEY = {
  working: "plugin.crmStudio.agentWorking",
  idle: "plugin.crmStudio.agentIdle",
  hidden: "plugin.crmStudio.agentHidden",
} as const;

export function CrmStudioConnectionSection() {
  const { t } = useText();
  const [status, setStatus] = createSignal<CrmStudioStatus | null>(null);
  const [busy, setBusy] = createSignal<"refresh" | "download" | "open" | null>(null);
  const [savingAgent, setSavingAgent] = createSignal<string | null>(null);
  const [saveFailed, setSaveFailed] = createSignal(false);

  const refresh = async (manual = false) => {
    if (manual) setBusy("refresh");
    try {
      setStatus(await appPort().checkCrmStudio());
    } catch {
      setStatus({ state: "failed", reason: "unknown" });
    } finally {
      if (manual) setBusy(null);
    }
  };
  onSettled(() => {
    void refresh();
    // Registration and payment finish in the standalone app; coming back
    // here must show the new licence and MCP state without another click.
    const timer = setInterval(() => void refresh(), 5000);
    const onFocus = () => void refresh();
    window.addEventListener("focus", onFocus);
    onCleanup(() => {
      clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    });
  });

  const connection = () => status()?.connection;
  const downloadStandalone = async () => {
    setBusy("download");
    try {
      await appPort().openUrl(CRM_STUDIO_DOWNLOAD_URL);
    } catch {
      setStatus({ state: "failed", reason: "unknown" });
    } finally {
      setBusy(null);
    }
  };
  const openStandalone = async () => {
    setBusy("open");
    try {
      setStatus(await appPort().openCrmStudio());
    } catch {
      await refresh();
    } finally {
      setBusy(null);
    }
  };
  // Main gates the choice on entitlement and applies it to the agents'
  // MCP tools at once. The returned snapshot is the saved truth.
  const setAgentEnabled = async (agent: CrmStudioAgentRow, enabled: boolean) => {
    setSavingAgent(agent.agentId);
    setSaveFailed(false);
    try {
      setStatus(await appPort().setCrmStudioAgentAccess({ agentId: agent.agentId, enabled }));
    } catch {
      setSaveFailed(true);
      await refresh();
    } finally {
      setSavingAgent(null);
    }
  };
  const entitled = () => {
    const entitlement = connection()?.entitlement;
    return entitlement === "owner" || entitlement === "active" || entitlement === "grace";
  };

  return (
    <section aria-label={t("plugin.crmStudio.connectionTitle")}>
      <h3>{t("plugin.crmStudio.connectionTitle")}</h3>
      <p aria-live="polite">
        {connection()?.daemonRunning && connection()?.mcpConnected
          ? t("plugin.crmStudio.verdictReady")
          : t("plugin.crmStudio.verdictNotReady")}
      </p>
      <p>{t("plugin.crmStudio.connectionBody")}</p>
      <Show
        when={connection()}
        fallback={
          <>
            <p>{status()?.state === "failed" ? t("plugin.crmStudio.installGuide") : t("plugin.crmStudio.checking")}</p>
            <Button
              type="button"
              variant="default"
              size="lg"
              loading={busy() === "download"}
              loadingLabel={t("plugin.crmStudio.checking")}
              disabled={busy() !== null}
              onClick={() => void downloadStandalone()}
            >
              {t("plugin.crmStudio.downloadStandalone")}
            </Button>
            <Button
              type="button"
              variant="outline"
              loading={busy() === "refresh"}
              loadingLabel={t("plugin.crmStudio.checking")}
              disabled={busy() !== null}
              onClick={() => void refresh(true)}
            >
              {t("plugin.crmStudio.retry")}
            </Button>
          </>
        }
      >
        {(conn) => (
          <>
            <p>{conn().daemonRunning ? t("plugin.crmStudio.daemonRunning") : t("plugin.crmStudio.daemonStopped")}</p>
            <p>{t(ENTITLEMENT_KEY[conn().entitlement])}</p>
            <p>
              {conn().mcpConnected ? t("plugin.crmStudio.mcpConnected") : t("plugin.crmStudio.mcpDisconnected")}
              {conn().mcpPluginIds.length > 0 ? ` (${conn().mcpPluginIds.join(", ")})` : ""}
            </p>
            <Show when={(conn().agents ?? []).length > 0}>
              <h4>{t("plugin.crmStudio.agentsTitle")}</h4>
              <Show when={saveFailed()}>
                <p>{t("plugin.crmStudio.agentAccessFailed")}</p>
              </Show>
              <ul class="crm-agent-list">
                <For each={conn().agents ?? []}>
                  {(agent) => (
                    <li class="crm-agent-row">
                      <span class="crm-agent-row-text">
                        <span>{agent.name}</span>
                        <span class="crm-agent-row-detail">
                          {agent.provider} · {agent.model} · {t(AGENT_STATUS_KEY[agent.status])}
                        </span>
                      </span>
                      <Switch
                        aria-label={t("plugin.crmStudio.agentAccessLabel", { name: agent.name })}
                        checked={agent.enabled}
                        disabled={!entitled() || savingAgent() !== null}
                        onChange={(enabled: boolean) => void setAgentEnabled(agent, enabled)}
                      />
                    </li>
                  )}
                </For>
              </ul>
            </Show>
            <Show
              when={conn().installed}
              fallback={
                <>
                  <p>{t("plugin.crmStudio.installGuide")}</p>
                  <Button
                    type="button"
                    variant="default"
                    size="lg"
                    loading={busy() === "download"}
                    loadingLabel={t("plugin.crmStudio.checking")}
                    disabled={busy() !== null}
                    onClick={() => void downloadStandalone()}
                  >
                    {t("plugin.crmStudio.downloadStandalone")}
                  </Button>
                </>
              }
            >
              <Button
                type="button"
                variant="default"
                size="lg"
                loading={busy() === "open"}
                loadingLabel={t("plugin.crmStudio.checking")}
                disabled={busy() !== null}
                onClick={() => void openStandalone()}
              >
                {t("plugin.crmStudio.openStandalone")}
              </Button>
            </Show>
            <Button
              type="button"
              variant="outline"
              loading={busy() === "refresh"}
              loadingLabel={t("plugin.crmStudio.checking")}
              disabled={busy() !== null}
              onClick={() => void refresh(true)}
            >
              {t("plugin.crmStudio.retry")}
            </Button>
          </>
        )}
      </Show>
    </section>
  );
}
