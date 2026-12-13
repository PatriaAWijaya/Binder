// The 14 day Tunda sweep in the main process. This module only reads the
// honest counts and queues one sweep job. The worker runner runs the job
// on a schedule and after a manual press here. A due Tunda lead returns
// to Cold with the attention flag and one follow up draft that stops at
// draft. Held, blocked, and opt out leads are skipped and counted. Test
// mode sends nothing, so sent stays 0. SQL is fixed here. Values are
// bound parameters. No payload, token, or path crosses IPC.

import type { CrmJobState, CrmRunTundaSweepResult, CrmTundaSweepStatus } from "@openbot/contracts/ipc";
import { type DynamicRecord, isDynamicRecord } from "@openbot/contracts/runtime-values";
import type { CrmJobExecute, CrmJobQuery } from "./crm-jobs";

/** Days in Tunda before a lead returns to the follow up draft queue. */
export const CRM_TUNDA_SWEEP_DAYS = 14;

const OPTOUT_SQL = "EXISTS (SELECT 1 FROM messages o WHERE o.lead_id=l.id AND o.arah='masuk' AND o.intent='berhenti')";

// The pool is every Tunda lead plus blocked leads past 14 days, so the
// skipped blocked count names leads that stay blocked. Buckets partition
// the pool. Priority matches campaign batches: opt out, blocked, held.
// Due means updated_at plus 336 hours is at or before now, so exactly
// 14 days is due. Hours avoid a daylight saving shift in the session.
const COUNTS_SQL =
  "SELECT " +
  "(count(*) FILTER (WHERE kategori='tunda' AND NOT due))::int AS not_due, " +
  `(count(*) FILTER (WHERE due AND kategori='tunda' AND NOT optout AND NOT tertahan))::int AS due, ` +
  `(count(*) FILTER (WHERE due AND optout))::int AS skipped_optout, ` +
  `(count(*) FILTER (WHERE due AND NOT optout AND kategori='blokir'))::int AS skipped_blocked, ` +
  `(count(*) FILTER (WHERE due AND NOT optout AND kategori='tunda' AND tertahan))::int AS skipped_held ` +
  "FROM (SELECT ls.kategori AS kategori, l.tertahan AS tertahan, " +
  "(ls.updated_at + interval '336 hours' <= to_timestamp($1::double precision)) AS due, " +
  `${OPTOUT_SQL} AS optout ` +
  "FROM lead_stages ls JOIN leads l ON l.id=ls.lead_id " +
  "WHERE ls.kategori='tunda' OR (ls.kategori='blokir' " +
  "AND ls.updated_at + interval '336 hours' <= to_timestamp($1::double precision))) pool";

const LAST_SQL = "SELECT status, progres FROM scrape_jobs WHERE job_jenis='tunda-sweep' ORDER BY urutan DESC LIMIT 1";
const LAST_DONE_SQL =
  "SELECT progres FROM scrape_jobs WHERE job_jenis='tunda-sweep' AND status='selesai' " +
  "ORDER BY urutan DESC LIMIT 1";

// One statement queues at most one active sweep. A press while a sweep
// waits or runs queues nothing and says so. The statement starts with
// INSERT INTO scrape_jobs for the studio write allowlist.
const QUEUE_SQL =
  "INSERT INTO scrape_jobs (job_jenis, sumber, mode, parameter, status) " +
  "SELECT 'tunda-sweep', 'tunda', 'manual', " +
  "jsonb_build_object('origin', 'studio-tunda-sweep'), 'antre' " +
  "WHERE NOT EXISTS (SELECT 1 FROM scrape_jobs WHERE job_jenis='tunda-sweep' " +
  "AND status IN ('antre', 'berjalan', 'jeda')) RETURNING id::text AS id";

const JOB_STATES: readonly CrmJobState[] = ["antre", "berjalan", "jeda", "selesai", "gagal", "dibatalkan"];
const JOB_STATE_MAP: ReadonlyMap<string, CrmJobState> = new Map(JOB_STATES.map((state) => [state, state]));

function toCount(value: unknown): number {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isInteger(n) && n >= 0 ? Math.min(n, 1_000_000) : 0;
}

function toRecord(value: unknown): DynamicRecord {
  if (typeof value === "string") {
    try {
      return isDynamicRecord(JSON.parse(value)) ? JSON.parse(value) : {};
    } catch {
      return {};
    }
  }
  return isDynamicRecord(value) ? value : {};
}

export function emptyCrmTundaSweepStatus(state: "inactive" | "failed"): CrmTundaSweepStatus {
  return {
    state,
    notDue: 0,
    due: 0,
    drafted: 0,
    skippedHeld: 0,
    skippedBlocked: 0,
    skippedOptout: 0,
    sent: 0,
    lastState: null,
  };
}

/**
 * Honest sweep counts at the given epoch. Not yet due, due now, drafts
 * the last finished sweep made, and skipped leads with reasons. The
 * clock is injectable so the exact 14 day boundary can be proved.
 */
export async function readCrmTundaSweepStatus(query: CrmJobQuery, epochSeconds: number): Promise<CrmTundaSweepStatus> {
  const counts = (await query(COUNTS_SQL, [epochSeconds]))[0] ?? {};
  const last = (await query(LAST_SQL, []))[0];
  const lastDone = (await query(LAST_DONE_SQL, []))[0];
  const result = toRecord(toRecord(lastDone?.progres).result);
  return {
    state: "active",
    notDue: toCount(counts.not_due),
    due: toCount(counts.due),
    drafted: toCount(result.drafted),
    skippedHeld: toCount(counts.skipped_held),
    skippedBlocked: toCount(counts.skipped_blocked),
    skippedOptout: toCount(counts.skipped_optout),
    sent: 0,
    lastState: typeof last?.status === "string" ? (JOB_STATE_MAP.get(last.status) ?? null) : null,
  };
}

/**
 * Queues one sweep job from the panel. A sweep that already waits or
 * runs is not queued twice. Nothing runs here and nothing is sent.
 */
export async function queueCrmTundaSweep(query: CrmJobQuery, execute: CrmJobExecute): Promise<CrmRunTundaSweepResult> {
  try {
    const inserted = await execute(QUEUE_SQL, []);
    if (inserted.length > 0) return { done: true, reason: null };
    return { done: false, reason: "already-queued" };
  } catch {
    try {
      const active = await query(
        "SELECT 1 AS x FROM scrape_jobs WHERE job_jenis='tunda-sweep' " +
          "AND status IN ('antre', 'berjalan', 'jeda') LIMIT 1",
        [],
      );
      if (active.length > 0) return { done: false, reason: "already-queued" };
    } catch {
      return { done: false, reason: "unknown" };
    }
    return { done: false, reason: "unknown" };
  }
}
