/**
 * Fake WAHA gateway for the CRM WhatsApp contract proof. It implements only
 * the WAHA shapes the main process client uses, on synthetic data. It is
 * started through the real loopback launcher, so its listen call with no
 * host also proves the launcher forces 127.0.0.1.
 *
 * Usage: bun scripts/crm-whatsapp-fake-gateway.ts (env WHATSAPP_API_PORT,
 * WAHA_API_KEY). Test-only endpoints live under /__test/.
 */
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";

const port = Number(process.env.WHATSAPP_API_PORT ?? "0");
const apiKey = process.env.WAHA_API_KEY ?? "";

interface FakeSession {
  name: string;
  status: string;
  paired: boolean;
  qrVersion: number;
  webhookUrl: string | null;
  webhookHeaders: Record<string, string>;
}

const sessions = new Map<string, FakeSession>();
const sent: Array<{ chatId: string; text: string }> = [];
interface FakeMessage {
  id: string;
  from: string;
  body: string;
  timestamp: number;
  fromMe: boolean;
}
const messages: FakeMessage[] = [];

// Deliberate: the contract proof checks this line reaches the service log
// with the key redacted.
process.stdout.write(`fake waha starting with WAHA_API_KEY=${apiKey}\n`);

function reply(response: ServerResponse, status: number, body: unknown): void {
  response.writeHead(status, { "content-type": "application/json" });
  response.end(JSON.stringify(body));
}

interface JsonRecord {
  readonly [key: string]: unknown;
}

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

