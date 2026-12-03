import { randomUUID } from "node:crypto";
import {
  type DirectionQaRow,
  ORG_DIRECTION_QUESTION_KEYS,
  ORG_DIRECTION_STATUSES,
  ORG_PROPOSAL_KINDS,
  ORG_PROPOSAL_STATUSES,
  type OrgAnalysisDivisionRow,
  type OrgAnalysisRow,
  type OrgDirectionQuestionKey,
  type OrgDirectionRow,
  type OrgDirectionState,
  type OrgProposalKind,
  type OrgProposalRow,
  type OrgProposalStatus,
} from "@openbot/contracts/ipc";
import type { DynamicRecord } from "@openbot/contracts/runtime-values";
import { createOpenBotLogger, redactText } from "@openbot/logging";
import type { DatabaseCore } from "./database-core";
import { checkedColumn, databaseRow, databaseRows, optionalStringColumn, requiredStringColumn } from "./database-rows";

const logger = createOpenBotLogger("org-direction");

const ANSWER_LIMIT = 10_000;
const SECTION_LIMIT = 10_000;
const SUMMARY_LIMIT = 20_000;
const PROPOSAL_BODY_LIMIT = 20_000;
const PROPOSAL_TITLE_LIMIT = 200;
const JOBDESK_LIMIT = 5_000;

function directionRow(row: DynamicRecord): OrgDirectionRow {
  return {
    id: requiredStringColumn(row, "id"),
    companyId: requiredStringColumn(row, "company_id"),
    version: Number(row.version ?? 1),
    buildWhat: optionalStringColumn(row, "build_what"),
    vision: optionalStringColumn(row, "vision"),
    mission: optionalStringColumn(row, "mission"),
    coreValues: optionalStringColumn(row, "core_values"),
    bylaws: optionalStringColumn(row, "bylaws"),
    budget: optionalStringColumn(row, "budget"),
    goals: optionalStringColumn(row, "goals"),
    kpi: optionalStringColumn(row, "kpi"),
    okr: optionalStringColumn(row, "okr"),
    summaryBody: optionalStringColumn(row, "summary_body"),
    status: checkedColumn(row, "status", ORG_DIRECTION_STATUSES),
    createdBy: optionalStringColumn(row, "created_by"),
    createdAt: requiredStringColumn(row, "created_at"),
  };
}

function qaRow(row: DynamicRecord): DirectionQaRow {
  return {
    id: requiredStringColumn(row, "id"),
    companyId: requiredStringColumn(row, "company_id"),
    directionVersion: Number(row.direction_version ?? 1),
    questionKey: checkedColumn(row, "question_key", ORG_DIRECTION_QUESTION_KEYS),
    questionText: requiredStringColumn(row, "question_text"),
    answer: optionalStringColumn(row, "answer"),
    status: checkedColumn(row, "status", ["pending", "answered"]),
    answeredAt: optionalStringColumn(row, "answered_at"),
  };
}

function proposalRow(row: DynamicRecord): OrgProposalRow {
  return {
    id: requiredStringColumn(row, "id"),
    companyId: requiredStringColumn(row, "company_id"),
    kind: checkedColumn(row, "kind", ORG_PROPOSAL_KINDS),
    title: requiredStringColumn(row, "title"),
    body: requiredStringColumn(row, "body"),
    targetId: optionalStringColumn(row, "target_id"),
    targetName: optionalStringColumn(row, "target_name"),
    targetProvider: optionalStringColumn(row, "target_provider"),
    targetModel: optionalStringColumn(row, "target_model"),
    jobdesk: optionalStringColumn(row, "jobdesk"),
    proposedByAgentId: requiredStringColumn(row, "proposed_by_agent_id"),
    proposedAt: requiredStringColumn(row, "proposed_at"),
    status: checkedColumn(row, "status", ORG_PROPOSAL_STATUSES),
    decisionNote: optionalStringColumn(row, "decision_note"),
    decidedBy: optionalStringColumn(row, "decided_by"),
    decidedAt: optionalStringColumn(row, "decided_at"),
    version: Number(row.version ?? 1),
    previousProposalId: optionalStringColumn(row, "previous_proposal_id"),
    analysisId: optionalStringColumn(row, "analysis_id"),
    analysisDivisionId: optionalStringColumn(row, "analysis_division_id"),
    createdTaskId: optionalStringColumn(row, "created_task_id"),
  };
}

