import type {
  AccountDeletionStatus,
  AccountSession,
  AppAppearancePreference,
  AppInfo,
  ApprovalAutomationPreference,
  AppSetupState,
  AppThemePalette,
  CentralAuthState,
  MobileConnectedDevice,
  NotificationOpenedEvent,
  UpdateStatus,
  WorkflowNotificationOpenedEvent,
} from "@openbot/contracts/ipc";
import { describe, expect, it } from "vitest";
import {
  decodeAccountDeletionStatus,
  decodeAccountSessions,
  decodeAnalyticsPreference,
  decodeAppAppearancePreference,
  decodeAppBehaviorPreference,
  decodeAppInfo,
  decodeAppLanguagePreference,
  decodeApprovalAutomationPreference,
  decodeAppSetupState,
  decodeBillingPlanChangePreview,
  decodeBillingState,
  decodeCentralAuthState,
  decodeChatWindowTargets,
  decodeCrmBatchActionResult,
  decodeCrmBatchesStatus,
  decodeCrmCancelJobResult,
  decodeCrmJobsStatus,
  decodeCrmLicenceSaveResult,
  decodeCrmLicenceStatus,
  decodeCrmMcpPluginsStatus,
  decodeCrmMigrationStatus,
  decodeCrmPaymentApplications,
  decodeCrmPlanBatchesResult,
  decodeCrmPostingResult,
  decodeCrmPostingStatus,
  decodeCrmResetScrapeResult,
  decodeCrmRunTundaSweepResult,
  decodeCrmScrapeAllResult,
  decodeCrmScrapeCredentialSaveResult,
  decodeCrmScrapeCredentialsStatus,
  decodeCrmScrapeCredentialTestResult,
  decodeCrmScrapeResetStatus,
  decodeCrmScrapeSettingsStatus,
  decodeCrmStudioActionResult,
  decodeCrmStudioLeadDetail,
  decodeCrmStudioLeads,
  decodeCrmStudioOverview,
  decodeCrmTundaSweepStatus,
  decodeCrmWhatsappLinkStatus,
  decodeCustomAgentResult,
  decodeCustomAgents,
  decodeCustomAgentUsage,
  decodeCustomServerCheckoutResult,
  decodeDetectedModelServers,
  decodeDiscoverModelsResult,
  decodeHostedServer,
  decodeInstalledFonts,
  decodeMobileConnectedDevices,
  decodeMobileConnectTicket,
  decodeNotificationOpenedEvent,
  decodeNotificationPreference,
  decodePendingMarketplaceListing,
  decodeProviderDetectionSettings,
  decodeSentMessageStats,
  decodeUpdatePreference,
  decodeUpdateStatus,
  decodeVoiceServerProbe,
  decodeVoiceServerSettings,
  decodeWorkflowNotificationOpenedEvent,
} from "./app-decoding";

const omarchyPalette = {
  id: "omarchy",
  name: "Omarchy",
  scheme: "dark",
  colors: {
    canvas: "#1a1b26",
    frame: "#13141c",
    sidebar: "#13141c",
    surface: "#24283b",
    text: "#a9b1d6",
    textMuted: "#565f89",
    border: "#414868",
    accent: "#7aa2f7",
    accentForeground: "#1a1b26",
    success: "#9ece6a",
    warning: "#e0af68",
    danger: "#f7768e",
  },
} satisfies AppThemePalette;

const updateStatus = {
  phase: "downloading",
  currentVersion: "1.0.0",
  availableVersion: "1.1.0",
  progress: 40,
  checkedAt: "2026-09-23T10:00:00.000Z",
  message: null,
  errorCode: null,
} satisfies UpdateStatus;

const detectedServer = {
  id: "ollama",
  name: "Ollama",
  baseUrl: "http://127.0.0.1:11434/v1",
  models: [{ id: "qwen3" }],
};

const customAgent = {
  id: "goose",
  name: "Goose",
  command: "goose",
  args: ["acp"],
  envNames: ["OPENAI_API_KEY"],
  usagePrompt: null,
  resolvedCommand: "/opt/homebrew/bin/goose",
};

const codeSent = {
  status: "code_sent",
  challengeId: "challenge-1",
  email: "user@example.com",
  expiresAt: 2,
  resendAvailableAt: 1,
} satisfies CentralAuthState;

const voiceServer = {
  address: "http://studio.local:8000/v1",
  hasApiKey: true,
  routes: {
    dictation: true,
    speech: false,
    transcriptionModel: "Systran/faster-whisper-large-v3",
    speechModel: null,
    voice: null,
  },
};

