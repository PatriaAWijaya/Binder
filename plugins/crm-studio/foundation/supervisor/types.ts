export type ServiceStatus = "inactive" | "starting" | "active" | "failed";

export type FailureCode =
  | "invalid_definition"
  | "dependency_cycle"
  | "dependency_failed"
  | "spawn_failed"
  | "start_timeout"
  | "health_check_failed"
  | "process_exited"
  | "restart_limit_reached"
  | "port_unavailable"
  | "supervisor_disposed";

export interface FailureReason {
  code: FailureCode;
  /** Pesan awam bahasa Indonesia untuk pengguna. */
  message: string;
  /** Detail teknis singkat bahasa Inggris, opsional. */
  detail?: string;
}

export const FAILURE_MESSAGES: Record<FailureCode, string> = {
  invalid_definition: "Pengaturan layanan tidak valid. Periksa kembali pengaturannya.",
  dependency_cycle: "Layanan saling menunggu satu sama lain sehingga tidak bisa menyala. Periksa urutan layanan.",
  dependency_failed: "Layanan yang dibutuhkan gagal menyala. Coba lagi sebentar lagi.",
  spawn_failed: "Layanan gagal menyala. Coba lagi sebentar lagi.",
  start_timeout: "Layanan terlalu lama untuk menyala. Coba lagi sebentar lagi.",
  health_check_failed: "Layanan tidak merespons dengan baik. Coba lagi sebentar lagi.",
  process_exited: "Layanan berhenti sendiri. Coba lagi sebentar lagi.",
  restart_limit_reached:
    "Layanan sudah dicoba menyala ulang berulang kali tetapi tetap gagal. Hubungi bantuan bila masih terjadi.",
  port_unavailable: "Layanan tidak mendapat jalur sambungan yang kosong. Coba lagi sebentar lagi.",
  supervisor_disposed: "Pengelola layanan sudah dimatikan. Nyalakan ulang aplikasi untuk memulai lagi.",
};

export function makeFailure(code: FailureCode, detail?: string): FailureReason {
  const reason: FailureReason = { code, message: FAILURE_MESSAGES[code] };
  if (detail !== undefined) {
    reason.detail = detail;
  }
  return reason;
}

export interface ProcessExitInfo {
  code: number | null;
  signal: string | null;
}

export type ProcessSignal = "SIGTERM" | "SIGKILL" | "SIGINT" | "SIGHUP";

export interface ProcessHandle {
  readonly pid: number;
  readonly exited: Promise<ProcessExitInfo>;
  kill(signal?: ProcessSignal): void;
}

export interface SpawnContext {
  serviceId: string;
  port?: number;
  env: Record<string, string>;
}

export interface ProcessAdapter {
  spawn(definition: ServiceDefinition, context: SpawnContext): ProcessHandle;
}

export interface CommandSpec {
  file: string;
  args?: string[];
  cwd?: string;
  env?: Record<string, string>;
}

export interface HealthContext {
  serviceId: string;
  port?: number;
  pid: number;
}

export type HealthCheck = (context: HealthContext) => Promise<boolean>;

export interface RestartPolicy {
  maxRestarts: number;
  baseDelayMs: number;
  maxDelayMs: number;
  stableMs?: number;
}

/**
 * Tepat satu dari command atau adapter wajib ada.
 * Port dinamis hanya di 127.0.0.1 dan diteruskan lewat env BINDER_SERVICE_PORT serta SpawnContext.port.
 */
export interface ServiceDefinition {
  id: string;
  dependsOn?: string[];
  command?: CommandSpec;
  adapter?: ProcessAdapter;
  needsPort?: boolean;
  healthCheck?: HealthCheck;
  startTimeoutMs?: number;
  healthIntervalMs?: number;
  healthFailureThreshold?: number;
  healthPollMs?: number;
  stopTimeoutMs?: number;
  restart?: RestartPolicy;
}

export interface ServiceSnapshot {
  id: string;
  status: ServiceStatus;
  pid?: number;
  port?: number;
  restartCount: number;
  reason?: FailureReason;
}

export interface SupervisorSnapshot {
  status: ServiceStatus;
  services: ServiceSnapshot[];
}

export interface StatusEvent {
  serviceId: string;
  status: ServiceStatus;
  reason?: FailureReason;
  at: number;
}

export type StatusListener = (event: StatusEvent) => void;

export interface SupervisorOptions {
  /** Adapter default untuk layanan yang tidak punya adapter sendiri. */
  adapter?: ProcessAdapter;
  /** Sumber waktu, untuk keperluan uji. */
  now?: () => number;
}
