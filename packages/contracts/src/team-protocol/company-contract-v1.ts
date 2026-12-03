// The CEO contract route (B3), a second capability beside the frozen `company-v1`.
//
// What it grants: an owner or admin contracts one agent as the CEO of the server's company,
// with the provider and model applied to that CEO. The write is one operation: it makes sure
// the CEO has a membership row, demotes the previously contracted CEO to a member that reports
// to the new CEO, asserts the new CEO as the root, writes the five contract columns
// (migration 68), and records one `ceo-contracted` entry in the server audit log. Contracting
// a second CEO replaces the first; the old CEO stays an agent of the company. The response is
// the company row, with the contract columns (`companyRowCodec` of `company-v1`).
//
// The same capability also carries the CEO first-direction answer (B6, D17): an owner or admin
// records what the user chose on the first-direction card in the CEO chat (`interview`, `task`,
// or `dismissed`), which writes the two first-direction columns (migration 69). The response
// is the company row again. No third capability: the answer belongs to the Contract the route
// already carries, and both new keys are optional in `companyRowCodec`, so a peer from before
// this route drops them and reads the company as having no direction yet.
//
// The route needs `company-contract-v1` on top of `company-v1`: a host from before the
// contract route answers that it does not support the company at all, and a client from
// before it never calls this path. The request body is exact: only `ceoAgentId`, `provider`
// and `model` are accepted for the contract, and only `direction` for the first direction.
//
// The same capability also carries the organisation direction (O2/O3): an owner or admin
// starts the CEO interview, reads the direction state, approves its summary, and decides one
// proposal at a time. The interview itself runs on the host: the routes only start it and
// read its state, so a remote client never sends an answer. The decide body is exact too:
// `proposalId` and `decision` are required, `note` and `createTask` optional, and
// `modelProvider` and `modelModel` optional under `company-decide-model-v1` (§26): the
// model an approved division is born with. The response
// of the first three routes is the whole direction state; the decide route answers the
// decided proposal row. No third capability: the direction belongs to the Contract the
// route already carries, and the host re-checks the decision through the same service the
// local IPC path uses, so a peer from before this route never sees a partial flow.
import {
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
import { companyRowCodec, exact } from "./company-v1";

export const COMPANY_CONTRACT_CAPABILITY = "company-contract-v1";
/**
 * A host that accepts the model of an approved division in the decide body (§26).
 * A client sends `modelProvider`/`modelModel` only to a host that has it: an older
 * host's decide codec is exact without them, so it would refuse the whole decision.
 * Without it, the host decides from the proposal's own model, as before.
 */
export const COMPANY_DECIDE_MODEL_CAPABILITY = "company-decide-model-v1";
export const COMPANY_CONTRACT_ROUTES = {
  contractCeo: "/v1/company/contract-ceo",
  setCeoFirstDirection: "/v1/company/set-ceo-first-direction",
  startOrgDirection: "/v1/company/start-org-direction",
  readOrgDirection: "/v1/company/read-org-direction",
  approveOrgDirection: "/v1/company/approve-org-direction",
  decideOrgProposal: "/v1/company/decide-org-proposal",
  proposeNextOrgDirection: "/v1/company/propose-next-org-direction",
} as const;

const nullableText = (maximum: number) => nullable(string(maximum));

const orgDirectionRowCodec = fields({
  id: identifier,
  companyId: identifier,
  version: count,
  buildWhat: nullableText(10_000),
  vision: nullableText(10_000),
  mission: nullableText(10_000),
  coreValues: nullableText(10_000),
  bylaws: nullableText(10_000),
  budget: nullableText(10_000),
  goals: nullableText(10_000),
  kpi: nullableText(10_000),
  okr: nullableText(10_000),
  summaryBody: nullableText(20_000),
  status: oneOf("draft", "summary_review", "sent"),
  createdBy: nullable(identifier),
  createdAt: string(64),
});

const directionQaRowCodec = fields({
  id: identifier,
  companyId: identifier,
  directionVersion: count,
  questionKey: oneOf("build_what", "vision", "mission", "core_values", "bylaws", "budget", "goals", "kpi", "okr"),
  questionText: string(10_000),
  answer: nullableText(10_000),
  status: oneOf("pending", "answered"),
  answeredAt: nullable(string(64)),
});

const orgAnalysisRowCodec = fields({
  id: identifier,
  companyId: identifier,
  directionVersion: count,
  totalActivities: count,
  divisionCount: count,
  status: oneOf("draft", "proposing", "done"),
  createdByAgentId: identifier,
  createdAt: string(64),
});

// The CEO recommendations are optional on the wire: a host from before migration
// 75 has no columns for them and omits them, so a peer reads the division with
// no recommendations. The IPC guard accepts the absence for the same reason. The
// recommended model is optional the same way: a host from before migration 76 has
// no columns for it, and a peer reads the division with no recommended model.
const orgAnalysisDivisionRowCodec = fields(
  {
    id: identifier,
    analysisId: identifier,
    proposalOrder: count,
    divisionName: string(200),
    description: nullableText(10_000),
    activityCount: count,
    activities: list(string(200), 100),
    headJobdesk: nullableText(5_000),
    proposalId: nullable(identifier),
  },
  {
    recommendedSkills: list(string(200), 100),
    recommendedApps: list(string(200), 100),
    recommendedPlugins: list(string(200), 100),
    recommendedProvider: nullable(string(64)),
    recommendedModel: nullable(string(128)),
  },
);

const orgProposalRowCodec = fields({
  id: identifier,
  companyId: identifier,
  kind: oneOf(
    "vision",
    "mission",
    "core_values",
    "bylaws",
    "budget",
    "goals",
    "kpi",
    "okr",
    "division",
    "head",
    "jobdesk",
    "task",
  ),
  title: string(200),
  body: string(20_000),
  targetId: nullable(identifier),
  targetName: nullable(string(200)),
  targetProvider: nullable(string(64)),
  targetModel: nullable(string(128)),
  jobdesk: nullableText(5_000),
  proposedByAgentId: identifier,
  proposedAt: string(64),
  status: oneOf("pending", "approved", "changes_requested", "rejected"),
  decisionNote: nullableText(2_000),
  decidedBy: nullable(identifier),
  decidedAt: nullable(string(64)),
  version: count,
  previousProposalId: nullable(identifier),
  analysisId: nullable(identifier),
  analysisDivisionId: nullable(identifier),
  createdTaskId: nullable(identifier),
});

const orgDirectionStateCodec = fields({
  direction: nullable(orgDirectionRowCodec),
  questions: list(directionQaRowCodec, 100),
  proposals: list(orgProposalRowCodec, 500),
  analysis: nullable(orgAnalysisRowCodec),
  analysisDivisions: list(orgAnalysisDivisionRowCodec, 100),
});

export const COMPANY_CONTRACT_CODECS: ReadonlyMap<string, OptionalRouteCodec> = new Map([
  [
    COMPANY_CONTRACT_ROUTES.contractCeo,
    adminRoute(
      exact(
        ["ceoAgentId", "provider", "model"],
        fields({ ceoAgentId: identifier, provider: string(64), model: string(128) }),
      ),
      companyRowCodec,
    ),
  ],
  [
    COMPANY_CONTRACT_ROUTES.setCeoFirstDirection,
    adminRoute(exact(["direction"], fields({ direction: oneOf("interview", "task", "dismissed") })), companyRowCodec),
  ],
  [COMPANY_CONTRACT_ROUTES.startOrgDirection, adminRoute(empty, orgDirectionStateCodec)],
  [COMPANY_CONTRACT_ROUTES.readOrgDirection, adminRoute(empty, orgDirectionStateCodec)],
  [COMPANY_CONTRACT_ROUTES.approveOrgDirection, adminRoute(empty, orgDirectionStateCodec)],
  [
    COMPANY_CONTRACT_ROUTES.decideOrgProposal,
    adminRoute(
      exact(
        ["proposalId", "decision", "note", "createTask", "modelProvider", "modelModel"],
        fields(
          { proposalId: identifier, decision: oneOf("approved", "changes_requested", "rejected") },
          {
            note: nullable(string(2_000)),
            createTask: boolean,
            // The model an approved division is born with (§26): only a client that
            // sees `company-decide-model-v1` on the host sends them; an older host
            // decides from the proposal's own model.
            modelProvider: nullable(string(64)),
            modelModel: nullable(string(128)),
          },
        ),
      ),
      orgProposalRowCodec,
    ),
  ],
  [COMPANY_CONTRACT_ROUTES.proposeNextOrgDirection, adminRoute(empty, fields({ enqueued: boolean }))],
]);
