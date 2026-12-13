// The CRM job queue in the main process. Jobs wait in scrape_jobs and the
// Python worker runner claims them one by one. This module only queues a job
// and reads the queue status. It never runs a job and never sends a message.
// SQL is fixed here. Values are bound parameters. The payload stays in the
// database and never crosses IPC.

import type {
  CrmCancelJobResult,
  CrmJobCounts,
  CrmJobKind,
  CrmJobReason,
  CrmJobRow,
  CrmJobScrapeResult,
  CrmJobState,
  CrmJobsStatus,
  CrmResetScrapeResult,
  CrmScrapeAllResult,
  CrmScrapeResetStatus,
  CrmScrapeRoute,
  CrmScrapeRouteReason,
  CrmScrapeSettingsInput,
  CrmScrapeSettingsStatus,
  CrmScrapeSource,
} from "@openbot/contracts/ipc";
import { type DynamicRecord, isDynamicRecord } from "@openbot/contracts/runtime-values";

export type CrmJobQuery = (sql: string, params: readonly unknown[]) => Promise<readonly DynamicRecord[]>;
export type CrmJobExecute = CrmJobQuery;

export const CRM_JOB_KINDS: readonly CrmJobKind[] = [
  "segment",
  "score-tag",
  "draft-followup",
  "campaign-run",
  "campaign-batch",
  "tunda-sweep",
  "import-csv",
  "scrape-contract",
  "whatsapp-dispatch",
  "scrape",
  "enrichment",
  "posting",
];

