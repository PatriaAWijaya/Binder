// Connected-account directory proof: synthetic WAHA only, no message sent.
import assert from "node:assert/strict";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import {
  ACCOUNT_CAPABILITIES,
  maskPhone,
  mergeDirectoryContacts,
  parsePhoneContacts,
  resolveContactName,
} from "../src/accounts.mjs";
import { CrmRuntime } from "../src/runtime.mjs";
import { appHtml } from "../src/ui.mjs";
import { WahaManager } from "../src/waha.mjs";

const OWNER = { state: "owner", tier: "premium" };

function fakeWaha() {
  return {
    bundled: true,
    async status() {
      return {
        state: "connected",
        connected: true,
        label: "WhatsApp terhubung",
        accountName: "Pemilik Sintetis",
        accountMasked: "+628•••0001",
        storeEnabled: true,
      };
    },
    async directory() {
      return {
        contacts: [
          {
            id: "6281200001111@c.us",
            name: "Kontak Satu",
            phone: "6281200001111",
            email: "",
            handle: "",
            source: "whatsapp_contact",
          },
          {
            id: "6281200001111@c.us",
            name: "Kontak Satu Duplikat",
            phone: "6281200001111",
            email: "",
            handle: "",
            source: "whatsapp_contact",
          },
          {
            id: "6281200002222@c.us",
            name: "Kontak Dua",
            phone: "6281200002222",
            email: "",
            handle: "",
            source: "whatsapp_contact",
          },
        ],
        groups: [
          { id: "120363@g.us", name: "Grup Sintetis", memberCount: 3, description: "", source: "whatsapp_group" },
        ],
        channels: [
          {
            id: "120363@newsletter",
            name: "Channel Sintetis",
            followerCount: 10,
            description: "",
            source: "whatsapp_channel",
          },
        ],
        errors: {},
      };
    },
    async groupParticipants() {
      return {
        selfAdmin: true,
        participants: [
          { id: "6281200001111@c.us", phone: "6281200001111", admin: false },
          { id: "6281200002222@c.us", phone: "6281200002222", admin: false },
          { id: "6281200002222@c.us", phone: "6281200002222", admin: false },
        ],
      };
    },
  };
}

async function approveProject(runtime) {
  const created = await runtime.createProject();
  await runtime.approveProject(created.activeProjectId, { agree: true });
}

test("capability catalog covers all channels honestly", () => {
  assert.deepEqual(Object.keys(ACCOUNT_CAPABILITIES), [
    "whatsapp",
    "telegram",
    "google",
    "instagram",
    "facebook",
    "threads",
    "linkedin",
    "tiktok",
  ]);
  assert.equal(ACCOUNT_CAPABILITIES.instagram.contacts.state, "unsupported_official");
  assert.equal(ACCOUNT_CAPABILITIES.google.contacts.state, "needs_permission");
  assert.equal(maskPhone("6281200001111"), "+628•••1111");
  const html = appHtml();
  assert.ok(html.includes("Akun Terhubung"));
  // Unconnected accounts start collapsed: red status, chevron head, hidden body.
  assert.ok(html.includes("data-acct-toggle"));
  assert.ok(html.includes('aria-expanded="false"'));
  assert.ok(html.includes(".acct-status.off{color:var(--err)}"));
  assert.ok(html.includes("acct-body"));
  assert.ok(html.includes("body.hidden=open"));
  // Regression 18 Dec 2026: esc was spliced into maskPhoneUi, so Database
  // with phone candidates threw ReferenceError and showed generic retry.
  const escLine = html.split("\n").find((l) => l.startsWith("function esc("));
  const maskLine = html.split("\n").find((l) => l.startsWith("function maskPhoneUi("));
  assert.ok(escLine && escLine.endsWith("})}") && escLine.includes("[c]"), "esc definition complete");
  assert.ok(maskLine && maskLine.includes("replace(/\\D/g"), "mask strips non-digits");
  const uiFns = new Function(`${escLine}\n${maskLine}\nreturn { esc, maskPhoneUi };`)();
  assert.equal(uiFns.esc(`<a href="x">'&`), "&lt;a href=&quot;x&quot;&gt;&#39;&amp;");
  assert.equal(uiFns.maskPhoneUi("+62 812-0000-1111"), "+628•••1111");
  assert.equal(uiFns.maskPhoneUi(""), "");
  assert.ok(!html.includes("Halaman belum bisa dimuat. Coba lagi."));
  // Regression 18 Dec 2026: group search needed the Cari button, clearing
  // the keyword kept the old filter, and re-render jumped the left column
  // to the top. Search now runs on typing and Enter, scroll and focus are
  // captured before re-render and restored after it.
  assert.ok(html.includes("pickSearch.oninput"), "picker search follows typing");
  assert.ok(html.includes("acctSearch.oninput"), "account search follows typing");
  assert.ok(html.includes('ev.key==="Enter"'), "Enter runs the search");
  assert.ok(html.includes("captureDatabaseView()"), "view captured before re-render");
  assert.ok(html.includes("restoreDatabaseView(viewState)"), "view restored after re-render");
  assert.ok(html.includes("selectedContacts"), "contact checks survive filtering");
});

