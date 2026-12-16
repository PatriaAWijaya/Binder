// SocialLinks proof with mock platform APIs. No live claim: real consent,
// app review, and webhook relay need the user's own developer apps.
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import test from "node:test";
import { RISK_TEXT, RISK_TEXT_VERSION, SOCIAL_PLATFORMS, SocialLinks } from "../src/social.mjs";

const DAYTIME = Date.UTC(2027, 0, 15, 3, 0, 0); // 10:00 WIB
const REDIRECT = "https://relay.example.com/social/callback";

function mockPlatforms() {
  const calls = [];
  const fetchImpl = async (url, init = {}) => {
    const u = String(url);
    calls.push({ url: u, method: init.method ?? "GET", headers: init.headers ?? {}, body: init.body ?? "" });
    const json = (body, status = 200) => ({
      ok: status < 400,
      status,
      headers: { get: () => null },
      json: async () => body,
      text: async () => JSON.stringify(body),
    });
    // Token endpoints.
    if (u.includes("graph.facebook.com/v21.0/oauth/access_token"))
      return json({ access_token: "meta-token", token_type: "bearer", expires_in: 3600 });
    if (u.includes("graph.threads.net/oauth/access_token"))
      return json({ access_token: "threads-token", user_id: 777 });
    if (u.includes("linkedin.com/oauth/v2/accessToken"))
      return json({
        access_token: "li-token",
        expires_in: 3600,
        scope: "openid profile w_member_social",
        refresh_token: "li-refresh",
      });
    if (u.includes("open.tiktokapis.com/v2/oauth/token/"))
      return json({
        access_token: "tt-token",
        expires_in: 3600,
        open_id: "tt-open",
        refresh_token: "tt-refresh",
        scope: "user.info.basic,video.publish",
      });
    // Revoke endpoints.
    if (u.includes("/me/permissions")) return json({ success: true });
    if (u.includes("linkedin.com/oauth/v2/revoke")) return json({});
    if (u.includes("open.tiktokapis.com/v2/oauth/revoke/")) return json({ error: { code: "ok" } });
    // Profiles.
    if (u.includes("graph.threads.net/v1.0/me?fields"))
      return json({ id: "777", username: "tokothreads", name: "Toko Threads" });
    if (u.includes("api.linkedin.com/v2/userinfo"))
      return json({ sub: "li-person", name: "Patria Uji", email: "uji@example.com" });
    if (u.includes("open.tiktokapis.com/v2/user/info/"))
      return json({
        data: { user: { open_id: "tt-open", display_name: "Toko TikTok", username: "tokotiktok", follower_count: 42 } },
      });
    if (u.includes("graph.facebook.com/v21.0/1789?fields"))
      return json({ id: "1789", username: "tokoig", name: "Toko IG" });
    if (u.includes("graph.facebook.com/v21.0/me?fields")) return json({ id: "fb-user", name: "Toko FB" });
    // Facebook and Instagram actions.
    if (u.includes("/feed")) return json({ id: "page-post-1" });
    if (u.includes("/comments")) return json({ id: "comment-1" });
    if (u.includes("/me/messages")) return json({ recipient_id: "psid-1", message_id: "mid-1" });
    if (u.includes("/conversations")) return json({ data: [{ id: "conv-1", snippet: "halo" }] });
    if (u.includes("/insights")) return json({ data: [{ name: "reach", values: [{ value: 10 }] }] });
    if (u.includes("/media_publish")) return json({ id: "ig-media-1" });
    if (u.endsWith("/media") || u.includes("/media?")) return json({ id: "ig-container-1" });
    // Threads actions, two steps.
    if (u.includes("/me/threads_publish")) return json({ id: "thread-post-1" });
    if (u.includes("/me/threads")) return json({ id: "threads-container-1" });
    if (u.includes("threads_insights")) return json({ data: [{ name: "views", values: [{ value: 99 }] }] });
    // LinkedIn actions.
    if (u.includes("/ugcPosts")) return json({ id: "urn:li:share:1" });
    if (u.includes("organizationalEntityShareStatistics"))
      return json({ elements: [{ totalShareStatistics: { impressionCount: 5 } }] });
    // TikTok actions.
    if (u.includes("/post/publish/video/init/"))
      return json({ data: { publish_id: "tt-publish-1" }, error: { code: "ok" } });
    return json({ error: "unmocked", url: u }, 404);
  };
  return { calls, fetchImpl };
}

