// Narrow smoke for the activation machine and controller.
// Run with bun from the repo root: bun scripts/crm-activation-smoke.ts
// Prints one PASS or FAIL line per case plus a JSON summary.
// Exit code is 1 on any failure.

import {
  activationError,
  activationFixtureText,
  createFakeActivationPort,
} from "../src/renderer/src/features/crm/activation/activation-fixtures";
import type { ActivationState, ActivationStatus } from "../src/renderer/src/features/crm/activation/activation-machine";
import {
  ACTIVATION_REASONS,
  createActivationController,
  INACTIVE_ACTIVATION,
  isActivationReasonCode,
  primaryActionFor,
  reasonCodeOf,
  recoveryKindFor,
  transitionActivation,
} from "../src/renderer/src/features/crm/activation/activation-machine";

// This script runs under bun and never enters the renderer bundle.
declare const process: { stdout: { write(text: string): void }; exitCode: number };

interface CheckResult {
  name: string;
  pass: boolean;
  detail?: string;
}

const results: CheckResult[] = [];

// Collect one result and print one line.
function check(name: string, condition: boolean, detail?: string): void {
  results.push({ name, pass: condition, detail });
  const suffix = !condition && detail !== undefined ? ` (${detail})` : "";
  process.stdout.write(`${condition ? "PASS" : "FAIL"} ${name}${suffix}\n`);
}

// Run one case. A thrown error becomes a FAIL line.
async function guard(name: string, body: () => void | Promise<void>): Promise<void> {
  try {
    await body();
  } catch (error) {
    check(name, false, `threw: ${error instanceof Error ? error.message : String(error)}`);
  }
}

interface Deferred<T> {
  promise: Promise<T>;
  resolve: (value: T) => void;
}

