import type { DatabaseSync } from "node:sqlite";
import type { OpenBotMigration } from "./migration";
import { isDynamicRecord } from "./runtime-values";

// Migration 76 (§26, divisi tanpa model): the model the CEO recommends for one analysed
// division, beside the skill, application and plugin recommendations of migration 75.
//
// - `org_analysis_division.recommended_provider` / `recommended_model` hold the provider
//   and model the CEO recommends the division head uses (`provider/model`, each nullable).
//   Both are NULL until the CEO recommends one: an analysis made before it recommends
//   nothing, and the division proposal then carries no model until the user picks one.
//   There is NO unique constraint on either column: one model may serve several divisions.
// - The recommendation must differ from the CEO model (D29): the check runs at proposal
//   time and at decision time, not in this migration, so a hand-edited row never breaks
//   the upgrade.
//
// Both columns are nullable with no default, so no rebuild, no foreign-key pause and
// no vacuum. A database that ran this version before it shipped has the columns already.
export const V76_DIVISION_MODEL_RECOMMENDATION_COLUMN_SQL = [
  "recommended_provider TEXT",
  "recommended_model TEXT",
] as const;

function addColumns(db: DatabaseSync, table: string, columns: readonly string[]): void {
  const existing = db.prepare(`PRAGMA table_info(${table})`).all();
  for (const columnSql of columns) {
    const name = columnSql.split(" ")[0];
    if (existing.some((column) => isDynamicRecord(column) && column.name === name)) continue;
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${columnSql}`);
  }
}

export const migration: OpenBotMigration = {
  version: 76,
  name: "division-model-recommendation",
  // Only adds two nullable columns with no default to one table, and seeds no row, so no
  // foreign-key pause and no vacuum. Every analysed division written before it keeps no
  // recommended model, which reads as NULL.
  up: (db) => {
    addColumns(db, "org_analysis_division", V76_DIVISION_MODEL_RECOMMENDATION_COLUMN_SQL);
  },
};
