// Failure and rollback e2e.
//
// Proves, with synthetic data only, that a failed CRM start rolls back cleanly:
//   A. One service fails to spawn. The services that already started are stopped in reverse order,
//      their ports close, the database directory survives, and a retry then succeeds.
//   B. A corrupted database is detected and reported as "data-unreadable". The backup sentinel is
//      untouched and the corrupted files are neither wiped nor re-initialised.
//   C. A missing sidecar bundle (worker or whatsapp) is named honestly as "component-missing"
//      without leaking secret or local paths.
//   D. A licence that ends mid run refuses MCP tool calls and stops honestly.
//   E. A disconnected WhatsApp gateway fails the link with a reason while CRM stays honest.
//
// The gateway is a fake and nothing is ever sent. All accounts, leads and keys are synthetic.
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { CrmChildSpawner } from "../src/main/crm-studio-runtime";
import { createNodeChildSpawner } from "../src/main/crm-studio-runtime";
import {
  asArray,
  asRecord,
  buildWhatsappHelpers,
  Checks,
  isRecord,
  makeLicenceKit,
  makeRuntime,
  mcpToolText,
  payloadClean,
  portClosed,
  readLogs,
  SERVICE_IDS,
  seedLead,
} from "./crm-e2e-shared";

type LicenceKit = ReturnType<typeof makeLicenceKit>;
type Runtime = Awaited<ReturnType<typeof makeRuntime>>;

interface Ctx {
  checks: Checks;
  kit: LicenceKit;
  launcher: string;
  fake: string;
  roots: string[];
}

const OWNER = "owner@example.com";
const HOST_PATH = join(import.meta.dir, "..", "src", "main", "crm-service-host.ts");
const ALL_SERVICES = [...SERVICE_IDS];

async function makeRoot(ctx: Ctx, tag: string): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), `crm-fail-${tag}-`));
  ctx.roots.push(root);
  return root;
}

async function stopQuietly(runtime: Runtime | null): Promise<void> {
  if (!runtime) return;
  try {
    await runtime.stop();
  } catch {
    // best effort cleanup only
  }
}

function serviceOf(snap: ReturnType<Runtime["snapshot"]>, id: string): { state: string; reason?: string } | null {
  const found = (snap.services ?? []).find((service) => service.id === id);
  if (!found) return null;
  return { state: String(found.state), reason: found.reason === undefined ? undefined : String(found.reason) };
}

function othersInactive(snap: ReturnType<Runtime["snapshot"]>, except: string): boolean {
  const others = ALL_SERVICES.filter((id) => id !== except);
  return others.every((id) => serviceOf(snap, id)?.state === "inactive");
}

function pluginStates(value: unknown): unknown[] {
  if (Array.isArray(value)) return value.map((entry) => asRecord(entry).state);
  return Object.values(asRecord(value)).map((entry) => {
    const record = asRecord(entry);
    return record.state === undefined ? entry : record.state;
  });
}

function sha256(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex");
}

async function logsClean(ctx: Ctx, runtime: Runtime, root: string, name: string): Promise<void> {
  await runtime.flushLogs();
  const logs = String(await readLogs(root));
  ctx.checks.check(`${name}: logs have no bearer token`, !logs.includes("Bearer "));
  ctx.checks.check(`${name}: logs have no root path`, !logs.includes(root));
}

