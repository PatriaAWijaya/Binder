// CRM Studio core: pure entitlement, order, and pricing logic.
// Zero dependencies. This module is new code written for the standalone +
// plugin core; it imports nothing from BINDER/OpenBot. See AUDIT-ISOLASI.md.
//
// Trust model: entitlement truth is an Ed25519-signed token issued by the
// authority (Patria, after bank-transfer verification). Local state files
// are never trusted as proof of payment. The public key below is the same
// production licence public key the plugin already embeds; it is public by
// design. The private key never enters this repository or any bundle.

import { createHash, createPublicKey, randomInt, timingSafeEqual, verify } from "node:crypto";

export const OWNER_EMAIL = "wijaya.patria@gmail.com";
export const LICENCE_PUBLIC_KEY_HEX = "fe03649a0434e715984e6ee5e8f509ec292f76a6d62ee53377b34e501003c057";

export const TIERS = Object.freeze({
  basic: { id: "basic", name: "Basic", priceIdr: 600_000, accountsPerChannel: 1 },
  business: { id: "business", name: "Business", priceIdr: 1_000_000, accountsPerChannel: 5 },
  premium: { id: "premium", name: "Premium", priceIdr: 1_500_000, accountsPerChannel: 10 },
});

export const ORDER_TTL_MS = 24 * 60 * 60 * 1000;
export const TERM_MS = 365 * 24 * 60 * 60 * 1000;
export const GRACE_MS = 7 * 24 * 60 * 60 * 1000;
export const OFFLINE_GRACE_MS = 7 * 24 * 60 * 60 * 1000;
export const LEASE_MS = 30 * 24 * 60 * 60 * 1000;
/** Owner lease: issued locally after a verified owner identity proof
 * (BINDER session or standalone owner sign-in), renewed on each proof.
 * Seven days of grace after expiry so a short offline stretch or a
 * closed BINDER does not lock the owner out mid-work. */
export const OWNER_LEASE_MS = 30 * 24 * 60 * 60 * 1000;
export const MAX_DEVICE_MOVES_PER_YEAR = 2;
export const MENUS = Object.freeze(["dashboard", "database", "campaign", "chat", "setting"]);
// PPN (VAT) treatment is not decided yet. The UI and admin must show this
// flag verbatim instead of inventing a tax rule.
export const TAX_MODE = "ppn_belum_divonis";

export function normalizeEmail(email) {
  return typeof email === "string" ? email.normalize("NFKC").trim().toLowerCase() : "";
}

export function isEmailShaped(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function isOwnerEmail(email) {
  // Exact match only: no plus-tag or dot normalization for the owner.
  return normalizeEmail(email) === OWNER_EMAIL;
}

/** Unique transfer nominal: base price + random suffix 1..999 not in use. */
export function uniqueNominal(tierId, takenTotals, rng = (max) => randomInt(1, max + 1)) {
  const tier = TIERS[tierId];
  if (!tier) throw new Error(`unknown tier ${tierId}`);
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const suffix = rng(999);
    const total = tier.priceIdr + suffix;
    if (!takenTotals.has(total)) return { baseIdr: tier.priceIdr, suffix, totalIdr: total };
  }
  throw new Error("no unique nominal available");
}

export const ORDER_STATES = Object.freeze([
  "pending_payment",
  "proof_submitted",
  "verified",
  "activated",
  "expired",
  "cancelled",
  "rejected",
  "refund_pending",
  "refunded",
]);

const ORDER_TRANSITIONS = {
  pending_payment: ["proof_submitted", "expired", "cancelled"],
  proof_submitted: ["verified", "rejected"],
  verified: ["activated", "refund_pending"],
  activated: [],
  expired: ["proof_submitted"], // admin reopen for a late payment
  cancelled: [],
  rejected: ["pending_payment"], // admin reopen, once, new 24h window
  refund_pending: ["refunded", "verified"],
  refunded: [],
};

export function canTransitionOrder(from, to) {
  return (ORDER_TRANSITIONS[from] ?? []).includes(to);
}

/** Order expiry applies only while waiting for payment, never during review. */
export function orderExpired(order, now) {
  return order.state === "pending_payment" && now > order.expiresAt;
}

/**
 * Refund rule: full refund only when activation never succeeded.
 * A failed activation attempt does not block a refund.
 */
export function refundEligible(order, activations) {
  if (order.state !== "verified") return { eligible: false, reason: "order_not_verified" };
  const succeeded = activations.some((entry) => entry.orderId === order.id && entry.result === "success");
  return succeeded ? { eligible: false, reason: "activation_already_succeeded" } : { eligible: true, reason: null };
}

export function deviceMoveAllowed(moves, now) {
  const yearAgo = now - TERM_MS;
  const recent = moves.filter((move) => move.at > yearAgo);
  return {
    allowed: recent.length < MAX_DEVICE_MOVES_PER_YEAR,
    usedThisYear: recent.length,
    maxPerYear: MAX_DEVICE_MOVES_PER_YEAR,
  };
}

function ed25519PublicKey(hex) {
  const raw = Buffer.from(hex, "hex");
  // Wrap the 32-byte raw key in the fixed Ed25519 SPKI prefix.
  const spki = Buffer.concat([Buffer.from("302a300506032b6570032100", "hex"), raw]);
  return createPublicKey({ key: spki, format: "der", type: "spki" });
}