function make({ onEvent } = {}) {
  const secrets = {};
  const { calls, fetchImpl } = mockPlatforms();
  let nowMs = DAYTIME;
  const social = new SocialLinks(secrets, { now: () => nowMs, fetchImpl, onEvent });
  return {
    secrets,
    calls,
    social,
    setNow: (v) => {
      nowMs = v;
    },
    now: () => nowMs,
  };
}

function saveAll(social, accountId = "acct-1") {
  for (const platform of Object.keys(SOCIAL_PLATFORMS)) {
    social.saveCredentials(platform, accountId, {
      appId: `${platform}-app-id`,
      appSecret: `${platform}-app-secret`,
      redirectUri: REDIRECT,
      webhookSecret: `${platform}-webhook-secret`,
      pageId: "page-123",
      igUserId: "1789",
      organizationId: "org-9",
    });
  }
}

async function connect(social, platform, accountId = "acct-1") {
  const { authUrl } = social.startLink(platform, accountId, { redirectUri: REDIRECT });
  const state = new URL(authUrl).searchParams.get("state");
  return social.handleCallback({ platform, code: "code-1", state });
}

test("platform definitions are complete and honest", () => {
  assert.deepEqual(Object.keys(SOCIAL_PLATFORMS).sort(), ["facebook", "instagram", "linkedin", "threads", "tiktok"]);
  for (const def of Object.values(SOCIAL_PLATFORMS)) {
    assert.ok(def.name && def.authUrl && def.tokenUrl && def.apiBase && def.manualUrl);
    assert.ok(def.scopes.length > 0);
    for (const action of ["post", "comment", "dm", "inbox", "analytics"]) {
      assert.ok(["official", "manual", "unsupported"].includes(def.capabilities[action].state), action);
      assert.ok(def.capabilities[action].note.length > 10);
    }
    for (const step of ["developer", "app", "review", "webhook", "relay"]) assert.ok(def.guide[step].length > 10, step);
    assert.equal(def.guide.steps.length, 5);
  }
  assert.equal(SOCIAL_PLATFORMS.tiktok.capabilities.dm.state, "unsupported");
  assert.equal(SOCIAL_PLATFORMS.threads.capabilities.dm.state, "unsupported");
  assert.ok(RISK_TEXT_VERSION && RISK_TEXT.includes("30 hari"));
});

test("credentials save, status hides secrets, blank secret is preserved", async () => {
  const { secrets, social } = make();
  saveAll(social);
  const status = social.status("facebook", "acct-1");
  assert.equal(status.state, "stopped");
  assert.equal(status.connected, false);
  assert.equal(status.appIdSet, true);
  assert.equal(status.manualReady, true);
  assert.equal(status.session.enabled, false);
  const shown = JSON.stringify(status);
  assert.ok(!shown.includes("facebook-app-secret"));
  assert.ok(!shown.includes("facebook-webhook-secret"));

  // Blank secret keeps the stored one, loopback http redirect is allowed.
  social.saveCredentials("facebook", "acct-1", {
    appId: "facebook-app-id",
    appSecret: "",
    redirectUri: "http://127.0.0.1:3210/callback",
  });
  assert.equal(secrets.socialAccounts["facebook:acct-1"].appSecret, "facebook-app-secret");
  // Plain http to a public host is rejected.
  assert.throws(
    () =>
      social.saveCredentials("facebook", "acct-1", { appId: "x", redirectUri: "http://relay.example.com/callback" }),
    (e) => e.code === "social_redirect_invalid" && e.plainMessage.includes("HTTPS"),
  );
  // Waiting review state shows plain.
  social.saveCredentials("facebook", "acct-1", { appId: "facebook-app-id", reviewState: "submitted" });
  assert.equal(social.status("facebook", "acct-1").state, "waiting_review");
});

