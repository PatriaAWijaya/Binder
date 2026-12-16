// Loop 3x proof: the full gate journey, three times, fresh data each round.
// Register -> menus locked -> order -> proof -> admin verify -> activate ->
// menus open -> second daemon refused. Exits non-zero on any failure and
// writes a JSON report next to this file's working directory.
import { generateKeyPairSync } from "node:crypto";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createDaemon } from "../src/daemon.mjs";

const rounds = [];
for (let round = 1; round <= 3; round += 1) {
  const dataDir = await mkdtemp(join(tmpdir(), `crm-loop3-${round}-`));
  const { publicKey, privateKey } = generateKeyPairSync("ed25519");
  const publicHex = publicKey.export({ format: "der", type: "spki" }).subarray(-32).toString("hex");
  const keyFile = join(dataDir, "authority.pem");
  await writeFile(keyFile, privateKey.export({ format: "pem", type: "pkcs8" }), { mode: 0o600 });
  await writeFile(
    join(dataDir, "payment-config.json"),
    JSON.stringify({ bank: "Bank BNI", accountName: "Loop", accountNumber: "0000000000" }),
    { mode: 0o600 },
  );
  const sent = [];
  let starts = 0;
  const daemon = await createDaemon({
    dataDir,
    mailer: async (mail) => sent.push(mail),
    authorityKeyFile: keyFile,
    publicKeyHex: publicHex,
    deviceId: `loop-device-${round}`,
    startRuntime: async () => {
      starts += 1;
      return {};
    },
    stopRuntime: async () => {},
  });
  const api = async (path, { method = "GET", token, admin, body } = {}) => {
    const res = await fetch(`${daemon.url}${path}`, {
      method,
      headers: {
        "content-type": "application/json",
        ...(token ? { authorization: `Bearer ${token}` } : {}),
        ...(admin ? { "x-admin-token": admin } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    return { status: res.status, body: await res.json() };
  };
  const checks = [];
  const check = (name, ok) => checks.push({ name, ok: Boolean(ok) });
  try {
    const email = `loop${round}@example.com`;
    await api("/v1/auth/register", { method: "POST", body: { email } });
    const code = sent.at(-1).text.match(/(\d{6})/)[1];
    const verified = await api("/v1/auth/verify", { method: "POST", body: { email, code } });
    const token = verified.body.token;
    check("register+verify", Boolean(token));
    check("dashboard locked", (await api("/v1/dashboard", { token })).status === 403);
    check("runtime not started", starts === 0);
    const order = (await api("/v1/orders", { method: "POST", token, body: { tier: "business" } })).body.order;
    check("unique nominal", order.totalIdr > 1_000_000 && order.totalIdr <= 1_000_999);
    await api(`/v1/orders/${order.id}/proof`, {
      method: "POST",
      token,
      body: { fileName: "bukti.png", sha256: String(round).repeat(64), sizeBytes: 10 },
    });
    const admin = (await readFile(join(dataDir, "admin-token"), "utf8")).trim();
    const verifiedOrder = await api(`/v1/admin/orders/${order.id}/verify`, { method: "POST", admin, body: {} });
    check(
      "admin verify + invoice",
      verifiedOrder.body.order.state === "verified" && Boolean(verifiedOrder.body.order.invoice),
    );
    const activated = await api("/v1/entitlement/activate", { method: "POST", token, body: { orderId: order.id } });
    check("activate", activated.body.entitlement?.state === "active");
    check("runtime started once", starts === 1);
    for (const menu of ["dashboard", "database", "campaign", "chat", "setting"]) {
      check(`menu ${menu} open`, (await api(`/v1/${menu}`, { token })).status === 200);
    }
    const second = await createDaemon({ dataDir });
    check("second daemon refused", second.alreadyRunning === true);
  } finally {
    await daemon.close();
  }
  const passed = checks.filter((c) => c.ok).length;
  rounds.push({ round, passed, total: checks.length, checks });
  console.log(`round ${round}: ${passed}/${checks.length}`);
}
const report = { at: new Date().toISOString(), rounds };
await writeFile("loop3-report.json", JSON.stringify(report, null, 2));
const allOk = rounds.every((r) => r.passed === r.total);
console.log(allOk ? "LOOP3 PASS" : "LOOP3 FAIL");
process.exit(allOk ? 0 : 1);
