import type { BINDERDesktopApi } from "@openbot/contracts/ipc";
import type { CompanySignInCalls } from "./features/servers/ServerCompanySignInSection";

/**
 * What the app shell and the cross-domain root modules reach in main, plus the shell actions
 * (`openUrl`, `openExternal`) that several domains share.
 */
export interface AppPort {
  getAppInfo: BINDERDesktopApi["getAppInfo"];
  getAppAppearancePreference: BINDERDesktopApi["getAppAppearancePreference"];
  getAppInterfaceSizePreference: BINDERDesktopApi["getAppInterfaceSizePreference"];
  getAppLanguagePreference: BINDERDesktopApi["getAppLanguagePreference"];
  getAppLogoColorPreference: BINDERDesktopApi["getAppLogoColorPreference"];
  listInstalledFonts: BINDERDesktopApi["listInstalledFonts"];
  onAppAppearancePreference: BINDERDesktopApi["onAppAppearancePreference"];
  onAppInterfaceSizePreference: BINDERDesktopApi["onAppInterfaceSizePreference"];
  onAppLanguagePreference: BINDERDesktopApi["onAppLanguagePreference"];
  onAppLogoColorPreference: BINDERDesktopApi["onAppLogoColorPreference"];
  openExternal: BINDERDesktopApi["openExternal"];
  getSentMessageStats: BINDERDesktopApi["getSentMessageStats"];
  reportRendererTiming: BINDERDesktopApi["reportRendererTiming"];
  openUrl: BINDERDesktopApi["openUrl"];
  checkCrmStudio: BINDERDesktopApi["checkCrmStudio"];
  getCrmActivation: BINDERDesktopApi["getCrmActivation"];
  activateCrm: BINDERDesktopApi["activateCrm"];
  retryCrmActivation: BINDERDesktopApi["retryCrmActivation"];
  recoverCrmActivation: BINDERDesktopApi["recoverCrmActivation"];
  openCrmStudio: BINDERDesktopApi["openCrmStudio"];
  onCrmActivationStatus: BINDERDesktopApi["onCrmActivationStatus"];
  getCrmWhatsappLink: BINDERDesktopApi["getCrmWhatsappLink"];
  startCrmWhatsappLink: BINDERDesktopApi["startCrmWhatsappLink"];
  getCrmWhatsappQr: BINDERDesktopApi["getCrmWhatsappQr"];
  disconnectCrmWhatsappLink: BINDERDesktopApi["disconnectCrmWhatsappLink"];
  onCrmWhatsappLinkStatus: BINDERDesktopApi["onCrmWhatsappLinkStatus"];
  getCrmLicence: BINDERDesktopApi["getCrmLicence"];
  saveCrmLicence: BINDERDesktopApi["saveCrmLicence"];
  getCrmStudioOverview: BINDERDesktopApi["getCrmStudioOverview"];
  getCrmStudioLeads: BINDERDesktopApi["getCrmStudioLeads"];
  getCrmStudioLead: BINDERDesktopApi["getCrmStudioLead"];
  setCrmStudioLeadStage: BINDERDesktopApi["setCrmStudioLeadStage"];
  addCrmStudioLeadSegment: BINDERDesktopApi["addCrmStudioLeadSegment"];
  removeCrmStudioLeadSegment: BINDERDesktopApi["removeCrmStudioLeadSegment"];
  approveCrmStudioDraft: BINDERDesktopApi["approveCrmStudioDraft"];
  rejectCrmStudioDraft: BINDERDesktopApi["rejectCrmStudioDraft"];
  getCrmMcpPlugins: BINDERDesktopApi["getCrmMcpPlugins"];
  getCrmJobs: BINDERDesktopApi["getCrmJobs"];
  scrapeAllCrmJobs: BINDERDesktopApi["scrapeAllCrmJobs"];
  cancelCrmJob: BINDERDesktopApi["cancelCrmJob"];
  getCrmScrapeReset: BINDERDesktopApi["getCrmScrapeReset"];
  resetCrmScrape: BINDERDesktopApi["resetCrmScrape"];
  getCrmScrapeSettings: BINDERDesktopApi["getCrmScrapeSettings"];
  setCrmScrapeSettings: BINDERDesktopApi["setCrmScrapeSettings"];
  getCrmScrapeCredentials: BINDERDesktopApi["getCrmScrapeCredentials"];
  saveCrmScrapeCredential: BINDERDesktopApi["saveCrmScrapeCredential"];
  deleteCrmScrapeCredential: BINDERDesktopApi["deleteCrmScrapeCredential"];
  testCrmScrapeCredential: BINDERDesktopApi["testCrmScrapeCredential"];
  getCrmBatches: BINDERDesktopApi["getCrmBatches"];
  planCrmBatches: BINDERDesktopApi["planCrmBatches"];
  approveCrmBatches: BINDERDesktopApi["approveCrmBatches"];
  setCrmKillSwitch: BINDERDesktopApi["setCrmKillSwitch"];
  getCrmPosting: BINDERDesktopApi["getCrmPosting"];
  createCrmPosting: BINDERDesktopApi["createCrmPosting"];
  updateCrmPosting: BINDERDesktopApi["updateCrmPosting"];
  approveCrmPosting: BINDERDesktopApi["approveCrmPosting"];
  cancelCrmPosting: BINDERDesktopApi["cancelCrmPosting"];
  publishNowCrmPosting: BINDERDesktopApi["publishNowCrmPosting"];
  setCrmSendGate: BINDERDesktopApi["setCrmSendGate"];
  getCrmTundaSweep: BINDERDesktopApi["getCrmTundaSweep"];
  runCrmTundaSweep: BINDERDesktopApi["runCrmTundaSweep"];
  getCrmPaymentApplications: BINDERDesktopApi["getCrmPaymentApplications"];
  getCrmMigration: BINDERDesktopApi["getCrmMigration"];
  importCrmMigration: BINDERDesktopApi["importCrmMigration"];
  restoreCrmMigration: BINDERDesktopApi["restoreCrmMigration"];
  openChatWindow: BINDERDesktopApi["openChatWindow"];
  getChatWindows: BINDERDesktopApi["getChatWindows"];
  onChatWindows: BINDERDesktopApi["onChatWindows"];
  onQuitShortcutHint: BINDERDesktopApi["onQuitShortcutHint"];
  setAppAppearancePreference: BINDERDesktopApi["setAppAppearancePreference"];
  setAppInterfaceSizePreference: BINDERDesktopApi["setAppInterfaceSizePreference"];
  setAppLanguagePreference: BINDERDesktopApi["setAppLanguagePreference"];
  setAppLogoColorPreference: BINDERDesktopApi["setAppLogoColorPreference"];
  agent: Pick<
    BINDERDesktopApi["agent"],
    "readConversationPage" | "searchConversationMessages" | "searchConversationFiles" | "listRoutines" | "listAgents"
  >;
  agentTemplates: Pick<BINDERDesktopApi["agentTemplates"], "onOpenLink" | "takePendingLink">;
  acpRegistry: BINDERDesktopApi["acpRegistry"];
  hostedSites: BINDERDesktopApi["hostedSites"];
  billing: BINDERDesktopApi["billing"];
  license: BINDERDesktopApi["license"];
  auth: CompanySignInCalls;
  hostedServers: BINDERDesktopApi["hostedServers"];
  routineFeed: BINDERDesktopApi["routineFeed"];
  events: BINDERDesktopApi["events"];
  plugins: Pick<BINDERDesktopApi["plugins"], "onOpenListing" | "takePendingListing">;
  marketplace: Pick<BINDERDesktopApi["marketplace"], "onOpenListing" | "takePendingListing">;
  servers: Pick<BINDERDesktopApi["servers"], "onInvite" | "takePendingInvite">;
}

/** Read on each call: tests and stories replace `window.openbot` per case. */
export function appPort(): AppPort {
  return window.openbot;
}
