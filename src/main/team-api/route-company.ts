import {
  parseArchiveCompanyMemberInput,
  parseCompanyGrantsInput,
  parseCompanyJoinRequestInput,
  parseContractCeoInput,
  parseCreateCompanyInviteInput,
  parseDecideOrgProposalInput,
  parseDeleteCompanyInput,
  parseMarkCompanyInviteSentInput,
  parseRevokeCompanyInviteInput,
  parseSaveBudgetPoliciesInput,
  parseSetCeoFirstDirectionInput,
  parseSetCompanyGrantsInput,
  parseUpdateCompanyInput,
  parseUpdateCompanyMemberInput,
} from "@openbot/contracts/ipc";
import { BUDGET_POLICY_ROUTES } from "@openbot/contracts/team-protocol/budget-policies-v1";
import {
  COMPANY_CONTRACT_CAPABILITY,
  COMPANY_CONTRACT_ROUTES,
} from "@openbot/contracts/team-protocol/company-contract-v1";
import { COMPANY_ROUTES } from "@openbot/contracts/team-protocol/company-v1";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import { CompanyFailed } from "../../backend/company/company-errors";
import { installCeoSkillPack } from "../ceo-skill-pack";
import type { TeamApiAdmin } from "./dependencies";
import { HttpError } from "./http-error";
import type { RouteOutcome, TeamApiRequestContext } from "./request-context";
import { readJson, requireCompanyAdmin, requireCompanyOwner } from "./request-helpers";
import { companyActor, companyServiceOrThrow, parseCompany, runCompany } from "./route-company-shared";

const COMPANY_PATHS: ReadonlySet<string> = new Set([
  ...Object.values(COMPANY_ROUTES),
  ...Object.values(COMPANY_CONTRACT_ROUTES),
  ...Object.values(BUDGET_POLICY_ROUTES),
]);

/**
 * The company of this server, frozen by `company-v1`. Every member reads it; only an owner or
 * admin changes it, and only an owner deletes it or edits grants (D18). A change sends
 * `company-changed`; the client reads the company again.
 */