test("WAHA new session enables NOWEB store and existing session migrates without logout", async () => {
  const calls = [];
  let config = {};
  const fetchImpl = async (url, init = {}) => {
    const path = String(url);
    calls.push(`${init.method ?? "GET"} ${path}`);
    const json = (body, ok = true, status = 200) => ({
      ok,
      status,
      text: async () => JSON.stringify(body),
      json: async () => body,
    });
    if (path.endsWith("/ping")) return json({ ok: true });
    if (path.includes("/api/sessions/crm-studio") && (init.method ?? "GET") === "GET")
      return json({
        name: "crm-studio",
        status: "WORKING",
        config,
        me: { id: "6281200000001@c.us", pushName: "Sintetis" },
      });
    if (path.includes("/api/sessions/crm-studio") && init.method === "PUT") {
      config = JSON.parse(init.body).config;
      return json({ ok: true });
    }
    if (path.includes("/restart")) return json({ ok: true });
    if (path.includes("/api/contacts/all")) return json([{ id: "999111@lid", pushname: "Kontak Satu" }]);
    if (path.includes("/groups"))
      return json({
        "120363@g.us": {
          id: "120363@g.us",
          subject: "Grup Sintetis",
          size: 3,
          participants: [
            { id: "999111@lid", phoneNumber: "6281200001111" },
            { id: "6281200002222@c.us", phoneNumber: "6281200002222", admin: true },
          ],
        },
      });
    if (path.includes("/channels")) return json([]);
    return json({}, false, 404);
  };
  const dir = await mkdtemp(join(tmpdir(), "crm-waha-"));
  const waha = new WahaManager({ dataDir: dir, wahaDir: "/synthetic", fetchImpl });
  // Pretend sidecar already running without spawning a process.
  waha.ensureStarted = async () => ({ ok: true });
  Object.defineProperty(waha, "running", { get: () => true });
  Object.defineProperty(waha, "baseUrl", { get: () => "http://127.0.0.1:9" });
  const directory = await waha.directory();
  assert.equal(directory.contacts.length, 2);
  const lidContact = directory.contacts.find((c) => c.phone === "6281200001111");
  assert.equal(lidContact.profileName, "Kontak Satu", "LID contact name bridges to participant phone");
  assert.equal(directory.groups.length, 1);
  assert.equal(directory.channels.length, 0);
  assert.equal(config.noweb.store.enabled, true);
  assert.equal(config.noweb.store.fullSync, true);
  assert.ok(!calls.some((c) => c.includes("logout") || c.includes("DELETE")));
});

