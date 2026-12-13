/**
 * Fail fast before an installer compile. electron-builder only warns and
 * skips a missing extraResources source, so without this gate an installer
 * could ship without the WAHA or CRM Python sidecar and CRM Studio would
 * fail on the user machine. The dist scripts run this gate first.
 *
 * Usage: bun scripts/check-crm-packaging.ts [--platform darwin|win32|linux]
 *   [--arch x64|arm64] [--root <dir>]
 * Platform and arch default to this machine. The bundle manifests must
 * match the target, so an x64 bundle cannot ship in an arm64 installer.
 */
import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";

// Command line options after parsing.
interface Options {
  platform: "darwin" | "win32" | "linux";
  arch: "x64" | "arm64";
  root: string;
}

const PLATFORMS = ["darwin", "win32", "linux"] as const;
const ARCHES = ["x64", "arm64"] as const;
const FORBIDDEN_SCRIPTS = new Set(["install.sh", "install-crm-studio.bat", "install-crm-studio.ps1"]);

const wahaManifestSchema = z.looseObject({
  engine: z.string(),
  platform: z.string(),
  arch: z.string(),
  missing: z.array(z.unknown()),
  totalBytes: z.number(),
});

const crmManifestSchema = z.looseObject({
  platform: z.string(),
  arch: z.string(),
  licenceFound: z.boolean(),
  totalBytes: z.number(),
  components: z.looseObject({ mcp: z.number() }),
});

// Parse the command line. Throw on an unknown flag or a missing value.
function parseArgs(argv: string[]): Options {
  const values: Record<string, string> = {};
  const known = new Set(["--platform", "--arch", "--root"]);
  for (let i = 0; i < argv.length; i += 2) {
    const flag = argv[i] ?? "";
    if (!known.has(flag)) throw new Error(`Unknown flag: ${flag}`);
    const value = argv[i + 1];
    if (value === undefined || value.startsWith("--")) throw new Error(`Missing value for ${flag}`);
    values[flag] = value;
  }
  const platform = values["--platform"] ?? process.platform;
  const arch = values["--arch"] ?? process.arch;
  const isPlatform = (v: string): v is Options["platform"] => PLATFORMS.some((p) => p === v);
  const isArch = (v: string): v is Options["arch"] => ARCHES.some((a) => a === v);
  if (!isPlatform(platform)) throw new Error(`Invalid platform: ${platform}`);
  if (!isArch(arch)) throw new Error(`Invalid arch: ${arch}`);
  return {
    platform,
    arch,
    root: path.resolve(values["--root"] ?? path.join(import.meta.dir, "..")),
  };
}

const failures: string[] = [];
const fail = (reason: string): void => {
  failures.push(`FAIL ${reason}`);
};

async function isFile(p: string): Promise<boolean> {
  try {
    return (await stat(p)).isFile();
  } catch {
    return false;
  }
}

async function isDir(p: string): Promise<boolean> {
  try {
    return (await stat(p)).isDirectory();
  } catch {
    return false;
  }
}

async function readTextOrNull(p: string): Promise<string | null> {
  try {
    return await readFile(p, "utf8");
  } catch {
    return null;
  }
}

// Check that a required file exists. Report a failure if it does not.
async function requireFile(base: string, rel: string, label: string): Promise<boolean> {
  const ok = await isFile(path.join(base, rel));
  if (!ok) fail(`${label}: missing file ${rel}`);
  return ok;
}

// Check that a license file exists and matches a pattern.
async function requireLicense(base: string, label: string, pattern: RegExp, name: string): Promise<void> {
  const text = await readTextOrNull(path.join(base, "LICENSE"));
  if (text === null) fail(`${label}: missing file LICENSE`);
  else if (!pattern.test(text)) fail(`${label}: LICENSE does not contain "${name}"`);
}

