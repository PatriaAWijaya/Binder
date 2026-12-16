// The annual CRM Studio channel licence, checked in the main process before any
// bundled CRM service starts. The code format and the public key are the ones
// `plugins/crm-studio/code/lisensi.py` issues and verifies offline: an Ed25519
// signed token in a `CRM-<tier>-<base32 blocks>` code. The private key and the
// universal owner code never enter this repository or the app bundle.
//
// The stored code is sealed by the existing secure store cipher in
// `<userData>/crm-studio/licence.enc`. A plain `<userData>/crm-studio/licence`
// file in the shape the Python package reads (`CRM_LICENCE_CODE=<code>` or a
// plain code line) is accepted once as provisioning input, sealed, and then
// removed when the cipher can persist. The code is never sent to the renderer
// and never written to a log.

import { createHash, createPublicKey, timingSafeEqual, verify } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";

/** The production Ed25519 public key, as embedded in `lisensi.py`. Public by design. */
const LICENCE_PUBLIC_KEY_HEX = "fe03649a0434e715984e6ee5e8f509ec292f76a6d62ee53377b34e501003c057";

/**
 * SHA-256 hashes of the owner account emails, prefixed before hashing.
 * The plain emails never enter the bundle, the UI, or a log. A packaged
 * clean install has no environment configuration, so the exemption must
 * travel with the app; an environment override would let any user name
 * their own address as owner.
 */
const OWNER_EMAIL_HASHES: readonly string[] = [
  "5fff03e6cf85cdad9d735e6c8f5d703762168ff429cb4b680ec31f3da22f8da7",
  "5ab24c1501df878fdf2b6c74e3f611e1e4c58649137aa701283fc51c25abed71",
];

/** Revoked licence nonces, hex. Mirrors `lisensi_blocklist.py`; empty today. */
const REVOKED_NONCES: ReadonlySet<string> = new Set();

const BASE32_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const BASE32_VALUES = new Map([...BASE32_ALPHABET].map((char, index) => [char, index]));

type CrmLicenceTier = "A" | "B" | "C" | "UNIVERSAL";

type CrmLicenceRefusal = "missing" | "format" | "forged" | "revoked" | "expired";

/** Display tier for the licence screen. C is Basic, B is Business, A and the universal code are Premium. */
type CrmLicenceTierName = "basic" | "business" | "premium";

/** Why a stored licence cannot be used. Plain codes only, never the code itself. */
type CrmLicenceInvalidReason = "format" | "forged" | "revoked" | "unreadable";

/**
 * The licence state the screen may see. It carries no code, no client name,
 * and no path. Tier, account limit, and expiry are present only when the
 * stored code passed its signature check.
 */
export interface CrmLicenceInfo {
  state: "owner" | "none" | "active" | "expired" | "invalid";
  tier: CrmLicenceTierName | null;
  accounts: number | null;
  expiresAt: number | null;
  reason: CrmLicenceInvalidReason | null;
}

/** Why a typed code was not saved. The old licence stays in place. */
type CrmLicenceSaveRefusal = "format" | "forged" | "revoked" | "expired" | "storage";

export interface CrmLicenceSaveOutcome {
  saved: boolean;
  refusal: CrmLicenceSaveRefusal | null;
  status: CrmLicenceInfo;
}

const TIER_DISPLAY: Record<CrmLicenceTier, { name: CrmLicenceTierName; accounts: number }> = {
  C: { name: "basic", accounts: 1 },
  B: { name: "business", accounts: 5 },
  A: { name: "premium", accounts: 10 },
  UNIVERSAL: { name: "premium", accounts: 10 },
};

export type CrmLicenceVerdict =
  | { allowed: true; via: "owner" | "licence"; tier: CrmLicenceTier; expiresAt: number | null }
  | { allowed: false; refusal: CrmLicenceRefusal };

