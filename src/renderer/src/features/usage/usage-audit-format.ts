import type {
  AgentRun,
  AgentRunStatus,
  AnalyticsAgent,
  BudgetPolicy,
  CompanyDivisionRow,
  CompanyMemberRow,
  CompanyRow,
} from "@openbot/contracts/ipc";
import type { AppTextKey } from "@openbot/i18n";

/** The label key of one run status. */
export function runStatusKey(status: AgentRunStatus): AppTextKey {
  if (status === "succeeded") return "usage.runs.status.succeeded";
  if (status === "failed") return "usage.runs.status.failed";
  if (status === "running") return "usage.runs.status.running";
  return "usage.runs.status.other";
}

/** A date and time in the user's locale, without seconds. */
export function formatAuditTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** A date in the user's locale, for bucket labels and date inputs. */
export function formatAuditDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

/** A run length in milliseconds, as `3.6s` or `1m 12s`. */
export function formatDurationMs(ms: number | null): string {
  if (ms === null) return "—";
  if (ms < 1000) return `${ms}ms`;
  const seconds = Math.round(ms / 100) / 10;
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  return `${minutes}m ${Math.round(seconds % 60)}s`;
}

/** A token count with thousands separators. */
export function formatTokens(count: number | null): string {
  return count === null ? "—" : count.toLocaleString();
}

/** The first instant of the current calendar month (UTC), as the budget spend helper reads it. */
export function monthStartUtc(now: Date): string {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
}

export interface BudgetScopeAgents {
  ceoAgentId: string | null;
  divisionAgents(divisionId: string): { id: string; model: string }[];
}

/**
 * How a budget policy maps to agents, from the rows the Budgets tab already reads. This mirrors
 * `budget-spend.ts` on the backend: the CEO scope is the contracted CEO agent, a shared division
 * scope is every active agent member of the division, and a per-model scope is only the members
 * that run that `provider:model` pair. A member with no model cannot spend, so it is not counted.
 */
export function agentsForBudgetPolicy(policy: BudgetPolicy, resolve: BudgetScopeAgents): string[] {
  if (policy.scopeKind === "ceo") return policy.scopeId === null && resolve.ceoAgentId ? [resolve.ceoAgentId] : [];
  if (policy.scopeId === null) return [];
  const members = resolve.divisionAgents(policy.scopeId);
  if (policy.scopeKind === "division-shared") return members.map((member) => member.id);
  return members.filter((member) => member.model === policy.model).map((member) => member.id);
}

/** This month's spend of one policy's scope, in US cents, from one host analytics read. */
export function monthSpendCentsForBudgetPolicy(
  agents: readonly AnalyticsAgent[],
  policy: BudgetPolicy,
  resolve: BudgetScopeAgents,
): number {
  const ids = new Set(agentsForBudgetPolicy(policy, resolve));
  if (ids.size === 0) return 0;
  let cents = 0;
  for (const agent of agents) {
    if (ids.has(agent.agentId)) cents += Math.round((agent.estimatedCostUsd ?? 0) * 100);
  }
  return cents;
}

/** The scope resolution of one company, from its row, divisions, members and agents. */
export function budgetScopeResolution(
  company: CompanyRow,
  divisions: readonly CompanyDivisionRow[],
  membersByDivision: ReadonlyMap<string, readonly CompanyMemberRow[]>,
  modelByAgentId: ReadonlyMap<string, string>,
): BudgetScopeAgents {
  return {
    ceoAgentId: company.ceoAgentId ?? null,
    divisionAgents: (divisionId: string) => {
      if (!divisions.some((division) => division.id === divisionId)) return [];
      return (membersByDivision.get(divisionId) ?? [])
        .filter((member) => member.principalType === "agent" && member.status === "active")
        .map((member) => ({ id: member.principalId, model: modelByAgentId.get(member.principalId) ?? "" }))
        .filter((member) => member.model !== "");
    },
  };
}

/** The models the agents of one division run, as `provider:model` pairs, in first-use order. */
export function divisionModels(
  divisionId: string,
  membersByDivision: ReadonlyMap<string, readonly CompanyMemberRow[]>,
  modelByAgentId: ReadonlyMap<string, string>,
): string[] {
  const models: string[] = [];
  for (const member of membersByDivision.get(divisionId) ?? []) {
    if (member.principalType !== "agent" || member.status !== "active") continue;
    const model = modelByAgentId.get(member.principalId);
    if (model && !models.includes(model)) models.push(model);
  }
  return models;
}

/** The newest runs first, capped at 200 — the Runs tab shows the 200 most recent runs. */
export function newestRuns(runs: readonly AgentRun[]): AgentRun[] {
  return [...runs].sort((a, b) => b.startedAt.localeCompare(a.startedAt)).slice(0, 200);
}
