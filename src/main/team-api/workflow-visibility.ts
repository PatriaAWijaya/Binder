import { canAdministerServer, graphAgentIds, type WorkflowGraph, type WorkflowSummary } from "@openbot/contracts/ipc";
import { RoutineInputError } from "@openbot/team-client/routine-schedule";
import type { Effect } from "effect";
import { runCauseEffect } from "../../backend/effect-boundary";
import { WorkflowStoreError } from "../../backend/workflows/workflow-store";
import type { TeamApiAgents, TeamApiWorkflows } from "./dependencies";
import { HttpError } from "./http-error";
import { isPeerHiddenProvider } from "./provider-visibility";
import type { TeamApiRequestContext } from "./request-context";

export async function runWorkflowEffect<A>(operation: Effect.Effect<A, { readonly cause: unknown }>): Promise<A> {
  try {
    return await runCauseEffect(operation);
  } catch (error) {
    if (error instanceof WorkflowStoreError) throw new HttpError(error.code === "missing" ? 404 : 400, error.message);
    if (error instanceof RoutineInputError) throw new HttpError(400, error.message);
    throw error;
  }
}

interface WorkflowViewer {
  admin: boolean;
  protocol: number;
  hiddenAgentIds: ReadonlySet<string>;
}

function workflowAgentsVisible(
  viewer: WorkflowViewer,
  agentIds: readonly string[],
  known: ReadonlySet<string>,
): boolean {
  return agentIds.every((agentId) => !viewer.hiddenAgentIds.has(agentId) && (viewer.admin || known.has(agentId)));
}

function workflowGraphVisible(viewer: WorkflowViewer, graph: WorkflowGraph, known: ReadonlySet<string>): boolean {
  return (
    workflowAgentsVisible(viewer, graphAgentIds(graph), known) &&
    graph.nodes.every((node) => !isPeerHiddenProvider(node.fields.provider, viewer.protocol))
  );
}

export async function visibleWorkflowIds(
  context: TeamApiRequestContext,
  workflows: Pick<TeamApiWorkflows, "get" | "listWithGraphs"> | undefined,
  agents: Pick<TeamApiAgents, "listAgents">,
  hiddenAgentIds: ReadonlySet<string>,
): Promise<ReadonlySet<string>> {
  if (!workflows) return new Set();
  const viewer = { admin: canAdministerServer(context.member.role), protocol: context.protocol, hiddenAgentIds };
  return new Set((await visibleWorkflowSummaries(viewer, workflows, agents)).map((summary) => summary.id));
}

export async function visibleWorkflowSummaries(
  viewer: WorkflowViewer,
  workflows: Pick<TeamApiWorkflows, "listWithGraphs">,
  agents: Pick<TeamApiAgents, "listAgents">,
): Promise<WorkflowSummary[]> {
  const known = new Set(agents.listAgents().map((agent) => agent.id));
  const all = await runWorkflowEffect(workflows.listWithGraphs());
  return all.filter(({ graph }) => workflowGraphVisible(viewer, graph, known)).map(({ summary }) => summary);
}

export async function workflowVisibleTo(
  viewer: WorkflowViewer,
  workflows: Pick<TeamApiWorkflows, "get">,
  agents: Pick<TeamApiAgents, "listAgents">,
  workflowId: string,
): Promise<boolean> {
  const detail = await runCauseEffect(workflows.get(workflowId));
  const known = new Set(agents.listAgents().map((agent) => agent.id));
  return workflowGraphVisible(viewer, detail.graph, known);
}
