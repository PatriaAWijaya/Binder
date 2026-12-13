import { launchService, sleepCancellable, terminateHandle } from "./lifecycle";
import { createNodeProcessAdapter } from "./node-adapter";
import type {
  FailureReason,
  ProcessAdapter,
  ProcessHandle,
  ServiceDefinition,
  ServiceSnapshot,
  ServiceStatus,
  StatusListener,
  SupervisorOptions,
  SupervisorSnapshot,
} from "./types";
import { makeFailure } from "./types";

export class SupervisorError extends Error {
  readonly reason: FailureReason;
  readonly snapshot: SupervisorSnapshot;

  constructor(reason: FailureReason, snapshot: SupervisorSnapshot) {
    super(reason.message);
    this.name = "SupervisorError";
    this.reason = reason;
    this.snapshot = snapshot;
  }
}

interface ServiceState {
  definition: ServiceDefinition;
  status: ServiceStatus;
  handle?: ProcessHandle;
  port?: number;
  restartCount: number;
  reason?: FailureReason;
  generation: number;
  healthTimer?: ReturnType<typeof setInterval>;
  stableTimer?: ReturnType<typeof setTimeout>;
  healthFailures: number;
  healthChecking: boolean;
  cancelSignal: { cancelled: boolean };
  intentionalStop: boolean;
}

const sameReason = (a?: FailureReason, b?: FailureReason): boolean =>
  a === b || (a !== undefined && b !== undefined && JSON.stringify(a) === JSON.stringify(b));

const badNumber = (v: number | undefined): boolean => v !== undefined && !(Number.isFinite(v) && v >= 0);

export class Supervisor {
  private readonly states: ServiceState[] = [];
  private readonly byId = new Map<string, ServiceState>();
  private readonly options: SupervisorOptions;
  private readonly listeners = new Set<StatusListener>();
  private order: ServiceState[] = [];
  private startPromise?: Promise<SupervisorSnapshot>;
  private stopPromise?: Promise<SupervisorSnapshot>;
  private stopping = false;
  private disposed = false;
  private readonly defaultAdapter: ProcessAdapter;

  constructor(definitions: readonly ServiceDefinition[], options: SupervisorOptions = {}) {
    this.options = options;
    this.defaultAdapter = options.adapter ?? createNodeProcessAdapter();
    for (const definition of definitions) {
      const state: ServiceState = {
        definition,
        status: "inactive",
        restartCount: 0,
        generation: 0,
        healthFailures: 0,
        healthChecking: false,
        cancelSignal: { cancelled: false },
        intentionalStop: false,
      };
      this.states.push(state);
      if (!this.byId.has(definition.id)) this.byId.set(definition.id, state);
    }
  }

  private validate(): FailureReason | null {
    const bad = (detail: string): FailureReason => makeFailure("invalid_definition", detail);
    const ids = new Set<string>();
    for (const s of this.states) {
      const id = s.definition.id;
      if (!id) return bad("Service id must not be empty");
      if (ids.has(id)) return bad(`Duplicate service id: ${id}`);
      ids.add(id);
    }
    for (const s of this.states) {
      const d = s.definition;
      for (const dep of d.dependsOn ?? []) {
        if (!ids.has(dep)) return bad(`Service ${d.id} depends on unknown service: ${dep}`);
      }
      if (d.command && d.adapter) return bad(`Service ${d.id} must not define both command and adapter`);
      if (!d.command && !d.adapter && !this.options.adapter) {
        return bad(`Service ${d.id} has no command and no adapter`);
      }
      const nums: [string, number | undefined][] = [
        ["startTimeoutMs", d.startTimeoutMs],
        ["healthIntervalMs", d.healthIntervalMs],
        ["healthFailureThreshold", d.healthFailureThreshold],
        ["healthPollMs", d.healthPollMs],
        ["stopTimeoutMs", d.stopTimeoutMs],
        ["restart.baseDelayMs", d.restart?.baseDelayMs],
        ["restart.maxDelayMs", d.restart?.maxDelayMs],
      ];
      for (const [name, value] of nums) {
        if (badNumber(value)) return bad(`Service ${d.id}: ${name} must be a non-negative number`);
      }
      const max = d.restart?.maxRestarts;
      if (max !== undefined && !(Number.isInteger(max) && max >= 0)) {
        return bad(`Service ${d.id}: restart.maxRestarts must be a non-negative integer`);
      }
    }
    const done = new Set<string>();
    const order: ServiceState[] = [];
    while (order.length < this.states.length) {
      const next = this.states.find(
        (s) => !done.has(s.definition.id) && (s.definition.dependsOn ?? []).every((dep) => done.has(dep)),
      );
      if (!next) return makeFailure("dependency_cycle", "Dependency cycle detected among services");
      done.add(next.definition.id);
      order.push(next);
    }
    this.order = order;
    return null;
  }

