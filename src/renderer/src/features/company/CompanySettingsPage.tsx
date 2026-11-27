import type { ServerSummary } from "@openbot/contracts/ipc";
import { classifyFailure } from "@openbot/telemetry";
import {
  Alert,
  AlertActions,
  AlertContent,
  AlertDescription,
  AlertIcon,
  AlertTitle,
  Button,
  RefreshCw,
  ShieldCheck,
  Tabs,
  Text,
} from "@openbot/ui";
import { SaveBarDock } from "@openbot/ui/features/settings/SettingsDialogShell";
import { PageHeader } from "@openbot/ui/features/window/PageHeader";
import { useText } from "@openbot/ui/text";
import { createEffect, createMemo, createSignal, onCleanup, Show } from "solid-js";
import { actionToast } from "../../action-toast";
import { appPort } from "../../app-port";
import { usePlatform } from "../../platform";
import { createServerCompanySignInSection } from "../servers/ServerCompanySignInSection";
import { createServerGeneralSection } from "../servers/ServerGeneralSection";
import { createServerMembersSection } from "../servers/ServerMembersSection";
import { createServerRolesSection } from "../servers/ServerRolesSection";
import type { ServerSettingsModalProps } from "../servers/ServerSettingsModal";
import { serverRotatesHostKey } from "../servers/server-capabilities";
import { useServerSettings } from "../servers/server-settings";
import type { ServerSettingsSectionHost } from "../servers/server-settings-section";
import { useServers } from "../servers/servers-context";
import { useWindowPage } from "../window/window-page-context";

/**
 * The Company Settings page (Q16, Tahap 2, Perintah 9): the Members and General sections
 * moved here from the server settings (Q16-(a), Q16-(d)), plus the Invites tab. One page per
 * company, bound to the company in `companySettings`; no new rail item (Q16-(c)). Back returns
 * to the Companies page when a rename there opened it, else to the dashboard.
 */
export function CompanySettingsPage() {
  const { t } = useText();
  const windowPage = useWindowPage();
  const { servers } = useServers();
  const serverSettings = useServerSettings();

  const settings = () => windowPage.companySettings();
  const server = () => servers().find((item) => item.id === settings()?.serverId);

  function goBack(): void {
    if (settings()?.returnTo === "companies") windowPage.openCompanies();
    else windowPage.openDashboard();
  }

  // The company left the list (it was removed on another device): go back instead of
  // showing a page for a company that no longer exists.
  createEffect(
    () => settings() !== null && !server(),
    (gone) => {
      if (gone) goBack();
    },
  );

  const tabProps = {
    get value() {
      return settings()?.tab ?? "members";
    },
    onChange(value: string) {
      if (value === "members" || value === "invites" || value === "general") {
        windowPage.setCompanySettingsTab(value);
      }
    },
  };

  return (
    <section class="company-dashboard" aria-label={t("company.settings.title")}>
      {/* No header frame, as the Approvals page: `PageHeader` hides its Back button when the
          frame is `"window"` (the desktop top row), and this page always needs its way back. */}
      <PageHeader
        title={t("company.settings.title")}
        hostName={server()?.name}
        onBack={goBack}
        path={[
          {
            title: settings()?.returnTo === "companies" ? t("company.page.title") : t("company.dashboard.title"),
            onSelect: goBack,
          },
        ]}
      />
      {/* The load error of the prepared server, as the server settings toast showed it. */}
      <Show when={serverSettings.serverSettingsError()}>
        {(error) => (
          <Alert tone="danger" role="alert">
            <AlertIcon>
              <ShieldCheck />
            </AlertIcon>
            <AlertContent>
              <AlertTitle>{t("server.settings.unavailableTitle")}</AlertTitle>
              <AlertDescription>{error()}</AlertDescription>
            </AlertContent>
            <AlertActions>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                loading={serverSettings.serverSettingsLoading()}
                onClick={() => void serverSettings.refreshServerSettings(settings()?.serverId)}
              >
                <RefreshCw aria-hidden="true" />
                {t("common.retry")}
              </Button>
            </AlertActions>
          </Alert>
        )}
      </Show>
      <Show when={server()} fallback={<p class="companies-empty">{t("company.page.empty")}</p>}>
        {(company) => (
          <Tabs.Root {...tabProps}>
            <Tabs.List class="company-approvals-tabs" aria-label={t("company.settings.title")}>
              <Tabs.Trigger value="members" class="company-approvals-tab">
                {t("server.settings.membersTitle")}
              </Tabs.Trigger>
              <Tabs.Trigger value="invites" class="company-approvals-tab">
                {t("company.settings.invitesTitle")}
              </Tabs.Trigger>
              <Tabs.Trigger value="general" class="company-approvals-tab">
                {t("company.settings.generalTitle")}
              </Tabs.Trigger>
            </Tabs.List>
            <CompanySettingsTabs server={company()} serverId={company().id} />
          </Tabs.Root>
        )}
      </Show>
    </section>
  );
}

