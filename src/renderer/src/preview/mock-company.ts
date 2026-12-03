// The company group of the preview, in memory, with the host's rules: one company seeded from the
// server identity, divisions and teams with their D31 limits, members with placement, invites that
// carry their token only in the create answer, join requests that approve a human at once and queue
// an agent, grants per principal, and the two-forest org chart with cycles unplaced. It starts
// empty unless a story gives a seed. Each change emits its company, division or team event.

import type {
  AcceptCompanyInviteInput,
  ArchiveCompanyMemberInput,
  AssignDivisionMemberInput,
  AssignTeamMemberInput,
  BudgetPolicy,
  ClaimCompanyJoinRequestInput,
  CompanyClaimResult,
  CompanyDeleteResult,
  CompanyDivisionList,
  CompanyDivisionRow,
  CompanyGrant,
  CompanyGrantList,
  CompanyGrantsInput,
  CompanyHumanRole,
  CompanyInviteAccepted,
  CompanyInviteCreated,
  CompanyInviteList,
  CompanyInviteRow,
  CompanyJoinRequestInput,
  CompanyJoinRequestList,
  CompanyJoinRequestRow,
  CompanyMemberList,
  CompanyMemberRow,
  CompanyOrg,
  CompanyPermissionKey,
  CompanyRow,
  CompanyTeamList,
  CompanyTeamRow,
  ContractCeoInput,
  CreateCompanyDivisionInput,
  CreateCompanyInviteInput,
  CreateCompanyTeamInput,
  DecideOrgProposalInput,
  DeleteCompanyDivisionInput,
  DeleteCompanyTeamInput,
  DivisionMembersInput,
  GroupApi,
  IpcEndpoints,
  MarkCompanyInviteSentInput,
  OrgDirectionState,
  ReadCompanyDivisionInput,
  ReadCompanyTeamInput,
  RevokeCompanyInviteInput,
  SaveBudgetPoliciesInput,
  SetCeoFirstDirectionInput,
  SetCompanyGrantsInput,
  TeamMembersInput,
  UpdateCompanyDivisionInput,
  UpdateCompanyInput,
  UpdateCompanyMemberInput,
  UpdateCompanyTeamInput,
} from "@openbot/contracts/ipc";
import { firstDirectionBylawsText, ORG_DIRECTION_QUESTION_KEYS, ORG_DIRECTION_QUESTIONS } from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";

export interface MockCompanySeed {
  company?: CompanyRow;
  divisions?: CompanyDivisionRow[];
  teams?: CompanyTeamRow[];
  members?: CompanyMemberRow[];
  invites?: CompanyInviteRow[];
  joinRequests?: CompanyJoinRequestRow[];
  /** Grants by `principalType:principalId`. */
  grants?: Record<string, CompanyGrant[]>;
}

type CompanyEventType = "company-changed" | "division-changed" | "team-changed" | "budget-policies-changed";

const MAX_DIVISIONS = 100;
const MAX_TEAMS_PER_COMPANY = 200;
const MAX_TEAMS_PER_DIVISION = 100;
const MAX_MEMBERS = 1_000;
const MAX_ACTIVE_INVITES = 100;
const MAX_PENDING_JOIN_REQUESTS = 500;

const PRESETS: Record<CompanyHumanRole, CompanyPermissionKey[]> = {
  owner: [
    "company.view",
    "company.manage",
    "company.invite",
    "company.approve_joins",
    "division.manage",
    "team.manage",
    "members.view",
    "members.manage",
    "members.edit_roles",
    "agents.create",
    "agents.manage",
    "tasks.assign",
  ],
  admin: [
    "company.view",
    "company.invite",
    "company.approve_joins",
    "division.manage",
    "team.manage",
    "members.view",
    "members.manage",
    "agents.create",
    "agents.manage",
    "tasks.assign",
  ],
  operator: [
    "company.view",
    "company.invite",
    "division.manage",
    "team.manage",
    "members.view",
    "agents.create",
    "tasks.assign",
  ],
  viewer: ["company.view", "members.view"],
};

