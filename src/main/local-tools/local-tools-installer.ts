// The installer for the local video tools (ffmpeg, Remotion). A tool is installed on this computer
// only, at the moment the user connects its Marketplace app. The renderer only names the tool;
// main picks the paths, downloads, and checks, and answers with the MCP server that runs it.
//
// ffmpeg: the system ffmpeg is used when it meets the version floor. Otherwise, on macOS, the
// installer downloads the pinned Martin Riedl build (GPL 3.0), checks the archive and file hashes,
// and puts the GPL text and the source pointer next to the binaries. Linux and Windows have no
// download source in this version, so they need a system ffmpeg.
// Remotion: the installer installs the pinned npm packages into the tools folder with the managed
// Bun, then makes sure the browser is present. It runs the CLI with Bun, and with Node when Bun
// cannot run it. No Remotion code is bundled in the app.

import { execFile } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { constants } from "node:fs";
import { access, chmod, mkdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import type { LocalToolId, LocalToolInstallResult } from "@openbot/contracts/ipc";
import { isDynamicRecord, isString } from "@openbot/contracts/runtime-values";
import { sourceText } from "@openbot/i18n/source";
import { Effect, Schema } from "effect";
import { causeHelpers } from "../../backend/effect-boundary";
import { downloadArchive } from "../onepassword-cli-installer";
import { extractZipFiles } from "../provider-runtime-archive";
import type { RuntimeTarget } from "../provider-runtime-descriptors";
import { runtimeTarget } from "../provider-runtime-manager";

const FFMPEG_VERSION = "9.0.2";
const REMOTION_VERSION = "4.0.547";
/** The lowest system ffmpeg that the wrapper accepts. */
const MIN_FFMPEG_MAJOR = 7;
const FFMPEG_WRAPPER = "ffmpeg-mcp-server.mjs";
const REMOTION_WRAPPER = "remotion-mcp-server.mjs";
/** A package install may pull a large tree, and the browser download is large too. */
const TOOL_COMMAND_TIMEOUT_MS = 10 * 60_000;

export class LocalToolInstallError extends Schema.TaggedError<LocalToolInstallError>()("LocalToolInstallError", {
  cause: Schema.Defect(),
}) {}

function failure(message: string): LocalToolInstallError {
  return new LocalToolInstallError({ cause: new Error(message) });
}

const { io } = causeHelpers(LocalToolInstallError);

export function localToolsRoot(input: { appData: string; userDataOverride: string }): string {
  const override = input.userDataOverride.trim();
  if (override) return join(resolve(override), "local-tools");
  return join(input.appData, "BINDER", "local-tools");
}

interface ToolPaths {
  root: string;
  resourcesRoot: string;
  wrappers: string;
}

interface FfmpegDownload {
  url: string;
  sha256: string;
  file: string;
  fileSha256: string;
}

/** The pinned Martin Riedl builds (GPL 3.0), one ffmpeg and one ffprobe zip per macOS arch. */
const FFMPEG_DOWNLOADS: Record<
  Extract<RuntimeTarget, "darwin-arm64" | "darwin-x64">,
  { ffmpeg: FfmpegDownload; ffprobe: FfmpegDownload }
> = {
  "darwin-arm64": {
    ffmpeg: {
      url: "https://ffmpeg.martin-riedl.de/download/macos/arm64/1789931890_9.0.2/ffmpeg.zip",
      sha256: "c8ed4c4e6978a03c485edbfe4e0a5dc2380f8a30bba5150531b31b094492d924",
      file: "ffmpeg",
      fileSha256: "2e11c6f90993cdb79fff84d3f90044d28316b310e75b3e030cfc9a54f2c9d384",
    },
    ffprobe: {
      url: "https://ffmpeg.martin-riedl.de/download/macos/arm64/1789931890_9.0.2/ffprobe.zip",
      sha256: "fcbe839537485eaee7a7a8bc5cbc0f90d53617e80943e8a5b2e31cb851197ea6",
      file: "ffprobe",
      fileSha256: "2738aa46a7f9acbc8ab09a6715554c90f7de603171ac403726765685df6a0059",
    },
  },
  "darwin-x64": {
    ffmpeg: {
      url: "https://ffmpeg.martin-riedl.de/download/macos/amd64/1789931006_9.0.2/ffmpeg.zip",
      sha256: "7c6b4125b191cbf773832dc51f424cf2b6bb7da43007d1e066f95909e47cacd4",
      file: "ffmpeg",
      fileSha256: "b25689cf2211c0582d317e849912769a1f1c93904fe102c485b5364a425633d1",
    },
    ffprobe: {
      url: "https://ffmpeg.martin-riedl.de/download/macos/amd64/1789931006_9.0.2/ffprobe.zip",
      sha256: "2322438ed2f6319a691291b247d09c69dcaa3a982460d1f269a7e1af335cfdfd",
      file: "ffprobe",
      fileSha256: "b5df9964b0c2048318fafedcd4e3bbafbc561033cee77de8da1840685d8a9d0d",
    },
  },
};

function fileSha256(bytes: Buffer): string {
  return createHash("sha256").update(bytes).digest("hex");
}

async function fileExists(path: string): Promise<boolean> {
  try {
    await access(path, constants.F_OK);
    return true;
  } catch {
    return false;
  }
}

/** The result of running one process. A non-zero exit is data here, not a throw. */
interface ProcessResult {
  code: number | null;
  stdout: string;
  stderr: string;
}

function runProcess(
  file: string,
  args: string[],
  options: { cwd?: string; signal?: AbortSignal } = {},
): Promise<ProcessResult> {
  return new Promise((resolvePromise) => {
    execFile(file, args, { ...options, timeout: TOOL_COMMAND_TIMEOUT_MS }, (error, stdout, stderr) => {
      resolvePromise({
        code: error === null ? 0 : typeof error.code === "number" ? error.code : null,
        stdout: stdout.toString(),
        stderr: stderr.toString(),
      });
    });
  });
}

/** The first executable with this name on PATH, or null. */
async function findOnPath(name: string): Promise<string | null> {
  const separator = process.platform === "win32" ? ";" : ":";
  for (const directory of (process.env.PATH ?? "").split(separator)) {
    if (!directory) continue;
    const candidate = join(directory, name);
    try {
      await access(candidate, constants.X_OK);
      const info = await stat(candidate);
      if (info.isFile()) return candidate;
    } catch {
      // Not here; keep looking.
    }
  }
  return null;
}

/** The ffmpeg major version at this path, or null when it cannot run or report one. */
async function ffmpegMajorVersion(path: string): Promise<number | null> {
  const run = await runProcess(path, ["-version"]);
  if (run.code !== 0) return null;
  const match = /ffmpeg version (\d+)\./u.exec(run.stdout);
  return match ? Number(match[1] ?? "") : null;
}

/** The ffmpeg version string at this path, or null when it cannot run or report one. */
async function ffmpegVersion(path: string): Promise<string | null> {
  const run = await runProcess(path, ["-version"]);
  if (run.code !== 0) return null;
  const match = /ffmpeg version ([0-9.]+)/u.exec(run.stdout);
  return match?.[1] ?? null;
}

/**
 * Writes a wrapper from resources into the wrappers folder when the copy there is missing or
 * older. The wrapper path never changes, so a saved MCP row keeps working after an update.
 */
const writeWrapper = Effect.fn("LocalTools.writeWrapper")(function* (paths: ToolPaths, name: string) {
  const source = join(paths.resourcesRoot, "local-tools", name);
  const target = join(paths.wrappers, name);
  const bytes = yield* io(async () => readFile(source));
  const same = yield* io(async () => {
    if (!(await fileExists(target))) return false;
    return fileSha256(await readFile(target)) === fileSha256(bytes);
  });
  if (same) return target;
  yield* io(async () => {
    await mkdir(paths.wrappers, { recursive: true });
    await writeFile(target, bytes);
  });
  return target;
});

const installFfmpeg = Effect.fn("LocalTools.installFfmpeg")(function* (
  paths: ToolPaths,
  signal: AbortSignal,
  fetchImpl: typeof fetch,
) {
  // The system ffmpeg comes first: it is the user's own install, and it needs no download.
  const systemFfmpeg = yield* io(async () => findOnPath(process.platform === "win32" ? "ffmpeg.exe" : "ffmpeg"));
  const systemFfprobe = yield* io(async () => findOnPath(process.platform === "win32" ? "ffprobe.exe" : "ffprobe"));
  if (systemFfmpeg !== null && systemFfprobe !== null) {
    const major = yield* io(async () => ffmpegMajorVersion(systemFfmpeg));
    if (major !== null && major >= MIN_FFMPEG_MAJOR) {
      const version = yield* io(async () => ffmpegVersion(systemFfmpeg));
      const wrapper = yield* writeWrapper(paths, FFMPEG_WRAPPER);
      return {
        tool: "ffmpeg",
        status: "already-installed",
        version: version ?? String(major),
        command: "bun",
        args: [wrapper, "--ffmpeg", systemFfmpeg, "--ffprobe", systemFfprobe],
      } satisfies LocalToolInstallResult;
    }
  }
  // No usable system ffmpeg. On macOS, download the pinned build; other systems have no source
  // in this version.
  const target = runtimeTarget(process.platform, process.arch);
  if (target !== "darwin-arm64" && target !== "darwin-x64") {
    return yield* failure(sourceText("error.localTools.ffmpegUnavailable"));
  }
  const ffmpegDir = join(paths.root, "ffmpeg", FFMPEG_VERSION);
  const already = yield* io(async () => {
    if (!(await fileExists(join(ffmpegDir, "ffmpeg")))) return false;
    if (!(await fileExists(join(ffmpegDir, "ffprobe")))) return false;
    const ffmpegHash = fileSha256(await readFile(join(ffmpegDir, "ffmpeg")));
    const ffprobeHash = fileSha256(await readFile(join(ffmpegDir, "ffprobe")));
    return (
      ffmpegHash === FFMPEG_DOWNLOADS[target].ffmpeg.fileSha256 &&
      ffprobeHash === FFMPEG_DOWNLOADS[target].ffprobe.fileSha256
    );
  });
  if (already) {
    const wrapper = yield* writeWrapper(paths, FFMPEG_WRAPPER);
    return {
      tool: "ffmpeg",
      status: "already-installed",
      version: FFMPEG_VERSION,
      command: "bun",
      args: [wrapper, "--ffmpeg", join(ffmpegDir, "ffmpeg"), "--ffprobe", join(ffmpegDir, "ffprobe")],
    } satisfies LocalToolInstallResult;
  }
  const downloads = FFMPEG_DOWNLOADS[target];
  const staging = join(paths.root, "ffmpeg", `.staging-${randomBytes(8).toString("hex")}`);
  // The staging folder is removed when this install ends, whether it succeeds or fails. A failed
  // install leaves no half-written tool; a success renames the folder away, so the removal is a
  // no-op.
  const install = Effect.gen(function* () {
    yield* io(async () => mkdir(staging, { recursive: true }));
    return yield* installFfmpegDownload(paths, staging, ffmpegDir, downloads, signal, fetchImpl);
  });
  return yield* install.pipe(
    Effect.ensuring(io(async () => rm(staging, { recursive: true, force: true })).pipe(Effect.ignore)),
  );
});

const installFfmpegDownload = Effect.fn("LocalTools.installFfmpegDownload")(function* (
  paths: ToolPaths,
  staging: string,
  ffmpegDir: string,
  downloads: { ffmpeg: FfmpegDownload; ffprobe: FfmpegDownload },
  signal: AbortSignal,
  fetchImpl: typeof fetch,
) {
  const installOne = (download: FfmpegDownload) =>
    Effect.gen(function* () {
      const archivePath = join(staging, `${download.file}.zip`);
      const digest = yield* io(async () =>
        downloadArchive({
          url: download.url,
          archive: archivePath,
          failed: sourceText("error.localTools.installFailed"),
          signal,
          fetch: fetchImpl,
        }),
      );
      if (digest !== download.sha256) return yield* failure(sourceText("error.localTools.installFailed"));
      yield* extractZipFiles(archivePath, staging, [download.file], sourceText("error.localTools.installFailed")).pipe(
        Effect.mapError(({ cause }) => new LocalToolInstallError({ cause })),
      );
      const extractedPath = join(staging, download.file);
      const installedHash = yield* io(async () => fileSha256(await readFile(extractedPath)));
      if (installedHash !== download.fileSha256) return yield* failure(sourceText("error.localTools.installFailed"));
      yield* io(async () => chmod(extractedPath, 0o755));
      return extractedPath;
    });
  const ffmpegPath = yield* installOne(downloads.ffmpeg);
  const ffprobePath = yield* installOne(downloads.ffprobe);
  const gpl = yield* io(async () => readFile(join(paths.resourcesRoot, "local-tools", "GPL-3.0.txt"), "utf8"));
  const sourceTextContent = [
    `ffmpeg ${FFMPEG_VERSION}`,
    "Source: https://ffmpeg.org/releases/ffmpeg-9.0.2.tar.xz",
    "Build script: https://git.martin-riedl.de/ffmpeg/build-script",
    `ffmpeg download: ${downloads.ffmpeg.url}`,
    `ffprobe download: ${downloads.ffprobe.url}`,
    "License: GNU General Public License v3.0 (see GPL-3.0.txt next to the binaries).",
    "",
  ].join("\n");
  yield* io(async () => {
    await writeFile(join(staging, "GPL-3.0.txt"), gpl);
    await writeFile(join(staging, "SOURCE.txt"), sourceTextContent);
    await rename(ffmpegPath, join(staging, "ffmpeg"));
    await rename(ffprobePath, join(staging, "ffprobe"));
    await mkdir(join(paths.root, "ffmpeg"), { recursive: true });
    await rename(staging, ffmpegDir);
  });
  // The binaries are in place; check that they run before the install counts as done.
  const major = yield* io(async () => ffmpegMajorVersion(join(ffmpegDir, "ffmpeg")));
  if (major === null || major < MIN_FFMPEG_MAJOR) return yield* failure(sourceText("error.localTools.installFailed"));
  const wrapper = yield* writeWrapper(paths, FFMPEG_WRAPPER);
  return {
    tool: "ffmpeg",
    status: "installed",
    version: FFMPEG_VERSION,
    command: "bun",
    args: [wrapper, "--ffmpeg", join(ffmpegDir, "ffmpeg"), "--ffprobe", join(ffmpegDir, "ffprobe")],
  } satisfies LocalToolInstallResult;
});

interface InstalledPackage {
  version: string;
  bin: Record<string, string> | string | undefined;
}

async function readPackageJson(path: string): Promise<InstalledPackage | null> {
  try {
    const manifest = JSON.parse(await readFile(path, "utf8"));
    if (!isDynamicRecord(manifest) || !isString(manifest.version)) return null;
    const bin = manifest.bin;
    if (bin === undefined) return { version: manifest.version, bin: undefined };
    if (isString(bin)) return { version: manifest.version, bin };
    if (!isDynamicRecord(bin)) return null;
    const entries = Object.entries(bin).filter((pair): pair is [string, string] => isString(pair[1]));
    if (entries.length !== Object.keys(bin).length) return null;
    return { version: manifest.version, bin: Object.fromEntries(entries) };
  } catch {
    return null;
  }
}

/** The Remotion CLI entry: the `remotion` bin of @remotion/cli, resolved to an absolute path. */
async function remotionCliEntry(projectDir: string): Promise<string | null> {
  const packageDir = join(projectDir, "node_modules", "@remotion", "cli");
  const manifest = await readPackageJson(join(packageDir, "package.json"));
  if (!manifest) return null;
  const bin = manifest.bin;
  const entry = typeof bin === "string" ? bin : (bin?.remotion ?? (bin ? Object.values(bin)[0] : undefined));
  if (!entry) return null;
  return resolve(packageDir, entry);
}

/**
 * The runtime that can run the Remotion CLI, or null when neither Bun nor Node can.
 * The CLI does not recognize `--version`: it prints help and exits 1. The probe runs
 * the `versions` subcommand instead, which exits 0 on the pinned CLI.
 */
export async function detectRemotionRuntime(bun: string, cliEntry: string, projectDir: string): Promise<string | null> {
  const bunRun = await runProcess(bun, [cliEntry, "versions"], { cwd: projectDir });
  if (bunRun.code === 0) return bun;
  const node = await findOnPath("node");
  if (!node) return null;
  const nodeRun = await runProcess(node, [cliEntry, "versions"], { cwd: projectDir });
  return nodeRun.code === 0 ? node : null;
}

const installRemotion = Effect.fn("LocalTools.installRemotion")(function* (
  paths: ToolPaths,
  signal: AbortSignal,
  bunExecutable: () => string | null,
) {
  const bun = bunExecutable();
  if (!bun) return yield* failure(sourceText("error.localTools.bunNotReady"));
  const projectDir = join(paths.root, "remotion", REMOTION_VERSION);
  const installed = yield* io(async () => {
    const remotion = await readPackageJson(join(projectDir, "node_modules", "remotion", "package.json"));
    const cli = await readPackageJson(join(projectDir, "node_modules", "@remotion", "cli", "package.json"));
    return remotion?.version === REMOTION_VERSION && cli?.version === REMOTION_VERSION;
  });
  if (!installed) {
    yield* io(async () => {
      await mkdir(projectDir, { recursive: true });
      await writeFile(
        join(projectDir, "package.json"),
        JSON.stringify(
          {
            name: "binder-remotion",
            private: true,
            version: REMOTION_VERSION,
            dependencies: { remotion: REMOTION_VERSION, "@remotion/cli": REMOTION_VERSION },
          },
          null,
          2,
        ),
      );
    });
    const added = yield* io(async () =>
      runProcess(
        bun,
        ["add", "--exact", "--ignore-scripts", `remotion@${REMOTION_VERSION}`, `@remotion/cli@${REMOTION_VERSION}`],
        { cwd: projectDir, signal: AbortSignal.any([signal, AbortSignal.timeout(TOOL_COMMAND_TIMEOUT_MS)]) },
      ),
    );
    if (added.code !== 0) return yield* failure(sourceText("error.localTools.installFailed"));
    const versions = yield* io(async () => {
      const remotion = await readPackageJson(join(projectDir, "node_modules", "remotion", "package.json"));
      const cli = await readPackageJson(join(projectDir, "node_modules", "@remotion", "cli", "package.json"));
      return remotion?.version === REMOTION_VERSION && cli?.version === REMOTION_VERSION;
    });
    if (!versions) return yield* failure(sourceText("error.localTools.installFailed"));
  }
  const cliEntry = yield* io(async () => remotionCliEntry(projectDir));
  if (!cliEntry) return yield* failure(sourceText("error.localTools.installFailed"));
  // The CLI runs with Bun when it can, and with Node when Bun cannot run it.
  const runtime = yield* io(async () => detectRemotionRuntime(bun, cliEntry, projectDir));
  if (!runtime) return yield* failure(sourceText("error.localTools.installFailed"));
  const runtimePath = runtime;
  const browser = yield* io(async () =>
    runProcess(runtimePath, [cliEntry, "browser", "ensure"], {
      cwd: projectDir,
      signal: AbortSignal.any([signal, AbortSignal.timeout(TOOL_COMMAND_TIMEOUT_MS)]),
    }),
  );
  if (browser.code !== 0) return yield* failure(sourceText("error.localTools.installFailed"));
  const wrapper = yield* writeWrapper(paths, REMOTION_WRAPPER);
  return {
    tool: "remotion",
    status: installed ? "already-installed" : "installed",
    version: REMOTION_VERSION,
    command: "bun",
    args: [wrapper, "--cli", cliEntry, "--runtime", runtimePath],
  } satisfies LocalToolInstallResult;
});

export const installLocalTool = Effect.fn("LocalTools.install")(function* (options: {
  tool: LocalToolId;
  root: string;
  resourcesRoot: string;
  bunExecutable: () => string | null;
  signal: AbortSignal;
  fetch?: typeof fetch;
}) {
  const paths: ToolPaths = {
    root: options.root,
    resourcesRoot: options.resourcesRoot,
    wrappers: join(options.root, "wrappers"),
  };
  if (options.tool === "ffmpeg") {
    return yield* installFfmpeg(paths, options.signal, options.fetch ?? fetch);
  }
  return yield* installRemotion(paths, options.signal, options.bunExecutable);
});
