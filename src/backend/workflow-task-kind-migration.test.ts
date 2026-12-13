// @vitest-environment node
import { DatabaseSync, type SQLOutputValue } from "node:sqlite";
import { afterEach, describe, expect, it } from "vitest";
import { migrateOpenBotDatabase } from "./openbot-database-schema";

// Failure modes: the upgrade changes or loses a row of the workflow tables; a failed
// upgrade leaves the rebuilt table or its marker; a `task` node or step is refused
// before the upgrade and accepted after it. These fixtures cover each. Migration 77
// only widens the kind CHECK of `workflow_nodes` and `workflow_steps` from the list
// of migration 46 to the same list plus `task`, by rebuilding both tables, as
// migrations 50, 52 and 53 did; every row keeps its id, so the edges, triggers,
// runs and output deliveries that point to them stay as they are.
const databases: DatabaseSync[] = [];
afterEach(() => {
  for (const db of databases.splice(0)) db.close();
});

const NOW = "2026-12-09T10:00:00.000Z";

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

type Contents = Record<string, Record<string, SQLOutputValue>[]>;

/** The rows of the workflow tables, by table name. */
function workflowContents(db: DatabaseSync): Contents {
  const tables = [
    "workflows",
    "workflow_nodes",
    "workflow_edges",
    "workflow_versions",
    "workflow_triggers",
    "workflow_runs",
    "workflow_steps",
  ];
  return Object.fromEntries(tables.map((table) => [table, db.prepare(`SELECT * FROM "${table}"`).all()]));
}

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
  expect(db.prepare("SELECT MAX(version) AS version FROM schema_migrations").get()).toEqual({ version: 77 });
  expect(db.prepare("PRAGMA foreign_keys").get()).toEqual({ foreign_keys: 1 });
  expect(db.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
  expect(db.prepare("PRAGMA integrity_check").get()).toEqual({ integrity_check: "ok" });
}

/** A workflow with one node of each kind the mirror uses, its edges, a run and its steps. */
function seed(db: DatabaseSync): void {
  db.prepare(
    `INSERT INTO workflows (workflow_id, title, graph_revision, strokes_json, next_run_number, created_at, updated_at)
     VALUES ('wf-1', 'Workflow Acme', 2, '[]', 2, ?, ?)`,
  ).run(NOW, NOW);
  const nodes: [string, number, string, string | null][] = [
    ["agent-1", 0, "agent", "agent-1"],
    ["trigger-1", 1, "trigger", null],
    ["shape-1", 2, "shape", null],
    ["text-1", 3, "text", null],
  ];
  for (const [nodeId, position, kind, agentId] of nodes) {
    db.prepare(
      `INSERT INTO workflow_nodes
        (workflow_id, node_id, position, kind, agent_id, x, y, width, height, font, locked, fields_json, schedule_json)
       VALUES ('wf-1', ?, ?, ?, ?, 60, 60, NULL, NULL, NULL, 0, '{}', NULL)`,
    ).run(nodeId, position, kind, agentId);
  }
  db.prepare(
    `INSERT INTO workflow_edges (workflow_id, edge_id, position, from_node_id, to_node_id, port_type, branch)
     VALUES ('wf-1', 'edge-1', 0, 'trigger-1', 'agent-1', 'text', NULL)`,
  ).run();
  db.prepare(
    `INSERT INTO workflow_versions (version_id, workflow_id, graph_revision, kind, graph_json, created_at)
     VALUES ('ver-1', 'wf-1', 1, 'auto', '{"nodes":[],"edges":[],"strokes":[]}', ?)`,
  ).run(NOW);
  db.prepare(
    `INSERT INTO workflow_triggers (workflow_id, node_id, kind, timezone, schedule_json, next_due_at, updated_at)
     VALUES ('wf-1', 'trigger-1', 'manual', NULL, NULL, NULL, ?)`,
  ).run(NOW);
  db.prepare(
    `INSERT INTO workflow_runs
      (run_id, workflow_id, number, trigger_node_id, from_node_id, source, scheduled_for, idempotency_key,
       graph_revision, graph_json, payload, status, error, started_at, ended_at, updated_at)
     VALUES ('run-1', 'wf-1', 1, 'trigger-1', NULL, 'manual', NULL, 'req-1',
       1, '{"nodes":[],"edges":[],"strokes":[]}', '', 'done', NULL, ?, ?, ?)`,
  ).run(NOW, NOW, NOW);
  db.prepare(
    `INSERT INTO workflow_steps
      (step_id, workflow_id, run_id, node_id, attempt, request_id, kind, agent_id, status,
       delivery_id, turn_id, input, output, branch, error, started_at, ended_at, created_at, updated_at)
     VALUES ('step-1', 'wf-1', 'run-1', 'agent-1', 1, 'req-1', 'agent', 'agent-1', 'done',
       NULL, NULL, '', 'Done.', NULL, NULL, ?, ?, ?, ?)`,
  ).run(NOW, NOW, NOW, NOW);
}

