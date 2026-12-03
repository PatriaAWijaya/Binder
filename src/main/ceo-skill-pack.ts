import { setTimeout as delay } from "node:timers/promises";
import type { CompanyRow, InstalledSkill } from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { createOpenBotLogger, toLogValue } from "@openbot/logging";
import type { CompanyServiceHandle } from "../backend/company/company-service";
import { runCauseEffect } from "../backend/effect-boundary";
import type { SkillMarketplaceService } from "./skill-marketplace-service";

/**
 * The CEO skill pack: the 106 catalog skills a contracted CEO agent gets.
 * The list has 31 skills from catalog v7, then 75 skills from catalog v8.
 * The pack definition lives in `binder-v8-ceo-pack/ceo-pack.json`.
 */
export const CEO_SKILL_PACK_SLUGS: readonly string[] = [
  "account-brief",
  "daily-brief",
  "decision-quality-check",
  "nonprofit-development-director",
  "search-content-brief",
  "nonprofit-executive-director",
  "agent-designer",
  "project-plan",
  "business-roi",
  "nonprofit-finance-compliance",
  "nonprofit-grants-manager",
  "nonprofit-programs-impact",
  "meeting-actions",
  "hiring-scorecard",
  "internal-communications",
  "evidence-brief",
  "pstack-interrogate",
  "agent-chat-healthcheck",
  "routine-healthcheck",
  "workflow-playbook",
  "nonprofit-marketing-storytelling",
  "nonprofit-volunteer-community",
  "spend-audit",
  "data-quality-review",
  "pstack-why",
  "pstack-show-me-your-work",
  "competitor-comparison",
  "request-scoring",
  "outreach-draft",
  "launch-notes",
  "campaign-analysis",
  "ceo-advisor",
  "chief-of-staff",
  "founder-mode",
  "founder-coach",
  "executive-mentor",
  "company-os",
  "strategic-alignment",
  "org-health-diagnostic",
  "scenario-war-room",
  "decide",
  "decision-logger",
  "human-gate",
  "hard-call",
  "post-mortem",
  "board-prep",
  "board-deck-builder",
  "board-meeting",
  "boardroom",
  "c-level-agents",
  "c-level-skills",
  "cfo-advisor",
  "coo-advisor",
  "cmo-advisor",
  "cto-advisor",
  "chro-advisor",
  "cpo-advisor",
  "cro-advisor",
  "cdo-review",
  "cco-review",
  "ciso-advisor",
  "vpe-advisor",
  "gc-review",
  "chief-ai-officer-advisor",
  "chief-customer-officer-advisor",
  "chief-data-officer-advisor",
  "financial-analyst",
  "finance-skills",
  "commercial-forecaster",
  "month-end-close",
  "saas-metrics-coach",
  "pricing-strategist",
  "revenue-operations",
  "deal-desk",
  "partnerships-architect",
  "vendor-management",
  "procurement-optimizer",
  "contract-and-proposal-writer",
  "compliance-os",
  "soc2-compliance",
  "internal-comms",
  "internal-narrative",
  "team-communications",
  "meetings",
  "meeting-analyzer",
  "weekly-review",
  "culture-architect",
  "capacity-planner",
  "agile-product-owner",
  "roadmap-communicator",
  "launch-strategy",
  "market-research",
  "competitive-intel",
  "ai-decision-authority",
  "agent-decision-receipts",
  "prospector",
  "researcher",
  "proposal-writer",
  "contract-writer",
  "follow-up",
  "win-back",
  "forecaster",
  "sales-coach",
  "scheduler",
  "record-keeper",
  "pipeline",
];

/** The catalog id of one pack skill. */
export function ceoSkillPackSkillId(slug: string): string {
  return `openbot-curated-skill-${slug}`;
}

/** One failed skill install, with the reason. */
export interface CeoSkillPackFailure {
  slug: string;
  reason: string;
}

/** The result of one pack install: the installed slugs and the failures. */
export interface CeoSkillPackInstallResult {
  installed: string[];
  failed: CeoSkillPackFailure[];
}

/** The skills the pack installer needs from the marketplace service. */
export type CeoSkillPackSkills = Pick<SkillMarketplaceService, "install" | "listInstalled">;

const logger = createOpenBotLogger("ceo-skill-pack");

/** True when the value carries an error as its cause. */
function isCauseError(value: unknown): value is { cause: Error } {
  return typeof value === "object" && value !== null && "cause" in value && value.cause instanceof Error;
}

/** The message of an error, or the error itself when it has no message. */
function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (isCauseError(error)) return error.cause.message;
  return String(error);
}

/**
 * The installed skills of one agent, keyed by slug. Null when the agent has no
 * workspace. An unreadable list reads as empty, so the install still runs.
 */
async function readInstalledSkills(
  skills: CeoSkillPackSkills,
  agentId: string,
): Promise<Map<string, InstalledSkill> | null> {
  try {
    const installed = await runCauseEffect(skills.listInstalled(agentId));
    return new Map(installed.map((skill) => [skill.slug, skill]));
  } catch (error) {
    const reason = errorMessage(error);
    if (reason === sourceText("error.skill.chooseLocalAgent")) {
      logger.warn("CEO skill pack skipped: the agent has no workspace", toLogValue({ agentId }));
      return null;
    }
    logger.warn("CEO skill pack install reads no installed list", toLogValue({ agentId, reason }));
    return new Map();
  }
}

