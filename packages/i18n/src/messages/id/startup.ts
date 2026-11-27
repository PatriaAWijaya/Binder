import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/startup";

export const messages = {
  "startup.failedTitle": "BINDER tidak bisa dimulai",
  "startup.failedBody":
    "{message}\n\nData lokal Anda tidak direset atau ditimpa. Lihat panduan pemecahan masalah untuk langkah pemulihan.",
  "startup.archiveChangedTitle": "Berkas BINDER diubah",
  "startup.archiveChangedBody":
    "Program lain mengubah berkas BINDER app.asar. BINDER masih berjalan sekarang, tetapi tidak akan terbuka sesudah Anda keluar.\n\nUntuk memperbaiki BINDER, instal lagi. Data lokal Anda tetap ada.",
  "startup.archiveChangedDownload": "Unduh BINDER",
  "startup.filesDamagedBody":
    "Beberapa berkas BINDER rusak atau hilang.\n\nUntuk memperbaiki BINDER, instal lagi. Data lokal Anda tetap ada.",
  "startup.newerDataUpdatingTitle": "Memperbarui BINDER",
  "startup.newerDataUpdatingBody":
    "Versi BINDER yang lebih baru menyimpan data Anda. BINDER menginstal versi terbaru lalu terbuka lagi.\n\nData lokal Anda tidak direset atau ditimpa.",
  "startup.newerDataTitle": "Instal BINDER terbaru",
  "startup.newerDataBody":
    "Versi BINDER yang lebih baru menyimpan data Anda, dan versi ini ({version}) tidak dapat membukanya. Instal versi terbaru untuk membuka data Anda.\n\nData lokal Anda tidak direset atau ditimpa.",
  "startup.newerDataDownload": "Unduh BINDER",
  "startup.newerDataGuide": "Buka panduan",
  "startup.newerDataQuit": "Keluar",
  "startup.newerDataLoopTitle": "BINDER terbaru tidak terbuka",
  "startup.newerDataLoopBody":
    "Versi BINDER yang lebih baru menyimpan data Anda, dan versi ini ({version}) tidak dapat membukanya. BINDER {loopVersion} berhenti sebelum terbuka beberapa kali berturut-turut, jadi tidak diinstal lagi.\n\nInstal versi yang lebih baru dari {loopVersion} bila tersedia. Untuk bantuan, buka panduan.\n\nData lokal Anda tidak direset atau ditimpa.",
  "startup.newerDataReleases": "Tampilkan rilis",
  "startup.recoveryWindowTitle": "Pemulihan BINDER",
  "startup.recoveryTitle": "BINDER tidak terbuka",
  "startup.recoveryBody": {
    one: "BINDER {version} berhenti sebelum terbuka, {count} kali berturut-turut. Data lokal Anda tidak direset atau ditimpa.",
    other:
      "BINDER {version} berhenti sebelum terbuka, {count} kali berturut-turut. Data lokal Anda tidak direset atau ditimpa.",
  },
  "startup.recoveryHint":
    "Coba lagi, atau instal versi terakhir yang terbuka. Untuk bantuan, ekspor diagnostik dan kirim berkasnya bersama laporan Anda.",
  "startup.recoveryHintLatest":
    "BINDER tidak menemukan versi sebelumnya yang dapat membuka data Anda. Coba lagi, atau instal versi terbaru. Untuk bantuan, ekspor diagnostik dan kirim berkasnya bersama laporan Anda.",
  "startup.recoveryRetry": "Coba lagi",
  "startup.recoveryPreviousVersion": "Unduh versi sebelumnya",
  "startup.recoveryLatestVersion": "Unduh versi terbaru",
  "startup.recoveryExportDiagnostics": "Ekspor diagnostik",
  "startup.recoveryOpenDataFolder": "Buka folder data",
  "startup.recoveryQuit": "Keluar",
  "startup.recoveryDiagnosticsSaved": "Berkas diagnostik tersimpan.",
  "startup.recoveryActionFailed": "BINDER tidak dapat melakukan tindakan ini.",
} as const satisfies PartialTranslation<typeof source>;
