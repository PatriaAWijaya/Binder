// The bundled CRM child service host. One role: `crm-studio-ui`.
// The worker and the six MCP plugins are Python sidecars. The main process forks it with
// Electron utilityProcess in the app and with a plain child process in tests.
//
// The first stdin line is the config JSON from the main process. It carries
// the database gateway port and this child's own gateway token, so the token
// never sits in the environment. The service port arrives in
// BINDER_SERVICE_PORT from the supervisor. Every role binds 127.0.0.1 only,
// answers a real /health request, and reaches the database only through the
// gateway. No role opens the PGlite files.
//
// Scope in this stage, stated plainly: channel sending belongs to the main
// process guard. The Studio page shows live counts from the database. The
// full Studio surface lives inside the app.

import { createServer, type ServerResponse } from "node:http";

type Role = "crm-studio-ui";

interface HostConfig {
  role: Role;
  gatewayPort: number;
  gatewayToken: string;
  studioText?: {
    title: string;
    description: string;
    leads: string;
    campaigns: string;
    waiting: string;
    empty: string;
  };
}

interface Counts {
  leads: number;
  campaigns: number;
  waiting: number;
}

const port = Number(process.env.BINDER_SERVICE_PORT ?? "0");
if (!Number.isInteger(port) || port <= 0) {
  process.stderr.write("crm service host: BINDER_SERVICE_PORT is missing\n");
  process.exit(2);
}

let config: HostConfig | null = null;
let gatewayConnected = false;
let lastCounts: Counts | null = null;
let lastPollAt: number | null = null;

interface JsonRecord {
  readonly [key: string]: unknown;
}

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseConfig(value: unknown): HostConfig | null {
  if (!isRecord(value)) return null;
  if (value.role !== "crm-studio-ui") return null;
  if (typeof value.gatewayPort !== "number" || typeof value.gatewayToken !== "string") return null;
  const text = isRecord(value.studioText) ? value.studioText : undefined;
  const studioText =
    text &&
    typeof text.title === "string" &&
    typeof text.description === "string" &&
    typeof text.leads === "string" &&
    typeof text.campaigns === "string" &&
    typeof text.waiting === "string" &&
    typeof text.empty === "string"
      ? {
          title: text.title,
          description: text.description,
          leads: text.leads,
          campaigns: text.campaigns,
          waiting: text.waiting,
          empty: text.empty,
        }
      : undefined;
  return { role: value.role, gatewayPort: value.gatewayPort, gatewayToken: value.gatewayToken, studioText };
}

function log(message: string): void {
  process.stdout.write(`${message}\n`);
}

