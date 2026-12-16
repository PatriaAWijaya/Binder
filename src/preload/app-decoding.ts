import { type AccountDeletionStatus, parseAccountDeletionStatus } from "@openbot/contracts/account-deletion";
import { isAgentTemplateId } from "@openbot/contracts/agent-template-links";
import {
  type BillingPlanChangePreview,
  type BillingState,
  parseBillingPlanChangePreview,
  parseBillingState,
} from "@openbot/contracts/billing";
import { type BillingDetails, parseBillingDetails } from "@openbot/contracts/billing-details";
import { type CreditMediaCatalog, parseCreditMediaCatalog } from "@openbot/contracts/credit-media";
import {
  type CreditActivity,
  type CreditRedeemResult,
  type CreditsState,
  parseCreditActivity,
  parseCreditRedeemResult,
  parseCreditsState,
} from "@openbot/contracts/credits";
import {
  type CustomServerCheckoutResult,
  parseCustomServerCheckoutResult,
} from "@openbot/contracts/custom-server-plans";
import {
  type HostedServerCatalog,
  type HostedServerList,
  type HostedServerSummary,
  parseHostedServerCatalog,
  parseHostedServerList,
  parseHostedServerSummary,
  parseServerClaim,
  type ServerClaim,
} from "@openbot/contracts/hosted-servers";
import { parseHostedSiteList, parseHostedSiteSummary } from "@openbot/contracts/hosted-sites";
import {
  type AccountSession,
  AGENT_DEFAULT_KEYS,
  type AgentDefaults,
  type AgentMemoryLimitPreference,
  type AnalyticsPreference,
  type AppAppearancePreference,
  type AppBehaviorPreference,
  type AppFontFamily,
  type AppInfo,
  type AppInterfaceSizePreference,
  type AppLanguagePreference,
  type AppLogoColorPreference,
  type ApprovalAutomationPreference,
  type AppSetupState,
  type AppThemePalette,
  type BitwardenConnectorStatus,
  type BusyMessageModePreference,
  type CentralAuthIssue,
  type CentralAuthState,
  type CentralAuthUser,
  type ChatBackgroundColor,
  type ChatWindowTarget,
  type CrmBatchActionResult,
  type CrmBatchesStatus,
  type CrmCancelJobResult,
  type CrmJobsStatus,
  type CrmLicenceSaveResult,
  type CrmLicenceStatus,
  type CrmMcpPluginsStatus,
  type CrmMigrationStatus,
  type CrmPaymentApplications,
  type CrmPlanBatchesResult,
  type CrmPostingResult,
  type CrmPostingStatus,
  type CrmResetScrapeResult,
  type CrmRunTundaSweepResult,
  type CrmScrapeAllResult,
  type CrmScrapeCredentialDeleteResult,
  type CrmScrapeCredentialSaveResult,
  type CrmScrapeCredentialsStatus,
  type CrmScrapeCredentialTestResult,
  type CrmScrapeResetStatus,
  type CrmScrapeSettingsStatus,
  type CrmStudioActionResult,
  type CrmStudioLeadDetail,
  type CrmStudioLeadRow,
  type CrmStudioLeads,
  type CrmStudioOverview,
  type CrmStudioServiceStatus,
  type CrmStudioStatus,
  type CrmTundaSweepStatus,
  type CrmWhatsappLinkStatus,
  CUSTOM_AGENT_LIMITS,
  type CustomAgentCheckResult,
  type CustomAgentResult,
  type CustomAgentSummary,
  type CustomAgentUsage,
  type CustomProviderResult,
  type CustomProviderSummary,
  DEFAULT_AGENT_DEFAULTS,
  type DetectedAcpAgent,
  type DetectedModelServer,
  type DiscoverModelsResult,
  decodeExternalLinkTarget,
  decodeScheduledUpdateRestart,
  type ExportResult,
  type ExternalLinkBrowser,
  type ExternalLinkBrowsers,
  type ExternalLinkFallback,
  type ExternalLinkPreference,
  type GeminiLiveEvent,
  type GeminiLiveSession,
  type GeminiLiveStatus,
  type GitHubConnectorRepositories,
  type GitHubConnectorStatus,
  type HostedSiteList,
  type HostedSiteSummary,
  IDLE_RESTART_TARGETS,
  type IdleRestart,
  isAgentMemoryLimit,
  isAgentModel,
  isAgentProvider,
  isAppAppearance,
  isAppFontFamily,
  isAppInterfaceSize,
  isAppLanguage,
  isAppLogoColor,
  isApprovalAutomationPreference,
  isAppThemePalette,
  isAppThemePaletteId,
  isAutomationRunsPerHour,
  isAvatarColor,
  isBusyMessageMode,
  isChatBackgroundColor,
  isCodexLiveVoice,
  isCustomAgentCheckResult,
  isCustomAgentResult,
  isCustomAgentSummary,
  isCustomAgentUsage,
  isCustomProviderResult,
  isCustomProviderSummary,
  isDetectedAcpAgent,
  isDetectedModelServer,
  isDiscoverModelsResult,
  isElevenLabsSpeechVoice,
  isPlanStartAfterMs,
  isPreferredVoiceLanguages,
  isProviderDetectionSettings,
  isRemoteDesktopSetupStatus,
  isRemoteDesktopTestStatus,
  isRemoteNetworkRoute,
  isSpeechModelId,
  isSpeechSpeed,
  isSpeechVoice,
  isVoiceLanguage,
  isVoiceModelId,
  isVoiceServerProbe,
  isVoiceServerSettings,
  isVoiceTurnPause,
  isXaiSpeechVoice,
  type LinkAccountStatus,
  type MobileConnectedDevice,
  type MobileConnectLink,
  type MobileConnectTicket,
  type NearDepositAddress,
  type NearWalletStatus,
  type NotificationOpenedEvent,
  type NotificationPreference,
  type OnePasswordConnectorStatus,
  type ProviderDetectionSettings,
  parseGitHubConnectorRepositories,
  parseGitHubConnectorStatus,
  parseLinkAccountStatus,
  parseNearDepositAddress,
  parseNearWalletStatus,
  parseOnePasswordConnectorStatus,
  QUIT_GUARDS,
  type RemoteDesktopSetupStatus,
  type RemoteDesktopTestStatus,
  type RemoteNetworkRouteState,
  type RemoteSessionReusePreference,
  type SentMessageStats,
  type SpeechAudio,
  type SpeechModelStatus,
  type SpeechSettings,
  UPDATE_PHASES,
  type UpdatePreference,
  type UpdateStatus,
  type VoiceLiveEvent,
  type VoiceLiveSession,
  type VoiceModelStatus,
  type VoiceServerProbe,
  type VoiceServerSettings,
  type VoiceSettings,
  type VoiceSettingsState,
  type VoiceStream,
  type VoiceStreamTranscript,
  type VoiceTranscriptionResult,
  type WorkflowNotificationOpenedEvent,
} from "@openbot/contracts/ipc";
import {
  decodeList,
  decodeRecord,
  emptyDecoder,
  guardedDecoder,
  nullableBoolean,
  nullableNumber,
  nullableString,
  requiredBoolean,
  requiredNumber,
  requiredString,
} from "@openbot/contracts/ipc-decoding";
import { type LicenseState, parseLicenseState } from "@openbot/contracts/license";
import {
  isMarketplaceAgentId,
  isMarketplaceSkillSlug,
  type MarketplaceListingLink,
} from "@openbot/contracts/marketplace-links";
import { decodeOwnerTransfer, type OwnerTransfer } from "@openbot/contracts/owner-transfer";
import { isPluginSlug } from "@openbot/contracts/plugin-links";
import { parseReferralState, type ReferralState } from "@openbot/contracts/referral";
import {
  type DynamicRecord,
  isBoolean,
  isDynamicRecord,
  isNumber,
  isOneOf,
  isString,
} from "@openbot/contracts/runtime-values";

export function decodeAppInfo(value: unknown): AppInfo {
  const info = decodeRecord(value, "app info");
  const {
    platform,
    variant,
    analyticsCaptureUrl,
    analyticsInstallId,
    softwareRendering,
    hourCycle,
    aboveAppsSupport,
    dynamicIslandUnavailable,
  } = info;
  if (!isOneOf(["darwin", "win32", "linux"] as const, platform)) throw new Error("Invalid platform.");
  if (!isOneOf(["production", "dev", "preview"] as const, variant)) throw new Error("Invalid variant.");
  if (analyticsCaptureUrl !== undefined && !isString(analyticsCaptureUrl))
    throw new Error("Invalid analytics capture URL.");
  if (analyticsInstallId !== undefined && !isString(analyticsInstallId))
    throw new Error("Invalid analytics install ID.");
  if (softwareRendering !== undefined && !isBoolean(softwareRendering))
    throw new Error("Invalid software rendering flag.");
  if (hourCycle !== undefined && !isOneOf(["h12", "h23"] as const, hourCycle)) throw new Error("Invalid hour cycle.");
  if (aboveAppsSupport !== undefined && !isOneOf(["restart", "unsupported"] as const, aboveAppsSupport))
    throw new Error("Invalid agent dock screen support.");
  if (dynamicIslandUnavailable !== undefined && !isBoolean(dynamicIslandUnavailable))
    throw new Error("Invalid Dynamic Island availability.");
  return {
    name: requiredString(info, "name"),
    version: requiredString(info, "version"),
    platform,
    variant,
    ...(analyticsCaptureUrl === undefined ? {} : { analyticsCaptureUrl }),
    ...(analyticsInstallId === undefined ? {} : { analyticsInstallId }),
    ...(softwareRendering === undefined ? {} : { softwareRendering }),
    ...(hourCycle === undefined ? {} : { hourCycle }),
    ...(aboveAppsSupport === undefined ? {} : { aboveAppsSupport }),
  };
}

export function decodeSentMessageStats(value: unknown): SentMessageStats {
  const stats = decodeRecord(value, "sent message stats");
  const sentCount = requiredNumber(stats, "sentCount");
  if (!Number.isSafeInteger(sentCount) || sentCount < 0) throw new Error("Invalid sentCount.");
  return { firstSentAt: nullableString(stats, "firstSentAt"), sentCount };
}

export function decodeAppSetupState(value: unknown): AppSetupState {
  const state = decodeRecord(value, "setup state");
  const { preferredProvider, preferredModel } = state;
  if (preferredProvider !== null && !isAgentProvider(preferredProvider)) throw new Error("Invalid preferredProvider.");
  if (preferredModel !== null && !isAgentModel(preferredModel)) throw new Error("Invalid preferredModel.");
  return { completed: requiredBoolean(state, "completed"), preferredProvider, preferredModel };
}

export function decodeAnalyticsPreference(value: unknown): AnalyticsPreference {
  return { enabled: requiredBoolean(decodeRecord(value, "analytics preference"), "enabled") };
}

export const decodeApprovalAutomationPreference: (value: unknown) => ApprovalAutomationPreference = guardedDecoder(
  isApprovalAutomationPreference,
  "approval automation preference",
);

export function decodeBusyMessageModePreference(value: unknown): BusyMessageModePreference {
  const preference = decodeRecord(value, "busy message mode preference");
  if (!isBusyMessageMode(preference.mode)) throw new Error("Invalid busy message mode.");
  return { mode: preference.mode };
}

export function decodeAgentDefaults(value: unknown): AgentDefaults {
  const defaults = decodeRecord(value, "agent defaults");
  const decoded = { ...DEFAULT_AGENT_DEFAULTS };
  for (const key of AGENT_DEFAULT_KEYS) decoded[key] = requiredBoolean(defaults, key);
  if (!isPlanStartAfterMs(defaults.planStartAfterMs)) throw new Error("Invalid plan start time.");
  decoded.planStartAfterMs = defaults.planStartAfterMs;
  if (!isAutomationRunsPerHour(defaults.automationRunsPerHour)) throw new Error("Invalid local script limit.");
  decoded.automationRunsPerHour = defaults.automationRunsPerHour;
  decoded.commitCoAuthor = requiredBoolean(defaults, "commitCoAuthor");
  return decoded;
}

export function decodeAgentMemoryLimitPreference(value: unknown): AgentMemoryLimitPreference {
  const preference = decodeRecord(value, "agent memory limit preference");
  if (!isAgentMemoryLimit(preference.limit)) throw new Error("Invalid agent memory limit.");
  return { limit: preference.limit };
}

export function decodeAppLanguagePreference(value: unknown): AppLanguagePreference {
  const preference = decodeRecord(value, "language preference");
  if (!isAppLanguage(preference.language)) throw new Error("Invalid language.");
  return { language: preference.language };
}

export function decodeAppLogoColorPreference(value: unknown): AppLogoColorPreference {
  const preference = decodeRecord(value, "logo color preference");
  if (!isAppLogoColor(preference.color)) throw new Error("Invalid logo color.");
  return { color: preference.color };
}

function decodeThemePalette(palette: DynamicRecord): AppThemePalette {
  if (!isAppThemePalette(palette)) throw new Error("Invalid theme palette.");
  return { id: palette.id, name: palette.name, scheme: palette.scheme, colors: { ...palette.colors } };
}

function decodeChatBackground(value: unknown): ChatBackgroundColor | null {
  if (value !== null && !isChatBackgroundColor(value)) throw new Error("Invalid chat background.");
  return value;
}

function decodeFontFamily(value: unknown): AppFontFamily | null {
  if (value !== null && !isAppFontFamily(value)) throw new Error("Invalid font.");
  return value;
}

