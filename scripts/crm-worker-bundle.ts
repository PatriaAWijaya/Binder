// Build the bundled Python runtime for the BINDER CRM worker and MCP sidecar.
// The output goes to resources/crm-worker. The output is a build product. Git ignores it.
// This script does not compile an installer. This script does not use the network.
//
// Usage:
//   bun scripts/crm-worker-bundle.ts --python-prefix /usr --out resources/crm-worker
//     [--platform linux] [--arch x64] [--worker plugins/crm-studio/worker/crm_worker.py]

import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { chmod, copyFile, cp, mkdir, readdir, realpath, rm, stat, writeFile } from "node:fs/promises";
import * as path from "node:path";

interface Options {
  prefix: string;
  out: string;
  platform: string;
  arch: string;
  worker: string;
}

interface Size {
  bytes: number;
  files: number;
}

const repoRoot = path.resolve(import.meta.dir, "..");

// These directory names do not go into the bundle.
const DROP_DIRS = new Set([
  "test",
  "tests",
  "idlelib",
  "tkinter",
  "turtledemo",
  "ensurepip",
  "venv",
  "lib2to3",
  "pydoc_data",
  "__pycache__",
  "site-packages",
  "distutils",
]);

// Step 1: Parse the command line. Throw an error for an unknown flag.
function parseArgs(argv: string[]): Options {
  const known = ["--python-prefix", "--out", "--platform", "--arch", "--worker"];
  const values = new Map<string, string>();
  for (let i = 0; i < argv.length; i += 2) {
    const flag = argv[i] ?? "";
    if (!known.includes(flag)) throw new Error(`Unknown flag: ${flag}`);
    const value = argv[i + 1];
    if (value === undefined || value.startsWith("--")) throw new Error(`Missing value for ${flag}`);
    values.set(flag, value);
  }
  const prefix = values.get("--python-prefix");
  const out = values.get("--out");
  if (!prefix) throw new Error("Missing required flag: --python-prefix");
  if (!out) throw new Error("Missing required flag: --out");
  const worker = values.get("--worker") ?? path.join(repoRoot, "plugins/crm-studio/worker/crm_worker.py");
  return {
    prefix: path.resolve(prefix),
    out: path.resolve(out),
    platform: values.get("--platform") ?? process.platform,
    arch: values.get("--arch") ?? process.arch,
    worker: path.resolve(worker),
  };
}

// Return the real path when the path exists. Return the resolved path when it does not.
async function realOrResolve(p: string): Promise<string> {
  return realpath(p).catch(() => path.resolve(p));
}

// Return true when child is equal to parent or is inside parent.
function inside(parent: string, child: string): boolean {
  const rel = path.relative(parent, child);
  return rel === "" || (!rel.startsWith("..") && !path.isAbsolute(rel));
}

// Get the stderr text from an error that execFileSync throws.
function stderrOf(e: unknown): string {
  if (typeof e === "object" && e !== null && "stderr" in e) {
    const s = e.stderr;
    if (typeof s === "string" || Buffer.isBuffer(s)) {
      const text = s.toString().trim();
      if (text) return text;
    }
  }
  return e instanceof Error ? e.message : String(e);
}

