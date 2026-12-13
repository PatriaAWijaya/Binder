import { Effect } from "effect";
// Signing in to a provider, storing the optional provider API keys, and downloading the CLI
// runtimes the providers need.

import {
  agentProviderDescriptor,
  agentProviderName,
  type DownloadableProviderId,
  isDownloadableProvider,
  isManagedRuntimeProvider,
  isPiApiKeyVendor,
  type ManagedProviderId,
  piVendorExtraEnv,
} from "@openbot/contracts/agent-providers";
import {
  type AgentProviderId,
  type ClearProviderApiKeyInput,
  type ConnectProviderAccountInput,
  type ConnectProviderAccountKeyInput,
  isProviderAccountId,
  MAX_PROVIDER_ACCOUNTS,
  PROVIDER_ACCOUNT_LABEL_MAX_LENGTH,
  type RemoveProviderAccountInput,
  type RenameProviderAccountInput,
  type ResetProviderUsageInput,
  type SetProviderAccountPoolInput,
  type SetProviderApiKeyInput,
} from "@openbot/contracts/ipc";
import { isDynamicRecord, isString } from "@openbot/contracts/runtime-values";
import { sourceText } from "@openbot/i18n/source";
import { registerSecretValue } from "@openbot/logging";
import { AgentLifecycleFailed, type AgentService } from "../../backend/agent-service";
import { runCauseEffect } from "../../backend/effect-boundary";
import { removeKimiApiKeyConfig, writeKimiApiKeyConfig } from "../../backend/kimi-api-key-config";
import type { SignInRegion } from "../../backend/kimi-region";
import { removePiAuthKey, writePiAuthKey } from "../../backend/pi-auth-key-config";
import type { ProviderCredentialStore } from "../provider-credential-store";
import type { ProviderRuntimeManager } from "../provider-runtime-manager";
import { parseProviderId } from "./app-inputs";
import { handler, type IpcGroupHandlers, payloadHandler } from "./define-ipc-group";
import { optionalPayload, requireString } from "./validation";

/** Long enough for any key a provider issues, short enough that nothing large reaches the cipher. */
const MAX_API_KEY_LENGTH = 512;

export interface ProviderIpcDependencies {
  service: AgentService;
  providerRuntimes: ProviderRuntimeManager;
  credentials: ProviderCredentialStore;
  /** Opens a web page in the program that the user chose in Settings. */
  openLink: (url: string) => Promise<void>;
}

