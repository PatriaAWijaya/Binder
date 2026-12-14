/**
 * Contract proof for the Studio surface data, on synthetic data only.
 *
 * Synthetic leads, one segment, one campaign, and one follow up draft are
 * planted in a temporary foundation database. The real runtime then reads
 * them through the same main process methods the IPC handlers call, which
 * read through the version 1 database gateway with the crm-studio-ui read
 * scope token. Covers the funnel summary, the stage and campaign filters,
 * one lead detail, segments, campaigns, drafts, honest inactive payloads,
 * and payloads with no secret and no data path. No live database, no real
 * number, no message leaves this machine.
 *
 * Usage: bun scripts/crm-studio-data-e2e.ts
 * Writes .openbot-build/crm-studio-data-e2e.json.
 */
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createCrmDatabase } from "../plugins/crm-studio/foundation/database/src/index";
import { CrmStudioRuntime, createNodeChildSpawner } from "../src/main/crm-studio-runtime";

const results: Array<{ name: string; pass: boolean; detail?: string }> = [];
function check(name: string, pass: boolean, detail?: string): void {
  results.push({ name, pass, detail });
  process.stdout.write(`${pass ? "PASS" : "FAIL"} ${name}${detail ? ` ${detail}` : ""}\n`);
}

const studioText = () => ({
  title: "CRM Studio",
  description: "Local database",
  leads: "Leads",
  campaigns: "Campaigns",
  waiting: "Waiting replies",
  empty: "Not answering",
});
const hostPath = join(import.meta.dir, "..", "src", "main", "crm-service-host.ts");
// The sidecar runs under system node, as in development. Bun bypasses the
// net.Server listen patch, so launcher and fake are built to CommonJS first.
const buildDir = await mkdtemp(join(tmpdir(), "crm-studio-data-build-"));
await Bun.build({
  entrypoints: [join(import.meta.dir, "..", "src", "main", "crm-whatsapp-launcher.ts")],
  target: "node",
  format: "cjs",
  outdir: buildDir,
  naming: "launcher.cjs",
});
await Bun.build({
  entrypoints: [join(import.meta.dir, "crm-whatsapp-fake-gateway.ts")],
  target: "node",
  format: "cjs",
  outdir: buildDir,
  naming: "fake.cjs",
});

const root = await mkdtemp(join(tmpdir(), "crm-studio-data-"));

// Plant synthetic data in a temporary foundation database, then close it.
// The runtime opens the same directory on activation.
const seed = createCrmDatabase({
  dataDir: join(root, "database"),
  backupDir: join(root, "backups"),
});
await seed.start();
const segment = await seed.query<{ id: string }>("INSERT INTO segments (nama) VALUES ($1) RETURNING id::text AS id", [
  "Segmen Sintetis",
]);
const segmentId = segment.rows[0]?.id ?? "";
const campaign = await seed.query<{ id: string }>(
  "INSERT INTO campaigns (nama, segment_id, channel, status) VALUES ($1, $2::uuid, 'whatsapp', 'berjalan') RETURNING id::text AS id",
  ["Campaign Sintetis", segmentId],
);
const campaignId = campaign.rows[0]?.id ?? "";