export function decodeInstalledFonts(value: unknown): AppFontFamily[] {
  if (!Array.isArray(value) || !value.every(isAppFontFamily)) throw new Error("Invalid installed fonts.");
  return [...value];
}

export function decodeAppAppearancePreference(value: unknown): AppAppearancePreference {
  const preference = decodeRecord(value, "appearance preference");
  if (!isAppAppearance(preference.appearance)) throw new Error("Invalid appearance.");
  if (typeof preference.transparentWindow !== "boolean") throw new Error("Invalid transparent window.");
  if (preference.palette !== null && !isAppThemePaletteId(preference.palette))
    throw new Error("Invalid theme palette.");
  const palettes = decodeList(preference.palettes, "theme palettes", decodeThemePalette);
  return {
    appearance: preference.appearance,
    transparentWindow: preference.transparentWindow,
    palette: preference.palette,
    palettes,
    chatBackgroundLight: decodeChatBackground(preference.chatBackgroundLight),
    chatBackgroundDark: decodeChatBackground(preference.chatBackgroundDark),
    interfaceFont: decodeFontFamily(preference.interfaceFont),
    codeFont: decodeFontFamily(preference.codeFont),
  };
}

export function decodeAppInterfaceSizePreference(value: unknown): AppInterfaceSizePreference {
  const preference = decodeRecord(value, "interface size preference");
  if (!isAppInterfaceSize(preference.percent)) throw new Error("Invalid interface size.");
  return { percent: preference.percent };
}

export function decodeChatWindowTargets(value: unknown): ChatWindowTarget[] {
  if (!Array.isArray(value)) throw new Error("Invalid chat windows.");
  return value.map((item) => {
    const target = decodeRecord(item, "chat window");
    if (!isString(target.serverId) || !isString(target.agentId)) throw new Error("Invalid chat window.");
    return { serverId: target.serverId, agentId: target.agentId };
  });
}

export function decodeCentralAuthState(value: unknown): CentralAuthState {
  const state = decodeRecord(value, "account state");
  switch (state.status) {
    case "loading":
    case "signing_in":
      return { status: state.status };
    case "signed_out":
      if (state.reason === undefined) return { status: "signed_out" };
      if (state.reason !== "keyring_changed") throw new Error("Invalid signed-out reason.");
      return { status: "signed_out", reason: state.reason };
    case "code_sent": {
      const { developmentCode, issue } = state;
      if (developmentCode !== undefined && !isString(developmentCode)) throw new Error("Invalid developmentCode.");
      return {
        status: "code_sent",
        challengeId: requiredString(state, "challengeId"),
        email: requiredString(state, "email"),
        expiresAt: requiredNumber(state, "expiresAt"),
        resendAvailableAt: requiredNumber(state, "resendAvailableAt"),
        ...(developmentCode === undefined ? {} : { developmentCode }),
        ...(issue === undefined ? {} : { issue: decodeCentralAuthIssue(issue) }),
      };
    }
    case "company_sign_in": {
      const { issue } = state;
      return {
        status: "company_sign_in",
        email: requiredString(state, "email"),
        ...(issue === undefined ? {} : { issue: decodeCentralAuthIssue(issue) }),
      };
    }
    case "signed_in":
      return { status: "signed_in", user: decodeCentralAuthUser(state.user) };
    case "error":
      return { status: "error", issue: decodeCentralAuthIssue(state.issue) };
    default:
      throw new Error("Invalid account status.");
  }
}

function decodeCentralAuthUser(value: unknown): CentralAuthUser {
  const user = decodeRecord(value, "account user");
  return {
    id: requiredString(user, "id"),
    email: requiredString(user, "email"),
    name: nullableString(user, "name"),
    avatarUrl: nullableString(user, "avatarUrl"),
    ...optionalAnalyticsEnabled(user),
    ...optionalChatColor(user),
    ...optionalEmailVerified(user),
  };
}

function optionalEmailVerified(user: DynamicRecord): Pick<CentralAuthUser, "emailVerified"> {
  const { emailVerified } = user;
  if (emailVerified === undefined) return {};
  if (!isBoolean(emailVerified)) throw new Error("Invalid emailVerified.");
  return { emailVerified };
}

function optionalChatColor(user: DynamicRecord): Pick<CentralAuthUser, "chatColor"> {
  const { chatColor } = user;
  if (chatColor === undefined) return {};
  if (chatColor !== null && !isAvatarColor(chatColor)) throw new Error("Invalid chatColor.");
  return { chatColor };
}

function optionalAnalyticsEnabled(user: DynamicRecord): Pick<CentralAuthUser, "analyticsEnabled"> {
  const { analyticsEnabled } = user;
  if (analyticsEnabled === undefined) return {};
  if (analyticsEnabled !== null && !isBoolean(analyticsEnabled)) throw new Error("Invalid analyticsEnabled.");
  return { analyticsEnabled };
}

function decodeCentralAuthIssue(value: unknown): CentralAuthIssue {
  const issue = decodeRecord(value, "account issue");
  const { suggestion, retryAfterSeconds, reference } = issue;
  if (suggestion !== undefined && !isString(suggestion)) throw new Error("Invalid suggestion.");
  if (retryAfterSeconds !== undefined && !isNumber(retryAfterSeconds)) throw new Error("Invalid retryAfterSeconds.");
  if (reference !== undefined && !isString(reference)) throw new Error("Invalid reference.");
  return {
    code: requiredString(issue, "code"),
    message: requiredString(issue, "message"),
    ...(suggestion === undefined ? {} : { suggestion }),
    ...(retryAfterSeconds === undefined ? {} : { retryAfterSeconds }),
    ...(reference === undefined ? {} : { reference }),
  };
}

export function decodeMobileConnectTicket(value: unknown): MobileConnectTicket {
  const ticket = decodeRecord(value, "Mobile Connect ticket");
  return { qrData: requiredString(ticket, "qrData"), expiresAt: requiredNumber(ticket, "expiresAt") };
}

export function decodeMobileConnectLink(value: unknown): MobileConnectLink {
  const link = decodeRecord(value, "Mobile Connect link");
  return { url: requiredString(link, "url"), createdAt: requiredNumber(link, "createdAt") };
}

export function decodeOwnerTransferOrNull(value: unknown): OwnerTransfer | null {
  return value === null ? null : decodeOwnerTransfer(value);
}

export function decodeOwnerTransferList(value: unknown): OwnerTransfer[] {
  if (!Array.isArray(value)) throw new Error("Invalid ownership transfers.");
  return value.map(decodeOwnerTransfer);
}

export function decodeMobileConnectedDevices(value: unknown): MobileConnectedDevice[] {
  return decodeList(value, "connected device list", (device) => {
    const { platform } = device;
    if (!isOneOf(["ios", "android", "unknown"] as const, platform)) throw new Error("Invalid platform.");
    return {
      sessionId: requiredString(device, "sessionId"),
      name: requiredString(device, "name"),
      platform,
      connectedAt: requiredNumber(device, "connectedAt"),
      lastActiveAt: requiredNumber(device, "lastActiveAt"),
      via: device.via === "link" ? "link" : "code",
    };
  });
}

export function decodeAccountSessions(value: unknown): AccountSession[] {
  return decodeList(value, "account session list", (session) => {
    const { kind, hostedServer } = session;
    if (!isOneOf(["desktop", "mobile"] as const, kind)) throw new Error("Invalid kind.");
    if (hostedServer !== undefined && !isBoolean(hostedServer)) throw new Error("Invalid hostedServer.");
    return {
      sessionId: requiredString(session, "sessionId"),
      name: requiredString(session, "name"),
      kind,
      current: requiredBoolean(session, "current"),
      connectedAt: requiredNumber(session, "connectedAt"),
      lastActiveAt: requiredNumber(session, "lastActiveAt"),
      ...(hostedServer === undefined ? {} : { hostedServer }),
    };
  });
}

export function decodeUpdateStatus(value: unknown): UpdateStatus {
  const status = decodeRecord(value, "update status");
  const { phase, errorCode, managedByHost, scheduledRestart, idleRestart, stagedVersion, requiredVersion } = status;
  if (!isOneOf(UPDATE_PHASES, phase)) throw new Error("Invalid phase.");
  if (errorCode !== null && !isOneOf(["check_failed", "download_failed", "install_failed"] as const, errorCode)) {
    throw new Error("Invalid errorCode.");
  }
  if (managedByHost !== undefined && !isBoolean(managedByHost)) throw new Error("Invalid managedByHost.");
  if (stagedVersion !== undefined && !isString(stagedVersion)) throw new Error("Invalid stagedVersion.");
  if (requiredVersion !== undefined && !isString(requiredVersion)) throw new Error("Invalid requiredVersion.");
  return {
    phase,
    currentVersion: requiredString(status, "currentVersion"),
    availableVersion: nullableString(status, "availableVersion"),
    progress: nullableNumber(status, "progress"),
    checkedAt: nullableString(status, "checkedAt"),
    message: nullableString(status, "message"),
    errorCode,
    ...(managedByHost === undefined ? {} : { managedByHost }),
    ...(scheduledRestart === undefined ? {} : { scheduledRestart: decodeScheduledUpdateRestart(scheduledRestart) }),
    ...(idleRestart === undefined ? {} : { idleRestart: decodeIdleRestart(idleRestart) }),
    ...(stagedVersion === undefined ? {} : { stagedVersion }),
    ...(requiredVersion === undefined ? {} : { requiredVersion }),
  };
}

function decodeIdleRestart(value: unknown): IdleRestart {
  const restart = decodeRecord(value, "idle restart");
  const { target, waitingFor, error } = restart;
  if (!isOneOf(IDLE_RESTART_TARGETS, target)) throw new Error("Invalid target.");
  if (!Array.isArray(waitingFor) || !waitingFor.every(isString)) throw new Error("Invalid waitingFor.");
  if (error !== undefined && !isString(error)) throw new Error("Invalid error.");
  return { target, waitingFor: [...waitingFor], ...(error === undefined ? {} : { error }) };
}

export function decodeUpdatePreference(value: unknown): UpdatePreference {
  const preference = decodeRecord(value, "update preference");
  return {
    autoDownload: requiredBoolean(preference, "autoDownload"),
    allowRemoteUpdates: requiredBoolean(preference, "allowRemoteUpdates"),
    autoInstall: requiredBoolean(preference, "autoInstall"),
    ...(preference.earlyAccess === undefined ? {} : { earlyAccess: requiredBoolean(preference, "earlyAccess") }),
  };
}

export function decodeAppBehaviorPreference(value: unknown): AppBehaviorPreference {
  const preference = decodeRecord(value, "app behavior preference");
  return {
    launchAtLogin: nullableBoolean(preference, "launchAtLogin"),
    keepRunningInBackground: nullableBoolean(preference, "keepRunningInBackground"),
    keepAwake: nullableBoolean(preference, "keepAwake"),
    keepAwakeOnBattery: nullableBoolean(preference, "keepAwakeOnBattery"),
    quitGuard: decodeQuitGuard(preference.quitGuard),
    ...(preference.useGpu === undefined ? {} : { useGpu: nullableBoolean(preference, "useGpu") }),
    ...(preference.useGpuAtStart === undefined ? {} : { useGpuAtStart: nullableBoolean(preference, "useGpuAtStart") }),
  };
}

function decodeQuitGuard(value: unknown): AppBehaviorPreference["quitGuard"] {
  if (value === null) return null;
  if (!isOneOf(QUIT_GUARDS, value)) throw new Error("Invalid quitGuard.");
  return value;
}

export function decodeExternalLinkPreference(value: unknown): ExternalLinkPreference {
  const target = decodeExternalLinkTarget(decodeRecord(value, "external link preference").target);
  if (!target) throw new Error("Invalid external link target.");
  return { target };
}

function decodeExternalLinkBrowser(value: unknown): ExternalLinkBrowser {
  const browser = decodeRecord(value, "browser");
  return { name: requiredString(browser, "name"), path: requiredString(browser, "path") };
}

export function decodeExternalLinkBrowserOrNull(value: unknown): ExternalLinkBrowser | null {
  return value === null ? null : decodeExternalLinkBrowser(value);
}

export function decodeExternalLinkBrowsers(value: unknown): ExternalLinkBrowsers {
  const list = decodeRecord(value, "browser list");
  if (!Array.isArray(list.browsers)) throw new Error("Invalid browser list.");
  return {
    defaultBrowser: decodeExternalLinkBrowserOrNull(list.defaultBrowser),
    browsers: list.browsers.map(decodeExternalLinkBrowser),
  };
}

export function decodeExternalLinkFallback(value: unknown): ExternalLinkFallback {
  return { name: requiredString(decodeRecord(value, "external link fallback"), "name") };
}

export function decodeRemoteSessionReusePreference(value: unknown): RemoteSessionReusePreference {
  return {
    keepBetweenRuns: requiredBoolean(decodeRecord(value, "remote session preference"), "keepBetweenRuns"),
  };
}

export function decodeRemoteNetworkRouteState(value: unknown): RemoteNetworkRouteState {
  const state = decodeRecord(value, "remote network route");
  if (!isRemoteNetworkRoute(state.route)) throw new Error("Invalid remote network route.");
  return { route: state.route, tailscaleConnected: requiredBoolean(state, "tailscaleConnected") };
}

export function decodeNotificationPreference(value: unknown): NotificationPreference {
  const preference = decodeRecord(value, "notification preference");
  return {
    desktopNotifications: requiredBoolean(preference, "desktopNotifications"),
    messagePreview: requiredBoolean(preference, "messagePreview"),
  };
}

