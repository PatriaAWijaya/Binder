import { isDynamicRecord, isOneOf, isString } from "./runtime-values";

/**
 * The organisation direction of a company (O2/O3, design Revisi 1 §6.2): the Q&A with the CEO,
 * the summary the CEO writes from it, the one analysis of that summary, and the proposals the
 * CEO makes one by one. The host stores every row; the CEO agent reads and writes them through
 * its tools (`direction_start`, `direction_status`, `direction_answer`, `direction_summary`,
 * `org_analysis`, `org_propose`), and the user decides each proposal on the org page.
 *
 * A direction has one version per interview round: a new round starts a new version, and the
 * answers belong to the version they were given in. A proposal has one version per revision: a
 * revision adds a row with a higher version that names the row it revises, never overwriting it.
 */

// --- Questions --------------------------------------------------------------------------------

/** The nine questions of the direction interview, in the order the CEO asks them (D20). */
export type OrgDirectionQuestionKey =
  | "build_what"
  | "vision"
  | "mission"
  | "core_values"
  | "bylaws"
  | "budget"
  | "goals"
  | "kpi"
  | "okr";

export const ORG_DIRECTION_QUESTION_KEYS: readonly OrgDirectionQuestionKey[] = [
  "build_what",
  "vision",
  "mission",
  "core_values",
  "bylaws",
  "budget",
  "goals",
  "kpi",
  "okr",
];

/**
 * The canonical wording of each question, as the host stores it in `direction_qa`. The CEO asks
 * in the user's language; the stored text is the canonical source, so the completeness list and
 * the resume point read the same question even when the wording in the chat differs.
 */
export const ORG_DIRECTION_QUESTIONS: Readonly<Record<OrgDirectionQuestionKey, string>> = {
  build_what: "What shall we build now?",
  vision: "What is the Vision of this company?",
  mission: "What is the Mission of this company?",
  core_values: "What are the Core Values of this company?",
  bylaws: "What are the Articles of Association and Bylaws (AD/ART) of this company?",
  budget: "What is the Budget (Biaya) of this company?",
  goals: "What are the Goals of this company?",
  kpi: "What are the KPIs of this company?",
  okr: "What are the OKRs of this company?",
};

function isQuestionKey(value: unknown): value is OrgDirectionQuestionKey {
  return isString(value) && isOneOf(ORG_DIRECTION_QUESTION_KEYS, value);
}

// --- Direction --------------------------------------------------------------------------------

export type OrgDirectionStatus = "draft" | "summary_review" | "sent";

export const ORG_DIRECTION_STATUSES: readonly OrgDirectionStatus[] = ["draft", "summary_review", "sent"];

/** One direction document: the eight sections plus the opening answer, and the CEO summary. */
export interface OrgDirectionRow {
  id: string;
  companyId: string;
  version: number;
  /** The answer to the first question, "what shall we build now": the opening of the document. */
  buildWhat: string | null;
  vision: string | null;
  mission: string | null;
  coreValues: string | null;
  bylaws: string | null;
  /** Free text (D27), like the other seven sections: never a structured budget. */
  budget: string | null;
  goals: string | null;
  kpi: string | null;
  okr: string | null;
  /** The whole summary the CEO wrote from the nine answers. */
  summaryBody: string | null;
  status: OrgDirectionStatus;
  createdBy: string | null;
  createdAt: string;
}

/** One answer of the interview: one row per question per direction version. */
export interface DirectionQaRow {
  id: string;
  companyId: string;
  directionVersion: number;
  questionKey: OrgDirectionQuestionKey;
  /** The canonical question text at the time it was asked. */
  questionText: string;
  answer: string | null;
  status: "pending" | "answered";
  answeredAt: string | null;
}

// --- Analysis ---------------------------------------------------------------------------------

/** One analysis of an approved direction: the coherent count the proposals come from. */
export interface OrgAnalysisRow {
  id: string;
  companyId: string;
  directionVersion: number;
  totalActivities: number;
  divisionCount: number;
  status: "draft" | "proposing" | "done";
  createdByAgentId: string;
  createdAt: string;
}

