// The licence panel on the local CRM Studio page, beside the activation
// panel. Text and the port come from props. The stylesheet loads from the
// app stylesheet cascade.
//
// The owner account needs no code, so the panel states that and shows no
// field. Every other state shows the honest licence state, the three yearly
// prices, and one field with one primary action. A code is shape checked
// here, then checked in full and sealed in the main process. A wrong code
// keeps the old licence and shows the plain reason. After a valid code is
// saved, the primary action tries activation again from this same screen.

import { Button, Field, Input } from "@openbot/ui";
import type { JSX } from "@solidjs/web";
import { createStore, createUniqueId, onSettled, Show } from "solid-js";
import {
  type CrmLicenceSaveRefusal,
  type CrmLicenceStatus,
  type CrmLicenceText,
  isLicenceCodeShape,
  type LicencePort,
} from "./licence-port";

export type { CrmLicenceText } from "./licence-port";

export interface CrmLicencePanelProps {
  port: LicencePort;
  text: CrmLicenceText;
  initialStatus?: CrmLicenceStatus;
  /** Formats an ISO end date for the reader. The section passes the app format. */
  formatDate?: (iso: string) => string;
}

type Notice =
  | { kind: "refusal"; refusal: CrmLicenceSaveRefusal }
  | { kind: "saved" }
  | { kind: "activation"; ok: boolean }
  | null;

