// Synthetic shell fixtures for tests only. This data never reaches a real
// profile or database. The shipped build seeds nothing.

import type { CrmShellText, ShellPort } from "./shell-port";

export const shellFixtureText: CrmShellText = {
  title: "CRM Studio",
  railLabel: "Halaman CRM Studio",
  dashboard: "Dashboard",
  database: "Database",
  campaign: "Campaign",
  chat: "Chat",
  setting: "Setting",
  connectedAccounts: "List Connected Account",
  projects: "Project",
  databaseByProject: "List Database by Project",
  inboxList: "List Inbox",
  accountName: "Nama akun",
  projectName: "Nama project",
  databaseName: "Nama database",
  databaseSource: "Sumber database",
  scrapeData: "Scrape Data",
  sourceChannel: "Source Channel",
  groupChannel: "Grup Channel",
  scrapeCommand: "Perintah scrape",
  scrape: "Scrape",
  campaignName: "Nama Campaign",
  channelName: "Nama Channel",
  campaignCommand: "Perintah campaign",
  attachMedia: "Attach Media",
  link: "Link",
  runCampaign: "Run Campaign",
  inbox: "Inbox",
  funnelStatus: "Status Funnel",
  inboxPerFunnel: "Jumlah inbox per funnel",
  allProjects: "Semua project",
  allDatabases: "Semua database",
  allSources: "Semua sumber",
  allCampaigns: "Semua campaign",
  noAccount: "Belum ada akun terhubung",
  connectWhatsapp: "Hubungkan WhatsApp di Setting",
  emptyProjects: "Belum ada project.",
  emptyDatabases: "Belum ada database.",
  emptyInbox: "Inbox kosong.",
  goDatabase: "Buka Database",
  goCampaign: "Buka Campaign",
  goChat: "Buka Chat",
  leadCount: (count) => `${count} lead`,
  draftWaiting: "Draf menunggu persetujuan",
  queued: "Disetujui masuk antrean",
  localNote: "Catatan lokal.",
  scrapeNote: "Scrape mengantrekan sumber terdaftar.",
  scrapeQueued: (queued, targets) => `Scrape terantre: ${queued} dari ${targets} target.`,
  scrapeNone: "Belum ada target scrape.",
  scrapeFailed: "Scrape gagal.",
  notConnectedBackend: "Belum tersambung ke backend",
  mediaLinkNote: "Attach Media dan Link belum tersambung.",
  runNote: "Jam tenang 21.00-08.00 WIB berlaku.",
  runDone: (batches, eligible) => `Terencana: ${batches} batch, ${eligible} lead.`,
  runFailed: "Campaign gagal direncanakan.",
  batchResults: "Hasil batch",
  emptyBatches: "Belum ada batch.",
  killSwitch: "Kill switch",
  killOn: "Nyalakan kill switch",
  killOff: "Matikan kill switch",
  killDone: "Kill switch diperbarui.",
  approveFirstBatch: "Setujui batch pertama",
  approveDone: "Batch pertama disetujui.",
  chatEmpty: "Pilih lead dari inbox.",
  guardrailNote: "Kill switch, batch pertama, jam tenang, opt out berlaku.",
  loading: "Membaca data.",
  inactive: "CRM Studio belum aktif.",
  failed: "Data gagal dibaca.",
  refresh: "Muat ulang",
  whatsappLabel: "WhatsApp",
  whatsappStatus: {
    unlinked: "Belum terhubung",
    "waiting-scan": "Menunggu scan",
    connected: "Terhubung",
    disconnected: "Terputus",
    failed: "Gagal",
  },
  licenceStatus: {
    owner: "Akun owner",
    none: "Belum ada lisensi",
    active: "Lisensi aktif",
    expired: "Lisensi berakhir",
    invalid: "Lisensi tidak bisa dipakai",
  },
  stageLabel: {
    all: "Semua tahapan",
    cold: "Cold",
    warm: "Warm",
    hot: "Hot",
    tunda: "Tunda",
    blokir: "Blokir",
    invalid: "Nomor tidak valid",
    none: "Belum ada tahapan",
  },
  channelLabel: (value) => (value === "whatsapp" ? "WhatsApp" : value),
  campaignStatusLabel: (value) => value,
  sourceLabel: { maps: "Google Maps", wa_group: "Grup WhatsApp" },
  batchStateLabel: { antre: "Antre", "menunggu-approval": "Menunggu persetujuan" },
  approveDraft: "Setujui draf",
  rejectDraft: "Tolak draf",
  noMessages: "Belum ada pesan.",
  directionLabel: (value) => value,
  messageStatusLabel: (value) => value,
};

