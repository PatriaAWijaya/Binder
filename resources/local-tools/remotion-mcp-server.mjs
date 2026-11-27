// The MCP server for the local Remotion install. BINDER owns this file: it runs the Remotion
// CLI that the installer put in the tools folder, and nothing else. It speaks the small part of
// MCP that a tools-only server needs: initialize, tools/list, tools/call, ping. It uses only
// Node built-ins, so the managed Bun runs it with no install step. It never writes to stdout
// except one JSON-RPC message per line. Errors go to stderr.
// Run it as: bun remotion-mcp-server.mjs --cli <cli entry> --runtime <bun or node path>

import { spawn } from "node:child_process";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { createInterface } from "node:readline";

const SERVER_NAME = "binder-remotion";
const SERVER_VERSION = "1.0.0";
/** The output kept for the answer. A full log of a long render is too large for a chat turn. */
const OUTPUT_TAIL_CHARS = 8000;
/** How often a long call reports progress, so the client keeps waiting. */
const PROGRESS_MS = 2000;
/** The license key for use that qualifies for the Remotion Free License. */
const FREE_LICENSE_KEY = "free-license";

function readArg(name) {
  const at = process.argv.indexOf(name);
  if (at < 0 || at + 1 >= process.argv.length) throw new Error(`Missing ${name}.`);
  return process.argv[at + 1];
}

const CLI = readArg("--cli");
const RUNTIME = readArg("--runtime");

/** The calls now running, by JSON-RPC id, so a cancel can stop the right child. */
const running = new Map();

function send(value) {
  process.stdout.write(`${JSON.stringify(value)}\n`);
}

function result(id, resultValue) {
  send({ jsonrpc: "2.0", id, result: resultValue });
}

function failure(id, code, message) {
  send({ jsonrpc: "2.0", id, error: { code, message } });
}

function progress(token, value, total) {
  send({
    jsonrpc: "2.0",
    method: "notifications/progress",
    params:
      total === undefined
        ? { progressToken: token, progress: value }
        : { progressToken: token, progress: value, total },
  });
}

function tail(text) {
  return text.length > OUTPUT_TAIL_CHARS ? text.slice(-OUTPUT_TAIL_CHARS) : text;
}

/**
 * Runs the Remotion CLI as a child process and answers the call. `onLine` reads each output line
 * for progress. The call stays open until the child ends; the client may cancel it before that.
 */
function runCli(id, token, args, cwd, onLine) {
  return new Promise((resolve) => {
    const child = spawn(RUNTIME, [CLI, ...args], { cwd, stdio: ["ignore", "pipe", "pipe"] });
    running.set(id, child);
    let stdout = "";
    let stderr = "";
    let finished = false;
    const startedAt = Date.now();
    const heartbeat =
      token === undefined
        ? null
        : setInterval(() => progress(token, Math.round((Date.now() - startedAt) / 1000)), PROGRESS_MS);
    const finish = (text, isError) => {
      if (finished) return;
      finished = true;
      if (heartbeat !== null) clearInterval(heartbeat);
      running.delete(id);
      resolve({ content: [{ type: "text", text }], ...(isError ? { isError: true } : {}) });
    };
    const onData = (chunk) => {
      const text = chunk.toString("utf8");
      stdout += text;
      if (onLine) for (const line of text.split("\n")) onLine(line);
    };
    child.stdout.on("data", onData);
    child.stderr.on("data", (chunk) => {
      const text = chunk.toString("utf8");
      stderr += text;
      if (onLine) for (const line of text.split("\n")) onLine(line);
    });
    child.on("error", (error) => {
      finish(`Could not start the Remotion CLI: ${error.message}`, true);
    });
    child.on("close", (code) => {
      const text = `Exit code ${code}.\n--- output ---\n${tail(stdout)}\n--- errors ---\n${tail(stderr)}`;
      finish(text, code !== 0);
    });
  });
}

/** True when the project sets its own license key, so the free key must not override it. */
async function projectSetsLicenseKey(projectDir) {
  const config = await readFile(join(projectDir, "remotion.config.ts"), "utf8").catch(() => null);
  return config?.includes("setLicenseKey") ?? false;
}

