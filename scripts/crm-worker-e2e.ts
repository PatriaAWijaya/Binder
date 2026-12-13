// CRM worker end-to-end proof.
// This script uses synthetic data only. It sends no real message.
// It starts the Python CRM worker through CrmStudioRuntime.

import { existsSync } from "node:fs";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createCrmDatabase } from "../plugins/crm-studio/foundation/database/src/index";
import { CrmStudioRuntime, createNodeChildSpawner } from "../src/main/crm-studio-runtime";

// ---------- Types and helpers ----------

interface JsonRecord {
  readonly [key: string]: unknown;
}

interface CheckResult {
  name: string;
  pass: boolean;
  detail: string;
}

interface BundledWorkerRuntime {
  pythonPath: string;
  entryPath: string;
  bundleRoot: string;
  label: "bundled";
}

const results: CheckResult[] = [];

// Record one check result. Print nothing until the end.
function check(name: string, pass: boolean, detail = ""): void {
  results.push({ name, pass, detail });
}

// Convert an unknown value to a record. Return an empty record if it is not an object.
function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asRecord(value: unknown): JsonRecord {
  return isRecord(value) ? value : {};
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

// Get the "result" record of a job result. Return {} if it is absent.
function resultOf(jobResult: unknown): JsonRecord {
  return asRecord(asRecord(jobResult).result);
}

// Get the error code. Look at the top level first, then in the result.
function errorOf(jobResult: unknown): string {
  const top = asRecord(jobResult).error;
  const inner = resultOf(jobResult).error;
  return String(top ?? inner ?? "");
}

function okOf(jobResult: unknown): boolean {
  return asRecord(jobResult).ok === true;
}

function stateOf(value: unknown): string {
  return typeof value === "string" ? value : String(asRecord(value).state ?? "");
}

function detailOf(value: unknown): string {
  return JSON.stringify(value);
}

// ---------- Paths ----------

const repoRoot = join(import.meta.dir, "..");
const hostPath = join(repoRoot, "src/main/crm-service-host.ts");
const outDir = join(repoRoot, ".openbot-build");
const buildDir = join(outDir, "crm-worker-e2e-build");

// Stub for the studio text function. The test does not need real text.
const studioText = () => ({
  title: "CRM Studio",
  description: "Local database",
  leads: "Leads",
  campaigns: "Campaigns",
  waiting: "Waiting replies",
  empty: "Not answering",
});

// ---------- Build ----------

// Build the launcher and the fake gateway for Node in CommonJS format.
async function buildHelpers(): Promise<void> {
  await mkdir(buildDir, { recursive: true });
  await Bun.build({
    entrypoints: [join(repoRoot, "src/main/crm-whatsapp-launcher.ts")],
    target: "node",
    format: "cjs",
    outdir: buildDir,
    naming: "launcher.cjs",
  });
  await Bun.build({
    entrypoints: [join(repoRoot, "scripts/crm-whatsapp-fake-gateway.ts")],
    target: "node",
    format: "cjs",
    outdir: buildDir,
    naming: "fake.cjs",
  });
}

// ---------- Seed ----------

interface SeedLead {
  key: string;
  nama: string;
  telepon: string | null;
  sumber: string;
  kategori: string;
  rating: number | null;
  ulasan: number | null;
  email: string | null;
  website: string | null;
  stage: string;
}

const seedLeads: SeedLead[] = [
  {
    key: "A",
    nama: "Resto A Sintetis",
    telepon: "6281200000011",
    sumber: "maps",
    kategori: "restoran",
    rating: 4.8,
    ulasan: 150,
    email: "a@sintetis.id",
    website: "https://a.sintetis.id",
    stage: "cold",
  },
  {
    key: "B",
    nama: "Resto B Sintetis",
    telepon: "6281200000012",
    sumber: "maps",
    kategori: "restoran",
    rating: 4.2,
    ulasan: 30,
    email: null,
    website: null,
    stage: "cold",
  },
  {
    key: "C",
    nama: "Klinik C Sintetis",
    telepon: "6281200000013",
    sumber: "maps",
    kategori: "klinik",
    rating: 3.9,
    ulasan: 5,
    email: null,
    website: null,
    stage: "cold",
  },
  {
    key: "D",
    nama: "Resto D Sintetis",
    telepon: null,
    sumber: "maps",
    kategori: "restoran",
    rating: null,
    ulasan: null,
    email: null,
    website: null,
    stage: "cold",
  },
  {
    key: "E",
    nama: "Resto Blokir Sintetis",
    telepon: "6281200000015",
    sumber: "maps",
    kategori: "restoran",
    rating: null,
    ulasan: null,
    email: null,
    website: null,
    stage: "blokir",
  },
  {
    key: "F",
    nama: "Resto F Sintetis",
    telepon: "6281200000016",
    sumber: "csv",
    kategori: "restoran",
    rating: null,
    ulasan: null,
    email: null,
    website: null,
    stage: "cold",
  },
];

interface SeedInfo {
  ids: Record<string, string>;
  campaignId: string;
}

// Create the temporary database and fill it with synthetic rows.
async function seedDatabase(root: string): Promise<SeedInfo> {
  const seed = createCrmDatabase({ dataDir: join(root, "database"), backupDir: join(root, "backups") });
  await seed.start();
  const ids: Record<string, string> = {};
  try {
    const segment = await seed.query<{ id: string }>(
      "INSERT INTO segments (nama) VALUES ($1) RETURNING id::text AS id",
      ["Resto Surabaya Sintetis"],
    );
    const segmentId = segment.rows[0]?.id ?? "";
    const campaign = await seed.query<{ id: string }>(
      "INSERT INTO campaigns (nama, segment_id, channel, status) VALUES ($1, $2::uuid, 'whatsapp', 'berjalan') RETURNING id::text AS id",
      ["Campaign Worker Sintetis", segmentId],
    );
    const campaignId = campaign.rows[0]?.id ?? "";
    for (const lead of seedLeads) {
      const inserted = await seed.query<{ id: string }>(
        "INSERT INTO leads (nama, telepon, sumber, kategori, rating, jumlah_ulasan, email, website, kota, skor) " +
          "VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'Surabaya',0) RETURNING id::text AS id",
        [lead.nama, lead.telepon, lead.sumber, lead.kategori, lead.rating, lead.ulasan, lead.email, lead.website],
      );
      const id = inserted.rows[0]?.id ?? "";
      ids[lead.key] = id;
      await seed.execute("INSERT INTO lead_stages (lead_id, kategori) VALUES ($1::uuid, $2)", [id, lead.stage]);
    }
    return { ids, campaignId };
  } finally {
    await seed.stop();
  }
}

// ---------- Runtime factory ----------

// Create a runtime. Leave workerRuntime out to use development python3.
function makeRuntime(root: string, workerRuntime?: BundledWorkerRuntime): CrmStudioRuntime {
  return new CrmStudioRuntime({
    rootDir: root,
    accountName: () => "patria",
    spawnChild: createNodeChildSpawner(hostPath),
    studioText,
    whatsappEntryPath: join(buildDir, "fake.cjs"),
    whatsappLauncherPath: join(buildDir, "launcher.cjs"),
    whatsappExecPath: "node",
    ...(workerRuntime ? { workerRuntime } : {}),
  });
}

// ---------- Main proof ----------

const CSV_TEXT = [
  "nama,telepon,email,website,kota,kategori",
  "Resto G Sintetis,6281200000021,,,Surabaya,restoran",
  "Resto H Sintetis,6281200000022,,,Surabaya,restoran",
  "Resto G Sintetis,6281200000021,,,Surabaya,restoran",
  ",6281200000023,,,Surabaya,restoran",
].join("\n");

// Find a lead row by id in the studioLeads result.
function findLead(listing: unknown, id: string): JsonRecord {
  const rec = asRecord(listing);
  const rows = asArray(rec.leads ?? rec.rows ?? rec.items);
  return asRecord(rows.find((row) => asRecord(row).id === id));
}

async function proveDevelopment(root: string, info: SeedInfo): Promise<void> {
  const { ids, campaignId } = info;
  const runtime = makeRuntime(root);
  try {
    // 1. A job must be refused while the runtime is inactive.
    const inactive = await runtime.workerJob({ kind: "segment", name: "x", rule: {} });
    check("inactive workerJob refused", !okOf(inactive) && errorOf(inactive) === "inactive", detailOf(inactive));

    // 2. Activate the runtime.
    const activated = await runtime.activate();
    check("activate state active", stateOf(activated) === "active", detailOf(activated));

    // 3. Health must show the development Python runtime.
    const health = asRecord(await runtime.workerHealth());
    check(
      "workerHealth development",
      health.service === "crm-worker" &&
        String(health.gateway) === "connected" &&
        health.runtime === "development" &&
        String(health.python).startsWith("3.") &&
        Number(asRecord(health.counts).leads) === 6,
      detailOf(health),
    );

    // 4. Segment job. The second run must add nothing.
    const segPayload = { name: "Resto Surabaya Sintetis", rule: { sumber: "maps", kategori: "restoran" } };
    const seg1 = await runtime.workerJob({ kind: "segment", ...segPayload });
    const seg1r = resultOf(seg1);
    const seg2 = await runtime.workerJob({ kind: "segment", ...segPayload });
    const seg2r = resultOf(seg2);
    check(
      "segment matched 4 added 4, rerun added 0",
      okOf(seg1) &&
        Number(seg1r.matched) === 4 &&
        Number(seg1r.added) === 4 &&
        okOf(seg2) &&
        Number(seg2r.added) === 0 &&
        Number(seg2r.matched) === 4,
      detailOf([seg1, seg2]),
    );

    // 5. Campaign run in no-send mode. The second run must skip both leads.
    const run1 = await runtime.workerJob({ kind: "campaign-run", campaignId, limit: 20 });
    const run1r = resultOf(run1);
    const run2 = await runtime.workerJob({ kind: "campaign-run", campaignId, limit: 20 });
    const run2r = resultOf(run2);
    check(
      "campaign-run no-send drafted 2, rerun skipped 2",
      okOf(run1) &&
        run1r.mode === "no-send" &&
        Number(run1r.drafted) === 2 &&
        Number(run1r.skipped) === 0 &&
        Number(run1r.sent) === 0 &&
        Number(run2r.drafted) === 0 &&
        Number(run2r.skipped) === 2 &&
        Number(run2r.sent) === 0,
      detailOf([run1, run2]),
    );

    // 6. Follow-up draft. A blocked lead must be refused.
    const fu = await runtime.workerJob({ kind: "draft-followup", leadId: ids.C });
    const fur = resultOf(fu);
    const fuBlocked = await runtime.workerJob({ kind: "draft-followup", leadId: ids.E });
    check(
      "draft-followup draf, blocked lead refused",
      okOf(fu) &&
        fur.status === "draf" &&
        fur.sent === false &&
        !okOf(fuBlocked) &&
        errorOf(fuBlocked) === "lead_blocked",
      detailOf([fu, fuBlocked]),
    );

    // 7. CSV import. Count inserted, skipped and invalid rows.
    const imp = await runtime.workerJob({ kind: "import-csv", csvText: CSV_TEXT });
    const impr = resultOf(imp);
    check(
      "import-csv inserted 2 skipped 1 invalid 1",
      okOf(imp) && Number(impr.inserted) === 2 && Number(impr.skipped) === 1 && Number(impr.invalid) === 1,
      detailOf(imp),
    );

    // 8. Score and tag. Verify the scores through the studio leads view.
    const st1 = await runtime.workerJob({ kind: "score-tag", tag: "resto-surabaya" });
    const st1r = resultOf(st1);
    const st2 = await runtime.workerJob({ kind: "score-tag", tag: "resto-surabaya" });
    const listing = await runtime.studioLeads({ stage: "all", campaignId: null });
    const rowA = findLead(listing, ids.A ?? "");
    const rowB = findLead(listing, ids.B ?? "");
    const scoreOf = (row: JsonRecord): number => Number(row.skor ?? row.score);
    check(
      "score-tag scored 8 tagged 8, rerun tagged 0",
      okOf(st1) && Number(st1r.scored) === 8 && Number(st1r.tagged) === 8 && Number(resultOf(st2).tagged) === 0,
      detailOf([st1, st2]),
    );
    check(
      "studioLeads total 8, A score 100, B score 50",
      Number(asRecord(listing).total) === 8 && scoreOf(rowA) === 100 && scoreOf(rowB) === 50,
      `total=${String(asRecord(listing).total)} A=${scoreOf(rowA)} B=${scoreOf(rowB)}`,
    );

    // 9. The overview must list three drafts: two from the campaign, one follow-up.
    const overview = asRecord(await runtime.studioOverview());
    check(
      "studioOverview drafts length 3",
      asArray(overview.drafts).length === 3,
      `drafts=${asArray(overview.drafts).length}`,
    );

    // 10. Scrape contract. It must not use the network.
    const sc = await runtime.workerJob({ kind: "scrape-contract", source: "maps" });
    const scr = resultOf(sc);
    const scBad = await runtime.workerJob({ kind: "scrape-contract", source: "nope" });
    check(
      "scrape-contract contract-only, unknown_source",
      okOf(sc) &&
        scr.status === "contract-only" &&
        scr.network === false &&
        !okOf(scBad) &&
        errorOf(scBad) === "unknown_source",
      detailOf([sc, scBad]),
    );

    // 11. Dispatch must be refused when the allowlist is empty.
    const disp = await runtime.workerJob({ kind: "whatsapp-dispatch", leadId: ids.A, body: "halo" });
    check(
      "whatsapp-dispatch refused, empty allowlist",
      !okOf(disp) && errorOf(disp) === "dispatch_refused_empty_allowlist",
      detailOf(disp),
    );

    // 12. An unknown job kind must be refused.
    const unknown = await runtime.workerJob({ kind: "nope" });
    check("unknown job refused", !okOf(unknown) && errorOf(unknown) === "unknown_job", detailOf(unknown));

    // 13. The health counters must match the jobs above.
    const health2 = asRecord(await runtime.workerHealth());
    const jobs = asRecord(health2.jobs);
    check("health jobs done >= 8, refused 1", Number(jobs.done) >= 8 && Number(jobs.refused) === 1, detailOf(jobs));

    // 14. After stop, the worker port must be closed. This proves no orphan process.
    const workerPort = runtime.servicePort("crm-worker");
    await runtime.stop();
    let unreachable = false;
    try {
      await fetch(`http://127.0.0.1:${workerPort}/health`);
    } catch {
      unreachable = true;
    }
    const after = asRecord(await runtime.studioOverview());
    check(
      "stop leaves no orphan, overview inactive",
      unreachable && stateOf(after) === "inactive",
      `port=${String(workerPort)} unreachable=${unreachable} state=${stateOf(after)}`,
    );
  } finally {
    await runtime.stop();
  }
}

// 15. Prove the bundled Python runtime. Skip with one failing check if it is absent.
async function proveBundled(root2: string): Promise<void> {
  const bundleRoot = join(repoRoot, "resources", "crm-worker");
  const pythonPath = join(bundleRoot, "bin", "python3");
  if (!existsSync(pythonPath)) {
    check("bundled runtime present", false, "run bundle script first");
    return;
  }
  const runtime = makeRuntime(root2, {
    pythonPath,
    entryPath: join(bundleRoot, "worker", "crm_worker.py"),
    bundleRoot,
    label: "bundled",
  });
  try {
    const activated = await runtime.activate();
    const health = asRecord(await runtime.workerHealth());
    check(
      "bundled runtime active, gateway connected, empty database",
      stateOf(activated) === "active" &&
        health.runtime === "bundled" &&
        String(health.gateway) === "connected" &&
        Number(asRecord(health.counts).leads) === 0,
      detailOf(health),
    );
  } finally {
    await runtime.stop();
  }
}

async function main(): Promise<void> {
  await mkdir(outDir, { recursive: true });
  await rm(buildDir, { recursive: true, force: true });
  const root = await mkdtemp(join(tmpdir(), "crm-worker-e2e-"));
  const root2 = await mkdtemp(join(tmpdir(), "crm-worker-e2e-bundled-"));
  try {
    await buildHelpers();
    const info = await seedDatabase(root);
    await proveDevelopment(root, info);
    await proveBundled(root2);
  } catch (error) {
    check("script completed without exception", false, error instanceof Error ? error.message : String(error));
  } finally {
    await rm(root, { recursive: true, force: true });
    await rm(root2, { recursive: true, force: true });
    await rm(buildDir, { recursive: true, force: true });
  }

  const passed = results.filter((r) => r.pass).length;
  const total = results.length;
  await writeFile(join(outDir, "crm-worker-e2e.json"), JSON.stringify({ passed, total, results }, null, 2));
  for (const r of results.filter((item) => !item.pass)) {
    process.stdout.write(`FAIL ${r.name}: ${r.detail}\n`);
  }
  process.stdout.write(`crm-worker: ${passed}/${total}\n`);
  if (passed !== total) process.exitCode = 1;
}

await main();
