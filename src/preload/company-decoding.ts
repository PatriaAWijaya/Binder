// What main answers for the company: the company row, the org chart, the members, divisions,
// teams, invites, join requests and grants, and the result of a change.

import {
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
import { decodeBudgetPolicies, decodeOptionalBudgetPolicies } from "@openbot/contracts/ipc-budget-policies";
import { guardedDecoder } from "@openbot/contracts/ipc-decoding";

export const decodeCompany = guardedDecoder(isCompanyRow, "company response");
export const decodeCompanyOrg = guardedDecoder(isCompanyOrg, "company org chart response");
export const decodeCompanyMemberList = guardedDecoder(isCompanyMemberList, "company members response");
export const decodeCompanyMember = guardedDecoder(isCompanyMemberRow, "company member response");
export const decodeCompanyDivisionList = guardedDecoder(isCompanyDivisionList, "company divisions response");
export const decodeCompanyDivision = guardedDecoder(isCompanyDivisionRow, "company division response");
export const decodeCompanyTeamList = guardedDecoder(isCompanyTeamList, "company teams response");
export const decodeCompanyTeam = guardedDecoder(isCompanyTeamRow, "company team response");
export const decodeCompanyInviteList = guardedDecoder(isCompanyInviteList, "company invites response");
export const decodeCompanyInviteCreated = guardedDecoder(isCompanyInviteCreated, "company invite response");
export const decodeCompanyInvite = guardedDecoder(isCompanyInviteRow, "company invite response");
export const decodeCompanyJoinRequestList = guardedDecoder(isCompanyJoinRequestList, "company join requests response");
export const decodeCompanyJoinRequest = guardedDecoder(isCompanyJoinRequestRow, "company join request response");
export const decodeCompanyGrantList = guardedDecoder(isCompanyGrantList, "company grants response");
export const decodeCompanyDeleteResult = guardedDecoder(isCompanyDeleteResult, "company delete response");
export const decodeCompanyInviteAccepted = guardedDecoder(isCompanyInviteAccepted, "company invite accept response");
// Plain names, like the other company decoders here: the FromHost twin of these lives in the
// team client (`decodeRemoteBudgetPolicies`), not under `src/main`, so no `FromMain` suffix.
export const decodeBudgetPoliciesPage = (value: unknown) => decodeBudgetPolicies(value);
export const decodeOptionalBudgetPoliciesPage = (value: unknown) => decodeOptionalBudgetPolicies(value);
export const decodeCompanyClaimResult = guardedDecoder(isCompanyClaimResult, "company claim response");
export const decodeOrgDirectionState = guardedDecoder(isOrgDirectionState, "organisation direction response");
export const decodeOrgProposal = guardedDecoder(isOrgProposalRow, "organisation proposal response");
export const decodeProposeNextOrgDirection = guardedDecoder(
  isProposeNextOrgDirectionResult,
  "propose next organisation direction response",
);
