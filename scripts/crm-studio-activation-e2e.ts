/**
 * End to end proof for local CRM Studio activation, on synthetic data only.
 *
 * Covers: licence refusal starts nothing, owner exemption, a valid signed
 * licence code, activation of all six services in graph order, the Studio
 * page and MCP counts through the database gateway, gateway scope and auth
 * refusals, redacted service logs, a fresh install with no operator account,
 * and a clean stop. Writes a JSON report and exits nonzero on any failure.
 *
 * Usage: bun scripts/crm-studio-activation-e2e.ts
 */
import { generateKeyPairSync, sign } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createCrmDatabase } from "../plugins/crm-studio/foundation/database/src/index";
import { CrmDatabaseGateway } from "../src/main/crm-database-gateway";
import { readStoredLicenceCode } from "../src/main/crm-licence";
import { CrmServiceLogWriter, CrmStudioRuntime, createNodeChildSpawner } from "../src/main/crm-studio-runtime";

const results: Array<{ name: string; pass: boolean; detail?: string }> = [];
interface JsonRecord {
  readonly [key: string]: unknown;
}

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function recordAt(value: unknown, key: string): JsonRecord {
  return isRecord(value) && isRecord(value[key]) ? value[key] : {};
}
function check(name: string, pass: boolean, detail?: string): void {
  results.push({ name, pass, detail });
  process.stdout.write(`${pass ? "PASS" : "FAIL"} ${name}${detail ? ` ${detail}` : ""}\n`);
}

// A throwaway licence key pair. Codes are built exactly as lisensi.py builds
// them, so the gate proof covers the real format and signature check.
const { publicKey, privateKey } = generateKeyPairSync("ed25519");
const publicKeyHex = publicKey.export({ format: "der", type: "spki" }).subarray(-32).toString("hex");
const BASE32 = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function base32Encode(data: Buffer): string {
  let bits = 0;
  let bitCount = 0;
  let out = "";
  for (const byte of data) {
    bits = (bits << 8) | byte;
    bitCount += 8;
    while (bitCount >= 5) {
      bitCount -= 5;
      out += BASE32[(bits >> bitCount) & 31];
    }
  }
  if (bitCount > 0) out += BASE32[(bits << (5 - bitCount)) & 31];
  return out;
}
function licenceCode(expiresAtSeconds: number): string {
  const client = Buffer.from("e2e-client", "utf8");
  const issued = Buffer.alloc(4);
  issued.writeUInt32BE(Math.floor(Date.now() / 1000) - 86_400);
  const expiry = Buffer.alloc(4);
  expiry.writeUInt32BE(expiresAtSeconds);
  const payload = Buffer.concat([
    Buffer.from([1]),
    Buffer.from("B", "ascii"),
    Buffer.from([client.length]),
    client,
    issued,
    expiry,
    Buffer.alloc(16, 7),
  ]);
  const token = Buffer.concat([payload, sign(null, payload, privateKey)]);
  const blocks = base32Encode(token).match(/.{1,4}/gu) ?? [];
  return `CRM-B-${blocks.join("-")}`;
}

const studioText = () => ({
  title: "CRM Studio",
  description: "Local database",
  leads: "Leads",
  campaigns: "Campaigns",
  waiting: "Waiting replies",
  empty: "Not answering",
});
const hostPath = join(import.meta.dir, "..", "src", "main", "crm-service-host.ts");
const whatsappBuildDir = await mkdtemp(join(tmpdir(), "crm-whatsapp-build-"));
await Bun.build({
  entrypoints: [join(import.meta.dir, "..", "src", "main", "crm-whatsapp-launcher.ts")],
  target: "node",
  format: "cjs",
  outdir: whatsappBuildDir,
  naming: "launcher.cjs",
});
await Bun.build({
  entrypoints: [join(import.meta.dir, "crm-whatsapp-fake-gateway.ts")],
  target: "node",
  format: "cjs",
  outdir: whatsappBuildDir,
  naming: "fake.cjs",
});
const whatsappOptions = {
  whatsappEntryPath: join(whatsappBuildDir, "fake.cjs"),
  whatsappLauncherPath: join(whatsappBuildDir, "launcher.cjs"),
  whatsappExecPath: "node",
};

async function waitFor(label: string, read: () => Promise<boolean>, timeoutMs = 30_000): Promise<boolean> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await read().catch(() => false)) return true;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  process.stdout.write(`timeout waiting for ${label}\n`);
  return false;
}

// 1. Licence refusal starts nothing, then a valid code activates.
const rootA = await mkdtemp(join(tmpdir(), "crm-activation-a-"));
await writeFile(join(rootA, "licence"), `CRM_LICENCE_CODE=${licenceCode(Math.floor(Date.now() / 1000) - 3_600)}\n`, {
  mode: 0o600,
});
const runtimeA = new CrmStudioRuntime({
  rootDir: rootA,
  accountEmail: () => "someone-else@example.com",
  spawnChild: createNodeChildSpawner(hostPath),
  studioText,
  licencePublicKeyHex: publicKeyHex,
  ...whatsappOptions,
});
const refused = await runtimeA.activate();
check(
  "expired licence refused before dispatch",
  refused.state === "failed" &&
    refused.reason === "license-expired" &&
    refused.services?.every((service) => service.state === "inactive") === true,
  JSON.stringify(refused),
);
check("refusal created no database", !existsSync(join(rootA, "database")));
check("refusal payload carries no secret", !JSON.stringify(refused).includes("CRM-B-"));

