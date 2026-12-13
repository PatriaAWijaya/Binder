// CRM migration: types, error class, and pg_dump parser.
// The parser reads plain SQL dumps made by pg_dump.
// It accepts COPY and INSERT data and skips known DDL statements.
// Any other statement is rejected. Part 2 adds the migration class below.

import { chmod, mkdir, readFile, rename, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { CrmMigrationCounts, CrmMigrationReason, CrmMigrationStatus } from "@openbot/contracts/ipc";
import {
  APP_TABLES,
  type CrmDatabase,
  DATA_TABLES,
  type SqlRow,
  type TransactionClient,
} from "../../plugins/crm-studio/foundation/database/src/index";

export interface DumpTable {
  columns: string[];
  rows: Array<SqlRow>;
}

export class CrmMigrationError extends Error {
  readonly reason: CrmMigrationReason;
  constructor(reason: CrmMigrationReason, message: string) {
    super(message);
    this.name = "CrmMigrationError";
    this.reason = reason;
  }
}

function fail(reason: CrmMigrationReason, message: string = reason): never {
  throw new CrmMigrationError(reason, message);
}

const APP_SET: ReadonlySet<string> = new Set<string>(APP_TABLES);
const COLUMN_RE = /^[a-z_][a-z0-9_]*$/;

const COPY_RE =
  /^COPY\s+(?:(?:public|"public")\s*\.\s*)?("(?:[^"]|"")+"|[A-Za-z_][A-Za-z0-9_]*)\s*\(([^)]*)\)\s+FROM\s+stdin\s*;$/i;

const IGNORED_RE = new RegExp(
  [
    "^(?:SET|BEGIN|COMMIT|GRANT|REVOKE)\\b",
    "^SELECT\\s+pg_catalog\\.set_config\\s*\\(",
    "^CREATE\\s+(?:OR\\s+REPLACE\\s+)?(?:EXTENSION|TABLE|UNIQUE\\s+INDEX|INDEX|SEQUENCE|TYPE|FUNCTION|TRIGGER|VIEW)\\b",
    "^ALTER\\s+(?:TABLE|SEQUENCE|INDEX)\\b",
    "^COMMENT\\s+ON\\b",
    "^DROP\\s+(?:TABLE|INDEX)\\b",
  ].join("|"),
  "i",
);

const SIMPLE_ESCAPES: ReadonlyMap<string, string> = new Map([
  ["n", "\n"],
  ["t", "\t"],
  ["r", "\r"],
  ["b", "\b"],
  ["f", "\f"],
  ["v", "\v"],
]);

function takeDigits(s: string, i: number, max: number, re: RegExp): string {
  let j = i;
  while (j < s.length && j - i < max && re.test(s.charAt(j))) j++;
  return s.slice(i, j);
}

// Reads one backslash escape. Index i points at the char after the backslash.
function readEscape(s: string, i: number): [string, number] {
  if (i >= s.length) fail("invalid-dump", "Dangling backslash");
  const ch = s.charAt(i);
  const simple = SIMPLE_ESCAPES.get(ch);
  if (simple !== undefined) return [simple, i + 1];
  if (ch === "x") {
    const hex = takeDigits(s, i + 1, 2, /[0-9a-fA-F]/);
    if (hex !== "") return [String.fromCharCode(parseInt(hex, 16)), i + 1 + hex.length];
    return ["x", i + 1];
  }
  if (ch >= "0" && ch <= "7") {
    const oct = takeDigits(s, i, 3, /[0-7]/);
    return [String.fromCharCode(parseInt(oct, 8)), i + oct.length];
  }
  return [ch, i + 1];
}

function copyValue(field: string): string | null {
  if (field === "\\N") return null;
  if (!field.includes("\\")) return field;
  let out = "";
  let i = 0;
  while (i < field.length) {
    const ch = field.charAt(i);
    if (ch === "\\") {
      const [text, next] = readEscape(field, i + 1);
      out += text;
      i = next;
    } else {
      out += ch;
      i++;
    }
  }
  return out;
}

function parseIdent(raw: string): string {
  if (raw.length >= 2 && raw.startsWith('"') && raw.endsWith('"')) {
    return raw.slice(1, -1).replace(/""/g, '"');
  }
  return raw.toLowerCase();
}

