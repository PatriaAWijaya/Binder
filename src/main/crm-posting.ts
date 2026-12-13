// Scheduled posting in the main process. One schedule publishes once to
// one Threads, Telegram, or WhatsApp group target. A draft never
// publishes. Approval is explicit: the approve flag at create time, or
// the approve action later. Editing content after approval returns the
// schedule to draft and needs approval again. Editing only the time
// keeps it waiting. The posting window is 09.00 to 20.00 WIB, an extra
// window inside the batch active hours 08.00 to 21.00 WIB, checked at
// create time and again in the worker at publish time. The shared send
// gate holds the global kill switch and the daily cap per channel.
// Facebook, Instagram, LinkedIn, and TikTok are not built in phase 1
// and read as not available. No platform credential exists here, so a
// channel reads as not connected unless the loopback mock is configured
// for tests. SQL is fixed. Values are bound parameters.

import type {
  CrmPostingChannel,
  CrmPostingInput,
  CrmPostingResult,
  CrmPostingRow,
  CrmPostingState,
  CrmPostingStatus,
  CrmPostingUpdateInput,
  CrmSendGateInput,
} from "@openbot/contracts/ipc";
import { type DynamicRecord, isDynamicRecord } from "@openbot/contracts/runtime-values";
import type { CrmJobExecute, CrmJobQuery } from "./crm-jobs";

const ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CHANNELS: readonly CrmPostingChannel[] = ["threads", "telegram", "whatsapp"];
const STATES: readonly CrmPostingState[] = [
  "draf",
  "menunggu",
  "menerbitkan",
  "terbit",
  "gagal",
  "dibatalkan",
  "terlewat",
];

export function emptyCrmPostingStatus(state: "inactive" | "failed"): CrmPostingStatus {
  return {
    state,
    channels: [
      ...CHANNELS.map((channel) => ({ channel, available: true, connected: false, capUsedToday: 0 })),
      ...(["facebook", "instagram", "linkedin", "tiktok"] as const).map((channel) => ({
        channel,
        available: false,
        connected: false,
        capUsedToday: 0,
      })),
    ],
    schedules: [],
    gate: { killSwitch: false, capHarian: 100 },
  };
}

/** WIB wall clock parts for an instant. WIB is UTC+7, no daylight saving. */
export function wibParts(epochMs: number): { date: string; hour: number } {
  const wib = new Date(epochMs + 7 * 3600_000);
  return { date: wib.toISOString().slice(0, 10), hour: wib.getUTCHours() };
}

/** The posting window, 09.00 to 20.00 WIB. */
export function inPostingWindow(epochMs: number): boolean {
  const { hour } = wibParts(epochMs);
  return hour >= 9 && hour < 20;
}

function validInput(input: {
  channel: string;
  target: string;
  body: string;
  mediaName: string | null;
  publishAt: string;
}): { publishMs: number } | { reason: CrmPostingResult["reason"] } {
  if (!CHANNELS.some((channel) => channel === input.channel)) return { reason: "invalid" };
  if (typeof input.target !== "string" || input.target.trim().length === 0 || input.target.length > 200) {
    return { reason: "invalid" };
  }
  if (typeof input.body !== "string" || input.body.trim().length === 0 || input.body.length > 4000) {
    return { reason: "invalid" };
  }
  if (input.mediaName !== null && (typeof input.mediaName !== "string" || input.mediaName.length > 200)) {
    return { reason: "invalid" };
  }
  // Threads is text only in phase 1. WhatsApp and Telegram may carry a
  // media file name. No real upload happens in this phase.
  if (input.channel === "threads" && input.mediaName) return { reason: "media-not-allowed" };
  const publishMs = Date.parse(input.publishAt);
  if (Number.isNaN(publishMs)) return { reason: "invalid" };
  if (!inPostingWindow(publishMs)) return { reason: "outside-window" };
  return { publishMs };
}

function refused(reason: NonNullable<CrmPostingResult["reason"]>): CrmPostingResult {
  return { done: false, reason, id: null };
}

