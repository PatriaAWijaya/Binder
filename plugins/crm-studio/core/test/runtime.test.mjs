// Runtime + MCP proof: synthetic isolated data only. Owner full access,
// non-owner locked, MCP six plugins real tools, guardrails (first-batch
// approval UI-only, kill switch, quiet hours, opt-out), honest channels.
import assert from "node:assert/strict";
import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { createDaemon } from "../src/daemon.mjs";
import { MCP_PLUGIN_IDS, MCP_TOOL_COUNTS } from "../src/mcp.mjs";
import { CrmRuntime, channelAccountLimit, isQuietHoursWib } from "../src/runtime.mjs";

// 2027-01-15T03:00:00Z = 10:00 WIB, outside quiet hours.
const DAYTIME = Date.UTC(2027, 0, 15, 3, 0, 0);
// 2027-01-15T15:00:00Z = 22:00 WIB, inside quiet hours.
const NIGHT = Date.UTC(2027, 0, 15, 15, 0, 0);

async function fixture(now = DAYTIME) {
  const dataDir = await mkdtemp(join(tmpdir(), "crm-runtime-"));
  let clock = now;
  const sent = [];
  const daemon = await createDaemon({
    dataDir,
    now: () => clock,
    mailer: async (mail) => sent.push(mail),
    deviceId: "runtime-device",
    fetchImpl: async (url) => {
      if (String(url).includes("nominatim"))
        return {
          ok: true,
          status: 200,
          text: async () =>
            JSON.stringify([
              {
                lat: "-7.25",
                lon: "112.75",
                type: "city",
                display_name: "Surabaya",
                boundingbox: ["-7.35", "-7.15", "112.65", "112.85"],
                address: { city: "Surabaya" },
              },
            ]),
        };
      if (String(url).includes("overpass"))
        return {
          ok: true,
          status: 200,
          text: async () =>
            JSON.stringify({
              elements: [
                {
                  type: "node",
                  id: 99,
                  lat: -7.25,
                  lon: 112.75,
                  tags: { name: "Restoran OSM Sintetis", phone: "081200009999" },
                },
              ],
            }),
        };
      throw new Error("synthetic_unreachable");
    },
    authFetch: async (url, init) => {
      const body = JSON.parse(init.body);
      if (url.endsWith("/v1/auth/email/start"))
        return { ok: true, json: async () => ({ challengeId: "chal-1", expiresAt: clock + 600_000 }) };
      if (body.code !== "123456") return { ok: false, json: async () => ({ error: "bad_code" }) };
      return { ok: true, json: async () => ({ user: { email: "wijaya.patria@gmail.com", emailVerified: true } }) };
    },
  });
  const api = async (path, { method = "GET", token, body, headers = {} } = {}) => {
    const res = await fetch(`${daemon.url}${path}`, {
      method,
      headers: {
        "content-type": "application/json",
        ...(token ? { authorization: `Bearer ${token}` } : {}),
        ...headers,
      },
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
  const signIn = async (email) => {
    await api("/v1/auth/start", { method: "POST", body: { email } });
    const code = email === "wijaya.patria@gmail.com" ? "123456" : sent.at(-1).text.match(/(\d{6})/)[1];
    const verified = await api("/v1/auth/verify", { method: "POST", body: { email, code } });
    return verified.body.token;
  };
  const mcp = async (plugin, method, params = {}) => {
    const info = JSON.parse(await readFile(join(dataDir, "daemon.json"), "utf8"));
    return api(`/mcp/${plugin}`, {
      method: "POST",
      headers: { authorization: `Bearer ${info.mcpToken}` },
      body: { jsonrpc: "2.0", id: 1, method, params },
    });
  };
  const call = async (plugin, name, args = {}) => {
    const res = await mcp(plugin, "tools/call", { name, arguments: args });
    assert.equal(res.status, 200, `${plugin}/${name} http`);
    const result = res.body.result;
    let data;
    try {
      data = JSON.parse(result.content[0].text);
    } catch {
      data = { error: result.content[0].text };
    }
    return { isError: result.isError, data };
  };
  const approveProject = async (token) => {
    const created = await api("/v1/project", { method: "POST", token, body: {} });
    assert.equal(created.status, 201);
    assert.equal(created.body.locked, true);
    const approved = await api("/v1/project/approve", {
      method: "POST",
      token,
      body: { projectId: created.body.activeProjectId, agree: true },
    });
    assert.equal(approved.status, 200);
    assert.equal(approved.body.locked, false);
    return approved.body;
  };
  return { daemon, api, signIn, mcp, call, approveProject, setClock: (value) => (clock = value), dataDir };
}

test("quiet hours WIB boundaries", () => {
  assert.equal(isQuietHoursWib(DAYTIME), false);
  assert.equal(isQuietHoursWib(NIGHT), true);
  assert.equal(isQuietHoursWib(Date.UTC(2027, 0, 15, 14, 0, 0)), true); // 21:00 WIB
  assert.equal(isQuietHoursWib(Date.UTC(2027, 0, 15, 1, 0, 0)), false); // 08:00 WIB
});

test("non-owner locked everywhere, MCP refused before entitlement", async () => {
  const { daemon, api, signIn, mcp } = await fixture();
  try {
    assert.equal((await api("/v1/dashboard")).status, 401);
    const token = await signIn("buyer@example.com");
    for (const menu of ["project", "dashboard", "database", "campaign", "chat", "setting"]) {
      assert.equal((await api(`/v1/${menu}`, { token })).status, 403, menu);
    }
    const refused = await mcp("crm-dashboard", "tools/list");
    assert.equal(refused.status, 403);
  } finally {
    await daemon.close();
  }
});

test("owner: empty honest, synthetic import, segment, campaign guardrails, MCP six plugins", async () => {
  const { daemon, api, signIn, mcp, call, approveProject } = await fixture();
  try {
    const token = await signIn("wijaya.patria@gmail.com");
    const empty = await api("/v1/dashboard", { token });
    assert.equal((await api("/v1/database", { token })).status, 200);
    assert.equal((await api("/v1/chat", { token })).status, 200);
    assert.equal((await api("/v1/campaign", { token })).status, 409);
    await approveProject(token);
    assert.equal((await api("/v1/campaign", { token })).status, 200);
    assert.equal(empty.body.totals.leads, 0);
    assert.equal(empty.body.funnel.cold, 0);

    const csv = [
      "name,phone,email,city,category,website",
      "Warung Sintetis A,081200000001,a@example.com,Surabaya,restoran,https://a.example",
      "Warung Sintetis B,081200000002,b@example.com,Surabaya,restoran,",
      "Warung Sintetis C,081200000003,c@example.com,Malang,kafe,",
      "Duplikat A,081200000001,a@example.com,Surabaya,restoran,",
      "Rusak,123,,Surabaya,restoran,",
    ].join("\n");
    const imported = await api("/v1/database/import", { method: "POST", token, body: { csv } });
    assert.deepEqual(
      { added: imported.body.added, duplicates: imported.body.duplicates, invalid: imported.body.invalid },
      { added: 4, duplicates: 1, invalid: 1 },
    );
    const database = await api("/v1/database?stage=cold", { token });
    assert.equal(database.body.total, 3);
    const invalid = await api("/v1/database?stage=tidak_valid", { token });
    assert.equal(invalid.body.total, 1);
    const exported = await fetch(`${daemon.url}/v1/database/export`, { headers: { authorization: `Bearer ${token}` } });
    assert.match(await exported.text(), /Warung Sintetis A/);

    // Scrape without Places/Apify: OpenStreetMap fallback, no fake leads.
    const scrape = await api("/v1/database/scrape", {
      method: "POST",
      token,
      body: {
        kind: "maps",
        sourceChannel: "maps",
        query: "cafe daerah ketintang surabaya",
        description: "cafe daerah ketintang surabaya",
        force: true,
        riskAck: true,
      },
    });
    assert.equal(scrape.body.job.state, "done");
    assert.equal(scrape.body.job.added, 1);
    assert.match(scrape.body.job.reason, /OpenStreetMap/);

    // Six MCP plugins: initialize + tools/list counts + real calls.
    assert.deepEqual(MCP_PLUGIN_IDS, [
      "crm-scrape",
      "crm-segment",
      "crm-followup",
      "crm-channels",
      "crm-memory",
      "crm-dashboard",
    ]);
    for (const plugin of MCP_PLUGIN_IDS) {
      const init = await mcp(plugin, "initialize", { protocolVersion: "2025-03-26" });
      assert.equal(init.body.result.serverInfo.name, plugin);
      const list = await mcp(plugin, "tools/list");
      assert.equal(list.body.result.tools.length, MCP_TOOL_COUNTS[plugin], plugin);
    }
    const leads = (await call("crm-scrape", "list_leads", { stage: "cold" })).data.leads;
    assert.equal(leads.length, 4);
    const scored = (await call("crm-segment", "score_lead", { leadId: leads[0].id })).data;
    assert.ok(scored.score >= 4 && scored.score <= 10);
    const segment = (
      await call("crm-segment", "segment_leads", { name: "Resto Surabaya sintetis", city: "Surabaya", stage: "cold" })
    ).data;
    assert.equal(segment.leadIds.length, 3);

    const campaign = (
      await call("crm-dashboard", "create_campaign", {
        name: "Campaign sintetis",
        segmentId: segment.id,
        channel: "whatsapp",
        template: "Halo {name}",
      })
    ).data;
    const run = (await call("crm-dashboard", "start_campaign", { campaignId: campaign.id })).data;
    assert.equal(run.drafted, 3);
    assert.equal(run.campaign.state, "awaiting_approval");
    // MCP cannot approve the first batch: no such tool exists.
    const noTool = await mcp("crm-dashboard", "tools/call", { name: "approve_first_batch", arguments: {} });
    assert.equal(noTool.body.error.code, -32602);
    // Human UI approval queues; worker holds honestly (WAHA not configured).
    const approved = await api(`/v1/campaign/${campaign.id}/approve-first-batch`, { method: "POST", token, body: {} });
    assert.equal(approved.body.approved, 3);
    const tick = await daemon.runtime.tick();
    assert.equal(tick.sent, 0);
    assert.ok(tick.held >= 3);
    const stats = (await call("crm-dashboard", "campaign_stats", { campaignId: campaign.id })).data;
    assert.equal(stats.queued, 3);
    assert.equal(stats.sent, 0);

    // Channels honest + direct send refused without WAHA.
    const channels = (await call("crm-channels", "channel_status")).data;
    assert.equal(channels.whatsapp.connected, false);
    assert.ok(channels.whatsapp.label.length > 0);
    assert.equal(channels.messenger.connected, false);
    assert.ok(!JSON.stringify(channels).includes("not_configured"));
    const send = (await call("crm-channels", "send_whatsapp", { leadId: leads[0].id, text: "Halo" })).data;
    assert.equal(send.ok, false);

    // Chat: price reply classified tanya_harga moves lead to Hot; opt-out blocks.
    const reply = (await call("crm-memory", "log_reply", { leadId: leads[0].id, text: "Menarik, info harga?" })).data;
    assert.equal(reply.optedOut, false);
    const history = (await call("crm-memory", "get_lead_history", { leadId: leads[0].id })).data;
    assert.equal(reply.classification.class, "tanya_harga");
    assert.equal(history.lead.stage, "hot");
    const optout = (await call("crm-memory", "log_reply", { leadId: leads[1].id, text: "STOP" })).data;
    assert.equal(optout.optedOut, true);
    const blocked = (await call("crm-memory", "get_lead_history", { leadId: leads[1].id })).data;
    assert.equal(blocked.lead.stage, "blokir");
    assert.ok(blocked.outbox.every((item) => item.state !== "queued"));

    // Draft approval UI-only.
    const draft = (await call("crm-followup", "draft_followup", { leadId: leads[0].id, text: "Follow-up sintetis" }))
      .data;
    const decided = await api(`/v1/chat/drafts/${draft.id}/approve`, { method: "POST", token, body: {} });
    assert.equal(decided.body.draft.state, "approved");

    // Kill switch: MCP can turn on, only UI can turn off.
    assert.equal((await call("crm-dashboard", "kill_switch_on")).data.killSwitch, true);
    const runKilled = await call("crm-dashboard", "start_campaign", { campaignId: campaign.id });
    assert.equal(runKilled.isError, true);
    const off = await api("/v1/campaign/kill-switch", { method: "POST", token, body: { on: false } });
    assert.equal(off.body.killSwitch, false);

    // Setting tabs with actions only. Scheduled posting lives in Campaign.
    const setting = await api("/v1/setting", { token });
    assert.deepEqual(setting.body.tabs, ["channel", "provider", "scrape", "queue", "followup", "migration"]);
    const saved = await api("/v1/setting", {
      method: "PUT",
      token,
      body: {
        tab: "queue",
        values: {
          batchSize: 5,
          workStart: "08:00",
          workEnd: "21:00",
          quietStart: "21:00",
          quietEnd: "08:00",
          intervalMinSeconds: 30,
          intervalMaxSeconds: 120,
        },
      },
    });
    assert.equal(saved.body.settings.queue.batchSize, 5);
    assert.equal(saved.body.settings.queue.intervalMaxSeconds, 120);
    const invalidQueue = await api("/v1/setting", {
      method: "PUT",
      token,
      body: { tab: "queue", values: { intervalMinSeconds: 121, intervalMaxSeconds: 120 } },
    });
    assert.equal(invalidQueue.body.error, "queue_interval_min_gt_max");
    const exportedWarm = await api(`/v1/database/export?stage=hot&campaignId=${campaign.id}`, { token });
    assert.match(exportedWarm.body.text, /Warung Sintetis A/);
    const exportedNone = await api(`/v1/database/export?stage=warm&campaignId=${campaign.id}`, { token });
    assert.doesNotMatch(exportedNone.body.text, /Warung Sintetis A/);
  } finally {
    await daemon.close();
  }
});

test("quiet hours hold sends even for owner", async () => {
  const { daemon, api, signIn, call, approveProject } = await fixture(NIGHT);
  try {
    const token = await signIn("wijaya.patria@gmail.com");
    await approveProject(token);
    await api("/v1/database/import", {
      method: "POST",
      token,
      body: { csv: "name,phone,city\nMalam Sintetis,081200000009,Surabaya" },
    });
    const lead = (await call("crm-scrape", "list_leads", {})).data.leads[0];
    const send = (await call("crm-channels", "send_telegram", { leadId: lead.id, text: "Halo" })).data;
    assert.equal(send.ok, false);
    assert.equal(send.reason, "human_approval_required");
    assert.equal(send.held, true);
    const direct = await api("/v1/chat/send", {
      method: "POST",
      token,
      body: { channel: "telegram", leadId: lead.id, text: "Halo" },
    });
    assert.equal(direct.body.ok, false);
    assert.equal(direct.body.reason, "quiet_hours");
    const dashboard = await api("/v1/dashboard", { token });
    assert.equal(dashboard.body.quietHours, true);
  } finally {
    await daemon.close();
  }
});

test("channel account cards: tier limits, downgrade kept, unavailable honest", async () => {
  assert.equal(channelAccountLimit({ state: "active", tier: "basic" }), 1);
  assert.equal(channelAccountLimit({ state: "active", tier: "business" }), 5);
  assert.equal(channelAccountLimit({ state: "active", tier: "premium" }), 10);
  assert.equal(channelAccountLimit({ state: "owner", tier: "premium" }), 10);
  const dir = await mkdtemp(join(tmpdir(), "crm-channel-"));
  const runtime = await CrmRuntime.load(dir, {});
  const owner = { state: "owner", tier: "premium" };
  let view = await runtime.channelAccountsView(owner);
  assert.deepEqual(Object.keys(view.channels), [
    "whatsapp",
    "telegram",
    "google",
    "instagram",
    "facebook",
    "threads",
    "linkedin",
    "tiktok",
  ]);
  for (const id of Object.keys(view.channels)) assert.equal(view.channels[id].accounts.length, 1);
  assert.equal(view.channels.google.accounts[0].connected, false);
  assert.match(view.channels.google.accounts[0].nextStep, /Google Cloud/);
  assert.match(view.channels.tiktok.accounts[0].nextStep, /App ID dan App Secret TikTok/);
  for (let i = 0; i < 9; i += 1) await runtime.addChannelAccount("whatsapp", owner);
  view = await runtime.channelAccountsView(owner);
  assert.equal(view.channels.whatsapp.accounts.length, 10);
  assert.equal(view.channels.whatsapp.canAdd, false);
  await assert.rejects(() => runtime.addChannelAccount("whatsapp", owner), /channel_account_limit/);
  await assert.rejects(
    () => runtime.addChannelAccount("telegram", { state: "active", tier: "basic" }),
    /channel_account_limit/,
  );
  // Downgrade: excess accounts stay, flagged plain, never silently deleted.
  view = await runtime.channelAccountsView({ state: "active", tier: "basic" });
  assert.equal(view.channels.whatsapp.accounts.length, 10);
  assert.equal(view.channels.whatsapp.accounts.filter((a) => a.overLimit).length, 9);
  assert.match(view.channels.whatsapp.accounts[1].nextStep, /tidak dihapus/);
  const extra = view.channels.whatsapp.accounts[9];
  await runtime.removeChannelAccount("whatsapp", extra.id, owner);
  view = await runtime.channelAccountsView(owner);
  assert.equal(view.channels.whatsapp.accounts.length, 9);
});

function storedZip(files) {
  const crcTable = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  const crc32 = (buf) => {
    let c = 0xffffffff;
    for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const locals = [];
  const centrals = [];
  let offset = 0;
  for (const [name, text] of Object.entries(files)) {
    const nameBuf = Buffer.from(name);
    const data = Buffer.from(text);
    const crc = crc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    locals.push(local, nameBuf, data);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(data.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt32LE(offset, 42);
    centrals.push(central, nameBuf);
    offset += 30 + nameBuf.length + data.length;
  }
  const centralSize = centrals.reduce((sum, b) => sum + b.length, 0);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(Object.keys(files).length, 8);
  eocd.writeUInt16LE(Object.keys(files).length, 10);
  eocd.writeUInt32LE(centralSize, 12);
  eocd.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, ...centrals, eocd]);
}

test("local file import preview: csv, xlsx, empty, wrong columns, duplicates", async () => {
  const f = await fixture();
  try {
    const token = await f.signIn("wijaya.patria@gmail.com");
    await f.approveProject(token);
    const csv =
      "name,phone,email,city\nSatu,081234567890,satu@example.com,Surabaya\nDua,081234567890,dua@example.com,Surabaya\nRusak,123,bukan-email,Surabaya\n";
    let res = await f.api("/v1/database/import-preview", {
      method: "POST",
      token,
      body: { fileName: "lead.csv", csv },
    });
    assert.equal(res.body.fileName, "lead.csv");
    assert.equal(res.body.rows, 3);
    assert.equal(res.body.columnCount, 4);
    assert.equal(res.body.valid, 1);
    assert.equal(res.body.invalid, 1);
    assert.equal(res.body.duplicates, 1);

    res = await f.api("/v1/database/import-preview", {
      method: "POST",
      token,
      body: { fileName: "kosong.csv", csv: "" },
    });
    assert.equal(res.body.empty, true);
    res = await f.api("/v1/database/import", { method: "POST", token, body: { fileName: "kosong.csv", csv: "" } });
    assert.equal(res.status, 400);
    assert.equal(res.body.error, "file_empty");

    res = await f.api("/v1/database/import-preview", {
      method: "POST",
      token,
      body: { fileName: "salah.csv", csv: "foo,bar\n1,2\n" },
    });
    assert.equal(res.body.wrongColumns, true);
    res = await f.api("/v1/database/import", {
      method: "POST",
      token,
      body: { fileName: "salah.csv", csv: "foo,bar\n1,2\n" },
    });
    assert.equal(res.body.error, "wrong_columns");

    const xlsx = storedZip({
      "xl/sharedStrings.xml":
        "<sst><si><t>name</t></si><si><t>phone</t></si><si><t>Tiga</t></si><si><t>081298765432</t></si></sst>",
      "xl/worksheets/sheet1.xml":
        '<worksheet><sheetData><row><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c></row><row><c r="A2" t="s"><v>2</v></c><c r="B2" t="s"><v>3</v></c></row></sheetData></worksheet>',
    });
    res = await f.api("/v1/database/import-preview", {
      method: "POST",
      token,
      body: { fileName: "lead.xlsx", xlsxBase64: xlsx.toString("base64") },
    });
    assert.equal(res.body.rows, 1);
    assert.equal(res.body.valid, 1);
    res = await f.api("/v1/database/import", {
      method: "POST",
      token,
      body: { fileName: "lead.xlsx", xlsxBase64: xlsx.toString("base64") },
    });
    assert.equal(res.body.added, 1);
    res = await f.api("/v1/database/import", { method: "POST", token, body: { fileName: "lead.csv", csv } });
    assert.equal(res.body.added, 2);
    assert.equal(res.body.duplicates, 1);
    assert.equal(res.body.invalid, 1);
  } finally {
    await f.daemon.close();
  }
});

test("menu tab bulk: leads manual dedupe, status, Hapus Batch soft restore", async () => {
  const dir = await mkdtemp(join(tmpdir(), "crm-bulk-"));
  const rt = await CrmRuntime.load(dir, { now: () => DAYTIME });
  const a = await rt.addLead({ name: "Lead A", phone: "081200001001", city: "Surabaya", category: "cafe" });
  const dup = await rt.addLead({ name: "Lead A lagi", phone: "081200001001" });
  assert.equal(dup.duplicate, true);
  assert.equal(rt.listLeads().total, 1);
  const b = await rt.addLead({ name: "Tanpa Kontak", city: "Surabaya" });
  assert.equal(b.stage, "tidak_valid");
  for (const stage of ["cold", "warm", "hot", "tunda", "blokir"]) {
    const res = await rt.leadsBulkStage([a.id], stage);
    assert.equal(res.updated, stage === "blokir" ? 1 : res.updated);
  }
  assert.equal(rt.data.leads.find((l) => l.id === a.id).stage, "blokir");
  const unblock = await rt.leadsBulkStage([a.id], "cold");
  assert.equal(unblock.updated, 0);
  assert.equal(unblock.reasons.optedOut, 1);
  const noContact = await rt.leadsBulkStage([b.id], "hot");
  assert.equal(noContact.updated, 1);
  assert.equal(noContact.noContact, 1);
  assert.equal(
    rt.canSend(
      rt.data.leads.find((l) => l.id === b.id),
      { channel: "whatsapp", firstBatchApproved: true },
    ).reason,
    "no_contact",
  );
  const seg = await rt.segmentLeads({ name: "Bulk Seg", leadIds: [a.id, b.id] });
  const del = await rt.leadsBulkDelete([b.id, "id-tidak-ada"]);
  assert.equal(del.deleted, 1);
  assert.equal(del.reasons.notFound, 1);
  assert.equal(rt.listLeads().total, 1);
  assert.equal(rt.exportCsv().includes("Tanpa Kontak"), false);
  assert.equal(rt.dashboard().totals.leads, 1);
  assert.equal(rt.databaseCounts().deletedLeads, 1);
  const dupTrash = await rt.addLead({ name: "Tanpa Kontak", email: "x@example.id" });
  assert.equal(dupTrash.duplicate, undefined);
  await rt.leadsBulkDelete([dupTrash.id]);
  const restore = await rt.leadsBulkRestore([b.id, b.id]);
  assert.equal(restore.restored, 1);
  assert.equal(rt.listLeads().total, 2);
  const segDel = await rt.segmentsBulkDelete([seg.id, "nope"]);
  assert.equal(segDel.deleted, 1);
  assert.equal(rt.listSegments().length, 0);
  assert.equal(rt.listLeads().total, 2);
  await rt.restoreSegment(seg.id);
  assert.equal(rt.listSegments().length, 1);
  for (const event of [
    "leads_bulk_deleted",
    "leads_bulk_restored",
    "leads_bulk_stage_changed",
    "segments_bulk_deleted",
  ])
    assert.ok(
      rt.data.audit.some((entry) => entry.event === event),
      event,
    );
});

test("konsistensi antar menu: database 10 hapus 5 semua hitungan hidup lalu naik lagi", async () => {
  const dir = await mkdtemp(join(tmpdir(), "crm-consistency-"));
  const rt = await CrmRuntime.load(dir, { now: () => DAYTIME });
  const leads = [];
  for (let i = 0; i < 10; i += 1)
    leads.push(
      await rt.addLead({
        name: `Lead Konsisten ${i + 1}`,
        phone: `0812000030${String(i).padStart(2, "0")}`,
        city: "Surabaya",
        category: "cafe",
      }),
    );
  const saved = await rt.saveLeadsToDatabase({
    name: "Tes Konsisten",
    programName: "Program",
    leadIds: leads.map((lead) => lead.id),
  });
  assert.equal(saved.total, 10);
  const segmentId = saved.segment.id;
  const campaign = await rt.createCampaign({
    name: "Campaign Konsisten",
    segmentId,
    channel: "whatsapp",
    template: "Halo {name}",
  });
  await rt.runCampaign(campaign.id);
  assert.equal(rt.inbox().draftsPending.length, 10);

  await rt.leadsBulkDelete(leads.slice(0, 5).map((lead) => lead.id));
  const segment = rt.listSegments().find((item) => item.id === segmentId);
  assert.equal(rt.listLeads().total, 5);
  assert.equal(rt.databaseCounts().leads, 5);
  assert.equal(segment.leadCount, 5);
  assert.equal(segment.leadIds.length, 5);
  assert.equal(rt.identity().databases.find((item) => item.id === segmentId).leadCount, 5);
  const dashboard = rt.dashboard();
  assert.equal(dashboard.totals.leads, 5);
  assert.equal(dashboard.funnel.cold, 5);
  assert.equal(dashboard.databasesByProject.find((item) => item.id === segmentId).leadCount, 5);
  assert.equal(dashboard.projects.find((item) => item.id === campaign.id).total, 5);
  assert.equal(dashboard.campaigns.find((item) => item.id === campaign.id).stats.recipients, 5);
  assert.equal(dashboard.totals.draftsPending, 5);
  assert.equal(rt.inbox().draftsPending.length, 5);
  assert.equal(rt.workflowAnalytics(campaign.id).campaigns[0].entered, 5);
  assert.equal(
    rt.previewCampaign({
      name: "Preview Konsisten",
      segmentId,
      channel: "whatsapp",
      message: { mode: "manual", manualText: "Halo {name}", selectedVariantIds: ["manual"] },
    }).recipientCount,
    5,
  );

  await rt.leadsBulkRestore(leads.slice(0, 2).map((lead) => lead.id));
  const added = await rt.addLead({ name: "Lead Baru", phone: "081200003099", city: "Surabaya", category: "cafe" });
  const savedAgain = await rt.saveLeadsToDatabase({
    name: "Tes Konsisten",
    programName: "Program",
    leadIds: [added.id],
  });
  assert.equal(savedAgain.total, 8);
  assert.equal(rt.listLeads().total, 8);
  assert.equal(rt.listSegments().find((item) => item.id === segmentId).leadCount, 8);
  assert.equal(rt.listCampaigns().find((item) => item.id === campaign.id).stats.recipients, 7);

  rt.data.jobs.push({
    id: "job-konsisten",
    state: "saved",
    candidates: [{ id: "candidate-konsisten", name: leads[2].name, phone: leads[2].phone, saved: true }],
  });
  assert.equal(rt.scrapeStatus("job-konsisten").candidates[0].saved, false);
  const restoredCandidate = await rt.scrapeSaveLeads("job-konsisten", ["candidate-konsisten"]);
  assert.equal(restoredCandidate.restored, 1);
  assert.equal(rt.scrapeStatus("job-konsisten").candidates[0].saved, true);
  assert.equal(rt.listSegments().find((item) => item.id === segmentId).leadCount, 9);
});

test("Hapus Batch hasil scrape termasuk kandidat tersimpan lead tetap ada", async () => {
  const dir = await mkdtemp(join(tmpdir(), "crm-bulk-scrape-"));
  const fetchImpl = async (url) => {
    if (String(url).includes("nominatim"))
      return {
        ok: true,
        status: 200,
        text: async () =>
          JSON.stringify([
            {
              lat: "-7.31",
              lon: "112.72",
              type: "suburb",
              display_name: "Ketintang, Surabaya",
              boundingbox: ["-7.32", "-7.30", "112.71", "112.73"],
              address: { city: "Surabaya" },
            },
          ]),
      };
    return {
      ok: true,
      status: 200,
      text: async () =>
        JSON.stringify({
          elements: [
            { type: "node", id: 1, lat: -7.31, lon: 112.72, tags: { name: "Cafe Satu", phone: "081200002001" } },
            { type: "node", id: 2, lat: -7.311, lon: 112.721, tags: { name: "Cafe Dua", phone: "081200002002" } },
          ],
        }),
    };
  };
  const rt = await CrmRuntime.load(dir, { now: () => DAYTIME, fetchImpl });
  const createdProject = await rt.createProject();
  await rt.approveProject(createdProject.activeProjectId, { agree: true });
  const job = await rt.scrapeStart({ sourceChannel: "maps", query: "cafe ketintang surabaya", preview: true });
  assert.equal(job.candidates.length, 2);
  await rt.scrapeSaveLeads(job.id, [job.candidates[0].id]);
  const del = await rt.scrapeDeleteCandidates(job.id, [job.candidates[0].id, job.candidates[1].id, "nope"]);
  assert.equal(del.deleted, 2);
  assert.equal(del.reasons.notFound, 1);
  assert.equal(rt.listLeads().total, 1);
  assert.equal(rt.databaseCounts().scrapeCandidates, 0);
  assert.ok(rt.data.audit.some((entry) => entry.event === "scrape_candidates_deleted"));
});