export function decodeNotificationOpenedEvent(value: unknown): NotificationOpenedEvent {
  const opened = decodeRecord(value, "opened notification");
  return {
    serverId: requiredString(opened, "serverId"),
    agentId: requiredString(opened, "agentId"),
    threadId: nullableString(opened, "threadId"),
    ...(opened.channelId === undefined ? {} : { channelId: requiredString(opened, "channelId") }),
  };
}

export function decodeWorkflowNotificationOpenedEvent(value: unknown): WorkflowNotificationOpenedEvent {
  const opened = decodeRecord(value, "opened workflow notification");
  return { serverId: requiredString(opened, "serverId"), workflowId: requiredString(opened, "workflowId") };
}

const VOICE_MODEL_PHASES: readonly VoiceModelStatus["phase"][] = ["missing", "downloading", "ready", "error"];

export function decodeVoiceModelStatus(value: unknown): VoiceModelStatus {
  const status = decodeRecord(value, "voice model status");
  const { modelId, phase, progress } = status;
  if (!isVoiceModelId(modelId) || !isOneOf(VOICE_MODEL_PHASES, phase) || (progress !== null && !isNumber(progress))) {
    throw new Error("Invalid voice model status.");
  }
  return { modelId, phase, progress, message: nullableString(status, "message") };
}

export function decodeVoiceModelStatuses(value: unknown): VoiceModelStatus[] {
  return decodeList(value, "voice model status list", decodeVoiceModelStatus);
}

export function decodeVoiceSettings(value: unknown): VoiceSettings {
  const { modelId, language, preferredLanguages } = decodeRecord(value, "voice settings");
  if (!isVoiceModelId(modelId) || !isVoiceLanguage(language)) throw new Error("Invalid voice settings.");
  if (preferredLanguages !== undefined && preferredLanguages !== null && !isPreferredVoiceLanguages(preferredLanguages))
    throw new Error("Invalid voice settings.");
  return { modelId, language };
}

export function decodeVoiceSettingsState(value: unknown): VoiceSettingsState {
  return { ...decodeVoiceSettings(value), saved: requiredBoolean(decodeRecord(value, "voice settings"), "saved") };
}

export function decodeVoiceTranscriptionResult(value: unknown): VoiceTranscriptionResult {
  return { text: requiredString(decodeRecord(value, "voice transcription"), "text") };
}

export function decodeVoiceStream(value: unknown): VoiceStream {
  return { streamId: requiredString(decodeRecord(value, "voice stream"), "streamId") };
}

export function decodeVoiceStreamTranscript(value: unknown): VoiceStreamTranscript {
  const transcript = decodeRecord(value, "voice stream transcript");
  return { streamId: requiredString(transcript, "streamId"), text: requiredString(transcript, "text") };
}

export function decodeSpeechModelStatus(value: unknown): SpeechModelStatus {
  const status = decodeRecord(value, "speech model status");
  const { modelId, phase, progress } = status;
  if (!isSpeechModelId(modelId) || !isOneOf(VOICE_MODEL_PHASES, phase) || (progress !== null && !isNumber(progress))) {
    throw new Error("Invalid speech model status.");
  }
  return { modelId, phase, progress, message: nullableString(status, "message") };
}

export function decodeSpeechSettings(value: unknown): SpeechSettings {
  const settings = decodeRecord(value, "speech settings");
  const { modelId, voice, elevenLabsVoice, xaiVoice, speed, codexLiveVoice, turnPauseMs } = settings;
  if (
    !isSpeechModelId(modelId) ||
    !isSpeechVoice(voice) ||
    !isElevenLabsSpeechVoice(elevenLabsVoice) ||
    !isXaiSpeechVoice(xaiVoice) ||
    !isSpeechSpeed(speed) ||
    !(codexLiveVoice === null || isCodexLiveVoice(codexLiveVoice)) ||
    !isVoiceTurnPause(turnPauseMs)
  )
    throw new Error("Invalid speech settings.");
  return {
    readReplies: requiredBoolean(settings, "readReplies"),
    modelId,
    voice,
    elevenLabsVoice,
    xaiVoice,
    speed,
    codexLive: requiredBoolean(settings, "codexLive"),
    codexLiveVoice,
    geminiLive: requiredBoolean(settings, "geminiLive"),
    turnPauseMs,
  };
}

export function decodeVoiceLiveSession(value: unknown): VoiceLiveSession {
  const session = decodeRecord(value, "live voice session");
  return { sessionId: requiredString(session, "sessionId"), sdp: requiredString(session, "sdp") };
}

export function decodeGeminiLiveStatus(value: unknown): GeminiLiveStatus {
  const status = decodeRecord(value, "Gemini live voice status");
  return { available: requiredBoolean(status, "available") };
}

export function decodeGeminiLiveSession(value: unknown): GeminiLiveSession {
  const session = decodeRecord(value, "Gemini live voice session");
  return {
    sessionId: requiredString(session, "sessionId"),
    token: requiredString(session, "token"),
    setup: requiredString(session, "setup"),
  };
}

export function decodeGeminiLiveEvent(value: unknown): GeminiLiveEvent {
  const event = decodeRecord(value, "Gemini live voice event");
  const sessionId = requiredString(event, "sessionId");
  if (event.type === "ended") return { type: "ended", sessionId, error: nullableString(event, "error") };
  if (event.type !== "answer") throw new Error("Invalid Gemini live voice event.");
  return {
    type: "answer",
    sessionId,
    callId: requiredString(event, "callId"),
    success: requiredBoolean(event, "success"),
    text: requiredString(event, "text"),
  };
}

export function decodeVoiceLiveEvent(value: unknown): VoiceLiveEvent {
  const event = decodeRecord(value, "live voice event");
  const sessionId = requiredString(event, "sessionId");
  if (event.type === "ended") return { type: "ended", sessionId, error: nullableString(event, "error") };
  const { role } = event;
  if (event.type !== "transcript" || (role !== "user" && role !== "assistant"))
    throw new Error("Invalid live voice event.");
  return {
    type: "transcript",
    sessionId,
    role,
    text: requiredString(event, "text"),
    final: requiredBoolean(event, "final"),
  };
}

export function decodeSpeechAudio(value: unknown): SpeechAudio {
  const audio = decodeRecord(value, "speech audio");
  const { pcm, sampleRate } = audio;
  if (!(pcm instanceof Uint8Array) || pcm.byteLength % 2 !== 0 || !isNumber(sampleRate) || sampleRate <= 0) {
    throw new Error("Invalid speech audio.");
  }
  return { pcm, sampleRate };
}

export function decodeVoiceServerSettings(value: unknown): VoiceServerSettings | null {
  if (value === null) return null;
  if (!isVoiceServerSettings(value)) throw new Error("Invalid voice server settings.");
  const { address, hasApiKey, routes } = value;
  const { dictation, speech, transcriptionModel, speechModel, voice } = routes;
  return { address, hasApiKey, routes: { dictation, speech, transcriptionModel, speechModel, voice } };
}

export function decodeVoiceServerProbe(value: unknown): VoiceServerProbe {
  if (!isVoiceServerProbe(value)) throw new Error("Invalid voice server test result.");
  if (!value.ok) return { ok: false, field: value.field, message: value.message };
  const { transcription, speech, voices } = value.models;
  return { ok: true, models: { transcription: [...transcription], speech: [...speech], voices: [...voices] } };
}

export function decodeExportResult(value: unknown): ExportResult {
  return { saved: requiredBoolean(decodeRecord(value, "export result"), "saved") };
}

export function decodePendingListing(value: unknown): string | null {
  return typeof value === "string" && isPluginSlug(value) ? value : null;
}

export function decodePendingAgentTemplate(value: unknown): string | null {
  return typeof value === "string" && isAgentTemplateId(value) ? value : null;
}

export function decodePendingMarketplaceListing(value: unknown): MarketplaceListingLink | null {
  if (!isDynamicRecord(value) || !isString(value.id)) return null;
  if (value.kind === "agent" && isMarketplaceAgentId(value.id)) return { kind: "agent", id: value.id };
  if (value.kind === "skill" && isMarketplaceSkillSlug(value.id)) return { kind: "skill", id: value.id };
  return null;
}

export function decodeAgentImportSkill(value: unknown): string {
  if (!isString(value) || !value) throw new Error("Invalid export skill response.");
  return value;
}

export const decodeVoid = emptyDecoder("IPC returned unexpected data.");

export function decodeHostedSite(value: unknown): HostedSiteSummary {
  const site = parseHostedSiteSummary(value);
  if (!site) throw new Error("Invalid hosted site response.");
  return site;
}

export function decodeHostedSiteList(value: unknown): HostedSiteList {
  const list = parseHostedSiteList(value);
  if (!list) throw new Error("Invalid hosted site list response.");
  return list;
}

export function decodeGitHubConnectorStatus(value: unknown): GitHubConnectorStatus {
  const status = parseGitHubConnectorStatus(value);
  if (!status) throw new Error("Invalid GitHub connector response.");
  return status;
}

export function decodeGitHubConnectorRepositories(value: unknown): GitHubConnectorRepositories {
  const repositories = parseGitHubConnectorRepositories(value);
  if (!repositories) throw new Error("Invalid GitHub repository list response.");
  return repositories;
}

export function decodeLinkAccountStatus(value: unknown): LinkAccountStatus {
  const status = parseLinkAccountStatus(value);
  if (!status) throw new Error("Invalid Link account response.");
  return status;
}

export function decodeNearWalletStatus(value: unknown): NearWalletStatus {
  const status = parseNearWalletStatus(value);
  if (!status) throw new Error("Invalid NEAR wallet response.");
  return status;
}

export function decodeNearDepositAddress(value: unknown): NearDepositAddress {
  const address = parseNearDepositAddress(value);
  if (!address) throw new Error("Invalid NEAR deposit address response.");
  return address;
}

export function decodeOnePasswordConnectorStatus(value: unknown): OnePasswordConnectorStatus {
  const status = parseOnePasswordConnectorStatus(value);
  if (!status) throw new Error("Invalid 1Password connector response.");
  return status;
}

export function decodeBillingState(value: unknown): BillingState {
  const state = parseBillingState(value);
  if (!state) throw new Error("Invalid billing state response.");
  return state;
}

export function decodeBillingPlanChangePreview(value: unknown): BillingPlanChangePreview {
  const preview = parseBillingPlanChangePreview(value);
  if (!preview) throw new Error("Invalid plan change response.");
  return preview;
}

export function decodeBillingDetails(value: unknown): BillingDetails {
  const details = parseBillingDetails(value);
  if (!details) throw new Error("Invalid billing details response.");
  return details;
}

export function decodeAccountDeletionStatus(value: unknown): AccountDeletionStatus {
  const status = parseAccountDeletionStatus(value);
  if (!status) throw new Error("Invalid account deletion response.");
  return status;
}

export function decodeReferralState(value: unknown): ReferralState {
  const state = parseReferralState(value);
  if (!state) throw new Error("Invalid referral state response.");
  return state;
}

export function decodeCreditsState(value: unknown): CreditsState {
  const state = parseCreditsState(value);
  if (!state) throw new Error("Invalid credits state response.");
  return state;
}

export function decodeCreditRedeemResult(value: unknown): CreditRedeemResult {
  const result = parseCreditRedeemResult(value);
  if (!result) throw new Error("Invalid credit redeem response.");
  return result;
}

export function decodeCreditActivity(value: unknown): CreditActivity {
  const activity = parseCreditActivity(value);
  if (!activity) throw new Error("Invalid credit activity response.");
  return activity;
}

export function decodeCreditMediaCatalog(value: unknown): CreditMediaCatalog {
  const catalog = parseCreditMediaCatalog(value);
  if (!catalog) throw new Error("Invalid credit media catalog response.");
  return catalog;
}

export function decodeLicenseState(value: unknown): LicenseState {
  const state = parseLicenseState(value);
  if (!state) throw new Error("Invalid license state response.");
  return state;
}

export function decodeHostedServer(value: unknown): HostedServerSummary {
  const server = parseHostedServerSummary(value);
  if (!server) throw new Error("Invalid hosted server response.");
  return server;
}

export function decodeCustomServerCheckoutResult(value: unknown): CustomServerCheckoutResult {
  const result = parseCustomServerCheckoutResult(value);
  if (!result) throw new Error("Invalid custom server checkout response.");
  return result;
}

export function decodeServerClaim(value: unknown): ServerClaim {
  const claim = parseServerClaim(value);
  if (!claim) throw new Error("Invalid server claim response.");
  return claim;
}

export function decodeHostedServerCatalog(value: unknown): HostedServerCatalog {
  const catalog = parseHostedServerCatalog(value);
  if (!catalog) throw new Error("Invalid hosted server plans response.");
  return catalog;
}

export function decodeHostedServerList(value: unknown): HostedServerList {
  const list = parseHostedServerList(value);
  if (!list) throw new Error("Invalid hosted server list response.");
  return list;
}

export function decodeCustomProviders(value: unknown): CustomProviderSummary[] {
  if (!Array.isArray(value) || !value.every(isCustomProviderSummary)) {
    throw new Error("Invalid custom provider list response.");
  }
  return value;
}

export function decodeCustomProviderResult(value: unknown): CustomProviderResult {
  if (!isCustomProviderResult(value)) throw new Error("Invalid custom provider response.");
  return value;
}

export function decodeDetectedModelServers(value: unknown): DetectedModelServer[] {
  if (!Array.isArray(value) || !value.every(isDetectedModelServer)) {
    throw new Error("Invalid model server list response.");
  }
  return value;
}

