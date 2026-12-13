// The payment applications panel. Only the owner account opens the
// list, and the main process checks the account session again on every
// load. A refusal shows plain words and no list. Contact and message
// render as text only. One primary action loads the list again.

import { Button } from "@openbot/ui";
import type { JSX } from "@solidjs/web";
import { createStore, createUniqueId, For, onSettled, Show } from "solid-js";
import type { CrmPaymentApplications, CrmPaymentGateReason, CrmPaymentText, PaymentPort } from "./payment-port";

function formatTime(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleString();
}

function formatDecided(iso: string | null, notDecided: string): string {
  return iso === null ? notDecided : formatTime(iso);
}

function deniedText(text: CrmPaymentText, reason: CrmPaymentGateReason | null): string {
  return reason === null ? "" : text.denied[reason];
}

export function CrmPaymentPanel(props: {
  port: PaymentPort;
  text: CrmPaymentText;
  initialResult?: CrmPaymentApplications;
}): JSX.Element {
  const [state, setState] = createStore<{
    result: CrmPaymentApplications | null;
    busy: boolean;
    failed: boolean;
  }>({
    result: props.initialResult ?? null,
    busy: false,
    failed: false,
  });

  const load = async (): Promise<void> => {
    setState((draft) => {
      draft.busy = true;
    });
    try {
      const next = await props.port.getApplications();
      setState((draft) => {
        draft.result = next;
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
    if (!props.initialResult) void load();
  });

  const titleId = createUniqueId();

  return (
    <section class="crm-payment" aria-labelledby={titleId}>
      <div class="crm-payment-header">
        <h2 id={titleId} class="crm-payment-title">
          {props.text.title}
        </h2>
        <Button size="lg" disabled={state.busy} onClick={() => void load()}>
          {props.text.refresh}
        </Button>
      </div>
      <p class="crm-payment-description">{props.text.description}</p>
      <p class="crm-payment-description">{props.text.readOnlyNote}</p>

      <Show when={state.failed}>
        <p class="crm-payment-status" role="alert" aria-live="assertive">
          {props.text.loadFailed}
        </p>
      </Show>

      <Show when={state.result} fallback={<p class="crm-payment-status">{props.text.loading}</p>}>
        {(current) => (
          <>
            <Show when={current().state === "inactive"}>
              <p class="crm-payment-status" role="status" aria-live="polite">
                {props.text.inactive}
              </p>
            </Show>
            <Show when={current().state === "denied"}>
              <p class="crm-payment-status" role="status" aria-live="polite">
                {deniedText(props.text, current().reason)}
              </p>
            </Show>
            <Show when={current().state === "allowed"}>
              <Show
                when={current().applications.length > 0}
                fallback={
                  <p class="crm-payment-status" role="status" aria-live="polite">
                    {props.text.empty}
                  </p>
                }
              >
                <ul class="crm-payment-list">
                  <For each={current().applications} keyed={(application) => application.ref}>
                    {(application) => (
                      <li class="crm-payment-item">
                        <dl class="crm-payment-fields">
                          <div class="crm-payment-field">
                            <dt>{props.text.refLabel}</dt>
                            <dd>{application().ref}</dd>
                          </div>
                          <div class="crm-payment-field">
                            <dt>{props.text.tierLabel}</dt>
                            <dd>{application().tier}</dd>
                          </div>
                          <div class="crm-payment-field">
                            <dt>{props.text.kontakLabel}</dt>
                            <dd>{application().kontak}</dd>
                          </div>
                          <div class="crm-payment-field">
                            <dt>{props.text.pesanLabel}</dt>
                            <dd>{application().pesan ?? props.text.noMessage}</dd>
                          </div>
                          <div class="crm-payment-field">
                            <dt>{props.text.statusLabel}</dt>
                            <dd>{props.text.statusLabelByStatus[application().status]}</dd>
                          </div>
                          <div class="crm-payment-field">
                            <dt>{props.text.createdLabel}</dt>
                            <dd>{formatTime(application().createdAt)}</dd>
                          </div>
                          <div class="crm-payment-field">
                            <dt>{props.text.decidedLabel}</dt>
                            <dd>{formatDecided(application().decidedAt, props.text.notDecided)}</dd>
                          </div>
                        </dl>
                      </li>
                    )}
                  </For>
                </ul>
              </Show>
            </Show>
          </>
        )}
      </Show>
    </section>
  );
}