function analysisRow(row: DynamicRecord): OrgAnalysisRow {
  return {
    id: requiredStringColumn(row, "id"),
    companyId: requiredStringColumn(row, "company_id"),
    directionVersion: Number(row.direction_version ?? 1),
    totalActivities: Number(row.total_activities ?? 0),
    divisionCount: Number(row.division_count ?? 0),
    status: checkedColumn(row, "status", ["draft", "proposing", "done"]),
    createdByAgentId: requiredStringColumn(row, "created_by_agent_id"),
    createdAt: requiredStringColumn(row, "created_at"),
  };
}

function analysisDivisionRow(row: DynamicRecord): OrgAnalysisDivisionRow {
  let activities: string[] = [];
  try {
    const parsed = JSON.parse(optionalStringColumn(row, "activities") ?? "[]");
    if (Array.isArray(parsed)) activities = parsed.filter((item): item is string => typeof item === "string");
  } catch {
    activities = [];
  }
  // The CEO recommendations (T4, migration 75): JSON arrays in the row, or empty lists
  // when the column is NULL — an analysis from before migration 75 recommends nothing.
  const stringList = (column: string): string[] => {
    try {
      const parsed = JSON.parse(optionalStringColumn(row, column) ?? "[]");
      if (Array.isArray(parsed)) return parsed.filter((item): item is string => typeof item === "string");
    } catch {
      // A hand-edited row never breaks the read: it recommends nothing.
    }
    return [];
  };
  return {
    id: requiredStringColumn(row, "id"),
    analysisId: requiredStringColumn(row, "analysis_id"),
    proposalOrder: Number(row.proposal_order ?? 0),
    divisionName: requiredStringColumn(row, "division_name"),
    description: optionalStringColumn(row, "description"),
    activityCount: Number(row.activity_count ?? 0),
    activities,
    headJobdesk: optionalStringColumn(row, "head_jobdesk"),
    proposalId: optionalStringColumn(row, "proposal_id"),
    recommendedSkills: stringList("recommended_skills"),
    recommendedApps: stringList("recommended_apps"),
    recommendedPlugins: stringList("recommended_plugins"),
    // The model the CEO recommends for this division (§26, migration 76): NULL when
    // the analysis predates it or the CEO recommended none.
    recommendedProvider: optionalStringColumn(row, "recommended_provider"),
    recommendedModel: optionalStringColumn(row, "recommended_model"),
  };
}

/** The next thing the CEO must propose, in the order the analysis sets (O3 §3.4.3). */
export type OrgNextTarget =
  | { type: "none" }
  | { type: "interview"; directionVersion: number }
  | { type: "analyse"; directionVersion: number }
  | { type: "revise"; proposal: OrgProposalRow }
  | { type: "document"; kind: OrgProposalKind; section: string | null; analysisId: string }
  | { type: "division"; analysisId: string; division: OrgAnalysisDivisionRow }
  | { type: "head"; analysisId: string; division: OrgAnalysisDivisionRow }
  | { type: "task"; analysisId: string; division: OrgAnalysisDivisionRow; activity: string; activityIndex: number };

const DOCUMENT_KINDS: readonly OrgProposalKind[] = [
  "vision",
  "mission",
  "core_values",
  "bylaws",
  "budget",
  "goals",
  "kpi",
  "okr",
];

/** Owns the organisation direction tables (migration 74): the interview, the summary, the analysis and the proposals. */
export class OrgDirectionStore {
  readonly #core: DatabaseCore;
  constructor(core: DatabaseCore) {
    this.#core = core;
  }

  /** The contracted CEO of one company, or null when the company has none. */
  ceoContract(companyId: string): { agentId: string; provider: string | null; model: string | null } | null {
    const row = databaseRow(
      this.#core.connection
        .prepare("SELECT ceo_agent_id, ceo_provider, ceo_model FROM company WHERE id = ?")
        .get(companyId),
    );
    if (!row) return null;
    const agentId = optionalStringColumn(row, "ceo_agent_id");
    if (agentId === null) return null;
    return {
      agentId,
      provider: optionalStringColumn(row, "ceo_provider"),
      model: optionalStringColumn(row, "ceo_model"),
    };
  }

