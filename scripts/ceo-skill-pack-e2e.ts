// The CEO skill pack installs on a contracted CEO agent: 106 skills from the
// bundled v8 catalog, no network, and a second install installs nothing twice.
// The startup sync installs the missing pack skills on a CEO that was
// contracted before this feature shipped, by agent id, never by name.
// Run: bun scripts/ceo-skill-pack-e2e.ts
import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { AgentSummary, CompanyRow } from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import { CompanyFailed } from "../src/backend/company/company-errors";
import type { CompanyServiceHandle } from "../src/backend/company/company-service";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { loadBundledSkillCatalog } from "../src/main/bundled-skill-catalog";
import { CentralAuthManager } from "../src/main/central-auth-manager";
import {
  CEO_SKILL_PACK_SLUGS,
  ceoSkillPackSkillId,
  installCeoSkillPack,
  syncCeoSkillPacks,
} from "../src/main/ceo-skill-pack";
import { SkillMarketplaceService } from "../src/main/skill-marketplace-service";

/** The message of an error, or the error itself when it has no message. */
function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "object" && error !== null && "cause" in error && error.cause instanceof Error)
    return error.cause.message;
  return String(error);
}

const AGENT_ID = "agent-ceo-pack";
const BUNDLE_ROOT = resolve("resources/skill-catalog");

interface Context {
  service: SkillMarketplaceService;
  calls: string[];
  agentName: string;
}

async function makeContext(root: string, agentName = "CEO Agent"): Promise<Context> {
  const workspace = join(root, "workspace");
  await mkdir(workspace, { recursive: true });
  const agent: AgentSummary = {
    id: AGENT_ID,
    name: agentName,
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
    BUNDLE_ROOT,
  );
  return { service, calls, agentName };
}

const report: Array<{
  name: string;
  passed: boolean;
  result?: Record<string, string | number | null>;
  error?: string;
}> = [];

