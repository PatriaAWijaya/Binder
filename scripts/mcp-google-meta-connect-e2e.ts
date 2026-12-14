// Mock OAuth end to end for the Google Workspace and Meta Ads connect pattern: the user's own
// OAuth client, no dynamic registration endpoint, PKCE, callback code, token exchange, and a read
// tool call, for each of the six Google services and Meta Ads. No real account is connected.
// `bun scripts/mcp-google-meta-connect-e2e.ts`. Writes .openbot-build/mcp-google-meta-connect-e2e/report.json.
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { resolve } from "node:path";
import type { McpServerConfig } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { GOOGLE_MCP_SCOPES } from "../src/backend/google-mcp-sign-in";
import { McpOAuth, type McpOAuthRecord } from "../src/backend/mcp-oauth-provider";
import { testMcpServer } from "../src/backend/mcp-probe";

const out = resolve(import.meta.dirname, "../.openbot-build/mcp-google-meta-connect-e2e");
const CLIENT_ID = "e2e-client.apps.googleusercontent.com";

interface Case {
  service: string;
  authorizationHost: string;
  scope: string;
  pkce: string;
  offlineAccess: boolean;
  toolCount: number;
  readTool: string;
  failures: string[];
}

function config(url: string, name: string): McpServerConfig {
  return {
    id: name,
    name,
    transport: "http",
    enabled: true,
    command: "",
    args: [],
    env: [],
    envPassthrough: [],
    workingDirectory: "",
    url,
    headers: [],
  };
}

