import type {
  ArchiveCompanyMemberInput,
  AssignDivisionMemberInput,
  AssignTeamMemberInput,
  CompanyDeleteResult,
  CompanyDivisionList,
  CompanyDivisionRow,
  CompanyGrantList,
  CompanyGrantsInput,
  CompanyInviteCreated,
  CompanyInviteList,
  CompanyInviteRow,
  CompanyJoinRequestList,
  CompanyJoinRequestRow,
  CompanyMemberList,
  CompanyMemberRow,
  CompanyOrg,
  CompanyRow,
  CompanyTeamList,
  CompanyTeamRow,
  ContractCeoInput,
  CreateCompanyDivisionInput,
  CreateCompanyInviteInput,
  CreateCompanyTeamInput,
  DecideOrgProposalInput,
  DeleteCompanyDivisionInput,
  DeleteCompanyTeamInput,
  DivisionMembersInput,
  MarkCompanyInviteSentInput,
  OrgDirectionState,
  OrgProposalRow,
  ProposeNextOrgDirectionResult,
  ReadCompanyDivisionInput,
  ReadCompanyTeamInput,
  RevokeCompanyInviteInput,
  SetCeoFirstDirectionInput,
  SetCompanyGrantsInput,
  TeamMembersInput,
  UpdateCompanyDivisionInput,
  UpdateCompanyInput,
  UpdateCompanyMemberInput,
  UpdateCompanyTeamInput,
} from "@openbot/contracts/ipc";

/**
 * The organisation of one server, as the Members section reads it. The company group is spread
 * flat into `window.openbot.agent` (its path is "agent"), so the methods are `agent.members`
 * and friends, not `agent.company.members`. Main answers a joined server through `company-v1`
 * and friends. Reads are open to every server member; the host refuses each mutation that the
 * actor may not make (D18).
 */
export interface CompanyOrgPort {
  /** The company of this server, with its status (active, paused, archived). */
  read(): Promise<CompanyRow>;
  /**
   * Renames the company (F1): the row keeps its id, prefix and status, only the name changes.
   * Owner or admin only.
   */
  update(input: UpdateCompanyInput): Promise<CompanyRow>;
  /** Archives the company (D32, mode `archive`): only the name is archived. Owner only. */
  archive(): Promise<CompanyRow>;
  /** Restores an archived company (D26). Owner only. */
  unarchive(): Promise<CompanyRow>;
  /**
   * Deletes the company (D32): `archive` archives only, `deep-clean` deletes the company and
   * the server permanently. DeepBrain memory stays intact in both choices. Owner only. A deep
   * clean of this computer's own company answers with the failure (P19): its server is not a
   * child server, so it cannot be deleted, and the company stays intact instead of a false
   * success. The caller must show that failure honestly.
   */
  delete(input: { mode: "archive" | "deep-clean" }): Promise<CompanyDeleteResult>;
  org(): Promise<CompanyOrg>;
  members(): Promise<CompanyMemberList>;
  divisions(): Promise<CompanyDivisionList>;
  teams(): Promise<CompanyTeamList>;
  invites(): Promise<CompanyInviteList>;
  joinRequests(): Promise<CompanyJoinRequestList>;
  /** The grants of one principal. Any server member may read; only an owner may set (D23). */
  grants(input: CompanyGrantsInput): Promise<CompanyGrantList>;
  /** Replaces the grants of one principal with the full list given. Owner only (D23). */
  grantSet(input: SetCompanyGrantsInput): Promise<CompanyGrantList>;
  memberUpdate(input: UpdateCompanyMemberInput): Promise<CompanyMemberRow>;
  memberArchive(input: ArchiveCompanyMemberInput): Promise<CompanyMemberRow>;
  divisionMemberAssign(input: AssignDivisionMemberInput): Promise<CompanyMemberRow>;
  /** Creates a division. Owner or admin only. */
  divisionCreate(input: CreateCompanyDivisionInput): Promise<CompanyDivisionRow>;
  /** Reads one division by id. */
  divisionRead(input: ReadCompanyDivisionInput): Promise<CompanyDivisionRow>;
  /** Updates one division: name, description or status. Owner or admin only. */
  divisionUpdate(input: UpdateCompanyDivisionInput): Promise<CompanyDivisionRow>;
  /** Deletes a division (archives it). Owner or admin only. */
  divisionDelete(input: DeleteCompanyDivisionInput): Promise<CompanyDivisionRow>;
  /** The members of one division. */
  divisionMembers(input: DivisionMembersInput): Promise<CompanyMemberList>;
  /**
   * Removes a member from a division. A team of that division on the member is cleared too.
   * Owner or admin only.
   */
  divisionMemberRemove(input: AssignDivisionMemberInput): Promise<CompanyMemberRow>;
  teamMemberAssign(input: AssignTeamMemberInput): Promise<CompanyMemberRow>;
  /** Creates a team, inside a division when `divisionId` is given. Owner or admin only. */
  teamCreate(input: CreateCompanyTeamInput): Promise<CompanyTeamRow>;
  /** Reads one team by id. */
  teamRead(input: ReadCompanyTeamInput): Promise<CompanyTeamRow>;
  /** Updates one team: name, description, status or division. Owner or admin only. */
  teamUpdate(input: UpdateCompanyTeamInput): Promise<CompanyTeamRow>;
  /** Deletes a team (archives it). Owner or admin only. */
  teamDelete(input: DeleteCompanyTeamInput): Promise<CompanyTeamRow>;
  /** The members of one team. */
  teamMembers(input: TeamMembersInput): Promise<CompanyMemberList>;
  /** Removes a member from a team. Owner or admin only. */
  teamMemberRemove(input: AssignTeamMemberInput): Promise<CompanyMemberRow>;
  inviteCreate(input: CreateCompanyInviteInput): Promise<CompanyInviteCreated>;
  inviteRevoke(input: RevokeCompanyInviteInput): Promise<CompanyInviteRow>;
  /**
   * Marks an invite sent after its mailto link was opened. `sent` means the mailto link was
   * opened, not that the email was delivered: mailto gives no sent confirmation (D24, G-U2-1).
   */
  inviteMarkSent(input: MarkCompanyInviteSentInput): Promise<CompanyInviteRow>;
  joinRequestApprove(requestId: string): Promise<CompanyJoinRequestRow>;
  joinRequestReject(requestId: string): Promise<CompanyJoinRequestRow>;
  /**
   * Contracts an agent as the CEO (B3): the membership, the demotion of the previous CEO, the
   * five contract columns, and one audit entry, in one operation. Owner or admin only.
   */
  contractCeo(input: ContractCeoInput): Promise<CompanyRow>;
  /**
   * Records the answer to the CEO first-direction question (B6, D17): `interview`, `task`, or
   * `dismissed`, with the time it was given. Owner or admin only.
   */
  setCeoFirstDirection(input: SetCeoFirstDirectionInput): Promise<CompanyRow>;
  /**
   * Starts (or resumes) the CEO interview for the direction of this company (O2/O3): the CEO
   * asks the nine direction questions one by one in its chat. Owner or admin only.
   */
  startOrgDirection(): Promise<OrgDirectionState>;
  /**
   * Reads the direction state of this company: the interview, the summary, the analysis, and
   * the proposals waiting for a decision. Any server member may read.
   */
  readOrgDirection(): Promise<OrgDirectionState>;
  /**
   * Approves the CEO summary, so the analysis and the proposals can start. Owner or admin
   * only.
   */
  approveOrgDirection(): Promise<OrgDirectionState>;
  /** Decides one proposal (D21). Owner or admin only. */
  decideOrgProposal(input: DecideOrgProposalInput): Promise<OrgProposalRow>;
  /**
   * Queues the next direction turn of the CEO, or reports that none is due. The org page
   * calls this after a decision and when the flow looks stalled. Owner or admin only.
   */
  proposeNextOrgDirection(): Promise<ProposeNextOrgDirectionResult>;
  /**
   * Calls `listener` when the organisation changes on the host, from any device or
   * agent. Returns the unsubscribe.
   */
  onChanged(listener: () => void): () => void;
}

