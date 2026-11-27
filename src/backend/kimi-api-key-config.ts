// The Kimi Code API key in the CLI's own settings file.
//
// Kimi Code 2.x only lets an ACP session exist on a key when the key is in its config file:
// probe C of lab A7 proved an inline `apiKey` in `~/.kimi-code/config.toml` passes `session/new`,
// while the environment alone (`KIMI_API_KEY`, probes C2/C3) does not. The key BINDER saves for
// Kimi is therefore written here as well as into BINDER's key store, on every computer that runs
// the CLI: the save handler writes it on this computer, and the Team API route writes it on a
// child server. Removing the key removes the line, so a removed key does not stay behind.
//
// The file is the CLI's own: an OAuth sign-in writes the same section with an `oauth` table, and
// the model list with `default_model` and `[models.kimi-for-coding]`. This module only adds or
// replaces the `apiKey` line, and adds the section with the provider and model entries of probe C
// when the file has none. It never touches `oauth`: a saved key supersedes the account, and
// deleting the user's sign-in to save a key would be destructive. `apiKeyEnv` leaves with the
// key, because the CLI reads `apiKey`, `apiKeyEnv` and `oauth` as mutually exclusive.

import { readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { sourceText } from "@openbot/i18n/source";
import { registerSecretValue } from "@openbot/logging";
import { Effect, Schema } from "effect";
import { writeFileAtomically } from "./atomic-json-file";
import { isMissingFileError } from "./file-errors";
import { kimiCodeHomeDirectory } from "./process-confinement";

class KimiApiKeyConfigFailed extends Schema.TaggedError<KimiApiKeyConfigFailed>()("KimiApiKeyConfigFailed", {
  cause: Schema.Defect(),
}) {}

const failed = () =>
  new KimiApiKeyConfigFailed({ cause: new Error(sourceText("error.provider.kimiApiKeyConfigWrite")) });

/** The API address a fresh Kimi Code provider section points at: kimi.com, the global default. */
const KIMI_CODE_BASE_URL = "https://api.kimi.com/coding/v1";

const MANAGED_PROVIDER_HEADER = /^\[\s*providers\.(?:"managed:kimi-code"|'managed:kimi-code')\s*\]\s*(?:#.*)?$/u;
const MODELS_HEADER = /^\[\s*models\.(?:"kimi-for-coding"|'kimi-for-coding'|kimi-for-coding)\s*\]\s*(?:#.*)?$/u;
const DEFAULT_MODEL_LINE = /^\s*default_model\s*=/u;
const API_KEY_LINE = /^apiKey\s*=/u;
const API_KEY_ENV_LINE = /^apiKeyEnv\s*=/u;

/** The `apiKey` line of probe C, with the key escaped for a TOML double-quoted string. */
function apiKeyLine(key: string): string {
  return `apiKey = "${key.replace(/\\/gu, "\\\\").replace(/"/gu, '\\"')}"`;
}

/** The span of the managed provider section in `lines`, or null when the file has none. */
function managedProviderSpan(lines: readonly string[]): { header: number; end: number } | null {
  let header = -1;
  for (const [index, raw] of lines.entries()) {
    const line = raw.trim();
    if (!line.startsWith("[")) continue;
    if (header === -1 && MANAGED_PROVIDER_HEADER.test(line)) header = index;
    else if (header !== -1) return { header, end: index };
  }
  return header === -1 ? null : { header, end: lines.length };
}

/**
 * The config with the key in the managed provider section. A file without the section gains it
 * with the provider and model entries of probe C: `default_model` goes before the first table,
 * because a bare key after a table belongs to that table.
 */
function upsertApiKey(config: string, key: string): string {
  if (config.trim() === "") {
    return [
      `default_model = "kimi-for-coding"`,
      `[providers."managed:kimi-code"]`,
      `type = "kimi"`,
      `baseUrl = "${KIMI_CODE_BASE_URL}"`,
      apiKeyLine(key),
      `[models.kimi-for-coding]`,
      `provider = "managed:kimi-code"`,
      `model = "kimi-for-coding"`,
      `max_context_size = 262144`,
      ``,
    ].join("\n");
  }
  const lines = config.split("\n");
  const span = managedProviderSpan(lines);
  if (span) {
    const next = [...lines];
    let placed = false;
    for (let index = span.header + 1; index < span.end; index += 1) {
      const raw = next[index];
      if (raw === undefined) break;
      const line = raw.trim();
      if (API_KEY_ENV_LINE.test(line)) {
        next.splice(index, 1);
        index -= 1;
        span.end -= 1;
        continue;
      }
      if (API_KEY_LINE.test(line)) {
        if (placed) {
          // A second `apiKey` line would make the file unparseable: drop it.
          next.splice(index, 1);
          index -= 1;
          span.end -= 1;
          continue;
        }
        next[index] = apiKeyLine(key);
        placed = true;
      }
    }
    if (!placed) next.splice(span.header + 1, 0, apiKeyLine(key));
    return next.join("\n");
  }
  const hasDefaultModel = lines.some((line) => DEFAULT_MODEL_LINE.test(line.trim()));
  const hasModels = lines.some((line) => MODELS_HEADER.test(line.trim()));
  const next = [...lines];
  if (!hasDefaultModel) {
    const firstTable = next.findIndex((line) => line.trim().startsWith("["));
    next.splice(firstTable === -1 ? next.length : firstTable, 0, `default_model = "kimi-for-coding"`);
  }
  const last = next[next.length - 1];
  if (last !== undefined && last.trim() !== "") next.push("");
  next.push(`[providers."managed:kimi-code"]`, `type = "kimi"`, `baseUrl = "${KIMI_CODE_BASE_URL}"`, apiKeyLine(key));
  if (!hasModels) {
    next.push(
      `[models.kimi-for-coding]`,
      `provider = "managed:kimi-code"`,
      `model = "kimi-for-coding"`,
      `max_context_size = 262144`,
    );
  }
  return `${next.join("\n")}\n`;
}

/** The config without the `apiKey` line of the managed provider section, or null when unchanged. */
function removeApiKey(config: string): string | null {
  const lines = config.split("\n");
  const span = managedProviderSpan(lines);
  if (!span) return null;
  const next = lines.filter(
    (line, index) => !(index > span.header && index < span.end && API_KEY_LINE.test(line.trim())),
  );
  return next.length === lines.length ? null : next.join("\n");
}

/** The path of the CLI's settings file: `KIMI_CODE_HOME` or `~/.kimi-code`. */
function kimiCodeConfigPath(env: NodeJS.ProcessEnv, home: string): string {
  return join(kimiCodeHomeDirectory(env, home), "config.toml");
}

/**
 * Writes the saved key as the inline `apiKey` of `[providers."managed:kimi-code"]`. The store
 * already holds the key when this runs, so a failure here fails the save and a retry writes it.
 */
export const writeKimiApiKeyConfig = Effect.fn("Kimi.writeApiKeyConfig")(function* (
  key: string,
  env: NodeJS.ProcessEnv = process.env,
  home = homedir(),
) {
  // A key with a control character cannot sit on one TOML line, so it is not a key at all.
  const hasControlCharacter = [...key].some((character) => {
    const code = character.codePointAt(0) ?? 0;
    return (code >= 0x00 && code <= 0x1f) || code === 0x7f;
  });
  if (hasControlCharacter) return yield* Effect.fail(failed());
  registerSecretValue(key);
  const path = kimiCodeConfigPath(env, home);
  const current = yield* Effect.tryPromise({
    try: () =>
      readFile(path, "utf8").catch((error: unknown) => {
        if (isMissingFileError(error)) return "";
        throw error;
      }),
    catch: () => failed(),
  });
  const next = upsertApiKey(current, key);
  if (next === current) return;
  yield* writeFileAtomically(path, next, { createDirectory: true }).pipe(Effect.mapError(() => failed()));
});

/**
 * Removes the inline `apiKey` of `[providers."managed:kimi-code"]`. A missing file or a file
 * without the line is already clean. The store already dropped the key when this runs, so a
 * failure here fails the removal and the key stays fully in place.
 */
export const removeKimiApiKeyConfig = Effect.fn("Kimi.removeApiKeyConfig")(function* (
  env: NodeJS.ProcessEnv = process.env,
  home = homedir(),
) {
  const path = kimiCodeConfigPath(env, home);
  const current = yield* Effect.tryPromise({
    try: () =>
      readFile(path, "utf8").catch((error: unknown) => {
        if (isMissingFileError(error)) return "";
        throw error;
      }),
    catch: () => failed(),
  });
  const next = removeApiKey(current);
  if (next === null || next === current) return;
  yield* writeFileAtomically(path, next, { createDirectory: true }).pipe(Effect.mapError(() => failed()));
});
