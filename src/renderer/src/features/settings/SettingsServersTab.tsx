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
import { Show } from "solid-js";
import { useI18n } from "../../i18n-context";
import { useServerActions } from "../servers/server-actions";
import { useServers } from "../servers/servers-context";

/**
 * The Servers tab of the app settings (Q14-(a)): the BINDER-only server items that left the
 * company dropdown live here. Adding a server (the add, create-local and install rows, and
 * showing the hidden local computer again) and the actions of the active server: its
 * settings, hide, restart, leave, remove and delete, each shown only when the same guard
 * as the menu allows it. Mute and notification levels stay in the Notifications tab.
 */
export function SettingsServersTab() {
  const i18n = useI18n();
  const actions = useServerActions();
  const { activeServer } = useServers();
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
