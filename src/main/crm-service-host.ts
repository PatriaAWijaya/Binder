// The bundled CRM child service host. One role: `crm-studio-ui`.
// The worker and the six MCP plugins are Python sidecars. The main process forks it with
// Electron utilityProcess in the app and with a plain child process in tests.
//
// The first stdin line is the config JSON from the main process. It carries
// the database gateway port and this child's own gateway token, so the token
// never sits in the environment. The service port arrives in
// BINDER_SERVICE_PORT from the supervisor. Every role binds 127.0.0.1 only,
// answers a real /health request, and reaches the database only through the
// gateway. No role opens the PGlite files.
//
// The Studio page is the full read surface: funnel, the lead table with
// stage and campaign filters (R22, campaign is the handler), one lead
// detail, segments, campaigns, and follow up drafts. It is GET only with
// the read scope token. Writes stay in the app, so this loopback page
// never carries a write token and needs no form secret. Channel sending
// belongs to the main process guard.

import { createServer, type ServerResponse } from "node:http";

type Role = "crm-studio-ui";

interface HostConfig {
  role: Role;
  gatewayPort: number;
  gatewayToken: string;
  studioText?: Record<string, string>;
}

interface Counts {
  leads: number;
  campaigns: number;
  waiting: number;
}

const port = Number(process.env.BINDER_SERVICE_PORT ?? "0");
if (!Number.isInteger(port) || port <= 0) {
  process.stderr.write("crm service host: BINDER_SERVICE_PORT is missing\n");
  process.exit(2);
}

let config: HostConfig | null = null;
let gatewayConnected = false;
let lastCounts: Counts | null = null;
let lastPollAt: number | null = null;

interface JsonRecord {
  readonly [key: string]: unknown;
}

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseConfig(value: unknown): HostConfig | null {
  if (!isRecord(value)) return null;
  if (value.role !== "crm-studio-ui") return null;
  if (typeof value.gatewayPort !== "number" || typeof value.gatewayToken !== "string") return null;
  const rawText = isRecord(value.studioText) ? value.studioText : undefined;
  const studioText: Record<string, string> | undefined = rawText
    ? Object.fromEntries(
        Object.entries(rawText).filter((entry): entry is [string, string] => typeof entry[1] === "string"),
      )
    : undefined;
  return { role: value.role, gatewayPort: value.gatewayPort, gatewayToken: value.gatewayToken, studioText };
}

function log(message: string): void {
  process.stdout.write(`${message}\n`);
}

