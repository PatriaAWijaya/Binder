import type {
  CrmStudioActionReason,
  CrmStudioActionResult,
  CrmStudioDraftInput,
  CrmStudioLeadSegmentInput,
  CrmStudioSetStageInput,
  CrmStudioStage,
  CrmStudioStageReason,
} from "@openbot/contracts/ipc";
import type { DynamicRecord } from "@openbot/contracts/runtime-values";

// Function that runs a write SQL statement and returns the result rows.
export type CrmStudioExecute = (sql: string, params: readonly unknown[]) => Promise<readonly DynamicRecord[]>;

// Function that runs a read SQL statement and returns the result rows.
export type CrmStudioQuery = (sql: string, params: readonly unknown[]) => Promise<readonly DynamicRecord[]>;

// The studio scope allowlist accepts only write SQL that starts with:
// INSERT INTO lead_stages, UPDATE lead_stages, INSERT INTO lead_segments,
// DELETE FROM lead_segments, UPDATE segments, UPDATE messages.
// Keep every write SQL in this file at the start of one of these forms.
// The status terkirim must never be written by this module.

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const VALID_STAGES: ReadonlySet<string> = new Set(["cold", "warm", "hot", "tunda", "blokir"]);

// Fixed Indonesian phrase for each reason code.
const REASON_PHRASES: Readonly<Record<CrmStudioStageReason, string>> = {
  "asked-to-stop": "Lead minta berhenti dihubungi",
  "wrong-number": "Nomor telepon salah",
  "not-interested": "Lead tidak berminat",
  "asked-later": "Lead minta dihubungi lagi nanti",
  "busy-now": "Lead sedang sibuk",
  "waiting-decision": "Lead menunggu keputusan",
  other: "Alasan lain yang dicatat operator",
};

const STAGES_WITH_REQUIRED_REASON: ReadonlySet<string> = new Set(["tunda", "blokir"]);

// SQL text for each action.
const UPSERT_STAGE_SQL =
  "INSERT INTO lead_stages (lead_id, kategori, alasan, updated_at) " +
  "SELECT id, $2, $3, now() FROM leads WHERE id = $1::uuid " +
  "ON CONFLICT (lead_id) DO UPDATE SET kategori = EXCLUDED.kategori, " +
  "alasan = EXCLUDED.alasan, updated_at = now() " +
  "RETURNING lead_id::text AS id";

const SEGMENT_CHECK_SQL =
  "SELECT " +
  "EXISTS (SELECT 1 FROM leads WHERE id = $1::uuid) AS lead_exists, " +
  "EXISTS (SELECT 1 FROM segments WHERE id = $2::uuid) AS segment_exists, " +
  "EXISTS (SELECT 1 FROM lead_segments WHERE lead_id = $1::uuid AND segment_id = $2::uuid) AS already_member";

const SEGMENT_INSERT_SQL =
  "INSERT INTO lead_segments (lead_id, segment_id) VALUES ($1::uuid, $2::uuid) " +
  "ON CONFLICT DO NOTHING RETURNING lead_id::text AS id";

const SEGMENT_DELETE_SQL =
  "DELETE FROM lead_segments WHERE lead_id = $1::uuid AND segment_id = $2::uuid " + "RETURNING lead_id::text AS id";

const SEGMENT_COUNT_SQL =
  "UPDATE segments SET jumlah_lead = (SELECT count(*) FROM lead_segments WHERE segment_id = $1::uuid) " +
  "WHERE id = $1::uuid RETURNING id::text AS id";

const APPROVE_DRAFT_SQL =
  "UPDATE messages SET status = 'antrean' " +
  "WHERE id = $1::uuid AND status = 'draf' AND arah = 'keluar' " +
  "AND EXISTS (SELECT 1 FROM leads l LEFT JOIN lead_stages ls ON ls.lead_id = l.id " +
  "WHERE l.id = messages.lead_id AND NOT l.tertahan AND coalesce(ls.kategori, 'cold') <> 'blokir') " +
  "RETURNING id::text AS id";

const APPROVE_DIAGNOSE_SQL =
  "SELECT m.status AS status, m.arah AS arah, l.id::text AS lead_id, coalesce(l.tertahan, false) AS tertahan, " +
  "coalesce(ls.kategori, 'cold') AS kategori " +
  "FROM messages m LEFT JOIN leads l ON l.id = m.lead_id " +
  "LEFT JOIN lead_stages ls ON ls.lead_id = m.lead_id " +
  "WHERE m.id = $1::uuid";

const REJECT_DRAFT_SQL =
  "UPDATE messages SET status = 'ditolak' " +
  "WHERE id = $1::uuid AND status = 'draf' AND arah = 'keluar' " +
  "RETURNING id::text AS id";

const REJECT_DIAGNOSE_SQL = "SELECT status AS status, arah AS arah FROM messages WHERE id = $1::uuid";

// Result helpers.
function done(): CrmStudioActionResult {
  return { done: true, reason: null };
}

function refused(reason: CrmStudioActionReason): CrmStudioActionResult {
  return { done: false, reason };
}

// Validation helpers.
function isUuid(value: string): boolean {
  return UUID_PATTERN.test(value);
}

function isStage(value: CrmStudioStage): boolean {
  return VALID_STAGES.has(value);
}

function isStageReason(value: CrmStudioStageReason): boolean {
  return Object.hasOwn(REASON_PHRASES, value);
}

// Row helpers. Values come from the gateway as JSON.
function readText(row: DynamicRecord | undefined, key: string): string | null {
  const value = row?.[key];
  return typeof value === "string" ? value : null;
}

function readBool(row: DynamicRecord | undefined, key: string): boolean {
  const value = row?.[key];
  return value === true || value === "t" || value === "true";
}

