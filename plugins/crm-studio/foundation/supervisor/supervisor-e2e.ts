import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Supervisor, SupervisorError } from "./supervisor";
import type { ServiceDefinition, ServiceSnapshot, ServiceStatus, StatusEvent } from "./types";

type Def = ServiceDefinition;
type Ctx = { serviceId: string; port?: number; pid: number };
type Result = { name: string; ok: boolean; detail: string };
type Ev = { id: string; status: string };

const DUMMY_SRC = String.raw`import { appendFileSync, existsSync, readFileSync } from "node:fs";
import http from "node:http";
const mode = process.argv[2];
const log = process.env.DUMMY_LOG;
const name = process.env.DUMMY_NAME;
const note = (k) => appendFileSync(log, k + " " + name + " " + process.pid + "\n");
process.on("SIGTERM", () => {
  note("stop");
  process.exit(0);
});
if (mode === "http") {
  const flag = process.env.DUMMY_FLAG;
  const server = http.createServer((req, res) => {
    if (req.url === "/health") {
      let ok = true;
      if (flag && existsSync(flag)) ok = readFileSync(flag, "utf8").trim() === "ok";
      res.statusCode = ok ? 200 : 500;
    } else {
      res.statusCode = 404;
    }
    res.end();
  });
  server.listen(Number(process.env.BINDER_SERVICE_PORT), "127.0.0.1", () => note("start"));
} else if (mode === "plain") {
  note("start");
  setInterval(() => {}, 1000);
} else if (mode === "crash") {
  note("start");
  setTimeout(() => process.exit(1), Number(process.env.DUMMY_CRASH_MS));
} else if (mode === "exit-now") {
  note("start");
  process.exit(3);
}
`;

const dir = mkdtempSync(join(tmpdir(), "supervisor-e2e-"));
const dummyPath = join(dir, "dummy.mjs");
writeFileSync(dummyPath, DUMMY_SRC);
const sups: Supervisor[] = [];

const assert = (cond: unknown, msg: string): void => {
  if (!cond) throw new Error(msg);
};
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
const waitFor = async (cond: () => boolean | Promise<boolean>, timeoutMs: number, msg: string): Promise<void> => {
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) {
    if (await cond()) return;
    await sleep(20);
  }
  throw new Error(`waitFor timeout (${timeoutMs}ms): ${msg}`);
};
const pidAlive = (pid: number): boolean => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};
const healthHttp = async (port: number): Promise<boolean> => {
  try {
    const res = await fetch(`http://127.0.0.1:${port}/health`);
    return res.status === 200;
  } catch {
    return false;
  }
};

const logFile = (n: string): string => join(dir, `${n}.log`);
const logLines = (p: string): string[] => (existsSync(p) ? readFileSync(p, "utf8").split("\n").filter(Boolean) : []);
const startPids = (p: string, name: string): number[] =>
  logLines(p)
    .filter((l) => l.startsWith(`start ${name} `))
    .map((l) => Number(l.split(" ")[2]));

const svc = (
  id: string,
  mode: string,
  log: string,
  extra: Partial<ServiceDefinition> = {},
  env: Record<string, string> = {},
): Def => ({
  id,
  command: { file: process.execPath, args: [dummyPath, mode], env: { DUMMY_LOG: log, DUMMY_NAME: id, ...env } },
  ...extra,
});
const mk = (services: Def[]): Supervisor => {
  const s = new Supervisor(services);
  sups.push(s);
  return s;
};

const snap = (s: Supervisor, id: string): ServiceSnapshot => {
  const found = s.getService(id);
  if (!found) throw new Error(`service not found: ${id}`);
  return found;
};
const statusOf = (s: Supervisor, id: string): ServiceStatus => snap(s, id).status;
const codeOf = (v: ServiceSnapshot | SupervisorError): string | undefined => v.reason?.code;
const aggregate = (s: Supervisor): ServiceStatus => s.getSnapshot().status;
const evOf = (e: StatusEvent): Ev => ({ id: e.serviceId, status: e.status });
const rejection = async (p: Promise<unknown>, msg: string): Promise<SupervisorError> => {
  try {
    await p;
  } catch (e) {
    if (e instanceof SupervisorError) return e;
    throw e;
  }
  throw new Error(msg);
};
const allDead = (pids: number[]): boolean => pids.every((p) => !pidAlive(p));

