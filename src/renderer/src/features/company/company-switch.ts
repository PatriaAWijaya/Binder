import type { CompanyRow, ServerSummary } from "@openbot/contracts/ipc";
import { useText } from "@openbot/ui/text";
import { createSignal } from "solid-js";
import { actionToast } from "../../action-toast";
import { desktopCompanyOrgPort } from "../servers/company-org-port";
import { serverSupportsCapability } from "../servers/server-capabilities";
import { useServerSelection } from "../servers/server-selection";
import { useServerSwitch } from "../servers/server-switch";
import { useServers } from "../servers/servers-context";
import { serversPort } from "../servers/servers-port";
import { useWindowPage } from "../window/window-page-context";
import { useCompany } from "./company-context";
import { isCompanySetupComplete } from "./company-setup-status";

/**
 * The switch gate (B7, D18, section 15.5.3): choosing a company never makes it active at
 * once. The desktop reads the company first (`company:read`); only a read that answers
 * selects the server, and the dashboard of the new company opens after the switch, or the
 * setup wizard when its setup is not complete yet. A read that fails leaves the old
 * company active and shows an honest error with a retry that really reconnects.
 *
 * A host that never negotiated `company-v1` has no company to read, so the gate lets it
 * through: an old joined server must stay switchable. A read that fails twice is a
 * failure, not a reason to enter blind: the "Bintang Fajar" incident (15.5.5) was an
 * active company that could not be read, and the gate exists so it cannot recur.
 *
 * The loading and error state lives in this hook, in the menu or page that calls it, not
 * in `company-context`: that context remounts on a switch, so a state kept there would
 * vanish with the scope being left. The failure also surfaces on the company card in
 * the Companies page, through `retryCompanyRead` (it refreshes the statuses, and a
 * failed refresh marks the card), so the two places agree.
 */
export function useCompanySwitch() {
  const { t, errorMessage } = useText();
  const { retryCompanyRead } = useCompany();
  const { selectServer } = useServerSelection();
  const { setPendingAgentSelection } = useServerSwitch();
  const { servers } = useServers();
  const windowPage = useWindowPage();
  /** The company a switch is reading now, or null while no switch runs. */
  const [switchingId, setSwitchingId] = createSignal<string | null>(null);
  /** The last switch failure: the company it was for and the reason, or null. */
  const [switchError, setSwitchError] = createSignal<{ serverId: string; name: string; message: string } | null>(
    null,
  );

  function clearSwitchError(): void {
    setSwitchError(null);
  }

  /**
   * Reads the company of `server`, retrying once after a reconnect, the way the
   * Companies page reads it. Returns the row, or the reason no read answered.
   */
  async function readCompany(server: ServerSummary): Promise<{ company: CompanyRow | null; message: string | null }> {
    let failure: unknown = null;
    const company = await desktopCompanyOrgPort(server.id)
      .read()
      .catch((caught: unknown) => {
        failure = caught;
        return null;
      });
    if (company) return { company, message: null };
    await retryCompanyRead(server.id);
    const retried = await desktopCompanyOrgPort(server.id)
      .read()
      .catch((caught: unknown) => {
        failure = caught;
        return null;
      });
    return { company: retried, message: errorMessage(failure, t("company.page.readFailed")) };
  }

  /**
   * Switches to `server` through the gate. Returns true when the new company is active
   * (or its wizard opened); false when the switch was refused and the old company is
   * still active. A refused switch sets `switchError` and shows a toast whose retry
   * really runs the switch again.
   */
  async function switchCompany(server: ServerSummary): Promise<boolean> {
    if (switchingId() === server.id) return false;
    if (server.active) {
      windowPage.openDashboard();
      return true;
    }
    setSwitchError(null);
    setSwitchingId(server.id);
    try {
      const name = server.name ?? "";
      if (serverSupportsCapability(server, "company-v1")) {
        const { company, message } = await readCompany(server);
        if (!company) {
          const reason = message ?? t("company.page.readFailed");
          setSwitchError({ serverId: server.id, name, message: reason });
          actionToast.error(t("company.switcher.switchFailed", { name, reason }), {
            action: { label: t("common.retry"), onClick: () => void retrySwitch() },
          });
          return false;
        }
        // Full validity (D9), as the Companies page checks it: the CEO still an active
        // member, and its provider still connected. Either read failing reads as
        // unknown, never as incomplete, so a broken read never opens the wizard.
        const [members, status] = await Promise.all([
          desktopCompanyOrgPort(server.id)
            .members()
            .catch(() => null),
          serversPort()
            .agent.getStatus(server.id)
            .catch(() => null),
        ]);
        const providerConnected =
          status?.providers?.find((row) => row.id === company.ceoProvider)?.state === "available";
        if (!isCompanySetupComplete(company, { members: members?.members, providerConnected })) {
          const selected = await selectServer(server.id);
          if (!selected) {
            setSwitchError({ serverId: server.id, name, message: t("company.switcher.switchBusy") });
            actionToast.error(t("company.switcher.switchFailed", { name, reason: t("company.switcher.switchBusy") }), {
              action: { label: t("common.retry"), onClick: () => void retrySwitch() },
            });
            return false;
          }
          windowPage.openCompanySetup(server.id, name, "setup", "dashboard");
          return true;
        }
        if (company.ceoAgentId)
          setPendingAgentSelection({ agentId: company.ceoAgentId, serverId: server.id, markSession: false });
      }
      const selected = await selectServer(server.id);
      if (!selected) {
        setSwitchError({ serverId: server.id, name, message: t("company.switcher.switchBusy") });
        actionToast.error(t("company.switcher.switchFailed", { name, reason: t("company.switcher.switchBusy") }), {
          action: { label: t("common.retry"), onClick: () => void retrySwitch() },
        });
        return false;
      }
      windowPage.openDashboard();
      return true;
    } finally {
      setSwitchingId(null);
    }
  }

  /** Runs the switch again for the company the last failure was about, if any. */
  async function retrySwitch(): Promise<boolean> {
    const failed = switchError();
    if (!failed) return false;
    const server = servers().find((candidate) => candidate.id === failed.serverId);
    if (!server) return false;
    return switchCompany(server);
  }

  return { switchingId, switchError, clearSwitchError, switchCompany, retrySwitch };
}