  /** The newest direction of one company, or null when the interview never started. */
  latestDirection(companyId: string): OrgDirectionRow | null {
    const row = databaseRow(
      this.#core.connection
        .prepare("SELECT * FROM company_direction WHERE company_id = ? ORDER BY version DESC LIMIT 1")
        .get(companyId),
    );
    return row ? directionRow(row) : null;
  }

  /** The answers of one direction version, in the order the CEO asks them. */
  questions(companyId: string, directionVersion: number): DirectionQaRow[] {
    return databaseRows(
      this.#core.connection
        .prepare("SELECT * FROM direction_qa WHERE company_id = ? AND direction_version = ?")
        .all(companyId, directionVersion),
    )
      .map(qaRow)
      .sort(
        (left, right) =>
          ORG_DIRECTION_QUESTION_KEYS.indexOf(left.questionKey) -
          ORG_DIRECTION_QUESTION_KEYS.indexOf(right.questionKey),
      );
  }

  /** Everything the org page reads about the direction of one company, in one read. */
  state(companyId: string): OrgDirectionState {
    const direction = this.latestDirection(companyId);
    const questions = direction ? this.questions(companyId, direction.version) : [];
    const proposals = databaseRows(
      this.#core.connection
        .prepare("SELECT * FROM org_proposal WHERE company_id = ? ORDER BY proposed_at ASC, id ASC")
        .all(companyId),
    ).map(proposalRow);
    const analysis = this.latestAnalysis(companyId);
    const analysisDivisions = analysis ? this.analysisDivisions(analysis.id) : [];
    return { direction, questions, proposals, analysis, analysisDivisions };
  }

  latestAnalysis(companyId: string): OrgAnalysisRow | null {
    const row = databaseRow(
      this.#core.connection
        .prepare("SELECT * FROM org_analysis WHERE company_id = ? ORDER BY created_at DESC, id DESC LIMIT 1")
        .get(companyId),
    );
    return row ? analysisRow(row) : null;
  }

  analysisDivisions(analysisId: string): OrgAnalysisDivisionRow[] {
    return databaseRows(
      this.#core.connection
        .prepare("SELECT * FROM org_analysis_division WHERE analysis_id = ? ORDER BY proposal_order ASC")
        .all(analysisId),
    ).map(analysisDivisionRow);
  }

