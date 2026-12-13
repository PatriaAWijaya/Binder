// Fixtures for the job queue panel test. Synthetic data only.

import type {
  CrmCancelJobResult,
  CrmJobsStatus,
  CrmJobsText,
  CrmResetScrapeResult,
  CrmScrapeAllResult,
  CrmScrapeResetStatus,
  JobsPort,
} from "./jobs-port";

export const jobsFixtureText: CrmJobsText = {
  title: "Antrean pekerjaan",
  description:
    "Pekerjaan berjalan satu per satu di komputer ini. Draf tidak pernah dikirim. Scraping menunggu keputusan Anda dan belum mengambil data apa pun.",
  loading: "Memuat pekerjaan",
  refresh: "Segarkan",
  empty: "Belum ada pekerjaan.",
  inactive: "Antrean pekerjaan sedang tidak aktif.",
  failed: "Pekerjaan tidak bisa dimuat. Silakan coba lagi.",
  countsHeading: "Pekerjaan menurut status",
  scrapeAll: "Scrape semua sumber terdaftar",
  scrapeAllHelp:
    "Satu pekerjaan per sumber atau grup terdaftar di prospek Anda, maksimal 20 pekerjaan baru per tekan. Pekerjaan berjalan satu per satu. Belum ada data yang diambil.",
  scrapeAllBusy: "Mengantrekan pekerjaan scrape",
  scrapeAllResult: (queued, targets, duplicates, overLimit) =>
    `Diantrekan ${queued} dari ${targets} sumber atau grup terdaftar. Dilewati ${duplicates} yang sudah aktif dan ${overLimit} di atas batas untuk tekan berikutnya.`,
  scrapeAllNone: "Belum ada sumber atau grup terdaftar di prospek Anda.",
  scrapeAllFailed: "Pekerjaan scrape tidak bisa diantrekan. Silakan coba lagi.",
  cancel: "Batalkan pekerjaan",
  cancelDone: "Pekerjaan yang antre sudah dibatalkan.",
  cancelFailed: "Pekerjaan ini tidak bisa dibatalkan. Pekerjaan mungkin sudah tidak antre.",
  resetTitle: "Reset scrape grup",
  resetHelp:
    "Membatalkan pekerjaan scrape yang menunggu dalam antrean atau sedang dijeda. Pekerjaan yang sudah selesai tetap ada di riwayat. Lead, segmen, kampanye, dan draf Anda tidak diubah. Sesi WhatsApp, pemasangan, dan kode QR tidak diubah. Tidak ada pesan yang dikirim dan tidak ada data yang diambil. Pekerjaan scrape yang sedang berjalan tidak dibatalkan. Setelah reset, tombol Scrape semua bisa memasukkan sumber dan grup yang sama ke antrean lagi.",
  resetButton: "Reset scrape grup",
  resetConfirmTitle: "Reset scrape grup?",
  resetConfirmSummary: (queued, paused, history) =>
    `Pekerjaan antrean yang dibatalkan: ${queued}. Pekerjaan dijeda yang dibatalkan: ${paused}. Pekerjaan selesai yang tetap di riwayat: ${history}.`,
  resetConfirmUntouched:
    "Lead, segmen, kampanye, draf, dan sesi WhatsApp Anda tidak akan diubah. Tidak ada pesan yang dikirim dan tidak ada data yang diambil.",
  resetRunningNote: (running) =>
    `Pekerjaan scrape yang sedang berjalan: ${running}. Pekerjaan itu akan tetap berjalan dan tidak dibatalkan.`,
  resetConfirmButton: "Reset sekarang",
  resetCancelButton: "Kembali",
  resetBusy: "Sedang mereset pekerjaan scrape...",
  resetDone: (cancelledQueued, cancelledPaused, history) =>
    `Reset selesai. Pekerjaan antrean yang dibatalkan: ${cancelledQueued}. Pekerjaan dijeda yang dibatalkan: ${cancelledPaused}. Pekerjaan selesai yang tetap di riwayat: ${history}.`,
  resetNothing: "Tidak ada yang perlu direset. Tidak ada pekerjaan scrape yang menunggu atau dijeda.",
  resetRunningOnly: (running) =>
    `Tidak ada yang perlu direset. Pekerjaan scrape yang sedang berjalan: ${running}. Pekerjaan itu tidak dibatalkan.`,
  resetFailed: "Reset belum berhasil. Silakan coba lagi. Lead, kampanye, dan sesi WhatsApp Anda tidak disentuh.",
  column: {
    job: "Pekerjaan",
    source: "Sumber atau grup",
    status: "Status",
    reason: "Alasan",
    attempts: "Percobaan",
    action: "Aksi",
  },
  sourceLabel: {
    maps: "Google Maps",
    wa_group: "Grup WhatsApp",
    fb_group: "Grup Facebook",
    tg_group: "Grup Telegram",
    telegram: "Telegram",
    instagram: "Instagram",
    threads: "Threads",
    tiktok: "TikTok",
    facebook: "Facebook",
  },
  kindLabel: {
    segment: "Segmen",
    "score-tag": "Tag skor",
    "draft-followup": "Draf tindak lanjut",
    "campaign-run": "Jalankan kampanye",
    "campaign-batch": "Batch campaign",
    "tunda-sweep": "Sweep Tunda",
    "import-csv": "Impor CSV",
    "scrape-contract": "Kontrak scraping",
    "whatsapp-dispatch": "Kirim WhatsApp",
    scrape: "Scraping",
    enrichment: "Pengayaan data",
  },
  stateLabel: {
    antre: "Antre",
    berjalan: "Berjalan",
    jeda: "Jeda",
    selesai: "Selesai",
    gagal: "Gagal",
    dibatalkan: "Dibatalkan",
  },
  reasonLabel: {
    scrape_awaiting_verdict: "Menunggu keputusan Anda. Belum ada data yang diambil.",
    scrape_reset: "Dibatalkan oleh reset scrape.",
    enrichment_awaiting_verdict: "Menunggu keputusan Anda. Belum ada data yang ditambahkan.",
    scrape_consent_required: "Force scrape mati. Belum ada data yang diambil.",
    scrape_force_required: "Force scrape mati. Belum ada data yang diambil.",
    scrape_robots_disallowed: "Situs meminta perayap menjauhi halaman ini. Kami berhenti.",
    scrape_not_html: "Halaman itu bukan halaman web yang bisa kami baca. Tidak ada data yang diambil.",
    scrape_host_cooldown: "Situs meminta kami menunggu. Tugas akan dijalankan nanti.",
    scrape_rate_limited: "Situs meminta kami memperlambat. Kami berhenti.",
    scrape_blocked: "Situs menolak akses. Kami tidak mencoba menyiasatinya.",
    scrape_no_target: "Belum ada alamat untuk mengambil data.",
    scrape_http_error: "Situs menjawab dengan kesalahan.",
    scrape_fetch_failed: "Situs tidak dapat dijangkau.",
    scrape_linkedin_manual_only: "Data LinkedIn hanya berasal dari impor manual.",
    scrape_response_too_large: "Jawaban terlalu besar dan dihentikan.",
    enrichment_no_website: "Tidak ada lead dengan situs web untuk menambah data.",
    enrichment_not_implemented: "Penambahan data dari situs web berhenti sebelum selesai.",
    dispatch_refused_empty_allowlist: "Tidak dikirim. Daftar yang diizinkan masih kosong.",
    dispatch_via_main_only: "Tidak dikirim. Pesan hanya bisa keluar lewat saluran utama.",
    lead_held: "Prospek ini sedang ditahan.",
    lead_blocked: "Prospek ini diblokir.",
    lead_not_found: "Prospek ini tidak ditemukan.",
    campaign_not_found: "Kampanye ini tidak ditemukan.",
    campaign_has_no_segment: "Kampanye ini belum punya segmen.",
    batch_awaiting_approval: "Menunggu persetujuan Anda.",
    batch_kill_switch: "Ditahan. Kill switch sedang aktif.",
    batch_quiet_hours: "Ditahan. Jam tenang pukul 21.00 sampai 08.00 WIB.",
    batch_waiting_previous: "Menunggu batch sebelumnya selesai.",
    invalid_input: "Ada data yang tidak valid.",
    invalid_csv: "File CSV tidak valid.",
    too_many: "Jumlah item dalam pekerjaan ini terlalu banyak.",
    unknown_source: "Sumber ini tidak dikenal.",
    unknown_job: "Jenis pekerjaan ini tidak dikenal.",
    job_timeout: "Pekerjaan terlalu lama dan dihentikan.",
    job_claim_lost: "Pekerjaan dijeda atau dibatalkan saat berjalan.",
    worker_interrupted: "Pekerjaan terputus. Pekerjaan bisa berjalan lagi.",
    gateway_unavailable: "Layanan belum bisa dihubungi sekarang.",
    internal_error: "Terjadi masalah di sistem kami.",
    unknown: "Alasannya belum diketahui.",
  },
};

