// @vitest-environment node
import { DatabaseSync, type SQLOutputValue } from "node:sqlite";
import { afterEach, describe, expect, it } from "vitest";
import { COMPANY_TABLES_AFTER_MIGRATION } from "./company/company-schema";
import { CRM_TABLES_AFTER_MIGRATION } from "./crm/crm-schema";
import { THREAD_EVENT_COMPACTION_TABLES_AFTER_MIGRATION } from "./migrations/0065-thread-event-compaction";
import { migrateOpenBotDatabase } from "./openbot-database-schema";

// Failure modes: the upgrade changes or loses a row of any table; a failed upgrade leaves the
// table or its marker; a newer or incomplete history is accepted; a direction written after
// migration 74 stays through a second start. These fixtures cover each. Migration 74 only adds
// five tables, five indexes and one nullable `jobdesk` column on `company_membership`, and seeds
// no row, so the preservation run below reuses the company rows of migration 66.
const databases: DatabaseSync[] = [];
afterEach(() => {
  for (const db of databases.splice(0)) db.close();
});

const COMPANY = "a".repeat(32);
const DIVISION = "b".repeat(32);
const TEAM = "c".repeat(32);
const MEMBER = "d".repeat(32);
const NOW = "2026-11-20T10:00:00.000Z";

/** The five tables migration 74 adds, all empty. */
const ORG_DIRECTION_TABLES_AFTER_MIGRATION = [
  "company_direction",
  "direction_qa",
  "org_proposal",
  "org_analysis",
  "org_analysis_division",
] as const;

function databaseAt(version: number): DatabaseSync {
  const db = new DatabaseSync(":memory:");
  databases.push(db);
  db.exec("CREATE TABLE schema_migrations(version INTEGER PRIMARY KEY, applied_at TEXT NOT NULL)");
  migrateUpTo(db, version);
  return db;
}

function migrateUpTo(db: DatabaseSync, version: number): void {
  db.exec(`CREATE TEMP TRIGGER stop_at_version BEFORE INSERT ON schema_migrations WHEN new.version > ${version}
    BEGIN SELECT RAISE(ABORT, 'fixture stop'); END;`);
  expect(() => migrateOpenBotDatabase(db)).toThrow(`migration to version ${version + 1} failed`);
  db.exec("DROP TRIGGER stop_at_version");
}

/** A memory row that migration 74 must keep, as in the migration 66 fixtures. */
function seed(db: DatabaseSync): void {
  db.prepare(`INSERT INTO projection_agent_memories
    (memory_id, agent_id, text, normalized_text, origin, source_turn_id, created_at, updated_at, last_event_sequence)
    VALUES ('memory-1', 'chief', 'Bill Acme 界"\\', 'bill acme 界"\\', 'manual', NULL, '2026-01-01', '2026-01-01', 2)`).run();
}

type Contents = Record<string, Record<string, SQLOutputValue>[]>;

/** Every row of every table, by table name. */
function contents(db: DatabaseSync): Contents {
  const tables = db
    .prepare(
      `SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'
       AND name <> 'schema_migrations' AND name NOT LIKE 'agent_memory_search%' ORDER BY name`,
    )
    .all()
    .map((row) => String(row.name));
  return Object.fromEntries(tables.map((table) => [table, db.prepare(`SELECT * FROM "${table}"`).all()]));
}

