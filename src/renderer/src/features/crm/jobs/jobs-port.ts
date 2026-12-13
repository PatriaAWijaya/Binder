// The boundary between the job queue panel and the host. The real port is
// built from IPC in CrmJobsSection. Tests and stories inject a fake.
// States, reasons, attempts, and counts only. No payload crosses.

import type {
  CrmCancelJobResult,
  CrmJobKind,
  CrmJobReason,
  CrmJobState,
  CrmJobsStatus,
  CrmResetScrapeResult,
  CrmScrapeAllResult,
  CrmScrapeResetStatus,
  CrmScrapeRoute,
  CrmScrapeRouteReason,
  CrmScrapeSource,
} from "@openbot/contracts/ipc";

export type {
  CrmCancelJobResult,
  CrmJobKind,
  CrmJobReason,
  CrmJobState,
  CrmJobsStatus,
  CrmResetScrapeResult,
  CrmScrapeAllResult,
  CrmScrapeResetStatus,
  CrmScrapeSource,
};

export interface JobsPort {
  /** The newest jobs with states and plain reasons, plus counts. */
  getJobs(): Promise<CrmJobsStatus>;
  /** Queue one scrape job per registered source or group. Counts only. */
  scrapeAll(): Promise<CrmScrapeAllResult>;
  /** Cancel one queued job by id. */
  cancelJob(jobId: string): Promise<CrmCancelJobResult>;
  /** The group scrape state for the reset confirmation. Counts only. */
  getScrapeReset(): Promise<CrmScrapeResetStatus>;
  /** Reset the group scrape state. Counts and a plain reason only. */
  resetScrape(): Promise<CrmResetScrapeResult>;
}

export interface CrmJobsText {
  title: string;
  description: string;
  loading: string;
  refresh: string;
  empty: string;
  inactive: string;
  failed: string;
  countsHeading: string;
  scrapeAll: string;
  scrapeAllHelp: string;
  scrapeAllBusy: string;
  scrapeAllResult: (queued: number, targets: number, duplicates: number, overLimit: number) => string;
  scrapeAllNone: string;
  scrapeAllFailed: string;
  cancel: string;
  cancelDone: string;
  cancelFailed: string;
  resetTitle: string;
  resetHelp: string;
  resetButton: string;
  resetConfirmTitle: string;
  resetConfirmSummary: (queued: number, paused: number, history: number) => string;
  resetConfirmUntouched: string;
  resetRunningNote: (running: number) => string;
  resetConfirmButton: string;
  resetCancelButton: string;
  resetBusy: string;
  resetDone: (cancelledQueued: number, cancelledPaused: number, history: number) => string;
  resetNothing: string;
  resetRunningOnly: (running: number) => string;
  resetFailed: string;
  column: { job: string; source: string; status: string; reason: string; attempts: string; action: string };
  kindLabel: Record<CrmJobKind, string>;
  sourceLabel: Record<CrmScrapeSource, string>;
  stateLabel: Record<CrmJobState, string>;
  reasonLabel: Record<CrmJobReason, string>;
  resultRoute: Record<CrmScrapeRoute, string>;
  resultFallback: (reason: string) => string;
  routeReasonLabel: Record<CrmScrapeRouteReason, string>;
  resultIntervalManual: (ms: number) => string;
  resultIntervalRandom: (list: string) => string;
  resultIntervalNone: string;
  resultCounts: (found: number, inserted: number, duplicates: number, failed: number) => string;
}
