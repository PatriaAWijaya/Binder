// Campaign batches in the main process. One batch is one campaign-batch
// job in scrape_jobs. Batches run in order in the worker runner with the
// recorded batch size. The first batch needs explicit approval in Studio.
// Later batches follow the recorded rule without new approval while the
// rule hash stays the approved hash. A changed rule needs approval again.
// The kill switch holds the next batches. Quiet hours park a batch in the
// worker until the next window. Test mode sends nothing, so sent stays 0.
// Held, blocked, and opt out leads never enter a batch and are counted
// honestly. SQL is fixed here. Values are bound parameters. No payload,
// token, or path crosses IPC.

import { createHash } from "node:crypto";
import type {
  CrmBatchActionResult,
  CrmBatchesStatus,
  CrmBatchReason,
  CrmBatchRow,
  CrmBatchState,
  CrmPlanBatchesResult,
} from "@openbot/contracts/ipc";
import { type DynamicRecord, isDynamicRecord } from "@openbot/contracts/runtime-values";
import type { CrmJobExecute, CrmJobQuery } from "./crm-jobs";

export const CRM_BATCH_MAX_SIZE = 100;
export const CRM_BATCH_MAX_BATCHES = 100;
export const CRM_BATCH_DEFAULT_SIZE = 20;

const CAMPAIGN_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const OPTOUT_SQL = "EXISTS (SELECT 1 FROM messages o WHERE o.lead_id=l.id AND o.arah='masuk' AND o.intent='berhenti')";
const COUNTS_SQL =
  "SELECT " +
  `(count(*) FILTER (WHERE ${OPTOUT_SQL}))::int AS refused_optout, ` +
  `(count(*) FILTER (WHERE NOT ${OPTOUT_SQL} AND coalesce(ls.kategori,'cold')='blokir'))::int AS refused_blocked, ` +
  `(count(*) FILTER (WHERE NOT ${OPTOUT_SQL} AND coalesce(ls.kategori,'cold')<>'blokir' ` +
  "AND (l.tertahan OR coalesce(ls.kategori,'cold')='tunda')))::int AS refused_held, " +
  `(count(*) FILTER (WHERE NOT ${OPTOUT_SQL} AND NOT l.tertahan ` +
  "AND coalesce(ls.kategori,'cold') IN ('cold','warm','hot') AND l.telepon IS NOT NULL " +
  "AND NOT EXISTS (SELECT 1 FROM messages d WHERE d.lead_id=l.id AND d.arah='keluar' " +
  "AND d.status IN ('draf', 'antrean') AND d.channel = (SELECT channel FROM campaigns WHERE id=$2::uuid))))::int AS eligible " +
  "FROM leads l JOIN lead_segments s ON s.lead_id=l.id " +
  "LEFT JOIN lead_stages ls ON ls.lead_id=l.id WHERE s.segment_id=$1::uuid";

interface CampaignRule {
  id: string;
  name: string;
  segmentId: string | null;
  channel: string;
  aturan: DynamicRecord;
}

function toCount(value: unknown): number {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isInteger(n) && n >= 0 ? Math.min(n, 1_000_000) : 0;
}

function toAturan(value: unknown): DynamicRecord {
  if (typeof value === "string") {
    try {
      return isDynamicRecord(JSON.parse(value)) ? JSON.parse(value) : {};
    } catch {
      return {};
    }
  }
  return isDynamicRecord(value) ? value : {};
}

type AturanPatch = { batchSize: number } | { approvedRuleHash: string } | { killSwitch: boolean };

function batchSizeOf(aturan: DynamicRecord): number {
  const size = aturan.batchSize;
  return typeof size === "number" && Number.isInteger(size) && size >= 1 && size <= CRM_BATCH_MAX_SIZE
    ? size
    : CRM_BATCH_DEFAULT_SIZE;
}

/** The recorded rule identity. Approval binds to this hash. */
export function crmBatchRuleHash(segmentId: string, channel: string, batchSize: number): string {
  return createHash("sha256").update(`${segmentId}|${channel}|${batchSize}`).digest("hex");
}

async function readCampaign(query: CrmJobQuery, campaignId: string): Promise<CampaignRule | null> {
  const rows = await query(
    "SELECT id::text AS id, nama, segment_id::text AS segment_id, channel, aturan " +
      "FROM campaigns WHERE id=$1::uuid LIMIT 1",
    [campaignId],
  );
  const row = rows[0];
  if (!row || typeof row.id !== "string") return null;
  return {
    id: row.id,
    name: typeof row.nama === "string" ? row.nama.slice(0, 120) : "",
    segmentId: typeof row.segment_id === "string" ? row.segment_id : null,
    channel: typeof row.channel === "string" ? row.channel : "whatsapp",
    aturan: toAturan(row.aturan),
  };
}