const s1 = async (): Promise<string> => {
  const log = logFile("s1");
  const events: Ev[] = [];
  const sup = mk([
    svc("db", "http", log, { needsPort: true, healthCheck: (c: Ctx) => healthHttp(c.port ?? 0) }),
    svc("ui", "plain", log, { dependsOn: ["db"] }),
  ]);
  sup.subscribe((e) => events.push(evOf(e)));
  await sup.start();
  assert(aggregate(sup) === "active", `aggregate not active: ${aggregate(sup)}`);
  const db = snap(sup, "db");
  const ui = snap(sup, "ui");
  assert(typeof db.port === "number" && db.port > 0, `db port invalid: ${String(db.port)}`);
  assert(await healthHttp(db.port ?? 0), "db health fetch false");
  const at = (id: string, st: string): number => events.findIndex((e) => e.id === id && e.status === st);
  assert(at("db", "active") >= 0 && at("ui", "active") >= 0, "missing active events");
  assert(at("db", "active") < at("ui", "active"), "db active must precede ui active");
  const pids = [Number(db.pid), Number(ui.pid)];
  await sup.stop();
  assert(at("ui", "inactive") >= 0 && at("db", "inactive") >= 0, "missing inactive events");
  assert(at("ui", "inactive") < at("db", "inactive"), "ui inactive must precede db inactive");
  await waitFor(() => allDead(pids), 3000, "pids still alive after stop");
  assert(aggregate(sup) === "inactive", `aggregate not inactive: ${aggregate(sup)}`);
  return `port=${String(db.port)} pids=${pids.join(",")}`;
};

const s2 = async (): Promise<string> => {
  const log = logFile("s2");
  const sup = mk([
    svc("db", "plain", log),
    svc("bad", "exit-now", log, {
      dependsOn: ["db"],
      startTimeoutMs: 3000,
      healthPollMs: 20,
      healthCheck: async () => false,
    }),
  ]);
  const err = await rejection(sup.start(), "start should reject");
  assert(codeOf(err) === "process_exited", `error code: ${String(codeOf(err))}`);
  const bad = snap(sup, "bad");
  assert(bad.status === "failed", `bad status: ${String(bad.status)}`);
  assert(codeOf(bad) === "process_exited", `bad reason code: ${String(codeOf(bad))}`);
  assert(statusOf(sup, "db") === "inactive", `db status: ${statusOf(sup, "db")}`);
  const dbPids = startPids(log, "db");
  assert(dbPids.length >= 1, "db never started");
  await waitFor(() => allDead(dbPids), 3000, "db pid still alive");
  assert(aggregate(sup) === "failed", `aggregate: ${aggregate(sup)}`);
  await sup.dispose();
  return `dbPids=${dbPids.join(",")}`;
};

const s3 = async (): Promise<string> => {
  const log = logFile("s3");
  const sup = mk([
    svc(
      "svc",
      "crash",
      log,
      {
        healthCheck: async () => true,
        healthPollMs: 20,
        startTimeoutMs: 3000,
        healthIntervalMs: 10000,
        restart: { maxRestarts: 2, baseDelayMs: 50, maxDelayMs: 100, stableMs: 60000 },
      },
      { DUMMY_CRASH_MS: "150" },
    ),
  ]);
  await sup.start().catch(() => undefined);
  await waitFor(() => statusOf(sup, "svc") === "failed", 8000, "svc never failed");
  const s = snap(sup, "svc");
  assert(codeOf(s) === "restart_limit_reached", `reason code: ${String(codeOf(s))}`);
  assert(s.restartCount === 2, `restartCount: ${String(s.restartCount)}`);
  await waitFor(() => allDead(startPids(log, "svc")), 3000, "svc pid alive");
  const n = startPids(log, "svc").length;
  assert(n === 3, `start lines: ${n}`);
  return `starts=${n}`;
};

