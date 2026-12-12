/**
 * Release gate: no tester or personal content in what ships.
 *
 * Scans the given files or directories as raw bytes, so an `app.asar`, an
 * extracted app bundle, or a catalog snapshot all work the same way. With no
 * arguments it scans the plugin catalog sources that flow into the bundle,
 * which is the pre-release check. A hit fails the gate.
 *
 * Usage: bun scripts/check-bundle-content.ts [path ...]
 */
import { readdir, readFile, stat } from "node:fs/promises";
import { join, relative } from "node:path";

const FORBIDDEN: readonly { pattern: string; reason: string }[] = [
  // The bare word install.sh also appears in third-party skill documents
  // inside the skill catalog, where it describes excluded installer scripts.
  // The forbidden shape is the instruction to run one, which is what the
  // CRM Studio page used to tell users.
  { pattern: "run install.sh", reason: "terminal install instructions must not reach users" },
  { pattern: "install the package first", reason: "terminal install instructions must not reach users" },
  { pattern: "Find 10 restaurants in Surabaya", reason: "CRM pilot tester prompt" },
  { pattern: "restaurants in Surabaya", reason: "CRM pilot tester content" },
  { pattern: "mitra fajar", reason: "tester company name from the owner account" },
];

const DEFAULT_PATHS = [
  "marketplace/plugin-catalog",
  "resources/plugin-catalog",
  "src/renderer/src/features/settings/marketplace-plugin-catalog.ts",
  "apps/auth-api/src/lib/plugin-catalog.generated.ts",
  "apps/mobile/src/features/marketplace/model/plugin-catalog.generated.ts",
];

async function filesUnder(path: string): Promise<string[]> {
  const info = await stat(path).catch(() => null);
  if (!info) return [];
  if (info.isFile()) return [path];
  const entries = await readdir(path, { withFileTypes: true });
  const nested = await Promise.all(
    entries.filter((entry) => entry.name !== "node_modules").map((entry) => filesUnder(join(path, entry.name))),
  );
  return nested.flat();
}

async function main(): Promise<void> {
  const roots = process.argv.slice(2);
  const paths = roots.length > 0 ? roots : DEFAULT_PATHS;
  const files = (await Promise.all(paths.map(filesUnder))).flat();
  const hits: string[] = [];
  for (const file of files) {
    const bytes = await readFile(file);
    const text = bytes.toString("utf8").toLowerCase();
    for (const { pattern, reason } of FORBIDDEN) {
      if (text.includes(pattern.toLowerCase())) {
        hits.push(`${relative(process.cwd(), file)}: "${pattern}" (${reason})`);
      }
    }
  }
  if (hits.length > 0) {
    process.stderr.write(`check-bundle-content: ${hits.length} forbidden hit(s) in shipped content:\n`);
    for (const hit of hits) process.stderr.write(`  ${hit}\n`);
    process.exit(1);
  }
  process.stdout.write(`check-bundle-content: clean, ${files.length} file(s) scanned, 0 forbidden hits.\n`);
}

await main();
