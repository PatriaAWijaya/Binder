// The boundary between the job queue panel and the host. The real port is
// built from IPC in CrmJobsSection. Tests and stories inject a fake.
// States, reasons, attempts, and counts only. No payload crosses.

import type {
  CrmCancelJobResult,
  CrmJobKind,
  CrmJobReason,
  CrmJobState,
  CrmJobsStatus,
  CrmScrapeAllResult,
  CrmScrapeSource,
} from "@openbot/contracts/ipc";

export type {
  CrmCancelJobResult,
  CrmJobKind,
  CrmJobReason,
  CrmJobState,
  CrmJobsStatus,
  CrmScrapeAllResult,
  CrmScrapeSource,
};

export interface JobsPort {
  /** The newest jobs with states and plain reasons, plus counts. */
  getJobs(): Promise<CrmJobsStatus>;
  /** Queue one scrape job per registered source or group. Counts only. */
  scrapeAll(): Promise<CrmScrapeAllResult>;
  /** Cancel one queued job by id. */
  cancelJob(jobId: string): Promise<CrmCancelJobResult>;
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
  column: { job: string; source: string; status: string; reason: string; attempts: string; action: string };
  kindLabel: Record<CrmJobKind, string>;
  sourceLabel: Record<CrmScrapeSource, string>;
  stateLabel: Record<CrmJobState, string>;
  reasonLabel: Record<CrmJobReason, string>;
}
