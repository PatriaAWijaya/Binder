// Social channel links for CRM Studio: Instagram, Facebook, Threads,
// LinkedIn, TikTok. Clean-room implementation against each platform's
// public OAuth 2.0 and REST APIs. The user supplies their own developer
// app per platform. App secrets, tokens, webhook secrets, session cookies
// and pairing hashes live only in the daemon's 0600 channel-secrets object
// (secrets.socialAccounts) and never reach status output or logs.
//
// Three honest modes per account:
// 1. Official API after the platform approves the user's developer app.
// 2. Manual: prepare text and open the platform page. The user sends it.
// 3. Browser session (opt-in risk): jobs queue for a paired browser
//    extension. This module never claims a queued job was executed.
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export const RISK_TEXT_VERSION = "1";
export const RISK_TEXT =
  "Mode sesi browser memakai cookie login akun saya sendiri untuk antrean aksi lewat ekstensi browser. " +
  "Saya paham cara ini dapat melanggar ketentuan platform dan dapat menyebabkan akun dibatasi, diminta verifikasi, " +
  "atau diblokir permanen. CRM Studio tidak menjamin aksi terkirim. Saya bertanggung jawab atas akun dan isi yang dikirim. " +
  "Persetujuan berlaku paling lama 30 hari, dibatasi laju per jam dan per hari, berhenti saat captcha atau checkpoint muncul, " +
  "dan dapat saya matikan serta hapus cookie-nya kapan saja. Jalur resmi dan manual lebih aman.";

const cap = (state, note) => ({ state, note });
const guide = ({ developer, app, review, webhook, relay }) => ({
  developer,
  app,
  review,
  webhook,
  relay,
  steps: [developer, app, review, webhook, relay],
});

export const SOCIAL_PLATFORMS = Object.freeze({
  instagram: {
    name: "Instagram",
    authUrl: "https://www.facebook.com/v21.0/dialog/oauth",
    tokenUrl: "https://graph.facebook.com/v21.0/oauth/access_token",
    revokeUrl: "https://graph.facebook.com/v21.0/me/permissions",
    apiBase: "https://graph.facebook.com/v21.0",
    manualUrl: "https://www.instagram.com/",
    scopes: [
      "instagram_basic",
      "instagram_content_publish",
      "instagram_manage_comments",
      "instagram_manage_messages",
      "instagram_manage_insights",
      "pages_show_list",
      "pages_read_engagement",
    ],
    capabilities: {
      post: cap(
        "official",
        "Posting foto atau video akun Business atau Creator lewat container media lalu publish. Teks saja tidak bisa.",
      ),
      comment: cap("official", "Balas komentar media Instagram lewat API resmi."),
      dm: cap(
        "official",
        "DM Instagram profesional lewat Messenger Platform, hanya dalam jendela balasan yang diizinkan Meta.",
      ),
      inbox: cap("official", "Daftar percakapan Instagram lewat API resmi."),
      analytics: cap("official", "Insights akun Instagram lewat API resmi."),
    },
    guide: guide({
      developer: "Buat akun developer di developers.facebook.com dan verifikasi bisnis bila diminta Meta.",
      app: "Buat aplikasi Meta tipe Business, tambah produk Instagram dan Messenger, hubungkan Page ke akun Instagram Business atau Creator, lalu isi App ID dan App Secret di kartu ini.",
      review:
        "Ajukan App Review untuk instagram_content_publish, instagram_manage_comments, instagram_manage_messages, dan instagram_manage_insights. Sebelum disetujui hanya akun tester aplikasi yang bisa ditautkan.",
      webhook:
        "Di produk Webhooks pilih objek Instagram dan Messenger, isi URL relay dan webhook secret yang sama dengan kartu ini, lalu langganan field messages dan comments.",
      relay:
        "Meta hanya memanggil URL HTTPS publik. Pakai relay HTTPS milik Anda yang meneruskan webhook ke daemon CRM Studio. Tanpa relay, posting tetap jalan tetapi DM masuk tidak diterima otomatis.",
    }),
  },
  facebook: {
    name: "Facebook",
    authUrl: "https://www.facebook.com/v21.0/dialog/oauth",
    tokenUrl: "https://graph.facebook.com/v21.0/oauth/access_token",
    revokeUrl: "https://graph.facebook.com/v21.0/me/permissions",
    apiBase: "https://graph.facebook.com/v21.0",
    manualUrl: "https://www.facebook.com/",
    scopes: [
      "public_profile",
      "pages_show_list",
      "pages_read_engagement",
      "pages_manage_posts",
      "pages_manage_engagement",
      "pages_messaging",
      "read_insights",
    ],
    capabilities: {
      post: cap("official", "Posting ke Facebook Page lewat API resmi. Profil pribadi tidak bisa diposting lewat API."),
      comment: cap("official", "Komentar dan balas komentar postingan Page lewat API resmi."),
      dm: cap("official", "Pesan Messenger Page lewat API resmi, hanya dalam jendela balasan yang diizinkan Meta."),
      inbox: cap("official", "Daftar percakapan Messenger Page lewat API resmi."),
      analytics: cap("official", "Insights Page lewat API resmi."),
    },
    guide: guide({
      developer: "Buat akun developer di developers.facebook.com dan verifikasi bisnis bila diminta Meta.",
      app: "Buat aplikasi Meta tipe Business, tambah produk Facebook Login dan Messenger, lalu isi App ID, App Secret, dan Page ID di kartu ini.",
      review:
        "Ajukan App Review untuk pages_manage_posts, pages_manage_engagement, pages_messaging, dan read_insights. Sebelum disetujui hanya akun tester aplikasi yang bisa ditautkan.",
      webhook:
        "Di produk Webhooks pilih objek Page, isi URL relay dan webhook secret yang sama dengan kartu ini, lalu langganan field messages dan feed.",
      relay:
        "Meta hanya memanggil URL HTTPS publik. Pakai relay HTTPS milik Anda yang meneruskan webhook ke daemon CRM Studio. Tanpa relay, posting tetap jalan tetapi pesan masuk tidak diterima otomatis.",
    }),
  },
  threads: {
    name: "Threads",
    authUrl: "https://threads.net/oauth/authorize",
    tokenUrl: "https://graph.threads.net/oauth/access_token",
    revokeUrl: null,
    apiBase: "https://graph.threads.net/v1.0",
    manualUrl: "https://www.threads.net/",
    scopes: [
      "threads_basic",
      "threads_content_publish",
      "threads_manage_replies",
      "threads_read_replies",
      "threads_manage_insights",
    ],
    capabilities: {
      post: cap("official", "Posting teks, foto, atau video lewat container Threads lalu publish."),
      comment: cap("official", "Balas postingan Threads lewat container balasan lalu publish."),
      dm: cap("unsupported", "Threads tidak menyediakan API DM. Gunakan jalur manual di aplikasi Threads."),
      inbox: cap("manual", "Tidak ada inbox DM resmi di Threads. Cek balasan manual di aplikasi Threads."),
      analytics: cap("official", "Insights Threads lewat API resmi."),
    },
    guide: guide({
      developer: "Buat akun developer di developers.facebook.com.",
      app: "Buat aplikasi Meta, tambah produk Threads API, atur redirect URI, lalu isi App ID dan App Secret di kartu ini.",
      review:
        "Ajukan App Review untuk threads_content_publish, threads_manage_replies, dan threads_manage_insights. Sebelum disetujui hanya akun tester yang bisa ditautkan.",
      webhook:
        "Di pengaturan Threads API isi URL relay dan webhook secret yang sama dengan kartu ini untuk field balasan yang tersedia.",
      relay:
        "Meta hanya memanggil URL HTTPS publik. Pakai relay HTTPS milik Anda yang meneruskan webhook ke daemon CRM Studio.",
    }),
  },
  linkedin: {
    name: "LinkedIn",
    authUrl: "https://www.linkedin.com/oauth/v2/authorization",
    tokenUrl: "https://www.linkedin.com/oauth/v2/accessToken",
    revokeUrl: "https://www.linkedin.com/oauth/v2/revoke",
    apiBase: "https://api.linkedin.com/v2",
    manualUrl: "https://www.linkedin.com/feed/",
    scopes: ["openid", "profile", "email", "w_member_social", "r_organization_social", "w_organization_social"],
    capabilities: {
      post: cap("official", "Posting sebagai anggota atau organisasi yang Anda kelola lewat ugcPosts."),
      comment: cap("official", "Komentar pada postingan LinkedIn lewat API resmi."),
      dm: cap("manual", "LinkedIn tidak membuka API DM untuk umum. Kirim pesan manual di LinkedIn."),
      inbox: cap("manual", "Tidak ada API inbox umum di LinkedIn. Cek pesan manual di LinkedIn."),
      analytics: cap("official", "Statistik organisasi lewat API resmi. Analitik profil pribadi terbatas."),
    },
    guide: guide({
      developer:
        "Buat akun developer di developer.linkedin.com dan buat aplikasi yang terhubung ke Page organisasi Anda.",
      app: "Tambah produk Sign In with LinkedIn dan Share on LinkedIn, atur redirect URI, lalu isi Client ID, Client Secret, dan Organization ID bila posting sebagai organisasi.",
      review:
        "Produk Community Management API untuk posting dan analitik organisasi perlu pengajuan akses ke LinkedIn. Sebelum disetujui hanya akun Anda sendiri yang bisa dipakai.",
      webhook:
        "LinkedIn mengirim webhook hanya untuk produk tertentu. Bila produk Anda mendukungnya, isi URL relay dan secret yang sama dengan kartu ini.",
      relay:
        "LinkedIn hanya memanggil URL HTTPS publik. Pakai relay HTTPS milik Anda yang meneruskan webhook ke daemon CRM Studio.",
    }),
  },
  tiktok: {
    name: "TikTok",
    authUrl: "https://www.tiktok.com/v2/auth/authorize/",
    tokenUrl: "https://open.tiktokapis.com/v2/oauth/token/",
    revokeUrl: "https://open.tiktokapis.com/v2/oauth/revoke/",
    apiBase: "https://open.tiktokapis.com/v2",
    manualUrl: "https://www.tiktok.com/upload",
    scopes: ["user.info.basic", "user.info.stats", "video.list", "video.publish", "video.upload"],
    capabilities: {
      post: cap(
        "official",
        "Kirim video lewat Content Posting API. Sebelum audit lulus video hanya tampil privat untuk akun sendiri.",
      ),
      comment: cap("manual", "Kelola komentar TikTok manual di aplikasi atau TikTok Studio."),
      dm: cap("unsupported", "TikTok tidak menyediakan API DM. Gunakan jalur manual di aplikasi TikTok."),
      inbox: cap("manual", "Tidak ada API inbox TikTok untuk umum. Cek pesan manual di aplikasi TikTok."),
      analytics: cap("official", "Statistik akun dan video lewat API resmi."),
    },
    guide: guide({
      developer: "Buat akun developer di developers.tiktok.com.",
      app: "Buat aplikasi, tambah Login Kit dan Content Posting API, atur redirect URI, lalu isi Client Key sebagai App ID dan Client Secret sebagai App Secret di kartu ini.",
      review:
        "Ajukan review aplikasi dan audit Content Posting API. Sebelum audit lulus, video yang dikirim lewat API hanya privat.",
      webhook:
        "Di pengaturan aplikasi TikTok isi URL relay webhook dan secret yang sama dengan kartu ini bila produk Anda mendukung webhook.",
      relay:
        "TikTok hanya memanggil URL HTTPS publik. Pakai relay HTTPS milik Anda yang meneruskan webhook ke daemon CRM Studio.",
    }),
  },
});

