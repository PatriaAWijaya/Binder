// Frozen wire shape for the optional agent-runs capability. Do not import current IPC types here.
//
// What it grants, recorded here because freezing it makes it permanent: a member of a server
// reads the runs that the server recorded, newest first, optionally of one agent or one result.
// A run names its agent, its task when it worked on one, the delivery it ran, when it started
// and ended, how long it took, its result, a short excerpt of the agent's final answer, and the
// redacted failure text when it failed. A run that still runs answers with a null end, a null
// duration, and the `running` status. The summary and the error cross with at most 5,000
// characters each. No run of an agent the member cannot see crosses: the host answers as if
// that agent had no runs. Widening any part needs a second capability string.
import { isDynamicRecord, isString } from "../runtime-values";
import type { TeamProtocolV1JsonObject } from "./v1";

/** The capability a host advertises when it serves `GET /v1/runs`. */
export const AGENT_RUNS_CAPABILITY = "agent-runs";

const RUN_STATUSES = ["running", "succeeded", "failed", "other"] as const;

function record(value: unknown) {
  if (!isDynamicRecord(value)) throw new Error("Invalid agent runs response.");
  return value;
}
function text(value: unknown, limit = 256): string {
  if (!isString(value) || !value || value.length > limit) throw new Error("Invalid agent runs text.");
  return value;
}
function nullableText(value: unknown, limit = 5000): string | null {
  if (value === null) return null;
  return text(value, limit);
}
function timestamp(value: unknown): string {
  if (!isString(value) || !Number.isFinite(Date.parse(value))) throw new Error("Invalid agent runs timestamp.");
  return value;
}
function nullableNumber(value: unknown): number | null {
  if (value === null) return null;
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) throw new Error("Invalid agent runs number.");
  return value;
}
export function decodeAgentRunsV1Response(value: unknown): TeamProtocolV1JsonObject {
  const input = record(value);
  if (!Array.isArray(input.runs)) throw new Error("Invalid agent runs rows.");
  return {
    runs: input.runs.map((run) => {
      const row = record(run);
      const status = row.status;
      if (!isString(status) || !RUN_STATUSES.some((candidate) => candidate === status))
        throw new Error("Invalid agent run status.");
      return {
        id: text(row.id),
        agentId: text(row.agentId),
        taskId: nullableText(row.taskId, 256),
        deliveryId: text(row.deliveryId),
        status,
        startedAt: timestamp(row.startedAt),
        completedAt: row.completedAt === null ? null : timestamp(row.completedAt),
        durationMs: nullableNumber(row.durationMs),
        summary: nullableText(row.summary),
        error: nullableText(row.error),
      };
    }),
  };
}
