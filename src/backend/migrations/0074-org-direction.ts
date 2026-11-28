import type { DatabaseSync } from "node:sqlite";
import type { OpenBotMigration } from "./migration";
import { isDynamicRecord } from "./runtime-values";

// Shared by migration v74 and the migration tests. IF NOT EXISTS, because this text is both the
// migration and the tail of the latest schema.
//
// The organisation direction of a company (O2/O3, design Revisi 1 §6.2): the Q&A with the CEO,
// the summary the CEO writes from it, the one analysis of that summary, and the proposals the
// CEO makes one by one for the user to decide.
//
// - `company_direction` is one row per company per interview round (version 1, 2, ...): the
//   eight sections (`vision` ... `okr`), the opening answer (`build_what`), and the whole
//   summary (`summary_body`). `status` is `draft` while the interview runs, `summary_review`
//   while the summary waits for the user's correction or approval, and `sent` once the user
//   approved it. An old version is never deleted; the sent version is the one the CEO reads.
// - `direction_qa` is one row per question per direction version: `question_key` is one of the
//   nine interview questions, `question_text` is the canonical wording at the time it was
//   asked, `answer` is the user's answer (NULL while unanswered), and `status` is `pending` or
//   `answered`. The org page reads this table for the completeness list and the resume point.
// - `org_proposal` is one row per proposal the CEO made. `kind` is one of the eight documents,
//   `division`, `head`, `jobdesk` or `task`. `target_id` is the division or agent the proposal
//   is about, once it exists; `target_name` is its name; `target_provider`/`target_model` carry
//   the model of a new head agent (NULL when the head already exists); `jobdesk` is the head's
//   jobdesk. `status` is `pending`, `approved`, `changes_requested` or `rejected` (D21: one
//   proposal, one decision; there is no approve-all). A revision adds a row with a higher
//   `version` that names the row it revises in `previous_proposal_id`, never overwriting it.
//   `created_task_id` is the real BINDER task an approved activity became (D22), or NULL.
// - `org_analysis` is one row per analysis of an approved direction: the coherent count
//   (`total_activities`, `division_count`) the proposals come from. `status` is `draft` while
//   the CEO writes it, `proposing` while its proposals are being decided, and `done` when the
//   queue is empty. The decision lives only in `org_proposal`, never here.
// - `org_analysis_division` is one row per division of an analysis, in `proposal_order`:
//   the division name and description, the activity count, the activity titles as JSON text,
//   the head jobdesk, and the division proposal row once the CEO made it.
// - `company_membership.jobdesk` is the jobdesk of an approved Head of Division (D24): text
//   on the membership row, so it follows the person in the role and a new head gets a new row.
//
// Impact: this migration only adds five tables, five indexes and one nullable column, and
// seeds no row, so no foreign-key pause and no vacuum. A database that an older release opens
// refuses it (`NewerDatabaseError`), because the older release does not know version 74.
export const ORG_DIRECTION_SCHEMA_SQL = `
  CREATE TABLE IF NOT EXISTS company_direction (
    id TEXT NOT NULL PRIMARY KEY,
    company_id TEXT NOT NULL,
    version INTEGER NOT NULL DEFAULT 1 CHECK(version >= 1),
    build_what TEXT,
    vision TEXT,
    mission TEXT,
    core_values TEXT,
    bylaws TEXT,
    budget TEXT,
    goals TEXT,
    kpi TEXT,
    okr TEXT,
    summary_body TEXT,
    status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft', 'summary_review', 'sent')),
    created_by TEXT,
    created_at TEXT NOT NULL,
    UNIQUE(company_id, version)
  );
  CREATE INDEX IF NOT EXISTS company_direction_company ON company_direction(company_id, version DESC, id);
  CREATE TABLE IF NOT EXISTS direction_qa (
    id TEXT NOT NULL PRIMARY KEY,
    company_id TEXT NOT NULL,
    direction_version INTEGER NOT NULL DEFAULT 1,
    question_key TEXT NOT NULL CHECK(question_key IN ('build_what', 'vision', 'mission', 'core_values', 'bylaws', 'budget', 'goals', 'kpi', 'okr')),
    question_text TEXT NOT NULL,
    answer TEXT,
    status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'answered')),
    answered_at TEXT,
    UNIQUE(company_id, direction_version, question_key)
  );
  CREATE INDEX IF NOT EXISTS direction_qa_company ON direction_qa(company_id, direction_version, question_key);
  CREATE TABLE IF NOT EXISTS org_proposal (
    id TEXT NOT NULL PRIMARY KEY,
    company_id TEXT NOT NULL,
    kind TEXT NOT NULL CHECK(kind IN ('vision', 'mission', 'core_values', 'bylaws', 'budget', 'goals', 'kpi', 'okr', 'division', 'head', 'jobdesk', 'task')),
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    target_id TEXT,
    target_name TEXT,
    target_provider TEXT,
    target_model TEXT,
    jobdesk TEXT,
    proposed_by_agent_id TEXT NOT NULL,
    proposed_at TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'approved', 'changes_requested', 'rejected')),
    decision_note TEXT,
    decided_by TEXT,
    decided_at TEXT,
    version INTEGER NOT NULL DEFAULT 1 CHECK(version >= 1),
    previous_proposal_id TEXT,
    analysis_id TEXT,
    analysis_division_id TEXT,
    created_task_id TEXT
  );
  CREATE INDEX IF NOT EXISTS org_proposal_company ON org_proposal(company_id, status, proposed_at DESC, id);
  CREATE TABLE IF NOT EXISTS org_analysis (
    id TEXT NOT NULL PRIMARY KEY,
    company_id TEXT NOT NULL,
    direction_version INTEGER NOT NULL,
    total_activities INTEGER NOT NULL DEFAULT 0 CHECK(total_activities >= 0),
    division_count INTEGER NOT NULL DEFAULT 0 CHECK(division_count >= 0),
    status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft', 'proposing', 'done')),
    created_by_agent_id TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS org_analysis_company ON org_analysis(company_id, created_at DESC, id);
  CREATE TABLE IF NOT EXISTS org_analysis_division (
    id TEXT NOT NULL PRIMARY KEY,
    analysis_id TEXT NOT NULL,
    proposal_order INTEGER NOT NULL CHECK(proposal_order >= 1),
    division_name TEXT NOT NULL,
    description TEXT,
    activity_count INTEGER NOT NULL DEFAULT 0 CHECK(activity_count >= 0),
    activities TEXT NOT NULL DEFAULT '[]',
    head_jobdesk TEXT,
    proposal_id TEXT,
    UNIQUE(analysis_id, proposal_order)
  );
  CREATE INDEX IF NOT EXISTS org_analysis_division_analysis ON org_analysis_division(analysis_id, proposal_order);
`;

