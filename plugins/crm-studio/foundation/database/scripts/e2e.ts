import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { APP_TABLES, CrmDatabaseError, createCrmDatabase, LATEST_SCHEMA_VERSION } from "../src/index.ts";

type Db = ReturnType<typeof createCrmDatabase>;
type Runner = {
  query: <T>(sql: string, params?: readonly unknown[]) => Promise<{ rows: T[] }>;
};
type Check = { name: string; pass: boolean; detail: string };

const checks: Check[] = [];
const startedAt = new Date().toISOString();

function check(name: string, condition: boolean, detail: string): void {
  checks.push({ name, pass: condition, detail });
  console.log(`${condition ? "PASS" : "FAIL"} ${name} — ${detail}`);
}

// PRNG deterministik
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rng = mulberry32(42);

function embedding(_i: number): string {
  const v: number[] = [];
  for (let k = 0; k < 384; k++) v.push(rng() * 2 - 1);
  const norm = Math.sqrt(v.reduce((s, x) => s + x * x, 0));
  return `[${v.map((x) => x / norm).join(",")}]`;
}

async function scalar(r: Runner, sql: string, params?: unknown[]): Promise<number> {
  const res = await r.query<{ v: unknown }>(sql, params);
  const row = res.rows[0];
  return Number(row?.v);
}

async function errCode(fn: () => Promise<unknown>): Promise<string> {
  try {
    await fn();
    return "tidak_ada_error";
  } catch (e) {
    if (e instanceof CrmDatabaseError) return String(e.code);
    return `error_lain:${e instanceof Error ? e.message : String(e)}`;
  }
}

const TOP10 = "SELECT id FROM leads ORDER BY embedding <=> $1::vector LIMIT 10";

async function exactTop10(d: Db, vec: string): Promise<string[]> {
  let ids: string[] = [];
  await d.transaction(async (tx) => {
    await tx.execute("SET LOCAL enable_indexscan = off");
    await tx.execute("SET LOCAL enable_bitmapscan = off");
    const res = await tx.query<{ id: string }>(TOP10, [vec]);
    ids = res.rows.map((r) => String(r.id));
  });
  return ids;
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "crm-db-e2e-"));
const dataDir = path.join(tmp, "db-utama");
const backupDir = path.join(tmp, "backups");
const dataDirRestore = path.join(tmp, "db-restore");

const opened: Db[] = [];
function open(opts: Parameters<typeof createCrmDatabase>[0]): Db {
  const d = createCrmDatabase(opts);
  opened.push(d);
  return d;
}

function listBackups(): string[] {
  return fs.existsSync(backupDir) ? fs.readdirSync(backupDir) : [];
}

