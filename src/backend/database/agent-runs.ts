import { randomUUID } from "node:crypto";
import {
  AGENT_RUN_STATUSES,
  AGENT_RUNS_DEFAULT_LIMIT,
  type AgentRun,
  type AgentRunResult,
  type AgentRunsInput,
  type AgentRunsPage,
} from "@openbot/contracts/ipc-agent-runs";
import { createOpenBotLogger, redactText } from "@openbot/logging";
import type { DatabaseCore } from "./database-core";
import {
  checkedColumn,
  databaseRow,
  databaseRows,
  optionalNumberColumn,
  optionalStringColumn,
  requiredStringColumn,
} from "./database-rows";

const logger = createOpenBotLogger("agent-runs");
/** The summary an answer leaves when it is longer than the run row keeps. */
const SUMMARY_LIMIT = 500;
/** The failure text a run row keeps. The caller redacts it; this only bounds its length. */
const ERROR_LIMIT = 5000;

/** Owns the recorded agent runs: one row per agent execution, keyed by its delivery. */
export class AgentRuns {
  readonly #core: DatabaseCore;
  constructor(core: DatabaseCore) {
    this.#core = core;
  }

  /**
   * Opens the run of a delivery that starts executing, or returns the open one when the
   * delivery starts again after a start that reached nothing (a refused start puts it back
   * in the queue). A delivery that already finished and starts a new span gets a new run.
   */
  startRun(input: { agentId: string; taskId: string | null; deliveryId: string; startedAt?: string }): string {
    const startedAt = input.startedAt ?? new Date().toISOString();
    const open = databaseRow(
      this.#core.connection
        .prepare(
          "SELECT id FROM agent_runs WHERE delivery_id = ? AND completed_at IS NULL ORDER BY started_at DESC, id DESC LIMIT 1",
        )
        .get(input.deliveryId),
    );
    if (open) return requiredStringColumn(open, "id");
    const id = randomUUID();
    this.#core.connection
      .prepare(
        `INSERT INTO agent_runs
           (id, agent_id, task_id, delivery_id, status, started_at, completed_at, duration_ms,
            summary, error, created_at, updated_at)
         VALUES (?, ?, ?, ?, 'running', ?, NULL, NULL, NULL, NULL, ?, ?)`,
      )
      .run(id, input.agentId, input.taskId, input.deliveryId, startedAt, startedAt, startedAt);
    return id;
  }

  /**
   * Closes the open run of a delivery with its final result. When no open run exists — the
   * process died between the mailbox write and the run write — the run is still recorded from
   * the delivery the caller names, with the same start and end, so the count of results stays
   * true and the zero duration shows the gap instead of losing the execution silently.
   */
  finishRun(
    deliveryId: string,
    input: {
      agentId: string;
      taskId: string | null;
      status: AgentRunResult;
      completedAt?: string;
      summary?: string | null;
      error?: string | null;
    },
  ): string | null {
    const completedAt = input.completedAt ?? new Date().toISOString();
    // Redacted here, not at the call site: the row is read back through IPC and the Team API,
    // and an answer can quote what a tool gave it, including a secret.
    const summary = input.summary == null ? null : redactText(input.summary).slice(0, SUMMARY_LIMIT);
    const error = input.error == null ? null : redactText(input.error).slice(0, ERROR_LIMIT);
    const open = databaseRow(
      this.#core.connection
        .prepare(
          "SELECT id, started_at FROM agent_runs WHERE delivery_id = ? AND completed_at IS NULL ORDER BY started_at DESC, id DESC LIMIT 1",
        )
        .get(deliveryId),
    );
    if (!open) {
      logger.warn("A delivery ended with no open run; its run is recorded with no duration.", { deliveryId });
      const id = randomUUID();
      this.#core.connection
        .prepare(
          `INSERT INTO agent_runs
             (id, agent_id, task_id, delivery_id, status, started_at, completed_at, duration_ms,
              summary, error, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?)`,
        )
        .run(
          id,
          input.agentId,
          input.taskId,
          deliveryId,
          input.status,
          completedAt,
          completedAt,
          summary,
          error,
          completedAt,
          completedAt,
        );
      return id;
    }
    const id = requiredStringColumn(open, "id");
    const startedAt = requiredStringColumn(open, "started_at");
    const durationMs = Math.max(0, Date.parse(completedAt) - Date.parse(startedAt));
    this.#core.connection
      .prepare(
        `UPDATE agent_runs
           SET status = ?, completed_at = ?, duration_ms = ?, summary = ?, error = ?, updated_at = ?
         WHERE id = ?`,
      )
      .run(input.status, completedAt, durationMs, summary, error, completedAt, id);
    return id;
  }

  /** The newest runs first, optionally of one agent or one status. An empty page is empty, not zeroes. */
  list(raw: AgentRunsInput): AgentRunsPage {
    const limit = raw.limit ?? AGENT_RUNS_DEFAULT_LIMIT;
    const conditions: string[] = [];
    const params: (string | number)[] = [];
    if (raw.agentId !== undefined) {
      conditions.push("agent_id = ?");
      params.push(raw.agentId);
    }
    if (raw.status !== undefined) {
      conditions.push("status = ?");
      params.push(raw.status);
    }
    const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
    const rows = databaseRows(
      this.#core.connection
        .prepare(
          `SELECT id, agent_id, task_id, delivery_id, status, started_at, completed_at, duration_ms,
                  summary, error
             FROM agent_runs ${where}
            ORDER BY started_at DESC, id DESC
            LIMIT ?`,
        )
        .all(...params, limit),
    );
    return {
      runs: rows.map((row): AgentRun => {
        return {
          id: requiredStringColumn(row, "id"),
          agentId: requiredStringColumn(row, "agent_id"),
          taskId: optionalStringColumn(row, "task_id"),
          deliveryId: requiredStringColumn(row, "delivery_id"),
          status: checkedColumn(row, "status", AGENT_RUN_STATUSES),
          startedAt: requiredStringColumn(row, "started_at"),
          completedAt: optionalStringColumn(row, "completed_at"),
          durationMs: optionalNumberColumn(row, "duration_ms"),
          summary: optionalStringColumn(row, "summary"),
          error: optionalStringColumn(row, "error"),
        };
      }),
    };
  }
}
