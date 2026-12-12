import {
  Button,
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
  SettingsSection,
} from "@openbot/ui";
import { HIDE_COMMERCIAL_AND_LEGACY_MENUS } from "@openbot/ui/commercial-visibility";
import {
  serverCanDelete,
  serverCanHide,
  serverCanLeave,
  serverCanRemove,
  serverCanRestart,
} from "@openbot/ui/features/servers/ServerActionItems";
import { addServerLabel } from "@openbot/ui/features/servers/ServerRail";
import { For, Show } from "solid-js";
import { useI18n } from "../../i18n-context";
import { useServerActions } from "../servers/server-actions";
import { useServers } from "../servers/servers-context";

/**
 * The Servers tab of the app settings (Q14-(a)): the BINDER-only server items that left the
 * company dropdown live here. Adding a server (the add, create-local and install rows, and
 * showing the hidden local computer again), the list of every company with its honest
 * status and the remove, delete and leave actions its guards allow, and the actions of the
 * active server: its settings, hide, restart, leave, remove and delete, each shown only when
 * the same guard as the menu allows it. Mute and notification levels stay in the
 * Notifications tab.
 */
export function SettingsServersTab() {
  const i18n = useI18n();
  const actions = useServerActions();
  const { activeServer, servers } = useServers();
  const createLocal = () => actions.addMenuCreateLocal();
  const installServer = () => actions.addMenuInstallServer();
  const hiddenLocal = () => actions.hiddenLocal();
  /**
   * The same rule as the menu's add item: while the commercial menus stay hidden the plans
   * never open, so the add row stays; otherwise it hides while a free way to add exists.
   */
  const showAdd = () =>
    !HIDE_COMMERCIAL_AND_LEGACY_MENUS ||
    (actions.addMenuCreateLocal() === undefined &&
      actions.addMenuInstallServer() === undefined &&
      actions.joinServer === undefined);
  const addLabel = () =>
    addServerLabel({ addCreatesServer: actions.addCreatesServer(), onCreateLocal: actions.addMenuCreateLocal() });
  const callbacks = () => actions.callbacks;

  type ServerItem = ReturnType<typeof servers>[number];

  /** A sleeping or waking hosted server says so; otherwise the plain connection state. */
  const statusLabel = (server: ServerItem) => {
    if (server.hostedSleep === "sleeping") return i18n.t("server.state.sleeping");
    if (server.hostedSleep === "waking") return i18n.t("server.state.waking");
    switch (server.state) {
      case "online":
        return i18n.t("server.state.online");
      case "connecting":
        return i18n.t("server.state.connecting");
      case "offline":
        return i18n.t("server.state.offline");
      case "error":
        return i18n.t("server.state.error");
      case "incompatible":
        return i18n.t("server.state.incompatible");
    }
  };

  const canLeave = (server: ServerItem) => serverCanLeave(server, callbacks());
  const canRemove = (server: ServerItem) => serverCanRemove(server, callbacks());
  const canDelete = (server: ServerItem) => serverCanDelete(server, callbacks());
  const hasNoExit = (server: ServerItem) => !canLeave(server) && !canRemove(server) && !canDelete(server);

  /** Broken or unreachable companies the user may remove or delete (never sleeping ones). */
  const cleanupCount = () =>
    servers().filter(
      (server) =>
        (server.state === "error" || server.state === "offline") &&
        server.hostedSleep === undefined &&
        (canRemove(server) || canDelete(server)),
    ).length;

  return (
    <>
      <SettingsSection title={i18n.t("settings.servers.addTitle")}>
        <ItemGroup class="settings-modal-card">
          <Show when={showAdd()}>
            <Item data-settings-row="company.rail.add" class="settings-modal-row">
              <ItemContent>
                <ItemTitle>{i18n.t(addLabel())}</ItemTitle>
                <ItemDescription>{i18n.t("settings.servers.add.description")}</ItemDescription>
              </ItemContent>
              <ItemActions>
                <Button type="button" variant="outline" size="sm" onClick={() => actions.add()}>
                  {i18n.t("common.add")}
                </Button>
              </ItemActions>
            </Item>
          </Show>
          <Show when={createLocal()}>
            {(create) => (
              <Item data-settings-row="server.local.createTitle" class="settings-modal-row">
                <ItemContent>
                  <ItemTitle>{i18n.t("server.local.createTitle")}</ItemTitle>
                  <ItemDescription>{i18n.t("settings.servers.createLocal.description")}</ItemDescription>
                </ItemContent>
                <ItemActions>
                  <Button type="button" variant="outline" size="sm" onClick={() => create()()}>
                    {i18n.t("common.create")}
                  </Button>
                </ItemActions>
              </Item>
            )}
          </Show>
          <Show when={installServer()}>
            {(install) => (
              <Item data-settings-row="server.install.title" class="settings-modal-row">
                <ItemContent>
                  <ItemTitle>{i18n.t("server.install.title")}</ItemTitle>
                  <ItemDescription>{i18n.t("settings.servers.install.description")}</ItemDescription>
                </ItemContent>
                <ItemActions>
                  <Button type="button" variant="outline" size="sm" onClick={() => install()()}>
                    {i18n.t("common.install")}
                  </Button>
                </ItemActions>
              </Item>
            )}
          </Show>
          <Show when={hiddenLocal()}>
            {(hidden) => (
              <Item data-settings-row="company.rail.showLocalComputer" class="settings-modal-row">
                <ItemContent>
                  <ItemTitle>{i18n.t("company.rail.showLocalComputer")}</ItemTitle>
                  <ItemDescription>{i18n.t("settings.servers.showLocal.description")}</ItemDescription>
                </ItemContent>
                <ItemActions>
                  <Button type="button" variant="outline" size="sm" onClick={() => hidden().show()}>
                    {i18n.t("common.show")}
                  </Button>
                </ItemActions>
              </Item>
            )}
          </Show>
        </ItemGroup>
      </SettingsSection>
      <Show when={servers().length > 0}>
        <SettingsSection title={i18n.t("settings.servers.allTitle")}>
          <ItemGroup class="settings-modal-card">
            <Show when={cleanupCount() > 0}>
              <Item data-settings-row="settings.servers.cleanup" class="settings-modal-row">
                <ItemContent>
                  <ItemTitle>{i18n.t("settings.servers.cleanupTitle")}</ItemTitle>
                  <ItemDescription>
                    {i18n.t("settings.servers.cleanupDescription", { count: cleanupCount() })}
                  </ItemDescription>
                </ItemContent>
              </Item>
            </Show>
            <For each={servers()}>
              {(server) => (
                <Item data-settings-row={`server.${server.id}`} class="settings-modal-row">
                  <ItemContent>
                    <ItemTitle>
                      {server.name}
                      <Show when={server.active}>
                        <span class="settings-servers-badge">{i18n.t("settings.servers.activeBadge")}</span>
                      </Show>
                    </ItemTitle>
                    <ItemDescription>{statusLabel(server)}</ItemDescription>
                    <Show when={hasNoExit(server)}>
                      <ItemDescription>
                        {server.kind === "local"
                          ? i18n.t("settings.servers.localServer")
                          : i18n.t("settings.servers.cannotRemove")}
                      </ItemDescription>
                    </Show>
                  </ItemContent>
                  <ItemActions>
                    <Show when={canLeave(server)}>
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        class="settings-servers-action"
                        aria-label={`${i18n.t("common.leave")} ${server.name}`}
                        onClick={(event) => callbacks().onLeave?.(server.id, event.currentTarget)}
                      >
                        {i18n.t("common.leave")}
                      </Button>
                    </Show>
                    <Show when={canRemove(server)}>
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        class="settings-servers-action"
                        aria-label={`${i18n.t("common.remove")} ${server.name}`}
                        onClick={(event) => callbacks().onRemove?.(server.id, event.currentTarget)}
                      >
                        {i18n.t("common.remove")}
                      </Button>
                    </Show>
                    <Show when={canDelete(server)}>
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        class="settings-servers-action"
                        aria-label={`${i18n.t("common.delete")} ${server.name}`}
                        onClick={(event) => callbacks().onDelete?.(server.id, event.currentTarget)}
                      >
                        {i18n.t("common.delete")}
                      </Button>
                    </Show>
                  </ItemActions>
                </Item>
              )}
            </For>
          </ItemGroup>
        </SettingsSection>
      </Show>
      <Show when={activeServer()}>
        {(server) => (
          <SettingsSection title={i18n.t("settings.servers.activeTitle", { name: server().name })}>
            <ItemGroup class="settings-modal-card">
              <Show when={callbacks().onOpenSettings}>
                <Item data-settings-row="company.rail.settings" class="settings-modal-row">
                  <ItemContent>
                    <ItemTitle>{i18n.t("company.rail.settings")}</ItemTitle>
                  </ItemContent>
                  <ItemActions>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={(event) => callbacks().onOpenSettings?.(server().id, event.currentTarget)}
                    >
                      {i18n.t("common.open")}
                    </Button>
                  </ItemActions>
                </Item>
              </Show>
              <Show when={serverCanHide(server(), callbacks())}>
                <Item data-settings-row="company.rail.hide" class="settings-modal-row">
                  <ItemContent>
                    <ItemTitle>{i18n.t("company.rail.hide")}</ItemTitle>
                  </ItemContent>
                  <ItemActions>
                    <Button type="button" variant="outline" size="sm" onClick={() => callbacks().onHide?.(server().id)}>
                      {i18n.t("common.hide")}
                    </Button>
                  </ItemActions>
                </Item>
              </Show>
              <Show when={serverCanRestart(server(), callbacks())}>
                <Item data-settings-row="company.rail.restart" class="settings-modal-row">
                  <ItemContent>
                    <ItemTitle>{i18n.t("company.rail.restart")}</ItemTitle>
                  </ItemContent>
                  <ItemActions>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={(event) => callbacks().onRestart?.(server().id, event.currentTarget)}
                    >
                      {i18n.t("common.restart")}
                    </Button>
                  </ItemActions>
                </Item>
              </Show>
              <Show when={serverCanLeave(server(), callbacks())}>
                <Item data-settings-row="company.rail.leave" class="settings-modal-row">
                  <ItemContent>
                    <ItemTitle>{i18n.t("company.rail.leave")}</ItemTitle>
                  </ItemContent>
                  <ItemActions>
                    <Button
                      type="button"
                      variant="destructive"
                      size="sm"
                      onClick={(event) => callbacks().onLeave?.(server().id, event.currentTarget)}
                    >
                      {i18n.t("common.leave")}
                    </Button>
                  </ItemActions>
                </Item>
              </Show>
              <Show when={serverCanRemove(server(), callbacks())}>
                <Item data-settings-row="company.rail.remove" class="settings-modal-row">
                  <ItemContent>
                    <ItemTitle>{i18n.t("company.rail.remove")}</ItemTitle>
                  </ItemContent>
                  <ItemActions>
                    <Button
                      type="button"
                      variant="destructive"
                      size="sm"
                      onClick={(event) => callbacks().onRemove?.(server().id, event.currentTarget)}
                    >
                      {i18n.t("common.remove")}
                    </Button>
                  </ItemActions>
                </Item>
              </Show>
              <Show when={serverCanDelete(server(), callbacks())}>
                <Item data-settings-row="company.rail.delete" class="settings-modal-row">
                  <ItemContent>
                    <ItemTitle>{i18n.t("company.rail.delete")}</ItemTitle>
                  </ItemContent>
                  <ItemActions>
                    <Button
                      type="button"
                      variant="destructive"
                      size="sm"
                      onClick={(event) => callbacks().onDelete?.(server().id, event.currentTarget)}
                    >
                      {i18n.t("common.delete")}
                    </Button>
                  </ItemActions>
                </Item>
              </Show>
            </ItemGroup>
          </SettingsSection>
        )}
      </Show>
    </>
  );
}
