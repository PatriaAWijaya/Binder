import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/status/remote";

export const messages = {
  "status.remote.setupMacOnly": "Penyiapan izin tersedia di macOS.",
  "status.remote.setupInstallHost": "Pasang komponen host desktop jarak jauh, lalu periksa lagi.",
  "status.remote.setupUpdateRuntime": "Perbarui runtime desktop jarak jauh untuk memeriksa izin macOS.",
  "status.remote.setupCheckFailed":
    "Sunshine tidak dapat menyelesaikan pemeriksaan izin. Periksa sesi host, lalu coba lagi.",
  "status.remote.setupServiceFailed":
    "Layanan desktop jarak jauh tidak dapat dimulai. Periksa apakah pengguna macOS ini punya sesi GUI aktif.",
  "status.remote.connectingSunshine": "Menghubungkan lewat Sunshine…",
  "status.remote.switchingMonitor": "Mengganti monitor yang dibagikan…",
  "status.remote.controlConnected": "Kendali jarak jauh terhubung.",
  "status.remote.controlFailed": "Kendali jarak jauh gagal.",
  "status.remote.stagePreferences": "Memuat preferensi chat lokal: {reason}",
  "status.remote.stageConnection": "Menghubungkan ke desktop: {reason}",
  "status.remote.stageCompatibility": "Memeriksa kompatibilitas desktop: {reason}",
  "status.remote.stageAgents": "Memuat agen: {reason}",
  "status.remote.stageReads": "Memuat status baca: {reason}",
  "status.remote.suspendedDetail": "Perbarui BINDER Mobile atau aplikasi desktop sebelum menghubungkan.\n{detail}",
  "status.remote.cooldownDetail":
    "Koneksi gagal sesudah {limit} percobaan. Mencoba lagi dalam {minutes}:{seconds}.\n{detail}",
  "status.remote.cooldown": "Koneksi gagal sesudah {limit} percobaan. Mencoba lagi dalam {minutes}:{seconds}.",
  "status.remote.connectionLostDetail": {
    one: "Koneksi terputus. Mencoba lagi dalam {count} dtk.\n{detail}",
    other: "Koneksi terputus. Mencoba lagi dalam {count} dtk.\n{detail}",
  },
  "status.remote.connectionLost": {
    one: "Koneksi terputus. Mencoba lagi dalam {count} dtk.",
    other: "Koneksi terputus. Mencoba lagi dalam {count} dtk.",
  },
  "status.remote.attemptFailedDetail": {
    one: "Percobaan koneksi gagal. Mencoba lagi dalam {count} dtk.\n{detail}",
    other: "Percobaan koneksi gagal. Mencoba lagi dalam {count} dtk.\n{detail}",
  },
  "status.remote.attemptFailed": {
    one: "Percobaan koneksi gagal. Mencoba lagi dalam {count} dtk.",
    other: "Percobaan koneksi gagal. Mencoba lagi dalam {count} dtk.",
  },
  "status.remote.reconnectingDetail": {
    one: "Menghubungkan lagi {attempt}/{count}\n{detail}",
    other: "Menghubungkan lagi {attempt}/{count}\n{detail}",
  },
  "status.remote.reconnecting": {
    one: "Menghubungkan lagi {attempt}/{count}",
    other: "Menghubungkan lagi {attempt}/{count}",
  },
  "status.remote.messageCut":
    "[{size} MB pesan ini tidak ditampilkan di perangkat ini. Buka di komputer yang menjalankan server untuk membaca semuanya.]",
} as const satisfies PartialTranslation<typeof source>;
