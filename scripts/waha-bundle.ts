/**
 * Prepares the WAHA NOWEB sidecar bundle for `resources/waha`.
 *
 * The bundle is a build output, not a repository file. Run this on the
 * machine that builds each platform installer, from a WAHA checkout whose
 * `dist` and production `node_modules` are already built for that platform:
 *
 *   bun scripts/waha-bundle.ts --source /path/to/waha --out resources/waha
 *
 * What it keeps: `dist` without the dashboard, tests, maps, and type
 * declarations, plus the production dependency closure for the NOWEB engine.
 * What it drops: Chromium and the WEBJS, WPP, and GOWS engines. The WAHA
 * session manager loads every engine module at boot, so the three unused
 * engine session modules become small stubs that refuse honestly if a
 * session ever asks for them. The app always sets
 * `WHATSAPP_DEFAULT_ENGINE=NOWEB` and disables the dashboard and Swagger.
 * Native packages for other platforms and architectures are dropped, so
 * `--platform` and `--arch` name the installer target. Native addons must
 * match the Electron ABI of the packaged app. That rebuild belongs to the
 * packaging stage and is not proven by this script.
 *
 * The WAHA Apache 2.0 licence travels with the bundle as `LICENSE`, with a
 * `NOTICE` that names the origin and the changes made here. The script
 * prints the measured size per component and writes `bundle-manifest.json`
 * beside the bundle. It compiles no installer and starts no gateway.
 */
import { statSync } from "node:fs";
import { cp, mkdir, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { basename, join, resolve } from "node:path";
import { z } from "zod";

interface Args {
  source: string;
  out: string;
  platform: string;
  arch: string;
}

function parseArgs(argv: string[]): Args {
  const args: Args = { source: "", out: "", platform: process.platform, arch: process.arch };
  for (let index = 0; index < argv.length; index += 1) {
    const flag = argv[index];
    const value = argv[index + 1];
    if (!value) throw new Error(`Missing value for ${flag}`);
    if (flag === "--source") args.source = value;
    else if (flag === "--out") args.out = value;
    else if (flag === "--platform") args.platform = value;
    else if (flag === "--arch") args.arch = value;
    else throw new Error(`Unknown flag ${flag}`);
    index += 1;
  }
  if (!args.source || !args.out) {
    throw new Error("Usage: bun scripts/waha-bundle.ts --source /path/to/waha --out resources/waha");
  }
  return args;
}

/** Direct dependencies the NOWEB bundle must not carry. */
const EXCLUDED_ROOTS = new Set(["puppeteer", "whatsapp-web.js", "@wppconnect-team/wppconnect", "@wppconnect/wa-js"]);

function isExcludedRoot(name: string): boolean {
  return EXCLUDED_ROOTS.has(name) || name.startsWith("@types/");
}

/**
 * Native packages carry their platform in the name. Keep only the target.
 * A musl build is not the glibc build, and the wasm fallback is not kept
 * beside a native build.
 */
function platformMatches(name: string, platform: string, arch: string): boolean {
  const lower = name.toLowerCase();
  const markers = ["darwin", "win32", "linuxmusl", "linux", "freebsd", "android", "wasm32", "musl"];
  if (!markers.some((marker) => lower.includes(marker))) return true;
  if (lower.includes("musl") || lower.includes("wasm32")) return false;
  if (platform === "linux") return lower.includes(`linux-${arch}`) || lower.includes(`linux_${arch}`);
  if (platform === "darwin") return lower.includes(`darwin-${arch}`) || lower.includes(`darwin_${arch}`);
  if (platform === "win32") return lower.includes(`win32-${arch}`) || lower.includes(`win32_${arch}`);
  return lower.includes(platform);
}

interface PackageJson {
  dependencies?: Record<string, string>;
  optionalDependencies?: Record<string, string>;
}

const packageJsonSchema = z.object({
  dependencies: z.record(z.string(), z.string()).optional(),
  optionalDependencies: z.record(z.string(), z.string()).optional(),
});

async function readPackageJson(dir: string): Promise<PackageJson | null> {
  try {
    return packageJsonSchema.parse(JSON.parse(await readFile(join(dir, "package.json"), "utf8")));
  } catch {
    return null;
  }
}

async function exists(path: string): Promise<boolean> {
  try {
    await stat(path);
    return true;
  } catch {
    return false;
  }
}

async function dirSize(dir: string): Promise<number> {
  let total = 0;
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) total += await dirSize(path);
    else if (entry.isFile()) total += (await stat(path)).size;
  }
  return total;
}

const PRUNED_DIRS = new Set([
  "test",
  "tests",
  "__tests__",
  "example",
  "examples",
  "docs",
  "doc",
  "coverage",
  ".github",
]);

