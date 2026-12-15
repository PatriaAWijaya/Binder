// The boundary between the WhatsApp link panel and the host. The real port
// is built from IPC in CrmWhatsappSection. Tests and stories inject a fake.

import type { CrmWhatsappLinkReason, CrmWhatsappLinkState, CrmWhatsappLinkStatus } from "@openbot/contracts/ipc";

export type { CrmWhatsappLinkReason, CrmWhatsappLinkState, CrmWhatsappLinkStatus };

export interface WhatsappLinkPort {
  /** Read the real link state from the gateway. Never a stored flag. */
  getStatus(): Promise<CrmWhatsappLinkStatus>;
  /** Start linking. This is the explicit press that creates the session. */
  startLink(): Promise<CrmWhatsappLinkStatus>;
  /** Read a fresh QR while waiting for a scan. */
  getQr(): Promise<CrmWhatsappLinkStatus>;
  /** Unlink WhatsApp. Linking again needs a new scan. */
  disconnect(): Promise<CrmWhatsappLinkStatus>;
  /**
   * Push link changes from the main process. The event never carries the QR.
   * Return a function that removes the listener.
   */
  subscribe(listener: (status: CrmWhatsappLinkStatus) => void): () => void;
}

export interface CrmWhatsappReasonText {
  message: string;
  recoveryLabel: string;
}

export interface CrmWhatsappText {
  title: string;
  description: string;
  statusHeading: string;
  statusLabel: Record<CrmWhatsappLinkState, string>;
  statusDescription: Record<CrmWhatsappLinkState, string>;
  /** Shown while the session starts and no QR can be scanned yet. */
  waitingPreparing: string;
  /** Neutral state before the first real read answers. Never a failure. */
  checkingLabel: string;
  checkingDescription: string;
  stepsHeading: string;
  stepOpen: string;
  stepLinked: string;
  stepScan: string;
  qrLabel: string;
  qrPreparing: string;
  qrExpired: string;
  actionLabel: {
    link: string;
    reconnect: string;
    refreshQr: string;
    unlink: string;
    confirmUnlink: string;
    cancel: string;
    cancelLinking: string;
    busy: string;
  };
  confirmUnlinkText: string;
  reasonText: Record<CrmWhatsappLinkReason, CrmWhatsappReasonText>;
}

/** Reasons whose one recovery action is to read the state again. */
export function recoveryReadsStatus(reason: CrmWhatsappLinkReason): boolean {
  return reason === "gateway-inactive" || reason === "gateway-unreachable" || reason === "unlink-incomplete";
}
