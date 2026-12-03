// @vitest-environment node
import { DatabaseSync, type SQLOutputValue } from "node:sqlite";
import { afterEach, describe, expect, it } from "vitest";
import { isDynamicRecord, isString } from "./migrations/runtime-values";
import { migrateOpenBotDatabase } from "./openbot-database-schema";

// Failure modes: a default avatar keeps its old seed, or an agent that chose its face loses it;
// a failed upgrade leaves the table or its marker; a newer or incomplete history is accepted; a
// run written after migration 73 stays through a second start. Migration 73 only rewrites the
// `avatarSeed` of agents that still carry a first-agent default, in the roster projection and in
// the newest roster event, and seeds no row.
//
// The derivation below re-implements the documented algorithm independently of the migration file:
// the FNV-1a hash and the shape and expression lists of `@norbert_bodziony/bloub@0.6.5`. The lab
// verifies the same seeds against the live `avatarSeedForFace`; this test verifies the selection,
// the wiring and the preservation.
const databases: DatabaseSync[] = [];
afterEach(() => {
  for (const db of databases.splice(0)) db.close();
});

const NOW = "2026-11-20T10:00:00.000Z";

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

function expectedSeed(agentId: string, expression: string): string {
  for (let index = 0; index < 10_000; index += 1) {
    const candidate = `${agentId}:flat:${index}`;
    if (profileShape(candidate) === "squircle" && profileExpression(candidate) === expression) return candidate;
  }
  throw new Error(`No flat squircle seed draws ${expression}.`);
}

function databaseAt(version: number): DatabaseSync {
  const db = new DatabaseSync(":memory:");
  databases.push(db);
  db.exec("CREATE TABLE schema_migrations(version INTEGER PRIMARY KEY, applied_at TEXT NOT NULL)");
  migrateUpTo(db, version);
  return db;
}

function migrateUpTo(db: DatabaseSync, version: number): void {
  db.exec(`CREATE TEMP TRIGGER stop_at_version BEFORE INSERT ON schema_migrations WHEN new.version > ${version}
    BEGIN SELECT RAISE(ABORT, 'fixture stop'); END;`);
  expect(() => migrateOpenBotDatabase(db)).toThrow(`migration to version ${version + 1} failed`);
  db.exec("DROP TRIGGER stop_at_version");
}

interface SeedAgent {
  readonly id: string;
  readonly avatarSeed: string;
  readonly avatarHue: number | null;
  readonly avatarColor: string | null;
  readonly avatarUrl: string | null;
}

const AGENTS: readonly SeedAgent[] = [
  { id: "agent-default-1", avatarSeed: "first-bot:face:193", avatarHue: null, avatarColor: null, avatarUrl: null },
  { id: "agent-default-2", avatarSeed: "first-bot", avatarHue: null, avatarColor: null, avatarUrl: null },
  { id: "agent-default-hue", avatarSeed: "first-bot:face:245", avatarHue: 30, avatarColor: null, avatarUrl: null },
  {
    id: "agent-default-color",
    avatarSeed: "first-bot:face:7",
    avatarHue: null,
    avatarColor: "#f27ba5",
    avatarUrl: null,
  },
  {
    id: "agent-photo",
    avatarSeed: "first-bot:face:245",
    avatarHue: null,
    avatarColor: null,
    avatarUrl: "agent-avatars/agent-photo/v1.webp",
  },
  { id: "agent-manual", avatarSeed: "agent-manual:face:7", avatarHue: null, avatarColor: null, avatarUrl: null },
  { id: "agent-manual-flat", avatarSeed: "agent-manual:flat:3", avatarHue: null, avatarColor: null, avatarUrl: null },
  { id: "agent-own", avatarSeed: "agent-own", avatarHue: null, avatarColor: null, avatarUrl: null },
  {
    id: "agent-random",
    avatarSeed: "550e8400-e29b-41d4-a716-446655440000",
    avatarHue: null,
    avatarColor: null,
    avatarUrl: null,
  },
];

const EVENT_ONLY: SeedAgent = {
  id: "agent-event-only",
  avatarSeed: "first-bot:face:100",
  avatarHue: null,
  avatarColor: null,
  avatarUrl: null,
};