function parseColumns(list: string): string[] {
  return list.split(",").map((part) => {
    const name = parseIdent(part.trim());
    if (!COLUMN_RE.test(name)) fail("unsupported-dump", "Unsupported column name");
    return name;
  });
}

function toRow(columns: string[], values: DumpValue[]): SqlRow {
  return Object.fromEntries(columns.map((c, i): [string, unknown] => [c, values[i]]));
}

function sink(tables: Map<string, DumpTable>, name: string, columns: string[]): DumpTable {
  if (!APP_SET.has(name)) fail("unsupported-dump", `Unknown table: ${name}`);
  if (columns.length === 0 || new Set(columns).size !== columns.length) {
    fail("unsupported-dump", `Bad column list for ${name}`);
  }
  const prev = tables.get(name);
  if (!prev) {
    const created: DumpTable = { columns, rows: [] };
    tables.set(name, created);
    return created;
  }
  if (prev.columns.length !== columns.length || prev.columns.some((c, i) => c !== columns[i])) {
    fail("unsupported-dump", `Column lists differ for ${name}`);
  }
  return prev;
}

// ---- Statement scanner ----

interface ScanState {
  mode: "none" | "single" | "double" | "dollar";
  esc: boolean;
  tag: string;
}

// Finds a semicolon outside quotes. Text excludes a trailing line comment.
function scan(s: string, st: ScanState): { semi: number; text: string } {
  for (let i = 0; i < s.length; i++) {
    const ch = s.charAt(i);
    if (st.mode === "single") {
      if (ch === "\\" && st.esc) {
        i++;
      } else if (ch === "'") {
        if (s.charAt(i + 1) === "'") i++;
        else st.mode = "none";
      }
    } else if (st.mode === "double") {
      if (ch === '"') st.mode = "none";
    } else if (st.mode === "dollar") {
      if (s.startsWith(st.tag, i)) {
        i += st.tag.length - 1;
        st.mode = "none";
      }
    } else if (ch === ";") {
      return { semi: i, text: s.slice(0, i + 1) };
    } else if (ch === "-" && s.charAt(i + 1) === "-") {
      return { semi: -1, text: s.slice(0, i) };
    } else if (ch === "'") {
      st.mode = "single";
      st.esc = /[eE]/.test(s.charAt(i - 1)) && !/[A-Za-z0-9_$]/.test(s.charAt(i - 2));
    } else if (ch === '"') {
      st.mode = "double";
    } else if (ch === "$" && !/[A-Za-z0-9_$]/.test(s.charAt(i - 1))) {
      const tag = /^\$(?:[A-Za-z_][A-Za-z0-9_]*)?\$/.exec(s.slice(i))?.[0];
      if (tag) {
        st.mode = "dollar";
        st.tag = tag;
        i += tag.length - 1;
      }
    }
  }
  return { semi: -1, text: s };
}

// ---- INSERT parser ----

interface Cursor {
  s: string;
  i: number;
}

function eat(c: Cursor, re: RegExp): string[] | null {
  re.lastIndex = c.i;
  const m = re.exec(c.s);
  if (!m) return null;
  c.i = re.lastIndex;
  return Array.from(m);
}

function readString(c: Cursor, esc: boolean): string {
  const s = c.s;
  let out = "";
  while (c.i < s.length) {
    const ch = s.charAt(c.i);
    if (ch === "'") {
      if (s.charAt(c.i + 1) === "'") {
        out += "'";
        c.i += 2;
      } else {
        c.i++;
        return out;
      }
    } else if (esc && ch === "\\") {
      const [text, next] = readEscape(s, c.i + 1);
      out += text;
      c.i = next;
    } else {
      out += ch;
      c.i++;
    }
  }
  return fail("invalid-dump", "Unterminated string");
}

type DumpValue = string | boolean | null;

