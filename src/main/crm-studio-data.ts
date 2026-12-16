/**
 * CRM Studio read model for the BINDER main process.
 *
 * Trust rules:
 * - All SQL text is fixed in this file.
 * - Renderer input never becomes SQL text. Each value is a bound parameter.
 * - The caller sends each query through the version 1 database gateway
 *   with the read scope token. This file never sees the token.
 * - No secret and no file path is put in a query or in a result.
 * - Each database value is unknown. Each value is checked and clipped
 *   before it goes to the renderer.
 * - A query error is not caught here. The caller maps it to state "failed".
 */

import type {
  CrmStudioCampaignRow,
  CrmStudioDraftRow,
  CrmStudioLead,
  CrmStudioLeadDetail,
  CrmStudioLeadRow,
  CrmStudioLeads,
  CrmStudioLeadsInput,
  CrmStudioOverview,
  CrmStudioStage,
} from "@openbot/contracts/ipc";
import { type DynamicRecord, isDynamicRecord } from "@openbot/contracts/runtime-values";

export type CrmStudioQuery = (sql: string, params: readonly unknown[]) => Promise<readonly DynamicRecord[]>;

type Row = DynamicRecord;

// Limits for text fields.
const MAX_ID = 64;
const MAX_NAME = 300;
const MAX_PHONE = 40;
const MAX_EMAIL = 320;
const MAX_WEBSITE = 500;
const MAX_SOCIAL = 500;
const MAX_ADDRESS = 500;
const MAX_CITY = 200;
const MAX_CATEGORY = 200;
const MAX_SOURCE = 100;
const MAX_CHANNEL = 60;
const MAX_STATUS = 60;
const MAX_CAMPAIGN_NAME = 300;
const MAX_SEGMENT_NAME = 300;
const MAX_BODY = 4000;
const MAX_REASON = 1000;
const MAX_CTA = 500;
const MAX_DIRECTION = 20;
const MAX_TIME = 64;

const STAGES: readonly CrmStudioStage[] = ["cold", "warm", "hot", "tunda", "blokir"];

const UUID_PATTERN = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;

// Invalid phone rule (R21). A lead with this condition has no valid phone.
const INVALID_PHONE_SQL = "(l.telepon IS NULL OR l.telepon = '' OR l.telepon !~ '^62[0-9]{8,13}$')";

// Columns shared by the list query and the detail query.
const LEAD_COLUMNS = `
  l.id::text AS id,
  l.nama AS name,
  l.telepon AS phone,
  l.telepon_lain AS other_phone,
  l.email AS email,
  l.website AS website,
  l.sosial AS social,
  l.alamat AS address,
  l.kota AS city,
  l.kategori AS category,
  l.skor AS score,
  l.sumber AS source,
  ls.kategori AS stage,
  ls.campaign_id::text AS campaign_id,
  c.nama AS campaign_name,
  (NOT ${INVALID_PHONE_SQL}) AS valid_phone,
  l.tertahan AS held`;

// Joins shared by the list query and the detail query.
// The campaign is the one that handles the lead (R22b).
const LEAD_JOINS = `
  FROM leads l
  LEFT JOIN lead_stages ls ON ls.lead_id = l.id
  LEFT JOIN campaigns c ON c.id = ls.campaign_id`;

const SQL_FUNNEL_STAGES = `
  SELECT kategori AS stage, COUNT(*)::int AS total
  FROM lead_stages
  GROUP BY kategori`;

const SQL_FUNNEL_LEADS = `
  SELECT
    COUNT(*)::int AS total,
    (COUNT(*) FILTER (WHERE ${INVALID_PHONE_SQL.replaceAll("l.", "")}))::int AS invalid
  FROM leads`;

const SQL_SEGMENTS = `
  SELECT s.id::text AS id, s.nama AS name, COUNT(lsg.lead_id)::int AS lead_count
  FROM segments s
  LEFT JOIN lead_segments lsg ON lsg.segment_id = s.id
  GROUP BY s.id, s.nama
  ORDER BY s.nama ASC
  LIMIT 200`;

