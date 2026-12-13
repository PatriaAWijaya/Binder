// The boundary between the job queue panel and the host. The real port is
// built from IPC in CrmJobsSection. Tests and stories inject a fake.
// States, reasons, attempts, and counts only. No payload crosses.

import type { CrmJobKind, CrmJobReason, CrmJobState, CrmJobsStatus } from "@openbot/contracts/ipc";

export type { CrmJobKind, CrmJobReason, CrmJobState, CrmJobsStatus };

export interface JobsPort {
  /** The newest jobs with states and plain reasons, plus counts. */
  getJobs(): Promise<CrmJobsStatus>;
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
  column: { job: string; status: string; reason: string; attempts: string };
  kindLabel: Record<CrmJobKind, string>;
  stateLabel: Record<CrmJobState, string>;
  reasonLabel: Record<CrmJobReason, string>;
}
