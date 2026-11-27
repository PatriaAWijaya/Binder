import type { TeamMemberSummary } from "@openbot/contracts/ipc";
import { COMPANY_CAPABILITY } from "@openbot/contracts/team-protocol/company-v1";
import { sourceText } from "@openbot/i18n/source";
import type { Effect } from "effect";
import { CompanyError } from "../../backend/company/company-errors";
import type { CompanyActor, CompanyServiceHandle } from "../../backend/company/company-service";
import { runCauseEffect } from "../../backend/effect-boundary";
import type { TeamApiAdmin } from "./dependencies";
import { HttpError } from "./http-error";

/** The actor of a company change: the server member and the server role they hold. */
export function companyActor(member: TeamMemberSummary): CompanyActor {
  return { principalId: member.id, serverRole: member.role };
}

/** The wire codec has already checked the body, so only a malformed payload fails here, in English. */
export function parseCompany<A>(decode: (value: unknown) => A, body: unknown): A {
  try {
    return decode(body);
  } catch (error) {
    throw new HttpError(400, error instanceof Error ? error.message : "Invalid company request.");
  }
}

/**
 * A missing record answers 404, a conflict 409 and a refused change 400, with the reader's sentence.
 * Anything else is a host fault, and the dispatcher answers 500 for it.
 */
export async function runCompany<A>(operation: Effect.Effect<A, { readonly cause: unknown }>): Promise<A> {
  try {
    return await runCauseEffect(operation);
  } catch (error) {
    if (error instanceof CompanyError)
      throw new HttpError(error.code === "missing" ? 404 : error.code === "conflict" ? 409 : 400, error.message);
    throw error;
  }
}

/** The company service, or 400 when this host does not have it or the client did not offer it. */
export function companyServiceOrThrow(
  admin: TeamApiAdmin | undefined,
  capabilities: ReadonlySet<string>,
): CompanyServiceHandle {
  const company = admin?.company;
  if (!company || !capabilities.has(COMPANY_CAPABILITY))
    throw new HttpError(400, sourceText("error.team.companyUnsupported"));
  return company;
}
