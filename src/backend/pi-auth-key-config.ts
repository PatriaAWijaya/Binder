// The Pi API key in Pi's own sign-in file.
//
// Pi resolves a vendor key in this order: the --api-key flag, auth.json, the environment, then
// models.json. BINDER writes the key the user saves for one Pi vendor into auth.json, beside the
// OAuth entries /login already keeps there, so the vendor's models appear in Pi right away. A
// removed key leaves auth.json too, so a removed key does not stay behind in the CLI's file.
//
// The file is Pi's own: /login writes OAuth entries there, and the model list lives in
// models.json. This module only adds, replaces, or removes the entry of one API key vendor. It
// never touches an OAuth entry, and it never touches another vendor's entry. A vendor that needs
// more than a key (Azure OpenAI needs a base URL, Cloudflare needs account and gateway IDs)
// carries those values in the entry's `env` object, exactly as the Pi docs show. A file that
// cannot be parsed is left alone: the save fails instead of destroying the user's sign-in.
// Pi 1.4.0 renamed the Azure id to `azure`; writing or removing the Azure key also drops a
// stored API key entry under the old `azure-openai-responses` id (see LEGACY_AZURE_VENDOR).

import { readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import {
  isPiApiKeyVendor,
  PI_API_KEY_VENDORS,
  type PiApiKeyVendorId,
  piVendorKeyInEnv,
} from "@openbot/contracts/agent-providers";
import { type DynamicRecord, isDynamicRecord } from "@openbot/contracts/runtime-values";
import { sourceText } from "@openbot/i18n/source";
import { registerSecretValue } from "@openbot/logging";
import { Effect, Schema } from "effect";
import { writeFileAtomically } from "./atomic-json-file";
import { isMissingFileError } from "./file-errors";
import { piAgentDirectory } from "./process-confinement";

class PiAuthKeyConfigFailed extends Schema.TaggedError<PiAuthKeyConfigFailed>()("PiAuthKeyConfigFailed", {
  cause: Schema.Defect(),
}) {}

const failed = () => new PiAuthKeyConfigFailed({ cause: new Error(sourceText("error.provider.piAuthKeyConfigWrite")) });

/** The entry of one vendor in auth.json: the API key, plus its provider scoped env values. */
interface PiAuthEntry {
  type?: unknown;
  key?: unknown;
  env?: unknown;
}

/**
 * The Azure id Pi used before 1.4.0. A stored API key entry under it moves to `azure` when the
 * Azure key is written or removed; an OAuth entry under it is never touched, /login owns it.
 */
const LEGACY_AZURE_VENDOR = "azure-openai-responses";

/** The record without the legacy Azure API key entry, or the record unchanged when none is there. */
function dropLegacyAzureEntry(record: DynamicRecord): DynamicRecord {
  const legacy = record[LEGACY_AZURE_VENDOR];
  if (!isDynamicRecord(legacy) || legacy.type !== "api_key") return record;
  return Object.fromEntries(Object.entries(record).filter(([name]) => name !== LEGACY_AZURE_VENDOR));
}

/** The vendor table row of `vendor`, or null when the vendor is not a Pi API key vendor. */
function vendorEntry(vendor: string): (typeof PI_API_KEY_VENDORS)[number] | null {
  return PI_API_KEY_VENDORS.find((entry) => entry.id === vendor) ?? null;
}

/** The path of Pi's sign-in file: `PI_CODING_AGENT_DIR` or `~/.pi/agent`. */
function piAuthPath(env: NodeJS.ProcessEnv, home: string): string {
  return join(piAgentDirectory(env, home), "auth.json");
}

/** The parsed auth.json, or an empty record when the file is missing. A corrupt file fails. */
function readAuthFile(path: string): Effect.Effect<DynamicRecord, PiAuthKeyConfigFailed> {
  return Effect.gen(function* () {
    const text = yield* Effect.tryPromise({
      try: () =>
        readFile(path, "utf8").catch((error: unknown) => {
          if (isMissingFileError(error)) return "";
          throw error;
        }),
      catch: () => failed(),
    });
    if (text.trim() === "") return {};
    const parsed = yield* Effect.try({
      try: () => JSON.parse(text),
      catch: () => failed(),
    });
    if (!isDynamicRecord(parsed)) return yield* Effect.fail(failed());
    return parsed;
  });
}

/**
 * The auth.json with `vendor` holding `key`. The entry keeps whatever it already had (an `env`
 * object the user set in Pi stays), and gains the env values the dialog collected. The two
 * Cloudflare vendors also carry the key itself in `env`, as the Pi docs show, because Pi reads
 * the Cloudflare token from there as well as from the entry.
 */
/** The string entries of a record, so a user-set env object never smuggles a non-string in. */
function stringValues(record: DynamicRecord): Record<string, string> {
  const values: Record<string, string> = {};
  for (const [name, value] of Object.entries(record)) {
    if (typeof value === "string") values[name] = value;
  }
  return values;
}

function upsertAuthKey(
  current: DynamicRecord,
  vendor: PiApiKeyVendorId,
  key: string,
  vendorEnv: Readonly<Record<string, string>>,
): DynamicRecord {
  const rawEntry = current[vendor];
  const entry: PiAuthEntry = isDynamicRecord(rawEntry)
    ? { type: rawEntry.type, key: rawEntry.key, env: rawEntry.env }
    : {};
  const existingEnv = isDynamicRecord(entry.env) ? stringValues(entry.env) : {};
  const spec = vendorEntry(vendor);
  const env: Record<string, string> = { ...existingEnv, ...vendorEnv };
  if (spec && piVendorKeyInEnv(vendor)) env[spec.keyEnvVar] = key;
  const next = {
    ...current,
    [vendor]: { ...entry, type: "api_key", key, ...(Object.keys(env).length > 0 ? { env } : {}) },
  };
  return vendor === "azure" ? dropLegacyAzureEntry(next) : next;
}

/** The auth.json without the API key entry of `vendor`, or null when nothing changes. */
function removeAuthKey(current: DynamicRecord, vendor: PiApiKeyVendorId): DynamicRecord | null {
  let next = current;
  const entry = current[vendor];
  if (isDynamicRecord(entry) && entry.type === "api_key") {
    next = Object.fromEntries(Object.entries(current).filter(([name]) => name !== vendor));
  }
  if (vendor === "azure") next = dropLegacyAzureEntry(next);
  return next === current ? null : next;
}

/**
 * Writes the saved key as the API key entry of `vendor` in Pi's auth.json. The store already
 * holds the key when this runs, so a failure here fails the save and a retry writes it.
 */
export const writePiAuthKey = Effect.fn("Pi.writeAuthKey")(function* (
  vendor: string,
  key: string,
  vendorEnv: Readonly<Record<string, string>> = {},
  env: NodeJS.ProcessEnv = process.env,
  home = homedir(),
) {
  if (!isPiApiKeyVendor(vendor)) return yield* Effect.fail(failed());
  registerSecretValue(key);
  const path = piAuthPath(env, home);
  const current = yield* readAuthFile(path);
  const next = upsertAuthKey(current, vendor, key, vendorEnv);
  const text = `${JSON.stringify(next, null, 2)}\n`;
  if (text === `${JSON.stringify(current, null, 2)}\n`) return;
  yield* writeFileAtomically(path, text, { createDirectory: true }).pipe(Effect.mapError(() => failed()));
});

/**
 * Removes the API key entry of `vendor` from Pi's auth.json. A missing file or a file without
 * the entry is already clean. An OAuth entry of the same vendor is never removed: /login owns
 * it, and deleting the user's sign-in to remove a key would be destructive. The store already
 * dropped the key when this runs, so a failure here fails the removal and the key stays fully
 * in place.
 */
export const removePiAuthKey = Effect.fn("Pi.removeAuthKey")(function* (
  vendor: string,
  env: NodeJS.ProcessEnv = process.env,
  home = homedir(),
) {
  if (!isPiApiKeyVendor(vendor)) return yield* Effect.fail(failed());
  const path = piAuthPath(env, home);
  const current = yield* readAuthFile(path);
  const next = removeAuthKey(current, vendor);
  if (next === null) return;
  yield* writeFileAtomically(path, `${JSON.stringify(next, null, 2)}\n`, { createDirectory: true }).pipe(
    Effect.mapError(() => failed()),
  );
});
