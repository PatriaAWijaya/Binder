// Story and test fixture only.
// Example Indonesian text lives here, never in production code.
// Production text comes from the i18n catalog at integration time.

import type { CrmStudioStatus } from "@openbot/contracts/ipc";
import type { CrmLicenceSaveResult, CrmLicenceStatus, CrmLicenceText, LicencePort } from "./licence-port";

export const licenceFixtureText: CrmLicenceText = {
  title: "Lisensi CRM Studio",
  description:
    "Masukkan kode lisensi yang Anda terima sesudah pembayaran. Kode diperiksa di komputer ini dan disimpan tersegel. Kode tidak pernah ditampilkan lagi.",
  statusHeading: "Status lisensi",
  loading: "Membaca status lisensi.",
  statusLabel: {
    owner: "Akun pemilik",
    none: "Belum ada lisensi",
    active: "Lisensi aktif",
    expired: "Lisensi kedaluwarsa",
    invalid: "Lisensi tidak bisa dipakai",
  },
  statusDescription: {
    owner:
      "Akun ini adalah akun pemilik. CRM Studio berjalan tanpa kode lisensi, jadi tidak ada yang perlu dimasukkan di sini.",
    none: "CRM Studio membutuhkan kode lisensi sebelum bisa dinyalakan. Masukkan kode Anda di bawah ini.",
    active: "Lisensi Anda aktif.",
    expired:
      "Lisensi Anda sudah berakhir. Masukkan kode perpanjangan di bawah ini supaya CRM Studio bisa dinyalakan lagi.",
    invalid: "Lisensi yang tersimpan tidak bisa dipakai. Masukkan kode yang valid di bawah ini.",
  },
  tierLabel: { basic: "Basic", business: "Business", premium: "Premium" },
  activeDetail: (tier, accounts, date) => `Lisensi ${tier}. Batas ${accounts} akun. Berakhir ${date}.`,
  activeDetailNoExpiry: (tier, accounts) => `Lisensi ${tier}. Batas ${accounts} akun. Tanpa tanggal berakhir.`,
  expiredDetail: (tier, accounts, date) => `Lisensi ${tier}. Batas ${accounts} akun. Berakhir ${date}.`,
  pricesHeading: "Harga tahunan per channel",
  priceLine: {
    basic: "Basic Rp600.000 per tahun untuk 1 akun",
    business: "Business Rp1.000.000 per tahun untuk 5 akun",
    premium: "Premium Rp1.500.000 per tahun untuk 10 akun",
  },
  codeLabel: "Kode lisensi",
  codePlaceholder: "CRM-B-XXXX-XXXX",
  codeHelp: "Tempel seluruh kode persis seperti yang Anda terima. Spasi dan huruf besar kecil tidak berpengaruh.",
  actionLabel: {
    save: "Aktifkan Lisensi",
    saveNew: "Simpan Kode Lisensi Baru",
    activate: "Nyalakan CRM Studio",
    retryActivate: "Coba Nyalakan Lagi",
    enterAnother: "Masukkan Kode Lain",
    busy: "Sedang Bekerja",
  },
  savedText: "Kode lisensi tersimpan. Sekarang nyalakan CRM Studio.",
  activationActiveText: "CRM Studio aktif dan siap dipakai.",
  activationFailedText: "CRM Studio belum bisa dinyalakan. Baca status aktivasi di atas lalu coba lagi.",
  reasonText: {
    format: "Kode yang tersimpan bentuknya tidak tepat. Kode mungkin tidak lengkap atau tersalin sebagian.",
    forged: "Kode yang tersimpan tidak lolos pemeriksaan tanda tangan. Kode mungkin berubah atau salah ketik.",
    revoked: "Kode lisensi ini sudah ditarik. Minta kode pengganti.",
    unreadable: "Lisensi yang tersimpan tidak bisa dibuka di komputer ini. Masukkan kode Anda lagi untuk menggantinya.",
  },
  refusalText: {
    format: "Kode itu bentuknya tidak tepat. Pastikan seluruh kode tertempel lalu coba lagi.",
    forged:
      "Kode itu tidak lolos pemeriksaan tanda tangan. Periksa setiap karakternya lalu coba lagi. Lisensi Anda yang sekarang tidak berubah.",
    revoked: "Kode lisensi itu sudah ditarik. Minta kode pengganti. Lisensi Anda yang sekarang tidak berubah.",
    expired: "Kode itu sudah berakhir. Masukkan kode perpanjangan. Lisensi Anda yang sekarang tidak berubah.",
    storage:
      "Kode belum bisa disimpan dengan aman di komputer ini. Tidak ada yang tersimpan. Coba lagi dan hubungi bantuan bila tetap gagal.",
  },
};

export const OWNER: CrmLicenceStatus = { state: "owner", tier: null, accounts: null, expiresAt: null, reason: null };
export const NONE: CrmLicenceStatus = { state: "none", tier: null, accounts: null, expiresAt: null, reason: null };
export const ACTIVE: CrmLicenceStatus = {
  state: "active",
  tier: "business",
  accounts: 5,
  expiresAt: "2027-12-13T00:00:00.000Z",
  reason: null,
};
export const EXPIRED: CrmLicenceStatus = {
  state: "expired",
  tier: "basic",
  accounts: 1,
  expiresAt: "2026-01-01T00:00:00.000Z",
  reason: null,
};
export const INVALID: CrmLicenceStatus = {
  state: "invalid",
  tier: null,
  accounts: null,
  expiresAt: null,
  reason: "forged",
};

/** A shape valid fake code. It is not a real licence and signs nothing. */
export const FAKE_CODE = `CRM-B-${"ABCD".repeat(40)}`;

export interface FakeLicencePort extends LicencePort {
  calls: { getStatus: number; saveCode: number; activate: number };
  savedCodes: string[];
}

export function createFakeLicencePort(
  options: { status?: CrmLicenceStatus; saveOutcome?: CrmLicenceSaveResult; activation?: CrmStudioStatus } = {},
): FakeLicencePort {
  const calls = { getStatus: 0, saveCode: 0, activate: 0 };
  const savedCodes: string[] = [];
  return {
    calls,
    savedCodes,
    getStatus: async () => {
      calls.getStatus += 1;
      return options.status ?? NONE;
    },
    saveCode: async (code) => {
      calls.saveCode += 1;
      savedCodes.push(code);
      return options.saveOutcome ?? { saved: true, refusal: null, status: ACTIVE };
    },
    activate: async () => {
      calls.activate += 1;
      return options.activation ?? { state: "active", reason: null, services: [] };
    },
  };
}
