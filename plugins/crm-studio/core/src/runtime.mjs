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
import { lookup as dnsLookup } from "node:dns/promises";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { isIP } from "node:net";
import { join } from "node:path";
import { inflateRawSync } from "node:zlib";
import {
  ACCOUNT_KINDS,
  ANONYMOUS_NAME,
  accountCapability,
  applyResolvedContactName,
  buildContactNameIndex,
  directoryEntryView,
  enrichDirectoryContact,
  isGenericContactName,
  lookupContactName,
  maskEmail,
  mergeDirectoryContacts,
  parsePhoneContacts,
  resolveContactName,
} from "./accounts.mjs";
import {
  CAPABILITIES,
  capabilityCatalog,
  detectTechnographic,
  estimateCapability,
  extractTeam,
  invalidReasons,
  jobProgress,
  jobVerdict,
  validateContact,
  validationState,
} from "./capability.mjs";
import {
  applyDiscoveryFilters,
  candidateKeys,
  DISCOVERY_SOURCES,
  discoveryCreditLimit,
  estimateDiscovery,
  extractPublicContacts,
  isPrivateHost,
  normalizeCandidate,
  resolvedAddressesArePublic,
  robotsAllows,
  scoreCandidate,
} from "./discovery.mjs";
import {
  afterPaySchedule,
  buildPaymentText,
  buildThanksText,
  detectPaymentAsk,
  normalizeFollowup,
  paymentInfoReady,
  renderChatPattern,
  resolveFollowup,
} from "./followup.mjs";
import { GoogleWorkspace } from "./google.mjs";
import { assessRiskText, consentRecord, lintMessage, lintVariants, observationsFor } from "./guard.mjs";
import { canonicalUrl, estimateCrawl, expandBriefQueries, extractIntentSignal, isQuoraHost } from "./intent.mjs";
import { LocalModelManager } from "./local-model.mjs";
import { searchOpenStreetMap } from "./osm.mjs";
import {
  classifyAttachment,
  defaultProjectPlan,
  ensureLegacyProject,
  MAX_ATTACHMENT_BYTES,
  normalizeProjectPlan,
  projectError,
  validateProjectPlan,
} from "./project.mjs";
import {
  DEFAULT_PROVIDER_SETTINGS,
  isProviderId,
  ModelProvider,
  normalizeProviderSettings,
  providerApiKey,
  providerDef,
  validBinderBrokerUrl,
  validProviderModel,
} from "./provider.mjs";
import { SocialLinks } from "./social.mjs";
import { JsonStore } from "./store.mjs";
import {
  analyticsVerdict,
  assignVariant,
  assignVariantIndex,
  campaignPreviewHash,
  channelHealth,
  classifyReply,
  leadContactKeys,
  migrateScoreValue,
  normalizeCampaignMessage,
  normalizeSegmentRule,
  normalizeSequenceSteps,
  parseCampaignVariant,
  parseCampaignVariants,
  REPLY_CLASS_LABELS,
  priorityQueue as rankPriorityQueue,
  replyStageAndTask,
  scoreLeadExplain,
  segmentRuleMatches,
  variantVerdict,
} from "./workflow.mjs";

export const STAGES = Object.freeze(["cold", "warm", "hot", "tunda", "blokir", "tidak_valid"]);
export const STAGE_LABELS = Object.freeze({
  cold: "Cold",
  warm: "Warm",
  hot: "Hot",
  tunda: "Tunda",
  blokir: "Blokir",
  tidak_valid: "Tidak valid",
});
export const SETTING_TABS = Object.freeze(["channel", "provider", "scrape", "queue", "followup", "migration"]);
export const CHANNEL_DEFS = Object.freeze([
  { id: "whatsapp", name: "WhatsApp", available: true },
  { id: "telegram", name: "Telegram", available: true },
  { id: "google", name: "Google", available: true },
  {
    id: "instagram",
    name: "Instagram",
    available: true,
    nextStep:
      "Instagram butuh aplikasi Meta, akun bisnis atau kreator, dan review Meta. Selesaikan itu dulu di Meta for Developers.",
  },
  {
    id: "facebook",
    name: "Facebook",
    available: true,
    nextStep:
      "Facebook dan Messenger butuh aplikasi Meta, token Page, webhook publik, dan review Meta. Selesaikan itu dulu di Meta for Developers.",
  },
  {
    id: "threads",
    name: "Threads",
    available: true,
    nextStep:
      "Threads butuh aplikasi Meta dengan Threads API dan review Meta. Selesaikan itu dulu di Meta for Developers.",
  },
  {
    id: "linkedin",
    name: "LinkedIn",
    available: true,
    nextStep:
      "LinkedIn butuh aplikasi developer LinkedIn dan persetujuan produk API. Daftarkan aplikasi di LinkedIn Developer Portal dulu.",
  },
  {
    id: "tiktok",
    name: "TikTok",
    available: true,
    nextStep:
      "TikTok butuh aplikasi developer TikTok dan audit aplikasi. Daftarkan aplikasi di TikTok for Developers dulu.",
  },
]);
/** Account cards per channel tab. Patria 17 Des 2026 00:45 WIB: Basic 1,
 * Business 5, Premium 10, Owner equal to Premium 10. This matches
 * TIERS accountsPerChannel in entitlement.mjs; prices unchanged. */
export function channelAccountLimit(entitlement) {
  if (!entitlement) return 1;
  if (entitlement.state === "owner" || entitlement.tier === "premium") return 10;
  if (entitlement.tier === "business") return 5;
  return 1;
}
const OPT_OUT_WORDS = ["stop", "berhenti", "unsubscribe", "batal", "jangan hubungi"];

export const DEFAULT_QUEUE_SETTINGS = Object.freeze({
  batchSize: 20,
  dailyCapPerChannel: 100,
  workStart: "08:00",
  workEnd: "21:00",
  quietStart: "21:00",
  quietEnd: "08:00",
  intervalMinSeconds: 30,
  intervalMaxSeconds: 120,
});
function parseClock(value) {
  const match = String(value ?? "").match(/^(\d{2}):(\d{2})$/);
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  return hour <= 23 && minute <= 59 ? hour * 60 + minute : null;
}
export function normalizeQueueSettings(input = {}) {
  const merged = { ...DEFAULT_QUEUE_SETTINGS, ...(input ?? {}) };
  for (const key of ["workStart", "workEnd", "quietStart", "quietEnd"])
    if (parseClock(merged[key]) === null) throw new Error("queue_time_invalid");
  const min = Number(merged.intervalMinSeconds);
  const max = Number(merged.intervalMaxSeconds);
  if (!Number.isInteger(min) || !Number.isInteger(max) || min < 0 || max < 0 || min > 86_400 || max > 86_400)
    throw new Error("queue_interval_invalid");
  if (min > max) throw new Error("queue_interval_min_gt_max");
  return {
    ...merged,
    batchSize: Math.max(1, Math.min(500, Number(merged.batchSize) || 20)),
    dailyCapPerChannel: Math.max(1, Math.min(10_000, Number(merged.dailyCapPerChannel) || 100)),
    intervalMinSeconds: min,
    intervalMaxSeconds: max,
  };
}
export function isWithinWibWindow(nowMs, start, end, equalMeansAllDay = false) {
  const from = parseClock(start);
  const to = parseClock(end);
  if (from === null || to === null) return false;
  if (from === to) return equalMeansAllDay;
  const date = new Date(nowMs + 7 * 3600_000);
  const current = date.getUTCHours() * 60 + date.getUTCMinutes();
  return from < to ? current >= from && current < to : current >= from || current < to;
}
/** WIB is fixed UTC+7. Default quiet hours 21:00-08:00 WIB. */
export function isQuietHoursWib(nowMs, settings = DEFAULT_QUEUE_SETTINGS) {
  return isWithinWibWindow(nowMs, settings.quietStart, settings.quietEnd, false);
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
export function leadHasContact(lead) {
  return validPhone(lead?.phone ?? "") || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(lead?.email ?? ""));
}
export const MANUAL_STAGES = Object.freeze(["cold", "warm", "hot", "tunda", "blokir"]);
function bulkIds(ids) {
  const unique = [...new Set((Array.isArray(ids) ? ids : []).map((id) => String(id ?? "")).filter(Boolean))];
  if (!unique.length) throw new Error("bulk_ids_missing");
  if (unique.length > 500) throw new Error("bulk_too_many");
  return unique;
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

export const IMPORT_KNOWN_COLUMNS = [
  "name",
  "nama",
  "business",
  "usaha",
  "phone",
  "telepon",
  "hp",
  "whatsapp",
  "email",
  "city",
  "kota",
  "category",
  "kategori",
  "address",
  "alamat",
  "website",
];
export function csvHeaders(text) {
  const first =
    String(text ?? "")
      .replace(/^\uFEFF/, "")
      .split(/\r?\n/)[0] ?? "";
  return first
    .split(",")
    .map((h) => h.trim().replace(/^"|"$/g, "").toLowerCase())
    .filter(Boolean);
}
function xmlText(value) {
  return String(value ?? "")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&amp;/g, "&");
}
/** Zero-dependency XLSX reader: first sheet only, values only, no macros,
 * no extraction to disk, zip-bomb limits. Throws plain error codes. */
