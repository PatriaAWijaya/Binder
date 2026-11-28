import type { OpenBotMigration } from "./migration";

// Shared by migration v70 and the migration tests. IF NOT EXISTS, because this text is both the
// migration and the tail of the latest schema.
//
// One row per agent execution (Q12-(a)): one run is one execution of one agent for one user
// command, with one final result. A turn is a part of a run, not a run itself, so the run is
// keyed by the mailbox delivery that the execution runs, not by a turn.
//
// - `id` is the run id, a fresh UUID per execution span.
// - `agent_id` is the agent that ran. It is plain text, not a foreign key: there is no parent
//   table for agents in this database.
// - `task_id` is the task the run worked on, or NULL for the agent's own chat, a channel, or an
//   external conversation.
// - `delivery_id` is the mailbox delivery the run records. One delivery usually has one run; a
//   delivery that a completed run requeued for background work gets a second span, so this is
//   not unique. The open run of a delivery is the row with `completed_at IS NULL`.
// - `status` is `running` while the run is open, then `succeeded`, `failed`, or `other`.
//   `failed` is a run that was executed and then errored mid-execution; `other` is what is
//   outside direct control (Q12-(c)): a command that never got executed at all, one interrupted
//   from outside, or one pending on a third party.
// - `started_at` / `completed_at` are ISO timestamps; `duration_ms` is the finished run's
//   length in milliseconds, NULL while it runs.
// - `summary` is a short excerpt of the agent's final answer, or NULL when there is none.
// - `error` is the redacted failure text, or NULL when the run did not fail.
//
// Impact: this migration only adds one table and two indexes, and seeds no row, so no
// foreign-key pause and no vacuum. Every table starts empty: recording is forward-only
// (Q12-(b)), so no history is backfilled. A database that an older release opens refuses it
// (`NewerDatabaseError`), because the older release does not know version 70.
export const AGENT_RUNS_SCHEMA_SQL = `
  CREATE TABLE IF NOT EXISTS agent_runs (
    id TEXT NOT NULL PRIMARY KEY,
    agent_id TEXT NOT NULL,
    task_id TEXT,
    delivery_id TEXT NOT NULL,
    status TEXT NOT NULL CHECK(status IN ('running', 'succeeded', 'failed', 'other')),
    started_at TEXT NOT NULL,
    completed_at TEXT,
    duration_ms INTEGER,
    summary TEXT,
    error TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS agent_runs_agent ON agent_runs(agent_id, started_at DESC, id);
  CREATE INDEX IF NOT EXISTS agent_runs_delivery ON agent_runs(delivery_id, completed_at);
`;

/** The runs table right after migration 70, for the migration tests of earlier versions. */
export const AGENT_RUNS_TABLES_AFTER_MIGRATION: Record<string, never[]> = {
  agent_runs: [],
};

export const migration: OpenBotMigration = {
  version: 70,
  name: "agent-runs",
  // Only creates one table and two indexes, and seeds no row, so no foreign-key pause and no
  // vacuum. No run was recorded before it, so the table starts empty; recording starts with
  // the first execution after the upgrade.
  up: (db) => db.exec(AGENT_RUNS_SCHEMA_SQL),
};
