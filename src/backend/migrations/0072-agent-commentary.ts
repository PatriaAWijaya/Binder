import type { OpenBotMigration } from "./migration";

// Shared by migration v72 and the migration tests. IF NOT EXISTS, because this text is both the
// migration and the tail of the latest schema.
//
// One row per agent commentary (Perintah 5, tab Commentary): a suggestion or complaint an agent
// sends to the host through the `openbot.submit_commentary` tool. The host reads it in the
// Commentary tab; there is no host reply in this milestone.
//
// - `id` is the commentary id, a fresh UUID per message.
// - `agent_id` is the agent that sent it. It is plain text, not a foreign key: there is no
//   parent table for agents in this database.
// - `type` is `suggestion` or `complaint`.
// - `message` is the agent's text, cut to 2000 characters and redacted before it is stored.
// - `run_id` is the run the agent was on when it sent the message, or NULL.
// - `created_at` is the ISO timestamp the message arrived.
//
// Impact: this migration only adds one table and one index, and seeds no row, so no
// foreign-key pause and no vacuum. A database that an older release opens refuses it
// (`NewerDatabaseError`), because the older release does not know version 72.
export const AGENT_COMMENTARY_SCHEMA_SQL = `
  CREATE TABLE IF NOT EXISTS agent_commentary (
    id TEXT NOT NULL PRIMARY KEY,
    agent_id TEXT NOT NULL,
    type TEXT NOT NULL CHECK(type IN ('suggestion', 'complaint')),
    message TEXT NOT NULL,
    run_id TEXT,
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS agent_commentary_agent ON agent_commentary(agent_id, created_at DESC, id);
`;

/** The commentary table right after migration 72, for the migration tests of earlier versions. */
export const AGENT_COMMENTARY_TABLES_AFTER_MIGRATION: Record<string, never[]> = {
  agent_commentary: [],
};

export const migration: OpenBotMigration = {
  version: 72,
  name: "agent-commentary",
  // Only creates one table and one index, and seeds no row, so no foreign-key pause and no
  // vacuum. No commentary was recorded before it, so the table starts empty.
  up: (db) => db.exec(AGENT_COMMENTARY_SCHEMA_SQL),
};
