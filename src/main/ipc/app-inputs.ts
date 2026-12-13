import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import type {
  AgentDefaults,
  AgentDockAction,
  AgentDockDragPhase,
  AgentDockInputRect,
  AgentDockPresentation,
  AgentMemoryLimitPreference,
  AgentProviderId,
  AppBehaviorPreferenceChange,
  AppFontFamily,
  AvatarColor,
  BrowserDockAction,
  BrowserDockFrame,
  BrowserDockPresentation,
  BrowserTakeoverPage,
  BusyMessageModePreference,
  ChatBackgroundColor,
  ChatWindowTarget,
  CrmBatchActionInput,
  CrmCancelJobInput,
  CrmKillSwitchInput,
  CrmPlanBatchesInput,
  CrmPostingChannel,
  CrmPostingIdInput,
  CrmPostingInput,
  CrmPostingUpdateInput,
  CrmScrapeCredentialDeleteInput,
  CrmScrapeCredentialInput,
  CrmScrapeCredentialSource,
  CrmScrapeSettingsInput,
  CrmScrapeSource,
  CrmSendGateInput,
  CrmStudioDraftInput,
  CrmStudioLeadInput,
  CrmStudioLeadSegmentInput,
  CrmStudioLeadsInput,
  CrmStudioReason,
  CrmStudioSetStageInput,
  CrmStudioStage,
  CrmStudioStageFilter,
  CrmStudioStageReason,
  DeleteHostedSiteInput,
  DynamicIslandAction,
  DynamicIslandPreference,
  DynamicIslandPresentation,
  ExternalDestination,
  ExternalLinkPreference,
  HostUpdateSettingsChange,
  IdleRestartTarget,
  InstallMarketplaceAgentInput,
  InstallSkillInput,
  MacAutomationTarget,
  MacPermissionId,
  MarketplaceAgentQuery,
  MarketplaceSkillQuery,
  MarketplaceSkillSort,
  MemoryReviewPreference,
  NotificationPreference,
  PublishHostedSiteInput,
  RemoteNetworkRoutePreference,
  RemoteSessionReusePreference,
  RendererTimingReport,
  ReplaceHostedSiteInput,
  SaveSetupInput,
  SetAgentDockInteractiveInput,
  SetAgentDockXWaylandInput,
  SetAnalyticsPreferenceInput,
  SetAppAppearancePreferenceInput,
  SetAppInterfaceSizePreferenceInput,
  SetAppLanguagePreferenceInput,
  SetAppLogoColorPreferenceInput,
  SetDynamicIslandInteractiveInput,
  SetEnabledSkillInput,
  SubmitMarketplaceAgentInput,
  SubmitSkillInput,
  UninstallSkillInput,
  UpdatePreferenceChange,
  VerifyEmailCodeInput,
} from "@openbot/contracts/ipc";
import {
  decodeExternalLinkTarget,
  GITHUB_SKILL_ID_MAX_LENGTH,
  IDLE_RESTART_TARGETS,
  isAgentDefaults,
  isAgentDockAction,
  isAgentDockDragPhase,
  isAgentDockExtent,
  isAgentDockInputRegion,
  isAgentDockInteractive,
  isAgentDockPresentation,
  isAgentDockXWayland,
  isAgentMemoryLimit,
  isAgentModel,
  isAgentProvider,
  isAppAppearance,
  isAppFontFamily,
  isAppInterfaceSize,
  isAppLanguage,
  isAppLogoColor,
  isAppThemePaletteId,
  isAvatarColor,
  isBrowserDockAction,
  isBrowserDockFrame,
  isBrowserDockPresentation,
  isBrowserTakeoverPage,
  isBusyMessageMode,
  isChatBackgroundColor,
  isDynamicIslandAction,
  isDynamicIslandInteractive,
  isDynamicIslandPreference,
  isDynamicIslandPresentation,
  isMemoryReviewInterval,
  isRemoteNetworkRoute,
  isSkillCategory,
  MAC_AUTOMATION_TARGETS,
  QUIT_GUARDS,
  RENDERER_TIMING_LIMITS,
} from "@openbot/contracts/ipc";
import {
  type DynamicRecord,
  isBoolean,
  isDynamicRecord,
  isNumber,
  isOneOf,
  isString,
} from "@openbot/contracts/runtime-values";
import { validateProfileName } from "@openbot/contracts/validation";
import { parseAvatarImage } from "./avatar-inputs";
import { isObject, optionalBoolean, requireString } from "./validation";

export function parseSetup(input: unknown): SaveSetupInput {
  if (!isDynamicRecord(input)) throw new Error("Setup input is required.");
  const provider = input.preferredProvider;
  if (!isAgentProvider(provider)) throw new Error("Unknown provider.");
  // `null` is the whole meaning of "no model chosen", so a missing field is not accepted in its
  // place: setup is written from one screen that always knows which of the two it means.
  const model = input.preferredModel;
  if (model !== null && !isAgentModel(model)) throw new Error("Unknown model.");
  return { preferredProvider: provider, preferredModel: model };
}

export function parseProviderId(input: unknown): AgentProviderId {
  if (!isAgentProvider(input)) throw new Error("Unknown provider.");
  return input;
}

export function parseAnalyticsPreference(input: unknown): SetAnalyticsPreferenceInput {
  if (!isDynamicRecord(input) || !isBoolean(input.enabled)) throw new Error("Analytics preference is required.");
  if (input.chosen !== undefined && !isBoolean(input.chosen)) throw new Error("Analytics choice is not valid.");
  return { enabled: input.enabled, ...(input.chosen ? { chosen: true } : {}) };
}

