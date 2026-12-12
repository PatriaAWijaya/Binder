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

import { createPublicKey, verify } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";

/** The production Ed25519 public key, as embedded in `lisensi.py`. Public by design. */
const LICENCE_PUBLIC_KEY_HEX = "fe03649a0434e715984e6ee5e8f509ec292f76a6d62ee53377b34e501003c057";

/** Revoked licence nonces, hex. Mirrors `lisensi_blocklist.py`; empty today. */
const REVOKED_NONCES: ReadonlySet<string> = new Set();

const BASE32_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const BASE32_VALUES = new Map([...BASE32_ALPHABET].map((char, index) => [char, index]));

type CrmLicenceTier = "A" | "B" | "C" | "UNIVERSAL";

type CrmLicenceRefusal = "missing" | "format" | "forged" | "revoked" | "expired";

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
   * The signed in account name or email, read at check time. The owner account
   * is exempt from the licence, as in `lisensi.py` (`CRM_OWNER_AKUN`, default
   * `patria`). A name or an email local part that matches counts, so the
   * BINDER account of the owner passes without a code.
   */
  accountName: () => string | null;
  /** Test seam: a throwaway public key, hex. Production reads the embedded key. */
  publicKeyHex?: string;
  /** Test seam: the current time in milliseconds. */
  now?: () => number;
  /** Seals the stored code in the existing secure store. */
  cipher?: CrmLicenceCipher;
}

function ownerAccount(): string {
  return (process.env.CRM_OWNER_AKUN ?? "patria").trim().toLowerCase();
}

function isOwner(account: string | null): boolean {
  if (!account) return false;
  const owner = ownerAccount();
  if (!owner) return false;
  const value = account.trim().toLowerCase();
  return value === owner || value.split("@")[0] === owner;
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

/**
 * The gate itself. Owner first, then the stored code: format, revocation,
 * signature, expiry. It starts nothing and returns no secret.
 */
export async function checkCrmLicence(options: CrmLicenceGateOptions): Promise<CrmLicenceVerdict> {
  if (isOwner(options.accountName())) {
    return { allowed: true, via: "owner", tier: "UNIVERSAL", expiresAt: null };
  }
  const code = await readStoredLicenceCode(options.rootDir, options.cipher);
  if (!code) return { allowed: false, refusal: "missing" };
  let parsed: ParsedLicence;
  try {
    parsed = parseLicenceCode(code);
  } catch {
    return { allowed: false, refusal: "format" };
  }
  if (REVOKED_NONCES.has(parsed.nonceHex)) return { allowed: false, refusal: "revoked" };
  if (!signatureValid(parsed, options.publicKeyHex ?? LICENCE_PUBLIC_KEY_HEX)) {
    return { allowed: false, refusal: "forged" };
  }
  const now = (options.now ?? Date.now)();
  if (parsed.expiresAt !== null && parsed.expiresAt < now) return { allowed: false, refusal: "expired" };
  return { allowed: true, via: "licence", tier: parsed.tier, expiresAt: parsed.expiresAt };
}
