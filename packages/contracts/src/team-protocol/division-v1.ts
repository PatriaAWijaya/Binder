// Frozen optional division-v1 wire contract.
//
// What it grants, recorded here because freezing it makes it permanent: every member of a server
// reads the divisions of its one company, and an owner or an admin creates, changes, or deletes
// them. A division is flat: it has no parent division in this version (D13, P5). A division holds
// teams and members, and one member holds at most one division and one team (D13, P5). An owner or
// an admin also moves a member into or out of a division; a division head manages the members of
// the division that the head leads (D18).
//
// Meaning of each field. `id` is the division row id. `name` is the display name. `description`
// is free text or null. `status` is `active` or `archived`. `createdAt` and `updatedAt` are ISO 8601
// text; `updatedAt` moves on every write, and the last writer wins. `modelProvider` and `modelModel`
// are the model linked to the division (T4), or null when no model is linked; one model may serve
// several divisions. A member row is the same row that `company-v1` returns: `principalType` is
// `user` or `agent`, `principalId` is the member id from the server membership, `orgRole` is `ceo`,
// `division_head`, `team_lead`, `member`, or null, `divisionId` and `teamId` are the one division and
// the one team of the member or null, `jobTitle` and `jobLevel` are free text or null,
// `reportsToMemberId` is the `principalId` of the human that the member reports to or null, and
// `status` is `active`, `suspended`, or `archived`.
//
// Delete archives the division: the response holds the division with status `archived`. It deletes
// no team and no member; teams and members keep their `divisionId`, and an archived division no
// longer takes new members or new teams. There is no optimistic revision: a mutation is atomic per
// row, `updatedAt` records the write, and the host never answers 409 for a stale revision (D30).
// An error response uses the `adminRoute` error envelope (`error` and optional `code`); a missing
// capability answers with `error.team.companyUnsupported`, and a write without admin rights with
// `error.team.companyAdminRequired`. Each change sends `division-changed`; the client reads the
// divisions again. Bounds and meaning do not follow IPC changes; widening any of it needs a second
// capability string.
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
export const DIVISION_ROUTES = {
  list: "/v1/company/divisions",
  create: "/v1/company/divisions/create",
  read: "/v1/company/divisions/read",
  update: "/v1/company/divisions/update",
  delete: "/v1/company/divisions/delete",
  members: "/v1/company/divisions/members",
  memberAssign: "/v1/company/divisions/members/assign",
  memberRemove: "/v1/company/divisions/members/remove",
} as const;

/** D31: at most 100 divisions per company and 1,000 members per company. */
const MAX_DIVISIONS = 100;
const MAX_MEMBERS = 1_000;

const timestamp = string(64);
const name = string(100);
const description = string(2_000);
const principalType = oneOf("user", "agent");
const division = fields(
  {
    id: identifier,
    name,
    description: nullable(description),
    status: oneOf("active", "archived"),
    createdAt: timestamp,
    updatedAt: timestamp,
  },
  {
    /**
     * The model linked to this division (T4, migration 75). Optional: a peer from
     * before migration 75 has no columns for it, and an unlinked division has none.
     * One model may serve several divisions, so there is no uniqueness here.
     */
    modelProvider: nullable(string(64)),
    modelModel: nullable(string(128)),
  },
);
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
      throw new Error("Invalid division request.");
    return decode(input);
  };

export const DIVISION_CODECS: ReadonlyMap<string, OptionalRouteCodec> = new Map([
  [DIVISION_ROUTES.list, adminRoute(empty, fields({ divisions: list(division, MAX_DIVISIONS), total: count }))],
  [
    DIVISION_ROUTES.create,
    adminRoute(exact(["name", "description"], fields({ name }, { description: nullable(description) })), division),
  ],
  [DIVISION_ROUTES.read, adminRoute(exact(["divisionId"], fields({ divisionId: identifier })), division)],
  [
    DIVISION_ROUTES.update,
    adminRoute(
      exact(
        ["divisionId", "name", "description", "status", "modelProvider", "modelModel"],
        fields(
          { divisionId: identifier },
          {
            name,
            description: nullable(description),
            status: oneOf("active", "archived"),
            modelProvider: nullable(string(64)),
            modelModel: nullable(string(128)),
          },
        ),
      ),
      division,
    ),
  ],
  [DIVISION_ROUTES.delete, adminRoute(exact(["divisionId"], fields({ divisionId: identifier })), division)],
  [
    DIVISION_ROUTES.members,
    adminRoute(
      exact(["divisionId"], fields({ divisionId: identifier })),
      fields({ members: list(member, MAX_MEMBERS), total: count }),
    ),
  ],
  [
    DIVISION_ROUTES.memberAssign,
    adminRoute(
      exact(
        ["divisionId", "principalType", "principalId"],
        fields({ divisionId: identifier, principalType, principalId: identifier }),
      ),
      member,
    ),
  ],
  [
    DIVISION_ROUTES.memberRemove,
    adminRoute(
      exact(
        ["divisionId", "principalType", "principalId"],
        fields({ divisionId: identifier, principalType, principalId: identifier }),
      ),
      member,
    ),
  ],
]);

export type DivisionEvent = { type: "division-changed" };

/** The division event in `value`, or null for any other event. */
export function divisionEvent(value: unknown): DivisionEvent | null {
  if (!isDynamicRecord(value) || value.type !== "division-changed") return null;
  return { type: "division-changed" };
}
