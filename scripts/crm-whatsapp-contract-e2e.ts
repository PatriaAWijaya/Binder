/**
 * Contract proof for the bundled WhatsApp gateway, on synthetic data only.
 *
 * A fake WAHA gateway runs through the real runtime, supervisor, and
 * loopback launcher. Covers: six service activation, no session created by
 * activation, session status, QR payload, guarded send (test number passes,
 * other numbers refused before dispatch), webhook receive, polling fallback,
 * group and participant scrape shapes, API key storage (sealed and mode 0600
 * fallback), key absence from status payload and service log, loopback bind,
 * honest failure without the bundle, and a clean stop. No real number, no
 * pairing, no message leaves this machine.
 *
 * Usage: bun scripts/crm-whatsapp-contract-e2e.ts
 */
import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { CrmStudioRuntime, createNodeChildSpawner } from "../src/main/crm-studio-runtime";
import { type WhatsappMessage, WhatsappSendGuard, WhatsappSendRefusedError } from "../src/main/crm-whatsapp";

const results: Array<{ name: string; pass: boolean; detail?: string }> = [];
function check(name: string, pass: boolean, detail?: string): void {
  results.push({ name, pass, detail });
  process.stdout.write(`${pass ? "PASS" : "FAIL"} ${name}${detail ? ` ${detail}` : ""}\n`);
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
// The sidecar runs under system node, as in development. Bun bypasses the
// net.Server listen patch, so launcher and fake are built to CommonJS first.
const buildDir = await mkdtemp(join(tmpdir(), "crm-whatsapp-build-"));
await Bun.build({
  entrypoints: [join(import.meta.dir, "..", "src", "main", "crm-whatsapp-launcher.ts")],
  target: "node",
  format: "cjs",
  outdir: buildDir,
  naming: "launcher.cjs",
});
await Bun.build({
  entrypoints: [join(import.meta.dir, "crm-whatsapp-fake-gateway.ts")],
  target: "node",
  format: "cjs",
  outdir: buildDir,
  naming: "fake.cjs",
});
const launcherPath = join(buildDir, "launcher.cjs");
const fakeEntryPath = join(buildDir, "fake.cjs");
const TEST_NUMBER = "6281200000001";

// Guard alone: empty allowlist refuses everything, chat id forms canonicalize.
const emptyGuard = new WhatsappSendGuard({ mode: "test", testNumbers: [] });
let emptyRefused = false;
try {
  emptyGuard.assertAllowed(TEST_NUMBER);
} catch (error) {
  emptyRefused = error instanceof WhatsappSendRefusedError;
}
check("guard with empty allowlist refuses every send", emptyRefused);
const guard = new WhatsappSendGuard({ mode: "test", testNumbers: ["+62 812-0000-0001"] });
check("guard canonicalizes chat id form", guard.assertAllowed(`${TEST_NUMBER}@c.us`) === TEST_NUMBER);

// Runtime A: no cipher, plain mode 0600 key file.
const rootA = await mkdtemp(join(tmpdir(), "crm-whatsapp-a-"));
const received: WhatsappMessage[] = [];
const runtimeA = new CrmStudioRuntime({
  rootDir: rootA,
  accountEmail: () => "owner@example.com",
  ownerEmailHashes: ["dce48b669367a23853e58731db6525a7efadeb1e245f4967bfea3b5125aa1582"],
  spawnChild: createNodeChildSpawner(hostPath),
  studioText,
  whatsappEntryPath: fakeEntryPath,
  whatsappLauncherPath: launcherPath,
  whatsappExecPath: "node",
  whatsappTestNumbers: [TEST_NUMBER],
  onWhatsappMessage: (message) => received.push(message),
});
const active = await runtimeA.activate();
check(
  "six services activate in graph order",
  active.state === "active" &&
    JSON.stringify(active.services?.map((service) => service.id)) ===
      JSON.stringify(["crm-database", "crm-worker", "crm-gateway", "crm-whatsapp", "crm-studio-ui", "crm-mcp"]) &&
    active.services?.every((service) => service.state === "active") === true,
  JSON.stringify(active.services),
);
const keyPath = join(rootA, "runtime", "whatsapp-api-key");
const apiKey = (await readFile(keyPath, "utf8")).trim();
check("api key stored mode 0600 without cipher", apiKey.length >= 32 && ((await stat(keyPath)).mode & 0o777) === 0o600);
check("status payload carries no api key", !JSON.stringify(active).includes(apiKey));
check("whatsapp session data dir exists", existsSync(join(rootA, "whatsapp", "files")));

const client = runtimeA.whatsapp();
check("main process client available", client !== null);
if (!client) throw new Error("whatsapp client missing after activation");
check("gateway health real", await client.health());
const before = await client.sessionStatus();
check("activation created no session", before.status === "NOT_CREATED", JSON.stringify(before));
const started = await client.startSession();
check("explicit start reaches scan state", started.status === "SCAN_QR_CODE", JSON.stringify(started));
check("qr payload returned", (await client.qr()) === "FAKE-QR-PAYLOAD");

const sent = await client.sendText(TEST_NUMBER, "pesan uji");
check("send to configured test number passes", sent.id === "out-1", JSON.stringify(sent));
let refused = false;
try {
  await client.sendText("6281299999999", "tidak boleh");
} catch (error) {
  refused = error instanceof WhatsappSendRefusedError;
}
check("send outside allowlist refused", refused);
const port = runtimeA.servicePort("crm-whatsapp");
const sentBody = await (await fetch(`http://127.0.0.1:${port}/__test/sent`)).json();
const sentList = Array.isArray(sentBody) ? sentBody : [];
check("refused send never dispatched", sentList.length === 1, `sent=${sentList.length}`);

const groups = await client.groups();
check(
  "group scrape shape",
  groups.length === 2 && groups[0]?.name === "Grup Uji Satu" && groups[1]?.participantsCount === 1,
);
const participants = await client.participants(groups[0]?.id ?? "");
check(
  "participant scrape shape",
  participants.length === 3 && participants[0]?.admin === true && participants[1]?.phone === "6281200000002",
);

const incomingBody = await (
  await fetch(`http://127.0.0.1:${port}/__test/incoming`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ from: `${TEST_NUMBER}@c.us`, body: "balasan-uji-rahasia" }),
  })
).json();
const incoming = {
  webhookStatus:
    typeof incomingBody === "object" && incomingBody !== null && "webhookStatus" in incomingBody
      ? Number(incomingBody.webhookStatus)
      : 0,
};
await new Promise((resolve) => setTimeout(resolve, 300));
check(
  "webhook receive normalized",
  incoming.webhookStatus === 200 && received.length === 1 && received[0]?.body === "balasan-uji-rahasia",
  JSON.stringify({ webhookStatus: incoming.webhookStatus, received: received.length }),
);
const polled = await client.pollMessages(TEST_NUMBER);
check("polling fallback sees both directions", polled.some((m) => m.fromMe) && polled.some((m) => !m.fromMe));

