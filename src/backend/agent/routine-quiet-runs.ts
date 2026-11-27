import {
  CONVERSATION_PLAN_ITEM_TYPE,
  CONVERSATION_SUBAGENTS_ITEM_TYPE,
  type ConversationMessage,
  type ConversationSnapshot,
  type QueueDelivery,
  ROUTINE_QUIET_ANSWER_ITEM_TYPE,
  type RoutineRun,
} from "@openbot/contracts/ipc";
import { bridgedToolName, getString, type ThreadItem } from "../protocol";

/**
 * The whole answer of a quiet routine run that has nothing to report. The user asks for it in
 * the routine task; BINDER does not add it to the prompt. A fixed token, not a phrase: the model
 * answers in the user's language, and a phrase match in every language is a guess. The brackets make
 * it unlikely as the start or the whole of a real report.
 */
const ROUTINE_NO_UPDATE_MARKER = "[[no-update]]";

/**
 * The quiet token of Hermes Agent cron jobs. The Hermes import copies job prompts as they are, and a
 * model trained on Hermes writes it, so the whole answer `[SILENT]` is also the marker (#6909).
 */
const HERMES_SILENT_MARKER = "[silent]";

/**
 * The BINDER tool that a quiet routine run calls when it has nothing to report. A model often
 * writes a short sentence instead of the exact marker; a tool call does not depend on the wording or
 * the language. It has no arguments, so the provider history shows the decision by the tool name.
 */
export const ROUTINE_NO_UPDATE_TOOL = "routine_no_update";

/**
 * The BINDER tool that a routine run calls when its task could not be done. The run then ends
 * `failed` with the reason, while its delivery stays `completed`: the agent did answer.
 */
export const ROUTINE_REPORT_FAILURE_TOOL = "routine_report_failure";

/**
 * The BINDER tool that an agent calls to send a suggestion or a complaint to the host. The host
 * stores it for the Usage page (commentary tab); the turn keeps running.
 */
export const SUBMIT_COMMENTARY_TOOL = "submit_commentary";

/**
 * The routine id of the one-off commentary turn BINDER starts when a run ends (V7, 27 Nov 2026).
 * It is not a routine the user made: no RoutineRun record exists for it, so the turn is quiet (a
 * run without a record counts as quiet) and nothing from it shows in the chat. The delivery's
 * `runId` carries the run the turn is about, so the turn's answer can be stored against it.
 */
export const COMMENTARY_ROUTINE_ID = "binder-commentary";

/** Whether a delivery is the commentary turn of a finished run. */
export function isCommentaryRoutineDelivery(
  delivery: QueueDelivery,
): delivery is QueueDelivery & { sender: Extract<QueueDelivery["sender"], { kind: "routine" }> } {
  return delivery.sender.kind === "routine" && delivery.sender.routineId === COMMENTARY_ROUTINE_ID;
}

export type CommentaryRunOutcome = "succeeded" | "failed" | "other";

/**
 * The message of a commentary turn: the run it is about, how that run ended, and what the agent
 * must do with it. Short and direct, so a small model can follow it in one turn: send the
 * feedback with the tool, then call the no-update tool and write nothing else. The turn must send
 * exactly one comment even when the run went well — the no-update tool never replaces the
 * comment, it only keeps the turn quiet after the tool call. The task result itself is not
 * feedback: the host already has it in the run record.
 */
export function commentaryRequestText(input: {
  runId: string;
  outcome: CommentaryRunOutcome;
  /** The redacted failure reason, when the run failed. Already short. */
  error?: string | null;
  /** Who the run's task waits for ("another agent" names it, "the user" is the user). The user case
   * already answered by the time this fires, so it reads as waited; the agent case still waits. */
  blockedBy?: string | null;
}): string {
  const ended =
    input.outcome === "succeeded"
      ? "finished successfully"
      : input.outcome === "failed"
        ? "failed"
        : "ended without a result";
  const lines = [
    `Your last run (run ${input.runId}) just ${ended}.`,
    ...(input.outcome === "failed" && input.error ? [`Why it failed: ${input.error}`] : []),
    ...(input.blockedBy
      ? [
          input.blockedBy === "the user"
            ? "Your task waited for the user during that run."
            : `Your task now waits for ${input.blockedBy} before it can finish.`,
        ]
      : []),
    `Send ONE suggestion or complaint about how your work went on that run with the openbot.${SUBMIT_COMMENTARY_TOOL} tool: type "suggestion" or "complaint", your message in your own words, and runId "${input.runId}".`,
    `Then call openbot.${ROUTINE_NO_UPDATE_TOOL} and write nothing else, so nothing from this turn shows in the chat.`,
    `Do not call openbot.${ROUTINE_NO_UPDATE_TOOL} instead of the comment: this turn must send exactly one comment, even when the run went well — say what went well or one small improvement.`,
    `Do not do any other work, do not report the task result, and do not call ${ROUTINE_REPORT_FAILURE_TOOL}.`,
  ];
  return lines.join("\n");
}