const JOB_REASON_LIST: readonly CrmJobReason[] = [
  "scrape_awaiting_verdict",
  "scrape_reset",
  "enrichment_awaiting_verdict",
  "scrape_consent_required",
  "scrape_force_required",
  "scrape_robots_disallowed",
  "scrape_not_html",
  "scrape_host_cooldown",
  "scrape_rate_limited",
  "scrape_blocked",
  "scrape_no_target",
  "scrape_http_error",
  "scrape_fetch_failed",
  "scrape_linkedin_manual_only",
  "scrape_response_too_large",
  "enrichment_no_website",
  "enrichment_not_implemented",
  "dispatch_refused_empty_allowlist",
  "dispatch_via_main_only",
  "lead_held",
  "lead_blocked",
  "lead_not_found",
  "campaign_not_found",
  "campaign_has_no_segment",
  "batch_awaiting_approval",
  "batch_kill_switch",
  "batch_quiet_hours",
  "batch_waiting_previous",
  "batch_previous_failed",
  "batch_global_kill_switch",
  "lead_optout",
  "use_campaign_batch",
  "posting_not_connected",
  "posting_kill_switch",
  "posting_cap_reached",
  "posting_retry",
  "posting_outside_window",
  "posting_missed",
  "posting_failed",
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

/** Scrape sources scrape all can queue. A fixed list, never renderer input. */
export const CRM_SCRAPE_SOURCES: readonly CrmScrapeSource[] = [
  "maps",
  "wa_group",
  "fb_group",
  "tg_group",
  "telegram",
  "instagram",
  "threads",
  "tiktok",
  "facebook",
];
const SCRAPE_SOURCE_MAP: ReadonlyMap<string, CrmScrapeSource> = new Map(
  CRM_SCRAPE_SOURCES.map((source) => [source, source]),
);

/** New jobs one scrape all press can queue. The runner stays sequential. */
export const CRM_SCRAPE_ALL_CAP = 20;

const JOB_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Constant list with no user input, so inline literals are safe here.
const SOURCES_SQL = CRM_SCRAPE_SOURCES.map((source) => `'${source}'`).join(", ");

// One registered target is one distinct source and group pair in local
// leads. An empty group name counts as no group.
const TARGETS_SQL =
  "SELECT s.sumber AS sumber, s.grup AS grup, s.sumber || ':' || coalesce(s.grup, '') AS target_key " +
  "FROM (SELECT DISTINCT l.sumber AS sumber, nullif(btrim(l.asal_grup), '') AS grup " +
  `FROM leads l WHERE l.sumber IN (${SOURCES_SQL})) s`;

// Needs alias t with a target_key column. An active duplicate already waits,
// runs, or parks in jeda for the same target.
const ACTIVE_DUPLICATE_SQL =
  "EXISTS (SELECT 1 FROM scrape_jobs j WHERE j.job_jenis = 'scrape' " +
  "AND j.parameter->>'targetKey' = t.target_key " +
  "AND j.status IN ('antre', 'berjalan', 'jeda'))";

const SCRAPE_ALL_COUNT_SQL =
  "SELECT count(*)::int AS targets, " +
  `(count(*) FILTER (WHERE ${ACTIVE_DUPLICATE_SQL}))::int AS duplicates ` +
  `FROM (${TARGETS_SQL}) t`;

// One statement dedups, ranks, limits, and inserts, so a second press or a
// restart mid queue can never make the same active job twice. Targets never
// scraped come first, then the oldest last job. The statement starts with
// INSERT INTO scrape_jobs for the studio write allowlist.
const SCRAPE_ALL_INSERT_SQL =
  "INSERT INTO scrape_jobs (job_jenis, sumber, mode, parameter, status) " +
  "SELECT 'scrape', c.sumber, 'scrape-all', " +
  "jsonb_build_object('source', c.sumber, 'group', c.grup, 'targetKey', c.target_key, 'origin', 'scrape-all'), " +
  "'antre' FROM (" +
  "SELECT t.sumber AS sumber, t.grup AS grup, t.target_key AS target_key, " +
  "(SELECT max(j2.dibuat) FROM scrape_jobs j2 WHERE j2.job_jenis = 'scrape' " +
  "AND j2.parameter->>'targetKey' = t.target_key) AS terakhir " +
  `FROM (${TARGETS_SQL}) t WHERE NOT ${ACTIVE_DUPLICATE_SQL}) c ` +
  "ORDER BY c.terakhir ASC NULLS FIRST, c.target_key ASC LIMIT $1::int " +
  "RETURNING id::text AS id";

const CANCEL_JOB_SQL =
  "UPDATE scrape_jobs SET status = 'dibatalkan', galat = NULL, selesai = now(), pid = NULL " +
  "WHERE id = $1::uuid AND status IN ('antre', 'jeda') RETURNING id::text AS id";

// The group scrape state for the reset confirmation. History is every
// finished scrape job. Counts only, no payload.
const SCRAPE_RESET_COUNT_SQL =
  "SELECT (count(*) FILTER (WHERE status = 'antre'))::int AS queued, " +
  "(count(*) FILTER (WHERE status = 'jeda'))::int AS paused, " +
  "(count(*) FILTER (WHERE status = 'berjalan'))::int AS running, " +
  "(count(*) FILTER (WHERE status IN ('selesai', 'gagal', 'dibatalkan')))::int AS history " +
  "FROM scrape_jobs WHERE job_jenis = 'scrape'";

// One atomic update cancels every queued and paused scrape job and counts
// each prior state from the rows it really changed, so a runner claim in
// flight can never be overwritten and the counts stay honest. The rows keep
// their parameter, so history keeps source and group and the target marker
// stops blocking scrape all because dedup only reads active states. A
// running scrape job is never cancelled here. The statement starts with
// UPDATE scrape_jobs for the studio write allowlist.
// The right side of SET reads the old row, so resetFrom records the prior
// state on the row itself and RETURNING gives the exact split.
const SCRAPE_RESET_SQL =
  "UPDATE scrape_jobs SET status = 'dibatalkan', galat = 'scrape_reset', selesai = now(), pid = NULL, " +
  "parameter = coalesce(parameter, '{}'::jsonb) || jsonb_build_object('resetFrom', status) " +
  "WHERE job_jenis = 'scrape' AND status IN ('antre', 'jeda') " +
  "RETURNING parameter->>'resetFrom' AS prior";

export type CrmEnqueueResult =
  | { ok: true; jobId: string; status: "antre" }
  | { ok: false; error: "inactive" | "invalid_input" | "unknown_job" };

export function emptyCrmJobsStatus(state: "inactive" | "failed"): CrmJobsStatus {
  return {
    state,
    jobs: [],
    counts: { antre: 0, berjalan: 0, jeda: 0, selesai: 0, gagal: 0, dibatalkan: 0, total: 0 },
    runner: { health: "unknown", pollFailures: 0, backoffMs: 0 },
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

const ROUTE_REASONS: ReadonlySet<CrmScrapeRouteReason> = new Set<CrmScrapeRouteReason>([
  "official_api_not_available",
  "official_api_not_connected",
  "official_api_connected",
  "official_api_not_applicable",
  "official_api_no_target",
  "official_api_unauthorized",
  "official_api_forbidden",
  "official_api_rate_limited",
  "official_api_timeout",
  "official_api_network",
  "official_api_http_error",
  "official_api_bad_response",
  "apify_not_connected",
  "apify_connected",
  "apify_not_applicable",
  "apify_actor_not_configured",
  "apify_unauthorized",
  "apify_forbidden",
  "apify_rate_limited",
  "apify_timeout",
  "apify_network",
  "apify_http_error",
  "apify_bad_response",
  "apify_run_failed",
]);
const ROUTE_MAP: ReadonlyMap<string, CrmScrapeRoute> = new Map(
  (["official_api", "apify", "direct"] as const).map((route) => [route, route]),
);
const ROUTE_REASON_MAP: ReadonlyMap<string, CrmScrapeRouteReason> = new Map(
  [...ROUTE_REASONS].map((reason) => [reason, reason]),
);

function toRecord(value: unknown): DynamicRecord | null {
  return isDynamicRecord(value) ? value : null;
}

/**
 * The plain scrape result from the stored job progress. Allowlist only:
 * route, fallback reasons, wait values, and counts. A stored host, path,
 * URL, or token can never ride along. Anything unreadable reads as null.
 */
function toScrapeResult(value: unknown): CrmJobScrapeResult | null {
  const result = toRecord(toRecord(value)?.result);
  const route = typeof result?.route === "string" ? ROUTE_MAP.get(result.route) : undefined;
  if (!result || !route) return null;
  const fallbacks: CrmJobScrapeResult["fallbacks"] = [];
  if (Array.isArray(result.routes)) {
    for (const entry of result.routes.slice(0, 3)) {
      const row = toRecord(entry);
      const fallbackRoute = typeof row?.route === "string" ? ROUTE_MAP.get(row.route) : undefined;
      const reason = typeof row?.reason === "string" ? ROUTE_REASON_MAP.get(row.reason) : undefined;
      if (!fallbackRoute || !reason || fallbackRoute === route) continue;
      fallbacks.push({ route: fallbackRoute, reason });
    }
  }
  const intervalsUsed = Array.isArray(result.intervalsUsed)
    ? result.intervalsUsed
        .filter((n): n is number => typeof n === "number" && Number.isInteger(n) && n >= 0 && n <= 60000)
        .slice(0, 20)
    : [];
  const intervalMs =
    typeof result.intervalMs === "number" &&
    Number.isInteger(result.intervalMs) &&
    result.intervalMs >= 2000 &&
    result.intervalMs <= 60000
      ? result.intervalMs
      : null;
  return {
    route,
    fallbacks,
    intervalMode: result.intervalMode === "manual" || result.intervalMode === "random" ? result.intervalMode : null,
    intervalMs,
    intervalsUsed,
    found: Math.min(toCount(result.found), 100000),
    inserted: Math.min(toCount(result.inserted), 100000),
    duplicates: Math.min(toCount(result.duplicates), 100000),
    failed: Math.min(toCount(result.failed), 100000),
  };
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
      "dibuat::text AS dibuat, selesai::text AS selesai, progres, " +
      `CASE WHEN job_jenis = 'scrape' AND sumber IN (${SOURCES_SQL}) THEN sumber END AS source, ` +
      "CASE WHEN job_jenis = 'scrape' AND jsonb_typeof(parameter->'group') = 'string' " +
      "THEN nullif(left(parameter->>'group', 120), '') END AS grup " +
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
      source: typeof row.source === "string" ? (SCRAPE_SOURCE_MAP.get(row.source) ?? null) : null,
      group: typeof row.grup === "string" && row.grup.length > 0 ? row.grup.slice(0, 120) : null,
      state,
      reason: toReason(row.galat),
      attempts: Math.min(toCount(row.attempts), 100),
      createdAt,
      finishedAt: toIso(row.selesai),
      result: kind === "scrape" || kind === "enrichment" ? toScrapeResult(row.progres) : null,
    });
  }
  return { state: "active", jobs, counts, runner: { health: "unknown", pollFailures: 0, backoffMs: 0 } };
}

