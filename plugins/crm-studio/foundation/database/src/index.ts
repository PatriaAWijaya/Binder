import { existsSync, promises as fsp } from "node:fs";
import * as path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { vector } from "@electric-sql/pglite-pgvector";
import { APP_TABLES, LATEST_SCHEMA_VERSION, MIGRATIONS } from "./migrations";

export { APP_TABLES, DATA_TABLES, LATEST_SCHEMA_VERSION } from "./migrations";

// ---------------------------------------------------------------------------
// Tipe publik
// ---------------------------------------------------------------------------

export interface CrmDatabaseOptions {
  dataDir: string;
  backupDir?: string;
  restoreFrom?: Uint8Array;
  logger?: (message: string) => void;
}

/**
 * Satu baris hasil SQL mentah dari pemanggil. Kolomnya ditentukan query
 * pemanggil sendiri, jadi kontrak konkretnya milik pemanggil lewat
 * query<T>; execute hanya menjanjikan baris mentah plus affectedRows.
 */
export interface SqlRow {
  [column: string]: unknown;
}

export interface QueryResult<T> {
  rows: T[];
  affectedRows: number;
}

export interface TransactionClient {
  query<T>(sql: string, params?: readonly unknown[]): Promise<QueryResult<T>>;
  execute(sql: string, params?: readonly unknown[]): Promise<QueryResult<SqlRow>>;
}

export interface CrmDatabaseClient extends TransactionClient {
  readonly name: string;
  transaction<T>(fn: (tx: TransactionClient) => Promise<T>): Promise<T>;
}

export interface HealthReport {
  status: "ok" | "error" | "stopped";
  dataDir: string;
  schemaVersion: number | null;
  appTableCount: number | null;
  vectorVersion: string | null;
  queueDepth: number;
  uptimeMs: number | null;
  message?: string;
}

export class CrmDatabaseError extends Error {
  readonly code: string;

  constructor(code: string, message: string, options?: { cause?: unknown }) {
    super(message);
    this.name = "CrmDatabaseError";
    this.code = code;
    if (options && options.cause !== undefined) {
      Object.defineProperty(this, "cause", {
        value: options.cause,
        enumerable: false,
        writable: true,
        configurable: true,
      });
    }
  }
}

export interface CrmDatabase {
  readonly dataDir: string;
  readonly state: "new" | "starting" | "running" | "stopped";
  start(): Promise<void>;
  stop(): Promise<void>;
  health(): Promise<HealthReport>;
  query<T>(sql: string, params?: readonly unknown[]): Promise<QueryResult<T>>;
  execute(sql: string, params?: readonly unknown[]): Promise<QueryResult<SqlRow>>;
  /**
   * Menjalankan fn dalam satu slot antrean dan satu transaksi.
   * JANGAN memanggil service.query/execute/transaction di dalam fn
   * (deadlock antrean karena slot sedang dipegang); pakai klien `tx`.
   */
  transaction<T>(fn: (tx: TransactionClient) => Promise<T>): Promise<T>;
  dump(): Promise<Uint8Array>;
  schemaVersion(): Promise<number>;
  client(name: string): CrmDatabaseClient;
}

// ---------------------------------------------------------------------------
// Utilitas internal
// ---------------------------------------------------------------------------

const EXPECTED_APP_TABLE_COUNT = 23;

const METADATA_SQL =
  "CREATE TABLE IF NOT EXISTS crm_schema_migrations (" +
  "version INTEGER PRIMARY KEY, " +
  "name TEXT NOT NULL, " +
  "applied_at TIMESTAMPTZ NOT NULL DEFAULT now())";

interface RawRunner {
  query<T>(sql: string, params?: unknown[]): Promise<{ rows: T[]; affectedRows?: number }>;
}

// Registry in-process: path absolut dataDir yang sedang dipakai.
const activeDataDirs = new Set<string>();

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function errorCode(error: unknown): string {
  if (typeof error === "object" && error !== null && "code" in error) {
    return String(error.code);
  }
  return "";
}

function notRunning(): CrmDatabaseError {
  return new CrmDatabaseError("not_running", "Database belum berjalan atau sudah dihentikan");
}

/** Antrean serial FIFO berbasis promise-chain; kegagalan tidak merusak antrean. */
class SerialQueue {
  private tail: Promise<void> = Promise.resolve();
  private pending = 0;

  get depth(): number {
    return this.pending;
  }

  enqueue<T>(task: () => Promise<T>): Promise<T> {
    this.pending += 1;
    const result = this.tail.then(task);
    this.tail = result
      .then(
        () => undefined,
        () => undefined,
      )
      .then(() => {
        this.pending -= 1;
      });
    return result;
  }
}

