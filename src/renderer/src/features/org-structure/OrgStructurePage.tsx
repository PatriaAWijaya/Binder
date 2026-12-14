import { providerDisplayName } from "@openbot/contracts/agent-providers";
import type {
  AgentTask,
  CompanyDivisionRow,
  CompanyMemberRow,
  CompanyOrg,
  CompanyRow,
  CompanyTeamRow,
  OrgDirectionState,
  OrgProposalRow,
  ServerAuditEntry,
} from "@openbot/contracts/ipc";
import { analyticsRange } from "@openbot/contracts/ipc";
import { SERVER_AUDIT_CAPABILITY } from "@openbot/contracts/team-protocol/server-audit-v1";
import type { AppTextKey } from "@openbot/i18n";
import {
  Button,
  Check,
  Checkbox,
  Crown,
  Input,
  LoaderCircle,
  Minus,
  NativeSelect,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea,
  X,
} from "@openbot/ui";
import { AgentAvatar } from "@openbot/ui/features/agents/AgentAvatar";
import { PageHeader } from "@openbot/ui/features/window/PageHeader";
import { WorkflowZoomMenu } from "@openbot/ui/features/workflows/WorkflowZoomMenu";
import { useText } from "@openbot/ui/text";
import { createEffect, createMemo, createSignal, createStore, For, Show } from "solid-js";
import { useNavigation } from "../../navigation";
import { agentTasksPort } from "../agent-tasks/agent-tasks-port";
import { useAgentActions } from "../agents/agent-actions";
import { createAgentActivity } from "../agents/agent-activity";
import { useAgents } from "../agents/agents-context";
import { useCompany } from "../company/company-context";
import {
  buildDivisionModelChoices,
  ceoModelPairOf,
  divisionModelChoiceLabel,
  divisionModelKey,
  splitDivisionModelKey,
} from "../company/division-model-choices";
import { desktopCompanyOrgPort } from "../servers/company-org-port";
import { serverCanAdminister, serverRoleCanAdminister } from "../servers/server-capabilities";
import {
  buildOrgForest,
  layoutOrgForest,
  ORG_CARD_HEIGHT,
  ORG_CARD_WIDTH,
  type OrgForestNode,
  orgChartEdgePath,
} from "../servers/server-org-chart";
import { useServers } from "../servers/servers-context";
import { useUsage } from "../usage/usage-context";
import { usagePort } from "../usage/usage-port";
import { createPageHeaderFrame } from "../window/page-header-frame";
import { useWindowPage } from "../window/window-page-context";
import { type OrgMemberDisplay, OrgStructureNodeDetail } from "./OrgStructureNodeDetail";
import {
  buildOrgStructure,
  modelIdWithoutProviderPrefix,
  type OrgNodeTypeFilter,
  type OrgStructureNode,
  type OrgTaskFilter,
  taskSummaryTone,
  visibleOrgNodes,
} from "./org-structure-types";

/** The camera limits of the canvas, as the U2 org graph uses them. */
const CAMERA_MIN_SCALE = 0.2;
const CAMERA_MAX_SCALE = 2;

/** The newest tasks the page loads per agent are all of them: the counts must match the Tasks page. */
interface OrgStructureLoad {
  company: CompanyRow | null;
  org: CompanyOrg | null;
  divisions: CompanyDivisionRow[];
  teams: CompanyTeamRow[];
  members: CompanyMemberRow[];
  audit: ServerAuditEntry[] | null;
  auditUnavailable: boolean;
  loaded: boolean;
}

const TASK_TONE_LABELS = {
  failed: "orgStructure.taskFailed",
  running: "orgStructure.taskRunning",
  completed: "orgStructure.taskCompleted",
  none: "orgStructure.taskNone",
} as const satisfies Record<ReturnType<typeof taskSummaryTone>, AppTextKey>;

/**
 * The shape beside the status dot of a node card: the dot alone is colour only, so the icon
 * names the status by shape too (cross for failed, loader for running, check for completed,
 * dash for none). The legend names the same four tones in words.
 */
const TASK_TONE_ICONS = {
  failed: X,
  running: LoaderCircle,
  completed: Check,
  none: Minus,
} as const;

/**
 * The organisation structure of one company (O1): a read-only diagram from the data BINDER
 * already has. The contracted CEO is the root, divisions hang under the CEO, and agents hang
 * under their division, the agent they report to, or the CEO. The right panel shows the
 * proposals that wait for approval (empty in O1: proposals are O2/O3) or the detail of the
 * node that was clicked. Filters only hide the view, never the data.
 */