async function scenarioA(ctx: Ctx): Promise<void> {
  const name = "A rollback on service start failure";
  const root = await makeRoot(ctx, "a");
  await seedLead(root);

  let failStudio = true;
  const base: CrmChildSpawner = createNodeChildSpawner(HOST_PATH);
  const spawnChild: CrmChildSpawner = (input) => {
    if (failStudio && input.serviceId === "crm-studio-ui") throw new Error("synthetic studio start failure");
    return base(input);
  };

  let runtime: Runtime | null = null;
  try {
    runtime = await makeRuntime({
      rootDir: root,
      account: OWNER,
      launcher: ctx.launcher,
      fake: ctx.fake,
      publicKeyHex: ctx.kit.publicKeyHex,
      spawnChild,
    });
    const active = runtime;

    const events: Array<Array<{ id: string; state: string }>> = [];
    const lastPorts: Record<string, number> = {};
    const unsubscribe = active.onStatus(() => {
      const snap = active.snapshot();
      events.push((snap.services ?? []).map((service) => ({ id: String(service.id), state: String(service.state) })));
      for (const id of ["crm-worker", "crm-whatsapp"] as const) {
        try {
          const port = active.servicePort(id);
          if (typeof port === "number" && port > 0) lastPorts[id] = port;
        } catch {
          // service not active yet
        }
      }
    });

    await active.activate();
    const failed = active.snapshot();
    ctx.checks.check(`${name}: state failed`, failed.state === "failed", String(failed.state));
    ctx.checks.check(`${name}: stable plain reason`, failed.reason === "unreachable", String(failed.reason));
    const studio = serviceOf(failed, "crm-studio-ui");
    ctx.checks.check(
      `${name}: studio failed with spawn_failed`,
      studio?.state === "failed" && studio.reason === "spawn_failed",
      JSON.stringify(studio),
    );
    ctx.checks.check(`${name}: every other service inactive`, othersInactive(failed, "crm-studio-ui"));
    ctx.checks.check(`${name}: failed payload clean`, payloadClean(failed, [root]));

    const seenActive = new Set<string>();
    const recorded = new Set<string>();
    const order: string[] = [];
    for (const event of events) {
      for (const service of event) {
        if (service.state === "active") seenActive.add(service.id);
        if (service.state === "inactive" && seenActive.has(service.id) && !recorded.has(service.id)) {
          recorded.add(service.id);
          order.push(service.id);
        }
      }
    }
    const expected = ["crm-whatsapp", "crm-gateway", "crm-worker", "crm-database"];
    const observed = order.filter((id) => expected.includes(id));
    ctx.checks.check(
      `${name}: rollback in reverse start order`,
      observed.join(",") === expected.join(","),
      observed.join(" > "),
    );

    const workerPort = lastPorts["crm-worker"];
    const whatsappPort = lastPorts["crm-whatsapp"];
    ctx.checks.check(
      `${name}: ports were captured`,
      typeof workerPort === "number" && typeof whatsappPort === "number",
    );
    if (typeof workerPort === "number") {
      ctx.checks.check(`${name}: worker port closed`, await portClosed(workerPort), String(workerPort));
    }
    if (typeof whatsappPort === "number") {
      ctx.checks.check(`${name}: whatsapp port closed`, await portClosed(whatsappPort), String(whatsappPort));
    }

    ctx.checks.check(`${name}: database dir intact`, existsSync(join(root, "database")));

    failStudio = false;
    await active.retry();
    const recovered = active.snapshot();
    ctx.checks.check(`${name}: retry active`, recovered.state === "active", String(recovered.state));
    ctx.checks.check(
      `${name}: all services active after retry`,
      ALL_SERVICES.every((id) => serviceOf(recovered, id)?.state === "active"),
      JSON.stringify(recovered.services ?? []),
    );
    const leads = asRecord(await active.studioLeads({ stage: "all", campaignId: null }));
    ctx.checks.check(`${name}: seeded lead survived`, leads.total === 1, String(leads.total));

    await active.stop();
    ctx.checks.check(`${name}: stop inactive`, active.snapshot().state === "inactive", String(active.snapshot().state));
    unsubscribe();
    await logsClean(ctx, active, root, name);
  } finally {
    await stopQuietly(runtime);
  }
}

