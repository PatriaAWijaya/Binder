import { providerDisplayName } from "@openbot/contracts/agent-providers";
import type {
  AgentTask,
  CompanyMemberRow,
  CompanyOrgRole,
  CompanyPermissionKey,
  CompanyRow,
  CompanyTeamRow,
  InstalledSkill,
  OrgProposalRow,
  ServerAuditEntry,
} from "@openbot/contracts/ipc";
import { COMPANY_PERMISSION_KEYS, userAssignedSkills } from "@openbot/contracts/ipc";
import type { AppTextKey } from "@openbot/i18n";
import { Button, ConfirmDialog, Crown, Tabs, X } from "@openbot/ui";
import { RadioGroup } from "@openbot/ui/complex";
import type { AgentProfile } from "@openbot/ui/data";
import { usageCost } from "@openbot/ui/features/usage/usage-format";
import { useText } from "@openbot/ui/text";
import { createEffect, createMemo, createSignal, createStore, For, Show } from "solid-js";
import { skillsPort } from "../../skills-port";
import { auditLine } from "../company/CompanyDashboard";
import { desktopCompanyOrgPort } from "../servers/company-org-port";
import { modelIdWithoutProviderPrefix, type OrgStructureNode } from "./org-structure-types";

/** The 12 permission keys of the granular editor (Fase 2), with their existing labels. */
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

const ROLE_LABELS: Record<CompanyOrgRole, AppTextKey> = {
  ceo: "orgStructure.roleCeo",
  division_head: "orgStructure.roleHead",
  team_lead: "orgStructure.roleLead",
  member: "orgStructure.roleMember",
};

/** The newest tasks the detail panel shows. */
const RECENT_TASKS_LIMIT = 5;

/** One member of a division, as the detail panel lists them. */
export interface OrgMemberDisplay {
  id: string;
  name: string;
  principalType: CompanyMemberRow["principalType"];
  orgRole: CompanyOrgRole | null;
  /** The division-head job description (D24), or null when the member has none. */
  jobdesk: string | null;
}

type DetailTab = "overview" | "agent" | "identity" | "harness" | "permissions" | "advanced" | "audit";

const DETAIL_TABS: readonly DetailTab[] = [
  "overview",
  "agent",
  "identity",
  "harness",
  "permissions",
  "advanced",
  "audit",
];

/** The detail tab a Tabs value names, or nothing when the value is not one of the seven. */
function isDetailTab(value: string): value is DetailTab {
  return DETAIL_TABS.some((tab) => tab === value);
}

export interface OrgStructureNodeDetailProps {
  serverId: string;
  company: CompanyRow;
  node: OrgStructureNode;
  /** Every node of the diagram, for reports and direct reports. */
  allNodes: readonly OrgStructureNode[];
  agents: readonly AgentProfile[];
  teams: readonly CompanyTeamRow[];
  tasksByAgent: ReadonlyMap<string, readonly AgentTask[]>;
  /** The month cost of each agent in USD, or null when its analytics read failed. */
  monthCostByAgent: ReadonlyMap<string, number | null>;
  /** The audit log of the company, or null when it could not be read. */
  audit: readonly ServerAuditEntry[] | null;
  auditUnavailable: boolean;
  /** The approved direction documents of the company, shown as cards on the CEO node. */
  documents?: readonly OrgProposalRow[];
  /** True while the agent works a turn right now. */
  isWorking: (agentId: string) => boolean;
  teamName: (teamId: string | null) => string | null;
  divisionName: (divisionId: string | null) => string | null;
  membersOfDivision: (divisionId: string) => OrgMemberDisplay[];
  onOpenChat: (agentId: string) => void;
  /** Opens an agent's chat with its settings panel (D5). */
  onOpenAgentSettings: (agentId: string) => void;
  onOpenTasks: () => void;
  onOpenMembersSettings: () => void;
  onSelectNode: (node: OrgStructureNode) => void;
  onClose: () => void;
  /** True when the user may delete agents of this company. Absent hides the delete action. */
  canDeleteAgent?: boolean;
  /** True for the company owner: the delete confirmation then also offers a deep clean. */
  canDeepCleanCompany?: boolean;
  onDeleteAgent?: (agentId: string) => Promise<void>;
  onDeepCleanCompany?: () => Promise<void>;
}

/**
 * The detail of one node (O1, §4.5): the right panel, not a new page. The header, the four
 * statistic cards, Profile, Skills and Recent tasks come from the data BINDER already has;
 * the tabs hold Identity, Harness/Runtime, the granular permissions (read here, edited in
 * Members settings), Advanced and the audit entries of the node. A division shows the same
 * shape with its head, its members and its aggregated numbers, and Skills becomes Activities.
 */