export function OrgStructurePage(props: { serverId: string }) {
  const text = useText();
  const { t, errorMessage } = text;
  const windowPage = useWindowPage();
  const usage = useUsage();
  const { selectedCompany } = useCompany();
  const { activeServer, localServerHidden } = useServers();
  /** The host hides by default (D30-D34): the page title must not name it. */
  const hostHidden = () => localServerHidden() && selectedCompany()?.kind === "local";
  const { agentList, modelOptions, setActiveAgentId, setAgentSetupOpen, setSettingsRequest } = useAgents();
  const { deleteAgent } = useAgentActions();
  const { selectAgent } = useNavigation();
  const { agentStates } = createAgentActivity();
  const headerFrame = createPageHeaderFrame();

  const [load, setLoad] = createStore<OrgStructureLoad>({
    company: null,
    org: null,
    divisions: [],
    teams: [],
    members: [],
    audit: null,
    auditUnavailable: false,
    loaded: false,
  });
  const [tasksByAgent, setTasksByAgent] = createSignal<ReadonlyMap<string, readonly AgentTask[]>>(new Map());
  const [monthCostByAgent, setMonthCostByAgent] = createSignal<ReadonlyMap<string, number | null>>(new Map());
  const [loadError, setLoadError] = createSignal<string | null>(null);
  /** The direction state (O2/O3): the interview, the summary, the analysis, the proposals. */
  const [direction, setDirection] = createSignal<OrgDirectionState | null>(null);
  const [directionError, setDirectionError] = createSignal<string | null>(null);
  /** The decision draft of the proposal in front: one note, one task checkbox, one busy flag. */
  const [decision, setDecision] = createStore({ note: "", createTask: false, busy: false });
  /** The proposal the panel shows in front, or null for the first open one. */
  const [currentProposalId, setCurrentProposalId] = createSignal<string | null>(null);

  const [filters, setFilters] = createStore<{ query: string; type: OrgNodeTypeFilter; status: OrgTaskFilter }>({
    query: "",
    type: "all",
    status: "all",
  });
  const [viewState, setViewState] = createStore<{ view: "tree" | "list"; legendOpen: boolean; minimapOpen: boolean }>({
    view: "tree",
    legendOpen: false,
    minimapOpen: true,
  });
  const [panel, setPanel] = createStore<{ selectedId: string | null; open: boolean }>({ selectedId: null, open: true });
  const [camera, setCamera] = createStore({ scale: 1, x: 0, y: 0 });
  const [fittedServer, setFittedServer] = createSignal<string | null>(null);

  const serverId = () => props.serverId;
  const agentIds = () => agentList().map((agent) => agent.id);
  let generation = 0;
  let viewport: HTMLDivElement | undefined;
  let drag: {
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    moved: boolean;
  } | null = null;

  /** Reads every O1 source for one company. A source that fails leaves its section honest, never invented. */
  async function loadOrgStructure(id: string, ids: readonly string[]): Promise<void> {
    const request = ++generation;
    const monthDays = new Date().getDate();
    const [company, org, divisions, teams, members, taskLists, monthCosts, audit, directionState] = await Promise.all([
      desktopCompanyOrgPort(id)
        .read()
        .catch(() => null),
      desktopCompanyOrgPort(id)
        .org()
        .catch(() => null),
      desktopCompanyOrgPort(id)
        .divisions()
        .then((list) => list.divisions)
        .catch((): CompanyDivisionRow[] => []),
      desktopCompanyOrgPort(id)
        .teams()
        .then((list) => list.teams)
        .catch((): CompanyTeamRow[] => []),
      desktopCompanyOrgPort(id)
        .members()
        .then((list) => list.members)
        .catch((): CompanyMemberRow[] => []),
      Promise.all(
        ids.map((agentId) =>
          agentTasksPort(id)
            .listTasks(agentId)
            .then((snapshot) => [agentId, snapshot.tasks] as const)
            .catch((): readonly [string, readonly AgentTask[]] => [agentId, []]),
        ),
      ).then((entries) => new Map<string, readonly AgentTask[]>(entries)),
      Promise.all(
        ids.map((agentId) =>
          usagePort()
            .agent.getHostAnalytics(analyticsRange(agentId, monthDays), id)
            .then((report) => [agentId, report?.totals.estimatedCostUsd ?? null] as const)
            .catch(() => [agentId, null] as const),
        ),
      ).then((entries) => new Map(entries)),
      (async () => {
        const server = activeServer();
        if (!server || !serverCanAdminister(server, SERVER_AUDIT_CAPABILITY))
          return { entries: null, unavailable: true };
        try {
          const log = await window.openbot.hostAdmin.getAuditLog(id);
          return { entries: log.entries, unavailable: false };
        } catch {
          return { entries: null, unavailable: false };
        }
      })(),
      desktopCompanyOrgPort(id)
        .readOrgDirection()
        .catch(() => null),
    ]);
    if (request !== generation) return;
    setLoad((draft) => {
      draft.company = company;
      draft.org = org;
      draft.divisions = divisions;
      draft.teams = teams;
      draft.members = members;
      draft.audit = audit.entries;
      draft.auditUnavailable = audit.unavailable;
      draft.loaded = true;
    });
    setTasksByAgent(taskLists);
    setMonthCostByAgent(monthCosts);
    setLoadError(null);
    if (directionState) {
      setDirection(directionState);
      void recoverStalledDirection(id, directionState);
    }
  }

  /**
   * Starts the queue again when it stalled: the direction is sent, the analysis proposes, and
   * no proposal waits for a decision. The turn may have failed, or a restart may have
   * forgotten it; `proposeNext` is safe to call again, and its idempotency key stops a second
   * queue of a turn that still runs.
   */
  async function recoverStalledDirection(id: string, state: OrgDirectionState): Promise<void> {
    const analysis = state.analysis;
    if (!analysis || state.direction?.status !== "sent" || analysis.status !== "proposing") return;
    const open = state.proposals.some(
      (proposal) =>
        proposal.analysisId === analysis.id &&
        (proposal.status === "pending" || proposal.status === "changes_requested"),
    );
    if (open) return;
    try {
      const { enqueued } = await desktopCompanyOrgPort(id).proposeNextOrgDirection();
      if (enqueued) setDirection(await desktopCompanyOrgPort(id).readOrgDirection());
    } catch {
      // A stalled flow stays stalled: the page shows the state, and the user starts it again.
    }
  }

  createEffect(
    () => ({ id: serverId(), agents: agentIds() }),
    ({ id, agents }) => {
      setLoad((draft) => {
        draft.loaded = false;
      });
      void loadOrgStructure(id, agents).catch((caught: unknown) => {
        setLoadError(errorMessage(caught, t("company.dashboard.sectionUnavailable")));
      });
    },
  );

  // Company changes from any device reload the chart — including the proposals the CEO makes.
  createEffect(
    () => ({ id: serverId(), agents: agentIds() }),
    ({ id, agents }) => {
      const unsubscribe = desktopCompanyOrgPort(id).onChanged(() => {
        void loadOrgStructure(id, agents).catch(() => {
          // A reload that fails keeps the last good chart: the error line stays as it was.
        });
      });
      return unsubscribe;
    },
  );

  const model = createMemo(() => {
    if (!load.loaded || !load.company || !load.org) return null;
    return buildOrgStructure({
      company: load.company,
      org: load.org,
      divisions: load.divisions,
      members: load.members,
      agents: agentList(),
      tasksByAgent: tasksByAgent(),
      proposals: direction()?.proposals ?? [],
    });
  });
  const visibleNodes = createMemo(() => {
    const built = model();
    if (!built) return [];
    return visibleOrgNodes(built.nodes, { query: filters.query, type: filters.type, status: filters.status });
  });
  // A tap on a node of the company workflow opens this page with that node
  // selected (T1). The request waits until the org loads, then it is taken
  // once, whether or not the node is still there.
  createEffect(
    () => ({ request: usage.orgNodeRequest(), loaded: model() !== null, nodes: model()?.nodes ?? [] }),
    ({ request, loaded, nodes }) => {
      if (!request || request.serverId !== serverId() || !loaded) return;
      usage.takeOrgNodeRequest();
      const node = nodes.find((candidate) => candidate.id === request.nodeId);
      if (node) selectNode(node);
    },
  );
  const forest = createMemo(() =>
    buildOrgForest(
      visibleNodes(),
      (node) => node.id,
      (node) => node.parentId,
    ),
  );
  const layout = createMemo(() => layoutOrgForest(forest(), (node) => node.id));

  /** The open proposals in queue order: a revision replaces the proposal it names. */
  const openProposals = createMemo(() => {
    const state = direction();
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
  /** The proposal the panel shows in front: the chosen one, else the first open one. */
  const currentProposal = createMemo(() => {
    const open = openProposals();
    const selected = currentProposalId();
    return open.find((proposal) => proposal.id === selected) ?? open[0] ?? null;
  });
  /** The decided proposals, newest first. */
  const decidedProposals = createMemo(() => {
    const state = direction();
    if (!state) return [];
    return state.proposals
      .filter((proposal) => proposal.status !== "pending" && proposal.status !== "changes_requested")
      .toSorted((a, b) => b.proposedAt.localeCompare(a.proposedAt));
  });
  const answeredCount = createMemo(
    () => direction()?.questions.filter((question) => question.status === "answered").length ?? 0,
  );
  /** The approved direction documents, shown as cards on the CEO node. */
  const approvedDocuments = createMemo(() => {
    const state = direction();
    if (!state) return [];
    const documentKinds = ["vision", "mission", "core_values", "bylaws", "budget", "goals", "kpi", "okr"];
    return state.proposals.filter(
      (proposal) => proposal.status === "approved" && documentKinds.includes(proposal.kind),
    );
  });
  /** The proposal a selected pending node waits on, or null. */
  const selectedProposal = createMemo(() => {
    const node = selectedNode();
    if (!node || node.proposalId === null) return null;
    return direction()?.proposals.find((proposal) => proposal.id === node.proposalId) ?? null;
  });

  /**
   * Starts (or resumes) the CEO interview, then opens the CEO chat where the questions live.
   * Repeat clicks are safe: the backend resumes the open direction, and the delivery dedups.
   */
  async function startInterview(): Promise<void> {
    const ceo = model()?.ceo;
    if (!ceo?.agentId) return;
    setDirectionError(null);
    try {
      setDirection(await desktopCompanyOrgPort(serverId()).startOrgDirection());
    } catch (caught: unknown) {
      setDirectionError(errorMessage(caught, t("orgStructure.directionActionFailed")));
      return;
    }
    openCeoChat();
  }

  /** Approves the CEO summary, then queues the analysis. */
  async function approveSummary(): Promise<void> {
    if (decision.busy) return;
    setDecision((draft) => {
      draft.busy = true;
    });
    setDirectionError(null);
    try {
      setDirection(await desktopCompanyOrgPort(serverId()).approveOrgDirection());
      await desktopCompanyOrgPort(serverId()).proposeNextOrgDirection();
      setDirection(await desktopCompanyOrgPort(serverId()).readOrgDirection());
    } catch (caught: unknown) {
      setDirectionError(errorMessage(caught, t("orgStructure.directionActionFailed")));
    } finally {
      setDecision((draft) => {
        draft.busy = false;
      });
    }
  }

  /**
   * Decides one proposal (D21: one proposal, one decision), then queues the next one.
   * A task proposal creates a real task only when the user checked "Create a task" (D22).
   * A division approval carries the picked model (§26), so the division is born with it;
   * without a model the approval stays disabled, so the backend never has to refuse it.
   */
  async function decideProposal(
    proposal: OrgProposalRow,
    decisionChoice: "approved" | "changes_requested" | "rejected",
    model?: { provider: string; model: string } | null,
  ): Promise<void> {
    if (decision.busy) return;
    setDecision((draft) => {
      draft.busy = true;
    });
    setDirectionError(null);
    try {
      await desktopCompanyOrgPort(serverId()).decideOrgProposal({
        proposalId: proposal.id,
        decision: decisionChoice,
        note: decision.note.trim() === "" ? null : decision.note.trim(),
        ...(proposal.kind === "task" ? { createTask: decision.createTask } : {}),
        ...(proposal.kind === "division" && decisionChoice === "approved" && model
          ? { modelProvider: model.provider, modelModel: model.model }
          : {}),
      });
      setDecision((draft) => {
        draft.note = "";
        draft.createTask = false;
      });
      setDirection(await desktopCompanyOrgPort(serverId()).readOrgDirection());
      await desktopCompanyOrgPort(serverId()).proposeNextOrgDirection();
      setDirection(await desktopCompanyOrgPort(serverId()).readOrgDirection());
    } catch (caught: unknown) {
      setDirectionError(errorMessage(caught, t("orgStructure.directionActionFailed")));
    } finally {
      setDecision((draft) => {
        draft.busy = false;
      });
    }
  }

  const selectedNode = () => {
    const id = panel.selectedId;
    if (id === null) return null;
    return model()?.nodes.find((node) => node.id === id) ?? null;
  };
  const teamById = createMemo(() => new Map(load.teams.map((team) => [team.id, team] as const)));
  const divisionById = createMemo(() => new Map(load.divisions.map((division) => [division.id, division] as const)));
  const divisionCount = createMemo(() => model()?.nodes.filter((node) => node.kind === "division").length ?? 0);
  /** The list view order: the forest walked depth first, with each depth for its indent. */
  const listNodes = createMemo(() => {
    const rows: { node: OrgStructureNode; depth: number }[] = [];
    const walk = (entries: readonly OrgForestNode<OrgStructureNode>[], depth: number): void => {
      for (const entry of entries) {
        rows.push({ node: entry.node, depth });
        walk(entry.children, depth + 1);
      }
    };
    walk(forest(), 0);
    return rows;
  });
  const humanNameById = createMemo(
    () => new Map((load.org?.humans ?? []).map((human) => [human.memberId, human.name] as const)),
  );

  /** Fits the diagram into its viewport once per company, never zooming past 1. */
  function fitToScreen(): void {
    const element = viewport;
    if (!element) return;
    const size = layout();
    const scale = Math.min(1, Math.max(CAMERA_MIN_SCALE, (element.clientWidth - 32) / size.width));
    setCamera((draft) => {
      draft.scale = scale;
      draft.x = Math.max(0, (element.clientWidth - size.width * scale) / 2);
      draft.y = 16;
    });
  }

  createEffect(
    () => ({ id: serverId(), width: layout().width }),
    ({ id }) => {
      if (fittedServer() === id || !viewport) return;
      setFittedServer(id);
      fitToScreen();
    },
  );

  function zoomBy(action: "in" | "out" | "reset" | "fit"): void {
    if (action === "fit") {
      fitToScreen();
      return;
    }
    setCamera((draft) => {
      if (action === "reset") {
        draft.scale = 1;
        draft.x = 0;
        draft.y = 0;
      } else {
        draft.scale = Math.min(
          CAMERA_MAX_SCALE,
          Math.max(CAMERA_MIN_SCALE, draft.scale * (action === "in" ? 1.25 : 0.8)),
        );
      }
    });
  }

  /** Starts a canvas drag from the background, never from a node button or a control. */
  function onCanvasPointerDown(event: PointerEvent): void {
    if (event.button !== 0) return;
    if (event.target instanceof HTMLElement && event.target.closest("button, a, input, select")) return;
    drag = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originX: camera.x,
      originY: camera.y,
      moved: false,
    };
    if (event.currentTarget instanceof HTMLElement) event.currentTarget.setPointerCapture(event.pointerId);
  }

  function onCanvasPointerMove(event: PointerEvent): void {
    if (!drag || event.pointerId !== drag.pointerId) return;
    const current = drag;
    if (Math.abs(event.clientX - current.startX) + Math.abs(event.clientY - current.startY) > 4) current.moved = true;
    setCamera((draft) => {
      draft.x = current.originX + (event.clientX - current.startX);
      draft.y = current.originY + (event.clientY - current.startY);
    });
  }

  function onCanvasPointerUp(event: PointerEvent): void {
    if (!drag || event.pointerId !== drag.pointerId) return;
    // A click on empty canvas (not a drag) returns the panel to the proposals list.
    if (!drag.moved) {
      setPanel((draft) => {
        draft.selectedId = null;
        draft.open = true;
      });
    }
    drag = null;
  }

  function onCanvasWheel(event: WheelEvent): void {
    event.preventDefault();
    if (event.ctrlKey || event.metaKey) {
      const factor = event.deltaY < 0 ? 1.1 : 0.9;
      setCamera((draft) => {
        draft.scale = Math.min(CAMERA_MAX_SCALE, Math.max(CAMERA_MIN_SCALE, draft.scale * factor));
      });
      return;
    }
    setCamera((draft) => {
      draft.x -= event.deltaX;
      draft.y -= event.deltaY;
    });
  }

  /** Reads a select value as a node type filter: anything unknown reads as "all". */
  function toTypeFilter(value: string): OrgNodeTypeFilter {
    return value === "agents" || value === "divisions" ? value : "all";
  }

  /** Reads a select value as a task status filter: anything unknown reads as "all". */
  function toTaskFilter(value: string): OrgTaskFilter {
    return value === "running" || value === "failed" || value === "completed" ? value : "all";
  }

  /** The minimap geometry: the nodes and the view, scaled into a 200 by 128 box. */
  const minimap = createMemo(() => {
    const size = layout();
    const view = {
      x: -camera.x / camera.scale,
      y: -camera.y / camera.scale,
      width: (viewport?.clientWidth ?? 0) / camera.scale,
      height: (viewport?.clientHeight ?? 0) / camera.scale,
    };
    const boxes = [
      ...[...size.positions.entries()].map(([id, position]) => ({
        id,
        x: position.x,
        y: position.y,
        width: ORG_CARD_WIDTH,
        height: ORG_CARD_HEIGHT,
      })),
      { id: "view", ...view },
    ];
    const left = Math.min(...boxes.map((box) => box.x));
    const top = Math.min(...boxes.map((box) => box.y));
    const right = Math.max(...boxes.map((box) => box.x + box.width));
    const bottom = Math.max(...boxes.map((box) => box.y + box.height));
    const room = { width: 200 - 16, height: 128 - 16 };
    const scale = Math.min(room.width / Math.max(1, right - left), room.height / Math.max(1, bottom - top));
    const offset = {
      x: 8 + (room.width - (right - left) * scale) / 2,
      y: 8 + (room.height - (bottom - top) * scale) / 2,
    };
    const place = (box: { x: number; y: number; width: number; height: number }) => ({
      x: offset.x + (box.x - left) * scale,
      y: offset.y + (box.y - top) * scale,
      width: box.width * scale,
      height: box.height * scale,
    });
    return {
      nodes: [...size.positions.entries()].map(([id, position]) => ({
        id,
        ...place({ x: position.x, y: position.y, width: ORG_CARD_WIDTH, height: ORG_CARD_HEIGHT }),
      })),
      view: place(view),
      toWorld: (point: { x: number; y: number }) => ({
        x: left + (point.x - offset.x) / scale,
        y: top + (point.y - offset.y) / scale,
      }),
    };
  });

  function panMinimap(event: PointerEvent & { currentTarget: SVGSVGElement }): void {
    const element = viewport;
    if (!element) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const world = minimap().toWorld({ x: event.clientX - rect.left, y: event.clientY - rect.top });
    setCamera((draft) => {
      draft.x = element.clientWidth / 2 - world.x * draft.scale;
      draft.y = element.clientHeight / 2 - world.y * draft.scale;
    });
  }

  // Opening a chat leaves the first-agent sheet behind: the sheet is the form for
  // creating the first agent, not the chat, so it closes here (T3 follow-up 1).
  function openCeoChat(): void {
    const ceo = model()?.ceo;
    if (!ceo?.agentId) return;
    setActiveAgentId(ceo.agentId);
    setAgentSetupOpen(false);
    windowPage.showAgents();
  }

  function openChat(agentId: string): void {
    setActiveAgentId(agentId);
    setAgentSetupOpen(false);
    windowPage.showAgents();
  }

  /**
   * Opens an agent's chat with its settings panel (D5): the panel only opens for the
   * agent whose chat is active, so the agent is selected first. False when the chat opens
   * in another window, where the panel cannot follow.
   */
  function openAgentSettings(agentId: string): void {
    if (!selectAgent(agentId)) return;
    setSettingsRequest({ agentId, nonce: Date.now() });
  }

  /** True while the agent of an org node works now (T5). */
  function nodeWorking(node: OrgStructureNode): boolean {
    return node.kind === "agent" && node.agentId !== null && agentStates()[node.agentId]?.kind === "working";
  }

  function selectNode(node: OrgStructureNode): void {
    setPanel((draft) => {
      draft.selectedId = node.id;
      draft.open = true;
    });
  }

  function membersOfDivision(divisionId: string): OrgMemberDisplay[] {
    return (
      load.members
        // D29 (§42): the CEO leads the company, never a division of it, so a CEO row
        // never lists under a division tab even when the row carries a division.
        .filter((row) => row.divisionId === divisionId && row.status !== "archived" && row.orgRole !== "ceo")
        .map((row) => ({
          id: row.principalId,
          name:
            row.principalType === "agent"
              ? (agentList().find((agent) => agent.id === row.principalId)?.name ?? row.principalId)
              : (humanNameById().get(row.principalId) ?? row.principalId),
          principalType: row.principalType,
          orgRole: row.orgRole,
          jobdesk: row.jobdesk,
        }))
    );
  }

  /** The label of a decided proposal: approved, changes requested, or rejected. */
  function decisionLabel(status: OrgProposalRow["status"]): string {
    if (status === "approved") return t("orgStructure.proposalDecisionApproved");
    if (status === "changes_requested") return t("orgStructure.proposalDecisionChanges");
    if (status === "rejected") return t("orgStructure.proposalDecisionRejected");
    return status;
  }

  /**
   * One proposal with its decision form (D21: one proposal, one decision). A head proposal
   * shows its model and jobdesk, and warns when its model is the CEO model (D29). A task
   * proposal shows the "Create a task" checkbox (D22): only a checked approval makes a task.
   * A division proposal shows a model picker whose default is the model the CEO recommended
   * for it (§26): the approval carries the picked model, so the division is born with one.
   */
  function ProposalCard(props: { proposal: OrgProposalRow; company: CompanyRow | null }) {
    const proposal = () => props.proposal;
    /** The model the CEO recommended for a division proposal, or null when it has none. */
    const recommendedModelKey = (candidate: OrgProposalRow | null): string | null => {
      if (candidate === null || candidate.kind !== "division") return null;
      if (candidate.targetProvider === null || candidate.targetModel === null) return null;
      return divisionModelKey(candidate.targetProvider, candidate.targetModel);
    };
    /**
     * The model the user picked for this proposal, keyed by proposal id so a refresh never
     * resets a pick already made; a proposal with no pick uses its recommendation.
     */
    const [proposalModel, setProposalModel] = createSignal<{ proposalId: string; key: string | null }>({
      proposalId: "",
      key: null,
    });
    const selectedModelKey = (): string | null => {
      const current = proposal();
      if (current.kind !== "division") return null;
      const saved = proposalModel();
      return saved.proposalId === current.id ? saved.key : recommendedModelKey(current);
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
        divisions: load.divisions,
        ceoModel: ceoModelPairOf(props.company),
      }),
    );
    const sameModelAsCeo = () =>
      proposal().kind === "head" &&
      proposal().targetProvider !== null &&
      props.company !== null &&
      proposal().targetProvider === props.company.ceoProvider &&
      proposal().targetModel === props.company.ceoModel;
    /** True when the model picked for a division proposal is the CEO model (D29 §42):
     * the recommendation can still name it, since the picker only filters the list. */
    const selectedDivisionModelSameAsCeo = () => {
      const selected = selectedModel();
      return (
        proposal().kind === "division" &&
        selected !== null &&
        props.company !== null &&
        selected.provider === props.company.ceoProvider &&
        selected.model === props.company.ceoModel
      );
    };
    return (
      <div class="org-structure-proposal">
        <h3 dir="auto">{proposal().title}</h3>
        <p dir="auto">{proposal().body}</p>
        <Show when={proposal().kind === "head"}>
          <dl class="org-structure-detail-list">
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
            <p class="org-structure-warning">{t("orgStructure.headModelSameAsCeo")}</p>
          </Show>
        </Show>
        <Show when={proposal().kind === "division"}>
          <div class="org-structure-proposal-model-picker">
            <span class="org-structure-proposal-model-label">{t("orgStructure.proposalModelLabel")}</span>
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
              <SelectTrigger aria-label={t("orgStructure.proposalModelLabel")}>
                <SelectValue<string>>
                  {(state) => {
                    const value = state.selectedOption();
                    return value ? divisionModelChoiceLabel(modelChoices(), value) : t("company.divisionModel.noModel");
                  }}
                </SelectValue>
              </SelectTrigger>
              <SelectContent />
            </Select>
            <Show when={selectedModelKey() === null}>
              <p class="org-structure-warning" role="status">
                {t("orgStructure.proposalModelRequired")}
              </p>
            </Show>
            <Show when={selectedDivisionModelSameAsCeo()}>
              <p class="org-structure-warning" role="status">
                {t("orgStructure.headModelSameAsCeo")}
              </p>
            </Show>
          </div>
        </Show>
        <label class="org-structure-note-label">
          {t("orgStructure.proposalNote")}
          <Textarea
            value={decision.note}
            placeholder={t("orgStructure.proposalNotePlaceholder")}
            onInput={(event) => {
              setDecision((draft) => {
                draft.note = event.currentTarget.value;
              });
            }}
          />
        </label>
        <Show when={proposal().kind === "task"}>
          <label class="org-structure-checkbox" for="org-structure-create-task">
            <Checkbox
              id="org-structure-create-task"
              checked={decision.createTask}
              onChange={(event) => {
                setDecision((draft) => {
                  draft.createTask = event.currentTarget.checked;
                });
              }}
            />
            {t("orgStructure.proposalCreateTask")}
          </label>
        </Show>
        <div class="org-structure-decision-buttons">
          <Button
            type="button"
            size="sm"
            disabled={
              decision.busy ||
              (proposal().kind === "division" && (selectedModelKey() === null || selectedDivisionModelSameAsCeo()))
            }
            onClick={() => void decideProposal(proposal(), "approved", selectedModel())}
          >
            {t("orgStructure.proposalApprove")}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={decision.busy}
            onClick={() => void decideProposal(proposal(), "changes_requested")}
          >
            {t("orgStructure.proposalChanges")}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={decision.busy}
            onClick={() => void decideProposal(proposal(), "rejected")}
          >
            {t("orgStructure.proposalReject")}
          </Button>
        </div>
      </div>
    );
  }

  const companyName = () =>
    hostHidden() ? t("orgStructure.title") : (load.company?.name ?? selectedCompany()?.name ?? t("orgStructure.title"));

  return (
    <Show
      when={selectedCompany()}
      fallback={
        <section class="org-structure-page" aria-label={t("orgStructure.title")}>
          <PageHeader title={t("orgStructure.title")} onBack={() => windowPage.showAgents()} frame={headerFrame()}>
            <Button type="button" size="sm" onClick={() => windowPage.openCompanies()}>
              {t("company.dashboard.allCompanies")}
            </Button>
          </PageHeader>
          <div class="org-structure-empty-state">
            <h2>{t("orgStructure.noCompanyTitle")}</h2>
            <p>{t("orgStructure.noCompanyBody")}</p>
          </div>
        </section>
      }
    >
      <section class="org-structure-page" aria-label={t("orgStructure.title")}>
        <PageHeader title={companyName()} onBack={() => windowPage.openDashboard()} frame={headerFrame()}>
          <Button type="button" size="sm" disabled={!model()?.ceo} onClick={() => void startInterview()}>
            {t("orgStructure.giveDirection")}
          </Button>
          <Button type="button" size="sm" variant="ghost" onClick={() => windowPage.openDashboard()}>
            {t("orgStructure.openDashboard")}
          </Button>
        </PageHeader>
        <Show when={loadError()}>
          {(message) => (
            <p class="companies-error" role="alert">
              {message()}
            </p>
          )}
        </Show>
        <Show when={load.loaded} fallback={<p class="companies-empty">{t("common.loading")}</p>}>
          <Show
            when={model()?.ceo}
            fallback={
              <div class="org-structure-empty-state">
                <h2>{t("orgStructure.noCeoTitle")}</h2>
                <p>{t("orgStructure.noCeoBody")}</p>
                <Button
                  type="button"
                  onClick={() => windowPage.openCompanySetup(serverId(), companyName(), "setup", "dashboard")}
                >
                  {t("orgStructure.finishSetup")}
                </Button>
              </div>
            }
          >
            <div class="org-structure-toolbar">
              <label class="org-structure-search">
                <span>{t("orgStructure.search")}</span>
                <Input
                  type="search"
                  value={filters.query}
                  placeholder={t("orgStructure.search")}
                  aria-label={t("orgStructure.search")}
                  onInput={(event) =>
                    setFilters((draft) => {
                      draft.query = event.currentTarget.value;
                    })
                  }
                />
              </label>
              <div class="org-structure-view-toggle">
                <Button
                  type="button"
                  size="sm"
                  variant={viewState.view === "tree" ? "default" : "ghost"}
                  onClick={() =>
                    setViewState((draft) => {
                      draft.view = "tree";
                    })
                  }
                >
                  {t("orgchart.graphView")}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={viewState.view === "list" ? "default" : "ghost"}
                  onClick={() =>
                    setViewState((draft) => {
                      draft.view = "list";
                    })
                  }
                >
                  {t("orgchart.listView")}
                </Button>
              </div>
              <label class="org-structure-filter">
                <span>{t("orgStructure.filterType")}</span>
                <NativeSelect
                  value={filters.type}
                  aria-label={t("orgStructure.filterType")}
                  onChange={(event) =>
                    setFilters((draft) => {
                      draft.type = toTypeFilter(event.currentTarget.value);
                    })
                  }
                >
                  <option value="all">{t("orgStructure.filterTypeAll")}</option>
                  <option value="agents">{t("orgStructure.filterTypeAgents")}</option>
                  <option value="divisions">{t("orgStructure.filterTypeDivisions")}</option>
                </NativeSelect>
              </label>
              <label class="org-structure-filter">
                <span>{t("orgStructure.filterStatus")}</span>
                <NativeSelect
                  value={filters.status}
                  aria-label={t("orgStructure.filterStatus")}
                  onChange={(event) =>
                    setFilters((draft) => {
                      draft.status = toTaskFilter(event.currentTarget.value);
                    })
                  }
                >
                  <option value="all">{t("orgStructure.filterStatusAll")}</option>
                  <option value="running">{t("orgStructure.filterStatusRunning")}</option>
                  <option value="failed">{t("orgStructure.filterStatusFailed")}</option>
                  <option value="completed">{t("orgStructure.filterStatusCompleted")}</option>
                </NativeSelect>
              </label>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() =>
                  setViewState((draft) => {
                    draft.legendOpen = !draft.legendOpen;
                  })
                }
              >
                {t("orgStructure.legendTitle")}
              </Button>
            </div>
            <Show when={viewState.legendOpen}>
              <ul class="org-structure-legend">
                <For each={["failed", "running", "completed", "none"] as const}>
                  {(tone) => (
                    <li>
                      <span class="org-structure-dot" data-tone={tone} aria-hidden="true" />
                      {t(TASK_TONE_LABELS[tone])}
                    </li>
                  )}
                </For>
              </ul>
            </Show>
            <Show when={divisionCount() === 0}>
              <p class="org-structure-note">{t("orgStructure.noDivisions")}</p>
            </Show>
            <div class="org-structure-body">
              <div class="org-structure-main">
                <Show
                  when={viewState.view === "tree"}
                  fallback={
                    <ul class="org-structure-list">
                      <Show
                        when={listNodes().length > 0}
                        fallback={<p class="org-structure-empty">{t("orgStructure.noMatches")}</p>}
                      >
                        <For each={listNodes()}>
                          {(row) => (
                            <li style={{ "padding-left": `${row.depth * 24}px` }}>
                              <OrgNodeCard
                                node={row.node}
                                selected={panel.selectedId === row.node.id}
                                working={nodeWorking(row.node)}
                                onSelect={() => selectNode(row.node)}
                              />
                            </li>
                          )}
                        </For>
                      </Show>
                    </ul>
                  }
                >
                  <div
                    ref={(element) => {
                      viewport = element;
                    }}
                    class="org-structure-canvas"
                    onPointerDown={onCanvasPointerDown}
                    onPointerMove={onCanvasPointerMove}
                    onPointerUp={onCanvasPointerUp}
                    onPointerLeave={onCanvasPointerUp}
                    onWheel={onCanvasWheel}
                  >
                    <Show
                      when={visibleNodes().length > 0}
                      fallback={<p class="org-structure-empty">{t("orgStructure.noMatches")}</p>}
                    >
                      <div
                        class="org-structure-canvas-inner"
                        style={{
                          width: `${layout().width}px`,
                          height: `${layout().height}px`,
                          transform: `translate(${camera.x}px, ${camera.y}px) scale(${camera.scale})`,
                        }}
                      >
                        <svg
                          class="org-structure-edges"
                          width={layout().width}
                          height={layout().height}
                          aria-hidden="true"
                        >
                          <For each={[...layout().parents.entries()]}>
                            {([childId, parentId]) => {
                              const child = layout().positions.get(childId);
                              const parent = layout().positions.get(parentId);
                              // A connection pulses while the agent at either end works (T5).
                              const working = [childId, parentId].some(
                                (id) =>
                                  id.startsWith("agent:") &&
                                  agentStates()[id.slice("agent:".length)]?.kind === "working",
                              );
                              return child && parent ? (
                                <path
                                  class="org-structure-edge"
                                  d={orgChartEdgePath(parent, child)}
                                  data-working={working ? "" : undefined}
                                />
                              ) : null;
                            }}
                          </For>
                        </svg>
                        <For each={visibleNodes()}>
                          {(node) => {
                            const position = layout().positions.get(node.id);
                            return position ? (
                              <div
                                class="org-structure-node-slot"
                                style={{ left: `${position.x}px`, top: `${position.y}px` }}
                              >
                                <OrgNodeCard
                                  node={node}
                                  selected={panel.selectedId === node.id}
                                  working={nodeWorking(node)}
                                  onSelect={() => selectNode(node)}
                                />
                              </div>
                            ) : null;
                          }}
                        </For>
                      </div>
                    </Show>
                    <div class="org-structure-zoom">
                      <WorkflowZoomMenu
                        scale={camera.scale}
                        minScale={CAMERA_MIN_SCALE}
                        maxScale={CAMERA_MAX_SCALE}
                        minimap={viewState.minimapOpen}
                        onZoom={zoomBy}
                        onZoomTo={(scale) =>
                          setCamera((draft) => {
                            draft.scale = Math.min(CAMERA_MAX_SCALE, Math.max(CAMERA_MIN_SCALE, scale));
                          })
                        }
                        onToggleMinimap={() =>
                          setViewState((draft) => {
                            draft.minimapOpen = !draft.minimapOpen;
                          })
                        }
                      />
                    </div>
                    <Show when={viewState.minimapOpen}>
                      <div class="org-structure-minimap" aria-hidden="true">
                        <svg
                          width={200}
                          height={128}
                          viewBox="0 0 200 128"
                          role="img"
                          aria-label={t("orgStructure.title")}
                          onPointerDown={(event) => {
                            event.currentTarget.setPointerCapture(event.pointerId);
                            panMinimap(event);
                          }}
                          onPointerMove={(event) => {
                            if (event.buttons === 1) panMinimap(event);
                          }}
                        >
                          <For each={minimap().nodes}>
                            {(box) => (
                              <rect
                                class="org-structure-minimap-node"
                                x={box.x}
                                y={box.y}
                                width={Math.max(box.width, 2)}
                                height={Math.max(box.height, 2)}
                                rx={2}
                              />
                            )}
                          </For>
                          <rect
                            class="org-structure-minimap-view"
                            x={minimap().view.x}
                            y={minimap().view.y}
                            width={minimap().view.width}
                            height={minimap().view.height}
                            rx={4}
                          />
                        </svg>
                      </div>
                    </Show>
                    <p class="org-structure-hud">
                      {t("orgStructure.nodesShown", {
                        shown: visibleNodes().length,
                        total: model()?.nodes.length ?? 0,
                      })}
                    </p>
                  </div>
                </Show>
                <Show when={(model()?.unplacedAgents.length ?? 0) > 0}>
                  <div class="org-structure-unplaced">
                    <h3>{t("orgchart.unplacedTitle")}</h3>
                    <p>{t("orgchart.unplacedAgentsDescription")}</p>
                    <ul>
                      <For each={model()?.unplacedAgents ?? []}>{(node) => <li dir="auto">{node.name}</li>}</For>
                    </ul>
                  </div>
                </Show>
              </div>
              <Show when={panel.open}>
                <aside class="org-structure-panel">
                  <Show
                    when={selectedNode()}
                    fallback={
                      <div class="org-structure-proposals">
                        <div class="org-structure-panel-head">
                          <h2>{t("orgStructure.proposalsTitle")}</h2>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            aria-label={t("orgStructure.closePanel")}
                            onClick={() =>
                              setPanel((draft) => {
                                draft.open = false;
                              })
                            }
                          >
                            ✕
                          </Button>
                        </div>
                        <section class="org-structure-direction" aria-label={t("orgStructure.directionTitle")}>
                          <h3>{t("orgStructure.directionTitle")}</h3>
                          <Show
                            when={direction()}
                            fallback={
                              <>
                                <p>{t("orgStructure.directionEmpty")}</p>
                                <Button
                                  type="button"
                                  size="sm"
                                  disabled={!model()?.ceo}
                                  onClick={() => void startInterview()}
                                >
                                  {t("orgStructure.giveDirection")}
                                </Button>
                              </>
                            }
                          >
                            {(state) => (
                              <>
                                <p>{t("orgStructure.directionQuestions", { answered: answeredCount() })}</p>
                                <ul class="org-structure-questions">
                                  <For each={state().questions}>
                                    {(question) => (
                                      <li>
                                        <p dir="auto">{question.questionText}</p>
                                        <p class="org-structure-question-status">
                                          {question.status === "answered"
                                            ? t("orgStructure.directionQuestionAnswered")
                                            : t("orgStructure.directionQuestionPending")}
                                        </p>
                                        <Show when={question.answer !== null}>
                                          <p dir="auto">{question.answer}</p>
                                        </Show>
                                      </li>
                                    )}
                                  </For>
                                </ul>
                                <Show
                                  when={
                                    state().direction?.status === "summary_review" &&
                                    state().direction?.summaryBody !== null
                                  }
                                >
                                  <h4>{t("orgStructure.directionSummary")}</h4>
                                  <p dir="auto">{state().direction?.summaryBody}</p>
                                  <Button
                                    type="button"
                                    size="sm"
                                    disabled={decision.busy}
                                    onClick={() => void approveSummary()}
                                  >
                                    {t("orgStructure.directionApprove")}
                                  </Button>
                                </Show>
                                <Show when={state().direction?.status === "sent"}>
                                  <p>{t("orgStructure.directionApproved")}</p>
                                </Show>
                              </>
                            )}
                          </Show>
                          <Show when={directionError()}>
                            {(message) => (
                              <p class="companies-error" role="alert">
                                {message()}
                              </p>
                            )}
                          </Show>
                        </section>
                        <Show when={!direction() && openProposals().length === 0 && decidedProposals().length === 0}>
                          <p>{t("orgStructure.proposalsEmpty")}</p>
                        </Show>
                        <Show when={currentProposal()}>
                          {(proposal) => <ProposalCard proposal={proposal()} company={load.company} />}
                        </Show>
                        <Show when={openProposals().some((queued) => queued.id !== currentProposal()?.id)}>
                          <h3>{t("orgStructure.proposalsQueue")}</h3>
                          <ul class="org-structure-queue">
                            <For each={openProposals().filter((queued) => queued.id !== currentProposal()?.id)}>
                              {(queued) => (
                                <li>
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => setCurrentProposalId(queued.id)}
                                  >
                                    {queued.title}
                                  </Button>
                                </li>
                              )}
                            </For>
                          </ul>
                        </Show>
                        <Show when={decidedProposals().length > 0}>
                          <h3>{t("orgStructure.proposalsDecided")}</h3>
                          <ul class="org-structure-decided">
                            <For each={decidedProposals()}>
                              {(decided) => (
                                <li>
                                  <span dir="auto">{decided.title}</span>
                                  {" — "}
                                  <span>{decisionLabel(decided.status)}</span>
                                </li>
                              )}
                            </For>
                          </ul>
                        </Show>
                      </div>
                    }
                  >
                    {(node) => (
                      <Show
                        when={selectedProposal()}
                        fallback={
                          <Show when={load.company}>
                            {(company) => (
                              <OrgStructureNodeDetail
                                serverId={serverId()}
                                company={company()}
                                node={node()}
                                allNodes={model()?.nodes ?? []}
                                agents={agentList()}
                                teams={load.teams}
                                tasksByAgent={tasksByAgent()}
                                monthCostByAgent={monthCostByAgent()}
                                audit={load.audit}
                                auditUnavailable={load.auditUnavailable}
                                documents={approvedDocuments()}
                                isWorking={(agentId) => agentStates()[agentId]?.kind === "working"}
                                teamName={(teamId) => (teamId === null ? null : (teamById().get(teamId)?.name ?? null))}
                                divisionName={(divisionId) =>
                                  divisionId === null ? null : (divisionById().get(divisionId)?.name ?? null)
                                }
                                membersOfDivision={membersOfDivision}
                                onOpenChat={openChat}
                                onOpenAgentSettings={openAgentSettings}
                                onOpenTasks={() => windowPage.openTasks(null)}
                                onOpenMembersSettings={() => windowPage.openCompanySettings(serverId(), "members")}
                                onSelectNode={selectNode}
                                onClose={() =>
                                  setPanel((draft) => {
                                    draft.selectedId = null;
                                    draft.open = true;
                                  })
                                }
                                canDeleteAgent={serverRoleCanAdminister(activeServer())}
                                canDeepCleanCompany={activeServer()?.role === "owner"}
                                onDeleteAgent={async (agentId) => {
                                  await deleteAgent(agentId);
                                  await loadOrgStructure(serverId(), agentIds()).catch(() => undefined);
                                }}
                                onDeepCleanCompany={async () => {
                                  await desktopCompanyOrgPort(serverId()).delete({ mode: "deep-clean" });
                                  await loadOrgStructure(serverId(), agentIds()).catch(() => undefined);
                                }}
                              />
                            )}
                          </Show>
                        }
                      >
                        {(proposal) => (
                          <div class="org-structure-proposals">
                            <div class="org-structure-panel-head">
                              <h2>{t("orgStructure.proposalsTitle")}</h2>
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                aria-label={t("orgStructure.closePanel")}
                                onClick={() =>
                                  setPanel((draft) => {
                                    draft.selectedId = null;
                                    draft.open = true;
                                  })
                                }
                              >
                                ✕
                              </Button>
                            </div>
                            <ProposalCard proposal={proposal()} company={load.company} />
                          </div>
                        )}
                      </Show>
                    )}
                  </Show>
                </aside>
              </Show>
            </div>
          </Show>
        </Show>
      </section>
    </Show>
  );
}

