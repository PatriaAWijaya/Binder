// The CRM job queue in the main process. Jobs wait in scrape_jobs and the
// Python worker runner claims them one by one. This module only queues a job
// and reads the queue status. It never runs a job and never sends a message.
// SQL is fixed here. Values are bound parameters. The payload stays in the
// database and never crosses IPC.

import type {
  CrmJobCounts,
  CrmJobKind,
  CrmJobReason,
  CrmJobRow,
  CrmJobState,
  CrmJobsStatus,
} from "@openbot/contracts/ipc";
import type { DynamicRecord } from "@openbot/contracts/runtime-values";

export type CrmJobQuery = (sql: string, params: readonly unknown[]) => Promise<readonly DynamicRecord[]>;
export type CrmJobExecute = CrmJobQuery;

export const CRM_JOB_KINDS: readonly CrmJobKind[] = [
  "segment",
  "score-tag",
  "draft-followup",
  "campaign-run",
  "import-csv",
  "scrape-contract",
  "whatsapp-dispatch",
  "scrape",
  "enrichment",
];

const JOB_REASON_LIST: readonly CrmJobReason[] = [
  "scrape_awaiting_verdict",
  "enrichment_awaiting_verdict",
  "dispatch_refused_empty_allowlist",
  "dispatch_via_main_only",
  "lead_held",
  "lead_blocked",
  "lead_not_found",
  "campaign_not_found",
  "campaign_has_no_segment",
  "invalid_input",
  "invalid_csv",
  "too_many",
  "unknown_source",
  "unknown_job",
  "job_timeout",
  "job_claim_lost",
  "worker_interrupted",
  "gateway_unavailable",
  "internal_error",
  "unknown",
];
const JOB_REASONS: ReadonlyMap<string, CrmJobReason> = new Map(JOB_REASON_LIST.map((reason) => [reason, reason]));
const JOB_KIND_MAP: ReadonlyMap<string, CrmJobKind> = new Map(CRM_JOB_KINDS.map((kind) => [kind, kind]));

const JOB_STATES: readonly CrmJobState[] = ["antre", "berjalan", "jeda", "selesai", "gagal", "dibatalkan"];
const JOB_STATE_MAP: ReadonlyMap<string, CrmJobState> = new Map(JOB_STATES.map((state) => [state, state]));

const MAX_PAYLOAD_BYTES = 256 * 1024;

export type CrmEnqueueResult =
  | { ok: true; jobId: string; status: "antre" }
  | { ok: false; error: "inactive" | "invalid_input" | "unknown_job" };

export function emptyCrmJobsStatus(state: "inactive" | "failed"): CrmJobsStatus {
  return {
    state,
    jobs: [],
    counts: { antre: 0, berjalan: 0, jeda: 0, selesai: 0, gagal: 0, dibatalkan: 0, total: 0 },
  };
}

/**
 * Queues one job for the worker runner. The kind must be known and the
 * payload must fit the bound. The stored source names where the job came
 * from. Nothing runs here.
 */
export async function enqueueCrmJob(
  execute: CrmJobExecute,
  job: { kind: string; readonly [key: string]: unknown },
): Promise<CrmEnqueueResult> {
  const kind = job.kind;
  if (typeof kind !== "string" || !JOB_KIND_MAP.has(kind)) {
    return { ok: false, error: "unknown_job" };
  }
  const { kind: _kind, ...payload } = job;
  const payloadJson = JSON.stringify(payload);
  if (payloadJson.length > MAX_PAYLOAD_BYTES) return { ok: false, error: "invalid_input" };
  const source =
    typeof payload.source === "string" && payload.source.length <= 50
      ? payload.source
      : typeof payload.sumber === "string" && payload.sumber.length <= 50
        ? payload.sumber
        : "worker";
  const rows = await execute(
    "INSERT INTO scrape_jobs (job_jenis, sumber, mode, parameter, status) " +
      "VALUES ($1, $2, 'antre-runner', $3::jsonb, 'antre') RETURNING id::text AS id",
    [kind, source, payloadJson],
  );
  const id = rows[0]?.id;
  if (typeof id !== "string" || id.length === 0) return { ok: false, error: "invalid_input" };
  return { ok: true, jobId: id, status: "antre" };
}

function toCount(value: unknown): number {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isInteger(n) && n >= 0 ? n : 0;
}

function toIso(value: unknown): string | null {
  if (typeof value !== "string" || value.length === 0) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function toReason(value: unknown): CrmJobReason | null {
  if (value === null || value === undefined) return null;
  return (typeof value === "string" ? JOB_REASONS.get(value) : undefined) ?? "unknown";
}

/** The newest 20 jobs and the counts per state. No payload crosses. */
export async function readCrmJobsStatus(query: CrmJobQuery): Promise<CrmJobsStatus> {
  const countRows = await query("SELECT status, count(*)::int AS n FROM scrape_jobs GROUP BY status", []);
  const counts: CrmJobCounts = { antre: 0, berjalan: 0, jeda: 0, selesai: 0, gagal: 0, dibatalkan: 0, total: 0 };
  for (const row of countRows) {
    const state = typeof row.status === "string" ? JOB_STATE_MAP.get(row.status) : undefined;
    if (state) counts[state] = toCount(row.n);
  }
  counts.total = JOB_STATES.reduce((sum, state) => sum + counts[state], 0);

  const rows = await query(
    "SELECT id::text AS id, job_jenis, status, galat, " +
      "coalesce((progres->>'attempts')::int, 0) AS attempts, " +
      "dibuat::text AS dibuat, selesai::text AS selesai " +
      "FROM scrape_jobs ORDER BY urutan DESC LIMIT 20",
    [],
  );
  const jobs: CrmJobRow[] = [];
  for (const row of rows) {
    const kind = typeof row.job_jenis === "string" ? JOB_KIND_MAP.get(row.job_jenis) : undefined;
    const state = typeof row.status === "string" ? JOB_STATE_MAP.get(row.status) : undefined;
    const createdAt = toIso(row.dibuat);
    if (typeof row.id !== "string" || createdAt === null) continue;
    if (!kind || !state) continue;
    jobs.push({
      id: row.id,
      kind,
      state,
      reason: toReason(row.galat),
      attempts: Math.min(toCount(row.attempts), 100),
      createdAt,
      finishedAt: toIso(row.selesai),
    });
  }
  return { state: "active", jobs, counts };
}
