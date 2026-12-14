import { randomBytes } from "node:crypto";
import type {
  BudgetPoliciesPage,
  BudgetPolicy,
  CompanyAgentOrgNode,
  CompanyDeleteResult,
  CompanyDivisionRow,
  CompanyGrant,
  CompanyHumanOrgNode,
  CompanyInviteRow,
  CompanyJoinRequestRow,
  CompanyMemberRow,
  CompanyOrg,
  CompanyRow,
  CompanyTeamRow,
  SaveBudgetPoliciesInput,
} from "@openbot/contracts/ipc";
import type { DynamicRecord } from "@openbot/contracts/runtime-values";
import { sourceText } from "@openbot/i18n/source";
import {
  checkedColumn,
  databaseRow,
  databaseRows,
  optionalStringColumn,
  requiredNumberColumn,
  requiredStringColumn,
} from "../database/database-rows";
import { withTransaction } from "../database/sqlite-transaction";
import type { OpenBotDatabase } from "../openbot-database";
import { CompanyError } from "./company-errors";

/**
 * The organisation tables of `openbot.db` (see `migrations/0066-company.ts`). Synchronous SQL;
 * each write is one transaction. A failure the reader can correct throws `CompanyError`; any other
 * error is a fault. This store knows nothing of server roles, agents, or events: the service above
 * it owns those.
 */

export interface CompanyStoreOptions {
  database: OpenBotDatabase;
  now?: () => Date;
}

function newCompanyId(): string {
  return randomBytes(16).toString("hex");
}

/** The stable short prefix of a company, from its server name, with a number when it clashes. */
function deriveCompanyPrefix(serverName: string, taken: (prefix: string) => boolean): string {
  const base =
    serverName
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/gu, "")
      .toLowerCase()
      .replace(/[^a-z0-9]/gu, "")
      .slice(0, 12) || "company";
  if (!taken(base)) return base;
  for (let suffix = 2; suffix < 100; suffix += 1) {
    const candidate = `${base}${suffix}`;
    if (!taken(candidate)) return candidate;
  }
  return `${base}${Date.now() % 100_000}`;
}

function missing(what: string): CompanyError {
  return new CompanyError("missing", sourceText("error.team.companyMissing", { what }));
}

function companyRow(row: DynamicRecord): CompanyRow {
  const firstDirection = optionalStringColumn(row, "ceo_first_direction");
  return {
    id: requiredStringColumn(row, "id"),
    serverId: requiredStringColumn(row, "server_id"),
    name: requiredStringColumn(row, "name"),
    description: optionalStringColumn(row, "description"),
    prefix: requiredStringColumn(row, "prefix"),
    status: checkedColumn(row, "status", ["active", "paused", "archived"] as const),
    pauseReason: optionalStringColumn(row, "pause_reason"),
    pausedAt: optionalStringColumn(row, "paused_at"),
    budgetMonthlyCents: requiredNumberColumn(row, "budget_monthly_cents"),
    spentMonthlyCents: requiredNumberColumn(row, "spent_monthly_cents"),
    requireBoardApprovalForNewAgents: requiredNumberColumn(row, "require_board_approval_for_new_agents") === 1,
    createdAt: requiredStringColumn(row, "created_at"),
    updatedAt: requiredStringColumn(row, "updated_at"),
    ceoAgentId: optionalStringColumn(row, "ceo_agent_id"),
    ceoProvider: optionalStringColumn(row, "ceo_provider"),
    ceoModel: optionalStringColumn(row, "ceo_model"),
    ceoContractedAt: optionalStringColumn(row, "ceo_contracted_at"),
    ceoContractedBy: optionalStringColumn(row, "ceo_contracted_by"),
    ceoFirstDirection:
      firstDirection === null
        ? null
        : checkedColumn({ ceo_first_direction: firstDirection }, "ceo_first_direction", [
            "interview",
            "task",
            "dismissed",
          ] as const),
    ceoFirstDirectionAt: optionalStringColumn(row, "ceo_first_direction_at"),
  };
}

function budgetPolicyRow(row: DynamicRecord): BudgetPolicy {
  return {
    id: requiredStringColumn(row, "id"),
    scopeKind: checkedColumn(row, "scope_kind", ["ceo", "division-shared", "division-per-model"] as const),
    scopeId: optionalStringColumn(row, "scope_id"),
    model: optionalStringColumn(row, "model"),
    budgetMonthlyCents: requiredNumberColumn(row, "budget_monthly_cents"),
    paused: requiredNumberColumn(row, "paused") === 1,
    pausedAt: optionalStringColumn(row, "paused_at"),
    notifiedAt: optionalStringColumn(row, "notified_at"),
    createdAt: requiredStringColumn(row, "created_at"),
    updatedAt: requiredStringColumn(row, "updated_at"),
  };
}

function memberRow(row: DynamicRecord): CompanyMemberRow {
  const orgRole = optionalStringColumn(row, "org_role");
  const humanRole = optionalStringColumn(row, "human_role");
  return {
    principalType: checkedColumn(row, "principal_type", ["user", "agent"] as const),
    principalId: requiredStringColumn(row, "principal_id"),
    orgRole:
      orgRole === null
        ? null
        : checkedColumn({ org_role: orgRole }, "org_role", ["ceo", "division_head", "team_lead", "member"] as const),
    humanRole:
      humanRole === null
        ? null
        : checkedColumn({ human_role: humanRole }, "human_role", ["owner", "admin", "operator", "viewer"] as const),
    divisionId: optionalStringColumn(row, "division_id"),
    teamId: optionalStringColumn(row, "team_id"),
    jobTitle: optionalStringColumn(row, "job_title"),
    jobLevel: optionalStringColumn(row, "job_level"),
    jobdesk: optionalStringColumn(row, "jobdesk"),
    reportsToMemberId: optionalStringColumn(row, "reports_to_member_id"),
    status: checkedColumn(row, "status", ["active", "suspended", "archived"] as const),
    createdAt: requiredStringColumn(row, "created_at"),
    updatedAt: requiredStringColumn(row, "updated_at"),
  };
}

