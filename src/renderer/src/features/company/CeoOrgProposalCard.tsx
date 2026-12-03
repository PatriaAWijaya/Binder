import type { CompanyRow, OrgDirectionState, OrgProposalRow } from "@openbot/contracts/ipc";
import { Button, Checkbox, Select, SelectContent, SelectItem, SelectTrigger, SelectValue, Textarea } from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import { createEffect, createMemo, createSignal, createStore, For, Show } from "solid-js";
import { useAgents } from "../agents/agents-context";
import { useConversationViewScope } from "../conversation/conversation-scope";
import { modelIdWithoutProviderPrefix } from "../org-structure/org-structure-types";
import { desktopCompanyOrgPort } from "../servers/company-org-port";
import { useWindowPage } from "../window/window-page-context";
import {
  buildDivisionModelChoices,
  ceoModelPairOf,
  divisionModelChoiceLabel,
  divisionModelKey,
  splitDivisionModelKey,
} from "./division-model-choices";

/**
 * The CEO proposal card (T4, Temuan 4): after the brief is complete, the CEO analyses it and
 * proposes the structure — documents, divisions, heads, tasks — one proposal at a time, in
 * the CEO chat, with approval buttons. It renders nothing unless this is the contracted
 * CEO's chat and an analysis is proposing.
 *
 * The card reads direction state, not messages, so the analysis turn that posts into the
 * thread cannot hide it (the T3 lesson: a turn enqueue can cover the greeting card). The
 * greeting card only shows on an empty thread with no direction; this card only shows once
 * the brief is sent and the analysis runs, so the two never overlap.
 *
 * One proposal, one decision (D21), the same rule as the org page: the current proposal is
 * the first open one, a revision replaces the proposal it names, and the decision form is
 * shared. A head proposal shows its model and jobdesk, and warns when its model is the CEO
 * model (D29). A task proposal shows the "Create a task" checkbox (D22). A division
 * proposal shows the skills, apps and plugins the analysis recommended for that division,
 * and a model picker whose default is the model the CEO recommended for it (§26): the
 * approval carries the picked model, so the division is born with one.
 *
 * When the last decision empties the queue, the analysis is done and the window moves to
 * the company menu on its own (`openCompanyHome`), so the user can link a model to each
 * division there. Decisions on the org page do not navigate: that page already is the
 * company menu.
 */