async function gatewayPost(body: { version: 1; kind: string; sql?: string; params?: unknown[] }): Promise<JsonRecord> {
  if (!config) throw new Error("config missing");
  const response = await fetch(`http://127.0.0.1:${config.gatewayPort}/v1/database`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${config.gatewayToken}`,
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10_000),
  });
  const parsed = await response.json().catch(() => null);
  if (!response.ok || !isRecord(parsed) || parsed.ok !== true || !isRecord(parsed.result)) {
    throw new Error(`gateway answered ${response.status}`);
  }
  gatewayConnected = true;
  return parsed.result;
}

async function readCounts(): Promise<Counts> {
  const result = await gatewayPost({
    version: 1,
    kind: "query",
    sql:
      "SELECT (SELECT count(*)::int FROM leads) AS leads, " +
      "(SELECT count(*)::int FROM campaigns) AS campaigns, " +
      "(SELECT count(*)::int FROM antrean_balasan WHERE status = 'menunggu') AS waiting",
    params: [],
  });
  const rows = isRecord(result) && Array.isArray(result.rows) ? result.rows : [];
  const row = isRecord(rows[0]) ? rows[0] : {};
  lastCounts = {
    leads: Number(row.leads ?? 0),
    campaigns: Number(row.campaigns ?? 0),
    waiting: Number(row.waiting ?? 0),
  };
  lastPollAt = Date.now();
  return lastCounts;
}

async function pollOnce(): Promise<void> {
  try {
    await readCounts();
  } catch {
    gatewayConnected = false;
  }
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/gu, (char) => `&#${char.charCodeAt(0)};`);
}

const DEFAULT_TEXT: Record<string, string> = {
  title: "CRM Studio",
  description: "Your local CRM database on this computer.",
  leads: "Leads",
  campaigns: "Campaigns",
  waiting: "Waiting replies",
  empty: "The database is not answering yet. Go back to the app and check the CRM Studio status.",
  funnelHeading: "Lead stages",
  totalLeads: "All leads",
  stageAll: "All stages",
  stageCold: "Cold",
  stageWarm: "Warm",
  stageHot: "Hot",
  stageTunda: "Paused",
  stageBlokir: "Blocked",
  stageInvalid: "Invalid number",
  stageNone: "No stage yet",
  leadsHeading: "Leads",
  stageFilter: "Stage",
  campaignFilter: "Campaign",
  allCampaigns: "All campaigns",
  applyFilters: "Apply Filters",
  leadCount: "Showing {shown} of {total} leads.",
  colName: "Name",
  colStage: "Stage",
  colCampaign: "Campaign",
  colScore: "Score",
  colPhone: "Phone",
  colOtherPhone: "Other phone",
  colEmail: "Email",
  colWebsite: "Website",
  colSocial: "Social media",
  colAddress: "Address",
  colCity: "City",
  colCategory: "Category",
  colSource: "Source",
  colAction: "Action",
  viewDetail: "View Detail",
  detailHeading: "Lead detail",
  backToLeads: "Back to Leads",
  detailMissing: "This lead is no longer in the database.",
  emptyLeads: "No leads match this filter.",
  emptyAllLeads: "No leads yet. This database is empty.",
  emptyAllLeadsAction:
    "Add your first leads from the Scrape tab in the app, or ask an agent to add a lead. New leads appear here and in the Data tab.",
  segmentsHeading: "Segments",
  segmentName: "Segment name",
  emptySegments: "No segments yet.",
  campaignsHeading: "Campaigns",
  campaignChannel: "Channel",
  campaignStatus: "Status",
  campaignSegment: "Segment",
  campaignLeads: "Leads handled",
  emptyCampaigns: "No campaigns yet.",
  draftsHeading: "Follow up drafts",
  emptyDrafts: "No follow up drafts yet.",
  draftFor: "Draft for {name}",
  noValue: "Not filled yet",
  validPhone: "Valid number",
  invalidPhone: "Invalid number",
  fieldReason: "Stage reason",
  fieldCta: "Next step offer",
  fieldConversationStep: "Conversation step",
  fieldSegments: "Segments",
  fieldUpdatedAt: "Last updated",
  messagesHeading: "Recent messages",
  noMessages: "No messages with this lead yet.",
  refresh: "Read Data Again",
};

const STAGE_KEYS = ["cold", "warm", "hot", "tunda", "blokir"] as const;
const UUID_PATTERN = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;
const INVALID_PHONE_SQL = "(l.telepon IS NULL OR l.telepon = '' OR l.telepon !~ '^62[0-9]{8,13}$')";
const LEAD_COLUMNS =
  "l.id::text AS id, l.nama AS name, l.telepon AS phone, l.telepon_lain AS other_phone, " +
  "l.email AS email, l.website AS website, l.sosial AS social, l.alamat AS address, l.kota AS city, " +
  "l.kategori AS category, l.skor AS score, l.sumber AS source, ls.kategori AS stage, " +
  "c.nama AS campaign_name, (NOT " +
  INVALID_PHONE_SQL +
  ") AS valid_phone";
const LEAD_JOINS =
  "FROM leads l LEFT JOIN lead_stages ls ON ls.lead_id = l.id LEFT JOIN campaigns c ON c.id = ls.campaign_id";

async function queryRows(sql: string, params: unknown[] = []): Promise<JsonRecord[]> {
  const result = await gatewayPost({ version: 1, kind: "query", sql, params });
  return Array.isArray(result.rows) ? result.rows.filter(isRecord) : [];
}

function cellText(value: unknown): string {
  return typeof value === "string" ? value : value === null || value === undefined ? "" : String(value);
}

function socialText(value: unknown): string {
  let data: unknown = value;
  if (typeof data === "string") {
    try {
      data = JSON.parse(data);
    } catch {
      return "";
    }
  }
  if (!isRecord(data)) return "";
  const parts: string[] = [];
  for (const key of Object.keys(data).sort()) {
    const handle = data[key];
    if (typeof handle === "string" && handle.trim().length > 0) parts.push(`${key}: ${handle}`);
  }
  return parts.join(", ");
}

async function studioPage(response: ServerResponse, url: URL): Promise<void> {
  const text: Record<string, string> = { ...DEFAULT_TEXT, ...(config?.studioText ?? {}) };
  const t = (key: string): string => escapeHtml(text[key] ?? DEFAULT_TEXT[key] ?? key);
  const stageLabel = (stage: string): string =>
    t(
      stage === "cold"
        ? "stageCold"
        : stage === "warm"
          ? "stageWarm"
          : stage === "hot"
            ? "stageHot"
            : stage === "tunda"
              ? "stageTunda"
              : stage === "blokir"
                ? "stageBlokir"
                : stage === "invalid"
                  ? "stageInvalid"
                  : stage === "all"
                    ? "stageAll"
                    : "stageNone",
    );
  const requestedStage = url.searchParams.get("stage") ?? "all";
  const stage = [...STAGE_KEYS, "invalid", "all"].includes(requestedStage) ? requestedStage : "all";
  const requestedCampaign = url.searchParams.get("campaign") ?? "";
  const campaign = UUID_PATTERN.test(requestedCampaign) ? requestedCampaign : "";
  const leadId = url.searchParams.get("lead") ?? "";

  let body: string;
  try {
    const [stageRows, totalRows, segmentRows, campaignRows, draftRows] = await Promise.all([
      queryRows("SELECT kategori AS stage, COUNT(*)::int AS total FROM lead_stages GROUP BY kategori"),
      queryRows(
        "SELECT COUNT(*)::int AS total, (COUNT(*) FILTER (WHERE " +
          INVALID_PHONE_SQL.replaceAll("l.", "") +
          "))::int AS invalid FROM leads",
      ),
      queryRows(
        "SELECT s.id::text AS id, s.nama AS name, COUNT(lsg.lead_id)::int AS lead_count FROM segments s " +
          "LEFT JOIN lead_segments lsg ON lsg.segment_id = s.id GROUP BY s.id, s.nama ORDER BY s.nama ASC LIMIT 200",
      ),
      queryRows(
        "SELECT c.id::text AS id, c.nama AS name, c.channel AS channel, c.status AS status, " +
          "sg.nama AS segment_name, COUNT(st.lead_id)::int AS lead_count FROM campaigns c " +
          "LEFT JOIN segments sg ON sg.id = c.segment_id LEFT JOIN lead_stages st ON st.campaign_id = c.id " +
          "GROUP BY c.id, c.nama, c.channel, c.status, c.created_at, sg.nama ORDER BY c.created_at ASC, c.id ASC LIMIT 200",
      ),
      queryRows(
        "SELECT m.id::text AS id, l.nama AS lead_name, c.nama AS campaign_name, m.channel AS channel, " +
          "m.isi AS body, m.waktu AS created_at FROM messages m JOIN leads l ON l.id = m.lead_id " +
          "LEFT JOIN campaigns c ON c.id = m.campaign_id " +
          "WHERE m.status IN ('draf', 'antrean') AND m.arah = 'keluar' ORDER BY m.waktu DESC, m.id DESC LIMIT 100",
      ),
    ]);
    gatewayConnected = true;
    const funnel: Record<string, number> = { cold: 0, warm: 0, hot: 0, tunda: 0, blokir: 0, invalid: 0, total: 0 };
    for (const row of stageRows) {
      const key = cellText(row.stage);
      if (key in funnel) funnel[key] = Number(row.total ?? 0);
    }
    funnel.total = Number(totalRows[0]?.total ?? 0);
    funnel.invalid = Number(totalRows[0]?.invalid ?? 0);

    const conditions: string[] = [];
    const params: unknown[] = [];
    if (stage === "invalid") conditions.push(INVALID_PHONE_SQL);
    else if (stage !== "all") {
      params.push(stage);
      conditions.push(`ls.kategori = $${params.length}`);
    }
    if (campaign) {
      params.push(campaign);
      conditions.push(`ls.campaign_id = $${params.length}::uuid`);
    }
    const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
    const [leadRows, leadCountRows] = await Promise.all([
      queryRows(`SELECT ${LEAD_COLUMNS} ${LEAD_JOINS} ${where} ORDER BY l.skor DESC, l.nama ASC LIMIT 500`, params),
      queryRows(
        `SELECT COUNT(*)::int AS total FROM leads l LEFT JOIN lead_stages ls ON ls.lead_id = l.id ${where}`,
        params,
      ),
    ]);
    const leadTotal = Number(leadCountRows[0]?.total ?? 0);
    const val = (value: unknown): string => escapeHtml(cellText(value) || (text.noValue ?? ""));
    const stageCell = (value: unknown): string =>
      `<span class="dot" data-stage="${escapeHtml(cellText(value) || "none")}" aria-hidden="true"></span>${stageLabel(cellText(value))}`;
    const phoneCell = (row: JsonRecord): string =>
      `${val(row.phone)} <span class="valid" data-valid="${row.valid_phone === true ? "yes" : "no"}">${row.valid_phone === true ? t("validPhone") : t("invalidPhone")}</span>`;

    const funnelHtml = [...STAGE_KEYS, "invalid", "total"]
      .map(
        (key) =>
          `<li><span class="dot" data-stage="${key}" aria-hidden="true"></span><span>${key === "total" ? t("totalLeads") : stageLabel(key)}</span><strong>${funnel[key] ?? 0}</strong></li>`,
      )
      .join("");
    const stageOptions = ["all", ...STAGE_KEYS, "invalid"]
      .map((option) => `<option value="${option}"${option === stage ? " selected" : ""}>${stageLabel(option)}</option>`)
      .join("");
    const campaignOptions =
      `<option value=""${campaign === "" ? " selected" : ""}>${t("allCampaigns")}</option>` +
      campaignRows
        .map(
          (row) =>
            `<option value="${escapeHtml(cellText(row.id))}"${cellText(row.id) === campaign ? " selected" : ""}>${escapeHtml(cellText(row.name))}</option>`,
        )
        .join("");
    const leadCountText = escapeHtml(
      (text.leadCount ?? "").replace("{shown}", String(leadRows.length)).replace("{total}", String(leadTotal)),
    );
    const leadsHtml =
      leadRows.length === 0
        ? funnel.total === 0
          ? `<div class="empty" role="status"><p><strong>${t("emptyAllLeads")}</strong></p><p>${t("emptyAllLeadsAction")}</p></div>`
          : `<p class="empty">${t("emptyLeads")}</p>`
        : `<div class="table-wrap"><table><thead><tr><th>${t("colName")}</th><th>${t("colStage")}</th><th>${t("colCampaign")}</th><th class="num">${t("colScore")}</th><th>${t("colPhone")}</th><th>${t("colOtherPhone")}</th><th>${t("colEmail")}</th><th>${t("colWebsite")}</th><th>${t("colSocial")}</th><th>${t("colAddress")}</th><th>${t("colCity")}</th><th>${t("colCategory")}</th><th>${t("colSource")}</th><th>${t("colAction")}</th></tr></thead><tbody>` +
          leadRows
            .map(
              (row) =>
                `<tr><td>${escapeHtml(cellText(row.name))}</td><td>${stageCell(row.stage)}</td><td>${val(row.campaign_name)}</td>` +
                `<td class="num">${Number(row.score ?? 0)}</td><td>${phoneCell(row)}</td><td>${val(row.other_phone)}</td>` +
                `<td>${val(row.email)}</td><td>${val(row.website)}</td><td>${val(socialText(row.social))}</td>` +
                `<td>${val(row.address)}</td><td>${val(row.city)}</td><td>${val(row.category)}</td><td>${escapeHtml(cellText(row.source))}</td>` +
                `<td><a class="button secondary" href="/?lead=${encodeURIComponent(cellText(row.id))}">${t("viewDetail")}</a></td></tr>`,
            )
            .join("") +
          `</tbody></table></div>`;

    let detailHtml = "";
    if (leadId && UUID_PATTERN.test(leadId)) {
      const detailRows = await queryRows(
        `SELECT ${LEAD_COLUMNS}, ls.alasan AS reason, ls.cta AS cta, ls.tahap_percakapan AS conversation_step, ` +
          `ls.updated_at AS updated_at ${LEAD_JOINS} WHERE l.id = $1::uuid LIMIT 1`,
        [leadId],
      );
      const lead = detailRows[0];
      if (!lead) {
        detailHtml = `<section><h2>${t("detailHeading")}</h2><p class="empty">${t("detailMissing")}</p><a class="button secondary" href="/">${t("backToLeads")}</a></section>`;
      } else {
        const [leadSegments, leadMessages] = await Promise.all([
          queryRows(
            "SELECT s.nama AS name FROM lead_segments lsg JOIN segments s ON s.id = lsg.segment_id " +
              "WHERE lsg.lead_id = $1::uuid ORDER BY s.nama ASC LIMIT 50",
            [leadId],
          ),
          queryRows(
            "SELECT m.arah AS direction, m.channel AS channel, m.status AS status, m.isi AS body, m.waktu AS at " +
              "FROM messages m WHERE m.lead_id = $1::uuid ORDER BY m.waktu DESC, m.id DESC LIMIT 20",
            [leadId],
          ),
        ]);
        const field = (label: string, value: string): string => `<div><dt>${label}</dt><dd>${value}</dd></div>`;
        detailHtml =
          `<section><h2>${t("detailHeading")}: ${escapeHtml(cellText(lead.name))}</h2><dl class="detail">` +
          field(t("colPhone"), phoneCell(lead)) +
          field(t("colOtherPhone"), val(lead.other_phone)) +
          field(t("colEmail"), val(lead.email)) +
          field(t("colWebsite"), val(lead.website)) +
          field(t("colSocial"), val(socialText(lead.social))) +
          field(t("colAddress"), val(lead.address)) +
          field(t("colCity"), val(lead.city)) +
          field(t("colCategory"), val(lead.category)) +
          field(t("colSource"), escapeHtml(cellText(lead.source))) +
          field(t("colStage"), stageCell(lead.stage)) +
          field(t("colCampaign"), val(lead.campaign_name)) +
          field(t("colScore"), String(Number(lead.score ?? 0))) +
          field(t("fieldReason"), val(lead.reason)) +
          field(t("fieldCta"), val(lead.cta)) +
          field(t("fieldConversationStep"), String(Number(lead.conversation_step ?? 0))) +
          field(
            t("fieldSegments"),
            leadSegments.length > 0
              ? escapeHtml(leadSegments.map((row) => cellText(row.name)).join(", "))
              : t("noValue"),
          ) +
          field(t("fieldUpdatedAt"), val(lead.updated_at)) +
          `</dl><h3>${t("messagesHeading")}</h3>` +
          (leadMessages.length === 0
            ? `<p class="empty">${t("noMessages")}</p>`
            : `<ul class="list">${leadMessages
                .map(
                  (row) =>
                    `<li><p class="meta">${escapeHtml(cellText(row.direction))} · ${escapeHtml(cellText(row.channel))} · ${escapeHtml(cellText(row.status))} · ${escapeHtml(cellText(row.at))}</p><p>${escapeHtml(cellText(row.body))}</p></li>`,
                )
                .join("")}</ul>`) +
          `<a class="button secondary" href="/">${t("backToLeads")}</a></section>`;
      }
    }

    const segmentsHtml =
      segmentRows.length === 0
        ? `<p class="empty">${t("emptySegments")}</p>`
        : `<div class="table-wrap"><table><thead><tr><th>${t("segmentName")}</th><th class="num">${t("leads")}</th></tr></thead><tbody>` +
          segmentRows
            .map(
              (row) =>
                `<tr><td>${escapeHtml(cellText(row.name))}</td><td class="num">${Number(row.lead_count ?? 0)}</td></tr>`,
            )
            .join("") +
          `</tbody></table></div>`;
    const campaignsHtml =
      campaignRows.length === 0
        ? `<p class="empty">${t("emptyCampaigns")}</p>`
        : `<div class="table-wrap"><table><thead><tr><th>${t("colName")}</th><th>${t("campaignChannel")}</th><th>${t("campaignStatus")}</th><th>${t("campaignSegment")}</th><th class="num">${t("campaignLeads")}</th></tr></thead><tbody>` +
          campaignRows
            .map(
              (row) =>
                `<tr><td>${escapeHtml(cellText(row.name))}</td><td>${escapeHtml(cellText(row.channel))}</td><td>${escapeHtml(cellText(row.status))}</td><td>${val(row.segment_name)}</td><td class="num">${Number(row.lead_count ?? 0)}</td></tr>`,
            )
            .join("") +
          `</tbody></table></div>`;
    const draftsHtml =
      draftRows.length === 0
        ? `<p class="empty">${t("emptyDrafts")}</p>`
        : `<ul class="list">${draftRows
            .map(
              (row) =>
                `<li><p class="meta"><strong>${escapeHtml((text.draftFor ?? "").replace("{name}", cellText(row.lead_name)))}</strong> · ${val(row.campaign_name)} · ${escapeHtml(cellText(row.channel))} · ${escapeHtml(cellText(row.created_at))}</p><p>${escapeHtml(cellText(row.body))}</p></li>`,
            )
            .join("")}</ul>`;

    body =
      `<section><h2>${t("funnelHeading")}</h2><ul class="funnel">${funnelHtml}</ul></section>` +
      `<section><h2>${t("leadsHeading")}</h2>` +
      `<form class="filters" method="get" action="/">` +
      `<div class="field"><label for="stage">${t("stageFilter")}</label><select id="stage" name="stage">${stageOptions}</select></div>` +
      `<div class="field"><label for="campaign">${t("campaignFilter")}</label><select id="campaign" name="campaign">${campaignOptions}</select></div>` +
      `<button type="submit">${t("applyFilters")}</button></form>` +
      `<p class="meta">${leadCountText}</p>${leadsHtml}</section>` +
      detailHtml +
      `<section><h2>${t("segmentsHeading")}</h2>${segmentsHtml}</section>` +
      `<section><h2>${t("campaignsHeading")}</h2>${campaignsHtml}</section>` +
      `<section><h2>${t("draftsHeading")}</h2>${draftsHtml}</section>`;
  } catch {
    gatewayConnected = false;
    body = `<p class="empty" role="alert">${t("empty")}</p>`;
  }
  const html =
    `<!doctype html><html lang="en"><head><meta charset="utf-8">` +
    `<meta name="viewport" content="width=device-width, initial-scale=1">` +
    `<meta name="color-scheme" content="light dark">` +
    `<title>${t("title")}</title><style>` +
    `*{box-sizing:border-box}body{font-family:system-ui,sans-serif;margin:0;color:#1c1c1e;background:#fff;font-size:16px;line-height:1.5}` +
    `main{max-width:1200px;margin:0 auto;padding:32px 24px 64px}h1{font-size:32px;line-height:1.2;margin:0 0 8px}` +
    `h2{font-size:24px;margin:40px 0 16px}h3{font-size:18px;margin:24px 0 12px}.description{color:#444;margin:0}` +
    `.funnel{list-style:none;display:flex;flex-wrap:wrap;gap:12px;padding:0;margin:0}` +
    `.funnel li{display:flex;align-items:center;gap:8px;border:1px solid #ddd;border-radius:12px;padding:12px 16px;min-height:44px}` +
    `.dot{display:inline-block;width:12px;height:12px;border-radius:50%;background:#999;margin-right:8px}` +
    `.dot[data-stage="cold"]{background:#4a739e}.dot[data-stage="warm"]{background:#8f7046}` +
    `.dot[data-stage="hot"]{background:#a65555}.dot[data-stage="blokir"]{background:#6e6e6e}` +
    `.filters{display:flex;flex-wrap:wrap;gap:16px;align-items:end;margin:16px 0}` +
    `.field{display:flex;flex-direction:column;gap:6px}.field label{font-weight:600}` +
    `select{min-height:44px;font-size:16px;padding:8px 12px;border:1px solid #bbb;border-radius:10px;background:#fff}` +
    `button,.button{min-height:44px;display:inline-flex;align-items:center;padding:10px 20px;font-size:16px;font-weight:600;` +
    `border-radius:10px;border:1px solid #1c1c1e;background:#1c1c1e;color:#fff;cursor:pointer;text-decoration:none}` +
    `.button.secondary{background:#fff;color:#1c1c1e;border-color:#bbb}` +
    `.table-wrap{overflow-x:auto}table{border-collapse:collapse;width:100%;font-size:15px}` +
    `th,td{text-align:left;padding:10px 12px;border-bottom:1px solid #e5e5e5;vertical-align:top;white-space:nowrap}` +
    `td:first-child{white-space:normal;font-weight:600}.num{text-align:right}.meta{color:#555}` +
    `.empty{border:1px solid #ddd;border-radius:12px;padding:20px;color:#333}` +
    `.detail{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:16px}` +
    `.detail dt{color:#555;font-weight:600}.detail dd{margin:4px 0 0}` +
    `.list{list-style:none;padding:0}.list li{border:1px solid #e5e5e5;border-radius:12px;padding:16px;margin:0 0 12px}` +
    `.valid{font-size:13px;color:#555;margin-left:6px}.valid[data-valid="no"]{color:#b00020;font-weight:600}` +
    `@media (prefers-color-scheme:dark){:root{color-scheme:dark}` +
    `body{color:#fff;background:#101010}.description,.meta,.detail dt,.valid{color:#b0b0b0}.dot[data-stage="cold"]{background:#8fb8e8}.dot[data-stage="warm"]{background:#f2c48d}.dot[data-stage="hot"]{background:#e8a0a0}.dot[data-stage="blokir"]{background:#9a9a9a}` +
    `.funnel li,.empty,.list li{background:#2b2b2b;border-color:rgba(255,255,255,0.125)}` +
    `select{background:#353535;color:#fff;border-color:rgba(255,255,255,0.18)}` +
    `button,.button{background:#fff;border-color:#fff;color:#101010}` +
    `.button.secondary{background:#2b2b2b;color:#fff;border-color:rgba(255,255,255,0.18)}` +
    `th,td{border-bottom-color:rgba(255,255,255,0.125)}` +
    `.valid[data-valid="no"]{color:#f5b3b8}}` +
    `</style></head><body><main><h1>${t("title")}</h1><p class="description">${t("description")}</p>${body}</main></body></html>`;
  response.writeHead(200, {
    "content-type": "text/html; charset=utf-8",
    "cache-control": "no-store",
    "content-security-policy":
      "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
    "x-content-type-options": "nosniff",
    "referrer-policy": "no-referrer",
  });
  response.end(html);
}

const server = createServer((request, response) => {
  void (async () => {
    if (request.headers.host !== `127.0.0.1:${port}` || request.headers.origin !== undefined) {
      response.writeHead(403, { "content-type": "application/json" });
      response.end(JSON.stringify({ ok: false }));
      return;
    }
    if (request.method === "GET" && request.url === "/health") {
      response.writeHead(200, { "content-type": "application/json", "cache-control": "no-store" });
      response.end(
        JSON.stringify({
          ok: true,
          service: config?.role ?? "starting",
          gateway: gatewayConnected ? "connected" : "waiting",
          counts: lastCounts,
          lastPollAt,
        }),
      );
      return;
    }
    const url = new URL(request.url ?? "/", `http://127.0.0.1:${port}`);
    if (config?.role === "crm-studio-ui" && request.method === "GET" && url.pathname === "/") {
      await studioPage(response, url);
      return;
    }
    response.writeHead(404, { "content-type": "application/json" });
    response.end(JSON.stringify({ ok: false }));
  })();
});

server.listen(port, "127.0.0.1", () => {
  log(`crm service host listening on 127.0.0.1:${port}`);
});

// The config line arrives on stdin. Until it does, /health answers with
// service "starting" and the supervisor health check keeps waiting, because
// it also requires the expected service name.
// In the packaged app the config arrives by utilityProcess message. In tests
// it arrives as the first stdin line. Either way it is read once.
process.parentPort?.on("message", (event) => {
  if (config) return;
  config = parseConfig(event.data);
  if (!config) {
    process.stderr.write("crm service host: config message is invalid\n");
    process.exit(2);
  }
  startPolling();
});

let stdinBuffer = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk: string) => {
  stdinBuffer += chunk;
  const newline = stdinBuffer.indexOf("\n");
  if (newline < 0 || config) return;
  try {
    const parsed = JSON.parse(stdinBuffer.slice(0, newline));
    config = parseConfig(parsed);
    if (!config) throw new Error("invalid config");
  } catch {
    process.stderr.write("crm service host: config line is not valid JSON\n");
    process.exit(2);
  }
  startPolling();
});

function startPolling(): void {
  if (!config) return;
  log(`${config.role} started`);
  // Fast retries until the gateway accepts, then the steady poll. The worker
  // starts before the gateway service, so its first polls answer 503.
  const schedule = (): void => {
    const delay = gatewayConnected ? 30_000 : 500;
    setTimeout(() => void pollOnce().then(schedule), delay).unref();
  };
  void pollOnce().then(schedule);
}

for (const signal of ["SIGTERM", "SIGINT"] as const) {
  process.on(signal, () => {
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 2_000).unref();
  });
}