function keepPackageFile(relative: string): boolean {
  const parts = relative.split("/");
  const name = parts.at(-1) ?? "";
  // Only the top level of a package is pruned by name. Nested folders with
  // these names can be runtime code, as yaml/dist/doc is.
  if (parts[0] && PRUNED_DIRS.has(parts[0])) return false;
  if (name.endsWith(".map") || name.endsWith(".d.ts") || name.endsWith(".test.js")) return false;
  if (name.endsWith(".md") && !/^(LICENSE|NOTICE|COPYING|README)/iu.test(name)) return false;
  // Native build trees keep only the addon itself. Other packages ship
  // their entry under build/src, so only build/Release is pruned.
  if (parts[0] === "build" && parts[1] === "Release") return name.endsWith(".node");
  if (parts[0] === "deps") return false;
  if (name === "binding.gyp") return false;
  return true;
}

async function copyPackage(from: string, to: string): Promise<void> {
  await cp(from, to, {
    recursive: true,
    dereference: true,
    filter: (source) => {
      const relative = source.slice(from.length).replace(/^\//u, "");
      if (!relative) return true;
      // Directories pass unless their top level is pruned, so a kept file
      // under build/Release is still reached.
      if (statSync(source).isDirectory()) {
        const top = relative.split("/")[0] ?? "";
        return !PRUNED_DIRS.has(top) && top !== "deps";
      }
      return keepPackageFile(relative);
    },
  });
}

function engineStub(engine: string, sessionClass: string, mediaClass: string): string {
  return `"use strict";
// Stub written by scripts/waha-bundle.ts. This BINDER bundle carries the
// NOWEB engine only. The WAHA session manager loads every engine module at
// boot, so this file keeps the names it reads and refuses honestly if a
// session ever asks for the ${engine} engine.
Object.defineProperty(exports, "__esModule", { value: true });
class ${sessionClass} {
  constructor() {
    throw new Error("The ${engine} WhatsApp engine is not in this bundle. This bundle uses NOWEB only.");
  }
}
class ${mediaClass} {
  constructor() {
    throw new Error("The ${engine} WhatsApp engine is not in this bundle. This bundle uses NOWEB only.");
  }
}
exports.${sessionClass} = ${sessionClass};
exports.${mediaClass} = ${mediaClass};
`;
}

const GOWS_BOOTSTRAP_STUB = `"use strict";
// Stub written by scripts/waha-bundle.ts. This BINDER bundle carries the
// NOWEB engine only, so the GOWS subprocess bootstrap refuses honestly.
Object.defineProperty(exports, "__esModule", { value: true });
class GowsBootstrap {
  constructor() {
    throw new Error("The GOWS WhatsApp engine is not in this bundle. This bundle uses NOWEB only.");
  }
}
function isUnixSocket(value) {
  return typeof value === "string" && value.startsWith("/");
}
exports.GowsBootstrap = GowsBootstrap;
exports.isUnixSocket = isUnixSocket;
`;

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));
  const source = resolve(args.source);
  const out = resolve(args.out);
  if (out === source || basename(out) !== "waha") {
    throw new Error("The output directory must be named waha and must differ from the source.");
  }
  if (!(await exists(join(source, "dist", "main.js")))) {
    throw new Error(`No built WAHA entry at ${join(source, "dist", "main.js")}. Build WAHA first.`);
  }
  const licence = await readFile(join(source, "LICENSE"), "utf8").catch(() => null);
  if (!licence?.includes("Apache License")) {
    throw new Error("The WAHA source has no Apache licence file to carry into the bundle.");
  }
  const rootPackage = await readPackageJson(source);
  if (!rootPackage?.dependencies) throw new Error("The WAHA source has no package.json dependencies.");

  await rm(out, { recursive: true, force: true });
  await mkdir(join(out, "node_modules"), { recursive: true });

  // The dist tree, without the dashboard and the unused engines.
  const distFrom = join(source, "dist");
  const distTo = join(out, "dist");
  await cp(distFrom, distTo, {
    recursive: true,
    dereference: true,
    filter: (path) => {
      const relative = path.slice(distFrom.length).replace(/^\//u, "");
      if (!relative) return true;
      const parts = relative.split("/");
      if (parts[0] === "dashboard" || parts[0] === "__tests__") return false;
      if (
        parts[0] === "core" &&
        parts[1] === "engines" &&
        (parts[2] === "webjs" || parts[2] === "wpp" || parts[2] === "gows")
      ) {
        // Keep the module names the boot path loads. They are replaced by
        // stubs below. The GOWS proto helper is pure and stays as built.
        const keep = new Set([
          "core/engines/webjs/session.webjs.core.js",
          "core/engines/wpp/session.wpp.core.js",
          "core/engines/gows/session.gows.core.js",
          "core/engines/gows/GowsBootstrap.js",
          "core/engines/gows/waproto.js",
        ]);
        return keep.has(relative) || parts.length <= 3;
      }
      const name = parts.at(-1) ?? "";
      if (name.endsWith(".map") || name.endsWith(".d.ts") || name.endsWith(".test.js")) return false;
      if (name.endsWith(".tsbuildinfo")) return false;
      return true;
    },
  });
  await writeFile(
    join(distTo, "core", "engines", "webjs", "session.webjs.core.js"),
    engineStub("WEBJS", "WhatsappSessionWebJSCore", "WEBJSEngineMediaProcessor"),
  );
  await writeFile(
    join(distTo, "core", "engines", "wpp", "session.wpp.core.js"),
    engineStub("WPP", "WhatsappSessionWPPCore", "WPPEngineMediaProcessor"),
  );
  await writeFile(
    join(distTo, "core", "engines", "gows", "session.gows.core.js"),
    engineStub("GOWS", "WhatsappSessionGoWSCore", "GOWSEngineMediaProcessor"),
  );
  await writeFile(join(distTo, "core", "engines", "gows", "GowsBootstrap.js"), GOWS_BOOTSTRAP_STUB);

  // The production dependency closure for NOWEB.
  const sourceModules = join(source, "node_modules");
  const queue = Object.keys(rootPackage.dependencies).filter((name) => !isExcludedRoot(name));
  const kept = new Set<string>();
  const missing: string[] = [];
  while (queue.length > 0) {
    const name = queue.shift();
    if (!name || kept.has(name) || isExcludedRoot(name)) continue;
    if (!platformMatches(name, args.platform, args.arch)) continue;
    const dir = join(sourceModules, name);
    if (!(await exists(dir))) {
      missing.push(name);
      continue;
    }
    kept.add(name);
    const pkg = await readPackageJson(dir);
    for (const dep of Object.keys(pkg?.dependencies ?? {})) queue.push(dep);
    for (const dep of Object.keys(pkg?.optionalDependencies ?? {})) {
      if (await exists(join(sourceModules, dep))) queue.push(dep);
    }
    // Nested copies can be a different version with their own dependencies,
    // as pino-pretty carries readable-stream 4 beside the top level 3. Those
    // dependencies resolve upward, so they belong in the closure too.
    const nestedRoot = join(dir, "node_modules");
    if (await exists(nestedRoot)) {
      for (const entry of await readdir(nestedRoot, { withFileTypes: true })) {
        if (!entry.isDirectory()) continue;
        const nestedDirs = entry.name.startsWith("@")
          ? (await readdir(join(nestedRoot, entry.name), { withFileTypes: true }))
              .filter((child) => child.isDirectory())
              .map((child) => join(nestedRoot, entry.name, child.name))
          : [join(nestedRoot, entry.name)];
        for (const nestedDir of nestedDirs) {
          const nestedPkg = await readPackageJson(nestedDir);
          for (const dep of Object.keys(nestedPkg?.dependencies ?? {})) {
            if (!(await exists(join(nestedRoot, dep)))) queue.push(dep);
          }
          for (const dep of Object.keys(nestedPkg?.optionalDependencies ?? {})) {
            if (await exists(join(sourceModules, dep))) queue.push(dep);
          }
        }
      }
    }
  }
  if (missing.length > 0) {
    throw new Error(
      `The WAHA source is missing ${missing.length} production package(s): ${missing.join(", ")}. ` +
        "Install the WAHA production dependencies for this platform first. A bundle with a missing package must not ship.",
    );
  }
  for (const name of [...kept].sort()) {
    await copyPackage(join(sourceModules, name), join(out, "node_modules", name));
  }

  // Licence and notice travel with the bundle.
  await writeFile(join(out, "LICENSE"), licence);
  await writeFile(
    join(out, "NOTICE"),
    [
      "WAHA, the WhatsApp HTTP API, is bundled here under the Apache License 2.0.",
      "The full licence text is in the LICENSE file beside this notice.",
      "Origin: the WAHA project by devlikeapro, https://github.com/devlikeapro/waha",
      "",
      "Changes made for BINDER by scripts/waha-bundle.ts:",
      "The dashboard, tests, source maps, and type declarations are removed.",
      "The WEBJS, WPP, and GOWS engine modules are replaced by stubs that",
      "refuse honestly. This bundle runs the NOWEB engine only, with the",
      "dashboard and Swagger disabled by the app.",
      "Only production dependencies for the target platform are kept.",
      "",
    ].join("\n"),
  );
  await writeFile(
    join(out, "package.json"),
    `${JSON.stringify(
      {
        name: "waha-sidecar",
        private: true,
        license: "Apache-2.0",
        main: "dist/main.js",
        binder: { engine: "NOWEB", platform: args.platform, arch: args.arch },
      },
      null,
      2,
    )}\n`,
  );

  const distBytes = await dirSize(distTo);
  const modulesBytes = await dirSize(join(out, "node_modules"));
  const totalBytes = await dirSize(out);
  const manifest = {
    engine: "NOWEB",
    platform: args.platform,
    arch: args.arch,
    packages: kept.size,
    missing,
    distBytes,
    nodeModulesBytes: modulesBytes,
    totalBytes,
  };
  await writeFile(join(out, "bundle-manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);
  const mb = (bytes: number): string => `${(bytes / 1024 / 1024).toFixed(1)} MiB`;
  process.stdout.write(
    `waha bundle: ${kept.size} packages, dist ${mb(distBytes)}, node_modules ${mb(modulesBytes)}, total ${mb(totalBytes)}\n`,
  );
  if (missing.length > 0) process.stdout.write(`missing packages: ${missing.join(", ")}\n`);
}

await main();
