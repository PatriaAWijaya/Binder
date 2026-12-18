// Google Workspace OAuth + Places API (New) proof with a mock Google.
// No live claim: real consent needs Patria's own Google Cloud client.
import assert from "node:assert/strict";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { createDaemon } from "../src/daemon.mjs";
import { GOOGLE_SERVICES, GoogleWorkspace } from "../src/google.mjs";
import { CrmRuntime } from "../src/runtime.mjs";

const ALL_SCOPES = ["openid", "email", ...Object.values(GOOGLE_SERVICES).flatMap((s) => s.scopes)].join(" ");
const DAYTIME = Date.UTC(2027, 0, 15, 3, 0, 0);

function mockGoogle({ failToken = false } = {}) {
  const calls = [];
  let tokenSeq = 0;
  const fetchImpl = async (url, init = {}) => {
    const u = String(url);
    calls.push({ url: u, method: init.method ?? "GET", headers: init.headers ?? {}, body: init.body ?? "" });
    const json = (body, status = 200) => ({
      ok: status < 400,
      status,
      json: async () => body,
      text: async () => (typeof body === "string" ? body : JSON.stringify(body)),
    });
    if (u.includes("oauth2.googleapis.com/token")) {
      if (failToken) return json({ error: "invalid_client" }, 401);
      tokenSeq += 1;
      const form = new URLSearchParams(init.body);
      return json({
        access_token: `access-${tokenSeq}`,
        ...(form.get("grant_type") === "authorization_code" ? { refresh_token: "refresh-1" } : {}),
        expires_in: 3600,
        scope: ALL_SCOPES,
      });
    }
    if (u.includes("oauth2.googleapis.com/revoke")) return json({});
    if (u.includes("openidconnect.googleapis.com")) return json({ email: "owner@example.com", email_verified: true });
    if (u.includes("places.googleapis.com")) {
      assert.equal(init.headers["x-goog-api-key"], "places-key");
      assert.match(init.headers["x-goog-fieldmask"], /places\.displayName/);
      return json({
        places: [
          {
            id: "p1",
            displayName: { text: "Warung Sintetis" },
            formattedAddress: "Surabaya",
            internationalPhoneNumber: "+62 812-0000-0001",
            websiteUri: "https://example.com",
            types: ["restaurant"],
          },
          {
            id: "p2",
            displayName: { text: "Warung Duplikat" },
            formattedAddress: "Surabaya",
            internationalPhoneNumber: "+62 812-0000-0001",
            types: ["restaurant"],
          },
        ],
      });
    }
    if (u.includes("/gmail/v1/users/me/messages/send")) return json({ id: "sent-1" });
    if (u.includes("/gmail/v1/users/me/drafts")) return json({ id: "draft-1" });
    if (u.match(/\/gmail\/v1\/users\/me\/messages\/[^?]+/))
      return json({
        id: "m1",
        snippet: "halo",
        payload: {
          headers: [
            { name: "Subject", value: "Halo" },
            { name: "From", value: "a@example.com" },
          ],
        },
      });
    if (u.includes("/gmail/v1/users/me/messages")) return json({ messages: [{ id: "m1" }] });
    if (u.includes("upload/drive/v3/files")) return json({ id: "file-new", name: "catatan.txt" });
    if (u.includes("/drive/v3/files/") && u.includes("alt=media")) return json("isi file");
    if (u.includes("/drive/v3/files")) return json({ files: [{ id: "f1", name: "a.txt", mimeType: "text/plain" }] });
    if (u.includes(":batchUpdate")) return json({});
    if (u.match(/docs\.googleapis\.com\/v1\/documents\/[^:]+$/))
      return json({
        documentId: "doc1",
        title: "Judul",
        body: { content: [{ paragraph: { elements: [{ textRun: { content: "Isi dokumen\n" } }] } }] },
      });
    if (u.includes("docs.googleapis.com/v1/documents")) return json({ documentId: "doc-new", title: "Baru" });
    if (u.includes("sheets.googleapis.com") && init.method === "PUT") return json({ updatedCells: 1 });
    if (u.includes("sheets.googleapis.com")) return json({ range: "A1:B2", values: [["a", "b"]] });
    if (u.includes("calendar/v3") && init.method === "POST") return json({ id: "evt-1" });
    if (u.includes("calendar/v3"))
      return json({
        items: [
          {
            id: "evt-0",
            summary: "Rapat",
            start: { dateTime: "2027-01-16T03:00:00Z" },
            end: { dateTime: "2027-01-16T04:00:00Z" },
          },
        ],
      });
    return json({ error: "unmocked", url: u }, 404);
  };
  return { fetchImpl, calls };
}

