import { existsSync, mkdirSync, mkdtempSync } from "node:fs";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { CrmStudioStatus, McpServerConfig } from "@openbot/contracts/ipc";
import { createCrmDatabase } from "../plugins/crm-studio/foundation/database/src/index";
import type { CrmMcpPluginStatus } from "../src/main/crm-mcp";
import { CrmStudioRuntime, createNodeChildSpawner } from "../src/main/crm-studio-runtime";

// End-to-end proof for the six CRM MCP plugins. Synthetic data, loopback only.

const repoRoot = join(import.meta.dir, "..");
const hostPath = join(repoRoot, "src/main/crm-service-host.ts");
const buildDir = join(repoRoot, ".openbot-build/crm-mcp-e2e-build");
const reportPath = join(repoRoot, ".openbot-build/crm-mcp-e2e.json");

const studioText = () => ({
  title: "CRM Studio",
  description: "Synthetic e2e",
  leads: "Leads",
  campaigns: "Campaigns",
  waiting: "Waiting",
  empty: "Empty",
});

const PLUGINS = ["crm-scrape", "crm-segment", "crm-followup", "crm-channels", "crm-memory", "crm-dashboard"];
const TOOL_COUNTS = [23, 3, 3, 4, 2, 4];

interface CheckResult {
  name: string;
  pass: boolean;
  detail: string;
}

const results: CheckResult[] = [];

function check(name: string, pass: boolean, detail = ""): void {
  results.push({ name, pass, detail });
}

