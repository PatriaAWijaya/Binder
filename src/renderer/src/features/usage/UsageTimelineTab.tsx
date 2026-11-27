import type { AgentRun, ClientAgentSummary, HostAnalytics } from "@openbot/contracts/ipc";
import { Button, Input } from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import { errorReference } from "@openbot/user-errors";
import { createEffect, createMemo, createSignal, createStore, For, onSettled, Show } from "solid-js";
import { UsageSelect } from "./UsageSelect";
import {
  formatAuditDate,
  formatAuditTime,
  formatDurationMs,
  formatTokens,
  newestRuns,
  runStatusKey,
} from "./usage-audit-format";
import type { UsageAuditPort } from "./usage-audit-port";

export interface UsageTimelineTabProps {
  serverId: string;
  agents: readonly ClientAgentSummary[];
  port: UsageAuditPort;
  onViewRun: (run: AgentRun) => void;
}

type TimelineRangeKind = "today" | "7d" | "30d" | "custom";
type TimelineZoom = "day" | "hour";

interface TimelineState {
  runs: AgentRun[];
  report: HostAnalytics | null;
  phase: "loading" | "ready" | "error";
  errorReference: string | null;
}

interface TimelineBucket {
  key: string;
  label: string;
  count: number;
}

function dayKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function hourKey(date: Date): string {
  return date.toISOString().slice(0, 13);
}

function bucketLabel(key: string, zoom: TimelineZoom): string {
  return zoom === "day"
    ? formatAuditDate(`${key}T12:00:00Z`)
    : `${formatAuditDate(`${key}:00:00Z`)} ${key.slice(11, 13)}:00`;
}

/**
 * The work timeline of the recorded runs: run counts per day or per hour, the four stats of the
 * range, and the runs themselves. An hour view needs a range of 7 days at most: a longer range
 * stays on days and says so, rather than drawing hundreds of empty bars.
 */
