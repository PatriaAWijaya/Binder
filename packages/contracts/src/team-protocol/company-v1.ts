// Frozen optional company-v1 wire contract.
//
// What it grants, recorded here because freezing it makes it permanent: every member of a server
// reads the one company that the server holds, and an owner or an admin changes it. One database
// holds one company (D11), so no route takes a company id: the company is the server that answers.
// A read returns the company row, its org chart, its members, its invites, its join requests, and
// the permission grants of one principal. A write changes the company name, description, prefix,
// status, monthly budget, or hiring toggle; archives or unarchives the company; deletes the company
// with mode `archive` or `deep-clean` (D32); edits the organisation role, placement, job title, job
// level, reporting line, or status of a member; archives a member and moves the leadership roles
// that the member held to one other active member; creates or revokes an invite; approves or rejects
// a join request; or replaces the permission grants of one principal. `inviteMarkSent` marks an
// invite `sent` after its mailto link was opened: `sent` means the link was opened, not that the
// email was delivered, because mailto gives no sent confirmation (D24, G-U2-1).
//
// Meaning of each field. `id` is the company row id. `serverId` is the id of the server that owns
// the database and never changes. `name` is the display name. `description` is free text or null.
// `prefix` is the stable short prefix, unique per database, and a change to it changes no id and no
// route. `status` is `active`, `paused`, or `archived`; an archived company stays readable and can
// return with `unarchive`. `pauseReason` and `pausedAt` are set only while the status is `paused`.
// `budgetMonthlyCents` is the monthly budget in whole minor currency units, set by a user.
// `spentMonthlyCents` is the spent amount in the same units and is read only; it stays 0 until a
// cost layer measures it, and no client may show it as measured spend. `requireBoardApprovalForNewAgents`
// is the hiring toggle: when true, a new agent needs board approval. `createdAt` and `updatedAt` are
// ISO 8601 text; `updatedAt` moves on every write, and the last writer wins.
//
// A member row joins a server member to the organisation. `principalType` is `user` for a human
// member or `agent` for an agent member. `principalId` is the member id from the server membership,
// not a row of this database. `orgRole` is `ceo`, `division_head`, `team_lead`, `member`, or null
// when the member has no organisation role yet. `divisionId` and `teamId` are the one division and
// the one team of the member, or null when the member has no placement. `jobTitle` and `jobLevel`
// are free text or null. `humanRole` is the human role that owns the member's grant preset
// (`owner`, `admin`, `operator`, or `viewer`), or null when no human role was ever granted; an
// edit that stores a human role resynchronises the grants to its preset, and an edit of a member
// with no stored human role leaves the grants exactly as they are. `reportsToMemberId` is the
// `principalId` of the human that the member
// reports to, or null for a root. `status` is `active`, `suspended`, or `archived`; an archived
// member keeps no grants and no personal access. A human member that accepts an invite becomes
// active at once; an agent member waits in the join request queue (D21).
//
// An invite carries no token back to the client except in the create response: the raw token crosses
// only there, the host stores only its hash, and no later response holds it. `allowedJoinTypes` is
// `human`, `agent`, or `both`. `humanRole` is the server role the invite grants a human
// (`owner`, `admin`, `operator`, or `viewer`) or null when the invite is for agents only.
// `divisionId` and `teamId` are the placement that a new member starts with, or null.
// `invitedEmail` is the address the invite was sent to, or null for a link invite.
// `deliveryStatus` is `manual`, `sent`, or `failed`. `expiresAt` is 72 hours after creation.
// A join request is `pending_approval`, `approved`, or `rejected`. A grant is one of the 12 BINDER
// permission keys (D23); `scope` holds JSON text or null, and a client of this version does not
// edit it: the server fills the default scope.
//
// The org chart is two flat forests, not one tree: `humans` holds human nodes and `agents` holds
// agent nodes, each node with a parent pointer or null for a root. A node with `unplaced` true
// belongs to no forest because its reporting line forms a cycle or names a missing or archived
// parent; the client shows such nodes under "Belum ditempatkan" (D22).
//
// B3 widening, under the second capability `company-contract-v1`: the company row carries the
// five contract columns (`ceoAgentId`, `ceoProvider`, `ceoModel`, `ceoContractedAt`,
// `ceoContractedBy`), and an agent node carries the contracted CEO mark (`isContractedCeo`,
// `contractModel`). All seven are optional, so a peer from before the contract route drops them
// (`sparseRecord` decodes only the keys it lists) and reads the company as uncontracted.
//
// B6 widening, under the same second capability: the company row also carries the CEO
// first-direction answer (`ceoFirstDirection`, `ceoFirstDirectionAt`). No third capability is
// needed: these two keys are the answer to the question the Contract itself asks (D17), they
// are optional like the five contract columns, and a peer from before the first-direction
// route drops them and reads the company as having no direction yet.
//
// There is no optimistic revision: a mutation is atomic per row, `updatedAt` records the write, and
// the host never answers 409 for a stale revision (D30). An error response uses the `adminRoute`
// error envelope (`error` and optional `code`); a missing capability answers with
// `error.team.companyUnsupported`, a write without admin rights with
// `error.team.companyAdminRequired`, and a company delete without owner rights with
// `error.team.companyOwnerRequired`. Each change sends `company-changed`; the client reads the
// company again. Bounds and meaning do not follow IPC changes; widening any of it needs a second
// capability string.
import { isDynamicRecord } from "../runtime-values";
import {
  type AdminDecoder,
  adminRoute,
  boolean,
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

export const COMPANY_CAPABILITY = "company-v1";
export const COMPANY_ROUTES = {
  read: "/v1/company",
  update: "/v1/company/update",
  archive: "/v1/company/archive",
  unarchive: "/v1/company/unarchive",
  delete: "/v1/company/delete",
  org: "/v1/company/org",
  members: "/v1/company/members",
  memberUpdate: "/v1/company/members/update",
  memberArchive: "/v1/company/members/archive",
  invites: "/v1/company/invites",
  inviteCreate: "/v1/company/invites/create",
  inviteRevoke: "/v1/company/invites/revoke",
  inviteMarkSent: "/v1/company/invites/mark-sent",
  joinRequests: "/v1/company/join-requests",
  joinRequestApprove: "/v1/company/join-requests/approve",
  joinRequestReject: "/v1/company/join-requests/reject",
  grants: "/v1/company/grants",
  grantSet: "/v1/company/grants/set",
} as const;

/** D31: at most 1,000 members, 100 active invites, and 500 pending join requests per company. */
const MAX_MEMBERS = 1_000;
const MAX_ACTIVE_INVITES = 100;
const MAX_PENDING_JOIN_REQUESTS = 500;
/** D23: the 12 BINDER permission keys. */
const PERMISSION_KEYS = [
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
] as const;

const timestamp = string(64);
const name = string(100);
const description = string(2_000);
const principalType = oneOf("user", "agent");
const orgRole = oneOf("ceo", "division_head", "team_lead", "member");
const memberStatus = oneOf("active", "suspended", "archived");
const principalRef = fields({ principalType, principalId: identifier });
const company = fields(
  {
    id: identifier,
    serverId: identifier,
    name,
    description: nullable(description),
    prefix: string(64),
    status: oneOf("active", "paused", "archived"),
    pauseReason: nullable(string(500)),
    pausedAt: nullable(timestamp),
    budgetMonthlyCents: count,
    spentMonthlyCents: count,
    requireBoardApprovalForNewAgents: boolean,
    createdAt: timestamp,
    updatedAt: timestamp,
  },
  {
    // B3 (company-contract-v1): the CEO contract columns. Absent on a host from before the
    // contract route, where the company reads as uncontracted.
    ceoAgentId: nullable(identifier),
    ceoProvider: nullable(string(64)),
    ceoModel: nullable(string(128)),
    ceoContractedAt: nullable(timestamp),
    ceoContractedBy: nullable(identifier),
    // B6 (company-contract-v1): the CEO first-direction answer. Absent on a host from before
    // the first-direction route, where the company reads as having no direction yet.
    ceoFirstDirection: nullable(oneOf("interview", "task", "dismissed")),
    ceoFirstDirectionAt: nullable(timestamp),
  },
);
/** The company row, with the contract columns: the response of `company-contract-v1`. */
export const companyRowCodec = company;
const member = fields(
  {
    principalType,
    principalId: identifier,
    orgRole: nullable(orgRole),
    humanRole: nullable(oneOf("owner", "admin", "operator", "viewer")),
    divisionId: nullable(identifier),
    teamId: nullable(identifier),
    jobTitle: nullable(string(100)),
    jobLevel: nullable(string(100)),
    reportsToMemberId: nullable(identifier),
    status: memberStatus,
    createdAt: timestamp,
    updatedAt: timestamp,
  },
  {
    /** The division-head job description (D24). Optional: a peer from before migration 74 has no column for it. */
    jobdesk: nullable(string(5_000)),
  },
);
const invite = fields({
  id: identifier,
  allowedJoinTypes: oneOf("human", "agent", "both"),
  humanRole: nullable(oneOf("owner", "admin", "operator", "viewer")),
  divisionId: nullable(identifier),
  teamId: nullable(identifier),
  invitedEmail: nullable(string(254)),
  deliveryStatus: oneOf("manual", "sent", "failed"),
  expiresAt: timestamp,
  revokedAt: nullable(timestamp),
  acceptedAt: nullable(timestamp),
  createdAt: timestamp,
  updatedAt: timestamp,
});
const joinRequest = fields({
  id: identifier,
  inviteId: identifier,
  requestType: oneOf("human", "agent"),
  status: oneOf("pending_approval", "approved", "rejected"),
  requestEmail: nullable(string(254)),
  agentName: nullable(name),
  adapterType: nullable(string(100)),
  capabilities: nullable(string(4_096)),
  createdAgentId: nullable(identifier),
  approvedAt: nullable(timestamp),
  rejectedAt: nullable(timestamp),
  createdAt: timestamp,
  updatedAt: timestamp,
});
const permissionKey = oneOf(...PERMISSION_KEYS);
const grant = fields({ permissionKey, scope: nullable(string(4_096)) });
const humanNode = fields({
  memberId: identifier,
  name,
  orgRole: nullable(orgRole),
  jobTitle: nullable(string(100)),
  status: memberStatus,
  reportsToMemberId: nullable(identifier),
  divisionId: nullable(identifier),
  teamId: nullable(identifier),
  unplaced: boolean,
});
const agentNode = fields(
  {
    agentId: identifier,
    name,
    status: oneOf("active", "idle", "terminated"),
    reportsToAgentId: nullable(identifier),
    divisionId: nullable(identifier),
    teamId: nullable(identifier),
    unplaced: boolean,
  },
  {
    // B3 (company-contract-v1): the contracted CEO mark, with the contracted model. Absent on a
    // host from before the contract route, and on every agent that is not the contracted CEO.
    isContractedCeo: boolean,
    contractModel: nullable(string(128)),
  },
);
export const exact =
  (names: string[], decode: AdminDecoder): AdminDecoder =>
  (input) => {
    if (!isDynamicRecord(input) || Object.keys(input).some((key) => !names.includes(key)))
      throw new Error("Invalid company request.");
    return decode(input);
  };

export const COMPANY_CODECS: ReadonlyMap<string, OptionalRouteCodec> = new Map([
  [COMPANY_ROUTES.read, adminRoute(empty, company)],
  [
    COMPANY_ROUTES.update,
    adminRoute(
      exact(
        [
          "name",
          "description",
          "prefix",
          "status",
          "pauseReason",
          "budgetMonthlyCents",
          "requireBoardApprovalForNewAgents",
        ],
        fields(
          {},
          {
            name,
            description: nullable(description),
            prefix: string(64),
            status: oneOf("active", "paused", "archived"),
            pauseReason: nullable(string(500)),
            budgetMonthlyCents: count,
            requireBoardApprovalForNewAgents: boolean,
          },
        ),
      ),
      company,
    ),
  ],
  [COMPANY_ROUTES.archive, adminRoute(empty, company)],
  [COMPANY_ROUTES.unarchive, adminRoute(empty, company)],
  [
    COMPANY_ROUTES.delete,
    adminRoute(
      exact(["mode"], fields({ mode: oneOf("archive", "deep-clean") })),
      fields({ outcome: oneOf("archived", "deleted"), companyId: identifier }),
    ),
  ],
  [
    COMPANY_ROUTES.org,
    adminRoute(empty, fields({ humans: list(humanNode, MAX_MEMBERS), agents: list(agentNode, MAX_MEMBERS) })),
  ],
  [COMPANY_ROUTES.members, adminRoute(empty, fields({ members: list(member, MAX_MEMBERS), total: count }))],
  [
    COMPANY_ROUTES.memberUpdate,
    adminRoute(
      exact(
        [
          "principalType",
          "principalId",
          "orgRole",
          "humanRole",
          "divisionId",
          "teamId",
          "jobTitle",
          "jobLevel",
          "jobdesk",
          "reportsToMemberId",
          "status",
        ],
        fields(
          { principalType, principalId: identifier },
          {
            orgRole: nullable(orgRole),
            humanRole: nullable(oneOf("owner", "admin", "operator", "viewer")),
            divisionId: nullable(identifier),
            teamId: nullable(identifier),
            jobTitle: nullable(string(100)),
            jobLevel: nullable(string(100)),
            jobdesk: nullable(string(5_000)),
            reportsToMemberId: nullable(identifier),
            status: memberStatus,
          },
        ),
      ),
      member,
    ),
  ],
  [
    COMPANY_ROUTES.memberArchive,
    adminRoute(
      exact(
        ["principalType", "principalId", "transferLeadershipTo"],
        fields({ principalType, principalId: identifier }, { transferLeadershipTo: nullable(principalRef) }),
      ),
      member,
    ),
  ],
  [COMPANY_ROUTES.invites, adminRoute(empty, fields({ invites: list(invite, MAX_ACTIVE_INVITES), total: count }))],
  [
    COMPANY_ROUTES.inviteCreate,
    adminRoute(
      exact(
        ["allowedJoinTypes", "humanRole", "divisionId", "teamId", "invitedEmail"],
        fields(
          { allowedJoinTypes: oneOf("human", "agent", "both") },
          {
            humanRole: nullable(oneOf("owner", "admin", "operator", "viewer")),
            divisionId: nullable(identifier),
            teamId: nullable(identifier),
            invitedEmail: nullable(string(254)),
          },
        ),
      ),
      fields({ invite, token: string(256) }),
    ),
  ],
  [COMPANY_ROUTES.inviteRevoke, adminRoute(exact(["inviteId"], fields({ inviteId: identifier })), invite)],
  [COMPANY_ROUTES.inviteMarkSent, adminRoute(exact(["inviteId"], fields({ inviteId: identifier })), invite)],
  [
    COMPANY_ROUTES.joinRequests,
    adminRoute(empty, fields({ requests: list(joinRequest, MAX_PENDING_JOIN_REQUESTS), total: count })),
  ],
  [COMPANY_ROUTES.joinRequestApprove, adminRoute(exact(["requestId"], fields({ requestId: identifier })), joinRequest)],
  [COMPANY_ROUTES.joinRequestReject, adminRoute(exact(["requestId"], fields({ requestId: identifier })), joinRequest)],
  [
    COMPANY_ROUTES.grants,
    adminRoute(
      exact(["principalType", "principalId"], fields({ principalType, principalId: identifier })),
      fields({ grants: list(grant, PERMISSION_KEYS.length) }),
    ),
  ],
  [
    COMPANY_ROUTES.grantSet,
    adminRoute(
      exact(
        ["principalType", "principalId", "grants"],
        fields({ principalType, principalId: identifier, grants: list(grant, PERMISSION_KEYS.length) }),
      ),
      fields({ grants: list(grant, PERMISSION_KEYS.length) }),
    ),
  ],
]);

export type CompanyEvent = { type: "company-changed" };

/** The company event in `value`, or null for any other event. */
export function companyEvent(value: unknown): CompanyEvent | null {
  if (!isDynamicRecord(value) || value.type !== "company-changed") return null;
  return { type: "company-changed" };
}