/** One node card (§4.3): a round avatar, a bold name, the role, the model, and the task counts. */
function OrgNodeCard(props: { node: OrgStructureNode; selected: boolean; working: boolean; onSelect: () => void }) {
  const { t, format } = useText();
  const node = () => props.node;
  const tone = () => taskSummaryTone(node().tasks);
  /** The third line of the card: the model for an agent, the activity count for a division. */
  const modelLine = () => {
    const current = node();
    if (current.kind === "division")
      return `${t("orgStructure.activityCount", { count: current.tasks.total })} · ${t(TASK_TONE_LABELS[tone()])}`;
    if (current.provider === null) return current.model ?? "";
    return `${providerDisplayName(current.provider)} · ${modelIdWithoutProviderPrefix(current.provider, current.model ?? "")}`;
  };
  return (
    <Button
      type="button"
      variant="ghost"
      class="org-structure-node"
      data-kind={node().kind}
      data-pending={node().pendingApproval ? "" : undefined}
      data-selected={props.selected ? "" : undefined}
      data-working={props.working ? "" : undefined}
      aria-current={props.selected ? "true" : undefined}
      onClick={() => props.onSelect()}
    >
      <Show
        when={node().avatar}
        fallback={
          <span class="org-structure-avatar" aria-hidden="true">
            {node().name.trim().charAt(0).toUpperCase() || "?"}
          </span>
        }
      >
        {(avatar) => (
          <AgentAvatar
            agent={avatar()}
            mood={props.working ? "working" : "idle"}
            embunRole={node().isCeo ? "ceo" : node().isHead ? "head" : "agent"}
            class="org-structure-agent-avatar"
          />
        )}
      </Show>
      <span class="org-structure-node-body">
        <span class="org-structure-node-name" dir="auto">
          {node().name}
          <Show when={node().isCeo}>
            <Crown class="org-structure-crown" aria-label={t("orgStructure.ceoBadge")} />
          </Show>
        </span>
        <span class="org-structure-node-role">
          {node().kind === "division"
            ? t("orgStructure.divisionLabel")
            : node().isCeo
              ? t("orgStructure.roleCeo")
              : node().isHead
                ? t("orgStructure.roleHead")
                : node().orgRole === "team_lead"
                  ? t("orgStructure.roleLead")
                  : t("orgStructure.roleMember")}
        </span>
        <span class="org-structure-node-model">{modelLine()}</span>
        <Show when={node().pendingApproval}>
          <span class="org-structure-node-pending">{t("orgStructure.pendingApproval")}</span>
        </Show>
        <Show when={!node().pendingApproval}>
          <span class="org-structure-node-tasks">
            <span class="org-structure-dot" data-tone={tone()} aria-hidden="true" />
            <span class="org-structure-dot-icon" data-tone={tone()} aria-hidden="true">
              {(() => {
                const ToneIcon = TASK_TONE_ICONS[tone()];
                return <ToneIcon aria-hidden="true" />;
              })()}
            </span>
            <span>
              {format.number(node().tasks.running + node().tasks.waiting)} {t("orgStructure.taskRunning")}
              {" · "}
              {format.number(node().tasks.completed)} {t("orgStructure.taskCompleted")}
              {" · "}
              {format.number(node().tasks.failed)} {t("orgStructure.taskFailed")}
            </span>
          </span>
        </Show>
      </span>
    </Button>
  );
}
