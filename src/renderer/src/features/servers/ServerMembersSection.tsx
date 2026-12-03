import { type AgentProviderRef, providerDisplayName } from "@openbot/contracts/agent-providers";
import { isOpenBillingStatus } from "@openbot/contracts/billing";
import { DEFAULT_TEAM_MEMBER_LIMIT, INPUT_LIMITS } from "@openbot/contracts/input-limits";
import type {
  CompanyAgentOrgNode,
  CompanyDivisionRow,
  CompanyGrant,
  CompanyHumanOrgNode,
  CompanyHumanRole,
  CompanyInviteRow,
  CompanyJoinRequestRow,
  CompanyMemberRow,
  CompanyOrg,
  CompanyOrgRole,
  CompanyPermissionKey,
  CompanyRow,
  CompanyTeamRow,
  InviteSummary,
  TeamInviteSummary,
  TeamPresenceMember,
  TeamRole,
} from "@openbot/contracts/ipc";
import { COMPANY_PERMISSION_KEYS } from "@openbot/contracts/ipc";
import {
  LICENSE_INCLUDED_USERS,
  LICENSE_MAX_USERS,
  type License,
  licenseMonthlyAmount,
  licensePlanOf,
} from "@openbot/contracts/license";
import { normalizeEmailAddress } from "@openbot/contracts/validation";
import type { AppTextKey } from "@openbot/i18n";
import { sourceText } from "@openbot/i18n/source";
import {
  Alert,
  AlertContent,
  AlertDescription,
  AlertIcon,
  AlertTitle,
  Archive,
  Badge,
  Button,
  buttonVariants,
  Card,
  Check,
  Checkbox,
  ChevronDown,
  ChevronRight,
  ConfirmDialog,
  CopyButton,
  DropdownMenu,
  Ellipsis,
  Field,
  Input,
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
  Mail,
  Maximize2,
  QrCode,
  RefreshCw,
  ScanLine,
  Search,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  SettingsSection,
  SlidingTabs,
  SwitchField,
  Text,
  Trash2,
  UserRound,
} from "@openbot/ui";
import { RadioGroup } from "@openbot/ui/complex";
import { formatMinorMoney } from "@openbot/ui/features/billing/LicenseSection";
import { MemberRoleMenu } from "@openbot/ui/features/servers/ServerRoles";
import { teamMemberName } from "@openbot/ui/features/team/TeamPersonAvatar";
import { useText } from "@openbot/ui/text";
import { prefersReducedMotion } from "@openbot/ui/utils";
import type { JSX } from "@solidjs/web";
import { createEffect, createMemo, createSignal, createStore, For, onCleanup, Show, untrack } from "solid-js";
import { desktopAnalytics } from "../../analytics";
import { useAgents } from "../agents/agents-context";
import {
  buildDivisionModelChoices,
  ceoModelPairOf,
  divisionModelKey,
  splitDivisionModelKey,
} from "../company/division-model-choices";
import { type CompanyOrgPort, desktopCompanyOrgPort } from "./company-org-port";
import { ServerInvitesEmpty } from "./ServerInvitesEmpty";
import type { ServerRolesSection } from "./ServerRolesSection";
import { serverRoleCanAdminister, serverSupportsCapability } from "./server-capabilities";
import { buildOrgForest, layoutOrgForest, type OrgForestNode, orgChartEdgePath } from "./server-org-chart";
import type { ServerSettingsSectionHost } from "./server-settings-section";

type InviteMode = "link" | "email" | "perma";
type InviteRole = Exclude<TeamRole, "owner">;

const ROLE_OPTIONS: InviteRole[] = ["member", "admin"];
const ROLE_LABELS = {
  owner: "server.role.owner",
  admin: "server.role.admin",
  member: "server.role.member",
} as const satisfies Record<TeamRole, AppTextKey>;

/** Organisation (D19): the org role, the human role that owns the grant preset, and their labels. */
const ORG_ROLE_LABELS = {
  ceo: "members.org.roleCeo",
  division_head: "members.org.roleDivisionHead",
  team_lead: "members.org.roleTeamLead",
  member: "members.org.roleMember",
} as const satisfies Record<CompanyOrgRole, AppTextKey>;
const HUMAN_ROLE_LABELS = {
  owner: "members.org.humanOwner",
  admin: "members.org.humanAdmin",
  operator: "members.org.humanOperator",
  viewer: "members.org.humanViewer",
} as const satisfies Record<CompanyHumanRole, AppTextKey>;
/** The empty string is the "not set" option of the edit dialog's selects. */
const ORG_ROLE_OPTIONS: (CompanyOrgRole | "")[] = ["", "ceo", "division_head", "team_lead", "member"];
const HUMAN_ROLE_OPTIONS: (CompanyHumanRole | "")[] = ["", "owner", "admin", "operator", "viewer"];
const MEMBER_STATUS_OPTIONS = ["active", "suspended"] as const;
/** The invite roles (D20), as radio cards with Operator the default. */
const INVITE_ROLE_OPTIONS: CompanyHumanRole[] = ["owner", "admin", "operator", "viewer"];
const INVITE_JOIN_TYPES = ["human", "agent", "both"] as const;
type InviteJoinType = (typeof INVITE_JOIN_TYPES)[number];
const JOIN_TYPE_LABELS = {
  human: "invites.org.joinTypeHuman",
  agent: "invites.org.joinTypeAgent",
  both: "invites.org.joinTypeBoth",
} as const satisfies Record<InviteJoinType, AppTextKey>;
/**
 * The grant preset of each human role (D23), mirroring `COMPANY_ROLE_PRESETS` in
 * `src/backend/company/company-service.ts`. The service owns the presets; this copy only fills
 * the editor's checkboxes, and the save still goes through `grantSet`.
 */
const PERMISSION_PRESETS: Record<CompanyHumanRole, readonly CompanyPermissionKey[]> = {
  owner: [...COMPANY_PERMISSION_KEYS],
  admin: [
    "company.view",
    "company.invite",
    "company.approve_joins",
    "division.manage",
    "team.manage",
    "members.view",
    "members.manage",
    "agents.create",
    "agents.manage",
    "tasks.assign",
  ],
  operator: [
    "company.view",
    "company.invite",
    "division.manage",
    "team.manage",
    "members.view",
    "agents.create",
    "tasks.assign",
  ],
  viewer: ["company.view", "members.view"],
};
/** The 12 BINDER permission keys (D23), grouped as the editor shows them. */
const PERMISSION_GROUPS: { label: AppTextKey; keys: CompanyPermissionKey[] }[] = [
  {
    label: "permissions.org.groupCompany",
    keys: ["company.view", "company.manage", "company.invite", "company.approve_joins"],
  },
  { label: "permissions.org.groupDivision", keys: ["division.manage"] },
  { label: "permissions.org.groupTeam", keys: ["team.manage"] },
  {
    label: "permissions.org.groupMembers",
    keys: ["members.view", "members.manage", "members.edit_roles"],
  },
  { label: "permissions.org.groupAgents", keys: ["agents.create", "agents.manage"] },
  { label: "permissions.org.groupTasks", keys: ["tasks.assign"] },
];
const PERMISSION_KEY_LABELS: Record<CompanyPermissionKey, AppTextKey> = {
  "company.view": "permissions.org.keyCompanyView",
  "company.manage": "permissions.org.keyCompanyManage",
  "company.invite": "permissions.org.keyCompanyInvite",
  "company.approve_joins": "permissions.org.keyCompanyApproveJoins",
  "division.manage": "permissions.org.keyDivisionManage",
  "team.manage": "permissions.org.keyTeamManage",
  "members.view": "permissions.org.keyMembersView",
  "members.manage": "permissions.org.keyMembersManage",
  "members.edit_roles": "permissions.org.keyMembersEditRoles",
  "agents.create": "permissions.org.keyAgentsCreate",
  "agents.manage": "permissions.org.keyAgentsManage",
  "tasks.assign": "permissions.org.keyTasksAssign",
};
/** The invite history shows five rows, then five more per click (D20, as in Paperclip). */
const ORG_INVITE_HISTORY_PAGE_SIZE = 5;
const EMAIL_PLACEHOLDER = "person@company.com";
/** How long the account service keeps a single-use invite. Every server but a local development host uses it. */
const INVITE_LIFETIME_MS = 7 * 24 * 60 * 60 * 1_000;

/** The invite composer. `mode` picks which of `email` and `link` the panel is filling in. */
interface InvitePanel {
  email: string;
  emailError: string | null;
  link: string;
  mode: InviteMode;
  result: InviteSummary | null;
  showQr: boolean;
  role: InviteRole;
}

interface MembersPanel {
  removeId: string | null;
  /** A role change waits for confirmation: it can end the member's sessions on the server. */
  roleChange: { memberId: string; role: InviteRole } | null;
  revokeInviteId: string | null;
  search: string;
}

/**
 * The Members section's state. Each group's fields are written together - switching invite mode
 * clears three of the composer's fields - so they are one store rather than a signal each, and
 * replacing one field re-renders only what read that field.
 */
interface MembersPanels {
  invite: InvitePanel;
  members: MembersPanel;
  /** Set after this Mac publishes, to offer the remote desktop setup once. */
  offerRemoteDesktopSetup: boolean;
}

interface ServerMembersSection {
  /** Publication, the member list, and the organisation structure, agents, chart, permissions and join queue. */
  MembersPanel: () => JSX.Element;
  /** The legacy invite composer, the pending invites, and the organisation invites. */
  InvitesPanel: () => JSX.Element;
  /** The remove, role and revoke confirmations. They stay outside the panels so they keep their place in the dialog. */
  ConfirmDialogs: () => JSX.Element;
  /** Forgets the invite and search of the previous server when the dialog shows another one. */
  resetForServer(): void;
}

