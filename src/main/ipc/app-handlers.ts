import { Effect } from "effect";
// App identity, first-run setup, the analytics preference, external links and the data and
// diagnostics exports.

import { bugReportFormUrl } from "@openbot/contracts/feedback";
import { HOSTED_SERVER_CONTACT_URL } from "@openbot/contracts/hosted-servers";
import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import {
  type AnalyticsPreference,
  type AppInfo,
  type AppSetupState,
  type AppVariant,
  type ChatWindowTarget,
  type ExternalDestination,
  type ExternalLinkBrowser,
  externalLinkAppName,
  GROK_BOT_EXPORT_URL,
} from "@openbot/contracts/ipc";
import type { AppTranslate } from "@openbot/i18n";
import { analyticsOnByDefault } from "@openbot/telemetry";
import { app, type BrowserWindow, dialog, type OpenDialogOptions, type WebContents } from "electron";
import { version as developmentVersion } from "../../../package.json";
import type { AgentService } from "../../backend/agent-service";
import type { BrowserHost } from "../../backend/browser-host";
import type { MailboxStore } from "../../backend/mailbox-store";
import type { AgentDefaultsPreferenceStore } from "../agent-defaults-preference-store";
import type { AgentMemoryLimitSetting } from "../agent-memory-limit-preference-store";
import type { AnalyticsPreferenceService } from "../analytics-preference-service";
import type { AppBehaviorService } from "../app-behavior-service";
import type { AppearanceService } from "../appearance-service";
import type { ApprovalAutomation } from "../approval-automation-store";
import type { BusyMessageModePreferenceStore } from "../busy-message-mode-preference-store";
import type { CrmStudioRuntime } from "../crm-studio-runtime";
import { checkCrmStudio } from "../crm-studio-status";
import type { ExternalLinkOpener, ExternalLinkPreferenceStore } from "../external-link-opener";
import { feedbackFacts } from "../feedback";
import { listInstalledFonts } from "../installed-fonts";
import type { InterfaceSizeService } from "../interface-size-service";
import type { LanguageService } from "../language-service";
import { aboveAppsScreenSupport } from "../linux-wayland-output";
import type { LogoColorService } from "../logo-color-service";
import { MAC_PERMISSION_URLS } from "../mac-permission-urls";
import { exportDiagnostics, exportOpenBotData } from "../maintenance-service";
import { isTailscaleConnected } from "../private-network-detection";
import type { RemoteNetworkRoutePreferenceStore } from "../remote-network-route-preference-store";
import type { RemoteSessionCache } from "../remote-session-cache";
import type { RemoteSessionReusePreferenceStore } from "../remote-session-reuse-preference-store";
import { readSetupState, writeSetupState } from "../setup-store";
import { systemHourCycle } from "../system-hour-cycle";
import type { UpdateService } from "../update-service";
import {
  parseAnalyticsPreference,
  parseAppAppearancePreference,
  parseAppBehaviorPreferenceChange,
  parseAppInterfaceSizePreference,
  parseAppLanguagePreference,
  parseAppLogoColorPreference,
  parseChatWindowTarget,
  parseCrmBatchActionInput,
  parseCrmCancelJobInput,
  parseCrmKillSwitchInput,
  parseCrmPlanBatchesInput,
  parseCrmPostingIdInput,
  parseCrmPostingInput,
  parseCrmPostingUpdateInput,
  parseCrmScrapeCredentialInput,
  parseCrmScrapeCredentialSourceInput,
  parseCrmScrapeSettingsInput,
  parseCrmSendGateInput,
  parseCrmStudioDraftInput,
  parseCrmStudioLeadInput,
  parseCrmStudioLeadSegmentInput,
  parseCrmStudioLeadsInput,
  parseCrmStudioReason,
  parseCrmStudioSetStageInput,
  parseExternalDestination,
  parseExternalLinkPreference,
  parseRemoteNetworkRoutePreference,
  parseRemoteSessionReusePreference,
  parseRendererTimingReport,
  parseServerWindowTarget,
  parseSetup,
} from "./app-inputs";
import { stringPayload } from "./validation";

const OPENBOT_SITE = "https://openbot.run";

/** The first post that the social toast offers, encoded for a query string. */
function draftPost(translate: AppTranslate): string {
  return encodeURIComponent(translate("app.socialFollow.draftPost", { site: "openbot.run" }));
}