/** The existing secure store cipher shape, injected by the main process. */
export interface CrmLicenceCipher {
  canPersist: () => boolean;
  encrypt: (value: string) => Buffer;
  decrypt: (value: Buffer) => string;
}

export interface CrmLicenceGateOptions {
  /** The `<userData>/crm-studio` directory. The licence file sits inside it. */
  rootDir: string;
  /**
   * The signed in account email, read at check time from the main process
   * auth session only. The owner is exempt from the licence. A display
   * name never counts, and no environment value can name an owner.
   */
  accountEmail: () => string | null;
  /** False only when the account service states the email is unverified. */
  accountEmailVerified?: () => boolean;
  /** Test seam: owner email hashes. Production reads the embedded hashes. */
  ownerEmailHashes?: readonly string[];
  /** Test seam: a throwaway public key, hex. Production reads the embedded key. */
  publicKeyHex?: string;
  /** Test seam: the current time in milliseconds. */
  now?: () => number;
  /**
   * Shared CRM Studio core data folder (standalone shell and plugin use the
   * same folder). A signed entitlement token there, issued after bank
   * transfer verification, also opens the gate. Test seam; production
   * resolves the OS app-data default.
   */
  coreDataDir?: string;
  /** Seals the stored code in the existing secure store. */
  cipher?: CrmLicenceCipher;
}

function ownerEmailHash(email: string): Buffer {
  return createHash("sha256").update(`binder-owner-v1:${email}`).digest();
}

function isOwner(options: CrmLicenceGateOptions): boolean {
  const email = options.accountEmail()?.normalize("NFKC").trim().toLowerCase();
  if (!email || options.accountEmailVerified?.() === false) return false;
  const hash = ownerEmailHash(email);
  return (options.ownerEmailHashes ?? OWNER_EMAIL_HASHES).some((candidate) => {
    const expected = Buffer.from(candidate, "hex");
    return expected.length === hash.length && timingSafeEqual(expected, hash);
  });
}

function base32Decode(text: string): Buffer {
  const bytes: number[] = [];
  let bits = 0;
  let bitCount = 0;
  for (const char of text) {
    const value = BASE32_VALUES.get(char);
    if (value === undefined) throw new Error("unknown base32 character");
    bits = (bits << 5) | value;
    bitCount += 5;
    if (bitCount >= 8) {
      bitCount -= 8;
      bytes.push((bits >> bitCount) & 0xff);
    }
  }
  return Buffer.from(bytes);
}

interface ParsedLicence {
  tier: CrmLicenceTier;
  payload: Buffer;
  signature: Buffer;
  nonceHex: string;
  expiresAt: number | null;
}

function parseLicenceCode(code: string): ParsedLicence {
  const clean = code.replace(/[\s-]/gu, "").toUpperCase();
  const match = /^CRM([ABCU])([A-Z2-9]+)$/u.exec(clean);
  if (!match) throw new Error("unknown licence format");
  const tier: CrmLicenceTier = match[1] === "U" ? "UNIVERSAL" : match[1] === "A" ? "A" : match[1] === "B" ? "B" : "C";
  const token = base32Decode(match[2] ?? "");
  if (token.length < 1 + 1 + 1 + 4 + 4 + 16 + 64) throw new Error("licence code too short");
  const payload = token.subarray(0, token.length - 64);
  const signature = token.subarray(token.length - 64);
  if (payload[0] !== 1) throw new Error("unknown licence version");
  const payloadTier = String.fromCharCode(payload[1] ?? 0);
  if ((payloadTier === "U" ? "UNIVERSAL" : payloadTier) !== tier) throw new Error("licence tier mismatch");
  const clientLength = payload[2] ?? 0;
  if (token.length !== 27 + clientLength + 64) throw new Error("licence length mismatch");
  const expirySeconds = payload.readUInt32BE(7 + clientLength);
  return {
    tier,
    payload: Buffer.from(payload),
    signature: Buffer.from(signature),
    nonceHex: payload.subarray(11 + clientLength, 27 + clientLength).toString("hex"),
    expiresAt: expirySeconds === 0 ? null : expirySeconds * 1000,
  };
}