await writeFile(
  join(rootA, "licence"),
  `CRM_LICENCE_CODE=${licenceCode(Math.floor(Date.now() / 1000) + 86_400 * 365)}\n`,
  {
    mode: 0o600,
  },
);
const active = await runtimeA.retry();
check(
  "valid licence activates all six services",
  active.state === "active" && active.services?.every((service) => service.state === "active") === true,
  JSON.stringify(active.services),
);
check(
  "service graph order",
  JSON.stringify(active.services?.map((service) => service.id)) ===
    JSON.stringify(["crm-database", "crm-worker", "crm-gateway", "crm-whatsapp", "crm-studio-ui", "crm-mcp"]),
);

// 2. Studio page and the six MCP plugins read through the gateway. Fresh install is empty.
const studioUrl = runtimeA.studioUrl();
check("studio url while active", studioUrl !== null, studioUrl ?? "null");
const page = studioUrl ? await (await fetch(studioUrl)).text() : "";
check("studio page shows fresh counts", page.includes("<dd>0</dd>"), page.slice(0, 200));

const mcpConfigs = runtimeA.mcpServers();
check(
  "six mcp plugins registered",
  JSON.stringify(mcpConfigs.map((config) => config.name)) ===
    JSON.stringify(["crm-scrape", "crm-segment", "crm-followup", "crm-channels", "crm-memory", "crm-dashboard"]),
  JSON.stringify(mcpConfigs.map((config) => config.name)),
);
const scrapeConfig = mcpConfigs.find((config) => config.name === "crm-scrape");
const mcpCall = async (method: string, params?: { name: string; arguments?: JsonRecord }): Promise<JsonRecord> => {
  const headers: Record<string, string> = { "content-type": "application/json" };
  for (const header of scrapeConfig?.headers ?? []) headers[header.key] = header.value;
  const response = await fetch(scrapeConfig?.url ?? "", {
    method: "POST",
    headers,
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });
  const parsed = await response.json();
  return isRecord(parsed) ? parsed : {};
};
const tools = recordAt(await mcpCall("tools/list"), "result");
const toolList = Array.isArray(tools.tools) ? tools.tools : [];
check("mcp scrape tools listed", toolList.length === 23, String(toolList.length));
const leads = recordAt(await mcpCall("tools/call", { name: "list_leads", arguments: {} }), "result");
const content = Array.isArray(leads.content) ? leads.content : [];
const leadsText = isRecord(content[0]) && typeof content[0].text === "string" ? content[0].text : "";
check("mcp list_leads through gateway", leadsText.includes('"count": 0'), leadsText);
const pluginStatus = await runtimeA.mcpPluginStatus();
check(
  "mcp plugins active",
  pluginStatus.length === 6 && pluginStatus.every((plugin) => plugin.state === "active" && plugin.reason === null),
  JSON.stringify(pluginStatus),
);
const workerPort = runtimeA.servicePort("crm-worker");
const workerConnected = await waitFor("worker gateway connection", async () => {
  const health = await (await fetch(`http://127.0.0.1:${workerPort}/health`)).json();
  return isRecord(health) && health.gateway === "connected";
});
check("worker connected to gateway", workerConnected);

// 3. Child logs exist and carry no token or credential.
await runtimeA.flushLogs();
const workerLog = await readFile(join(rootA, "logs", "crm-worker.log"), "utf8").catch(() => "");
check("worker log captured", workerLog.includes("crm-worker started"));
check("worker log has no bearer token", !workerLog.includes("Bearer") && !/[A-Za-z0-9_-]{43}/u.test(workerLog));

const stopped = await runtimeA.stop();
check(
  "stop returns inactive with services down",
  stopped.state === "inactive" && stopped.services?.every((service) => service.state === "inactive") === true,
);
check("studio url gone after stop", runtimeA.studioUrl() === null);

// 4. Owner account is exempt without any licence file.
const rootB = await mkdtemp(join(tmpdir(), "crm-activation-b-"));
const runtimeB = new CrmStudioRuntime({
  rootDir: rootB,
  accountEmail: () => "owner@example.com",
  ownerEmailHashes: ["dce48b669367a23853e58731db6525a7efadeb1e245f4967bfea3b5125aa1582"],
  spawnChild: createNodeChildSpawner(hostPath),
  studioText,
  licencePublicKeyHex: publicKeyHex,
  ...whatsappOptions,
});
const ownerActive = await runtimeB.activate();
check("owner activates without licence", ownerActive.state === "active", JSON.stringify(ownerActive.services));
await runtimeB.stop();

