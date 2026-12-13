import { sourceText } from "@openbot/i18n/source";

/**
 * How much memory the computer that runs BINDER has left. Only a server gives one (hosted,
 * self-hosted or a container): one unit or container holds BINDER, its browser tabs and every
 * provider process. The main process reads the system; this file has no Electron import, so the
 * backend can use it.
 */
export type HostMemoryLevel = "ok" | "low" | "critical";

export interface HostMemory {
  level(): HostMemoryLevel;
  recentShortage(): boolean;
  /** The most agent turns that run at the same time on this machine. */
  turnLimit(): number;
  /**
   * Counts the memory of a turn that starts now, before its processes grow. Returns the release, for
   * a start that ends with no turn.
   */
  reserveTurn(): () => void;
  /** Called after each sample. Returns the unsubscribe. */
  subscribe(listener: () => void): () => void;
  /** True on a hosted server: its plan sets the memory, so the low-memory notice names the plan. */
  readonly hostedPlan: boolean;
}

export function lowMemoryStopText(memory: HostMemory | null, provider: string): string | null {
  if (!memory?.recentShortage()) return null;
  return memory.hostedPlan
    ? sourceText("error.provider.lowMemoryStoppedHosted", { provider })
    : sourceText("error.provider.lowMemoryStopped", { provider });
}