/** The organisation of `serverId` on the desktop. */
export function desktopCompanyOrgPort(serverId: string): CompanyOrgPort {
  const api = () => window.openbot.agent;
  return {
    read: () => api().read(serverId),
    update: (input) => api().update(input, serverId),
    archive: () => api().archive(serverId),
    unarchive: () => api().unarchive(serverId),
    delete: (input) => api().delete(input, serverId),
    org: () => api().org(serverId),
    members: () => api().members(serverId),
    divisions: () => api().divisions(serverId),
    teams: () => api().teams(serverId),
    invites: () => api().invites(serverId),
    joinRequests: () => api().joinRequests(serverId),
    grants: (input) => api().grants(input, serverId),
    grantSet: (input) => api().grantSet(input, serverId),
    memberUpdate: (input) => api().memberUpdate(input, serverId),
    memberArchive: (input) => api().memberArchive(input, serverId),
    divisionMemberAssign: (input) => api().divisionMemberAssign(input, serverId),
    divisionCreate: (input) => api().divisionCreate(input, serverId),
    divisionRead: (input) => api().divisionRead(input, serverId),
    divisionUpdate: (input) => api().divisionUpdate(input, serverId),
    divisionDelete: (input) => api().divisionDelete(input, serverId),
    divisionMembers: (input) => api().divisionMembers(input, serverId),
    divisionMemberRemove: (input) => api().divisionMemberRemove(input, serverId),
    teamMemberAssign: (input) => api().teamMemberAssign(input, serverId),
    teamCreate: (input) => api().teamCreate(input, serverId),
    teamRead: (input) => api().teamRead(input, serverId),
    teamUpdate: (input) => api().teamUpdate(input, serverId),
    teamDelete: (input) => api().teamDelete(input, serverId),
    teamMembers: (input) => api().teamMembers(input, serverId),
    teamMemberRemove: (input) => api().teamMemberRemove(input, serverId),
    inviteCreate: (input) => api().inviteCreate(input, serverId),
    inviteRevoke: (input) => api().inviteRevoke(input, serverId),
    inviteMarkSent: (input) => api().inviteMarkSent(input, serverId),
    joinRequestApprove: (requestId) => api().joinRequestApprove({ requestId }, serverId),
    joinRequestReject: (requestId) => api().joinRequestReject({ requestId }, serverId),
    contractCeo: (input) => api().contractCeo(input, serverId),
    setCeoFirstDirection: (input) => api().setCeoFirstDirection(input, serverId),
    startOrgDirection: () => api().startOrgDirection({}, serverId),
    readOrgDirection: () => api().readOrgDirection(serverId),
    approveOrgDirection: () => api().approveOrgDirection({}, serverId),
    decideOrgProposal: (input) => api().decideOrgProposal(input, serverId),
    proposeNextOrgDirection: () => api().proposeNextOrgDirection({}, serverId),
    onChanged(listener) {
      return window.openbot.agent.onScopedEvent((scoped) => {
        if (
          scoped.serverId === serverId &&
          (scoped.event.type === "company-changed" ||
            scoped.event.type === "division-changed" ||
            scoped.event.type === "team-changed")
        ) {
          listener();
        }
      });
    },
  };
}
