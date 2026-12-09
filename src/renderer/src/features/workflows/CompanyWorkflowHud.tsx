import type { AgentTask } from "@openbot/contracts/ipc";
import { Button } from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import { For, Show } from "solid-js";
import { companyTaskNodeId } from "./company-workflow";
import type { CompanyLiveCounts, CompanyLiveStatus } from "./company-workflow-status";

/**
 * The live control panel of the company workflow (W4, R4, K7 option A): the company and
 * division aggregates plus the blocked list, on the Workflows page only. A blocked row is a
 * button: it focuses the node on the canvas, which is the node detail on this page (the
 * canvas has no separate detail panel; a click selects the node and shows its fields).
 * Idle is shown as a count, never as a blocker: an agent with no task is not stuck.
 * The Working section (W4 fix) lists each task that runs now, with its live progress text
 * read from the same task snapshot as the counts — the task object the derivation already
 * carries, never from a canvas node, and never written back to a node field, so no graph
 * save runs on a progress tick. A task with no progress text shows only its title and the
 * running label.
 */
export function CompanyWorkflowHud(props: {
  status: CompanyLiveStatus | null;
  companyName: string;
  onFocusNode: (nodeId: string) => void;
}) {
  const { t, format } = useText();
  /** The four counts as one text line: "Working 2 · Waiting 1 · Completed 3 · Failed 0". */
  const countsLine = (counts: CompanyLiveCounts): string =>
    [
      `${t("conversation.tasks.state.running")}: ${counts.running}`,
      `${t("conversation.tasks.state.queued")}: ${counts.waiting}`,
      `${t("orgStructure.taskCompleted")}: ${counts.completed}`,
      `${t("orgStructure.taskFailed")}: ${counts.failed}`,
    ].join(" · ");
  /** The "since when" of a blocked item, or nothing when no time is known. */
  const sinceText = (since: string | null): string =>
    since === null
      ? ""
      : t("workflow.company.live.since", {
          time: format.date(new Date(since), { dateStyle: "medium", timeStyle: "short" }),
        });
  /** The tasks that work now, with the name of the agent that runs each one. */
  const workingTasks = (status: CompanyLiveStatus): { agentName: string; task: AgentTask }[] =>
    status.agents.flatMap((agent) =>
      agent.tasks
        .filter((signal) => signal.kind === "working")
        .map((signal) => ({ agentName: agent.name, task: signal.task })),
    );
  return (
    <Show when={props.status}>
      {(status) => (
        <section
          class="workflow-live-hud"
          aria-label={t("workflow.company.live.title", { company: props.companyName })}
        >
          <div class="workflow-live-hud-company">
            <h2>{t("workflow.company.live.title", { company: props.companyName })}</h2>
            <p>{countsLine(status().company)}</p>
            <Show when={status().company.agentsWithNoTask > 0}>
              <p>{t("workflow.company.live.noTasks", { count: status().company.agentsWithNoTask })}</p>
            </Show>
          </div>
          <Show when={status().divisions.length > 0}>
            <div class="workflow-live-hud-divisions">
              <h3>{t("workflow.company.live.divisions")}</h3>
              <For each={status().divisions}>
                {(division) => (
                  <div class="workflow-live-hud-division">
                    <span class="workflow-live-hud-division-name">{division.name}</span>
                    <span>{countsLine(division)}</span>
                    <For each={division.blocked}>
                      {(item) => (
                        <span class="workflow-live-hud-division-blocked">
                          {item.what} — {item.agentName}
                        </span>
                      )}
                    </For>
                  </div>
                )}
              </For>
            </div>
          </Show>
          <Show when={workingTasks(status()).length > 0}>
            <div class="workflow-live-hud-working">
              <h3>{t("workflow.company.live.workingTitle")}</h3>
              <ul class="workflow-live-hud-working-list">
                <For each={workingTasks(status())}>
                  {(item) => (
                    <li>
                      <Button
                        type="button"
                        variant="ghost"
                        class="workflow-live-working-row"
                        onClick={() => props.onFocusNode(companyTaskNodeId(item.task.id))}
                      >
                        <span class="workflow-live-working-who">{item.agentName}</span>
                        <span class="workflow-live-working-what">{item.task.title}</span>
                        <span>{t("conversation.tasks.state.running")}</span>
                        <Show when={item.task.progress !== null && item.task.progress.trim() !== ""}>
                          <span class="workflow-live-working-progress">{item.task.progress}</span>
                        </Show>
                      </Button>
                    </li>
                  )}
                </For>
              </ul>
            </div>
          </Show>
          <div class="workflow-live-hud-blocked">
            <h3>{t("workflow.company.live.blockedTitle")}</h3>
            <Show
              when={status().blocked.length === 0}
              fallback={
                <ul class="workflow-live-hud-blocked-list">
                  <For each={status().blocked}>
                    {(item) => (
                      <li>
                        <Button
                          type="button"
                          variant="ghost"
                          class="workflow-live-blocked-row"
                          onClick={() => props.onFocusNode(item.nodeId)}
                        >
                          <span class="workflow-live-blocked-what">{item.what}</span>
                          <span class="workflow-live-blocked-who">{item.agentName}</span>
                          <Show when={item.since !== null}>
                            <span class="workflow-live-blocked-since">{sinceText(item.since)}</span>
                          </Show>
                          <span class="workflow-live-blocked-reason">
                            {t(item.reason.key)}
                            <Show when={item.reason.detail !== undefined}>: {item.reason.detail}</Show>
                            <Show when={item.draft}> ({t("workflow.company.live.draftThreshold")})</Show>
                          </span>
                        </Button>
                      </li>
                    )}
                  </For>
                </ul>
              }
            >
              <p>{t("workflow.company.live.noBlocked")}</p>
            </Show>
          </div>
        </section>
      )}
    </Show>
  );
}
