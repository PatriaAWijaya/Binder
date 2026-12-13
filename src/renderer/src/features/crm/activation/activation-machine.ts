// Tahap 2 one-button activation frame, standalone, not wired to any page yet.
// This file has no DOM and no solid-js import. It holds the pure state machine
// and a small controller that talks to an ActivationPort.

import type { ActivationPort } from "./activation-port";

export type ActivationStatus = "inactive" | "starting" | "active" | "failed";

// The first three codes (unreachable, wrong-service, timeout) match the
// existing CrmStudioStatus reason codes in the repo contracts.
export type ActivationReasonCode =
  | "unreachable"
  | "wrong-service"
  | "timeout"
  | "port-in-use"
  | "storage-full"
  | "data-unreadable"
  | "license-expired"
  | "component-missing"
  | "unknown";

export type ActivationRecoveryKind =
  | "retry"
  | "close-other-app"
  | "free-storage"
  | "restore-backup"
  | "renew-license"
  | "reinstall-app";

export interface ActivationState {
  status: ActivationStatus;
  reason: ActivationReasonCode | null;
}

export const INACTIVE_ACTIVATION: ActivationState = Object.freeze({
  status: "inactive",
  reason: null,
});

// Catalog: each reason code maps to one recovery kind.
export const ACTIVATION_REASONS: Readonly<Record<ActivationReasonCode, { recovery: ActivationRecoveryKind }>> =
  Object.freeze({
    unreachable: Object.freeze({ recovery: "retry" }),
    "wrong-service": Object.freeze({ recovery: "close-other-app" }),
    timeout: Object.freeze({ recovery: "retry" }),
    "port-in-use": Object.freeze({ recovery: "close-other-app" }),
    "storage-full": Object.freeze({ recovery: "free-storage" }),
    "data-unreadable": Object.freeze({ recovery: "restore-backup" }),
    "license-expired": Object.freeze({ recovery: "renew-license" }),
    "component-missing": Object.freeze({ recovery: "reinstall-app" }),
    unknown: Object.freeze({ recovery: "retry" }),
  });

export function isActivationReasonCode(value: unknown): value is ActivationReasonCode {
  return typeof value === "string" && Object.hasOwn(ACTIVATION_REASONS, value);
}

export function recoveryKindFor(reason: ActivationReasonCode | null): ActivationRecoveryKind {
  if (reason === null) return "retry";
  return ACTIVATION_REASONS[reason].recovery;
}

export type ActivationEvent =
  | { type: "activate" }
  | { type: "retry" }
  | { type: "succeeded" }
  | { type: "failed"; reason: ActivationReasonCode }
  | { type: "deactivated" }
  | { type: "synced"; state: ActivationState };

// Reason is kept only for status failed. A failed state always has a reason.
// The same object is returned when it is already normal.
function normalizeActivationState(state: ActivationState): ActivationState {
  if (state.status === "failed") {
    if (state.reason !== null) return state;
    return { status: "failed", reason: "unknown" };
  }
  if (state.reason === null) return state;
  return { status: state.status, reason: null };
}

export function transitionActivation(state: ActivationState, event: ActivationEvent): ActivationState {
  switch (event.type) {
    case "activate":
      return state.status === "inactive" ? { status: "starting", reason: null } : state;
    case "retry":
      return state.status === "failed" ? { status: "starting", reason: null } : state;
    case "succeeded":
      return state.status === "starting" ? { status: "active", reason: null } : state;
    case "failed":
      // A failure is legal while starting, or after start (crash).
      return state.status === "starting" || state.status === "active"
        ? { status: "failed", reason: event.reason }
        : state;
    case "deactivated":
      // Also from starting: a start that the host refuses ends inactive.
      return state.status === "inactive" ? state : INACTIVE_ACTIVATION;
    case "synced": {
      const next = normalizeActivationState(event.state);
      // A stale inactive read must not cancel a start in flight.
      if (state.status === "starting" && next.status === "inactive") {
        return state;
      }
      // Keep the same object when nothing changed.
      if (next.status === state.status && next.reason === state.reason) {
        return state;
      }
      return next;
    }
    default:
      return state;
  }
}

type ActivationPrimaryActionKind = "activate" | "starting" | "open" | "recover";

export interface ActivationPrimaryAction {
  kind: ActivationPrimaryActionKind;
  disabled: boolean;
  busy: boolean;
  recovery: ActivationRecoveryKind | null;
}