/**
 * Queues one scrape job per registered source or group in local leads.
 * At most CRM_SCRAPE_ALL_CAP new jobs per press. An active duplicate in
 * antre, berjalan, or jeda is skipped and counted. Targets past the cap
 * stay for a later press because only non duplicate targets are ranked.
 * The insert is one statement, so dedup holds across presses and across a
 * restart mid queue. Queued scrape jobs run through the route plan in the
 * runner. A job with no target address fails honestly and takes no data.
 * Nothing is sent.
 */
export async function scrapeAllCrmJobs(query: CrmJobQuery, execute: CrmJobExecute): Promise<CrmScrapeAllResult> {
  try {
    const rows = await query(SCRAPE_ALL_COUNT_SQL, []);
    const targets = toCount(rows[0]?.targets);
    const fresh = Math.max(0, targets - toCount(rows[0]?.duplicates));
    const overLimit = Math.max(0, fresh - CRM_SCRAPE_ALL_CAP);
    let queued = 0;
    if (fresh > 0) {
      const inserted = await execute(SCRAPE_ALL_INSERT_SQL, [CRM_SCRAPE_ALL_CAP]);
      queued = inserted.length;
    }
    // Keep targets equal to queued plus duplicates plus overLimit.
    const duplicates = Math.max(0, targets - queued - overLimit);
    return { done: true, reason: null, targets, queued, duplicates, overLimit };
  } catch (error) {
    process.stderr.write(`crm main action failed ${error instanceof Error ? error.name : "unknown"}
`);
    return { done: false, reason: "unknown", targets: 0, queued: 0, duplicates: 0, overLimit: 0 };
  }
}