async function scenarioB(ctx: Ctx): Promise<void> {
  const name = "B corrupt database";
  const root = await makeRoot(ctx, "b");
  await seedLead(root);

  const backups = join(root, "backups");
  const sentinel = join(backups, "manual-sentinel.tar.gz");
  await mkdir(backups, { recursive: true });
  await writeFile(sentinel, Buffer.from("synthetic backup sentinel"), { mode: 0o600 });
  const before = sha256(await readFile(sentinel));

  const control = join(root, "database", "global", "pg_control");
  await writeFile(control, Buffer.alloc(8192, 0x5a));

  let runtime: Runtime | null = null;
  try {
    runtime = await makeRuntime({
      rootDir: root,
      account: OWNER,
      launcher: ctx.launcher,
      fake: ctx.fake,
      publicKeyHex: ctx.kit.publicKeyHex,
    });
    const active = runtime;
    await active.activate();
    const failed = active.snapshot();
    ctx.checks.check(`${name}: state failed`, failed.state === "failed", String(failed.state));
    ctx.checks.check(`${name}: reason data-unreadable`, failed.reason === "data-unreadable", String(failed.reason));
    ctx.checks.check(`${name}: database failed`, serviceOf(failed, "crm-database")?.state === "failed");
    ctx.checks.check(`${name}: other services inactive`, othersInactive(failed, "crm-database"));
    ctx.checks.check(`${name}: payload clean`, payloadClean(failed, [root]));
    const servers = asArray(await active.mcpServers());
    ctx.checks.check(`${name}: no mcp servers`, servers.length === 0, String(servers.length));

    ctx.checks.check(`${name}: sentinel still exists`, existsSync(sentinel));
    const after = existsSync(sentinel) ? sha256(await readFile(sentinel)) : "missing";
    ctx.checks.check(`${name}: sentinel hash unchanged`, after === before);
    ctx.checks.check(`${name}: database dir not wiped`, existsSync(join(root, "database")));
    const controlSize = existsSync(control) ? (await stat(control)).size : -1;
    ctx.checks.check(`${name}: pg_control still corrupted`, controlSize === 8192, String(controlSize));
    if (existsSync(control)) {
      const bytes = await readFile(control);
      ctx.checks.check(
        `${name}: pg_control bytes untouched`,
        bytes.every((byte) => byte === 0x5a),
      );
    }

    await logsClean(ctx, active, root, name);
    await active.stop();
    ctx.checks.check(`${name}: stop inactive`, active.snapshot().state === "inactive", String(active.snapshot().state));
  } finally {
    await stopQuietly(runtime);
  }
}

async function scenarioC(ctx: Ctx): Promise<void> {
  const name = "C missing sidecar bundle";

  const rootWorker = await makeRoot(ctx, "c1");
  let workerless: Runtime | null = null;
  try {
    workerless = await makeRuntime({
      rootDir: rootWorker,
      account: OWNER,
      launcher: ctx.launcher,
      fake: ctx.fake,
      publicKeyHex: ctx.kit.publicKeyHex,
      workerRuntime: null,
    });
    const active = workerless;
    await active.activate();
    const failed = active.snapshot();
    const text = JSON.stringify(failed);
    ctx.checks.check(`${name}: worker bundle state failed`, failed.state === "failed", String(failed.state));
    ctx.checks.check(
      `${name}: worker bundle reason component-missing`,
      failed.reason === "component-missing",
      String(failed.reason),
    );
    const worker = serviceOf(failed, "crm-worker");
    ctx.checks.check(
      `${name}: worker failed component_missing`,
      worker?.state === "failed" && worker.reason === "component_missing",
      JSON.stringify(worker),
    );
    ctx.checks.check(
      `${name}: database rolled back`,
      serviceOf(failed, "crm-database")?.state === "inactive",
      JSON.stringify(serviceOf(failed, "crm-database")),
    );
    ctx.checks.check(`${name}: worker case others inactive`, othersInactive(failed, "crm-worker"));
    ctx.checks.check(`${name}: worker case payload clean`, payloadClean(failed, [rootWorker]));
    ctx.checks.check(
      `${name}: worker case no python or root text`,
      !text.includes("python") && !text.includes(rootWorker),
    );
    const states = pluginStates(await active.mcpPluginStatus());
    ctx.checks.check(
      `${name}: plugins all inactive`,
      states.every((state) => state === "inactive"),
      JSON.stringify(states),
    );
    await active.stop();
  } finally {
    await stopQuietly(workerless);
  }

  const rootWhatsapp = await makeRoot(ctx, "c2");
  let noWhatsapp: Runtime | null = null;
  try {
    noWhatsapp = await makeRuntime({
      rootDir: rootWhatsapp,
      account: OWNER,
      launcher: ctx.launcher,
      fake: null,
      publicKeyHex: ctx.kit.publicKeyHex,
    });
    const active = noWhatsapp;
    await active.activate();
    const failed = active.snapshot();
    ctx.checks.check(`${name}: whatsapp bundle state failed`, failed.state === "failed", String(failed.state));
    ctx.checks.check(
      `${name}: whatsapp bundle reason component-missing`,
      failed.reason === "component-missing",
      String(failed.reason),
    );
    const whatsapp = serviceOf(failed, "crm-whatsapp");
    ctx.checks.check(
      `${name}: whatsapp failed component_missing`,
      whatsapp?.state === "failed" && whatsapp.reason === "component_missing",
      JSON.stringify(whatsapp),
    );
    ctx.checks.check(`${name}: earlier services rolled back`, othersInactive(failed, "crm-whatsapp"));
    ctx.checks.check(`${name}: whatsapp case payload clean`, payloadClean(failed, [rootWhatsapp]));
    await active.stop();
  } finally {
    await stopQuietly(noWhatsapp);
  }
}

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