export function UsageTimelineTab(props: UsageTimelineTabProps) {
  const { t } = useText();
  const [state, setState] = createStore<TimelineState>({
    runs: [],
    report: null,
    phase: "loading",
    errorReference: null,
  });
  const [range, setRange] = createStore<{ kind: TimelineRangeKind; from: string; to: string }>({
    kind: "7d",
    from: "",
    to: "",
  });
  const [zoom, setZoom] = createSignal<TimelineZoom>("day");
  let generation = 0;

  const agentName = (id: string) => props.agents.find((agent) => agent.id === id)?.name ?? id;

  const rangeDates = createMemo(() => {
    const now = new Date();
    const today = dayKey(now);
    if (range.kind === "today") return { startDate: today, endDate: today };
    if (range.kind === "7d") {
      const start = new Date(now);
      start.setUTCDate(start.getUTCDate() - 6);
      return { startDate: dayKey(start), endDate: today };
    }
    if (range.kind === "30d") {
      const start = new Date(now);
      start.setUTCDate(start.getUTCDate() - 29);
      return { startDate: dayKey(start), endDate: today };
    }
    return { startDate: range.from, endDate: range.to };
  });
  const spanDays = createMemo(() => {
    const dates = rangeDates();
    if (!dates.startDate || !dates.endDate) return 0;
    return Math.floor((Date.parse(dates.endDate) - Date.parse(dates.startDate)) / 86400000) + 1;
  });
  const effectiveZoom = createMemo<TimelineZoom>(() => (zoom() === "hour" && spanDays() <= 7 ? "hour" : "day"));

  async function load(background = false): Promise<void> {
    const request = ++generation;
    if (!background) setState((draft) => ({ ...draft, phase: "loading" }));
    try {
      const dates = rangeDates();
      const [runPages, report] = await Promise.all([
        Promise.all(
          props.agents.map((agent) =>
            props.port.agent.listRuns({ agentId: agent.id, limit: 200 }, props.serverId).catch(() => null),
          ),
        ),
        dates.startDate && dates.endDate
          ? props.port.agent
              .getHostAnalytics(
                {
                  startDate: dates.startDate,
                  endDate: dates.endDate,
                  timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
                },
                props.serverId,
              )
              .catch(() => null)
          : Promise.resolve(null),
      ]);
      if (request !== generation) return;
      const runs = newestRuns(runPages.flatMap((page) => page?.runs ?? [])).filter((run) => {
        const day = run.startedAt.slice(0, 10);
        return (!dates.startDate || day >= dates.startDate) && (!dates.endDate || day <= dates.endDate);
      });
      setState((draft) => ({ ...draft, runs, report, phase: "ready", errorReference: null }));
    } catch (error) {
      if (request !== generation) return;
      setState((draft) => ({
        ...draft,
        runs: [],
        report: null,
        phase: "error",
        errorReference: errorReference(error),
      }));
    }
  }

  createEffect(
    () => [range.kind, range.from, range.to, props.agents, props.serverId],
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

  const buckets = createMemo<TimelineBucket[]>(() => {
    const zoomValue = effectiveZoom();
    const dates = rangeDates();
    if (!dates.startDate || !dates.endDate) return [];
    const counts = new Map<string, number>();
    for (const run of state.runs) {
      const key = zoomValue === "day" ? dayKey(new Date(run.startedAt)) : hourKey(new Date(run.startedAt));
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    const keys: string[] = [];
    if (zoomValue === "day") {
      const cursor = new Date(`${dates.startDate}T12:00:00Z`);
      const end = new Date(`${dates.endDate}T12:00:00Z`);
      while (cursor <= end) {
        keys.push(dayKey(cursor));
        cursor.setUTCDate(cursor.getUTCDate() + 1);
      }
    } else {
      const cursor = new Date(`${dates.startDate}T00:00:00Z`);
      const end = new Date(`${dates.endDate}T23:00:00Z`);
      while (cursor <= end) {
        keys.push(hourKey(cursor));
        cursor.setUTCHours(cursor.getUTCHours() + 1);
      }
    }
    return keys.map((key) => ({ key, label: bucketLabel(key, zoomValue), count: counts.get(key) ?? 0 }));
  });
  const maxBucket = createMemo(() => Math.max(1, ...buckets().map((bucket) => bucket.count)));
  const runTimeMs = createMemo(() => state.runs.reduce((sum, run) => sum + (run.durationMs ?? 0), 0));
  const agentCount = createMemo(() => new Set(state.runs.map((run) => run.agentId)).size);

  return (
    <div class="usage-audit-tab">
      <div class="usage-audit-filters">
        <UsageSelect
          label={t("usage.timeline.range")}
          options={["today", "7d", "30d", "custom"] as const}
          optionLabels={{
            today: "usage.timeline.range.today",
            "7d": "usage.timeline.range.7d",
            "30d": "usage.timeline.range.30d",
            custom: "usage.timeline.range.custom",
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
            {t("usage.timeline.from")}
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
            {t("usage.timeline.to")}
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
        <fieldset class="usage-audit-zoom">
          <legend>{t("usage.timeline.zoom")}</legend>
          <Button
            variant="outline"
            onClick={() => setZoom("day")}
            disabled={effectiveZoom() === "day" && zoom() === "day"}
          >
            −
          </Button>
          <Button variant="outline" onClick={() => setZoom("hour")} disabled={zoom() === "hour"}>
            +
          </Button>
          <Button variant="ghost" onClick={() => setZoom("day")}>
            {t("usage.timeline.zoomReset")}
          </Button>
        </fieldset>
      </div>
      <Show when={state.phase === "loading"}>
        <p class="usage-audit-note">{t("usage.timeline.loading")}</p>
      </Show>
      <Show when={state.phase === "error"}>
        <p class="usage-audit-note">{t("usage.timeline.loadFailed", { reference: state.errorReference ?? "" })}</p>
      </Show>
      <Show when={state.phase === "ready"}>
        <div class="usage-audit-cards">
          <section class="usage-audit-card">
            <h3>{t("usage.timeline.statRuns")}</h3>
            <p class="usage-audit-card-value">{state.runs.length}</p>
          </section>
          <section class="usage-audit-card">
            <h3>{t("usage.timeline.statAgents")}</h3>
            <p class="usage-audit-card-value">{agentCount()}</p>
          </section>
          <section class="usage-audit-card">
            <h3>{t("usage.timeline.statRunTime")}</h3>
            <p class="usage-audit-card-value">{formatDurationMs(runTimeMs())}</p>
          </section>
          <section class="usage-audit-card">
            <h3>{t("usage.timeline.statTokens")}</h3>
            <p class="usage-audit-card-value">
              {state.report ? formatTokens(state.report.totals.processedTokens) : t("usage.timeline.tokensNotTracked")}
            </p>
          </section>
        </div>
        <Show when={zoom() === "hour" && effectiveZoom() === "day"}>
          <p class="usage-audit-note">{t("usage.timeline.hourTooLong")}</p>
        </Show>
        <Show when={state.runs.length === 0}>
          <p class="usage-audit-empty">{t("usage.timeline.empty")}</p>
        </Show>
        <Show when={state.runs.length > 0}>
          <div class="usage-audit-chart" role="img" aria-label={t("usage.timeline.chartLabel")}>
            <For each={buckets()}>
              {(bucket) => (
                <div
                  class="usage-audit-bar"
                  style={{ height: `${Math.max(2, (bucket.count / maxBucket()) * 100)}%` }}
                  title={`${bucket.label}: ${bucket.count}`}
                />
              )}
            </For>
          </div>
          <ul class="usage-audit-list">
            <For each={state.runs}>
              {(run) => (
                <li>
                  <Button type="button" variant="ghost" class="usage-audit-row" onClick={() => props.onViewRun(run)}>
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
        </Show>
      </Show>
    </div>
  );
}
