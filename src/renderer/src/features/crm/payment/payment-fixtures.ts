// Fixtures for the payment panel test. Synthetic data only.

import type { CrmPaymentApplications, CrmPaymentText, PaymentPort } from "./payment-port";

export const paymentFixtureText: CrmPaymentText = {
  title: "Pengajuan pembayaran",
  description: "Pengajuan pembayaran lisensi di komputer ini. Hanya akun pemilik yang dapat membuka daftar ini.",
  readOnlyNote: "Dashboard pembayaran ini baca saja. Pengajuan belum bisa dibuat dari aplikasi.",
  loading: "Memuat pengajuan pembayaran...",
  loadFailed: "Pengajuan pembayaran tidak dapat dimuat. Silakan coba lagi.",
  refresh: "Muat ulang pengajuan pembayaran",
  inactive: "CRM Studio sedang tidak aktif.",
  empty: "Belum ada pengajuan pembayaran.",
  denied: {
    not_configured: "Akun pemilik belum diatur dengan benar.",
    session_invalid: "Sesi akun tidak dapat diperiksa.",
    not_owner: "Daftar ini hanya untuk akun pemilik.",
    email_unverified: "Email akun ini belum terverifikasi.",
  },
  refLabel: "Referensi",
  tierLabel: "Tier",
  kontakLabel: "Kontak",
  pesanLabel: "Pesan",
  statusLabel: "Status",
  createdLabel: "Diterima",
  decidedLabel: "Diputuskan",
  notDecided: "Belum diputuskan",
  noMessage: "Tidak ada pesan",
  statusLabelByStatus: {
    menunggu: "Menunggu",
    terverifikasi: "Terverifikasi",
    ditolak: "Ditolak",
  },
};

export const ALLOWED_PAYMENTS: CrmPaymentApplications = {
  state: "allowed",
  reason: null,
  applications: [
    {
      ref: "PB-20261213-AB12",
      tier: "premium",
      kontak: "6281200000001",
      pesan: "<b>Sudah transfer</b>",
      status: "menunggu",
      createdAt: "2026-12-13T03:00:00.000Z",
      decidedAt: null,
    },
  ],
};

export function createFakePaymentPort(result: CrmPaymentApplications = ALLOWED_PAYMENTS): PaymentPort {
  return {
    getApplications: async () => result,
  };
}
