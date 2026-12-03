import type { OrgDirectionState, OrgProposalKind, QueueDelivery } from "@openbot/contracts/ipc";
import { ORG_DIRECTION_QUESTION_KEYS, ORG_DIRECTION_QUESTIONS } from "@openbot/contracts/ipc";
import type { OrgNextTarget } from "../database/org-direction";

/** The BINDER tool that starts the direction interview and returns the first question. */
export const DIRECTION_START_TOOL = "direction_start";
/** The BINDER tool that reads where the direction interview stands. */
export const DIRECTION_STATUS_TOOL = "direction_status";
/** The BINDER tool that records the user's answer to one interview question. */
export const DIRECTION_ANSWER_TOOL = "direction_answer";
/** The BINDER tool that submits the CEO summary of the nine answers. */
export const DIRECTION_SUMMARY_TOOL = "direction_summary";
/** The BINDER tool that records the CEO analysis of the sent direction. */
export const ORG_ANALYSIS_TOOL = "org_analysis";
/** The BINDER tool that proposes one document, division, head or task. */
export const ORG_PROPOSE_TOOL = "org_propose";

/**
 * The routine id of the one-off organisation-direction turns BINDER starts (O2/O3, 27 Nov 2026).
 * It is not a routine the user made: no RoutineRun record exists for it, so the turn is visible
 * in the chat by default, and the model writes a short message to the user about what it asked or
 * proposed. Unlike the commentary turns, these turns must never call `routine_no_update`.
 */
export const ORG_DIRECTION_ROUTINE_ID = "binder-org-direction";

/** Whether a delivery is an organisation-direction turn. */
export function isOrgDirectionRoutineDelivery(
  delivery: QueueDelivery,
): delivery is QueueDelivery & { sender: Extract<QueueDelivery["sender"], { kind: "routine" }> } {
  return delivery.sender.kind === "routine" && delivery.sender.routineId === ORG_DIRECTION_ROUTINE_ID;
}

/**
 * The idempotency key of one direction delivery: the same target enqueues once, so a repeated
 * `proposeNext` (a page reload, a retry) returns the delivery that already waits instead of a
 * second one. A revision gets a new key per version, so a re-proposal is a new delivery.
 */
export function orgDirectionIdempotencyKey(companyId: string, target: OrgNextTarget): string {
  switch (target.type) {
    case "interview":
      return `org-direction:${companyId}:interview:${target.directionVersion}`;
    case "analyse":
      return `org-direction:${companyId}:analyse:${target.directionVersion}`;
    case "document":
      return `org-direction:${companyId}:document:${target.kind}:${target.analysisId}`;
    case "division":
      return `org-direction:${companyId}:division:${target.division.id}`;
    case "head":
      return `org-direction:${companyId}:head:${target.division.id}`;
    case "task":
      return `org-direction:${companyId}:task:${target.division.id}:${target.activityIndex}`;
    case "revise":
      return `org-direction:${companyId}:revise:${target.proposal.id}:${target.proposal.version}`;
    case "none":
      return `org-direction:${companyId}:none`;
  }
}

/** The title of one proposed document, in the user's language. */
const DOCUMENT_TITLES: Record<OrgProposalKind, string> = {
  vision: "Visi",
  mission: "Misi",
  core_values: "Core Value",
  bylaws: "AD/ART",
  budget: "Biaya",
  goals: "Goals",
  kpi: "KPI",
  okr: "OKR",
  division: "Divisi",
  head: "Head Divisi",
  jobdesk: "Jobdesk",
  task: "Task",
};

/**
 * The message of one organisation-direction turn: the target, the data it needs, and the protocol
 * of the tool it must call. Short and direct, so a small model can follow it in one turn. Every
 * turn is visible: the model writes a short message to the user about what it asked or proposed,
 * and never calls `routine_no_update`.
 */
