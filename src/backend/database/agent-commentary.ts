import { randomUUID } from "node:crypto";
import {
  AGENT_COMMENTARY_DEFAULT_LIMIT,
  AGENT_COMMENTARY_TYPES,
  type AgentCommentary,
  type AgentCommentaryInput,
  type AgentCommentaryPage,
  type AgentCommentaryType,
} from "@openbot/contracts/ipc-agent-commentary";
import type { DynamicRecord } from "@openbot/contracts/runtime-values";
import { createOpenBotLogger, redactText } from "@openbot/logging";
import type { DatabaseCore } from "./database-core";
import { checkedColumn, databaseRows, optionalStringColumn, requiredStringColumn } from "./database-rows";

const logger = createOpenBotLogger("agent-commentary");
/** The message text a commentary row keeps. The caller redacts it; this only bounds its length. */
const MESSAGE_LIMIT = 2000;

function commentaryRow(row: DynamicRecord): AgentCommentary {
  return {
    id: requiredStringColumn(row, "id"),
    agentId: requiredStringColumn(row, "agent_id"),
    type: checkedColumn(row, "type", AGENT_COMMENTARY_TYPES),
    message: requiredStringColumn(row, "message"),
    runId: optionalStringColumn(row, "run_id"),
    createdAt: requiredStringColumn(row, "created_at"),
  };
}

/** Owns the suggestions and complaints agents send to the host. */
export class AgentCommentaryStore {
  readonly #core: DatabaseCore;
  constructor(core: DatabaseCore) {
    this.#core = core;
  }

  /**
   * Records one message from an agent. The message is redacted here, not at the call site: the
   * row is read back through IPC and the Team API, and an agent can quote what a tool gave it,
   * including a secret. A write never fails the turn that sent it: the caller catches.
   */
  submit(input: {
    agentId: string;
    type: AgentCommentaryType;
    message: string;
    runId?: string | null;
    createdAt?: string;
  }): string {
    const createdAt = input.createdAt ?? new Date().toISOString();
    const id = randomUUID();
    const message = redactText(input.message).slice(0, MESSAGE_LIMIT);
    this.#core.connection
      .prepare(
        `INSERT INTO agent_commentary (id, agent_id, type, message, run_id, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .run(id, input.agentId, input.type, message, input.runId ?? null, createdAt);
    logger.info("Agent commentary recorded.", { agentId: input.agentId, type: input.type });
    return id;
  }

  /**
   * Whether any commentary is already stored for one run. The automatic trigger reads this before
   * it starts a commentary turn, so one run gets at most one automatic comment.
   */
  hasForRun(runId: string): boolean {
    const row = this.#core.connection
      .prepare(`SELECT 1 AS one FROM agent_commentary WHERE run_id = ? LIMIT 1`)
      .get(runId);
    return row !== undefined;
  }

  /** The newest messages first, optionally of one agent or one type. An empty page is empty, not zeroes. */
  list(raw: AgentCommentaryInput): AgentCommentaryPage {
    const limit = raw.limit ?? AGENT_COMMENTARY_DEFAULT_LIMIT;
    const conditions: string[] = [];
    const params: (string | number)[] = [];
    if (raw.agentId !== undefined) {
      conditions.push("agent_id = ?");
      params.push(raw.agentId);
    }
    if (raw.type !== undefined) {
      conditions.push("type = ?");
      params.push(raw.type);
    }
    const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
    const rows = databaseRows(
      this.#core.connection
        .prepare(
          `SELECT id, agent_id, type, message, run_id, created_at FROM agent_commentary
           ${where} ORDER BY created_at DESC, id DESC LIMIT ?`,
        )
        .all(...params, limit),
    );
    return { commentary: rows.map((row) => commentaryRow(row)) };
  }
}
