import { Button, Field, Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@openbot/ui";
import type { JSX } from "@solidjs/web";
import { createStore, For, Show } from "solid-js";
import type {
  CrmStudioActionReason,
  CrmStudioActionResult,
  CrmStudioLead,
  CrmStudioSegmentRow,
  CrmStudioStage,
  CrmStudioStageReason,
  CrmStudioText,
  StudioPort,
} from "./studio-port";

const STAGES: CrmStudioStage[] = ["cold", "warm", "hot", "tunda", "blokir"];

const REASONS: CrmStudioStageReason[] = [
  "asked-to-stop",
  "wrong-number",
  "not-interested",
  "asked-later",
  "busy-now",
  "waiting-decision",
  "other",
];

function failedText(text: CrmStudioText, reason: CrmStudioActionReason | null): string {
  return text.action.failed[reason ?? "unknown"];
}

export function CrmLeadActions(props: {
  port: StudioPort;
  text: CrmStudioText;
  lead: CrmStudioLead;
  segments: CrmStudioSegmentRow[];
  onChanged: () => void;
}): JSX.Element {
  const [state, setState] = createStore<{
    stage: CrmStudioStage;
    reason: string;
    segmentId: string;
    confirmBlock: boolean;
    busy: boolean;
    message: string;
    messageOk: boolean;
  }>({
    stage: props.lead.stage ?? "cold",
    reason: "",
    segmentId: "",
    confirmBlock: false,
    busy: false,
    message: "",
    messageOk: false,
  });

  const segmentName = (id: string): string => props.segments.find((segment) => segment.id === id)?.name ?? id;

  const memberships = () => props.lead.segmentIds.map((id) => ({ id, name: segmentName(id) }));

  const availableSegmentIds = () => [
    "",
    ...props.segments.filter((segment) => !props.lead.segmentIds.includes(segment.id)).map((segment) => segment.id),
  ];

  const stageLabelFor = (value: string | null | undefined): string => {
    const stage = STAGES.find((candidate) => candidate === value);
    return stage ? props.text.stageLabel[stage] : "";
  };

  const reasonLabelFor = (value: string | null | undefined): string => {
    const reason = REASONS.find((candidate) => candidate === value);
    return reason ? props.text.action.reasonLabelFor[reason] : props.text.action.chooseReason;
  };

  const segmentLabelFor = (value: string | null | undefined): string =>
    value ? segmentName(value) : props.text.action.chooseSegment;

  const run = async (doneText: string, task: () => Promise<CrmStudioActionResult>): Promise<void> => {
    setState((d) => {
      d.busy = true;
      d.message = "";
    });
    try {
      const result = await task();
      if (result.done) {
        setState((d) => {
          d.message = doneText;
          d.messageOk = true;
          d.confirmBlock = false;
        });
        props.onChanged();
      } else {
        setState((d) => {
          d.message = failedText(props.text, result.reason);
          d.messageOk = false;
          d.confirmBlock = false;
        });
      }
    } catch {
      setState((d) => {
        d.message = failedText(props.text, "unknown");
        d.messageOk = false;
        d.confirmBlock = false;
      });
    } finally {
      setState((d) => {
        d.busy = false;
      });
    }
  };

  const showReason = () => state.stage === "tunda" || state.stage === "blokir";

  const saveStage = () => {
    void run(props.text.action.done.stage, () =>
      props.port.setStage({
        leadId: props.lead.id,
        stage: state.stage,
        reason: showReason() ? (REASONS.find((candidate) => candidate === state.reason) ?? null) : null,
      }),
    );
  };

  const onSavePress = () => {
    if (state.stage === "blokir" && !state.confirmBlock) {
      setState((d) => {
        d.confirmBlock = true;
      });
      return;
    }
    saveStage();
  };

  const addSegment = () => {
    if (!state.segmentId) {
      setState((d) => {
        d.message = failedText(props.text, "invalid-input");
        d.messageOk = false;
      });
      return;
    }
    const segmentId = state.segmentId;
    void run(props.text.action.done.segmentAdded, async () => {
      const result = await props.port.addSegment({
        leadId: props.lead.id,
        segmentId,
      });
      if (result.done) {
        setState((d) => {
          d.segmentId = "";
        });
      }
      return result;
    });
  };

  const removeSegment = (segmentId: string) => {
    void run(props.text.action.done.segmentRemoved, () =>
      props.port.removeSegment({ leadId: props.lead.id, segmentId }),
    );
  };

  const shownMessage = () => (state.busy ? props.text.action.working : state.message);

  return (
    <div class="crm-studio-actions">
      <Show when={props.lead.held}>
        <p class="crm-studio-held">{props.text.held}</p>
      </Show>

      <h4 class="crm-studio-actions-heading">{props.text.action.stageHeading}</h4>
      <Field label={props.text.action.newStageLabel}>
        <Select<string>
          options={STAGES}
          value={state.stage}
          onChange={(value) => {
            if (!value) return;
            setState((d) => {
              d.stage = STAGES.find((candidate) => candidate === value) ?? d.stage;
              d.confirmBlock = false;
            });
          }}
          itemComponent={(item) => <SelectItem item={item.item}>{stageLabelFor(item.item.rawValue)}</SelectItem>}
        >
          <SelectTrigger aria-label={props.text.action.newStageLabel}>
            <SelectValue<string>>{(value) => stageLabelFor(value.selectedOption())}</SelectValue>
          </SelectTrigger>
          <SelectContent />
        </Select>
      </Field>

      <Show when={showReason()}>
        <Field label={props.text.action.reasonLabel}>
          <Select<string>
            options={["", ...REASONS]}
            value={state.reason}
            onChange={(value) => {
              setState((d) => {
                d.reason = value ?? "";
                d.confirmBlock = false;
              });
            }}
            itemComponent={(item) => <SelectItem item={item.item}>{reasonLabelFor(item.item.rawValue)}</SelectItem>}
          >
            <SelectTrigger aria-label={props.text.action.reasonLabel}>
              <SelectValue<string>>{(value) => reasonLabelFor(value.selectedOption())}</SelectValue>
            </SelectTrigger>
            <SelectContent />
          </Select>
        </Field>
      </Show>

      <Show
        when={state.stage === "blokir" && state.confirmBlock}
        fallback={
          <div class="crm-studio-action-row">
            <Button size="lg" disabled={state.busy} onClick={onSavePress}>
              {props.text.action.saveStage}
            </Button>
          </div>
        }
      >
        <fieldset class="crm-studio-confirm">
          <legend>{props.text.action.confirmBlockTitle}</legend>
          <p>{props.text.action.confirmBlockBody}</p>
          <div class="crm-studio-action-row">
            <Button size="lg" disabled={state.busy} onClick={saveStage}>
              {props.text.action.confirmBlock}
            </Button>
            <Button
              variant="outline"
              disabled={state.busy}
              onClick={() =>
                setState((d) => {
                  d.confirmBlock = false;
                })
              }
            >
              {props.text.action.cancel}
            </Button>
          </div>
        </fieldset>
      </Show>

      <h4 class="crm-studio-actions-heading">{props.text.action.segmentHeading}</h4>

      <div class="crm-studio-segment-rows">
        <For each={memberships()} keyed={(row) => row.id}>
          {(row) => (
            <div class="crm-studio-action-row">
              <span>{row().name}</span>
              <Button
                variant="outline"
                disabled={state.busy}
                aria-label={props.text.action.removeNamedSegment(row().name)}
                onClick={() => removeSegment(row().id)}
              >
                {props.text.action.removeFromSegment}
              </Button>
            </div>
          )}
        </For>
      </div>

      <Field label={props.text.action.segmentLabel}>
        <Select<string>
          options={availableSegmentIds()}
          value={state.segmentId}
          onChange={(value) => {
            setState((d) => {
              d.segmentId = value ?? "";
            });
          }}
          itemComponent={(item) => <SelectItem item={item.item}>{segmentLabelFor(item.item.rawValue)}</SelectItem>}
        >
          <SelectTrigger aria-label={props.text.action.segmentLabel}>
            <SelectValue<string>>{(value) => segmentLabelFor(value.selectedOption())}</SelectValue>
          </SelectTrigger>
          <SelectContent />
        </Select>
      </Field>

      <div class="crm-studio-action-row">
        <Button variant="outline" disabled={state.busy} onClick={addSegment}>
          {props.text.action.addToSegment}
        </Button>
      </div>

      <Show when={shownMessage() !== ""}>
        <p
          class="crm-studio-action-message"
          data-ok={state.busy || state.messageOk ? "yes" : "no"}
          role="status"
          aria-live="polite"
        >
          {shownMessage()}
        </p>
      </Show>
    </div>
  );
}

export function CrmDraftActions(props: {
  port: StudioPort;
  text: CrmStudioText;
  draft: { id: string; held: boolean; stage: CrmStudioStage | null };
  onChanged: () => void;
}): JSX.Element {
  const [state, setState] = createStore({
    busy: false,
    confirmApprove: false,
    message: "",
    messageOk: false,
  });

  const run = async (doneText: string, task: () => Promise<CrmStudioActionResult>): Promise<void> => {
    setState((d) => {
      d.busy = true;
      d.message = "";
    });
    try {
      const result = await task();
      if (result.done) {
        setState((d) => {
          d.message = doneText;
          d.messageOk = true;
          d.confirmApprove = false;
        });
        props.onChanged();
      } else {
        setState((d) => {
          d.message = failedText(props.text, result.reason);
          d.messageOk = false;
          d.confirmApprove = false;
        });
      }
    } catch {
      setState((d) => {
        d.message = failedText(props.text, "unknown");
        d.messageOk = false;
        d.confirmApprove = false;
      });
    } finally {
      setState((d) => {
        d.busy = false;
      });
    }
  };

  const approve = () => {
    void run(props.text.action.done.draftApproved, () => props.port.approveDraft(props.draft.id));
  };

  const reject = () => {
    void run(props.text.action.done.draftRejected, () => props.port.rejectDraft(props.draft.id));
  };

  const shownMessage = () => (state.busy ? props.text.action.working : state.message);

  return (
    <div class="crm-studio-actions">
      <Show when={props.draft.held}>
        <p class="crm-studio-held">{props.text.held}</p>
      </Show>

      <Show
        when={state.confirmApprove}
        fallback={
          <div class="crm-studio-action-row">
            <Button
              size="lg"
              disabled={state.busy}
              onClick={() =>
                setState((d) => {
                  d.confirmApprove = true;
                })
              }
            >
              {props.text.action.approveDraft}
            </Button>
            <Button variant="outline" disabled={state.busy} onClick={reject}>
              {props.text.action.rejectDraft}
            </Button>
          </div>
        }
      >
        <fieldset class="crm-studio-confirm">
          <legend>{props.text.action.confirmApproveTitle}</legend>
          <p>{props.text.action.confirmApproveBody}</p>
          <div class="crm-studio-action-row">
            <Button size="lg" disabled={state.busy} onClick={approve}>
              {props.text.action.confirmApprove}
            </Button>
            <Button
              variant="outline"
              disabled={state.busy}
              onClick={() =>
                setState((d) => {
                  d.confirmApprove = false;
                })
              }
            >
              {props.text.action.cancel}
            </Button>
          </div>
        </fieldset>
      </Show>

      <Show when={shownMessage() !== ""}>
        <p
          class="crm-studio-action-message"
          data-ok={state.busy || state.messageOk ? "yes" : "no"}
          role="status"
          aria-live="polite"
        >
          {shownMessage()}
        </p>
      </Show>
    </div>
  );
}