async function gatewayPost(body: { version: 1; kind: string; sql?: string; params?: unknown[] }): Promise<JsonRecord> {
  if (!config) throw new Error("config missing");
  const response = await fetch(`http://127.0.0.1:${config.gatewayPort}/v1/database`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${config.gatewayToken}`,
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10_000),
  });
  const parsed = await response.json().catch(() => null);
  if (!response.ok || !isRecord(parsed) || parsed.ok !== true || !isRecord(parsed.result)) {
    throw new Error(`gateway answered ${response.status}`);
  }
  gatewayConnected = true;
  return parsed.result;
}

async function readCounts(): Promise<Counts> {
  const result = await gatewayPost({
    version: 1,
    kind: "query",
    sql:
      "SELECT (SELECT count(*)::int FROM leads) AS leads, " +
      "(SELECT count(*)::int FROM campaigns) AS campaigns, " +
      "(SELECT count(*)::int FROM antrean_balasan WHERE status = 'menunggu') AS waiting",
    params: [],
  });
  const rows = isRecord(result) && Array.isArray(result.rows) ? result.rows : [];
  const row = isRecord(rows[0]) ? rows[0] : {};
  lastCounts = {
    leads: Number(row.leads ?? 0),
    campaigns: Number(row.campaigns ?? 0),
    waiting: Number(row.waiting ?? 0),
  };
  lastPollAt = Date.now();
  return lastCounts;
}

async function pollOnce(): Promise<void> {
  try {
    await readCounts();
  } catch {
    gatewayConnected = false;
  }
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/gu, (char) => `&#${char.charCodeAt(0)};`);
}

async function studioPage(response: ServerResponse): Promise<void> {
  const text = config?.studioText ?? {
    title: "CRM Studio",
    description: "",
    leads: "Leads",
    campaigns: "Campaigns",
    waiting: "Waiting replies",
    empty: "",
  };
  let counts: Counts | null = null;
  try {
    counts = await readCounts();
  } catch {
    gatewayConnected = false;
  }
  const rows = counts
    ? `<dl><div><dt>${escapeHtml(text.leads)}</dt><dd>${counts.leads}</dd></div>` +
      `<div><dt>${escapeHtml(text.campaigns)}</dt><dd>${counts.campaigns}</dd></div>` +
      `<div><dt>${escapeHtml(text.waiting)}</dt><dd>${counts.waiting}</dd></div></dl>`
    : `<p>${escapeHtml(text.empty)}</p>`;
  const html =
    `<!doctype html><html lang="en"><head><meta charset="utf-8">` +
    `<meta name="viewport" content="width=device-width, initial-scale=1">` +
    `<title>${escapeHtml(text.title)}</title>` +
    `<style>body{font-family:system-ui,sans-serif;margin:40px;color:#1c1c1e}` +
    `h1{font-size:32px} p,dt,dd{font-size:16px} dl{display:flex;gap:32px} dt{color:#555} dd{font-size:28px;margin:4px 0}</style>` +
    `</head><body><h1>${escapeHtml(text.title)}</h1><p>${escapeHtml(text.description)}</p>${rows}</body></html>`;
  response.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" });
  response.end(html);
}

const server = createServer((request, response) => {
  void (async () => {
    if (request.headers.host !== `127.0.0.1:${port}` || request.headers.origin !== undefined) {
      response.writeHead(403, { "content-type": "application/json" });
      response.end(JSON.stringify({ ok: false }));
      return;
    }
    if (request.method === "GET" && request.url === "/health") {
      response.writeHead(200, { "content-type": "application/json", "cache-control": "no-store" });
      response.end(
        JSON.stringify({
          ok: true,
          service: config?.role ?? "starting",
          gateway: gatewayConnected ? "connected" : "waiting",
          counts: lastCounts,
          lastPollAt,
        }),
      );
      return;
    }
    if (config?.role === "crm-studio-ui" && request.method === "GET" && request.url === "/") {
      await studioPage(response);
      return;
    }
    response.writeHead(404, { "content-type": "application/json" });
    response.end(JSON.stringify({ ok: false }));
  })();
});

server.listen(port, "127.0.0.1", () => {
  log(`crm service host listening on 127.0.0.1:${port}`);
});

// The config line arrives on stdin. Until it does, /health answers with
// service "starting" and the supervisor health check keeps waiting, because
// it also requires the expected service name.
// In the packaged app the config arrives by utilityProcess message. In tests
// it arrives as the first stdin line. Either way it is read once.
process.parentPort?.on("message", (event) => {
  if (config) return;
  config = parseConfig(event.data);
  if (!config) {
    process.stderr.write("crm service host: config message is invalid\n");
    process.exit(2);
  }
  startPolling();
});

let stdinBuffer = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk: string) => {
  stdinBuffer += chunk;
  const newline = stdinBuffer.indexOf("\n");
  if (newline < 0 || config) return;
  try {
    const parsed = JSON.parse(stdinBuffer.slice(0, newline));
    config = parseConfig(parsed);
    if (!config) throw new Error("invalid config");
  } catch {
    process.stderr.write("crm service host: config line is not valid JSON\n");
    process.exit(2);
  }
  startPolling();
});

function startPolling(): void {
  if (!config) return;
  log(`${config.role} started`);
  // Fast retries until the gateway accepts, then the steady poll. The worker
  // starts before the gateway service, so its first polls answer 503.
  const schedule = (): void => {
    const delay = gatewayConnected ? 30_000 : 500;
    setTimeout(() => void pollOnce().then(schedule), delay).unref();
  };
  void pollOnce().then(schedule);
}

for (const signal of ["SIGTERM", "SIGINT"] as const) {
  process.on(signal, () => {
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 2_000).unref();
  });
}
