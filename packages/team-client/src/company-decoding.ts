// Company payloads from a joined server, for the desktop app, the web client and the mobile app.

import {
  type CompanyMemberList,
  type CompanyMemberRow,
  isCompanyClaimResult,
  isCompanyDeleteResult,
  isCompanyDivisionList,
  isCompanyDivisionRow,
  isCompanyGrantList,
  isCompanyInviteAccepted,
  isCompanyInviteCreated,
  isCompanyInviteList,
  isCompanyInviteRow,
  isCompanyJoinRequestList,
  isCompanyJoinRequestRow,
  isCompanyMemberList,
  isCompanyMemberRow,
  isCompanyOrg,
  isCompanyRow,
  isCompanyTeamList,
  isCompanyTeamRow,
  isOrgDirectionState,
  isOrgProposalRow,
  isProposeNextOrgDirectionResult,
} from "@openbot/contracts/ipc";
import { decodeBudgetPolicies } from "@openbot/contracts/ipc-budget-policies";
import { guardedDecoder } from "@openbot/contracts/ipc-decoding";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";

export const decodeRemoteCompany = guardedDecoder(isCompanyRow, "remote company");
export const decodeRemoteCompanyOrg = guardedDecoder(isCompanyOrg, "remote company org chart");

/** The budget policies a joined server answers with. A bad row fails the read, as a bad company row does. */
export function decodeRemoteBudgetPolicies(value: unknown) {
  return decodeBudgetPolicies(value);
}
// The division-v1 and team-v1 wire codecs carry no `humanRole`. A member row without
// `humanRole` has no role. Set the missing field to null, so the decoded row matches
// `CompanyMemberRow`. The org() path uses the company-v1 codec, which carries
// `humanRole`, so a role there stays unchanged. The same rule applies to the single
// row that a division or team member assign or remove returns.
function decodeRemoteCompanyMemberRow(value: unknown): CompanyMemberRow {
  const row =
    isDynamicRecord(value) && (value.humanRole === undefined || value.jobdesk === undefined)
      ? { ...value, humanRole: value.humanRole ?? null, jobdesk: value.jobdesk ?? null }
      : value;
  if (!isCompanyMemberRow(row)) throw new Error("Invalid remote company member.");
  return row;
}

export function decodeRemoteCompanyMemberList(value: unknown): CompanyMemberList {
  if (!isDynamicRecord(value) || !Array.isArray(value.members)) {
    throw new Error("Invalid remote company members.");
  }
  const decoded = { ...value, members: value.members.map(decodeRemoteCompanyMemberRow) };
  if (!isCompanyMemberList(decoded)) throw new Error("Invalid remote company members.");
  return decoded;
}

export const decodeRemoteCompanyMember = decodeRemoteCompanyMemberRow;
export const decodeRemoteCompanyDivisionList = guardedDecoder(isCompanyDivisionList, "remote company divisions");
export const decodeRemoteCompanyDivision = guardedDecoder(isCompanyDivisionRow, "remote company division");
export const decodeRemoteCompanyTeamList = guardedDecoder(isCompanyTeamList, "remote company teams");
export const decodeRemoteCompanyTeam = guardedDecoder(isCompanyTeamRow, "remote company team");
export const decodeRemoteCompanyInviteList = guardedDecoder(isCompanyInviteList, "remote company invites");
export const decodeRemoteCompanyInviteCreated = guardedDecoder(isCompanyInviteCreated, "remote company invite");
export const decodeRemoteCompanyInvite = guardedDecoder(isCompanyInviteRow, "remote company invite");
export const decodeRemoteCompanyJoinRequestList = guardedDecoder(
  isCompanyJoinRequestList,
  "remote company join requests",
);
export const decodeRemoteCompanyJoinRequest = guardedDecoder(isCompanyJoinRequestRow, "remote company join request");
export const decodeRemoteCompanyGrantList = guardedDecoder(isCompanyGrantList, "remote company grants");
export const decodeRemoteCompanyDeleteResult = guardedDecoder(isCompanyDeleteResult, "remote company delete result");
export const decodeRemoteOrgDirectionState = guardedDecoder(isOrgDirectionState, "remote organisation direction");
export const decodeRemoteOrgProposal = guardedDecoder(isOrgProposalRow, "remote organisation proposal");

/** The `{ enqueued }` answer of the propose-next route. A bad shape fails the call. */
export const decodeRemoteProposeNextOrgDirection = guardedDecoder(
  isProposeNextOrgDirectionResult,
  "remote propose next answer",
);
export const decodeRemoteCompanyInviteAccepted = guardedDecoder(
  isCompanyInviteAccepted,
  "remote company invite accept",
);
export const decodeRemoteCompanyClaimResult = guardedDecoder(isCompanyClaimResult, "remote company claim result");