test("sync, masked directory, candidates dedupe, group scrape preview", async () => {
  const dir = await mkdtemp(join(tmpdir(), "crm-accounts-"));
  const runtime = await CrmRuntime.load(dir, { waha: fakeWaha(), secrets: {} });
  await approveProject(runtime);
  const before = await runtime.connectedAccounts(OWNER);
  assert.equal(before.accounts.length, 8);
  assert.equal(before.accounts[0].statusLabel, "Terhubung");
  assert.equal(before.accounts[1].statusLabel, "Belum terhubung");
  assert.equal(before.limit, 10);

  const sync = await runtime.syncConnectedAccount("whatsapp", "whatsapp-1", OWNER);
  assert.equal(sync.ok, true);
  assert.deepEqual(sync.counts, { contacts: 2, groups: 1, channels: 1 });

  const contacts = runtime.accountDirectoryView("whatsapp", "whatsapp-1", "contacts", { query: "dua" }, OWNER);
  assert.equal(contacts.total, 1);
  assert.equal(contacts.entries[0].contactMasked, "+628•••2222");
  assert.ok(!JSON.stringify(contacts).includes("6281200002222"));

  const groups = runtime.accountDirectoryView("whatsapp", "whatsapp-1", "groups", {}, OWNER);
  assert.equal(groups.entries[0].name, "Grup Sintetis");

  const candidates = await runtime.candidatesFromContacts("whatsapp", "whatsapp-1", ["idx:0", "idx:1", "idx:2"], OWNER);
  assert.equal(candidates.selected, 2);
  assert.equal(candidates.job.state, "preview");
  assert.equal(runtime.data.leads.length, 0);

  const scrape = await runtime.scrapeStart({
    sourceChannel: "whatsapp_group",
    groupChannel: "Grup Sintetis",
    description: "Grup Sintetis",
    accountId: "whatsapp-1",
    groupId: "120363@g.us",
    preview: true,
  });
  assert.equal(scrape.state, "preview");
  assert.equal(scrape.found, 2);
  assert.equal(runtime.data.leads.length, 0);

  const outside = runtime.accountDirectoryView("whatsapp", "whatsapp-1", "contacts", { scope: "outside_group" }, OWNER);
  assert.equal(outside.total, 2);
  const contactScrape = await runtime.scrapeStart({
    sourceChannel: "whatsapp_contacts",
    description: "Kontak di luar grup",
    accountId: "whatsapp-1",
    contactScope: "all_filtered",
    preview: true,
  });
  assert.equal(contactScrape.state, "preview");
  assert.equal(contactScrape.found, 2);
  assert.match(contactScrape.reason, /di luar grup/);
  assert.equal(runtime.data.leads.length, 0);

  const multiGroup = await runtime.scrapeStart({
    sourceChannel: "whatsapp_group",
    description: "Dua grup",
    accountId: "whatsapp-1",
    groupIds: ["120363@g.us", "120363@g.us"],
    preview: true,
  });
  assert.equal(multiGroup.state, "preview");
  assert.equal(multiGroup.found, 2);

  const channelScrape = await runtime.scrapeStart({
    sourceChannel: "whatsapp_channel",
    groupChannel: "Channel Sintetis",
    description: "Channel Sintetis",
    accountId: "whatsapp-1",
    groupId: "120363@newsletter",
    preview: true,
  });
  assert.match(channelScrape.reason, /tidak memberi daftar pengikut/);

  const unsupported = await runtime.syncConnectedAccount("instagram", "instagram-1", OWNER);
  assert.equal(unsupported.ok, false);
  assert.match(unsupported.verdict, /belum terhubung/);
});

test("name resolver: saved, profile, username, generic across channels", () => {
  assert.deepEqual(
    resolveContactName({ savedName: "Nama Tersimpan", profileName: "Nama Profil", username: "sintetis" }),
    { name: "Nama Tersimpan", nameSource: "saved", rank: 3 },
  );
  assert.equal(resolveContactName({ profileName: "Nama Profil", username: "sintetis" }).name, "Nama Profil");
  assert.equal(resolveContactName({ username: "sintetis" }).name, "@sintetis");
  assert.equal(resolveContactName({}).name, "Anonymous");
  assert.equal(resolveContactName({ name: "Anggota grup +628•••0000" }).name, "Anonymous");
  // Eight-channel matrix stays honest about official name sources.
  assert.equal(ACCOUNT_CAPABILITIES.whatsapp.contacts.state, "supported");
  assert.equal(ACCOUNT_CAPABILITIES.telegram.contacts.state, "supported_limited");
  assert.equal(ACCOUNT_CAPABILITIES.google.contacts.state, "needs_permission");
  assert.equal(ACCOUNT_CAPABILITIES.facebook.channels.state, "supported");
  for (const ch of ["instagram", "threads", "linkedin", "tiktok"])
    assert.equal(ACCOUNT_CAPABILITIES[ch].contacts.state, "unsupported_official");
});

