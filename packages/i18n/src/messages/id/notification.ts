import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/notification";

export const messages = {
  "notification.needsInput": "Butuh masukan Anda.",
  "notification.needsApproval": "Butuh persetujuan Anda.",
  "notification.needsBrowserStep": "Butuh Anda menyelesaikan langkah di browser.",
  "notification.needsApprovalFor": "Butuh persetujuan Anda: {action}",
  "notification.finished": "Selesai bekerja.",
  "notification.workflowApproval": "Satu langkah menunggu persetujuan Anda.",
  "notification.workflowOutput": "Alur kerja punya hasil baru.",
  "notification.failed": "Berhenti karena kesalahan.",
  "notification.subagentFailed": "Subagen berhenti karena kesalahan.",
  "notification.subagentFailedFor": "Subagen berhenti karena kesalahan: {task}",
  "notification.budgetExhausted": "Anggaran habis — {agents} dijeda.",
  "notification.channelTitle": "{agent} di {channel}",
  "notification.channelMessage": "Mengirim pesan.",
  "notification.usageLimit.title": "Akun {provider} mencapai batasnya",
  "notification.usageLimit.body": {
    one: "{count} agen menunggu. BINDER akan mencoba lagi nanti.",
    other: "{count} agen menunggu. BINDER akan mencoba lagi nanti.",
  },
  "notification.usageLimit.bodyResets": {
    one: "{count} agen menunggu. Reset {reset}.",
    other: "{count} agen menunggu. Reset {reset}.",
  },
  "notification.machineAlert.disk": "{server}: disk {percent} penuh",
  "notification.machineAlert.memory": "{server}: memori {percent} terpakai",
  "notification.machineAlert.cpu": "{server}: CPU {percent} sibuk",
  "notification.machineAlert.body": "Melewati batas peringatan {level}. Lihat Pengaturan Company > Penyimpanan.",
  "notification.test": "Notifikasi berfungsi.",
  "notification.welcome": "BINDER akan memberi tahu Anda di sini saat agen membutuhkan Anda.",
  "notification.toast.region": "Notifikasi",
  "notification.toast.close": "Tutup notifikasi",
} as const satisfies PartialTranslation<typeof source>;
