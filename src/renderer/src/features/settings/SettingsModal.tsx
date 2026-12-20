import type {
  AccountSession,
  AppInfo,
  AvatarColor,
  AvatarImageInput,
  BillingDesktopApi,
  CentralAuthUser,
  DynamicIslandGeometry,
  HostedServersDesktopApi,
  LicenseDesktopApi,
  MobileConnectedDevice,
  ServerNotificationLevel,
  ServerSummary,
  UpdateStatus,
} from "@openbot/contracts/ipc";
import {
  Alert,
  AlertActions,
  AlertContent,
  AlertDescription,
  AlertIcon,
  Button,
  Tabs,
  TriangleAlert,
} from "@openbot/ui";
import { BillingPanel } from "@openbot/ui/features/billing/BillingPanel";
import { createBillingStore } from "@openbot/ui/features/billing/billing-store";
import { LicenseSection } from "@openbot/ui/features/billing/LicenseSection";
import { createLicenseStore } from "@openbot/ui/features/billing/license-store";
import type { AccountDeletionCalls } from "@openbot/ui/features/settings/AccountDeletionRow";
import type { GeneralSettingsValue } from "@openbot/ui/features/settings/app-settings";
import type { ExtensionSignInSnoozeCalls } from "@openbot/ui/features/settings/ExtensionSignInSnoozeRow";
import {
  SettingsDialogShell,
  SettingsNavGroupLabel,
  type SettingsPagePlacement,
} from "@openbot/ui/features/settings/SettingsDialogShell";
import { SettingsProfileTab } from "@openbot/ui/features/settings/SettingsProfileTab";
import { SettingsUpdatesTab } from "@openbot/ui/features/settings/SettingsUpdatesTab";
import { SettingsWhatsAppTab } from "@openbot/ui/features/settings/SettingsWhatsAppTab";
import { createSettingsHostedServersStore } from "@openbot/ui/features/settings/stores/hosted-servers-store";
import { createMobileConnectDevicesStore } from "@openbot/ui/features/settings/stores/mobile-connect-devices-store";
import { createSettingsProfileStore } from "@openbot/ui/features/settings/stores/profile-store";
import { createSettingsUpdatesStore } from "@openbot/ui/features/settings/stores/updates-store";
import { createEffect, createSignal, Show, untrack } from "solid-js";
import { useI18n } from "../../i18n-context";
import { ComputerUseSetup } from "../computer-use/ComputerUseSetup";
import type { ConnectorController } from "../connectors/connector-controller";
import type { CodexLiveAccess } from "../speech/codex-live-access";
import { licenseContactUs, trackLicenseEvent } from "./license-analytics";
import { createNotificationLevelsStore } from "./notification-levels-store";
import { createProfileActivityStore } from "./profile-activity-store";
import { renderProfileShareImage } from "./profile-share-image";
import { type AgentDockSettingsModel, SettingsAgentDockTab } from "./SettingsAgentDockTab";
import { SettingsDynamicIslandTab } from "./SettingsDynamicIslandTab";
import { SettingsGeneralTab } from "./SettingsGeneralTab";
import { SettingsNotificationsTab } from "./SettingsNotificationsTab";
import { SettingsServersTab } from "./SettingsServersTab";
import { SettingsVoiceTab } from "./SettingsVoiceTab";
import { dynamicIslandSettingsShown, navItem, navItems, type SettingsTab, settingsTabShown } from "./settings-tabs";
import { createSettingsVoiceStore } from "./settings-voice-store";