/**
 * The tabs of the Company Settings page, for one company. The factories live here so that
 * they are created only while the company shows, and the page prepares the server settings
 * (members, invites, presence) for them, as the server settings modal does for itself.
 */
function CompanySettingsTabs(props: { server: ServerSummary; serverId: string }) {
  const { t, errorMessage } = useText();
  const platform = usePlatform();
  const { hostStatus, hostedServerIds, hostedServersLoaded } = useServers();
  const serverSettings = useServerSettings();
  const windowPage = useWindowPage();

  const server = () => props.server;

  const [busy, setBusy] = createSignal<string | null>(null);

  const local = () => server().kind === "local";
  const configured = () => (local() ? Boolean(hostStatus()?.configured) : true);
  const published = () => (local() ? hostStatus()?.phase === "online" : server().state === "online");
  const actionsAvailable = () => local() || server().state === "online";

  async function run(key: string, action: () => Promise<void>): Promise<boolean> {
    if (busy()) return false;
    setBusy(key);
    try {
      await action();
      return true;
    } catch (error) {
      actionToast.error(t("server.settings.actionFailedTitle"), {
        ...{ description: errorMessage(error, t("server.settings.actionFailed")) },
        report: { operation: "settings", source: "action", cause_code: classifyFailure(error) },
      });
      return false;
    } finally {
      setBusy(null);
    }
  }

  // The props the moved sections read, built from the same sources as the server settings
  // modal (`WorkspaceOverlays`). The reactive fields are getters, so a rename or a member
  // change reaches the sections without recreating them.
  const settingsProps: ServerSettingsModalProps = {
    open: true,
    page: undefined,
    platform: platform.appInfo()?.platform ?? "darwin",
    get server() {
      return props.server;
    },
    get hostStatus() {
      return props.server.kind === "local" ? hostStatus() : null;
    },
    get members() {
      return serverSettings.serverSettingsMembers();
    },
    get invites() {
      return serverSettings.serverSettingsInvites();
    },
    get loading() {
      return serverSettings.serverSettingsLoading();
    },
    get loadError() {
      return serverSettings.serverSettingsError();
    },
    onRetry: () => serverSettings.refreshServerSettings(props.serverId),
    onSaveIdentity: serverSettings.saveServerIdentity,
    onSaveAppearance: serverSettings.saveServerAppearance,
    onSetPublished: serverSettings.setServerPublished,
    get onRotateHostKey() {
      return serverRotatesHostKey(props.server) ? serverSettings.rotateHostKey : undefined;
    },
    onCreateInvite: serverSettings.createServerInvite,
    license: appPort().license,
    companySignIn: appPort().auth,
    onContactUs: () => void appPort().openExternal("hosted-server-contact"),
    onUpdateMember: serverSettings.updateServerMember,
    onRemoveMember: serverSettings.removeServerMember,
    onRevokeInvite: serverSettings.revokeServerInvite,
    onLeaveServer: serverSettings.leaveServer,
    get onRemoveServer() {
      return hostedServersLoaded() && !hostedServerIds().has(props.serverId) ? serverSettings.leaveServer : undefined;
    },
    onOpenScreenRecordingSettings: () => appPort().openExternal("mac-screen-recording"),
    onRecheckScreenRecording: serverSettings.recheckScreenRecording,
    hostMemoryLimit: {},
    memoryReview: {},
    skillLearning: {},
    browsingMemory: {},
    agentAccess: { listAgents: () => appPort().agent.listAgents(props.serverId) },
  };

  const host: ServerSettingsSectionHost = {
    props: settingsProps,
    local,
    configured,
    published,
    actionsAvailable,
    menuMount: () => undefined,
    busy,
    run,
    showCopyError() {
      actionToast.error(t("server.settings.copyFailedTitle"), {
        ...{ description: t("server.settings.copyFailed") },
        report: { operation: "settings", source: "action", cause_code: "unknown" },
      });
    },
  };

  const general = createServerGeneralSection(host);
  const roles = createServerRolesSection(host, () => windowPage.companySettings()?.tab === "members");
  const members = createServerMembersSection(
    host,
    {
      // The desktop setup opens as the server settings modal over this page.
      onSetUpDesktop: () => serverSettings.openServerSettings(props.serverId, null, "desktop"),
      saveIdentityDraft: general.saveIdentityDraft,
    },
    roles,
  );
  const companySignIn = createServerCompanySignInSection(
    host,
    () => settingsProps.companySignIn,
    () => undefined,
    () => windowPage.companySettings()?.tab === "members",
  );

  // The server id, through a memo: the parent passes a fresh server object on every
  // `setServers`, and an effect that reads the prop directly re-runs on each of those
  // (Solid 2 effects never compare — see the Solid cheatsheet). The memo's `===` on
  // the id string stops the re-run while the id is the same, which breaks the
  // prepare → refresh → setServers → prepare loop (re-lab ronde 2, R4: ~23
  // refreshes/sec while this page showed, starving every save behind it).
  const serverId = createMemo(() => props.serverId);
  // The baseline name and logo, through memos for the same reason: the sync effect
  // below only needs to run when the server's own name or logo actually changes,
  // not on every fresh server object.
  const syncedName = createMemo(() => (local() && !hostStatus()?.configured ? "" : server().name));
  const syncedLogoUrl = createMemo(() => server().logoUrl);

  // Loads the members, invites and presence for this company, as the modal does when it
  // opens. When the server settings modal opens over the page it owns the target; when it
  // closes, the page prepares its company again. The section state resets only when the
  // company changes, so closing the modal never drops an unsaved name edit.
  let preparedServerId: string | undefined;
  createEffect(
    () => ({ serverId: serverId(), modalOpen: serverSettings.serverSettingsOpen() }),
    ({ serverId, modalOpen }) => {
      if (modalOpen) return;
      if (preparedServerId !== serverId) {
        preparedServerId = serverId;
        general.resetForServer();
        members.resetForServer();
        companySignIn.resetForServer();
        roles.resetForServer();
      }
      serverSettings.prepareServerSettings(serverId);
    },
  );

  // The General tab shows the company name and logo of the server, and follows a rename
  // from another device while the user is not editing them (as the modal does).
  createEffect(
    () => ({
      name: syncedName(),
      logoUrl: syncedLogoUrl(),
      editing: general.editing(),
    }),
    ({ name, logoUrl, editing }) => {
      if (!editing) general.syncFromServer(name, logoUrl);
    },
  );

  // The page owns the prepared target only while it shows.
  onCleanup(() => serverSettings.clearPreparedServerSettings());

  return (
    <>
      <Tabs.Content value="members">
        <members.MembersPanel />
        <companySignIn.Panel />
      </Tabs.Content>
      <Tabs.Content value="invites">
        <members.InvitesPanel />
      </Tabs.Content>
      <Tabs.Content value="general">
        <general.Panel />
        {/* The save bar of the modal, at the end of the General tab instead of a dialog footer. */}
        <SaveBarDock value={general.identityDirty() ? true : null}>
          {() => (
            <section class="settings-modal-save-bar" aria-label={t("server.settings.unsavedChanges")}>
              <Text variant="caption" tone="muted">
                {t("server.settings.changesNotSaved")}
              </Text>
              <div class="settings-modal-save-actions">
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={Boolean(busy())}
                  onClick={general.resetIdentity}
                >
                  {t("server.settings.reset")}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="default"
                  loading={busy() === "identity"}
                  loadingLabel={t("common.saving")}
                  disabled={Boolean(busy())}
                  onClick={() => void general.saveIdentity()}
                >
                  {t("common.save")}
                </Button>
              </div>
            </section>
          )}
        </SaveBarDock>
      </Tabs.Content>
      <members.ConfirmDialogs />
      <general.LeaveDialog />
      <general.RotateKeyDialog />
    </>
  );
}
