import { PlatformLogo } from "@openbot/brand";
import type { MobileConnectedDevice } from "@openbot/contracts/ipc";
import {
  Button,
  ConfirmDialog,
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
  Link2,
  SettingsSection,
  Smartphone,
  Text,
} from "@openbot/ui";
import { For, Show } from "solid-js";
import { useText } from "../../text";
import type { MobileConnectDevicesStore } from "./stores/mobile-connect-devices-store";

const IOS_PLATFORM_LABEL = "iOS";
const ANDROID_PLATFORM_LABEL = "Android";

/**
 * The phones signed in to this account, in the WhatsApp tab: each row disconnects one phone, and
 * the permanent link below it revokes with a confirm. Nothing here pairs a new phone.
 */
export function MobileConnectDevicesSection(props: { store: MobileConnectDevicesStore }) {
  const { t, format } = useText();
  const devices = () => props.store.state.devices.devices;
  const link = () => props.store.state.link;
  const phonesViaLink = () => devices().filter((device) => device.via === "link").length;
  return (
    <SettingsSection
      title={t("settings.mobileConnect.phones.title")}
      description={t("settings.mobileConnect.phones.description")}
      data-settings-row="settings.mobileConnect.phones.title"
      actions={
        <Show when={props.store.state.devices.loading}>
          <Text as="span" variant="caption" tone="muted" role="status">
            {t("settings.mobileConnect.devices.refreshing")}
          </Text>
        </Show>
      }
    >
      <ItemGroup class="settings-modal-card">
        <For each={devices()}>{(device) => <DeviceRow store={props.store} device={device} />}</For>
        <Show when={devices().length === 0 && props.store.state.devices.loaded}>
          <Item class="settings-modal-row">
            <ItemMedia>
              <Smartphone aria-hidden="true" />
            </ItemMedia>
            <ItemContent>
              <ItemTitle>{t("settings.mobileConnect.phones.empty.title")}</ItemTitle>
              <ItemDescription>{t("settings.mobileConnect.phones.empty.description")}</ItemDescription>
            </ItemContent>
          </Item>
        </Show>
        <Show when={props.store.canManageLink() && link().loaded && link().link}>
          {(current) => (
            <Item class="settings-modal-row">
              <ItemMedia>
                <Link2 aria-hidden="true" />
              </ItemMedia>
              <ItemContent>
                <ItemTitle>{t("settings.mobileConnect.link.title")}</ItemTitle>
                <ItemDescription>
                  {phonesViaLink() === 0
                    ? t("settings.mobileConnect.link.unused")
                    : t("settings.mobileConnect.link.usedBy", { count: phonesViaLink() })}
                </ItemDescription>
                <ItemDescription>
                  {t("settings.mobileConnect.link.created", {
                    date: format.date(current().createdAt, { dateStyle: "medium" }),
                  })}
                </ItemDescription>
              </ItemContent>
              <ItemActions>
                <Button
                  type="button"
                  size="sm"
                  variant="destructive-ghost"
                  disabled={link().busy}
                  onClick={() => props.store.setLinkConfirm(true)}
                >
                  {t("settings.mobileConnect.link.revokeLink")}
                </Button>
              </ItemActions>
            </Item>
          )}
        </Show>
      </ItemGroup>
      <Show when={props.store.state.devices.error}>
        {(error) => (
          <Text class="settings-modal-error" variant="caption" role="alert">
            {error()}
          </Text>
        )}
      </Show>
      <Show when={link().error}>
        {(error) => (
          <Text class="settings-modal-error" variant="caption" role="alert">
            {error()}
          </Text>
        )}
      </Show>
      <Show when={devices().length > 0}>
        <Text variant="caption" tone="muted">
          {t("settings.mobileConnect.disconnectInfo.description")}
        </Text>
      </Show>
      <ConfirmDialog
        open={link().confirm}
        onCancel={() => props.store.setLinkConfirm(false)}
        onConfirm={() => props.store.revokeLink()}
        tone="destructive"
        pending={link().busy}
        title={t("settings.mobileConnect.link.revokeConfirm.title")}
        description={t("settings.mobileConnect.link.revokeConfirm.description")}
        confirmLabel={t("settings.mobileConnect.link.revoke")}
      />
    </SettingsSection>
  );
}

function DeviceRow(props: { store: MobileConnectDevicesStore; device: MobileConnectedDevice }) {
  const { t } = useText();
  const platformLabel = () => {
    if (props.device.platform === "ios") return IOS_PLATFORM_LABEL;
    if (props.device.platform === "android") return ANDROID_PLATFORM_LABEL;
    return t("settings.mobileConnect.platform.mobile");
  };
  return (
    <Item class="settings-modal-row">
      <ItemMedia>
        <Show
          when={props.device.platform !== "unknown" && props.device.platform}
          fallback={<Smartphone aria-hidden="true" />}
        >
          {(platform) => <PlatformLogo platform={platform()} />}
        </Show>
      </ItemMedia>
      <ItemContent>
        <ItemTitle>{props.device.name}</ItemTitle>
        <ItemDescription>
          {platformLabel()} ·{" "}
          {t("settings.mobileConnect.devices.lastActive", {
            time: props.store.deviceTimeLabel(props.device.lastActiveAt),
          })}
        </ItemDescription>
        <ItemDescription>
          {props.device.via === "link"
            ? t("settings.mobileConnect.devices.via.link")
            : t("settings.mobileConnect.devices.via.code")}
        </ItemDescription>
      </ItemContent>
      <ItemActions>
        <Button
          type="button"
          size="sm"
          variant="destructive-ghost"
          loading={props.store.state.devices.revokingSessionId === props.device.sessionId}
          loadingLabel={t("settings.disconnect.pending")}
          disabled={!props.store.canRevokeDevice()}
          aria-label={t("settings.mobileConnect.devices.disconnectLabel", { name: props.device.name })}
          onClick={() => void props.store.revokeDevice(props.device)}
        >
          {t("settings.disconnect.action")}
        </Button>
      </ItemActions>
    </Item>
  );
}