export function providerIpcHandlers({
  service,
  providerRuntimes,
  credentials,
  openLink,
}: ProviderIpcDependencies): Pick<IpcGroupHandlers, "providers" | "providerRuntimes"> {
  async function connect(provider: AgentProviderId, region: SignInRegion) {
    await runCauseEffect(providerRuntimes.ensureKeyProviderCli(provider));
    return runCauseEffect(
      service.connectProvider(
        provider,
        async (value) => {
          const url = new URL(value);
          if (url.protocol !== "https:") throw new Error(sourceText("error.provider.httpsSignInLinkOnly"));
          await openLink(url.toString());
        },
        region,
      ),
    );
  }

  return {
    providers: {
      setProviderOn: payloadHandler(parseProviderUseInput, ({ provider, on }) =>
        runCauseEffect(service.setProviderOn(provider, on)),
      ),
      connectProvider: payloadHandler(parseProviderId, (provider) => connect(provider, "global")),
      connectProviderInMainlandChina: payloadHandler(parseProviderId, (provider) => {
        if (!agentProviderDescriptor(provider).mainlandChinaSignInSite) {
          throw new Error(
            sourceText("error.provider.noMainlandChinaSignIn", { provider: agentProviderName(provider) }),
          );
        }
        return connect(provider, "mainland-cn");
      }),
      cancelProviderSignIn: payloadHandler(parseProviderId, (provider) =>
        runCauseEffect(service.cancelProviderSignIn(provider)),
      ),
      updateProviderCli: payloadHandler(parseManagedProviderId, async (provider) => {
        await runCauseEffect(providerRuntimes.downloadAndWait(provider));
        return service.getStatus();
      }),
      refreshAgentProviders: payloadHandler(optionalPayload(parseRefreshProvidersInput), (input) =>
        runCauseEffect(service.refreshProviders({ automatic: input?.automatic === true })),
      ),
      restartProvider: payloadHandler(parseProviderId, (provider) => runCauseEffect(service.restartProvider(provider))),
      cancelProviderRestart: payloadHandler(parseProviderId, async (provider) =>
        service.cancelProviderRestart(provider),
      ),
      chooseInstalledCli: payloadHandler(parseInstalledCliChoice, ({ provider, installed }) =>
        runCauseEffect(service.chooseInstalledCli(provider, installed)),
      ),
      // The code and the page it is typed on come back; nothing the code is later traded for does.
      startProviderCodeLogin: payloadHandler(parseProviderId, (provider) =>
        runCauseEffect(service.startProviderCodeLogin(provider)),
      ),
      cancelProviderCodeLogin: payloadHandler(parseProviderId, (provider) =>
        runCauseEffect(service.cancelProviderCodeLogin(provider)),
      ),
      // The key and the process that uses it change as one step, because the catalog the CLI
      // advertises is decided at spawn time: the service writes the key only when it can restart
      // the provider on it, and reports success only once the new process is up.
      setProviderApiKey: payloadHandler(parseProviderApiKeyInput, async ({ provider, key, vendor, vendorEnv }) => {
        // Codex keeps its key in its own login, so its CLI must exist before the sign-in can run it.
        if (provider === "codex") {
          await runCauseEffect(providerRuntimes.ensureKeyProviderCli(provider));
          return signInCodexWithApiKey(service, key);
        }
        await runCauseEffect(providerRuntimes.ensureKeyProviderCli(provider));
        return runCauseEffect(
          service.changeProviderCredential(provider, () =>
            storeProviderApiKey(credentials, provider, key, vendor, vendorEnv),
          ),
        );
      }),
      clearProviderApiKey: payloadHandler(parseClearProviderApiKeyInput, ({ provider, vendor }) =>
        runCauseEffect(
          service.clearProviderCredential(provider, () => removeProviderApiKey(credentials, provider, vendor)),
        ),
      ),
      // The account's sign-in opens the same way as `connectProvider`, with an https page only.
      connectProviderAccount: payloadHandler(parseConnectProviderAccountInput, ({ provider, accountId }) =>
        runCauseEffect(
          service.connectProviderAccount(provider, accountId, async (value) => {
            const url = new URL(value);
            if (url.protocol !== "https:") throw new Error(sourceText("error.provider.httpsSignInLinkOnly"));
            await openLink(url.toString());
          }),
        ),
      ),
      connectProviderAccountKey: payloadHandler(parseConnectProviderAccountKeyInput, ({ provider, accountId, key }) =>
        runCauseEffect(service.connectProviderAccountKey(provider, accountId, key)),
      ),
      cancelProviderAccountSignIn: payloadHandler(parseRemoveProviderAccountInput, ({ provider, accountId }) =>
        runCauseEffect(service.cancelProviderAccountSignIn(provider, accountId)),
      ),
      renameProviderAccount: payloadHandler(parseRenameProviderAccountInput, ({ provider, accountId, label }) =>
        runCauseEffect(service.renameProviderAccount(provider, accountId, label)),
      ),
      removeProviderAccount: payloadHandler(parseRemoveProviderAccountInput, ({ provider, accountId }) =>
        runCauseEffect(service.removeProviderAccount(provider, accountId)),
      ),
      setProviderAccountPool: payloadHandler(parseSetProviderAccountPoolInput, ({ provider, enabled, leftOut }) =>
        runCauseEffect(service.setProviderAccountPool(provider, enabled, leftOut)),
      ),
      signOutProvider: payloadHandler(parseProviderId, (provider) => runCauseEffect(service.signOutProvider(provider))),
      providerUsageResets: payloadHandler(parseProviderId, (provider) =>
        runCauseEffect(service.providerUsageResets(provider)),
      ),
      resetProviderUsage: payloadHandler(parseResetProviderUsageInput, ({ provider, accountId }) =>
        runCauseEffect(service.resetProviderUsage(provider, accountId)),
      ),
      // A status, never the key: see `setProviderApiKey` in the desktop API contract. Pi also
      // names the vendors with a key, so the dialog can mark each one; any other provider has none.
      setLiveVoiceAccount: payloadHandler(parseSetLiveVoiceAccountInput, () => {
        throw new Error("Live voice account is not available in this build.");
      }),
      getProviderApiKeyState: payloadHandler(parseProviderId, async (provider) => ({
        provider,
        status: credentials.status(provider),
        ...(provider === "pi" ? { vendors: credentials.accountIds("pi").filter(isPiApiKeyVendor) } : {}),
      })),
    },
    providerRuntimes: {
      getStatus: handler(() => providerRuntimes.getStatus()),
      download: payloadHandler(parseDownloadableProviderId, (parsed) =>
        runCauseEffect(providerRuntimes.download(parsed)),
      ),
      cancel: payloadHandler(parseDownloadableProviderId, (parsed) => runCauseEffect(providerRuntimes.cancel(parsed))),
      measureDownload: payloadHandler(parseManagedProviderId, (parsed) =>
        runCauseEffect(providerRuntimes.measureDownload(parsed)),
      ),
      removeDownload: payloadHandler(parseManagedProviderId, (parsed) =>
        runCauseEffect(providerRuntimes.removeDownload(parsed)),
      ),
      checkForUpdates: handler(() => runCauseEffect(providerRuntimes.checkForUpdates())),
    },
  };
}

