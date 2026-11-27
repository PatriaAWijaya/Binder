import type { BudgetPolicy } from "@openbot/contracts/ipc";
import type { OpenBotDatabase } from "../openbot-database";

/**
 * The spend of one budget policy (Q11), shared by the company service (auto-resume on save) and
 * the budget gate (hard-stop check after a turn).
 *
 * The month is the current calendar month in UTC: the usage rows are recorded with ISO instants,
 * and the host has no single local timezone for the server. A renderer showing a local month can
 * disagree by a day at the month edges; the gate and the tab both read this helper, so they agree
 * with each other. Costs with no price (`estimatedCostUsd` null) count as zero here; the Costs tab
 * says so, rather than this helper inventing a price.
 */
export interface BudgetScopeResolution {
  /** The agent contracted as CEO, or null. */
  ceoAgentId: string | null;
  /** The active agents that are members of one division, with the model each one runs. */
  divisionAgents(divisionId: string): { id: string; model: string }[];
}

/** The agent ids one policy's scope covers. */
export function agentsForBudgetPolicy(policy: BudgetPolicy, resolve: BudgetScopeResolution): string[] {
  if (policy.scopeKind === "ceo") return policy.scopeId === null && resolve.ceoAgentId ? [resolve.ceoAgentId] : [];
  if (policy.scopeId === null) return [];
  const members = resolve.divisionAgents(policy.scopeId);
  if (policy.scopeKind === "division-shared") return members.map((member) => member.id);
  return members.filter((member) => member.model === policy.model).map((member) => member.id);
}

/** This month's spend of one policy's scope, in US cents, rounded. Throws when the usage read fails. */
export function monthSpendCentsForBudgetPolicy(
  database: OpenBotDatabase,
  policy: BudgetPolicy,
  resolve: BudgetScopeResolution,
  now: Date,
): number {
  const agentIds = new Set(agentsForBudgetPolicy(policy, resolve));
  if (agentIds.size === 0) return 0;
  const startDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
  const { agents } = database.usage.readHost({ startDate, endDate: now.toISOString(), timeZone: "UTC" });
  let cents = 0;
  for (const agent of agents) {
    if (agentIds.has(agent.agentId)) cents += Math.round((agent.estimatedCostUsd ?? 0) * 100);
  }
  return cents;
}
