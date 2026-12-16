// Owner account check and CRM Studio core entitlement verification (main
// process). CRM Studio runs standalone; BINDER only connects, so no licence
// code is entered or stored in BINDER any more. The entitlement token the
// standalone core holds is verified here against the embedded Ed25519
// public key before BINDER reports licence status or registers MCP tools.
// Local state alone proves nothing.

import { createHash, createPublicKey, timingSafeEqual, verify } from "node:crypto";
import { homedir } from "node:os";
import { join } from "node:path";

/** The production Ed25519 public key, as embedded in `lisensi.py`. Public by design. */
const LICENCE_PUBLIC_KEY_HEX = "fe03649a0434e715984e6ee5e8f509ec292f76a6d62ee53377b34e501003c057";

/**
 * SHA-256 hashes of the owner account emails, prefixed before hashing.
 * A packaged clean install has no environment configuration, so the
 * exemption must travel with the app; an environment override would let
 * any user name their own address as owner.
 */
const OWNER_EMAIL_HASHES: readonly string[] = [
  "5fff03e6cf85cdad9d735e6c8f5d703762168ff429cb4b680ec31f3da22f8da7",
  "5ab24c1501df878fdf2b6c74e3f611e1e4c58649137aa701283fc51c25abed71",
];

const CORE_GRACE_MS = 7 * 24 * 60 * 60 * 1000;

function ownerEmailHash(email: string): Buffer {
  return createHash("sha256").update(`binder-owner-v1:${email}`).digest();
}

/**
 * The owner account check for CRM Studio Management: exact owner email
 * (embedded hash) and not stated unverified.
 */
export function isCrmOwnerAccount(email: string | null, emailVerified: boolean): boolean {
  const normalized = email?.normalize("NFKC").trim().toLowerCase();
  if (!normalized || !emailVerified) return false;
  const hash = ownerEmailHash(normalized);
  return OWNER_EMAIL_HASHES.some((candidate) => {
    const expected = Buffer.from(candidate, "hex");
    return expected.length === hash.length && timingSafeEqual(expected, hash);
  });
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

export type CrmEntitlementState = "active" | "grace" | "expired" | "none";

/**
 * Verifies the signed entitlement token in core state for `email`: signature
 * against the embedded public key, email match, device match, then expiry
 * with the 7 day grace. Anything unverifiable reads as `none`.
 */
export interface CrmEntitlementClaims {
  email?: string;
  licenceId?: string;
  tier?: string;
  channel?: string;
  deviceId?: string | null;
  validUntil?: number;
  kind?: string;
  leaseUntil?: number;
  iat?: number;
  jti?: string;
}

export function verifyCoreEntitlement(
  state: {
    token?: { claims?: CrmEntitlementClaims; signature?: string } | null;
    deviceId?: string | null;
  } | null,
  email: string | null,
  nowMs: number,
): CrmEntitlementState {
  try {
    const token = state?.token;
    if (!token?.claims || typeof token.signature !== "string") return "none";
    const claims = token.claims;
    const ordered = Object.fromEntries(Object.entries(claims).sort(([a], [b]) => a.localeCompare(b)));
    const der = Buffer.concat([
      Buffer.from("302a300506032b6570032100", "hex"),
      Buffer.from(LICENCE_PUBLIC_KEY_HEX, "hex"),
    ]);
    const key = createPublicKey({ key: der, format: "der", type: "spki" });
    const valid = verify(
      null,
      Buffer.from(JSON.stringify(ordered), "utf8"),
      key,
      Buffer.from(token.signature, "base64url"),
    );
    if (!valid) return "none";
    const normalized = email?.normalize("NFKC").trim().toLowerCase();
    if (!normalized || String(claims.email ?? "").toLowerCase() !== normalized) return "none";
    if (claims.deviceId && state?.deviceId && claims.deviceId !== state.deviceId) return "none";
    const validUntil = Number(claims.validUntil);
    if (!Number.isFinite(validUntil)) return "none";
    if (nowMs > validUntil + CORE_GRACE_MS) return "expired";
    if (nowMs > validUntil) return "grace";
    return "active";
  } catch {
    return "none";
  }
}
