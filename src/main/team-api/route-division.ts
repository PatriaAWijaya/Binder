import {
  parseAssignDivisionMemberInput,
  parseCreateCompanyDivisionInput,
  parseReadCompanyDivisionInput,
  parseUpdateCompanyDivisionInput,
} from "@openbot/contracts/ipc";
import { DIVISION_ROUTES } from "@openbot/contracts/team-protocol/division-v1";
import type { TeamApiAdmin } from "./dependencies";
import type { RouteOutcome, TeamApiRequestContext } from "./request-context";
import { readJson, requireCompanyAdmin, requireOrgRole } from "./request-helpers";
import { companyServiceOrThrow, parseCompany, runCompany } from "./route-company-shared";

const DIVISION_PATHS: ReadonlySet<string> = new Set(Object.values(DIVISION_ROUTES));

/**
 * The divisions of this server, frozen by `division-v1` and gated on the shared `company-v1`
 * capability (D16-rev). Every member reads them; only an owner or admin creates, changes, or
 * deletes one, while a division head manages the members of the division they lead (D18). Delete
 * archives the division: its teams and members keep their `divisionId`. A change sends
 * `division-changed`; the client reads the divisions again.
 */
export async function routeDivision(
  context: TeamApiRequestContext,
  admin: TeamApiAdmin | undefined,
): Promise<RouteOutcome> {
  const { method, url, capabilities, member, request, json } = context;
  const path = url.pathname;
  if (method !== "POST" || !DIVISION_PATHS.has(path)) return "unmatched";
  const company = companyServiceOrThrow(admin, capabilities);
  // `readJson` has already run the body through the `division-v1` wire codec.
  switch (path) {
    case DIVISION_ROUTES.list:
      return json(200, await runCompany(company.listDivisions()));
    case DIVISION_ROUTES.create: {
      requireCompanyAdmin(member);
      const body = await readJson(request);
      return json(200, await runCompany(company.createDivision(parseCompany(parseCreateCompanyDivisionInput, body))));
    }
    case DIVISION_ROUTES.read: {
      const body = await readJson(request);
      return json(
        200,
        await runCompany(company.readDivision(parseCompany(parseReadCompanyDivisionInput, body).divisionId)),
      );
    }
    case DIVISION_ROUTES.update: {
      requireCompanyAdmin(member);
      const body = await readJson(request);
      return json(200, await runCompany(company.updateDivision(parseCompany(parseUpdateCompanyDivisionInput, body))));
    }
    case DIVISION_ROUTES.delete: {
      requireCompanyAdmin(member);
      const body = await readJson(request);
      return json(200, await runCompany(company.deleteDivision(parseCompany(parseReadCompanyDivisionInput, body))));
    }
    case DIVISION_ROUTES.members: {
      const body = await readJson(request);
      return json(
        200,
        await runCompany(company.divisionMembers(parseCompany(parseReadCompanyDivisionInput, body).divisionId)),
      );
    }
    case DIVISION_ROUTES.memberAssign: {
      const body = await readJson(request);
      const input = parseCompany(parseAssignDivisionMemberInput, body);
      await requireOrgRole(member, company, { divisionId: input.divisionId });
      return json(200, await runCompany(company.assignDivisionMember(input)));
    }
    case DIVISION_ROUTES.memberRemove: {
      const body = await readJson(request);
      const input = parseCompany(parseAssignDivisionMemberInput, body);
      await requireOrgRole(member, company, { divisionId: input.divisionId });
      return json(200, await runCompany(company.removeDivisionMember(input)));
    }
    default:
      // Every path in DIVISION_PATHS has a case above; the dispatcher answers 404 for the rest.
      return "unmatched";
  }
}