export const EMPTY_OVERVIEW = {
  state: "active" as const,
  funnel: { cold: 0, warm: 0, hot: 0, tunda: 0, blokir: 0, invalid: 0, total: 0 },
  segments: [],
  campaigns: [],
  drafts: [],
};

export const FILLED_OVERVIEW = {
  state: "active" as const,
  funnel: { cold: 2, warm: 1, hot: 1, tunda: 0, blokir: 0, invalid: 0, total: 4 },
  segments: [{ id: "seg-1", name: "Database Sintetis", leadCount: 4 }],
  campaigns: [
    {
      id: "camp-1",
      name: "Project Sintetis",
      channel: "whatsapp",
      status: "berjalan",
      segmentName: "Database Sintetis",
      leadCount: 4,
      cold: 2,
      warm: 1,
      hot: 1,
    },
  ],
  drafts: [
    {
      id: "draft-1",
      leadId: "lead-1",
      leadName: "Lead Sintetis",
      held: false,
      stage: "cold" as const,
      campaignName: "Project Sintetis",
      channel: "whatsapp",
      body: "Draf sintetis.",
      createdAt: "2026-12-16T00:00:00.000Z",
      queued: false,
      queueNote: null,
    },
  ],
};

export function createFakeShellPort(filled = true): ShellPort & { calls: string[] } {
  const calls: string[] = [];
  return {
    calls,
    getOverview: async () => (filled ? FILLED_OVERVIEW : EMPTY_OVERVIEW),
    getWhatsapp: async () => ({ state: "unlinked" as const, reason: null, qr: null }),
    getLicence: async () => ({ state: "owner" as const, tier: null, accounts: null, expiresAt: null, reason: null }),
    getBatches: async () => ({ state: "active" as const, campaigns: [], batches: [] }),
    scrapeAll: async () => {
      calls.push("scrapeAll");
      return { done: true, reason: null, queued: 1, targets: 1, duplicates: 0, overLimit: 0 };
    },
    planBatches: async () => {
      calls.push("planBatches");
      return { done: true, reason: null, batches: 1, eligible: 4, refusedHeld: 0, refusedBlocked: 0, refusedOptout: 0 };
    },
    approveBatches: async () => {
      calls.push("approveBatches");
      return { done: true, reason: null };
    },
    setKillSwitch: async () => {
      calls.push("setKillSwitch");
      return { done: true, reason: null };
    },
    getLead: async () => ({
      state: "active" as const,
      lead: {
        id: "lead-1",
        name: "Lead Sintetis",
        phone: "6281200000000",
        otherPhone: null,
        email: null,
        website: null,
        social: null,
        address: null,
        city: "Surabaya",
        category: null,
        score: 70,
        source: "maps",
        stage: "cold" as const,
        campaignId: "camp-1",
        campaignName: "Project Sintetis",
        validPhone: true,
        held: false,
        reason: null,
        cta: null,
        conversationStep: 1,
        segments: ["Database Sintetis"],
        segmentIds: ["seg-1"],
        messages: [],
        updatedAt: null,
      },
    }),
    approveDraft: async () => {
      calls.push("approveDraft");
      return { done: true };
    },
    rejectDraft: async () => {
      calls.push("rejectDraft");
      return { done: true };
    },
  };
}