function signatureValid(parsed: ParsedLicence, publicKeyHex: string): boolean {
  try {
    // Ed25519 SPKI prefix plus the raw 32 byte public key.
    const der = Buffer.concat([Buffer.from("302a300506032b6570032100", "hex"), Buffer.from(publicKeyHex, "hex")]);
    const key = createPublicKey({ key: der, format: "der", type: "spki" });
    return verify(null, parsed.payload, key, parsed.signature);
  } catch {
    return false;
  }
}

function licenceCodeFromText(text: string): string | null {
  for (const line of text.split(/\r?\n/u)) {
    const trimmed = line.trim();
    if (trimmed.startsWith("CRM_LICENCE_CODE=")) return trimmed.slice("CRM_LICENCE_CODE=".length).trim() || null;
    if (trimmed.startsWith("CRM-")) return trimmed;
  }
  return null;
}

async function sealLicenceCode(rootDir: string, code: string, cipher: CrmLicenceCipher): Promise<boolean> {
  try {
    if (!cipher.canPersist()) return false;
    const sealed = cipher.encrypt(code).toString("base64");
    if (cipher.decrypt(Buffer.from(sealed, "base64")) !== code) return false;
    await mkdir(rootDir, { recursive: true, mode: 0o700 });
    const target = join(rootDir, "licence.enc");
    const temporary = `${target}.tmp`;
    await writeFile(temporary, `${sealed}\n`, { mode: 0o600 });
    await rename(temporary, target);
    const readBack = await readFile(target, "utf8");
    if (cipher.decrypt(Buffer.from(readBack.trim(), "base64")) !== code) return false;
    await rm(join(rootDir, "licence"), { force: true });
    return true;
  } catch {
    return false;
  }
}

/**
 * Reads the stored licence code. A plain provisioning file wins so a renewed
 * code can replace the sealed one. It is sealed and removed when possible.
 * Without a plain file, the sealed secure store value is read.
 */
export async function readStoredLicenceCode(rootDir: string, cipher?: CrmLicenceCipher): Promise<string | null> {
  const plain = await readFile(join(rootDir, "licence"), "utf8").catch(() => null);
  const plainCode = plain === null ? null : licenceCodeFromText(plain);
  if (plainCode) {
    if (cipher) await sealLicenceCode(rootDir, plainCode, cipher);
    return plainCode;
  }
  if (!cipher) return null;
  const sealed = await readFile(join(rootDir, "licence.enc"), "utf8").catch(() => null);
  if (!sealed?.trim()) return null;
  try {
    return licenceCodeFromText(cipher.decrypt(Buffer.from(sealed.trim(), "base64")));
  } catch {
    return null;
  }
}

type CodeVerdict =
  | { kind: "valid"; parsed: ParsedLicence }
  | { kind: "expired"; parsed: ParsedLicence }
  | { kind: "invalid"; reason: "format" | "forged" | "revoked" };

function evaluateCode(code: string, publicKeyHex: string, now: number): CodeVerdict {
  let parsed: ParsedLicence;
  try {
    parsed = parseLicenceCode(code);
  } catch {
    return { kind: "invalid", reason: "format" };
  }
  if (REVOKED_NONCES.has(parsed.nonceHex)) return { kind: "invalid", reason: "revoked" };
  if (!signatureValid(parsed, publicKeyHex)) return { kind: "invalid", reason: "forged" };
  if (parsed.expiresAt !== null && parsed.expiresAt < now) return { kind: "expired", parsed };
  return { kind: "valid", parsed };
}