function agentJson(agent: SeedAgent): string {
  return JSON.stringify({
    id: agent.id,
    name: agent.id,
    avatarSeed: agent.avatarSeed,
    avatarHue: agent.avatarHue,
    avatarColor: agent.avatarColor,
    avatarUrl: agent.avatarUrl,
    model: "codex",
    updatedAt: NOW,
  });
}

function seed(db: DatabaseSync): void {
  AGENTS.forEach((agent, index) => {
    db.prepare(
      `INSERT INTO projection_agents
        (agent_id, thread_id, model, updated_at, sort_order, agent_json, last_event_sequence)
       VALUES (?, NULL, 'codex', ?, ?, ?, 2)`,
    ).run(agent.id, NOW, index, agentJson(agent));
  });
  const older = JSON.stringify({
    agents: [JSON.parse(agentJson(AGENTS[0] ?? EVENT_ONLY)), JSON.parse(agentJson(AGENTS[4] ?? EVENT_ONLY))],
  });
  db.prepare(
    `INSERT INTO orchestration_events
      (event_id, command_id, aggregate_type, aggregate_id, event_type, occurred_at, payload_json)
     VALUES ('event-older', 'command-older', 'agents', 'agents', 'agent.updated', ?, ?)`,
  ).run(NOW, older);
  const newest = JSON.stringify({ agents: [...AGENTS, EVENT_ONLY].map((agent) => JSON.parse(agentJson(agent))) });
  db.prepare(
    `INSERT INTO orchestration_events
      (event_id, command_id, aggregate_type, aggregate_id, event_type, occurred_at, payload_json)
     VALUES ('event-newest', 'command-newest', 'agents', 'agents', 'agent.updated', ?, ?)`,
  ).run(NOW, newest);
}

type Contents = Record<string, Record<string, SQLOutputValue>[]>;

/** Every row of every table, by table name. */
function contents(db: DatabaseSync): Contents {
  const tables = db
    .prepare(
      `SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'
       AND name <> 'schema_migrations' AND name NOT LIKE 'agent_memory_search%' ORDER BY name`,
    )
    .all()
    .map((row) => String(row.name));
  return Object.fromEntries(tables.map((table) => [table, db.prepare(`SELECT * FROM "${table}"`).all()]));
}

