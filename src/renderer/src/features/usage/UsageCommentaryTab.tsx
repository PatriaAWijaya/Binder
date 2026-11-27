import type { AgentCommentary, AgentCommentaryType, AgentRun, ClientAgentSummary } from "@openbot/contracts/ipc";
import { Button, Input, Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import { errorReference } from "@openbot/user-errors";
import { createEffect, createMemo, createStore, For, onSettled, Show } from "solid-js";
import { UsageSelect } from "./UsageSelect";
import { formatAuditTime } from "./usage-audit-format";
import type { UsageAuditPort } from "./usage-audit-port";

export interface UsageCommentaryTabProps {
  serverId: string;
  agents: readonly ClientAgentSummary[];
  port: UsageAuditPort;
  onViewRun: (run: AgentRun) => void;
}

interface CommentaryState {
  commentary: AgentCommentary[];
  phase: "loading" | "ready" | "error";
  errorReference: string | null;
}

type CommentaryTypeFilter = "all" | AgentCommentaryType;

/**
 * What agents sent the host through `submit_commentary`: suggestions and complaints, with agent
 * and type filters and a text search. The host does not answer from this page in this milestone:
 * the list is the read side of the send path.
 */
export function UsageCommentaryTab(props: UsageCommentaryTabProps) {
  const { t } = useText();
  const [state, setState] = createStore<CommentaryState>({ commentary: [], phase: "loading", errorReference: null });
  const [filters, setFilters] = createStore<{ agent: string; type: CommentaryTypeFilter; search: string }>({
    agent: "all",
    type: "all",
    search: "",
  });
  let generation = 0;

  const agentName = (id: string) => props.agents.find((agent) => agent.id === id)?.name ?? id;

  async function load(background = false): Promise<void> {
    const request = ++generation;
    if (!background) setState((draft) => ({ ...draft, phase: "loading" }));
    try {
      const page = await props.port.agent.listCommentary(
        { agentId: filters.agent === "all" ? undefined : filters.agent },
        props.serverId,
      );
      if (request !== generation) return;
      setState((draft) => ({ ...draft, commentary: page?.commentary ?? [], phase: "ready", errorReference: null }));
    } catch (error) {
      if (request !== generation) return;
      setState((draft) => ({ ...draft, commentary: [], phase: "error", errorReference: errorReference(error) }));
    }
  }

  createEffect(
    () => [filters.agent, props.serverId],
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

  const filtered = createMemo(() => {
    const needle = filters.search.trim().toLowerCase();
    return state.commentary.filter(
      (entry) =>
        (filters.type === "all" || entry.type === filters.type) &&
        (needle === "" || entry.message.toLowerCase().includes(needle)),
    );
  });

  async function viewRun(entry: AgentCommentary) {
    if (!entry.runId) return;
    const page = await props.port.agent
      .listRuns({ agentId: entry.agentId, limit: 200 }, props.serverId)
      .catch(() => null);
    const run = page?.runs.find((candidate) => candidate.id === entry.runId);
    if (run) props.onViewRun(run);
  }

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
              {itemProps.item.rawValue === "all"
                ? t("usage.commentary.filterAllAgents")
                : agentName(itemProps.item.rawValue)}
            </SelectItem>
          )}
        >
          <SelectTrigger size="sm" aria-label={t("usage.commentary.filterAgent")}>
            <SelectValue<string>>
              {(selection) =>
                selection.selectedOption() === "all"
                  ? t("usage.commentary.filterAllAgents")
                  : agentName(selection.selectedOption())
              }
            </SelectValue>
          </SelectTrigger>
          <SelectContent />
        </Select>
        <UsageSelect
          label={t("usage.commentary.filterType")}
          options={["all", "suggestion", "complaint"] as const}
          optionLabels={{
            all: "usage.commentary.filterAllTypes",
            suggestion: "usage.commentary.type.suggestion",
            complaint: "usage.commentary.type.complaint",
          }}
          value={filters.type}
          onChange={(value) =>
            setFilters((draft) => {
              draft.type = value;
            })
          }
        />
        <label class="usage-audit-search">
          {t("usage.commentary.search")}
          <Input
            type="search"
            value={filters.search}
            onInput={(event) =>
              setFilters((draft) => {
                draft.search = event.currentTarget.value;
              })
            }
            placeholder={t("usage.commentary.searchPlaceholder")}
          />
        </label>
      </div>
      <Show when={state.phase === "loading"}>
        <p class="usage-audit-note">{t("usage.commentary.loading")}</p>
      </Show>
      <Show when={state.phase === "error"}>
        <p class="usage-audit-note">{t("usage.commentary.loadFailed", { reference: state.errorReference ?? "" })}</p>
      </Show>
      <Show when={state.phase === "ready"}>
        <p class="usage-audit-note">{t("usage.commentary.showing", { count: filtered().length })}</p>
        <Show when={filtered().length === 0}>
          <p class="usage-audit-empty">{t("usage.commentary.empty")}</p>
        </Show>
        <ul class="usage-audit-list">
          <For each={filtered()}>
            {(entry) => (
              <li class="usage-audit-row">
                <span class="usage-audit-row-main">
                  <span class="usage-audit-row-title">{entry.message}</span>
                  <span class="usage-audit-row-meta">
                    {agentName(entry.agentId)} · {formatAuditTime(entry.createdAt)}
                  </span>
                </span>
                <span class="usage-audit-row-actions">
                  <span class={`usage-audit-badge usage-audit-badge-${entry.type}`}>
                    {t(
                      entry.type === "suggestion"
                        ? "usage.commentary.type.suggestion"
                        : "usage.commentary.type.complaint",
                    )}
                  </span>
                  <Show when={entry.runId}>
                    <Button variant="ghost" onClick={() => void viewRun(entry)}>
                      {t("usage.commentary.viewRun")}
                    </Button>
                  </Show>
                </span>
              </li>
            )}
          </For>
        </ul>
      </Show>
    </div>
  );
}
