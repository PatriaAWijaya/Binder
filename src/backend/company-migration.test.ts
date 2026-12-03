// @vitest-environment node
import { DatabaseSync, type SQLOutputValue } from "node:sqlite";
import { afterEach, describe, expect, it } from "vitest";
import { COMPANY_TABLES_AFTER_MIGRATION } from "./company/company-schema";
import { CRM_TABLES_AFTER_MIGRATION } from "./crm/crm-schema";
import { THREAD_EVENT_COMPACTION_TABLES_AFTER_MIGRATION } from "./migrations/0065-thread-event-compaction";
import { COMPANY_SCHEMA_SQL } from "./migrations/0066-company";
import { AGENT_RUNS_TABLES_AFTER_MIGRATION } from "./migrations/0070-agent-runs";
import { BUDGET_POLICIES_TABLES_AFTER_MIGRATION } from "./migrations/0071-budget-policies";
import { AGENT_COMMENTARY_TABLES_AFTER_MIGRATION } from "./migrations/0072-agent-commentary";
import { ORG_DIRECTION_TABLES_AFTER_MIGRATION } from "./migrations/0074-org-direction";
import { migrateOpenBotDatabase } from "./openbot-database-schema";

// Failure modes: the upgrade changes or loses a row of any table; a failed upgrade leaves a company
// table or its marker; a newer or incomplete history is accepted; a company row is seeded twice or
// missing; a row has a bad id, status, role, type or JSON; a division, team, membership, invitation,
// join request or grant points at no parent; a server id, prefix, token hash, membership or grant key
// is used twice; a deleted company leaves its rows behind, a deleted division or team takes its
// members, or a deleted membership takes its grants. These fixtures cover each.
const databases: DatabaseSync[] = [];
afterEach(() => {
  for (const db of databases.splice(0)) db.close();
});

const COMPANY = "a".repeat(32);
const DIVISION = "b".repeat(32);
const TEAM = "c".repeat(32);
const MEMBER = "d".repeat(32);
const INVITE = "e".repeat(32);
const JOIN_REQUEST = "f".repeat(32);
const GRANT = "1".repeat(32);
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