  async start(): Promise<SupervisorSnapshot> {
    if (this.disposed) {
      throw new SupervisorError(makeFailure("supervisor_disposed", "Supervisor is disposed"), this.getSnapshot());
    }
    if (this.startPromise) return this.startPromise;
    if (this.states.every((s) => s.status === "active")) return this.getSnapshot();
    const promise = this.startInternal();
    this.startPromise = promise;
    promise
      .finally(() => {
        if (this.startPromise === promise) this.startPromise = undefined;
      })
      .catch(() => {});
    return promise;
  }

  private async startInternal(): Promise<SupervisorSnapshot> {
    const invalid = this.validate();
    if (invalid) throw new SupervisorError(invalid, this.getSnapshot());
    for (const s of this.states) {
      s.cancelSignal.cancelled = true;
      s.intentionalStop = true;
      this.clearTimers(s);
      if (s.handle) await terminateHandle(s.handle, s.definition.stopTimeoutMs ?? 5000);
      s.handle = undefined;
      s.port = undefined;
      s.restartCount = 0;
      s.healthFailures = 0;
      s.reason = undefined;
      s.cancelSignal = { cancelled: false };
      s.intentionalStop = false;
      this.setStatus(s, "inactive");
    }
    for (const s of this.order) {
      this.setStatus(s, "starting");
      const result = await launchService(s.definition, s.definition.adapter ?? this.defaultAdapter);
      if (!result.ok) {
        this.setStatus(s, "failed", result.reason);
        for (const a of [...this.order].reverse()) {
          if (a.status !== "active") continue;
          a.intentionalStop = true;
          a.cancelSignal.cancelled = true;
          this.clearTimers(a);
          if (a.handle) await terminateHandle(a.handle, a.definition.stopTimeoutMs ?? 5000);
          a.handle = undefined;
          a.port = undefined;
          this.setStatus(a, "inactive");
        }
        throw new SupervisorError(result.reason, this.getSnapshot());
      }
      s.handle = result.launched.handle;
      s.port = result.launched.port;
      s.generation += 1;
      this.setStatus(s, "active");
      this.watch(s);
      if (this.stopping || this.disposed) {
        await this.stopInternal();
        return this.getSnapshot();
      }
    }
    return this.getSnapshot();
  }

  async stop(): Promise<SupervisorSnapshot> {
    if (this.stopPromise) return this.stopPromise;
    const promise = this.stopInternal();
    this.stopPromise = promise;
    promise
      .finally(() => {
        if (this.stopPromise === promise) this.stopPromise = undefined;
      })
      .catch(() => {});
    return promise;
  }

  private async stopInternal(): Promise<SupervisorSnapshot> {
    this.stopping = true;
    try {
      for (const s of this.states) {
        s.cancelSignal.cancelled = true;
        s.intentionalStop = true;
        this.clearTimers(s);
      }
      const targets = this.order.length > 0 ? [...this.order].reverse() : [...this.states].reverse();
      for (const s of targets) {
        if (s.handle) await terminateHandle(s.handle, s.definition.stopTimeoutMs ?? 5000);
        s.handle = undefined;
        s.port = undefined;
        if (s.status !== "failed") this.setStatus(s, "inactive");
      }
    } finally {
      this.stopping = false;
    }
    return this.getSnapshot();
  }

  async dispose(): Promise<SupervisorSnapshot> {
    if (this.disposed) return this.getSnapshot();
    this.disposed = true;
    return this.stop();
  }

  killAllSync(): void {
    for (const s of this.states) {
      try {
        s.handle?.kill("SIGTERM");
      } catch {
        // ignore kill errors
      }
    }
  }

  getSnapshot(): SupervisorSnapshot {
    const services = this.states.map((s) => this.toSnapshot(s));
    let status: ServiceStatus = "inactive";
    if (services.some((s) => s.status === "failed")) status = "failed";
    else if (services.length > 0 && services.every((s) => s.status === "active")) status = "active";
    else if (services.some((s) => s.status === "starting")) status = "starting";
    return { status, services };
  }

  getService(id: string): ServiceSnapshot | undefined {
    const state = this.byId.get(id);
    return state ? this.toSnapshot(state) : undefined;
  }

