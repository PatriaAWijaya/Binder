import type { CompanyMemberRow, CompanyRow } from "@openbot/contracts/ipc";
import { agentProviderName } from "@openbot/contracts/ipc";
import { Alert, AlertContent, AlertDescription, Button } from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import { createEffect, createStore, Show } from "solid-js";
import { useAgents } from "../agents/agents-context";
import { desktopCompanyOrgPort } from "../servers/company-org-port";
import { useServerSettings } from "../servers/server-settings";
import { useServers } from "../servers/servers-context";
import { useWindowPage } from "../window/window-page-context";
import { isCompanySetupComplete } from "./company-setup-status";

/**
 * The CEO contract banner (B3, D9): a warning above the conversation when, mid-session, the
 * contracted CEO's model disconnects or the CEO is no longer active. It only shows on this
 * computer (the wizard it opens is local-only), and only when a contract exists. It waits for
 * the agent status to arrive before judging the provider, so a status that has not loaded yet
 * never flashes the warning. A provider with only a saved key reads as disconnected here, as in
 * `isCompanySetupComplete`: the action opens the model settings, where the key can reconnect.
 */
export function CeoContractBanner() {
  const { t } = useText();
  const { activeServer, activeServerId } = useServers();
  const agents = useAgents();
  const { openServerSettings } = useServerSettings();
  const windowPage = useWindowPage();
  const [state, setState] = createStore<{
    loaded: boolean;
    company: CompanyRow | null;
    members: CompanyMemberRow[];
  }>({ loaded: false, company: null, members: [] });

  async function load(serverId: string): Promise<void> {
    try {
      const [company, members] = await Promise.all([
        desktopCompanyOrgPort(serverId).read(),
        desktopCompanyOrgPort(serverId).members(),
      ]);
      setState((current) => {
        current.loaded = true;
        current.company = company;
        current.members = members.members;
      });
    } catch {
      setState((current) => {
        current.loaded = true;
        current.company = null;
        current.members = [];
      });
    }
  }
  createEffect(
    () => ({ serverId: activeServerId(), isLocal: activeServer()?.kind === "local" }),
    ({ serverId, isLocal }) => {
      if (!serverId || !isLocal) {
        setState((current) => {
          current.loaded = true;
          current.company = null;
          current.members = [];
        });
        return;
      }
      const port = desktopCompanyOrgPort(serverId);
      const unsubscribe = port.onChanged(() => void load(serverId));
      void load(serverId);
      return unsubscribe;
    },
  );

  /** The status row of the contracted provider, or undefined while the status has not arrived. */
  const providerRow = () => agents.agentStatus().providers?.find((row) => row.id === state.company?.ceoProvider);
  const providerConnected = () => providerRow()?.state === "available";
  const ceoActive = () => {
    const company = state.company;
    if (!company?.ceoAgentId) return false;
    const ceo = state.members.find(
      (member) => member.principalType === "agent" && member.principalId === company.ceoAgentId,
    );
    return Boolean(ceo && ceo.status === "active" && ceo.orgRole === "ceo");
  };
  /** The provider name on the banner: OpenAI for Codex, as on the wizard card. */
  const providerLabel = () => {
    const row = providerRow();
    if (!row) return state.company?.ceoProvider ?? "";
    return row.id === "codex" ? t("company.setup.openaiName") : agentProviderName(row.id);
  };
  /** The provider is lost when a contract exists, the status has arrived, and it is not available. */
  const providerLost = () =>
    state.loaded && agents.agentListSettled() && isCompanySetupComplete(state.company) && !providerConnected();
  const ceoLost = () => state.loaded && isCompanySetupComplete(state.company) && providerConnected() && !ceoActive();
  const shown = () => providerLost() || ceoLost();

  function openProviders(): void {
    const serverId = activeServerId();
    if (serverId) openServerSettings(serverId, null, "providers");
  }
  function openSetup(): void {
    const server = activeServer();
    if (server) windowPage.openCompanySetup(server.id, server.name ?? "", "setup");
  }

  return (
    <Show when={shown()}>
      <Alert tone="warning" role="alert">
        <AlertContent>
          <AlertDescription>
            <Show when={providerLost()} fallback={t("company.setup.banner.ceoLost")}>
              {t("company.setup.banner.providerLost", {
                model: state.company?.ceoModel ?? "",
                provider: providerLabel(),
              })}
            </Show>
          </AlertDescription>
          <Show
            when={providerLost()}
            fallback={
              <Button type="button" variant="outline" size="sm" onClick={openSetup}>
                {t("company.setup.banner.ceoLostAction")}
              </Button>
            }
          >
            <Button type="button" variant="outline" size="sm" onClick={openProviders}>
              {t("company.setup.banner.providerLostAction")}
            </Button>
          </Show>
        </AlertContent>
      </Alert>
    </Show>
  );
}
