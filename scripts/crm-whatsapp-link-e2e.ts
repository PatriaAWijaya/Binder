/**
 * Contract proof for the WhatsApp link flow, on synthetic data only.
 *
 * A fake WAHA gateway runs through the real runtime, supervisor, and
 * loopback launcher. Covers: activation creates no session, explicit start
 * waits for a scan with a QR, QR rotation, connected, a phone side failure
 * reaching the event watcher, fresh relink after failure, disconnect back
 * to unlinked, disconnected then reconnect with pairing kept, payloads with
 * no secret, and honest failure while CRM Studio is inactive. No real
 * number, no pairing, no message leaves this machine.
 *
 * Usage: bun scripts/crm-whatsapp-link-e2e.ts
 */
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { CrmWhatsappLinkStatus } from "../packages/contracts/src/ipc-app-auth";
import { CrmStudioRuntime, createNodeChildSpawner } from "../src/main/crm-studio-runtime";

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
const buildDir = await mkdtemp(join(tmpdir(), "crm-whatsapp-link-build-"));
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

const root = await mkdtemp(join(tmpdir(), "crm-whatsapp-link-"));
const payloads: CrmWhatsappLinkStatus[] = [];
const events: CrmWhatsappLinkStatus[] = [];
const runtime = new CrmStudioRuntime({
  rootDir: root,
  accountEmail: () => "owner@example.com",
  ownerEmailHashes: ["dce48b669367a23853e58731db6525a7efadeb1e245f4967bfea3b5125aa1582"],
  spawnChild: createNodeChildSpawner(hostPath),
  studioText,
  whatsappEntryPath: join(buildDir, "fake.cjs"),
  whatsappLauncherPath: join(buildDir, "launcher.cjs"),
  whatsappExecPath: "node",
  whatsappWatchIntervalMs: 200,
});
runtime.onWhatsappLinkStatus((status) => events.push(status));

function record(status: CrmWhatsappLinkStatus): CrmWhatsappLinkStatus {
  payloads.push(status);
  return status;
}

const inactive = record(await runtime.whatsappLinkStatus());
check(
  "inactive CRM reports gateway-inactive",
  inactive.state === "failed" && inactive.reason === "gateway-inactive" && inactive.qr === null,
  JSON.stringify(inactive),
);
const inactiveStart = record(await runtime.startWhatsappLink());
check(
  "start while inactive creates nothing",
  inactiveStart.state === "failed" && inactiveStart.reason === "gateway-inactive",
);

const active = await runtime.activate();
check("CRM activates with the gateway service", active.state === "active", JSON.stringify(active.services));
const port = runtime.servicePort("crm-whatsapp");
if (!port) throw new Error("whatsapp port missing after activation");

async function setSession(body: { status?: string; paired?: boolean; rotateQr?: boolean }): Promise<void> {
  const response = await fetch(`http://127.0.0.1:${port}/__test/session`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`fake session control failed with status ${response.status}`);
}

const unlinked = record(await runtime.whatsappLinkStatus());
check(
  "activation created no session",
  unlinked.state === "unlinked" && unlinked.reason === null && unlinked.qr === null,
  JSON.stringify(unlinked),
);

const waiting = record(await runtime.startWhatsappLink());
check(
  "explicit start waits for a scan with a QR",
  waiting.state === "waiting-scan" && waiting.qr === "FAKE-QR-PAYLOAD",
  JSON.stringify(waiting),
);

await setSession({ rotateQr: true });
const rotated = record(await runtime.whatsappLinkQr());
check(
  "rotated QR is returned fresh",
  rotated.state === "waiting-scan" && rotated.qr === "FAKE-QR-PAYLOAD-2",
  JSON.stringify(rotated),
);
check(
  "QR rotation alone emits no event",
  events.every((event) => event.qr === null),
);

await setSession({ status: "WORKING", paired: true });
const connected = record(await runtime.whatsappLinkStatus());
check("scan result reads connected without QR", connected.state === "connected" && connected.qr === null);
check(
  "connected change reached the event",
  events.some((event) => event.state === "connected" && event.qr === null),
);

// The phone removes the linked device. Nobody polls now. The main process
// watcher must notice and emit the failed state with its reason.
await setSession({ status: "FAILED", paired: false });
const deadline = Date.now() + 10_000;
while (
  Date.now() < deadline &&
  !events.some((event) => event.state === "failed" && event.reason === "session-failed")
) {
  await new Promise((resolve) => setTimeout(resolve, 100));
}
check(
  "watcher reports session failure with reason",
  events.some((event) => event.state === "failed" && event.reason === "session-failed"),
  JSON.stringify(events),
);

const relinked = record(await runtime.startWhatsappLink());
check(
  "recovery after failure waits with a fresh QR",
  relinked.state === "waiting-scan" && typeof relinked.qr === "string" && relinked.qr.length > 0,
  JSON.stringify(relinked),
);

await setSession({ status: "WORKING", paired: true });
record(await runtime.whatsappLinkStatus());
const afterUnlink = record(await runtime.disconnectWhatsappLink());
check("disconnect returns unlinked", afterUnlink.state === "unlinked" && afterUnlink.qr === null);
const stillUnlinked = record(await runtime.whatsappLinkStatus());
check("session is gone after disconnect", stillUnlinked.state === "unlinked");

record(await runtime.startWhatsappLink());
await setSession({ status: "WORKING", paired: true });
record(await runtime.whatsappLinkStatus());
await setSession({ status: "STOPPED" });
const disconnected = record(await runtime.whatsappLinkStatus());
check(
  "stopped paired session reads disconnected",
  disconnected.state === "disconnected" && disconnected.reason === null,
);
const reconnected = record(await runtime.startWhatsappLink());
check(
  "reconnect keeps pairing and needs no QR",
  reconnected.state === "connected" && reconnected.qr === null,
  JSON.stringify(reconnected),
);
record(await runtime.disconnectWhatsappLink());

const serialized = JSON.stringify({ payloads, events });
const apiKey = (await readFile(join(root, "runtime", "whatsapp-api-key"), "utf8")).trim();
check("payloads carry no api key", apiKey.length >= 32 && !serialized.includes(apiKey));
check("payloads carry no data path", !serialized.includes(root));
const secretCheck = await (
  await fetch(`http://127.0.0.1:${port}/__test/contains-secret`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ text: serialized }),
  })
).json();
check(
  "payloads carry no webhook secret",
  typeof secretCheck === "object" &&
    secretCheck !== null &&
    "contains" in secretCheck &&
    secretCheck.contains === false,
);
check(
  "QR appears only while waiting for a scan",
  payloads.every((payload) => payload.qr === null || payload.state === "waiting-scan") &&
    events.every((event) => event.qr === null),
);
check(
  "reason appears only when failed",
  payloads.every((payload) => (payload.state === "failed") === (payload.reason !== null)),
);

await runtime.stop();
const stopped = record(await runtime.whatsappLinkStatus());
check(
  "stopped CRM reports gateway-inactive again",
  stopped.state === "failed" && stopped.reason === "gateway-inactive",
  JSON.stringify(stopped),
);

await rm(root, { recursive: true, force: true });
await rm(buildDir, { recursive: true, force: true });

const passed = results.filter((result) => result.pass).length;
process.stdout.write(`crm-whatsapp link: ${passed}/${results.length}\n`);
if (passed !== results.length) process.exit(1);