const ACTIONS = ["post", "comment", "dm", "inbox", "analytics"];
const REVIEW_STATES = [
  "not_started",
  "development",
  "submitted",
  "in_review",
  "waiting_review",
  "approved",
  "rejected",
];
const META_PLATFORMS = new Set(["facebook", "instagram", "threads"]);
const b64url = (buf) => Buffer.from(buf).toString("base64url");
const sha256hex = (value) => createHash("sha256").update(String(value)).digest("hex");
const plain = (code, message) => Object.assign(new Error(code), { code, plainMessage: message });

function timingEqual(a, b) {
  const left = Buffer.from(String(a ?? ""));
  const right = Buffer.from(String(b ?? ""));
  return left.length === right.length && left.length > 0 && timingSafeEqual(left, right);
}

function validRedirect(value, label = "Redirect URI") {
  const raw = String(value ?? "").trim();
  let url;
  try {
    url = new URL(raw);
  } catch {
    throw plain(
      "social_redirect_invalid",
      `${label} tidak valid. Isi alamat lengkap, contoh https://relay.example.com/callback.`,
    );
  }
  const loopback = ["127.0.0.1", "localhost", "[::1]", "::1"].includes(url.hostname);
  if (url.protocol === "https:") return raw;
  if (url.protocol === "http:" && loopback) return raw;
  throw plain(
    "social_redirect_invalid",
    `${label} wajib HTTPS. HTTP hanya boleh untuk alamat lokal 127.0.0.1 atau localhost saat pengujian.`,
  );
}

export class SocialLinks {
  #secrets; // channelSecrets object (shared reference, persisted by daemon)
  #fetch;
  #now;
  #endpoints;
  #onEvent;
  #pending = new Map(); // state -> {platform, accountId, verifier, redirectUri, scopes, expiresAt}

  constructor(
    secrets,
    { now = () => Date.now(), fetchImpl = (...a) => fetch(...a), endpoints = {}, onEvent = null } = {},
  ) {
    this.#secrets = secrets;
    this.#now = now;
    this.#fetch = fetchImpl;
    this.#endpoints = endpoints ?? {};
    this.#onEvent = onEvent;
    if (!this.#secrets.socialAccounts) this.#secrets.socialAccounts = {};
  }

  #def(platform) {
    const def = SOCIAL_PLATFORMS[platform];
    if (!def) throw plain("social_platform_unknown", "Platform sosial tidak dikenal.");
    return def;
  }

