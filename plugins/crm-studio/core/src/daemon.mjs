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

import { createHmac, createPrivateKey, generateKeyPairSync, randomBytes, randomUUID, sign } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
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
  OWNER_EMAIL,
  OWNER_LEASE_MS,
  orderExpired,
  refundEligible,
  safeEqualHex,
  TAX_MODE,
  TERM_MS,
  TIERS,
  uniqueNominal,
  verifyEntitlementToken,
} from "./entitlement.mjs";
import { handleMcp, MCP_PLUGIN_IDS, MCP_TOOL_COUNTS } from "./mcp.mjs";
import { CrmRuntime } from "./runtime.mjs";
import { acquireDaemonLock, clearDaemonInfo, ensureDir, JsonStore, writeDaemonInfo } from "./store.mjs";
import { adminHtml, appHtml } from "./ui.mjs";
import { WahaManager } from "./waha.mjs";

const CODE_TTL_MS = 10 * 60 * 1000;
const MAX_BODY_BYTES = 8 * 1024 * 1024;

function json(res, status, body) {
  const payload = JSON.stringify(body);
  res.writeHead(status, { "content-type": "application/json", "cache-control": "no-store" });
  res.end(payload);
}

async function readBody(req, maxBytes = MAX_BODY_BYTES) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > maxBytes) throw new Error("body_too_large");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

