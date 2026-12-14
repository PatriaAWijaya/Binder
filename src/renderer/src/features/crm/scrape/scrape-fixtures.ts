// Fixtures for the scrape settings panel test. Synthetic data only.
import type { CrmScrapeCredentialsStatus, CrmScrapeSettingsStatus, CrmScrapeText, ScrapePort } from "./scrape-port";

export const scrapeFixtureText: CrmScrapeText = {
  title: "Pengaturan scrape",
  description: "Data diambil dengan urutan ini. API resmi dahulu, lalu Apify, lalu scrape langsung.",
  loading: "Memuat pengaturan scrape",
  loadFailed: "Pengaturan scrape tidak dapat dimuat. Silakan coba lagi.",
  refresh: "Muat ulang pengaturan scrape",
  inactive: "Pengaturan scrape belum aktif. Aktifkan CRM Studio terlebih dahulu.",
  routeHeading: "Status jalur per sumber",
  routeOfficialConnected: "API resmi terhubung",
  routeOfficialNotConnected: "API resmi belum terhubung",
  routeOfficialNotAvailable: "Tidak ada API resmi untuk sumber ini",
  routeApifyConnected: "Apify terhubung",
  routeApifyNotConnected: "Apify belum terhubung",
  routeActorSet: "Actor Apify sudah diatur untuk sumber ini",
  routeActorNotSet: "Actor Apify belum diatur untuk sumber ini",
  routeDirectOn: "Scrape langsung aktif",
  routeDirectOff: "Scrape langsung nonaktif",
  credentialsTitle: "API resmi dan Apify",
  sourcePickerLabel: "Pilih sumber",
  credentialsDescription:
    "Simpan kredensial untuk tiap sumber. Kredensial tersegel di komputer ini dan tidak ditampilkan lagi.",
  connected: "Terhubung",
  notConnected: "Belum terhubung",
  noOfficialApi: "Tidak ada API resmi untuk sumber ini. Apify atau scrape langsung tetap bisa berjalan.",
  apify: "Apify",
  secretLabel: "Kunci API atau token",
  accountLabel: "Id akun Anda",
  actorLabel: (source) => `Actor Apify untuk sumber ini: ${source}`,
  save: "Simpan kredensial",
  saved: "Kredensial tersimpan.",
  saveFailed: "Kredensial tidak dapat disimpan. Tidak ada yang berubah.",
  remove: "Hapus kredensial",
  removed: "Kredensial terhapus.",
  test: "Uji koneksi",
  testOk: "Koneksi berfungsi.",
  testReason: {
    not_connected: "Belum ada kredensial tersimpan.",
    unauthorized: "Kredensial ditolak. Periksa kunci atau token.",
    forbidden: "Kredensial tidak punya akses ke API ini.",
    rate_limited: "API meminta kami memperlambat. Coba lagi nanti.",
    timeout: "API tidak menjawab tepat waktu.",
    network: "API tidak dapat dijangkau.",
    http_error: "API menjawab dengan kesalahan.",
    bad_response: "Jawaban API tidak dapat dibaca.",
  },
  formSealed:
    "Rahasia Anda disegel di komputer ini dan tidak akan ditampilkan lagi. Kolom tetap kosong sesudah disimpan.",
  formInstagramAccount: "Instagram memerlukan id akun milik Anda sendiri bersama tokennya.",
  formActorHelp: "Atur satu actor Apify untuk tiap sumber. Isi token Apify lagi saat menyimpan perubahan actor.",
  formSecretRequired: "Isi kunci API atau token terlebih dahulu. Belum ada yang disimpan.",
  formAccountRequired: "Isi id akun Instagram milik Anda terlebih dahulu. Belum ada yang disimpan.",
  removeConfirm: "Hapus kredensial tersimpan ini dari komputer ini?",
  removeConfirmYes: "Ya, hapus kredensial ini",
  goBack: "Kembali",
  forceHeading: "Scrape langsung dan risikonya",
  forceWarning:
    "Scrape langsung dapat melanggar ketentuan sebuah situs. Akun atau alamat internet Anda dapat diblokir. Risikonya ditanggung Anda. Kami menghormati robots.txt. Bila situs membalas 429 atau memblokir kami, kami berhenti dan tidak pernah mencoba mengelak. Data LinkedIn hanya berasal dari impor manual.",
  forceTurnOn: "Nyalakan scrape langsung",
  forceTurnOff: "Matikan scrape langsung",
  forceConfirmTitle: "Nyalakan scrape langsung?",
  forceConfirmBody: "Anda sudah membaca peringatan risiko di atas dan risikonya ditanggung Anda.",
  forceConfirmYes: "Ya, nyalakan scrape langsung",
  forceStatusOn: (date) => `Scrape langsung aktif. Pilihan tercatat Anda berubah pada ${date}.`,
  forceStatusOnNoDate: "Scrape langsung aktif.",
  forceStatusOff: "Scrape langsung nonaktif.",
  forceParked:
    "Selama scrape langsung nonaktif, pekerjaan yang jatuh ke scrape langsung akan parkir dan tidak mengambil data.",
  forceSaved: "Pilihan scrape langsung tersimpan.",
  forceFailed: "Pilihan scrape langsung tidak dapat disimpan. Tidak ada yang berubah.",
  intervalHeading: "Jeda antar permintaan",
  intervalLabel: "Jeda manual dalam milidetik",
  intervalHelp:
    "Kosongkan kolom untuk jeda acak yang sopan sebesar 2000 sampai 8000 milidetik per permintaan. Nilai manual boleh 2000 sampai 60000 milidetik.",
  intervalInvalid:
    "Isi bilangan bulat dari 2000 sampai 60000, atau kosongkan kolom untuk jeda acak. Belum ada yang disimpan.",
  intervalSave: "Simpan jeda manual",
  intervalClear: "Gunakan jeda acak",
  intervalCurrentManual: (ms) => `Jeda saat ini manual sebesar ${ms} milidetik per permintaan.`,
  intervalCurrentRandom: "Jeda saat ini acak antara 2000 dan 8000 milidetik per permintaan.",
  intervalSaved: "Jeda antar permintaan tersimpan.",
  intervalFailed: "Jeda antar permintaan tidak dapat disimpan. Tidak ada yang berubah.",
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
};