export function primaryActionFor(state: ActivationState): ActivationPrimaryAction {
  switch (state.status) {
    case "inactive":
      return { kind: "activate", disabled: false, busy: false, recovery: null };
    case "starting":
      return { kind: "starting", disabled: true, busy: true, recovery: null };
    case "active":
      return { kind: "open", disabled: false, busy: false, recovery: null };
    case "failed":
      return {
        kind: "recover",
        disabled: false,
        busy: false,
        recovery: recoveryKindFor(state.reason),
      };
  }
}

// Read a known reason code from an error. Other values give unknown.
export function reasonCodeOf(error: unknown): ActivationReasonCode {
  if (typeof error === "object" && error !== null && "code" in error) {
    if (isActivationReasonCode(error.code)) return error.code;
  }
  return "unknown";
}

export interface ActivationController {
  getState(): ActivationState;
  subscribe(listener: (state: ActivationState) => void): () => void;
  sync(): Promise<ActivationState>;
  pressPrimary(): Promise<ActivationState>;
  dispose(): void;
}

export function createActivationController(
  port: ActivationPort,
  initial: ActivationState = INACTIVE_ACTIVATION,
): ActivationController {
  let state: ActivationState = normalizeActivationState(initial);
  let disposed = false;
  let inFlight: Promise<ActivationState> | null = null;
  const listeners = new Set<(state: ActivationState) => void>();

  // Apply one event. Notify only when the state object changed.
  function setState(event: ActivationEvent): void {
    if (disposed) return;
    const next = transitionActivation(state, event);
    if (next === state) return;
    state = next;
    for (const listener of Array.from(listeners)) {
      listener(state);
    }
  }

  // Run one port call that changes the status. Only one can be in flight.
  function track(run: () => Promise<ActivationState>): Promise<ActivationState> {
    let started: Promise<ActivationState>;
    try {
      started = run();
    } catch (error) {
      started = Promise.reject(error);
    }
    const promise: Promise<ActivationState> = started
      .then(
        (result) => {
          // A direct result is never stale. An inactive result ends the start.
          if (result.status === "inactive") setState({ type: "deactivated" });
          else setState({ type: "synced", state: result });
        },
        (error: unknown) => {
          setState({ type: "failed", reason: reasonCodeOf(error) });
        },
      )
      .finally(() => {
        if (inFlight === promise) inFlight = null;
      })
      .then(() => state);
    inFlight = promise;
    return promise;
  }

  const unsubscribePort = port.subscribe?.((pushed) => {
    setState({ type: "synced", state: pushed });
  });

  async function sync(): Promise<ActivationState> {
    if (disposed) return state;
    try {
      const result = await port.getStatus();
      setState({ type: "synced", state: result });
    } catch (error) {
      setState({
        type: "synced",
        state: { status: "failed", reason: reasonCodeOf(error) },
      });
    }
    return state;
  }

  function pressPrimary(): Promise<ActivationState> {
    if (disposed) return Promise.resolve(state);
    if (inFlight !== null) return inFlight;

    switch (state.status) {
      case "inactive":
        setState({ type: "activate" });
        return track(() => port.activate());
      case "failed": {
        const reason: ActivationReasonCode = state.reason ?? "unknown";
        const recovery = recoveryKindFor(reason);
        const recover = port.recover;
        setState({ type: "retry" });
        if (recover !== undefined && recovery !== "retry") {
          return track(() => recover(reason));
        }
        return track(() => port.retry());
      }
      case "active": {
        // Guard open with the same in-flight slot. A double press opens once.
        const promise = openApp().finally(() => {
          if (inFlight === promise) inFlight = null;
        });
        inFlight = promise;
        return promise;
      }
      case "starting":
        return Promise.resolve(state);
    }
  }

  // Open does not change the status. An open error is ignored here.
  async function openApp(): Promise<ActivationState> {
    if (port.open !== undefined) {
      try {
        await port.open();
      } catch {
        // The app stays active. Status changes come from sync or subscribe.
      }
    }
    return state;
  }

  return {
    getState: () => state,
    subscribe(listener) {
      if (disposed) return () => {};
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    sync,
    pressPrimary,
    dispose() {
      if (disposed) return;
      disposed = true;
      listeners.clear();
      unsubscribePort?.();
    },
  };
}

export interface CrmActivationReasonText {
  message: string;
  recoveryLabel: string;
}

/** Every word the activation panel shows, supplied by the caller from i18n. */
export interface CrmActivationText {
  title: string;
  description: string;
  statusHeading: string;
  statusLabel: Record<ActivationStatus, string>;
  statusDescription: Record<ActivationStatus, string>;
  actionLabel: { activate: string; starting: string; open: string };
  reasonText: Record<ActivationReasonCode, CrmActivationReasonText>;
}