// The jobdesk column on the membership, added only when it is not there yet: a database whose
// version-74 marker is gone (a failed first attempt, a test that deletes the markers) already has
// the column, and a second ALTER would fail the upgrade with "duplicate column name: jobdesk".
function addJobdeskColumn(db: DatabaseSync): void {
  const columns = db.prepare("PRAGMA table_info(company_membership)").all();
  if (columns.some((column) => isDynamicRecord(column) && column.name === "jobdesk")) return;
  db.exec("ALTER TABLE company_membership ADD COLUMN jobdesk TEXT;");
}

/** The direction tables right after migration 74, for the migration tests of earlier versions. */
export const ORG_DIRECTION_TABLES_AFTER_MIGRATION: Record<string, never[]> = {
  company_direction: [],
  direction_qa: [],
  org_analysis: [],
  org_analysis_division: [],
  org_proposal: [],
};

export const migration: OpenBotMigration = {
  version: 74,
  name: "org-direction",
  // Only adds five tables, five indexes and one nullable column, and seeds no row, so no
  // foreign-key pause and no vacuum. No direction was recorded before it, so the tables start
  // empty and every membership starts with a NULL jobdesk.
  up: (db) => {
    db.exec(ORG_DIRECTION_SCHEMA_SQL);
    addJobdeskColumn(db);
  },
};
