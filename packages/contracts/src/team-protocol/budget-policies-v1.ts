// Frozen wire shape for the budget-policy routes. Do not import current IPC types here.
//
// What it grants, recorded here because freezing it makes it permanent: an owner or admin of a
// server reads the monthly hard-stop budget policies of its company, and saves the whole budget
// page at once: the division modes first, then the policy rows. The company monthly budget is
// the derived total of these rows, so the save answers the list again, with the total already
// recomputed. A policy names its scope (the CEO, one budget shared by a division, or one budget
// per model inside a division), its monthly budget in whole minor currency units, and whether
// the hard stop holds it.
//
// No new capability string: the protocol 9 capability list is full at its 256 limit, so these
// routes ride under `company-v1` (`COMPANY_CAPABILITY`), the same capability as the company
// routes beside them (the B6 precedent in `route-company-shared.ts`: the first-direction route
// was added under the same capability). A host without these routes answers 404, and the client
// reads that as unsupported. Widening any part needs a second capability string.
import { isDynamicRecord, isString } from "../runtime-values";
import type { TeamProtocolV1JsonObject } from "./v1";

export const BUDGET_POLICY_ROUTES = {
  list: "/v1/company/budget-policies",
  save: "/v1/company/budget-policies/save",
} as const;

const SCOPE_KINDS = ["ceo", "division-shared", "division-per-model"] as const;

function record(value: unknown) {
  if (!isDynamicRecord(value)) throw new Error("Invalid budget policies response.");
  return value;
}
function text(value: unknown, limit = 256): string {
  if (!isString(value) || !value || value.length > limit) throw new Error("Invalid budget policy text.");
  return value;
}
function nullableText(value: unknown, limit = 256): string | null {
  if (value === null || value === undefined) return null;
  return text(value, limit);
}
function timestamp(value: unknown): string {
  if (!isString(value) || !Number.isFinite(Date.parse(value))) throw new Error("Invalid budget policy timestamp.");
  return value;
}
function nullableTimestamp(value: unknown): string | null {
  if (value === null) return null;
  return timestamp(value);
}
function cents(value: unknown): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0)
    throw new Error("Invalid budget policy budget.");
  return value;
}

function decodePolicy(row: unknown): TeamProtocolV1JsonObject {
  const value = record(row);
  const scopeKind = value.scopeKind;
  if (!isString(scopeKind) || !SCOPE_KINDS.some((kind) => kind === scopeKind))
    throw new Error("Invalid budget policy scope.");
  if (typeof value.paused !== "boolean") throw new Error("Invalid budget policy pause.");
  return {
    id: text(value.id),
    scopeKind,
    scopeId: nullableText(value.scopeId),
    model: nullableText(value.model),
    budgetMonthlyCents: cents(value.budgetMonthlyCents),
    paused: value.paused,
    pausedAt: nullableTimestamp(value.pausedAt),
    notifiedAt: nullableTimestamp(value.notifiedAt),
    createdAt: timestamp(value.createdAt),
    updatedAt: timestamp(value.updatedAt),
  };
}

export function decodeBudgetPoliciesV1Response(value: unknown): TeamProtocolV1JsonObject {
  const input = record(value);
  if (!Array.isArray(input.policies)) throw new Error("Invalid budget policies rows.");
  return { policies: input.policies.map((row) => decodePolicy(row)) };
}

function decodeSavePolicy(value: unknown): TeamProtocolV1JsonObject {
  const row = record(value);
  const scopeKind = row.scopeKind;
  if (!isString(scopeKind) || !SCOPE_KINDS.some((kind) => kind === scopeKind))
    throw new Error("Invalid budget policy scope.");
  const scopeId = nullableText(row.scopeId);
  const model = nullableText(row.model);
  if (scopeKind === "ceo" && (scopeId !== null || model !== null)) throw new Error("Invalid budget policy scope.");
  if (scopeKind !== "ceo" && scopeId === null) throw new Error("Invalid budget policy scope.");
  if (scopeKind === "division-per-model" && model === null) throw new Error("Invalid budget policy scope.");
  if (scopeKind !== "division-per-model" && model !== null) throw new Error("Invalid budget policy scope.");
  const policy: TeamProtocolV1JsonObject = {
    scopeKind,
    scopeId,
    model,
    budgetMonthlyCents: cents(row.budgetMonthlyCents),
  };
  if (row.id !== undefined) policy.id = text(row.id);
  if (row.paused !== undefined) {
    if (typeof row.paused !== "boolean") throw new Error("Invalid budget policy pause.");
    policy.paused = row.paused;
  }
  return policy;
}

/** The body of `POST /v1/company/budget-policies/save`: the division modes, then the policy rows. */
export function decodeBudgetPolicySaveV1Request(value: unknown): TeamProtocolV1JsonObject {
  const input = record(value);
  if (!Array.isArray(input.policies) || input.policies.length > 100) throw new Error("Invalid budget policies.");
  const request: TeamProtocolV1JsonObject = { policies: input.policies.map((row) => decodeSavePolicy(row)) };
  if (input.divisionModes !== undefined) {
    if (!Array.isArray(input.divisionModes) || input.divisionModes.length > 100)
      throw new Error("Invalid budget division modes.");
    request.divisionModes = input.divisionModes.map((mode) => {
      const row = record(mode);
      if (row.mode !== "shared" && row.mode !== "per-model") throw new Error("Invalid budget division mode.");
      return { divisionId: text(row.divisionId), mode: row.mode };
    });
  }
  return request;
}