/** A memory, and from schema 45 on a named browser profile: rows that migration 66 must keep. */
function seed(db: DatabaseSync, version: number): void {
  db.prepare(`INSERT INTO projection_agent_memories
    (memory_id, agent_id, text, normalized_text, origin, source_turn_id, created_at, updated_at, last_event_sequence)
    VALUES ('memory-1', 'chief', 'Bill Acme 界"\\', 'bill acme 界"\\', 'manual', NULL, '2026-01-01', '2026-01-01', 2)`).run();
  if (version >= 45)
    db.prepare(`INSERT INTO browser_profiles (profile_id, name, hue, created_at, updated_at)
      VALUES (?, 'Client A 界', 215, '2026-01-02', '2026-01-02')`).run("f".repeat(32));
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

function companyObjects(db: DatabaseSync) {
  return db
    .prepare(
      `SELECT type, name FROM sqlite_master
       WHERE name LIKE 'company%' OR name IN ('division', 'team') ORDER BY name`,
    )
    .all();
}

function expectHealthy(db: DatabaseSync): void {
  expect(db.prepare("SELECT MAX(version) AS version FROM schema_migrations").get()).toEqual({ version: 76 });
  expect(db.prepare("PRAGMA foreign_keys").get()).toEqual({ foreign_keys: 1 });
  expect(db.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
  expect(db.prepare("PRAGMA integrity_check").get()).toEqual({ integrity_check: "ok" });
}

interface CompanyFixture {
  id: SQLOutputValue;
  server_id: SQLOutputValue;
  name: SQLOutputValue;
  description: SQLOutputValue;
  prefix: SQLOutputValue;
  status: SQLOutputValue;
  pause_reason: SQLOutputValue;
  paused_at: SQLOutputValue;
  budget_monthly_cents: SQLOutputValue;
  spent_monthly_cents: SQLOutputValue;
  require_board_approval_for_new_agents: SQLOutputValue;
  created_at: SQLOutputValue;
  updated_at: SQLOutputValue;
}

function insertCompany(db: DatabaseSync, values: Partial<CompanyFixture> = {}): void {
  const row: CompanyFixture = {
    id: COMPANY,
    server_id: "server-1",
    name: "Acme",
    description: null,
    prefix: "ACM",
    status: "active",
    pause_reason: null,
    paused_at: null,
    budget_monthly_cents: 0,
    spent_monthly_cents: 0,
    require_board_approval_for_new_agents: 0,
    created_at: NOW,
    updated_at: NOW,
    ...values,
  };
  db.prepare(`INSERT INTO company
    (id, server_id, name, description, prefix, status, pause_reason, paused_at,
     budget_monthly_cents, spent_monthly_cents, require_board_approval_for_new_agents, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
    row.id,
    row.server_id,
    row.name,
    row.description,
    row.prefix,
    row.status,
    row.pause_reason,
    row.paused_at,
    row.budget_monthly_cents,
    row.spent_monthly_cents,
    row.require_board_approval_for_new_agents,
    row.created_at,
    row.updated_at,
  );
}

interface DivisionFixture {
  id: SQLOutputValue;
  company_id: SQLOutputValue;
  name: SQLOutputValue;
  description: SQLOutputValue;
  status: SQLOutputValue;
  created_at: SQLOutputValue;
  updated_at: SQLOutputValue;
}

function insertDivision(db: DatabaseSync, values: Partial<DivisionFixture> = {}): void {
  const row: DivisionFixture = {
    id: DIVISION,
    company_id: COMPANY,
    name: "Engineering",
    description: null,
    status: "active",
    created_at: NOW,
    updated_at: NOW,
    ...values,
  };
  db.prepare(`INSERT INTO division (id, company_id, name, description, status, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)`).run(
    row.id,
    row.company_id,
    row.name,
    row.description,
    row.status,
    row.created_at,
    row.updated_at,
  );
}

interface TeamFixture {
  id: SQLOutputValue;
  company_id: SQLOutputValue;
  division_id: SQLOutputValue;
  name: SQLOutputValue;
  description: SQLOutputValue;
  status: SQLOutputValue;
  created_at: SQLOutputValue;
  updated_at: SQLOutputValue;
}

function insertTeam(db: DatabaseSync, values: Partial<TeamFixture> = {}): void {
  const row: TeamFixture = {
    id: TEAM,
    company_id: COMPANY,
    division_id: DIVISION,
    name: "Core",
    description: null,
    status: "active",
    created_at: NOW,
    updated_at: NOW,
    ...values,
  };
  db.prepare(`INSERT INTO team (id, company_id, division_id, name, description, status, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)`).run(
    row.id,
    row.company_id,
    row.division_id,
    row.name,
    row.description,
    row.status,
    row.created_at,
    row.updated_at,
  );
}

interface MembershipFixture {
  id: SQLOutputValue;
  company_id: SQLOutputValue;
  principal_type: SQLOutputValue;
  principal_id: SQLOutputValue;
  org_role: SQLOutputValue;
  division_id: SQLOutputValue;
  team_id: SQLOutputValue;
  job_title: SQLOutputValue;
  job_level: SQLOutputValue;
  reports_to_member_id: SQLOutputValue;
  status: SQLOutputValue;
  created_at: SQLOutputValue;
  updated_at: SQLOutputValue;
}

function insertMembership(db: DatabaseSync, values: Partial<MembershipFixture> = {}): void {
  const row: MembershipFixture = {
    id: MEMBER,
    company_id: COMPANY,
    principal_type: "user",
    principal_id: "chief",
    org_role: "member",
    division_id: DIVISION,
    team_id: TEAM,
    job_title: null,
    job_level: null,
    reports_to_member_id: null,
    status: "active",
    created_at: NOW,
    updated_at: NOW,
    ...values,
  };
  db.prepare(`INSERT INTO company_membership
    (id, company_id, principal_type, principal_id, org_role, division_id, team_id,
     job_title, job_level, reports_to_member_id, status, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
    row.id,
    row.company_id,
    row.principal_type,
    row.principal_id,
    row.org_role,
    row.division_id,
    row.team_id,
    row.job_title,
    row.job_level,
    row.reports_to_member_id,
    row.status,
    row.created_at,
    row.updated_at,
  );
}

interface InviteFixture {
  id: SQLOutputValue;
  company_id: SQLOutputValue;
  token_hash: SQLOutputValue;
  allowed_join_types: SQLOutputValue;
  human_role: SQLOutputValue;
  division_id: SQLOutputValue;
  team_id: SQLOutputValue;
  invited_email: SQLOutputValue;
  delivery_status: SQLOutputValue;
  invited_by_principal_id: SQLOutputValue;
  expires_at: SQLOutputValue;
  revoked_at: SQLOutputValue;
  accepted_at: SQLOutputValue;
  created_at: SQLOutputValue;
  updated_at: SQLOutputValue;
}

function insertInvite(db: DatabaseSync, values: Partial<InviteFixture> = {}): void {
  const row: InviteFixture = {
    id: INVITE,
    company_id: COMPANY,
    token_hash: "hash-1",
    allowed_join_types: "both",
    human_role: "operator",
    division_id: DIVISION,
    team_id: TEAM,
    invited_email: null,
    delivery_status: "manual",
    invited_by_principal_id: null,
    expires_at: "2026-11-23T10:00:00.000Z",
    revoked_at: null,
    accepted_at: null,
    created_at: NOW,
    updated_at: NOW,
    ...values,
  };
  db.prepare(`INSERT INTO company_invite
    (id, company_id, token_hash, allowed_join_types, human_role, division_id, team_id,
     invited_email, delivery_status, invited_by_principal_id, expires_at, revoked_at, accepted_at,
     created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
    row.id,
    row.company_id,
    row.token_hash,
    row.allowed_join_types,
    row.human_role,
    row.division_id,
    row.team_id,
    row.invited_email,
    row.delivery_status,
    row.invited_by_principal_id,
    row.expires_at,
    row.revoked_at,
    row.accepted_at,
    row.created_at,
    row.updated_at,
  );
}

interface JoinRequestFixture {
  id: SQLOutputValue;
  invite_id: SQLOutputValue;
  company_id: SQLOutputValue;
  request_type: SQLOutputValue;
  status: SQLOutputValue;
  request_ip: SQLOutputValue;
  requesting_principal_id: SQLOutputValue;
  request_email_snapshot: SQLOutputValue;
  agent_name: SQLOutputValue;
  adapter_type: SQLOutputValue;
  capabilities: SQLOutputValue;
  claim_secret_hash: SQLOutputValue;
  claim_secret_expires_at: SQLOutputValue;
  claim_secret_consumed_at: SQLOutputValue;
  created_agent_id: SQLOutputValue;
  approved_by_principal_id: SQLOutputValue;
  approved_at: SQLOutputValue;
  rejected_by_principal_id: SQLOutputValue;
  rejected_at: SQLOutputValue;
  created_at: SQLOutputValue;
  updated_at: SQLOutputValue;
}

function insertJoinRequest(db: DatabaseSync, values: Partial<JoinRequestFixture> = {}): void {
  const row: JoinRequestFixture = {
    id: JOIN_REQUEST,
    invite_id: INVITE,
    company_id: COMPANY,
    request_type: "agent",
    status: "pending_approval",
    request_ip: "192.0.2.1",
    requesting_principal_id: null,
    request_email_snapshot: null,
    agent_name: null,
    adapter_type: null,
    capabilities: null,
    claim_secret_hash: null,
    claim_secret_expires_at: null,
    claim_secret_consumed_at: null,
    created_agent_id: null,
    approved_by_principal_id: null,
    approved_at: null,
    rejected_by_principal_id: null,
    rejected_at: null,
    created_at: NOW,
    updated_at: NOW,
    ...values,
  };
  db.prepare(`INSERT INTO company_join_request
    (id, invite_id, company_id, request_type, status, request_ip, requesting_principal_id,
     request_email_snapshot, agent_name, adapter_type, capabilities, claim_secret_hash,
     claim_secret_expires_at, claim_secret_consumed_at, created_agent_id, approved_by_principal_id,
     approved_at, rejected_by_principal_id, rejected_at, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
    row.id,
    row.invite_id,
    row.company_id,
    row.request_type,
    row.status,
    row.request_ip,
    row.requesting_principal_id,
    row.request_email_snapshot,
    row.agent_name,
    row.adapter_type,
    row.capabilities,
    row.claim_secret_hash,
    row.claim_secret_expires_at,
    row.claim_secret_consumed_at,
    row.created_agent_id,
    row.approved_by_principal_id,
    row.approved_at,
    row.rejected_by_principal_id,
    row.rejected_at,
    row.created_at,
    row.updated_at,
  );
}

interface GrantFixture {
  id: SQLOutputValue;
  company_id: SQLOutputValue;
  principal_type: SQLOutputValue;
  principal_id: SQLOutputValue;
  permission_key: SQLOutputValue;
  scope_json: SQLOutputValue;
  granted_by_principal_id: SQLOutputValue;
  created_at: SQLOutputValue;
  updated_at: SQLOutputValue;
}

function insertGrant(db: DatabaseSync, values: Partial<GrantFixture> = {}): void {
  const row: GrantFixture = {
    id: GRANT,
    company_id: COMPANY,
    principal_type: "user",
    principal_id: "chief",
    permission_key: "members.view",
    scope_json: null,
    granted_by_principal_id: null,
    created_at: NOW,
    updated_at: NOW,
    ...values,
  };
  db.prepare(`INSERT INTO company_permission_grant
    (id, company_id, principal_type, principal_id, permission_key, scope_json,
     granted_by_principal_id, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
    row.id,
    row.company_id,
    row.principal_type,
    row.principal_id,
    row.permission_key,
    row.scope_json,
    row.granted_by_principal_id,
    row.created_at,
    row.updated_at,
  );
}

function migrated(): DatabaseSync {
  const db = databaseAt(65);
  seed(db, 65);
  migrateOpenBotDatabase(db);
  return db;
}

const COMPANY_TABLES = [
  "company",
  "division",
  "team",
  "company_membership",
  "company_invite",
  "company_join_request",
  "company_permission_grant",
] as const;

describe("Company migration", () => {
  it.each(Array.from({ length: 58 }, (_, index) => index + 8))(
    "preserves every row from released schema %i",
    (version) => {
      const db = databaseAt(version);
      seed(db, version);
      // The earlier migrations run first; the rows after them are what v66 must keep.
      if (version < 65) migrateUpTo(db, 65);
      const before = contents(db);
      migrateOpenBotDatabase(db);
      expect(contents(db)).toEqual({
        ...before,
        ...CRM_TABLES_AFTER_MIGRATION,
        ...THREAD_EVENT_COMPACTION_TABLES_AFTER_MIGRATION,
        ...AGENT_RUNS_TABLES_AFTER_MIGRATION,
        ...BUDGET_POLICIES_TABLES_AFTER_MIGRATION,
        ...AGENT_COMMENTARY_TABLES_AFTER_MIGRATION,
        ...ORG_DIRECTION_TABLES_AFTER_MIGRATION,
        ...COMPANY_TABLES_AFTER_MIGRATION,
      });
      expectHealthy(db);
    },
  );

  it("rolls back the tables and the marker after a late failure, then retries", () => {
    const db = databaseAt(65);
    seed(db, 65);
    const before = contents(db);
    db.exec(`CREATE TEMP TRIGGER fail_marker BEFORE INSERT ON schema_migrations WHEN new.version=66
      BEGIN SELECT RAISE(ABORT, 'late failure'); END;`);
    expect(() => migrateOpenBotDatabase(db)).toThrow("migration to version 66 failed");
    expect(contents(db)).toEqual(before);
    expect(companyObjects(db)).toEqual([]);
    expect(db.prepare("SELECT version FROM schema_migrations WHERE version=66").all()).toEqual([]);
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
      ...COMPANY_TABLES_AFTER_MIGRATION,
    });
    expectHealthy(db);
  });

  it("rejects newer and incomplete migration histories before it creates the tables", () => {
    const db = databaseAt(65);
    seed(db, 65);
    const before = contents(db);
    db.exec("INSERT INTO schema_migrations VALUES(77,'now')");
    expect(() => migrateOpenBotDatabase(db)).toThrow("newer than this application supports");
    db.exec("DELETE FROM schema_migrations WHERE version=77; DELETE FROM schema_migrations WHERE version=20");
    expect(() => migrateOpenBotDatabase(db)).toThrow("missing version 20");
    expect(contents(db)).toEqual(before);
    expect(companyObjects(db)).toEqual([]);
  });

  it("refuses to open a version 76 database in an older application", () => {
    const db = migrated();
    insertCompany(db);
    const after = contents(db);
    db.exec("INSERT INTO schema_migrations VALUES(77,'now')");
    expect(() => migrateOpenBotDatabase(db)).toThrow("newer than this application supports");
    expect(contents(db)).toEqual(after);
  });

  it("starts every company table empty, in an upgraded and in a new database", () => {
    const upgraded = migrated();
    upgraded.exec(COMPANY_SCHEMA_SQL);
    const created = new DatabaseSync(":memory:");
    databases.push(created);
    migrateOpenBotDatabase(created);
    created.exec(COMPANY_SCHEMA_SQL);
    for (const db of [upgraded, created]) {
      for (const table of COMPANY_TABLES) expect(db.prepare(`SELECT * FROM ${table}`).all()).toEqual([]);
      expectHealthy(db);
    }
  });

  it("refuses a bad company, division, team, membership, invitation, join request or grant", () => {
    const db = migrated();
    expect(() => insertCompany(db, { id: "short" })).toThrow("CHECK constraint failed");
    expect(() => insertCompany(db, { status: "closed" })).toThrow("CHECK constraint failed");
    expect(() => insertCompany(db, { require_board_approval_for_new_agents: 2 })).toThrow("CHECK constraint failed");
    insertCompany(db);
    expect(() => insertCompany(db, { id: "9".repeat(32) })).toThrow("UNIQUE constraint failed");
    expect(() => insertCompany(db, { id: "9".repeat(32), server_id: "server-2" })).toThrow("UNIQUE constraint failed");

    expect(() => insertDivision(db, { id: "short" })).toThrow("CHECK constraint failed");
    expect(() => insertDivision(db, { status: "paused" })).toThrow("CHECK constraint failed");
    expect(() => insertDivision(db, { company_id: "9".repeat(32) })).toThrow("FOREIGN KEY constraint failed");
    insertDivision(db);

    expect(() => insertTeam(db, { division_id: "9".repeat(32) })).toThrow("FOREIGN KEY constraint failed");
    expect(() => insertTeam(db, { company_id: "9".repeat(32) })).toThrow("FOREIGN KEY constraint failed");
    expect(() => insertTeam(db, { status: "paused" })).toThrow("CHECK constraint failed");
    insertTeam(db);

    expect(() => insertMembership(db, { principal_type: "bot" })).toThrow("CHECK constraint failed");
    expect(() => insertMembership(db, { org_role: "owner" })).toThrow("CHECK constraint failed");
    expect(() => insertMembership(db, { status: "paused" })).toThrow("CHECK constraint failed");
    expect(() => insertMembership(db, { company_id: "9".repeat(32) })).toThrow("FOREIGN KEY constraint failed");
    expect(() => insertMembership(db, { division_id: "9".repeat(32) })).toThrow("FOREIGN KEY constraint failed");
    expect(() => insertMembership(db, { team_id: "9".repeat(32) })).toThrow("FOREIGN KEY constraint failed");
    insertMembership(db);
    expect(() => insertMembership(db, { id: "9".repeat(32) })).toThrow("UNIQUE constraint failed");

    expect(() => insertInvite(db, { allowed_join_types: "all" })).toThrow("CHECK constraint failed");
    expect(() => insertInvite(db, { human_role: "member" })).toThrow("CHECK constraint failed");
    expect(() => insertInvite(db, { delivery_status: "queued" })).toThrow("CHECK constraint failed");
    expect(() => insertInvite(db, { company_id: "9".repeat(32) })).toThrow("FOREIGN KEY constraint failed");
    insertInvite(db);
    expect(() => insertInvite(db, { id: "9".repeat(32) })).toThrow("UNIQUE constraint failed");

    expect(() => insertJoinRequest(db, { request_type: "guest" })).toThrow("CHECK constraint failed");
    expect(() => insertJoinRequest(db, { status: "waiting" })).toThrow("CHECK constraint failed");
    expect(() => insertJoinRequest(db, { invite_id: "9".repeat(32) })).toThrow("FOREIGN KEY constraint failed");
    expect(() => insertJoinRequest(db, { company_id: "9".repeat(32) })).toThrow("FOREIGN KEY constraint failed");
    insertJoinRequest(db);
    expect(() => insertJoinRequest(db, { id: "9".repeat(32) })).toThrow("UNIQUE constraint failed");

    expect(() => insertGrant(db, { principal_type: "bot" })).toThrow("CHECK constraint failed");
    expect(() => insertGrant(db, { scope_json: "{" })).toThrow("CHECK constraint failed");
    expect(() => insertGrant(db, { company_id: "9".repeat(32) })).toThrow("FOREIGN KEY constraint failed");
    insertGrant(db);
    expect(() => insertGrant(db, { id: "9".repeat(32) })).toThrow("UNIQUE constraint failed");
    insertGrant(db, { id: "2".repeat(32), permission_key: "company.view", scope_json: '{"division":"b"}' });
    expectHealthy(db);
  });

  it("cascades a deleted company, keeps history on a deleted division or team, and keeps grants", () => {
    const db = migrated();
    insertCompany(db);
    insertDivision(db);
    insertTeam(db);
    insertMembership(db);
    insertInvite(db);
    insertJoinRequest(db);
    insertGrant(db);

    db.prepare("DELETE FROM division WHERE id = ?").run(DIVISION);
    expect(db.prepare("SELECT division_id FROM team").all()).toEqual([{ division_id: null }]);
    expect(db.prepare("SELECT division_id, team_id FROM company_membership").all()).toEqual([
      { division_id: null, team_id: TEAM },
    ]);

    db.prepare("DELETE FROM team WHERE id = ?").run(TEAM);
    expect(db.prepare("SELECT team_id FROM company_membership").all()).toEqual([{ team_id: null }]);
    expect(db.prepare("SELECT * FROM company_membership").all()).toHaveLength(1);

    expect(() => db.prepare("DELETE FROM company_invite WHERE id = ?").run(INVITE)).toThrow(
      "FOREIGN KEY constraint failed",
    );
    db.prepare("DELETE FROM company_join_request WHERE id = ?").run(JOIN_REQUEST);
    db.prepare("DELETE FROM company_invite WHERE id = ?").run(INVITE);
    expect(db.prepare("SELECT * FROM company_invite").all()).toEqual([]);

    db.prepare("DELETE FROM company_membership WHERE id = ?").run(MEMBER);
    expect(db.prepare("SELECT * FROM company_membership").all()).toEqual([]);
    expect(db.prepare("SELECT * FROM company_permission_grant").all()).toHaveLength(1);

    db.prepare("DELETE FROM company WHERE id = ?").run(COMPANY);
    for (const table of COMPANY_TABLES) expect(db.prepare(`SELECT * FROM ${table}`).all()).toEqual([]);
    expectHealthy(db);
  });
});
