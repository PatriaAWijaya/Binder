// The WhatsApp link panel with the QR code inside the app. Text and the port
// come from props. The stylesheet loads from the app stylesheet cascade.
//
// While waiting for a scan the panel polls the status, so a rotated QR and
// the connected state arrive without a press. Polling is bounded and stops
// when the state leaves waiting-scan or the panel closes. When the bound is
// reached the QR is hidden, because a stale code must not look scannable.
// After the scan the main process watcher reports later changes by event.

import { Button, QrCode } from "@openbot/ui";
import type { JSX } from "@solidjs/web";
import { createStore, createUniqueId, onSettled, Show } from "solid-js";
import {
  type CrmWhatsappLinkStatus,
  type CrmWhatsappText,
  recoveryReadsStatus,
  type WhatsappLinkPort,
} from "./whatsapp-port";

export type { CrmWhatsappText } from "./whatsapp-port";

export interface CrmWhatsappPanelProps {
  port: WhatsappLinkPort;
  text: CrmWhatsappText;
  initialStatus?: CrmWhatsappLinkStatus;
  /** Poll gap while waiting for a scan. Tests shorten it. */
  pollIntervalMs?: number;
  /** Poll bound while waiting for a scan. Tests shorten it. */
  pollLimit?: number;
  /** Watchdog bound for one action, so Working never hangs. Tests shorten it. */
  actionTimeoutMs?: number;
}

const FAILED_UNKNOWN: CrmWhatsappLinkStatus = { state: "failed", reason: "unknown", qr: null };
// Before the first real read answers the state is unknown, not failed.
// A failed placeholder read as a stale "CRM Studio is not active yet"
// after activation, with the button stuck on Working.