export const SCRAPE_SETTINGS: CrmScrapeSettingsStatus = {
  state: "active",
  forceEnabled: false,
  forceConfirmed: false,
  forceChangedAt: null,
  intervalMs: null,
};

export const SCRAPE_CREDENTIALS: CrmScrapeCredentialsStatus = {
  sources: [
    { source: "maps", hasOfficialApi: true, connected: false, updatedAt: null },
    { source: "wa_group", hasOfficialApi: false, connected: false, updatedAt: null },
    { source: "fb_group", hasOfficialApi: false, connected: false, updatedAt: null },
    { source: "tg_group", hasOfficialApi: true, connected: false, updatedAt: null },
    { source: "telegram", hasOfficialApi: true, connected: false, updatedAt: null },
    { source: "instagram", hasOfficialApi: true, connected: false, updatedAt: null },
    { source: "threads", hasOfficialApi: false, connected: false, updatedAt: null },
    { source: "tiktok", hasOfficialApi: false, connected: false, updatedAt: null },
    { source: "facebook", hasOfficialApi: true, connected: false, updatedAt: null },
  ],
  apify: { connected: false, actorSources: [], updatedAt: null },
};

export interface FakeScrapeState {
  settings: CrmScrapeSettingsStatus;
  credentials: CrmScrapeCredentialsStatus;
  savedInputs: unknown[];
  testOk: boolean;
}

export function createFakeScrapePort(state: FakeScrapeState): ScrapePort {
  return {
    getSettings: async () => state.settings,
    setSettings: async (input) => {
      state.settings = {
        state: "active",
        forceEnabled: input.forceEnabled,
        forceConfirmed: input.forceEnabled && input.forceConfirmed,
        forceChangedAt: "2026-12-13T08:00:00.000Z",
        intervalMs: input.intervalMs,
      };
      return state.settings;
    },
    getCredentials: async () => state.credentials,
    saveCredential: async (input) => {
      state.savedInputs.push(input);
      if (input.source === "apify") {
        state.credentials = {
          ...state.credentials,
          apify: {
            connected: true,
            actorSources: SCRAPE_CREDENTIALS.sources
              .map((row) => row.source)
              .filter((source) => Boolean(input.actors?.[source])),
            updatedAt: "2026-12-13T08:00:00.000Z",
          },
        };
      } else {
        state.credentials = {
          ...state.credentials,
          sources: state.credentials.sources.map((row) =>
            row.source === input.source ? { ...row, connected: true } : row,
          ),
        };
      }
      return { saved: true, reason: null, status: state.credentials };
    },
    deleteCredential: async (input) => {
      if (input.source === "apify") {
        state.credentials = { ...state.credentials, apify: { connected: false, actorSources: [], updatedAt: null } };
      } else {
        state.credentials = {
          ...state.credentials,
          sources: state.credentials.sources.map((row) =>
            row.source === input.source ? { ...row, connected: false } : row,
          ),
        };
      }
      return { deleted: true, status: state.credentials };
    },
    testCredential: async () =>
      state.testOk ? { ok: true, reason: null } : { ok: false, reason: "unauthorized" as const },
  };
}

export function freshFakeState(): FakeScrapeState {
  return {
    settings: { ...SCRAPE_SETTINGS },
    credentials: structuredClone(SCRAPE_CREDENTIALS),
    savedInputs: [],
    testOk: true,
  };
}