async function pollUntil(fn: () => Promise<boolean>, timeoutMs: number, intervalMs = 250): Promise<boolean> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      if (await fn()) {
        return true;
      }
    } catch {
      // keep polling
    }
    await sleep(intervalMs);
  }
  try {
    return await fn();
  } catch {
    return false;
  }
}

function statesOf(value: unknown): string[] {
  const items: unknown[] = Array.isArray(value) ? value : isRecord(value) ? Object.values(value) : [];
  return items.map((item) => {
    if (typeof item === "string") {
      return item;
    }
    if (isRecord(item)) {
      const state = item.state ?? item.status;
      return typeof state === "string" ? state : "unknown";
    }
    return "unknown";
  });
}

function findMcpConfig(rt: Runtime, id: string) {
  return rt.mcpServers().find((entry) => entry.id === id || entry.name === id);
}

function mcpEntries(servers: unknown): number {
  if (Array.isArray(servers)) {
    return servers.length;
  }
  if (isRecord(servers)) {
    return Object.keys(servers).length;
  }
  return 0;
}

async function postJson(url: string, body: unknown): Promise<boolean> {
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    return response.ok;
  } catch {
    return false;
  }
}

async function collectPorts(rt: ReturnType<typeof makeRuntime>): Promise<number[]> {
  const ports: number[] = [];
  for (const id of SERVICE_IDS) {
    try {
      const port = await rt.servicePort(id);
      if (typeof port === "number" && port > 0) {
        ports.push(port);
      }
    } catch {
      // service has no port
    }
  }
  return ports;
}