const valid: [string, (value: unknown) => unknown, unknown][] = [
  ["an opened custom server checkout", decodeCustomServerCheckoutResult, { opened: true }],
  ["a custom server checkout with no link", decodeCustomServerCheckoutResult, { opened: false }],
  [
    "app behavior with a quit guard",
    decodeAppBehaviorPreference,
    {
      launchAtLogin: true,
      keepRunningInBackground: false,
      keepAwake: null,
      keepAwakeOnBattery: null,
      quitGuard: "always",
      useGpu: false,
      useGpuAtStart: true,
    },
  ],
  [
    "app behavior with no quit guard",
    decodeAppBehaviorPreference,
    {
      launchAtLogin: true,
      keepRunningInBackground: false,
      keepAwake: null,
      keepAwakeOnBattery: null,
      quitGuard: null,
      useGpu: null,
      useGpuAtStart: null,
    },
  ],
  ["a voice server", decodeVoiceServerSettings, voiceServer],
  ["no voice server", decodeVoiceServerSettings, null],
  [
    "a voice server test that found models",
    decodeVoiceServerProbe,
    { ok: true, models: { transcription: ["whisper-1"], speech: ["kokoro"], voices: ["af_heart"] } },
  ],
  [
    "a voice server test that failed",
    decodeVoiceServerProbe,
    { ok: false, field: "apiKey", message: "studio.local:8000 refused the API key." },
  ],
  [
    "app info",
    decodeAppInfo,
    { name: "OpenBot", version: "1.0.0", platform: "darwin", variant: "dev" } satisfies AppInfo,
  ],
  [
    "app info with an install ID",
    decodeAppInfo,
    {
      name: "OpenBot",
      version: "1.0.0",
      platform: "darwin",
      variant: "production",
      analyticsInstallId: "install-0b5c7c9e-8d55-4a3f-9d0e-2f7c1a6b4e21",
    } satisfies AppInfo,
  ],
  [
    "app info drawn on the CPU",
    decodeAppInfo,
    {
      name: "OpenBot",
      version: "1.0.0",
      platform: "linux",
      variant: "production",
      softwareRendering: true,
    } satisfies AppInfo,
  ],
  [
    "app info on a Mac set to a 24-hour clock",
    decodeAppInfo,
    {
      name: "OpenBot",
      version: "1.0.0",
      platform: "darwin",
      variant: "production",
      hourCycle: "h23",
    } satisfies AppInfo,
  ],
  ["sent message stats", decodeSentMessageStats, { firstSentAt: "2026-11-01T09:30:00.000Z", sentCount: 12 }],
  ["sent message stats before the first message", decodeSentMessageStats, { firstSentAt: null, sentCount: 0 }],
  [
    "setup state",
    decodeAppSetupState,
    { completed: true, preferredProvider: "codex", preferredModel: null } satisfies AppSetupState,
  ],
  ["analytics preference", decodeAnalyticsPreference, { enabled: false }],
  [
    "approval automation",
    decodeApprovalAutomationPreference,
    {
      defaultAutoApprove: true,
      autoApproveOverrides: { "agent-1": false },
    } satisfies ApprovalAutomationPreference,
  ],
  ["language preference", decodeAppLanguagePreference, { language: "fr" }],
  [
    "appearance preference",
    decodeAppAppearancePreference,
    {
      appearance: "light",
      transparentWindow: true,
      palette: null,
      palettes: [],
      chatBackgroundLight: null,
      chatBackgroundDark: null,
      interfaceFont: null,
      codeFont: null,
    } satisfies AppAppearancePreference,
  ],
  [
    "appearance preference with a theme palette",
    decodeAppAppearancePreference,
    {
      appearance: "dark",
      transparentWindow: false,
      palette: "omarchy",
      palettes: [omarchyPalette],
      chatBackgroundLight: null,
      chatBackgroundDark: null,
      interfaceFont: null,
      codeFont: null,
    },
  ],
  [
    "appearance preference with a chat background for each scheme",
    decodeAppAppearancePreference,
    {
      appearance: "system",
      transparentWindow: false,
      palette: null,
      palettes: [],
      chatBackgroundLight: "#f1f2ff",
      chatBackgroundDark: "#162232",
      interfaceFont: null,
      codeFont: null,
    } satisfies AppAppearancePreference,
  ],
  [
    "appearance preference with an interface font and a code font",
    decodeAppAppearancePreference,
    {
      appearance: "dark",
      transparentWindow: false,
      palette: null,
      palettes: [],
      chatBackgroundLight: null,
      chatBackgroundDark: null,
      interfaceFont: "Noto Sans Arabic",
      codeFont: "JetBrains Mono",
    } satisfies AppAppearancePreference,
  ],
  ["installed fonts", decodeInstalledFonts, ["Al Bayan", "DejaVu Sans", "Noto Kufi Arabic"]],
  ["signed out", decodeCentralAuthState, { status: "signed_out" } satisfies CentralAuthState],
  [
    "signed out after a keyring change",
    decodeCentralAuthState,
    { status: "signed_out", reason: "keyring_changed" } satisfies CentralAuthState,
  ],
  ["code sent", decodeCentralAuthState, codeSent],
  [
    "code sent with every option",
    decodeCentralAuthState,
    {
      ...codeSent,
      developmentCode: "123456",
      issue: { code: "rate_limited", message: "Wait.", retryAfterSeconds: 30 },
    } satisfies CentralAuthState,
  ],
  [
    "signed in",
    decodeCentralAuthState,
    {
      status: "signed_in",
      user: { id: "user-1", email: "user@example.com", name: null, avatarUrl: null },
    } satisfies CentralAuthState,
  ],
  [
    "signed in with an analytics answer",
    decodeCentralAuthState,
    {
      status: "signed_in",
      user: { id: "user-1", email: "user@example.com", name: null, avatarUrl: null, analyticsEnabled: true },
    } satisfies CentralAuthState,
  ],
  [
    "signed in with a chat color",
    decodeCentralAuthState,
    {
      status: "signed_in",
      user: { id: "user-1", email: "user@example.com", name: null, avatarUrl: null, chatColor: "#3b82f6" },
    } satisfies CentralAuthState,
  ],
  [
    "signed in with no chat color",
    decodeCentralAuthState,
    {
      status: "signed_in",
      user: { id: "user-1", email: "user@example.com", name: null, avatarUrl: null, chatColor: null },
    } satisfies CentralAuthState,
  ],
  [
    "account error",
    decodeCentralAuthState,
    { status: "error", issue: { code: "offline", message: "No network." } } satisfies CentralAuthState,
  ],
  [
    "account error with an email suggestion",
    decodeCentralAuthState,
    {
      status: "error",
      issue: { code: "invalid_email", message: "Enter a valid email address.", suggestion: "ada@gmail.com" },
    } satisfies CentralAuthState,
  ],
  ["Mobile Connect ticket", decodeMobileConnectTicket, { qrData: "openbot://mobile-connect", expiresAt: 1 }],
  [
    "connected devices",
    decodeMobileConnectedDevices,
    [
      { sessionId: "session-1", name: "Phone", platform: "ios", connectedAt: 1, lastActiveAt: 2, via: "link" },
    ] satisfies MobileConnectedDevice[],
  ],
  [
    "account sessions",
    decodeAccountSessions,
    [
      { sessionId: "session-1", name: "Mac", kind: "desktop", current: true, connectedAt: 1, lastActiveAt: 2 },
    ] satisfies AccountSession[],
  ],
  [
    "an account deletion that is not scheduled",
    decodeAccountDeletionStatus,
    { scheduledAt: null, blockers: { paidPlans: 1, sharedServers: 0 } } satisfies AccountDeletionStatus,
  ],
  [
    "a scheduled account deletion",
    decodeAccountDeletionStatus,
    { scheduledAt: 1_800_000_000_000, blockers: { paidPlans: 0, sharedServers: 0 } } satisfies AccountDeletionStatus,
  ],
  ["update status", decodeUpdateStatus, updateStatus],
  ["host-managed update status", decodeUpdateStatus, { ...updateStatus, managedByHost: true } satisfies UpdateStatus],
  [
    "update status with a staged release",
    decodeUpdateStatus,
    { ...updateStatus, phase: "up-to-date", stagedVersion: "0.68.0" } satisfies UpdateStatus,
  ],
  [
    "update status below the minimum version",
    decodeUpdateStatus,
    { ...updateStatus, phase: "downloading", requiredVersion: "0.70.0" } satisfies UpdateStatus,
  ],
  [
    "update preference",
    decodeUpdatePreference,
    { autoDownload: true, allowRemoteUpdates: true, autoInstall: false, earlyAccess: true },
  ],
  ["notification preference", decodeNotificationPreference, { desktopNotifications: true, messagePreview: false }],
  [
    "opened notification",
    decodeNotificationOpenedEvent,
    { serverId: "local", agentId: "agent-1", threadId: null } satisfies NotificationOpenedEvent,
  ],
  [
    "opened channel notification",
    decodeNotificationOpenedEvent,
    { serverId: "local", agentId: "agent-1", threadId: null, channelId: "channel-1" } satisfies NotificationOpenedEvent,
  ],
  [
    "opened workflow notification",
    decodeWorkflowNotificationOpenedEvent,
    { serverId: "local", workflowId: "workflow-1" } satisfies WorkflowNotificationOpenedEvent,
  ],
  ["chat windows", decodeChatWindowTargets, [{ serverId: "local", agentId: "agent-1" }]],
  ["detected model servers", decodeDetectedModelServers, [detectedServer]],
  ["custom agents", decodeCustomAgents, [customAgent, { ...customAgent, id: "qwen", resolvedCommand: null }]],
  ["a custom agent with a usage prompt", decodeCustomAgents, [{ ...customAgent, usagePrompt: "/usage" }]],
  [
    "a registry install result with no usage prompt",
    decodeCustomAgentResult,
    {
      agents: [Object.fromEntries(Object.entries(customAgent).filter(([key]) => key !== "usagePrompt"))],
      restart: "not-running",
    },
  ],
  ["custom agent usage", decodeCustomAgentUsage, [{ id: "devin", text: "Plan: Pro\n42% left" }]],
  ["a model list", decodeDiscoverModelsResult, { models: [{ id: "qwen3" }] }],
  [
    "detection settings",
    decodeProviderDetectionSettings,
    { enabled: true, addresses: ["http://192.168.1.20:11434/v1"], folders: ["~/bin"], hiddenIds: [] },
  ],
];