export function decodeDetectedAcpAgents(value: unknown): DetectedAcpAgent[] {
  if (!Array.isArray(value) || !value.every(isDetectedAcpAgent)) {
    throw new Error("Invalid agent list response.");
  }
  return value;
}

export function decodeCustomAgents(value: unknown): CustomAgentSummary[] {
  if (!Array.isArray(value) || !value.every(isCustomAgentSummary)) {
    throw new Error("Invalid custom agent list response.");
  }
  return value;
}

export function decodeCustomAgentResult(value: unknown): CustomAgentResult {
  if (!isCustomAgentResult(value)) throw new Error("Invalid custom agent response.");
  return value;
}

export function decodeCustomAgentUsage(value: unknown): CustomAgentUsage[] {
  if (!Array.isArray(value) || value.length > CUSTOM_AGENT_LIMITS.agents || !value.every(isCustomAgentUsage)) {
    throw new Error("Invalid custom agent usage response.");
  }
  return value;
}

export function decodeCustomAgentCheckResult(value: unknown): CustomAgentCheckResult {
  if (!isCustomAgentCheckResult(value)) throw new Error("Invalid agent check response.");
  return value;
}

export function decodeDiscoverModelsResult(value: unknown): DiscoverModelsResult {
  if (!isDiscoverModelsResult(value)) throw new Error("Invalid model list response.");
  return value;
}

export function decodeProviderDetectionSettings(value: unknown): ProviderDetectionSettings {
  if (!isProviderDetectionSettings(value)) throw new Error("Invalid detection settings response.");
  return value;
}

export function decodeNullablePath(value: unknown): string | null {
  if (value !== null && !isString(value)) throw new Error("Invalid directory response.");
  return value;
}

export function decodeRemoteDesktopSetupFromMain(value: unknown): RemoteDesktopSetupStatus {
  if (!isRemoteDesktopSetupStatus(value)) throw new Error("Invalid remote desktop setup response.");
  return { ...value };
}
export function decodeRemoteDesktopTestFromMain(value: unknown): RemoteDesktopTestStatus {
  if (!isRemoteDesktopTestStatus(value)) throw new Error("Invalid remote desktop test response.");
  return { ...value };
}

export function decodeBitwardenConnectorStatus(value: unknown): BitwardenConnectorStatus {
  if (
    !value ||
    typeof value !== "object" ||
    !("connected" in value) ||
    !isBoolean(value.connected) ||
    !("connecting" in value) ||
    !isBoolean(value.connecting) ||
    !("serverUrl" in value) ||
    !(value.serverUrl === null || isString(value.serverUrl)) ||
    !("error" in value) ||
    !(value.error === null || isString(value.error))
  )
    throw new Error("Invalid Bitwarden connector response.");
  return { connected: value.connected, connecting: value.connecting, serverUrl: value.serverUrl, error: value.error };
}

const CRM_STUDIO_STATES = ["inactive", "starting", "active", "failed"] as const;
const CRM_STUDIO_REASONS = [
  "unreachable",
  "wrong-service",
  "timeout",
  "port-in-use",
  "storage-full",
  "data-unreadable",
  "license-expired",
  "component-missing",
  "unknown",
] as const;

export function decodeCrmStudioStatus(value: unknown): CrmStudioStatus {
  const status = decodeRecord(value, "CRM Studio status");
  const { state, reason, services } = status;
  if (!isOneOf(CRM_STUDIO_STATES, state)) throw new Error("Invalid CRM Studio state.");
  if (reason !== null && !isOneOf(CRM_STUDIO_REASONS, reason)) throw new Error("Invalid CRM Studio reason.");
  if (state === "active" && reason !== null) throw new Error("Invalid CRM Studio reason for an active state.");
  if (services === undefined) return { state, reason };
  if (!Array.isArray(services) || services.length > 16) throw new Error("Invalid CRM Studio services.");
  const decoded: CrmStudioServiceStatus[] = services.map((entry) => {
    const service = decodeRecord(entry, "CRM Studio service");
    if (!isString(service.id) || service.id.length === 0 || service.id.length > 64) {
      throw new Error("Invalid CRM Studio service id.");
    }
    if (!isOneOf(CRM_STUDIO_STATES, service.state)) throw new Error("Invalid CRM Studio service state.");
    if (service.reason !== null && (!isString(service.reason) || service.reason.length > 64)) {
      throw new Error("Invalid CRM Studio service reason.");
    }
    return { id: service.id, state: service.state, reason: service.reason };
  });
  return { state, reason, services: decoded };
}

const CRM_WHATSAPP_LINK_STATES = ["unlinked", "waiting-scan", "connected", "disconnected", "failed"] as const;
const CRM_WHATSAPP_LINK_REASONS = [
  "gateway-inactive",
  "gateway-unreachable",
  "session-failed",
  "passkey-required",
  "unlink-incomplete",
  "unknown",
] as const;

/**
 * Strict decoder for the WhatsApp link payload. Exactly three fields cross:
 * state, reason, and the QR text while waiting for a scan. Any extra field,
 * a reason outside the failed state, a QR outside waiting-scan, or an
 * oversized QR rejects the whole payload, so no key, token, or path can ride
 * along under a new name.
 */
export function decodeCrmWhatsappLinkStatus(value: unknown): CrmWhatsappLinkStatus {
  const status = decodeRecord(value, "CRM WhatsApp link status");
  const keys = Object.keys(status).sort();
  if (keys.length !== 3 || keys[0] !== "qr" || keys[1] !== "reason" || keys[2] !== "state") {
    throw new Error("Invalid CRM WhatsApp link fields.");
  }
  const { state, reason, qr } = status;
  if (!isOneOf(CRM_WHATSAPP_LINK_STATES, state)) throw new Error("Invalid CRM WhatsApp link state.");
  if (state === "failed") {
    if (!isOneOf(CRM_WHATSAPP_LINK_REASONS, reason)) throw new Error("Invalid CRM WhatsApp link reason.");
  } else if (reason !== null) {
    throw new Error("Invalid CRM WhatsApp link reason for this state.");
  }
  if (state === "waiting-scan") {
    if (qr !== null && (!isString(qr) || qr.length === 0 || qr.length > 4096)) {
      throw new Error("Invalid CRM WhatsApp QR.");
    }
  } else if (qr !== null) {
    throw new Error("Invalid CRM WhatsApp QR for this state.");
  }
  return { state, reason, qr };
}

const CRM_LICENCE_STATES = ["owner", "none", "active", "expired", "invalid"] as const;
const CRM_LICENCE_TIERS = ["basic", "business", "premium"] as const;
const CRM_LICENCE_REASONS = ["format", "forged", "revoked", "unreadable"] as const;
const CRM_LICENCE_REFUSALS = ["format", "forged", "revoked", "expired", "storage"] as const;
const CRM_LICENCE_ACCOUNTS = { basic: 1, business: 5, premium: 10 } as const;

function isIsoInstant(value: unknown): boolean {
  if (!isString(value)) return false;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) && new Date(parsed).toISOString() === value;
}

/**
 * Strict decoder for the licence status payload. Exactly five fields cross.
 * Tier, account limit, and expiry belong to a code that passed its signature
 * check. A reason belongs to the invalid state only. Any extra field or
 * wrong combination rejects the whole payload, so the licence code can never
 * ride along under a new name.
 */
export function decodeCrmLicenceStatus(value: unknown): CrmLicenceStatus {
  const status = decodeRecord(value, "CRM licence status");
  const keys = Object.keys(status).sort();
  if (
    keys.length !== 5 ||
    keys[0] !== "accounts" ||
    keys[1] !== "expiresAt" ||
    keys[2] !== "reason" ||
    keys[3] !== "state" ||
    keys[4] !== "tier"
  ) {
    throw new Error("Invalid CRM licence fields.");
  }
  const { state, tier, accounts, expiresAt, reason } = status;
  if (!isOneOf(CRM_LICENCE_STATES, state)) throw new Error("Invalid CRM licence state.");
  if (state === "active" || state === "expired") {
    if (!isOneOf(CRM_LICENCE_TIERS, tier)) throw new Error("Invalid CRM licence tier.");
    if (accounts !== CRM_LICENCE_ACCOUNTS[tier]) throw new Error("Invalid CRM licence accounts.");
    const expiry = expiresAt === null ? null : isString(expiresAt) && isIsoInstant(expiresAt) ? expiresAt : undefined;
    if (expiry === undefined) throw new Error("Invalid CRM licence expiry.");
    if (state === "expired" && expiry === null) throw new Error("Invalid CRM licence expiry.");
    if (reason !== null) throw new Error("Invalid CRM licence reason for this state.");
    return { state, tier, accounts: CRM_LICENCE_ACCOUNTS[tier], expiresAt: expiry, reason };
  }
  if (tier !== null || accounts !== null || expiresAt !== null) {
    throw new Error("Invalid CRM licence fields for this state.");
  }
  if (state === "invalid") {
    if (!isOneOf(CRM_LICENCE_REASONS, reason)) throw new Error("Invalid CRM licence reason.");
  } else if (reason !== null) {
    throw new Error("Invalid CRM licence reason for this state.");
  }
  return { state, tier, accounts, expiresAt, reason };
}

/** Strict decoder for the licence save result. The typed code never returns. */
export function decodeCrmLicenceSaveResult(value: unknown): CrmLicenceSaveResult {
  const result = decodeRecord(value, "CRM licence save result");
  const keys = Object.keys(result).sort();
  if (keys.length !== 3 || keys[0] !== "refusal" || keys[1] !== "saved" || keys[2] !== "status") {
    throw new Error("Invalid CRM licence save fields.");
  }
  const { saved, refusal } = result;
  if (typeof saved !== "boolean") throw new Error("Invalid CRM licence save flag.");
  if (refusal !== null && !isOneOf(CRM_LICENCE_REFUSALS, refusal)) {
    throw new Error("Invalid CRM licence save refusal.");
  }
  const status = decodeCrmLicenceStatus(result.status);
  if (saved && (refusal !== null || status.state !== "active")) {
    throw new Error("Invalid CRM licence save result for a saved code.");
  }
  if (!saved && refusal === null && status.state !== "owner") {
    throw new Error("Invalid CRM licence save result for a refused code.");
  }
  return { saved, refusal, status };
}

const CRM_STUDIO_DATA_STATES = ["active", "inactive", "failed"] as const;
const CRM_STUDIO_STAGES = ["cold", "warm", "hot", "tunda", "blokir"] as const;

function exactKeys(value: DynamicRecord, keys: readonly string[], label: string): void {
  const found = Object.keys(value).sort();
  const wanted = [...keys].sort();
  if (found.length !== wanted.length || found.some((key, index) => key !== wanted[index])) {
    throw new Error(`Invalid ${label} fields.`);
  }
}

function boundedText(value: unknown, max: number, label: string): string {
  if (!isString(value) || value.length > max) throw new Error(`Invalid ${label}.`);
  return value;
}

function nullableBoundedText(value: unknown, max: number, label: string): string | null {
  if (value === null) return null;
  return boundedText(value, max, label);
}

function countValue(value: unknown, label: string): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) {
    throw new Error(`Invalid ${label}.`);
  }
  return value;
}

const CRM_MIGRATION_STATES = ["idle", "running", "done", "failed"] as const;
const CRM_MIGRATION_REASONS = [
  "invalid-dump",
  "unsupported-dump",
  "verification-failed",
  "database-unavailable",
  "no-backup",
  "storage-full",
  "file-unreadable",
  "unknown",
] as const;

/**
 * Strict decoder for the data move status. Exactly four fields cross.
 * Counts belong to the done state only. A reason belongs to the failed
 * state only. An extra field rejects the whole payload, so no file path
 * or secret can ride along under a new name.
 */
export function decodeCrmMigrationStatus(value: unknown): CrmMigrationStatus {
  const status = decodeRecord(value, "CRM migration status");
  exactKeys(status, ["state", "hasBackup", "counts", "reason"], "CRM migration status");
  const { state, hasBackup, reason } = status;
  if (!isOneOf(CRM_MIGRATION_STATES, state)) throw new Error("Invalid CRM migration state.");
  if (typeof hasBackup !== "boolean") throw new Error("Invalid CRM migration backup flag.");
  if (state === "done") {
    if (reason !== null) throw new Error("Invalid CRM migration reason for this state.");
    const counts = decodeRecord(status.counts, "CRM migration counts");
    exactKeys(
      counts,
      ["leads", "segments", "leadSegments", "sent", "pilotCoordinates", "held", "tables"],
      "CRM migration counts",
    );
    return {
      state,
      hasBackup,
      counts: {
        leads: countValue(counts.leads, "CRM migration leads"),
        segments: countValue(counts.segments, "CRM migration segments"),
        leadSegments: countValue(counts.leadSegments, "CRM migration lead segments"),
        sent: countValue(counts.sent, "CRM migration sent"),
        pilotCoordinates: countValue(counts.pilotCoordinates, "CRM migration pilot coordinates"),
        held: countValue(counts.held, "CRM migration held"),
        tables: countValue(counts.tables, "CRM migration tables"),
      },
      reason,
    };
  }
  if (status.counts !== null) throw new Error("Invalid CRM migration counts for this state.");
  if (state === "failed") {
    if (!isOneOf(CRM_MIGRATION_REASONS, reason)) throw new Error("Invalid CRM migration reason.");
  } else if (reason !== null) {
    throw new Error("Invalid CRM migration reason for this state.");
  }
  return { state, hasBackup, counts: null, reason };
}

