// Full synthetic activation proof for the CRM Studio bundle. One button
// turns every service on: database, worker, gateway, WhatsApp through a
// fake gateway, Studio UI, and the six MCP plugins with 39 tools. No
// message is sent and no person scans a QR code. Temp dirs only.
// Usage: bun scripts/crm-full-activation-e2e.ts
import { existsSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { CrmStudioStatus } from "@openbot/contracts/ipc";
import type { CrmServiceId, CrmStudioRuntime } from "../src/main/crm-studio-runtime";
import {
  asArray,
  asRecord,
  buildWhatsappHelpers,
  Checks,
  makeLicenceKit,
  makeRuntime,
  mcpRequest,
  mcpToolText,
  PLUGIN_IDS,
  payloadClean,
  portClosed,
  readLogs,
  SERVICE_IDS,
  seedLead,
  TOOL_COUNTS,
  waitFor,
} from "./crm-e2e-shared";

const checks = new Checks();
const roots: string[] = [];

async function newRoot(tag: string): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), `crm-full-${tag}-`));
  roots.push(root);
  return root;
}

function allState(status: CrmStudioStatus, state: string): boolean {
  const services = status.services ?? [];
  return services.length === SERVICE_IDS.length && services.every((service) => service.state === state);
}

async function capturePorts(runtime: CrmStudioRuntime): Promise<Array<{ id: CrmServiceId; port: number }>> {
  const ids: CrmServiceId[] = ["crm-worker", "crm-whatsapp", "crm-studio-ui", "crm-mcp"];
  return ids.map((id) => ({ id, port: runtime.servicePort(id) ?? 0 }));
}

async function checkPortsClosed(prefix: string, ports: Array<{ id: CrmServiceId; port: number }>): Promise<void> {
  for (const entry of ports) {
    const closed = entry.port > 0 && (await waitFor(`${prefix} ${entry.id}`, () => portClosed(entry.port), 10_000));
    checks.check(`${prefix}: ${entry.id} port closed, no orphan`, closed, `port ${entry.port}`);
  }
}

async function listLeadsCount(runtime: CrmStudioRuntime): Promise<{ ok: boolean; detail: string }> {
  const scrape = runtime.mcpServers().find((config) => config.name === "crm-scrape");
  if (!scrape) return { ok: false, detail: "no crm-scrape config" };
  try {
    const result = await mcpToolText(scrape, "list_leads", {});
    return { ok: !result.isError && result.text.includes('"count": 1'), detail: result.text.slice(0, 120) };
  } catch (error) {
    return { ok: false, detail: error instanceof Error ? error.message : String(error) };
  }
}