export function canonicalTokenPayload(claims) {
  const ordered = {};
  for (const key of Object.keys(claims).sort()) ordered[key] = claims[key];
  return Buffer.from(JSON.stringify(ordered), "utf8");
}

/**
 * Verify a signed entitlement token. Returns claims or null.
 * Token shape: { claims: {...}, signature: base64url }
 */
export function verifyEntitlementToken(token, publicKeyHex = LICENCE_PUBLIC_KEY_HEX) {
  try {
    if (!token || typeof token !== "object" || !token.claims || !token.signature) return null;
    const signature = Buffer.from(String(token.signature), "base64url");
    const ok = verify(null, canonicalTokenPayload(token.claims), ed25519PublicKey(publicKeyHex), signature);
    return ok ? token.claims : null;
  } catch {
    return null;
  }
}

/**
 * Pure entitlement evaluation. Never trusts local status columns.
 * Input claims come from a verified token (or null). `verifiedEmail` is the
 * locally verified registration email; the owner path needs it to match.
 */
export function evaluateEntitlement({
  claims,
  verifiedEmail,
  deviceId,
  now,
  lastSyncAt,
  ownerLease = null,
  suspended = false,
}) {
  const locked = (state, reason) => ({
    state,
    reason,
    menus: { dashboard: false, database: false, campaign: false, chat: false, setting: false },
    database: "none",
    runtime: false, // WAHA, worker, MCP, campaign runner, chat stay off
    tier: null,
    validUntil: null,
  });

  // Owner: a locally verified owner account, or a signed owner lease
  // (signature checked by the caller) while no other account is signed
  // in. A lease never upgrades a different signed-in user to owner.
  const leaseValid =
    ownerLease &&
    ownerLease.kind === "owner" &&
    isOwnerEmail(ownerLease.email) &&
    Number.isFinite(Number(ownerLease.expiresAt)) &&
    now <= Number(ownerLease.expiresAt) + GRACE_MS &&
    (!ownerLease.deviceId || !deviceId || ownerLease.deviceId === deviceId);
  if (suspended && !isOwnerEmail(verifiedEmail)) return locked("suspended", "account_suspended");
  if (isOwnerEmail(verifiedEmail) || (leaseValid && !verifiedEmail)) {
    return {
      state: "owner",
      reason: null,
      menus: { dashboard: true, database: true, campaign: true, chat: true, setting: true },
      database: "read_write",
      runtime: true,
      tier: "premium",
      validUntil: null,
    };
  }

  if (!claims) return locked("none", "no_entitlement");
  if (claims.kind === "owner") {
    return isOwnerEmail(claims.email) && isOwnerEmail(verifiedEmail)
      ? evaluateEntitlement({ claims: null, verifiedEmail, deviceId, now, lastSyncAt })
      : locked("restricted", "owner_token_mismatch");
  }
  if (normalizeEmail(claims.email) !== normalizeEmail(verifiedEmail)) {
    return locked("restricted", "email_mismatch");
  }
  if (claims.deviceId && deviceId && claims.deviceId !== deviceId) {
    return locked("restricted", "device_mismatch");
  }

  const validUntil = Number(claims.validUntil);
  const leaseUntil = Number(claims.leaseUntil ?? validUntil);
  const readOnly = (state, reason) => ({
    state,
    reason,
    menus: { dashboard: false, database: true, campaign: false, chat: false, setting: false },
    database: "read_export",
    runtime: false,
    tier: claims.tier ?? null,
    validUntil,
  });

  // Offline grace: lease lapsed and no sync inside the offline window.
  const offlineDeadline = Math.max(leaseUntil, lastSyncAt ?? 0) + OFFLINE_GRACE_MS;
  if (now > validUntil + GRACE_MS) return readOnly("expired", "term_and_grace_over");
  if (now > offlineDeadline && now > leaseUntil) return readOnly("expired", "offline_grace_over");

  const inGrace = now > validUntil;
  const inOfflineGrace = now > leaseUntil;
  return {
    state: inGrace ? "grace" : inOfflineGrace ? "offline_grace" : "active",
    reason: inGrace ? "term_over_grace_running" : inOfflineGrace ? "lease_over_offline_grace" : null,
    menus: { dashboard: true, database: true, campaign: true, chat: true, setting: true },
    database: "read_write",
    runtime: true,
    tier: claims.tier ?? null,
    validUntil,
  };
}

export function hashSecret(value) {
  return createHash("sha256").update(String(value)).digest("hex");
}

export function safeEqualHex(a, b) {
  const left = Buffer.from(String(a), "hex");
  const right = Buffer.from(String(b), "hex");
  return left.length === right.length && left.length > 0 && timingSafeEqual(left, right);
}

export function invoiceFor(order, issuedAt) {
  return {
    invoiceId: `INV-CRM-${order.id.slice(0, 8).toUpperCase()}`,
    orderId: order.id,
    email: order.email,
    tier: order.tier,
    channel: order.channel,
    baseIdr: order.baseIdr,
    suffix: order.suffix,
    totalIdr: order.totalIdr,
    taxMode: TAX_MODE,
    taxNote: "PPN belum divonis: harga belum diputuskan termasuk pajak atau belum.",
    issuedAt,
    termMs: TERM_MS,
  };
}
