import type { AgentRun, ClientAgentSummary, ServerAuditEntry } from "@openbot/contracts/ipc";
import { Button, Input, Select, SelectContent, SelectItem, SelectTrigger, SelectValue, Tabs } from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import { errorReference } from "@openbot/user-errors";
import { createEffect, createMemo, createStore, For, onSettled, Show } from "solid-js";
import { auditLine } from "../company/CompanyDashboard";
import { useWindowPage } from "../window/window-page-context";
import { UsageSelect } from "./UsageSelect";
import { formatAuditTime, runStatusKey } from "./usage-audit-format";
import type { UsageAuditPort } from "./usage-audit-port";

export interface UsageActivityTabProps {
  serverId: string;
  agents: readonly ClientAgentSummary[];
  port: UsageAuditPort;
  onViewRun: (run: AgentRun) => void;
}

type ActivityCategory = "tasks" | "agents" | "runs" | "organization";
type ActivityEntity = "task" | "agent" | "run" | "organization";

interface ActivityRow {
  key: string;
  at: string;
  source: "audit" | "task" | "run";
  agentId: string | null;
  actor: string;
  category: ActivityCategory;
  entity: ActivityEntity;
  text: string;
  taskId?: string;
  run?: AgentRun;
}

interface ActivityFilters {
  subTab: "all" | "agent";
  agent: string;
  actor: string;
  category: "all" | ActivityCategory;
  entity: "all" | ActivityEntity;
  from: string;
  to: string;
}

interface ActivityState {
  rows: ActivityRow[];
  phase: "loading" | "ready" | "error";
  errorReference: string | null;
}

const MAX_ACTIVITY_ROWS = 500;

function auditCategory(entry: ServerAuditEntry): { category: ActivityCategory; entity: ActivityEntity } {
  return entry.change.kind === "agent-level"
    ? { category: "agents", entity: "agent" }
    : { category: "organization", entity: "organization" };
}

function csvCell(value: string): string {
  return `"${value.replace(/"/g, '""')}"`;
}

/**
 * Everything the host actually recorded, newest first: the server audit log, closed tasks, and
 * runs. Event types the attachment shows that no source records today (issue.read, cost.reported,
 * environment.lease) are not invented: they simply have no rows.
 */
