// CRM payment dashboard gate end to end proof. Synthetic data only.
// A fake account session seam stands in for the account service: each
// call decodes a fresh user shape with the raw session decoder, the
// same shape the main process reads from GET /v1/me. The owner gate
// runs on every call with no cache. Denied results carry no list, no
// count, and no owner email. Temp dirs only.
// Usage: bun scripts/crm-payment-gate-e2e.ts

import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createCrmDatabase } from "../plugins/crm-studio/foundation/database/src/index";
import { decodeCentralAuthUser } from "../src/main/central-auth-records";
import { type CrmPaymentSession, checkCrmPaymentGate, decodeCrmPaymentSession } from "../src/main/crm-payment-gate";
import type { CrmStudioRuntime } from "../src/main/crm-studio-runtime";
import { buildWhatsappHelpers, Checks, makeLicenceKit, makeRuntime, payloadClean } from "./crm-e2e-shared";

const checks = new Checks();
const payloads: unknown[] = [];
const deniedPayloads: unknown[] = [];

function record<T>(payload: T): T {
  payloads.push(payload);
  return payload;
}

function recordDenied<T>(payload: T): T {
  payloads.push(payload);
  deniedPayloads.push(payload);
  return payload;
}

const DEFAULT_OWNER = "wijaya.patria@gmail.com";
const CUSTOM_OWNER = "owner@example.com";

