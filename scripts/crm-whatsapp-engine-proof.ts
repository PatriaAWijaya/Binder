/**
 * Isolated proof that the real WAHA NOWEB engine loads and answers health
 * through the bundled sidecar launcher. Separate port, temporary working
 * directory, own random API key. It creates no WhatsApp session, pairs no
 * number, and never touches a live WAHA on port 3000.
 *
 * Usage: BINDER_WAHA_PROOF_ENTRY=/path/to/waha/dist/main.js \
 *   bun scripts/crm-whatsapp-engine-proof.ts
 * Writes .openbot-build/crm-whatsapp-engine-proof.json without the API key.
 */
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { whatsappSidecarEnv } from "../src/main/crm-whatsapp";

const entryPath = process.env.BINDER_WAHA_PROOF_ENTRY;
if (!entryPath) {
  process.stderr.write("BINDER_WAHA_PROOF_ENTRY is required\n");
  process.exit(2);
}

const results: Array<{ name: string; pass: boolean; detail?: string }> = [];
function check(name: string, pass: boolean, detail?: string): void {
  results.push({ name, pass, detail });
  process.stdout.write(`${pass ? "PASS" : "FAIL"} ${name}${detail ? ` ${detail}` : ""}\n`);
}

const root = await mkdtemp(join(tmpdir(), "crm-whatsapp-engine-"));
await mkdir(join(root, "whatsapp", "files"), { recursive: true });
await Bun.build({
  entrypoints: [join(import.meta.dir, "..", "src", "main", "crm-whatsapp-launcher.ts")],
  target: "node",
  format: "cjs",
  outdir: root,
  naming: "launcher.cjs",
});
const port = await new Promise<number>((resolve, reject) => {
  const probe = createServer();
  probe.once("error", reject);
  probe.listen(0, "127.0.0.1", () => {
    const address = probe.address();
    const allocated = typeof address === "object" && address ? address.port : 0;
    probe.close(() => resolve(allocated));
  });
});
const apiKey = randomBytes(32).toString("base64url");
const child = spawn("node", [join(root, "launcher.cjs")], {
  cwd: join(root, "whatsapp"),
  env: { ...process.env, ...whatsappSidecarEnv({ rootDir: root, port, apiKey, entryPath }) },
  stdio: ["ignore", "pipe", "pipe"],
  windowsHide: true,
});
let logTail = "";
const capture = (chunk: Buffer): void => {
  logTail = (logTail + chunk.toString("utf8")).slice(-16_384);
};
child.stdout?.on("data", capture);
child.stderr?.on("data", capture);
const exited = new Promise<{ code: number | null; signal: string | null }>((resolve) => {
  child.on("exit", (code, signal) => resolve({ code, signal }));
});
const base = `http://127.0.0.1:${port}`;
async function get(path: string, withKey: boolean): Promise<{ status: number; body: unknown }> {
  const response = await fetch(`${base}${path}`, {
    headers: withKey ? { "x-api-key": apiKey } : {},
    signal: AbortSignal.timeout(10_000),
  });
  return { status: response.status, body: await response.json().catch(() => null) };
}

try {
  const deadline = Date.now() + 120_000;
  let ping: { status: number; body: unknown } | null = null;
  while (Date.now() < deadline) {
    ping = await get("/ping", false).catch(() => null);
    if (ping?.status === 200) break;
    await new Promise((resolve) => setTimeout(resolve, 1_000));
  }
  check(
    "real WAHA NOWEB answers ping",
    ping?.status === 200 && JSON.stringify(ping.body).includes("pong"),
    `port=${port}`,
  );
  const health = await get("/health", true);
  check("health with api key", health.status === 200, `status=${health.status}`);
  const healthNoKey = await get("/health", false);
  check(
    "health without api key refused",
    healthNoKey.status === 401 || healthNoKey.status === 403,
    `status=${healthNoKey.status}`,
  );
  const sessions = await get("/api/sessions", true);
  check(
    "no session created",
    sessions.status === 200 && Array.isArray(sessions.body) && sessions.body.length === 0,
    JSON.stringify(sessions.body),
  );
  const dashboard = await fetch(`${base}/dashboard`, { signal: AbortSignal.timeout(10_000) }).catch(() => null);
  check("dashboard disabled", dashboard !== null && dashboard.status !== 200, `status=${dashboard?.status}`);
  const swagger = await fetch(`${base}/`, { signal: AbortSignal.timeout(10_000) }).catch(() => null);
  check("swagger disabled", swagger !== null && swagger.status !== 200, `status=${swagger?.status}`);
  check("api key absent from engine log", !logTail.includes(apiKey));
  const sockets = Bun.spawnSync(["ss", "-tlnp"]).stdout.toString();
  const own = sockets.split("\n").filter((line) => line.includes(`pid=${child.pid},`));
  check(
    "every listening socket is loopback",
    own.length > 0 && own.every((line) => line.includes("127.0.0.1:")),
    own.map((line) => line.trim().split(/\s+/u)[3]).join(","),
  );
} finally {
  child.kill("SIGTERM");
  const exit = await Promise.race([exited, new Promise<null>((resolve) => setTimeout(() => resolve(null), 20_000))]);
  if (exit === null) child.kill("SIGKILL");
  const finalExit = exit ?? (await exited);
  check("clean stop on SIGTERM", finalExit.signal === "SIGTERM" || finalExit.code === 0, JSON.stringify(finalExit));
  let portClosed = false;
  try {
    await fetch(`${base}/ping`, { signal: AbortSignal.timeout(1_500) });
  } catch {
    portClosed = true;
  }
  check("port closed after stop, no orphan", portClosed);
  await rm(root, { recursive: true, force: true });
}

await mkdir(join(import.meta.dir, "..", ".openbot-build"), { recursive: true });
await writeFile(
  join(import.meta.dir, "..", ".openbot-build", "crm-whatsapp-engine-proof.json"),
  `${JSON.stringify({ at: new Date().toISOString(), port, results }, null, 2)}\n`,
);
const passed = results.filter((result) => result.pass).length;
process.stdout.write(`crm-whatsapp engine proof: ${passed}/${results.length}\n`);
if (passed !== results.length) process.exit(1);