const malformed: [string, (value: unknown) => unknown, unknown][] = [
  ["a custom server checkout without a result", decodeCustomServerCheckoutResult, {}],
  ["a custom server checkout with a text result", decodeCustomServerCheckoutResult, { opened: "yes" }],
  [
    "an unknown quit guard",
    decodeAppBehaviorPreference,
    {
      launchAtLogin: true,
      keepRunningInBackground: false,
      keepAwake: null,
      keepAwakeOnBattery: null,
      quitGuard: "sometimes",
    },
  ],
  [
    "a missing quit guard",
    decodeAppBehaviorPreference,
    { launchAtLogin: true, keepRunningInBackground: false, keepAwake: null, keepAwakeOnBattery: null },
  ],
  [
    "a GPU choice that is not a switch",
    decodeAppBehaviorPreference,
    {
      launchAtLogin: true,
      keepRunningInBackground: false,
      keepAwake: null,
      keepAwakeOnBattery: null,
      quitGuard: null,
      useGpu: "off",
      useGpuAtStart: true,
    },
  ],
  ["sent message stats with a negative count", decodeSentMessageStats, { firstSentAt: null, sentCount: -1 }],
  [
    "app info with an install ID that is not text",
    decodeAppInfo,
    { name: "OpenBot", version: "1.0.0", platform: "darwin", variant: "production", analyticsInstallId: 1 },
  ],
  [
    "app info with a software rendering flag that is not a boolean",
    decodeAppInfo,
    { name: "OpenBot", version: "1.0.0", platform: "linux", variant: "production", softwareRendering: "yes" },
  ],
  [
    "app info with an unknown hour cycle",
    decodeAppInfo,
    { name: "OpenBot", version: "1.0.0", platform: "darwin", variant: "production", hourCycle: "h24" },
  ],
  [
    "app info with an unknown agent dock screen support",
    decodeAppInfo,
    { name: "OpenBot", version: "1.0.0", platform: "linux", variant: "production", aboveAppsSupport: "no-composer" },
  ],
  [
    "app info with a Dynamic Island availability that is not a boolean",
    decodeAppInfo,
    { name: "OpenBot", version: "1.0.0", platform: "linux", variant: "production", dynamicIslandUnavailable: "yes" },
  ],
  ["a voice server with its key", decodeVoiceServerSettings, { ...voiceServer, apiKey: "sk-secret" }],
  [
    "a voice server that dictates with no model",
    decodeVoiceServerSettings,
    { ...voiceServer, routes: { ...voiceServer.routes, transcriptionModel: null } },
  ],
  [
    "a voice server that speaks with no voice",
    decodeVoiceServerSettings,
    { ...voiceServer, routes: { ...voiceServer.routes, speech: true, speechModel: "kokoro", voice: null } },
  ],
  ["a voice server test with an unknown field", decodeVoiceServerProbe, { ok: false, field: "model", message: "" }],
  [
    "a voice server test with an empty model",
    decodeVoiceServerProbe,
    { ok: true, models: { transcription: [""], speech: [], voices: [] } },
  ],
  [
    "app info on an unknown platform",
    decodeAppInfo,
    { name: "OpenBot", version: "1", platform: "aix", variant: "dev" },
  ],
  [
    "setup state with an unknown provider",
    decodeAppSetupState,
    { completed: true, preferredProvider: "other", preferredModel: null },
  ],
  ["analytics preference without a switch", decodeAnalyticsPreference, {}],
  ["approval automation without overrides", decodeApprovalAutomationPreference, { defaultAutoApprove: true }],
  ["language preference with an unknown tag", decodeAppLanguagePreference, { language: "xx" }],
  ["appearance preference with no transparent window", decodeAppAppearancePreference, { appearance: "dark" }],
  [
    "appearance preference with a string transparent window",
    decodeAppAppearancePreference,
    { appearance: "dark", transparentWindow: "true" },
  ],
  [
    "appearance preference with no theme palettes",
    decodeAppAppearancePreference,
    { appearance: "dark", transparentWindow: false, palette: null },
  ],
  [
    "a theme palette id with a path",
    decodeAppAppearancePreference,
    { appearance: "dark", transparentWindow: false, palette: "../omarchy", palettes: [] },
  ],
  [
    "a theme palette color that is not hex",
    decodeAppAppearancePreference,
    {
      appearance: "dark",
      transparentWindow: false,
      palette: null,
      palettes: [{ ...omarchyPalette, colors: { ...omarchyPalette.colors, accent: "red; background: url(x)" } }],
    },
  ],
  [
    "a theme palette with a missing color",
    decodeAppAppearancePreference,
    {
      appearance: "dark",
      transparentWindow: false,
      palette: null,
      palettes: [{ ...omarchyPalette, colors: { canvas: "#1a1b26" } }],
    },
  ],
  [
    "appearance preference with no chat background",
    decodeAppAppearancePreference,
    { appearance: "dark", transparentWindow: false, palette: null, palettes: [] },
  ],
  [
    "appearance preference with no font",
    decodeAppAppearancePreference,
    {
      appearance: "dark",
      transparentWindow: false,
      palette: null,
      palettes: [],
      chatBackgroundLight: null,
      chatBackgroundDark: null,
    },
  ],
  [
    "a font name that ends the CSS string",
    decodeAppAppearancePreference,
    {
      appearance: "dark",
      transparentWindow: false,
      palette: null,
      palettes: [],
      chatBackgroundLight: null,
      chatBackgroundDark: null,
      interfaceFont: 'Arial"; background: url(x)',
      codeFont: null,
    },
  ],
  ["an installed font with a semicolon", decodeInstalledFonts, ["Arial", "Menlo; color: red"]],
  ["installed fonts that are not a list", decodeInstalledFonts, "Arial"],
  [
    "a chat background that is not a hex color",
    decodeAppAppearancePreference,
    {
      appearance: "dark",
      transparentWindow: false,
      palette: null,
      palettes: [],
      chatBackgroundLight: null,
      chatBackgroundDark: "red; background: url(x)",
    },
  ],
  [
    "a chat background with an alpha channel",
    decodeAppAppearancePreference,
    {
      appearance: "light",
      transparentWindow: false,
      palette: null,
      palettes: [],
      chatBackgroundLight: "#f1f2ff00",
      chatBackgroundDark: null,
    },
  ],
  ["an unknown account status", decodeCentralAuthState, { status: "banned" }],
  ["signed out with an unknown reason", decodeCentralAuthState, { status: "signed_out", reason: "expired" }],
  ["signed in without a user", decodeCentralAuthState, { status: "signed_in" }],
  ["code sent with a text expiry", decodeCentralAuthState, { ...codeSent, expiresAt: "soon" }],
  ["Mobile Connect ticket without data", decodeMobileConnectTicket, { expiresAt: 1 }],
  ["a device on an unknown platform", decodeMobileConnectedDevices, [{ sessionId: "s", name: "n", platform: "tv" }]],
  ["account sessions that are not a list", decodeAccountSessions, { sessionId: "s" }],
  ["update status in an unknown phase", decodeUpdateStatus, { ...updateStatus, phase: "done" }],
  ["update status with an unknown failure", decodeUpdateStatus, { ...updateStatus, errorCode: "boom" }],
  ["update status with a staged release that is not text", decodeUpdateStatus, { ...updateStatus, stagedVersion: 68 }],
  [
    "update status with a minimum version that is not text",
    decodeUpdateStatus,
    { ...updateStatus, requiredVersion: 70 },
  ],
  ["update preference without a switch", decodeUpdatePreference, null],
  ["notification preference without a switch", decodeNotificationPreference, { desktopNotifications: "yes" }],
  ["opened notification without an agent", decodeNotificationOpenedEvent, { serverId: "local", threadId: null }],
  [
    "opened notification with a non-string channel",
    decodeNotificationOpenedEvent,
    { serverId: "local", agentId: "agent-1", threadId: null, channelId: 7 },
  ],
  ["opened workflow notification without a workflow", decodeWorkflowNotificationOpenedEvent, { serverId: "local" }],
  ["a chat window without an agent", decodeChatWindowTargets, [{ serverId: "local" }]],
  ["chat windows that are not a list", decodeChatWindowTargets, { serverId: "local", agentId: "agent-1" }],
  ["a detected server with a key", decodeDetectedModelServers, [{ ...detectedServer, apiKey: "sk-x" }]],
  ["a detected server with headers", decodeDetectedModelServers, [{ ...detectedServer, headers: [] }]],
  ["a custom agent with its environment", decodeCustomAgents, [{ ...customAgent, env: [] }]],
  ["a custom agent with its ciphertext", decodeCustomAgents, [{ ...customAgent, secret: "c2VhbGVk" }]],
  ["a custom agent with a value", decodeCustomAgents, [{ ...customAgent, value: "sk-x" }]],
  ["a custom agent with a two-line usage prompt", decodeCustomAgents, [{ ...customAgent, usagePrompt: "/usage\nrm" }]],
  ["custom agent usage of an invalid id", decodeCustomAgentUsage, [{ id: "Not An Id", text: "42%" }]],
  ["custom agent usage with no text", decodeCustomAgentUsage, [{ id: "devin", text: null }]],
  ["an account deletion with no blockers", decodeAccountDeletionStatus, { scheduledAt: null }],
  [
    "an account deletion with a negative blocker count",
    decodeAccountDeletionStatus,
    { scheduledAt: null, blockers: { paidPlans: -1, sharedServers: 0 } },
  ],
  [
    "an account deletion with a text date",
    decodeAccountDeletionStatus,
    { scheduledAt: "2027-01-07", blockers: { paidPlans: 0, sharedServers: 0 } },
  ],
  [
    "an account analytics answer that is not a yes or a no",
    decodeCentralAuthState,
    {
      status: "signed_in",
      user: { id: "user-1", email: "user@example.com", name: null, avatarUrl: null, analyticsEnabled: "yes" },
    },
  ],
  [
    "an account chat color that is not a lower-case hex color",
    decodeCentralAuthState,
    {
      status: "signed_in",
      user: { id: "user-1", email: "user@example.com", name: null, avatarUrl: null, chatColor: "#3B82F6" },
    },
  ],
  [
    "an account chat color that is a CSS expression",
    decodeCentralAuthState,
    {
      status: "signed_in",
      user: { id: "user-1", email: "user@example.com", name: null, avatarUrl: null, chatColor: "red;x:url(a)" },
    },
  ],
  ["a model list with an empty id", decodeDiscoverModelsResult, { models: [{ id: "" }] }],
  [
    "detection settings without a switch",
    decodeProviderDetectionSettings,
    { addresses: [], folders: [], hiddenIds: [] },
  ],
];