function divisionRow(row: DynamicRecord): CompanyDivisionRow {
  return {
    id: requiredStringColumn(row, "id"),
    name: requiredStringColumn(row, "name"),
    description: optionalStringColumn(row, "description"),
    status: checkedColumn(row, "status", ["active", "archived"] as const),
    // The linked model (T4, migration 75): NULL on a row from before it, and on a
    // division no model is linked to yet.
    modelProvider: optionalStringColumn(row, "model_provider"),
    modelModel: optionalStringColumn(row, "model_model"),
    createdAt: requiredStringColumn(row, "created_at"),
    updatedAt: requiredStringColumn(row, "updated_at"),
  };
}

function teamRow(row: DynamicRecord): CompanyTeamRow {
  return {
    id: requiredStringColumn(row, "id"),
    divisionId: optionalStringColumn(row, "division_id"),
    name: requiredStringColumn(row, "name"),
    description: optionalStringColumn(row, "description"),
    status: checkedColumn(row, "status", ["active", "archived"] as const),
    createdAt: requiredStringColumn(row, "created_at"),
    updatedAt: requiredStringColumn(row, "updated_at"),
  };
}

function inviteRow(row: DynamicRecord): CompanyInviteRow {
  const humanRole = optionalStringColumn(row, "human_role");
  return {
    id: requiredStringColumn(row, "id"),
    allowedJoinTypes: checkedColumn(row, "allowed_join_types", ["human", "agent", "both"] as const),
    humanRole:
      humanRole === null
        ? null
        : checkedColumn({ human_role: humanRole }, "human_role", ["owner", "admin", "operator", "viewer"] as const),
    divisionId: optionalStringColumn(row, "division_id"),
    teamId: optionalStringColumn(row, "team_id"),
    invitedEmail: optionalStringColumn(row, "invited_email"),
    deliveryStatus: checkedColumn(row, "delivery_status", ["manual", "sent", "failed"] as const),
    expiresAt: requiredStringColumn(row, "expires_at"),
    revokedAt: optionalStringColumn(row, "revoked_at"),
    acceptedAt: optionalStringColumn(row, "accepted_at"),
    createdAt: requiredStringColumn(row, "created_at"),
    updatedAt: requiredStringColumn(row, "updated_at"),
  };
}

function joinRequestRow(row: DynamicRecord): CompanyJoinRequestRow {
  return {
    id: requiredStringColumn(row, "id"),
    inviteId: requiredStringColumn(row, "invite_id"),
    requestType: checkedColumn(row, "request_type", ["human", "agent"] as const),
    status: checkedColumn(row, "status", ["pending_approval", "approved", "rejected"] as const),
    requestEmail: optionalStringColumn(row, "request_email_snapshot"),
    agentName: optionalStringColumn(row, "agent_name"),
    adapterType: optionalStringColumn(row, "adapter_type"),
    capabilities: optionalStringColumn(row, "capabilities"),
    createdAgentId: optionalStringColumn(row, "created_agent_id"),
    approvedAt: optionalStringColumn(row, "approved_at"),
    rejectedAt: optionalStringColumn(row, "rejected_at"),
    createdAt: requiredStringColumn(row, "created_at"),
    updatedAt: requiredStringColumn(row, "updated_at"),
  };
}

export class CompanyStore {
  readonly #database: OpenBotDatabase;
  readonly #now: () => Date;

  constructor(options: CompanyStoreOptions) {
    this.#database = options.database;
    this.#now = options.now ?? (() => new Date());
  }

  /** Read at each use: the facade can open a new connection after a repair. */
  get db() {
    return this.#database.connection;
  }

  timestamp(): string {
    return this.#now().toISOString();
  }

  transaction<T>(work: () => T): T {
    return withTransaction(this.db, work);
  }

  // --- Company -------------------------------------------------------------------------------

  company(): CompanyRow | null {
    const row = databaseRow(this.db.prepare("SELECT * FROM company ORDER BY created_at ASC LIMIT 1").get());
    return row ? companyRow(row) : null;
  }

  companyByServerId(serverId: string): CompanyRow | null {
    const row = databaseRow(this.db.prepare("SELECT * FROM company WHERE server_id = ?").get(serverId));
    return row ? companyRow(row) : null;
  }

  prefixTaken(prefix: string, exceptId?: string): boolean {
    const row = databaseRow(this.db.prepare("SELECT id FROM company WHERE prefix = ?").get(prefix));
    return row !== null && requiredStringColumn(row, "id") !== exceptId;
  }

