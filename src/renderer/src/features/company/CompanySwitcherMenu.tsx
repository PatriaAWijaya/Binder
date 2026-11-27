import type { ServerMenuProps } from "@openbot/ui/features/servers/ServerMenu";
import { useAuth } from "../account/account-context";
import { useServerActions } from "../servers/server-actions";
import { useServers } from "../servers/servers-context";
import { useWindowPage } from "../window/window-page-context";
import { deriveCompanyPrefix, useCompany } from "./company-context";
import { isUserCompanyServer } from "./company-predicates";
import { useCompanySwitch } from "./company-switch";

/**
 * The one company switcher menu (B7, D18, section 15.5): the Paperclip Organizations menu,
 * in BINDER words, for its one placement: the Company icon of the page rail. The switch
 * itself goes through the gate (`useCompanySwitch`): a row never selects at once. The rest
 * reuses what already exists: the add-server flow, the Company Settings page for invites,
 * the account sign-out, and the saved server order for Edit mode.
 */
export function useCompanySwitcherMenu(): Omit<ServerMenuProps, "serverName" | "compact"> {
  const company = useCompany();
  const switcher = useCompanySwitch();
  const serverActions = useServerActions();
  const { activeServer, reorderServers } = useServers();
  const windowPage = useWindowPage();
  const auth = useAuth();

  function switchTo(serverId: string): void {
    const server = company.userCompanies().find((candidate) => candidate.id === serverId);
    if (server) void switcher.switchCompany(server);
  }

  /**
   * The companies the menu lists, plus the active server when it is not among them. The host
   * on this computer hides from the list, so while it is the active server it is missing from
   * `userCompanies()` and the rail trigger would show no mark. The menu itself still
   * filters the host out of the list (Q14-(a)) through the `isCompany` prop below, so the
   * active server here only ever feeds the trigger.
   *
   * Read live through a getter: the hook runs once when the rail mounts, so a value read
   * here would freeze at mount time (the menu then showed the list as it was before the
   * switch that just happened). The same holds for the switch state below; the merged
   * props read these getters on every render of the menu.
   */
  function switcherServers() {
    const visible = company.userCompanies();
    const active = activeServer();
    if (active && !visible.some((server) => server.id === active.id)) return [...visible, active];
    return visible;
  }

  return {
    get servers() {
      return switcherServers();
    },
    onSelect: switchTo,
    onAdd: serverActions.add,
    onCreateLocal: serverActions.addMenuCreateLocal(),
    onInstallServer: serverActions.addMenuInstallServer(),
    get addCreatesServer() {
      return serverActions.addCreatesServer();
    },
    get hiddenLocal() {
      return serverActions.hiddenLocal();
    },
    onJoin: serverActions.joinServer,
    ...serverActions.callbacks,
    companyMode: true,
    /**
     * Whether a server has a company: not the host on this computer, and not a host that
     * negotiated capabilities without `company-v1`. The menu lists only the servers this
     * answers true for, even when the active bare host rides along in `servers` to feed
     * the trigger mark. A server whose capabilities have not answered yet counts as a
     * company (its `unsupported` mark is false), so a fresh server is not hidden while
     * its read is still in flight.
     */
    isCompany: (serverId: string) => isUserCompanyServer({ id: serverId }) && !company.companyUnsupported(serverId),
    prefixFor: (name: string) => deriveCompanyPrefix(name),
    readFailed: (serverId: string) => company.companyReadFailed(serverId),
    readError: (serverId: string) => company.companyReadError(serverId),
    onInvite: (serverId: string) => windowPage.openCompanySettings(serverId, "invites"),
    onSignOut: () => void auth.logoutCentralAccount(),
    onReorder: (serverIds: string[]) => void reorderServers(serverIds),
    get switchingId() {
      return switcher.switchingId();
    },
    get switchError() {
      return switcher.switchError();
    },
    onRetrySwitch: () => void switcher.retrySwitch(),
  };
}
