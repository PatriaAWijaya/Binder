import { type AgentRun, type ClientAgentSummary, WORKFLOWS_USAGE_ID } from "@openbot/contracts/ipc";
import type { AppTextKey } from "@openbot/i18n";
import { Tabs } from "@openbot/ui";
import { PageHeader } from "@openbot/ui/features/window/PageHeader";
import { useText } from "@openbot/ui/text";
import { errorReference } from "@openbot/user-errors";
import { createEffect, createSignal, createStore, For, onSettled, Show } from "solid-js";
import { createPageHeaderFrame } from "../window/page-header-frame";
import { UsageActivityTab } from "./UsageActivityTab";
import { UsageBudgetsTab } from "./UsageBudgetsTab";
import { UsageCommentaryTab } from "./UsageCommentaryTab";
import { UsageCostsTab } from "./UsageCostsTab";
import { UsageRunsTab } from "./UsageRunsTab";
import { UsageTimelineTab } from "./UsageTimelineTab";
import { type UsageAuditPort, usageAuditPort } from "./usage-audit-port";

export type UsageAuditTab = "activity" | "runs" | "commentary" | "costs" | "budgets" | "timeline";

export interface UsageAuditPageProps {
  serverId: string;
  hostName: string;
  agentId?: string;
  onBack: () => void;
  port?: UsageAuditPort;
}

const USAGE_AUDIT_TABS: readonly UsageAuditTab[] = ["activity", "runs", "commentary", "costs", "budgets", "timeline"];

const TAB_LABELS: Record<UsageAuditTab, AppTextKey> = {
  activity: "usage.audit.tab.activity",
  runs: "usage.audit.tab.runs",
  commentary: "usage.audit.tab.commentary",
  costs: "usage.audit.tab.costs",
  budgets: "usage.audit.tab.budgets",
  timeline: "usage.audit.tab.timeline",
};

/** The tab a Tabs value names, or nothing when the value is not one of the six tabs. */
function isUsageAuditTab(value: string): value is UsageAuditTab {
  return USAGE_AUDIT_TABS.some((tab) => tab === value);
}

/**
 * The Usage page, replaced by the six Audit tabs (Q3-(b)): the old provider-quota view is gone.
 * The tabs are server-wide: the agent a caller opened the page from does not scope them, because
 * an audit is the record of the whole server.
 */
export function UsageAuditPage(props: UsageAuditPageProps) {
  const { t } = useText();
  const port = () => props.port ?? usageAuditPort();
  const frame = createPageHeaderFrame();
  const [tab, setTab] = createSignal<UsageAuditTab>("activity");
  const [selectedRun, setSelectedRun] = createSignal<AgentRun | null>(null);
  const [state, setState] = createStore<{
    agents: ClientAgentSummary[];
    phase: "loading" | "ready" | "error";
    errorReference: string | null;
  }>({
    agents: [],
    phase: "loading",
    errorReference: null,
  });
  let generation = 0;

  async function loadAgents(): Promise<void> {
    const request = ++generation;
    try {
      const agents = await port().agent.listAgents(props.serverId);
      if (request !== generation) return;
      setState((draft) => ({
        ...draft,
        agents: agents.filter((agent) => agent.id !== WORKFLOWS_USAGE_ID),
        phase: "ready",
        errorReference: null,
      }));
    } catch (error) {
      if (request !== generation) return;
      setState((draft) => ({ ...draft, agents: [], phase: "error", errorReference: errorReference(error) }));
    }
  }

  createEffect(
    () => [props.serverId],
    () => {
      void loadAgents();
    },
  );
  onSettled(() => () => {
    generation++;
  });

  function viewRun(run: AgentRun) {
    setSelectedRun(run);
    setTab("runs");
  }

  return (
    <section class="agent-usage usage-audit">
      <div class="agent-usage-header">
        <PageHeader title={t("usage.audit.title")} hostName={props.hostName} onBack={props.onBack} frame={frame()} />
      </div>
      <div class="agent-usage-body">
        <p class="usage-audit-breadcrumb">
          {t("usage.audit.breadcrumb")} › {t(TAB_LABELS[tab()])}
        </p>
        <Show when={state.phase === "error"}>
          <p class="usage-audit-note">{t("usage.audit.loadFailed", { reference: state.errorReference ?? "" })}</p>
        </Show>
        <Show when={state.phase !== "error"}>
          <Tabs.Root
            value={tab()}
            onChange={(value) => {
              if (value && isUsageAuditTab(value)) setTab(value);
            }}
          >
            <Tabs.List class="usage-audit-tabs" aria-label={t("usage.audit.tabsLabel")}>
              <For each={USAGE_AUDIT_TABS}>
                {(value) => <Tabs.Trigger value={value}>{t(TAB_LABELS[value])}</Tabs.Trigger>}
              </For>
            </Tabs.List>
          </Tabs.Root>
          <Show when={tab() === "activity"}>
            <UsageActivityTab serverId={props.serverId} agents={state.agents} port={port()} onViewRun={viewRun} />
          </Show>
          <Show when={tab() === "runs"}>
            <UsageRunsTab
              serverId={props.serverId}
              agents={state.agents}
              port={port()}
              selectedRun={selectedRun()}
              onSelectRun={setSelectedRun}
            />
          </Show>
          <Show when={tab() === "commentary"}>
            <UsageCommentaryTab serverId={props.serverId} agents={state.agents} port={port()} onViewRun={viewRun} />
          </Show>
          <Show when={tab() === "costs"}>
            <UsageCostsTab serverId={props.serverId} agents={state.agents} port={port()} />
          </Show>
          <Show when={tab() === "budgets"}>
            <UsageBudgetsTab serverId={props.serverId} agents={state.agents} port={port()} />
          </Show>
          <Show when={tab() === "timeline"}>
            <UsageTimelineTab serverId={props.serverId} agents={state.agents} port={port()} onViewRun={viewRun} />
          </Show>
        </Show>
      </div>
    </section>
  );
}