async function scenario(
  name: string,
  run: (context: Context) => Promise<Record<string, string | number | null>>,
  agentName = "CEO Agent",
) {
  const root = await mkdtemp(join(tmpdir(), "openbot-ceo-pack-"));
  try {
    const context = await makeContext(root, agentName);
    const result = await run(context);
    report.push({ name, passed: true, result });
  } catch (error) {
    report.push({ name, passed: false, error: error instanceof Error ? error.message : String(error) });
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}

await scenario("A Every pack id is in the bundled v8 catalog", async () => {
  const catalog = await Effect.runPromise(loadBundledSkillCatalog(BUNDLE_ROOT));
  assert.ok(catalog, "The bundle catalog reads.");
  assert.equal(catalog.skills.length, 754); // 754 since the 8 Dec 2026 verdict to accept 754 skills.
  const ids = new Set(catalog.skills.map((skill) => skill.id));
  const missing = CEO_SKILL_PACK_SLUGS.filter((slug) => !ids.has(ceoSkillPackSkillId(slug)));
  assert.deepEqual(missing, []);
  const notV8 = catalog.skills.filter((skill) => CEO_SKILL_PACK_SLUGS.includes(skill.slug) && skill.version !== 8);
  assert.deepEqual(notV8, []);
  return { pack: CEO_SKILL_PACK_SLUGS.length, catalog: catalog.skills.length };
});

await scenario("B The pack installs 106 skills with no network", async (context) => {
  const result = await installCeoSkillPack(context.service, AGENT_ID);
  assert.equal(result.failed.length, 0);
  assert.equal(result.installed.length, 106);
  const installed = await Effect.runPromise(context.service.listInstalled(AGENT_ID));
  const pack = installed.filter((skill) => CEO_SKILL_PACK_SLUGS.includes(skill.slug));
  assert.equal(pack.length, 106);
  assert.ok(
    pack.every((skill) => skill.installedVersion === 8),
    "Every pack skill is version 8.",
  );
  assert.ok(
    pack.every((skill) => skill.state === "installed"),
    "Every pack skill is installed.",
  );
  assert.equal(context.calls.length, 0);
  return { installed: result.installed.length, failed: result.failed.length, networkCalls: context.calls.length };
});

await scenario("C A second install installs nothing twice", async (context) => {
  const first = await installCeoSkillPack(context.service, AGENT_ID);
  assert.equal(first.installed.length, 106);
  const second = await installCeoSkillPack(context.service, AGENT_ID);
  assert.equal(second.installed.length, 0);
  assert.equal(second.failed.length, 0);
  const installed = await Effect.runPromise(context.service.listInstalled(AGENT_ID));
  const pack = installed.filter((skill) => CEO_SKILL_PACK_SLUGS.includes(skill.slug));
  assert.equal(pack.length, 106);
  const revisions = await Promise.all(
    CEO_SKILL_PACK_SLUGS.map((slug) =>
      Effect.runPromise(context.service.installedRevision(AGENT_ID, ceoSkillPackSkillId(slug))),
    ),
  );
  assert.ok(
    revisions.every((revision) => revision === 8),
    "Every pack skill is still version 8.",
  );
  return { first: first.installed.length, second: second.installed.length, pack: pack.length };
});

await scenario("E The 128-skill cap holds the full pack and stops the 129th skill", async (context) => {
  const first = await installCeoSkillPack(context.service, AGENT_ID);
  assert.equal(first.installed.length, 106);
  assert.equal(first.failed.length, 0);
  const catalog = await Effect.runPromise(loadBundledSkillCatalog(BUNDLE_ROOT));
  assert.ok(catalog, "The bundle catalog reads.");
  const filler = catalog.skills.filter((skill) => !CEO_SKILL_PACK_SLUGS.includes(skill.slug)).slice(0, 23);
  assert.equal(filler.length, 23);
  for (const skill of filler.slice(0, 22)) {
    await runCauseEffect(context.service.install({ agentId: AGENT_ID, skillId: skill.id }));
  }
  const overflow = filler[22];
  assert.ok(overflow);
  let capError = "";
  try {
    await runCauseEffect(context.service.install({ agentId: AGENT_ID, skillId: overflow.id }));
  } catch (error) {
    capError = errorMessage(error);
  }
  assert.equal(capError, sourceText("error.skill.tooManySkills", { limit: 128 }));
  const installed = await Effect.runPromise(context.service.listInstalled(AGENT_ID));
  const pack = installed.filter((skill) => CEO_SKILL_PACK_SLUGS.includes(skill.slug));
  assert.equal(pack.length, 106);
  assert.equal(installed.length, 128);
  const second = await installCeoSkillPack(context.service, AGENT_ID);
  assert.equal(second.installed.length, 0);
  assert.equal(second.failed.length, 0);
  return { pack: pack.length, installed: installed.length, cap: 128 };
});

await scenario("D A missing agent installs nothing and never throws", async (context) => {
  const result = await installCeoSkillPack(context.service, "agent-not-there");
  assert.equal(result.installed.length, 0);
  assert.equal(result.failed.length, 0);
  return { installed: result.installed.length, failed: result.failed.length };
});

/** One company row for the sync tests; only the CEO fields vary. */
function fakeCompanyRow(overrides: Partial<CompanyRow>): CompanyRow {
  return {
    id: "company-1",
    serverId: "server-1",
    name: "Company",
    description: null,
    prefix: "C",
    status: "active",
    pauseReason: null,
    pausedAt: null,
    budgetMonthlyCents: 0,
    spentMonthlyCents: 0,
    requireBoardApprovalForNewAgents: false,
    createdAt: "2026-11-30T00:00:00.000Z",
    updatedAt: "2026-11-30T00:00:00.000Z",
    ...overrides,
  };
}

/** The company service the startup sync reads, with a fixed row or a failed read. */
type FakeCompany = Pick<CompanyServiceHandle, "readCompany">;

function fakeCompany(row: CompanyRow, fail = false): FakeCompany {
  return {
    readCompany: () =>
      fail ? Effect.fail(new CompanyFailed({ cause: new Error("no company") })) : Effect.succeed(row),
  };
}

await scenario("F An existing CEO missing skills gets them synced", async (context) => {
  const partial = CEO_SKILL_PACK_SLUGS.slice(0, 5);
  for (const slug of partial) {
    await runCauseEffect(context.service.install({ agentId: AGENT_ID, skillId: ceoSkillPackSkillId(slug) }));
  }
  const result = await syncCeoSkillPacks(fakeCompany(fakeCompanyRow({ ceoAgentId: AGENT_ID })), context.service);
  assert.equal(result.synced, true);
  assert.equal(result.installed.length, 101);
  assert.equal(result.failed.length, 0);
  const installed = await Effect.runPromise(context.service.listInstalled(AGENT_ID));
  const pack = installed.filter((skill) => CEO_SKILL_PACK_SLUGS.includes(skill.slug));
  assert.equal(pack.length, 106);
  return { installed: result.installed.length, failed: result.failed.length, pack: pack.length };
});

await scenario("G A CEO with the full pack syncs nothing", async (context) => {
  const first = await installCeoSkillPack(context.service, AGENT_ID);
  assert.equal(first.installed.length, 106);
  const result = await syncCeoSkillPacks(fakeCompany(fakeCompanyRow({ ceoAgentId: AGENT_ID })), context.service);
  assert.equal(result.synced, true);
  assert.equal(result.installed.length, 0);
  assert.equal(result.failed.length, 0);
  return { installed: result.installed.length, failed: result.failed.length };
});

await scenario(
  "H A renamed CEO still syncs by role, not by name",
  async (context) => {
    assert.equal(context.agentName, "Maya");
    const partial = CEO_SKILL_PACK_SLUGS.slice(0, 5);
    for (const slug of partial) {
      await runCauseEffect(context.service.install({ agentId: AGENT_ID, skillId: ceoSkillPackSkillId(slug) }));
    }
    const result = await syncCeoSkillPacks(fakeCompany(fakeCompanyRow({ ceoAgentId: AGENT_ID })), context.service);
    assert.equal(result.synced, true);
    assert.equal(result.installed.length, 101);
    assert.equal(result.failed.length, 0);
    const installed = await Effect.runPromise(context.service.listInstalled(AGENT_ID));
    const pack = installed.filter((skill) => CEO_SKILL_PACK_SLUGS.includes(skill.slug));
    assert.equal(pack.length, 106);
    return { installed: result.installed.length, failed: result.failed.length, pack: pack.length };
  },
  "Maya",
);

await scenario(
  "I A company with no CEO, an archived company, and a missing company install nothing",
  async (context) => {
    const noCeo = await syncCeoSkillPacks(fakeCompany(fakeCompanyRow({ ceoAgentId: null })), context.service);
    assert.equal(noCeo.synced, false);
    assert.equal(noCeo.installed.length, 0);
    assert.equal(noCeo.failed.length, 0);
    const archived = await syncCeoSkillPacks(
      fakeCompany(fakeCompanyRow({ ceoAgentId: AGENT_ID, status: "archived" })),
      context.service,
    );
    assert.equal(archived.synced, false);
    assert.equal(archived.installed.length, 0);
    assert.equal(archived.failed.length, 0);
    const missing = await syncCeoSkillPacks(
      fakeCompany(fakeCompanyRow({ ceoAgentId: AGENT_ID }), true),
      context.service,
    );
    assert.equal(missing.synced, false);
    assert.equal(missing.installed.length, 0);
    assert.equal(missing.failed.length, 0);
    const installed = await Effect.runPromise(context.service.listInstalled(AGENT_ID));
    assert.equal(installed.length, 0);
    return { installed: installed.length };
  },
);

await mkdir(".openbot-build", { recursive: true });
await writeFile(".openbot-build/ceo-skill-pack-e2e.json", `${JSON.stringify(report, null, 2)}\n`);
if (report.some((entry) => !entry.passed)) process.exitCode = 1;