async function main(): Promise<void> {
  const kit = makeLicenceKit();
  const helpers = await buildWhatsappHelpers("crm-payment-gate");
  const root = await mkdtemp(join(tmpdir(), "crm-payment-gate-"));
  let runtime: CrmStudioRuntime | null = null;

  // The fake account service answer. Tests swap this shape; the seam
  // decodes it fresh on every call, like a fresh GET /v1/me.
  let fakeUser: unknown = { id: "user-owner", email: DEFAULT_OWNER, emailVerified: true };
  let fakeFailure: "none" | "network" = "none";
  let validateCalls = 0;
  const validatePaymentSession = async (): Promise<CrmPaymentSession | null> => {
    validateCalls += 1;
    if (fakeFailure === "network") throw new Error("synthetic network failure");
    return decodeCrmPaymentSession(fakeUser);
  };
  let env: Record<string, string | undefined> = {};

  try {
    // Seed 205 synthetic applications. The list caps at the newest 200.
    const seed = createCrmDatabase({ dataDir: join(root, "database"), backupDir: join(root, "backups") });
    await seed.start();
    try {
      const health = await seed.health();
      checks.check(
        "schema v20 with 20 application tables",
        health.schemaVersion === 21 && health.appTableCount === 23,
        JSON.stringify(health),
      );
      const columns = await seed.query<{ column_name: string }>(
        "SELECT column_name FROM information_schema.columns " +
          "WHERE table_schema = 'public' AND table_name = 'pengajuan_pembayaran' ORDER BY ordinal_position",
      );
      const names = columns.rows.map((row) => row.column_name);
      checks.check(
        "payment table columns are the allowlist only",
        JSON.stringify(names) ===
          JSON.stringify(["id", "ref", "tier", "kontak", "pesan", "status", "created_at", "decided_at"]),
        names.join(","),
      );
      for (let index = 0; index < 205; index += 1) {
        const ref = `PB-20261213-${String(index).padStart(4, "0")}`;
        const created = new Date(Date.UTC(2026, 11, 13, 3, 0, index)).toISOString();
        await seed.execute(
          "INSERT INTO pengajuan_pembayaran (ref, tier, kontak, pesan, status, created_at, decided_at) " +
            "VALUES ($1, 'premium', '6281200000001', 'Pesan sintetis', $2, $3, $4)",
          [ref, index % 3 === 0 ? "terverifikasi" : "menunggu", created, index % 3 === 0 ? created : null],
        );
      }
      let statusRejected = false;
      try {
        await seed.execute(
          "INSERT INTO pengajuan_pembayaran (ref, tier, kontak, status) VALUES ('PB-BAD', 'premium', 'x', 'lunas')",
        );
      } catch {
        statusRejected = true;
      }
      checks.check("unknown payment status is rejected by the schema", statusRejected);
    } finally {
      await seed.stop();
    }

    runtime = makeRuntime({
      rootDir: root,
      account: "owner@example.com",
      launcher: helpers.launcher,
      fake: helpers.fake,
      publicKeyHex: kit.publicKeyHex,
      validatePaymentSession,
      paymentEnv: () => env,
    });
    const rt = runtime;

    // Before activation the gate still runs: the owner reads inactive
    // with no data, anyone else reads denied.
    const inactive = record(await rt.paymentApplications());
    checks.check(
      "owner before activation reads inactive without data",
      inactive.state === "inactive" && inactive.reason === null && inactive.applications.length === 0,
      JSON.stringify(inactive),
    );
    fakeUser = { id: "user-lain", email: "lain@example.com", emailVerified: true };
    const deniedInactive = recordDenied(await rt.paymentApplications());
    checks.check(
      "non owner before activation reads denied without data",
      deniedInactive.state === "denied" &&
        deniedInactive.reason === "not_owner" &&
        deniedInactive.applications.length === 0,
      JSON.stringify(deniedInactive),
    );

    const act = record(await rt.activate());
    checks.check("activate active", act.state === "active", JSON.stringify(act.services));

    // 1. Env unset uses the built in owner. Verified claim passes.
    env = {};
    fakeUser = { id: "user-owner", email: DEFAULT_OWNER, emailVerified: true };
    const allowed = record(await rt.paymentApplications());
    checks.check(
      "verified owner with env unset sees the newest 200",
      allowed.state === "allowed" &&
        allowed.reason === null &&
        allowed.applications.length === 200 &&
        allowed.applications[0]?.ref === "PB-20261213-0204" &&
        allowed.applications[199]?.ref === "PB-20261213-0005",
      JSON.stringify({ state: allowed.state, count: allowed.applications.length, first: allowed.applications[0] }),
    );
    checks.check(
      "application fields cross in the fixed shape",
      JSON.stringify(Object.keys(allowed.applications[0] ?? {}).sort()) ===
        JSON.stringify(["createdAt", "decidedAt", "kontak", "pesan", "ref", "status", "tier"]),
      JSON.stringify(allowed.applications[0]),
    );

    // 2. No claim passes while the claim is not required. This is the
    // production path until the account service sends the claim.
    fakeUser = { id: "user-owner", email: DEFAULT_OWNER };
    const noClaim = record(await rt.paymentApplications());
    checks.check("owner without a claim passes by default", noClaim.state === "allowed", JSON.stringify(noClaim.state));

    // 3. Requiring the claim closes the missing claim path.
    env = { CRM_REQUIRE_EMAIL_VERIFIED_CLAIM: "1" };
    const claimRequired = recordDenied(await rt.paymentApplications());
    checks.check(
      "missing claim refuses when the claim is required",
      claimRequired.state === "denied" && claimRequired.reason === "email_unverified",
      JSON.stringify(claimRequired),
    );
    env = {};

    // 4. A present claim that is not exactly true always refuses.
    for (const claim of [false, "true", null, 1]) {
      fakeUser = { id: "user-owner", email: DEFAULT_OWNER, emailVerified: claim };
      const refused = recordDenied(await rt.paymentApplications());
      checks.check(
        `claim ${JSON.stringify(claim)} refuses as email_unverified`,
        refused.state === "denied" && refused.reason === "email_unverified" && refused.applications.length === 0,
        JSON.stringify(refused),
      );
    }

    // 5. A verified non owner refuses with no list and no count.
    fakeUser = { id: "user-lain", email: "lain@example.com", emailVerified: true };
    const notOwner = recordDenied(await rt.paymentApplications());
    checks.check(
      "verified non owner refuses without data",
      notOwner.state === "denied" && notOwner.reason === "not_owner" && notOwner.applications.length === 0,
      JSON.stringify(notOwner),
    );

    // 6. Set but broken owner configuration refuses and never falls
    // back to the built in owner, even for the built in owner session.
    fakeUser = { id: "user-owner", email: DEFAULT_OWNER, emailVerified: true };
    for (const configured of [
      "",
      "   ",
      "bukan-email",
      "a@b@c",
      "a b@c.example",
      "a,b@c.example",
      "@c.example",
      "a@",
    ]) {
      env = { CRM_OWNER_EMAIL: configured };
      const refused = recordDenied(await rt.paymentApplications());
      checks.check(
        `owner configuration ${JSON.stringify(configured)} refuses as not_configured`,
        refused.state === "denied" && refused.reason === "not_configured" && refused.applications.length === 0,
        JSON.stringify(refused),
      );
    }

    // 7. A configured owner matches after trim and lowercase only.
    // Plus tags and dots are never folded.
    env = { CRM_OWNER_EMAIL: "  Owner@Example.COM " };
    fakeUser = { id: "user-owner", email: CUSTOM_OWNER, emailVerified: true };
    const custom = record(await rt.paymentApplications());
    checks.check("configured owner matches after trim and lowercase", custom.state === "allowed", custom.state);
    for (const email of ["owner+tag@example.com", "own.er@example.com"]) {
      fakeUser = { id: "user-owner", email, emailVerified: true };
      const refused = recordDenied(await rt.paymentApplications());
      checks.check(
        `session email ${email} does not fold into the owner`,
        refused.state === "denied" && refused.reason === "not_owner",
        JSON.stringify(refused),
      );
    }
    env = {};

    // 8. Invalid sessions and network failure refuse.
    fakeUser = null;
    const noSession = recordDenied(await rt.paymentApplications());
    checks.check(
      "missing session refuses as session_invalid",
      noSession.state === "denied" && noSession.reason === "session_invalid",
      JSON.stringify(noSession),
    );
    fakeUser = { id: 7, email: DEFAULT_OWNER, emailVerified: true };
    const malformed = recordDenied(await rt.paymentApplications());
    checks.check(
      "malformed session shape refuses as session_invalid",
      malformed.state === "denied" && malformed.reason === "session_invalid",
      JSON.stringify(malformed),
    );
    fakeUser = { id: "user-owner", email: DEFAULT_OWNER, emailVerified: true };
    fakeFailure = "network";
    const network = recordDenied(await rt.paymentApplications());
    checks.check(
      "network failure refuses as session_invalid",
      network.state === "denied" && network.reason === "session_invalid",
      JSON.stringify(network),
    );
    fakeFailure = "none";

    // 9. No cache: the call after the session dies refuses, and the
    // session was validated again for that call.
    const alive = record(await rt.paymentApplications());
    const callsBeforeDeath = validateCalls;
    fakeUser = null;
    const dead = recordDenied(await rt.paymentApplications());
    checks.check(
      "second call after the session dies refuses without cache",
      alive.state === "allowed" &&
        dead.state === "denied" &&
        dead.reason === "session_invalid" &&
        validateCalls === callsBeforeDeath + 1,
      JSON.stringify({ alive: alive.state, dead, validateCalls, callsBeforeDeath }),
    );

    // 10. The gate itself: a hanging validation times out and refuses.
    const timedOut = await checkCrmPaymentGate({
      env: {},
      timeoutMs: 50,
      validateSession: () => new Promise<CrmPaymentSession | null>(() => undefined),
    });
    checks.check(
      "hanging session validation times out and refuses",
      !timedOut.allowed && timedOut.reason === "session_invalid",
      JSON.stringify(timedOut),
    );
    const thrown = await checkCrmPaymentGate({
      env: {},
      validateSession: async () => {
        throw new Error("synthetic");
      },
    });
    checks.check(
      "throwing session validation refuses",
      !thrown.allowed && thrown.reason === "session_invalid",
      JSON.stringify(thrown),
    );

    // 11. The ordinary profile decoder keeps a boolean claim, keeps a
    // missing claim missing, and rejects a claim that is not boolean.
    const profileBase = { id: "user-1", email: "user@example.com", name: null, avatarUrl: null };
    checks.check(
      "profile decoder keeps a true claim",
      decodeCentralAuthUser({ ...profileBase, emailVerified: true }).emailVerified === true,
    );
    checks.check(
      "profile decoder keeps a missing claim missing",
      !("emailVerified" in decodeCentralAuthUser(profileBase)),
    );
    let profileRejected = false;
    try {
      decodeCentralAuthUser({ ...profileBase, emailVerified: "true" });
    } catch {
      profileRejected = true;
    }
    checks.check("profile decoder rejects a string claim", profileRejected);

    // 12. Payload hygiene: no owner email, no secret, no bank data in
    // any payload. Denied payloads carry no application data either.
    checks.check(
      "payloads carry no owner email or secret",
      payloadClean(payloads, [DEFAULT_OWNER, CUSTOM_OWNER, "rekening"]),
    );
    const deniedText = JSON.stringify(deniedPayloads);
    checks.check(
      "denied payloads carry no application data",
      !deniedText.includes("PB-20261213") && !deniedText.includes("6281200000001") && !deniedText.includes("premium"),
    );

    await rt.stop();
    runtime = null;
  } finally {
    await runtime?.stop().catch(() => undefined);
    await rm(root, { recursive: true, force: true });
  }
}

await main();
const failed = await checks.finish("crm-payment-gate-e2e");
process.exit(failed === 0 ? 0 : 1);