/**
 * Codex keeps its key in its own login, not in BINDER's store, so the store does not register it for
 * redaction. It is registered here, before Codex can echo it in a log line.
 */
export function signInCodexWithApiKey(service: Pick<AgentService, "signInCodexWithApiKey">, key: string) {
  registerSecretValue(key);
  return runCauseEffect(service.signInCodexWithApiKey(key));
}

/**
 * Saves a provider key in the store and, for Kimi, writes it as the inline `apiKey` of Kimi
 * Code's own settings file (`src/backend/kimi-api-key-config.ts`); for Pi, writes it as the API
 * key entry of one vendor in Pi's auth.json (`src/backend/pi-auth-key-config.ts`). The store goes
 * first, so the store is the source of truth the UI reads; a config write that fails fails the
 * save, and a retry writes it. The same step runs on every computer that saves the key: the
 * desktop handler, the admin handler, and the Team API route on a child server.
 *
 * Pi keeps one key per vendor (`setAccountKey`) and mirrors the last saved vendor's key in the
 * plain slot (`set`), because `status()` only reads the plain slot.
 */
export function storeProviderApiKey(
  credentials: Pick<ProviderCredentialStore, "set" | "setAccountKey" | "accountKey" | "accountIds" | "clear">,
  provider: AgentProviderId,
  key: string,
  vendor?: string,
  vendorEnv?: Readonly<Record<string, string>>,
): Effect.Effect<void, AgentLifecycleFailed> {
  return Effect.gen(function* () {
    if (provider === "pi") {
      if (!isPiApiKeyVendor(vendor)) {
        return yield* Effect.fail(
          new AgentLifecycleFailed({
            operation: "changeProviderCredential",
            cause: new Error("Pi needs a vendor."),
          }),
        );
      }
      yield* credentials.setAccountKey("pi", vendor, key);
      yield* credentials.set("pi", key);
      yield* writePiAuthKey(vendor, key, vendorEnv ?? {});
      return;
    }
    yield* credentials.set(provider, key);
    if (provider === "kimi") yield* writeKimiApiKeyConfig(key);
  }).pipe(
    Effect.mapError((error) =>
      error instanceof AgentLifecycleFailed
        ? error
        : new AgentLifecycleFailed({ operation: "changeProviderCredential", cause: error.cause }),
    ),
  );
}

/**
 * Removes a provider key from the store and, for Kimi, removes the inline `apiKey` from Kimi
 * Code's settings file; for Pi, removes the API key entry of one vendor from Pi's auth.json and
 * re-points the plain mirror at another vendor's key that is still stored, or clears it when no
 * vendor is left. A Pi removal with no vendor removes every stored Pi vendor, which is what a
 * client that cannot name one means by clearing Pi.
 */