test("group scrape merges saved names, old candidates and generic leads update on sync", async () => {
  const dir = await mkdtemp(join(tmpdir(), "crm-names-"));
  let savedName = "Kontak Tersimpan Sintetis";
  const waha = {
    bundled: true,
    async status() {
      return {
        state: "connected",
        connected: true,
        label: "WhatsApp terhubung",
        accountName: "Sintetis",
        accountMasked: "+628•••0001",
      };
    },
    async directory() {
      return {
        contacts: [
          {
            id: "6281200001111@c.us",
            savedName,
            profileName: "Profil Sintetis",
            name: savedName,
            phone: "6281200001111",
            email: "",
            handle: "",
            source: "whatsapp_contact",
          },
          {
            id: "6281200002222@c.us",
            savedName: "",
            profileName: "Hanya Profil",
            name: "Hanya Profil",
            phone: "6281200002222",
            email: "",
            handle: "",
            source: "whatsapp_contact",
          },
        ],
        groups: [{ id: "120363@g.us", name: "Grup Sintetis", memberCount: 3, source: "whatsapp_group" }],
        channels: [],
        errors: {},
      };
    },
    async groupParticipants() {
      return {
        selfAdmin: true,
        participants: [
          { id: "6281200001111@c.us", phone: "6281200001111", admin: false },
          { id: "6281200002222@c.us", phone: "6281200002222", admin: false },
          { id: "6281200003333@c.us", phone: "6281200003333", admin: false },
        ],
      };
    },
  };
  const runtime = await CrmRuntime.load(dir, { waha, secrets: {} });
  await approveProject(runtime);
  await runtime.syncConnectedAccount("whatsapp", "whatsapp-1", OWNER);
  const scrape = await runtime.scrapeStart({
    sourceChannel: "whatsapp_group",
    groupChannel: "Grup Sintetis",
    accountId: "whatsapp-1",
    groupId: "120363@g.us",
    preview: true,
  });
  assert.deepEqual(
    scrape.candidates.map((c) => [c.name, c.nameSource]),
    [
      ["Kontak Tersimpan Sintetis", "saved"],
      ["Hanya Profil", "profile"],
      ["Anonymous", "generic"],
    ],
  );
  // Old generic candidate, generic lead, and user-edited lead.
  runtime.data.jobs.push({
    id: "job-lama",
    sourceChannel: "whatsapp_group",
    accountId: "whatsapp-1",
    state: "preview",
    candidates: [
      {
        id: "cand-lama",
        name: "Anggota grup +628•••1111",
        phone: "+6281200001111",
        saved: false,
        provenance: { source: "whatsapp_group", accountId: "whatsapp-1" },
      },
    ],
  });
  runtime.data.leads.push(
    {
      id: "lead-generic",
      name: "Anggota grup +628•••2222",
      phone: "+6281200002222",
      email: "",
      source: "scrape_whatsapp_group",
      provenance: { source: "whatsapp_group", accountId: "whatsapp-1" },
      deletedAt: null,
      stage: "cold",
    },
    {
      id: "lead-user",
      name: "Nama Edit User",
      nameSource: "user",
      phone: "+6281200001111",
      email: "",
      source: "scrape_whatsapp_group",
      provenance: { source: "whatsapp_group", accountId: "whatsapp-1" },
      deletedAt: null,
      stage: "cold",
    },
  );
  savedName = "Kontak Tersimpan Baru";
  const sync = await runtime.syncConnectedAccount("whatsapp", "whatsapp-1", OWNER);
  assert.ok(sync.nameUpdates.candidates >= 1);
  assert.equal(runtime.data.jobs.at(-1).candidates[0].name, "Kontak Tersimpan Baru");
  assert.equal(runtime.data.leads.find((l) => l.id === "lead-generic").name, "Hanya Profil");
  assert.equal(runtime.data.leads.find((l) => l.id === "lead-user").name, "Nama Edit User");
  const saved = await runtime.scrapeSaveLeads(scrape.id);
  assert.equal(saved.added, 1);
  assert.equal(saved.duplicates, 2);
  assert.equal(runtime.data.leads.find((l) => l.phone === "+6281200003333").name, "Anonymous");
});

