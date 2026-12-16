// Boundary between the CRM Studio shell (rail, Dashboard, Database,
// Campaign, Chat, Setting) and the host. The real port is built from IPC
// in CrmStudioShellSection. Tests inject a fake with synthetic data that
// never reaches a real profile. Every value shown comes from these reads:
// connected account, project, database, campaign, inbox, and lead rows are
// real work results, never placeholder text. Empty reads render an honest
// empty state with the next action.

import type {
  CrmBatchActionResult,
  CrmBatchesStatus,
  CrmLicenceStatus,
  CrmPlanBatchesResult,
  CrmScrapeAllResult,
  CrmStudioLeadDetail,
  CrmStudioOverview,
  CrmWhatsappLinkStatus,
} from "@openbot/contracts/ipc";

export type { CrmBatchesStatus, CrmLicenceStatus, CrmStudioLeadDetail, CrmStudioOverview, CrmWhatsappLinkStatus };

export interface ShellPort {
  getOverview(): Promise<CrmStudioOverview>;
  getWhatsapp(): Promise<CrmWhatsappLinkStatus>;
  getLicence(): Promise<CrmLicenceStatus>;
  getBatches(): Promise<CrmBatchesStatus>;
  /** Queue one scrape job per registered source or group. */
  scrapeAll(): Promise<CrmScrapeAllResult>;
  planBatches(campaignId: string, batchSize: number): Promise<CrmPlanBatchesResult>;
  approveBatches(campaignId: string): Promise<CrmBatchActionResult>;
  setKillSwitch(campaignId: string, on: boolean): Promise<CrmBatchActionResult>;
  getLead(leadId: string): Promise<CrmStudioLeadDetail>;
  approveDraft(draftId: string): Promise<unknown>;
  rejectDraft(draftId: string): Promise<unknown>;
}

export type ShellPage = "dashboard" | "database" | "campaign" | "chat" | "setting";

export interface CrmShellText {
  title: string;
  railLabel: string;
  dashboard: string;
  database: string;
  campaign: string;
  chat: string;
  setting: string;
  connectedAccounts: string;
  projects: string;
  databaseByProject: string;
  inboxList: string;
  accountName: string;
  projectName: string;
  databaseName: string;
  databaseSource: string;
  scrapeData: string;
  sourceChannel: string;
  groupChannel: string;
  scrapeCommand: string;
  scrape: string;
  campaignName: string;
  channelName: string;
  campaignCommand: string;
  attachMedia: string;
  link: string;
  runCampaign: string;
  inbox: string;
  funnelStatus: string;
  inboxPerFunnel: string;
  allProjects: string;
  allDatabases: string;
  allSources: string;
  allCampaigns: string;
  noAccount: string;
  connectWhatsapp: string;
  emptyProjects: string;
  emptyDatabases: string;
  emptyInbox: string;
  goDatabase: string;
  goCampaign: string;
  goChat: string;
  leadCount: (count: number) => string;
  draftWaiting: string;
  queued: string;
  localNote: string;
  scrapeNote: string;
  scrapeQueued: (queued: number, targets: number) => string;
  scrapeNone: string;
  scrapeFailed: string;
  notConnectedBackend: string;
  mediaLinkNote: string;
  runNote: string;
  runDone: (batches: number, eligible: number) => string;
  runFailed: string;
  batchResults: string;
  emptyBatches: string;
  killSwitch: string;
  killOn: string;
  killOff: string;
  killDone: string;
  approveFirstBatch: string;
  approveDone: string;
  chatEmpty: string;
  guardrailNote: string;
  loading: string;
  inactive: string;
  failed: string;
  refresh: string;
  whatsappLabel: string;
  whatsappStatus: Record<string, string>;
  licenceStatus: Record<string, string>;
  stageLabel: Record<string, string>;
  channelLabel: (value: string) => string;
  campaignStatusLabel: (value: string) => string;
  sourceLabel: Record<string, string>;
  batchStateLabel: Record<string, string>;
  approveDraft: string;
  rejectDraft: string;
  noMessages: string;
  directionLabel: (value: string) => string;
  messageStatusLabel: (value: string) => string;
}