function deferred<T>(): Deferred<T> {
  let resolve: (value: T) => void = () => undefined;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

// Let pending promise callbacks run.
function tick(): Promise<void> {
  return new Promise<void>((done) => {
    setTimeout(done, 0);
  });
}

// Reference states built with the real machine.
const starting: ActivationState = transitionActivation(INACTIVE_ACTIVATION, { type: "activate" });
const active: ActivationState = transitionActivation(starting, { type: "succeeded" });
const failedStorage: ActivationState = transitionActivation(starting, { type: "failed", reason: "storage-full" });
const failedTimeout: ActivationState = transitionActivation(active, { type: "failed", reason: "timeout" });

// ---- Legal transitions ----
await guard("legal transitions", () => {
  check("inactive + activate -> starting", starting.status === "starting", starting.status);
  check("starting + succeeded -> active", active.status === "active", active.status);
  check(
    "starting + failed storage-full -> failed with reason",
    failedStorage.status === "failed" && failedStorage.reason === "storage-full",
    `${failedStorage.status}/${String(failedStorage.reason)}`,
  );
  const retried = transitionActivation(failedStorage, { type: "retry" });
  check("failed + retry -> starting", retried.status === "starting", retried.status);
  check(
    "active + failed timeout -> failed",
    failedTimeout.status === "failed" && failedTimeout.reason === "timeout",
    `${failedTimeout.status}/${String(failedTimeout.reason)}`,
  );
  const deactivated = transitionActivation(active, { type: "deactivated" });
  check("active + deactivated -> inactive", deactivated.status === "inactive", deactivated.status);
});

// ---- Illegal transitions return the same object ----
await guard("illegal transitions", () => {
  check("active + activate returns same object", transitionActivation(active, { type: "activate" }) === active);
  check("starting + activate returns same object", transitionActivation(starting, { type: "activate" }) === starting);
  check(
    "inactive + retry returns same object",
    transitionActivation(INACTIVE_ACTIVATION, { type: "retry" }) === INACTIVE_ACTIVATION,
  );
  check(
    "inactive + succeeded returns same object",
    transitionActivation(INACTIVE_ACTIVATION, { type: "succeeded" }) === INACTIVE_ACTIVATION,
  );
});

// ---- Synced events ----
await guard("synced events", () => {
  check(
    "synced inactive while starting returns same object",
    transitionActivation(starting, { type: "synced", state: INACTIVE_ACTIVATION }) === starting,
  );
  const failedWithoutReason: ActivationState = { ...INACTIVE_ACTIVATION, status: "failed", reason: null };
  const synced = transitionActivation(INACTIVE_ACTIVATION, { type: "synced", state: failedWithoutReason });
  check(
    "synced failed with null reason becomes unknown",
    synced.status === "failed" && synced.reason === "unknown",
    `${synced.status}/${String(synced.reason)}`,
  );
});

// ---- Primary action ----
await guard("primary action", () => {
  check("primary action inactive is activate", primaryActionFor(INACTIVE_ACTIVATION).kind === "activate");
  const startingAction = primaryActionFor(starting);
  check("primary action starting is starting", startingAction.kind === "starting");
  check("primary action starting is disabled", startingAction.disabled === true);
  check("primary action starting is busy", startingAction.busy === true);
  check("primary action active is open", primaryActionFor(active).kind === "open");
  check("primary action failed is recover", primaryActionFor(failedStorage).kind === "recover");
  check(
    "recovery kind for storage-full is free-storage",
    recoveryKindFor("storage-full") === "free-storage",
    String(recoveryKindFor("storage-full")),
  );
});

// ---- Reason catalog ----
await guard("reason catalog", () => {
  const codes = Object.keys(ACTIVATION_REASONS).filter(isActivationReasonCode);
  check("reason catalog is not empty", codes.length > 0 && codes.length === Object.keys(ACTIVATION_REASONS).length);
  for (const code of codes) {
    const kind = recoveryKindFor(code);
    check(
      `recovery kind exists for ${code}`,
      typeof kind === "string" && kind.length > 0 && kind === ACTIVATION_REASONS[code].recovery,
      String(kind),
    );
    const text = activationFixtureText.reasonText[code];
    check(
      `fixture reason text complete for ${code}`,
      text !== undefined && text.message.length > 0 && text.recoveryLabel.length > 0,
    );
  }
});

// ---- reasonCodeOf ----
await guard("reasonCodeOf", () => {
  check("reasonCodeOf reads a known code", reasonCodeOf(activationError("port-in-use")) === "port-in-use");
  check("reasonCodeOf falls back for plain Error", reasonCodeOf(new Error("plain")) === "unknown");
  check("reasonCodeOf falls back for non error value", reasonCodeOf("text") === "unknown");
});

// ---- Controller: success path ----
await guard("controller success", async () => {
  const port = createFakeActivationPort();
  const controller = createActivationController(port);
  const sequence: ActivationStatus[] = [controller.getState().status];
  const unsubscribe = controller.subscribe(() => {
    const status = controller.getState().status;
    if (status !== sequence[sequence.length - 1]) {
      sequence.push(status);
    }
  });
  await controller.pressPrimary();
  unsubscribe();
  controller.dispose();
  check(
    "controller activate walks inactive, starting, active",
    sequence.join(",") === "inactive,starting,active",
    sequence.join(","),
  );
});

// ---- Controller: storage-full recovery ----
await guard("controller storage-full recovery", async () => {
  const port = createFakeActivationPort({
    activateOutcome: activationError("storage-full"),
    recoverOutcome: active,
  });
  const controller = createActivationController(port);
  await controller.pressPrimary();
  const afterFailure = controller.getState();
  check(
    "activate rejection leaves failed state with reason",
    afterFailure.status === "failed" && afterFailure.reason === "storage-full",
    `${afterFailure.status}/${String(afterFailure.reason)}`,
  );
  await controller.pressPrimary();
  check(
    "second press calls recover with storage-full",
    port.calls.recover.length === 1 && port.calls.recover[0] === "storage-full",
    JSON.stringify(port.calls.recover),
  );
  check("second press does not call retry", port.calls.retry === 0, String(port.calls.retry));
  check("recovery ends active", controller.getState().status === "active", controller.getState().status);
  controller.dispose();
});

// ---- Controller: timeout retry ----
await guard("controller timeout retry", async () => {
  const port = createFakeActivationPort({
    activateOutcome: activationError("timeout"),
    retryOutcome: active,
  });
  const controller = createActivationController(port);
  await controller.pressPrimary();
  await controller.pressPrimary();
  check("timeout press calls retry once", port.calls.retry === 1, String(port.calls.retry));
  check("timeout press does not call recover", port.calls.recover.length === 0);
  check("retry ends active", controller.getState().status === "active", controller.getState().status);
  controller.dispose();
});

// ---- Controller: double press ----
await guard("controller double press", async () => {
  const gate = deferred<ActivationState>();
  const port = createFakeActivationPort({ activateOutcome: gate.promise });
  const controller = createActivationController(port);
  const first = controller.pressPrimary();
  const second = controller.pressPrimary();
  gate.resolve(active);
  await Promise.all([first, second]);
  check("double press calls port.activate once", port.calls.activate === 1, String(port.calls.activate));
  check("double press ends active", controller.getState().status === "active", controller.getState().status);
  controller.dispose();
});

// ---- Controller: push from port ----
await guard("controller push", () => {
  const port = createFakeActivationPort();
  const controller = createActivationController(port, active);
  port.push(failedTimeout);
  const state = controller.getState();
  check(
    "port.push failed timeout changes controller state",
    state.status === "failed" && state.reason === "timeout",
    `${state.status}/${String(state.reason)}`,
  );
  controller.dispose();
});

// ---- Controller: dispose ----
await guard("controller dispose", async () => {
  const gate = deferred<ActivationState>();
  const port = createFakeActivationPort({ activateOutcome: gate.promise });
  const controller = createActivationController(port);
  let notifications = 0;
  controller.subscribe(() => {
    notifications += 1;
  });
  const pending = controller.pressPrimary();
  await tick();
  controller.dispose();
  const notificationsAtDispose = notifications;
  const statusAtDispose = controller.getState().status;
  gate.resolve(active);
  try {
    await pending;
  } catch {
    // A rejected press after dispose is allowed. Only the state matters here.
  }
  await tick();
  check(
    "late activate resolution after dispose changes nothing",
    controller.getState().status === statusAtDispose && notifications === notificationsAtDispose,
    `${statusAtDispose} -> ${controller.getState().status}`,
  );
});

// ---- Summary ----
const failures = results.filter((result) => !result.pass);
process.stdout.write(
  `${JSON.stringify({
    total: results.length,
    passed: results.length - failures.length,
    failed: failures.length,
    failures: failures.map((result) => result.name),
  })}\n`,
);
process.exitCode = failures.length > 0 ? 1 : 0;
