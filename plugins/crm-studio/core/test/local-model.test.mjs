// Local model runtime proof: checksum gate, status, pull progress,
// OpenCode install selection, ensureReady, and no-tools generation.
// All network, process, and extraction boundaries are injected fakes.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { access, mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { LocalModelManager } from "../src/local-model.mjs";

function sha256(bytes) {
  return createHash("sha256").update(bytes).digest("hex");
}

function response({ body = null, bytes = null, text = null, status = 200, url = "" } = {}) {
  const payload = bytes ?? (text !== null ? Buffer.from(text) : Buffer.from(JSON.stringify(body ?? {})));
  return {
    ok: status >= 200 && status < 300,
    status,
    url,
    headers: { get: (name) => (name === "content-length" ? String(payload.length) : null) },
    json: async () => JSON.parse(payload.toString("utf8")),
    text: async () => payload.toString("utf8"),
    arrayBuffer: async () => payload.buffer.slice(payload.byteOffset, payload.byteOffset + payload.byteLength),
    body: null,
  };
}

async function tempManager(options = {}) {
  const root = await mkdtemp(join(tmpdir(), "crm-local-model-"));
  const dataDir = join(root, "data");
  const homeDir = join(root, "home");
  await mkdir(dataDir, { recursive: true });
  await mkdir(homeDir, { recursive: true });
  return { root, dataDir, homeDir, ...options };
}

function failingExec(calls = []) {
  return async (file, args) => {
    calls.push({ file, args });
    const error = new Error("not found");
    error.code = 1;
    throw error;
  };
}

test("Ollama checksum mismatch fails closed and never installs or runs", async () => {
  const { dataDir, homeDir } = await tempManager();
  const execCalls = [];
  let spawned = false;
  const manager = new LocalModelManager({
    dataDir,
    homeDir,
    platform: "darwin",
    arch: "arm64",
    env: {},
    execFileImpl: failingExec(execCalls),
    spawnImpl: () => {
      spawned = true;
      throw new Error("must not spawn");
    },
    fetchImpl: async (url) => {
      if (url.includes("api.github.com")) {
        return response({
          url,
          body: {
            tag_name: "v0.0.0-test",
            assets: [
              {
                name: "Ollama.dmg",
                browser_download_url: "https://github.com/ollama/ollama/releases/download/v0/Ollama.dmg",
                size: 4,
                digest: `sha256:${"0".repeat(64)}`,
              },
            ],
          },
        });
      }
      if (url.includes("Ollama.dmg")) return response({ url, bytes: Buffer.from("fake") });
      return response({ status: 503, body: {} });
    },
  });

  const status = await manager.install("ollama");
  assert.equal(status.state, "failed");
  assert.match(status.error, /sidik jari resmi/);
  assert.equal(spawned, false);
  assert.ok(
    execCalls.every((call) => call.file === "which" || call.file === "where.exe"),
    "only PATH detection may run; no signature, mount, or install command",
  );
  await assert.rejects(access(join(dataDir, "local-runtimes", "ollama", "Ollama.app")));
  await assert.rejects(
    access(join(dataDir, "local-runtimes", "downloads", "Ollama.dmg")),
    "mismatched download is deleted",
  );
});

test("Ollama status reports installed, running, version, and models", async () => {
  const { dataDir, homeDir } = await tempManager();
  const binaryDir = join(dataDir, "local-runtimes", "ollama");
  await mkdir(binaryDir, { recursive: true });
  await writeFile(join(binaryDir, "ollama"), "fake-binary");
  const manager = new LocalModelManager({
    dataDir,
    homeDir,
    platform: "linux",
    arch: "x64",
    env: {},
    execFileImpl: async (file, args) => {
      if (args[0] === "--version") return { stdout: "ollama version is 0.9.9\n", stderr: "" };
      const error = new Error("not found");
      error.code = 1;
      throw error;
    },
    fetchImpl: async (url) => {
      if (url.endsWith("/api/tags"))
        return response({ body: { models: [{ name: "llama3.1:latest" }, { name: "qwen2.5" }] } });
      if (url.endsWith("/api/version")) return response({ body: { version: "0.9.9" } });
      return response({ status: 503, body: {} });
    },
  });

  const status = await manager.status();
  assert.equal(status.ollama.state, "ready");
  assert.equal(status.ollama.installed, true);
  assert.equal(status.ollama.running, true);
  assert.equal(status.ollama.version, "0.9.9");
  assert.deepEqual(status.ollama.models, ["llama3.1:latest", "qwen2.5"]);
  assert.equal(status.opencode.state, "not_installed");
  assert.deepEqual(await manager.listModels("ollama"), ["llama3.1:latest", "qwen2.5"]);
});