/**
 * The delays between a commentary turn that ended without storing a comment and its next try:
 * 1 minute, then 5 minutes. A transient provider failure (a spent limit, a dropped call) is
 * often gone by then; a longer wait leaves the comment stale.
 */
const COMMENTARY_RETRY_DELAYS_MS = [60_000, 300_000];

/** The most retries a commentary turn gets: one try after 1 minute, one after 5 minutes. */
export const COMMENTARY_RETRY_LIMIT = COMMENTARY_RETRY_DELAYS_MS.length;

/**
 * The next retry of a commentary turn that ended without storing a comment, or null when the
 * budget is spent. `attempts` counts the commentary turns that already ran for the run: after
 * the first failed turn the retry is number 1, after the second it is number 2, after the third
 * there is none. Zero attempts means no turn ran yet, so there is nothing to retry.
 */
export function nextCommentaryRetry(attempts: number): { delayMs: number; retryNumber: number } | null {
  if (attempts < 1 || attempts > COMMENTARY_RETRY_DELAYS_MS.length) return null;
  const delayMs = COMMENTARY_RETRY_DELAYS_MS[attempts - 1];
  return delayMs === undefined ? null : { delayMs, retryNumber: attempts };
}

/**
 * The idempotency key of a commentary delivery for one run. The mailbox returns the old receipt
 * for a key it already saw instead of enqueueing again, so each retry needs its own key; the
 * first try keeps the key the trigger already used.
 */
export function commentaryRetryIdempotencyKey(deliveryId: string, retryNumber: number): string {
  return retryNumber === 0 ? `commentary:${deliveryId}` : `commentary-retry-${retryNumber}:${deliveryId}`;
}

/**
 * A call to the no-update tool in provider history: a Codex, Pi or Muse tool item names the tool,
 * and a Claude item names it `mcp__openbot__<tool>`. A call through the `tool_call` bridge names it
 * in its arguments.
 */
export function isNoUpdateToolCall(item: ThreadItem): boolean {
  if (bridgedToolName(item) === `openbot.${ROUTINE_NO_UPDATE_TOOL}`) return true;
  if (item.type === "toolCall") return getString(item, "name") === `mcp__openbot__${ROUTINE_NO_UPDATE_TOOL}`;
  return (
    (item.type === "dynamicToolCall" || item.type === "mcpToolCall") &&
    getString(item, "tool") === ROUTINE_NO_UPDATE_TOOL
  );
}

/**
 * Whether a run may end without a message. A scheduled, script or webhook run is quiet: no person
 * waits for its answer. A Test run, and a manual run from before the source was stored, is not.
 */
export function quietRoutineRun(run: Pick<RoutineRun, "kind" | "source">): boolean {
  return run.kind === "scheduled" || run.source === "script" || run.source === "webhook";
}

/**
 * Whether a teammate's message may start a quiet turn: it wants no answer and does not reply to a
 * message of this agent, so it is information only and nobody waits for the turn. A provider such
 * as Claude Code makes the model write a visible answer, so without the no-update tool each such
 * update puts filler in the user's chat (#6821). A reply to this agent's message can hold the result
 * that the user asked for, so it is never quiet.
 */
export function quietTeammateDelivery(delivery: QueueDelivery): boolean {
  return (
    delivery.sender.kind === "agent" &&
    delivery.sender.agentId !== delivery.recipientAgentId &&
    delivery.expectsReply === false &&
    !delivery.replyToMessageId
  );
}

/**
 * The message that a teammate's answer replies to, when the answer wants no answer itself; null for
 * any other delivery. When a quiet routine run of this agent sent that message, the turn continues
 * the run, and nobody waits for it, as nobody waited for the run. Such a turn can end quiet, but
 * only after a call to the no-update tool: without the call, its answer is a result (#8364).
 */
export function answeredRequestId(delivery: QueueDelivery): string | null {
  return delivery.sender.kind === "agent" &&
    delivery.sender.agentId !== delivery.recipientAgentId &&
    delivery.expectsReply === false &&
    delivery.replyToMessageId
    ? delivery.replyToMessageId
    : null;
}

/**
 * A teammate's request that does not reply to a message of this agent. Its result goes to the
 * teammate with `send_message`, so after that reply nobody waits for the turn's written answer.
 */
export function teammateRequest(delivery: QueueDelivery): boolean {
  return (
    delivery.sender.kind === "agent" &&
    delivery.sender.agentId !== delivery.recipientAgentId &&
    delivery.expectsReply !== false &&
    !delivery.replyToMessageId
  );
}

/**
 * Whether a teammate's message may end its turn quiet: an update (`quietTeammateDelivery`), or a
 * request that the agent already answered with its own `send_message` reply (`answered`). Without
 * this, a provider such as Claude Code made the model write the result again in the user's chat (#7465).
 */