function boundedList<T>(value: unknown, max: number, label: string, decode: (entry: unknown, index: number) => T): T[] {
  if (!Array.isArray(value) || value.length > max) throw new Error(`Invalid ${label}.`);
  return value.map(decode);
}

/**
 * Strict decoders for the Studio surface payloads. Exact fields at every
 * level, bounded text and lists, stage words from the fixed set, and empty
 * lists outside the active state. An extra field rejects the whole payload,
 * so no token, licence code, or data path can ride along under a new name.
 */
export function decodeCrmStudioOverview(value: unknown): CrmStudioOverview {
  const overview = decodeRecord(value, "CRM Studio overview");
  exactKeys(overview, ["state", "funnel", "segments", "campaigns", "drafts"], "CRM Studio overview");
  const { state } = overview;
  if (!isOneOf(CRM_STUDIO_DATA_STATES, state)) throw new Error("Invalid CRM Studio data state.");
  const funnel = decodeRecord(overview.funnel, "CRM Studio funnel");
  exactKeys(funnel, ["cold", "warm", "hot", "tunda", "blokir", "invalid", "total"], "CRM Studio funnel");
  const segments = boundedList(overview.segments, 200, "CRM Studio segments", (entry) => {
    const segment = decodeRecord(entry, "CRM Studio segment");
    exactKeys(segment, ["id", "name", "leadCount"], "CRM Studio segment");
    return {
      id: boundedText(segment.id, 64, "CRM Studio segment id"),
      name: boundedText(segment.name, 300, "CRM Studio segment name"),
      leadCount: countValue(segment.leadCount, "CRM Studio segment lead count"),
    };
  });
  const campaigns = boundedList(overview.campaigns, 200, "CRM Studio campaigns", (entry) => {
    const campaign = decodeRecord(entry, "CRM Studio campaign");
    exactKeys(
      campaign,
      ["id", "name", "channel", "status", "segmentName", "leadCount", "cold", "warm", "hot"],
      "CRM Studio campaign",
    );
    return {
      id: boundedText(campaign.id, 64, "CRM Studio campaign id"),
      name: boundedText(campaign.name, 300, "CRM Studio campaign name"),
      channel: boundedText(campaign.channel, 60, "CRM Studio campaign channel"),
      status: boundedText(campaign.status, 60, "CRM Studio campaign status"),
      segmentName: nullableBoundedText(campaign.segmentName, 300, "CRM Studio campaign segment"),
      leadCount: countValue(campaign.leadCount, "CRM Studio campaign lead count"),
      cold: countValue(campaign.cold, "CRM Studio campaign cold count"),
      warm: countValue(campaign.warm, "CRM Studio campaign warm count"),
      hot: countValue(campaign.hot, "CRM Studio campaign hot count"),
    };
  });
  const drafts = boundedList(overview.drafts, 100, "CRM Studio drafts", (entry) => {
    const draft = decodeRecord(entry, "CRM Studio draft");
    exactKeys(
      draft,
      [
        "id",
        "leadId",
        "leadName",
        "held",
        "stage",
        "campaignName",
        "channel",
        "body",
        "createdAt",
        "queued",
        "queueNote",
      ],
      "CRM Studio draft",
    );
    const draftStage = draft.stage === null ? null : isOneOf(CRM_STUDIO_STAGES, draft.stage) ? draft.stage : undefined;
    if (draftStage === undefined) throw new Error("Invalid CRM Studio draft stage.");
    if (typeof draft.held !== "boolean") throw new Error("Invalid CRM Studio draft held flag.");
    if (typeof draft.queued !== "boolean") throw new Error("Invalid CRM Studio draft queued flag.");
    return {
      id: boundedText(draft.id, 64, "CRM Studio draft id"),
      leadId: boundedText(draft.leadId, 64, "CRM Studio draft lead"),
      leadName: boundedText(draft.leadName, 300, "CRM Studio draft lead name"),
      held: draft.held,
      stage: draftStage,
      campaignName: nullableBoundedText(draft.campaignName, 300, "CRM Studio draft campaign"),
      channel: boundedText(draft.channel, 60, "CRM Studio draft channel"),
      body: boundedText(draft.body, 4000, "CRM Studio draft body"),
      createdAt: boundedText(draft.createdAt, 64, "CRM Studio draft time"),
      queued: draft.queued,
      queueNote: nullableBoundedText(draft.queueNote, 300, "CRM Studio draft queue note"),
    };
  });
  const decodedFunnel = {
    cold: countValue(funnel.cold, "CRM Studio funnel cold"),
    warm: countValue(funnel.warm, "CRM Studio funnel warm"),
    hot: countValue(funnel.hot, "CRM Studio funnel hot"),
    tunda: countValue(funnel.tunda, "CRM Studio funnel tunda"),
    blokir: countValue(funnel.blokir, "CRM Studio funnel blokir"),
    invalid: countValue(funnel.invalid, "CRM Studio funnel invalid"),
    total: countValue(funnel.total, "CRM Studio funnel total"),
  };
  if (state !== "active" && (segments.length > 0 || campaigns.length > 0 || drafts.length > 0)) {
    throw new Error("Invalid CRM Studio overview for this state.");
  }
  return { state, funnel: decodedFunnel, segments, campaigns, drafts };
}

function decodeCrmStudioLeadRow(value: unknown): CrmStudioLeadRow {
  const lead = decodeRecord(value, "CRM Studio lead");
  exactKeys(
    lead,
    [
      "id",
      "name",
      "phone",
      "otherPhone",
      "email",
      "website",
      "social",
      "address",
      "city",
      "category",
      "score",
      "source",
      "stage",
      "campaignId",
      "campaignName",
      "validPhone",
      "held",
    ],
    "CRM Studio lead",
  );
  const stage = lead.stage === null ? null : isOneOf(CRM_STUDIO_STAGES, lead.stage) ? lead.stage : undefined;
  if (stage === undefined) throw new Error("Invalid CRM Studio lead stage.");
  if (typeof lead.validPhone !== "boolean") throw new Error("Invalid CRM Studio lead phone validity.");
  if (typeof lead.held !== "boolean") throw new Error("Invalid CRM Studio lead held flag.");
  return {
    id: boundedText(lead.id, 64, "CRM Studio lead id"),
    name: boundedText(lead.name, 300, "CRM Studio lead name"),
    phone: nullableBoundedText(lead.phone, 40, "CRM Studio lead phone"),
    otherPhone: nullableBoundedText(lead.otherPhone, 40, "CRM Studio lead other phone"),
    email: nullableBoundedText(lead.email, 320, "CRM Studio lead email"),
    website: nullableBoundedText(lead.website, 500, "CRM Studio lead website"),
    social: nullableBoundedText(lead.social, 500, "CRM Studio lead social"),
    address: nullableBoundedText(lead.address, 500, "CRM Studio lead address"),
    city: nullableBoundedText(lead.city, 200, "CRM Studio lead city"),
    category: nullableBoundedText(lead.category, 200, "CRM Studio lead category"),
    score: countValue(lead.score, "CRM Studio lead score"),
    source: boundedText(lead.source, 100, "CRM Studio lead source"),
    stage,
    campaignId: nullableBoundedText(lead.campaignId, 64, "CRM Studio lead campaign"),
    campaignName: nullableBoundedText(lead.campaignName, 300, "CRM Studio lead campaign name"),
    validPhone: lead.validPhone,
    held: lead.held,
  };
}

export function decodeCrmStudioLeads(value: unknown): CrmStudioLeads {
  const result = decodeRecord(value, "CRM Studio leads");
  exactKeys(result, ["state", "total", "leads"], "CRM Studio leads");
  const { state } = result;
  if (!isOneOf(CRM_STUDIO_DATA_STATES, state)) throw new Error("Invalid CRM Studio data state.");
  const leads = boundedList(result.leads, 500, "CRM Studio leads list", decodeCrmStudioLeadRow);
  const total = countValue(result.total, "CRM Studio leads total");
  if (state !== "active" && (leads.length > 0 || total !== 0)) {
    throw new Error("Invalid CRM Studio leads for this state.");
  }
  if (total < leads.length) throw new Error("Invalid CRM Studio leads total.");
  return { state, total, leads };
}

export function decodeCrmStudioLeadDetail(value: unknown): CrmStudioLeadDetail {
  const result = decodeRecord(value, "CRM Studio lead detail");
  exactKeys(result, ["state", "lead"], "CRM Studio lead detail");
  const { state } = result;
  if (!isOneOf(CRM_STUDIO_DATA_STATES, state)) throw new Error("Invalid CRM Studio data state.");
  if (result.lead === null) return { state, lead: null };
  if (state !== "active") throw new Error("Invalid CRM Studio lead detail for this state.");
  const lead = decodeRecord(result.lead, "CRM Studio lead detail lead");
  exactKeys(
    lead,
    [
      "id",
      "name",
      "phone",
      "otherPhone",
      "email",
      "website",
      "social",
      "address",
      "city",
      "category",
      "score",
      "source",
      "stage",
      "campaignId",
      "campaignName",
      "validPhone",
      "held",
      "reason",
      "cta",
      "conversationStep",
      "segments",
      "segmentIds",
      "messages",
      "updatedAt",
    ],
    "CRM Studio lead detail lead",
  );
  const { reason, cta, conversationStep, segments, segmentIds, messages, updatedAt, ...row } = lead;
  return {
    state,
    lead: {
      ...decodeCrmStudioLeadRow(row),
      reason: nullableBoundedText(reason, 1000, "CRM Studio lead reason"),
      cta: nullableBoundedText(cta, 500, "CRM Studio lead cta"),
      conversationStep: countValue(conversationStep, "CRM Studio lead conversation step"),
      segments: boundedList(segments, 50, "CRM Studio lead segments", (entry) =>
        boundedText(entry, 300, "CRM Studio lead segment name"),
      ),
      segmentIds: boundedList(segmentIds, 50, "CRM Studio lead segment ids", (entry) =>
        boundedText(entry, 64, "CRM Studio lead segment id"),
      ),
      messages: boundedList(messages, 20, "CRM Studio lead messages", (entry) => {
        const message = decodeRecord(entry, "CRM Studio lead message");
        exactKeys(message, ["id", "direction", "channel", "status", "body", "at"], "CRM Studio lead message");
        return {
          id: boundedText(message.id, 64, "CRM Studio lead message id"),
          direction: boundedText(message.direction, 20, "CRM Studio lead message direction"),
          channel: boundedText(message.channel, 60, "CRM Studio lead message channel"),
          status: boundedText(message.status, 60, "CRM Studio lead message status"),
          body: boundedText(message.body, 4000, "CRM Studio lead message body"),
          at: boundedText(message.at, 64, "CRM Studio lead message time"),
        };
      }),
      updatedAt: nullableBoundedText(updatedAt, 64, "CRM Studio lead updated time"),
    },
  };
}

const CRM_STUDIO_ACTION_REASONS = [
  "inactive",
  "invalid-input",
  "lead-not-found",
  "segment-not-found",
  "draft-not-found",
  "reason-required",
  "lead-held",
  "lead-blocked",
  "lead-optout",
  "kill-switch",
  "rule-changed",
  "draft-not-pending",
  "already-in-segment",
  "not-in-segment",
  "unknown",
] as const;

/**
 * Strict decoder for one Studio action result. Exactly two fields cross.
 * A reason belongs to a refused action only.
 */
export function decodeCrmStudioActionResult(value: unknown): CrmStudioActionResult {
  const result = decodeRecord(value, "CRM Studio action result");
  exactKeys(result, ["done", "reason"], "CRM Studio action result");
  const { done, reason } = result;
  if (typeof done !== "boolean") throw new Error("Invalid CRM Studio action flag.");
  if (done) {
    if (reason !== null) throw new Error("Invalid CRM Studio action reason for a done action.");
    return { done, reason };
  }
  if (!isOneOf(CRM_STUDIO_ACTION_REASONS, reason)) throw new Error("Invalid CRM Studio action reason.");
  return { done, reason };
}

const CRM_MCP_PLUGINS = [
  { id: "crm-scrape", toolCount: 23 },
  { id: "crm-segment", toolCount: 3 },
  { id: "crm-followup", toolCount: 3 },
  { id: "crm-channels", toolCount: 4 },
  { id: "crm-memory", toolCount: 2 },
  { id: "crm-dashboard", toolCount: 4 },
] as const;
const CRM_MCP_PLUGIN_STATES = ["inactive", "starting", "active", "failed"] as const;
const CRM_MCP_PLUGIN_REASONS = [
  "component-missing",
  "gateway-disconnected",
  "health-mismatch",
  "license-expired",
  "unknown",
] as const;

/**
 * Strict decoder for the six MCP plugins. Exactly the six known plugins in
 * order, each with its fixed tool count. A reason belongs to the failed
 * state only. The total counts active plugins only, so it is 39 only when
 * every plugin is active. No token, path, or loopback address can ride
 * along under a new name.
 */
