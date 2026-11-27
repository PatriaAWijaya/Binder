import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/menu";

export const messages = {
  "menu.stopAllAgents": "Hentikan semua agen",
  "menu.checkForUpdates": "Periksa Pembaruan…",
  "menu.preferences": "Pengaturan…",
  "menu.actualSize": "Ukuran Sebenarnya",
  "menu.zoomIn": "Perbesar",
  "menu.zoomOut": "Perkecil",
  "menu.copyLink": "Salin Tautan",
  "menu.copyImage": "Salin Gambar",
  "menu.quit": "Keluar dari BINDER",
  "menu.quitConfirmTitle": "Keluar dari BINDER?",
  "menu.quitConfirmBody": "Agen dan rutinitas berhenti sampai Anda membuka BINDER lagi.",
  "menu.quitConfirm": "Keluar",
  "menu.quitHint": "Tahan ⌘Q atau tekan dua kali untuk keluar",
  "menu.closeWorkingTitle": { one: "{count} agen masih bekerja", other: "{count} agen masih bekerja" },
  "menu.closeWorkingBody":
    "Jika Anda keluar dari BINDER, agen berhenti. Biarkan tetap berjalan agar mereka selesai. Untuk menampilkan jendela lagi, buka BINDER.",
  "menu.closeKeepRunning": "Tetap Berjalan",
  "menu.trayOpen": "Buka BINDER",
  "menu.trayQuit": "Keluar dari BINDER",
  "menu.trayTooltip": "BINDER",
  "menu.hideDynamicIsland": "Sembunyikan Dynamic Island",
  "menu.undo": "Urungkan",
  "menu.redo": "Ulangi",
  "menu.cut": "Potong",
  "menu.copy": "Salin",
  "menu.paste": "Tempel",
  "menu.pasteAndMatchStyle": "Tempel dan Samakan Gaya",
  "menu.delete": "Hapus",
  "menu.selectAll": "Pilih Semua",
} as const satisfies PartialTranslation<typeof source>;