const SQL_CAMPAIGNS = `
  SELECT
    c.id::text AS id,
    c.nama AS name,
    c.channel AS channel,
    c.status AS status,
    sg.nama AS segment_name,
    COUNT(st.lead_id)::int AS lead_count,
    COUNT(st.lead_id) FILTER (WHERE st.kategori = 'cold')::int AS cold,
    COUNT(st.lead_id) FILTER (WHERE st.kategori = 'warm')::int AS warm,
    COUNT(st.lead_id) FILTER (WHERE st.kategori = 'hot')::int AS hot
  FROM campaigns c
  LEFT JOIN segments sg ON sg.id = c.segment_id
  LEFT JOIN lead_stages st ON st.campaign_id = c.id
  GROUP BY c.id, c.nama, c.channel, c.status, c.created_at, sg.nama
  ORDER BY c.created_at ASC, c.id ASC
  LIMIT 200`;

const SQL_DRAFTS = `
  SELECT
    m.id::text AS id,
    m.lead_id::text AS lead_id,
    l.nama AS lead_name,
    c.nama AS campaign_name,
    m.channel AS channel,
    m.isi AS body,
    m.waktu AS created_at,
    l.tertahan AS held,
    ls.kategori AS stage,
    m.status AS status,
    m.catatan_antrean AS queue_note
  FROM messages m
  JOIN leads l ON l.id = m.lead_id
  LEFT JOIN campaigns c ON c.id = m.campaign_id
  LEFT JOIN lead_stages ls ON ls.lead_id = l.id
  WHERE m.status IN ('draf', 'antrean') AND m.arah = 'keluar'
  ORDER BY m.waktu DESC, m.id DESC
  LIMIT 100`;

const SQL_LEAD_DETAIL = `
  SELECT ${LEAD_COLUMNS},
    ls.alasan AS reason,
    ls.cta AS cta,
    ls.tahap_percakapan AS conversation_step,
    ls.updated_at AS updated_at
  ${LEAD_JOINS}
  WHERE l.id = $1::uuid
  LIMIT 1`;

const SQL_LEAD_SEGMENTS = `
  SELECT s.id::text AS id, s.nama AS name
  FROM lead_segments lsg
  JOIN segments s ON s.id = lsg.segment_id
  WHERE lsg.lead_id = $1::uuid
  ORDER BY s.nama ASC
  LIMIT 50`;

const SQL_LEAD_MESSAGES = `
  SELECT
    m.id::text AS id,
    m.arah AS direction,
    m.channel AS channel,
    m.status AS status,
    m.isi AS body,
    m.waktu AS at
  FROM messages m
  WHERE m.lead_id = $1::uuid
  ORDER BY m.waktu DESC, m.id DESC
  LIMIT 20`;

// ---------- Empty results ----------

function emptyFunnel(): CrmStudioOverview["funnel"] {
  return { cold: 0, warm: 0, hot: 0, tunda: 0, blokir: 0, invalid: 0, total: 0 };
}

export function emptyCrmStudioOverview(state: "inactive" | "failed"): CrmStudioOverview {
  return { state, funnel: emptyFunnel(), segments: [], campaigns: [], drafts: [] };
}

export function emptyCrmStudioLeads(state: "inactive" | "failed"): CrmStudioLeads {
  return { state, total: 0, leads: [] };
}

export function emptyCrmStudioLeadDetail(state: "inactive" | "failed"): CrmStudioLeadDetail {
  return { state, lead: null };
}

// ---------- Value checks ----------

// Required text. A value that is not a string becomes an empty string.
function text(value: unknown, max: number): string {
  return typeof value === "string" ? value.slice(0, max) : "";
}

// Optional text. A value that is not a string, or is blank, becomes null.
// The inner spacing stays as it was.
function nullableText(value: unknown, max: number): string | null {
  if (typeof value !== "string") {
    return null;
  }
  if (value.trim().length === 0) {
    return null;
  }
  return value.slice(0, max);
}

