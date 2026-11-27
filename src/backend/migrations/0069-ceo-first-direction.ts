import type { DatabaseSync } from "node:sqlite";
import type { OpenBotMigration } from "./migration";
import { isDynamicRecord } from "./runtime-values";

// Migration 69 adds the CEO first-direction answer of a company: what the user chose on the
// first-direction card in the CEO chat (`interview`, `task`, or `dismissed`), and when. Two
// nullable columns with no default, so no rebuild, no foreign-key pause and no vacuum. A
// company written before it reads both columns as NULL, which B6 reads as "no direction yet".
// A development profile that ran this version before it shipped has the columns already.
export const V69_CEO_FIRST_DIRECTION_COLUMN_SQL = [
  "ceo_first_direction TEXT",
  "ceo_first_direction_at TEXT",
] as const;

function addCeoFirstDirection(db: DatabaseSync): void {
  const columns = db.prepare("PRAGMA table_info(company)").all();
  for (const columnSql of V69_CEO_FIRST_DIRECTION_COLUMN_SQL) {
    const name = columnSql.split(" ")[0];
    if (columns.some((column) => isDynamicRecord(column) && column.name === name)) continue;
    db.exec(`ALTER TABLE company ADD COLUMN ${columnSql}`);
  }
}

export const migration: OpenBotMigration = {
  version: 69,
  name: "ceo-first-direction",
  // Adds two nullable columns with no default to one table: no rebuild, so no foreign-key pause
  // and no vacuum. Every company row written before it keeps no direction, which reads as NULL.
  up: addCeoFirstDirection,
};