function insertTaskNode(db: DatabaseSync): void {
  db.prepare(
    `INSERT INTO workflow_nodes
      (workflow_id, node_id, position, kind, agent_id, x, y, width, height, font, locked, fields_json, schedule_json)
     VALUES ('wf-1', 'task-1', 4, 'task', 'agent-1', 60, 380, 304, 176, NULL, 0,
       '{"taskId":"task-1","agentId":"agent-1","title":"Write the brief","status":"running","error":""}', NULL)`,
  ).run();
}

function insertTaskStep(db: DatabaseSync): void {
  db.prepare(
    `INSERT INTO workflow_steps
      (step_id, workflow_id, run_id, node_id, attempt, request_id, kind, agent_id, status,
       delivery_id, turn_id, input, output, branch, error, started_at, ended_at, created_at, updated_at)
     VALUES ('step-2', 'wf-1', 'run-1', 'task-1', 1, 'req-2', 'task', 'agent-1', 'done',
       NULL, NULL, '', 'Write the brief', NULL, NULL, ?, ?, ?, ?)`,
  ).run(NOW, NOW, NOW, NOW);
}

describe("Workflow task kind migration", () => {
  it.each(Array.from({ length: 31 }, (_, index) => index + 46))(
    "preserves every workflow row from released schema %i",
    (version) => {
      const db = databaseAt(version);
      seed(db);
      const before = workflowContents(db);
      migrateOpenBotDatabase(db);
      expect(workflowContents(db)).toEqual(before);
      expectHealthy(db);
    },
  );

  it("preserves every row of a database at version 76, and starts with no task row", () => {
    const db = databaseAt(76);
    seed(db);
    const before = contents(db);
    migrateOpenBotDatabase(db);
    expect(contents(db)).toEqual(before);
    expect(db.prepare("SELECT COUNT(*) AS n FROM workflow_nodes WHERE kind = 'task'").get()).toEqual({ n: 0 });
    expectHealthy(db);
  });

  it("refuses a task node and step before the upgrade, and accepts them after it", () => {
    const db = databaseAt(76);
    seed(db);
    expect(() => insertTaskNode(db)).toThrow();
    expect(() => insertTaskStep(db)).toThrow();
    migrateOpenBotDatabase(db);
    insertTaskNode(db);
    insertTaskStep(db);
    expect(db.prepare("SELECT kind FROM workflow_nodes WHERE node_id = 'task-1'").get()).toEqual({ kind: "task" });
    expect(db.prepare("SELECT kind FROM workflow_steps WHERE step_id = 'step-2'").get()).toEqual({ kind: "task" });
    expectHealthy(db);
  });

  it("rolls back the tables and the marker after a late failure, then retries", () => {
    const db = databaseAt(76);
    seed(db);
    const before = contents(db);
    db.exec(`CREATE TEMP TRIGGER fail_marker BEFORE INSERT ON schema_migrations WHEN new.version=77
      BEGIN SELECT RAISE(ABORT, 'late failure'); END;`);
    expect(() => migrateOpenBotDatabase(db)).toThrow("migration to version 77 failed");
    expect(contents(db)).toEqual(before);
    expect(db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name LIKE 'workflow_%_v77'").get()).toBe(
      undefined,
    );
    expect(db.prepare("SELECT version FROM schema_migrations WHERE version=77").all()).toEqual([]);
    expect(db.prepare("PRAGMA foreign_keys").get()).toEqual({ foreign_keys: 1 });
    db.exec("DROP TRIGGER fail_marker");
    migrateOpenBotDatabase(db);
    expect(contents(db)).toEqual(before);
    expectHealthy(db);
  });

  it("rejects newer and incomplete migration histories before it rebuilds the tables", () => {
    const db = databaseAt(76);
    seed(db);
    const before = contents(db);
    db.exec("INSERT INTO schema_migrations VALUES(79,'now')");
    expect(() => migrateOpenBotDatabase(db)).toThrow("newer than this application supports");
    db.exec("DELETE FROM schema_migrations WHERE version=79; DELETE FROM schema_migrations WHERE version=20");
    expect(() => migrateOpenBotDatabase(db)).toThrow("missing version 20");
    expect(contents(db)).toEqual(before);
  });
});
