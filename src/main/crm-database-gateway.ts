// The local database gateway for bundled CRM child processes.
//
// PGlite serves one connection in the main process. Worker, Studio UI, and MCP
// children never open the PGlite files. They send one versioned request shape
// to this loopback endpoint, and the gateway forwards it to
// `database.client(name)` through the single serial queue.
//
// Trust rules: bind 127.0.0.1 only, one bearer token per child with its own
// scope, Host header must name this loopback endpoint, any Origin header is
// refused, no CORS, request and response caps, parameters never logged. SQL
// text is trusted only from bundled CRM code, never from renderer input: no
// IPC endpoint reaches this gateway.

import { timingSafeEqual } from "node:crypto";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { CrmDatabase, CrmDatabaseClient } from "../../plugins/crm-studio/foundation/database/src/index";

export type CrmDatabaseRequest =
  | { version: 1; kind: "health" }
  | { version: 1; kind: "query"; sql: string; params: unknown[] }
  | { version: 1; kind: "execute"; sql: string; params: unknown[] }
  | { version: 1; kind: "transaction"; statements: Array<{ sql: string; params: unknown[] }> };

/**
 * What one child token may do. Studio UI reads. The worker and the six MCP
 * plugins write. The Studio action token writes only the fixed Studio
 * action statements below, and it never leaves the main process.
 */
type CrmGatewayScope = "read" | "write" | "studio-write";

/** The only write statements the Studio action token may run. */
const STUDIO_WRITE_PREFIXES = [
  "INSERT INTO scrape_jobs",
  "UPDATE scrape_jobs",
  "INSERT INTO lead_stages",
  "UPDATE lead_stages",
  "INSERT INTO lead_segments",
  "DELETE FROM lead_segments",
  "UPDATE segments",
  "UPDATE messages",
  "UPDATE campaigns",
  "INSERT INTO scrape_consent",
  "UPDATE scrape_consent",
  "INSERT INTO jadwal_posting",
  "UPDATE jadwal_posting",
  "UPDATE gerbang_kirim",
] as const;

/**
 * Only the Studio action token may write the force scrape settings. The
 * worker and MCP tokens read them through queries. An agent must never
 * turn force scrape on for itself through a child token.
 */
const CONSENT_WRITE_RE = /\b(?:insert\s+into|update|delete\s+from)\s+scrape_consent\b/i;

function isStudioWrite(sql: string): boolean {
  const text = sql.trimStart();
  return STUDIO_WRITE_PREFIXES.some((prefix) => text.startsWith(prefix));
}

export interface CrmGatewayClientToken {
  name: string;
  token: string;
  scope: CrmGatewayScope;
}

const MAX_BODY_BYTES = 256 * 1024;
const MAX_STATEMENTS = 50;
const MAX_PARAMS = 200;
const MAX_SQL_CHARS = 64 * 1024;
const MAX_ROWS = 1_000;
const MAX_RESPONSE_BYTES = 2 * 1024 * 1024;
const REQUEST_TIMEOUT_MS = 30_000;
const MAX_AUTH_FAILURES_PER_MINUTE = 60;

interface GatewayClient {
  name: string;
  scope: CrmGatewayScope;
  client: CrmDatabaseClient;
}

export class CrmDatabaseGateway {
  readonly #database: CrmDatabase;
  readonly #tokens: CrmGatewayClientToken[];
  readonly #log: (message: string) => void;
  #server: Server | null = null;
  #port: number | null = null;
  #accepting = false;
  #authFailures: number[] = [];

  constructor(options: {
    database: CrmDatabase;
    tokens: CrmGatewayClientToken[];
    log?: (message: string) => void;
  }) {
    this.#database = options.database;
    this.#tokens = options.tokens;
    this.#log = options.log ?? (() => undefined);
  }

  get port(): number | null {
    return this.#port;
  }

  get accepting(): boolean {
    return this.#accepting;
  }