function infoFromVerdict(verdict: CodeVerdict): CrmLicenceInfo {
  if (verdict.kind === "invalid") {
    return { state: "invalid", tier: null, accounts: null, expiresAt: null, reason: verdict.reason };
  }
  const display = TIER_DISPLAY[verdict.parsed.tier];
  return {
    state: verdict.kind === "valid" ? "active" : "expired",
    tier: display.name,
    accounts: display.accounts,
    expiresAt: verdict.parsed.expiresAt,
    reason: null,
  };
}

/**
 * The licence state for the screen. Owner first, then the stored code. A
 * sealed file that exists but cannot be opened reads as invalid with the
 * plain reason `unreadable`, not as no licence, and the file is left alone.
 */
export async function readCrmLicenceStatus(options: CrmLicenceGateOptions): Promise<CrmLicenceInfo> {
  if (isOwner(options)) {
    return { state: "owner", tier: null, accounts: null, expiresAt: null, reason: null };
  }
  const code = await readStoredLicenceCode(options.rootDir, options.cipher);
  if (!code) {
    const sealed = await readFile(join(options.rootDir, "licence.enc"), "utf8").catch(() => null);
    if (sealed?.trim()) {
      return { state: "invalid", tier: null, accounts: null, expiresAt: null, reason: "unreadable" };
    }
    return { state: "none", tier: null, accounts: null, expiresAt: null, reason: null };
  }
  const now = (options.now ?? Date.now)();
  return infoFromVerdict(evaluateCode(code, options.publicKeyHex ?? LICENCE_PUBLIC_KEY_HEX, now));
}

/** The canonical stored shape, as `lisensi.py` issues it: `CRM-<tier>-<blocks of four>`. */
function canonicalLicenceCode(code: string): string | null {
  const clean = code.replace(/[\s-]/gu, "").toUpperCase();
  const match = /^CRM([ABCU])([A-Z2-9]+)$/u.exec(clean);
  if (!match) return null;
  const blocks = (match[2] ?? "").match(/.{1,4}/gu) ?? [];
  return `CRM-${match[1]}-${blocks.join("-")}`;
}

/**
 * Saves a code typed on the licence screen. The code is checked locally in
 * full, format, revocation, signature, and expiry, before anything is
 * written, so a wrong or expired code never replaces a licence that still
 * works. A valid code is sealed with the same secure store cipher and the
 * same `licence.enc` path as provisioning. When the cipher cannot persist,
 * the save is refused with `storage` and nothing is written in plain text.
 * The owner needs no code, so a save for the owner is a no op. The typed
 * code never enters the outcome, a log, or an error.
 */
export async function saveCrmLicenceCode(
  options: CrmLicenceGateOptions & { code: string },
): Promise<CrmLicenceSaveOutcome> {
  const current = await readCrmLicenceStatus(options);
  if (current.state === "owner") return { saved: false, refusal: null, status: current };
  const canonical = canonicalLicenceCode(options.code);
  if (!canonical) return { saved: false, refusal: "format", status: current };
  const now = (options.now ?? Date.now)();
  const verdict = evaluateCode(canonical, options.publicKeyHex ?? LICENCE_PUBLIC_KEY_HEX, now);
  if (verdict.kind === "invalid") return { saved: false, refusal: verdict.reason, status: current };
  if (verdict.kind === "expired") return { saved: false, refusal: "expired", status: current };
  if (!options.cipher || !(await sealLicenceCode(options.rootDir, canonical, options.cipher))) {
    return { saved: false, refusal: "storage", status: current };
  }
  return { saved: true, refusal: null, status: await readCrmLicenceStatus(options) };
}

/** The shared core data folder: one folder for standalone and plugin. */
export function crmCoreDataDir(): string {
  if (process.env.CRM_STUDIO_DATA) return process.env.CRM_STUDIO_DATA;
  if (process.platform === "darwin") {
    return join(homedir(), "Library", "Application Support", "CRM Studio");
  }
  if (process.platform === "win32") {
    return join(process.env.APPDATA ?? join(homedir(), "AppData", "Roaming"), "CRM Studio");
  }
  return join(homedir(), ".local", "share", "crm-studio");
}

