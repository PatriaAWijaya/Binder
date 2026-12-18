// Google Workspace OAuth + Google Scrape (Places API New) for CRM Studio.
// Clean-room implementation against Google's public OAuth 2.0 / Workspace
// REST APIs. The user supplies their own Google Cloud OAuth client; client
// secret and tokens live only in the daemon's 0600 channel-secrets file and
// never reach the renderer, logs, or runtime-state.json.
import { createHash, randomBytes } from "node:crypto";

export const GOOGLE_SERVICES = Object.freeze({
  gmail: {
    name: "Gmail",
    scopes: [
      "https://www.googleapis.com/auth/gmail.readonly",
      "https://www.googleapis.com/auth/gmail.send",
      "https://www.googleapis.com/auth/gmail.compose",
    ],
  },
  drive: {
    name: "Drive",
    scopes: ["https://www.googleapis.com/auth/drive.file", "https://www.googleapis.com/auth/drive.readonly"],
  },
  docs: { name: "Docs", scopes: ["https://www.googleapis.com/auth/documents"] },
  sheets: { name: "Sheets", scopes: ["https://www.googleapis.com/auth/spreadsheets"] },
  contacts: {
    name: "Kontak",
    scopes: ["https://www.googleapis.com/auth/contacts.readonly"],
  },
  calendar: {
    name: "Calendar",
    scopes: [
      "https://www.googleapis.com/auth/calendar.events",
      "https://www.googleapis.com/auth/calendar.calendarlist.readonly",
    ],
  },
});

const ACTION_SERVICE = {
  "gmail.list": "gmail",
  "gmail.send": "gmail",
  "gmail.draft": "gmail",
  "drive.list": "drive",
  "drive.upload": "drive",
  "drive.download": "drive",
  "docs.read": "docs",
  "docs.create": "docs",
  "sheets.read": "sheets",
  "sheets.write": "sheets",
  "calendar.list": "calendar",
  "calendar.create": "calendar",
  "contacts.list": "contacts",
  "contacts.groups": "contacts",
};
export const GOOGLE_ACTIONS = Object.freeze(Object.keys(ACTION_SERVICE));

const b64url = (buf) => Buffer.from(buf).toString("base64url");
const plain = (code, message) => Object.assign(new Error(code), { plainMessage: message });

export class GoogleWorkspace {
  #secrets; // channelSecrets object (shared reference, persisted by daemon)
  #fetch;
  #now;
  #pending = new Map(); // state -> {accountId, verifier, nonce, redirectUri, expiresAt}
  #endpoints;

  constructor(secrets, { fetchImpl = (...a) => fetch(...a), now = () => Date.now(), endpoints = {} } = {}) {
    this.#secrets = secrets;
    this.#fetch = fetchImpl;
    this.#now = now;
    this.#endpoints = {
      auth: "https://accounts.google.com/o/oauth2/v2/auth",
      token: "https://oauth2.googleapis.com/token",
      revoke: "https://oauth2.googleapis.com/revoke",
      userinfo: "https://openidconnect.googleapis.com/v1/userinfo",
      gmail: "https://gmail.googleapis.com/gmail/v1",
      drive: "https://www.googleapis.com/drive/v3",
      driveUpload: "https://www.googleapis.com/upload/drive/v3",
      docs: "https://docs.googleapis.com/v1",
      sheets: "https://sheets.googleapis.com/v4",
      calendar: "https://www.googleapis.com/calendar/v3",
      places: "https://places.googleapis.com/v1",
      people: "https://people.googleapis.com/v1",
      ...endpoints,
    };
    if (!this.#secrets.googleAccounts) this.#secrets.googleAccounts = {};
  }

