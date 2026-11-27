import type { DatabaseSync } from "node:sqlite";
import type { OpenBotMigration } from "./migration";
import { isDynamicRecord } from "./runtime-values";

// Migration 68 adds the CEO contract record of a company: the agent contracted as CEO, the
// provider and model applied to that CEO, and who contracted them and when (D2, desain 8.4).
// Five nullable columns with no default, so no rebuild, no foreign-key pause and no vacuum.
// A company written before it reads every contract column as NULL, which B1 reads as "setup
// not complete". A development profile that ran this version before it shipped has the columns
// already.
export const V68_CEO_CONTRACT_COLUMN_SQL = [
  "ceo_agent_id TEXT",
  "ceo_provider TEXT",
  "ceo_model TEXT",
  "ceo_contracted_at TEXT",
  "ceo_contracted_by TEXT",
] as const;

function addCeoContract(db: DatabaseSync): void {
  const columns = db.prepare("PRAGMA table_info(company)").all();
  for (const columnSql of V68_CEO_CONTRACT_COLUMN_SQL) {
    const name = columnSql.split(" ")[0];
    if (columns.some((column) => isDynamicRecord(column) && column.name === name)) continue;
    db.exec(`ALTER TABLE company ADD COLUMN ${columnSql}`);
  }
}

export const migration: OpenBotMigration = {
  version: 68,
  name: "ceo-contract",
  // Adds five nullable columns with no default to one table: no rebuild, so no foreign-key pause
  // and no vacuum. Every company row written before it keeps no contract, which reads as NULL.
  up: addCeoContract,
};
