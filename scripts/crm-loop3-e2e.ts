// Three full owner activation loops before rebundling, synthetic data only.
// Each round: owner without licence activates, every bundled service is
// active, Studio answers, seeded data reads back, six MCP plugins are
// active with 39 tools, stop leaves no port listening, then the next
// round activates again. Any failure exits nonzero immediately.
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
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
  portClosed,
  SERVICE_IDS,
  seedLead,
  TOOL_COUNTS,
  waitFor,
} from "./crm-e2e-shared";

const checks = new Checks();
const kit = makeLicenceKit();
const helpers = await buildWhatsappHelpers("crm-loop3");
const root = await mkdtemp(join(tmpdir(), "crm-loop3-"));
const leadId = await seedLead(root);
checks.check("seeded lead", leadId.length > 0);
const runtime = makeRuntime({
  rootDir: root,
  account: "owner@example.com",
  launcher: helpers.launcher,
  fake: helpers.fake,
  publicKeyHex: kit.publicKeyHex,
});
const licence = await runtime.licenceStatus();
checks.check("owner licence state without code", licence.state === "owner", licence.state);

for (let round = 1; round <= 3; round += 1) {
  const tag = `round ${round}`;
  const active = await runtime.activate();
  checks.check(
    `${tag}: owner activates without licence`,
    active.state === "active" && active.reason === null,
    `${active.state}/${String(active.reason)}`,
  );
  checks.check(
    `${tag}: every bundled service active`,
    JSON.stringify((active.services ?? []).map((s) => s.id)) === JSON.stringify([...SERVICE_IDS]) &&
      (active.services ?? []).every((s) => s.state === "active"),
    JSON.stringify(active.services),
  );
  const health = await runtime.workerHealth();
  checks.check(`${tag}: worker gateway connected`, health?.ok === true && health.gateway === "connected");
  const overview = await runtime.studioOverview();
  checks.check(`${tag}: Studio overview active`, overview.state === "active", overview.state);
  const leads = await runtime.studioLeads({ stage: "all", campaignId: null });
  checks.check(
    `${tag}: data reads back`,
    leads.state === "active" && leads.total === 1 && leads.leads[0]?.name === "Resto Sintetis Satu",
  );
  const studioUrl = runtime.studioUrl();
  const page = studioUrl ? await (await fetch(studioUrl)).text().catch(() => "") : "";
  checks.check(`${tag}: Studio page answers with lead count`, page.includes("<dd>1</dd>"));
  const configs = runtime.mcpServers();
  checks.check(
    `${tag}: six MCP plugins registered`,
    JSON.stringify(configs.map((c) => c.name)) === JSON.stringify([...PLUGIN_IDS]),
  );
  let totalTools = 0;
  for (let i = 0; i < configs.length; i += 1) {
    const config = configs[i];
    if (!config) continue;
    const listed = await mcpRequest(config, "tools/list").catch(() => ({ result: { tools: [] } }));
    const count = asArray(asRecord(listed.result).tools).length;
    totalTools += count;
    checks.check(`${tag}: tools ${config.name}`, count === TOOL_COUNTS[i], `${count}`);
  }
  checks.check(`${tag}: 39 MCP tools`, totalTools === 39, String(totalTools));
  const scrape = configs.find((c) => c.name === "crm-scrape");
  const listed = scrape ? await mcpToolText(scrape, "list_leads", {}) : { isError: true, text: "" };
  checks.check(`${tag}: MCP list_leads reads data`, !listed.isError && listed.text.includes('"count": 1'));
  const plugins = await runtime.mcpPluginStatus();
  checks.check(
    `${tag}: MCP plugins active`,
    plugins.length === 6 && plugins.every((p) => p.state === "active" && p.reason === null),
  );
  const ports = (["crm-worker", "crm-whatsapp", "crm-studio-ui", "crm-mcp"] as const).map((id) => ({
    id,
    port: runtime.servicePort(id) ?? 0,
  }));
  checks.check(
    `${tag}: child ports captured`,
    ports.every((p) => p.port > 0),
    JSON.stringify(ports),
  );
  const stopped = await runtime.stop();
  checks.check(
    `${tag}: clean deactivation`,
    stopped.state === "inactive" && (stopped.services ?? []).every((s) => s.state === "inactive"),
  );
  checks.check(`${tag}: Studio url gone`, runtime.studioUrl() === null);
  checks.check(`${tag}: no MCP servers after stop`, runtime.mcpServers().length === 0);
  for (const entry of ports) {
    const closed = entry.port > 0 && (await waitFor(`${tag} ${entry.id}`, () => portClosed(entry.port), 10_000));
    checks.check(`${tag}: ${entry.id} port closed no orphan`, closed, `port ${entry.port}`);
  }
  const failed = checks.results.filter((r) => !r.pass).length;
  process.stdout.write(`${tag} done, failures so far ${failed}\n`);
  if (failed > 0) break;
}

const failed = await checks.finish("crm-loop3");
process.exit(failed === 0 ? 0 : 1);