async function writeAturan(execute: CrmJobExecute, campaignId: string, patch: AturanPatch): Promise<void> {
  await execute("UPDATE campaigns SET aturan = coalesce(aturan,'{}'::jsonb) || $2::jsonb WHERE id=$1::uuid", [
    campaignId,
    JSON.stringify(patch),
  ]);
}

async function requeueParked(execute: CrmJobExecute, campaignId: string, reason: string): Promise<void> {
  await execute(
    "UPDATE scrape_jobs SET status='antre', galat=NULL, dibuat=now() " +
      "WHERE job_jenis='campaign-batch' AND status='jeda' AND galat=$2 " +
      "AND parameter->>'campaignId'=$1",
    [campaignId, reason],
  );
}

export function emptyCrmBatchesStatus(state: "inactive" | "failed"): CrmBatchesStatus {
  return { state, campaigns: [], batches: [] };
}

/**
 * Plans sequential batches for one campaign with the recorded batch size.
 * Eligible leads split into batches in order. Held, blocked, and opt out
 * leads are counted and never enter a batch. Planning again makes no
 * duplicate batch job. Nothing runs here and nothing is sent.
 */
export async function planCrmBatches(
  query: CrmJobQuery,
  execute: CrmJobExecute,
  input: { campaignId: string; batchSize: number },
): Promise<CrmPlanBatchesResult> {
  const empty = { batches: 0, eligible: 0, refusedHeld: 0, refusedBlocked: 0, refusedOptout: 0 };
  if (!CAMPAIGN_ID_PATTERN.test(input.campaignId)) return { done: false, reason: "invalid", ...empty };
  if (!Number.isInteger(input.batchSize) || input.batchSize < 1 || input.batchSize > CRM_BATCH_MAX_SIZE) {
    return { done: false, reason: "invalid", ...empty };
  }
  try {
    const campaign = await readCampaign(query, input.campaignId);
    if (!campaign) return { done: false, reason: "not-found", ...empty };
    if (!campaign.segmentId) return { done: false, reason: "no-segment", ...empty };
    const counts = (await query(COUNTS_SQL, [campaign.segmentId, campaign.id]))[0] ?? {};
    const eligible = toCount(counts.eligible);
    const batches = Math.min(CRM_BATCH_MAX_BATCHES, Math.ceil(eligible / input.batchSize));
    const ruleHash = crmBatchRuleHash(campaign.segmentId, campaign.channel, input.batchSize);
    await writeAturan(execute, campaign.id, { batchSize: input.batchSize });
    // A changed rule updates waiting batch jobs. Done batches keep history.
    await execute(
      "UPDATE scrape_jobs SET parameter = parameter || jsonb_build_object('batchSize',$2::int,'ruleHash',$3::text) " +
        "WHERE job_jenis='campaign-batch' AND status IN ('antre','jeda') AND parameter->>'campaignId'=$1",
      [campaign.id, input.batchSize, ruleHash],
    );
    for (let batchNo = 1; batchNo <= batches; batchNo += 1) {
      await execute(
        "INSERT INTO scrape_jobs (job_jenis, sumber, mode, parameter, status) " +
          "VALUES ('campaign-batch', 'campaign', 'batch', $1::jsonb, 'antre') ON CONFLICT DO NOTHING",
        [
          JSON.stringify({
            campaignId: campaign.id,
            batchNo,
            batchSize: input.batchSize,
            ruleHash,
            origin: "studio-batches",
          }),
        ],
      );
    }
    return {
      done: true,
      reason: null,
      batches,
      eligible,
      refusedHeld: toCount(counts.refused_held),
      refusedBlocked: toCount(counts.refused_blocked),
      refusedOptout: toCount(counts.refused_optout),
    };
  } catch (error) {
    process.stderr.write(`crm main action failed ${error instanceof Error ? error.name : "unknown"}
`);
    return { done: false, reason: "unknown", ...empty };
  }
}

/**
 * Approves the first batch for the recorded rule. Approval binds to the
 * rule hash, so later batches run without new approval while the rule
 * stays the same. A changed rule parks batches for approval again.
 */
export async function approveCrmBatches(
  query: CrmJobQuery,
  execute: CrmJobExecute,
  campaignId: string,
): Promise<CrmBatchActionResult> {
  if (!CAMPAIGN_ID_PATTERN.test(campaignId)) return { done: false, reason: "not-found" };
  try {
    const campaign = await readCampaign(query, campaignId);
    if (!campaign?.segmentId) return { done: false, reason: "not-found" };
    const ruleHash = crmBatchRuleHash(campaign.segmentId, campaign.channel, batchSizeOf(campaign.aturan));
    await writeAturan(execute, campaign.id, { approvedRuleHash: ruleHash });
    await requeueParked(execute, campaign.id, "batch_awaiting_approval");
    return { done: true, reason: null };
  } catch (error) {
    process.stderr.write(`crm main action failed ${error instanceof Error ? error.name : "unknown"}
`);
    return { done: false, reason: "unknown" };
  }
}