export function quietTeammateTurnDelivery(
  delivery: QueueDelivery,
  answered: (delivery: QueueDelivery) => boolean,
): boolean {
  return quietTeammateDelivery(delivery) || (teammateRequest(delivery) && answered(delivery));
}

/** Only the marker, with white space around it. The marker inside a longer text is a report. */
export function isNoUpdateAnswer(text: string): boolean {
  const answer = text.trim();
  return answer === ROUTINE_NO_UPDATE_MARKER || answer.toLowerCase() === HERMES_SILENT_MARKER;
}

/**
 * Settles the answers of a completed turn that ran only quiet routine runs and teammate updates
 * or answered requests (`quietTeammateTurnDelivery`). Each answer that is only
 * the marker goes: the user never needs to see it. After a call to the no-update tool, each text answer
 * is a quiet answer. When nothing else in the turn tells the user anything, the turn is quiet: its
 * thinking and plan go, and each quiet answer stays as a `ROUTINE_QUIET_ANSWER_ITEM_TYPE` message that
 * the chat shows inside the collapsed run. A file, an image or a question is a report, also after the
 * tool call, and then the quiet answers go. Returns whether the turn is quiet.
 *
 * The turn-completion write rewrites the whole thread, which deletes the projection row of a
 * message the snapshot no longer holds, so a marker already streamed to the database goes too.
 */
export function settleQuietRoutineTurn(
  snapshot: ConversationSnapshot,
  turnId: string,
  noUpdateCalled: boolean,
): boolean {
  const turnMessages = snapshot.messages.filter(
    (message) => message.author === "assistant" && message.turnId === turnId,
  );
  const markers = new Set(
    turnMessages.filter((message) => isTextAnswer(message) && (noUpdateCalled || isNoUpdateAnswer(message.text))),
  );
  if (markers.size === 0 && !noUpdateCalled) return false;
  const reported = turnMessages.some(
    (message) => !markers.has(message) && !isWorkNote(message) && carriesContent(message),
  );
  const dropped = reported ? markers : new Set(turnMessages.filter((message) => !keptQuietAnswer(message)));
  for (let index = snapshot.messages.length - 1; index >= 0; index -= 1) {
    const message = snapshot.messages[index];
    if (!message) continue;
    if (dropped.has(message)) snapshot.messages.splice(index, 1);
    else if (!reported && message.turnId === turnId && message.author === "assistant") {
      snapshot.messages[index] = { ...message, itemType: ROUTINE_QUIET_ANSWER_ITEM_TYPE };
    }
  }
  return !reported;
}

/**
 * Settles the answers of a channel routine turn whose owner called the no-update tool (#7166). Each
 * text answer becomes a quiet answer, which the channel shows as a step, so the run posts no message.
 * Nothing goes: the channel already shows the turn's steps. A file, an image or a question is a
 * report, and then nothing changes. Returns whether the turn is quiet.
 */
export function settleQuietChannelTurn(snapshot: ConversationSnapshot, turnId: string): boolean {
  const answers = new Set(
    snapshot.messages.filter(
      (message) => message.author === "assistant" && message.turnId === turnId && !isWorkNote(message),
    ),
  );
  if ([...answers].some((message) => !isTextAnswer(message))) return false;
  for (const [index, message] of snapshot.messages.entries()) {
    if (answers.has(message)) snapshot.messages[index] = { ...message, itemType: ROUTINE_QUIET_ANSWER_ITEM_TYPE };
  }
  return true;
}

/** Whether each answer of the turn is text alone or a work note: no file, image or question. */
export function textAnswersOnly(snapshot: ConversationSnapshot, turnId: string): boolean {
  return snapshot.messages.every(
    (message) =>
      message.author !== "assistant" || message.turnId !== turnId || isWorkNote(message) || isTextAnswer(message),
  );
}

/** A text answer of a quiet turn that says more than the marker. */
export function keptQuietAnswer(message: ConversationMessage): boolean {
  return isTextAnswer(message) && message.text.trim() !== "" && !isNoUpdateAnswer(message.text);
}

/** An answer that is text alone: no file, image or question. */
export function isTextAnswer(message: ConversationMessage): boolean {
  return (
    !isWorkNote(message) &&
    message.itemType !== "question_prompt" &&
    !message.attachments?.length &&
    !message.imageGeneration &&
    !message.videoGeneration
  );
}

/** Thinking, the plan and the subagents: how the agent worked, not what it reports. */
function isWorkNote(message: ConversationMessage): boolean {
  return (
    message.itemType === "commentary" ||
    message.itemType === CONVERSATION_PLAN_ITEM_TYPE ||
    message.itemType === CONVERSATION_SUBAGENTS_ITEM_TYPE
  );
}

function carriesContent(message: ConversationMessage): boolean {
  return (
    message.itemType === "question_prompt" ||
    message.text.trim() !== "" ||
    Boolean(message.attachments?.length) ||
    Boolean(message.imageGeneration) ||
    Boolean(message.videoGeneration)
  );
}