interface SeedLead {
  name: string;
  phone: string | null;
  stage: string;
  score: number;
  handled: boolean;
}
const seedLeads: SeedLead[] = [
  { name: "Resto Sintetis Cold", phone: "6281200000001", stage: "cold", score: 90, handled: true },
  { name: "Resto Sintetis Tanpa Nomor", phone: null, stage: "cold", score: 80, handled: false },
  { name: "Resto Sintetis Warm", phone: "6281200000002", stage: "warm", score: 70, handled: true },
  { name: "Resto Sintetis Hot", phone: "6281200000003", stage: "hot", score: 60, handled: false },
  { name: "Resto Sintetis Tunda", phone: "6281200000004", stage: "tunda", score: 50, handled: false },
  { name: "Resto Sintetis Blokir", phone: "6281200000005", stage: "blokir", score: 40, handled: false },
];
const leadIds = new Map<string, string>();
for (const lead of seedLeads) {
  const inserted = await seed.query<{ id: string }>(
    "INSERT INTO leads (nama, telepon, kota, kategori, skor, sumber, sosial) VALUES ($1, $2, 'Surabaya', 'restoran', $3, 'maps', $4::jsonb) RETURNING id::text AS id",
    [lead.name, lead.phone, lead.score, JSON.stringify({ instagram: "@resto.sintetis" })],
  );
  const leadId = inserted.rows[0]?.id ?? "";
  leadIds.set(lead.name, leadId);
  await seed.execute(
    "INSERT INTO lead_stages (lead_id, kategori, alasan, campaign_id, cta, tahap_percakapan) VALUES ($1::uuid, $2, 'Alasan sintetis', $3::uuid, 'Jadwalkan demo', 1)",
    [leadId, lead.stage, lead.handled ? campaignId : null],
  );
  await seed.execute("INSERT INTO lead_segments (lead_id, segment_id) VALUES ($1::uuid, $2::uuid)", [
    leadId,
    segmentId,
  ]);
}
const coldId = leadIds.get("Resto Sintetis Cold") ?? "";
await seed.execute(
  "INSERT INTO messages (lead_id, campaign_id, arah, isi, channel, status) VALUES ($1::uuid, $2::uuid, 'keluar', 'Draf follow up sintetis yang belum terkirim.', 'whatsapp', 'draf')",
  [coldId, campaignId],
);
await seed.execute(
  "INSERT INTO messages (lead_id, arah, isi, channel, status) VALUES ($1::uuid, 'masuk', 'Balasan sintetis dari lead.', 'whatsapp', 'dibalas')",
  [coldId],
);
await seed.stop();

const runtime = new CrmStudioRuntime({
  rootDir: root,
  accountEmail: () => "owner@example.com",
  ownerEmailHashes: ["dce48b669367a23853e58731db6525a7efadeb1e245f4967bfea3b5125aa1582"],
  spawnChild: createNodeChildSpawner(hostPath),
  studioText,
  whatsappEntryPath: join(buildDir, "fake.cjs"),
  whatsappLauncherPath: join(buildDir, "launcher.cjs"),
  whatsappExecPath: "node",
});

const payloads: unknown[] = [];
function record<T>(payload: T): T {
  payloads.push(payload);
  return payload;
}

const inactiveOverview = record(await runtime.studioOverview());
check(
  "inactive overview is honest and empty",
  inactiveOverview.state === "inactive" &&
    inactiveOverview.funnel.total === 0 &&
    inactiveOverview.segments.length === 0 &&
    inactiveOverview.campaigns.length === 0 &&
    inactiveOverview.drafts.length === 0,
  JSON.stringify(inactiveOverview),
);
const inactiveLeads = record(await runtime.studioLeads({ stage: "all", campaignId: null }));
check(
  "inactive leads are honest and empty",
  inactiveLeads.state === "inactive" && inactiveLeads.total === 0 && inactiveLeads.leads.length === 0,
);
const inactiveDetail = record(await runtime.studioLead(coldId));
check("inactive detail is honest and empty", inactiveDetail.state === "inactive" && inactiveDetail.lead === null);

const active = await runtime.activate();
check("CRM activates with the seeded database", active.state === "active", JSON.stringify(active.services));

const overview = record(await runtime.studioOverview());
check(
  "funnel summary counts every stage and the invalid axis",
  overview.state === "active" &&
    overview.funnel.cold === 2 &&
    overview.funnel.warm === 1 &&
    overview.funnel.hot === 1 &&
    overview.funnel.tunda === 1 &&
    overview.funnel.blokir === 1 &&
    overview.funnel.invalid === 1 &&
    overview.funnel.total === 6,
  JSON.stringify(overview.funnel),
);
check(
  "segment list counts its leads",
  overview.segments.length === 1 &&
    overview.segments[0]?.name === "Segmen Sintetis" &&
    overview.segments[0]?.leadCount === 6,
  JSON.stringify(overview.segments),
);
check(
  "campaign list counts handled leads only",
  overview.campaigns.length === 1 &&
    overview.campaigns[0]?.name === "Campaign Sintetis" &&
    overview.campaigns[0]?.segmentName === "Segmen Sintetis" &&
    overview.campaigns[0]?.leadCount === 2,
  JSON.stringify(overview.campaigns),
);
check(
  "draft list holds the unsent follow up draft",
  overview.drafts.length === 1 &&
    overview.drafts[0]?.leadName === "Resto Sintetis Cold" &&
    overview.drafts[0]?.campaignName === "Campaign Sintetis" &&
    overview.drafts[0]?.body.includes("belum terkirim") === true,
  JSON.stringify(overview.drafts),
);