function expectHealthy(db: DatabaseSync): void {
  expect(db.prepare("SELECT MAX(version) AS version FROM schema_migrations").get()).toEqual({ version: 76 });
  expect(db.prepare("PRAGMA foreign_keys").get()).toEqual({ foreign_keys: 1 });
  expect(db.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
  expect(db.prepare("PRAGMA integrity_check").get()).toEqual({ integrity_check: "ok" });
}

function hasOrgDirectionTables(db: DatabaseSync): boolean {
  const row = db
    .prepare(
      `SELECT COUNT(*) AS n FROM sqlite_master WHERE type='table'
       AND name IN ('company_direction', 'direction_qa', 'org_proposal', 'org_analysis', 'org_analysis_division')`,
    )
    .get();
  return row !== undefined && row.n === ORG_DIRECTION_TABLES_AFTER_MIGRATION.length;
}

/** A company, division, team and membership written with the version 66 columns: no contract. */
function insertCompanyMembership(db: DatabaseSync): void {
  db.prepare(`INSERT INTO company
    (id, server_id, name, description, prefix, status, pause_reason, paused_at,
     budget_monthly_cents, spent_monthly_cents, require_board_approval_for_new_agents, created_at, updated_at)
    VALUES (?, 'server-1', 'Acme', NULL, 'ACM', 'active', NULL, NULL, 0, 0, 0, ?, ?)`).run(COMPANY, NOW, NOW);
  db.prepare(`INSERT INTO division (id, company_id, name, description, status, created_at, updated_at)
    VALUES (?, ?, 'Engineering', NULL, 'active', ?, ?)`).run(DIVISION, COMPANY, NOW, NOW);
  db.prepare(`INSERT INTO team (id, company_id, division_id, name, description, status, created_at, updated_at)
    VALUES (?, ?, ?, 'Core', NULL, 'active', ?, ?)`).run(TEAM, COMPANY, DIVISION, NOW, NOW);
  db.prepare(`INSERT INTO company_membership
    (id, company_id, principal_type, principal_id, org_role, division_id, team_id,
     job_title, job_level, reports_to_member_id, status, created_at, updated_at)
    VALUES (?, ?, 'user', 'chief', 'member', ?, ?, NULL, NULL, NULL, 'active', ?, ?)`).run(
    MEMBER,
    COMPANY,
    DIVISION,
    TEAM,
    NOW,
    NOW,
  );
}

/** One direction, one answer, one analysis, one division and one approved proposal. */
function insertDirection(db: DatabaseSync): void {
  db.prepare(`INSERT INTO company_direction
    (id, company_id, version, build_what, vision, mission, core_values, bylaws, budget, goals, kpi, okr,
     summary_body, status, created_by, created_at)
    VALUES ('direction-1', ?, 1, 'Build a charity platform', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL,
     'The summary.', 'sent', 'chief', ?)`).run(COMPANY, NOW);
  db.prepare(`INSERT INTO direction_qa
    (id, company_id, direction_version, question_key, question_text, answer, status, answered_at)
    VALUES ('qa-1', ?, 1, 'build_what', 'What will we build?', 'Build a charity platform', 'answered', ?)`).run(
    COMPANY,
    NOW,
  );
  db.prepare(`INSERT INTO org_analysis
    (id, company_id, direction_version, total_activities, division_count, status, created_by_agent_id, created_at)
    VALUES ('analysis-1', ?, 1, 2, 1, 'done', 'chief', ?)`).run(COMPANY, NOW);
  db.prepare(`INSERT INTO org_analysis_division
    (id, analysis_id, proposal_order, division_name, description, activity_count, activities, head_jobdesk, proposal_id)
    VALUES ('division-1', 'analysis-1', 1, 'Engineering', NULL, 2, '["Onboard donors","Ship the app"]',
     'Lead the engineers.', NULL)`).run();
  db.prepare(`INSERT INTO org_proposal
    (id, company_id, kind, title, body, target_id, target_name, target_provider, target_model, jobdesk,
     proposed_by_agent_id, proposed_at, status, decision_note, decided_by, decided_at, version,
     previous_proposal_id, analysis_id, analysis_division_id, created_task_id)
    VALUES ('proposal-1', ?, 'vision', 'Our vision', 'Serve every orphan.', NULL, NULL, NULL, NULL, NULL,
     'chief', ?, 'approved', NULL, 'chief', ?, 1, NULL, 'analysis-1', NULL, NULL)`).run(COMPANY, NOW, NOW);
  db.prepare(`UPDATE company_membership SET jobdesk = 'Lead the engineers.' WHERE id = ?`).run(MEMBER);
}

function migrated(): DatabaseSync {
  const db = databaseAt(73);
  seed(db);
  migrateOpenBotDatabase(db);
  return db;
}

/** The rows the full migration (73 + 74) must add to a database that had neither table. */
function expectedAfterMigration(before: Contents): Contents {
  return {
    ...before,
    ...CRM_TABLES_AFTER_MIGRATION,
    ...THREAD_EVENT_COMPACTION_TABLES_AFTER_MIGRATION,
    // Migration 70 adds this table, empty: recording is forward-only.
    agent_runs: [],
    // Migration 71 adds this table, empty: no policy existed before it.
    budget_policy: [],
    // Migration 72 adds this table, empty: no commentary was recorded before it.
    agent_commentary: [],
    // Migration 74 adds these tables, empty: no direction was recorded before it.
    company_direction: [],
    direction_qa: [],
    org_proposal: [],
    org_analysis: [],
    org_analysis_division: [],
    company: (before.company ?? []).map((row) => ({
      ...row,
      ceo_agent_id: null,
      ceo_provider: null,
      ceo_model: null,
      ceo_contracted_at: null,
      ceo_contracted_by: null,
      ceo_first_direction: null,
      ceo_first_direction_at: null,
    })),
    // Migration 67 adds `human_role` on the same run for a database older than 67; migration 74
    // adds `jobdesk`, NULL on every membership: no head had a jobdesk before it.
    company_membership: (before.company_membership ?? []).map((row) => ({
      ...row,
      human_role: null,
      jobdesk: null,
    })),
    // Migration 75 adds `model_provider` and `model_model`, NULL on every division: no
    // division had a linked model before it.
    division: (before.division ?? []).map((row) => ({
      ...row,
      model_provider: null,
      model_model: null,
    })),
  };
}

describe("Org direction migration", () => {
  it.each(Array.from({ length: 66 }, (_, index) => index + 8))(
    "preserves every row from released schema %i, and starts with empty direction tables",
    (version) => {
      const db = databaseAt(version);
      seed(db);
      // The earlier migrations run first; the company rows after them are what v74 must keep.
      if (version < 66) migrateUpTo(db, 66);
      insertCompanyMembership(db);
      const before = contents(db);
      migrateOpenBotDatabase(db);
      const expected = expectedAfterMigration(before);
      // The company tables start empty in the shared fixtures; the rows above are the ones kept.
      for (const table of Object.keys(COMPANY_TABLES_AFTER_MIGRATION)) {
        if (table !== "company" && table !== "company_membership" && !(table in before)) expected[table] = [];
      }
      expect(contents(db)).toEqual(expected);
      for (const table of ORG_DIRECTION_TABLES_AFTER_MIGRATION) {
        expect(db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get()).toEqual({ n: 0 });
      }
      expectHealthy(db);
    },
  );

  it("stores a direction, and keeps it through a second start", () => {
    const db = migrated();
    insertCompanyMembership(db);
    insertDirection(db);
    const before = contents(db);
    migrateOpenBotDatabase(db);
    expect(contents(db)).toEqual(before);
    expect(
      db.prepare("SELECT build_what, summary_body, status FROM company_direction WHERE id = ?").get("direction-1"),
    ).toEqual({ build_what: "Build a charity platform", summary_body: "The summary.", status: "sent" });
    expect(db.prepare("SELECT question_key, answer, status FROM direction_qa WHERE id = ?").get("qa-1")).toEqual({
      question_key: "build_what",
      answer: "Build a charity platform",
      status: "answered",
    });
    expect(db.prepare("SELECT title, kind, status FROM org_proposal WHERE id = ?").get("proposal-1")).toEqual({
      title: "Our vision",
      kind: "vision",
      status: "approved",
    });
    expect(db.prepare("SELECT jobdesk FROM company_membership WHERE id = ?").get(MEMBER)).toEqual({
      jobdesk: "Lead the engineers.",
    });
    expectHealthy(db);
  });

  it("adds the recommended model columns of migration 76, NULL on an old analysis division", () => {
    const db = databaseAt(75);
    seed(db);
    insertCompanyMembership(db);
    insertDirection(db);
    migrateOpenBotDatabase(db);
    expect(
      db
        .prepare("SELECT recommended_provider, recommended_model FROM org_analysis_division WHERE id = ?")
        .get("division-1"),
    ).toEqual({ recommended_provider: null, recommended_model: null });
    db.prepare("UPDATE org_analysis_division SET recommended_provider = ?, recommended_model = ? WHERE id = ?").run(
      "opencode",
      "beam-free",
      "division-1",
    );
    const before = contents(db);
    migrateOpenBotDatabase(db);
    expect(contents(db)).toEqual(before);
    expect(
      db
        .prepare("SELECT recommended_provider, recommended_model FROM org_analysis_division WHERE id = ?")
        .get("division-1"),
    ).toEqual({ recommended_provider: "opencode", recommended_model: "beam-free" });
    expectHealthy(db);
  });

  it("rolls back the tables and the marker after a late failure, then retries", () => {
    const db = databaseAt(73);
    seed(db);
    insertCompanyMembership(db);
    const before = contents(db);
    db.exec(`CREATE TEMP TRIGGER fail_marker BEFORE INSERT ON schema_migrations WHEN new.version=74
      BEGIN SELECT RAISE(ABORT, 'late failure'); END;`);
    expect(() => migrateOpenBotDatabase(db)).toThrow("migration to version 74 failed");
    expect(contents(db)).toEqual(before);
    expect(hasOrgDirectionTables(db)).toBe(false);
    expect(db.prepare("SELECT version FROM schema_migrations WHERE version=74").all()).toEqual([]);
    expect(db.prepare("PRAGMA foreign_keys").get()).toEqual({ foreign_keys: 1 });
    db.exec("DROP TRIGGER fail_marker");
    migrateOpenBotDatabase(db);
    expect(contents(db)).toEqual(expectedAfterMigration(before));
    expect(hasOrgDirectionTables(db)).toBe(true);
    expectHealthy(db);
  });

  it("rejects newer and incomplete migration histories before it adds the tables", () => {
    const db = databaseAt(73);
    seed(db);
    insertCompanyMembership(db);
    const before = contents(db);
    db.exec("INSERT INTO schema_migrations VALUES(77,'now')");
    expect(() => migrateOpenBotDatabase(db)).toThrow("newer than this application supports");
    db.exec("DELETE FROM schema_migrations WHERE version=77; DELETE FROM schema_migrations WHERE version=20");
    expect(() => migrateOpenBotDatabase(db)).toThrow("missing version 20");
    expect(contents(db)).toEqual(before);
    expect(hasOrgDirectionTables(db)).toBe(false);
  });

  it("refuses to open a version 76 database in an older application", () => {
    const db = migrated();
    insertCompanyMembership(db);
    const after = contents(db);
    db.exec("INSERT INTO schema_migrations VALUES(77,'now')");
    expect(() => migrateOpenBotDatabase(db)).toThrow("newer than this application supports");
    expect(contents(db)).toEqual(after);
  });
});
