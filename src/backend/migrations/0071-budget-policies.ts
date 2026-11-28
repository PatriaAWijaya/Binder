import type { OpenBotMigration } from "./migration";

// Shared by migration v71 and the migration tests. IF NOT EXISTS, because this text is both the
// migration and the tail of the latest schema.
//
// One row per budget policy (Q11): a monthly hard-stop spend limit for one role scope of a
// company. The company monthly budget (`company.budget_monthly_cents`) is the derived total of
// these rows, never a separate limit above them.
//
// - `id` is the policy id, a fresh UUID per policy.
// - `scope_kind` is `ceo` (the CEO's own budget), `division-shared` (one budget shared by all
//   agents of one division), or `division-per-model` (one budget per model inside one division).
// - `scope_id` is the division id for the two division scopes, NULL for the CEO scope.
// - `model` is the provider/model pair (e.g. `opencode:claude-sonnet`) for `division-per-model`,
//   NULL otherwise.
// - `budget_monthly_cents` is the monthly budget in whole minor currency units (USD cents, the
//   same units as `company.budget_monthly_cents`); 0 means no limit.
// - `paused` is 1 while the hard stop holds the scope: no agent of the scope starts a turn.
//   `paused_at` is when the stop was set; `notified_at` is when the host was told, once, so the
//   notification is not repeated on every turn that ends.
// - `created_at` / `updated_at` are ISO timestamps.
//
// Impact: this migration only adds one table and one unique index, and seeds no row, so no
// foreign-key pause and no vacuum. A database that an older release opens refuses it
// (`NewerDatabaseError`), because the older release does not know version 71.
export const BUDGET_POLICIES_SCHEMA_SQL = `
  CREATE TABLE IF NOT EXISTS budget_policy (
    id TEXT NOT NULL PRIMARY KEY,
    scope_kind TEXT NOT NULL CHECK(scope_kind IN ('ceo', 'division-shared', 'division-per-model')),
    scope_id TEXT,
    model TEXT,
    budget_monthly_cents INTEGER NOT NULL DEFAULT 0 CHECK(budget_monthly_cents >= 0),
    paused INTEGER NOT NULL DEFAULT 0 CHECK(paused IN (0, 1)),
    paused_at TEXT,
    notified_at TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE UNIQUE INDEX IF NOT EXISTS budget_policy_scope ON budget_policy(scope_kind, scope_id, model);
`;

/** The policies table right after migration 71, for the migration tests of earlier versions. */
export const BUDGET_POLICIES_TABLES_AFTER_MIGRATION: Record<string, never[]> = {
  budget_policy: [],
};

export const migration: OpenBotMigration = {
  version: 71,
  name: "budget-policies",
  // Only creates one table and one index, and seeds no row, so no foreign-key pause and no
  // vacuum. No policy existed before it, so the table starts empty; the company total stays
  // what it was until the first policy is saved.
  up: (db) => db.exec(BUDGET_POLICIES_SCHEMA_SQL),
};
