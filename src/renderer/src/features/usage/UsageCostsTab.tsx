import {
  analyticsRange,
  type BudgetPolicy,
  type ClientAgentSummary,
  type CompanyDivisionRow,
  type CompanyMemberRow,
  type CompanyRow,
  type HostAnalytics,
} from "@openbot/contracts/ipc";
import { Input, Tabs } from "@openbot/ui";
import { usageCost, usageProviderName } from "@openbot/ui/features/usage/usage-format";
import { useText } from "@openbot/ui/text";
import { errorReference } from "@openbot/user-errors";
import { createEffect, createMemo, createSignal, createStore, For, onSettled, Show } from "solid-js";
import { UsageSelect } from "./UsageSelect";
import { budgetScopeResolution, formatTokens, monthSpendCentsForBudgetPolicy } from "./usage-audit-format";
import type { UsageAuditPort } from "./usage-audit-port";

export interface UsageCostsTabProps {
  serverId: string;
  agents: readonly ClientAgentSummary[];
  port: UsageAuditPort;
}

type CostsRangeKind = "mtd" | "7d" | "30d" | "ytd" | "all" | "custom";
type CostsSubTab = "overview" | "providers" | "billers" | "finance" | "decisions" | "fast";

interface CostsState {
  report: HostAnalytics | null;
  month: HostAnalytics | null;
  company: CompanyRow | null;
  policies: BudgetPolicy[];
  divisions: CompanyDivisionRow[];
  membersByDivision: Record<string, CompanyMemberRow[]>;
  phase: "loading" | "ready" | "error";
  errorReference: string | null;
}

const COSTS_RANGE_OPTIONS: readonly CostsRangeKind[] = ["mtd", "7d", "30d", "ytd", "all", "custom"];
const COSTS_SUB_TABS: readonly CostsSubTab[] = ["overview", "providers", "billers", "finance", "decisions", "fast"];

/** The sub-tab a Tabs value names, or nothing when the value is not one of the six. */
function isCostsSubTab(value: string): value is CostsSubTab {
  return COSTS_SUB_TABS.some((tab) => tab === value);
}

function rangeDates(
  kind: CostsRangeKind,
  from: string,
  to: string,
): { startDate: string; endDate: string; timeZone: string } {
  // `analyticsRange` needs an agent id; the tab keeps only the dates it computes.
  const days = (count: number) => {
    const { startDate, endDate, timeZone } = analyticsRange("", count, new Date());
    return { startDate, endDate, timeZone };
  };
  const now = new Date();
  if (kind === "custom")
    return { startDate: from, endDate: to, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone };
  if (kind === "7d") return days(7);
  if (kind === "30d") return days(30);
  if (kind === "mtd") return days(now.getDate());
  if (kind === "ytd") {
    const startOfYear = new Date(now.getFullYear(), 0, 1);
    return days(Math.floor((now.getTime() - startOfYear.getTime()) / 86400000) + 1);
  }
  return days(367);
}

/**
 * The token and cost analytics the host already records, with the five summary cards and the
 * sub-tabs of the attachment. What has no source — subscriptions, recorded charges, billers,
 * decisions, fast responses — shows an honest empty state, never an invented number.
 */
