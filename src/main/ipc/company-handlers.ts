// The organisation of a server, for the renderer. This computer's host answers from its own
// company service, with the owner of this computer as the actor. A joined server answers through
// `company-v1`, `division-v1` and `team-v1` when it supports them. `acceptInvite` and
// `claimJoinRequest` have no Team API route in the frozen contracts, so on a joined server they
// refuse with the reason written at the gate instead of a bare throw.

import type { CompanyDeleteResult, DecideOrgProposalInput } from "@openbot/contracts/ipc";
import {
  parseAcceptCompanyInviteInput,
  parseArchiveCompanyMemberInput,
  parseAssignDivisionMemberInput,
  parseAssignTeamMemberInput,
  parseClaimCompanyJoinRequestInput,
  parseCompanyGrantsInput,
  parseCompanyJoinRequestInput,
  parseContractCeoInput,
  parseCreateCompanyDivisionInput,
  parseCreateCompanyInviteInput,
  parseCreateCompanyTeamInput,
  parseDecideOrgProposalInput,
  parseDeleteCompanyInput,
  parseMarkCompanyInviteSentInput,
  parseReadCompanyDivisionInput,
  parseReadCompanyTeamInput,
  parseRevokeCompanyInviteInput,
  parseSaveBudgetPoliciesInput,
  parseSetCeoFirstDirectionInput,
  parseSetCompanyGrantsInput,
  parseStartOrgDirectionInput,
  parseUpdateCompanyDivisionInput,
  parseUpdateCompanyInput,
  parseUpdateCompanyMemberInput,
  parseUpdateCompanyTeamInput,
} from "@openbot/contracts/ipc";
import { BUDGET_POLICY_ROUTES } from "@openbot/contracts/team-protocol/budget-policies-v1";
import {
  COMPANY_CONTRACT_CAPABILITY,
  COMPANY_CONTRACT_ROUTES,
  COMPANY_DECIDE_MODEL_CAPABILITY,
} from "@openbot/contracts/team-protocol/company-contract-v1";
import { COMPANY_CAPABILITY, COMPANY_ROUTES } from "@openbot/contracts/team-protocol/company-v1";
import type { TeamCurrentCapability } from "@openbot/contracts/team-protocol/current";
import { DIVISION_ROUTES } from "@openbot/contracts/team-protocol/division-v1";
import { TEAM_ORG_ROUTES } from "@openbot/contracts/team-protocol/team-v1";
import { sourceText } from "@openbot/i18n/source";
import {
  decodeRemoteBudgetPolicies,
  decodeRemoteCompany,
  decodeRemoteCompanyDeleteResult,
  decodeRemoteCompanyDivision,
  decodeRemoteCompanyDivisionList,
  decodeRemoteCompanyGrantList,
  decodeRemoteCompanyInvite,
  decodeRemoteCompanyInviteCreated,
  decodeRemoteCompanyInviteList,
  decodeRemoteCompanyJoinRequest,
  decodeRemoteCompanyJoinRequestList,
  decodeRemoteCompanyMember,
  decodeRemoteCompanyMemberList,
  decodeRemoteCompanyOrg,
  decodeRemoteCompanyTeam,
  decodeRemoteCompanyTeamList,
  decodeRemoteOrgDirectionState,
  decodeRemoteOrgProposal,
  decodeRemoteProposeNextOrgDirection,
} from "@openbot/team-client/company-decoding";
import { Effect } from "effect";
import { CompanyFailed } from "../../backend/company/company-errors";
import type { CompanyActor, CompanyServiceHandle } from "../../backend/company/company-service";
import { runCauseEffect } from "../../backend/effect-boundary";
import type { CeoSkillPackSkills } from "../ceo-skill-pack";
import { installCeoSkillPack } from "../ceo-skill-pack";
import type { ResponseDecoder } from "../remote-host-decoding";
import type { RemoteRequestInit } from "../remote-server-client";
import { RemoteRequestError } from "../remote-server-errors";
import type { RemoteWorkflowError } from "../remote-service-effects";
import type { IpcGroupHandlers } from "./define-ipc-group";
import { scopedHandler, scopedQueryHandler } from "./scoped-handler";