describe("app decoding", () => {
  it.each(valid)("keeps %s unchanged", (_name, decode, value) => {
    expect(decode(value)).toEqual(value);
  });

  it.each(malformed)("rejects %s", (_name, decode, value) => {
    expect(() => decode(value)).toThrow(/^Invalid /);
  });
});

const AGENT_ID = "0f8fad5b-d9cb-469f-a165-70867728950e";

describe("pending Marketplace listing", () => {
  it.each([
    ["an agent", { kind: "agent", id: AGENT_ID }],
    ["a curated agent", { kind: "agent", id: "openbot-curated-agent-copy-editor" }],
    ["a skill", { kind: "skill", id: "release-notes" }],
  ])("keeps %s", (_name, value) => {
    expect(decodePendingMarketplaceListing(value)).toEqual(value);
  });

  it("drops a field main did not name", () => {
    expect(decodePendingMarketplaceListing({ kind: "skill", id: "release-notes", install: true })).toEqual({
      kind: "skill",
      id: "release-notes",
    });
  });

  it.each([
    ["no link", null],
    ["a bare slug", "release-notes"],
    ["an unknown kind", { kind: "plugin", id: "release-notes" }],
    ["an agent id in upper case", { kind: "agent", id: AGENT_ID.toUpperCase() }],
    ["an agent with a path", { kind: "agent", id: "../account" }],
    ["an agent with a dot", { kind: "agent", id: "agent.md" }],
    ["an agent id over 128 characters", { kind: "agent", id: "a".repeat(129) }],
    ["a skill with a path", { kind: "skill", id: "../account" }],
    ["a skill with a dot", { kind: "skill", id: "notes.md" }],
    ["a skill slug over 64 characters", { kind: "skill", id: "a".repeat(65) }],
    ["an empty id", { kind: "skill", id: "" }],
    ["an id that is not text", { kind: "agent", id: 42 }],
  ])("refuses %s", (_name, value) => {
    expect(decodePendingMarketplaceListing(value)).toBeNull();
  });
});

describe("server storage", () => {
  const server = {
    deletionScheduledAt: null,
    serverId: "server-1",
    name: "Server",
    size: "small",
    plan: "starter",
    interval: "month",
    currency: "eur",
    state: "running",
    error: null,
    createdAt: "2026-11-11T12:00:00.000Z",
    updatedAt: "2026-11-11T12:00:00.000Z",
  };
  const plan = {
    subscriptionId: "sub_1",
    serverId: "server-1",
    serverName: "Server",
    plan: "starter",
    interval: "month",
    currency: "eur",
    amount: 900,
    status: "active",
    currentPeriodEnd: null,
    cancelAtPeriodEnd: false,
  };
  const state = (storageGb?: unknown) => ({
    available: true,
    hasCustomer: true,
    servers: [storageGb === undefined ? plan : { ...plan, storageGb }],
  });

  it("keeps the storage of a hosted server and of a plan", () => {
    expect(decodeHostedServer({ ...server, storageGb: 25 })).toEqual({ ...server, storageGb: 25 });
    expect(decodeBillingState(state(25))).toEqual(state(25));
  });

  it("keeps a server and a plan from an account server that sends no storage", () => {
    expect(decodeHostedServer(server)).toEqual(server);
    expect(decodeBillingState(state())).toEqual(state());
  });

  it.each([
    ["zero", 0],
    ["a negative number", -25],
    ["a fraction", 25.5],
    ["text", "25"],
    ["null", null],
    ["a number that is not safe", 2 ** 60],
  ])("leaves out a storage that is %s", (_name, storageGb) => {
    expect(decodeHostedServer({ ...server, storageGb })).toEqual(server);
    expect(decodeBillingState(state(storageGb))).toEqual(state());
  });

  it("keeps the plan options and a scheduled plan, and leaves out the ones it does not know", () => {
    const options = [
      { plan: "starter", amount: 900 },
      { plan: "standard", amount: null },
      { plan: "mega", amount: 100 },
      { plan: "pro", amount: -1 },
    ];
    expect(
      decodeBillingState({
        available: true,
        hasCustomer: true,
        servers: [{ ...plan, planOptions: options, scheduledPlan: "pro" }],
      }),
    ).toEqual({
      available: true,
      hasCustomer: true,
      servers: [
        {
          ...plan,
          planOptions: [
            { plan: "starter", amount: 900 },
            { plan: "standard", amount: null },
          ],
          scheduledPlan: "pro",
        },
      ],
    });
    expect(
      decodeBillingState({ available: true, hasCustomer: true, servers: [{ ...plan, scheduledPlan: "<b>" }] }),
    ).toEqual(state());
  });

  it("keeps a known move state and drops any other", () => {
    for (const move of ["pending", "requested"]) {
      expect(decodeBillingState({ available: true, hasCustomer: true, servers: [{ ...plan, move }] })).toEqual({
        available: true,
        hasCustomer: true,
        servers: [{ ...plan, move }],
      });
    }
    for (const move of ["now", true, 1, null]) {
      expect(decodeBillingState({ available: true, hasCustomer: true, servers: [{ ...plan, move }] })).toEqual(state());
    }
  });
});

describe("plan change preview decoding", () => {
  const upgrade = {
    kind: "upgrade",
    plan: "pro",
    charge: 4000,
    credit: 2000,
    tax: 0,
    amountDue: 2000,
    nextAmount: 10000,
    periodEnd: 1_800_000_000_000,
    prorationDate: 1_790_000_000,
  };

  it("keeps an upgrade, a downgrade and a kept plan", () => {
    expect(decodeBillingPlanChangePreview(upgrade)).toEqual(upgrade);
    expect(
      decodeBillingPlanChangePreview({
        kind: "downgrade",
        plan: "starter",
        nextAmount: 3000,
        periodEnd: null,
        charge: 9,
      }),
    ).toEqual({ kind: "downgrade", plan: "starter", nextAmount: 3000, periodEnd: null });
    expect(decodeBillingPlanChangePreview({ kind: "keep", plan: "standard", nextAmount: null, periodEnd: 5 })).toEqual({
      kind: "keep",
      plan: "standard",
      nextAmount: null,
      periodEnd: 5,
    });
  });

  it.each([
    ["an unknown kind", { ...upgrade, kind: "refund" }],
    ["an unknown plan", { ...upgrade, plan: "mega" }],
    ["a negative charge", { ...upgrade, charge: -1 }],
    ["a fraction of a cent", { ...upgrade, amountDue: 10.5 }],
    ["text for the tax", { ...upgrade, tax: "0" }],
    ["no proration date", { ...upgrade, prorationDate: undefined }],
    ["a proration date that is zero", { ...upgrade, prorationDate: 0 }],
    ["a period end that is text", { ...upgrade, periodEnd: "soon" }],
  ])("refuses an upgrade with %s", (_name, value) => {
    expect(() => decodeBillingPlanChangePreview(value)).toThrow("Invalid plan change response.");
  });
});