function isCount(value: unknown, max: number): value is number {
  return isNumber(value) && Number.isSafeInteger(value) && value >= 0 && value <= max;
}

/** Counts and delays only. Each value has a bound, so one window cannot fill the daily summary. */
export function parseRendererTimingReport(input: unknown): RendererTimingReport {
  if (!isDynamicRecord(input)) throw new Error("Renderer timing is required.");
  const { workspaceReady, longTasks, inputs, inputDelaysMs } = input;
  if (workspaceReady !== undefined && workspaceReady !== true) throw new Error("Workspace ready is not valid.");
  if (!isCount(longTasks, RENDERER_TIMING_LIMITS.longTasks) || !isCount(inputs, RENDERER_TIMING_LIMITS.inputs))
    throw new Error("Renderer timing is not valid.");
  if (
    !Array.isArray(inputDelaysMs) ||
    inputDelaysMs.length > Math.min(RENDERER_TIMING_LIMITS.inputDelays, inputs) ||
    !inputDelaysMs.every((delay) => isCount(delay, RENDERER_TIMING_LIMITS.inputDelayMs))
  ) {
    throw new Error("Input delays are not valid.");
  }
  return { ...(workspaceReady ? { workspaceReady } : {}), longTasks, inputs, inputDelaysMs: [...inputDelaysMs] };
}

export function parseBusyMessageModePreference(input: unknown): BusyMessageModePreference {
  if (!isDynamicRecord(input) || !isBusyMessageMode(input.mode)) throw new Error("Busy message mode is required.");
  return { mode: input.mode };
}

export function parseAgentDefaults(input: unknown): AgentDefaults {
  if (!isAgentDefaults(input)) throw new Error("Agent defaults are required.");
  return {
    allowAutomation: input.allowAutomation,
    allowNewChat: input.allowNewChat,
    quickAcknowledgement: input.quickAcknowledgement,
    planStartAfterMs: input.planStartAfterMs,
    automationRunsPerHour: input.automationRunsPerHour,
    commitCoAuthor: input.commitCoAuthor,
  };
}

export function parseAgentMemoryLimitPreference(input: unknown): AgentMemoryLimitPreference {
  if (!isDynamicRecord(input) || !isAgentMemoryLimit(input.limit)) throw new Error("Agent memory limit is required.");
  return { limit: input.limit };
}

export function parseMemoryReviewPreference(input: unknown): MemoryReviewPreference {
  if (!isDynamicRecord(input) || !isMemoryReviewInterval(input.interval))
    throw new Error("Memory review interval is required.");
  return { interval: input.interval };
}

export function parseChatWindowTarget(input: unknown): ChatWindowTarget {
  if (!isDynamicRecord(input)) throw new Error("A chat is required.");
  return { serverId: requireString(input.serverId, "Server"), agentId: requireString(input.agentId, "Agent") };
}

export function parseServerWindowTarget(input: unknown): { serverId: string } {
  if (!isDynamicRecord(input)) throw new Error("A server is required.");
  return { serverId: requireString(input.serverId, "Server") };
}

export function parseExternalLinkPreference(input: unknown): ExternalLinkPreference {
  const target = isDynamicRecord(input) ? decodeExternalLinkTarget(input.target) : null;
  if (!target) throw new Error("The external link setting is required.");
  return { target };
}

export function parseRemoteSessionReusePreference(input: unknown): RemoteSessionReusePreference {
  if (!isDynamicRecord(input) || !isBoolean(input.keepBetweenRuns))
    throw new Error("The remote session setting is required.");
  return { keepBetweenRuns: input.keepBetweenRuns };
}

export function parseRemoteNetworkRoutePreference(input: unknown): RemoteNetworkRoutePreference {
  if (!isDynamicRecord(input) || !isRemoteNetworkRoute(input.route)) throw new Error("The network route is required.");
  return { route: input.route };
}

export function parseAppLanguagePreference(input: unknown): SetAppLanguagePreferenceInput {
  if (!isDynamicRecord(input) || !isAppLanguage(input.language)) throw new Error("Language preference is required.");
  return { language: input.language };
}

export function parseAppLogoColorPreference(input: unknown): SetAppLogoColorPreferenceInput {
  if (!isDynamicRecord(input) || !isAppLogoColor(input.color)) throw new Error("Logo color is required.");
  return { color: input.color };
}

function parseChatBackground(value: unknown): ChatBackgroundColor | null {
  if (value !== null && !isChatBackgroundColor(value)) throw new Error("Chat background is invalid.");
  return value;
}

function parseFontFamily(value: unknown): AppFontFamily | null {
  if (value !== null && !isAppFontFamily(value)) throw new Error("Font is invalid.");
  return value;
}