/**
 * Every destination `openExternal` may reach, as a closed table.
 *
 * Exported because the addresses are a product contract the checker cannot judge: a wrong one sends
 * a user who asked for an OpenCode Go key to some other site, and the type only says "a string".
 *
 * `mac-screen-recording` is not a web page. macOS opens a settings pane from a URL, and the table is
 * what keeps that address out of the renderer. It is the same pane the Computer Use panel opens, so
 * it is read from `mac-permission-urls.ts` rather than written twice. `hosted-server-contact` is a
 * `mailto:` address, which `openUrl` refuses; the web client opens the same constant.
 */
const EXTERNAL_DESTINATIONS: Record<ExternalDestination, string | ((translate: AppTranslate) => string)> = {
  "agent-setup": "https://github.com/PatriaAWijaya/Binder/blob/main/docs/TROUBLESHOOTING.md",
  "opencode-install": "https://opencode.ai/docs/",
  "opencode-auth": "https://opencode.ai/auth",
  "claude-install": "https://code.claude.com/docs",
  feedback: "https://x.com/intent/post?text=Feedback%20for%20BINDER%20%40norbertbodziony%3A%20",
  "report-problem": () => bugReportFormUrl(feedbackFacts()),
  message: "https://x.com/norbertbodziony",
  changelog: "https://openbot.run/changelog",
  guides: "https://openbot.run/guides",
  // A Redirect Rule in the openbot.run Cloudflare zone sends this to the current Discord invite.
  discord: "https://discord.openbot.run",
  github: "https://github.com/PatriaAWijaya/Binder",
  x: "https://x.com/BINDER_",
  threads: "https://www.threads.com/@openbot.run",
  instagram: "https://www.instagram.com/openbot.run/",
  tiktok: "https://www.tiktok.com/@openbot.run",
  facebook: "https://www.facebook.com/profile.php?id=61595425259628",
  linkedin: "https://www.linkedin.com/company/openbot-si/",
  reddit: "https://www.reddit.com/r/BINDER_/",
  // A post page that takes text opens with the first post in the app language. LinkedIn and Facebook
  // take only a link; Instagram and TikTok take nothing, so the renderer copies the post first.
  "x-post": (translate) => `https://x.com/intent/post?text=${draftPost(translate)}`,
  "threads-post": (translate) => `https://www.threads.com/intent/post?text=${draftPost(translate)}`,
  "linkedin-post": `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(OPENBOT_SITE)}`,
  "reddit-post": (translate) =>
    `https://www.reddit.com/r/BINDER_/submit?type=TEXT&title=${encodeURIComponent(translate("app.socialFollow.redditTitle"))}&text=${draftPost(translate)}`,
  "facebook-post": `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(OPENBOT_SITE)}`,
  "instagram-post": "https://www.instagram.com/",
  "tiktok-post": "https://www.tiktok.com/upload",
  "grok-bot-export": GROK_BOT_EXPORT_URL,
  "hosted-server-contact": HOSTED_SERVER_CONTACT_URL,
  download: DOWNLOAD_URL,
  "mac-screen-recording": MAC_PERMISSION_URLS["screen-recording"],
};

import { runCauseEffect } from "../../backend/effect-boundary";
import { DOWNLOAD_URL } from "../download-url";
import { openHttpLink } from "../message-link-relay";
import type { ResourceMonitor } from "../resource-monitor";
import type { StartupTiming } from "../startup-timing";
import type { TraceFile } from "../trace-file";
import { eventPayloadHandler, handler, type IpcGroupHandlers, payloadHandler } from "./define-ipc-group";

export interface AppIpcDependencies {
  service: AgentService;
  mailbox: MailboxStore;
  browser: BrowserHost;
  updater: UpdateService;
  setupFile: string;
  analyticsPreferences: AnalyticsPreferenceService;
  approvalAutomation: ApprovalAutomation;
  busyMessageMode: BusyMessageModePreferenceStore;
  agentDefaults: AgentDefaultsPreferenceStore;
  agentMemoryLimit: AgentMemoryLimitSetting;
  remoteSessionReuse: RemoteSessionReusePreferenceStore;
  remoteNetworkRoute: RemoteNetworkRoutePreferenceStore;
  /** Applies a changed network route to the devices that are connected to this computer now. */
  applyRemoteNetworkRoute: () => Promise<void>;
  remoteSessionCache: RemoteSessionCache;
  externalLinkPreference: ExternalLinkPreferenceStore;
  externalLinks: ExternalLinkOpener;
  /** Opens a web page in the program that the user chose in Settings. */
  openLink: (url: string) => Promise<void>;
  appBehavior: AppBehaviorService;
  language: LanguageService;
  logoColor: LogoColorService;
  appearance: AppearanceService;
  interfaceSize: InterfaceSizeService;
  initializeAgent: () => Promise<void>;
  appVariant: AppVariant;
  analyticsCaptureUrl: string | null;
  analyticsInstallId: string | null;
  getMainWindow: () => BrowserWindow | null;
  /** True for the main window's own `webContents`, not a chat window's. */
  isMainWindow: (sender: WebContents) => boolean;
  openChatWindow: (target: ChatWindowTarget) => void;
  chatWindowTargets: () => ChatWindowTarget[];
  trace: TraceFile;
  resources: ResourceMonitor;
  /** Null for a local server child, which reports no start. */
  startup: StartupTiming | null;
  /** The local CRM Studio runtime. Local only, never a joined server. */
  crmStudio: CrmStudioRuntime;
}