/** One division of an analysis, in the order its proposals are made (`proposal_order`). */
export interface OrgAnalysisDivisionRow {
  id: string;
  analysisId: string;
  proposalOrder: number;
  divisionName: string;
  description: string | null;
  activityCount: number;
  /** The titles of the division's activities, in order, as JSON text in the row. */
  activities: string[];
  headJobdesk: string | null;
  /** The division proposal row, once the CEO made it. */
  proposalId: string | null;
  /**
   * The skills the CEO recommends for this division (T4): Marketplace catalogue slugs,
   * in the order the CEO lists them. Empty when the CEO recommends none.
   */
  recommendedSkills: string[];
  /** The applications the CEO recommends for this division (T4), by name. */
  recommendedApps: string[];
  /** The plugins the CEO recommends for this division (T4), by name. */
  recommendedPlugins: string[];
  /**
   * The provider of the model the CEO recommends for this division (§26, migration 76),
   * or null when the analysis predates it or the CEO recommended none. It must differ
   * from the CEO model (D29).
   */
  recommendedProvider: string | null;
  /** The model the CEO recommends for this division (§26, migration 76), or null. */
  recommendedModel: string | null;
}

// --- Proposals --------------------------------------------------------------------------------

/** The kind of a proposal: one of the eight documents, a division, its head, a jobdesk, a task. */
export type OrgProposalKind =
  | "vision"
  | "mission"
  | "core_values"
  | "bylaws"
  | "budget"
  | "goals"
  | "kpi"
  | "okr"
  | "division"
  | "head"
  | "jobdesk"
  | "task";

export const ORG_PROPOSAL_KINDS: readonly OrgProposalKind[] = [
  "vision",
  "mission",
  "core_values",
  "bylaws",
  "budget",
  "goals",
  "kpi",
  "okr",
  "division",
  "head",
  "jobdesk",
  "task",
];

export type OrgProposalStatus = "pending" | "approved" | "changes_requested" | "rejected";

export const ORG_PROPOSAL_STATUSES: readonly OrgProposalStatus[] = [
  "pending",
  "approved",
  "changes_requested",
  "rejected",
];

/** One proposal the CEO made, waiting for the user's decision (D21: one proposal, one decision). */
export interface OrgProposalRow {
  id: string;
  companyId: string;
  kind: OrgProposalKind;
  title: string;
  /** The draft document, the division description, or the activity text. */
  body: string;
  /** The division or agent this proposal is about, once it exists; null for a new agent or a document. */
  targetId: string | null;
  /** The division or agent name, or the document name for a document proposal. */
  targetName: string | null;
  /** The provider of a new head agent, or of a new division (§26), or null when the target already exists. */
  targetProvider: string | null;
  /** The model of a new head agent, or of a new division (§26), or null when the target already exists. */
  targetModel: string | null;
  /** The jobdesk of a head proposal, or null for any other kind. */
  jobdesk: string | null;
  proposedByAgentId: string;
  proposedAt: string;
  status: OrgProposalStatus;
  decisionNote: string | null;
  decidedBy: string | null;
  decidedAt: string | null;
  /** The revision number of this proposal; a revision adds a row with a higher version. */
  version: number;
  /** The proposal this row revises, or null for the first version. */
  previousProposalId: string | null;
  analysisId: string | null;
  analysisDivisionId: string | null;
  /** The real BINDER task an approved activity became (D22), or null when none was made. */
  createdTaskId: string | null;
}

/** Everything the org page reads about the direction of one company, in one read. */
export interface OrgDirectionState {
  direction: OrgDirectionRow | null;
  questions: DirectionQaRow[];
  proposals: OrgProposalRow[];
  analysis: OrgAnalysisRow | null;
  analysisDivisions: OrgAnalysisDivisionRow[];
}

// --- Inputs -----------------------------------------------------------------------------------

export class OrgDirectionInputError extends Error {}

/** Starts (or resumes) the direction interview. No fields: the company is the server's. */
export type StartOrgDirectionInput = Record<string, never>;

export function parseStartOrgDirectionInput(value: unknown): StartOrgDirectionInput {
  if (!isDynamicRecord(value) || Object.keys(value).length > 0)
    throw new OrgDirectionInputError("Invalid start direction request.");
  return {};
}

export type OrgProposalDecision = "approved" | "changes_requested" | "rejected";

