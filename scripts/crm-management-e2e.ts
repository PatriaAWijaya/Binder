// CRM Studio Manager proof: owner-only gate, core projection into
// Customers and Payments, idempotent sync, status following the core, and
// the standalone connection status. Synthetic data only.
// Run: `bun scripts/crm-management-e2e.ts` (loop it 3x before bundling).

import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Effect } from "effect";
import { createCrm } from "../src/backend/crm/crm";
import type { CrmStudioCoreState } from "../src/backend/crm/crm-studio-projection";
import { OpenBotDatabase } from "../src/backend/openbot-database";
import {
  crmManagementAllowed,
  crmManagementAllowedFresh,
  crmManagementMemberAllowed,
} from "../src/main/crm-management";
import { CrmStudioConnection } from "../src/main/crm-studio-connection";

let passed = 0;
const check = (name: string, condition: boolean) => {
  assert.ok(condition, name);
  passed += 1;
  process.stdout.write(`ok ${passed} - ${name}\n`);
};

const root = await mkdtemp(join(tmpdir(), "crm-management-"));
try {
  // Owner gate: verified owner only.
  check(
    "owner verified allowed",
    crmManagementAllowed({ email: () => "wijaya.patria@gmail.com", emailVerified: () => true }),
  );
  check(
    "owner unverified refused",
    !crmManagementAllowed({ email: () => "wijaya.patria@gmail.com", emailVerified: () => false }),
  );
  check("non-owner refused", !crmManagementAllowed({ email: () => "other@example.com", emailVerified: () => true }));
  check("signed out refused", !crmManagementAllowed({ email: () => null, emailVerified: () => true }));
  check(
    "plus-tag owner refused",
    !crmManagementAllowed({ email: () => "wijaya.patria+test@gmail.com", emailVerified: () => true }),
  );
  // Fresh /v1/me gate: explicit verified claim in the fresh answer only.
  const freshOwner = {
    email: () => "wijaya.patria@gmail.com",
    emailVerified: () => true,
    verifyFresh: async () => ({ email: "wijaya.patria@gmail.com", emailVerified: true }),
  };
  check("fresh owner verified allowed", await crmManagementAllowedFresh(freshOwner));
  check(
    "fresh owner unverified refused",
    !(await crmManagementAllowedFresh({
      ...freshOwner,
      verifyFresh: async () => ({ email: "wijaya.patria@gmail.com", emailVerified: false }),
    })),
  );
  // Missing claim on a fresh validated session: sign-in only happens
  // through a code sent to that email, so control is proved. Explicit
  // false above still refuses.
  check(
    "fresh missing claim allowed",
    await crmManagementAllowedFresh({ ...freshOwner, verifyFresh: async () => ({ email: "wijaya.patria@gmail.com" }) }),
  );
  check(
    "cached missing claim menu visible",
    crmManagementAllowed({ email: () => "wijaya.patria@gmail.com", emailVerified: () => undefined }),
  );
  check("fresh failure refused", !(await crmManagementAllowedFresh({ ...freshOwner, verifyFresh: async () => null })));
  check(
    "no fresh proof refused",
    !(await crmManagementAllowedFresh({ email: () => "wijaya.patria@gmail.com", emailVerified: () => true })),
  );
  check(
    "fresh non-owner refused",
    !(await crmManagementAllowedFresh({
      ...freshOwner,
      verifyFresh: async () => ({ email: "other@example.com", emailVerified: true }),
    })),
  );
  // Team member: no verified flag on the record, host fresh proof required.
  check(
    "team member owner + host fresh allowed",
    await crmManagementMemberAllowed("wijaya.patria@gmail.com", freshOwner),
  );
  check("team member owner without host proof refused", !(await crmManagementMemberAllowed("wijaya.patria@gmail.com")));
  check("team member non-owner refused", !(await crmManagementMemberAllowed("admin@example.com", freshOwner)));
  check("team member no email refused", !(await crmManagementMemberAllowed(null, freshOwner)));
  check("team password owner allowed with host fresh", await crmManagementMemberAllowed(null, freshOwner, "owner"));
  check("team admin without email refused", !(await crmManagementMemberAllowed(null, freshOwner, "admin")));

  const now = Date.now();
  let state: CrmStudioCoreState = {
    accounts: {
      "buyer@example.com": {
        email: "buyer@example.com",
        verifiedAt: now - 1000,
        createdAt: now - 2000,
        suspendedAt: now - 500,
      },
      "lead@example.com": { email: "lead@example.com", verifiedAt: null, createdAt: now - 3000 },
    },
    orders: {
      "order-1": {
        id: "order-1",
        email: "buyer@example.com",
        tier: "business",
        channel: "whatsapp",
        baseIdr: 1_000_000,
        totalIdr: 1_000_123,
        state: "proof_submitted",
        createdAt: now - 1500,
        expiresAt: now + 86_400_000,
        invoice: null,
      },
    },
    activations: [],
    deviceMoves: [],
    deviceId: "device-1",
    channelAccounts: { whatsapp: 3, telegram: 1 },
    token: null,
  };

  let allowed = true;
  const database = new OpenBotDatabase(join(root, "user-data"));
  await Effect.runPromise(database.initialize());
  const crm = await Effect.runPromise(
    createCrm({
      database,
      changed: () => undefined,
      settings: { get: () => ({ enabled: true }), set: (settings) => Effect.succeed(settings) },
      managementAllowed: async () => allowed,
      managementVisible: () => allowed,
      studioCoreState: async () => state,
    }),
  );
  const run = <A, E>(effect: Effect.Effect<A, E>) => Effect.runPromise(effect);
  const refused = async <A, E>(effect: Effect.Effect<A, E>) => {
    const exit = await Effect.runPromiseExit(effect);
    return exit._tag === "Failure";
  };

  const customers = await run(crm.customers({}));
  check("owner sees projected customers", customers.customers.length === 2);
  const buyer = customers.customers.find((row) => row.contactEmail === "buyer@example.com");
  check("buyer notes carry proof state", !!buyer && buyer.notes.includes("bukti terkirim"));
  check("buyer notes carry suspend", !!buyer && buyer.notes.includes("Status akun: suspend sejak"));
  check(
    "buyer notes carry channel limits",
    !!buyer && buyer.notes.includes("Premium 10 per tab") && buyer.notes.includes("whatsapp 3"),
  );
  check("buyer currency IDR transfer", buyer?.currency === "IDR" && buyer?.method === "transfer");
  const payments = await run(crm.payments({ state: "open" }));
  check(
    "owner sees projected payment",
    payments.payments.length === 1 && payments.payments[0]?.amountMinor === 1_000_123,
  );
  check("unpaid order has no paidAt", payments.payments[0]?.paidAt === null);

  // Idempotent: second read changes no ids or counts.
  const again = await run(crm.customers({}));
  check("projection idempotent", again.customers.length === 2 && again.customers[0]?.id === customers.customers[0]?.id);

  // Core status change flows through: verified + invoice + activation.
  state = {
    ...state,
    orders: {
      "order-1": {
        id: "order-1",
        email: "buyer@example.com",
        tier: "business",
        channel: "whatsapp",
        baseIdr: 1_000_000,
        totalIdr: 1_000_123,
        createdAt: now - 1500,
        expiresAt: now + 86_400_000,
        state: "activated",
        verifiedAt: now,
        invoice: { invoiceId: "INV-2026-0001", issuedAt: now },
      },
    },
    token: {
      claims: {
        email: "buyer@example.com",
        tier: "business",
        channel: "whatsapp",
        validUntil: now + 365 * 86_400_000,
      },
    },
  };
  const after = await run(crm.customers({}));
  const buyerAfter = after.customers.find((row) => row.contactEmail === "buyer@example.com");
  check("status syncs to customer", buyerAfter?.statusId === "customer");
  check(
    "notes carry invoice and licence",
    !!buyerAfter && buyerAfter.notes.includes("INV-2026-0001") && buyerAfter.notes.includes("Lisensi: ditangguhkan"),
  );
  const paidAfter = await run(crm.payments({ state: "paid" }));
  check(
    "payment paid after verification",
    paidAfter.payments[0]?.paidAt !== null && (paidAfter.payments[0]?.label.includes("INV-2026-0001") ?? false),
  );

  // Projected rows are read-only for people.
  check(
    "projected customer edit refused",
    await refused(
      crm.apply(
        {
          kind: "customer-update",
          customerId: buyerAfter?.id ?? "",
          patch: { name: "Changed" },
          baseRevision: buyerAfter?.revision ?? 0,
        },
        { kind: "person", id: "owner", name: "Owner" },
      ),
    ),
  );

  // Non-owner: every operation refuses, settings read off, no data leaks.
  allowed = false;
  check("non-owner overview refused", await refused(crm.overview()));
  check("non-owner customers refused", await refused(crm.customers({})));
  check("non-owner payments refused", await refused(crm.payments({ state: "open" })));
  check("non-owner activity refused", await refused(crm.activity({ customerId: "any" })));
  check(
    "non-owner apply refused",
    await refused(crm.apply({ kind: "tag-create", label: "x" }, { kind: "person", id: "x", name: "X" })),
  );
  check("non-owner setSettings refused", await refused(crm.setSettings({ enabled: true })));
  check("non-owner agent find refused", await refused(crm.agentFind("agent-1", { query: "buyer" })));
  check(
    "non-owner agent propose refused",
    await refused(
      crm.agentPropose("agent-1", {
        change: { kind: "customer-tags", customerId: "x", tags: [] },
        reason: "x",
        threadId: null,
      }),
    ),
  );
  const settings = await run(crm.settings());
  check("non-owner settings read off", settings.enabled === false);

  await run(crm.close());
  database.close();

  // Connection status from a shared data folder without a daemon.
  const dataDir = join(root, "crm-studio-data");
  await import("node:fs/promises").then((fs) => fs.mkdir(dataDir, { recursive: true }));
  await writeFile(join(dataDir, "core-state.json"), JSON.stringify(state));
  const connection = new CrmStudioConnection({ dataDir, ownerAllowed: () => true });
  const status = await connection.status();
  check("connection owner entitlement", status.entitlement === "owner");
  check("connection daemon honest stopped", status.daemonRunning === false);
  check("connection MCP honest disconnected", status.mcpConnected === false && status.mcpPluginIds.length === 6);
  const snapshot = await connection.snapshot();
  check("snapshot carries connection", snapshot.connection?.entitlement === "owner");
  const mcp = await connection.mcpPluginsStatus();
  check("six MCP plugins listed inactive", mcp.plugins.length === 6 && mcp.totalTools === 0);

  process.stdout.write(`crm-management-e2e: ${passed}/${passed}\n`);
} finally {
  await rm(root, { recursive: true, force: true });
}
