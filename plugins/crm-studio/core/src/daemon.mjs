// CRM Studio core daemon: one runtime for the standalone shell and the
// BINDER plugin. Loopback only. The entitlement gate runs here, not in the
// UI: gated routes return 403 and the runtime services (WAHA, worker, MCP,
// campaign runner, chat) are started only through the injected supervisor
// after entitlement allows it. Before entitlement, nothing starts.
//
// Roles: "client" (default, public key only) and "authority" (Patria's
// admin instance, holds the Ed25519 private key file outside the repo and
// signs entitlement tokens after bank-transfer verification). A client
// daemon can also run the admin routes when the authority key file is
// present locally; without it, verification stops at "verified" and token
// issuance is reported pending instead of being faked.

import { createHmac, createPrivateKey, randomBytes, randomUUID, sign } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { join } from "node:path";
import {
  canonicalTokenPayload,
  canTransitionOrder,
  deviceMoveAllowed,
  evaluateEntitlement,
  hashSecret,
  invoiceFor,
  isEmailShaped,
  isOwnerEmail,
  LEASE_MS,
  MENUS,
  normalizeEmail,
  ORDER_TTL_MS,
  orderExpired,
  refundEligible,
  safeEqualHex,
  TAX_MODE,
  TERM_MS,
  TIERS,
  uniqueNominal,
  verifyEntitlementToken,
} from "./entitlement.mjs";
import { acquireDaemonLock, clearDaemonInfo, ensureDir, JsonStore, writeDaemonInfo } from "./store.mjs";
import { adminHtml, appHtml } from "./ui.mjs";

const CODE_TTL_MS = 10 * 60 * 1000;
const MAX_BODY_BYTES = 8 * 1024 * 1024;

function json(res, status, body) {
  const payload = JSON.stringify(body);
  res.writeHead(status, { "content-type": "application/json", "cache-control": "no-store" });
  res.end(payload);
}

async function readBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) throw new Error("body_too_large");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

async function readJson(req) {
  const raw = await readBody(req);
  if (raw.length === 0) return {};
  return JSON.parse(raw.toString("utf8"));
}