export function mockCompany(
  seed: MockCompanySeed,
  emit: (event: CompanyEventType) => void,
): GroupApi<IpcEndpoints["company"]> {
  let companyRow: CompanyRow | null = structuredClone(seed.company ?? null);
  let divisions: CompanyDivisionRow[] = structuredClone(seed.divisions ?? []);
  let teams: CompanyTeamRow[] = structuredClone(seed.teams ?? []);
  let members: CompanyMemberRow[] = structuredClone(seed.members ?? []);
  let invites: CompanyInviteRow[] = structuredClone(seed.invites ?? []);
  let requests: CompanyJoinRequestRow[] = structuredClone(seed.joinRequests ?? []);
  let policies: BudgetPolicy[] = [];
  /** The organisation direction, in memory: the preview has no CEO agent, so the interview never runs here. */
  let direction: OrgDirectionState = {
    direction: null,
    questions: [],
    proposals: [],
    analysis: null,
    analysisDivisions: [],
  };
  const grants = new Map<string, CompanyGrant[]>(
    Object.entries(seed.grants ?? {}).map(([key, value]) => [key, structuredClone(value)]),
  );
  const tokens = new Map<string, string>();
  const claimSecrets = new Map<string, string>();
  let counter = 0;

  const now = () => new Date().toISOString();
  const nextId = (prefix: string) => {
    counter += 1;
    return `${prefix}-${counter}`;
  };
  const grantKey = (principalType: string, principalId: string) => `${principalType}:${principalId}`;
  const clone = <T>(value: T): T => structuredClone(value);

  function requireCompany(): CompanyRow {
    if (!companyRow) throw new Error(sourceText("error.team.companyNoCompany"));
    return companyRow;
  }

  function division(id: string): CompanyDivisionRow {
    const found = divisions.find((entry) => entry.id === id);
    if (!found) throw new Error(sourceText("error.team.companyMissing", { what: "division" }));
    return found;
  }

  function team(id: string): CompanyTeamRow {
    const found = teams.find((entry) => entry.id === id);
    if (!found) throw new Error(sourceText("error.team.companyMissing", { what: "team" }));
    return found;
  }

  function member(principalType: string, principalId: string): CompanyMemberRow {
    const found = members.find((entry) => entry.principalType === principalType && entry.principalId === principalId);
    if (!found) throw new Error(sourceText("error.team.companyMissing", { what: "member" }));
    return found;
  }

  function invite(id: string): CompanyInviteRow {
    const found = invites.find((entry) => entry.id === id);
    if (!found) throw new Error(sourceText("error.team.companyMissing", { what: "invite" }));
    return found;
  }

  function joinRequest(id: string): CompanyJoinRequestRow {
    const found = requests.find((entry) => entry.id === id);
    if (!found) throw new Error(sourceText("error.team.companyMissing", { what: "join request" }));
    return found;
  }

  function limit(limit: number, what: string): never {
    throw new Error(sourceText("error.team.companyLimit", { limit, what }));
  }

  function touch<T extends { updatedAt: string }>(entry: T): T {
    entry.updatedAt = now();
    return entry;
  }

  function upsertMember(
    principalType: "user" | "agent",
    principalId: string,
    patch: Partial<CompanyMemberRow>,
  ): CompanyMemberRow {
    const existing = members.find(
      (entry) => entry.principalType === principalType && entry.principalId === principalId,
    );
    if (existing) return touch(Object.assign(existing, patch));
    if (members.length >= MAX_MEMBERS) limit(MAX_MEMBERS, "members");
    const created: CompanyMemberRow = {
      principalType,
      principalId,
      orgRole: null,
      humanRole: null,
      divisionId: null,
      teamId: null,
      jobTitle: null,
      jobLevel: null,
      reportsToMemberId: null,
      status: "active",
      createdAt: now(),
      updatedAt: now(),
      ...patch,
      jobdesk: patch.jobdesk ?? null,
    };
    members.push(created);
    return created;
  }

  function setGrants(principalType: string, principalId: string, keys: CompanyPermissionKey[]): CompanyGrant[] {
    const list = keys.map((permissionKey) => ({ permissionKey, scope: null }));
    grants.set(grantKey(principalType, principalId), list);
    return clone(list);
  }

  /** The chart status of an agent member: suspended reads as idle. Archived members never reach
   * the chart (D22): a terminated agent does not appear as a node. */
  function agentStatus(status: CompanyMemberRow["status"]): "active" | "idle" | "terminated" {
    return status === "suspended" ? "idle" : "active";
  }

  function orgChart(): CompanyOrg {
    const humans = members
      .filter((entry) => entry.principalType === "user" && entry.status !== "archived")
      .map((entry) => ({
        memberId: entry.principalId,
        name: entry.principalId,
        orgRole: entry.orgRole,
        jobTitle: entry.jobTitle,
        status: entry.status,
        reportsToMemberId: entry.reportsToMemberId,
        divisionId: entry.divisionId,
        teamId: entry.teamId,
        unplaced: false,
      }));
    const agents = members
      .filter((entry) => entry.principalType === "agent" && entry.status !== "archived")
      .map((entry) => ({
        agentId: entry.principalId,
        name: entry.principalId,
        status: agentStatus(entry.status),
        reportsToAgentId: null,
        divisionId: entry.divisionId,
        teamId: entry.teamId,
        unplaced: false,
        // The contracted CEO mark (B3), from the contract columns of the row.
        ...(companyRow?.ceoAgentId === entry.principalId
          ? { isContractedCeo: true, contractModel: companyRow.ceoModel ?? null }
          : {}),
      }));
    // A node is placed when walking up its reporting line reaches a root; a cycle never does.
    const markUnplaced = <T extends { unplaced: boolean }>(
      nodes: T[],
      idOf: (node: T) => string,
      parentOf: (node: T) => string | null,
    ): void => {
      const ids = new Set(nodes.map((node) => idOf(node)));
      for (const node of nodes) {
        const seen = new Set<string>();
        let current: T | undefined = node;
        let placed = false;
        while (current) {
          const id = idOf(current);
          if (seen.has(id)) break;
          seen.add(id);
          const parent = parentOf(current);
          if (parent === null || !ids.has(parent)) {
            placed = true;
            break;
          }
          current = nodes.find((candidate) => idOf(candidate) === parent);
        }
        if (!placed) node.unplaced = true;
      }
    };
    markUnplaced(
      humans,
      (node) => node.memberId,
      (node) => node.reportsToMemberId,
    );
    markUnplaced(
      agents,
      (node) => node.agentId,
      (node) => node.reportsToAgentId,
    );
    return { humans, agents };
  }

  function accept(input: AcceptCompanyInviteInput): CompanyInviteAccepted {
    const company = requireCompany();
    void company;
    const inviteId = [...tokens.entries()].find(([, token]) => token === input.token)?.[0];
    const found = inviteId ? invite(inviteId) : null;
    if (!found || found.revokedAt !== null || found.acceptedAt !== null || Date.parse(found.expiresAt) <= Date.now())
      throw new Error(sourceText("error.team.companyInviteInvalid"));
    if (requests.some((entry) => entry.inviteId === found.id))
      throw new Error(sourceText("error.team.companyInviteInvalid"));
    const isAgent = input.agentName !== undefined && input.agentName !== "";
    if (isAgent && found.allowedJoinTypes === "human") throw new Error(sourceText("error.team.companyInviteInvalid"));
    if (!isAgent && found.allowedJoinTypes === "agent") throw new Error(sourceText("error.team.companyInviteInvalid"));
    if (isAgent && requests.filter((entry) => entry.status === "pending_approval").length >= MAX_PENDING_JOIN_REQUESTS)
      limit(MAX_PENDING_JOIN_REQUESTS, "pending join requests");
    let claimSecret: string | null = null;
    if (isAgent) {
      counter += 1;
      claimSecret = `bdr_claim_mock_${counter}`;
    }
    const request: CompanyJoinRequestRow = {
      id: nextId("join-request"),
      inviteId: found.id,
      requestType: isAgent ? "agent" : "human",
      status: isAgent ? "pending_approval" : "approved",
      requestEmail: input.requestEmail ?? null,
      agentName: input.agentName ?? null,
      adapterType: input.adapterType ?? null,
      capabilities: input.capabilities ?? null,
      createdAgentId: null,
      approvedAt: isAgent ? null : now(),
      rejectedAt: null,
      createdAt: now(),
      updatedAt: now(),
    };
    requests.push(request);
    if (claimSecret) claimSecrets.set(request.id, claimSecret);
    if (!isAgent) {
      if (!input.requestingPrincipalId) throw new Error(sourceText("error.team.companyMissing", { what: "member" }));
      upsertMember("user", input.requestingPrincipalId, {
        humanRole: found.humanRole,
        divisionId: found.divisionId,
        teamId: found.teamId,
        status: "active",
      });
      setGrants("user", input.requestingPrincipalId, PRESETS[found.humanRole ?? "operator"]);
      touch(found).acceptedAt = now();
    }
    emit("company-changed");
    return { request: clone(request), claimSecret };
  }

  return {
    read: async () => clone(requireCompany()),
    update: async (input: UpdateCompanyInput) => {
      const company = requireCompany();
      if (input.name !== undefined) company.name = input.name;
      if (input.description !== undefined) company.description = input.description;
      if (input.prefix !== undefined) company.prefix = input.prefix;
      if (input.budgetMonthlyCents !== undefined) company.budgetMonthlyCents = input.budgetMonthlyCents;
      if (input.requireBoardApprovalForNewAgents !== undefined)
        company.requireBoardApprovalForNewAgents = input.requireBoardApprovalForNewAgents;
      if (input.status === "archived") {
        company.status = "archived";
        for (const entry of members) entry.status = "archived";
        for (const entry of divisions) entry.status = "archived";
        for (const entry of teams) entry.status = "archived";
      } else if (input.status === "active" && company.status === "archived") {
        company.status = "active";
        for (const entry of members) entry.status = "active";
        for (const entry of divisions) entry.status = "active";
        for (const entry of teams) entry.status = "active";
      } else if (input.status === "paused") {
        company.status = "paused";
        company.pausedAt = now();
        if (input.pauseReason !== undefined) company.pauseReason = input.pauseReason;
      } else if (input.status === "active") {
        company.status = "active";
        company.pauseReason = null;
        company.pausedAt = null;
      } else if (input.pauseReason !== undefined) {
        company.pauseReason = input.pauseReason;
      }
      emit("company-changed");
      return clone(touch(company));
    },
    archive: async () => {
      const company = requireCompany();
      company.status = "archived";
      for (const entry of members) entry.status = "archived";
      for (const entry of divisions) entry.status = "archived";
      for (const entry of teams) entry.status = "archived";
      emit("company-changed");
      return clone(touch(company));
    },
    unarchive: async () => {
      const company = requireCompany();
      company.status = "active";
      for (const entry of members) entry.status = "active";
      for (const entry of divisions) entry.status = "active";
      for (const entry of teams) entry.status = "active";
      emit("company-changed");
      return clone(touch(company));
    },
    delete: async (input: { mode: "archive" | "deep-clean" }): Promise<CompanyDeleteResult> => {
      const company = requireCompany();
      if (input.mode === "archive") {
        company.status = "archived";
        for (const entry of members) entry.status = "archived";
        for (const entry of divisions) entry.status = "archived";
        for (const entry of teams) entry.status = "archived";
        emit("company-changed");
        return { outcome: "archived", companyId: company.id };
      }
      const companyId = company.id;
      companyRow = null;
      divisions = [];
      teams = [];
      members = [];
      invites = [];
      requests = [];
      grants.clear();
      tokens.clear();
      claimSecrets.clear();
      emit("company-changed");
      return { outcome: "deleted", companyId };
    },
    org: async () => {
      requireCompany();
      return orgChart();
    },
    members: async (): Promise<CompanyMemberList> => {
      requireCompany();
      return { members: clone(members), total: members.length };
    },
    memberUpdate: async (input: UpdateCompanyMemberInput) => {
      requireCompany();
      if (input.divisionId) division(input.divisionId);
      if (input.teamId) team(input.teamId);
      // G1 (R1d): the mock upserts like the service. A member with no row yet gets one created
      // from the fields the input carries; a member with a row keeps the behaviour below.
      const existing = members.find(
        (entry) => entry.principalType === input.principalType && entry.principalId === input.principalId,
      );
      const orgRoleChanged = input.orgRole !== undefined && input.orgRole !== existing?.orgRole;
      const humanRoleChanged = input.humanRole !== undefined && input.humanRole !== existing?.humanRole;
      const patch: Partial<CompanyMemberRow> = {};
      if (input.orgRole !== undefined) patch.orgRole = input.orgRole;
      if (input.humanRole !== undefined) patch.humanRole = input.humanRole;
      if (input.divisionId !== undefined) patch.divisionId = input.divisionId;
      if (input.teamId !== undefined) patch.teamId = input.teamId;
      if (input.jobTitle !== undefined) patch.jobTitle = input.jobTitle;
      if (input.jobLevel !== undefined) patch.jobLevel = input.jobLevel;
      if (input.reportsToMemberId !== undefined) patch.reportsToMemberId = input.reportsToMemberId;
      if (input.status !== undefined) patch.status = input.status;
      const updated = upsertMember(input.principalType, input.principalId, patch);
      // As in the service (D19, D23, D15): a role change resynchronises the grants to the preset
      // of the stored human role; a member with no stored human role keeps its grants.
      if ((humanRoleChanged || orgRoleChanged) && updated.humanRole !== null)
        setGrants(input.principalType, input.principalId, PRESETS[updated.humanRole]);
      emit("company-changed");
      return clone(touch(updated));
    },
    memberArchive: async (input: ArchiveCompanyMemberInput) => {
      requireCompany();
      const target = member(input.principalType, input.principalId);
      if (input.transferLeadershipTo) {
        const other = member(input.transferLeadershipTo.principalType, input.transferLeadershipTo.principalId);
        if (target.orgRole === "division_head" && target.divisionId) {
          other.orgRole = "division_head";
          other.divisionId = target.divisionId;
        } else if (target.orgRole === "team_lead" && target.teamId) {
          other.orgRole = "team_lead";
          other.teamId = target.teamId;
        } else if (target.orgRole === "ceo") {
          other.orgRole = "ceo";
        }
        touch(other);
      }
      grants.delete(grantKey(input.principalType, input.principalId));
      target.status = "archived";
      emit("company-changed");
      return clone(touch(target));
    },
    invites: async (): Promise<CompanyInviteList> => {
      requireCompany();
      return { invites: clone(invites), total: invites.length };
    },
    inviteCreate: async (input: CreateCompanyInviteInput): Promise<CompanyInviteCreated> => {
      requireCompany();
      if (invites.filter((entry) => entry.revokedAt === null && entry.acceptedAt === null).length >= MAX_ACTIVE_INVITES)
        limit(MAX_ACTIVE_INVITES, "active invites");
      if (input.divisionId) division(input.divisionId);
      if (input.teamId) team(input.teamId);
      counter += 1;
      const token = `bdr_invite_mock_${counter}`;
      const created: CompanyInviteRow = {
        id: nextId("invite"),
        allowedJoinTypes: input.allowedJoinTypes,
        humanRole: input.humanRole ?? null,
        divisionId: input.divisionId ?? null,
        teamId: input.teamId ?? null,
        invitedEmail: input.invitedEmail ?? null,
        deliveryStatus: "manual",
        expiresAt: new Date(Date.now() + 72 * 60 * 60 * 1_000).toISOString(),
        revokedAt: null,
        acceptedAt: null,
        createdAt: now(),
        updatedAt: now(),
      };
      invites.push(created);
      tokens.set(created.id, token);
      emit("company-changed");
      return { invite: clone(created), token };
    },
    inviteRevoke: async (input: RevokeCompanyInviteInput) => {
      const found = invite(input.inviteId);
      if (found.acceptedAt !== null) throw new Error(sourceText("error.team.companyInviteAccepted"));
      found.revokedAt = now();
      emit("company-changed");
      return clone(touch(found));
    },
    inviteMarkSent: async (input: MarkCompanyInviteSentInput) => {
      const found = invite(input.inviteId);
      // `sent` means the mailto link was opened, not that the email was delivered (D24, G-U2-1).
      found.deliveryStatus = "sent";
      emit("company-changed");
      return clone(touch(found));
    },
    joinRequests: async (): Promise<CompanyJoinRequestList> => {
      requireCompany();
      return { requests: clone(requests), total: requests.length };
    },
    joinRequestApprove: async (input: CompanyJoinRequestInput) => {
      requireCompany();
      const request = joinRequest(input.requestId);
      if (request.status !== "pending_approval") throw new Error(sourceText("error.team.companyJoinDecided"));
      const found = invite(request.inviteId);
      if (request.requestType === "agent") {
        const agentId = nextId("mock-agent");
        request.createdAgentId = agentId;
        upsertMember("agent", agentId, {
          orgRole: "member",
          divisionId: found.divisionId,
          teamId: found.teamId,
          status: "active",
        });
        touch(found).acceptedAt = now();
      }
      request.status = "approved";
      request.approvedAt = now();
      emit("company-changed");
      return clone(touch(request));
    },
    joinRequestReject: async (input: CompanyJoinRequestInput) => {
      requireCompany();
      const request = joinRequest(input.requestId);
      if (request.status !== "pending_approval") throw new Error(sourceText("error.team.companyJoinDecided"));
      request.status = "rejected";
      request.rejectedAt = now();
      emit("company-changed");
      return clone(touch(request));
    },
    grants: async (input: CompanyGrantsInput): Promise<CompanyGrantList> => {
      requireCompany();
      return { grants: clone(grants.get(grantKey(input.principalType, input.principalId)) ?? []) };
    },
    grantSet: async (input: SetCompanyGrantsInput): Promise<CompanyGrantList> => {
      requireCompany();
      if (new Set(input.grants.map((grant) => grant.permissionKey)).size !== input.grants.length)
        throw new Error(sourceText("error.team.companyDuplicateGrant"));
      const list = setGrants(
        input.principalType,
        input.principalId,
        input.grants.map((grant) => grant.permissionKey),
      );
      emit("company-changed");
      return { grants: list };
    },
    divisions: async (): Promise<CompanyDivisionList> => {
      requireCompany();
      return { divisions: clone(divisions), total: divisions.length };
    },
    divisionCreate: async (input: CreateCompanyDivisionInput) => {
      requireCompany();
      if (divisions.length >= MAX_DIVISIONS) limit(MAX_DIVISIONS, "divisions");
      const created: CompanyDivisionRow = {
        id: nextId("division"),
        name: input.name,
        description: input.description ?? null,
        status: "active",
        createdAt: now(),
        updatedAt: now(),
      };
      divisions.push(created);
      emit("division-changed");
      return clone(created);
    },
    divisionRead: async (input: ReadCompanyDivisionInput) => clone(division(input.divisionId)),
    divisionUpdate: async (input: UpdateCompanyDivisionInput) => {
      const found = division(input.divisionId);
      if (input.name !== undefined) found.name = input.name;
      if (input.description !== undefined) found.description = input.description;
      if (input.status !== undefined) found.status = input.status;
      emit("division-changed");
      return clone(touch(found));
    },
    divisionDelete: async (input: DeleteCompanyDivisionInput) => {
      const found = division(input.divisionId);
      found.status = "archived";
      emit("division-changed");
      return clone(touch(found));
    },
    divisionMembers: async (input: DivisionMembersInput): Promise<CompanyMemberList> => {
      requireCompany();
      division(input.divisionId);
      const list = members.filter((entry) => entry.divisionId === input.divisionId);
      return { members: clone(list), total: list.length };
    },
    divisionMemberAssign: async (input: AssignDivisionMemberInput) => {
      const found = division(input.divisionId);
      if (found.status === "archived") throw new Error(sourceText("error.team.companyArchivedPlacement"));
      const updated = upsertMember(input.principalType, input.principalId, { divisionId: input.divisionId });
      emit("division-changed");
      return clone(updated);
    },
    divisionMemberRemove: async (input: AssignDivisionMemberInput) => {
      division(input.divisionId);
      const updated = member(input.principalType, input.principalId);
      let teamId = updated.teamId;
      if (teamId) {
        const current = teams.find((entry) => entry.id === teamId);
        if (current?.divisionId === input.divisionId) teamId = null;
      }
      updated.divisionId = null;
      updated.teamId = teamId;
      emit("division-changed");
      return clone(touch(updated));
    },
    teams: async (): Promise<CompanyTeamList> => {
      requireCompany();
      return { teams: clone(teams), total: teams.length };
    },
    teamCreate: async (input: CreateCompanyTeamInput) => {
      requireCompany();
      if (teams.length >= MAX_TEAMS_PER_COMPANY) limit(MAX_TEAMS_PER_COMPANY, "teams");
      if (input.divisionId) {
        const found = division(input.divisionId);
        if (found.status === "archived") throw new Error(sourceText("error.team.companyArchivedPlacement"));
        if (teams.filter((entry) => entry.divisionId === input.divisionId).length >= MAX_TEAMS_PER_DIVISION)
          limit(MAX_TEAMS_PER_DIVISION, "teams in a division");
      }
      const created: CompanyTeamRow = {
        id: nextId("team"),
        divisionId: input.divisionId ?? null,
        name: input.name,
        description: input.description ?? null,
        status: "active",
        createdAt: now(),
        updatedAt: now(),
      };
      teams.push(created);
      emit("team-changed");
      return clone(created);
    },
    teamRead: async (input: ReadCompanyTeamInput) => clone(team(input.teamId)),
    teamUpdate: async (input: UpdateCompanyTeamInput) => {
      const found = team(input.teamId);
      if (input.divisionId !== undefined) found.divisionId = input.divisionId;
      if (input.name !== undefined) found.name = input.name;
      if (input.description !== undefined) found.description = input.description;
      if (input.status !== undefined) found.status = input.status;
      emit("team-changed");
      return clone(touch(found));
    },
    teamDelete: async (input: DeleteCompanyTeamInput) => {
      const found = team(input.teamId);
      found.status = "archived";
      emit("team-changed");
      return clone(touch(found));
    },
    teamMembers: async (input: TeamMembersInput): Promise<CompanyMemberList> => {
      requireCompany();
      team(input.teamId);
      const list = members.filter((entry) => entry.teamId === input.teamId);
      return { members: clone(list), total: list.length };
    },
    teamMemberAssign: async (input: AssignTeamMemberInput) => {
      const found = team(input.teamId);
      if (found.status === "archived") throw new Error(sourceText("error.team.companyArchivedPlacement"));
      const updated = upsertMember(input.principalType, input.principalId, {
        divisionId: found.divisionId ?? null,
        teamId: input.teamId,
      });
      emit("team-changed");
      return clone(updated);
    },
    teamMemberRemove: async (input: AssignTeamMemberInput) => {
      team(input.teamId);
      const updated = member(input.principalType, input.principalId);
      updated.teamId = null;
      emit("team-changed");
      return clone(touch(updated));
    },
    acceptInvite: async (input: AcceptCompanyInviteInput) => accept(input),
    claimJoinRequest: async (input: ClaimCompanyJoinRequestInput): Promise<CompanyClaimResult> => {
      requireCompany();
      const request = requests.find((entry) => claimSecrets.get(entry.id) === input.claimSecret);
      if (!request) throw new Error(sourceText("error.team.companyClaimInvalid"));
      if (request.status !== "approved" || !request.createdAgentId)
        throw new Error(sourceText("error.team.companyClaimInvalid"));
      claimSecrets.delete(request.id);
      return { agentId: request.createdAgentId, consumedAt: now() };
    },
    contractCeo: async (input: ContractCeoInput): Promise<CompanyRow> => {
      const company = requireCompany();
      // As in the service (B3): the membership first, the old CEO demoted under the new one,
      // the new CEO asserted as the root, then the five contract columns. The preview has no
      // actor, so the contractor reads as the preview owner.
      upsertMember("agent", input.ceoAgentId, { orgRole: "member", status: "active" });
      const previousCeoId = company.ceoAgentId ?? null;
      if (previousCeoId && previousCeoId !== input.ceoAgentId) {
        const previous = members.find(
          (entry) => entry.principalType === "agent" && entry.principalId === previousCeoId,
        );
        if (previous && previous.status === "active")
          upsertMember("agent", previousCeoId, { orgRole: "member", reportsToMemberId: input.ceoAgentId });
      }
      upsertMember("agent", input.ceoAgentId, { orgRole: "ceo", reportsToMemberId: null });
      company.ceoAgentId = input.ceoAgentId;
      company.ceoProvider = input.provider;
      company.ceoModel = input.model;
      company.ceoContractedAt = now();
      company.ceoContractedBy = "mock-owner";
      emit("company-changed");
      return clone(touch(company));
    },
    setCeoFirstDirection: async (input: SetCeoFirstDirectionInput): Promise<CompanyRow> => {
      const company = requireCompany();
      // As in the service (B6): the direction and its timestamp are stamped together.
      // With answers (T3), the nine answers also land in the direction interview, as the
      // eight fundamentals: AD and ART join into the one `bylaws` answer.
      if (input.answers) {
        const current = direction.direction;
        if (!current || current.status === "sent") {
          // No round runs, or the last one was sent: a new version starts, with nine fresh
          // pending questions. A draft or summary_review round resumes instead.
          const version = current ? current.version + 1 : 1;
          direction = {
            direction: {
              id: nextId("direction"),
              companyId: company.id,
              version,
              buildWhat: null,
              vision: null,
              mission: null,
              coreValues: null,
              bylaws: null,
              budget: null,
              goals: null,
              kpi: null,
              okr: null,
              summaryBody: null,
              status: "draft",
              createdBy: null,
              createdAt: now(),
            },
            questions: ORG_DIRECTION_QUESTION_KEYS.map((questionKey) => ({
              id: nextId("direction-qa"),
              companyId: company.id,
              directionVersion: version,
              questionKey,
              questionText: ORG_DIRECTION_QUESTIONS[questionKey],
              answer: null,
              status: "pending",
              answeredAt: null,
            })),
            proposals: direction.proposals,
            analysis: direction.analysis,
            analysisDivisions: direction.analysisDivisions,
          };
        }
        if (direction.direction?.status !== "draft")
          throw new Error(sourceText("error.team.companyDirectionHasSummary"));
        const byKey = new Map([
          ["vision", input.answers.vision],
          ["mission", input.answers.mission],
          ["core_values", input.answers.coreValues],
          ["bylaws", firstDirectionBylawsText(input.answers)],
          ["budget", input.answers.budget],
          ["goals", input.answers.goals],
          ["kpi", input.answers.kpi],
          ["okr", input.answers.okr],
        ]);
        for (const question of direction.questions) {
          const answer = byKey.get(question.questionKey);
          if (answer === undefined) continue;
          question.answer = answer;
          question.status = "answered";
          question.answeredAt = now();
        }
      }
      company.ceoFirstDirection = input.direction;
      company.ceoFirstDirectionAt = now();
      emit("company-changed");
      return clone(touch(company));
    },
    startOrgDirection: async () => {
      const company = requireCompany();
      // As in the service: a draft or summary_review round resumes; a sent one starts a new
      // version, with nine fresh pending questions. The preview has no CEO agent, so the
      // interview itself never runs here: answers stay pending.
      const current = direction.direction;
      if (current && current.status !== "sent") return clone(direction);
      const version = current ? current.version + 1 : 1;
      direction = {
        direction: {
          id: nextId("direction"),
          companyId: company.id,
          version,
          buildWhat: null,
          vision: null,
          mission: null,
          coreValues: null,
          bylaws: null,
          budget: null,
          goals: null,
          kpi: null,
          okr: null,
          summaryBody: null,
          status: "draft",
          createdBy: null,
          createdAt: now(),
        },
        questions: ORG_DIRECTION_QUESTION_KEYS.map((questionKey) => ({
          id: nextId("direction-qa"),
          companyId: company.id,
          directionVersion: version,
          questionKey,
          questionText: ORG_DIRECTION_QUESTIONS[questionKey],
          answer: null,
          status: "pending",
          answeredAt: null,
        })),
        proposals: direction.proposals,
        analysis: direction.analysis,
        analysisDivisions: direction.analysisDivisions,
      };
      emit("company-changed");
      return clone(direction);
    },
    readOrgDirection: async () => clone(direction),
    approveOrgDirection: async () => {
      const current = direction.direction;
      if (current?.status !== "summary_review") throw new Error(sourceText("error.team.companyDirectionNoSummary"));
      current.status = "sent";
      emit("company-changed");
      return clone(direction);
    },
    decideOrgProposal: async (input: DecideOrgProposalInput) => {
      const proposal = direction.proposals.find((entry) => entry.id === input.proposalId);
      if (!proposal) throw new Error(sourceText("error.team.companyMissing", { what: "proposal" }));
      if (proposal.status !== "pending") throw new Error(sourceText("error.team.companyProposalDecided"));
      proposal.status = input.decision;
      proposal.decisionNote = input.note ?? null;
      proposal.decidedBy = "mock-owner";
      proposal.decidedAt = now();
      emit("company-changed");
      return clone(proposal);
    },
    // The preview has no CEO agent to run a turn, so nothing is ever queued here.
    proposeNextOrgDirection: async () => ({ enqueued: false }),
    listBudgetPolicies: async () => ({ policies: clone(policies) }),
    saveBudgetPolicies: async (input: SaveBudgetPoliciesInput) => {
      const company = requireCompany();
      // As in the store: a mode change drops the other mode's rows of that division, rows upsert
      // by id then by scope, and the company total is the sum of the rows.
      for (const mode of input.divisionModes ?? []) {
        const other = mode.mode === "shared" ? "division-per-model" : "division-shared";
        policies = policies.filter((policy) => !(policy.scopeKind === other && policy.scopeId === mode.divisionId));
      }
      for (const row of input.policies) {
        const current = policies.find(
          (policy) =>
            (row.id !== undefined && policy.id === row.id) ||
            (row.id === undefined &&
              policy.scopeKind === row.scopeKind &&
              (policy.scopeId ?? null) === (row.scopeId ?? null) &&
              (policy.model ?? null) === (row.model ?? null)),
        );
        if (current) {
          const paused = row.paused ?? current.paused;
          current.budgetMonthlyCents = row.budgetMonthlyCents;
          current.paused = paused;
          current.pausedAt = paused ? (current.pausedAt ?? now()) : null;
          current.notifiedAt = paused ? current.notifiedAt : null;
          current.updatedAt = now();
        } else {
          policies.push({
            id: nextId("budget"),
            scopeKind: row.scopeKind,
            scopeId: row.scopeId ?? null,
            model: row.model ?? null,
            budgetMonthlyCents: row.budgetMonthlyCents,
            paused: row.paused === true,
            pausedAt: row.paused === true ? now() : null,
            notifiedAt: null,
            createdAt: now(),
            updatedAt: now(),
          });
        }
      }
      company.budgetMonthlyCents = policies.reduce((sum, policy) => sum + policy.budgetMonthlyCents, 0);
      touch(company);
      emit("budget-policies-changed");
      return { policies: clone(policies) };
    },
  };
}