// Count or score. Finite integer, minimum 0.
function count(value: unknown): number {
  const n = Number(value);
  if (!Number.isFinite(n)) {
    return 0;
  }
  return Math.max(0, Math.trunc(n));
}

function stageOf(value: unknown): CrmStudioStage | null {
  return STAGES.find((stage) => stage === value) ?? null;
}

// The gateway returns JSON, so a time value is usually an ISO string.
function isoText(value: unknown): string {
  if (typeof value === "string") {
    return value.slice(0, MAX_TIME);
  }
  if (value instanceof Date && Number.isFinite(value.getTime())) {
    return value.toISOString();
  }
  return "";
}

// Make a short summary "platform: handle" from the social JSON value.
function socialSummary(value: unknown): string | null {
  let data: unknown = value;
  if (typeof data === "string") {
    try {
      data = JSON.parse(data);
    } catch {
      return null;
    }
  }
  if (!isDynamicRecord(data)) {
    return null;
  }
  const parts: string[] = [];
  const platforms = Object.keys(data).sort();
  for (const platform of platforms) {
    const handle = data[platform];
    if (typeof handle === "string" && handle.trim().length > 0) {
      parts.push(`${platform}: ${handle}`);
    }
  }
  if (parts.length === 0) {
    return null;
  }
  return parts.join(", ").slice(0, MAX_SOCIAL);
}

// ---------- Row mapping ----------

function mapLeadRow(row: Row): CrmStudioLeadRow {
  return {
    id: text(row.id, MAX_ID),
    name: text(row.name, MAX_NAME),
    phone: nullableText(row.phone, MAX_PHONE),
    otherPhone: nullableText(row.other_phone, MAX_PHONE),
    email: nullableText(row.email, MAX_EMAIL),
    website: nullableText(row.website, MAX_WEBSITE),
    social: socialSummary(row.social),
    address: nullableText(row.address, MAX_ADDRESS),
    city: nullableText(row.city, MAX_CITY),
    category: nullableText(row.category, MAX_CATEGORY),
    score: count(row.score),
    source: text(row.source, MAX_SOURCE),
    stage: stageOf(row.stage),
    campaignId: nullableText(row.campaign_id, MAX_ID),
    campaignName: nullableText(row.campaign_name, MAX_CAMPAIGN_NAME),
    validPhone: row.valid_phone === true,
    held: row.held === true,
  };
}

function mapCampaignRow(row: Row): CrmStudioCampaignRow {
  return {
    id: text(row.id, MAX_ID),
    name: text(row.name, MAX_CAMPAIGN_NAME),
    channel: text(row.channel, MAX_CHANNEL),
    status: text(row.status, MAX_STATUS),
    segmentName: nullableText(row.segment_name, MAX_SEGMENT_NAME),
    leadCount: count(row.lead_count),
    cold: count(row.cold),
    warm: count(row.warm),
    hot: count(row.hot),
  };
}

function mapDraftRow(row: Row): CrmStudioDraftRow {
  return {
    id: text(row.id, MAX_ID),
    leadId: text(row.lead_id, MAX_ID),
    leadName: text(row.lead_name, MAX_NAME),
    campaignName: nullableText(row.campaign_name, MAX_CAMPAIGN_NAME),
    channel: text(row.channel, MAX_CHANNEL),
    body: text(row.body, MAX_BODY),
    createdAt: isoText(row.created_at),
    held: row.held === true,
    stage: stageOf(row.stage),
    queued: row.status === "antrean",
    queueNote: nullableText(row.queue_note, 300),
  };
}

// ---------- Overview ----------

