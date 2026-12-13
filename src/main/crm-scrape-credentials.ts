// Official API and Apify credentials for CRM scrape routes, sealed in the
// main process with the same secure store cipher as the licence. The user
// types a credential in the app form. It is stored in
// `<userData>/crm-studio/scrape-credentials.enc` and never sent back to the
// renderer, never written to a log, and never given to an agent. Status
// carries only source names, connected flags, and change times. The worker
// receives the values in memory over its existing control channel so it can
// call the official API and Apify. Nothing here sends a message to anyone.

import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type {
  CrmScrapeCredentialDeleteResult,
  CrmScrapeCredentialInput,
  CrmScrapeCredentialSaveResult,
  CrmScrapeCredentialSource,
  CrmScrapeCredentialsStatus,
  CrmScrapeCredentialTestReason,
  CrmScrapeCredentialTestResult,
  CrmScrapeSource,
} from "@openbot/contracts/ipc";
import { type DynamicRecord, isDynamicRecord } from "@openbot/contracts/runtime-values";
import type { CrmLicenceCipher } from "./crm-licence";

/** Every scrape source, in the fixed order the status lists them. */
export const CRM_SCRAPE_ALL_SOURCES: readonly CrmScrapeSource[] = [
  "maps",
  "wa_group",
  "fb_group",
  "tg_group",
  "telegram",
  "instagram",
  "threads",
  "tiktok",
  "facebook",
];

/**
 * Which sealed entry serves each source on the official API route. Null
 * means the source has no official lead API and the route says so honestly.
 * WhatsApp groups, Facebook groups, Threads, and TikTok have no official
 * API that resolves an arbitrary target into leads. Telegram groups share
 * the bot token entry. Facebook pages use the Graph entry.
 */
const OFFICIAL_ENTRY: Record<CrmScrapeSource, CrmScrapeCredentialSource | null> = {
  maps: "maps",
  wa_group: null,
  fb_group: null,
  tg_group: "telegram",
  telegram: "telegram",
  instagram: "instagram",
  threads: null,
  tiktok: null,
  facebook: "facebook",
};

export function crmScrapeHasOfficialApi(source: CrmScrapeSource): boolean {
  return OFFICIAL_ENTRY[source] !== null;
}

export interface CrmScrapeCredentialEntry {
  secret: string;
  accountId: string | null;
  actors: Partial<Record<CrmScrapeSource, string>> | null;
  updatedAt: string;
}

export type CrmScrapeCredentialStore = Partial<Record<CrmScrapeCredentialSource, CrmScrapeCredentialEntry>>;

/** Official endpoint bases. Tests point them at a local mock server. */
export interface CrmScrapeApiBases {
  maps?: string;
  telegram?: string;
  graph?: string;
  apify?: string;
}

export const CRM_SCRAPE_API_BASES: Required<CrmScrapeApiBases> = {
  maps: "https://places.googleapis.com",
  telegram: "https://api.telegram.org",
  graph: "https://graph.facebook.com/v21.0",
  apify: "https://api.apify.com",
};

function validSecret(value: string): boolean {
  return value.length >= 8 && value.length <= 512 && [...value].every((char) => char > " " && char !== "\u007f");
}
const ACCOUNT_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,127}$/u;
const ACTOR_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._~-]{0,127}$/u;
const CREDENTIAL_SOURCES: readonly CrmScrapeCredentialSource[] = ["maps", "telegram", "facebook", "instagram", "apify"];

function validEntry(source: CrmScrapeCredentialSource, value: unknown): CrmScrapeCredentialEntry | null {
  if (!isDynamicRecord(value)) return null;
  const row = value;
  if (typeof row.secret !== "string" || !validSecret(row.secret)) return null;
  const accountId = row.accountId ?? null;
  if (accountId !== null && (typeof accountId !== "string" || !ACCOUNT_PATTERN.test(accountId))) return null;
  if (source === "instagram" && accountId === null) return null;
  let actors: Partial<Record<CrmScrapeSource, string>> | null = null;
  if (row.actors !== null && row.actors !== undefined) {
    if (source !== "apify" || typeof row.actors !== "object") return null;
    actors = {};
    for (const [key, actor] of Object.entries(row.actors)) {
      const scrapeSource = CRM_SCRAPE_ALL_SOURCES.find((candidate) => candidate === key);
      if (!scrapeSource) return null;
      if (typeof actor !== "string" || !ACTOR_PATTERN.test(actor)) return null;
      actors[scrapeSource] = actor;
    }
  }
  if (typeof row.updatedAt !== "string" || Number.isNaN(Date.parse(row.updatedAt))) return null;
  return { secret: row.secret, accountId, actors, updatedAt: row.updatedAt };
}

