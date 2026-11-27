import { isPiApiKeyVendor } from "../agent-providers";
import { isDynamicRecord, isString } from "../runtime-values";
import { PROVIDERS_ADMIN_ROUTES } from "./providers-v1";
import { PROVIDERS_V5_ROUTES } from "./providers-v5";
import { PROVIDERS_V8_ROUTES } from "./providers-v8";
import type { TeamProtocolV2Json } from "./v2";

/**
 * Frozen optional provider-api-key-vendor-v1 contract: the Pi vendor of a provider key, and the
 * extra values that vendor needs, beside the frozen keys of the `apiKeySet` routes of
 * providers-v1, providers-v5 and providers-v8:
 *
 * - `vendor`: the Pi vendor the key is for, one of the ids `isPiApiKeyVendor` accepts.
 * - `vendorEnv`: the extra values of that vendor, a record of env var names to values.
 *
 * The frozen codec names only `{provider, key}`, so the fields ride beside its projection, as
 * `isolated` rides beside the frozen channel keys. No new capability string names them: the
 * protocol 9 list is full at its 256 limit, and none is needed. A host without this change drops
 * the fields in its frozen projection and keeps its old behaviour, and a client without it never
 * sends them, so the wire of every released peer stays as it was. A host reads them only from a
 * peer that negotiated `providers-v5` or `providers-v8`, the route sets that can name Pi.
 *
 * A present vendor that is not a Pi vendor id fails closed. A present vendorEnv that is not a
 * record of at most eight env names to values of 1 to 1024 characters fails closed. The bounds
 * match `parsePiVendorEnv` in `src/main/ipc/provider-handlers.ts`. What a vendor means, and
 * which extra values it needs, stays with that parser on the host: it still refuses a vendor
 * for any provider but Pi, and still asks for the extra values a vendor needs.
 */
const API_KEY_SET_ROUTES = new Set<string>([
  PROVIDERS_ADMIN_ROUTES.apiKeySet,
  PROVIDERS_V5_ROUTES.apiKeySet,
  PROVIDERS_V8_ROUTES.apiKeySet,
]);

/** The most extra values one Pi vendor takes, and the longest one value. */
const MAX_VENDOR_ENV_ENTRIES = 8;
const MAX_VENDOR_ENV_VALUE_LENGTH = 1024;
const VENDOR_ENV_KEY_PATTERN = /^[A-Z][A-Z0-9_]*$/u;

function vendorEnv(value: unknown): { [key: string]: TeamProtocolV2Json } {
  if (!isDynamicRecord(value) || value.vendorEnv === undefined) return {};
  const env = value.vendorEnv;
  if (!isDynamicRecord(env)) throw new Error("Invalid Pi vendor settings.");
  const entries = Object.entries(env);
  if (entries.length > MAX_VENDOR_ENV_ENTRIES) throw new Error("Invalid Pi vendor settings.");
  const result: { [key: string]: TeamProtocolV2Json } = {};
  for (const [name, entry] of entries) {
    if (!VENDOR_ENV_KEY_PATTERN.test(name) || !isString(entry)) throw new Error("Invalid Pi vendor settings.");
    if (entry.length < 1 || entry.length > MAX_VENDOR_ENV_VALUE_LENGTH) {
      throw new Error("Invalid Pi vendor settings.");
    }
    result[name] = entry;
  }
  return { vendorEnv: result };
}

function vendor(value: unknown): { [key: string]: TeamProtocolV2Json } {
  if (!isDynamicRecord(value) || value.vendor === undefined) return {};
  if (!isPiApiKeyVendor(value.vendor)) throw new Error("Invalid Pi vendor.");
  return { vendor: value.vendor };
}

/** `projected` with the `vendor` and `vendorEnv` of an `apiKeySet` request in `source`, which the frozen codec dropped. */
export function withProviderApiKeyVendor(
  path: string,
  projected: TeamProtocolV2Json,
  source: unknown,
): TeamProtocolV2Json {
  const pathname = new URL(path, "http://openbot.invalid").pathname;
  if (!API_KEY_SET_ROUTES.has(pathname) || !isDynamicRecord(projected)) return projected;
  return { ...projected, ...vendor(source), ...vendorEnv(source) };
}