test("Ollama pull parses NDJSON progress and refreshes models", async () => {
  const { dataDir, homeDir } = await tempManager();
  const binaryDir = join(dataDir, "local-runtimes", "ollama");
  await mkdir(binaryDir, { recursive: true });
  await writeFile(join(binaryDir, "ollama"), "fake-binary");
  let pulled = false;
  let progressDuringPull = null;
  const manager = new LocalModelManager({
    dataDir,
    homeDir,
    platform: "linux",
    arch: "x64",
    env: {},
    execFileImpl: failingExec(),
    fetchImpl: async (url, init = {}) => {
      if (url.endsWith("/api/tags")) {
        return response({
          body: { models: pulled ? [{ name: "llama3.1:latest" }] : [] },
        });
      }
      if (url.endsWith("/api/version")) return response({ body: { version: "0.9.9" } });
      if (url.endsWith("/api/pull")) {
        assert.equal(init.method, "POST");
        assert.deepEqual(JSON.parse(init.body), { model: "llama3.1", stream: true });
        const chunks = [
          Buffer.from('{"status":"pulling","total":200,"completed":100}\n'),
          Buffer.from('{"status":"success","total":200,"completed":200}\n'),
        ];
        let index = 0;
        return {
          ok: true,
          status: 200,
          headers: { get: () => null },
          body: {
            getReader: () => ({
              read: async () => {
                if (index === 1) {
                  progressDuringPull = (await manager.status()).ollama.progress;
                }
                if (index >= chunks.length) {
                  pulled = true;
                  return { done: true };
                }
                const value = chunks[index];
                index += 1;
                return { done: false, value };
              },
            }),
          },
        };
      }
      return response({ status: 503, body: {} });
    },
  });

  const status = await manager.pull("ollama", "llama3.1");
  assert.equal(progressDuringPull, 50);
  assert.equal(status.state, "ready");
  assert.deepEqual(status.models, ["llama3.1:latest"]);
  assert.match(status.label, /siap dipakai/);
});

test("OpenCode install selects the matching GitHub asset, verifies, extracts, starts", async () => {
  const { dataDir, homeDir } = await tempManager();
  const archiveBytes = Buffer.from("opencode-archive-bytes");
  const secrets = {};
  let spawned = null;
  let killed = false;
  const execCalls = [];
  const manager = new LocalModelManager({
    dataDir,
    homeDir,
    secrets,
    platform: "darwin",
    arch: "arm64",
    env: {},
    execFileImpl: async (file, args) => {
      execCalls.push({ file, args });
      if (file === "tar" && args[0] === "-tf") return { stdout: "opencode\n", stderr: "" };
      if (file === "tar" && args[0] === "-xf") {
        const destination = args[args.indexOf("-C") + 1];
        await mkdir(destination, { recursive: true });
        await writeFile(join(destination, "opencode"), "fake-opencode");
        return { stdout: "", stderr: "" };
      }
      if (file === "codesign") return { stdout: "", stderr: "" };
      if (args[0] === "--version") return { stdout: "1.2.3\n", stderr: "" };
      const error = new Error("not found");
      error.code = 1;
      throw error;
    },
    spawnImpl: (file, args, options) => {
      spawned = { file, args, options };
      return {
        pid: 4242,
        on: () => {},
        unref: () => {},
        kill: () => {
          killed = true;
        },
      };
    },
    fetchImpl: async (url) => {
      if (url.includes("api.github.com")) {
        return response({
          url,
          body: {
            tag_name: "v1.2.3",
            assets: [
              {
                name: "opencode-darwin-x64.zip",
                browser_download_url:
                  "https://github.com/anomalyco/opencode/releases/download/v1/opencode-darwin-x64.zip",
                size: 3,
                digest: `sha256:${"1".repeat(64)}`,
              },
              {
                name: "opencode-darwin-arm64.zip",
                browser_download_url:
                  "https://github.com/anomalyco/opencode/releases/download/v1/opencode-darwin-arm64.zip",
                size: archiveBytes.length,
                digest: `sha256:${sha256(archiveBytes)}`,
              },
            ],
          },
        });
      }
      if (url.endsWith("opencode-darwin-arm64.zip")) return response({ url, bytes: archiveBytes });
      if (url.endsWith("/api/model")) {
        if (!spawned) return response({ status: 503, body: {} });
        return response({
          body: [{ providerID: "opencode", id: "beam-free" }, "ollama/llama3.1"],
        });
      }
      return response({ status: 503, body: {} });
    },
  });

  const status = await manager.install("opencode");
  assert.equal(status.state, "ready");
  assert.equal(status.verifiedBy, "sha256");
  assert.deepEqual(status.models, ["opencode/beam-free", "ollama/llama3.1"]);
  await access(join(dataDir, "local-runtimes", "opencode", "opencode"));
  assert.ok(execCalls.some((call) => call.file === "tar" && call.args[0] === "-xf"));
  assert.deepEqual(spawned.args, ["serve", "--hostname", "127.0.0.1", "--port", "4096"]);
  assert.ok(secrets.opencodeServerPassword, "server password is generated into secrets");
  assert.equal(spawned.options.env.OPENCODE_PASSWORD, secrets.opencodeServerPassword);
  assert.equal(spawned.options.env.OPENCODE_SERVER_PASSWORD, secrets.opencodeServerPassword);
  assert.ok(!JSON.stringify(status).includes(secrets.opencodeServerPassword));
  assert.ok(!spawned.args.join(" ").includes(secrets.opencodeServerPassword));

  manager.stop();
  assert.equal(killed, true, "stop kills only the child this manager spawned");
});

