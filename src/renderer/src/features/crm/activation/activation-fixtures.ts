// Story and test fixture only.
// Example Indonesian text lives here, never in production code.
// Production text comes from the i18n catalog at integration time.

import type { ActivationReasonCode, ActivationState, CrmActivationText } from "./activation-machine";
import { INACTIVE_ACTIVATION, transitionActivation } from "./activation-machine";
import type { ActivationPort } from "./activation-port";

export const activationFixtureText: CrmActivationText = {
  title: "CRM Studio",
  description: "Nyalakan CRM Studio dari tombol ini. Semua layanan berjalan di dalam aplikasi.",
  statusHeading: "Status",
  statusLabel: {
    inactive: "Belum aktif",
    starting: "Sedang menyalakan",
    active: "Aktif",
    failed: "Gagal menyala",
  },
  statusDescription: {
    inactive: "CRM Studio belum berjalan. Tekan tombol di bawah untuk menyalakannya.",
    starting: "CRM Studio sedang disiapkan. Tunggu sebentar.",
    active: "CRM Studio sudah berjalan dan siap dipakai.",
    failed: "CRM Studio belum bisa menyala. Baca penyebabnya lalu tekan tombol pemulihan.",
  },
  actionLabel: {
    activate: "Nyalakan CRM Studio",
    starting: "Sedang Menyalakan",
    open: "Buka CRM Studio",
  },
  reasonText: {
    unreachable: {
      message: "CRM Studio belum menjawab. Pastikan aplikasi tetap terbuka lalu coba lagi.",
      recoveryLabel: "Coba Lagi",
    },
    "wrong-service": {
      message: "Layanan lain sedang memakai jalur yang dibutuhkan CRM Studio. Tutup aplikasi lain itu lalu coba lagi.",
      recoveryLabel: "Sudah Ditutup, Coba Lagi",
    },
    timeout: {
      message: "CRM Studio terlalu lama menjawab. Tunggu sebentar lalu coba lagi.",
      recoveryLabel: "Coba Lagi",
    },
    "port-in-use": {
      message: "Port yang dibutuhkan sedang dipakai aplikasi lain. Tutup aplikasi lain itu lalu coba lagi.",
      recoveryLabel: "Sudah Ditutup, Coba Lagi",
    },
    "storage-full": {
      message: "Ruang penyimpanan hampir penuh. Kosongkan ruang lalu coba lagi.",
      recoveryLabel: "Sudah Dikosongkan, Coba Lagi",
    },
    "data-unreadable": {
      message: "Data lama tidak bisa dibuka. Salinan cadangan tersedia untuk dipulihkan.",
      recoveryLabel: "Pulihkan Salinan Cadangan",
    },
    "license-expired": {
      message: "Lisensi sudah berakhir. Perpanjang lisensi lalu coba lagi.",
      recoveryLabel: "Perpanjang Lisensi",
    },
    "component-missing": {
      message: "Satu bagian CRM Studio tidak ada di instalasi ini. Pasang aplikasi BINDER lagi lalu coba lagi.",
      recoveryLabel: "Sudah Dipasang Lagi, Coba Lagi",
    },
    unknown: {
      message:
        "CRM Studio gagal menyala karena sebab yang belum diketahui. Coba lagi dan hubungi bantuan bila tetap gagal.",
      recoveryLabel: "Coba Lagi",
    },
  },
};

type FakeActivationOutcome = ActivationState | Error | Promise<ActivationState>;

export interface FakeActivationPortOptions {
  status?: ActivationState;
  activateOutcome?: FakeActivationOutcome;
  retryOutcome?: FakeActivationOutcome;
  recoverOutcome?: FakeActivationOutcome;
}

interface FakeActivationCalls {
  getStatus: number;
  activate: number;
  retry: number;
  recover: ActivationReasonCode[];
  open: number;
}

export interface FakeActivationPort extends ActivationPort {
  calls: FakeActivationCalls;
  push(state: ActivationState): void;
}

// Default outcome state. Built with the real machine so the shape is always valid.
const DEFAULT_ACTIVE_STATE: ActivationState = transitionActivation(
  transitionActivation(INACTIVE_ACTIVATION, { type: "activate" }),
  { type: "succeeded" },
);

// An Error rejects. A promise is returned as is. A state resolves.
function settle(outcome: FakeActivationOutcome): Promise<ActivationState> {
  if (outcome instanceof Error) {
    return Promise.reject(outcome);
  }
  if (outcome instanceof Promise) {
    return outcome;
  }
  return Promise.resolve(outcome);
}

// Make an Error that carries an activation reason code.
export function activationError(code: ActivationReasonCode): Error {
  return Object.assign(new Error(`Activation failed: ${code}`), { code });
}

export function createFakeActivationPort(options: FakeActivationPortOptions = {}): FakeActivationPort {
  const status = options.status ?? INACTIVE_ACTIVATION;
  const activateOutcome = options.activateOutcome ?? DEFAULT_ACTIVE_STATE;
  const retryOutcome = options.retryOutcome ?? DEFAULT_ACTIVE_STATE;
  const recoverOutcome = options.recoverOutcome ?? DEFAULT_ACTIVE_STATE;
  const listeners = new Set<(state: ActivationState) => void>();
  const calls: FakeActivationCalls = {
    getStatus: 0,
    activate: 0,
    retry: 0,
    recover: [],
    open: 0,
  };

  const port: FakeActivationPort = {
    calls,
    getStatus() {
      calls.getStatus += 1;
      return Promise.resolve(status);
    },
    activate() {
      calls.activate += 1;
      return settle(activateOutcome);
    },
    retry() {
      calls.retry += 1;
      return settle(retryOutcome);
    },
    recover(reason: ActivationReasonCode) {
      calls.recover.push(reason);
      return settle(recoverOutcome);
    },
    open() {
      calls.open += 1;
    },
    subscribe(listener: (state: ActivationState) => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    push(state: ActivationState) {
      for (const listener of listeners) {
        listener(state);
      }
    },
  };

  return port;
}