async function scenarioD(ctx: Ctx): Promise<void> {
  const { checks, kit } = ctx;
  const root = await mkdtemp(join(tmpdir(), "crm-failure-d-"));
  ctx.roots.push(root);
  const nowSeconds = Math.floor(Date.now() / 1000);
  const code = kit.code(nowSeconds + 35);
  await writeFile(join(root, "licence"), `CRM_LICENCE_CODE=${code}\n`, { mode: 0o600 });

  const rt = makeRuntime({
    rootDir: root,
    account: "someone-else@example.com",
    launcher: ctx.launcher,
    fake: ctx.fake,
    publicKeyHex: kit.publicKeyHex,
  });
  try {
    await rt.activate();
    const snap = asRecord(await rt.snapshot());
    checks.check("D: activation reaches active", snap.state === "active", String(snap.state));
    checks.check(
      "D: all services active before expiry",
      statesOf(snap.services).length > 0 && statesOf(snap.services).every((s) => s === "active"),
      JSON.stringify(snap.services),
    );
    const licence = asRecord(await rt.licenceStatus());
    checks.check("D: licence state active", licence.state === "active", String(licence.state));

    const config = findMcpConfig(rt, "crm-scrape");
    checks.check("D: crm-scrape mcp config present", config !== undefined);
    const first = await mcpToolText(
      config ?? {
        id: "",
        name: "",
        transport: "http",
        enabled: false,
        command: "",
        args: [],
        env: [],
        envPassthrough: [],
        workingDirectory: "",
        url: "http://127.0.0.1:1/",
        headers: [],
      },
      "list_leads",
      {},
    );
    checks.check("D: list_leads succeeds before expiry", !first.isError, first.text.slice(0, 120));

    const ports = await collectPorts(rt);
    if (config) {
      try {
        const parsed = Number(new URL(config.url).port);
        if (parsed > 0 && !ports.includes(parsed)) {
          ports.push(parsed);
        }
      } catch {
        // ignore malformed url
      }
    }
    checks.check("D: captured service ports", ports.length > 0, ports.join(","));

    let deniedBySidecar = false;
    let deniedByStop = false;
    const deadline = Date.now() + 60_000;
    while (Date.now() < deadline) {
      try {
        const res = await mcpToolText(
          config ?? {
            id: "",
            name: "",
            transport: "http",
            enabled: false,
            command: "",
            args: [],
            env: [],
            envPassthrough: [],
            workingDirectory: "",
            url: "http://127.0.0.1:1/",
            headers: [],
          },
          "list_leads",
          {},
        );
        if (res.isError && res.text.includes("licence_inactive")) {
          deniedBySidecar = true;
          break;
        }
      } catch {
        deniedByStop = true;
        break;
      }
      const current = asRecord(await rt.snapshot());
      if (current.state === "failed") {
        break;
      }
      await sleep(250);
    }
    checks.check(
      "D: tools/call refused after expiry",
      deniedBySidecar || deniedByStop,
      deniedBySidecar ? "sidecar licence_inactive" : deniedByStop ? "connection refused after stop" : "not denied",
    );

    const failed = await pollUntil(async () => {
      const s = asRecord(await rt.snapshot());
      return s.state === "failed" && s.reason === "license-expired";
    }, 15_000);
    const after = asRecord(await rt.snapshot());
    checks.check("D: snapshot failed license-expired", failed, `${String(after.state)}/${String(after.reason)}`);
    checks.check(
      "D: services all inactive",
      statesOf(after.services).every((s) => s === "inactive"),
      JSON.stringify(after.services),
    );
    const servers = await rt.mcpServers();
    checks.check("D: mcpServers empty", mcpEntries(servers) === 0, JSON.stringify(servers));
    const plugins = await rt.mcpPluginStatus();
    checks.check(
      "D: mcp plugins all inactive",
      statesOf(plugins).every((s) => s === "inactive"),
      JSON.stringify(plugins),
    );
    const wa = asRecord(await rt.whatsappLinkStatus());
    checks.check(
      "D: whatsapp link failed gateway-inactive",
      wa.state === "failed" && wa.reason === "gateway-inactive",
      `${String(wa.state)}/${String(wa.reason)}`,
    );
    const overview = asRecord(await rt.studioOverview());
    checks.check(
      "D: studio overview failed or inactive with no segments",
      (overview.state === "failed" || overview.state === "inactive") && asArray(overview.segments).length === 0,
      String(overview.state),
    );
    checks.check(
      "D: payloads carry no secrets",
      payloadClean([snap, after, overview, wa, plugins, servers], [root, code]),
    );
    let allClosed = true;
    for (const port of ports) {
      if (!(await portClosed(port))) {
        allClosed = false;
      }
    }
    checks.check("D: captured ports closed", allClosed, ports.join(","));

    await rt.flushLogs();
    const logs = JSON.stringify(await readLogs(root));
    checks.check("D: logs clean of licence code", !logs.includes(code));
    checks.check("D: logs clean of Bearer", !logs.includes("Bearer"));
  } finally {
    await rt.stop().catch(() => undefined);
  }
}