export const INACTIVE_JOBS: CrmJobsStatus = {
  state: "inactive",
  jobs: [],
  counts: { antre: 0, berjalan: 0, jeda: 0, selesai: 0, gagal: 0, dibatalkan: 0, total: 0 },
};

export const ACTIVE_JOBS: CrmJobsStatus = {
  state: "active",
  jobs: [
    {
      id: "11111111-1111-4111-8111-111111111111",
      kind: "scrape",
      source: "wa_group",
      group: "Grup Sintetis Satu",
      state: "jeda",
      reason: "scrape_awaiting_verdict",
      attempts: 1,
      createdAt: "2026-12-13T03:00:00.000Z",
      finishedAt: "2026-12-13T03:00:02.000Z",
    },
    {
      id: "22222222-2222-4222-8222-222222222222",
      kind: "segment",
      source: null,
      group: null,
      state: "selesai",
      reason: null,
      attempts: 1,
      createdAt: "2026-12-13T03:01:00.000Z",
      finishedAt: "2026-12-13T03:01:02.000Z",
    },
    {
      id: "33333333-3333-4333-8333-333333333333",
      kind: "whatsapp-dispatch",
      source: null,
      group: null,
      state: "gagal",
      reason: "dispatch_refused_empty_allowlist",
      attempts: 1,
      createdAt: "2026-12-13T03:02:00.000Z",
      finishedAt: "2026-12-13T03:02:02.000Z",
    },
  ],
  counts: { antre: 0, berjalan: 0, jeda: 1, selesai: 1, gagal: 1, dibatalkan: 0, total: 3 },
};

export const SCRAPE_ALL_RESULT: CrmScrapeAllResult = {
  done: true,
  reason: null,
  targets: 3,
  queued: 2,
  duplicates: 1,
  overLimit: 0,
};

export const CANCEL_RESULT: CrmCancelJobResult = { done: true, reason: null };

export const SCRAPE_RESET_STATUS: CrmScrapeResetStatus = {
  state: "active",
  queued: 2,
  paused: 1,
  running: 0,
  history: 3,
};

export const RESET_SCRAPE_RESULT: CrmResetScrapeResult = {
  done: true,
  reason: null,
  cancelledQueued: 2,
  cancelledPaused: 1,
  running: 0,
  history: 6,
};

export function createFakeJobsPort(status: CrmJobsStatus = ACTIVE_JOBS): JobsPort {
  return {
    getJobs: async () => status,
    scrapeAll: async () => SCRAPE_ALL_RESULT,
    cancelJob: async () => CANCEL_RESULT,
    getScrapeReset: async () => SCRAPE_RESET_STATUS,
    resetScrape: async () => RESET_SCRAPE_RESULT,
  };
}