async function main(): Promise<void> {
  const kit = makeLicenceKit();
  const helpers = await buildWhatsappHelpers("crm-full-activation");
  const nowSeconds = Math.floor(Date.now() / 1000);

  // 1. Without a licence, activation fails and nothing starts.
  {
    const root = await newRoot("nolicence");
    const runtime = makeRuntime({
      rootDir: root,
      account: "someone-else@example.com",
      launcher: helpers.launcher,
      fake: helpers.fake,
      publicKeyHex: kit.publicKeyHex,
    });
    checks.check("no licence: snapshot before all inactive", allState(runtime.snapshot(), "inactive"));
    const refused = await runtime.activate();
    checks.check(
      "no licence: activation failed license-expired",
      refused.state === "failed" && refused.reason === "license-expired",
      `${refused.state}/${String(refused.reason)}`,
    );
    checks.check("no licence: every service inactive", allState(refused, "inactive"));
    checks.check("no licence: no database created", !existsSync(join(root, "database")));
    checks.check("no licence: no MCP servers", runtime.mcpServers().length === 0);
    const plugins = await runtime.mcpPluginStatus();
    checks.check(
      "no licence: six plugins inactive with 39 tools named",
      plugins.length === 6 &&
        plugins.every((plugin) => plugin.state === "inactive") &&
        plugins.reduce((sum, plugin) => sum + plugin.toolCount, 0) === 39,
      JSON.stringify(plugins),
    );
    const link = await runtime.whatsappLinkStatus();
    checks.check(
      "no licence: WhatsApp link failed gateway-inactive",
      link.state === "failed" && link.reason === "gateway-inactive" && link.qr === null,
      JSON.stringify(link),
    );
    const overview = await runtime.studioOverview();
    checks.check(
      "no licence: Studio overview failed and empty",
      overview.state === "failed" && overview.segments.length === 0 && overview.drafts.length === 0,
      overview.state,
    );
    checks.check("no licence: payloads clean", payloadClean([refused, link, overview, plugins], [root]));
    const licence = await runtime.licenceStatus();
    checks.check("no licence: licence state none", licence.state === "none", licence.state);
    await runtime.stop();
  }

  // 2. A valid synthetic licence turns everything on with one call.
  {
    const root = await newRoot("licensed");
    const leadId = await seedLead(root);
    const code = kit.code(nowSeconds + 365 * 86_400);
    await writeFile(join(root, "licence"), `CRM_LICENCE_CODE=${code}\n`, { mode: 0o600 });
    const runtime = makeRuntime({
      rootDir: root,
      account: "someone-else@example.com",
      launcher: helpers.launcher,
      fake: helpers.fake,
      publicKeyHex: kit.publicKeyHex,
    });
    checks.check("licensed: seeded lead", leadId.length > 0);
    const active = await runtime.activate();
    checks.check(
      "licensed: one activation active with no reason",
      active.state === "active" && active.reason === null,
      `${active.state}/${String(active.reason)}`,
    );
    checks.check(
      "licensed: service order",
      JSON.stringify((active.services ?? []).map((service) => service.id)) === JSON.stringify([...SERVICE_IDS]),
      JSON.stringify(active.services),
    );
    checks.check("licensed: every service active", allState(active, "active"));
    const health = await runtime.workerHealth();
    checks.check(
      "licensed: worker health gateway connected",
      health?.ok === true && health.gateway === "connected",
      JSON.stringify(health),
    );
    const overview = await runtime.studioOverview();
    checks.check("licensed: Studio overview active", overview.state === "active", overview.state);
    const leads = await runtime.studioLeads({ stage: "all", campaignId: null });
    checks.check(
      "licensed: Studio lead table holds the seeded lead",
      leads.state === "active" && leads.total === 1 && leads.leads[0]?.name === "Resto Sintetis Satu",
      JSON.stringify(leads).slice(0, 200),
    );
    const studioUrl = runtime.studioUrl();
    const page = studioUrl ? await (await fetch(studioUrl)).text().catch(() => "") : "";
    checks.check("licensed: Studio page shows the lead count", page.includes("<dd>1</dd>"), page.slice(0, 120));

    const linkBefore = await runtime.whatsappLinkStatus();
    checks.check(
      "licensed: activation created no WhatsApp session",
      linkBefore.state === "unlinked" && linkBefore.qr === null,
      JSON.stringify(linkBefore),
    );
    const waiting = await runtime.startWhatsappLink();
    checks.check(
      "licensed: link waiting for scan with fake QR",
      waiting.state === "waiting-scan" && (waiting.qr ?? "").includes("FAKE-QR"),
      JSON.stringify(waiting).slice(0, 160),
    );
    const whatsappPort = runtime.servicePort("crm-whatsapp") ?? 0;
    await fetch(`http://127.0.0.1:${whatsappPort}/__test/session`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ status: "WORKING", paired: true }),
    }).catch(() => undefined);
    const connected = await waitFor("whatsapp connected", async () => {
      const link = await runtime.whatsappLinkStatus();
      return link.state === "connected" && link.qr === null;
    });
    checks.check("licensed: WhatsApp link connected", connected);

    const configs = runtime.mcpServers();
    checks.check(
      "licensed: six MCP plugins registered",
      JSON.stringify(configs.map((config) => config.name)) === JSON.stringify([...PLUGIN_IDS]),
      JSON.stringify(configs.map((config) => config.name)),
    );
    checks.check(
      "licensed: MCP ids stable binder names",
      configs.every((config) => config.id === `binder-${config.name}`),
    );
    let totalTools = 0;
    for (let index = 0; index < configs.length; index += 1) {
      const config = configs[index];
      if (!config) continue;
      const listed = await mcpRequest(config, "tools/list").catch(() => {
        return { result: { tools: [] } };
      });
      const count = asArray(asRecord(listed.result).tools).length;
      totalTools += count;
      checks.check(
        `licensed: tools/list ${config.name}`,
        count === TOOL_COUNTS[index],
        `${count} expected ${String(TOOL_COUNTS[index])}`,
      );
    }
    checks.check("licensed: 39 MCP tools in total", totalTools === 39, String(totalTools));
    const scrape = await listLeadsCount(runtime);
    checks.check("licensed: MCP list_leads reads the seeded lead", scrape.ok, scrape.detail);
    const plugins = await runtime.mcpPluginStatus();
    checks.check(
      "licensed: plugin status all active",
      plugins.length === 6 && plugins.every((plugin) => plugin.state === "active" && plugin.reason === null),
      JSON.stringify(plugins),
    );
    checks.check("licensed: status payload clean", payloadClean([active, plugins], [root, code]));

    const ports = await capturePorts(runtime);
    checks.check(
      "licensed: child ports captured",
      ports.every((entry) => entry.port > 0),
      JSON.stringify(ports),
    );
    await runtime.flushLogs();
    const logs = await readLogs(root);
    checks.check("licensed: logs hold no licence code", !logs.includes(code));
    checks.check("licensed: logs hold no bearer token", !logs.includes("Bearer "));
    checks.check("licensed: logs hold no root path", !logs.includes(root));

    // 3. Stop leaves nothing running.
    const stopped = await runtime.stop();
    checks.check(
      "stop: inactive with every service down",
      stopped.state === "inactive" && allState(stopped, "inactive"),
    );
    checks.check("stop: Studio url gone", runtime.studioUrl() === null);
    checks.check("stop: no MCP servers", runtime.mcpServers().length === 0);
    await checkPortsClosed("stop", ports);
    const linkStopped = await runtime.whatsappLinkStatus();
    checks.check(
      "stop: WhatsApp link failed gateway-inactive",
      linkStopped.state === "failed" && linkStopped.reason === "gateway-inactive",
    );
    const overviewStopped = await runtime.studioOverview();
    checks.check("stop: Studio overview inactive", overviewStopped.state === "inactive");

    // 4. Activation again is clean and the data is still there.
    const again = await runtime.activate();
    checks.check("reactivate: active with every service up", again.state === "active" && allState(again, "active"));
    const scrapeAgain = await listLeadsCount(runtime);
    checks.check("reactivate: data intact through MCP", scrapeAgain.ok, scrapeAgain.detail);
    const pluginsAgain = await runtime.mcpPluginStatus();
    checks.check(
      "reactivate: plugins active again",
      pluginsAgain.length === 6 && pluginsAgain.every((plugin) => plugin.state === "active"),
    );
    const portsAgain = await capturePorts(runtime);
    await runtime.stop();
    checks.check("reactivate: stop inactive", runtime.snapshot().state === "inactive");
    await checkPortsClosed("reactivate stop", portsAgain);
  }

  // 5. The owner account needs no licence.
  {
    const root = await newRoot("owner");
    const runtime = makeRuntime({
      rootDir: root,
      account: "patria@example.com",
      launcher: helpers.launcher,
      fake: helpers.fake,
      publicKeyHex: kit.publicKeyHex,
    });
    const active = await runtime.activate();
    checks.check("owner: active without a licence", active.state === "active" && allState(active, "active"));
    const licence = await runtime.licenceStatus();
    checks.check("owner: licence state owner", licence.state === "owner", licence.state);
    await runtime.stop();
    checks.check("owner: stop inactive", runtime.snapshot().state === "inactive");
  }
}

try {
  await main();
} catch (error) {
  checks.check("full activation proof completed", false, error instanceof Error ? error.message : String(error));
} finally {
  for (const root of roots) await rm(root, { recursive: true, force: true });
}
const failed = await checks.finish("crm-full-activation-e2e");
if (failed > 0) process.exit(1);