export function decodeCrmMcpPluginsStatus(value: unknown): CrmMcpPluginsStatus {
  const status = decodeRecord(value, "CRM MCP plugins status");
  exactKeys(status, ["plugins", "totalTools"], "CRM MCP plugins status");
  const plugins = boundedList(status.plugins, 6, "CRM MCP plugins", (entry, index) => {
    const plugin = decodeRecord(entry, "CRM MCP plugin");
    exactKeys(plugin, ["id", "state", "reason", "toolCount"], "CRM MCP plugin");
    const expected = CRM_MCP_PLUGINS[index];
    if (!expected || plugin.id !== expected.id) throw new Error("Invalid CRM MCP plugin id.");
    if (!isOneOf(CRM_MCP_PLUGIN_STATES, plugin.state)) throw new Error("Invalid CRM MCP plugin state.");
    if (plugin.toolCount !== expected.toolCount) throw new Error("Invalid CRM MCP plugin tool count.");
    if (plugin.state === "failed") {
      if (!isOneOf(CRM_MCP_PLUGIN_REASONS, plugin.reason)) throw new Error("Invalid CRM MCP plugin reason.");
    } else if (plugin.reason !== null) {
      throw new Error("Invalid CRM MCP plugin reason for this state.");
    }
    return { id: expected.id, state: plugin.state, reason: plugin.reason, toolCount: expected.toolCount };
  });
  if (plugins.length !== CRM_MCP_PLUGINS.length) throw new Error("Invalid CRM MCP plugins.");
  const totalTools = countValue(status.totalTools, "CRM MCP total tools");
  const activeTools = plugins
    .filter((plugin) => plugin.state === "active")
    .reduce((sum, plugin) => sum + plugin.toolCount, 0);
  if (totalTools !== activeTools) throw new Error("Invalid CRM MCP total tools.");
  return { plugins, totalTools };
}

const CRM_JOB_KINDS = [
  "segment",
  "score-tag",
  "draft-followup",
  "campaign-run",
  "campaign-batch",
  "tunda-sweep",
  "import-csv",
  "scrape-contract",
  "whatsapp-dispatch",
  "scrape",
  "enrichment",
  "posting",
] as const;
const CRM_JOB_STATES = ["antre", "berjalan", "jeda", "selesai", "gagal", "dibatalkan"] as const;
const CRM_JOB_REASONS = [
  "scrape_awaiting_verdict",
  "scrape_reset",
  "enrichment_awaiting_verdict",
  "scrape_consent_required",
  "scrape_force_required",
  "scrape_robots_disallowed",
  "scrape_not_html",
  "scrape_host_cooldown",
  "scrape_rate_limited",
  "scrape_blocked",
  "scrape_no_target",
  "scrape_http_error",
  "scrape_fetch_failed",
  "scrape_linkedin_manual_only",
  "scrape_response_too_large",
  "enrichment_no_website",
  "enrichment_not_implemented",
  "dispatch_refused_empty_allowlist",
  "dispatch_via_main_only",
  "lead_held",
  "lead_blocked",
  "lead_not_found",
  "campaign_not_found",
  "campaign_has_no_segment",
  "batch_awaiting_approval",
  "batch_kill_switch",
  "batch_quiet_hours",
  "batch_waiting_previous",
  "batch_previous_failed",
  "batch_global_kill_switch",
  "lead_optout",
  "use_campaign_batch",
  "posting_not_connected",
  "posting_kill_switch",
  "posting_cap_reached",
  "posting_retry",
  "posting_outside_window",
  "posting_missed",
  "posting_failed",
  "invalid_input",
  "invalid_csv",
  "too_many",
  "unknown_source",
  "unknown_job",
  "job_timeout",
  "job_claim_lost",
  "worker_interrupted",
  "gateway_unavailable",
  "internal_error",
  "unknown",
] as const;
const CRM_SCRAPE_ROUTES = ["official_api", "apify", "direct"] as const;
const CRM_SCRAPE_ROUTE_REASONS = [
  "official_api_not_available",
  "official_api_not_connected",
  "official_api_connected",
  "official_api_not_applicable",
  "official_api_no_target",
  "official_api_unauthorized",
  "official_api_forbidden",
  "official_api_rate_limited",
  "official_api_timeout",
  "official_api_network",
  "official_api_http_error",
  "official_api_bad_response",
  "apify_not_connected",
  "apify_connected",
  "apify_not_applicable",
  "apify_actor_not_configured",
  "apify_unauthorized",
  "apify_forbidden",
  "apify_rate_limited",
  "apify_timeout",
  "apify_network",
  "apify_http_error",
  "apify_bad_response",
  "apify_run_failed",
] as const;

function decodeCrmJobScrapeResult(value: unknown) {
  if (value === null) return null;
  const result = decodeRecord(value, "CRM job scrape result");
  exactKeys(
    result,
    ["route", "fallbacks", "intervalMode", "intervalMs", "intervalsUsed", "found", "inserted", "duplicates", "failed"],
    "CRM job scrape result",
  );
  if (!isOneOf(CRM_SCRAPE_ROUTES, result.route)) throw new Error("Invalid CRM job scrape route.");
  const fallbacks = boundedList(result.fallbacks, 2, "CRM job scrape fallbacks", (entry) => {
    const row = decodeRecord(entry, "CRM job scrape fallback");
    exactKeys(row, ["route", "reason"], "CRM job scrape fallback");
    if (!isOneOf(CRM_SCRAPE_ROUTES, row.route)) throw new Error("Invalid CRM job scrape fallback route.");
    if (!isOneOf(CRM_SCRAPE_ROUTE_REASONS, row.reason)) throw new Error("Invalid CRM job scrape fallback reason.");
    if (row.route === result.route) throw new Error("Invalid CRM job scrape fallback self.");
    return { route: row.route, reason: row.reason };
  });
  if (result.intervalMode !== null && !isOneOf(["manual", "random"] as const, result.intervalMode)) {
    throw new Error("Invalid CRM job scrape interval mode.");
  }
  const intervalMs = result.intervalMs === null ? null : countValue(result.intervalMs, "CRM job scrape interval");
  if (intervalMs !== null && (intervalMs < 2000 || intervalMs > 60000)) {
    throw new Error("Invalid CRM job scrape interval range.");
  }
  const intervalsUsed = boundedList(result.intervalsUsed, 20, "CRM job scrape intervals", (entry) => {
    const used = countValue(entry, "CRM job scrape interval used");
    if (used > 60000) throw new Error("Invalid CRM job scrape interval used range.");
    return used;
  });
  const bounded = (entry: unknown, label: string) => {
    const n = countValue(entry, label);
    if (n > 100000) throw new Error(`Invalid ${label}.`);
    return n;
  };
  return {
    route: result.route,
    fallbacks,
    intervalMode: result.intervalMode,
    intervalMs,
    intervalsUsed,
    found: bounded(result.found, "CRM job scrape found"),
    inserted: bounded(result.inserted, "CRM job scrape inserted"),
    duplicates: bounded(result.duplicates, "CRM job scrape duplicates"),
    failed: bounded(result.failed, "CRM job scrape failed"),
  };
}

const CRM_JOB_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CRM_SCRAPE_SOURCES = [
  "maps",
  "wa_group",
  "fb_group",
  "tg_group",
  "telegram",
  "instagram",
  "threads",
  "tiktok",
  "facebook",
] as const;

function jobIso(value: unknown, label: string): string {
  if (typeof value !== "string" || value.length > 40) throw new Error(`Invalid ${label}.`);
  const date = new Date(value);
  if (Number.isNaN(date.getTime()) || date.toISOString() !== value) throw new Error(`Invalid ${label}.`);
  return value;
}

/**
 * Strict decoder for the job queue. Exact fields at every level, at most 20
 * jobs, known kinds, states, and reason codes only. The counts must add up
 * to the total. Outside the active state the list is empty and counts are
 * zero, so stale jobs never read as live. No payload, token, path, or
 * loopback address can ride along under a new name.
 */
export function decodeCrmJobsStatus(value: unknown): CrmJobsStatus {
  const status = decodeRecord(value, "CRM jobs status");
  exactKeys(status, ["state", "jobs", "counts", "runner"], "CRM jobs status");
  if (!isOneOf(["active", "inactive", "failed"] as const, status.state)) {
    throw new Error("Invalid CRM jobs state.");
  }
  const countsRecord = decodeRecord(status.counts, "CRM job counts");
  exactKeys(countsRecord, [...CRM_JOB_STATES, "total"], "CRM job counts");
  const counts = {
    antre: countValue(countsRecord.antre, "CRM job count"),
    berjalan: countValue(countsRecord.berjalan, "CRM job count"),
    jeda: countValue(countsRecord.jeda, "CRM job count"),
    selesai: countValue(countsRecord.selesai, "CRM job count"),
    gagal: countValue(countsRecord.gagal, "CRM job count"),
    dibatalkan: countValue(countsRecord.dibatalkan, "CRM job count"),
    total: countValue(countsRecord.total, "CRM job count"),
  };
  const sum = CRM_JOB_STATES.reduce((total, state) => total + counts[state], 0);
  if (sum !== counts.total) throw new Error("Invalid CRM job counts total.");
  const jobs = boundedList(status.jobs, 20, "CRM jobs", (entry) => {
    const job = decodeRecord(entry, "CRM job");
    exactKeys(
      job,
      ["id", "kind", "source", "group", "state", "reason", "attempts", "createdAt", "finishedAt", "result"],
      "CRM job",
    );
    if (typeof job.id !== "string" || !CRM_JOB_ID.test(job.id)) throw new Error("Invalid CRM job id.");
    if (!isOneOf(CRM_JOB_KINDS, job.kind)) throw new Error("Invalid CRM job kind.");
    if (!isOneOf(CRM_JOB_STATES, job.state)) throw new Error("Invalid CRM job state.");
    if (job.reason !== null && !isOneOf(CRM_JOB_REASONS, job.reason)) {
      throw new Error("Invalid CRM job reason.");
    }
    if (job.source !== null && !isOneOf(CRM_SCRAPE_SOURCES, job.source)) {
      throw new Error("Invalid CRM job source.");
    }
    if (job.group !== null && (typeof job.group !== "string" || job.group.length === 0 || job.group.length > 120)) {
      throw new Error("Invalid CRM job group.");
    }
    if (job.kind !== "scrape" && (job.source !== null || job.group !== null)) {
      throw new Error("Invalid CRM job target.");
    }
    const attempts = countValue(job.attempts, "CRM job attempts");
    if (attempts > 100) throw new Error("Invalid CRM job attempts.");
    return {
      id: job.id,
      kind: job.kind,
      source: job.source,
      group: job.group,
      state: job.state,
      reason: job.reason,
      attempts,
      createdAt: jobIso(job.createdAt, "CRM job created time"),
      finishedAt: job.finishedAt === null ? null : jobIso(job.finishedAt, "CRM job finished time"),
      result: decodeCrmJobScrapeResult(job.result),
    };
  });
  if (status.state !== "active" && (jobs.length !== 0 || counts.total !== 0)) {
    throw new Error("Invalid CRM jobs outside the active state.");
  }
  const runnerRecord = decodeRecord(status.runner, "CRM runner health");
  exactKeys(runnerRecord, ["health", "pollFailures", "backoffMs"], "CRM runner health");
  if (!isOneOf(["ok", "degraded", "down", "unknown"] as const, runnerRecord.health)) {
    throw new Error("Invalid CRM runner health.");
  }
  const runner = {
    health: runnerRecord.health,
    pollFailures: countValue(runnerRecord.pollFailures, "CRM runner poll failures"),
    backoffMs: countValue(runnerRecord.backoffMs, "CRM runner backoff"),
  };
  if (runner.backoffMs > 60000) throw new Error("Invalid CRM runner backoff.");
  return { state: status.state, jobs, counts, runner };
}

/**
 * Strict decoder for one scrape all press. Exact fields, counts only, and
 * the counts must add up. A done press has no reason. A refused press names
 * inactive or unknown and queues nothing.
 */
export function decodeCrmScrapeAllResult(value: unknown): CrmScrapeAllResult {
  const result = decodeRecord(value, "CRM scrape all result");
  exactKeys(result, ["done", "reason", "targets", "queued", "duplicates", "overLimit"], "CRM scrape all result");
  if (typeof result.done !== "boolean") throw new Error("Invalid CRM scrape all done.");
  if (result.reason !== null && !isOneOf(["inactive", "unknown"] as const, result.reason)) {
    throw new Error("Invalid CRM scrape all reason.");
  }
  if (result.done !== (result.reason === null)) throw new Error("Invalid CRM scrape all state.");
  const targets = countValue(result.targets, "CRM scrape all targets");
  const queued = countValue(result.queued, "CRM scrape all queued");
  const duplicates = countValue(result.duplicates, "CRM scrape all duplicates");
  const overLimit = countValue(result.overLimit, "CRM scrape all over limit");
  if (queued > 20) throw new Error("Invalid CRM scrape all cap.");
  if (targets !== queued + duplicates + overLimit) throw new Error("Invalid CRM scrape all counts.");
  if (!result.done && targets !== 0) throw new Error("Invalid CRM scrape all refusal.");
  return { done: result.done, reason: result.reason, targets, queued, duplicates, overLimit };
}

/**
 * Strict decoder for the group scrape state. Exact fields and counts only.
 * Outside the active state every count is zero.
 */
export function decodeCrmScrapeResetStatus(value: unknown): CrmScrapeResetStatus {
  const status = decodeRecord(value, "CRM scrape reset status");
  exactKeys(status, ["state", "queued", "paused", "running", "history"], "CRM scrape reset status");
  if (!isOneOf(["active", "inactive", "failed"] as const, status.state)) {
    throw new Error("Invalid CRM scrape reset state.");
  }
  const decoded = {
    state: status.state,
    queued: countValue(status.queued, "CRM scrape reset queued"),
    paused: countValue(status.paused, "CRM scrape reset paused"),
    running: countValue(status.running, "CRM scrape reset running"),
    history: countValue(status.history, "CRM scrape reset history"),
  };
  if (
    decoded.state !== "active" &&
    (decoded.queued !== 0 || decoded.paused !== 0 || decoded.running !== 0 || decoded.history !== 0)
  ) {
    throw new Error("Invalid CRM scrape reset outside the active state.");
  }
  return decoded;
}

