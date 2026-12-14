import { generateKeyPairSync, sign } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readdir, readFile, writeFile } from "node:fs/promises";
import net from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { McpServerConfig } from "@openbot/contracts/ipc";
import { createCrmDatabase } from "../plugins/crm-studio/foundation/database/src/index";
import type { CrmChildSpawner } from "../src/main/crm-studio-runtime";
import { CrmStudioRuntime, createNodeChildSpawner } from "../src/main/crm-studio-runtime";
import type { CrmWorkerRuntime } from "../src/main/crm-worker";

export interface CheckResult {
  name: string;
  pass: boolean;
  detail: string;
}

export class Checks {
  results: CheckResult[] = [];

  check(name: string, pass: boolean, detail = ""): void {
    this.results.push({ name, pass, detail });
    process.stdout.write(`${pass ? "PASS" : "FAIL"} ${name}${detail ? ` -- ${detail}` : ""}\n`);
  }

  async finish(reportName: string): Promise<number> {
    const failed = this.results.filter((result) => !result.pass).length;
    const total = this.results.length;
    const dir = join(import.meta.dir, "..", ".openbot-build");
    await mkdir(dir, { recursive: true });
    await writeFile(
      join(dir, `${reportName}.json`),
      `${JSON.stringify({ name: reportName, total, failed, results: this.results }, null, 2)}\n`,
      "utf8",
    );
    process.stdout.write(`${total - failed}/${total} PASS\n`);
    return failed;
  }
}

export const SERVICE_IDS = [
  "crm-database",
  "crm-worker",
  "crm-gateway",
  "crm-whatsapp",
  "crm-studio-ui",
  "crm-mcp",
] as const;

export const PLUGIN_IDS = [
  "crm-scrape",
  "crm-segment",
  "crm-followup",
  "crm-channels",
  "crm-memory",
  "crm-dashboard",
] as const;

export const TOOL_COUNTS = [23, 3, 3, 4, 2, 4] as const;

export function studioText(): {
  title: string;
  description: string;
  leads: string;
  campaigns: string;
  waiting: string;
  empty: string;
} {
  return {
    title: "CRM Studio",
    description: "Ringkasan prospek dan kampanye",
    leads: "Prospek",
    campaigns: "Kampanye",
    waiting: "Menunggu",
    empty: "Belum ada data",
  };
}

const BASE32_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function base32(bytes: Uint8Array): string {
  let bits = 0;
  let value = 0;
  let out = "";
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
    value &= (1 << bits) - 1;
  }
  if (bits > 0) {
    out += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return out;
}

function u32be(value: number): number[] {
  return [(value >>> 24) & 255, (value >>> 16) & 255, (value >>> 8) & 255, value & 255];
}

export function makeLicenceKit(): { publicKeyHex: string; code(expiresAtSeconds: number): string } {
  const { publicKey, privateKey } = generateKeyPairSync("ed25519");
  const der = publicKey.export({ type: "spki", format: "der" });
  const publicKeyHex = Buffer.from(der.subarray(der.length - 32)).toString("hex");
  return {
    publicKeyHex,
    code(expiresAtSeconds: number): string {
      const client = Buffer.from("e2e-client", "utf8");
      const issued = Math.floor(Date.now() / 1000) - 86400;
      const payload = Buffer.from([
        1,
        "B".charCodeAt(0),
        client.length,
        ...client,
        ...u32be(issued),
        ...u32be(Math.floor(expiresAtSeconds)),
        ...new Array<number>(16).fill(7),
      ]);
      const signature = sign(null, payload, privateKey);
      const encoded = base32(Buffer.concat([payload, signature]));
      const blocks = encoded.match(/.{1,4}/g) ?? [];
      return `CRM-B-${blocks.join("-")}`;
    },
  };
}

/** Reversible stand in for the secure store cipher shape. */
export const fakeLicenceCipher = {
  canPersist: () => true,
  encrypt: (value: string) => Buffer.from([...Buffer.from(value, "utf8")].map((byte) => byte ^ 0x5a)),
  decrypt: (value: Buffer) => Buffer.from([...value].map((byte) => byte ^ 0x5a)).toString("utf8"),
};

export async function buildWhatsappHelpers(tag: string): Promise<{ launcher: string; fake: string }> {
  const outdir = await mkdtemp(join(tmpdir(), `${tag}-`));
  const targets: Array<{ entry: string; name: string }> = [
    { entry: join(import.meta.dir, "..", "src", "main", "crm-whatsapp-launcher.ts"), name: "launcher.cjs" },
    { entry: join(import.meta.dir, "crm-whatsapp-fake-gateway.ts"), name: "fake.cjs" },
  ];
  for (const target of targets) {
    const result = await Bun.build({
      entrypoints: [target.entry],
      outdir,
      target: "node",
      format: "cjs",
      naming: target.name,
    });
    if (!result.success) {
      throw new Error(`build failed for ${target.entry}: ${result.logs.map((log) => String(log)).join("; ")}`);
    }
  }
  return { launcher: join(outdir, "launcher.cjs"), fake: join(outdir, "fake.cjs") };
}