  proposal(proposalId: string): OrgProposalRow | null {
    const row = databaseRow(this.#core.connection.prepare("SELECT * FROM org_proposal WHERE id = ?").get(proposalId));
    return row ? proposalRow(row) : null;
  }

  /**
   * Starts the interview, or resumes the one that is already running: a direction in `draft`
   * or `summary_review` keeps its version and its answers. A sent direction starts a new
   * version, so a second interview never overwrites the approved one.
   */
  startDirection(
    companyId: string,
    createdBy: string | null,
    questionTexts: ReadonlyMap<string, string>,
  ): OrgDirectionState {
    const now = new Date().toISOString();
    const existing = this.latestDirection(companyId);
    if (existing && existing.status !== "sent") return this.state(companyId);
    const version = (existing?.version ?? 0) + 1;
    const id = randomUUID();
    this.#core.connection
      .prepare(
        `INSERT INTO company_direction (id, company_id, version, status, created_by, created_at)
         VALUES (?, ?, ?, 'draft', ?, ?)`,
      )
      .run(id, companyId, version, createdBy, now);
    for (const key of ORG_DIRECTION_QUESTION_KEYS) {
      this.#core.connection
        .prepare(
          `INSERT INTO direction_qa (id, company_id, direction_version, question_key, question_text, status)
           VALUES (?, ?, ?, ?, ?, 'pending')`,
        )
        .run(randomUUID(), companyId, version, key, questionTexts.get(key) ?? key);
    }
    logger.info("Direction interview started.", { companyId, version });
    return this.state(companyId);
  }

  /**
   * Records the user's answer to one question of the running interview. Only the contracted
   * CEO records answers: any other agent gets nothing back. Returns the answered row and the
   * next unanswered question, or null when there is no running interview or the caller is not
   * the CEO. An answer to an already answered question overwrites it: the user corrected
   * themselves, and the latest answer is the one that counts.
   *
   * T4: when the eighth fundamental answer lands, the brief is complete (vonis T4 — the
   * eight Patria fundamentals, not `build_what`), so the direction sends itself at once
   * and `autoSent` tells the caller to start the analysis instead of a summary.
   */
  recordAnswer(
    companyId: string,
    agentId: string,
    questionKey: OrgDirectionQuestionKey,
    answer: string,
  ): { answered: DirectionQaRow; nextKey: OrgDirectionQuestionKey | null; autoSent: boolean } | null {
    const ceo = this.ceoContract(companyId);
    if (!ceo || ceo.agentId !== agentId) return null;
    const direction = this.latestDirection(companyId);
    if (direction?.status !== "draft") return null;
    const now = new Date().toISOString();
    const clean = redactText(answer).slice(0, ANSWER_LIMIT);
    const changed = this.#core.connection
      .prepare(
        `UPDATE direction_qa SET answer = ?, status = 'answered', answered_at = ?
         WHERE company_id = ? AND direction_version = ? AND question_key = ?`,
      )
      .run(clean, now, companyId, direction.version, questionKey);
    if (changed.changes === 0) return null;
    const rows = this.questions(companyId, direction.version);
    const answered = rows.find((row) => row.questionKey === questionKey);
    if (!answered) return null;
    const next = rows.find((row) => row.status === "pending") ?? null;
    const autoSent = this.autoSendIfComplete(companyId);
    return { answered, nextKey: next?.questionKey ?? null, autoSent };
  }

  /**
   * The eight fundamental questions of the brief (T4): every D20 key except the opening
   * `build_what`, which is not a fundamental — the T3 form never asks it, and the CEO
   * still asks it in the chat interview.
   */
  #fundamentalsComplete(rows: DirectionQaRow[]): boolean {
    return ORG_DIRECTION_QUESTION_KEYS.filter((key) => key !== "build_what").every(
      (key) => rows.find((row) => row.questionKey === key)?.status === "answered",
    );
  }

