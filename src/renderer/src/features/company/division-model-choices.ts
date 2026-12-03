import { isAgentProviderRef, providerDisplayName } from "@openbot/contracts/agent-providers";
import type { ClientAgentModelOption, CompanyDivisionRow, CompanyRow } from "@openbot/contracts/ipc";
import type { AgentProfile } from "@openbot/ui/data";

/**
 * The models a division can take (T4, D1/D3): the provider models, the models the agents
 * already use, and the models the divisions already link, so a linked model never vanishes
 * from its own row. One model may serve several divisions, so the choice never filters out
 * a model another division already uses. The dashboard, the proposal cards and the division
 * dialog all offer the same list.
 */

/** The contracted CEO model pair of a company row, or null while it has none (D29 §42). */
export function ceoModelPairOf(company: CompanyRow | null | undefined): { provider: string; model: string } | null {
  if (!company?.ceoProvider || !company?.ceoModel) return null;
  return { provider: company.ceoProvider, model: company.ceoModel };
}

/** One model a division can take, keyed `provider/model`. */
export interface DivisionModelChoice {
  key: string;
  label: string;
}

/** The model key is `provider/model`: a provider id never holds a slash. */
export function divisionModelKey(provider: string, model: string): string {
  return `${provider}/${model}`;
}

export function splitDivisionModelKey(key: string): { provider: string; model: string } {
  const slash = key.indexOf("/");
  return { provider: key.slice(0, slash), model: key.slice(slash + 1) };
}

/** A provider id reads as its display name; an id no release knows reads as itself. */
export function divisionModelProviderLabel(provider: string): string {
  return isAgentProviderRef(provider) ? providerDisplayName(provider) : provider;
}

/** Every model a division can take, sorted by label. The CEO model never offers (D29 §42):
 * a division, and the head agent born on its model, must use a model that differs from the
 * CEO model. A division already linked to the CEO model keeps its link: the row still spells
 * the linked model out through `divisionModelChoiceLabel`, it only cannot pick it again. */
export function buildDivisionModelChoices(input: {
  modelOptions: readonly ClientAgentModelOption[];
  agents: readonly AgentProfile[];
  divisions: readonly CompanyDivisionRow[];
  /** The contracted CEO model pair, or null while the company has none. */
  ceoModel?: { provider: string; model: string } | null;
}): DivisionModelChoice[] {
  const byKey = new Map<string, string>();
  for (const option of input.modelOptions) {
    byKey.set(divisionModelKey(option.provider, option.id), `${option.name} · ${providerDisplayName(option.provider)}`);
  }
  for (const agent of input.agents) {
    const key = divisionModelKey(agent.provider, agent.model);
    if (!byKey.has(key)) byKey.set(key, `${agent.model} · ${providerDisplayName(agent.provider)}`);
  }
  for (const division of input.divisions) {
    if (division.modelProvider === null || division.modelProvider === undefined) continue;
    if (division.modelModel === null || division.modelModel === undefined) continue;
    const key = divisionModelKey(division.modelProvider, division.modelModel);
    if (!byKey.has(key))
      byKey.set(key, `${division.modelModel} · ${divisionModelProviderLabel(division.modelProvider)}`);
  }
  if (input.ceoModel) byKey.delete(divisionModelKey(input.ceoModel.provider, input.ceoModel.model));
  return [...byKey.entries()].map(([key, label]) => ({ key, label })).sort((a, b) => a.label.localeCompare(b.label));
}

/** The label of a linked model key, or the key itself spelled out when it is not offered. */
export function divisionModelChoiceLabel(choices: readonly DivisionModelChoice[], key: string): string {
  const found = choices.find((choice) => choice.key === key);
  if (found) return found.label;
  const { provider, model } = splitDivisionModelKey(key);
  return `${model} · ${divisionModelProviderLabel(provider)}`;
}
