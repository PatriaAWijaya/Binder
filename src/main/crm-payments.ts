// The payment application read model for the BINDER main process.
//
// Trust rules:
// - The caller runs the owner gate first, on every call. This file only
//   reads rows after the gate allowed the call.
// - SQL text is fixed here and names an allowlist of columns. No bank
//   account data, no licence code, and no proof file exists in the
//   table, and none can cross.
// - Reads go through the version 1 database gateway with the read scope
//   token, the same path as the Studio data. This file never sees it.
// - Each database value is checked and clipped before it crosses.

import type { CrmPaymentApplication, CrmPaymentApplicationStatus } from "@openbot/contracts/ipc";
import { type DynamicRecord, isOneOf } from "@openbot/contracts/runtime-values";
import type { CrmStudioQuery } from "./crm-studio-data";

const MAX_REF = 64;
const MAX_TIER = 60;
const MAX_KONTAK = 320;
const MAX_PESAN = 4000;
const MAX_TIME = 64;

const STATUSES: readonly CrmPaymentApplicationStatus[] = ["menunggu", "terverifikasi", "ditolak"];

const SQL_PAYMENT_APPLICATIONS = `
  SELECT ref, tier, kontak, pesan, status,
    created_at::text AS created_at,
    decided_at::text AS decided_at
  FROM pengajuan_pembayaran
  ORDER BY created_at DESC, id DESC
  LIMIT 200`;

function textValue(value: unknown, max: number, label: string): string {
  if (typeof value !== "string" || value.length > max) {
    throw new Error(`Invalid payment application ${label}.`);
  }
  return value;
}

function nullableTextValue(value: unknown, max: number, label: string): string | null {
  if (value === null || value === undefined) return null;
  return textValue(value, max, label);
}

/** One database time as an ISO string, or a refusal to cross. */
function timeValue(value: unknown, label: string): string {
  const raw = textValue(value, MAX_TIME, label);
  const parsed = new Date(raw.replace(" ", "T").replace(/([+-]\d{2})$/u, "$1:00"));
  if (Number.isNaN(parsed.getTime())) throw new Error(`Invalid payment application ${label}.`);
  return parsed.toISOString();
}

function nullableTimeValue(value: unknown, label: string): string | null {
  if (value === null || value === undefined) return null;
  return timeValue(value, label);
}

function toApplication(row: DynamicRecord): CrmPaymentApplication {
  const status = row.status;
  if (!isOneOf(STATUSES, status)) {
    throw new Error("Invalid payment application status.");
  }
  return {
    ref: textValue(row.ref, MAX_REF, "ref"),
    tier: textValue(row.tier, MAX_TIER, "tier"),
    kontak: textValue(row.kontak, MAX_KONTAK, "kontak"),
    pesan: nullableTextValue(row.pesan, MAX_PESAN, "pesan"),
    status,
    createdAt: timeValue(row.created_at, "created_at"),
    decidedAt: nullableTimeValue(row.decided_at, "decided_at"),
  };
}

/** The newest 200 payment applications. A bad row refuses the list. */
export async function readCrmPaymentApplications(query: CrmStudioQuery): Promise<CrmPaymentApplication[]> {
  const rows = await query(SQL_PAYMENT_APPLICATIONS, []);
  return rows.map(toApplication);
}