test("auth URLs carry the right params per platform", () => {
  const { social } = make();
  saveAll(social);

  const fb = new URL(social.startLink("facebook", "acct-1", { redirectUri: REDIRECT }).authUrl);
  assert.equal(fb.origin + fb.pathname, "https://www.facebook.com/v21.0/dialog/oauth");
  assert.equal(fb.searchParams.get("client_id"), "facebook-app-id");
  assert.equal(fb.searchParams.get("response_type"), "code");
  assert.ok(fb.searchParams.get("scope").includes("pages_manage_posts"));
  assert.ok(fb.searchParams.get("state"));

  const ig = new URL(social.startLink("instagram", "acct-1", { redirectUri: REDIRECT }).authUrl);
  assert.equal(ig.origin + ig.pathname, "https://www.facebook.com/v21.0/dialog/oauth");
  assert.ok(ig.searchParams.get("scope").includes("instagram_content_publish"));

  const th = new URL(social.startLink("threads", "acct-1", { redirectUri: REDIRECT }).authUrl);
  assert.equal(th.origin + th.pathname, "https://threads.net/oauth/authorize");
  assert.equal(th.searchParams.get("client_id"), "threads-app-id");
  assert.ok(th.searchParams.get("scope").includes("threads_content_publish"));

  const li = new URL(social.startLink("linkedin", "acct-1", { redirectUri: REDIRECT }).authUrl);
  assert.equal(li.origin + li.pathname, "https://www.linkedin.com/oauth/v2/authorization");
  assert.equal(li.searchParams.get("response_type"), "code");
  assert.ok(li.searchParams.get("code_challenge"));
  assert.equal(li.searchParams.get("code_challenge_method"), "S256");

  const tt = new URL(social.startLink("tiktok", "acct-1", { redirectUri: REDIRECT }).authUrl);
  assert.equal(tt.origin + tt.pathname, "https://www.tiktok.com/v2/auth/authorize/");
  assert.equal(tt.searchParams.get("client_key"), "tiktok-app-id");
  assert.equal(tt.searchParams.get("response_type"), "code");
  assert.ok(tt.searchParams.get("scope").includes("video.publish"));
});

test("callback exchanges token, stores profile, wrong state fails plain", async () => {
  const { secrets, calls, social } = make();
  saveAll(social);

  await assert.rejects(
    () => social.handleCallback({ platform: "facebook", code: "code-1", state: "bukan-state" }),
    (e) => e.code === "social_state_invalid" && Boolean(e.plainMessage),
  );
  await assert.rejects(
    () => social.handleCallback({ platform: "facebook", error: "access_denied", state: "x" }),
    (e) => e.code === "social_consent_denied",
  );

  const fb = await connect(social, "facebook");
  assert.equal(fb.state, "connected");
  assert.equal(fb.connected, true);
  assert.equal(fb.profile.name, "Toko FB");
  assert.ok(secrets.socialAccounts["facebook:acct-1"].accessToken);
  assert.ok(!JSON.stringify(fb).includes("meta-token"));
  assert.ok(calls.some((c) => c.url.includes("oauth/access_token") && c.url.includes("code=code-1")));

  const li = await connect(social, "linkedin");
  assert.equal(li.state, "connected");
  assert.equal(li.profile.name, "Patria Uji");
  const liTokenCall = calls.find((c) => c.url.includes("linkedin.com/oauth/v2/accessToken"));
  const form = new URLSearchParams(liTokenCall.body);
  assert.equal(form.get("grant_type"), "authorization_code");
  assert.ok(form.get("code_verifier"), "PKCE verifier sent to LinkedIn");

  const tt = await connect(social, "tiktok");
  assert.equal(tt.profile.username, "tokotiktok");

  const tested = await social.test("facebook", "acct-1");
  assert.equal(tested.ok, true);
  assert.ok(tested.label.includes("Toko FB"));
});

test("official actions: facebook post, instagram and threads two-step, linkedin, tiktok", async () => {
  const { calls, social } = make();
  saveAll(social);
  for (const platform of Object.keys(SOCIAL_PLATFORMS)) await connect(social, platform);

  const fbPost = await social.action("facebook", "acct-1", "post", {
    text: "Promo hari ini",
    url: "https://example.com",
  });
  assert.equal(fbPost.id, "page-post-1");
  assert.ok(calls.some((c) => c.url.includes("/page-123/feed") && c.method === "POST"));

  const igPost = await social.action("instagram", "acct-1", "post", {
    text: "Promo",
    imageUrl: "https://example.com/a.jpg",
  });
  assert.equal(igPost.id, "ig-media-1");
  const igCalls = calls.filter((c) => c.url.includes("/1789/media"));
  assert.equal(igCalls.length, 2, "container then publish");

  const thPost = await social.action("threads", "acct-1", "post", { text: "Halo Threads" });
  assert.equal(thPost.id, "thread-post-1");
  assert.ok(calls.some((c) => c.url.includes("/me/threads") && c.method === "POST"));
  assert.ok(calls.some((c) => c.url.includes("/me/threads_publish")));

  const liPost = await social.action("linkedin", "acct-1", "post", { text: "Halo LinkedIn" });
  assert.equal(liPost.id, "urn:li:share:1");
  const ugc = calls.find((c) => c.url.includes("/ugcPosts"));
  assert.equal(JSON.parse(ugc.body).author, "urn:li:organization:org-9");

  const ttPost = await social.action("tiktok", "acct-1", "post", {
    text: "Video promo",
    videoUrl: "https://example.com/v.mp4",
  });
  assert.equal(ttPost.id, "tt-publish-1");
  assert.ok(ttPost.label.includes("privat"));

  const analytics = await social.action("tiktok", "acct-1", "analytics", {});
  assert.equal(analytics.data.data.user.follower_count, 42);
});

