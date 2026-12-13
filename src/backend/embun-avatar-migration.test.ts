// @vitest-environment node
import { DatabaseSync } from "node:sqlite";
import { embunAvatarSvg, migratedEmbunSeed } from "@openbot/brand/embun-avatar";
import { afterEach, describe, expect, it } from "vitest";
import { isDynamicRecord, isString } from "./migrations/runtime-values";
import { migrateOpenBotDatabase } from "./openbot-database-schema";

// Failure modes: a legacy seed keeps drawing a shape from before Embun, a custom photo is
// rewritten, a pastel colour from the old picker survives, profile or chat rows change, or the
// migrated seed draws a different Embun than the legacy seed drew. Migration 79 rewrites legacy
// seeds of agents without a photo to the Embun grammar seed that the live reading already
// draws, snaps old pastel colours to Embun hue anchors, and touches nothing else.
const databases: DatabaseSync[] = [];
afterEach(() => {
  for (const db of databases.splice(0)) db.close();
});

const NOW = "2026-12-13T15:08:00.000Z";
const LONG_LEGACY_SEED = `${"a".repeat(120)}:flat:1`;

interface SeedAgent {
  readonly id: string;
  readonly avatarSeed: string;
  readonly avatarHue: number | null;
  readonly avatarColor: string | null;
  readonly avatarUrl: string | null;
}

const AGENTS: readonly SeedAgent[] = [
  { id: "agent-first", avatarSeed: "first-bot:flat:27", avatarHue: 55, avatarColor: null, avatarUrl: null },
  { id: "agent-first-face", avatarSeed: "first-bot:face:193", avatarHue: null, avatarColor: null, avatarUrl: null },
  { id: "agent-first-plain", avatarSeed: "first-bot", avatarHue: null, avatarColor: null, avatarUrl: null },
  { id: "agent-picked", avatarSeed: "agent-picked:face:7", avatarHue: null, avatarColor: null, avatarUrl: null },
  {
    id: "agent-picked-flat",
    avatarSeed: "agent-picked-flat:flat:3",
    avatarHue: null,
    avatarColor: null,
    avatarUrl: null,
  },
  {
    id: "agent-candidate",
    avatarSeed: "agent-candidate:avatar:2:5",
    avatarHue: null,
    avatarColor: null,
    avatarUrl: null,
  },
  {
    id: "agent-pastel",
    avatarSeed: "agent-pastel:flat:9",
    avatarHue: 55,
    avatarColor: "#f5ce86",
    avatarUrl: null,
  },
  { id: "agent-grey", avatarSeed: "agent-grey", avatarHue: null, avatarColor: "#cecece", avatarUrl: null },
  {
    id: "agent-custom-color",
    avatarSeed: "agent-custom-color",
    avatarHue: null,
    avatarColor: "#123456",
    avatarUrl: null,
  },
  {
    id: "agent-photo",
    avatarSeed: "agent-photo:face:7",
    avatarHue: 55,
    avatarColor: "#f5ce86",
    avatarUrl: "agent-avatars/agent-photo/v1.webp",
  },
  { id: "agent-own", avatarSeed: "agent-own", avatarHue: null, avatarColor: null, avatarUrl: null },
  { id: "agent-long", avatarSeed: LONG_LEGACY_SEED, avatarHue: null, avatarColor: null, avatarUrl: null },
];

function agentJson(agent: SeedAgent): string {
  return JSON.stringify({
    id: agent.id,
    name: agent.id,
    title: "Synthetic",
    description: "Keep me",
    avatarSeed: agent.avatarSeed,
    avatarHue: agent.avatarHue,
    avatarColor: agent.avatarColor,
    avatarUrl: agent.avatarUrl,
    model: "codex",
    updatedAt: NOW,
  });
}

function databaseAt(version: number): DatabaseSync {
  const db = new DatabaseSync(":memory:");
  databases.push(db);
  db.exec("CREATE TABLE schema_migrations(version INTEGER PRIMARY KEY, applied_at TEXT NOT NULL)");
  db.exec(`CREATE TEMP TRIGGER stop_at_version BEFORE INSERT ON schema_migrations WHEN new.version > ${version}
    BEGIN SELECT RAISE(ABORT, 'fixture stop'); END;`);
  expect(() => migrateOpenBotDatabase(db)).toThrow(`migration to version ${version + 1} failed`);
  db.exec("DROP TRIGGER stop_at_version");
  return db;
}

function seed(db: DatabaseSync): void {
  AGENTS.forEach((agent, index) => {
    db.prepare(
      `INSERT INTO projection_agents
        (agent_id, thread_id, model, updated_at, sort_order, agent_json, last_event_sequence)
       VALUES (?, NULL, 'codex', ?, ?, ?, 2)`,
    ).run(agent.id, NOW, index, agentJson(agent));
  });
  const newest = JSON.stringify({ agents: AGENTS.map((agent) => JSON.parse(agentJson(agent))) });
  db.prepare(
    `INSERT INTO orchestration_events
      (event_id, command_id, aggregate_type, aggregate_id, event_type, occurred_at, payload_json)
     VALUES ('event-newest', 'command-newest', 'agents', 'agents', 'agent.updated', ?, ?)`,
  ).run(NOW, newest);
}

