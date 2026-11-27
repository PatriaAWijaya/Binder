import type { CompanyMemberRow, CompanyRow } from "@openbot/contracts/ipc";

/**
 * Whether the company finished setup (B1, columns; B3, D9, full validity): every contract column
 * is filled, and, when the caller passes them, the CEO is still an active member with the CEO
 * role, and the contracted provider is still connected. A check the caller does not pass is not
 * judged: a failed members or status read never strands the user on the Companies page. A
 * company written before migration 68 reads every column as null, so it is not complete. A host
 * from before migration 68 sends no contract columns at all, so it is not complete either.
 *
 * Honest limit: a provider with only a saved key (OpenCode with a custom endpoint) reads as
 * disconnected here, because this check looks at the provider state, while the wizard counts a
 * saved key as connected. Opening the wizard then resumes at the Contract step, where the user
 * presses Contract again.
 */
export function isCompanySetupComplete(
  company: CompanyRow | null | undefined,
  options?: {
    /** The members of the company, when the caller already read them. */
    members?: readonly CompanyMemberRow[] | undefined;
    /** Whether the contracted provider is still connected, when the caller knows. */
    providerConnected?: boolean | undefined;
  },
): boolean {
  if (!company) return false;
  const columns =
    company.ceoAgentId !== null &&
    company.ceoAgentId !== undefined &&
    company.ceoProvider !== null &&
    company.ceoProvider !== undefined &&
    company.ceoModel !== null &&
    company.ceoModel !== undefined &&
    company.ceoContractedAt !== null &&
    company.ceoContractedAt !== undefined &&
    company.ceoContractedBy !== null &&
    company.ceoContractedBy !== undefined;
  if (!columns) return false;
  if (options?.members) {
    const ceo = options.members.find(
      (member) => member.principalType === "agent" && member.principalId === company.ceoAgentId,
    );
    if (!ceo || ceo.status !== "active" || ceo.orgRole !== "ceo") return false;
  }
  if (options?.providerConnected === false) return false;
  return true;
}
