// CRM Studio standalone runtime: leads, segments, scrape jobs, campaigns,
// chat drafts, channels, worker tick, guardrails. This runs only inside the
// standalone daemon after entitlement allows it; BINDER never hosts it and
// only connects to the MCP surface the daemon serves.
//
// Storage decision (16 Dec 2026): zero-dependency atomic JSON store with a
// repository-shaped API. PGlite is not in the lockfile and would add a WASM
// Postgres payload plus a new packaging risk to the unsigned Mac/Windows
// shells; the old Python/Postgres/WAHA stack does not bundle. The store
// interface below is the seam where PGlite/SQLite can replace JSON later
// without touching routes or MCP tools. Honest limits: single process,
// in-memory queries, no encryption at rest for channel secrets beyond
// 0600 files, not proven above ~100k leads.
//
// Channels are honest adapters: without configuration they report
// disconnected and sends fail with a reason. Nothing returns ok:true
// without provider confirmation.

import { randomUUID } from "node:crypto";
import { join } from "node:path";
import { JsonStore } from "./store.mjs";

export const STAGES = Object.freeze(["cold", "warm", "hot", "tunda", "blokir", "tidak_valid"]);
export const STAGE_LABELS = Object.freeze({
  cold: "Cold",
  warm: "Warm",
  hot: "Hot",
  tunda: "Tunda",
  blokir: "Blokir",
  tidak_valid: "Tidak valid",
});
export const SETTING_TABS = Object.freeze([
  "channel",
  "data",
  "scrape",
  "queue",
  "scheduled",
  "licence",
  "mcp",
  "migration",
]);
export const CHANNEL_DEFS = Object.freeze([
  { id: "whatsapp", name: "WhatsApp", available: true },
  { id: "telegram", name: "Telegram", available: true },
  {
    id: "google",
    name: "Google",
    available: false,
    nextStep:
      "Google butuh proyek Google Cloud dan OAuth client milikmu. Buat OAuth client tipe Desktop di Google Cloud Console, lalu tautkan dari sini setelah konektor Google tersedia.",
  },
  {
    id: "instagram",
    name: "Instagram",
    available: false,
    nextStep:
      "Instagram butuh aplikasi Meta, akun bisnis atau kreator, dan review Meta. Selesaikan itu dulu di Meta for Developers.",
  },
  {
    id: "facebook",
    name: "Facebook",
    available: false,
    nextStep:
      "Facebook dan Messenger butuh aplikasi Meta, token Page, webhook publik, dan review Meta. Selesaikan itu dulu di Meta for Developers.",
  },
  {
    id: "threads",
    name: "Threads",
    available: false,
    nextStep:
      "Threads butuh aplikasi Meta dengan Threads API dan review Meta. Selesaikan itu dulu di Meta for Developers.",
  },
  {
    id: "linkedin",
    name: "LinkedIn",
    available: false,
    nextStep:
      "LinkedIn butuh aplikasi developer LinkedIn dan persetujuan produk API. Daftarkan aplikasi di LinkedIn Developer Portal dulu.",
  },
  {
    id: "tiktok",
    name: "TikTok",
    available: false,
    nextStep:
      "TikTok butuh aplikasi developer TikTok dan audit aplikasi. Daftarkan aplikasi di TikTok for Developers dulu.",
  },
]);
/** Account cards per channel tab. Patria 17 Des 2026: Basic 1, Business,
 * Premium and Owner up to 5 total per tab. Note the recorded conflict:
 * TIERS.premium.accountsPerChannel is still 10 in entitlement.mjs and the
 * Premium price is unchanged; this cap follows Patria's batch verdict and
 * the price/quota decision stays open. */
export function channelAccountLimit(entitlement) {
  if (!entitlement) return 1;
  if (entitlement.state === "owner") return 5;
  if (entitlement.tier === "business" || entitlement.tier === "premium") return 5;
  return 1;
}
const OPT_OUT_WORDS = ["stop", "berhenti", "unsubscribe", "batal", "jangan hubungi"];

/** WIB is fixed UTC+7. Quiet hours 21:00-08:00 WIB, from the injected clock. */
export function isQuietHoursWib(nowMs) {
  const hour = new Date(nowMs + 7 * 3600_000).getUTCHours();
  return hour >= 21 || hour < 8;
}

export function normalizePhone(raw) {
  let digits = String(raw ?? "").replace(/[^\d+]/g, "");
  if (digits.startsWith("+")) digits = digits.slice(1);
  if (digits.startsWith("0")) digits = `62${digits.slice(1)}`;
  return digits ? `+${digits}` : "";
}

function validPhone(phone) {
  return /^\+\d{9,15}$/.test(phone);
}

/** Minimal RFC4180 CSV parser (quotes, commas, CRLF). */
export function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;
  const src = String(text ?? "");
  for (let i = 0; i < src.length; i += 1) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') {
        field += '"';
        i += 1;
      } else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i += 1;
      row.push(field);
      field = "";
      if (row.some((cell) => cell.trim() !== "")) rows.push(row);
      row = [];
    } else field += ch;
  }
  row.push(field);
  if (row.some((cell) => cell.trim() !== "")) rows.push(row);
  if (rows.length === 0) return [];
  const headers = rows[0].map((h) => h.trim().toLowerCase());
  return rows.slice(1).map((cells) => Object.fromEntries(headers.map((h, i) => [h, (cells[i] ?? "").trim()])));
}

export function toCsv(rows, columns) {
  const esc = (value) => {
    const text = String(value ?? "");
    return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
  };
  return [columns.join(","), ...rows.map((row) => columns.map((c) => esc(row[c])).join(","))].join("\n");
}

