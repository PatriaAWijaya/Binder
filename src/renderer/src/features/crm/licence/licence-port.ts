// The boundary between the licence panel and the host. The real port is
// built from IPC in CrmLicenceSection. Tests and stories inject a fake. The
// typed code travels only in saveCode. It never comes back.

import type {
  CrmLicenceInvalidReason,
  CrmLicenceSaveRefusal,
  CrmLicenceSaveResult,
  CrmLicenceState,
  CrmLicenceStatus,
  CrmLicenceTierName,
  CrmStudioStatus,
} from "@openbot/contracts/ipc";

export type {
  CrmLicenceInvalidReason,
  CrmLicenceSaveRefusal,
  CrmLicenceSaveResult,
  CrmLicenceState,
  CrmLicenceStatus,
  CrmLicenceTierName,
};

export interface LicencePort {
  /** Read the real licence state from the main process. Never a stored flag. */
  getStatus(): Promise<CrmLicenceStatus>;
  /** Check and seal a typed code. A wrong code changes nothing. */
  saveCode(code: string): Promise<CrmLicenceSaveResult>;
  /** Try activation again after a valid code was saved. */
  activate(): Promise<CrmStudioStatus>;
}

export interface CrmLicenceText {
  title: string;
  description: string;
  statusHeading: string;
  loading: string;
  statusLabel: Record<CrmLicenceState, string>;
  statusDescription: Record<CrmLicenceState, string>;
  tierLabel: Record<CrmLicenceTierName, string>;
  /** One line with the tier, the account limit, and the end date. */
  activeDetail: (tier: string, accounts: number, date: string) => string;
  /** One line for a licence with no end date. */
  activeDetailNoExpiry: (tier: string, accounts: number) => string;
  expiredDetail: (tier: string, accounts: number, date: string) => string;
  pricesHeading: string;
  priceLine: Record<CrmLicenceTierName, string>;
  codeLabel: string;
  codePlaceholder: string;
  codeHelp: string;
  actionLabel: {
    save: string;
    saveNew: string;
    activate: string;
    retryActivate: string;
    enterAnother: string;
    busy: string;
  };
  savedText: string;
  activationActiveText: string;
  activationFailedText: string;
  reasonText: Record<CrmLicenceInvalidReason, string>;
  refusalText: Record<CrmLicenceSaveRefusal, string>;
}

/**
 * The local shape check before a code is sent to be saved. It only catches
 * an obvious typo or a wrong paste. The main process checks the code in
 * full, signature included, before anything is written.
 */
export function isLicenceCodeShape(code: string): boolean {
  const clean = code.replace(/[\s-]/gu, "").toUpperCase();
  if (clean.length < 120 || clean.length > 700) return false;
  return /^CRM[ABCU][ABCDEFGHJKLMNPQRSTUVWXYZ23456789]+$/u.test(clean);
}
