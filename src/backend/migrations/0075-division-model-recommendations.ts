import type { DatabaseSync } from "node:sqlite";
import type { OpenBotMigration } from "./migration";
import { isDynamicRecord } from "./runtime-values";

// Migration 75 (T4, Temuan 4): the model of a division, and the skills, applications and
// plugins the CEO recommends for it.
//
// - `division.model_provider` / `division.model_model` hold the model linked to a division
//   (`provider/model`, each nullable). Both are NULL until the user links one: a division
//   made before it has no model, and the dashboard offers the link. There is NO unique
//   constraint on either column: one model may serve several divisions (Patria, Temuan 4).
// - `org_analysis_division.recommended_skills` / `recommended_apps` / `recommended_plugins`
//   hold the CEO recommendations for one analysed division as JSON arrays of text (skill
//   slugs from the Marketplace catalogue, application and plugin names). NULL reads as
//   "the CEO recommended nothing", the same as an empty list.
//
// All five columns are nullable with no default, so no rebuild, no foreign-key pause and
// no vacuum. A database that ran this version before it shipped has the columns already.
export const V75_DIVISION_MODEL_COLUMN_SQL = ["model_provider TEXT", "model_model TEXT"] as const;
export const V75_ANALYSIS_RECOMMENDATION_COLUMN_SQL = [
  "recommended_skills TEXT",
  "recommended_apps TEXT",
  "recommended_plugins TEXT",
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
  version: 75,
  name: "division-model-recommendations",
  // Only adds five nullable columns with no default to two tables, and seeds no row, so no
  // foreign-key pause and no vacuum. Every division written before it keeps no model, and
  // every analysed division keeps no recommendations, which both read as NULL.
  up: (db) => {
    addColumns(db, "division", V75_DIVISION_MODEL_COLUMN_SQL);
    addColumns(db, "org_analysis_division", V75_ANALYSIS_RECOMMENDATION_COLUMN_SQL);
  },
};