async function readJson(req, maxBytes = MAX_BODY_BYTES) {
  const raw = await readBody(req, maxBytes);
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
    // Account service for the standalone owner sign-in. The owner proves
    // control of the owner email there; no CRM registration code, outbox
    // file, payment, or licence code is involved. Injectable for tests.
    authApiUrl = process.env.CRM_AUTH_API_URL ?? "https://api.openbot.run",
    authFetch = (...args) => fetch(...args),
  } = options;
  await ensureDir(dataDir);
  await ensureDir(join(dataDir, "proofs"));

  const lock = await acquireDaemonLock(dataDir, { startedAt: now() });
  if (!lock) return { alreadyRunning: true, dataDir };

  const store = await JsonStore.load(join(dataDir, "core-state.json"), {
    accounts: {}, // email -> { email, verifiedAt, createdAt }
    codes: {}, // email -> { hmac, expiresAt, attempts, sentAt }
    sessions: {}, // tokenHash -> { email, createdAt }
    loggedOut: false,
    orders: {}, // id -> order
    activations: [],
    deviceMoves: [],
    token: null, // signed entitlement token for this installation
    ownerLease: null, // signed owner lease { claims, signature } or null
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

  let mcpToken;
  try {
    mcpToken = (await readFile(join(dataDir, "mcp-token"), "utf8")).trim();
  } catch {
    mcpToken = randomBytes(24).toString("base64url");
    await writeFile(join(dataDir, "mcp-token"), mcpToken, { mode: 0o600 });
  }
  // Installation keypair signs the owner lease. The private key stays in
  // this data folder (0600) and never enters a bundle; the lease in
  // core-state.json is therefore tamper-evident against casual state
  // edits. The trust boundary remains the local user account: whoever
  // can read this folder can already read the admin and MCP tokens.
  let ownerLeaseKey;
  let ownerLeasePublicHex;
  try {
    const pem = await readFile(join(dataDir, "owner-lease-key.pem"), "utf8");
    ownerLeaseKey = createPrivateKey(pem);
    const { createPublicKey } = await import("node:crypto");
    ownerLeasePublicHex = createPublicKey(ownerLeaseKey)
      .export({ format: "der", type: "spki" })
      .subarray(-32)
      .toString("hex");
  } catch {
    const pair = generateKeyPairSync("ed25519");
    ownerLeaseKey = pair.privateKey;
    ownerLeasePublicHex = pair.publicKey.export({ format: "der", type: "spki" }).subarray(-32).toString("hex");
    await writeFile(join(dataDir, "owner-lease-key.pem"), ownerLeaseKey.export({ format: "pem", type: "pkcs8" }), {
      mode: 0o600,
    });
  }

  // Channel secrets: 0600 file outside runtime-state.json, env override.
  let channelSecrets = {};
  try {
    channelSecrets = JSON.parse(await readFile(join(dataDir, "channel-secrets.json"), "utf8"));
  } catch {}
  if (process.env.CRM_TELEGRAM_BOT_TOKEN) channelSecrets.telegramBotToken = process.env.CRM_TELEGRAM_BOT_TOKEN;
  if (process.env.CRM_WAHA_API_KEY) channelSecrets.wahaApiKey = process.env.CRM_WAHA_API_KEY;
  const waha = options.waha ?? new WahaManager({ dataDir });
  const runtime = await CrmRuntime.load(dataDir, {
    now,
    secrets: channelSecrets,
    waha,
    fetchImpl: options.fetchImpl ?? options.googleFetch,
    googleEndpoints: options.googleEndpoints,
    socialEndpoints: options.socialEndpoints,
    localManager: options.localManager ?? null,
    localModelOptions: options.localModelOptions ?? {},
    autoCheckProviderCatalogs: options.autoCheckProviderCatalogs ?? true,
  });
  let daemonPort = Number(process.env.CRM_STUDIO_PORT ?? 38471);
  const googleRedirectUri = () => `http://127.0.0.1:${daemonPort}/v1/setting/google/callback`;
  const persistSecrets = async () => {
    const { wahaApiKey: _omit, ...rest } = channelSecrets;
    await writeFile(join(dataDir, "channel-secrets.json"), JSON.stringify(rest), { mode: 0o600 }).catch(() => {});
  };
  // Runtime load migrates a legacy single provider key into the sealed
  // per-provider map. Persist that migration at once.
  await persistSecrets();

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
  const ownerChallenges = new Map(); // email -> {challengeId, expiresAt} account-service code, never exposed
  let runtimeHandle = null;

  const audit = (event, detail = {}) =>
    store.update((data) => {
      data.audit.push({ at: now(), event, ...detail });
      if (data.audit.length > 1000) data.audit.splice(0, data.audit.length - 1000);
    });

  function ownerLeaseClaims() {
    return store.data.ownerLease ? verifyEntitlementToken(store.data.ownerLease, ownerLeasePublicHex) : null;
  }

  function entitlementFor(email) {
    const claims = store.data.token ? verifyEntitlementToken(store.data.token, publicKeyHex) : null;
    return evaluateEntitlement({
      claims,
      verifiedEmail: email,
      deviceId: deviceId ?? store.data.deviceId ?? null,
      now: now(),
      lastSyncAt: store.data.lastSyncAt,
      ownerLease: ownerLeaseClaims(),
      suspended: Boolean(email && store.data.accounts[email]?.suspendedAt),
    });
  }

  /**
   * Owner activation from a verified identity proof. Callers must have
   * proved control of the owner email first: BINDER through its fresh
   * account-service session (admin-token route below), or the standalone
   * owner sign-in through the account service email code. Issues a
   * signed 30-day lease, marks the owner account verified, starts the
   * runtime. No registration, payment, or licence code for the owner.
   */
  async function activateOwner(proofSource) {
    const issuedAt = now();
    const claims = {
      kind: "owner",
      email: OWNER_EMAIL,
      proofSource,
      deviceId: deviceId ?? store.data.deviceId ?? null,
      issuedAt,
      expiresAt: issuedAt + OWNER_LEASE_MS,
      jti: randomUUID(),
    };
    const signature = sign(null, canonicalTokenPayload(claims), ownerLeaseKey).toString("base64url");
    await store.update((data) => {
      data.ownerLease = { claims, signature };
      data.accounts[OWNER_EMAIL] ??= { email: OWNER_EMAIL, verifiedAt: null, createdAt: issuedAt };
      data.accounts[OWNER_EMAIL].verifiedAt = issuedAt;
      data.deviceId ??= deviceId ?? randomUUID();
    });
    await store.update((data) => {
      data.loggedOut = false;
    });
    await audit("owner_activated", { proofSource });
    const entitlement = await syncRuntime(OWNER_EMAIL);
    return { entitlement, runtime: runtimeState, leaseExpiresAt: claims.expiresAt };
  }

  /** Mints a UI session for the owner while owner entitlement is live. */
  async function mintOwnerSession() {
    // Lease or a locally verified owner account only. entitlementFor
    // treats its argument as an already verified email, so passing the
    // owner address here would mint a session from nothing.
    const leaseLive = entitlementFor(null).state === "owner";
    const accountVerified = Boolean(store.data.accounts[OWNER_EMAIL]?.verifiedAt);
    if (!leaseLive && !accountVerified) return null;
    const token = randomBytes(32).toString("base64url");
    await store.update((data) => {
      // Keep live owner_shell sessions: minting a new one (app restart,
      // health check) must not sign out a renderer that is mid-work.
      // Only prune owner_shell sessions older than 30 days.
      for (const [hash, session] of Object.entries(data.sessions)) {
        if (
          session.email === OWNER_EMAIL &&
          session.via === "owner_shell" &&
          now() - (session.createdAt ?? 0) > 30 * 24 * 3600 * 1000
        )
          delete data.sessions[hash];
      }
      data.sessions[hashSecret(token)] = { email: OWNER_EMAIL, createdAt: now(), via: "owner_shell" };
    });
    return token;
  }

  /** Installation-level entitlement for MCP/worker: any verified account
   * whose entitlement allows runtime (owner, or token holder). */
  function installationEntitlement() {
    const leaseEntitlement = entitlementFor(null);
    if (leaseEntitlement.runtime) return leaseEntitlement;
    for (const account of Object.values(store.data.accounts)) {
      if (!account.verifiedAt) continue;
      const entitlement = entitlementFor(account.email);
      if (entitlement.runtime) return entitlement;
    }
    return entitlementFor(null);
  }

  async function syncRuntime(email) {
    const entitlement = entitlementFor(email);
    if (store.data.loggedOut) {
      if (runtimeState === "running") {
        runtime.stopWorker();
        if (stopRuntime) await stopRuntime(runtimeHandle);
        runtimeHandle = null;
        runtimeState = "stopped";
        await audit("runtime_stopped", { state: entitlement.state, reason: "logged_out" });
      }
      return entitlement;
    }
    if (entitlement.runtime && runtimeState === "stopped") {
      runtime.startWorker();
      if (startRuntime) runtimeHandle = await startRuntime({ dataDir, entitlement });
      runtimeState = "running";
      await audit("runtime_started", { state: entitlement.state });
    } else if (!entitlement.runtime && runtimeState === "running" && !installationEntitlement().runtime) {
      runtime.stopWorker();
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

  /** Admin token header only, never a session: owner activation and the
   * owner UI session exchange are local-machine operations. */
  function hasAdminToken(req) {
    const presented = req.headers["x-admin-token"];
    return typeof presented === "string" && safeEqualHex(hashSecret(presented), hashSecret(adminToken));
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
        return json(res, 200, {
          ok: true,
          runtime: runtimeState,
          entitlement: installationEntitlement().state,
          provider: (() => {
            const status = runtime.providerStatus();
            return {
              source: status.settings.source,
              provider: status.settings.provider,
              model: status.settings.model,
              configured: status.configured,
              binderState: status.settings.binder?.state ?? null,
              agentId: status.settings.binder?.agentId ?? null,
            };
          })(),
          taxMode: TAX_MODE,
          mcpPlugins: MCP_PLUGIN_IDS,
          mcpToolCounts: MCP_TOOL_COUNTS,
          googleRedirectUri: googleRedirectUri(),
          socialRedirectUris: Object.fromEntries(
            ["instagram", "facebook", "threads", "linkedin", "tiktok"].map((platform) => [
              platform,
              `http://127.0.0.1:${daemonPort}/v1/setting/social/${platform}/callback`,
            ]),
          ),
          socialWebhookUrls: Object.fromEntries(
            ["instagram", "facebook", "threads", "linkedin", "tiktok"].map((platform) => [
              platform,
              `http://127.0.0.1:${daemonPort}/v1/webhooks/${platform}`,
            ]),
          ),
        });
      }
      if (
        method === "GET" &&
        (path === "/favicon.ico" || path === "/icon-192x192.png" || path === "/icon-512x512.png")
      ) {
        const asset = path.slice(1);
        const body = await readFile(fileURLToPath(new URL(`./assets/${asset}`, import.meta.url)));
        res.writeHead(200, {
          "content-type": asset.endsWith(".ico") ? "image/x-icon" : "image/png",
          "cache-control": "public, max-age=86400",
        });
        return res.end(body);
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
          menus: MENUS,
        });
      }

      // Manager suspend: core is the single truth. Admin token (BINDER
      // Manager after its fresh owner gate) or the owner session only.
      // The owner account itself can never be suspended.
      if (method === "POST" && path === "/v1/admin/accounts/suspend") {
        const email = sessionEmail(req);
        if (!hasAdminToken(req) && !isOwnerEmail(email)) return json(res, 403, { error: "owner_only" });
        const body = await readJson(req);
        const target = normalizeEmail(body.email);
        if (!isEmailShaped(target) || isOwnerEmail(target)) return json(res, 400, { error: "invalid_account" });
        if (!store.data.accounts[target]) return json(res, 404, { error: "account_not_found" });
        const suspended = body.suspended === true;
        await store.update((data) => {
          data.accounts[target].suspendedAt = suspended ? now() : null;
          if (suspended) {
            for (const [hash, session] of Object.entries(data.sessions))
              if (session.email === target) delete data.sessions[hash];
          }
        });
        await audit(suspended ? "account_suspended" : "account_unsuspended", {});
        const entitlement = await syncRuntime(target);
        return json(res, 200, { ok: true, email: target, suspended, entitlement, runtime: runtimeState });
      }

      // Owner activation asserted by BINDER after it validated its own
      // signed-in session fresh against the account service. The BINDER
      // session token itself is never sent here; the local admin token
      // (0600 file in the shared data folder) authenticates the call.
      if (method === "POST" && path === "/v1/admin/owner-activate") {
        if (!hasAdminToken(req)) return json(res, 403, { error: "admin_token_only" });
        const body = await readJson(req);
        if (!isOwnerEmail(body.email)) return json(res, 403, { error: "not_owner" });
        const verifiedAt = Number(body.verifiedAt);
        if (!Number.isFinite(verifiedAt) || Math.abs(now() - verifiedAt) > 10 * 60 * 1000)
          return json(res, 400, { error: "stale_proof" });
        const result = await activateOwner("binder_session");
        return json(res, 200, { ok: true, ...result });
      }
      // Standalone shell exchanges the local admin token for a normal UI
      // session while owner entitlement is live, so the owner never sees
      // a registration form. Renderer never sees the admin token.
      if (method === "POST" && path === "/v1/admin/owner-session") {
        if (!hasAdminToken(req)) return json(res, 403, { error: "admin_token_only" });
        if (store.data.loggedOut) return json(res, 403, { error: "logged_out" });
        const token = await mintOwnerSession();
        if (!token) return json(res, 403, { error: "owner_not_active" });
        return json(res, 200, { ok: true, token, email: OWNER_EMAIL });
      }

      // BINDER provider sync. Admin token only, loopback only. BINDER main
      // sends the selected CRM-enabled agent provider/model and, only when
      // it holds an exportable API key, that key for sealed storage here.
      // Expired, unpaid, suspended, or logged-out installations receive no
      // key and no active provider. An inactive notice without a key may
      // still disable a stale BINDER source.
      if (method === "POST" && path === "/v1/admin/provider-sync") {
        if (!hasAdminToken(req)) return json(res, 403, { error: "admin_token_only" });
        if (store.data.loggedOut) return json(res, 403, { error: "logged_out" });
        const body = await readJson(req);
        const entitlement = installationEntitlement();
        if ((body.state === "synced" || body.apiKey) && !entitlement.runtime)
          return json(res, 403, { error: "entitlement_locked", state: entitlement.state });
        const result = await runtime.syncBinderProvider(body);
        await persistSecrets();
        await audit("provider_binder_sync", {
          state: result.state,
          provider: result.providerStatus.settings.provider,
          model: result.providerStatus.settings.model,
        });
        return json(res, 200, { ok: result.ok, state: result.state, providerStatus: result.providerStatus });
      }

      // One sign-in door for everyone. The branch is server-side only:
      // the prerecorded owner account proves control through the account
      // service email code, everyone else through the local code. The UI
      // has no owner menu and the start response does not reveal which
      // branch ran. A local code can never grant owner.
      async function sendLocalCode(email) {
        const existing = store.data.codes[email];
        if (existing && now() - existing.sentAt < 60_000) return { status: 429, body: { error: "resend_cooldown" } };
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
            subject: "Kode masuk CRM Studio",
            text: `Kode masuk Anda: ${code}. Berlaku 10 menit.`,
          });
          delivered = true;
        } else {
          await writeFile(join(dataDir, "outbox-last-code.json"), JSON.stringify({ email, code, at: now() }), {
            mode: 0o600,
          });
        }
        await audit("auth_code_sent", { delivered });
        return { status: 200, body: { ok: true, delivered, note: delivered ? null : "mailer_belum_dikonfigurasi" } };
      }
      if (method === "POST" && (path === "/v1/auth/start" || path === "/v1/auth/register")) {
        const { email: rawEmail } = await readJson(req);
        const email = normalizeEmail(rawEmail);
        if (!isEmailShaped(email)) return json(res, 400, { error: "invalid_email" });
        if (!isOwnerEmail(email)) {
          const result = await sendLocalCode(email);
          return json(res, result.status, result.body);
        }
        try {
          const upstream = await authFetch(`${authApiUrl}/v1/auth/email/start`, {
            method: "POST",
            headers: { "content-type": "application/json", "idempotency-key": randomUUID() },
            body: JSON.stringify({ email: OWNER_EMAIL }),
          });
          const body = await upstream.json().catch(() => ({}));
          if (!upstream.ok || !body.challengeId) return json(res, 502, { error: "login_unavailable" });
          ownerChallenges.set(email, {
            challengeId: body.challengeId,
            expiresAt: body.expiresAt ?? now() + CODE_TTL_MS,
          });
          await audit("auth_code_sent", { delivered: true });
          return json(res, 200, { ok: true, delivered: true, note: null });
        } catch {
          return json(res, 502, { error: "login_unavailable" });
        }
      }
      if (method === "POST" && path === "/v1/auth/verify") {
        const { email: rawEmail, code } = await readJson(req);
        const email = normalizeEmail(rawEmail);
        if (isOwnerEmail(email)) {
          const challenge = ownerChallenges.get(email);
          if (!challenge || now() > challenge.expiresAt) return json(res, 400, { error: "code_expired" });
          try {
            const upstream = await authFetch(`${authApiUrl}/v1/auth/email/verify`, {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ challengeId: challenge.challengeId, code: String(code ?? "") }),
            });
            const body = await upstream.json().catch(() => ({}));
            const user = body.user ?? {};
            if (!upstream.ok || !isOwnerEmail(user.email) || user.emailVerified === false)
              return json(res, 403, { error: "code_mismatch" });
          } catch {
            return json(res, 502, { error: "login_unavailable" });
          }
          ownerChallenges.delete(email);
          const result = await activateOwner("standalone_login");
          const token = await mintOwnerSession();
          return json(res, 200, { ok: true, token, email: OWNER_EMAIL, ...result });
        }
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
          data.accounts[email] ??= { email, verifiedAt: null, createdAt: now() };
          data.accounts[email].verifiedAt = now();
          delete data.codes[email];
          data.sessions[hashSecret(token)] = { email, createdAt: now() };
          data.loggedOut = false;
          data.deviceId ??= deviceId ?? randomUUID();
        });
        await audit("email_verified", { owner: false });
        const entitlement = await syncRuntime(email);
        return json(res, 200, { ok: true, token, email, entitlement, runtime: runtimeState });
      }

      const email = sessionEmail(req);
      const admin = isAdmin(req);

      if (method === "POST" && path === "/v1/auth/logout") {
        if (!email) return json(res, 401, { error: "not_signed_in" });
        const presented = String(req.headers.authorization ?? "").replace(/^Bearer /, "");
        await store.update((data) => {
          delete data.sessions[hashSecret(presented)];
          data.loggedOut = true;
        });
        runtime.stopWorker();
        if (runtimeState === "running" && stopRuntime) await stopRuntime(runtimeHandle);
        runtimeHandle = null;
        runtimeState = "stopped";
        await audit("logout", { label: "Log out", email });
        return json(res, 200, { ok: true, runtime: runtimeState });
      }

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

      // Six MCP plugins for BINDER agents. Bearer mcp-token (0600 file,
      // shared only through daemon.json) plus installation entitlement.
      // Before entitlement every tool call is refused; initialize/list too.
      const mcpMatch = path.match(/^\/mcp\/([a-z-]+)$/);
      if (mcpMatch && method === "POST") {
        const presented = String(req.headers.authorization ?? "").replace(/^Bearer /, "");
        if (!safeEqualHex(hashSecret(presented), hashSecret(mcpToken)))
          return json(res, 401, { error: "mcp_unauthorized" });
        const entitlement = installationEntitlement();
        if (store.data.loggedOut) return json(res, 403, { error: "logged_out", state: entitlement.state });
        if (!entitlement.runtime) return json(res, 403, { error: "entitlement_locked", state: entitlement.state });
        if (runtimeState === "stopped") {
          runtime.startWorker();
          runtimeState = "running";
        }
        const message = await readJson(req);
        const result = await handleMcp(mcpMatch[1], message, runtime, entitlement);
        if (result.body === null) {
          res.writeHead(202, { "cache-control": "no-store" });
          return res.end();
        }
        return json(res, result.status, result.body);
      }

      // Google OAuth callback: browser arrives without a CRM session; the
      // one-time state + PKCE verifier inside runtime.google authenticate it.
      if (method === "GET" && path === "/v1/setting/google/callback") {
        let title = "Google terhubung";
        let text = "Akun Google sudah ditautkan ke CRM Studio. Tutup tab ini dan kembali ke aplikasi.";
        try {
          await runtime.google.handleCallback({
            code: url.searchParams.get("code"),
            state: url.searchParams.get("state"),
            error: url.searchParams.get("error"),
          });
          await persistSecrets();
        } catch (error) {
          title = "Penautan Google belum selesai";
          text = error.plainMessage ?? "Tekan Tautkan Google lagi dari aplikasi CRM Studio.";
        }
        res.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" });
        return res.end(
          `<!doctype html><html lang="id"><head><meta charset="utf-8"><title>${title}</title></head><body style="font-family:system-ui;background:#101010;color:#f5f5f5;padding:48px"><h1>${title}</h1><p>${text}</p></body></html>`,
        );
      }

      const socialCallback = path.match(
        /^\/v1\/setting\/social\/(instagram|facebook|threads|linkedin|tiktok)\/callback$/,
      );
      if (method === "GET" && socialCallback) {
        let title = "Akun terhubung";
        let text = "Akun sudah ditautkan ke CRM Studio. Tutup tab ini dan kembali ke aplikasi.";
        try {
          await runtime.social.handleCallback({
            platform: socialCallback[1],
            code: url.searchParams.get("code"),
            state: url.searchParams.get("state"),
            error: url.searchParams.get("error") ?? url.searchParams.get("error_description"),
          });
          await persistSecrets();
        } catch (error) {
          title = "Penautan belum selesai";
          text = error.plainMessage ?? "Tekan Tautkan lagi dari aplikasi CRM Studio.";
        }
        res.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" });
        return res.end(
          `<!doctype html><html lang="id"><head><meta charset="utf-8"><title>${title}</title></head><body style="font-family:system-ui;background:#101010;color:#f5f5f5;padding:48px"><h1>${title}</h1><p>${text}</p></body></html>`,
        );
      }
      const socialWebhook = path.match(/^\/v1\/webhooks\/(instagram|facebook|threads|linkedin|tiktok)$/);
      if (socialWebhook && (method === "GET" || method === "POST")) {
        try {
          const body = method === "POST" ? await readJson(req).catch(() => ({})) : {};
          const result = await runtime.social.handleWebhook(socialWebhook[1], {
            headers: req.headers,
            body,
            query: Object.fromEntries(url.searchParams),
            rawBody: JSON.stringify(body),
          });
          await persistSecrets();
          if (result.challenge != null) {
            res.writeHead(200, { "content-type": "text/plain", "cache-control": "no-store" });
            return res.end(String(result.challenge));
          }
          return json(res, 200, result);
        } catch (error) {
          return json(res, 403, { error: error.message, message: error.plainMessage ?? null });
        }
      }
      const extensionEvent = path.match(/^\/v1\/extension\/(instagram|facebook|threads|linkedin|tiktok)\/event$/);
      if (method === "POST" && extensionEvent) {
        try {
          const body = await readJson(req);
          const result = runtime.social.recordExtensionEvent(extensionEvent[1], String(body.accountId ?? ""), body);
          await persistSecrets();
          return json(res, 200, result);
        } catch (error) {
          return json(res, 403, { error: error.message, message: error.plainMessage ?? null });
        }
      }

      // Gated menu surfaces with real runtime data. Daemon enforces.
      const menuMatch = path.match(/^\/v1\/(project|dashboard|database|campaign|chat|setting)(\/.*)?$/);
      if (menuMatch) {
        if (!email) return json(res, 401, { error: "not_signed_in" });
        const entitlement = await syncRuntime(email);
        const menu = menuMatch[1];
        const rest = menuMatch[2] ?? "";
        const isExport = path === "/v1/database/export";
        const readOnlyDatabase = entitlement.database === "read_export" && menu === "database" && method === "GET";
        if (!entitlement.menus[menu] && !isExport && !readOnlyDatabase) {
          return json(res, 403, { error: "entitlement_locked", state: entitlement.state, menu });
        }
        if (isExport && entitlement.database === "none") {
          return json(res, 403, { error: "entitlement_locked", state: entitlement.state, menu });
        }
        const expiredReadOnly = entitlement.database === "read_export" && menu === "database" && method === "GET";
        // Database and Chat stay open for viewing and manual replies
        // while the plan is a draft. Only Campaign mass sending locks.
        if (menu === "campaign" && !expiredReadOnly && runtime.projectView().locked) {
          return json(res, 409, {
            error: "project_locked",
            message:
              "Kirim massal Campaign terkunci sampai rencana project disetujui di menu Project. Database dan Chat tetap terbuka untuk lihat data dan balas manual.",
            menu,
            project: runtime.projectView(),
          });
        }
        try {
          await runtime.refreshWahaStatus();
          if (menu === "project") {
            try {
              if (method === "GET" && rest === "")
                return json(res, 200, { menu, state: entitlement.state, ...runtime.projectView() });
              if (method === "POST" && rest === "") {
                const body = await readJson(req);
                return json(res, 201, { menu, ...(await runtime.createProject(body.plan ?? null)) });
              }
              if (method === "POST" && rest === "/select") {
                const body = await readJson(req);
                return json(res, 200, { menu, ...(await runtime.selectProject(body.projectId)) });
              }
              if (method === "POST" && rest === "/save") {
                const body = await readJson(req);
                return json(res, 200, { menu, ...(await runtime.saveProject(body.projectId, body.plan)) });
              }
              if (method === "POST" && rest === "/approve") {
                const body = await readJson(req);
                return json(res, 200, {
                  menu,
                  ...(await runtime.approveProject(body.projectId, {
                    agree: body.agree,
                    plan: body.plan ?? null,
                  })),
                });
              }
              if (method === "POST" && rest === "/run") {
                const body = await readJson(req);
                return json(res, 200, { menu, ...(await runtime.projectRunControl(body.action)) });
              }
              if (method === "POST" && rest === "/attachment") {
                const body = await readJson(req, 40 * 1024 * 1024);
                return json(res, 201, {
                  menu,
                  ...(await runtime.addProjectAttachment(body.projectId, {
                    filename: body.filename,
                    mime: body.mime,
                    contentBase64: body.contentBase64,
                  })),
                });
              }
              if (method === "POST" && rest === "/attachment/delete") {
                const body = await readJson(req);
                return json(res, 200, {
                  menu,
                  ...(await runtime.deleteProjectAttachment(body.projectId, body.attachmentId)),
                });
              }
            } catch (error) {
              const code = error?.message === "body_too_large" ? "project_attachment_too_large" : error?.message;
              const status =
                code === "project_not_found"
                  ? 404
                  : code === "project_locked"
                    ? 409
                    : code === "project_attachment_too_large"
                      ? 413
                      : 400;
              return json(res, status, { error: code, message: error?.plainMessage ?? null, menu });
            }
          }
          if (menu === "dashboard" && method === "GET" && rest === "")
            return json(res, 200, { menu, state: entitlement.state, runtime: runtimeState, ...runtime.dashboard() });
          if (menu === "database") {
            if (method === "GET" && rest === "")
              return json(res, 200, {
                menu,
                state: entitlement.state,
                database: entitlement.database,
                ...runtime.listLeads({
                  stage: url.searchParams.get("stage"),
                  campaignId: url.searchParams.get("campaignId"),
                  search: url.searchParams.get("search") ?? "",
                }),
                campaigns: runtime.listCampaigns(),
                counts: runtime.databaseCounts(),
                project: runtime.projectView(),
                deletedLeads: runtime.data.leads.filter((l) => l.deletedAt),
                segments: runtime.listSegments(),
                deletedSegments: runtime.listSegments(true).filter((seg) => seg.deletedAt),
                identity: runtime.identity(),
                jobs: runtime.scrapeStatus().jobs,
                discovery: runtime.discoverySourcesView(entitlement),
                crawl: runtime.crawlView(),
                capabilities: runtime.capabilityCatalogView(entitlement),
                validation: runtime.validationSummary(),
                connectedAccounts: await runtime.connectedAccounts(entitlement),
              });
            if (method === "GET" && rest === "/export") {
              res.writeHead(200, { "content-type": "text/csv; charset=utf-8", "cache-control": "no-store" });
              return res.end(
                runtime.exportCsv({
                  stage: url.searchParams.get("stage"),
                  campaignId: url.searchParams.get("campaignId"),
                  search: url.searchParams.get("search") ?? "",
                }),
              );
            }
            if (method === "POST" && rest === "/leads")
              return json(res, 201, { lead: await runtime.addLead(await readJson(req)) });
            if (method === "POST" && rest === "/import-preview") {
              const body = await readJson(req);
              try {
                return json(res, 200, runtime.previewFile(body));
              } catch (error) {
                return json(res, 400, { error: error.message ?? "file_invalid" });
              }
            }
            if (method === "POST" && rest === "/import") {
              const body = await readJson(req);
              try {
                const result = await runtime.importFile(body, body.source ?? "csv");
                return json(res, result.error ? 400 : 200, result);
              } catch (error) {
                return json(res, 400, { error: error.message ?? "file_invalid" });
              }
            }
            if (method === "POST" && rest === "/discovery/estimate")
              return json(res, 200, { estimate: runtime.discoveryEstimate(await readJson(req), entitlement) });
            if (method === "POST" && rest === "/discovery/run") {
              try {
                return json(res, 201, await runtime.discoveryRun(await readJson(req), entitlement));
              } catch (error) {
                return json(res, 400, { error: error.message, message: error.plainMessage ?? null });
              }
            }
            const candidateDecision = rest.match(/^\/discovery\/candidates\/([0-9a-f-]+)\/(keep|reject)$/);
            if (method === "POST" && candidateDecision)
              return json(res, 200, {
                candidate: await runtime.discoveryCandidateDecision(
                  candidateDecision[1],
                  candidateDecision[2] === "keep" ? "kept" : "rejected",
                ),
              });
            if (method === "POST" && rest === "/discovery/commit")
              return json(res, 200, await runtime.discoveryCommit(await readJson(req)));
            if (method === "GET" && rest === "/discovery/export") {
              res.writeHead(200, { "content-type": "text/csv; charset=utf-8", "cache-control": "no-store" });
              return res.end(runtime.discoveryExportCsv(url.searchParams.get("jobId")));
            }

            if (method === "POST" && rest === "/crawl/preview") {
              try {
                return json(res, 201, await runtime.crawlPreview(await readJson(req), entitlement));
              } catch (error) {
                return json(res, 400, { error: error.message, message: error.plainMessage ?? null });
              }
            }
            const crawlAction = rest.match(/^\/crawl\/([0-9a-f-]+)\/(approve|cancel|resume)$/);
            if (method === "POST" && crawlAction) {
              try {
                const body = await readJson(req);
                const result =
                  crawlAction[2] === "approve"
                    ? await runtime.crawlApprove(crawlAction[1], body, entitlement)
                    : crawlAction[2] === "cancel"
                      ? await runtime.crawlCancel(crawlAction[1])
                      : await runtime.crawlResume(crawlAction[1]);
                return json(res, 200, result);
              } catch (error) {
                return json(res, 400, { error: error.message, message: error.plainMessage ?? null });
              }
            }
            if (method === "POST" && rest === "/capabilities/estimate")
              return json(res, 200, { estimate: runtime.capabilityEstimate(await readJson(req), entitlement) });
            if (method === "POST" && rest === "/capabilities/jobs") {
              try {
                return json(res, 201, { job: await runtime.capabilityJobCreate(await readJson(req), entitlement) });
              } catch (error) {
                return json(res, 400, { error: error.message, message: error.plainMessage ?? null });
              }
            }
            if (method === "GET" && rest === "/capabilities/jobs")
              return json(res, 200, { jobs: runtime.capabilityJobList() });
            const capJob = rest.match(/^\/capabilities\/jobs\/([0-9a-f-]+)(?:\/(cancel|resume|result\.csv))?$/);
            if (capJob && method === "GET" && capJob[2] === "result.csv") {
              res.writeHead(200, { "content-type": "text/csv; charset=utf-8", "cache-control": "no-store" });
              return res.end(runtime.capabilityJobResultCsv(capJob[1]));
            }
            if (capJob && method === "GET" && !capJob[2])
              return json(res, 200, { job: runtime.capabilityJobGet(capJob[1]) });
            if (capJob && method === "POST" && capJob[2] === "cancel")
              return json(res, 200, { job: await runtime.capabilityJobCancel(capJob[1]) });
            if (capJob && method === "POST" && capJob[2] === "resume")
              return json(res, 200, { job: await runtime.capabilityJobResume(capJob[1]) });
            if (method === "POST" && rest === "/contacts/revalidate")
              return json(res, 200, await runtime.contactRevalidate((await readJson(req)).leadIds ?? null));

            if (method === "GET" && rest === "/accounts")
              return json(res, 200, await runtime.connectedAccounts(entitlement));
            const accountSync = rest.match(/^\/accounts\/([a-z]+)\/([^/]+)\/sync$/);
            if (method === "POST" && accountSync) {
              try {
                return json(
                  res,
                  200,
                  await runtime.syncConnectedAccount(accountSync[1], decodeURIComponent(accountSync[2]), entitlement),
                );
              } catch (error) {
                return json(res, 400, { error: error.message, message: error.plainMessage ?? null });
              }
            }
            const accountImport = rest.match(/^\/accounts\/([a-z]+)\/([^/]+)\/import-contacts$/);
            if (method === "POST" && accountImport) {
              try {
                const body = await readJson(req);
                return json(
                  res,
                  200,
                  await runtime.importPhoneContacts(
                    accountImport[1],
                    decodeURIComponent(accountImport[2]),
                    { filename: body.filename ?? "", content: body.content ?? "" },
                    entitlement,
                  ),
                );
              } catch (error) {
                return json(res, 400, { error: error.message, message: error.plainMessage ?? null });
              }
            }
            const accountDir = rest.match(/^\/accounts\/([a-z]+)\/([^/]+)\/(contacts|groups|channels)$/);
            if (method === "GET" && accountDir) {
              try {
                return json(
                  res,
                  200,
                  runtime.accountDirectoryView(
                    accountDir[1],
                    decodeURIComponent(accountDir[2]),
                    accountDir[3],
                    {
                      query: url.searchParams.get("q") ?? "",
                      limit: url.searchParams.get("limit") ?? 200,
                      offset: url.searchParams.get("offset") ?? 0,
                      scope: url.searchParams.get("scope") ?? "",
                    },
                    entitlement,
                  ),
                );
              } catch (error) {
                return json(res, 400, { error: error.message, message: error.plainMessage ?? null });
              }
            }
            if (method === "POST" && rest === "/accounts/contacts/candidates") {
              const body = await readJson(req);
              try {
                return json(
                  res,
                  201,
                  await runtime.candidatesFromContacts(body.channel, body.accountId, body.contactIds, entitlement),
                );
              } catch (error) {
                return json(res, 400, { error: error.message, message: error.plainMessage ?? null });
              }
            }
            if (method === "POST" && rest === "/scrape")
              return json(res, 201, { job: await runtime.scrapeStart(await readJson(req)) });
            if (method === "POST" && rest === "/scrape/delete-batch") {
              const body = await readJson(req);
              try {
                return json(res, 200, await runtime.scrapeDeleteCandidates(body.jobId, body.candidateIds));
              } catch (error) {
                return json(res, 400, { error: error.message ?? "scrape_job_not_found" });
              }
            }
            if (method === "POST" && rest === "/leads/delete-batch") {
              try {
                return json(res, 200, await runtime.leadsBulkDelete((await readJson(req)).ids));
              } catch (error) {
                return json(res, 400, { error: error.message });
              }
            }
            if (method === "POST" && rest === "/leads/restore-batch") {
              try {
                return json(res, 200, await runtime.leadsBulkRestore((await readJson(req)).ids));
              } catch (error) {
                return json(res, 400, { error: error.message });
              }
            }
            if (method === "POST" && rest === "/leads/stage-batch") {
              const body = await readJson(req);
              try {
                return json(res, 200, await runtime.leadsBulkStage(body.ids, body.stage));
              } catch (error) {
                return json(res, 400, { error: error.message });
              }
            }
            if (method === "POST" && rest === "/segment/delete-batch") {
              try {
                return json(res, 200, await runtime.segmentsBulkDelete((await readJson(req)).ids));
              } catch (error) {
                return json(res, 400, { error: error.message });
              }
            }
            if (method === "POST" && rest === "/scrape/save") {
              const body = await readJson(req);
              try {
                return json(res, 200, await runtime.scrapeSaveLeads(body.jobId, body.candidateIds ?? null));
              } catch (error) {
                return json(res, 404, { error: error.message ?? "scrape_job_not_found" });
              }
            }
            if (method === "POST" && rest === "/save-leads") {
              try {
                return json(res, 201, await runtime.saveLeadsToDatabase(await readJson(req)));
              } catch (error) {
                return json(res, 400, { error: error.message, message: error.plainMessage ?? null });
              }
            }
            if (method === "POST" && rest === "/segment/ai") {
              const body = await readJson(req);
              return json(res, 201, await runtime.aiSegmentLeads(body.goal));
            }
            if (method === "POST" && rest === "/segment")
              return json(res, 201, { segment: await runtime.segmentLeads(await readJson(req)) });
            const segmentDelete = rest.match(/^\/segment\/([0-9a-f-]+)\/(delete|restore)$/);
            if (method === "POST" && segmentDelete) {
              const body = await readJson(req);
              return json(
                res,
                200,
                segmentDelete[2] === "restore"
                  ? await runtime.restoreSegment(segmentDelete[1])
                  : await runtime.deleteSegment(segmentDelete[1], body),
              );
            }
            const leadMatch = rest.match(/^\/leads\/([0-9a-f-]+)\/(stage|tag|score)$/);
            if (method === "POST" && leadMatch) {
              const body = await readJson(req);
              if (leadMatch[2] === "stage")
                return json(res, 200, { lead: await runtime.advanceStage(leadMatch[1], body.stage) });
              if (leadMatch[2] === "tag")
                return json(res, 200, { lead: await runtime.tagLead(leadMatch[1], body.tag) });
              return json(res, 200, await runtime.scoreLead(leadMatch[1]));
            }
          }
          if (menu === "campaign") {
            if (method === "GET" && rest === "")
              return json(res, 200, {
                menu,
                project: runtime.projectView(),
                campaigns: runtime.listCampaigns(),
                deletedCampaigns: runtime.listCampaigns(true).filter((c) => c.deletedAt),
                segments: runtime.listSegments(),
                identity: runtime.identity(),
                draftsPending: runtime.inbox().draftsPending,
                scheduledPosts: runtime.data.scheduledPosts,
                queueStatus: runtime.queueStatus(),
                killSwitch: runtime.data.killSwitch,
                quietHours: runtime.dashboard().quietHours,
                channels: runtime.channelStatus(),
                analytics: runtime.workflowAnalytics(),
                tasks: runtime.listTasks(),
                workflows: runtime.listWorkflows(),
                priorityQueue: runtime.priorityQueue(10),
              });
            if (method === "POST" && rest === "/variants/generate") {
              try {
                return json(res, 200, await runtime.generateCampaignVariants(await readJson(req)));
              } catch (error) {
                return json(res, 400, {
                  error: error.message,
                  message: error.plainMessage ?? null,
                });
              }
            }
            if (method === "POST" && rest === "/preview") {
              try {
                return json(res, 200, {
                  preview: runtime.previewCampaign(await readJson(req)),
                });
              } catch (error) {
                return json(res, 400, {
                  error: error.message,
                  message: error.plainMessage ?? null,
                });
              }
            }
            if (method === "POST" && rest === "") {
              try {
                return json(res, 201, { campaign: await runtime.createCampaign(await readJson(req)) });
              } catch (error) {
                return json(res, 400, {
                  error: error.message,
                  message: error.plainMessage ?? null,
                });
              }
            }
            if (method === "POST" && rest === "/workflow") {
              try {
                return json(res, 201, { workflow: await runtime.createWorkflow(await readJson(req)) });
              } catch (error) {
                return json(res, 400, { error: error.message });
              }
            }
            if (method === "POST" && rest === "/workflow/evaluate")
              return json(res, 200, await runtime.evaluateWorkflows());
            const taskComplete = rest.match(/^\/tasks\/([0-9a-f-]+)\/complete$/);
            if (method === "POST" && taskComplete) {
              try {
                return json(res, 200, { task: await runtime.completeTask(taskComplete[1]) });
              } catch (error) {
                return json(res, 404, { error: error.message });
              }
            }
            if (method === "POST" && rest === "/scheduled")
              return json(res, 201, { post: await runtime.schedulePost(await readJson(req)) });
            const scheduledApprove = rest.match(/^\/scheduled\/([0-9a-f-]+)\/approve$/);
            if (method === "POST" && scheduledApprove)
              return json(res, 200, { post: await runtime.approveScheduledPost(scheduledApprove[1]) });
            if (method === "POST" && rest === "/kill-switch") {
              const body = await readJson(req);
              return json(res, 200, await runtime.setKillSwitch(Boolean(body.on), { viaUi: true }));
            }
            const campaignMatch = rest.match(/^\/([0-9a-f-]+)\/(run|pause|stop|approve-first-batch|delete|restore)$/);
            if (method === "POST" && campaignMatch) {
              const [, id, action] = campaignMatch;
              if (action === "delete") return json(res, 200, await runtime.deleteCampaign(id, await readJson(req)));
              if (action === "restore") return json(res, 200, await runtime.restoreCampaign(id));
              if (action === "run") return json(res, 200, await runtime.runCampaign(id));
              if (action === "approve-first-batch")
                return json(res, 200, await runtime.approveFirstBatch(id, { viaUi: true }));
              return json(res, 200, {
                campaign: await runtime.setCampaignState(id, action === "pause" ? "paused" : "stopped"),
              });
            }
          }
          if (menu === "chat") {
            if (method === "GET" && rest === "")
              return json(res, 200, { menu, identity: runtime.identity(), ...runtime.inbox() });
            if (method === "POST" && rest === "/draft") {
              const body = await readJson(req);
              return json(res, 201, { draft: await runtime.draftFollowup(body.leadId, body.text ?? null) });
            }
            if (method === "POST" && rest === "/reply-log") {
              const body = await readJson(req);
              return json(res, 200, await runtime.logReply(body.leadId, body.text, body.channel ?? "whatsapp"));
            }
            if (method === "POST" && rest === "/closing") {
              const body = await readJson(req);
              return json(res, 200, { lead: await runtime.markClosing(body.leadId) });
            }
            if (method === "POST" && rest === "/paid") {
              const body = await readJson(req);
              return json(res, 200, await runtime.markPaid(body.leadId, { amount: body.amount, paidAt: body.paidAt }));
            }
            if (method === "POST" && rest === "/send") {
              const body = await readJson(req);
              return json(res, 200, await runtime.sendDirect(body.channel ?? "whatsapp", body.leadId, body.text));
            }
            const draftMatch = rest.match(/^\/drafts\/([0-9a-f-]+)\/(approve|discard)$/);
            if (method === "POST" && draftMatch)
              return json(res, 200, {
                draft: await runtime.decideDraft(draftMatch[1], draftMatch[2] === "approve", { viaUi: true }),
              });
          }
          if (menu === "setting") {
            if (method === "GET" && rest === "")
              return json(res, 200, {
                menu,
                ...runtime.getSettings(entitlement),
                localModels: await runtime.localModelStatus().catch(() => null),
                channelAccounts: await runtime.channelAccountsView(entitlement),
                entitlement,
                email,
                taxMode: TAX_MODE,
                mcpPlugins: MCP_PLUGIN_IDS,
                mcpToolCounts: MCP_TOOL_COUNTS,
                googleRedirectUri: googleRedirectUri(),
                socialRedirectUris: Object.fromEntries(
                  ["instagram", "facebook", "threads", "linkedin", "tiktok"].map((platform) => [
                    platform,
                    `http://127.0.0.1:${daemonPort}/v1/setting/social/${platform}/callback`,
                  ]),
                ),
                socialWebhookUrls: Object.fromEntries(
                  ["instagram", "facebook", "threads", "linkedin", "tiktok"].map((platform) => [
                    platform,
                    `http://127.0.0.1:${daemonPort}/v1/webhooks/${platform}`,
                  ]),
                ),
              });
            if (method === "PUT" && rest === "") {
              const body = await readJson(req);
              const result = await runtime.setSetting(body.tab, body.values ?? {});
              await persistSecrets();
              return json(res, 200, result);
            }
            if (method === "POST" && rest === "/provider/models") {
              const body = await readJson(req).catch(() => ({}));
              const result = await runtime.listProviderModels(body);
              return json(res, 200, result);
            }
            if (method === "POST" && rest === "/provider/catalog/refresh") {
              await readJson(req).catch(() => ({}));
              const catalogCheck = await runtime.refreshProviderCatalogs({ force: true, reason: "manual" });
              const providerStatus = runtime.providerStatus();
              return json(res, 200, {
                ok: true,
                catalogCheck,
                catalog: providerStatus.catalog,
                models: providerStatus.catalog.models,
                entries: providerStatus.catalog.entries,
                label: catalogCheck.label,
                providerStatus,
              });
            }
            if (method === "POST" && rest === "/provider/test") {
              await readJson(req).catch(() => ({}));
              const result = await runtime.testProvider();
              await persistSecrets();
              return json(res, 200, result);
            }
            if (method === "GET" && rest === "/provider/local")
              return json(res, 200, { localModels: await runtime.localModelStatus() });
            if (method === "POST" && rest === "/provider/local/start") {
              const body = await readJson(req);
              const result = await runtime.startLocalModel(String(body.runtime || ""));
              await persistSecrets();
              return json(res, result.ok ? 200 : 400, result);
            }
            if (method === "POST" && rest === "/provider/local/install") {
              const body = await readJson(req);
              const result = await runtime.installLocalModel(String(body.runtime || ""));
              await persistSecrets();
              return json(res, result.ok ? 200 : 400, result);
            }
            if (method === "POST" && rest === "/provider/local/pull") {
              const body = await readJson(req);
              const result = await runtime.pullLocalModel(String(body.runtime || ""), String(body.model || ""));
              await persistSecrets();
              return json(res, result.ok ? 200 : 400, result);
            }
            const channelAdd = rest.match(/^\/channel\/([a-z]+)\/accounts$/);
            if (method === "POST" && channelAdd) {
              const account = await runtime.addChannelAccount(channelAdd[1], entitlement);
              return json(res, 201, { account, channelAccounts: await runtime.channelAccountsView(entitlement) });
            }
            const channelRemove = rest.match(/^\/channel\/([a-z]+)\/accounts\/([A-Za-z0-9-]+)\/remove$/);
            if (method === "POST" && channelRemove) {
              await runtime.removeChannelAccount(channelRemove[1], channelRemove[2], entitlement);
              await persistSecrets();
              return json(res, 200, { channelAccounts: await runtime.channelAccountsView(entitlement) });
            }
            const waSession = (accountId) =>
              runtime.channelAccount("whatsapp", accountId ?? "whatsapp-1")?.session ?? "crm-studio";
            if (method === "POST" && rest === "/whatsapp/link") {
              const body = await readJson(req).catch(() => ({}));
              return json(res, 200, await waha.link(waSession(body.accountId)));
            }
            if (method === "GET" && rest === "/whatsapp/qr")
              return json(res, 200, await waha.qr(waSession(url.searchParams.get("accountId"))));
            const waRepair = rest.match(/^\/whatsapp\/repair\/(start|status|switch|cancel)$/);
            if (method === "POST" && waRepair) {
              const body = await readJson(req).catch(() => ({}));
              const accountId = String(body.accountId ?? "whatsapp-1");
              try {
                const action = waRepair[1];
                const result =
                  action === "start"
                    ? await runtime.startWhatsappRepair(accountId, entitlement)
                    : action === "status"
                      ? await runtime.whatsappRepairStatus(accountId, entitlement)
                      : action === "switch"
                        ? await runtime.switchWhatsappRepair(accountId, entitlement)
                        : await runtime.cancelWhatsappRepair(accountId, entitlement);
                return json(res, 200, result);
              } catch (error) {
                return json(res, 400, { error: error.message, message: error.plainMessage ?? error.message });
              }
            }
            if (method === "POST" && rest === "/whatsapp/unlink") {
              const body = await readJson(req).catch(() => ({}));
              return json(res, 200, await runtime.unlinkWhatsapp(String(body.accountId ?? "whatsapp-1"), entitlement));
            }
            if (method === "POST" && rest === "/telegram/test") {
              const body = await readJson(req).catch(() => ({}));
              const token =
                channelSecrets[`telegramBotToken:${body.accountId ?? "telegram-1"}`] ?? channelSecrets.telegramBotToken;
              if (!token)
                return json(res, 200, {
                  ok: false,
                  label: "Telegram belum ditautkan",
                  nextStep: "Tempel token bot dari BotFather lalu simpan.",
                });
              try {
                const r = await fetch(`https://api.telegram.org/bot${token}/getMe`, {
                  signal: AbortSignal.timeout(10000),
                });
                const body = await r.json().catch(() => ({}));
                return json(
                  res,
                  200,
                  body.ok
                    ? { ok: true, label: `Telegram terhubung sebagai @${body.result?.username ?? "bot"}` }
                    : {
                        ok: false,
                        label: "Token Telegram ditolak",
                        nextStep: "Periksa token dari BotFather lalu simpan ulang.",
                      },
                );
              } catch {
                return json(res, 200, {
                  ok: false,
                  label: "Telegram belum bisa dihubungi",
                  nextStep: "Periksa koneksi internet lalu coba lagi.",
                });
              }
            }
            if (method === "POST" && rest.startsWith("/google")) {
              const body = await readJson(req).catch(() => ({}));
              const accountId = String(body.accountId ?? "google-1");
              try {
                if (rest === "/google/credentials") {
                  const status = runtime.google.saveCredentials(accountId, body);
                  await persistSecrets();
                  return json(res, 200, {
                    ok: true,
                    status,
                    channelAccounts: await runtime.channelAccountsView(entitlement),
                  });
                }
                if (rest === "/google/link/start")
                  return json(
                    res,
                    200,
                    runtime.google.startLink(accountId, { redirectUri: googleRedirectUri(), services: body.services }),
                  );
                if (rest === "/google/unlink") {
                  const status = await runtime.google.unlink(accountId);
                  await persistSecrets();
                  return json(res, 200, {
                    ok: true,
                    status,
                    channelAccounts: await runtime.channelAccountsView(entitlement),
                  });
                }
                if (rest === "/google/test") {
                  const result = await runtime.google.test(accountId);
                  await persistSecrets();
                  return json(res, 200, result);
                }
                if (rest === "/google/action") {
                  const result = await runtime.google.action(accountId, String(body.action ?? ""), body.params ?? {});
                  await persistSecrets();
                  return json(res, 200, { ok: true, result });
                }
                if (rest === "/google-scrape/test")
                  return json(
                    res,
                    200,
                    await runtime.google.placesTest(channelSecrets.googleApiKey || channelSecrets.mapsApiKey),
                  );
              } catch (error) {
                return json(res, 400, { error: error.message, message: error.plainMessage ?? null });
              }
            }
            const socialRoute = rest.match(
              /^\/social\/(instagram|facebook|threads|linkedin|tiktok)\/(credentials|link\/start|unlink|test|action|manual|session|session\/disable|session\/delete|pairing|kill)$/,
            );
            if (method === "POST" && socialRoute) {
              const platform = socialRoute[1];
              const action = socialRoute[2];
              const body = await readJson(req).catch(() => ({}));
              const accountId = String(body.accountId ?? `${platform}-1`);
              try {
                let result;
                if (action === "credentials") result = runtime.social.saveCredentials(platform, accountId, body);
                else if (action === "link/start")
                  result = runtime.social.startLink(platform, accountId, { redirectUri: body.redirectUri });
                else if (action === "unlink") result = await runtime.social.unlink(platform, accountId);
                else if (action === "test") result = await runtime.social.test(platform, accountId);
                else if (action === "action" && body.action === "session")
                  result = runtime.social.sessionAction(platform, accountId, {
                    ...(body.params ?? {}),
                    quietHours: runtime.dashboard().quietHours,
                    killSwitch: runtime.data.killSwitch,
                  });
                else if (action === "action")
                  result = await runtime.social.action(
                    platform,
                    accountId,
                    String(body.action ?? ""),
                    body.params ?? {},
                  );
                else if (action === "manual") result = runtime.social.manualPrepare(platform, accountId, body);
                else if (action === "session") result = runtime.social.acceptSessionRisk(platform, accountId, body);
                else if (action === "session/disable")
                  result = runtime.social.disableSession(platform, accountId, body);
                else if (action === "session/delete") result = runtime.social.deleteSession(platform, accountId);
                else if (action === "pairing") result = runtime.social.createPairing(platform, accountId);
                else if (action === "kill")
                  result = runtime.social.disableSession(platform, accountId, { deleteCookie: false, kill: true });
                await persistSecrets();
                return json(res, 200, {
                  ok: true,
                  result,
                  channelAccounts: await runtime.channelAccountsView(entitlement),
                });
              } catch (error) {
                return json(res, 400, { error: error.message, message: error.plainMessage ?? null });
              }
            }
            if (method === "POST" && rest === "/migration-import") {
              const body = await readJson(req);
              return json(res, 200, await runtime.importCsv(String(body.csv ?? ""), "old_migration"));
            }
          }
        } catch (error) {
          const code = String(error?.message ?? error);
          const status = code === "project_locked" ? 409 : code === "project_not_found" ? 404 : 400;
          return json(res, status, { error: code, message: error?.plainMessage ?? null });
        }
        return json(res, 404, { error: "not_found", menu, path });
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

  // Fixed loopback port so the Marketplace local listing names a real
  // address; fall back to ephemeral when taken (daemon.json is the truth
  // BINDER reads either way).
  const preferredPort = Number(process.env.CRM_STUDIO_PORT ?? 38471);
  await new Promise((resolve) => {
    server.once("error", () => server.listen(0, "127.0.0.1", resolve));
    server.listen(preferredPort, "127.0.0.1", resolve);
  });
  const port = server.address().port;
  daemonPort = port;
  await writeDaemonInfo(dataDir, { port, pid: process.pid, startedAt: now(), mcpPort: port, mcpToken });
  if (!store.data.loggedOut && installationEntitlement().runtime) {
    runtime.startWorker();
    runtimeState = "running";
  }

  return {
    alreadyRunning: false,
    dataDir,
    port,
    url: `http://127.0.0.1:${port}`,
    runtimeState: () => runtimeState,
    runtime,
    mcpToken,
    async close() {
      waha.stop();
      await runtime.stopWorker();
      runtime.stopLocalModels();
      if (runtimeState === "running" && stopRuntime) await stopRuntime(runtimeHandle);
      runtimeState = "stopped";
      await new Promise((resolve) => server.close(resolve));
      await clearDaemonInfo(dataDir);
      await lock.release();
    },
  };
}