export function UsageActivityTab(props: UsageActivityTabProps) {
  const { t } = useText();
  const windowPage = useWindowPage();
  const [state, setState] = createStore<ActivityState>({ rows: [], phase: "loading", errorReference: null });
  const [filters, setFilters] = createStore<ActivityFilters>({
    subTab: "all",
    agent: "all",
    actor: "all",
    category: "all",
    entity: "all",
    from: "",
    to: "",
  });
  let generation = 0;

  const agentName = (id: string) => props.agents.find((agent) => agent.id === id)?.name ?? id;

  async function load(background = false): Promise<void> {
    const request = ++generation;
    if (!background) setState((draft) => ({ ...draft, phase: "loading" }));
    try {
      const [audit, taskPages, runPages] = await Promise.all([
        props.port.hostAdmin.getAuditLog(props.serverId).catch(() => null),
        Promise.all(
          props.agents.map((agent) => props.port.agent.listTasks(agent.id, props.serverId).catch(() => null)),
        ),
        Promise.all(
          props.agents.map((agent) =>
            props.port.agent.listRuns({ agentId: agent.id, limit: 200 }, props.serverId).catch(() => null),
          ),
        ),
      ]);
      if (request !== generation) return;
      const rows: ActivityRow[] = [];
      for (const entry of audit?.entries ?? []) {
        const { category, entity } = auditCategory(entry);
        rows.push({
          key: `audit-${entry.id}`,
          at: entry.at,
          source: "audit",
          agentId: null,
          actor: entry.actor?.name ?? t("usage.activity.unknownActor"),
          category,
          entity,
          text: auditLine(entry, t),
        });
      }
      for (const page of taskPages) {
        for (const task of page?.tasks ?? []) {
          if (task.state !== "closed") continue;
          rows.push({
            key: `task-${task.id}`,
            at: task.updatedAt,
            source: "task",
            agentId: task.agentId,
            actor: agentName(task.agentId),
            category: "tasks",
            entity: "task",
            text: task.title,
            taskId: task.id,
          });
        }
      }
      for (const page of runPages) {
        for (const run of page?.runs ?? []) {
          rows.push({
            key: `run-${run.id}`,
            at: run.startedAt,
            source: "run",
            agentId: run.agentId,
            actor: agentName(run.agentId),
            category: "runs",
            entity: "run",
            text: run.summary ?? t(runStatusKey(run.status)),
            run,
          });
        }
      }
      rows.sort((a, b) => b.at.localeCompare(a.at));
      setState((draft) => ({
        ...draft,
        rows: rows.slice(0, MAX_ACTIVITY_ROWS),
        phase: "ready",
        errorReference: null,
      }));
    } catch (error) {
      if (request !== generation) return;
      setState((draft) => ({ ...draft, rows: [], phase: "error", errorReference: errorReference(error) }));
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

  const actors = createMemo(() => [...new Set(state.rows.map((row) => row.actor))].sort());
  const filtered = createMemo(() =>
    state.rows.filter((row) => {
      if (filters.subTab === "agent" && row.source === "audit") return false;
      if (filters.agent !== "all" && row.agentId !== filters.agent) return false;
      if (filters.actor !== "all" && row.actor !== filters.actor) return false;
      if (filters.category !== "all" && row.category !== filters.category) return false;
      if (filters.entity !== "all" && row.entity !== filters.entity) return false;
      const day = row.at.slice(0, 10);
      if (filters.from && day < filters.from) return false;
      if (filters.to && day > filters.to) return false;
      return true;
    }),
  );

  function exportCsv() {
    const header = ["Date", "Actor", "Action", "Entity", "Details"].map(csvCell).join(",");
    const lines = filtered().map((row) =>
      [formatAuditTime(row.at), row.actor, row.category, row.entity, row.text].map(csvCell).join(","),
    );
    const blob = new Blob([[header, ...lines].join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "activity.csv";
    anchor.click();
    // The download manager reads the blob asynchronously; revoking the URL in
    // the same tick can invalidate it before the read. Keep it alive briefly.
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function openTask(taskId: string) {
    windowPage.openTasks(null, taskId);
  }

  return (
    <div class="usage-audit-tab">
      <Tabs.Root
        value={filters.subTab}
        onChange={(value) => {
          if (value === "all" || value === "agent")
            setFilters((draft) => {
              draft.subTab = value;
            });
        }}
      >
        <Tabs.List class="usage-audit-subtabs" aria-label={t("usage.activity.subTabs")}>
          <Tabs.Trigger value="all">{t("usage.activity.subTabAll")}</Tabs.Trigger>
          <Tabs.Trigger value="agent">{t("usage.activity.subTabAgent")}</Tabs.Trigger>
        </Tabs.List>
      </Tabs.Root>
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
                ? t("usage.activity.filterAllAgents")
                : agentName(itemProps.item.rawValue)}
            </SelectItem>
          )}
        >
          <SelectTrigger size="sm" aria-label={t("usage.activity.filterAgent")}>
            <SelectValue<string>>
              {(selection) =>
                selection.selectedOption() === "all"
                  ? t("usage.activity.filterAllAgents")
                  : agentName(selection.selectedOption())
              }
            </SelectValue>
          </SelectTrigger>
          <SelectContent />
        </Select>
        <Select
          options={["all", ...actors()]}
          value={filters.actor}
          onChange={(value) => {
            if (value)
              setFilters((draft) => {
                draft.actor = value;
              });
          }}
          itemComponent={(itemProps) => (
            <SelectItem item={itemProps.item}>
              {itemProps.item.rawValue === "all" ? t("usage.activity.filterAllActors") : itemProps.item.rawValue}
            </SelectItem>
          )}
        >
          <SelectTrigger size="sm" aria-label={t("usage.activity.filterActor")}>
            <SelectValue<string>>
              {(selection) =>
                selection.selectedOption() === "all" ? t("usage.activity.filterAllActors") : selection.selectedOption()
              }
            </SelectValue>
          </SelectTrigger>
          <SelectContent />
        </Select>
        <UsageSelect
          label={t("usage.activity.filterAction")}
          options={["all", "tasks", "agents", "runs", "organization"] as const}
          optionLabels={{
            all: "usage.activity.filterAllActions",
            tasks: "usage.activity.category.tasks",
            agents: "usage.activity.category.agents",
            runs: "usage.activity.category.runs",
            organization: "usage.activity.category.organization",
          }}
          value={filters.category}
          onChange={(value) =>
            setFilters((draft) => {
              draft.category = value;
            })
          }
        />
        <UsageSelect
          label={t("usage.activity.filterEntity")}
          options={["all", "task", "agent", "run", "organization"] as const}
          optionLabels={{
            all: "usage.activity.filterAllEntities",
            task: "usage.activity.entity.task",
            agent: "usage.activity.entity.agent",
            run: "usage.activity.entity.run",
            organization: "usage.activity.entity.organization",
          }}
          value={filters.entity}
          onChange={(value) =>
            setFilters((draft) => {
              draft.entity = value;
            })
          }
        />
        <label class="usage-audit-date">
          {t("usage.activity.filterFrom")}
          <Input
            type="date"
            value={filters.from}
            onInput={(event) =>
              setFilters((draft) => {
                draft.from = event.currentTarget.value;
              })
            }
          />
        </label>
        <label class="usage-audit-date">
          {t("usage.activity.filterTo")}
          <Input
            type="date"
            value={filters.to}
            onInput={(event) =>
              setFilters((draft) => {
                draft.to = event.currentTarget.value;
              })
            }
          />
        </label>
        <Button variant="outline" onClick={exportCsv}>
          {t("usage.activity.exportCsv")}
        </Button>
      </div>
      <Show when={state.phase === "loading"}>
        <p class="usage-audit-note">{t("usage.activity.loading")}</p>
      </Show>
      <Show when={state.phase === "error"}>
        <p class="usage-audit-note">{t("usage.activity.loadFailed", { reference: state.errorReference ?? "" })}</p>
      </Show>
      <Show when={state.phase === "ready"}>
        <p class="usage-audit-note">{t("usage.activity.showing", { count: filtered().length })}</p>
        <Show when={filtered().length === 0}>
          <p class="usage-audit-empty">{t("usage.activity.empty")}</p>
        </Show>
        <ul class="usage-audit-list">
          <For each={filtered()}>
            {(row) => (
              <li class="usage-audit-row">
                <span class="usage-audit-row-main">
                  <span class="usage-audit-row-title">{row.text}</span>
                  <span class="usage-audit-row-meta">
                    {row.actor} · {formatAuditTime(row.at)}
                  </span>
                </span>
                <span class="usage-audit-row-actions">
                  <Show when={row.run}>
                    {(run) => (
                      <Button variant="ghost" onClick={() => props.onViewRun(run())}>
                        {t("usage.activity.viewRun")}
                      </Button>
                    )}
                  </Show>
                  <Show when={row.taskId}>
                    {(taskId) => (
                      <Button variant="ghost" onClick={() => openTask(taskId())}>
                        {t("usage.activity.viewTask")}
                      </Button>
                    )}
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
