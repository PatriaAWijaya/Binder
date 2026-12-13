import type { OpenBotMigration } from "./migration";
import { type DynamicRecord, isDynamicRecord, isNumber, isString } from "./runtime-values";

// Agent avatars become Embun in the stored seed as well as on screen (Patria, 13 Dec 2026).
// The picker before Embun offered shapes, eyes and pastel colours, and wrote the choice into
// `avatarSeed` as `<agentId>:face:<n>` (plush), `<agentId>:flat:<n>` (flat) or a candidate
// `<agentId>:avatar:<batch>:<n>`. The first-agent flow assigned `first-bot`, `first-bot:face:<n>`
// or `first-bot:flat:<n>`. Those seeds are rewritten to the Embun grammar
// `embun:v1:<finish>:<eye>:<variant>`, where the variant is the whole old seed, the finish is
// flat for a `:flat:` seed and plush otherwise, and the eye type is the one the seed hash
// already drew. That is exactly the reading the live code gives a legacy seed, so an agent
// draws the same Embun before and after this migration, and a peer that still sends the old
// seed draws the same Embun too. An explicit choice from before Embun therefore becomes the
// nearest Embun, with its finish and its identity kept. It is not kept as a shape from before
// Embun, and no choice in the new picker writes a legacy seed again.
//
// A pastel colour from the old picker is snapped to the nearest Embun hue anchor, as the body
// colour that anchor draws, with the nearest hue a released peer knows. The grey pastel has
// no hue and stays exactly as chosen, and so does any colour that is not an old pastel: a
// colour a person or an agent chose outside the old picker is theirs.
//
// An agent with a custom photo is not touched at all: not its seed, not its colour. The photo
// wins over the generated avatar, and if the photo is removed later the legacy seed still
// reads as the same Embun. A plain seed is left alone: it already draws Embun. Profile, chat,
// settings and `updatedAt` are never touched, so the sidebar does not read the migration as
// fresh activity. A legacy seed so long that the grammar form would pass the 128 characters a
// released peer accepts stays legacy and keeps drawing the same Embun through the live reading.
//
// The seed is rewritten in two places, and only there: the live roster
// (`projection_agents.agent_json`) and the newest roster event in `orchestration_events`, which
// is the source the startup repair reads the roster back from. Older roster events are left
// alone, as migration 73 left them. A seed published in `marketplace_agent_versions` is that
// listing's own face and is left alone; a plain listing seed already draws Embun.
//
// The hash and the eye derivation below are copies, frozen at v79, of `embunParams` in
// `packages/brand/src/embun-avatar.ts`. The copy keeps the migration the same when the live
// code changes, and a migration file may not import live code.

const LEGACY_PICKED_SEED_PATTERN = /:(?:face|flat):\d+$|:avatar:\d+:\d+$/;
const FIRST_AGENT_SEED_PATTERN = /^first-bot(?::(?:face|flat):\d+)?$/;
const LEGACY_FLAT_SEED_PATTERN = /:flat:\d+$/;
const AVATAR_SEED_MAX_LENGTH = 128;

/** The pastel colours of the picker before Embun, snapped to the nearest Embun hue anchor. */
const PASTEL_SNAP: Readonly<Record<string, { color: string; hue: number }>> = {
  "#fdb1a7": { color: "#d03952", hue: 0 },
  "#fbc093": { color: "#d07839", hue: 30 },
  "#f5ce86": { color: "#c4d039", hue: 55 },
  "#b9e092": { color: "#52d039", hue: 100 },
  "#9de4bc": { color: "#39d09e", hue: 150 },
  "#8bd6c0": { color: "#39d09e", hue: 150 },
  "#abd1ff": { color: "#3985d0", hue: 215 },
  "#abb9fe": { color: "#6b39d0", hue: 245 },
  "#c9bdfe": { color: "#d039b7", hue: 320 },
  "#fba4d8": { color: "#d039b7", hue: 320 },
  "#fec1d3": { color: "#d03952", hue: 0 },
  "#b1dff9": { color: "#3985d0", hue: 215 },
  "#b6c3e9": { color: "#3985d0", hue: 215 },
  "#f6a3ae": { color: "#d03952", hue: 0 },
  "#ddb99f": { color: "#d07839", hue: 30 },
  "#ecd4af": { color: "#d07839", hue: 30 },
};