/**
 * Strict decoder for one group scrape reset. Exact fields and counts only.
 * A done reset cancelled at least one job and has no reason. A refused
 * reset cancelled nothing and names the plain reason.
 */
export function decodeCrmResetScrapeResult(value: unknown): CrmResetScrapeResult {
  const result = decodeRecord(value, "CRM reset scrape result");
  exactKeys(
    result,
    ["done", "reason", "cancelledQueued", "cancelledPaused", "running", "history"],
    "CRM reset scrape result",
  );
  if (typeof result.done !== "boolean") throw new Error("Invalid CRM reset scrape done.");
  if (
    result.reason !== null &&
    !isOneOf(["inactive", "nothing-to-reset", "running-only", "unknown"] as const, result.reason)
  ) {
    throw new Error("Invalid CRM reset scrape reason.");
  }
  if (result.done !== (result.reason === null)) throw new Error("Invalid CRM reset scrape state.");
  const cancelledQueued = countValue(result.cancelledQueued, "CRM reset scrape cancelled queued");
  const cancelledPaused = countValue(result.cancelledPaused, "CRM reset scrape cancelled paused");
  const running = countValue(result.running, "CRM reset scrape running");
  const history = countValue(result.history, "CRM reset scrape history");
  if (result.done && cancelledQueued + cancelledPaused === 0) {
    throw new Error("Invalid CRM reset scrape empty done.");
  }
  if (!result.done && cancelledQueued + cancelledPaused !== 0) {
    throw new Error("Invalid CRM reset scrape refused counts.");
  }
  if (result.reason === "running-only" && running === 0) {
    throw new Error("Invalid CRM reset scrape running only.");
  }
  if ((result.reason === "inactive" || result.reason === "unknown") && (running !== 0 || history !== 0)) {
    throw new Error("Invalid CRM reset scrape refusal.");
  }
  return { done: result.done, reason: result.reason, cancelledQueued, cancelledPaused, running, history };
}

/**
 * Strict decoder for the force scrape settings. Exact fields only.
 * Outside the active state force reads as off with no interval, so a
 * stale choice never opens direct scrape. The interval is null for
 * random or a polite manual value. No token can ride along.
 */
export function decodeCrmScrapeSettingsStatus(value: unknown): CrmScrapeSettingsStatus {
  const status = decodeRecord(value, "CRM scrape settings status");
  exactKeys(
    status,
    ["state", "forceEnabled", "forceConfirmed", "forceChangedAt", "intervalMs"],
    "CRM scrape settings status",
  );
  if (!isOneOf(["active", "inactive", "failed"] as const, status.state)) {
    throw new Error("Invalid CRM scrape settings state.");
  }
  if (typeof status.forceEnabled !== "boolean") throw new Error("Invalid CRM scrape settings force.");
  if (typeof status.forceConfirmed !== "boolean") throw new Error("Invalid CRM scrape settings confirmation.");
  const forceChangedAt =
    status.forceChangedAt === null ? null : jobIso(status.forceChangedAt, "CRM scrape settings change time");
  const intervalMs = status.intervalMs;
  if (
    intervalMs !== null &&
    (typeof intervalMs !== "number" || !Number.isInteger(intervalMs) || intervalMs < 2000 || intervalMs > 60000)
  ) {
    throw new Error("Invalid CRM scrape settings interval.");
  }
  if (
    status.state !== "active" &&
    (status.forceEnabled || status.forceConfirmed || forceChangedAt !== null || intervalMs !== null)
  ) {
    throw new Error("Invalid CRM scrape settings outside the active state.");
  }
  return {
    state: status.state,
    forceEnabled: status.forceEnabled,
    forceConfirmed: status.forceConfirmed,
    forceChangedAt,
    intervalMs,
  };
}

const CRM_CREDENTIAL_SOURCE_ORDER = [
  "maps",
  "wa_group",
  "fb_group",
  "tg_group",
  "telegram",
  "instagram",
  "threads",
  "tiktok",
  "facebook",
] as const;
const CRM_OFFICIAL_API_SOURCES: ReadonlySet<string> = new Set([
  "maps",
  "tg_group",
  "telegram",
  "instagram",
  "facebook",
]);

/**
 * Strict decoder for credential status. Exact fields only, the fixed source
 * order, honest official API flags, and change times only. A secret, an
 * actor id, or a credential URL can never ride along.
 */
export function decodeCrmScrapeCredentialsStatus(value: unknown): CrmScrapeCredentialsStatus {
  const status = decodeRecord(value, "CRM scrape credentials status");
  exactKeys(status, ["sources", "apify"], "CRM scrape credentials status");
  if (!Array.isArray(status.sources) || status.sources.length !== CRM_CREDENTIAL_SOURCE_ORDER.length) {
    throw new Error("Invalid CRM scrape credential sources.");
  }
  const sources = status.sources.map((raw, index) => {
    const row = decodeRecord(raw, "CRM scrape credential row");
    exactKeys(row, ["source", "hasOfficialApi", "connected", "updatedAt"], "CRM scrape credential row");
    const source = CRM_CREDENTIAL_SOURCE_ORDER[index] ?? "maps";
    if (row.source !== source) throw new Error("Invalid CRM scrape credential source order.");
    if (row.hasOfficialApi !== CRM_OFFICIAL_API_SOURCES.has(source)) {
      throw new Error("Invalid CRM scrape credential official flag.");
    }
    if (typeof row.connected !== "boolean") throw new Error("Invalid CRM scrape credential connected flag.");
    const updatedAt = row.updatedAt === null ? null : jobIso(row.updatedAt, "CRM scrape credential change time");
    if (row.connected !== (updatedAt !== null)) throw new Error("Invalid CRM scrape credential change time.");
    if (!row.hasOfficialApi && row.connected) throw new Error("Invalid CRM scrape credential without official API.");
    return { source, hasOfficialApi: row.hasOfficialApi, connected: row.connected, updatedAt };
  });
  const apify = decodeRecord(status.apify, "CRM scrape apify status");
  exactKeys(apify, ["connected", "actorSources", "updatedAt"], "CRM scrape apify status");
  if (typeof apify.connected !== "boolean") throw new Error("Invalid CRM scrape apify connected flag.");
  if (!Array.isArray(apify.actorSources)) throw new Error("Invalid CRM scrape apify actor sources.");
  const actorSources = apify.actorSources.map((raw) => {
    if (!isOneOf(CRM_CREDENTIAL_SOURCE_ORDER, raw)) throw new Error("Invalid CRM scrape apify actor source.");
    return raw;
  });
  if (new Set(actorSources).size !== actorSources.length) throw new Error("Invalid CRM scrape apify actor sources.");
  const updatedAt = apify.updatedAt === null ? null : jobIso(apify.updatedAt, "CRM scrape apify change time");
  if (apify.connected !== (updatedAt !== null)) throw new Error("Invalid CRM scrape apify change time.");
  if (!apify.connected && actorSources.length > 0) throw new Error("Invalid CRM scrape apify actor sources.");
  return { sources, apify: { connected: apify.connected, actorSources, updatedAt } };
}

/** Strict decoder for one credential save. Status and a plain reason only. */
export function decodeCrmScrapeCredentialSaveResult(value: unknown): CrmScrapeCredentialSaveResult {
  const result = decodeRecord(value, "CRM scrape credential save");
  exactKeys(result, ["saved", "reason", "status"], "CRM scrape credential save");
  if (typeof result.saved !== "boolean") throw new Error("Invalid CRM scrape credential save flag.");
  if (result.reason !== null && !isOneOf(["storage", "invalid"] as const, result.reason)) {
    throw new Error("Invalid CRM scrape credential save reason.");
  }
  if (result.saved !== (result.reason === null)) throw new Error("Invalid CRM scrape credential save state.");
  return { saved: result.saved, reason: result.reason, status: decodeCrmScrapeCredentialsStatus(result.status) };
}

/** Strict decoder for one credential delete. Status only. */
export function decodeCrmScrapeCredentialDeleteResult(value: unknown): CrmScrapeCredentialDeleteResult {
  const result = decodeRecord(value, "CRM scrape credential delete");
  exactKeys(result, ["deleted", "status"], "CRM scrape credential delete");
  if (typeof result.deleted !== "boolean") throw new Error("Invalid CRM scrape credential delete flag.");
  return { deleted: result.deleted, status: decodeCrmScrapeCredentialsStatus(result.status) };
}

/** Strict decoder for one credential test. A plain reason only. */
export function decodeCrmScrapeCredentialTestResult(value: unknown): CrmScrapeCredentialTestResult {
  const result = decodeRecord(value, "CRM scrape credential test");
  exactKeys(result, ["ok", "reason"], "CRM scrape credential test");
  if (typeof result.ok !== "boolean") throw new Error("Invalid CRM scrape credential test flag.");
  const reasons = [
    "not_connected",
    "unauthorized",
    "forbidden",
    "rate_limited",
    "timeout",
    "network",
    "http_error",
    "bad_response",
  ] as const;
  if (result.reason !== null && !isOneOf(reasons, result.reason)) {
    throw new Error("Invalid CRM scrape credential test reason.");
  }
  if (result.ok !== (result.reason === null)) throw new Error("Invalid CRM scrape credential test state.");
  return { ok: result.ok, reason: result.reason };
}

/** Strict decoder for one job cancel. A plain reason only. */
export function decodeCrmCancelJobResult(value: unknown): CrmCancelJobResult {
  const result = decodeRecord(value, "CRM cancel job result");
  exactKeys(result, ["done", "reason"], "CRM cancel job result");
  if (typeof result.done !== "boolean") throw new Error("Invalid CRM cancel job done.");
  if (result.reason !== null && !isOneOf(["inactive", "not-found", "not-queued", "unknown"] as const, result.reason)) {
    throw new Error("Invalid CRM cancel job reason.");
  }
  if (result.done !== (result.reason === null)) throw new Error("Invalid CRM cancel job state.");
  return { done: result.done, reason: result.reason };
}

const CRM_BATCH_STATES = ["antre", "menunggu-approval", "berjalan", "selesai", "ditahan", "gagal"] as const;
const CRM_BATCH_REASONS = [
  "batch_awaiting_approval",
  "batch_kill_switch",
  "batch_quiet_hours",
  "batch_waiting_previous",
  "batch_previous_failed",
  "batch_global_kill_switch",
  "unknown",
] as const;

function batchText(value: unknown, label: string): string {
  if (typeof value !== "string" || value.length > 120) throw new Error(`Invalid ${label}.`);
  return value;
}

function batchBool(value: unknown, label: string): boolean {
  if (typeof value !== "boolean") throw new Error(`Invalid ${label}.`);
  return value;
}

/**
 * Strict decoder for campaign batches. Exact fields, known states and
 * reasons, bounded lists. Sent must stay 0 in test mode. Outside the
 * active state both lists are empty.
 */
export function decodeCrmBatchesStatus(value: unknown): CrmBatchesStatus {
  const status = decodeRecord(value, "CRM batches status");
  exactKeys(status, ["state", "campaigns", "batches"], "CRM batches status");
  if (!isOneOf(["active", "inactive", "failed"] as const, status.state)) {
    throw new Error("Invalid CRM batches state.");
  }
  const campaigns = boundedList(status.campaigns, 50, "CRM batch campaigns", (entry) => {
    const campaign = decodeRecord(entry, "CRM batch campaign");
    exactKeys(campaign, ["id", "name", "batchSize", "killSwitch", "approved"], "CRM batch campaign");
    if (typeof campaign.id !== "string" || !CRM_JOB_ID.test(campaign.id)) {
      throw new Error("Invalid CRM batch campaign id.");
    }
    const batchSize = countValue(campaign.batchSize, "CRM batch size");
    if (batchSize < 1 || batchSize > 100) throw new Error("Invalid CRM batch size.");
    return {
      id: campaign.id,
      name: batchText(campaign.name, "CRM batch campaign name"),
      batchSize,
      killSwitch: batchBool(campaign.killSwitch, "CRM batch kill switch"),
      approved: batchBool(campaign.approved, "CRM batch approved"),
    };
  });
  const batches = boundedList(status.batches, 200, "CRM batches", (entry) => {
    const batch = decodeRecord(entry, "CRM batch");
    exactKeys(
      batch,
      [
        "campaignId",
        "campaignName",
        "batchNo",
        "batchSize",
        "state",
        "reason",
        "drafted",
        "refusedHeld",
        "refusedBlocked",
        "refusedOptout",
        "sent",
      ],
      "CRM batch",
    );
    if (typeof batch.campaignId !== "string" || !CRM_JOB_ID.test(batch.campaignId)) {
      throw new Error("Invalid CRM batch campaign id.");
    }
    if (!isOneOf(CRM_BATCH_STATES, batch.state)) throw new Error("Invalid CRM batch state.");
    if (batch.reason !== null && !isOneOf(CRM_BATCH_REASONS, batch.reason)) {
      throw new Error("Invalid CRM batch reason.");
    }
    const batchNo = countValue(batch.batchNo, "CRM batch number");
    const batchSize = countValue(batch.batchSize, "CRM batch size");
    if (batchNo < 1 || batchNo > 1000 || batchSize < 1 || batchSize > 100) {
      throw new Error("Invalid CRM batch number or size.");
    }
    const sent = countValue(batch.sent, "CRM batch sent");
    if (sent !== 0) throw new Error("Invalid CRM batch sent.");
    return {
      campaignId: batch.campaignId,
      campaignName: batchText(batch.campaignName, "CRM batch campaign name"),
      batchNo,
      batchSize,
      state: batch.state,
      reason: batch.reason,
      drafted: countValue(batch.drafted, "CRM batch drafted"),
      refusedHeld: countValue(batch.refusedHeld, "CRM batch refused held"),
      refusedBlocked: countValue(batch.refusedBlocked, "CRM batch refused blocked"),
      refusedOptout: countValue(batch.refusedOptout, "CRM batch refused optout"),
      sent,
    };
  });
  if (status.state !== "active" && (campaigns.length !== 0 || batches.length !== 0)) {
    throw new Error("Invalid CRM batches outside the active state.");
  }
  return { state: status.state, campaigns, batches };
}

