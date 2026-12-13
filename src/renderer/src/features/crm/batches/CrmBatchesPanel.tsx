// The campaign batch panel. Batches run in order with the recorded batch
// size. The first batch needs explicit approval here. Later batches follow
// the recorded rule. The kill switch holds the next batches. Quiet hours
// hold a batch until the next window. Drafts stop at drafts and sent
// stays 0 in test mode. One primary action plans the batches.

import { Button, Field, Input, Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@openbot/ui";
import type { JSX } from "@solidjs/web";
import { createStore, createUniqueId, For, onSettled, Show } from "solid-js";
import type { BatchesPort, CrmBatchesStatus, CrmBatchesText } from "./batches-port";

export function CrmBatchesPanel(props: {
  port: BatchesPort;
  text: CrmBatchesText;
  initialStatus?: CrmBatchesStatus;
}): JSX.Element {
  const [state, setState] = createStore<{
    status: CrmBatchesStatus | null;
    campaignId: string;
    batchSize: number;
    busy: boolean;
    failed: boolean;
    notice: string | null;
    noticeFailed: boolean;
  }>({
    status: props.initialStatus ?? null,
    campaignId: props.initialStatus?.campaigns[0]?.id ?? "",
    batchSize: props.initialStatus?.campaigns[0]?.batchSize ?? 20,
    busy: false,
    failed: false,
    notice: null,
    noticeFailed: false,
  });

  const selected = () => state.status?.campaigns.find((campaign) => campaign.id === state.campaignId) ?? null;

  const load = async (): Promise<void> => {
    try {
      const next = await props.port.getBatches();
      setState((draft) => {
        draft.status = next;
        draft.failed = false;
        if (!next.campaigns.some((campaign) => campaign.id === draft.campaignId)) {
          draft.campaignId = next.campaigns[0]?.id ?? "";
          draft.batchSize = next.campaigns[0]?.batchSize ?? 20;
        }
      });
    } catch {
      setState((draft) => {
        draft.failed = true;
      });
    }
  };

  const run = async (action: () => Promise<string | null>): Promise<void> => {
    setState((draft) => {
      draft.busy = true;
      draft.notice = null;
      draft.noticeFailed = false;
    });
    try {
      const notice = await action();
      setState((draft) => {
        draft.notice = notice ?? props.text.actionFailed;
        draft.noticeFailed = notice === null;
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

  const plan = (): Promise<void> =>
    run(async () => {
      const result = await props.port.planBatches(state.campaignId, state.batchSize);
      return result.done
        ? props.text.planDone(
            result.batches,
            result.eligible,
            result.refusedHeld,
            result.refusedBlocked,
            result.refusedOptout,
          )
        : null;
    });

  const approve = (): Promise<void> =>
    run(async () => {
      const result = await props.port.approveBatches(state.campaignId);
      return result.done ? props.text.approveDone : null;
    });

  const toggleKill = (): Promise<void> =>
    run(async () => {
      const on = !(selected()?.killSwitch ?? false);
      const result = await props.port.setKillSwitch(state.campaignId, on);
      return result.done ? (on ? props.text.killDone : props.text.killOffDone) : null;
    });

  onSettled(() => {
    if (!props.initialStatus) void load();
  });

  const titleId = createUniqueId();

  return (
    <section class="crm-batches" aria-labelledby={titleId}>
      <div class="crm-batches-header">
        <h2 id={titleId} class="crm-batches-title">
          {props.text.title}
        </h2>
        <Button variant="outline" size="lg" disabled={state.busy} onClick={() => void load()}>
          {props.text.refreshButton}
        </Button>
      </div>
      <p class="crm-batches-description">{props.text.intro}</p>
      <p class="crm-batches-description">{props.text.approvalNote}</p>
      <p class="crm-batches-description">{props.text.quietNote}</p>
      <p class="crm-batches-description">{props.text.killNote}</p>
      <p class="crm-batches-description">{props.text.sentNote}</p>
      <p class="crm-batches-description">
        <a href="#crm-jadwal-posting">{props.text.postingLink}</a>
      </p>

      <Show when={state.failed}>
        <p class="crm-batches-status" role="status" aria-live="polite">
          {props.text.failed}
        </p>
      </Show>

      <Show when={state.status} fallback={<p class="crm-batches-status">{props.text.loading}</p>}>
        {(current) => (
          <>
            <Show when={current().state !== "active"}>
              <p class="crm-batches-status" role="status" aria-live="polite">
                {current().state === "failed" ? props.text.failed : props.text.inactive}
              </p>
            </Show>
            <Show when={current().state === "active"}>
              <div class="crm-batches-form">
                <Field label={props.text.campaignLabel}>
                  <Select<string>
                    options={current().campaigns.map((campaign) => campaign.id)}
                    value={state.campaignId}
                    onChange={(value) => {
                      if (!value) return;
                      const campaign = current().campaigns.find((entry) => entry.id === value);
                      setState((draft) => {
                        draft.campaignId = value;
                        draft.batchSize = campaign?.batchSize ?? 20;
                      });
                    }}
                    itemComponent={(item) => (
                      <SelectItem item={item.item}>
                        {current().campaigns.find((entry) => entry.id === item.item.rawValue)?.name ?? ""}
                      </SelectItem>
                    )}
                  >
                    <SelectTrigger aria-label={props.text.campaignLabel}>
                      <SelectValue<string>>
                        {(value) =>
                          current().campaigns.find((entry) => entry.id === value.selectedOption())?.name ?? ""
                        }
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent />
                  </Select>
                </Field>
                <Field label={props.text.batchSizeLabel}>
                  <Input
                    aria-label={props.text.batchSizeLabel}
                    type="number"
                    min="1"
                    max="100"
                    value={String(state.batchSize)}
                    onInput={(event) => {
                      const value = Number(event.currentTarget.value);
                      setState((draft) => {
                        draft.batchSize = Number.isInteger(value) ? Math.min(100, Math.max(1, value)) : 20;
                      });
                    }}
                  />
                </Field>
                <Button size="lg" disabled={state.busy || state.campaignId === ""} onClick={() => void plan()}>
                  {props.text.planButton}
                </Button>
                <Button
                  variant="outline"
                  size="lg"
                  disabled={state.busy || state.campaignId === ""}
                  onClick={() => void approve()}
                >
                  {props.text.approveButton}
                </Button>
                <Button
                  variant="outline"
                  size="lg"
                  disabled={state.busy || state.campaignId === ""}
                  onClick={() => void toggleKill()}
                >
                  {selected()?.killSwitch ? props.text.killOffButton : props.text.killOnButton}
                </Button>
              </div>
              <Show when={state.notice}>
                {(notice) => (
                  <p
                    class="crm-batches-status"
                    role={state.noticeFailed ? "alert" : "status"}
                    aria-live={state.noticeFailed ? "assertive" : "polite"}
                  >
                    {notice()}
                  </p>
                )}
              </Show>
              <Show when={current().batches.length > 0} fallback={<p class="crm-batches-status">{props.text.empty}</p>}>
                <ul class="crm-batches-list">
                  <For each={current().batches} keyed={(batch) => `${batch.campaignId}:${batch.batchNo}`}>
                    {(batch) => (
                      <li class="crm-batches-row">
                        <span class="crm-batches-name">
                          {batch().campaignName} {props.text.batchLabel(batch().batchNo, batch().batchSize)}
                        </span>
                        <span class="crm-batches-state">{props.text.stateLabel[batch().state]}</span>
                        <Show when={batch().reason}>
                          {(reason) => <span class="crm-batches-reason">{props.text.reasonLabel[reason()]}</span>}
                        </Show>
                        <span class="crm-batches-counts">
                          {props.text.countsLine(
                            batch().drafted,
                            batch().refusedHeld,
                            batch().refusedBlocked,
                            batch().refusedOptout,
                            batch().sent,
                          )}
                        </span>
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