export interface SettingsModalProps {
  open: boolean;
  value: GeneralSettingsValue;
  onValueChange: (value: GeneralSettingsValue) => void;
  /** True when the saved preferences could not be read, so the rows show default values. */
  preferencesLoadFailed?: boolean;
  /** Reads the saved preferences again. */
  onRetryPreferencesLoad?: () => void | Promise<void>;
  appInfo: AppInfo | null;
  /** True in a window that shows one chat (#2964). It has no Dynamic Island tab: the main window owns the island. */
  chatWindow?: boolean;
  /** The built-in display's notch, null when it has none, or undefined before main answers. */
  builtInDisplayGeometry?: DynamicIslandGeometry | undefined;
  /** The agents of the active server for the Agent dock tab. Without it, the tab does not show. */
  agentDock?: AgentDockSettingsModel | undefined;
  /** The servers that the Notifications and Dynamic Island tabs list. */
  servers?: readonly ServerSummary[];
  /** Writes the notification level of a server. Resolves after `servers` shows it. */
  onSetServerNotificationLevel?: ((serverId: string, level: ServerNotificationLevel) => Promise<void>) | undefined;
  /** Mutes a server on this computer. No duration mutes until the user unmutes. */
  onSetServerMuted?: ((serverId: string, muted: boolean, durationMs?: number) => Promise<void>) | undefined;
  /** The server that the Notifications tab moves to. Each nonce moves once. */
  notificationFocusRequest?: { serverId: string; nonce: number } | null | undefined;
  updateStatus: UpdateStatus;
  onUpdateAction: () => Promise<void>;
  onOpenWhatsNew?: (() => void) | undefined;
  onCancelScheduledRestart?: () => Promise<void>;
  onRestartWhenIdle?: () => Promise<void>;
  onCancelIdleRestart?: () => Promise<void>;
  account: CentralAuthUser;
  onUpdateAccountName: (name: string) => Promise<void>;
  onUpdateAccountAvatar: (image: AvatarImageInput | null) => Promise<void>;
  /** Saves the chat color of the account. Members of each server of the user see it. */
  onSetChatColor: (color: AvatarColor | null) => Promise<void>;
  /** The WhatsApp connector of the active server. Without it, the WhatsApp tab says linking is unavailable. */
  whatsappController?: ConnectorController | undefined;
  onListAccountSessions?: () => Promise<AccountSession[]>;
  onRevokeAccountSession?: (sessionId: string) => Promise<void>;
  accountDeletion?: AccountDeletionCalls | undefined;
  extensionSignIn?: ExtensionSignInSnoozeCalls | undefined;
  extensionSignInReloadKey?: unknown;
  onListMobileConnectedDevices?: (() => Promise<MobileConnectedDevice[]>) | undefined;
  onSignOut?: (() => Promise<void>) | undefined;
  processAvatarFile?: (file: File) => Promise<AvatarImageInput>;
  billingApi?: BillingDesktopApi;
  /** The commercial license of the account. It shows only when the account server sells licenses. */
  licenseApi?: LicenseDesktopApi | undefined;
  /** Opens the sales contact, for a license with more users than the app sells. */
  onContactUs?: (() => void) | undefined;
  /** The account's hosted servers. The tab is shown only when the account server offers them. */
  hostedServersApi?: HostedServersDesktopApi | undefined;
  /** Opens the add server dialog from the Hosted servers tab. */
  onAddHostedServer?: (() => void) | undefined;
  /** Whether Codex on this computer can open live voice. Undefined while it is not known. */
  codexLiveAccess?: CodexLiveAccess | undefined;
  /** Opens the Providers section of this computer, where Codex signs in for live voice. */
  onConnectCodex?: (() => void) | undefined;
  /** A hosted server that the server menu asked to delete. Each nonce opens its confirmation once. */
  hostedServerDeleteRequest?: { serverId: string; nonce: number } | null;
  onTestNotification?: () => void | Promise<void>;
  /** Opens the operating system notification settings. Shown only on macOS and Windows. */
  onOpenNotificationSettings?: () => void | Promise<void>;
  restoreFocusTarget?: HTMLElement | null;
  /** The tab shown when the modal is created. Read once; the user moves between tabs after that. */
  initialTab?: SettingsTab | undefined;
  /** The tab shown each time the modal opens. Without it, the modal shows the tab that was open last. */
  openTab?: SettingsTab | undefined;
  /** Where the settings page shows, or nothing while the page is not on screen. */
  page: SettingsPagePlacement | undefined;
}

/**
 * The dialog shell: the tab list, the header, and one delegation per panel.
 *
 * Every panel's state is a store created here rather than inside its tab, because Kobalte unmounts
 * an unselected `Tabs.Content` when the dialog closes. A list owned by the tab would lose the rows
 * it is showing while it refetches on reopen.
 */