export function parseAppAppearancePreference(input: unknown): SetAppAppearancePreferenceInput {
  if (!isDynamicRecord(input)) throw new Error("Appearance is required.");
  const { appearance, transparentWindow, palette, chatBackgroundLight, chatBackgroundDark, interfaceFont, codeFont } =
    input;
  if (appearance !== undefined && !isAppAppearance(appearance)) throw new Error("Appearance is invalid.");
  if (transparentWindow !== undefined && typeof transparentWindow !== "boolean")
    throw new Error("Transparent window must be true or false.");
  if (palette !== undefined && palette !== null && !isAppThemePaletteId(palette))
    throw new Error("Theme palette is invalid.");
  if (
    appearance === undefined &&
    transparentWindow === undefined &&
    palette === undefined &&
    chatBackgroundLight === undefined &&
    chatBackgroundDark === undefined &&
    interfaceFont === undefined &&
    codeFont === undefined
  )
    throw new Error("Appearance is required.");
  return {
    ...(appearance === undefined ? {} : { appearance }),
    ...(transparentWindow === undefined ? {} : { transparentWindow }),
    ...(palette === undefined ? {} : { palette }),
    ...(chatBackgroundLight === undefined ? {} : { chatBackgroundLight: parseChatBackground(chatBackgroundLight) }),
    ...(chatBackgroundDark === undefined ? {} : { chatBackgroundDark: parseChatBackground(chatBackgroundDark) }),
    ...(interfaceFont === undefined ? {} : { interfaceFont: parseFontFamily(interfaceFont) }),
    ...(codeFont === undefined ? {} : { codeFont: parseFontFamily(codeFont) }),
  };
}

export function parseAppInterfaceSizePreference(input: unknown): SetAppInterfaceSizePreferenceInput {
  if (!isDynamicRecord(input) || !isAppInterfaceSize(input.percent)) throw new Error("Interface size is required.");
  return { percent: input.percent };
}

export function parseIdleRestartTarget(input: unknown): IdleRestartTarget {
  if (!isOneOf(IDLE_RESTART_TARGETS, input)) throw new Error("A restart target is required.");
  return input;
}

const APP_BEHAVIOR_SWITCHES = ["launchAtLogin", "keepRunningInBackground", "keepAwake", "keepAwakeOnBattery"] as const;

/** At least one switch or the quit guard. */
export function parseAppBehaviorPreferenceChange(input: unknown): AppBehaviorPreferenceChange {
  const message = "The app behavior setting is required.";
  if (!isDynamicRecord(input)) throw new Error(message);
  const hasSwitch = APP_BEHAVIOR_SWITCHES.some((key) => input[key] !== undefined);
  const change: AppBehaviorPreferenceChange = hasSwitch ? parseSwitches(input, APP_BEHAVIOR_SWITCHES, message) : {};
  if (input.quitGuard !== undefined) {
    if (!isOneOf(QUIT_GUARDS, input.quitGuard)) throw new Error(message);
    change.quitGuard = input.quitGuard;
  }
  if (Object.keys(change).length === 0) throw new Error(message);
  return change;
}

export function parseUpdatePreference(input: unknown): UpdatePreferenceChange {
  return parseSwitches(
    input,
    ["autoDownload", "allowRemoteUpdates", "autoInstall", "earlyAccess"],
    "Update preference is required.",
  );
}

/** The switches an admin of a joined server sets on its host. `allowRemoteUpdates` stays with the host user. */
export function parseHostUpdateSettings(input: unknown): HostUpdateSettingsChange {
  return parseSwitches(input, ["autoDownload", "autoInstall"], "Update settings are required.");
}

/** At least one of `keys`, each a boolean. An absent key stays absent. */
function parseSwitches<Key extends string>(
  input: unknown,
  keys: readonly Key[],
  message: string,
): Partial<Record<Key, boolean>> {
  if (!isDynamicRecord(input)) throw new Error(message);
  const change: Partial<Record<Key, boolean>> = {};
  for (const key of keys) {
    const value = input[key];
    if (value === undefined) continue;
    if (!isBoolean(value)) throw new Error(message);
    change[key] = value;
  }
  if (Object.keys(change).length === 0) throw new Error(message);
  return change;
}

export function parseNotificationPreference(input: unknown): NotificationPreference {
  if (!isDynamicRecord(input) || !isBoolean(input.desktopNotifications) || !isBoolean(input.messagePreview)) {
    throw new Error("Notification preference is required.");
  }
  return { desktopNotifications: input.desktopNotifications, messagePreview: input.messagePreview };
}

export function parseDynamicIslandPreference(input: unknown): DynamicIslandPreference {
  if (!isDynamicIslandPreference(input)) {
    throw new Error("Dynamic Island preference is required.");
  }
  return input;
}

export function parseDynamicIslandInteractive(input: unknown): SetDynamicIslandInteractiveInput {
  if (!isDynamicIslandInteractive(input)) {
    throw new Error("Dynamic Island interaction state is required.");
  }
  return input;
}

export function parseDynamicIslandPresentation(input: unknown): DynamicIslandPresentation {
  if (!isDynamicIslandPresentation(input)) throw new Error("Dynamic Island presentation is invalid.");
  return input;
}

export function parseDynamicIslandAction(input: unknown): DynamicIslandAction {
  if (isDynamicIslandAction(input)) return input;
  throw new Error("Dynamic Island action is invalid.");
}

export function parseBrowserTakeoverPage(input: unknown): BrowserTakeoverPage {
  if (isBrowserTakeoverPage(input)) return input;
  throw new Error("Browser takeover page is invalid.");
}

export function parseBrowserDockPresentation(input: unknown): BrowserDockPresentation | null {
  if (input === null || isBrowserDockPresentation(input)) return input;
  throw new Error("Browser dock presentation is invalid.");
}

export function parseBrowserDockAction(input: unknown): BrowserDockAction {
  if (isBrowserDockAction(input)) return input;
  throw new Error("Browser dock action is invalid.");
}

