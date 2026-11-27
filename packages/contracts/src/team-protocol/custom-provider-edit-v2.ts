// Frozen optional custom-provider-edit-v2 wire contract.
//
// What it grants, recorded here because freezing it makes it permanent: an owner or admin of a
// server can list, add, edit and remove the host's custom endpoints, as `custom-provider-edit-v1`
// does, and each endpoint also carries its API format, its auth mode, and the settings of each
// model: the context window, the largest completion, the reasoning efforts, and the input kinds.
// A client that speaks this version syncs an endpoint whole, so a child host runs it the way
// this computer does, instead of on the Chat Completions defaults with a Bearer token.
//
// - a save names the harness, the format and the auth mode, and each model with its settings;
// - an update replaces the model list whole: a model that names no settings loses the settings
//   it had, as an edit on the host's own computer does;
// - a request with no `apiKey` keeps the saved key; a request cannot clear the key;
// - a request with no `headers` keeps every saved header; a header with a `null` value keeps its
//   saved value; a header that is not in the request is removed;
// - a request with no `harness`, `format` or `authMode` keeps the saved one;
// - agents on a removed model move to another model of the endpoint, as a save does.
//
// A member cannot use any route; `requireAdmin` on the host is the only gate. Secrets are
// write-only: an endpoint key and a header value travel only in a request body, towards the host,
// and a response says only whether an endpoint has a key and which header names it has. Widening
// any of it needs a third capability string.
import {
  type AdminDecoder,
  adminRoute,
  boolean,
  empty,
  fields,
  identifier,
  list,
  nullable,
  type OptionalRouteCodec,
  oneOf,
  string,
} from "./admin-wire";

export const CUSTOM_PROVIDER_EDIT_V2_CAPABILITY = "custom-provider-edit-v2";

export const CUSTOM_PROVIDER_EDIT_V2_ROUTES = {
  customList: "/v1/admin/providers/custom-edit-v2/list",
  customSave: "/v1/admin/providers/custom-edit-v2/save",
  customDelete: "/v1/admin/providers/custom-edit-v2/delete",
  customUpdate: "/v1/admin/providers/custom-edit-v2/update",
} as const;

/**
 * An integer between two bounds. `count` in `admin-wire` has no upper bound, so the two model
 * numbers read theirs from the literals here, the same literals as `CUSTOM_PROVIDER_LIMITS` in
 * `ipc-custom-providers.ts` today, so a change to an IPC limit cannot move this shipped contract.
 */
const rangedCount =
  (minimum: number, maximum: number): AdminDecoder =>
  (value) => {
    if (typeof value !== "number" || !Number.isSafeInteger(value) || value < minimum || value > maximum)
      throw new Error("Invalid admin count.");
    return value;
  };

const harness = oneOf("opencode", "pi");
const format = oneOf("chat-completions", "anthropic-messages", "openai-responses");
const authMode = oneOf("bearer", "x-api-key", "none");
const modelV2 = fields(
  { id: identifier, name: string(160) },
  {
    contextWindow: rangedCount(1_024, 100_000_000),
    maxOutput: rangedCount(256, 1_000_000),
    reasoningEfforts: list(oneOf("none", "minimal", "low", "medium", "high", "xhigh", "max"), 7),
    inputs: list(oneOf("image", "pdf"), 2),
  },
);
const customSummaryV2 = fields({
  id: identifier,
  name: string(80),
  baseUrl: string(2048),
  hasApiKey: boolean,
  models: list(modelV2, 64),
  harness,
  format,
  authMode,
  headerNames: list(string(128), 32),
});
const customResultV2 = fields({
  providers: list(customSummaryV2, 256),
  restart: oneOf("restarted", "skipped-busy", "not-running"),
});

export const CUSTOM_PROVIDER_EDIT_V2_CODECS: ReadonlyMap<string, OptionalRouteCodec> = new Map([
  [CUSTOM_PROVIDER_EDIT_V2_ROUTES.customList, adminRoute(empty, list(customSummaryV2, 256))],
  [
    CUSTOM_PROVIDER_EDIT_V2_ROUTES.customSave,
    adminRoute(
      fields({
        id: identifier,
        name: string(80),
        baseUrl: string(2048),
        apiKey: nullable(string(4096)),
        models: list(modelV2, 64),
        headers: list(fields({ name: string(128), value: string(4096) }), 32),
        harness,
        format,
        authMode,
      }),
      customResultV2,
    ),
  ],
  [
    CUSTOM_PROVIDER_EDIT_V2_ROUTES.customUpdate,
    adminRoute(
      fields(
        { id: identifier, name: string(80), baseUrl: string(2048), models: list(modelV2, 64) },
        {
          apiKey: string(4096),
          headers: list(fields({ name: string(128), value: nullable(string(4096)) }), 32),
          harness,
          format,
          authMode,
        },
      ),
      customResultV2,
    ),
  ],
  [CUSTOM_PROVIDER_EDIT_V2_ROUTES.customDelete, adminRoute(fields({ id: identifier }), customResultV2)],
]);