export function parseXlsx(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0 || buffer.length > 5 * 1024 * 1024)
    throw new Error("file_too_large");
  let eocd = -1;
  for (let i = buffer.length - 22; i >= Math.max(0, buffer.length - 65557); i -= 1) {
    if (buffer.readUInt32LE(i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error("xlsx_invalid");
  const count = buffer.readUInt16LE(eocd + 10);
  if (count > 200) throw new Error("xlsx_invalid");
  let offset = buffer.readUInt32LE(eocd + 16);
  const entries = new Map();
  for (let n = 0; n < count; n += 1) {
    if (buffer.readUInt32LE(offset) !== 0x02014b50) throw new Error("xlsx_invalid");
    const method = buffer.readUInt16LE(offset + 10);
    const compressed = buffer.readUInt32LE(offset + 20);
    const uncompressed = buffer.readUInt32LE(offset + 24);
    const nameLen = buffer.readUInt16LE(offset + 28);
    const extraLen = buffer.readUInt16LE(offset + 30);
    const commentLen = buffer.readUInt16LE(offset + 32);
    const localOffset = buffer.readUInt32LE(offset + 42);
    const name = buffer.toString("utf8", offset + 46, offset + 46 + nameLen);
    if (uncompressed > 20 * 1024 * 1024) throw new Error("file_too_large");
    entries.set(name, { method, compressed, localOffset });
    offset += 46 + nameLen + extraLen + commentLen;
  }
  const readEntry = (name) => {
    const entry = entries.get(name);
    if (!entry) return null;
    const local = entry.localOffset;
    if (buffer.readUInt32LE(local) !== 0x04034b50) throw new Error("xlsx_invalid");
    const nameLen = buffer.readUInt16LE(local + 26);
    const extraLen = buffer.readUInt16LE(local + 28);
    const start = local + 30 + nameLen + extraLen;
    const data = buffer.subarray(start, start + entry.compressed);
    const out =
      entry.method === 0
        ? Buffer.from(data)
        : entry.method === 8
          ? inflateRawSync(data, { maxOutputLength: 20 * 1024 * 1024 })
          : null;
    if (!out) throw new Error("xlsx_invalid");
    return out.toString("utf8");
  };
  const sharedXml = readEntry("xl/sharedStrings.xml") ?? "";
  const shared = [...sharedXml.matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) =>
    [...m[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((t) => xmlText(t[1])).join(""),
  );
  const sheetName = [...entries.keys()].find((name) => /^xl\/worksheets\/sheet\d+\.xml$/.test(name));
  const sheetXml = sheetName ? readEntry(sheetName) : null;
  if (!sheetXml || /<!DOCTYPE|<!ENTITY/i.test(sheetXml)) throw new Error("xlsx_invalid");
  const grid = [];
  for (const rowMatch of sheetXml.matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)) {
    const cells = [];
    for (const cell of rowMatch[1].matchAll(/<c\s+([^>]*)>([\s\S]*?)<\/c>|<c\s+([^>]*)\/>/g)) {
      const attrs = cell[1] ?? cell[3] ?? "";
      const ref = /r="([A-Z]+)\d+"/.exec(attrs)?.[1] ?? "";
      let col = 0;
      for (const ch of ref) col = col * 26 + (ch.charCodeAt(0) - 64);
      col = Math.max(0, col - 1);
      if (col > 99) throw new Error("file_too_large");
      const type = /t="([^"]+)"/.exec(attrs)?.[1] ?? "";
      const inner = cell[2] ?? "";
      let value = "";
      if (type === "inlineStr")
        value = [...inner.matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((t) => xmlText(t[1])).join("");
      else {
        const raw = /<v>([\s\S]*?)<\/v>/.exec(inner)?.[1] ?? "";
        value = type === "s" ? (shared[Number(raw)] ?? "") : xmlText(raw);
      }
      cells[col] = String(value).slice(0, 32768).trim();
    }
    if (cells.some((c) => c)) grid.push(cells);
    if (grid.length > 20001) throw new Error("file_too_large");
  }
  if (grid.length === 0) return { headers: [], rows: [] };
  const headers = grid[0].map((h) =>
    String(h ?? "")
      .trim()
      .toLowerCase(),
  );
  const rows = grid.slice(1).map((cells) => Object.fromEntries(headers.map((h, i) => [h, cells[i] ?? ""])));
  return { headers: headers.filter(Boolean), rows };
}

export function toCsv(rows, columns) {
  const esc = (value) => {
    const text = String(value ?? "");
    return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
  };
  return [columns.join(","), ...rows.map((row) => columns.map((c) => esc(row[c])).join(","))].join("\n");
}

export const SCRAPE_CHANNELS = Object.freeze({
  maps: {
    name: "Google Maps",
    route: "official",
    nextStep:
      "Tulis kategori dan daerah, misalnya cafe daerah Ketintang Surabaya. Places API atau Apify dipakai bila terisi, OpenStreetMap bila belum.",
  },
  whatsapp_group: {
    name: "WhatsApp grup",
    route: "waha",
    nextStep: "Tautkan WhatsApp di Setting Channel, lalu pilih grup dari daftar. Hanya grup sendiri dengan dasar izin.",
  },
  whatsapp_contacts: {
    name: "WhatsApp kontak",
    route: "waha",
    nextStep: "Tautkan WhatsApp di Setting Channel, sinkronkan, lalu pilih kontak di luar grup dari daftar.",
  },
  telegram_contacts: {
    name: "Telegram kontak",
    route: "official",
    nextStep: "Tempel token bot di Setting Channel, sinkronkan, lalu pilih kontak yang pernah berinteraksi dengan bot.",
  },
  google_contacts: {
    name: "Google kontak",
    route: "official",
    nextStep: "Tautkan Google di Setting Channel dengan izin Kontak, sinkronkan, lalu pilih kontak dari daftar.",
  },
  whatsapp_channel: {
    name: "WhatsApp channel",
    route: "waha",
    nextStep: "Tautkan WhatsApp di Setting Channel, lalu pilih channel dari panel Akun Terhubung.",
  },
  telegram: {
    name: "Telegram",
    route: "official",
    nextStep: "Buat bot lewat BotFather, tempel token di Setting Channel, tambahkan bot ke grup/channel.",
  },
  google: {
    name: "Google",
    route: "official",
    nextStep: "Isi kunci API di Setting Scrape, atau Apify.",
  },
  instagram: {
    name: "Instagram",
    route: "official",
    nextStep:
      "Butuh aplikasi Meta, akun bisnis, token Graph API, dan review Meta. Alternatif Apify dengan token dan actor.",
  },
  facebook: {
    name: "Facebook",
    route: "official",
    nextStep: "Butuh aplikasi Meta, Page token Graph API, dan review Meta. Alternatif Apify dengan token dan actor.",
  },
  threads: {
    name: "Threads",
    route: "official",
    nextStep: "Butuh aplikasi Meta dan token Threads API. Alternatif Apify dengan token dan actor.",
  },
  linkedin: {
    name: "LinkedIn",
    route: "manual",
    nextStep:
      "Server tidak pernah meminta linkedin.com. Buka LinkedIn di browser sendiri, jalankan bookmarklet, lalu tempel hasilnya di Impor CSV.",
  },
  tiktok: {
    name: "TikTok",
    route: "official",
    nextStep: "Butuh aplikasi TikTok Developer dan audit API. Alternatif Apify dengan token dan actor.",
  },
});

const ACCOUNT_CHANNEL_OF_SOURCE = Object.freeze({
  whatsapp_group: "whatsapp",
  whatsapp_contacts: "whatsapp",
  whatsapp_channel: "whatsapp",
  telegram_contacts: "telegram",
  google_contacts: "google",
  maps: "google",
});

const INITIAL = {
  projects: [],
  activeProjectId: null,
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
  accountDirectory: {},
  whatsappRepairs: {},
  discoveryJobs: [],
  discoveryCandidates: [],
  intentSignals: [],
  crawlJobs: [],
  crawlCache: {},
  discoveryUsage: { month: "", creditsUsed: 0 },
  capabilityJobs: [],
  creditLedger: [],
  socialEvents: [],
  optouts: [],
  workflows: [],
  workflowRuns: [],
  enrollments: [],
  payments: [],
  tasks: [],
  replyEvents: [],
  settings: {
    channel: { telegramBotTokenSet: false, messengerPageTokenSet: false },
    whatsapp: { telegramBotTokenSet: false, messengerPageTokenSet: false },
    data: {},
    scrape: { mapsProvider: "", socialProvider: "", provider: "", actor: "", googleCx: "" },
    queue: { ...DEFAULT_QUEUE_SETTINGS },
    followup: normalizeFollowup({}),
    provider: { ...DEFAULT_PROVIDER_SETTINGS },
    providerCatalogs: {},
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
  #fetch;
  #random;
  #dnsLookup;
  #localModels;
  #localStatusCache = null;
  #providerCatalogTimer = null;
  #providerCatalogCheck = null;
  #providerCatalogPromise = null;
  #providerCatalogStopped = false;
  #capabilityRuns = new Map();
  #dataDir = null;
  #repairLocks = new Set();
  #autoSyncAt = new Map();
  #autoCheckProviderCatalogs = false;

  constructor(
    store,
    {
      now = () => Date.now(),
      secrets = {},
      waha = null,
      fetchImpl,
      dnsLookupImpl = null,
      googleEndpoints,
      socialEndpoints,
      random = Math.random,
      dataDir = null,
      localManager = null,
      localModelOptions = {},
      autoCheckProviderCatalogs = false,
    } = {},
  ) {
    this.#store = store;
    this.#now = now;
    this.#secrets = secrets;
    this.#waha = waha;
    this.#fetch = fetchImpl ?? ((...args) => fetch(...args));
    this.#dnsLookup = dnsLookupImpl ?? (fetchImpl ? null : (host) => dnsLookup(host, { all: true, verbatim: true }));
    this.#random = random;
    this.#dataDir = dataDir;
    this.google = new GoogleWorkspace(secrets, { now, fetchImpl, endpoints: googleEndpoints });
    this.#localModels =
      localManager ?? new LocalModelManager({ dataDir, secrets, fetchImpl, now, ...localModelOptions });
    this.provider = new ModelProvider(secrets, { now, fetchImpl, localManager: this.#localModels });
    this.#autoCheckProviderCatalogs = Boolean(autoCheckProviderCatalogs);
    this.#migrateLegacyProviderKey();
    this.social = new SocialLinks(secrets, {
      now,
      fetchImpl,
      endpoints: socialEndpoints,
      onEvent: (event) => this.#recordSocialEvent(event),
    });
    ensureLegacyProject(this.data, this.#now());
    this.#migrateScoreRange(this.data);
    for (const lead of this.data.leads ?? []) {
      lead.consent ??= consentRecord(lead.source ?? "tidak_diketahui", {
        provenance: lead.provenance ?? null,
        now: lead.createdAt ?? this.#now(),
      });
      lead.observations ??= observationsFor(lead, {
        source: lead.source ?? "",
        evidence: lead.provenance?.source ?? lead.source ?? "",
        observedAt: lead.createdAt ?? this.#now(),
      });
    }
    this.#refreshDerived(this.data);
  }

  /** Old 0-100 scores and thresholds become 1-10 proportionally,
   * 70 becomes 7. Lead scores are then recomputed in the new range. */
  #migrateScoreRange(data) {
    for (const lead of data.leads ?? []) lead.score = migrateScoreValue(lead.score ?? 1);
    for (const candidate of data.discoveryCandidates ?? []) candidate.score = migrateScoreValue(candidate.score ?? 1);
    for (const job of data.jobs ?? [])
      for (const candidate of job.candidates ?? []) candidate.score = migrateScoreValue(candidate.score ?? 1);
    for (const workflow of data.workflows ?? []) workflow.threshold = migrateScoreValue(workflow.threshold ?? 7, 7);
    for (const segment of data.segments ?? []) {
      if (segment.rule?.minScore != null) segment.rule.minScore = migrateScoreValue(segment.rule.minScore);
      if (segment.rule?.maxScore != null) segment.rule.maxScore = migrateScoreValue(segment.rule.maxScore);
    }
    for (const project of data.projects ?? [])
      for (const plan of [project.draftPlan, project.activePlan])
        for (const scenario of plan?.scenarios ?? []) scenario.score = migrateScoreValue(scenario.score ?? 7, 7);
  }

  async #recordSocialEvent(event) {
    await this.#update((data) => {
      data.socialEvents ??= [];
      data.socialEvents.push({ id: randomUUID(), at: this.#now(), ...event });
      if (data.socialEvents.length > 500) data.socialEvents.splice(0, data.socialEvents.length - 500);
      this.#audit(data, "social_webhook_event", { platform: event.platform, type: event.type });
    });
  }

  static async load(dataDir, options = {}) {
    const store = await JsonStore.load(join(dataDir, "runtime-state.json"), structuredClone(INITIAL));
    // Crash recovery: a send interrupted mid-flight is never auto-resent.
    await store.update((data) => {
      ensureLegacyProject(data, (options.now ?? (() => Date.now()))());
      for (const item of data.outbox) {
        if (item.state === "sending") item.state = "unknown_needs_review";
      }
      for (const job of data.capabilityJobs ?? []) {
        if (job.state === "running") job.state = "queued";
      }
      for (const job of data.crawlJobs ?? []) {
        if (job.state === "running") job.state = "queued";
      }
    });
    const runtime = new CrmRuntime(store, { ...options, dataDir });
    // Old unsaved candidates gain saved contact names from the last sync
    // cache on startup, without rescraping the group.
    await runtime.refreshNamesFromDirectory().catch(() => null);
    return runtime;
  }

  get data() {
    return this.#store.data;
  }

  // ---- Project plan -------------------------------------------------------
  #activeProject(data = this.data) {
    ensureLegacyProject(data, this.#now());
    return data.projects.find((project) => project.id === data.activeProjectId) ?? null;
  }

  #projectCounts(data = this.data) {
    return {
      leads: (data.leads ?? []).filter((lead) => !lead.deletedAt).length,
      databases: (data.segments ?? []).filter((segment) => !segment.deletedAt).length,
      campaigns: (data.campaigns ?? []).filter((campaign) => !campaign.deletedAt).length,
      candidates: [...(data.jobs ?? [])].reverse().find((job) => job.candidates?.length)?.candidates.length ?? 0,
      drafts: this.#pendingDrafts(data).length,
    };
  }

  // Project step 4 is a control room over the same data and send engine:
  // batches are derived from campaigns, drafts, outbox, and threads, never
  // copied into a second store. Reply handling already updates lead stage
  // and score in Database; the updates list below is that same record.
  #projectRunView(data = this.data) {
    const leads = new Map((data.leads ?? []).filter((l) => !l.deletedAt).map((l) => [l.id, l]));
    const mask = (phone) => {
      const d = String(phone ?? "").replace(/\D/g, "");
      return d.length > 7 ? `+${d.slice(0, 3)}•••${d.slice(-4)}` : d;
    };
    const resultOf = (lead, items) => {
      if (lead.closingAt) return "Menang, closing tercatat";
      if (lead.stage === "blokir") return "Berhenti, tidak dikirimi lagi";
      if (lead.lastReplyClass) return REPLY_CLASS_LABELS[lead.lastReplyClass] ?? lead.lastReplyClass;
      if (items.some((i) => i.state === "pending_approval")) return "Menunggu persetujuan batch pertama";
      if (items.some((i) => i.state === "sent")) return "Terkirim, menunggu balasan";
      if (items.some((i) => i.state === "queued")) return "Antre kirim";
      if (items.some((i) => i.state === "held")) return "Ditahan pengaman";
      return "Belum dihubungi";
    };
    const batches = [];
    for (const campaign of (data.campaigns ?? []).filter((c) => !c.deletedAt)) {
      const drafts = (data.drafts ?? []).filter((d) => d.campaignId === campaign.id && leads.has(d.leadId));
      const outbox = (data.outbox ?? []).filter((o) => o.campaignId === campaign.id && leads.has(o.leadId));
      const byLead = new Map();
      for (const item of [...drafts, ...outbox]) {
        if (!byLead.has(item.leadId)) byLead.set(item.leadId, []);
        byLead.get(item.leadId).push(item);
      }
      const batchSize = Math.max(1, Number(data.settings?.queue?.batchSize ?? 20));
      const ordered = [...byLead.entries()].sort(
        (a, b) => Math.min(...a[1].map((i) => i.createdAt ?? 0)) - Math.min(...b[1].map((i) => i.createdAt ?? 0)),
      );
      for (let start = 0, n = 1; start < ordered.length; start += batchSize, n += 1) {
        const slice = ordered.slice(start, start + batchSize);
        batches.push({
          id: `${campaign.id}:${n}`,
          number: n,
          campaignId: campaign.id,
          campaignName: campaign.name,
          channel: campaign.channel ?? "whatsapp",
          state: campaign.state ?? "draft",
          recipients: slice.map(([leadId, items]) => {
            const lead = leads.get(leadId);
            const thread = (data.threads ?? []).find((t) => t.leadId === leadId);
            const history = [
              ...items.map((i) => ({
                at: i.sentAt ?? i.createdAt ?? null,
                kind:
                  i.state === "pending_approval"
                    ? "Draf menunggu persetujuan"
                    : i.state === "sent"
                      ? "Pesan terkirim"
                      : `Pesan ${i.state}`,
                text: i.text ?? "",
              })),
              ...(thread?.messages ?? []).map((m) => ({
                at: m.at ?? null,
                kind: m.direction === "in" ? "Balasan masuk" : "Balasan manual",
                text: m.text ?? "",
              })),
            ].sort((a, b) => (a.at ?? 0) - (b.at ?? 0));
            return {
              leadId,
              name: lead.name || "Anonymous",
              contactMasked: mask(lead.phone) || lead.email || "",
              channel: campaign.channel ?? "whatsapp",
              city: lead.city ?? "",
              stage: lead.stage,
              stageLabel: STAGE_LABELS[lead.stage] ?? lead.stage,
              score: this.#scoreDetail(lead, {}, data).score,
              result: resultOf(lead, items),
              history,
            };
          }),
        });
      }
    }
    const updateEvents = {
      scrape_leads_saved: "Leads tersimpan ke Database",
      campaign_run: "Batch campaign disiapkan",
      first_batch_approved: "Batch pertama disetujui, antre kirim",
      reply_classified: "Balasan tercatat, status dan skor Database diperbarui",
      lead_stage_changed: "Status lead diperbarui di Database",
      project_scenario_fired: "Skenario berjalan",
      kill_switch_on: "Jeda semua pengiriman aktif",
      kill_switch_off: "Pengiriman dilanjutkan",
    };
    const updates = (data.audit ?? [])
      .filter((a) => updateEvents[a.event])
      .slice(-30)
      .reverse()
      .map((a) => ({
        at: a.at,
        event: a.event,
        label: updateEvents[a.event],
        leadName: a.leadId ? (leads.get(a.leadId)?.name ?? null) : null,
      }));
    const active = this.#activeProject(data);
    const latestJob = [...(data.jobs ?? [])].reverse()[0] ?? null;
    return {
      approved: Boolean(active?.approved),
      killSwitch: Boolean(data.killSwitch),
      campaignState: [...(data.campaigns ?? [])].reverse().find((c) => !c.deletedAt)?.state ?? null,
      scrape: latestJob
        ? {
            state: latestJob.state,
            found: latestJob.found ?? 0,
            added: latestJob.added ?? 0,
            query: latestJob.query ?? "",
          }
        : null,
      batches,
      updates,
    };
  }

  // Step 2 Target: where to look for leads, per the approved brief.
  // Honest per channel: linked account state from real channel state, and
  // whether a general scrape without API, Apify, or another connector is
  // possible. Force scrape always stays the user's explicit risk choice.
  #projectTargets(data = this.data) {
    const active = this.#activeProject(data);
    const plan = active?.draftPlan ?? {};
    const brief =
      `${plan.who ?? ""} ${plan.area ?? ""} ${plan.brief ?? ""} ${plan.summary?.audience ?? ""}`.toLowerCase();
    const accounts = this.accounts();
    const linked = (channel) => accounts.find((a) => a.channel === channel && a.connected) ?? null;
    const defs = [
      [
        "maps",
        "Google Maps",
        true,
        "Usaha dan tempat di wilayah sasaran paling mudah ditemukan di Maps.",
        null,
        "Bisa. Tanpa API dan tanpa Apify, pencarian memakai OpenStreetMap. Places API dipakai bila kuncinya terisi.",
      ],
      [
        "web",
        "Web crawler",
        true,
        "Situs publik usaha dan komunitas memuat kontak yang bisa dibaca.",
        null,
        "Bisa. URL publik dibaca tanpa API dan tanpa Apify, robots.txt dihormati. Force melewati robots hanya dengan persetujuan risiko Anda.",
      ],
      [
        "whatsapp_group",
        "WhatsApp grup",
        /grup|komunitas|anggota/.test(brief),
        "Anggota grup sendiri yang relevan dengan sasaran.",
        "whatsapp",
        "Tidak bisa tanpa akun tertaut. Hanya grup sendiri dengan dasar izin, tidak ada scrape umum.",
      ],
      [
        "whatsapp_contacts",
        "WhatsApp kontak",
        false,
        "Kontak tersimpan di luar grup.",
        "whatsapp",
        "Tidak bisa tanpa akun tertaut. Kontak hanya dari akun Anda sendiri.",
      ],
      [
        "google",
        "Google",
        false,
        "Hasil pencarian Google untuk kategori dan wilayah sasaran.",
        null,
        "Tidak bisa scrape umum yang sah tanpa kunci Places API atau Apify. Alternatif tanpa API adalah Google Maps dan web crawler di atas.",
      ],
      [
        "google_contacts",
        "Google kontak",
        false,
        "Kontak Google Anda sendiri.",
        "google",
        "Tidak bisa tanpa akun tertaut dan izin Kontak.",
      ],
      [
        "telegram",
        "Telegram",
        /telegram/.test(brief),
        "Grup dan channel Telegram yang bot Anda ikuti.",
        "telegram",
        "Tidak bisa tanpa token bot. Bot hanya membaca grup dan kontak yang berinteraksi dengannya.",
      ],
      [
        "instagram",
        "Instagram",
        /instagram|ig\b|kreator|influencer/.test(brief),
        "Akun bisnis dan kreator sesuai sasaran.",
        "instagram",
        "Tidak bisa scrape umum yang sah tanpa aplikasi Meta dan review, atau Apify. Force berisiko akun diblokir dan melanggar ketentuan platform.",
      ],
      [
        "facebook",
        "Facebook",
        /facebook|fb\b|page|halaman/.test(brief),
        "Page dan komunitas Facebook sesuai sasaran.",
        "facebook",
        "Tidak bisa scrape umum yang sah tanpa aplikasi Meta dan review, atau Apify. Force berisiko akun diblokir.",
      ],
      [
        "threads",
        "Threads",
        /threads/.test(brief),
        "Akun Threads sesuai sasaran.",
        "threads",
        "Tidak bisa scrape umum yang sah tanpa aplikasi Meta dan review, atau Apify.",
      ],
      [
        "linkedin",
        "LinkedIn",
        /linkedin|profesional|kantor|perusahaan|b2b/.test(brief),
        "Profesional dan perusahaan sesuai sasaran.",
        "linkedin",
        "Tidak bisa. Server tidak pernah meminta linkedin.com. Jalur manual di browser Anda sendiri lalu impor CSV.",
      ],
      [
        "tiktok",
        "TikTok",
        /tiktok|kreator|video/.test(brief),
        "Kreator TikTok sesuai sasaran.",
        "tiktok",
        "Tidak bisa scrape umum yang sah tanpa aplikasi developer dan audit, atau Apify.",
      ],
    ];
    const detail = {
      maps: [
        "Puluhan usaha per wilayah dan kategori, tergantung kelengkapan OpenStreetMap.",
        "Tidak ada syarat. Isi kategori dan wilayah dari brief.",
      ],
      web: [
        "Tergantung situs publik yang ditemukan, kontak hanya bila diterbitkan.",
        "URL publik. Force melewati robots hanya dengan persetujuan risiko Anda.",
      ],
      whatsapp_group: [
        "Seluruh anggota grup sendiri yang dipilih, nama tersimpan ikut terbaca.",
        "WhatsApp tertaut dan grup milik atau diikuti Anda, dasar izin jelas.",
      ],
      whatsapp_contacts: ["Kontak tersimpan di luar grup pada akun Anda.", "WhatsApp tertaut."],
      google: [
        "Hasil Places untuk kategori dan wilayah sasaran.",
        "Kunci Places API dan billing, atau Apify. Tanpa itu pakai Maps dan web crawler.",
      ],
      google_contacts: ["Kontak Google Anda sendiri beserta labelnya.", "Google tertaut dan izin Kontak disetujui."],
      telegram: ["Grup, channel, dan kontak yang berinteraksi dengan bot Anda.", "Token bot Telegram terisi."],
      instagram: [
        "Akun bisnis dan kreator, hanya lewat jalur resmi atau Apify.",
        "Aplikasi Meta dan review, atau token Apify.",
      ],
      facebook: [
        "Page dan komunitas, hanya lewat jalur resmi atau Apify.",
        "Aplikasi Meta dan review, atau token Apify.",
      ],
      threads: ["Akun Threads, hanya lewat jalur resmi atau Apify.", "Aplikasi Meta dan review, atau token Apify."],
      linkedin: [
        "Profesional dan perusahaan dari hasil manual Anda.",
        "Bookmarklet manual di browser Anda, lalu impor CSV.",
      ],
      tiktok: [
        "Kreator TikTok, hanya lewat jalur resmi atau Apify.",
        "Aplikasi developer dan audit, atau token Apify.",
      ],
    };
    const selected = new Set(plan.targetChannels ?? ["maps", "web"]);
    const selectedGroups = Array.isArray(plan.targetGroups) ? plan.targetGroups : [];
    const groupKindsFor = (id, accountChannel, cache) => {
      const counts = {
        groups: (cache?.groups ?? []).length,
        channels: (cache?.channels ?? []).length,
      };
      if (id === "whatsapp_group") return ["groups"];
      if (id === "whatsapp_contacts") return [];
      if (id === "google_contacts") return ["groups"];
      if (id === "telegram") return ["groups", "channels"];
      if (id === "facebook") return counts.groups ? ["groups", "channels"] : ["channels"];
      if (accountChannel && (counts.groups || counts.channels))
        return ["groups", "channels"].filter((kind) => counts[kind] > 0);
      return [];
    };
    const kindLabel = (id, kind) =>
      id === "google_contacts" && kind === "groups"
        ? "Label kontak"
        : id === "facebook" && kind === "channels"
          ? "Facebook Page"
          : kind === "channels"
            ? "Channel"
            : "Grup";
    return defs.map(([id, name, recommended, reason, accountChannel, generalNote]) => {
      const linkedAccounts = accountChannel
        ? accounts
            .filter((account) => account.channel === accountChannel && account.connected)
            .map((account) => {
              const cache = data.accountDirectory?.[account.id] ?? null;
              const counts = {
                contacts: (cache?.contacts ?? []).length,
                groups: (cache?.groups ?? []).length,
                channels: (cache?.channels ?? []).length,
              };
              return {
                id: account.id,
                channel: accountChannel,
                label: this.#maskedAccountLabel(accountChannel, account),
                counts,
                syncedAt: cache?.syncedAt ?? null,
                groupKinds: groupKindsFor(id, accountChannel, cache).map((kind) => ({
                  kind,
                  label: kindLabel(id, kind),
                  count: counts[kind],
                  capability: accountCapability(accountChannel)[kind] ?? null,
                })),
              };
            })
        : [];
      const account = linkedAccounts[0] ?? null;
      const groups = selectedGroups.filter((item) => item.channelId === id);
      return {
        id,
        name,
        recommended: Boolean(recommended),
        reason,
        needsAccount: Boolean(accountChannel),
        accountChannel,
        settingChannel: accountChannel,
        settingTab: id === "google" ? "scrape" : accountChannel ? "channel" : null,
        googleApiKeySet: id === "google" ? Boolean(this.#secrets.googleApiKey || this.#secrets.mapsApiKey) : null,
        connected: accountChannel ? linkedAccounts.length > 0 : null,
        linkedCount: linkedAccounts.length,
        linkedAccounts,
        accountLabel: account ? account.label : null,
        selectedGroups: structuredClone(groups),
        selectedGroupCount: groups.length,
        groupNote:
          id === "facebook"
            ? "API resmi Facebook tidak memberi daftar grup dan anggotanya. Dropdown hanya menampilkan grup nyata yang sudah ada di data akun bila tersedia, dan Facebook Page yang Anda kelola."
            : id === "telegram"
              ? "Dropdown hanya grup dan channel yang pernah terlihat aktivitasnya oleh bot."
              : id === "google_contacts"
                ? "Dropdown menampilkan label kontak Google yang tersinkron."
                : "",
        generalScrape: id === "maps" || id === "web",
        generalNote,
        estimate: detail[id]?.[0] ?? "",
        requirement: detail[id]?.[1] ?? "",
        selected: selected.has(id),
      };
    });
  }

  projectView() {
    const data = this.data;
    const active = this.#activeProject(data);
    const summary = (project) => ({
      id: project.id,
      name: project.name,
      status: project.status,
      approved: Boolean(project.approved),
      revision: Boolean(project.revision),
      revisionNumber: project.revisionNumber ?? 0,
      updatedAt: project.updatedAt ?? null,
    });
    return {
      projects: data.projects.map(summary),
      activeProjectId: data.activeProjectId ?? null,
      project: active
        ? {
            ...summary(active),
            createdAt: active.createdAt ?? null,
            approvedAt: active.approvedAt ?? null,
            legacy: Boolean(active.legacy),
            plan: structuredClone(active.draftPlan),
            draftPlan: structuredClone(active.draftPlan),
            activePlan: active.activePlan ? structuredClone(active.activePlan) : null,
          }
        : null,
      locked: !active?.approved,
      campaignLocked: !active?.approved,
      massSendLocked: !active?.approved,
      counts: this.#projectCounts(data),
      run: this.#projectRunView(data),
      targets: this.#projectTargets(data),
      crawl: this.crawlView(),
    };
  }

  requireApprovedProject() {
    const active = this.#activeProject();
    if (!active?.approved)
      throw projectError(
        "project_locked",
        "Kirim massal Campaign terkunci sampai rencana project disetujui di menu Project. Database dan Chat tetap terbuka untuk lihat data dan balas manual.",
      );
    return active;
  }

  activeProjectContext() {
    const active = this.#activeProject();
    if (!active?.approved || !active.activePlan) return null;
    const plan = active.activePlan;
    return {
      id: active.id,
      name: active.name,
      goal: plan.goal,
      revision: Boolean(active.revision),
      revisionNumber: active.revisionNumber ?? 0,
      projectName: plan.projectName,
      targetResult: plan.targetResult,
      who: plan.who,
      area: plan.area,
      brief: plan.brief,
      summary: structuredClone(plan.summary),
      targetChannels: structuredClone(plan.targetChannels ?? ["maps", "web"]),
      targetGroups: structuredClone(plan.targetGroups ?? []),
      scenarios: structuredClone(plan.scenarios.filter((scenario) => scenario.active !== false)),
      attachments: structuredClone(plan.attachments ?? []),
      links: structuredClone(plan.links ?? []),
      allowLinks: Boolean(plan.allowLinks),
    };
  }

  #findProject(projectId, data = this.data) {
    ensureLegacyProject(data, this.#now());
    const project = data.projects.find((item) => item.id === String(projectId ?? ""));
    if (!project) throw projectError("project_not_found", "Project tidak ditemukan. Muat ulang menu Project.");
    return project;
  }

  async createProject(plan = null) {
    const draftPlan = validateProjectPlan(plan ? normalizeProjectPlan(plan) : defaultProjectPlan("pelanggan"));
    const project = {
      id: randomUUID(),
      name: draftPlan.projectName || "Project Baru",
      status: "draft",
      approved: false,
      revision: false,
      revisionNumber: 0,
      legacy: false,
      createdAt: this.#now(),
      updatedAt: this.#now(),
      approvedAt: null,
      draftPlan,
      activePlan: null,
    };
    await this.#update((data) => {
      data.projects.push(project);
      data.activeProjectId = project.id;
      this.#audit(data, "project_created", { projectId: project.id, goal: draftPlan.goal });
    });
    return this.projectView();
  }

  async selectProject(projectId) {
    this.#findProject(projectId);
    await this.#update((data) => {
      data.activeProjectId = String(projectId);
      this.#audit(data, "project_selected", { projectId: String(projectId) });
    });
    return this.projectView();
  }

  async saveProject(projectId, plan) {
    const existing = this.#findProject(projectId);
    if (!plan || typeof plan !== "object")
      throw projectError("project_plan_invalid", "Rencana project belum benar. Periksa isian tujuan dan skenario.");
    const draftPlan = validateProjectPlan(normalizeProjectPlan(plan, existing.draftPlan));
    await this.#update((data) => {
      const project = data.projects.find((item) => item.id === existing.id);
      project.draftPlan = draftPlan;
      project.name = draftPlan.projectName || project.name || "Project Baru";
      project.updatedAt = this.#now();
      this.#audit(data, "project_saved", { projectId: project.id, revision: Boolean(project.revision) });
    });
    return this.projectView();
  }

  async approveProject(projectId, { agree = false, plan = null } = {}) {
    const existing = this.#findProject(projectId);
    if (agree !== true)
      throw projectError("project_agree_required", "Centang persetujuan rencana dulu, lalu tekan Setujui rencana.");
    const draftPlan = validateProjectPlan(
      plan ? normalizeProjectPlan(plan, existing.draftPlan) : structuredClone(existing.draftPlan),
      { approve: true },
    );
    const targetView = this.#projectTargets({
      ...this.data,
      projects: this.data.projects.map((item) => (item.id === existing.id ? { ...item, draftPlan } : item)),
      activeProjectId: existing.id,
    });
    for (const target of targetView) {
      if (!draftPlan.targetChannels.includes(target.id)) continue;
      const available = (target.linkedAccounts ?? []).reduce(
        (sum, account) => sum + (account.groupKinds ?? []).reduce((inner, kind) => inner + (kind.count || 0), 0),
        0,
      );
      if (available > 0 && !(draftPlan.targetGroups ?? []).some((item) => item.channelId === target.id))
        throw projectError(
          "project_target_group_required",
          `Pilih minimal satu grup atau channel target pada ${target.name} di langkah Target dulu. Jalankan hanya mengerjakan pilihan itu.`,
        );
    }
    const orphanAttachments = (existing.activePlan?.attachments ?? []).filter(
      (item) => !(draftPlan.attachments ?? []).some((kept) => kept.id === item.id),
    );
    await this.#update((data) => {
      const project = data.projects.find((item) => item.id === existing.id);
      const changed = !project.activePlan || JSON.stringify(project.activePlan) !== JSON.stringify(draftPlan);
      project.draftPlan = structuredClone(draftPlan);
      project.activePlan = structuredClone(draftPlan);
      project.name = draftPlan.projectName || project.name;
      project.approved = true;
      project.status = "approved";
      project.revision = false;
      if (changed) project.revisionNumber = (project.revisionNumber ?? 0) + 1;
      project.approvedAt = this.#now();
      project.updatedAt = this.#now();
      data.activeProjectId = project.id;
      this.#audit(data, "project_approved", {
        projectId: project.id,
        revisionNumber: project.revisionNumber,
      });
    });
    if (this.#dataDir) {
      for (const attachment of orphanAttachments) {
        let ext = "";
        try {
          ext = classifyAttachment(attachment.name, attachment.mime).ext;
        } catch {
          ext = "";
        }
        if (ext && /^[0-9a-f-]{36}$/i.test(attachment.id))
          await rm(join(this.#dataDir, "project-attachments", existing.id, `${attachment.id}.${ext}`), {
            force: true,
          }).catch(() => {});
      }
    }
    return this.projectView();
  }

  // Step 4 controls drive the existing campaign engine and scrape job.
  // No second send path: start runs the latest campaign (first batch still
  // waits for human approval), or scrapes from the approved brief when no
  // campaign exists yet so leads land in the same Database.
  async projectRunControl(action) {
    this.requireApprovedProject();
    const campaigns = this.data.campaigns.filter((c) => !c.deletedAt);
    const latest = [...campaigns].reverse()[0] ?? null;
    if (action === "start" || action === "resume") {
      if (this.data.killSwitch) await this.setKillSwitch(false, { viaUi: true });
      if (latest && latest.state !== "done") {
        const result = await this.runCampaign(latest.id);
        return { action, ...result, ...this.projectView() };
      }
      const activePlan = this.#activeProject()?.activePlan ?? {};
      const selected = activePlan.targetChannels ?? ["maps", "web"];
      const selectedGroups = (activePlan.targetGroups ?? []).filter((item) => selected.includes(item.channelId));
      const jobs = [];
      const notes = [];
      const byAccount = new Map();
      for (const item of selectedGroups) {
        const key = `${item.channelId}|${item.accountId}|${item.kind}`;
        if (!byAccount.has(key)) byAccount.set(key, []);
        byAccount.get(key).push(item);
      }
      for (const items of byAccount.values()) {
        const first = items[0];
        if (first.channelId === "whatsapp_group") {
          const job = await this.scrapeStart({
            sourceChannel: "whatsapp_group",
            accountId: first.accountId,
            groupIds: items.map((item) => item.itemId),
            preview: false,
          });
          jobs.push(job);
          notes.push(
            job.state === "waiting_risk_ack"
              ? "Grup WhatsApp terpilih yang bukan admin menunggu centang Risiko saya tanggung di Database. Tidak ada grup lain yang dikerjakan."
              : `${items.length} grup WhatsApp terpilih dikerjakan. Grup lain tidak disentuh.`,
          );
        } else if (first.channelId === "telegram") {
          for (const item of items) {
            const job = await this.scrapeStart({
              sourceChannel: "telegram",
              accountId: first.accountId,
              groupId: item.itemId,
              preview: false,
            });
            jobs.push(job);
          }
          notes.push(`${items.length} grup atau channel Telegram terpilih dikerjakan. Yang lain tidak disentuh.`);
        } else {
          notes.push(
            `${items.map((item) => item.name).join(", ")} tercatat sebagai target terpilih. Jalur resmi channel ini tidak membaca anggota grup atau Page menjadi leads, jadi tidak ada scrape grup lain yang dijalankan.`,
          );
        }
      }
      if (selected.includes("maps")) {
        const job = await this.scrapeStart({ kind: "maps", preview: false });
        jobs.push(job);
        notes.push("Leads hasil scrape Maps masuk Database.");
      }
      if (selected.includes("web")) {
        const preview = await this.crawlPreview({});
        notes.push(
          preview.job.items.length
            ? `Web crawler menyiapkan pratinjau ${preview.job.items.length} sumber publik, estimasi ${preview.job.estimate.credits} kredit. Periksa dan setujui di Jalankan atau Database sebelum halaman dibaca.`
            : "Web crawler belum menemukan URL publik dari brief. Tambahkan URL publik di Database, Sinyal niat web.",
        );
      }
      if (!jobs.length && !notes.length)
        return {
          action,
          note: `Channel tercentang (${selected.join(", ")}) dikerjakan dari daftar akun di Database, karena butuh pilihan grup, kontak, atau jalur manual. Jalankan mengawasi batchnya di sini sesudah campaign dibuat.`,
          ...this.projectView(),
        };
      const lastJob = jobs.at(-1) ?? null;
      return {
        action,
        scrape: lastJob
          ? { state: lastJob.state, found: lastJob.found, added: lastJob.added, reason: lastJob.reason ?? null }
          : null,
        scrapes: jobs.map((job) => ({
          state: job.state,
          found: job.found,
          added: job.added,
          reason: job.reason ?? null,
          sourceChannel: job.sourceChannel,
        })),
        targetGroups: structuredClone(selectedGroups),
        note: `${notes.join(" ")} Buat campaign di menu Campaign, lalu Jalankan mengawasi batchnya di sini.`,
        ...this.projectView(),
      };
    }
    if (action === "pause") {
      if (latest && latest.state === "running") await this.setCampaignState(latest.id, "paused");
      await this.setKillSwitch(true, { viaUi: true });
      return { action, ...this.projectView() };
    }
    if (action === "stop") {
      if (latest && latest.state !== "done") await this.setCampaignState(latest.id, "stopped");
      return { action, ...this.projectView() };
    }
    throw projectError("project_run_action_invalid", "Perintah Jalankan tidak dikenal. Muat ulang menu Project.");
  }

  async addProjectAttachment(projectId, { filename = "", mime = "", contentBase64 = "" } = {}) {
    const project = this.#findProject(projectId);
    if (!this.#dataDir)
      throw projectError("project_attachment_invalid", "Folder data project belum tersedia di perangkat ini.");
    const classified = classifyAttachment(filename, mime);
    const encoded = String(contentBase64 ?? "").replace(/\s/g, "");
    if (!encoded || encoded.length % 4 === 1 || !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded))
      throw projectError("project_attachment_invalid", "Berkas data pendukung tidak terbaca. Pilih berkas lagi.");
    const buffer = Buffer.from(encoded, "base64");
    if (!buffer.length)
      throw projectError("project_attachment_invalid", "Berkas data pendukung kosong. Pilih berkas lain.");
    if (buffer.length > MAX_ATTACHMENT_BYTES)
      throw projectError("project_attachment_too_large", "Berkas data pendukung maksimal 25 MB.");
    const attachment = {
      id: randomUUID(),
      name: classified.name,
      kind: classified.kind,
      size: buffer.length,
      mime: classified.mime,
    };
    const dir = join(this.#dataDir, "project-attachments", project.id);
    const filePath = join(dir, `${attachment.id}.${classified.ext}`);
    await mkdir(dir, { recursive: true, mode: 0o700 });
    await writeFile(filePath, buffer, { mode: 0o600 });
    try {
      await this.#update((data) => {
        const stored = data.projects.find((item) => item.id === project.id);
        stored.draftPlan.attachments = [...(stored.draftPlan.attachments ?? []), attachment];
        stored.updatedAt = this.#now();
        this.#audit(data, "project_attachment_added", {
          projectId: project.id,
          attachmentId: attachment.id,
          kind: attachment.kind,
          size: attachment.size,
        });
      });
    } catch (error) {
      await rm(filePath, { force: true }).catch(() => {});
      throw error;
    }
    return { attachment, ...this.projectView() };
  }

  async deleteProjectAttachment(projectId, attachmentId) {
    const project = this.#findProject(projectId);
    const attachment = (project.draftPlan.attachments ?? []).find((item) => item.id === String(attachmentId ?? ""));
    if (!attachment)
      throw projectError("project_attachment_invalid", "Berkas data pendukung tidak ditemukan di draf rencana.");
    const inActive = (project.activePlan?.attachments ?? []).some((item) => item.id === attachment.id);
    await this.#update((data) => {
      const stored = data.projects.find((item) => item.id === project.id);
      stored.draftPlan.attachments = (stored.draftPlan.attachments ?? []).filter((item) => item.id !== attachment.id);
      stored.updatedAt = this.#now();
      this.#audit(data, "project_attachment_deleted", {
        projectId: project.id,
        attachmentId: attachment.id,
        keptForActivePlan: inActive,
      });
    });
    if (!inActive && this.#dataDir) {
      let ext = "";
      try {
        ext = classifyAttachment(attachment.name, attachment.mime).ext;
      } catch {
        ext = "";
      }
      if (ext && /^[0-9a-f-]{36}$/i.test(attachment.id))
        await rm(join(this.#dataDir, "project-attachments", project.id, `${attachment.id}.${ext}`), {
          force: true,
        }).catch(() => {});
    }
    return { deleted: true, attachmentId: attachment.id, ...this.projectView() };
  }

  queueSettings() {
    return normalizeQueueSettings(this.data.settings.queue);
  }

  queueStatus() {
    const settings = this.queueSettings();
    const now = this.#now();
    const inWorkHours = isWithinWibWindow(now, settings.workStart, settings.workEnd, true);
    const quietHours = isQuietHoursWib(now, settings);
    const nextSendAt = Number(this.data.nextSendAt ?? 0) || null;
    return {
      settings,
      inWorkHours,
      quietHours,
      nextSendAt,
      intervalWaiting: Boolean(nextSendAt && nextSendAt > now),
      label: quietHours
        ? `Jam tenang ${settings.quietStart.replace(":", ".")} sampai ${settings.quietEnd.replace(":", ".")} WIB.`
        : !inWorkHours
          ? `Di luar jam kerja ${settings.workStart.replace(":", ".")} sampai ${settings.workEnd.replace(":", ".")} WIB.`
          : nextSendAt && nextSendAt > now
            ? `Menunggu interval antar pesan sampai ${new Date(nextSendAt).toLocaleTimeString("id-ID", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit", second: "2-digit" })} WIB.`
            : "Siap mengirim.",
    };
  }

  providerSettings() {
    return normalizeProviderSettings(this.data.settings.provider);
  }

  providerCatalogCache() {
    const raw = this.data.settings.providerCatalogs;
    return raw && typeof raw === "object" ? raw : {};
  }

  #catalogSummary(providerId, settings = this.providerSettings()) {
    const def = providerDef(providerId);
    const cache = this.providerCatalogCache()[providerId];
    const profile = settings.profiles[providerId] ?? { model: def.defaultModel, baseUrl: "" };
    const selectedModel = providerId === settings.provider ? settings.model : profile.model;
    if (!cache || typeof cache !== "object") {
      return {
        provider: providerId,
        source: def.local ? "pull_catalog" : "fallback",
        status: "not_checked",
        label: `Katalog ${def.name} belum diperiksa. Katalog resmi terverifikasi 2026-12-17 ditampilkan.`,
        verifiedAt: "2026-12-17",
        fetchedAt: null,
        checkedAt: null,
        models: def.models,
        entries: def.models.map((id) => ({
          id,
          label: id,
          origin: def.local ? "pullable" : "fallback",
          state: def.deprecatedModels.includes(id) ? "deprecated" : def.local ? "needs_pull" : "unverified",
        })),
        newModels: [],
        missingModels: [],
        deprecatedModels: def.deprecatedModels.filter((id) => def.models.includes(id)),
        selectedModel,
        selectedMissing: false,
        selectedDeprecated: def.deprecatedModels.includes(selectedModel),
        hiddenCount: 0,
      };
    }
    const models = Array.isArray(cache.models) ? cache.models : [];
    const entries = Array.isArray(cache.entries)
      ? cache.entries
      : models.map((id) => ({ id, label: id, origin: "live", state: "ready" }));
    const ready = entries.filter((entry) => ["ready", "available"].includes(entry.state)).map((entry) => entry.id);
    return {
      ...cache,
      provider: providerId,
      models,
      entries,
      selectedModel,
      selectedMissing: Boolean(
        selectedModel &&
          ["live", "live_account", "live_public", "binder", "installed_and_pull"].includes(cache.source) &&
          !ready.includes(selectedModel),
      ),
      selectedDeprecated: Boolean(
        selectedModel &&
          (def.deprecatedModels.includes(selectedModel) ||
            entries.some((entry) => entry.id === selectedModel && entry.state === "deprecated")),
      ),
    };
  }

  providerStatus() {
    const settings = this.providerSettings();
    const status = this.provider.status(settings);
    const providers = status.providers.map((provider) => ({
      ...provider,
      catalog: this.#catalogSummary(provider.id, settings),
    }));
    const catalog = this.#catalogSummary(settings.provider, settings);
    const check = this.#providerCatalogCheck ?? { state: "idle", label: "Pemeriksaan katalog model belum berjalan." };
    let label = status.label;
    if (catalog.selectedDeprecated) label = `${label} Model aktif ditandai deprecated, tidak diganti otomatis.`;
    else if (catalog.selectedMissing)
      label = `${label} Model aktif tidak ada di katalog terakhir, tidak diganti otomatis.`;
    else if (catalog.newModels?.length) label = `${label} ${catalog.newModels.length} model baru ditemukan.`;
    return { ...status, label, providers, catalog, catalogCheck: check };
  }

  #settingsForProvider(providerId, override = {}) {
    const current = this.providerSettings();
    const def = providerDef(providerId);
    const profile = current.profiles[providerId] ?? { model: def.defaultModel, baseUrl: "" };
    const model = String(override.model || profile.model || def.defaultModel || "model").trim();
    const baseUrl = override.baseUrl !== undefined ? String(override.baseUrl || "").trim() : profile.baseUrl;
    return normalizeProviderSettings({
      ...current,
      provider: providerId,
      model: validProviderModel(providerId, model) ? model : profile.model || def.defaultModel || "model",
      baseUrl,
      profiles: {
        ...current.profiles,
        [providerId]: { model: validProviderModel(providerId, model) ? model : profile.model, baseUrl },
      },
      source: providerId === "binder" ? "binder" : "manual",
      binder: providerId === "binder" ? current.binder : null,
    });
  }

  async listProviderModels(input = {}) {
    const current = this.providerSettings();
    const providerId = isProviderId(input.provider) ? input.provider : current.provider;
    const settings = this.#settingsForProvider(providerId, input);
    const savedBaseUrl = current.profiles[providerId]?.baseUrl || "";
    const typedKey = String(input.apiKey || "").trim();
    const baseChanged = input.baseUrl !== undefined && String(input.baseUrl || "").trim() !== savedBaseUrl;
    // A saved key is never sent to a changed origin. A newly typed key is
    // used only for this request and is not persisted by Muat/Perbarui.
    const apiKey = typedKey || (baseChanged ? "" : null);
    const result = await this.provider.listModels(settings, { apiKey });
    const previous = this.providerCatalogCache()[providerId];
    const previousModels = Array.isArray(previous?.models) ? previous.models : [];
    const newModels = previousModels.length ? result.models.filter((id) => !previousModels.includes(id)) : [];
    const missingModels = previousModels.filter((id) => !result.models.includes(id));
    const selectedModel = settings.model;
    const ready = result.entries
      .filter((entry) => ["ready", "available"].includes(entry.state))
      .map((entry) => entry.id);
    const selectedMissing = Boolean(
      selectedModel &&
        ["live", "live_account", "live_public", "binder", "installed_and_pull"].includes(result.source) &&
        !ready.includes(selectedModel),
    );
    const selectedDeprecated = Boolean(
      selectedModel &&
        (providerDef(providerId).deprecatedModels.includes(selectedModel) ||
          result.entries.some((entry) => entry.id === selectedModel && entry.state === "deprecated")),
    );
    const checkedAt = this.#now();
    const cache = {
      ...result,
      checkedAt,
      newModels,
      missingModels,
      selectedModel,
      selectedMissing,
      selectedDeprecated,
      baseUrl: settings.baseUrl || "",
      keySet: Boolean(typedKey || providerApiKey(this.#secrets, providerId, settings)),
    };
    await this.#update((data) => {
      data.settings.providerCatalogs ??= {};
      data.settings.providerCatalogs[providerId] = cache;
      this.#audit(data, "provider_catalog_refresh", {
        provider: providerId,
        source: result.source,
        status: result.status,
        count: result.models.length,
        newCount: newModels.length,
        missingCount: missingModels.length,
        deprecatedCount: result.deprecatedModels.length,
        selectedMissing,
        selectedDeprecated,
      });
    });
    const notes = [];
    if (newModels.length) notes.push(`${newModels.length} model baru`);
    if (missingModels.length) notes.push(`${missingModels.length} model hilang dari katalog sebelumnya`);
    if (result.deprecatedModels.length) notes.push(`${result.deprecatedModels.length} model deprecated`);
    if (selectedMissing) notes.push("model aktif tidak ada di katalog, tidak diganti");
    if (selectedDeprecated) notes.push("model aktif deprecated, tidak diganti");
    return {
      ...cache,
      label: notes.length ? `${result.label} ${notes.join(". ")}.` : result.label,
      providerStatus: this.providerStatus(),
    };
  }

  async refreshProviderCatalogs({ force = false, reason = "manual" } = {}) {
    if (this.#providerCatalogPromise) return this.#providerCatalogPromise;
    const run = async () => {
      const startedAt = this.#now();
      this.#providerCatalogCheck = {
        state: "checking",
        reason,
        startedAt,
        finishedAt: null,
        label: "Memeriksa sinkronisasi dan update model tiap provider…",
      };
      const ttlMs = 15 * 60 * 1000;
      const results = [];
      for (const providerId of [
        "binder",
        "openai",
        "anthropic",
        "gemini",
        "openrouter",
        "ollama",
        "opencode",
        "custom",
      ]) {
        const cache = this.providerCatalogCache()[providerId];
        if (!force && cache?.checkedAt && startedAt - Number(cache.checkedAt) < ttlMs) {
          results.push({ provider: providerId, status: cache.status, source: cache.source, cached: true });
          continue;
        }
        if (this.#providerCatalogStopped) break;
        try {
          const result = await this.listProviderModels({ provider: providerId });
          results.push({
            provider: providerId,
            status: result.status,
            source: result.source,
            count: result.models.length,
            newCount: result.newModels.length,
            missingCount: result.missingModels.length,
            deprecatedCount: result.deprecatedModels.length,
          });
        } catch (error) {
          results.push({
            provider: providerId,
            status: "unavailable",
            source: "fallback",
            errorCode: error?.message || "provider_unreachable",
          });
        }
      }
      const live = results.filter((row) =>
        ["live", "live_account", "live_public", "binder", "installed_and_pull"].includes(row.source),
      ).length;
      const fallback = results.length - live;
      const finishedAt = this.#now();
      this.#providerCatalogCheck = {
        state: "done",
        reason,
        startedAt,
        finishedAt,
        results,
        label: `Katalog model diperiksa. ${live} provider live atau lokal, ${fallback} memakai katalog bawaan atau belum terhubung. Model aktif tidak diganti otomatis.`,
      };
      return this.#providerCatalogCheck;
    };
    this.#providerCatalogPromise = run().finally(() => {
      this.#providerCatalogPromise = null;
    });
    return this.#providerCatalogPromise;
  }

  ensureProviderCatalogCheck(reason = "startup") {
    if (!this.#autoCheckProviderCatalogs || this.#providerCatalogStopped) return null;
    if (!this.#providerCatalogPromise) void this.refreshProviderCatalogs({ reason }).catch(() => {});
    return this.#providerCatalogCheck;
  }

  #migrateLegacyProviderKey() {
    const legacy = String(this.#secrets.providerApiKey || "").trim();
    if (!legacy) return;
    const provider = this.providerSettings().provider;
    this.#secrets.providerApiKeys ??= {};
    this.#secrets.providerKeySources ??= {};
    if (!this.#secrets.providerApiKeys[provider]) {
      this.#secrets.providerApiKeys[provider] = legacy;
      this.#secrets.providerKeySources[provider] ??= "manual";
    }
    delete this.#secrets.providerApiKey;
  }

  async localModelStatus() {
    this.#localStatusCache = await this.#localModels.status();
    return this.#localStatusCache;
  }

  async installLocalModel(runtimeId) {
    const status = await this.#localModels.install(runtimeId);
    this.#localStatusCache = await this.#localModels.status().catch(() => this.#localStatusCache);
    await this.#update((data) => {
      this.#audit(data, "local_model_install", { runtime: runtimeId, state: status?.state ?? null });
    });
    return {
      ok: status?.state !== "failed",
      status,
      localModels: this.#localStatusCache,
      providerStatus: this.providerStatus(),
    };
  }

  async startLocalModel(runtimeId) {
    if (!["ollama", "opencode"].includes(runtimeId)) throw new Error("local_runtime_unknown");
    const status = await this.#localModels.start(runtimeId);
    this.#localStatusCache = await this.#localModels.status().catch(() => this.#localStatusCache);
    await this.#update((data) => {
      this.#audit(data, "local_model_start", { runtime: runtimeId, state: status?.state ?? null });
    });
    return {
      ok: status?.state !== "failed",
      status,
      localModels: this.#localStatusCache,
      providerStatus: this.providerStatus(),
    };
  }

  async pullLocalModel(runtimeId, model) {
    const wanted = String(model || "").trim();
    if (!["ollama", "opencode"].includes(runtimeId) || !validProviderModel(runtimeId, wanted))
      throw new Error("provider_model_missing");
    const status = await this.#localModels.pull(runtimeId, wanted);
    this.#localStatusCache = await this.#localModels.status().catch(() => this.#localStatusCache);
    // Pulling a model never replaces the BINDER agent model. Only a manual
    // source adopts the pulled model as the active one.
    if (status?.state !== "failed" && this.providerSettings().source !== "binder") {
      const current = this.providerSettings();
      const profiles = { ...current.profiles, [runtimeId]: { ...current.profiles[runtimeId], model: wanted } };
      const next = normalizeProviderSettings({
        ...current,
        provider: runtimeId,
        model: wanted,
        baseUrl: profiles[runtimeId].baseUrl,
        profiles,
        source: current.source === "binder" ? "binder" : "manual",
      });
      await this.#update((data) => {
        data.settings.provider = next;
        this.#audit(data, "local_model_pull", { runtime: runtimeId, model: wanted, state: status?.state ?? null });
      });
    }
    return {
      ok: status?.state !== "failed",
      status,
      localModels: this.#localStatusCache,
      providerStatus: this.providerStatus(),
    };
  }

  /**
   * BINDER main syncs the selected CRM-enabled agent through the daemon
   * admin route. The key, when BINDER has an exportable one, lands only in
   * the sealed per-provider map. Manual keys for other providers stay.
   */
  async syncBinderProvider(input = {}) {
    const current = this.providerSettings();
    const rawState = ["synced", "unsupported", "key_missing", "oauth_only", "inactive"].includes(input.state)
      ? input.state
      : "unsupported";
    const brokerUrl = validBinderBrokerUrl(input.brokerUrl) ? String(input.brokerUrl).replace(/\/+$/, "") : "";
    const brokerToken = String(input.brokerToken || "").trim();
    const agentId = String(input.agentId || "").slice(0, 160);
    const binderModel = String(input.binderModel || input.model || "")
      .trim()
      .slice(0, 160);
    const brokerReady = Boolean(agentId && binderModel && brokerUrl && brokerToken && rawState !== "inactive");
    const state = brokerReady ? "synced" : rawState === "inactive" || !agentId ? "inactive" : "unsupported";
    const binder = {
      agentId,
      agentName: String(input.agentName || "").slice(0, 160),
      binderProvider: String(input.binderProvider || "").slice(0, 80),
      binderModel,
      state,
      label: brokerReady
        ? ""
        : state === "inactive"
          ? "Agen BINDER belum dipilih untuk CRM Studio."
          : "BINDER belum terhubung. Buka BINDER lalu pilih agen CRM Studio.",
      brokerUrl: brokerReady ? brokerUrl : "",
      syncedAt: this.#now(),
    };
    if (brokerReady) this.#secrets.binderBrokerToken = brokerToken;
    else delete this.#secrets.binderBrokerToken;
    // A BINDER-sourced API key from the old sync path must not become a
    // silent fallback. Manual keys stay untouched for standalone use.
    this.#secrets.providerApiKeys ??= {};
    this.#secrets.providerKeySources ??= {};
    for (const [provider, source] of Object.entries(this.#secrets.providerKeySources)) {
      if (source === "binder") {
        delete this.#secrets.providerApiKeys[provider];
        delete this.#secrets.providerKeySources[provider];
      }
    }
    const profiles = { ...current.profiles, binder: { model: binderModel, baseUrl: "" } };
    const next = normalizeProviderSettings({
      ...current,
      provider: "binder",
      model: binderModel,
      baseUrl: "",
      profiles,
      source: "binder",
      binder,
      usage: current.usage,
      lastTest: current.lastTest,
    });
    const previousBinder = current.binder;
    const binderIdentityChanged =
      previousBinder?.agentId !== binder.agentId ||
      previousBinder?.binderProvider !== binder.binderProvider ||
      previousBinder?.binderModel !== binder.binderModel ||
      previousBinder?.state !== binder.state ||
      previousBinder?.brokerUrl !== binder.brokerUrl;
    await this.#update((data) => {
      data.settings.provider = next;
      if (binderIdentityChanged) {
        data.settings.providerCatalogs ??= {};
        delete data.settings.providerCatalogs.binder;
      }
      this.#audit(data, "provider_binder_sync", {
        agentId,
        binderProvider: binder.binderProvider,
        provider: "binder",
        model: binderModel,
        state,
      });
    });
    if (brokerReady && binderIdentityChanged && !this.#providerCatalogStopped) {
      // The startup check may have run before BINDER synced. Refresh only the
      // BINDER catalogue now, without blocking the sync response or changing
      // the selected model.
      void this.listProviderModels({ provider: "binder" }).catch(() => {});
    }
    return { ok: brokerReady, state, providerStatus: this.providerStatus() };
  }

  async providerGenerate(purpose, system, prompt, maxOutputTokens = null) {
    const result = await this.provider.generate(this.providerSettings(), { purpose, system, prompt, maxOutputTokens });
    await this.#update((data) => {
      data.settings.provider = { ...normalizeProviderSettings(data.settings.provider), usage: result.usage };
      this.#audit(data, "provider_call", {
        purpose,
        provider: result.provider,
        model: result.model,
        inputTokens: result.inputTokens,
        outputTokens: result.outputTokens,
        costUsd: result.costUsd,
      });
    });
    return result;
  }

  async testProvider() {
    const result = await this.provider.test(this.providerSettings());
    await this.#update((data) => {
      data.settings.provider = {
        ...normalizeProviderSettings(data.settings.provider),
        usage: result.usage,
        lastTest: { ok: true, at: this.#now(), provider: result.provider, model: result.model, label: result.label },
      };
      this.#audit(data, "provider_test", { provider: result.provider, model: result.model, ok: true });
    });
    return { ok: true, label: result.label, providerStatus: this.providerStatus() };
  }

  async aiSegmentLeads(goal = "") {
    const leads = this.data.leads
      .filter((lead) => !lead.deletedAt && lead.stage !== "blokir" && lead.stage !== "tidak_valid")
      .slice(0, 200);
    if (!leads.length) throw new Error("lead_not_found");
    const summary = leads.map((lead) => ({
      id: lead.id,
      name: lead.name,
      city: lead.city,
      category: lead.category,
      stage: lead.stage,
      score: lead.score,
      hasPhone: Boolean(lead.phone),
      hasEmail: Boolean(lead.email),
      hasWebsite: Boolean(lead.website),
    }));
    const result = await this.providerGenerate(
      "segmentation",
      'Kamu memilih segmen lead CRM. Jawab hanya JSON valid tanpa markdown: {"name":"...","leadIds":["..."]}. Pilih lead yang paling relevan, maksimum 100. Jangan mengarang id.',
      `Tujuan: ${String(goal || "Segmen lead paling siap dihubungi")}
Lead: ${JSON.stringify(summary)}`,
    );
    let parsed;
    try {
      parsed = JSON.parse(result.text.replaceAll("```json", "").replaceAll("```", "").trim());
    } catch {
      throw new Error("provider_empty_response");
    }
    const allowed = new Set(leads.map((lead) => lead.id));
    const leadIds = [
      ...new Set(Array.isArray(parsed.leadIds) ? parsed.leadIds.filter((id) => allowed.has(id)) : []),
    ].slice(0, 100);
    if (!leadIds.length) throw new Error("provider_empty_response");
    const segment = await this.segmentLeads({ name: String(parsed.name || "Segmen AI").slice(0, 120), leadIds });
    return { segment, provider: result.provider, model: result.model, costUsd: result.costUsd };
  }

  #randomIntervalMs(settings = this.queueSettings()) {
    const span = settings.intervalMaxSeconds - settings.intervalMinSeconds;
    return Math.round((settings.intervalMinSeconds + this.#random() * span) * 1000);
  }

  async #markSentForInterval() {
    const nextSendAt = this.#now() + this.#randomIntervalMs();
    await this.#update((data) => {
      data.nextSendAt = nextSendAt;
    });
    return nextSendAt;
  }

  async #update(mutator) {
    return this.#store.update((data) => {
      this.#ensureWorkflowData(data);
      const result = mutator(data);
      this.#refreshDerived(data);
      return result;
    });
  }

  #ensureWorkflowData(data) {
    ensureLegacyProject(data, this.#now());
    data.workflows ??= [];
    data.workflowRuns ??= [];
    data.enrollments ??= [];
    data.payments ??= [];
    data.tasks ??= [];
    data.replyEvents ??= [];
    data.optouts ??= [];
  }

  #suppressedKeys(data = this.data) {
    const keys = new Set();
    for (const entry of data.optouts ?? []) {
      if (entry.phone) keys.add(`phone:${entry.phone}`);
      for (const key of entry.keys ?? []) keys.add(key);
    }
    return keys;
  }

  #isSuppressed(lead, data = this.data) {
    if (!lead) return false;
    const suppressed = this.#suppressedKeys(data);
    return leadContactKeys(lead).some((key) => suppressed.has(key));
  }

  #signalsFor(data, lead) {
    const signals = [];
    for (const event of data.replyEvents ?? []) {
      if (event.leadId !== lead.id) continue;
      signals.push({ kind: event.class === "tidak_jelas" ? "balasan" : event.class, at: event.at });
    }
    if (!signals.length) {
      for (const thread of data.threads ?? []) {
        if (thread.leadId !== lead.id) continue;
        for (const message of thread.messages ?? []) {
          if (message.direction === "in")
            signals.push({
              kind: classifyReply(message.text).class === "tidak_jelas" ? "balasan" : classifyReply(message.text).class,
              at: message.at,
            });
        }
      }
    }
    const repliedAfter = Math.max(0, ...signals.map((signal) => signal.at));
    for (const item of data.outbox ?? []) {
      if (item.leadId === lead.id && item.state === "sent" && (item.sentAt ?? 0) > repliedAfter)
        signals.push({ kind: "terkirim_tanpa_balasan", at: item.sentAt });
    }
    if (lead.closingAt) signals.push({ kind: "closing", at: lead.closingAt });
    return signals;
  }

  #scoreDetail(lead, options = {}, data = this.data) {
    const scoring = data.settings?.scoring ?? {};
    return scoreLeadExplain(lead, {
      targetCategory: options.targetCategory ?? scoring.targetCategory ?? "",
      targetCity: options.targetCity ?? scoring.targetCity ?? "",
      signals: this.#signalsFor(data, lead),
      now: this.#now(),
    });
  }

  /** Recompute scores and dynamic segment membership after every change. */
  #refreshDerived(data) {
    this.#ensureWorkflowData(data);
    let changed = 0;
    for (const lead of data.leads) {
      if (lead.deletedAt) continue;
      const detail = this.#scoreDetail(lead, {}, data);
      if (lead.score !== detail.score) changed += 1;
      lead.score = detail.score;
      lead.scoreDetail = detail;
    }
    const suppressed = this.#suppressedKeys(data);
    for (const segment of data.segments) {
      if (!segment.dynamic) continue;
      const leadIds = data.leads
        .filter((lead) => segmentRuleMatches(lead, segment.rule, { suppressedKeys: suppressed }))
        .map((lead) => lead.id);
      if (JSON.stringify(leadIds) !== JSON.stringify(segment.leadIds)) changed += 1;
      segment.leadIds = leadIds;
      segment.updatedAt = this.#now();
    }
    return changed;
  }

  /** One live relation count for every menu. Stored ID arrays can retain
   * soft-deleted leads for restore, but no surface may count them. */
  #liveLeadIds(ids = [], data = this.data) {
    const live = new Set((data.leads ?? []).filter((lead) => !lead.deletedAt).map((lead) => lead.id));
    return [...new Set((Array.isArray(ids) ? ids : []).map(String))].filter((id) => live.has(id));
  }

  #segmentLeadIds(segment, data = this.data) {
    if (!segment) return [];
    if (!segment.dynamic) return this.#liveLeadIds(segment.leadIds, data);
    const suppressed = this.#suppressedKeys(data);
    return (data.leads ?? [])
      .filter((lead) => segmentRuleMatches(lead, segment.rule, { suppressedKeys: suppressed }))
      .map((lead) => lead.id);
  }

  #candidateSaved(candidate, data = this.data) {
    if (!candidate?.saved) return false;
    const phone = normalizePhone(candidate.phone);
    const email = String(candidate.email ?? "")
      .trim()
      .toLowerCase();
    const externalId = candidate.externalId ?? candidate.provenance?.externalId ?? null;
    if (!phone && !email && !externalId) return true;
    return (data.leads ?? []).some(
      (lead) =>
        !lead.deletedAt &&
        ((phone && lead.phone === phone) ||
          (email && String(lead.email ?? "").toLowerCase() === email) ||
          (externalId && (lead.externalId === externalId || lead.provenance?.externalId === externalId))),
    );
  }

  #jobView(job) {
    if (!job) return job;
    return {
      ...job,
      candidates: (job.candidates ?? []).map((candidate) => ({
        ...candidate,
        saved: this.#candidateSaved(candidate),
      })),
    };
  }

  #pendingDrafts(data = this.data) {
    const liveLeadIds = new Set((data.leads ?? []).filter((lead) => !lead.deletedAt).map((lead) => lead.id));
    const liveCampaignIds = new Set(
      (data.campaigns ?? []).filter((campaign) => !campaign.deletedAt).map((campaign) => campaign.id),
    );
    return (data.drafts ?? []).filter(
      (draft) =>
        draft.state === "pending_approval" &&
        liveLeadIds.has(draft.leadId) &&
        (!draft.campaignId || liveCampaignIds.has(draft.campaignId)),
    );
  }

  #createTask(
    data,
    {
      leadId,
      title,
      dueHours = 24,
      dueAt = null,
      source = "manual",
      enrollmentId = null,
      stepIndex = null,
      dedupeKey = null,
    },
  ) {
    const existing = data.tasks.find(
      (task) =>
        task.state === "pending" &&
        task.leadId === leadId &&
        (dedupeKey ? task.dedupeKey === dedupeKey : task.title === title && task.enrollmentId === enrollmentId),
    );
    if (existing) return existing;
    const task = {
      id: randomUUID(),
      leadId,
      title: String(title).slice(0, 200),
      state: "pending",
      source,
      enrollmentId,
      stepIndex,
      dedupeKey,
      dueAt: dueAt ?? this.#now() + dueHours * 3600_000,
      createdAt: this.#now(),
      completedAt: null,
    };
    data.tasks.push(task);
    return task;
  }

  /** Pengaturan follow-up berlaku: umum ditimpa override plan aktif. */
  #followupConfig(data = this.data) {
    const project = this.#activeProject(data);
    const override = project?.approved ? (project.activePlan?.followup ?? {}) : {};
    try {
      return resolveFollowup(data.settings?.followup ?? {}, override);
    } catch {
      return resolveFollowup({}, {});
    }
  }

  followupConfig() {
    return this.#followupConfig();
  }

  #leadDisplayName(lead) {
    return !lead || isGenericContactName(lead.name) ? "" : lead.name;
  }

  /** Sapa ulang yang diam, dievaluasi berkala dari worker tick. Hasilnya
   * hanya tugas atau draf menunggu persetujuan, tidak pernah terkirim
   * sendiri. Berhenti saat balas, opt-out, closing, atau sudah bayar. */
  #evaluateSilence(data) {
    const cfg = this.#followupConfig(data);
    if (!cfg.silenceEnabled || cfg.silenceMax === 0 || !cfg.silenceDays.length) return 0;
    const project = this.#activeProject(data);
    const card =
      project?.approved && project.activePlan
        ? (project.activePlan.scenarios ?? []).find((item) => item.active !== false && item.trigger === "silent")
        : null;
    if (project?.approved && project.activePlan && !card) return 0;
    const now = this.#now();
    let made = 0;
    for (const lead of data.leads ?? []) {
      if (lead.deletedAt || lead.paidAt || lead.closingAt || lead.needsTakeover) continue;
      if (["blokir", "tidak_valid"].includes(lead.stage) || this.#isSuppressed(lead, data)) continue;
      const lastReplyAt = Number(lead.lastReplyAt ?? 0);
      const lastSentAt = Number(lead.lastSentAt ?? 0);
      let anchorAt = 0;
      if (lastSentAt > lastReplyAt) anchorAt = lastSentAt;
      else if (!lastSentAt && !lastReplyAt && ["cold", "tunda"].includes(lead.stage))
        anchorAt = Number(lead.createdAt ?? 0);
      if (!anchorAt || now - anchorAt > 60 * 86_400_000) continue;
      const state = lead.silenceFollowup?.anchorAt === anchorAt ? lead.silenceFollowup : { anchorAt, doneDays: [] };
      lead.silenceFollowup = state;
      const elapsedDays = (now - anchorAt) / 86_400_000;
      const eligible = cfg.silenceDays
        .slice(0, cfg.silenceMax)
        .filter((day) => elapsedDays >= day && !state.doneDays.includes(day));
      if (!eligible.length) continue;
      const day = eligible[eligible.length - 1];
      const attempt = cfg.silenceDays.indexOf(day) + 1;
      const wantsDraft = card ? ["draft", "campaign"].includes(card.action) : false;
      if (wantsDraft) {
        if (data.drafts.some((draft) => draft.leadId === lead.id && draft.state === "pending_approval")) continue;
        if (!leadHasContact(lead)) continue;
        const fallback = [
          "Halo {name}, saya menyapa lagi. Boleh saya bantu jawab kebutuhan Anda?",
          "Halo {name}, masih boleh saya bantu? Balas singkat saja juga boleh.",
          "Halo {name}, ini sapa terakhir dari saya. Bila berkenan, balas ya, bila tidak, tidak apa apa.",
        ][Math.min(attempt, 3) - 1];
        const patternText = renderChatPattern(cfg, lead.stage, lead);
        const text =
          card.message && card.message.includes("{name}")
            ? this.#render(card.message, lead)
            : patternText || this.#render(fallback, lead);
        const guard = this.#guardText(text, lead);
        data.drafts.push({
          id: randomUUID(),
          campaignId: null,
          leadId: lead.id,
          channel: "whatsapp",
          text,
          lint: guard.lint,
          risk: guard.risk,
          heldReason: !guard.lint.ok || guard.risk.risky ? "guard" : null,
          state: "pending_approval",
          origin: "silence_followup",
          scenarioId: card.id,
          projectId: project.id,
          silenceDay: day,
          createdAt: now,
        });
      } else {
        this.#createTask(data, {
          leadId: lead.id,
          title: `Sapa ulang yang diam, hari ke-${day}`,
          dueHours: 24,
          source: "silence_followup",
          dedupeKey: `silence:${lead.id}:${anchorAt}:${day}`,
        });
      }
      state.doneDays = [...new Set([...state.doneDays, ...eligible])].sort((a, b) => a - b);
      state.lastAt = now;
      this.#audit(data, "silence_followup_created", { leadId: lead.id, day, attempt, draft: wantsDraft });
      made += 1;
      if (made >= 50) break;
    }
    return made;
  }

  #evaluateProjectScenarios(data, trigger, lead, project) {
    if (lead.stage === "blokir" || this.#isSuppressed(lead, data)) return [];
    const triggerMap = {
      lead_created: "new",
      reply_minat: "interested",
      score_gte: "score",
      segment_enter: "silent",
    };
    const cardTrigger = triggerMap[trigger];
    if (!cardTrigger) return [];
    const score = this.#scoreDetail(lead, {}, data).score;
    const audienceMatches = (audience) => {
      const value = String(audience ?? "").toLowerCase();
      if (value.includes("serius")) return score >= 7;
      if (value.includes("mungkin")) return score >= 4 && score <= 6;
      if (value.includes("dingin")) return score < 4;
      return true;
    };
    const lastActivity = Math.max(
      Number(lead.createdAt ?? 0),
      Number(lead.updatedAt ?? 0),
      Number(lead.lastReplyAt ?? 0),
      Number(lead.lastSentAt ?? 0),
    );
    for (const card of project.activePlan.scenarios ?? []) {
      if (card.active === false || card.trigger !== cardTrigger) continue;
      // A free extra condition cannot be checked honestly by the system.
      // The card is skipped and the next priority gets its turn.
      if (String(card.extraCondition ?? "").trim()) continue;
      if (cardTrigger === "score" && score < migrateScoreValue(card.score ?? 7, 7)) continue;
      if (cardTrigger === "silent") {
        if (!["cold", "tunda"].includes(lead.stage)) continue;
        if (this.#now() - lastActivity < Number(card.days ?? 3) * 86_400_000) continue;
      }
      if (!audienceMatches(card.audience)) continue;
      const runKey = `project:${project.id}:r${project.revisionNumber ?? 0}:${card.id}:${trigger}:${lead.id}`;
      if (data.workflowRuns.some((run) => run.key === runKey)) return [];
      let result = null;
      if (card.action === "draft") {
        if (lead.stage === "tidak_valid" || !leadHasContact(lead)) continue;
        if (data.drafts.some((draft) => draft.leadId === lead.id && draft.state === "pending_approval")) continue;
        const offer = project.activePlan.summary?.offer ?? "";
        const fallback = offer
          ? `Halo {name}, ${offer} Boleh saya kirim detailnya?`
          : "Halo {name}, terima kasih sudah membalas. Boleh saya kirim detail langkah berikutnya?";
        const scenarioText = this.#render(card.message || fallback, lead);
        const scenarioGuard = this.#guardText(scenarioText, lead);
        data.drafts.push({
          id: randomUUID(),
          campaignId: null,
          leadId: lead.id,
          channel: "whatsapp",
          text: scenarioText,
          lint: scenarioGuard.lint,
          risk: scenarioGuard.risk,
          heldReason: !scenarioGuard.lint.ok || scenarioGuard.risk.risky ? "guard" : null,
          state: "pending_approval",
          workflowId: null,
          scenarioId: card.id,
          projectId: project.id,
          createdAt: this.#now(),
        });
        result = "draft_created";
      } else if (card.action === "campaign") {
        if (lead.stage === "tidak_valid" || !leadHasContact(lead)) continue;
        const wanted = String(card.campaign ?? "")
          .trim()
          .toLowerCase();
        const campaign = data.campaigns.find(
          (item) =>
            !item.deletedAt &&
            (item.id === card.campaign ||
              String(item.name ?? "")
                .trim()
                .toLowerCase() === wanted),
        );
        if (!campaign) continue;
        if (
          campaign.leadIds.includes(lead.id) ||
          data.enrollments.some((item) => item.campaignId === campaign.id && item.leadId === lead.id)
        )
          continue;
        campaign.leadIds.push(lead.id);
        campaign.projectId ??= project.id;
        this.#enrollCampaign(data, campaign, [lead.id]);
        result = "enrolled";
      } else {
        const title =
          card.action === "custom"
            ? card.customAction || card.label
            : `${card.label}${card.message ? `: ${card.message}` : ""}`;
        this.#createTask(data, { leadId: lead.id, title, source: "project_scenario" });
        result = "task_created";
      }
      data.workflowRuns.push({
        key: runKey,
        workflowId: null,
        scenarioId: card.id,
        projectId: project.id,
        leadId: lead.id,
        trigger,
        result,
        at: this.#now(),
      });
      this.#audit(data, "project_scenario_fired", {
        projectId: project.id,
        scenarioId: card.id,
        trigger,
        result,
      });
      return [{ workflowId: null, scenarioId: card.id, projectId: project.id, result }];
    }
    return [];
  }

  #evaluateWorkflows(data, trigger, lead) {
    if (!lead || lead.deletedAt) return [];
    const project = this.#activeProject(data);
    if (project?.approved && project.activePlan) return this.#evaluateProjectScenarios(data, trigger, lead, project);
    const fired = [];
    for (const workflow of data.workflows ?? []) {
      if (!workflow.active || workflow.trigger !== trigger) continue;
      if (trigger === "score_gte" && migrateScoreValue(lead.score ?? 1) < migrateScoreValue(workflow.threshold ?? 7, 7))
        continue;
      // Mass-send enrollment stays locked until the plan is approved.
      // The run is not recorded, so it can still fire after approval.
      if (workflow.action === "enroll_campaign") continue;
      if (trigger === "segment_enter") {
        const segment = data.segments.find((item) => item.id === workflow.segmentId);
        if (!segment || !segmentRuleMatches(lead, segment.rule, { suppressedKeys: this.#suppressedKeys(data) }))
          continue;
      }
      const runKey = `${workflow.id}:${trigger}:${lead.id}`;
      if (data.workflowRuns.some((run) => run.key === runKey)) continue;
      let result = "task_created";
      if (workflow.action === "enroll_campaign" && workflow.approved && workflow.campaignId) {
        const campaign = data.campaigns.find((item) => item.id === workflow.campaignId && !item.deletedAt);
        if (campaign && !campaign.leadIds.includes(lead.id)) campaign.leadIds.push(lead.id);
        if (campaign) {
          this.#enrollCampaign(data, campaign, [lead.id]);
          result = "enrolled";
        }
      } else if (workflow.action === "draft_followup") {
        if (
          !data.drafts.some(
            (draft) =>
              draft.leadId === lead.id && draft.state === "pending_approval" && draft.workflowId === workflow.id,
          )
        ) {
          const workflowText = this.#render(workflow.template || "", lead);
          const workflowGuard = this.#guardText(workflowText, lead);
          data.drafts.push({
            id: randomUUID(),
            campaignId: null,
            leadId: lead.id,
            channel: "whatsapp",
            text: workflowText,
            lint: workflowGuard.lint,
            risk: workflowGuard.risk,
            heldReason: !workflowGuard.lint.ok || workflowGuard.risk.risky ? "guard" : null,
            state: "pending_approval",
            workflowId: workflow.id,
            createdAt: this.#now(),
          });
        }
        result = "draft_created";
      } else if (workflow.action === "add_to_segment" && workflow.segmentId) {
        const segment = data.segments.find((item) => item.id === workflow.segmentId && !item.deletedAt);
        if (segment && !segment.dynamic && !segment.leadIds.includes(lead.id)) segment.leadIds.push(lead.id);
        result = "segment_added";
      } else {
        this.#createTask(data, {
          leadId: lead.id,
          title: workflow.taskTitle || `Tindak lanjut workflow ${workflow.name}`,
          source: "workflow",
        });
      }
      data.workflowRuns.push({
        key: runKey,
        workflowId: workflow.id,
        leadId: lead.id,
        trigger,
        result,
        at: this.#now(),
      });
      this.#audit(data, "workflow_fired", { workflowId: workflow.id, trigger, result });
      fired.push({ workflowId: workflow.id, result });
    }
    return fired;
  }

  #audit(data, event, detail = {}) {
    data.audit.push({ at: this.#now(), event, ...detail });
    if (data.audit.length > 1000) data.audit.splice(0, data.audit.length - 1000);
  }

  /** Masked account identity for Target and Akun Terhubung. Never returns
   * a full phone number or full email address. */
  #maskedAccountLabel(channel, account) {
    if (channel === "whatsapp") {
      const wa = this.#wahaStatuses[account.id] ?? this.#wahaStatus;
      return [wa?.accountName, wa?.accountMasked].filter(Boolean).join(" · ") || "WhatsApp terhubung";
    }
    if (channel === "google" && account.email) return maskEmail(account.email);
    if (account.profile?.username) return `@${account.profile.username}`;
    if (account.profile?.name) return account.profile.name;
    if (account.profile?.email) return maskEmail(account.profile.email);
    if (channel === "telegram") return "Bot Telegram terhubung";
    return account.label?.replace(/\s+terhubung.*$/i, "") || account.name || "Akun terhubung";
  }

  /** Connected accounts from real channel state, plain labels only. */
  accounts() {
    const out = [];
    for (const def of CHANNEL_DEFS) {
      const rows = this.#channelAccountRows(def.id);
      rows.forEach((row, index) => {
        out.push({
          id: row.id,
          channel: def.id,
          name: rows.length > 1 ? `${def.name} ${index + 1}` : def.name,
          ...this.#channelAccountStatus(def, row),
        });
      });
    }
    return out;
  }

  /** Left panel identity arrays: account, project, database, source. */
  identity() {
    const sources = [
      ...new Set(
        this.data.leads
          .filter((l) => !l.deletedAt)
          .map((l) => l.source)
          .filter(Boolean),
      ),
    ];
    return {
      accounts: this.accounts(),
      projects: this.data.campaigns.filter((c) => !c.deletedAt).map((c) => ({ id: c.id, name: c.name })),
      databases: this.data.segments
        .filter((seg) => !seg.deletedAt)
        .map((seg) => ({
          id: seg.id,
          name: seg.name,
          leadCount: this.#segmentLeadIds(seg).length,
        })),
      sources,
    };
  }

  async refreshWahaStatus() {
    if (this.#waha) {
      // A linked session must survive app restart without pressing link
      // again: start the bundled gateway, then read the real session.
      if (this.#waha.bundled && this.#waha.ensureStarted) await this.#waha.ensureStarted().catch(() => null);
      this.#wahaStatus = await this.#waha.status().catch(() => null);
      this.#wahaStatuses = {};
      for (const account of this.#channelAccountRows("whatsapp")) {
        let status = await this.#waha.status(account.session).catch(() => null);
        const repair = this.data.whatsappRepairs?.[account.id];
        const cache = this.data.accountDirectory?.[account.id];
        const wasLinked =
          !this.data.whatsappUnlinked?.[account.id] &&
          Boolean(cache?.counts?.groups || cache?.counts?.contacts || repair?.oldSession === account.session);
        if (
          status &&
          !status.connected &&
          ["stopped", "failed"].includes(status.state) &&
          wasLinked &&
          this.#waha.ensureSessionStarted
        )
          status = await this.#waha.ensureSessionStarted(account.session).catch(() => status);
        this.#wahaStatuses[account.id] = status;
      }
      this.#wahaStatus = this.#wahaStatuses["whatsapp-1"] ?? this.#wahaStatus;
      // Automatic thorough name check: a connected WhatsApp account whose
      // directory is stale (or never synced) resyncs in the background,
      // merging saved contact names into candidates and generic leads.
      for (const account of this.#channelAccountRows("whatsapp")) {
        if (!this.#wahaStatuses[account.id]?.connected) continue;
        const cache = this.data.accountDirectory?.[account.id];
        const syncedAt = cache?.syncedAt ?? 0;
        const lastTry = this.#autoSyncAt.get(account.id) ?? 0;
        // Connected but zero named contacts means history sync landed
        // after the last directory sync: retry soon, bounded by throttle.
        const namedZero =
          (cache?.contacts ?? []).length > 0 &&
          !(cache?.contacts ?? []).some((c) => c.nameSource && c.nameSource !== "generic");
        const due = namedZero
          ? this.#now() - lastTry > 5 * 60_000
          : this.#now() - syncedAt > 6 * 3600_000 && this.#now() - lastTry > 3600_000;
        if (due) {
          this.#autoSyncAt.set(account.id, this.#now());
          this.syncConnectedAccount("whatsapp", account.id, { state: "owner" }).catch(() => null);
        }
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
    const missing = CHANNEL_DEFS.some((def) => !Array.isArray(this.data.channelAccounts?.[def.id]));
    if (missing) {
      await this.#update((data) => {
        data.channelAccounts ??= {};
        for (const def of CHANNEL_DEFS)
          if (!Array.isArray(data.channelAccounts[def.id]) || !data.channelAccounts[def.id].length)
            data.channelAccounts[def.id] = [
              { id: `${def.id}-1`, session: def.id === "whatsapp" ? "crm-studio" : null, createdAt: this.#now() },
            ];
      });
    }
  }

  /** Account cards for every channel tab, limit enforced by entitlement. */
  async channelAccountsView(entitlement, { refresh = true } = {}) {
    await this.#ensureChannelAccounts();
    if (refresh) await this.refreshWahaStatus().catch(() => null);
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
          repair: def.id === "whatsapp" ? this.whatsappRepairView(row.id) : null,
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
      const repair = this.data.whatsappRepairs?.[row.id];
      if (repair?.state === "waiting_qr")
        return wa?.connected
          ? {
              state: "connected",
              connected: true,
              label: "Sesi lama terhubung · sesi baru menunggu scan QR",
              nextStep: "Buka Tautkan WhatsApp di bawah, lalu scan QR.",
            }
          : {
              state: "waiting_qr",
              connected: false,
              label: "Sesi baru menunggu scan QR",
              nextStep: "Buka Tautkan WhatsApp di bawah, lalu scan QR.",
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
    if (def.id === "google") return this.google.status(row.id);
    if (["instagram", "facebook", "threads", "linkedin", "tiktok"].includes(def.id))
      return this.social.status(def.id, row.id);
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
    if (channel === "google") this.google.forget(accountId);
    if (["instagram", "facebook", "threads", "linkedin", "tiktok"].includes(channel))
      this.social.forget(channel, accountId);
    await this.#update((data) => {
      data.channelAccounts[channel] = rows.filter((r) => r.id !== accountId);
      this.#audit(data, "channel_account_removed", { channel, accountId });
    });
    return { removed: accountId };
  }

  channelAccount(channel, accountId) {
    return this.#channelAccountRows(channel).find((r) => r.id === accountId) ?? null;
  }

  // ---- Connected accounts directory -------------------------------------
  /** Fresh account list for the Database left panel. WAHA status is
   * refreshed by the daemon before this is read; counts come from the
   * last sync cache with its timestamp. */
  async connectedAccounts(entitlement) {
    await this.refreshWahaStatus().catch(() => null);
    const view = await this.channelAccountsView(entitlement, { refresh: false });
    const accounts = [];
    for (const def of CHANNEL_DEFS) {
      const channel = view.channels[def.id];
      for (const account of channel.accounts) {
        const cache = this.data.accountDirectory?.[account.id] ?? null;
        const accountLabel = account.connected ? this.#maskedAccountLabel(def.id, account) : account.label;
        accounts.push({
          id: account.id,
          channel: def.id,
          channelName: def.name,
          accountLabel,
          state: account.state,
          connected: Boolean(account.connected),
          statusLabel: account.connected
            ? "Terhubung"
            : account.state === "waiting_qr" || account.state === "waiting_review" || account.state === "session_ready"
              ? "Perlu ditautkan"
              : "Belum terhubung",
          label: account.label,
          nextStep: account.nextStep ?? null,
          limit: channel.limit,
          overLimit: Boolean(account.overLimit),
          capability: accountCapability(def.id),
          syncedAt: cache?.syncedAt ?? null,
          counts: {
            contacts: (cache?.contacts ?? []).length,
            groups: (cache?.groups ?? []).length,
            channels: (cache?.channels ?? []).length,
            outsideContacts: (cache?.contacts ?? []).filter((c) => c.source !== "whatsapp_group_participant").length,
          },
          errors: cache?.errors ?? {},
          verdict: cache?.verdict ?? null,
          repair: def.id === "whatsapp" ? this.whatsappRepairView(account.id) : null,
        });
      }
    }
    return { limit: view.limit, tier: view.tier, state: view.state, accounts };
  }

  #directoryAccount(channel, accountId, entitlement) {
    const def = CHANNEL_DEFS.find((d) => d.id === channel);
    if (!def) throw Object.assign(new Error("unknown_channel"), { plainMessage: "Channel tidak dikenal." });
    const rows = this.#channelAccountRows(channel);
    const index = rows.findIndex((r) => r.id === accountId);
    if (index < 0)
      throw Object.assign(new Error("channel_account_not_found"), {
        plainMessage: "Akun ini tidak ada pada channel tersebut. Muat ulang halaman Database.",
      });
    if (index >= channelAccountLimit(entitlement))
      throw Object.assign(new Error("channel_account_limit"), {
        plainMessage: "Akun ini melebihi batas paket saat ini. Naikkan paket untuk mengaktifkannya lagi.",
      });
    return { def, row: rows[index] };
  }

  async #telegramDirectory(row) {
    const token =
      this.#secrets[`telegramBotToken:${row.id}`] ?? (row.id === "telegram-1" ? this.#secrets.telegramBotToken : null);
    if (!token)
      throw Object.assign(new Error("telegram_not_connected"), {
        plainMessage: "Telegram belum ditautkan. Tempel token bot di Setting Channel dulu.",
      });
    const response = await this.#fetch(`https://api.telegram.org/bot${token}/getUpdates`, {
      signal: AbortSignal.timeout(20_000),
    });
    if (!response.ok)
      throw Object.assign(new Error("telegram_api_failed"), {
        plainMessage: `Telegram menjawab ${response.status}. Periksa token bot lalu sinkronkan lagi.`,
      });
    const body = await response.json();
    const contacts = new Map();
    const groups = new Map();
    const channels = new Map();
    for (const update of body.result ?? []) {
      const message = update.message ?? update.channel_post ?? update.edited_message ?? {};
      const from = message.from;
      if (from?.id && !from.is_bot)
        contacts.set(String(from.id), {
          id: String(from.id),
          savedName: "",
          profileName: [from.first_name, from.last_name].filter(Boolean).join(" "),
          name: [from.first_name, from.last_name].filter(Boolean).join(" "),
          phone: "",
          email: "",
          username: from.username ?? "",
          handle: from.username ? `@${from.username}` : "",
          source: "telegram_bot_contact",
        });
      const chat = message.chat;
      if (!chat?.id) continue;
      const entry = {
        id: String(chat.id),
        name: chat.title ?? chat.username ?? "",
        memberCount: null,
        description: chat.type === "channel" ? "Channel Telegram bot admin" : "Grup Telegram bot anggota",
        source: chat.type === "channel" ? "telegram_channel" : "telegram_group",
      };
      if (chat.type === "channel") channels.set(entry.id, entry);
      else if (["group", "supergroup"].includes(chat.type)) groups.set(entry.id, entry);
    }
    return {
      contacts: [...contacts.values()],
      groups: [...groups.values()],
      channels: [...channels.values()],
      errors: {},
    };
  }

  /** Merge synced contact names into unsaved candidates and generic
   * leads of the same account. Saved name, then profile, then username.
   * User-edited and other real lead names are never overwritten. */
  #applyDirectoryNames(data, channel, accountId, contacts) {
    const index = buildContactNameIndex(contacts, channel);
    // Unnamed candidates and leads read exactly "Anonymous" until a sync
    // or phone import gives a real name. User edits are never generic.
    const relabel = (target) => {
      if (isGenericContactName(target.name) && target.name !== ANONYMOUS_NAME) {
        target.name = ANONYMOUS_NAME;
        target.nameSource = "generic";
      }
    };
    const channelOf = (target, job = null) => {
      const source = String(job?.sourceChannel ?? target.provenance?.source ?? target.source ?? "");
      return ACCOUNT_CHANNEL_OF_SOURCE[source] ?? source.replace(/^scrape_/, "").replace(/_contacts$/, "");
    };
    const accountOf = (target, job = null) => String(target.provenance?.accountId ?? job?.accountId ?? "");
    let candidates = 0;
    let leads = 0;
    for (const job of data.jobs ?? []) {
      for (const candidate of job.candidates ?? []) {
        if (candidate.saved) continue;
        if (channelOf(candidate, job) !== channel) continue;
        const acct = accountOf(candidate, job);
        if (acct && accountId && acct !== accountId) continue;
        const hit = lookupContactName(index, candidate, channel);
        if (hit && applyResolvedContactName(candidate, hit)) candidates += 1;
        else relabel(candidate);
      }
    }
    for (const candidate of data.discoveryCandidates ?? []) {
      if (candidate.state === "imported") continue;
      if (channelOf(candidate) !== channel) continue;
      const acct = accountOf(candidate);
      if (acct && accountId && acct !== accountId) continue;
      const hit = lookupContactName(index, candidate, channel);
      if (hit && applyResolvedContactName(candidate, hit)) candidates += 1;
      else relabel(candidate);
    }
    for (const lead of data.leads ?? []) {
      if (lead.deletedAt) continue;
      if (channelOf(lead) !== channel) continue;
      const acct = accountOf(lead);
      if (acct && accountId && acct !== accountId) continue;
      const hit = lookupContactName(index, lead, channel);
      if (hit && applyResolvedContactName(lead, hit, { genericOnly: true })) leads += 1;
      else relabel(lead);
    }
    return { candidates, leads };
  }

  /** Refresh names from every synced directory cache, or one account. */
  async refreshNamesFromDirectory(channel = null, accountId = null) {
    const totals = { candidates: 0, leads: 0 };
    const caches = Object.entries(this.data.accountDirectory ?? {}).filter(
      ([id, cache]) => (!channel || cache.channel === channel) && (!accountId || id === accountId),
    );
    if (!caches.length) return totals;
    await this.#update((data) => {
      for (const [id, cache] of caches) {
        const contacts = (cache.contacts ?? []).map((c) => enrichDirectoryContact(c, cache.channel));
        if (data.accountDirectory?.[id]) data.accountDirectory[id].contacts = contacts;
        const got = this.#applyDirectoryNames(data, cache.channel, id, contacts);
        totals.candidates += got.candidates;
        totals.leads += got.leads;
      }
      if (totals.candidates || totals.leads)
        this.#audit(data, "contact_names_refreshed", { channel, accountId, ...totals });
    });
    return totals;
  }

  /** Sync one connected account directory. Read-only: nothing is sent. */
  async syncConnectedAccount(channel, accountId, entitlement) {
    const { def, row } = this.#directoryAccount(channel, accountId, entitlement);
    await this.refreshWahaStatus().catch(() => null);
    const status = this.#channelAccountStatus(def, row);
    if (!status.connected) {
      const verdict = `${def.name} belum terhubung. ${status.nextStep ?? "Tautkan di Setting Channel dulu."}`;
      return { ok: false, channel, accountId, verdict, counts: { contacts: 0, groups: 0, channels: 0 }, errors: {} };
    }
    let result;
    try {
      if (channel === "whatsapp") result = await this.#waha.directory(row.session ?? "crm-studio");
      else if (channel === "telegram") result = await this.#telegramDirectory(row);
      else if (channel === "google") result = await this.google.directory(accountId);
      else result = await this.social.directory(channel, accountId);
    } catch (error) {
      const verdict = error.plainMessage ?? `${def.name} gagal disinkronkan. Periksa tautannya lalu coba lagi.`;
      await this.#update((data) => {
        data.accountDirectory ??= {};
        const prev = data.accountDirectory[accountId] ?? {
          contacts: [],
          groups: [],
          channels: [],
          counts: { contacts: 0, groups: 0, channels: 0 },
        };
        data.accountDirectory[accountId] = {
          ...prev,
          channel,
          syncedAt: this.#now(),
          verdict,
          errors: { sync: verdict },
        };
        this.#audit(data, "account_directory_sync_failed", { channel, accountId });
      });
      return {
        ok: false,
        channel,
        accountId,
        verdict,
        counts: this.data.accountDirectory[accountId].counts,
        errors: { sync: verdict },
      };
    }
    const capList = (list, max) => (Array.isArray(list) ? list.slice(0, max) : []);
    const synced = capList(result.contacts, 50000).map((c) => enrichDirectoryContact(c, channel));
    // Phone address-book imports survive a WAHA sync: WAHA never receives
    // saved names for a session paired before its store existed, so the
    // imported saved names are the durable source and merge by phone.
    // Monotonic merge with the previous cache of the same account: a sync
    // that runs before WhatsApp history sync finishes returns participants
    // only and must never erase names already proved (or phone imports).
    const prevContacts = this.data.accountDirectory?.[accountId]?.contacts ?? [];
    const contacts = mergeDirectoryContacts(prevContacts, synced, channel).slice(0, 60000);
    const groups = capList(result.groups, 1000);
    const channels = capList(result.channels, 1000);
    const errors = result.errors ?? {};
    const counts = { contacts: contacts.length, groups: groups.length, channels: channels.length };
    const unsupported = ACCOUNT_KINDS.filter(
      (kind) => accountCapability(channel)[kind]?.state === "unsupported_official",
    );
    const verdict =
      `${def.name} tersinkron: ${counts.contacts} kontak, ${counts.groups} grup, ${counts.channels} channel.` +
      (errors.contacts ? ` Kontak belum lengkap: ${errors.contacts}` : "") +
      (unsupported.length ? " Daftar yang tidak disediakan API resmi ditandai apa adanya pada tabnya." : "");
    let nameUpdates = { candidates: 0, leads: 0 };
    await this.#update((data) => {
      data.accountDirectory ??= {};
      data.accountDirectory[accountId] = {
        channel,
        syncedAt: this.#now(),
        contacts,
        groups,
        channels,
        counts,
        errors,
        verdict,
      };
      nameUpdates = this.#applyDirectoryNames(data, channel, accountId, contacts);
      this.#audit(data, "account_directory_synced", { channel, accountId, ...counts, nameUpdates });
    });
    return {
      ok: true,
      channel,
      accountId,
      verdict,
      counts,
      errors,
      nameUpdates,
      syncedAt: this.data.accountDirectory[accountId].syncedAt,
    };
  }

  /** Import the user's phone address book (vCard or CSV) as saved names.
   * Local file, read in the app, nothing sent anywhere. Merges into the
   * account directory and renames generic candidates and leads. */
  async importPhoneContacts(channel, accountId, { filename = "", content = "" } = {}, entitlement) {
    const { def } = this.#directoryAccount(channel, accountId, entitlement);
    const parsed = parsePhoneContacts(content, filename).map((c) => enrichDirectoryContact(c, channel));
    if (!parsed.length)
      throw Object.assign(new Error("phone_contacts_empty"), {
        plainMessage:
          "Tidak ada kontak terbaca dari file itu. Pakai file vCard (.vcf) dari aplikasi Kontak ponsel, atau CSV berisi kolom nama dan telepon.",
      });
    let nameUpdates = { candidates: 0, leads: 0 };
    let total = 0;
    await this.#update((data) => {
      data.accountDirectory ??= {};
      const prev = data.accountDirectory[accountId] ?? {
        channel,
        contacts: [],
        groups: [],
        channels: [],
        counts: { contacts: 0, groups: 0, channels: 0 },
        errors: {},
      };
      const byPhone = new Map();
      for (const c of prev.contacts ?? []) {
        const phone = String(c.phone ?? "").replace(/\D/g, "");
        if (phone) byPhone.set(phone, c);
      }
      for (const c of parsed) byPhone.set(String(c.phone).replace(/\D/g, ""), c);
      const contacts = [...byPhone.values()];
      total = contacts.length;
      data.accountDirectory[accountId] = {
        ...prev,
        channel,
        syncedAt: prev.syncedAt ?? this.#now(),
        contacts,
        counts: { ...(prev.counts ?? {}), contacts: contacts.length },
      };
      nameUpdates = this.#applyDirectoryNames(data, channel, accountId, contacts);
      this.#audit(data, "phone_contacts_imported", {
        channel,
        accountId,
        imported: parsed.length,
        ...nameUpdates,
      });
    });
    return {
      ok: true,
      channel,
      accountId,
      imported: parsed.length,
      counts: { contacts: total },
      nameUpdates,
      verdict: `${parsed.length} kontak ponsel masuk ke ${def.name}. ${nameUpdates.candidates} kandidat dan ${nameUpdates.leads} lead kini bernama tersimpan.`,
    };
  }

  // ---- WhatsApp repair pairing ---------------------------------------
  // Safe re-pair for saved contact names: old session stays active and
  // is never logged out by this flow. A separate new session with NOWEB
  // store + fullSync from creation waits for QR. Switch only after the
  // same number proves more saved names. Cancel deletes only the new
  // session. Old session deletion needs a separate user verdict.
  whatsappRepairView(accountId) {
    const repair = this.data.whatsappRepairs?.[accountId] ?? null;
    if (!repair) return null;
    const { backupPath, ...view } = repair;
    return { ...view, backupReady: Boolean(repair.backup?.ok) };
  }

  #repairMetrics(contacts, accountId, nameCounts = null) {
    const list = Array.isArray(contacts) ? contacts : [];
    const index = buildContactNameIndex(
      list.map((c) => enrichDirectoryContact(c, "whatsapp")),
      "whatsapp",
    );
    let candidateTotal = 0;
    let candidateAnonymous = 0;
    let candidateWouldResolve = 0;
    for (const job of this.data.jobs ?? []) {
      for (const candidate of job.candidates ?? []) {
        if (candidate.saved) continue;
        const source = String(job.sourceChannel ?? candidate.provenance?.source ?? candidate.source ?? "");
        const channel = ACCOUNT_CHANNEL_OF_SOURCE[source] ?? source.replace(/^scrape_/, "").replace(/_contacts$/, "");
        if (channel !== "whatsapp") continue;
        const acct = String(candidate.provenance?.accountId ?? job.accountId ?? "");
        if (acct && acct !== accountId) continue;
        candidateTotal += 1;
        if (isGenericContactName(candidate.name)) {
          candidateAnonymous += 1;
          if (lookupContactName(index, candidate, "whatsapp")) candidateWouldResolve += 1;
        }
      }
    }
    return {
      contacts: nameCounts?.contacts ?? list.length,
      directoryContacts: list.length,
      saved: nameCounts?.saved ?? list.filter((c) => String(c.savedName ?? "").trim()).length,
      push: nameCounts?.push ?? list.filter((c) => String(c.profileName ?? "").trim()).length,
      verified: nameCounts?.verified ?? 0,
      candidateTotal,
      candidateNamed: candidateTotal - candidateAnonymous,
      candidateAnonymous,
      candidateWouldResolve,
      candidateAnonymousAfter: candidateAnonymous - candidateWouldResolve,
    };
  }

  async #saveRepair(accountId, patch, auditEvent = null) {
    let saved = null;
    await this.#update((data) => {
      data.whatsappRepairs ??= {};
      data.whatsappRepairs[accountId] = {
        ...(data.whatsappRepairs[accountId] ?? {}),
        ...patch,
        updatedAt: this.#now(),
      };
      saved = data.whatsappRepairs[accountId];
      if (auditEvent) this.#audit(data, auditEvent, { accountId, state: saved.state });
    });
    return saved;
  }

  async startWhatsappRepair(accountId, entitlement) {
    const { row } = this.#directoryAccount("whatsapp", accountId, entitlement);
    if (!this.#waha?.bundled)
      throw Object.assign(new Error("waha_unavailable"), {
        plainMessage: "Gateway WhatsApp belum terbundle di instalasi ini.",
      });
    if (this.#repairLocks.has(accountId)) return this.whatsappRepairStatus(accountId, entitlement);
    const existing = this.data.whatsappRepairs?.[accountId];
    if (
      existing &&
      ["waiting_qr", "syncing", "ready_to_switch", "no_improvement", "identity_mismatch", "switched"].includes(
        existing.state,
      )
    )
      return this.whatsappRepairStatus(accountId, entitlement);
    this.#repairLocks.add(accountId);
    try {
      await this.#update((data) => {
        if (data.whatsappUnlinked) delete data.whatsappUnlinked[accountId];
      });
      const oldSession = row.session ?? "crm-studio";
      const oldStatus = await this.#waha.status(oldSession);
      const repairId = randomUUID().slice(0, 8);
      const newSession = `crm-studio-repair-${repairId}`;
      const oldContacts = this.data.accountDirectory?.[accountId]?.contacts ?? [];
      const metricsOld = this.#repairMetrics(oldContacts, accountId);
      await this.#saveRepair(
        accountId,
        {
          id: repairId,
          accountId,
          oldSession,
          newSession,
          state: "preparing",
          createdAt: this.#now(),
          metricsOld,
          metricsNew: null,
          backup: null,
          verdict: "Menyiapkan sesi baru. Sesi lama tetap aman dan tetap terhubung.",
        },
        "whatsapp_repair_started",
      );
      // Backup old session folder + CRM runtime state before any change.
      let backup = { ok: false, files: 0, bytes: 0 };
      if (this.#waha.backupSession) backup = await this.#waha.backupSession(oldSession, repairId);
      let crmBackup = false;
      if (this.#dataDir) {
        const dir = join(this.#dataDir, "backups", `whatsapp-repair-${repairId}`);
        await mkdir(dir, { recursive: true, mode: 0o700 });
        await writeFile(join(dir, "crm-runtime-state.json"), JSON.stringify(this.data), { mode: 0o600 });
        crmBackup = true;
      }
      if (!backup.ok || !crmBackup) {
        await this.#saveRepair(
          accountId,
          {
            state: "failed",
            backup: { ...backup, crm: crmBackup },
            verdict: "Backup sesi lama belum terbukti, tautan dihentikan. Sesi lama tetap terhubung dan tidak diubah.",
          },
          "whatsapp_repair_backup_failed",
        );
        return { ok: false, repair: this.whatsappRepairView(accountId), qr: null };
      }
      await this.#saveRepair(accountId, { backup: { ok: true, files: backup.files, bytes: backup.bytes, crm: true } });
      const linked = await this.#waha.link(newSession);
      const newStatus = await this.#waha.status(newSession);
      const oldAfter = await this.#waha.status(oldSession);
      if (linked.ok === false || newStatus.state === "failed") {
        await this.#saveRepair(
          accountId,
          {
            state: "failed",
            verdict: "Sesi baru gagal dibuat. Sesi lama tetap terhubung, grup dan kontak lama tetap bisa dipakai.",
          },
          "whatsapp_repair_create_failed",
        );
        return { ok: false, repair: this.whatsappRepairView(accountId), qr: null };
      }
      await this.#saveRepair(
        accountId,
        {
          state: newStatus.connected ? "syncing" : "waiting_qr",
          storeEnabled: Boolean(newStatus.storeEnabled),
          fullSync: Boolean(newStatus.fullSync),
          verdict: newStatus.connected
            ? "Sesi baru terhubung. Menyinkronkan kontak untuk membandingkan nama."
            : oldAfter.connected
              ? "QR siap. Scan dengan nomor WhatsApp yang sama. Sesi lama tetap aman selama menunggu."
              : "QR siap. Sesi lama sudah tidak terhubung, scan QR ini dengan nomor WhatsApp yang sama untuk menautkan ulang.",
        },
        "whatsapp_repair_waiting_qr",
      );
      if (newStatus.connected) return this.whatsappRepairStatus(accountId, entitlement);
      if (!linked.qr) linked.qr = (await this.#waha.qr(newSession)).qr;
      return {
        ok: true,
        repair: this.whatsappRepairView(accountId),
        qr: linked.qr ?? null,
        oldConnected: oldAfter.connected,
      };
    } finally {
      this.#repairLocks.delete(accountId);
    }
  }

  async whatsappRepairStatus(accountId, entitlement) {
    this.#directoryAccount("whatsapp", accountId, entitlement);
    const repair = this.data.whatsappRepairs?.[accountId];
    if (!repair) return { ok: true, repair: null, qr: null };
    if (!["waiting_qr", "syncing"].includes(repair.state))
      return { ok: true, repair: this.whatsappRepairView(accountId), qr: null };
    const status = await this.#waha.status(repair.newSession);
    if (!status.connected) {
      // QR expiry can leave the new session FAILED or STOPPED. waha.qr
      // restarts it and waits for a fresh QR, so always ask.
      const qr = (await this.#waha.qr(repair.newSession)).qr;
      return { ok: true, repair: this.whatsappRepairView(accountId), qr, waiting: true };
    }
    if (this.#repairLocks.has(accountId))
      return { ok: true, repair: this.whatsappRepairView(accountId), qr: null, syncing: true };
    this.#repairLocks.add(accountId);
    try {
      await this.#saveRepair(accountId, {
        state: "syncing",
        verdict: "Sesi baru terhubung. Menyinkronkan kontak dan grup, lalu membandingkan nama.",
      });
      const [oldIdentity, newIdentity] = await Promise.all([
        this.#waha.identity ? this.#waha.identity(repair.oldSession) : "",
        this.#waha.identity ? this.#waha.identity(repair.newSession) : "",
      ]);
      if (oldIdentity && newIdentity && oldIdentity !== newIdentity) {
        await this.#saveRepair(
          accountId,
          {
            state: "identity_mismatch",
            verdict:
              "QR discan nomor lain. Tidak beralih. Batalkan sesi baru ini, lalu ulangi dengan nomor WhatsApp yang sama.",
          },
          "whatsapp_repair_identity_mismatch",
        );
        return { ok: true, repair: this.whatsappRepairView(accountId), qr: null };
      }
      // History sync can lag the QR scan: poll the directory a bounded
      // number of times until saved names appear and stabilize.
      let directory = await this.#waha.directory(repair.newSession);
      let lastSaved = directory.nameCounts?.saved ?? 0;
      for (let attempt = 0; attempt < 8 && lastSaved === 0; attempt += 1) {
        await new Promise((r) => setTimeout(r, 10_000));
        directory = await this.#waha.directory(repair.newSession);
        lastSaved = directory.nameCounts?.saved ?? 0;
      }
      const metricsNew = this.#repairMetrics(directory.contacts, accountId, directory.nameCounts ?? null);
      metricsNew.groups = directory.groups?.length ?? 0;
      const metricsOld =
        repair.metricsOld ?? this.#repairMetrics(this.data.accountDirectory?.[accountId]?.contacts ?? [], accountId);
      const improved =
        metricsNew.saved > metricsOld.saved && metricsNew.candidateAnonymousAfter <= metricsOld.candidateAnonymous;
      const oldStatus = await this.#waha.status(repair.oldSession).catch(() => null);
      // Every link runs the full name check automatically: merge the new
      // directory names into Anonymous candidates and generic leads now,
      // then switch automatically when names improved or the old session
      // is no longer connected. No extra button.
      let nameUpdates = { candidates: 0, leads: 0 };
      await this.#update((data) => {
        nameUpdates = this.#applyDirectoryNames(data, "whatsapp", accountId, directory.contacts ?? []);
      });
      const after = this.#repairMetrics(directory.contacts, accountId, directory.nameCounts ?? null);
      if (improved || !oldStatus?.connected) {
        await this.#saveRepair(accountId, { state: "ready_to_switch", metricsOld, metricsNew });
        const switched = await this.switchWhatsappRepair(accountId, entitlement);
        await this.#saveRepair(accountId, {
          nameUpdates,
          verdict: `WhatsApp terhubung. Nama diperiksa otomatis: ${after.candidateNamed} kandidat bernama, ${after.candidateAnonymous} Anonymous.`,
        });
        return { ok: true, repair: this.whatsappRepairView(accountId), qr: null, switched: true, sync: switched.sync };
      }
      await this.#saveRepair(
        accountId,
        {
          state: "no_improvement",
          metricsOld,
          metricsNew,
          nameUpdates,
          verdict: `WhatsApp terhubung, nama diperiksa otomatis: ${after.candidateNamed} kandidat bernama, ${after.candidateAnonymous} Anonymous. Sesi lama tetap aktif.`,
        },
        "whatsapp_repair_no_improvement",
      );
      return { ok: true, repair: this.whatsappRepairView(accountId), qr: null };
    } catch (error) {
      await this.#saveRepair(accountId, {
        state: "waiting_qr",
        verdict:
          "Sesi baru terhubung tetapi sinkron kontak belum selesai. Periksa lagi sebentar. Sesi lama tetap aktif.",
      });
      return { ok: false, repair: this.whatsappRepairView(accountId), qr: null };
    } finally {
      this.#repairLocks.delete(accountId);
    }
  }

  async switchWhatsappRepair(accountId, entitlement) {
    const { row } = this.#directoryAccount("whatsapp", accountId, entitlement);
    const repair = this.data.whatsappRepairs?.[accountId];
    if (!repair || repair.state !== "ready_to_switch")
      throw Object.assign(new Error("whatsapp_repair_not_ready"), {
        plainMessage: "Sesi baru belum terbukti lebih baik. Scan QR dan tunggu hasil perbandingan nama dulu.",
      });
    const [oldStatus, newStatus] = await Promise.all([
      this.#waha.status(repair.oldSession),
      this.#waha.status(repair.newSession),
    ]);
    if (!newStatus.connected)
      throw Object.assign(new Error("whatsapp_repair_new_disconnected"), {
        plainMessage: "Sesi baru tidak terhubung. Tidak beralih, sesi lama tetap aktif.",
      });
    await this.#ensureChannelAccounts();
    await this.#update((data) => {
      const rows = data.channelAccounts.whatsapp;
      const target = rows.find((r) => r.id === accountId);
      target.previousSession = repair.oldSession;
      target.session = repair.newSession;
      data.whatsappRepairs[accountId] = {
        ...data.whatsappRepairs[accountId],
        state: "switched",
        switchedAt: this.#now(),
        verdict: "Sudah beralih ke sesi baru. Sesi lama tetap disimpan dan tidak dihapus.",
      };
      this.#audit(data, "whatsapp_repair_switched", { accountId });
    });
    await this.refreshWahaStatus().catch(() => null);
    const sync = await this.syncConnectedAccount("whatsapp", accountId, entitlement);
    await this.#saveRepair(accountId, {
      syncVerdict: sync.verdict,
      nameUpdates: sync.nameUpdates ?? null,
      verdict: `Sudah beralih ke sesi baru. ${sync.verdict} Sesi lama tetap disimpan, bisa kembali bila perlu.`,
    });
    return { ok: true, repair: this.whatsappRepairView(accountId), sync, oldConnected: oldStatus.connected };
  }

  async cancelWhatsappRepair(accountId, entitlement) {
    const { row } = this.#directoryAccount("whatsapp", accountId, entitlement);
    const repair = this.data.whatsappRepairs?.[accountId];
    if (!repair) return { ok: true, repair: null };
    if (repair.state === "switched" && row.session === repair.newSession) {
      await this.#ensureChannelAccounts();
      await this.#update((data) => {
        const target = data.channelAccounts.whatsapp.find((r) => r.id === accountId);
        target.session = repair.oldSession;
        data.whatsappRepairs[accountId] = {
          ...data.whatsappRepairs[accountId],
          state: "rolled_back",
          verdict: "Kembali ke sesi lama. Sesi baru masih ada dan bisa dihapus dari sini.",
        };
        this.#audit(data, "whatsapp_repair_rolled_back", { accountId });
      });
      await this.refreshWahaStatus().catch(() => null);
      return { ok: true, repair: this.whatsappRepairView(accountId), rolledBack: true };
    }
    if (row.session === repair.newSession)
      throw Object.assign(new Error("whatsapp_repair_active"), {
        plainMessage: "Sesi baru sedang aktif. Kembali ke sesi lama dulu sebelum menghapusnya.",
      });
    const deleted = this.#waha.deleteSession ? await this.#waha.deleteSession(repair.newSession) : { ok: false };
    // Clean orphan repair sessions from earlier failed starts so no QR
    // session is left SCAN_QR_CODE behind the user's back.
    if (this.#waha.listSessions && this.#waha.deleteSession) {
      const sessions = await this.#waha.listSessions().catch(() => []);
      for (const session of sessions)
        if (session.name.startsWith("crm-studio-repair-") && session.name !== row.session)
          await this.#waha.deleteSession(session.name).catch(() => null);
    }
    await this.refreshWahaStatus().catch(() => null);
    const oldConnected = Boolean((this.#wahaStatuses[accountId] ?? this.#wahaStatus)?.connected);
    if (!oldConnected) {
      // Close the QR for good: stop the disconnected old session too and
      // remember the user closed it, so refresh/restart never reopens QR.
      if (this.#waha.stopSession) await this.#waha.stopSession(repair.oldSession).catch(() => null);
      await this.#update((data) => {
        data.whatsappUnlinked ??= {};
        data.whatsappUnlinked[accountId] = true;
      });
      await this.refreshWahaStatus().catch(() => null);
    }
    await this.#saveRepair(
      accountId,
      {
        state: deleted.ok ? "cancelled" : "cleanup_pending",
        verdict: deleted.ok
          ? oldConnected
            ? "Tautan dibatalkan. Sesi baru dihapus, sesi lama tetap terhubung."
            : "Tautan dibatalkan. Sesi baru dihapus. Tekan Tautkan WhatsApp untuk QR baru."
          : "Tautan dibatalkan tetapi sesi baru belum terhapus. Tekan Hapus sesi baru untuk coba lagi.",
      },
      "whatsapp_repair_cancelled",
    );
    return { ok: deleted.ok, repair: this.whatsappRepairView(accountId), oldConnected };
  }

  async unlinkWhatsapp(accountId, entitlement) {
    const { row } = this.#directoryAccount("whatsapp", accountId, entitlement);
    await this.#update((data) => {
      data.whatsappUnlinked ??= {};
      data.whatsappUnlinked[accountId] = true;
      this.#audit(data, "whatsapp_unlinked", { accountId });
    });
    const result = this.#waha?.unlink ? await this.#waha.unlink(row.session ?? "crm-studio") : { ok: false };
    await this.refreshWahaStatus().catch(() => null);
    return {
      ...result,
      account:
        (await this.channelAccountsView(entitlement, { refresh: false })).channels.whatsapp.accounts.find(
          (a) => a.id === accountId,
        ) ?? null,
    };
  }

  /** Masked, searchable directory page for one account and kind. */
  accountDirectoryView(
    channel,
    accountId,
    kind,
    { query = "", limit = 200, offset = 0, scope = "" } = {},
    entitlement = null,
  ) {
    this.#directoryAccount(channel, accountId, entitlement ?? { state: "owner" });
    if (!ACCOUNT_KINDS.includes(kind))
      throw Object.assign(new Error("account_kind_unknown"), { plainMessage: "Jenis daftar tidak dikenal." });
    const cache = this.data.accountDirectory?.[accountId] ?? null;
    const rawAll = cache?.[kind] ?? [];
    const all =
      kind === "contacts" && scope === "outside_group"
        ? rawAll.filter((entry) => entry.source !== "whatsapp_group_participant")
        : rawAll;
    const needle = String(query).trim().toLowerCase();
    const filtered = needle
      ? all.filter((entry) =>
          `${entry.name ?? ""} ${entry.handle ?? ""} ${entry.description ?? ""}`.toLowerCase().includes(needle),
        )
      : all;
    const start = Math.max(0, Math.floor(Number(offset) || 0));
    const size = Math.min(500, Math.max(1, Math.floor(Number(limit) || 200)));
    return {
      channel,
      accountId,
      kind,
      capability: accountCapability(channel)[kind],
      syncedAt: cache?.syncedAt ?? null,
      total: filtered.length,
      totalAll: all.length,
      offset: start,
      entries: filtered
        .slice(start, start + size)
        .map((entry) =>
          kind === "contacts"
            ? { ...directoryEntryView(entry, kind), id: `idx:${rawAll.indexOf(entry)}` }
            : directoryEntryView(entry, kind),
        ),
      error: cache?.errors?.[kind] ?? cache?.errors?.sync ?? null,
      verdict: cache?.verdict ?? null,
    };
  }

  /** Selected contacts become preview candidates. No message is sent. */
  async candidatesFromContacts(channel, accountId, contactIds, entitlement) {
    const { def } = this.#directoryAccount(channel, accountId, entitlement);
    const wanted = new Set((Array.isArray(contactIds) ? contactIds : []).map(String).slice(0, 500));
    if (!wanted.size)
      throw Object.assign(new Error("contacts_empty"), {
        plainMessage: "Pilih kontak dulu, lalu tekan Jadikan kandidat.",
      });
    const cache = this.data.accountDirectory?.[accountId];
    const selected = (cache?.contacts ?? []).filter(
      (c, index) => wanted.has(String(c.id)) || wanted.has(`idx:${index}`),
    );
    if (!selected.length)
      throw Object.assign(new Error("contacts_not_found"), {
        plainMessage: "Kontak terpilih tidak ada di hasil sinkron terakhir. Sinkronkan lagi lalu pilih ulang.",
      });
    const seen = new Set();
    const rows = [];
    for (const contact of selected) {
      const phone = String(contact.phone ?? "").replace(/\D/g, "");
      const email = String(contact.email ?? "")
        .trim()
        .toLowerCase();
      const key = phone || email || String(contact.id);
      if (seen.has(key)) continue;
      seen.add(key);
      const resolved = resolveContactName(contact);
      rows.push({
        name: resolved.name,
        nameSource: resolved.nameSource,
        phone,
        email,
        handle: contact.handle ?? "",
        category: def.name,
        score: phone || email ? 60 : 20,
        externalId: `${channel}:${contact.id}`,
        provenance: { source: contact.source ?? `${channel}_contact`, accountId },
      });
    }
    const job = {
      id: randomUUID(),
      kind: "account_contacts",
      query: `Kontak ${def.name}`,
      city: "",
      sourceChannel: channel,
      groupChannel: def.name,
      description: `Kontak terpilih dari akun ${def.name} yang terhubung`,
      state: "preview",
      reason: `${rows.length} kontak dipilih dari akun ${def.name}. Periksa lalu tekan Simpan Leads. Tidak ada pesan terkirim.`,
      found: rows.length,
      added: 0,
      duplicates: 0,
      invalid: rows.filter((r) => !r.phone && !r.email).length,
      createdAt: this.#now(),
      candidates: rows.map((row) => ({
        id: randomUUID(),
        website: "",
        address: "",
        city: "",
        socials: {},
        followers: null,
        engagement: null,
        latitude: null,
        longitude: null,
        saved: false,
        ...row,
      })),
      savedAt: null,
    };
    await this.#update((data) => {
      data.jobs.push(job);
      this.#audit(data, "account_contacts_candidates", { channel, accountId, selected: rows.length });
    });
    return { job, selected: rows.length, verdict: job.reason };
  }

  get waha() {
    return this.#waha;
  }

  // ---- Dashboard -------------------------------------------------------
  dashboard() {
    const data = this.data;
    const funnel = Object.fromEntries(STAGES.map((stage) => [stage, 0]));
    for (const lead of data.leads) if (!lead.deletedAt) funnel[lead.stage] = (funnel[lead.stage] ?? 0) + 1;
    return {
      funnel,
      funnelLabels: STAGE_LABELS,
      totals: {
        leads: data.leads.filter((l) => !l.deletedAt).length,
        segments: data.segments.filter((seg) => !seg.deletedAt).length,
        campaigns: data.campaigns.filter((c) => !c.deletedAt).length,
        draftsPending: this.#pendingDrafts(data).length,
        outboxQueued: data.outbox.filter(
          (o) =>
            o.state === "queued" &&
            data.leads.some((lead) => lead.id === o.leadId && !lead.deletedAt) &&
            (!o.campaignId || data.campaigns.some((campaign) => campaign.id === o.campaignId && !campaign.deletedAt)),
        ).length,
        threads: data.threads.filter((thread) =>
          data.leads.some((lead) => lead.id === thread.leadId && !lead.deletedAt),
        ).length,
        jobs: data.jobs.length,
      },
      campaigns: data.campaigns.filter((c) => !c.deletedAt).map((c) => this.#campaignView(c)),
      accounts: this.accounts(),
      projects: data.campaigns
        .filter((c) => !c.deletedAt)
        .map((c) => {
          const stages = { cold: 0, warm: 0, hot: 0 };
          for (const lead of data.leads)
            if (!lead.deletedAt && lead.campaignId === c.id && stages[lead.stage] !== undefined)
              stages[lead.stage] += 1;
          return {
            id: c.id,
            name: c.name,
            channel: c.channel,
            stages,
            total: this.#liveLeadIds(c.leadIds, data).length,
          };
        }),
      databasesByProject: data.segments
        .filter((seg) => !seg.deletedAt)
        .map((seg) => ({
          id: seg.id,
          name: seg.name,
          leadCount: this.#segmentLeadIds(seg, data).length,
          projects: data.campaigns.filter((c) => c.segmentId === seg.id && !c.deletedAt).map((c) => c.name),
        })),
      inboxByFunnel: funnel,
      inboxRecent: this.#pendingDrafts(data)
        .slice(-10)
        .map((d) => ({ ...d, lead: data.leads.find((l) => l.id === d.leadId) ?? null })),
      killSwitch: data.killSwitch,
      quietHours: this.queueStatus().quietHours,
      queueStatus: this.queueStatus(),
      channels: this.channelStatus(),
      priorityQueue: this.priorityQueue(10),
      tasksPending: (data.tasks ?? []).filter(
        (task) =>
          task.state === "pending" &&
          (!task.leadId || data.leads.some((lead) => lead.id === task.leadId && !lead.deletedAt)),
      ).length,
      workflowAnalytics: this.workflowAnalytics(),
      project: this.projectView(),
    };
  }

  // ---- Leads / Database (R22) ------------------------------------------
  databaseCounts() {
    const counts = this.#projectCounts();
    return {
      scrapeCandidates: counts.candidates,
      candidates: counts.candidates,
      leads: counts.leads,
      deletedLeads: this.data.leads.filter((l) => l.deletedAt).length,
      databases: counts.databases,
      campaigns: counts.campaigns,
      drafts: counts.drafts,
      project: this.projectView(),
    };
  }

  listLeads({ stage = null, campaignId = null, search = "", limit = 500 } = {}) {
    const needle = String(search).toLowerCase();
    const rows = this.data.leads.filter((lead) => {
      if (lead.deletedAt) return false;
      if (stage && lead.stage !== stage) return false;
      if (campaignId && lead.campaignId !== campaignId) return false;
      if (needle && !`${lead.name} ${lead.phone} ${lead.email} ${lead.city}`.toLowerCase().includes(needle))
        return false;
      return true;
    });
    return {
      leads: rows.slice(0, Math.min(limit, 500)).map((lead) => ({
        ...lead,
        scoreDetail: this.#scoreDetail(lead),
        invalidReasons:
          lead.stage === "tidak_valid" || lead.stage === "blokir"
            ? invalidReasons(lead, { suppressed: this.#isSuppressed(lead) })
            : [],
      })),
      total: rows.length,
    };
  }

  priorityQueue(limit = 50) {
    const rows = this.data.leads
      .filter((lead) => !lead.deletedAt)
      .map((lead) => ({ lead, detail: this.#scoreDetail(lead) }));
    return rankPriorityQueue(rows, limit).map(({ lead, detail }) => ({
      leadId: lead.id,
      name: lead.name,
      city: lead.city,
      category: lead.category,
      stage: lead.stage,
      score: detail.score,
      band: detail.band,
      bandLabel: detail.bandLabel,
      verdict: detail.verdict,
      reasons: detail.reasons,
      missing: detail.missing,
    }));
  }

  async addLead(input) {
    const name = String(input.name ?? "").trim();
    if (!name) throw new Error("lead_name_missing");
    const phone = normalizePhone(input.phone);
    const emailKey = String(input.email ?? "")
      .trim()
      .toLowerCase();
    const duplicate = this.data.leads.find(
      (l) => (phone && l.phone === phone) || (emailKey && String(l.email).toLowerCase() === emailKey),
    );
    if (duplicate) return { ...duplicate, duplicate: true, inTrash: Boolean(duplicate.deletedAt) };
    const suppressed = this.#isSuppressed({
      phone,
      email: emailKey,
      handle: input.handle ?? "",
      socials: input.socials ?? {},
    });
    const lead = {
      id: randomUUID(),
      name,
      nameSource: "user",
      phone,
      email: String(input.email ?? "")
        .trim()
        .toLowerCase(),
      city: String(input.city ?? "").trim(),
      category: String(input.category ?? "").trim(),
      address: String(input.address ?? "").trim(),
      website: String(input.website ?? "").trim(),
      source: String(input.source ?? "manual"),
      handle: String(input.handle ?? ""),
      socials: input.socials ?? {},
      followers: input.followers ?? null,
      engagement: input.engagement ?? null,
      provenance: input.provenance ?? null,
      consent: consentRecord(String(input.source ?? "manual"), {
        provenance: input.provenance ?? null,
        now: this.#now(),
      }),
      observations: observationsFor(
        { ...input, phone, email: emailKey },
        { source: String(input.source ?? "manual"), observedAt: this.#now() },
      ),
      stage: suppressed ? "blokir" : leadHasContact({ phone, email: input.email }) ? "cold" : "tidak_valid",
      invalidReason: suppressed
        ? "sudah minta berhenti, jangan dihubungi"
        : leadHasContact({ phone, email: input.email })
          ? null
          : "telepon/email tidak valid",
      deletedAt: null,
      score: 0,
      tags: [],
      campaignId: null,
      createdAt: this.#now(),
    };
    await this.#update((data) => {
      data.leads.push(lead);
      this.#audit(data, "lead_added", { source: lead.source });
      this.#evaluateWorkflows(data, "lead_created", lead);
    });
    return this.data.leads.find((item) => item.id === lead.id) ?? lead;
  }

  previewImport(rows, headers, fileName = "") {
    const seen = new Set(this.data.leads.flatMap((l) => [l.phone, l.email].filter(Boolean)));
    let valid = 0;
    let invalid = 0;
    let duplicates = 0;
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
      if (validPhone(phone) || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) valid += 1;
      else invalid += 1;
    }
    const known = headers.filter((h) => IMPORT_KNOWN_COLUMNS.includes(h));
    return {
      fileName: String(fileName).slice(0, 200),
      rows: rows.length,
      columns: headers,
      columnCount: headers.length,
      knownColumns: known,
      valid,
      invalid,
      duplicates,
      empty: rows.length === 0,
      wrongColumns: known.length === 0,
    };
  }

  async importFile(body, source = "csv") {
    const parsed = body?.xlsxBase64
      ? parseXlsx(Buffer.from(String(body.xlsxBase64), "base64"))
      : { headers: csvHeaders(body?.csv ?? ""), rows: parseCsv(body?.csv ?? "") };
    const preview = this.previewImport(parsed.rows, parsed.headers, body?.fileName ?? "");
    if (preview.empty) return { ...preview, added: 0, error: "file_empty" };
    if (preview.wrongColumns) return { ...preview, added: 0, error: "wrong_columns" };
    const result = await this.importRows(parsed.rows, source);
    return { ...preview, ...result };
  }

  previewFile(body) {
    const parsed = body?.xlsxBase64
      ? parseXlsx(Buffer.from(String(body.xlsxBase64), "base64"))
      : { headers: csvHeaders(body?.csv ?? ""), rows: parseCsv(body?.csv ?? "") };
    return this.previewImport(parsed.rows, parsed.headers, body?.fileName ?? "");
  }

  /** Real CSV import: dedupe by phone/email, invalid rows kept as Tidak valid. */
  async importCsv(csvText, source = "csv") {
    return this.importRows(parseCsv(csvText), source);
  }

  async importRows(rows, source = "csv") {
    let added = 0;
    let duplicates = 0;
    let invalid = 0;
    let optedOut = 0;
    await this.#update((data) => {
      const seen = new Set(
        data.leads.flatMap((l) => [l.phone, l.email, l.externalId, l.provenance?.externalId].filter(Boolean)),
      );
      const seenPlaces = new Set(
        data.leads
          .map((l) =>
            [l.name, l.address || l.website]
              .map((v) =>
                String(v ?? "")
                  .trim()
                  .toLowerCase(),
              )
              .join("|"),
          )
          .filter((v) => v !== "|"),
      );
      for (const row of rows) {
        const phone = normalizePhone(row.phone ?? row.telepon ?? row.hp ?? row.whatsapp ?? "");
        const email = String(row.email ?? "")
          .trim()
          .toLowerCase();
        const key = phone || email || row.externalId || row.provenance?.externalId || "";
        const placeKey = [row.name ?? row.nama ?? "", row.address ?? row.alamat ?? row.website ?? ""]
          .map((v) => String(v).trim().toLowerCase())
          .join("|");
        if ((key && seen.has(key)) || (placeKey !== "|" && seenPlaces.has(placeKey))) {
          duplicates += 1;
          const existing = data.leads.find(
            (l) =>
              (phone && l.phone === phone) ||
              (email && String(l.email).toLowerCase() === email) ||
              (row.externalId && l.externalId === row.externalId),
          );
          if (existing) {
            applyResolvedContactName(existing, resolveContactName({ ...row, name: row.name ?? row.nama ?? "" }), {
              genericOnly: true,
            });
            if (this.#isSuppressed(existing, data)) {
              existing.stage = "blokir";
              optedOut += 1;
            }
          }
          continue;
        }
        if (key) seen.add(key);
        if (placeKey !== "|") seenPlaces.add(placeKey);
        const suppressed = this.#isSuppressed(
          { phone, email, handle: row.handle ?? "", socials: row.socials ?? {} },
          data,
        );
        if (suppressed) optedOut += 1;
        const contactOk = validPhone(phone) || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
        const ok = contactOk || Boolean((row.name ?? row.nama) && row.provenance?.provider === "openstreetmap");
        if (!ok) invalid += 1;
        data.leads.push({
          id: randomUUID(),
          name: row.name ?? row.nama ?? row.business ?? row.usaha ?? "",
          nameSource: row.nameSource ?? (row.name || row.nama || row.business || row.usaha ? "profile" : "generic"),
          phone,
          email,
          city: row.city ?? row.kota ?? "",
          category: row.category ?? row.kategori ?? "",
          address: row.address ?? row.alamat ?? "",
          website: row.website ?? "",
          handle: row.handle ?? "",
          socials: row.socials ?? {},
          followers: row.followers ?? null,
          engagement: row.engagement ?? null,
          provenance: row.provenance ?? null,
          externalId: row.externalId ?? row.provenance?.externalId ?? null,
          latitude: row.latitude ?? row.provenance?.latitude ?? null,
          longitude: row.longitude ?? row.provenance?.longitude ?? null,
          source,
          consent: consentRecord(source, { provenance: row.provenance ?? null, now: this.#now() }),
          observations: observationsFor(
            {
              name: row.name ?? row.nama ?? row.business ?? row.usaha ?? "",
              phone,
              email,
              website: row.website ?? "",
              city: row.city ?? row.kota ?? "",
              category: row.category ?? row.kategori ?? "",
              address: row.address ?? row.alamat ?? "",
              handle: row.handle ?? "",
            },
            {
              source,
              evidence: row.provenance?.source ?? row.website ?? source,
              observedAt: row.provenance?.fetchedAt ?? this.#now(),
            },
          ),
          stage: suppressed ? "blokir" : ok ? "cold" : "tidak_valid",
          invalidReason: suppressed
            ? "sudah minta berhenti, jangan dihubungi"
            : ok
              ? contactOk
                ? null
                : "telepon/email belum ada di OpenStreetMap"
              : "telepon/email tidak valid",
          score: migrateScoreValue(row.score ?? 1),
          tags: [],
          campaignId: null,
          deletedAt: null,
          createdAt: this.#now(),
        });
        added += 1;
      }
      this.#audit(data, "csv_imported", { added, duplicates, invalid, optedOut });
    });
    return { added, duplicates, invalid, optedOut, total: rows.length };
  }

  exportCsv({ stage = null, campaignId = null, search = "" } = {}) {
    const needle = String(search ?? "")
      .trim()
      .toLowerCase();
    const leads = this.data.leads.filter(
      (lead) =>
        !lead.deletedAt &&
        (!stage || lead.stage === stage) &&
        (!campaignId || lead.campaignId === campaignId) &&
        (!needle ||
          [lead.name, lead.phone, lead.email, lead.city, lead.category].join(" ").toLowerCase().includes(needle)),
    );
    return toCsv(
      leads.map((lead) => ({
        ...lead,
        score: migrateScoreValue(lead.score ?? 1),
        validation_status: validationState(lead, this.#now()).state,
        validation_checked_at: lead.validation?.checkedAt ? new Date(lead.validation.checkedAt).toISOString() : "",
        technologies: (lead.technologies ?? []).map((t) => t.name).join("; "),
        invalid_reasons: invalidReasons(lead, { suppressed: this.#isSuppressed(lead) }).join("; "),
      })),
      [
        "name",
        "phone",
        "email",
        "city",
        "category",
        "address",
        "website",
        "stage",
        "score",
        "source",
        "validation_status",
        "validation_checked_at",
        "technologies",
      ],
    );
  }

  async advanceStage(leadId, stage) {
    if (!STAGES.includes(stage)) throw new Error(`unknown_stage:${stage}`);
    const existing = this.data.leads.find((l) => l.id === leadId && !l.deletedAt);
    if (!existing) throw new Error("lead_not_found");
    if (stage !== "blokir" && this.#isSuppressed(existing)) throw new Error("lead_opted_out");
    let lead = null;
    await this.#update((data) => {
      lead = data.leads.find((l) => l.id === leadId) ?? null;
      if (lead) {
        lead.stage = stage;
        if (stage === "blokir") this.#addOptout(data, lead, "manual");
        this.#audit(data, "lead_stage_changed", { leadId, stage });
      }
    });
    return lead;
  }

  async leadsBulkDelete(ids) {
    const wanted = bulkIds(ids);
    let deleted = 0;
    const reasons = { notFound: 0, alreadyDeleted: 0 };
    await this.#update((data) => {
      for (const id of wanted) {
        const lead = data.leads.find((l) => l.id === id);
        if (!lead) reasons.notFound += 1;
        else if (lead.deletedAt) reasons.alreadyDeleted += 1;
        else {
          lead.deletedAt = this.#now();
          for (const item of data.outbox.filter((o) => o.leadId === id && o.state === "queued")) {
            item.state = "held";
            item.reason = "lead_deleted";
          }
          deleted += 1;
        }
      }
      this.#audit(data, "leads_bulk_deleted", { requested: wanted.length, deleted, ...reasons });
    });
    return { requested: wanted.length, deleted, skipped: wanted.length - deleted, reasons };
  }

  async leadsBulkRestore(ids) {
    const wanted = bulkIds(ids);
    let restored = 0;
    const reasons = { notFound: 0, notDeleted: 0 };
    await this.#update((data) => {
      for (const id of wanted) {
        const lead = data.leads.find((l) => l.id === id);
        if (!lead) reasons.notFound += 1;
        else if (!lead.deletedAt) reasons.notDeleted += 1;
        else {
          lead.deletedAt = null;
          restored += 1;
        }
      }
      this.#audit(data, "leads_bulk_restored", { requested: wanted.length, restored, ...reasons });
    });
    return { requested: wanted.length, restored, skipped: wanted.length - restored, reasons };
  }

  async leadsBulkStage(ids, stage) {
    if (!MANUAL_STAGES.includes(stage)) throw new Error(`unknown_stage:${stage}`);
    const wanted = bulkIds(ids);
    let updated = 0;
    let noContact = 0;
    const reasons = { notFound: 0, deleted: 0, optedOut: 0 };
    await this.#update((data) => {
      for (const id of wanted) {
        const lead = data.leads.find((l) => l.id === id);
        if (!lead) reasons.notFound += 1;
        else if (lead.deletedAt) reasons.deleted += 1;
        else if (stage !== "blokir" && this.#isSuppressed(lead, data)) reasons.optedOut += 1;
        else {
          lead.stage = stage;
          if (stage === "blokir") this.#addOptout(data, lead, "manual");
          if (!leadHasContact(lead)) noContact += 1;
          updated += 1;
        }
      }
      this.#audit(data, "leads_bulk_stage_changed", {
        requested: wanted.length,
        updated,
        stage,
        noContact,
        ...reasons,
      });
    });
    return { requested: wanted.length, updated, skipped: wanted.length - updated, stage, noContact, reasons };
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

  async scoreLead(leadId, options = {}) {
    const lead = this.data.leads.find((item) => item.id === leadId && !item.deletedAt);
    if (!lead) throw new Error("lead_not_found");
    const detail = this.#scoreDetail(lead, options);
    await this.#update((data) => {
      const stored = data.leads.find((item) => item.id === leadId);
      if (stored) {
        stored.score = detail.score;
        stored.scoreDetail = detail;
        this.#audit(data, "lead_scored", { leadId, score: detail.score, band: detail.band });
        this.#evaluateWorkflows(data, "score_gte", stored);
      }
    });
    return { leadId, score: detail.score, detail };
  }

  // ---- Segments ----------------------------------------------------------
  async segmentLeads(input = {}) {
    const { name, leadIds = null } = input;
    const rule = normalizeSegmentRule(input.rule ?? input);
    const dynamic = !leadIds;
    const suppressed = this.#suppressedKeys();
    const members = this.data.leads.filter((lead) =>
      leadIds
        ? leadIds.includes(lead.id) && !lead.deletedAt
        : segmentRuleMatches(lead, rule, { suppressedKeys: suppressed }),
    );
    if (members.length > 5000) throw new Error("bulk_too_many");
    const segment = {
      id: randomUUID(),
      projectId: this.activeProjectContext()?.id ?? null,
      name: String(name ?? "Segmen").slice(0, 160),
      rule,
      dynamic,
      leadIds: members.map((lead) => lead.id),
      createdAt: this.#now(),
      updatedAt: this.#now(),
    };
    await this.#update((data) => {
      data.segments.push(segment);
      this.#audit(data, "segment_created", { count: segment.leadIds.length, dynamic });
    });
    return this.#segmentView(this.data.segments.find((item) => item.id === segment.id) ?? segment);
  }

  #segmentView(segment) {
    if (!segment) return segment;
    const leadIds = this.#segmentLeadIds(segment);
    return { ...segment, leadIds, leadCount: leadIds.length, dynamic: Boolean(segment.dynamic) };
  }

  async refreshSegments() {
    let changed = 0;
    await this.#update((data) => {
      changed = this.#refreshDerived(data);
      this.#audit(data, "segments_refreshed", { changed });
    });
    return { segments: this.listSegments(), changed };
  }

  async saveLeadsToDatabase({ name = "", programName = "", leadIds = [] } = {}) {
    const cleanName = String(name).trim().slice(0, 160);
    const cleanProgram = String(programName).trim().slice(0, 160);
    if (!cleanName)
      throw Object.assign(new Error("database_name_missing"), { plainMessage: "Isi nama database dulu." });
    if (!cleanProgram)
      throw Object.assign(new Error("program_name_missing"), { plainMessage: "Isi nama program terkait dulu." });
    const wanted = [...new Set((Array.isArray(leadIds) ? leadIds : []).map(String))].slice(0, 5000);
    if (!wanted.length)
      throw Object.assign(new Error("bulk_ids_missing"), { plainMessage: "Tidak ada lead yang bisa disimpan." });
    let result = null;
    await this.#update((data) => {
      const valid = wanted.filter((id) => data.leads.some((lead) => lead.id === id && !lead.deletedAt));
      let segment = data.segments.find(
        (item) =>
          !item.deletedAt &&
          item.name.toLowerCase() === cleanName.toLowerCase() &&
          String(item.programName ?? "").toLowerCase() === cleanProgram.toLowerCase(),
      );
      const created = !segment;
      if (!segment) {
        segment = {
          id: randomUUID(),
          name: cleanName,
          programName: cleanProgram,
          rule: {},
          dynamic: false,
          leadIds: [],
          createdAt: this.#now(),
          updatedAt: this.#now(),
        };
        data.segments.push(segment);
      }
      segment.projectId ??= this.#activeProject(data)?.approved ? data.activeProjectId : null;
      const before = new Set(this.#segmentLeadIds(segment, data));
      const stored = new Set(segment.leadIds);
      for (const id of valid) if (!stored.has(id)) segment.leadIds.push(id);
      segment.updatedAt = this.#now();
      const liveLeadIds = this.#segmentLeadIds(segment, data);
      const added = liveLeadIds.filter((id) => !before.has(id)).length;
      result = {
        segment: {
          id: segment.id,
          projectId: segment.projectId ?? null,
          name: segment.name,
          programName: segment.programName,
          leadIds: liveLeadIds,
          leadCount: liveLeadIds.length,
        },
        created,
        added,
        skipped: wanted.length - added,
        total: liveLeadIds.length,
        verdict: `${added} lead masuk database ${cleanName} untuk program ${cleanProgram}. ${wanted.length - added} dilewati karena sudah ada atau tidak ditemukan. Total isi database ${liveLeadIds.length} lead.`,
      };
      this.#audit(data, "leads_saved_to_database", {
        segmentId: segment.id,
        name: cleanName,
        programName: cleanProgram,
        added,
        skipped: result.skipped,
        created,
      });
    });
    return result;
  }

  listSegments(includeDeleted = false) {
    return this.data.segments.filter((seg) => includeDeleted || !seg.deletedAt).map((seg) => this.#segmentView(seg));
  }

  async deleteSegment(segmentId, { permanent = false, confirmName = "" } = {}) {
    const segment = this.data.segments.find((seg) => seg.id === segmentId);
    if (!segment) throw new Error("segment_not_found");
    const impact = {
      leads: this.#segmentLeadIds(segment).length,
      campaigns: this.data.campaigns.filter((c) => c.segmentId === segmentId && !c.deletedAt).length,
    };
    if (permanent) {
      if (!segment.deletedAt) throw new Error("soft_delete_first");
      if (confirmName !== segment.name) throw new Error("confirm_name_mismatch");
      await this.#update((data) => {
        data.segments = data.segments.filter((seg) => seg.id !== segmentId);
        this.#audit(data, "segment_deleted_permanent", impact);
      });
      return { deleted: "permanent", impact };
    }
    await this.#update((data) => {
      const stored = data.segments.find((seg) => seg.id === segmentId);
      stored.deletedAt = this.#now();
      this.#audit(data, "segment_deleted_soft", impact);
    });
    return { deleted: "soft", impact, restore: true };
  }

  async restoreSegment(segmentId) {
    const segment = this.data.segments.find((seg) => seg.id === segmentId);
    if (!segment) throw new Error("segment_not_found");
    await this.#update((data) => {
      data.segments.find((seg) => seg.id === segmentId).deletedAt = null;
      this.#audit(data, "segment_restored", {});
    });
    return { restored: true };
  }

  async segmentsBulkDelete(ids) {
    const wanted = bulkIds(ids);
    let deleted = 0;
    const reasons = { notFound: 0, alreadyDeleted: 0 };
    await this.#update((data) => {
      for (const id of wanted) {
        const segment = data.segments.find((seg) => seg.id === id);
        if (!segment) reasons.notFound += 1;
        else if (segment.deletedAt) reasons.alreadyDeleted += 1;
        else {
          segment.deletedAt = this.#now();
          deleted += 1;
        }
      }
      this.#audit(data, "segments_bulk_deleted", { requested: wanted.length, deleted, ...reasons });
    });
    return { requested: wanted.length, deleted, skipped: wanted.length - deleted, reasons };
  }

  // ---- Scrape jobs -------------------------------------------------------
  async scrapeStart({
    kind = "maps",
    query = "",
    city = "",
    sourceChannel = "",
    groupChannel = "",
    description = "",
    force = false,
    riskAck = false,
    url = "",
    preview = false,
    accountId = "",
    groupId = "",
    groupIds = [],
    contactIds = [],
    contactScope = "",
    contactQuery = "",
  } = {}) {
    const project = this.#activeProject();
    const context = this.activeProjectContext();
    const channel = SCRAPE_CHANNELS[sourceChannel] ? sourceChannel : kind === "maps" ? "maps" : "google";
    if (!String(query ?? "").trim() && !String(description ?? "").trim() && context) {
      query = [context.who, context.area].filter(Boolean).join(" ");
      description = context.summary.audience || context.summary.goal || query;
    }
    if (!String(city ?? "").trim() && context && (channel === "maps" || channel === "google")) city = context.area;
    const catalog = SCRAPE_CHANNELS[channel];
    const settings = this.data.settings.scrape ?? {};
    const provider = settings.provider || (channel === "maps" ? settings.mapsProvider : settings.socialProvider) || "";
    const job = {
      id: randomUUID(),
      projectId: project?.id ?? null,
      projectRevision: project?.revisionNumber ?? 0,
      kind,
      query: String(query || description),
      city: String(city),
      sourceChannel: channel,
      groupChannel: String(groupChannel),
      accountId: String(accountId),
      groupId: String(groupId),
      description: String(description || query),
      state: "waiting_provider",
      reason: catalog.nextStep,
      found: 0,
      added: 0,
      duplicates: 0,
      invalid: 0,
      createdAt: this.#now(),
    };
    const finish = async (state, reason, rows = []) => {
      // One resolver for every scrape channel: merge each row identity
      // into the synced contacts of the same account before preview.
      const acctChannel = ACCOUNT_CHANNEL_OF_SOURCE[channel] ?? channel;
      const caches = Object.entries(this.data.accountDirectory ?? {}).filter(
        ([id, cache]) => cache.channel === acctChannel && (!accountId || id === accountId),
      );
      if (caches.length && rows.length) {
        const index = buildContactNameIndex(
          caches.flatMap(([, cache]) => cache.contacts ?? []),
          acctChannel,
        );
        for (const row of rows) {
          const hit = lookupContactName(index, row, acctChannel);
          if (hit) applyResolvedContactName(row, hit);
          else if (!row.nameSource) row.nameSource = resolveContactName(row).nameSource;
        }
      }
      let imported = { added: 0, duplicates: 0, invalid: 0 };
      const previewMode = Boolean(preview) && state === "done" && rows.length > 0;
      if (rows.length && !previewMode) imported = await this.importRows(rows, `scrape_${channel}`);
      job.state = previewMode ? "preview" : state;
      job.reason = reason;
      job.found = rows.length;
      job.added = imported.added;
      job.duplicates = imported.duplicates;
      job.invalid = previewMode
        ? rows.filter(
            (row) =>
              !validPhone(normalizePhone(row.phone ?? "")) &&
              !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(row.email ?? "")),
          ).length
        : imported.invalid;
      if (previewMode) {
        job.candidates = rows.map((row) => ({
          id: randomUUID(),
          name: row.name ?? row.nama ?? "",
          nameSource: row.nameSource ?? resolveContactName(row).nameSource,
          phone: row.phone ?? "",
          email: row.email ?? "",
          website: row.website ?? "",
          address: row.address ?? row.alamat ?? "",
          city: row.city ?? row.kota ?? "",
          category: row.category ?? row.kategori ?? "",
          handle: row.handle ?? "",
          socials: row.socials ?? {},
          followers: row.followers ?? null,
          engagement: row.engagement ?? null,
          score: migrateScoreValue(row.score ?? 1),
          externalId: row.externalId ?? row.provenance?.externalId ?? null,
          latitude: row.latitude ?? row.provenance?.latitude ?? null,
          longitude: row.longitude ?? row.provenance?.longitude ?? null,
          provenance: row.provenance ?? null,
          consent: consentRecord(`scrape_${channel}`, { provenance: row.provenance ?? null, now: this.#now() }),
          observations: observationsFor(row, {
            source: `scrape_${channel}`,
            evidence: row.website ?? row.provenance?.source ?? channel,
            observedAt: row.provenance?.fetchedAt ?? this.#now(),
          }),
          saved: false,
        }));
        job.savedAt = null;
      }
      await this.#update((data) => {
        data.jobs.push(job);
        this.#audit(data, previewMode ? "scrape_preview_ready" : "scrape_job_finished", {
          channel,
          state: job.state,
          found: job.found,
          force: Boolean(force),
        });
      });
      return job;
    };
    try {
      if (channel === "linkedin") {
        return finish("waiting_manual", catalog.nextStep);
      }
      const clearUrl = /^https?:\/\//i.test(String(url || query || description).trim());
      if (force && clearUrl) {
        if (!riskAck)
          return finish(
            "waiting_risk_ack",
            "Force scrape butuh centang peringatan risiko dulu: akun bisa diblokir dan melanggar ketentuan platform.",
          );
        const target = String(url || query || description).trim();
        if (/linkedin\.com/i.test(target))
          return finish(
            "waiting_manual",
            "LinkedIn tidak pernah diminta server. Pakai bookmarklet manual lalu Import Database.",
          );
        let page;
        try {
          page = await this.#fetchPublic(target, { force: true });
        } catch (error) {
          return finish(
            "failed",
            error.message === "discovery_private_url_blocked"
              ? "Alamat itu mengarah ke jaringan lokal atau privat, jadi tidak dibuka. Pakai URL situs publik."
              : (error.plainMessage ?? "Situs tidak bisa dibaca. Coba jalur API resmi atau Apify."),
          );
        }
        const text = page.html.slice(0, 500000);
        const emails = [...new Set(text.match(/[\w.+-]+@[\w-]+\.[\w.]+/g) ?? [])];
        const phones = [...new Set(text.match(/(?:\+62|62|0)8\d{7,12}/g) ?? [])];
        const rows = emails.map((email) => ({ name: "", email, phone: phones.shift() ?? "" }));
        for (const phone of phones) rows.push({ name: "", phone, email: "" });
        return finish("done", rows.length ? null : "Halaman terbaca, tidak ada telepon atau email publik.", rows);
      }
      if (
        !channel.startsWith("whatsapp_") &&
        !channel.endsWith("_contacts") &&
        (provider === "apify" || (this.#secrets.apifyToken && settings.actor))
      ) {
        const token = this.#secrets.apifyToken;
        const actor = settings.actor;
        if (!token || !actor) {
          if (channel !== "maps" && channel !== "google")
            return finish("waiting_provider", "Isi token Apify dan nama actor di Setting Scrape, lalu jalankan lagi.");
        } else {
          const response = await this.#fetch(
            `https://api.apify.com/v2/acts/${encodeURIComponent(actor)}/run-sync-get-dataset-items?timeout=120`,
            {
              method: "POST",
              headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
              body: JSON.stringify({
                query: job.query,
                city: job.city,
                channel,
                group: job.groupChannel,
                maxItems: 100,
              }),
              signal: AbortSignal.timeout(130000),
            },
          );
          if (!response.ok)
            return finish("failed", `Apify menjawab ${response.status}. Periksa token, actor, dan kuota.`);
          const items = await response.json();
          const rows = (Array.isArray(items) ? items : []).slice(0, 500).map((item) => ({
            name: item.name ?? item.title ?? item.username ?? "",
            phone: item.phone ?? item.phoneNumber ?? item.whatsapp ?? "",
            email: item.email ?? "",
            city: item.city ?? job.city,
            category: item.category ?? channel,
            address: item.address ?? "",
            website: item.website ?? item.url ?? item.profileUrl ?? "",
          }));
          return finish("done", rows.length ? null : "Apify selesai, tidak ada hasil.", rows);
        }
      }
      if (channel === "maps" || channel === "google") {
        const key = this.#secrets.googleApiKey || this.#secrets.mapsApiKey;
        let placesNote = "";
        if (key) {
          try {
            const found = await this.google.placesSearch(key, [job.query, job.city].filter(Boolean).join(" "));
            const rows = found.map((row) => ({ ...row, city: row.city || job.city }));
            if (rows.length) return finish("done", null, rows);
            placesNote = "Google Places tidak memberi hasil. ";
          } catch (error) {
            placesNote = `${error.plainMessage ?? "Google Places gagal."} `;
          }
        }
        try {
          const osm = await searchOpenStreetMap(job.query, {
            city: job.city || job.groupChannel,
            fetchImpl: this.#fetch,
            now: this.#now,
          });
          const photonNote =
            osm.source === "photon"
              ? "Sumber peta utama sibuk, hasil terbatas dari sumber cadangan Photon. Kontak bisa kosong. "
              : "";
          const reason = osm.rows.length
            ? `${placesNote}${photonNote}Selesai lewat OpenStreetMap di ${osm.placeName}. © OpenStreetMap contributors.`
            : `${placesNote}${photonNote}OpenStreetMap selesai, belum ada ${osm.parsed.category} bernama di ${osm.placeName}. Coba daerah lebih luas atau isi Places API.`;
          return finish("done", reason, osm.rows);
        } catch (error) {
          return finish(
            "failed",
            `${placesNote}${error.plainMessage ?? "OpenStreetMap gagal. Coba lagi beberapa menit."}`,
          );
        }
      }
      if (channel === "telegram") {
        const token = this.#secrets.telegramBotToken;
        if (!token) return finish("waiting_provider", catalog.nextStep);
        const response = await this.#fetch(`https://api.telegram.org/bot${token}/getUpdates`, {
          signal: AbortSignal.timeout(20000),
        });
        if (!response.ok) return finish("failed", `Telegram menjawab ${response.status}. Periksa token bot.`);
        const body = await response.json();
        const seen = new Set();
        const rows = [];
        for (const update of body.result ?? []) {
          const from = update.message?.from ?? update.channel_post?.from;
          const chatKey = `${from?.id}:${update.message?.chat?.id ?? update.channel_post?.chat?.id ?? ""}`;
          if (!from || seen.has(chatKey)) continue;
          seen.add(chatKey);
          const chat = update.message?.chat ?? update.channel_post?.chat ?? {};
          const resolved = resolveContactName({
            profileName: [from.first_name, from.last_name].filter(Boolean).join(" "),
            username: from.username ?? "",
          });
          rows.push({
            id: String(from.id ?? ""),
            name: resolved.name,
            nameSource: resolved.nameSource,
            phone: "",
            email: "",
            category: "telegram",
            handle: from.username ? `@${from.username}` : "",
            chatId: String(chat.id ?? ""),
            chatTitle: chat.title ?? "",
          });
        }
        const target = String(groupId || groupChannel || "").trim();
        const filtered = target
          ? rows.filter((row) => row.chatId === target || row.chatTitle.toLowerCase() === target.toLowerCase())
          : rows;
        return finish(
          "done",
          filtered.length
            ? null
            : target
              ? "Grup atau channel Telegram terpilih belum terlihat aktivitasnya oleh bot. Kirim pesan di sana lalu scrape lagi."
              : "Bot Telegram terhubung, belum ada pengirim yang terlihat. Tambahkan bot ke grup lalu kirim pesan.",
          filtered,
        );
      }
      if (channel === "whatsapp_channel") {
        const status = await this.refreshWahaStatus().catch(() => null);
        if (!status?.connected) return finish("waiting_provider", catalog.nextStep);
        return finish(
          "waiting_provider",
          "Channel WhatsApp terpilih. WhatsApp tidak memberi daftar pengikut channel, jadi anggota channel tidak bisa dijadikan kandidat. Pilih grup atau kontak dari panel Akun Terhubung.",
        );
      }
      if (channel === "whatsapp_contacts" || channel === "telegram_contacts" || channel === "google_contacts") {
        const acctChannel = channel.replace("_contacts", "");
        const rowsAccount = this.#channelAccountRows(acctChannel);
        const account = rowsAccount.find((r) => r.id === accountId) ?? rowsAccount[0];
        const cache = account ? this.data.accountDirectory?.[account.id] : null;
        if (!cache?.contacts?.length)
          return finish(
            "waiting_provider",
            `Belum ada kontak ${SCRAPE_CHANNELS[channel].name} tersinkron. ${catalog.nextStep}`,
          );
        const outside = cache.contacts.filter((c) => c.source !== "whatsapp_group_participant");
        let selected;
        if (contactScope === "outside_group" || contactScope === "all_filtered") {
          const needle = String(contactQuery || "")
            .trim()
            .toLowerCase();
          selected = outside.filter(
            (c) => !needle || `${c.name ?? ""} ${c.handle ?? ""}`.toLowerCase().includes(needle),
          );
        } else {
          const wanted = new Set((Array.isArray(contactIds) ? contactIds : []).map(String).slice(0, 500));
          selected = cache.contacts.filter((c, index) => wanted.has(String(c.id)) || wanted.has(`idx:${index}`));
        }
        if (!selected.length) return finish("waiting_provider", "Pilih kontak dari daftar dulu, lalu tekan Scrape.");
        const seen = new Set();
        const rows = [];
        for (const contact of selected) {
          const phone = String(contact.phone ?? "").replace(/\D/g, "");
          const email = String(contact.email ?? "")
            .trim()
            .toLowerCase();
          const key = phone || email || String(contact.id);
          if (seen.has(key)) continue;
          seen.add(key);
          const resolved = resolveContactName(contact);
          rows.push({
            name: resolved.name,
            nameSource: resolved.nameSource,
            phone,
            email,
            category: SCRAPE_CHANNELS[channel].name,
            handle: contact.handle ?? "",
            score: phone || email ? 60 : 20,
            externalId: `${acctChannel}:${contact.id}`,
            provenance: { source: contact.source ?? channel, accountId: account.id },
          });
          if (rows.length >= 500) break;
        }
        return finish(
          "done",
          `${rows.length} kontak di luar grup masuk pratinjau kandidat${selected.length > rows.length ? ` dari ${selected.length} terpilih, batas 500 per scrape` : ""}. Periksa lalu tekan Simpan Leads. Tidak ada pesan terkirim.`,
          rows,
        );
      }
      if (channel === "whatsapp_group") {
        if (!this.#waha?.bundled) return finish("waiting_provider", catalog.nextStep);
        const status = await this.refreshWahaStatus().catch(() => null);
        if (!status?.connected) return finish("waiting_provider", catalog.nextStep);
        const rowsAccount = this.#channelAccountRows("whatsapp");
        const account = rowsAccount.find((r) => r.id === accountId) ?? rowsAccount[0];
        let targetIds = (Array.isArray(groupIds) ? groupIds : []).map(String).filter(Boolean).slice(0, 50);
        if (!targetIds.length && groupId) targetIds = [String(groupId)];
        if (!targetIds.length) {
          const cache = this.data.accountDirectory?.[account.id];
          const wanted = String(groupChannel || description || query)
            .trim()
            .toLowerCase();
          const hit = (cache?.groups ?? []).find((g) => g.name.toLowerCase() === wanted);
          if (hit) targetIds = [hit.id];
        }
        if (!targetIds.length)
          return finish("waiting_provider", "Pilih grup dari daftar grup di form scrape dulu, lalu tekan Scrape.");
        try {
          const seenPhones = new Set();
          const rows = [];
          const cacheGroups = this.data.accountDirectory?.[account.id]?.groups ?? [];
          const nameIndex = buildContactNameIndex(this.data.accountDirectory?.[account.id]?.contacts ?? [], "whatsapp");
          for (const targetId of targetIds) {
            const { participants, selfAdmin } = await this.#waha.groupParticipants(
              targetId,
              account.session ?? "crm-studio",
            );
            if (!selfAdmin && !riskAck)
              return finish(
                "waiting_risk_ack",
                "Akun ini bukan admin salah satu grup terpilih. Centang Risiko saya tanggung hanya bila kamu punya izin jelas dari pengelola grup, lalu tekan Scrape lagi.",
              );
            const groupName = cacheGroups.find((g) => g.id === targetId)?.name ?? "";
            for (const participant of participants) {
              if (!participant.phone || seenPhones.has(participant.phone)) continue;
              seenPhones.add(participant.phone);
              const resolved = lookupContactName(nameIndex, participant, "whatsapp") ?? resolveContactName(participant);
              rows.push({
                name: resolved.name,
                nameSource: resolved.nameSource,
                phone: participant.phone,
                email: "",
                category: "WhatsApp grup",
                score: 50,
                externalId: `whatsapp:${participant.phone}`,
                provenance: { source: "whatsapp_group", accountId: account.id, groupId: targetId, groupName },
              });
            }
          }
          return finish(
            "done",
            rows.length
              ? `${rows.length} anggota dari ${targetIds.length} grup dengan nomor terbaca. Periksa kandidat lalu tekan Simpan Leads. Tidak ada pesan terkirim.`
              : "Grup terbaca, tetapi tidak ada nomor anggota yang bisa dijadikan kandidat.",
            rows.slice(0, 500),
          );
        } catch (error) {
          return finish(
            "failed",
            error.plainMessage ?? "Anggota grup WhatsApp gagal dibaca. Sinkronkan akun lalu coba lagi.",
          );
        }
      }
      return finish("waiting_provider", catalog.nextStep);
    } catch (error) {
      return finish("failed", `Scrape gagal: ${String(error?.message ?? error).slice(0, 160)}`);
    }
  }

  scrapeStatus(jobId = null) {
    if (jobId) return this.#jobView(this.data.jobs.find((j) => j.id === jobId) ?? null);
    return { jobs: this.data.jobs.slice(-50).map((job) => this.#jobView(job)) };
  }

  async scrapeSaveLeads(jobId, candidateIds = null) {
    await this.refreshNamesFromDirectory().catch(() => null);
    const job = this.data.jobs.find((j) => j.id === jobId);
    if (!job || !Array.isArray(job.candidates)) throw new Error("scrape_job_not_found");
    const wanted = Array.isArray(candidateIds) ? new Set(candidateIds) : null;
    const selected = job.candidates.filter((c) => !this.#candidateSaved(c) && (!wanted || wanted.has(c.id)));
    if (!selected.length) {
      return { job: this.#jobView(job), added: 0, duplicates: 0, invalid: 0, alreadySaved: true };
    }
    let restored = 0;
    await this.#update((data) => {
      for (const candidate of selected) {
        const phone = normalizePhone(candidate.phone);
        const email = String(candidate.email ?? "")
          .trim()
          .toLowerCase();
        const externalId = candidate.externalId ?? candidate.provenance?.externalId ?? null;
        const lead = data.leads.find(
          (item) =>
            item.deletedAt &&
            ((phone && item.phone === phone) ||
              (email && String(item.email ?? "").toLowerCase() === email) ||
              (externalId && (item.externalId === externalId || item.provenance?.externalId === externalId))),
        );
        if (lead) {
          lead.deletedAt = null;
          restored += 1;
        }
      }
      if (restored) this.#audit(data, "scrape_leads_restored", { jobId, restored });
    });
    const imported = await this.importRows(selected, `scrape_${job.sourceChannel || job.kind || "maps"}`);
    let updated = null;
    await this.#update((data) => {
      const stored = data.jobs.find((j) => j.id === jobId);
      const ids = new Set(selected.map((c) => c.id));
      for (const candidate of stored.candidates) if (ids.has(candidate.id)) candidate.saved = true;
      stored.added = (stored.added ?? 0) + imported.added + restored;
      stored.duplicates = (stored.duplicates ?? 0) + Math.max(0, imported.duplicates - restored);
      if (stored.candidates.every((c) => this.#candidateSaved(c, data))) {
        stored.state = "saved";
        stored.savedAt = this.#now();
      }
      this.#audit(data, "scrape_leads_saved", {
        jobId,
        selected: selected.length,
        added: imported.added + restored,
        duplicates: Math.max(0, imported.duplicates - restored),
        restored,
      });
      updated = stored;
    });
    return {
      job: this.#jobView(updated),
      added: imported.added + restored,
      duplicates: Math.max(0, imported.duplicates - restored),
      restored,
      invalid: imported.invalid,
      alreadySaved: false,
    };
  }

  async scrapeDeleteCandidates(jobId, candidateIds) {
    const job = this.data.jobs.find((j) => j.id === jobId);
    if (!job || !Array.isArray(job.candidates)) throw new Error("scrape_job_not_found");
    const wanted = bulkIds(candidateIds);
    let deleted = 0;
    const reasons = { notFound: 0 };
    await this.#update((data) => {
      const stored = data.jobs.find((j) => j.id === jobId);
      for (const id of wanted) {
        const candidate = stored.candidates.find((c) => c.id === id);
        if (!candidate) reasons.notFound += 1;
        else {
          stored.candidates = stored.candidates.filter((c) => c.id !== id);
          deleted += 1;
        }
      }
      if (!stored.candidates.length && stored.state === "preview") stored.state = "done";
      this.#audit(data, "scrape_candidates_deleted", { jobId, requested: wanted.length, deleted, ...reasons });
    });
    return {
      job: this.#jobView(this.data.jobs.find((j) => j.id === jobId)),
      requested: wanted.length,
      deleted,
      skipped: wanted.length - deleted,
      reasons,
    };
  }

  async scrapeValidate() {
    let invalid = 0;
    await this.#update((data) => {
      for (const lead of data.leads) {
        if (lead.deletedAt) continue;
        lead.validation = validateContact(lead, this.#now());
        const ok = leadHasContact(lead);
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
    const leadIds = this.#liveLeadIds(campaign.leadIds);
    const live = new Set(leadIds);
    const drafts = this.data.drafts.filter((d) => d.campaignId === campaign.id && live.has(d.leadId));
    const outbox = this.data.outbox.filter((o) => o.campaignId === campaign.id && live.has(o.leadId));
    return {
      ...campaign,
      leadIds,
      media: campaign.media ? { filename: campaign.media.filename, mimetype: campaign.media.mimetype } : null,
      stats: {
        recipients: leadIds.length,
        draftsPending: drafts.filter((d) => d.state === "pending_approval").length,
        queued: outbox.filter((o) => o.state === "queued").length,
        sent: outbox.filter((o) => o.state === "sent").length,
        failed: outbox.filter((o) => o.state === "failed").length,
        held: outbox.filter((o) => o.state === "held").length,
      },
    };
  }

  listCampaigns(includeDeleted = false) {
    return this.data.campaigns.filter((c) => includeDeleted || !c.deletedAt).map((c) => this.#campaignView(c));
  }

  async deleteCampaign(campaignId, { permanent = false, confirmName = "" } = {}) {
    const campaign = this.data.campaigns.find((c) => c.id === campaignId);
    if (!campaign) throw new Error("campaign_not_found");
    const liveLeadIds = new Set(this.#liveLeadIds(campaign.leadIds));
    const impact = {
      leads: liveLeadIds.size,
      drafts: this.data.drafts.filter((d) => d.campaignId === campaignId && liveLeadIds.has(d.leadId)).length,
      history: this.data.outbox.filter((o) => o.campaignId === campaignId && liveLeadIds.has(o.leadId)).length,
    };
    if (permanent) {
      if (!campaign.deletedAt) throw new Error("soft_delete_first");
      if (confirmName !== campaign.name) throw new Error("confirm_name_mismatch");
      await this.#update((data) => {
        data.campaigns = data.campaigns.filter((c) => c.id !== campaignId);
        data.drafts = data.drafts.filter((d) => d.campaignId !== campaignId);
        data.outbox = data.outbox.filter((o) => o.campaignId !== campaignId);
        for (const lead of data.leads) if (lead.campaignId === campaignId) lead.campaignId = null;
        this.#audit(data, "campaign_deleted_permanent", impact);
      });
      return { deleted: "permanent", impact };
    }
    await this.#update((data) => {
      const stored = data.campaigns.find((c) => c.id === campaignId);
      stored.deletedAt = this.#now();
      stored.state = "paused";
      for (const item of data.outbox.filter((o) => o.campaignId === campaignId && o.state === "queued"))
        item.state = "held";
      this.#audit(data, "campaign_deleted_soft", impact);
    });
    return { deleted: "soft", impact, restore: true };
  }

  async restoreCampaign(campaignId) {
    const campaign = this.data.campaigns.find((c) => c.id === campaignId);
    if (!campaign) throw new Error("campaign_not_found");
    await this.#update((data) => {
      const stored = data.campaigns.find((c) => c.id === campaignId);
      stored.deletedAt = null;
      stored.state = "paused";
      this.#audit(data, "campaign_restored", {});
    });
    return { restored: true };
  }

  async generateCampaignVariants({
    brief = "",
    count = null,
    variantCount = null,
    regenerateIndex = null,
    currentVariants = [],
  } = {}) {
    this.requireApprovedProject();
    const context = this.activeProjectContext();
    const cleanBrief = String(brief ?? "")
      .trim()
      .slice(0, 4000);
    if (!cleanBrief)
      throw Object.assign(new Error("campaign_brief_missing"), {
        plainMessage: "Isi brief untuk AI dulu.",
      });
    const wanted = Math.max(1, Math.min(5, Math.floor(Number(variantCount ?? count) || 5)));
    const index =
      regenerateIndex == null ? null : Math.max(0, Math.min(wanted - 1, Math.floor(Number(regenerateIndex) || 0)));
    const existing = (Array.isArray(currentVariants) ? currentVariants : [])
      .slice(0, wanted)
      .map((variant) => String(variant?.text ?? variant ?? "").trim())
      .filter(Boolean);
    const system =
      "Tulis varian pesan campaign Bahasa Indonesia yang sopan, singkat, jelas, tanpa klaim palsu, tanpa markdown. " +
      "Pakai placeholder {name} untuk nama penerima bila sapaan personal cocok. Jangan mengarang harga, diskon, stok, atau janji yang tidak ada di brief.";
    const projectContext = context
      ? `\n\nKonteks project yang disetujui:\nTujuan: ${context.summary.goal}\nSasaran: ${context.summary.audience}\nPenawaran: ${context.summary.offer}\nBatasan: ${context.summary.limits}\nBrief project: ${String(context.brief ?? "").slice(0, 1200)}\nPanduan skenario: ${context.scenarios.map((scenario) => `${scenario.label}: ${scenario.message} Pengaman: ${scenario.guardrail}`).join(" | ")}`
      : "";
    const prompt =
      index == null
        ? `Brief campaign dari user:\n${cleanBrief}${projectContext}\n\nBuat tepat ${wanted} varian pesan yang berbeda sudut kalimatnya. Balas hanya JSON valid bentuk {"variants":[${Array.from({ length: wanted }, () => '{"text":"..."}').join(",")}]}.`
        : `Brief campaign dari user:\n${cleanBrief}${projectContext}\n\nVarian lain yang sudah ada:\n${existing.map((text, i) => `${i + 1}. ${text}`).join("\n") || "-"}\n\nBuat satu varian pengganti untuk Varian ${index + 1}, berbeda dari varian lain. Balas hanya JSON valid bentuk {"text":"..."}.`;
    let result;
    try {
      result = await this.providerGenerate("campaign_variants", system, prompt, index == null ? 1800 : 500);
    } catch (error) {
      await this.#update((data) =>
        this.#audit(data, "campaign_variants_generation_failed", {
          error: error.message,
          regenerateIndex: index,
        }),
      ).catch(() => {});
      throw error;
    }
    let variants;
    try {
      variants =
        index == null ? parseCampaignVariants(result.text, wanted) : [parseCampaignVariant(result.text, index)];
    } catch (error) {
      await this.#update((data) =>
        this.#audit(data, "campaign_variants_generation_failed", {
          error: error.message,
          regenerateIndex: index,
        }),
      ).catch(() => {});
      throw Object.assign(error, {
        plainMessage:
          "AI belum memberi varian yang valid. Tidak ada varian yang dibuat. Coba lagi atau lanjut Tulis Pesan Manual.",
      });
    }
    await this.#update((data) =>
      this.#audit(data, "campaign_variants_generated", {
        count: variants.length,
        regenerateIndex: index,
        provider: result.provider,
        model: result.model,
      }),
    );
    return {
      variants,
      variantCount: wanted,
      provider: result.provider,
      model: result.model,
      brief: cleanBrief,
    };
  }

  #campaignDraft(input = {}) {
    const segment = input.segmentId ? this.data.segments.find((item) => item.id === input.segmentId) : null;
    const segmentIds = segment ? this.#segmentView(segment).leadIds : [];
    const ids = [...new Set(input.leadIds ?? segmentIds)].filter((id) =>
      this.data.leads.some((lead) => lead.id === id && !lead.deletedAt),
    );
    const message = normalizeCampaignMessage(input.message ?? {}, input.template ?? "");
    const followSteps = normalizeSequenceSteps(input.followSteps ?? []);
    const steps =
      input.message && message.selectedVariants.length
        ? normalizeSequenceSteps([
            {
              type: "message",
              text: message.selectedVariants[0].text,
              variants: message.selectedVariants,
            },
            ...followSteps,
          ])
        : normalizeSequenceSteps(input.steps ?? []);
    const channelAccount = this.accounts().find((account) => account.id === input.channel) ?? null;
    const channel = channelAccount?.channel ?? String(input.channel ?? "whatsapp");
    return { segment, ids, message, steps, channel, channelAccount };
  }

  previewCampaign(input = {}) {
    const draft = this.#campaignDraft(input);
    const leads = draft.ids.map((id) => this.data.leads.find((lead) => lead.id === id)).filter(Boolean);
    const eligible = leads.filter(
      (lead) => !["blokir", "tidak_valid"].includes(lead.stage) && leadHasContact(lead) && !this.#isSuppressed(lead),
    );
    const sample = eligible[0] ?? leads[0] ?? null;
    const maskName = (name) => {
      const clean = String(name ?? "").trim();
      return clean ? `${clean.slice(0, 1)}***` : "Bapak/Ibu";
    };
    const maskContact = (lead) => {
      if (!lead) return "-";
      if (lead.phone) {
        const digits = String(lead.phone).replace(/\D/g, "");
        return digits.length > 7 ? `+${digits.slice(0, 3)}•••${digits.slice(-4)}` : "Nomor tersamar";
      }
      return lead.email ? maskEmail(lead.email) : "-";
    };
    const link = String(input.link ?? "").trim();
    const mediaName = String(input.media?.filename ?? "").trim();
    const errors = [];
    if (!String(input.name ?? "").trim()) errors.push("Isi Nama Campaign dulu.");
    if (!draft.segment && !input.leadIds?.length) errors.push("Pilih database penerima dulu.");
    if (!leads.length) errors.push("Database penerima masih kosong.");
    if (!eligible.length) errors.push("Tidak ada penerima layak kirim. Periksa kontak, status Blokir, dan opt-out.");
    if (!draft.channelAccount?.connected) errors.push("Channel pengirim belum terhubung.");
    if (draft.message.mode === "ai" && !draft.message.brief) errors.push("Isi brief untuk AI dulu.");
    if (draft.message.mode === "ai" && draft.message.variants.length !== draft.message.variantCount)
      errors.push(`Generate ${draft.message.variantCount} varian dulu.`);
    if (!draft.message.selectedVariants.length)
      errors.push(draft.message.mode === "ai" ? "Pilih minimal satu varian pesan." : "Tulis pesan manual dulu.");
    if (link && !/^https?:\/\/\S+$/i.test(link)) errors.push("Link harus diawali http:// atau https://.");
    const lintWarnings = [];
    const renderedVariants = draft.message.selectedVariants.map(
      (variant) =>
        this.#render(variant.text, sample ?? { name: "Bapak/Ibu", city: "", category: "" }) + (link ? `\n${link}` : ""),
    );
    for (const [index, text] of renderedVariants.entries()) {
      const lint = lintMessage(text, { allowedHosts: this.#allowedHosts(link) });
      for (const issue of lint.blocked) errors.push(`Varian ${index + 1}: ${issue.plain}`);
      for (const issue of lint.warnings) lintWarnings.push(`Varian ${index + 1}: ${issue.plain}`);
      const risk = assessRiskText(text, { allowedHosts: this.#allowedHosts(link) });
      for (const issue of risk.reasons) {
        if (["money_transfer", "instruction_quote"].includes(issue.code))
          errors.push(`Varian ${index + 1}: ${issue.plain}`);
        else
          lintWarnings.push(`Varian ${index + 1}: ${issue.plain} Draf seperti ini ditahan untuk Anda periksa di Chat.`);
      }
    }
    for (const issue of lintVariants(renderedVariants).blocked) errors.push(issue.plain);
    const queue = this.queueSettings();
    const schedule = draft.steps.map((step, index) => ({
      stepIndex: index,
      type: step.type,
      label:
        step.type === "wait"
          ? `Tunggu ${step.waitDays} hari${step.waitHours ? ` ${step.waitHours} jam` : ""}`
          : step.type === "task"
            ? `Tugas: ${step.taskTitle}`
            : index === 0
              ? "Pesan pertama sesudah persetujuan batch pertama"
              : `Pesan berikutnya: ${step.text}`,
    }));
    const preview = {
      valid: errors.length === 0,
      errors,
      name: String(input.name ?? "").trim(),
      mode: draft.message.mode,
      brief: draft.message.brief,
      channel: draft.channel,
      channelLabel: draft.channelAccount
        ? `${draft.channelAccount.name} — ${draft.channelAccount.label}`
        : draft.channel,
      databaseName: draft.segment?.name ?? "Penerima terpilih",
      recipientCount: leads.length,
      eligibleCount: eligible.length,
      excludedCount: Math.max(0, leads.length - eligible.length),
      sampleRecipient: sample ? { name: maskName(sample.name), contact: maskContact(sample) } : null,
      variants: draft.message.selectedVariants.map((variant) => ({
        id: variant.id,
        label: variant.label,
        text:
          this.#render(variant.text, sample ?? { name: "Bapak/Ibu", city: "", category: "" }) +
          (link ? `\n${link}` : ""),
      })),
      link,
      lintWarnings,
      media: mediaName ? { filename: mediaName } : null,
      schedule,
      project: (() => {
        const context = this.activeProjectContext();
        return context ? { id: context.id, name: context.name, goal: context.goal, summary: context.summary } : null;
      })(),
      guardrails: [
        "Batch pertama selalu menunggu persetujuan manusia sebelum terkirim.",
        "Lead Blokir dan opt-out tidak dikirimi.",
        `Jam tenang ${queue.quietStart.replace(":", ".")} sampai ${queue.quietEnd.replace(":", ".")} WIB.`,
        `Interval antar pesan ${queue.intervalMinSeconds} sampai ${queue.intervalMaxSeconds} detik.`,
        this.data.killSwitch ? "Jeda semua pengiriman sedang aktif." : "Jeda semua pengiriman mati.",
      ],
    };
    preview.hash = campaignPreviewHash({
      name: preview.name,
      segmentId: input.segmentId ?? null,
      leadIds: draft.ids,
      channel: input.channel ?? draft.channel,
      message: draft.message,
      link,
      mediaName,
      steps: draft.steps,
      autoSendApproved: Boolean(input.autoSendApproved),
      recipientCount: preview.recipientCount,
      eligibleCount: preview.eligibleCount,
      project: preview.project,
      projectRevision: this.activeProjectContext()?.revisionNumber ?? null,
    });
    return preview;
  }

  async createCampaign({
    name,
    segmentId = null,
    leadIds = null,
    channel = "whatsapp",
    template = "",
    link = "",
    media = null,
    steps = null,
    followSteps = null,
    autoSendApproved = false,
    message = null,
    previewHash = "",
  }) {
    const project = this.requireApprovedProject();
    const draft = this.#campaignDraft({
      name,
      segmentId,
      leadIds,
      channel,
      template,
      link,
      media,
      steps,
      followSteps,
      autoSendApproved,
      message,
    });
    const ids = draft.ids;
    if (ids.length > 5000) throw new Error("bulk_too_many");
    let approvedPreview = null;
    if (message) {
      const preview = this.previewCampaign({
        name,
        segmentId,
        leadIds,
        channel,
        template,
        link,
        media,
        steps,
        followSteps,
        autoSendApproved,
        message,
      });
      if (!preview.valid)
        throw Object.assign(new Error("campaign_preview_invalid"), {
          plainMessage: preview.errors[0] ?? "Preview campaign belum valid.",
        });
      if (!previewHash || previewHash !== preview.hash)
        throw Object.assign(new Error("campaign_preview_required"), {
          plainMessage: "Lihat preview terbaru lalu tekan Setujui dan jalankan campaign.",
        });
      approvedPreview = { ...preview, approvedAt: this.#now() };
    }
    if (!message) {
      const sampleText =
        this.#render(draft.message.selectedVariants[0]?.text ?? String(template), {
          name: "Bapak/Ibu",
          city: "",
          category: "",
        }) + (link ? `\n${link}` : "");
      const guard = this.#guardText(sampleText, null, this.#allowedHosts(link));
      const issue =
        guard.lint.blocked[0] ??
        guard.risk.reasons.find((item) => ["money_transfer", "instruction_quote"].includes(item.code));
      if (issue) throw Object.assign(new Error("campaign_lint_blocked"), { plainMessage: issue.plain });
    }
    const normalizedSteps = draft.steps;
    const campaign = {
      id: randomUUID(),
      projectId: project.id,
      projectRevision: project.revisionNumber ?? 0,
      name: String(name ?? "Campaign"),
      segmentId,
      leadIds: [...ids],
      channel: draft.channel,
      channelAccountId: draft.channelAccount?.id ?? null,
      template: draft.message.selectedVariants[0]?.text ?? String(template),
      message: message ? draft.message : null,
      preview: approvedPreview,
      link: String(link ?? ""),
      media:
        media && media.dataBase64
          ? {
              filename: String(media.filename ?? "media"),
              mimetype: String(media.mimetype ?? "image/jpeg"),
              dataBase64: String(media.dataBase64).slice(0, 3_000_000),
            }
          : null,
      steps: normalizedSteps,
      autoSendApproved: Boolean(autoSendApproved),
      state: "draft",
      firstBatchApproved: false,
      createdAt: this.#now(),
    };
    await this.#update((data) => {
      data.campaigns.push(campaign);
      for (const lead of data.leads) if (ids.includes(lead.id)) lead.campaignId = campaign.id;
      this.#audit(data, "campaign_created", {
        recipients: ids.length,
        mode: draft.message.mode,
        brief: draft.message.brief || null,
        selectedVariantIds: draft.message.selectedVariantIds,
        previewHash: approvedPreview?.hash ?? null,
        previewApprovedAt: approvedPreview?.approvedAt ?? null,
      });
    });
    return this.#campaignView(campaign);
  }

  #sentToday(channel) {
    const wibNow = this.#now() + 7 * 3600_000;
    const dayStart = Math.floor(wibNow / 86_400_000) * 86_400_000 - 7 * 3600_000;
    return this.data.outbox.filter(
      (item) => item.channel === channel && item.state === "sent" && (item.sentAt ?? 0) >= dayStart,
    ).length;
  }

  #channelHealth(channel) {
    const since = this.#now() - 7 * 86_400_000;
    const rows = this.data.outbox.filter(
      (item) =>
        item.channel === channel &&
        ["sent", "failed"].includes(item.state) &&
        (item.sentAt ?? item.createdAt ?? 0) >= since,
    );
    const stopped = (this.data.replyEvents ?? []).filter(
      (event) => event.channel === channel && event.class === "berhenti" && event.at >= since,
    ).length;
    return channelHealth({
      sent: rows.filter((item) => item.state === "sent").length,
      failed: rows.filter((item) => item.state === "failed").length,
      stopped,
    });
  }

  channelHealthView() {
    return Object.fromEntries(
      CHANNEL_DEFS.map((def) => [
        def.id,
        {
          ...this.#channelHealth(def.id),
          sentToday: this.#sentToday(def.id),
          dailyCap: this.queueSettings().dailyCapPerChannel,
        },
      ]),
    );
  }

  #enrollCampaign(data, campaign, onlyLeadIds = null) {
    this.#ensureWorkflowData(data);
    let enrolled = 0;
    for (const leadId of onlyLeadIds ?? campaign.leadIds) {
      if (data.enrollments.some((item) => item.campaignId === campaign.id && item.leadId === leadId)) continue;
      const lead = data.leads.find((item) => item.id === leadId);
      if (!lead || lead.deletedAt || ["blokir", "tidak_valid"].includes(lead.stage) || !leadHasContact(lead)) continue;
      if (this.#isSuppressed(lead, data)) continue;
      data.enrollments.push({
        id: randomUUID(),
        campaignId: campaign.id,
        leadId,
        stepIndex: 0,
        state: "active",
        nextAt: this.#now(),
        history: [{ event: "entered", at: this.#now() }],
        createdAt: this.#now(),
      });
      enrolled += 1;
    }
    return enrolled;
  }

  /** Advance due sequence enrollments. Drafts never send by themselves:
   * first message needs first-batch approval, later steps need the
   * auto-send rule the user approved inside this workflow. */
  #processEnrollments(data, campaignId = null) {
    this.#ensureWorkflowData(data);
    // Sequence queueing is mass sending: locked until plan approved.
    if (!this.#activeProject(data)?.approved) return { drafted: 0, queued: 0, tasks: 0 };
    const batchSize = Number(data.settings.queue.batchSize ?? 20);
    let drafted = 0;
    let queued = 0;
    let tasks = 0;
    const orderedEnrollments = [...data.enrollments].sort((a, b) => {
      const leadA = data.leads.find((item) => item.id === a.leadId);
      const leadB = data.leads.find((item) => item.id === b.leadId);
      return (leadB?.lastReplyAt ?? 0) - (leadA?.lastReplyAt ?? 0);
    });
    for (const enrollment of orderedEnrollments) {
      if (campaignId && enrollment.campaignId !== campaignId) continue;
      if (!["active", "waiting"].includes(enrollment.state)) continue;
      if (enrollment.nextAt && enrollment.nextAt > this.#now()) continue;
      const campaign = data.campaigns.find((item) => item.id === enrollment.campaignId);
      if (!campaign || campaign.deletedAt || !["running", "awaiting_approval"].includes(campaign.state)) continue;
      const lead = data.leads.find((item) => item.id === enrollment.leadId);
      if (!lead || lead.deletedAt || ["blokir", "tidak_valid"].includes(lead.stage) || this.#isSuppressed(lead, data)) {
        enrollment.state = lead?.stage === "blokir" ? "stopped_optout" : "done";
        continue;
      }
      if (lead.lastReplyAt && lead.lastReplyAt > (lead.lastSentAt ?? 0) && enrollment.stepIndex > 0) {
        enrollment.state = "stopped_reply";
        continue;
      }
      let guard = 0;
      while (guard++ < 10) {
        const step = (campaign.steps ?? [])[enrollment.stepIndex];
        if (!step) {
          enrollment.state = "done";
          enrollment.nextAt = null;
          break;
        }
        if (step.type === "wait") {
          enrollment.stepIndex += 1;
          enrollment.state = "waiting";
          enrollment.nextAt = this.#now() + (step.waitDays * 24 + step.waitHours) * 3600_000;
          enrollment.history.push({
            event: "waiting",
            stepIndex: enrollment.stepIndex - 1,
            at: this.#now(),
            nextAt: enrollment.nextAt,
          });
          break;
        }
        if (step.type === "task") {
          this.#createTask(data, {
            leadId: lead.id,
            title: step.taskTitle,
            source: "sequence",
            enrollmentId: enrollment.id,
            stepIndex: enrollment.stepIndex,
          });
          enrollment.state = "task_pending";
          enrollment.history.push({ event: "task_created", stepIndex: enrollment.stepIndex, at: this.#now() });
          tasks += 1;
          break;
        }
        const stepVariants = Array.isArray(step.variants) ? step.variants.filter((item) => item.text) : [];
        const variantIndex = stepVariants.length
          ? assignVariantIndex(campaign.id, lead.id, step.id, stepVariants.length)
          : null;
        const variant =
          variantIndex == null
            ? assignVariant(campaign.id, lead.id, step.id, Boolean(step.variantB))
            : stepVariants[variantIndex].label;
        const template =
          variantIndex == null ? (variant === "B" ? step.variantB : step.text) : stepVariants[variantIndex].text;
        const text = this.#render(template, lead) + (campaign.link ? `\n${campaign.link}` : "");
        const channel = step.channel || campaign.channel;
        const firstMessage =
          enrollment.stepIndex === 0 ||
          !(campaign.steps ?? []).slice(0, enrollment.stepIndex).some((item) => item.type === "message");
        const guard = this.#guardText(text, lead, this.#allowedHosts(campaign.link));
        const guardHeld = !guard.lint.ok || guard.risk.risky;
        const needsDraft =
          (firstMessage && !campaign.firstBatchApproved) || (!firstMessage && !campaign.autoSendApproved) || guardHeld;
        if (needsDraft) {
          const pendingFirst = data.drafts.filter(
            (draft) => draft.campaignId === campaign.id && draft.state === "pending_approval" && draft.stepIndex === 0,
          ).length;
          if (firstMessage && !campaign.firstBatchApproved && !guardHeld && pendingFirst >= batchSize) {
            enrollment.state = "waiting";
            enrollment.nextAt = null;
            break;
          }
          if (
            !data.drafts.some(
              (draft) =>
                draft.enrollmentId === enrollment.id &&
                draft.stepIndex === enrollment.stepIndex &&
                draft.state === "pending_approval",
            )
          ) {
            data.drafts.push({
              id: randomUUID(),
              campaignId: campaign.id,
              leadId: lead.id,
              channel,
              text,
              variant,
              stepIndex: enrollment.stepIndex,
              enrollmentId: enrollment.id,
              state: "pending_approval",
              lint: guard.lint,
              risk: guard.risk,
              heldReason: guardHeld ? "guard" : null,
              createdAt: this.#now(),
            });
            drafted += 1;
          }
          enrollment.state = "draft_pending";
          enrollment.history.push({
            event: "draft_created",
            stepIndex: enrollment.stepIndex,
            variant,
            at: this.#now(),
          });
          break;
        }
        if (
          !data.outbox.some(
            (item) =>
              item.enrollmentId === enrollment.id &&
              item.stepIndex === enrollment.stepIndex &&
              ["queued", "sending", "sent"].includes(item.state),
          )
        ) {
          data.outbox.push({
            id: randomUUID(),
            campaignId: campaign.id,
            leadId: lead.id,
            channel,
            text,
            variant,
            stepIndex: enrollment.stepIndex,
            enrollmentId: enrollment.id,
            state: "queued",
            reason: null,
            createdAt: this.#now(),
          });
          queued += 1;
        }
        enrollment.history.push({ event: "queued", stepIndex: enrollment.stepIndex, variant, at: this.#now() });
        enrollment.stepIndex += 1;
        enrollment.state = "active";
        enrollment.nextAt = this.#now();
      }
    }
    return { drafted, queued, tasks };
  }

  /** Single send gate. Fail closed, in order. */
  canSend(lead, campaign) {
    if (this.data.killSwitch) return { ok: false, reason: "kill_switch" };
    if (!lead) return { ok: false, reason: "lead_not_found" };
    if (lead.deletedAt) return { ok: false, reason: "lead_deleted" };
    if (lead.stage === "blokir" || lead.stage === "tidak_valid") return { ok: false, reason: `stage_${lead.stage}` };
    if (!leadHasContact(lead)) return { ok: false, reason: "no_contact" };
    const validation = validationState(lead, this.#now());
    if (validation.blocksSend)
      return {
        ok: false,
        reason: validation.state === "stale" ? "contact_validation_stale" : "contact_validation_invalid",
      };
    if (this.#isSuppressed(lead)) return { ok: false, reason: "opt_out" };
    if (lead.paidAt && !campaign?.direct) return { ok: false, reason: "already_paid" };
    const queue = this.queueStatus();
    if (queue.quietHours) return { ok: false, reason: "quiet_hours" };
    if (!queue.inWorkHours) return { ok: false, reason: "outside_work_hours" };
    if (campaign && !campaign.firstBatchApproved) return { ok: false, reason: "first_batch_not_approved" };
    const channel = campaign?.channel ?? "whatsapp";
    if (!campaign?.direct && lead.lastReplyAt && lead.lastReplyAt > (lead.lastSentAt ?? 0))
      return { ok: false, reason: "already_replied" };
    const health = this.#channelHealth(channel);
    if (health.state === "jeda") return { ok: false, reason: "channel_health_pause" };
    const cap = Math.max(1, Math.floor(this.queueSettings().dailyCapPerChannel * health.capFactor));
    if (this.#sentToday(channel) >= cap)
      return { ok: false, reason: health.state === "waspada" ? "channel_health_slow" : "daily_cap" };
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
    this.requireApprovedProject();
    const campaign = this.data.campaigns.find((c) => c.id === campaignId);
    if (!campaign) throw new Error("campaign_not_found");
    if (this.data.killSwitch) throw new Error("kill_switch_active");
    if ((campaign.steps ?? []).length) {
      let result = { drafted: 0, queued: 0, tasks: 0 };
      let enrolled = 0;
      await this.#update((data) => {
        const stored = data.campaigns.find((item) => item.id === campaignId);
        stored.state = stored.firstBatchApproved ? "running" : "awaiting_approval";
        enrolled = this.#enrollCampaign(data, stored);
        result = this.#processEnrollments(data, campaignId);
        this.#audit(data, "campaign_run", { sequence: true, enrolled, ...result });
      });
      return {
        campaign: this.#campaignView(this.data.campaigns.find((item) => item.id === campaignId)),
        enrolled,
        drafted: result.drafted,
        queued: result.queued,
        tasks: result.tasks,
      };
    }
    const batchSize = Number(this.data.settings.queue.batchSize ?? 20);
    let drafted = 0;
    let queued = 0;
    const aiTexts = new Map();
    if (!String(campaign.template || "").trim() && this.providerStatus().configured) {
      const already = new Set([
        ...this.data.drafts.filter((d) => d.campaignId === campaignId).map((d) => d.leadId),
        ...this.data.outbox.filter((o) => o.campaignId === campaignId).map((o) => o.leadId),
      ]);
      const pending = campaign.leadIds.filter((id) => !already.has(id));
      const targets = campaign.firstBatchApproved ? pending : pending.slice(0, batchSize);
      for (const leadId of targets) {
        const lead = this.data.leads.find((item) => item.id === leadId);
        if (!lead || lead.deletedAt || lead.stage === "blokir" || lead.stage === "tidak_valid" || !leadHasContact(lead))
          continue;
        const result = await this.providerGenerate(
          "campaign_draft",
          "Tulis pesan WhatsApp singkat Bahasa Indonesia, sopan, satu ajakan jelas, tanpa klaim palsu, tanpa markdown.",
          `Campaign: ${campaign.name}
Lead: ${lead.name || "Bapak/Ibu"}, kota ${lead.city || "-"}, kategori ${lead.category || "-"}, tahap ${lead.stage}.`,
          220,
        );
        aiTexts.set(leadId, result.text);
      }
    }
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
          if (
            !lead ||
            lead.deletedAt ||
            lead.stage === "blokir" ||
            lead.stage === "tidak_valid" ||
            !leadHasContact(lead)
          )
            continue;
          const text =
            (aiTexts.get(leadId) ?? this.#render(stored.template, lead)) + (stored.link ? `\n${stored.link}` : "");
          const guard = this.#guardText(text, lead, this.#allowedHosts(stored.link));
          data.drafts.push({
            id: randomUUID(),
            campaignId,
            leadId,
            channel: stored.channel,
            text,
            lint: guard.lint,
            risk: guard.risk,
            heldReason: !guard.lint.ok || guard.risk.risky ? "guard" : null,
            state: "pending_approval",
            createdAt: this.#now(),
          });
          drafted += 1;
        }
        stored.state = "awaiting_approval";
      } else {
        for (const leadId of pending) {
          const lead = data.leads.find((l) => l.id === leadId);
          if (
            !lead ||
            lead.deletedAt ||
            lead.stage === "blokir" ||
            lead.stage === "tidak_valid" ||
            !leadHasContact(lead)
          )
            continue;
          const text =
            (aiTexts.get(leadId) ?? this.#render(stored.template, lead)) + (stored.link ? `\n${stored.link}` : "");
          const guard = this.#guardText(text, lead, this.#allowedHosts(stored.link));
          if (!guard.lint.ok || guard.risk.risky) {
            data.drafts.push({
              id: randomUUID(),
              campaignId,
              leadId,
              channel: stored.channel,
              text,
              lint: guard.lint,
              risk: guard.risk,
              heldReason: "guard",
              state: "pending_approval",
              createdAt: this.#now(),
            });
            drafted += 1;
            continue;
          }
          data.outbox.push({
            id: randomUUID(),
            campaignId,
            leadId,
            channel: stored.channel,
            text,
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
    const name = isGenericContactName(lead?.name) ? "Bapak/Ibu" : lead.name;
    return String(template || "Halo {name}, kami ingin memperkenalkan layanan kami.")
      .replaceAll("{name}", name)
      .replaceAll("{city}", lead.city || "")
      .replaceAll("{category}", lead.category || "");
  }

  /** Deterministic pre-send lint plus risk hold. Allowed hosts are the
   * campaign link host the user approved in preview, nothing else. */
  #configuredLinkHosts() {
    const cfg = this.#followupConfig(this.data);
    const hosts = [];
    const add = (value) => {
      try {
        const url = new URL(String(value ?? ""));
        if (url.protocol === "https:") hosts.push(url.hostname.replace(/^www\./, ""));
      } catch {}
    };
    add(cfg.payment.qris);
    for (const entry of Object.values(cfg.patterns ?? {})) add(entry.link);
    return hosts;
  }

  #guardText(text, lead = null, allowedHosts = [], officialPaymentText = null) {
    allowedHosts = [...allowedHosts, ...this.#configuredLinkHosts()];
    const risk = assessRiskText(String(text ?? ""), { ownPhone: lead?.phone ?? "", allowedHosts });
    // Draf resmi dari setting dikecualikan dari tahan transfer hanya bila
    // teksnya persis teks resmi saat ini. Suntingan manusia kembali ke
    // pemeriksaan penuh. Persetujuan manusia tetap wajib.
    if (officialPaymentText && String(text ?? "") === officialPaymentText) {
      risk.reasons = risk.reasons.filter(
        (item) => !["money_transfer", "foreign_phone", "foreign_link"].includes(item.code),
      );
      risk.risky = risk.reasons.length > 0;
    }
    return { lint: lintMessage(String(text ?? ""), { allowedHosts }), risk };
  }

  #officialPaymentText(data, lead) {
    return buildPaymentText(this.#followupConfig(data), this.#leadDisplayName(lead), lead);
  }

  #allowedHosts(link) {
    try {
      return link ? [new URL(link).hostname] : [];
    } catch {
      return [];
    }
  }

  async approveFirstBatch(campaignId, { viaUi } = {}) {
    this.requireApprovedProject();
    if (!viaUi) throw new Error("first_batch_approval_ui_only");
    let approved = 0;
    let heldGuard = 0;
    await this.#update((data) => {
      const campaign = data.campaigns.find((c) => c.id === campaignId);
      if (!campaign) throw new Error("campaign_not_found");
      campaign.firstBatchApproved = true;
      campaign.state = "running";
      for (const draft of data.drafts.filter((d) => d.campaignId === campaignId && d.state === "pending_approval")) {
        const lead = data.leads.find((item) => item.id === draft.leadId);
        const guard = this.#guardText(draft.text, lead, this.#allowedHosts(campaign.link));
        draft.lint = guard.lint;
        draft.risk = guard.risk;
        if (!guard.lint.ok || guard.risk.risky) {
          draft.heldReason = "guard";
          heldGuard += 1;
          continue;
        }
        draft.state = "approved";
        data.outbox.push({
          id: randomUUID(),
          campaignId,
          leadId: draft.leadId,
          channel: draft.channel,
          text: draft.text,
          variant: draft.variant ?? "A",
          stepIndex: draft.stepIndex ?? 0,
          enrollmentId: draft.enrollmentId ?? null,
          state: "queued",
          reason: null,
          createdAt: this.#now(),
        });
        const enrollment = data.enrollments.find((item) => item.id === draft.enrollmentId);
        if (enrollment && enrollment.state === "draft_pending") {
          enrollment.stepIndex = (draft.stepIndex ?? 0) + 1;
          enrollment.state = "active";
          enrollment.nextAt = this.#now();
        }
        approved += 1;
      }
      this.#audit(data, "first_batch_approved", { approved });
    });
    // Queue the rest now that the first batch is approved.
    const rest = await this.runCampaign(campaignId);
    return { approved, heldGuard, queuedRest: rest.queued, campaign: rest.campaign };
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
      this.#audit(data, on ? "kill_switch_on" : "kill_switch_off", {
        label: on ? "Stop Sending aktif" : "Stop Sending mati",
      });
    });
    return { killSwitch: this.data.killSwitch };
  }

  // ---- Chat / drafts / memory ----------------------------------------------
  inbox() {
    const unreplied = [];
    for (const thread of this.data.threads) {
      const lead = this.data.leads.find((l) => l.id === thread.leadId);
      if (!lead || lead.deletedAt) continue;
      const inbound = thread.messages.filter((m) => m.direction === "in");
      if (!inbound.length) continue;
      const lastIn = inbound[inbound.length - 1];
      const repliedAfter = thread.messages.some((m) => m.direction === "out" && m.at > lastIn.at);
      const approvedAfter = this.data.outbox.some(
        (o) =>
          o.leadId === lead.id &&
          ["queued", "sent"].includes(o.state) &&
          Number(o.createdAt ?? 0) >= Number(lastIn.at ?? 0),
      );
      if (repliedAfter || approvedAfter) continue;
      const event = [...(this.data.replyEvents ?? [])].reverse().find((e) => e.leadId === lead.id);
      unreplied.push({
        leadId: lead.id,
        name: lead.name ?? lead.phone ?? "Lead",
        stage: lead.stage,
        snippet: String(lastIn.text ?? "").slice(0, 160),
        at: lastIn.at,
        channel: lastIn.channel ?? thread.channel ?? "whatsapp",
        classification: event?.classification ?? null,
        riskReasons: lead.needsTakeover?.reasons ?? [],
        needsAttention: lead.stage === "blokir" || event?.classification === "berhenti" || Boolean(lead.needsTakeover),
      });
    }
    unreplied.sort((a, b) => String(b.at).localeCompare(String(a.at)));
    return {
      unreplied,
      funnel: this.dashboard().funnel,
      threads: this.data.threads
        .filter((thread) => this.data.leads.some((lead) => lead.id === thread.leadId && !lead.deletedAt))
        .map((thread) => ({
          ...thread,
          lead: this.data.leads.find((l) => l.id === thread.leadId) ?? null,
        })),
      draftsPending: this.#pendingDrafts().map((d) => ({
        ...d,
        lead: this.data.leads.find((l) => l.id === d.leadId) ?? null,
      })),
      campaigns: this.data.campaigns.filter((c) => !c.deletedAt).map((c) => ({ id: c.id, name: c.name })),
      leads: this.data.leads
        .filter((l) => !l.deletedAt)
        .slice(0, 500)
        .map((l) => ({
          ...l,
          scoreDetail: l.scoreDetail ?? this.#scoreDetail(l),
          invalidReasons:
            l.stage === "tidak_valid" || l.stage === "blokir"
              ? invalidReasons(l, { suppressed: this.#isSuppressed(l) })
              : [],
        })),
      killSwitch: this.data.killSwitch,
      quietHours: this.queueStatus().quietHours,
      queueStatus: this.queueStatus(),
      channels: this.channelStatus(),
    };
  }

  async draftFollowup(leadId, text = null, channel = "whatsapp") {
    const context = this.activeProjectContext();
    const lead = this.data.leads.find((l) => l.id === leadId);
    if (!lead) throw new Error("lead_not_found");
    let generated = null;
    if (!String(text || "").trim() && this.providerStatus().configured) {
      const thread = this.data.threads.filter((item) => item.leadId === leadId).slice(-3);
      generated = await this.providerGenerate(
        "chat_draft",
        "Tulis draf balasan WhatsApp singkat Bahasa Indonesia, sopan, membantu, satu ajakan jelas, tanpa klaim palsu, tanpa markdown.",
        `Lead: ${lead.name || "Bapak/Ibu"}, kota ${lead.city || "-"}, kategori ${lead.category || "-"}, tahap ${lead.stage}.\nKonteks project: tujuan ${context?.summary.goal ?? "-"} Penawaran ${context?.summary.offer ?? "-"} Batasan ${context?.summary.limits ?? "-"}
Percakapan terakhir: ${JSON.stringify(thread.map((item) => item.messages?.slice(-5) ?? []))}`,
        260,
      );
      text = generated.text;
    }
    const cfg = this.#followupConfig();
    const patternKey = lead.paidAt || lead.closingAt ? "menang" : lead.stage;
    const draftText =
      text ||
      (context?.summary.offer
        ? this.#render(`Halo {name}, ${context.summary.offer} Boleh saya kirim detailnya?`, lead)
        : renderChatPattern(cfg, patternKey, lead)) ||
      this.#render("Halo {name}, terima kasih sudah membalas. Boleh saya kirim detail langkah berikutnya?", lead);
    const guard = this.#guardText(draftText, lead);
    const draft = {
      id: randomUUID(),
      campaignId: null,
      projectId: context?.id ?? null,
      leadId,
      channel,
      lint: guard.lint,
      risk: guard.risk,
      heldReason: !guard.lint.ok || guard.risk.risky ? "guard" : null,
      text: draftText,
      state: "pending_approval",
      createdAt: this.#now(),
      provider: generated?.provider ?? null,
      model: generated?.model ?? null,
    };
    await this.#update((data) => data.drafts.push(draft));
    return draft;
  }

  listDrafts(state = null) {
    return this.data.drafts.filter((d) => !state || d.state === state);
  }

  async decideDraft(draftId, approve, { viaUi } = {}) {
    if (!viaUi) throw new Error("draft_approval_ui_only");
    const existingDraft = this.data.drafts.find((d) => d.id === draftId);
    if (approve && existingDraft) {
      const lead = this.data.leads.find((item) => item.id === existingDraft.leadId);
      const campaign = this.data.campaigns.find((item) => item.id === existingDraft.campaignId);
      const guard = this.#guardText(
        existingDraft.text,
        lead,
        this.#allowedHosts(campaign?.link),
        existingDraft.origin === "official_payment" ? this.#officialPaymentText(this.data, lead) : null,
      );
      if (!guard.lint.ok)
        throw Object.assign(new Error("draft_lint_blocked"), { plainMessage: guard.lint.blocked[0].plain });
    }
    if (approve && existingDraft?.campaignId) this.requireApprovedProject();
    let draft = null;
    await this.#update((data) => {
      draft = data.drafts.find((d) => d.id === draftId) ?? null;
      if (!draft) return;
      draft.state = approve ? "approved" : "discarded";
      const enrollment = data.enrollments.find((item) => item.id === draft.enrollmentId);
      if (approve) {
        data.outbox.push({
          id: randomUUID(),
          campaignId: draft.campaignId,
          leadId: draft.leadId,
          channel: draft.channel,
          text: draft.text,
          variant: draft.variant ?? "A",
          stepIndex: draft.stepIndex ?? 0,
          enrollmentId: draft.enrollmentId ?? null,
          origin: draft.origin ?? null,
          state: "queued",
          reason: null,
          humanApproved: true,
          createdAt: this.#now(),
        });
        if (enrollment && enrollment.state === "draft_pending") {
          enrollment.stepIndex = (draft.stepIndex ?? 0) + 1;
          enrollment.state = "active";
          enrollment.nextAt = this.#now();
          const campaign = data.campaigns.find((item) => item.id === draft.campaignId);
          if (campaign && campaign.state === "awaiting_approval") campaign.state = "running";
          this.#processEnrollments(data, draft.campaignId);
        }
      } else if (enrollment && enrollment.state === "draft_pending") {
        enrollment.state = "held";
        enrollment.history.push({ event: "draft_discarded", stepIndex: draft.stepIndex ?? 0, at: this.#now() });
      }
      this.#audit(data, approve ? "draft_approved" : "draft_discarded", { draftId });
    });
    if (!draft) throw new Error("draft_not_found");
    return draft;
  }

  #addOptout(data, lead, reason) {
    this.#ensureWorkflowData(data);
    const keys = leadContactKeys(lead);
    if (
      keys.length &&
      !data.optouts.some(
        (entry) => (entry.keys ?? []).some((key) => keys.includes(key)) || (entry.phone && entry.phone === lead.phone),
      )
    )
      data.optouts.push({ phone: lead.phone || null, keys, leadId: lead.id, reason, at: this.#now() });
    for (const item of data.outbox.filter((o) => o.leadId === lead.id && o.state === "queued")) {
      item.state = "held";
      item.reason = "opt_out";
    }
    for (const draft of data.drafts.filter((d) => d.leadId === lead.id && d.state === "pending_approval"))
      draft.state = "discarded";
    for (const enrollment of data.enrollments.filter(
      (item) => item.leadId === lead.id && ["active", "waiting", "task_pending", "draft_pending"].includes(item.state),
    )) {
      enrollment.state = "stopped_optout";
      enrollment.history.push({ event: "stopped_optout", at: this.#now() });
    }
  }

  /** Inbound message: classify, stop sequence, funnel, follow-up task.
   * Rules decide. The configured provider only helps when rules say
   * tidak_jelas, and its answer must be one known class. */
  async logReply(leadId, text, channel = "whatsapp") {
    const existing = this.data.leads.find((lead) => lead.id === leadId);
    if (!existing) throw new Error("lead_not_found");
    let classification = classifyReply(text);
    if (classification.class === "tidak_jelas" && this.providerStatus().configured) {
      try {
        const result = await this.providerGenerate(
          "reply_classification",
          'Klasifikasikan balasan lead Bahasa Indonesia. Jawab hanya JSON {"class":"minat|tidak_minat|berhenti|tanya_harga|jadwal|tunda|tidak_jelas"}.',
          String(text).slice(0, 1000),
          120,
        );
        const parsed = JSON.parse(result.text.replaceAll("```json", "").replaceAll("```", "").trim());
        if (REPLY_CLASS_LABELS[parsed.class])
          classification = {
            ...classification,
            class: parsed.class,
            label: REPLY_CLASS_LABELS[parsed.class],
            method: "model",
            confidence: 0.6,
          };
      } catch {
        // Rule result stands. A provider failure never blocks a reply.
      }
    }
    const risk = assessRiskText(String(text), { ownPhone: existing.phone ?? "" });
    let thread = null;
    let task = null;
    await this.#update((data) => {
      this.#ensureWorkflowData(data);
      const lead = data.leads.find((item) => item.id === leadId);
      if (risk.risky) {
        lead.needsTakeover = { reasons: risk.reasons, at: this.#now(), channel };
        task = this.#createTask(data, {
          leadId,
          title: `Ambil alih Chat: ${risk.reasons.map((item) => item.plain).join(" ")}`,
          dueHours: 2,
          source: "risk_takeover",
        });
      }
      thread = data.threads.find((item) => item.leadId === leadId && item.channel === channel);
      if (!thread) {
        thread = { id: randomUUID(), leadId, channel, messages: [], updatedAt: this.#now() };
        data.threads.push(thread);
      }
      thread.messages.push({ direction: "in", text: String(text), at: this.#now(), class: classification.class });
      thread.updatedAt = this.#now();
      lead.lastReplyAt = this.#now();
      lead.lastReplyClass = classification.class;
      const lastOutbox = [...data.outbox].reverse().find((item) => item.leadId === leadId && item.state === "sent");
      const enrollment = data.enrollments.find(
        (item) => item.leadId === leadId && ["active", "waiting", "task_pending", "draft_pending"].includes(item.state),
      );
      data.replyEvents.push({
        id: randomUUID(),
        leadId,
        channel,
        class: classification.class,
        method: classification.method,
        campaignId: enrollment?.campaignId ?? lastOutbox?.campaignId ?? lead.campaignId ?? null,
        stepIndex: lastOutbox?.stepIndex ?? enrollment?.stepIndex ?? null,
        variant: lastOutbox?.variant ?? "A",
        at: this.#now(),
      });
      const cfg = this.#followupConfig(data);
      const mapping = replyStageAndTask(classification.class, cfg.taskDueHours);
      const paymentAsk = detectPaymentAsk(text);
      lead.silenceFollowup = null;
      if (classification.class === "berhenti") {
        lead.stage = "blokir";
        this.#addOptout(data, lead, "reply_opt_out");
        for (const item of data.tasks)
          if (item.leadId === leadId && item.state === "pending" && String(item.source).startsWith("after_pay"))
            item.state = "cancelled";
        for (const item of data.drafts)
          if (item.leadId === leadId && item.state === "pending_approval") item.state = "discarded";
      } else {
        if (!(classification.class === "tidak_jelas" && lead.stage === "hot")) lead.stage = mapping.stage;
        const heldCampaigns = new Set(
          data.outbox.filter((o) => o.leadId === leadId && o.state === "queued").map((o) => o.campaignId),
        );
        for (const item of data.outbox.filter((o) => o.leadId === leadId && o.state === "queued")) {
          item.state = "held";
          item.reason = "already_replied";
        }
        for (const item of data.enrollments.filter(
          (entry) =>
            entry.leadId === leadId &&
            (["active", "waiting", "task_pending", "draft_pending"].includes(entry.state) ||
              (entry.state === "done" && heldCampaigns.has(entry.campaignId))),
        )) {
          item.state = "stopped_reply";
          item.history.push({ event: "stopped_reply", class: classification.class, at: this.#now() });
        }
        let paymentDraftMade = false;
        if (paymentAsk.claimsPaid && !lead.paidAt) {
          if (!task)
            task = this.#createTask(data, {
              leadId,
              title: "Periksa pembayaran yang diakui prospek, lalu tekan Sudah bayar bila benar",
              dueHours: cfg.taskDueHours.minat,
              source: "payment_verify",
            });
        } else if (paymentAsk.ask && !lead.paidAt) {
          if (paymentInfoReady(cfg)) {
            if (
              !data.drafts.some(
                (draft) =>
                  draft.leadId === leadId && draft.state === "pending_approval" && draft.origin === "official_payment",
              )
            ) {
              const draftText = buildPaymentText(cfg, this.#leadDisplayName(lead), lead);
              const guard = this.#guardText(draftText, lead, [], draftText);
              data.drafts.push({
                id: randomUUID(),
                campaignId: null,
                leadId,
                channel,
                text: draftText,
                lint: guard.lint,
                risk: guard.risk,
                heldReason: !guard.lint.ok || guard.risk.risky ? "guard" : null,
                state: "pending_approval",
                origin: "official_payment",
                projectId: this.#activeProject(data)?.id ?? null,
                createdAt: this.#now(),
              });
            }
            paymentDraftMade = true;
          } else if (!task) {
            task = this.#createTask(data, {
              leadId,
              title: "Lengkapi info pembayaran di Setting Follow Up, prospek bertanya cara bayar",
              dueHours: cfg.taskDueHours.tanya_harga,
              source: "payment_info_missing",
            });
            paymentDraftMade = true;
          }
        }
        const patternKeyByClass = {
          tanya_harga: "tanya_harga",
          minat: "hot",
          jadwal: "hot",
          tidak_jelas: "warm",
          tunda: "tunda",
          tidak_minat: "kalah",
        };
        const patternKey = patternKeyByClass[classification.class];
        if (
          patternKey &&
          !paymentDraftMade &&
          !lead.paidAt &&
          !lead.needsTakeover &&
          !data.drafts.some((draft) => draft.leadId === leadId && draft.state === "pending_approval")
        ) {
          const patternText = renderChatPattern(cfg, patternKey, lead);
          if (
            patternKey === "tanya_harga" &&
            !cfg.payment.price &&
            String(cfg.patterns.tanya_harga.text).includes("{price}")
          ) {
            this.#createTask(data, {
              leadId,
              title: "Lengkapi harga di Setting Follow Up, prospek bertanya harga",
              source: "payment_info_missing",
              dueAt: this.#now() + cfg.taskDueHours.tanya_harga * 3600_000,
            });
          } else if (patternText) {
            const guard = this.#guardText(patternText, lead);
            data.drafts.push({
              id: randomUUID(),
              campaignId: null,
              leadId,
              channel,
              text: patternText,
              lint: guard.lint,
              risk: guard.risk,
              heldReason: !guard.lint.ok || guard.risk.risky ? "guard" : null,
              state: "pending_approval",
              origin: "chat_pattern",
              patternKey,
              projectId: this.#activeProject(data)?.id ?? null,
              createdAt: this.#now(),
            });
          }
        }
        if (mapping.task && !task && !paymentDraftMade)
          task = this.#createTask(data, {
            leadId,
            title: mapping.task.title,
            dueHours: mapping.task.dueHours,
            source: "reply",
          });
      }
      data.memory.push({ id: randomUUID(), leadId, kind: "reply", text: String(text), at: this.#now() });
      this.#audit(data, "reply_classified", { leadId, class: classification.class, method: classification.method });
      if (["minat", "tanya_harga", "jadwal"].includes(classification.class))
        this.#evaluateWorkflows(data, "reply_minat", lead);
    });
    return { thread, optedOut: classification.class === "berhenti", classification, task, risk };
  }

  listTasks(state = "pending") {
    return (this.data.tasks ?? [])
      .filter(
        (task) =>
          (!state || task.state === state) &&
          (!task.leadId || this.data.leads.some((lead) => lead.id === task.leadId && !lead.deletedAt)),
      )
      .map((task) => ({ ...task, lead: this.data.leads.find((lead) => lead.id === task.leadId) ?? null }))
      .sort((a, b) => a.dueAt - b.dueAt);
  }

  async completeTask(taskId) {
    let task = null;
    await this.#update((data) => {
      this.#ensureWorkflowData(data);
      task = data.tasks.find((item) => item.id === taskId) ?? null;
      if (!task) throw new Error("task_not_found");
      if (task.state !== "done") {
        task.state = "done";
        task.completedAt = this.#now();
        const enrollment = data.enrollments.find((item) => item.id === task.enrollmentId);
        if (enrollment && enrollment.state === "task_pending") {
          enrollment.stepIndex = (task.stepIndex ?? enrollment.stepIndex) + 1;
          enrollment.state = "active";
          enrollment.nextAt = this.#now();
          this.#processEnrollments(data, enrollment.campaignId);
        }
        this.#audit(data, "task_completed", { taskId });
      }
    });
    return task;
  }

  async markClosing(leadId) {
    let lead = null;
    await this.#update((data) => {
      lead = data.leads.find((item) => item.id === leadId && !item.deletedAt) ?? null;
      if (!lead) throw new Error("lead_not_found");
      if (!lead.closingAt) {
        lead.closingAt = this.#now();
        lead.stage = "hot";
        this.#audit(data, "lead_closing", { leadId, campaignId: lead.campaignId ?? null });
      }
    });
    return lead;
  }

  /** Sudah bayar: catat tanggal dan nominal, status Menang, hentikan
   * follow-up penjualan, buat draf terima kasih dan pengingat sesudah
   * bayar sebagai tugas terjadwal. Nol pesan terkirim dari sini. */
  async markPaid(leadId, { amount, paidAt } = {}) {
    const nominal = Number(amount);
    if (!Number.isFinite(nominal) || nominal <= 0 || nominal > 10_000_000_000)
      throw Object.assign(new Error("payment_amount_invalid"), {
        plainMessage: "Nominal pembayaran harus angka lebih dari 0. Periksa lagi nominalnya.",
      });
    const paidMs =
      paidAt == null || paidAt === ""
        ? this.#now()
        : Number.isFinite(Number(paidAt)) && String(paidAt).length > 8
          ? Number(paidAt)
          : Date.parse(paidAt);
    if (!Number.isFinite(paidMs) || paidMs > this.#now() + 3600_000 || paidMs < Date.UTC(2000, 0, 1))
      throw Object.assign(new Error("payment_date_invalid"), {
        plainMessage: "Tanggal bayar belum benar. Pilih tanggal hari ini atau sebelumnya.",
      });
    let result = null;
    await this.#update((data) => {
      this.#ensureWorkflowData(data);
      const lead = data.leads.find((item) => item.id === leadId && !item.deletedAt) ?? null;
      if (!lead) throw new Error("lead_not_found");
      const existing = [...data.payments]
        .reverse()
        .find((item) => item.leadId === leadId && item.amount === nominal && Math.abs(item.paidAt - paidMs) < 60_000);
      if (existing) {
        result = { lead, payment: existing, duplicate: true, tasks: [], draft: null };
        return;
      }
      const cfg = this.#followupConfig(data);
      const payment = {
        id: randomUUID(),
        leadId,
        amount: nominal,
        paidAt: paidMs,
        createdAt: this.#now(),
        cycleDays: cfg.afterPay.cycleDays,
        nextDueAt: paidMs + cfg.afterPay.cycleDays * 86_400_000,
      };
      data.payments.push(payment);
      lead.paidAt = paidMs;
      lead.paidAmount = nominal;
      lead.closingAt ??= paidMs;
      lead.stage = "hot";
      lead.silenceFollowup = null;
      for (const item of data.enrollments.filter(
        (entry) =>
          entry.leadId === leadId && ["active", "waiting", "task_pending", "draft_pending"].includes(entry.state),
      )) {
        item.state = "stopped_paid";
        item.history.push({ event: "stopped_paid", at: this.#now() });
      }
      for (const item of data.outbox.filter((o) => o.leadId === leadId && o.state === "queued")) {
        item.state = "held";
        item.reason = "already_paid";
      }
      for (const draft of data.drafts.filter((d) => d.leadId === leadId && d.state === "pending_approval"))
        draft.state = "discarded";
      const salesSources = [
        "reply",
        "silence_followup",
        "sequence",
        "project_scenario",
        "workflow",
        "payment_verify",
        "payment_info_missing",
      ];
      for (const task of data.tasks.filter(
        (item) =>
          item.leadId === leadId &&
          item.state === "pending" &&
          (salesSources.includes(item.source) || String(item.source).startsWith("after_pay")),
      )) {
        task.state = "cancelled";
        task.completedAt = this.#now();
      }
      const draftText = buildThanksText(this.#leadDisplayName(lead), cfg, lead);
      const guard = this.#guardText(draftText, lead);
      const draft = {
        id: randomUUID(),
        campaignId: null,
        leadId,
        channel: "whatsapp",
        text: draftText,
        lint: guard.lint,
        risk: guard.risk,
        heldReason: !guard.lint.ok || guard.risk.risky ? "guard" : null,
        state: "pending_approval",
        origin: "paid_thanks",
        paymentId: payment.id,
        createdAt: this.#now(),
      };
      data.drafts.push(draft);
      const tasks = afterPaySchedule(cfg)
        .filter((row) => paidMs + row.dueInDays * 86_400_000 >= this.#now() - 86_400_000)
        .map((row) =>
          this.#createTask(data, {
            leadId,
            title: row.title,
            dueAt: paidMs + row.dueInDays * 86_400_000,
            source: `after_pay_${row.kind}`,
            dedupeKey: `after-pay:${payment.id}:${row.kind}`,
          }),
        );
      this.#audit(data, "lead_paid", { leadId, amount: nominal, paidAt: paidMs });
      result = { lead, payment, duplicate: false, tasks, draft };
    });
    return result;
  }

  listWorkflows() {
    return this.data.workflows ?? [];
  }

  async createWorkflow(input = {}) {
    const triggers = ["lead_created", "reply_minat", "score_gte", "segment_enter"];
    const actions = ["create_task", "enroll_campaign", "draft_followup", "add_to_segment"];
    if (!triggers.includes(input.trigger)) throw new Error("workflow_trigger_invalid");
    if (!actions.includes(input.action)) throw new Error("workflow_action_invalid");
    if (input.action === "enroll_campaign") this.requireApprovedProject();
    if (input.action === "enroll_campaign" && !input.approved) throw new Error("workflow_approval_required");
    if (input.action === "enroll_campaign" && !this.data.campaigns.some((item) => item.id === input.campaignId))
      throw new Error("campaign_not_found");
    if (["add_to_segment"].includes(input.action) || input.trigger === "segment_enter") {
      if (!this.data.segments.some((item) => item.id === input.segmentId)) throw new Error("segment_not_found");
    }
    const workflow = {
      id: randomUUID(),
      name: String(input.name ?? "Workflow").slice(0, 160),
      trigger: input.trigger,
      action: input.action,
      threshold: migrateScoreValue(input.threshold ?? 7, 7),
      segmentId: input.segmentId ?? null,
      campaignId: input.campaignId ?? null,
      taskTitle: String(input.taskTitle ?? "").slice(0, 200),
      template: String(input.template ?? "").slice(0, 2000),
      approved: Boolean(input.approved),
      active: input.active !== false,
      createdAt: this.#now(),
    };
    await this.#update((data) => {
      this.#ensureWorkflowData(data);
      data.workflows.push(workflow);
      this.#audit(data, "workflow_created", {
        workflowId: workflow.id,
        trigger: workflow.trigger,
        action: workflow.action,
      });
    });
    return workflow;
  }

  async evaluateWorkflows() {
    const fired = [];
    await this.#update((data) => {
      for (const lead of data.leads.filter((item) => !item.deletedAt)) {
        fired.push(...this.#evaluateWorkflows(data, "score_gte", lead));
        fired.push(...this.#evaluateWorkflows(data, "segment_enter", lead));
      }
    });
    return { fired: fired.length, results: fired };
  }

  workflowAnalytics(campaignId = null) {
    const campaigns = this.data.campaigns.filter((item) => !item.deletedAt && (!campaignId || item.id === campaignId));
    const rows = campaigns.map((campaign) => {
      const liveLeadIds = new Set(this.#liveLeadIds(campaign.leadIds));
      const outbox = this.data.outbox.filter((item) => item.campaignId === campaign.id && liveLeadIds.has(item.leadId));
      const replies = (this.data.replyEvents ?? []).filter(
        (event) => event.campaignId === campaign.id && liveLeadIds.has(event.leadId),
      );
      const enrollments = (this.data.enrollments ?? []).filter(
        (item) => item.campaignId === campaign.id && liveLeadIds.has(item.leadId),
      );
      const sent = outbox.filter((item) => item.state === "sent").length;
      const interested = replies.filter((event) => ["minat", "tanya_harga", "jadwal"].includes(event.class)).length;
      const stopped = replies.filter((event) => event.class === "berhenti").length;
      const closing = this.data.leads.filter(
        (lead) =>
          !lead.deletedAt &&
          lead.closingAt &&
          (lead.campaignId === campaign.id || enrollments.some((item) => item.leadId === lead.id)),
      ).length;
      const stepCount = Math.max((campaign.steps ?? []).length, 1);
      const steps = Array.from({ length: stepCount }, (_, stepIndex) => {
        const stepOutbox = outbox.filter((item) => (item.stepIndex ?? 0) === stepIndex);
        const stepReplies = replies.filter((event) => (event.stepIndex ?? 0) === stepIndex);
        const stepSent = stepOutbox.filter((item) => item.state === "sent").length;
        const stepInterested = stepReplies.filter((event) =>
          ["minat", "tanya_harga", "jadwal"].includes(event.class),
        ).length;
        const stepStopped = stepReplies.filter((event) => event.class === "berhenti").length;
        return {
          stepIndex,
          type: campaign.steps?.[stepIndex]?.type ?? "message",
          entered:
            enrollments.filter((item) => item.stepIndex >= stepIndex || item.state === "done").length ||
            liveLeadIds.size,
          queued: stepOutbox.filter((item) => item.state === "queued").length,
          sent: stepSent,
          failed: stepOutbox.filter((item) => item.state === "failed").length,
          held: stepOutbox.filter((item) => item.state === "held").length,
          replied: stepReplies.length,
          interested: stepInterested,
          stopped: stepStopped,
          verdict: analyticsVerdict({
            sent: stepSent,
            replied: stepReplies.length,
            interested: stepInterested,
            stopped: stepStopped,
          }),
        };
      });
      const variantLabels = [
        ...new Set([
          ...(campaign.message?.selectedVariants ?? []).map((variant) => variant.label),
          ...outbox.map((item) => item.variant ?? "A"),
          ...replies.map((event) => event.variant ?? "A"),
        ]),
      ];
      const variants = (variantLabels.length ? variantLabels : ["A"]).map((variant) => {
        const variantSent = outbox.filter((item) => item.state === "sent" && (item.variant ?? "A") === variant).length;
        const variantInterested = replies.filter(
          (event) => (event.variant ?? "A") === variant && ["minat", "tanya_harga", "jadwal"].includes(event.class),
        ).length;
        return { variant, sent: variantSent, interested: variantInterested };
      });
      return {
        campaignId: campaign.id,
        name: campaign.name,
        entered: enrollments.length || liveLeadIds.size,
        queued: outbox.filter((item) => item.state === "queued").length,
        sent,
        replied: replies.length,
        interested,
        closing,
        stopped,
        heldReasons: Object.fromEntries(
          [...new Set(outbox.filter((item) => item.state === "held").map((item) => item.reason ?? "held"))].map(
            (reason) => [
              reason,
              outbox.filter((item) => item.state === "held" && (item.reason ?? "held") === reason).length,
            ],
          ),
        ),
        steps,
        variants,
        variantVerdict:
          variants.length > 1 ? variantVerdict(variants[0], variants[1]) : "Satu varian dipakai, tidak ada pembanding.",
        verdict: analyticsVerdict({ sent, replied: replies.length, interested, stopped }),
      };
    });
    const totals = rows.reduce(
      (acc, row) => ({
        entered: acc.entered + row.entered,
        sent: acc.sent + row.sent,
        replied: acc.replied + row.replied,
        interested: acc.interested + row.interested,
        closing: acc.closing + row.closing,
        stopped: acc.stopped + row.stopped,
      }),
      { entered: 0, sent: 0, replied: 0, interested: 0, closing: 0, stopped: 0 },
    );
    return { totals, campaigns: rows, verdict: analyticsVerdict(totals), health: this.channelHealthView() };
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
      google: this.google.status("google-1"),
      instagram: this.social.status("instagram", this.#channelAccountRows("instagram")[0].id),
      facebook: this.social.status("facebook", this.#channelAccountRows("facebook")[0].id),
      threads: this.social.status("threads", this.#channelAccountRows("threads")[0].id),
      linkedin: this.social.status("linkedin", this.#channelAccountRows("linkedin")[0].id),
      tiktok: this.social.status("tiktok", this.#channelAccountRows("tiktok")[0].id),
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
      const response = await this.#fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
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
    if (["instagram", "facebook", "threads", "linkedin", "tiktok"].includes(channel)) {
      const accountId = this.#channelAccountRows(channel)[0].id;
      try {
        const result = await this.social.action(channel, accountId, "dm", {
          recipientId: lead.socials?.[channel] ?? lead.handle ?? lead.phone,
          text,
        });
        return { ok: true, providerId: String(result.id ?? result.messageId ?? "") };
      } catch (error) {
        return { ok: false, reason: error.plainMessage ?? error.message };
      }
    }
    return { ok: false, reason: `channel_not_supported:${channel}` };
  }

  async sendDirect(channel, leadId, text) {
    const lead = this.data.leads.find((l) => l.id === leadId);
    if (!lead) throw new Error("lead_not_found");
    const lint = lintMessage(String(text ?? ""));
    if (!lint.ok) return { ok: false, reason: `lint:${lint.blocked[0].code}`, plainMessage: lint.blocked[0].plain };
    const gate = this.canSend(lead, { channel, firstBatchApproved: true, direct: true });
    // Direct human/agent send still obeys kill switch, opt-out, work and quiet hours, interval.
    if (!gate.ok && !gate.reason.startsWith("channel_disconnected")) return { ok: false, reason: gate.reason };
    if (this.queueStatus().intervalWaiting) return { ok: false, reason: "interval_wait" };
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
        const stored = data.leads.find((item) => item.id === leadId);
        if (stored) stored.lastSentAt = this.#now();
      });
      await this.#markSentForInterval();
    }
    return result;
  }

  // ---- Worker -----------------------------------------------------------------
  /** One worker pass: send queued outbox through canSend; hold with reason. */
  async tick() {
    if (this.#ticking) return { skipped: true, sent: 0, held: 0, failed: 0, queued: 0 };
    this.#ticking = true;
    let sent = 0;
    let held = 0;
    let failed = 0;
    try {
      let silenceMade = 0;
      await this.#update((data) => {
        this.#processEnrollments(data);
        silenceMade = this.#evaluateSilence(data);
      });
      const queued = this.data.outbox
        .filter((o) => o.state === "queued")
        .sort((a, b) => {
          const leadA = this.data.leads.find((item) => item.id === a.leadId);
          const leadB = this.data.leads.find((item) => item.id === b.leadId);
          const repliedA = leadA?.lastReplyAt && leadA.lastReplyAt > (leadA.lastSentAt ?? 0) ? 1 : 0;
          const repliedB = leadB?.lastReplyAt && leadB.lastReplyAt > (leadB.lastSentAt ?? 0) ? 1 : 0;
          return repliedB - repliedA || (a.createdAt ?? 0) - (b.createdAt ?? 0);
        });
      if (this.queueStatus().intervalWaiting) {
        for (const item of queued) {
          await this.#update((data) => {
            const stored = data.outbox.find((o) => o.id === item.id);
            if (stored) stored.reason = "interval_wait";
          });
        }
        return { sent: 0, held: queued.length, failed: 0, queued: queued.length, reason: "interval_wait" };
      }
      for (const item of queued) {
        const lead = this.data.leads.find((l) => l.id === item.leadId);
        const campaign = item.campaignId ? this.data.campaigns.find((c) => c.id === item.campaignId) : null;
        if (item.campaignId && !this.#activeProject()?.approved) {
          held += 1;
          await this.#update((data) => {
            const stored = data.outbox.find((o) => o.id === item.id);
            if (stored) stored.reason = "project_locked";
          });
          continue;
        }
        if (campaign && campaign.state !== "running") {
          held += 1;
          continue;
        }
        const guard = this.#guardText(
          item.text,
          lead,
          this.#allowedHosts(campaign?.link),
          item.origin === "official_payment" ? this.#officialPaymentText(this.data, lead) : null,
        );
        if (!guard.lint.ok || (guard.risk.risky && !item.humanApproved)) {
          held += 1;
          await this.#update((data) => {
            const stored = data.outbox.find((o) => o.id === item.id);
            if (stored) {
              stored.state = "held";
              stored.reason = !guard.lint.ok ? `lint:${guard.lint.blocked[0].code}` : "risk_takeover";
            }
          });
          continue;
        }
        const gate = this.canSend(
          lead,
          campaign ?? { channel: item.channel, firstBatchApproved: true, direct: Boolean(item.humanApproved) },
        );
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
            const storedLead = data.leads.find((entry) => entry.id === item.leadId);
            if (storedLead) storedLead.lastSentAt = this.#now();
          }
        });
        if (result.ok) {
          sent += 1;
          await this.#markSentForInterval();
          break;
        }
        failed += 1;
      }
      if (!sent) {
        const due = this.data.scheduledPosts.find((post) => post.state === "queued" && post.at <= this.#now());
        if (due) await this.#processScheduledPost(due, true);
      }
      return { sent, held, failed, queued: queued.length, silenceMade };
    } finally {
      this.#ticking = false;
    }
  }

  startWorker(intervalMs = 5000) {
    this.#providerCatalogStopped = false;
    if (!this.#timer) {
      this.#timer = setInterval(() => void this.tick().catch(() => {}), intervalMs);
      this.#timer.unref?.();
    }
    this.ensureProviderCatalogCheck("startup");
    if (this.#autoCheckProviderCatalogs && !this.#providerCatalogTimer) {
      this.#providerCatalogTimer = setInterval(
        () => void this.refreshProviderCatalogs({ force: true, reason: "periodic" }).catch(() => {}),
        6 * 60 * 60 * 1000,
      );
      this.#providerCatalogTimer.unref?.();
    }
  }

  async stopWorker() {
    if (this.#timer) clearInterval(this.#timer);
    this.#timer = null;
    if (this.#providerCatalogTimer) clearInterval(this.#providerCatalogTimer);
    this.#providerCatalogTimer = null;
    this.#providerCatalogStopped = true;
    await this.#providerCatalogPromise?.catch(() => {});
  }

  stopLocalModels() {
    this.#localModels.stop?.();
  }

  // ---- Lead discovery ----------------------------------------------------
  #discoveryUsage() {
    const month = new Date(this.#now()).toISOString().slice(0, 7);
    const usage = this.data.discoveryUsage ?? { month, creditsUsed: 0 };
    return usage.month === month ? usage : { month, creditsUsed: 0 };
  }

  discoverySourcesView(entitlement = null) {
    const settings = this.data.settings.scrape ?? {};
    const statusFor = (source) => {
      if (source === "google_maps" || source === "google_places")
        return this.#secrets.googleApiKey || this.#secrets.mapsApiKey
          ? { state: "ready", label: "Places API siap" }
          : { state: "ready", label: "OpenStreetMap siap, Places API opsional" };
      if (source === "x")
        return this.#secrets.xBearerToken
          ? { state: "ready", label: "Bearer Token X tersimpan" }
          : { state: "needs_credentials", label: "Isi Bearer Token X di Setting Scrape, atau Apify" };
      if (source === "web_public") return { state: "ready", label: "URL publik, robots dihormati" };
      if (source === "linkedin") return { state: "manual_only", label: "Manual bookmarklet lalu impor" };
      const account = this.#channelAccountRows(source)[0];
      const linked = this.social.status(source, account.id);
      if (linked.connected) return { state: "ready", label: linked.label };
      if (this.#secrets.apifyToken && (settings[`actor_${source}`] || settings.actor))
        return { state: "ready", label: "Apify siap dengan actor milik user" };
      return {
        state: "needs_credentials",
        label: "Tautkan akun resmi, isi Apify, force URL publik, atau impor manual",
      };
    };
    return {
      sources: Object.entries(DISCOVERY_SOURCES).map(([id, def]) => ({ id, ...def, ...statusFor(id) })),
      usage: this.#discoveryUsage(),
      estimate: estimateDiscovery({ sources: ["instagram"], volumeTarget: 100 }, this.#discoveryUsage(), entitlement),
      jobs: (this.data.discoveryJobs ?? []).slice(-20).reverse(),
      candidates: (this.data.discoveryCandidates ?? []).slice(-200).reverse(),
    };
  }

  // ---- Capability catalog and job center -------------------------------
  #capabilityReserved() {
    return (this.data.capabilityJobs ?? [])
      .filter((job) => ["queued", "running"].includes(job.state))
      .reduce((sum, job) => sum + Math.max(0, (job.estimate?.maxCredits ?? 0) - jobProgress(job).chargedCredits), 0);
  }

  capabilityCatalogView(entitlement = null) {
    return {
      capabilities: capabilityCatalog(),
      usage: this.#discoveryUsage(),
      reserved: this.#capabilityReserved(),
      jobs: this.capabilityJobList(),
    };
  }

  #capabilityItems(capabilityId, input = {}) {
    if (capabilityId === "contact_validation") {
      const ids =
        Array.isArray(input.leadIds) && input.leadIds.length
          ? input.leadIds
          : this.data.leads.filter((lead) => !lead.deletedAt).map((lead) => lead.id);
      return ids.slice(0, 500).map((leadId) => ({ key: `lead:${leadId}`, leadId, status: "pending", charged: false }));
    }
    if (capabilityId === "csv_enrichment") {
      const rows = Array.isArray(input.rows) ? input.rows : parseCsv(input.csv ?? "");
      return rows.slice(0, 500).map((row, index) => ({
        key: `row:${index}:${row.website ?? row.email ?? row.phone ?? row.name ?? ""}`,
        row,
        status: "pending",
        charged: false,
      }));
    }
    const urls = (Array.isArray(input.urls) ? input.urls : String(input.urls ?? input.url ?? "").split(/[\n,]+/))
      .map((url) => String(url).trim())
      .filter(Boolean)
      .slice(0, 500);
    return urls.map((url) => ({ key: `url:${url.toLowerCase()}`, url, status: "pending", charged: false }));
  }

  capabilityEstimate(input = {}, entitlement = null) {
    const items = this.#capabilityItems(input.capabilityId, input);
    return estimateCapability(
      input.capabilityId,
      items.length,
      this.#discoveryUsage(),
      entitlement,
      this.#capabilityReserved(),
    );
  }

  async capabilityJobCreate(input = {}, entitlement = null) {
    const capabilityId = input.capabilityId;
    if (!CAPABILITIES[capabilityId]) throw new Error("capability_unknown");
    const idempotencyKey = String(input.idempotencyKey ?? "").slice(0, 120) || null;
    if (idempotencyKey) {
      const existing = (this.data.capabilityJobs ?? []).find((job) => job.idempotencyKey === idempotencyKey);
      if (existing) return this.#capabilityJobView(existing);
    }
    const items = this.#capabilityItems(capabilityId, input);
    if (!items.length) throw new Error("capability_items_empty");
    const estimate = estimateCapability(
      capabilityId,
      items.length,
      this.#discoveryUsage(),
      entitlement,
      this.#capabilityReserved(),
    );
    if (!estimate.withinQuota)
      throw Object.assign(new Error("capability_quota_exceeded"), { plainMessage: estimate.verdict });
    const job = {
      id: randomUUID(),
      capabilityId,
      idempotencyKey,
      state: "queued",
      items,
      estimate,
      reason: null,
      createdAt: this.#now(),
      finishedAt: null,
    };
    await this.#update((data) => {
      data.capabilityJobs ??= [];
      data.capabilityJobs.push(job);
      if (data.capabilityJobs.length > 100) data.capabilityJobs.splice(0, data.capabilityJobs.length - 100);
      this.#audit(data, "capability_job_created", {
        jobId: job.id,
        capabilityId,
        items: items.length,
        maxCredits: estimate.maxCredits,
      });
    });
    this.#kickCapabilityJob(job.id);
    return this.#capabilityJobView(this.data.capabilityJobs.find((item) => item.id === job.id));
  }

  #capabilityJobView(job) {
    if (!job) return null;
    return { ...job, progress: jobProgress(job), verdict: jobVerdict(job) };
  }

  capabilityJobList() {
    return (this.data.capabilityJobs ?? [])
      .slice(-30)
      .reverse()
      .map((job) => this.#capabilityJobView(job));
  }

  capabilityJobGet(jobId) {
    return this.#capabilityJobView((this.data.capabilityJobs ?? []).find((job) => job.id === jobId) ?? null);
  }

  async capabilityJobCancel(jobId) {
    let job = null;
    await this.#update((data) => {
      job = (data.capabilityJobs ?? []).find((item) => item.id === jobId) ?? null;
      if (job && ["queued", "running"].includes(job.state)) {
        job.state = "cancelled";
        job.finishedAt = this.#now();
        this.#audit(data, "capability_job_cancelled", { jobId });
      }
    });
    if (!job) throw new Error("capability_job_not_found");
    return this.#capabilityJobView(job);
  }

  async capabilityJobResume(jobId) {
    let job = null;
    await this.#update((data) => {
      job = (data.capabilityJobs ?? []).find((item) => item.id === jobId) ?? null;
      if (job && ["cancelled", "failed", "partial"].includes(job.state)) {
        for (const item of job.items) if (item.status === "error") item.status = "pending";
        job.state = "queued";
        job.finishedAt = null;
        this.#audit(data, "capability_job_resumed", { jobId });
      }
    });
    if (!job) throw new Error("capability_job_not_found");
    this.#kickCapabilityJob(jobId);
    return this.#capabilityJobView(job);
  }

  capabilityJobResultCsv(jobId) {
    const job = (this.data.capabilityJobs ?? []).find((item) => item.id === jobId);
    if (!job) throw new Error("capability_job_not_found");
    const rows = job.items.map((item) => ({
      ...(item.row ?? {}),
      enr_status: item.status,
      enr_name: item.result?.name ?? "",
      enr_email: item.result?.emails?.[0] ?? item.result?.email ?? "",
      enr_phone: item.result?.phones?.[0] ?? item.result?.phone ?? "",
      enr_website: item.result?.website ?? item.url ?? "",
      enr_team: (item.result?.team ?? []).map((person) => `${person.name} (${person.title})`).join("; "),
      enr_technologies: (item.result?.technologies ?? []).map((tech) => tech.name).join("; "),
      enr_validation: item.result?.validation?.status ?? "",
      enr_checked_at: item.result?.validation?.checkedAt
        ? new Date(item.result.validation.checkedAt).toISOString()
        : "",
    }));
    const columns = [...new Set(rows.flatMap((row) => Object.keys(row)))];
    return toCsv(rows, columns.length ? columns : ["enr_status"]);
  }

  async contactRevalidate(leadIds = null) {
    const wanted = Array.isArray(leadIds) && leadIds.length ? new Set(leadIds.slice(0, 500)) : null;
    let checked = 0;
    let stale = 0;
    await this.#update((data) => {
      for (const lead of data.leads) {
        if (lead.deletedAt || (wanted && !wanted.has(lead.id))) continue;
        lead.validation = validateContact(lead, this.#now());
        checked += 1;
      }
      this.#audit(data, "contacts_revalidated", { checked });
    });
    stale = this.data.leads.filter(
      (lead) => !lead.deletedAt && validationState(lead, this.#now()).state === "stale",
    ).length;
    return { checked, stale, verdict: `${checked} kontak dicek ulang. Status berlaku 30 hari.` };
  }

  validationSummary() {
    const leads = this.data.leads.filter((lead) => !lead.deletedAt);
    const states = leads.map((lead) => validationState(lead, this.#now()).state);
    return {
      total: leads.length,
      fresh: states.filter((state) => ["valid", "risky"].includes(state)).length,
      stale: states.filter((state) => state === "stale").length,
      invalid: states.filter((state) => state === "invalid").length,
      unchecked: states.filter((state) => state === "unchecked").length,
    };
  }

  #kickCapabilityJob(jobId) {
    this.#capabilityRuns ??= new Map();
    if (this.#capabilityRuns.has(jobId)) return this.#capabilityRuns.get(jobId);
    const run = this.#runCapabilityJob(jobId)
      .catch(() => {})
      .finally(() => this.#capabilityRuns.delete(jobId));
    this.#capabilityRuns.set(jobId, run);
    return run;
  }

  async capabilityJobWait(jobId) {
    const run = this.#capabilityRuns?.get(jobId);
    if (run) await run;
    return this.capabilityJobGet(jobId);
  }

  async #runCapabilityJob(jobId) {
    await this.#update((data) => {
      const job = (data.capabilityJobs ?? []).find((item) => item.id === jobId);
      if (job && job.state === "queued") job.state = "running";
    });
    for (;;) {
      const job = (this.data.capabilityJobs ?? []).find((item) => item.id === jobId);
      if (!job || job.state !== "running") return;
      const item = job.items.find((entry) => entry.status === "pending");
      if (!item) break;
      let outcome;
      try {
        outcome = await this.#capabilityItem(job.capabilityId, item);
      } catch (error) {
        outcome = { status: "error", reason: error.plainMessage ?? String(error.message ?? error).slice(0, 160) };
      }
      await this.#update((data) => {
        const stored = (data.capabilityJobs ?? []).find((entry) => entry.id === jobId);
        const target = stored?.items.find((entry) => entry.key === item.key);
        if (!stored || !target || target.status !== "pending") return;
        target.status = outcome.status;
        target.result = outcome.result ?? null;
        target.reason = outcome.reason ?? null;
        if (outcome.status === "done" && !target.charged) {
          target.charged = true;
          data.creditLedger ??= [];
          const ledgerKey = `${jobId}:${target.key}`;
          if (!data.creditLedger.some((entry) => entry.key === ledgerKey)) {
            data.creditLedger.push({
              key: ledgerKey,
              jobId,
              capabilityId: stored.capabilityId,
              credits: CAPABILITIES[stored.capabilityId].creditPerFound,
              at: this.#now(),
            });
            const usage = this.#discoveryUsage();
            data.discoveryUsage = {
              month: usage.month,
              creditsUsed: usage.creditsUsed + CAPABILITIES[stored.capabilityId].creditPerFound,
            };
          }
        }
        if (outcome.leadPatch) {
          const lead = data.leads.find((entry) => entry.id === outcome.leadPatch.id && !entry.deletedAt);
          if (lead) {
            for (const [field, value] of Object.entries(outcome.leadPatch.fields)) {
              if (value && !lead[field]) lead[field] = value;
            }
            if (outcome.leadPatch.validation) lead.validation = outcome.leadPatch.validation;
            if (outcome.leadPatch.technologies?.length) lead.technologies = outcome.leadPatch.technologies;
            if (outcome.leadPatch.team?.length) lead.team = outcome.leadPatch.team;
          }
        }
      });
      if (outcome.importRow) await this.importRows([outcome.importRow], "csv_enrichment");
    }
    await this.#update((data) => {
      const job = (data.capabilityJobs ?? []).find((item) => item.id === jobId);
      if (!job || job.state !== "running") return;
      const progress = jobProgress(job);
      job.state = progress.errors && progress.done < progress.total ? "partial" : progress.errors ? "partial" : "done";
      job.finishedAt = this.#now();
      this.#audit(data, "capability_job_finished", { jobId, capabilityId: job.capabilityId, ...progress });
    });
  }

  async #capabilityItem(capabilityId, item) {
    if (capabilityId === "contact_validation") {
      const lead = this.data.leads.find((entry) => entry.id === item.leadId && !entry.deletedAt);
      if (!lead) return { status: "skipped", reason: "Lead tidak ditemukan." };
      const validation = validateContact(lead, this.#now());
      return {
        status: validation.status === "unknown" ? "not_found" : "done",
        result: { name: lead.name, email: lead.email, phone: lead.phone, validation },
        leadPatch: { id: lead.id, fields: {}, validation },
      };
    }
    const url = capabilityId === "csv_enrichment" ? item.row?.website : item.url;
    if (!url) return { status: "not_found", reason: "Website belum ada." };
    const page = await this.#fetchPublic(url);
    const contacts = extractPublicContacts(page.html, page.url);
    const team = extractTeam(page.html);
    const tech = detectTechnographic(page.html, page.url);
    const domain = (() => {
      try {
        return new URL(page.url).hostname.replace(/^www\./, "");
      } catch {
        return "";
      }
    })();
    const lead = this.data.leads.find(
      (entry) => !entry.deletedAt && domain && String(entry.website ?? "").includes(domain),
    );
    if (capabilityId === "website_contacts") {
      if (!contacts.emails.length && !contacts.phones.length)
        return { status: "not_found", reason: "Kontak tidak tertulis di halaman publik." };
      return {
        status: "done",
        result: contacts,
        leadPatch: lead
          ? { id: lead.id, fields: { email: contacts.emails[0] ?? "", phone: contacts.phones[0] ?? "" } }
          : null,
      };
    }
    if (capabilityId === "company_team") {
      if (!team.length) return { status: "not_found", reason: "Nama tim tidak dipublikasikan di halaman ini." };
      return {
        status: "done",
        result: { website: page.url, team },
        leadPatch: lead ? { id: lead.id, fields: {}, team } : null,
      };
    }
    if (capabilityId === "store_technographic") {
      if (!tech.technologies.length)
        return { status: "not_found", reason: "Teknologi tidak terdeteksi dari tanda publik." };
      return {
        status: "done",
        result: { website: page.url, ...tech },
        leadPatch: lead ? { id: lead.id, fields: {}, technologies: tech.technologies } : null,
      };
    }
    const enriched = {
      ...item.row,
      name: item.row.name || contacts.title,
      email: item.row.email || contacts.emails[0] || "",
      phone: item.row.phone || contacts.phones[0] || "",
      website: item.row.website || page.url,
    };
    const found = Boolean(contacts.emails.length || contacts.phones.length || team.length || tech.technologies.length);
    if (!found)
      return { status: "not_found", reason: "Tidak ada data publik tambahan.", result: { website: page.url } };
    return {
      status: "done",
      result: { ...contacts, team, technologies: tech.technologies },
      importRow: enriched,
    };
  }

  // ---- Intent signals and web crawler ------------------------------------
  // Brief -> structured queries -> public URLs (OSM place websites, user
  // seeds, approved project links) -> source preview with estimate ->
  // human approval -> structured extraction -> evidence in Database.
  // A signal is not a contact. A lead is made only when the page itself
  // publishes a phone or email. Quora stays locked without permission.
  crawlView() {
    const jobs = (this.data.crawlJobs ?? []).slice(-10).reverse();
    return {
      jobs: structuredClone(jobs),
      signals: structuredClone((this.data.intentSignals ?? []).slice(-100).reverse()),
      usage: this.#discoveryUsage(),
    };
  }

  async crawlPreview(input = {}, entitlement = null) {
    const plan = this.#activeProject()?.activePlan ?? this.#activeProject()?.draftPlan ?? {};
    const briefPlan = {
      who: input.who ?? plan.who,
      area: input.area ?? plan.area,
      brief: input.brief ?? plan.brief,
      summary: plan.summary,
      targetResult: plan.targetResult,
    };
    const expansion = expandBriefQueries(briefPlan, ["web", "quora"]);
    const queries = expansion.find((e) => e.channel === "web")?.queries ?? [];
    const found = new Map();
    const add = (url, source, query) => {
      const canonical = canonicalUrl(url);
      if (!canonical || found.has(canonical)) return;
      let host = "";
      try {
        host = new URL(canonical).hostname;
      } catch {
        return;
      }
      found.set(canonical, {
        url: canonical,
        host,
        source,
        query: query ?? "",
        blocked: isQuoraHost(host) ? "quora_perlu_izin" : null,
        cached: Boolean(
          this.data.crawlCache?.[canonical] && this.#now() - this.data.crawlCache[canonical].at < 7 * 86400000,
        ),
        status: isQuoraHost(host) ? "blocked" : "pending",
        attempts: 0,
        reason: null,
      });
    };
    for (const url of String(input.seedUrls ?? "")
      .split(/[\n,]+/)
      .map((u) => u.trim())
      .filter(Boolean))
      add(url, "url_user", "");
    if (plan.allowLinks) for (const link of plan.links ?? []) add(link.url, "link_project", "");
    for (const lead of this.data.leads ?? [])
      if (!lead.deletedAt && lead.website) add(lead.website, "website_lead", "");
    if (input.searchPlaces !== false && queries.length) {
      for (const variant of queries.slice(0, 2)) {
        try {
          const osm = await searchOpenStreetMap(variant.q, {
            city: briefPlan.area,
            fetchImpl: this.#fetch,
            now: this.#now,
          });
          for (const row of osm.rows ?? []) if (row.website) add(row.website, "openstreetmap", variant.q);
        } catch {
          /* preview stays honest with the URLs already found */
        }
        if (found.size >= 50) break;
      }
    }
    const items = [...found.values()].slice(0, 50);
    const estimate = estimateCrawl(items, this.#discoveryUsage(), discoveryCreditLimit(entitlement));
    const job = {
      id: randomUUID(),
      state: "preview",
      queries,
      expansion,
      items,
      estimate,
      force: Boolean(input.force),
      riskAck: null,
      createdAt: this.#now(),
      finishedAt: null,
      signals: 0,
      leads: 0,
    };
    await this.#update((data) => {
      data.crawlJobs ??= [];
      data.crawlJobs.push(job);
      if (data.crawlJobs.length > 50) data.crawlJobs.splice(0, data.crawlJobs.length - 50);
      this.#audit(data, "crawl_preview", { jobId: job.id, urls: items.length, credits: estimate.credits });
    });
    return { job: structuredClone(job) };
  }

  async crawlApprove(jobId, { urls = null, force = false, riskAck = false } = {}, entitlement = null) {
    let job = (this.data.crawlJobs ?? []).find((j) => j.id === jobId);
    if (!job) throw new Error("crawl_job_not_found");
    if (force && !riskAck)
      throw Object.assign(new Error("discovery_risk_ack_required"), {
        plainMessage: "Force melewati robots butuh persetujuan risiko Anda. Tanggung jawab penuh user.",
      });
    const wanted = Array.isArray(urls) && urls.length ? new Set(urls.map(canonicalUrl)) : null;
    const items = job.items.filter((i) => !wanted || wanted.has(i.url));
    const estimate = estimateCrawl(items, this.#discoveryUsage(), discoveryCreditLimit(entitlement));
    if (!estimate.withinQuota)
      throw Object.assign(new Error("discovery_quota_exceeded"), {
        plainMessage: `Kredit tidak cukup. Butuh ${estimate.credits}, sisa ${estimate.creditsRemaining}. Kurangi URL terpilih.`,
      });
    await this.#update((data) => {
      job = data.crawlJobs.find((j) => j.id === jobId);
      job.items = items;
      job.estimate = estimate;
      job.force = Boolean(force);
      job.riskAck = force ? { at: this.#now(), mode: "force", responsibility: "user" } : null;
      job.state = "queued";
      this.#audit(data, "crawl_approved", { jobId, urls: items.length, force: Boolean(force) });
    });
    await this.#runCrawlJob(jobId);
    return { job: structuredClone((this.data.crawlJobs ?? []).find((j) => j.id === jobId)) };
  }

  async crawlCancel(jobId) {
    await this.#update((data) => {
      const job = (data.crawlJobs ?? []).find((j) => j.id === jobId);
      if (job && ["preview", "queued", "running"].includes(job.state)) {
        job.state = "cancelled";
        job.finishedAt = this.#now();
      }
    });
    return { job: structuredClone((this.data.crawlJobs ?? []).find((j) => j.id === jobId) ?? null) };
  }

  async crawlResume(jobId) {
    await this.#update((data) => {
      const job = (data.crawlJobs ?? []).find((j) => j.id === jobId);
      if (job && ["cancelled", "partial", "failed"].includes(job.state)) {
        for (const item of job.items)
          if (item.status === "error") {
            item.status = "pending";
            item.attempts = 0;
          }
        job.state = "queued";
        job.finishedAt = null;
      }
    });
    await this.#runCrawlJob(jobId);
    return { job: structuredClone((this.data.crawlJobs ?? []).find((j) => j.id === jobId) ?? null) };
  }

  async #runCrawlJob(jobId) {
    await this.#update((data) => {
      const job = (data.crawlJobs ?? []).find((j) => j.id === jobId);
      if (job && job.state === "queued") job.state = "running";
    });
    for (;;) {
      const job = (this.data.crawlJobs ?? []).find((j) => j.id === jobId);
      if (!job || job.state !== "running") return;
      const item = job.items.find((i) => i.status === "pending");
      if (!item) break;
      let signal = null;
      let error = null;
      const cached = this.data.crawlCache?.[item.url];
      if (cached && this.#now() - cached.at < 7 * 86400000 && cached.signal) {
        signal = { ...cached.signal, fromCache: true };
      } else {
        for (let attempt = 1; attempt <= 3 && !signal; attempt += 1) {
          try {
            const page = await this.#fetchPublic(item.url, { force: job.force });
            signal = extractIntentSignal(page.html, page.url, {
              query: item.query,
              area: this.#activeProject()?.activePlan?.area ?? "",
              now: this.#now(),
            });
          } catch (e) {
            error = e;
            const retryable = /fetch_failed|timeout|429|5\d\d/.test(String(e.message ?? ""));
            if (!retryable || attempt === 3) break;
          }
        }
      }
      let leadRow = null;
      await this.#update((data) => {
        const stored = (data.crawlJobs ?? []).find((j) => j.id === jobId);
        const target = stored?.items.find((i) => i.url === item.url);
        if (!stored || !target) return;
        target.attempts = signal?.fromCache ? 0 : 1;
        if (!signal) {
          target.status = "error";
          target.reason = error?.plainMessage ?? String(error?.message ?? "Halaman tidak terbaca.").slice(0, 160);
          return;
        }
        target.status = "done";
        data.intentSignals ??= [];
        const existing = data.intentSignals.find((s) => s.url === signal.url);
        const record = {
          id: existing?.id ?? randomUUID(),
          jobId,
          ...signal,
          source: item.source,
          query: item.query,
          consent: consentRecord("web_public_signal", { provenance: { url: signal.url }, now: this.#now() }),
          observations: observationsFor(signal, {
            source: "web_public",
            evidence: signal.url,
            observedAt: signal.fetchedAt,
            confidence: signal.confidence,
          }),
        };
        if (existing) Object.assign(existing, record);
        else data.intentSignals.push(record);
        if (data.intentSignals.length > 500) data.intentSignals.splice(0, data.intentSignals.length - 500);
        data.crawlCache ??= {};
        data.crawlCache[item.url] = { at: this.#now(), signal };
        stored.signals = (stored.signals ?? 0) + 1;
        if (!signal.fromCache) {
          const usage = this.#discoveryUsage();
          data.discoveryUsage = { month: usage.month, creditsUsed: usage.creditsUsed + 1 };
          data.creditLedger ??= [];
          data.creditLedger.push({
            key: `crawl:${jobId}:${item.url}`,
            jobId,
            capabilityId: "web_crawler",
            credits: 1,
            at: this.#now(),
          });
        }
        if (signal.hasContact) {
          leadRow = {
            name: signal.title,
            email: signal.emails[0] ?? "",
            phone: signal.phones[0] ?? "",
            website: signal.url,
            socials: signal.socials,
            basis: "public_web_signal",
            provenance: { url: signal.url, intentScore: signal.intentScore, confidence: signal.confidence },
          };
        }
      });
      if (leadRow) {
        const imported = await this.importRows([leadRow], "web_public_signal");
        if (imported.added)
          await this.#update((data) => {
            const stored = (data.crawlJobs ?? []).find((j) => j.id === jobId);
            if (stored) stored.leads = (stored.leads ?? 0) + imported.added;
          });
      }
    }
    await this.#update((data) => {
      const job = (data.crawlJobs ?? []).find((j) => j.id === jobId);
      if (!job || job.state !== "running") return;
      const errors = job.items.filter((i) => i.status === "error").length;
      job.state = errors && job.signals ? "partial" : errors ? "failed" : "done";
      job.finishedAt = this.#now();
      this.#audit(data, "crawl_finished", { jobId, signals: job.signals, leads: job.leads, errors });
    });
  }

  discoveryEstimate(input = {}, entitlement = null) {
    return estimateDiscovery(input, this.#discoveryUsage(), entitlement);
  }

  async #assertPublicUrl(target) {
    if (!["http:", "https:"].includes(target.protocol)) throw new Error("discovery_url_invalid");
    if (target.username || target.password) throw new Error("discovery_private_url_blocked");
    if (isPrivateHost(target.hostname)) throw new Error("discovery_private_url_blocked");
    if (/linkedin\.com$/i.test(target.hostname)) throw new Error("discovery_linkedin_server_forbidden");
    if (this.#dnsLookup && !isIP(target.hostname.replace(/^\[|\]$/g, ""))) {
      let addresses;
      try {
        addresses = await this.#dnsLookup(target.hostname);
      } catch {
        throw new Error("discovery_private_url_blocked");
      }
      if (!resolvedAddressesArePublic(addresses)) throw new Error("discovery_private_url_blocked");
    }
  }

  async #fetchPublic(url, { force = false } = {}) {
    let target = new URL(String(url));
    await this.#assertPublicUrl(target);
    if (!force) {
      const robotsUrl = `${target.origin}/robots.txt`;
      const robots = await this.#fetch(robotsUrl, {
        signal: AbortSignal.timeout(8000),
        redirect: "manual",
      }).catch(() => null);
      if (robots?.ok && !robotsAllows(await robots.text(), target.pathname))
        throw Object.assign(new Error("discovery_robots_blocked"), {
          plainMessage:
            "robots.txt situs melarang halaman ini. Pakai jalur resmi, Apify, impor manual, atau force dengan persetujuan risiko.",
        });
    }
    // Redirects are followed by hand so every hop is validated before the
    // request leaves this machine. A redirect to a private address is
    // never fetched.
    for (let hop = 0; hop <= 5; hop += 1) {
      const response = await this.#fetch(target, {
        signal: AbortSignal.timeout(20000),
        headers: { "user-agent": "CRM-Studio/0.2 lead-discovery" },
        redirect: "manual",
      });
      if ([301, 302, 303, 307, 308].includes(response.status)) {
        const location = response.headers?.get?.("location");
        if (!location) throw new Error("discovery_fetch_failed");
        target = new URL(location, target);
        await this.#assertPublicUrl(target);
        continue;
      }
      if (!response.ok)
        throw Object.assign(new Error("discovery_fetch_failed"), {
          plainMessage: `Situs menjawab ${response.status}. Periksa URL atau pakai jalur lain.`,
        });
      return { html: (await response.text()).slice(0, 750000), url: target.toString() };
    }
    throw new Error("discovery_fetch_failed");
  }

  async #discoveryAdapter(source, input) {
    const mode = input.mode ?? "official";
    const volume = Math.min(Math.max(Number(input.volumeTarget ?? 100) || 100, 1), 5000);
    const queryText = [input.keyword, input.niche, input.location].filter(Boolean).join(" ").trim();
    if (mode === "manual") {
      const rows = Array.isArray(input.manualRows) ? input.manualRows : parseCsv(input.manualCsv ?? "");
      return { rows, reason: rows.length ? null : "Tempel CSV manual atau impor file di Database." };
    }
    if (mode === "apify") {
      const settings = this.data.settings.scrape ?? {};
      const actor = settings[`actor_${source}`] || settings.actor;
      if (!this.#secrets.apifyToken || !actor)
        return { rows: [], reason: "Isi token Apify dan actor sumber ini di Setting Scrape." };
      const response = await this.#fetch(
        `https://api.apify.com/v2/acts/${encodeURIComponent(actor)}/run-sync-get-dataset-items?timeout=120`,
        {
          method: "POST",
          headers: { "content-type": "application/json", authorization: `Bearer ${this.#secrets.apifyToken}` },
          body: JSON.stringify({
            query: queryText,
            keyword: input.keyword ?? "",
            location: input.location ?? "",
            niche: input.niche ?? "",
            source,
            maxItems: volume,
          }),
          signal: AbortSignal.timeout(130000),
        },
      );
      if (!response.ok)
        return { rows: [], reason: `Apify menjawab ${response.status}. Periksa token, actor, dan kuota.` };
      const items = await response.json().catch(() => []);
      return { rows: (Array.isArray(items) ? items : []).slice(0, volume), reason: null };
    }
    if (mode === "force" || source === "web_public") {
      const url = String(input.url ?? (/^https?:\/\//i.test(input.keyword ?? "") ? input.keyword : "")).trim();
      if (!url) return { rows: [], reason: "Isi URL publik yang jelas untuk web publik atau force." };
      const page = await this.#fetchPublic(url, { force: mode === "force" });
      const found = extractPublicContacts(page.html, page.url);
      const rows = [];
      const phones = [...found.phones];
      for (const email of found.emails)
        rows.push({
          name: found.title,
          email,
          phone: phones.shift() ?? "",
          website: page.url,
          socials: found.socials,
          basis: "public_web",
        });
      for (const phone of phones)
        rows.push({ name: found.title, phone, website: page.url, socials: found.socials, basis: "public_web" });
      if (!rows.length && found.title)
        rows.push({ name: found.title, website: page.url, socials: found.socials, basis: "public_web" });
      return { rows: rows.slice(0, volume), reason: rows.length ? null : "Halaman terbaca, tidak ada kontak publik." };
    }
    if (source === "google_maps" || source === "google_places") {
      const key = this.#secrets.googleApiKey || this.#secrets.mapsApiKey;
      let placesNote = "";
      if (key) {
        try {
          const rows = await this.google.placesSearch(key, queryText, { maxResultCount: Math.min(volume, 20) });
          if (rows.length) return { rows, reason: null };
          placesNote = "Places tidak memberi hasil. ";
        } catch (error) {
          placesNote = `${error.plainMessage ?? "Places gagal."} `;
        }
      }
      const osm = await searchOpenStreetMap(queryText, {
        city: input.location,
        fetchImpl: this.#fetch,
        now: this.#now,
      });
      return {
        rows: osm.rows.slice(0, volume),
        reason: `${placesNote}${osm.source === "photon" ? "Sumber peta utama sibuk, hasil terbatas dari sumber cadangan Photon. Kontak bisa kosong. " : ""}OpenStreetMap di ${osm.placeName}. © OpenStreetMap contributors.`,
      };
    }
    if (source === "x") {
      if (!this.#secrets.xBearerToken)
        return { rows: [], reason: "Isi Bearer Token X di Setting Scrape, atau pilih Apify/manual." };
      const url = new URL("https://api.x.com/2/tweets/search/recent");
      url.searchParams.set("query", queryText || "bisnis Indonesia");
      url.searchParams.set("max_results", String(Math.min(Math.max(volume, 10), 100)));
      url.searchParams.set("expansions", "author_id");
      url.searchParams.set("user.fields", "name,username,description,location,url,public_metrics");
      const response = await this.#fetch(url, {
        headers: { authorization: `Bearer ${this.#secrets.xBearerToken}` },
        signal: AbortSignal.timeout(20000),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok)
        return { rows: [], reason: `X API menjawab ${response.status}. Periksa Bearer Token dan tier API.` };
      return {
        rows: (body.includes?.users ?? []).map((u) => ({
          id: u.id,
          name: u.name,
          username: u.username,
          bio: u.description,
          city: u.location,
          website: u.url,
          followers: u.public_metrics?.followers_count,
          basis: "x_official_api",
        })),
        reason: null,
      };
    }
    if (["instagram", "facebook", "threads", "tiktok"].includes(source)) {
      const accountId = this.#channelAccountRows(source)[0].id;
      const status = this.social.status(source, accountId);
      if (!status.connected)
        return {
          rows: [],
          reason: `${status.label}. ${status.nextStep ?? ""} Pencarian tanpa akun pilih Apify, force URL publik, atau manual.`,
        };
      try {
        const result = await this.social.action(source, accountId, "analytics", { query: queryText });
        const rows = Array.isArray(result.rows) ? result.rows : result.profile ? [result.profile] : [];
        return {
          rows,
          reason: rows.length
            ? null
            : "Akun resmi terhubung, tetapi API resmi channel ini tidak memberi pencarian lead luas. Pakai Apify, force URL publik, atau manual untuk discovery.",
        };
      } catch (error) {
        return { rows: [], reason: error.plainMessage ?? error.message };
      }
    }
    if (source === "linkedin")
      return {
        rows: [],
        reason: "LinkedIn manual bookmarklet di browser user lalu impor CSV. Server tidak meminta linkedin.com.",
      };
    return { rows: [], reason: "Sumber discovery tidak dikenal." };
  }

  async discoveryRun(input = {}, entitlement = null) {
    const sources = [...new Set((input.sources ?? []).filter((s) => DISCOVERY_SOURCES[s]))];
    if (!sources.length) throw new Error("discovery_source_missing");
    const mode = ["official", "apify", "force", "manual"].includes(input.mode) ? input.mode : "official";
    if (mode === "force" && !input.riskAck)
      throw Object.assign(new Error("discovery_risk_ack_required"), {
        plainMessage:
          "Force butuh persetujuan risiko: dapat melanggar ToS, akun atau IP bisa diblokir, tanggung jawab penuh user.",
      });
    if (mode === "apify" && !input.riskAck)
      throw Object.assign(new Error("discovery_risk_ack_required"), {
        plainMessage:
          "Apify memakai actor dan token milik user. Setujui risiko ToS dan blokir platform, tanggung jawab penuh user.",
      });
    const estimate = this.discoveryEstimate({ ...input, sources }, entitlement);
    if (!estimate.withinQuota)
      throw Object.assign(new Error("discovery_quota_exceeded"), {
        plainMessage: `Kredit discovery tidak cukup. Butuh ${estimate.credits}, sisa ${estimate.creditsRemaining}. Turunkan volume.`,
      });
    const job = {
      id: randomUUID(),
      sources,
      mode,
      query: {
        keyword: input.keyword ?? "",
        location: input.location ?? "",
        niche: input.niche ?? "",
        followersMin: input.followersMin ?? null,
        followersMax: input.followersMax ?? null,
        engagementMin: input.engagementMin ?? null,
        hasWebsite: Boolean(input.hasWebsite),
        hasPhone: Boolean(input.hasPhone),
        hasEmail: Boolean(input.hasEmail),
      },
      estimate,
      state: "running",
      reasons: [],
      raw: 0,
      kept: 0,
      duplicates: 0,
      suppressed: 0,
      creditsUsed: 0,
      createdAt: this.#now(),
      riskAck:
        mode === "force" || mode === "apify"
          ? { at: this.#now(), mode, textVersion: "discovery-risk-v1", responsibility: "user" }
          : null,
    };
    let candidates = [];
    for (const source of sources) {
      try {
        const result = await this.#discoveryAdapter(source, { ...input, mode });
        if (result.reason) job.reasons.push({ source, reason: result.reason });
        job.raw += result.rows.length;
        job.creditsUsed += result.rows.length * DISCOVERY_SOURCES[source].creditPerProfile;
        candidates.push(...result.rows.map((row) => normalizeCandidate(row, source, job.query)));
      } catch (error) {
        job.reasons.push({ source, reason: error.plainMessage ?? error.message });
      }
    }
    if (input.enrichWebsite) {
      let enriched = 0;
      for (const candidate of candidates) {
        if (
          enriched >= 20 ||
          !candidate.website ||
          /(instagram|facebook|threads|linkedin|tiktok|x|twitter)\.com/i.test(candidate.website)
        )
          continue;
        try {
          const page = await this.#fetchPublic(candidate.website, { force: mode === "force" });
          const found = extractPublicContacts(page.html, page.url);
          candidate.email ||= found.emails[0] ?? "";
          candidate.phone ||= found.phones[0] ?? "";
          candidate.socials = { ...found.socials, ...candidate.socials };
          candidate.provenance = {
            ...candidate.provenance,
            enrichment: "website_public_contact",
            enrichedAt: this.#now(),
          };
          enriched += 1;
        } catch {}
      }
      job.enriched = enriched;
    }
    candidates = applyDiscoveryFilters(candidates, job.query);
    const existingKeys = new Set(this.data.leads.flatMap((lead) => candidateKeys({ ...lead, source: lead.source })));
    const optoutPhones = new Set(
      this.data.optouts.map((o) => {
        const d = String(o.phone ?? "").replace(/\D/g, "");
        return d.startsWith("0") ? `62${d.slice(1)}` : d;
      }),
    );
    const suppressedKeys = this.#suppressedKeys();
    const seen = new Set();
    const kept = [];
    for (const candidate of candidates) {
      const keys = candidateKeys(candidate);
      const rawDigits = String(candidate.phone ?? "").replace(/\D/g, "");
      const phoneDigits = rawDigits.startsWith("0") ? `62${rawDigits.slice(1)}` : rawDigits;
      if (
        (phoneDigits && optoutPhones.has(phoneDigits)) ||
        leadContactKeys({ ...candidate, phone: normalizePhone(candidate.phone) }).some((key) => suppressedKeys.has(key))
      ) {
        job.suppressed += 1;
        continue;
      }
      if (keys.some((key) => seen.has(key) || existingKeys.has(key))) {
        job.duplicates += 1;
        continue;
      }
      for (const key of keys) seen.add(key);
      const quality = scoreCandidate(candidate, job.query);
      kept.push({
        id: randomUUID(),
        jobId: job.id,
        ...candidate,
        phone: candidate.phone ? normalizePhone(candidate.phone) : "",
        score: quality.score,
        qualityReasons: quality.reasons,
        consent: consentRecord(`discovery_${candidate.source}`, {
          provenance: candidate.provenance ?? null,
          now: this.#now(),
        }),
        observations: observationsFor(candidate, {
          source: candidate.source,
          evidence: candidate.website || candidate.sourceRef || candidate.source,
          observedAt: candidate.provenance?.fetchedAt ?? this.#now(),
        }),
        state: "kept",
        createdAt: this.#now(),
      });
    }
    job.kept = kept.length;
    job.state = kept.length ? "done" : "done_empty";
    await this.#update((data) => {
      data.discoveryJobs ??= [];
      data.discoveryCandidates ??= [];
      data.discoveryJobs.push(job);
      data.discoveryCandidates.push(...kept);
      const usage = this.#discoveryUsage();
      data.discoveryUsage = { month: usage.month, creditsUsed: usage.creditsUsed + job.creditsUsed };
      this.#audit(data, "discovery_run", { sources, mode, raw: job.raw, kept: job.kept, creditsUsed: job.creditsUsed });
    });
    return { job, candidates: kept };
  }

  async discoveryCandidateDecision(candidateId, state) {
    if (!["kept", "rejected"].includes(state)) throw new Error("discovery_candidate_state_invalid");
    let found = null;
    await this.#update((data) => {
      found = (data.discoveryCandidates ?? []).find((c) => c.id === candidateId) ?? null;
      if (found) found.state = state;
    });
    if (!found) throw new Error("discovery_candidate_not_found");
    return found;
  }

  discoveryExportCsv(jobId = null) {
    const rows = (this.data.discoveryCandidates ?? []).filter((c) => !jobId || c.jobId === jobId);
    return toCsv(
      rows.map((c) => ({
        ...c,
        socials: Object.entries(c.socials ?? {})
          .map(([k, v]) => `${k}:${v}`)
          .join(" "),
      })),
      [
        "name",
        "handle",
        "phone",
        "email",
        "city",
        "category",
        "address",
        "website",
        "socials",
        "followers",
        "engagement",
        "score",
        "source",
      ],
    );
  }

  async discoveryCommit({
    jobId,
    candidateIds = null,
    destination = "database",
    segmentName = "",
    campaignName = "",
    template = "",
    channel = "whatsapp",
  } = {}) {
    const candidates = (this.data.discoveryCandidates ?? []).filter(
      (c) => c.jobId === jobId && c.state === "kept" && (!candidateIds || candidateIds.includes(c.id)),
    );
    if (destination === "campaign") this.requireApprovedProject();
    if (!candidates.length) throw new Error("discovery_no_candidates");
    if (destination === "export") return { destination, csv: this.discoveryExportCsv(jobId), count: candidates.length };
    const beforeIds = new Set(this.data.leads.map((l) => l.id));
    const imported = await this.importRows(candidates, `discovery_${candidates[0].source}`);
    const leadIds = this.data.leads.filter((l) => !beforeIds.has(l.id)).map((l) => l.id);
    await this.#update((data) => {
      for (const candidate of data.discoveryCandidates ?? [])
        if (candidates.some((c) => c.id === candidate.id)) candidate.state = "imported";
      this.#audit(data, "discovery_commit", { destination, count: candidates.length, added: imported.added });
    });
    if (destination === "database") return { destination, imported, leadIds };
    const segment = await this.segmentLeads({
      name: segmentName || `Discovery ${new Date(this.#now()).toISOString().slice(0, 10)}`,
      leadIds,
    });
    if (destination === "segment") return { destination, imported, leadIds, segment };
    if (destination === "campaign") {
      const campaign = await this.createCampaign({
        name: campaignName || segment.name,
        segmentId: segment.id,
        channel,
        template: template || "Halo {name}, kami ingin memperkenalkan layanan kami.",
      });
      const run = await this.runCampaign(campaign.id);
      return {
        destination,
        imported,
        leadIds,
        segment,
        campaign: run.campaign,
        drafted: run.drafted,
        approvalRequired: true,
      };
    }
    throw new Error("discovery_destination_invalid");
  }

  // ---- Settings ------------------------------------------------------------------
  getSettings(entitlement = null) {
    this.ensureProviderCatalogCheck("provider_loading");
    return {
      tabs: SETTING_TABS,
      settings: {
        ...this.data.settings,
        queue: this.queueSettings(),
        provider: this.providerSettings(),
        followup: normalizeFollowup(this.data.settings.followup ?? {}),
      },
      providerStatus: this.providerStatus(),
      localModels: this.#localStatusCache,
      queueStatus: this.queueStatus(),
      killSwitch: this.data.killSwitch,
      channels: this.channelStatus(),
      channelLimit: channelAccountLimit(entitlement),
      identity: this.identity(),
    };
  }

  async setSetting(tab, values) {
    if (tab === "whatsapp") tab = "channel";
    if (!SETTING_TABS.includes(tab)) throw new Error(`unknown_setting_tab:${tab}`);
    const clean = { ...(values ?? {}) };
    if (tab === "queue") Object.assign(clean, normalizeQueueSettings({ ...this.data.settings.queue, ...clean }));
    if (tab === "followup") Object.assign(clean, normalizeFollowup(clean));
    if (tab === "provider") {
      const { apiKey, deleteApiKey, ...rest } = clean;
      const current = this.providerSettings();
      const manualChosen = rest.source === "manual";
      const binderChosen = rest.source === "binder";
      // Choosing Sinkron dari BINDER without a live sync must say so plainly.
      // It must never fall through to manual and delete the sync state.
      if (binderChosen && current.source !== "binder" && current.binder?.state !== "synced")
        throw new Error("provider_binder_not_synced");
      const binderLocked = (current.source === "binder" || binderChosen) && !manualChosen;
      const targetProvider = binderLocked
        ? current.provider
        : isProviderId(rest.provider)
          ? rest.provider
          : current.provider;
      this.#secrets.providerApiKeys ??= {};
      this.#secrets.providerKeySources ??= {};
      if (!binderLocked) {
        if (manualChosen) delete this.#secrets.binderBrokerToken;
        if (deleteApiKey) {
          delete this.#secrets.providerApiKeys[targetProvider];
          delete this.#secrets.providerKeySources[targetProvider];
          if (targetProvider === current.provider) delete this.#secrets.providerApiKey;
        } else if (String(apiKey || "").trim()) {
          this.#secrets.providerApiKeys[targetProvider] = String(apiKey).trim();
          this.#secrets.providerKeySources[targetProvider] = "manual";
        }
      }
      const profiles = { ...current.profiles };
      if (!binderLocked) {
        const previousProfile = profiles[targetProvider] ?? { model: "", baseUrl: "" };
        const wantedModel = rest.model !== undefined ? String(rest.model || "").trim() : previousProfile.model;
        profiles[targetProvider] = {
          model: validProviderModel(targetProvider, wantedModel)
            ? wantedModel
            : previousProfile.model || providerDef(targetProvider).defaultModel,
          baseUrl: rest.baseUrl !== undefined ? String(rest.baseUrl || "").trim() : previousProfile.baseUrl,
        };
      }
      const nextInput = binderLocked
        ? {
            ...current,
            monthlyBudgetUsd: rest.monthlyBudgetUsd ?? current.monthlyBudgetUsd,
            inputPricePerMillionUsd: rest.inputPricePerMillionUsd ?? current.inputPricePerMillionUsd,
            outputPricePerMillionUsd: rest.outputPricePerMillionUsd ?? current.outputPricePerMillionUsd,
            maxOutputTokens: rest.maxOutputTokens ?? current.maxOutputTokens,
            temperature: rest.temperature ?? current.temperature,
            usage: current.usage,
            lastTest: current.lastTest,
          }
        : {
            ...current,
            ...rest,
            provider: targetProvider,
            model: profiles[targetProvider].model,
            baseUrl: profiles[targetProvider].baseUrl,
            profiles,
            source: "manual",
            binder: null,
            usage: current.usage,
            lastTest: current.lastTest,
          };
      Object.assign(clean, normalizeProviderSettings(nextInput));
      delete clean.apiKey;
      delete clean.deleteApiKey;
    }
    // Secrets never land in runtime-state.json; presence flags only.
    for (const key of Object.keys(clean)) {
      if (/token|key|secret|password/i.test(key)) {
        this.#secrets[key] = clean[key];
        clean[`${key}Set`] = Boolean(clean[key]);
        delete clean[key];
      }
    }
    if (tab === "provider") clean.apiKeySet = Boolean(providerApiKey(this.#secrets, clean.provider, clean));
    await this.#update((data) => {
      data.settings[tab] = { ...data.settings[tab], ...clean };
      this.#audit(data, "setting_updated", { tab });
    });
    return this.getSettings();
  }

  async schedulePost({ platform, text, at, accountId = null, media = null, approved = false }) {
    if (approved) this.requireApprovedProject();
    const post = {
      id: randomUUID(),
      platform: String(platform),
      text: String(text),
      at: Number(at),
      accountId,
      media: media
        ? {
            filename: String(media.filename ?? ""),
            mimetype: String(media.mimetype ?? ""),
            dataBase64: String(media.dataBase64 ?? ""),
          }
        : null,
      state: approved ? "queued" : "awaiting_approval",
      approvedAt: approved ? this.#now() : null,
      reason: null,
    };
    if (approved) await this.#processScheduledPost(post);
    await this.#update((data) => {
      data.scheduledPosts.push(post);
      this.#audit(data, "scheduled_post_queued", { platform: post.platform, state: post.state });
    });
    return post;
  }

  async approveScheduledPost(id) {
    this.requireApprovedProject();
    const post = this.data.scheduledPosts.find((p) => p.id === id);
    if (!post) throw new Error("scheduled_post_not_found");
    if (post.state !== "awaiting_approval") return post;
    post.approvedAt = this.#now();
    post.state = "queued";
    await this.#processScheduledPost(post);
    await this.#update((data) => {
      const row = data.scheduledPosts.find((p) => p.id === id);
      Object.assign(row, post);
      this.#audit(data, "scheduled_post_approved", { platform: post.platform, state: post.state });
    });
    return post;
  }

  async #processScheduledPost(post, persist = false) {
    // Mass posting stays queued, not held, until the plan is approved.
    if (!this.#activeProject()?.approved) return;
    if (!["instagram", "facebook", "threads", "linkedin", "tiktok"].includes(post.platform)) return;
    if (post.at > this.#now()) return;
    const finish = async () => {
      if (!persist) return;
      await this.#update((data) => {
        const row = data.scheduledPosts.find((p) => p.id === post.id);
        if (row) Object.assign(row, post);
      });
    };
    if (this.data.killSwitch) {
      post.state = "held";
      post.reason = "Stop Sending aktif.";
      await finish();
      return;
    }
    const queue = this.queueStatus();
    if (queue.quietHours || !queue.inWorkHours) {
      post.state = "held";
      post.reason = queue.label;
      await finish();
      return;
    }
    if (queue.intervalWaiting) {
      post.state = "held";
      post.reason = queue.label;
      await finish();
      return;
    }
    try {
      const result = await this.social.action(
        post.platform,
        post.accountId ?? this.#channelAccountRows(post.platform)[0].id,
        "post",
        { text: post.text, media: post.media },
      );
      post.state = "sent";
      post.providerId = result.id ?? null;
      post.reason = null;
      await this.#markSentForInterval();
    } catch (error) {
      post.state = "held";
      post.reason = error.plainMessage ?? error.message;
    }
    await finish();
  }
}