function hashSeed(seed: string): number {
  let hash = 2166136261 >>> 0;
  for (let index = 0; index < seed.length; index += 1) {
    hash ^= seed.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function mulberry32(start: number): () => number {
  let state = start;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The eye type the seed hash draws, as `embunParams` derives it: the sixth roll. */
function eyeTypeForSeed(seed: string): 0 | 1 | 2 {
  const random = mulberry32(hashSeed(seed));
  random(); // belly
  random(); // nub height
  random(); // lean
  random(); // squash
  random(); // eye gap
  const eyeRoll = random();
  return eyeRoll < 1 / 3 ? 0 : eyeRoll < 2 / 3 ? 1 : 2;
}

function isLegacySeed(seed: string): boolean {
  return FIRST_AGENT_SEED_PATTERN.test(seed) || LEGACY_PICKED_SEED_PATTERN.test(seed);
}

/** The grammar seed for a legacy seed, or null when it needs no rewrite. */
function migratedSeed(seed: string): string | null {
  if (!isLegacySeed(seed)) return null;
  const finish = LEGACY_FLAT_SEED_PATTERN.test(seed) ? "flat" : "plush";
  const migrated = `embun:v1:${finish}:${eyeTypeForSeed(seed)}:${seed}`;
  return migrated.length <= AVATAR_SEED_MAX_LENGTH ? migrated : null;
}

interface AgentRewrite {
  readonly seed?: string;
  readonly color?: string;
  readonly hue?: number;
}

/** What one agent record becomes, or null when nothing about it changes. */
function rewriteFor(agent: DynamicRecord): AgentRewrite | null {
  if (!isString(agent.avatarSeed)) return null;
  if (agent.avatarUrl !== null && agent.avatarUrl !== undefined) return null;
  const rewrite: { seed?: string; color?: string; hue?: number } = {};
  const seed = migratedSeed(agent.avatarSeed);
  if (seed !== null) rewrite.seed = seed;
  if (isString(agent.avatarColor)) {
    const snap = PASTEL_SNAP[agent.avatarColor.toLowerCase()];
    if (snap) {
      rewrite.color = snap.color;
      rewrite.hue = snap.hue;
    }
  }
  return rewrite.seed === undefined && rewrite.color === undefined ? null : rewrite;
}

function applyRewrite(agent: DynamicRecord, rewrite: AgentRewrite): DynamicRecord {
  return {
    ...agent,
    ...(rewrite.seed === undefined ? {} : { avatarSeed: rewrite.seed }),
    ...(rewrite.color === undefined ? {} : { avatarColor: rewrite.color, avatarHue: rewrite.hue }),
  };
}

export const migration: OpenBotMigration = {
  version: 79,
  name: "embun-avatar-seeds",
  // Only rewrites JSON values; no schema change, no foreign-key pause, no vacuum.
  up: (db) => {
    const rewrites = new Map<string, AgentRewrite>();
    const consider = (agent: unknown, agentId: string) => {
      if (!isDynamicRecord(agent) || rewrites.has(agentId)) return;
      const rewrite = rewriteFor(agent);
      if (rewrite) rewrites.set(agentId, rewrite);
    };
    for (const row of db.prepare("SELECT agent_id, agent_json FROM projection_agents").all()) {
      if (!isDynamicRecord(row) || !isString(row.agent_id) || !isString(row.agent_json)) continue;
      let agent: unknown;
      try {
        agent = JSON.parse(row.agent_json);
      } catch {
        continue;
      }
      consider(agent, row.agent_id);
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
          if (isDynamicRecord(entry) && isString(entry.id)) consider(entry, entry.id);
        }
      }
    }
    if (rewrites.size === 0) return;
    const updateProjection = db.prepare("UPDATE projection_agents SET agent_json = ? WHERE agent_id = ?");
    for (const row of db.prepare("SELECT agent_id, agent_json FROM projection_agents").all()) {
      if (!isDynamicRecord(row) || !isString(row.agent_id) || !isString(row.agent_json)) continue;
      const rewrite = rewrites.get(row.agent_id);
      if (rewrite === undefined) continue;
      let agent: unknown;
      try {
        agent = JSON.parse(row.agent_json);
      } catch {
        continue;
      }
      if (!isDynamicRecord(agent)) continue;
      updateProjection.run(JSON.stringify(applyRewrite(agent, rewrite)), row.agent_id);
    }
    if (eventPayload !== null && eventSequence !== null && Array.isArray(eventPayload.agents)) {
      let changed = false;
      const agents = eventPayload.agents.map((entry) => {
        if (!isDynamicRecord(entry) || !isString(entry.id)) return entry;
        const rewrite = rewrites.get(entry.id);
        if (rewrite === undefined) return entry;
        changed = true;
        return applyRewrite(entry, rewrite);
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