export function removeProviderApiKey(
  credentials: Pick<ProviderCredentialStore, "set" | "setAccountKey" | "accountKey" | "accountIds" | "clear">,
  provider: AgentProviderId,
  vendor?: string,
): Effect.Effect<void, AgentLifecycleFailed> {
  return Effect.gen(function* () {
    if (provider === "pi") {
      if (vendor !== undefined && !isPiApiKeyVendor(vendor)) {
        return yield* Effect.fail(
          new AgentLifecycleFailed({
            operation: "changeProviderCredential",
            cause: new Error("This is not a Pi API key vendor."),
          }),
        );
      }
      const stored = credentials.accountIds("pi").filter(isPiApiKeyVendor);
      const targets = vendor === undefined ? stored : [vendor];
      for (const target of targets) {
        yield* credentials.setAccountKey("pi", target, null);
        yield* removePiAuthKey(target);
      }
      const remaining = credentials.accountIds("pi").filter(isPiApiKeyVendor);
      const first = remaining[0];
      if (first === undefined) {
        yield* credentials.clear("pi");
      } else {
        const mirror = credentials.accountKey("pi", first);
        if (mirror === null) yield* credentials.clear("pi");
        else yield* credentials.set("pi", mirror);
      }
      return;
    }
    yield* credentials.clear(provider);
    if (provider === "kimi") yield* removeKimiApiKeyConfig();
  }).pipe(
    Effect.mapError((error) =>
      error instanceof AgentLifecycleFailed
        ? error
        : new AgentLifecycleFailed({ operation: "changeProviderCredential", cause: error.cause }),
    ),
  );
}

/** The most extra values one Pi vendor takes, and the longest one value. */
const MAX_PI_VENDOR_ENV_ENTRIES = 8;
const MAX_PI_VENDOR_ENV_VALUE_LENGTH = 1024;
const PI_VENDOR_ENV_KEY_PATTERN = /^[A-Z][A-Z0-9_]*$/u;

/**
 * The extra values of one Pi vendor: a record of env var names to values, at most eight, each
 * name upper-case with underscores and each value 1 to 1024 characters. Absent when the caller
 * sent none. A malformed shape is a malformed payload, so it stays English.
 */
function parsePiVendorEnv(value: unknown): Record<string, string> | undefined {
  if (value === undefined) return undefined;
  if (!isDynamicRecord(value)) throw new Error("Invalid Pi vendor settings.");
  const entries = Object.entries(value);
  if (entries.length > MAX_PI_VENDOR_ENV_ENTRIES) throw new Error("Invalid Pi vendor settings.");
  const env: Record<string, string> = {};
  for (const [name, entry] of entries) {
    if (!PI_VENDOR_ENV_KEY_PATTERN.test(name) || !isString(entry)) throw new Error("Invalid Pi vendor settings.");
    const trimmed = entry.trim();
    if (trimmed.length < 1 || trimmed.length > MAX_PI_VENDOR_ENV_VALUE_LENGTH) {
      throw new Error("Invalid Pi vendor settings.");
    }
    env[name] = trimmed;
  }
  return env;
}

/**
 * The decoder every provider key passes through before it reaches the operating system's cipher.
 *
 * Exported for the test that holds it to its limits: this is the one place a renderer-supplied
 * secret enters the main process, and each rule here decides what `safeStorage` is asked to keep.
 * Pi names the vendor the key is for, and the extra values the vendor needs besides the key;
 * any other provider takes neither.
 */
export function parseProviderApiKeyInput(value: unknown): SetProviderApiKeyInput {
  if (!isDynamicRecord(value)) throw new Error(sourceText("error.provider.keyRequired"));
  const provider = parseProviderId(value.provider);
  if (!isString(value.key) || !value.key.trim()) throw new Error(sourceText("error.provider.keyRequired"));
  if (value.key.length > MAX_API_KEY_LENGTH) throw new Error(sourceText("error.provider.keyTooLong"));
  const key = value.key.trim();
  if (provider === "pi") {
    if (value.vendor === undefined) throw new Error(sourceText("error.provider.piVendorRequired"));
    if (!isPiApiKeyVendor(value.vendor)) throw new Error(sourceText("error.provider.piVendorInvalid"));
    const vendorEnv = parsePiVendorEnv(value.vendorEnv);
    const extraEnv = piVendorExtraEnv(value.vendor);
    const missing = extraEnv.filter((name) => vendorEnv?.[name] === undefined);
    if (missing.length > 0) {
      throw new Error(sourceText("error.provider.piVendorEnvRequired", { vars: missing.join(", ") }));
    }
    return { provider, key, vendor: value.vendor, ...(vendorEnv === undefined ? {} : { vendorEnv }) };
  }
  if (value.vendor !== undefined) throw new Error("A vendor is only for Pi.");
  if (value.vendorEnv !== undefined) throw new Error("Vendor settings are only for Pi.");
  return { provider, key };
}

/**
 * The decoder a provider key removal passes through. Pi names the vendor to remove; any other
 * provider removes its one key, so a vendor there is a malformed payload.
 */