// Run a program. Throw an error with the first 500 characters of stderr if it fails.
function run(bin: string, args: string[], env: NodeJS.ProcessEnv): string {
  try {
    return execFileSync(bin, args, {
      env: { ...process.env, PYTHONPATH: undefined, ...env },
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
  } catch (e) {
    throw new Error(`Run failed for ${bin}: ${stderrOf(e).slice(0, 500)}`);
  }
}

// Find the Python binary in the source prefix. Return the real file path.
async function findPython(prefix: string, win: boolean): Promise<string> {
  // macOS framework builds: bin/python3 is a 34 KB launcher stub that
  // posix_spawns Resources/Python.app relative to libpython. Shipping
  // the stub breaks outside the framework. Ship the real app binary.
  if (!win) {
    const appBinary = path.join(prefix, "Resources", "Python.app", "Contents", "MacOS", "Python");
    if (existsSync(appBinary)) return realpath(appBinary);
  }
  const names = win ? ["python.exe", "bin/python.exe"] : ["bin/python3", "bin/python"];
  for (const n of names) {
    const p = path.join(prefix, n);
    if (existsSync(p)) return realpath(p);
  }
  if (!win) {
    const bins = await readdir(path.join(prefix, "bin")).catch(() => []);
    const hit = bins
      .filter((n) => /^python3\.\d+$/.test(n))
      .sort()
      .pop();
    if (hit) return realpath(path.join(prefix, "bin", hit));
  }
  throw new Error(`No Python binary found in ${prefix}`);
}

// Return false for each file or directory that the bundle must not contain.
function keep(src: string): boolean {
  const name = path.basename(src);
  if (DROP_DIRS.has(name) || name.startsWith("config-")) return false;
  if (name.endsWith(".pyc") || name.endsWith(".pyo")) return false;
  const inDynload = path.basename(path.dirname(src)) === "lib-dynload";
  if (inDynload && /^(_tkinter|_test|xxlimited)/.test(name)) return false;
  return true;
}

// Count the bytes and the files in a path.
async function measure(p: string): Promise<Size> {
  const s = await stat(p);
  if (!s.isDirectory()) return { bytes: s.size, files: 1 };
  const total: Size = { bytes: 0, files: 0 };
  for (const entry of await readdir(p)) {
    const m = await measure(path.join(p, entry));
    total.bytes += m.bytes;
    total.files += m.files;
  }
  return total;
}

const mb = (bytes: number): string => (bytes / (1024 * 1024)).toFixed(1);

// Setup
const opts = parseArgs(process.argv.slice(2));
const win = opts.platform === "win32";
if (opts.platform !== process.platform) {
  throw new Error(`Cannot run the bundled Python for ${opts.platform} on ${process.platform}`);
}
const prefix = await realOrResolve(opts.prefix);
const out = await realOrResolve(opts.out);
const workerSrc = await realOrResolve(opts.worker);
if (!existsSync(workerSrc)) throw new Error(`Worker entry not found: ${workerSrc}`);

// Step 6: Refuse to remove a dangerous directory. Then remove the old output.
for (const [label, p] of [
  ["the source prefix", prefix],
  ["the repository root", repoRoot],
  ["the worker entry", workerSrc],
] as const) {
  if (inside(out, p)) throw new Error(`Refuse to remove ${out}: it contains ${label}`);
}
const pythonSrc = await findPython(prefix, win);
await rm(out, { recursive: true, force: true });

// Step 2: Copy the Python binary. Copy the file, not the symlink.
const pythonRel = win ? "bin/python.exe" : "bin/python3";
const pythonOut = path.join(out, pythonRel);
await mkdir(path.dirname(pythonOut), { recursive: true });
await copyFile(pythonSrc, pythonOut);
await chmod(pythonOut, 0o755);

// Read the version. The libraries are not in the bundle yet, so use the source libraries.
const srcLibDirs = [path.join(prefix, "lib"), path.join(prefix, "lib64")].join(path.delimiter);
const ldEnv = (dirs: string): NodeJS.ProcessEnv => (opts.platform === "linux" ? { LD_LIBRARY_PATH: dirs } : {});
const versionText = run(pythonOut, ["--version"], ldEnv(srcLibDirs)).trim();
const versionMatch = /Python\s+(3\.\d+)\.\d+\S*/.exec(versionText);
const minor = versionMatch?.[1];
if (!minor) throw new Error(`Cannot parse the Python version: ${versionText}`);
const pythonVersion = versionText.replace(/^Python\s+/, "");

// Step 3: Copy the standard library. Remove the parts that the worker does not use.
const stdCandidates = win
  ? [path.join(prefix, "Lib")]
  : ["lib", "lib64"].map((d) => path.join(prefix, d, `python${minor}`));
const stdSrc = stdCandidates.find((p) => existsSync(p));
if (!stdSrc) throw new Error(`Standard library not found. Tried: ${stdCandidates.join(", ")}`);
const stdRel = win ? "Lib" : `lib/python${minor}`;
const stdOut = path.join(out, stdRel);
await cp(stdSrc, stdOut, { recursive: true, dereference: true, filter: keep });

// Step 4: Copy the shared libpython files. Keep the names. Do not copy .a files.
const libOut = path.join(out, "lib");
await mkdir(libOut, { recursive: true });
const libFiles: string[] = [];
for (const dir of ["lib", "lib64"]) {
  const names = await readdir(path.join(prefix, dir)).catch(() => []);
  for (const name of names) {
    if (!/^libpython3.*\.(so|dylib)(\..*)?$/.test(name)) continue;
    const dest = path.join(libOut, name);
    await cp(path.join(prefix, dir, name), dest, { dereference: true });
    if (!libFiles.includes(dest)) libFiles.push(dest);
  }
}

// Step 5: Copy the worker entry and the MCP sidecar entry. Both are
// standard library only and run on the same bundled Python. Write the
// frozen requirements file.
const workerDir = path.join(out, "worker");
await mkdir(workerDir, { recursive: true });
await copyFile(workerSrc, path.join(workerDir, "crm_worker.py"));
const mcpDir = path.join(out, "mcp");
await mkdir(mcpDir, { recursive: true });
await copyFile(path.join(repoRoot, "plugins/crm-studio/mcp/crm_mcp.py"), path.join(mcpDir, "crm_mcp.py"));
await writeFile(
  path.join(workerDir, "requirements.txt"),
  [`# Python version: ${pythonVersion}`, "# Standard library only.", "# No third party dependencies.", ""].join("\n"),
);

// On Windows the interpreter needs its DLLs beside it. Copy the DLLs
// folder and the python3xx.dll files from the prefix root. This layout is
// not proven on a real Windows machine yet.
if (win) {
  const dllsSrc = path.join(prefix, "DLLs");
  if (existsSync(dllsSrc)) await cp(dllsSrc, path.join(out, "DLLs"), { recursive: true, dereference: true });
  for (const name of await readdir(prefix).catch(() => [])) {
    if (/^python3.*\.dll$/i.test(name)) await copyFile(path.join(prefix, name), path.join(out, name));
  }
}

// Copy the licence. The CPython PSF licence must travel with the runtime.
// A system prefix keeps it in the standard library folder, as
// /usr/lib/python3.12/LICENSE.txt on Ubuntu. A source prefix keeps it at
// the root.
const licenceSrc = [
  path.join(prefix, "LICENSE"),
  path.join(prefix, "LICENSE.txt"),
  path.join(stdSrc, "LICENSE.txt"),
  path.join(prefix, "lib", `python${minor}`, "LICENSE.txt"),
].find((p) => existsSync(p));
if (licenceSrc) {
  await copyFile(licenceSrc, path.join(out, "LICENSE"));
} else {
  await writeFile(
    path.join(out, "LICENSE"),
    "The CPython PSF licence must travel with this runtime.\nThe build script did not find a licence file in the source prefix.\n",
  );
}

// Step 7: Measure each component. Write the manifest. The manifest is not in the totals.
const bin = await measure(path.join(out, "bin"));
const stdlib = await measure(stdOut);
const worker = await measure(workerDir);
let libBytes = 0;
for (const f of libFiles) libBytes += (await measure(f)).bytes;
const total = await measure(out);
const mcp = await measure(mcpDir);
const components = { bin: bin.bytes, stdlib: stdlib.bytes, libpython: libBytes, worker: worker.bytes, mcp: mcp.bytes };
const manifest = {
  pythonVersion,
  platform: opts.platform,
  arch: opts.arch,
  licenceFound: licenceSrc !== undefined,
  components,
  totalBytes: total.bytes,
  fileCount: total.files,
  workerEntry: "worker/crm_worker.py",
  mcpEntry: "mcp/crm_mcp.py",
  pythonEntry: pythonRel,
};
await writeFile(path.join(out, "bundle-manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);

for (const [label, bytes] of Object.entries(components)) {
  process.stdout.write(`${label.padEnd(10)} ${mb(bytes).padStart(7)} MB\n`);
}
process.stdout.write(`${"total".padEnd(10)} ${mb(total.bytes).padStart(7)} MB\n`);
process.stdout.write(`files      ${total.files}\n`);

// macOS: the copied interpreter still points at the build machine
// Python framework (Homebrew on the CI runner), which does not exist
// on a user Mac. Relink it to the libpython shipped in this bundle
// and ad-hoc sign, or activation dies with dyld Library not loaded.
if (opts.platform === "darwin") {
  const libName = libFiles.map((f) => path.basename(f)).find((n) => /^libpython3\.\d+\.dylib$/.test(n));
  if (!libName) throw new Error("No libpython dylib in bundle to relink the macOS interpreter");
  const bundled = `@executable_path/../lib/${libName}`;
  const deps = run("otool", ["-L", pythonOut], {})
    .split("\n")
    .slice(1)
    .map((line) => line.trim().split(" (")[0] ?? "")
    .filter((dep) => dep.includes("Python.framework") || /libpython3/.test(dep));
  for (const dep of deps) {
    execFileSync("install_name_tool", ["-change", dep, bundled, pythonOut]);
  }
  execFileSync("install_name_tool", ["-id", bundled, path.join(libOut, libName)]);
  execFileSync("codesign", ["--force", "--sign", "-", pythonOut]);
  execFileSync("codesign", ["--force", "--sign", "-", path.join(libOut, libName)]);
  const after = run("otool", ["-L", pythonOut], {});
  if (after.includes("Python.framework") || after.includes("/opt/homebrew")) {
    throw new Error(`Bundled Python still references the build machine: ${after}`);
  }
}

// Step 8: Self test. Run the bundled Python with an isolated environment.
// No DYLD_LIBRARY_PATH on macOS: the relinked interpreter must start
// exactly as the app will spawn it on a user machine.
const testScript = "import csv, json, urllib.request, http.server, hmac, uuid, sys; print(sys.version.split()[0])";
const testVersion = run(pythonOut, ["-c", testScript], {
  PYTHONHOME: out,
  PYTHONNOUSERSITE: "1",
  PYTHONDONTWRITEBYTECODE: "1",
  ...(opts.platform === "linux" ? { LD_LIBRARY_PATH: path.join(out, "lib") } : {}),
});
process.stdout.write(`self test  ok python ${testVersion.trim()}\n`);
