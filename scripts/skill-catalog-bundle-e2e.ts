// Run: bun scripts/skill-catalog-bundle-e2e.ts
// Report: .openbot-build/skill-catalog-bundle-e2e.json; exit 0 = all pass.
// Drives the real bundled skill catalog and skill service in a temporary workspace.
// The account service fetch records each call and refuses it, so a pass proves the bundle
// lists, reads and installs with no network. An id outside the bundle, and a missing bundle,
// fall to the account service, which refuses without a session.

import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { AgentSummary } from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { Effect, Result } from "effect";
import { type BundledSkillEntry, loadBundledSkillCatalog } from "../src/main/bundled-skill-catalog";
import { CentralAuthManager } from "../src/main/central-auth-manager";
import { SkillMarketplaceService } from "../src/main/skill-marketplace-service";

const AGENT_ID = "agent-skill-bundle";
const BUNDLE_ROOT = resolve("resources/skill-catalog");
const SIGN_IN_REQUIRED = sourceText("error.auth.signInRequired");

interface Context {
  workspace: string;
  service: SkillMarketplaceService;
  calls: string[];
  first: BundledSkillEntry;
  catalog: BundledSkillEntry[];
}

/** The bundle, read through the loader itself, so the test uses the typed entries. */
async function readCatalog(): Promise<BundledSkillEntry[]> {
  const catalog = await Effect.runPromise(loadBundledSkillCatalog(BUNDLE_ROOT));
  assert.ok(catalog, "The bundle catalog reads.");
  return catalog.skills;
}

/** The message of a failed Effect, or null when it succeeded. */
async function failure<A, E extends { cause: unknown }>(effect: Effect.Effect<A, E>): Promise<string | null> {
  const result = await Effect.runPromise(Effect.result(effect));
  if (Result.isSuccess(result)) return null;
  const cause = result.failure.cause;
  return cause instanceof Error ? cause.message : String(cause);
}

async function makeContext(root: string, bundleRoot: string, catalog: BundledSkillEntry[]): Promise<Context> {
  const workspace = join(root, "workspace");
  await mkdir(workspace, { recursive: true });
  const agent: AgentSummary = {
    id: AGENT_ID,
    name: "Skill Agent",
    title: "",
    description: "",
    notifications: false,
    provider: "codex",
    model: "gpt-5",
    reasoningEffort: "medium",
    threadId: null,
    workspacePath: workspace,
    preview: "",
    updatedAt: null,
    avatarSeed: AGENT_ID,
    avatarHue: null,
    avatarUrl: null,
  };
  const calls: string[] = [];
  const auth = new CentralAuthManager({
    apiUrl: "https://api.openbot.run",
    storagePath: join(root, "auth.json"),
    canPersist: () => false,
    encrypt: (value) => Buffer.from(value),
    decrypt: (value) => value.toString("utf8"),
    // The account service is never reached: every call is recorded, then refused.
    fetch: async (input) => {
      calls.push(String(input));
      throw new Error("Network is off in this test.");
    },
  });
  const service = new SkillMarketplaceService(
    auth,
    () => [agent],
    () => Effect.void,
    undefined,
    undefined,
    bundleRoot,
  );
  const first = catalog[0];
  assert.ok(first, "The bundle has a skill.");
  return { workspace, service, calls, first, catalog };
}

const report: Array<{
  name: string;
  passed: boolean;
  result?: Record<string, string | number | null>;
  error?: string;
}> = [];