export async function createDaemon(options) {
  const {
    dataDir,
    now = () => Date.now(),
    mailer = null,
    startRuntime = null,
    stopRuntime = null,
    authorityKeyFile = process.env.CRM_AUTHORITY_KEY_FILE ?? null,
    publicKeyHex = undefined,
    deviceId = null,
  } = options;
  await ensureDir(dataDir);
  await ensureDir(join(dataDir, "proofs"));

  const lock = await acquireDaemonLock(dataDir, { startedAt: now() });
  if (!lock) return { alreadyRunning: true, dataDir };

  const store = await JsonStore.load(join(dataDir, "core-state.json"), {
    accounts: {}, // email -> { email, verifiedAt, createdAt }
    codes: {}, // email -> { hmac, expiresAt, attempts, sentAt }
    sessions: {}, // tokenHash -> { email, createdAt }
    orders: {}, // id -> order
    activations: [],
    deviceMoves: [],
    token: null, // signed entitlement token for this installation
    lastSyncAt: 0,
    audit: [],
  });

  let pepper;
  try {
    pepper = await readFile(join(dataDir, "pepper"), "utf8");
  } catch {
    pepper = randomBytes(32).toString("hex");
    await writeFile(join(dataDir, "pepper"), pepper, { mode: 0o600 });
  }
  let adminToken;
  try {
    adminToken = (await readFile(join(dataDir, "admin-token"), "utf8")).trim();
  } catch {
    adminToken = randomBytes(24).toString("base64url");
    await writeFile(join(dataDir, "admin-token"), adminToken, { mode: 0o600 });
  }

  let authorityKey = null;
  if (authorityKeyFile) {
    try {
      const pem = await readFile(authorityKeyFile, "utf8");
      authorityKey = createPrivateKey(pem);
    } catch {
      authorityKey = null;
    }
  }

  let runtimeState = "stopped"; // stopped | running
  let runtimeHandle = null;

  const audit = (event, detail = {}) =>
    store.update((data) => {
      data.audit.push({ at: now(), event, ...detail });
      if (data.audit.length > 1000) data.audit.splice(0, data.audit.length - 1000);
    });

  function entitlementFor(email) {
    const claims = store.data.token ? verifyEntitlementToken(store.data.token, publicKeyHex) : null;
    return evaluateEntitlement({
      claims,
      verifiedEmail: email,
      deviceId: deviceId ?? store.data.deviceId ?? null,
      now: now(),
      lastSyncAt: store.data.lastSyncAt,
    });
  }

  async function syncRuntime(email) {
    const entitlement = entitlementFor(email);
    if (entitlement.runtime && runtimeState === "stopped" && startRuntime) {
      runtimeHandle = await startRuntime({ dataDir, entitlement });
      runtimeState = "running";
      await audit("runtime_started", { state: entitlement.state });
    } else if (!entitlement.runtime && runtimeState === "running") {
      if (stopRuntime) await stopRuntime(runtimeHandle);
      runtimeHandle = null;
      runtimeState = "stopped";
      await audit("runtime_stopped", { state: entitlement.state, reason: entitlement.reason });
    }
    return entitlement;
  }

  function sessionEmail(req) {
    const header = req.headers.authorization ?? "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : null;
    if (!token) return null;
    return store.data.sessions[hashSecret(token)]?.email ?? null;
  }

  function isAdmin(req) {
    const presented = req.headers["x-admin-token"];
    if (typeof presented === "string" && safeEqualHex(hashSecret(presented), hashSecret(adminToken))) {
      return true;
    }
    const email = sessionEmail(req);
    return Boolean(email && isOwnerEmail(email));
  }

  async function paymentConfig() {
    // Bank details live outside the repo in the data folder, set by the
    // admin. They are returned only inside an order's payment instructions
    // to that order's owner, and never written to a log.
    try {
      return JSON.parse(await readFile(join(dataDir, "payment-config.json"), "utf8"));
    } catch {
      return null;
    }
  }

  function publicOrder(order, { withPayment = false, payment = null } = {}) {
    const view = { ...order };
    delete view.proofPath;
    if (withPayment) {
      view.payment = payment
        ? {
            bank: payment.bank ?? "Bank BNI",
            accountName: payment.accountName ?? null,
            accountNumber: payment.accountNumber ?? null,
            totalIdr: order.totalIdr,
            note: "Transfer tepat sebesar nominal unik ini agar mutasi mudah diverifikasi.",
          }
        : {
            bank: "Bank BNI",
            accountName: null,
            accountNumber: null,
            totalIdr: order.totalIdr,
            note: "Rekening pembayaran belum dikonfigurasi admin di perangkat ini.",
          };
      view.taxMode = TAX_MODE;
      view.taxNote = "PPN belum divonis: harga belum diputuskan termasuk pajak atau belum.";
    }
    return view;
  }

  async function issueToken(order) {
    if (!authorityKey) return null;
    const issuedAt = now();
    const claims = {
      kind: "paid",
      email: order.email,
      licenceId: order.id,
      tier: order.tier,
      channel: order.channel,
      deviceId: order.deviceId ?? deviceId ?? store.data.deviceId ?? null,
      validUntil: issuedAt + TERM_MS,
      leaseUntil: issuedAt + LEASE_MS,
      iat: issuedAt,
      jti: randomUUID(),
    };
    const signature = sign(null, canonicalTokenPayload(claims), authorityKey).toString("base64url");
    return { claims, signature };
  }

  const server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url, "http://127.0.0.1");
      const path = url.pathname;
      const method = req.method;
      // DNS-rebinding defense: loopback Host only.
      const host = String(req.headers.host ?? "");
      if (!/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(host)) return json(res, 403, { error: "bad_host" });

      if (method === "GET" && path === "/health") {
        return json(res, 200, { ok: true, runtime: runtimeState, taxMode: TAX_MODE });
      }
      if (method === "GET" && (path === "/" || path === "/app")) {
        res.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" });
        return res.end(appHtml());
      }
      if (method === "GET" && path === "/admin") {
        res.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" });
        return res.end(adminHtml());
      }
      if (method === "GET" && path === "/v1/catalog") {
        return json(res, 200, {
          tiers: Object.values(TIERS),
          termDays: 365,
          orderTtlHours: 24,
          taxMode: TAX_MODE,
          taxNote: "PPN belum divonis: harga belum diputuskan termasuk pajak atau belum.",
          menus: MENUS,
        });
      }

      // Registration with verified email.
      if (method === "POST" && path === "/v1/auth/register") {
        const { email: rawEmail } = await readJson(req);
        const email = normalizeEmail(rawEmail);
        if (!isEmailShaped(email)) return json(res, 400, { error: "invalid_email" });
        const existing = store.data.codes[email];
        if (existing && now() - existing.sentAt < 60_000) {
          return json(res, 429, { error: "resend_cooldown" });
        }
        const code = String(randomBytes(3).readUIntBE(0, 3) % 1_000_000).padStart(6, "0");
        const hmac = createHmac("sha256", pepper).update(`${email}|${code}`).digest("hex");
        await store.update((data) => {
          data.accounts[email] ??= { email, verifiedAt: null, createdAt: now() };
          data.codes[email] = { hmac, expiresAt: now() + CODE_TTL_MS, attempts: 0, sentAt: now() };
        });
        let delivered = false;
        if (mailer) {
          await mailer({
            to: email,
            subject: "Kode verifikasi CRM Studio",
            text: `Kode verifikasi Anda: ${code}. Berlaku 10 menit.`,
          });
          delivered = true;
        } else {
          // No mail provider configured: the code goes to a local outbox file
          // in the data folder (owner-operated installs). Reported honestly.
          await writeFile(join(dataDir, "outbox-last-code.json"), JSON.stringify({ email, code, at: now() }), {
            mode: 0o600,
          });
        }
        await audit("register_code_sent", { delivered });
        return json(res, 200, { ok: true, delivered, note: delivered ? null : "mailer_belum_dikonfigurasi" });
      }
      if (method === "POST" && path === "/v1/auth/verify") {
        const { email: rawEmail, code } = await readJson(req);
        const email = normalizeEmail(rawEmail);
        const entry = store.data.codes[email];
        if (!entry || now() > entry.expiresAt) return json(res, 400, { error: "code_expired" });
        if (entry.attempts >= 5) return json(res, 429, { error: "too_many_attempts" });
        const presented = createHmac("sha256", pepper)
          .update(`${email}|${String(code)}`)
          .digest("hex");
        if (!safeEqualHex(presented, entry.hmac)) {
          await store.update((data) => {
            data.codes[email].attempts += 1;
          });
          return json(res, 400, { error: "code_mismatch" });
        }
        const token = randomBytes(32).toString("base64url");
        await store.update((data) => {
          data.accounts[email].verifiedAt = now();
          delete data.codes[email];
          data.sessions[hashSecret(token)] = { email, createdAt: now() };
          data.deviceId ??= deviceId ?? randomUUID();
        });
        await audit("email_verified", { owner: isOwnerEmail(email) });
        const entitlement = await syncRuntime(email);
        return json(res, 200, { ok: true, token, email, entitlement, runtime: runtimeState });
      }

      const email = sessionEmail(req);
      const admin = isAdmin(req);

      if (method === "GET" && path === "/v1/entitlement") {
        if (!email) return json(res, 401, { error: "not_signed_in" });
        const entitlement = await syncRuntime(email);
        return json(res, 200, { email, entitlement, runtime: runtimeState, taxMode: TAX_MODE });
      }

      // Orders.
      if (method === "POST" && path === "/v1/orders") {
        if (!email) return json(res, 401, { error: "not_signed_in" });
        if (!store.data.accounts[email]?.verifiedAt) return json(res, 403, { error: "email_not_verified" });
        const body = await readJson(req);
        const tier = TIERS[body.tier];
        if (!tier) return json(res, 400, { error: "unknown_tier" });
        const channel = String(body.channel ?? "whatsapp");
        const idempotencyKey = body.idempotencyKey ? String(body.idempotencyKey) : null;
        const existing = idempotencyKey
          ? Object.values(store.data.orders).find((o) => o.idempotencyKey === idempotencyKey && o.email === email)
          : null;
        if (existing)
          return json(res, 200, {
            order: publicOrder(existing, { withPayment: true, payment: await paymentConfig() }),
          });
        const taken = new Set(
          Object.values(store.data.orders)
            .filter((o) => ["pending_payment", "proof_submitted"].includes(o.state))
            .map((o) => o.totalIdr),
        );
        const nominal = uniqueNominal(tier.id, taken);
        const order = {
          id: randomUUID(),
          email,
          tier: tier.id,
          channel,
          ...nominal,
          state: "pending_payment",
          createdAt: now(),
          expiresAt: now() + ORDER_TTL_MS,
          idempotencyKey,
          deviceId: deviceId ?? store.data.deviceId ?? null,
          proof: null,
          invoice: null,
          reopened: 0,
        };
        await store.update((data) => {
          data.orders[order.id] = order;
        });
        await audit("order_created", { tier: tier.id, channel });
        return json(res, 201, { order: publicOrder(order, { withPayment: true, payment: await paymentConfig() }) });
      }
      if (method === "GET" && path === "/v1/orders") {
        if (!email) return json(res, 401, { error: "not_signed_in" });
        const mine = Object.values(store.data.orders).filter((o) => o.email === email);
        return json(res, 200, { orders: mine.map((o) => publicOrder(o)) });
      }
      const orderMatch = path.match(/^\/v1\/orders\/([0-9a-f-]+)(\/proof|\/cancel|\/refund-request|\/invoice)?$/);
      if (orderMatch) {
        const order = store.data.orders[orderMatch[1]];
        if (!order) return json(res, 404, { error: "order_not_found" });
        if (!admin && order.email !== email) return json(res, 403, { error: "not_your_order" });
        const action = orderMatch[2] ?? "";
        if (method === "GET" && action === "") {
          if (orderExpired(order, now())) {
            await store.update((data) => {
              data.orders[order.id].state = "expired";
            });
            order.state = "expired";
          }
          return json(res, 200, { order: publicOrder(order, { withPayment: true, payment: await paymentConfig() }) });
        }
        if (method === "POST" && action === "/proof") {
          if (orderExpired(order, now())) {
            await store.update((data) => {
              data.orders[order.id].state = "expired";
            });
            return json(res, 410, { error: "order_expired" });
          }
          if (!canTransitionOrder(order.state, "proof_submitted")) {
            return json(res, 409, { error: `cannot_submit_proof_from_${order.state}` });
          }
          const body = await readJson(req);
          const proof = {
            fileName: String(body.fileName ?? "bukti-transfer"),
            sha256: String(body.sha256 ?? ""),
            sizeBytes: Number(body.sizeBytes ?? 0),
            transferredAt: body.transferredAt ?? null,
            senderName: body.senderName ?? null,
            submittedAt: now(),
          };
          if (!/^[0-9a-f]{64}$/.test(proof.sha256)) return json(res, 400, { error: "proof_sha256_required" });
          const duplicate = Object.values(store.data.orders).some(
            (o) => o.id !== order.id && o.proof?.sha256 === proof.sha256,
          );
          await store.update((data) => {
            data.orders[order.id].state = "proof_submitted";
            data.orders[order.id].proof = { ...proof, duplicateHashFlag: duplicate };
          });
          await audit("proof_submitted", { duplicateHashFlag: duplicate });
          return json(res, 200, { order: publicOrder(store.data.orders[order.id]) });
        }
        if (method === "POST" && action === "/cancel") {
          if (!canTransitionOrder(order.state, "cancelled")) return json(res, 409, { error: "cannot_cancel" });
          await store.update((data) => {
            data.orders[order.id].state = "cancelled";
          });
          return json(res, 200, { order: publicOrder(store.data.orders[order.id]) });
        }
        if (method === "POST" && action === "/refund-request") {
          const verdict = refundEligible(order, store.data.activations);
          if (!verdict.eligible) return json(res, 409, { error: verdict.reason });
          await store.update((data) => {
            data.orders[order.id].state = "refund_pending";
          });
          await audit("refund_requested", {});
          return json(res, 200, { order: publicOrder(store.data.orders[order.id]) });
        }
        if (method === "GET" && action === "/invoice") {
          if (!order.invoice) return json(res, 404, { error: "invoice_not_issued" });
          return json(res, 200, { invoice: order.invoice });
        }
      }

      // Activation: verified order -> signed token -> runtime may start.
      if (method === "POST" && path === "/v1/entitlement/activate") {
        if (!email) return json(res, 401, { error: "not_signed_in" });
        const { orderId } = await readJson(req);
        const order = store.data.orders[orderId];
        if (!order || order.email !== email) return json(res, 404, { error: "order_not_found" });
        if (order.state === "refund_pending") return json(res, 409, { error: "refund_pending_blocks_activation" });
        if (order.state !== "verified") return json(res, 409, { error: `order_${order.state}` });
        const token = await issueToken(order);
        if (!token) {
          await store.update((data) => {
            data.activations.push({ orderId: order.id, result: "failed", reason: "authority_key_missing", at: now() });
          });
          return json(res, 503, {
            error: "authority_key_missing",
            note: "Token belum bisa diterbitkan di perangkat ini.",
          });
        }
        await store.update((data) => {
          data.token = token;
          data.lastSyncAt = now();
          data.orders[order.id].state = "activated";
          data.activations.push({ orderId: order.id, result: "success", at: now() });
        });
        await audit("activated", { tier: order.tier });
        const entitlement = await syncRuntime(email);
        return json(res, 200, { ok: true, entitlement, runtime: runtimeState });
      }
      if (method === "POST" && path === "/v1/entitlement/device-move") {
        if (!email) return json(res, 401, { error: "not_signed_in" });
        const verdict = deviceMoveAllowed(store.data.deviceMoves, now());
        if (!verdict.allowed) return json(res, 429, { error: "device_move_limit", ...verdict });
        const body = await readJson(req);
        await store.update((data) => {
          data.deviceMoves.push({
            at: now(),
            from: data.deviceId ?? null,
            to: String(body.newDeviceId ?? randomUUID()),
          });
          data.deviceId = data.deviceMoves.at(-1).to;
          data.token = null; // old token is device-bound; re-activation required
        });
        await audit("device_moved", {});
        return json(res, 200, { ok: true, ...deviceMoveAllowed(store.data.deviceMoves, now()) });
      }

      // Gated menu surfaces. The daemon enforces, the UI only reflects.
      const menuMatch = path.match(/^\/v1\/(dashboard|database|campaign|chat|setting)(\/.*)?$/);
      if (menuMatch) {
        if (!email) return json(res, 401, { error: "not_signed_in" });
        const entitlement = await syncRuntime(email);
        const menu = menuMatch[1];
        const isExport = path === "/v1/database/export";
        if (!entitlement.menus[menu] && !isExport) {
          return json(res, 403, { error: "entitlement_locked", state: entitlement.state, menu });
        }
        if (isExport && entitlement.database === "none") {
          return json(res, 403, { error: "entitlement_locked", state: entitlement.state, menu });
        }
        return json(res, 200, {
          menu,
          state: entitlement.state,
          database: entitlement.database,
          runtime: runtimeState,
          note: "Permukaan data CRM dilayani runtime CRM Studio; gerbang entitlement lolos.",
        });
      }
      if (method === "POST" && path === "/v1/runtime/start") {
        if (!email) return json(res, 401, { error: "not_signed_in" });
        const entitlement = await syncRuntime(email);
        if (!entitlement.runtime) {
          return json(res, 403, { error: "entitlement_locked", state: entitlement.state, runtime: runtimeState });
        }
        return json(res, 200, { runtime: runtimeState });
      }

      // Admin (Patria): verify mutation, reject, reopen, refund, tax flag.
      if (path.startsWith("/v1/admin/")) {
        if (!admin) return json(res, 403, { error: "admin_only" });
        if (method === "GET" && path === "/v1/admin/orders") {
          const state = url.searchParams.get("state");
          const orders = Object.values(store.data.orders)
            .filter((o) => !state || o.state === state)
            .map((o) => publicOrder(o));
          return json(res, 200, { orders, taxMode: TAX_MODE, authorityKeyPresent: Boolean(authorityKey) });
        }
        const adminMatch = path.match(/^\/v1\/admin\/orders\/([0-9a-f-]+)\/(verify|reject|reopen|refund)$/);
        if (method === "POST" && adminMatch) {
          const order = store.data.orders[adminMatch[1]];
          if (!order) return json(res, 404, { error: "order_not_found" });
          const action = adminMatch[2];
          if (action === "verify") {
            if (!canTransitionOrder(order.state, "verified"))
              return json(res, 409, { error: `cannot_verify_from_${order.state}` });
            await store.update((data) => {
              data.orders[order.id].state = "verified";
              data.orders[order.id].invoice = invoiceFor(order, now());
              data.orders[order.id].verifiedAt = now();
            });
            await audit("order_verified", {});
          } else if (action === "reject") {
            if (!canTransitionOrder(order.state, "rejected"))
              return json(res, 409, { error: `cannot_reject_from_${order.state}` });
            await store.update((data) => {
              data.orders[order.id].state = "rejected";
            });
            await audit("order_rejected", {});
          } else if (action === "reopen") {
            if (order.state === "rejected" && order.reopened >= 1) return json(res, 409, { error: "reopen_limit" });
            if (!canTransitionOrder(order.state, "pending_payment") && order.state !== "expired") {
              return json(res, 409, { error: `cannot_reopen_from_${order.state}` });
            }
            await store.update((data) => {
              data.orders[order.id].state = "pending_payment";
              data.orders[order.id].expiresAt = now() + ORDER_TTL_MS;
              data.orders[order.id].reopened += 1;
            });
            await audit("order_reopened", {});
          } else if (action === "refund") {
            if (order.state !== "refund_pending") return json(res, 409, { error: "refund_not_pending" });
            await store.update((data) => {
              data.orders[order.id].state = "refunded";
            });
            await audit("order_refunded", {});
          }
          return json(res, 200, { order: publicOrder(store.data.orders[order.id]) });
        }
        if (method === "GET" && path === "/v1/admin/audit") {
          return json(res, 200, { audit: store.data.audit.slice(-200) });
        }
      }

      return json(res, 404, { error: "not_found" });
    } catch (error) {
      return json(res, 500, { error: "internal", detail: String(error?.message ?? error) });
    }
  });

  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const port = server.address().port;
  await writeDaemonInfo(dataDir, { port, pid: process.pid, startedAt: now() });

  return {
    alreadyRunning: false,
    dataDir,
    port,
    url: `http://127.0.0.1:${port}`,
    runtimeState: () => runtimeState,
    async close() {
      if (runtimeState === "running" && stopRuntime) await stopRuntime(runtimeHandle);
      runtimeState = "stopped";
      await new Promise((resolve) => server.close(resolve));
      await clearDaemonInfo(dataDir);
      await lock.release();
    },
  };
}
