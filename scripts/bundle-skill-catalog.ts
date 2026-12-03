// Run: bun run marketplace:bundle
// Reads the built production catalog in out/marketplace-production/<version>
// and writes the app bundle in resources/skill-catalog: one zip per skill in
// bundles/, one icon per skill in icons/, and catalog.json with the skill
// instructions (the SKILL.md body with the frontmatter removed). The bundle
// is what the app ships and what scripts/skill-catalog-bundle-e2e.ts reads.
// The build output stays the source of truth; this script never edits it.

import { copyFile, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { isBoolean, isDynamicRecord, isNumber, isString } from "@openbot/contracts/runtime-values";
import { createOpenBotLogger, toLogValue } from "@openbot/logging";
import { unzipSync } from "fflate";

const logger = createOpenBotLogger("bundle-skill-catalog");

const scriptRoot = dirname(fileURLToPath(import.meta.url));
const projectRoot = resolve(scriptRoot, "..");
const specPath = join(projectRoot, "marketplace", "production-catalog", "catalog.json");
const buildRoot = join(projectRoot, "out", "marketplace-production");
const bundleRoot = join(projectRoot, "resources", "skill-catalog");
/** The account service the shipped catalog was published from (v7 used the same value). */
const catalogSource = "https://binder-auth-api.wijaya-patria.workers.dev";

interface BuiltSkill {
  id: string;
  versionId: string;
  icon: string;
  iconSha256: string;
  slug: string;
  name: string;
  description: string;
  category: string;
  version: number;
  bundle: string;
  bundleSha256: string;
  files: string[];
  featured: boolean;
  license: string;
}

function parseBuiltSkill(value: unknown): BuiltSkill {
  if (
    !isDynamicRecord(value) ||
    !isString(value.id) ||
    !isString(value.versionId) ||
    !isString(value.icon) ||
    !isString(value.iconSha256) ||
    !isString(value.slug) ||
    !isString(value.name) ||
    !isString(value.description) ||
    !isString(value.category) ||
    !isNumber(value.version) ||
    !isString(value.bundle) ||
    !isString(value.bundleSha256) ||
    !Array.isArray(value.files) ||
    !value.files.every(isString) ||
    !isBoolean(value.featured) ||
    !isString(value.license)
  ) {
    throw new Error("Built production catalog contains an invalid skill.");
  }
  return {
    id: value.id,
    versionId: value.versionId,
    icon: value.icon,
    iconSha256: value.iconSha256,
    slug: value.slug,
    name: value.name,
    description: value.description,
    category: value.category,
    version: value.version,
    bundle: value.bundle,
    bundleSha256: value.bundleSha256,
    files: value.files,
    featured: value.featured,
    license: value.license,
  };
}

/** One skill of the shipped bundle, in the shape the app loader reads. */
interface BundledSkill {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: string;
  creatorName: string;
  creatorAvatarUrl: null;
  version: number;
  versionId: string;
  bundleSha256: string;
  installs: number;
  featured: boolean;
  verified: boolean;
  updatedAt: string;
  instructions: string;
  examplePrompt: null;
  cardUrl: null;
  files: string[];
  bundleFile: string;
  iconFile: string;
}

function catalogVersionNumber(value: string): number {
  // The build output writes "v8"; the shipped bundle writes "8". Both name the same version.
  const match = /^v?([1-9]\d*)$/u.exec(value);
  if (!match?.[1]) throw new Error("Production catalog version must use the form v1, v2, and so on.");
  return Number.parseInt(match[1], 10);
}

function skillInstructions(markdown: string): string {
  const match = markdown.match(/^---\r?\n[\s\S]*?\r?\n---\r?\n/u);
  if (!match) throw new Error("Bundled SKILL.md has no frontmatter.");
  return markdown.slice(match[0].length).trim();
}

export async function bundleSkillCatalog(): Promise<string> {
  const spec = JSON.parse(await readFile(specPath, "utf8"));
  if (!isDynamicRecord(spec) || !isString(spec.catalogVersion)) {
    throw new Error("Production catalog metadata is invalid.");
  }
  const version = spec.catalogVersion;
  const input = join(buildRoot, version);
  const built = JSON.parse(await readFile(join(input, "catalog.json"), "utf8"));
  if (!isDynamicRecord(built) || built.catalogVersion !== version || !Array.isArray(built.skills)) {
    throw new Error(`Built production catalog ${version} is missing or invalid. Run marketplace:build first.`);
  }
  const existing = await readFile(join(bundleRoot, "catalog.json"), "utf8").catch(() => null);
  if (existing) {
    const current = JSON.parse(existing);
    if (
      isDynamicRecord(current) &&
      isString(current.catalogVersion) &&
      catalogVersionNumber(current.catalogVersion) > catalogVersionNumber(version)
    ) {
      throw new Error(`Refusing to replace bundled catalog ${current.catalogVersion} with older ${version}.`);
    }
  }
  const generatedAt = new Date().toISOString();
  const skills: BundledSkill[] = [];
  const bundles = join(bundleRoot, "bundles");
  const icons = join(bundleRoot, "icons");
  await rm(bundles, { recursive: true, force: true });
  await rm(icons, { recursive: true, force: true });
  await mkdir(bundles, { recursive: true });
  await mkdir(icons, { recursive: true });
  if (!Array.isArray(built.skills)) throw new Error(`Built production catalog ${version} has no skills array.`);
  const sorted = built.skills.map(parseBuiltSkill).sort((a, b) => a.slug.localeCompare(b.slug));
  for (const skill of sorted) {
    const zip = await readFile(join(input, skill.bundle));
    const entries = unzipSync(new Uint8Array(zip));
    const markdown = entries["SKILL.md"];
    if (!markdown) throw new Error(`Built skill ${skill.slug} has no SKILL.md.`);
    await copyFile(join(input, skill.bundle), join(bundles, `${skill.id}.zip`));
    await copyFile(join(input, skill.icon), join(icons, `${skill.id}.svg`));
    skills.push({
      id: skill.id,
      slug: skill.slug,
      name: skill.name,
      description: skill.description,
      category: skill.category,
      creatorName: "BINDER",
      creatorAvatarUrl: null,
      version: skill.version,
      versionId: skill.versionId,
      bundleSha256: skill.bundleSha256,
      installs: 0,
      featured: skill.featured,
      verified: false,
      updatedAt: generatedAt,
      instructions: skillInstructions(new TextDecoder("utf-8", { fatal: true }).decode(markdown)),
      examplePrompt: null,
      cardUrl: null,
      files: skill.files,
      bundleFile: `bundles/${skill.id}.zip`,
      iconFile: `icons/${skill.id}.svg`,
    });
  }
  await writeFile(
    join(bundleRoot, "catalog.json"),
    `${JSON.stringify(
      {
        // The shipped bundle names the version without the "v" prefix, as v7 did.
        catalogVersion: String(catalogVersionNumber(version)),
        generatedAt,
        source: catalogSource,
        skills,
      },
      null,
      2,
    )}\n`,
  );
  return bundleRoot;
}

if (import.meta.main) {
  bundleSkillCatalog()
    .then((output) => process.stdout.write(`Bundled skill catalog at ${output}.\n`))
    .catch((error) => {
      logger.error("Skill catalog bundling failed.", toLogValue(error));
      process.exitCode = 1;
    });
}
