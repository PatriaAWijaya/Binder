// The boundary between the scheduled posting panel and the host. The
// real port is built from IPC in CrmPostingSection. Tests inject a fake.
// Schedules, channel state, cap used today, and the shared send gate
// only. No platform token crosses.

import type {
  CrmPostingChannel,
  CrmPostingInput,
  CrmPostingResult,
  CrmPostingState,
  CrmPostingStatus,
  CrmPostingUnavailableChannel,
  CrmPostingUpdateInput,
  CrmSendGateInput,
} from "@openbot/contracts/ipc";

export type {
  CrmPostingChannel,
  CrmPostingInput,
  CrmPostingResult,
  CrmPostingState,
  CrmPostingStatus,
  CrmPostingUnavailableChannel,
  CrmPostingUpdateInput,
  CrmSendGateInput,
};

export interface PostingPort {
  getPosting(): Promise<CrmPostingStatus>;
  createPosting(input: CrmPostingInput): Promise<CrmPostingResult>;
  updatePosting(input: CrmPostingUpdateInput): Promise<CrmPostingResult>;
  approvePosting(id: string): Promise<CrmPostingResult>;
  cancelPosting(id: string): Promise<CrmPostingResult>;
  publishNowPosting(id: string): Promise<CrmPostingResult>;
  setSendGate(input: CrmSendGateInput): Promise<CrmPostingStatus>;
}

export interface CrmPostingText {
  title: string;
  intro: string;
  windowNote: string;
  approvalNote: string;
  mediaNote: string;
  loading: string;
  inactive: string;
  failed: string;
  refreshButton: string;
  channelLabel: string;
  targetLabel: string;
  bodyLabel: string;
  mediaLabel: string;
  timeLabel: string;
  saveDraftButton: string;
  approveScheduleButton: string;
  saveEditButton: string;
  cancelEditButton: string;
  editButton: string;
  approveButton: string;
  cancelButton: string;
  publishNowButton: string;
  empty: string;
  gateTitle: string;
  gateKillOn: string;
  gateKillOff: string;
  gateKillOnButton: string;
  gateKillOffButton: string;
  capLabel: string;
  capSaveButton: string;
  capUsedLine: (used: number, cap: number) => string;
  channelName: Record<CrmPostingChannel | CrmPostingUnavailableChannel, string>;
  connectedLabel: string;
  notConnectedLabel: string;
  notAvailableLabel: string;
  stateLabel: Record<CrmPostingState, string>;
  lateLabel: string;
  attemptsLine: (attempts: number) => string;
  actionFailed: string;
  savedDraft: string;
  savedApproved: string;
  savedEdit: string;
  done: string;
  reasonLabel: Record<Exclude<CrmPostingResult["reason"], null>, string>;
}
