// Indonesian example text for tests and stories only. Not for production use.
import type { CrmMigrationCounts, CrmMigrationStatus, CrmMigrationText, MigrationPort } from "./migration-port";

export const migrationFixtureText: CrmMigrationText = {
  title: "Pindahkan Data Lama",
  description:
    "Halaman ini memindahkan data CRM dari berkas lama ke aplikasi ini. Pesan tidak akan dikirim oleh proses ini.",
  statusHeading: "Status pemindahan",
  loading: "Memuat status pemindahan",
  statusLabel: {
    idle: "Belum ada impor",
    running: "Sedang memindahkan data",
    done: "Data lama sudah pindah",
    failed: "Pemindahan belum berhasil",
  },
  statusDescription: {
    idle: "Belum ada data lama yang dipindahkan. Impor akan mengganti data saat ini setelah salinan data dibuat. Prospek yang ditahan tidak pernah dikirim dan impor tidak mengirim pesan apa pun.",
    running:
      "Data sedang dipindahkan. Data saat ini akan diganti setelah salinan dibuat. Tidak ada pesan yang dikirim dan prospek yang ditahan tidak pernah dikirim.",
    done: "Data lama sudah menggantikan data saat ini. Salinan data sebelumnya disimpan. Tidak ada pesan yang dikirim oleh impor dan prospek yang ditahan tidak pernah dikirim.",
    failed:
      "Pemindahan tidak selesai. Impor tidak mengirim pesan apa pun dan prospek yang ditahan tidak pernah dikirim. Lihat alasan dan langkah pemulihan di bawah.",
  },
  noBackup: "Belum ada salinan data sebelumnya.",
  backupReady: "Salinan data sebelumnya tersedia dan bisa dipulihkan.",
  countsHeading: "Jumlah data yang dipindahkan",
  countLabel: {
    leads: "Prospek",
    segments: "Segmen",
    leadSegments: "Prospek per segmen",
    sent: "Sudah terkirim",
    pilotCoordinates: "Koordinat pilot",
    held: "Ditahan",
    tables: "Tabel",
  },
  actionLabel: {
    import: "Impor Data Lama",
    restore: "Pulihkan Data Sebelumnya",
    busy: "Mohon tunggu",
    confirmImport: "Ya Impor Data Lama",
    confirmRestore: "Ya Pulihkan Data Sebelumnya",
    cancel: "Batal",
  },
  confirmImportTitle: "Impor data lama sekarang?",
  confirmImportBody:
    "Data saat ini akan diganti dengan isi berkas yang Anda pilih. Salinan data saat ini dibuat lebih dulu. Tidak ada pesan yang dikirim.",
  confirmRestoreTitle: "Pulihkan data sebelumnya?",
  confirmRestoreBody:
    "Data saat ini akan diganti dengan salinan yang dibuat sebelum impor terakhir. Tidak ada pesan yang dikirim.",
  reasonText: {
    "invalid-dump": "Berkas yang dipilih bukan data lama yang valid.",
    "unsupported-dump": "Versi berkas ini belum didukung.",
    "verification-failed": "Data setelah dipindahkan tidak cocok dengan isi berkas asal.",
    "database-unavailable": "Basis data tidak dapat dibuka.",
    "no-backup": "Belum ada salinan data sebelumnya untuk dipulihkan.",
    "storage-full": "Ruang penyimpanan di komputer ini penuh.",
    "file-unreadable": "Berkas tidak dapat dibaca.",
    unknown: "Terjadi masalah yang tidak dikenal.",
  },
  recoveryText: {
    "invalid-dump": "Pilih berkas data lama yang benar lalu tekan Impor Data Lama.",
    "unsupported-dump": "Gunakan berkas dari versi yang didukung lalu tekan Impor Data Lama.",
    "verification-failed": "Tekan Pulihkan Data Sebelumnya untuk mengembalikan data semula.",
    "database-unavailable": "Tutup aplikasi lalu buka kembali, kemudian coba lagi.",
    "no-backup": "Tekan Impor Data Lama lebih dulu agar salinan data dibuat.",
    "storage-full": "Kosongkan ruang penyimpanan lalu tekan Impor Data Lama lagi.",
    "file-unreadable": "Pastikan berkas tidak sedang dipakai aplikasi lain lalu tekan Impor Data Lama lagi.",
    unknown: "Coba lagi nanti dan jika masih gagal tekan Pulihkan Data Sebelumnya.",
  },
};

const COUNTS: CrmMigrationCounts = {
  leads: 183,
  segments: 11,
  leadSegments: 276,
  sent: 2,
  pilotCoordinates: 71,
  held: 18,
  tables: 20,
};

export const IDLE_NO_BACKUP: CrmMigrationStatus = {
  state: "idle",
  hasBackup: false,
  counts: null,
  reason: null,
};

export const IDLE_WITH_BACKUP: CrmMigrationStatus = {
  state: "idle",
  hasBackup: true,
  counts: null,
  reason: null,
};

export const RUNNING: CrmMigrationStatus = {
  state: "running",
  hasBackup: true,
  counts: null,
  reason: null,
};

export const DONE: CrmMigrationStatus = {
  state: "done",
  hasBackup: true,
  counts: { ...COUNTS },
  reason: null,
};

export const FAILED_INVALID: CrmMigrationStatus = {
  state: "failed",
  hasBackup: true,
  counts: null,
  reason: "invalid-dump",
};

export interface FakeMigrationPort extends MigrationPort {
  calls: { getStatus: number; importDump: number; restorePrevious: number };
}

export function createFakeMigrationPort(options?: {
  status?: CrmMigrationStatus;
  importOutcome?: CrmMigrationStatus;
  restoreOutcome?: CrmMigrationStatus;
}): FakeMigrationPort {
  let current: CrmMigrationStatus = options?.status ?? IDLE_NO_BACKUP;
  const importOutcome = options?.importOutcome ?? DONE;
  const restoreOutcome = options?.restoreOutcome ?? IDLE_WITH_BACKUP;
  const calls = { getStatus: 0, importDump: 0, restorePrevious: 0 };
  return {
    calls,
    async getStatus() {
      calls.getStatus += 1;
      return current;
    },
    async importDump() {
      calls.importDump += 1;
      current = importOutcome;
      return current;
    },
    async restorePrevious() {
      calls.restorePrevious += 1;
      current = restoreOutcome;
      return current;
    },
  };
}
