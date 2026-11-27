import type { DatabaseSync } from "node:sqlite";
import type { OpenBotMigration } from "./migration";
import { isDynamicRecord } from "./runtime-values";

// Migration 67 adds the human role of a membership row: the Paperclip human role (`owner`,
// `admin`, `operator`, `viewer`) that owns the grant preset of the member (D15, D23). It is NOT
// the server access role (`owner`, `admin`, `member` of the TeamStore) and NOT the organisation
// role (`org_role`): the server role stays in the TeamStore, the organisation role stays in
// `org_role`, and this column is the role the invite granted, stored so a later member edit
// resynchronises the grants to the preset of the role that is stored, never to the server role.
// A development profile that ran this version before it shipped has the column already.
export const V67_HUMAN_ROLE_COLUMN_SQL = `human_role TEXT CHECK(human_role IS NULL OR human_role IN ('owner', 'admin', 'operator', 'viewer'))`;

function addHumanRole(db: DatabaseSync): void {
  const columns = db.prepare("PRAGMA table_info(company_membership)").all();
  if (columns.some((column) => isDynamicRecord(column) && column.name === "human_role")) return;
  db.exec(`ALTER TABLE company_membership ADD COLUMN ${V67_HUMAN_ROLE_COLUMN_SQL}`);
}

export const migration: OpenBotMigration = {
  version: 67,
  name: "human-role",
  // Adds one nullable column with no default to one table: no rebuild, so no foreign-key pause
  // and no vacuum. Every membership row written before it keeps no human role, which reads as
  // NULL: the service leaves such a member's grants exactly as they are.
  up: addHumanRole,
};
