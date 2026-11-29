import { readFile } from "node:fs/promises";
import { join } from "node:path";
import {
  isSkillCategory,
  type MarketplaceSkillDetail,
  type MarketplaceSkillPage,
  type MarketplaceSkillQuery,
  type MarketplaceSkillSummary,
} from "@openbot/contracts/ipc";
import { isBoolean, isDynamicRecord, isNumber, isString } from "@openbot/contracts/runtime-values";
import { Effect } from "effect";

const SKILL_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/u;
const SLUG_PATTERN = /^[a-z0-9][a-z0-9-]{0,63}$/u;
const SHA256_PATTERN = /^[0-9a-f]{64}$/u;
const BUNDLED_CURSOR_PREFIX = "bundled:";
/** The page the account service sends without a limit. */
const DEFAULT_PAGE_LIMIT = 24;
/** The most the account service sends in one page. */
const MAX_PAGE_LIMIT = 50;

/**
 * One skill of the bundled catalog: the marketplace detail, plus the files
 * that install it. `iconUrl` is the icon bytes as a data URL, so the
 * renderer draws it without a network request.
 */
export interface BundledSkillEntry extends MarketplaceSkillDetail {
  bundleFile: string;
  iconFile: string;
}

export interface BundledSkillCatalog {
  catalogVersion: string;
  root: string;
  skills: BundledSkillEntry[];
  byId: Map<string, BundledSkillEntry>;
  bySlug: Map<string, BundledSkillEntry>;
}

/**
 * Reads the skill catalog that ships in the app resources. A missing or
 * damaged catalog reads as no catalog, so the caller falls back to the
 * account service: a bad bundle must never stop startup or the Marketplace.
 */
export function loadBundledSkillCatalog(root: string): Effect.Effect<BundledSkillCatalog | null, never> {
  return Effect.gen(function* () {
    const text = yield* Effect.tryPromise({
      try: () => readFile(join(root, "catalog.json"), "utf8"),
      catch: () => new Error("Bundled skill catalog is missing."),
    }).pipe(Effect.orElseSucceed(() => null));
    if (text === null) return null;
    const value = yield* Effect.try({
      try: () => JSON.parse(text),
      catch: () => new Error("Bundled skill catalog is not JSON."),
    }).pipe(Effect.orElseSucceed(() => null));
    if (value === null || !isDynamicRecord(value) || !isString(value.catalogVersion) || !Array.isArray(value.skills))
      return null;
    const skills: BundledSkillEntry[] = [];
    const byId = new Map<string, BundledSkillEntry>();
    const bySlug = new Map<string, BundledSkillEntry>();
    for (const item of value.skills) {
      const entry = parseBundledSkillEntry(item);
      if (!entry || byId.has(entry.id) || bySlug.has(entry.slug)) return null;
      const iconUrl = yield* readBundledIconUrl(root, entry);
      const complete: BundledSkillEntry = { ...entry, iconUrl };
      skills.push(complete);
      byId.set(complete.id, complete);
      bySlug.set(complete.slug, complete);
    }
    if (skills.length === 0) return null;
    return { catalogVersion: value.catalogVersion, root, skills, byId, bySlug };
  }).pipe(Effect.orElseSucceed(() => null));
}

function parseBundledSkillEntry(value: unknown): Omit<BundledSkillEntry, "iconUrl"> | null {
  if (!isDynamicRecord(value)) return null;
  if (
    !isString(value.id) ||
    !SKILL_ID_PATTERN.test(value.id) ||
    !isString(value.slug) ||
    !SLUG_PATTERN.test(value.slug) ||
    !isString(value.name) ||
    value.name.length === 0 ||
    !isString(value.description) ||
    !isSkillCategory(value.category) ||
    !isString(value.creatorName) ||
    (value.creatorAvatarUrl !== null && value.creatorAvatarUrl !== undefined && !isString(value.creatorAvatarUrl)) ||
    !isNumber(value.version) ||
    !Number.isInteger(value.version) ||
    value.version < 1 ||
    !isString(value.versionId) ||
    value.versionId.length === 0 ||
    !isString(value.bundleSha256) ||
    !SHA256_PATTERN.test(value.bundleSha256) ||
    !isNumber(value.installs) ||
    value.installs < 0 ||
    !isBoolean(value.featured) ||
    !isBoolean(value.verified) ||
    !isString(value.updatedAt) ||
    !isString(value.instructions) ||
    (value.examplePrompt !== null && value.examplePrompt !== undefined && !isString(value.examplePrompt)) ||
    (value.cardUrl !== null && value.cardUrl !== undefined && !isString(value.cardUrl)) ||
    !Array.isArray(value.files) ||
    !value.files.every(isString) ||
    value.bundleFile !== `bundles/${value.id}.zip` ||
    value.iconFile !== `icons/${value.id}.svg`
  ) {
    return null;
  }
  return {
    id: value.id,
    slug: value.slug,
    name: value.name,
    description: value.description,
    category: value.category,
    creatorName: value.creatorName,
    creatorAvatarUrl: isString(value.creatorAvatarUrl) ? value.creatorAvatarUrl : null,
    version: value.version,
    versionId: value.versionId,
    bundleSha256: value.bundleSha256,
    installs: value.installs,
    featured: value.featured,
    verified: value.verified,
    updatedAt: value.updatedAt,
    instructions: value.instructions,
    ...(isString(value.examplePrompt) ? { examplePrompt: value.examplePrompt } : {}),
    ...(isString(value.cardUrl) ? { cardUrl: value.cardUrl } : {}),
    files: value.files,
    bundleFile: value.bundleFile,
    iconFile: value.iconFile,
  };
}

