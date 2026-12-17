// CRM Studio Manager owner gate and core-state reader (main process).
//
// Management (the built-in Customers/Payments feature) is active only for
// the owner account with a verified email. The check reads the signed-in
// account from main-process auth state on every call; the renderer never
// supplies the email. The same module reads the CRM Studio core state file
// from the shared data folder so the backend can project registrants and
// orders into Customers and Payments. Core state stays the single truth.

import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { Option, Schema } from "effect";
import type { CrmStudioCoreState } from "../backend/crm/crm-studio-projection";
import { crmCoreDataDir, isCrmOwnerAccount } from "./crm-licence";

export interface CrmManagementAccount {
  email: () => string | null;
  /**
   * The account service claim as stated: true, false, or undefined when
   * the service omits it. Sign-in only happens through a code sent to
   * that email (or a company provider refusing unverified email), so a
   * missing claim on a validated session still proves control of the
   * email; an explicit false always refuses.
   */
  emailVerified: () => boolean | undefined;
  /**
   * Fresh `/v1/me` proof for one sensitive access. Answers the fresh
   * account facts, or null on any failure. Without it the gate refuses:
   * a cached profile is not proof.
   */
  verifyFresh?: () => Promise<{ email: string; emailVerified?: boolean } | null>;
}

/**
 * Menu visibility only: cached account facts. Owner email and not
 * stated unverified; a missing claim does not hide the menu because
 * the session itself was issued through the email code. Sensitive
 * operations must use `crmManagementAllowedFresh`.
 */
export function crmManagementAllowed(account: CrmManagementAccount): boolean {
  try {
    return isCrmOwnerAccount(account.email(), account.emailVerified() !== false);
  } catch {
    return false;
  }
}

/**
 * Sensitive-access gate: validates the session fresh against `/v1/me`
 * on every call and requires the owner email in the fresh answer. A
 * missing `emailVerified` claim in the fresh answer is accepted: the
 * fresh validated session proves control of the email because sign-in
 * only happens through a code sent to it. An explicit false refuses.
 * Fail closed on any other doubt, including a missing fresh-proof
 * function or a network failure.
 */
export async function crmManagementAllowedFresh(account: CrmManagementAccount): Promise<boolean> {
  try {
    if (!account.verifyFresh) return false;
    const fresh = await account.verifyFresh();
    if (!fresh) return false;
    return isCrmOwnerAccount(fresh.email, fresh.emailVerified !== false);
  } catch {
    return false;
  }
}

/**
 * Team API member gate. A member record carries no verified-email claim,
 * so the only provable path is: member email is the owner email AND the
 * host's own fresh `/v1/me` proof confirms the verified owner account.
 * The password owner member of a server on this computer carries no email
 * at all; that one member (role `owner`, no email) also passes when the
 * host fresh proof confirms the owner, because the desktop app holds both
 * that password and the signed-in owner session. An admin without the
 * owner email never passes. Anything else refuses; an unverifiable flag
 * is never assumed true.
 */
export async function crmManagementMemberAllowed(
  email: string | null,
  hostAccount?: CrmManagementAccount,
  role?: string,
): Promise<boolean> {
  if (!isCrmOwnerAccount(email, true) && !(email === null && role === "owner")) return false;
  if (!hostAccount) return false;
  return crmManagementAllowedFresh(hostAccount);
}

