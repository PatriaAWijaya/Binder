// CRM Studio Manager projection: CRM Studio core state is the single
// source of truth for registrants, orders, invoices and entitlement. This
// module mirrors that state into the built-in CRM tables (Customers and
// Payments) as read-only rows tagged `crm-studio:*` in `source_ref`. The
// mirror is rebuilt idempotently before every Management read, so a status
// change in the core (admin verification, activation, expiry, refund,
// device move) shows here on the next read and can never diverge: edits to
// projected rows are refused in `crm-store.ts`, and rows whose account or
// order left the core are deleted here.

import { createHash } from "node:crypto";
import { CRM_TEXT_FIELDS, type CrmCustomerText } from "@openbot/contracts/ipc";
import { databaseRow, databaseRows } from "../database/database-rows";
import { withTransaction } from "../database/sqlite-transaction";
import type { OpenBotDatabase } from "../openbot-database";
import { localCrmDate, normalizeCrmSearch } from "./crm-store";

interface CrmStudioCoreAccount {
  email: string;
  verifiedAt: number | null;
  createdAt: number;
  suspendedAt?: number | null;
}

interface CrmStudioCoreOrder {
  id: string;
  email: string;
  tier: string;
  channel: string;
  baseIdr: number;
  totalIdr: number;
  state: string;
  createdAt: number;
  expiresAt: number;
  verifiedAt?: number;
  deviceId?: string | null;
  invoice?: { invoiceId: string; issuedAt: number } | null;
}

export interface CrmStudioCoreState {
  accounts: Record<string, CrmStudioCoreAccount>;
  orders: Record<string, CrmStudioCoreOrder>;
  activations: readonly { orderId: string; result: string; at: number }[];
  deviceMoves: readonly { at: number; from: string | null; to: string }[];
  deviceId?: string | null;
  channelAccounts?: Record<string, number>;
  token?: {
    claims?: {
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
    };
    signature?: string;
  } | null;
}

const CRM_STUDIO_SOURCE_PREFIX = "crm-studio:";

const GRACE_MS = 7 * 24 * 60 * 60 * 1000;
const TERM_MS = 365 * 24 * 60 * 60 * 1000;

function projectedId(ref: string): string {
  return createHash("sha256").update(ref).digest("hex").slice(0, 32);
}

function iso(ms: number): string {
  return new Date(ms).toISOString();
}

function dateOf(ms: number): string {
  return localCrmDate(new Date(ms));
}

const ORDER_STATE_LABEL: Record<string, string> = {
  pending_payment: "menunggu transfer",
  proof_submitted: "bukti terkirim, menunggu verifikasi admin",
  verified: "terverifikasi admin, siap aktivasi",
  activated: "aktif",
  expired: "order kedaluwarsa",
  cancelled: "dibatalkan",
  rejected: "ditolak admin",
  refund_pending: "refund diajukan",
  refunded: "refund selesai",
};

const TIER_ACCOUNT_LIMIT: Record<string, number> = { basic: 1, business: 5, premium: 10 };
function entitlementLine(state: CrmStudioCoreState, email: string, nowMs: number): string {
  if (state.accounts[email]?.suspendedAt) return "Lisensi: ditangguhkan admin (suspend), menu dan runtime berhenti";
  const claims = state.token?.claims;
  if (!claims || String(claims.email ?? "").toLowerCase() !== email) return "Lisensi: belum aktif";
  const validUntil = Number(claims.validUntil);
  if (!Number.isFinite(validUntil)) return "Lisensi: belum aktif";
  const tier = claims.tier ?? "-";
  const channel = claims.channel ?? "-";
  if (nowMs > validUntil + GRACE_MS)
    return `Lisensi: kedaluwarsa (${tier}/${channel}, berakhir ${dateOf(validUntil)}, masa tenggang lewat; Database baca dan ekspor)`;
  if (nowMs > validUntil) return `Lisensi: masa tenggang (${tier}/${channel}, berakhir ${dateOf(validUntil)})`;
  return `Lisensi: aktif (${tier}/${channel}, sampai ${dateOf(validUntil)})`;
}

function customerStatus(
  account: CrmStudioCoreAccount,
  orders: readonly CrmStudioCoreOrder[],
  state: CrmStudioCoreState,
  nowMs: number,
): "customer" | "former" | "lead" {
  const claims = state.token?.claims;
  const entitled =
    claims &&
    String(claims.email ?? "").toLowerCase() === account.email &&
    Number.isFinite(Number(claims.validUntil)) &&
    nowMs <= Number(claims.validUntil) + GRACE_MS;
  if (entitled || orders.some((order) => order.state === "activated" || order.state === "verified")) return "customer";
  if (orders.length > 0 && orders.every((order) => ["refunded", "cancelled", "rejected"].includes(order.state)))
    return "former";
  return "lead";
}

