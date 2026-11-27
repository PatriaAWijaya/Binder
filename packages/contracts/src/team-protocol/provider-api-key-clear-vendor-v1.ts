import { isPiApiKeyVendor } from "../agent-providers";
import { isDynamicRecord } from "../runtime-values";
import { PROVIDERS_ADMIN_ROUTES } from "./providers-v1";
import { PROVIDERS_V5_ROUTES } from "./providers-v5";
import { PROVIDERS_V8_ROUTES } from "./providers-v8";
import type { TeamProtocolV2Json } from "./v2";

/**
 * Frozen optional provider-api-key-clear-vendor-v1 contract: the Pi vendor of a provider key
 * removal, beside the frozen keys of the `apiKeyClear` routes of providers-v1, providers-v5 and
 * providers-v8:
 *
 * - `vendor`: the Pi vendor to remove, one of the ids `isPiApiKeyVendor` accepts.
 *
 * The frozen codec names only `{provider}`, so the field rides beside its projection, as
 * `vendor` rides beside the frozen keys of `apiKeySet` in `provider-api-key-vendor-v1`. No new
 * capability string names it: the protocol 9 list is full at its 256 limit, and none is needed.
 * A host without this change drops the field in its frozen projection and keeps its old
 * behaviour, and a client without it never sends it, so the wire of every released peer stays as
 * it was. A host reads it only from a peer that negotiated `providers-v5` or `providers-v8`,
 * the route sets that can name Pi.
 *
 * A present vendor that is not a Pi vendor id fails closed. What a vendor means stays with
 * `parseClearProviderApiKeyInput` on the host: it still refuses a vendor for any provider but
 * Pi, and a removal with no vendor still removes every stored Pi vendor, which is what a client
 * that cannot name one means by clearing Pi.
 */
const API_KEY_CLEAR_ROUTES = new Set<string>([
  PROVIDERS_ADMIN_ROUTES.apiKeyClear,
  PROVIDERS_V5_ROUTES.apiKeyClear,
  PROVIDERS_V8_ROUTES.apiKeyClear,
]);

function vendor(value: unknown): { [key: string]: TeamProtocolV2Json } {
  if (!isDynamicRecord(value) || value.vendor === undefined) return {};
  if (!isPiApiKeyVendor(value.vendor)) throw new Error("Invalid Pi vendor.");
  return { vendor: value.vendor };
}

/** `projected` with the `vendor` of an `apiKeyClear` request in `source`, which the frozen codec dropped. */
export function withProviderApiKeyClearVendor(
  path: string,
  projected: TeamProtocolV2Json,
  source: unknown,
): TeamProtocolV2Json {
  const pathname = new URL(path, "http://openbot.invalid").pathname;
  if (!API_KEY_CLEAR_ROUTES.has(pathname) || !isDynamicRecord(projected)) return projected;
  return { ...projected, ...vendor(source) };
}