const TOOLS = [
  {
    name: "render_remotion",
    description:
      "Renders one Remotion composition from a project into a video file. The project is a folder with a Remotion entry file (src/remotion/index.ts) and a remotion.config.ts. The render uses the Free License key unless the project sets its own license key or the call names one.",
    inputSchema: {
      type: "object",
      properties: {
        projectDir: { type: "string", description: "The Remotion project folder." },
        entry: { type: "string", description: "The entry file. Defaults to src/remotion/index.ts in the project." },
        compositionId: { type: "string", description: "The composition to render." },
        outputPath: { type: "string", description: "The video file to write." },
        codec: { type: "string", description: "The codec, such as h264 or vp8. Defaults to the project codec." },
        licenseKey: { type: "string", description: "A paid Remotion license key. Defaults to the Free License key." },
      },
      required: ["projectDir", "compositionId", "outputPath"],
    },
  },
];

async function callTool(id, params) {
  const token = params?._meta?.progressToken;
  if (!params || typeof params.name !== "string" || typeof params.arguments !== "object" || params.arguments === null) {
    failure(id, -32602, "Invalid params.");
    return;
  }
  if (params.name !== "render_remotion") {
    failure(id, -32602, `Unknown tool: ${params.name}.`);
    return;
  }
  const input = params.arguments;
  if (
    typeof input.projectDir !== "string" ||
    input.projectDir.length === 0 ||
    typeof input.compositionId !== "string" ||
    input.compositionId.length === 0 ||
    typeof input.outputPath !== "string" ||
    input.outputPath.length === 0
  ) {
    failure(id, -32602, "render_remotion needs projectDir, compositionId, and outputPath.");
    return;
  }
  if (input.entry !== undefined && typeof input.entry !== "string") {
    failure(id, -32602, "render_remotion entry must be a path.");
    return;
  }
  if (input.codec !== undefined && typeof input.codec !== "string") {
    failure(id, -32602, "render_remotion codec must be a string.");
    return;
  }
  if (input.licenseKey !== undefined && typeof input.licenseKey !== "string") {
    failure(id, -32602, "render_remotion licenseKey must be a string.");
    return;
  }
  const entry = input.entry ?? join(input.projectDir, "src", "remotion", "index.ts");
  const key = input.licenseKey ?? ((await projectSetsLicenseKey(input.projectDir)) ? null : FREE_LICENSE_KEY);
  const args = ["render", entry, input.compositionId, input.outputPath];
  if (key !== null) args.push(`--license-key=${key}`);
  if (input.codec) args.push(`--codec=${input.codec}`);
  const answer = await runCli(id, token, args, input.projectDir, (line) => {
    if (token === undefined) return;
    const match = /(\d+)\/(\d+)\s*frames?/u.exec(line) ?? /(\d+)%/u.exec(line);
    if (!match) return;
    const done = Number(match[1]);
    const total = match[2] === undefined ? undefined : Number(match[2]);
    progress(token, done, total);
  });
  result(id, answer);
}

async function handle(message) {
  if (typeof message !== "object" || message === null || Array.isArray(message)) return;
  const id = message.id;
  if (typeof message.method === "string" && id === undefined) {
    // A notification. Only a cancel needs an answer, and its answer is to stop the child.
    if (message.method === "notifications/cancelled") {
      const requestId = message.params?.requestId;
      const child = running.get(requestId);
      if (child) child.kill("SIGTERM");
    }
    return;
  }
  if (typeof message.method !== "string" || (typeof id !== "string" && typeof id !== "number")) return;
  if (message.method === "initialize") {
    result(id, {
      protocolVersion: message.params?.protocolVersion ?? "2025-03-26",
      capabilities: { tools: {} },
      serverInfo: { name: SERVER_NAME, version: SERVER_VERSION },
    });
    return;
  }
  if (message.method === "ping") {
    result(id, {});
    return;
  }
  if (message.method === "tools/list") {
    result(id, { tools: TOOLS });
    return;
  }
  if (message.method === "tools/call") {
    await callTool(id, message.params);
    return;
  }
  failure(id, -32601, `Method not found: ${message.method}.`);
}

const lines = createInterface({ input: process.stdin, crlfDelay: Infinity });
lines.on("line", (line) => {
  const text = line.trim();
  if (!text) return;
  let message;
  try {
    message = JSON.parse(text);
  } catch {
    send({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error." } });
    return;
  }
  void handle(message).catch((error) => {
    process.stderr.write(`binder-remotion: ${error instanceof Error ? error.message : String(error)}\n`);
  });
});
lines.on("close", () => {
  for (const child of running.values()) child.kill("SIGTERM");
  process.exit(0);
});