async function readJson(request: IncomingMessage): Promise<JsonRecord> {
  const chunks: Buffer[] = [];
  for await (const chunk of request) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  try {
    const parsed = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    return isRecord(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

// Test switch that simulates a disconnected gateway. While it is on, every
// API path fails and only the ping answers.
let broken = false;

const server = createServer((request, response) => {
  void handle(request, response);
});

async function handle(request: IncomingMessage, response: ServerResponse): Promise<void> {
  const url = new URL(request.url ?? "/", "http://127.0.0.1");
  const path = url.pathname;
  if (path === "/ping") return reply(response, 200, { message: "pong" });
  if (path === "/__test/break" && request.method === "POST") {
    const body = await readJson(request);
    broken = body.on === true;
    return reply(response, 200, { broken });
  }
  if (broken && path.startsWith("/api/")) return reply(response, 500, { error: "gateway broken" });
  if (path === "/__test/sent") return reply(response, 200, sent);
  if (path === "/__test/incoming" && request.method === "POST") {
    const body = await readJson(request);
    const message = {
      id: `in-${messages.length + 1}`,
      from: typeof body.from === "string" ? body.from : "6281200000001@c.us",
      body: typeof body.body === "string" ? body.body : "halo",
      timestamp: 1_700_000_000,
      fromMe: false,
    };
    messages.push(message);
    const session = [...sessions.values()][0];
    let webhookStatus = 0;
    if (session?.webhookUrl) {
      const hook = await fetch(session.webhookUrl, {
        method: "POST",
        headers: { "content-type": "application/json", ...session.webhookHeaders },
        body: JSON.stringify({ event: "message", session: session.name, payload: message }),
      }).catch(() => null);
      webhookStatus = hook?.status ?? 0;
    }
    return reply(response, 200, { webhookStatus });
  }
  if (path === "/__test/session" && request.method === "POST") {
    const body = await readJson(request);
    const session = [...sessions.values()][0];
    if (!session) return reply(response, 404, { error: "no session" });
    if (typeof body.status === "string") session.status = body.status;
    if (typeof body.paired === "boolean") session.paired = body.paired;
    if (body.rotateQr === true) session.qrVersion += 1;
    return reply(response, 200, { name: session.name, status: session.status, paired: session.paired });
  }
  if (path === "/__test/contains-secret" && request.method === "POST") {
    const body = await readJson(request);
    const text = typeof body.text === "string" ? body.text : "";
    const secrets = [apiKey, ...[...sessions.values()].flatMap((session) => Object.values(session.webhookHeaders))];
    return reply(response, 200, { contains: secrets.some((secret) => secret.length > 0 && text.includes(secret)) });
  }
  // Dashboard and Swagger stay off, as configured for the real sidecar.
  if (path === "/" || path.startsWith("/dashboard")) return reply(response, 404, { error: "not found" });
  if (request.headers["x-api-key"] !== apiKey) return reply(response, 401, { error: "unauthorized" });
  if (path === "/health") return reply(response, 200, { status: "ok" });
  if (path === "/api/sessions" && request.method === "GET") {
    return reply(
      response,
      200,
      [...sessions.values()].map((session) => ({ name: session.name, status: session.status })),
    );
  }
  if (path === "/api/sessions" && request.method === "POST") {
    const body = await readJson(request);
    const name = typeof body.name === "string" ? body.name : "default";
    const config = isRecord(body.config) ? body.config : {};
    const webhooks = Array.isArray(config.webhooks) ? config.webhooks.filter(isRecord) : [];
    const first = webhooks[0];
    const headers: Record<string, string> = {};
    if (first && Array.isArray(first.customHeaders)) {
      for (const header of first.customHeaders.filter(isRecord)) {
        if (typeof header.name === "string" && typeof header.value === "string") headers[header.name] = header.value;
      }
    }
    const existing = sessions.get(name);
    const session: FakeSession = {
      name,
      status: existing?.paired ? "WORKING" : "SCAN_QR_CODE",
      paired: existing?.paired ?? false,
      qrVersion: existing?.qrVersion ?? 1,
      webhookUrl: first && typeof first.url === "string" ? first.url : null,
      webhookHeaders: headers,
    };
    sessions.set(name, session);
    return reply(response, 201, { name: session.name, status: session.status });
  }
  const sessionMatch = /^\/api\/sessions\/([^/]+)$/u.exec(path);
  if (sessionMatch && request.method === "GET") {
    const session = sessions.get(decodeURIComponent(sessionMatch[1] ?? ""));
    if (!session) return reply(response, 404, { error: "session not found" });
    return reply(response, 200, { name: session.name, status: session.status });
  }
  const actionMatch = /^\/api\/sessions\/([^/]+)\/(start|stop|logout)$/u.exec(path);
  if (actionMatch && request.method === "POST") {
    const session = sessions.get(decodeURIComponent(actionMatch[1] ?? ""));
    if (!session) return reply(response, 404, { error: "session not found" });
    const action = actionMatch[2];
    if (action === "start") session.status = session.paired ? "WORKING" : "SCAN_QR_CODE";
    if (action === "stop") session.status = "STOPPED";
    if (action === "logout") {
      session.paired = false;
      session.status = "STOPPED";
    }
    return reply(response, 200, { name: session.name, status: session.status });
  }
  if (sessionMatch && request.method === "DELETE") {
    const name = decodeURIComponent(sessionMatch[1] ?? "");
    if (!sessions.delete(name)) return reply(response, 404, { error: "session not found" });
    return reply(response, 200, { name, status: "STOPPED" });
  }
  const qrMatch = /^\/api\/([^/]+)\/auth\/qr$/u.exec(path);
  if (qrMatch) {
    const session = sessions.get(decodeURIComponent(qrMatch[1] ?? ""));
    if (!session) return reply(response, 404, { error: "no session" });
    const value = session.qrVersion <= 1 ? "FAKE-QR-PAYLOAD" : `FAKE-QR-PAYLOAD-${session.qrVersion}`;
    return reply(response, 200, { value });
  }
  if (path === "/api/sendText" && request.method === "POST") {
    const body = await readJson(request);
    const chatId = typeof body.chatId === "string" ? body.chatId : "";
    const text = typeof body.text === "string" ? body.text : "";
    sent.push({ chatId, text });
    messages.push({ id: `out-${sent.length}`, from: "me@c.us", body: text, timestamp: 1_700_000_100, fromMe: true });
    return reply(response, 201, { id: `out-${sent.length}` });
  }
  const groupsMatch = /^\/api\/([^/]+)\/groups$/u.exec(path);
  if (groupsMatch) {
    return reply(response, 200, [
      { id: "120363000000000001@g.us", name: "Grup Uji Satu", participantsCount: 3 },
      { id: "120363000000000002@g.us", name: "Grup Uji Dua", participants: [{ id: "6281200000001@c.us" }] },
    ]);
  }
  const participantsMatch = /^\/api\/([^/]+)\/groups\/([^/]+)\/participants$/u.exec(path);
  if (participantsMatch) {
    return reply(response, 200, [
      { id: "6281200000001@c.us", role: "admin" },
      { id: "6281200000002@c.us", role: "participant" },
      { id: "6281200000003@c.us", isAdmin: true },
    ]);
  }
  const messagesMatch = /^\/api\/([^/]+)\/chats\/([^/]+)\/messages$/u.exec(path);
  if (messagesMatch) return reply(response, 200, messages);
  return reply(response, 404, { error: "not found" });
}

// No host on purpose: the launcher must force loopback.
server.listen(port, () => {
  process.stdout.write(`fake waha listening ${JSON.stringify(server.address())}\n`);
});