export function parseClearProviderApiKeyInput(value: unknown): ClearProviderApiKeyInput {
  if (!isDynamicRecord(value)) throw new Error("Invalid provider key.");
  const provider = parseProviderId(value.provider);
  if (value.vendor === undefined || value.vendor === null) return { provider };
  if (provider !== "pi") throw new Error("A vendor is only for Pi.");
  if (!isPiApiKeyVendor(value.vendor)) throw new Error(sourceText("error.provider.piVendorInvalid"));
  return { provider, vendor: value.vendor };
}

function parseManagedProviderId(value: unknown): ManagedProviderId {
  const provider = parseProviderId(value);
  if (!isManagedRuntimeProvider(provider)) throw new Error("BINDER does not manage this provider's CLI.");
  return provider;
}

/** A managed runtime, or a provider that BINDER installs with the provider's own installer. */
export function parseDownloadableProviderId(value: unknown): DownloadableProviderId {
  const provider = parseProviderId(value);
  if (!isDownloadableProvider(provider)) throw new Error("BINDER does not manage this provider's CLI.");
  return provider;
}

function parseRefreshProvidersInput(value: unknown): { automatic: boolean } {
  if (!isDynamicRecord(value) || typeof value.automatic !== "boolean") throw new Error("Invalid provider refresh.");
  return { automatic: value.automatic };
}

export function parseProviderUseInput(value: unknown): { provider: AgentProviderId; on: boolean } {
  if (!isDynamicRecord(value) || typeof value.on !== "boolean") throw new Error("Invalid provider switch.");
  const provider = parseProviderId(value.provider);
  if (provider === "acp") throw new Error("Custom agents do not have a built-in provider switch.");
  return { provider, on: value.on };
}

function parseInstalledCliChoice(value: unknown): { provider: ManagedProviderId; installed: boolean } {
  if (!isDynamicRecord(value) || typeof value.installed !== "boolean") throw new Error("Invalid provider CLI choice.");
  return { provider: parseManagedProviderId(value.provider), installed: value.installed };
}

export function parseConnectProviderAccountInput(value: unknown): ConnectProviderAccountInput {
  if (!isDynamicRecord(value)) throw new Error("Invalid provider account.");
  return {
    provider: parseProviderId(value.provider),
    accountId: value.accountId === null ? null : requireString(value.accountId, "accountId"),
  };
}

export function parseConnectProviderAccountKeyInput(value: unknown): ConnectProviderAccountKeyInput {
  return { ...parseConnectProviderAccountInput(value), key: parseProviderApiKeyInput(value).key };
}

export function parseRemoveProviderAccountInput(value: unknown): RemoveProviderAccountInput {
  if (!isDynamicRecord(value)) throw new Error("Invalid provider account.");
  return { provider: parseProviderId(value.provider), accountId: requireString(value.accountId, "accountId") };
}

/** The pool switch of a provider and the accounts that the pool leaves out. */
export function parseSetProviderAccountPoolInput(value: unknown): SetProviderAccountPoolInput {
  if (
    !isDynamicRecord(value) ||
    typeof value.enabled !== "boolean" ||
    !Array.isArray(value.leftOut) ||
    value.leftOut.length > MAX_PROVIDER_ACCOUNTS ||
    !value.leftOut.every(isProviderAccountId)
  )
    throw new Error("Invalid provider account pool.");
  return { provider: parseProviderId(value.provider), enabled: value.enabled, leftOut: value.leftOut };
}

/** The provider's own sign-in (`default`) or an account after the first. */
export function parseResetProviderUsageInput(value: unknown): ResetProviderUsageInput {
  if (!isDynamicRecord(value) || !isProviderAccountId(value.accountId)) throw new Error("Invalid provider account.");
  return { provider: parseProviderId(value.provider), accountId: value.accountId };
}

export function parseRenameProviderAccountInput(value: unknown): RenameProviderAccountInput {
  if (!isDynamicRecord(value) || (value.label !== null && !isString(value.label)))
    throw new Error("Invalid provider account.");
  const label = value.label?.trim() || null;
  if (label && label.length > PROVIDER_ACCOUNT_LABEL_MAX_LENGTH) throw new Error("Invalid provider account.");
  return { ...parseRemoveProviderAccountInput(value), label };
}

function parseSetLiveVoiceAccountInput(value: unknown): { accountId: string | null } {
  if (!isDynamicRecord(value) || (value.accountId !== null && typeof value.accountId !== "string"))
    throw new Error("Invalid live voice account.");
  return { accountId: value.accountId };
}
