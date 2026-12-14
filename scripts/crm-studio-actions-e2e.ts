// CRM Studio actions e2e.
// Synthetic data only: every lead, segment and draft is seeded into a temporary database.
// Approving a draft only queues it (status antrean); nothing is sent.
// Held (tertahan) and blocked (blokir) leads are refused when approving.
// No live database is touched; all temp directories are removed afterwards.

import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createCrmDatabase } from "../plugins/crm-studio/foundation/database/src/index";
import { CrmDatabaseGateway } from "../src/main/crm-database-gateway";
import { CrmStudioRuntime, createNodeChildSpawner } from "../src/main/crm-studio-runtime";

type Result = { name: string; pass: boolean; detail: string };

const results: Result[] = [];
const payloads: unknown[] = [];

function check(name: string, pass: boolean, detail = ""): void {
  results.push({ name, pass, detail });
  process.stdout.write(`${pass ? "PASS" : "FAIL"} ${name}${detail ? ` - ${detail}` : ""}\n`);
}

function record<T>(payload: T): T {
  payloads.push(payload);
  return payload;
}

const studioText = () => ({
  title: "CRM Studio",
  description: "Studio CRM sintetis",
  leads: "Lead",
  campaigns: "Kampanye",
  waiting: "Menunggu",
  empty: "Kosong",
});

const UNKNOWN_ID = "99999999-9999-4999-8999-999999999999";
const UNKNOWN_SEGMENT = "88888888-8888-4888-8888-888888888888";
const PLUGIN_IDS = ["crm-scrape", "crm-segment", "crm-followup", "crm-channels", "crm-memory", "crm-dashboard"];
const TOOL_COUNTS = [23, 3, 3, 4, 2, 4];

const hostPath = join(import.meta.dir, "..", "src", "main", "crm-service-host.ts");

const buildDir = await mkdtemp(join(tmpdir(), "crm-studio-actions-build-"));
const root = await mkdtemp(join(tmpdir(), "crm-studio-actions-"));
let runtime: CrmStudioRuntime | undefined;

