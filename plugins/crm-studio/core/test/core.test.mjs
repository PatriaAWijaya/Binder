import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { createDaemon } from "../src/daemon.mjs";
import { evaluateEntitlement, GRACE_MS, refundEligible, TERM_MS, uniqueNominal } from "../src/entitlement.mjs";

async function fixture() {
  const dataDir = await mkdtemp(join(tmpdir(), "crm-core-"));
  const { publicKey, privateKey } = generateKeyPairSync("ed25519");
  const publicHex = publicKey.export({ format: "der", type: "spki" }).subarray(-32).toString("hex");
  const keyFile = join(dataDir, "authority.pem");
  await writeFile(keyFile, privateKey.export({ format: "pem", type: "pkcs8" }), { mode: 0o600 });
  await writeFile(
    join(dataDir, "payment-config.json"),
    JSON.stringify({ bank: "Bank BNI", accountName: "Test", accountNumber: "0000000000" }),
    { mode: 0o600 },
  );
  let clock = 1_800_000_000_000;
  const sent = [];
  let runtimeStarts = 0;
  let runtimeStops = 0;
  const daemon = await createDaemon({
    dataDir,
    now: () => clock,
    mailer: async (mail) => sent.push(mail),
    authorityKeyFile: keyFile,
    publicKeyHex: publicHex,
    deviceId: "device-1",
    authFetch: async (url, init) => {
      const body = JSON.parse(init.body);
      if (url.endsWith("/v1/auth/email/start")) {
        return { ok: true, json: async () => ({ challengeId: "chal-1", expiresAt: clock + 600_000 }) };
      }
      if (url.endsWith("/v1/auth/email/verify")) {
        if (body.code !== "123456") return { ok: false, json: async () => ({ error: "bad_code" }) };
        return {
          ok: true,
          json: async () => ({ user: { email: "wijaya.patria@gmail.com" } }), // claim omitted on purpose
        };
      }
      return { ok: false, json: async () => ({}) };
    },
    startRuntime: async () => {
      runtimeStarts += 1;
      return {};
    },
    stopRuntime: async () => {
      runtimeStops += 1;
    },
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
  const register = async (email) => {
    await api("/v1/auth/start", { method: "POST", body: { email } });
    const code = email === "wijaya.patria@gmail.com" ? "123456" : sent.at(-1).text.match(/(\d{6})/)[1];
    const verified = await api("/v1/auth/verify", { method: "POST", body: { email, code } });
    return verified.body.token;
  };
  const adminToken = (await readFile(join(dataDir, "admin-token"), "utf8")).trim();
  const approveProject = async (token) => {
    const created = await api("/v1/project", { method: "POST", token, body: {} });
    assert.equal(created.status, 201);
    const approved = await api("/v1/project/approve", {
      method: "POST",
      token,
      body: { projectId: created.body.activeProjectId, agree: true },
    });
    assert.equal(approved.status, 200);
    assert.equal(approved.body.locked, false);
  };
  return {
    approveProject,
    daemon,
    api,
    register,
    sent,
    adminToken,
    dataDir,
    advance: (ms) => {
      clock += ms;
    },
    runtime: () => ({ starts: runtimeStarts, stops: runtimeStops }),
  };
}

test("menus and runtime stay locked before entitlement, open after verified transfer", async () => {
  const f = await fixture();
  try {
    const token = await f.register("buyer@example.com");
    let res = await f.api("/v1/dashboard", { token });
    assert.equal(res.status, 403);
    res = await f.api("/v1/runtime/start", { method: "POST", token, body: {} });
    assert.equal(res.status, 403);
    assert.equal(f.runtime().starts, 0);

    res = await f.api("/v1/orders", { method: "POST", token, body: { tier: "basic", channel: "whatsapp" } });
    assert.equal(res.status, 201);
    const order = res.body.order;
    assert.ok(order.totalIdr > 600_000 && order.totalIdr <= 600_999);
    assert.equal(order.payment.bank, "Bank BNI");
    assert.equal(order.taxMode, "ppn_belum_divonis");

    // Activation before admin verification is refused.
    res = await f.api("/v1/entitlement/activate", { method: "POST", token, body: { orderId: order.id } });
    assert.equal(res.status, 409);

    const sha = "a".repeat(64);
    res = await f.api(`/v1/orders/${order.id}/proof`, {
      method: "POST",
      token,
      body: { fileName: "bukti.png", sha256: sha, sizeBytes: 123 },
    });
    assert.equal(res.body.order.state, "proof_submitted");

    // Non-admin cannot verify.
    res = await f.api(`/v1/admin/orders/${order.id}/verify`, { method: "POST", token, body: {} });
    assert.equal(res.status, 403);
    res = await f.api(`/v1/admin/orders/${order.id}/verify`, { method: "POST", admin: f.adminToken, body: {} });
    assert.equal(res.body.order.state, "verified");
    assert.ok(res.body.order.invoice.invoiceId.startsWith("INV-CRM-"));

    res = await f.api("/v1/entitlement/activate", { method: "POST", token, body: { orderId: order.id } });
    assert.equal(res.status, 200);
    assert.equal(res.body.entitlement.state, "active");
    assert.equal(f.runtime().starts, 1);
    res = await f.api("/v1/project", { token });
    assert.equal(res.status, 200);
    assert.equal(res.body.locked, true);
    res = await f.api("/v1/database", { token });
    assert.equal(res.status, 200);
    res = await f.api("/v1/chat", { token });
    assert.equal(res.status, 200);
    res = await f.api("/v1/campaign", { token });
    assert.equal(res.status, 409);
    assert.equal(res.body.error, "project_locked");
    assert.match(res.body.message, /Kirim massal Campaign terkunci/);
    await f.approveProject(token);
    for (const menu of ["project", "dashboard", "database", "campaign", "chat", "setting"]) {
      res = await f.api(`/v1/${menu}`, { token });
      assert.equal(res.status, 200, menu);
    }
    // Manager suspend: non-admin refused, admin suspends, sessions die,
    // menus lock, owner account itself cannot be suspended.
    res = await f.api("/v1/admin/accounts/suspend", {
      method: "POST",
      token,
      body: { email: "buyer@example.com", suspended: true },
    });
    assert.equal(res.status, 403);
    res = await f.api("/v1/admin/accounts/suspend", {
      method: "POST",
      admin: f.adminToken,
      body: { email: "wijaya.patria@gmail.com", suspended: true },
    });
    assert.equal(res.status, 400);
    res = await f.api("/v1/admin/accounts/suspend", {
      method: "POST",
      admin: f.adminToken,
      body: { email: "buyer@example.com", suspended: true },
    });
    assert.equal(res.body.entitlement.state, "suspended");
    res = await f.api("/v1/dashboard", { token });
    assert.equal(res.status, 401);
    res = await f.api("/v1/admin/accounts/suspend", {
      method: "POST",
      admin: f.adminToken,
      body: { email: "buyer@example.com", suspended: false },
    });
    assert.equal(res.body.suspended, false);
    const token2 = await f.register("buyer@example.com");
    res = await f.api("/v1/dashboard", { token: token2 });
    assert.equal(res.status, 200);
    // Refund after successful activation is refused.
    res = await f.api(`/v1/orders/${order.id}/refund-request`, { method: "POST", token: token2, body: {} });
    assert.equal(res.status, 409);
  } finally {
    await f.daemon.close();
  }
});

test("owner email verified gets full access without payment", async () => {
  const f = await fixture();
  try {
    const token = await f.register("wijaya.patria@gmail.com");
    const res = await f.api("/v1/entitlement", { token });
    assert.equal(res.body.entitlement.state, "owner");
    assert.equal(res.body.runtime, "running");
    assert.equal(f.runtime().starts, 1);
  } finally {
    await f.daemon.close();
  }
});

test("order expires after 24h, proof stops the clock, refund before activation works", async () => {
  const f = await fixture();
  try {
    const token = await f.register("late@example.com");
    let res = await f.api("/v1/orders", { method: "POST", token, body: { tier: "business" } });
    const order = res.body.order;
    f.advance(25 * 60 * 60 * 1000);
    res = await f.api(`/v1/orders/${order.id}`, { token });
    assert.equal(res.body.order.state, "expired");

    res = await f.api("/v1/orders", { method: "POST", token, body: { tier: "premium" } });
    const order2 = res.body.order;
    await f.api(`/v1/orders/${order2.id}/proof`, {
      method: "POST",
      token,
      body: { fileName: "b.png", sha256: "b".repeat(64), sizeBytes: 1 },
    });
    f.advance(48 * 60 * 60 * 1000); // review time must not expire the order
    res = await f.api(`/v1/admin/orders/${order2.id}/verify`, { method: "POST", admin: f.adminToken, body: {} });
    assert.equal(res.body.order.state, "verified");
    res = await f.api(`/v1/orders/${order2.id}/refund-request`, { method: "POST", token, body: {} });
    assert.equal(res.body.order.state, "refund_pending");
    // Refund pending blocks activation.
    res = await f.api("/v1/entitlement/activate", { method: "POST", token, body: { orderId: order2.id } });
    assert.equal(res.status, 409);
    res = await f.api(`/v1/admin/orders/${order2.id}/refund`, { method: "POST", admin: f.adminToken, body: {} });
    assert.equal(res.body.order.state, "refunded");
  } finally {
    await f.daemon.close();
  }
});

test("second daemon on same folder is refused (single owner lock)", async () => {
  const f = await fixture();
  try {
    const second = await createDaemon({ dataDir: f.dataDir });
    assert.equal(second.alreadyRunning, true);
  } finally {
    await f.daemon.close();
  }
  const third = await createDaemon({ dataDir: f.dataDir });
  assert.equal(third.alreadyRunning, false);
  await third.close();
});

test("entitlement evaluation: grace, expiry read-export, device mismatch", () => {
  const now = 1_800_000_000_000;
  const claims = {
    kind: "paid",
    email: "a@b.co",
    tier: "basic",
    deviceId: "d1",
    validUntil: now,
    leaseUntil: now + TERM_MS,
  };
  const base = { claims, verifiedEmail: "a@b.co", deviceId: "d1", lastSyncAt: now };
  assert.equal(evaluateEntitlement({ ...base, now: now - 1000 }).state, "active");
  assert.equal(evaluateEntitlement({ ...base, now: now + 1000 }).state, "grace");
  const expired = evaluateEntitlement({ ...base, now: now + GRACE_MS + 1000 });
  assert.equal(expired.state, "expired");
  assert.equal(expired.database, "read_export");
  assert.equal(expired.runtime, false);
  assert.equal(expired.menus.database, true);
  assert.equal(expired.menus.campaign, false);
  assert.equal(evaluateEntitlement({ ...base, deviceId: "other", now }).state, "restricted");
  assert.equal(evaluateEntitlement({ claims: null, verifiedEmail: "a@b.co", now }).state, "none");
});

test("unique nominal and refund eligibility units", () => {
  const taken = new Set([600_001]);
  const nominal = uniqueNominal("basic", taken, () => 2);
  assert.equal(nominal.totalIdr, 600_002);
  assert.equal(refundEligible({ id: "1", state: "verified" }, []).eligible, true);
  assert.equal(refundEligible({ id: "1", state: "verified" }, [{ orderId: "1", result: "success" }]).eligible, false);
  assert.equal(refundEligible({ id: "1", state: "verified" }, [{ orderId: "1", result: "failed" }]).eligible, true);
});

test("owner activates from BINDER assertion without registration or payment", async () => {
  const f = await fixture();
  try {
    // No admin token: refused. Non-owner email: refused. Stale proof: refused.
    let res = await f.api("/v1/admin/owner-activate", {
      method: "POST",
      body: { email: "wijaya.patria@gmail.com", verifiedAt: 1_800_000_000_000 },
    });
    assert.equal(res.status, 403);
    res = await f.api("/v1/admin/owner-activate", {
      method: "POST",
      admin: f.adminToken,
      body: { email: "buyer@example.com", verifiedAt: 1_800_000_000_000 },
    });
    assert.equal(res.status, 403);
    res = await f.api("/v1/admin/owner-activate", {
      method: "POST",
      admin: f.adminToken,
      body: { email: "wijaya.patria@gmail.com", verifiedAt: 1_800_000_000_000 - 11 * 60 * 1000 },
    });
    assert.equal(res.status, 400);
    // Owner session before activation: refused.
    res = await f.api("/v1/admin/owner-session", { method: "POST", admin: f.adminToken, body: {} });
    assert.equal(res.status, 403);

    res = await f.api("/v1/admin/owner-activate", {
      method: "POST",
      admin: f.adminToken,
      body: { email: "wijaya.patria@gmail.com", verifiedAt: 1_800_000_000_000 },
    });
    assert.equal(res.status, 200);
    assert.equal(res.body.entitlement.state, "owner");
    assert.equal(res.body.runtime, "running");
    assert.equal(f.runtime().starts, 1);

    const health = await f.api("/health");
    assert.equal(health.body.entitlement, "owner");
    assert.equal(health.body.runtime, "running");

    // Shell exchange mints a UI session; menus open with it.
    res = await f.api("/v1/admin/owner-session", { method: "POST", admin: f.adminToken, body: {} });
    assert.equal(res.status, 200);
    const token = res.body.token;
    await f.approveProject(token);
    for (const menu of ["project", "dashboard", "database", "campaign", "chat", "setting"]) {
      const menuRes = await f.api(`/v1/${menu}`, { token });
      assert.equal(menuRes.status, 200, menu);
    }
    // Six MCP plugins answer tools/list under owner entitlement.
    const mcpToken = (await readFile(join(f.dataDir, "mcp-token"), "utf8")).trim();
    let totalTools = 0;
    for (const id of ["crm-scrape", "crm-segment", "crm-followup", "crm-channels", "crm-memory", "crm-dashboard"]) {
      const mcpRes = await fetch(`${f.daemon.url}/mcp/${id}`, {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${mcpToken}` },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list", params: {} }),
      });
      assert.equal(mcpRes.status, 200, id);
      const mcpBody = await mcpRes.json();
      totalTools += mcpBody.result.tools.length;
    }
    assert.equal(totalTools, 52);
    // No order was created for the owner.
    const orders = await f.api("/v1/orders", { token });
    assert.equal(orders.body.orders.length, 0);
  } finally {
    await f.daemon.close();
  }
});

test("one sign-in door: prerecorded owner full, existing and new users same form", async () => {
  const f = await fixture();
  try {
    // Non-owner through the same start/verify door, no payment yet: locked.
    let res = await f.api("/v1/auth/start", { method: "POST", body: { email: "buyer@example.com" } });
    assert.equal(res.status, 200);
    assert.equal(res.body.challengeId, undefined);
    const buyerCode = f.sent.at(-1).text.match(/(\d{6})/)[1];
    res = await f.api("/v1/auth/verify", { method: "POST", body: { email: "buyer@example.com", code: buyerCode } });
    assert.equal(res.status, 200);
    assert.notEqual(res.body.entitlement.state, "owner");
    assert.equal((await f.api("/v1/dashboard", { token: res.body.token })).status, 403);
    // Owner through the identical door: account-service code, full menus,
    // no registration order, no payment.
    res = await f.api("/v1/auth/start", { method: "POST", body: { email: " Wijaya.Patria@Gmail.com " } });
    assert.equal(res.status, 200);
    assert.equal(res.body.challengeId, undefined);
    res = await f.api("/v1/auth/verify", {
      method: "POST",
      body: { email: "wijaya.patria@gmail.com", code: "000000" },
    });
    assert.equal(res.status, 403);
    res = await f.api("/v1/auth/verify", {
      method: "POST",
      body: { email: "wijaya.patria@gmail.com", code: "123456" },
    });
    assert.equal(res.status, 200);
    assert.equal(res.body.entitlement.state, "owner");
    assert.ok(res.body.token);
    assert.equal((await f.api("/v1/dashboard", { token: res.body.token })).status, 200);
    assert.equal((await f.api("/v1/orders", { token: res.body.token })).body.orders.length, 0);
    // Old separate owner route is gone.
    res = await f.api("/v1/auth/owner-login/start", { method: "POST", body: { email: "wijaya.patria@gmail.com" } });
    assert.equal(res.status, 404);
  } finally {
    await f.daemon.close();
  }
});

test("tampered owner lease does not grant owner after restart", async () => {
  const f = await fixture();
  const dataDir = f.dataDir;
  await f.api("/v1/admin/owner-activate", {
    method: "POST",
    admin: f.adminToken,
    body: { email: "wijaya.patria@gmail.com", verifiedAt: 1_800_000_000_000 },
  });
  await f.daemon.close();
  const statePath = join(dataDir, "core-state.json");
  const state = JSON.parse(await readFile(statePath, "utf8"));
  state.ownerLease.claims.expiresAt += 365 * 24 * 60 * 60 * 1000; // forged extension
  state.accounts = {}; // and no verified account to fall back on
  await writeFile(statePath, JSON.stringify(state));
  const daemon = await createDaemon({ dataDir, now: () => 1_800_000_000_000 });
  try {
    const health = await (await fetch(`${daemon.url}/health`)).json();
    assert.notEqual(health.entitlement, "owner");
    assert.equal(health.runtime, "stopped");
  } finally {
    await daemon.close();
  }
});