test("phone address book import gives saved names WAHA never received", async () => {
  const vcf = [
    "BEGIN:VCARD",
    "VERSION:3.0",
    "FN:Kontak Ponsel Satu",
    "TEL;TYPE=CELL:+62 812-0000-3333",
    "END:VCARD",
    "BEGIN:VCARD",
    "VERSION:3.0",
    "N:Dua;Ponsel;;;",
    "TEL:081200004444",
    "END:VCARD",
  ].join("\n");
  const parsed = parsePhoneContacts(vcf, "kontak.vcf");
  assert.deepEqual(
    parsed.map((c) => [c.savedName, c.phone, c.source]),
    [
      ["Kontak Ponsel Satu", "6281200003333", "phone_import"],
      ["Ponsel Dua", "6281200004444", "phone_import"],
    ],
  );
  const csv = parsePhoneContacts("nama,telepon\nKontak CSV,081200005555\n", "kontak.csv");
  assert.equal(csv[0].savedName, "Kontak CSV");
  assert.equal(resolveContactName({ verifiedName: "Toko Terverifikasi" }).nameSource, "profile");
  assert.ok(appHtml().includes("Impor kontak ponsel"));

  const dir = await mkdtemp(join(tmpdir(), "crm-phone-import-"));
  const runtime = await CrmRuntime.load(dir, { waha: fakeWaha(), secrets: {} });
  await runtime.syncConnectedAccount("whatsapp", "whatsapp-1", OWNER);
  runtime.data.jobs.push({
    id: "job-ponsel",
    sourceChannel: "whatsapp_group",
    accountId: "whatsapp-1",
    state: "preview",
    candidates: [
      {
        id: "cand-ponsel",
        name: "Anggota grup +628•••3333",
        phone: "+6281200003333",
        saved: false,
        provenance: { source: "whatsapp_group", accountId: "whatsapp-1" },
      },
    ],
  });
  const imported = await runtime.importPhoneContacts(
    "whatsapp",
    "whatsapp-1",
    { filename: "kontak.vcf", content: vcf },
    OWNER,
  );
  assert.equal(imported.imported, 2);
  assert.equal(imported.nameUpdates.candidates, 1);
  assert.equal(runtime.data.jobs.at(-1).candidates[0].name, "Kontak Ponsel Satu");
  assert.equal(runtime.data.jobs.at(-1).candidates[0].nameSource, "saved");
  // Imported saved names survive the next WAHA sync.
  await runtime.syncConnectedAccount("whatsapp", "whatsapp-1", OWNER);
  const contacts = runtime.data.accountDirectory["whatsapp-1"].contacts;
  assert.ok(contacts.some((c) => c.source === "phone_import" && c.savedName === "Kontak Ponsel Satu"));
  await assert.rejects(
    () => runtime.importPhoneContacts("whatsapp", "whatsapp-1", { filename: "x.vcf", content: "kosong" }, OWNER),
    /phone_contacts_empty/,
  );
});

function fakeRepairWaha({ savedNew = true, sameIdentity = true } = {}) {
  const sessions = new Map([["crm-studio", { connected: true }]]);
  const calls = [];
  return {
    bundled: true,
    calls,
    sessions,
    async status(session = "crm-studio") {
      const row = sessions.get(session);
      return row?.connected
        ? {
            state: "connected",
            connected: true,
            label: "WhatsApp terhubung",
            accountName: "Sintetis",
            accountMasked: "+628•••0001",
            storeEnabled: true,
            fullSync: true,
          }
        : {
            state: row?.stopped ? "stopped" : row ? "waiting_qr" : "stopped",
            connected: false,
            label: "Menunggu scan QR",
            storeEnabled: true,
            fullSync: true,
          };
    },
    async ensureSessionStarted(session) {
      calls.push(`ensure:${session}`);
      const row = sessions.get(session);
      if (row && !row.pairingLost) {
        row.connected = true;
        row.stopped = false;
      }
      if (row?.pairingLost) row.stopped = false;
      return this.status(session);
    },
    async link(session) {
      calls.push(`link:${session}`);
      if (!sessions.has(session)) sessions.set(session, { connected: false });
      return { ok: true, state: "waiting_qr", connected: false, qr: "data:image/png;base64,QR" };
    },
    async qr(session) {
      return { ok: true, state: "waiting_qr", connected: false, qr: "data:image/png;base64,QR2" };
    },
    async identity(session) {
      return session === "crm-studio" || sameIdentity ? "6281200000001" : "6281200009999";
    },
    async backupSession(session) {
      calls.push(`backup:${session}`);
      return { ok: true, files: 3, bytes: 300, copiedFiles: 3, copiedBytes: 300 };
    },
    async listSessions() {
      return [...sessions.keys()].map((name) => ({
        name,
        status: sessions.get(name).connected ? "WORKING" : "SCAN_QR_CODE",
      }));
    },
    async stopSession(session) {
      calls.push(`stop:${session}`);
      const row = sessions.get(session);
      if (row) {
        row.connected = false;
        row.stopped = true;
      }
      return { ok: true };
    },
    async unlink(session) {
      calls.push(`unlink:${session}`);
      const row = sessions.get(session);
      if (row) {
        row.connected = false;
        row.stopped = true;
      }
      return { ok: true, state: "stopped", connected: false, label: "WhatsApp belum ditautkan" };
    },
    async deleteSession(session) {
      calls.push(`delete:${session}`);
      sessions.delete(session);
      return { ok: true };
    },
    async directory(session = "crm-studio") {
      const isNew = session !== "crm-studio";
      return {
        contacts: [
          {
            id: "6281200001111@c.us",
            savedName: isNew && savedNew ? "Nama Tersimpan" : "",
            profileName: "Profil Satu",
            name: isNew && savedNew ? "Nama Tersimpan" : "Profil Satu",
            phone: "6281200001111",
            email: "",
            handle: "",
            source: "whatsapp_contact",
          },
        ],
        groups: [
          { id: "120363@g.us", name: "Grup Sintetis", memberCount: 2, description: "", source: "whatsapp_group" },
        ],
        channels: [],
        errors: {},
        nameCounts: { contacts: 1, saved: isNew && savedNew ? 1 : 0, push: 1, verified: 0 },
      };
    },
    async groupParticipants() {
      return { selfAdmin: true, participants: [{ id: "6281200001111@c.us", phone: "6281200001111", admin: false }] };
    },
  };
}