  /**
   * Binds the loopback socket early, before children spawn, so the real port is
   * known without a bind close reuse race. Requests answer 503 until the
   * crm-gateway service starts and calls `setAccepting(true)`.
   */
  async bind(): Promise<number> {
    if (this.#server && this.#port !== null) return this.#port;
    const server = createServer((request, response) => {
      void this.#handle(request, response);
    });
    server.requestTimeout = REQUEST_TIMEOUT_MS;
    server.headersTimeout = 10_000;
    await new Promise<void>((resolve, reject) => {
      server.once("error", reject);
      server.listen(0, "127.0.0.1", () => resolve());
    });
    const address = server.address();
    if (address === null || typeof address === "string") {
      server.close();
      throw new Error("CRM database gateway could not bind a loopback port");
    }
    this.#server = server;
    this.#port = address.port;
    return this.#port;
  }

  setAccepting(accepting: boolean): void {
    this.#accepting = accepting;
  }

  async close(): Promise<void> {
    this.#accepting = false;
    const server = this.#server;
    this.#server = null;
    this.#port = null;
    if (!server) return;
    server.closeAllConnections?.();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }

  #clientFor(request: IncomingMessage): GatewayClient | null {
    const header = request.headers.authorization;
    if (!header?.startsWith("Bearer ")) return null;
    const presented = Buffer.from(header.slice("Bearer ".length));
    for (const entry of this.#tokens) {
      const expected = Buffer.from(entry.token);
      if (presented.length === expected.length && timingSafeEqual(presented, expected)) {
        return { name: entry.name, scope: entry.scope, client: this.#database.client(entry.name) };
      }
    }
    return null;
  }

  async #handle(request: IncomingMessage, response: ServerResponse): Promise<void> {
    const send = (status: number, body: unknown): void => {
      const text = JSON.stringify(body);
      response.writeHead(status, { "content-type": "application/json", "cache-control": "no-store" });
      response.end(text);
    };
    try {
      // A web page must never reach this endpoint: no Origin, exact Host.
      if (request.headers.origin !== undefined) return send(403, { ok: false, error: "forbidden" });
      if (request.headers.host !== `127.0.0.1:${this.#port}`) return send(403, { ok: false, error: "forbidden" });
      if (request.method !== "POST" || request.url !== "/v1/database") {
        return send(404, { ok: false, error: "not_found" });
      }
      const client = this.#clientFor(request);
      if (!client) {
        const now = Date.now();
        this.#authFailures = this.#authFailures.filter((at) => now - at < 60_000);
        this.#authFailures.push(now);
        if (this.#authFailures.length > MAX_AUTH_FAILURES_PER_MINUTE) {
          return send(429, { ok: false, error: "rate_limited" });
        }
        return send(401, { ok: false, error: "unauthorized" });
      }
      if (!this.#accepting) return send(503, { ok: false, error: "gateway_not_started" });

      const raw = await readBody(request, MAX_BODY_BYTES);
      if (raw === null) return send(413, { ok: false, error: "request_too_large" });
      let parsed: unknown;
      try {
        parsed = JSON.parse(raw);
      } catch {
        return send(400, { ok: false, error: "invalid_json" });
      }
      const checked = checkRequest(parsed);
      if (!checked) return send(400, { ok: false, error: "invalid_request" });
      if (client.scope === "read" && (checked.kind === "execute" || checked.kind === "transaction")) {
        return send(403, { ok: false, error: "read_only" });
      }
      if (client.scope !== "studio-write") {
        const statements =
          checked.kind === "execute" ? [checked] : checked.kind === "transaction" ? checked.statements : [];
        if (statements.some((statement) => CONSENT_WRITE_RE.test(statement.sql))) {
          return send(403, { ok: false, error: "force_write_only" });
        }
      }
      if (client.scope === "studio-write") {
        const statements =
          checked.kind === "execute" ? [checked] : checked.kind === "transaction" ? checked.statements : [];
        if (statements.some((statement) => !isStudioWrite(statement.sql))) {
          return send(403, { ok: false, error: "studio_write_only" });
        }
      }

      const result = await this.#dispatch(client, checked);
      const text = JSON.stringify({ ok: true, result });
      if (Buffer.byteLength(text) > MAX_RESPONSE_BYTES) {
        return send(413, { ok: false, error: "response_too_large" });
      }
      response.writeHead(200, { "content-type": "application/json", "cache-control": "no-store" });
      response.end(text);
    } catch (error) {
      // The log line carries the kind only. SQL and parameters stay out of logs.
      this.#log(`crm gateway request failed: ${error instanceof Error ? error.name : "unknown"}`);
      if (!response.headersSent) send(500, { ok: false, error: "database_error" });
    }
  }

  async #dispatch(client: GatewayClient, request: CrmDatabaseRequest): Promise<unknown> {
    switch (request.kind) {
      case "health": {
        const health = await this.#database.health();
        return {
          status: health.status,
          schemaVersion: health.schemaVersion,
          appTableCount: health.appTableCount,
          vectorVersion: health.vectorVersion,
        };
      }
      case "query": {
        const result = await client.client.query(request.sql, request.params);
        if (result.rows.length > MAX_ROWS) throw new Error("row cap exceeded");
        return result;
      }
      case "execute": {
        const result = await client.client.execute(request.sql, request.params);
        if (result.rows.length > MAX_ROWS) throw new Error("row cap exceeded");
        return result;
      }
      case "transaction": {
        return client.client.transaction(async (tx) => {
          const results = [];
          for (const statement of request.statements) {
            const result = await tx.execute(statement.sql, statement.params);
            if (result.rows.length > MAX_ROWS) throw new Error("row cap exceeded");
            results.push(result);
          }
          return results;
        });
      }
    }
  }
}

function readBody(request: IncomingMessage, cap: number): Promise<string | null> {
  return new Promise((resolve) => {
    const chunks: Buffer[] = [];
    let size = 0;
    request.on("data", (chunk: Buffer) => {
      size += chunk.length;
      if (size > cap) {
        resolve(null);
        request.destroy();
        return;
      }
      chunks.push(chunk);
    });
    request.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    request.on("error", () => resolve(null));
  });
}

interface JsonRecord {
  readonly [key: string]: unknown;
}

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function checkStatement(value: unknown): { sql: string; params: unknown[] } | null {
  if (!isRecord(value)) return null;
  if (typeof value.sql !== "string" || value.sql.length === 0 || value.sql.length > MAX_SQL_CHARS) return null;
  if (!Array.isArray(value.params) || value.params.length > MAX_PARAMS) return null;
  return { sql: value.sql, params: value.params };
}

function checkRequest(value: unknown): CrmDatabaseRequest | null {
  if (!isRecord(value)) return null;
  if (value.version !== 1) return null;
  if (value.kind === "health") return { version: 1, kind: "health" };
  if (value.kind === "query" || value.kind === "execute") {
    const statement = checkStatement(value);
    return statement ? { version: 1, kind: value.kind, ...statement } : null;
  }
  if (value.kind === "transaction") {
    if (!Array.isArray(value.statements) || value.statements.length === 0) return null;
    if (value.statements.length > MAX_STATEMENTS) return null;
    const statements: Array<{ sql: string; params: unknown[] }> = [];
    for (const entry of value.statements) {
      const statement = checkStatement(entry);
      if (!statement) return null;
      statements.push(statement);
    }
    return { version: 1, kind: "transaction", statements };
  }
  return null;
}
