import type { OpenBotMigration } from "./migration";

// Shared by migration v66 and the separate new-database schema. IF NOT EXISTS, because this text is
// both the migration and the tail of the latest schema.
//
// The organisation structure of this computer or server: one company per database, its divisions
// and teams, who belongs to it and in what organisational role, the invitations that let people and
// agents join, the join requests that wait for approval, and the granular permission grants. This is
// structure only, not membership authority: the server roles (owner, admin, member) stay in the
// TeamStore JSON and the account directory, and the SQLite rows never duplicate that authority.
//
// - `company` holds exactly one row per database, the company of the server that owns the database
//   (D11). `server_id` is the id of that server from the TeamStore, not a foreign key, because the
//   TeamStore is not a SQLite table. `prefix` is the stable short prefix shown in the UI and is
//   unique. `status` is `active`, `paused` or `archived`; an archived company leaves the switcher
//   but stays on the Companies page until it is unarchived. `budget_monthly_cents` is the budget a
//   person typed in; `spent_monthly_cents` is a reserve column with no meter behind it yet, so the
//   UI does not show it. `require_board_approval_for_new_agents` is the Hiring toggle: when it is
//   1, a new agent needs board approval.
// - `division` is one flat level under a company, with no parent division. A division has only
//   `active` and `archived`.
// - `team` sits under a company and optionally under a division: a team with no `division_id`
//   reports straight to the company. It has no lead column; the lead is a role on a membership
//   row (`company_membership.org_role` of `team_lead`).
// - `company_membership` is one row per principal per company: a person (`user`) or an agent
//   (`agent`) from the TeamStore or the account directory. `principal_id` is an opaque id with no
//   foreign key, because there is no parent table for it in this database. `org_role` is the
//   position in the organisation (`ceo`, `division_head`, `team_lead`, `member`) or NULL when no
//   organisational role was given yet; it never mixes with the server access role. `reports_to_member_id`
//   is the `principal_id` of another person in the same company, with no foreign key, because it
//   refers to a column that is not a key. One person holds one division and one team through this
//   single row; membership in several teams at once is not supported in this version.
// - `company_invite` is an invitation to join the company. Only the SHA-256 hash of the token is
//   stored, never the token itself. `allowed_join_types` says whether the invitation is for a
//   person, an agent, or both. `human_role` is the server-side invitation role (`owner`, `admin`,
//   `operator`, `viewer`) or NULL when the invitation is for agents only. `division_id` and
//   `team_id` are the starting placement of the person who accepts; they are plain text, not
//   foreign keys, so deleting a division or a team leaves the recorded placement text untouched.
//   `delivery_status` is `manual` when the link was only copied, `sent` when the mail app was
//   opened, and `failed` when sending failed.
// - `company_join_request` is one request per invitation: a person who accepts is approved at
//   once in the accept handler, an agent waits in `pending_approval` until an owner or admin
//   approves or rejects it. `request_ip` is kept for every request. The claim secret fields let an
//   approved agent claim its API key once, before the secret expires. `created_agent_id` is set
//   when approval creates the agent.
// - `company_permission_grant` is one granular permission per principal: a permission key such as
//   `members.view`, optionally scoped by `scope_json`, which must be valid JSON when present.
//   Deleting a membership does NOT delete its grants through the schema; the archive-member
//   service deletes them explicitly, so a grant never disappears silently with a row.
//
// Delete rules: deleting a company deletes its divisions, teams, memberships, invitations, join
// requests and grants, because every one of them hangs off the company. Deleting a division or a
// team keeps the rows that pointed at it and sets their `division_id` or `team_id` to NULL, so the
// membership and team history survives. A join request holds its invitation, so an invitation with
// a join request cannot be deleted while the request exists. A membership in use by nothing else
// deletes cleanly and leaves its grants behind, for the service to remove explicitly.
//
// Impact: this migration only adds tables and indexes. No existing row changes, no existing table
// changes, and no row is seeded: every table starts empty, and the single company row is written
// later by the application startup service from the TeamStore identity (D14), not by this
// migration. A database that an older release opens refuses it (`NewerDatabaseError`), because the
// older release does not know version 66.
export const COMPANY_SCHEMA_SQL = `
  CREATE TABLE IF NOT EXISTS company (
    id TEXT NOT NULL PRIMARY KEY CHECK(length(id) = 32),
    server_id TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    description TEXT,
    prefix TEXT NOT NULL UNIQUE,
    status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'paused', 'archived')),
    pause_reason TEXT,
    paused_at TEXT,
    budget_monthly_cents INTEGER NOT NULL DEFAULT 0,
    spent_monthly_cents INTEGER NOT NULL DEFAULT 0,
    require_board_approval_for_new_agents INTEGER NOT NULL DEFAULT 0 CHECK(require_board_approval_for_new_agents IN (0, 1)),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS division (
    id TEXT NOT NULL PRIMARY KEY CHECK(length(id) = 32),
    company_id TEXT NOT NULL REFERENCES company(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    description TEXT,
    status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'archived')),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS team (
    id TEXT NOT NULL PRIMARY KEY CHECK(length(id) = 32),
    company_id TEXT NOT NULL REFERENCES company(id) ON DELETE CASCADE,
    division_id TEXT REFERENCES division(id) ON DELETE SET NULL,
    name TEXT NOT NULL,
    description TEXT,
    status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'archived')),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS company_membership (
    id TEXT NOT NULL PRIMARY KEY CHECK(length(id) = 32),
    company_id TEXT NOT NULL REFERENCES company(id) ON DELETE CASCADE,
    principal_type TEXT NOT NULL CHECK(principal_type IN ('user', 'agent')),
    principal_id TEXT NOT NULL,
    org_role TEXT CHECK(org_role IS NULL OR org_role IN ('ceo', 'division_head', 'team_lead', 'member')),
    division_id TEXT REFERENCES division(id) ON DELETE SET NULL,
    team_id TEXT REFERENCES team(id) ON DELETE SET NULL,
    job_title TEXT,
    job_level TEXT,
    reports_to_member_id TEXT,
    status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'suspended', 'archived')),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE UNIQUE INDEX IF NOT EXISTS company_membership_principal
    ON company_membership(company_id, principal_type, principal_id);
  CREATE INDEX IF NOT EXISTS company_membership_status ON company_membership(company_id, status);
  CREATE INDEX IF NOT EXISTS company_membership_placement
    ON company_membership(company_id, division_id, team_id);
  CREATE TABLE IF NOT EXISTS company_invite (
    id TEXT NOT NULL PRIMARY KEY CHECK(length(id) = 32),
    company_id TEXT NOT NULL REFERENCES company(id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL UNIQUE,
    allowed_join_types TEXT NOT NULL DEFAULT 'both' CHECK(allowed_join_types IN ('human', 'agent', 'both')),
    human_role TEXT CHECK(human_role IS NULL OR human_role IN ('owner', 'admin', 'operator', 'viewer')),
    division_id TEXT,
    team_id TEXT,
    invited_email TEXT,
    delivery_status TEXT NOT NULL DEFAULT 'manual' CHECK(delivery_status IN ('manual', 'sent', 'failed')),
    invited_by_principal_id TEXT,
    expires_at TEXT NOT NULL,
    revoked_at TEXT,
    accepted_at TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS company_join_request (
    id TEXT NOT NULL PRIMARY KEY CHECK(length(id) = 32),
    invite_id TEXT NOT NULL REFERENCES company_invite(id),
    company_id TEXT NOT NULL REFERENCES company(id) ON DELETE CASCADE,
    request_type TEXT NOT NULL CHECK(request_type IN ('human', 'agent')),
    status TEXT NOT NULL DEFAULT 'pending_approval'
      CHECK(status IN ('pending_approval', 'approved', 'rejected')),
    request_ip TEXT NOT NULL,
    requesting_principal_id TEXT,
    request_email_snapshot TEXT,
    agent_name TEXT,
    adapter_type TEXT,
    capabilities TEXT,
    claim_secret_hash TEXT,
    claim_secret_expires_at TEXT,
    claim_secret_consumed_at TEXT,
    created_agent_id TEXT,
    approved_by_principal_id TEXT,
    approved_at TEXT,
    rejected_by_principal_id TEXT,
    rejected_at TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE UNIQUE INDEX IF NOT EXISTS company_join_request_invite ON company_join_request(invite_id);
  CREATE INDEX IF NOT EXISTS company_join_request_queue
    ON company_join_request(company_id, status, request_type, created_at);
  CREATE TABLE IF NOT EXISTS company_permission_grant (
    id TEXT NOT NULL PRIMARY KEY CHECK(length(id) = 32),
    company_id TEXT NOT NULL REFERENCES company(id) ON DELETE CASCADE,
    principal_type TEXT NOT NULL CHECK(principal_type IN ('user', 'agent')),
    principal_id TEXT NOT NULL,
    permission_key TEXT NOT NULL,
    scope_json TEXT CHECK(scope_json IS NULL OR json_valid(scope_json)),
    granted_by_principal_id TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE UNIQUE INDEX IF NOT EXISTS company_permission_grant_key
    ON company_permission_grant(company_id, principal_type, principal_id, permission_key);
`;

export const migration: OpenBotMigration = {
  version: 66,
  name: "company",
  // Only creates tables and their indexes, and seeds no row, so no foreign-key pause and no
  // vacuum. No company data was saved before it, so every table starts empty; the application
  // startup service writes the single company row from the TeamStore identity.
  up: (db) => db.exec(COMPANY_SCHEMA_SQL),
};