async function enqueuePostingJob(execute: CrmJobExecute, jadwalId: string): Promise<void> {
  await execute(
    "INSERT INTO scrape_jobs (job_jenis, sumber, mode, parameter, status) " +
      "VALUES ('posting', 'posting', 'jadwal', $1::jsonb, 'antre')",
    [JSON.stringify({ jadwalId, origin: "studio-posting" })],
  );
}

async function cancelPostingJobs(execute: CrmJobExecute, jadwalId: string): Promise<void> {
  await execute(
    "UPDATE scrape_jobs SET status = 'dibatalkan', galat = NULL, selesai = now(), pid = NULL " +
      "WHERE job_jenis = 'posting' AND parameter->>'jadwalId' = $1 AND status IN ('antre', 'jeda')",
    [jadwalId],
  );
}

/**
 * Creates one schedule. Approve true is the explicit approval: the
 * schedule waits and a posting job queues. Approve false saves a draft
 * that never publishes. A duplicate active schedule is refused.
 */
export async function createCrmPosting(execute: CrmJobExecute, input: CrmPostingInput): Promise<CrmPostingResult> {
  const valid = validInput(input);
  if ("reason" in valid) return refused(valid.reason ?? "invalid");
  try {
    const rows = await execute(
      "INSERT INTO jadwal_posting (channel, target, isi, media_nama, waktu_terbit, status) " +
        "VALUES ($1, $2, $3, $4, $5::timestamptz, $6) ON CONFLICT DO NOTHING RETURNING id::text AS id",
      [
        input.channel,
        input.target.trim(),
        input.body,
        input.mediaName,
        new Date(valid.publishMs).toISOString(),
        input.approve ? "menunggu" : "draf",
      ],
    );
    const id = rows[0]?.id;
    if (typeof id !== "string") return refused("duplicate");
    if (input.approve) await enqueuePostingJob(execute, id);
    return { done: true, reason: null, id };
  } catch (error) {
    process.stderr.write(`crm posting create failed ${error instanceof Error ? error.name : "unknown"}\n`);
    return refused("unknown");
  }
}

/** Approves one draft. It waits and a posting job queues. */
export async function approveCrmPosting(
  query: CrmJobQuery,
  execute: CrmJobExecute,
  id: string,
): Promise<CrmPostingResult> {
  if (!ID_PATTERN.test(id)) return refused("not-found");
  try {
    const rows = await query(
      "SELECT status, extract(epoch FROM waktu_terbit)::double precision AS waktu FROM jadwal_posting WHERE id = $1::uuid",
      [id],
    );
    const row = rows[0];
    if (!row) return refused("not-found");
    if (row.status !== "draf") return refused("not-draft");
    const waktu = typeof row.waktu === "number" ? row.waktu : Number(row.waktu);
    if (!Number.isFinite(waktu) || !inPostingWindow(waktu * 1000)) return refused("outside-window");
    const updated = await execute(
      "UPDATE jadwal_posting SET status = 'menunggu', diubah = now() WHERE id = $1::uuid AND status = 'draf' RETURNING id::text AS id",
      [id],
    );
    if (updated.length === 0) return refused("not-draft");
    await enqueuePostingJob(execute, id);
    return { done: true, reason: null, id };
  } catch (error) {
    process.stderr.write(`crm posting approve failed ${error instanceof Error ? error.name : "unknown"}\n`);
    return refused("unknown");
  }
}

/**
 * Edits one schedule. A content, target, or media change after approval
 * returns it to draft and cancels its job, so it needs approval again.
 * A time only change keeps it waiting and requeues its job.
 */