interface CompanyRemoteServers {
  supportsCapability(serverId: string, capability: TeamCurrentCapability): boolean;
  request<T>(
    serverId: string,
    path: string,
    decoder: ResponseDecoder<T>,
    init?: RemoteRequestInit,
  ): Effect.Effect<T, RemoteWorkflowError>;
}

/**
 * The servers on this computer, as the host route sees them: only the delete the deep clean
 * needs, plus the list that says whether a joined server is one of this computer's children.
 * Null in a local server, in server mode and on a hosted server, as in `TeamApiAdmin`.
 */
interface CompanyLocalServers {
  list(): { servers: readonly { serverId: string }[] };
  delete(serverId: string): Effect.Effect<void, { readonly cause: unknown }>;
}

interface CompanyIpcDependencies {
  company: CompanyServiceHandle;
  /** The marketplace service that installs the CEO skill pack after a contract. */
  skills: CeoSkillPackSkills;
  remoteServers: CompanyRemoteServers;
  /** The servers on this computer, or null where this process has none of its own. */
  localServers: CompanyLocalServers | null;
  /** The owner id of this computer's server, or null before it is configured. */
  localOwnerId: () => string | null;
  /** The id of this computer's server, or null before it is configured. */
  localServerId: () => string | null;
}

/**
 * Deep clean of a joined server (D1b). The organisation rows go first, over the Team API,
 * because deleting the child server first would kill the route that deletes them. Only then
 * does this computer delete the child server that hosted them, and only when the target is one
 * of its own children: a joined server hosted elsewhere is not on this computer, so there is
 * nothing to delete here and its deleted rows are the whole answer. When the remote delete
 * fails, the child server is never touched, so the rows and the server stay intact. When the
 * remote delete succeeds but the child delete fails, the rows are already gone, so the answer
 * is the failure, never a false success, and the failure says the server is still listed.
 */
export async function deleteRemoteCompany(
  mode: "archive" | "deep-clean",
  serverId: string,
  remoteDelete: () => Promise<CompanyDeleteResult>,
  localServers: CompanyLocalServers | null,
): Promise<CompanyDeleteResult> {
  const deleted = await remoteDelete();
  if (mode !== "deep-clean" || !localServers) return deleted;
  if (!localServers.list().servers.some((server) => server.serverId === serverId)) return deleted;
  try {
    await runCauseEffect(
      Effect.mapError(localServers.delete(serverId), (failure) => new CompanyFailed({ cause: failure.cause })),
    );
  } catch {
    throw new Error(sourceText("error.team.companyChildServerDeleteFailed"));
  }
  return deleted;
}