await runtimeA.flushLogs();
const logText = await readFile(join(rootA, "logs", "crm-whatsapp.log"), "utf8");
check("sidecar bound loopback only", logText.includes('"address":"127.0.0.1"'));
check("api key redacted from service log", !logText.includes(apiKey) && logText.includes("[redacted]"));
check("message body kept out of service log", !logText.includes("balasan-uji-rahasia"));

const stopped = await runtimeA.stop();
check(
  "stop returns inactive with services down",
  stopped.state === "inactive" && stopped.services?.every((service) => service.state === "inactive") === true,
);
let portClosed = false;
try {
  await fetch(`http://127.0.0.1:${port}/ping`, { signal: AbortSignal.timeout(1_500) });
} catch {
  portClosed = true;
}
check("sidecar port closed after stop, no orphan listener", portClosed);

// Runtime B: cipher seals the key, plain file removed, key stable on restart.
const rootB = await mkdtemp(join(tmpdir(), "crm-whatsapp-b-"));
const cipher = {
  canPersist: () => true,
  encrypt: (value: string) =>
    Buffer.from([...value].map((char) => String.fromCharCode(char.charCodeAt(0) ^ 0x5a)).join("")),
  decrypt: (value: Buffer) =>
    [...value.toString("utf8")].map((char) => String.fromCharCode(char.charCodeAt(0) ^ 0x5a)).join(""),
};
const makeRuntimeB = () =>
  new CrmStudioRuntime({
    rootDir: rootB,
    accountEmail: () => "owner@example.com",
    ownerEmailHashes: ["dce48b669367a23853e58731db6525a7efadeb1e245f4967bfea3b5125aa1582"],
    spawnChild: createNodeChildSpawner(hostPath),
    studioText,
    licenceCipher: cipher,
    whatsappEntryPath: fakeEntryPath,
    whatsappLauncherPath: launcherPath,
    whatsappExecPath: "node",
    whatsappTestNumbers: [TEST_NUMBER],
  });
const runtimeB = makeRuntimeB();
check("sealed key runtime activates", (await runtimeB.activate()).state === "active");
check(
  "api key sealed, no plain file",
  existsSync(join(rootB, "whatsapp-api-key.enc")) && !existsSync(join(rootB, "runtime", "whatsapp-api-key")),
);
const sealedText = await readFile(join(rootB, "whatsapp-api-key.enc"), "utf8");
await runtimeB.stop();
const runtimeB2 = makeRuntimeB();
check("sealed key runtime reactivates", (await runtimeB2.activate()).state === "active");
check("sealed key stable across restart", (await readFile(join(rootB, "whatsapp-api-key.enc"), "utf8")) === sealedText);
await runtimeB2.stop();

// Runtime C: bundle absent fails honestly, nothing reports active.
const rootC = await mkdtemp(join(tmpdir(), "crm-whatsapp-c-"));
const runtimeC = new CrmStudioRuntime({
  rootDir: rootC,
  accountEmail: () => "owner@example.com",
  ownerEmailHashes: ["dce48b669367a23853e58731db6525a7efadeb1e245f4967bfea3b5125aa1582"],
  spawnChild: createNodeChildSpawner(hostPath),
  studioText,
  whatsappEntryPath: null,
  whatsappLauncherPath: launcherPath,
  whatsappExecPath: "node",
});
const failed = await runtimeC.activate();
check(
  "missing bundle fails honestly",
  failed.state === "failed" &&
    failed.services?.find((service) => service.id === "crm-whatsapp")?.state === "failed" &&
    failed.services?.every((service) => service.state !== "active") === true,
  JSON.stringify(failed.services),
);
await runtimeC.stop();

await rm(rootA, { recursive: true, force: true });
await rm(rootB, { recursive: true, force: true });
await rm(rootC, { recursive: true, force: true });

const passed = results.filter((result) => result.pass).length;
process.stdout.write(`crm-whatsapp contract: ${passed}/${results.length}\n`);
if (passed !== results.length) process.exit(1);