const s4 = async (): Promise<string> => {
  const log = logFile("s4");
  const flag = join(dir, "s4.flag");
  writeFileSync(flag, "ok");
  const sup = mk([
    svc(
      "svc",
      "http",
      log,
      {
        needsPort: true,
        healthCheck: (c: Ctx) => healthHttp(c.port ?? 0),
        healthPollMs: 20,
        startTimeoutMs: 3000,
        healthIntervalMs: 50,
        healthFailureThreshold: 2,
        restart: { maxRestarts: 1, baseDelayMs: 50, maxDelayMs: 50, stableMs: 60000 },
        stopTimeoutMs: 1000,
      },
      { DUMMY_FLAG: flag },
    ),
  ]);
  await sup.start();
  assert(statusOf(sup, "svc") === "active", `status: ${statusOf(sup, "svc")}`);
  writeFileSync(flag, "bad");
  await waitFor(() => statusOf(sup, "svc") === "failed", 10000, "svc never failed");
  const code = codeOf(snap(sup, "svc"));
  assert(code === "restart_limit_reached" || code === "health_check_failed", `reason code: ${String(code)}`);
  const pids = startPids(log, "svc");
  assert(pids.length >= 2, `start lines: ${pids.length}`);
  const last = pids[pids.length - 1] ?? -1;
  await waitFor(() => !pidAlive(last), 3000, "last pid still alive");
  return `code=${String(code)} starts=${pids.length}`;
};

const s5 = async (): Promise<string> => {
  const log = logFile("s5");
  const sup = mk([svc("svc", "plain", log)]);
  await sup.start();
  const pid = Number(snap(sup, "svc").pid);
  assert(pidAlive(pid), "pid not alive after start");
  await sup.dispose();
  await waitFor(() => !pidAlive(pid), 3000, "pid alive after dispose");
  const err = await rejection(sup.start(), "start after dispose should reject");
  assert(codeOf(err) === "supervisor_disposed", `reason code: ${String(codeOf(err))}`);
  return `pid=${pid}`;
};

const s6 = async (): Promise<string> => {
  const log = logFile("s6");
  const err = await rejection(
    (async () => {
      const sup = mk([svc("a", "plain", log, { dependsOn: ["b"] }), svc("b", "plain", log, { dependsOn: ["a"] })]);
      await sup.start();
    })(),
    "cycle should reject",
  );
  assert(codeOf(err) === "dependency_cycle", `reason code: ${String(codeOf(err))}`);
  return "cycle rejected";
};

const withTimeout = <T>(p: Promise<T>, ms: number, name: string): Promise<T> => {
  let t: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, rej) => {
    t = setTimeout(() => rej(new Error(`scenario timeout ${ms}ms: ${name}`)), ms);
  });
  return Promise.race([p, timeout]).finally(() => clearTimeout(t));
};

const results: Result[] = [];
const run = async (name: string, fn: () => Promise<string>): Promise<void> => {
  try {
    const detail = await withTimeout(fn(), 15000, name);
    results.push({ name, ok: true, detail });
    console.log(`PASS ${name}`);
  } catch (e) {
    const detail = e instanceof Error ? e.message : String(e);
    results.push({ name, ok: false, detail });
    console.log(`FAIL ${name}: ${detail}`);
  }
};

try {
  await run("dependency-order-health-port-stop-reverse", s1);
  await run("rollback-on-start-failure", s2);
  await run("crash-restart-limit", s3);
  await run("health-failure-detected", s4);
  await run("dispose-cleans-child", s5);
  await run("validation-cycle", s6);
} finally {
  for (const s of sups) await s.dispose().catch(() => undefined);
  rmSync(dir, { recursive: true, force: true });
}

console.log(JSON.stringify(results, null, 2));
if (results.some((r) => !r.ok)) process.exit(1);