export function UsageCostsTab(props: UsageCostsTabProps) {
  const { t } = useText();
  const [state, setState] = createStore<CostsState>({
    report: null,
    month: null,
    company: null,
    policies: [],
    divisions: [],
    membersByDivision: {},
    phase: "loading",
    errorReference: null,
  });
  const [range, setRange] = createStore<{ kind: CostsRangeKind; from: string; to: string }>({
    kind: "30d",
    from: "",
    to: "",
  });
  const [subTab, setSubTab] = createSignal<CostsSubTab>("overview");
  let generation = 0;

  const agentName = (id: string) => props.agents.find((agent) => agent.id === id)?.name ?? id;
  const modelByAgentId = createMemo(() => {
    const map = new Map<string, string>();
    for (const agent of props.agents) {
      if (agent.provider && agent.model) map.set(agent.id, `${agent.provider}:${agent.model}`);
    }
    return map;
  });

  async function load(background = false): Promise<void> {
    const request = ++generation;
    if (!background) setState((draft) => ({ ...draft, phase: "loading" }));
    try {
      const dates = rangeDates(range.kind, range.from, range.to);
      const {
        startDate: monthStart,
        endDate: monthEnd,
        timeZone: monthZone,
      } = analyticsRange("", new Date().getDate(), new Date());
      const monthDates = { startDate: monthStart, endDate: monthEnd, timeZone: monthZone };
      const [report, month, company, policies, divisions] = await Promise.all([
        props.port.agent.getHostAnalytics({ ...dates }, props.serverId),
        props.port.agent.getHostAnalytics({ ...monthDates }, props.serverId),
        props.port.agent.read(props.serverId).catch(() => null),
        props.port.agent.listBudgetPolicies(props.serverId).catch(() => null),
        props.port.agent.divisions(props.serverId).catch(() => null),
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
      setState((draft) => ({
        ...draft,
        report,
        month,
        company,
        policies: policies?.policies ?? [],
        divisions: divisions?.divisions ?? [],
        membersByDivision,
        phase: "ready",
        errorReference: null,
      }));
    } catch (error) {
      if (request !== generation) return;
      setState((draft) => ({ ...draft, phase: "error", errorReference: errorReference(error) }));
    }
  }

  createEffect(
    () => [range.kind, range.from, range.to, props.serverId],
    () => {
      void load();
    },
  );
  onSettled(() => {
    const unsubscribe = props.port.agent.onScopedEvent(({ serverId, event }) => {
      if (serverId === props.serverId && event.type === "turn-completed") void load(true);
    });
    return () => {
      generation++;
      unsubscribe();
    };
  });

  const totals = () => state.report?.totals;
  const monthSpendCents = () => Math.round((state.month?.totals.estimatedCostUsd ?? 0) * 100);
  const budgetCents = () => state.company?.budgetMonthlyCents ?? 0;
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
  const policyUsage = createMemo(() => {
    const resolve = resolution();
    const month = state.month;
    if (!resolve || !month) return [];
    return state.policies.map((policy) => ({
      policy,
      spendCents: monthSpendCentsForBudgetPolicy(month.agents, policy, resolve),
    }));
  });
  const providers = createMemo(() => {
    const byProvider = new Map<string, { tokens: number; cost: number; days: number }>();
    for (const cell of state.report?.providerDaily ?? []) {
      const row = byProvider.get(cell.provider) ?? { tokens: 0, cost: 0, days: 0 };
      row.tokens += cell.processedTokens;
      row.cost += cell.estimatedCostUsd ?? 0;
      row.days += 1;
      byProvider.set(cell.provider, row);
    }
    return [...byProvider.entries()].sort((a, b) => b[1].cost - a[1].cost);
  });
  const policyLabel = (policy: BudgetPolicy) => {
    if (policy.scopeKind === "ceo") return t("usage.costs.budgetCeo");
    const division = state.divisions.find((candidate) => candidate.id === policy.scopeId);
    const name = division?.name ?? policy.scopeId ?? "";
    return policy.scopeKind === "division-shared"
      ? t("usage.costs.budgetDivisionShared", { division: name })
      : t("usage.costs.budgetDivisionModel", { division: name, model: policy.model ?? "" });
  };

  return (
    <div class="usage-audit-tab">
      <div class="usage-audit-filters">
        <UsageSelect
          label={t("usage.costs.range")}
          options={COSTS_RANGE_OPTIONS}
          optionLabels={{
            mtd: "usage.costs.range.mtd",
            "7d": "usage.costs.range.7d",
            "30d": "usage.costs.range.30d",
            ytd: "usage.costs.range.ytd",
            all: "usage.costs.range.all",
            custom: "usage.costs.range.custom",
          }}
          value={range.kind}
          onChange={(value) =>
            setRange((draft) => {
              draft.kind = value;
            })
          }
        />
        <Show when={range.kind === "custom"}>
          <label class="usage-audit-date">
            {t("usage.costs.from")}
            <Input
              type="date"
              value={range.from}
              onInput={(event) =>
                setRange((draft) => {
                  draft.from = event.currentTarget.value;
                })
              }
            />
          </label>
          <label class="usage-audit-date">
            {t("usage.costs.to")}
            <Input
              type="date"
              value={range.to}
              onInput={(event) =>
                setRange((draft) => {
                  draft.to = event.currentTarget.value;
                })
              }
            />
          </label>
        </Show>
      </div>
      <Show when={state.phase === "loading"}>
        <p class="usage-audit-note">{t("usage.costs.loading")}</p>
      </Show>
      <Show when={state.phase === "error"}>
        <p class="usage-audit-note">{t("usage.costs.loadFailed", { reference: state.errorReference ?? "" })}</p>
      </Show>
      <Show when={state.phase === "ready"}>
        <div class="usage-audit-cards">
          <section class="usage-audit-card">
            <h3>{t("usage.costs.cardApiSpend")}</h3>
            <p class="usage-audit-card-value">{usageCost(totals()?.estimatedCostUsd ?? null)}</p>
            <p class="usage-audit-card-sub">
              {t("usage.costs.tokensIn", { count: formatTokens(totals()?.uncachedInput ?? null) })} ·{" "}
              {t("usage.costs.tokensOut", { count: formatTokens(totals()?.output ?? null) })} ·{" "}
              {t("usage.costs.tokensCached", { count: formatTokens(totals()?.cachedInput ?? null) })}
            </p>
          </section>
          <section class="usage-audit-card">
            <h3>{t("usage.costs.cardSubscriptions")}</h3>
            <p class="usage-audit-card-value">—</p>
            <p class="usage-audit-card-sub">{t("usage.costs.noSubscriptions")}</p>
          </section>
          <section class="usage-audit-card">
            <h3>{t("usage.costs.cardBudget")}</h3>
            <p class="usage-audit-card-value">
              {budgetCents() === 0
                ? t("usage.costs.budgetOpen")
                : `${usageCost(monthSpendCents() / 100)} / ${usageCost(budgetCents() / 100)}`}
            </p>
            <p class="usage-audit-card-sub">{t("usage.costs.budgetMonth")}</p>
          </section>
          <section class="usage-audit-card">
            <h3>{t("usage.costs.cardCharges")}</h3>
            <p class="usage-audit-card-value">{usageCost(0)}</p>
            <p class="usage-audit-card-sub">{t("usage.costs.chargesNone")}</p>
          </section>
          <section class="usage-audit-card">
            <h3>{t("usage.costs.cardFinanceEvents")}</h3>
            <p class="usage-audit-card-value">0</p>
            <p class="usage-audit-card-sub">
              {t("usage.costs.financeEstimated", { amount: usageCost(totals()?.estimatedCostUsd ?? null) })}
            </p>
          </section>
        </div>
        <Tabs.Root
          value={subTab()}
          onChange={(value) => {
            if (value && isCostsSubTab(value)) setSubTab(value);
          }}
        >
          <Tabs.List class="usage-audit-subtabs" aria-label={t("usage.costs.subTabs")}>
            <Tabs.Trigger value="overview">{t("usage.costs.subTabOverview")}</Tabs.Trigger>
            <Tabs.Trigger value="providers">{t("usage.costs.subTabProviders")}</Tabs.Trigger>
            <Tabs.Trigger value="billers">{t("usage.costs.subTabBillers")}</Tabs.Trigger>
            <Tabs.Trigger value="finance">{t("usage.costs.subTabFinance")}</Tabs.Trigger>
            <Tabs.Trigger value="decisions">{t("usage.costs.subTabDecisions")}</Tabs.Trigger>
            <Tabs.Trigger value="fast">{t("usage.costs.subTabFast")}</Tabs.Trigger>
          </Tabs.List>
        </Tabs.Root>
        <Show when={subTab() === "overview"}>
          <h3>{t("usage.costs.byAgent")}</h3>
          <Show when={(state.report?.agents.length ?? 0) === 0}>
            <p class="usage-audit-empty">{t("usage.costs.byAgentEmpty")}</p>
          </Show>
          <table class="usage-audit-table">
            <thead>
              <tr>
                <th>{t("usage.costs.agent")}</th>
                <th>{t("usage.costs.tokens")}</th>
                <th>{t("usage.costs.cost")}</th>
              </tr>
            </thead>
            <tbody>
              <For each={state.report?.agents ?? []}>
                {(agent) => (
                  <tr>
                    <td>{agentName(agent.agentId)}</td>
                    <td>{formatTokens(agent.processedTokens)}</td>
                    <td>{usageCost(agent.estimatedCostUsd)}</td>
                  </tr>
                )}
              </For>
            </tbody>
          </table>
          <h3>{t("usage.costs.byUser")}</h3>
          <table class="usage-audit-table">
            <thead>
              <tr>
                <th>{t("usage.costs.user")}</th>
                <th>{t("usage.costs.tokens")}</th>
                <th>{t("usage.costs.cost")}</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>{t("usage.costs.unattributed")}</td>
                <td>{formatTokens(totals()?.processedTokens ?? null)}</td>
                <td>{usageCost(totals()?.estimatedCostUsd ?? null)}</td>
              </tr>
            </tbody>
          </table>
          <p class="usage-audit-note">{t("usage.costs.unattributedNote")}</p>
          <h3>{t("usage.costs.byProject")}</h3>
          <table class="usage-audit-table">
            <thead>
              <tr>
                <th>{t("usage.costs.project")}</th>
                <th>{t("usage.costs.tokens")}</th>
                <th>{t("usage.costs.cost")}</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>{t("usage.costs.unattributed")}</td>
                <td>{formatTokens(totals()?.processedTokens ?? null)}</td>
                <td>{usageCost(totals()?.estimatedCostUsd ?? null)}</td>
              </tr>
            </tbody>
          </table>
          <Show when={policyUsage().length > 0}>
            <h3>{t("usage.costs.budgetUsage")}</h3>
            <table class="usage-audit-table">
              <thead>
                <tr>
                  <th>{t("usage.costs.budgetScope")}</th>
                  <th>{t("usage.costs.budgetLimit")}</th>
                  <th>{t("usage.costs.budgetSpent")}</th>
                </tr>
              </thead>
              <tbody>
                <For each={policyUsage()}>
                  {({ policy, spendCents }) => (
                    <tr>
                      <td>{policyLabel(policy)}</td>
                      <td>
                        {policy.budgetMonthlyCents === 0
                          ? t("usage.costs.budgetOpen")
                          : usageCost(policy.budgetMonthlyCents / 100)}
                      </td>
                      <td>{usageCost(spendCents / 100)}</td>
                    </tr>
                  )}
                </For>
              </tbody>
            </table>
          </Show>
          <h3>{t("usage.costs.financeLedger")}</h3>
          <table class="usage-audit-table">
            <tbody>
              <tr>
                <td>{t("usage.costs.ledgerDebits")}</td>
                <td>{usageCost(0)}</td>
              </tr>
              <tr>
                <td>{t("usage.costs.ledgerCredits")}</td>
                <td>{usageCost(0)}</td>
              </tr>
              <tr>
                <td>{t("usage.costs.ledgerNet")}</td>
                <td>{usageCost(0)}</td>
              </tr>
              <tr>
                <td>{t("usage.costs.ledgerEstimated")}</td>
                <td>{usageCost(totals()?.estimatedCostUsd ?? null)}</td>
              </tr>
            </tbody>
          </table>
        </Show>
        <Show when={subTab() === "providers"}>
          <Show when={providers().length === 0}>
            <p class="usage-audit-empty">{t("usage.costs.providersEmpty")}</p>
          </Show>
          <table class="usage-audit-table">
            <thead>
              <tr>
                <th>{t("usage.costs.provider")}</th>
                <th>{t("usage.costs.tokens")}</th>
                <th>{t("usage.costs.cost")}</th>
              </tr>
            </thead>
            <tbody>
              <For each={providers()}>
                {([provider, row]) => (
                  <tr>
                    <td>{usageProviderName(provider)}</td>
                    <td>{formatTokens(row.tokens)}</td>
                    <td>{usageCost(row.cost)}</td>
                  </tr>
                )}
              </For>
            </tbody>
          </table>
        </Show>
        <Show when={subTab() === "billers"}>
          <p class="usage-audit-empty">{t("usage.costs.billersEmpty")}</p>
        </Show>
        <Show when={subTab() === "finance"}>
          <table class="usage-audit-table">
            <tbody>
              <tr>
                <td>{t("usage.costs.ledgerDebits")}</td>
                <td>{usageCost(0)}</td>
              </tr>
              <tr>
                <td>{t("usage.costs.ledgerCredits")}</td>
                <td>{usageCost(0)}</td>
              </tr>
              <tr>
                <td>{t("usage.costs.ledgerNet")}</td>
                <td>{usageCost(0)}</td>
              </tr>
              <tr>
                <td>{t("usage.costs.ledgerEstimated")}</td>
                <td>{usageCost(totals()?.estimatedCostUsd ?? null)}</td>
              </tr>
            </tbody>
          </table>
        </Show>
        <Show when={subTab() === "decisions"}>
          <p class="usage-audit-empty">{t("usage.costs.decisionsEmpty")}</p>
        </Show>
        <Show when={subTab() === "fast"}>
          <p class="usage-audit-empty">{t("usage.costs.fastEmpty")}</p>
        </Show>
      </Show>
    </div>
  );
}
