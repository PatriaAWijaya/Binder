import { Button } from "@openbot/ui";
import type { JSX } from "@solidjs/web";
import { createStore, createUniqueId, For, onSettled, Show } from "solid-js";
import type { CrmMigrationStatus, CrmMigrationText, MigrationPort } from "./migration-port";

/*
 * CRM migration panel.
 * It shows the state of the CRM data migration.
 * The user can import a dump or restore the previous data.
 * Each action needs a confirm step.
 * All text comes from props.
 */

export type { CrmMigrationText };

export interface CrmMigrationPanelProps {
  port: MigrationPort;
  text: CrmMigrationText;
  initialStatus?: CrmMigrationStatus;
}

interface PanelState {
  status: CrmMigrationStatus | null;
  busy: boolean;
  confirm: "import" | "restore" | null;
  failedCall: boolean;
}

export function CrmMigrationPanel(props: CrmMigrationPanelProps): JSX.Element {
  const titleId = createUniqueId();
  const [state, setState] = createStore<PanelState>({
    status: props.initialStatus ?? null,
    busy: false,
    confirm: null,
    failedCall: false,
  });
  let disposed = false;

  async function run(work: () => Promise<CrmMigrationStatus>): Promise<void> {
    if (state.busy) return;
    setState((s) => {
      s.busy = true;
    });
    try {
      const result = await work();
      if (disposed) return;
      setState((s) => {
        s.status = result;
        s.failedCall = false;
      });
    } catch {
      if (disposed) return;
      setState((s) => {
        s.failedCall = true;
      });
    } finally {
      if (!disposed) {
        setState((s) => {
          s.busy = false;
        });
      }
    }
  }

  onSettled(() => {
    if (props.initialStatus === undefined) {
      void run(() => props.port.getStatus());
    }
    return () => {
      disposed = true;
    };
  });

  function ask(kind: "import" | "restore"): void {
    setState((s) => {
      s.confirm = kind;
    });
  }

  function cancel(): void {
    setState((s) => {
      s.confirm = null;
    });
  }

  function doConfirm(): void {
    const kind = state.confirm;
    if (kind === null) return;
    setState((s) => {
      s.confirm = null;
    });
    void run(() => (kind === "import" ? props.port.importDump() : props.port.restorePrevious()));
  }

  const countRows = (c: NonNullable<CrmMigrationStatus["counts"]>) => {
    const rows: Array<[string, number]> = [
      [props.text.countLabel.leads, c.leads],
      [props.text.countLabel.segments, c.segments],
      [props.text.countLabel.leadSegments, c.leadSegments],
      [props.text.countLabel.sent, c.sent],
      [props.text.countLabel.pilotCoordinates, c.pilotCoordinates],
      [props.text.countLabel.held, c.held],
      [props.text.countLabel.tables, c.tables],
    ];
    return rows;
  };

  return (
    <section class="crm-migration" aria-labelledby={titleId}>
      <h2 id={titleId} class="crm-migration-title">
        {props.text.title}
      </h2>
      <p class="crm-migration-description">{props.text.description}</p>
      <p class="crm-migration-status-heading">{props.text.statusHeading}</p>
      <Show
        when={state.status}
        fallback={
          <div class="crm-migration-status" data-status="loading" role="status" aria-live="polite">
            {props.text.loading}
          </div>
        }
      >
        {(s) => (
          <>
            <div class="crm-migration-status" data-status={s().state} role="status" aria-live="polite">
              <span class="crm-migration-dot" aria-hidden="true" />
              <span class="crm-migration-status-label">{props.text.statusLabel[s().state]}</span>
              <span class="crm-migration-status-description">{props.text.statusDescription[s().state]}</span>
            </div>
            <p class="crm-migration-backup">{s().hasBackup ? props.text.backupReady : props.text.noBackup}</p>
            <Show when={s().state === "done" && s().counts}>
              {(counts) => (
                <div class="crm-migration-counts">
                  <p class="crm-migration-counts-heading">{props.text.countsHeading}</p>
                  <dl>
                    <For each={countRows(counts())}>
                      {(row) => (
                        <div class="crm-migration-count-row">
                          <dt>{row[0]}</dt>
                          <dd>{row[1]}</dd>
                        </div>
                      )}
                    </For>
                  </dl>
                </div>
              )}
            </Show>
            <Show when={s().state === "failed" && s().reason}>
              {(reason) => (
                <p class="crm-migration-reason" role="alert">
                  <span>{props.text.reasonText[reason()]}</span> <span>{props.text.recoveryText[reason()]}</span>
                </p>
              )}
            </Show>
          </>
        )}
      </Show>
      <Show when={state.failedCall}>
        <p class="crm-migration-reason" role="alert">
          <span>{props.text.reasonText.unknown}</span> <span>{props.text.recoveryText.unknown}</span>
        </p>
      </Show>
      <Show when={state.confirm}>
        {(kind) => (
          <fieldset
            class="crm-migration-confirm"
            aria-label={kind() === "import" ? props.text.confirmImportTitle : props.text.confirmRestoreTitle}
          >
            <p class="crm-migration-confirm-title">
              {kind() === "import" ? props.text.confirmImportTitle : props.text.confirmRestoreTitle}
            </p>
            <p class="crm-migration-confirm-body">
              {kind() === "import" ? props.text.confirmImportBody : props.text.confirmRestoreBody}
            </p>
            <div class="crm-migration-actions">
              <Button
                size="lg"
                class="crm-migration-primary"
                loading={state.busy}
                loadingLabel={props.text.actionLabel.busy}
                onClick={doConfirm}
              >
                {kind() === "import" ? props.text.actionLabel.confirmImport : props.text.actionLabel.confirmRestore}
              </Button>
              <Button variant="outline" class="crm-migration-secondary" disabled={state.busy} onClick={cancel}>
                {props.text.actionLabel.cancel}
              </Button>
            </div>
          </fieldset>
        )}
      </Show>
      <Show when={state.status !== null && state.confirm === null}>
        <div class="crm-migration-actions">
          <Button
            size="lg"
            class="crm-migration-primary"
            disabled={state.busy || state.status?.state === "running"}
            onClick={() => ask("import")}
          >
            {props.text.actionLabel.import}
          </Button>
          <Button
            variant="outline"
            class="crm-migration-secondary"
            disabled={state.busy || state.status?.state === "running" || !state.status?.hasBackup}
            onClick={() => ask("restore")}
          >
            {props.text.actionLabel.restore}
          </Button>
        </div>
      </Show>
    </section>
  );
}
