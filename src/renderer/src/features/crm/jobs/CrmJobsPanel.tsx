// The job queue panel. Jobs run one by one on this computer. Drafts stop at
// drafts and nothing is sent. Scrape jobs wait for a decision in jeda.
// One primary action queues one scrape job per registered source or group.
// A queued job can cancel. The group scrape reset cancels queued and paused
// scrape jobs after an inline confirmation and never touches leads, drafts,
// or the WhatsApp session. Counts and plain reasons only.

import { Button } from "@openbot/ui";
import type { JSX } from "@solidjs/web";
import { createStore, createUniqueId, For, onSettled, Show } from "solid-js";
import type {
  CrmJobKind,
  CrmJobReason,
  CrmJobState,
  CrmJobsStatus,
  CrmJobsText,
  CrmScrapeResetStatus,
  CrmScrapeSource,
  JobsPort,
} from "./jobs-port";

const COUNT_STATES: readonly CrmJobState[] = ["antre", "berjalan", "jeda", "selesai", "gagal", "dibatalkan"];

export function CrmJobsPanel(props: { port: JobsPort; text: CrmJobsText; initialStatus?: CrmJobsStatus }): JSX.Element {
  const [state, setState] = createStore<{
    status: CrmJobsStatus | null;
    busy: boolean;
    failed: boolean;
    scrapeBusy: boolean;
    notice: string | null;
    noticeFailed: boolean;
    cancelling: string | null;
    resetStatus: CrmScrapeResetStatus | null;
    resetConfirming: boolean;
    resetBusy: boolean;
  }>({
    status: props.initialStatus ?? null,
    busy: false,
    failed: false,
    scrapeBusy: false,
    notice: null,
    noticeFailed: false,
    cancelling: null,
    resetStatus: null,
    resetConfirming: false,
    resetBusy: false,
  });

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

  const scrapeAll = async (): Promise<void> => {
    setState((draft) => {
      draft.scrapeBusy = true;
      draft.notice = null;
      draft.noticeFailed = false;
    });
    try {
      const result = await props.port.scrapeAll();
      setState((draft) => {
        if (!result.done) {
          draft.notice = props.text.scrapeAllFailed;
          draft.noticeFailed = true;
        } else if (result.targets === 0) {
          draft.notice = props.text.scrapeAllNone;
          draft.noticeFailed = false;
        } else {
          draft.notice = props.text.scrapeAllResult(result.queued, result.targets, result.duplicates, result.overLimit);
          draft.noticeFailed = false;
        }
      });
    } catch {
      setState((draft) => {
        draft.notice = props.text.scrapeAllFailed;
        draft.noticeFailed = true;
      });
    } finally {
      setState((draft) => {
        draft.scrapeBusy = false;
      });
      await load();
    }
  };

  const cancelJob = async (jobId: string): Promise<void> => {
    setState((draft) => {
      draft.cancelling = jobId;
      draft.notice = null;
      draft.noticeFailed = false;
    });
    try {
      const result = await props.port.cancelJob(jobId);
      setState((draft) => {
        draft.notice = result.done ? props.text.cancelDone : props.text.cancelFailed;
        draft.noticeFailed = !result.done;
      });
    } catch {
      setState((draft) => {
        draft.notice = props.text.cancelFailed;
        draft.noticeFailed = true;
      });
    } finally {
      setState((draft) => {
        draft.cancelling = null;
      });
      await load();
    }
  };

  // The confirmation summary is read fresh when the reset opens, so the
  // counts the user approves are the counts at that moment.
  const openReset = async (): Promise<void> => {
    setState((draft) => {
      draft.resetBusy = true;
      draft.notice = null;
      draft.noticeFailed = false;
    });
    try {
      const next = await props.port.getScrapeReset();
      setState((draft) => {
        draft.resetStatus = next;
        draft.resetConfirming = next.state === "active";
        if (next.state !== "active") {
          draft.notice = props.text.resetFailed;
          draft.noticeFailed = true;
        }
      });
    } catch {
      setState((draft) => {
        draft.notice = props.text.resetFailed;
        draft.noticeFailed = true;
      });
    } finally {
      setState((draft) => {
        draft.resetBusy = false;
      });
    }
  };

  const resetScrape = async (): Promise<void> => {
    setState((draft) => {
      draft.resetBusy = true;
      draft.notice = null;
      draft.noticeFailed = false;
    });
    try {
      const result = await props.port.resetScrape();
      setState((draft) => {
        draft.resetConfirming = false;
        if (result.done) {
          draft.notice = props.text.resetDone(result.cancelledQueued, result.cancelledPaused, result.history);
          draft.noticeFailed = false;
        } else if (result.reason === "nothing-to-reset") {
          draft.notice = props.text.resetNothing;
          draft.noticeFailed = false;
        } else if (result.reason === "running-only") {
          draft.notice = props.text.resetRunningOnly(result.running);
          draft.noticeFailed = false;
        } else {
          draft.notice = props.text.resetFailed;
          draft.noticeFailed = true;
        }
      });
    } catch {
      setState((draft) => {
        draft.resetConfirming = false;
        draft.notice = props.text.resetFailed;
        draft.noticeFailed = true;
      });
    } finally {
      setState((draft) => {
        draft.resetBusy = false;
      });
      await load();
    }
  };

  onSettled(() => {
    if (!props.initialStatus) void load();
  });

  const titleId = createUniqueId();
  const kindName = (kind: CrmJobKind): string => props.text.kindLabel[kind];
  const stateName = (jobState: CrmJobState): string => props.text.stateLabel[jobState];
  const reasonName = (reason: CrmJobReason | null): string => (reason === null ? "" : props.text.reasonLabel[reason]);
  const targetName = (source: CrmScrapeSource | null, group: string | null): string => {
    if (group) return group;
    return source ? props.text.sourceLabel[source] : "";
  };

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
              <div class="crm-jobs-scrape-all">
                <Button size="lg" disabled={state.scrapeBusy} onClick={() => void scrapeAll()}>
                  {state.scrapeBusy ? props.text.scrapeAllBusy : props.text.scrapeAll}
                </Button>
                <p class="crm-jobs-description">{props.text.scrapeAllHelp}</p>
                <Show when={state.notice}>
                  {(notice) => (
                    <p
                      class="crm-jobs-status"
                      role={state.noticeFailed ? "alert" : "status"}
                      aria-live={state.noticeFailed ? "assertive" : "polite"}
                    >
                      {notice()}
                    </p>
                  )}
                </Show>
              </div>
              <div class="crm-jobs-reset">
                <h3 class="crm-jobs-counts-heading">{props.text.resetTitle}</h3>
                <p class="crm-jobs-description">{props.text.resetHelp}</p>
                <Show
                  when={state.resetConfirming && state.resetStatus}
                  fallback={
                    <Button variant="outline" size="lg" disabled={state.resetBusy} onClick={() => void openReset()}>
                      {state.resetBusy ? props.text.resetBusy : props.text.resetButton}
                    </Button>
                  }
                >
                  {(reset) => (
                    <fieldset class="crm-jobs-reset-confirm">
                      <legend>{props.text.resetConfirmTitle}</legend>
                      <p>{props.text.resetConfirmSummary(reset().queued, reset().paused, reset().history)}</p>
                      <Show when={reset().running > 0}>
                        <p>{props.text.resetRunningNote(reset().running)}</p>
                      </Show>
                      <p>{props.text.resetConfirmUntouched}</p>
                      <div class="crm-jobs-reset-actions">
                        <Button size="lg" disabled={state.resetBusy} onClick={() => void resetScrape()}>
                          {state.resetBusy ? props.text.resetBusy : props.text.resetConfirmButton}
                        </Button>
                        <Button
                          variant="outline"
                          size="lg"
                          disabled={state.resetBusy}
                          onClick={() =>
                            setState((draft) => {
                              draft.resetConfirming = false;
                            })
                          }
                        >
                          {props.text.resetCancelButton}
                        </Button>
                      </div>
                    </fieldset>
                  )}
                </Show>
              </div>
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
                      <th scope="col">{props.text.column.source}</th>
                      <th scope="col">{props.text.column.status}</th>
                      <th scope="col">{props.text.column.reason}</th>
                      <th scope="col" class="crm-jobs-num">
                        {props.text.column.attempts}
                      </th>
                      <th scope="col">{props.text.column.action}</th>
                    </tr>
                  </thead>
                  <tbody>
                    <For each={current().jobs} keyed={(job) => job.id}>
                      {(job) => (
                        <tr>
                          <th scope="row">{kindName(job().kind)}</th>
                          <td>{targetName(job().source, job().group)}</td>
                          <td>
                            <span class="crm-jobs-dot" data-state={job().state} aria-hidden="true" />
                            <span>{stateName(job().state)}</span>
                          </td>
                          <td>
                            <div>{reasonName(job().reason)}</div>
                            <Show when={job().result}>
                              {(result) => (
                                <div class="crm-jobs-result">
                                  <div>{props.text.resultRoute[result().route]}</div>
                                  <For each={result().fallbacks}>
                                    {(fallback) => (
                                      <div>
                                        {props.text.resultFallback(props.text.routeReasonLabel[fallback.reason])}
                                      </div>
                                    )}
                                  </For>
                                  <div>
                                    {result().intervalMode === "manual" && result().intervalMs != null
                                      ? props.text.resultIntervalManual(result().intervalMs ?? 0)
                                      : result().intervalsUsed.length > 0
                                        ? props.text.resultIntervalRandom(result().intervalsUsed.join(", "))
                                        : props.text.resultIntervalNone}
                                  </div>
                                  <div>
                                    {props.text.resultCounts(
                                      result().found,
                                      result().inserted,
                                      result().duplicates,
                                      result().failed,
                                    )}
                                  </div>
                                </div>
                              )}
                            </Show>
                          </td>
                          <td class="crm-jobs-num">{job().attempts}</td>
                          <td>
                            <Show when={job().state === "antre"}>
                              <Button
                                variant="outline"
                                size="lg"
                                disabled={state.cancelling === job().id}
                                onClick={() => void cancelJob(job().id)}
                              >
                                {props.text.cancel}
                              </Button>
                            </Show>
                          </td>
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
