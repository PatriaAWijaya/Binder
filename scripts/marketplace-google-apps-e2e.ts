// Proves the Google Workspace apps and Meta Ads show in the Marketplace Apps
// catalog and that search finds them by name and by ecosystem. The desktop
// catalog once lost the six Google entries while the backend Google sign-in
// stayed, so search "google" found nothing and "gmail" found only Composio.
// This check reads the generated catalog, the same matchesApp the Apps tab
// uses, and the Google sign-in scopes keyed by MCP address. It connects no
// account and sends no credential. Writes
// .openbot-build/marketplace-google-apps/report.json.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { GOOGLE_MCP_SCOPES } from "../src/backend/google-mcp-sign-in";
import { MARKETPLACE_PLUGINS } from "../src/renderer/src/features/settings/marketplace-plugin-catalog";

const OUT = resolve(import.meta.dirname, "../.openbot-build/marketplace-google-apps");

const GOOGLE = [
  { slug: "gmail", name: "Gmail", url: "https://gmailmcp.googleapis.com/mcp/v1" },
  { slug: "google-calendar", name: "Google Calendar", url: "https://calendarmcp.googleapis.com/mcp/v1" },
  { slug: "google-drive", name: "Google Drive", url: "https://drivemcp.googleapis.com/mcp/v1" },
  { slug: "google-docs", name: "Google Docs", url: "https://docsmcp.googleapis.com/mcp/v1" },
  { slug: "google-sheets", name: "Google Sheets", url: "https://sheetsmcp.googleapis.com/mcp/v1" },
  { slug: "google-slides", name: "Google Slides", url: "https://slidesmcp.googleapis.com/mcp/v1" },
] as const;

const failures: string[] = [];
const check = (ok: boolean, label: string) => {
  if (!ok) failures.push(label);
};

// The Apps tab search matches name, tagline, and creator (matchesApp in
// packages/ui marketplace-view.ts). That module pulls JSX types into the node
// typecheck, so this script mirrors the three fields and asserts the source
// still checks the creator.
const viewSource = await readFile(
  resolve(import.meta.dirname, "../packages/ui/src/features/marketplace/marketplace-view.ts"),
  "utf8",
);
check(viewSource.includes("app.plugin.creatorName"), "matchesApp no longer matches the creator");
const search = (query: string) => {
  const text = query.trim().toLowerCase();
  return MARKETPLACE_PLUGINS.filter(
    (plugin) =>
      plugin.name.toLowerCase().includes(text) ||
      plugin.tagline.toLowerCase().includes(text) ||
      plugin.creatorName.toLowerCase().includes(text),
  ).map((plugin) => plugin.name);
};

for (const expected of GOOGLE) {
  const plugin = MARKETPLACE_PLUGINS.find((entry) => entry.slug === expected.slug);
  check(plugin !== undefined, `${expected.slug} missing from catalog`);
  if (!plugin) continue;
  check(plugin.name === expected.name, `${expected.slug} name is ${plugin.name}`);
  check(plugin.creatorName === "Google", `${expected.slug} creator is ${plugin.creatorName}`);
  check(plugin.iconUrl?.includes("gstatic.com") === true, `${expected.slug} icon missing`);
  const app = plugin.apps[0];
  check(
    app !== undefined && app.server.transport === "http" && app.server.url === expected.url,
    `${expected.slug} server address wrong`,
  );
  check(
    app !== undefined && Array.isArray(app.server.auth) && app.server.auth.some((flow) => flow.kind === "oauth-app"),
    `${expected.slug} has no own-client sign-in flow`,
  );
  check((GOOGLE_MCP_SCOPES[expected.url] ?? "").length > 0, `${expected.slug} has no Google sign-in scopes`);
}

const googleHits = search("google");
check(
  JSON.stringify(googleHits) === JSON.stringify(GOOGLE.map((entry) => entry.name)),
  `search google gave ${JSON.stringify(googleHits)}`,
);
const gmailHits = search("gmail");
check(gmailHits[0] === "Gmail", `search gmail gave ${JSON.stringify(gmailHits)}`);

const metaAds = MARKETPLACE_PLUGINS.find((entry) => entry.slug === "meta-ads");
check(metaAds !== undefined, "meta-ads missing from catalog");
check(search("meta").includes("Meta Ads"), `search meta gave ${JSON.stringify(search("meta"))}`);
check(search("threads").includes("CRM Studio"), `search threads gave ${JSON.stringify(search("threads"))}`);

const report = {
  plugins: MARKETPLACE_PLUGINS.length,
  google: GOOGLE.map((entry) => ({
    slug: entry.slug,
    url: entry.url,
    scopes: GOOGLE_MCP_SCOPES[entry.url] ?? null,
  })),
  search: {
    google: googleHits,
    gmail: gmailHits,
    meta: search("meta"),
    whatsapp: search("whatsapp"),
    messenger: search("messenger"),
    instagram: search("instagram"),
    threads: search("threads"),
    facebook: search("facebook"),
    linkedin: search("linkedin"),
    tiktok: search("tiktok"),
  },
  failures,
};
await mkdir(OUT, { recursive: true });
await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
if (failures.length > 0) {
  process.stderr.write(`FAIL ${failures.length}: ${failures.join("; ")}\n`);
  process.exit(1);
}
process.stdout.write("PASS marketplace google apps\n");