export function parseBrowserDockFrame(input: unknown): BrowserDockFrame {
  if (isBrowserDockFrame(input)) return input;
  throw new Error("Browser dock frame is invalid.");
}

export function parseAgentDockPresentation(input: unknown): AgentDockPresentation | null {
  if (input === null || isAgentDockPresentation(input)) return input;
  throw new Error("Agent dock presentation is invalid.");
}

export function parseAgentDockAction(input: unknown): AgentDockAction {
  if (isAgentDockAction(input)) return input;
  throw new Error("Agent dock action is invalid.");
}

export function parseAgentDockInteractive(input: unknown): SetAgentDockInteractiveInput {
  if (isAgentDockInteractive(input)) return input;
  throw new Error("Agent dock interaction state is required.");
}

export function parseAgentDockXWayland(input: unknown): SetAgentDockXWaylandInput {
  if (isAgentDockXWayland(input)) return input;
  throw new Error("Agent dock XWayland state is required.");
}

export function parseAgentDockInputRegion(input: unknown): AgentDockInputRect[] {
  if (isAgentDockInputRegion(input)) return input;
  throw new Error("Agent dock input region is invalid.");
}

export function parseDynamicIslandXWayland(input: unknown): SetAgentDockXWaylandInput {
  if (isAgentDockXWayland(input)) return input;
  throw new Error("Dynamic Island XWayland state is required.");
}

export function parseDynamicIslandInputRegion(input: unknown): AgentDockInputRect[] {
  if (isAgentDockInputRegion(input)) return input;
  throw new Error("Dynamic Island input region is invalid.");
}

export function parseAgentDockDragPhase(input: unknown): AgentDockDragPhase {
  if (isAgentDockDragPhase(input)) return input;
  throw new Error("Agent dock drag phase is invalid.");
}

export function parseMacPermission(input: unknown): MacPermissionId {
  if (input !== "screen-recording" && input !== "accessibility") {
    throw new Error("Unknown macOS permission.");
  }
  return input;
}

/** Each app once, in the order asked: macOS shows one prompt at a time. */
export function parseMacAutomationTargets(input: unknown): readonly MacAutomationTarget[] {
  if (!Array.isArray(input) || !input.every((target) => isOneOf(MAC_AUTOMATION_TARGETS, target))) {
    throw new Error("Unknown Apple app.");
  }
  return [...new Set(input)];
}

const SOCIAL_DESTINATIONS = [
  "threads",
  "instagram",
  "tiktok",
  "facebook",
  "linkedin",
  "reddit",
  "x-post",
  "threads-post",
  "linkedin-post",
  "reddit-post",
  "facebook-post",
  "instagram-post",
  "tiktok-post",
] as const satisfies readonly ExternalDestination[];

function isSocialDestination(input: unknown): input is (typeof SOCIAL_DESTINATIONS)[number] {
  return SOCIAL_DESTINATIONS.some((destination) => destination === input);
}

export function parseExternalDestination(input: unknown): ExternalDestination {
  if (
    input !== "agent-setup" &&
    input !== "claude-install" &&
    input !== "opencode-install" &&
    input !== "opencode-auth" &&
    input !== "feedback" &&
    input !== "report-problem" &&
    input !== "message" &&
    input !== "changelog" &&
    input !== "guides" &&
    input !== "discord" &&
    input !== "github" &&
    input !== "x" &&
    !isSocialDestination(input) &&
    input !== "grok-bot-export" &&
    input !== "hosted-server-contact" &&
    input !== "download" &&
    input !== "mac-screen-recording"
  ) {
    throw new Error("Unknown external destination.");
  }
  return input;
}

export function parseEmailCodeVerification(input: unknown): VerifyEmailCodeInput {
  if (!isObject(input)) throw new Error("Sign-in code details are required.");
  return {
    challengeId: requireString(input.challengeId, "challengeId", INPUT_LIMITS.identifier),
    code: requireString(input.code, "code", 32),
  };
}

export function parseProfileName(input: unknown): string {
  const validation = validateProfileName(requireString(input, "name", INPUT_LIMITS.accountName));
  if (validation.error) {
    throw new Error(`name must contain ${INPUT_LIMITS.profileNameMin} to ${INPUT_LIMITS.profileName} safe characters.`);
  }
  return validation.name;
}

/** The chat color of the account: a lower-case `#rrggbb`, or null for no chat color. */
export function parseChatColor(input: unknown): AvatarColor | null {
  if (input === null) return null;
  if (!isAvatarColor(input)) throw new Error("chatColor must be null or a lower-case #rrggbb color.");
  return input;
}

// The two marketplaces share query fields and validate their category filters at the boundary.
// `query` is truncated rather than rejected, which is the behaviour these channels have always had.
function parseMarketplaceQueryFields(input: DynamicRecord) {
  return {
    ...(isString(input.query) ? { query: input.query.slice(0, 100) } : {}),
    ...(input.featured === true ? { featured: true } : {}),
    ...(isString(input.cursor) ? { cursor: input.cursor } : {}),
    ...(isNumber(input.limit) ? { limit: input.limit } : {}),
  };
}

function parseMarketplaceSort<T extends string>(value: unknown, sorts: readonly T[], error: string): { sort?: T } {
  if (value === undefined) return {};
  if (!isOneOf(sorts, value)) throw new Error(error);
  return { sort: value };
}

const SKILL_SORTS = ["installs", "updated", "name"] as const satisfies readonly MarketplaceSkillSort[];