async function main(): Promise<void> {
  await mkdir(out, { recursive: true });
  const tokenHits: Array<Record<string, string>> = [];
  const server = createServer(async (request, response) => {
    const address = server.address();
    assert.ok(address && typeof address === "object");
    const base = `http://127.0.0.1:${address.port}`;
    const url = new URL(request.url ?? "/", base);
    const json = (status: number, value: unknown) => {
      response.writeHead(status, { "content-type": "application/json" });
      response.end(JSON.stringify(value));
    };
    if (url.pathname.startsWith("/.well-known/oauth-protected-resource/")) {
      const resource = `${base}${url.pathname.replace("/.well-known/oauth-protected-resource", "")}`;
      return json(200, { resource, authorization_servers: [base] });
    }
    if (url.pathname === "/.well-known/oauth-authorization-server")
      // No registration_endpoint, as Google and Meta answer: the saved client must be used.
      return json(200, {
        issuer: base,
        authorization_endpoint: `${base}/authorize`,
        token_endpoint: `${base}/token`,
        response_types_supported: ["code"],
        code_challenge_methods_supported: ["S256"],
        token_endpoint_auth_methods_supported: ["client_secret_post"],
      });
    if (url.pathname === "/token" && request.method === "POST") {
      const body = Object.fromEntries(new URLSearchParams(await readBody(request)));
      tokenHits.push(body);
      if (body.client_id !== CLIENT_ID || body.client_secret !== "e2e-secret" || !body.code_verifier)
        return json(401, { error: "invalid_client" });
      return json(200, {
        access_token: "e2e-access",
        token_type: "Bearer",
        expires_in: 3600,
        refresh_token: "e2e-refresh",
        scope: body.scope ?? "",
      });
    }
    if (url.pathname.startsWith("/mcp/")) {
      if (request.headers.authorization !== "Bearer e2e-access") {
        response.writeHead(401, {
          "www-authenticate": `Bearer resource_metadata="${base}/.well-known/oauth-protected-resource${url.pathname}"`,
        });
        return response.end();
      }
      const raw = await readBody(request);
      if (!raw) return json(405, {});
      const rpc: { id?: number; method?: string; params?: { name?: string } } = JSON.parse(raw);
      const service = url.pathname.split("/")[2] ?? "service";
      if (rpc.method === "initialize")
        return json(200, {
          jsonrpc: "2.0",
          id: rpc.id,
          result: {
            protocolVersion: rpc.params ? "2025-03-26" : "2025-03-26",
            capabilities: { tools: {} },
            serverInfo: { name: service, version: "1.0.0" },
          },
        });
      if (rpc.method === "notifications/initialized") {
        response.writeHead(202);
        return response.end();
      }
      if (rpc.method === "tools/list")
        return json(200, {
          jsonrpc: "2.0",
          id: rpc.id,
          result: {
            tools: [
              {
                name: `read_${service}`,
                description: "Read mock data",
                inputSchema: { type: "object", properties: {} },
              },
            ],
          },
        });
      if (rpc.method === "tools/call")
        return json(200, {
          jsonrpc: "2.0",
          id: rpc.id,
          result: { content: [{ type: "text", text: `mock ${service} read ok` }] },
        });
      return json(200, { jsonrpc: "2.0", id: rpc.id, result: {} });
    }
    json(404, {});
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  const bound = server.address();
  assert.ok(bound && typeof bound === "object");
  const port = bound.port;
  const base = `http://127.0.0.1:${port}`;

  const services: Array<{ name: string; scope: string }> = [
    ...Object.entries(GOOGLE_MCP_SCOPES).map(([url, scope]) => ({
      name: new URL(url).hostname.split("mcp")[0] ?? url,
      scope,
    })),
    { name: "meta-ads", scope: "ads_read ads_management" },
  ];
  const cases: Case[] = [];
  try {
    // Fan-out: one saved Google client lands on all six Google records with each scope.
    const fanRecords = new Map<string, McpOAuthRecord>();
    const fanOAuth = new McpOAuth({
      storage: memoryStorage(fanRecords),
      openExternal: async () => undefined,
      redirectUrl: "http://127.0.0.1:28417/mcp-auth",
    });
    await runCauseEffect(
      fanOAuth.saveSignInApp("https://drivemcp.googleapis.com/mcp/v1", {
        clientId: CLIENT_ID,
        clientSecret: "e2e-secret",
        scope: GOOGLE_MCP_SCOPES["https://drivemcp.googleapis.com/mcp/v1"] ?? "",
      }),
    );
    for (const [url, scope] of Object.entries(GOOGLE_MCP_SCOPES)) {
      assert.equal(fanRecords.get(url)?.app?.clientId, CLIENT_ID, `fan-out client for ${url}`);
      assert.equal(fanRecords.get(url)?.app?.scope, scope, `fan-out scope for ${url}`);
    }
    await runCauseEffect(fanOAuth.close());

    for (const service of services) {
      const url = `${base}/mcp/${service.name}`;
      const records = new Map<string, McpOAuthRecord>();
      records.set(url, { app: { clientId: CLIENT_ID, clientSecret: "e2e-secret", scope: service.scope } });
      const opened: string[] = [];
      const oauth = new McpOAuth({
        storage: memoryStorage(records),
        openExternal: async (page) => {
          opened.push(page);
          const state = new URL(page).searchParams.get("state") ?? "";
          queueMicrotask(() => oauth.receiveAuthorizationCode(state, "e2e-code"));
        },
        redirectUrl: "http://127.0.0.1:28417/mcp-auth",
        signInTimeoutMs: 10_000,
      });
      const failures: string[] = [];
      let toolCount = 0;
      try {
        const authority = {
          accessToken: (candidate: string) => oauth.accessToken(candidate),
          signIn: (candidate: string) => oauth.signIn(candidate),
        };
        const result = await runCauseEffect(
          testMcpServer(config(url, service.name), 20_000, undefined, authority, "here"),
        );
        toolCount = result.toolCount;
        if (result.error) failures.push(`probe error: ${result.error}`);
        if (!oauth.signedIn(url)) failures.push("not signed in after callback");
        if (!records.get(url)?.tokens?.refresh_token) failures.push("no refresh token stored");
        // Read tool call with the stored token.
        const token = await runCauseEffect(oauth.accessToken(url));
        const call = await fetch(url, {
          method: "POST",
          headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
          body: JSON.stringify({
            jsonrpc: "2.0",
            id: 9,
            method: "tools/call",
            params: { name: `read_${service.name}`, arguments: {} },
          }),
        });
        const callBody: { result?: { content?: Array<{ text?: string }> } } = await call.json();
        if (!callBody.result?.content?.[0]?.text?.includes("read ok")) failures.push("read tool call failed");
        // Disconnect keeps the client, drops the tokens.
        await runCauseEffect(oauth.signOut(url));
        if (oauth.signedIn(url)) failures.push("still signed in after disconnect");
        if (!records.get(url)?.app?.clientId) failures.push("client lost on disconnect");
      } catch (error) {
        failures.push(error instanceof Error ? error.message : String(error));
      } finally {
        await runCauseEffect(oauth.close());
      }
      const page = opened[0] ? new URL(opened[0]) : null;
      if (!page) failures.push("authorization page never opened");
      if (page && page.searchParams.get("client_id") !== CLIENT_ID) failures.push("page names another client");
      if (page && page.searchParams.get("scope") !== service.scope)
        failures.push(`page scope ${page.searchParams.get("scope")} != ${service.scope}`);
      cases.push({
        service: service.name,
        authorizationHost: page?.host ?? "",
        scope: page?.searchParams.get("scope") ?? "",
        pkce: page?.searchParams.get("code_challenge_method") ?? "",
        offlineAccess: page?.searchParams.get("access_type") === "offline",
        toolCount,
        readTool: `read_${service.name}`,
        failures,
      });
    }
  } finally {
    server.close();
  }
  const report = { passed: cases.every((entry) => entry.failures.length === 0), fanOut: "six Google records", cases };
  await writeFile(resolve(out, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  if (!report.passed) process.exitCode = 1;
}

function memoryStorage(records: Map<string, McpOAuthRecord>) {
  return {
    read: (resource: string) => records.get(resource) ?? null,
    write: (resource: string, record: McpOAuthRecord) => Effect.sync(() => void records.set(resource, record)),
    clear: (resource: string) => Effect.sync(() => void records.delete(resource)),
  };
}

function readBody(request: import("node:http").IncomingMessage): Promise<string> {
  return new Promise((done) => {
    let text = "";
    request.setEncoding("utf8");
    request.on("data", (chunk: string) => {
      text += chunk;
    });
    request.on("end", () => done(text));
  });
}

await main();
