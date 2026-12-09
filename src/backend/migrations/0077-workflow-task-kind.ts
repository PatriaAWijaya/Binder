import type { DatabaseSync } from "node:sqlite";
import type { OpenBotMigration } from "./migration";

// Migration v77: the `task` node kind of the company workflow mirror (W3, K2 option B).
// The text below is the migration; do not edit it after release.
//
// `workflow_nodes` and `workflow_steps` both check their `kind` against a fixed list.
// SQLite cannot change a CHECK in place, so the migration rebuilds both tables, as
// migrations 50, 52 and 53 did; their rows keep their ids, so the edges, triggers,
// runs and output deliveries that point to them stay as they are. Every row is copied
// whole: no column is added, removed or changed, only `'task'` joins the kind lists.
// A node of kind `task` mirrors one `AgentTask` of the company workflow; a step of
// kind `task` is the step a run records for it.
export const V77_WORKFLOW_NODE_KIND_SQL =
  "kind TEXT NOT NULL CHECK(kind IN ('text', 'prompt', 'asset', 'llm', 'agent', 'image', 'trigger', 'condition',\n      'approval', 'output', 'note', 'shape', 'task')),";
export const V77_WORKFLOW_STEP_KIND_SQL =
  "kind TEXT NOT NULL CHECK(kind IN ('prompt', 'asset', 'llm', 'agent', 'image', 'trigger', 'condition', 'approval',\n      'output', 'task')),";

const V77_WORKFLOW_NODE_INDEXES_SQL = `
  CREATE INDEX IF NOT EXISTS workflow_nodes_agent ON workflow_nodes(agent_id) WHERE agent_id IS NOT NULL;
`;

const V77_WORKFLOW_STEP_INDEXES_SQL = `
  CREATE UNIQUE INDEX IF NOT EXISTS workflow_steps_attempt
    ON workflow_steps(run_id, node_id, attempt) WHERE run_id IS NOT NULL;
  CREATE UNIQUE INDEX IF NOT EXISTS workflow_steps_delivery
    ON workflow_steps(delivery_id) WHERE delivery_id IS NOT NULL;
  CREATE INDEX IF NOT EXISTS workflow_steps_solo
    ON workflow_steps(workflow_id, created_at DESC, step_id) WHERE run_id IS NULL;
  CREATE INDEX IF NOT EXISTS workflow_steps_open
    ON workflow_steps(status) WHERE status IN ('running', 'approval');
  CREATE INDEX IF NOT EXISTS workflow_steps_agent ON workflow_steps(agent_id) WHERE agent_id IS NOT NULL;
`;

/**
 * Migration 77. The caller pauses foreign keys: the old tables are dropped while edges
 * and triggers point to their nodes and output deliveries point to their steps, and the
 * new ones take their names and every row id.
 */
function addTaskWorkflowKind(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE workflow_nodes_v77 (
      workflow_id TEXT NOT NULL REFERENCES workflows(workflow_id) ON DELETE CASCADE,
      node_id TEXT NOT NULL,
      position INTEGER NOT NULL CHECK(position >= 0),
      ${V77_WORKFLOW_NODE_KIND_SQL}
      agent_id TEXT,
      x REAL NOT NULL,
      y REAL NOT NULL,
      width REAL,
      height REAL,
      font REAL,
      locked INTEGER NOT NULL DEFAULT 0 CHECK(locked IN (0, 1)),
      fields_json TEXT NOT NULL CHECK(json_valid(fields_json)),
      schedule_json TEXT CHECK(schedule_json IS NULL OR (kind = 'trigger' AND json_valid(schedule_json))),
      PRIMARY KEY(workflow_id, node_id)
    );
    INSERT INTO workflow_nodes_v77 (
      workflow_id, node_id, position, kind, agent_id, x, y, width, height, font, locked,
      fields_json, schedule_json
    ) SELECT
      workflow_id, node_id, position, kind, agent_id, x, y, width, height, font, locked,
      fields_json, schedule_json
    FROM workflow_nodes;
    DROP TABLE workflow_nodes;
    ALTER TABLE workflow_nodes_v77 RENAME TO workflow_nodes;
  `);
  db.exec(V77_WORKFLOW_NODE_INDEXES_SQL);
  db.exec(`
    CREATE TABLE workflow_steps_v77 (
      step_id TEXT PRIMARY KEY,
      workflow_id TEXT NOT NULL REFERENCES workflows(workflow_id) ON DELETE CASCADE,
      run_id TEXT REFERENCES workflow_runs(run_id) ON DELETE CASCADE,
      node_id TEXT NOT NULL,
      attempt INTEGER NOT NULL CHECK(attempt >= 1),
      request_id TEXT NOT NULL,
      ${V77_WORKFLOW_STEP_KIND_SQL}
      agent_id TEXT,
      status TEXT NOT NULL CHECK(status IN ('running', 'approval', 'done', 'failed', 'stopped', 'skipped')),
      delivery_id TEXT,
      turn_id TEXT,
      input TEXT NOT NULL DEFAULT '',
      output TEXT,
      branch TEXT CHECK(branch IS NULL OR branch IN ('yes', 'no')),
      error TEXT,
      started_at TEXT,
      ended_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE(workflow_id, request_id)
    );
    INSERT INTO workflow_steps_v77 (
      step_id, workflow_id, run_id, node_id, attempt, request_id, kind, agent_id, status,
      delivery_id, turn_id, input, output, branch, error, started_at, ended_at, created_at, updated_at
    ) SELECT
      step_id, workflow_id, run_id, node_id, attempt, request_id, kind, agent_id, status,
      delivery_id, turn_id, input, output, branch, error, started_at, ended_at, created_at, updated_at
    FROM workflow_steps;
    DROP TABLE workflow_steps;
    ALTER TABLE workflow_steps_v77 RENAME TO workflow_steps;
  `);
  db.exec(V77_WORKFLOW_STEP_INDEXES_SQL);
}

export const migration: OpenBotMigration = {
  version: 77,
  name: "workflow-task-kind",
  // Rebuilds the node and step tables to add the `task` kind to their CHECK lists, as
  // migrations 50, 52 and 53 did, so foreign keys pause and row ids do not change. Few
  // rows, so no vacuum. No column is added.
  disableForeignKeys: true,
  up: addTaskWorkflowKind,
};