async function scenario(
  name: string,
  bundleRoot: string,
  run: (context: Context) => Promise<Record<string, string | number | null>>,
) {
  const root = await mkdtemp(join(tmpdir(), "openbot-skill-bundle-"));
  try {
    const context = await makeContext(root, bundleRoot, await readCatalog());
    const result = await run(context);
    report.push({ name, passed: true, result });
  } catch (error) {
    report.push({ name, passed: false, error: error instanceof Error ? error.message : String(error) });
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}

await scenario("A The bundle lists 754 skills with no network", BUNDLE_ROOT, async (context) => {
  const page = await Effect.runPromise(context.service.list());
  assert.equal(page.skills.length, 24);
  assert.equal(page.nextCursor, "bundled:24");
  assert.ok(
    page.skills.every((skill) => skill.version === 8),
    "Every listed skill is version 8.",
  );
  const second = await Effect.runPromise(context.service.list({ limit: 50, cursor: page.nextCursor ?? undefined }));
  assert.equal(second.skills.length, 50);
  assert.equal(second.nextCursor, "bundled:74");
  const found = await Effect.runPromise(context.service.list({ query: context.first.slug }));
  assert.equal(found.skills.length, 1);
  const [foundSkill] = found.skills;
  assert.ok(foundSkill, "The search finds the skill.");
  assert.equal(foundSkill.id, context.first.id);
  const categoryCount = context.catalog.filter((skill) => skill.category === context.first.category).length;
  // The category may hold more than one page: walk it and count every row.
  let categoryCursor: string | undefined;
  let categoryTotal = 0;
  do {
    const categoryPage = await Effect.runPromise(
      context.service.list({ category: context.first.category, limit: 50, cursor: categoryCursor }),
    );
    categoryTotal += categoryPage.skills.length;
    categoryCursor = categoryPage.nextCursor ?? undefined;
  } while (categoryCursor);
  assert.equal(categoryTotal, categoryCount);
  // Walk every page: the bundle holds 754 skills, each once (754 since the 8 Dec 2026 verdict to accept 754 skills).
  const seen = new Set<string>();
  let cursor: string | undefined;
  let total = 0;
  do {
    const next = await Effect.runPromise(context.service.list({ limit: 50, cursor }));
    total += next.skills.length;
    for (const skill of next.skills) {
      assert.ok(!seen.has(skill.id), "No skill repeats.");
      seen.add(skill.id);
    }
    cursor = next.nextCursor ?? undefined;
  } while (cursor);
  assert.equal(total, 754);
  assert.equal(context.calls.length, 0);
  return { total, firstPage: page.skills.length, secondPage: second.skills.length, categoryCount };
});

await scenario("B A bundled skill reads, installs, and uninstalls with no network", BUNDLE_ROOT, async (context) => {
  const detail = await Effect.runPromise(context.service.get(context.first.id));
  assert.equal(detail.version, 8);
  assert.equal(detail.slug, context.first.slug);
  assert.match(detail.bundleSha256, /^[0-9a-f]{64}$/);
  assert.ok(detail.iconUrl?.startsWith("data:image/svg+xml;base64,"), "The icon comes from the bundle file.");
  const bySlug = await Effect.runPromise(context.service.getBySlug(context.first.slug));
  assert.equal(bySlug.id, context.first.id);
  const install = await failure(context.service.install({ agentId: AGENT_ID, skillId: context.first.id }));
  assert.equal(install, null);
  const revision = await Effect.runPromise(context.service.installedRevision(AGENT_ID, context.first.id));
  assert.equal(revision, 8);
  const [installed] = await Effect.runPromise(context.service.listInstalled(AGENT_ID));
  assert.ok(installed, "The agent has the skill.");
  assert.equal(installed.installedVersion, 8);
  assert.equal(installed.state, "installed");
  const uninstall = await failure(context.service.uninstall({ agentId: AGENT_ID, skillId: context.first.id }));
  assert.equal(uninstall, null);
  const after = await Effect.runPromise(context.service.installedRevision(AGENT_ID, context.first.id));
  assert.equal(after, null);
  assert.equal(context.calls.length, 0);
  return { installedVersion: installed.installedVersion, revision, after, networkCalls: context.calls.length };
});

await scenario("C An id outside the bundle falls to the account service", BUNDLE_ROOT, async (context) => {
  const byId = await failure(context.service.get("skill-not-in-bundle"));
  assert.equal(byId, SIGN_IN_REQUIRED);
  const bySlug = await failure(context.service.getBySlug("not-in-bundle"));
  assert.equal(bySlug, SIGN_IN_REQUIRED);
  return { byId, bySlug };
});

await scenario(
  "D A missing bundle falls to the account service",
  join(tmpdir(), "no-skill-bundle"),
  async (context) => {
    const list = await failure(context.service.list());
    assert.equal(list, SIGN_IN_REQUIRED);
    return { list };
  },
);

await mkdir(".openbot-build", { recursive: true });
await writeFile(".openbot-build/skill-catalog-bundle-e2e.json", `${JSON.stringify(report, null, 2)}\n`);
if (report.some((entry) => !entry.passed)) process.exitCode = 1;
