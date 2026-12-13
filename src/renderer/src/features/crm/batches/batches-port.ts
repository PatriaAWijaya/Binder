// The boundary between the campaign batch panel and the host. The real
// port is built from IPC in CrmBatchesSection. Tests inject a fake.
// Batch rows, honest states, and counts only. No payload crosses.

import type {
  CrmBatchActionResult,
  CrmBatchesStatus,
  CrmBatchReason,
  CrmBatchState,
  CrmPlanBatchesResult,
} from "@openbot/contracts/ipc";

export type { CrmBatchActionResult, CrmBatchesStatus, CrmBatchReason, CrmBatchState, CrmPlanBatchesResult };

export interface BatchesPort {
  getBatches(): Promise<CrmBatchesStatus>;
  planBatches(campaignId: string, batchSize: number): Promise<CrmPlanBatchesResult>;
  approveBatches(campaignId: string): Promise<CrmBatchActionResult>;
  setKillSwitch(campaignId: string, on: boolean): Promise<CrmBatchActionResult>;
}

export interface CrmBatchesText {
  title: string;
  intro: string;
  loading: string;
  campaignLabel: string;
  batchSizeLabel: string;
  planButton: string;
  approveButton: string;
  killOnButton: string;
  killOffButton: string;
  refreshButton: string;
  empty: string;
  inactive: string;
  failed: string;
  approvalNote: string;
  quietNote: string;
  killNote: string;
  sentNote: string;
  postingLink: string;
  actionFailed: string;
  approveDone: string;
  killDone: string;
  killOffDone: string;
  planDone: (batches: number, eligible: number, held: number, blocked: number, optout: number) => string;
  batchLabel: (batch: number, size: number) => string;
  countsLine: (drafted: number, held: number, blocked: number, optout: number, sent: number) => string;
  stateLabel: Record<CrmBatchState, string>;
  reasonLabel: Record<Exclude<CrmBatchReason, null>, string>;
}
