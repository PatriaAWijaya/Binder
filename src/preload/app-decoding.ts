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
  type CrmMcpPluginsStatus,
  type CrmStudioServiceStatus,
  type CrmStudioStatus,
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

export function decodeCrmStudioSuspendResult(value: unknown): { email: string; suspended: boolean } {
  const result = decodeRecord(value, "CRM Studio suspend result");
  if (!isString(result.email) || result.email.length > 320 || typeof result.suspended !== "boolean")
    throw new Error("Invalid CRM Studio suspend result.");
  return { email: result.email, suspended: result.suspended };
}

export function decodeCrmStudioStatus(value: unknown): CrmStudioStatus {
  const status = decodeRecord(value, "CRM Studio status");
  const { state, reason, services, connection } = status;
  if (!isOneOf(CRM_STUDIO_STATES, state)) throw new Error("Invalid CRM Studio state.");
  if (reason !== null && !isOneOf(CRM_STUDIO_REASONS, reason)) throw new Error("Invalid CRM Studio reason.");
  if (state === "active" && reason !== null) throw new Error("Invalid CRM Studio reason for an active state.");
  const decodedConnection = decodeCrmConnection(connection);
  if (services === undefined) return { state, reason, connection: decodedConnection };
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
  return { state, reason, services: decoded, connection: decodedConnection };
}

function decodeCrmConnection(value: unknown): CrmStudioStatus["connection"] {
  if (value === undefined) return undefined;
  const connection = decodeRecord(value, "CRM Studio connection");
  exactKeys(
    connection,
    connection.agents === undefined
      ? ["installed", "daemonRunning", "entitlement", "mcpConnected", "mcpPluginIds"]
      : ["installed", "daemonRunning", "entitlement", "mcpConnected", "mcpPluginIds", "agents"],
    "CRM Studio connection",
  );
  if (
    typeof connection.installed !== "boolean" ||
    typeof connection.daemonRunning !== "boolean" ||
    typeof connection.mcpConnected !== "boolean" ||
    !isOneOf(["active", "grace", "expired", "none", "owner"] as const, connection.entitlement) ||
    !Array.isArray(connection.mcpPluginIds) ||
    connection.mcpPluginIds.length > 6 ||
    !connection.mcpPluginIds.every((id) => isString(id) && id.length <= 64)
  ) {
    throw new Error("Invalid CRM Studio connection.");
  }
  return {
    installed: connection.installed,
    daemonRunning: connection.daemonRunning,
    entitlement: connection.entitlement,
    mcpConnected: connection.mcpConnected,
    mcpPluginIds: connection.mcpPluginIds.filter(isString),
    ...(connection.agents === undefined ? {} : { agents: decodeCrmStudioAgents(connection.agents) }),
  };
}

function decodeCrmStudioAgents(value: unknown): NonNullable<CrmStudioStatus["connection"]>["agents"] {
  if (!Array.isArray(value) || value.length > 1000) throw new Error("Invalid CRM Studio agents.");
  return value.map((entry) => {
    const agent = decodeRecord(entry, "CRM Studio agent");
    exactKeys(agent, ["agentId", "name", "provider", "model", "status", "enabled"], "CRM Studio agent");
    if (
      !isString(agent.agentId) ||
      agent.agentId.length === 0 ||
      agent.agentId.length > 255 ||
      !isString(agent.name) ||
      agent.name.length > 200 ||
      !isString(agent.provider) ||
      agent.provider.length === 0 ||
      agent.provider.length > 100 ||
      !isString(agent.model) ||
      agent.model.length === 0 ||
      agent.model.length > 200 ||
      !isOneOf(["working", "idle", "hidden"] as const, agent.status) ||
      typeof agent.enabled !== "boolean"
    ) {
      throw new Error("Invalid CRM Studio agent.");
    }
    return {
      agentId: agent.agentId,
      name: agent.name,
      provider: agent.provider,
      model: agent.model,
      status: agent.status,
      enabled: agent.enabled,
    };
  });
}

function exactKeys(value: DynamicRecord, keys: readonly string[], label: string): void {
  const found = Object.keys(value).sort();
  const wanted = [...keys].sort();
  if (found.length !== wanted.length || found.some((key, index) => key !== wanted[index])) {
    throw new Error(`Invalid ${label} fields.`);
  }
}

function countValue(value: unknown, label: string): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) {
    throw new Error(`Invalid ${label}.`);
  }
  return value;
}

function boundedList<T>(value: unknown, max: number, label: string, decode: (entry: unknown, index: number) => T): T[] {
  if (!Array.isArray(value) || value.length > max) throw new Error(`Invalid ${label}.`);
  return value.map(decode);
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
