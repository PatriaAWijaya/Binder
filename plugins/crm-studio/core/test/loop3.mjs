// Loop 3x proof: the full gate journey, three times, fresh data each round.
// Register -> menus locked -> order -> proof -> admin verify -> activate ->
// menus open -> second daemon refused. Exits non-zero on any failure and
// writes a JSON report next to this file's working directory.
import { generateKeyPairSync } from "node:crypto";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import vm from "node:vm";
import { createDaemon } from "../src/daemon.mjs";
import { OWNER_EMAIL } from "../src/entitlement.mjs";

// Cold-start UI simulation: run the exact scripts the daemon serves, in
// a vm with a minimal DOM, fake timers the test fires by hand, and a
// fetch the scenario controls (real daemon, dead, or hanging). This is
// the regression net for the "Memuat status…" hang: a renderer syntax
// error once killed the whole script before the rail ever rendered.
const scriptsOf = (html) => [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);

async function waitFor(fn) {
  for (let i = 0; i < 200; i += 1) {
    if (fn()) return true;
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  return fn();
}

function runUi(html, { token, fetchImpl }) {
  const els = {};
  const el = (id) =>
    (els[id] ??= {
      id,
      innerHTML: "",
      textContent: "",
      className: "",
      value: "",
      dataset: {},
      onclick: null,
      files: [],
    });
  el("rail");
  el("status").textContent = "Memuat status…";
  el("page");
  const store = new Map(token ? [["crmToken", token]] : []);
  const storage = {
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
  };
  const timers = [];
  let nextId = 1;
  let reloads = 0;
  const window = {};
  const sandbox = {
    window,
    document: { getElementById: el, querySelectorAll: () => [], documentElement: { dataset: {} } },
    localStorage: storage,
    fetch: fetchImpl,
    setTimeout: (cb, ms) => {
      const t = { id: nextId++, cb, ms, cleared: false };
      timers.push(t);
      return t.id;
    },
    clearTimeout: (id) => {
      const t = timers.find((x) => x.id === id);
      if (t) t.cleared = true;
    },
    location: {
      reload: () => {
        reloads += 1;
      },
    },
    AbortController,
    console,
  };
  vm.createContext(sandbox);
  for (const code of scriptsOf(html)) new vm.Script(code).runInContext(sandbox);
  return {
    els,
    storage,
    window,
    railAtBoot: els.rail.innerHTML,
    get reloads() {
      return reloads;
    },
    fireTimer(ms) {
      const t = timers.find((x) => !x.cleared && x.ms === ms);
      if (!t) return false;
      t.cleared = true;
      t.cb();
      return true;
    },
  };
}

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
  let daemon = await createDaemon({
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
    await api("/v1/auth/start", { method: "POST", body: { email } });
    const code = sent.at(-1).text.match(/(\d{6})/)[1];
    const verified = await api("/v1/auth/verify", { method: "POST", body: { email, code } });
    const token = verified.body.token;
    check("register+verify", Boolean(token));
    check("dashboard locked", (await api("/v1/dashboard", { token })).status === 403);
    check("runtime not started", starts === 0);
    const order = (await api("/v1/orders", { method: "POST", token, body: { tier: "business" } })).body.order;
    check("unique nominal", order.totalIdr > 1_000_000 && order.totalIdr <= 1_000_999);
    for (const [tier, price] of [
      ["basic", 600_000],
      ["premium", 1_500_000],
    ]) {
      const tierEmail = `loop${round}-${tier}@example.com`;
      await api("/v1/auth/start", { method: "POST", body: { email: tierEmail } });
      const tierCode = sent.at(-1).text.match(/(\d{6})/)[1];
      const tierToken = (await api("/v1/auth/verify", { method: "POST", body: { email: tierEmail, code: tierCode } }))
        .body.token;
      const tierOrder = (await api("/v1/orders", { method: "POST", token: tierToken, body: { tier } })).body.order;
      check(
        `${tier} plan order locked before payment`,
        tierOrder.totalIdr > price &&
          tierOrder.totalIdr <= price + 999 &&
          (await api("/v1/dashboard", { token: tierToken })).status === 403,
      );
    }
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
    check(
      "project draft opens database chat, locks campaign mass send",
      (await api("/v1/project", { token })).body.locked === true &&
        (await api("/v1/database", { token })).status === 200 &&
        (await api("/v1/campaign", { token })).status === 409 &&
        (await api("/v1/chat", { token })).status === 200,
    );
    const projectCreated = await api("/v1/project", { method: "POST", token, body: {} });
    const projectApproved = await api("/v1/project/approve", {
      method: "POST",
      token,
      body: { projectId: projectCreated.body.project.id, agree: true },
    });
    check(
      "project approve unlocks menus",
      projectCreated.status === 201 &&
        projectApproved.body.locked === false &&
        projectApproved.body.project.approved === true,
    );
    for (const menu of ["project", "dashboard", "database", "campaign", "chat", "setting"]) {
      check(`menu ${menu} open`, (await api(`/v1/${menu}`, { token })).status === 200);
    }
    // Runtime + MCP proof each round: synthetic import, six plugins list.
    const imported = await api("/v1/database/import", {
      method: "POST",
      token,
      body: { csv: "name,phone,city\nLoop Sintetis,081200000010,Surabaya" },
    });
    check("csv import synthetic", imported.body.added === 1);
    const info = JSON.parse(await readFile(join(dataDir, "daemon.json"), "utf8"));
    check("daemon.json mcp", Boolean(info.mcpPort && info.mcpToken));
    let mcpOk = 0;
    for (const plugin of ["crm-scrape", "crm-segment", "crm-followup", "crm-channels", "crm-memory", "crm-dashboard"]) {
      const res = await fetch(`${daemon.url}/mcp/${plugin}`, {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${info.mcpToken}` },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list", params: {} }),
      });
      const body = await res.json();
      if (res.status === 200 && body.result.tools.length > 0) mcpOk += 1;
    }
    check("six MCP plugins tools/list", mcpOk === 6);
    const dashboard = await api("/v1/dashboard", { token });
    check("dashboard real totals", dashboard.body.totals.leads === 1);
    check(
      "dashboard sketch arrays",
      Array.isArray(dashboard.body.accounts) &&
        Array.isArray(dashboard.body.projects) &&
        Array.isArray(dashboard.body.databasesByProject) &&
        Boolean(dashboard.body.inboxByFunnel),
    );
    const setting = await api("/v1/setting", { token });
    check(
      "provider setting status plain, no key",
      setting.body.tabs.includes("provider") &&
        setting.body.providerStatus.providers.length === 8 &&
        setting.body.providerStatus.providers.every((row) => row.catalog?.label) &&
        Boolean(setting.body.providerStatus.catalogCheck?.label) &&
        setting.body.providerStatus.keySet === false &&
        !JSON.stringify(setting.body.providerStatus).includes("providerApiKey"),
    );
    check(
      "channel status plain, no raw codes",
      !JSON.stringify(setting.body.channels).includes("not_configured") &&
        setting.body.channels.whatsapp.label.length > 0 &&
        setting.body.channels.messenger.nextStep.includes("Meta"),
    );

    // --- Standalone UI cold start, exact served page ---
    const appServed = await (await fetch(`${daemon.url}/`)).text();
    const adminServed = await (await fetch(`${daemon.url}/admin`)).text();
    let parseOk = true;
    try {
      for (const code of [...scriptsOf(appServed), ...scriptsOf(adminServed)]) new vm.Script(code);
    } catch {
      parseOk = false;
    }
    check("served app+admin scripts parse", parseOk && scriptsOf(appServed).length === 3);
    check("no admin/mcp token in served app", !appServed.includes(admin) && !appServed.includes(info.mcpToken));
    check(
      "sketch layout markers, no manual WAHA URL, no raw codes",
      appServed.includes("grid-template-columns:minmax(0,1fr) minmax(0,2fr)") &&
        appServed.includes("Akun terhubung") &&
        appServed.includes("Scrape Data") &&
        appServed.includes("Tulis Pesan Manual") &&
        appServed.includes("Generate AI") &&
        appServed.includes("Preview campaign") &&
        appServed.includes("Jumlah varian") &&
        appServed.includes("campVariantCount") &&
        !appServed.includes("Varian B") &&
        !appServed.includes("Langkah lanjutan") &&
        !appServed.includes("Tugas manual") &&
        !appServed.includes("Pesan lanjutan") &&
        appServed.includes("Tautkan WhatsApp") &&
        !appServed.includes("URL WAHA") &&
        !appServed.includes("not_configured") &&
        !appServed.includes("provider_not_configured"),
    );
    const realFetch = (path, opts) => fetch(`${daemon.url}${path}`, opts);

    // First screen: three plan cards + small existing-account card, no owner menu.
    let ui = runUi(appServed, { fetchImpl: realFetch });
    await waitFor(() => ui.els.page.innerHTML.includes("Sudah punya akun"));
    check(
      "login first screen: Basic Business Premium cards, existing card, no owner menu",
      [
        "Basic",
        "Rp600.000",
        "1 akun per tab",
        "Business",
        "Rp1.000.000",
        "5 akun per tab",
        "Premium",
        "Rp1.500.000",
        "10 akun per tab",
        "Plugin MCP untuk agen BINDER",
        "Sudah punya akun",
      ].every((t) => ui.els.page.innerHTML.includes(t)) &&
        !ui.els.page.innerHTML.includes("Masuk sebagai owner") &&
        !appServed.includes("owner-login") &&
        ui.els.page.innerHTML.includes("/ tahun") &&
        !ui.els.page.innerHTML.includes("/ channel") &&
        !appServed.includes("PPN") &&
        appServed.includes("grid-template-columns:repeat(3,minmax(260px,1fr))") &&
        appServed.includes("@media(max-width:980px){.plan-grid{grid-template-columns:minmax(0,1fr)}") &&
        appServed.includes(".plan-card:hover,.plan-card:focus-within{transform:scale(1.03)") &&
        appServed.includes("@media(prefers-reduced-motion:reduce)"),
    );

    // Nonowner: registration done, no payment yet -> locked rail, transfer order.
    const email2 = `loop${round}-nonowner@example.com`;
    await api("/v1/auth/start", { method: "POST", body: { email: email2 } });
    const code2 = sent.at(-1).text.match(/(\d{6})/)[1];
    const token2 = (await api("/v1/auth/verify", { method: "POST", body: { email: email2, code: code2 } })).body.token;
    ui = runUi(appServed, { token: token2, fetchImpl: realFetch });
    check("rail renders before async status", ui.railAtBoot.includes("Dashboard") && ui.railAtBoot.includes("Setting"));
    check(
      "icon rail: svg icons, hover/focus tooltip, aria-label, 64px rail, 48px targets",
      (ui.railAtBoot.match(/<svg/g) || []).length >= 5 &&
        ui.railAtBoot.includes('class="tip"') &&
        ui.railAtBoot.includes('aria-label="Dashboard') &&
        ui.railAtBoot.includes('aria-label="Setting') &&
        appServed.includes("grid-template-columns:64px") &&
        appServed.includes("nav button:hover .tip") &&
        appServed.includes("nav button:focus-visible .tip") &&
        appServed.includes("width:48px;height:48px") &&
        appServed.includes("pointer-events:none") &&
        appServed.includes('viewBox="0 0 160 160"') &&
        appServed.includes("aspect-ratio:1/1") &&
        appServed.includes(".ring{width:160px;height:160px") &&
        appServed.includes("flex:none") &&
        appServed.includes('["channel","Channel"]') &&
        appServed.includes("Tambah akun") &&
        appServed.includes("Hapus akun kosong") &&
        appServed.includes("Batas 1 akun per channel"),
    );
    await waitFor(() => ui.els.page.innerHTML.includes("Pilih paket"));
    check(
      "nonowner cold start: locked rail + transfer order",
      ui.els.rail.innerHTML.includes("terkunci") &&
        ui.els.page.innerHTML.includes("transfer bank") &&
        ui.els.status.textContent.includes(email2) &&
        ui.window.__crmReady === true,
    );

    // Owner: BINDER-asserted activation + shell session -> all menus open.
    await api("/v1/admin/owner-activate", {
      method: "POST",
      admin,
      body: { email: OWNER_EMAIL, verifiedAt: Date.now() },
    });
    const ownerToken = (await api("/v1/admin/owner-session", { method: "POST", admin, body: {} })).body.token;
    ui = runUi(appServed, { token: ownerToken, fetchImpl: realFetch });
    await waitFor(
      () =>
        ui.els.status.textContent.includes(`Masuk sebagai ${OWNER_EMAIL}`) &&
        ui.els.page.innerHTML.includes("List Connected Account"),
    );
    check(
      "owner cold start: Dashboard/Database/Campaign/Chat/Setting open",
      ["Dashboard", "Database", "Campaign", "Chat", "Setting"].every((m) => ui.els.rail.innerHTML.includes(m)) &&
        !ui.els.rail.innerHTML.includes("terkunci") &&
        ui.els.status.textContent.includes(`Masuk sebagai ${OWNER_EMAIL}`) &&
        ui.window.__crmReady === true,
    );

    // Expired/unknown session -> sign-in, stale token cleared, no hang.
    ui = runUi(appServed, { token: "sesi-kedaluwarsa", fetchImpl: realFetch });
    await waitFor(() => ui.els.page.innerHTML.includes("Sudah punya akun"));
    check(
      "expired session goes to auth, token cleared",
      ui.storage.getItem("crmToken") === null && ui.els.status.textContent.includes("Sesi tidak berlaku"),
    );

    // Daemon dead at cold start -> plain retry, and retry recovers.
    let dead = true;
    ui = runUi(appServed, {
      token: ownerToken,
      fetchImpl: (path, opts) => (dead ? Promise.reject(new TypeError("fetch failed")) : realFetch(path, opts)),
    });
    await waitFor(() => typeof ui.els.retryLoad?.onclick === "function");
    check(
      "daemon dead: retry shown, rail already up",
      ui.railAtBoot.includes("Setting") &&
        ui.els.page.innerHTML.includes("Coba lagi") &&
        ui.els.status.textContent.includes("belum terhubung"),
    );
    dead = false;
    ui.els.retryLoad.onclick();
    await waitFor(
      () =>
        ui.els.status.textContent.includes(`Masuk sebagai ${OWNER_EMAIL}`) &&
        ui.els.page.innerHTML.includes("List Connected Account"),
    );
    check(
      "retry after daemon back opens owner menus",
      !ui.els.rail.innerHTML.includes("terkunci") && ui.els.status.textContent.includes(`Masuk sebagai ${OWNER_EMAIL}`),
    );

    // Hanging daemon: watchdog fires first with a reload retry, then the
    // api AbortController timeout settles the load into the retry view.
    ui = runUi(appServed, {
      token: ownerToken,
      fetchImpl: (_path, opts) =>
        new Promise((_, reject) => {
          opts.signal?.addEventListener("abort", () => {
            const err = new Error("aborted");
            err.name = "AbortError";
            reject(err);
          });
        }),
    });
    const watchdogFired = ui.fireTimer(12000);
    check(
      "watchdog: plain message + Coba lagi, no silent hang",
      watchdogFired &&
        ui.els.status.textContent.includes("belum bisa memuat status") &&
        typeof ui.els.retryBoot?.onclick === "function",
    );
    ui.els.retryBoot.onclick();
    const timeoutFired = ui.fireTimer(8000);
    await waitFor(() => typeof ui.els.retryLoad?.onclick === "function");
    check(
      "api timeout settles to retry view",
      ui.reloads === 1 && timeoutFired && ui.els.status.textContent.includes("belum terhubung"),
    );

    const second = await createDaemon({ dataDir });
    check("second daemon refused", second.alreadyRunning === true);
    // Persistent session: restart daemon on same data, owner token still opens.
    await daemon.close();
    daemon = await createDaemon({
      dataDir,
      mailer: async (mail) => sent.push(mail),
      authorityKeyFile: keyFile,
      publicKeyHex: publicHex,
      deviceId: `loop-device-${round}`,
    });
    const afterRestart = await fetch(`${daemon.url}/v1/entitlement`, {
      headers: { authorization: `Bearer ${ownerToken}` },
    });
    const afterBody = await afterRestart.json();
    ui = runUi(appServed, { token: ownerToken, fetchImpl: (path, opts) => fetch(`${daemon.url}${path}`, opts) });
    await waitFor(
      () =>
        ui.els.status.textContent.includes(`Masuk sebagai ${OWNER_EMAIL}`) &&
        ui.els.page.innerHTML.includes("List Connected Account"),
    );
    check(
      "session persists across daemon/app restart, no login screen",
      afterRestart.status === 200 &&
        afterBody.entitlement.state === "owner" &&
        !ui.els.page.innerHTML.includes("Sudah punya akun"),
    );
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
