// Synthetic proof only: no live database, no real phone number, no message is sent.
// Usage: bun scripts/crm-migration-e2e.ts
// Writes .openbot-build/crm-migration-e2e.json
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  APP_TABLES,
  type CrmDatabase,
  createCrmDatabase,
  DATA_TABLES,
  type SqlRow,
} from "../plugins/crm-studio/foundation/database/src/index";
import { CrmMigration, parsePgDump } from "../src/main/crm-migration";
import { CrmStudioRuntime, createNodeChildSpawner } from "../src/main/crm-studio-runtime";

type Row = SqlRow;

const results: Array<{ name: string; pass: boolean; detail?: string }> = [];

function check(name: string, pass: boolean, detail?: string): void {
  results.push({ name, pass, detail });
  process.stdout.write(`${pass ? "PASS" : "FAIL"} ${name}${detail ? ` ${detail}` : ""}\n`);
}

function uuid(n: number): string {
  return `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
}

function embedding(seed: number): string {
  const nums: string[] = [];
  for (let j = 0; j < 384; j++) {
    nums.push(((((seed + 1) * (j + 3)) % 97) / 97).toFixed(4));
  }
  return `[${nums.join(",")}]`;
}

function rowsOf(result: { rows: Row[] }): Row[] {
  return result.rows;
}

async function insertRows(db: CrmDatabase, table: string, rows: Row[]): Promise<void> {
  if (rows.length === 0) return;
  const first = rows[0];
  if (!first) return;
  const cols = Object.keys(first).join(", ");
  const sql = `INSERT INTO ${table} (${cols}) SELECT ${cols} FROM jsonb_populate_recordset(null::${table}, $1::jsonb)`;
  for (let i = 0; i < rows.length; i += 100) {
    await db.query(sql, [JSON.stringify(rows.slice(i, i + 100))]);
  }
}

function copyEscape(value: unknown): string {
  if (value === null || value === undefined) return "\\N";
  let text: string;
  if (typeof value === "boolean") text = value ? "t" : "f";
  else if (value instanceof Date) text = value.toISOString();
  else if (Array.isArray(value)) text = `{${value.map((v) => String(v)).join(",")}}`;
  else if (typeof value === "object") text = JSON.stringify(value);
  else text = String(value);
  return text.replace(/\\/g, "\\\\").replace(/\t/g, "\\t").replace(/\n/g, "\\n").replace(/\r/g, "\\r");
}

async function dumpFromDatabase(db: CrmDatabase): Promise<string> {
  const lines: string[] = [
    "-- synthetic pg_dump style output",
    "\\restrict synthetictoken",
    "SET statement_timeout = 0;",
    "SELECT pg_catalog.set_config('search_path', '', false);",
    "CREATE EXTENSION IF NOT EXISTS vector WITH SCHEMA public;",
  ];
  // A dump carries the 20 data tables. The scrape consent and the
  // send gate are local decisions and never travels with a dump.
  for (const table of DATA_TABLES) {
    // Column names come from the schema of our own synthetic database.
    const colRows = rowsOf(
      await db.query<Row>(
        "SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = $1 ORDER BY ordinal_position",
        [table],
      ),
    );
    const cols = colRows.map((r) => String(r.column_name)).filter((c) => !(table === "leads" && c === "tertahan"));
    const data = rowsOf(await db.query<Row>(`SELECT ${cols.join(", ")} FROM public.${table}`));
    lines.push(`COPY public.${table} (${cols.join(", ")}) FROM stdin;`);
    for (const row of data) {
      lines.push(cols.map((c) => copyEscape(row[c])).join("\t"));
    }
    lines.push("\\.");
  }
  return `${lines.join("\n")}\n`;
}

async function openDb(root: string): Promise<CrmDatabase> {
  const db = await createCrmDatabase({
    dataDir: join(root, "database"),
    backupDir: join(root, "backups"),
  });
  await db.start();
  return db;
}

async function seedSource(root: string): Promise<{ db: CrmDatabase; similarity: string[]; dump: string }> {
  const db = await openDb(root);
  const idx = (n: number): number[] => Array.from({ length: n }, (_, i) => i);
  const held = (i: number): boolean => i >= 2 && i <= 19;

  await insertRows(
    db,
    "segments",
    idx(11).map((i) => ({
      id: uuid(1000 + i),
      nama: i === 0 ? "Pilot Resto Surabaya" : `Segmen Sintetis ${i + 1}`,
      aturan: JSON.stringify({}),
      jumlah_lead: 0,
    })),
  );
  await insertRows(db, "akun_operator", [
    {
      id: uuid(4000),
      channel: "whatsapp",
      handle: "sintetis-operator",
      status: "aktif",
      default_akun: true,
    },
  ]);
  await insertRows(db, "pengirim", [{ channel: "whatsapp", nomor: "6281200000999", cap_maks: 100, aktif: true }]);
  await insertRows(
    db,
    "leads",
    idx(183).map((i) => ({
      id: uuid(1 + i),
      nama: `Resto Sintetis ${i + 1}`,
      telepon: `62812${String(i + 1).padStart(8, "0")}`,
      kota: "Surabaya",
      kategori: "restoran",
      rating: 4.5,
      jumlah_ulasan: 10 + i,
      sumber: "maps",
      minat: ["restoran"],
      skor: 100 - i,
      sosial: JSON.stringify({ instagram: `resto_sintetis_${i + 1}` }),
      latitude: i < 71 ? (-7.25 - i * 0.0001).toFixed(6) : null,
      longitude: i < 71 ? (112.75 + i * 0.0001).toFixed(6) : null,
      embedding: embedding(i + 1),
      tertahan: held(i),
    })),
  );
  await insertRows(db, "campaigns", [
    {
      id: uuid(2000),
      nama: "Campaign Pilot Sintetis",
      segment_id: uuid(1000),
      channel: "whatsapp",
      status: "berjalan",
      akun_operator_id: uuid(4000),
    },
  ]);
  await insertRows(
    db,
    "lead_stages",
    idx(183).map((i) => ({
      lead_id: uuid(1 + i),
      kategori: "cold",
      alasan: held(i) ? "tertahan menunggu perintah Patria" : "sintetis",
      campaign_id: i < 20 ? uuid(2000) : null,
    })),
  );
  const links: Row[] = idx(71).map((i) => ({ lead_id: uuid(1 + i), segment_id: uuid(1000) }));
  for (let k = 0; k < 205; k++) {
    links.push({ lead_id: uuid(((k * 7) % 183) + 1), segment_id: uuid(1001 + (k % 10)) });
  }
  await insertRows(db, "lead_segments", links);
  await insertRows(
    db,
    "messages",
    idx(20).map((i) => ({
      id: uuid(3000 + i),
      lead_id: uuid(1 + i),
      campaign_id: uuid(2000),
      arah: "keluar",
      isi: `Pesan sintetis ${i + 1}`,
      channel: "whatsapp",
      status: i < 2 ? "terkirim" : "draf",
    })),
  );
  await insertRows(
    db,
    "memories",
    idx(3).map((i) => ({
      id: uuid(6000 + i),
      lead_id: uuid(1 + i),
      ringkasan: "Memori sintetis",
    })),
  );
  await insertRows(
    db,
    "mode_lead_ai",
    idx(183).map((i) => ({
      lead_id: uuid(1 + i),
      mode: held(i) ? "manusia_saja" : "ai_aktif",
      alasan: held(i) ? "tertahan menunggu perintah Patria" : "sintetis",
    })),
  );
  await insertRows(db, "scrape_jobs", [
    {
      id: uuid(5000),
      sumber: "maps",
      status: "selesai",
      parameter: JSON.stringify({}),
      progres: JSON.stringify({}),
      hasil: JSON.stringify([]),
    },
  ]);

  const simRows = rowsOf(
    await db.query<Row>(
      "SELECT id::text AS id FROM leads WHERE embedding IS NOT NULL ORDER BY embedding <=> $1::vector, id LIMIT 5",
      [embedding(50)],
    ),
  );
  const similarity = simRows.map((r) => String(r.id));
  const dump = await dumpFromDatabase(db);
  return { db, similarity, dump };
}

async function seedSmall(root: string, leadCount: number): Promise<void> {
  const db = await openDb(root);
  try {
    const idx = Array.from({ length: leadCount }, (_, i) => i);
    await insertRows(db, "segments", [
      { id: uuid(9000), nama: "Segmen Awal Sintetis", aturan: JSON.stringify({}), jumlah_lead: 0 },
    ]);
    await insertRows(
      db,
      "leads",
      idx.map((i) => ({
        id: uuid(8000 + i),
        nama: `Lead Awal ${i + 1}`,
        telepon: `628129999000${i}`,
        sumber: "csv",
      })),
    );
    await insertRows(
      db,
      "lead_stages",
      idx.map((i) => ({ lead_id: uuid(8000 + i), kategori: "cold" })),
    );
    await insertRows(
      db,
      "mode_lead_ai",
      idx.map((i) => ({ lead_id: uuid(8000 + i), mode: "ai_aktif" })),
    );
  } finally {
    await db.stop();
  }
}

const payloads: unknown[] = [];
const record = <T>(p: T): T => {
  payloads.push(p);
  return p;
};
const EXPECTED = { leads: 183, segments: 11, leadSegments: 276, sent: 2, pilotCoordinates: 71, held: 18, tables: 23 };
type Counts = typeof EXPECTED;
const FIELDS: (keyof Counts)[] = ["leads", "segments", "leadSegments", "sent", "pilotCoordinates", "held", "tables"];
function countsEqual(a: Counts | null | undefined, b: Counts): boolean {
  if (!a) return false;
  return JSON.stringify(FIELDS.map((f) => a[f])) === JSON.stringify(FIELDS.map((f) => b[f]));
}
async function queryCounts(db: CrmDatabase) {
  const res = await db.query<Row>(
    `SELECT (SELECT count(*) FROM leads) AS leads, (SELECT count(*) FROM segments) AS segments,
     (SELECT count(*) FROM lead_segments) AS lead_segments,
     (SELECT count(*) FROM messages WHERE arah = 'keluar' AND status = 'terkirim') AS sent,
     (SELECT count(*) FROM leads WHERE tertahan) AS held,
     (SELECT count(*) FROM pg_tables WHERE schemaname = 'public' AND tablename = ANY($1)) AS tables`,
    [[...APP_TABLES]],
  );
  const r = res.rows[0];
  return {
    leads: Number(r?.leads ?? 0),
    segments: Number(r?.segments ?? 0),
    leadSegments: Number(r?.lead_segments ?? 0),
    sent: Number(r?.sent ?? 0),
    held: Number(r?.held ?? 0),
    tables: Number(r?.tables ?? 0),
  };
}
async function similarityTop(db: CrmDatabase): Promise<string> {
  const res = await db.query<{ id: string }>(
    "SELECT id::text AS id FROM leads WHERE embedding IS NOT NULL ORDER BY embedding <=> $1::vector, id LIMIT 5",
    [embedding(50)],
  );
  return JSON.stringify(res.rows.map((r) => r.id));
}
async function scalar(db: CrmDatabase, sql: string): Promise<number> {
  const res = await db.query<{ n: string | number }>(sql);
  return Number(res.rows[0]?.n ?? 0);
}
async function goodCounts(db: CrmDatabase, name: string, leads: number, sent: number, held: number) {
  const c = await queryCounts(db);
  check(name, c.leads === leads && c.sent === sent && c.held === held);
}

// Unit: parser
{
  const others = DATA_TABLES.filter((t) => t !== "segments");
  const text = [
    "SET statement_timeout = 0;",
    `INSERT INTO public.segments (id, nama) VALUES ('${uuid(1000)}', 'Pilot Sintetis');`,
    ...others.map((t) => `COPY public.${t} (id) FROM stdin;\n\\.\n`),
  ].join("\n");
  const parsed = parsePgDump(text);
  check(
    "parse: segment row nama",
    parsed.get("segments")?.rows[0]?.nama === "Pilot Sintetis" && parsed.get("segments")?.rows[0]?.id === uuid(1000),
  );
  check("parse: 20 data tables, consent not required", parsed.size === 20 && DATA_TABLES.every((t) => parsed.has(t)));
  const oldOthers = DATA_TABLES.filter(
    (t) => t !== "segments" && t !== "pengajuan_pembayaran" && t !== "jadwal_posting",
  );
  const oldText = [
    "SET statement_timeout = 0;",
    `INSERT INTO public.segments (id, nama) VALUES ('${uuid(1000)}', 'Pilot Sintetis');`,
    ...oldOthers.map((t) => `COPY public.${t} (id) FROM stdin;\n\\.\n`),
  ].join("\n");
  const oldParsed = parsePgDump(oldText);
  check(
    "parse: old dump without payment applications or posts still imports",
    oldParsed.size === 18 && !oldParsed.has("pengajuan_pembayaran") && !oldParsed.has("jadwal_posting"),
  );
}

// Scenario A
const sourceRoot = await mkdtemp(join(tmpdir(), "crm-mig-src-"));
const src = await seedSource(sourceRoot);
const dumpText: string = src.dump;
const dumpPath = join(sourceRoot, "dump.sql");
await writeFile(dumpPath, dumpText);
const sourceSimilarity = JSON.stringify(src.similarity);
await src.db.stop();
check("source similarity length 5", Array.isArray(src.similarity) && src.similarity.length === 5);

const targetRoot = await mkdtemp(join(tmpdir(), "crm-mig-tgt-"));
await seedSmall(targetRoot, 3);
const migration = new CrmMigration({
  rootDir: targetRoot,
  openDatabase: async () => {
    const db = await openDb(targetRoot);
    return { database: db, close: () => db.stop() };
  },
});
const st0 = record(await migration.status());
check("A: status idle no backup", st0.state === "idle" && !st0.hasBackup);
const rp0 = record(await migration.restorePrevious());
check("A: restore without backup fails", rp0.state === "failed");
const imp1 = record(await migration.importDumpFile(dumpPath));
check("A: import done", imp1.state === "done" && countsEqual(imp1.counts, EXPECTED) && imp1.hasBackup === true);

let db = await openDb(targetRoot);
const c1 = await queryCounts(db);
check(
  "A: counts after import",
  c1.leads === 183 &&
    c1.segments === 11 &&
    c1.leadSegments === 276 &&
    c1.sent === 2 &&
    c1.held === 18 &&
    c1.tables === 23,
);
check("A: similarity equals source", (await similarityTop(db)) === sourceSimilarity);
check("A: embeddings 183", (await scalar(db, "SELECT count(embedding) AS n FROM leads")) === 183);
check(
  "A: held manusia_saja 18",
  (await scalar(
    db,
    "SELECT count(*) AS n FROM leads l JOIN mode_lead_ai m ON m.lead_id = l.id WHERE l.tertahan AND m.mode = 'manusia_saja'",
  )) === 18,
);
await db.stop();

const rp1 = record(await migration.restorePrevious());
check(
  "A: restore previous",
  rp1.state === "done" &&
    countsEqual(rp1.counts, {
      leads: 3,
      segments: 1,
      leadSegments: 0,
      sent: 0,
      pilotCoordinates: 0,
      held: 0,
      tables: 23,
    }),
);
db = await openDb(targetRoot);
check("A: leads 3 after restore", (await queryCounts(db)).leads === 3);
await db.stop();

const imp2 = record(await migration.importDumpFile(dumpPath));
check("A: reimport done", imp2.state === "done" && countsEqual(imp2.counts, EXPECTED));
const imp3 = record(await migration.importDumpFile(dumpPath));
check("A: idempotent import", imp3.state === "done" && countsEqual(imp3.counts, EXPECTED));
db = await openDb(targetRoot);
await goodCounts(db, "A: counts after idempotent import", 183, 2, 18);
await db.stop();

const brokenPath = join(sourceRoot, "broken.sql");
await writeFile(brokenPath, dumpText.replace(/\n\\\.\n?$/, "\n"));
const bad = record(await migration.importDumpFile(brokenPath));
check("A: broken dump rejected", bad.state === "failed" && bad.reason === "invalid-dump" && bad.hasBackup === true);
db = await openDb(targetRoot);
await goodCounts(db, "A: data intact after broken dump", 183, 2, 18);
check("A: similarity intact after broken dump", (await similarityTop(db)) === sourceSimilarity);
await db.stop();

const unsupportedPath = join(sourceRoot, "unsupported.sql");
await writeFile(unsupportedPath, `${dumpText}\nDROP DATABASE sintetis;\n`);
const uns = record(await migration.importDumpFile(unsupportedPath));
check("A: unsupported dump rejected", uns.state === "failed" && uns.reason === "unsupported-dump");
db = await openDb(targetRoot);
check("A: leads intact after unsupported", (await queryCounts(db)).leads === 183);
await db.stop();
await rm(sourceRoot, { recursive: true, force: true });
await rm(targetRoot, { recursive: true, force: true });

// Scenario B
const buildDir = await mkdtemp(join(tmpdir(), "crm-mig-build-"));
await Bun.build({
  entrypoints: [join(import.meta.dir, "../src/main/crm-whatsapp-launcher.ts")],
  naming: "launcher.cjs",
  target: "node",
  format: "cjs",
  outdir: buildDir,
});
await Bun.build({
  entrypoints: [join(import.meta.dir, "crm-whatsapp-fake-gateway.ts")],
  naming: "fake.cjs",
  target: "node",
  format: "cjs",
  outdir: buildDir,
});
const root = await mkdtemp(join(tmpdir(), "crm-mig-rt-"));
await seedSmall(root, 2);
const rtDump = join(root, "dump.sql");
await writeFile(rtDump, dumpText);
const runtime = new CrmStudioRuntime({
  rootDir: root,
  accountEmail: () => "owner@example.com",
  ownerEmailHashes: ["dce48b669367a23853e58731db6525a7efadeb1e245f4967bfea3b5125aa1582"],
  spawnChild: createNodeChildSpawner(join(import.meta.dir, "../src/main/crm-service-host.ts")),
  studioText: () => ({
    title: "CRM Studio",
    description: "Local database",
    leads: "Leads",
    campaigns: "Campaigns",
    waiting: "Waiting replies",
    empty: "Not answering",
  }),
  whatsappEntryPath: join(buildDir, "fake.cjs"),
  whatsappLauncherPath: join(buildDir, "launcher.cjs"),
  whatsappExecPath: "node",
});
const ms0 = record(await runtime.migrationStatus());
check("B: status idle no backup", ms0.state === "idle" && !ms0.hasBackup);
const act = record(await runtime.activate());
check("B: activate active", act.state === "active");
const bi = record(await runtime.importMigration(rtDump));
check("B: import done", bi.state === "done" && countsEqual(bi.counts, EXPECTED));
const ov = record(await runtime.studioOverview());
check("B: overview active funnel 183", ov.state === "active" && ov.funnel?.total === 183);
const br = record(await runtime.restoreMigration());
check("B: restore leads 2", br.state === "done" && br.counts?.leads === 2);
const bi2 = record(await runtime.importMigration(rtDump));
check("B: reimport done", bi2.state === "done" && countsEqual(bi2.counts, EXPECTED));
await runtime.stop();
await rm(root, { recursive: true, force: true });
await rm(buildDir, { recursive: true, force: true });

// Payload hygiene
const serialized = JSON.stringify(payloads);
check("payload: no targetRoot", !serialized.includes(targetRoot));
check("payload: no sourceRoot", !serialized.includes(sourceRoot));
check("payload: no root", !serialized.includes(root));
check("payload: no Bearer", !serialized.includes("Bearer"));
check("payload: no dump.sql", !serialized.includes("dump.sql"));

const passed = results.filter((r) => r.pass).length;
await mkdir(join(import.meta.dir, "..", ".openbot-build"), { recursive: true });
await writeFile(
  join(import.meta.dir, "..", ".openbot-build", "crm-migration-e2e.json"),
  `${JSON.stringify({ passed, total: results.length, results }, null, 2)}\n`,
);
process.stdout.write(`crm-migration: ${passed}/${results.length}\n`);
if (passed !== results.length) process.exit(1);
