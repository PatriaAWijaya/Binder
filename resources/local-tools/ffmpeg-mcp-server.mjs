// The MCP server for the local ffmpeg tools. BINDER owns this file: it runs the ffmpeg and
// ffprobe binaries that the installer put in the tools folder, and nothing else. It speaks the
// small part of MCP that a tools-only server needs: initialize, tools/list, tools/call, ping.
// It uses only Node built-ins, so the managed Bun runs it with no install step.
// It never writes to stdout except one JSON-RPC message per line. Errors go to stderr.
// Run it as: bun ffmpeg-mcp-server.mjs --ffmpeg <path> --ffprobe <path>

import { spawn } from "node:child_process";
import { createInterface } from "node:readline";

const SERVER_NAME = "binder-ffmpeg";
const SERVER_VERSION = "1.0.0";
/** The output kept for the answer. A full log of a long render is too large for a chat turn. */
const OUTPUT_TAIL_CHARS = 8000;
/** How often a long call reports progress, so the client keeps waiting. */
const PROGRESS_MS = 2000;

function readArg(name) {
  const at = process.argv.indexOf(name);
  if (at < 0 || at + 1 >= process.argv.length) throw new Error(`Missing ${name}.`);
  return process.argv[at + 1];
}

const FFMPEG = readArg("--ffmpeg");
const FFPROBE = readArg("--ffprobe");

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
 * Runs a tool call as a child process and answers it. `onLine` reads each stderr line for
 * progress. The call stays open until the child ends; the client may cancel it before that.
 */
function runTool(id, token, command, args, onLine) {
  return new Promise((resolve) => {
    const child = spawn(command, args, { stdio: ["ignore", "pipe", "pipe"] });
    running.set(id, child);
    let stdout = "";
    let stderr = "";
    let finished = false;
    const heartbeat = token === undefined ? null : setInterval(() => progress(token, Date.now() / 1000), PROGRESS_MS);
    const finish = (text, isError) => {
      if (finished) return;
      finished = true;
      if (heartbeat !== null) clearInterval(heartbeat);
      running.delete(id);
      resolve({ content: [{ type: "text", text }], ...(isError ? { isError: true } : {}) });
    };
    child.stdout.on("data", (chunk) => {
      stdout += chunk.toString("utf8");
    });
    child.stderr.on("data", (chunk) => {
      const text = chunk.toString("utf8");
      stderr += text;
      if (onLine) for (const line of text.split("\n")) onLine(line);
    });
    child.on("error", (error) => {
      finish(`Could not start ${command}: ${error.message}`, true);
    });
    child.on("close", (code) => {
      const text = `Exit code ${code}.\n--- stdout ---\n${tail(stdout)}\n--- stderr ---\n${tail(stderr)}`;
      finish(text, code !== 0);
    });
  });
}

function timeSeconds(line) {
  const match = /time=(\d+):(\d+):(\d+(?:\.\d+)?)/u.exec(line);
  if (!match) return null;
  return Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3]);
}

const TOOLS = [
  {
    name: "run_ffmpeg",
    description:
      "Runs the installed ffmpeg binary with the given arguments (no shell). Use it to convert, trim, resize, or join media files. Arguments are passed as-is; paths must be absolute or relative to the agent workspace.",
    inputSchema: {
      type: "object",
      properties: { args: { type: "array", items: { type: "string" }, description: "The ffmpeg arguments." } },
      required: ["args"],
    },
  },
  {
    name: "probe_media",
    description:
      "Reads the streams and format of one media file with ffprobe, as JSON. Use it to learn the duration, size, codecs, and streams of a file before you convert it.",
    inputSchema: {
      type: "object",
      properties: { path: { type: "string", description: "The media file to read." } },
      required: ["path"],
    },
  },
];

async function callTool(id, params) {
  const token = params?._meta?.progressToken;
  if (!params || typeof params.name !== "string" || typeof params.arguments !== "object" || params.arguments === null) {
    failure(id, -32602, "Invalid params.");
    return;
  }
  if (params.name === "run_ffmpeg") {
    const args = params.arguments.args;
    if (!Array.isArray(args) || !args.every((value) => typeof value === "string")) {
      failure(id, -32602, "run_ffmpeg needs args as a list of strings.");
      return;
    }
    const answer = await runTool(id, token, FFMPEG, args, (line) => {
      const seconds = timeSeconds(line);
      if (seconds !== null && token !== undefined) progress(token, seconds);
    });
    result(id, answer);
    return;
  }
  if (params.name === "probe_media") {
    const path = params.arguments.path;
    if (typeof path !== "string" || path.length === 0) {
      failure(id, -32602, "probe_media needs a path.");
      return;
    }
    const answer = await runTool(id, token, FFPROBE, [
      "-v",
      "quiet",
      "-print_format",
      "json",
      "-show_format",
      "-show_streams",
      path,
    ]);
    result(id, answer);
    return;
  }
  failure(id, -32602, `Unknown tool: ${params.name}.`);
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
    process.stderr.write(`binder-ffmpeg: ${error instanceof Error ? error.message : String(error)}\n`);
  });
});
lines.on("close", () => {
  for (const child of running.values()) child.kill("SIGTERM");
  process.exit(0);
});
