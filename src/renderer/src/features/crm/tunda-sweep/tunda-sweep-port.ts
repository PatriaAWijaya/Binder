// The boundary between the Tunda sweep panel and the host. The real port
// is built from IPC in CrmTundaSweepSection. Tests inject a fake. Counts
// and the last sweep state only. No payload crosses.

import type { CrmJobState, CrmRunTundaSweepResult, CrmTundaSweepStatus } from "@openbot/contracts/ipc";

export type { CrmJobState, CrmRunTundaSweepResult, CrmTundaSweepStatus };

export interface TundaSweepPort {
  getSweep(): Promise<CrmTundaSweepStatus>;
  runSweep(): Promise<CrmRunTundaSweepResult>;
}

export interface CrmTundaSweepText {
  title: string;
  intro: string;
  loading: string;
  runButton: string;
  refreshButton: string;
  inactive: string;
  failed: string;
  scheduleNote: string;
  sentNote: string;
  actionFailed: string;
  queuedDone: string;
  alreadyQueued: string;
  neverRun: string;
  lastSweepLabel: string;
  countsLine: (
    notDue: number,
    due: number,
    drafted: number,
    held: number,
    blocked: number,
    optout: number,
    sent: number,
  ) => string;
  stateLabel: Record<CrmJobState, string>;
}