export function CrmWhatsappPanel(props: CrmWhatsappPanelProps): JSX.Element {
  const titleId = createUniqueId();
  const pollIntervalMs = props.pollIntervalMs ?? 2500;
  const pollLimit = props.pollLimit ?? 120;

  const [store, setStore] = createStore<{
    status: CrmWhatsappLinkStatus | null;
    busy: boolean;
    confirmingUnlink: boolean;
    pollExpired: boolean;
  }>({
    status: props.initialStatus ?? null,
    // Busy starts false: run() owns it. Starting true made run() refuse
    // the first read, so Working hung on the placeholder forever.
    busy: false,
    confirmingUnlink: false,
    pollExpired: false,
  });

  let disposed = false;
  let sequence = 0;
  let pollTimer: ReturnType<typeof setTimeout> | null = null;
  let pollCount = 0;

  const status = (): CrmWhatsappLinkStatus | null => store.status;

  function stopPolling(): void {
    if (pollTimer !== null) clearTimeout(pollTimer);
    pollTimer = null;
  }

  function schedulePoll(): void {
    if (disposed || pollTimer !== null || store.status?.state !== "waiting-scan" || store.pollExpired) return;
    pollTimer = setTimeout(() => {
      pollTimer = null;
      void poll();
    }, pollIntervalMs);
  }

  function apply(next: CrmWhatsappLinkStatus): void {
    if (disposed) return;
    const changed = next.state !== store.status?.state;
    setStore((draft) => {
      draft.status = next;
      if (changed) draft.confirmingUnlink = false;
      if (next.state !== "waiting-scan") draft.pollExpired = false;
    });
    if (next.state === "waiting-scan") schedulePoll();
    else stopPolling();
  }

  async function poll(): Promise<void> {
    const mine = ++sequence;
    pollCount += 1;
    try {
      const next = await props.port.getStatus();
      if (disposed || mine !== sequence) return;
      if (next.state === "waiting-scan" && pollCount >= pollLimit) {
        setStore((draft) => {
          draft.status = next;
          draft.pollExpired = true;
        });
        stopPolling();
        return;
      }
      apply(next);
    } catch {
      if (!disposed && mine === sequence) apply(FAILED_UNKNOWN);
    }
  }

  async function run(
    action: () => Promise<CrmWhatsappLinkStatus>,
    timeoutMs: number = props.actionTimeoutMs ?? 45_000,
  ): Promise<void> {
    if (store.busy) return;
    const mine = ++sequence;
    stopPolling();
    setStore((draft) => {
      draft.busy = true;
    });
    try {
      const next = await Promise.race([
        action(),
        new Promise<never>((_resolve, reject) => {
          setTimeout(() => reject(new Error("whatsapp action timed out")), timeoutMs);
        }),
      ]);
      if (disposed || mine !== sequence) return;
      apply(next);
    } catch {
      if (disposed || mine !== sequence) return;
      // The watchdog fired or the call failed. A late answer is dropped
      // by the sequence check, and the recovery button reads again.
      sequence += 1;
      apply(FAILED_UNKNOWN);
    } finally {
      if (!disposed && mine === sequence) {
        setStore((draft) => {
          draft.busy = false;
        });
        schedulePoll();
      } else if (!disposed) {
        setStore((draft) => {
          draft.busy = false;
        });
      }
    }
  }

  onSettled(() => {
    // Subscribe before the first read, so a change in between is not lost.
    const unsubscribe = props.port.subscribe((event) => {
      if (event.state === "waiting-scan") {
        // The event never carries the QR. Read the status to get the code.
        void poll();
        return;
      }
      sequence += 1;
      setStore((draft) => {
        draft.busy = false;
      });
      apply(event);
    });
    if (props.initialStatus === undefined) {
      void run(() => props.port.getStatus(), props.actionTimeoutMs ?? 15_000);
    } else {
      schedulePoll();
    }
    return () => {
      disposed = true;
      stopPolling();
      unsubscribe();
    };
  });

  const reasonText = () => {
    const reason = status()?.reason;
    return props.text.reasonText[reason ?? "unknown"];
  };

  const description = (): string => {
    const current = status();
    if (!current) return props.text.checkingDescription;
    if (current.state === "waiting-scan" && current.qr === null && !store.pollExpired) {
      return props.text.waitingPreparing;
    }
    return props.text.statusDescription[current.state];
  };

  const primaryLabel = (): string => {
    switch (status()?.state) {
      case "unlinked":
        return props.text.actionLabel.link;
      case "waiting-scan":
        return props.text.actionLabel.refreshQr;
      case "connected":
        return store.confirmingUnlink ? props.text.actionLabel.confirmUnlink : props.text.actionLabel.unlink;
      case "disconnected":
        return props.text.actionLabel.reconnect;
      case "failed":
        return reasonText().recoveryLabel;
      default:
        return props.text.actionLabel.busy;
    }
  };

  function pressPrimary(): void {
    switch (status()?.state) {
      case "unlinked":
      case "disconnected":
        void run(() => props.port.startLink());
        return;
      case "waiting-scan":
        pollCount = 0;
        setStore((draft) => {
          draft.pollExpired = false;
        });
        void run(() => props.port.getQr());
        return;
      case "connected":
        if (!store.confirmingUnlink) {
          setStore((draft) => {
            draft.confirmingUnlink = true;
          });
          return;
        }
        void run(() => props.port.disconnect());
        return;
      case "failed": {
        const reason = status()?.reason ?? "unknown";
        void run(() => (recoveryReadsStatus(reason) ? props.port.getStatus() : props.port.startLink()));
        return;
      }
    }
  }

  const showSteps = (): boolean => status()?.state === "unlinked" || status()?.state === "waiting-scan";
  const qrValue = (): string | null => (store.pollExpired ? null : (status()?.qr ?? null));

  return (
    <section class="crm-whatsapp" aria-labelledby={titleId}>
      <h2 id={titleId} class="crm-whatsapp-title">
        {props.text.title}
      </h2>
      <p class="crm-whatsapp-description">{props.text.description}</p>

      <p class="crm-whatsapp-status-heading">{props.text.statusHeading}</p>
      <div class="crm-whatsapp-status" data-status={status()?.state ?? "checking"} role="status" aria-live="polite">
        <span class="crm-whatsapp-status-dot" aria-hidden="true" />
        <span class="crm-whatsapp-status-label">
          {(() => {
            const current = status();
            return current ? props.text.statusLabel[current.state] : props.text.checkingLabel;
          })()}
        </span>
        <span class="crm-whatsapp-status-description">{description()}</span>
      </div>

      <Show when={status()?.state === "failed"}>
        <p class="crm-whatsapp-reason" role="alert">
          {reasonText().message}
        </p>
      </Show>

      <Show when={showSteps()}>
        <div class="crm-whatsapp-steps">
          <p class="crm-whatsapp-steps-heading">{props.text.stepsHeading}</p>
          <ol class="crm-whatsapp-steps-list">
            <li>{props.text.stepOpen}</li>
            <li>{props.text.stepLinked}</li>
            <li>{props.text.stepScan}</li>
          </ol>
        </div>
      </Show>

      <Show when={status()?.state === "waiting-scan"}>
        <div class="crm-whatsapp-qr">
          <Show
            when={qrValue()}
            fallback={
              <p class="crm-whatsapp-qr-note">{store.pollExpired ? props.text.qrExpired : props.text.qrPreparing}</p>
            }
          >
            {(qr) => <QrCode value={qr()} label={props.text.qrLabel} size={232} />}
          </Show>
        </div>
      </Show>

      <Show when={store.confirmingUnlink}>
        <p class="crm-whatsapp-reason" role="alert">
          {props.text.confirmUnlinkText}
        </p>
      </Show>

      <div class="crm-whatsapp-actions">
        <Button
          type="button"
          size="lg"
          class="crm-whatsapp-primary"
          variant={status()?.state === "connected" && store.confirmingUnlink ? "destructive" : "default"}
          loading={store.busy}
          loadingLabel={props.text.actionLabel.busy}
          onClick={pressPrimary}
        >
          {primaryLabel()}
        </Button>
        <Show when={store.confirmingUnlink}>
          <Button
            type="button"
            size="lg"
            variant="outline"
            class="crm-whatsapp-secondary"
            disabled={store.busy}
            onClick={() => {
              setStore((draft) => {
                draft.confirmingUnlink = false;
              });
            }}
          >
            {props.text.actionLabel.cancel}
          </Button>
        </Show>
        <Show when={status()?.state === "waiting-scan"}>
          <Button
            type="button"
            size="lg"
            variant="outline"
            class="crm-whatsapp-secondary"
            disabled={store.busy}
            onClick={() => {
              void run(() => props.port.disconnect());
            }}
          >
            {props.text.actionLabel.cancelLinking}
          </Button>
        </Show>
      </div>
    </section>
  );
}