/**
 * Reads the sealed store. A missing file reads as empty. A file that exists
 * but cannot be opened or parsed throws, so callers report an honest
 * failure instead of pretending nothing is connected.
 */
export async function readCrmScrapeCredentials(
  rootDir: string,
  cipher?: CrmLicenceCipher,
): Promise<CrmScrapeCredentialStore> {
  const sealed = await readFile(join(rootDir, "scrape-credentials.enc"), "utf8").catch(() => null);
  if (!sealed?.trim()) return {};
  if (!cipher) throw new Error("scrape credentials unreadable");
  let parsed: unknown;
  try {
    parsed = JSON.parse(cipher.decrypt(Buffer.from(sealed.trim(), "base64")));
  } catch {
    throw new Error("scrape credentials unreadable");
  }
  if (typeof parsed !== "object" || parsed === null) throw new Error("scrape credentials unreadable");
  const store: CrmScrapeCredentialStore = {};
  for (const source of CREDENTIAL_SOURCES) {
    const raw = isDynamicRecord(parsed) ? parsed[source] : undefined;
    if (raw === undefined) continue;
    const entry = validEntry(source, raw);
    if (!entry) throw new Error("scrape credentials unreadable");
    store[source] = entry;
  }
  return store;
}

async function sealStore(rootDir: string, store: CrmScrapeCredentialStore, cipher: CrmLicenceCipher): Promise<boolean> {
  try {
    if (!cipher.canPersist()) return false;
    const plain = JSON.stringify(store);
    const sealed = cipher.encrypt(plain).toString("base64");
    if (cipher.decrypt(Buffer.from(sealed, "base64")) !== plain) return false;
    await mkdir(rootDir, { recursive: true, mode: 0o700 });
    const target = join(rootDir, "scrape-credentials.enc");
    const temporary = `${target}.tmp`;
    await writeFile(temporary, `${sealed}\n`, { mode: 0o600 });
    await rename(temporary, target);
    const readBack = await readFile(target, "utf8");
    return cipher.decrypt(Buffer.from(readBack.trim(), "base64")) === plain;
  } catch {
    return false;
  }
}

/** Status for the form. Names, flags, and times only. Never a secret. */
export function crmScrapeCredentialsStatus(store: CrmScrapeCredentialStore): CrmScrapeCredentialsStatus {
  return {
    sources: CRM_SCRAPE_ALL_SOURCES.map((source) => {
      const entryKey = OFFICIAL_ENTRY[source];
      const entry = entryKey ? store[entryKey] : undefined;
      return {
        source,
        hasOfficialApi: entryKey !== null,
        connected: entry !== undefined,
        updatedAt: entry?.updatedAt ?? null,
      };
    }),
    apify: {
      connected: store.apify !== undefined,
      actorSources: CRM_SCRAPE_ALL_SOURCES.filter((source) => store.apify?.actors?.[source] !== undefined),
      updatedAt: store.apify?.updatedAt ?? null,
    },
  };
}

export function emptyCrmScrapeCredentialsStatus(): CrmScrapeCredentialsStatus {
  return crmScrapeCredentialsStatus({});
}

/** Validates one form save. Returns the entry or null when invalid. */
export function validateCrmScrapeCredentialInput(input: CrmScrapeCredentialInput): CrmScrapeCredentialEntry | null {
  if (!CREDENTIAL_SOURCES.includes(input.source)) return null;
  const secret = typeof input.secret === "string" ? input.secret.trim() : "";
  const accountId = input.accountId === null ? null : typeof input.accountId === "string" ? input.accountId.trim() : "";
  const entry = validEntry(input.source, {
    secret,
    accountId: accountId === "" ? null : accountId,
    actors: input.actors,
    updatedAt: new Date().toISOString(),
  });
  return entry;
}

