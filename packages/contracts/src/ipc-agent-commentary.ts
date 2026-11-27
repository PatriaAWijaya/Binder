import { isDynamicRecord, isString } from "./runtime-values";

/** What an agent sends the host (Perintah 5, tab Commentary): a suggestion or a complaint. */
export type AgentCommentaryType = "suggestion" | "complaint";

export const AGENT_COMMENTARY_TYPES: readonly AgentCommentaryType[] = ["suggestion", "complaint"];

/** One suggestion or complaint an agent sent to the host. */
export interface AgentCommentary {
  id: string;
  agentId: string;
  type: AgentCommentaryType;
  /** The agent's text, cut to 2000 characters and redacted before it is stored. */
  message: string;
  /** The run the agent was on when it sent the message, or null. */
  runId: string | null;
  createdAt: string;
}

/** The newest commentary a list returns when the caller names no limit. */
export const AGENT_COMMENTARY_DEFAULT_LIMIT = 200;
export const AGENT_COMMENTARY_MAX_LIMIT = 500;

export interface AgentCommentaryInput {
  agentId?: string | undefined;
  type?: AgentCommentaryType | undefined;
  limit?: number | undefined;
}

export interface AgentCommentaryPage {
  commentary: AgentCommentary[];
}

export class AgentCommentaryInputError extends Error {}

function isCommentaryType(value: unknown): value is AgentCommentaryType {
  return isString(value) && AGENT_COMMENTARY_TYPES.some((type) => type === value);
}

function text(value: unknown, name: string, limit: number): string {
  if (!isString(value) || !value || value.length > limit)
    throw new AgentCommentaryInputError(`Invalid agent commentary ${name}.`);
  return value;
}

function timestamp(value: unknown, name: string): string {
  if (!isString(value) || !Number.isFinite(Date.parse(value)))
    throw new AgentCommentaryInputError(`Invalid agent commentary ${name}.`);
  return value;
}

function nullableText(value: unknown, name: string, limit: number): string | null {
  if (value === null) return null;
  return text(value, name, limit);
}

export function parseAgentCommentaryInput(value: unknown): AgentCommentaryInput {
  if (!isDynamicRecord(value)) throw new AgentCommentaryInputError("Invalid agent commentary request.");
  const input: AgentCommentaryInput = {};
  if (value.agentId !== undefined) input.agentId = text(value.agentId, "agent filter", 256);
  if (value.type !== undefined) {
    if (!isCommentaryType(value.type)) throw new AgentCommentaryInputError("Invalid agent commentary type filter.");
    input.type = value.type;
  }
  if (value.limit !== undefined) {
    if (
      typeof value.limit !== "number" ||
      !Number.isSafeInteger(value.limit) ||
      value.limit < 1 ||
      value.limit > AGENT_COMMENTARY_MAX_LIMIT
    )
      throw new AgentCommentaryInputError("Invalid agent commentary limit.");
    input.limit = value.limit;
  }
  return input;
}

export function decodeAgentCommentary(value: unknown): AgentCommentary {
  if (!isDynamicRecord(value)) throw new Error("Invalid agent commentary.");
  const type = value.type;
  if (!isCommentaryType(type)) throw new Error("Invalid agent commentary type.");
  return {
    id: text(value.id, "id", 256),
    agentId: text(value.agentId, "agent", 256),
    type,
    message: text(value.message, "message", 2000),
    runId: nullableText(value.runId, "run", 256),
    createdAt: timestamp(value.createdAt, "created"),
  };
}

export function decodeAgentCommentaryPage(value: unknown): AgentCommentaryPage {
  if (!isDynamicRecord(value) || !Array.isArray(value.commentary)) throw new Error("Invalid agent commentary page.");
  return { commentary: value.commentary.map((row) => decodeAgentCommentary(row)) };
}

export function decodeOptionalAgentCommentary(value: unknown): AgentCommentaryPage | null {
  return value === null ? null : decodeAgentCommentaryPage(value);
}

export function agentCommentaryQuery(input: AgentCommentaryInput): string {
  const query = new URLSearchParams();
  if (input.agentId !== undefined) query.set("agentId", input.agentId);
  if (input.type !== undefined) query.set("type", input.type);
  if (input.limit !== undefined) query.set("limit", String(input.limit));
  return query.toString();
}

/**
 * A host answers only the commentary the request asked for: of the requested agent and type, and
 * no more than the requested limit. A host that answers anything else is not read.
 */
export function assertAgentCommentaryScope(
  result: AgentCommentaryPage,
  input: AgentCommentaryInput,
): AgentCommentaryPage {
  const limit = input.limit ?? AGENT_COMMENTARY_DEFAULT_LIMIT;
  if (result.commentary.length > limit) throw new Error("Agent commentary response does not match the request.");
  for (const row of result.commentary) {
    if (
      (input.agentId !== undefined && row.agentId !== input.agentId) ||
      (input.type !== undefined && row.type !== input.type)
    )
      throw new Error("Agent commentary response does not match the request.");
  }
  return result;
}
