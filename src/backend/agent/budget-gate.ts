import type { AgentEvent, AgentSummary, BudgetPolicy } from "@openbot/contracts/ipc";
import { createOpenBotLogger } from "@openbot/logging";
import {
  agentsForBudgetPolicy,
  type BudgetScopeResolution,
  monthSpendCentsForBudgetPolicy,
} from "../company/budget-spend";
import { CompanyStore } from "../company/company-store";
import type { OpenBotDatabase } from "../openbot-database";

const logger = createOpenBotLogger("budget-gate");

export interface BudgetGateHooks {
  /** Sends one `budget-exhausted` event to the renderer, once per pause. */
  emit(event: AgentEvent): void;
}

export interface BudgetGateOptions {
  database: OpenBotDatabase;
  /** The agents the host knows, with the model each one runs. */
  listAgents: () => AgentSummary[];
  hooks: BudgetGateHooks;
  now?: () => Date;
}

/**
 * The budget hard stop (Q11-(c)): the agents a spent policy holds. A policy whose spend reached
 * its budget pauses, and its agents' queues sit still — they are not failed one by one — until
 * the user raises the budget or resumes the policy. The pause is a row in `budget_policy`, so it
 * survives a restart; this gate only reads that row and writes the pause when a turn crosses it.
 *
 * The gate holds the paused-agent set in memory, like `UsageLimitGate` holds its limits, and
 * reloads it when the company service says the policies changed, when a turn crosses a budget,
 * and at construction. A spend read that fails never fails the turn it checked: the check waits
 * for the next turn, and the queue keeps draining until a read proves the budget is spent.
 */
export class BudgetGate {
  readonly #database: OpenBotDatabase;
  readonly #store: CompanyStore;
  readonly #listAgents: () => AgentSummary[];
  readonly #hooks: BudgetGateHooks;
  readonly #now: () => Date;
  #pausedAgents = new Set<string>();

  constructor(options: BudgetGateOptions) {
    this.#database = options.database;
    this.#store = new CompanyStore({ database: options.database });
    this.#listAgents = options.listAgents;
    this.#hooks = options.hooks;
    this.#now = options.now ?? (() => new Date());
    this.reload();
  }

  /** False while a paused policy covers this agent. The drain scheduler asks this before starting a turn. */
  mayDrain(agentId: string): boolean {
    return !this.#pausedAgents.has(agentId);
  }

  /** Re-reads the paused policies and the agents they cover. A read that fails keeps the last set. */
  reload(): void {
    try {
      const resolve = this.#resolution();
      const paused = new Set<string>();
      for (const policy of this.#store.listBudgetPolicies()) {
        if (!policy.paused) continue;
        for (const agentId of agentsForBudgetPolicy(policy, resolve)) paused.add(agentId);
      }
      this.#pausedAgents = paused;
    } catch (error) {
      logger.warn("Budget gate could not reload the paused agents; the last set stays.", { error });
    }
  }

  /**
   * Checks the policies of one just-finished agent against this month's spend. Called once per
   * turn, beside `usageLimits.completed`: the single place turns complete. A policy the agent
   * spent past its budget pauses at once, and the host is told once, with the agents it holds.
   */
  checkAfterTurn(agentId: string): void {
    let policies: BudgetPolicy[];
    let resolve: BudgetScopeResolution;
    try {
      policies = this.#store.listBudgetPolicies();
      resolve = this.#resolution();
    } catch {
      // No policies to read means no enforcement to do; the next turn tries again.
      return;
    }
    const now = this.#now();
    for (const policy of policies) {
      if (policy.paused || policy.budgetMonthlyCents <= 0) continue;
      const agentIds = agentsForBudgetPolicy(policy, resolve);
      if (!agentIds.includes(agentId)) continue;
      let spend: number;
      try {
        spend = monthSpendCentsForBudgetPolicy(this.#database, policy, resolve, now);
      } catch (error) {
        logger.warn("Budget gate could not read this month's spend; the check waits for the next turn.", {
          policyId: policy.id,
          error,
        });
        continue;
      }
      if (spend < policy.budgetMonthlyCents) continue;
      try {
        const paused = this.#store.setBudgetPolicyPaused(policy.id, true);
        this.reload();
        if (paused.notifiedAt === null) {
          this.#store.markBudgetPolicyNotified(policy.id);
          this.#hooks.emit({
            type: "budget-exhausted",
            policyId: policy.id,
            scopeKind: policy.scopeKind,
            agentIds,
          });
        }
      } catch (error) {
        logger.warn("Budget gate could not pause a spent policy; the check waits for the next turn.", {
          policyId: policy.id,
          error,
        });
      }
    }
  }

  #resolution(): BudgetScopeResolution {
    const company = this.#store.company();
    const modelById = new Map(this.#listAgents().map((agent) => [agent.id, `${agent.provider}:${agent.model}`]));
    return {
      ceoAgentId: company?.ceoAgentId ?? null,
      divisionAgents: (divisionId: string) =>
        company
          ? this.#store
              .membersByDivision(company.id, divisionId)
              .filter((member) => member.principalType === "agent" && member.status === "active")
              .map((member) => ({ id: member.principalId, model: modelById.get(member.principalId) ?? "" }))
              .filter((member) => member.model !== "")
          : [],
    };
  }
}
