import type { AgentProviderId } from "./agent-providers";
import { isAgentProvider } from "./agent-providers";
import { INPUT_LIMITS } from "./input-limits";
import type { AgentModelId } from "./ipc-agent-identity";
import { isAgentModel } from "./ipc-agent-identity";
import { isBoundedString, isIdentifier, isNullableBoundedString } from "./ipc-bounded-values";
import { type DynamicRecord, isBoolean, isDynamicRecord, isNumber, isOneOf, isString } from "./runtime-values";

/**
 * The organisation of one server: its company, divisions, teams, members, invites, join requests
 * and permission grants. These IPC types mirror the `company-v1`, `division-v1` and `team-v1`
 * wire shapes (`team-protocol/company-v1.ts` and its siblings), so change both together. One
 * database holds one company (D11), so no IPC payload takes a company id.
 */

export const COMPANY_PERMISSION_KEYS = [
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
] as const;
export type CompanyPermissionKey = (typeof COMPANY_PERMISSION_KEYS)[number];

export const COMPANY_ORG_ROLES = ["ceo", "division_head", "team_lead", "member"] as const;
export type CompanyOrgRole = (typeof COMPANY_ORG_ROLES)[number];

export const COMPANY_HUMAN_ROLES = ["owner", "admin", "operator", "viewer"] as const;
export type CompanyHumanRole = (typeof COMPANY_HUMAN_ROLES)[number];

export type CompanyPrincipalType = "user" | "agent";

export interface CompanyPrincipalRef {
  principalType: CompanyPrincipalType;
  principalId: string;
}

export type CompanyStatus = "active" | "paused" | "archived";
export type CompanyMemberStatus = "active" | "suspended" | "archived";
export type CompanyDivisionStatus = "active" | "archived";

/** The answer to the CEO first-direction question (D17, B6): interview, task, or dismissed. */
export type CeoFirstDirection = "interview" | "task" | "dismissed";

/**
 * The nine answers the CEO asks for right after the contract (T3, Temuan 3 Patria 30 Nov
 * 2026, verbatim: "ketika kita selesai meng hire CEO yang baru, CEO harus menyapa kita dulu,
 * lalu bertanya tentang visi, misi, core values, AD, ART, budget, goals, KPI, dan OKR
 * perusahaan, agar CEO bisa menjalankan tugasnya dengan benar"). AD is the Articles of
 * Association (Anggaran Dasar), ART the House Rules (Anggaran Rumah Tangga): two fields, not
 * one, because Patria names them separately. The direction interview (D20) stores them as one
 * `bylaws` answer instead (see `firstDirectionBylawsText`): if Patria confirms AD/ART is one
 * item, the fix is small, join the two fields into one `bylaws` field here.
 */
export interface CeoFirstDirectionAnswers {
  vision: string;
  mission: string;
  coreValues: string;
  articlesOfAssociation: string;
  houseRules: string;
  budget: string;
  goals: string;
  kpi: string;
  okr: string;
}

/** The nine answer fields, in the order Patria lists them (T3). */
export const FIRST_DIRECTION_ANSWER_KEYS: readonly (keyof CeoFirstDirectionAnswers)[] = [
  "vision",
  "mission",
  "coreValues",
  "articlesOfAssociation",
  "houseRules",
  "budget",
  "goals",
  "kpi",
  "okr",
] as const;

/** One answer is at most the direction answer limit (D20): 10,000 characters. */
export const FIRST_DIRECTION_ANSWER_LIMIT = 10_000;

/**
 * The one `bylaws` answer the direction interview stores (D20) for the two AD/ART fields:
 * both texts, each under its own heading, so the CEO summary and the AD/ART document proposal
 * read them as one section. The headings are Indonesian legal terms, not interface text: they
 * are part of the stored answer, in the user's words.
 */
export function firstDirectionBylawsText(answers: CeoFirstDirectionAnswers): string {
  return `Anggaran Dasar (AD): ${answers.articlesOfAssociation}\n\nAnggaran Rumah Tangga (ART): ${answers.houseRules}`;
}

export interface CompanyRow {
  id: string;
  serverId: string;
  name: string;
  description: string | null;
  prefix: string;
  status: CompanyStatus;
  pauseReason: string | null;
  pausedAt: string | null;
  budgetMonthlyCents: number;
  spentMonthlyCents: number;
  requireBoardApprovalForNewAgents: boolean;
  createdAt: string;
  updatedAt: string;
  /**
   * The CEO contract (migration 68, B1 reads it, B3 writes it): the agent contracted as CEO, the
   * provider and model applied to that CEO, and who contracted them and when. All null while the
   * company has no contract. Optional so a host from before migration 68, whose row carries none
   * of these, still decodes: the setup reads as not complete.
   */
  ceoAgentId?: string | null;
  ceoProvider?: string | null;
  ceoModel?: string | null;
  ceoContractedAt?: string | null;
  ceoContractedBy?: string | null;
  /**
   * The CEO first-direction answer (migration 69, B6 writes it, the CEO chat reads it): what
   * the user chose on the first-direction card, and when. Null while the user has not answered
   * and has not dismissed the card. Optional so a host from before migration 69, whose row
   * carries neither of these, still decodes: the card reads as not answered yet.
   */
  ceoFirstDirection?: CeoFirstDirection | null;
  ceoFirstDirectionAt?: string | null;
}

