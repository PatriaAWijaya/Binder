// Fixtures for the Tunda sweep panel test. Synthetic data only.

import type { CrmTundaSweepStatus, CrmTundaSweepText, TundaSweepPort } from "./tunda-sweep-port";

export const tundaSweepFixtureText: CrmTundaSweepText = {
  title: "Sweep Tunda 14 hari",
  intro: "Lead di tahap Tunda selama 14 hari atau lebih kembali ke antrean tindak lanjut.",
  loading: "Memuat sweep",
  runButton: "Jalankan sweep sekarang",
  refreshButton: "Muat ulang",
  inactive: "Sweep ini sedang tidak aktif.",
  failed: "Sweep tidak dapat dimuat.",
  scheduleNote: "Sweep ini juga berjalan sesuai jadwal di job runner.",
  sentNote: "Tidak ada yang dikirim dalam mode uji. Terkirim tetap 0.",
  actionFailed: "Sweep tidak dapat dimulai.",
  queuedDone: "Sweep masuk antrean.",
  alreadyQueued: "Sweep sudah dalam antrean atau sedang berjalan.",
  neverRun: "Belum pernah dijalankan",
  lastSweepLabel: "Sweep terakhir",
  countsLine: (notDue, due, drafted, held, blocked, optout, sent) =>
    `Belum jatuh tempo ${notDue}, jatuh tempo ${due}, draf dibuat ${drafted}, ` +
    `dilewati tertahan ${held}, dilewati Blokir ${blocked}, dilewati opt out ${optout}, terkirim ${sent}`,
  stateLabel: {
    antre: "Dalam antrean",
    berjalan: "Sedang berjalan",
    jeda: "Dijeda",
    selesai: "Selesai",
    gagal: "Gagal",
    dibatalkan: "Dibatalkan",
  },
};

export const ACTIVE_TUNDA_SWEEP: CrmTundaSweepStatus = {
  state: "active",
  notDue: 1,
  due: 2,
  drafted: 3,
  skippedHeld: 1,
  skippedBlocked: 1,
  skippedOptout: 1,
  sent: 0,
  lastState: "selesai",
};

export function createFakeTundaSweepPort(status: CrmTundaSweepStatus = ACTIVE_TUNDA_SWEEP): TundaSweepPort {
  return {
    getSweep: async () => status,
    runSweep: async () => ({ done: true, reason: null }),
  };
}
