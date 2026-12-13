// The scheduled posting panel. One schedule publishes once to Threads,
// Telegram, or a WhatsApp group. A draft never publishes. Save draft and
// approve and schedule are separate buttons, and posting approval never
// replaces batch rule approval or draft message approval. The window is
// 09.00 to 20.00 WIB, an extra window inside the batch active hours
// 08.00 to 21.00 WIB. The shared send gate shows cap used today per
// channel and the global kill switch. Channels without credentials read
// not connected. Facebook, Instagram, LinkedIn, and TikTok read not
// available in this phase.

import { Button, Field, Input, Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@openbot/ui";
import type { JSX } from "@solidjs/web";
import { createStore, createUniqueId, For, onSettled, Show } from "solid-js";
import type {
  CrmPostingChannel,
  CrmPostingResult,
  CrmPostingStatus,
  CrmPostingText,
  PostingPort,
} from "./posting-port";

const CHANNELS: readonly CrmPostingChannel[] = ["threads", "telegram", "whatsapp"];

/** datetime-local text read as WIB wall clock, returned as ISO. */
export function wibLocalToIso(value: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!match) return null;
  const [, year, month, day, hour, minute] = match;
  const epoch = Date.UTC(Number(year), Number(month) - 1, Number(day), Number(hour) - 7, Number(minute));
  const back = new Date(epoch + 7 * 3600_000);
  if (
    back.getUTCFullYear() !== Number(year) ||
    back.getUTCMonth() + 1 !== Number(month) ||
    back.getUTCDate() !== Number(day) ||
    back.getUTCHours() !== Number(hour) ||
    back.getUTCMinutes() !== Number(minute)
  ) {
    return null;
  }
  return new Date(epoch).toISOString();
}

/** ISO instant shown as WIB wall clock text for the time field. */
export function isoToWibLocal(iso: string): string {
  const epoch = Date.parse(iso);
  if (Number.isNaN(epoch)) return "";
  return new Date(epoch + 7 * 3600_000).toISOString().slice(0, 16);
}

function formatWib(iso: string): string {
  const local = isoToWibLocal(iso);
  return local ? `${local.slice(0, 10)} ${local.slice(11)} WIB` : iso;
}