test("unsupported and not-connected actions fail plain, never fake", async () => {
  const { social } = make();
  saveAll(social);
  await connect(social, "tiktok");
  await assert.rejects(
    () => social.action("tiktok", "acct-1", "dm", { text: "halo", recipientId: "x" }),
    (e) => e.code === "social_unsupported" && e.plainMessage.includes("tidak menyediakan API DM"),
  );
  await assert.rejects(
    () => social.action("threads", "acct-1", "dm", { text: "halo" }),
    (e) => e.code === "social_unsupported",
  );
  await assert.rejects(
    () => social.action("facebook", "acct-1", "post", { text: "halo" }),
    (e) => e.code === "social_not_connected" && Boolean(e.plainMessage),
  );
});

test("manual prepare returns checklist and never claims sent", () => {
  const { secrets, social } = make();
  const prepared = social.manualPrepare("threads", "acct-9", { action: "post", text: "Promo manual" });
  assert.equal(prepared.sent, false);
  assert.equal(prepared.executed, false);
  assert.ok(prepared.manualUrl.includes("threads.net/intent/post"));
  assert.ok(prepared.checklist.length >= 4);
  assert.ok(prepared.label.includes("Belum terkirim"));
  assert.ok(secrets.socialAccounts["threads:acct-9"].lastManualAt);
  assert.equal(social.status("threads", "acct-9").manualReady, true);
});

test("session risk: consent, expiry, rate, quiet, kill, captcha halt, delete", () => {
  const { secrets, social, setNow, now } = make();
  assert.throws(
    () => social.acceptSessionRisk("instagram", "acct-1", { ack: false }),
    (e) => e.code === "social_risk_not_accepted" && e.plainMessage.includes("diblokir"),
  );
  assert.throws(
    () => social.acceptSessionRisk("instagram", "acct-1", { ack: true, ttlDays: 31 }),
    (e) => e.code === "social_session_ttl_invalid",
  );
  const status = social.acceptSessionRisk("instagram", "acct-1", {
    ack: true,
    cookie: "sessionid=rahasia-cookie",
    ttlDays: 7,
    ratePerHour: 2,
    ratePerDay: 5,
  });
  assert.equal(status.state, "session_ready");
  assert.equal(status.session.enabled, true);
  assert.equal(status.session.consentVersion, RISK_TEXT_VERSION);
  assert.ok(!JSON.stringify(status).includes("rahasia-cookie"));
  const stored = secrets.socialAccounts["instagram:acct-1"].session;
  assert.equal(stored.cookie, "sessionid=rahasia-cookie");
  assert.ok(stored.consentHash && stored.consentAt && stored.consentExpiresAt > now());

  // Kill switch and quiet hours gate before queueing.
  assert.throws(
    () => social.sessionAction("instagram", "acct-1", { action: "post", text: "x", killSwitch: true }),
    (e) => e.code === "social_kill_switch",
  );
  assert.throws(
    () =>
      social.sessionAction("instagram", "acct-1", {
        action: "post",
        text: "x",
        quietHours: { start: "09:00", end: "11:00" },
      }),
    (e) => e.code === "social_quiet_hours",
  );

  const first = social.sessionAction("instagram", "acct-1", { action: "post", text: "Promo sesi", target: "feed" });
  assert.equal(first.state, "waiting_extension");
  assert.equal(first.sent, false);
  assert.equal(first.executed, false);
  const job = secrets.socialAccounts["instagram:acct-1"].sessionJobs[0];
  assert.equal(job.status, "queued");
  assert.ok(!JSON.stringify(job).includes("Promo sesi"), "job stores metadata only");

  social.sessionAction("instagram", "acct-1", { action: "comment", text: "kedua" });
  assert.throws(
    () => social.sessionAction("instagram", "acct-1", { action: "comment", text: "ketiga" }),
    (e) => e.code === "social_rate_limited",
  );

  // Pairing, heartbeat, then captcha halts the session.
  const { pairingToken } = social.createPairing("instagram", "acct-1");
  assert.throws(
    () => social.recordExtensionEvent("instagram", "acct-1", { pairingToken: "salah", event: "heartbeat" }),
    (e) => e.code === "social_pairing_invalid",
  );
  const beat = social.recordExtensionEvent("instagram", "acct-1", { pairingToken, event: "heartbeat" });
  assert.equal(beat.state, "session_ready");
  const halted = social.recordExtensionEvent("instagram", "acct-1", { pairingToken, event: "captcha" });
  assert.equal(halted.state, "halted");
  assert.equal(social.status("instagram", "acct-1").session.haltedReason, "captcha");
  assert.throws(
    () => social.sessionAction("instagram", "acct-1", { action: "post", text: "x" }),
    (e) => e.code === "social_session_halted",
  );

  // Re-consent clears the halt, expiry then blocks queueing.
  social.acceptSessionRisk("instagram", "acct-1", { ack: true, ttlDays: 1, ratePerHour: 10, ratePerDay: 50 });
  assert.equal(social.status("instagram", "acct-1").state, "session_ready");
  setNow(now() + 2 * 86_400_000);
  assert.throws(
    () => social.sessionAction("instagram", "acct-1", { action: "post", text: "x" }),
    (e) => e.code === "social_session_consent_expired",
  );

  // Disable keeps cookie by default, delete removes session and cookie.
  social.disableSession("instagram", "acct-1");
  assert.equal(secrets.socialAccounts["instagram:acct-1"].session.cookie, "sessionid=rahasia-cookie");
  social.deleteSession("instagram", "acct-1");
  assert.equal(secrets.socialAccounts["instagram:acct-1"].session, undefined);
  assert.ok(!JSON.stringify(secrets.socialAccounts["instagram:acct-1"]).includes("rahasia-cookie"));
});

