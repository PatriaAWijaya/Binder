import {
  type AgentTask,
  analyticsRange,
  type BudgetPolicy,
  type ClientAgentSummary,
  type CompanyDivisionRow,
  type CompanyMemberRow,
  type CompanyRow,
  type DivisionBudgetMode,
  type HostAnalytics,
  type SaveBudgetPolicyInput,
} from "@openbot/contracts/ipc";
import { Button, Input } from "@openbot/ui";
import { usageCost } from "@openbot/ui/features/usage/usage-format";
import { useText } from "@openbot/ui/text";
import { errorReference } from "@openbot/user-errors";
import { createEffect, createMemo, createStore, For, onSettled, Show } from "solid-js";
import { actionToast } from "../../action-toast";
import { useTurns } from "../../turns";
import { UsageSelect } from "./UsageSelect";
import {
  agentsForBudgetPolicy,
  budgetScopeResolution,
  divisionModels,
  monthSpendCentsForBudgetPolicy,
} from "./usage-audit-format";
import type { UsageAuditPort } from "./usage-audit-port";

export interface UsageBudgetsTabProps {
  serverId: string;
  agents: readonly ClientAgentSummary[];
  port: UsageAuditPort;
}

interface BudgetsState {
  company: CompanyRow | null;
  policies: BudgetPolicy[];
  divisions: CompanyDivisionRow[];
  membersByDivision: Record<string, CompanyMemberRow[]>;
  month: HostAnalytics | null;
  tasks: AgentTask[];
  phase: "loading" | "ready" | "error";
  errorReference: string | null;
}

interface BudgetDraft {
  ceoDollars: string;
  modes: Record<string, DivisionBudgetMode>;
  dollars: Record<string, string>;
}

function dollarsToCents(value: string): number {
  const parsed = Number.parseFloat(value);
  if (!Number.isFinite(parsed) || parsed <= 0) return 0;
  return Math.round(parsed * 100);
}

function centsToDollars(cents: number): string {
  return cents === 0 ? "" : String(cents / 100);
}

function divisionKey(divisionId: string): string {
  return divisionId;
}

function modelKey(divisionId: string, model: string): string {
  return `${divisionId}:${model}`;
}

/**
 * The per-role budget policy: the CEO's own budget, one shared budget or one budget per model
 * for each division, and the company total as their sum. When a budget is exhausted the gate
 * pauses its agents and the host is told once; raising the budget resumes them.
 */
