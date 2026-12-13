// Fixtures for the campaign batch panel test. Synthetic data only.

import type { BatchesPort, CrmBatchesStatus, CrmBatchesText } from "./batches-port";

export const batchesFixtureText: CrmBatchesText = {
  title: "Batch campaign",
  intro: "Batch berjalan berurutan. Batch pertama perlu persetujuan Anda.",
  loading: "Memuat batch",
  campaignLabel: "Campaign",
  batchSizeLabel: "Ukuran batch",
  planButton: "Rencanakan batch",
  approveButton: "Setujui batch pertama",
  killOnButton: "Aktifkan kill switch",
  killOffButton: "Matikan kill switch",
  refreshButton: "Muat ulang",
  empty: "Belum ada batch.",
  inactive: "Campaign ini tidak aktif.",
  failed: "Batch tidak dapat dimuat.",
  approvalNote: "Batch pertama baru dimulai setelah Anda menyetujuinya.",
  quietNote: "Tidak ada pesan terkirim saat jam tenang, pukul 21.00 sampai 08.00 WIB.",
  killNote: "Saat kill switch aktif, batch berikutnya ditahan.",
  sentNote: "Pada mode uji terkirim tetap 0.",
  postingLink: "Buka jadwal posting",
  actionFailed: "Tindakan gagal.",
  approveDone: "Batch pertama sudah disetujui.",
  killDone: "Kill switch aktif.",
  killOffDone: "Kill switch mati.",
  planDone: (batches, eligible, held, blocked, optout) =>
    `Merencanakan ${batches} batch untuk ${eligible} lead. Ditahan ${held}, diblokir ${blocked}, opt out ${optout}.`,
  batchLabel: (batch, size) => `Batch ${batch} berisi ${size} lead`,
  countsLine: (drafted, held, blocked, optout, sent) =>
    `Draf ${drafted}, ditahan ${held}, diblokir ${blocked}, opt out ${optout}, terkirim ${sent}`,
  stateLabel: {
    antre: "Dalam antrean",
    "menunggu-approval": "Menunggu persetujuan",
    berjalan: "Sedang berjalan",
    selesai: "Selesai",
    ditahan: "Ditahan",
    gagal: "Gagal",
  },
  reasonLabel: {
    batch_awaiting_approval: "Menunggu persetujuan Anda.",
    batch_kill_switch: "Kill switch sedang aktif.",
    batch_quiet_hours: "Sedang jam tenang.",
    batch_waiting_previous: "Batch sebelumnya belum selesai.",
    batch_previous_failed: "Batch sebelumnya gagal, dibatalkan, atau tidak ada.",
    batch_global_kill_switch: "Ditahan. Kill switch global sedang aktif.",
    unknown: "Alasan tidak tersedia.",
  },
};

export const ACTIVE_BATCHES: CrmBatchesStatus = {
  state: "active",
  campaigns: [
    {
      id: "11111111-1111-4111-8111-111111111111",
      name: "Campaign Sintetis",
      batchSize: 2,
      killSwitch: false,
      approved: false,
    },
  ],
  batches: [
    {
      campaignId: "11111111-1111-4111-8111-111111111111",
      campaignName: "Campaign Sintetis",
      batchNo: 1,
      batchSize: 2,
      state: "menunggu-approval",
      reason: "batch_awaiting_approval",
      drafted: 0,
      refusedHeld: 1,
      refusedBlocked: 1,
      refusedOptout: 1,
      sent: 0,
    },
    {
      campaignId: "11111111-1111-4111-8111-111111111111",
      campaignName: "Campaign Sintetis",
      batchNo: 2,
      batchSize: 2,
      state: "antre",
      reason: null,
      drafted: 0,
      refusedHeld: 0,
      refusedBlocked: 0,
      refusedOptout: 0,
      sent: 0,
    },
  ],
};

export function createFakeBatchesPort(status: CrmBatchesStatus = ACTIVE_BATCHES): BatchesPort {
  return {
    getBatches: async () => status,
    planBatches: async () => ({
      done: true,
      reason: null,
      batches: 2,
      eligible: 4,
      refusedHeld: 1,
      refusedBlocked: 1,
      refusedOptout: 1,
    }),
    approveBatches: async () => ({ done: true, reason: null }),
    setKillSwitch: async () => ({ done: true, reason: null }),
  };
}
