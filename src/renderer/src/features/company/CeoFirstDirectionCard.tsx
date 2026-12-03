import type { CeoFirstDirection, CeoFirstDirectionAnswers } from "@openbot/contracts/ipc";
import { FIRST_DIRECTION_ANSWER_KEYS } from "@openbot/contracts/ipc";
import { Button, Textarea, X } from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import { createEffect, createMemo, createSignal, createStore, For, Show } from "solid-js";
import { useAgents } from "../agents/agents-context";
import { useConversationViewScope } from "../conversation/conversation-scope";
import { desktopCompanyOrgPort } from "../servers/company-org-port";

/**
 * One interview field: the answer key, and the label and placeholder above its input. The
 * order is Patria's order (T3): vision, mission, core values, AD, ART, budget, goals, KPI, OKR.
 */
const ANSWER_FIELDS = [
  { key: "vision", label: "company.firstDirection.qVision", placeholder: "company.firstDirection.qVisionPlaceholder" },
  {
    key: "mission",
    label: "company.firstDirection.qMission",
    placeholder: "company.firstDirection.qMissionPlaceholder",
  },
  {
    key: "coreValues",
    label: "company.firstDirection.qCoreValues",
    placeholder: "company.firstDirection.qCoreValuesPlaceholder",
  },
  {
    key: "articlesOfAssociation",
    label: "company.firstDirection.qArticlesOfAssociation",
    placeholder: "company.firstDirection.qArticlesOfAssociationPlaceholder",
  },
  {
    key: "houseRules",
    label: "company.firstDirection.qHouseRules",
    placeholder: "company.firstDirection.qHouseRulesPlaceholder",
  },
  { key: "budget", label: "company.firstDirection.qBudget", placeholder: "company.firstDirection.qBudgetPlaceholder" },
  { key: "goals", label: "company.firstDirection.qGoals", placeholder: "company.firstDirection.qGoalsPlaceholder" },
  { key: "kpi", label: "company.firstDirection.qKpi", placeholder: "company.firstDirection.qKpiPlaceholder" },
  { key: "okr", label: "company.firstDirection.qOkr", placeholder: "company.firstDirection.qOkrPlaceholder" },
] as const;

/**
 * The CEO first-direction card (B6, D17 §15.3): the one question the CEO asks right after
 * Contract, in the CEO chat. A deterministic greeting and two choices, no LLM and no token:
 * `interview` (interview me and propose a plan and an agent team) or `task` (I already have a
 * task, in free text). The card is local UI state, not a stored message (candidate C of the B6
 * survey): the greeting lives only while the card is shown, so it never becomes a message the
 * CEO has to answer, and nothing is written to the thread to make it appear.
 *
 * The answer is written to the company row, with the time it was given. Closing the card (X)
 * writes `dismissed`, and the card never shows again for that company. Typing a message
 * directly replaces the card: the first user message that lands in this CEO thread writes
 * `dismissed`, unless it is the message this card just sent, which carries the choice it was
 * sent with. A send that fails writes nothing, so a failed send never dismisses the card.
 *
 * The card only shows on a read it proved: the contracted CEO id, the company name the
 * greeting uses, and the direction all come from the same company read (`refreshContractedCeo`
 * in `agents-context`). A read that fails leaves all three empty, so the card never shows a
 * "no direction yet" it did not prove.
 *
 * T3 (Temuan 3): on this computer, `interview` opens the nine-question form instead of
 * sending a message: vision, mission, core values, AD, ART, budget, goals, KPI, OKR, in
 * Patria's order. Saving writes the nine answers into the direction interview (D20) on the
 * same call, and the card closes without a message. A joined server cannot take the answers
 * yet (the frozen `company-contract-v1` codec accepts only `direction`), so there the
 * interview choice keeps the message flow above, and the interview runs from the org page.
 */
