/**
 * CRM Studio runs standalone with its own UI. BINDER only connects to it, so
 * no CRM Studio runtime may ship in the BINDER installer: no WAHA bundle, no
 * CRM Python worker, no CRM service host or WhatsApp launcher, no PGlite.
 * This gate fails the dist scripts if any of those creep back into
 * electron-builder.yml.
 *
 * Usage: bun scripts/check-crm-packaging.ts [--root <dir>]
 */
import { readFile } from "node:fs/promises";
import path from "node:path";

const rootIndex = process.argv.indexOf("--root");
const root = rootIndex >= 0 ? (process.argv[rootIndex + 1] ?? ".") : ".";
const builder = await readFile(path.join(root, "electron-builder.yml"), "utf8");

const forbidden = [
  "resources/waha",
  "resources/crm-worker",
  "crm-service-host",
  "crm-whatsapp-launcher",
  "@electric-sql/pglite",
];
const found = forbidden.filter((needle) => builder.includes(needle));
if (found.length > 0) {
  process.stderr.write(
    `CRM Studio runtime must not ship in BINDER, found in electron-builder.yml: ${found.join(", ")}\n`,
  );
  process.exit(1);
}
process.stdout.write("check-crm-packaging: no CRM Studio runtime in BINDER packaging\n");