export function CrmLicencePanel(props: CrmLicencePanelProps): JSX.Element {
  const titleId = createUniqueId();
  const [store, setStore] = createStore<{
    status: CrmLicenceStatus | null;
    busy: boolean;
    code: string;
    notice: Notice;
    justSaved: boolean;
    activationTried: boolean;
  }>({
    status: props.initialStatus ?? null,
    busy: props.initialStatus === undefined,
    code: "",
    notice: null,
    justSaved: false,
    activationTried: false,
  });

  let disposed = false;

  const status = (): CrmLicenceStatus | null => store.status;
  const formatDate = (iso: string): string =>
    props.formatDate ? props.formatDate(iso) : new Date(iso).toLocaleDateString();

  const detail = (): string | null => {
    const current = status();
    if (!current?.tier || current.accounts === null) return null;
    const tier = props.text.tierLabel[current.tier];
    if (current.state === "expired" && current.expiresAt) {
      return props.text.expiredDetail(tier, current.accounts, formatDate(current.expiresAt));
    }
    if (current.state === "active") {
      return current.expiresAt
        ? props.text.activeDetail(tier, current.accounts, formatDate(current.expiresAt))
        : props.text.activeDetailNoExpiry(tier, current.accounts);
    }
    return null;
  };

  async function run(work: () => Promise<void>): Promise<void> {
    if (store.busy) return;
    setStore((draft) => {
      draft.busy = true;
    });
    try {
      await work();
    } catch {
      if (!disposed) {
        setStore((draft) => {
          draft.notice = { kind: "refusal", refusal: "storage" };
        });
      }
    } finally {
      if (!disposed) {
        setStore((draft) => {
          draft.busy = false;
        });
      }
    }
  }

  function pressSave(): void {
    const code = store.code.trim();
    if (!isLicenceCodeShape(code)) {
      setStore((draft) => {
        draft.notice = { kind: "refusal", refusal: "format" };
      });
      return;
    }
    void run(async () => {
      const result = await props.port.saveCode(code);
      if (disposed) return;
      setStore((draft) => {
        draft.status = result.status;
        if (result.saved) {
          draft.code = "";
          draft.justSaved = true;
          draft.activationTried = false;
          draft.notice = { kind: "saved" };
        } else {
          draft.notice = result.refusal ? { kind: "refusal", refusal: result.refusal } : null;
        }
      });
    });
  }

  function pressActivate(): void {
    void run(async () => {
      const activation = await props.port.activate();
      if (disposed) return;
      setStore((draft) => {
        draft.activationTried = true;
        draft.notice = { kind: "activation", ok: activation.state === "active" };
      });
    });
  }

  onSettled(() => {
    if (props.initialStatus === undefined) {
      void run(async () => {
        const next = await props.port.getStatus();
        if (!disposed) {
          setStore((draft) => {
            draft.status = next;
          });
        }
      });
    }
    return () => {
      disposed = true;
    };
  });

  const showField = (): boolean => {
    const current = status();
    return current !== null && current.state !== "owner" && !store.justSaved;
  };
  const primaryLabel = (): string => {
    if (store.justSaved) {
      return store.activationTried ? props.text.actionLabel.retryActivate : props.text.actionLabel.activate;
    }
    return status()?.state === "active" ? props.text.actionLabel.saveNew : props.text.actionLabel.save;
  };
  const noticeText = (): string | null => {
    const notice = store.notice;
    if (!notice) return null;
    if (notice.kind === "refusal") return props.text.refusalText[notice.refusal];
    if (notice.kind === "saved") return props.text.savedText;
    return notice.ok ? props.text.activationActiveText : props.text.activationFailedText;
  };
  const noticeIsAlert = (): boolean => {
    const notice = store.notice;
    return notice?.kind === "refusal" || (notice?.kind === "activation" && !notice.ok);
  };

  return (
    <section class="crm-licence" aria-labelledby={titleId}>
      <h2 id={titleId} class="crm-licence-title">
        {props.text.title}
      </h2>
      <p class="crm-licence-description">{props.text.description}</p>

      <p class="crm-licence-status-heading">{props.text.statusHeading}</p>
      <Show
        when={status()}
        fallback={
          <div class="crm-licence-status" data-status="loading" role="status" aria-live="polite">
            <span class="crm-licence-status-description">{props.text.loading}</span>
          </div>
        }
      >
        {(current) => (
          <div class="crm-licence-status" data-status={current().state} role="status" aria-live="polite">
            <span class="crm-licence-status-dot" aria-hidden="true" />
            <span class="crm-licence-status-label">{props.text.statusLabel[current().state]}</span>
            <span class="crm-licence-status-description">
              {detail() ?? props.text.statusDescription[current().state]}
            </span>
          </div>
        )}
      </Show>

      <Show when={status()?.state === "invalid" && status()?.reason && !store.notice}>
        <p class="crm-licence-reason" role="alert">
          {props.text.reasonText[status()?.reason ?? "format"]}
        </p>
      </Show>
      <Show when={noticeText()}>
        {(text) => (
          <p
            class={noticeIsAlert() ? "crm-licence-reason" : "crm-licence-notice"}
            role={noticeIsAlert() ? "alert" : "status"}
          >
            {text()}
          </p>
        )}
      </Show>

      <Show when={showField()}>
        <div class="crm-licence-prices">
          <p class="crm-licence-prices-heading">{props.text.pricesHeading}</p>
          <ul class="crm-licence-prices-list">
            <li>{props.text.priceLine.basic}</li>
            <li>{props.text.priceLine.business}</li>
            <li>{props.text.priceLine.premium}</li>
          </ul>
        </div>
        <Field label={props.text.codeLabel} description={props.text.codeHelp}>
          <Input
            size="lg"
            class="crm-licence-input"
            type="text"
            autocomplete="off"
            autocapitalize="characters"
            spellcheck={false}
            placeholder={props.text.codePlaceholder}
            value={store.code}
            onValueChange={(code) =>
              setStore((draft) => {
                draft.code = code;
              })
            }
          />
        </Field>
      </Show>

      <Show when={status() !== null && status()?.state !== "owner"}>
        <div class="crm-licence-actions">
          <Button
            type="button"
            size="lg"
            class="crm-licence-primary"
            loading={store.busy}
            loadingLabel={props.text.actionLabel.busy}
            onClick={() => (store.justSaved ? pressActivate() : pressSave())}
          >
            {primaryLabel()}
          </Button>
          <Show when={store.justSaved}>
            <Button
              type="button"
              size="lg"
              variant="outline"
              class="crm-licence-secondary"
              disabled={store.busy}
              onClick={() =>
                setStore((draft) => {
                  draft.justSaved = false;
                  draft.notice = null;
                })
              }
            >
              {props.text.actionLabel.enterAnother}
            </Button>
          </Show>
        </div>
      </Show>
    </section>
  );
}