export function parseMarketplaceSkillQuery(input: unknown): MarketplaceSkillQuery {
  if (!isObject(input)) throw new Error("Invalid marketplace query.");
  const category = input.category;
  if (category !== undefined && !isSkillCategory(category)) throw new Error("Unknown skill category.");
  const verified = input.verified;
  if (verified !== undefined && !isBoolean(verified)) throw new Error("Invalid skill source filter.");
  return {
    ...parseMarketplaceQueryFields(input),
    ...parseMarketplaceSort(input.sort, SKILL_SORTS, "Unknown skill sort order."),
    ...(verified === undefined ? {} : { verified }),
    ...(category ? { category } : {}),
  };
}

export function parseMarketplaceAgentQuery(input: unknown): MarketplaceAgentQuery {
  if (!isObject(input)) throw new Error("Invalid agent marketplace query.");
  const category = input.category;
  if (category !== undefined && !isSkillCategory(category)) throw new Error("Unknown agent category.");
  const verified = input.verified;
  if (verified !== undefined && !isBoolean(verified)) throw new Error("Invalid agent source filter.");
  return {
    ...parseMarketplaceQueryFields(input),
    ...parseMarketplaceSort(input.sort, ["installs"] as const, "Unknown agent sort order."),
    ...(category ? { category } : {}),
    ...(verified === undefined ? {} : { verified }),
  };
}

export function parseSubmitSkill(input: unknown): SubmitSkillInput {
  if (!isObject(input) || !isSkillCategory(input.category)) throw new Error("Invalid skill submission.");
  return {
    draftId: requireString(input.draftId, "draftId"),
    ...creatorAvatarOption(input),
    category: input.category,
    icon: parseAvatarImage(input.icon),
    ...(input.skillId === undefined ? {} : { skillId: requireString(input.skillId, "skillId") }),
  };
}

/** A skill id: a Marketplace id, or a GitHub id, which names a repository folder and can be long. */
export function requireSkillId(value: unknown): string {
  return requireString(value, "skillId", GITHUB_SKILL_ID_MAX_LENGTH);
}

export function parseInstallSkill(input: unknown): InstallSkillInput {
  if (!isObject(input)) throw new Error("Invalid skill installation.");
  return {
    agentId: requireString(input.agentId, "agentId"),
    skillId: requireSkillId(input.skillId),
    ...(input.versionId === undefined ? {} : { versionId: requireString(input.versionId, "versionId") }),
    ...(input.replaceModified === true ? { replaceModified: true } : {}),
  };
}

export function parseUninstallSkill(input: unknown): UninstallSkillInput {
  if (!isObject(input)) throw new Error("Invalid skill removal.");
  return {
    agentId: requireString(input.agentId, "agentId"),
    skillId: requireSkillId(input.skillId),
    ...(input.removeModified === true ? { removeModified: true } : {}),
  };
}

export function parseSetEnabledSkill(input: unknown): SetEnabledSkillInput {
  if (!isObject(input)) throw new Error("Invalid skill enablement.");
  const enabled = optionalBoolean(input.enabled, "enabled");
  if (enabled === undefined) throw new Error("Invalid skill enablement.");
  return {
    agentId: requireString(input.agentId, "agentId"),
    skillId: requireSkillId(input.skillId),
    enabled,
  };
}

export function parsePublishHostedSite(input: unknown): PublishHostedSiteInput {
  if (!isObject(input)) throw new Error("Invalid site publication.");
  const spaFallback = optionalBoolean(input.spaFallback, "spaFallback");
  return {
    sourcePath: requireString(input.sourcePath, "sourcePath", INPUT_LIMITS.path),
    title: requireString(input.title, "title", 120),
    description: requireString(input.description, "description", 500),
    ...(spaFallback !== undefined ? { spaFallback } : {}),
  };
}

export function parseReplaceHostedSite(input: unknown): ReplaceHostedSiteInput {
  if (!isObject(input)) throw new Error("Invalid site replacement.");
  const spaFallback = optionalBoolean(input.spaFallback, "spaFallback");
  return {
    siteId: requireString(input.siteId, "siteId", INPUT_LIMITS.identifier),
    sourcePath: requireString(input.sourcePath, "sourcePath", INPUT_LIMITS.path),
    title: requireString(input.title, "title", 120),
    description: requireString(input.description, "description", 500),
    ...(spaFallback !== undefined ? { spaFallback } : {}),
  };
}

export function parseDeleteHostedSite(input: unknown): DeleteHostedSiteInput {
  if (!isObject(input)) throw new Error("Invalid site deletion.");
  return { siteId: requireString(input.siteId, "siteId", INPUT_LIMITS.identifier) };
}

export function parseSubmitMarketplaceAgent(input: unknown): SubmitMarketplaceAgentInput {
  if (!isObject(input)) throw new Error("Invalid agent submission.");
  const category = input.category;
  if (category !== undefined && !isSkillCategory(category)) throw new Error("Unknown agent category.");
  return {
    agentId: requireString(input.agentId, "agentId"),
    ...(input.listingId === undefined ? {} : { listingId: requireString(input.listingId, "listingId") }),
    ...(category ? { category } : {}),
    ...creatorAvatarOption(input),
  };
}