interface CoreEntitlementClaims {
  kind?: string;
  email?: string;
  licenceId?: string;
  tier?: string;
  channel?: string;
  deviceId?: string | null;
  validUntil?: number;
  leaseUntil?: number;
  iat?: number;
  jti?: string;
}

const CORE_TIER: Record<string, CrmLicenceTier> = { basic: "C", business: "B", premium: "A" };
const CORE_GRACE_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * A signed entitlement token from the shared core (bank transfer verified by
 * the admin, then issued by the authority key). The signature is checked
 * against the same embedded public key; local state alone proves nothing.
 * Email must match the signed in account, and the 7 day grace applies.
 */
async function checkCoreEntitlement(options: CrmLicenceGateOptions, now: number): Promise<CrmLicenceVerdict | null> {
  try {
    const raw = await readFile(join(options.coreDataDir ?? crmCoreDataDir(), "core-state.json"), "utf8");
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    const state: { token?: unknown; deviceId?: unknown } = parsed;
    if (!state.token || typeof state.token !== "object") return null;
    const token: { claims?: unknown; signature?: unknown } = state.token;
    if (!token.claims || typeof token.claims !== "object" || typeof token.signature !== "string") {
      return null;
    }
    const claims: CoreEntitlementClaims = token.claims;
    const signature = token.signature;
    const ordered = Object.fromEntries(Object.entries(claims).sort(([a], [b]) => a.localeCompare(b)));
    const der = Buffer.concat([
      Buffer.from("302a300506032b6570032100", "hex"),
      Buffer.from(options.publicKeyHex ?? LICENCE_PUBLIC_KEY_HEX, "hex"),
    ]);
    const key = createPublicKey({ key: der, format: "der", type: "spki" });
    const valid = verify(null, Buffer.from(JSON.stringify(ordered), "utf8"), key, Buffer.from(signature, "base64url"));
    if (!valid) return { allowed: false, refusal: "forged" };
    const email = options.accountEmail()?.normalize("NFKC").trim().toLowerCase();
    if (!email || String(claims.email ?? "").toLowerCase() !== email) return null;
    if (claims.deviceId && state.deviceId && claims.deviceId !== state.deviceId) return null;
    const validUntil = Number(claims.validUntil);
    if (!Number.isFinite(validUntil)) return null;
    if (now > validUntil + CORE_GRACE_MS) return { allowed: false, refusal: "expired" };
    return {
      allowed: true,
      via: "licence",
      tier: CORE_TIER[String(claims.tier)] ?? "C",
      expiresAt: validUntil,
    };
  } catch {
    return null;
  }
}

/**
 * The gate itself. Owner first, then the shared core entitlement token,
 * then the stored code: format, revocation, signature, expiry. It starts
 * nothing and returns no secret.
 */
export async function checkCrmLicence(options: CrmLicenceGateOptions): Promise<CrmLicenceVerdict> {
  if (isOwner(options)) {
    return { allowed: true, via: "owner", tier: "UNIVERSAL", expiresAt: null };
  }
  const nowMs = (options.now ?? Date.now)();
  const core = await checkCoreEntitlement(options, nowMs);
  if (core?.allowed) return core;
  const code = await readStoredLicenceCode(options.rootDir, options.cipher);
  if (!code) return core ?? { allowed: false, refusal: "missing" };
  const now = (options.now ?? Date.now)();
  const verdict = evaluateCode(code, options.publicKeyHex ?? LICENCE_PUBLIC_KEY_HEX, now);
  if (verdict.kind === "invalid") return { allowed: false, refusal: verdict.reason };
  if (verdict.kind === "expired") return { allowed: false, refusal: "expired" };
  return { allowed: true, via: "licence", tier: verdict.parsed.tier, expiresAt: verdict.parsed.expiresAt };
}