test("repair pairing: QR wait, compare, switch, resolver, rollback, old never deleted", async () => {
  const dir = await mkdtemp(join(tmpdir(), "crm-repair-"));
  const waha = fakeRepairWaha();
  const runtime = await CrmRuntime.load(dir, { waha, secrets: {} });
  await approveProject(runtime);
  await runtime.syncConnectedAccount("whatsapp", "whatsapp-1", OWNER);
  const scrape = await runtime.scrapeStart({
    sourceChannel: "whatsapp_group",
    groupChannel: "Grup Sintetis",
    description: "",
    accountId: "whatsapp-1",
    groupId: "120363@g.us",
    preview: true,
  });
  assert.equal(scrape.candidates[0].name, "Profil Satu");
  const started = await runtime.startWhatsappRepair("whatsapp-1", OWNER);
  assert.equal(started.ok, true);
  assert.equal(started.repair.state, "waiting_qr");
  assert.ok(started.qr.includes("base64"));
  assert.equal((await waha.status("crm-studio")).connected, true, "old stays WORKING");
  const waiting = await runtime.whatsappRepairStatus("whatsapp-1", OWNER);
  assert.equal(waiting.waiting, true);
  assert.ok(waiting.qr.includes("QR2"), "expired QR refreshes");
  waha.sessions.get(started.repair.newSession).connected = true;
  const compared = await runtime.whatsappRepairStatus("whatsapp-1", OWNER);
  assert.equal(compared.repair.state, "switched", "link auto-checks names and switches without a button");
  assert.equal(compared.repair.metricsOld.saved, 0);
  assert.equal(compared.repair.metricsNew.saved, 1);
  assert.equal(compared.repair.metricsNew.candidateAnonymousAfter, 0);
  assert.match(compared.repair.verdict, /bernama/);
  assert.equal(runtime.channelAccount("whatsapp", "whatsapp-1").session, started.repair.newSession);
  assert.equal(
    runtime.data.jobs.at(-1).candidates[0].name,
    "Nama Tersimpan",
    "resolver upgrades profile to saved name",
  );
  const rolled = await runtime.cancelWhatsappRepair("whatsapp-1", OWNER);
  assert.equal(rolled.rolledBack, true);
  assert.equal(runtime.channelAccount("whatsapp", "whatsapp-1").session, "crm-studio");
  const deleted = await runtime.cancelWhatsappRepair("whatsapp-1", OWNER);
  assert.equal(deleted.repair.state, "cancelled");
  assert.ok(!waha.calls.includes("delete:crm-studio"), "old session never deleted");
  assert.ok(waha.calls.some((c) => c.startsWith("delete:crm-studio-repair-")));
  const html = appHtml();
  assert.ok(!html.includes("Pairing ulang"), "no pairing ulang button anywhere");
  assert.ok(!html.includes("data-acct-repair") && !html.includes("data-repair-wa") && !html.includes("data-link-wa"));
  assert.ok(!html.includes("repairBoxDb"), "pairing panel only in Setting, not Database");
  assert.ok(html.includes("pickerSelectedEarly"), "tab count matches gated candidate list");
  assert.ok(!html.includes("Beralih ke sesi baru"), "switch is automatic");
  assert.ok(html.includes("Batalkan tautan") && html.includes("Muat QR lagi"));
  assert.ok(html.includes("Tautkan WhatsApp") && html.includes("data-repair-toggle"));
});

