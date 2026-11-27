import type { ServerSummary } from "@openbot/contracts/ipc";
import { classifyFailure } from "@openbot/telemetry";
import { HIDE_COMMERCIAL_AND_LEGACY_MENUS } from "@openbot/ui/commercial-visibility";
import type { ServerActionCallbacks } from "@openbot/ui/features/servers/ServerActionItems";
import type { HiddenLocalServer } from "@openbot/ui/features/servers/ServerRail";
import { useText } from "@openbot/ui/text";
import { actionToast } from "../../action-toast";
import { usePlatform } from "../../platform";
import { useSettings } from "../settings/settings-context";
import { serverSupportsCapability } from "./server-capabilities";
import { useServerSelection } from "./server-selection";
import { useServerSettings } from "./server-settings";
import { useServers } from "./servers-context";

/**
 * What the server rail and the server menu on the sidebar title both do with a server. The two
 * views show the same servers in the same order and must not disagree on an action.
 */
export function useServerActions() {
  const platform = usePlatform();
  const { t, errorMessage } = useText();
  const {
    servers,
    setServerMuted,
    setJoinServerOpen,
    setAddServerOpen,
    setCreateLocalServerOpen,
    setInstallServerOpen,
    hostedServersAvailable,
    hostedServerIds,
    hostedServersLoaded,
    refreshHostedServersAvailable,
    localServerHidden,
    setLocalServerHidden,
  } = useServers();
  const { selectServer } = useServerSelection();
  const { openServerSettings, requestLeaveServer, requestRestartServer } = useServerSettings();
  const { openHostedServerDelete, openNotificationLevels } = useSettings();

  function remoteServers(): ServerSummary[] {
    return servers().filter((server) => server.kind === "remote");
  }

  /**
   * The server on this computer for the "show again" menu item. It answers only while the server
   * is hidden, not open, and another server exists: that is the state in which the item can show
   * it again. The list itself hides the server through `orderedServers()` below, which does not
   * share these two guards.
   */
  function hiddenLocalServer(): ServerSummary | undefined {
    if (!localServerHidden() || remoteServers().length === 0) return undefined;
    return servers().find((server) => server.kind === "local" && !server.active);
  }

  /**
   * Local servers above the saved remote-server order, as the rail draws them. A hidden server is
   * left out even while it is the active one (D31): the host hides by default, so the active
   * company is usually the hidden one, and the lists must not show it.
   */
  function orderedServers(): ServerSummary[] {
    const hidden = localServerHidden() ? servers().find((server) => server.kind === "local") : undefined;
    return [...servers().filter((server) => server.kind === "local" && server !== hidden), ...remoteServers()];
  }

  function selectFailed(error: unknown): void {
    actionToast.error(t("company.select.failedTitle"), {
      ...{
        description: errorMessage(error, t("company.select.failedDescription")),
      },
      report: { operation: "team", source: "action", cause_code: classifyFailure(error) },
    });
  }

  function select(serverId: string): void {
    void selectServer(serverId).catch(selectFailed);
  }

  /**
   * Opens the dialog that creates a server on this computer while the commercial menus stay hidden;
   * otherwise the hosted server plans when the account can create a hosted server, or the invite
   * dialog. It uses the last answer, so the click does not wait for the network; the read after it is
   * for the next click.
   */
  function add(): void {
    if (platform.landingPreview) return;
    if (HIDE_COMMERCIAL_AND_LEGACY_MENUS) createLocal?.();
    else if (hostedServersAvailable()) setAddServerOpen(true, "server_rail");
    else setJoinServerOpen(true);
    void refreshHostedServersAvailable();
  }

  /** Opens the dialog that names a new server on this computer. The landing preview has no main process. */
  const createLocal = platform.landingPreview ? undefined : () => setCreateLocalServerOpen(true);

  /**
   * The item for a server on this computer in the add menus of the rail and the server menu. The hosted
   * server plans show it in their "Other options" menu, so the add menus show it only when the add
   * button opens the invite dialog in place of the plans. While the commercial menus stay hidden the
   * plans never open, so the item is always there.
   */
  function addMenuCreateLocal(): (() => void) | undefined {
    if (HIDE_COMMERCIAL_AND_LEGACY_MENUS) return createLocal;
    return hostedServersAvailable() ? undefined : createLocal;
  }

  /** Opens the dialog with the command that installs a server on another computer and adds it to this account. */
  const installServer = platform.landingPreview ? undefined : () => setInstallServerOpen(true);

  /** Opens the dialog that joins a server with an invite. The landing preview has no main process. */
  const joinServer = platform.landingPreview ? undefined : () => setJoinServerOpen(true);

  /** As `addMenuCreateLocal`: the hosted server plans show the item in their "Other options" menu. */
  function addMenuInstallServer(): (() => void) | undefined {
    if (HIDE_COMMERCIAL_AND_LEGACY_MENUS) return installServer;
    return hostedServersAvailable() ? undefined : installServer;
  }

  /**
   * Hides the server on this computer. When it is open and another server exists, that server opens
   * in its place: the first online one, so that the hide does not wait for or fail on an offline
   * server. Without another server there is nowhere to switch to, so the open server stays open
   * and hides from the lists instead (D37): that is the product default state.
   */
  async function hideLocal(serverId: string): Promise<void> {
    const other = remoteServers().find((server) => server.state === "online") ?? remoteServers()[0];
    if (other && servers().some((server) => server.id === serverId && server.active)) {
      try {
        if (!(await selectServer(other.id))) return;
      } catch (error) {
        selectFailed(error);
        return;
      }
    }
    setLocalServerHidden(true);
  }

  /** The item that shows the hidden server on this computer again, in the add menus. */
  function hiddenLocal(): HiddenLocalServer | undefined {
    const server = hiddenLocalServer();
    return server ? { name: server.name, show: () => setLocalServerHidden(false) } : undefined;
  }

  /** A server that runs on this computer as a child process. Delete and restart go to its supervisor. */
  function onThisComputer(serverId: string): boolean {
    return servers().some((server) => server.id === serverId && server.thisComputer === true);
  }

  const callbacks = {
    onSetMuted: (serverId, muted, durationMs) => void setServerMuted(serverId, muted, durationMs),
    onOpenNotificationSettings: openNotificationLevels,
    onOpenSettings: openServerSettings,
    onLeave: requestLeaveServer,
    // The same confirmation: main removes an owned server from the account instead of leaving it.
    onRemove: requestLeaveServer,
    canRemove: (serverId) => hostedServersLoaded() && !hostedServerIds().has(serverId) && !onThisComputer(serverId),
    // A server on this computer uses the leave confirmation, which deletes it in that case.
    onDelete: (serverId, trigger) =>
      onThisComputer(serverId) ? requestLeaveServer(serverId, trigger) : openHostedServerDelete(serverId, trigger),
    canDelete: (serverId) => hostedServerIds().has(serverId) || onThisComputer(serverId),
    onRestart: requestRestartServer,
    // A self-hosted server restarts itself when its host has `host-restart-v1`; an older host does not.
    // It must be online: an offline server keeps its last capabilities, but cannot get the request.
    canRestart: (serverId) => {
      if (hostedServerIds().has(serverId) || onThisComputer(serverId)) return true;
      const server = servers().find((candidate) => candidate.id === serverId);
      return server?.state === "online" && serverSupportsCapability(server, "host-restart-v1");
    },
    onHide: (serverId) => void hideLocal(serverId),
    // The host hides by default, so the item is always offered for the local server (the menu
    // shows it only for a local server). Hiding the only server leaves it open and hidden (D37).
    canHide: () => true,
  } satisfies ServerActionCallbacks;

  return {
    orderedServers,
    select,
    add,
    createLocal,
    addMenuCreateLocal,
    installServer,
    joinServer,
    addMenuInstallServer,
    addCreatesServer: hostedServersAvailable,
    hiddenLocal,
    callbacks,
  };
}
