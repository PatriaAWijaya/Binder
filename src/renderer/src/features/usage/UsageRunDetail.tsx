import type { AgentRun, AgentTask, ClientAgentSummary } from "@openbot/contracts/ipc";
import { Button } from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import { createEffect, createStore, Show } from "solid-js";
import { useWindowPage } from "../window/window-page-context";
import { formatAuditTime, formatDurationMs, runStatusKey } from "./usage-audit-format";
import type { UsageAuditPort } from "./usage-audit-port";

interface UsageRunDetailProps {
  run: AgentRun;
  agents: readonly ClientAgentSummary[];
  serverId: string;
  port: UsageAuditPort;
  onClose: () => void;
}

/**
 * One run, as the Runs tab and the Activity "View run" show it: agent, status, times, the recorded
 * output and error, and the task it worked on. There is no full transcript in the 3.1 recording:
 * the summary and the error are the record, and the task thread holds the transcript.
 */
export function UsageRunDetail(props: UsageRunDetailProps) {
  const { t } = useText();
  const windowPage = useWindowPage();
  const [task, setTask] = createStore<{ found: AgentTask | null; loaded: boolean }>({
    found: null,
    loaded: false,
  });
  const agentName = () => props.agents.find((agent) => agent.id === props.run.agentId)?.name ?? props.run.agentId;
  let generation = 0;

  createEffect(
    () => [props.run, props.serverId] as const,
    ([run, serverId]) => {
      const request = ++generation;
      if (!run.taskId) {
        setTask((draft) => ({ ...draft, found: null, loaded: true }));
        return;
      }
      setTask((draft) => ({ ...draft, found: null, loaded: false }));
      void props.port.agent
        .listTasks(run.agentId, serverId)
        .then((snapshot) => {
          if (request !== generation) return;
          setTask((draft) => ({
            ...draft,
            found: snapshot.tasks.find((candidate) => candidate.id === run.taskId) ?? null,
            loaded: true,
          }));
        })
        .catch(() => {
          if (request !== generation) return;
          setTask((draft) => ({ ...draft, found: null, loaded: true }));
        });
    },
  );

  function openTask() {
    const found = task.found;
    if (!found) return;
    windowPage.openTasks(null, found.id);
  }

  return (
    <section class="usage-audit-detail" aria-label={t("usage.runs.detailLabel")}>
      <div class="usage-audit-detail-head">
        <h3>{t("usage.runs.detailTitle")}</h3>
        <Button variant="ghost" onClick={props.onClose}>
          {t("usage.runs.detailClose")}
        </Button>
      </div>
      <dl class="usage-audit-detail-rows">
        <div>
          <dt>{t("usage.runs.agent")}</dt>
          <dd>{agentName()}</dd>
        </div>
        <div>
          <dt>{t("usage.runs.runId")}</dt>
          <dd>{props.run.id}</dd>
        </div>
        <div>
          <dt>{t("usage.runs.status")}</dt>
          <dd>{t(runStatusKey(props.run.status))}</dd>
        </div>
        <div>
          <dt>{t("usage.runs.started")}</dt>
          <dd>{formatAuditTime(props.run.startedAt)}</dd>
        </div>
        <div>
          <dt>{t("usage.runs.ended")}</dt>
          <dd>{props.run.completedAt ? formatAuditTime(props.run.completedAt) : "—"}</dd>
        </div>
        <div>
          <dt>{t("usage.runs.duration")}</dt>
          <dd>{formatDurationMs(props.run.durationMs)}</dd>
        </div>
      </dl>
      <h4>{t("usage.runs.output")}</h4>
      <p class="usage-audit-detail-text">{props.run.summary ?? t("usage.runs.noOutput")}</p>
      <Show when={props.run.error}>
        <h4>{t("usage.runs.error")}</h4>
        <p class="usage-audit-detail-text">{props.run.error}</p>
      </Show>
      <h4>{t("usage.runs.taskContext")}</h4>
      <Show when={task.loaded} fallback={<p class="usage-audit-detail-text">{t("usage.runs.taskLoading")}</p>}>
        <Show when={task.found} fallback={<p class="usage-audit-detail-text">{t("usage.runs.taskMissing")}</p>}>
          {(found) => (
            <p class="usage-audit-detail-text">
              {found().title}{" "}
              <Button variant="ghost" onClick={openTask}>
                {t("usage.runs.openTask")}
              </Button>
            </p>
          )}
        </Show>
      </Show>
      <p class="usage-audit-note">{t("usage.runs.transcriptNote")}</p>
    </section>
  );
}