export function parseInstallMarketplaceAgent(input: unknown): InstallMarketplaceAgentInput {
  if (!isObject(input)) throw new Error("Invalid agent installation.");
  return {
    listingId: requireString(input.listingId, "listingId"),
    ...(input.agentId === undefined
      ? {}
      : { agentId: requireString(input.agentId, "agentId", INPUT_LIMITS.identifier) }),
    timezone: requireString(input.timezone, "timezone", 255),
    receiptId: requireString(input.receiptId, "receiptId", INPUT_LIMITS.identifier),
  };
}

function creatorAvatarOption(input: DynamicRecord): { showCreatorAvatar?: boolean } {
  const showCreatorAvatar = optionalBoolean(input.showCreatorAvatar, "showCreatorAvatar");
  return showCreatorAvatar === undefined ? {} : { showCreatorAvatar };
}

export function parseDynamicIslandPublishWake(input: unknown): { token: number; delayMs: number } {
  if (
    !isDynamicRecord(input) ||
    typeof input.token !== "number" ||
    !Number.isSafeInteger(input.token) ||
    typeof input.delayMs !== "number" ||
    !Number.isFinite(input.delayMs) ||
    input.delayMs < 0 ||
    input.delayMs > 60_000
  )
    throw new Error("Dynamic Island publish wake is invalid.");
  return { token: input.token, delayMs: input.delayMs };
}

export function parseAgentDockExtent(input: unknown) {
  if (isAgentDockExtent(input)) return input;
  throw new Error("Agent dock extent is invalid.");
}

export function parseDeleteLibrarySkills(input: unknown): { skillIds: string[] } {
  if (
    !isDynamicRecord(input) ||
    !Array.isArray(input.skillIds) ||
    input.skillIds.length > 100 ||
    !input.skillIds.every((id) => typeof id === "string" && id.length > 0)
  )
    throw new Error("Invalid library skills.");
  return { skillIds: input.skillIds };
}

const CRM_STUDIO_REASONS: readonly CrmStudioReason[] = [
  "unreachable",
  "wrong-service",
  "timeout",
  "port-in-use",
  "storage-full",
  "data-unreadable",
  "license-expired",
  "unknown",
];

const CRM_STUDIO_STAGE_FILTERS: readonly CrmStudioStageFilter[] = [
  "all",
  "cold",
  "warm",
  "hot",
  "tunda",
  "blokir",
  "invalid",
];

const CRM_STUDIO_UUID = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/u;

/**
 * The lead table filter the renderer names: one stage word and one campaign
 * id or null. Anything else is refused before dispatch, so SQL text can
 * never ride in as a filter value.
 */
export function parseCrmStudioLeadsInput(input: unknown): CrmStudioLeadsInput {
  if (!isDynamicRecord(input)) throw new Error("Invalid CRM Studio leads filter.");
  const keys = Object.keys(input).sort();
  if (keys.length !== 2 || keys[0] !== "campaignId" || keys[1] !== "stage") {
    throw new Error("Invalid CRM Studio leads filter.");
  }
  const stage = CRM_STUDIO_STAGE_FILTERS.find((candidate) => candidate === input.stage);
  if (!stage) throw new Error("Invalid CRM Studio stage filter.");
  if (input.campaignId !== null && (typeof input.campaignId !== "string" || !CRM_STUDIO_UUID.test(input.campaignId))) {
    throw new Error("Invalid CRM Studio campaign filter.");
  }
  return { stage, campaignId: input.campaignId };
}

/** The lead the renderer names, by id only. */
export function parseCrmStudioLeadInput(input: unknown): CrmStudioLeadInput {
  if (!isDynamicRecord(input)) throw new Error("Invalid CRM Studio lead.");
  const keys = Object.keys(input);
  if (keys.length !== 1 || keys[0] !== "leadId") throw new Error("Invalid CRM Studio lead.");
  if (typeof input.leadId !== "string" || !CRM_STUDIO_UUID.test(input.leadId)) {
    throw new Error("Invalid CRM Studio lead.");
  }
  return { leadId: input.leadId };
}

const CRM_STUDIO_STAGES: readonly CrmStudioStage[] = ["cold", "warm", "hot", "tunda", "blokir"];
const CRM_STUDIO_STAGE_REASONS: readonly CrmStudioStageReason[] = [
  "asked-to-stop",
  "wrong-number",
  "not-interested",
  "asked-later",
  "busy-now",
  "waiting-decision",
  "other",
];

function exactInputKeys(input: DynamicRecord, keys: readonly string[], label: string): void {
  const found = Object.keys(input).sort();
  const wanted = [...keys].sort();
  if (found.length !== wanted.length || found.some((key, index) => key !== wanted[index])) {
    throw new Error(label);
  }
}

function crmUuid(value: unknown, label: string): string {
  if (typeof value !== "string" || !CRM_STUDIO_UUID.test(value)) throw new Error(label);
  return value;
}

/** One stage change: a lead id, one stage word, and one fixed reason or null. */
export function parseCrmStudioSetStageInput(input: unknown): CrmStudioSetStageInput {
  if (!isDynamicRecord(input)) throw new Error("Invalid CRM Studio stage change.");
  exactInputKeys(input, ["leadId", "stage", "reason"], "Invalid CRM Studio stage change.");
  const stage = CRM_STUDIO_STAGES.find((candidate) => candidate === input.stage);
  if (!stage) throw new Error("Invalid CRM Studio stage change.");
  const reason =
    input.reason === null ? null : CRM_STUDIO_STAGE_REASONS.find((candidate) => candidate === input.reason);
  if (reason === undefined) throw new Error("Invalid CRM Studio stage change.");
  return { leadId: crmUuid(input.leadId, "Invalid CRM Studio stage change."), stage, reason };
}