  subscribe(listener: StatusListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private toSnapshot(s: ServiceState): ServiceSnapshot {
    return {
      id: s.definition.id,
      status: s.status,
      pid: s.handle?.pid,
      port: s.port,
      restartCount: s.restartCount,
      reason: s.reason,
    };
  }

  private setStatus(state: ServiceState, status: ServiceStatus, reason?: FailureReason): void {
    if (state.status === status && sameReason(state.reason, reason)) return;
    state.status = status;
    state.reason = reason;
    const event = { serviceId: state.definition.id, status, reason, at: (this.options.now ?? Date.now)() };
    for (const listener of [...this.listeners]) {
      try {
        listener(event);
      } catch {
        // listener errors are swallowed
      }
    }
  }

  private clearTimers(state: ServiceState): void {
    if (state.healthTimer !== undefined) clearInterval(state.healthTimer);
    if (state.stableTimer !== undefined) clearTimeout(state.stableTimer);
    state.healthTimer = undefined;
    state.stableTimer = undefined;
  }

  private watch(state: ServiceState): void {
    const generation = state.generation;
    const handle = state.handle;
    if (!handle) {
      return;
    }
    void handle.exited.then((info) => {
      if (
        generation !== state.generation ||
        state.intentionalStop ||
        this.stopping ||
        this.disposed ||
        state.status !== "active"
      ) {
        return;
      }
      void this.restartOrFail(state, makeFailure("process_exited", `exit code ${info.code} signal ${info.signal}`));
    });
    if (state.definition.healthCheck) {
      const healthTimer = setInterval(
        () => void this.checkHealth(state, generation),
        state.definition.healthIntervalMs ?? 5000,
      );
      healthTimer.unref?.();
      state.healthTimer = healthTimer;
    }
    const stableTimer = setTimeout(() => {
      if (generation === state.generation && state.status === "active") {
        state.restartCount = 0;
        state.healthFailures = 0;
      }
    }, state.definition.restart?.stableMs ?? 30000);
    stableTimer.unref?.();
    state.stableTimer = stableTimer;
  }

  private async checkHealth(state: ServiceState, generation: number): Promise<void> {
    const check = state.definition.healthCheck;
    if (!check || state.healthChecking || state.status !== "active" || generation !== state.generation) {
      return;
    }
    state.healthChecking = true;
    let healthy = false;
    try {
      healthy = await check({
        serviceId: state.definition.id,
        port: state.port,
        pid: state.handle?.pid ?? -1,
      });
    } catch {
      healthy = false;
    } finally {
      state.healthChecking = false;
    }
    if (generation !== state.generation || state.status !== "active" || this.stopping || this.disposed) {
      return;
    }
    if (healthy) {
      state.healthFailures = 0;
      return;
    }
    state.healthFailures += 1;
    if (state.healthFailures >= (state.definition.healthFailureThreshold ?? 3)) {
      this.clearTimers(state);
      state.intentionalStop = true;
      const handle = state.handle;
      state.handle = undefined;
      if (handle) {
        await terminateHandle(handle, state.definition.stopTimeoutMs ?? 5000);
      }
      state.intentionalStop = false;
      void this.restartOrFail(state, makeFailure("health_check_failed"));
    }
  }

  private async restartOrFail(state: ServiceState, cause: FailureReason): Promise<void> {
    const policy = state.definition.restart;
    if (!policy || policy.maxRestarts === 0) {
      await this.failPermanently(state, cause);
      return;
    }
    this.clearTimers(state);
    this.setStatus(state, "starting");
    state.handle = undefined;
    state.port = undefined;
    let lastReason = cause;
    while (state.restartCount < policy.maxRestarts) {
      if (this.stopping || this.disposed || state.cancelSignal.cancelled) {
        return;
      }
      state.restartCount += 1;
      const wait = Math.min(policy.maxDelayMs, policy.baseDelayMs * 2 ** (state.restartCount - 1));
      const slept = await sleepCancellable(wait, state.cancelSignal);
      if (!slept || this.stopping || this.disposed) {
        return;
      }
      this.setStatus(state, "starting");
      const result = await launchService(state.definition, state.definition.adapter ?? this.defaultAdapter);
      if (this.stopping || this.disposed || state.cancelSignal.cancelled) {
        if (result.ok) {
          await terminateHandle(result.launched.handle, state.definition.stopTimeoutMs ?? 5000);
        }
        return;
      }
      if (result.ok) {
        state.handle = result.launched.handle;
        state.port = result.launched.port;
        state.generation += 1;
        state.healthFailures = 0;
        state.intentionalStop = false;
        this.setStatus(state, "active");
        this.watch(state);
        return;
      }
      lastReason = result.reason;
    }
    await this.failPermanently(state, makeFailure("restart_limit_reached", `last failure ${lastReason.code}`));
  }

  private async failPermanently(state: ServiceState, reason: FailureReason): Promise<void> {
    this.clearTimers(state);
    state.handle = undefined;
    state.port = undefined;
    this.setStatus(state, "failed", reason);
    const rootId = state.definition.id;
    const affected = new Set<string>();
    const queue: string[] = [rootId];
    while (queue.length > 0) {
      const current = queue.shift();
      if (current === undefined) break;
      for (const candidate of this.order) {
        const candidateId = candidate.definition.id;
        if (!affected.has(candidateId) && (candidate.definition.dependsOn ?? []).includes(current)) {
          affected.add(candidateId);
          queue.push(candidateId);
        }
      }
    }
    for (const dependent of [...this.order].reverse()) {
      if (!affected.has(dependent.definition.id)) {
        continue;
      }
      if (dependent.status !== "active" && dependent.status !== "starting") {
        continue;
      }
      dependent.cancelSignal.cancelled = true;
      this.clearTimers(dependent);
      dependent.intentionalStop = true;
      const handle = dependent.handle;
      dependent.handle = undefined;
      dependent.port = undefined;
      if (handle) {
        await terminateHandle(handle, dependent.definition.stopTimeoutMs ?? 5000);
      }
      this.setStatus(dependent, "failed", makeFailure("dependency_failed", `dependency ${rootId} failed`));
    }
  }
}