export function OrgStructureNodeDetail(props: OrgStructureNodeDetailProps) {
  const text = useText();
  const { t, format, errorMessage } = text;
  const [tab, setTab] = createTabState(props);
  const [deleteOpen, setDeleteOpen] = createSignal(false);
  const [deleteMode, setDeleteMode] = createSignal<"agent" | "deep-clean">("agent");
  const [deleteError, setDeleteError] = createSignal<string | null>(null);
  const [skills, setSkills] = createStore<{ list: InstalledSkill[]; loaded: boolean; failed: boolean }>({
    list: [],
    loaded: false,
    failed: false,
  });
  const [grants, setGrants] = createStore<{ keys: CompanyPermissionKey[]; loaded: boolean; failed: boolean }>({
    keys: [],
    loaded: false,
    failed: false,
  });

  const node = () => props.node;
  const isDivision = () => node().kind === "division";
  const agentIds = () => node().memberAgentIds;
  const agent = () => (node().agentId === null ? undefined : props.agents.find((entry) => entry.id === node().agentId));
  const tasks = createMemo(() =>
    agentIds()
      .flatMap((agentId) => props.tasksByAgent.get(agentId) ?? [])
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
  );
  const recentTasks = createMemo(() => tasks().slice(0, RECENT_TASKS_LIMIT));

  /** The tasks of the last 7 days, and whether any member works right now. */
  const activity = createMemo(() => {
    const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    let week = 0;
    for (const task of tasks()) {
      if (Date.parse(task.updatedAt) >= weekAgo) week += 1;
    }
    return { week, working: agentIds().some((agentId) => props.isWorking(agentId)) };
  });
  const failedCount = createMemo(
    () =>
      tasks().filter((task) => task.state === "closed" && (task.outcome === "failed" || task.outcome === "interrupted"))
        .length,
  );
  /** The month cost of the node: the sum of its agents, or null when none of them answered. */
  const monthCost = createMemo(() => {
    let total: number | null = null;
    for (const agentId of agentIds()) {
      const cost = props.monthCostByAgent.get(agentId);
      if (cost !== undefined && cost !== null) total = (total ?? 0) + cost;
    }
    return total;
  });
  const budgetCents = () => props.company.budgetMonthlyCents;

  const parentNode = () =>
    node().parentId === null ? null : (props.allNodes.find((entry) => entry.id === node().parentId) ?? null);
  const children = () => props.allNodes.filter((entry) => entry.parentId === node().id);
  const divisionMembers = () => (node().divisionId === null ? [] : props.membersOfDivision(node().divisionId ?? ""));
  /** The agent members of a division, the rows the Agent tab lists. */
  const divisionAgents = createMemo(() => divisionMembers().filter((member) => member.principalType === "agent"));
  /** The model line of one division agent, from its node when it has one. */
  const agentModelLine = (member: OrgMemberDisplay): string => {
    const profile = props.agents.find((entry) => entry.id === member.id);
    const memberNode = props.allNodes.find((entry) => entry.agentId === member.id);
    if (memberNode) return modelLine(memberNode, profile);
    if (!profile) return "—";
    return `${providerDisplayName(profile.provider)} · ${modelIdWithoutProviderPrefix(profile.provider, profile.model)}`;
  };
  /**
   * The short description of one division agent's task (D4): the head's jobdesk, any other
   * agent's own description, then its jobdesk, and the "No description yet" line when the
   * division has neither.
   */
  const agentDescription = (member: OrgMemberDisplay): string => {
    const profile = props.agents.find((entry) => entry.id === member.id);
    const jobdesk = member.jobdesk?.trim() ? member.jobdesk : null;
    if (member.orgRole === "division_head") return jobdesk ?? t("orgStructure.agentNoDescription");
    const description = profile?.description.trim() ? profile.description : null;
    return description ?? jobdesk ?? t("orgStructure.agentNoDescription");
  };
  const headNode = () =>
    node().headAgentId === null ? null : (props.allNodes.find((entry) => entry.agentId === node().headAgentId) ?? null);
  /**
   * A grandfathered Head (D29): its model equals the CEO model, from before the rule.
   * The Head keeps working; the detail flags it instead of blocking it.
   */
  const headSameModelAsCeo = (head: OrgStructureNode): boolean => {
    const company = props.company;
    if (!company.ceoModel) return false;
    const profile = head.agentId === null ? undefined : props.agents.find((entry) => entry.id === head.agentId);
    return profile !== undefined && profile.provider === company.ceoProvider && profile.model === company.ceoModel;
  };

  const auditOfNode = createMemo(() => {
    if (!props.audit) return [];
    const ids = new Set(agentIds());
    return props.audit.filter((entry) => auditInvolves(entry, ids));
  });

  // The skills of an agent load with the node; a division has none, its activities are its tasks.
  createEffect(
    () => node().agentId,
    (agentId) => {
      setSkills((draft) => {
        draft.list = [];
        draft.loaded = false;
        draft.failed = false;
      });
      if (agentId === null) return;
      let alive = true;
      void skillsPort()
        .agent.listInstalledSkills(agentId)
        .then((installed) => {
          if (!alive) return;
          setSkills((draft) => {
            draft.list = userAssignedSkills(installed).filter((skill) => skill.enabled !== false);
            draft.loaded = true;
          });
        })
        .catch(() => {
          if (!alive) return;
          setSkills((draft) => {
            draft.loaded = true;
            draft.failed = true;
          });
        });
      return () => {
        alive = false;
      };
    },
  );

  // The grants load when the permissions tab opens for an agent node.
  createEffect(
    () => ({ tab: tab(), agentId: node().agentId, serverId: props.serverId }),
    ({ tab: current, agentId, serverId }) => {
      if (current !== "permissions" || agentId === null) return;
      setGrants((draft) => {
        draft.keys = [];
        draft.loaded = false;
        draft.failed = false;
      });
      let alive = true;
      void desktopCompanyOrgPort(serverId)
        .grants({ principalType: "agent", principalId: agentId })
        .then((list) => {
          if (!alive) return;
          setGrants((draft) => {
            draft.keys = list.grants.map((grant) => grant.permissionKey);
            draft.loaded = true;
          });
        })
        .catch(() => {
          if (!alive) return;
          setGrants((draft) => {
            draft.loaded = true;
            draft.failed = true;
          });
        });
      return () => {
        alive = false;
      };
    },
  );

  function timeOf(at: string | null): string {
    if (at === null) return "—";
    return format.date(new Date(at), { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  }

  function taskStateLabel(task: AgentTask): string {
    if (task.state === "running") return t("orgStructure.taskRunning");
    if (task.state === "queued") return t("orgStructure.taskWaiting");
    if (task.state === "closed" && task.outcome === "completed") return t("orgStructure.taskCompleted");
    if (task.state === "closed") return t("orgStructure.taskFailed");
    return t("orgStructure.taskNone");
  }

  const tabs = (): { id: DetailTab; label: string }[] => {
    const base: { id: DetailTab; label: string }[] = [{ id: "overview", label: t("orgStructure.tabOverview") }];
    if (isDivision()) {
      base.push({ id: "agent", label: t("orgStructure.tabAgent") });
    }
    base.push({ id: "identity", label: t("orgStructure.tabIdentity") });
    if (!isDivision()) {
      base.push(
        { id: "harness", label: t("orgStructure.tabHarness") },
        { id: "permissions", label: t("orgStructure.tabPermissions") },
        { id: "advanced", label: t("orgStructure.tabAdvanced") },
      );
    }
    base.push({ id: "audit", label: t("orgStructure.tabAudit") });
    return base;
  };

  return (
    <Tabs.Root
      class="org-structure-detail"
      value={tab()}
      onChange={(value) => {
        if (value && isDetailTab(value)) setTab(value);
      }}
    >
      <header class="org-structure-detail-header">
        <span class="org-structure-avatar org-structure-avatar-large" aria-hidden="true">
          {initialOf(node().name)}
        </span>
        <div class="org-structure-detail-title">
          <h2 dir="auto">
            {node().name}
            <Show when={node().isCeo}>
              <Crown class="org-structure-crown" aria-label={t("orgStructure.ceoBadge")} />
            </Show>
          </h2>
          <p class="org-structure-detail-role">
            {isDivision() ? t("orgStructure.divisionLabel") : t(ROLE_LABELS[node().orgRole ?? "member"])}
            <Show when={node().isHead && !node().isCeo}>{` · ${t("orgStructure.headBadge")}`}</Show>
          </p>
          <p class="org-structure-detail-model">
            {isDivision()
              ? t("orgStructure.activityCount", { count: node().tasks.total })
              : `${modelLine(node(), agent())}`}
          </p>
        </div>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          aria-label={t("orgStructure.closePanel")}
          onClick={() => props.onClose()}
        >
          <X aria-hidden="true" />
        </Button>
      </header>

      <div class="org-structure-detail-actions">
        <Show when={node().agentId}>
          {(agentId) => (
            <Button type="button" size="sm" onClick={() => props.onOpenChat(agentId())}>
              {t("orgStructure.openChat")}
            </Button>
          )}
        </Show>
        <Show when={isDivision()}>
          <Button type="button" size="sm" variant="ghost" onClick={() => props.onOpenMembersSettings()}>
            {t("orgStructure.editDivision")}
          </Button>
        </Show>
        <Show when={!isDivision() && node().agentId !== null && props.canDeleteAgent && props.onDeleteAgent}>
          <Button
            type="button"
            size="sm"
            variant="destructive-ghost"
            onClick={() => {
              setDeleteMode("agent");
              setDeleteError(null);
              setDeleteOpen(true);
            }}
          >
            {node().isCeo ? t("orgStructure.deleteCeo") : t("orgStructure.deleteAgent")}
          </Button>
        </Show>
      </div>
      <Show when={deleteOpen() && node().agentId !== null}>
        <ConfirmDialog
          open
          initialFocus="cancel"
          title={t("orgStructure.deleteTitle", { name: node().name })}
          description={node().isCeo ? t("orgStructure.deleteCeoDescription") : t("orgStructure.deleteAgentDescription")}
          confirmLabel={t("orgStructure.deleteConfirm")}
          error={deleteError() ?? undefined}
          onCancel={() => setDeleteOpen(false)}
          onConfirm={async () => {
            const agentId = node().agentId;
            if (agentId === null) return;
            try {
              if (deleteMode() === "deep-clean" && props.onDeepCleanCompany) await props.onDeepCleanCompany();
              else await props.onDeleteAgent?.(agentId);
              setDeleteOpen(false);
              props.onClose();
            } catch (caught) {
              setDeleteError(errorMessage(caught, t("orgStructure.deleteFailed")));
            }
          }}
        >
          <Show when={props.canDeepCleanCompany && props.onDeepCleanCompany}>
            <RadioGroup.Root
              class="server-settings-org-roles"
              aria-label={t("orgStructure.deleteTitle", { name: node().name })}
              value={deleteMode()}
              onChange={(value) => {
                if (value === "agent" || value === "deep-clean") setDeleteMode(value);
              }}
            >
              <RadioGroup.Item class="server-settings-org-role" value="agent" onClick={() => setDeleteMode("agent")}>
                <RadioGroup.ItemInput />
                <RadioGroup.ItemControl class="server-settings-org-role-control" />
                <span class="server-settings-org-role-text">
                  <RadioGroup.ItemLabel>{t("orgStructure.deleteAgentOnly")}</RadioGroup.ItemLabel>
                  <RadioGroup.ItemDescription>
                    {t("orgStructure.deleteAgentOnlyDescription")}
                  </RadioGroup.ItemDescription>
                </span>
              </RadioGroup.Item>
              <RadioGroup.Item
                class="server-settings-org-role"
                value="deep-clean"
                onClick={() => setDeleteMode("deep-clean")}
              >
                <RadioGroup.ItemInput />
                <RadioGroup.ItemControl class="server-settings-org-role-control" />
                <span class="server-settings-org-role-text">
                  <RadioGroup.ItemLabel>{t("orgStructure.deleteDeepClean")}</RadioGroup.ItemLabel>
                  <RadioGroup.ItemDescription>
                    {t("orgStructure.deleteDeepCleanDescription")}
                  </RadioGroup.ItemDescription>
                </span>
              </RadioGroup.Item>
            </RadioGroup.Root>
          </Show>
        </ConfirmDialog>
      </Show>

      <Tabs.List class="org-structure-detail-tabs" aria-label={node().name}>
        <For each={tabs()}>
          {(entry) => (
            <Tabs.Trigger
              as={Button}
              type="button"
              size="sm"
              variant={tab() === entry.id ? "default" : "ghost"}
              value={entry.id}
            >
              {entry.label}
            </Tabs.Trigger>
          )}
        </For>
      </Tabs.List>

      <Tabs.Content value="overview">
        <div class="org-structure-stats">
          <article class="org-structure-stat">
            <h3>{t("orgStructure.activityTitle")}</h3>
            <p class="org-structure-stat-value">{format.number(activity().week)}</p>
            <p class="org-structure-stat-detail">
              {t("orgStructure.activityWeek", { count: activity().week })}
              <Show when={activity().working}>{` · ${t("orgStructure.workingNow")}`}</Show>
            </p>
          </article>
          <article class="org-structure-stat">
            <h3>{t("orgStructure.runsTitle")}</h3>
            <p class="org-structure-stat-value">{format.number(tasks().length)}</p>
            <p class="org-structure-stat-detail">
              {t("orgStructure.runsDetail", { total: tasks().length, failed: failedCount() })}
            </p>
          </article>
          <article class="org-structure-stat">
            <h3>{t("orgStructure.costsTitle")}</h3>
            <p class="org-structure-stat-value">{usageCost(monthCost(), text)}</p>
            <p class="org-structure-stat-detail">
              {monthCost() === null ? t("orgStructure.costUnavailable") : t("company.dashboard.monthSpendEstimated")}
            </p>
          </article>
          <article class="org-structure-stat">
            <h3>{t("orgStructure.budgetTitle")}</h3>
            <p class="org-structure-stat-value">
              {budgetCents() === 0 ? "—" : monthCost() === null ? usageCost(null, text) : usageCost(monthCost(), text)}
            </p>
            <p class="org-structure-stat-detail">
              {budgetCents() === 0
                ? t("orgStructure.noBudget")
                : monthCost() === null
                  ? t("orgStructure.costUnavailable")
                  : t("orgStructure.budgetDetail", {
                      cost: usageCost(monthCost(), text),
                      budget: usageCost(budgetCents() / 100, text),
                    })}
            </p>
          </article>
        </div>

        <section class="org-structure-detail-section" aria-label={t("orgStructure.profileTitle")}>
          <h3 class="org-structure-detail-section-title">{t("orgStructure.profileTitle")}</h3>
          <dl class="org-structure-detail-list">
            <Show
              when={isDivision()}
              fallback={
                <>
                  <div>
                    <dt>{t("orgchart.reportsTo")}</dt>
                    <dd>
                      <Show when={parentNode()} fallback={node().isCeo ? t("orgchart.noManager") : "—"}>
                        {(parent) => (
                          <Button type="button" size="sm" variant="ghost" onClick={() => props.onSelectNode(parent())}>
                            {parent().name}
                          </Button>
                        )}
                      </Show>
                    </dd>
                  </div>
                  <div>
                    <dt>{t("orgStructure.directReports")}</dt>
                    <dd>
                      <Show when={children().length > 0} fallback="—">
                        <ul class="org-structure-detail-links">
                          <For each={children()}>
                            {(child) => (
                              <li>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => props.onSelectNode(child)}
                                >
                                  {child.name}
                                </Button>
                              </li>
                            )}
                          </For>
                        </ul>
                      </Show>
                    </dd>
                  </div>
                  <Show when={node().divisionId !== null}>
                    <div>
                      <dt>{t("orgStructure.divisionLabel")}</dt>
                      <dd>{props.divisionName(node().divisionId)}</dd>
                    </div>
                  </Show>
                  <Show when={node().teamId !== null}>
                    <div>
                      <dt>{t("orgStructure.teamLabel")}</dt>
                      <dd>{props.teamName(node().teamId)}</dd>
                    </div>
                  </Show>
                  <Show when={node().createdAt !== null}>
                    <div>
                      <dt>{t("orgStructure.createdTitle")}</dt>
                      <dd>{timeOf(node().createdAt)}</dd>
                    </div>
                  </Show>
                </>
              }
            >
              <div>
                <dt>{t("orgStructure.headLabel")}</dt>
                <dd>
                  <Show when={headNode()} fallback={<span>{t("orgStructure.divisionHeadMissing")}</span>}>
                    {(head) => (
                      <>
                        <Button type="button" size="sm" variant="ghost" onClick={() => props.onSelectNode(head())}>
                          {head().name}
                        </Button>
                        <Show when={headSameModelAsCeo(head())}>
                          <span>{t("orgStructure.headModelSameAsCeo")}</span>
                        </Show>
                      </>
                    )}
                  </Show>
                </dd>
              </div>
              <div>
                <dt>{t("orgchart.reportsTo")}</dt>
                <dd>
                  <Show when={parentNode()} fallback={t("orgchart.noManager")}>
                    {(parent) => (
                      <Button type="button" size="sm" variant="ghost" onClick={() => props.onSelectNode(parent())}>
                        {parent().name}
                      </Button>
                    )}
                  </Show>
                </dd>
              </div>
              <div>
                <dt>{t("orgStructure.membersTitle")}</dt>
                <dd>
                  <Show when={divisionMembers().length > 0} fallback={<span>{t("orgStructure.noMembers")}</span>}>
                    <ul class="org-structure-detail-links">
                      <For each={divisionMembers()}>
                        {(member) => (
                          <li>
                            <Show
                              when={
                                member.principalType === "agent" &&
                                props.allNodes.some((entry) => entry.agentId === member.id)
                              }
                              fallback={<span dir="auto">{member.name}</span>}
                            >
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                onClick={() => {
                                  const found = props.allNodes.find((entry) => entry.agentId === member.id);
                                  if (found) props.onSelectNode(found);
                                }}
                              >
                                {member.name}
                              </Button>
                            </Show>
                          </li>
                        )}
                      </For>
                    </ul>
                  </Show>
                </dd>
              </div>
              <Show when={node().createdAt !== null}>
                <div>
                  <dt>{t("orgStructure.createdTitle")}</dt>
                  <dd>{timeOf(node().createdAt)}</dd>
                </div>
              </Show>
            </Show>
          </dl>
        </section>

        <section
          class="org-structure-detail-section"
          aria-label={isDivision() ? t("orgStructure.activitiesTitle") : t("orgStructure.skillsTitle")}
        >
          <h3 class="org-structure-detail-section-title">
            {isDivision() ? t("orgStructure.activitiesTitle") : t("orgStructure.skillsTitle")}
          </h3>
          <Show
            when={isDivision()}
            fallback={
              <Show when={skills.loaded} fallback={<p class="org-structure-empty">{t("common.loading")}</p>}>
                <Show
                  when={!skills.failed && skills.list.length > 0}
                  fallback={<p class="org-structure-empty">{t("orgStructure.noSkills")}</p>}
                >
                  <ul class="org-structure-chips">
                    <For each={skills.list}>{(skill) => <li dir="auto">{skill.name}</li>}</For>
                  </ul>
                </Show>
              </Show>
            }
          >
            <Show
              when={recentTasks().length > 0}
              fallback={<p class="org-structure-empty">{t("orgStructure.noActivities")}</p>}
            >
              <ul class="org-structure-task-list">
                <For each={recentTasks()}>
                  {(task) => (
                    <li>
                      <p dir="auto">{task.title}</p>
                      <p class="org-structure-task-meta">
                        {taskStateLabel(task)}
                        {" · "}
                        {timeOf(task.updatedAt)}
                      </p>
                    </li>
                  )}
                </For>
              </ul>
            </Show>
          </Show>
        </section>

        <section class="org-structure-detail-section" aria-label={t("orgStructure.recentTasks")}>
          <h3 class="org-structure-detail-section-title">{t("orgStructure.recentTasks")}</h3>
          <Show
            when={recentTasks().length > 0}
            fallback={<p class="org-structure-empty">{t("orgStructure.noTasks")}</p>}
          >
            <ul class="org-structure-task-list">
              <For each={recentTasks()}>
                {(task) => (
                  <li>
                    <p dir="auto">{task.title}</p>
                    <p class="org-structure-task-meta">
                      {agentNameOf(task.agentId, props)}
                      {" · "}
                      {taskStateLabel(task)}
                      {" · "}
                      {timeOf(task.updatedAt)}
                    </p>
                  </li>
                )}
              </For>
            </ul>
            <Button type="button" size="sm" variant="ghost" onClick={() => props.onOpenTasks()}>
              {t("orgStructure.seeAllTasks")}
            </Button>
          </Show>
        </section>

        <Show when={node().isCeo && (props.documents?.length ?? 0) > 0}>
          <section class="org-structure-detail-section" aria-label={t("orgStructure.documentsTitle")}>
            <h3 class="org-structure-detail-section-title">{t("orgStructure.documentsTitle")}</h3>
            <ul class="org-structure-documents">
              <For each={props.documents ?? []}>
                {(document) => (
                  <li>
                    <h4 dir="auto">{document.title}</h4>
                    <p dir="auto">{document.body}</p>
                  </li>
                )}
              </For>
            </ul>
          </section>
        </Show>
      </Tabs.Content>

      <Tabs.Content value="agent">
        <section class="org-structure-detail-section" aria-label={t("orgStructure.tabAgent")}>
          <h3 class="org-structure-detail-section-title">{t("orgStructure.tabAgent")}</h3>
          <Show
            when={divisionAgents().length > 0}
            fallback={<p class="org-structure-empty">{t("orgStructure.noMembers")}</p>}
          >
            <ul class="org-structure-task-list">
              <For each={divisionAgents()}>
                {(member) => (
                  <li>
                    <p dir="auto">
                      <Show
                        when={props.allNodes.find((entry) => entry.agentId === member.id)}
                        fallback={<span dir="auto">{member.name}</span>}
                      >
                        {(memberNode) => (
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => props.onSelectNode(memberNode())}
                          >
                            {member.name}
                          </Button>
                        )}
                      </Show>
                    </p>
                    <p class="org-structure-agent-description" dir="auto">
                      {agentDescription(member)}
                    </p>
                    <p class="org-structure-task-meta">
                      {t(ROLE_LABELS[member.orgRole ?? "member"])}
                      {" · "}
                      {agentModelLine(member)}
                    </p>
                    <Button type="button" size="sm" variant="ghost" onClick={() => props.onOpenChat(member.id)}>
                      {t("orgStructure.openChat")}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => props.onOpenAgentSettings(member.id)}
                    >
                      {t("orgStructure.agentDetail")}
                    </Button>
                  </li>
                )}
              </For>
            </ul>
          </Show>
        </section>
      </Tabs.Content>

      <Tabs.Content value="identity">
        <Show when={!isDivision()}>
          <section class="org-structure-detail-section" aria-label={t("orgStructure.tabIdentity")}>
            <h3 class="org-structure-detail-section-title">{t("orgStructure.tabIdentity")}</h3>
            <dl class="org-structure-detail-list">
              <div>
                <dt>{t("orgStructure.modelTitle")}</dt>
                <dd>{agent()?.model ?? "—"}</dd>
              </div>
              <div>
                <dt>{t("orgStructure.providerTitle")}</dt>
                <dd>{providerNameOf(agent())}</dd>
              </div>
              <Show when={agent()?.description}>
                <div>
                  <dt>{t("orgStructure.descriptionTitle")}</dt>
                  <dd dir="auto">{agent()?.description}</dd>
                </div>
              </Show>
              <Show when={agent()?.title}>
                <div>
                  <dt>{t("orgStructure.statusTitle")}</dt>
                  <dd dir="auto">{agent()?.title}</dd>
                </div>
              </Show>
            </dl>
          </section>
        </Show>

        <Show when={isDivision()}>
          <section class="org-structure-detail-section" aria-label={t("orgStructure.tabIdentity")}>
            <h3 class="org-structure-detail-section-title">{t("orgStructure.tabIdentity")}</h3>
            <dl class="org-structure-detail-list">
              <div>
                <dt>{t("orgStructure.descriptionTitle")}</dt>
                <dd dir="auto">{node().description ?? "—"}</dd>
              </div>
              <div>
                <dt>{t("orgStructure.statusTitle")}</dt>
                <dd>{t("orgchart.agentActive")}</dd>
              </div>
              <div>
                <dt>{t("orgStructure.membersTitle")}</dt>
                <dd>{t("orgStructure.memberCount", { count: divisionMembers().length })}</dd>
              </div>
            </dl>
          </section>
        </Show>
      </Tabs.Content>

      <Tabs.Content value="harness">
        <section class="org-structure-detail-section" aria-label={t("orgStructure.tabHarness")}>
          <h3 class="org-structure-detail-section-title">{t("orgStructure.tabHarness")}</h3>
          <dl class="org-structure-detail-list">
            <div>
              <dt>{t("orgStructure.modelTitle")}</dt>
              <dd>{agent()?.model ?? "—"}</dd>
            </div>
            <div>
              <dt>{t("orgStructure.providerTitle")}</dt>
              <dd>{providerNameOf(agent())}</dd>
            </div>
            <div>
              <dt>{t("orgStructure.tabHarness")}</dt>
              <dd>
                {agent()?.computerUse === true ? "computerUse" : "—"}
                {agent()?.fastMode === true ? " · fastMode" : ""}
                {agent()?.allowAutomation === true ? " · allowAutomation" : ""}
              </dd>
            </div>
          </dl>
        </section>
      </Tabs.Content>

      <Tabs.Content value="permissions">
        <section class="org-structure-detail-section" aria-label={t("orgStructure.tabPermissions")}>
          <h3 class="org-structure-detail-section-title">{t("orgStructure.tabPermissions")}</h3>
          <p class="org-structure-empty">{t("orgStructure.permissionsReadOnly")}</p>
          <Show when={grants.loaded} fallback={<p class="org-structure-empty">{t("common.loading")}</p>}>
            <Show when={!grants.failed} fallback={<p class="org-structure-empty">{t("permissions.org.loadFailed")}</p>}>
              <ul class="org-structure-grants">
                <For each={COMPANY_PERMISSION_KEYS}>
                  {(key) => (
                    <li>
                      <span aria-hidden="true">{grants.keys.includes(key) ? "✓" : "—"}</span>
                      <span>{t(PERMISSION_KEY_LABELS[key])}</span>
                    </li>
                  )}
                </For>
              </ul>
            </Show>
          </Show>
          <Button type="button" size="sm" variant="ghost" onClick={() => props.onOpenMembersSettings()}>
            {t("orgStructure.openMembersSettings")}
          </Button>
        </section>
      </Tabs.Content>

      <Tabs.Content value="advanced">
        <section class="org-structure-detail-section" aria-label={t("orgStructure.tabAdvanced")}>
          <h3 class="org-structure-detail-section-title">{t("orgStructure.tabAdvanced")}</h3>
          <dl class="org-structure-detail-list">
            <div>
              <dt>{t("orgStructure.statusTitle")}</dt>
              <dd dir="auto">{node().agentId ?? "—"}</dd>
            </div>
            <Show when={agent()?.taskLimit !== undefined}>
              <div>
                <dt>{t("orgStructure.advancedTaskLimit")}</dt>
                <dd>{format.number(agent()?.taskLimit ?? 0)}</dd>
              </div>
            </Show>
            <Show when={(agent()?.additionalFolders?.length ?? 0) > 0}>
              <div>
                <dt>{t("orgStructure.advancedAdditionalFolders")}</dt>
                <dd>{format.number(agent()?.additionalFolders?.length ?? 0)}</dd>
              </div>
            </Show>
            <Show when={(agent()?.backupModels?.order.length ?? 0) > 0}>
              <div>
                <dt>{t("orgStructure.advancedBackupModels")}</dt>
                <dd>{format.number(agent()?.backupModels?.order.length ?? 0)}</dd>
              </div>
            </Show>
          </dl>
        </section>
      </Tabs.Content>

      <Tabs.Content value="audit">
        <section class="org-structure-detail-section" aria-label={t("orgStructure.tabAudit")}>
          <h3 class="org-structure-detail-section-title">{t("orgStructure.tabAudit")}</h3>
          <Show
            when={!props.auditUnavailable}
            fallback={<p class="org-structure-empty">{t("company.dashboard.sectionUnavailable")}</p>}
          >
            <Show
              when={auditOfNode().length > 0}
              fallback={<p class="org-structure-empty">{t("orgStructure.auditEmpty")}</p>}
            >
              <ul class="org-structure-task-list">
                <For each={auditOfNode()}>
                  {(entry) => (
                    <li>
                      <p dir="auto">{auditLine(entry, t)}</p>
                      <p class="org-structure-task-meta">
                        {entry.actor?.name ?? t("server.audit.unknownActor")}
                        {" · "}
                        {timeOf(entry.at)}
                      </p>
                    </li>
                  )}
                </For>
              </ul>
            </Show>
          </Show>
        </section>
      </Tabs.Content>
    </Tabs.Root>
  );
}