export const ORG_PROPOSAL_DECISIONS: readonly OrgProposalDecision[] = ["approved", "changes_requested", "rejected"];

/** The user's decision on one proposal (D21). `createTask` only matters for a `task` proposal (D22). */
export interface DecideOrgProposalInput {
  proposalId: string;
  decision: OrgProposalDecision;
  note?: string | null;
  /** An approved activity becomes a real BINDER task only when this is true (D22). */
  createTask?: boolean;
  /**
   * The provider of the model an approved division is born with (§26): the user's pick
   * on the approval card, or the proposal's own model when absent. Only a division
   * approval reads it; any other kind ignores it.
   */
  modelProvider?: string | null;
  /** The model an approved division is born with (§26). Only a division approval reads it. */
  modelModel?: string | null;
}

/**
 * The answer of `proposeNext`: whether a direction turn was queued. The caller reads the state
 * again to see which target the turn carries.
 */
export interface ProposeNextOrgDirectionResult {
  enqueued: boolean;
}

function text(value: unknown, name: string, limit: number): string {
  if (!isString(value) || value.length === 0 || value.length > limit)
    throw new OrgDirectionInputError(`Invalid direction ${name}.`);
  return value;
}

function optionalText(value: unknown, name: string, limit: number): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  return text(value, name, limit);
}

function optionalBoolean(value: unknown): boolean | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== "boolean") throw new OrgDirectionInputError("Invalid direction flag.");
  return value;
}

export function parseDecideOrgProposalInput(value: unknown): DecideOrgProposalInput {
  if (!isDynamicRecord(value)) throw new OrgDirectionInputError("Invalid proposal decision.");
  const input: DecideOrgProposalInput = {
    proposalId: text(value.proposalId, "proposal id", 256),
    decision: ((): OrgProposalDecision => {
      if (!isString(value.decision) || !isOneOf(ORG_PROPOSAL_DECISIONS, value.decision))
        throw new OrgDirectionInputError("Invalid proposal decision.");
      return value.decision;
    })(),
  };
  const note = optionalText(value.note, "decision note", 2000);
  if (note !== undefined) input.note = note;
  const createTask = optionalBoolean(value.createTask);
  if (createTask !== undefined) input.createTask = createTask;
  // The model an approved division is born with (§26): both halves travel together —
  // a provider without a model, or a model without a provider, is not a model. Null on
  // both halves means no pick, and the proposal's own model is used instead.
  const modelProvider = optionalText(value.modelProvider, "model provider", 64);
  const modelModel = optionalText(value.modelModel, "model", 128);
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
      throw new OrgDirectionInputError("Invalid proposal model.");
    }
  }
  return input;
}

// --- Row guards (the Team API decoders and the IPC handlers share them) -----------------------

export function isOrgDirectionRow(value: unknown): value is OrgDirectionRow {
  if (!isDynamicRecord(value)) return false;
  return (
    isString(value.id) &&
    isString(value.companyId) &&
    typeof value.version === "number" &&
    (value.buildWhat === null || isString(value.buildWhat)) &&
    (value.vision === null || isString(value.vision)) &&
    (value.mission === null || isString(value.mission)) &&
    (value.coreValues === null || isString(value.coreValues)) &&
    (value.bylaws === null || isString(value.bylaws)) &&
    (value.budget === null || isString(value.budget)) &&
    (value.goals === null || isString(value.goals)) &&
    (value.kpi === null || isString(value.kpi)) &&
    (value.okr === null || isString(value.okr)) &&
    (value.summaryBody === null || isString(value.summaryBody)) &&
    isString(value.status) &&
    isOneOf(ORG_DIRECTION_STATUSES, value.status) &&
    (value.createdBy === null || isString(value.createdBy)) &&
    isString(value.createdAt)
  );
}

export function isDirectionQaRow(value: unknown): value is DirectionQaRow {
  if (!isDynamicRecord(value)) return false;
  return (
    isString(value.id) &&
    isString(value.companyId) &&
    typeof value.directionVersion === "number" &&
    isQuestionKey(value.questionKey) &&
    isString(value.questionText) &&
    (value.answer === null || isString(value.answer)) &&
    (value.status === "pending" || value.status === "answered") &&
    (value.answeredAt === null || isString(value.answeredAt))
  );
}