test("webhook hub verify, signature, normalize, dedupe", async () => {
  const received = [];
  const { secrets, social } = make({ onEvent: (event) => received.push(event) });
  saveAll(social);

  const verify = await social.handleWebhook("facebook", {
    query: { "hub.mode": "subscribe", "hub.verify_token": "facebook-webhook-secret", "hub.challenge": "tantangan-123" },
  });
  assert.equal(verify.challenge, "tantangan-123");
  await assert.rejects(
    () =>
      social.handleWebhook("facebook", {
        query: { "hub.mode": "subscribe", "hub.verify_token": "salah", "hub.challenge": "x" },
      }),
    (e) => e.code === "social_webhook_verify_failed",
  );

  const payload = JSON.stringify({
    object: "page",
    entry: [
      {
        id: "page-123",
        time: 1700000000,
        messaging: [
          {
            sender: { id: "psid-9" },
            recipient: { id: "page-123" },
            timestamp: 1700000000000,
            message: { mid: "mid-webhook-1", text: "Harga berapa?" },
          },
        ],
      },
    ],
  });
  const signature = `sha256=${createHmac("sha256", "facebook-app-secret").update(payload).digest("hex")}`;
  const first = await social.handleWebhook("facebook", {
    headers: { "x-hub-signature-256": signature },
    body: payload,
  });
  assert.equal(first.events.length, 1);
  assert.equal(first.events[0].type, "message");
  assert.equal(first.events[0].text, "Harga berapa?");
  assert.equal(received.length, 1);

  const second = await social.handleWebhook("facebook", {
    headers: { "x-hub-signature-256": signature },
    body: payload,
  });
  assert.equal(second.events.length, 0);
  assert.equal(second.duplicates, 1);
  assert.equal(received.length, 1, "onEvent not called for duplicates");
  assert.deepEqual(secrets.socialAccounts["facebook:acct-1"].webhookEventIds, ["mid-webhook-1"]);

  await assert.rejects(
    () => social.handleWebhook("facebook", { headers: { "x-hub-signature-256": "sha256=deadbeef" }, body: payload }),
    (e) => e.code === "social_webhook_signature_invalid",
  );
  // Unsigned relay events for other platforms are rejected plain.
  await assert.rejects(
    () => social.handleWebhook("tiktok", { headers: {}, body: JSON.stringify({ event: "video.publish.complete" }) }),
    (e) => e.code === "social_webhook_signature_invalid",
  );
});

test("unlink revokes best effort and deletes tokens, forget removes account", async () => {
  const { secrets, calls, social } = make();
  saveAll(social);
  await connect(social, "facebook");
  assert.ok(secrets.socialAccounts["facebook:acct-1"].accessToken);
  const status = await social.unlink("facebook", "acct-1");
  assert.equal(status.connected, false);
  assert.equal(secrets.socialAccounts["facebook:acct-1"].accessToken, undefined);
  assert.ok(calls.some((c) => c.url.includes("/me/permissions") && c.method === "DELETE"));
  // Credentials survive unlink so the user can link again.
  assert.equal(status.appIdSet, true);

  social.forget("facebook", "acct-1");
  assert.equal(secrets.socialAccounts["facebook:acct-1"], undefined);
  assert.equal(social.status("facebook", "acct-1").state, "stopped");
});