/** The icon of one bundled skill as a data URL, or null when it does not read. */
function readBundledIconUrl(
  root: string,
  entry: Omit<BundledSkillEntry, "iconUrl">,
): Effect.Effect<string | null, never> {
  return Effect.tryPromise({
    try: () => readFile(join(root, entry.iconFile)),
    catch: () => new Error(`Bundled skill ${entry.slug} has no icon.`),
  }).pipe(
    Effect.map((bytes) => {
      const text = bytes.toString("utf8").trimStart();
      return text.startsWith("<svg") ? `data:image/svg+xml;base64,${bytes.toString("base64")}` : null;
    }),
    Effect.orElseSucceed(() => null),
  );
}

/** The install bytes of one bundled skill. */
export function readBundledSkillBundle(
  catalog: BundledSkillCatalog,
  entry: BundledSkillEntry,
): Effect.Effect<Uint8Array, { cause: unknown }> {
  return Effect.tryPromise({
    try: async () => new Uint8Array(await readFile(join(catalog.root, entry.bundleFile))),
    catch: (cause) => ({ cause }),
  });
}

/** The detail of one bundled skill, without the bundle file names. */
export function bundledSkillDetail(entry: BundledSkillEntry): MarketplaceSkillDetail {
  const { bundleFile: _bundleFile, iconFile: _iconFile, ...detail } = entry;
  return detail;
}

function bundledSkillSummary(entry: BundledSkillEntry): MarketplaceSkillSummary {
  return {
    id: entry.id,
    slug: entry.slug,
    name: entry.name,
    description: entry.description,
    category: entry.category,
    creatorName: entry.creatorName,
    creatorAvatarUrl: entry.creatorAvatarUrl ?? null,
    version: entry.version,
    installs: entry.installs,
    featured: entry.featured,
    verified: entry.verified ?? false,
    iconUrl: entry.iconUrl,
    updatedAt: entry.updatedAt,
  };
}

function parseBundledCursor(cursor: string | undefined): number {
  if (!cursor?.startsWith(BUNDLED_CURSOR_PREFIX)) return 0;
  const offset = Number(cursor.slice(BUNDLED_CURSOR_PREFIX.length));
  return Number.isInteger(offset) && offset > 0 ? offset : 0;
}

/**
 * One page of the bundled catalog, with the same filters, sorts and cursor
 * shape as the account service list: text matches the name, description or
 * slug; a cursor belongs to the search that produced it.
 */
export function bundledSkillPage(catalog: BundledSkillCatalog, query: MarketplaceSkillQuery): MarketplaceSkillPage {
  const needle = query.query?.trim().toLowerCase();
  const filtered = catalog.skills.filter((skill) => {
    if (needle && ![skill.name, skill.description, skill.slug].some((text) => text.toLowerCase().includes(needle)))
      return false;
    if (query.category && skill.category !== query.category) return false;
    if (query.featured && !skill.featured) return false;
    if (query.verified !== undefined && skill.verified !== query.verified) return false;
    return true;
  });
  const byName = (a: BundledSkillEntry, b: BundledSkillEntry) => a.name.localeCompare(b.name);
  const sorted = [...filtered].sort(
    query.sort === "name"
      ? byName
      : query.sort === "updated"
        ? (a, b) => b.updatedAt.localeCompare(a.updatedAt) || byName(a, b)
        : (a, b) => b.installs - a.installs || byName(a, b),
  );
  const limit = Math.min(Math.max(query.limit ?? DEFAULT_PAGE_LIMIT, 1), MAX_PAGE_LIMIT);
  const offset = parseBundledCursor(query.cursor);
  const page = sorted.slice(offset, offset + limit);
  return {
    skills: page.map(bundledSkillSummary),
    nextCursor: offset + limit < sorted.length ? `${BUNDLED_CURSOR_PREFIX}${offset + limit}` : null,
  };
}