/**
 * Install one pack skill. Returns the failure reason, or null when the install
 * succeeds. The caller records the failure and logs it.
 */
async function installOneSkill(skills: CeoSkillPackSkills, agentId: string, slug: string): Promise<string | null> {
  try {
    await runCauseEffect(skills.install({ agentId, skillId: ceoSkillPackSkillId(slug) }));
    return null;
  } catch (error) {
    return errorMessage(error);
  }
}

/** The retry rounds for failed pack skills. */
const RETRY_ROUNDS = 3;

/**
 * The wait before each retry round, in milliseconds. The marketplace rate
 * limiter answers 429 with a 60 second retry window, so a round waits out
 * that window before it tries again.
 */
const RETRY_DELAY_MS = 60_000;

/**
 * Install the CEO skill pack on one agent, in the background.
 * A skill that is already installed at the newest version is skipped.
 * A failed skill is logged and skipped. This function never throws (V12):
 * a failed pack must not fail the CEO contract.
 * A fast install of the whole pack can trip the marketplace rate limiter, so
 * the failed slugs get up to three retry rounds, one minute apart. A slug
 * that succeeds on a retry moves from the failed list to the installed list.
 * A retry round stops at once when the agent has no workspace.
 */
export async function installCeoSkillPack(
  skills: CeoSkillPackSkills,
  agentId: string,
): Promise<CeoSkillPackInstallResult> {
  const result: CeoSkillPackInstallResult = { installed: [], failed: [] };
  const installed = await readInstalledSkills(skills, agentId);
  if (installed === null) return result;
  let stoppedByNoWorkspace = false;
  for (const slug of CEO_SKILL_PACK_SLUGS) {
    const current = installed.get(slug);
    if (current && current.installedVersion >= current.availableVersion) continue;
    const reason = await installOneSkill(skills, agentId, slug);
    if (reason === null) {
      result.installed.push(slug);
      continue;
    }
    result.failed.push({ slug, reason });
    logger.warn("CEO skill pack install failed for one skill", toLogValue({ agentId, slug, reason }));
    if (reason === sourceText("error.skill.chooseLocalAgent")) {
      stoppedByNoWorkspace = true;
      break;
    }
  }
  for (let round = 1; round <= RETRY_ROUNDS && result.failed.length > 0 && !stoppedByNoWorkspace; round++) {
    logger.info(
      "CEO skill pack install retry round starts",
      toLogValue({ agentId, round, failed: result.failed.length }),
    );
    await delay(RETRY_DELAY_MS);
    const pending = result.failed;
    result.failed = [];
    for (const { slug } of pending) {
      const reason = await installOneSkill(skills, agentId, slug);
      if (reason === null) {
        result.installed.push(slug);
        logger.info("CEO skill pack install retry succeeded for one skill", toLogValue({ agentId, slug, round }));
        continue;
      }
      result.failed.push({ slug, reason });
      logger.warn("CEO skill pack install retry failed for one skill", toLogValue({ agentId, slug, round, reason }));
      if (reason === sourceText("error.skill.chooseLocalAgent")) {
        stoppedByNoWorkspace = true;
        break;
      }
    }
    logger.info(
      "CEO skill pack install retry round done",
      toLogValue({ agentId, round, installed: result.installed.length, failed: result.failed.length }),
    );
  }
  logger.info(
    "CEO skill pack install done",
    toLogValue({ agentId, installed: result.installed.length, failed: result.failed.length }),
  );
  return result;
}

/** The result of one startup sync: whether a CEO was found, and the install result. */
export interface CeoSkillPackSyncResult extends CeoSkillPackInstallResult {
  synced: boolean;
}

/**
 * Sync the CEO skill pack to the active CEO of this server, at startup.
 * A CEO contracted before this feature shipped never sees another contract
 * event, so the start is the trigger that installs the missing pack skills.
 * The sync reads the CEO from the company row, by agent id, never by name:
 * a user can rename the CEO and the sync still finds the same agent.
 * A company with no CEO, an archived company, or no company at all syncs
 * nothing. This function never throws: a failed sync must not fail the start.
 */
export async function syncCeoSkillPacks(
  company: Pick<CompanyServiceHandle, "readCompany">,
  skills: CeoSkillPackSkills,
): Promise<CeoSkillPackSyncResult> {
  let row: CompanyRow;
  try {
    row = await runCauseEffect(company.readCompany());
  } catch (error) {
    logger.warn("CEO skill pack sync skipped: no company to read", toLogValue({ reason: errorMessage(error) }));
    return { synced: false, installed: [], failed: [] };
  }
  if (row.status === "archived" || !row.ceoAgentId) return { synced: false, installed: [], failed: [] };
  const result = await installCeoSkillPack(skills, row.ceoAgentId);
  logger.info(
    "CEO skill pack sync done",
    toLogValue({ agentId: row.ceoAgentId, installed: result.installed.length, failed: result.failed.length }),
  );
  return { synced: true, ...result };
}
