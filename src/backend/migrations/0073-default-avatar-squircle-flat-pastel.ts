import type { OpenBotMigration } from "./migration";
import { type DynamicRecord, isDynamicRecord, isNumber, isString } from "./runtime-values";

// Default agent avatars become squircle, flat and pastel (Patria, 27 Nov 2026), for every user
// from now on, including agents that still carry the avatar the first-agent flow gave them. The
// new seed keeps the agent's expression: only the body shape, the style and the colour change.
//
// An agent is rewritten only when its seed is one the first-agent flow gave it -- a member of
// `FIRST_AGENT_AVATAR_SEEDS` (`first-bot:face:<n>`) or the `first-bot` fallback -- and it has no
// custom photo (`avatarUrl` null). Anything else is a choice and stays exactly as it is: a face
// picked in the picker (`<agentId>:face:<n>`, `<agentId>:flat:<n>`, `<agentId>:avatar:<n>`), the
// agent's own face (`avatarSeed` is the agent id), a seed an agent or the AI chose, and any photo.
// `avatarHue`, `avatarColor` and `updatedAt` are never touched: the pastel colour comes from the
// new code reading the same hue, and the sidebar must not read the migration as fresh activity.
//
// The seed is rewritten in two places, and only there: the live roster
// (`projection_agents.agent_json`) and the newest roster event in `orchestration_events`, which is
// the source the startup repair reads the roster back from. Older roster events are left alone:
// only the newest is ever read, and the next roster write prunes the older ones. Nothing else
// stores a roster seed that a reader trusts: a seed published in `marketplace_agent_versions` is
// that listing's own face and is left alone, as migration 13 left it.
//
// The new seed is `${agentId}:flat:<index>`, found by the same search the live
// `avatarSeedForFace` runs: the first seed whose face is a squircle with the agent's current
// expression. The shape, expression and hash below are copies, frozen at v73, of the derivation in
// `packages/brand/src/bloub-avatar.ts` and the shape and expression lists in
// `@norbert_bodziony/bloub@0.6.5`, as this migration shipped. The copy keeps the migration the
// same when the live code changes, and a migration file may not import live code.

// The Bloub shape list, in the order the package lists it. `goutte` is not a supported avatar
// shape: a seed that hashes to it falls back to the replacement below.
const SHAPES: readonly string[] = [
  "cercle",
  "galet",
  "squircle",
  "capsule",
  "triangle",
  "hexagone",
  "nuage",
  "goutte",
  "carre",
  "losange",
  "pentagone",
];
const SUPPORTED_SHAPES: readonly string[] = SHAPES.filter((shape) => shape !== "goutte");

// The Bloub expression list, in the order the package lists it.
const EXPRESSIONS: readonly string[] = [
  "neutre",
  "attentif",
  "surpris",
  "excite",
  "heureux",
  "hilare",
  "colere",
  "triste",
  "effraye",
  "mefiant",
  "confus",
  "curieux",
  "fier",
  "timide",
  "blase",
  "somnolent",
];

/** About 50 times the tries that one shape and eyes pair needs on average. */
const FACE_SEED_TRIES = 10_000;

function stableIndex(value: string, length: number): number {
  let hash = 0x811c9dc5;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0) % length;
}

function profileShape(seed: string): string {
  const stored = SHAPES[stableIndex(`${seed}:shape`, SHAPES.length)] ?? "cercle";
  if (stored !== "goutte") return stored;
  return SUPPORTED_SHAPES[stableIndex(`${seed}:shape:replacement`, SUPPORTED_SHAPES.length)] ?? "squircle";
}

function profileExpression(seed: string): string {
  return EXPRESSIONS[stableIndex(`${seed}:expression`, EXPRESSIONS.length)] ?? "neutre";
}

/** A flat seed that draws a squircle with `expression`, or null when none is found. */
function flatSquircleSeed(agentId: string, expression: string): string | null {
  for (let index = 0; index < FACE_SEED_TRIES; index += 1) {
    const candidate = `${agentId}:flat:${index}`;
    if (profileShape(candidate) === "squircle" && profileExpression(candidate) === expression) return candidate;
  }
  return null;
}

/** A seed the first-agent flow gave an agent: `first-bot:face:<n>`, or the `first-bot` fallback. */
function isDefaultAvatarSeed(seed: string): boolean {
  return seed === "first-bot" || /^first-bot:face:\d+$/.test(seed);
}