/** One segment change: a lead id and a segment id. Nothing else. */
export function parseCrmStudioLeadSegmentInput(input: unknown): CrmStudioLeadSegmentInput {
  if (!isDynamicRecord(input)) throw new Error("Invalid CRM Studio segment change.");
  exactInputKeys(input, ["leadId", "segmentId"], "Invalid CRM Studio segment change.");
  return {
    leadId: crmUuid(input.leadId, "Invalid CRM Studio segment change."),
    segmentId: crmUuid(input.segmentId, "Invalid CRM Studio segment change."),
  };
}

/** One draft action: a draft id. Nothing else. */
export function parseCrmStudioDraftInput(input: unknown): CrmStudioDraftInput {
  if (!isDynamicRecord(input)) throw new Error("Invalid CRM Studio draft action.");
  exactInputKeys(input, ["draftId"], "Invalid CRM Studio draft action.");
  return { draftId: crmUuid(input.draftId, "Invalid CRM Studio draft action.") };
}

/** One queued job to cancel: a job id. Nothing else. */
export function parseCrmCancelJobInput(input: unknown): CrmCancelJobInput {
  if (!isDynamicRecord(input)) throw new Error("Invalid CRM job cancel.");
  exactInputKeys(input, ["jobId"], "Invalid CRM job cancel.");
  return { jobId: crmUuid(input.jobId, "Invalid CRM job cancel.") };
}

/** Plan batches: a campaign id and a batch size from 1 to 100. Nothing else. */
export function parseCrmPlanBatchesInput(input: unknown): CrmPlanBatchesInput {
  if (!isDynamicRecord(input)) throw new Error("Invalid CRM batch plan.");
  exactInputKeys(input, ["campaignId", "batchSize"], "Invalid CRM batch plan.");
  const batchSize = input.batchSize;
  if (typeof batchSize !== "number" || !Number.isInteger(batchSize) || batchSize < 1 || batchSize > 100) {
    throw new Error("Invalid CRM batch plan.");
  }
  return { campaignId: crmUuid(input.campaignId, "Invalid CRM batch plan."), batchSize };
}

/** One batch action: a campaign id. Nothing else. */
export function parseCrmBatchActionInput(input: unknown): CrmBatchActionInput {
  if (!isDynamicRecord(input)) throw new Error("Invalid CRM batch action.");
  exactInputKeys(input, ["campaignId"], "Invalid CRM batch action.");
  return { campaignId: crmUuid(input.campaignId, "Invalid CRM batch action.") };
}

/** Kill switch: a campaign id and one boolean. Nothing else. */
export function parseCrmKillSwitchInput(input: unknown): CrmKillSwitchInput {
  if (!isDynamicRecord(input)) throw new Error("Invalid CRM kill switch.");
  exactInputKeys(input, ["campaignId", "on"], "Invalid CRM kill switch.");
  if (typeof input.on !== "boolean") throw new Error("Invalid CRM kill switch.");
  return { campaignId: crmUuid(input.campaignId, "Invalid CRM kill switch."), on: input.on };
}

const CRM_POSTING_CHANNELS: readonly CrmPostingChannel[] = ["threads", "telegram", "whatsapp"];

function postingText(value: unknown, max: number, label: string): string {
  if (typeof value !== "string" || value.trim().length === 0 || value.length > max) {
    throw new Error(label);
  }
  return value;
}

function postingMedia(value: unknown): string | null {
  if (value === null) return null;
  if (typeof value !== "string" || value.length === 0 || value.length > 200) {
    throw new Error("Invalid CRM posting media.");
  }
  // A media file name only. No path, no upload in this phase.
  if (/[/\\]/.test(value) || value.includes("..")) throw new Error("Invalid CRM posting media.");
  return value;
}

function postingTime(value: unknown): string {
  if (typeof value !== "string" || value.length > 64 || Number.isNaN(Date.parse(value))) {
    throw new Error("Invalid CRM posting time.");
  }
  return new Date(value).toISOString();
}

/** One scheduled post create. Exact fields, phase 1 channels only. */
export function parseCrmPostingInput(input: unknown): CrmPostingInput {
  if (!isDynamicRecord(input)) throw new Error("Invalid CRM posting.");
  exactInputKeys(input, ["channel", "target", "body", "mediaName", "publishAt", "approve"], "Invalid CRM posting.");
  const channel = CRM_POSTING_CHANNELS.find((name) => name === input.channel);
  if (!channel) throw new Error("Invalid CRM posting channel.");
  if (typeof input.approve !== "boolean") throw new Error("Invalid CRM posting approve.");
  return {
    channel,
    target: postingText(input.target, 200, "Invalid CRM posting target."),
    body: postingText(input.body, 4000, "Invalid CRM posting body."),
    mediaName: postingMedia(input.mediaName),
    publishAt: postingTime(input.publishAt),
    approve: input.approve,
  };
}

/** One scheduled post edit. Exact fields. */
export function parseCrmPostingUpdateInput(input: unknown): CrmPostingUpdateInput {
  if (!isDynamicRecord(input)) throw new Error("Invalid CRM posting update.");
  exactInputKeys(input, ["id", "target", "body", "mediaName", "publishAt"], "Invalid CRM posting update.");
  return {
    id: crmUuid(input.id, "Invalid CRM posting update."),
    target: postingText(input.target, 200, "Invalid CRM posting target."),
    body: postingText(input.body, 4000, "Invalid CRM posting body."),
    mediaName: postingMedia(input.mediaName),
    publishAt: postingTime(input.publishAt),
  };
}