const CRM_POSTING_CHANNELS = [
  "threads",
  "telegram",
  "whatsapp",
  "facebook",
  "instagram",
  "linkedin",
  "tiktok",
] as const;
const CRM_POSTING_STATES = ["draf", "menunggu", "menerbitkan", "terbit", "gagal", "dibatalkan", "terlewat"] as const;

/**
 * Strict decoder for scheduled posting. Exact fields, known channels and
 * states, bounded lists and text. No token field exists to cross.
 */
export function decodeCrmPostingStatus(value: unknown): CrmPostingStatus {
  const status = decodeRecord(value, "CRM posting status");
  exactKeys(status, ["state", "channels", "schedules", "gate"], "CRM posting status");
  if (!isOneOf(["active", "inactive", "failed"] as const, status.state)) {
    throw new Error("Invalid CRM posting state.");
  }
  const channels = boundedList(status.channels, 7, "CRM posting channels", (entry) => {
    const channel = decodeRecord(entry, "CRM posting channel");
    exactKeys(channel, ["channel", "available", "connected", "capUsedToday"], "CRM posting channel");
    if (!isOneOf(CRM_POSTING_CHANNELS, channel.channel)) throw new Error("Invalid CRM posting channel.");
    if (typeof channel.available !== "boolean" || typeof channel.connected !== "boolean") {
      throw new Error("Invalid CRM posting channel flags.");
    }
    if (!channel.available && channel.connected) throw new Error("Invalid CRM posting channel state.");
    const capUsedToday = countValue(channel.capUsedToday, "CRM posting cap used");
    if (capUsedToday > 100000) throw new Error("Invalid CRM posting cap used.");
    return { channel: channel.channel, available: channel.available, connected: channel.connected, capUsedToday };
  });
  const schedules = boundedList(status.schedules, 100, "CRM posting schedules", (entry) => {
    const row = decodeRecord(entry, "CRM posting schedule");
    exactKeys(
      row,
      [
        "id",
        "channel",
        "target",
        "body",
        "mediaName",
        "publishAt",
        "state",
        "postId",
        "postUrl",
        "publishedAt",
        "late",
        "attempts",
        "error",
      ],
      "CRM posting schedule",
    );
    if (typeof row.id !== "string" || !CRM_JOB_ID.test(row.id)) throw new Error("Invalid CRM posting id.");
    if (!isOneOf(["threads", "telegram", "whatsapp"] as const, row.channel)) {
      throw new Error("Invalid CRM posting schedule channel.");
    }
    if (!isOneOf(CRM_POSTING_STATES, row.state)) throw new Error("Invalid CRM posting schedule state.");
    if (typeof row.late !== "boolean") throw new Error("Invalid CRM posting late flag.");
    const attempts = countValue(row.attempts, "CRM posting attempts");
    if (attempts > 100) throw new Error("Invalid CRM posting attempts.");
    return {
      id: row.id,
      channel: row.channel,
      target: boundedText(row.target, 200, "CRM posting target"),
      body: boundedText(row.body, 4000, "CRM posting body"),
      mediaName: nullableBoundedText(row.mediaName, 200, "CRM posting media"),
      publishAt: boundedText(row.publishAt, 64, "CRM posting time"),
      state: row.state,
      postId: nullableBoundedText(row.postId, 200, "CRM posting post id"),
      postUrl: nullableBoundedText(row.postUrl, 500, "CRM posting post url"),
      publishedAt: nullableBoundedText(row.publishedAt, 64, "CRM posting published time"),
      late: row.late,
      attempts,
      error: nullableBoundedText(row.error, 500, "CRM posting error"),
    };
  });
  const gate = decodeRecord(status.gate, "CRM send gate");
  exactKeys(gate, ["killSwitch", "capHarian"], "CRM send gate");
  if (typeof gate.killSwitch !== "boolean") throw new Error("Invalid CRM send gate kill switch.");
  const capHarian = countValue(gate.capHarian, "CRM send gate cap");
  if (capHarian > 100000) throw new Error("Invalid CRM send gate cap.");
  if (status.state !== "active" && schedules.length !== 0) {
    throw new Error("Invalid CRM posting schedules outside the active state.");
  }
  return { state: status.state, channels, schedules, gate: { killSwitch: gate.killSwitch, capHarian } };
}

/** Strict decoder for one posting action. A plain reason only. */
export function decodeCrmPostingResult(value: unknown): CrmPostingResult {
  const result = decodeRecord(value, "CRM posting result");
  exactKeys(result, ["done", "reason", "id"], "CRM posting result");
  if (typeof result.done !== "boolean") throw new Error("Invalid CRM posting done.");
  const reasons = [
    "inactive",
    "invalid",
    "duplicate",
    "not-found",
    "not-draft",
    "outside-window",
    "media-not-allowed",
    "unknown",
  ] as const;
  if (result.reason !== null && !isOneOf(reasons, result.reason)) {
    throw new Error("Invalid CRM posting reason.");
  }
  if (result.done !== (result.reason === null)) throw new Error("Invalid CRM posting result state.");
  if (result.id !== null && (typeof result.id !== "string" || !CRM_JOB_ID.test(result.id))) {
    throw new Error("Invalid CRM posting result id.");
  }
  return { done: result.done, reason: result.reason, id: result.id };
}

/** Strict decoder for one batch plan. Counts only. */
export function decodeCrmPlanBatchesResult(value: unknown): CrmPlanBatchesResult {
  const result = decodeRecord(value, "CRM batch plan result");
  exactKeys(
    result,
    ["done", "reason", "batches", "eligible", "refusedHeld", "refusedBlocked", "refusedOptout"],
    "CRM batch plan result",
  );
  if (typeof result.done !== "boolean") throw new Error("Invalid CRM batch plan done.");
  if (
    result.reason !== null &&
    !isOneOf(["inactive", "not-found", "no-segment", "invalid", "unknown"] as const, result.reason)
  ) {
    throw new Error("Invalid CRM batch plan reason.");
  }
  if (result.done !== (result.reason === null)) throw new Error("Invalid CRM batch plan state.");
  const batches = countValue(result.batches, "CRM batch plan batches");
  if (batches > 100) throw new Error("Invalid CRM batch plan batches.");
  return {
    done: result.done,
    reason: result.reason,
    batches,
    eligible: countValue(result.eligible, "CRM batch plan eligible"),
    refusedHeld: countValue(result.refusedHeld, "CRM batch plan refused held"),
    refusedBlocked: countValue(result.refusedBlocked, "CRM batch plan refused blocked"),
    refusedOptout: countValue(result.refusedOptout, "CRM batch plan refused optout"),
  };
}

/** Strict decoder for one batch action. A plain reason only. */
export function decodeCrmBatchActionResult(value: unknown): CrmBatchActionResult {
  const result = decodeRecord(value, "CRM batch action result");
  exactKeys(result, ["done", "reason"], "CRM batch action result");
  if (typeof result.done !== "boolean") throw new Error("Invalid CRM batch action done.");
  if (result.reason !== null && !isOneOf(["inactive", "not-found", "unknown"] as const, result.reason)) {
    throw new Error("Invalid CRM batch action reason.");
  }
  if (result.done !== (result.reason === null)) throw new Error("Invalid CRM batch action state.");
  return { done: result.done, reason: result.reason };
}

/**
 * Strict decoder for the 14 day Tunda sweep. Exact fields, counts only,
 * sent must stay 0 in test mode, and the last state is a known job state
 * or null. Outside the active state every count is zero and no last
 * state rides along, so stale counts never read as live.
 */
export function decodeCrmTundaSweepStatus(value: unknown): CrmTundaSweepStatus {
  const status = decodeRecord(value, "CRM tunda sweep status");
  exactKeys(
    status,
    ["state", "notDue", "due", "drafted", "skippedHeld", "skippedBlocked", "skippedOptout", "sent", "lastState"],
    "CRM tunda sweep status",
  );
  if (!isOneOf(["active", "inactive", "failed"] as const, status.state)) {
    throw new Error("Invalid CRM tunda sweep state.");
  }
  if (status.lastState !== null && !isOneOf(CRM_JOB_STATES, status.lastState)) {
    throw new Error("Invalid CRM tunda sweep last state.");
  }
  const sent = countValue(status.sent, "CRM tunda sweep sent");
  if (sent !== 0) throw new Error("Invalid CRM tunda sweep sent.");
  const decoded = {
    state: status.state,
    notDue: countValue(status.notDue, "CRM tunda sweep not due"),
    due: countValue(status.due, "CRM tunda sweep due"),
    drafted: countValue(status.drafted, "CRM tunda sweep drafted"),
    skippedHeld: countValue(status.skippedHeld, "CRM tunda sweep skipped held"),
    skippedBlocked: countValue(status.skippedBlocked, "CRM tunda sweep skipped blocked"),
    skippedOptout: countValue(status.skippedOptout, "CRM tunda sweep skipped optout"),
    sent,
    lastState: status.lastState,
  };
  if (
    decoded.state !== "active" &&
    (decoded.notDue !== 0 ||
      decoded.due !== 0 ||
      decoded.drafted !== 0 ||
      decoded.skippedHeld !== 0 ||
      decoded.skippedBlocked !== 0 ||
      decoded.skippedOptout !== 0 ||
      decoded.lastState !== null)
  ) {
    throw new Error("Invalid CRM tunda sweep outside the active state.");
  }
  return decoded;
}

/** Strict decoder for one run sweep press. A plain reason only. */
export function decodeCrmRunTundaSweepResult(value: unknown): CrmRunTundaSweepResult {
  const result = decodeRecord(value, "CRM run tunda sweep result");
  exactKeys(result, ["done", "reason"], "CRM run tunda sweep result");
  if (typeof result.done !== "boolean") throw new Error("Invalid CRM run tunda sweep done.");
  if (result.reason !== null && !isOneOf(["inactive", "already-queued", "unknown"] as const, result.reason)) {
    throw new Error("Invalid CRM run tunda sweep reason.");
  }
  if (result.done !== (result.reason === null)) throw new Error("Invalid CRM run tunda sweep state.");
  return { done: result.done, reason: result.reason };
}

const CRM_PAYMENT_GATE_REASONS = ["not_configured", "session_invalid", "not_owner", "email_unverified"] as const;
const CRM_PAYMENT_APPLICATION_STATUSES = ["menunggu", "terverifikasi", "ditolak"] as const;

/**
 * Strict decoder for the payment application list. Exactly three fields
 * cross, and each application carries exactly seven. A denied or
 * inactive result carries no applications. A reason belongs to the
 * denied state only. An extra field rejects the whole payload, so the
 * owner email, a secret, or bank account data cannot ride along.
 */
export function decodeCrmPaymentApplications(value: unknown): CrmPaymentApplications {
  const result = decodeRecord(value, "CRM payment applications");
  exactKeys(result, ["state", "reason", "applications"], "CRM payment applications");
  const { state, reason } = result;
  if (!isOneOf(["allowed", "denied", "inactive"] as const, state)) {
    throw new Error("Invalid CRM payment applications state.");
  }
  if (state === "denied") {
    if (!isOneOf(CRM_PAYMENT_GATE_REASONS, reason)) {
      throw new Error("Invalid CRM payment applications reason.");
    }
  } else if (reason !== null) {
    throw new Error("Invalid CRM payment applications reason for this state.");
  }
  if (!Array.isArray(result.applications) || result.applications.length > 200) {
    throw new Error("Invalid CRM payment applications list.");
  }
  if (state !== "allowed" && result.applications.length !== 0) {
    throw new Error("Invalid CRM payment applications outside the allowed state.");
  }
  return {
    state,
    reason,
    applications: result.applications.map((entry) => {
      const application = decodeRecord(entry, "CRM payment application");
      exactKeys(
        application,
        ["ref", "tier", "kontak", "pesan", "status", "createdAt", "decidedAt"],
        "CRM payment application",
      );
      if (!isOneOf(CRM_PAYMENT_APPLICATION_STATUSES, application.status)) {
        throw new Error("Invalid CRM payment application status.");
      }
      return {
        ref: boundedText(application.ref, 64, "CRM payment application ref"),
        tier: boundedText(application.tier, 60, "CRM payment application tier"),
        kontak: boundedText(application.kontak, 320, "CRM payment application kontak"),
        pesan: nullableBoundedText(application.pesan, 4000, "CRM payment application pesan"),
        status: application.status,
        createdAt: boundedText(application.createdAt, 64, "CRM payment application createdAt"),
        decidedAt: nullableBoundedText(application.decidedAt, 64, "CRM payment application decidedAt"),
      };
    }),
  };
}