// Read a manifest and validate it with zod. Return null on any error.
async function readManifest<T extends z.ZodTypeAny>(
  base: string,
  label: string,
  schema: T,
): Promise<z.infer<T> | null> {
  const text = await readTextOrNull(path.join(base, "bundle-manifest.json"));
  if (text === null) {
    fail(`${label}: missing file bundle-manifest.json`);
    return null;
  }
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch (error) {
    fail(
      `${label}: bundle-manifest.json is not valid JSON (${error instanceof Error ? error.message : String(error)})`,
    );
    return null;
  }
  const result = schema.safeParse(json);
  if (!result.success) {
    const detail = result.error.issues.map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`).join("; ");
    fail(`${label}: bundle-manifest.json is invalid (${detail})`);
    return null;
  }
  return result.data;
}

// Check that the manifest platform and arch match the CLI target.
function checkTarget(label: string, manifest: { platform: string; arch: string }, opts: Options): void {
  if (manifest.platform !== opts.platform) {
    fail(`${label}: manifest platform is "${manifest.platform}", expected "${opts.platform}"`);
  }
  if (manifest.arch !== opts.arch) {
    fail(`${label}: manifest arch is "${manifest.arch}", expected "${opts.arch}"`);
  }
}

// Walk a directory and report forbidden install scripts. Skip node_modules.
async function findInstallScripts(dir: string, base: string = dir): Promise<string[]> {
  const found: string[] = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "node_modules") continue;
      found.push(...(await findInstallScripts(full, base)));
    } else if (FORBIDDEN_SCRIPTS.has(entry.name.toLowerCase())) {
      found.push(path.relative(base, full));
    }
  }
  return found;
}

async function checkNoInstallScripts(dir: string, label: string): Promise<void> {
  for (const rel of await findInstallScripts(dir)) fail(`${label}: forbidden install script ${rel}`);
}

// Check 1: electron-builder.yml must list both bundles and the asarUnpack entries.
async function checkBuilderConfig(opts: Options): Promise<void> {
  const text = await readTextOrNull(path.join(opts.root, "electron-builder.yml"));
  if (text === null) {
    fail("electron-builder.yml: file is missing or not readable");
    return;
  }
  const required = [
    "from: resources/waha",
    // electron-builder drops a root node_modules from extraResources, so
    // the WAHA dependencies need their own entry or the packaged sidecar
    // ships with no dependencies (Linux v0.1.6 build, 13 Dec 2026).
    "from: resources/waha/node_modules",
    "from: resources/crm-worker",
    "out/main/crm-service-host.js",
    "out/main/crm-whatsapp-launcher.js",
    "node_modules/@electric-sql/pglite/**/*",
  ];
  for (const needle of required) {
    if (!text.includes(needle)) fail(`electron-builder.yml: missing "${needle}"`);
  }
}

// Check 2: WAHA bundle. Return totalBytes or null.
async function checkWaha(opts: Options): Promise<number | null> {
  const label = "resources/waha";
  const dir = path.join(opts.root, "resources", "waha");
  if (!(await isDir(dir))) {
    fail(`${label}: directory is missing`);
    return null;
  }
  await requireFile(dir, path.join("dist", "main.js"), label);
  await requireLicense(dir, label, /Apache License/, "Apache License");
  await requireFile(dir, "NOTICE", label);
  const manifest = await readManifest(dir, label, wahaManifestSchema);
  if (manifest) {
    if (manifest.engine !== "NOWEB") fail(`${label}: manifest engine is "${manifest.engine}", expected "NOWEB"`);
    checkTarget(label, manifest, opts);
    if (manifest.missing.length !== 0) fail(`${label}: manifest missing array is not empty`);
    if (!(manifest.totalBytes > 0)) fail(`${label}: manifest totalBytes must be greater than 0`);
  }
  await checkNoInstallScripts(dir, label);
  return manifest ? manifest.totalBytes : null;
}

// Check 3 and 4: CRM worker bundle. Return totalBytes or null.
async function checkCrmWorker(opts: Options): Promise<number | null> {
  const label = "resources/crm-worker";
  const dir = path.join(opts.root, "resources", "crm-worker");
  if (!(await isDir(dir))) {
    fail(`${label}: directory is missing`);
    return null;
  }
  await requireFile(dir, path.join("worker", "crm_worker.py"), label);
  await requireFile(dir, path.join("mcp", "crm_mcp.py"), label);
  await requireFile(dir, path.join("bin", opts.platform === "win32" ? "python.exe" : "python3"), label);
  await requireLicense(dir, label, /PYTHON SOFTWARE FOUNDATION/i, "PYTHON SOFTWARE FOUNDATION");
  const manifest = await readManifest(dir, label, crmManifestSchema);
  if (manifest) {
    checkTarget(label, manifest, opts);
    if (manifest.licenceFound !== true) fail(`${label}: manifest licenceFound is not true`);
    if (!(manifest.totalBytes > 0)) fail(`${label}: manifest totalBytes must be greater than 0`);
    if (!(manifest.components.mcp > 0)) fail(`${label}: manifest components.mcp must be greater than 0`);
  }
  await checkNoInstallScripts(dir, label);
  if (opts.platform === "win32") {
    let hasDll = false;
    for (const sub of ["", "DLLs"]) {
      try {
        const entries = await readdir(path.join(dir, sub), { withFileTypes: true });
        if (entries.some((e) => e.isFile() && e.name.toLowerCase().endsWith(".dll"))) hasDll = true;
      } catch {
        // The folder does not exist. Go to the next folder.
      }
    }
    if (!hasDll) fail(`${label}: no .dll file in the bundle root or DLLs folder`);
  }
  return manifest ? manifest.totalBytes : null;
}

async function main(): Promise<void> {
  const opts = parseArgs(process.argv.slice(2));
  await checkBuilderConfig(opts);
  const wahaBytes = await checkWaha(opts);
  const crmBytes = await checkCrmWorker(opts);
  if (failures.length > 0) {
    for (const line of failures) process.stderr.write(`${line}\n`);
    process.exit(1);
  }
  process.stdout.write(`OK ${opts.platform} ${opts.arch} waha=${wahaBytes} bytes crm-worker=${crmBytes} bytes\n`);
}

await main();
