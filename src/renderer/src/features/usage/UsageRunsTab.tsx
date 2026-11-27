import type { AgentRun, AgentRunStatus, ClientAgentSummary } from "@openbot/contracts/ipc";
import { Button, Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import { errorReference } from "@openbot/user-errors";
import { createEffect, createStore, For, onSettled, Show } from "solid-js";
import { UsageRunDetail } from "./UsageRunDetail";
import { UsageSelect } from "./UsageSelect";
import { formatAuditTime, formatDurationMs, newestRuns, runStatusKey } from "./usage-audit-format";
import type { UsageAuditPort } from "./usage-audit-port";

export interface UsageRunsTabProps {
  serverId: string;
  agents: readonly ClientAgentSummary[];
  port: UsageAuditPort;
  selectedRun: AgentRun | null;
  onSelectRun: (run: AgentRun | null) => void;
}

type RunStatusFilter = "all" | AgentRunStatus;

interface RunsState {
  runs: AgentRun[];
  phase: "loading" | "ready" | "error";
  errorReference: string | null;
}

/** The 200 newest recorded runs, with agent and status filters and one run detail. */
export function UsageRunsTab(props: UsageRunsTabProps) {
  const { t } = useText();
  const [state, setState] = createStore<RunsState>({ runs: [], phase: "loading", errorReference: null });
  const [filters, setFilters] = createStore<{ agent: string; status: RunStatusFilter }>({
    agent: "all",
    status: "all",
  });
  let generation = 0;

  async function load(background = false): Promise<void> {
    const request = ++generation;
    if (!background) setState((draft) => ({ ...draft, phase: "loading" }));
    try {
      const pages = await Promise.all(
        props.agents.map((agent) =>
          props.port.agent.listRuns({ agentId: agent.id, limit: 200 }, props.serverId).catch(() => null),
        ),
      );
      if (request !== generation) return;
      const runs = newestRuns(pages.flatMap((page) => page?.runs ?? []));
      setState((draft) => ({ ...draft, runs, phase: "ready", errorReference: null }));
    } catch (error) {
      if (request !== generation) return;
      setState((draft) => ({ ...draft, runs: [], phase: "error", errorReference: errorReference(error) }));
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
      if (serverId === props.serverId && event.type === "turn-completed") void load(true);
    });
    return () => {
      generation++;
      unsubscribe();
    };
  });

  const agentName = (id: string) => props.agents.find((agent) => agent.id === id)?.name ?? id;
  const filtered = () =>
    state.runs.filter(
      (run) =>
        (filters.agent === "all" || run.agentId === filters.agent) &&
        (filters.status === "all" || run.status === filters.status),
    );

  return (
    <div class="usage-audit-tab">
      <div class="usage-audit-filters">
        <Select
          options={["all", ...props.agents.map((agent) => agent.id)]}
          value={filters.agent}
          onChange={(value) => {
            if (value)
              setFilters((draft) => {
                draft.agent = value;
              });
          }}
          itemComponent={(itemProps) => (
            <SelectItem item={itemProps.item}>
              {itemProps.item.rawValue === "all" ? t("usage.runs.filterAllAgents") : agentName(itemProps.item.rawValue)}
            </SelectItem>
          )}
        >
          <SelectTrigger size="sm" aria-label={t("usage.runs.filterAgent")}>
            <SelectValue<string>>
              {(selection) =>
                selection.selectedOption() === "all"
                  ? t("usage.runs.filterAllAgents")
                  : agentName(selection.selectedOption())
              }
            </SelectValue>
          </SelectTrigger>
          <SelectContent />
        </Select>
        <UsageSelect
          label={t("usage.runs.filterStatus")}
          options={["all", "succeeded", "failed", "running", "other"] as const}
          optionLabels={{
            all: "usage.runs.filterAllStatuses",
            succeeded: "usage.runs.status.succeeded",
            failed: "usage.runs.status.failed",
            running: "usage.runs.status.running",
            other: "usage.runs.status.other",
          }}
          value={filters.status}
          onChange={(value) =>
            setFilters((draft) => {
              draft.status = value;
            })
          }
        />
      </div>
      <Show when={state.phase === "loading"}>
        <p class="usage-audit-note">{t("usage.runs.loading")}</p>
      </Show>
      <Show when={state.phase === "error"}>
        <p class="usage-audit-note">{t("usage.runs.loadFailed", { reference: state.errorReference ?? "" })}</p>
      </Show>
      <Show when={state.phase === "ready"}>
        <p class="usage-audit-note">{t("usage.runs.showing", { count: filtered().length })}</p>
        <Show when={filtered().length === 0}>
          <p class="usage-audit-empty">{t("usage.runs.empty")}</p>
        </Show>
        <ul class="usage-audit-list">
          <For each={filtered()}>
            {(run) => (
              <li>
                <Button
                  type="button"
                  variant="ghost"
                  class="usage-audit-row"
                  onClick={() => props.onSelectRun(run)}
                  aria-pressed={props.selectedRun?.id === run.id ? "true" : "false"}
                >
                  <span class="usage-audit-row-main">
                    <span class="usage-audit-row-title">{run.summary ?? t("usage.runs.noOutput")}</span>
                    <span class="usage-audit-row-meta">
                      {agentName(run.agentId)} · {formatAuditTime(run.startedAt)} · {formatDurationMs(run.durationMs)}
                    </span>
                  </span>
                  <span class={`usage-audit-status usage-audit-status-${run.status}`}>
                    {t(runStatusKey(run.status))}
                  </span>
                </Button>
              </li>
            )}
          </For>
        </ul>
        <Show when={props.selectedRun}>
          {(run) => (
            <UsageRunDetail
              run={run()}
              agents={props.agents}
              serverId={props.serverId}
              port={props.port}
              onClose={() => props.onSelectRun(null)}
            />
          )}
        </Show>
      </Show>
    </div>
  );
}