  /**
   * Sends a draft direction the moment its brief is complete (T4): all eight fundamentals
   * answered. The eight sections come from the user's own answers, word for word, and the
   * summary body joins them in Patria's order — no model writes it, so nothing is invented.
   * `build_what` stays as it is (NULL when the form answered the brief). A direction that
   * is not a draft, or whose brief is not complete, is left alone. Returns true when this
   * call sent it.
   */
  autoSendIfComplete(companyId: string): boolean {
    const direction = this.latestDirection(companyId);
    if (direction?.status !== "draft") return false;
    const rows = this.questions(companyId, direction.version);
    const answerOf = (key: OrgDirectionQuestionKey): string | null =>
      rows.find((row) => row.questionKey === key)?.answer ?? null;
    if (!this.#fundamentalsComplete(rows)) return false;
    const sections: [OrgDirectionQuestionKey, string][] = [
      ["vision", "Visi"],
      ["mission", "Misi"],
      ["core_values", "Core Values"],
      ["bylaws", "AD/ART"],
      ["budget", "Budget"],
      ["goals", "Goals"],
      ["kpi", "KPI"],
      ["okr", "OKR"],
    ];
    const summaryBody = sections.map(([key, heading]) => `${heading}\n${answerOf(key) ?? ""}`).join("\n\n");
    this.#core.connection
      .prepare(
        `UPDATE company_direction SET vision = ?, mission = ?, core_values = ?, bylaws = ?,
         budget = ?, goals = ?, kpi = ?, okr = ?, summary_body = ?, status = 'sent' WHERE id = ?`,
      )
      .run(
        answerOf("vision"),
        answerOf("mission"),
        answerOf("core_values"),
        answerOf("bylaws"),
        answerOf("budget"),
        answerOf("goals"),
        answerOf("kpi"),
        answerOf("okr"),
        redactText(summaryBody).slice(0, SUMMARY_LIMIT),
        direction.id,
      );
    logger.info("Direction auto-sent: the eight fundamentals are answered.", {
      companyId,
      version: direction.version,
    });
    return true;
  }

  /**
   * Records the user's own answers to the running interview, from the first-direction card
   * (T3): the owner answers in the chat, not through the CEO model, so no CEO agent check
   * applies here the way `recordAnswer` applies one to the model. The caller starts the
   * direction first, so a draft always runs; a direction past draft (a summary already waits
   * for review) refuses, so new answers cannot desync the summary. An answer to an already
   * answered question overwrites it, as `recordAnswer` does. Returns null when no draft runs.
   * T4: when the answers complete the eight fundamentals, the direction sends itself at
   * once (`autoSent`), so the caller starts the analysis instead of waiting for a summary.
   */
  recordUserAnswers(
    companyId: string,
    answers: ReadonlyMap<OrgDirectionQuestionKey, string>,
  ): { state: OrgDirectionState; autoSent: boolean } | null {
    const direction = this.latestDirection(companyId);
    if (direction?.status !== "draft") return null;
    const now = new Date().toISOString();
    for (const [questionKey, answer] of answers) {
      const clean = redactText(answer).slice(0, ANSWER_LIMIT);
      this.#core.connection
        .prepare(
          `UPDATE direction_qa SET answer = ?, status = 'answered', answered_at = ?
           WHERE company_id = ? AND direction_version = ? AND question_key = ?`,
        )
        .run(clean, now, companyId, direction.version, questionKey);
    }
    const autoSent = this.autoSendIfComplete(companyId);
    return { state: this.state(companyId), autoSent };
  }

  /**
   * Submits the CEO summary of the nine answers. The first submit moves the direction to
   * `summary_review`; a later submit revises it (the chat holds the earlier wording, so the
   * table keeps only the newest). The opening answer comes from the stored answer to the first
   * question, not from the tool call, so the document opens with what the user actually said.
   */
  submitSummary(
    companyId: string,
    agentId: string,
    sections: Readonly<Partial<Record<OrgDirectionQuestionKey, string>>>,
    summaryBody: string,
  ): OrgDirectionRow | null {
    const ceo = this.ceoContract(companyId);
    if (!ceo || ceo.agentId !== agentId) return null;
    const direction = this.latestDirection(companyId);
    if (!direction || (direction.status !== "draft" && direction.status !== "summary_review")) return null;
    const rows = this.questions(companyId, direction.version);
    if (rows.some((row) => row.status !== "answered")) return null;
    const buildWhat = rows.find((row) => row.questionKey === "build_what")?.answer ?? null;
    const clean = (value: string | undefined): string | null =>
      value === undefined ? null : redactText(value).slice(0, SECTION_LIMIT);
    this.#core.connection
      .prepare(
        `UPDATE company_direction SET build_what = ?, vision = ?, mission = ?, core_values = ?,
         bylaws = ?, budget = ?, goals = ?, kpi = ?, okr = ?, summary_body = ?, status = 'summary_review'
         WHERE id = ?`,
      )
      .run(
        buildWhat,
        clean(sections.vision),
        clean(sections.mission),
        clean(sections.core_values),
        clean(sections.bylaws),
        clean(sections.budget),
        clean(sections.goals),
        clean(sections.kpi),
        clean(sections.okr),
        redactText(summaryBody).slice(0, SUMMARY_LIMIT),
        direction.id,
      );
    logger.info("Direction summary submitted.", { companyId, version: direction.version });
    return this.latestDirection(companyId);
  }

  /** Approves the summary: the direction becomes `sent`, and the analysis may start. */
  approveDirection(companyId: string, directionId: string): OrgDirectionRow | null {
    const direction = this.latestDirection(companyId);
    if (!direction || direction.id !== directionId || direction.status !== "summary_review") return null;
    this.#core.connection.prepare("UPDATE company_direction SET status = 'sent' WHERE id = ?").run(directionId);
    return this.latestDirection(companyId);
  }

  /**
   * Records the CEO analysis of the sent direction. Only the contracted CEO analyses, and only
   * one analysis may be proposing at a time: a second call while one proposes returns the one
   * that already runs, so a repeated turn cannot fork the queue.
   */
  recordAnalysis(
    companyId: string,
    agentId: string,
    input: {
      directionVersion: number;
      totalActivities: number;
      divisions: readonly {
        divisionName: string;
        description: string | null;
        activities: readonly string[];
        headJobdesk: string | null;
        /** The Marketplace skill slugs the CEO recommends for this division (T4). */
        recommendedSkills?: readonly string[];
        /** The applications the CEO recommends for this division (T4), by name. */
        recommendedApps?: readonly string[];
        /** The plugins the CEO recommends for this division (T4), by name. */
        recommendedPlugins?: readonly string[];
        /**
         * The provider of the model the CEO recommends for this division (§26): it must
         * differ from the CEO model (D29), checked at proposal and decision time.
         */
        recommendedProvider?: string | null;
        /** The model the CEO recommends for this division (§26). */
        recommendedModel?: string | null;
      }[];
    },
  ): OrgAnalysisRow | null {
    const ceo = this.ceoContract(companyId);
    if (!ceo || ceo.agentId !== agentId) return null;
    const direction = this.latestDirection(companyId);
    if (direction?.status !== "sent" || direction?.version !== input.directionVersion) return null;
    const existing = this.latestAnalysis(companyId);
    if (existing && existing.status === "proposing" && existing.directionVersion === input.directionVersion)
      return existing;
    const now = new Date().toISOString();
    const id = randomUUID();
    this.#core.connection
      .prepare(
        `INSERT INTO org_analysis (id, company_id, direction_version, total_activities, division_count, status, created_by_agent_id, created_at)
         VALUES (?, ?, ?, ?, ?, 'proposing', ?, ?)`,
      )
      .run(id, companyId, input.directionVersion, input.totalActivities, input.divisions.length, agentId, now);
    // A recommendation list is at most twenty short names; anything longer is trimmed, never stored whole.
    const cleanList = (items: readonly string[] | undefined, limit: number): string =>
      JSON.stringify(
        (items ?? [])
          .slice(0, 20)
          .map((item) => redactText(item).slice(0, limit))
          .filter((item) => item.length > 0),
      );
    input.divisions.forEach((division, index) => {
      this.#core.connection
        .prepare(
          `INSERT INTO org_analysis_division (id, analysis_id, proposal_order, division_name, description, activity_count, activities, head_jobdesk, recommended_skills, recommended_apps, recommended_plugins, recommended_provider, recommended_model)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(
          randomUUID(),
          id,
          index + 1,
          redactText(division.divisionName).slice(0, PROPOSAL_TITLE_LIMIT),
          division.description === null ? null : redactText(division.description).slice(0, SECTION_LIMIT),
          division.activities.length,
          JSON.stringify(division.activities.map((activity) => redactText(activity).slice(0, PROPOSAL_TITLE_LIMIT))),
          division.headJobdesk === null ? null : redactText(division.headJobdesk).slice(0, JOBDESK_LIMIT),
          cleanList(division.recommendedSkills, 128),
          cleanList(division.recommendedApps, 200),
          cleanList(division.recommendedPlugins, 200),
          division.recommendedProvider === undefined || division.recommendedProvider === null
            ? null
            : redactText(division.recommendedProvider).slice(0, 64),
          division.recommendedModel === undefined || division.recommendedModel === null
            ? null
            : redactText(division.recommendedModel).slice(0, 128),
        );
    });
    logger.info("Organisation analysis recorded.", { companyId, analysisId: id });
    return this.latestAnalysis(companyId);
  }

  /**
   * Creates one proposal. The caller checks the D29 rule for a head proposal before this call:
   * this store only writes the row. A revision names the row it revises and takes the next
   * version number; the old row stays as it was.
   */
  createProposal(
    companyId: string,
    agentId: string,
    input: {
      kind: OrgProposalKind;
      title: string;
      body: string;
      targetId?: string | null;
      targetName?: string | null;
      targetProvider?: string | null;
      targetModel?: string | null;
      jobdesk?: string | null;
      analysisId?: string | null;
      analysisDivisionId?: string | null;
      previousProposalId?: string | null;
    },
  ): OrgProposalRow {
    const now = new Date().toISOString();
    const id = randomUUID();
    let version = 1;
    if (input.previousProposalId) {
      const previous = this.proposal(input.previousProposalId);
      if (previous) version = previous.version + 1;
    }
    this.#core.connection
      .prepare(
        `INSERT INTO org_proposal (id, company_id, kind, title, body, target_id, target_name, target_provider,
         target_model, jobdesk, proposed_by_agent_id, proposed_at, status, version, previous_proposal_id,
         analysis_id, analysis_division_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?, ?)`,
      )
      .run(
        id,
        companyId,
        input.kind,
        redactText(input.title).slice(0, PROPOSAL_TITLE_LIMIT),
        redactText(input.body).slice(0, PROPOSAL_BODY_LIMIT),
        input.targetId ?? null,
        input.targetName ?? null,
        input.targetProvider ?? null,
        input.targetModel ?? null,
        input.jobdesk === undefined || input.jobdesk === null
          ? null
          : redactText(input.jobdesk).slice(0, JOBDESK_LIMIT),
        agentId,
        now,
        version,
        input.previousProposalId ?? null,
        input.analysisId ?? null,
        input.analysisDivisionId ?? null,
      );
    const created = this.proposal(id);
    if (!created) throw new Error("The proposal was not stored.");
    return created;
  }

  /** Records the user's decision on one proposal. The effects of an approval are the caller's. */
  decideProposal(
    proposalId: string,
    input: { status: OrgProposalStatus; note: string | null; decidedBy: string | null },
  ): OrgProposalRow | null {
    const now = new Date().toISOString();
    const changed = this.#core.connection
      .prepare(
        `UPDATE org_proposal SET status = ?, decision_note = ?, decided_by = ?, decided_at = ?
         WHERE id = ? AND status = 'pending'`,
      )
      .run(input.status, input.note, input.decidedBy, now, proposalId);
    if (changed.changes === 0) return null;
    return this.proposal(proposalId);
  }

  /** Points a division proposal at the division row its approval created. */
  setProposalTarget(proposalId: string, targetId: string): void {
    this.#core.connection.prepare("UPDATE org_proposal SET target_id = ? WHERE id = ?").run(targetId, proposalId);
  }

  /** Points a task proposal at the real BINDER task its approval created (D22). */
  setProposalTask(proposalId: string, taskId: string): void {
    this.#core.connection.prepare("UPDATE org_proposal SET created_task_id = ? WHERE id = ?").run(taskId, proposalId);
  }

  /** Points an analysis division at the division proposal the CEO made for it. */
  setAnalysisDivisionProposal(analysisDivisionId: string, proposalId: string): void {
    this.#core.connection
      .prepare("UPDATE org_analysis_division SET proposal_id = ? WHERE id = ?")
      .run(proposalId, analysisDivisionId);
  }

  /** Marks an analysis done: its queue is empty, every target decided or skipped. */
  markAnalysisDone(analysisId: string): void {
    this.#core.connection.prepare("UPDATE org_analysis SET status = 'done' WHERE id = ?").run(analysisId);
  }

  /**
   * Whether the queue of the proposing analysis is empty: no next target, and no proposal
   * still waiting for a decision. `nextTarget` returns `none` for a blocked queue too, so the
   * caller asks this before marking the analysis done.
   */
  queueEmpty(companyId: string): boolean {
    const state = this.state(companyId);
    const analysis = state.analysis;
    if (analysis?.status !== "proposing") return false;
    if (this.nextTarget(companyId).type !== "none") return false;
    const proposals = state.proposals.filter((proposal) => proposal.analysisId === analysis.id);
    const superseded = new Set(
      proposals.filter((proposal) => proposal.previousProposalId).map((proposal) => proposal.previousProposalId),
    );
    return !proposals.some(
      (proposal) =>
        (proposal.status === "pending" || proposal.status === "changes_requested") && !superseded.has(proposal.id),
    );
  }

  /**
   * The next organisation-direction target, or `none` when nothing is due. The analysis comes
   * first when the direction is sent and no analysis proposes yet; then the next proposal of
   * the queue. Marks the analysis done when its queue is empty. The company service and the
   * agent service both start from here, so the queue moves the same way from either side.
   */
  nextAction(companyId: string): OrgNextTarget {
    const state = this.state(companyId);
    const direction = state.direction;
    if (direction?.status !== "sent") return { type: "none" };
    const analysis = state.analysis;
    if (!analysis || analysis.directionVersion !== direction.version)
      return { type: "analyse", directionVersion: direction.version };
    if (analysis.status === "done") return { type: "none" };
    const target = this.nextTarget(companyId);
    if (target.type === "none" && this.queueEmpty(companyId)) this.markAnalysisDone(analysis.id);
    return target;
  }

  /**
   * The next thing the CEO must propose, or `none` when the queue is empty. A revision comes
   * first: a proposal the user asked to revise is re-proposed before any new item. Then the
   * eight documents in order, then each division in `proposal_order`: the division, its head,
   * then its activities in order. A rejected target closes, and so do its dependents: a
   * rejected division has no head and no activities, and a rejected head has no activities
   * (there is nobody to run them). The CEO may still propose a replacement by hand in the chat;
   * the automatic queue does not loop on a rejection.
   */
  nextTarget(companyId: string): OrgNextTarget {
    const state = this.state(companyId);
    const analysis = state.analysis;
    if (analysis?.status !== "proposing") return { type: "none" };
    const proposals = state.proposals.filter((proposal) => proposal.analysisId === analysis.id);
    const latestByPrevious = new Map<string, OrgProposalRow>();
    for (const proposal of proposals) {
      if (proposal.previousProposalId) latestByPrevious.set(proposal.previousProposalId, proposal);
    }
    // A revision is due when the newest version of a proposal asks for changes.
    for (const proposal of proposals) {
      if (proposal.status === "changes_requested" && !latestByPrevious.has(proposal.id))
        return { type: "revise", proposal };
    }
    const byKind = new Map<string, OrgProposalRow>();
    const byDivision = new Map<string, OrgProposalRow>();
    const byHead = new Map<string, OrgProposalRow>();
    const byTask = new Map<string, OrgProposalRow>();
    for (const proposal of proposals) {
      if (latestByPrevious.has(proposal.id)) continue;
      if (DOCUMENT_KINDS.includes(proposal.kind)) byKind.set(proposal.kind, proposal);
      else if (proposal.kind === "division" && proposal.analysisDivisionId)
        byDivision.set(proposal.analysisDivisionId, proposal);
      else if (proposal.kind === "head" && proposal.analysisDivisionId)
        byHead.set(proposal.analysisDivisionId, proposal);
      else if (proposal.kind === "task" && proposal.analysisDivisionId)
        byTask.set(`${proposal.analysisDivisionId}:${proposal.title}`, proposal);
    }
    const decided = (proposal: OrgProposalRow | undefined): boolean =>
      proposal !== undefined && proposal.status !== "pending";
    // The eight documents, in order.
    for (const kind of DOCUMENT_KINDS) {
      const proposal = byKind.get(kind);
      if (!proposal) {
        const direction = state.direction;
        const section =
          kind === "vision"
            ? direction?.vision
            : kind === "mission"
              ? direction?.mission
              : kind === "core_values"
                ? direction?.coreValues
                : kind === "bylaws"
                  ? direction?.bylaws
                  : kind === "budget"
                    ? direction?.budget
                    : kind === "goals"
                      ? direction?.goals
                      : kind === "kpi"
                        ? direction?.kpi
                        : direction?.okr;
        return { type: "document", kind, section: section ?? null, analysisId: analysis.id };
      }
      if (!decided(proposal)) return { type: "none" };
    }
    // Each division in proposal order: division, head, activities.
    for (const division of state.analysisDivisions) {
      const divisionProposal = byDivision.get(division.id);
      if (!divisionProposal) return { type: "division", analysisId: analysis.id, division };
      if (!decided(divisionProposal)) return { type: "none" };
      if (divisionProposal.status === "rejected") continue;
      const headProposal = byHead.get(division.id);
      if (!headProposal) return { type: "head", analysisId: analysis.id, division };
      if (!decided(headProposal)) return { type: "none" };
      if (headProposal.status === "rejected") continue;
      for (const [index, activity] of division.activities.entries()) {
        const taskProposal = byTask.get(`${division.id}:${activity}`);
        if (!taskProposal) return { type: "task", analysisId: analysis.id, division, activity, activityIndex: index };
        if (!decided(taskProposal)) return { type: "none" };
      }
    }
    return { type: "none" };
  }
}