/** The tab state of the detail panel, reset to Overview when another node is selected. */
function createTabState(props: OrgStructureNodeDetailProps): [() => DetailTab, (tab: DetailTab) => void] {
  const [tab, setTab] = createSignal<DetailTab>("overview");
  createEffect(
    () => props.node.id,
    () => {
      setTab("overview");
    },
  );
  return [tab, setTab];
}

/** The display name of an agent provider, or a dash when the agent is gone. */
function providerNameOf(agent: AgentProfile | undefined): string {
  return agent ? providerDisplayName(agent.provider) : "—";
}

/** The first letter of a name, for the round avatar. */
function initialOf(name: string): string {
  return name.trim().charAt(0).toUpperCase() || "?";
}

/** The third line of an agent card: the provider name and the model. */
function modelLine(node: OrgStructureNode, agent: AgentProfile | undefined): string {
  const model = node.model ?? agent?.model ?? "";
  if (node.provider === null) return model;
  return `${providerDisplayName(node.provider)} · ${modelIdWithoutProviderPrefix(node.provider, model)}`;
}

/** The name of the agent that ran a task, or its id when it left the roster. */
function agentNameOf(agentId: string, props: OrgStructureNodeDetailProps): string {
  return props.agents.find((agent) => agent.id === agentId)?.name ?? agentId;
}

/** Whether an audit entry involves one of the node agents, as actor or as subject. */
function auditInvolves(entry: ServerAuditEntry, agentIds: ReadonlySet<string>): boolean {
  if (entry.actor && agentIds.has(entry.actor.id)) return true;
  const change = entry.change;
  switch (change.kind) {
    case "ceo-contracted":
      return agentIds.has(change.agent.id);
    case "member-joined":
    case "member-removed":
    case "member-role":
    case "role-member":
      return agentIds.has(change.member.id);
    case "agent-level":
      return agentIds.has(change.agent.id);
    default:
      return false;
  }
}