export function UsageBudgetsTab(props: UsageBudgetsTabProps) {
  const { t } = useText();
  const { approvals } = useTurns();
  const [state, setState] = createStore<BudgetsState>({
    company: null,
    policies: [],
    divisions: [],
    membersByDivision: {},
    month: null,
    tasks: [],
    phase: "loading",
    errorReference: null,
  });
  const [draft, setDraft] = createStore<BudgetDraft>({ ceoDollars: "", modes: {}, dollars: {} });
  const [saving, setSaving] = createStore<{ value: boolean }>({ value: false });
  let generation = 0;

  const modelByAgentId = createMemo(() => {
    const map = new Map<string, string>();
    for (const agent of props.agents) {
      if (agent.provider && agent.model) map.set(agent.id, `${agent.provider}:${agent.model}`);
    }
    return map;
  });
  const resolution = createMemo(() =>
    state.company
      ? budgetScopeResolution(
          state.company,
          state.divisions,
          new Map(Object.entries(state.membersByDivision)),
          modelByAgentId(),
        )
      : null,
  );
  const spendByPolicy = createMemo(() => {
    const resolve = resolution();
    const month = state.month;
    if (!resolve || !month) return new Map<string, number>();
    const map = new Map<string, number>();
    for (const policy of state.policies)
      map.set(policy.id, monthSpendCentsForBudgetPolicy(month.agents, policy, resolve));
    return map;
  });
  const incidents = createMemo(() =>
    state.policies.filter((policy) => {
      const spend = spendByPolicy().get(policy.id) ?? 0;
      return policy.budgetMonthlyCents > 0 && spend >= policy.budgetMonthlyCents;
    }),
  );
  const pausedAgents = createMemo(() => {
    const resolve = resolution();
    if (!resolve) return [];
    const ids = new Set<string>();
    for (const policy of state.policies)
      if (policy.paused) for (const id of agentsForBudgetPolicy(policy, resolve)) ids.add(id);
    return [...ids];
  });
  const pendingApprovals = createMemo(() => {
    const waiting = new Map<string, number>();
    for (const approval of approvals()) {
      const key = `${approval.agentId}:${approval.threadId}`;
      waiting.set(key, (waiting.get(key) ?? 0) + 1);
    }
    return state.tasks.filter(
      (task) => (waiting.get(`${task.agentId}:${task.threadId}`) ?? 0) > 0 || (task.awaitedReplies ?? []).length > 0,
    ).length;
  });
  const agentName = (id: string) => props.agents.find((agent) => agent.id === id)?.name ?? id;

  function syncDraft(policies: readonly BudgetPolicy[], divisions: readonly CompanyDivisionRow[]): void {
    const modes: Record<string, DivisionBudgetMode> = {};
    const dollars: Record<string, string> = {};
    let ceoDollars = "";
    for (const policy of policies) {
      if (policy.scopeKind === "ceo") {
        ceoDollars = centsToDollars(policy.budgetMonthlyCents);
      } else if (policy.scopeId) {
        if (policy.scopeKind === "division-shared") {
          modes[policy.scopeId] = "shared";
          dollars[divisionKey(policy.scopeId)] = centsToDollars(policy.budgetMonthlyCents);
        } else if (policy.scopeKind === "division-per-model" && policy.model) {
          modes[policy.scopeId] = "per-model";
          dollars[modelKey(policy.scopeId, policy.model)] = centsToDollars(policy.budgetMonthlyCents);
        }
      }
    }
    for (const division of divisions) {
      if (!modes[division.id]) modes[division.id] = "shared";
    }
    setDraft((draft) => ({ ...draft, ceoDollars, modes, dollars }));
  }

  /** This month's spend of one policy, in cents, or 0 when the policy does not exist yet. */
  function spendOf(policy: BudgetPolicy | undefined): number {
    return policy ? (spendByPolicy().get(policy.id) ?? 0) : 0;
  }

  async function load(background = false): Promise<void> {
    const request = ++generation;
    if (!background) setState((draftState) => ({ ...draftState, phase: "loading" }));
    try {
      const { startDate, endDate, timeZone } = analyticsRange("", new Date().getDate(), new Date());
      const monthDates = { startDate, endDate, timeZone };
      const [company, policies, divisions, month, taskPages] = await Promise.all([
        props.port.agent.read(props.serverId).catch(() => null),
        props.port.agent.listBudgetPolicies(props.serverId).catch(() => null),
        props.port.agent.divisions(props.serverId).catch(() => null),
        props.port.agent.getHostAnalytics({ ...monthDates }, props.serverId).catch(() => null),
        Promise.all(
          props.agents.map((agent) => props.port.agent.listTasks(agent.id, props.serverId).catch(() => null)),
        ),
      ]);
      const memberPages = await Promise.all(
        (divisions?.divisions ?? []).map((division) =>
          props.port.agent.divisionMembers({ divisionId: division.id }, props.serverId).catch(() => null),
        ),
      );
      if (request !== generation) return;
      const membersByDivision: Record<string, CompanyMemberRow[]> = {};
      for (const [index, division] of (divisions?.divisions ?? []).entries())
        membersByDivision[division.id] = memberPages[index]?.members ?? [];
      const next = {
        company,
        policies: policies?.policies ?? [],
        divisions: divisions?.divisions ?? [],
        membersByDivision,
        month,
        tasks: taskPages.flatMap((page) => page?.tasks ?? []),
        phase: "ready" as const,
        errorReference: null,
      };
      setState((draft) => ({ ...draft, ...next }));
      if (!background) syncDraft(next.policies, next.divisions);
    } catch (error) {
      if (request !== generation) return;
      setState((draftState) => ({ ...draftState, phase: "error", errorReference: errorReference(error) }));
    }
  }

  createEffect(
    () => [props.agents, props.serverId],
    () => {
      void load();
    },
  );
  onSettled(() => {
    const unsubscribe = props.port.agent.onScopedEvent(({ serverId, event }) => {
      if (serverId !== props.serverId) return;
      if (event.type === "turn-completed" || event.type === "budget-policies-changed") void load(true);
    });
    return () => {
      generation++;
      unsubscribe();
    };
  });

  function policyByScope(
    scopeKind: BudgetPolicy["scopeKind"],
    scopeId: string | null,
    model: string | null,
  ): BudgetPolicy | undefined {
    return state.policies.find(
      (policy) => policy.scopeKind === scopeKind && policy.scopeId === scopeId && policy.model === model,
    );
  }

  async function save(): Promise<void> {
    setSaving((draft) => {
      draft.value = true;
    });
    try {
      const policies: SaveBudgetPolicyInput[] = [];
      const ceo = policyByScope("ceo", null, null);
      policies.push({
        ...(ceo ? { id: ceo.id } : {}),
        scopeKind: "ceo",
        scopeId: null,
        model: null,
        budgetMonthlyCents: dollarsToCents(draft.ceoDollars),
      });
      const divisionModes: { divisionId: string; mode: DivisionBudgetMode }[] = [];
      for (const division of state.divisions) {
        const mode = draft.modes[division.id] ?? "shared";
        divisionModes.push({ divisionId: division.id, mode });
        if (mode === "shared") {
          const existing = policyByScope("division-shared", division.id, null);
          policies.push({
            ...(existing ? { id: existing.id } : {}),
            scopeKind: "division-shared",
            scopeId: division.id,
            model: null,
            budgetMonthlyCents: dollarsToCents(draft.dollars[divisionKey(division.id)] ?? ""),
          });
        } else {
          const members = new Map(Object.entries(state.membersByDivision));
          for (const model of divisionModels(division.id, members, modelByAgentId())) {
            const existing = policyByScope("division-per-model", division.id, model);
            policies.push({
              ...(existing ? { id: existing.id } : {}),
              scopeKind: "division-per-model",
              scopeId: division.id,
              model,
              budgetMonthlyCents: dollarsToCents(draft.dollars[modelKey(division.id, model)] ?? ""),
            });
          }
        }
      }
      const saved = await props.port.agent.saveBudgetPolicies({ divisionModes, policies }, props.serverId);
      // The company total is derived from the policies (CEO + divisions), so
      // refresh it from the saved page instead of waiting for a reload: the
      // state would otherwise keep showing the pre-save total.
      setState((draftState) => {
        draftState.policies = saved.policies;
        if (draftState.company) {
          draftState.company.budgetMonthlyCents = saved.policies.reduce(
            (sum, policy) => sum + policy.budgetMonthlyCents,
            0,
          );
        }
      });
      syncDraft(saved.policies, state.divisions);
      actionToast.success(t("usage.budgets.saved"));
    } catch {
      actionToast.error(t("usage.budgets.saveFailed"));
    } finally {
      setSaving((draft) => {
        draft.value = false;
      });
    }
  }

  async function setPaused(policy: BudgetPolicy, paused: boolean): Promise<void> {
    try {
      const saved = await props.port.agent.saveBudgetPolicies(
        {
          policies: [
            {
              id: policy.id,
              scopeKind: policy.scopeKind,
              scopeId: policy.scopeId,
              model: policy.model,
              budgetMonthlyCents: policy.budgetMonthlyCents,
              paused,
            },
          ],
        },
        props.serverId,
      );
      setState((draftState) => {
        draftState.policies = saved.policies;
        if (draftState.company) {
          draftState.company.budgetMonthlyCents = saved.policies.reduce(
            (sum, policy) => sum + policy.budgetMonthlyCents,
            0,
          );
        }
      });
      actionToast.success(paused ? t("usage.budgets.paused") : t("usage.budgets.resumed"));
    } catch {
      actionToast.error(t("usage.budgets.saveFailed"));
    }
  }

  const ceoPolicy = () => policyByScope("ceo", null, null);
  const ceoSpend = () => spendOf(ceoPolicy());

  return (
    <div class="usage-audit-tab">
      <Show when={state.phase === "loading"}>
        <p class="usage-audit-note">{t("usage.budgets.loading")}</p>
      </Show>
      <Show when={state.phase === "error"}>
        <p class="usage-audit-note">{t("usage.budgets.loadFailed", { reference: state.errorReference ?? "" })}</p>
      </Show>
      <Show when={state.phase === "ready"}>
        <div class="usage-audit-cards">
          <section class="usage-audit-card">
            <h3>{t("usage.budgets.cardIncidents")}</h3>
            <p class="usage-audit-card-value">{incidents().length}</p>
            <p class="usage-audit-card-sub">{t("usage.budgets.cardIncidentsNote")}</p>
          </section>
          <section class="usage-audit-card">
            <h3>{t("usage.budgets.cardPendingApprovals")}</h3>
            <p class="usage-audit-card-value">{pendingApprovals()}</p>
            <p class="usage-audit-card-sub">{t("usage.budgets.cardPendingApprovalsNote")}</p>
          </section>
          <section class="usage-audit-card">
            <h3>{t("usage.budgets.cardPausedAgents")}</h3>
            <p class="usage-audit-card-value">{pausedAgents().length}</p>
            <p class="usage-audit-card-sub">
              {pausedAgents().length === 0
                ? t("usage.budgets.cardPausedAgentsNone")
                : pausedAgents().map(agentName).join(", ")}
            </p>
          </section>
          <section class="usage-audit-card">
            <h3>{t("usage.budgets.cardPausedProjects")}</h3>
            <p class="usage-audit-card-value">0</p>
            <p class="usage-audit-card-sub">{t("usage.budgets.cardPausedProjectsNote")}</p>
          </section>
        </div>
        <p class="usage-audit-note">
          {t("usage.budgets.companyTotal", { amount: usageCost((state.company?.budgetMonthlyCents ?? 0) / 100) })}
        </p>
        <h3>{t("usage.budgets.ceoTitle")}</h3>
        <div class="usage-audit-budget-row">
          <label>
            {t("usage.budgets.budgetUsd")}
            <Input
              type="number"
              min="0"
              step="1"
              value={draft.ceoDollars}
              onInput={(event) =>
                setDraft((draft) => {
                  draft.ceoDollars = event.currentTarget.value;
                })
              }
              placeholder={t("usage.budgets.noLimit")}
            />
          </label>
          <span class="usage-audit-budget-spend">
            {t("usage.budgets.spentThisMonth", { amount: usageCost(ceoSpend() / 100) })}
          </span>
          <Show when={ceoPolicy()}>
            {(policy) => (
              <Button variant="outline" onClick={() => void setPaused(policy(), !policy().paused)}>
                {policy().paused ? t("usage.budgets.resume") : t("usage.budgets.pause")}
              </Button>
            )}
          </Show>
        </div>
        <h3>{t("usage.budgets.divisionsTitle")}</h3>
        <Show when={state.divisions.length === 0}>
          <p class="usage-audit-empty">{t("usage.budgets.noDivisions")}</p>
        </Show>
        <For each={state.divisions}>
          {(division) => {
            const mode = () => draft.modes[division.id] ?? "shared";
            const models = () =>
              divisionModels(division.id, new Map(Object.entries(state.membersByDivision)), modelByAgentId());
            return (
              <section class="usage-audit-division">
                <h4>{division.name}</h4>
                <UsageSelect
                  label={t("usage.budgets.divisionMode")}
                  options={["shared", "per-model"] as const}
                  optionLabels={{
                    shared: "usage.budgets.modeShared",
                    "per-model": "usage.budgets.modePerModel",
                  }}
                  value={mode()}
                  onChange={(value) =>
                    setDraft((draft) => {
                      draft.modes[division.id] = value;
                    })
                  }
                />
                <Show
                  when={mode() === "per-model"}
                  fallback={
                    <div class="usage-audit-budget-row">
                      <label>
                        {t("usage.budgets.budgetUsd")}
                        <Input
                          type="number"
                          min="0"
                          step="1"
                          value={draft.dollars[divisionKey(division.id)] ?? ""}
                          onInput={(event) =>
                            setDraft((draft) => {
                              draft.dollars[divisionKey(division.id)] = event.currentTarget.value;
                            })
                          }
                          placeholder={t("usage.budgets.noLimit")}
                        />
                      </label>
                      <span class="usage-audit-budget-spend">
                        {t("usage.budgets.spentThisMonth", {
                          amount: usageCost(spendOf(policyByScope("division-shared", division.id, null)) / 100),
                        })}
                      </span>
                      <Show when={policyByScope("division-shared", division.id, null)}>
                        {(policy) => (
                          <Button variant="outline" onClick={() => void setPaused(policy(), !policy().paused)}>
                            {policy().paused ? t("usage.budgets.resume") : t("usage.budgets.pause")}
                          </Button>
                        )}
                      </Show>
                    </div>
                  }
                >
                  <For each={models()}>
                    {(model) => (
                      <div class="usage-audit-budget-row">
                        <label>
                          {model}
                          <Input
                            type="number"
                            min="0"
                            step="1"
                            value={draft.dollars[modelKey(division.id, model)] ?? ""}
                            onInput={(event) =>
                              setDraft((draft) => {
                                draft.dollars[modelKey(division.id, model)] = event.currentTarget.value;
                              })
                            }
                            placeholder={t("usage.budgets.noLimit")}
                          />
                        </label>
                        <span class="usage-audit-budget-spend">
                          {t("usage.budgets.spentThisMonth", {
                            amount: usageCost(spendOf(policyByScope("division-per-model", division.id, model)) / 100),
                          })}
                        </span>
                        <Show when={policyByScope("division-per-model", division.id, model)}>
                          {(policy) => (
                            <Button variant="outline" onClick={() => void setPaused(policy(), !policy().paused)}>
                              {policy().paused ? t("usage.budgets.resume") : t("usage.budgets.pause")}
                            </Button>
                          )}
                        </Show>
                      </div>
                    )}
                  </For>
                </Show>
              </section>
            );
          }}
        </For>
        <div class="usage-audit-actions">
          <Button onClick={() => void save()} disabled={saving.value}>
            {t("usage.budgets.save")}
          </Button>
        </div>
        <p class="usage-audit-note">{t("usage.budgets.hardStopNote")}</p>
      </Show>
    </div>
  );
}