/**
 * Cancels one queued or parked job. An antre or jeda job can cancel, so a
 * parked batch always has an exit. The status guard in
 * the update keeps the cancel honest against a runner claim in flight. A
 * job in any other state keeps its state and the result says not-queued.
 */
export async function cancelCrmJob(
  query: CrmJobQuery,
  execute: CrmJobExecute,
  jobId: string,
): Promise<CrmCancelJobResult> {
  if (typeof jobId !== "string" || !JOB_ID_PATTERN.test(jobId)) {
    return { done: false, reason: "not-found" };
  }
  try {
    const updated = await execute(CANCEL_JOB_SQL, [jobId]);
    if (updated.length > 0) return { done: true, reason: null };
    const found = await query("SELECT status FROM scrape_jobs WHERE id = $1::uuid", [jobId]);
    return { done: false, reason: found.length === 0 ? "not-found" : "not-queued" };
  } catch (error) {
    process.stderr.write(`crm main action failed ${error instanceof Error ? error.name : "unknown"}
`);
    return { done: false, reason: "unknown" };
  }
}

export function emptyCrmScrapeResetStatus(state: "inactive" | "failed"): CrmScrapeResetStatus {
  return { state, queued: 0, paused: 0, running: 0, history: 0 };
}

/** The group scrape state for the reset confirmation. Counts only. */
export async function readCrmScrapeResetStatus(query: CrmJobQuery): Promise<CrmScrapeResetStatus> {
  const rows = await query(SCRAPE_RESET_COUNT_SQL, []);
  return {
    state: "active",
    queued: toCount(rows[0]?.queued),
    paused: toCount(rows[0]?.paused),
    running: toCount(rows[0]?.running),
    history: toCount(rows[0]?.history),
  };
}

/**
 * Resets the group scrape state. Queued and paused scrape jobs become
 * dibatalkan with the scrape_reset reason in one atomic update, so their
 * targets are free for scrape all again and finished history stays
 * readable with its source and group. A running scrape job is counted and
 * never cancelled. Leads, segments, campaigns, drafts, and the WhatsApp
 * session are never touched. Nothing is sent and no network call is made.
 * A reset with nothing queued or paused answers honestly. Running the
 * reset again after a clean reset changes nothing.
 */
export async function resetCrmScrape(query: CrmJobQuery, execute: CrmJobExecute): Promise<CrmResetScrapeResult> {
  try {
    const updated = await execute(SCRAPE_RESET_SQL, []);
    const cancelledQueued = updated.filter((row) => row.prior === "antre").length;
    const cancelledPaused = updated.filter((row) => row.prior === "jeda").length;
    const after = await readCrmScrapeResetStatus(query);
    const cancelled = cancelledQueued + cancelledPaused;
    if (cancelled === 0) {
      return {
        done: false,
        reason: after.running > 0 ? "running-only" : "nothing-to-reset",
        cancelledQueued: 0,
        cancelledPaused: 0,
        running: after.running,
        history: after.history,
      };
    }
    return {
      done: true,
      reason: null,
      cancelledQueued,
      cancelledPaused,
      running: after.running,
      history: after.history,
    };
  } catch (error) {
    process.stderr.write(`crm main action failed ${error instanceof Error ? error.name : "unknown"}
`);
    return { done: false, reason: "unknown", cancelledQueued: 0, cancelledPaused: 0, running: 0, history: 0 };
  }
}