test("repair pairing: cancel while waiting and identity mismatch never switch", async () => {
  const dir = await mkdtemp(join(tmpdir(), "crm-repair-cancel-"));
  const waha = fakeRepairWaha({ sameIdentity: false });
  const runtime = await CrmRuntime.load(dir, { waha, secrets: {} });
  await runtime.syncConnectedAccount("whatsapp", "whatsapp-1", OWNER);
  const started = await runtime.startWhatsappRepair("whatsapp-1", OWNER);
  waha.sessions.get(started.repair.newSession).connected = true;
  const compared = await runtime.whatsappRepairStatus("whatsapp-1", OWNER);
  assert.equal(compared.repair.state, "identity_mismatch");
  await assert.rejects(() => runtime.switchWhatsappRepair("whatsapp-1", OWNER), /whatsapp_repair_not_ready/);
  const cancelled = await runtime.cancelWhatsappRepair("whatsapp-1", OWNER);
  assert.equal(cancelled.repair.state, "cancelled");
  assert.equal(runtime.channelAccount("whatsapp", "whatsapp-1").session, "crm-studio");
  assert.equal((await waha.status("crm-studio")).connected, true);
});

test("repair waiting: stopped old session auto-starts and Setting card shows both states", async () => {
  const dir = await mkdtemp(join(tmpdir(), "crm-repair-card-"));
  const waha = fakeRepairWaha();
  const runtime = await CrmRuntime.load(dir, { waha, secrets: {} });
  await runtime.syncConnectedAccount("whatsapp", "whatsapp-1", OWNER);
  const started = await runtime.startWhatsappRepair("whatsapp-1", OWNER);
  assert.equal(started.repair.state, "waiting_qr");
  // Gateway restart leaves the linked old session STOPPED.
  waha.sessions.get("crm-studio").connected = false;
  waha.sessions.get("crm-studio").stopped = true;
  const view = await runtime.channelAccountsView(OWNER);
  const account = view.channels.whatsapp.accounts[0];
  assert.equal(account.connected, true, "old session resumed, not belum ditautkan");
  assert.match(account.label, /Sesi lama terhubung/);
  assert.match(account.label, /menunggu scan QR/);
  assert.equal(account.repair.state, "waiting_qr");
  assert.ok(waha.calls.includes("ensure:crm-studio"));
  const html = appHtml();
  assert.ok(!html.includes("Pairing ulang"));
  assert.ok(html.includes("Tautkan WhatsApp"));
});

test("repair start still shows QR when old session already disconnected", async () => {
  const dir = await mkdtemp(join(tmpdir(), "crm-repair-oldlost-"));
  const waha = fakeRepairWaha();
  const runtime = await CrmRuntime.load(dir, { waha, secrets: {} });
  await runtime.syncConnectedAccount("whatsapp", "whatsapp-1", OWNER);
  waha.sessions.get("crm-studio").connected = false;
  waha.sessions.get("crm-studio").stopped = true;
  const started = await runtime.startWhatsappRepair("whatsapp-1", OWNER);
  assert.equal(started.ok, true);
  assert.equal(started.repair.state, "waiting_qr");
  assert.ok(started.qr.includes("base64"));
  assert.match(started.repair.verdict, /sudah tidak terhubung/);
});

