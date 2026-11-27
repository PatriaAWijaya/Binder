import {
  parseAssignTeamMemberInput,
  parseCreateCompanyTeamInput,
  parseReadCompanyTeamInput,
  parseUpdateCompanyTeamInput,
} from "@openbot/contracts/ipc";
import { TEAM_ORG_ROUTES } from "@openbot/contracts/team-protocol/team-v1";
import type { TeamApiAdmin } from "./dependencies";
import type { RouteOutcome, TeamApiRequestContext } from "./request-context";
import { readJson, requireCompanyAdmin, requireOrgRole } from "./request-helpers";
import { companyServiceOrThrow, parseCompany, runCompany } from "./route-company-shared";

const TEAM_ORG_PATHS: ReadonlySet<string> = new Set(Object.values(TEAM_ORG_ROUTES));

/**
 * The teams of this server, frozen by `team-v1` and gated on the shared `company-v1` capability
 * (D16-rev). Every member reads them; only an owner or admin creates, changes, or deletes one,
 * while a team lead manages the members of the team they lead and a division head the members of a
 * team in their division (D18). Delete archives the team: its members keep their `teamId`. A change
 * sends `team-changed`; the client reads the teams again.
 */
export async function routeOrgTeam(
  context: TeamApiRequestContext,
  admin: TeamApiAdmin | undefined,
): Promise<RouteOutcome> {
  const { method, url, capabilities, member, request, json } = context;
  const path = url.pathname;
  if (method !== "POST" || !TEAM_ORG_PATHS.has(path)) return "unmatched";
  const company = companyServiceOrThrow(admin, capabilities);
  // `readJson` has already run the body through the `team-v1` wire codec.
  switch (path) {
    case TEAM_ORG_ROUTES.list:
      return json(200, await runCompany(company.listTeams()));
    case TEAM_ORG_ROUTES.create: {
      requireCompanyAdmin(member);
      const body = await readJson(request);
      return json(200, await runCompany(company.createTeam(parseCompany(parseCreateCompanyTeamInput, body))));
    }
    case TEAM_ORG_ROUTES.read: {
      const body = await readJson(request);
      return json(200, await runCompany(company.readTeam(parseCompany(parseReadCompanyTeamInput, body).teamId)));
    }
    case TEAM_ORG_ROUTES.update: {
      requireCompanyAdmin(member);
      const body = await readJson(request);
      return json(200, await runCompany(company.updateTeam(parseCompany(parseUpdateCompanyTeamInput, body))));
    }
    case TEAM_ORG_ROUTES.delete: {
      requireCompanyAdmin(member);
      const body = await readJson(request);
      return json(200, await runCompany(company.deleteTeam(parseCompany(parseReadCompanyTeamInput, body))));
    }
    case TEAM_ORG_ROUTES.members: {
      const body = await readJson(request);
      return json(200, await runCompany(company.teamMembers(parseCompany(parseReadCompanyTeamInput, body).teamId)));
    }
    case TEAM_ORG_ROUTES.memberAssign: {
      const body = await readJson(request);
      const input = parseCompany(parseAssignTeamMemberInput, body);
      // The scope is the team and the division that holds it, so the head of that division passes
      // too; reading the team is open to every member, so no write happens before the check.
      const team = await runCompany(company.readTeam(input.teamId));
      await requireOrgRole(member, company, { teamId: input.teamId, divisionId: team.divisionId });
      return json(200, await runCompany(company.assignTeamMember(input)));
    }
    case TEAM_ORG_ROUTES.memberRemove: {
      const body = await readJson(request);
      const input = parseCompany(parseAssignTeamMemberInput, body);
      const team = await runCompany(company.readTeam(input.teamId));
      await requireOrgRole(member, company, { teamId: input.teamId, divisionId: team.divisionId });
      return json(200, await runCompany(company.removeTeamMember(input)));
    }
    default:
      // Every path in TEAM_ORG_PATHS has a case above; the dispatcher answers 404 for the rest.
      return "unmatched";
  }
}
