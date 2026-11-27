import { isDynamicRecord, isString } from "./runtime-values";

/** The final result of one agent run (Q12-(a)). `running` is only the open state, never a result. */
export type AgentRunResult = "succeeded" | "failed" | "other";
export type AgentRunStatus = "running" | AgentRunResult;

/** One recorded agent execution: one run is one execution of one agent for one user command. */
export interface AgentRun {
  id: string;
  agentId: string;
  /** The task the run worked on, or null for the agent's own chat, a channel, or an external conversation. */
  taskId: string | null;
  /** The mailbox delivery the run records. */
  deliveryId: string;
  status: AgentRunStatus;
  startedAt: string;
  completedAt: string | null;
  /** The finished run's length in milliseconds, or null while it runs. */
  durationMs: number | null;
  /** A short excerpt of the agent's final answer, or null when there is none. */
  summary: string | null;
  /** The redacted failure text, or null when the run did not fail. */
  error: string | null;
}

export const AGENT_RUN_RESULTS: readonly AgentRunResult[] = ["succeeded", "failed", "other"];
export const AGENT_RUN_STATUSES: readonly AgentRunStatus[] = ["running", ...AGENT_RUN_RESULTS];
/** The newest runs a list returns when the caller names no limit (the Runs tab shows 200). */
export const AGENT_RUNS_DEFAULT_LIMIT = 200;
export const AGENT_RUNS_MAX_LIMIT = 500;

export interface AgentRunsInput {
  agentId?: string | undefined;
  status?: AgentRunStatus | undefined;
  limit?: number | undefined;
}

export interface AgentRunsPage {
  runs: AgentRun[];
}

export class AgentRunsInputError extends Error {}

function isAgentRunStatus(value: unknown): value is AgentRunStatus {
  return isString(value) && AGENT_RUN_STATUSES.some((status) => status === value);
}

function text(value: unknown, name: string, limit: number): string {
  if (!isString(value) || !value || value.length > limit) throw new AgentRunsInputError(`Invalid agent runs ${name}.`);
  return value;
}

function timestamp(value: unknown, name: string): string {
  if (!isString(value) || !Number.isFinite(Date.parse(value)))
    throw new AgentRunsInputError(`Invalid agent runs ${name}.`);
  return value;
}

function nullableText(value: unknown, name: string, limit: number): string | null {
  if (value === null) return null;
  return text(value, name, limit);
}

function nullableNumber(value: unknown, name: string): number | null {
  if (value === null) return null;
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0)
    throw new AgentRunsInputError(`Invalid agent runs ${name}.`);
  return value;
}

export function parseAgentRunsInput(value: unknown): AgentRunsInput {
  if (!isDynamicRecord(value)) throw new AgentRunsInputError("Invalid agent runs request.");
  const input: AgentRunsInput = {};
  if (value.agentId !== undefined) input.agentId = text(value.agentId, "agent filter", 256);
  if (value.status !== undefined) {
    if (!isAgentRunStatus(value.status)) throw new AgentRunsInputError("Invalid agent runs status filter.");
    input.status = value.status;
  }
  if (value.limit !== undefined) {
    if (
      typeof value.limit !== "number" ||
      !Number.isSafeInteger(value.limit) ||
      value.limit < 1 ||
      value.limit > AGENT_RUNS_MAX_LIMIT
    )
      throw new AgentRunsInputError("Invalid agent runs limit.");
    input.limit = value.limit;
  }
  return input;
}

export function decodeAgentRun(value: unknown): AgentRun {
  if (!isDynamicRecord(value)) throw new Error("Invalid agent run.");
  const status = value.status;
  if (!isAgentRunStatus(status)) throw new Error("Invalid agent run status.");
  return {
    id: text(value.id, "id", 256),
    agentId: text(value.agentId, "agent", 256),
    taskId: nullableText(value.taskId, "task", 256),
    deliveryId: text(value.deliveryId, "delivery", 256),
    status,
    startedAt: timestamp(value.startedAt, "start"),
    completedAt: value.completedAt === null ? null : timestamp(value.completedAt, "end"),
    durationMs: nullableNumber(value.durationMs, "duration"),
    summary: nullableText(value.summary, "summary", 5000),
    error: nullableText(value.error, "error", 5000),
  };
}

export function decodeAgentRuns(value: unknown): AgentRunsPage {
  if (!isDynamicRecord(value) || !Array.isArray(value.runs)) throw new Error("Invalid agent runs page.");
  return { runs: value.runs.map((run) => decodeAgentRun(run)) };
}

export function decodeOptionalAgentRuns(value: unknown): AgentRunsPage | null {
  return value === null ? null : decodeAgentRuns(value);
}

export function agentRunsQuery(input: AgentRunsInput): string {
  const query = new URLSearchParams();
  if (input.agentId !== undefined) query.set("agentId", input.agentId);
  if (input.status !== undefined) query.set("status", input.status);
  if (input.limit !== undefined) query.set("limit", String(input.limit));
  return query.toString();
}

/**
 * A host answers only the runs the request asked for: its own runs, of the requested agent and
 * status, and no more than the requested limit. A host that answers anything else is not read.
 */
export function assertAgentRunsScope(result: AgentRunsPage, input: AgentRunsInput): AgentRunsPage {
  const limit = input.limit ?? AGENT_RUNS_DEFAULT_LIMIT;
  if (result.runs.length > limit) throw new Error("Agent runs response does not match the request.");
  for (const run of result.runs) {
    if (
      (input.agentId !== undefined && run.agentId !== input.agentId) ||
      (input.status !== undefined && run.status !== input.status)
    )
      throw new Error("Agent runs response does not match the request.");
  }
  return result;
}
