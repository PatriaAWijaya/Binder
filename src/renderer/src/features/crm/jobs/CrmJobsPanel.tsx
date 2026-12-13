// The job queue panel. Jobs run one by one on this computer. Drafts stop at
// drafts and nothing is sent. Scrape jobs wait for a decision in jeda.

import { Button } from "@openbot/ui";
import type { JSX } from "@solidjs/web";
import { createStore, createUniqueId, For, onSettled, Show } from "solid-js";
import type { CrmJobKind, CrmJobReason, CrmJobState, CrmJobsStatus, CrmJobsText, JobsPort } from "./jobs-port";

const COUNT_STATES: readonly CrmJobState[] = ["antre", "berjalan", "jeda", "selesai", "gagal", "dibatalkan"];

export function CrmJobsPanel(props: { port: JobsPort; text: CrmJobsText; initialStatus?: CrmJobsStatus }): JSX.Element {
  const [state, setState] = createStore<{
    status: CrmJobsStatus | null;
    busy: boolean;
    failed: boolean;
  }>({ status: props.initialStatus ?? null, busy: false, failed: false });

  const load = async (): Promise<void> => {
    setState((draft) => {
      draft.busy = true;
    });
    try {
      const next = await props.port.getJobs();
      setState((draft) => {
        draft.status = next;
        draft.failed = false;
      });
    } catch {
      setState((draft) => {
        draft.failed = true;
      });
    } finally {
      setState((draft) => {
        draft.busy = false;
      });
    }
  };

  onSettled(() => {
    if (!props.initialStatus) void load();
  });

  const titleId = createUniqueId();
  const kindName = (kind: CrmJobKind): string => props.text.kindLabel[kind];
  const stateName = (jobState: CrmJobState): string => props.text.stateLabel[jobState];
  const reasonName = (reason: CrmJobReason | null): string => (reason === null ? "" : props.text.reasonLabel[reason]);

  return (
    <section class="crm-jobs" aria-labelledby={titleId}>
      <div class="crm-jobs-header">
        <h2 id={titleId} class="crm-jobs-title">
          {props.text.title}
        </h2>
        <Button variant="outline" size="lg" disabled={state.busy} onClick={() => void load()}>
          {props.text.refresh}
        </Button>
      </div>

      <p class="crm-jobs-description">{props.text.description}</p>

      <Show when={state.failed}>
        <p class="crm-jobs-status" role="status" aria-live="polite">
          {props.text.failed}
        </p>
      </Show>

      <Show when={state.status} fallback={<p class="crm-jobs-loading">{props.text.loading}</p>}>
        {(current) => (
          <>
            <Show when={current().state !== "active"}>
              <p class="crm-jobs-status" role="status" aria-live="polite">
                {current().state === "failed" ? props.text.failed : props.text.inactive}
              </p>
            </Show>
            <Show when={current().state === "active"}>
              <div class="crm-jobs-counts">
                <h3 class="crm-jobs-counts-heading">{props.text.countsHeading}</h3>
                <ul class="crm-jobs-count-list">
                  <For each={COUNT_STATES}>
                    {(jobState) => (
                      <li>
                        <span>{stateName(jobState)}</span>
                        <span class="crm-jobs-num">{current().counts[jobState]}</span>
                      </li>
                    )}
                  </For>
                </ul>
              </div>
              <Show when={current().jobs.length > 0} fallback={<p class="crm-jobs-empty">{props.text.empty}</p>}>
                <table class="crm-jobs-table">
                  <thead>
                    <tr>
                      <th scope="col">{props.text.column.job}</th>
                      <th scope="col">{props.text.column.status}</th>
                      <th scope="col">{props.text.column.reason}</th>
                      <th scope="col" class="crm-jobs-num">
                        {props.text.column.attempts}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    <For each={current().jobs} keyed={(job) => job.id}>
                      {(job) => (
                        <tr>
                          <th scope="row">{kindName(job().kind)}</th>
                          <td>
                            <span class="crm-jobs-dot" data-state={job().state} aria-hidden="true" />
                            <span>{stateName(job().state)}</span>
                          </td>
                          <td>{reasonName(job().reason)}</td>
                          <td class="crm-jobs-num">{job().attempts}</td>
                        </tr>
                      )}
                    </For>
                  </tbody>
                </table>
              </Show>
            </Show>
          </>
        )}
      </Show>
    </section>
  );
}