export function emptyCrmScrapeSettingsStatus(state: "inactive" | "failed"): CrmScrapeSettingsStatus {
  return { state, forceEnabled: false, forceConfirmed: false, forceChangedAt: null, intervalMs: null };
}

/** Polite manual interval bounds. Random mode uses 2000 to 8000. */
export const CRM_SCRAPE_INTERVAL_MIN_MS = 2000;
export const CRM_SCRAPE_INTERVAL_MAX_MS = 60000;

export function isValidCrmScrapeInterval(value: unknown): value is number | null {
  return (
    value === null ||
    (typeof value === "number" &&
      Number.isInteger(value) &&
      value >= CRM_SCRAPE_INTERVAL_MIN_MS &&
      value <= CRM_SCRAPE_INTERVAL_MAX_MS)
  );
}

const SETTINGS_READ_SQL =
  "SELECT force_enabled, force_confirmed, force_changed_at::text AS force_changed_at, interval_ms " +
  "FROM scrape_consent WHERE id = 1";

// One upsert records the force choice and the manual interval. The legacy
// granted columns stay in step so old history stays readable. The change
// time moves only when the force choice itself changes. The statement
// starts with INSERT INTO scrape_consent for the studio write allowlist.
// Only the main process token may run it. An agent can never turn force
// scrape on for itself.
const SETTINGS_SET_SQL =
  "INSERT INTO scrape_consent (id, granted, granted_at, revoked_at, updated_at, " +
  "force_enabled, force_confirmed, force_changed_at, interval_ms) " +
  "VALUES (1, $1::boolean, CASE WHEN $1::boolean THEN now() END, " +
  "CASE WHEN $1::boolean THEN NULL ELSE now() END, now(), $1::boolean, $1::boolean AND $3::boolean, now(), $2::int) " +
  "ON CONFLICT (id) DO UPDATE SET granted = EXCLUDED.granted, " +
  "granted_at = CASE WHEN EXCLUDED.granted AND NOT scrape_consent.granted " +
  "THEN now() ELSE scrape_consent.granted_at END, " +
  "revoked_at = CASE WHEN EXCLUDED.granted THEN NULL " +
  "WHEN scrape_consent.granted THEN now() ELSE scrape_consent.revoked_at END, " +
  "force_enabled = EXCLUDED.force_enabled, force_confirmed = EXCLUDED.force_confirmed, " +
  "force_changed_at = CASE WHEN EXCLUDED.force_enabled IS DISTINCT FROM scrape_consent.force_enabled " +
  "THEN now() ELSE scrape_consent.force_changed_at END, " +
  "interval_ms = EXCLUDED.interval_ms, updated_at = now() " +
  "RETURNING force_enabled, force_confirmed, force_changed_at::text AS force_changed_at, interval_ms";

function toSettingsStatus(row: DynamicRecord | undefined): CrmScrapeSettingsStatus {
  const interval = row?.interval_ms;
  return {
    state: "active",
    forceEnabled: row?.force_enabled === true,
    forceConfirmed: row?.force_enabled === true && row?.force_confirmed === true,
    forceChangedAt: toIso(row?.force_changed_at),
    intervalMs: isValidCrmScrapeInterval(interval) ? interval : null,
  };
}

/** The recorded force scrape choice. A missing row reads as off. */
export async function readCrmScrapeSettings(query: CrmJobQuery): Promise<CrmScrapeSettingsStatus> {
  const rows = await query(SETTINGS_READ_SQL, []);
  return toSettingsStatus(rows[0]);
}

/**
 * Records the force scrape choice and manual interval in one upsert. The
 * runner releases parked force jobs on its next cycle after force turns
 * on. After force turns off, later direct jobs park again. An interval
 * outside the polite range is refused here as well as in the input
 * parser, so no caller can store an aggressive interval. Nothing is sent.
 */
export async function setCrmScrapeSettings(
  execute: CrmJobExecute,
  input: CrmScrapeSettingsInput,
): Promise<CrmScrapeSettingsStatus> {
  if (
    typeof input.forceEnabled !== "boolean" ||
    typeof input.forceConfirmed !== "boolean" ||
    (input.forceEnabled && !input.forceConfirmed) ||
    !isValidCrmScrapeInterval(input.intervalMs)
  ) {
    throw new Error("invalid scrape settings");
  }
  const rows = await execute(SETTINGS_SET_SQL, [input.forceEnabled, input.intervalMs, input.forceConfirmed]);
  return toSettingsStatus(rows[0]);
}
