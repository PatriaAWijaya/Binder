// The payment dashboard owner gate. Pure and fail closed.
//
// Order is fixed: owner email configuration, fresh session validation,
// exact owner email match, verified email claim. Every exception
// refuses. The result is a plain allowed flag or a plain reason code.
// The owner email never leaves this module in a result, and the licence
// owner account name plays no part here.
//
// The verified claim rule: a present claim that is not exactly true
// refuses. A missing claim is accepted, because sign in only happens
// through a code sent to that email or a company provider that refuses
// an unverified email, so a fresh session the account service just
// validated proves control of the email. That accepted risk is recorded
// here on purpose. CRM_REQUIRE_EMAIL_VERIFIED_CLAIM=1 closes it: a
// missing claim then refuses too, for when the account service in
// production sends the claim on every user.

import { createHash, timingSafeEqual } from "node:crypto";
import type { CrmPaymentGateReason } from "@openbot/contracts/ipc";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";

/**
 * One fresh session as the account service stated it. The claim stays
 * raw: a present value that is not a boolean reaches the gate as it is,
 * so the gate refuses it with email_unverified instead of a decoder
 * error hiding the reason.
 */
export interface CrmPaymentSession {
  id: string;
  email: string;
  emailVerified?: unknown;
}

export type CrmPaymentGateResult = { allowed: true } | { allowed: false; reason: CrmPaymentGateReason };

export interface CrmPaymentGateOptions {
  /**
   * Environment read fresh on every call. CRM_OWNER_EMAIL unset means
   * the built in owner email. Set but empty, blank, or not email shaped
   * refuses as not_configured and never falls back to the built in one.
   */
  env: Record<string, string | undefined>;
  /** Validates the current session against the account service. */
  validateSession: () => Promise<CrmPaymentSession | null>;
  /** Session validation bound. A timeout refuses. */
  timeoutMs?: number;
}

const DEFAULT_OWNER_EMAIL = "wijaya.patria@gmail.com";
const DEFAULT_TIMEOUT_MS = 5_000;
const MAX_EMAIL_LENGTH = 254;
const MAX_LOCAL_LENGTH = 64;
const MAX_DOMAIN_LENGTH = 253;

/** Trim and lowercase only. Dots and plus tags are never folded. */
function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

/** The owner configuration shape: one at sign, no space, no comma. */
function isEmailShaped(value: string): boolean {
  if (value.length === 0 || value.length > MAX_EMAIL_LENGTH) return false;
  if (/[\s,]/u.test(value)) return false;
  const at = value.indexOf("@");
  if (at < 0 || at !== value.lastIndexOf("@")) return false;
  const local = value.slice(0, at);
  const domain = value.slice(at + 1);
  if (local.length === 0 || local.length > MAX_LOCAL_LENGTH) return false;
  if (domain.length === 0 || domain.length > MAX_DOMAIN_LENGTH) return false;
  return true;
}

function sameEmail(left: string, right: string): boolean {
  const a = createHash("sha256").update(left, "utf8").digest();
  const b = createHash("sha256").update(right, "utf8").digest();
  return timingSafeEqual(a, b);
}

/**
 * The raw session decoder for the account service user. It reads id,
 * email, and the verified claim with no coercion. A claim that is
 * present keeps its raw value, boolean or not. A missing claim stays
 * missing. A malformed user decodes to null, which the gate refuses.
 * The ordinary profile decoder stays strict instead: a present claim
 * that is not a boolean is a decode error there.
 */
export function decodeCrmPaymentSession(value: unknown): CrmPaymentSession | null {
  if (!isDynamicRecord(value)) return null;
  if (typeof value.id !== "string" || value.id.trim() === "") return null;
  if (typeof value.email !== "string" || value.email.trim() === "") return null;
  const session: CrmPaymentSession = { id: value.id, email: value.email };
  if ("emailVerified" in value) session.emailVerified = value.emailVerified;
  return session;
}

async function validateWithTimeout(
  validateSession: () => Promise<CrmPaymentSession | null>,
  timeoutMs: number,
): Promise<CrmPaymentSession | null> {
  let timer: ReturnType<typeof setTimeout> | null = null;
  try {
    return await Promise.race([
      validateSession(),
      new Promise<null>((resolve) => {
        timer = setTimeout(() => resolve(null), timeoutMs);
        timer.unref?.();
      }),
    ]);
  } finally {
    if (timer !== null) clearTimeout(timer);
  }
}

/** Runs the full gate. No memo, no open flag, no exception escapes. */
export async function checkCrmPaymentGate(options: CrmPaymentGateOptions): Promise<CrmPaymentGateResult> {
  try {
    const configured = options.env.CRM_OWNER_EMAIL;
    const ownerEmail = configured === undefined ? DEFAULT_OWNER_EMAIL : normalizeEmail(configured);
    if (!isEmailShaped(ownerEmail)) return { allowed: false, reason: "not_configured" };

    const session = await validateWithTimeout(options.validateSession, options.timeoutMs ?? DEFAULT_TIMEOUT_MS);
    if (!isDynamicRecord(session)) return { allowed: false, reason: "session_invalid" };
    if (typeof session.id !== "string" || session.id.trim() === "") {
      return { allowed: false, reason: "session_invalid" };
    }
    if (typeof session.email !== "string" || session.email.trim() === "") {
      return { allowed: false, reason: "session_invalid" };
    }

    if (!sameEmail(normalizeEmail(session.email), ownerEmail)) {
      return { allowed: false, reason: "not_owner" };
    }

    if ("emailVerified" in session) {
      if (session.emailVerified !== true) return { allowed: false, reason: "email_unverified" };
    } else if (options.env.CRM_REQUIRE_EMAIL_VERIFIED_CLAIM === "1") {
      return { allowed: false, reason: "email_unverified" };
    }

    return { allowed: true };
  } catch {
    return { allowed: false, reason: "session_invalid" };
  }
}