test("link cycle: start QR, cancel deletes repair only, start again, unlink synthetic old", async () => {
  const dir = await mkdtemp(join(tmpdir(), "crm-link-cycle-"));
  const waha = fakeRepairWaha();
  const runtime = await CrmRuntime.load(dir, { waha, secrets: {} });
  await runtime.syncConnectedAccount("whatsapp", "whatsapp-1", OWNER);
  const first = await runtime.startWhatsappRepair("whatsapp-1", OWNER);
  assert.equal(first.repair.state, "waiting_qr");
  const cancelled = await runtime.cancelWhatsappRepair("whatsapp-1", OWNER);
  assert.equal(cancelled.ok, true);
  assert.equal(cancelled.repair.state, "cancelled");
  assert.equal(cancelled.oldConnected, true);
  assert.ok(!waha.sessions.has(first.repair.newSession), "repair session deleted");
  assert.equal((await waha.status("crm-studio")).connected, true, "old session intact");
  const second = await runtime.startWhatsappRepair("whatsapp-1", OWNER);
  assert.equal(second.repair.state, "waiting_qr");
  assert.ok(second.qr.includes("base64"), "QR shows again after cancel");
  await runtime.cancelWhatsappRepair("whatsapp-1", OWNER);
  const unlinked = await runtime.unlinkWhatsapp("whatsapp-1", OWNER);
  assert.equal(unlinked.ok, true);
  assert.equal(unlinked.account.connected, false);
  assert.ok(waha.calls.includes("unlink:crm-studio"));
  assert.ok(!waha.calls.includes("delete:crm-studio"), "unlink never deletes old session");
  const html = appHtml();
  assert.ok(html.includes("data-repair-toggle") && !html.includes("Tutup panel pairing"));
  assert.ok(html.includes("repairWaiting"));
});

test("cancel with old disconnected closes QR and restart state stays closed", async () => {
  const dir = await mkdtemp(join(tmpdir(), "crm-cancel-close-"));
  const waha = fakeRepairWaha();
  const runtime = await CrmRuntime.load(dir, { waha, secrets: {} });
  await runtime.syncConnectedAccount("whatsapp", "whatsapp-1", OWNER);
  waha.sessions.get("crm-studio").connected = false;
  waha.sessions.get("crm-studio").stopped = true;
  waha.sessions.get("crm-studio").pairingLost = true;
  const started = await runtime.startWhatsappRepair("whatsapp-1", OWNER);
  assert.equal(started.repair.state, "waiting_qr");
  const cancelled = await runtime.cancelWhatsappRepair("whatsapp-1", OWNER);
  assert.equal(cancelled.repair.state, "cancelled");
  assert.equal(cancelled.oldConnected, false);
  assert.ok(waha.calls.includes("stop:crm-studio"));
  const view = await runtime.channelAccountsView(OWNER);
  const account = view.channels.whatsapp.accounts[0];
  assert.equal(account.state, "stopped");
  assert.match(account.label, /belum ditautkan/);
  const view2 = await runtime.channelAccountsView(OWNER);
  assert.equal(view2.channels.whatsapp.accounts[0].state, "stopped", "QR does not reopen on refresh");
});

test("monotonic directory merge: empty sync never erases proved names", () => {
  const prev = [
    {
      id: "111@lid",
      lid: "111@lid",
      savedName: "Nama Tersimpan",
      profileName: "",
      phone: "6281200001111",
      source: "whatsapp_contact",
    },
    {
      id: "6281200002222@c.us",
      savedName: "",
      profileName: "Nama Profil",
      phone: "6281200002222",
      source: "whatsapp_contact",
    },
  ];
  const participantsOnly = [
    { id: "111@lid", savedName: "", profileName: "", phone: "6281200001111", source: "whatsapp_group_participant" },
    {
      id: "6281200002222@c.us",
      savedName: "",
      profileName: "",
      phone: "6281200002222",
      source: "whatsapp_group_participant",
    },
    {
      id: "6281200003333@c.us",
      savedName: "",
      profileName: "",
      phone: "6281200003333",
      source: "whatsapp_group_participant",
    },
  ];
  const merged = mergeDirectoryContacts(prev, participantsOnly, "whatsapp");
  assert.equal(merged.length, 3);
  assert.equal(merged.find((c) => c.phone === "6281200001111").savedName, "Nama Tersimpan");
  assert.equal(merged.find((c) => c.phone === "6281200002222").profileName, "Nama Profil");
  assert.equal(resolveContactName(merged.find((c) => c.phone === "6281200003333")).name, "Anonymous");
  // A later richer sync upgrades Anonymous in place, no duplicate.
  const upgraded = mergeDirectoryContacts(
    merged,
    [{ id: "999@lid", lid: "999@lid", savedName: "Nama Baru", phone: "6281200003333", source: "whatsapp_contact" }],
    "whatsapp",
  );
  assert.equal(upgraded.length, 3);
  assert.equal(upgraded.find((c) => c.phone === "6281200003333").savedName, "Nama Baru");
});