const INITIAL = {
  leads: [],
  segments: [],
  campaigns: [],
  drafts: [],
  outbox: [],
  threads: [],
  jobs: [],
  memory: [],
  scheduledPosts: [],
  channelAccounts: {},
  optouts: [],
  settings: {
    channel: { telegramBotTokenSet: false, messengerPageTokenSet: false },
    whatsapp: { telegramBotTokenSet: false, messengerPageTokenSet: false },
    data: {},
    scrape: { mapsProvider: "", socialProvider: "" },
    queue: { batchSize: 20, dailyCapPerChannel: 100 },
    scheduled: {},
    licence: {},
    mcp: {},
    migration: {},
  },
  killSwitch: false,
  audit: [],
};

export class CrmRuntime {
  #store;
  #now;
  #secrets;
  #waha;
  #wahaStatus = null;
  #wahaStatuses = {};
  #timer = null;
  #ticking = false;

  constructor(store, { now = () => Date.now(), secrets = {}, waha = null } = {}) {
    this.#store = store;
    this.#now = now;
    this.#secrets = secrets;
    this.#waha = waha; // { wahaApiKey, telegramBotToken, messengerPageToken } from 0600 file / env
  }

  static async load(dataDir, options = {}) {
    const store = await JsonStore.load(join(dataDir, "runtime-state.json"), structuredClone(INITIAL));
    // Crash recovery: a send interrupted mid-flight is never auto-resent.
    await store.update((data) => {
      for (const item of data.outbox) {
        if (item.state === "sending") item.state = "unknown_needs_review";
      }
    });
    return new CrmRuntime(store, options);
  }

  get data() {
    return this.#store.data;
  }