async function runQuery<T>(raw: RawRunner, sql: string, params?: readonly unknown[]): Promise<QueryResult<T>> {
  try {
    const res = await raw.query<T>(sql, params ? [...params] : []);
    return { rows: res.rows, affectedRows: res.affectedRows ?? 0 };
  } catch (error) {
    throw new CrmDatabaseError("query_failed", `Query gagal: ${errorMessage(error)}`, {
      cause: error,
    });
  }
}

function makeClient(raw: RawRunner): TransactionClient {
  return {
    query: <T>(sql: string, params?: readonly unknown[]) => runQuery<T>(raw, sql, params),
    execute: (sql: string, params?: readonly unknown[]) => runQuery<SqlRow>(raw, sql, params),
  };
}

async function readInstalledVersion(raw: RawRunner): Promise<number> {
  const res = await raw.query<{ version: number | string }>(
    "SELECT COALESCE(MAX(version), 0) AS version FROM crm_schema_migrations",
  );
  const row = res.rows[0];
  return row ? Number(row.version) : 0;
}

async function readAppTables(raw: RawRunner): Promise<string[]> {
  const res = await raw.query<{ tablename: string }>(
    "SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename = ANY($1)",
    [[...APP_TABLES]],
  );
  return res.rows.map((r) => r.tablename);
}

async function readVectorVersion(raw: RawRunner): Promise<string | null> {
  const res = await raw.query<{ extversion: string }>("SELECT extversion FROM pg_extension WHERE extname = 'vector'");
  const row = res.rows[0];
  return row ? row.extversion : null;
}

// --- Kunci instansi tunggal (file) ---

function isProcessAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    // EPERM: proses ada tetapi milik pengguna lain.
    return errorCode(error) === "EPERM";
  }
}

async function readLockPid(lockPath: string): Promise<number | null> {
  try {
    const parsed = JSON.parse(await fsp.readFile(lockPath, "utf8")) satisfies unknown;
    if (typeof parsed === "object" && parsed !== null && "pid" in parsed) {
      const pid = parsed.pid;
      if (typeof pid === "number" && Number.isInteger(pid) && pid > 0) return pid;
    }
    return null;
  } catch {
    return null;
  }
}

async function tryWriteLock(lockPath: string): Promise<boolean> {
  try {
    const payload = JSON.stringify({ pid: process.pid, startedAt: new Date().toISOString() });
    await fsp.writeFile(lockPath, payload, { flag: "wx" });
    return true;
  } catch (error) {
    if (errorCode(error) === "EEXIST") return false;
    throw error;
  }
}

async function acquireFileLock(lockPath: string): Promise<void> {
  if (await tryWriteLock(lockPath)) return;
  const pid = await readLockPid(lockPath);
  if (pid !== null && isProcessAlive(pid)) {
    throw new CrmDatabaseError("locked", `Database dikunci oleh proses lain (pid ${pid})`);
  }
  // Kunci basi atau rusak: ambil alih.
  await fsp.rm(lockPath, { force: true });
  if (!(await tryWriteLock(lockPath))) {
    throw new CrmDatabaseError("locked", "Database dikunci oleh proses lain");
  }
}

// ---------------------------------------------------------------------------
// Implementasi
// ---------------------------------------------------------------------------

class CrmDatabaseImpl implements CrmDatabase {
  readonly dataDir: string;
  state: "new" | "starting" | "running" | "stopped" = "new";

  private readonly absDir: string;
  private readonly lockPath: string;
  private readonly backupDir: string;
  private readonly restoreFrom: Uint8Array | undefined;
  private readonly log: (message: string) => void;
  private readonly queue = new SerialQueue();
  private pg: PGlite | null = null;
  private startPromise: Promise<void> | null = null;
  private stopPromise: Promise<void> | null = null;
  private startedAt: number | null = null;
  private cachedSchemaVersion: number | null = null;
  private cachedVectorVersion: string | null = null;

  constructor(options: CrmDatabaseOptions) {
    this.dataDir = options.dataDir;
    this.absDir = path.resolve(options.dataDir);
    this.lockPath = `${this.absDir}.lock`;
    this.backupDir = options.backupDir
      ? path.resolve(options.backupDir)
      : path.join(path.dirname(this.absDir), "backups");
    this.restoreFrom = options.restoreFrom;
    this.log = options.logger ?? (() => undefined);
  }

  // --- Siklus hidup ---

  async start(): Promise<void> {
    if (this.stopPromise) await this.stopPromise.catch(() => undefined);
    if (this.state === "running") return;
    if (this.state === "starting" && this.startPromise) return this.startPromise;
    this.state = "starting";
    this.startPromise = this.doStart().finally(() => {
      this.startPromise = null;
    });
    return this.startPromise;
  }

