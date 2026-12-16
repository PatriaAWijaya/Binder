import type { EmailSyncStatus } from "@openbot/contracts/ipc";
import { EMAIL_MULTI_ACCOUNT_CAPABILITY } from "@openbot/contracts/team-protocol/email-v1";

export function seesEveryMailbox(capabilities: ReadonlySet<string>): boolean {
  return capabilities.has(EMAIL_MULTI_ACCOUNT_CAPABILITY);
}

export function singleMailboxSync(
  accounts: readonly EmailSyncStatus[],
  defaultAccountId: string | null,
): EmailSyncStatus[] {
  return accounts.filter((status) => status.accountId === defaultAccountId);
}