  #acct(accountId) {
    return this.#secrets.googleAccounts[accountId] ?? null;
  }

  /** Public status for one card. Never includes secret or token values. */
  status(accountId) {
    const a = this.#acct(accountId);
    if (!a?.clientId)
      return {
        state: "stopped",
        connected: false,
        label: "Google belum ditautkan",
        nextStep:
          "Buat proyek Google Cloud dan OAuth client Desktop, isi Client ID dan Secret pada kartu ini, lalu tekan Tautkan Google.",
        clientIdSet: false,
        email: null,
        services: [],
      };
    const services = Object.keys(GOOGLE_SERVICES).filter((s) =>
      GOOGLE_SERVICES[s].scopes.every((scope) => (a.scopes ?? []).includes(scope)),
    );
    if (a.refreshToken || a.accessToken)
      return {
        state: "connected",
        connected: true,
        label: a.email ? `Google terhubung sebagai ${a.email}` : "Google terhubung",
        nextStep: null,
        clientIdSet: true,
        clientType: a.clientType ?? "desktop",
        email: a.email ?? null,
        services,
      };
    return {
      state: "stopped",
      connected: false,
      label: "Kredensial Google tersimpan, belum ditautkan",
      nextStep: "Tekan Tautkan Google dan setujui akses di halaman resmi Google.",
      clientIdSet: true,
      clientType: a.clientType ?? "desktop",
      email: null,
      services: [],
    };
  }

  saveCredentials(accountId, { clientId, clientSecret, clientType = "desktop" } = {}) {
    const id = String(clientId ?? "").trim();
    const secret = String(clientSecret ?? "").trim();
    if (!id) throw plain("google_client_id_missing", "Isi Client ID dari Google Cloud Console dulu.");
    const prev = this.#acct(accountId) ?? {};
    if (!secret && !prev.clientSecret)
      throw plain("google_client_secret_missing", "Isi Client Secret dari Google Cloud Console dulu.");
    this.#secrets.googleAccounts[accountId] = {
      ...prev,
      clientId: id,
      clientSecret: secret || prev.clientSecret,
      clientType: clientType === "web" ? "web" : "desktop",
    };
    return this.status(accountId);
  }

  /** Build the official consent URL. PKCE S256, state, nonce, offline. */
  startLink(accountId, { redirectUri, services = ["gmail", "drive", "docs", "sheets", "calendar", "contacts"] } = {}) {
    const a = this.#acct(accountId);
    if (!a?.clientId || !a?.clientSecret)
      throw plain("google_credentials_missing", "Simpan Client ID dan Secret Google dulu pada kartu ini.");
    if (!/^http:\/\/127\.0\.0\.1:\d+\//.test(String(redirectUri ?? "")))
      throw plain(
        "google_redirect_invalid",
        "Alamat callback lokal tidak valid. Buka ulang CRM Studio lalu coba lagi.",
      );
    const wanted = services.filter((s) => GOOGLE_SERVICES[s]);
    const scopes = ["openid", "email", ...wanted.flatMap((s) => GOOGLE_SERVICES[s].scopes)];
    const verifier = b64url(randomBytes(48));
    const state = b64url(randomBytes(32));
    const nonce = b64url(randomBytes(16));
    this.#pending.set(state, {
      accountId,
      verifier,
      nonce,
      redirectUri,
      expiresAt: this.#now() + 5 * 60_000,
    });
    const params = new URLSearchParams({
      client_id: a.clientId,
      redirect_uri: redirectUri,
      response_type: "code",
      scope: [...new Set(scopes)].join(" "),
      access_type: "offline",
      include_granted_scopes: "true",
      prompt: "consent",
      state,
      nonce,
      code_challenge: b64url(createHash("sha256").update(verifier).digest()),
      code_challenge_method: "S256",
    });
    return { authUrl: `${this.#endpoints.auth}?${params}`, services: wanted };
  }

  /** OAuth callback: verify state, exchange code, store tokens + email. */
  async handleCallback({ code, state, error } = {}) {
    if (error)
      throw plain("google_consent_denied", "Persetujuan Google dibatalkan. Tekan Tautkan Google untuk mencoba lagi.");
    const pending = this.#pending.get(String(state ?? ""));
    if (!pending || pending.expiresAt < this.#now()) {
      this.#pending.delete(String(state ?? ""));
      throw plain(
        "google_state_invalid",
        "Tautan Google kedaluwarsa atau tidak dikenal. Tekan Tautkan Google lagi dari aplikasi.",
      );
    }
    this.#pending.delete(String(state));
    if (!code) throw plain("google_code_missing", "Google tidak mengirim kode. Tekan Tautkan Google lagi.");
    const a = this.#acct(pending.accountId);
    if (!a)
      throw plain(
        "google_credentials_missing",
        "Kredensial Google tidak ditemukan. Simpan ulang Client ID dan Secret.",
      );
    const token = await this.#tokenRequest({
      grant_type: "authorization_code",
      code: String(code),
      client_id: a.clientId,
      client_secret: a.clientSecret,
      redirect_uri: pending.redirectUri,
      code_verifier: pending.verifier,
    });
    a.accessToken = token.access_token;
    if (token.refresh_token) a.refreshToken = token.refresh_token;
    a.expiresAt = this.#now() + Number(token.expires_in ?? 3600) * 1000;
    a.scopes = String(token.scope ?? "")
      .split(" ")
      .filter(Boolean);
    a.connectedAt = this.#now();
    const info = await this.#api(pending.accountId, this.#endpoints.userinfo).catch(() => null);
    a.email = info?.email ?? a.email ?? null;
    return { accountId: pending.accountId, ...this.status(pending.accountId) };
  }

  async #tokenRequest(form) {
    let res;
    try {
      res = await this.#fetch(this.#endpoints.token, {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams(form).toString(),
        signal: AbortSignal.timeout(20_000),
      });
    } catch {
      throw plain("google_unreachable", "Google belum bisa dihubungi. Periksa koneksi internet lalu coba lagi.");
    }
    const body = await res.json().catch(() => ({}));
    if (!res.ok || !body.access_token)
      throw plain(
        "google_oauth_failed",
        "Google menolak kredensial atau kode. Periksa Client ID, Secret, tipe client, dan redirect URI di Google Cloud Console.",
      );
    return body;
  }

  async #accessToken(accountId, forceRefresh = false) {
    const a = this.#acct(accountId);
    if (!a?.accessToken && !a?.refreshToken)
      throw plain("google_not_connected", "Google belum ditautkan pada kartu ini. Tekan Tautkan Google dulu.");
    if (!forceRefresh && a.accessToken && (a.expiresAt ?? 0) > this.#now() + 60_000) return a.accessToken;
    if (!a.refreshToken)
      throw plain("google_needs_reauth", "Sesi Google berakhir. Tekan Tautkan Google untuk masuk lagi.");
    const token = await this.#tokenRequest({
      grant_type: "refresh_token",
      refresh_token: a.refreshToken,
      client_id: a.clientId,
      client_secret: a.clientSecret,
    }).catch((e) => {
      if (e.message === "google_oauth_failed")
        throw plain(
          "google_needs_reauth",
          "Akses Google dicabut atau kedaluwarsa. Tekan Tautkan Google untuk masuk lagi.",
        );
      throw e;
    });
    a.accessToken = token.access_token;
    a.expiresAt = this.#now() + Number(token.expires_in ?? 3600) * 1000;
    if (token.scope) a.scopes = String(token.scope).split(" ").filter(Boolean);
    return a.accessToken;
  }

  async #api(accountId, url, { method = "GET", body, headers = {}, raw = false } = {}) {
    const call = async (token) =>
      this.#fetch(url, {
        method,
        headers: { authorization: `Bearer ${token}`, ...headers },
        body,
        signal: AbortSignal.timeout(30_000),
      });
    let res = await call(await this.#accessToken(accountId));
    if (res.status === 401) res = await call(await this.#accessToken(accountId, true));
    if (raw) {
      if (!res.ok)
        throw plain(
          "google_api_failed",
          `Google menjawab ${res.status}. Periksa izin layanan dan kuota proyek Google Cloud.`,
        );
      return res;
    }
    const parsed = await res.json().catch(() => ({}));
    if (!res.ok)
      throw plain(
        res.status === 403 ? "google_needs_consent" : "google_api_failed",
        res.status === 403
          ? "Izin layanan ini belum disetujui atau API belum diaktifkan di Google Cloud Console. Centang layanannya lalu tautkan ulang, dan aktifkan API terkait."
          : `Google menjawab ${res.status}. Periksa izin layanan dan kuota proyek Google Cloud.`,
      );
    return parsed;
  }

  /** Read-only Google contacts + labels through People API. */
  async directory(accountId) {
    this.#requireService(accountId, "contacts.list");
    const people = this.#endpoints.people;
    const contacts = [];
    let pageToken = "";
    for (let page = 0; page < 10; page += 1) {
      const params = new URLSearchParams({
        personFields: "names,emailAddresses,phoneNumbers,memberships",
        pageSize: "1000",
        sortOrder: "FIRST_NAME_ASCENDING",
      });
      if (pageToken) params.set("pageToken", pageToken);
      const out = await this.#api(accountId, `${people}/people/me/connections?${params}`);
      for (const person of out.connections ?? []) {
        contacts.push({
          id: person.resourceName ?? "",
          savedName: person.names?.[0]?.displayName ?? "",
          profileName: "",
          name: person.names?.[0]?.displayName ?? "",
          phone: String(person.phoneNumbers?.[0]?.value ?? "").replace(/[^\d+]/g, ""),
          email: person.emailAddresses?.[0]?.value ?? "",
          handle: "",
          source: "google_contact",
          groupIds: (person.memberships ?? []).map((m) => m.contactGroupMembership?.contactGroupId).filter(Boolean),
        });
      }
      pageToken = out.nextPageToken ?? "";
      if (!pageToken) break;
    }
    const groupsOut = await this.#api(
      accountId,
      `${people}/contactGroups?pageSize=200&groupFields=name,memberCount,groupType`,
    ).catch(() => ({ contactGroups: [] }));
    const groups = (groupsOut.contactGroups ?? [])
      .filter((g) => g.groupType !== "SYSTEM_CONTACT_GROUP" || (g.memberCount ?? 0) > 0)
      .map((g) => ({
        id: g.resourceName ?? "",
        name: g.formattedName ?? g.name ?? "",
        memberCount: g.memberCount ?? null,
        description: "Label kontak Google",
        source: "google_label",
      }))
      .filter((g) => g.id && g.name);
    return { contacts: contacts.filter((c) => c.id), groups, channels: [], errors: {} };
  }

  async test(accountId) {
    const info = await this.#api(accountId, this.#endpoints.userinfo);
    const a = this.#acct(accountId);
    if (info?.email) a.email = info.email;
    return { ok: true, label: `Google terhubung sebagai ${info?.email ?? a?.email ?? "akun Google"}` };
  }

  async unlink(accountId) {
    const a = this.#acct(accountId);
    if (a?.refreshToken || a?.accessToken) {
      await this.#fetch(this.#endpoints.revoke, {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ token: a.refreshToken ?? a.accessToken }).toString(),
        signal: AbortSignal.timeout(15_000),
      }).catch(() => null);
    }
    if (a) {
      delete a.accessToken;
      delete a.refreshToken;
      delete a.expiresAt;
      a.scopes = [];
      a.email = null;
    }
    return this.status(accountId);
  }

  forget(accountId) {
    delete this.#secrets.googleAccounts[accountId];
  }

  #requireService(accountId, action) {
    const service = ACTION_SERVICE[action];
    if (!service) throw plain("google_action_unknown", "Fungsi Google tidak dikenal.");
    const a = this.#acct(accountId);
    const granted = a?.scopes ?? [];
    if (!GOOGLE_SERVICES[service].scopes.every((s) => granted.includes(s)))
      throw plain(
        "google_needs_consent",
        `Izin ${GOOGLE_SERVICES[service].name} belum disetujui. Centang ${GOOGLE_SERVICES[service].name} pada kartu Google lalu tautkan ulang.`,
      );
    return service;
  }

  /** One Workspace function. Params validated per action, plain errors. */
  async action(accountId, action, p = {}) {
    this.#requireService(accountId, action);
    const E = this.#endpoints;
    const need = (value, label) => {
      const v = String(value ?? "").trim();
      if (!v) throw plain("google_param_missing", `Isi ${label} dulu.`);
      return v;
    };
    const mime = () => {
      const to = need(p.to, "alamat tujuan");
      const subject = String(p.subject ?? "(tanpa subjek)");
      const body = String(p.body ?? "");
      return b64url(
        Buffer.from(`To: ${to}\r\nSubject: ${subject}\r\nContent-Type: text/plain; charset="UTF-8"\r\n\r\n${body}`),
      );
    };
    switch (action) {
      case "gmail.list": {
        const q = encodeURIComponent(String(p.query ?? ""));
        const list = await this.#api(
          accountId,
          `${E.gmail}/users/me/messages?maxResults=${Math.min(Number(p.maxResults ?? 10), 25)}&q=${q}`,
        );
        const messages = [];
        for (const m of list.messages ?? []) {
          const full = await this.#api(
            accountId,
            `${E.gmail}/users/me/messages/${m.id}?format=metadata&metadataHeaders=Subject&metadataHeaders=From`,
          ).catch(() => null);
          const headers = Object.fromEntries((full?.payload?.headers ?? []).map((h) => [h.name, h.value]));
          messages.push({
            id: m.id,
            subject: headers.Subject ?? "",
            from: headers.From ?? "",
            snippet: full?.snippet ?? "",
          });
        }
        return { messages };
      }
      case "gmail.send": {
        const sent = await this.#api(accountId, `${E.gmail}/users/me/messages/send`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ raw: mime() }),
        });
        return { id: sent.id, label: "Email terkirim lewat Gmail." };
      }
      case "gmail.draft": {
        const draft = await this.#api(accountId, `${E.gmail}/users/me/drafts`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ message: { raw: mime() } }),
        });
        return { id: draft.id, label: "Draf Gmail dibuat." };
      }
      case "drive.list": {
        const q = encodeURIComponent(String(p.query ?? ""));
        const out = await this.#api(
          accountId,
          `${E.drive}/files?pageSize=25&fields=files(id,name,mimeType,modifiedTime,size)&q=${q}`,
        );
        return { files: out.files ?? [] };
      }
      case "drive.upload": {
        const name = need(p.name, "nama file");
        const content = String(p.content ?? "");
        const boundary = `crm${randomBytes(8).toString("hex")}`;
        const body =
          `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ name })}\r\n` +
          `--${boundary}\r\nContent-Type: ${p.mimeType ?? "text/plain"}\r\n\r\n${content}\r\n--${boundary}--`;
        const out = await this.#api(accountId, `${E.driveUpload}/files?uploadType=multipart&fields=id,name`, {
          method: "POST",
          headers: { "content-type": `multipart/related; boundary=${boundary}` },
          body,
        });
        return { id: out.id, name: out.name, label: "File terunggah ke Drive." };
      }
      case "drive.download": {
        const id = need(p.fileId, "ID file Drive");
        const res = await this.#api(accountId, `${E.drive}/files/${encodeURIComponent(id)}?alt=media`, { raw: true });
        const text = (await res.text()).slice(0, 200_000);
        return { fileId: id, contentText: text };
      }
      case "docs.read": {
        const id = need(p.documentId, "ID dokumen");
        const doc = await this.#api(accountId, `${E.docs}/documents/${encodeURIComponent(id)}`);
        const text = (doc.body?.content ?? [])
          .flatMap((el) => el.paragraph?.elements ?? [])
          .map((el) => el.textRun?.content ?? "")
          .join("");
        return { documentId: id, title: doc.title ?? "", text: text.slice(0, 200_000) };
      }
      case "docs.create": {
        const title = need(p.title, "judul dokumen");
        const doc = await this.#api(accountId, `${E.docs}/documents`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ title }),
        });
        if (p.body)
          await this.#api(accountId, `${E.docs}/documents/${doc.documentId}:batchUpdate`, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ requests: [{ insertText: { location: { index: 1 }, text: String(p.body) } }] }),
          });
        return { documentId: doc.documentId, title, label: "Dokumen Google dibuat." };
      }
      case "sheets.read": {
        const id = need(p.spreadsheetId, "ID spreadsheet");
        const range = encodeURIComponent(String(p.range ?? "A1:Z100"));
        const out = await this.#api(accountId, `${E.sheets}/spreadsheets/${encodeURIComponent(id)}/values/${range}`);
        return { spreadsheetId: id, range: out.range ?? p.range, values: out.values ?? [] };
      }
      case "sheets.write": {
        const id = need(p.spreadsheetId, "ID spreadsheet");
        const range = String(p.range ?? "A1");
        const values = Array.isArray(p.values) ? p.values : [[String(p.value ?? "")]];
        const out = await this.#api(
          accountId,
          `${E.sheets}/spreadsheets/${encodeURIComponent(id)}/values/${encodeURIComponent(range)}?valueInputOption=USER_ENTERED`,
          { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ range, values }) },
        );
        return {
          spreadsheetId: id,
          updatedCells: out.updatedCells ?? values.flat().length,
          label: "Spreadsheet diperbarui.",
        };
      }
      case "calendar.list": {
        const cal = encodeURIComponent(String(p.calendarId ?? "primary"));
        const out = await this.#api(
          accountId,
          `${E.calendar}/calendars/${cal}/events?timeMin=${encodeURIComponent(new Date(this.#now()).toISOString())}&maxResults=25&singleEvents=true&orderBy=startTime`,
        );
        return {
          events: (out.items ?? []).map((e) => ({
            id: e.id,
            summary: e.summary ?? "",
            start: e.start?.dateTime ?? e.start?.date ?? "",
            end: e.end?.dateTime ?? e.end?.date ?? "",
          })),
        };
      }
      case "calendar.create": {
        const summary = need(p.summary, "judul acara");
        const start = need(p.start, "waktu mulai acara");
        const end = need(p.end, "waktu selesai acara");
        const cal = encodeURIComponent(String(p.calendarId ?? "primary"));
        const out = await this.#api(accountId, `${E.calendar}/calendars/${cal}/events`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            summary,
            description: String(p.description ?? ""),
            start: { dateTime: new Date(start).toISOString(), timeZone: "Asia/Jakarta" },
            end: { dateTime: new Date(end).toISOString(), timeZone: "Asia/Jakarta" },
          }),
        });
        return { id: out.id, summary, label: "Acara Calendar dibuat." };
      }
      case "contacts.list": {
        const dir = await this.directory(accountId);
        return { contacts: dir.contacts.slice(0, 500), total: dir.contacts.length };
      }
      case "contacts.groups": {
        const dir = await this.directory(accountId);
        return { groups: dir.groups, total: dir.groups.length };
      }
      default:
        throw plain("google_action_unknown", "Fungsi Google tidak dikenal.");
    }
  }

  // ---- Google Scrape: Places API (New) -------------------------------------
  async placesSearch(apiKey, query, { maxResultCount = 20 } = {}) {
    if (!apiKey) throw plain("google_scrape_key_missing", "Isi kunci API Google Scrape di Setting Scrape dulu.");
    let res;
    try {
      res = await this.#fetch(`${this.#endpoints.places}/places:searchText`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-goog-api-key": apiKey,
          "x-goog-fieldmask":
            "places.id,places.displayName,places.formattedAddress,places.nationalPhoneNumber,places.internationalPhoneNumber,places.websiteUri,places.types",
        },
        body: JSON.stringify({
          textQuery: String(query ?? ""),
          languageCode: "id",
          regionCode: "ID",
          maxResultCount: Math.min(Math.max(Number(maxResultCount) || 20, 1), 20),
        }),
        signal: AbortSignal.timeout(20_000),
      });
    } catch {
      throw plain("google_unreachable", "Google belum bisa dihubungi. Periksa koneksi internet lalu coba lagi.");
    }
    const body = await res.json().catch(() => ({}));
    if (!res.ok)
      throw plain(
        "google_scrape_failed",
        `Google Places menjawab ${res.status}. Periksa kunci API, Places API (New) aktif, dan billing proyek Google Cloud.`,
      );
    return (body.places ?? []).map((place) => ({
      name: place.displayName?.text ?? "",
      phone: place.internationalPhoneNumber ?? place.nationalPhoneNumber ?? "",
      email: "",
      category: (place.types ?? []).join(", "),
      address: place.formattedAddress ?? "",
      website: place.websiteUri ?? "",
    }));
  }

  async placesTest(apiKey) {
    const rows = await this.placesSearch(apiKey, "Jakarta", { maxResultCount: 1 });
    return { ok: true, label: `Kunci Google Scrape bekerja. Places API (New) menjawab ${rows.length} hasil uji.` };
  }
}