  private async doStart(): Promise<void> {
    let locked = false;
    let pg: PGlite | null = null;
    let hadData = false;
    try {
      if (activeDataDirs.has(this.absDir)) {
        throw new CrmDatabaseError("already_running", `Database pada ${this.absDir} sudah berjalan dalam proses ini`);
      }
      activeDataDirs.add(this.absDir);
      try {
        await fsp.mkdir(path.dirname(this.absDir), { recursive: true });
        await acquireFileLock(this.lockPath);
      } catch (error) {
        activeDataDirs.delete(this.absDir);
        throw error;
      }
      locked = true;

      hadData = existsSync(path.join(this.absDir, "PG_VERSION"));
      if (this.restoreFrom !== undefined && hadData) {
        throw new CrmDatabaseError("restore_target_not_empty", "Pemulihan ditolak: dataDir sudah berisi data");
      }

      pg = new PGlite(this.absDir, {
        extensions: { vector },
        ...(this.restoreFrom !== undefined ? { loadDataDir: new Blob([new Uint8Array(this.restoreFrom)]) } : {}),
      });
      await pg.waitReady;
      await pg.exec("CREATE EXTENSION IF NOT EXISTS vector");
      await pg.exec(METADATA_SQL);

      const installed = await readInstalledVersion(pg);
      const pending = MIGRATIONS.filter((m) => m.version > installed).sort((a, b) => a.version - b.version);

      if (pending.length > 0 && (hadData || this.restoreFrom !== undefined)) {
        const last = pending[pending.length - 1];
        const target = last ? last.version : LATEST_SCHEMA_VERSION;
        await this.backup(pg, installed, target);
      }

      for (const migration of pending) {
        try {
          await pg.transaction(async (tx) => {
            await tx.exec(migration.sql);
            await tx.query(
              "INSERT INTO crm_schema_migrations (version, name) VALUES ($1, $2) ON CONFLICT (version) DO NOTHING",
              [migration.version, migration.name],
            );
          });
        } catch (error) {
          throw new CrmDatabaseError(
            "migration_failed",
            `Migrasi v${migration.version} (${migration.name}) gagal: ${errorMessage(error)}`,
            { cause: error },
          );
        }
        this.log(`Migrasi v${migration.version} (${migration.name}) diterapkan`);
      }

      await this.verifyIntegrity(pg);

      this.pg = pg;
      this.startedAt = Date.now();
      this.state = "running";
      this.log(`Database siap: skema v${this.cachedSchemaVersion ?? 0}, pgvector ${this.cachedVectorVersion ?? "-"}`);
    } catch (error) {
      if (pg) {
        try {
          await pg.close();
        } catch {
          // Abaikan: error awal lebih penting.
        }
      }
      this.pg = null;
      this.startedAt = null;
      if (locked) await this.releaseLock();
      this.state = "stopped";
      if (error instanceof CrmDatabaseError) throw error;
      // Old data that cannot be opened is not a plain start failure. The
      // data and every backup stay untouched for the restore recovery.
      if (hadData || this.restoreFrom !== undefined) {
        throw new CrmDatabaseError("data_unreadable", `Data lama tidak dapat dibuka: ${errorMessage(error)}`, {
          cause: error,
        });
      }
      throw new CrmDatabaseError("start_failed", `Gagal memulai database: ${errorMessage(error)}`, {
        cause: error,
      });
    }
  }

  private async backup(pg: PGlite, from: number, to: number): Promise<void> {
    try {
      await fsp.mkdir(this.backupDir, { recursive: true });
      const stamp = new Date().toISOString().replace(/[:.]/g, "-");
      const file = path.join(this.backupDir, `pre-migration-v${from}-ke-v${to}-${stamp}.tar.gz`);
      const blob = await pg.dumpDataDir("gzip", true);
      await fsp.writeFile(file, new Uint8Array(await blob.arrayBuffer()));
      this.log(`Cadangan pra-migrasi ditulis: ${file}`);
    } catch (error) {
      throw new CrmDatabaseError(
        "backup_failed",
        `Cadangan pra-migrasi gagal, migrasi dibatalkan: ${errorMessage(error)}`,
        { cause: error },
      );
    }
  }

  private async verifyIntegrity(pg: PGlite): Promise<void> {
    const found = await readAppTables(pg);
    const foundSet = new Set(found);
    const complete =
      found.length === EXPECTED_APP_TABLE_COUNT &&
      APP_TABLES.length === EXPECTED_APP_TABLE_COUNT &&
      APP_TABLES.every((name) => foundSet.has(name));
    if (!complete) {
      const missing = APP_TABLES.filter((name) => !foundSet.has(name));
      throw new CrmDatabaseError(
        "integrity_failed",
        `Integritas gagal: ${found.length}/${EXPECTED_APP_TABLE_COUNT} tabel aplikasi` +
          (missing.length > 0 ? `, hilang: ${missing.join(", ")}` : ""),
      );
    }
    const vectorVersion = await readVectorVersion(pg);
    if (vectorVersion === null) {
      throw new CrmDatabaseError("integrity_failed", "Integritas gagal: ekstensi vector tidak ada");
    }
    const version = await readInstalledVersion(pg);
    if (version !== LATEST_SCHEMA_VERSION) {
      throw new CrmDatabaseError(
        "integrity_failed",
        `Integritas gagal: skema v${version}, diharapkan v${LATEST_SCHEMA_VERSION}`,
      );
    }
    this.cachedSchemaVersion = version;
    this.cachedVectorVersion = vectorVersion;
  }