try {
  const launcherBuild = await Bun.build({
    entrypoints: [join(import.meta.dir, "..", "src", "main", "crm-whatsapp-launcher.ts")],
    outdir: buildDir,
    naming: "launcher.cjs",
    format: "cjs",
    target: "node",
  });
  const fakeBuild = await Bun.build({
    entrypoints: [join(import.meta.dir, "crm-whatsapp-fake-gateway.ts")],
    outdir: buildDir,
    naming: "fake.cjs",
    format: "cjs",
    target: "node",
  });
  if (!launcherBuild.success || !fakeBuild.success) throw new Error("build failed");
  const launcher = join(buildDir, "launcher.cjs");
  const fake = join(buildDir, "fake.cjs");

  // Seed synthetic data in a temporary foundation database, then close it.
  const seed = createCrmDatabase({ dataDir: join(root, "database"), backupDir: join(root, "backups") });
  await seed.start();
  const insertId = async (sql: string, params: unknown[]): Promise<string> => {
    const rows = await seed.query<{ id: string }>(sql, params);
    return rows.rows[0]?.id ?? "";
  };
  const segA = await insertId("INSERT INTO segments (nama) VALUES ($1) RETURNING id::text AS id", ["Segmen Aksi A"]);
  const segB = await insertId("INSERT INTO segments (nama) VALUES ($1) RETURNING id::text AS id", ["Segmen Aksi B"]);
  const makeLead = async (
    name: string,
    phone: string,
    score: number,
    stage: string,
    held: boolean,
    reason: string | null,
  ): Promise<string> => {
    const id = await insertId(
      "INSERT INTO leads (nama, telepon, kota, kategori, skor, sumber, tertahan) VALUES ($1, $2, 'Surabaya', 'restoran', $3, 'maps', $4) RETURNING id::text AS id",
      [name, phone, score, held],
    );
    await seed.execute("INSERT INTO lead_stages (lead_id, kategori, alasan) VALUES ($1::uuid, $2, $3)", [
      id,
      stage,
      reason,
    ]);
    return id;
  };
  const coldId = await makeLead("Resto Aksi Cold", "6281200000011", 90, "cold", false, null);
  const heldId = await makeLead("Resto Aksi Tertahan", "6281200000012", 80, "cold", true, null);
  const blockedId = await makeLead("Resto Aksi Blokir", "6281200000013", 70, "blokir", false, "Alasan blokir sintetis");
  const warmId = await makeLead("Resto Aksi Warm", "6281200000014", 60, "warm", false, null);
  await seed.execute("INSERT INTO lead_segments (lead_id, segment_id) VALUES ($1::uuid, $2::uuid)", [coldId, segA]);
  const makeDraft = (leadId: string, body: string): Promise<string> =>
    insertId(
      "INSERT INTO messages (lead_id, arah, isi, channel, status) VALUES ($1::uuid, 'keluar', $2, 'whatsapp', 'draf') RETURNING id::text AS id",
      [leadId, body],
    );
  const draftCold = await makeDraft(coldId, "Draf sintetis cold.");
  const draftHeld = await makeDraft(heldId, "Draf sintetis tertahan.");
  const draftBlocked = await makeDraft(blockedId, "Draf sintetis blokir.");
  const draftReject = await makeDraft(warmId, "Draf sintetis tolak.");
  await seed.stop();

  runtime = new CrmStudioRuntime({
    rootDir: root,
    accountEmail: () => "owner@example.com",
    ownerEmailHashes: ["dce48b669367a23853e58731db6525a7efadeb1e245f4967bfea3b5125aa1582"],
    spawnChild: createNodeChildSpawner(hostPath),
    studioText,
    whatsappEntryPath: fake,
    whatsappLauncherPath: launcher,
    whatsappExecPath: "node",
  });
  const rt = runtime;

  const overview = async () => record(await rt.studioOverview());
  const detail = async (id: string) => record(await rt.studioLead(id));
  const draftIds = (o: Awaited<ReturnType<typeof overview>>): string[] => o.drafts.map((d) => d.id);
  const funnel = (o: Awaited<ReturnType<typeof overview>>, stage: "cold" | "warm" | "tunda" | "blokir"): number =>
    o.funnel[stage];
  const segCount = (o: Awaited<ReturnType<typeof overview>>, id: string): number =>
    o.segments.find((segment) => segment.id === id)?.leadCount ?? -1;
  const setStage = async (
    leadId: string,
    stage: "cold" | "warm" | "hot" | "tunda" | "blokir",
    reason: "asked-later" | "not-interested" | null,
  ) => record(await rt.studioSetStage({ leadId, stage, reason }));
  const addSegment = async (leadId: string, segmentId: string) =>
    record(await rt.studioAddSegment({ leadId, segmentId }));
  const removeSegment = async (leadId: string, segmentId: string) =>
    record(await rt.studioRemoveSegment({ leadId, segmentId }));
  const approve = async (draftId: string) => record(await rt.studioApproveDraft({ draftId }));
  const reject = async (draftId: string) => record(await rt.studioRejectDraft({ draftId }));
  const refused = (r: { done: boolean; reason: string | null }, reason: string): boolean =>
    r.done === false && r.reason === reason;
  const done = (r: { done: boolean }): boolean => r.done === true;

  // 1
  const before = record(await rt.mcpPluginsStatus());
  const bPlugins = before.plugins;
  check(
    "before activation: 6 plugins inactive, 0 tools, ids and toolCounts",
    bPlugins.length === 6 &&
      bPlugins.every((p) => p.state === "inactive") &&
      before.totalTools === 0 &&
      JSON.stringify(bPlugins.map((p) => p.id)) === JSON.stringify(PLUGIN_IDS) &&
      JSON.stringify(bPlugins.map((p) => p.toolCount)) === JSON.stringify(TOOL_COUNTS),
    `ids=${bPlugins.map((p) => p.id).join(",")} total=${before.totalTools}`,
  );

  // 2
  const preStage = await setStage(coldId, "warm", null);
  const preApprove = await approve(draftCold);
  check(
    "before activation: setStage and approveDraft refused inactive",
    refused(preStage, "inactive") && refused(preApprove, "inactive"),
    `${preStage.reason}/${preApprove.reason}`,
  );

  // 3
  const act = record(await rt.activate());
  check("activate active", act.state === "active", JSON.stringify(act.services));

  // 4
  const after = record(await rt.mcpPluginsStatus());
  const aPlugins = after.plugins;
  check(
    "after activation: all plugins active, 39 tools",
    aPlugins.length === 6 && aPlugins.every((p) => p.state === "active") && after.totalTools === 39,
    `total=${after.totalTools}`,
  );

  // 5
  const noReason = await setStage(coldId, "tunda", null);
  const o5 = await overview();
  check(
    "setStage tunda without reason refused reason-required, funnel tunda 0",
    refused(noReason, "reason-required") && funnel(o5, "tunda") === 0,
    `${noReason.reason} tunda=${funnel(o5, "tunda")}`,
  );

  // 6
  const toTunda = await setStage(coldId, "tunda", "asked-later");
  const o6 = await overview();
  const d6 = await detail(coldId);
  check(
    "setStage tunda asked-later done, funnel cold 1 tunda 1, reason contains nanti",
    done(toTunda) &&
      funnel(o6, "cold") === 1 &&
      funnel(o6, "tunda") === 1 &&
      JSON.stringify(d6).toLowerCase().includes("nanti"),
    `cold=${funnel(o6, "cold")} tunda=${funnel(o6, "tunda")}`,
  );

  // 7
  const toWarm = await setStage(coldId, "warm", null);
  const o7 = await overview();
  check(
    "setStage back to warm done, funnel warm 2 tunda 0",
    done(toWarm) && funnel(o7, "warm") === 2 && funnel(o7, "tunda") === 0,
    `warm=${funnel(o7, "warm")} tunda=${funnel(o7, "tunda")}`,
  );

  // 8
  const unknownLead = await setStage(UNKNOWN_ID, "warm", null);
  check(
    "setStage unknown lead refused lead-not-found",
    refused(unknownLead, "lead-not-found"),
    String(unknownLead.reason),
  );

  // 9
  const addB = await addSegment(coldId, segB);
  const o9 = await overview();
  const d9 = await detail(coldId);
  const ids9: string[] = d9.lead?.segmentIds ?? [];
  check(
    "addSegment B done, segment B leadCount 1, detail has A and B",
    done(addB) && segCount(o9, segB) === 1 && ids9.includes(segA) && ids9.includes(segB),
    `count=${segCount(o9, segB)}`,
  );

  // 10
  const addAgain = await addSegment(coldId, segB);
  check(
    "addSegment again refused already-in-segment",
    refused(addAgain, "already-in-segment"),
    String(addAgain.reason),
  );

  // 11
  const rmB = await removeSegment(coldId, segB);
  const o11 = await overview();
  const d11 = await detail(coldId);
  const ids11: string[] = d11.lead?.segmentIds ?? [];
  check(
    "removeSegment B done, segment B leadCount 0, detail only A",
    done(rmB) && segCount(o11, segB) === 0 && ids11.length === 1 && ids11[0] === segA,
    `count=${segCount(o11, segB)}`,
  );

  // 12
  const rmAgain = await removeSegment(coldId, segB);
  check("removeSegment again refused not-in-segment", refused(rmAgain, "not-in-segment"), String(rmAgain.reason));

  // 13
  const addUnknown = await addSegment(coldId, UNKNOWN_SEGMENT);
  check(
    "addSegment unknown refused segment-not-found",
    refused(addUnknown, "segment-not-found"),
    String(addUnknown.reason),
  );

  // 14
  const appr = await approve(draftCold);
  const d14 = await detail(coldId);
  const m14 = d14.lead?.messages ?? [];
  const o14 = await overview();
  check(
    "approveDraft cold done, one antrean, zero terkirim, queue shown honestly",
    done(appr) &&
      m14.filter((m) => m.status === "antrean").length === 1 &&
      m14.filter((m) => m.status === "terkirim").length === 0 &&
      o14.drafts.some((draft) => draft.id === draftCold && draft.queued),
    `statuses=${m14.map((m) => m.status).join(",")}`,
  );

  // 15
  const apprAgain = await approve(draftCold);
  check(
    "approveDraft again refused draft-not-pending",
    refused(apprAgain, "draft-not-pending"),
    String(apprAgain.reason),
  );

  // 16
  const apprHeld = await approve(draftHeld);
  const o16 = await overview();
  check(
    "approveDraft held refused lead-held, draft still listed",
    refused(apprHeld, "lead-held") && draftIds(o16).includes(draftHeld),
    String(apprHeld.reason),
  );

  // 17
  const apprBlocked = await approve(draftBlocked);
  check("approveDraft blocked refused lead-blocked", refused(apprBlocked, "lead-blocked"), String(apprBlocked.reason));

  // 18
  const rej = await reject(draftReject);
  const d18 = await detail(warmId);
  const m18 = d18.lead?.messages ?? [];
  const o18 = await overview();
  check(
    "rejectDraft done, warm message ditolak, drafts exclude it",
    done(rej) && m18.some((m) => m.status === "ditolak") && !draftIds(o18).includes(draftReject),
    `statuses=${m18.map((m) => m.status).join(",")}`,
  );

  // 19
  const rejUnknown = await reject(UNKNOWN_ID);
  check(
    "rejectDraft unknown refused draft-not-found",
    refused(rejUnknown, "draft-not-found"),
    String(rejUnknown.reason),
  );

  // 20
  const toBlock = await setStage(warmId, "blokir", "not-interested");
  const o20 = await overview();
  const d20 = await detail(warmId);
  check(
    "setStage warm to blokir not-interested done, funnel blokir 2, reason contains tidak berminat",
    done(toBlock) && funnel(o20, "blokir") === 2 && JSON.stringify(d20).toLowerCase().includes("tidak berminat"),
    `blokir=${funnel(o20, "blokir")}`,
  );

  // 21. The studio-write scope accepts only the fixed action statements.
  const scopeRoot = await mkdtemp(join(tmpdir(), "crm-studio-scope-"));
  const scopeDb = createCrmDatabase({ dataDir: join(scopeRoot, "database"), backupDir: join(scopeRoot, "backups") });
  await scopeDb.start();
  const gateway = new CrmDatabaseGateway({
    database: scopeDb,
    tokens: [
      { name: "crm-studio-ui", token: "read-token-sintetis", scope: "read" },
      { name: "crm-studio-actions", token: "studio-token-sintetis", scope: "studio-write" },
    ],
  });
  const gatewayPort = await gateway.bind();
  gateway.setAccepting(true);
  const gatewayCall = async (token: string, sql: string): Promise<number> => {
    const response = await fetch(`http://127.0.0.1:${gatewayPort}/v1/database`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
      body: JSON.stringify({ version: 1, kind: "execute", sql, params: [] }),
    });
    return response.status;
  };
  const arbitraryWrite = await gatewayCall("studio-token-sintetis", "DELETE FROM leads");
  const actionWrite = await gatewayCall("studio-token-sintetis", "UPDATE messages SET status = 'antrean' WHERE false");
  const readWrite = await gatewayCall("read-token-sintetis", "UPDATE messages SET status = 'antrean' WHERE false");
  check(
    "studio-write scope refuses arbitrary writes and read scope refuses writes",
    arbitraryWrite === 403 && actionWrite === 200 && readWrite === 403,
    `arbitrary=${arbitraryWrite} action=${actionWrite} read=${readWrite}`,
  );
  await gateway.close();
  await scopeDb.stop();
  await rm(scopeRoot, { recursive: true, force: true });

  // 22
  const serialized = JSON.stringify(payloads);
  check(
    "payloads contain no root path, no Bearer, no 127.0.0.1",
    !serialized.includes(root) && !serialized.includes("Bearer") && !serialized.includes("127.0.0.1"),
    `payloads=${payloads.length}`,
  );
} finally {
  try {
    if (runtime) await runtime.stop();
  } catch {
    // ignore stop failure during cleanup
  }
  await rm(root, { recursive: true, force: true });
  await rm(buildDir, { recursive: true, force: true });
}

const passed = results.filter((r) => r.pass).length;
const total = results.length;
await mkdir(".openbot-build", { recursive: true });
await writeFile(
  join(".openbot-build", "crm-studio-actions-e2e.json"),
  JSON.stringify({ passed, total, results }, null, 2),
);
process.stdout.write(`crm-studio actions: ${passed}/${total}\n`);
if (passed !== total || total === 0) process.exit(1);