/** One scheduled post id. Nothing else. */
export function parseCrmPostingIdInput(input: unknown): CrmPostingIdInput {
  if (!isDynamicRecord(input)) throw new Error("Invalid CRM posting id.");
  exactInputKeys(input, ["id"], "Invalid CRM posting id.");
  return { id: crmUuid(input.id, "Invalid CRM posting id.") };
}

/** The shared send gate: global kill switch and daily cap. */
export function parseCrmSendGateInput(input: unknown): CrmSendGateInput {
  if (!isDynamicRecord(input)) throw new Error("Invalid CRM send gate.");
  exactInputKeys(input, ["killSwitch", "capHarian"], "Invalid CRM send gate.");
  if (typeof input.killSwitch !== "boolean") throw new Error("Invalid CRM send gate.");
  const cap = input.capHarian;
  if (typeof cap !== "number" || !Number.isInteger(cap) || cap < 0 || cap > 100000) {
    throw new Error("Invalid CRM send gate cap.");
  }
  return { killSwitch: input.killSwitch, capHarian: cap };
}

/**
 * Force scrape settings: the explicit choice and the manual interval.
 * The interval is null for random per request, or a polite manual value
 * from 2000 to 60000 milliseconds. Anything more aggressive is refused.
 */
export function parseCrmScrapeSettingsInput(input: unknown): CrmScrapeSettingsInput {
  if (!isDynamicRecord(input)) throw new Error("Invalid CRM scrape settings.");
  exactInputKeys(input, ["forceEnabled", "forceConfirmed", "intervalMs"], "Invalid CRM scrape settings.");
  if (typeof input.forceEnabled !== "boolean" || typeof input.forceConfirmed !== "boolean") {
    throw new Error("Invalid CRM scrape settings.");
  }
  if (input.forceEnabled && !input.forceConfirmed) throw new Error("Invalid CRM scrape settings.");
  const interval = input.intervalMs;
  if (
    interval !== null &&
    (typeof interval !== "number" || !Number.isInteger(interval) || interval < 2000 || interval > 60000)
  ) {
    throw new Error("Invalid CRM scrape settings.");
  }
  return { forceEnabled: input.forceEnabled, forceConfirmed: input.forceConfirmed, intervalMs: interval };
}

const CRM_CREDENTIAL_SOURCES: readonly CrmScrapeCredentialSource[] = [
  "maps",
  "telegram",
  "facebook",
  "instagram",
  "apify",
];
const CRM_ALL_SCRAPE_SOURCES: readonly CrmScrapeSource[] = [
  "maps",
  "wa_group",
  "fb_group",
  "tg_group",
  "telegram",
  "instagram",
  "threads",
  "tiktok",
  "facebook",
];

function credentialSource(value: unknown): CrmScrapeCredentialSource {
  const source = CRM_CREDENTIAL_SOURCES.find((candidate) => candidate === value);
  if (!source) throw new Error("Invalid CRM scrape credential.");
  return source;
}

/**
 * One credential save from the local form. The secret is bounded and goes
 * one way into the sealed store. Actor ids are bounded names with no slash,
 * so a form value can never become a path or a URL.
 */
export function parseCrmScrapeCredentialInput(input: unknown): CrmScrapeCredentialInput {
  if (!isDynamicRecord(input)) throw new Error("Invalid CRM scrape credential.");
  exactInputKeys(input, ["source", "secret", "accountId", "actors"], "Invalid CRM scrape credential.");
  const source = credentialSource(input.source);
  if (typeof input.secret !== "string" || input.secret.trim().length < 8 || input.secret.length > 512) {
    throw new Error("Invalid CRM scrape credential.");
  }
  if (input.accountId !== null && (typeof input.accountId !== "string" || input.accountId.length > 128)) {
    throw new Error("Invalid CRM scrape credential.");
  }
  let actors: Partial<Record<CrmScrapeSource, string>> | null = null;
  if (input.actors !== null) {
    if (source !== "apify" || !isDynamicRecord(input.actors)) throw new Error("Invalid CRM scrape credential.");
    actors = {};
    for (const [key, value] of Object.entries(input.actors)) {
      const scrapeSource = CRM_ALL_SCRAPE_SOURCES.find((candidate) => candidate === key);
      if (!scrapeSource || typeof value !== "string" || !/^[A-Za-z0-9][A-Za-z0-9._~-]{0,127}$/u.test(value)) {
        throw new Error("Invalid CRM scrape credential.");
      }
      actors[scrapeSource] = value;
    }
  }
  return { source, secret: input.secret, accountId: input.accountId, actors };
}

/** One credential delete or test: a source name only. Nothing else. */
export function parseCrmScrapeCredentialSourceInput(input: unknown): CrmScrapeCredentialDeleteInput {
  if (!isDynamicRecord(input)) throw new Error("Invalid CRM scrape credential.");
  exactInputKeys(input, ["source"], "Invalid CRM scrape credential.");
  return { source: credentialSource(input.source) };
}

/** The recovery reason the renderer names. Anything else is refused before dispatch. */
export function parseCrmStudioReason(input: unknown): CrmStudioReason {
  const reason = CRM_STUDIO_REASONS.find((candidate) => candidate === input);
  if (!reason) throw new Error("Invalid CRM Studio recovery reason.");
  return reason;
}