export async function routeCompany(
  context: TeamApiRequestContext,
  admin: TeamApiAdmin | undefined,
  hiddenAgentIds: ReadonlySet<string>,
  serverId?: string,
): Promise<RouteOutcome> {
  const { method, url, capabilities, member, request, json } = context;
  const path = url.pathname;
  if (method !== "POST" || !COMPANY_PATHS.has(path)) return "unmatched";
  const company = companyServiceOrThrow(admin, capabilities);
  const actor = companyActor(member);
  // `readJson` has already run the body through the `company-v1` wire codec.
  switch (path) {
    case COMPANY_ROUTES.read:
      return json(200, await runCompany(company.readCompany()));
    case COMPANY_ROUTES.update: {
      requireCompanyAdmin(member);
      const body = await readJson(request);
      return json(200, await runCompany(company.updateCompany(parseCompany(parseUpdateCompanyInput, body), actor)));
    }
    case COMPANY_ROUTES.archive:
      requireCompanyAdmin(member);
      return json(200, await runCompany(company.archiveCompany(actor)));
    case COMPANY_ROUTES.unarchive:
      requireCompanyAdmin(member);
      return json(200, await runCompany(company.unarchiveCompany(actor)));
    case COMPANY_ROUTES.delete: {
      requireCompanyOwner(member);
      const body = await readJson(request);
      const { mode } = parseCompany(parseDeleteCompanyInput, body);
      // Deep clean (D32, Q4): a local server goes first, and the database goes with it, so a
      // server that cannot be deleted leaves every organisation row intact and the dispatcher
      // answers 500 for the failure. Without a local server (a server or hosted host), only the
      // organisation rows go, and the seed writes a fresh empty company at the next start.
      const localServers = admin?.localServers;
      const deleteServer =
        mode === "deep-clean" && serverId && localServers
          ? () =>
              Effect.mapError(localServers.delete(serverId), (failure) => new CompanyFailed({ cause: failure.cause }))
          : undefined;
      return json(200, await runCompany(company.deleteCompany(mode, actor, deleteServer)));
    }
    case COMPANY_ROUTES.org: {
      const org = await runCompany(company.readOrg());
      // Hidden agents stay hidden from a client that must not see them.
      return json(200, {
        humans: org.humans,
        agents: org.agents.filter((agent) => !hiddenAgentIds.has(agent.agentId)),
      });
    }
    case COMPANY_ROUTES.members:
      return json(200, await runCompany(company.listMembers()));
    case COMPANY_ROUTES.memberUpdate: {
      requireCompanyAdmin(member);
      const body = await readJson(request);
      return json(
        200,
        await runCompany(company.updateMember(parseCompany(parseUpdateCompanyMemberInput, body), actor)),
      );
    }
    case COMPANY_ROUTES.memberArchive: {
      requireCompanyAdmin(member);
      const body = await readJson(request);
      return json(
        200,
        await runCompany(company.archiveMember(parseCompany(parseArchiveCompanyMemberInput, body), actor)),
      );
    }
    case COMPANY_ROUTES.invites:
      return json(200, await runCompany(company.listInvites()));
    case COMPANY_ROUTES.inviteCreate: {
      requireCompanyAdmin(member);
      const body = await readJson(request);
      return json(
        200,
        await runCompany(company.createInvite(parseCompany(parseCreateCompanyInviteInput, body), actor)),
      );
    }
    case COMPANY_ROUTES.inviteRevoke: {
      requireCompanyAdmin(member);
      const body = await readJson(request);
      return json(
        200,
        await runCompany(company.revokeInvite(parseCompany(parseRevokeCompanyInviteInput, body).inviteId)),
      );
    }
    case COMPANY_ROUTES.inviteMarkSent: {
      requireCompanyAdmin(member);
      const body = await readJson(request);
      return json(
        200,
        await runCompany(company.markInviteSent(parseCompany(parseMarkCompanyInviteSentInput, body).inviteId)),
      );
    }
    case COMPANY_ROUTES.joinRequests:
      return json(200, await runCompany(company.listJoinRequests()));
    case COMPANY_ROUTES.joinRequestApprove: {
      requireCompanyAdmin(member);
      const body = await readJson(request);
      return json(
        200,
        await runCompany(company.approveJoinRequest(parseCompany(parseCompanyJoinRequestInput, body).requestId, actor)),
      );
    }
    case COMPANY_ROUTES.joinRequestReject: {
      requireCompanyAdmin(member);
      const body = await readJson(request);
      return json(
        200,
        await runCompany(company.rejectJoinRequest(parseCompany(parseCompanyJoinRequestInput, body).requestId, actor)),
      );
    }
    case COMPANY_ROUTES.grants: {
      const body = await readJson(request);
      return json(200, await runCompany(company.grantsOf(...principalOf(parseCompany(parseCompanyGrantsInput, body)))));
    }
    case COMPANY_ROUTES.grantSet: {
      requireCompanyOwner(member);
      const body = await readJson(request);
      return json(200, await runCompany(company.setGrants(parseCompany(parseSetCompanyGrantsInput, body), actor)));
    }
    case COMPANY_CONTRACT_ROUTES.contractCeo: {
      // B3 (`company-contract-v1`): the contract route. `companyServiceOrThrow` above gates
      // only `company-v1`, so the contract needs its own gate, with the same answer.
      if (!capabilities.has(COMPANY_CONTRACT_CAPABILITY))
        throw new HttpError(400, sourceText("error.team.companyUnsupported"));
      requireCompanyAdmin(member);
      const body = await readJson(request);
      const input = parseCompany(parseContractCeoInput, body);
      const contracted = await runCompany(company.contractCeo(input, actor));
      // The CEO skill pack installs in the background after the contract
      // succeeds. The install never fails the contract (V12).
      if (admin?.skills) void installCeoSkillPack(admin.skills, input.ceoAgentId);
      return json(200, contracted);
    }
    case COMPANY_CONTRACT_ROUTES.setCeoFirstDirection: {
      // B6 (`company-contract-v1`): the first-direction route, under the same capability and
      // the same gate as the contract route: the answer belongs to that Contract.
      if (!capabilities.has(COMPANY_CONTRACT_CAPABILITY))
        throw new HttpError(400, sourceText("error.team.companyUnsupported"));
      requireCompanyAdmin(member);
      const body = await readJson(request);
      return json(
        200,
        await runCompany(company.setCeoFirstDirection(parseCompany(parseSetCeoFirstDirectionInput, body), actor)),
      );
    }
    case COMPANY_CONTRACT_ROUTES.startOrgDirection: {
      // O2/O3 (`company-contract-v1`): start (or resume) the CEO interview. The interview
      // itself runs on the host; the route only starts it, and answers the direction state.
      if (!capabilities.has(COMPANY_CONTRACT_CAPABILITY))
        throw new HttpError(400, sourceText("error.team.companyUnsupported"));
      requireCompanyAdmin(member);
      return json(200, await runCompany(company.startDirection(actor)));
    }
    case COMPANY_CONTRACT_ROUTES.readOrgDirection: {
      // O2/O3: any member reads the direction state, as any member reads the company: the
      // org page shows it, and only an admin starts it, approves it, or decides a proposal.
      if (!capabilities.has(COMPANY_CONTRACT_CAPABILITY))
        throw new HttpError(400, sourceText("error.team.companyUnsupported"));
      return json(200, await runCompany(company.directionState()));
    }
    case COMPANY_CONTRACT_ROUTES.approveOrgDirection: {
      // O2/O3: approve the CEO summary, so the analysis and the proposals can start.
      if (!capabilities.has(COMPANY_CONTRACT_CAPABILITY))
        throw new HttpError(400, sourceText("error.team.companyUnsupported"));
      requireCompanyAdmin(member);
      return json(200, await runCompany(company.approveDirection(actor)));
    }
    case COMPANY_CONTRACT_ROUTES.decideOrgProposal: {
      // O2/O3: decide one proposal (D21). The host runs the same service the local IPC path
      // uses, so the division row, the head agent, or the task is made the same way.
      if (!capabilities.has(COMPANY_CONTRACT_CAPABILITY))
        throw new HttpError(400, sourceText("error.team.companyUnsupported"));
      requireCompanyAdmin(member);
      const body = await readJson(request);
      return json(
        200,
        await runCompany(company.decideProposal(parseCompany(parseDecideOrgProposalInput, body), actor)),
      );
    }
    case COMPANY_CONTRACT_ROUTES.proposeNextOrgDirection: {
      // O2/O3: queue the next direction turn, or report that none is due. The org page calls
      // this after a decision and when the flow looks stalled, so a lost turn starts again.
      if (!capabilities.has(COMPANY_CONTRACT_CAPABILITY))
        throw new HttpError(400, sourceText("error.team.companyUnsupported"));
      requireCompanyAdmin(member);
      const { enqueued } = await runCompany(company.proposeNext());
      return json(200, { enqueued });
    }
    case BUDGET_POLICY_ROUTES.list:
      return json(200, await runCompany(company.listBudgetPolicies()));
    case BUDGET_POLICY_ROUTES.save: {
      requireCompanyAdmin(member);
      const body = await readJson(request);
      return json(200, await runCompany(company.saveBudgetPolicies(parseCompany(parseSaveBudgetPoliciesInput, body))));
    }
    default:
      // Every path in COMPANY_PATHS has a case above; the dispatcher answers 404 for the rest.
      return "unmatched";
  }
}

function principalOf(input: { principalType: string; principalId: string }): [string, string] {
  return [input.principalType, input.principalId];
}