async function scenarioE(ctx: Ctx): Promise<void> {
  const { checks, kit } = ctx;
  const root = await mkdtemp(join(tmpdir(), "crm-failure-e-"));
  ctx.roots.push(root);
  await seedLead(root);

  const rt = makeRuntime({
    rootDir: root,
    account: "patria@example.com",
    launcher: ctx.launcher,
    fake: ctx.fake,
    publicKeyHex: kit.publicKeyHex,
  });
  try {
    await rt.activate();
    const snap = asRecord(await rt.snapshot());
    checks.check("E: activation reaches active", snap.state === "active", String(snap.state));

    const waPort = await rt.servicePort("crm-whatsapp");
    checks.check("E: whatsapp port known", typeof waPort === "number" && waPort > 0, String(waPort));
    const base = `http://127.0.0.1:${String(waPort)}`;

    const link = asRecord(await rt.startWhatsappLink());
    checks.check(
      "E: link waiting-scan with qr",
      link.state === "waiting-scan" && typeof link.qr === "string" && link.qr.length > 0,
      `${String(link.state)}`,
    );

    const sessionOk = await postJson(`${base}/__test/session`, { status: "WORKING", state: "WORKING", paired: true });
    checks.check("E: fake session set WORKING", sessionOk);
    const connected = await pollUntil(
      async () => asRecord(await rt.whatsappLinkStatus()).state === "connected",
      10_000,
    );
    checks.check("E: whatsapp link connected", connected);

    const breakOk = await postJson(`${base}/__test/break`, { on: true });
    checks.check("E: gateway break enabled", breakOk);
    const broken = await pollUntil(async () => {
      const s = asRecord(await rt.whatsappLinkStatus());
      return s.state === "failed" && s.reason === "gateway-unreachable";
    }, 15_000);
    const waBroken = asRecord(await rt.whatsappLinkStatus());
    checks.check("E: link failed gateway-unreachable", broken, `${String(waBroken.state)}/${String(waBroken.reason)}`);
    checks.check("E: failed link has no qr", waBroken.qr === null || waBroken.qr === undefined);
    checks.check("E: failed link payload clean", payloadClean(waBroken, [root]));

    const after = asRecord(await rt.snapshot());
    checks.check(
      "E: snapshot still active with services active",
      after.state === "active" && statesOf(after.services).every((s) => s === "active"),
      `${String(after.state)} ${JSON.stringify(after.services)}`,
    );
    const overview = asRecord(await rt.studioOverview());
    checks.check("E: studio overview active", overview.state === "active", String(overview.state));
    const leads = asRecord(await rt.studioLeads({ stage: "all", campaignId: null }));
    checks.check("E: studio leads total 1", leads.total === 1, String(leads.total));
    const config = findMcpConfig(rt, "crm-scrape");
    const tool = await mcpToolText(
      config ?? {
        id: "",
        name: "",
        transport: "http",
        enabled: false,
        command: "",
        args: [],
        env: [],
        envPassthrough: [],
        workingDirectory: "",
        url: "http://127.0.0.1:1/",
        headers: [],
      },
      "list_leads",
      {},
    );
    checks.check("E: list_leads succeeds", !tool.isError, tool.text.slice(0, 120));
    const health = asRecord(await rt.workerHealth());
    const gateway = health.gateway;
    checks.check(
      "E: worker health gateway connected",
      typeof gateway === "string" ? gateway === "connected" : JSON.stringify(gateway).includes("connected"),
      JSON.stringify(gateway),
    );
    const plugins = await rt.mcpPluginStatus();
    checks.check(
      "E: mcp plugins all active",
      statesOf(plugins).length > 0 && statesOf(plugins).every((s) => s === "active"),
      JSON.stringify(plugins),
    );
    checks.check("E: payloads clean", payloadClean([after, overview, leads, health, plugins], [root]));

    const restoreOk = await postJson(`${base}/__test/break`, { on: false });
    checks.check("E: gateway break disabled", restoreOk);
    const recovered = await pollUntil(async () => {
      const s = asRecord(await rt.whatsappLinkStatus());
      return ["connected", "waiting-scan", "unlinked", "disconnected"].includes(String(s.state));
    }, 15_000);
    const waAfter = asRecord(await rt.whatsappLinkStatus());
    checks.check(
      "E: link not failed gateway-unreachable after recovery",
      recovered && !(waAfter.state === "failed" && waAfter.reason === "gateway-unreachable"),
      `${String(waAfter.state)}/${String(waAfter.reason)}`,
    );

    await rt.stop();
    const stopped = asRecord(await rt.snapshot());
    checks.check("E: stop leaves inactive", stopped.state === "inactive", String(stopped.state));
    checks.check("E: whatsapp port closed", typeof waPort === "number" && (await portClosed(waPort)), String(waPort));
  } finally {
    await rt.stop().catch(() => undefined);
  }
}

const checks = new Checks();
const kit = makeLicenceKit();
const helpers = await buildWhatsappHelpers("failure");
const ctx: Ctx = { checks, kit, launcher: helpers.launcher, fake: helpers.fake, roots: [] };

const scenarios: Array<[string, (c: Ctx) => Promise<void>]> = [
  ["A", scenarioA],
  ["B", scenarioB],
  ["C", scenarioC],
  ["D", scenarioD],
  ["E", scenarioE],
];

const { rm } = await import("node:fs/promises");
for (const [name, run] of scenarios) {
  try {
    await run(ctx);
  } catch (error) {
    checks.check(`scenario ${name} completed`, false, error instanceof Error ? error.message : String(error));
  }
  // Each synthetic database is tens of megabytes. Remove it before the next
  // scenario so the proof fits a small temp filesystem.
  for (const root of ctx.roots.splice(0)) {
    await rm(root, { recursive: true, force: true }).catch(() => undefined);
  }
}

const failed = await checks.finish("crm-failure-rollback-e2e");
if (failed > 0) {
  process.exit(1);
}