  #key(platform, accountId) {
    this.#def(platform);
    const id = String(accountId ?? "").trim();
    if (!id) throw plain("social_account_missing", "Kartu akun sosial tidak dikenal. Buka ulang halaman Channel.");
    return `${platform}:${id}`;
  }

  #acct(platform, accountId) {
    return this.#secrets.socialAccounts[this.#key(platform, accountId)] ?? null;
  }

  #ensure(platform, accountId) {
    const key = this.#key(platform, accountId);
    if (!this.#secrets.socialAccounts[key]) this.#secrets.socialAccounts[key] = {};
    return this.#secrets.socialAccounts[key];
  }

  #ep(platform) {
    const def = this.#def(platform);
    const o = this.#endpoints[platform] ?? {};
    return {
      authUrl: o.authUrl ?? o.auth ?? def.authUrl,
      tokenUrl: o.tokenUrl ?? o.token ?? def.tokenUrl,
      revokeUrl: o.revokeUrl ?? o.revoke ?? def.revokeUrl,
      apiBase: String(o.apiBase ?? o.api ?? def.apiBase).replace(/\/$/, ""),
      profileUrl: o.profileUrl ?? o.profile ?? null,
    };
  }

  #sessionView(a) {
    const s = a?.session ?? {};
    return {
      enabled: Boolean(s.enabled),
      consentVersion: s.consentVersion ?? null,
      consentExpiresAt: s.consentExpiresAt ?? null,
      haltedReason: s.haltedReason ?? null,
      ratePerHour: s.ratePerHour ?? 10,
      ratePerDay: s.ratePerDay ?? 50,
      lastHeartbeatAt: s.lastHeartbeatAt ?? null,
      extensionPaired: Boolean(s.pairingHash),
    };
  }

  /** Public status for one card. Never includes secret, token, or cookie values. */
  status(platform, accountId) {
    const def = this.#def(platform);
    const a = this.#acct(platform, accountId) ?? {};
    const session = this.#sessionView(a);
    const tokenAlive = Boolean(a.accessToken) && (!a.tokenExpiresAt || a.tokenExpiresAt > this.#now());
    const connected = tokenAlive || Boolean(a.refreshToken);
    const reviewState = a.reviewState ?? "not_started";
    const sessionAlive = session.enabled && session.consentExpiresAt && session.consentExpiresAt > this.#now();
    let state = "stopped";
    let label = `${def.name} belum ditautkan`;
    let nextStep = `Isi App ID dan App Secret ${def.name} pada kartu ini, atau pakai jalur manual.`;
    if (session.haltedReason) {
      state = "halted";
      label = `Mode sesi ${def.name} berhenti: ${session.haltedReason}`;
      nextStep =
        "Periksa akun di browser, selesaikan verifikasi platform bila ada, lalu setujui ulang risiko sesi untuk melanjutkan.";
    } else if (connected) {
      state = "connected";
      label = a.profile?.username
        ? `${def.name} terhubung sebagai @${a.profile.username}`
        : a.profile?.name
          ? `${def.name} terhubung sebagai ${a.profile.name}`
          : `${def.name} terhubung`;
      nextStep =
        reviewState === "approved"
          ? null
          : "Akun tertaut. Untuk akun lain di luar tester, selesaikan review aplikasi di platform.";
    } else if (["submitted", "in_review", "waiting_review"].includes(reviewState)) {
      state = "waiting_review";
      label = `Aplikasi ${def.name} menunggu review platform`;
      nextStep = "Sambil menunggu, akun tester tetap bisa ditautkan dan jalur manual tetap bisa dipakai.";
    } else if (sessionAlive) {
      state = "session_ready";
      label = `Mode sesi ${def.name} siap, menunggu ekstensi browser`;
      nextStep =
        "Pasangkan ekstensi browser. Aksi sesi masuk antrean dan belum terkirim sampai ekstensi menjalankannya.";
    } else if (a.appId) {
      label = `Kredensial ${def.name} tersimpan, belum ditautkan`;
      nextStep = `Tekan Tautkan ${def.name} dan setujui akses di halaman resmi ${def.name}.`;
    }
    const mode = connected || a.appId ? "official" : sessionAlive || session.haltedReason ? "session" : "manual";
    return {
      platform,
      accountId: String(accountId),
      name: def.name,
      state,
      connected,
      label,
      nextStep,
      mode,
      appIdSet: Boolean(a.appId),
      appSecretSet: Boolean(a.appSecret),
      webhookSecretSet: Boolean(a.webhookSecret),
      reviewState,
      profile: a.profile ? { ...a.profile } : null,
      scopes: [...(a.scopes ?? [])],
      requestedScopes: [...def.scopes],
      capabilities: structuredClone(def.capabilities),
      guide: structuredClone(def.guide),
      manualUrl: def.manualUrl,
      manualReady: true,
      redirectUri: a.redirectUri ?? null,
      relayUrl: a.relayUrl ?? null,
      pageId: a.pageId ?? null,
      igUserId: a.igUserId ?? null,
      organizationId: a.organizationId ?? null,
      tokenExpiresAt: a.tokenExpiresAt ?? null,
      lastManualAt: a.lastManualAt ?? null,
      lastTestAt: a.lastTestAt ?? null,
      session,
    };
  }

  saveCredentials(platform, accountId, input = {}) {
    const def = this.#def(platform);
    const prev = this.#acct(platform, accountId) ?? {};
    const appId = String(input.appId ?? "").trim() || prev.appId || "";
    if (!appId) throw plain("social_app_id_missing", `Isi App ID ${def.name} dari halaman developer dulu.`);
    const appSecret = String(input.appSecret ?? "").trim() || prev.appSecret || "";
    if (!appSecret) throw plain("social_app_secret_missing", `Isi App Secret ${def.name} dari halaman developer dulu.`);
    const next = { ...prev, appId, appSecret };
    if (input.redirectUri !== undefined && String(input.redirectUri).trim() !== "")
      next.redirectUri = validRedirect(input.redirectUri);
    if (input.relayUrl !== undefined && String(input.relayUrl).trim() !== "")
      next.relayUrl = validRedirect(input.relayUrl, "URL relay");
    const webhookSecret = String(input.webhookSecret ?? "").trim();
    if (webhookSecret) next.webhookSecret = webhookSecret;
    if (input.reviewState !== undefined) {
      const reviewState = String(input.reviewState).trim();
      if (!REVIEW_STATES.includes(reviewState))
        throw plain(
          "social_review_state_invalid",
          "Status review tidak dikenal. Pilih status yang tersedia pada kartu ini.",
        );
      next.reviewState = reviewState;
    }
    for (const field of ["pageId", "igUserId", "organizationId"]) {
      if (input[field] !== undefined) next[field] = String(input[field]).trim() || null;
    }
    this.#secrets.socialAccounts[this.#key(platform, accountId)] = next;
    return this.status(platform, accountId);
  }

  /** Build the official consent URL. State always, PKCE where supported. */
  startLink(platform, accountId, { redirectUri } = {}) {
    const def = this.#def(platform);
    const a = this.#acct(platform, accountId);
    if (!a?.appId)
      throw plain("social_credentials_missing", `Simpan App ID dan App Secret ${def.name} dulu pada kartu ini.`);
    const redirect = validRedirect(redirectUri ?? a.redirectUri ?? "");
    a.redirectUri = redirect;
    const state = b64url(randomBytes(32));
    const verifier = b64url(randomBytes(48));
    const expiresAt = this.#now() + 10 * 60_000;
    this.#pending.set(state, {
      platform,
      accountId: String(accountId),
      verifier,
      redirectUri: redirect,
      scopes: [...def.scopes],
      expiresAt,
    });
    const ep = this.#ep(platform);
    let params;
    if (platform === "tiktok") {
      params = new URLSearchParams({
        client_key: a.appId,
        scope: def.scopes.join(","),
        response_type: "code",
        redirect_uri: redirect,
        state,
        code_challenge: sha256hex(verifier),
        code_challenge_method: "S256",
      });
    } else if (platform === "linkedin") {
      params = new URLSearchParams({
        response_type: "code",
        client_id: a.appId,
        redirect_uri: redirect,
        scope: def.scopes.join(" "),
        state,
        code_challenge: b64url(createHash("sha256").update(verifier).digest()),
        code_challenge_method: "S256",
      });
    } else {
      // Meta family: Facebook, Instagram, Threads dialog OAuth.
      params = new URLSearchParams({
        client_id: a.appId,
        redirect_uri: redirect,
        scope: def.scopes.join(","),
        response_type: "code",
        state,
      });
    }
    const authUrl = `${ep.authUrl}?${params}`;
    return { platform, accountId: String(accountId), authUrl, url: authUrl, state, expiresAt };
  }

  async #fetchJson(url, init, failCode, failMessage) {
    let res;
    try {
      res = await this.#fetch(url, { ...init, signal: AbortSignal.timeout(30_000) });
    } catch {
      throw plain("social_unreachable", "Platform belum bisa dihubungi. Periksa koneksi internet lalu coba lagi.");
    }
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw plain(failCode, failMessage);
    return { res, body };
  }

  #profilePath(platform, a) {
    if (platform === "facebook") return "/me?fields=id,name";
    if (platform === "instagram")
      return a.igUserId ? `/${encodeURIComponent(a.igUserId)}?fields=id,username,name` : "/me?fields=id,name";
    if (platform === "threads") return "/me?fields=id,username,name";
    if (platform === "linkedin") return "/userinfo";
    return "/user/info/?fields=open_id,display_name,username,avatar_url,follower_count,likes_count,video_count";
  }

  #normalizeProfile(platform, body) {
    const raw = platform === "tiktok" ? (body?.data?.user ?? body?.data ?? body) : body;
    if (!raw || typeof raw !== "object") return null;
    const profile = {
      id: raw.id ?? raw.sub ?? raw.open_id ?? null,
      name: raw.name ?? raw.display_name ?? null,
      username: raw.username ?? null,
      email: raw.email ?? null,
    };
    return profile.id || profile.name || profile.username ? profile : null;
  }

  async #fetchProfile(platform, a) {
    const ep = this.#ep(platform);
    const url = ep.profileUrl ?? `${ep.apiBase}${this.#profilePath(platform, a)}`;
    const { body } = await this.#fetchJson(
      url,
      { method: "GET", headers: { authorization: `Bearer ${a.accessToken}` } },
      "social_profile_failed",
      `Profil ${this.#def(platform).name} belum bisa dibaca. Periksa izin aplikasi lalu tautkan ulang.`,
    );
    return this.#normalizeProfile(platform, body);
  }

  /** OAuth callback: verify state, exchange code, store tokens and profile. */
  async handleCallback({ platform, code, state, error } = {}) {
    const defName = platform ? this.#def(platform).name : "Platform";
    if (error)
      throw plain("social_consent_denied", `Persetujuan ${defName} dibatalkan. Tekan Tautkan untuk mencoba lagi.`);
    const pending = this.#pending.get(String(state ?? ""));
    if (!pending || pending.expiresAt < this.#now() || (platform && platform !== pending.platform)) {
      this.#pending.delete(String(state ?? ""));
      throw plain("social_state_invalid", "Tautan kedaluwarsa atau tidak dikenal. Tekan Tautkan lagi dari aplikasi.");
    }
    this.#pending.delete(String(state));
    if (!code) throw plain("social_code_missing", `${defName} tidak mengirim kode. Tekan Tautkan lagi.`);
    const { platform: p, accountId } = pending;
    const def = this.#def(p);
    const a = this.#acct(p, accountId);
    if (!a?.appId || !a?.appSecret)
      throw plain(
        "social_credentials_missing",
        `Kredensial ${def.name} tidak ditemukan. Simpan ulang App ID dan App Secret.`,
      );
    const ep = this.#ep(p);
    const fail = () =>
      plain(
        "social_oauth_failed",
        `${def.name} menolak kredensial atau kode. Periksa App ID, App Secret, redirect URI, dan status review aplikasi.`,
      );
    let token;
    if (p === "facebook" || p === "instagram") {
      const params = new URLSearchParams({
        client_id: a.appId,
        redirect_uri: pending.redirectUri,
        client_secret: a.appSecret,
        code: String(code),
      });
      token = (
        await this.#fetchJson(`${ep.tokenUrl}?${params}`, { method: "GET" }, "social_oauth_failed", fail().plainMessage)
      ).body;
    } else {
      const form =
        p === "tiktok"
          ? {
              client_key: a.appId,
              client_secret: a.appSecret,
              code: String(code),
              grant_type: "authorization_code",
              redirect_uri: pending.redirectUri,
              code_verifier: pending.verifier,
            }
          : p === "linkedin"
            ? {
                grant_type: "authorization_code",
                code: String(code),
                redirect_uri: pending.redirectUri,
                client_id: a.appId,
                client_secret: a.appSecret,
                code_verifier: pending.verifier,
              }
            : {
                client_id: a.appId,
                client_secret: a.appSecret,
                grant_type: "authorization_code",
                redirect_uri: pending.redirectUri,
                code: String(code),
              };
      token = (
        await this.#fetchJson(
          ep.tokenUrl,
          {
            method: "POST",
            headers: { "content-type": "application/x-www-form-urlencoded" },
            body: new URLSearchParams(form).toString(),
          },
          "social_oauth_failed",
          fail().plainMessage,
        )
      ).body;
    }
    const data = token?.data?.access_token ? token.data : token;
    if (!data?.access_token) throw fail();
    a.accessToken = data.access_token;
    if (data.refresh_token) a.refreshToken = data.refresh_token;
    a.tokenExpiresAt = data.expires_in ? this.#now() + Number(data.expires_in) * 1000 : null;
    a.scopes = Array.isArray(data.scope)
      ? data.scope
      : String(data.scope ?? "")
            .split(/[,\s]+/)
            .filter(Boolean).length
        ? String(data.scope)
            .split(/[,\s]+/)
            .filter(Boolean)
        : [...pending.scopes];
    a.connectedAt = this.#now();
    a.platformUserId = data.user_id ?? data.open_id ?? a.platformUserId ?? null;
    const profile = await this.#fetchProfile(p, a).catch(() => null);
    if (profile) a.profile = profile;
    else if (a.platformUserId && !a.profile)
      a.profile = { id: a.platformUserId, name: null, username: null, email: null };
    return { platform: p, accountId, ...this.status(p, accountId) };
  }

  async #refresh(platform, a) {
    const ep = this.#ep(platform);
    let token;
    if (platform === "facebook" || platform === "instagram") {
      const params = new URLSearchParams({
        grant_type: "fb_exchange_token",
        client_id: a.appId,
        client_secret: a.appSecret,
        fb_exchange_token: a.accessToken,
      });
      token = (await this.#fetchJson(`${ep.tokenUrl}?${params}`, { method: "GET" }, "social_needs_reauth", "")).body;
    } else if (platform === "threads") {
      const base = ep.apiBase.replace(/\/v1\.0$/, "");
      const params = new URLSearchParams({ grant_type: "th_refresh_token", access_token: a.accessToken });
      token = (
        await this.#fetchJson(`${base}/refresh_access_token?${params}`, { method: "GET" }, "social_needs_reauth", "")
      ).body;
    } else {
      const form =
        platform === "tiktok"
          ? {
              client_key: a.appId,
              client_secret: a.appSecret,
              grant_type: "refresh_token",
              refresh_token: a.refreshToken,
            }
          : {
              grant_type: "refresh_token",
              refresh_token: a.refreshToken,
              client_id: a.appId,
              client_secret: a.appSecret,
            };
      token = (
        await this.#fetchJson(
          ep.tokenUrl,
          {
            method: "POST",
            headers: { "content-type": "application/x-www-form-urlencoded" },
            body: new URLSearchParams(form).toString(),
          },
          "social_needs_reauth",
          "",
        )
      ).body;
    }
    const data = token?.data?.access_token ? token.data : token;
    if (!data?.access_token) throw plain("social_needs_reauth", "");
    a.accessToken = data.access_token;
    if (data.refresh_token) a.refreshToken = data.refresh_token;
    a.tokenExpiresAt = data.expires_in ? this.#now() + Number(data.expires_in) * 1000 : null;
    return a.accessToken;
  }

  async #ensureToken(platform, a) {
    const def = this.#def(platform);
    if (!a?.accessToken && !a?.refreshToken) {
      const waiting = ["submitted", "in_review", "waiting_review"].includes(a?.reviewState);
      throw plain(
        "social_not_connected",
        waiting
          ? `${def.name} belum tertaut dan aplikasi masih menunggu review. Akun tester bisa ditautkan sekarang, akun lain menunggu review disetujui.`
          : `${def.name} belum ditautkan pada kartu ini. Tekan Tautkan ${def.name} dulu.`,
      );
    }
    if (a.accessToken && (!a.tokenExpiresAt || a.tokenExpiresAt > this.#now() + 60_000)) return a.accessToken;
    try {
      return await this.#refresh(platform, a);
    } catch {
      throw plain(
        "social_needs_reauth",
        `Sesi resmi ${def.name} berakhir. Tekan Tautkan ${def.name} untuk masuk lagi.`,
      );
    }
  }

  async test(platform, accountId) {
    const def = this.#def(platform);
    const a = this.#acct(platform, accountId) ?? {};
    await this.#ensureToken(platform, a);
    const profile = await this.#fetchProfile(platform, a);
    if (profile) a.profile = profile;
    a.lastTestAt = this.#now();
    return {
      ok: true,
      platform,
      accountId: String(accountId),
      profile: a.profile ? { ...a.profile } : null,
      label: a.profile?.username
        ? `${def.name} terhubung sebagai @${a.profile.username}`
        : a.profile?.name
          ? `${def.name} terhubung sebagai ${a.profile.name}`
          : `${def.name} terhubung`,
      state: this.status(platform, accountId).state,
    };
  }

  async unlink(platform, accountId) {
    const a = this.#acct(platform, accountId);
    const ep = this.#ep(platform);
    if (a?.accessToken && ep.revokeUrl) {
      const init =
        platform === "facebook" || platform === "instagram"
          ? { method: "DELETE", headers: { authorization: `Bearer ${a.accessToken}` } }
          : platform === "tiktok"
            ? {
                method: "POST",
                headers: { "content-type": "application/x-www-form-urlencoded" },
                body: new URLSearchParams({
                  client_key: a.appId,
                  client_secret: a.appSecret,
                  access_token: a.accessToken,
                }).toString(),
              }
            : {
                method: "POST",
                headers: { "content-type": "application/x-www-form-urlencoded" },
                body: new URLSearchParams({
                  token: a.accessToken,
                  client_id: a.appId,
                  client_secret: a.appSecret,
                }).toString(),
              };
      await this.#fetch(ep.revokeUrl, { ...init, signal: AbortSignal.timeout(15_000) }).catch(() => null);
    }
    if (a) {
      delete a.accessToken;
      delete a.refreshToken;
      delete a.tokenExpiresAt;
      delete a.connectedAt;
      a.scopes = [];
      a.profile = null;
    }
    return this.status(platform, accountId);
  }

  /** Manual path: prepare text and page. Nothing is sent by CRM Studio. */
  manualPrepare(platform, accountId, { action = "post", text = "", url = "" } = {}) {
    const def = this.#def(platform);
    if (!ACTIONS.includes(action)) throw plain("social_action_unknown", "Aksi manual tidak dikenal.");
    const a = this.#ensure(platform, accountId);
    const body = String(text ?? "");
    const link = String(url ?? "").trim();
    let manualUrl = def.manualUrl;
    if (platform === "threads" && body)
      manualUrl = `https://www.threads.net/intent/post?text=${encodeURIComponent(body)}`;
    else if (platform === "facebook" && (link || body))
      manualUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(link)}&quote=${encodeURIComponent(body)}`;
    else if (platform === "linkedin" && link)
      manualUrl = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(link)}`;
    a.lastManualAt = this.#now();
    a.lastManualAction = action;
    const checklist = [
      `Buka halaman ${def.name} dari tombol manual.`,
      body
        ? "Tempel teks yang sudah disiapkan. Periksa nama, harga, dan tautan sebelum lanjut."
        : "Tulis isi yang akan dikirim.",
      link ? "Periksa tautan tujuan terbuka dengan benar." : "Tambahkan foto atau video bila perlu.",
      action === "dm" || action === "inbox"
        ? "Pilih percakapan yang benar, lalu kirim sendiri dari akun Anda."
        : "Tekan tombol kirim atau posting sendiri dari akun Anda.",
      "Kembali ke CRM Studio dan tandai selesai manual. CRM Studio tidak mengirim apa pun pada jalur ini.",
    ];
    return {
      ok: true,
      platform,
      accountId: String(accountId),
      action,
      url: manualUrl,
      manualUrl,
      text: body,
      checklist,
      preparedAt: a.lastManualAt,
      sent: false,
      executed: false,
      label: `Siap manual di ${def.name}. Belum terkirim.`,
    };
  }

  acceptSessionRisk(platform, accountId, { ack, cookie, ttlDays = 7, ratePerHour = 10, ratePerDay = 50 } = {}) {
    const def = this.#def(platform);
    if (ack !== true && ack !== RISK_TEXT)
      throw plain("social_risk_not_accepted", `Baca dan setujui risiko mode sesi ${def.name} dulu. ${RISK_TEXT}`);
    const ttl = Number(ttlDays);
    if (!Number.isFinite(ttl) || ttl < 1 || ttl > 30)
      throw plain("social_session_ttl_invalid", "Persetujuan mode sesi berlaku 1 sampai 30 hari.");
    const perHour = Math.floor(Number(ratePerHour));
    const perDay = Math.floor(Number(ratePerDay));
    if (!(perHour >= 1) || !(perDay >= 1) || perHour > perDay)
      throw plain(
        "social_session_rate_invalid",
        "Batas laju sesi harus angka positif dan batas per jam tidak boleh melebihi batas per hari.",
      );
    const a = this.#ensure(platform, accountId);
    const prev = a.session ?? {};
    const nowMs = this.#now();
    a.session = {
      ...prev,
      enabled: true,
      consentVersion: RISK_TEXT_VERSION,
      consentHash: sha256hex(RISK_TEXT),
      consentAt: nowMs,
      consentExpiresAt: nowMs + ttl * 86_400_000,
      haltedReason: null,
      ratePerHour: perHour,
      ratePerDay: perDay,
    };
    const cookieValue = String(cookie ?? "").trim();
    if (cookieValue) a.session.cookie = cookieValue;
    return this.status(platform, accountId);
  }

  disableSession(platform, accountId, options = {}) {
    const deleteCookie = options === true || options?.deleteCookie === true;
    const a = this.#ensure(platform, accountId);
    a.session = { ...(a.session ?? {}), enabled: false };
    if (deleteCookie) delete a.session.cookie;
    return this.status(platform, accountId);
  }

  deleteSession(platform, accountId) {
    const a = this.#ensure(platform, accountId);
    delete a.session;
    delete a.sessionJobs;
    return this.status(platform, accountId);
  }

  createPairing(platform, accountId) {
    const def = this.#def(platform);
    const a = this.#ensure(platform, accountId);
    const s = a.session ?? {};
    if (!s.enabled || !s.consentExpiresAt || s.consentExpiresAt <= this.#now())
      throw plain(
        "social_session_consent_required",
        `Setujui risiko mode sesi ${def.name} dulu sebelum memasangkan ekstensi.`,
      );
    if (s.haltedReason)
      throw plain(
        "social_session_halted",
        `Mode sesi ${def.name} berhenti: ${s.haltedReason}. Periksa akun lalu setujui ulang risiko sesi.`,
      );
    const pairingToken = b64url(randomBytes(32));
    s.pairingHash = sha256hex(pairingToken);
    s.pairingCreatedAt = this.#now();
    s.pairingExpiresAt = this.#now() + 10 * 60_000;
    a.session = s;
    return {
      ok: true,
      platform,
      accountId: String(accountId),
      pairingToken,
      expiresAt: s.pairingExpiresAt,
      label: "Kode pasang ekstensi berlaku 10 menit. Masukkan kode ini di ekstensi browser Anda.",
    };
  }

  #quietNow(quietHours) {
    if (!quietHours) return false;
    if (quietHours === true) return true;
    let start = "21:00";
    let end = "08:00";
    if (typeof quietHours === "string") {
      const m = quietHours.match(/(\d{1,2}(?::\d{2})?)\s*-\s*(\d{1,2}(?::\d{2})?)/);
      if (!m) return false;
      [, start, end] = m;
    } else if (typeof quietHours === "object") {
      start = quietHours.start ?? quietHours.from ?? quietHours.startHour ?? start;
      end = quietHours.end ?? quietHours.to ?? quietHours.endHour ?? end;
    }
    const toMinutes = (v) => {
      if (typeof v === "number") return v * 60;
      const [h, m = "0"] = String(v).split(":");
      return Number(h) * 60 + Number(m);
    };
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Jakarta",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(new Date(this.#now()));
    const hour = Number(parts.find((p) => p.type === "hour")?.value ?? 0);
    const minute = Number(parts.find((p) => p.type === "minute")?.value ?? 0);
    const current = hour * 60 + minute;
    const from = toMinutes(start);
    const to = toMinutes(end);
    return from <= to ? current >= from && current < to : current >= from || current < to;
  }

  /** Queue one session job for the paired extension. Never executes here. */
  sessionAction(
    platform,
    accountId,
    { action = "post", text = "", target = "", quietHours = null, killSwitch = false } = {},
  ) {
    const def = this.#def(platform);
    if (!ACTIONS.includes(action)) throw plain("social_action_unknown", "Aksi sesi tidak dikenal.");
    if (killSwitch)
      throw plain(
        "social_kill_switch",
        "Stop Sending aktif. Semua aksi sesi dihentikan sampai Stop Sending dimatikan.",
      );
    const a = this.#ensure(platform, accountId);
    const s = a.session ?? {};
    if (!s.enabled || !s.consentExpiresAt)
      throw plain(
        "social_session_consent_required",
        `Mode sesi ${def.name} belum disetujui. Baca risiko lalu setujui pada kartu ini.`,
      );
    if (s.consentExpiresAt <= this.#now())
      throw plain(
        "social_session_consent_expired",
        `Persetujuan mode sesi ${def.name} kedaluwarsa. Setujui ulang risiko untuk melanjutkan.`,
      );
    if (s.haltedReason)
      throw plain(
        "social_session_halted",
        `Mode sesi ${def.name} berhenti: ${s.haltedReason}. Periksa akun di browser lalu setujui ulang risiko sesi.`,
      );
    if (this.#quietNow(quietHours))
      throw plain("social_quiet_hours", "Sekarang jam tenang. Aksi sesi ditahan sampai jam tenang selesai.");
    const jobs = Array.isArray(a.sessionJobs) ? a.sessionJobs : [];
    const nowMs = this.#now();
    const lastHour = jobs.filter((j) => j.createdAt > nowMs - 3_600_000).length;
    const lastDay = jobs.filter((j) => j.createdAt > nowMs - 86_400_000).length;
    if (lastHour >= (s.ratePerHour ?? 10) || lastDay >= (s.ratePerDay ?? 50))
      throw plain(
        "social_rate_limited",
        `Batas laju mode sesi ${def.name} tercapai. Tunggu sebelum antrean berikutnya.`,
      );
    const job = {
      id: b64url(randomBytes(12)),
      action,
      status: "queued",
      createdAt: nowMs,
      textLength: String(text ?? "").length,
      hasTarget: Boolean(String(target ?? "").trim()),
    };
    jobs.push(job);
    a.sessionJobs = jobs.slice(-200);
    return {
      ok: true,
      platform,
      accountId: String(accountId),
      action,
      jobId: job.id,
      state: "waiting_extension",
      queuedAt: nowMs,
      sent: false,
      executed: false,
      label: `Antrean sesi ${def.name} menunggu ekstensi browser. Belum terkirim dan belum dijalankan.`,
    };
  }

  recordExtensionEvent(platform, accountId, { pairingToken, event, detail = {} } = {}) {
    const def = this.#def(platform);
    const a = this.#ensure(platform, accountId);
    const s = a.session ?? {};
    if (!s.pairingHash || !timingEqual(sha256hex(String(pairingToken ?? "")), s.pairingHash))
      throw plain("social_pairing_invalid", "Kode pasang ekstensi tidak cocok. Buat kode pasang baru dari kartu ini.");
    if (s.pairingExpiresAt && s.pairingExpiresAt < this.#now() && !s.lastHeartbeatAt)
      throw plain("social_pairing_expired", "Kode pasang ekstensi kedaluwarsa. Buat kode pasang baru dari kartu ini.");
    const name = String(event ?? "").trim();
    const nowMs = this.#now();
    s.lastExtensionEvent = name;
    s.lastExtensionAt = nowMs;
    let label = `Ekstensi ${def.name} melapor: ${name || "tanpa nama"}.`;
    if (name === "heartbeat") {
      s.lastHeartbeatAt = nowMs;
      label = `Ekstensi ${def.name} terhubung.`;
    } else if (["captcha", "checkpoint", "logged_out", "session_expired", "rate_limited"].includes(name)) {
      s.haltedReason = name;
      label = `Mode sesi ${def.name} dihentikan: ${name}. Periksa akun di browser.`;
    } else if (name === "job_done" || name === "job_failed") {
      const job = (a.sessionJobs ?? []).find((j) => j.id === detail?.jobId);
      if (job) {
        job.status = name === "job_done" ? "done" : "failed";
        job.completedAt = nowMs;
      }
      label =
        name === "job_done"
          ? `Ekstensi ${def.name} melaporkan antrean selesai.`
          : `Ekstensi ${def.name} melaporkan antrean gagal.`;
    }
    a.session = s;
    return {
      ok: true,
      platform,
      accountId: String(accountId),
      event: name,
      state: this.status(platform, accountId).state,
      label,
    };
  }

  async #api(platform, a, path, { method = "GET", body, headers = {} } = {}) {
    const def = this.#def(platform);
    const token = await this.#ensureToken(platform, a);
    const ep = this.#ep(platform);
    const url = path.startsWith("http") ? path : `${ep.apiBase}${path}`;
    let res;
    try {
      res = await this.#fetch(url, {
        method,
        headers: {
          authorization: `Bearer ${token}`,
          ...(body !== undefined ? { "content-type": "application/json" } : {}),
          ...headers,
        },
        body: body !== undefined ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(30_000),
      });
    } catch {
      throw plain("social_unreachable", `${def.name} belum bisa dihubungi. Periksa koneksi internet lalu coba lagi.`);
    }
    const parsed = await res.json().catch(() => ({}));
    if (!res.ok) {
      if (res.status === 401)
        throw plain(
          "social_needs_reauth",
          `Sesi resmi ${def.name} berakhir. Tekan Tautkan ${def.name} untuk masuk lagi.`,
        );
      if (res.status === 403)
        throw plain(
          "social_needs_review",
          `${def.name} menolak izin aksi ini. Periksa App Review, izin yang disetujui, dan peran akun pada Page atau organisasi.`,
        );
      throw plain(
        "social_api_failed",
        `${def.name} menjawab ${res.status}. Periksa izin aplikasi dan isi yang dikirim.`,
      );
    }
    return { body: parsed, headers: res.headers ?? null };
  }

  /** Read-only directory where the official API exposes one. Facebook
   * Pages are the only social directory; other platforms return empty
   * lists and the capability catalog explains why, plainly. */
  async directory(platform, accountId) {
    const def = this.#def(platform);
    const status = this.status(platform, accountId);
    if (!status.connected)
      throw plain("social_not_connected", `${def.name} belum ditautkan. Tautkan di Setting Channel dulu.`);
    if (platform !== "facebook") return { contacts: [], groups: [], channels: [], errors: {} };
    const a = this.#acct(platform, accountId) ?? {};
    const { body } = await this.#api(
      platform,
      a,
      "/me/accounts?fields=id,name,fan_count,followers_count,category&limit=100",
    );
    const channels = (body.data ?? [])
      .map((page) => ({
        id: String(page.id ?? ""),
        name: page.name ?? "",
        followerCount: page.followers_count ?? page.fan_count ?? null,
        description: page.category ?? "Facebook Page",
        isAdmin: true,
        source: "facebook_page",
      }))
      .filter((page) => page.id);
    return { contacts: [], groups: [], channels, errors: {} };
  }

  /** One official API action. Unsupported and manual-only actions fail plain. */
  async action(platform, accountId, action, params = {}) {
    const def = this.#def(platform);
    if (!ACTIONS.includes(action)) throw plain("social_action_unknown", "Aksi sosial tidak dikenal.");
    const capability = def.capabilities[action];
    if (capability.state !== "official")
      throw plain(
        "social_unsupported",
        capability.state === "manual"
          ? `${capability.note} Siapkan lewat jalur manual pada kartu ${def.name}.`
          : capability.note,
      );
    const a = this.#acct(platform, accountId) ?? {};
    const p = params ?? {};
    const text = String(p.text ?? p.message ?? p.caption ?? "").trim();
    const need = (value, label) => {
      const v = String(value ?? "").trim();
      if (!v) throw plain("social_param_missing", `Isi ${label} dulu.`);
      return v;
    };
    const done = (body, label, id = body?.id ?? body?.data?.publish_id ?? null) => ({
      ok: true,
      platform,
      accountId: String(accountId),
      action,
      id,
      data: body,
      sent: action === "post" || action === "comment" || action === "dm",
      label,
    });
    const pageId = String(p.pageId ?? a.pageId ?? "me");
    const igId = String(p.igUserId ?? a.igUserId ?? a.profile?.id ?? "");
    const postId = String(p.postId ?? p.mediaId ?? p.objectId ?? p.targetId ?? "");
    const recipientId = String(p.recipientId ?? p.psid ?? p.targetId ?? "");

    if (platform === "facebook") {
      if (action === "post") {
        const message = need(text, "isi postingan");
        const { body } = await this.#api(platform, a, `/${encodeURIComponent(pageId)}/feed`, {
          method: "POST",
          body: { message, ...(p.url || p.link ? { link: String(p.url ?? p.link) } : {}) },
        });
        return done(body, "Postingan Facebook Page terkirim lewat API resmi.");
      }
      if (action === "comment") {
        const { body } = await this.#api(platform, a, `/${encodeURIComponent(need(postId, "ID postingan"))}/comments`, {
          method: "POST",
          body: { message: need(text, "isi komentar") },
        });
        return done(body, "Komentar Facebook terkirim lewat API resmi.");
      }
      if (action === "dm") {
        const { body } = await this.#api(platform, a, "/me/messages", {
          method: "POST",
          body: {
            recipient: { id: need(recipientId, "ID penerima") },
            message: { text: need(text, "isi pesan") },
            messaging_type: "RESPONSE",
          },
        });
        return done(body, "Pesan Messenger terkirim lewat API resmi.", body?.message_id ?? null);
      }
      if (action === "inbox") {
        const { body } = await this.#api(
          platform,
          a,
          `/${encodeURIComponent(pageId)}/conversations?fields=id,updated_time,participants,snippet&limit=25`,
        );
        return done(body, "Inbox Messenger dibaca lewat API resmi.", null);
      }
      const metric = String(p.metric ?? p.metrics ?? "page_impressions,page_engaged_users");
      const { body } = await this.#api(
        platform,
        a,
        `/${encodeURIComponent(pageId)}/insights?metric=${encodeURIComponent(metric)}&period=day`,
      );
      return done(body, "Insights Facebook Page dibaca lewat API resmi.", null);
    }

    if (platform === "instagram") {
      if (action === "post") {
        const mediaUrl = String(p.imageUrl ?? p.videoUrl ?? p.mediaUrl ?? "").trim();
        if (!mediaUrl)
          throw plain("social_param_missing", "Instagram butuh URL foto atau video publik. Isi URL media dulu.");
        const owner = need(igId, "IG User ID pada kartu Instagram");
        const isVideo = Boolean(p.videoUrl) || /\.(mp4|mov)(\?|$)/i.test(mediaUrl);
        const container = await this.#api(platform, a, `/${encodeURIComponent(owner)}/media`, {
          method: "POST",
          body: isVideo
            ? { media_type: "REELS", video_url: mediaUrl, caption: text }
            : { image_url: mediaUrl, caption: text },
        });
        const { body } = await this.#api(platform, a, `/${encodeURIComponent(owner)}/media_publish`, {
          method: "POST",
          body: { creation_id: need(container.body?.id, "ID container media Instagram") },
        });
        return done(body, "Postingan Instagram terkirim lewat API resmi.");
      }
      if (action === "comment") {
        const { body } = await this.#api(
          platform,
          a,
          `/${encodeURIComponent(need(postId, "ID media Instagram"))}/comments`,
          {
            method: "POST",
            body: { message: need(text, "isi komentar") },
          },
        );
        return done(body, "Komentar Instagram terkirim lewat API resmi.");
      }
      if (action === "dm") {
        const { body } = await this.#api(platform, a, "/me/messages", {
          method: "POST",
          body: {
            recipient: { id: need(recipientId, "ID penerima") },
            message: { text: need(text, "isi pesan") },
            messaging_type: "RESPONSE",
          },
        });
        return done(body, "DM Instagram terkirim lewat API resmi.", body?.message_id ?? null);
      }
      if (action === "inbox") {
        const { body } = await this.#api(
          platform,
          a,
          "/me/conversations?platform=instagram&fields=id,updated_time,participants,snippet&limit=25",
        );
        return done(body, "Inbox Instagram dibaca lewat API resmi.", null);
      }
      const owner = need(igId, "IG User ID pada kartu Instagram");
      const metric = String(p.metric ?? p.metrics ?? "reach,profile_views");
      const { body } = await this.#api(
        platform,
        a,
        `/${encodeURIComponent(owner)}/insights?metric=${encodeURIComponent(metric)}&period=day`,
      );
      return done(body, "Insights Instagram dibaca lewat API resmi.", null);
    }

    if (platform === "threads") {
      if (action === "post" || action === "comment") {
        const mediaUrl = String(p.imageUrl ?? p.videoUrl ?? p.mediaUrl ?? "").trim();
        const isVideo = Boolean(p.videoUrl) || /\.(mp4|mov)(\?|$)/i.test(mediaUrl);
        const container = await this.#api(platform, a, "/me/threads", {
          method: "POST",
          body: {
            media_type: mediaUrl ? (isVideo ? "VIDEO" : "IMAGE") : "TEXT",
            text: need(text, action === "comment" ? "isi balasan" : "isi postingan"),
            ...(mediaUrl ? (isVideo ? { video_url: mediaUrl } : { image_url: mediaUrl }) : {}),
            ...(action === "comment" ? { reply_to_id: need(postId, "ID postingan Threads") } : {}),
          },
        });
        const { body } = await this.#api(platform, a, "/me/threads_publish", {
          method: "POST",
          body: { creation_id: need(container.body?.id, "ID container Threads") },
        });
        return done(
          body,
          action === "comment"
            ? "Balasan Threads terkirim lewat API resmi."
            : "Postingan Threads terkirim lewat API resmi.",
        );
      }
      const owner = String(a.profile?.id ?? "me");
      const metric = String(p.metric ?? p.metrics ?? "views,likes,replies,reposts,quotes");
      const { body } = await this.#api(
        platform,
        a,
        `/${encodeURIComponent(owner)}/threads_insights?metric=${encodeURIComponent(metric)}`,
      );
      return done(body, "Insights Threads dibaca lewat API resmi.", null);
    }

    if (platform === "linkedin") {
      const organizationId = String(p.organizationId ?? a.organizationId ?? "").trim();
      const author =
        String(p.authorUrn ?? "").trim() ||
        (organizationId
          ? `urn:li:organization:${organizationId}`
          : a.profile?.id
            ? `urn:li:person:${a.profile.id}`
            : "");
      if (action === "post") {
        const shareMedia =
          p.url || p.link
            ? [{ status: "READY", originalUrl: String(p.url ?? p.link), title: { text: String(p.title ?? "") } }]
            : undefined;
        const { body, headers } = await this.#api(platform, a, "/ugcPosts", {
          method: "POST",
          headers: { "x-restli-protocol-version": "2.0.0" },
          body: {
            author: need(author, "identitas penulis LinkedIn"),
            lifecycleState: "PUBLISHED",
            specificContent: {
              "com.linkedin.ugc.ShareContent": {
                shareCommentary: { text: need(text, "isi postingan") },
                shareMediaCategory: shareMedia ? "ARTICLE" : "NONE",
                ...(shareMedia ? { media: shareMedia } : {}),
              },
            },
            visibility: { "com.linkedin.ugc.MemberNetworkVisibility": "PUBLIC" },
          },
        });
        return done(
          body,
          "Postingan LinkedIn terkirim lewat API resmi.",
          body?.id ?? headers?.get?.("x-restli-id") ?? null,
        );
      }
      if (action === "comment") {
        const target = need(postId, "URN postingan LinkedIn");
        const { body } = await this.#api(platform, a, `/socialActions/${encodeURIComponent(target)}/comments`, {
          method: "POST",
          headers: { "x-restli-protocol-version": "2.0.0" },
          body: { actor: need(author, "identitas penulis LinkedIn"), message: { text: need(text, "isi komentar") } },
        });
        return done(body, "Komentar LinkedIn terkirim lewat API resmi.");
      }
      const org = need(organizationId, "Organization ID LinkedIn untuk analitik organisasi");
      const { body } = await this.#api(
        platform,
        a,
        `/organizationalEntityShareStatistics?q=organizationalEntity&organizationalEntity=${encodeURIComponent(`urn:li:organization:${org}`)}`,
      );
      return done(body, "Analitik organisasi LinkedIn dibaca lewat API resmi.", null);
    }

    // TikTok: post and analytics are official, the rest was rejected above.
    if (action === "post") {
      const videoUrl = String(p.videoUrl ?? p.mediaUrl ?? p.url ?? "").trim();
      if (!videoUrl)
        throw plain(
          "social_param_missing",
          "Isi URL video publik untuk Content Posting API TikTok, atau unggah manual.",
        );
      const { body } = await this.#api(platform, a, "/post/publish/video/init/", {
        method: "POST",
        body: {
          post_info: {
            title: text || String(p.title ?? ""),
            privacy_level: String(p.privacy ?? p.privacyLevel ?? "SELF_ONLY"),
            disable_comment: Boolean(p.disableComment),
            disable_duet: Boolean(p.disableDuet),
            disable_stitch: Boolean(p.disableStitch),
          },
          source_info: { source: "PULL_FROM_URL", video_url: videoUrl },
        },
      });
      return done(
        body,
        "Video TikTok diterima Content Posting API. Sebelum audit aplikasi lulus, video hanya privat untuk akun sendiri.",
      );
    }
    if (Array.isArray(p.videoIds) && p.videoIds.length) {
      const { body } = await this.#api(
        platform,
        a,
        "/video/query/?fields=id,title,view_count,like_count,comment_count,share_count",
        { method: "POST", body: { filters: { video_ids: p.videoIds.map(String) } } },
      );
      return done(body, "Statistik video TikTok dibaca lewat API resmi.", null);
    }
    const { body } = await this.#api(
      platform,
      a,
      "/user/info/?fields=open_id,display_name,username,follower_count,likes_count,video_count",
    );
    return done(body, "Statistik akun TikTok dibaca lewat API resmi.", null);
  }

  #platformAccounts(platform) {
    const prefix = `${platform}:`;
    return Object.entries(this.#secrets.socialAccounts)
      .filter(([key]) => key.startsWith(prefix))
      .map(([key, account]) => ({ accountId: key.slice(prefix.length), account }));
  }

  /**
   * Webhook entry for the relay. Meta hub verification uses webhookSecret.
   * Event signatures are HMAC SHA-256 with the app secret (Meta, LinkedIn)
   * or webhook secret (other relay senders). Events are normalized, deduped
   * per account, and passed to onEvent. Unsigned events are rejected plain.
   */
  async handleWebhook(platform, { headers = {}, body = "", query = {} } = {}) {
    const def = this.#def(platform);
    const accounts = this.#platformAccounts(platform);
    const getQuery = (...names) => {
      for (const name of names) {
        const value = query instanceof URLSearchParams ? query.get(name) : query?.[name];
        if (value !== undefined && value !== null && value !== "") return String(value);
      }
      return "";
    };
    const raw = typeof body === "string" ? body : JSON.stringify(body ?? {});
    let parsed = body;
    if (typeof body === "string") {
      try {
        parsed = JSON.parse(body || "{}");
      } catch {
        parsed = {};
      }
    }
    const headerMap = {};
    const headerEntries =
      headers && typeof headers.entries === "function" ? [...headers.entries()] : Object.entries(headers ?? {});
    for (const [name, value] of headerEntries) headerMap[String(name).toLowerCase()] = String(value);

    // Meta hub verification handshake.
    const hubMode = getQuery("hub.mode", "hub_mode", "mode");
    const hubToken = getQuery("hub.verify_token", "hub_verify_token", "verify_token");
    const hubChallenge = getQuery("hub.challenge", "hub_challenge", "challenge");
    if (hubMode === "subscribe" || hubToken || hubChallenge) {
      const match = accounts.find(
        ({ account }) => account.webhookSecret && timingEqual(hubToken, account.webhookSecret),
      );
      if (!match)
        throw Object.assign(
          plain(
            "social_webhook_verify_failed",
            `Verifikasi webhook ${def.name} gagal. Samakan webhook secret di platform dan kartu ini.`,
          ),
          { status: 403 },
        );
      return {
        ok: true,
        platform,
        accountId: match.accountId,
        challenge: hubChallenge,
        body: hubChallenge,
        status: 200,
        events: [],
      };
    }

    // LinkedIn challenge validation handshake.
    const challengeCode = String(parsed?.challengeCode ?? getQuery("challengeCode") ?? "");
    if (platform === "linkedin" && challengeCode) {
      const match = accounts.find(({ account }) => account.appSecret);
      if (!match)
        throw plain(
          "social_webhook_not_configured",
          "Webhook LinkedIn belum dikonfigurasi. Simpan App Secret dan URL relay dulu.",
        );
      const challengeResponse = createHmac("sha256", match.account.appSecret).update(challengeCode).digest("hex");
      return {
        ok: true,
        platform,
        accountId: match.accountId,
        challengeResponse,
        body: { challengeResponse },
        status: 200,
        events: [],
      };
    }

    const signature = (
      headerMap["x-hub-signature-256"] ??
      headerMap["x-li-signature"] ??
      headerMap["x-signature"] ??
      headerMap["tiktok-signature"] ??
      ""
    ).replace(/^sha256=/, "");
    const secretOf = (account) =>
      META_PLATFORMS.has(platform) || platform === "linkedin"
        ? account.appSecret
        : account.webhookSecret || account.appSecret;
    const configured = accounts.filter(({ account }) => secretOf(account));
    if (!configured.length)
      throw plain(
        "social_webhook_not_configured",
        `Webhook ${def.name} belum dikonfigurasi. Simpan App Secret, webhook secret, dan URL relay pada kartu ini dulu.`,
      );
    const matched = configured.find(({ account }) =>
      timingEqual(createHmac("sha256", secretOf(account)).update(raw).digest("hex"), signature),
    );
    if (!matched)
      throw Object.assign(
        plain(
          "social_webhook_signature_invalid",
          `Tanda tangan webhook ${def.name} tidak cocok. Periksa App Secret dan relay Anda.`,
        ),
        { status: 403 },
      );

    const events = [];
    if (META_PLATFORMS.has(platform) && Array.isArray(parsed?.entry)) {
      for (const entry of parsed.entry) {
        for (const change of entry.changes ?? []) {
          events.push({
            id: String(
              change.value?.id ??
                change.value?.media_id ??
                `${entry.id}:${entry.time ?? ""}:${change.field}:${sha256hex(JSON.stringify(change.value ?? {})).slice(0, 16)}`,
            ),
            platform,
            accountId: matched.accountId,
            type: String(change.field ?? "change"),
            field: String(change.field ?? ""),
            entryId: entry.id ?? null,
            senderId: change.value?.from?.id ?? null,
            recipientId: null,
            text: change.value?.text ?? change.value?.message ?? "",
            timestamp: entry.time ? entry.time * 1000 : null,
            value: change.value ?? null,
          });
        }
        for (const item of entry.messaging ?? []) {
          events.push({
            id: String(
              item.message?.mid ??
                `${entry.id}:${item.timestamp ?? ""}:${sha256hex(JSON.stringify(item)).slice(0, 16)}`,
            ),
            platform,
            accountId: matched.accountId,
            type: "message",
            field: "messages",
            entryId: entry.id ?? null,
            senderId: item.sender?.id ?? null,
            recipientId: item.recipient?.id ?? null,
            text: item.message?.text ?? "",
            timestamp: item.timestamp ?? null,
            value: item.message ?? null,
          });
        }
      }
    } else {
      const items = Array.isArray(parsed) ? parsed : [parsed];
      items.forEach((item, index) => {
        events.push({
          id: String(item?.event_id ?? item?.id ?? `${sha256hex(raw).slice(0, 24)}:${index}`),
          platform,
          accountId: matched.accountId,
          type: String(item?.event ?? item?.type ?? "event"),
          field: String(item?.event ?? item?.type ?? ""),
          entryId: item?.user_openid ?? item?.organization ?? null,
          senderId: item?.senderId ?? item?.from?.id ?? null,
          recipientId: item?.recipientId ?? null,
          text: item?.text ?? item?.content?.text ?? "",
          timestamp: item?.create_time ? item.create_time * 1000 : (item?.timestamp ?? null),
          value: item?.content ?? item ?? null,
        });
      });
    }

    const seen = Array.isArray(matched.account.webhookEventIds) ? matched.account.webhookEventIds : [];
    const fresh = [];
    let duplicates = 0;
    for (const event of events) {
      if (seen.includes(event.id)) {
        duplicates += 1;
        continue;
      }
      if (this.#onEvent) await this.#onEvent(event);
      seen.push(event.id);
      fresh.push(event);
    }
    matched.account.webhookEventIds = seen.slice(-500);
    return {
      ok: true,
      platform,
      accountId: matched.accountId,
      status: 200,
      received: events.length,
      duplicates,
      events: fresh,
    };
  }

  forget(platform, accountId) {
    delete this.#secrets.socialAccounts[this.#key(platform, accountId)];
    return { ok: true, forgotten: true, ...this.status(platform, accountId) };
  }
}