export function companyIpcHandlers({
  company,
  skills,
  remoteServers,
  localServers,
  localOwnerId,
  localServerId,
}: CompanyIpcDependencies): Pick<IpcGroupHandlers, "company"> {
  function remote<T>(serverId: string, path: string, decoder: ResponseDecoder<T>, body: unknown): Promise<T> {
    if (!remoteServers.supportsCapability(serverId, COMPANY_CAPABILITY))
      throw new Error(sourceText("error.team.companyUnsupported"));
    return runCauseEffect(remoteServers.request(serverId, path, decoder, { method: "POST", body }));
  }

  /** The contract route needs its own capability, on top of `company-v1` (B3). */
  function remoteContract<T>(serverId: string, path: string, decoder: ResponseDecoder<T>, body: unknown): Promise<T> {
    if (
      !remoteServers.supportsCapability(serverId, COMPANY_CAPABILITY) ||
      !remoteServers.supportsCapability(serverId, COMPANY_CONTRACT_CAPABILITY)
    )
      throw new Error(sourceText("error.team.companyUnsupported"));
    return runCauseEffect(remoteServers.request(serverId, path, decoder, { method: "POST", body }));
  }

  /** The local actor: the owner of this computer's server. A write without one has no company. */
  function localActor(): CompanyActor {
    const principalId = localOwnerId();
    if (!principalId) throw new Error(sourceText("error.team.companyNoCompany"));
    return { principalId, serverRole: "owner" };
  }

  function local<T>(operation: Effect.Effect<T, { readonly cause: unknown }>): Promise<T> {
    return runCauseEffect(operation);
  }

  /**
   * Deep clean (D32, Q4), as the host route does it: this computer's server goes first, and a
   * server that cannot be deleted leaves every organisation row intact and the caller answers
   * with the failure. Without a local server, or without this server's id, only the
   * organisation rows go, and the seed writes a fresh empty company at the next start.
   */
  function deleteServer(mode: "archive" | "deep-clean"): (() => Effect.Effect<void, CompanyFailed>) | undefined {
    const serverId = localServerId();
    if (mode !== "deep-clean" || !serverId || !localServers) return undefined;
    return () =>
      Effect.mapError(localServers.delete(serverId), (failure) => new CompanyFailed({ cause: failure.cause }));
  }

  return {
    company: {
      read: scopedQueryHandler({
        local: () => local(company.readCompany()),
        remote: (serverId) => remote(serverId, COMPANY_ROUTES.read, decodeRemoteCompany, {}),
      }),
      update: scopedHandler(parseUpdateCompanyInput, {
        local: (input) => local(company.updateCompany(input, localActor())),
        remote: (input, serverId) => remote(serverId, COMPANY_ROUTES.update, decodeRemoteCompany, input),
      }),
      archive: scopedQueryHandler({
        local: () => local(company.archiveCompany(localActor())),
        remote: (serverId) => remote(serverId, COMPANY_ROUTES.archive, decodeRemoteCompany, {}),
      }),
      unarchive: scopedQueryHandler({
        local: () => local(company.unarchiveCompany(localActor())),
        remote: (serverId) => remote(serverId, COMPANY_ROUTES.unarchive, decodeRemoteCompany, {}),
      }),
      delete: scopedHandler(parseDeleteCompanyInput, {
        local: (input) => local(company.deleteCompany(input.mode, localActor(), deleteServer(input.mode))),
        remote: (input, serverId) =>
          deleteRemoteCompany(
            input.mode,
            serverId,
            () => remote(serverId, COMPANY_ROUTES.delete, decodeRemoteCompanyDeleteResult, input),
            localServers,
          ),
      }),
      org: scopedQueryHandler({
        local: () => local(company.readOrg()),
        remote: (serverId) => remote(serverId, COMPANY_ROUTES.org, decodeRemoteCompanyOrg, {}),
      }),
      members: scopedQueryHandler({
        local: () => local(company.listMembers()),
        remote: (serverId) => remote(serverId, COMPANY_ROUTES.members, decodeRemoteCompanyMemberList, {}),
      }),
      memberUpdate: scopedHandler(parseUpdateCompanyMemberInput, {
        local: (input) => local(company.updateMember(input, localActor())),
        remote: (input, serverId) => remote(serverId, COMPANY_ROUTES.memberUpdate, decodeRemoteCompanyMember, input),
      }),
      memberArchive: scopedHandler(parseArchiveCompanyMemberInput, {
        local: (input) => local(company.archiveMember(input, localActor())),
        remote: (input, serverId) => remote(serverId, COMPANY_ROUTES.memberArchive, decodeRemoteCompanyMember, input),
      }),
      invites: scopedQueryHandler({
        local: () => local(company.listInvites()),
        remote: (serverId) => remote(serverId, COMPANY_ROUTES.invites, decodeRemoteCompanyInviteList, {}),
      }),
      inviteCreate: scopedHandler(parseCreateCompanyInviteInput, {
        local: (input) => local(company.createInvite(input, localActor())),
        remote: (input, serverId) =>
          remote(serverId, COMPANY_ROUTES.inviteCreate, decodeRemoteCompanyInviteCreated, input),
      }),
      inviteRevoke: scopedHandler(parseRevokeCompanyInviteInput, {
        local: (input) => local(company.revokeInvite(input.inviteId)),
        remote: (input, serverId) => remote(serverId, COMPANY_ROUTES.inviteRevoke, decodeRemoteCompanyInvite, input),
      }),
      inviteMarkSent: scopedHandler(parseMarkCompanyInviteSentInput, {
        local: (input) => local(company.markInviteSent(input.inviteId)),
        remote: (input, serverId) => remote(serverId, COMPANY_ROUTES.inviteMarkSent, decodeRemoteCompanyInvite, input),
      }),
      joinRequests: scopedQueryHandler({
        local: () => local(company.listJoinRequests()),
        remote: (serverId) => remote(serverId, COMPANY_ROUTES.joinRequests, decodeRemoteCompanyJoinRequestList, {}),
      }),
      joinRequestApprove: scopedHandler(parseCompanyJoinRequestInput, {
        local: (input) => local(company.approveJoinRequest(input.requestId, localActor())),
        remote: (input, serverId) =>
          remote(serverId, COMPANY_ROUTES.joinRequestApprove, decodeRemoteCompanyJoinRequest, input),
      }),
      joinRequestReject: scopedHandler(parseCompanyJoinRequestInput, {
        local: (input) => local(company.rejectJoinRequest(input.requestId, localActor())),
        remote: (input, serverId) =>
          remote(serverId, COMPANY_ROUTES.joinRequestReject, decodeRemoteCompanyJoinRequest, input),
      }),
      grants: scopedHandler(parseCompanyGrantsInput, {
        local: (input) => local(company.grantsOf(input.principalType, input.principalId)),
        remote: (input, serverId) => remote(serverId, COMPANY_ROUTES.grants, decodeRemoteCompanyGrantList, input),
      }),
      grantSet: scopedHandler(parseSetCompanyGrantsInput, {
        local: (input) => local(company.setGrants(input, localActor())),
        remote: (input, serverId) => remote(serverId, COMPANY_ROUTES.grantSet, decodeRemoteCompanyGrantList, input),
      }),
      divisions: scopedQueryHandler({
        local: () => local(company.listDivisions()),
        remote: (serverId) => remote(serverId, DIVISION_ROUTES.list, decodeRemoteCompanyDivisionList, {}),
      }),
      divisionCreate: scopedHandler(parseCreateCompanyDivisionInput, {
        local: (input) => local(company.createDivision(input)),
        // The `division-v1` create codec is frozen exact(["name", "description"]) (§26
        // D3): the model never rides to a remote host on create. The division is born
        // without a model there, and the user links one with the update route.
        remote: (input, serverId) =>
          remote(serverId, DIVISION_ROUTES.create, decodeRemoteCompanyDivision, {
            name: input.name,
            description: input.description ?? null,
          }),
      }),
      divisionRead: scopedHandler(parseReadCompanyDivisionInput, {
        local: (input) => local(company.readDivision(input.divisionId)),
        remote: (input, serverId) => remote(serverId, DIVISION_ROUTES.read, decodeRemoteCompanyDivision, input),
      }),
      divisionUpdate: scopedHandler(parseUpdateCompanyDivisionInput, {
        local: (input) => local(company.updateDivision(input)),
        remote: (input, serverId) => remote(serverId, DIVISION_ROUTES.update, decodeRemoteCompanyDivision, input),
      }),
      divisionDelete: scopedHandler(parseReadCompanyDivisionInput, {
        local: (input) => local(company.deleteDivision(input)),
        remote: (input, serverId) => remote(serverId, DIVISION_ROUTES.delete, decodeRemoteCompanyDivision, input),
      }),
      divisionMembers: scopedHandler(parseReadCompanyDivisionInput, {
        local: (input) => local(company.divisionMembers(input.divisionId)),
        remote: (input, serverId) => remote(serverId, DIVISION_ROUTES.members, decodeRemoteCompanyMemberList, input),
      }),
      divisionMemberAssign: scopedHandler(parseAssignDivisionMemberInput, {
        local: (input) => local(company.assignDivisionMember(input)),
        remote: (input, serverId) => remote(serverId, DIVISION_ROUTES.memberAssign, decodeRemoteCompanyMember, input),
      }),
      divisionMemberRemove: scopedHandler(parseAssignDivisionMemberInput, {
        local: (input) => local(company.removeDivisionMember(input)),
        remote: (input, serverId) => remote(serverId, DIVISION_ROUTES.memberRemove, decodeRemoteCompanyMember, input),
      }),
      teams: scopedQueryHandler({
        local: () => local(company.listTeams()),
        remote: (serverId) => remote(serverId, TEAM_ORG_ROUTES.list, decodeRemoteCompanyTeamList, {}),
      }),
      teamCreate: scopedHandler(parseCreateCompanyTeamInput, {
        local: (input) => local(company.createTeam(input)),
        remote: (input, serverId) => remote(serverId, TEAM_ORG_ROUTES.create, decodeRemoteCompanyTeam, input),
      }),
      teamRead: scopedHandler(parseReadCompanyTeamInput, {
        local: (input) => local(company.readTeam(input.teamId)),
        remote: (input, serverId) => remote(serverId, TEAM_ORG_ROUTES.read, decodeRemoteCompanyTeam, input),
      }),
      teamUpdate: scopedHandler(parseUpdateCompanyTeamInput, {
        local: (input) => local(company.updateTeam(input)),
        remote: (input, serverId) => remote(serverId, TEAM_ORG_ROUTES.update, decodeRemoteCompanyTeam, input),
      }),
      teamDelete: scopedHandler(parseReadCompanyTeamInput, {
        local: (input) => local(company.deleteTeam(input)),
        remote: (input, serverId) => remote(serverId, TEAM_ORG_ROUTES.delete, decodeRemoteCompanyTeam, input),
      }),
      teamMembers: scopedHandler(parseReadCompanyTeamInput, {
        local: (input) => local(company.teamMembers(input.teamId)),
        remote: (input, serverId) => remote(serverId, TEAM_ORG_ROUTES.members, decodeRemoteCompanyMemberList, input),
      }),
      teamMemberAssign: scopedHandler(parseAssignTeamMemberInput, {
        local: (input) => local(company.assignTeamMember(input)),
        remote: (input, serverId) => remote(serverId, TEAM_ORG_ROUTES.memberAssign, decodeRemoteCompanyMember, input),
      }),
      teamMemberRemove: scopedHandler(parseAssignTeamMemberInput, {
        local: (input) => local(company.removeTeamMember(input)),
        remote: (input, serverId) => remote(serverId, TEAM_ORG_ROUTES.memberRemove, decodeRemoteCompanyMember, input),
      }),
      acceptInvite: scopedHandler(parseAcceptCompanyInviteInput, {
        local: (input) => local(company.acceptInvite(input)),
        remote: () => {
          // No host can answer this: the frozen company contracts carry no accept route, so a
          // joined server cannot accept a company invite from here. The local host answers from
          // its own service instead.
          throw new Error(sourceText("error.team.companyUnsupported"));
        },
      }),
      claimJoinRequest: scopedHandler(parseClaimCompanyJoinRequestInput, {
        local: (input) => local(company.claimJoinRequest(input)),
        remote: () => {
          // No host can answer this: the frozen company contracts carry no claim route, so a
          // joined server cannot claim a join request from here. The local host answers from its
          // own service instead.
          throw new Error(sourceText("error.team.companyUnsupported"));
        },
      }),
      contractCeo: scopedHandler(parseContractCeoInput, {
        // The CEO skill pack installs in the background after the contract
        // succeeds. The install never fails the contract (V12).
        local: async (input) => {
          const contracted = await local(company.contractCeo(input, localActor()));
          void installCeoSkillPack(skills, input.ceoAgentId);
          return contracted;
        },
        remote: (input, serverId) =>
          remoteContract(serverId, COMPANY_CONTRACT_ROUTES.contractCeo, decodeRemoteCompany, input),
      }),
      setCeoFirstDirection: scopedHandler(parseSetCeoFirstDirectionInput, {
        local: (input) => local(company.setCeoFirstDirection(input, localActor())),
        remote: (input, serverId) =>
          remoteContract(serverId, COMPANY_CONTRACT_ROUTES.setCeoFirstDirection, decodeRemoteCompany, input),
      }),
      // O2/O3: the organisation direction. The reads are open to every member, as the company
      // read is; the mutations need the owner, as the contract above does.
      startOrgDirection: scopedHandler(parseStartOrgDirectionInput, {
        local: () => local(company.startDirection(localActor())),
        remote: (input, serverId) =>
          remoteContract(serverId, COMPANY_CONTRACT_ROUTES.startOrgDirection, decodeRemoteOrgDirectionState, input),
      }),
      readOrgDirection: scopedQueryHandler({
        local: () => local(company.directionState()),
        remote: (serverId) =>
          remoteContract(serverId, COMPANY_CONTRACT_ROUTES.readOrgDirection, decodeRemoteOrgDirectionState, {}),
      }),
      approveOrgDirection: scopedHandler(parseStartOrgDirectionInput, {
        local: () => local(company.approveDirection(localActor())),
        remote: (input, serverId) =>
          remoteContract(serverId, COMPANY_CONTRACT_ROUTES.approveOrgDirection, decodeRemoteOrgDirectionState, input),
      }),
      decideOrgProposal: scopedHandler(parseDecideOrgProposalInput, {
        local: (input) => local(company.decideProposal(input, localActor())),
        remote: (input, serverId) => {
          // §26: an older host's decide codec is exact without the model pair, so it
          // would refuse the whole decision. The pair rides only to a host that has
          // `company-decide-model-v1`; an older host decides from the proposal's own
          // model, and the division is born with it.
          const body: DecideOrgProposalInput = { proposalId: input.proposalId, decision: input.decision };
          if (input.note !== undefined) body.note = input.note;
          if (input.createTask !== undefined) body.createTask = input.createTask;
          if (remoteServers.supportsCapability(serverId, COMPANY_DECIDE_MODEL_CAPABILITY)) {
            if (input.modelProvider !== undefined) body.modelProvider = input.modelProvider;
            if (input.modelModel !== undefined) body.modelModel = input.modelModel;
          }
          return remoteContract(serverId, COMPANY_CONTRACT_ROUTES.decideOrgProposal, decodeRemoteOrgProposal, body);
        },
      }),
      proposeNextOrgDirection: scopedHandler(parseStartOrgDirectionInput, {
        local: async () => {
          const { enqueued } = await local(company.proposeNext());
          return { enqueued };
        },
        remote: (input, serverId) =>
          remoteContract(
            serverId,
            COMPANY_CONTRACT_ROUTES.proposeNextOrgDirection,
            decodeRemoteProposeNextOrgDirection,
            input,
          ),
      }),
      listBudgetPolicies: scopedQueryHandler({
        local: () => local(company.listBudgetPolicies()),
        // A host that has the company capability but predates this route answers 404: no
        // policies yet, not a failure. The Budgets tab hides editing while the list is null.
        remote: async (serverId) => {
          if (!remoteServers.supportsCapability(serverId, COMPANY_CAPABILITY)) return null;
          try {
            return await runCauseEffect(
              remoteServers.request(serverId, BUDGET_POLICY_ROUTES.list, decodeRemoteBudgetPolicies, {
                method: "POST",
                body: {},
              }),
            );
          } catch (error) {
            if (error instanceof RemoteRequestError && error.status === 404) return null;
            throw error;
          }
        },
      }),
      saveBudgetPolicies: scopedHandler(parseSaveBudgetPoliciesInput, {
        local: (input) => local(company.saveBudgetPolicies(input)),
        remote: async (input, serverId) => {
          try {
            return await remote(serverId, BUDGET_POLICY_ROUTES.save, decodeRemoteBudgetPolicies, input);
          } catch (error) {
            if (error instanceof RemoteRequestError && error.status === 404)
              throw new Error(sourceText("error.team.companyUnsupported"));
            throw error;
          }
        },
      }),
    },
  };
}