function searchText(text: CrmCustomerText): string {
  return JSON.stringify(Object.fromEntries(CRM_TEXT_FIELDS.map((field) => [field, normalizeCrmSearch(text[field])])));
}

/**
 * Rebuilds the projected rows from core state. Idempotent: running it twice
 * with the same state changes nothing the second time (same ids, numbers and
 * values). Returns how many customers and payments the projection holds.
 */
export function syncCrmStudioProjection(
  database: OpenBotDatabase,
  state: CrmStudioCoreState,
  now: Date,
): { customers: number; payments: number } {
  const db = database.connection;
  const nowMs = now.getTime();
  const nowIso = now.toISOString();
  return withTransaction(db, () => {
    const nextNumber = (name: "customer" | "payment"): number => {
      const row = databaseRow(
        db
          .prepare(
            `INSERT INTO crm_counters (name, value) VALUES (?, 1)
             ON CONFLICT(name) DO UPDATE SET value = value + 1 RETURNING value`,
          )
          .get(name),
      );
      return Number(row?.value ?? 1);
    };

    const ordersByEmail = new Map<string, CrmStudioCoreOrder[]>();
    for (const order of Object.values(state.orders)) {
      const list = ordersByEmail.get(order.email) ?? [];
      list.push(order);
      ordersByEmail.set(order.email, list);
    }
    // An order whose account record is missing still gets a customer row.
    const accounts = new Map<string, CrmStudioCoreAccount>();
    for (const account of Object.values(state.accounts)) accounts.set(account.email, account);
    for (const order of Object.values(state.orders)) {
      if (!accounts.has(order.email))
        accounts.set(order.email, { email: order.email, verifiedAt: null, createdAt: order.createdAt });
    }

    const keptCustomerRefs = new Set<string>();
    const keptPaymentRefs = new Set<string>();
    const keptPlanRefs = new Set<string>();
    let paymentCount = 0;

    for (const account of [...accounts.values()].sort((a, b) => a.createdAt - b.createdAt)) {
      const orders = (ordersByEmail.get(account.email) ?? []).sort((a, b) => a.createdAt - b.createdAt);
      const ref = `${CRM_STUDIO_SOURCE_PREFIX}account:${account.email}`;
      keptCustomerRefs.add(ref);
      const customerId = projectedId(ref);
      const notes = [
        "Pendaftar CRM Studio (proyeksi baca dari core CRM Studio).",
        account.verifiedAt ? `Email terverifikasi ${dateOf(account.verifiedAt)}.` : "Email belum terverifikasi.",
        entitlementLine(state, account.email, nowMs),
        account.suspendedAt
          ? `Status akun: suspend sejak ${dateOf(account.suspendedAt)}.`
          : "Status akun: tidak ditangguhkan.",
        `Batas akun channel: Basic 1, Business 5, Premium 10 per tab. Terdaftar sekarang: ${
          Object.entries(state.channelAccounts ?? {})
            .map(([channel, count]) => `${channel} ${count}`)
            .join(", ") || "belum ada"
        }.`,
        `Perangkat: ${state.deviceId ?? "-"}; pindah perangkat tercatat ${state.deviceMoves.length}x.`,
        ...orders.map(
          (order) =>
            `Order ${order.id.slice(0, 8)} ${order.tier}/${order.channel}: ${ORDER_STATE_LABEL[order.state] ?? order.state}` +
            (order.invoice ? `, invoice ${order.invoice.invoiceId}` : "") +
            `.`,
        ),
      ]
        .join("\n")
        .slice(0, 4000);
      const text: CrmCustomerText = {
        name: account.email.slice(0, 200),
        contactName: "",
        contactEmail: account.email.slice(0, 500),
        phone: "",
        billingEmail: account.email.slice(0, 500),
        domain: "",
        taxId: "",
        address: "",
        stripeCustomerId: "",
        notes,
      };
      const statusId = customerStatus(account, orders, state, nowMs);
      const existing = databaseRow(
        db.prepare("SELECT customer_id, number FROM crm_customers WHERE source_ref = ?").get(ref),
      );
      if (existing) {
        db.prepare(
          `UPDATE crm_customers SET name = ?, status_id = ?, method = 'transfer', currency = 'IDR',
             contact_email = ?, billing_email = ?, notes = ?, search_text = ?, updated_at = ?
           WHERE source_ref = ?`,
        ).run(text.name, statusId, text.contactEmail, text.billingEmail, text.notes, searchText(text), nowIso, ref);
      } else {
        db.prepare(
          `INSERT INTO crm_customers (customer_id, number, name, status_id, owner_agent_id, method, currency,
             contact_name, contact_email, phone, billing_email, domain, tax_id, address, stripe_customer_id,
             notes, search_text, source_id, source_ref, created_at, updated_at, revision)
           VALUES (?, ?, ?, ?, NULL, 'transfer', 'IDR', '', ?, '', ?, '', '', '', '', ?, ?, NULL, ?, ?, ?, 1)`,
        ).run(
          customerId,
          nextNumber("customer"),
          text.name,
          statusId,
          text.contactEmail,
          text.billingEmail,
          text.notes,
          searchText(text),
          ref,
          iso(account.createdAt),
          nowIso,
        );
      }

      for (const order of orders) {
        const planRef = `${CRM_STUDIO_SOURCE_PREFIX}plan:${order.id}`;
        keptPlanRefs.add(planRef);
        const planId = projectedId(planRef);
        const startsOn = dateOf(order.verifiedAt ?? order.createdAt);
        const endsOn = order.state === "activated" && order.verifiedAt ? dateOf(order.verifiedAt + TERM_MS) : null;
        const planName =
          `CRM Studio ${order.tier} (${order.channel}, maks ${TIER_ACCOUNT_LIMIT[order.tier] ?? "-"} akun/tab)`.slice(
            0,
            80,
          );
        const existingPlan = databaseRow(db.prepare("SELECT plan_id FROM crm_plans WHERE source_ref = ?").get(planRef));
        if (existingPlan) {
          db.prepare(
            "UPDATE crm_plans SET name = ?, amount_minor = ?, every = 'year', starts_on = ?, ends_on = ?, updated_at = ? WHERE source_ref = ?",
          ).run(planName, order.baseIdr, startsOn, endsOn, nowIso, planRef);
        } else {
          db.prepare(
            `INSERT INTO crm_plans (plan_id, customer_id, name, amount_minor, every, starts_on, ends_on,
               source_id, source_ref, created_at, updated_at)
             VALUES (?, ?, ?, ?, 'year', ?, ?, NULL, ?, ?, ?)`,
          ).run(planId, customerId, planName, order.baseIdr, startsOn, endsOn, planRef, iso(order.createdAt), nowIso);
        }

        const paymentRef = `${CRM_STUDIO_SOURCE_PREFIX}order:${order.id}`;
        keptPaymentRefs.add(paymentRef);
        paymentCount += 1;
        const paid = order.state === "verified" || order.state === "activated" || order.state === "refund_pending";
        const paidAt = paid ? iso(order.verifiedAt ?? order.createdAt) : null;
        const label = (
          order.invoice
            ? `${order.invoice.invoiceId} · ${ORDER_STATE_LABEL[order.state] ?? order.state}`
            : `Order ${order.tier}/${order.channel} · ${ORDER_STATE_LABEL[order.state] ?? order.state}`
        ).slice(0, 80);
        const existingPayment = databaseRow(
          db.prepare("SELECT payment_id FROM crm_payments WHERE source_ref = ?").get(paymentRef),
        );
        if (existingPayment) {
          db.prepare(
            `UPDATE crm_payments SET plan_id = ?, label = ?, amount_minor = ?, due_on = ?, paid_at = ?,
               method = 'transfer', updated_at = ? WHERE source_ref = ?`,
          ).run(planId, label, order.totalIdr, dateOf(order.expiresAt), paidAt, nowIso, paymentRef);
        } else {
          db.prepare(
            `INSERT INTO crm_payments (payment_id, number, customer_id, plan_id, label, amount_minor, due_on,
               paid_at, method, source_id, source_ref, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'transfer', NULL, ?, ?, ?)`,
          ).run(
            projectedId(paymentRef),
            nextNumber("payment"),
            customerId,
            planId,
            label,
            order.totalIdr,
            dateOf(order.expiresAt),
            paidAt,
            paymentRef,
            iso(order.createdAt),
            nowIso,
          );
        }
      }
    }

    // Core is the truth: projected rows with no core record left are removed.
    for (const table of ["crm_payments", "crm_plans", "crm_customers"] as const) {
      const kept = table === "crm_payments" ? keptPaymentRefs : table === "crm_plans" ? keptPlanRefs : keptCustomerRefs;
      const rows = databaseRows(
        db.prepare(`SELECT source_ref FROM ${table} WHERE source_ref LIKE ?`).all(`${CRM_STUDIO_SOURCE_PREFIX}%`),
      );
      for (const row of rows) {
        const ref = String(row.source_ref);
        if (!kept.has(ref)) db.prepare(`DELETE FROM ${table} WHERE source_ref = ?`).run(ref);
      }
    }

    return { customers: keptCustomerRefs.size, payments: paymentCount };
  });
}