export async function updateCrmPosting(
  query: CrmJobQuery,
  execute: CrmJobExecute,
  input: CrmPostingUpdateInput,
): Promise<CrmPostingResult> {
  if (!ID_PATTERN.test(input.id)) return refused("not-found");
  try {
    const rows = await query(
      "SELECT channel, target, isi, media_nama, status FROM jadwal_posting WHERE id = $1::uuid",
      [input.id],
    );
    const row = rows[0];
    if (!row) return refused("not-found");
    if (row.status !== "draf" && row.status !== "menunggu") return refused("not-draft");
    const channel = typeof row.channel === "string" ? row.channel : "";
    const valid = validInput({ channel, ...input });
    if ("reason" in valid) return refused(valid.reason ?? "invalid");
    const contentChanged =
      row.target !== input.target.trim() ||
      row.isi !== input.body ||
      (typeof row.media_nama === "string" ? row.media_nama : null) !== input.mediaName;
    const nextStatus = contentChanged ? "draf" : row.status;
    const updated = await execute(
      "UPDATE jadwal_posting SET target = $2, isi = $3, media_nama = $4, " +
        "waktu_terbit = $5::timestamptz, status = $6, galat = NULL, diubah = now() " +
        "WHERE id = $1::uuid AND status IN ('draf', 'menunggu') RETURNING id::text AS id",
      [input.id, input.target.trim(), input.body, input.mediaName, new Date(valid.publishMs).toISOString(), nextStatus],
    );
    if (updated.length === 0) return refused("duplicate");
    await cancelPostingJobs(execute, input.id);
    if (nextStatus === "menunggu") await enqueuePostingJob(execute, input.id);
    return { done: true, reason: null, id: input.id };
  } catch (error) {
    process.stderr.write(`crm posting update failed ${error instanceof Error ? error.name : "unknown"}\n`);
    return refused("unknown");
  }
}

/** Cancels one draft, waiting, or missed schedule and its job. */
export async function cancelCrmPosting(execute: CrmJobExecute, id: string): Promise<CrmPostingResult> {
  if (!ID_PATTERN.test(id)) return refused("not-found");
  try {
    const updated = await execute(
      "UPDATE jadwal_posting SET status = 'dibatalkan', diubah = now() " +
        "WHERE id = $1::uuid AND status IN ('draf', 'menunggu', 'terlewat') RETURNING id::text AS id",
      [id],
    );
    if (updated.length === 0) return refused("not-found");
    await cancelPostingJobs(execute, id);
    return { done: true, reason: null, id };
  } catch (error) {
    process.stderr.write(`crm posting cancel failed ${error instanceof Error ? error.name : "unknown"}\n`);
    return refused("unknown");
  }
}

/**
 * Publish now from terlewat. It makes a new schedule at the current
 * time when inside the window and closes the missed one. Outside the
 * window it refuses plainly and nothing moves.
 */
export async function publishNowCrmPosting(
  query: CrmJobQuery,
  execute: CrmJobExecute,
  id: string,
  nowMs: number,
): Promise<CrmPostingResult> {
  if (!ID_PATTERN.test(id)) return refused("not-found");
  if (!inPostingWindow(nowMs)) return refused("outside-window");
  try {
    const rows = await query(
      "SELECT channel, target, isi, media_nama, status FROM jadwal_posting WHERE id = $1::uuid",
      [id],
    );
    const row = rows[0];
    if (!row) return refused("not-found");
    if (row.status !== "terlewat") return refused("not-draft");
    const created = await execute(
      "INSERT INTO jadwal_posting (channel, target, isi, media_nama, waktu_terbit, status, hasil) " +
        "VALUES ($1, $2, $3, $4, $5::timestamptz, 'menunggu', $6::jsonb) " +
        "ON CONFLICT DO NOTHING RETURNING id::text AS id",
      [
        row.channel,
        row.target,
        row.isi,
        typeof row.media_nama === "string" ? row.media_nama : null,
        new Date(nowMs).toISOString(),
        JSON.stringify({ dariJadwalId: id }),
      ],
    );
    const newId = created[0]?.id;
    if (typeof newId !== "string") return refused("duplicate");
    await execute(
      "UPDATE jadwal_posting SET status = 'dibatalkan', galat = 'Digantikan oleh terbit sekarang.', diubah = now() " +
        "WHERE id = $1::uuid AND status = 'terlewat'",
      [id],
    );
    await enqueuePostingJob(execute, newId);
    return { done: true, reason: null, id: newId };
  } catch (error) {
    process.stderr.write(`crm posting publish now failed ${error instanceof Error ? error.name : "unknown"}\n`);
    return refused("unknown");
  }
}

