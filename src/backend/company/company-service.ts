import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import type {
  AcceptCompanyInviteInput,
  AgentProviderId,
  AgentSummary,
  AgentTask,
  ArchiveCompanyMemberInput,
  AssignDivisionMemberInput,
  AssignTeamMemberInput,
  BudgetPoliciesPage,
  CeoFirstDirectionAnswers,
  ClaimCompanyJoinRequestInput,
  CompanyClaimResult,
  CompanyDeleteResult,
  CompanyDivisionRow,
  CompanyGrant,
  CompanyHumanRole,
  CompanyInviteAccepted,
  CompanyInviteCreated,
  CompanyInviteRow,
  CompanyJoinRequestRow,
  CompanyMemberRow,
  CompanyOrg,
  CompanyPermissionKey,
  CompanyRow,
  CompanyTeamRow,
  ContractCeoInput,
  CreateAgentInput,
  CreateCompanyDivisionInput,
  CreateCompanyInviteInput,
  CreateCompanyTeamInput,
  DecideOrgProposalInput,
  DeleteCompanyDivisionInput,
  DeleteCompanyTeamInput,
  OrgDirectionState,
  OrgProposalKind,
  OrgProposalRow,
  SaveBudgetPoliciesInput,
  ServerAuditChange,
  ServerAuditName,
  SetCeoFirstDirectionInput,
  SetCompanyGrantsInput,
  StartAgentTaskInput,
  TeamMemberSummary,
  UpdateAgentInput,
  UpdateCompanyDivisionInput,
  UpdateCompanyInput,
  UpdateCompanyMemberInput,
  UpdateCompanyTeamInput,
} from "@openbot/contracts/ipc";
import {
  firstDirectionBylawsText,
  isAgentProvider,
  ORG_DIRECTION_QUESTIONS,
  serverAuditName,
} from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import type { AgentLifecycleFailed } from "../agent-service";
import type { OrgNextTarget } from "../database/org-direction";
import type { OpenBotDatabase } from "../openbot-database";
import { type BudgetScopeResolution, monthSpendCentsForBudgetPolicy } from "./budget-spend";
import { CompanyError, CompanyFailed } from "./company-errors";
import { CompanyStore } from "./company-store";

/**
 * The organisation service of one server (D14, D18-D23, D31, D32). It owns the six tables of
 * migration 0066 through `CompanyStore`, the server roles through the TeamStore members it is
 * given, and the agent lifecycle through `AgentService`. It never touches DeepBrain, and it never
 * writes the TeamStore: server membership stays the authority of the TeamStore and the account
 * directory. Every method is one Effect; the routes run it with `runCauseEffect`, which throws the
 * `CompanyError` the failure wraps, so a route maps `missing` to 404, `conflict` to 409 and
 * `refused` to 400.
 *
 * The grant preset a member edit resynchronises to (D19, D23) is keyed by the human role stored
 * on the membership row (`human_role`, migration 67), never by the member's server role: the
 * server role is an access role of the TeamStore, the human role is the role the invite granted,
 * and mixing the two would lift a Viewer to Operator on an org role edit (D15). A member with no
 * stored human role keeps the grants it already has. And the CEO an approved agent reports to
 * (D21) is the root agent CEO: an agent membership with `org_role` `ceo` and no reporting line. A
 * human CEO leaves the new agent a root of its own forest, as D22 does for a missing parent.
 */

type CompanyEventType = "company-changed" | "division-changed" | "team-changed" | "budget-policies-changed";

/** The actor of a change: a server member id and the server role the TeamStore gives them. */
export interface CompanyActor {
  principalId: string;
  serverRole: "owner" | "admin" | "member";
}

interface CompanyAgentOperations {
  listAgents(): AgentSummary[];
  createAgentProfile(
    input: Omit<CreateAgentInput, "initialMessage"> & { title?: string },
  ): Effect.Effect<AgentSummary, AgentLifecycleFailed>;
  updateAgent(input: UpdateAgentInput): Effect.Effect<AgentSummary, AgentLifecycleFailed>;
  /** Starts a task of one agent with its first message (D22): an approved activity becomes a real task only through this. */
  startTask(input: StartAgentTaskInput): Effect.Effect<AgentTask, AgentLifecycleFailed>;
}

export interface CompanyServiceDependencies {
  database: OpenBotDatabase;
  /** The identity of the server that owns this database, or null before it is configured. */
  identity: () => { serverId: string; serverName: string } | null;
  /** The server members, with the server role each one holds. */
  listServerMembers: () => TeamMemberSummary[];
  agents: CompanyAgentOperations;
  /**
   * Enqueues the next organisation-direction turn of the CEO (O2/O3): the interview, the
   * analysis, or the next proposal. The AgentService owns the delivery; this service only
   * decides which target is next, so a decision never queues the same turn twice. The
   * delivery carries a deterministic idempotency key, so a repeated call is a no-op.
   */
  enqueueOrgDirectionTurn(companyId: string, target: OrgNextTarget): Effect.Effect<void, AgentLifecycleFailed>;
  /**
   * The audit log the contract writes one entry to (B3, S2 correction): a `ServerAuditStore`,
   * whose `record` never fails the change it records. The service only needs that one method,
   * so the type is structural and a test double can stand in for the store.
   */
  audit: {
    record(
      serverId: string,
      actor: ServerAuditName | null,
      changes: readonly { change: ServerAuditChange; at?: Date }[],
    ): Effect.Effect<void>;
  };
  /** Called once after each successful mutation, with the event the clients read again on. */
  changed: (event: CompanyEventType) => void;
  /**
   * Installs one Marketplace skill on one agent (T4): the head of an approved division
   * gets the skills the CEO recommended for it. Optional: a caller without a skill
   * service (a test double, an older wiring) simply installs nothing, and the approval
   * still stands. A failure installs nothing and only warns, never fails the decision.
   */
  skills?: {
    install(input: { agentId: string; skillId: string }): Effect.Effect<unknown, unknown>;
  };
  now?: () => Date;
  /** Where org chart warnings go; the chart still answers when one is written. */
  warn?: (message: string) => void;
}

export interface CompanyServiceHandle {
  seedCompany(): Effect.Effect<{ row: CompanyRow; created: boolean }, CompanyFailed>;
  readCompany(): Effect.Effect<CompanyRow, CompanyFailed>;
  updateCompany(input: UpdateCompanyInput, actor: CompanyActor): Effect.Effect<CompanyRow, CompanyFailed>;
  archiveCompany(actor: CompanyActor): Effect.Effect<CompanyRow, CompanyFailed>;
  unarchiveCompany(actor: CompanyActor): Effect.Effect<CompanyRow, CompanyFailed>;
  deleteCompany(
    mode: "archive" | "deep-clean",
    actor: CompanyActor,
    deleteServer?: () => Effect.Effect<void, CompanyFailed>,
  ): Effect.Effect<CompanyDeleteResult, CompanyFailed>;
  readOrg(): Effect.Effect<CompanyOrg, CompanyFailed>;
  listMembers(): Effect.Effect<{ members: CompanyMemberRow[]; total: number }, CompanyFailed>;
  updateMember(input: UpdateCompanyMemberInput, actor: CompanyActor): Effect.Effect<CompanyMemberRow, CompanyFailed>;
  archiveMember(input: ArchiveCompanyMemberInput, actor: CompanyActor): Effect.Effect<CompanyMemberRow, CompanyFailed>;
  listDivisions(): Effect.Effect<{ divisions: CompanyDivisionRow[]; total: number }, CompanyFailed>;
  createDivision(input: CreateCompanyDivisionInput): Effect.Effect<CompanyDivisionRow, CompanyFailed>;
  readDivision(divisionId: string): Effect.Effect<CompanyDivisionRow, CompanyFailed>;
  updateDivision(input: UpdateCompanyDivisionInput): Effect.Effect<CompanyDivisionRow, CompanyFailed>;
  deleteDivision(input: DeleteCompanyDivisionInput): Effect.Effect<CompanyDivisionRow, CompanyFailed>;
  divisionMembers(divisionId: string): Effect.Effect<{ members: CompanyMemberRow[]; total: number }, CompanyFailed>;
  assignDivisionMember(input: AssignDivisionMemberInput): Effect.Effect<CompanyMemberRow, CompanyFailed>;
  removeDivisionMember(input: AssignDivisionMemberInput): Effect.Effect<CompanyMemberRow, CompanyFailed>;
  listTeams(): Effect.Effect<{ teams: CompanyTeamRow[]; total: number }, CompanyFailed>;
  createTeam(input: CreateCompanyTeamInput): Effect.Effect<CompanyTeamRow, CompanyFailed>;
  readTeam(teamId: string): Effect.Effect<CompanyTeamRow, CompanyFailed>;
  updateTeam(input: UpdateCompanyTeamInput): Effect.Effect<CompanyTeamRow, CompanyFailed>;
  deleteTeam(input: DeleteCompanyTeamInput): Effect.Effect<CompanyTeamRow, CompanyFailed>;
  teamMembers(teamId: string): Effect.Effect<{ members: CompanyMemberRow[]; total: number }, CompanyFailed>;
  assignTeamMember(input: AssignTeamMemberInput): Effect.Effect<CompanyMemberRow, CompanyFailed>;
  removeTeamMember(input: AssignTeamMemberInput): Effect.Effect<CompanyMemberRow, CompanyFailed>;
  listInvites(): Effect.Effect<{ invites: CompanyInviteRow[]; total: number }, CompanyFailed>;
  createInvite(
    input: CreateCompanyInviteInput,
    actor: CompanyActor,
  ): Effect.Effect<CompanyInviteCreated, CompanyFailed>;
  revokeInvite(inviteId: string): Effect.Effect<CompanyInviteRow, CompanyFailed>;
  markInviteSent(inviteId: string): Effect.Effect<CompanyInviteRow, CompanyFailed>;
  acceptInvite(input: AcceptCompanyInviteInput): Effect.Effect<CompanyInviteAccepted, CompanyFailed>;
  listJoinRequests(): Effect.Effect<{ requests: CompanyJoinRequestRow[]; total: number }, CompanyFailed>;
  approveJoinRequest(
    requestId: string,
    actor: CompanyActor,
  ): Effect.Effect<CompanyJoinRequestRow, CompanyFailed | AgentLifecycleFailed>;
  rejectJoinRequest(requestId: string, actor: CompanyActor): Effect.Effect<CompanyJoinRequestRow, CompanyFailed>;
  grantsOf(principalType: string, principalId: string): Effect.Effect<{ grants: CompanyGrant[] }, CompanyFailed>;
  setGrants(
    input: SetCompanyGrantsInput,
    actor: CompanyActor,
  ): Effect.Effect<{ grants: CompanyGrant[] }, CompanyFailed>;
  claimJoinRequest(input: ClaimCompanyJoinRequestInput): Effect.Effect<CompanyClaimResult, CompanyFailed>;
  /**
   * Contract an agent as the CEO (B3): one operation that makes sure the CEO has a membership
   * row, demotes the previously contracted CEO to a member under the new CEO, asserts the new
   * CEO as the root, writes the five contract columns, and records one `ceo-contracted` audit
   * entry. Contracting a second CEO replaces the first; the old CEO stays an agent. The first
   * contract also starts the direction interview (T3): the CEO greets the user and asks the
   * nine direction questions before the user writes anything. That start never fails the
   * contract.
   */
  contractCeo(input: ContractCeoInput, actor: CompanyActor): Effect.Effect<CompanyRow, CompanyFailed>;
  /**
   * Records the answer to the CEO first-direction question (B6, D17): `interview`, `task`, or
   * `dismissed`, with the time it was given. No audit entry: this is not a change of contract.
   * The write sends `company-changed`, so every reader of the company row reads it again.
   * With `answers` (T3), the nine answers also land in the direction interview (D20): the
   * eight fundamentals, with AD and ART joined into the one `bylaws` answer. The interview
   * rows are made first, and no model turn is queued: the user just answered.
   */
  setCeoFirstDirection(input: SetCeoFirstDirectionInput, actor: CompanyActor): Effect.Effect<CompanyRow, CompanyFailed>;
  /**
   * Starts the direction interview with the CEO (O2): a new version when the last direction
   * was sent, or the running one resumed. Enqueues the interview turn of the CEO. Refused
   * when the company has no contracted CEO.
   */
  startDirection(actor: CompanyActor): Effect.Effect<OrgDirectionState, CompanyFailed | AgentLifecycleFailed>;
  /** Everything the org page reads about the direction of one company, in one read (O2). */
  directionState(): Effect.Effect<OrgDirectionState, CompanyFailed>;
  /**
   * Approves the CEO summary of the interview (O2): the direction becomes `sent`, and the
   * analysis may start. Records one `org-direction-approved` audit entry. Refused when no
   * summary waits for approval.
   */
  approveDirection(actor: CompanyActor): Effect.Effect<OrgDirectionState, CompanyFailed>;
  /**
   * Records the user's decision on one proposal (O2, D21): one proposal, one decision, no
   * approve-all. An approval runs the effects of the kind: a division row, a real head agent
   * with a jobdesk (D24), or a real task when `createTask` is set (D22). Records one
   * `org-proposal-decided` audit entry. The proposal-model D29 check runs here, against the
   * model the CEO proposed: the new head agent still carries the app default model, which
   * Patria assigns himself, so the check does not read the agent's model.
   */
  decideProposal(
    input: DecideOrgProposalInput,
    actor: CompanyActor,
  ): Effect.Effect<OrgProposalRow, CompanyFailed | AgentLifecycleFailed>;
  /**
   * Enqueues the next organisation-direction turn of the CEO, or reports that none is due
   * (O2/O3): the analysis first when the direction is sent and no analysis proposes yet,
   * then the next proposal of the queue. Marks the analysis done when its queue is empty.
   * Safe to call again: a target already queued is not queued twice.
   */
  proposeNext(): Effect.Effect<{ enqueued: boolean; target: OrgNextTarget }, CompanyFailed | AgentLifecycleFailed>;
  /** The budget policies of the company (Q11): the CEO row and one row per division scope. */
  listBudgetPolicies(): Effect.Effect<BudgetPoliciesPage, CompanyFailed>;
  /**
   * Saves the whole budget page in one store transaction and resumes a policy whose budget now
   * covers its spend, unless the save paused it on purpose. Sends `budget-policies-changed`, so
   * the budget gate reloads and the Budgets tab reads the page again.
   */
  saveBudgetPolicies(input: SaveBudgetPoliciesInput): Effect.Effect<BudgetPoliciesPage, CompanyFailed>;
  /** The membership row of one principal, or null; used by the org role helper of the routes. */
  membershipOf(principalType: string, principalId: string): Effect.Effect<CompanyMemberRow | null, CompanyFailed>;
}