export function CeoOrgProposalCard() {
  const { t, errorMessage } = useText();
  const { props } = useConversationViewScope();
  const agents = useAgents();
  const { agentList, modelOptions } = agents;
  const windowPage = useWindowPage();
  const [load, setLoad] = createStore<{
    direction: OrgDirectionState | null;
    company: CompanyRow | null;
  }>({
    direction: null,
    company: null,
  });
  const [decision, setDecision] = createStore<{
    note: string;
    createTask: boolean;
    busy: boolean;
    error: string | null;
  }>({
    note: "",
    createTask: false,
    busy: false,
    error: null,
  });
  // The analyses this card already tried to restart once: `proposeNext` is idempotent, but
  // calling it on every change event while a turn runs would queue the same turn again.
  const [recoveredFor, setRecoveredFor] = createSignal<ReadonlySet<string>>(new Set());

  const serverId = () => props.server?.id ?? null;
  const isCeoThread = createMemo(() => {
    const ceoId = agents.contractedCeoId();
    if (ceoId === null) return false;
    if (props.channel) return false;
    return props.agent?.id === ceoId;
  });

  async function refresh(id: string): Promise<OrgDirectionState | null> {
    try {
      const [direction, company] = await Promise.all([
        desktopCompanyOrgPort(id).readOrgDirection(),
        desktopCompanyOrgPort(id).read(),
      ]);
      setLoad((draft) => {
        draft.direction = direction;
        draft.company = company;
      });
      return direction;
    } catch {
      // A read that fails leaves the last good state: the card never shows a proposal it
      // did not prove.
      return null;
    }
  }

  // Every prop the effects need is read in these memos, never in the effect apply.
  // The message count is tracked too: `org_analysis` and `org_propose` record their rows
  // without emitting `company-changed`, so a turn that posts into this thread is the signal
  // that a new proposal may have landed.
  const threadState = createMemo(() => ({
    server: serverId(),
    ceoThread: isCeoThread(),
    loaded: props.loaded,
    messages: props.messages.length,
  }));
  createEffect(threadState, (state) => {
    if (state.server === null || !state.ceoThread || !state.loaded) return;
    // A done analysis never changes again: no more reads for this thread.
    if (load.direction?.analysis?.status === "done") return;
    void refresh(state.server);
  });
  createEffect(threadState, (state) => {
    if (state.server === null) return;
    const server = state.server;
    const unsubscribe = desktopCompanyOrgPort(server).onChanged(() => {
      void refresh(server);
    });
    return unsubscribe;
  });

  /** The open proposals in queue order: a revision replaces the proposal it names. */
  const openProposals = createMemo(() => {
    const state = load.direction;
    if (!state) return [];
    const superseded = new Set(
      state.proposals
        .filter((proposal) => proposal.previousProposalId !== null)
        .map((proposal) => proposal.previousProposalId),
    );
    return state.proposals.filter(
      (proposal) =>
        (proposal.status === "pending" || proposal.status === "changes_requested") && !superseded.has(proposal.id),
    );
  });
  /** The decided proposals: approved or rejected, so `changes_requested` stays open. */
  const decidedCount = createMemo(
    () =>
      load.direction?.proposals.filter((proposal) => proposal.status === "approved" || proposal.status === "rejected")
        .length ?? 0,
  );
  /**
   * The full queue size, once the analysis is known: 8 documents, then per division one
   * division, one head, and one task per activity. A revision adds a proposal past it, so
   * the count never drops below the proposals that already exist.
   */
  const totalProposals = createMemo(() => {
    const state = load.direction;
    const base = decidedCount() + openProposals().length;
    if (!state?.analysis || state.analysisDivisions.length === 0) return base;
    const planned = 8 + state.analysisDivisions.reduce((sum, division) => sum + 2 + division.activityCount, 0);
    return Math.max(planned, base);
  });
  const currentProposal = createMemo(() => openProposals()[0] ?? null);
  const analysis = createMemo(() => load.direction?.analysis ?? null);
  const analysisDivision = createMemo(() => {
    const proposal = currentProposal();
    if (!proposal || proposal.analysisDivisionId === null) return null;
    const division =
      load.direction?.analysisDivisions.find((division) => division.id === proposal.analysisDivisionId) ?? null;
    if (division === null) return null;
    // A host from before migration 75 omits the recommendation lists on the wire;
    // the card shows no recommendations instead of crashing on the missing lists.
    return {
      ...division,
      recommendedSkills: division.recommendedSkills ?? [],
      recommendedApps: division.recommendedApps ?? [],
      recommendedPlugins: division.recommendedPlugins ?? [],
    };
  });

  // The card shows only while an analysis is proposing: either its current proposal, or,
  // while the next turn runs, a waiting line. A done analysis hides it at once.
  const show = createMemo(() => {
    if (!isCeoThread() || !props.loaded) return false;
    const state = load.direction;
    if (state?.direction?.status !== "sent") return false;
    if (state.analysis?.status !== "proposing") return false;
    return true;
  });

  // A stalled flow starts again when the chat opens on it: the direction is sent, the
  // analysis proposes, and no proposal waits for a decision. The turn may have failed, or a
  // restart may have forgotten it; `proposeNext` is safe to call again, and its idempotency
  // key stops a second queue of a turn that still runs.
  const stalledState = createMemo(() => ({
    server: serverId(),
    analysisId: analysis()?.id ?? null,
    proposing: analysis()?.status === "proposing",
    open: openProposals().length,
    recovered: recoveredFor(),
  }));
  createEffect(stalledState, (state) => {
    if (state.server === null || state.analysisId === null) return;
    if (!state.proposing || state.open > 0) return;
    if (state.recovered.has(state.analysisId)) return;
    const server = state.server;
    const analysisId = state.analysisId;
    setRecoveredFor((current) => new Set(current).add(analysisId));
    void (async () => {
      try {
        const { enqueued } = await desktopCompanyOrgPort(server).proposeNextOrgDirection();
        if (enqueued) await refresh(server);
      } catch {
        // A stalled flow stays stalled: the card shows the waiting line, and the org page
        // starts it again.
      }
    })();
  });

  const sameModelAsCeo = () => {
    const proposal = currentProposal();
    const company = load.company;
    return (
      proposal !== null &&
      proposal.kind === "head" &&
      proposal.targetProvider !== null &&
      company !== null &&
      proposal.targetProvider === company.ceoProvider &&
      proposal.targetModel === company.ceoModel
    );
  };

  /** The model the CEO recommended for a division proposal, or null when it has none. */
  const recommendedModelKey = (proposal: OrgProposalRow | null): string | null => {
    if (proposal === null || proposal.kind !== "division") return null;
    if (proposal.targetProvider === null || proposal.targetModel === null) return null;
    return divisionModelKey(proposal.targetProvider, proposal.targetModel);
  };
  /**
   * The model the user picked for the division proposal in front, keyed by proposal id so
   * a refresh never resets a pick already made; a proposal with no pick uses its
   * recommendation, so the picker always opens on the recommended model.
   */
  const [proposalModel, setProposalModel] = createSignal<{ proposalId: string; key: string | null }>({
    proposalId: "",
    key: null,
  });
  const selectedModelKey = (): string | null => {
    const proposal = currentProposal();
    if (proposal === null || proposal.kind !== "division") return null;
    const saved = proposalModel();
    return saved.proposalId === proposal.id ? saved.key : recommendedModelKey(proposal);
  };
  const selectedModel = (): { provider: string; model: string } | null => {
    const key = selectedModelKey();
    return key === null ? null : splitDivisionModelKey(key);
  };
  /** The models a division can take: the same list the dashboard offers. The CEO
   * model never offers (D29 §42). */
  const modelChoices = createMemo(() =>
    buildDivisionModelChoices({
      modelOptions: modelOptions(),
      agents: agentList(),
      divisions: [],
      ceoModel: ceoModelPairOf(load.company),
    }),
  );
  /** True when the model picked for a division proposal is the CEO model (D29 §42):
   * the recommendation can still name it, since the picker only filters the list. */
  const selectedDivisionModelSameAsCeo = () => {
    const selected = selectedModel();
    const company = load.company;
    return (
      selected !== null &&
      company !== null &&
      selected.provider === company.ceoProvider &&
      selected.model === company.ceoModel
    );
  };

  /**
   * Decides one proposal (D21: one proposal, one decision), then queues the next one. A
   * task proposal creates a real task only when the user checked "Create a task" (D22).
   * A division approval carries the picked model (§26), so the division is born with it;
   * without a model the approval stays disabled, so the backend never has to refuse it.
   * When the re-read shows the analysis done, the queue is empty, so the window moves to
   * the company menu on its own, to link a model to each division.
   */
  async function decideProposal(
    proposal: OrgProposalRow,
    choice: "approved" | "changes_requested" | "rejected",
  ): Promise<void> {
    const id = serverId();
    if (decision.busy || id === null) return;
    setDecision((draft) => {
      draft.busy = true;
      draft.error = null;
    });
    try {
      const model = selectedModel();
      await desktopCompanyOrgPort(id).decideOrgProposal({
        proposalId: proposal.id,
        decision: choice,
        note: decision.note.trim() === "" ? null : decision.note.trim(),
        ...(proposal.kind === "task" ? { createTask: decision.createTask } : {}),
        ...(proposal.kind === "division" && choice === "approved" && model !== null
          ? { modelProvider: model.provider, modelModel: model.model }
          : {}),
      });
      setDecision((draft) => {
        draft.note = "";
        draft.createTask = false;
      });
      await refresh(id);
      await desktopCompanyOrgPort(id).proposeNextOrgDirection();
      const state = await refresh(id);
      if (state?.analysis?.status === "done") windowPage.openCompanyHome();
    } catch (caught: unknown) {
      setDecision((draft) => {
        draft.error = errorMessage(caught, t("orgStructure.directionActionFailed"));
      });
    } finally {
      setDecision((draft) => {
        draft.busy = false;
      });
    }
  }

  return (
    <Show when={show()}>
      <section class="ceo-org-proposal-card" aria-label={t("company.ceoProposal.title")}>
        <div class="ceo-org-proposal-title-row">
          <h2 class="ceo-org-proposal-title">{t("company.ceoProposal.title")}</h2>
          <Show when={currentProposal() !== null}>
            <p class="ceo-org-proposal-progress">
              {t("company.ceoProposal.progress", {
                current: decidedCount() + 1,
                total: totalProposals(),
              })}
            </p>
          </Show>
        </div>
        <Show
          when={currentProposal()}
          fallback={<p class="ceo-org-proposal-waiting">{t("company.ceoProposal.waiting")}</p>}
        >
          {(proposal) => (
            <>
              <h3 dir="auto">{proposal().title}</h3>
              <p dir="auto">{proposal().body}</p>
              <Show when={proposal().kind === "head"}>
                <dl class="ceo-org-proposal-detail-list">
                  <div>
                    <dt>{t("orgStructure.modelTitle")}</dt>
                    <dd>
                      {proposal().targetProvider === null
                        ? (proposal().targetModel ?? "—")
                        : `${proposal().targetProvider}/${modelIdWithoutProviderPrefix(proposal().targetProvider, proposal().targetModel ?? "")}`}
                    </dd>
                  </div>
                  <Show when={proposal().jobdesk !== null}>
                    <div>
                      <dt>{t("orgStructure.proposalJobdesk")}</dt>
                      <dd dir="auto">{proposal().jobdesk}</dd>
                    </div>
                  </Show>
                </dl>
                <Show when={sameModelAsCeo()}>
                  <p class="ceo-org-proposal-warning">{t("orgStructure.headModelSameAsCeo")}</p>
                </Show>
              </Show>
              <Show when={proposal().kind === "division"}>
                <Show when={analysisDivision()}>
                  {(division) => (
                    <dl class="ceo-org-proposal-detail-list">
                      <Show when={division().recommendedSkills.length > 0}>
                        <div>
                          <dt>{t("company.ceoProposal.recommendedSkills")}</dt>
                          <dd>
                            <For each={division().recommendedSkills}>{(skill) => <span>{skill}</span>}</For>
                          </dd>
                        </div>
                      </Show>
                      <Show when={division().recommendedApps.length > 0}>
                        <div>
                          <dt>{t("company.ceoProposal.recommendedApps")}</dt>
                          <dd>
                            <For each={division().recommendedApps}>{(app) => <span>{app}</span>}</For>
                          </dd>
                        </div>
                      </Show>
                      <Show when={division().recommendedPlugins.length > 0}>
                        <div>
                          <dt>{t("company.ceoProposal.recommendedPlugins")}</dt>
                          <dd>
                            <For each={division().recommendedPlugins}>{(plugin) => <span>{plugin}</span>}</For>
                          </dd>
                        </div>
                      </Show>
                    </dl>
                  )}
                </Show>
                <div class="ceo-org-proposal-model-picker">
                  <label class="ceo-org-proposal-model-label" for="ceo-org-proposal-model">
                    {t("orgStructure.proposalModelLabel")}
                  </label>
                  <Select<string>
                    options={modelChoices().map((choice) => choice.key)}
                    value={selectedModelKey()}
                    disabled={decision.busy}
                    onChange={(key) => {
                      setProposalModel({ proposalId: proposal().id, key: key ?? null });
                    }}
                    itemComponent={(selectProps) => (
                      <SelectItem item={selectProps.item}>
                        {divisionModelChoiceLabel(modelChoices(), selectProps.item.rawValue)}
                      </SelectItem>
                    )}
                  >
                    <SelectTrigger id="ceo-org-proposal-model" aria-label={t("orgStructure.proposalModelLabel")}>
                      <SelectValue<string>>
                        {(state) => {
                          const value = state.selectedOption();
                          return value
                            ? divisionModelChoiceLabel(modelChoices(), value)
                            : t("company.divisionModel.noModel");
                        }}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent />
                  </Select>
                  <Show when={selectedModelKey() === null}>
                    <p class="ceo-org-proposal-warning" role="status">
                      {t("orgStructure.proposalModelRequired")}
                    </p>
                  </Show>
                  <Show when={selectedDivisionModelSameAsCeo()}>
                    <p class="ceo-org-proposal-warning" role="status">
                      {t("orgStructure.headModelSameAsCeo")}
                    </p>
                  </Show>
                </div>
              </Show>
              <label class="ceo-org-proposal-note-label">
                {t("orgStructure.proposalNote")}
                <Textarea
                  value={decision.note}
                  placeholder={t("orgStructure.proposalNotePlaceholder")}
                  disabled={decision.busy}
                  onInput={(event) => {
                    setDecision((draft) => {
                      draft.note = event.currentTarget.value;
                    });
                  }}
                />
              </label>
              <Show when={proposal().kind === "task"}>
                <label class="ceo-org-proposal-checkbox" for="ceo-org-proposal-create-task">
                  <Checkbox
                    id="ceo-org-proposal-create-task"
                    checked={decision.createTask}
                    disabled={decision.busy}
                    onChange={(event) => {
                      setDecision((draft) => {
                        draft.createTask = event.currentTarget.checked;
                      });
                    }}
                  />
                  {t("orgStructure.proposalCreateTask")}
                </label>
              </Show>
              <div class="ceo-org-proposal-decision-buttons">
                <Button
                  type="button"
                  disabled={
                    decision.busy ||
                    (proposal().kind === "division" &&
                      (selectedModelKey() === null || selectedDivisionModelSameAsCeo()))
                  }
                  onClick={() => void decideProposal(proposal(), "approved")}
                >
                  {t("orgStructure.proposalApprove")}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  disabled={decision.busy}
                  onClick={() => void decideProposal(proposal(), "changes_requested")}
                >
                  {t("orgStructure.proposalChanges")}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  disabled={decision.busy}
                  onClick={() => void decideProposal(proposal(), "rejected")}
                >
                  {t("orgStructure.proposalReject")}
                </Button>
              </div>
            </>
          )}
        </Show>
        <Show when={decision.error !== null}>
          <p class="ceo-org-proposal-error" role="alert">
            {decision.error}
          </p>
        </Show>
      </section>
    </Show>
  );
}