/** Sets the global kill switch and daily cap. Release is the runner job. */
export async function setCrmSendGate(execute: CrmJobExecute, input: CrmSendGateInput): Promise<boolean> {
  if (typeof input.killSwitch !== "boolean") return false;
  if (!Number.isInteger(input.capHarian) || input.capHarian < 0 || input.capHarian > 100000) return false;
  try {
    const rows = await execute(
      "UPDATE gerbang_kirim SET kill_switch = $1::boolean, cap_harian = $2::int, updated_at = now() " +
        "WHERE id = 1 RETURNING id",
      [input.killSwitch, input.capHarian],
    );
    return rows.length > 0;
  } catch (error) {
    process.stderr.write(`crm send gate set failed ${error instanceof Error ? error.name : "unknown"}\n`);
    return false;
  }
}

function toRow(row: DynamicRecord): CrmPostingRow | null {
  const channel = CHANNELS.find((name) => name === row.channel);
  const state = STATES.find((name) => name === row.status);
  if (!channel || !state || typeof row.id !== "string") return null;
  const hasil = isDynamicRecord(row.hasil) ? row.hasil : {};
  const publishAt = typeof row.waktu_terbit === "string" ? new Date(row.waktu_terbit) : null;
  if (!publishAt || Number.isNaN(publishAt.getTime())) return null;
  const terbitAt = typeof hasil.terbitAt === "number" ? hasil.terbitAt : null;
  return {
    id: row.id,
    channel,
    target: typeof row.target === "string" ? row.target.slice(0, 200) : "",
    body: typeof row.isi === "string" ? row.isi.slice(0, 4000) : "",
    mediaName: typeof row.media_nama === "string" ? row.media_nama.slice(0, 200) : null,
    publishAt: publishAt.toISOString(),
    state,
    postId: typeof hasil.post_id === "string" ? hasil.post_id.slice(0, 200) : null,
    postUrl: typeof hasil.url === "string" && hasil.url ? hasil.url.slice(0, 500) : null,
    publishedAt: terbitAt ? new Date(terbitAt * 1000).toISOString() : null,
    late: hasil.terlambat === true,
    attempts: typeof row.percobaan === "number" ? Math.min(Math.max(0, row.percobaan), 100) : 0,
    error: typeof row.galat === "string" ? row.galat.slice(0, 500) : null,
  };
}

/**
 * Schedules, channel connection state, cap used today per channel, and
 * the shared gate. Connected means the loopback mock is configured in
 * this phase. Real platform credentials do not exist yet, so the panel
 * says not connected honestly.
 */
export async function readCrmPostingStatus(
  query: CrmJobQuery,
  options: { mockConfigured: boolean; nowMs: number },
): Promise<CrmPostingStatus> {
  const today = wibParts(options.nowMs).date;
  const gateRows = await query("SELECT kill_switch, cap_harian FROM gerbang_kirim WHERE id = 1", []);
  const usedRows = await query(
    "SELECT channel, coalesce(sum(jumlah), 0)::int AS used FROM kirim_harian WHERE tanggal_wib = $1::date GROUP BY channel",
    [today],
  );
  const used = new Map<string, number>();
  for (const row of usedRows) {
    if (typeof row.channel === "string" && typeof row.used === "number") used.set(row.channel, row.used);
  }
  const rows = await query(
    "SELECT id::text AS id, channel, target, isi, media_nama, waktu_terbit::text AS waktu_terbit, " +
      "status, hasil, galat, percobaan FROM jadwal_posting ORDER BY waktu_terbit DESC LIMIT 100",
    [],
  );
  const schedules = rows.map(toRow).filter((row): row is CrmPostingRow => row !== null);
  const gate = gateRows[0];
  return {
    state: "active",
    channels: [
      ...CHANNELS.map((channel) => ({
        channel,
        available: true,
        connected: options.mockConfigured,
        capUsedToday: Math.min(used.get(channel) ?? 0, 100000),
      })),
      ...(["facebook", "instagram", "linkedin", "tiktok"] as const).map((channel) => ({
        channel,
        available: false,
        connected: false,
        capUsedToday: 0,
      })),
    ],
    schedules,
    gate: {
      killSwitch: gate?.kill_switch === true,
      capHarian: typeof gate?.cap_harian === "number" ? gate.cap_harian : 100,
    },
  };
}