/** The Members section: publication, the invite composer, the member list, and the pending invites. */
export function createServerMembersSection(
  host: ServerSettingsSectionHost,
  options: { onSetUpDesktop: () => void; saveIdentityDraft: () => Promise<boolean> },
  roles: Pick<ServerRolesSection, "roles" | "setMemberRole">,
): ServerMembersSection {
  const { t, format, errorMessage } = useText();
  const { props, local, configured, published, actionsAvailable, busy, run } = host;
  const [panels, setPanels] = createStore<MembersPanels>({
    invite: {
      email: "",
      emailError: null,
      link: "",
      mode: "email",
      result: null,
      showQr: false,
      role: "member",
    },
    members: { removeId: null, roleChange: null, revokeInviteId: null, search: "" },
    offerRemoteDesktopSetup: false,
  });
  /** A clock, not panel state: it retires an invite row as its `expiresAt` passes. */
  const [now, setNow] = createSignal(Date.now());
  /** The full license that the next invite would add a user to, while the owner confirms it. */
  const [licenseStep, setLicenseStep] = createSignal<{ license: License; used: number; error: string | null } | null>(
    null,
  );

  /**
   * The organisation of this server (D19, D20, D21). The rows come from
   * `window.openbot.agent.company`, local or through `company-v1` on a joined server. The table
   * below still lists every server member: a member with no membership row shows no org meta
   * until an edit creates the row (G1: `memberUpdate` does not upsert).
   */
  interface OrgData {
    loaded: boolean;
    loading: boolean;
    error: string | null;
    members: CompanyMemberRow[];
    divisions: CompanyDivisionRow[];
    teams: CompanyTeamRow[];
    invites: CompanyInviteRow[];
    requests: CompanyJoinRequestRow[];
    /** The company row, whose contract columns name the CEO and its model (B3, D8). */
    company: CompanyRow | null;
    /** The two forests of D22, or null before the first load. */
    chart: CompanyOrg | null;
  }
  const [org, setOrg] = createStore<OrgData>({
    loaded: false,
    loading: false,
    error: null,
    members: [],
    divisions: [],
    teams: [],
    invites: [],
    requests: [],
    company: null,
    chart: null,
  });
  const { agentList, modelOptions } = useAgents();
  /** The contracted CEO model (D29): a division head must use another model. */
  const ceoModelPair = () => ceoModelPairOf(org.company);
  interface HeadCandidate {
    id: string;
    name: string;
    model: string;
    provider: AgentProviderRef;
    usedByCeo: boolean;
  }
  /** Agents of this company that can head a division, with the CEO model marked. */
  const headCandidates = createMemo<HeadCandidate[]>(() => {
    const ceo = ceoModelPair();
    const members = org.chart?.agents ?? [];
    return agentList()
      .filter((agent) => members.some((node) => node.agentId === agent.id))
      .map((agent) => ({
        id: agent.id,
        name: agent.name,
        model: agent.model,
        provider: agent.provider,
        usedByCeo: ceo !== null && agent.provider === ceo.provider && agent.model === ceo.model,
      }));
  });
  /** The label of a head candidate: name, model (provider), and the CEO mark. */
  function headCandidateLabel(candidate: HeadCandidate): string {
    const base = `${candidate.name} · ${candidate.model} (${providerDisplayName(candidate.provider)})`;
    return candidate.usedByCeo ? `${base} · ${t("division.headUsedByCeo")}` : base;
  }
  /** The models a division can take (D3): the same list the dashboard offers. The CEO
   * model never offers (D29 §42). */
  const divisionModelChoices = createMemo(() =>
    buildDivisionModelChoices({
      modelOptions: modelOptions(),
      agents: agentList(),
      divisions: org.divisions,
      ceoModel: ceoModelPair(),
    }),
  );
  /** The company port of the server the panel shows. Set when the panel mounts. */
  let orgPort: CompanyOrgPort | undefined;
  /** The edit dialog's draft, or null while it is closed. */
  interface OrgEditDraft {
    memberId: string;
    orgRole: CompanyOrgRole | null;
    humanRole: CompanyHumanRole | null;
    divisionId: string | null;
    teamId: string | null;
    jobTitle: string;
    jobLevel: string;
    reportsToMemberId: string | null;
    status: "active" | "suspended";
    error: string | null;
  }
  const [orgEdit, setOrgEdit] = createSignal<OrgEditDraft | null>(null);
  /** The archive dialog's target, or null while it is closed. */
  const [archiveTarget, setArchiveTarget] = createSignal<{
    member: TeamPresenceMember;
    row: CompanyMemberRow;
    transferId: string;
    error: string | null;
  } | null>(null);
  /** The division edit dialog's draft (F4), or null while it is closed. */
  interface DivisionDraft {
    divisionId: string | null;
    name: string;
    description: string;
    /** The agent picked as Head, or null for no Head. */
    headAgentId: string | null;
    /** The agent Head the dialog opened with, to demote only when it changes. */
    initialHeadAgentId: string | null;
    /** The model picked for the division, or null for no model (D3). */
    modelKey: string | null;
    /** The model the dialog opened with, to link only when it changes. */
    initialModelKey: string | null;
    error: string | null;
  }
  const [divisionEdit, setDivisionEdit] = createSignal<DivisionDraft | null>(null);
  /** The team edit dialog's draft (F4), or null while it is closed. */
  interface TeamDraft {
    teamId: string | null;
    name: string;
    description: string;
    divisionId: string | null;
    error: string | null;
  }
  const [teamEdit, setTeamEdit] = createSignal<TeamDraft | null>(null);
  /** The division delete dialog's target (F4), or null while it is closed. */
  const [divisionDeleteTarget, setDivisionDeleteTarget] = createSignal<{
    row: CompanyDivisionRow;
    error: string | null;
  } | null>(null);
  /** The team delete dialog's target (F4), or null while it is closed. */
  const [teamDeleteTarget, setTeamDeleteTarget] = createSignal<{
    row: CompanyTeamRow;
    error: string | null;
  } | null>(null);
  /**
   * The members of each division and team (F4), keyed by division or team id, from the port's
   * `divisionMembers` and `teamMembers`. The org load does not carry them, so they load
   * separately whenever the org rows change.
   */
  const [structureMembers, setStructureMembers] = createStore<Record<string, CompanyMemberRow[]>>({});
  createEffect(
    () => {
      if (!org.loaded) return null;
      return {
        divisions: org.divisions.filter((entry) => entry.status === "active").map((entry) => entry.id),
        teams: org.teams.filter((entry) => entry.status === "active").map((entry) => entry.id),
      };
    },
    (snapshot) => {
      if (snapshot) void loadStructureMembers(snapshot.divisions, snapshot.teams);
    },
  );
  /** The organisation invite composer (D20): role cards, join type, placement, email, one-time link. */
  const [orgInvite, setOrgInvite] = createStore<{
    role: CompanyHumanRole;
    joinType: InviteJoinType;
    divisionId: string;
    teamId: string;
    invitedEmail: string;
    created: { token: string; inviteId: string; invite: CompanyInviteRow } | null;
    error: string | null;
    shown: number;
  }>({
    role: "operator",
    joinType: "both",
    divisionId: "",
    teamId: "",
    invitedEmail: "",
    created: null,
    error: null,
    shown: ORG_INVITE_HISTORY_PAGE_SIZE,
  });
  const [revokeOrgInviteId, setRevokeOrgInviteId] = createSignal<string | null>(null);
  /** The join request queue (D21): a status filter, a type filter, and the outcome of the last decision. */
  type QueueFilters = {
    status: "pending_approval" | "approved" | "rejected" | "all";
    type: "human" | "agent" | "all";
  };
  const [queueFilters, setQueueFilters] = createStore<QueueFilters>({
    status: "pending_approval",
    type: "all",
  });
  const [queueError, setQueueError] = createSignal<string | null>(null);
  const [queueNotice, setQueueNotice] = createSignal<string | null>(null);
  const [rejectRequest, setRejectRequest] = createSignal<CompanyJoinRequestRow | null>(null);
  /** The org chart (D22): list or graph per forest, collapsed rows, and pan and zoom per forest. */
  const [chartView, setChartView] = createStore<{ humans: "list" | "graph"; agents: "list" | "graph" }>({
    humans: "list",
    agents: "list",
  });
  const [chartCollapsed, setChartCollapsed] = createSignal<ReadonlySet<string>>(new Set());
  const [graphView, setGraphView] = createStore<{
    humans: { scale: number; x: number; y: number };
    agents: { scale: number; x: number; y: number };
  }>({
    humans: { scale: 1, x: 0, y: 0 },
    agents: { scale: 1, x: 0, y: 0 },
  });
  /** The agent placement dialog's draft (D22), or null while it is closed. */
  interface AgentOrgEditDraft {
    agentId: string;
    name: string;
    reportsToAgentId: string | null;
    divisionId: string | null;
    teamId: string | null;
    error: string | null;
  }
  const [agentEdit, setAgentEdit] = createSignal<AgentOrgEditDraft | null>(null);
  /** The granular permissions editor (D23): the member shown, their grants, and the last outcome. */
  const [perm, setPerm] = createStore<{
    memberId: string;
    loading: boolean;
    error: string | null;
    notice: string | null;
    checked: CompanyPermissionKey[];
    scopes: Record<string, string | null>;
  }>({
    memberId: "",
    loading: false,
    error: null,
    notice: null,
    checked: [],
    scopes: {},
  });
  /** The placed and unplaced nodes of each forest, straight from the service (D22). */
  const placedHumans = createMemo(() => (org.chart?.humans ?? []).filter((node) => !node.unplaced));
  const unplacedHumans = createMemo(() => (org.chart?.humans ?? []).filter((node) => node.unplaced));
  const placedAgents = createMemo(() => (org.chart?.agents ?? []).filter((node) => !node.unplaced));
  const unplacedAgents = createMemo(() => (org.chart?.agents ?? []).filter((node) => node.unplaced));
  const humanForest = createMemo(() =>
    buildOrgForest(
      placedHumans(),
      (node) => node.memberId,
      (node) => node.reportsToMemberId,
    ),
  );
  const agentForest = createMemo(() =>
    buildOrgForest(
      placedAgents(),
      (node) => node.agentId,
      (node) => node.reportsToAgentId,
    ),
  );
  const humanLayout = createMemo(() => layoutOrgForest(humanForest(), (node) => node.memberId));
  const agentLayout = createMemo(() => layoutOrgForest(agentForest(), (node) => node.agentId));
  /** The human members the permissions editor can show: active server members, by name. */
  const permMembers = createMemo(() =>
    props.members
      .filter((member) => !member.disabled)
      .map((member) => ({ id: member.id, name: teamMemberName(member) })),
  );

  /** Whether this server can answer the company endpoints: local, or a joined host with `company-v1`. */
  const orgSupported = () => serverSupportsCapability(props.server, "company-v1");
  /** The membership row of one server member, or undefined when the member has none yet (G1). */
  const orgRowOf = (memberId: string) =>
    org.members.find((row) => row.principalType === "user" && row.principalId === memberId);
  /** The org meta of one member row, as one line: division, team, org role, job title, Company role. */
  function orgMeta(member: TeamPresenceMember): string | null {
    const row = orgRowOf(member.id);
    if (!row) return null;
    const parts: string[] = [];
    const division = row.divisionId ? org.divisions.find((entry) => entry.id === row.divisionId) : undefined;
    if (division) parts.push(division.name);
    const team = row.teamId ? org.teams.find((entry) => entry.id === row.teamId) : undefined;
    if (team) parts.push(team.name);
    if (row.orgRole) parts.push(t(ORG_ROLE_LABELS[row.orgRole]));
    if (row.jobTitle) parts.push(row.jobTitle);
    if (row.humanRole) parts.push(t(HUMAN_ROLE_LABELS[row.humanRole]));
    if (row.status === "archived") parts.push(t("members.org.archived"));
    else if (row.status === "suspended") parts.push(t("members.org.suspended"));
    return parts.length > 0 ? parts.join(" · ") : null;
  }
  function serverRoleRank(role: TeamRole): 1 | 2 | 3 {
    return role === "owner" ? 3 : role === "admin" ? 2 : 1;
  }
  const activeOwnersCount = () => activeMembers().filter((member) => member.role === "owner").length;
  /**
   * Why the archive action of one member is locked (D19, SV3 1.6), or null when it may run. The
   * service enforces the same guards; this only decides what the UI offers. The actor's own row
   * cannot be recognised here (G3: no member id of the actor reaches the renderer), so the
   * "cannot archive yourself" guard lives in the service alone and its error is shown on attempt.
   */
  function archiveBlockReason(member: TeamPresenceMember): string | null {
    if (member.role === "owner" && activeOwnersCount() <= 1) return t("members.org.archiveReasonLastOwner");
    if (member.role === "owner") return t("members.org.archiveReasonOwner");
    if (member.role === "admin") return t("members.org.archiveReasonAdmin");
    if (serverRoleRank(props.server.role ?? "member") <= serverRoleRank(member.role))
      return t("members.org.archiveReasonRank");
    return null;
  }
  /** The state of one org invite, in Paperclip's priority: revoked, accepted, expired, active. */
  function orgInviteState(invite: CompanyInviteRow): "active" | "accepted" | "expired" | "revoked" {
    if (invite.revokedAt !== null) return "revoked";
    if (invite.acceptedAt !== null) return "accepted";
    if (Date.parse(invite.expiresAt) <= now()) return "expired";
    return "active";
  }
  /** The delivery status of one org invite, as the history shows it (D24, mailto only). */
  function inviteDeliveryLabel(invite: CompanyInviteRow): AppTextKey {
    return invite.deliveryStatus === "sent"
      ? "invites.org.deliverySent"
      : invite.deliveryStatus === "failed"
        ? "invites.org.deliveryFailed"
        : "invites.org.deliveryManual";
  }
  /** The token of one invite, while it is still on screen after creation; null once it is gone. */
  function createdTokenOf(invite: CompanyInviteRow): string | null {
    const created = orgInvite.created;
    return created && created.inviteId === invite.id ? created.token : null;
  }
  /**
   * The mailto link of one invite (D24): the prefilled message carries the invite link when the
   * token is still on screen, and says so honestly when it is not. Opening it marks the invite
   * `sent` through `inviteMarkSent` (G-U2-1): `sent` means the link was opened, not that the
   * email was delivered, because mailto gives no sent confirmation.
   */
  function inviteMailHref(invite: CompanyInviteRow, token: string | null): string {
    const role = invite.humanRole
      ? t(HUMAN_ROLE_LABELS[invite.humanRole])
      : t(JOIN_TYPE_LABELS[invite.allowedJoinTypes]);
    const date = format.date(new Date(invite.expiresAt), {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
    const body = token
      ? t("invites.org.mailBody", { company: props.server.name, role, link: token, date })
      : t("invites.org.mailBodyNoLink", { company: props.server.name, role, date });
    const subject = t("invites.org.mailSubject", { company: props.server.name });
    return `mailto:${encodeURIComponent(invite.invitedEmail ?? "")}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  }
  const sortedOrgInvites = createMemo(() =>
    [...org.invites].sort((left, right) => right.createdAt.localeCompare(left.createdAt)),
  );
  const filteredRequests = createMemo(() =>
    [...org.requests]
      .filter(
        (request) =>
          (queueFilters.status === "all" || request.status === queueFilters.status) &&
          (queueFilters.type === "all" || request.requestType === queueFilters.type),
      )
      .sort((left, right) => right.createdAt.localeCompare(left.createdAt)),
  );
  /** The teams of one division, or every team when no division is picked. */
  const teamsOfDivision = (divisionId: string) =>
    divisionId ? org.teams.filter((team) => team.divisionId === divisionId) : org.teams;
  /** Labels for the edit dialog's selects, where "" is the "not set" option. */
  function orgRoleLabel(value: CompanyOrgRole | "" | null | undefined): string {
    return value === undefined || value === null || value === "" ? t("members.org.unset") : t(ORG_ROLE_LABELS[value]);
  }
  function humanRoleLabel(value: CompanyHumanRole | "" | null | undefined): string {
    return value === undefined || value === null || value === "" ? t("members.org.unset") : t(HUMAN_ROLE_LABELS[value]);
  }
  function divisionName(value: string | null | undefined): string {
    if (!value) return t("members.org.noDivision");
    return org.divisions.find((entry) => entry.id === value)?.name ?? value;
  }
  function teamName(value: string | null | undefined): string {
    if (!value) return t("members.org.noTeam");
    return org.teams.find((entry) => entry.id === value)?.name ?? value;
  }
  function memberNameById(memberId: string): string {
    const found = props.members.find((entry) => entry.id === memberId);
    return found ? teamMemberName(found) : memberId;
  }

  /**
   * Loads the org rows and returns the chart that was loaded, or null when the panel
   * cannot read it. Callers that only need the refresh ignore the return value.
   */
  async function loadOrg(): Promise<CompanyOrg | null> {
    const port = orgPort;
    if (!port || !orgSupported()) return null;
    setOrg((state) => {
      state.loading = true;
    });
    try {
      const [members, divisions, teams, invites, requests, company, chart] = await Promise.all([
        port.members(),
        port.divisions(),
        port.teams(),
        port.invites(),
        port.joinRequests(),
        port.read(),
        port.org(),
      ]);
      setOrg((state) => {
        state.loaded = true;
        state.loading = false;
        state.error = null;
        state.members = members.members;
        state.divisions = divisions.divisions;
        state.teams = teams.teams;
        state.invites = invites.invites;
        state.requests = requests.requests;
        state.company = company;
        state.chart = chart;
      });
      return chart;
    } catch (error) {
      setOrg((state) => {
        state.loaded = false;
        state.loading = false;
        state.error = errorMessage(error, t("members.org.loadFailed"));
      });
      return null;
    }
  }
  let inviteLinkInput: HTMLInputElement | undefined;
  let inviteEmailInput: HTMLInputElement | undefined;
  let expiryTimer: ReturnType<typeof setTimeout> | undefined;
  let inviteLinkSwapTimer: ReturnType<typeof setTimeout> | undefined;

  /**
   * Permanent links need a transport that carries the flag: local IPC or the account
   * plane. The frozen Team API projections strip it on legacy HTTP, where even two
   * updated peers would silently mint single-use, so the tab stays hidden there. A server
   * on this computer has a loopback address, but its invitations go to the account plane.
   */
  const permanentSupported = () => local() || props.server.apiUrl === null || props.server.thisComputer === true;
  const canManage = () => configured() && serverRoleCanAdminister(props.server);
  const activeInvites = createMemo(() =>
    props.invites.filter(
      (item) => (item.permanent || item.usedAt === null) && (item.permanent || Date.parse(item.expiresAt) > now()),
    ),
  );
  /** The invites the empty pending list shows as a faint example: the kinds this server can make. */
  const sampleInvites = createMemo((): TeamInviteSummary[] => {
    const expiresAt = new Date(now() + INVITE_LIFETIME_MS).toISOString();
    const sample = { expiresAt, usedAt: null, email: null, permanent: false, useCount: 0 } as const;
    return [
      { ...sample, id: "sample-email", role: "member", email: EMAIL_PLACEHOLDER },
      { ...sample, id: "sample-link", role: "member" },
      ...(permanentSupported()
        ? [{ ...sample, id: "sample-permanent", role: "member" as const, permanent: true }]
        : []),
      { ...sample, id: "sample-admin", role: "admin" },
    ];
  });
  const inviteUsed = () =>
    Boolean(
      panels.invite.result &&
        !panels.invite.result.permanent &&
        props.invites.some((invite) => invite.id === panels.invite.result?.id && invite.usedAt),
    );
  const inviteExpired = () =>
    Boolean(
      panels.invite.result && !panels.invite.result.permanent && Date.parse(panels.invite.result.expiresAt) <= now(),
    );
  const activeMembers = createMemo(() => props.members.filter((member) => !member.disabled));
  /**
   * This host or the account plane applies the limit, from the host's plan. A legacy HTTP peer can be
   * a version without it.
   */
  const memberLimit = () => (permanentSupported() ? (props.server.memberLimit ?? DEFAULT_TEAM_MEMBER_LIMIT) : null);
  const membersFull = () => {
    const limit = memberLimit();
    return limit !== null && activeMembers().length >= limit;
  };
  createEffect(
    () => membersFull() && canManage(),
    (full) => {
      if (full) desktopAnalytics.track("limit_reached", { kind: "members", action: "shown" });
    },
  );
  const trackInvite = (action: "invite_link_copied" | "invite_qr_shown") =>
    desktopAnalytics.track("team_action", {
      action,
      result: "succeeded",
      server_kind: props.server.kind,
      role: panels.invite.role,
    });
  const membersCount = () => {
    const count = activeMembers().length;
    const limit = memberLimit();
    return limit === null ? t("server.members.count", { count }) : t("server.members.limitCount", { count, limit });
  };
  const inactiveLegacyMembers = createMemo(() =>
    props.server.kind === "remote" && /^https?:\/\//u.test(props.server.apiUrl ?? "")
      ? props.members.filter((member) => member.disabled && member.role !== "owner")
      : [],
  );
  const filteredMembers = createMemo(() => {
    const query = panels.members.search.trim().toLowerCase();
    if (!query) return activeMembers();
    return activeMembers().filter((member) =>
      [teamMemberName(member), member.email, member.username].some((value) => value?.toLowerCase().includes(query)),
    );
  });
  const removeMember = createMemo(() => props.members.find((member) => member.id === panels.members.removeId) ?? null);
  const roleChange = createMemo(() => {
    const change = panels.members.roleChange;
    const member = change && props.members.find((item) => item.id === change.memberId);
    return member && change ? { member, role: change.role } : null;
  });
  const revokeInvite = createMemo(
    () => activeInvites().find((invite) => invite.id === panels.members.revokeInviteId) ?? null,
  );
  const canInvite = createMemo(
    () =>
      canManage() &&
      published() &&
      !membersFull() &&
      busy() === null &&
      (panels.invite.mode !== "email" || normalizeEmailAddress(panels.invite.email) !== null),
  );

  createEffect(
    () => ({ invites: props.invites, currentTime: now() }),
    ({ invites, currentTime }) => {
      const nextExpiry = untrack(
        () =>
          invites
            .filter((item) => !item.permanent && item.usedAt === null)
            .map((item) => Date.parse(item.expiresAt))
            .filter((value) => value > currentTime)
            .sort((left, right) => left - right)[0],
      );
      if (expiryTimer) clearTimeout(expiryTimer);
      expiryTimer = nextExpiry
        ? setTimeout(() => setNow(Date.now()), Math.min(nextExpiry - currentTime + 1, 2_147_483_647))
        : undefined;
    },
  );

  onCleanup(() => {
    if (expiryTimer) clearTimeout(expiryTimer);
    if (inviteLinkSwapTimer) clearTimeout(inviteLinkSwapTimer);
  });

  function resetInviteLink(): void {
    if (inviteLinkSwapTimer) clearTimeout(inviteLinkSwapTimer);
    inviteLinkSwapTimer = undefined;
    inviteLinkInput?.classList.remove("is-exit", "is-enter-start");
    setPanels((state) => {
      state.invite.link = "";
    });
  }

  function swapInviteLink(next: string): void {
    const element = inviteLinkInput;
    if (!element || prefersReducedMotion()) {
      setPanels((state) => {
        state.invite.link = next;
      });
      return;
    }
    if (inviteLinkSwapTimer) clearTimeout(inviteLinkSwapTimer);
    const duration =
      Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--text-swap-dur")) || 150;
    element.classList.add("is-exit");
    inviteLinkSwapTimer = setTimeout(() => {
      inviteLinkSwapTimer = undefined;
      setPanels((state) => {
        state.invite.link = next;
      });
      element.classList.remove("is-exit");
      element.classList.add("is-enter-start");
      void element.offsetHeight;
      element.classList.remove("is-enter-start");
    }, duration);
  }

  /**
   * The owner's open license and the people that it counts, when it is full and the invite can add a
   * person that it does not count yet. The account service refuses a join above the license, so the
   * owner adds a user first. Admins get null: the license is the owner's, and the join tells the person
   * that it is full. A failed read gets null, so it never blocks an invite.
   */
  async function fullLicense(email: string | null): Promise<{ license: License; used: number } | null> {
    const calls = props.license;
    if (!calls || props.server.role !== "owner") return null;
    const state = await calls.getState().catch(() => null);
    const license = state?.license;
    if (!state || !license || !isOpenBillingStatus(license.status) || state.used < license.users) return null;
    if (email && state.users.some((user) => normalizeEmailAddress(user.email) === email)) return null;
    return { license, used: state.used };
  }

  async function createInvite(licenseChecked = false): Promise<void> {
    const email = panels.invite.mode === "email" ? normalizeEmailAddress(panels.invite.email) : null;
    if (panels.invite.mode === "email" && !email) {
      setPanels((state) => {
        state.invite.emailError = t("server.invite.invalidEmail");
      });
      return;
    }
    if (!licenseChecked) {
      const check: { full: { license: License; used: number } | null } = { full: null };
      await run("invite", async () => {
        check.full = await fullLicense(email);
      });
      if (check.full) {
        setLicenseStep({ ...check.full, error: null });
        desktopAnalytics.track("limit_reached", { kind: "license_users", action: "shown", role: panels.invite.role });
        return;
      }
    }
    let result: InviteSummary | undefined;
    const role = panels.invite.role;
    const permanent = panels.invite.mode === "perma";
    const saved = await run("invite", async () => {
      result = await props.onCreateInvite({ role, ...(email ? { email } : {}), ...(permanent ? { permanent } : {}) });
    });
    if (!saved || !result) return;
    const created = result;
    setPanels((state) => {
      state.invite.result = created;
      state.invite.emailError = null;
      if (email) state.invite.email = "";
    });
    if (!created.email) swapInviteLink(created.inviteUrl);
  }

  /** An unnamed server gets a generated name as it publishes, so the switch needs no setup first. */
  async function setPublished(value: boolean): Promise<void> {
    const serverId = props.server.id;
    if (value && local() && !configured() && !(await options.saveIdentityDraft())) return;
    if (props.server.id !== serverId) return;
    const succeeded = await run("publish", () => props.onSetPublished(value));
    if (!succeeded || props.server.id !== serverId) return;
    setPanels((state) => {
      state.offerRemoteDesktopSetup = value && local() && props.platform === "darwin";
    });
  }

  function dismissRemoteDesktopSetup(): void {
    setPanels((state) => {
      state.offerRemoteDesktopSetup = false;
    });
  }

  function accessDescription() {
    if (!local()) return published() ? t("server.settings.remoteOnline") : t("server.settings.remoteOffline");
    if (published()) return t("server.settings.reachable");
    // The owner removed this server on another device, and the account service refused its automatic
    // publish. Main sends the status as its English source text (#5273).
    if (props.hostStatus?.message === sourceText("status.host.removed")) return t("status.host.removed");
    return configured() ? t("server.settings.notReachable") : t("server.settings.notPublished");
  }

  function resetForServer(): void {
    setPanels((state) => {
      state.offerRemoteDesktopSetup = false;
      state.invite.result = null;
      state.invite.showQr = false;
      state.members.search = "";
      state.members.roleChange = null;
      state.members.revokeInviteId = null;
    });
    setOrg((state) => {
      state.loaded = false;
      state.loading = false;
      state.error = null;
      state.members = [];
      state.divisions = [];
      state.teams = [];
      state.invites = [];
      state.requests = [];
      state.chart = null;
    });
    setOrgEdit(null);
    setAgentEdit(null);
    setPerm((state) => {
      state.memberId = "";
      state.loading = false;
      state.error = null;
      state.notice = null;
      state.checked = [];
      state.scopes = {};
    });
    setArchiveTarget(null);
    setOrgInvite((state) => {
      state.created = null;
      state.error = null;
      state.invitedEmail = "";
      state.shown = ORG_INVITE_HISTORY_PAGE_SIZE;
    });
    setRevokeOrgInviteId(null);
    setQueueError(null);
    setQueueNotice(null);
    setRejectRequest(null);
    setDivisionEdit(null);
    setTeamEdit(null);
    setDivisionDeleteTarget(null);
    setTeamDeleteTarget(null);
    setStructureMembers((state) => {
      for (const key of Object.keys(state)) delete state[key];
    });
    resetInviteLink();
  }

  /** The empty pending list's action: the composer above, on its email field. */
  function startEmailInvite(): void {
    if (panels.invite.mode !== "email") inviteTabsProps.onChange("email");
    // A hidden tab panel is inert, so the email field takes focus only after the tab change renders.
    requestAnimationFrame(() => {
      inviteEmailInput?.scrollIntoView({ block: "center", behavior: prefersReducedMotion() ? "auto" : "smooth" });
      inviteEmailInput?.focus({ preventScroll: true });
    });
  }

  const inviteTabsProps = {
    get value() {
      return panels.invite.mode;
    },
    onChange(value: string) {
      if (value !== "link" && value !== "email" && value !== "perma") return;
      setPanels((state) => {
        state.invite.mode = value;
        state.invite.result = null;
        state.invite.showQr = false;
        state.invite.emailError = null;
      });
      resetInviteLink();
    },
  };

  // The org rows load when the page shows, and again on every company change from any
  // device. The factory lives while the page shows, so the load is not tied to one tab:
  // switching between Members and Invites keeps the rows instead of reloading them.
  createEffect(
    () => props.server.id,
    (serverId) => {
      const port = desktopCompanyOrgPort(serverId);
      orgPort = port;
      const unsubscribe = port.onChanged(() => void loadOrg());
      void loadOrg();
      return unsubscribe;
    },
  );

  function MembersPanel() {
    return (
      <>
        {accessSection()}
        {/* An unnamed local server has no members yet: publishing it adds the owner. */}
        <Show when={configured()}>
          <SettingsSection
            class="server-settings-members-section"
            title={
              <span class="server-settings-members-title">
                {t("server.members.title")}
                <Badge variant={membersFull() ? "warning-light" : "secondary"}>{membersCount()}</Badge>
              </span>
            }
            actions={
              <label class="server-settings-search">
                <Search aria-hidden="true" />
                <span class="sr-only">{t("server.members.search")}</span>
                <Input
                  size="sm"
                  type="search"
                  placeholder={t("server.members.search")}
                  value={panels.members.search}
                  onValueChange={(value) =>
                    setPanels((state) => {
                      state.members.search = value;
                    })
                  }
                />
              </label>
            }
          >
            <ItemGroup class="settings-modal-card server-settings-members-list">
              <Show
                when={filteredMembers().length > 0}
                fallback={
                  <Item class="server-settings-empty-row">
                    <ItemContent>
                      <ItemDescription>{t("server.members.noMatch")}</ItemDescription>
                    </ItemContent>
                  </Item>
                }
              >
                <For each={filteredMembers()}>{(member) => memberRow(member)}</For>
              </Show>
            </ItemGroup>
          </SettingsSection>
        </Show>
        <Show when={canManage() && inactiveLegacyMembers().length > 0}>
          <SettingsSection
            title={t("server.members.inactiveTitle")}
            description={t("server.members.inactiveDescription")}
          >
            <ItemGroup class="settings-modal-card server-settings-members-list">
              <For each={inactiveLegacyMembers()}>{(member) => memberRow(member)}</For>
            </ItemGroup>
          </SettingsSection>
        </Show>
        <Show when={orgSupported()}>{orgMembersSections()}</Show>
      </>
    );
  }

  function InvitesPanel() {
    return (
      <>
        <Show when={canManage()}>{inviteComposer()}</Show>
        <Show when={canManage()}>{pendingInvites()}</Show>
        <Show when={orgSupported()}>{orgInvitesSections()}</Show>
      </>
    );
  }

  function accessSection() {
    return (
      <>
        <SettingsSection title={t("server.settings.access")}>
          <ItemGroup class="settings-modal-card">
            <SwitchField
              class="server-settings-publish-setting"
              size="default"
              checked={published()}
              disabled={!local() || Boolean(busy())}
              onChange={(value) => void setPublished(value)}
              label={local() ? t("server.settings.publish") : t("server.settings.published")}
              description={accessDescription()}
            />
          </ItemGroup>
        </SettingsSection>
        <Show when={panels.offerRemoteDesktopSetup}>
          <ItemGroup class="settings-modal-card">
            <Item>
              <ItemContent>
                <ItemTitle>{t("server.settings.setUpDesktopTitle")}</ItemTitle>
                <ItemDescription>{t("server.settings.setUpDesktopDescription")}</ItemDescription>
              </ItemContent>
              <ItemActions>
                <Button size="sm" variant="ghost" onClick={dismissRemoteDesktopSetup}>
                  {t("server.settings.later")}
                </Button>
                <Button
                  size="sm"
                  onClick={() => {
                    dismissRemoteDesktopSetup();
                    options.onSetUpDesktop();
                  }}
                >
                  {t("server.settings.setUp")}
                </Button>
              </ItemActions>
            </Item>
          </ItemGroup>
        </Show>
      </>
    );
  }

  function inviteComposer() {
    return (
      <SlidingTabs.Root {...inviteTabsProps}>
        <SettingsSection
          class="server-settings-invite-section"
          title={t("server.invite.title")}
          description={t("server.invite.description")}
          actions={
            <SlidingTabs.List aria-label={t("server.invite.method")}>
              <SlidingTabs.Trigger value="email">{t("server.invite.email")}</SlidingTabs.Trigger>
              <SlidingTabs.Trigger value="link">{t("server.invite.link")}</SlidingTabs.Trigger>
              <Show when={permanentSupported()}>
                <SlidingTabs.Trigger value="perma">{t("server.invite.permaLink")}</SlidingTabs.Trigger>
              </Show>
            </SlidingTabs.List>
          }
        >
          <Card class="server-settings-invite-card">
            <div class="server-settings-invite-composer">
              <SlidingTabs.ContentSlot>
                <SlidingTabs.Content value="email" class="server-settings-invite-mode-panel">
                  <Field
                    class="server-settings-invite-email-field"
                    label={t("server.invite.emailAddress")}
                    error={panels.invite.emailError}
                  >
                    <Input
                      ref={(element) => (inviteEmailInput = element)}
                      size="md"
                      type="email"
                      autocomplete="email"
                      maxlength={INPUT_LIMITS.email}
                      disabled={!published()}
                      placeholder={EMAIL_PLACEHOLDER}
                      value={panels.invite.email}
                      onValueChange={(value) =>
                        setPanels((state) => {
                          state.invite.email = value;
                          state.invite.emailError = null;
                        })
                      }
                      onBlur={() =>
                        panels.invite.email &&
                        !normalizeEmailAddress(panels.invite.email) &&
                        setPanels((state) => {
                          state.invite.emailError = t("server.invite.invalidEmail");
                        })
                      }
                    />
                  </Field>
                </SlidingTabs.Content>
                <SlidingTabs.Content value="link" class="server-settings-invite-mode-panel">
                  <Input
                    ref={(element) => (inviteLinkInput = element)}
                    class="server-settings-invite-link-input t-text-swap"
                    size="md"
                    readonly
                    aria-label={t("server.invite.linkLabel")}
                    placeholder={t("server.invite.linkPlaceholder")}
                    value={panels.invite.link}
                    title={panels.invite.link || undefined}
                    onFocus={(event) => event.currentTarget.select()}
                  />
                </SlidingTabs.Content>
                <SlidingTabs.Content value="perma" class="server-settings-invite-mode-panel">
                  <Input
                    class="server-settings-invite-link-input"
                    size="md"
                    readonly
                    aria-label={t("server.invite.permanentLink")}
                    placeholder={t("server.invite.linkPlaceholder")}
                    value={panels.invite.link}
                    title={panels.invite.link || undefined}
                    onFocus={(event) => event.currentTarget.select()}
                  />
                </SlidingTabs.Content>
              </SlidingTabs.ContentSlot>
              <Select<InviteRole>
                options={ROLE_OPTIONS}
                value={panels.invite.role}
                disabled={!published()}
                placement="bottom-end"
                onChange={(value) =>
                  value &&
                  setPanels((state) => {
                    state.invite.role = value;
                  })
                }
                itemComponent={(item) => <SelectItem item={item.item}>{t(ROLE_LABELS[item.item.rawValue])}</SelectItem>}
              >
                <SelectTrigger class="server-settings-role-select" size="sm" aria-label={t("server.invite.role")}>
                  <SelectValue<InviteRole>>{(state) => t(ROLE_LABELS[state.selectedOption()])}</SelectValue>
                </SelectTrigger>
                <SelectContent mount={host.menuMount()} />
              </Select>
              <Show
                when={
                  panels.invite.mode !== "email" && panels.invite.result && !panels.invite.result.email
                    ? panels.invite.result
                    : null
                }
                fallback={
                  <Button
                    type="button"
                    size="sm"
                    variant="default"
                    loading={busy() === "invite"}
                    disabled={!canInvite()}
                    onClick={() => void createInvite()}
                  >
                    {panels.invite.mode === "email" ? t("server.invite.send") : t("server.invite.createLink")}
                  </Button>
                }
              >
                {(result) => (
                  <div class="server-settings-invite-share">
                    <Button
                      size="sm"
                      variant="ghost"
                      class="server-settings-invite-new-link"
                      aria-label={t("server.invite.createNewLinkLabel")}
                      title={t("server.invite.createNewLink")}
                      loading={busy() === "invite"}
                      disabled={!canInvite()}
                      onClick={() => void createInvite()}
                    >
                      <RefreshCw />
                      {t("server.invite.newLink")}
                    </Button>
                    <Show when={!inviteUsed() && !inviteExpired()}>
                      <CopyButton
                        class="server-settings-invite-copy"
                        value={result().inviteUrl}
                        label={t("server.invite.copyLink")}
                        copiedLabel={t("common.copied")}
                        size="sm"
                        variant="default"
                        onCopy={() => trackInvite("invite_link_copied")}
                        onCopyError={host.showCopyError}
                      />
                      <Button
                        size="icon-sm"
                        variant="default"
                        aria-label={t("server.invite.showQr")}
                        aria-expanded={panels.invite.showQr ? "true" : "false"}
                        onClick={() => {
                          if (!panels.invite.showQr) trackInvite("invite_qr_shown");
                          setPanels((state) => {
                            state.invite.showQr = !state.invite.showQr;
                          });
                        }}
                      >
                        <ScanLine />
                      </Button>
                    </Show>
                  </div>
                )}
              </Show>
            </div>
            <Show when={panels.invite.mode === "perma" && !membersFull()}>
              <Text variant="caption" tone="muted" class="server-settings-invite-hint">
                {t("server.invite.permaHint")}
              </Text>
            </Show>
            <Show when={membersFull()}>
              <Text variant="caption" tone="muted" class="server-settings-invite-hint">
                {t("server.invite.full", { count: memberLimit() ?? DEFAULT_TEAM_MEMBER_LIMIT })}
              </Text>
            </Show>
            <Show
              when={
                panels.invite.showQr &&
                !inviteUsed() &&
                !inviteExpired() &&
                panels.invite.mode !== "email" &&
                panels.invite.result
              }
            >
              {(result) => (
                <div class="server-settings-invite-qr">
                  <QrCode value={result().inviteUrl} label={t("server.invite.qrLabel")} />
                  <Text variant="caption" tone="muted">
                    {t("server.invite.qrDescription")}
                  </Text>
                </div>
              )}
            </Show>
            <Show when={panels.invite.result && !panels.invite.result.permanent ? panels.invite.result : null}>
              {(result) => (
                <Alert class="server-settings-invite-result" tone="success" role="status">
                  <AlertIcon>
                    <Check />
                  </AlertIcon>
                  <AlertContent>
                    <AlertTitle>
                      {inviteUsed()
                        ? t("server.invite.accepted")
                        : inviteExpired()
                          ? t("server.invite.expired")
                          : result().email
                            ? t("server.invite.sent")
                            : t("server.invite.linkReady")}
                    </AlertTitle>
                    <AlertDescription>
                      {inviteUsed()
                        ? t("server.invite.acceptedDescription")
                        : inviteExpired()
                          ? t("server.invite.expiredDescription")
                          : result().email || t("server.invite.linkReadyDescription")}
                    </AlertDescription>
                  </AlertContent>
                </Alert>
              )}
            </Show>
          </Card>
        </SettingsSection>
      </SlidingTabs.Root>
    );
  }

  function memberRow(member: TeamPresenceMember) {
    return (
      <Item class="server-settings-member-row" data-disabled={member.disabled ? "" : undefined}>
        <ItemContent>
          <ItemTitle>{teamMemberName(member)}</ItemTitle>
          <ItemDescription class="server-settings-member-meta">{member.email ?? member.username}</ItemDescription>
          <Show when={orgMeta(member)}>
            {(meta) => <ItemDescription class="server-settings-member-meta">{meta()}</ItemDescription>}
          </Show>
          <Show when={canManage() && orgRowOf(member.id) ? archiveBlockReason(member) : null}>
            {(reason) => <ItemDescription class="server-settings-member-meta">{reason()}</ItemDescription>}
          </Show>
        </ItemContent>
        <ItemActions class="server-settings-member-actions">
          <Show when={member.role !== "owner"} fallback={<Badge variant="primary-light">{t(ROLE_LABELS.owner)}</Badge>}>
            <Show
              when={
                canManage() && actionsAvailable() && !member.disabled && member.role !== "owner" ? member.role : null
              }
              fallback={
                <Text variant="label-sm" tone="secondary">
                  {t(ROLE_LABELS[member.role])}
                </Text>
              }
            >
              {(serverRole) => (
                <MemberRoleMenu
                  memberId={member.id}
                  memberName={teamMemberName(member)}
                  serverRole={serverRole()}
                  roles={roles.roles()}
                  disabled={Boolean(busy())}
                  mount={host.menuMount()}
                  onServerRole={(role, trigger) => {
                    // The confirmation returns focus to the element focused when it opens.
                    trigger.focus({ preventScroll: true });
                    setPanels((state) => {
                      state.members.roleChange = { memberId: member.id, role };
                    });
                  }}
                  onToggleRole={(roleId, on) => roles.setMemberRole(roleId, member.id, on)}
                />
              )}
            </Show>
            <Show when={canManage() && actionsAvailable()}>
              <MemberActionsMenu
                member={member}
                mount={host.menuMount()}
                onRemove={(trigger) => {
                  // The confirmation returns focus to the element focused when it opens.
                  trigger.focus({ preventScroll: true });
                  setPanels((state) => {
                    state.members.removeId = member.id;
                  });
                }}
                onEditOrg={(trigger) => {
                  trigger.focus({ preventScroll: true });
                  openOrgEdit(member);
                }}
                onArchive={
                  orgRowOf(member.id)
                    ? (trigger) => {
                        trigger.focus({ preventScroll: true });
                        const row = orgRowOf(member.id);
                        if (row) setArchiveTarget({ member, row, transferId: "", error: null });
                      }
                    : undefined
                }
                archiveReason={orgRowOf(member.id) ? archiveBlockReason(member) : null}
              />
            </Show>
          </Show>
        </ItemActions>
      </Item>
    );
  }

  function inviteRow(invite: TeamInviteSummary, action: JSX.Element) {
    return (
      <Item class="server-settings-invite-row">
        <ItemContent>
          <ItemTitle>
            {invite.email ?? (invite.permanent ? t("server.invite.permanentLink") : t("server.invite.privateLink"))}
          </ItemTitle>
          <ItemDescription>
            {t(ROLE_LABELS[invite.role])} ·{" "}
            {invite.permanent
              ? t("server.invite.neverExpires", { count: invite.useCount })
              : t("server.invite.expires", {
                  date: format.date(new Date(invite.expiresAt), {
                    month: "short",
                    day: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  }),
                })}
          </ItemDescription>
        </ItemContent>
        <ItemActions>{action}</ItemActions>
      </Item>
    );
  }

  function pendingInvites() {
    return (
      <SettingsSection
        title={t("server.invite.pendingTitle")}
        actions={
          <Text variant="caption" tone="muted">
            {t("server.invite.pendingCount", { total: activeInvites().length })}
          </Text>
        }
      >
        <ItemGroup class="settings-modal-card server-settings-invites-list">
          <Show
            when={activeInvites().length > 0}
            fallback={
              <ServerInvitesEmpty
                samples={sampleInvites()}
                row={(invite) =>
                  inviteRow(
                    invite,
                    <span class={buttonVariants({ size: "sm", variant: "destructive-ghost" })}>
                      {t("server.invite.revoke")}
                    </span>,
                  )
                }
                disabled={!published() || membersFull()}
                onInvite={startEmailInvite}
              />
            }
          >
            <For each={activeInvites()}>
              {(invite) =>
                inviteRow(
                  invite,
                  <Button
                    type="button"
                    size="sm"
                    variant="destructive-ghost"
                    disabled={!actionsAvailable() || Boolean(busy())}
                    onClick={() =>
                      setPanels((state) => {
                        state.members.revokeInviteId = invite.id;
                      })
                    }
                  >
                    {t("server.invite.revoke")}
                  </Button>,
                )
              }
            </For>
          </Show>
        </ItemGroup>
      </SettingsSection>
    );
  }

  /** Opens the organisation edit dialog for one server member, from its row or a blank draft. */
  function openOrgEdit(member: TeamPresenceMember): void {
    const row = orgRowOf(member.id);
    setOrgEdit({
      memberId: member.id,
      orgRole: row?.orgRole ?? null,
      humanRole: row?.humanRole ?? null,
      divisionId: row?.divisionId ?? null,
      teamId: row?.teamId ?? null,
      jobTitle: row?.jobTitle ?? "",
      jobLevel: row?.jobLevel ?? "",
      reportsToMemberId: row?.reportsToMemberId ?? null,
      status: row?.status === "suspended" ? "suspended" : "active",
      error: null,
    });
  }

  /** Saves the edit dialog. A role change resynchronises the grants to the human role's preset in the service (D19, D23). */
  async function saveOrgEdit(): Promise<void> {
    const draft = orgEdit();
    const port = orgPort;
    if (!draft || !port) return;
    const existing = orgRowOf(draft.memberId);
    const saved = await run(`org-member:${draft.memberId}`, async () => {
      try {
        if (!existing) {
          // G1: memberUpdate does not upsert, so the row is created by placing the member in
          // the division or team the edit picked. Without either, no endpoint creates a bare
          // row, and the save stops here with the reason on screen.
          if (draft.divisionId) {
            await port.divisionMemberAssign({
              divisionId: draft.divisionId,
              principalType: "user",
              principalId: draft.memberId,
            });
          } else if (draft.teamId) {
            await port.teamMemberAssign({
              teamId: draft.teamId,
              principalType: "user",
              principalId: draft.memberId,
            });
          } else {
            setOrgEdit({ ...draft, error: t("members.org.noRow") });
            return;
          }
        }
        await port.memberUpdate({
          principalType: "user",
          principalId: draft.memberId,
          orgRole: draft.orgRole,
          humanRole: draft.humanRole,
          divisionId: draft.divisionId,
          teamId: draft.teamId,
          jobTitle: draft.jobTitle.trim() || null,
          jobLevel: draft.jobLevel.trim() || null,
          reportsToMemberId: draft.reportsToMemberId,
          status: draft.status,
        });
        setOrgEdit(null);
      } catch (error) {
        setOrgEdit({ ...draft, error: errorMessage(error, t("members.org.saveFailed")) });
      }
    });
    if (saved) await loadOrg();
  }

  /** Archives the member the archive dialog shows, handing their leadership over when one was picked. */
  async function confirmArchive(): Promise<void> {
    const target = archiveTarget();
    const port = orgPort;
    if (!target || !port) return;
    const saved = await run(`org-archive:${target.member.id}`, async () => {
      try {
        await port.memberArchive({
          principalType: "user",
          principalId: target.member.id,
          ...(target.transferId
            ? { transferLeadershipTo: { principalType: "user" as const, principalId: target.transferId } }
            : {}),
        });
        setArchiveTarget(null);
      } catch (error) {
        setArchiveTarget({ ...target, error: errorMessage(error, t("members.org.archiveFailed")) });
      }
    });
    if (saved) await loadOrg();
  }

  /** The display name of one org member row: a human by server member, an agent by chart node. */
  function orgMemberName(row: CompanyMemberRow): string {
    if (row.principalType === "user") return memberNameById(row.principalId);
    const agent = [...placedAgents(), ...unplacedAgents()].find((entry) => entry.agentId === row.principalId);
    return agent?.name ?? row.principalId;
  }
  /** The divisions the structure section shows: active first, then archived, each by name. */
  const sortedDivisions = createMemo(() =>
    [...org.divisions].sort(
      (left, right) =>
        (left.status === "active" ? 0 : 1) - (right.status === "active" ? 0 : 1) || left.name.localeCompare(right.name),
    ),
  );
  /** The teams the structure section shows: active first, then archived, each by name. */
  const sortedTeams = createMemo(() =>
    [...org.teams].sort(
      (left, right) =>
        (left.status === "active" ? 0 : 1) - (right.status === "active" ? 0 : 1) || left.name.localeCompare(right.name),
    ),
  );
  /**
   * Loads the members of each active division and team through the port. One failed row
   * leaves that row empty rather than failing the whole section; the org load above is
   * the section's error surface.
   */
  async function loadStructureMembers(divisionIds: string[], teamIds: string[]): Promise<void> {
    const port = orgPort;
    if (!port) return;
    const entries = await Promise.all([
      ...divisionIds.map(async (divisionId) => {
        try {
          const list = await port.divisionMembers({ divisionId });
          return { id: divisionId, members: list.members };
        } catch {
          return { id: divisionId, members: [] satisfies CompanyMemberRow[] };
        }
      }),
      ...teamIds.map(async (teamId) => {
        try {
          const list = await port.teamMembers({ teamId });
          return { id: teamId, members: list.members };
        } catch {
          return { id: teamId, members: [] satisfies CompanyMemberRow[] };
        }
      }),
    ]);
    setStructureMembers((state) => {
      for (const entry of entries) state[entry.id] = entry.members;
    });
  }
  /** One division row's meta line: member and team counts, then the member names. */
  function divisionMeta(division: CompanyDivisionRow): string {
    const parts: string[] = [];
    const members = structureMembers[division.id] ?? [];
    parts.push(`${t("division.members")} ${format.number(members.length)}`);
    const teams = org.teams.filter((team) => team.divisionId === division.id && team.status === "active");
    parts.push(`${t("division.teams")} ${format.number(teams.length)}`);
    if (division.status === "archived") parts.push(t("division.archived"));
    const names = members.map((member) => orgMemberName(member));
    if (names.length > 0) parts.push(names.join(", "));
    return parts.join(" · ");
  }
  /** One team row's meta line: parent division, member count, then the member names. */
  function teamMeta(team: CompanyTeamRow): string {
    const parts: string[] = [];
    parts.push(team.divisionId ? divisionName(team.divisionId) : t("team.noDivision"));
    const members = structureMembers[team.id] ?? [];
    parts.push(`${t("team.members")} ${format.number(members.length)}`);
    if (team.status === "archived") parts.push(t("team.archived"));
    const names = members.map((member) => orgMemberName(member));
    if (names.length > 0) parts.push(names.join(", "));
    return parts.join(" · ");
  }
  /** Labels for the team dialog's division select, where "" is the "no division" option. */
  function teamDivisionLabel(value: string | null | undefined): string {
    if (value === undefined || value === null || value === "") return t("team.noDivision");
    return divisionName(value);
  }
  /**
   * Opens the division dialog (F4), from a fresh org load (F3 lesson: a stale snapshot
   * writes nulls back). A missing row opens a blank create draft.
   */
  async function openDivisionEdit(row?: CompanyDivisionRow): Promise<void> {
    await loadOrg();
    const fresh = row ? org.divisions.find((entry) => entry.id === row.id) : undefined;
    // The division's current agent Head (D29): the dialog opens on it, so a save
    // that changes it can demote the old Head instead of leaving two.
    const currentHead = row
      ? org.members.find(
          (member) =>
            member.orgRole === "division_head" &&
            member.divisionId === row.id &&
            member.status === "active" &&
            member.principalType === "agent",
        )
      : undefined;
    setDivisionEdit({
      divisionId: fresh?.id ?? null,
      name: fresh?.name ?? "",
      description: fresh?.description ?? "",
      headAgentId: currentHead?.principalId ?? null,
      initialHeadAgentId: currentHead?.principalId ?? null,
      modelKey:
        fresh?.modelProvider && fresh?.modelModel ? divisionModelKey(fresh.modelProvider, fresh.modelModel) : null,
      initialModelKey:
        fresh?.modelProvider && fresh?.modelModel ? divisionModelKey(fresh.modelProvider, fresh.modelModel) : null,
      error: null,
    });
  }
  /** Saves the division dialog: create, or update when the draft carries an id. */
  async function saveDivisionEdit(): Promise<void> {
    const draft = divisionEdit();
    const port = orgPort;
    if (!draft || !port) return;
    const name = draft.name.trim();
    if (!name) {
      setDivisionEdit({ ...draft, error: t("division.nameRequired") });
      return;
    }
    const description = draft.description.trim() || null;
    // The created id, kept for a retry: without it a failed Head assignment would
    // create the division again on the next save.
    let savedDivisionId = draft.divisionId;
    const saved = await run(`org-division:${draft.divisionId ?? "new"}`, async () => {
      try {
        let divisionId = draft.divisionId;
        const model = draft.modelKey === null ? null : splitDivisionModelKey(draft.modelKey);
        if (divisionId) {
          await port.divisionUpdate({
            divisionId,
            name,
            description,
            // The model links only when the pick changed: an unchanged pick is not a save.
            ...(draft.modelKey !== draft.initialModelKey
              ? { modelProvider: model?.provider ?? null, modelModel: model?.model ?? null }
              : {}),
          });
        } else {
          const created = await port.divisionCreate({ name, description });
          divisionId = created.id;
        }
        savedDivisionId = divisionId;
        // `divisionCreate` carries no model (D3): a picked model links right after the
        // create, once the retry id is kept, so a failed link never creates it twice.
        if (!draft.divisionId && model !== null) {
          await port.divisionUpdate({ divisionId, modelProvider: model.provider, modelModel: model.model });
        }
        // The Head changes only when the pick differs from the open state: the old
        // Head is demoted first, so a division never has two, and the new Head is
        // assigned after. A refused assignment (D29) leaves the division headless,
        // never deleted, and the dialog stays open with the error.
        if (draft.headAgentId !== draft.initialHeadAgentId) {
          if (draft.initialHeadAgentId) {
            await port.memberUpdate({
              principalType: "agent",
              principalId: draft.initialHeadAgentId,
              divisionId,
              orgRole: "member",
            });
          }
          if (draft.headAgentId) {
            await port.memberUpdate({
              principalType: "agent",
              principalId: draft.headAgentId,
              divisionId,
              orgRole: "division_head",
            });
          }
        }
        setDivisionEdit(null);
      } catch (error) {
        setDivisionEdit({
          ...draft,
          divisionId: savedDivisionId,
          error: errorMessage(error, t("members.org.saveFailed")),
        });
      }
    });
    if (saved) await loadOrg();
  }
  /**
   * Archives the division the delete dialog shows (D13): the row only changes status, no
   * team and no member is deleted with it. The confirm text says so honestly.
   */
  async function confirmDivisionDelete(): Promise<void> {
    const target = divisionDeleteTarget();
    const port = orgPort;
    if (!target || !port) return;
    const saved = await run(`org-division-delete:${target.row.id}`, async () => {
      try {
        await port.divisionDelete({ divisionId: target.row.id });
        setDivisionDeleteTarget(null);
      } catch (error) {
        setDivisionDeleteTarget({ ...target, error: errorMessage(error, t("members.org.archiveFailed")) });
      }
    });
    if (saved) await loadOrg();
  }
  /**
   * Opens the team dialog (F4), from a fresh org load (F3 lesson: a stale snapshot writes
   * nulls back). A missing row opens a blank create draft.
   */
  async function openTeamEdit(row?: CompanyTeamRow): Promise<void> {
    await loadOrg();
    const fresh = row ? org.teams.find((entry) => entry.id === row.id) : undefined;
    setTeamEdit({
      teamId: fresh?.id ?? null,
      name: fresh?.name ?? "",
      description: fresh?.description ?? "",
      divisionId: fresh?.divisionId ?? null,
      error: null,
    });
  }
  /** Saves the team dialog: create, or update when the draft carries an id. The division may move. */
  async function saveTeamEdit(): Promise<void> {
    const draft = teamEdit();
    const port = orgPort;
    if (!draft || !port) return;
    const name = draft.name.trim();
    if (!name) {
      setTeamEdit({ ...draft, error: t("team.nameRequired") });
      return;
    }
    const description = draft.description.trim() || null;
    const saved = await run(`org-team:${draft.teamId ?? "new"}`, async () => {
      try {
        if (draft.teamId) {
          await port.teamUpdate({
            teamId: draft.teamId,
            name,
            description,
            divisionId: draft.divisionId,
          });
        } else {
          await port.teamCreate({ name, description, divisionId: draft.divisionId });
        }
        setTeamEdit(null);
      } catch (error) {
        setTeamEdit({ ...draft, error: errorMessage(error, t("members.org.saveFailed")) });
      }
    });
    if (saved) await loadOrg();
  }
  /**
   * Archives the team the delete dialog shows (D13): the row only changes status, no member
   * is deleted with it. The confirm text says so honestly.
   */
  async function confirmTeamDelete(): Promise<void> {
    const target = teamDeleteTarget();
    const port = orgPort;
    if (!target || !port) return;
    const saved = await run(`org-team-delete:${target.row.id}`, async () => {
      try {
        await port.teamDelete({ teamId: target.row.id });
        setTeamDeleteTarget(null);
      } catch (error) {
        setTeamDeleteTarget({ ...target, error: errorMessage(error, t("members.org.archiveFailed")) });
      }
    });
    if (saved) await loadOrg();
  }

  /** The active members the archive dialog can hand leadership to: active org members, not the target. */
  const archiveCandidates = createMemo(() => {
    const target = archiveTarget();
    if (!target) return [];
    return org.members.filter(
      (row) =>
        row.principalType === "user" &&
        row.status === "active" &&
        row.principalId !== target.member.id &&
        props.members.some((member) => member.id === row.principalId && !member.disabled),
    );
  });

  /** Creates an organisation invite (D20, D24) and keeps its one-time link on screen until replaced. */
  async function createOrgInvite(): Promise<void> {
    const port = orgPort;
    if (!port) return;
    const rawEmail = orgInvite.invitedEmail.trim();
    const invitedEmail = rawEmail ? normalizeEmailAddress(rawEmail) : null;
    if (rawEmail && !invitedEmail) {
      setOrgInvite((state) => {
        state.error = t("invites.org.emailInvalid");
      });
      return;
    }
    const saved = await run("org-invite", async () => {
      try {
        const created = await port.inviteCreate({
          allowedJoinTypes: orgInvite.joinType,
          humanRole: orgInvite.joinType === "agent" ? null : orgInvite.role,
          divisionId: orgInvite.divisionId || null,
          teamId: orgInvite.teamId || null,
          invitedEmail,
        });
        setOrgInvite((state) => {
          state.created = { token: created.token, inviteId: created.invite.id, invite: created.invite };
          state.error = null;
        });
      } catch (error) {
        setOrgInvite((state) => {
          state.error = errorMessage(error, t("invites.org.createFailed"));
        });
      }
    });
    if (saved) await loadOrg();
  }

  const revokeOrgInvite = createMemo(() => org.invites.find((invite) => invite.id === revokeOrgInviteId()) ?? null);

  async function confirmRevokeOrgInvite(): Promise<void> {
    const invite = revokeOrgInvite();
    const port = orgPort;
    if (!invite || !port) return;
    const saved = await run(`org-invite:${invite.id}`, async () => {
      try {
        await port.inviteRevoke({ inviteId: invite.id });
        setRevokeOrgInviteId(null);
      } catch (error) {
        setOrgInvite((state) => {
          state.error = errorMessage(error, t("invites.org.revokeFailed"));
        });
      }
    });
    if (saved) await loadOrg();
  }

  /** Approves one join request (D21). An agent without an active CEO fails with the honest 409 text. */
  async function approveRequest(request: CompanyJoinRequestRow): Promise<void> {
    const port = orgPort;
    if (!port) return;
    setQueueError(null);
    setQueueNotice(null);
    const saved = await run(`org-approve:${request.id}`, async () => {
      try {
        await port.joinRequestApprove(request.id);
        const name = request.agentName ?? request.requestEmail ?? t("invites.queue.unknown");
        setQueueNotice(
          request.requestType === "agent"
            ? t("invites.queue.approvedAgent", { name })
            : t("invites.queue.approvedHuman", { name }),
        );
      } catch (error) {
        setQueueError(errorMessage(error, t("invites.queue.approveFailed")));
      }
    });
    if (saved) await loadOrg();
  }

  async function confirmRejectRequest(): Promise<void> {
    const request = rejectRequest();
    const port = orgPort;
    if (!request || !port) return;
    const saved = await run(`org-reject:${request.id}`, async () => {
      try {
        await port.joinRequestReject(request.id);
        setRejectRequest(null);
      } catch (error) {
        setQueueError(errorMessage(error, t("invites.queue.rejectFailed")));
      }
    });
    if (saved) await loadOrg();
  }

  /** The organisation load state, shared by the Members and Invites panels. */
  function orgStatus() {
    return (
      <>
        <Show when={org.loading && !org.loaded}>
          <Text variant="caption" tone="muted">
            {t("common.loading")}
          </Text>
        </Show>
        <Show when={org.error}>
          {(error) => (
            <Alert tone="warning" role="status">
              <AlertContent>
                <AlertDescription>{error()}</AlertDescription>
              </AlertContent>
            </Alert>
          )}
        </Show>
      </>
    );
  }

  /** The organisation invites, for the Invites tab. */
  function orgInvitesSections() {
    return (
      <>
        {orgStatus()}
        <Show when={org.loaded}>{orgInvitesSection()}</Show>
      </>
    );
  }

  /** The organisation structure, agents, chart, permissions and join queue, for the Members tab. */
  function orgMembersSections() {
    return (
      <>
        {orgStatus()}
        <Show when={org.loaded}>
          {orgStructureSection()}
          {orgAgentsSection()}
          {orgChartSection()}
          {orgPermissionsSection()}
          {orgJoinQueueSection()}
        </Show>
      </>
    );
  }

  /** The organisation invites (D20): role radio cards, join type, placement, one-time link, history. */
  function orgInvitesSection() {
    const roleDescriptions = {
      owner: "invites.org.roleOwnerDescription",
      admin: "invites.org.roleAdminDescription",
      operator: "invites.org.roleOperatorDescription",
      viewer: "invites.org.roleViewerDescription",
    } as const satisfies Record<CompanyHumanRole, AppTextKey>;
    const actorIsOwner = () => props.server.role === "owner";
    const inviteRoleDisabled = (role: CompanyHumanRole): boolean =>
      role === "owner" ? !actorIsOwner() : role === "admin" ? !serverRoleCanAdminister(props.server) : false;
    return (
      <>
        <SettingsSection title={t("invites.org.title")} description={t("invites.org.description")}>
          <Show when={canManage()}>
            <Card class="server-settings-invite-card">
              <RadioGroup.Root
                class="server-settings-org-roles"
                aria-label={t("invites.org.role")}
                value={orgInvite.role}
                onChange={(value) => {
                  const role = INVITE_ROLE_OPTIONS.find((entry) => entry === value);
                  if (role)
                    setOrgInvite((state) => {
                      state.role = role;
                    });
                }}
              >
                <For each={INVITE_ROLE_OPTIONS}>
                  {(role) => (
                    <RadioGroup.Item
                      class="server-settings-org-role"
                      value={role}
                      disabled={inviteRoleDisabled(role)}
                      title={role === "owner" && !actorIsOwner() ? t("invites.org.ownerOnlyNote") : undefined}
                      onClick={() => {
                        if (inviteRoleDisabled(role)) return;
                        setOrgInvite((state) => {
                          state.role = role;
                        });
                      }}
                    >
                      <RadioGroup.ItemInput />
                      <RadioGroup.ItemControl class="server-settings-org-role-control" />
                      <span class="server-settings-org-role-text">
                        <RadioGroup.ItemLabel>
                          {t(HUMAN_ROLE_LABELS[role])}
                          {role === "operator" ? ` (${t("invites.org.roleDefault")})` : ""}
                        </RadioGroup.ItemLabel>
                        <RadioGroup.ItemDescription>{t(roleDescriptions[role])}</RadioGroup.ItemDescription>
                      </span>
                    </RadioGroup.Item>
                  )}
                </For>
              </RadioGroup.Root>
              <Show when={!actorIsOwner()}>
                <Text variant="caption" tone="muted">
                  {t("invites.org.ownerOnlyNote")}
                </Text>
              </Show>
              <div class="server-settings-org-invite-fields">
                <Field label={t("invites.org.joinType")}>
                  <Select<InviteJoinType>
                    options={[...INVITE_JOIN_TYPES]}
                    value={orgInvite.joinType}
                    placement="bottom-end"
                    onChange={(value) => {
                      if (value)
                        setOrgInvite((state) => {
                          state.joinType = value;
                        });
                    }}
                    itemComponent={(item) => (
                      <SelectItem item={item.item}>{t(JOIN_TYPE_LABELS[item.item.rawValue])}</SelectItem>
                    )}
                  >
                    <SelectTrigger size="sm" aria-label={t("invites.org.joinType")}>
                      <SelectValue<InviteJoinType>>
                        {(state) => {
                          const selected = state.selectedOption();
                          return selected ? t(JOIN_TYPE_LABELS[selected]) : "";
                        }}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent mount={host.menuMount()} />
                  </Select>
                </Field>
                <Field label={t("invites.org.division")}>
                  <Select<string>
                    options={[
                      "",
                      ...org.divisions.filter((entry) => entry.status === "active").map((entry) => entry.id),
                    ]}
                    value={orgInvite.divisionId}
                    placement="bottom-end"
                    onChange={(value) => {
                      if (value === undefined) return;
                      const next = value ?? "";
                      setOrgInvite((state) => {
                        state.divisionId = next;
                        if (next && state.teamId) {
                          const team = org.teams.find((entry) => entry.id === state.teamId);
                          if (team && team.divisionId !== next) state.teamId = "";
                        }
                      });
                    }}
                    itemComponent={(item) => (
                      <SelectItem item={item.item}>
                        {item.item.rawValue === ""
                          ? t("invites.org.noPlacement")
                          : (org.divisions.find((entry) => entry.id === item.item.rawValue)?.name ?? "")}
                      </SelectItem>
                    )}
                  >
                    <SelectTrigger size="sm" aria-label={t("invites.org.division")}>
                      <SelectValue<string>>
                        {(state) => {
                          const selected = state.selectedOption() ?? "";
                          return selected === ""
                            ? t("invites.org.noPlacement")
                            : (org.divisions.find((entry) => entry.id === selected)?.name ?? "");
                        }}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent mount={host.menuMount()} />
                  </Select>
                </Field>
                <Field label={t("invites.org.team")}>
                  <Select<string>
                    options={[
                      "",
                      ...teamsOfDivision(orgInvite.divisionId)
                        .filter((entry) => entry.status === "active")
                        .map((entry) => entry.id),
                    ]}
                    value={orgInvite.teamId}
                    placement="bottom-end"
                    onChange={(value) => {
                      if (value === undefined) return;
                      const next = value ?? "";
                      setOrgInvite((state) => {
                        state.teamId = next;
                        if (next) {
                          const team = org.teams.find((entry) => entry.id === next);
                          if (team?.divisionId) state.divisionId = team.divisionId;
                        }
                      });
                    }}
                    itemComponent={(item) => (
                      <SelectItem item={item.item}>
                        {item.item.rawValue === ""
                          ? t("invites.org.noPlacement")
                          : (org.teams.find((entry) => entry.id === item.item.rawValue)?.name ?? "")}
                      </SelectItem>
                    )}
                  >
                    <SelectTrigger size="sm" aria-label={t("invites.org.team")}>
                      <SelectValue<string>>
                        {(state) => {
                          const selected = state.selectedOption() ?? "";
                          return selected === ""
                            ? t("invites.org.noPlacement")
                            : (org.teams.find((entry) => entry.id === selected)?.name ?? "");
                        }}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent mount={host.menuMount()} />
                  </Select>
                </Field>
                <Field label={t("invites.org.email")}>
                  <Input
                    size="md"
                    type="email"
                    maxlength={254}
                    placeholder={EMAIL_PLACEHOLDER}
                    value={orgInvite.invitedEmail}
                    onValueChange={(value) =>
                      setOrgInvite((state) => {
                        state.invitedEmail = value;
                      })
                    }
                  />
                </Field>
              </div>
              <Button
                type="button"
                size="sm"
                variant="default"
                loading={busy() === "org-invite"}
                disabled={!actionsAvailable() || Boolean(busy())}
                onClick={() => void createOrgInvite()}
              >
                {t("invites.org.create")}
              </Button>
              <Show when={orgInvite.error}>
                {(error) => (
                  <Alert tone="danger" role="status">
                    <AlertContent>
                      <AlertDescription>{error()}</AlertDescription>
                    </AlertContent>
                  </Alert>
                )}
              </Show>
              <Show when={orgInvite.created}>
                {(created) => (
                  <Alert tone="success" role="status">
                    <AlertIcon>
                      <Check />
                    </AlertIcon>
                    <AlertContent>
                      <AlertTitle>{t("invites.org.createdTitle")}</AlertTitle>
                      <AlertDescription>{t("invites.org.createdDescription")}</AlertDescription>
                      <div class="server-settings-org-invite-link">
                        <Input size="md" readonly aria-label={t("invites.org.copyLink")} value={created().token} />
                        <CopyButton
                          value={created().token}
                          label={t("invites.org.copyLink")}
                          copiedLabel={t("common.copied")}
                          size="sm"
                          variant="default"
                          onCopyError={host.showCopyError}
                        />
                      </div>
                      <Show when={created().invite.invitedEmail}>
                        <Text variant="caption" tone="muted">
                          {t("invites.org.sendEmailDescription")}
                        </Text>
                        <a
                          class={buttonVariants({ size: "sm", variant: "default" })}
                          href={inviteMailHref(created().invite, created().token)}
                          onClick={() => void markInviteEmailSent(created().invite)}
                        >
                          <Mail aria-hidden="true" />
                          {t("invites.org.sendEmail")}
                        </a>
                      </Show>
                    </AlertContent>
                  </Alert>
                )}
              </Show>
            </Card>
          </Show>
        </SettingsSection>
        <SettingsSection title={t("invites.org.historyTitle")}>
          <ItemGroup class="settings-modal-card server-settings-invites-list">
            <Show
              when={sortedOrgInvites().length > 0}
              fallback={
                <Item class="server-settings-empty-row">
                  <ItemContent>
                    <ItemDescription>{t("invites.org.empty")}</ItemDescription>
                  </ItemContent>
                </Item>
              }
            >
              <For each={sortedOrgInvites().slice(0, orgInvite.shown)}>
                {(invite) => {
                  const state = orgInviteState(invite);
                  return (
                    <Item class="server-settings-invite-row">
                      <ItemContent>
                        <ItemTitle>
                          {t(JOIN_TYPE_LABELS[invite.allowedJoinTypes])}
                          {invite.humanRole ? ` · ${t(HUMAN_ROLE_LABELS[invite.humanRole])}` : ""}
                        </ItemTitle>
                        <ItemDescription>
                          {t("invites.org.expires", {
                            date: format.date(new Date(invite.expiresAt), {
                              month: "short",
                              day: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                            }),
                          })}
                          <Show when={invite.invitedEmail}>
                            {(email) => (
                              <>
                                {" · "}
                                {t("invites.org.invitedTo", { email: email() })}
                                {" · "}
                                {t(inviteDeliveryLabel(invite))}
                              </>
                            )}
                          </Show>
                        </ItemDescription>
                      </ItemContent>
                      <ItemActions>
                        <Badge
                          variant={
                            state === "active" ? "primary-light" : state === "accepted" ? "secondary" : "warning-light"
                          }
                        >
                          {t(
                            state === "active"
                              ? "invites.org.stateActive"
                              : state === "accepted"
                                ? "invites.org.stateAccepted"
                                : state === "expired"
                                  ? "invites.org.stateExpired"
                                  : "invites.org.stateRevoked",
                          )}
                        </Badge>
                        <Show when={canManage() && invite.invitedEmail}>
                          <a
                            class={buttonVariants({ size: "sm", variant: "ghost" })}
                            href={inviteMailHref(invite, createdTokenOf(invite))}
                            onClick={() => void markInviteEmailSent(invite)}
                          >
                            <Mail aria-hidden="true" />
                            {t("invites.org.sendEmail")}
                          </a>
                        </Show>
                        <Show when={canManage() && state === "active"}>
                          <Button
                            type="button"
                            size="sm"
                            variant="destructive-ghost"
                            disabled={!actionsAvailable() || Boolean(busy())}
                            onClick={() => setRevokeOrgInviteId(invite.id)}
                          >
                            {t("invites.org.revoke")}
                          </Button>
                        </Show>
                      </ItemActions>
                    </Item>
                  );
                }}
              </For>
            </Show>
          </ItemGroup>
          <Show when={sortedOrgInvites().length > orgInvite.shown}>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() =>
                setOrgInvite((state) => {
                  state.shown = orgInvite.shown + ORG_INVITE_HISTORY_PAGE_SIZE;
                })
              }
            >
              {t("invites.org.showMore")}
            </Button>
          </Show>
        </SettingsSection>
      </>
    );
  }

  /** The subtitle of one human node: org role and job title. */
  function humanNodeSub(node: CompanyHumanOrgNode): string | null {
    const parts: string[] = [];
    if (node.orgRole) parts.push(t(ORG_ROLE_LABELS[node.orgRole]));
    if (node.jobTitle) parts.push(node.jobTitle);
    return parts.length > 0 ? parts.join(" · ") : null;
  }
  /** The subtitle of one agent node: placement and status. Terminated agents never reach the chart. */
  function agentNodeSub(node: CompanyAgentOrgNode): string | null {
    const parts: string[] = [];
    if (node.divisionId) parts.push(divisionName(node.divisionId));
    if (node.teamId) parts.push(teamName(node.teamId));
    parts.push(t(node.status === "idle" ? "orgchart.agentIdle" : "orgchart.agentActive"));
    return parts.join(" · ");
  }
  /** Opens the human edit dialog for one chart node, when the node is a server member. */
  function openHumanFromChart(node: CompanyHumanOrgNode): void {
    const member = props.members.find((entry) => entry.id === node.memberId);
    if (member) openOrgEdit(member);
  }
  /**
   * Opens the agent placement dialog for one chart node. The draft is built from a fresh
   * org read (F3): the panel snapshot only loads on mount and never refreshes for this
   * child server, so a draft built from the clicked node can carry a stale null placement
   * that the save then writes back and clears the division. When the fresh read fails or
   * the agent is gone from it, the clicked node is used as before.
   */
  async function openAgentEdit(node: CompanyAgentOrgNode): Promise<void> {
    let fresh = node;
    const chart = await loadOrg();
    const found = chart?.agents.find((entry) => entry.agentId === node.agentId);
    if (found) fresh = found;
    setAgentEdit({
      agentId: fresh.agentId,
      name: fresh.name,
      reportsToAgentId: fresh.reportsToAgentId,
      divisionId: fresh.divisionId,
      teamId: fresh.teamId,
      error: null,
    });
  }
  /**
   * Saves the agent placement dialog. Division and team go through `memberUpdate`, which the
   * `company-v1` route carries to a joined host too. The manager goes through `agent.updateAgent`,
   * which only sticks on the computer that runs the server (G-U2-2), so on a joined server the
   * manager picker is disabled and this call is skipped.
   */
  async function saveAgentEdit(): Promise<void> {
    const draft = agentEdit();
    const port = orgPort;
    if (!draft || !port) return;
    const saved = await run(`org-agent:${draft.agentId}`, async () => {
      try {
        await port.memberUpdate({
          principalType: "agent",
          principalId: draft.agentId,
          divisionId: draft.divisionId,
          teamId: draft.teamId,
        });
        if (orgSupported()) {
          await window.openbot.agent.updateAgent(
            {
              agentId: draft.agentId,
              reportsToAgentId: draft.reportsToAgentId,
              divisionId: draft.divisionId,
              teamId: draft.teamId,
            },
            props.server.id,
          );
        }
        setAgentEdit(null);
      } catch (error) {
        setAgentEdit({ ...draft, error: errorMessage(error, t("orgchart.saveFailed")) });
      }
    });
    if (saved) await loadOrg();
  }
  /** Collapses or expands one tree row of the chart. */
  function toggleChartCollapsed(kind: "humans" | "agents", id: string): void {
    const key = `${kind}:${id}`;
    setChartCollapsed((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }
  /** The drag of one graph viewport, or null while nothing is dragged. */
  let graphDrag: {
    kind: "humans" | "agents";
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  } | null = null;
  let humanGraphViewport: HTMLDivElement | undefined;
  let agentGraphViewport: HTMLDivElement | undefined;
  /** Starts a graph drag from the canvas background, never from a button or a link. */
  function onGraphPointerDown(kind: "humans" | "agents"): (event: PointerEvent) => void {
    return (event) => {
      if (event.button !== 0) return;
      if (event.target instanceof HTMLElement && event.target.closest("button, a, input, select")) return;
      const view = graphView[kind];
      graphDrag = {
        kind,
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        originX: view.x,
        originY: view.y,
      };
      const current = event.currentTarget;
      if (current instanceof HTMLElement) current.setPointerCapture(event.pointerId);
    };
  }
  function onGraphPointerMove(event: PointerEvent): void {
    if (!graphDrag || event.pointerId !== graphDrag.pointerId) return;
    const drag = graphDrag;
    setGraphView((state) => {
      state[drag.kind].x = drag.originX + (event.clientX - drag.startX);
      state[drag.kind].y = drag.originY + (event.clientY - drag.startY);
    });
  }
  function onGraphPointerUp(event: PointerEvent): void {
    if (graphDrag && event.pointerId === graphDrag.pointerId) graphDrag = null;
  }
  function zoomGraph(kind: "humans" | "agents", factor: number): void {
    setGraphView((state) => {
      state[kind].scale = Math.min(2, Math.max(0.2, state[kind].scale * factor));
    });
  }
  /** Fits one forest into its viewport, never zooming past 1. */
  function fitGraph(kind: "humans" | "agents"): void {
    const viewport = kind === "humans" ? humanGraphViewport : agentGraphViewport;
    const layout = kind === "humans" ? humanLayout() : agentLayout();
    if (!viewport) return;
    const scale = Math.min(1, Math.max(0.2, (viewport.clientWidth - 32) / layout.width));
    setGraphView((state) => {
      state[kind].scale = scale;
      state[kind].x = Math.max(0, (viewport.clientWidth - layout.width * scale) / 2);
      state[kind].y = 16;
    });
  }
  /** The indented tree rows of the human forest (D22, Paperclip Org.tsx). */
  function humanTreeRows(forest: OrgForestNode<CompanyHumanOrgNode>[], depth: number): JSX.Element {
    return (
      <For each={forest}>
        {(wrapped) => {
          const node = wrapped.node;
          const collapsed = () => chartCollapsed().has(`humans:${node.memberId}`);
          return (
            <>
              <div class="server-settings-org-row" style={{ "padding-left": `${depth * 16 + 12}px` }}>
                <Show
                  when={wrapped.children.length > 0}
                  fallback={<span class="server-settings-org-row-toggle" aria-hidden="true" />}
                >
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    class="server-settings-org-row-toggle"
                    onClick={() => toggleChartCollapsed("humans", node.memberId)}
                  >
                    <Show when={collapsed()} fallback={<ChevronDown aria-hidden="true" />}>
                      <ChevronRight aria-hidden="true" />
                    </Show>
                  </Button>
                </Show>
                <span class="server-settings-org-dot" data-status={node.status} aria-hidden="true" />
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  class="server-settings-org-row-name"
                  onClick={() => openHumanFromChart(node)}
                >
                  <span>{node.name}</span>
                  <Show when={humanNodeSub(node)}>
                    {(sub) => <span class="server-settings-org-row-sub">{sub()}</span>}
                  </Show>
                </Button>
              </div>
              <Show when={!collapsed()}>{humanTreeRows(wrapped.children, depth + 1)}</Show>
            </>
          );
        }}
      </For>
    );
  }
  /** The indented tree rows of the agent forest (D22, Paperclip Org.tsx). */
  function agentTreeRows(forest: OrgForestNode<CompanyAgentOrgNode>[], depth: number): JSX.Element {
    return (
      <For each={forest}>
        {(wrapped) => {
          const node = wrapped.node;
          const collapsed = () => chartCollapsed().has(`agents:${node.agentId}`);
          return (
            <>
              <div class="server-settings-org-row" style={{ "padding-left": `${depth * 16 + 12}px` }}>
                <Show
                  when={wrapped.children.length > 0}
                  fallback={<span class="server-settings-org-row-toggle" aria-hidden="true" />}
                >
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    class="server-settings-org-row-toggle"
                    onClick={() => toggleChartCollapsed("agents", node.agentId)}
                  >
                    <Show when={collapsed()} fallback={<ChevronDown aria-hidden="true" />}>
                      <ChevronRight aria-hidden="true" />
                    </Show>
                  </Button>
                </Show>
                <span class="server-settings-org-dot" data-status={node.status} aria-hidden="true" />
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  class="server-settings-org-row-name"
                  onClick={() => void openAgentEdit(node)}
                >
                  <span>{node.name}</span>
                  <Show when={node.isContractedCeo && node.contractModel}>
                    {(model) => <span class="server-settings-org-row-sub">{model()}</span>}
                  </Show>
                  <span class="server-settings-org-row-sub">{agentNodeSub(node)}</span>
                </Button>
              </div>
              <Show when={!collapsed()}>{agentTreeRows(wrapped.children, depth + 1)}</Show>
            </>
          );
        }}
      </For>
    );
  }
  /** The graph view of one forest: cards and elbow edges, with pan and zoom (D22, Paperclip OrgChart.tsx). */
  function orgGraph(kind: "humans" | "agents"): JSX.Element {
    const isHumans = kind === "humans";
    const layout = () => (isHumans ? humanLayout() : agentLayout());
    const view = () => graphView[kind];
    return (
      <>
        <div class="server-settings-org-graph-toolbar">
          <Button
            type="button"
            size="sm"
            variant="ghost"
            aria-label={t("orgchart.zoomIn")}
            onClick={() => zoomGraph(kind, 1.25)}
          >
            +
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            aria-label={t("orgchart.zoomOut")}
            onClick={() => zoomGraph(kind, 0.8)}
          >
            −
          </Button>
          <Button type="button" size="sm" variant="ghost" onClick={() => fitGraph(kind)}>
            <Maximize2 aria-hidden="true" />
            {t("orgchart.zoomFit")}
          </Button>
        </div>
        <div
          ref={(element) => {
            if (isHumans) humanGraphViewport = element;
            else agentGraphViewport = element;
          }}
          class="server-settings-org-graph"
          onPointerDown={onGraphPointerDown(kind)}
          onPointerMove={onGraphPointerMove}
          onPointerUp={onGraphPointerUp}
          onPointerLeave={onGraphPointerUp}
        >
          <div
            class="server-settings-org-graph-canvas"
            style={{
              width: `${layout().width}px`,
              height: `${layout().height}px`,
              transform: `translate(${view().x}px, ${view().y}px) scale(${view().scale})`,
            }}
          >
            <svg
              class="server-settings-org-graph-edges"
              width={layout().width}
              height={layout().height}
              aria-hidden="true"
            >
              <For each={[...layout().parents.entries()]}>
                {([childId, parentId]) => {
                  const child = layout().positions.get(childId);
                  const parent = layout().positions.get(parentId);
                  return child && parent ? <path d={orgChartEdgePath(parent, child)} /> : null;
                }}
              </For>
            </svg>
            <Show when={isHumans}>
              <For each={placedHumans()}>
                {(node) => {
                  const position = layout().positions.get(node.memberId);
                  return position ? (
                    <div class="server-settings-org-node" style={{ left: `${position.x}px`, top: `${position.y}px` }}>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        class="server-settings-org-node-button"
                        onClick={() => openHumanFromChart(node)}
                      >
                        <span class="server-settings-org-node-name">{node.name}</span>
                        <Show when={humanNodeSub(node)}>
                          {(sub) => <span class="server-settings-org-node-sub">{sub()}</span>}
                        </Show>
                      </Button>
                    </div>
                  ) : null;
                }}
              </For>
            </Show>
            <Show when={!isHumans}>
              <For each={placedAgents()}>
                {(node) => {
                  const position = layout().positions.get(node.agentId);
                  return position ? (
                    <div class="server-settings-org-node" style={{ left: `${position.x}px`, top: `${position.y}px` }}>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        class="server-settings-org-node-button"
                        onClick={() => void openAgentEdit(node)}
                      >
                        <span class="server-settings-org-node-name">{node.name}</span>
                        <Show when={node.isContractedCeo && node.contractModel}>
                          {(model) => <span class="server-settings-org-node-sub">{model()}</span>}
                        </Show>
                        <span class="server-settings-org-node-sub">{agentNodeSub(node)}</span>
                      </Button>
                    </div>
                  ) : null;
                }}
              </For>
            </Show>
          </div>
        </div>
      </>
    );
  }
  /** One forest of the org chart (D22): list or graph, plus the nodes no reporting line places. */
  function orgForestSection(kind: "humans" | "agents"): JSX.Element {
    const isHumans = kind === "humans";
    const nodes = () => (isHumans ? placedHumans() : placedAgents());
    const unplaced = () => (isHumans ? unplacedHumans() : unplacedAgents());
    return (
      <div class="server-settings-org-forest">
        <div class="server-settings-org-forest-head">
          <div class="server-settings-org-forest-title">
            {t(isHumans ? "orgchart.humansTitle" : "orgchart.agentsTitle")}
          </div>
          <div class="server-settings-org-view-toggle">
            <Button
              type="button"
              size="sm"
              variant={chartView[kind] === "list" ? "default" : "ghost"}
              onClick={() =>
                setChartView((state) => {
                  state[kind] = "list";
                })
              }
            >
              {t("orgchart.listView")}
            </Button>
            <Button
              type="button"
              size="sm"
              variant={chartView[kind] === "graph" ? "default" : "ghost"}
              onClick={() =>
                setChartView((state) => {
                  state[kind] = "graph";
                })
              }
            >
              {t("orgchart.graphView")}
            </Button>
          </div>
        </div>
        <Show
          when={nodes().length > 0}
          fallback={
            <Text variant="caption" tone="muted">
              {t(isHumans ? "orgchart.emptyHumans" : "orgchart.emptyAgents")}
            </Text>
          }
        >
          <Show when={chartView[kind] === "list"} fallback={orgGraph(kind)}>
            <div class="server-settings-org-tree">
              {isHumans ? humanTreeRows(humanForest(), 0) : agentTreeRows(agentForest(), 0)}
            </div>
          </Show>
        </Show>
        <Show when={unplaced().length > 0}>
          <Alert tone="warning" role="status">
            <AlertContent>
              <AlertTitle>{t("orgchart.unplacedTitle")}</AlertTitle>
              <AlertDescription>
                {t(isHumans ? "orgchart.unplacedHumansDescription" : "orgchart.unplacedAgentsDescription")}
              </AlertDescription>
              <div class="server-settings-org-unplaced">
                <Show when={isHumans}>
                  <For each={unplacedHumans()}>
                    {(node) => (
                      <Button type="button" size="sm" variant="ghost" onClick={() => openHumanFromChart(node)}>
                        {node.name}
                      </Button>
                    )}
                  </For>
                </Show>
                <Show when={!isHumans}>
                  <For each={unplacedAgents()}>
                    {(node) => (
                      <Button type="button" size="sm" variant="ghost" onClick={() => void openAgentEdit(node)}>
                        {node.name}
                      </Button>
                    )}
                  </For>
                </Show>
              </div>
            </AlertContent>
          </Alert>
        </Show>
      </div>
    );
  }
  /**
   * The organisation structure (F4): divisions and teams with their members, and the
   * create, edit and archive actions. Create, edit and archive are Owner or admin only
   * (D18): the host enforces it, the UI only hides the buttons. Reads stay open to every
   * server member, so the lists show with or without the buttons.
   */
  function orgStructureSection() {
    return (
      <SettingsSection title={t("division.structureTitle")} description={t("division.structureDescription")}>
        <Show when={canManage()}>
          <div class="server-settings-org-perm-actions">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={!actionsAvailable() || Boolean(busy())}
              onClick={() => void openDivisionEdit()}
            >
              {t("division.create")}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={!actionsAvailable() || Boolean(busy())}
              onClick={() => void openTeamEdit()}
            >
              {t("team.create")}
            </Button>
          </div>
        </Show>
        <ItemGroup class="settings-modal-card server-settings-members-list">
          <Show
            when={sortedDivisions().length > 0}
            fallback={
              <Item class="server-settings-empty-row">
                <ItemContent>
                  <ItemDescription>{t("division.noDivisions")}</ItemDescription>
                </ItemContent>
              </Item>
            }
          >
            <For each={sortedDivisions()}>
              {(division) => (
                <Item class="server-settings-invite-row">
                  <ItemContent>
                    <ItemTitle>{division.name}</ItemTitle>
                    <Show when={division.description}>
                      <ItemDescription>{division.description}</ItemDescription>
                    </Show>
                    <ItemDescription>{divisionMeta(division)}</ItemDescription>
                  </ItemContent>
                  <Show when={canManage() && division.status === "active"}>
                    <ItemActions>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={!actionsAvailable() || Boolean(busy())}
                        onClick={() => void openDivisionEdit(division)}
                      >
                        {t("division.edit")}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="destructive-ghost"
                        disabled={!actionsAvailable() || Boolean(busy())}
                        onClick={() => setDivisionDeleteTarget({ row: division, error: null })}
                      >
                        {t("division.delete")}
                      </Button>
                    </ItemActions>
                  </Show>
                </Item>
              )}
            </For>
          </Show>
        </ItemGroup>
        <ItemGroup class="settings-modal-card server-settings-members-list">
          <Show
            when={sortedTeams().length > 0}
            fallback={
              <Item class="server-settings-empty-row">
                <ItemContent>
                  <ItemDescription>{t("team.noTeams")}</ItemDescription>
                </ItemContent>
              </Item>
            }
          >
            <For each={sortedTeams()}>
              {(team) => (
                <Item class="server-settings-invite-row">
                  <ItemContent>
                    <ItemTitle>{team.name}</ItemTitle>
                    <Show when={team.description}>
                      <ItemDescription>{team.description}</ItemDescription>
                    </Show>
                    <ItemDescription>{teamMeta(team)}</ItemDescription>
                  </ItemContent>
                  <Show when={canManage() && team.status === "active"}>
                    <ItemActions>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={!actionsAvailable() || Boolean(busy())}
                        onClick={() => void openTeamEdit(team)}
                      >
                        {t("team.edit")}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="destructive-ghost"
                        disabled={!actionsAvailable() || Boolean(busy())}
                        onClick={() => setTeamDeleteTarget({ row: team, error: null })}
                      >
                        {t("team.delete")}
                      </Button>
                    </ItemActions>
                  </Show>
                </Item>
              )}
            </For>
          </Show>
        </ItemGroup>
      </SettingsSection>
    );
  }
  /**
   * The agents of the company (B3, D8): each agent with its org role. The contracted CEO carries
   * a CEO badge and the model of its contract, read from the company row, not from the member row,
   * which has no model.
   */
  function orgAgentsSection() {
    const agents = () => org.chart?.agents ?? [];
    const agentMember = (agentId: string) =>
      org.members.find((member) => member.principalType === "agent" && member.principalId === agentId);
    return (
      <SettingsSection title={t("members.org.agentsTitle")} description={t("members.org.agentsDescription")}>
        <ItemGroup class="settings-modal-card server-settings-members-list">
          <Show
            when={agents().length > 0}
            fallback={
              <Item class="server-settings-empty-row">
                <ItemContent>
                  <ItemDescription>{t("members.org.noAgents")}</ItemDescription>
                </ItemContent>
              </Item>
            }
          >
            <For each={agents()}>
              {(agent) => (
                <Item class="server-settings-invite-row">
                  <ItemContent>
                    <ItemTitle>{agent.name}</ItemTitle>
                    <ItemDescription>
                      {orgRoleLabel(agentMember(agent.agentId)?.orgRole ?? null)}
                      <Show when={agent.isContractedCeo && agent.contractModel}>
                        {(model) => (
                          <>
                            {" · "}
                            {model()}
                          </>
                        )}
                      </Show>
                    </ItemDescription>
                  </ItemContent>
                  <Show when={agent.isContractedCeo}>
                    <ItemActions>
                      <Badge variant="primary-light">{t("members.org.ceoBadge")}</Badge>
                    </ItemActions>
                  </Show>
                </Item>
              )}
            </For>
          </Show>
        </ItemGroup>
      </SettingsSection>
    );
  }
  /** The org chart (D22): two separate forests, never one mixed chart (P8). */
  function orgChartSection() {
    return (
      <SettingsSection title={t("orgchart.title")} description={t("orgchart.description")}>
        {orgForestSection("humans")}
        {orgForestSection("agents")}
      </SettingsSection>
    );
  }
  /** Loads the grants of one member into the permissions editor. */
  async function selectPermMember(memberId: string): Promise<void> {
    const port = orgPort;
    setPerm((state) => {
      state.memberId = memberId;
      state.loading = memberId !== "";
      state.error = null;
      state.notice = null;
      state.checked = [];
      state.scopes = {};
    });
    if (!memberId || !port) return;
    try {
      const list = await port.grants({ principalType: "user", principalId: memberId });
      if (perm.memberId !== memberId) return;
      setPerm((state) => {
        state.loading = false;
        state.checked = list.grants.map((grant) => grant.permissionKey);
        state.scopes = Object.fromEntries(list.grants.map((grant) => [grant.permissionKey, grant.scope]));
      });
    } catch (error) {
      if (perm.memberId !== memberId) return;
      setPerm((state) => {
        state.loading = false;
        state.error = errorMessage(error, t("permissions.org.loadFailed"));
      });
    }
  }
  /** Saves the permissions editor: the full grant list, keeping each grant's scope (P14). */
  async function savePermGrants(): Promise<void> {
    const port = orgPort;
    if (!port || !perm.memberId) return;
    const memberId = perm.memberId;
    const grants: CompanyGrant[] = perm.checked.map((key) => ({
      permissionKey: key,
      scope: perm.scopes[key] ?? null,
    }));
    await run(`org-perm:${memberId}`, async () => {
      try {
        await port.grantSet({ principalType: "user", principalId: memberId, grants });
        setPerm((state) => {
          state.notice = t("permissions.org.saved");
          state.error = null;
        });
      } catch (error) {
        setPerm((state) => {
          state.error = errorMessage(error, t("permissions.org.saveFailed"));
        });
      }
    });
  }
  /** The granular permissions editor (D23): one member's 12 BINDER keys, from a role preset. */
  function orgPermissionsSection() {
    const isOwner = () => props.server.role === "owner";
    return (
      <SettingsSection title={t("permissions.org.title")} description={t("permissions.org.description")}>
        <div class="server-settings-org-perm-fields">
          <Field label={t("permissions.org.member")}>
            <Select<string>
              options={["", ...permMembers().map((entry) => entry.id)]}
              value={perm.memberId}
              placement="bottom-end"
              onChange={(value) => {
                if (value !== undefined) void selectPermMember(value ?? "");
              }}
              itemComponent={(item) => (
                <SelectItem item={item.item}>
                  {item.item.rawValue === ""
                    ? t("permissions.org.selectMember")
                    : (permMembers().find((entry) => entry.id === item.item.rawValue)?.name ?? "")}
                </SelectItem>
              )}
            >
              <SelectTrigger size="sm" aria-label={t("permissions.org.member")}>
                <SelectValue<string>>
                  {(state) => {
                    const selected = state.selectedOption() ?? "";
                    return selected === ""
                      ? t("permissions.org.selectMember")
                      : (permMembers().find((entry) => entry.id === selected)?.name ?? "");
                  }}
                </SelectValue>
              </SelectTrigger>
              <SelectContent mount={host.menuMount()} />
            </Select>
          </Field>
        </div>
        <Show when={perm.memberId}>
          <Show when={perm.loading}>
            <Text variant="caption" tone="muted">
              {t("common.loading")}
            </Text>
          </Show>
          <Show when={perm.error}>
            {(error) => (
              <Alert tone="danger" role="status">
                <AlertContent>
                  <AlertDescription>{error()}</AlertDescription>
                </AlertContent>
              </Alert>
            )}
          </Show>
          <Show when={!perm.loading && !perm.error}>
            <div class="server-settings-org-perm-presets">
              <Text variant="caption" tone="muted">
                {t("permissions.org.preset")}
              </Text>
              <For each={INVITE_ROLE_OPTIONS}>
                {(role) => (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    disabled={!isOwner() || Boolean(busy())}
                    onClick={() =>
                      setPerm((state) => {
                        state.checked = [...PERMISSION_PRESETS[role]];
                        state.notice = null;
                      })
                    }
                  >
                    {t(HUMAN_ROLE_LABELS[role])}
                  </Button>
                )}
              </For>
            </div>
            <For each={PERMISSION_GROUPS}>
              {(group) => (
                <div class="server-settings-org-perm-group">
                  <div class="server-settings-org-perm-group-title">{t(group.label)}</div>
                  <For each={group.keys}>
                    {(key) => (
                      <label class="server-settings-org-perm-key" for={`server-settings-perm-${key}`}>
                        <Checkbox
                          id={`server-settings-perm-${key}`}
                          checked={perm.checked.includes(key)}
                          disabled={!isOwner() || Boolean(busy())}
                          onChange={(event) => {
                            const on = event.currentTarget.checked;
                            setPerm((state) => {
                              state.checked = on
                                ? [...state.checked, key]
                                : state.checked.filter((entry) => entry !== key);
                            });
                          }}
                        />
                        <span>{t(PERMISSION_KEY_LABELS[key])}</span>
                      </label>
                    )}
                  </For>
                </div>
              )}
            </For>
            <Text variant="caption" tone="muted">
              {t("permissions.org.scopeNote")}
            </Text>
            <Show when={!isOwner()}>
              <Text variant="caption" tone="muted">
                {t("permissions.org.ownerOnly")}
              </Text>
            </Show>
            <div class="server-settings-org-perm-actions">
              <Button
                type="button"
                size="sm"
                variant="default"
                loading={busy() === `org-perm:${perm.memberId}`}
                disabled={!isOwner() || !actionsAvailable() || Boolean(busy())}
                onClick={() => void savePermGrants()}
              >
                {t("permissions.org.save")}
              </Button>
              <Show when={perm.notice}>
                {(notice) => (
                  <Text variant="caption" tone="muted">
                    {notice()}
                  </Text>
                )}
              </Show>
            </div>
          </Show>
        </Show>
        <Show when={!perm.memberId}>
          <Text variant="caption" tone="muted">
            {t("permissions.org.noMember")}
          </Text>
        </Show>
      </SettingsSection>
    );
  }

  /** The join request queue (D21): a read-only view of `company_join_request`, with Approve and Reject. */
  function orgJoinQueueSection() {
    return (
      <SettingsSection title={t("invites.queue.title")} description={t("invites.queue.description")}>
        <div class="server-settings-org-queue-filters">
          <Field label={t("invites.queue.filterStatus")}>
            <Select<string>
              options={["pending_approval", "approved", "rejected", "all"]}
              value={queueFilters.status}
              placement="bottom-end"
              onChange={(value) => {
                if (value === undefined) return;
                if (value !== "pending_approval" && value !== "approved" && value !== "rejected" && value !== "all")
                  return;
                setQueueFilters((state) => {
                  state.status = value;
                });
                setQueueNotice(null);
              }}
              itemComponent={(item) => (
                <SelectItem item={item.item}>
                  {t(
                    item.item.rawValue === "pending_approval"
                      ? "invites.queue.pending"
                      : item.item.rawValue === "approved"
                        ? "invites.queue.approved"
                        : item.item.rawValue === "rejected"
                          ? "invites.queue.rejected"
                          : "invites.queue.all",
                  )}
                </SelectItem>
              )}
            >
              <SelectTrigger size="sm" aria-label={t("invites.queue.filterStatus")}>
                <SelectValue<string>>
                  {(state) =>
                    t(
                      state.selectedOption() === "pending_approval"
                        ? "invites.queue.pending"
                        : state.selectedOption() === "approved"
                          ? "invites.queue.approved"
                          : state.selectedOption() === "rejected"
                            ? "invites.queue.rejected"
                            : "invites.queue.all",
                    )
                  }
                </SelectValue>
              </SelectTrigger>
              <SelectContent mount={host.menuMount()} />
            </Select>
          </Field>
          <Field label={t("invites.queue.filterType")}>
            <Select<string>
              options={["all", "human", "agent"]}
              value={queueFilters.type}
              placement="bottom-end"
              onChange={(value) => {
                if (value === undefined) return;
                if (value !== "human" && value !== "agent" && value !== "all") return;
                setQueueFilters((state) => {
                  state.type = value;
                });
                setQueueNotice(null);
              }}
              itemComponent={(item) => (
                <SelectItem item={item.item}>
                  {t(
                    item.item.rawValue === "human"
                      ? "invites.queue.human"
                      : item.item.rawValue === "agent"
                        ? "invites.queue.agent"
                        : "invites.queue.all",
                  )}
                </SelectItem>
              )}
            >
              <SelectTrigger size="sm" aria-label={t("invites.queue.filterType")}>
                <SelectValue<string>>
                  {(state) =>
                    t(
                      state.selectedOption() === "human"
                        ? "invites.queue.human"
                        : state.selectedOption() === "agent"
                          ? "invites.queue.agent"
                          : "invites.queue.all",
                    )
                  }
                </SelectValue>
              </SelectTrigger>
              <SelectContent mount={host.menuMount()} />
            </Select>
          </Field>
        </div>
        <Show when={queueNotice()}>
          {(notice) => (
            <Alert tone="success" role="status">
              <AlertContent>
                <AlertDescription>{notice()}</AlertDescription>
              </AlertContent>
            </Alert>
          )}
        </Show>
        <Show when={queueError()}>
          {(error) => (
            <Alert tone="danger" role="status">
              <AlertContent>
                <AlertDescription>{error()}</AlertDescription>
              </AlertContent>
            </Alert>
          )}
        </Show>
        <ItemGroup class="settings-modal-card server-settings-invites-list">
          <Show
            when={filteredRequests().length > 0}
            fallback={
              <Item class="server-settings-empty-row">
                <ItemContent>
                  <ItemDescription>{t("invites.queue.empty")}</ItemDescription>
                </ItemContent>
              </Item>
            }
          >
            <For each={filteredRequests()}>
              {(request) => {
                const invite = org.invites.find((entry) => entry.id === request.inviteId);
                return (
                  <Item class="server-settings-invite-row">
                    <ItemContent>
                      <ItemTitle>{request.agentName ?? request.requestEmail ?? t("invites.queue.unknown")}</ItemTitle>
                      <ItemDescription>
                        {t(request.requestType === "agent" ? "invites.queue.agent" : "invites.queue.human")}
                        {invite?.humanRole ? ` · ${t(HUMAN_ROLE_LABELS[invite.humanRole])}` : ""} ·{" "}
                        {t("invites.queue.requested", {
                          date: format.date(new Date(request.createdAt), {
                            month: "short",
                            day: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          }),
                        })}
                      </ItemDescription>
                    </ItemContent>
                    <ItemActions>
                      <Badge
                        variant={
                          request.status === "pending_approval"
                            ? "warning-light"
                            : request.status === "approved"
                              ? "primary-light"
                              : "secondary"
                        }
                      >
                        {t(
                          request.status === "pending_approval"
                            ? "invites.queue.pending"
                            : request.status === "approved"
                              ? "invites.queue.approved"
                              : "invites.queue.rejected",
                        )}
                      </Badge>
                      <Show when={canManage() && request.status === "pending_approval"}>
                        <Button
                          type="button"
                          size="sm"
                          variant="default"
                          disabled={!actionsAvailable() || Boolean(busy())}
                          onClick={() => void approveRequest(request)}
                        >
                          {t("invites.queue.approve")}
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="destructive-ghost"
                          disabled={!actionsAvailable() || Boolean(busy())}
                          onClick={() => setRejectRequest(request)}
                        >
                          {t("invites.queue.reject")}
                        </Button>
                      </Show>
                    </ItemActions>
                  </Item>
                );
              }}
            </For>
          </Show>
        </ItemGroup>
      </SettingsSection>
    );
  }

  function ConfirmDialogs() {
    return (
      <>
        <RemoveDialog />
        <RoleDialog />
        <RevokeInviteDialog />
        <LicenseUserDialog />
        <OrgEditDialog />
        <AgentOrgEditDialog />
        <OrgArchiveDialog />
        <OrgRevokeInviteDialog />
        <OrgRejectDialog />
        <DivisionEditDialog />
        <TeamEditDialog />
        <DivisionDeleteDialog />
        <TeamDeleteDialog />
      </>
    );
  }

  /** The organisation edit dialog (D19): org role, division, team, job title and level, Company role, status. */
  function OrgEditDialog() {
    return (
      <Show when={orgEdit()}>
        {(draft) => {
          const teams = () => teamsOfDivision(draft().divisionId ?? "");
          // D29 (§42): the contracted CEO leads the company, never a division of it,
          // so the division picker stays disabled for the CEO, with the reason shown.
          const contractedCeo =
            org.company?.ceoAgentId !== null &&
            org.company?.ceoAgentId !== undefined &&
            org.company.ceoAgentId === draft().memberId;
          return (
            <ConfirmDialog
              open
              tone="default"
              initialFocus="field"
              title={t("members.org.editTitle", { name: memberNameById(draft().memberId) })}
              confirmLabel={t("common.save")}
              error={draft().error ?? undefined}
              onCancel={() => setOrgEdit(null)}
              onConfirm={async () => {
                await saveOrgEdit();
              }}
            >
              <div class="server-settings-org-edit-fields">
                <Field label={t("members.org.orgRole")}>
                  <Select<CompanyOrgRole | "">
                    options={[...ORG_ROLE_OPTIONS]}
                    value={draft().orgRole ?? ""}
                    placement="bottom-end"
                    onChange={(value) => {
                      if (value === undefined) return;
                      const next = value === "" ? null : value;
                      if (next === draft().orgRole) return;
                      setOrgEdit({ ...draft(), orgRole: next });
                    }}
                    itemComponent={(item) => (
                      <SelectItem item={item.item}>{orgRoleLabel(item.item.rawValue)}</SelectItem>
                    )}
                  >
                    <SelectTrigger size="sm" aria-label={t("members.org.orgRole")}>
                      <SelectValue<CompanyOrgRole | "">>{(state) => orgRoleLabel(state.selectedOption())}</SelectValue>
                    </SelectTrigger>
                    <SelectContent class="ui-select-content--in-dialog" />
                  </Select>
                </Field>
                <Field label={t("members.org.humanRole")}>
                  <Select<CompanyHumanRole | "">
                    options={[...HUMAN_ROLE_OPTIONS]}
                    value={draft().humanRole ?? ""}
                    placement="bottom-end"
                    onChange={(value) => {
                      if (value === undefined) return;
                      const next = value === "" ? null : value;
                      if (next === draft().humanRole) return;
                      setOrgEdit({ ...draft(), humanRole: next });
                    }}
                    itemComponent={(item) => (
                      <SelectItem item={item.item}>{humanRoleLabel(item.item.rawValue)}</SelectItem>
                    )}
                  >
                    <SelectTrigger size="sm" aria-label={t("members.org.humanRole")}>
                      <SelectValue<CompanyHumanRole | "">>
                        {(state) => humanRoleLabel(state.selectedOption())}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent class="ui-select-content--in-dialog" />
                  </Select>
                </Field>
                <Field label={t("members.org.division")}>
                  <Select<string>
                    options={[
                      "",
                      ...org.divisions.filter((entry) => entry.status === "active").map((entry) => entry.id),
                    ]}
                    value={draft().divisionId ?? ""}
                    placement="bottom-end"
                    disabled={contractedCeo}
                    onChange={(value) => {
                      if (value === undefined) return;
                      const next = { ...draft(), divisionId: value === "" ? null : value };
                      if (next.divisionId && next.teamId) {
                        const team = org.teams.find((entry) => entry.id === next.teamId);
                        if (team && team.divisionId !== next.divisionId) next.teamId = null;
                      }
                      if (next.divisionId === draft().divisionId && next.teamId === draft().teamId) return;
                      setOrgEdit(next);
                    }}
                    itemComponent={(item) => (
                      <SelectItem item={item.item}>{divisionName(item.item.rawValue)}</SelectItem>
                    )}
                  >
                    <SelectTrigger size="sm" aria-label={t("members.org.division")}>
                      <SelectValue<string>>{(state) => divisionName(state.selectedOption())}</SelectValue>
                    </SelectTrigger>
                    <SelectContent class="ui-select-content--in-dialog" />
                  </Select>
                  <Show when={contractedCeo}>
                    <Text variant="caption" tone="muted">
                      {t("members.org.ceoNoDivision")}
                    </Text>
                  </Show>
                </Field>
                <Field label={t("members.org.team")}>
                  <Select<string>
                    options={[
                      "",
                      ...teams()
                        .filter((entry) => entry.status === "active")
                        .map((entry) => entry.id),
                    ]}
                    value={draft().teamId ?? ""}
                    placement="bottom-end"
                    onChange={(value) => {
                      if (value === undefined) return;
                      const next = { ...draft(), teamId: value === "" ? null : value };
                      if (next.teamId) {
                        const team = org.teams.find((entry) => entry.id === next.teamId);
                        if (team?.divisionId) next.divisionId = team.divisionId;
                      }
                      if (next.teamId === draft().teamId && next.divisionId === draft().divisionId) return;
                      setOrgEdit(next);
                    }}
                    itemComponent={(item) => <SelectItem item={item.item}>{teamName(item.item.rawValue)}</SelectItem>}
                  >
                    <SelectTrigger size="sm" aria-label={t("members.org.team")}>
                      <SelectValue<string>>{(state) => teamName(state.selectedOption())}</SelectValue>
                    </SelectTrigger>
                    <SelectContent class="ui-select-content--in-dialog" />
                  </Select>
                </Field>
                <Field label={t("members.org.reportsTo")}>
                  <Select<string>
                    options={[
                      "",
                      ...org.members
                        .filter(
                          (entry) =>
                            entry.principalType === "user" &&
                            entry.status === "active" &&
                            entry.principalId !== draft().memberId,
                        )
                        .map((entry) => entry.principalId),
                    ]}
                    value={draft().reportsToMemberId ?? ""}
                    placement="bottom-end"
                    onChange={(value) => {
                      if (value === undefined) return;
                      const next = value === "" ? null : value;
                      if (next === draft().reportsToMemberId) return;
                      setOrgEdit({ ...draft(), reportsToMemberId: next });
                    }}
                    itemComponent={(item) => (
                      <SelectItem item={item.item}>
                        {item.item.rawValue === "" ? t("members.org.noReportsTo") : memberNameById(item.item.rawValue)}
                      </SelectItem>
                    )}
                  >
                    <SelectTrigger size="sm" aria-label={t("members.org.reportsTo")}>
                      <SelectValue<string>>
                        {(state) => {
                          const selected = state.selectedOption() ?? "";
                          return selected === "" ? t("members.org.noReportsTo") : memberNameById(selected);
                        }}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent class="ui-select-content--in-dialog" />
                  </Select>
                </Field>
                <Field label={t("members.org.jobTitle")}>
                  <Input
                    size="md"
                    maxlength={100}
                    value={draft().jobTitle}
                    onValueChange={(value) => {
                      setOrgEdit({ ...draft(), jobTitle: value });
                    }}
                  />
                </Field>
                <Field label={t("members.org.jobLevel")}>
                  <Input
                    size="md"
                    maxlength={100}
                    value={draft().jobLevel}
                    onValueChange={(value) => {
                      setOrgEdit({ ...draft(), jobLevel: value });
                    }}
                  />
                </Field>
                <Field label={t("members.org.status")}>
                  <Select<(typeof MEMBER_STATUS_OPTIONS)[number]>
                    options={[...MEMBER_STATUS_OPTIONS]}
                    value={draft().status}
                    placement="bottom-end"
                    onChange={(value) => {
                      if (value && value !== draft().status) setOrgEdit({ ...draft(), status: value });
                    }}
                    itemComponent={(item) => (
                      <SelectItem item={item.item}>
                        {t(item.item.rawValue === "active" ? "members.org.active" : "members.org.suspended")}
                      </SelectItem>
                    )}
                  >
                    <SelectTrigger size="sm" aria-label={t("members.org.status")}>
                      <SelectValue<(typeof MEMBER_STATUS_OPTIONS)[number]>>
                        {(state) =>
                          t(state.selectedOption() === "active" ? "members.org.active" : "members.org.suspended")
                        }
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent class="ui-select-content--in-dialog" />
                  </Select>
                </Field>
              </div>
            </ConfirmDialog>
          );
        }}
      </Show>
    );
  }

  /**
   * Marks one invite sent after its mailto link was opened (G-U2-1). `sent` means the link was
   * opened, not that the email was delivered. The mailto link still opens when the mark fails;
   * the error is shown with the invite error.
   */
  async function markInviteEmailSent(invite: CompanyInviteRow): Promise<void> {
    const port = orgPort;
    if (!port || invite.deliveryStatus === "sent" || !invite.invitedEmail) return;
    const saved = await run(`org-invite-sent:${invite.id}`, async () => {
      try {
        await port.inviteMarkSent({ inviteId: invite.id });
      } catch (error) {
        setOrgInvite((state) => {
          state.error = errorMessage(error, t("invites.org.markSentFailed"));
        });
      }
    });
    if (saved) await loadOrg();
  }

  /**
   * The agent placement dialog (D22): manager, division, and team. No agent edit surface existed
   * before this (step 1c), so the chart owns it. The manager picker needs a host with `company-v1`
   * (G-U2-2, R1e): only a host of this version carries the placement through the agent route.
   */
  function AgentOrgEditDialog() {
    return (
      <Show when={agentEdit()}>
        {(draft) => (
          <ConfirmDialog
            open
            tone="default"
            initialFocus="field"
            title={t("orgchart.editAgentTitle", { name: draft().name })}
            confirmLabel={t("common.save")}
            error={draft().error ?? undefined}
            onCancel={() => setAgentEdit(null)}
            onConfirm={async () => {
              await saveAgentEdit();
            }}
          >
            <div class="server-settings-org-edit-fields">
              <Field label={t("orgchart.reportsTo")}>
                <Select<string>
                  options={[
                    "",
                    ...placedAgents()
                      .filter((entry) => entry.agentId !== draft().agentId)
                      .map((entry) => entry.agentId),
                  ]}
                  value={draft().reportsToAgentId ?? ""}
                  placement="bottom-end"
                  disabled={!orgSupported()}
                  onChange={(value) => {
                    if (value === undefined) return;
                    const next = value === "" ? null : value;
                    if (next === draft().reportsToAgentId) return;
                    setAgentEdit({ ...draft(), reportsToAgentId: next });
                  }}
                  itemComponent={(item) => (
                    <SelectItem item={item.item}>
                      {item.item.rawValue === ""
                        ? t("orgchart.noManager")
                        : (placedAgents().find((entry) => entry.agentId === item.item.rawValue)?.name ?? "")}
                    </SelectItem>
                  )}
                >
                  <SelectTrigger size="sm" aria-label={t("orgchart.reportsTo")}>
                    <SelectValue<string>>
                      {(state) => {
                        const selected = state.selectedOption() ?? "";
                        return selected === ""
                          ? t("orgchart.noManager")
                          : (placedAgents().find((entry) => entry.agentId === selected)?.name ?? "");
                      }}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent class="ui-select-content--in-dialog" />
                </Select>
              </Field>
              <Field label={t("orgchart.division")}>
                <Select<string>
                  options={["", ...org.divisions.filter((entry) => entry.status === "active").map((entry) => entry.id)]}
                  value={draft().divisionId ?? ""}
                  placement="bottom-end"
                  onChange={(value) => {
                    if (value === undefined) return;
                    const next = { ...draft(), divisionId: value === "" ? null : value };
                    if (next.divisionId && next.teamId) {
                      const team = org.teams.find((entry) => entry.id === next.teamId);
                      if (team && team.divisionId !== next.divisionId) next.teamId = null;
                    }
                    if (next.divisionId === draft().divisionId && next.teamId === draft().teamId) return;
                    setAgentEdit(next);
                  }}
                  itemComponent={(item) => <SelectItem item={item.item}>{divisionName(item.item.rawValue)}</SelectItem>}
                >
                  <SelectTrigger size="sm" aria-label={t("orgchart.division")}>
                    <SelectValue<string>>{(state) => divisionName(state.selectedOption())}</SelectValue>
                  </SelectTrigger>
                  <SelectContent class="ui-select-content--in-dialog" />
                </Select>
              </Field>
              <Field label={t("orgchart.team")}>
                <Select<string>
                  options={[
                    "",
                    ...teamsOfDivision(draft().divisionId ?? "")
                      .filter((entry) => entry.status === "active")
                      .map((entry) => entry.id),
                  ]}
                  value={draft().teamId ?? ""}
                  placement="bottom-end"
                  onChange={(value) => {
                    if (value === undefined) return;
                    const next = { ...draft(), teamId: value === "" ? null : value };
                    if (next.teamId) {
                      const team = org.teams.find((entry) => entry.id === next.teamId);
                      if (team?.divisionId) next.divisionId = team.divisionId;
                    }
                    if (next.teamId === draft().teamId && next.divisionId === draft().divisionId) return;
                    setAgentEdit(next);
                  }}
                  itemComponent={(item) => <SelectItem item={item.item}>{teamName(item.item.rawValue)}</SelectItem>}
                >
                  <SelectTrigger size="sm" aria-label={t("orgchart.team")}>
                    <SelectValue<string>>{(state) => teamName(state.selectedOption())}</SelectValue>
                  </SelectTrigger>
                  <SelectContent class="ui-select-content--in-dialog" />
                </Select>
              </Field>
            </div>
          </ConfirmDialog>
        )}
      </Show>
    );
  }

  /** The archive dialog (D19): archive, never delete the row, with a leadership handover or none. */
  function OrgArchiveDialog() {
    return (
      <Show when={archiveTarget()}>
        {(target) => (
          <ConfirmDialog
            open
            initialFocus="cancel"
            pending={busy() === `org-archive:${target().member.id}`}
            title={t("members.org.archiveTitle", { name: teamMemberName(target().member) })}
            description={t("members.org.archiveDescription")}
            confirmLabel={t("members.org.archive")}
            pendingLabel={t("common.removing")}
            error={target().error ?? undefined}
            onCancel={() => setArchiveTarget(null)}
            onConfirm={async () => {
              await confirmArchive();
            }}
          >
            <Show when={target().row.orgRole !== null && target().row.orgRole !== "member"}>
              <Field label={t("members.org.transfer")}>
                <Select<string>
                  options={["", ...archiveCandidates().map((entry) => entry.principalId)]}
                  value={target().transferId}
                  placement="bottom-end"
                  onChange={(value) => {
                    if (value === undefined) return;
                    const next = value ?? "";
                    if (next === target().transferId) return;
                    setArchiveTarget({ ...target(), transferId: next });
                  }}
                  itemComponent={(item) => (
                    <SelectItem item={item.item}>
                      {item.item.rawValue === "" ? t("members.org.transferNone") : memberNameById(item.item.rawValue)}
                    </SelectItem>
                  )}
                >
                  <SelectTrigger size="sm" aria-label={t("members.org.transfer")}>
                    <SelectValue<string>>
                      {(state) => {
                        const selected = state.selectedOption() ?? "";
                        return selected === "" ? t("members.org.transferNone") : memberNameById(selected);
                      }}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent class="ui-select-content--in-dialog" />
                </Select>
              </Field>
            </Show>
          </ConfirmDialog>
        )}
      </Show>
    );
  }

  function OrgRevokeInviteDialog() {
    return (
      <Show when={revokeOrgInvite()}>
        {(invite) => (
          <ConfirmDialog
            open
            initialFocus="cancel"
            pending={busy() === `org-invite:${invite().id}`}
            title={t("invites.org.revokeTitle")}
            description={t("invites.org.revokeDescription")}
            confirmLabel={t("invites.org.revoke")}
            onCancel={() => setRevokeOrgInviteId(null)}
            onConfirm={async () => {
              await confirmRevokeOrgInvite();
            }}
          />
        )}
      </Show>
    );
  }

  /** Reject is one-way (D21): the requester needs a new invite to try again. */
  function OrgRejectDialog() {
    return (
      <Show when={rejectRequest()}>
        {(request) => (
          <ConfirmDialog
            open
            initialFocus="cancel"
            pending={busy() === `org-reject:${request().id}`}
            title={t("invites.queue.rejectTitle")}
            description={t("invites.queue.rejectDescription")}
            confirmLabel={t("invites.queue.reject")}
            onCancel={() => setRejectRequest(null)}
            onConfirm={async () => {
              await confirmRejectRequest();
            }}
          />
        )}
      </Show>
    );
  }

  /** The division create and edit dialog (F4): name and description, on the OrgEditDialog pattern. */
  function DivisionEditDialog() {
    return (
      <Show when={divisionEdit()}>
        {(draft) => (
          <ConfirmDialog
            open
            tone="default"
            initialFocus="field"
            title={t(draft().divisionId ? "division.editTitle" : "division.createTitle")}
            confirmLabel={t("common.save")}
            error={draft().error ?? undefined}
            onCancel={() => setDivisionEdit(null)}
            onConfirm={async () => {
              await saveDivisionEdit();
            }}
          >
            <div class="server-settings-org-edit-fields">
              <Field label={t("division.fieldName")}>
                <Input
                  size="md"
                  maxlength={100}
                  value={draft().name}
                  onValueChange={(value) => {
                    setDivisionEdit({ ...draft(), name: value });
                  }}
                />
              </Field>
              <Field label={t("division.fieldDescription")}>
                <Input
                  size="md"
                  maxlength={2000}
                  value={draft().description}
                  onValueChange={(value) => {
                    setDivisionEdit({ ...draft(), description: value });
                  }}
                />
              </Field>
              <Field label={t("division.fieldModel")}>
                <Select<string | "">
                  options={["", ...divisionModelChoices().map((choice) => choice.key)]}
                  value={draft().modelKey ?? ""}
                  placement="bottom-end"
                  onChange={(value) => {
                    if (value === undefined) return;
                    setDivisionEdit({ ...draft(), modelKey: value === "" ? null : value });
                  }}
                  itemComponent={(item) => {
                    const choice = divisionModelChoices().find((entry) => entry.key === item.item.rawValue);
                    return <SelectItem item={item.item}>{choice ? choice.label : t("division.noModel")}</SelectItem>;
                  }}
                >
                  <SelectTrigger size="sm" aria-label={t("division.fieldModel")}>
                    <SelectValue<string | "">>
                      {(state) => {
                        const selected = divisionModelChoices().find((entry) => entry.key === state.selectedOption());
                        return selected ? selected.label : t("division.noModel");
                      }}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent class="ui-select-content--in-dialog" />
                </Select>
              </Field>
              <Field
                label={t("division.headLabel")}
                description={
                  headCandidates().length === 0
                    ? t("division.headCreateAgentFirst")
                    : headCandidates().every((candidate) => candidate.usedByCeo)
                      ? t("division.headNeedAnotherModel")
                      : undefined
                }
              >
                <Select<string | "">
                  options={["", ...headCandidates().map((candidate) => candidate.id)]}
                  value={draft().headAgentId ?? ""}
                  placement="bottom-end"
                  optionDisabled={(option) => headCandidates().find((entry) => entry.id === option)?.usedByCeo ?? false}
                  onChange={(value) => {
                    if (value === undefined) return;
                    setDivisionEdit({ ...draft(), headAgentId: value === "" ? null : value });
                  }}
                  itemComponent={(item) => {
                    const candidate = headCandidates().find((entry) => entry.id === item.item.rawValue);
                    return (
                      <SelectItem item={item.item}>
                        {candidate ? headCandidateLabel(candidate) : t("division.headNone")}
                      </SelectItem>
                    );
                  }}
                >
                  <SelectTrigger size="sm" aria-label={t("division.headLabel")}>
                    <SelectValue<string | "">>
                      {(state) => {
                        const selected = headCandidates().find((entry) => entry.id === state.selectedOption());
                        return selected ? headCandidateLabel(selected) : t("division.headNone");
                      }}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent class="ui-select-content--in-dialog" />
                </Select>
              </Field>
            </div>
          </ConfirmDialog>
        )}
      </Show>
    );
  }

  /** The team create and edit dialog (F4): name, description, and parent division, which may move. */
  function TeamEditDialog() {
    return (
      <Show when={teamEdit()}>
        {(draft) => (
          <ConfirmDialog
            open
            tone="default"
            initialFocus="field"
            title={t(draft().teamId ? "team.editTitle" : "team.createTitle")}
            confirmLabel={t("common.save")}
            error={draft().error ?? undefined}
            onCancel={() => setTeamEdit(null)}
            onConfirm={async () => {
              await saveTeamEdit();
            }}
          >
            <div class="server-settings-org-edit-fields">
              <Field label={t("team.fieldName")}>
                <Input
                  size="md"
                  maxlength={100}
                  value={draft().name}
                  onValueChange={(value) => {
                    setTeamEdit({ ...draft(), name: value });
                  }}
                />
              </Field>
              <Field label={t("team.fieldDescription")}>
                <Input
                  size="md"
                  maxlength={2000}
                  value={draft().description}
                  onValueChange={(value) => {
                    setTeamEdit({ ...draft(), description: value });
                  }}
                />
              </Field>
              <Field label={t("team.fieldDivision")}>
                <Select<string>
                  options={[
                    "",
                    ...org.divisions
                      .filter((entry) => entry.status === "active" || entry.id === draft().divisionId)
                      .map((entry) => entry.id),
                  ]}
                  value={draft().divisionId ?? ""}
                  placement="bottom-end"
                  onChange={(value) => {
                    if (value === undefined) return;
                    const next = value === "" ? null : value;
                    if (next === draft().divisionId) return;
                    setTeamEdit({ ...draft(), divisionId: next });
                  }}
                  itemComponent={(item) => (
                    <SelectItem item={item.item}>{teamDivisionLabel(item.item.rawValue)}</SelectItem>
                  )}
                >
                  <SelectTrigger size="sm" aria-label={t("team.fieldDivision")}>
                    <SelectValue<string>>{(state) => teamDivisionLabel(state.selectedOption())}</SelectValue>
                  </SelectTrigger>
                  <SelectContent class="ui-select-content--in-dialog" />
                </Select>
              </Field>
            </div>
          </ConfirmDialog>
        )}
      </Show>
    );
  }

  /** The division delete dialog (F4): archive, never delete the row (D13). */
  function DivisionDeleteDialog() {
    return (
      <Show when={divisionDeleteTarget()}>
        {(target) => (
          <ConfirmDialog
            open
            initialFocus="cancel"
            pending={busy() === `org-division-delete:${target().row.id}`}
            title={t("division.deleteTitle")}
            description={t("division.deleteConfirm", { name: target().row.name })}
            confirmLabel={t("division.delete")}
            error={target().error ?? undefined}
            onCancel={() => setDivisionDeleteTarget(null)}
            onConfirm={async () => {
              await confirmDivisionDelete();
            }}
          />
        )}
      </Show>
    );
  }

  /** The team delete dialog (F4): archive, never delete the row (D13). */
  function TeamDeleteDialog() {
    return (
      <Show when={teamDeleteTarget()}>
        {(target) => (
          <ConfirmDialog
            open
            initialFocus="cancel"
            pending={busy() === `org-team-delete:${target().row.id}`}
            title={t("team.deleteTitle")}
            description={t("team.deleteConfirm", { name: target().row.name })}
            confirmLabel={t("team.delete")}
            error={target().error ?? undefined}
            onCancel={() => setTeamDeleteTarget(null)}
            onConfirm={async () => {
              await confirmTeamDelete();
            }}
          />
        )}
      </Show>
    );
  }

  function RoleDialog() {
    return (
      <Show when={roleChange()}>
        {(change) => (
          <ConfirmDialog
            open
            tone="default"
            initialFocus="cancel"
            pending={busy() === `member:${change().member.id}`}
            title={t(change().role === "admin" ? "server.members.makeAdminTitle" : "server.members.makeMemberTitle", {
              name: teamMemberName(change().member),
            })}
            description={t("server.members.roleChangeDescription", { name: teamMemberName(change().member) })}
            confirmLabel={t(change().role === "admin" ? "server.members.makeAdmin" : "server.members.makeMember")}
            onCancel={() =>
              setPanels((state) => {
                state.members.roleChange = null;
              })
            }
            onConfirm={async () => {
              const { member, role } = change();
              await run(`member:${member.id}`, async () => {
                await props.onUpdateMember({ memberId: member.id, role });
                setPanels((state) => {
                  state.members.roleChange = null;
                });
              });
            }}
          />
        )}
      </Show>
    );
  }

  function RevokeInviteDialog() {
    return (
      <Show when={revokeInvite()}>
        {(invite) => (
          <ConfirmDialog
            open
            initialFocus="cancel"
            pending={busy() === `invite:${invite().id}`}
            title={t("server.invite.revokeTitle")}
            description={t("server.invite.revokeDescription")}
            confirmLabel={t("server.invite.revoke")}
            onCancel={() =>
              setPanels((state) => {
                state.members.revokeInviteId = null;
              })
            }
            onConfirm={async () => {
              const id = invite().id;
              await run(`invite:${id}`, async () => {
                await props.onRevokeInvite(id);
                setPanels((state) => {
                  state.members.revokeInviteId = null;
                });
              });
            }}
          />
        )}
      </Show>
    );
  }

  function RemoveDialog() {
    // The dialog unmounts with its target, so its title never shows an empty name while it closes.
    return (
      <Show when={removeMember()}>
        {(member) => (
          <ConfirmDialog
            open
            initialFocus="cancel"
            pending={busy() === `remove:${member().id}`}
            title={t("server.members.removeTitle", { name: teamMemberName(member()) })}
            description={t("server.members.removeDescription")}
            confirmLabel={t("server.members.remove")}
            pendingLabel={t("common.removing")}
            onCancel={() =>
              setPanels((state) => {
                state.members.removeId = null;
              })
            }
            onConfirm={async () => {
              await run(`remove:${member().id}`, async () => {
                await props.onRemoveMember(member().id);
                setPanels((state) => {
                  state.members.removeId = null;
                });
              });
            }}
          />
        )}
      </Show>
    );
  }

  /**
   * Asks the owner to add a user to the full license, then sends the invite. A Starter license is for
   * 1 user, so the dialog changes it to Team with the same billing period. A license at the maximum cannot grow, so the
   * dialog offers the contact page and sends no invite.
   */
  function LicenseUserDialog() {
    const { errorMessage } = useText();
    return (
      <Show when={licenseStep()}>
        {(step) => {
          const plan = () => licensePlanOf(step().license);
          const toTeam = () => plan().tier !== "team";
          // A license can count more people than it pays for, when they joined before a lower limit.
          const next = () => Math.max(step().license.users, step().used) + 1;
          const users = () => (toTeam() ? Math.max(LICENSE_INCLUDED_USERS, next()) : next());
          const price = () =>
            users() > LICENSE_MAX_USERS
              ? null
              : licenseMonthlyAmount(
                  toTeam() ? { ...plan(), tier: "team" } : plan(),
                  users(),
                  step().license.currency,
                ) - step().license.amount;
          return (
            <ConfirmDialog
              open
              tone="default"
              icon={<UserRound />}
              pending={busy() === "invite"}
              title={t("billing.license.invite.title")}
              description={
                <Show when={price()} fallback={t("billing.license.invite.max", { count: LICENSE_MAX_USERS })}>
                  {(amount) => {
                    const money = formatMinorMoney(format, amount(), step().license.currency);
                    return toTeam()
                      ? t("billing.license.invite.oneUser", { users: format.number(users()), price: money })
                      : t("billing.license.invite.description", { price: money });
                  }}
                </Show>
              }
              confirmLabel={
                price() === null
                  ? t("billing.license.contact.action")
                  : toTeam()
                    ? t("billing.license.invite.confirmTeam")
                    : t("billing.license.invite.confirm")
              }
              error={step().error ?? undefined}
              onCancel={() => {
                setLicenseStep(null);
                desktopAnalytics.track("limit_reached", { kind: "license_users", action: "dismissed" });
              }}
              onConfirm={async () => {
                const calls = props.license;
                if (price() === null) {
                  setLicenseStep(null);
                  desktopAnalytics.track("limit_reached", { kind: "license_users", action: "contact_clicked" });
                  desktopAnalytics.track("sales_contact_clicked", { entry_point: "members" });
                  props.onContactUs?.();
                  return;
                }
                desktopAnalytics.track("limit_reached", { kind: "license_users", action: "confirmed" });
                if (calls) {
                  const action = toTeam() ? "plan_change_requested" : "users_change_requested";
                  try {
                    if (toTeam()) await calls.changePlan({ interval: plan().interval, users: users() });
                    else await calls.setUsers({ users: users() });
                    desktopAnalytics.track("license_action", { action, result: "succeeded", direction: "up" });
                  } catch (error) {
                    desktopAnalytics.track("license_action", {
                      action,
                      result: "failed",
                      direction: "up",
                      failure_code: "update_failed",
                    });
                    setLicenseStep({ ...step(), error: errorMessage(error, t("billing.license.actionFailed")) });
                    return;
                  }
                }
                setLicenseStep(null);
                await createInvite(true);
              }}
            />
          );
        }}
      </Show>
    );
  }

  return { MembersPanel, InvitesPanel, ConfirmDialogs, resetForServer };
}

function MemberActionsMenu(props: {
  member: TeamPresenceMember;
  mount: HTMLElement | undefined;
  onRemove: (trigger: HTMLElement) => void;
  /** Opens the organisation edit dialog. Absent where the actor may not edit the organisation. */
  onEditOrg?: ((trigger: HTMLElement) => void) | undefined;
  /** Opens the archive dialog. Absent when the member has no organisation row to archive. */
  onArchive?: ((trigger: HTMLElement) => void) | undefined;
  /** Why the archive action is locked, or null when it may run. Shown as the disabled item's reason. */
  archiveReason?: string | null | undefined;
}) {
  const { t } = useText();
  const name = () => teamMemberName(props.member);
  let triggerElement: HTMLElement | undefined;
  return (
    <DropdownMenu.Root placement="bottom-end" gutter={4} modal={false}>
      <DropdownMenu.Trigger
        ref={(element) => (triggerElement = element)}
        class={`${buttonVariants({ variant: "ghost", size: "icon-sm" })} ui-icon-button server-settings-member-menu-trigger`}
        aria-label={t("server.members.actionsFor", { name: name() })}
      >
        <Ellipsis aria-hidden="true" />
      </DropdownMenu.Trigger>
      {/* A portal without a mount uses the document body. The server role is in the role menu. */}
      <DropdownMenu.Portal mount={props.mount ?? document.body}>
        <DropdownMenu.Content class="server-settings-member-menu">
          <Show when={props.onEditOrg}>
            <DropdownMenu.Item onSelect={() => triggerElement && props.onEditOrg?.(triggerElement)}>
              {t("members.org.edit")}
            </DropdownMenu.Item>
          </Show>
          <Show when={props.onArchive}>
            <DropdownMenu.Item
              class="ui-action-menu-danger"
              disabled={Boolean(props.archiveReason)}
              title={props.archiveReason ?? undefined}
              onSelect={() => triggerElement && props.onArchive?.(triggerElement)}
            >
              <Archive aria-hidden="true" />
              {t("members.org.archive")}
            </DropdownMenu.Item>
          </Show>
          <DropdownMenu.Item
            class="ui-action-menu-danger"
            onSelect={() => triggerElement && props.onRemove(triggerElement)}
          >
            <Trash2 aria-hidden="true" />
            {t("server.members.remove")}
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