export function makeRuntime(input: {
  rootDir: string;
  account: string;
  launcher: string;
  fake: string | null;
  publicKeyHex: string;
  spawnChild?: CrmChildSpawner;
  workerRuntime?: CrmWorkerRuntime | null;
  whatsappWatchIntervalMs?: number;
  crmJobRunner?: ConstructorParameters<typeof CrmStudioRuntime>[0]["crmJobRunner"];
  crmScrape?: ConstructorParameters<typeof CrmStudioRuntime>[0]["crmScrape"];
  crmPosting?: ConstructorParameters<typeof CrmStudioRuntime>[0]["crmPosting"];
  licenceCipher?: ConstructorParameters<typeof CrmStudioRuntime>[0]["licenceCipher"];
  validatePaymentSession?: ConstructorParameters<typeof CrmStudioRuntime>[0]["validatePaymentSession"];
  paymentEnv?: ConstructorParameters<typeof CrmStudioRuntime>[0]["paymentEnv"];
}): CrmStudioRuntime {
  const hostPath = join(import.meta.dir, "..", "src", "main", "crm-service-host.ts");
  const options: ConstructorParameters<typeof CrmStudioRuntime>[0] = {
    rootDir: input.rootDir,
    accountEmail: () => input.account,
    ownerEmailHashes: ["dce48b669367a23853e58731db6525a7efadeb1e245f4967bfea3b5125aa1582"],
    spawnChild: input.spawnChild ?? createNodeChildSpawner(hostPath),
    studioText,
    whatsappEntryPath: input.fake,
    whatsappLauncherPath: input.launcher,
    whatsappExecPath: "node",
    licencePublicKeyHex: input.publicKeyHex,
  };
  if (Object.hasOwn(input, "workerRuntime")) {
    options.workerRuntime = input.workerRuntime;
  }
  if (input.whatsappWatchIntervalMs !== undefined) {
    options.whatsappWatchIntervalMs = input.whatsappWatchIntervalMs;
  }
  if (input.crmJobRunner !== undefined) {
    options.crmJobRunner = input.crmJobRunner;
  }
  if (input.crmScrape !== undefined) {
    options.crmScrape = input.crmScrape;
  }
  if (input.crmPosting !== undefined) {
    options.crmPosting = input.crmPosting;
  }
  if (input.licenceCipher !== undefined) {
    options.licenceCipher = input.licenceCipher;
  }
  if (input.validatePaymentSession !== undefined) {
    options.validatePaymentSession = input.validatePaymentSession;
  }
  if (input.paymentEnv !== undefined) {
    options.paymentEnv = input.paymentEnv;
  }
  return new CrmStudioRuntime(options);
}

export async function seedLead(rootDir: string, name = "Resto Sintetis Satu"): Promise<string> {
  const db = createCrmDatabase({ dataDir: join(rootDir, "database"), backupDir: join(rootDir, "backups") });
  await db.start();
  try {
    const inserted = await db.query<{ id: string }>(
      "INSERT INTO leads (nama, telepon, sumber, kategori, kota, skor) VALUES ($1, $2, 'maps', 'restoran', 'Surabaya', 10) RETURNING id::text AS id",
      [name, "6281200000099"],
    );
    const id = inserted.rows[0]?.id ?? "";
    await db.execute("INSERT INTO lead_stages (lead_id, kategori) VALUES ($1::uuid, 'cold')", [id]);
    return id;
  } finally {
    await db.stop();
  }
}

export async function portClosed(port: number): Promise<boolean> {
  if (port <= 0) {
    return false;
  }
  return await new Promise<boolean>((resolve) => {
    const socket = net.connect({ host: "127.0.0.1", port });
    let done = false;
    const finish = (value: boolean): void => {
      if (done) {
        return;
      }
      done = true;
      socket.destroy();
      resolve(value);
    };
    socket.setTimeout(1500, () => finish(true));
    socket.on("error", () => finish(true));
    socket.on("connect", () => finish(false));
  });
}

export async function waitFor(label: string, read: () => Promise<boolean>, timeoutMs = 30000): Promise<boolean> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      if (await read()) {
        return true;
      }
    } catch {
      // keep polling
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  process.stdout.write(`waitFor timeout: ${label}\n`);
  return false;
}

export interface JsonRecord {
  readonly [key: string]: unknown;
}

export function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function asRecord(value: unknown): JsonRecord {
  return isRecord(value) ? value : {};
}

export function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

export async function mcpRequest(config: McpServerConfig, method: string, params?: unknown): Promise<JsonRecord> {
  const headers: Record<string, string> = { "content-type": "application/json" };
  for (const header of config.headers ?? []) headers[header.key] = header.value;
  const response = await fetch(config.url, {
    method: "POST",
    headers,
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });
  return asRecord(await response.json());
}

export async function mcpToolText(
  config: McpServerConfig,
  name: string,
  args: unknown,
): Promise<{ isError: boolean; text: string }> {
  const response = await mcpRequest(config, "tools/call", { name, arguments: args });
  const result = asRecord(response.result);
  const first = asRecord(asArray(result.content)[0]);
  return { isError: result.isError === true, text: typeof first.text === "string" ? first.text : "" };
}

export function payloadClean(value: unknown, secrets: string[]): boolean {
  const text = JSON.stringify(value) ?? "";
  for (const secret of secrets) {
    if (secret.length > 0 && text.includes(secret)) {
      return false;
    }
  }
  return !text.includes("Bearer ") && !text.includes("CRM-B-");
}

export async function readLogs(rootDir: string): Promise<string> {
  const dir = join(rootDir, "logs");
  if (!existsSync(dir)) {
    return "";
  }
  const names = (await readdir(dir)).filter((name) => name.endsWith(".log")).sort();
  const parts: string[] = [];
  for (const name of names) {
    parts.push(await readFile(join(dir, name), "utf8"));
  }
  return parts.join("\n");
}