export async function readCrmStudioOverview(query: CrmStudioQuery): Promise<CrmStudioOverview> {
  const [stageRows, leadRows, segmentRows, campaignRows, draftRows] = await Promise.all([
    query(SQL_FUNNEL_STAGES, []),
    query(SQL_FUNNEL_LEADS, []),
    query(SQL_SEGMENTS, []),
    query(SQL_CAMPAIGNS, []),
    query(SQL_DRAFTS, []),
  ]);

  const funnel = emptyFunnel();
  for (const row of stageRows) {
    const stage = stageOf(row.stage);
    if (stage !== null) {
      funnel[stage] = count(row.total);
    }
  }
  const leadTotals = leadRows[0];
  if (leadTotals !== undefined) {
    funnel.total = count(leadTotals.total);
    funnel.invalid = count(leadTotals.invalid);
  }

  return {
    state: "active",
    funnel,
    segments: segmentRows.map((row) => ({
      id: text(row.id, MAX_ID),
      name: text(row.name, MAX_SEGMENT_NAME),
      leadCount: count(row.lead_count),
    })),
    campaigns: campaignRows.map(mapCampaignRow),
    drafts: draftRows.map(mapDraftRow),
  };
}

// ---------- Lead list ----------

export async function readCrmStudioLeads(query: CrmStudioQuery, input: CrmStudioLeadsInput): Promise<CrmStudioLeads> {
  const conditions: string[] = [];
  const params: unknown[] = [];

  // Choose a fixed fragment for the stage filter.
  if (input.stage === "invalid") {
    conditions.push(INVALID_PHONE_SQL);
  } else if (input.stage !== "all") {
    const stage = stageOf(input.stage);
    if (stage === null) {
      // Unknown stage value. Return no rows.
      return { state: "active", total: 0, leads: [] };
    }
    params.push(stage);
    conditions.push(`ls.kategori = $${params.length}`);
  }

  // The campaign value is a bound parameter. Check the UUID shape first.
  if (input.campaignId !== null) {
    if (typeof input.campaignId !== "string" || !UUID_PATTERN.test(input.campaignId)) {
      return { state: "active", total: 0, leads: [] };
    }
    params.push(input.campaignId);
    conditions.push(`ls.campaign_id = $${params.length}::uuid`);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

  const listSql = `
  SELECT ${LEAD_COLUMNS}
  ${LEAD_JOINS}
  ${where}
  ORDER BY l.skor DESC, l.nama ASC
  LIMIT 500`;

  const countSql = `
  SELECT COUNT(*)::int AS total
  FROM leads l
  LEFT JOIN lead_stages ls ON ls.lead_id = l.id
  ${where}`;

  const [rows, countRows] = await Promise.all([query(listSql, params), query(countSql, params)]);

  const first = countRows[0];
  return {
    state: "active",
    total: first === undefined ? 0 : count(first.total),
    leads: rows.map(mapLeadRow),
  };
}

// ---------- Lead detail ----------

export async function readCrmStudioLead(query: CrmStudioQuery, leadId: string): Promise<CrmStudioLeadDetail> {
  if (typeof leadId !== "string" || !UUID_PATTERN.test(leadId)) {
    return { state: "active", lead: null };
  }

  const leadRows = await query(SQL_LEAD_DETAIL, [leadId]);
  const row = leadRows[0];
  if (row === undefined) {
    return { state: "active", lead: null };
  }

  const [segmentRows, messageRows] = await Promise.all([
    query(SQL_LEAD_SEGMENTS, [leadId]),
    query(SQL_LEAD_MESSAGES, [leadId]),
  ]);

  const updatedAt = isoText(row.updated_at);

  const lead: CrmStudioLead = {
    ...mapLeadRow(row),
    reason: nullableText(row.reason, MAX_REASON),
    cta: nullableText(row.cta, MAX_CTA),
    conversationStep: count(row.conversation_step),
    segments: segmentRows.map((segment) => text(segment.name, MAX_SEGMENT_NAME)).filter((name) => name.length > 0),
    segmentIds: segmentRows.map((segment) => text(segment.id, MAX_ID)).filter((id) => id.length > 0),
    messages: messageRows.map((message) => ({
      id: text(message.id, MAX_ID),
      direction: text(message.direction, MAX_DIRECTION),
      channel: text(message.channel, MAX_CHANNEL),
      status: text(message.status, MAX_STATUS),
      body: text(message.body, MAX_BODY),
      at: isoText(message.at),
    })),
    updatedAt: updatedAt.length > 0 ? updatedAt : null,
  };

  return { state: "active", lead };
}