async function linkedGoogle(options = {}) {
  const secrets = {};
  const mock = mockGoogle(options);
  let clock = DAYTIME;
  const google = new GoogleWorkspace(secrets, { fetchImpl: mock.fetchImpl, now: () => clock });
  google.saveCredentials("google-1", { clientId: "client-id", clientSecret: "client-secret", clientType: "desktop" });
  const { authUrl } = google.startLink("google-1", {
    redirectUri: "http://127.0.0.1:38471/v1/setting/google/callback",
    services: ["gmail", "drive", "docs", "sheets", "calendar"],
  });
  const state = new URL(authUrl).searchParams.get("state");
  const status = await google.handleCallback({ code: "code-1", state });
  return { google, secrets, mock, status, authUrl, setClock: (v) => (clock = v) };
}

async function approveProject(runtime) {
  const created = await runtime.createProject();
  await runtime.approveProject(created.activeProjectId, { agree: true });
}

test("oauth pkce consent, callback, status email, no secret in status", async () => {
  const { authUrl, status, secrets } = await linkedGoogle();
  const url = new URL(authUrl);
  assert.equal(url.origin + url.pathname, "https://accounts.google.com/o/oauth2/v2/auth");
  assert.equal(url.searchParams.get("code_challenge_method"), "S256");
  assert.equal(url.searchParams.get("access_type"), "offline");
  assert.match(url.searchParams.get("scope"), /gmail\.readonly/);
  assert.equal(status.connected, true);
  assert.equal(status.email, "owner@example.com");
  assert.deepEqual(status.services.sort(), ["calendar", "contacts", "docs", "drive", "gmail", "sheets"]);
  assert.equal(JSON.stringify(status).includes("client-secret"), false);
  assert.equal(JSON.stringify(status).includes("refresh-1"), false);
  assert.equal(secrets.googleAccounts["google-1"].refreshToken, "refresh-1");
});

test("workspace functions gmail drive docs sheets calendar", async () => {
  const { google } = await linkedGoogle();
  assert.equal((await google.action("google-1", "gmail.list", {})).messages[0].subject, "Halo");
  assert.equal(
    (await google.action("google-1", "gmail.send", { to: "a@example.com", subject: "S", body: "B" })).id,
    "sent-1",
  );
  assert.equal(
    (await google.action("google-1", "gmail.draft", { to: "a@example.com", subject: "S", body: "B" })).id,
    "draft-1",
  );
  assert.equal((await google.action("google-1", "drive.list", {})).files[0].name, "a.txt");
  assert.equal(
    (await google.action("google-1", "drive.upload", { name: "catatan.txt", content: "isi" })).id,
    "file-new",
  );
  assert.equal((await google.action("google-1", "drive.download", { fileId: "f1" })).contentText, "isi file");
  assert.match((await google.action("google-1", "docs.read", { documentId: "doc1" })).text, /Isi dokumen/);
  assert.equal((await google.action("google-1", "docs.create", { title: "Baru", body: "isi" })).documentId, "doc-new");
  assert.deepEqual((await google.action("google-1", "sheets.read", { spreadsheetId: "s1", range: "A1:B2" })).values, [
    ["a", "b"],
  ]);
  assert.equal(
    (await google.action("google-1", "sheets.write", { spreadsheetId: "s1", range: "A1", value: "x" })).updatedCells,
    1,
  );
  assert.equal((await google.action("google-1", "calendar.list", {})).events[0].summary, "Rapat");
  assert.equal(
    (
      await google.action("google-1", "calendar.create", {
        summary: "Baru",
        start: "2027-01-16T10:00",
        end: "2027-01-16T11:00",
      })
    ).id,
    "evt-1",
  );
  assert.equal((await google.test("google-1")).ok, true);
});

test("expired token refreshes, revoke disconnects, wrong credentials plain", async () => {
  const { google, secrets, setClock } = await linkedGoogle();
  secrets.googleAccounts["google-1"].expiresAt = DAYTIME - 1000;
  setClock(DAYTIME + 1000);
  assert.equal((await google.action("google-1", "gmail.list", {})).messages.length, 1);
  assert.equal(secrets.googleAccounts["google-1"].accessToken, "access-2");
  const after = await google.unlink("google-1");
  assert.equal(after.connected, false);
  assert.equal(secrets.googleAccounts["google-1"].refreshToken, undefined);
  await assert.rejects(() => google.action("google-1", "gmail.list", {}), /google_needs_consent|google_not_connected/);

  const bad = new GoogleWorkspace({}, { fetchImpl: mockGoogle({ failToken: true }).fetchImpl, now: () => DAYTIME });
  bad.saveCredentials("google-1", { clientId: "salah", clientSecret: "salah" });
  const { authUrl } = bad.startLink("google-1", { redirectUri: "http://127.0.0.1:38471/v1/setting/google/callback" });
  await assert.rejects(
    () => bad.handleCallback({ code: "x", state: new URL(authUrl).searchParams.get("state") }),
    (e) => e.message === "google_oauth_failed" && /Client ID/.test(e.plainMessage),
  );
  await assert.rejects(() => bad.handleCallback({ code: "x", state: "palsu" }), /google_state_invalid/);
});

