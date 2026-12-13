// Synthetic fixtures for the scheduled posting panel. No real group,
// account, or post.

import type { CrmPostingStatus, CrmPostingText, PostingPort } from "./posting-port";

export const postingFixtureText: CrmPostingText = {
  title: "Jadwal Posting",
  intro: "Satu jadwal terbit sekali ke Threads, Telegram, atau grup WhatsApp. Draf tidak pernah terbit.",
  windowNote:
    "Jendela posting 09.00 sampai 20.00 WIB. Ini jendela tambahan di dalam jam aktif batch 08.00 sampai 21.00 WIB.",
  approvalNote: "Persetujuan posting terpisah dari persetujuan aturan batch dan persetujuan draf pesan.",
  mediaNote: "Threads teks saja. WhatsApp dan Telegram boleh nama berkas media.",
  loading: "Memuat jadwal posting...",
  inactive: "CRM Studio belum aktif.",
  failed: "Jadwal posting belum bisa dimuat. Coba lagi.",
  refreshButton: "Muat ulang jadwal posting",
  channelLabel: "Kanal",
  targetLabel: "Target grup atau akun",
  bodyLabel: "Isi posting",
  mediaLabel: "Nama berkas media, opsional",
  timeLabel: "Waktu terbit, WIB",
  saveDraftButton: "Simpan draf",
  approveScheduleButton: "Setujui dan jadwalkan",
  saveEditButton: "Simpan perubahan",
  cancelEditButton: "Batalkan ubah",
  editButton: "Ubah jadwal",
  approveButton: "Setujui jadwal",
  cancelButton: "Batalkan jadwal",
  publishNowButton: "Terbitkan sekarang",
  empty: "Belum ada jadwal posting.",
  gateTitle: "Gerbang kirim bersama",
  gateKillOn: "Kill switch global menyala. Tidak ada yang terbit.",
  gateKillOff: "Kill switch global mati.",
  gateKillOnButton: "Nyalakan kill switch global",
  gateKillOffButton: "Matikan kill switch global",
  capLabel: "Cap harian per channel",
  capSaveButton: "Simpan cap harian",
  capUsedLine: (used, cap) => `Cap terpakai hari ini ${used} dari ${cap}`,
  channelName: {
    threads: "Threads",
    telegram: "Telegram",
    whatsapp: "Grup WhatsApp",
    facebook: "Facebook",
    instagram: "Instagram",
    linkedin: "LinkedIn",
    tiktok: "TikTok",
  },
  connectedLabel: "Terhubung",
  notConnectedLabel: "Belum terhubung",
  notAvailableLabel: "Belum tersedia pada fase ini",
  stateLabel: {
    draf: "Draf",
    menunggu: "Menunggu",
    menerbitkan: "Menerbitkan",
    terbit: "Terbit",
    gagal: "Gagal",
    dibatalkan: "Dibatalkan",
    terlewat: "Terlewat, menunggu keputusan Anda",
  },
  lateLabel: "Terbit terlambat",
  attemptsLine: (attempts) => `Percobaan ${attempts}`,
  actionFailed: "Belum berhasil. Coba lagi.",
  savedDraft: "Draf tersimpan. Draf tidak akan terbit.",
  savedApproved: "Disetujui dan dijadwalkan.",
  savedEdit: "Perubahan tersimpan.",
  done: "Selesai.",
  reasonLabel: {
    inactive: "CRM Studio belum aktif.",
    invalid: "Periksa formulir lalu coba lagi.",
    duplicate: "Jadwal aktif yang sama sudah ada.",
    "not-found": "Jadwal itu sudah tidak ada.",
    "not-draft": "Jadwal itu bukan draf lagi.",
    "outside-window": "Pilih waktu dalam 09.00 sampai 20.00 WIB.",
    "media-not-allowed": "Threads teks saja. Hapus nama berkas media.",
    unknown: "Belum berhasil. Coba lagi.",
  },
};

export const ACTIVE_POSTING: CrmPostingStatus = {
  state: "active",
  channels: [
    { channel: "threads", available: true, connected: false, capUsedToday: 0 },
    { channel: "telegram", available: true, connected: false, capUsedToday: 2 },
    { channel: "whatsapp", available: true, connected: false, capUsedToday: 1 },
    { channel: "facebook", available: false, connected: false, capUsedToday: 0 },
    { channel: "instagram", available: false, connected: false, capUsedToday: 0 },
    { channel: "linkedin", available: false, connected: false, capUsedToday: 0 },
    { channel: "tiktok", available: false, connected: false, capUsedToday: 0 },
  ],
  schedules: [
    {
      id: "11111111-1111-4111-8111-111111111111",
      channel: "telegram",
      target: "@grup-sintetis",
      body: "Posting sintetis yang terlewat.",
      mediaName: null,
      publishAt: "2026-12-13T01:00:00.000Z",
      state: "terlewat",
      postId: null,
      postUrl: null,
      publishedAt: null,
      late: false,
      attempts: 0,
      error: "Terlewat lebih dari 60 menit. Menunggu keputusan owner.",
    },
    {
      id: "22222222-2222-4222-8222-222222222222",
      channel: "whatsapp",
      target: "120363000000000000@g.us",
      body: "Posting sintetis yang sudah terbit.",
      mediaName: "lampiran.pdf",
      publishAt: "2026-12-13T03:00:00.000Z",
      state: "terbit",
      postId: "post-sintetis",
      postUrl: "https://mock.local/post-sintetis",
      publishedAt: "2026-12-13T03:00:00.000Z",
      late: false,
      attempts: 1,
      error: null,
    },
  ],
  gate: { killSwitch: false, capHarian: 100 },
};

export interface FakePostingPort extends PostingPort {
  calls: { create: number; approve: number; gate: number };
}

export function createFakePostingPort(): FakePostingPort {
  const calls = { create: 0, approve: 0, gate: 0 };
  return {
    calls,
    getPosting: async () => ACTIVE_POSTING,
    createPosting: async () => {
      calls.create += 1;
      return { done: true, reason: null, id: "33333333-3333-4333-8333-333333333333" };
    },
    updatePosting: async (input) => ({ done: true, reason: null, id: input.id }),
    approvePosting: async (id) => {
      calls.approve += 1;
      return { done: true, reason: null, id };
    },
    cancelPosting: async (id) => ({ done: true, reason: null, id }),
    publishNowPosting: async () => ({ done: true, reason: null, id: "44444444-4444-4444-8444-444444444444" }),
    setSendGate: async (input) => {
      calls.gate += 1;
      return { ...ACTIVE_POSTING, gate: input };
    },
  };
}