export function CrmPostingPanel(props: {
  port: PostingPort;
  text: CrmPostingText;
  initialStatus?: CrmPostingStatus;
}): JSX.Element {
  const [state, setState] = createStore<{
    status: CrmPostingStatus | null;
    channel: CrmPostingChannel;
    target: string;
    body: string;
    mediaName: string;
    timeLocal: string;
    editingId: string | null;
    cap: number;
    busy: boolean;
    failed: boolean;
    notice: string | null;
    noticeFailed: boolean;
  }>({
    status: props.initialStatus ?? null,
    channel: "telegram",
    target: "",
    body: "",
    mediaName: "",
    timeLocal: "",
    editingId: null,
    cap: props.initialStatus?.gate.capHarian ?? 100,
    busy: false,
    failed: false,
    notice: null,
    noticeFailed: false,
  });

  const load = async (): Promise<void> => {
    try {
      const next = await props.port.getPosting();
      setState((draft) => {
        draft.status = next;
        draft.failed = false;
        draft.cap = next.gate.capHarian;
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

  const resultNotice = (result: CrmPostingResult, doneText: string): string | null =>
    result.done ? doneText : result.reason ? props.text.reasonLabel[result.reason] : null;

  const create = (approve: boolean): Promise<void> =>
    run(async () => {
      const publishAt = wibLocalToIso(state.timeLocal);
      if (!publishAt) return props.text.reasonLabel.invalid;
      const result = await props.port.createPosting({
        channel: state.channel,
        target: state.target.trim(),
        body: state.body,
        mediaName: state.channel === "threads" || state.mediaName.trim() === "" ? null : state.mediaName.trim(),
        publishAt,
        approve,
      });
      if (result.done) {
        setState((draft) => {
          draft.target = "";
          draft.body = "";
          draft.mediaName = "";
          draft.timeLocal = "";
        });
      }
      return resultNotice(result, approve ? props.text.savedApproved : props.text.savedDraft);
    });

  const saveEdit = (): Promise<void> =>
    run(async () => {
      const id = state.editingId;
      const publishAt = wibLocalToIso(state.timeLocal);
      if (!id || !publishAt) return props.text.reasonLabel.invalid;
      const result = await props.port.updatePosting({
        id,
        target: state.target.trim(),
        body: state.body,
        mediaName: state.mediaName.trim() === "" ? null : state.mediaName.trim(),
        publishAt,
      });
      if (result.done) {
        setState((draft) => {
          draft.editingId = null;
          draft.target = "";
          draft.body = "";
          draft.mediaName = "";
          draft.timeLocal = "";
        });
      }
      return resultNotice(result, props.text.savedEdit);
    });

  const rowAction = (action: () => Promise<CrmPostingResult>): Promise<void> =>
    run(async () => resultNotice(await action(), props.text.done));

  onSettled(() => {
    if (!props.initialStatus) void load();
  });

  const titleId = createUniqueId();

  return (
    <section id="crm-jadwal-posting" class="crm-posting" aria-labelledby={titleId}>
      <div class="crm-posting-header">
        <h2 id={titleId} class="crm-posting-title">
          {props.text.title}
        </h2>
        <Button variant="outline" size="lg" disabled={state.busy} onClick={() => void load()}>
          {props.text.refreshButton}
        </Button>
      </div>
      <p class="crm-posting-description">{props.text.intro}</p>
      <p class="crm-posting-description">{props.text.windowNote}</p>
      <p class="crm-posting-description">{props.text.approvalNote}</p>
      <p class="crm-posting-description">{props.text.mediaNote}</p>

      <Show when={state.failed}>
        <p class="crm-posting-status" role="status" aria-live="polite">
          {props.text.failed}
        </p>
      </Show>

      <Show when={state.status} fallback={<p class="crm-posting-status">{props.text.loading}</p>}>
        {(current) => (
          <>
            <Show when={current().state !== "active"}>
              <p class="crm-posting-status" role="status" aria-live="polite">
                {current().state === "failed" ? props.text.failed : props.text.inactive}
              </p>
            </Show>
            <Show when={current().state === "active"}>
              <ul class="crm-posting-list">
                <For each={current().channels} keyed={(channel) => channel.channel}>
                  {(channel) => (
                    <li class="crm-posting-row">
                      <span class="crm-posting-name">{props.text.channelName[channel().channel]}</span>
                      <span class="crm-posting-state">
                        {!channel().available
                          ? props.text.notAvailableLabel
                          : channel().connected
                            ? props.text.connectedLabel
                            : props.text.notConnectedLabel}
                      </span>
                      <Show when={channel().available}>
                        <span class="crm-posting-counts">
                          {props.text.capUsedLine(channel().capUsedToday, current().gate.capHarian)}
                        </span>
                      </Show>
                    </li>
                  )}
                </For>
              </ul>

              <div class="crm-posting-gate">
                <span class="crm-posting-name">{props.text.gateTitle}</span>
                <span class="crm-posting-state">
                  {current().gate.killSwitch ? props.text.gateKillOn : props.text.gateKillOff}
                </span>
                <Button
                  variant="outline"
                  size="lg"
                  disabled={state.busy}
                  onClick={() =>
                    void run(async () => {
                      await props.port.setSendGate({
                        killSwitch: !current().gate.killSwitch,
                        capHarian: current().gate.capHarian,
                      });
                      return props.text.done;
                    })
                  }
                >
                  {current().gate.killSwitch ? props.text.gateKillOffButton : props.text.gateKillOnButton}
                </Button>
                <Field label={props.text.capLabel}>
                  <Input
                    aria-label={props.text.capLabel}
                    type="number"
                    min="0"
                    max="100000"
                    value={String(state.cap)}
                    onInput={(event) => {
                      const value = Number(event.currentTarget.value);
                      setState((draft) => {
                        draft.cap = Number.isInteger(value) ? Math.min(100000, Math.max(0, value)) : 100;
                      });
                    }}
                  />
                </Field>
                <Button
                  variant="outline"
                  size="lg"
                  disabled={state.busy}
                  onClick={() =>
                    void run(async () => {
                      await props.port.setSendGate({ killSwitch: current().gate.killSwitch, capHarian: state.cap });
                      return props.text.done;
                    })
                  }
                >
                  {props.text.capSaveButton}
                </Button>
              </div>

              <div class="crm-posting-form">
                <Field label={props.text.channelLabel}>
                  <Select<CrmPostingChannel>
                    options={[...CHANNELS]}
                    value={state.channel}
                    onChange={(value) => {
                      if (!value) return;
                      setState((draft) => {
                        draft.channel = value;
                      });
                    }}
                    itemComponent={(item) => (
                      <SelectItem item={item.item}>{props.text.channelName[item.item.rawValue]}</SelectItem>
                    )}
                  >
                    <SelectTrigger aria-label={props.text.channelLabel}>
                      <SelectValue<CrmPostingChannel>>
                        {(value) => props.text.channelName[value.selectedOption()]}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent />
                  </Select>
                </Field>
                <Field label={props.text.targetLabel}>
                  <Input
                    aria-label={props.text.targetLabel}
                    value={state.target}
                    onInput={(event) => {
                      const value = event.currentTarget.value;
                      setState((draft) => {
                        draft.target = value;
                      });
                    }}
                  />
                </Field>
                <Field label={props.text.bodyLabel}>
                  <Input
                    aria-label={props.text.bodyLabel}
                    value={state.body}
                    onInput={(event) => {
                      const value = event.currentTarget.value;
                      setState((draft) => {
                        draft.body = value;
                      });
                    }}
                  />
                </Field>
                <Show when={state.channel !== "threads"}>
                  <Field label={props.text.mediaLabel}>
                    <Input
                      aria-label={props.text.mediaLabel}
                      value={state.mediaName}
                      onInput={(event) => {
                        const value = event.currentTarget.value;
                        setState((draft) => {
                          draft.mediaName = value;
                        });
                      }}
                    />
                  </Field>
                </Show>
                <Field label={props.text.timeLabel}>
                  <Input
                    aria-label={props.text.timeLabel}
                    type="datetime-local"
                    value={state.timeLocal}
                    onInput={(event) => {
                      const value = event.currentTarget.value;
                      setState((draft) => {
                        draft.timeLocal = value;
                      });
                    }}
                  />
                </Field>
                <Show
                  when={state.editingId}
                  fallback={
                    <>
                      <Button variant="outline" size="lg" disabled={state.busy} onClick={() => void create(false)}>
                        {props.text.saveDraftButton}
                      </Button>
                      <Button size="lg" disabled={state.busy} onClick={() => void create(true)}>
                        {props.text.approveScheduleButton}
                      </Button>
                    </>
                  }
                >
                  <Button size="lg" disabled={state.busy} onClick={() => void saveEdit()}>
                    {props.text.saveEditButton}
                  </Button>
                  <Button
                    variant="outline"
                    size="lg"
                    disabled={state.busy}
                    onClick={() =>
                      setState((draft) => {
                        draft.editingId = null;
                      })
                    }
                  >
                    {props.text.cancelEditButton}
                  </Button>
                </Show>
              </div>

              <Show when={state.notice}>
                {(notice) => (
                  <p
                    class="crm-posting-status"
                    role={state.noticeFailed ? "alert" : "status"}
                    aria-live={state.noticeFailed ? "assertive" : "polite"}
                  >
                    {notice()}
                  </p>
                )}
              </Show>

              <Show
                when={current().schedules.length > 0}
                fallback={<p class="crm-posting-status">{props.text.empty}</p>}
              >
                <ul class="crm-posting-list">
                  <For each={current().schedules} keyed={(row) => row.id}>
                    {(row) => (
                      <li class="crm-posting-row">
                        <span class="crm-posting-name">
                          {props.text.channelName[row().channel]} · {row().target}
                        </span>
                        <span class="crm-posting-state">{props.text.stateLabel[row().state]}</span>
                        <span class="crm-posting-counts">{formatWib(row().publishAt)}</span>
                        <span class="crm-posting-body">{row().body}</span>
                        <Show when={row().late}>
                          <span class="crm-posting-counts">{props.text.lateLabel}</span>
                        </Show>
                        <Show when={row().attempts > 0}>
                          <span class="crm-posting-counts">{props.text.attemptsLine(row().attempts)}</span>
                        </Show>
                        <Show when={row().postUrl}>{(url) => <span class="crm-posting-counts">{url()}</span>}</Show>
                        <Show when={row().error}>{(error) => <span class="crm-posting-counts">{error()}</span>}</Show>
                        <Show when={row().state === "draf" || row().state === "menunggu"}>
                          <Button
                            variant="outline"
                            size="lg"
                            disabled={state.busy}
                            onClick={() =>
                              setState((draft) => {
                                draft.editingId = row().id;
                                draft.channel = row().channel;
                                draft.target = row().target;
                                draft.body = row().body;
                                draft.mediaName = row().mediaName ?? "";
                                draft.timeLocal = isoToWibLocal(row().publishAt);
                              })
                            }
                          >
                            {props.text.editButton}
                          </Button>
                        </Show>
                        <Show when={row().state === "draf"}>
                          <Button
                            size="lg"
                            disabled={state.busy}
                            onClick={() => void rowAction(() => props.port.approvePosting(row().id))}
                          >
                            {props.text.approveButton}
                          </Button>
                        </Show>
                        <Show when={row().state === "terlewat"}>
                          <Button
                            size="lg"
                            disabled={state.busy}
                            onClick={() => void rowAction(() => props.port.publishNowPosting(row().id))}
                          >
                            {props.text.publishNowButton}
                          </Button>
                        </Show>
                        <Show when={row().state === "draf" || row().state === "menunggu" || row().state === "terlewat"}>
                          <Button
                            variant="outline"
                            size="lg"
                            disabled={state.busy}
                            onClick={() => void rowAction(() => props.port.cancelPosting(row().id))}
                          >
                            {props.text.cancelButton}
                          </Button>
                        </Show>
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