  /**
   * The seed of D14: one row for this server, or the row that is already there. Returns whether a
   * row was written, so a second start writes nothing.
   */
  seedCompany(serverId: string, serverName: string): { row: CompanyRow; created: boolean } {
    return this.transaction(() => {
      const existing = this.companyByServerId(serverId);
      if (existing) return { row: existing, created: false };
      const now = this.timestamp();
      const row: CompanyRow = {
        id: newCompanyId(),
        serverId,
        name: serverName,
        description: null,
        prefix: deriveCompanyPrefix(serverName, (prefix) => this.prefixTaken(prefix)),
        status: "active",
        pauseReason: null,
        pausedAt: null,
        budgetMonthlyCents: 0,
        spentMonthlyCents: 0,
        requireBoardApprovalForNewAgents: false,
        createdAt: now,
        updatedAt: now,
      };
      this.db
        .prepare(
          "INSERT INTO company (id, server_id, name, description, prefix, status, pause_reason, paused_at, budget_monthly_cents, spent_monthly_cents, require_board_approval_for_new_agents, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        )
        .run(
          row.id,
          row.serverId,
          row.name,
          row.description,
          row.prefix,
          row.status,
          row.pauseReason,
          row.pausedAt,
          row.budgetMonthlyCents,
          row.spentMonthlyCents,
          row.requireBoardApprovalForNewAgents ? 1 : 0,
          row.createdAt,
          row.updatedAt,
        );
      return { row, created: true };
    });
  }

  updateCompany(
    id: string,
    patch: Partial<
      Pick<
        CompanyRow,
        | "name"
        | "description"
        | "prefix"
        | "status"
        | "pauseReason"
        | "pausedAt"
        | "budgetMonthlyCents"
        | "requireBoardApprovalForNewAgents"
      >
    >,
  ): CompanyRow {
    return this.transaction(() => {
      const current = this.company();
      if (!current || current.id !== id) throw missing("company");
      const next: CompanyRow = { ...current, ...patch, updatedAt: this.timestamp() };
      this.db
        .prepare(
          "UPDATE company SET name = ?, description = ?, prefix = ?, status = ?, pause_reason = ?, paused_at = ?, budget_monthly_cents = ?, spent_monthly_cents = ?, require_board_approval_for_new_agents = ?, updated_at = ? WHERE id = ?",
        )
        .run(
          next.name,
          next.description,
          next.prefix,
          next.status,
          next.pauseReason,
          next.pausedAt,
          next.budgetMonthlyCents,
          next.spentMonthlyCents,
          next.requireBoardApprovalForNewAgents ? 1 : 0,
          next.updatedAt,
          next.id,
        );
      return next;
    });
  }

  /**
   * Writes the CEO contract columns (migration 68, B3). The caller runs the demotion and the
   * promotion in the same transaction, so this is a plain write, not a second transaction: the
   * nested call runs in a savepoint when the transaction already runs.
   */
  setCeoContract(
    id: string,
    contract: {
      ceoAgentId: string;
      ceoProvider: string;
      ceoModel: string;
      ceoContractedAt: string;
      ceoContractedBy: string;
    },
  ): CompanyRow {
    return this.transaction(() => {
      const current = this.company();
      if (!current || current.id !== id) throw missing("company");
      const now = this.timestamp();
      this.db
        .prepare(
          "UPDATE company SET ceo_agent_id = ?, ceo_provider = ?, ceo_model = ?, ceo_contracted_at = ?, ceo_contracted_by = ?, updated_at = ? WHERE id = ?",
        )
        .run(
          contract.ceoAgentId,
          contract.ceoProvider,
          contract.ceoModel,
          contract.ceoContractedAt,
          contract.ceoContractedBy,
          now,
          current.id,
        );
      const updated = this.company();
      if (!updated) throw missing("company");
      return updated;
    });
  }

  /**
   * Writes the CEO first-direction columns (migration 69, B6). A plain write, like
   * `setCeoContract`: the caller does not nest it in a second transaction. The direction and
   * its timestamp are stamped together, from this store's clock.
   */
  setCeoFirstDirection(id: string, direction: "interview" | "task" | "dismissed"): CompanyRow {
    return this.transaction(() => {
      const current = this.company();
      if (!current || current.id !== id) throw missing("company");
      const now = this.timestamp();
      this.db
        .prepare("UPDATE company SET ceo_first_direction = ?, ceo_first_direction_at = ?, updated_at = ? WHERE id = ?")
        .run(direction, now, now, current.id);
      const updated = this.company();
      if (!updated) throw missing("company");
      return updated;
    });
  }

  // --- Budget policies (Q11) -------------------------------------------------------------------

  listBudgetPolicies(): BudgetPolicy[] {
    return databaseRows(
      this.db.prepare("SELECT * FROM budget_policy ORDER BY scope_kind ASC, scope_id ASC, model ASC").all(),
    ).map(budgetPolicyRow);
  }

  budgetPolicy(id: string): BudgetPolicy {
    const row = databaseRow(this.db.prepare("SELECT * FROM budget_policy WHERE id = ?").get(id));
    if (!row) throw missing("budget policy");
    return budgetPolicyRow(row);
  }

  /**
   * The policy of one scope, or null. SQLite treats NULLs as distinct in a unique index, so the
   * (scope_kind, scope_id, model) index does not stop two CEO rows (both NULL scope and model):
   * the upsert below always looks the scope up first, in the same transaction as the write.
   */
  budgetPolicyByScope(
    scopeKind: BudgetPolicy["scopeKind"],
    scopeId: string | null,
    model: string | null,
  ): BudgetPolicy | null {
    const row = databaseRow(
      this.db
        .prepare("SELECT * FROM budget_policy WHERE scope_kind = ? AND scope_id IS ? AND model IS ?")
        .get(scopeKind, scopeId, model),
    );
    return row ? budgetPolicyRow(row) : null;
  }

  /**
   * Saves the whole budget page in one transaction: the division modes first (a mode change
   * deletes the other mode's rows of that division), then the policy rows (upsert by id, else by
   * scope), then the company total, which is the sum of these rows (Q11-(d)). A pause set here
   * keeps its `notified_at` until the gate writes it; a resume clears both stamps, so a later
   * pause notifies again.
   */
  saveBudgetPolicies(input: SaveBudgetPoliciesInput): BudgetPoliciesPage {
    return this.transaction(() => {
      const company = this.company();
      if (!company) throw missing("company");
      const now = this.timestamp();
      for (const mode of input.divisionModes ?? []) {
        this.division(mode.divisionId);
        const other = mode.mode === "shared" ? "division-per-model" : "division-shared";
        this.db.prepare("DELETE FROM budget_policy WHERE scope_kind = ? AND scope_id = ?").run(other, mode.divisionId);
      }
      for (const policy of input.policies) {
        if (policy.scopeKind !== "ceo") this.division(policy.scopeId ?? "");
        const scopeId = policy.scopeId ?? null;
        const model = policy.model ?? null;
        const existing = policy.id
          ? databaseRow(this.db.prepare("SELECT * FROM budget_policy WHERE id = ?").get(policy.id))
          : null;
        const byScope = existing === null ? this.budgetPolicyByScope(policy.scopeKind, scopeId, model) : null;
        const current = existing ? budgetPolicyRow(existing) : byScope;
        if (current) {
          const paused = policy.paused ?? current.paused;
          this.db
            .prepare(
              "UPDATE budget_policy SET budget_monthly_cents = ?, paused = ?, paused_at = ?, notified_at = ?, updated_at = ? WHERE id = ?",
            )
            .run(
              policy.budgetMonthlyCents,
              paused ? 1 : 0,
              paused ? (current.pausedAt ?? now) : null,
              paused ? current.notifiedAt : null,
              now,
              current.id,
            );
        } else {
          const id = newCompanyId();
          this.db
            .prepare(
              `INSERT INTO budget_policy
                 (id, scope_kind, scope_id, model, budget_monthly_cents, paused, paused_at, notified_at,
                  created_at, updated_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)`,
            )
            .run(
              id,
              policy.scopeKind,
              scopeId,
              model,
              policy.budgetMonthlyCents,
              policy.paused === true ? 1 : 0,
              policy.paused === true ? now : null,
              now,
              now,
            );
        }
      }
      const total = requiredNumberColumn(
        databaseRow(this.db.prepare("SELECT COALESCE(SUM(budget_monthly_cents), 0) AS n FROM budget_policy").get()) ??
          {},
        "n",
      );
      this.db
        .prepare("UPDATE company SET budget_monthly_cents = ?, updated_at = ? WHERE id = ?")
        .run(total, now, company.id);
      return { policies: this.listBudgetPolicies() };
    });
  }

  /** Sets the hard-stop pause of one policy. Idempotent: pausing a paused policy changes nothing. */
  setBudgetPolicyPaused(id: string, paused: boolean): BudgetPolicy {
    return this.transaction(() => {
      const current = this.budgetPolicy(id);
      if (current.paused === paused) return current;
      const now = this.timestamp();
      this.db
        .prepare("UPDATE budget_policy SET paused = ?, paused_at = ?, notified_at = ?, updated_at = ? WHERE id = ?")
        .run(paused ? 1 : 0, paused ? now : null, paused ? current.notifiedAt : null, now, id);
      return this.budgetPolicy(id);
    });
  }

  /** Stamps one policy as notified, so the host is told about its pause once. */
  markBudgetPolicyNotified(id: string): BudgetPolicy {
    return this.transaction(() => {
      const current = this.budgetPolicy(id);
      if (current.notifiedAt !== null) return current;
      const now = this.timestamp();
      this.db.prepare("UPDATE budget_policy SET notified_at = ?, updated_at = ? WHERE id = ?").run(now, now, id);
      return this.budgetPolicy(id);
    });
  }

  /** Archive or unarchive the company and, with it, its divisions, teams and memberships (D32). */
  setCompanyArchived(archived: boolean): CompanyRow {
    return this.transaction(() => {
      const current = this.company();
      if (!current) throw missing("company");
      const status = archived ? "archived" : "active";
      const now = this.timestamp();
      this.db.prepare("UPDATE company SET status = ?, updated_at = ? WHERE id = ?").run(status, now, current.id);
      this.db
        .prepare("UPDATE division SET status = ?, updated_at = ? WHERE company_id = ?")
        .run(status, now, current.id);
      this.db.prepare("UPDATE team SET status = ?, updated_at = ? WHERE company_id = ?").run(status, now, current.id);
      this.db
        .prepare("UPDATE company_membership SET status = ?, updated_at = ? WHERE company_id = ?")
        .run(status, now, current.id);
      const updated = this.company();
      if (!updated) throw missing("company");
      return updated;
    });
  }

  /** Deep clean (D32): every organisation row goes; the server itself is deleted by the caller. */
  deleteCompanyRows(): CompanyDeleteResult {
    return this.transaction(() => {
      const current = this.company();
      if (!current) throw missing("company");
      this.db.prepare("DELETE FROM company WHERE id = ?").run(current.id);
      return { outcome: "deleted", companyId: current.id };
    });
  }

  // --- Divisions -----------------------------------------------------------------------------

  countDivisions(companyId: string): number {
    return requiredNumberColumn(
      databaseRow(this.db.prepare("SELECT COUNT(*) AS n FROM division WHERE company_id = ?").get(companyId)) ?? {},
      "n",
    );
  }

  listDivisions(companyId: string): CompanyDivisionRow[] {
    return databaseRows(
      this.db.prepare("SELECT * FROM division WHERE company_id = ? ORDER BY created_at ASC").all(companyId),
    ).map(divisionRow);
  }

  division(id: string): CompanyDivisionRow {
    const row = databaseRow(this.db.prepare("SELECT * FROM division WHERE id = ?").get(id));
    if (!row) throw missing("division");
    return divisionRow(row);
  }

  createDivision(
    companyId: string,
    name: string,
    description: string | null,
    // The model the division is born with (§26): absent means no model is linked yet,
    // as for a division made before migration 75.
    model?: { provider: string; model: string } | null,
  ): CompanyDivisionRow {
    return this.transaction(() => {
      const now = this.timestamp();
      const row: CompanyDivisionRow = {
        id: newCompanyId(),
        name,
        description,
        status: "active",
        modelProvider: model?.provider ?? null,
        modelModel: model?.model ?? null,
        createdAt: now,
        updatedAt: now,
      };
      this.db
        .prepare(
          "INSERT INTO division (id, company_id, name, description, status, model_provider, model_model, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
        )
        .run(
          row.id,
          companyId,
          row.name,
          row.description,
          row.status,
          row.modelProvider ?? null,
          row.modelModel ?? null,
          row.createdAt,
          row.updatedAt,
        );
      return row;
    });
  }

  updateDivision(
    id: string,
    patch: Partial<Pick<CompanyDivisionRow, "name" | "description" | "status" | "modelProvider" | "modelModel">>,
  ): CompanyDivisionRow {
    return this.transaction(() => {
      const current = this.division(id);
      const next: CompanyDivisionRow = { ...current, ...patch, updatedAt: this.timestamp() };
      this.db
        .prepare(
          "UPDATE division SET name = ?, description = ?, status = ?, model_provider = ?, model_model = ?, updated_at = ? WHERE id = ?",
        )
        .run(
          next.name,
          next.description,
          next.status,
          next.modelProvider ?? null,
          next.modelModel ?? null,
          next.updatedAt,
          next.id,
        );
      return next;
    });
  }

  /** Delete archives the division (D13): no team and no member is deleted with it. */
  archiveDivision(id: string): CompanyDivisionRow {
    return this.updateDivision(id, { status: "archived" });
  }

  // --- Teams ---------------------------------------------------------------------------------

  countTeams(companyId: string): number {
    return requiredNumberColumn(
      databaseRow(this.db.prepare("SELECT COUNT(*) AS n FROM team WHERE company_id = ?").get(companyId)) ?? {},
      "n",
    );
  }

  countTeamsByDivision(divisionId: string): number {
    return requiredNumberColumn(
      databaseRow(this.db.prepare("SELECT COUNT(*) AS n FROM team WHERE division_id = ?").get(divisionId)) ?? {},
      "n",
    );
  }

  listTeams(companyId: string): CompanyTeamRow[] {
    return databaseRows(
      this.db.prepare("SELECT * FROM team WHERE company_id = ? ORDER BY created_at ASC").all(companyId),
    ).map(teamRow);
  }

  team(id: string): CompanyTeamRow {
    const row = databaseRow(this.db.prepare("SELECT * FROM team WHERE id = ?").get(id));
    if (!row) throw missing("team");
    return teamRow(row);
  }

  createTeam(companyId: string, name: string, description: string | null, divisionId: string | null): CompanyTeamRow {
    return this.transaction(() => {
      const now = this.timestamp();
      const row: CompanyTeamRow = {
        id: newCompanyId(),
        divisionId,
        name,
        description,
        status: "active",
        createdAt: now,
        updatedAt: now,
      };
      this.db
        .prepare(
          "INSERT INTO team (id, company_id, division_id, name, description, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
        )
        .run(row.id, companyId, row.divisionId, row.name, row.description, row.status, row.createdAt, row.updatedAt);
      return row;
    });
  }

  updateTeam(
    id: string,
    patch: Partial<Pick<CompanyTeamRow, "divisionId" | "name" | "description" | "status">>,
  ): CompanyTeamRow {
    return this.transaction(() => {
      const current = this.team(id);
      const next: CompanyTeamRow = { ...current, ...patch, updatedAt: this.timestamp() };
      this.db
        .prepare("UPDATE team SET division_id = ?, name = ?, description = ?, status = ?, updated_at = ? WHERE id = ?")
        .run(next.divisionId, next.name, next.description, next.status, next.updatedAt, next.id);
      return next;
    });
  }

  /** Delete archives the team (D13): no member is deleted with it. */
  archiveTeam(id: string): CompanyTeamRow {
    return this.updateTeam(id, { status: "archived" });
  }

  // --- Memberships ---------------------------------------------------------------------------

  countMembers(companyId: string): number {
    return requiredNumberColumn(
      databaseRow(
        this.db.prepare("SELECT COUNT(*) AS n FROM company_membership WHERE company_id = ?").get(companyId),
      ) ?? {},
      "n",
    );
  }

  listMembers(companyId: string): CompanyMemberRow[] {
    return databaseRows(
      this.db.prepare("SELECT * FROM company_membership WHERE company_id = ? ORDER BY created_at ASC").all(companyId),
    ).map(memberRow);
  }

  member(companyId: string, principalType: string, principalId: string): CompanyMemberRow | null {
    const row = databaseRow(
      this.db
        .prepare("SELECT * FROM company_membership WHERE company_id = ? AND principal_type = ? AND principal_id = ?")
        .get(companyId, principalType, principalId),
    );
    return row ? memberRow(row) : null;
  }

  memberOrMissing(companyId: string, principalType: string, principalId: string): CompanyMemberRow {
    const found = this.member(companyId, principalType, principalId);
    if (!found) throw missing("member");
    return found;
  }

  membersByDivision(companyId: string, divisionId: string): CompanyMemberRow[] {
    return databaseRows(
      this.db
        .prepare("SELECT * FROM company_membership WHERE company_id = ? AND division_id = ? ORDER BY created_at ASC")
        .all(companyId, divisionId),
    ).map(memberRow);
  }

  membersByTeam(companyId: string, teamId: string): CompanyMemberRow[] {
    return databaseRows(
      this.db
        .prepare("SELECT * FROM company_membership WHERE company_id = ? AND team_id = ? ORDER BY created_at ASC")
        .all(companyId, teamId),
    ).map(memberRow);
  }

  upsertMember(companyId: string, member: Omit<CompanyMemberRow, "createdAt" | "updatedAt">): CompanyMemberRow {
    return this.transaction(() => {
      const existing = this.member(companyId, member.principalType, member.principalId);
      const now = this.timestamp();
      if (!existing) {
        this.db
          .prepare(
            "INSERT INTO company_membership (id, company_id, principal_type, principal_id, org_role, human_role, division_id, team_id, job_title, job_level, jobdesk, reports_to_member_id, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
          )
          .run(
            newCompanyId(),
            companyId,
            member.principalType,
            member.principalId,
            member.orgRole,
            member.humanRole,
            member.divisionId,
            member.teamId,
            member.jobTitle,
            member.jobLevel,
            member.jobdesk,
            member.reportsToMemberId,
            member.status,
            now,
            now,
          );
        return { ...member, createdAt: now, updatedAt: now };
      }
      return this.updateMember(companyId, member.principalType, member.principalId, member);
    });
  }

  updateMember(
    companyId: string,
    principalType: string,
    principalId: string,
    patch: Partial<Omit<CompanyMemberRow, "principalType" | "principalId" | "createdAt" | "updatedAt">>,
  ): CompanyMemberRow {
    return this.transaction(() => {
      const current = this.memberOrMissing(companyId, principalType, principalId);
      const next: CompanyMemberRow = { ...current, ...patch, updatedAt: this.timestamp() };
      this.db
        .prepare(
          "UPDATE company_membership SET org_role = ?, human_role = ?, division_id = ?, team_id = ?, job_title = ?, job_level = ?, jobdesk = ?, reports_to_member_id = ?, status = ?, updated_at = ? WHERE company_id = ? AND principal_type = ? AND principal_id = ?",
        )
        .run(
          next.orgRole,
          next.humanRole,
          next.divisionId,
          next.teamId,
          next.jobTitle,
          next.jobLevel,
          next.jobdesk,
          next.reportsToMemberId,
          next.status,
          next.updatedAt,
          companyId,
          principalType,
          principalId,
        );
      return next;
    });
  }

  /**
   * Archive a member (D19): the row stays with status `archived`; its grants are deleted by the
   * service, explicitly, never by cascade.
   */
  archiveMember(companyId: string, principalType: string, principalId: string): CompanyMemberRow {
    return this.updateMember(companyId, principalType, principalId, { status: "archived" });
  }

  // --- Invites --------------------------------------------------------------------------------

  countActiveInvites(companyId: string): number {
    return requiredNumberColumn(
      databaseRow(
        this.db
          .prepare(
            "SELECT COUNT(*) AS n FROM company_invite WHERE company_id = ? AND revoked_at IS NULL AND accepted_at IS NULL AND expires_at > ?",
          )
          .get(companyId, this.timestamp()),
      ) ?? {},
      "n",
    );
  }

  listInvites(companyId: string): CompanyInviteRow[] {
    return databaseRows(
      this.db.prepare("SELECT * FROM company_invite WHERE company_id = ? ORDER BY created_at DESC").all(companyId),
    ).map(inviteRow);
  }

  invite(id: string): CompanyInviteRow {
    const row = databaseRow(this.db.prepare("SELECT * FROM company_invite WHERE id = ?").get(id));
    if (!row) throw missing("invite");
    return inviteRow(row);
  }

  inviteByTokenHash(tokenHash: string): CompanyInviteRow | null {
    const row = databaseRow(this.db.prepare("SELECT * FROM company_invite WHERE token_hash = ?").get(tokenHash));
    return row ? inviteRow(row) : null;
  }

  createInvite(
    companyId: string,
    fields: {
      tokenHash: string;
      allowedJoinTypes: "human" | "agent" | "both";
      humanRole: CompanyInviteRow["humanRole"];
      divisionId: string | null;
      teamId: string | null;
      invitedEmail: string | null;
      invitedByPrincipalId: string | null;
      expiresAt: string;
    },
  ): CompanyInviteRow {
    return this.transaction(() => {
      const now = this.timestamp();
      const row: CompanyInviteRow = {
        id: newCompanyId(),
        allowedJoinTypes: fields.allowedJoinTypes,
        humanRole: fields.humanRole,
        divisionId: fields.divisionId,
        teamId: fields.teamId,
        invitedEmail: fields.invitedEmail,
        deliveryStatus: "manual",
        expiresAt: fields.expiresAt,
        revokedAt: null,
        acceptedAt: null,
        createdAt: now,
        updatedAt: now,
      };
      this.db
        .prepare(
          "INSERT INTO company_invite (id, company_id, token_hash, allowed_join_types, human_role, division_id, team_id, invited_email, delivery_status, invited_by_principal_id, expires_at, revoked_at, accepted_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        )
        .run(
          row.id,
          companyId,
          fields.tokenHash,
          row.allowedJoinTypes,
          row.humanRole,
          row.divisionId,
          row.teamId,
          row.invitedEmail,
          row.deliveryStatus,
          fields.invitedByPrincipalId,
          row.expiresAt,
          row.revokedAt,
          row.acceptedAt,
          row.createdAt,
          row.updatedAt,
        );
      return row;
    });
  }

  /** Revoke is idempotent: revoking an already revoked invite returns it unchanged. */
  revokeInvite(id: string): CompanyInviteRow {
    return this.transaction(() => {
      const current = this.invite(id);
      if (current.acceptedAt !== null)
        throw new CompanyError("refused", sourceText("error.team.companyInviteAccepted"));
      if (current.revokedAt !== null) return current;
      const now = this.timestamp();
      this.db.prepare("UPDATE company_invite SET revoked_at = ?, updated_at = ? WHERE id = ?").run(now, now, id);
      return { ...current, revokedAt: now, updatedAt: now };
    });
  }

  markInviteAccepted(id: string): CompanyInviteRow {
    return this.transaction(() => {
      const current = this.invite(id);
      const now = this.timestamp();
      this.db.prepare("UPDATE company_invite SET accepted_at = ?, updated_at = ? WHERE id = ?").run(now, now, id);
      return { ...current, acceptedAt: now, updatedAt: now };
    });
  }

  /**
   * Sets the delivery status of an invite (G-U2-1). `sent` means the mailto link was opened, not
   * that the email was delivered: mailto gives no sent confirmation (D24).
   */
  markInviteDeliveryStatus(id: string, deliveryStatus: CompanyInviteRow["deliveryStatus"]): CompanyInviteRow {
    if (deliveryStatus !== "manual" && deliveryStatus !== "sent" && deliveryStatus !== "failed")
      throw new CompanyError("refused", sourceText("error.team.companyInviteInvalid"));
    return this.transaction(() => {
      const current = this.invite(id);
      const now = this.timestamp();
      this.db
        .prepare("UPDATE company_invite SET delivery_status = ?, updated_at = ? WHERE id = ?")
        .run(deliveryStatus, now, id);
      return { ...current, deliveryStatus, updatedAt: now };
    });
  }

  // --- Join requests ---------------------------------------------------------------------------

  countPendingJoinRequests(companyId: string): number {
    return requiredNumberColumn(
      databaseRow(
        this.db
          .prepare(
            "SELECT COUNT(*) AS n FROM company_join_request WHERE company_id = ? AND status = 'pending_approval'",
          )
          .get(companyId),
      ) ?? {},
      "n",
    );
  }

  listJoinRequests(companyId: string): CompanyJoinRequestRow[] {
    return databaseRows(
      this.db
        .prepare("SELECT * FROM company_join_request WHERE company_id = ? ORDER BY created_at DESC")
        .all(companyId),
    ).map(joinRequestRow);
  }

  joinRequest(id: string): CompanyJoinRequestRow {
    const row = databaseRow(this.db.prepare("SELECT * FROM company_join_request WHERE id = ?").get(id));
    if (!row) throw missing("join request");
    return joinRequestRow(row);
  }

  joinRequestByInviteId(inviteId: string): CompanyJoinRequestRow | null {
    const row = databaseRow(this.db.prepare("SELECT * FROM company_join_request WHERE invite_id = ?").get(inviteId));
    return row ? joinRequestRow(row) : null;
  }

  joinRequestByClaimSecretHash(claimSecretHash: string): CompanyJoinRequestRow | null {
    const row = databaseRow(
      this.db.prepare("SELECT * FROM company_join_request WHERE claim_secret_hash = ?").get(claimSecretHash),
    );
    return row ? joinRequestRow(row) : null;
  }

  createJoinRequest(
    companyId: string,
    fields: {
      inviteId: string;
      requestType: "human" | "agent";
      status: CompanyJoinRequestRow["status"];
      requestIp: string;
      requestingPrincipalId: string | null;
      requestEmail: string | null;
      agentName: string | null;
      adapterType: string | null;
      capabilities: string | null;
      claimSecretHash: string | null;
      claimSecretExpiresAt: string | null;
    },
  ): CompanyJoinRequestRow {
    return this.transaction(() => {
      const now = this.timestamp();
      const row: CompanyJoinRequestRow = {
        id: newCompanyId(),
        inviteId: fields.inviteId,
        requestType: fields.requestType,
        status: fields.status,
        requestEmail: fields.requestEmail,
        agentName: fields.agentName,
        adapterType: fields.adapterType,
        capabilities: fields.capabilities,
        createdAgentId: null,
        approvedAt: null,
        rejectedAt: null,
        createdAt: now,
        updatedAt: now,
      };
      this.db
        .prepare(
          "INSERT INTO company_join_request (id, invite_id, company_id, request_type, status, request_ip, requesting_principal_id, request_email_snapshot, agent_name, adapter_type, capabilities, claim_secret_hash, claim_secret_expires_at, claim_secret_consumed_at, created_agent_id, approved_by_principal_id, approved_at, rejected_by_principal_id, rejected_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL, NULL, NULL, NULL, NULL, ?, ?)",
        )
        .run(
          row.id,
          row.inviteId,
          companyId,
          row.requestType,
          row.status,
          fields.requestIp,
          fields.requestingPrincipalId,
          row.requestEmail,
          row.agentName,
          row.adapterType,
          row.capabilities,
          fields.claimSecretHash,
          fields.claimSecretExpiresAt,
          row.createdAt,
          row.updatedAt,
        );
      return row;
    });
  }

  updateJoinRequest(
    id: string,
    patch: Partial<Pick<CompanyJoinRequestRow, "status" | "createdAgentId" | "approvedAt" | "rejectedAt">> & {
      approvedByPrincipalId?: string | null;
      rejectedByPrincipalId?: string | null;
    },
  ): CompanyJoinRequestRow {
    return this.transaction(() => {
      const current = this.joinRequest(id);
      const now = this.timestamp();
      const next: CompanyJoinRequestRow = {
        ...current,
        ...(patch.status !== undefined ? { status: patch.status } : {}),
        ...(patch.createdAgentId !== undefined ? { createdAgentId: patch.createdAgentId } : {}),
        ...(patch.approvedAt !== undefined ? { approvedAt: patch.approvedAt } : {}),
        ...(patch.rejectedAt !== undefined ? { rejectedAt: patch.rejectedAt } : {}),
        updatedAt: now,
      };
      this.db
        .prepare(
          "UPDATE company_join_request SET status = ?, created_agent_id = ?, approved_by_principal_id = COALESCE(?, approved_by_principal_id), approved_at = ?, rejected_by_principal_id = COALESCE(?, rejected_by_principal_id), rejected_at = ?, updated_at = ? WHERE id = ?",
        )
        .run(
          next.status,
          next.createdAgentId,
          patch.approvedByPrincipalId ?? null,
          next.approvedAt,
          patch.rejectedByPrincipalId ?? null,
          next.rejectedAt,
          next.updatedAt,
          next.id,
        );
      return next;
    });
  }

  consumeClaimSecret(id: string): void {
    this.db
      .prepare("UPDATE company_join_request SET claim_secret_consumed_at = ?, updated_at = ? WHERE id = ?")
      .run(this.timestamp(), this.timestamp(), id);
  }

  claimSecretConsumedAt(id: string): string | null {
    const row = databaseRow(
      this.db.prepare("SELECT claim_secret_consumed_at FROM company_join_request WHERE id = ?").get(id),
    );
    return row ? optionalStringColumn(row, "claim_secret_consumed_at") : null;
  }

  claimSecretExpiresAt(id: string): string | null {
    const row = databaseRow(
      this.db.prepare("SELECT claim_secret_expires_at FROM company_join_request WHERE id = ?").get(id),
    );
    return row ? optionalStringColumn(row, "claim_secret_expires_at") : null;
  }

  claimSecretHash(id: string): string | null {
    const row = databaseRow(this.db.prepare("SELECT claim_secret_hash FROM company_join_request WHERE id = ?").get(id));
    return row ? optionalStringColumn(row, "claim_secret_hash") : null;
  }

  /** The inviter of an invite. Internal only: the wire invite row does not carry it. */
  inviteInvitedByPrincipalId(id: string): string | null {
    const row = databaseRow(this.db.prepare("SELECT invited_by_principal_id FROM company_invite WHERE id = ?").get(id));
    return row ? optionalStringColumn(row, "invited_by_principal_id") : null;
  }

  /** The principal a join request was made for. Internal only: the wire request row omits it. */
  joinRequestRequestingPrincipalId(id: string): string | null {
    const row = databaseRow(
      this.db.prepare("SELECT requesting_principal_id FROM company_join_request WHERE id = ?").get(id),
    );
    return row ? optionalStringColumn(row, "requesting_principal_id") : null;
  }

  // --- Grants ----------------------------------------------------------------------------------

  grantsOf(companyId: string, principalType: string, principalId: string): CompanyGrant[] {
    return databaseRows(
      this.db
        .prepare(
          "SELECT permission_key, scope_json FROM company_permission_grant WHERE company_id = ? AND principal_type = ? AND principal_id = ? ORDER BY permission_key ASC",
        )
        .all(companyId, principalType, principalId),
    ).map((row) => ({
      permissionKey: checkedColumn(row, "permission_key", [
        "company.view",
        "company.manage",
        "company.invite",
        "company.approve_joins",
        "division.manage",
        "team.manage",
        "members.view",
        "members.manage",
        "members.edit_roles",
        "agents.create",
        "agents.manage",
        "tasks.assign",
      ] as const),
      scope: optionalStringColumn(row, "scope_json"),
    }));
  }

  replaceGrants(
    companyId: string,
    principalType: string,
    principalId: string,
    grants: CompanyGrant[],
    grantedByPrincipalId: string | null,
  ): CompanyGrant[] {
    return this.transaction(() => {
      this.db
        .prepare(
          "DELETE FROM company_permission_grant WHERE company_id = ? AND principal_type = ? AND principal_id = ?",
        )
        .run(companyId, principalType, principalId);
      const now = this.timestamp();
      for (const grant of grants) {
        this.db
          .prepare(
            "INSERT INTO company_permission_grant (id, company_id, principal_type, principal_id, permission_key, scope_json, granted_by_principal_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
          )
          .run(
            newCompanyId(),
            companyId,
            principalType,
            principalId,
            grant.permissionKey,
            grant.scope,
            grantedByPrincipalId,
            now,
            now,
          );
      }
      return this.grantsOf(companyId, principalType, principalId);
    });
  }

  deleteGrantsOf(companyId: string, principalType: string, principalId: string): void {
    this.db
      .prepare("DELETE FROM company_permission_grant WHERE company_id = ? AND principal_type = ? AND principal_id = ?")
      .run(companyId, principalType, principalId);
  }

  /**
   * Removes the organisation rows of agents that no longer exist, and ends a CEO contract
   * that named one of them. Agent deletion cleans these rows in its own transaction now;
   * this heals companies where an older build deleted the CEO and left the contract and
   * the membership behind, so the company honestly has no CEO and a new one can be hired.
   * Returns true when a row changed.
   */
  pruneMissingAgentMembers(companyId: string, agentIds: ReadonlySet<string>): boolean {
    return this.transaction(() => {
      const rows = databaseRows(
        this.db
          .prepare("SELECT principal_id FROM company_membership WHERE company_id = ? AND principal_type = 'agent'")
          .all(companyId),
      );
      const missing = rows
        .map((row) => requiredStringColumn(row, "principal_id"))
        .filter((principalId) => !agentIds.has(principalId));
      const current = this.company();
      const contractMissing =
        current?.ceoAgentId !== null && current?.ceoAgentId !== undefined && !agentIds.has(current.ceoAgentId);
      if (missing.length === 0 && !contractMissing) return false;
      for (const principalId of missing) {
        this.db
          .prepare("UPDATE company_membership SET reports_to_member_id = NULL WHERE reports_to_member_id = ?")
          .run(principalId);
        this.deleteGrantsOf(companyId, "agent", principalId);
        this.db
          .prepare(
            "DELETE FROM company_membership WHERE company_id = ? AND principal_type = 'agent' AND principal_id = ?",
          )
          .run(companyId, principalId);
      }
      if (contractMissing) {
        this.db
          .prepare(
            `UPDATE company SET ceo_agent_id = NULL, ceo_provider = NULL, ceo_model = NULL,
               ceo_contracted_at = NULL, ceo_contracted_by = NULL, updated_at = ? WHERE id = ?`,
          )
          .run(this.timestamp(), companyId);
      }
      return true;
    });
  }

  // --- Org chart -------------------------------------------------------------------------------

  /**
   * The two forests of D22, from the membership rows and the agent roster the caller supplies.
   * `contract` marks the contracted CEO node with its model (B3): the caller passes the
   * contract columns of the company row, or nothing when it has no row.
   */
  orgChart(
    companyId: string,
    humans: { memberId: string; name: string }[],
    agents: { agentId: string; name: string; reportsToAgentId: string | null }[],
    warn: (message: string) => void,
    contract?: { ceoAgentId: string | null; ceoModel: string | null },
  ): CompanyOrg {
    const members = this.listMembers(companyId);
    const humanById = new Map(humans.map((human) => [human.memberId, human.name]));
    const humanNodes: CompanyHumanOrgNode[] = members
      .filter((member) => member.principalType === "user" && member.status !== "archived")
      .map((member) => ({
        memberId: member.principalId,
        name: humanById.get(member.principalId) ?? member.principalId,
        orgRole: member.orgRole,
        jobTitle: member.jobTitle,
        status: member.status,
        reportsToMemberId: member.reportsToMemberId,
        divisionId: member.divisionId,
        teamId: member.teamId,
        unplaced: false,
      }));
    const agentById = new Map(agents.map((agent) => [agent.agentId, agent]));
    // D22: a terminated agent does not appear at all. An archived membership is the terminated
    // agent of this chart: it is filtered out here, never mapped to a terminated node, so its
    // reports rise to roots like the reports of any missing parent.
    const agentNodes: CompanyAgentOrgNode[] = members
      .filter((member) => member.principalType === "agent" && member.status !== "archived")
      .map((member) => {
        const agent = agentById.get(member.principalId);
        const contracted = contract?.ceoAgentId !== null && contract?.ceoAgentId === member.principalId;
        return {
          agentId: member.principalId,
          name: agent?.name ?? member.principalId,
          status: member.status === "suspended" ? ("idle" as const) : ("active" as const),
          reportsToAgentId: agent?.reportsToAgentId ?? null,
          divisionId: member.divisionId,
          teamId: member.teamId,
          unplaced: false,
          ...(contracted ? { isContractedCeo: true, contractModel: contract?.ceoModel ?? null } : {}),
        };
      });
    markUnplaced(
      humanNodes,
      (node) => node.memberId,
      (node) => node.reportsToMemberId,
      warn,
      "human",
    );
    markUnplaced(
      agentNodes,
      (node) => node.agentId,
      (node) => node.reportsToAgentId,
      warn,
      "agent",
    );
    return { humans: humanNodes, agents: agentNodes };
  }
}

function markUnplaced<T extends { unplaced: boolean }>(
  nodes: T[],
  idOf: (node: T) => string,
  parentOf: (node: T) => string | null,
  warn: (message: string) => void,
  kind: string,
): void {
  const ids = new Set(nodes.map((node) => idOf(node)));
  const placed = new Set<string>();
  // A node is placed when walking up its reporting line reaches a root: a parent that is missing
  // from the chart, because it was never there or was filtered out of it. A walk that never
  // reaches a root is a cycle.
  for (const node of nodes) {
    const seen = new Set<string>();
    let current: T | undefined = node;
    while (current) {
      const id = idOf(current);
      if (seen.has(id)) break;
      seen.add(id);
      const parent = parentOf(current);
      if (parent === null || !ids.has(parent)) {
        for (const idOfPlaced of seen) placed.add(idOfPlaced);
        break;
      }
      current = nodes.find((candidate) => idOf(candidate) === parent);
    }
  }
  for (const node of nodes) {
    if (!placed.has(idOf(node))) {
      node.unplaced = true;
      warn(`Company org chart: ${kind} ${idOf(node)} is unplaced (its reporting line is a cycle).`);
    }
  }
}