function roster(db: DatabaseSync): Map<string, SeedAgent & { name?: string; updatedAt?: string }> {
  const agents = new Map<string, SeedAgent & { name?: string; updatedAt?: string }>();
  for (const row of db.prepare("SELECT agent_json FROM projection_agents ORDER BY sort_order").all()) {
    if (!isDynamicRecord(row) || !isString(row.agent_json)) throw new Error("Not a roster row.");
    const parsed = JSON.parse(row.agent_json);
    if (!isDynamicRecord(parsed) || !isString(parsed.id) || !isString(parsed.avatarSeed)) {
      throw new Error("Not an agent.");
    }
    agents.set(parsed.id, {
      id: parsed.id,
      avatarSeed: parsed.avatarSeed,
      avatarHue: typeof parsed.avatarHue === "number" ? parsed.avatarHue : null,
      avatarColor: isString(parsed.avatarColor) ? parsed.avatarColor : null,
      avatarUrl: isString(parsed.avatarUrl) ? parsed.avatarUrl : null,
      name: isString(parsed.name) ? parsed.name : undefined,
      updatedAt: isString(parsed.updatedAt) ? parsed.updatedAt : undefined,
    });
  }
  return agents;
}

function migrated(): DatabaseSync {
  const db = databaseAt(78);
  seed(db);
  migrateOpenBotDatabase(db);
  return db;
}

describe("Embun avatar migration", () => {
  it("rewrites legacy seeds to the Embun grammar seed, in the roster and the newest roster event", () => {
    const db = migrated();
    const agents = roster(db);
    for (const before of AGENTS) {
      const agent = agents.get(before.id);
      const expected = before.avatarUrl ? null : migratedEmbunSeed(before.avatarSeed);
      expect(agent?.avatarSeed, before.id).toBe(expected ?? before.avatarSeed);
      expect(agent?.name).toBe(before.id);
      expect(agent?.updatedAt).toBe(NOW);
    }
    expect(agents.get("agent-first")?.avatarSeed).toMatch(/^embun:v1:flat:[0-2]:first-bot:flat:27$/);
    expect(agents.get("agent-picked")?.avatarSeed).toMatch(/^embun:v1:plush:[0-2]:agent-picked:face:7$/);
    const row = db
      .prepare(
        `SELECT payload_json FROM orchestration_events
         WHERE aggregate_type = 'agents' AND aggregate_id = 'agents' ORDER BY sequence DESC LIMIT 1`,
      )
      .get();
    if (!isDynamicRecord(row) || !isString(row.payload_json)) throw new Error("No roster event.");
    const payload = JSON.parse(row.payload_json);
    if (!isDynamicRecord(payload) || !Array.isArray(payload.agents)) throw new Error("Not a roster.");
    for (const entry of payload.agents) {
      if (!isDynamicRecord(entry) || !isString(entry.id)) throw new Error("Not an agent.");
      expect(entry.avatarSeed).toBe(agents.get(entry.id)?.avatarSeed);
    }
    expect(db.prepare("SELECT MAX(version) AS version FROM schema_migrations").get()).toEqual({ version: 79 });
    expect(db.prepare("PRAGMA integrity_check").get()).toEqual({ integrity_check: "ok" });
    expect(db.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
  });

  it("draws the same Embun from the migrated seed as from the legacy seed", () => {
    for (const before of AGENTS) {
      const migratedSeed = migratedEmbunSeed(before.avatarSeed);
      if (migratedSeed === null) continue;
      for (const size of [16, 32, 96]) {
        expect(embunAvatarSvg({ seed: migratedSeed, hue: before.avatarHue, size })).toBe(
          embunAvatarSvg({ seed: before.avatarSeed, hue: before.avatarHue, size }),
        );
      }
    }
  });

  it("snaps an old pastel colour to an Embun anchor and keeps grey and custom colours", () => {
    const agents = roster(migrated());
    expect(agents.get("agent-pastel")).toMatchObject({ avatarColor: "#c4d039", avatarHue: 55 });
    expect(agents.get("agent-grey")).toMatchObject({ avatarColor: "#cecece", avatarHue: null });
    expect(agents.get("agent-custom-color")).toMatchObject({ avatarColor: "#123456", avatarHue: null });
  });

  it("does not touch an agent with a custom photo, byte for byte", () => {
    const db = databaseAt(78);
    seed(db);
    const before = db.prepare("SELECT agent_json FROM projection_agents WHERE agent_id = 'agent-photo'").get();
    migrateOpenBotDatabase(db);
    const after = db.prepare("SELECT agent_json FROM projection_agents WHERE agent_id = 'agent-photo'").get();
    expect(after).toEqual(before);
  });

  it("changes nothing on a second start", () => {
    const db = migrated();
    const before = db.prepare("SELECT agent_id, agent_json FROM projection_agents ORDER BY agent_id").all();
    const eventsBefore = db.prepare("SELECT event_id, payload_json FROM orchestration_events ORDER BY event_id").all();
    migrateOpenBotDatabase(db);
    expect(db.prepare("SELECT agent_id, agent_json FROM projection_agents ORDER BY agent_id").all()).toEqual(before);
    expect(db.prepare("SELECT event_id, payload_json FROM orchestration_events ORDER BY event_id").all()).toEqual(
      eventsBefore,
    );
  });
});