export function appIpcHandlers({
  service,
  mailbox,
  browser,
  updater,
  setupFile,
  analyticsPreferences,
  approvalAutomation,
  busyMessageMode,
  agentDefaults,
  agentMemoryLimit,
  remoteSessionReuse,
  remoteNetworkRoute,
  applyRemoteNetworkRoute,
  remoteSessionCache,
  externalLinkPreference,
  externalLinks,
  openLink,
  appBehavior,
  language,
  logoColor,
  appearance,
  interfaceSize,
  initializeAgent,
  appVariant,
  analyticsCaptureUrl,
  analyticsInstallId,
  getMainWindow,
  isMainWindow,
  openChatWindow,
  chatWindowTargets,
  trace,
  resources,
  startup,
  crmStudio,
}: AppIpcDependencies): Pick<IpcGroupHandlers, "app" | "maintenance"> {
  return {
    app: {
      getAppInfo: handler((): AppInfo => {
        const platform = process.platform;
        if (platform !== "darwin" && platform !== "win32" && platform !== "linux") {
          throw new Error(`Unsupported desktop platform: ${platform}`);
        }
        // electron-vite starts a script, so Electron reports its own version in development.
        const version = app.isPackaged ? app.getVersion() : developmentVersion;
        // Each state other than `enabled*` (such as `disabled_software` or `unavailable_software`)
        // composites on the CPU. This covers the GPU switch of `linux-gpu-mode.ts` and a GPU that
        // Chromium blocks, such as the llvmpipe driver of a server or a remote desktop.
        const softwareRendering = !app.getGPUFeatureStatus().gpu_compositing.startsWith("enabled");
        const hourCycle = systemHourCycle();
        const aboveAppsSupport = aboveAppsScreenSupport();
        return {
          name: app.getName(),
          version,
          platform,
          variant: appVariant,
          ...(analyticsCaptureUrl ? { analyticsCaptureUrl } : {}),
          ...(analyticsInstallId ? { analyticsInstallId } : {}),
          ...(softwareRendering ? { softwareRendering } : {}),
          ...(hourCycle ? { hourCycle } : {}),
          ...(aboveAppsSupport ? { aboveAppsSupport } : {}),
        };
      }),
      getSetupState: handler(() => runCauseEffect(readSetupState(setupFile))),
      getAnalyticsPreference: handler(() =>
        runCauseEffect(
          readSetupState(setupFile).pipe(Effect.flatMap((setup) => analyticsPreferences.read(setup.completed))),
        ),
      ),
      // An answer the user gave on another device comes before the regional default.
      getAnalyticsDefault: handler(
        (): AnalyticsPreference => ({
          enabled:
            analyticsPreferences.accountAnswer() ??
            analyticsOnByDefault(app.getLocaleCountryCode(), Intl.DateTimeFormat().resolvedOptions().timeZone),
        }),
      ),
      setAnalyticsPreference: payloadHandler(parseAnalyticsPreference, (parsed) =>
        runCauseEffect(analyticsPreferences.set(parsed.enabled, parsed.chosen === true)),
      ),
      // Any window can send its bounded counts. Only the main window's workspace load times the start,
      // and main times it on its own clock.
      reportRendererTiming: eventPayloadHandler(parseRendererTimingReport, (event, report) => {
        if (report.workspaceReady && isMainWindow(event.sender)) startup?.workspaceReady();
        resources.observeRendererTiming(report);
      }),
      getApprovalAutomation: handler(() => approvalAutomation.current()),
      getBusyMessageModePreference: handler(() => busyMessageMode.get()),
      getAgentDefaults: handler(() => agentDefaults.get()),
      getAgentMemoryLimitPreference: handler(() => agentMemoryLimit.get()),
      getRemoteSessionReusePreference: handler(() => remoteSessionReuse.get()),
      // Off removes the kept sessions at once. The sessions of this run then end when the app quits.
      setRemoteSessionReusePreference: payloadHandler(parseRemoteSessionReusePreference, async (parsed) => {
        const saved = await runCauseEffect(remoteSessionReuse.set(parsed));
        await Effect.runPromise(remoteSessionCache.setEnabled(saved.keepBetweenRuns));
        return saved;
      }),
      getRemoteNetworkRoute: handler(() => ({
        ...remoteNetworkRoute.get(),
        tailscaleConnected: isTailscaleConnected(),
      })),
      // The private route drops the connected devices, so each connects again without the relay.
      setRemoteNetworkRoute: payloadHandler(parseRemoteNetworkRoutePreference, async (parsed) => {
        const previous = remoteNetworkRoute.get();
        const saved = await runCauseEffect(remoteNetworkRoute.set(parsed));
        // A route that the host did not apply must not stay saved: the next connection would read it.
        await applyRemoteNetworkRoute().catch(async (error: unknown) => {
          await runCauseEffect(remoteNetworkRoute.set(previous));
          throw error;
        });
        return { ...saved, tailscaleConnected: isTailscaleConnected() };
      }),
      getAppBehaviorPreference: handler(() => runCauseEffect(appBehavior.get())),
      setAppBehaviorPreference: payloadHandler(parseAppBehaviorPreferenceChange, (parsed) =>
        runCauseEffect(appBehavior.set(parsed)),
      ),
      getAppLanguagePreference: handler(() => language.preference),
      setAppLanguagePreference: payloadHandler(parseAppLanguagePreference, (parsed) =>
        runCauseEffect(language.set(parsed)),
      ),
      getAppLogoColorPreference: handler(() => logoColor.preference),
      setAppLogoColorPreference: payloadHandler(parseAppLogoColorPreference, (parsed) =>
        runCauseEffect(logoColor.set(parsed)),
      ),
      getAppAppearancePreference: handler(() => appearance.preference),
      setAppAppearancePreference: payloadHandler(parseAppAppearancePreference, (parsed) =>
        runCauseEffect(appearance.set(parsed)),
      ),
      // Local only: the list is the fonts of this computer, and the font choice is per computer.
      listInstalledFonts: handler(() => runCauseEffect(listInstalledFonts())),
      getAppInterfaceSizePreference: handler(() => interfaceSize.preference),
      setAppInterfaceSizePreference: payloadHandler(parseAppInterfaceSizePreference, (parsed) =>
        runCauseEffect(interfaceSize.set(parsed)),
      ),
      saveSetup: payloadHandler(parseSetup, async (input): Promise<AppSetupState> => {
        // Before the setup file: once setup is complete, a missing choice reads as an older user's "on".
        const before = await runCauseEffect(readSetupState(setupFile));
        await runCauseEffect(analyticsPreferences.saveDefault(before.completed));
        const state = await runCauseEffect(writeSetupState(setupFile, input));
        await runCauseEffect(service.setPreferredProvider(input.preferredProvider, input.preferredModel));
        await initializeAgent();
        return state;
      }),
      openExternal: payloadHandler(parseExternalDestination, (parsed) => {
        const target = EXTERNAL_DESTINATIONS[parsed];
        return openLink(typeof target === "string" ? target : target(language.translate));
      }),
      getSentMessageStats: handler(() => service.readSentMessageStats()),
      openUrl: payloadHandler(stringPayload("URL", INPUT_LIMITS.browserUrl), (url) => openHttpLink(url, openLink)),
      checkCrmStudio: handler(() => checkCrmStudio()),
      // Local only: the bundled CRM services run on this computer. A joined
      // server keeps its own CRM surface and never answers these.
      getCrmActivation: handler(() => crmStudio.snapshot()),
      activateCrm: handler(() => crmStudio.activate()),
      retryCrmActivation: handler(() => crmStudio.retry()),
      recoverCrmActivation: payloadHandler(parseCrmStudioReason, (reason) => crmStudio.recover(reason)),
      openCrmStudio: handler(async () => {
        const url = crmStudio.studioUrl();
        if (url) await openLink(url);
        return crmStudio.snapshot();
      }),
      // Local only: the WhatsApp gateway and its session store run on this
      // computer. A joined server keeps its own CRM surface and never
      // answers these. Payloads carry state, a reason code, and the QR text
      // while waiting for a scan. No key, token, or path crosses.
      getCrmWhatsappLink: handler(() => crmStudio.whatsappLinkStatus()),
      startCrmWhatsappLink: handler(() => crmStudio.startWhatsappLink()),
      getCrmWhatsappQr: handler(() => crmStudio.whatsappLinkQr()),
      disconnectCrmWhatsappLink: handler(() => crmStudio.disconnectWhatsappLink()),
      // The licence screen. Local only. The status never carries the code.
      // The typed code is bounded here and checked in full in the runtime
      // before it is sealed. A wrong code changes nothing.
      getCrmLicence: handler(() => crmStudio.licenceStatus()),
      saveCrmLicence: payloadHandler(stringPayload("licence code", 1024), (code) => crmStudio.saveLicence(code)),
      // The Studio surface inside the app. Local only. The renderer names a
      // stage filter, a campaign id, or a lead id, checked before dispatch.
      // SQL is fixed in the main process and reads through the gateway.
      getCrmStudioOverview: handler(() => crmStudio.studioOverview()),
      getCrmStudioLeads: payloadHandler(parseCrmStudioLeadsInput, (input) => crmStudio.studioLeads(input)),
      getCrmStudioLead: payloadHandler(parseCrmStudioLeadInput, (input) => crmStudio.studioLead(input.leadId)),
      // Studio write actions. Local only. Ids and fixed choices, checked
      // before dispatch. Approving a draft queues it and sends nothing.
      setCrmStudioLeadStage: payloadHandler(parseCrmStudioSetStageInput, (input) => crmStudio.studioSetStage(input)),
      addCrmStudioLeadSegment: payloadHandler(parseCrmStudioLeadSegmentInput, (input) =>
        crmStudio.studioAddSegment(input),
      ),
      removeCrmStudioLeadSegment: payloadHandler(parseCrmStudioLeadSegmentInput, (input) =>
        crmStudio.studioRemoveSegment(input),
      ),
      approveCrmStudioDraft: payloadHandler(parseCrmStudioDraftInput, (input) => crmStudio.studioApproveDraft(input)),
      rejectCrmStudioDraft: payloadHandler(parseCrmStudioDraftInput, (input) => crmStudio.studioRejectDraft(input)),
      // The six CRM MCP plugins. Local only. State and tool counts only.
      getCrmMcpPlugins: handler(() => crmStudio.mcpPluginsStatus()),
      // The job queue. Local only. States, reasons, and counts only.
      getCrmJobs: handler(() => crmStudio.jobsStatus()),
      // Scrape all and cancel. Local only. Counts and a plain reason only.
      scrapeAllCrmJobs: handler(() => crmStudio.scrapeAllJobs()),
      cancelCrmJob: payloadHandler(parseCrmCancelJobInput, (input) => crmStudio.cancelJob(input)),
      // Group scrape reset. Local only. Counts and a plain reason only.
      getCrmScrapeReset: handler(() => crmStudio.scrapeResetStatus()),
      resetCrmScrape: handler(() => crmStudio.resetScrape()),
      // Force scrape settings. Local only. State, time, and interval.
      getCrmScrapeSettings: handler(() => crmStudio.scrapeSettings()),
      setCrmScrapeSettings: payloadHandler(parseCrmScrapeSettingsInput, (input) => crmStudio.setScrapeSettings(input)),
      // Official API and Apify credentials. Local only, typed in the form,
      // sealed in the main process like the licence. Status, save, delete,
      // and test results never carry the secret back.
      getCrmScrapeCredentials: handler(() => crmStudio.scrapeCredentials()),
      saveCrmScrapeCredential: payloadHandler(parseCrmScrapeCredentialInput, (input) =>
        crmStudio.saveScrapeCredential(input),
      ),
      deleteCrmScrapeCredential: payloadHandler(parseCrmScrapeCredentialSourceInput, (input) =>
        crmStudio.deleteScrapeCredential(input.source),
      ),
      testCrmScrapeCredential: payloadHandler(parseCrmScrapeCredentialSourceInput, (input) =>
        crmStudio.testScrapeCredential(input.source),
      ),
      // Campaign batches. Local only. Batch rows, honest states, counts.
      getCrmBatches: handler(() => crmStudio.batchesStatus()),
      planCrmBatches: payloadHandler(parseCrmPlanBatchesInput, (input) => crmStudio.planBatches(input)),
      approveCrmBatches: payloadHandler(parseCrmBatchActionInput, (input) => crmStudio.approveBatches(input)),
      setCrmKillSwitch: payloadHandler(parseCrmKillSwitchInput, (input) => crmStudio.setKillSwitch(input)),
      // Scheduled posting. Local only. No platform token crosses.
      getCrmPosting: handler(() => crmStudio.postingStatus()),
      createCrmPosting: payloadHandler(parseCrmPostingInput, (input) => crmStudio.createPosting(input)),
      updateCrmPosting: payloadHandler(parseCrmPostingUpdateInput, (input) => crmStudio.updatePosting(input)),
      approveCrmPosting: payloadHandler(parseCrmPostingIdInput, (input) => crmStudio.approvePosting(input)),
      cancelCrmPosting: payloadHandler(parseCrmPostingIdInput, (input) => crmStudio.cancelPosting(input)),
      publishNowCrmPosting: payloadHandler(parseCrmPostingIdInput, (input) => crmStudio.publishNowPosting(input)),
      setCrmSendGate: payloadHandler(parseCrmSendGateInput, (input) => crmStudio.setSendGate(input)),
      // The 14 day Tunda sweep. Local only. Counts and last state only.
      getCrmTundaSweep: handler(() => crmStudio.tundaSweepStatus()),
      runCrmTundaSweep: handler(() => crmStudio.runTundaSweep()),
      // Payment applications. Local only. The runtime runs the full
      // owner gate on every call. No owner email crosses.
      getCrmPaymentApplications: handler(() => crmStudio.paymentApplications()),
      // Moving old lead data. Local only. The main process picks the dump
      // file with its own dialog. The renderer sends no path and the status
      // payload carries no path, so a cancel returns the current status.
      getCrmMigration: handler(() => crmStudio.migrationStatus()),
      importCrmMigration: handler(async () => {
        const mainWindow = getMainWindow();
        const options: OpenDialogOptions = {
          title: language.translate("crm.migration.dialogTitle"),
          properties: ["openFile"],
          filters: [{ name: language.translate("crm.migration.dialogFilter"), extensions: ["sql", "txt"] }],
        };
        const result = mainWindow
          ? await dialog.showOpenDialog(mainWindow, options)
          : await dialog.showOpenDialog(options);
        const path = result.canceled ? undefined : result.filePaths[0];
        if (!path) return crmStudio.migrationStatus();
        return crmStudio.importMigration(path);
      }),
      restoreCrmMigration: handler(() => crmStudio.restoreMigration()),
      getExternalLinkPreference: handler(() => externalLinkPreference.get()),
      setExternalLinkPreference: payloadHandler(parseExternalLinkPreference, (parsed) =>
        runCauseEffect(externalLinkPreference.set(parsed)),
      ),
      listExternalLinkBrowsers: handler(() => runCauseEffect(externalLinks.listBrowsers())),
      chooseExternalLinkApp: handler(async (): Promise<ExternalLinkBrowser | null> => {
        const mainWindow = getMainWindow();
        // macOS shows an application bundle as one file, so the dialog can offer only applications.
        const options: OpenDialogOptions = {
          title: language.translate("dialog.chooseExternalLinkApp"),
          properties: ["openFile"],
          ...(process.platform === "darwin"
            ? {
                defaultPath: "/Applications",
                filters: [{ name: language.translate("dialog.filter.applications"), extensions: ["app"] }],
              }
            : {}),
        };
        const result = mainWindow
          ? await dialog.showOpenDialog(mainWindow, options)
          : await dialog.showOpenDialog(options);
        const path = result.canceled ? undefined : result.filePaths[0];
        return path ? { name: externalLinkAppName(path), path } : null;
      }),
      openChatWindow: payloadHandler(parseChatWindowTarget, openChatWindow),
      getChatWindows: handler(chatWindowTargets),
      openEmailWindow: payloadHandler(parseServerWindowTarget, () => {
        throw new Error("Email is not available in this build.");
      }),
      openDashboardWindow: payloadHandler(parseServerWindowTarget, () => {
        throw new Error("Dashboard is not available in this build.");
      }),
    },
    maintenance: {
      exportData: handler(() =>
        runCauseEffect(
          exportOpenBotData({ service, mailbox, parentWindow: getMainWindow(), translate: language.translate }),
        ),
      ),
      exportDiagnostics: handler(() =>
        runCauseEffect(
          exportDiagnostics({
            service,
            browser,
            updater,
            trace,
            resources,
            parentWindow: getMainWindow(),
            translate: language.translate,
          }),
        ),
      ),
    },
  };
}