  async #update(mutator) {
    return this.#store.update(mutator);
  }

  #audit(data, event, detail = {}) {
    data.audit.push({ at: this.#now(), event, ...detail });
    if (data.audit.length > 1000) data.audit.splice(0, data.audit.length - 1000);
  }

  /** Connected accounts from real channel state, plain labels only. */
  accounts() {
    const out = [];
    for (const def of CHANNEL_DEFS) {
      const rows = this.#channelAccountRows(def.id);
      rows.forEach((row, index) => {
        out.push({
          id: row.id,
          name: rows.length > 1 ? `${def.name} ${index + 1}` : def.name,
          ...this.#channelAccountStatus(def, row),
        });
      });
    }
    return out;
  }

  /** Left panel identity arrays: account, project, database, source. */
  identity() {
    const sources = [...new Set(this.data.leads.map((l) => l.source).filter(Boolean))];
    return {
      accounts: this.accounts(),
      projects: this.data.campaigns.map((c) => ({ id: c.id, name: c.name })),
      databases: this.data.segments.map((seg) => ({ id: seg.id, name: seg.name, leadCount: seg.leadIds.length })),
      sources,
    };
  }

  async refreshWahaStatus() {
    if (this.#waha) {
      this.#wahaStatus = await this.#waha.status().catch(() => null);
      this.#wahaStatuses = {};
      for (const account of this.#channelAccountRows("whatsapp")) {
        this.#wahaStatuses[account.id] = await this.#waha.status(account.session).catch(() => null);
      }
    }
    return this.#wahaStatus;
  }

  #channelAccountRows(channel) {
    const rows = this.data.channelAccounts?.[channel];
    if (Array.isArray(rows) && rows.length) return rows;
    return [{ id: `${channel}-1`, session: channel === "whatsapp" ? "crm-studio" : null, createdAt: null }];
  }

  async #ensureChannelAccounts() {
    if (!this.data.channelAccounts) {
      await this.#update((data) => {
        data.channelAccounts = {};
        for (const def of CHANNEL_DEFS)
          data.channelAccounts[def.id] = [
            { id: `${def.id}-1`, session: def.id === "whatsapp" ? "crm-studio" : null, createdAt: this.#now() },
          ];
      });
    }
  }

  /** Account cards for every channel tab, limit enforced by entitlement. */
  async channelAccountsView(entitlement) {
    await this.#ensureChannelAccounts();
    const limit = channelAccountLimit(entitlement);
    const channels = {};
    for (const def of CHANNEL_DEFS) {
      const rows = this.#channelAccountRows(def.id);
      channels[def.id] = {
        id: def.id,
        name: def.name,
        available: def.available,
        limit,
        canAdd: rows.length < limit,
        accounts: rows.map((row, index) => ({
          ...this.#channelAccountStatus(def, row),
          id: row.id,
          session: row.session ?? null,
          name: `Akun ${index + 1}`,
          overLimit: index >= limit,
          ...(index >= limit
            ? {
                label: "Melebihi batas paket saat ini",
                nextStep:
                  "Akun ini tidak dihapus. Naikkan paket untuk mengaktifkannya lagi, atau hapus akun kosong ini.",
                connected: false,
              }
            : {}),
        })),
      };
    }
    return { limit, tier: entitlement?.tier ?? null, state: entitlement?.state ?? null, channels };
  }

  #channelAccountStatus(def, row) {
    if (def.id === "whatsapp") {
      const wa = this.#wahaStatuses[row.id] ?? (row.session === "crm-studio" ? this.#wahaStatus : null);
      if (!this.#waha || !this.#waha.bundled)
        return {
          state: "unavailable",
          connected: false,
          label: "Gateway WhatsApp belum terbundle di instalasi ini",
          nextStep: "Pasang ulang CRM Studio dari installer terbaru.",
        };
      if (wa?.connected) return { state: "connected", connected: true, label: "WhatsApp terhubung", nextStep: null };
      if (wa?.state === "waiting_qr")
        return {
          state: "waiting_qr",
          connected: false,
          label: "Menunggu scan QR dari ponsel",
          nextStep: "Buka WhatsApp di ponsel, pilih Perangkat tertaut, lalu scan QR di aplikasi ini.",
        };
      return {
        state: "stopped",
        connected: false,
        label: "WhatsApp belum ditautkan",
        nextStep: "Tekan Tautkan WhatsApp pada kartu ini, lalu scan QR dengan nomor uji.",
      };
    }
    if (def.id === "telegram") {
      const token =
        this.#secrets[`telegramBotToken:${row.id}`] ??
        (row.id === "telegram-1" ? this.#secrets.telegramBotToken : null);
      return token
        ? { state: "connected", connected: true, label: "Telegram terhubung", nextStep: null, tokenSet: true }
        : {
            state: "stopped",
            connected: false,
            label: "Telegram belum ditautkan",
            nextStep: "Buat bot lewat BotFather di Telegram, lalu tempel tokennya pada kartu ini.",
            tokenSet: false,
          };
    }
    return {
      state: "unavailable",
      connected: false,
      label: `${def.name} belum bisa ditautkan dari aplikasi ini`,
      nextStep: def.nextStep,
    };
  }

  async addChannelAccount(channel, entitlement) {
    const def = CHANNEL_DEFS.find((d) => d.id === channel);
    if (!def) throw new Error("unknown_channel");
    await this.#ensureChannelAccounts();
    const limit = channelAccountLimit(entitlement);
    const rows = this.#channelAccountRows(channel);
    if (rows.length >= limit) throw new Error("channel_account_limit");
    const n = rows.length + 1;
    const account = {
      id: `${channel}-${randomUUID().slice(0, 8)}`,
      session: channel === "whatsapp" ? `crm-studio-${n}` : null,
      createdAt: this.#now(),
    };
    await this.#update((data) => {
      data.channelAccounts[channel] = [...rows, account];
      this.#audit(data, "channel_account_added", { channel, accountId: account.id });
    });
    return account;
  }

  async removeChannelAccount(channel, accountId, entitlement) {
    const def = CHANNEL_DEFS.find((d) => d.id === channel);
    if (!def) throw new Error("unknown_channel");
    await this.#ensureChannelAccounts();
    const rows = this.#channelAccountRows(channel);
    if (rows.length <= 1) throw new Error("channel_account_last");
    const row = rows.find((r) => r.id === accountId);
    if (!row) throw new Error("channel_account_not_found");
    const status = this.#channelAccountStatus(def, row);
    if (status.connected) throw new Error("channel_account_connected");
    await this.#update((data) => {
      data.channelAccounts[channel] = rows.filter((r) => r.id !== accountId);
      this.#audit(data, "channel_account_removed", { channel, accountId });
    });
    return { removed: accountId };
  }

  channelAccount(channel, accountId) {
    return this.#channelAccountRows(channel).find((r) => r.id === accountId) ?? null;
  }
  get waha() {
    return this.#waha;
  }

  // ---- Dashboard -------------------------------------------------------
  dashboard() {
    const data = this.data;
    const funnel = Object.fromEntries(STAGES.map((stage) => [stage, 0]));
    for (const lead of data.leads) funnel[lead.stage] = (funnel[lead.stage] ?? 0) + 1;
    return {
      funnel,
      funnelLabels: STAGE_LABELS,
      totals: {
        leads: data.leads.length,
        segments: data.segments.length,
        campaigns: data.campaigns.length,
        draftsPending: data.drafts.filter((d) => d.state === "pending_approval").length,
        outboxQueued: data.outbox.filter((o) => o.state === "queued").length,
        threads: data.threads.length,
        jobs: data.jobs.length,
      },
      campaigns: data.campaigns.map((c) => this.#campaignView(c)),
      accounts: this.accounts(),
      projects: data.campaigns.map((c) => {
        const stages = { cold: 0, warm: 0, hot: 0 };
        for (const lead of data.leads)
          if (lead.campaignId === c.id && stages[lead.stage] !== undefined) stages[lead.stage] += 1;
        return { id: c.id, name: c.name, channel: c.channel, stages, total: c.leadIds.length };
      }),
      databasesByProject: data.segments.map((seg) => ({
        id: seg.id,
        name: seg.name,
        leadCount: seg.leadIds.length,
        projects: data.campaigns.filter((c) => c.segmentId === seg.id).map((c) => c.name),
      })),
      inboxByFunnel: funnel,
      inboxRecent: data.drafts
        .filter((d) => d.state === "pending_approval")
        .slice(-10)
        .map((d) => ({ ...d, lead: data.leads.find((l) => l.id === d.leadId) ?? null })),
      killSwitch: data.killSwitch,
      quietHours: isQuietHoursWib(this.#now()),
      channels: this.channelStatus(),
    };
  }

  // ---- Leads / Database (R22) ------------------------------------------
  listLeads({ stage = null, campaignId = null, search = "", limit = 500 } = {}) {
    const needle = String(search).toLowerCase();
    const rows = this.data.leads.filter((lead) => {
      if (stage && lead.stage !== stage) return false;
      if (campaignId && lead.campaignId !== campaignId) return false;
      if (needle && !`${lead.name} ${lead.phone} ${lead.email} ${lead.city}`.toLowerCase().includes(needle))
        return false;
      return true;
    });
    return { leads: rows.slice(0, Math.min(limit, 500)), total: rows.length };
  }

  async addLead(input) {
    const phone = normalizePhone(input.phone);
    const lead = {
      id: randomUUID(),
      name: String(input.name ?? "").trim(),
      phone,
      email: String(input.email ?? "")
        .trim()
        .toLowerCase(),
      city: String(input.city ?? "").trim(),
      category: String(input.category ?? "").trim(),
      address: String(input.address ?? "").trim(),
      website: String(input.website ?? "").trim(),
      source: String(input.source ?? "manual"),
      stage: validPhone(phone) || input.email ? "cold" : "tidak_valid",
      invalidReason: validPhone(phone) || input.email ? null : "telepon/email tidak valid",
      score: 0,
      tags: [],
      campaignId: null,
      createdAt: this.#now(),
    };
    await this.#update((data) => {
      data.leads.push(lead);
      this.#audit(data, "lead_added", { source: lead.source });
    });
    return lead;
  }

  /** Real CSV import: dedupe by phone/email, invalid rows kept as Tidak valid. */
  async importCsv(csvText, source = "csv") {
    const rows = parseCsv(csvText);
    let added = 0;
    let duplicates = 0;
    let invalid = 0;
    await this.#update((data) => {
      const seen = new Set(data.leads.flatMap((l) => [l.phone, l.email].filter(Boolean)));
      for (const row of rows) {
        const phone = normalizePhone(row.phone ?? row.telepon ?? row.hp ?? row.whatsapp ?? "");
        const email = String(row.email ?? "")
          .trim()
          .toLowerCase();
        const key = phone || email;
        if (key && seen.has(key)) {
          duplicates += 1;
          continue;
        }
        if (key) seen.add(key);
        const ok = validPhone(phone) || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
        if (!ok) invalid += 1;
        data.leads.push({
          id: randomUUID(),
          name: row.name ?? row.nama ?? row.business ?? row.usaha ?? "",
          phone,
          email,
          city: row.city ?? row.kota ?? "",
          category: row.category ?? row.kategori ?? "",
          address: row.address ?? row.alamat ?? "",
          website: row.website ?? "",
          source,
          stage: ok ? "cold" : "tidak_valid",
          invalidReason: ok ? null : "telepon/email tidak valid",
          score: 0,
          tags: [],
          campaignId: null,
          createdAt: this.#now(),
        });
        added += 1;
      }
      this.#audit(data, "csv_imported", { added, duplicates, invalid });
    });
    return { added, duplicates, invalid, total: rows.length };
  }

  exportCsv() {
    return toCsv(this.data.leads, [
      "name",
      "phone",
      "email",
      "city",
      "category",
      "address",
      "website",
      "stage",
      "source",
    ]);
  }

  async advanceStage(leadId, stage) {
    if (!STAGES.includes(stage)) throw new Error(`unknown_stage:${stage}`);
    let lead = null;
    await this.#update((data) => {
      lead = data.leads.find((l) => l.id === leadId) ?? null;
      if (lead) {
        lead.stage = stage;
        if (stage === "blokir") this.#addOptout(data, lead, "manual");
      }
    });
    if (!lead) throw new Error("lead_not_found");
    return lead;
  }

  async tagLead(leadId, tag) {
    let lead = null;
    await this.#update((data) => {
      lead = data.leads.find((l) => l.id === leadId) ?? null;
      if (lead && !lead.tags.includes(tag)) lead.tags.push(tag);
    });
    if (!lead) throw new Error("lead_not_found");
    return lead;
  }

  async scoreLead(leadId) {
    let lead = null;
    await this.#update((data) => {
      lead = data.leads.find((l) => l.id === leadId) ?? null;
      if (lead) {
        lead.score =
          (validPhone(lead.phone) ? 40 : 0) +
          (lead.email ? 20 : 0) +
          (lead.website ? 20 : 0) +
          (lead.city ? 10 : 0) +
          (lead.category ? 10 : 0);
      }
    });
    if (!lead) throw new Error("lead_not_found");
    return { leadId, score: lead.score };
  }

  // ---- Segments ----------------------------------------------------------
  async segmentLeads({ name, stage = null, city = null, category = null, minScore = null }) {
    const members = this.data.leads.filter(
      (lead) =>
        (!stage || lead.stage === stage) &&
        (!city || lead.city.toLowerCase() === String(city).toLowerCase()) &&
        (!category || lead.category.toLowerCase() === String(category).toLowerCase()) &&
        (minScore == null || lead.score >= minScore),
    );
    const segment = {
      id: randomUUID(),
      name: String(name ?? "Segmen"),
      rule: { stage, city, category, minScore },
      leadIds: members.map((l) => l.id),
      createdAt: this.#now(),
    };
    await this.#update((data) => {
      data.segments.push(segment);
      this.#audit(data, "segment_created", { count: segment.leadIds.length });
    });
    return segment;
  }

  listSegments() {
    return this.data.segments;
  }

  // ---- Scrape jobs -------------------------------------------------------
  async scrapeStart({
    kind = "maps",
    query = "",
    city = "",
    sourceChannel = "",
    groupChannel = "",
    description = "",
  } = {}) {
    const provider =
      kind === "maps" ? this.data.settings.scrape.mapsProvider : this.data.settings.scrape.socialProvider;
    const job = {
      id: randomUUID(),
      kind,
      query: String(query || description),
      city: String(city),
      sourceChannel: String(sourceChannel),
      groupChannel: String(groupChannel),
      description: String(description || query),
      state: provider ? "queued" : "waiting_provider",
      reason: provider
        ? null
        : "Penyedia scrape belum diisi. Buka Setting lalu tab Scrape, isi penyedia dan kunci API, lalu jalankan lagi. Belum ada hasil yang dibuat.",
      found: 0,
      createdAt: this.#now(),
    };
    await this.#update((data) => {
      data.jobs.push(job);
      this.#audit(data, "scrape_job_created", { kind, state: job.state });
    });
    return job;
  }

  scrapeStatus(jobId = null) {
    if (jobId) return this.data.jobs.find((j) => j.id === jobId) ?? null;
    return { jobs: this.data.jobs.slice(-50) };
  }

  async scrapeValidate() {
    let invalid = 0;
    await this.#update((data) => {
      for (const lead of data.leads) {
        const ok = validPhone(lead.phone) || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(lead.email);
        if (!ok && lead.stage !== "blokir") {
          lead.stage = "tidak_valid";
          lead.invalidReason = "telepon/email tidak valid";
          invalid += 1;
        }
      }
    });
    return { invalid, total: this.data.leads.length };
  }

  // ---- Campaigns + guardrails --------------------------------------------
  #campaignView(campaign) {
    const drafts = this.data.drafts.filter((d) => d.campaignId === campaign.id);
    const outbox = this.data.outbox.filter((o) => o.campaignId === campaign.id);
    return {
      ...campaign,
      media: campaign.media ? { filename: campaign.media.filename, mimetype: campaign.media.mimetype } : null,
      stats: {
        recipients: campaign.leadIds.length,
        draftsPending: drafts.filter((d) => d.state === "pending_approval").length,
        queued: outbox.filter((o) => o.state === "queued").length,
        sent: outbox.filter((o) => o.state === "sent").length,
        failed: outbox.filter((o) => o.state === "failed").length,
        held: outbox.filter((o) => o.state === "held").length,
      },
    };
  }

  listCampaigns() {
    return this.data.campaigns.map((c) => this.#campaignView(c));
  }

  async createCampaign({
    name,
    segmentId = null,
    leadIds = null,
    channel = "whatsapp",
    template = "",
    link = "",
    media = null,
  }) {
    const segment = segmentId ? this.data.segments.find((s) => s.id === segmentId) : null;
    const ids = leadIds ?? segment?.leadIds ?? [];
    const campaign = {
      id: randomUUID(),
      name: String(name ?? "Campaign"),
      segmentId,
      leadIds: [...ids],
      channel,
      template: String(template),
      link: String(link ?? ""),
      media:
        media && media.dataBase64
          ? {
              filename: String(media.filename ?? "media"),
              mimetype: String(media.mimetype ?? "image/jpeg"),
              dataBase64: String(media.dataBase64).slice(0, 3_000_000),
            }
          : null,
      state: "draft",
      firstBatchApproved: false,
      createdAt: this.#now(),
    };
    await this.#update((data) => {
      data.campaigns.push(campaign);
      for (const lead of data.leads) if (ids.includes(lead.id)) lead.campaignId = campaign.id;
      this.#audit(data, "campaign_created", { recipients: ids.length });
    });
    return this.#campaignView(campaign);
  }

  /** Single send gate. Fail closed, in order. */
  canSend(lead, campaign) {
    if (this.data.killSwitch) return { ok: false, reason: "kill_switch" };
    if (!lead) return { ok: false, reason: "lead_not_found" };
    if (lead.stage === "blokir" || lead.stage === "tidak_valid") return { ok: false, reason: `stage_${lead.stage}` };
    if (this.data.optouts.some((o) => o.phone && o.phone === lead.phone)) return { ok: false, reason: "opt_out" };
    if (isQuietHoursWib(this.#now())) return { ok: false, reason: "quiet_hours_21_08_wib" };
    if (campaign && !campaign.firstBatchApproved) return { ok: false, reason: "first_batch_not_approved" };
    const channel = campaign?.channel ?? "whatsapp";
    const channelState = this.channelStatus()[channel]?.state;
    if (channelState !== "connected") return { ok: false, reason: `channel_disconnected:${channel}` };
    return { ok: true, reason: null };
  }

  /**
   * Run: first batch becomes approval drafts (human approves in UI, MCP
   * cannot). After approval, remaining recipients queue to outbox and the
   * worker sends only through canSend + a connected channel.
   */
  async runCampaign(campaignId) {
    const campaign = this.data.campaigns.find((c) => c.id === campaignId);
    if (!campaign) throw new Error("campaign_not_found");
    if (this.data.killSwitch) throw new Error("kill_switch_active");
    const batchSize = Number(this.data.settings.queue.batchSize ?? 20);
    let drafted = 0;
    let queued = 0;
    await this.#update((data) => {
      const stored = data.campaigns.find((c) => c.id === campaignId);
      const already = new Set([
        ...data.drafts.filter((d) => d.campaignId === campaignId).map((d) => d.leadId),
        ...data.outbox.filter((o) => o.campaignId === campaignId).map((o) => o.leadId),
      ]);
      const pending = stored.leadIds.filter((id) => !already.has(id));
      if (!stored.firstBatchApproved) {
        for (const leadId of pending.slice(0, batchSize)) {
          const lead = data.leads.find((l) => l.id === leadId);
          if (!lead || lead.stage === "blokir" || lead.stage === "tidak_valid") continue;
          data.drafts.push({
            id: randomUUID(),
            campaignId,
            leadId,
            channel: stored.channel,
            text: this.#render(stored.template, lead) + (stored.link ? `\n${stored.link}` : ""),
            state: "pending_approval",
            createdAt: this.#now(),
          });
          drafted += 1;
        }
        stored.state = "awaiting_approval";
      } else {
        for (const leadId of pending) {
          const lead = data.leads.find((l) => l.id === leadId);
          if (!lead || lead.stage === "blokir" || lead.stage === "tidak_valid") continue;
          data.outbox.push({
            id: randomUUID(),
            campaignId,
            leadId,
            channel: stored.channel,
            text: this.#render(stored.template, lead) + (stored.link ? `\n${stored.link}` : ""),
            state: "queued",
            reason: null,
            createdAt: this.#now(),
          });
          queued += 1;
        }
        stored.state = "running";
      }
      this.#audit(data, "campaign_run", { drafted, queued });
    });
    return { campaign: this.#campaignView(this.data.campaigns.find((c) => c.id === campaignId)), drafted, queued };
  }

  #render(template, lead) {
    return String(template || "Halo {name}, kami ingin memperkenalkan layanan kami.")
      .replaceAll("{name}", lead.name || "Bapak/Ibu")
      .replaceAll("{city}", lead.city || "")
      .replaceAll("{category}", lead.category || "");
  }

  async approveFirstBatch(campaignId, { viaUi } = {}) {
    if (!viaUi) throw new Error("first_batch_approval_ui_only");
    let approved = 0;
    await this.#update((data) => {
      const campaign = data.campaigns.find((c) => c.id === campaignId);
      if (!campaign) throw new Error("campaign_not_found");
      campaign.firstBatchApproved = true;
      campaign.state = "running";
      for (const draft of data.drafts.filter((d) => d.campaignId === campaignId && d.state === "pending_approval")) {
        draft.state = "approved";
        data.outbox.push({
          id: randomUUID(),
          campaignId,
          leadId: draft.leadId,
          channel: draft.channel,
          text: draft.text,
          state: "queued",
          reason: null,
          createdAt: this.#now(),
        });
        approved += 1;
      }
      this.#audit(data, "first_batch_approved", { approved });
    });
    // Queue the rest now that the first batch is approved.
    const rest = await this.runCampaign(campaignId);
    return { approved, queuedRest: rest.queued, campaign: rest.campaign };
  }

  async setCampaignState(campaignId, state) {
    if (!["paused", "stopped", "running"].includes(state)) throw new Error(`unknown_state:${state}`);
    await this.#update((data) => {
      const campaign = data.campaigns.find((c) => c.id === campaignId);
      if (!campaign) throw new Error("campaign_not_found");
      campaign.state = state === "stopped" ? "done" : state;
      if (state === "stopped") {
        for (const item of data.outbox.filter((o) => o.campaignId === campaignId && o.state === "queued"))
          item.state = "held";
      }
      this.#audit(data, "campaign_state", { state });
    });
    return this.#campaignView(this.data.campaigns.find((c) => c.id === campaignId));
  }

  campaignStats(campaignId) {
    const campaign = this.data.campaigns.find((c) => c.id === campaignId);
    if (!campaign) throw new Error("campaign_not_found");
    return this.#campaignView(campaign).stats;
  }

  async setKillSwitch(on, { viaUi } = {}) {
    if (!on && !viaUi) throw new Error("kill_switch_off_ui_only");
    await this.#update((data) => {
      data.killSwitch = Boolean(on);
      if (on) {
        for (const campaign of data.campaigns) if (campaign.state === "running") campaign.state = "paused";
      }
      this.#audit(data, on ? "kill_switch_on" : "kill_switch_off", {});
    });
    return { killSwitch: this.data.killSwitch };
  }

  // ---- Chat / drafts / memory ----------------------------------------------
  inbox() {
    return {
      funnel: this.dashboard().funnel,
      threads: this.data.threads.map((thread) => ({
        ...thread,
        lead: this.data.leads.find((l) => l.id === thread.leadId) ?? null,
      })),
      draftsPending: this.data.drafts
        .filter((d) => d.state === "pending_approval")
        .map((d) => ({ ...d, lead: this.data.leads.find((l) => l.id === d.leadId) ?? null })),
      campaigns: this.data.campaigns.map((c) => ({ id: c.id, name: c.name })),
      leads: this.data.leads.slice(0, 500),
      killSwitch: this.data.killSwitch,
      quietHours: isQuietHoursWib(this.#now()),
      channels: this.channelStatus(),
    };
  }

  async draftFollowup(leadId, text = null) {
    const lead = this.data.leads.find((l) => l.id === leadId);
    if (!lead) throw new Error("lead_not_found");
    const draft = {
      id: randomUUID(),
      campaignId: null,
      leadId,
      channel: "whatsapp",
      text: text ?? this.#render("", lead),
      state: "pending_approval",
      createdAt: this.#now(),
    };
    await this.#update((data) => data.drafts.push(draft));
    return draft;
  }

  listDrafts(state = null) {
    return this.data.drafts.filter((d) => !state || d.state === state);
  }

  async decideDraft(draftId, approve, { viaUi } = {}) {
    if (!viaUi) throw new Error("draft_approval_ui_only");
    let draft = null;
    await this.#update((data) => {
      draft = data.drafts.find((d) => d.id === draftId) ?? null;
      if (!draft) return;
      draft.state = approve ? "approved" : "discarded";
      if (approve) {
        data.outbox.push({
          id: randomUUID(),
          campaignId: draft.campaignId,
          leadId: draft.leadId,
          channel: draft.channel,
          text: draft.text,
          state: "queued",
          reason: null,
          createdAt: this.#now(),
        });
      }
    });
    if (!draft) throw new Error("draft_not_found");
    return draft;
  }

  #addOptout(data, lead, reason) {
    if (lead.phone && !data.optouts.some((o) => o.phone === lead.phone))
      data.optouts.push({ phone: lead.phone, leadId: lead.id, reason, at: this.#now() });
    for (const item of data.outbox.filter((o) => o.leadId === lead.id && o.state === "queued")) {
      item.state = "held";
      item.reason = "opt_out";
    }
  }

  /** Inbound message (webhook/poll/manual log): thread, funnel, opt-out. */
  async logReply(leadId, text, channel = "whatsapp") {
    let thread = null;
    let optedOut = false;
    await this.#update((data) => {
      const lead = data.leads.find((l) => l.id === leadId);
      if (!lead) throw new Error("lead_not_found");
      thread = data.threads.find((t) => t.leadId === leadId && t.channel === channel);
      if (!thread) {
        thread = { id: randomUUID(), leadId, channel, messages: [], updatedAt: this.#now() };
        data.threads.push(thread);
      }
      thread.messages.push({ direction: "in", text: String(text), at: this.#now() });
      thread.updatedAt = this.#now();
      const lower = String(text).toLowerCase();
      if (OPT_OUT_WORDS.some((word) => lower.includes(word))) {
        lead.stage = "blokir";
        this.#addOptout(data, lead, "reply_opt_out");
        optedOut = true;
      } else if (lead.stage === "cold") lead.stage = "warm";
      data.memory.push({ id: randomUUID(), leadId, kind: "reply", text: String(text), at: this.#now() });
    });
    return { thread, optedOut };
  }

  summarizeThread(leadId) {
    const threads = this.data.threads.filter((t) => t.leadId === leadId);
    const messages = threads.flatMap((t) => t.messages);
    const lead = this.data.leads.find((l) => l.id === leadId) ?? null;
    return {
      lead,
      messageCount: messages.length,
      lastInbound: messages.filter((m) => m.direction === "in").at(-1) ?? null,
      lastOutbound: messages.filter((m) => m.direction === "out").at(-1) ?? null,
    };
  }

  async remember(text, leadId = null) {
    const entry = { id: randomUUID(), leadId, kind: "note", text: String(text), at: this.#now() };
    await this.#update((data) => data.memory.push(entry));
    return entry;
  }

  recall(query = "", leadId = null) {
    const needle = String(query).toLowerCase();
    return this.data.memory.filter(
      (entry) => (!leadId || entry.leadId === leadId) && (!needle || entry.text.toLowerCase().includes(needle)),
    );
  }

  getLeadHistory(leadId) {
    return {
      lead: this.data.leads.find((l) => l.id === leadId) ?? null,
      threads: this.data.threads.filter((t) => t.leadId === leadId),
      memory: this.data.memory.filter((m) => m.leadId === leadId),
      drafts: this.data.drafts.filter((d) => d.leadId === leadId),
      outbox: this.data.outbox.filter((o) => o.leadId === leadId),
    };
  }

  // ---- Channels -------------------------------------------------------------
  channelStatus() {
    const wa = this.#wahaStatus;
    const whatsapp =
      !this.#waha || !this.#waha.bundled
        ? {
            state: "unavailable",
            connected: false,
            label: "Gateway WhatsApp belum terbundle di instalasi ini",
            nextStep: "Pasang ulang CRM Studio dari installer terbaru.",
          }
        : wa?.connected
          ? { state: "connected", connected: true, label: "WhatsApp terhubung", nextStep: null }
          : wa?.state === "waiting_qr"
            ? {
                state: "waiting_qr",
                connected: false,
                label: "Menunggu scan QR dari ponsel",
                nextStep: "Buka WhatsApp di ponsel, pilih Perangkat tertaut, lalu scan QR di aplikasi ini.",
              }
            : {
                state: "stopped",
                connected: false,
                label: "WhatsApp belum ditautkan",
                nextStep: "Tekan Tautkan WhatsApp di Setting, lalu scan QR dengan nomor uji.",
              };
    return {
      whatsapp,
      telegram: this.#secrets.telegramBotToken
        ? { state: "connected", connected: true, label: "Telegram terhubung", nextStep: null }
        : {
            state: "stopped",
            connected: false,
            label: "Telegram belum ditautkan",
            nextStep: "Buat bot lewat BotFather di Telegram, lalu tempel tokennya di Setting.",
          },
      messenger: {
        state: "unavailable",
        connected: false,
        label: "Messenger belum bisa ditautkan dari aplikasi ini",
        nextStep:
          "Messenger butuh aplikasi Meta, token Page, webhook publik, dan review Meta. Selesaikan itu dulu di Meta for Developers.",
      },
    };
  }

  /** Attempt one send through the real provider. Never fakes success. */
  async sendViaChannel(channel, lead, text, media = null) {
    if (channel === "telegram") {
      const token = this.#secrets.telegramBotToken;
      if (!token) return { ok: false, reason: "telegram_not_configured" };
      if (!lead.telegramChatId) return { ok: false, reason: "lead_has_no_telegram_chat_id" };
      const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ chat_id: lead.telegramChatId, text }),
        signal: AbortSignal.timeout(10_000),
      });
      const body = await response.json().catch(() => ({}));
      return body.ok
        ? { ok: true, providerId: String(body.result?.message_id ?? "") }
        : { ok: false, reason: `telegram_${response.status}` };
    }
    if (channel === "whatsapp") {
      if (!this.#waha) return { ok: false, reason: "WhatsApp belum ditautkan" };
      await this.refreshWahaStatus();
      const digits = lead.phone.replace("+", "");

      const result = media?.dataBase64
        ? await this.#waha.sendImage(digits, text, media)
        : await this.#waha.sendText(digits, text);
      return result.ok ? { ok: true, providerId: String(result.id ?? "") } : { ok: false, reason: result.reason };
    }
    return { ok: false, reason: `channel_not_supported:${channel}` };
  }

  async sendDirect(channel, leadId, text) {
    const lead = this.data.leads.find((l) => l.id === leadId);
    if (!lead) throw new Error("lead_not_found");
    const gate = this.canSend(lead, { channel, firstBatchApproved: true });
    // Direct human/agent send still obeys kill switch, opt-out, quiet hours.
    if (!gate.ok && !gate.reason.startsWith("channel_disconnected")) return { ok: false, reason: gate.reason };
    const result = await this.sendViaChannel(channel, lead, text).catch((error) => ({
      ok: false,
      reason: `provider_error:${String(error?.message ?? error)}`,
    }));
    if (result.ok) {
      await this.#update((data) => {
        let thread = data.threads.find((t) => t.leadId === leadId && t.channel === channel);
        if (!thread) {
          thread = { id: randomUUID(), leadId, channel, messages: [], updatedAt: this.#now() };
          data.threads.push(thread);
        }
        thread.messages.push({ direction: "out", text: String(text), at: this.#now() });
        thread.updatedAt = this.#now();
      });
    }
    return result;
  }

  // ---- Worker -----------------------------------------------------------------
  /** One worker pass: send queued outbox through canSend; hold with reason. */
  async tick() {
    if (this.#ticking) return { skipped: true };
    this.#ticking = true;
    let sent = 0;
    let held = 0;
    let failed = 0;
    try {
      const queued = this.data.outbox.filter((o) => o.state === "queued");
      for (const item of queued) {
        const lead = this.data.leads.find((l) => l.id === item.leadId);
        const campaign = item.campaignId ? this.data.campaigns.find((c) => c.id === item.campaignId) : null;
        if (campaign && campaign.state !== "running") {
          held += 1;
          continue;
        }
        const gate = this.canSend(lead, campaign ?? { channel: item.channel, firstBatchApproved: true });
        if (!gate.ok) {
          held += 1;
          await this.#update((data) => {
            const stored = data.outbox.find((o) => o.id === item.id);
            if (stored) stored.reason = gate.reason;
          });
          continue;
        }
        await this.#update((data) => {
          const stored = data.outbox.find((o) => o.id === item.id);
          if (stored) stored.state = "sending";
        });
        const result = await this.sendViaChannel(item.channel, lead, item.text, campaign?.media ?? null).catch(
          (error) => ({
            ok: false,
            reason: `provider_error:${String(error?.message ?? error)}`,
          }),
        );
        await this.#update((data) => {
          const stored = data.outbox.find((o) => o.id === item.id);
          if (!stored) return;
          stored.state = result.ok ? "sent" : "failed";
          stored.reason = result.ok ? null : result.reason;
          stored.providerId = result.providerId ?? null;
          stored.sentAt = result.ok ? this.#now() : null;
          if (result.ok) {
            let thread = data.threads.find((t) => t.leadId === item.leadId && t.channel === item.channel);
            if (!thread) {
              thread = {
                id: randomUUID(),
                leadId: item.leadId,
                channel: item.channel,
                messages: [],
                updatedAt: this.#now(),
              };
              data.threads.push(thread);
            }
            thread.messages.push({ direction: "out", text: item.text, at: this.#now() });
            thread.updatedAt = this.#now();
          }
        });
        if (result.ok) sent += 1;
        else failed += 1;
      }
      return { sent, held, failed, queued: queued.length };
    } finally {
      this.#ticking = false;
    }
  }

  startWorker(intervalMs = 5000) {
    if (this.#timer) return;
    this.#timer = setInterval(() => void this.tick().catch(() => {}), intervalMs);
    this.#timer.unref?.();
  }

  stopWorker() {
    if (this.#timer) clearInterval(this.#timer);
    this.#timer = null;
  }

  // ---- Settings ------------------------------------------------------------------
  getSettings(entitlement = null) {
    return {
      tabs: SETTING_TABS,
      settings: this.data.settings,
      killSwitch: this.data.killSwitch,
      channels: this.channelStatus(),
      channelLimit: channelAccountLimit(entitlement),
      scheduledPosts: this.data.scheduledPosts,
      identity: this.identity(),
      note: "Scheduled posting: antrean tersimpan, runtime posting sosial belum tersedia (butuh kredensial platform).",
    };
  }

  async setSetting(tab, values) {
    if (tab === "whatsapp") tab = "channel";
    if (!SETTING_TABS.includes(tab)) throw new Error(`unknown_setting_tab:${tab}`);
    const clean = { ...(values ?? {}) };
    // Secrets never land in runtime-state.json; presence flags only.
    for (const key of Object.keys(clean)) {
      if (/token|key|secret|password/i.test(key)) {
        this.#secrets[key] = clean[key];
        clean[`${key}Set`] = Boolean(clean[key]);
        delete clean[key];
      }
    }
    await this.#update((data) => {
      data.settings[tab] = { ...data.settings[tab], ...clean };
      this.#audit(data, "setting_updated", { tab });
    });
    return this.getSettings();
  }

  async schedulePost({ platform, text, at }) {
    const post = {
      id: randomUUID(),
      platform: String(platform),
      text: String(text),
      at: Number(at),
      state: "queued_no_runtime",
    };
    await this.#update((data) => data.scheduledPosts.push(post));
    return post;
  }
}
