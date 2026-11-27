// Frozen optional agent-profile-create-v1 wire contract.
//
// What it grants, recorded here because freezing it makes it permanent: a member creates an agent
// from a profile - name, description, avatar, title, provider and model - without an initial
// message, so no chat turn starts. The CEO setup wizard hires the CEO this way, on a child server
// on this computer as on the local server, where the profile create had no route before and the
// client refused with the local-only error. The request body is exact: only the profile fields
// cross, and `initialMessage` is refused, so a profile create can never start a turn. The response
// is the created agent, as the released agent create route answers it. The field checks are the
// shared validators of `parseCreateAgentProfile` (`src/main/ipc/agent-inputs.ts`), so the wire
// refuses exactly what the host parser refuses; only the length bounds are literals here, so a
// change to an IPC limit cannot move this shipped wire contract. Widening any of it needs a second
// capability string.
import { isAgentProvider } from "../agent-providers";
import { isAgentModel, isAvatarColor, isAvatarHue, isAvatarSeed, isReasoningEffort } from "../ipc-agent-identity";
import { isProviderAccountId } from "../ipc-agent-status";
import { isAgentSummary } from "../ipc-agents";
import { isDynamicRecord, isString } from "../runtime-values";
import { type AdminDecoder, adminRoute, fields, nullable, type OptionalRouteCodec, string } from "./admin-wire";
import { decodeTeamProtocolV2Json, type TeamProtocolV2Json } from "./v2";

export const AGENT_PROFILE_CREATE_CAPABILITY = "agent-profile-create-v1";
export const AGENT_PROFILE_CREATE_ROUTES = {
  create: "/v1/agents/profile/create",
} as const;

// The bounds of `parseCreateAgentProfile`, as literals: a name of at most 80 characters, a
// description of at most 2_000, a title of at most 120, each non-empty where the parser requires
// a value.
const nonEmpty =
  (maximum: number): AdminDecoder =>
  (value) => {
    if (!isString(value) || !value.trim() || value.length > maximum) throw new Error("Invalid agent profile.");
    return value;
  };
const checked =
  (check: (value: unknown) => value is TeamProtocolV2Json): AdminDecoder =>
  (value) => {
    if (!check(value)) throw new Error("Invalid agent profile.");
    return value;
  };

const exact =
  (names: string[], decode: AdminDecoder): AdminDecoder =>
  (input) => {
    if (!isDynamicRecord(input) || Object.keys(input).some((key) => !names.includes(key)))
      throw new Error("Invalid agent profile request.");
    return decode(input);
  };

const createRequest = exact(
  [
    "name",
    "description",
    "avatarSeed",
    "avatarHue",
    "avatarColor",
    "title",
    "provider",
    "model",
    "reasoningEffort",
    "providerAccountId",
  ],
  fields(
    {
      name: nonEmpty(80),
      description: nonEmpty(2_000),
      avatarSeed: checked(isAvatarSeed),
      avatarHue: nullable(checked(isAvatarHue)),
    },
    {
      avatarColor: nullable(checked(isAvatarColor)),
      title: string(120),
      provider: checked(isAgentProvider),
      model: checked(isAgentModel),
      reasoningEffort: checked(isReasoningEffort),
      providerAccountId: checked(isProviderAccountId),
    },
  ),
);

/** The created agent, as the released agent create route answers it. */
const createdAgent: AdminDecoder = (value) => {
  if (!isAgentSummary(value)) throw new Error("Invalid agent profile.");
  return decodeTeamProtocolV2Json(value);
};

export const AGENT_PROFILE_CREATE_CODECS: ReadonlyMap<string, OptionalRouteCodec> = new Map([
  [AGENT_PROFILE_CREATE_ROUTES.create, adminRoute(createRequest, createdAgent)],
]);