export interface CompanyMemberRow {
  principalType: CompanyPrincipalType;
  principalId: string;
  orgRole: CompanyOrgRole | null;
  /** The human role that owns the member's grant preset, or null when none was ever granted. */
  humanRole: CompanyHumanRole | null;
  divisionId: string | null;
  teamId: string | null;
  jobTitle: string | null;
  jobLevel: string | null;
  /** The division-head job description (D24): free text or null when the member has none. */
  jobdesk: string | null;
  reportsToMemberId: string | null;
  status: CompanyMemberStatus;
  createdAt: string;
  updatedAt: string;
}

export interface CompanyDivisionRow {
  id: string;
  name: string;
  description: string | null;
  status: CompanyDivisionStatus;
  /**
   * The model linked to this division (T4, migration 75): its provider and model, or
   * null when no model is linked yet. Optional on the wire: a host from before
   * migration 75 has no columns for it. One model may serve several divisions.
   */
  modelProvider?: string | null;
  modelModel?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CompanyTeamRow {
  id: string;
  divisionId: string | null;
  name: string;
  description: string | null;
  status: CompanyDivisionStatus;
  createdAt: string;
  updatedAt: string;
}

export interface CompanyInviteRow {
  id: string;
  allowedJoinTypes: "human" | "agent" | "both";
  humanRole: CompanyHumanRole | null;
  divisionId: string | null;
  teamId: string | null;
  invitedEmail: string | null;
  deliveryStatus: "manual" | "sent" | "failed";
  expiresAt: string;
  revokedAt: string | null;
  acceptedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

/** An invite as created: the only response that ever carries the raw token. */
export interface CompanyInviteCreated {
  invite: CompanyInviteRow;
  token: string;
}

export interface CompanyJoinRequestRow {
  id: string;
  inviteId: string;
  requestType: "human" | "agent";
  status: "pending_approval" | "approved" | "rejected";
  requestEmail: string | null;
  agentName: string | null;
  adapterType: string | null;
  capabilities: string | null;
  createdAgentId: string | null;
  approvedAt: string | null;
  rejectedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CompanyGrant {
  permissionKey: CompanyPermissionKey;
  scope: string | null;
}

export interface CompanyHumanOrgNode {
  memberId: string;
  name: string;
  orgRole: CompanyOrgRole | null;
  jobTitle: string | null;
  status: CompanyMemberStatus;
  reportsToMemberId: string | null;
  divisionId: string | null;
  teamId: string | null;
  unplaced: boolean;
}

export interface CompanyAgentOrgNode {
  agentId: string;
  name: string;
  status: "active" | "idle" | "terminated";
  reportsToAgentId: string | null;
  divisionId: string | null;
  teamId: string | null;
  unplaced: boolean;
  /**
   * The contracted CEO mark (B3, company-contract-v1): true on the agent the contract names,
   * with the contracted model. Absent on a host from before the contract route, and on every
   * agent that is not the contracted CEO.
   */
  isContractedCeo?: boolean;
  contractModel?: string | null;
}

export interface CompanyOrg {
  humans: CompanyHumanOrgNode[];
  agents: CompanyAgentOrgNode[];
}

export interface CompanyDeleteResult {
  outcome: "archived" | "deleted";
  companyId: string;
}

/** What an approved agent claims once, with its claim secret: the agent it became. */
export interface CompanyClaimResult {
  agentId: string;
  consumedAt: string;
}

export interface CompanyMemberList {
  members: CompanyMemberRow[];
  total: number;
}

export interface CompanyDivisionList {
  divisions: CompanyDivisionRow[];
  total: number;
}

export interface CompanyTeamList {
  teams: CompanyTeamRow[];
  total: number;
}

export interface CompanyInviteList {
  invites: CompanyInviteRow[];
  total: number;
}

export interface CompanyJoinRequestList {
  requests: CompanyJoinRequestRow[];
  total: number;
}

export interface CompanyGrantList {
  grants: CompanyGrant[];
}

/** What `acceptInvite` returns: the join request, and the claim secret for an agent request. */
export interface CompanyInviteAccepted {
  request: CompanyJoinRequestRow;
  claimSecret: string | null;
}

export interface UpdateCompanyInput {
  name?: string;
  description?: string | null;
  prefix?: string;
  status?: CompanyStatus;
  pauseReason?: string | null;
  budgetMonthlyCents?: number;
  requireBoardApprovalForNewAgents?: boolean;
}

export interface UpdateCompanyMemberInput extends CompanyPrincipalRef {
  orgRole?: CompanyOrgRole | null;
  /** The human role to store; a stored role resynchronises the grants to its preset. */
  humanRole?: CompanyHumanRole | null;
  divisionId?: string | null;
  teamId?: string | null;
  jobTitle?: string | null;
  jobLevel?: string | null;
  /** The division-head job description (D24): free text or null to clear it. */
  jobdesk?: string | null;
  reportsToMemberId?: string | null;
  status?: CompanyMemberStatus;
}

export interface ArchiveCompanyMemberInput extends CompanyPrincipalRef {
  transferLeadershipTo?: CompanyPrincipalRef | null;
}

/** Contract an agent as the CEO (B3): the agent, and the provider and model applied to it. */
export interface ContractCeoInput {
  ceoAgentId: string;
  provider: AgentProviderId;
  model: AgentModelId;
}

/**
 * Records the answer to the CEO first-direction question (B6, D17). `answers` carries the nine
 * answers of the first-direction interview (T3): they land in the direction interview (D20) on
 * the same call. The field is optional, so a caller that only records the choice sends the
 * shape every released build speaks. A joined server cannot take it yet: the frozen
 * `company-contract-v1` codec accepts only `direction` for this route, so the card sends
 * answers on the local host only (see `CeoFirstDirectionCard`).
 */
export interface SetCeoFirstDirectionInput {
  direction: CeoFirstDirection;
  answers?: CeoFirstDirectionAnswers | null;
}

export interface CreateCompanyInviteInput {
  allowedJoinTypes: "human" | "agent" | "both";
  humanRole?: CompanyHumanRole | null;
  divisionId?: string | null;
  teamId?: string | null;
  invitedEmail?: string | null;
}

export interface RevokeCompanyInviteInput {
  inviteId: string;
}

/** Marks an invite sent after its mailto link was opened (G-U2-1). */
export interface MarkCompanyInviteSentInput {
  inviteId: string;
}

export interface CompanyJoinRequestInput {
  requestId: string;
}

export interface CompanyGrantsInput extends CompanyPrincipalRef {}

export interface SetCompanyGrantsInput extends CompanyPrincipalRef {
  grants: CompanyGrant[];
}

export interface CreateCompanyDivisionInput {
  name: string;
  description?: string | null;
  /** The provider of the model to link to this division (§26), or null to leave it unlinked. */
  modelProvider?: string | null;
  /** The model to link to this division (§26), or null to leave it unlinked. */
  modelModel?: string | null;
}

export interface ReadCompanyDivisionInput {
  divisionId: string;
}

export interface UpdateCompanyDivisionInput extends ReadCompanyDivisionInput {
  name?: string;
  description?: string | null;
  status?: CompanyDivisionStatus;
  /** The provider of the model to link to this division (T4), or null to unlink it. */
  modelProvider?: string | null;
  /** The model to link to this division (T4), or null to unlink it. */
  modelModel?: string | null;
}

export interface DeleteCompanyDivisionInput extends ReadCompanyDivisionInput {}

export interface DivisionMembersInput extends ReadCompanyDivisionInput {}

export interface AssignDivisionMemberInput extends ReadCompanyDivisionInput, CompanyPrincipalRef {}

export interface CreateCompanyTeamInput {
  name: string;
  description?: string | null;
  divisionId?: string | null;
}

export interface ReadCompanyTeamInput {
  teamId: string;
}

export interface UpdateCompanyTeamInput extends ReadCompanyTeamInput {
  name?: string;
  description?: string | null;
  status?: CompanyDivisionStatus;
  divisionId?: string | null;
}

export interface DeleteCompanyTeamInput extends ReadCompanyTeamInput {}

export interface TeamMembersInput extends ReadCompanyTeamInput {}

export interface AssignTeamMemberInput extends ReadCompanyTeamInput, CompanyPrincipalRef {}

/** Accept an organisation invite. A human is approved at once; an agent waits in the queue. */
export interface AcceptCompanyInviteInput {
  token: string;
  requestIp: string;
  requestingPrincipalId?: string | null;
  requestEmail?: string | null;
  agentName?: string | null;
  adapterType?: string | null;
  capabilities?: string | null;
}

export interface ClaimCompanyJoinRequestInput {
  claimSecret: string;
}

function isTimestamp(value: unknown): value is string {
  return isBoundedString(value, 64) && value.length > 0;
}

function isPrincipalType(value: unknown): value is CompanyPrincipalType {
  return isOneOf(["user", "agent"], value);
}

function isPrincipalRef(value: unknown): value is CompanyPrincipalRef {
  return isDynamicRecord(value) && isPrincipalType(value.principalType) && isIdentifier(value.principalId);
}

function isNullablePrincipalRef(value: unknown): value is CompanyPrincipalRef | null {
  return value === null || isPrincipalRef(value);
}

function isOrgRole(value: unknown): value is CompanyOrgRole | null {
  return value === null || isOneOf(COMPANY_ORG_ROLES, value);
}

function isMemberStatus(value: unknown): value is CompanyMemberStatus {
  return isOneOf(["active", "suspended", "archived"], value);
}

export function isCompanyRow(value: unknown): value is CompanyRow {
  return (
    isDynamicRecord(value) &&
    isIdentifier(value.id) &&
    isIdentifier(value.serverId) &&
    isBoundedString(value.name, 100) &&
    isNullableBoundedString(value.description, 2_000) &&
    isBoundedString(value.prefix, 64) &&
    isOneOf(["active", "paused", "archived"], value.status) &&
    isNullableBoundedString(value.pauseReason, 500) &&
    (value.pausedAt === null || isTimestamp(value.pausedAt)) &&
    isNumber(value.budgetMonthlyCents) &&
    isNumber(value.spentMonthlyCents) &&
    isBoolean(value.requireBoardApprovalForNewAgents) &&
    isTimestamp(value.createdAt) &&
    isTimestamp(value.updatedAt) &&
    // The contract columns are absent on a host from before migration 68, so each one accepts
    // null and undefined. A value that is present must still be shaped: an agent id, a provider
    // id, a model id, a timestamp, and the principal id of the user who contracted.
    (value.ceoAgentId === null || value.ceoAgentId === undefined || isIdentifier(value.ceoAgentId)) &&
    (value.ceoProvider === null || value.ceoProvider === undefined || isBoundedString(value.ceoProvider, 64)) &&
    (value.ceoModel === null || value.ceoModel === undefined || isBoundedString(value.ceoModel, 128)) &&
    (value.ceoContractedAt === null || value.ceoContractedAt === undefined || isTimestamp(value.ceoContractedAt)) &&
    (value.ceoContractedBy === null || value.ceoContractedBy === undefined || isIdentifier(value.ceoContractedBy)) &&
    // The first-direction columns are absent on a host from before migration 69, so each one
    // accepts null and undefined. A value that is present must still be shaped: one of the
    // three answers, and a timestamp.
    (value.ceoFirstDirection === null ||
      value.ceoFirstDirection === undefined ||
      isOneOf(["interview", "task", "dismissed"], value.ceoFirstDirection)) &&
    (value.ceoFirstDirectionAt === null ||
      value.ceoFirstDirectionAt === undefined ||
      isTimestamp(value.ceoFirstDirectionAt))
  );
}

// A member row without `humanRole` has no role. The division-v1 and team-v1 wire codecs
// carry no `humanRole`, so a member row in a division list or a team list has no role.
// The org() path uses the company-v1 codec, which carries `humanRole`, so a role there
// stays in the row.
export function isCompanyMemberRow(value: unknown): value is CompanyMemberRow {
  return (
    isDynamicRecord(value) &&
    isPrincipalType(value.principalType) &&
    isIdentifier(value.principalId) &&
    isOrgRole(value.orgRole) &&
    (value.humanRole === null || value.humanRole === undefined || isOneOf(COMPANY_HUMAN_ROLES, value.humanRole)) &&
    (value.divisionId === null || isIdentifier(value.divisionId)) &&
    (value.teamId === null || isIdentifier(value.teamId)) &&
    isNullableBoundedString(value.jobTitle, 100) &&
    isNullableBoundedString(value.jobLevel, 100) &&
    isNullableBoundedString(value.jobdesk, 5_000) &&
    (value.reportsToMemberId === null || isIdentifier(value.reportsToMemberId)) &&
    isMemberStatus(value.status) &&
    isTimestamp(value.createdAt) &&
    isTimestamp(value.updatedAt)
  );
}

export function isCompanyMemberList(value: unknown): value is CompanyMemberList {
  return (
    isDynamicRecord(value) &&
    Array.isArray(value.members) &&
    value.members.every(isCompanyMemberRow) &&
    isNumber(value.total)
  );
}

export function isCompanyDivisionRow(value: unknown): value is CompanyDivisionRow {
  return (
    isDynamicRecord(value) &&
    isIdentifier(value.id) &&
    isBoundedString(value.name, 100) &&
    isNullableBoundedString(value.description, 2_000) &&
    isOneOf(["active", "archived"], value.status) &&
    (value.modelProvider === undefined || isNullableBoundedString(value.modelProvider, 64)) &&
    (value.modelModel === undefined || isNullableBoundedString(value.modelModel, 128)) &&
    isTimestamp(value.createdAt) &&
    isTimestamp(value.updatedAt)
  );
}

export function isCompanyDivisionList(value: unknown): value is CompanyDivisionList {
  return (
    isDynamicRecord(value) &&
    Array.isArray(value.divisions) &&
    value.divisions.every(isCompanyDivisionRow) &&
    isNumber(value.total)
  );
}

export function isCompanyTeamRow(value: unknown): value is CompanyTeamRow {
  return (
    isDynamicRecord(value) &&
    isIdentifier(value.id) &&
    (value.divisionId === null || isIdentifier(value.divisionId)) &&
    isBoundedString(value.name, 100) &&
    isNullableBoundedString(value.description, 2_000) &&
    isOneOf(["active", "archived"], value.status) &&
    isTimestamp(value.createdAt) &&
    isTimestamp(value.updatedAt)
  );
}

export function isCompanyTeamList(value: unknown): value is CompanyTeamList {
  return (
    isDynamicRecord(value) && Array.isArray(value.teams) && value.teams.every(isCompanyTeamRow) && isNumber(value.total)
  );
}

export function isCompanyInviteRow(value: unknown): value is CompanyInviteRow {
  return (
    isDynamicRecord(value) &&
    isIdentifier(value.id) &&
    isOneOf(["human", "agent", "both"], value.allowedJoinTypes) &&
    (value.humanRole === null || isOneOf(COMPANY_HUMAN_ROLES, value.humanRole)) &&
    (value.divisionId === null || isIdentifier(value.divisionId)) &&
    (value.teamId === null || isIdentifier(value.teamId)) &&
    isNullableBoundedString(value.invitedEmail, 254) &&
    isOneOf(["manual", "sent", "failed"], value.deliveryStatus) &&
    isTimestamp(value.expiresAt) &&
    (value.revokedAt === null || isTimestamp(value.revokedAt)) &&
    (value.acceptedAt === null || isTimestamp(value.acceptedAt)) &&
    isTimestamp(value.createdAt) &&
    isTimestamp(value.updatedAt)
  );
}

export function isCompanyInviteList(value: unknown): value is CompanyInviteList {
  return (
    isDynamicRecord(value) &&
    Array.isArray(value.invites) &&
    value.invites.every(isCompanyInviteRow) &&
    isNumber(value.total)
  );
}

export function isCompanyInviteCreated(value: unknown): value is CompanyInviteCreated {
  return isDynamicRecord(value) && isCompanyInviteRow(value.invite) && isBoundedString(value.token, 256);
}

export function isCompanyJoinRequestRow(value: unknown): value is CompanyJoinRequestRow {
  return (
    isDynamicRecord(value) &&
    isIdentifier(value.id) &&
    isIdentifier(value.inviteId) &&
    isOneOf(["human", "agent"], value.requestType) &&
    isOneOf(["pending_approval", "approved", "rejected"], value.status) &&
    isNullableBoundedString(value.requestEmail, 254) &&
    (value.agentName === null || isBoundedString(value.agentName, 100)) &&
    isNullableBoundedString(value.adapterType, 100) &&
    isNullableBoundedString(value.capabilities, 4_096) &&
    (value.createdAgentId === null || isIdentifier(value.createdAgentId)) &&
    (value.approvedAt === null || isTimestamp(value.approvedAt)) &&
    (value.rejectedAt === null || isTimestamp(value.rejectedAt)) &&
    isTimestamp(value.createdAt) &&
    isTimestamp(value.updatedAt)
  );
}

export function isCompanyInviteAccepted(value: unknown): value is CompanyInviteAccepted {
  return (
    isDynamicRecord(value) &&
    isCompanyJoinRequestRow(value.request) &&
    (value.claimSecret === null || isBoundedString(value.claimSecret, 256))
  );
}

export function isCompanyJoinRequestList(value: unknown): value is CompanyJoinRequestList {
  return (
    isDynamicRecord(value) &&
    Array.isArray(value.requests) &&
    value.requests.every(isCompanyJoinRequestRow) &&
    isNumber(value.total)
  );
}

function isCompanyGrant(value: unknown): value is CompanyGrant {
  return (
    isDynamicRecord(value) &&
    isOneOf(COMPANY_PERMISSION_KEYS, value.permissionKey) &&
    isNullableBoundedString(value.scope, 4_096)
  );
}

export function isCompanyGrantList(value: unknown): value is CompanyGrantList {
  return isDynamicRecord(value) && Array.isArray(value.grants) && value.grants.every(isCompanyGrant);
}

export function isCompanyOrg(value: unknown): value is CompanyOrg {
  if (!isDynamicRecord(value) || !Array.isArray(value.humans) || !Array.isArray(value.agents)) return false;
  return (
    value.humans.every(
      (node: unknown) =>
        isDynamicRecord(node) &&
        isIdentifier(node.memberId) &&
        isBoundedString(node.name, 100) &&
        isOrgRole(node.orgRole) &&
        isNullableBoundedString(node.jobTitle, 100) &&
        isMemberStatus(node.status) &&
        (node.reportsToMemberId === null || isIdentifier(node.reportsToMemberId)) &&
        (node.divisionId === null || isIdentifier(node.divisionId)) &&
        (node.teamId === null || isIdentifier(node.teamId)) &&
        isBoolean(node.unplaced),
    ) &&
    value.agents.every(
      (node: unknown) =>
        isDynamicRecord(node) &&
        isIdentifier(node.agentId) &&
        isBoundedString(node.name, 100) &&
        isOneOf(["active", "idle", "terminated"], node.status) &&
        (node.reportsToAgentId === null || isIdentifier(node.reportsToAgentId)) &&
        (node.divisionId === null || isIdentifier(node.divisionId)) &&
        (node.teamId === null || isIdentifier(node.teamId)) &&
        isBoolean(node.unplaced) &&
        // The contract mark is absent on a host from before the contract route.
        (node.isContractedCeo === undefined || typeof node.isContractedCeo === "boolean") &&
        (node.contractModel === undefined || node.contractModel === null || isBoundedString(node.contractModel, 128)),
    )
  );
}

export function isCompanyDeleteResult(value: unknown): value is CompanyDeleteResult {
  return isDynamicRecord(value) && isOneOf(["archived", "deleted"], value.outcome) && isIdentifier(value.companyId);
}

export function isCompanyClaimResult(value: unknown): value is CompanyClaimResult {
  return isDynamicRecord(value) && isIdentifier(value.agentId) && isTimestamp(value.consumedAt);
}

function invalid(message: string): Error {
  return new Error(message);
}

function optionalString(value: DynamicRecord, field: string, maximum: number): string | null | undefined {
  const item = value[field];
  if (item === undefined) return undefined;
  if (item === null || isBoundedString(item, maximum)) return item;
  throw invalid(`Invalid company ${field}.`);
}

function optionalIdentifier(value: DynamicRecord, field: string): string | null | undefined {
  const item = value[field];
  if (item === undefined) return undefined;
  if (item === null || isIdentifier(item)) return item;
  throw invalid(`Invalid company ${field}.`);
}

function requiredIdentifier(value: DynamicRecord, field: string): string {
  const item = value[field];
  if (!isIdentifier(item)) throw invalid(`Invalid company ${field}.`);
  return item;
}

function principalRef(value: unknown): CompanyPrincipalRef {
  if (!isPrincipalRef(value)) throw invalid("Invalid company principal.");
  return { principalType: value.principalType, principalId: value.principalId };
}

export function parseUpdateCompanyInput(value: unknown): UpdateCompanyInput {
  if (!isDynamicRecord(value)) throw invalid("Invalid company update.");
  const input: UpdateCompanyInput = {};
  if (value.name !== undefined) {
    if (!isBoundedString(value.name, 100) || value.name.length === 0) throw invalid("Invalid company name.");
    input.name = value.name;
  }
  const description = optionalString(value, "description", 2_000);
  if (description !== undefined) input.description = description;
  if (value.prefix !== undefined) {
    if (!isBoundedString(value.prefix, 64) || value.prefix.length === 0) throw invalid("Invalid company prefix.");
    input.prefix = value.prefix;
  }
  if (value.status !== undefined) {
    if (!isOneOf(["active", "paused", "archived"], value.status)) throw invalid("Invalid company status.");
    input.status = value.status;
  }
  const pauseReason = optionalString(value, "pauseReason", 500);
  if (pauseReason !== undefined) input.pauseReason = pauseReason;
  if (value.budgetMonthlyCents !== undefined) {
    if (!isNumber(value.budgetMonthlyCents) || !Number.isSafeInteger(value.budgetMonthlyCents))
      throw invalid("Invalid company budget.");
    input.budgetMonthlyCents = value.budgetMonthlyCents;
  }
  if (value.requireBoardApprovalForNewAgents !== undefined) {
    if (!isBoolean(value.requireBoardApprovalForNewAgents)) throw invalid("Invalid company hiring toggle.");
    input.requireBoardApprovalForNewAgents = value.requireBoardApprovalForNewAgents;
  }
  return input;
}

export function parseUpdateCompanyMemberInput(value: unknown): UpdateCompanyMemberInput {
  if (!isDynamicRecord(value)) throw invalid("Invalid company member update.");
  const input: UpdateCompanyMemberInput = principalRef(value);
  if (value.orgRole !== undefined) {
    if (!isOrgRole(value.orgRole)) throw invalid("Invalid company org role.");
    input.orgRole = value.orgRole;
  }
  if (value.humanRole !== undefined) {
    if (value.humanRole !== null && !isOneOf(COMPANY_HUMAN_ROLES, value.humanRole))
      throw invalid("Invalid company member role.");
    input.humanRole = value.humanRole;
  }
  const divisionId = optionalIdentifier(value, "divisionId");
  if (divisionId !== undefined) input.divisionId = divisionId;
  const teamId = optionalIdentifier(value, "teamId");
  if (teamId !== undefined) input.teamId = teamId;
  const jobTitle = optionalString(value, "jobTitle", 100);
  if (jobTitle !== undefined) input.jobTitle = jobTitle;
  const jobLevel = optionalString(value, "jobLevel", 100);
  if (jobLevel !== undefined) input.jobLevel = jobLevel;
  const jobdesk = optionalString(value, "jobdesk", 5_000);
  if (jobdesk !== undefined) input.jobdesk = jobdesk;
  const reportsToMemberId = optionalIdentifier(value, "reportsToMemberId");
  if (reportsToMemberId !== undefined) input.reportsToMemberId = reportsToMemberId;
  if (value.status !== undefined) {
    if (!isMemberStatus(value.status)) throw invalid("Invalid company member status.");
    input.status = value.status;
  }
  return input;
}

export function parseArchiveCompanyMemberInput(value: unknown): ArchiveCompanyMemberInput {
  if (!isDynamicRecord(value)) throw invalid("Invalid company member archive.");
  const input: ArchiveCompanyMemberInput = principalRef(value);
  if (value.transferLeadershipTo !== undefined) {
    if (!isNullablePrincipalRef(value.transferLeadershipTo)) throw invalid("Invalid company leadership transfer.");
    input.transferLeadershipTo = value.transferLeadershipTo;
  }
  return input;
}

export function parseCreateCompanyInviteInput(value: unknown): CreateCompanyInviteInput {
  if (!isDynamicRecord(value) || !isOneOf(["human", "agent", "both"], value.allowedJoinTypes))
    throw invalid("Invalid company invite.");
  const input: CreateCompanyInviteInput = { allowedJoinTypes: value.allowedJoinTypes };
  if (value.humanRole !== undefined) {
    if (value.humanRole !== null && !isOneOf(COMPANY_HUMAN_ROLES, value.humanRole))
      throw invalid("Invalid company invite role.");
    input.humanRole = value.humanRole;
  }
  const divisionId = optionalIdentifier(value, "divisionId");
  if (divisionId !== undefined) input.divisionId = divisionId;
  const teamId = optionalIdentifier(value, "teamId");
  if (teamId !== undefined) input.teamId = teamId;
  const invitedEmail = optionalString(value, "invitedEmail", 254);
  if (invitedEmail !== undefined) input.invitedEmail = invitedEmail;
  return input;
}

export function parseRevokeCompanyInviteInput(value: unknown): RevokeCompanyInviteInput {
  if (!isDynamicRecord(value)) throw invalid("Invalid company invite revoke.");
  return { inviteId: requiredIdentifier(value, "inviteId") };
}

export function parseMarkCompanyInviteSentInput(value: unknown): MarkCompanyInviteSentInput {
  if (!isDynamicRecord(value)) throw invalid("Invalid company invite mark sent.");
  return { inviteId: requiredIdentifier(value, "inviteId") };
}

export function parseCompanyJoinRequestInput(value: unknown): CompanyJoinRequestInput {
  if (!isDynamicRecord(value)) throw invalid("Invalid company join request.");
  return { requestId: requiredIdentifier(value, "requestId") };
}

export function parseCompanyGrantsInput(value: unknown): CompanyGrantsInput {
  if (!isDynamicRecord(value)) throw invalid("Invalid company grants read.");
  return principalRef(value);
}

export function parseSetCompanyGrantsInput(value: unknown): SetCompanyGrantsInput {
  if (!isDynamicRecord(value)) throw invalid("Invalid company grants set.");
  const input: SetCompanyGrantsInput = { ...principalRef(value), grants: [] };
  if (!Array.isArray(value.grants) || !value.grants.every(isCompanyGrant)) throw invalid("Invalid company grants.");
  input.grants = value.grants;
  return input;
}

export function parseCreateCompanyDivisionInput(value: unknown): CreateCompanyDivisionInput {
  if (!isDynamicRecord(value)) throw invalid("Invalid company division.");
  if (!isBoundedString(value.name, 100) || value.name.length === 0) throw invalid("Invalid division name.");
  const input: CreateCompanyDivisionInput = { name: value.name };
  const description = optionalString(value, "description", 2_000);
  if (description !== undefined) input.description = description;
  // The linked model (§26): both halves travel together, as in the update parser — a
  // provider without a model, or a model without a provider, is not a link.
  const modelProvider = optionalString(value, "modelProvider", 64);
  const modelModel = optionalString(value, "modelModel", 128);
  if (modelProvider !== undefined || modelModel !== undefined) {
    const provider = modelProvider ?? null;
    const model = modelModel ?? null;
    if (provider === null && model === null) {
      input.modelProvider = null;
      input.modelModel = null;
    } else if (typeof provider === "string" && provider.length > 0 && typeof model === "string" && model.length > 0) {
      input.modelProvider = provider;
      input.modelModel = model;
    } else {
      throw invalid("Invalid division model.");
    }
  }
  return input;
}

export function parseReadCompanyDivisionInput(value: unknown): ReadCompanyDivisionInput {
  if (!isDynamicRecord(value)) throw invalid("Invalid company division read.");
  return { divisionId: requiredIdentifier(value, "divisionId") };
}

export function parseUpdateCompanyDivisionInput(value: unknown): UpdateCompanyDivisionInput {
  if (!isDynamicRecord(value)) throw invalid("Invalid company division update.");
  const input: UpdateCompanyDivisionInput = { divisionId: requiredIdentifier(value, "divisionId") };
  if (value.name !== undefined) {
    if (!isBoundedString(value.name, 100) || value.name.length === 0) throw invalid("Invalid division name.");
    input.name = value.name;
  }
  const description = optionalString(value, "description", 2_000);
  if (description !== undefined) input.description = description;
  if (value.status !== undefined) {
    if (!isOneOf(["active", "archived"], value.status)) throw invalid("Invalid division status.");
    input.status = value.status;
  }
  // The linked model (T4): both halves travel together — a provider without a model, or
  // a model without a provider, is not a link. Null on both halves unlinks the division.
  const modelProvider = optionalString(value, "modelProvider", 64);
  const modelModel = optionalString(value, "modelModel", 128);
  if (modelProvider !== undefined || modelModel !== undefined) {
    const provider = modelProvider ?? null;
    const model = modelModel ?? null;
    if (provider === null && model === null) {
      input.modelProvider = null;
      input.modelModel = null;
    } else if (typeof provider === "string" && provider.length > 0 && typeof model === "string" && model.length > 0) {
      input.modelProvider = provider;
      input.modelModel = model;
    } else {
      throw invalid("Invalid division model.");
    }
  }
  return input;
}

export function parseAssignDivisionMemberInput(value: unknown): AssignDivisionMemberInput {
  if (!isDynamicRecord(value)) throw invalid("Invalid division member assign.");
  return { divisionId: requiredIdentifier(value, "divisionId"), ...principalRef(value) };
}

export function parseCreateCompanyTeamInput(value: unknown): CreateCompanyTeamInput {
  if (!isDynamicRecord(value)) throw invalid("Invalid company team.");
  if (!isBoundedString(value.name, 100) || value.name.length === 0) throw invalid("Invalid team name.");
  const input: CreateCompanyTeamInput = { name: value.name };
  const description = optionalString(value, "description", 2_000);
  if (description !== undefined) input.description = description;
  const divisionId = optionalIdentifier(value, "divisionId");
  if (divisionId !== undefined) input.divisionId = divisionId;
  return input;
}

export function parseReadCompanyTeamInput(value: unknown): ReadCompanyTeamInput {
  if (!isDynamicRecord(value)) throw invalid("Invalid company team read.");
  return { teamId: requiredIdentifier(value, "teamId") };
}

export function parseUpdateCompanyTeamInput(value: unknown): UpdateCompanyTeamInput {
  if (!isDynamicRecord(value)) throw invalid("Invalid company team update.");
  const input: UpdateCompanyTeamInput = { teamId: requiredIdentifier(value, "teamId") };
  if (value.name !== undefined) {
    if (!isBoundedString(value.name, 100) || value.name.length === 0) throw invalid("Invalid team name.");
    input.name = value.name;
  }
  const description = optionalString(value, "description", 2_000);
  if (description !== undefined) input.description = description;
  if (value.status !== undefined) {
    if (!isOneOf(["active", "archived"], value.status)) throw invalid("Invalid team status.");
    input.status = value.status;
  }
  const divisionId = optionalIdentifier(value, "divisionId");
  if (divisionId !== undefined) input.divisionId = divisionId;
  return input;
}

export function parseAssignTeamMemberInput(value: unknown): AssignTeamMemberInput {
  if (!isDynamicRecord(value)) throw invalid("Invalid team member assign.");
  return { teamId: requiredIdentifier(value, "teamId"), ...principalRef(value) };
}

export function parseAcceptCompanyInviteInput(value: unknown): AcceptCompanyInviteInput {
  if (!isDynamicRecord(value)) throw invalid("Invalid company invite accept.");
  if (!isBoundedString(value.token, 256) || value.token.length === 0) throw invalid("Invalid company invite token.");
  if (!isBoundedString(value.requestIp, INPUT_LIMITS.identifier))
    throw invalid("Invalid company invite request address.");
  const input: AcceptCompanyInviteInput = { token: value.token, requestIp: value.requestIp };
  const requestingPrincipalId = optionalIdentifier(value, "requestingPrincipalId");
  if (requestingPrincipalId !== undefined) input.requestingPrincipalId = requestingPrincipalId;
  const requestEmail = optionalString(value, "requestEmail", 254);
  if (requestEmail !== undefined) input.requestEmail = requestEmail;
  const agentName = optionalString(value, "agentName", 100);
  if (agentName !== undefined) input.agentName = agentName;
  const adapterType = optionalString(value, "adapterType", 100);
  if (adapterType !== undefined) input.adapterType = adapterType;
  const capabilities = optionalString(value, "capabilities", 4_096);
  if (capabilities !== undefined) input.capabilities = capabilities;
  return input;
}

export function parseClaimCompanyJoinRequestInput(value: unknown): ClaimCompanyJoinRequestInput {
  if (!isDynamicRecord(value) || !isBoundedString(value.claimSecret, 256) || value.claimSecret.length === 0)
    throw invalid("Invalid company claim secret.");
  return { claimSecret: value.claimSecret };
}

export function parseDeleteCompanyInput(value: unknown): { mode: "archive" | "deep-clean" } {
  if (!isDynamicRecord(value) || !isOneOf(["archive", "deep-clean"], value.mode))
    throw invalid("Invalid company delete mode.");
  return { mode: value.mode };
}

export function parseContractCeoInput(value: unknown): ContractCeoInput {
  if (!isDynamicRecord(value)) throw invalid("Invalid company contract.");
  // The provider is a closed union, so only a provider this build knows passes; an unknown
  // provider fails closed here, as everywhere else a provider id is parsed. The model is an
  // opaque token, bounded to 128 so the IPC bound matches the wire codec (`string(128)`).
  if (!isAgentProvider(value.provider)) throw invalid("Invalid company contract provider.");
  if (!isAgentModel(value.model) || value.model.length > 128) throw invalid("Invalid company contract model.");
  return {
    ceoAgentId: requiredIdentifier(value, "ceoAgentId"),
    provider: value.provider,
    model: value.model,
  };
}

export function parseSetCeoFirstDirectionInput(value: unknown): SetCeoFirstDirectionInput {
  if (!isDynamicRecord(value) || !isOneOf(["interview", "task", "dismissed"], value.direction))
    throw invalid("Invalid company first direction.");
  if (value.answers === undefined || value.answers === null) return { direction: value.direction };
  if (!isDynamicRecord(value.answers)) throw invalid("Invalid company first direction answers.");
  const raw = value.answers;
  const readAnswer = (key: keyof CeoFirstDirectionAnswers): string => {
    const answer = raw[key];
    if (!isBoundedString(answer, FIRST_DIRECTION_ANSWER_LIMIT) || answer.trim().length === 0)
      throw invalid("Invalid company first direction answers.");
    return answer;
  };
  return {
    direction: value.direction,
    answers: {
      vision: readAnswer("vision"),
      mission: readAnswer("mission"),
      coreValues: readAnswer("coreValues"),
      articlesOfAssociation: readAnswer("articlesOfAssociation"),
      houseRules: readAnswer("houseRules"),
      budget: readAnswer("budget"),
      goals: readAnswer("goals"),
      kpi: readAnswer("kpi"),
      okr: readAnswer("okr"),
    },
  };
}

export function parseCompanyMemberRef(value: unknown): CompanyPrincipalRef {
  if (!isDynamicRecord(value)) throw invalid("Invalid company member.");
  return principalRef(value);
}

export function isCompanyInviteToken(value: unknown): value is string {
  return isString(value) && value.length > 0 && value.length <= 256;
}