describe("CRM WhatsApp link decoding", () => {
  it("keeps each honest state", () => {
    expect(decodeCrmWhatsappLinkStatus({ state: "unlinked", reason: null, qr: null })).toEqual({
      state: "unlinked",
      reason: null,
      qr: null,
    });
    expect(decodeCrmWhatsappLinkStatus({ state: "waiting-scan", reason: null, qr: "QR-TEXT" })).toEqual({
      state: "waiting-scan",
      reason: null,
      qr: "QR-TEXT",
    });
    expect(decodeCrmWhatsappLinkStatus({ state: "connected", reason: null, qr: null })).toEqual({
      state: "connected",
      reason: null,
      qr: null,
    });
    expect(decodeCrmWhatsappLinkStatus({ state: "failed", reason: "session-failed", qr: null })).toEqual({
      state: "failed",
      reason: "session-failed",
      qr: null,
    });
  });

  it.each([
    ["an extra field", { state: "connected", reason: null, qr: null, apiKey: "secret" }],
    ["a missing field", { state: "connected", reason: null }],
    ["an unknown state", { state: "working", reason: null, qr: null }],
    ["a reason outside failed", { state: "connected", reason: "unknown", qr: null }],
    ["no reason when failed", { state: "failed", reason: null, qr: null }],
    ["an unknown reason", { state: "failed", reason: "boom", qr: null }],
    ["a QR outside waiting-scan", { state: "connected", reason: null, qr: "QR-TEXT" }],
    ["an empty QR", { state: "waiting-scan", reason: null, qr: "" }],
    ["an oversized QR", { state: "waiting-scan", reason: null, qr: "x".repeat(4097) }],
    ["a QR that is not text", { state: "waiting-scan", reason: null, qr: 7 }],
  ])("refuses a payload with %s", (_name, value) => {
    expect(() => decodeCrmWhatsappLinkStatus(value)).toThrow();
  });
});

describe("CRM licence decoding", () => {
  const active = {
    state: "active",
    tier: "business",
    accounts: 5,
    expiresAt: "2027-12-13T00:00:00.000Z",
    reason: null,
  };
  const none = { state: "none", tier: null, accounts: null, expiresAt: null, reason: null };

  it("keeps each honest state", () => {
    expect(decodeCrmLicenceStatus(active)).toEqual(active);
    expect(decodeCrmLicenceStatus(none)).toEqual(none);
    expect(
      decodeCrmLicenceStatus({ state: "owner", tier: null, accounts: null, expiresAt: null, reason: null }).state,
    ).toBe("owner");
    expect(
      decodeCrmLicenceStatus({
        state: "expired",
        tier: "basic",
        accounts: 1,
        expiresAt: "2026-01-01T00:00:00.000Z",
        reason: null,
      }).state,
    ).toBe("expired");
    expect(
      decodeCrmLicenceStatus({ state: "invalid", tier: null, accounts: null, expiresAt: null, reason: "unreadable" })
        .reason,
    ).toBe("unreadable");
    expect(decodeCrmLicenceSaveResult({ saved: true, refusal: null, status: active }).saved).toBe(true);
    expect(decodeCrmLicenceSaveResult({ saved: false, refusal: "forged", status: active }).refusal).toBe("forged");
  });

  it.each([
    ["a code field", { ...active, code: "CRM-B-XXXX" }],
    ["a missing field", { state: "none", tier: null, accounts: null, expiresAt: null }],
    ["an unknown state", { ...none, state: "trial" }],
    ["a tier without a licence", { ...none, tier: "basic", accounts: 1 }],
    ["accounts that do not match the tier", { ...active, accounts: 10 }],
    ["an expiry that is not an ISO instant", { ...active, expiresAt: "13 Dec 2027" }],
    ["an expired licence with no date", { ...active, state: "expired", expiresAt: null }],
    ["a reason outside invalid", { ...active, reason: "forged" }],
    ["no reason when invalid", { state: "invalid", tier: null, accounts: null, expiresAt: null, reason: null }],
    ["an unknown reason", { state: "invalid", tier: null, accounts: null, expiresAt: null, reason: "boom" }],
  ])("refuses a status with %s", (_name, value) => {
    expect(() => decodeCrmLicenceStatus(value)).toThrow();
  });

  it.each([
    ["a code field", { saved: true, refusal: null, status: active, code: "CRM-B-XXXX" }],
    ["saved with a refusal", { saved: true, refusal: "forged", status: active }],
    ["saved without an active licence", { saved: true, refusal: null, status: none }],
    ["refused without a refusal", { saved: false, refusal: null, status: active }],
    ["an unknown refusal", { saved: false, refusal: "boom", status: active }],
  ])("refuses a save result with %s", (_name, value) => {
    expect(() => decodeCrmLicenceSaveResult(value)).toThrow();
  });
});

describe("CRM migration decoding", () => {
  const done = {
    state: "done",
    hasBackup: true,
    counts: { leads: 183, segments: 11, leadSegments: 276, sent: 2, pilotCoordinates: 71, held: 18, tables: 20 },
    reason: null,
  };
  const idle = { state: "idle", hasBackup: false, counts: null, reason: null };

  it("keeps each honest state", () => {
    expect(decodeCrmMigrationStatus(done)).toEqual(done);
    expect(decodeCrmMigrationStatus(idle)).toEqual(idle);
    expect(decodeCrmMigrationStatus({ state: "running", hasBackup: true, counts: null, reason: null }).state).toBe(
      "running",
    );
    expect(
      decodeCrmMigrationStatus({ state: "failed", hasBackup: true, counts: null, reason: "invalid-dump" }).reason,
    ).toBe("invalid-dump");
  });

  it.each([
    ["a path field", { ...done, path: "/data/dump.sql" }],
    ["a missing field", { state: "idle", hasBackup: false, counts: null }],
    ["an unknown state", { ...idle, state: "moving" }],
    ["counts outside done", { ...idle, counts: done.counts }],
    ["no counts when done", { ...done, counts: null }],
    ["a reason outside failed", { ...done, reason: "unknown" }],
    ["no reason when failed", { state: "failed", hasBackup: true, counts: null, reason: null }],
    ["an unknown reason", { state: "failed", hasBackup: true, counts: null, reason: "boom" }],
    ["a negative count", { ...done, counts: { ...done.counts, held: -1 } }],
    ["an extra count field", { ...done, counts: { ...done.counts, path: "/data" } }],
  ])("refuses a status with %s", (_name, value) => {
    expect(() => decodeCrmMigrationStatus(value)).toThrow();
  });
});