test("needs consent when service scope not granted", async () => {
  const secrets = {
    googleAccounts: {
      "google-1": {
        clientId: "i",
        clientSecret: "s",
        accessToken: "a",
        expiresAt: DAYTIME + 3600_000,
        scopes: ["openid", "email"],
        email: "o@example.com",
      },
    },
  };
  const google = new GoogleWorkspace(secrets, { fetchImpl: mockGoogle().fetchImpl, now: () => DAYTIME });
  await assert.rejects(
    () => google.action("google-1", "gmail.list", {}),
    (e) => e.message === "google_needs_consent",
  );
});

test("places api new scrape dedup through runtime, tier limits", async () => {
  const dataDir = await mkdtemp(join(tmpdir(), "crm-google-"));
  const mock = mockGoogle();
  const runtime = await CrmRuntime.load(dataDir, {
    now: () => DAYTIME,
    secrets: { googleApiKey: "places-key" },
    fetchImpl: mock.fetchImpl,
  });
  await approveProject(runtime);
  const job = await runtime.scrapeStart({ sourceChannel: "maps", query: "restoran", city: "Surabaya" });
  assert.equal(job.state, "done");
  assert.equal(job.added, 1);
  assert.equal(job.duplicates, 1);
  assert.equal(runtime.data.leads[0].phone, "+6281200000001");
  assert.equal((await runtime.google.placesTest("places-key")).ok, true);
  for (const [entitlement, limit] of [
    [{ state: "active", tier: "basic" }, 1],
    [{ state: "active", tier: "business" }, 5],
    [{ state: "active", tier: "premium" }, 10],
    [{ state: "owner", tier: null }, 10],
  ]) {
    const view = await runtime.channelAccountsView(entitlement);
    assert.equal(view.channels.google.limit, limit);
    assert.equal(view.channels.google.available, true);
  }
});

test("daemon google routes gated, callback public with state, secrets persisted 0600 file only", async () => {
  const dataDir = await mkdtemp(join(tmpdir(), "crm-google-daemon-"));
  const mock = mockGoogle();
  const sent = [];
  const daemon = await createDaemon({
    dataDir,
    now: () => DAYTIME,
    mailer: async (m) => sent.push(m),
    deviceId: "google-device",
    googleFetch: mock.fetchImpl,
    authFetch: async (url, init) => {
      const body = JSON.parse(init.body);
      if (url.endsWith("/v1/auth/email/start"))
        return { ok: true, json: async () => ({ challengeId: "c1", expiresAt: DAYTIME + 600_000 }) };
      if (body.code !== "123456") return { ok: false, json: async () => ({ error: "bad" }) };
      return { ok: true, json: async () => ({ user: { email: "wijaya.patria@gmail.com", emailVerified: true } }) };
    },
  });
  const api = async (path, { method = "GET", token, body } = {}) => {
    const res = await fetch(`${daemon.url}${path}`, {
      method,
      headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = { text };
    }
    return { status: res.status, body: parsed };
  };
  try {
    assert.equal((await api("/v1/setting/google/test", { method: "POST", body: {} })).status, 401);
    await api("/v1/auth/start", { method: "POST", body: { email: "wijaya.patria@gmail.com" } });
    const token = (
      await api("/v1/auth/verify", { method: "POST", body: { email: "wijaya.patria@gmail.com", code: "123456" } })
    ).body.token;
    const saved = await api("/v1/setting/google/credentials", {
      method: "POST",
      token,
      body: { accountId: "google-1", clientId: "client-id", clientSecret: "client-secret" },
    });
    assert.equal(saved.status, 200);
    assert.equal(JSON.stringify(saved.body).includes("client-secret"), false);
    const start = await api("/v1/setting/google/link/start", {
      method: "POST",
      token,
      body: { accountId: "google-1", services: ["gmail"] },
    });
    const state = new URL(start.body.authUrl).searchParams.get("state");
    const cb = await fetch(`${daemon.url}/v1/setting/google/callback?code=code-1&state=${state}`);
    assert.equal(cb.status, 200);
    assert.match(await cb.text(), /Google terhubung/);
    const setting = await api("/v1/setting", { token });
    const acct = setting.body.channelAccounts.channels.google.accounts[0];
    assert.equal(acct.connected, true);
    assert.equal(acct.email, "owner@example.com");
    assert.match(setting.body.googleRedirectUri, /127\.0\.0\.1:\d+\/v1\/setting\/google\/callback/);
    const action = await api("/v1/setting/google/action", {
      method: "POST",
      token,
      body: { accountId: "google-1", action: "gmail.list", params: {} },
    });
    assert.equal(action.body.result.messages[0].subject, "Halo");
    const { readFile, stat } = await import("node:fs/promises");
    const secretsFile = await readFile(join(dataDir, "channel-secrets.json"), "utf8");
    assert.match(secretsFile, /refresh-1/);
    assert.equal((await stat(join(dataDir, "channel-secrets.json"))).mode & 0o777, 0o600);
    const runtimeState = await readFile(join(dataDir, "runtime-state.json"), "utf8");
    assert.equal(runtimeState.includes("client-secret"), false);
    assert.equal(runtimeState.includes("refresh-1"), false);
  } finally {
    await daemon.close();
  }
});
