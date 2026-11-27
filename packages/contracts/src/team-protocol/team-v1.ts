// Frozen optional team-v1 wire contract.
//
// What it grants, recorded here because freezing it makes it permanent: every member of a server
// reads the teams of its one company, and an owner or an admin creates, changes, or deletes them.
// A team sits under one division or directly under the company: `divisionId` is null when the team
// has no division (D13). A team holds members, and one member holds at most one division and one
// team (D13, P5). An owner or an admin also moves a member into or out of a team; a team lead
// manages the members of the team that the lead leads (D18). A team has no lead column of its own:
// the lead is a member with organisation role `team_lead` (D13).
//
// Meaning of each field. `id` is the team row id. `divisionId` is the division that holds the team
// or null for a team directly under the company. `name` is the display name. `description` is free
// text or null. `status` is `active` or `archived`. `createdAt` and `updatedAt` are ISO 8601 text;
// `updatedAt` moves on every write, and the last writer wins. A member row is the same row that
// `company-v1` returns: `principalType` is `user` or `agent`, `principalId` is the member id from
// the server membership, `orgRole` is `ceo`, `division_head`, `team_lead`, `member`, or null,
// `divisionId` and `teamId` are the one division and the one team of the member or null,
// `jobTitle` and `jobLevel` are free text or null, `reportsToMemberId` is the `principalId` of the
// human that the member reports to or null, and `status` is `active`, `suspended`, or `archived`.
//
// Delete archives the team: the response holds the team with status `archived`. It deletes no
// member; members keep their `teamId`, and an archived team no longer takes new members. There is
// no optimistic revision: a mutation is atomic per row, `updatedAt` records the write, and the host
// never answers 409 for a stale revision (D30). An error response uses the `adminRoute` error
// envelope (`error` and optional `code`); a missing capability answers with
// `error.team.companyUnsupported`, and a write without admin rights with
// `error.team.companyAdminRequired`. Each change sends `team-changed`; the client reads the teams
// again. Bounds and meaning do not follow IPC changes; widening any of it needs a second capability
// string.
//
// The capability string is shared with `company-v1` (D16-rev): this contract has no capability
// string of its own, and a host gates these routes on `company-v1`.
import { isDynamicRecord } from "../runtime-values";
import {
  type AdminDecoder,
  adminRoute,
  count,
  empty,
  fields,
  identifier,
  list,
  nullable,
  type OptionalRouteCodec,
  oneOf,
  string,
} from "./admin-wire";
import { COMPANY_CAPABILITY } from "./company-v1";

/** The shared `company-v1` capability string that gates this contract (D16-rev). */
export { COMPANY_CAPABILITY };
export const TEAM_ORG_ROUTES = {
  list: "/v1/company/teams",
  create: "/v1/company/teams/create",
  read: "/v1/company/teams/read",
  update: "/v1/company/teams/update",
  delete: "/v1/company/teams/delete",
  members: "/v1/company/teams/members",
  memberAssign: "/v1/company/teams/members/assign",
  memberRemove: "/v1/company/teams/members/remove",
} as const;

/** D31: at most 200 teams per company, 100 teams per division, and 1,000 members per company. */
const MAX_TEAMS_PER_COMPANY = 200;
const MAX_MEMBERS = 1_000;

const timestamp = string(64);
const name = string(100);
const description = string(2_000);
const principalType = oneOf("user", "agent");
const team = fields({
  id: identifier,
  divisionId: nullable(identifier),
  name,
  description: nullable(description),
  status: oneOf("active", "archived"),
  createdAt: timestamp,
  updatedAt: timestamp,
});
const member = fields(
  {
    principalType,
    principalId: identifier,
    orgRole: nullable(oneOf("ceo", "division_head", "team_lead", "member")),
    divisionId: nullable(identifier),
    teamId: nullable(identifier),
    jobTitle: nullable(string(100)),
    jobLevel: nullable(string(100)),
    reportsToMemberId: nullable(identifier),
    status: oneOf("active", "suspended", "archived"),
    createdAt: timestamp,
    updatedAt: timestamp,
  },
  {
    /** The division-head job description (D24). Optional: a peer from before migration 74 has no column for it. */
    jobdesk: nullable(string(5_000)),
  },
);
const exact =
  (names: string[], decode: AdminDecoder): AdminDecoder =>
  (input) => {
    if (!isDynamicRecord(input) || Object.keys(input).some((key) => !names.includes(key)))
      throw new Error("Invalid team request.");
    return decode(input);
  };

export const TEAM_ORG_CODECS: ReadonlyMap<string, OptionalRouteCodec> = new Map([
  [TEAM_ORG_ROUTES.list, adminRoute(empty, fields({ teams: list(team, MAX_TEAMS_PER_COMPANY), total: count }))],
  [
    TEAM_ORG_ROUTES.create,
    adminRoute(
      exact(
        ["name", "description", "divisionId"],
        fields({ name }, { description: nullable(description), divisionId: nullable(identifier) }),
      ),
      team,
    ),
  ],
  [TEAM_ORG_ROUTES.read, adminRoute(exact(["teamId"], fields({ teamId: identifier })), team)],
  [
    TEAM_ORG_ROUTES.update,
    adminRoute(
      exact(
        ["teamId", "name", "description", "status", "divisionId"],
        fields(
          { teamId: identifier },
          {
            name,
            description: nullable(description),
            status: oneOf("active", "archived"),
            divisionId: nullable(identifier),
          },
        ),
      ),
      team,
    ),
  ],
  [TEAM_ORG_ROUTES.delete, adminRoute(exact(["teamId"], fields({ teamId: identifier })), team)],
  [
    TEAM_ORG_ROUTES.members,
    adminRoute(
      exact(["teamId"], fields({ teamId: identifier })),
      fields({ members: list(member, MAX_MEMBERS), total: count }),
    ),
  ],
  [
    TEAM_ORG_ROUTES.memberAssign,
    adminRoute(
      exact(
        ["teamId", "principalType", "principalId"],
        fields({ teamId: identifier, principalType, principalId: identifier }),
      ),
      member,
    ),
  ],
  [
    TEAM_ORG_ROUTES.memberRemove,
    adminRoute(
      exact(
        ["teamId", "principalType", "principalId"],
        fields({ teamId: identifier, principalType, principalId: identifier }),
      ),
      member,
    ),
  ],
]);

export type TeamEvent = { type: "team-changed" };

/** The team event in `value`, or null for any other event. */
export function teamEvent(value: unknown): TeamEvent | null {
  if (!isDynamicRecord(value) || value.type !== "team-changed") return null;
  return { type: "team-changed" };
}