test("ensureReady refuses to auto-download a missing runtime", async () => {
  const { dataDir, homeDir } = await tempManager();
  const manager = new LocalModelManager({
    dataDir,
    homeDir,
    platform: "linux",
    arch: "x64",
    env: {},
    execFileImpl: failingExec(),
    fetchImpl: async () => response({ status: 503, body: {} }),
  });
  await assert.rejects(manager.ensureReady("ollama", "llama3.1"), {
    message: "local_runtime_not_installed",
  });
  await assert.rejects(manager.ensureReady("opencode", "opencode/beam-free"), {
    message: "local_runtime_not_installed",
  });
});

async function opencodeManager({ execImpl, secrets = { opencodeServerPassword: "test-password" } }) {
  const { dataDir, homeDir } = await tempManager();
  const binaryDir = join(dataDir, "local-runtimes", "opencode");
  await mkdir(binaryDir, { recursive: true });
  await writeFile(join(binaryDir, "opencode"), "fake-opencode");
  const manager = new LocalModelManager({
    dataDir,
    homeDir,
    secrets,
    platform: "linux",
    arch: "x64",
    env: {},
    execFileImpl: execImpl,
    fetchImpl: async (url) => {
      if (url.endsWith("/api/model")) return response({ body: [{ providerID: "opencode", id: "beam-free" }] });
      return response({ status: 503, body: {} });
    },
  });
  return { manager, dataDir, secrets };
}

test("generateOpenCode runs deny-all in an isolated workspace and parses JSON", async () => {
  const calls = [];
  const { manager, dataDir } = await opencodeManager({
    execImpl: async (file, args, options) => {
      calls.push({ file, args, options });
      if (args[0] === "--version") return { stdout: "1.2.3\n", stderr: "" };
      return {
        stdout: [
          JSON.stringify({ type: "step_start", part: { type: "step-start" } }),
          JSON.stringify({ type: "text", part: { type: "text", text: "Halo dari OpenCode" } }),
          JSON.stringify({
            type: "step_finish",
            part: { type: "step-finish", reason: "stop", tokens: { input: 40, output: 7 } },
          }),
        ].join("\n"),
        stderr: "",
      };
    },
  });

  const result = await manager.generateOpenCode(
    { model: "opencode/beam-free", baseUrl: "http://127.0.0.1:4096" },
    { system: "Singkat.", prompt: "Sapa pelanggan.", maxOutputTokens: 100 },
  );
  assert.deepEqual(result, { text: "Halo dari OpenCode", inputTokens: 40, outputTokens: 7 });
  const run = calls.find((call) => call.args[0] === "run");
  assert.ok(run.args.includes("--standalone"));
  assert.ok(run.args.includes("--format"));
  assert.equal(run.options.cwd, join(dataDir, "opencode-workspace"));
  assert.ok(!run.args.join(" ").includes("test-password"), "password stays in env, never argv");
  const config = JSON.parse(await readFile(join(dataDir, "opencode-workspace", "opencode.json"), "utf8"));
  assert.equal(config.permission["*"], "deny");
  assert.equal(config.tools.bash, false);
  assert.equal(config.agent.crm.permission.bash, "deny");
  assert.equal(config.agent.crm.tools.edit, false);
});

test("generateOpenCode blocks output that contains a tool event", async () => {
  const { manager } = await opencodeManager({
    execImpl: async (file, args) => {
      if (args[0] === "--version") return { stdout: "1.2.3\n", stderr: "" };
      return {
        stdout: [
          JSON.stringify({
            type: "tool_use",
            part: { type: "tool", tool: "bash", state: { status: "completed" } },
          }),
          JSON.stringify({ type: "text", part: { type: "text", text: "tidak boleh keluar" } }),
        ].join("\n"),
        stderr: "",
      };
    },
  });

  await assert.rejects(
    manager.generateOpenCode(
      { model: "opencode/beam-free", baseUrl: "http://127.0.0.1:4096" },
      { system: "S", prompt: "P" },
    ),
    { message: "local_opencode_tools_blocked" },
  );
});

test("OpenCode pull labels free models and unconnected providers without fake download", async () => {
  const { manager } = await opencodeManager({
    execImpl: async (file, args) => {
      if (args[0] === "--version") return { stdout: "1.2.3\n", stderr: "" };
      const error = new Error("not found");
      error.code = 1;
      throw error;
    },
  });

  const free = await manager.pull("opencode", "opencode/beam-free");
  assert.equal(free.state, "ready");
  assert.equal(free.label, "Model tersedia lewat OpenCode.");

  const other = await manager.pull("opencode", "anthropic/claude-test");
  assert.equal(other.state, "failed");
  assert.match(other.label, /belum terhubung/);
});
