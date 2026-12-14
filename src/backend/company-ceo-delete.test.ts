// @vitest-environment node
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { CompanyStore } from "./company/company-store";
import { runCauseEffect } from "./effect-boundary";
import { OpenBotDatabase } from "./openbot-database";

// Synthetic data only: a temporary database, a synthetic company, synthetic agents.
// Deleting the CEO must leave the company and its divisions standing, clear the CEO
// contract and the membership, clear report lines that pointed at the CEO, and let a
// new CEO be contracted. The prune heals a company an older build left orphaned.
const roots: string[] = [];
afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

const NOW = "2026-12-14T06:32:00.000Z";

async function syntheticCompany() {
  const root = mkdtempSync(join(tmpdir(), "binder-ceo-delete-"));
  roots.push(root);
  const database = new OpenBotDatabase(root);
  await runCauseEffect(database.initialize());
  const store = new CompanyStore({ database });
  const { row: company } = store.seedCompany("server-synthetic", "Synthetic Co");
  const db = database.connection;
  const division = store.createDivision(company.id, "Operations", null);
  const member = (agentId: string, orgRole: string, divisionId: string | null, reportsTo: string | null) => {
    db.prepare(
      `INSERT INTO company_membership
        (id, company_id, principal_type, principal_id, org_role, human_role, division_id, team_id,
         job_title, job_level, jobdesk, reports_to_member_id, status, created_at, updated_at)
       VALUES (?, ?, 'agent', ?, ?, NULL, ?, NULL, NULL, NULL, NULL, ?, 'active', ?, ?)`,
    ).run(agentId.padEnd(32, "0"), company.id, agentId, orgRole, divisionId, reportsTo, NOW, NOW);
  };
  member("ceo-old", "ceo", null, null);
  member("head-1", "division_head", division.id, "ceo-old");
  member("agent-1", "member", division.id, "head-1");
  store.setCeoContract(company.id, {
    ceoAgentId: "ceo-old",
    ceoProvider: "synthetic",
    ceoModel: "synthetic-model",
    ceoContractedAt: NOW,
    ceoContractedBy: "owner-1",
  });
  return { database, store, company, division, db };
}

describe("deleting the CEO agent", () => {
  it("clears membership, contract and report lines, keeps company and division, allows a new CEO", async () => {
    const { database, store, company, division, db } = await syntheticCompany();
    database.hardDeleteAgent("agents:hard-delete:synthetic", "ceo-old", null, []);

    const members = store.listMembers(company.id);
    expect(members.map((entry) => entry.principalId).sort()).toEqual(["agent-1", "head-1"]);
    expect(members.find((entry) => entry.principalId === "head-1")?.reportsToMemberId).toBeNull();
    expect(store.listDivisions(company.id).map((entry) => entry.id)).toEqual([division.id]);

    const row = db.prepare("SELECT ceo_agent_id, ceo_model FROM company WHERE id = ?").get(company.id);
    expect(row?.ceo_agent_id).toBeNull();
    expect(row?.ceo_model).toBeNull();

    // Hiring a new CEO works on the cleaned company.
    const updated = store.setCeoContract(company.id, {
      ceoAgentId: "head-1",
      ceoProvider: "synthetic",
      ceoModel: "synthetic-model-2",
      ceoContractedAt: NOW,
      ceoContractedBy: "owner-1",
    });
    expect(updated.id).toBe(company.id);
    const after = db.prepare("SELECT ceo_agent_id FROM company WHERE id = ?").get(company.id);
    expect(after?.ceo_agent_id).toBe("head-1");
  });

  it("prunes an orphaned CEO contract and membership left by an older build", async () => {
    const { store, company, db } = await syntheticCompany();
    const pruned = store.pruneMissingAgentMembers(company.id, new Set(["head-1", "agent-1"]));
    expect(pruned).toBe(true);
    expect(
      store
        .listMembers(company.id)
        .map((entry) => entry.principalId)
        .sort(),
    ).toEqual(["agent-1", "head-1"]);
    const row = db.prepare("SELECT ceo_agent_id FROM company WHERE id = ?").get(company.id);
    expect(row?.ceo_agent_id).toBeNull();
    expect(store.pruneMissingAgentMembers(company.id, new Set(["head-1", "agent-1"]))).toBe(false);
  });
});