export function isOrgAnalysisRow(value: unknown): value is OrgAnalysisRow {
  if (!isDynamicRecord(value)) return false;
  return (
    isString(value.id) &&
    isString(value.companyId) &&
    typeof value.directionVersion === "number" &&
    typeof value.totalActivities === "number" &&
    typeof value.divisionCount === "number" &&
    (value.status === "draft" || value.status === "proposing" || value.status === "done") &&
    isString(value.createdByAgentId) &&
    isString(value.createdAt)
  );
}

export function isOrgAnalysisDivisionRow(value: unknown): value is OrgAnalysisDivisionRow {
  if (!isDynamicRecord(value)) return false;
  // The recommendation lists are optional on the wire: a host from before migration 75
  // has no columns for them, and the store reads them as empty lists. The recommended
  // model is optional the same way: a host from before migration 76 has no columns for
  // it, and the store reads it as null.
  const stringList = (field: unknown): field is string[] | undefined =>
    field === undefined || (Array.isArray(field) && field.every((item) => isString(item)));
  const optionalModel = (field: unknown): field is string | null | undefined =>
    field === undefined || field === null || isString(field);
  return (
    isString(value.id) &&
    isString(value.analysisId) &&
    typeof value.proposalOrder === "number" &&
    isString(value.divisionName) &&
    (value.description === null || isString(value.description)) &&
    typeof value.activityCount === "number" &&
    Array.isArray(value.activities) &&
    value.activities.every((activity) => isString(activity)) &&
    (value.headJobdesk === null || isString(value.headJobdesk)) &&
    (value.proposalId === null || isString(value.proposalId)) &&
    stringList(value.recommendedSkills) &&
    stringList(value.recommendedApps) &&
    stringList(value.recommendedPlugins) &&
    optionalModel(value.recommendedProvider) &&
    optionalModel(value.recommendedModel)
  );
}

export function isOrgProposalRow(value: unknown): value is OrgProposalRow {
  if (!isDynamicRecord(value)) return false;
  return (
    isString(value.id) &&
    isString(value.companyId) &&
    isString(value.kind) &&
    isOneOf(ORG_PROPOSAL_KINDS, value.kind) &&
    isString(value.title) &&
    isString(value.body) &&
    (value.targetId === null || isString(value.targetId)) &&
    (value.targetName === null || isString(value.targetName)) &&
    (value.targetProvider === null || isString(value.targetProvider)) &&
    (value.targetModel === null || isString(value.targetModel)) &&
    (value.jobdesk === null || isString(value.jobdesk)) &&
    isString(value.proposedByAgentId) &&
    isString(value.proposedAt) &&
    isString(value.status) &&
    isOneOf(ORG_PROPOSAL_STATUSES, value.status) &&
    (value.decisionNote === null || isString(value.decisionNote)) &&
    (value.decidedBy === null || isString(value.decidedBy)) &&
    (value.decidedAt === null || isString(value.decidedAt)) &&
    typeof value.version === "number" &&
    (value.previousProposalId === null || isString(value.previousProposalId)) &&
    (value.analysisId === null || isString(value.analysisId)) &&
    (value.analysisDivisionId === null || isString(value.analysisDivisionId)) &&
    (value.createdTaskId === null || isString(value.createdTaskId))
  );
}

export function isOrgDirectionState(value: unknown): value is OrgDirectionState {
  if (!isDynamicRecord(value)) return false;
  return (
    (value.direction === null || isOrgDirectionRow(value.direction)) &&
    Array.isArray(value.questions) &&
    value.questions.every(isDirectionQaRow) &&
    Array.isArray(value.proposals) &&
    value.proposals.every(isOrgProposalRow) &&
    (value.analysis === null || isOrgAnalysisRow(value.analysis)) &&
    Array.isArray(value.analysisDivisions) &&
    value.analysisDivisions.every(isOrgAnalysisDivisionRow)
  );
}

export function isProposeNextOrgDirectionResult(value: unknown): value is ProposeNextOrgDirectionResult {
  return isDynamicRecord(value) && typeof value.enqueued === "boolean";
}