/**
 * Saves one credential from the form, sealed like the licence. An invalid
 * value or a cipher that cannot persist changes nothing and says why. The
 * secret never enters the result.
 */
export async function saveCrmScrapeCredential(options: {
  rootDir: string;
  cipher?: CrmLicenceCipher;
  input: CrmScrapeCredentialInput;
}): Promise<{ result: CrmScrapeCredentialSaveResult; store: CrmScrapeCredentialStore }> {
  const entry = validateCrmScrapeCredentialInput(options.input);
  const current = await readCrmScrapeCredentials(options.rootDir, options.cipher).catch(() => null);
  if (!entry) {
    return {
      result: { saved: false, reason: "invalid", status: crmScrapeCredentialsStatus(current ?? {}) },
      store: current ?? {},
    };
  }
  if (!options.cipher) {
    return {
      result: { saved: false, reason: "storage", status: crmScrapeCredentialsStatus(current ?? {}) },
      store: current ?? {},
    };
  }
  const next: CrmScrapeCredentialStore = { ...(current ?? {}), [options.input.source]: entry };
  if (!(await sealStore(options.rootDir, next, options.cipher))) {
    return {
      result: { saved: false, reason: "storage", status: crmScrapeCredentialsStatus(current ?? {}) },
      store: current ?? {},
    };
  }
  return { result: { saved: true, reason: null, status: crmScrapeCredentialsStatus(next) }, store: next };
}

/** Deletes one stored credential. Deleting an absent entry says so. */
export async function deleteCrmScrapeCredential(options: {
  rootDir: string;
  cipher?: CrmLicenceCipher;
  source: CrmScrapeCredentialSource;
}): Promise<{ result: CrmScrapeCredentialDeleteResult; store: CrmScrapeCredentialStore }> {
  const current = await readCrmScrapeCredentials(options.rootDir, options.cipher).catch(() => null);
  if (!current || current[options.source] === undefined || !options.cipher) {
    return {
      result: { deleted: false, status: crmScrapeCredentialsStatus(current ?? {}) },
      store: current ?? {},
    };
  }
  const next: CrmScrapeCredentialStore = { ...current };
  delete next[options.source];
  if (!(await sealStore(options.rootDir, next, options.cipher))) {
    return { result: { deleted: false, status: crmScrapeCredentialsStatus(current) }, store: current };
  }
  return { result: { deleted: true, status: crmScrapeCredentialsStatus(next) }, store: next };
}

/**
 * The worker payload. Values only, for the worker control channel and the
 * initial config line. It must never be logged or sent to the renderer.
 */
export interface CrmScrapeWorkerCredential {
  secret: string;
  accountId?: string;
  actors?: Partial<Record<CrmScrapeSource, string>>;
}

export function crmScrapeWorkerCredentials(
  store: CrmScrapeCredentialStore,
): Partial<Record<CrmScrapeCredentialSource, CrmScrapeWorkerCredential>> {
  const out: Partial<Record<CrmScrapeCredentialSource, CrmScrapeWorkerCredential>> = {};
  for (const source of CREDENTIAL_SOURCES) {
    const entry = store[source];
    if (!entry) continue;
    out[source] = {
      secret: entry.secret,
      ...(entry.accountId ? { accountId: entry.accountId } : {}),
      ...(entry.actors ? { actors: entry.actors } : {}),
    };
  }
  return out;
}

function classifyHttp(status: number): "unauthorized" | "forbidden" | "rate_limited" | "http_error" {
  if (status === 401) return "unauthorized";
  if (status === 403) return "forbidden";
  if (status === 429) return "rate_limited";
  return "http_error";
}

async function callOfficial(
  url: string,
  init: RequestInit,
): Promise<{ status: number; body: DynamicRecord | null } | { error: CrmScrapeCredentialTestReason }> {
  let response: Response;
  try {
    response = await fetch(url, { ...init, redirect: "manual", signal: AbortSignal.timeout(10_000) });
  } catch (error) {
    const name = error instanceof Error ? error.name : "";
    return { error: name === "TimeoutError" || name === "AbortError" ? "timeout" : "network" };
  }
  const text = (await response.text().catch(() => "")).slice(0, 64 * 1024);
  let body: DynamicRecord | null = null;
  try {
    body = isDynamicRecord(JSON.parse(text)) ? JSON.parse(text) : null;
  } catch {
    body = null;
  }
  return { status: response.status, body };
}