interface JsonRecord {
  readonly [key: string]: unknown;
}

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asRecord(value: unknown): JsonRecord {
  return isRecord(value) ? value : {};
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function asString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function asNumber(value: unknown): number {
  return typeof value === "number" ? value : Number.NaN;
}

function parseJson(text: string): JsonRecord {
  return asRecord(JSON.parse(text));
}

function errMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

async function step(name: string, fn: () => Promise<void>): Promise<void> {
  try {
    await fn();
  } catch (error) {
    check(`${name} (step error)`, false, errMessage(error));
  }
}

// Bun.build helper: launcher and fake gateway as CJS bundles.
async function buildHelpers(): Promise<{ launcher: string; fake: string }> {
  mkdirSync(buildDir, { recursive: true });
  const targets = [
    { entry: join(repoRoot, "src/main/crm-whatsapp-launcher.ts"), name: "launcher.cjs" },
    { entry: join(repoRoot, "scripts/crm-whatsapp-fake-gateway.ts"), name: "fake.cjs" },
  ];
  for (const target of targets) {
    const out = await Bun.build({
      entrypoints: [target.entry],
      outdir: buildDir,
      target: "node",
      format: "cjs",
      naming: target.name,
    });
    if (!out.success) throw new Error(`build failed: ${target.name}`);
  }
  return { launcher: join(buildDir, "launcher.cjs"), fake: join(buildDir, "fake.cjs") };
}

interface Seed {
  a: string;
  b: string;
  c: string;
  e: string;
  campaignId: string;
  segmentId: string;
}

async function seedDatabase(root: string): Promise<Seed> {
  const db = createCrmDatabase({ dataDir: join(root, "database"), backupDir: join(root, "backups") });
  await db.start();
  try {
    const segment = await db.query<{ id: string }>("INSERT INTO segments (nama) VALUES ($1) RETURNING id::text AS id", [
      "Resto Surabaya Sintetis",
    ]);
    const segmentId = segment.rows[0]?.id ?? "";
    const campaign = await db.query<{ id: string }>(
      "INSERT INTO campaigns (nama, segment_id, channel, status) VALUES ($1, $2::uuid, 'whatsapp', 'berjalan') RETURNING id::text AS id",
      ["Campaign MCP Sintetis", segmentId],
    );
    const campaignId = campaign.rows[0]?.id ?? "";
    const lead = async (
      nama: string,
      telepon: string,
      kategori: string,
      rating: number,
      jumlahUlasan: number,
      stage: string,
      email: string | null = null,
      website: string | null = null,
    ): Promise<string> => {
      const inserted = await db.query<{ id: string }>(
        "INSERT INTO leads (nama, telepon, sumber, kategori, rating, jumlah_ulasan, kota, email, website, skor) " +
          "VALUES ($1,$2,'maps',$3,$4,$5,'Surabaya',$6,$7,0) RETURNING id::text AS id",
        [nama, telepon, kategori, rating, jumlahUlasan, email, website],
      );
      const id = inserted.rows[0]?.id ?? "";
      await db.execute("INSERT INTO lead_stages (lead_id, kategori) VALUES ($1::uuid, $2)", [id, stage]);
      return id;
    };
    const a = await lead(
      "Resto A Sintetis",
      "6281200000011",
      "restoran",
      4.8,
      150,
      "cold",
      "a@sintetis.id",
      "https://a.sintetis.id",
    );
    const b = await lead("Resto B Sintetis", "6281200000012", "restoran", 4.2, 30, "cold");
    const c = await lead("Klinik C Sintetis", "6281200000013", "klinik", 3.9, 5, "cold");
    const e = await lead("Resto Blokir Sintetis", "6281200000015", "restoran", 4.0, 10, "blokir");
    await db.execute("INSERT INTO lead_segments (lead_id, segment_id) VALUES ($1::uuid, $2::uuid)", [a, segmentId]);
    await db.execute("INSERT INTO lead_segments (lead_id, segment_id) VALUES ($1::uuid, $2::uuid)", [b, segmentId]);
    return { a, b, c, e, campaignId, segmentId };
  } finally {
    await db.stop();
  }
}

function makeRuntime(
  root: string,
  account: string,
  launcher: string,
  fake: string,
  onChange: () => void,
): CrmStudioRuntime {
  return new CrmStudioRuntime({
    rootDir: root,
    accountName: () => account,
    spawnChild: createNodeChildSpawner(hostPath),
    studioText,
    whatsappEntryPath: fake,
    whatsappLauncherPath: launcher,
    whatsappExecPath: "node",
    onMcpServersChanged: onChange,
  });
}

function pluginRows(status: CrmMcpPluginStatus[]): CrmMcpPluginStatus[] {
  return status;
}

function rowState(row: CrmMcpPluginStatus): CrmMcpPluginStatus["state"] {
  return row.state;
}

function resultState(result: CrmStudioStatus): CrmStudioStatus["state"] {
  return result.state;
}

function serviceStates(result: CrmStudioStatus): string[] {
  return (result.services ?? []).map((service) => service.state);
}

function countOf(value: unknown): number {
  if (Array.isArray(value)) return value.length;
  return asNumber(value);
}

async function main(): Promise<void> {
  const roots: string[] = [];
  let runtime: CrmStudioRuntime | null = null;
  let gated: CrmStudioRuntime | null = null;
  try {
    const { launcher, fake } = await buildHelpers();
    const root = mkdtempSync(join(tmpdir(), "crm-mcp-e2e-"));
    roots.push(root);
    const seed = await seedDatabase(root);

    let changed = 0;
    const rt = makeRuntime(root, "patria", launcher, fake, () => {
      changed += 1;
    });
    runtime = rt;

    // JSON-RPC client over the loopback MCP gateway.
    const mcp = async (plugin: string, method: string, params: JsonRecord): Promise<JsonRecord> => {
      const servers: McpServerConfig[] = rt.mcpServers();
      const config = servers.find((s) => s.name === plugin);
      if (!config) throw new Error(`no mcp config for ${plugin}`);
      const headers: Record<string, string> = { "content-type": "application/json" };
      for (const pair of config.headers) headers[pair.key] = pair.value;
      const res = await fetch(asString(config.url), {
        method: "POST",
        headers,
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
      });
      return asRecord(await res.json());
    };

    interface ToolOut {
      isError: boolean;
      text: string;
      data: JsonRecord;
    }
    const tool = async (plugin: string, name: string, args: JsonRecord): Promise<ToolOut> => {
      const resp = await mcp(plugin, "tools/call", { name, arguments: args });
      const result = asRecord(resp.result);
      const isError = result.isError === true;
      const text = asString(asRecord(asArray(result.content)[0]).text);
      let data: JsonRecord = {};
      if (!isError) {
        try {
          data = parseJson(text);
        } catch {
          data = {};
        }
      }
      return { isError, text, data };
    };

    // 1. Before activation.
    await step("1", async () => {
      const servers: McpServerConfig[] = rt.mcpServers();
      check("1 mcpServers empty before activation", servers.length === 0, `len=${servers.length}`);
      const rows = pluginRows(await rt.mcpPluginStatus());
      const okRows =
        rows.length === 6 &&
        rows.every((r, i) => rowState(r) === "inactive" && asNumber(r.toolCount) === TOOL_COUNTS[i]);
      check("1 six plugins inactive with tool counts", okRows, JSON.stringify(rows));
    });

    // 2. Activate.
    const activation: CrmStudioStatus = await rt.activate();
    await step("2", async () => {
      const states = serviceStates(activation);
      check("2 activate state active", resultState(activation) === "active", JSON.stringify(activation));
      check("2 six services active", states.length === 6 && states.every((s) => s === "active"), states.join(","));
      check("2 onMcpServersChanged called", changed >= 1, `changed=${changed}`);
    });

    // Capture configs and port while active (they vanish after stop).
    const configs: McpServerConfig[] = rt.mcpServers();
    const portFromUrl = (): number => {
      const url = asString(configs[0]?.url);
      return url ? Number(new URL(url).port) : 0;
    };
    const mcpPort = rt.servicePort("crm-mcp") ?? portFromUrl();

    // 3. Registration.
    await step("3", async () => {
      const names = configs.map((c) => asString(c.name));
      check("3 six configs in order", JSON.stringify(names) === JSON.stringify(PLUGINS), names.join(","));
      check(
        "3 ids binder-<name>",
        configs.every((c, i) => c.id === `binder-${PLUGINS[i]}`),
        configs.map((c) => asString(c.id)).join(","),
      );
      check(
        "3 transport http",
        configs.every((c) => c.transport === "http"),
        "",
      );
      check(
        "3 url ends /mcp/<name>",
        configs.every((c, i) => asString(c.url).endsWith(`/mcp/${PLUGINS[i]}`)),
        configs.map((c) => asString(c.url)).join(","),
      );
      check(
        "3 Authorization header present",
        configs.every((c) => c.headers.some((h) => h.key === "Authorization" && h.value.startsWith("Bearer "))),
        "",
      );
      const again: McpServerConfig[] = rt.mcpServers();
      const sig = (list: McpServerConfig[]) => JSON.stringify(list.map((c) => [c.id, c.name, c.url]));
      check("3 second read idempotent", sig(again) === sig(configs), "");
      const payload = JSON.stringify(await rt.mcpPluginStatus()) + JSON.stringify(await rt.mcpHealth());
      check("3 status payload has no Bearer", !payload.includes("Bearer"), "");
    });

    // 4. Status and health.
    await step("4", async () => {
      const rows = pluginRows(await rt.mcpPluginStatus());
      check(
        "4 plugins active reason null",
        rows.length === 6 && rows.every((r) => rowState(r) === "active" && (r.reason ?? null) === null),
        JSON.stringify(rows),
      );
      const health = asRecord(await rt.mcpHealth());
      const gateway = health.gateway;
      const gw = asRecord(gateway);
      const connected =
        gateway === "connected" || gw.state === "connected" || gw.status === "connected" || gw.connected === true;
      const total = asNumber(health.toolsTotal ?? gw.toolsTotal);
      check("4 gateway connected", connected, JSON.stringify(health));
      check("4 toolsTotal 39", total === 39, `total=${total}`);
    });

    // 5. Initialize and tools/list.
    await step("5", async () => {
      let total = 0;
      for (let i = 0; i < PLUGINS.length; i += 1) {
        const plugin = PLUGINS[i] ?? "";
        const init = asRecord((await mcp(plugin, "initialize", {})).result);
        check(`5 initialize ${plugin}`, asRecord(init.serverInfo).name === plugin, JSON.stringify(init));
        const tools = asArray(asRecord((await mcp(plugin, "tools/list", {})).result).tools);
        total += tools.length;
        check(`5 tools/list ${plugin} count`, tools.length === TOOL_COUNTS[i], `got=${tools.length}`);
        const names = tools.map((t) => asString(asRecord(t).name));
        if (plugin === "crm-scrape") {
          check(
            "5 scrape has scrape_wa_group and mutu_sumber",
            names.includes("scrape_wa_group") && names.includes("mutu_sumber"),
            names.join(","),
          );
        }
        if (plugin === "crm-channels") {
          const want = ["send_whatsapp", "send_telegram", "send_messenger", "inbox"];
          check(
            "5 channels tool names exact",
            JSON.stringify([...names].sort()) === JSON.stringify([...want].sort()),
            names.join(","),
          );
        }
      }
      check("5 total tools 39", total === 39, `total=${total}`);
    });

    // 6. Unauthenticated request.
    await step("6", async () => {
      const res = await fetch(asString(configs[0]?.url), {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list", params: {} }),
      });
      check("6 unauthenticated answers 403", res.status === 403, `status=${res.status}`);
    });

    // 7. crm-scrape.
    await step("7", async () => {
      const list = asRecord((await tool("crm-scrape", "list_leads", { kota: "Surabaya", batas: 10 })).data);
      check("7 list_leads count 4", countOf(list.count ?? list.leads) === 4, JSON.stringify(list));

      const csv =
        "nama,telepon,kota\nResto G Sintetis,6281200000021,Surabaya\nResto G Sintetis,6281200000021,Surabaya\n";
      const imp = await tool("crm-scrape", "import_csv", { csv_text: csv, sumber: "csv" });
      const impData = asRecord(imp.data);
      check(
        "7 import_csv inserted 1 skipped 1 invalid 0",
        impData.inserted === 1 && impData.skipped === 1 && impData.invalid === 0 && impData.network === false,
        imp.text,
      );

      const maps = await tool("crm-scrape", "scrape_maps", { keyword: "resto", kota: "Surabaya" });
      check(
        "7 scrape_maps contract_only_no_network",
        maps.isError && maps.text.includes("contract_only_no_network"),
        maps.text,
      );

      const start = asRecord(
        (await tool("crm-scrape", "scrape_start", { sumber: "maps", keyword: "resto", kota: "Surabaya" })).data,
      );
      const jobId = asString(start.job_id);
      check(
        "7 scrape_start antre network false",
        start.status === "antre" && start.network === false && jobId !== "",
        JSON.stringify(start),
      );
      const statusOf = async (name: string) =>
        asRecord((await tool("crm-scrape", name, { job_id: jobId })).data).status;
      const st = asRecord((await tool("crm-scrape", "scrape_status", { job_id: jobId })).data);
      check("7 scrape_status antre", asRecord(st.job).status === "antre", JSON.stringify(st));
      check("7 scrape_pause jeda", (await statusOf("scrape_pause")) === "jeda", "");
      check("7 scrape_resume antre", (await statusOf("scrape_resume")) === "antre", "");
      check("7 scrape_cancel dibatalkan", (await statusOf("scrape_cancel")) === "dibatalkan", "");

      const preset = await tool("crm-scrape", "enrichment_preset", {});
      check(
        "7 enrichment_preset has Resto lengkap",
        JSON.stringify(preset.data).includes("Resto lengkap"),
        preset.text,
      );

      const saved = await tool("crm-scrape", "flow_simpan", {
        nama: "Flow Sintetis",
        sumber: "maps",
        parameter: { keyword: "resto" },
      });
      const savedData = asRecord(saved.data);
      const flows = await tool("crm-scrape", "flow_daftar", {});
      check("7 flow_daftar contains flow", JSON.stringify(flows.data).includes("Flow Sintetis"), flows.text);
      const flowId = savedData.flow_id ?? savedData.id;
      const pasang = asRecord(
        (await tool("crm-scrape", "flow_pasang", { nama: "Flow Sintetis", flow_id: flowId })).data,
      );
      check(
        "7 flow_pasang antre network false",
        pasang.status === "antre" && pasang.network === false,
        JSON.stringify(pasang),
      );

      const mutu = (await tool("crm-scrape", "mutu_sumber", {})).data;
      const mutuArray = Array.isArray(mutu) || Object.values(asRecord(mutu)).some((v) => Array.isArray(v));
      check("7 mutu_sumber returns array", mutuArray, JSON.stringify(mutu));
    });

    // 8. crm-segment.
    await step("8", async () => {
      const score = asRecord((await tool("crm-segment", "score_lead", { lead_id: seed.a })).data);
      check("8 score_lead A skor 100", score.skor === 100, JSON.stringify(score));
      const tag = asRecord((await tool("crm-segment", "tag_lead", { lead_id: seed.b, tags: ["promo"] })).data);
      check("8 tag_lead B tags promo", JSON.stringify(tag.minat).includes("promo"), JSON.stringify(tag));
      const seg = asRecord((await tool("crm-segment", "segment_leads", {})).data);
      check("8 segment_leads scored >= 5", asNumber(seg.scored) >= 5, JSON.stringify(seg));
    });

    // 9. crm-memory.
    await step("9", async () => {
      const reply = asRecord(
        (await tool("crm-memory", "log_reply", { lead_id: seed.a, isi: "Saya tertarik, berapa harganya?" })).data,
      );
      const intent = asString(reply.intent);
      check("9 log_reply intent", intent === "tanya_harga" || intent === "tertarik", JSON.stringify(reply));
      check("9 log_reply stage warm", reply.stage === "warm", JSON.stringify(reply));
      const hist = asRecord((await tool("crm-memory", "get_lead_history", { lead_id: seed.a })).data);
      check(
        "9 get_lead_history messages and warm",
        asArray(hist.messages).length >= 1 && hist.stage === "warm",
        JSON.stringify(hist),
      );
    });

    // 10. crm-followup.
    await step("10", async () => {
      const draft = asRecord((await tool("crm-followup", "draft_followup", { lead_id: seed.a })).data);
      check(
        "10 draft_followup A draf not sent",
        draft.status === "draf" && draft.sent === false,
        JSON.stringify(draft),
      );
      const blocked = await tool("crm-followup", "draft_followup", { lead_id: seed.e });
      check("10 draft_followup E lead_blocked", blocked.isError && blocked.text.includes("lead_blocked"), blocked.text);
      const adv = asRecord(
        (await tool("crm-followup", "advance_stage", { lead_id: seed.b, trigger: "reply", intent: "transaksi" })).data,
      );
      check("10 advance_stage B to hot", adv.to === "hot", JSON.stringify(adv));
      const sum = asRecord((await tool("crm-followup", "summarize_thread", { lead_id: seed.a })).data);
      check("10 summarize_thread ringkasan", asString(sum.ringkasan).length > 0, JSON.stringify(sum));
    });

    // 11. crm-channels.
    await step("11", async () => {
      const dry = asRecord(
        (await tool("crm-channels", "send_whatsapp", { lead_id: seed.a, isi: "Halo sintetis" })).data,
      );
      check("11 send_whatsapp dry run default", dry.status === "draf" && dry.sent === false, JSON.stringify(dry));
      const wa = await tool("crm-channels", "send_whatsapp", { lead_id: seed.a, isi: "Halo sintetis", dry_run: false });
      check(
        "11 send_whatsapp live refused",
        wa.isError && wa.text.includes("dispatch_refused_empty_allowlist"),
        wa.text,
      );
      const tg = await tool("crm-channels", "send_telegram", { lead_id: seed.a, isi: "Halo sintetis", dry_run: false });
      check(
        "11 send_telegram live refused",
        tg.isError && tg.text.includes("dispatch_refused_empty_allowlist"),
        tg.text,
      );
      const inbox = asRecord((await tool("crm-channels", "inbox", {})).data);
      check("11 inbox masuk_terbaru >= 1", countOf(inbox.masuk_terbaru) >= 1, JSON.stringify(inbox));
    });

    // 12. crm-dashboard.
    await step("12", async () => {
      const first = asRecord(
        (await tool("crm-dashboard", "start_campaign", { campaign_id: seed.campaignId, mode: "dry-run" })).data,
      );
      check(
        "12 start_campaign dry-run sent 0 drafted 2",
        first.sent === 0 && first.drafted === 2,
        JSON.stringify(first),
      );
      const second = asRecord(
        (await tool("crm-dashboard", "start_campaign", { campaign_id: seed.campaignId, mode: "dry-run" })).data,
      );
      check("12 rerun drafted 0 skipped 2", second.drafted === 0 && second.skipped === 2, JSON.stringify(second));
      const live = await tool("crm-dashboard", "start_campaign", { campaign_id: seed.campaignId, mode: "send" });
      check(
        "12 start_campaign send refused",
        live.isError && live.text.includes("dispatch_refused_empty_allowlist"),
        live.text,
      );
      const stats = asRecord((await tool("crm-dashboard", "campaign_stats", { campaign_id: seed.campaignId })).data);
      const row = asRecord(asArray(stats.campaigns)[0]);
      check(
        "12 campaign_stats draf >= 2 terkirim 0",
        asNumber(row.draf) >= 2 && asNumber(row.terkirim) === 0,
        JSON.stringify(stats),
      );
      const pause = asRecord((await tool("crm-dashboard", "pause_campaign", { campaign_id: seed.campaignId })).data);
      check("12 pause_campaign berhenti", pause.status === "berhenti", JSON.stringify(pause));
    });

    // 13. Wrong plugin tool.
    await step("13", async () => {
      const wrong = await tool("crm-memory", "list_leads", {});
      check("13 tool_not_in_plugin", wrong.isError && wrong.text.includes("tool_not_in_plugin"), wrong.text);
    });

    // 14. Stop.
    await step("14", async () => {
      const stopped: CrmStudioStatus = await rt.stop();
      check("14 stop state inactive", resultState(stopped) === "inactive", JSON.stringify(stopped));
      check("14 mcpServers empty after stop", rt.mcpServers().length === 0, "");
      const rows = pluginRows(await rt.mcpPluginStatus());
      check(
        "14 plugins inactive after stop",
        rows.length === 6 && rows.every((r) => rowState(r) === "inactive"),
        JSON.stringify(rows),
      );
      let threw = false;
      try {
        await fetch(`http://127.0.0.1:${mcpPort}/health`, { signal: AbortSignal.timeout(1000) });
      } catch {
        threw = true;
      }
      check("14 mcp port closed", threw && mcpPort > 0, `port=${mcpPort}`);
    });

    // 15. Licence gate on a fresh root.
    await step("15", async () => {
      const root2 = mkdtempSync(join(tmpdir(), "crm-mcp-e2e-lic-"));
      roots.push(root2);
      const gate = makeRuntime(root2, "someone@example.com", launcher, fake, () => undefined);
      gated = gate;
      const res: CrmStudioStatus = await gate.activate();
      check(
        "15 licence gate failed license-expired",
        resultState(res) === "failed" && res.reason === "license-expired",
        JSON.stringify(res),
      );
      check("15 mcpServers empty", gate.mcpServers().length === 0, "");
      const rows = pluginRows(await gate.mcpPluginStatus());
      check(
        "15 no plugin active",
        rows.every((r) => rowState(r) !== "active"),
        JSON.stringify(rows),
      );
      await gate.stop();
      gated = null;
    });
  } finally {
    const runtimes: Array<CrmStudioRuntime | null> = [runtime, gated];
    for (const rt of runtimes) {
      if (rt) {
        try {
          await rt.stop();
        } catch {
          // Already stopped.
        }
      }
    }
    for (const dir of roots) {
      await rm(dir, { recursive: true, force: true });
    }
  }
}

try {
  await main();
} catch (error) {
  check("main completed without exception", false, errMessage(error));
} finally {
  for (const r of results) {
    process.stdout.write(`${r.pass ? "PASS" : "FAIL"} ${r.name}${r.pass ? "" : ` ${r.detail}`}\n`);
  }
  const passed = results.filter((r) => r.pass).length;
  await mkdir(join(repoRoot, ".openbot-build"), { recursive: true });
  await writeFile(reportPath, JSON.stringify({ passed, total: results.length, results }, null, 2));
  process.stdout.write(`crm-mcp-e2e: ${passed}/${results.length}
`);
  if (passed !== results.length) process.exitCode = 1;
  if (!existsSync(reportPath)) process.exitCode = 1;
}
