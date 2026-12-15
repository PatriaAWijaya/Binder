// Story and test fixture only.
// Example Indonesian text lives here, never in production code.
// Production text comes from the i18n catalog at integration time.

import type { CrmWhatsappLinkStatus, CrmWhatsappText, WhatsappLinkPort } from "./whatsapp-port";

export const whatsappFixtureText: CrmWhatsappText = {
  title: "WhatsApp di komputer ini",
  description: "Tautkan WhatsApp supaya CRM Studio bisa memakai nomor Anda dari komputer ini.",
  statusHeading: "Status tautan",
  statusLabel: {
    unlinked: "Belum tertaut",
    "waiting-scan": "Menunggu pindai",
    connected: "Tersambung",
    disconnected: "Terputus",
    failed: "Gagal menautkan",
  },
  statusDescription: {
    unlinked: "WhatsApp belum tertaut. Tekan tombol di bawah lalu pindai kode QR dengan ponsel Anda.",
    "waiting-scan": "Kode QR siap dipindai. Kode diperbarui sendiri bila kedaluwarsa.",
    connected: "WhatsApp tersambung dan siap dipakai CRM Studio.",
    disconnected: "Tautan WhatsApp sedang terputus. Sambungkan lagi untuk melanjutkan.",
    failed: "WhatsApp belum bisa ditautkan. Baca penyebabnya lalu tekan tombol pemulihan.",
  },
  waitingPreparing: "Kode QR sedang disiapkan. Tunggu sebentar.",
  checkingLabel: "Memeriksa status tautan",
  checkingDescription: "Membaca status tautan WhatsApp yang sebenarnya. Tunggu sebentar.",
  stepsHeading: "Cara menautkan",
  stepOpen: "Buka WhatsApp di ponsel Anda.",
  stepLinked: "Pilih Perangkat Tertaut lalu Tautkan Perangkat.",
  stepScan: "Arahkan kamera ponsel ke kode QR di bawah ini.",
  qrLabel: "Kode QR untuk menautkan WhatsApp",
  qrPreparing: "Kode QR sedang disiapkan.",
  qrExpired: "Kode QR berhenti diperbarui. Tekan Muat Ulang Kode QR untuk melanjutkan.",
  actionLabel: {
    link: "Tautkan WhatsApp",
    reconnect: "Sambungkan Lagi",
    refreshQr: "Muat Ulang Kode QR",
    unlink: "Putuskan Tautan WhatsApp",
    confirmUnlink: "Ya, Putuskan Tautan",
    cancel: "Batal",
    cancelLinking: "Batalkan Penautan",
    busy: "Sedang Bekerja",
  },
  confirmUnlinkText: "Tautan akan diputuskan. Anda perlu memindai kode QR lagi bila ingin menautkan kembali.",
  reasonText: {
    "gateway-inactive": {
      message: "CRM Studio belum aktif. Nyalakan CRM Studio di atas lalu periksa lagi.",
      recoveryLabel: "Periksa Lagi",
    },
    "gateway-unreachable": {
      message: "Layanan WhatsApp belum menjawab. Pastikan aplikasi tetap terbuka lalu periksa lagi.",
      recoveryLabel: "Periksa Lagi",
    },
    "session-failed": {
      message: "Sesi WhatsApp berhenti bekerja. Tautkan ulang dengan kode QR baru.",
      recoveryLabel: "Tautkan Ulang WhatsApp",
    },
    "passkey-required": {
      message:
        "WhatsApp meminta langkah keamanan tambahan yang belum bisa dilakukan di sini. Tautkan ulang untuk mencoba lagi.",
      recoveryLabel: "Tautkan Ulang WhatsApp",
    },
    "unlink-incomplete": {
      message:
        "Tautan di komputer ini sudah dihapus. Periksa Perangkat Tertaut di ponsel dan hapus perangkat ini bila masih ada.",
      recoveryLabel: "Periksa Lagi",
    },
    unknown: {
      message:
        "Penautan gagal karena sebab yang belum diketahui. Coba tautkan ulang dan hubungi bantuan bila tetap gagal.",
      recoveryLabel: "Tautkan Ulang WhatsApp",
    },
  },
};

export const UNLINKED: CrmWhatsappLinkStatus = { state: "unlinked", reason: null, qr: null };
export const WAITING: CrmWhatsappLinkStatus = { state: "waiting-scan", reason: null, qr: "FAKE-QR-1" };
export const CONNECTED: CrmWhatsappLinkStatus = { state: "connected", reason: null, qr: null };
export const DISCONNECTED: CrmWhatsappLinkStatus = { state: "disconnected", reason: null, qr: null };
export const FAILED_SESSION: CrmWhatsappLinkStatus = { state: "failed", reason: "session-failed", qr: null };

type FakeOutcome = CrmWhatsappLinkStatus | Promise<CrmWhatsappLinkStatus>;

export interface FakeWhatsappPortOptions {
  status?: CrmWhatsappLinkStatus;
  /** Answers for getStatus in order. The last answer repeats. */
  statusQueue?: CrmWhatsappLinkStatus[];
  startOutcome?: FakeOutcome;
  qrOutcome?: FakeOutcome;
  disconnectOutcome?: FakeOutcome;
}

export interface FakeWhatsappPort extends WhatsappLinkPort {
  calls: { getStatus: number; startLink: number; getQr: number; disconnect: number };
  emit(status: CrmWhatsappLinkStatus): void;
}

export function createFakeWhatsappPort(options: FakeWhatsappPortOptions = {}): FakeWhatsappPort {
  const listeners = new Set<(status: CrmWhatsappLinkStatus) => void>();
  const queue = [...(options.statusQueue ?? [])];
  const calls = { getStatus: 0, startLink: 0, getQr: 0, disconnect: 0 };
  return {
    calls,
    emit(status) {
      for (const listener of [...listeners]) listener(status);
    },
    async getStatus() {
      calls.getStatus += 1;
      if (queue.length > 1) {
        const next = queue.shift();
        if (next) return next;
      }
      return queue[0] ?? options.status ?? UNLINKED;
    },
    async startLink() {
      calls.startLink += 1;
      return options.startOutcome ?? WAITING;
    },
    async getQr() {
      calls.getQr += 1;
      return options.qrOutcome ?? WAITING;
    },
    async disconnect() {
      calls.disconnect += 1;
      return options.disconnectOutcome ?? UNLINKED;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
