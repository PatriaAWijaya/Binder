// Standalone Tahap 2 frame. No page imports this file yet.
// Text comes from props until the i18n catalog keys land after the rebase decision.
// The local css import moves to the app stylesheet at integration time.
import "./activation.css";

import { Button } from "@openbot/ui";
import type { JSX } from "@solidjs/web";
import { createStore, createUniqueId, onSettled, Show } from "solid-js";
import {
  type ActivationReasonCode,
  type ActivationState,
  type ActivationStatus,
  createActivationController,
  primaryActionFor,
} from "./activation-machine";
import type { ActivationPort } from "./activation-port";

export interface CrmActivationReasonText {
  message: string;
  recoveryLabel: string;
}

export interface CrmActivationText {
  title: string;
  description: string;
  statusHeading: string;
  statusLabel: Record<ActivationStatus, string>;
  statusDescription: Record<ActivationStatus, string>;
  actionLabel: { activate: string; starting: string; open: string };
  reasonText: Record<ActivationReasonCode, CrmActivationReasonText>;
}

export interface CrmActivationPanelProps {
  port: ActivationPort;
  text: CrmActivationText;
  initialState?: ActivationState;
}

export function CrmActivationPanel(props: CrmActivationPanelProps): JSX.Element {
  const titleId = createUniqueId();

  // The controller is created once. The port and initial state are read one time on purpose.
  const controller = createActivationController(props.port, props.initialState);
  const [store, setStore] = createStore({ state: controller.getState() });

  onSettled(() => {
    // Write each state that the controller pushes into the store.
    const unsubscribe = controller.subscribe((next: ActivationState) => {
      setStore((draft) => {
        draft.state = next;
      });
    });
    // Read once after subscribe. A change before settle is not lost.
    setStore((draft) => {
      draft.state = controller.getState();
    });

    // initialState seeds story and test renders. It skips the first sync.
    // Without initialState, sync once so the first paint shows the real status.
    if (props.initialState === undefined) {
      void controller.sync();
    }

    return () => {
      unsubscribe();
      controller.dispose();
    };
  });

  const state = (): ActivationState => store.state;

  const action = () => primaryActionFor(state());

  // The unknown reason text is the fallback when the reason is null.
  const reasonText = (): CrmActivationReasonText => {
    const reason = state().reason;
    return props.text.reasonText[reason === null ? "unknown" : reason];
  };

  const primaryLabel = (): string => {
    switch (action().kind) {
      case "activate":
        return props.text.actionLabel.activate;
      case "starting":
        return props.text.actionLabel.starting;
      case "open":
        return props.text.actionLabel.open;
      case "recover":
        return reasonText().recoveryLabel;
    }
  };

  return (
    <section class="crm-activation" aria-labelledby={titleId}>
      <h2 id={titleId} class="crm-activation-title">
        {props.text.title}
      </h2>
      <p class="crm-activation-description">{props.text.description}</p>

      <p class="crm-activation-status-heading">{props.text.statusHeading}</p>
      <div class="crm-activation-status" data-status={state().status} role="status" aria-live="polite">
        <span class="crm-activation-status-dot" aria-hidden="true" />
        <span class="crm-activation-status-label">{props.text.statusLabel[state().status]}</span>
        <span class="crm-activation-status-description">{props.text.statusDescription[state().status]}</span>
      </div>

      <Show when={state().status === "failed"}>
        <p class="crm-activation-reason" role="alert">
          {reasonText().message}
        </p>
      </Show>

      <Button
        type="button"
        size="lg"
        class="crm-activation-primary"
        loading={action().busy}
        loadingLabel={props.text.actionLabel.starting}
        // A loading Button blocks activation and keeps focus. It is not natively disabled.
        disabled={action().disabled && !action().busy}
        onClick={() => {
          void controller.pressPrimary();
        }}
      >
        {primaryLabel()}
      </Button>
    </section>
  );
}