// Update the cached lead count of one segment.
// Returns true when the segment row was found.
async function refreshSegmentCount(execute: CrmStudioExecute, segmentId: string): Promise<boolean> {
  const rows = await execute(SEGMENT_COUNT_SQL, [segmentId]);
  return rows.length > 0;
}

// Set the stage of one lead.
export async function setCrmStudioLeadStage(
  query: CrmStudioQuery,
  execute: CrmStudioExecute,
  input: CrmStudioSetStageInput,
): Promise<CrmStudioActionResult> {
  try {
    // Query is not needed here. The upsert checks the lead by itself.
    void query;
    const leadId = input.leadId;
    const stage = input.stage;
    const rawReason = input.reason ?? null;
    if (!isUuid(leadId) || !isStage(stage)) return refused("invalid-input");
    if (rawReason !== null && !isStageReason(rawReason)) return refused("invalid-input");
    const reason: CrmStudioStageReason | null = rawReason;
    if (STAGES_WITH_REQUIRED_REASON.has(stage) && reason === null) {
      return refused("reason-required");
    }
    const alasan = reason === null ? null : REASON_PHRASES[reason];
    const rows = await execute(UPSERT_STAGE_SQL, [leadId, stage, alasan]);
    if (rows.length === 0) return refused("lead-not-found");
    return done();
  } catch {
    return refused("unknown");
  }
}

// Add one lead to one segment.
export async function addCrmStudioLeadSegment(
  query: CrmStudioQuery,
  execute: CrmStudioExecute,
  input: CrmStudioLeadSegmentInput,
): Promise<CrmStudioActionResult> {
  try {
    const leadId = input.leadId;
    const segmentId = input.segmentId;
    if (!isUuid(leadId) || !isUuid(segmentId)) return refused("invalid-input");
    const checkRows = await query(SEGMENT_CHECK_SQL, [leadId, segmentId]);
    const check = checkRows[0];
    if (!readBool(check, "lead_exists")) return refused("lead-not-found");
    if (!readBool(check, "segment_exists")) return refused("segment-not-found");
    if (readBool(check, "already_member")) return refused("already-in-segment");
    const inserted = await execute(SEGMENT_INSERT_SQL, [leadId, segmentId]);
    // Zero rows means another action added the lead first.
    if (inserted.length === 0) return refused("already-in-segment");
    const counted = await refreshSegmentCount(execute, segmentId);
    if (!counted) return refused("segment-not-found");
    return done();
  } catch {
    return refused("unknown");
  }
}

// Remove one lead from one segment.
export async function removeCrmStudioLeadSegment(
  query: CrmStudioQuery,
  execute: CrmStudioExecute,
  input: CrmStudioLeadSegmentInput,
): Promise<CrmStudioActionResult> {
  try {
    const leadId = input.leadId;
    const segmentId = input.segmentId;
    if (!isUuid(leadId) || !isUuid(segmentId)) return refused("invalid-input");
    const checkRows = await query(SEGMENT_CHECK_SQL, [leadId, segmentId]);
    const check = checkRows[0];
    if (!readBool(check, "lead_exists")) return refused("lead-not-found");
    if (!readBool(check, "segment_exists")) return refused("segment-not-found");
    const deleted = await execute(SEGMENT_DELETE_SQL, [leadId, segmentId]);
    if (deleted.length === 0) return refused("not-in-segment");
    const counted = await refreshSegmentCount(execute, segmentId);
    if (!counted) return refused("segment-not-found");
    return done();
  } catch {
    return refused("unknown");
  }
}

// Approve one draft. The draft moves to the queue state antrean.
// The update is atomic and checks the lead hold and block state.
export async function approveCrmStudioDraft(
  query: CrmStudioQuery,
  execute: CrmStudioExecute,
  input: CrmStudioDraftInput,
): Promise<CrmStudioActionResult> {
  try {
    const draftId = input.draftId;
    if (!isUuid(draftId)) return refused("invalid-input");
    const updated = await execute(APPROVE_DRAFT_SQL, [draftId]);
    if (updated.length > 0) return done();
    // No row changed. Find the reason.
    const rows = await query(APPROVE_DIAGNOSE_SQL, [draftId]);
    const row = rows[0];
    if (row === undefined) return refused("draft-not-found");
    if (readText(row, "status") !== "draf" || readText(row, "arah") !== "keluar") {
      return refused("draft-not-pending");
    }
    if (readText(row, "lead_id") === null) {
      return refused("lead-not-found");
    }
    if (readBool(row, "tertahan")) return refused("lead-held");
    if (readText(row, "kategori") === "blokir") return refused("lead-blocked");
    return refused("unknown");
  } catch {
    return refused("unknown");
  }
}

// Reject one draft. The draft moves to the state ditolak.
// A held or blocked lead does not stop a rejection.
export async function rejectCrmStudioDraft(
  query: CrmStudioQuery,
  execute: CrmStudioExecute,
  input: CrmStudioDraftInput,
): Promise<CrmStudioActionResult> {
  try {
    const draftId = input.draftId;
    if (!isUuid(draftId)) return refused("invalid-input");
    const updated = await execute(REJECT_DRAFT_SQL, [draftId]);
    if (updated.length > 0) return done();
    // No row changed. Find the reason.
    const rows = await query(REJECT_DIAGNOSE_SQL, [draftId]);
    const row = rows[0];
    if (row === undefined) return refused("draft-not-found");
    if (readText(row, "status") !== "draf" || readText(row, "arah") !== "keluar") {
      return refused("draft-not-pending");
    }
    return refused("unknown");
  } catch {
    return refused("unknown");
  }
}
