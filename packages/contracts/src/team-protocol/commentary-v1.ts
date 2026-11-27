// Frozen wire shape for the agent-commentary route. Do not import current IPC types here.
//
// What it grants, recorded here because freezing it makes it permanent: a member of a server
// reads the suggestions and complaints the agents of that server sent to the host, newest
// first, optionally of one agent or one type. A message names its agent, its type, its text
// (at most 2000 characters, redacted before it is stored), the run the agent was on when it
// sent it, and when it arrived. No commentary of an agent the member cannot see crosses: the
// host answers as if that agent had sent none. Widening any part needs a second capability
// string.
//
// No new capability string: the protocol 9 capability list is full at its 256 limit, so this
// route rides under `company-v1` (`COMPANY_CAPABILITY`), the same capability as the company
// routes beside it (the B6 precedent in `route-company-shared.ts`: the first-direction route
// was added under the same capability). A host without this route answers 404, and the client
// reads that as unsupported.
import { isDynamicRecord, isString } from "../runtime-values";
import type { TeamProtocolV1JsonObject } from "./v1";

export const AGENT_COMMENTARY_ROUTES = {
  list: "/v1/commentary",
} as const;

const COMMENTARY_TYPES = ["suggestion", "complaint"] as const;

function record(value: unknown) {
  if (!isDynamicRecord(value)) throw new Error("Invalid agent commentary response.");
  return value;
}
function text(value: unknown, limit = 256): string {
  if (!isString(value) || !value || value.length > limit) throw new Error("Invalid agent commentary text.");
  return value;
}
function nullableText(value: unknown, limit = 256): string | null {
  if (value === null) return null;
  return text(value, limit);
}
function timestamp(value: unknown): string {
  if (!isString(value) || !Number.isFinite(Date.parse(value))) throw new Error("Invalid agent commentary timestamp.");
  return value;
}
export function decodeAgentCommentaryV1Response(value: unknown): TeamProtocolV1JsonObject {
  const input = record(value);
  if (!Array.isArray(input.commentary)) throw new Error("Invalid agent commentary rows.");
  return {
    commentary: input.commentary.map((row) => {
      const item = record(row);
      const type = item.type;
      if (!isString(type) || !COMMENTARY_TYPES.some((candidate) => candidate === type))
        throw new Error("Invalid agent commentary type.");
      return {
        id: text(item.id),
        agentId: text(item.agentId),
        type,
        message: text(item.message, 2000),
        runId: nullableText(item.runId),
        createdAt: timestamp(item.createdAt),
      };
    }),
  };
}