const all = record(await runtime.studioLeads({ stage: "all", campaignId: null }));
check(
  "lead table reads every lead with its handling campaign",
  all.state === "active" &&
    all.total === 6 &&
    all.leads.length === 6 &&
    all.leads[0]?.name === "Resto Sintetis Cold" &&
    all.leads[0]?.campaignName === "Campaign Sintetis" &&
    all.leads[0]?.validPhone === true &&
    all.leads[0]?.social === "instagram: @resto.sintetis",
  JSON.stringify(all.leads.map((lead) => lead.name)),
);
const cold = record(await runtime.studioLeads({ stage: "cold", campaignId: null }));
check("stage filter cold reads 2 leads", cold.total === 2 && cold.leads.every((lead) => lead.stage === "cold"));
const invalid = record(await runtime.studioLeads({ stage: "invalid", campaignId: null }));
check(
  "invalid filter reads the lead without a valid number",
  invalid.total === 1 &&
    invalid.leads[0]?.name === "Resto Sintetis Tanpa Nomor" &&
    invalid.leads[0]?.validPhone === false,
  JSON.stringify(invalid.leads.map((lead) => lead.name)),
);
const byCampaign = record(await runtime.studioLeads({ stage: "all", campaignId }));
check(
  "campaign filter reads handled leads only",
  byCampaign.total === 2 && byCampaign.leads.every((lead) => lead.campaignId === campaignId),
);
const warmHandled = record(await runtime.studioLeads({ stage: "warm", campaignId }));
check(
  "stage and campaign filters combine",
  warmHandled.total === 1 && warmHandled.leads[0]?.name === "Resto Sintetis Warm",
);
const blokir = record(await runtime.studioLeads({ stage: "blokir", campaignId: null }));
check("stage filter blokir reads 1 lead", blokir.total === 1 && blokir.leads[0]?.stage === "blokir");

const detail = record(await runtime.studioLead(coldId));
check(
  "lead detail carries stage reason, segments, and messages",
  detail.state === "active" &&
    detail.lead?.name === "Resto Sintetis Cold" &&
    detail.lead?.reason === "Alasan sintetis" &&
    detail.lead?.cta === "Jadwalkan demo" &&
    detail.lead?.segments.length === 1 &&
    detail.lead?.segments[0] === "Segmen Sintetis" &&
    detail.lead?.messages.length === 2 &&
    detail.lead?.messages.some((message) => message.status === "draf") === true &&
    detail.lead?.messages.some((message) => message.direction === "masuk") === true,
  JSON.stringify(detail.lead?.messages.map((message) => message.status)),
);
const missing = record(await runtime.studioLead("99999999-9999-4999-8999-999999999999"));
check("unknown lead reads as missing, not as an error", missing.state === "active" && missing.lead === null);

const serialized = JSON.stringify(payloads);
check("payloads carry no data path", !serialized.includes(root));
check("payloads carry no bearer token", !serialized.includes("Bearer"));

await runtime.stop();
const stopped = record(await runtime.studioOverview());
check("stopped CRM reports inactive again", stopped.state === "inactive" && stopped.funnel.total === 0);

await rm(root, { recursive: true, force: true });
await rm(buildDir, { recursive: true, force: true });

const passed = results.filter((result) => result.pass).length;
await mkdir(join(import.meta.dir, "..", ".openbot-build"), { recursive: true });
await writeFile(
  join(import.meta.dir, "..", ".openbot-build", "crm-studio-data-e2e.json"),
  `${JSON.stringify({ passed, total: results.length, results }, null, 2)}\n`,
);
process.stdout.write(`crm-studio data: ${passed}/${results.length}\n`);
if (passed !== results.length) process.exit(1);
