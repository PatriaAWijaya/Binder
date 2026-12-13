// The 14 day Tunda sweep panel. Due Tunda leads return to the follow up
// draft queue and the draft stops at draft. The sweep also runs on a
// schedule in the job runner. Held, blocked, and opt out leads are
// skipped and counted. Sent stays 0 in test mode. One primary action
// runs the sweep now.

import { Button } from "@openbot/ui";
import type { JSX } from "@solidjs/web";
import { createStore, createUniqueId, onSettled, Show } from "solid-js";
import type { CrmTundaSweepStatus, CrmTundaSweepText, TundaSweepPort } from "./tunda-sweep-port";

export function CrmTundaSweepPanel(props: {
  port: TundaSweepPort;
  text: CrmTundaSweepText;
  initialStatus?: CrmTundaSweepStatus;
}): JSX.Element {
  const [state, setState] = createStore<{
    status: CrmTundaSweepStatus | null;
    busy: boolean;
    failed: boolean;
    notice: string | null;
    noticeFailed: boolean;
  }>({
    status: props.initialStatus ?? null,
    busy: false,
    failed: false,
    notice: null,
    noticeFailed: false,
  });

  const load = async (): Promise<void> => {
    try {
      const next = await props.port.getSweep();
      setState((draft) => {
        draft.status = next;
        draft.failed = false;
      });
    } catch {
      setState((draft) => {
        draft.failed = true;
      });
    }
  };

  const run = async (): Promise<void> => {
    setState((draft) => {
      draft.busy = true;
      draft.notice = null;
      draft.noticeFailed = false;
    });
    try {
      const result = await props.port.runSweep();
      setState((draft) => {
        draft.notice = result.done
          ? props.text.queuedDone
          : result.reason === "already-queued"
            ? props.text.alreadyQueued
            : props.text.actionFailed;
        draft.noticeFailed = !result.done && result.reason !== "already-queued";
      });
    } catch {
      setState((draft) => {
        draft.notice = props.text.actionFailed;
        draft.noticeFailed = true;
      });
    } finally {
      setState((draft) => {
        draft.busy = false;
      });
      await load();
    }
  };

  onSettled(() => {
    if (!props.initialStatus) void load();
  });

  const titleId = createUniqueId();

  return (
    <section class="crm-tunda-sweep" aria-labelledby={titleId}>
      <div class="crm-tunda-sweep-header">
        <h2 id={titleId} class="crm-tunda-sweep-title">
          {props.text.title}
        </h2>
        <Button variant="outline" size="lg" disabled={state.busy} onClick={() => void load()}>
          {props.text.refreshButton}
        </Button>
      </div>
      <p class="crm-tunda-sweep-description">{props.text.intro}</p>
      <p class="crm-tunda-sweep-description">{props.text.scheduleNote}</p>
      <p class="crm-tunda-sweep-description">{props.text.sentNote}</p>

      <Show when={state.failed}>
        <p class="crm-tunda-sweep-status" role="status" aria-live="polite">
          {props.text.failed}
        </p>
      </Show>

      <Show when={state.status} fallback={<p class="crm-tunda-sweep-status">{props.text.loading}</p>}>
        {(current) => (
          <>
            <Show when={current().state !== "active"}>
              <p class="crm-tunda-sweep-status" role="status" aria-live="polite">
                {current().state === "failed" ? props.text.failed : props.text.inactive}
              </p>
            </Show>
            <Show when={current().state === "active"}>
              <div class="crm-tunda-sweep-form">
                <Button size="lg" disabled={state.busy} onClick={() => void run()}>
                  {props.text.runButton}
                </Button>
              </div>
              <Show when={state.notice}>
                {(notice) => (
                  <p
                    class="crm-tunda-sweep-status"
                    role={state.noticeFailed ? "alert" : "status"}
                    aria-live={state.noticeFailed ? "assertive" : "polite"}
                  >
                    {notice()}
                  </p>
                )}
              </Show>
              <p class="crm-tunda-sweep-counts">
                {props.text.countsLine(
                  current().notDue,
                  current().due,
                  current().drafted,
                  current().skippedHeld,
                  current().skippedBlocked,
                  current().skippedOptout,
                  current().sent,
                )}
              </p>
              <p class="crm-tunda-sweep-status">
                {props.text.lastSweepLabel}{" "}
                <Show when={current().lastState} fallback={props.text.neverRun}>
                  {(lastState) => props.text.stateLabel[lastState()]}
                </Show>
              </p>
            </Show>
          </>
        )}
      </Show>
    </section>
  );
}