const CoreAccount = Schema.Struct({
  email: Schema.optionalKey(Schema.String),
  verifiedAt: Schema.optionalKey(Schema.NullOr(Schema.Number)),
  createdAt: Schema.optionalKey(Schema.Number),
  suspendedAt: Schema.optionalKey(Schema.NullOr(Schema.Number)),
});
const CoreOrder = Schema.Struct({
  id: Schema.optionalKey(Schema.String),
  email: Schema.optionalKey(Schema.String),
  tier: Schema.optionalKey(Schema.String),
  channel: Schema.optionalKey(Schema.String),
  baseIdr: Schema.optionalKey(Schema.Number),
  totalIdr: Schema.optionalKey(Schema.Number),
  state: Schema.optionalKey(Schema.String),
  createdAt: Schema.optionalKey(Schema.Number),
  expiresAt: Schema.optionalKey(Schema.Number),
  verifiedAt: Schema.optionalKey(Schema.Number),
  deviceId: Schema.optionalKey(Schema.NullOr(Schema.String)),
  invoice: Schema.optionalKey(Schema.NullOr(Schema.Struct({ invoiceId: Schema.String, issuedAt: Schema.Number }))),
});
const CoreState = Schema.Struct({
  accounts: Schema.optionalKey(Schema.Record(Schema.String, CoreAccount)),
  orders: Schema.optionalKey(Schema.Record(Schema.String, CoreOrder)),
  activations: Schema.optionalKey(
    Schema.Array(
      Schema.Struct({
        orderId: Schema.optionalKey(Schema.String),
        result: Schema.optionalKey(Schema.String),
        at: Schema.optionalKey(Schema.Number),
      }),
    ),
  ),
  deviceMoves: Schema.optionalKey(
    Schema.Array(
      Schema.Struct({
        at: Schema.optionalKey(Schema.Number),
        from: Schema.optionalKey(Schema.NullOr(Schema.String)),
        to: Schema.optionalKey(Schema.String),
      }),
    ),
  ),
  deviceId: Schema.optionalKey(Schema.NullOr(Schema.String)),
  token: Schema.optionalKey(
    Schema.NullOr(
      Schema.Struct({
        claims: Schema.optionalKey(
          Schema.Struct({
            email: Schema.optionalKey(Schema.String),
            licenceId: Schema.optionalKey(Schema.String),
            tier: Schema.optionalKey(Schema.String),
            channel: Schema.optionalKey(Schema.String),
            deviceId: Schema.optionalKey(Schema.NullOr(Schema.String)),
            validUntil: Schema.optionalKey(Schema.Number),
            kind: Schema.optionalKey(Schema.String),
            leaseUntil: Schema.optionalKey(Schema.Number),
            iat: Schema.optionalKey(Schema.Number),
            jti: Schema.optionalKey(Schema.String),
          }),
        ),
        signature: Schema.optionalKey(Schema.String),
      }),
    ),
  ),
});
const decodeCoreState = Schema.decodeUnknownOption(CoreState);

/**
 * Reads `core-state.json` from the shared CRM Studio data folder. Returns
 * null when the standalone core has never run here; the projection then
 * keeps whatever rows it already has instead of inventing data.
 */
export async function readCrmStudioCoreState(
  coreDataDir: string = crmCoreDataDir(),
): Promise<CrmStudioCoreState | null> {
  try {
    const decoded = decodeCoreState(JSON.parse(await readFile(join(coreDataDir, "core-state.json"), "utf8")));
    if (Option.isNone(decoded)) return null;
    const state = decoded.value;
    const accounts: CrmStudioCoreState["accounts"] = {};
    for (const [key, account] of Object.entries(state.accounts ?? {})) {
      accounts[key] = {
        email: account.email ?? key,
        verifiedAt: account.verifiedAt ?? null,
        createdAt: account.createdAt ?? 0,
        suspendedAt: account.suspendedAt ?? null,
      };
    }
    const orders: CrmStudioCoreState["orders"] = {};
    for (const [key, order] of Object.entries(state.orders ?? {})) {
      orders[key] = {
        id: order.id ?? key,
        email: order.email ?? "",
        tier: order.tier ?? "",
        channel: order.channel ?? "",
        baseIdr: order.baseIdr ?? 0,
        totalIdr: order.totalIdr ?? 0,
        state: order.state ?? "",
        createdAt: order.createdAt ?? 0,
        expiresAt: order.expiresAt ?? 0,
        verifiedAt: order.verifiedAt,
        deviceId: order.deviceId ?? null,
        invoice: order.invoice ?? null,
      };
    }
    return {
      accounts,
      orders,
      activations: (state.activations ?? []).map((entry) => ({
        orderId: entry.orderId ?? "",
        result: entry.result ?? "",
        at: entry.at ?? 0,
      })),
      deviceMoves: (state.deviceMoves ?? []).map((entry) => ({
        at: entry.at ?? 0,
        from: entry.from ?? null,
        to: entry.to ?? "",
      })),
      deviceId: state.deviceId ?? null,
      channelAccounts: await readChannelAccountCounts(coreDataDir),
      token: state.token ? { claims: state.token.claims ?? {}, signature: state.token.signature } : null,
    };
  } catch {
    return null;
  }
}

/** Counts only, never credentials: runtime-state channel account rows. */
const RuntimeChannelAccounts = Schema.Struct({
  channelAccounts: Schema.optionalKey(Schema.Record(Schema.String, Schema.Array(Schema.Unknown))),
});
const decodeRuntimeChannelAccounts = Schema.decodeUnknownOption(RuntimeChannelAccounts);
async function readChannelAccountCounts(coreDataDir: string): Promise<Record<string, number>> {
  try {
    const decoded = decodeRuntimeChannelAccounts(
      JSON.parse(await readFile(join(coreDataDir, "runtime-state.json"), "utf8")),
    );
    if (Option.isNone(decoded)) return {};
    const counts: Record<string, number> = {};
    for (const [channel, rows] of Object.entries(decoded.value.channelAccounts ?? {})) counts[channel] = rows.length;
    return counts;
  } catch {
    return {};
  }
}