describe("CRM Studio data decoding", () => {
  const lead = {
    id: "33333333-3333-4333-8333-333333333333",
    name: "Resto Sintetis",
    phone: "6281200000001",
    otherPhone: null,
    email: null,
    website: null,
    social: null,
    address: null,
    city: "Surabaya",
    category: "restoran",
    score: 80,
    source: "maps",
    stage: "cold",
    campaignId: null,
    campaignName: null,
    validPhone: true,
    held: false,
  };
  const overview = {
    state: "active",
    funnel: { cold: 1, warm: 0, hot: 0, tunda: 0, blokir: 0, invalid: 0, total: 1 },
    segments: [{ id: "seg-1", name: "Segmen", leadCount: 1 }],
    campaigns: [
      {
        id: "camp-1",
        name: "Campaign",
        channel: "whatsapp",
        status: "berjalan",
        segmentName: "Segmen",
        leadCount: 1,
        cold: 1,
        warm: 0,
        hot: 0,
      },
    ],
    drafts: [
      {
        id: "draft-1",
        leadId: lead.id,
        leadName: lead.name,
        held: false,
        stage: "cold",
        campaignName: "Campaign",
        channel: "whatsapp",
        body: "Draf sintetis",
        createdAt: "2026-12-13T00:00:00.000Z",
        queued: true,
        queueNote: "Disetujui, ditahan di antrean: jam tenang 21.00 sampai 08.00 WIB.",
      },
    ],
  };

  it("keeps the honest active and inactive payloads", () => {
    expect(decodeCrmStudioOverview(overview)).toEqual(overview);
    expect(
      decodeCrmStudioOverview({
        state: "inactive",
        funnel: { cold: 0, warm: 0, hot: 0, tunda: 0, blokir: 0, invalid: 0, total: 0 },
        segments: [],
        campaigns: [],
        drafts: [],
      }).state,
    ).toBe("inactive");
    expect(decodeCrmStudioLeads({ state: "active", total: 1, leads: [lead] }).leads).toEqual([lead]);
    expect(decodeCrmStudioLeads({ state: "failed", total: 0, leads: [] }).state).toBe("failed");
    const detail = {
      state: "active",
      lead: {
        ...lead,
        reason: null,
        cta: null,
        conversationStep: 0,
        segments: ["Segmen"],
        segmentIds: ["seg-1"],
        messages: [],
        updatedAt: null,
      },
    };
    expect(decodeCrmStudioLeadDetail(detail)).toEqual(detail);
    expect(decodeCrmStudioLeadDetail({ state: "inactive", lead: null }).lead).toBeNull();
  });

  it.each([
    ["a token field", () => decodeCrmStudioOverview({ ...overview, token: "secret" })],
    [
      "a data path in a segment",
      () => decodeCrmStudioOverview({ ...overview, segments: [{ id: "s", name: "S", leadCount: 0, path: "/data" }] }),
    ],
    ["leads while inactive", () => decodeCrmStudioOverview({ ...overview, state: "inactive" })],
    [
      "an unknown stage",
      () => decodeCrmStudioLeads({ state: "active", total: 1, leads: [{ ...lead, stage: "baru" }] }),
    ],
    ["a negative score", () => decodeCrmStudioLeads({ state: "active", total: 1, leads: [{ ...lead, score: -1 }] })],
    ["a total below the rows", () => decodeCrmStudioLeads({ state: "active", total: 0, leads: [lead] })],
    ["rows while failed", () => decodeCrmStudioLeads({ state: "failed", total: 1, leads: [lead] })],
    [
      "an oversized draft body",
      () =>
        decodeCrmStudioOverview({
          ...overview,
          drafts: [{ ...overview.drafts[0], body: "x".repeat(4001) }],
        }),
    ],
    [
      "a lead while inactive",
      () =>
        decodeCrmStudioLeadDetail({
          state: "inactive",
          lead: {
            ...lead,
            reason: null,
            cta: null,
            conversationStep: 0,
            segments: [],
            segmentIds: [],
            messages: [],
            updatedAt: null,
          },
        }),
    ],
    [
      "a message with an extra field",
      () =>
        decodeCrmStudioLeadDetail({
          state: "active",
          lead: {
            ...lead,
            reason: null,
            cta: null,
            conversationStep: 0,
            segments: [],
            segmentIds: [],
            messages: [
              {
                id: "m1",
                direction: "masuk",
                channel: "whatsapp",
                status: "dibalas",
                body: "Halo",
                at: "2026-12-13T00:00:00.000Z",
                secret: "x",
              },
            ],
            updatedAt: null,
          },
        }),
    ],
  ])("refuses a payload with %s", (_name, decode) => {
    expect(decode).toThrow();
  });
});

describe("CRM Studio action decoding", () => {
  it("keeps done and refused results", () => {
    expect(decodeCrmStudioActionResult({ done: true, reason: null })).toEqual({ done: true, reason: null });
    expect(decodeCrmStudioActionResult({ done: false, reason: "lead-held" }).reason).toBe("lead-held");
  });

  it.each([
    ["a token field", { done: true, reason: null, token: "secret" }],
    ["a reason when done", { done: true, reason: "unknown" }],
    ["no reason when refused", { done: false, reason: null }],
    ["an unknown reason", { done: false, reason: "boom" }],
    ["a missing field", { done: true }],
  ])("refuses a result with %s", (_name, value) => {
    expect(() => decodeCrmStudioActionResult(value)).toThrow();
  });
});

describe("CRM MCP plugins decoding", () => {
  const plugins = [
    { id: "crm-scrape", state: "active", reason: null, toolCount: 23 },
    { id: "crm-segment", state: "active", reason: null, toolCount: 3 },
    { id: "crm-followup", state: "active", reason: null, toolCount: 3 },
    { id: "crm-channels", state: "active", reason: null, toolCount: 4 },
    { id: "crm-memory", state: "active", reason: null, toolCount: 2 },
    { id: "crm-dashboard", state: "active", reason: null, toolCount: 4 },
  ];

  it("keeps six active plugins with 39 tools and six inactive with none", () => {
    expect(decodeCrmMcpPluginsStatus({ plugins, totalTools: 39 }).totalTools).toBe(39);
    const inactive = plugins.map((plugin) => ({ ...plugin, state: "inactive" }));
    expect(decodeCrmMcpPluginsStatus({ plugins: inactive, totalTools: 0 }).totalTools).toBe(0);
    const failed = plugins.map((plugin) => ({ ...plugin, state: "failed", reason: "component-missing" }));
    expect(decodeCrmMcpPluginsStatus({ plugins: failed, totalTools: 0 }).plugins[0]?.reason).toBe("component-missing");
  });

  it.each([
    ["a loopback url field", { plugins, totalTools: 39, url: "http://127.0.0.1:1234" }],
    ["a token in a plugin", { plugins: [{ ...plugins[0], token: "secret" }, ...plugins.slice(1)], totalTools: 39 }],
    ["five plugins", { plugins: plugins.slice(0, 5), totalTools: 35 }],
    ["a wrong order", { plugins: [...plugins].reverse(), totalTools: 39 }],
    ["a wrong tool count", { plugins: [{ ...plugins[0], toolCount: 24 }, ...plugins.slice(1)], totalTools: 40 }],
    ["a total above active tools", { plugins, totalTools: 40 }],
    ["a reason while active", { plugins: [{ ...plugins[0], reason: "unknown" }, ...plugins.slice(1)], totalTools: 39 }],
    [
      "no reason while failed",
      {
        plugins: plugins.map((plugin) => ({ ...plugin, state: "failed" })),
        totalTools: 0,
      },
    ],
  ])("refuses a status with %s", (_name, value) => {
    expect(() => decodeCrmMcpPluginsStatus(value)).toThrow();
  });
});

describe("CRM jobs decoding", () => {
  const job = {
    id: "11111111-1111-4111-8111-111111111111",
    kind: "scrape",
    source: "wa_group",
    group: "Grup Sintetis Satu",
    state: "jeda",
    reason: "scrape_awaiting_verdict",
    attempts: 1,
    createdAt: "2026-12-13T03:00:00.000Z",
    finishedAt: "2026-12-13T03:00:02.000Z",
    result: {
      route: "direct",
      fallbacks: [{ route: "apify", reason: "apify_not_connected" }],
      intervalMode: "random",
      intervalMs: null,
      intervalsUsed: [2410],
      found: 5,
      inserted: 1,
      duplicates: 1,
      failed: 0,
    },
  };
  const counts = { antre: 0, berjalan: 0, jeda: 1, selesai: 0, gagal: 0, dibatalkan: 0, total: 1 };
  const zero = { antre: 0, berjalan: 0, jeda: 0, selesai: 0, gagal: 0, dibatalkan: 0, total: 0 };

  it("keeps an active queue and an inactive empty queue", () => {
    const runner = { health: "ok", pollFailures: 0, backoffMs: 0 };
    expect(decodeCrmJobsStatus({ state: "active", jobs: [job], counts, runner }).jobs[0]?.reason).toBe(
      "scrape_awaiting_verdict",
    );
    expect(decodeCrmJobsStatus({ state: "inactive", jobs: [], counts: zero, runner }).counts.total).toBe(0);
    expect(
      decodeCrmJobsStatus({ state: "active", jobs: [{ ...job, reason: "scrape_consent_required" }], counts, runner })
        .jobs[0]?.reason,
    ).toBe("scrape_consent_required");
  });

  it.each([
    ["a payload field", { state: "active", jobs: [{ ...job, parameter: { csvText: "x" } }], counts }],
    [
      "a token in a result",
      { state: "active", jobs: [{ ...job, result: { ...job.result, token: "secret" } }], counts },
    ],
    [
      "a url in a result",
      { state: "active", jobs: [{ ...job, result: { ...job.result, host: "example.test" } }], counts },
    ],
    ["an unknown route", { state: "active", jobs: [{ ...job, result: { ...job.result, route: "proxy" } }], counts }],
    ["a token field", { state: "active", jobs: [job], counts, token: "secret" }],
    ["a path in a job", { state: "active", jobs: [{ ...job, path: "/tmp/x" }], counts }],
    ["an unknown kind", { state: "active", jobs: [{ ...job, kind: "send-all" }], counts }],
    ["an unknown source", { state: "active", jobs: [{ ...job, source: "csv" }], counts }],
    ["a group on a segment job", { state: "active", jobs: [{ ...job, kind: "segment" }], counts }],
    ["a group past 120 chars", { state: "active", jobs: [{ ...job, group: "x".repeat(121) }], counts }],
    ["an unknown state", { state: "active", jobs: [{ ...job, state: "done" }], counts }],
    ["an unknown reason", { state: "active", jobs: [{ ...job, reason: "boom" }], counts }],
    ["a bad id", { state: "active", jobs: [{ ...job, id: "job-1" }], counts }],
    ["counts that do not add up", { state: "active", jobs: [job], counts: { ...counts, total: 2 } }],
    ["jobs while inactive", { state: "inactive", jobs: [job], counts }],
    [
      "more than 20 jobs",
      { state: "active", jobs: Array.from({ length: 21 }, () => job), counts: { ...counts, jeda: 21, total: 21 } },
    ],
  ])("refuses a status with %s", (_name, value) => {
    expect(() => decodeCrmJobsStatus(value)).toThrow();
  });
});

