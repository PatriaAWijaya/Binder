// @vitest-environment node
import { DatabaseSync, type SQLOutputValue } from "node:sqlite";
import { afterEach, describe, expect, it } from "vitest";
import { COMPANY_TABLES_AFTER_MIGRATION } from "./company/company-schema";
import { CRM_TABLES_AFTER_MIGRATION } from "./crm/crm-schema";
import { THREAD_EVENT_COMPACTION_TABLES_AFTER_MIGRATION } from "./migrations/0065-thread-event-compaction";
import { AGENT_RUNS_TABLES_AFTER_MIGRATION } from "./migrations/0070-agent-runs";
import { BUDGET_POLICIES_TABLES_AFTER_MIGRATION } from "./migrations/0071-budget-policies";
import { AGENT_COMMENTARY_TABLES_AFTER_MIGRATION } from "./migrations/0072-agent-commentary";
import { ORG_DIRECTION_TABLES_AFTER_MIGRATION } from "./migrations/0074-org-direction";
import { isDynamicRecord } from "./migrations/runtime-values";
import { migrateOpenBotDatabase } from "./openbot-database-schema";

// Failure modes: the upgrade changes or loses a row of any table; a failed upgrade leaves the
// column or its marker; a newer or incomplete history is accepted; a membership written before
// migration 67 reads its human role as NULL; a bad human role is refused. These fixtures cover
// each. Migration 66 owns the company tables; migration 67 only adds one nullable column to
// `company_membership`, so the preservation run below reuses the company rows of migration 66.
const databases: DatabaseSync[] = [];
afterEach(() => {
  for (const db of databases.splice(0)) db.close();
});

const COMPANY = "a".repeat(32);
const DIVISION = "b".repeat(32);
const TEAM = "c".repeat(32);
const MEMBER = "d".repeat(32);
const NOW = "2026-11-20T10:00:00.000Z";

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

/** A memory row that migration 67 must keep, as in the migration 66 fixtures. */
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

function hasHumanRoleColumn(db: DatabaseSync): boolean {
  return db
    .prepare("PRAGMA table_info(company_membership)")
    .all()
    .some((row) => isDynamicRecord(row) && row.name === "human_role");
}

/** A company, division, team and membership written with the version 66 columns: no human role. */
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

function migrated(): DatabaseSync {
  const db = databaseAt(66);
  seed(db);
  migrateOpenBotDatabase(db);
  return db;
}

describe("Company human role migration", () => {
  it.each(Array.from({ length: 59 }, (_, index) => index + 8))(
    "preserves every row from released schema %i, and an old membership reads as no human role",
    (version) => {
      const db = databaseAt(version);
      seed(db);
      // The earlier migrations run first; the company rows after them are what v67 must keep.
      if (version < 66) migrateUpTo(db, 66);
      insertCompanyMembership(db);
      const before = contents(db);
      migrateOpenBotDatabase(db);
      const expected: Contents = {
        ...before,
        ...CRM_TABLES_AFTER_MIGRATION,
        ...THREAD_EVENT_COMPACTION_TABLES_AFTER_MIGRATION,
        ...AGENT_RUNS_TABLES_AFTER_MIGRATION,
        ...BUDGET_POLICIES_TABLES_AFTER_MIGRATION,
        ...AGENT_COMMENTARY_TABLES_AFTER_MIGRATION,
        ...ORG_DIRECTION_TABLES_AFTER_MIGRATION,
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
        company_membership: (before.company_membership ?? []).map((row) => ({
          ...row,
          human_role: null,
          jobdesk: null,
        })),
        // Migration 75 adds these columns; both stay null for a row that predates it.
        division: (before.division ?? []).map((row) => ({ ...row, model_provider: null, model_model: null })),
      };
      // The company tables start empty in the shared fixtures; the rows above are the ones kept.
      for (const table of Object.keys(COMPANY_TABLES_AFTER_MIGRATION)) {
        if (table !== "company_membership" && !(table in before)) expected[table] = [];
      }
      expect(contents(db)).toEqual(expected);
      expect(db.prepare("SELECT human_role FROM company_membership WHERE id = ?").get(MEMBER)).toEqual({
        human_role: null,
      });
      expectHealthy(db);
    },
  );

  it("stores each human role, and refuses a role that is not one", () => {
    const db = migrated();
    insertCompanyMembership(db);
    for (const role of ["owner", "admin", "operator", "viewer"]) {
      db.prepare("UPDATE company_membership SET human_role = ? WHERE id = ?").run(role, MEMBER);
      expect(db.prepare("SELECT human_role FROM company_membership WHERE id = ?").get(MEMBER)).toEqual({
        human_role: role,
      });
    }
    expect(() => db.prepare("UPDATE company_membership SET human_role = 'member' WHERE id = ?").run(MEMBER)).toThrow(
      "CHECK constraint failed",
    );
    expect(() => db.prepare("UPDATE company_membership SET human_role = 'ceo' WHERE id = ?").run(MEMBER)).toThrow(
      "CHECK constraint failed",
    );
    expectHealthy(db);
  });

  it("rolls back the column and the marker after a late failure, then retries", () => {
    const db = databaseAt(66);
    seed(db);
    insertCompanyMembership(db);
    const before = contents(db);
    db.exec(`CREATE TEMP TRIGGER fail_marker BEFORE INSERT ON schema_migrations WHEN new.version=67
      BEGIN SELECT RAISE(ABORT, 'late failure'); END;`);
    expect(() => migrateOpenBotDatabase(db)).toThrow("migration to version 67 failed");
    expect(contents(db)).toEqual(before);
    expect(hasHumanRoleColumn(db)).toBe(false);
    expect(db.prepare("SELECT version FROM schema_migrations WHERE version=67").all()).toEqual([]);
    expect(db.prepare("PRAGMA foreign_keys").get()).toEqual({ foreign_keys: 1 });
    db.exec("DROP TRIGGER fail_marker");
    migrateOpenBotDatabase(db);
    expect(contents(db)).toEqual({
      ...before,
      ...CRM_TABLES_AFTER_MIGRATION,
      ...THREAD_EVENT_COMPACTION_TABLES_AFTER_MIGRATION,
      ...AGENT_RUNS_TABLES_AFTER_MIGRATION,
      ...BUDGET_POLICIES_TABLES_AFTER_MIGRATION,
      ...AGENT_COMMENTARY_TABLES_AFTER_MIGRATION,
      ...ORG_DIRECTION_TABLES_AFTER_MIGRATION,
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
      company_membership: (before.company_membership ?? []).map((row) => ({ ...row, human_role: null, jobdesk: null })),
      // Migration 75 adds these columns; both stay null for a row that predates it.
      division: (before.division ?? []).map((row) => ({ ...row, model_provider: null, model_model: null })),
    });
    expect(hasHumanRoleColumn(db)).toBe(true);
    expectHealthy(db);
  });

  it("rejects newer and incomplete migration histories before it adds the column", () => {
    const db = databaseAt(66);
    seed(db);
    insertCompanyMembership(db);
    const before = contents(db);
    db.exec("INSERT INTO schema_migrations VALUES(77,'now')");
    expect(() => migrateOpenBotDatabase(db)).toThrow("newer than this application supports");
    db.exec("DELETE FROM schema_migrations WHERE version=77; DELETE FROM schema_migrations WHERE version=20");
    expect(() => migrateOpenBotDatabase(db)).toThrow("missing version 20");
    expect(contents(db)).toEqual(before);
    expect(hasHumanRoleColumn(db)).toBe(false);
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