// 5. Gateway scope, auth, origin, and caps, against its own fresh database.
const rootC = await mkdtemp(join(tmpdir(), "crm-gateway-"));
const database = createCrmDatabase({ dataDir: join(rootC, "database"), backupDir: join(rootC, "backups") });
await database.start();
const gateway = new CrmDatabaseGateway({
  database,
  tokens: [
    { name: "crm-worker", token: "worker-token-e2e", scope: "write" },
    { name: "crm-mcp", token: "mcp-token-e2e", scope: "read" },
  ],
});
const gatewayPort = await gateway.bind();
gateway.setAccepting(true);
const gatewayCall = async (
  token: string,
  body: unknown,
  headers: Record<string, string> = {},
): Promise<{ status: number; body: JsonRecord }> => {
  const response = await fetch(`http://127.0.0.1:${gatewayPort}/v1/database`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${token}`, ...headers },
    body: JSON.stringify(body),
  });
  const parsed = await response.json();
  return { status: response.status, body: isRecord(parsed) ? parsed : {} };
};
const health = await gatewayCall("mcp-token-e2e", { version: 1, kind: "health" });
check(
  "gateway health versioned",
  health.status === 200 && recordAt(health.body, "result").appTableCount === 23,
  JSON.stringify(health.body.result),
);
const operators = await gatewayCall("mcp-token-e2e", {
  version: 1,
  kind: "query",
  sql: "SELECT count(*)::int AS n FROM akun_operator",
  params: [],
});
check(
  "fresh install has no operator account",
  (() => {
    const rows = recordAt(operators.body, "result").rows;
    return Array.isArray(rows) && isRecord(rows[0]) && rows[0].n === 0;
  })(),
);
const readOnly = await gatewayCall("mcp-token-e2e", {
  version: 1,
  kind: "execute",
  sql: "INSERT INTO segments (nama) VALUES ($1)",
  params: ["e2e"],
});
check("read scope cannot execute", readOnly.status === 403, String(readOnly.status));
const written = await gatewayCall("worker-token-e2e", {
  version: 1,
  kind: "transaction",
  statements: [{ sql: "INSERT INTO segments (nama) VALUES ($1)", params: ["e2e-segment"] }],
});
check("write scope transaction", written.status === 200 && written.body.ok === true);
const wrongToken = await gatewayCall("wrong-token", { version: 1, kind: "health" });
check("wrong token refused", wrongToken.status === 401);
const withOrigin = await gatewayCall(
  "worker-token-e2e",
  { version: 1, kind: "health" },
  { origin: "https://example.com" },
);
check("origin refused", withOrigin.status === 403);
const badVersion = await gatewayCall("worker-token-e2e", { version: 2, kind: "health" });
check("unknown version refused", badVersion.status === 400);
await gateway.close();
await database.stop();

// 6. A plain provisioning licence is sealed into the secure store shape.
const licenceRoot = await mkdtemp(join(tmpdir(), "crm-licence-"));
const provisioned = licenceCode(Math.floor(Date.now() / 1000) + 86_400 * 365);
await writeFile(join(licenceRoot, "licence"), `CRM_LICENCE_CODE=${provisioned}\n`, { mode: 0o600 });
const fakeCipher = {
  canPersist: () => true,
  encrypt: (value: string) => Buffer.from(`sealed:${value}`, "utf8"),
  decrypt: (value: Buffer) => value.toString("utf8").replace(/^sealed:/u, ""),
};
const firstRead = await readStoredLicenceCode(licenceRoot, fakeCipher);
const sealedText = await readFile(join(licenceRoot, "licence.enc"), "utf8").catch(() => "");
check("licence provisioning code is sealed", firstRead === provisioned && !existsSync(join(licenceRoot, "licence")));
check("sealed licence file carries no plain code", sealedText.length > 0 && !sealedText.includes("CRM-B-"));
check("sealed licence reads back", (await readStoredLicenceCode(licenceRoot, fakeCipher)) === provisioned);
await rm(licenceRoot, { recursive: true, force: true });

// 7. Log redaction: credentials and ANSI never reach the file.
const logRoot = await mkdtemp(join(tmpdir(), "crm-logs-"));
const writer = new CrmServiceLogWriter(logRoot);
writer.write("crm-worker", "stdout", "\u001b[31mconnecting password=hunter2secret token=abc123secret\u001b[0m");
writer.write("crm-worker", "stderr", "Authorization: Bearer abcdefghijklmnopqrstuvwxyz0123456789");
await writer.flush();
const logText = await readFile(join(logRoot, "logs", "crm-worker.log"), "utf8");
check(
  "log redacts credentials",
  !logText.includes("hunter2secret") && !logText.includes("abcdefghijklmnopqrstuvwxyz0123456789"),
  logText.trim(),
);
check("log strips ansi", !logText.includes("\u001b"));

await mkdir(".openbot-build", { recursive: true });
await writeFile(".openbot-build/crm-studio-activation-e2e.json", `${JSON.stringify(results, null, 2)}\n`);
for (const root of [rootA, rootB, rootC, logRoot]) await rm(root, { recursive: true, force: true });
const failed = results.filter((result) => !result.pass);
process.stdout.write(`${results.length - failed.length}/${results.length} PASS\n`);
if (failed.length > 0) process.exit(1);