const MAX_DIVISIONS = 100;
const MAX_TEAMS_PER_COMPANY = 200;
const MAX_TEAMS_PER_DIVISION = 100;
const MAX_MEMBERS = 1_000;
const MAX_ACTIVE_INVITES = 100;
const MAX_PENDING_JOIN_REQUESTS = 500;
const INVITE_TTL_MS = 72 * 60 * 60 * 1_000;
const CLAIM_TTL_MS = 7 * 24 * 60 * 60 * 1_000;

/** D23: the grant preset of each human role. */
const COMPANY_ROLE_PRESETS: Record<CompanyHumanRole, readonly CompanyPermissionKey[]> = {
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

function hashToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

function hashEquals(a: string, b: string): boolean {
  const left = Buffer.from(a, "utf8");
  const right = Buffer.from(b, "utf8");
  return left.length === right.length && timingSafeEqual(left, right);
}

function serverRoleRank(role: "owner" | "admin" | "member"): 1 | 2 | 3 {
  return role === "owner" ? 3 : role === "admin" ? 2 : 1;
}

function refused(message: string): CompanyError {
  return new CompanyError("refused", message);
}

function conflict(message: string): CompanyError {
  return new CompanyError("conflict", message);
}

/** A `CompanyError` is the reader's to read; any other failure of the synchronous SQL is a fault. */
function attempt<A>(work: () => A): Effect.Effect<A, CompanyFailed> {
  return Effect.try({ try: work, catch: (cause) => cause }).pipe(
    Effect.catch((cause) =>
      cause instanceof CompanyError ? Effect.fail(new CompanyFailed({ cause })) : Effect.die(cause),
    ),
  );
}

export function createCompanyService(dependencies: CompanyServiceDependencies): CompanyServiceHandle {
  const store = new CompanyStore({
    database: dependencies.database,
    ...(dependencies.now ? { now: dependencies.now } : {}),
  });
  const orgDirection = dependencies.database.orgDirection;
  const warn = dependencies.warn ?? (() => undefined);
  const changed = dependencies.changed;
  const now = () => (dependencies.now ?? (() => new Date()))();

  function requireCompany(): Effect.Effect<CompanyRow, CompanyFailed> {
    return attempt(() => {
      const company = store.company();
      if (!company) throw new CompanyError("refused", sourceText("error.team.companyNoCompany"));
      return company;
    });
  }

  function serverMember(principalId: string): TeamMemberSummary | undefined {
    return dependencies.listServerMembers().find((member) => member.id === principalId);
  }

  function memberName(member: TeamMemberSummary): string {
    return member.name?.trim() || member.username || member.email || member.id;
  }

  /**
   * D29 (§42): the central refusal for a model pair that is the contracted CEO model.
   * A division, and the head agent of a division, must use a model that differs from the
   * CEO model. A pair with a null half, or no contracted CEO model, never refuses, so
   * unlinking a model stays allowed. Null when the pair may stand.
   */
  function ceoModelRefusal(
    company: CompanyRow,
    provider: string | null | undefined,
    model: string | null | undefined,
  ): CompanyFailed | null {
    if (provider === null || provider === undefined || model === null || model === undefined) return null;
    if (company.ceoProvider === null || company.ceoProvider === undefined) return null;
    if (company.ceoModel === null || company.ceoModel === undefined) return null;
    if (company.ceoProvider !== provider || company.ceoModel !== model) return null;
    return new CompanyFailed({ cause: refused(sourceText("error.team.companyHeadModelSameAsCeo")) });
  }

  /** D29 (§42): refuses when the agent runs on the contracted CEO model. Null when it may stand. */
  function headAgentCeoModelRefusal(company: CompanyRow, agentId: string): CompanyFailed | null {
    const agent = dependencies.agents.listAgents().find((item) => item.id === agentId);
    if (!agent) return null;
    return ceoModelRefusal(company, agent.provider, agent.model);
  }

  /** D29 (§42): true when the principal is the agent contracted as CEO of this company. */
  function isContractedCeo(company: CompanyRow, principalType: string, principalId: string): boolean {
    if (principalType !== "agent") return false;
    if (company.ceoAgentId === null || company.ceoAgentId === undefined) return false;
    return company.ceoAgentId === principalId;
  }

  const seedCompany = Effect.fn("CompanyService.seedCompany")(function* () {
    const identity = dependencies.identity();
    if (!identity)
      return yield* new CompanyFailed({
        cause: new CompanyError("refused", sourceText("error.team.companyNoCompany")),
      });
    return yield* attempt(() => store.seedCompany(identity.serverId, identity.serverName));
  });

  const readCompany = Effect.fn("CompanyService.readCompany")(function* () {
    const existing = yield* attempt(() => store.company());
    if (existing) {
      // Heal a company whose CEO or another agent was deleted by an older build that left
      // the membership and the CEO contract behind: the read then honestly shows no CEO.
      const agentIds = new Set(dependencies.agents.listAgents().map((agent) => agent.id));
      const pruned = yield* attempt(() => store.pruneMissingAgentMembers(existing.id, agentIds));
      if (!pruned) return existing;
      yield* Effect.sync(() => changed("company-changed"));
      return yield* requireCompany();
    }
    // A fresh host has no identity until it is configured, after the startup seed already
    // ran, so its first read seeds instead of waiting for a restart (F5). The store seed
    // is idempotent, so a concurrent read cannot make a second company row. Without an
    // identity the seed refuses, and the answer stays the same "no company yet" refusal.
    return yield* seedCompany().pipe(
      Effect.map((seeded) => seeded.row),
      Effect.catch(() => requireCompany()),
    );
  });

  const updateCompany = Effect.fn("CompanyService.updateCompany")(function* (
    input: UpdateCompanyInput,
    _actor: CompanyActor,
  ) {
    const current = yield* requireCompany();
    if (input.prefix !== undefined && input.prefix !== current.prefix) {
      const prefix = input.prefix;
      const taken = yield* attempt(() => store.prefixTaken(prefix, current.id));
      if (taken)
        return yield* new CompanyFailed({
          cause: new CompanyError("conflict", sourceText("error.team.companyPrefixTaken")),
        });
    }
    let updated: CompanyRow;
    if (input.status === "archived") {
      updated = yield* attempt(() => store.setCompanyArchived(true));
    } else if (input.status === "active" && current.status === "archived") {
      updated = yield* attempt(() => store.setCompanyArchived(false));
    } else {
      const patch: Parameters<CompanyStore["updateCompany"]>[1] = {};
      if (input.name !== undefined) patch.name = input.name;
      if (input.description !== undefined) patch.description = input.description;
      if (input.prefix !== undefined) patch.prefix = input.prefix;
      if (input.budgetMonthlyCents !== undefined) patch.budgetMonthlyCents = input.budgetMonthlyCents;
      if (input.requireBoardApprovalForNewAgents !== undefined)
        patch.requireBoardApprovalForNewAgents = input.requireBoardApprovalForNewAgents;
      if (input.status === "paused") {
        patch.status = "paused";
        patch.pausedAt = now().toISOString();
        if (input.pauseReason !== undefined) patch.pauseReason = input.pauseReason;
      } else if (input.status === "active") {
        patch.status = "active";
        patch.pauseReason = null;
        patch.pausedAt = null;
      } else if (input.pauseReason !== undefined) {
        patch.pauseReason = input.pauseReason;
      }
      updated = yield* attempt(() => store.updateCompany(current.id, patch));
    }
    yield* Effect.sync(() => changed("company-changed"));
    return updated;
  });

  const archiveCompany = Effect.fn("CompanyService.archiveCompany")(function* (_actor: CompanyActor) {
    const updated = yield* attempt(() => store.setCompanyArchived(true));
    yield* Effect.sync(() => changed("company-changed"));
    return updated;
  });

  const unarchiveCompany = Effect.fn("CompanyService.unarchiveCompany")(function* (_actor: CompanyActor) {
    const updated = yield* attempt(() => store.setCompanyArchived(false));
    yield* Effect.sync(() => changed("company-changed"));
    return updated;
  });

  const deleteCompany = Effect.fn("CompanyService.deleteCompany")(function* (
    mode: "archive" | "deep-clean",
    actor: CompanyActor,
    deleteServer?: () => Effect.Effect<void, CompanyFailed>,
  ) {
    if (actor.serverRole !== "owner")
      return yield* new CompanyFailed({
        cause: new CompanyError("refused", sourceText("error.team.companyOwnerRequired")),
      });
    const company = yield* requireCompany();
    if (mode === "archive") {
      yield* attempt(() => store.setCompanyArchived(true));
      yield* Effect.sync(() => changed("company-changed"));
      return { outcome: "archived", companyId: company.id } as const;
    }
    if (deleteServer) {
      // Deep clean of a local server: the server goes first, and the database goes with it, so a
      // failure here leaves every organisation row intact and the caller answers 500. Nothing
      // below touches the store: the database is already in the Trash.
      yield* deleteServer();
      return { outcome: "deleted", companyId: company.id } as const;
    }
    // Deep clean with no local server to delete (a server or hosted host): only the organisation
    // rows go. The seed writes a fresh empty company at the next start.
    const deleted = yield* attempt(() => store.deleteCompanyRows());
    yield* Effect.sync(() => changed("company-changed"));
    return deleted;
  });

  const readOrg = Effect.fn("CompanyService.readOrg")(function* () {
    const company = yield* requireCompany();
    const humans = dependencies
      .listServerMembers()
      .map((member) => ({ memberId: member.id, name: memberName(member) }));
    const agents = dependencies.agents.listAgents().map((agent) => ({
      agentId: agent.id,
      name: agent.name,
      reportsToAgentId: agent.reportsToAgentId ?? null,
    }));
    return yield* attempt(() =>
      store.orgChart(company.id, humans, agents, warn, {
        ceoAgentId: company.ceoAgentId ?? null,
        ceoModel: company.ceoModel ?? null,
      }),
    );
  });

  const listMembers = Effect.fn("CompanyService.listMembers")(function* () {
    const company = yield* requireCompany();
    const members = yield* attempt(() => store.listMembers(company.id));
    return { members, total: members.length };
  });

  const updateMember = Effect.fn("CompanyService.updateMember")(function* (
    input: UpdateCompanyMemberInput,
    _actor: CompanyActor,
  ) {
    const company = yield* requireCompany();
    // G1 (R1d): `memberUpdate` upserts. A server member with no membership row yet gets one
    // created from the fields the input carries; a member with a row keeps the exact behaviour
    // below, guards included. `listMembers` is unchanged: it still reads the membership rows
    // only, and the UI joins the server members with them.
    const current = yield* attempt(() => store.member(company.id, input.principalType, input.principalId));
    // R11 (D2): one active CEO per company. A write of `orgRole "ceo"` that would leave another
    // active CEO in place is refused, unless it is the same principal writing its own row again.
    // Only the status the write leaves behind counts: an archived member is not an active CEO.
    if (input.orgRole === "ceo") {
      const nextStatus = input.status ?? current?.status ?? "active";
      if (nextStatus === "active") {
        const members = yield* attempt(() => store.listMembers(company.id));
        const otherCeo = members.some(
          (member) =>
            member.orgRole === "ceo" &&
            member.status === "active" &&
            !(member.principalType === input.principalType && member.principalId === input.principalId),
        );
        if (otherCeo)
          return yield* new CompanyFailed({
            cause: conflict(sourceText("error.team.companyCeoExists")),
          });
      }
    }
    // D29 (Assign Model to Role): a division head must use a model that differs
    // from the contracted CEO model. A fresh assignment is checked, and so is an
    // existing head moving to another division (§42): the move re-places the head,
    // so a head that predates the rule cannot carry the CEO model into a new
    // division. A head that already holds the CEO model (grandfathered, from before
    // this rule) keeps working, and its other edits are not blocked by a rule it
    // predates. A human head has no model, and an archived member is not an active head.
    const nextOrgRole = input.orgRole ?? current?.orgRole ?? null;
    const headAssignment =
      nextOrgRole === "division_head" &&
      (current?.orgRole !== "division_head" ||
        (input.divisionId !== undefined && input.divisionId !== null && input.divisionId !== current?.divisionId));
    if (headAssignment) {
      const nextStatus = input.status ?? current?.status ?? "active";
      if (nextStatus === "active" && input.principalType === "agent") {
        const refusal = headAgentCeoModelRefusal(company, input.principalId);
        if (refusal) return yield* refusal;
      }
    }
    // D29 (§42): the CEO takes no division. The CEO leads the company, never a
    // division of it, so a division placement on a member whose role is CEO is
    // refused whether the role is new in this write or already stored.
    if (nextOrgRole === "ceo" && input.divisionId !== undefined && input.divisionId !== null)
      return yield* new CompanyFailed({
        cause: refused(sourceText("error.team.companyCeoInDivision")),
      });
    if (input.divisionId !== undefined && input.divisionId !== null) {
      const divisionId = input.divisionId;
      const division = yield* attempt(() => store.division(divisionId));
      if (division.status === "archived")
        return yield* new CompanyFailed({
          cause: refused(sourceText("error.team.companyArchivedPlacement")),
        });
    }
    if (input.teamId !== undefined && input.teamId !== null) {
      const teamId = input.teamId;
      const team = yield* attempt(() => store.team(teamId));
      if (team.status === "archived")
        return yield* new CompanyFailed({
          cause: refused(sourceText("error.team.companyArchivedPlacement")),
        });
    }
    if (input.status !== undefined && input.status !== "active") {
      const server = serverMember(input.principalId);
      if (server?.role === "owner") {
        const activeOwners = dependencies
          .listServerMembers()
          .filter((member) => member.role === "owner" && !member.disabled);
        if (activeOwners.length <= 1 && activeOwners.some((member) => member.id === input.principalId))
          return yield* new CompanyFailed({
            cause: conflict(sourceText("error.team.companyLastOwner")),
          });
      }
    }
    const orgRoleChanged = input.orgRole !== undefined && input.orgRole !== current?.orgRole;
    const humanRoleChanged = input.humanRole !== undefined && input.humanRole !== current?.humanRole;
    let updated: CompanyMemberRow;
    if (current) {
      updated = yield* attempt(() =>
        store.updateMember(company.id, input.principalType, input.principalId, {
          ...(input.orgRole !== undefined ? { orgRole: input.orgRole } : {}),
          ...(input.humanRole !== undefined ? { humanRole: input.humanRole } : {}),
          ...(input.divisionId !== undefined ? { divisionId: input.divisionId } : {}),
          ...(input.teamId !== undefined ? { teamId: input.teamId } : {}),
          ...(input.jobTitle !== undefined ? { jobTitle: input.jobTitle } : {}),
          ...(input.jobLevel !== undefined ? { jobLevel: input.jobLevel } : {}),
          ...(input.jobdesk !== undefined ? { jobdesk: input.jobdesk } : {}),
          ...(input.reportsToMemberId !== undefined ? { reportsToMemberId: input.reportsToMemberId } : {}),
          ...(input.status !== undefined ? { status: input.status } : {}),
        }),
      );
    } else {
      // No row yet: create it from the fields the input carries, as the assign paths do, with
      // the same member limit (D31). A field the input leaves out starts as null, or active.
      const count = yield* attempt(() => store.countMembers(company.id));
      if (count >= MAX_MEMBERS)
        return yield* new CompanyFailed({
          cause: refused(sourceText("error.team.companyLimit", { limit: MAX_MEMBERS, what: "members" })),
        });
      updated = yield* attempt(() =>
        store.upsertMember(company.id, {
          principalType: input.principalType,
          principalId: input.principalId,
          orgRole: input.orgRole ?? null,
          humanRole: input.humanRole ?? null,
          divisionId: input.divisionId ?? null,
          teamId: input.teamId ?? null,
          jobTitle: input.jobTitle ?? null,
          jobLevel: input.jobLevel ?? null,
          jobdesk: input.jobdesk ?? null,
          reportsToMemberId: input.reportsToMemberId ?? null,
          status: input.status ?? "active",
        }),
      );
    }
    if ((humanRoleChanged || orgRoleChanged) && updated.humanRole !== null) {
      // D19 and D23: a role change resynchronises the grants to the preset of the human role
      // that is stored after the edit, never to the server role (D15). A member with no stored
      // human role keeps the grants it already has.
      const preset = COMPANY_ROLE_PRESETS[updated.humanRole];
      yield* attempt(() =>
        store.replaceGrants(
          company.id,
          input.principalType,
          input.principalId,
          preset.map((permissionKey) => ({ permissionKey, scope: null })),
          null,
        ),
      );
    }
    yield* Effect.sync(() => changed("company-changed"));
    return updated;
  });

  const archiveMember = Effect.fn("CompanyService.archiveMember")(function* (
    input: ArchiveCompanyMemberInput,
    actor: CompanyActor,
  ) {
    const company = yield* requireCompany();
    if (actor.principalId === input.principalId)
      return yield* new CompanyFailed({
        cause: refused(sourceText("error.team.companySelfArchive")),
      });
    const target = yield* attempt(() => store.memberOrMissing(company.id, input.principalType, input.principalId));
    const actorRank = serverRoleRank(actor.serverRole);
    const targetServer = serverMember(input.principalId);
    const targetRank = serverRoleRank(targetServer?.role ?? "member");
    if (actorRank <= targetRank)
      return yield* new CompanyFailed({
        cause: refused(sourceText("error.team.companyRankRequired")),
      });
    if (targetServer?.role === "owner") {
      const activeOwners = dependencies
        .listServerMembers()
        .filter((member) => member.role === "owner" && !member.disabled);
      if (activeOwners.length <= 1)
        return yield* new CompanyFailed({
          cause: conflict(sourceText("error.team.companyLastOwner")),
        });
    }
    // The transfer target is read and checked before the write, as before; only the writes move.
    let transferTo: CompanyMemberRow | null = null;
    if (input.transferLeadershipTo) {
      const transfer = input.transferLeadershipTo;
      const other = yield* attempt(() =>
        store.memberOrMissing(company.id, transfer.principalType, transfer.principalId),
      );
      if (other.status !== "active")
        return yield* new CompanyFailed({
          cause: new CompanyError("missing", sourceText("error.team.companyMissing", { what: "active member" })),
        });
      transferTo = other;
    }
    // D29 (§42, L4): a division-head handover must not hand the division to an agent
    // on the CEO model, nor to the CEO agent itself. The store writes below run no
    // service validation, so the check runs here, before the write, and only when
    // the handover would actually move a headship.
    if (target.orgRole === "division_head" && target.divisionId && transferTo) {
      if (isContractedCeo(company, transferTo.principalType, transferTo.principalId))
        return yield* new CompanyFailed({
          cause: refused(sourceText("error.team.companyCeoInDivision")),
        });
      if (transferTo.principalType === "agent") {
        const refusal = headAgentCeoModelRefusal(company, transferTo.principalId);
        if (refusal) return yield* refusal;
      }
    }
    // R11: the handover and the archive run in one transaction, and the old holder is archived
    // first, so the handover never meets the one-active-CEO validation in `updateMember`: that
    // validation lives in the service and does not run on the store writes below, and the archive
    // in the same transaction leaves no moment with two active CEOs. The nested store writes run
    // in a savepoint when the transaction already runs.
    const archived = yield* attempt(() =>
      store.transaction(() => {
        store.deleteGrantsOf(company.id, input.principalType, input.principalId);
        const archivedMember = store.archiveMember(company.id, input.principalType, input.principalId);
        if (transferTo) {
          // The leadership the member held moves to the other active member (D19, P6): a division
          // head hands over the division, a team lead the team, a CEO the CEO role.
          if (target.orgRole === "division_head" && target.divisionId) {
            store.updateMember(company.id, transferTo.principalType, transferTo.principalId, {
              orgRole: "division_head",
              divisionId: target.divisionId,
            });
          } else if (target.orgRole === "team_lead" && target.teamId) {
            store.updateMember(company.id, transferTo.principalType, transferTo.principalId, {
              orgRole: "team_lead",
              teamId: target.teamId,
            });
          } else if (target.orgRole === "ceo") {
            // D29 (§42): the new CEO takes no division, so a headship the successor
            // held ends with the promotion instead of leaving a CEO row on a division.
            store.updateMember(company.id, transferTo.principalType, transferTo.principalId, {
              orgRole: "ceo",
              divisionId: null,
            });
          }
        }
        return archivedMember;
      }),
    );
    yield* Effect.sync(() => changed("company-changed"));
    return archived;
  });

  const contractCeo = Effect.fn("CompanyService.contractCeo")(function* (input: ContractCeoInput, actor: CompanyActor) {
    const company = yield* requireCompany();
    const agent = dependencies.agents.listAgents().find((item) => item.id === input.ceoAgentId);
    if (!agent)
      return yield* new CompanyFailed({
        cause: new CompanyError("missing", sourceText("error.team.companyMissing", { what: "agent" })),
      });
    const previousCeoId = company.ceoAgentId ?? null;
    // D29 (Assign Model to Role): contracting a CEO whose model an active division
    // head already uses would break the rule the assignment check enforces, so the
    // change is refused with the division named. A re-contract with the model the
    // company already has introduces no new violation and is not blocked. A head
    // without a division cannot be named, and the assignment UI always sets one,
    // so such a head is skipped here.
    if ((input.provider !== company.ceoProvider || input.model !== company.ceoModel) && company.ceoModel) {
      const members = yield* attempt(() => store.listMembers(company.id));
      const heads = members.filter(
        (member) =>
          member.orgRole === "division_head" &&
          member.status === "active" &&
          member.principalType === "agent" &&
          member.divisionId !== null,
      );
      for (const head of heads) {
        const headAgent = dependencies.agents.listAgents().find((item) => item.id === head.principalId);
        if (headAgent && headAgent.provider === input.provider && headAgent.model === input.model) {
          const divisionId = head.divisionId;
          if (divisionId === null) continue;
          const division = yield* attempt(() => store.division(divisionId));
          return yield* new CompanyFailed({
            cause: refused(sourceText("error.team.companyCeoModelUsedByHead", { division: division.name })),
          });
        }
      }
    }
    const contractedAt = now().toISOString();
    // The demotion, the promotion and the contract columns run in one store transaction, with
    // the store writes directly: the service validation of `updateMember` (R11) would refuse
    // the promotion while the old CEO is still active, and a failure between two service calls
    // would leave the company with no CEO and a stale contract. The archive precedent
    // (`archiveMember`) does the same: the validation lives in the service and does not run on
    // the store writes below, and the demotion runs first, so no moment has two active CEOs.
    const updated = yield* attempt(() =>
      store.transaction(() => {
        // (a) The CEO has a membership row, or one is made for it as a member first.
        const current = store.member(company.id, "agent", input.ceoAgentId);
        if (!current) {
          const count = store.countMembers(company.id);
          if (count >= MAX_MEMBERS)
            throw new CompanyError(
              "refused",
              sourceText("error.team.companyLimit", { limit: MAX_MEMBERS, what: "members" }),
            );
          store.upsertMember(company.id, {
            principalType: "agent",
            principalId: input.ceoAgentId,
            orgRole: "member",
            humanRole: null,
            divisionId: null,
            teamId: null,
            jobTitle: null,
            jobLevel: null,
            jobdesk: null,
            reportsToMemberId: null,
            status: "active",
          });
        }
        // (b) The previously contracted CEO, when it is another agent, becomes a member that
        // reports to the new CEO. It stays an agent of the company (D13).
        if (previousCeoId && previousCeoId !== input.ceoAgentId) {
          const previous = store.member(company.id, "agent", previousCeoId);
          if (previous && previous.status === "active")
            store.updateMember(company.id, "agent", previousCeoId, {
              orgRole: "member",
              reportsToMemberId: input.ceoAgentId,
            });
        }
        // (c) The new CEO is the root. D29 (§42): contracting an agent as CEO lifts
        // them out of any division they held, so no CEO row keeps a division.
        store.updateMember(company.id, "agent", input.ceoAgentId, {
          orgRole: "ceo",
          divisionId: null,
          reportsToMemberId: null,
        });
        // (d) The five contract columns (migration 68).
        return store.setCeoContract(company.id, {
          ceoAgentId: input.ceoAgentId,
          ceoProvider: input.provider,
          ceoModel: input.model,
          ceoContractedAt: contractedAt,
          ceoContractedBy: actor.principalId,
        });
      }),
    );
    // The agent forest is the chart the client shows: the old CEO reports to the new CEO there,
    // and the new CEO is a root. A failure here is a chart pointer, not a failed contract: the
    // membership and the columns above already say it, so it only warns. The mandate's (b) alone
    // (membership `reportsToMemberId`) does not move the agent forest, which reads
    // `reportsToAgentId`, so without this the old CEO would still show as a root (D13).
    const moveInChart = (agentId: string, reportsToAgentId: string | null): Effect.Effect<void> =>
      Effect.catchCause(dependencies.agents.updateAgent({ agentId, reportsToAgentId }), (cause) =>
        Effect.sync(() => warn(`The CEO contract could not move agent ${agentId} in the chart: ${String(cause)}`)),
      );
    if (previousCeoId && previousCeoId !== input.ceoAgentId) yield* moveInChart(previousCeoId, input.ceoAgentId);
    if (agent.reportsToAgentId) yield* moveInChart(input.ceoAgentId, null);
    // (e) One audit entry. The store never fails the change it records, and the catch below
    // keeps that promise even for a failure the store itself did not expect.
    const actorMember = serverMember(actor.principalId);
    const auditActor = serverAuditName(actor.principalId, actorMember ? memberName(actorMember) : actor.principalId);
    yield* Effect.catchCause(
      dependencies.audit.record(company.serverId, auditActor, [
        {
          change: {
            kind: "ceo-contracted",
            agent: serverAuditName(agent.id, agent.name),
            provider: input.provider,
            model: input.model,
          },
        },
      ]),
      () => Effect.void,
    );
    // (f) T3 (Temuan 3): the CEO greets first. The first contract starts the direction
    // interview rows only (the nine D20 questions, all pending) and queues NO model
    // turn: the greeting card shows only on an empty CEO thread, and an enqueued turn
    // posts into the thread first and hides the card (lab 2128: the scripted model
    // posted its first question before the user opened the chat). The model interview
    // turn starts when the user opens it from the org page ("Mulai wawancara"), which
    // asks the one question the nine do not name ("what shall we build now") and
    // drives the summary. A later contract never restarts it: the interview already
    // exists. The start never fails the contract: a CEO whose direction rows cannot
    // start still contracts, and the user starts the interview from the org page.
    yield* Effect.catchCause(
      Effect.gen(function* () {
        const existing = yield* attempt(() => orgDirection.latestDirection(company.id));
        if (existing) return;
        yield* attempt(() =>
          orgDirection.startDirection(company.id, actor.principalId, new Map(Object.entries(ORG_DIRECTION_QUESTIONS))),
        );
      }),
      (cause) => Effect.sync(() => warn(`The CEO greeting could not start the direction: ${String(cause)}`)),
    );
    yield* Effect.sync(() => changed("company-changed"));
    return updated;
  });

  /**
   * The nine first-direction answers (T3) as the eight direction questions (D20): the
   * fundamentals map one to one, and AD plus ART join into the one `bylaws` answer. The
   * opening question, "what shall we build now", stays pending: Patria's nine do not name
   * it, and the CEO still asks it in the chat. Refused when the direction is past draft, so
   * a summary already waiting for review never desyncs from new answers.
   */
  function recordFirstDirectionAnswers(
    companyId: string,
    createdBy: string,
    answers: CeoFirstDirectionAnswers,
  ): { state: OrgDirectionState; autoSent: boolean } {
    orgDirection.startDirection(companyId, createdBy, new Map(Object.entries(ORG_DIRECTION_QUESTIONS)));
    const recorded = orgDirection.recordUserAnswers(
      companyId,
      new Map([
        ["vision", answers.vision],
        ["mission", answers.mission],
        ["core_values", answers.coreValues],
        ["bylaws", firstDirectionBylawsText(answers)],
        ["budget", answers.budget],
        ["goals", answers.goals],
        ["kpi", answers.kpi],
        ["okr", answers.okr],
      ] as const),
    );
    if (!recorded) throw new CompanyError("refused", sourceText("error.team.companyDirectionHasSummary"));
    return recorded;
  }

  /**
   * Queues the analysis turn of a direction that just sent (T4): the CEO analyses at
   * once, without waiting for a click on the org page. Best effort: a queue that fails
   * here is picked up again by the org page recovery, so it never fails the send.
   */
  function enqueueAnalysis(companyId: string): Effect.Effect<void> {
    return Effect.gen(function* () {
      const target = yield* attempt(() => orgDirection.nextAction(companyId));
      if (target.type !== "analyse") return;
      yield* dependencies.enqueueOrgDirectionTurn(companyId, target);
    }).pipe(
      Effect.catchCause((cause) => Effect.sync(() => warn(`The CEO analysis could not start: ${String(cause)}`))),
    );
  }

  const setCeoFirstDirection = Effect.fn("CompanyService.setCeoFirstDirection")(function* (
    input: SetCeoFirstDirectionInput,
    actor: CompanyActor,
  ) {
    const company = yield* requireCompany();
    // T3: the nine answers ride on the first-direction answer. The interview rows are made
    // first (a draft resumes, a sent one starts a new version), then the answers land in
    // them; only then is the direction stamped, so a failed answer write records nothing.
    // No model turn is queued here: the user just answered, and the CEO reads the answers
    // through `directionState` when it writes the summary.
    const answers = input.answers;
    if (answers) {
      const recorded = yield* attempt(() => recordFirstDirectionAnswers(company.id, actor.principalId, answers));
      // T4: the nine answers complete the brief, so the direction sent itself at once
      // and the CEO analysis starts now — no summary click on the org page waits.
      if (recorded.autoSent) yield* enqueueAnalysis(company.id);
    }
    const updated = yield* attempt(() => store.setCeoFirstDirection(company.id, input.direction));
    yield* Effect.sync(() => changed("company-changed"));
    return updated;
  });

  const startDirection = Effect.fn("CompanyService.startDirection")(function* (actor: CompanyActor) {
    const company = yield* requireCompany();
    const ceo = orgDirection.ceoContract(company.id);
    if (!ceo)
      return yield* new CompanyFailed({
        cause: new CompanyError("missing", sourceText("error.team.companyNoCeo")),
      });
    const state = yield* attempt(() =>
      orgDirection.startDirection(company.id, actor.principalId, new Map(Object.entries(ORG_DIRECTION_QUESTIONS))),
    );
    const version = state.direction?.version;
    if (version !== undefined)
      yield* dependencies.enqueueOrgDirectionTurn(company.id, { type: "interview", directionVersion: version });
    yield* Effect.sync(() => changed("company-changed"));
    return state;
  });

  const directionState = Effect.fn("CompanyService.directionState")(function* () {
    const company = yield* requireCompany();
    return yield* attempt(() => orgDirection.state(company.id));
  });

  const approveDirection = Effect.fn("CompanyService.approveDirection")(function* (actor: CompanyActor) {
    const company = yield* requireCompany();
    const latest = yield* attempt(() => orgDirection.latestDirection(company.id));
    if (latest?.status !== "summary_review")
      return yield* new CompanyFailed({
        cause: refused(sourceText("error.team.companyDirectionNoSummary")),
      });
    const approved = yield* attempt(() => orgDirection.approveDirection(company.id, latest.id));
    if (!approved)
      return yield* new CompanyFailed({
        cause: refused(sourceText("error.team.companyDirectionNoSummary")),
      });
    const actorMember = serverMember(actor.principalId);
    const auditActor = serverAuditName(actor.principalId, actorMember ? memberName(actorMember) : actor.principalId);
    yield* Effect.catchCause(
      dependencies.audit.record(company.serverId, auditActor, [
        {
          change: {
            kind: "org-direction-approved",
            direction: serverAuditName(latest.id, `Direction v${latest.version}`),
          },
        },
      ]),
      () => Effect.void,
    );
    // T4: an approved summary also starts the analysis at once, from any surface — the
    // org page no longer has to queue it by hand after the approval.
    yield* enqueueAnalysis(company.id);
    yield* Effect.sync(() => changed("company-changed"));
    return yield* attempt(() => orgDirection.state(company.id));
  });

  /**
   * The newest version of a proposal of one kind for one analysis division, or null. A
   * proposal a newer version revises is history, not the proposal that counts.
   */
  function latestProposal(
    companyId: string,
    kind: OrgProposalKind,
    analysisDivisionId: string | null,
  ): OrgProposalRow | null {
    const state = orgDirection.state(companyId);
    const superseded = new Set(
      state.proposals.filter((proposal) => proposal.previousProposalId).map((proposal) => proposal.previousProposalId),
    );
    return (
      state.proposals.find(
        (proposal) =>
          proposal.kind === kind && proposal.analysisDivisionId === analysisDivisionId && !superseded.has(proposal.id),
      ) ?? null
    );
  }

  const decideProposal = Effect.fn("CompanyService.decideProposal")(function* (
    input: DecideOrgProposalInput,
    actor: CompanyActor,
  ) {
    const company = yield* requireCompany();
    const proposal = yield* attempt(() => orgDirection.proposal(input.proposalId));
    if (!proposal)
      return yield* new CompanyFailed({
        cause: new CompanyError("missing", sourceText("error.team.companyMissing", { what: "proposal" })),
      });
    if (proposal.status !== "pending")
      return yield* new CompanyFailed({
        cause: refused(sourceText("error.team.companyProposalDecided")),
      });
    const note = input.note ?? null;
    const ceo = orgDirection.ceoContract(company.id);
    /**
     * D29 (§42, L1): the model the head agent is REALLY born with — the model of its
     * division row when the division already exists, else the model the proposal
     * carries. The division row wins, as in the creation below: a division row linked
     * to the CEO model would birth a head on the CEO model even when the proposal
     * itself names another model. A stored provider no release knows is not a model
     * and falls through to the next source.
     */
    const headModelForProposal = (): { provider: AgentProviderId; model: string } | null => {
      const divisionProposal = latestProposal(company.id, "division", proposal.analysisDivisionId);
      const divisionRow =
        divisionProposal?.targetId === undefined || divisionProposal?.targetId === null
          ? null
          : (() => {
              try {
                return store.division(divisionProposal.targetId);
              } catch {
                return null;
              }
            })();
      const usablePair = (
        provider: string | null | undefined,
        model: string | null | undefined,
      ): { provider: AgentProviderId; model: string } | null =>
        provider !== undefined &&
        provider !== null &&
        isAgentProvider(provider) &&
        model !== undefined &&
        model !== null
          ? { provider, model }
          : null;
      return (
        usablePair(divisionRow?.modelProvider, divisionRow?.modelModel) ??
        usablePair(proposal.targetProvider, proposal.targetModel)
      );
    };
    if (input.decision === "approved" && proposal.kind === "head") {
      const headModel = headModelForProposal();
      if (headModel !== null && ceo !== null && ceo.provider === headModel.provider && ceo.model === headModel.model)
        return yield* new CompanyFailed({
          cause: refused(sourceText("error.team.companyHeadModelSameAsCeo")),
        });
    }
    // D29 at approval, against the model the CEO proposed: the head agent the approval creates
    // still carries the app default model, which Patria assigns himself, so the check does not
    // read the agent's model. The proposal-time check in the tool method reads the same pair.
    if (
      input.decision === "approved" &&
      proposal.kind === "head" &&
      proposal.targetProvider !== null &&
      proposal.targetModel !== null &&
      ceo !== null &&
      ceo.provider === proposal.targetProvider &&
      ceo.model === proposal.targetModel
    )
      return yield* new CompanyFailed({
        cause: refused(sourceText("error.team.companyHeadModelSameAsCeo")),
      });
    // D29 at approval for a division (§26): the model the division is born with becomes
    // its head model, so it must differ from the CEO model too — the user's pick on the
    // approval card, or the proposal's own model when the card sent none. The input pair
    // only counts when both halves are present; the parser already enforces the pair.
    const divisionModel =
      proposal.kind === "division"
        ? input.modelProvider !== undefined &&
          input.modelProvider !== null &&
          input.modelModel !== undefined &&
          input.modelModel !== null
          ? { provider: input.modelProvider, model: input.modelModel }
          : { provider: proposal.targetProvider, model: proposal.targetModel }
        : null;
    if (
      input.decision === "approved" &&
      divisionModel !== null &&
      divisionModel.provider !== null &&
      divisionModel.model !== null &&
      ceo !== null &&
      ceo.provider === divisionModel.provider &&
      ceo.model === divisionModel.model
    )
      return yield* new CompanyFailed({
        cause: refused(sourceText("error.team.companyHeadModelSameAsCeo")),
      });
    // (1) The async side effects first, each id persisted at once, so a retry reuses the agent
    // or the task instead of making a second one. A failure here leaves the proposal pending.
    let headAgentId: string | null = proposal.targetId;
    if (input.decision === "approved" && proposal.kind === "head" && headAgentId === null) {
      const baseName = proposal.targetName ?? proposal.title;
      const existingNames = new Set(dependencies.agents.listAgents().map((agent) => agent.name));
      let name = baseName;
      for (let suffix = 2; existingNames.has(name); suffix += 1) name = `${baseName} ${suffix}`;
      // D2 (§26): the head agent is born on the model of its division, not on the app
      // default. The head proposal's own model is the fallback for a division approved
      // before divisions carried a model. With neither, the approval is refused with a
      // clear message instead of silently falling back to the default: the user links a
      // model to the division first, then approves the head. `createAgentProfile`
      // takes the pair (`CreateAgentInput.provider`/`model`) and fails loudly when the
      // model is not listed, so a bad model never lands the agent on the default. The
      // pair is the one the D29 check above already read, so the approval cannot pass
      // the check on one model and birth the head on another.
      const headModel = headModelForProposal();
      if (headModel === null)
        return yield* new CompanyFailed({
          cause: refused(sourceText("error.team.companyDivisionNoModel")),
        });
      const agent = yield* dependencies.agents.createAgentProfile({
        name,
        description: "",
        avatarSeed: createHash("sha256")
          .update(`${company.id}:${proposal.id}:${name}`, "utf8")
          .digest("hex")
          .slice(0, 32),
        avatarHue: null,
        provider: headModel.provider,
        model: headModel.model,
      });
      headAgentId = agent.id;
      yield* attempt(() => orgDirection.setProposalTarget(proposal.id, agent.id));
      // The placement follows the approval; a failed placement write never blocks it, and the
      // member edit fixes it afterwards (the invite-approval precedent).
      const placement = yield* Effect.result(
        dependencies.agents.updateAgent({ agentId: agent.id, reportsToAgentId: ceo?.agentId ?? null }),
      );
      if (placement._tag === "Failure") warn(`Company decide: placement of head agent ${agent.id} did not apply.`);
    }
    if (
      input.decision === "approved" &&
      proposal.kind === "task" &&
      input.createTask === true &&
      proposal.createdTaskId === null
    ) {
      const headProposal = latestProposal(company.id, "head", proposal.analysisDivisionId);
      const headAgent = headProposal?.status === "approved" ? headProposal.targetId : null;
      if (!headAgent)
        return yield* new CompanyFailed({
          cause: refused(sourceText("error.team.companyHeadNoAgent")),
        });
      const text = proposal.body ? `${proposal.title}\n\n${proposal.body}` : proposal.title;
      const task = yield* dependencies.agents.startTask({
        agentId: headAgent,
        text,
        clientMessageId: `org-direction-task:${proposal.id}`,
      });
      yield* attempt(() => orgDirection.setProposalTask(proposal.id, task.id));
    }
    // (2) The synchronous effects in one store transaction: the division row of a division
    // approval, the membership row of a head approval, and the decision itself. The membership
    // write goes through the store, not the service `updateMember`: that check reads the new
    // agent's app default model, which Patria has not assigned yet, and would refuse the
    // approval whenever the default is the CEO model. The guards the service would run are
    // kept here: the member limit, and no placement in an archived division.
    const decided = yield* attempt(() =>
      store.transaction(() => {
        if (input.decision === "approved" && proposal.kind === "division" && proposal.targetId === null) {
          // D1 (§26): the division is born WITH its model — the user's pick on the
          // approval card, or the proposal's own model. With neither, the approval is
          // refused instead of making a model-less division: an analysis from before
          // migration 76 recommends none, so the user must pick one on the card.
          // The D29 check above already refused a model that is the CEO model.
          if (divisionModel === null || divisionModel.provider === null || divisionModel.model === null)
            throw new CompanyError("refused", sourceText("error.team.companyDivisionNoModel"));
          const division = store.createDivision(
            company.id,
            proposal.title.slice(0, 100),
            proposal.body ? proposal.body.slice(0, 2_000) : null,
            { provider: divisionModel.provider, model: divisionModel.model },
          );
          orgDirection.setProposalTarget(proposal.id, division.id);
        }
        if (input.decision === "approved" && proposal.kind === "head" && headAgentId !== null) {
          const divisionProposal = latestProposal(company.id, "division", proposal.analysisDivisionId);
          const divisionId = divisionProposal?.targetId ?? null;
          if (divisionId === null) throw new CompanyError("refused", sourceText("error.team.companyHeadNoDivision"));
          const division = store.division(divisionId);
          if (division.status === "archived")
            throw new CompanyError("refused", sourceText("error.team.companyArchivedPlacement"));
          const current = store.member(company.id, "agent", headAgentId);
          if (!current) {
            const count = store.countMembers(company.id);
            if (count >= MAX_MEMBERS)
              throw new CompanyError(
                "refused",
                sourceText("error.team.companyLimit", { limit: MAX_MEMBERS, what: "members" }),
              );
          }
          store.upsertMember(company.id, {
            principalType: "agent",
            principalId: headAgentId,
            orgRole: "division_head",
            humanRole: null,
            divisionId,
            teamId: null,
            jobTitle: null,
            jobLevel: null,
            jobdesk: proposal.jobdesk ?? null,
            reportsToMemberId: ceo?.agentId ?? null,
            status: "active",
          });
        }
        const decidedRow = orgDirection.decideProposal(proposal.id, {
          status: input.decision,
          note,
          decidedBy: actor.principalId,
        });
        if (!decidedRow) throw new CompanyError("refused", sourceText("error.team.companyProposalDecided"));
        return decidedRow;
      }),
    );
    // (2b) T4, best effort, never fails the decision: an approved head gets the skills
    // the CEO recommended for its division, and the division takes the head agent's model
    // as its linked model when it has none yet. A failure only warns; the approval stands.
    if (input.decision === "approved" && proposal.kind === "head" && headAgentId !== null) {
      const analysisDivision = orgDirection
        .state(company.id)
        .analysisDivisions.find((row) => row.id === proposal.analysisDivisionId);
      const skills = dependencies.skills;
      if (skills && analysisDivision) {
        for (const slug of analysisDivision.recommendedSkills) {
          yield* skills
            .install({ agentId: headAgentId, skillId: `openbot-curated-skill-${slug}` })
            .pipe(
              Effect.catchCause((cause) =>
                Effect.sync(() =>
                  warn(`The recommended skill ${slug} could not be installed on the head agent: ${String(cause)}`),
                ),
              ),
            );
        }
      }
      const divisionProposal = latestProposal(company.id, "division", proposal.analysisDivisionId);
      const divisionId = divisionProposal?.targetId ?? null;
      if (divisionId !== null) {
        yield* Effect.sync(() => {
          try {
            const division = store.division(divisionId);
            if (division.modelProvider !== null && division.modelProvider !== undefined) return;
            const headAgent = dependencies.agents.listAgents().find((agent) => agent.id === headAgentId);
            if (!headAgent) return;
            store.updateDivision(divisionId, { modelProvider: headAgent.provider, modelModel: headAgent.model });
          } catch {
            warn(`The division model could not default to the head agent's model.`);
          }
        });
      }
    }
    // (3) One audit entry. The store never fails the change it records, and the catch below
    // keeps that promise even for a failure the store itself did not expect.
    const actorMember = serverMember(actor.principalId);
    const auditActor = serverAuditName(actor.principalId, actorMember ? memberName(actorMember) : actor.principalId);
    yield* Effect.catchCause(
      dependencies.audit.record(company.serverId, auditActor, [
        {
          change: {
            kind: "org-proposal-decided",
            proposal: serverAuditName(proposal.id, proposal.title),
            decision: input.decision,
          },
        },
      ]),
      () => Effect.void,
    );
    yield* Effect.sync(() => {
      changed("company-changed");
      if (decided.kind === "division" && input.decision === "approved") changed("division-changed");
    });
    return decided;
  });

  const proposeNext = Effect.fn("CompanyService.proposeNext")(function* () {
    const company = yield* requireCompany();
    const target = yield* attempt(() => orgDirection.nextAction(company.id));
    if (target.type === "none") return { enqueued: false, target };
    yield* dependencies.enqueueOrgDirectionTurn(company.id, target);
    return { enqueued: true, target };
  });

  /**
   * How a policy scope maps to agents. A division member with no model (an agent deleted after
   * the membership was written, or a human principal) is not in any scope: it cannot spend, so
   * counting it would only make the pause fire late.
   */
  const budgetScopeResolution = (company: CompanyRow): BudgetScopeResolution => {
    const modelById = new Map(
      dependencies.agents.listAgents().map((agent) => [agent.id, `${agent.provider}:${agent.model}`]),
    );
    return {
      ceoAgentId: company.ceoAgentId ?? null,
      divisionAgents: (divisionId: string) =>
        store
          .membersByDivision(company.id, divisionId)
          .filter((member) => member.principalType === "agent" && member.status === "active")
          .map((member) => ({ id: member.principalId, model: modelById.get(member.principalId) ?? "" }))
          .filter((member) => member.model !== ""),
    };
  };

  const listBudgetPolicies = Effect.fn("CompanyService.listBudgetPolicies")(function* () {
    yield* requireCompany();
    return yield* attempt(() => ({ policies: store.listBudgetPolicies() }));
  });

  const saveBudgetPolicies = Effect.fn("CompanyService.saveBudgetPolicies")(function* (input: SaveBudgetPoliciesInput) {
    const company = yield* requireCompany();
    const saved: BudgetPoliciesPage = yield* attempt(() => store.saveBudgetPolicies(input));
    // A budget raised above this month's spend resumes the policy, unless the save paused it on
    // purpose: the user who raises a budget expects the held agents to run again. A spend read
    // that fails must not fail the save, so the resume is best-effort and warns once per policy.
    const resolve = budgetScopeResolution(company);
    for (const policy of saved.policies) {
      const touched = input.policies.find(
        (row) =>
          row.scopeKind === policy.scopeKind &&
          (row.scopeId ?? null) === (policy.scopeId ?? null) &&
          (row.model ?? null) === (policy.model ?? null),
      );
      if (!policy.paused || touched?.paused !== undefined) continue;
      const spend = yield* Effect.sync(() => {
        try {
          return monthSpendCentsForBudgetPolicy(dependencies.database, policy, resolve, now());
        } catch {
          warn(`Budget policy ${policy.id} stays paused: this month's spend could not be read.`);
          return null;
        }
      });
      if (spend !== null && policy.budgetMonthlyCents > spend) {
        yield* attempt(() => store.setBudgetPolicyPaused(policy.id, false));
        warn(`Budget policy ${policy.id} resumed: the raised budget covers this month's spend.`);
      }
    }
    const finalPolicies = yield* attempt(() => store.listBudgetPolicies());
    yield* Effect.sync(() => changed("budget-policies-changed"));
    return { policies: finalPolicies };
  });

  const listDivisions = Effect.fn("CompanyService.listDivisions")(function* () {
    const company = yield* requireCompany();
    const divisions = yield* attempt(() => store.listDivisions(company.id));
    return { divisions, total: divisions.length };
  });

  const createDivision = Effect.fn("CompanyService.createDivision")(function* (input: CreateCompanyDivisionInput) {
    const company = yield* requireCompany();
    const count = yield* attempt(() => store.countDivisions(company.id));
    if (count >= MAX_DIVISIONS)
      return yield* new CompanyFailed({
        cause: refused(sourceText("error.team.companyLimit", { limit: MAX_DIVISIONS, what: "divisions" })),
      });
    // D29 (§42, L2): a manual division must not be born on the CEO model. No model
    // stays allowed: the pair only counts when both halves are present.
    const divisionRefusal = ceoModelRefusal(company, input.modelProvider, input.modelModel);
    if (divisionRefusal) return yield* divisionRefusal;
    const created = yield* attempt(() =>
      store.createDivision(
        company.id,
        input.name,
        input.description ?? null,
        // D3 (§26): a manual division takes the model the user picked, or none when
        // the picker sent none — the model stays optional on this path.
        input.modelProvider !== undefined &&
          input.modelProvider !== null &&
          input.modelModel !== undefined &&
          input.modelModel !== null
          ? { provider: input.modelProvider, model: input.modelModel }
          : null,
      ),
    );
    yield* Effect.sync(() => changed("division-changed"));
    return created;
  });

  const readDivision = Effect.fn("CompanyService.readDivision")(function* (divisionId: string) {
    yield* requireCompany();
    return yield* attempt(() => store.division(divisionId));
  });

  const updateDivision = Effect.fn("CompanyService.updateDivision")(function* (input: UpdateCompanyDivisionInput) {
    const company = yield* requireCompany();
    const before = yield* attempt(() => store.division(input.divisionId));
    // D29 (§42, L3): a division must not be re-linked to the CEO model. Only a write
    // that touches the model is checked, against the pair the write leaves behind:
    // a grandfathered division linked to the CEO model can still be renamed, and
    // unlinking (null on both halves) stays allowed.
    if (input.modelProvider !== undefined || input.modelModel !== undefined) {
      const nextProvider = input.modelProvider !== undefined ? input.modelProvider : before.modelProvider;
      const nextModel = input.modelModel !== undefined ? input.modelModel : before.modelModel;
      const divisionRefusal = ceoModelRefusal(company, nextProvider, nextModel);
      if (divisionRefusal) return yield* divisionRefusal;
    }
    const updated = yield* attempt(() =>
      store.updateDivision(input.divisionId, {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
        // T4: the linked model. Both halves travel together (the parser enforces it);
        // null on both unlinks the division. One model may serve several divisions.
        ...(input.modelProvider !== undefined ? { modelProvider: input.modelProvider } : {}),
        ...(input.modelModel !== undefined ? { modelModel: input.modelModel } : {}),
      }),
    );
    // A save that changes nothing emits no event. The dashboard refreshes on
    // division-changed, and a refresh re-applies the picker values, which
    // re-fires onChange and saves the same model again, forever (#3).
    const changedFields =
      before.name !== updated.name ||
      before.description !== updated.description ||
      before.status !== updated.status ||
      (before.modelProvider ?? null) !== (updated.modelProvider ?? null) ||
      (before.modelModel ?? null) !== (updated.modelModel ?? null);
    if (changedFields) yield* Effect.sync(() => changed("division-changed"));
    return updated;
  });

  const deleteDivision = Effect.fn("CompanyService.deleteDivision")(function* (input: DeleteCompanyDivisionInput) {
    const archived = yield* attempt(() => store.archiveDivision(input.divisionId));
    yield* Effect.sync(() => changed("division-changed"));
    return archived;
  });

  const divisionMembers = Effect.fn("CompanyService.divisionMembers")(function* (divisionId: string) {
    const company = yield* requireCompany();
    yield* attempt(() => store.division(divisionId));
    const members = yield* attempt(() => store.membersByDivision(company.id, divisionId));
    return { members, total: members.length };
  });

  const assignDivisionMember = Effect.fn("CompanyService.assignDivisionMember")(function* (
    input: AssignDivisionMemberInput,
  ) {
    const company = yield* requireCompany();
    const division = yield* attempt(() => store.division(input.divisionId));
    if (division.status === "archived")
      return yield* new CompanyFailed({
        cause: refused(sourceText("error.team.companyArchivedPlacement")),
      });
    const existing = yield* attempt(() => store.member(company.id, input.principalType, input.principalId));
    if (!existing) {
      const count = yield* attempt(() => store.countMembers(company.id));
      if (count >= MAX_MEMBERS)
        return yield* new CompanyFailed({
          cause: refused(sourceText("error.team.companyLimit", { limit: MAX_MEMBERS, what: "members" })),
        });
    }
    // D29 (§42, L5): the CEO takes no division, and a division head placed in a
    // division must not run on the CEO model. A re-placement in the division the
    // head already holds is not a move, so a grandfathered head is not refused for
    // standing where it already stands. An archived member is not an active head.
    if (existing?.orgRole === "ceo" || isContractedCeo(company, input.principalType, input.principalId))
      return yield* new CompanyFailed({
        cause: refused(sourceText("error.team.companyCeoInDivision")),
      });
    if (
      existing?.orgRole === "division_head" &&
      existing.divisionId !== input.divisionId &&
      (existing.status ?? "active") === "active" &&
      input.principalType === "agent"
    ) {
      const refusal = headAgentCeoModelRefusal(company, input.principalId);
      if (refusal) return yield* refusal;
    }
    const updated = yield* attempt(() =>
      store.upsertMember(company.id, {
        principalType: input.principalType,
        principalId: input.principalId,
        orgRole: existing?.orgRole ?? null,
        humanRole: existing?.humanRole ?? null,
        divisionId: input.divisionId,
        teamId: existing?.teamId ?? null,
        jobTitle: existing?.jobTitle ?? null,
        jobLevel: existing?.jobLevel ?? null,
        reportsToMemberId: existing?.reportsToMemberId ?? null,
        jobdesk: existing?.jobdesk ?? null,
        status: existing?.status ?? "active",
      }),
    );
    yield* Effect.sync(() => changed("division-changed"));
    return updated;
  });

  const removeDivisionMember = Effect.fn("CompanyService.removeDivisionMember")(function* (
    input: AssignDivisionMemberInput,
  ) {
    const company = yield* requireCompany();
    yield* attempt(() => store.division(input.divisionId));
    const current = yield* attempt(() => store.memberOrMissing(company.id, input.principalType, input.principalId));
    let teamId: string | null = current.teamId;
    if (teamId) {
      const teamIdToRead = teamId;
      const team = yield* attempt(() => store.team(teamIdToRead));
      if (team.divisionId === input.divisionId) teamId = null;
    }
    const updated = yield* attempt(() =>
      store.updateMember(company.id, input.principalType, input.principalId, { divisionId: null, teamId }),
    );
    yield* Effect.sync(() => changed("division-changed"));
    return updated;
  });

  const listTeams = Effect.fn("CompanyService.listTeams")(function* () {
    const company = yield* requireCompany();
    const teams = yield* attempt(() => store.listTeams(company.id));
    return { teams, total: teams.length };
  });

  const createTeam = Effect.fn("CompanyService.createTeam")(function* (input: CreateCompanyTeamInput) {
    const company = yield* requireCompany();
    const total = yield* attempt(() => store.countTeams(company.id));
    if (total >= MAX_TEAMS_PER_COMPANY)
      return yield* new CompanyFailed({
        cause: refused(sourceText("error.team.companyLimit", { limit: MAX_TEAMS_PER_COMPANY, what: "teams" })),
      });
    if (input.divisionId) {
      const divisionId = input.divisionId;
      const division = yield* attempt(() => store.division(divisionId));
      if (division.status === "archived")
        return yield* new CompanyFailed({
          cause: refused(sourceText("error.team.companyArchivedPlacement")),
        });
      const inDivision = yield* attempt(() => store.countTeamsByDivision(divisionId));
      if (inDivision >= MAX_TEAMS_PER_DIVISION)
        return yield* new CompanyFailed({
          cause: refused(
            sourceText("error.team.companyLimit", { limit: MAX_TEAMS_PER_DIVISION, what: "teams in a division" }),
          ),
        });
    }
    const created = yield* attempt(() =>
      store.createTeam(company.id, input.name, input.description ?? null, input.divisionId ?? null),
    );
    yield* Effect.sync(() => changed("team-changed"));
    return created;
  });

  const readTeam = Effect.fn("CompanyService.readTeam")(function* (teamId: string) {
    yield* requireCompany();
    return yield* attempt(() => store.team(teamId));
  });

  const updateTeam = Effect.fn("CompanyService.updateTeam")(function* (input: UpdateCompanyTeamInput) {
    if (input.divisionId !== undefined && input.divisionId !== null) {
      const divisionId = input.divisionId;
      const division = yield* attempt(() => store.division(divisionId));
      if (division.status === "archived")
        return yield* new CompanyFailed({
          cause: refused(sourceText("error.team.companyArchivedPlacement")),
        });
      const current = yield* attempt(() => store.team(input.teamId));
      if (current.divisionId !== input.divisionId) {
        const inDivision = yield* attempt(() => store.countTeamsByDivision(divisionId));
        if (inDivision >= MAX_TEAMS_PER_DIVISION)
          return yield* new CompanyFailed({
            cause: refused(
              sourceText("error.team.companyLimit", { limit: MAX_TEAMS_PER_DIVISION, what: "teams in a division" }),
            ),
          });
      }
    }
    const updated = yield* attempt(() =>
      store.updateTeam(input.teamId, {
        ...(input.divisionId !== undefined ? { divisionId: input.divisionId } : {}),
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
      }),
    );
    yield* Effect.sync(() => changed("team-changed"));
    return updated;
  });

  const deleteTeam = Effect.fn("CompanyService.deleteTeam")(function* (input: DeleteCompanyTeamInput) {
    const archived = yield* attempt(() => store.archiveTeam(input.teamId));
    yield* Effect.sync(() => changed("team-changed"));
    return archived;
  });

  const teamMembers = Effect.fn("CompanyService.teamMembers")(function* (teamId: string) {
    const company = yield* requireCompany();
    yield* attempt(() => store.team(teamId));
    const members = yield* attempt(() => store.membersByTeam(company.id, teamId));
    return { members, total: members.length };
  });

  const assignTeamMember = Effect.fn("CompanyService.assignTeamMember")(function* (input: AssignTeamMemberInput) {
    const company = yield* requireCompany();
    const team = yield* attempt(() => store.team(input.teamId));
    if (team.status === "archived")
      return yield* new CompanyFailed({
        cause: refused(sourceText("error.team.companyArchivedPlacement")),
      });
    const existing = yield* attempt(() => store.member(company.id, input.principalType, input.principalId));
    if (!existing) {
      const count = yield* attempt(() => store.countMembers(company.id));
      if (count >= MAX_MEMBERS)
        return yield* new CompanyFailed({
          cause: refused(sourceText("error.team.companyLimit", { limit: MAX_MEMBERS, what: "members" })),
        });
    }
    const updated = yield* attempt(() =>
      store.upsertMember(company.id, {
        principalType: input.principalType,
        principalId: input.principalId,
        orgRole: existing?.orgRole ?? null,
        humanRole: existing?.humanRole ?? null,
        divisionId: team.divisionId ?? existing?.divisionId ?? null,
        teamId: input.teamId,
        jobTitle: existing?.jobTitle ?? null,
        jobLevel: existing?.jobLevel ?? null,
        reportsToMemberId: existing?.reportsToMemberId ?? null,
        jobdesk: existing?.jobdesk ?? null,
        status: existing?.status ?? "active",
      }),
    );
    yield* Effect.sync(() => changed("team-changed"));
    return updated;
  });

  const removeTeamMember = Effect.fn("CompanyService.removeTeamMember")(function* (input: AssignTeamMemberInput) {
    const company = yield* requireCompany();
    yield* attempt(() => store.team(input.teamId));
    const updated = yield* attempt(() =>
      store.updateMember(company.id, input.principalType, input.principalId, { teamId: null }),
    );
    yield* Effect.sync(() => changed("team-changed"));
    return updated;
  });

  const listInvites = Effect.fn("CompanyService.listInvites")(function* () {
    const company = yield* requireCompany();
    const invites = yield* attempt(() => store.listInvites(company.id));
    return { invites, total: invites.length };
  });

  const createInvite = Effect.fn("CompanyService.createInvite")(function* (
    input: CreateCompanyInviteInput,
    actor: CompanyActor,
  ) {
    const company = yield* requireCompany();
    if (input.humanRole === "owner" && actor.serverRole !== "owner")
      return yield* new CompanyFailed({
        cause: refused(sourceText("error.team.companyOwnerRequired")),
      });
    if (input.humanRole === "admin" && actor.serverRole !== "owner" && actor.serverRole !== "admin")
      return yield* new CompanyFailed({
        cause: refused(sourceText("error.team.companyAdminRequired")),
      });
    const active = yield* attempt(() => store.countActiveInvites(company.id));
    if (active >= MAX_ACTIVE_INVITES)
      return yield* new CompanyFailed({
        cause: refused(sourceText("error.team.companyLimit", { limit: MAX_ACTIVE_INVITES, what: "active invites" })),
      });
    if (input.divisionId) {
      const divisionId = input.divisionId;
      yield* attempt(() => store.division(divisionId));
    }
    if (input.teamId) {
      const teamId = input.teamId;
      yield* attempt(() => store.team(teamId));
    }
    // A token hash collision is retried with a fresh token, at most five times (D20).
    let created: CompanyInviteRow | null = null;
    let token = "";
    for (let attemptCount = 0; attemptCount < 5 && !created; attemptCount += 1) {
      token = `bdr_invite_${randomBytes(32).toString("base64url")}`;
      const existing = yield* attempt(() => store.inviteByTokenHash(hashToken(token)));
      if (existing) continue;
      created = yield* attempt(() =>
        store.createInvite(company.id, {
          tokenHash: hashToken(token),
          allowedJoinTypes: input.allowedJoinTypes,
          humanRole: input.humanRole ?? null,
          divisionId: input.divisionId ?? null,
          teamId: input.teamId ?? null,
          invitedEmail: input.invitedEmail ?? null,
          invitedByPrincipalId: actor.principalId,
          expiresAt: new Date(now().getTime() + INVITE_TTL_MS).toISOString(),
        }),
      );
    }
    if (!created)
      return yield* new CompanyFailed({
        cause: refused(sourceText("error.team.companyInviteInvalid")),
      });
    yield* Effect.sync(() => changed("company-changed"));
    return { invite: created, token };
  });

  const revokeInvite = Effect.fn("CompanyService.revokeInvite")(function* (inviteId: string) {
    const revoked = yield* attempt(() => store.revokeInvite(inviteId));
    yield* Effect.sync(() => changed("company-changed"));
    return revoked;
  });

  /**
   * Marks an invite sent after its mailto link was opened (G-U2-1). `sent` means the mailto link
   * was opened, not that the email was delivered: mailto gives no sent confirmation (D24). The
   * route gates this to admins, as for `inviteCreate`.
   */
  const markInviteSent = Effect.fn("CompanyService.markInviteSent")(function* (inviteId: string) {
    const marked = yield* attempt(() => store.markInviteDeliveryStatus(inviteId, "sent"));
    yield* Effect.sync(() => changed("company-changed"));
    return marked;
  });

  const acceptInvite = Effect.fn("CompanyService.acceptInvite")(function* (input: AcceptCompanyInviteInput) {
    const company = yield* requireCompany();
    const invite = yield* attempt(() => store.inviteByTokenHash(hashToken(input.token)));
    if (!invite)
      return yield* new CompanyFailed({
        cause: refused(sourceText("error.team.companyInviteInvalid")),
      });
    if (invite.revokedAt !== null || invite.acceptedAt !== null || Date.parse(invite.expiresAt) <= now().getTime())
      return yield* new CompanyFailed({
        cause: refused(sourceText("error.team.companyInviteInvalid")),
      });
    const existingRequest = yield* attempt(() => store.joinRequestByInviteId(invite.id));
    if (existingRequest)
      return yield* new CompanyFailed({
        cause: refused(sourceText("error.team.companyInviteInvalid")),
      });
    const isAgent = input.agentName !== undefined && input.agentName !== null && input.agentName !== "";
    if (isAgent && invite.allowedJoinTypes === "human")
      return yield* new CompanyFailed({
        cause: refused(sourceText("error.team.companyInviteInvalid")),
      });
    if (!isAgent && invite.allowedJoinTypes === "agent")
      return yield* new CompanyFailed({
        cause: refused(sourceText("error.team.companyInviteInvalid")),
      });
    if (isAgent) {
      const pending = yield* attempt(() => store.countPendingJoinRequests(company.id));
      if (pending >= MAX_PENDING_JOIN_REQUESTS)
        return yield* new CompanyFailed({
          cause: refused(
            sourceText("error.team.companyLimit", { limit: MAX_PENDING_JOIN_REQUESTS, what: "pending join requests" }),
          ),
        });
    }
    const claimSecret = isAgent ? `bdr_claim_${randomBytes(24).toString("hex")}` : null;
    const request = yield* attempt(() =>
      store.createJoinRequest(company.id, {
        inviteId: invite.id,
        requestType: isAgent ? "agent" : "human",
        status: isAgent ? "pending_approval" : "approved",
        requestIp: input.requestIp,
        requestingPrincipalId: input.requestingPrincipalId ?? null,
        requestEmail: input.requestEmail ?? null,
        agentName: input.agentName ?? null,
        adapterType: input.adapterType ?? null,
        capabilities: input.capabilities ?? null,
        claimSecretHash: claimSecret ? hashToken(claimSecret) : null,
        claimSecretExpiresAt: claimSecret ? new Date(now().getTime() + CLAIM_TTL_MS).toISOString() : null,
      }),
    );
    if (!isAgent) {
      // A human is approved in the same handler (D21): the membership is active at once, with the
      // grants of the invite's role, and the invite is spent.
      const principalId = input.requestingPrincipalId;
      if (!principalId)
        return yield* new CompanyFailed({
          cause: new CompanyError("missing", sourceText("error.team.companyMissing", { what: "member" })),
        });
      const preset = COMPANY_ROLE_PRESETS[invite.humanRole ?? "operator"];
      const invitedBy = yield* attempt(() => store.inviteInvitedByPrincipalId(invite.id));
      yield* attempt(() =>
        store.transaction(() => {
          store.upsertMember(company.id, {
            principalType: "user",
            principalId,
            orgRole: null,
            humanRole: invite.humanRole,
            divisionId: invite.divisionId,
            teamId: invite.teamId,
            jobTitle: null,
            jobLevel: null,
            reportsToMemberId: null,
            jobdesk: null,
            status: "active",
          });
          store.replaceGrants(
            company.id,
            "user",
            principalId,
            preset.map((permissionKey) => ({ permissionKey, scope: null })),
            invitedBy,
          );
          store.markInviteAccepted(invite.id);
          store.updateJoinRequest(request.id, {
            status: "approved",
            approvedByPrincipalId: invitedBy,
            approvedAt: now().toISOString(),
          });
        }),
      );
    }
    yield* Effect.sync(() => changed("company-changed"));
    return { request: yield* attempt(() => store.joinRequest(request.id)), claimSecret };
  });

  const listJoinRequests = Effect.fn("CompanyService.listJoinRequests")(function* () {
    const company = yield* requireCompany();
    const requests = yield* attempt(() => store.listJoinRequests(company.id));
    return { requests, total: requests.length };
  });

  const approveJoinRequest = Effect.fn("CompanyService.approveJoinRequest")(function* (
    requestId: string,
    actor: CompanyActor,
  ) {
    const company = yield* requireCompany();
    const request = yield* attempt(() => store.joinRequest(requestId));
    if (request.status !== "pending_approval")
      return yield* new CompanyFailed({
        cause: refused(sourceText("error.team.companyJoinDecided")),
      });
    if (request.requestType === "human") {
      // A human request is normally approved at accept time; a pending one reaches here only
      // when it was written before that handler ran, so approve completes the same placement.
      const invite = yield* attempt(() => store.invite(request.inviteId));
      const principalId = yield* attempt(() => store.joinRequestRequestingPrincipalId(request.id));
      if (!principalId)
        return yield* new CompanyFailed({
          cause: new CompanyError("missing", sourceText("error.team.companyMissing", { what: "member" })),
        });
      const preset = COMPANY_ROLE_PRESETS[invite.humanRole ?? "operator"];
      const invitedBy = yield* attempt(() => store.inviteInvitedByPrincipalId(invite.id));
      const approved = yield* attempt(() =>
        store.transaction(() => {
          store.upsertMember(company.id, {
            principalType: "user",
            principalId,
            orgRole: null,
            humanRole: invite.humanRole,
            divisionId: invite.divisionId,
            teamId: invite.teamId,
            jobTitle: null,
            jobLevel: null,
            reportsToMemberId: null,
            jobdesk: null,
            status: "active",
          });
          store.replaceGrants(
            company.id,
            "user",
            principalId,
            preset.map((permissionKey) => ({ permissionKey, scope: null })),
            invitedBy,
          );
          store.markInviteAccepted(invite.id);
          return store.updateJoinRequest(request.id, {
            status: "approved",
            approvedByPrincipalId: actor.principalId,
            approvedAt: now().toISOString(),
          });
        }),
      );
      yield* Effect.sync(() => changed("company-changed"));
      return approved;
    }
    // An agent needs one active CEO (D18, D21); without one the approval is a 409.
    const members = yield* attempt(() => store.listMembers(company.id));
    const activeCeos = members.filter((member) => member.orgRole === "ceo" && member.status === "active");
    if (activeCeos.length === 0)
      return yield* new CompanyFailed({
        cause: conflict(sourceText("error.team.companyNoCeo")),
      });
    const rootAgentCeo = activeCeos
      .filter((member) => member.principalType === "agent" && member.reportsToMemberId === null)
      .sort((left, right) => left.createdAt.localeCompare(right.createdAt))[0];
    const invite = yield* attempt(() => store.invite(request.inviteId));
    const agentName = request.agentName ?? "Agent";
    const existingNames = new Set(dependencies.agents.listAgents().map((agent) => agent.name));
    let name = agentName;
    for (let suffix = 2; existingNames.has(name); suffix += 1) name = `${agentName} ${suffix}`;
    const avatarSeed = createHash("sha256").update(`${request.id}:${name}`, "utf8").digest("hex").slice(0, 32);
    const agent = yield* dependencies.agents.createAgentProfile({
      name,
      description: "",
      avatarSeed,
      avatarHue: null,
    });
    // The placement follows the invite; a failed placement write never blocks the approval, and
    // the member edit fixes it afterwards.
    const placement = yield* Effect.result(
      dependencies.agents.updateAgent({
        agentId: agent.id,
        companyId: company.id,
        divisionId: invite.divisionId ?? null,
        teamId: invite.teamId ?? null,
        reportsToAgentId: rootAgentCeo ? rootAgentCeo.principalId : null,
      }),
    );
    if (placement._tag === "Failure") warn(`Company approve: placement of agent ${agent.id} did not apply.`);
    const approved = yield* attempt(() =>
      store.transaction(() => {
        store.upsertMember(company.id, {
          principalType: "agent",
          principalId: agent.id,
          orgRole: "member",
          humanRole: null,
          divisionId: invite.divisionId,
          teamId: invite.teamId,
          jobTitle: null,
          jobLevel: null,
          jobdesk: null,
          reportsToMemberId: null,
          status: "active",
        });
        store.markInviteAccepted(invite.id);
        return store.updateJoinRequest(request.id, {
          status: "approved",
          createdAgentId: agent.id,
          approvedByPrincipalId: actor.principalId,
          approvedAt: now().toISOString(),
        });
      }),
    );
    yield* Effect.sync(() => changed("company-changed"));
    return approved;
  });

  const rejectJoinRequest = Effect.fn("CompanyService.rejectJoinRequest")(function* (
    requestId: string,
    actor: CompanyActor,
  ) {
    yield* requireCompany();
    const request = yield* attempt(() => store.joinRequest(requestId));
    if (request.status !== "pending_approval")
      return yield* new CompanyFailed({
        cause: refused(sourceText("error.team.companyJoinDecided")),
      });
    const rejected = yield* attempt(() =>
      store.updateJoinRequest(request.id, {
        status: "rejected",
        rejectedByPrincipalId: actor.principalId,
        rejectedAt: now().toISOString(),
      }),
    );
    yield* Effect.sync(() => changed("company-changed"));
    return rejected;
  });

  const grantsOf = Effect.fn("CompanyService.grantsOf")(function* (principalType: string, principalId: string) {
    const company = yield* requireCompany();
    const grants = yield* attempt(() => store.grantsOf(company.id, principalType, principalId));
    return { grants };
  });

  const setGrants = Effect.fn("CompanyService.setGrants")(function* (
    input: SetCompanyGrantsInput,
    actor: CompanyActor,
  ) {
    if (actor.serverRole !== "owner")
      return yield* new CompanyFailed({
        cause: refused(sourceText("error.team.companyOwnerRequired")),
      });
    const company = yield* requireCompany();
    const seen = new Set<string>();
    for (const grant of input.grants) {
      if (seen.has(grant.permissionKey))
        return yield* new CompanyFailed({
          cause: refused(sourceText("error.team.companyDuplicateGrant")),
        });
      seen.add(grant.permissionKey);
    }
    const grants = yield* attempt(() =>
      store.replaceGrants(company.id, input.principalType, input.principalId, input.grants, actor.principalId),
    );
    yield* Effect.sync(() => changed("company-changed"));
    return { grants };
  });

  const claimJoinRequest = Effect.fn("CompanyService.claimJoinRequest")(function* (
    input: ClaimCompanyJoinRequestInput,
  ) {
    // One server holds one company, so the claim needs no company check of its own.
    yield* requireCompany();
    const request = yield* attempt(() => store.joinRequestByClaimSecretHash(hashToken(input.claimSecret)));
    if (!request)
      return yield* new CompanyFailed({
        cause: refused(sourceText("error.team.companyClaimInvalid")),
      });
    // The claim secret is checked in constant time against the stored hash (D20).
    const storedHash = yield* attempt(() => store.claimSecretHash(request.id));
    if (!storedHash || !hashEquals(hashToken(input.claimSecret), storedHash))
      return yield* new CompanyFailed({
        cause: refused(sourceText("error.team.companyClaimInvalid")),
      });
    const expiresAt = yield* attempt(() => store.claimSecretExpiresAt(request.id));
    const consumedAt = yield* attempt(() => store.claimSecretConsumedAt(request.id));
    if (request.status !== "approved" || !request.createdAgentId || consumedAt !== null)
      return yield* new CompanyFailed({
        cause: refused(sourceText("error.team.companyClaimInvalid")),
      });
    if (!expiresAt || Date.parse(expiresAt) <= now().getTime())
      return yield* new CompanyFailed({
        cause: refused(sourceText("error.team.companyClaimInvalid")),
      });
    const consumed = now().toISOString();
    yield* attempt(() =>
      store.transaction(() => {
        store.consumeClaimSecret(request.id);
      }),
    );
    return { agentId: request.createdAgentId, consumedAt: consumed };
  });

  const membershipOf = Effect.fn("CompanyService.membershipOf")(function* (principalType: string, principalId: string) {
    const company = yield* requireCompany();
    return yield* attempt(() => store.member(company.id, principalType, principalId));
  });

  return {
    seedCompany,
    readCompany,
    updateCompany,
    archiveCompany,
    unarchiveCompany,
    deleteCompany,
    readOrg,
    listMembers,
    updateMember,
    archiveMember,
    listDivisions,
    createDivision,
    readDivision,
    updateDivision,
    deleteDivision,
    divisionMembers,
    assignDivisionMember,
    removeDivisionMember,
    listTeams,
    createTeam,
    readTeam,
    updateTeam,
    deleteTeam,
    teamMembers,
    assignTeamMember,
    removeTeamMember,
    listInvites,
    createInvite,
    revokeInvite,
    markInviteSent,
    acceptInvite,
    listJoinRequests,
    approveJoinRequest,
    rejectJoinRequest,
    grantsOf,
    setGrants,
    claimJoinRequest,
    contractCeo,
    setCeoFirstDirection,
    startDirection,
    directionState,
    approveDirection,
    decideProposal,
    proposeNext,
    listBudgetPolicies,
    saveBudgetPolicies,
    membershipOf,
  };
}