function parseValue(c: Cursor): DumpValue {
  let value: DumpValue;
  if (eat(c, /[Ee]'/y)) {
    value = readString(c, true);
  } else if (eat(c, /'/y)) {
    value = readString(c, false);
  } else {
    const num = eat(c, /[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/y);
    if (num) {
      value = num[0] ?? "";
    } else if (eat(c, /true\b/iy)) {
      value = true;
    } else if (eat(c, /false\b/iy)) {
      value = false;
    } else if (eat(c, /null\b/iy)) {
      value = null;
    } else {
      return fail("unsupported-dump", "Unsupported value in INSERT");
    }
  }
  eat(c, /\s*::\s*[A-Za-z_][A-Za-z0-9_ ]*(?:\(\s*\d+(?:\s*,\s*\d+)?\s*\))?(?:\[\])*/y);
  return value;
}

const INSERT_RE =
  /INSERT\s+INTO\s+(?:(?:public|"public")\s*\.\s*)?("(?:[^"]|"")+"|[A-Za-z_][A-Za-z0-9_]*)\s*\(([^)]*)\)\s*VALUES\s*/iy;

function parseInsert(stmt: string, tables: Map<string, DumpTable>): void {
  const c: Cursor = { s: stmt, i: 0 };
  const m = eat(c, INSERT_RE);
  if (!m) fail("unsupported-dump", "Unsupported INSERT form");
  const columns = parseColumns(m[2] ?? "");
  const table = sink(tables, parseIdent(m[1] ?? ""), columns);
  for (;;) {
    if (!eat(c, /\(\s*/y)) fail("unsupported-dump", "Expected VALUES tuple");
    const values: DumpValue[] = [];
    for (;;) {
      values.push(parseValue(c));
      eat(c, /\s*/y);
      if (eat(c, /,\s*/y)) continue;
      if (eat(c, /\)\s*/y)) break;
      fail("unsupported-dump", "Malformed VALUES tuple");
    }
    if (values.length !== columns.length) fail("invalid-dump", "INSERT width mismatch");
    table.rows.push(toRow(columns, values));
    if (eat(c, /,\s*/y)) continue;
    if (eat(c, /;\s*$/y)) return;
    fail("unsupported-dump", "Unsupported INSERT form");
  }
}

function parseCopy(m: RegExpExecArray, lines: string[], start: number, tables: Map<string, DumpTable>): number {
  const columns = parseColumns(m[2] ?? "");
  const table = sink(tables, parseIdent(m[1] ?? ""), columns);
  let i = start;
  for (; i < lines.length; i++) {
    const line = lines[i] ?? "";
    if (line === "\\.") return i + 1;
    const fields = line.split("\t");
    if (fields.length !== columns.length) fail("invalid-dump", "COPY row width mismatch");
    table.rows.push(toRow(columns, fields.map(copyValue)));
  }
  return fail("invalid-dump", "Unterminated COPY block");
}

export function parsePgDump(text: string): Map<string, DumpTable> {
  const tables = new Map<string, DumpTable>();
  const lines = text.split(/\r?\n/);
  let buf = "";
  let st: ScanState = { mode: "none", esc: false, tag: "" };
  let i = 0;
  const handle = (stmt: string): void => {
    const s = stmt.trim();
    if (s === "" || s === ";") return;
    if (/^INSERT\b/i.test(s)) parseInsert(s, tables);
    else if (!IGNORED_RE.test(s)) fail("unsupported-dump", "Unsupported statement");
  };
  while (i < lines.length) {
    const line = lines[i] ?? "";
    i++;
    if (buf === "") {
      if (line.trim() === "" || line.startsWith("--")) continue;
      if (/^\\(restrict|unrestrict)\b/.test(line.trim())) continue;
      const m = COPY_RE.exec(line.trim());
      if (m) {
        i = parseCopy(m, lines, i, tables);
        continue;
      }
    }
    let rest = line;
    for (;;) {
      const r = scan(rest, st);
      if (r.semi < 0) {
        buf += `${r.text}\n`;
        break;
      }
      handle(buf + r.text);
      buf = "";
      st = { mode: "none", esc: false, tag: "" };
      rest = rest.slice(r.semi + 1);
      if (rest.trim() === "") break;
    }
    if (buf.trim() === "") buf = "";
  }
  if (buf.trim() !== "" || st.mode !== "none") fail("invalid-dump", "Unterminated statement");
  // The scrape consent and the send gate never travel with a dump. Old
  // dumps from before payment applications or scheduled posts still
  // import: those tables read as empty. A consent table in a new dump
  // is read and ignored, so local consent keeps its own value.
  for (const t of DATA_TABLES) {
    if (t !== "pengajuan_pembayaran" && t !== "jadwal_posting" && !tables.has(t)) {
      fail("unsupported-dump", `Missing table: ${t}`);
    }
  }
  return tables;
}

const INSERT_ORDER: readonly string[] = [
  "segments",
  "akun_operator",
  "pengirim",
  "enrichment_presets",
  "leads",
  "campaigns",
  "campaign_media",
  "lead_stages",
  "lead_segments",
  "messages",
  "memories",
  "scrape_jobs",
  "mode_lead_ai",
  "balasan_ai",
  "closing",
  "pemicu_panggilan",
  "antrean_balasan",
  "panggilan_suara",
  "pengajuan_pembayaran",
  "jadwal_posting",
];

interface SnapshotFile {
  version: 1;
  createdAt: string;
  counts: CrmMigrationCounts;
  tables: Record<string, DumpTable>;
}

function isRecord(v: unknown): v is SqlRow {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function validColumn(name: string): boolean {
  COLUMN_RE.lastIndex = 0;
  return COLUMN_RE.test(name);
}

function quoteIdent(name: string): string {
  return `"${name.replace(/"/g, '""')}"`;
}

function rowsOf(tables: Map<string, DumpTable>, name: string): DumpTable["rows"] {
  return tables.get(name)?.rows ?? [];
}

function heldIds(tables: Map<string, DumpTable>): string[] {
  const ids = new Set<string>();
  const add = (row: SqlRow): void => {
    const id = typeof row.id === "string" ? row.id : row.lead_id;
    if (typeof id === "string" && id.length > 0) ids.add(id);
  };
  const mentions = (v: unknown): boolean => typeof v === "string" && v.toLowerCase().includes("tertahan");
  for (const row of rowsOf(tables, "leads")) {
    const t = row.tertahan;
    if (t === true || t === "t" || t === 1 || t === "1") {
      if (typeof row.id === "string") ids.add(row.id);
    }
  }
  for (const row of rowsOf(tables, "mode_lead_ai")) {
    if (row.mode === "manusia_saja" && mentions(row.alasan) && typeof row.lead_id === "string") add(row);
  }
  for (const row of rowsOf(tables, "lead_stages")) {
    if (mentions(row.alasan) && typeof row.lead_id === "string") add(row);
  }
  return [...ids];
}

function expectedSent(tables: Map<string, DumpTable>): number {
  return rowsOf(tables, "messages").filter((r) => r.arah === "keluar" && r.status === "terkirim").length;
}

function expectedEmbeddings(tables: Map<string, DumpTable>): number {
  return rowsOf(tables, "leads").filter((r) => {
    const e = r.embedding;
    return e !== null && e !== undefined && e !== "";
  }).length;
}

async function readCounts(tx: TransactionClient): Promise<CrmMigrationCounts> {
  const res = await tx.query<{
    leads: number;
    segments: number;
    lead_segments: number;
    sent: number;
    pilot: number;
    held: number;
    tables: number;
  }>(
    `SELECT
      (SELECT count(*) FROM leads)::int AS leads,
      (SELECT count(*) FROM segments)::int AS segments,
      (SELECT count(*) FROM lead_segments)::int AS lead_segments,
      (SELECT count(*) FROM messages WHERE arah = 'keluar' AND status = 'terkirim')::int AS sent,
      (SELECT count(*) FROM leads l WHERE l.latitude IS NOT NULL AND l.longitude IS NOT NULL
        AND EXISTS (SELECT 1 FROM lead_segments ls JOIN segments s ON s.id = ls.segment_id
          WHERE ls.lead_id = l.id AND (s.nama ILIKE '%pilot%' OR s.nama = 'Resto Surabaya — Cold')))::int AS pilot,
      (SELECT count(*) FROM leads WHERE tertahan)::int AS held,
      (SELECT count(*) FROM pg_tables WHERE schemaname = 'public' AND tablename = ANY($1))::int AS tables`,
    [[...APP_TABLES]],
  );
  const r = res.rows[0];
  if (!r) fail("verification-failed", "Counts unavailable");
  return {
    leads: r.leads,
    segments: r.segments,
    leadSegments: r.lead_segments,
    sent: r.sent,
    pilotCoordinates: r.pilot,
    held: r.held,
    tables: r.tables,
  };
}

async function replaceAll(tx: TransactionClient, tables: Map<string, DumpTable>): Promise<CrmMigrationCounts> {
  const schemaRes = await tx.query<{ table_name: string; column_name: string }>(
    "SELECT table_name, column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = ANY($1)",
    [[...INSERT_ORDER]],
  );
  const schema = new Map<string, Set<string>>();
  for (const r of schemaRes.rows) {
    const set = schema.get(r.table_name) ?? new Set<string>();
    set.add(r.column_name);
    schema.set(r.table_name, set);
  }
  for (const name of INSERT_ORDER) {
    if (!schema.has(name)) fail("verification-failed", `Missing table ${name}`);
  }
  for (const [name, table] of tables) {
    const known = schema.get(name);
    if (!known) continue;
    for (const col of table.columns) {
      if (!validColumn(col) || !known.has(col)) fail("unsupported-dump", `Unsupported column ${name}.${col}`);
    }
  }

  await tx.execute(`TRUNCATE ${INSERT_ORDER.map(quoteIdent).join(", ")} CASCADE`);

  const blokirPairs: Array<{ id: string; blokir_asal_id: string }> = [];
  for (const name of INSERT_ORDER) {
    const table = tables.get(name);
    if (!table || table.columns.length === 0 || table.rows.length === 0) continue;
    const cols = table.columns.map(quoteIdent).join(", ");
    const sql = `INSERT INTO ${quoteIdent(name)} (${cols}) SELECT ${cols} FROM jsonb_populate_recordset(null::${quoteIdent(name)}, $1::jsonb)`;
    const hasBlokir = name === "leads" && table.columns.includes("blokir_asal_id");
    for (let i = 0; i < table.rows.length; i += 200) {
      const chunk = table.rows.slice(i, i + 200).map((row) => {
        if (!hasBlokir) return row;
        if (typeof row.id === "string" && typeof row.blokir_asal_id === "string") {
          blokirPairs.push({ id: row.id, blokir_asal_id: row.blokir_asal_id });
        }
        return { ...row, blokir_asal_id: null };
      });
      await tx.execute(sql, [JSON.stringify(chunk)]);
    }
    if (hasBlokir) {
      for (let i = 0; i < blokirPairs.length; i += 200) {
        await tx.execute(
          `UPDATE leads SET blokir_asal_id = x.blokir_asal_id
           FROM jsonb_to_recordset($1::jsonb) AS x(id uuid, blokir_asal_id uuid)
           WHERE leads.id = x.id AND x.blokir_asal_id IS NOT NULL`,
          [JSON.stringify(blokirPairs.slice(i, i + 200))],
        );
      }
    }
  }

  for (const name of INSERT_ORDER) {
    const res = await tx.query<{ n: number }>(`SELECT count(*)::int AS n FROM ${quoteIdent(name)}`);
    const expected = rowsOf(tables, name).length;
    if (res.rows[0]?.n !== expected) fail("verification-failed", `Row count mismatch in ${name}`);
  }
  const check = await tx.query<{ sent: number; emb: number }>(
    `SELECT (SELECT count(*) FROM messages WHERE arah = 'keluar' AND status = 'terkirim')::int AS sent,
            (SELECT count(*) FROM leads WHERE embedding IS NOT NULL)::int AS emb`,
  );
  if (check.rows[0]?.sent !== expectedSent(tables)) fail("verification-failed", "Sent count mismatch");
  if (check.rows[0]?.emb !== expectedEmbeddings(tables)) fail("verification-failed", "Embedding count mismatch");

  const ids = heldIds(tables);
  if (ids.length > 0) {
    await tx.execute("UPDATE leads SET tertahan = true WHERE id = ANY($1::uuid[])", [ids]);
    await tx.execute(
      `INSERT INTO mode_lead_ai (lead_id, mode, alasan, diubah_waktu)
       SELECT t.id, $2::text, $3::text, now() FROM unnest($1::uuid[]) AS t(id)
       ON CONFLICT (lead_id) DO UPDATE SET mode = EXCLUDED.mode, alasan = EXCLUDED.alasan, diubah_waktu = EXCLUDED.diubah_waktu`,
      [ids, "manusia_saja", "tertahan menunggu perintah Patria"],
    );
  }
  const counts = await readCounts(tx);
  if (counts.held !== ids.length) fail("verification-failed", "Held count mismatch");
  return counts;
}

function validateSnapshot(value: unknown): SnapshotFile {
  if (!isRecord(value) || value.version !== 1 || typeof value.createdAt !== "string") {
    fail("invalid-dump", "Invalid snapshot");
  }
  const rawCounts = value.counts;
  if (!isRecord(rawCounts)) fail("invalid-dump", "Invalid snapshot counts");
  const num = (k: string): number => {
    const n = rawCounts[k];
    if (typeof n !== "number" || !Number.isInteger(n) || n < 0) fail("invalid-dump", `Invalid count ${k}`);
    return n;
  };
  const counts: CrmMigrationCounts = {
    leads: num("leads"),
    segments: num("segments"),
    leadSegments: num("leadSegments"),
    sent: num("sent"),
    pilotCoordinates: num("pilotCoordinates"),
    held: num("held"),
    tables: num("tables"),
  };
  const rawTables = value.tables;
  if (!isRecord(rawTables)) fail("invalid-dump", "Invalid snapshot tables");
  const tables: Record<string, DumpTable> = {};
  for (const name of DATA_TABLES) {
    const t = rawTables[name];
    // A snapshot from before schema v20 or v21 has no payment
    // applications or scheduled posts. It restores with those tables
    // empty, and its table count reads as the current count.
    if (t === undefined && (name === "pengajuan_pembayaran" || name === "jadwal_posting")) {
      tables[name] = { columns: [], rows: [] };
      counts.tables = APP_TABLES.length;
      continue;
    }
    if (!isRecord(t) || !Array.isArray(t.columns) || !Array.isArray(t.rows)) {
      fail("invalid-dump", `Invalid table ${name}`);
    }
    const columns: string[] = [];
    for (const c of t.columns) {
      if (typeof c !== "string" || !validColumn(c)) fail("invalid-dump", `Invalid column in ${name}`);
      columns.push(c);
    }
    const rows: Array<SqlRow> = [];
    for (const r of t.rows) {
      if (!isRecord(r)) fail("invalid-dump", `Invalid row in ${name}`);
      rows.push(r);
    }
    tables[name] = { columns, rows };
  }
  return { version: 1, createdAt: value.createdAt, counts, tables };
}

export interface CrmMigrationOptions {
  rootDir: string;
  openDatabase: () => Promise<{ database: CrmDatabase; close: () => Promise<void> }>;
  log?: (message: string) => void;
}

const MAX_DUMP_BYTES = 256 * 1024 * 1024;

function resultRows(result: unknown): SqlRow[] {
  const list = Array.isArray(result) ? result : isRecord(result) && Array.isArray(result.rows) ? result.rows : [];
  const out: SqlRow[] = [];
  for (const item of list) {
    if (isRecord(item)) out.push(item);
  }
  return out;
}

function sameCounts(a: CrmMigrationCounts, b: CrmMigrationCounts): boolean {
  const ea = Object.entries(a).sort(([x], [y]) => x.localeCompare(y));
  const eb = Object.entries(b).sort(([x], [y]) => x.localeCompare(y));
  return ea.length === 7 && eb.length === 7 && JSON.stringify(ea) === JSON.stringify(eb);
}

export class CrmMigration {
  private options: CrmMigrationOptions;
  private running = false;
  private last: CrmMigrationStatus | null = null;

  constructor(options: CrmMigrationOptions) {
    this.options = options;
  }

  private get snapshotPath(): string {
    return join(this.options.rootDir, "backups", "crm-migration-previous.json");
  }

  private async hasBackup(): Promise<boolean> {
    try {
      return (await stat(this.snapshotPath)).isFile();
    } catch {
      return false;
    }
  }

  async status(): Promise<CrmMigrationStatus> {
    const hasBackup = await this.hasBackup();
    if (this.running) return { state: "running", hasBackup, counts: null, reason: null };
    if (this.last) return { ...this.last, hasBackup };
    return { state: "idle", hasBackup, counts: null, reason: null };
  }

  private mapError(error: unknown, fallback: CrmMigrationReason): CrmMigrationReason {
    if (error instanceof CrmMigrationError) return error.reason;
    if (error instanceof Error) {
      const code = "code" in error ? error.code : undefined;
      if (code === "ENOSPC" || error.message.includes("no space left")) return "storage-full";
    }
    return fallback;
  }

  private async openOrFail(): Promise<{ database: CrmDatabase; close: () => Promise<void> }> {
    try {
      return await this.options.openDatabase();
    } catch (error) {
      const reason = this.mapError(error, "database-unavailable");
      return fail(reason);
    }
  }

  private async snapshotCurrent(database: CrmDatabase): Promise<void> {
    const tables: Record<string, DumpTable> = {};
    const counts = await database.transaction(async (tx) => {
      const current = await readCounts(tx);
      const colResult = await tx.query(
        "SELECT table_name, column_name FROM information_schema.columns WHERE table_schema = current_schema() ORDER BY table_name, ordinal_position",
      );
      const byTable = new Map<string, string[]>();
      for (const row of resultRows(colResult)) {
        const t = String(row.table_name);
        const list = byTable.get(t) ?? [];
        list.push(String(row.column_name));
        byTable.set(t, list);
      }
      for (const table of DATA_TABLES) {
        const quoted = `"${String(table).replace(/"/g, '""')}"`;
        const columns = byTable.get(String(table)) ?? [];
        const result = await tx.query(`SELECT * FROM ${quoted}`);
        const rows = resultRows(result);
        const cols = columns.length > 0 ? columns : rows[0] ? Object.keys(rows[0]) : [];
        tables[String(table)] = { columns: cols, rows };
      }
      return current;
    });
    try {
      await mkdir(join(this.options.rootDir, "backups"), { recursive: true, mode: 0o700 });
      const tmp = `${this.snapshotPath}.tmp`;
      const body = JSON.stringify({ version: 1, createdAt: new Date().toISOString(), counts, tables });
      await writeFile(tmp, body, { mode: 0o600 });
      await chmod(tmp, 0o600);
      await rename(tmp, this.snapshotPath);
    } catch (error) {
      fail(this.mapError(error, "unknown"));
    }
  }

  private async finish(
    state: "done" | "failed",
    counts: CrmMigrationCounts | null,
    reason: CrmMigrationReason | null,
  ): Promise<CrmMigrationStatus> {
    this.last = { state, hasBackup: await this.hasBackup(), counts, reason };
    return this.last;
  }

  async importDumpFile(filePath: string): Promise<CrmMigrationStatus> {
    if (this.running) return this.status();
    this.running = true;
    try {
      let info: Awaited<ReturnType<typeof stat>>;
      try {
        info = await stat(filePath);
      } catch {
        return fail("file-unreadable");
      }
      if (info.size > MAX_DUMP_BYTES) fail("unsupported-dump");
      let text: string;
      try {
        text = await readFile(filePath, "utf8");
      } catch {
        return fail("file-unreadable");
      }
      const tables = parsePgDump(text);
      const opened = await this.openOrFail();
      let counts: CrmMigrationCounts;
      try {
        await this.snapshotCurrent(opened.database);
        counts = await opened.database.transaction((tx) => replaceAll(tx, tables));
      } finally {
        await opened.close().catch(() => undefined);
      }
      const result = await this.finish("done", counts, null);
      this.options.log?.(`CRM import completed: ${JSON.stringify(counts)}`);
      return result;
    } catch (error) {
      const reason = this.mapError(error, "unknown");
      const result = await this.finish("failed", null, reason);
      this.options.log?.(`CRM import failed: ${reason}`);
      return result;
    } finally {
      this.running = false;
    }
  }

  async restorePrevious(): Promise<CrmMigrationStatus> {
    if (this.running) return this.status();
    if (!(await this.hasBackup())) return this.finish("failed", null, "no-backup");
    this.running = true;
    try {
      let raw: string;
      try {
        raw = await readFile(this.snapshotPath, "utf8");
      } catch {
        return fail("file-unreadable");
      }
      let parsed: unknown;
      try {
        parsed = JSON.parse(raw);
      } catch {
        return fail("invalid-dump");
      }
      const snapshot = validateSnapshot(parsed);
      const tables = new Map(Object.entries(snapshot.tables));
      const opened = await this.openOrFail();
      let counts: CrmMigrationCounts;
      try {
        counts = await opened.database.transaction(async (tx) => {
          const restored = await replaceAll(tx, tables);
          if (!sameCounts(restored, snapshot.counts)) fail("verification-failed");
          return restored;
        });
      } finally {
        await opened.close().catch(() => undefined);
      }
      const result = await this.finish("done", counts, null);
      this.options.log?.(`CRM restore completed: ${JSON.stringify(counts)}`);
      return result;
    } catch (error) {
      const reason = this.mapError(error, "unknown");
      const result = await this.finish("failed", null, reason);
      this.options.log?.(`CRM restore failed: ${reason}`);
      return result;
    } finally {
      this.running = false;
    }
  }
}