export function SettingsModal(props: SettingsModalProps) {
  const i18n = useI18n();
  const [activeTab, setActiveTab] = createSignal<SettingsTab>(
    untrack(() => (props.initialTab === "hosted-servers" ? "billing" : props.initialTab)) ?? "general",
  );
  const [retryingPreferences, setRetryingPreferences] = createSignal(false);
  const retryPreferences = async () => {
    if (retryingPreferences() || !props.onRetryPreferencesLoad) return;
    setRetryingPreferences(true);
    try {
      await props.onRetryPreferencesLoad();
    } finally {
      setRetryingPreferences(false);
    }
  };
  let modalElement: HTMLElement | undefined;
  const profile = createSettingsProfileStore(props, () => activeTab() === "profile");
  const profileActivity = createProfileActivityStore(
    () => props.open && activeTab() === "profile",
    (stats) => renderProfileShareImage(props.account, stats),
  );
  const updates = createSettingsUpdatesStore(props);
  const billing = createBillingStore(
    () => props.billingApi,
    () => props.open && activeTab() === "billing",
  );
  const license = createLicenseStore(
    () => props.licenseApi,
    () => props.open && activeTab() === "billing",
    trackLicenseEvent,
  );
  const hostedServers = createSettingsHostedServersStore(props, () => activeTab() === "billing");
  const mobileConnectDevices = createMobileConnectDevicesStore(props, () => activeTab() === "whatsapp");
  const voice = createSettingsVoiceStore(() => props.open && activeTab() === "voice");
  const notificationLevels = createNotificationLevelsStore({
    visible: () => props.open && activeTab() === "notifications",
    servers: () => props.servers ?? [],
  });
  let handledHostedServerDeleteNonce = 0;
  createEffect(
    () => (props.open ? props.hostedServerDeleteRequest : null),
    (request) => {
      if (!request || request.nonce === handledHostedServerDeleteNonce) return;
      handledHostedServerDeleteNonce = request.nonce;
      hostedServers.requestDeleteById(request.serverId);
    },
  );

  /** The live WhatsApp panel props of the active server, when its connector is available. */
  const whatsappProps = () => {
    const controller = props.whatsappController;
    if (!controller) return undefined;
    const detail = controller.detail;
    return detail.id === "whatsapp" ? detail.props : undefined;
  };
  createEffect(
    () => (props.open && activeTab() === "whatsapp" ? props.whatsappController : undefined),
    (controller) => {
      if (!controller) return;
      const stop = controller.watch();
      return () => stop();
    },
  );

  const dynamicIslandShown = () => dynamicIslandSettingsShown(props.appInfo?.platform, props.chatWindow === true);
  createEffect(
    () => {
      const tab = props.open ? props.openTab : undefined;
      return tab === "hosted-servers" ? "billing" : tab;
    },
    (tab) => {
      if (!tab) return;
      setActiveTab(tab);
    },
  );
  const agentDockShown = () =>
    settingsTabShown("agent-dock", { platform: props.appInfo?.platform, chatWindow: props.chatWindow === true }) &&
    props.agentDock !== undefined;
  const visibleNavItems = () =>
    navItems.filter(
      (item) =>
        settingsTabShown(item.value, { platform: props.appInfo?.platform, chatWindow: props.chatWindow === true }) &&
        (item.value !== "agent-dock" || props.agentDock !== undefined),
    );

  const title = () => i18n.t(navItem(activeTab()).titleKey);
  const description = () => i18n.t(navItem(activeTab()).descriptionKey);

  const tabsProps = {
    get value() {
      return activeTab();
    },
    onChange(value: string) {
      if (
        value === "general" ||
        value === "appearance" ||
        value === "app-behavior" ||
        value === "notifications" ||
        value === "voice" ||
        (value === "dynamic-island" && dynamicIslandShown()) ||
        (value === "agent-dock" && agentDockShown()) ||
        value === "computer-use" ||
        value === "servers" ||
        value === "profile" ||
        value === "billing" ||
        value === "whatsapp" ||
        value === "updates"
      ) {
        setActiveTab(value);
      }
    },
    orientation: "vertical" as const,
    activationMode: "automatic" as const,
  };

  /** Shown above the rows that the preference read fills, while those rows show default values. */
  const preferencesLoadError = () => (
    <Show when={props.preferencesLoadFailed}>
      <Alert tone="danger" role="alert" report={{ operation: "settings", source: "system", cause_code: "unknown" }}>
        <AlertIcon>
          <TriangleAlert aria-hidden="true" />
        </AlertIcon>
        <AlertContent>
          <AlertDescription>{i18n.t("settings.preferences.loadFailed")}</AlertDescription>
        </AlertContent>
        <Show when={props.onRetryPreferencesLoad}>
          <AlertActions>
            <Button
              type="button"
              variant="outline"
              size="sm"
              loading={retryingPreferences()}
              onClick={() => void retryPreferences()}
            >
              {i18n.t("common.retry")}
            </Button>
          </AlertActions>
        </Show>
      </Alert>
    </Show>
  );

  function updateSetting<Key extends keyof GeneralSettingsValue>(key: Key, value: GeneralSettingsValue[Key]): void {
    props.onValueChange({ ...props.value, [key]: value });
  }

  function updateSettings(patch: Partial<GeneralSettingsValue>): void {
    props.onValueChange({ ...props.value, ...patch });
  }

  return (
    <Tabs.Root {...tabsProps} class="settings-modal-tabs-root">
      <SettingsDialogShell
        class="app-settings-modal-shell"
        page={props.page}
        open={props.open}
        title={title()}
        description={description()}
        contentKey={activeTab()}
        restoreFocusTarget={props.restoreFocusTarget}
        onContentElement={(element) => (modalElement = element)}
        sidebar={
          <Tabs.List class="settings-modal-nav" aria-label={i18n.t("settings.sections.label")}>
            {visibleNavItems().map((item, index, items) => {
              const NavIcon = item.icon;
              const group = item.group !== items[index - 1]?.group ? item.group : undefined;
              return (
                <>
                  {group ? <SettingsNavGroupLabel label={i18n.t(group)} /> : null}
                  <Tabs.Trigger
                    class="settings-modal-nav-item"
                    value={item.value}
                    aria-current={activeTab() === item.value ? "page" : undefined}
                  >
                    <NavIcon aria-hidden="true" />
                    <span>{i18n.t(item.titleKey)}</span>
                  </Tabs.Trigger>
                </>
              );
            })}
          </Tabs.List>
        }
      >
        <Tabs.Content value="general" class="settings-modal-tab-panel" data-tab="general">
          {preferencesLoadError()}
          <SettingsGeneralTab
            part="general"
            value={props.value}
            variant={props.appInfo?.variant ?? "production"}
            platform={props.appInfo?.platform}
            onUpdateSetting={updateSetting}
            onUpdateSettings={updateSettings}
            selectMount={modalElement}
            chatColor={props.account.chatColor ?? null}
            onSetChatColor={props.onSetChatColor}
          />
        </Tabs.Content>

        <Tabs.Content value="appearance" class="settings-modal-tab-panel" data-tab="appearance">
          {preferencesLoadError()}
          <SettingsGeneralTab
            part="appearance"
            value={props.value}
            variant={props.appInfo?.variant ?? "production"}
            platform={props.appInfo?.platform}
            onUpdateSetting={updateSetting}
            onUpdateSettings={updateSettings}
            selectMount={modalElement}
            chatColor={props.account.chatColor ?? null}
            onSetChatColor={props.onSetChatColor}
          />
        </Tabs.Content>

        <Tabs.Content value="app-behavior" class="settings-modal-tab-panel" data-tab="app-behavior">
          {preferencesLoadError()}
          <SettingsGeneralTab
            part="app-behavior"
            value={props.value}
            variant={props.appInfo?.variant ?? "production"}
            platform={props.appInfo?.platform}
            onUpdateSetting={updateSetting}
            onUpdateSettings={updateSettings}
            selectMount={modalElement}
            chatColor={props.account.chatColor ?? null}
            onSetChatColor={props.onSetChatColor}
          />
        </Tabs.Content>

        <Tabs.Content value="notifications" class="settings-modal-tab-panel" data-tab="notifications">
          {preferencesLoadError()}
          <SettingsNotificationsTab
            value={props.value}
            onUpdateSetting={updateSetting}
            onUpdateSettings={updateSettings}
            onTestNotification={props.onTestNotification}
            onOpenNotificationSettings={
              props.appInfo?.platform === "darwin" || props.appInfo?.platform === "win32"
                ? props.onOpenNotificationSettings
                : undefined
            }
            levels={notificationLevels}
            onSetServerLevel={(serverId, level) =>
              props.onSetServerNotificationLevel?.(serverId, level) ?? Promise.resolve()
            }
            onSetServerMuted={(serverId, muted, durationMs) =>
              props.onSetServerMuted?.(serverId, muted, durationMs) ?? Promise.resolve()
            }
            focusRequest={props.notificationFocusRequest}
            menuMount={modalElement}
          />
        </Tabs.Content>

        <Tabs.Content value="voice" class="settings-modal-tab-panel" data-tab="voice">
          <SettingsVoiceTab
            store={voice}
            selectMount={modalElement}
            codexLiveAccess={props.codexLiveAccess}
            onConnectCodex={props.onConnectCodex}
          />
        </Tabs.Content>

        <Show when={dynamicIslandShown()}>
          <Tabs.Content value="dynamic-island" class="settings-modal-tab-panel" data-tab="dynamic-island">
            {preferencesLoadError()}
            <SettingsDynamicIslandTab
              value={props.value}
              variant={props.appInfo?.variant ?? "production"}
              platform={props.appInfo?.platform}
              builtInDisplayGeometry={props.builtInDisplayGeometry}
              servers={props.servers ?? []}
              onUpdateSetting={updateSetting}
              onUpdateSettings={updateSettings}
            />
          </Tabs.Content>
        </Show>

        <Show when={agentDockShown() && props.agentDock}>
          {(model) => (
            <Tabs.Content value="agent-dock" class="settings-modal-tab-panel" data-tab="agent-dock">
              <SettingsAgentDockTab model={model()} selectMount={modalElement} />
            </Tabs.Content>
          )}
        </Show>

        <Tabs.Content value="computer-use" class="settings-modal-tab-panel" data-tab="computer-use">
          <ComputerUseSetup variant="settings" />
        </Tabs.Content>

        <Tabs.Content value="servers" class="settings-modal-tab-panel" data-tab="servers">
          <SettingsServersTab />
        </Tabs.Content>

        <Tabs.Content value="profile" class="settings-modal-tab-panel profile-panel" data-tab="profile">
          <SettingsProfileTab
            store={profile}
            account={props.account}
            activity={profileActivity}
            canListSessions={Boolean(props.onListAccountSessions)}
            canRevokeSession={Boolean(props.onRevokeAccountSession)}
            onSignOut={props.onSignOut}
            extensionSignIn={props.extensionSignIn}
            extensionSignInReloadKey={props.extensionSignInReloadKey}
            accountDeletion={props.accountDeletion}
            onOpenBilling={() => setActiveTab("billing")}
          />
        </Tabs.Content>

        <Tabs.Content value="billing" class="settings-modal-tab-panel" data-tab="billing">
          <BillingPanel
            store={billing}
            available={Boolean(props.billingApi)}
            hostedServers={hostedServers}
            onAddServer={hostedServers.state.available ? props.onAddHostedServer : undefined}
            license={
              <LicenseSection
                store={license}
                onManagePayment={() => void billing.openPortal({ flow: "manage" })}
                onContactUs={licenseContactUs(props.onContactUs)}
                billingDetails={props.billingApi}
              />
            }
          />
        </Tabs.Content>

        <Tabs.Content value="whatsapp" class="settings-modal-tab-panel" data-tab="whatsapp">
          <SettingsWhatsAppTab
            whatsappProps={whatsappProps()}
            mobileConnectStore={props.onListMobileConnectedDevices ? mobileConnectDevices : undefined}
          />
        </Tabs.Content>

        <Tabs.Content value="updates" class="settings-modal-tab-panel" data-tab="updates">
          {preferencesLoadError()}
          <SettingsUpdatesTab
            store={updates}
            onOpenWhatsNew={props.onOpenWhatsNew}
            value={props.value}
            onUpdateSetting={updateSetting}
          />
        </Tabs.Content>
      </SettingsDialogShell>
    </Tabs.Root>
  );
}
