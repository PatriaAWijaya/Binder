import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import { Effect, Result, Semaphore } from "effect";
import { isMissingFileError } from "../backend/file-errors";
import { type PreferenceFileFailure, readPreferenceFile, writePreferenceFile } from "./preference-file";

export const CRM_AGENT_ACCESS_FILE = "openbot-crm-agent-access-v1.json";

const AGENT_LIMIT = 1000;

function decodeStored(parsed: unknown): { agents: string[] | null } | null {
  if (!isDynamicRecord(parsed) || parsed.version !== 1) return null;
  if (parsed.agents === null) return { agents: null };
  if (
    !Array.isArray(parsed.agents) ||
    parsed.agents.length > AGENT_LIMIT ||
    !parsed.agents.every((id) => typeof id === "string" && id.length > 0 && id.length <= 255)
  )
    return null;
  return { agents: [...new Set(parsed.agents)] };
}

/**
 * Which BINDER agents use the six CRM Studio MCP plugins, by agent id.
 *
 * `null` is each agent, also one added later: the state before this choice
 * existed, so an upgrade changes no agent's tools. A list names the only
 * agents that get CRM Studio MCP. A missing file reads as `null`. A file
 * that does not decode closes CRM Studio MCP to each agent until the user
 * sets a choice again, so damage never opens it. A session with no known
 * agent never gets it.
 *
 * A preference file rather than the database: no migration, and an older
 * build ignores it. Separate from the saved MCP access entries, which keep
 * their own meaning for saved rows.
 */
export class CrmAgentAccessStore {
  readonly #path: string;
  #agents: string[] | null = null;
  #closed = false;
  readonly #writes = Semaphore.makeUnsafe(1);

  constructor(path: string) {
    this.#path = path;
  }

  /** Returns false when the file exists and does not decode. */
  load(): Effect.Effect<boolean, PreferenceFileFailure> {
    return Effect.gen({ self: this }, function* () {
      const loaded = yield* Effect.result(readPreferenceFile(this.#path, decodeStored));
      if (Result.isSuccess(loaded)) {
        if (loaded.success) this.#agents = loaded.success.agents;
        this.#closed = loaded.success === null;
        return !this.#closed;
      }
      if (isMissingFileError(loaded.failure.cause)) return true;
      this.#closed = true;
      return false;
    });
  }

  /** Whether the agent gets CRM Studio MCP. `null` is a session with no known agent. */
  allows(agentId: string | null): boolean {
    if (this.#closed || agentId === null) return false;
    return this.#agents === null || this.#agents.includes(agentId);
  }

  /**
   * Saves one agent's choice. `currentAgentIds` names the real agents now:
   * turning one agent off from the all-agents state keeps each other current
   * agent on, and ids of agents that no longer exist drop out. Turning an
   * agent on in the all-agents state writes nothing.
   */
  readonly set = Effect.fn("CrmAgentAccessStore.set")(function* (
    this: CrmAgentAccessStore,
    agentId: string,
    enabled: boolean,
    currentAgentIds: readonly string[],
  ) {
    yield* this.#writes.withPermit(
      Effect.uninterruptible(
        Effect.gen({ self: this }, function* () {
          const current = new Set(currentAgentIds);
          const base = this.#closed ? [] : (this.#agents ?? [...current]);
          const next = new Set(base.filter((id) => current.has(id)));
          if (enabled) next.add(agentId);
          else next.delete(agentId);
          // Each current agent on again: back to the all-agents state, so an
          // agent added later starts on as it did before this choice existed.
          const agents = current.size > 0 && [...current].every((id) => next.has(id)) ? null : [...next];
          if (!this.#closed && agents === null && this.#agents === null) return;
          yield* writePreferenceFile(this.#path, { version: 1, agents });
          this.#agents = agents;
          this.#closed = false;
        }),
      ),
    );
  }).bind(this);
}