export function orgDirectionRequestText(input: {
  companyId: string;
  target: OrgNextTarget;
  state: OrgDirectionState;
  /** The CEO model as `provider/model`, or null when the CEO has none. */
  ceoModel: string | null;
  /** The models the agents of this company use, as `provider/model`, for the head pick. */
  agentModels: readonly string[];
  /** The name of the agent the approved head proposal made, for a task target. */
  headAgentName?: string | null;
}): string {
  const { companyId, target, state } = input;
  const companyLine = `Your companyId for every direction tool call is "${companyId}". Pass it exactly.`;
  const visibleLine = `Then write a short message to the user in their language about what you just asked or proposed. Do NOT call openbot.routine_no_update: this turn is visible in the chat.`;
  switch (target.type) {
    case "interview": {
      const answered = state.questions.filter((row) => row.status === "answered");
      const next = state.questions.find((row) => row.status === "pending");
      const nextKey = next?.questionKey ?? ORG_DIRECTION_QUESTION_KEYS[0] ?? "build_what";
      const lines = [
        `You are the CEO of this company. Interview the user about the direction of the company, one question at a time, in the user's language (Indonesian).`,
        companyLine,
        `This interview runs over several turns: you ask one question, the user answers, you record the answer, then you ask the next question. When the user answers, your FIRST action is openbot.${DIRECTION_ANSWER_TOOL} with companyId, questionKey, and answer set to what they said, in their own words.`,
        `One question per turn. If an answer is unclear, ask ONE follow-up clarification, then record it. There is no skip button: if the user says a question does not apply, record "tidak berlaku" as the answer.`,
        answered.length > 0
          ? `Answered so far (${answered.length} of 9): ${answered.map((row) => row.questionKey).join(", ")}.`
          : `Nothing is answered yet.`,
        `Ask this question now (${nextKey}): "${ORG_DIRECTION_QUESTIONS[nextKey]}" — translate it into the user's language when you ask.`,
        `When openbot.${DIRECTION_ANSWER_TOOL} returns no next question, all nine are answered. Read its result: when it says the direction was sent automatically (autoSent is true), the brief is complete and the direction is already sent — do NOT call openbot.${DIRECTION_SUMMARY_TOOL}; tell the user the analysis of the company starts now. Only when autoSent is false, call openbot.${DIRECTION_SUMMARY_TOOL} with the nine sections in the user's own words and a full summary body, then tell the user the summary waits for their review on the Organisation page.`,
        visibleLine,
      ];
      return lines.join("\n");
    }
    case "analyse": {
      const direction = state.direction;
      const sections = direction
        ? [
            `What we build: ${direction.buildWhat ?? "-"}`,
            `Vision: ${direction.vision ?? "-"}`,
            `Mission: ${direction.mission ?? "-"}`,
            `Core Value: ${direction.coreValues ?? "-"}`,
            `AD/ART: ${direction.bylaws ?? "-"}`,
            `Budget: ${direction.budget ?? "-"}`,
            `Goals: ${direction.goals ?? "-"}`,
            `KPI: ${direction.kpi ?? "-"}`,
            `OKR: ${direction.okr ?? "-"}`,
          ]
        : [];
      const lines = [
        `The direction of version ${target.directionVersion} is sent — the user gave the full brief and it was approved or sent automatically. Analyse it ONCE with openbot.${ORG_ANALYSIS_TOOL}: companyId, directionVersion ${target.directionVersion}, totalActivities (the count of ALL activities of ALL divisions), and divisions.`,
        companyLine,
        ...sections,
        `Each division needs a name, a short description, its activities in order, and the job description of its head. The divisions together must cover all the work the direction describes, and nothing else.`,
        `For each division, also recommend what it needs to do the work (T4): recommendedSkills is the list of Marketplace catalogue skill slugs the head agent will use — only slugs from the catalogue, never invent one; recommendedApps is the list of applications it needs, by name; recommendedPlugins is the list of plugins it needs, by name. Leave a list out when the division needs nothing of that kind.`,
        `For each division, also recommend the model its head agent will use (§26): recommendedProvider and recommendedModel. The recommended model MUST differ from your own model (${input.ceoModel ?? "none"}). Never recommend your own model. Omit both halves when you recommend none.`,
        visibleLine,
      ];
      return lines.join("\n");
    }
    case "document": {
      const title = DOCUMENT_TITLES[target.kind];
      const lines = [
        `Propose the ${title} document with openbot.${ORG_PROPOSE_TOOL}: companyId, kind "${target.kind}", title "${title}", body set to the approved text below, in the user's language.`,
        companyLine,
        `Approved text: ${target.section ?? "-"}`,
        `The user decides on the Organisation page: approve, ask for changes, or reject. One proposal, one decision.`,
        visibleLine,
      ];
      return lines.join("\n");
    }
    case "division": {
      const recommended =
        target.division.recommendedProvider !== null && target.division.recommendedModel !== null
          ? `Use the model the analysis recommended for this division: targetProvider "${target.division.recommendedProvider}", targetModel "${target.division.recommendedModel}".`
          : `The analysis recommended no model for this division: pick one that differs from your own model (${input.ceoModel ?? "none"}) and pass it as targetProvider and targetModel. Never propose your own model.`;
      const lines = [
        `Propose the division "${target.division.divisionName}" with openbot.${ORG_PROPOSE_TOOL}: companyId, kind "division", title "${target.division.divisionName}", body set to the description below, analysisDivisionId "${target.division.id}".`,
        companyLine,
        `Description: ${target.division.description ?? "-"}`,
        recommended,
        `This division has ${target.division.activityCount} activities. The user decides on the Organisation page: approve, ask for changes, or reject.`,
        visibleLine,
      ];
      return lines.join("\n");
    }
    case "head": {
      const models =
        input.agentModels.length > 0 ? input.agentModels.join(", ") : "no agent of this company has a model yet";
      const lines = [
        `Propose the head of the division "${target.division.divisionName}" with openbot.${ORG_PROPOSE_TOOL}: companyId, kind "head", title and targetName set to the name you pick for the new head agent, body set to a short introduction of the role, targetProvider and targetModel set to the model you suggest for the head, jobdesk set to the text below, analysisDivisionId "${target.division.id}".`,
        companyLine,
        `Jobdesk: ${target.division.headJobdesk ?? "-"}`,
        `The head's model MUST differ from your own model (${input.ceoModel ?? "none"}). These are the models the agents of this company already use: ${models}. Suggest a model that differs from yours; the user assigns the final model himself. Never propose your own model.`,
        `The user decides on the Organisation page: approve, ask for changes, or reject. An approved head becomes a real agent of this company.`,
        visibleLine,
      ];
      return lines.join("\n");
    }
    case "task": {
      const lines = [
        `Propose the activity "${target.activity}" of the division "${target.division.divisionName}" with openbot.${ORG_PROPOSE_TOOL}: companyId, kind "task", title set to exactly "${target.activity}", body set to what the head must do, in the user's language, analysisDivisionId "${target.division.id}".`,
        companyLine,
        `The head of this division is ${input.headAgentName ?? "not named yet"}. The user decides on the Organisation page: approve, ask for changes, or reject. When they approve with "Buatkan task" checked, the activity becomes a real task of the head.`,
        visibleLine,
      ];
      return lines.join("\n");
    }
    case "revise": {
      const proposal = target.proposal;
      const lines = [
        `The user asked for changes to your proposal "${proposal.title}" (kind ${proposal.kind}). Their note: "${proposal.decisionNote ?? "-"}".`,
        companyLine,
        `Propose it again with openbot.${ORG_PROPOSE_TOOL}: companyId, kind "${proposal.kind}", previousProposalId "${proposal.id}", and the same title, body, and target fields, fixing only what the note asks. Keep what they did not ask to change.`,
        visibleLine,
      ];
      return lines.join("\n");
    }
    case "none":
      return [
        `There is nothing to propose for company "${companyId}" right now. Do nothing, and write a short message to the user only if they asked you something.`,
        `Do NOT call openbot.routine_no_update.`,
      ].join("\n");
  }
}