async function main(): Promise<void> {
  // 1. start segar
  const db = open({ dataDir, backupDir });
  await db.start();
  const h1 = await db.health();
  check(
    "Start segar dan health ok",
    h1.status === "ok" && h1.schemaVersion === LATEST_SCHEMA_VERSION && h1.appTableCount === 23,
    `status=${h1.status}, schemaVersion=${h1.schemaVersion}, appTableCount=${h1.appTableCount}`,
  );

  // 2. tabel aplikasi
  const tablesRes = await db.query<{ tablename: string }>(
    "SELECT tablename FROM pg_tables WHERE schemaname = 'public'",
  );
  const allTables = tablesRes.rows.map((r) => r.tablename);
  const appSet = new Set<string>(APP_TABLES);
  const found = allTables.filter((t) => appSet.has(t)).sort();
  const expected = [...APP_TABLES].sort();
  check(
    "Tepat 23 tabel aplikasi",
    found.length === 23 && expected.length === 23 && found.every((t, i) => t === expected[i]),
    `ditemukan=${found.length}, diharapkan=${expected.length}`,
  );
  check(
    "Tabel metadata terpisah",
    allTables.includes("crm_schema_migrations") && !appSet.has("crm_schema_migrations"),
    `ada_di_public=${allTables.includes("crm_schema_migrations")}, dihitung_aplikasi=${appSet.has("crm_schema_migrations")}`,
  );

  // 3. ekstensi vector
  const ext = await db.query<{ extversion: string }>("SELECT extversion FROM pg_extension WHERE extname = 'vector'");
  const extVersion = ext.rows[0]?.extversion ?? "";
  check(
    "Ekstensi vector aktif",
    extVersion !== "" && h1.vectorVersion === extVersion,
    `extversion=${extVersion}, health.vectorVersion=${String(h1.vectorVersion)}`,
  );

  // 4. insert 183 lead berembedding
  let queryVec = "";
  await db.transaction(async (tx) => {
    for (let i = 1; i <= 183; i++) {
      const emb = embedding(i);
      if (i === 42) queryVec = emb;
      await tx.execute("INSERT INTO leads (nama, telepon, sumber, embedding) VALUES ($1, $2, $3, $4::vector)", [
        `Lead Sintetis ${i}`,
        `6281200000${String(i).padStart(3, "0")}`,
        "sintetis",
        emb,
      ]);
    }
  });
  const stat = await db.query<{ total: unknown; withemb: unknown; mn: unknown; mx: unknown }>(
    "SELECT count(*) AS total, count(embedding) AS withemb, min(vector_dims(embedding)) AS mn, max(vector_dims(embedding)) AS mx FROM leads",
  );
  const s = stat.rows[0];
  check(
    "Insert 183 lead berembedding",
    Number(s?.total) === 183 && Number(s?.withemb) === 183 && Number(s?.mn) === 384 && Number(s?.mx) === 384,
    `total=${Number(s?.total)}, berembedding=${Number(s?.withemb)}, dims=${Number(s?.mn)}..${Number(s?.mx)}`,
  );

  // 5. HNSW vs exact
  const lead42 = await db.query<{ id: string }>("SELECT id FROM leads WHERE nama = 'Lead Sintetis 42'");
  const lead42Id = String(lead42.rows[0]?.id);
  const exactIds = await exactTop10(db, queryVec);
  let hnswIds: string[] = [];
  let plan = "";
  await db.transaction(async (tx) => {
    await tx.execute("SET LOCAL enable_seqscan = off");
    const res = await tx.query<{ id: string }>(TOP10, [queryVec]);
    hnswIds = res.rows.map((r) => String(r.id));
    const ex = await tx.query<{ "QUERY PLAN": string }>(`EXPLAIN (FORMAT TEXT) ${TOP10}`, [queryVec]);
    plan = ex.rows.map((r) => r["QUERY PLAN"]).join("\n");
  });
  const sameOrder = exactIds.length === 10 && hnswIds.length === 10 && exactIds.every((id, i) => id === hnswIds[i]);
  check(
    "HNSW top 10 cocok exact scan",
    sameOrder && plan.includes("idx_leads_embedding") && exactIds[0] === lead42Id,
    `sama=${sameOrder}, indeksDipakai=${plan.includes("idx_leads_embedding")}, pertama=lead42:${exactIds[0] === lead42Id}, jumlah=${hnswIds.length}`,
  );

  // 6. konkurensi multi klien
  const perClient = await Promise.all([
    ...[0, 1, 2, 3, 4].map(async (k) => {
      const c = db.client(`klien-${k}`);
      let done = 0;
      for (let i = 0; i < 40; i++) {
        await c.execute("INSERT INTO leads (nama, telepon, sumber) VALUES ($1, $2, $3)", [
          `Lead Konkuren ${k}-${i}`,
          `62813${k}${String(i).padStart(3, "0")}`,
          "konkuren",
        ]);
        await c.query("SELECT count(*) AS v FROM leads");
        done++;
      }
      return done;
    }),
    (async () => {
      const c = db.client("klien-rusak");
      for (let i = 0; i < 10; i++) await c.query("SELECT count(*) AS v FROM leads");
      const code = await errCode(() => c.query("SELEKT * DARI tidak_ada"));
      for (let i = 0; i < 10; i++) await c.query("SELECT count(*) AS v FROM leads");
      return code === "query_failed" ? 1 : 0;
    })(),
  ]);
  const doneOps = perClient.slice(0, 5).reduce((a, b) => a + b, 0);
  const rusakOk = perClient[5] === 1;
  const totalLeads = await scalar(db, "SELECT count(*) AS v FROM leads");
  const distinctKonkuren = await scalar(db, "SELECT count(DISTINCT telepon) AS v FROM leads WHERE sumber = 'konkuren'");
  const rowsKonkuren = await scalar(db, "SELECT count(*) AS v FROM leads WHERE sumber = 'konkuren'");
  check(
    "Konkurensi multi klien",
    doneOps === 200 && rusakOk && totalLeads === 383 && distinctKonkuren === 200 && rowsKonkuren === 200,
    `operasi=${doneOps}, klienRusak_query_failed=${rusakOk}, totalLeads=${totalLeads}, distinctTelepon=${distinctKonkuren}, barisKonkuren=${rowsKonkuren}`,
  );

  // 7. transaksi konkuren
  await Promise.all(
    [0, 1, 2].map((k) =>
      db.client(`klien-tx-${k}`).transaction(async (tx) => {
        for (let i = 0; i < 10; i++) {
          await tx.execute("INSERT INTO segments (nama) VALUES ($1)", [`Segmen ${k}-${i}`]);
        }
      }),
    ),
  );
  const segCount = await scalar(db, "SELECT count(*) AS v FROM segments");
  check("Transaksi konkuren", segCount === 30, `segments=${segCount}`);

  // 8. kunci instansi tunggal
  const dup = open({ dataDir });
  const lockCode = await errCode(() => dup.start());
  check("Kunci instansi tunggal", lockCode === "already_running" || lockCode === "locked", `code=${lockCode}`);

  // 9. dump
  const leadsBefore = await scalar(db, "SELECT count(*) AS v FROM leads");
  const segBefore = await scalar(db, "SELECT count(*) AS v FROM segments");
  const bytes = await db.dump();
  check("Dump database", bytes.length > 0, `bytes=${bytes.length}, leads=${leadsBefore}, segments=${segBefore}`);

  // 10. stop
  await db.stop();
  const hStopped = await db.health();
  const afterStop = await errCode(() => db.query("SELECT 1"));
  check(
    "Stop dan tolak query",
    hStopped.status === "stopped" && afterStop === "not_running",
    `status=${hStopped.status}, code=${afterStop}`,
  );

  // 11. restore ke instansi baru
  const db2 = open({ dataDir: dataDirRestore, restoreFrom: bytes });
  await db2.start();
  const h2 = await db2.health();
  const leads2 = await scalar(db2, "SELECT count(*) AS v FROM leads");
  const seg2 = await scalar(db2, "SELECT count(*) AS v FROM segments");
  const exact2 = await exactTop10(db2, queryVec);
  check(
    "Restore ke instansi baru",
    h2.status === "ok" && leads2 === leadsBefore && seg2 === segBefore && exact2[0] === exactIds[0],
    `status=${h2.status}, leads=${leads2}, segments=${seg2}, top1Sama=${exact2[0] === exactIds[0]}`,
  );
  await db2.stop();

  // 12. restart + migrasi idempoten
  const db3 = open({ dataDir, backupDir });
  await db3.start();
  const leads3 = await scalar(db3, "SELECT count(*) AS v FROM leads");
  const ver3 = await db3.schemaVersion();
  const mig3 = await scalar(db3, "SELECT count(*) AS v FROM crm_schema_migrations");
  const backups3 = listBackups();
  check(
    "Restart dan migrasi idempoten",
    leads3 === 383 && ver3 === 21 && mig3 === 21 && backups3.length === 0,
    `leads=${leads3}, schemaVersion=${ver3}, migrasi=${mig3}, cadangan=${backups3.length}`,
  );
  await db3.stop();
  await db3.start();
  const leads3b = await scalar(db3, "SELECT count(*) AS v FROM leads");
  const ver3b = await db3.schemaVersion();
  check("Start ulang objek yang sama", leads3b === 383 && ver3b === 21, `leads=${leads3b}, schemaVersion=${ver3b}`);
  await db3.stop();

  // 13. cadangan sebelum migrasi
  const db4 = open({ dataDir });
  await db4.start();
  await db4.execute("DELETE FROM crm_schema_migrations WHERE version IN (19, 20, 21)");
  await db4.stop();
  const db5 = open({ dataDir, backupDir });
  await db5.start();
  const ver5 = await db5.schemaVersion();
  const leads5 = await scalar(db5, "SELECT count(*) AS v FROM leads");
  const mig5 = await scalar(db5, "SELECT count(*) AS v FROM crm_schema_migrations");
  const files = listBackups().filter((f) => f.startsWith("pre-migration-") && f.endsWith(".tar.gz"));
  const fileSize = files[0] ? fs.statSync(path.join(backupDir, files[0])).size : 0;
  check(
    "Cadangan sebelum migrasi",
    ver5 === 21 && leads5 === 383 && mig5 === 21 && files.length === 1 && fileSize > 0,
    `schemaVersion=${ver5}, leads=${leads5}, migrasi=${mig5}, fileCadangan=${files.length}, ukuran=${fileSize} byte`,
  );
  await db5.stop();

  // 14. health akhir
  const h5 = await db5.health();
  check("Health akhir setelah stop", h5.status === "stopped", `status=${h5.status}`);
}

try {
  await main();
} catch (e) {
  check("Eksekusi tanpa pengecualian", false, e instanceof Error ? e.message : String(e));
} finally {
  // Pastikan semua instansi berhenti
  for (const d of opened) {
    try {
      const h = await d.health();
      if (h.status !== "stopped") await d.stop();
    } catch {
      // abaikan
    }
  }
  const passed = checks.filter((c) => c.pass).length;
  const failed = checks.length - passed;
  const report = {
    startedAt,
    finishedAt: new Date().toISOString(),
    total: checks.length,
    passed,
    failed,
    checks,
  };
  fs.writeFileSync(new URL("../.e2e-report.json", import.meta.url), JSON.stringify(report, null, 2));
  console.log(`\nRingkasan: total=${report.total}, lulus=${passed}, gagal=${failed}`);
  if (failed > 0) {
    process.exitCode = 1;
    console.log(`Direktori sementara dipertahankan: ${tmp}`);
  } else {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}