describe("CRM scrape all decoding", () => {
  it("keeps a done press and an inactive refusal", () => {
    expect(
      decodeCrmScrapeAllResult({ done: true, reason: null, targets: 23, queued: 20, duplicates: 1, overLimit: 2 })
        .queued,
    ).toBe(20);
    expect(
      decodeCrmScrapeAllResult({ done: false, reason: "inactive", targets: 0, queued: 0, duplicates: 0, overLimit: 0 })
        .reason,
    ).toBe("inactive");
  });

  it.each([
    ["counts that do not add up", { done: true, reason: null, targets: 3, queued: 1, duplicates: 1, overLimit: 0 }],
    ["a queue past the cap", { done: true, reason: null, targets: 21, queued: 21, duplicates: 0, overLimit: 0 }],
    [
      "a done press with a reason",
      { done: true, reason: "unknown", targets: 0, queued: 0, duplicates: 0, overLimit: 0 },
    ],
    ["a refusal with targets", { done: false, reason: "inactive", targets: 1, queued: 0, duplicates: 1, overLimit: 0 }],
    [
      "a token field",
      { done: true, reason: null, targets: 0, queued: 0, duplicates: 0, overLimit: 0, token: "secret" },
    ],
  ])("refuses a result with %s", (_name, value) => {
    expect(() => decodeCrmScrapeAllResult(value)).toThrow();
  });
});

describe("CRM cancel job decoding", () => {
  it("keeps a done cancel and a not queued refusal", () => {
    expect(decodeCrmCancelJobResult({ done: true, reason: null }).done).toBe(true);
    expect(decodeCrmCancelJobResult({ done: false, reason: "not-queued" }).reason).toBe("not-queued");
  });

  it.each([
    ["an unknown reason", { done: false, reason: "boom" }],
    ["a done cancel with a reason", { done: true, reason: "unknown" }],
    ["a path field", { done: true, reason: null, path: "/tmp/x" }],
  ])("refuses a result with %s", (_name, value) => {
    expect(() => decodeCrmCancelJobResult(value)).toThrow();
  });
});

describe("CRM scrape reset decoding", () => {
  it("keeps an active status and honest reset results", () => {
    expect(decodeCrmScrapeResetStatus({ state: "active", queued: 2, paused: 1, running: 0, history: 3 }).paused).toBe(
      1,
    );
    expect(
      decodeCrmScrapeResetStatus({ state: "inactive", queued: 0, paused: 0, running: 0, history: 0 }).history,
    ).toBe(0);
    expect(
      decodeCrmResetScrapeResult({
        done: true,
        reason: null,
        cancelledQueued: 2,
        cancelledPaused: 1,
        running: 0,
        history: 6,
      }).cancelledPaused,
    ).toBe(1);
    expect(
      decodeCrmResetScrapeResult({
        done: false,
        reason: "nothing-to-reset",
        cancelledQueued: 0,
        cancelledPaused: 0,
        running: 0,
        history: 6,
      }).reason,
    ).toBe("nothing-to-reset");
    expect(
      decodeCrmResetScrapeResult({
        done: false,
        reason: "running-only",
        cancelledQueued: 0,
        cancelledPaused: 0,
        running: 1,
        history: 6,
      }).running,
    ).toBe(1);
  });

  it.each([
    ["counts while inactive", { state: "inactive", queued: 1, paused: 0, running: 0, history: 0 }],
    ["a token field", { state: "active", queued: 0, paused: 0, running: 0, history: 0, token: "secret" }],
    ["a negative count", { state: "active", queued: -1, paused: 0, running: 0, history: 0 }],
  ])("refuses a status with %s", (_name, value) => {
    expect(() => decodeCrmScrapeResetStatus(value)).toThrow();
  });

  it.each([
    [
      "a done reset that cancelled nothing",
      { done: true, reason: null, cancelledQueued: 0, cancelledPaused: 0, running: 0, history: 3 },
    ],
    [
      "a refusal that cancelled a job",
      { done: false, reason: "nothing-to-reset", cancelledQueued: 1, cancelledPaused: 0, running: 0, history: 3 },
    ],
    [
      "running only with no running job",
      { done: false, reason: "running-only", cancelledQueued: 0, cancelledPaused: 0, running: 0, history: 3 },
    ],
    [
      "an unknown reason",
      { done: false, reason: "boom", cancelledQueued: 0, cancelledPaused: 0, running: 0, history: 0 },
    ],
    [
      "a path field",
      { done: true, reason: null, cancelledQueued: 1, cancelledPaused: 0, running: 0, history: 3, path: "/tmp/x" },
    ],
  ])("refuses a result with %s", (_name, value) => {
    expect(() => decodeCrmResetScrapeResult(value)).toThrow();
  });
});

describe("CRM scrape settings decoding", () => {
  const on = {
    state: "active",
    forceEnabled: true,
    forceConfirmed: true,
    forceChangedAt: "2026-12-13T03:00:00.000Z",
    intervalMs: 3000,
  };

  it("keeps force on, force off with random interval, and inactive", () => {
    expect(decodeCrmScrapeSettingsStatus(on).forceEnabled).toBe(true);
    expect(decodeCrmScrapeSettingsStatus(on).intervalMs).toBe(3000);
    expect(decodeCrmScrapeSettingsStatus({ ...on, forceEnabled: false, intervalMs: null }).intervalMs).toBeNull();
    expect(
      decodeCrmScrapeSettingsStatus({
        state: "inactive",
        forceEnabled: false,
        forceConfirmed: false,
        forceChangedAt: null,
        intervalMs: null,
      }).forceEnabled,
    ).toBe(false);
  });

  it.each([
    ["a token field", { ...on, token: "secret" }],
    ["force on while inactive", { ...on, state: "inactive" }],
    ["an aggressive interval", { ...on, intervalMs: 500 }],
    ["a fractional interval", { ...on, intervalMs: 2500.5 }],
    ["a bad change time", { ...on, forceChangedAt: "tomorrow" }],
    ["a force string", { ...on, forceEnabled: "yes" }],
  ])("refuses a status with %s", (_name, value) => {
    expect(() => decodeCrmScrapeSettingsStatus(value)).toThrow();
  });
});

describe("CRM scrape credentials decoding", () => {
  const row = (source: string, hasOfficialApi: boolean, connected = false) => ({
    source,
    hasOfficialApi,
    connected,
    updatedAt: connected ? "2026-12-13T03:00:00.000Z" : null,
  });
  const status = {
    sources: [
      row("maps", true, true),
      row("wa_group", false),
      row("fb_group", false),
      row("tg_group", true),
      row("telegram", true),
      row("instagram", true),
      row("threads", false),
      row("tiktok", false),
      row("facebook", true),
    ],
    apify: { connected: true, actorSources: ["maps"], updatedAt: "2026-12-13T03:00:00.000Z" },
  };

  it("keeps connected flags, actor sources, and honest official flags", () => {
    const decoded = decodeCrmScrapeCredentialsStatus(status);
    expect(decoded.sources[0]?.connected).toBe(true);
    expect(decoded.sources[1]?.hasOfficialApi).toBe(false);
    expect(decoded.apify.actorSources).toEqual(["maps"]);
    expect(decodeCrmScrapeCredentialSaveResult({ saved: true, reason: null, status }).saved).toBe(true);
    expect(decodeCrmScrapeCredentialTestResult({ ok: false, reason: "unauthorized" }).reason).toBe("unauthorized");
  });

  it.each([
    ["a secret field", { ...status, secret: "token" }],
    ["an actor id", { ...status, apify: { ...status.apify, actorId: "user~actor" } }],
    ["a credential url", { ...status, url: "https://api.example.test" }],
    [
      "connected without official API",
      { ...status, sources: status.sources.map((r, i) => (i === 1 ? row("wa_group", false, true) : r)) },
    ],
    [
      "a wrong official flag",
      { ...status, sources: status.sources.map((r, i) => (i === 6 ? row("threads", true) : r)) },
    ],
    [
      "actor sources while disconnected",
      { ...status, apify: { connected: false, actorSources: ["maps"], updatedAt: null } },
    ],
  ])("refuses a status with %s", (_name, value) => {
    expect(() => decodeCrmScrapeCredentialsStatus(value)).toThrow();
  });
});