/** Kill switch. On holds the next batches. Off releases held batches. */
export async function setCrmKillSwitch(
  query: CrmJobQuery,
  execute: CrmJobExecute,
  input: { campaignId: string; on: boolean },
): Promise<CrmBatchActionResult> {
  if (!CAMPAIGN_ID_PATTERN.test(input.campaignId)) return { done: false, reason: "not-found" };
  try {
    const campaign = await readCampaign(query, input.campaignId);
    if (!campaign) return { done: false, reason: "not-found" };
    await writeAturan(execute, campaign.id, { killSwitch: input.on });
    if (!input.on) await requeueParked(execute, campaign.id, "batch_kill_switch");
    return { done: true, reason: null };
  } catch (error) {
    process.stderr.write(`crm main action failed ${error instanceof Error ? error.name : "unknown"}
`);
    return { done: false, reason: "unknown" };
  }
}

function batchState(
  row: DynamicRecord,
  approved: boolean,
  killSwitch: boolean,
): {
  state: CrmBatchState;
  reason: CrmBatchReason;
} {
  const status = typeof row.status === "string" ? row.status : "";
  const galat = typeof row.galat === "string" ? row.galat : null;
  const known: CrmBatchReason =
    galat === "batch_awaiting_approval" ||
    galat === "batch_kill_switch" ||
    galat === "batch_quiet_hours" ||
    galat === "batch_waiting_previous" ||
    galat === "batch_previous_failed" ||
    galat === "batch_global_kill_switch"
      ? galat
      : galat
        ? "unknown"
        : null;
  if (status === "selesai") return { state: "selesai", reason: null };
  if (status === "berjalan") return { state: "berjalan", reason: null };
  if (status === "gagal" || status === "dibatalkan") return { state: "gagal", reason: known };
  if (status === "jeda") {
    return known === "batch_awaiting_approval"
      ? { state: "menunggu-approval", reason: known }
      : { state: "ditahan", reason: known };
  }
  if (!approved) return { state: "menunggu-approval", reason: "batch_awaiting_approval" };
  if (killSwitch) return { state: "ditahan", reason: "batch_kill_switch" };
  return { state: "antre", reason: null };
}

/** Campaigns with batch rules and every batch row in order. Counts only. */
export async function readCrmBatchesStatus(query: CrmJobQuery): Promise<CrmBatchesStatus> {
  const campaignRows = await query(
    "SELECT id::text AS id, nama, segment_id::text AS segment_id, channel, aturan " +
      "FROM campaigns ORDER BY created_at ASC LIMIT 50",
    [],
  );
  const campaigns = [];
  const byId = new Map<string, { name: string; approvedHash: unknown; killSwitch: boolean }>();
  for (const row of campaignRows) {
    if (typeof row.id !== "string") continue;
    const aturan = toAturan(row.aturan);
    const batchSize = batchSizeOf(aturan);
    const segmentId = typeof row.segment_id === "string" ? row.segment_id : null;
    const channel = typeof row.channel === "string" ? row.channel : "whatsapp";
    const approved = segmentId !== null && aturan.approvedRuleHash === crmBatchRuleHash(segmentId, channel, batchSize);
    const name = typeof row.nama === "string" ? row.nama.slice(0, 120) : "";
    campaigns.push({ id: row.id, name, batchSize, killSwitch: aturan.killSwitch === true, approved });
    byId.set(row.id, { name, approvedHash: aturan.approvedRuleHash, killSwitch: aturan.killSwitch === true });
  }
  const rows = await query(
    "SELECT parameter->>'campaignId' AS campaign_id, " +
      "(parameter->>'batchNo')::int AS batch_no, (parameter->>'batchSize')::int AS batch_size, " +
      "parameter->>'ruleHash' AS rule_hash, status, galat, progres " +
      "FROM scrape_jobs WHERE job_jenis='campaign-batch' " +
      "ORDER BY parameter->>'campaignId', (parameter->>'batchNo')::int LIMIT 200",
    [],
  );
  const batches: CrmBatchRow[] = [];
  for (const row of rows) {
    const campaignId = typeof row.campaign_id === "string" ? row.campaign_id : "";
    const campaign = byId.get(campaignId);
    if (!campaign) continue;
    const progres = toAturan(row.progres);
    const result = toAturan(progres.result);
    const approved = campaign.approvedHash === row.rule_hash;
    const derived = batchState(row, approved, campaign.killSwitch);
    batches.push({
      campaignId,
      campaignName: campaign.name,
      batchNo: Math.max(1, toCount(row.batch_no)),
      batchSize: Math.max(1, toCount(row.batch_size)),
      state: derived.state,
      reason: derived.reason,
      drafted: toCount(result.drafted),
      refusedHeld: toCount(result.refusedHeld),
      refusedBlocked: toCount(result.refusedBlocked),
      refusedOptout: toCount(result.refusedOptout),
      sent: 0,
    });
  }
  return { state: "active", campaigns, batches };
}
