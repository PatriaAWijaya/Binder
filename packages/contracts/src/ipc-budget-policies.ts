import { isDynamicRecord, isString } from "./runtime-values";

/** The scope of one budget policy (Q11): the CEO's own budget, one budget shared by a whole division, or one budget per model inside a division. */
export type BudgetPolicyScopeKind = "ceo" | "division-shared" | "division-per-model";

export const BUDGET_POLICY_SCOPE_KINDS: readonly BudgetPolicyScopeKind[] = [
  "ceo",
  "division-shared",
  "division-per-model",
];

/** One monthly hard-stop spend limit for one role scope of a company. */
export interface BudgetPolicy {
  id: string;
  scopeKind: BudgetPolicyScopeKind;
  /** The division id for the two division scopes, null for the CEO scope. */
  scopeId: string | null;
  /** The `provider:model` pair for `division-per-model`, null otherwise. */
  model: string | null;
  /** The monthly budget in whole minor currency units (USD cents); 0 means no limit. */
  budgetMonthlyCents: number;
  /** True while the hard stop holds the scope: no agent of the scope starts a turn. */
  paused: boolean;
  pausedAt: string | null;
  /** When the host was told the budget ran out, once per pause. */
  notifiedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface BudgetPoliciesPage {
  policies: BudgetPolicy[];
}

/** The division budget mode the user picks per division (Q11-(b)). */
export type DivisionBudgetMode = "shared" | "per-model";

/** One policy row to save: a new row when it has no id, an update of that row when it has one. */
export interface SaveBudgetPolicyInput {
  id?: string | undefined;
  scopeKind: BudgetPolicyScopeKind;
  scopeId?: string | null | undefined;
  model?: string | null | undefined;
  budgetMonthlyCents: number;
  /** Set explicitly to pause or resume the scope; omitted leaves the pause as it is. */
  paused?: boolean | undefined;
}

/**
 * One save of the whole budget page: the division modes first (a mode change deletes the other
 * mode's rows of that division), then the policy rows. One round trip, one transaction.
 */
export interface SaveBudgetPoliciesInput {
  divisionModes?: { divisionId: string; mode: DivisionBudgetMode }[] | undefined;
  policies: SaveBudgetPolicyInput[];
}

export class BudgetPoliciesInputError extends Error {}

function isScopeKind(value: unknown): value is BudgetPolicyScopeKind {
  return isString(value) && BUDGET_POLICY_SCOPE_KINDS.some((kind) => kind === value);
}

function text(value: unknown, name: string, limit: number): string {
  if (!isString(value) || !value || value.length > limit)
    throw new BudgetPoliciesInputError(`Invalid budget policy ${name}.`);
  return value;
}

function nullableText(value: unknown, name: string, limit: number): string | null {
  if (value === null || value === undefined) return null;
  return text(value, name, limit);
}

function timestamp(value: unknown, name: string): string {
  if (!isString(value) || !Number.isFinite(Date.parse(value)))
    throw new BudgetPoliciesInputError(`Invalid budget policy ${name}.`);
  return value;
}

function nullableTimestamp(value: unknown, name: string): string | null {
  if (value === null) return null;
  return timestamp(value, name);
}

function cents(value: unknown, name: string): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0)
    throw new BudgetPoliciesInputError(`Invalid budget policy ${name}.`);
  return value;
}

function parseSavePolicy(value: unknown): SaveBudgetPolicyInput {
  if (!isDynamicRecord(value)) throw new BudgetPoliciesInputError("Invalid budget policy.");
  if (!isScopeKind(value.scopeKind)) throw new BudgetPoliciesInputError("Invalid budget policy scope.");
  const scopeKind = value.scopeKind;
  const scopeId = nullableText(value.scopeId, "division", 256);
  const model = nullableText(value.model, "model", 256);
  if (scopeKind === "ceo" && (scopeId !== null || model !== null))
    throw new BudgetPoliciesInputError("Invalid budget policy scope.");
  if (scopeKind !== "ceo" && scopeId === null) throw new BudgetPoliciesInputError("Invalid budget policy scope.");
  if (scopeKind === "division-per-model" && model === null)
    throw new BudgetPoliciesInputError("Invalid budget policy scope.");
  if (scopeKind !== "division-per-model" && model !== null)
    throw new BudgetPoliciesInputError("Invalid budget policy scope.");
  const input: SaveBudgetPolicyInput = {
    scopeKind,
    scopeId,
    model,
    budgetMonthlyCents: cents(value.budgetMonthlyCents, "budget"),
  };
  if (value.id !== undefined) input.id = text(value.id, "id", 256);
  if (value.paused !== undefined) {
    if (typeof value.paused !== "boolean") throw new BudgetPoliciesInputError("Invalid budget policy pause.");
    input.paused = value.paused;
  }
  return input;
}

export function parseSaveBudgetPoliciesInput(value: unknown): SaveBudgetPoliciesInput {
  if (!isDynamicRecord(value)) throw new BudgetPoliciesInputError("Invalid budget policies request.");
  if (!Array.isArray(value.policies) || value.policies.length > 100)
    throw new BudgetPoliciesInputError("Invalid budget policies.");
  const input: SaveBudgetPoliciesInput = { policies: value.policies.map((policy) => parseSavePolicy(policy)) };
  if (value.divisionModes !== undefined) {
    if (!Array.isArray(value.divisionModes) || value.divisionModes.length > 100)
      throw new BudgetPoliciesInputError("Invalid budget division modes.");
    input.divisionModes = value.divisionModes.map((mode) => {
      if (!isDynamicRecord(mode)) throw new BudgetPoliciesInputError("Invalid budget division mode.");
      if (mode.mode !== "shared" && mode.mode !== "per-model")
        throw new BudgetPoliciesInputError("Invalid budget division mode.");
      return { divisionId: text(mode.divisionId, "division", 256), mode: mode.mode };
    });
  }
  return input;
}

export function decodeBudgetPolicy(value: unknown): BudgetPolicy {
  if (!isDynamicRecord(value)) throw new Error("Invalid budget policy.");
  if (!isScopeKind(value.scopeKind)) throw new Error("Invalid budget policy scope.");
  if (typeof value.budgetMonthlyCents !== "number" || value.budgetMonthlyCents < 0)
    throw new Error("Invalid budget policy budget.");
  if (typeof value.paused !== "boolean") throw new Error("Invalid budget policy pause.");
  return {
    id: text(value.id, "id", 256),
    scopeKind: value.scopeKind,
    scopeId: nullableText(value.scopeId, "division", 256),
    model: nullableText(value.model, "model", 256),
    budgetMonthlyCents: value.budgetMonthlyCents,
    paused: value.paused,
    pausedAt: nullableTimestamp(value.pausedAt, "paused"),
    notifiedAt: nullableTimestamp(value.notifiedAt, "notified"),
    createdAt: timestamp(value.createdAt, "created"),
    updatedAt: timestamp(value.updatedAt, "updated"),
  };
}

export function decodeBudgetPolicies(value: unknown): BudgetPoliciesPage {
  if (!isDynamicRecord(value) || !Array.isArray(value.policies)) throw new Error("Invalid budget policies page.");
  return { policies: value.policies.map((policy) => decodeBudgetPolicy(policy)) };
}

export function decodeOptionalBudgetPolicies(value: unknown): BudgetPoliciesPage | null {
  return value === null ? null : decodeBudgetPolicies(value);
}