  private async releaseLock(): Promise<void> {
    try {
      await fsp.rm(this.lockPath, { force: true });
    } catch (error) {
      this.log(`Gagal menghapus file kunci: ${errorMessage(error)}`);
    }
    activeDataDirs.delete(this.absDir);
  }

  async stop(): Promise<void> {
    if (this.state === "starting" && this.startPromise) {
      await this.startPromise.catch(() => undefined);
    }
    if (this.stopPromise) return this.stopPromise;
    if (this.state !== "running") return;
    this.stopPromise = this.doStop().finally(() => {
      this.stopPromise = null;
    });
    return this.stopPromise;
  }

  private async doStop(): Promise<void> {
    try {
      // Operasi penutup masuk antrean: menunggu semua operasi sebelumnya selesai.
      await this.queue.enqueue(async () => {
        const pg = this.pg;
        this.pg = null;
        if (pg) await pg.close();
      });
    } catch (error) {
      throw new CrmDatabaseError("stop_failed", `Gagal menutup database: ${errorMessage(error)}`, {
        cause: error,
      });
    } finally {
      this.startedAt = null;
      await this.releaseLock();
      this.state = "stopped";
    }
  }

  // --- Operasi berantrean ---

  private run<T>(task: (pg: PGlite) => Promise<T>): Promise<T> {
    if (this.state !== "running") return Promise.reject(notRunning());
    return this.queue.enqueue(async () => {
      const pg = this.pg;
      if (!pg) throw notRunning();
      return task(pg);
    });
  }

  query<T>(sql: string, params?: readonly unknown[]): Promise<QueryResult<T>> {
    return this.run((pg) => runQuery<T>(pg, sql, params));
  }

  execute(sql: string, params?: readonly unknown[]): Promise<QueryResult<SqlRow>> {
    return this.run((pg) => runQuery<SqlRow>(pg, sql, params));
  }

  transaction<T>(fn: (tx: TransactionClient) => Promise<T>): Promise<T> {
    // Error dari fn diteruskan apa adanya; transaksi di-rollback oleh PGlite.
    return this.run((pg) => pg.transaction((tx: RawRunner) => fn(makeClient(tx))));
  }

  dump(): Promise<Uint8Array> {
    return this.run(async (pg) => {
      const blob = await pg.dumpDataDir("gzip", true);
      return new Uint8Array(await blob.arrayBuffer());
    });
  }

  schemaVersion(): Promise<number> {
    return this.run((pg) => readInstalledVersion(pg));
  }

  async health(): Promise<HealthReport> {
    const stopped: HealthReport = {
      status: "stopped",
      dataDir: this.dataDir,
      schemaVersion: null,
      appTableCount: null,
      vectorVersion: null,
      queueDepth: this.queue.depth,
      uptimeMs: null,
    };
    if (this.state !== "running") return stopped;
    try {
      return await this.run(async (pg) => {
        await pg.query("SELECT 1");
        const vectorVersion = await readVectorVersion(pg);
        const tables = await readAppTables(pg);
        const version = await readInstalledVersion(pg);
        return {
          status: "ok",
          dataDir: this.dataDir,
          schemaVersion: version,
          appTableCount: tables.length,
          vectorVersion,
          queueDepth: this.queue.depth,
          uptimeMs: this.startedAt === null ? null : Date.now() - this.startedAt,
        } satisfies HealthReport;
      });
    } catch (error) {
      if (error instanceof CrmDatabaseError && error.code === "not_running") return stopped;
      return {
        ...stopped,
        status: "error",
        uptimeMs: this.startedAt === null ? null : Date.now() - this.startedAt,
        message: errorMessage(error),
      };
    }
  }

  client(name: string): CrmDatabaseClient {
    return {
      name,
      query: <T>(sql: string, params?: readonly unknown[]) => this.query<T>(sql, params),
      execute: (sql: string, params?: readonly unknown[]) => this.execute(sql, params),
      transaction: <T>(fn: (tx: TransactionClient) => Promise<T>) => this.transaction<T>(fn),
    };
  }
}

export function createCrmDatabase(options: CrmDatabaseOptions): CrmDatabase {
  return new CrmDatabaseImpl(options);
}