interface AvatarSeedCandidate {
  readonly agentId: string;
  readonly seed: string;
  readonly hasPhoto: boolean;
}

function readCandidate(agent: unknown, agentId: string): AvatarSeedCandidate | null {
  if (!isDynamicRecord(agent) || !isString(agent.avatarSeed)) return null;
  return {
    agentId,
    seed: agent.avatarSeed,
    hasPhoto: agent.avatarUrl !== null && agent.avatarUrl !== undefined,
  };
}

/** The new seed for each default agent, keyed by agent id. */
function renameDefaultSeeds(candidates: readonly AvatarSeedCandidate[]): Map<string, string> {
  const renames = new Map<string, string>();
  for (const candidate of candidates) {
    if (candidate.hasPhoto || !isDefaultAvatarSeed(candidate.seed)) continue;
    if (renames.has(candidate.agentId)) continue;
    const next = flatSquircleSeed(candidate.agentId, profileExpression(candidate.seed));
    if (next === null || next === candidate.seed) continue;
    renames.set(candidate.agentId, next);
  }
  return renames;
}

export const migration: OpenBotMigration = {
  version: 73,
  name: "default-avatar-squircle-flat-pastel",
  // Only rewrites two JSON values; no schema change, no foreign-key pause, no vacuum.
  up: (db) => {
    const candidates: AvatarSeedCandidate[] = [];
    for (const row of db.prepare("SELECT agent_id, agent_json FROM projection_agents").all()) {
      if (!isDynamicRecord(row) || !isString(row.agent_id) || !isString(row.agent_json)) continue;
      let agent: unknown;
      try {
        agent = JSON.parse(row.agent_json);
      } catch {
        continue;
      }
      const candidate = readCandidate(agent, row.agent_id);
      if (candidate) candidates.push(candidate);
    }
    const eventRow = db
      .prepare(
        `SELECT sequence, payload_json FROM orchestration_events
         WHERE aggregate_type = 'agents' AND aggregate_id = 'agents'
         ORDER BY sequence DESC LIMIT 1`,
      )
      .get();
    let eventPayload: DynamicRecord | null = null;
    let eventSequence: number | null = null;
    if (isDynamicRecord(eventRow) && isString(eventRow.payload_json) && isNumber(eventRow.sequence)) {
      let payload: unknown;
      try {
        payload = JSON.parse(eventRow.payload_json);
      } catch {
        payload = null;
      }
      if (isDynamicRecord(payload) && Array.isArray(payload.agents)) {
        eventPayload = payload;
        eventSequence = eventRow.sequence;
        for (const entry of payload.agents) {
          if (!isDynamicRecord(entry) || !isString(entry.id)) continue;
          const candidate = readCandidate(entry, entry.id);
          if (candidate) candidates.push(candidate);
        }
      }
    }
    const renames = renameDefaultSeeds(candidates);
    if (renames.size === 0) return;
    const updateProjection = db.prepare("UPDATE projection_agents SET agent_json = ? WHERE agent_id = ?");
    for (const row of db.prepare("SELECT agent_id, agent_json FROM projection_agents").all()) {
      if (!isDynamicRecord(row) || !isString(row.agent_id) || !isString(row.agent_json)) continue;
      const next = renames.get(row.agent_id);
      if (next === undefined) continue;
      let agent: unknown;
      try {
        agent = JSON.parse(row.agent_json);
      } catch {
        continue;
      }
      if (!isDynamicRecord(agent)) continue;
      updateProjection.run(JSON.stringify({ ...agent, avatarSeed: next }), row.agent_id);
    }
    if (eventPayload !== null && eventSequence !== null && Array.isArray(eventPayload.agents)) {
      let changed = false;
      const agents = eventPayload.agents.map((entry) => {
        if (!isDynamicRecord(entry) || !isString(entry.id)) return entry;
        const next = renames.get(entry.id);
        if (next === undefined) return entry;
        changed = true;
        return { ...entry, avatarSeed: next };
      });
      if (changed) {
        db.prepare(
          `UPDATE orchestration_events SET payload_json = ?
           WHERE aggregate_type = 'agents' AND aggregate_id = 'agents' AND sequence = ?`,
        ).run(JSON.stringify({ ...eventPayload, agents }), eventSequence);
      }
    }
  },
};