export function CeoFirstDirectionCard() {
  const { t } = useText();
  const { props } = useConversationViewScope();
  const agents = useAgents();
  const [form, setForm] = createStore<{
    choice: "interview" | "task" | null;
    taskText: string;
    busy: boolean;
    error: string | null;
  }>({
    choice: null,
    taskText: "",
    busy: false,
    error: null,
  });
  // The nine interview answers (T3), one field per question Patria lists, in her order.
  const [answers, setAnswers] = createStore<CeoFirstDirectionAnswers>({
    vision: "",
    mission: "",
    coreValues: "",
    articlesOfAssociation: "",
    houseRules: "",
    budget: "",
    goals: "",
    kpi: "",
    okr: "",
  });
  // Set once the nine answers are saved: the card closes at once, without waiting for the
  // company read that follows the save to hide it.
  const [answersSaved, setAnswersSaved] = createSignal(false);
  // A joined server cannot take the answers yet (the frozen `company-contract-v1` codec
  // accepts only `direction`), so the form is a local-host capability: anywhere else the
  // interview choice keeps the message flow.
  const isLocalServer = createMemo(() => props.server?.kind !== "remote");
  const showInterviewForm = createMemo(() => form.choice === "interview" && isLocalServer());
  const canSaveAnswers = createMemo(() => FIRST_DIRECTION_ANSWER_KEYS.every((key) => answers[key].trim().length > 0));

  // The card shows only in the contracted CEO's own chat, on an empty thread, before any
  // direction was recorded for this company. A channel has no CEO agent, so it never shows.
  const show = createMemo(() => {
    if (answersSaved()) return false;
    const ceoId = agents.contractedCeoId();
    if (ceoId === null) return false;
    if (agents.ceoFirstDirection() !== null) return false;
    if (agents.ceoCompanyName() === null) return false;
    if (props.channel) return false;
    if (props.agent?.id !== ceoId) return false;
    return props.loaded && props.messages.length === 0;
  });
  const serverId = createMemo(() => props.server?.id ?? null);

  // The thread this card was shown in, and the answer a message sent through the card carries.
  // Plain variables, not signals: they only steer the effect below, never the render.
  let shownAgentId: string | null = null;
  let pendingAnswer: CeoFirstDirection | null = null;
  let pendingText: string | null = null;
  let wroteDirection = false;
  // The card element, and the thread it was already scrolled into view in: the
  // empty-thread hero fills the scroll area, so the card below it opens below the fold.
  let cardElement: HTMLElement | undefined;
  let scrolledAgentId: string | null = null;

  async function writeDirection(direction: CeoFirstDirection, answers?: CeoFirstDirectionAnswers): Promise<void> {
    const id = serverId();
    if (!id) throw new Error("No server for this conversation.");
    await desktopCompanyOrgPort(id).setCeoFirstDirection(
      answers === undefined ? { direction } : { direction, answers },
    );
  }

  // Every prop the effect needs is read in this memo, never in the effect apply: a conditional
  // prop read there would create a memo inside the apply and halt the UI. Solid 2 effects are
  // two-arg only: the compute tracks, the apply runs the side effects, untracked.
  const threadState = createMemo(() => ({
    visible: show(),
    count: props.messages.length,
    agentId: props.agent?.id ?? null,
    firstAuthor: props.messages[0]?.author ?? null,
    firstBody: props.messages[0]?.body ?? null,
  }));
  createEffect(threadState, (state) => {
    if (state.visible) {
      shownAgentId = state.agentId;
      // Bring the card into view once per thread, with the smallest scroll that shows
      // it whole; `nearest` leaves it alone when it already fits (T3 follow-up 2).
      if (scrolledAgentId !== state.agentId) {
        scrolledAgentId = state.agentId;
        cardElement?.scrollIntoView({ block: "nearest" });
      }
      return;
    }
    if (shownAgentId === null || wroteDirection) return;
    // Switching to another agent's thread is not an answer: forget this thread and wait for
    // the card to show again in the CEO thread.
    if (state.agentId !== shownAgentId) {
      shownAgentId = null;
      scrolledAgentId = null;
      pendingAnswer = null;
      pendingText = null;
      return;
    }
    if (state.count === 0) return;
    // Only a user message replaces the card. A message the CEO sent first (no welcome turn
    // exists, but a turn could still land) leaves the direction unwritten.
    if (state.firstAuthor !== "you") return;
    // The message this card just sent carries the choice it was sent with; any other first
    // message is a typed message that replaces the card.
    const direction =
      pendingAnswer !== null && pendingText !== null && state.firstBody === pendingText ? pendingAnswer : "dismissed";
    shownAgentId = null;
    pendingAnswer = null;
    pendingText = null;
    wroteDirection = true;
    void writeDirection(direction).catch(() => {
      // The write is best effort here: the card is already gone (the thread has content), so
      // there is nowhere to show the failure. The direction stays unwritten rather than
      // writing a direction the user did not choose.
    });
  });

  function textFor(direction: "interview" | "task"): string {
    return direction === "interview" ? t("company.firstDirection.interview") : form.taskText.trim();
  }

  async function submit(): Promise<void> {
    const direction = form.choice;
    if (direction === null || form.busy) return;
    const text = textFor(direction);
    if (text.length === 0) return;
    setForm((state) => {
      state.busy = true;
      state.error = null;
    });
    // The choice rides on the message itself, so the CEO reads it as the user's first words.
    pendingAnswer = direction;
    pendingText = text;
    const result = await props.onSendMessage(text, [], null);
    if ("error" in result) {
      // A send that fails writes nothing: the card stays open with the failure shown.
      pendingAnswer = null;
      pendingText = null;
      setForm((state) => {
        state.error = result.error;
        state.busy = false;
      });
      return;
    }
    try {
      await writeDirection(direction);
      wroteDirection = true;
    } catch {
      // The message is sent, so the card is gone either way; the effect above retries the
      // write with the pending answer when the message lands in the thread.
      setForm((state) => {
        state.error = t("company.firstDirection.writeError");
      });
    }
    setForm((state) => {
      state.busy = false;
    });
  }

  async function dismiss(): Promise<void> {
    if (form.busy) return;
    setForm((state) => {
      state.busy = true;
      state.error = null;
    });
    try {
      await writeDirection("dismissed");
      wroteDirection = true;
    } catch {
      // The write failed, so the card stays open: closing it would pretend the answer was
      // recorded when it was not.
      setForm((state) => {
        state.error = t("company.firstDirection.writeError");
        state.busy = false;
      });
    }
  }

  /**
   * Saves the nine interview answers (T3, this computer only). No message is sent: the
   * answers land in the direction interview, and the card closes at once. A failed save
   * leaves the card open with the failure shown, so the answers are never lost silently.
   */
  async function submitAnswers(): Promise<void> {
    if (form.busy || !canSaveAnswers()) return;
    setForm((state) => {
      state.busy = true;
      state.error = null;
    });
    try {
      await writeDirection("interview", { ...answers });
      wroteDirection = true;
      setAnswersSaved(true);
    } catch {
      setForm((state) => {
        state.error = t("company.firstDirection.writeError");
        state.busy = false;
      });
    }
  }

  return (
    <Show when={show()}>
      <section
        class="ceo-first-direction-card"
        aria-label={t("company.firstDirection.title")}
        ref={(element) => {
          cardElement = element;
        }}
      >
        <p class="ceo-first-direction-greeting">
          {t("company.firstDirection.greeting", {
            company: agents.ceoCompanyName() ?? "",
            ceoName: props.agent?.name ?? "",
          })}
        </p>
        <div class="ceo-first-direction-title-row">
          <h2 class="ceo-first-direction-title">{t("company.firstDirection.title")}</h2>
          <Button
            variant="ghost"
            size="icon"
            aria-label={t("company.firstDirection.dismissed")}
            disabled={form.busy}
            onClick={() => void dismiss()}
          >
            <X />
          </Button>
        </div>
        <div class="ceo-first-direction-options">
          <Button
            variant={form.choice === "interview" ? "default" : "outline"}
            disabled={form.busy}
            onClick={() => {
              setForm((state) => {
                state.choice = "interview";
                state.error = null;
              });
            }}
          >
            <span class="ceo-first-direction-option">
              <span class="ceo-first-direction-option-label">{t("company.firstDirection.interview")}</span>
              <span class="ceo-first-direction-option-description">
                {t("company.firstDirection.interviewDescription")}
              </span>
            </span>
          </Button>
          <Button
            variant={form.choice === "task" ? "default" : "outline"}
            disabled={form.busy}
            onClick={() => {
              setForm((state) => {
                state.choice = "task";
                state.error = null;
              });
            }}
          >
            <span class="ceo-first-direction-option">
              <span class="ceo-first-direction-option-label">{t("company.firstDirection.task")}</span>
              <span class="ceo-first-direction-option-description">{t("company.firstDirection.taskDescription")}</span>
            </span>
          </Button>
        </div>
        <Show when={showInterviewForm()}>
          <p class="ceo-first-direction-intro">{t("company.firstDirection.interviewIntro")}</p>
          <div class="ceo-first-direction-form">
            <For each={ANSWER_FIELDS}>
              {(field) => (
                <div class="ceo-first-direction-field">
                  <label class="ceo-first-direction-field-label" for={`ceo-first-direction-${field.key}`}>
                    {t(field.label)}
                  </label>
                  <Textarea
                    id={`ceo-first-direction-${field.key}`}
                    value={answers[field.key]}
                    onInput={(event) =>
                      setAnswers((state) => {
                        state[field.key] = event.currentTarget.value;
                      })
                    }
                    placeholder={t(field.placeholder)}
                    disabled={form.busy}
                    rows={3}
                  />
                </div>
              )}
            </For>
          </div>
        </Show>
        <Show when={form.choice === "task"}>
          <Textarea
            value={form.taskText}
            onInput={(event) =>
              setForm((state) => {
                state.taskText = event.currentTarget.value;
              })
            }
            placeholder={t("company.firstDirection.taskPlaceholder")}
            disabled={form.busy}
            rows={3}
          />
        </Show>
        <div class="ceo-first-direction-actions">
          <Show
            when={showInterviewForm()}
            fallback={
              <Button
                variant="default"
                disabled={
                  form.choice === null || (form.choice === "task" && form.taskText.trim().length === 0) || form.busy
                }
                onClick={() => void submit()}
              >
                {t("company.firstDirection.submit")}
              </Button>
            }
          >
            <Button
              variant="default"
              class="ceo-first-direction-save"
              disabled={!canSaveAnswers() || form.busy}
              onClick={() => void submitAnswers()}
            >
              {t("company.firstDirection.saveAnswers")}
            </Button>
          </Show>
          <Show when={form.error !== null}>
            <p class="ceo-first-direction-error" role="alert">
              {form.error}
            </p>
          </Show>
        </div>
      </section>
    </Show>
  );
}
