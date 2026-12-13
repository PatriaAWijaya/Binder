// The boundary between the payment panel and the host. The real port is
// built from IPC in CrmPaymentSection. Tests inject a fake. The result
// carries a state, a plain reason code, and the application list only
// when the owner gate allowed the call. No owner email crosses.

import type { CrmPaymentApplicationStatus, CrmPaymentApplications, CrmPaymentGateReason } from "@openbot/contracts/ipc";

export type { CrmPaymentApplicationStatus, CrmPaymentApplications, CrmPaymentGateReason };

export interface PaymentPort {
  getApplications(): Promise<CrmPaymentApplications>;
}

export interface CrmPaymentText {
  title: string;
  description: string;
  readOnlyNote: string;
  loading: string;
  loadFailed: string;
  refresh: string;
  inactive: string;
  empty: string;
  denied: Record<CrmPaymentGateReason, string>;
  refLabel: string;
  tierLabel: string;
  kontakLabel: string;
  pesanLabel: string;
  statusLabel: string;
  createdLabel: string;
  decidedLabel: string;
  notDecided: string;
  noMessage: string;
  statusLabelByStatus: Record<CrmPaymentApplicationStatus, string>;
}