function mapsReason(status: number, body: DynamicRecord | null): CrmScrapeCredentialTestReason {
  const error = isDynamicRecord(body?.error) ? body.error : null;
  const details = Array.isArray(error?.details) ? error.details : [];
  const reasons = details.map((d) => (isDynamicRecord(d) ? String(d.reason ?? "") : ""));
  if (reasons.includes("API_KEY_INVALID") || error?.status === "UNAUTHENTICATED") return "unauthorized";
  if (error?.status === "PERMISSION_DENIED") return "forbidden";
  if (error?.status === "RESOURCE_EXHAUSTED") return "rate_limited";
  return classifyHttp(status);
}

function graphReason(status: number, body: DynamicRecord | null): CrmScrapeCredentialTestReason {
  const error = isDynamicRecord(body?.error) ? body.error : null;
  const code = typeof error?.code === "number" ? error.code : null;
  if (code === 190) return "unauthorized";
  if (code === 4 || code === 17 || code === 32 || code === 613) return "rate_limited";
  if (code === 10 || code === 200 || code === 803) return "forbidden";
  return classifyHttp(status);
}

/**
 * Tests one stored credential against its official endpoint. The call reads
 * only. It sends nothing to anyone and takes no lead data. The result is a
 * plain ok flag with an honest reason code. No URL and no secret crosses.
 */
export async function testCrmScrapeCredential(options: {
  store: CrmScrapeCredentialStore;
  source: CrmScrapeCredentialSource;
  bases?: CrmScrapeApiBases;
}): Promise<CrmScrapeCredentialTestResult> {
  const entry = options.store[options.source];
  if (!entry) return { ok: false, reason: "not_connected" };
  const bases = { ...CRM_SCRAPE_API_BASES, ...(options.bases ?? {}) };
  const fail = (reason: CrmScrapeCredentialTestReason): CrmScrapeCredentialTestResult => ({ ok: false, reason });

  if (options.source === "maps") {
    const call = await callOfficial(`${bases.maps}/v1/places:searchText`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-goog-api-key": entry.secret,
        "x-goog-fieldmask": "places.id",
      },
      body: JSON.stringify({ textQuery: "test", maxResultCount: 1 }),
    });
    if ("error" in call) return fail(call.error);
    if (call.status >= 200 && call.status < 300) {
      return call.body && Array.isArray(call.body.places) ? { ok: true, reason: null } : fail("bad_response");
    }
    return fail(mapsReason(call.status, call.body));
  }
  if (options.source === "telegram") {
    const call = await callOfficial(`${bases.telegram}/bot${entry.secret}/getMe`, { method: "GET" });
    if ("error" in call) return fail(call.error);
    if (call.body?.ok === true) return { ok: true, reason: null };
    const code = typeof call.body?.error_code === "number" ? call.body.error_code : call.status;
    if (code === 401 || code === 404) return fail("unauthorized");
    return fail(classifyHttp(code));
  }
  if (options.source === "apify") {
    const call = await callOfficial(`${bases.apify}/v2/users/me`, {
      method: "GET",
      headers: { authorization: `Bearer ${entry.secret}` },
    });
    if ("error" in call) return fail(call.error);
    if (call.status >= 200 && call.status < 300) {
      const data = typeof call.body?.data === "object" && call.body.data !== null ? call.body.data : null;
      return data ? { ok: true, reason: null } : fail("bad_response");
    }
    return fail(classifyHttp(call.status));
  }
  const path =
    options.source === "instagram"
      ? `${bases.graph}/${encodeURIComponent(entry.accountId ?? "")}?fields=id,username`
      : `${bases.graph}/me?fields=id`;
  const call = await callOfficial(path, {
    method: "GET",
    headers: { authorization: `Bearer ${entry.secret}` },
  });
  if ("error" in call) return fail(call.error);
  if (call.status >= 200 && call.status < 300) {
    return typeof call.body?.id === "string" ? { ok: true, reason: null } : fail("bad_response");
  }
  return fail(graphReason(call.status, call.body));
}