function expectHealthy(db: DatabaseSync): void {
  expect(db.prepare("SELECT MAX(version) AS version FROM schema_migrations").get()).toEqual({ version: 76 });
  expect(db.prepare("PRAGMA foreign_keys").get()).toEqual({ foreign_keys: 1 });
  expect(db.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
  expect(db.prepare("PRAGMA integrity_check").get()).toEqual({ integrity_check: "ok" });
}

function textColumn(row: unknown, name: string): string {
  if (!isDynamicRecord(row) || !isString(row[name])) throw new Error(`Missing ${name}.`);
  return row[name];
}

function parseSeedAgent(value: unknown): SeedAgent {
  if (!isDynamicRecord(value)) throw new Error("Not an agent.");
  const { id, avatarSeed, avatarHue, avatarColor, avatarUrl } = value;
  if (!isString(id) || !isString(avatarSeed)) throw new Error("Not an agent.");
  if (avatarHue !== null && typeof avatarHue !== "number") throw new Error("Not an agent.");
  if (avatarColor !== null && !isString(avatarColor)) throw new Error("Not an agent.");
  if (avatarUrl !== null && !isString(avatarUrl)) throw new Error("Not an agent.");
  return { id, avatarSeed, avatarHue, avatarColor, avatarUrl };
}

function parseSeedAgents(value: unknown): SeedAgent[] {
  if (!isDynamicRecord(value) || !Array.isArray(value.agents)) throw new Error("Not a roster.");
  return value.agents.map((entry) => parseSeedAgent(entry));
}

function rosterAgents(db: DatabaseSync): SeedAgent[] {
  return db
    .prepare("SELECT agent_json FROM projection_agents ORDER BY sort_order")
    .all()
    .map((row) => parseSeedAgent(JSON.parse(textColumn(row, "agent_json"))));
}

function newestRosterAgents(db: DatabaseSync): SeedAgent[] {
  const row = db
    .prepare(
      `SELECT payload_json FROM orchestration_events
       WHERE aggregate_type = 'agents' AND aggregate_id = 'agents'
       ORDER BY sequence DESC LIMIT 1`,
    )
    .get();
  return parseSeedAgents(JSON.parse(textColumn(row, "payload_json")));
}

function migrated(): DatabaseSync {
  const db = databaseAt(72);
  seed(db);
  migrateOpenBotDatabase(db);
  return db;
}

describe("Default avatar migration", () => {
  it("rewrites only default seeds, in the roster and in the newest roster event", () => {
    const db = migrated();
    const agents = new Map(rosterAgents(db).map((agent) => [agent.id, agent]));
    const rewritten = ["agent-default-1", "agent-default-2", "agent-default-hue", "agent-default-color"];
    for (const id of rewritten) {
      const agent = agents.get(id);
      const before = AGENTS.find((seed) => seed.id === id) ?? EVENT_ONLY;
      expect(agent?.avatarSeed).toBe(expectedSeed(id, profileExpression(before.avatarSeed)));
      expect(profileShape(agent?.avatarSeed ?? "")).toBe("squircle");
      expect(agent?.avatarSeed.endsWith(":flat:0") || /:flat:\d+$/.test(agent?.avatarSeed ?? "")).toBe(true);
      expect(agent?.avatarHue).toBe(before.avatarHue);
      expect(agent?.avatarColor).toBe(before.avatarColor);
      expect(agent?.avatarUrl).toBe(before.avatarUrl);
    }
    const untouched = ["agent-photo", "agent-manual", "agent-manual-flat", "agent-own", "agent-random"];
    for (const id of untouched) {
      const agent = agents.get(id);
      const before = AGENTS.find((seed) => seed.id === id) ?? EVENT_ONLY;
      expect(agent?.avatarSeed).toBe(before.avatarSeed);
      expect(agent?.avatarHue).toBe(before.avatarHue);
      expect(agent?.avatarColor).toBe(before.avatarColor);
      expect(agent?.avatarUrl).toBe(before.avatarUrl);
    }
    const eventAgents = new Map(newestRosterAgents(db).map((agent) => [agent.id, agent]));
    for (const id of rewritten) {
      const before = AGENTS.find((seed) => seed.id === id) ?? EVENT_ONLY;
      expect(eventAgents.get(id)?.avatarSeed).toBe(expectedSeed(id, profileExpression(before.avatarSeed)));
    }
    for (const id of untouched) {
      const before = AGENTS.find((seed) => seed.id === id) ?? EVENT_ONLY;
      expect(eventAgents.get(id)?.avatarSeed).toBe(before.avatarSeed);
    }
    expect(eventAgents.get("agent-event-only")?.avatarSeed).toBe(
      expectedSeed("agent-event-only", profileExpression(EVENT_ONLY.avatarSeed)),
    );
    const older = db.prepare("SELECT payload_json FROM orchestration_events WHERE event_id = 'event-older'").get();
    const olderAgents = parseSeedAgents(JSON.parse(textColumn(older, "payload_json")));
    expect(olderAgents.map((agent) => agent.avatarSeed)).toEqual(["first-bot:face:193", "first-bot:face:245"]);
    expectHealthy(db);
  });

  it("changes nothing on a second start", () => {
    const db = migrated();
    const before = contents(db);
    migrateOpenBotDatabase(db);
    expect(contents(db)).toEqual(before);
    expectHealthy(db);
  });

  it("keeps every other row, and only the rewritten rows change", () => {
    const db = databaseAt(72);
    seed(db);
    const before = contents(db);
    migrateOpenBotDatabase(db);
    const after = contents(db);
    const rewritten = new Set(["agent-default-1", "agent-default-2", "agent-default-hue", "agent-default-color"]);
    const expectedAgents = (before.projection_agents ?? []).map((row) => {
      const parsed = JSON.parse(String(row.agent_json));
      if (!isDynamicRecord(parsed)) throw new Error("Not an agent.");
      const agent = parseSeedAgent(parsed);
      if (!rewritten.has(agent.id)) return row;
      return {
        ...row,
        agent_json: JSON.stringify({
          ...parsed,
          avatarSeed: expectedSeed(agent.id, profileExpression(agent.avatarSeed)),
        }),
      };
    });
    expect(after.projection_agents).toEqual(expectedAgents);
    const expectedEvents = (before.orchestration_events ?? []).map((row) => {
      if (row.event_id !== "event-newest") return row;
      const parsed = JSON.parse(String(row.payload_json));
      if (!isDynamicRecord(parsed) || !Array.isArray(parsed.agents)) throw new Error("Not a payload.");
      const agents = parseSeedAgents(parsed);
      const byId = new Map(agents.map((agent) => [agent.id, agent]));
      return {
        ...row,
        payload_json: JSON.stringify({
          ...parsed,
          agents: parsed.agents.map((entry) => {
            if (!isDynamicRecord(entry) || !isString(entry.id)) return entry;
            const agent = byId.get(entry.id);
            if (agent === undefined) return entry;
            if (!rewritten.has(agent.id) && agent.id !== "agent-event-only") return entry;
            return { ...entry, avatarSeed: expectedSeed(agent.id, profileExpression(agent.avatarSeed)) };
          }),
        }),
      };
    });
    expect(after.orchestration_events).toEqual(expectedEvents);
    for (const table of Object.keys(after)) {
      if (table === "projection_agents" || table === "orchestration_events") continue;
      // Migration 74 adds these tables and this column after the before snapshot.
      if (
        table === "company_direction" ||
        table === "direction_qa" ||
        table === "org_analysis" ||
        table === "org_analysis_division" ||
        table === "org_proposal" ||
        table === "company_membership"
      )
        continue;
      expect(after[table]).toEqual(before[table]);
    }
    // Migration 74 adds these tables, empty: no direction existed before it.
    expect(after.company_direction).toEqual([]);
    expect(after.direction_qa).toEqual([]);
    expect(after.org_analysis).toEqual([]);
    expect(after.org_analysis_division).toEqual([]);
    expect(after.org_proposal).toEqual([]);
    expect(after.company_membership).toEqual(
      (before.company_membership ?? []).map((row) => ({ ...row, jobdesk: null })),
    );
    expectHealthy(db);
  });

  it("rolls back the marker after a late failure, then retries", () => {
    const db = databaseAt(72);
    seed(db);
    const before = contents(db);
    db.exec(`CREATE TEMP TRIGGER fail_marker BEFORE INSERT ON schema_migrations WHEN new.version=73
      BEGIN SELECT RAISE(ABORT, 'late failure'); END;`);
    expect(() => migrateOpenBotDatabase(db)).toThrow("migration to version 73 failed");
    expect(contents(db)).toEqual(before);
    expect(db.prepare("SELECT version FROM schema_migrations WHERE version=73").all()).toEqual([]);
    expect(db.prepare("PRAGMA foreign_keys").get()).toEqual({ foreign_keys: 1 });
    db.exec("DROP TRIGGER fail_marker");
    migrateOpenBotDatabase(db);
    expect(rosterAgents(db).find((agent) => agent.id === "agent-default-1")?.avatarSeed).toBe(
      expectedSeed("agent-default-1", profileExpression("first-bot:face:193")),
    );
    expectHealthy(db);
  });

  it("rejects newer and incomplete migration histories before it rewrites a seed", () => {
    const db = databaseAt(72);
    seed(db);
    const before = contents(db);
    db.exec("INSERT INTO schema_migrations VALUES(77,'now')");
    expect(() => migrateOpenBotDatabase(db)).toThrow("newer than this application supports");
    db.exec("DELETE FROM schema_migrations WHERE version=77; DELETE FROM schema_migrations WHERE version=20");
    expect(() => migrateOpenBotDatabase(db)).toThrow("missing version 20");
    expect(contents(db)).toEqual(before);
    expect(rosterAgents(db).find((agent) => agent.id === "agent-default-1")?.avatarSeed).toBe("first-bot:face:193");
  });

  it("refuses to open a version 76 database in an older application", () => {
    const db = migrated();
    const after = contents(db);
    db.exec("INSERT INTO schema_migrations VALUES(77,'now')");
    expect(() => migrateOpenBotDatabase(db)).toThrow("newer than this application supports");
    expect(contents(db)).toEqual(after);
  });
});