describe("CRM campaign batches decoding", () => {
  const campaign = {
    id: "11111111-1111-4111-8111-111111111111",
    name: "Campaign Sintetis",
    batchSize: 2,
    killSwitch: false,
    approved: false,
  };
  const batch = {
    campaignId: campaign.id,
    campaignName: campaign.name,
    batchNo: 1,
    batchSize: 2,
    state: "menunggu-approval",
    reason: "batch_awaiting_approval",
    drafted: 0,
    refusedHeld: 1,
    refusedBlocked: 1,
    refusedOptout: 1,
    sent: 0,
  };

  it("keeps an active status and plain action results", () => {
    expect(decodeCrmBatchesStatus({ state: "active", campaigns: [campaign], batches: [batch] }).batches[0]?.sent).toBe(
      0,
    );
    expect(decodeCrmBatchesStatus({ state: "inactive", campaigns: [], batches: [] }).batches.length).toBe(0);
    expect(
      decodeCrmPlanBatchesResult({
        done: true,
        reason: null,
        batches: 2,
        eligible: 4,
        refusedHeld: 1,
        refusedBlocked: 1,
        refusedOptout: 1,
      }).batches,
    ).toBe(2);
    expect(decodeCrmBatchActionResult({ done: true, reason: null }).done).toBe(true);
  });

  it.each([
    ["sent above zero", { state: "active", campaigns: [campaign], batches: [{ ...batch, sent: 1 }] }],
    ["a payload field", { state: "active", campaigns: [campaign], batches: [{ ...batch, parameter: {} }] }],
    ["a token field", { state: "active", campaigns: [campaign], batches: [batch], token: "secret" }],
    ["an unknown state", { state: "active", campaigns: [campaign], batches: [{ ...batch, state: "done" }] }],
    ["an unknown reason", { state: "active", campaigns: [campaign], batches: [{ ...batch, reason: "boom" }] }],
    ["batches while inactive", { state: "inactive", campaigns: [], batches: [batch] }],
    ["a batch size past the cap", { state: "active", campaigns: [{ ...campaign, batchSize: 101 }], batches: [] }],
  ])("refuses a status with %s", (_name, value) => {
    expect(() => decodeCrmBatchesStatus(value)).toThrow();
  });
});

describe("CRM tunda sweep decoding", () => {
  const status = {
    state: "active",
    notDue: 1,
    due: 2,
    drafted: 3,
    skippedHeld: 1,
    skippedBlocked: 1,
    skippedOptout: 1,
    sent: 0,
    lastState: "selesai",
  };

  it("keeps an active status and plain run results", () => {
    expect(decodeCrmTundaSweepStatus(status).drafted).toBe(3);
    expect(
      decodeCrmTundaSweepStatus({
        state: "inactive",
        notDue: 0,
        due: 0,
        drafted: 0,
        skippedHeld: 0,
        skippedBlocked: 0,
        skippedOptout: 0,
        sent: 0,
        lastState: null,
      }).lastState,
    ).toBeNull();
    expect(decodeCrmRunTundaSweepResult({ done: true, reason: null }).done).toBe(true);
    expect(decodeCrmRunTundaSweepResult({ done: false, reason: "already-queued" }).reason).toBe("already-queued");
  });

  it.each([
    ["sent above zero", { ...status, sent: 1 }],
    ["a token field", { ...status, token: "secret" }],
    ["an unknown last state", { ...status, lastState: "done" }],
    ["counts while inactive", { ...status, state: "inactive" }],
    ["a negative count", { ...status, due: -1 }],
  ])("refuses a status with %s", (_name, value) => {
    expect(() => decodeCrmTundaSweepStatus(value)).toThrow();
  });

  it.each([
    ["an unknown reason", { done: false, reason: "boom" }],
    ["a done press with a reason", { done: true, reason: "unknown" }],
    ["a path field", { done: true, reason: null, path: "/tmp/x" }],
  ])("refuses a run result with %s", (_name, value) => {
    expect(() => decodeCrmRunTundaSweepResult(value)).toThrow();
  });
});

describe("CRM payment applications decoding", () => {
  const application = {
    ref: "PB-20261213-AB12",
    tier: "premium",
    kontak: "6281200000001",
    pesan: "Sudah transfer",
    status: "menunggu",
    createdAt: "2026-12-13T03:00:00.000Z",
    decidedAt: null,
  };

  it("keeps an allowed list and plain denied and inactive results", () => {
    const allowed = decodeCrmPaymentApplications({ state: "allowed", reason: null, applications: [application] });
    expect(allowed.applications[0]?.ref).toBe("PB-20261213-AB12");
    expect(decodeCrmPaymentApplications({ state: "denied", reason: "not_owner", applications: [] }).reason).toBe(
      "not_owner",
    );
    expect(decodeCrmPaymentApplications({ state: "inactive", reason: null, applications: [] }).state).toBe("inactive");
  });

  it.each([
    ["applications while denied", { state: "denied", reason: "not_owner", applications: [application] }],
    ["a reason while allowed", { state: "allowed", reason: "not_owner", applications: [] }],
    ["no reason while denied", { state: "denied", reason: null, applications: [] }],
    ["an owner email field", { state: "denied", reason: "not_owner", applications: [], ownerEmail: "a@b.example" }],
    [
      "bank account data on an application",
      { state: "allowed", reason: null, applications: [{ ...application, rekening: "123" }] },
    ],
    ["an unknown status", { state: "allowed", reason: null, applications: [{ ...application, status: "lunas" }] }],
  ])("refuses a result with %s", (_name, value) => {
    expect(() => decodeCrmPaymentApplications(value)).toThrow();
  });
});

describe("CRM posting decoding", () => {
  const status = {
    state: "active",
    channels: [
      { channel: "threads", available: true, connected: false, capUsedToday: 0 },
      { channel: "telegram", available: true, connected: false, capUsedToday: 2 },
      { channel: "whatsapp", available: true, connected: false, capUsedToday: 1 },
      { channel: "facebook", available: false, connected: false, capUsedToday: 0 },
    ],
    schedules: [
      {
        id: "11111111-1111-4111-8111-111111111111",
        channel: "telegram",
        target: "@grup-sintetis",
        body: "Posting sintetis",
        mediaName: null,
        publishAt: "2026-12-13T03:00:00.000Z",
        state: "menunggu",
        postId: null,
        postUrl: null,
        publishedAt: null,
        late: false,
        attempts: 0,
        error: null,
      },
    ],
    gate: { killSwitch: false, capHarian: 100 },
  };

  it("keeps honest channels, schedules, and gate", () => {
    expect(decodeCrmPostingStatus(status)).toEqual(status);
    expect(decodeCrmPostingResult({ done: true, reason: null, id: status.schedules[0]?.id }).done).toBe(true);
    expect(decodeCrmPostingResult({ done: false, reason: "outside-window", id: null }).reason).toBe("outside-window");
  });

  it.each([
    ["a token field", { ...status, token: "secret" }],
    [
      "an unknown channel",
      { ...status, channels: [{ channel: "myspace", available: true, connected: false, capUsedToday: 0 }] },
    ],
    [
      "a connected unavailable channel",
      { ...status, channels: [{ channel: "facebook", available: false, connected: true, capUsedToday: 0 }] },
    ],
    ["schedules while inactive", { ...status, state: "inactive" }],
    ["an unknown schedule state", { ...status, schedules: [{ ...status.schedules[0], state: "terjadwal" }] }],
  ])("refuses a status with %s", (_name, value) => {
    expect(() => decodeCrmPostingStatus(value)).toThrow();
  });
});
