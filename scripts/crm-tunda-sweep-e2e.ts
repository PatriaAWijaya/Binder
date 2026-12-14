// CRM 14 day Tunda sweep end to end proof. Synthetic data only.
// A Tunda lead at 13 days is untouched. Exactly 14 days and more return
// to Cold with one follow up draft. Held, blocked, and opt out leads are
// skipped and counted. The scheduled sweep runs in the runner and the
// manual press queues one more. A rerun and a restart mid sweep make no
// duplicate draft. Drafts stop at drafts and sent stays 0. Temp dirs only.
// Usage: bun scripts/crm-tunda-sweep-e2e.ts

import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createCrmDatabase } from "../plugins/crm-studio/foundation/database/src/index";
import type { CrmStudioRuntime } from "../src/main/crm-studio-runtime";
import { buildWhatsappHelpers, Checks, makeLicenceKit, makeRuntime, payloadClean, waitFor } from "./crm-e2e-shared";

const checks = new Checks();
const payloads: unknown[] = [];
const CLOCK = "2026-12-13T03:00:00.000Z"; // 10.00 WIB
const CLOCK_MS = Date.parse(CLOCK);
const DAY_MS = 24 * 3600 * 1000;

function record<T>(payload: T): T {
  payloads.push(payload);
  return payload;
}

function daysAgo(days: number): string {
  return new Date(CLOCK_MS - days * DAY_MS).toISOString();
}

async function main(): Promise<void> {
  const kit = makeLicenceKit();
  const helpers = await buildWhatsappHelpers("crm-tunda-sweep");
  const root = await mkdtemp(join(tmpdir(), "crm-tunda-sweep-"));
  let runtime: CrmStudioRuntime | null = null;
  let phone = 0;
  const leadIds = new Map<string, string>();

  const make = (): CrmStudioRuntime =>
    makeRuntime({
      rootDir: root,
      account: "owner@example.com",
      launcher: helpers.launcher,
      fake: helpers.fake,
      publicKeyHex: kit.publicKeyHex,
      crmJobRunner: {
        pollMs: 100,
        claimDelayMs: 300,
        maxPerCycle: 2,
        timeoutMs: 60000,
        staleMs: 60000,
        clockIso: CLOCK,
      },
    });

  const seedLead = async (
    key: string,
    stage: string,
    days: number,
    extras: { held?: boolean; optout?: boolean } = {},
  ): Promise<string> => {
    const seed = createCrmDatabase({ dataDir: join(root, "database"), backupDir: join(root, "backups") });
    await seed.start();
    try {
      phone += 1;
      const rows = await seed.query<{ id: string }>(
        "INSERT INTO leads (nama, telepon, kota, kategori, sumber, tertahan) " +
          "VALUES ($1, $2, 'Surabaya', 'restoran', 'maps', $3) RETURNING id::text AS id",
        [`Lead Sweep Sintetis ${key}`, `628120003${String(phone).padStart(4, "0")}`, extras.held ?? false],
      );
      const leadId = rows.rows[0]?.id ?? "";
      await seed.execute("INSERT INTO lead_stages (lead_id, kategori, updated_at) VALUES ($1::uuid, $2, $3)", [
        leadId,
        stage,
        daysAgo(days),
      ]);
      if (extras.optout) {
        await seed.execute(
          "INSERT INTO messages (lead_id, arah, isi, channel, status, intent) " +
            "VALUES ($1::uuid, 'masuk', 'STOP', 'whatsapp', 'dibalas', 'berhenti')",
          [leadId],
        );
      }
      leadIds.set(key, leadId);
      return leadId;
    } finally {
      await seed.stop();
    }
  };

  try {
    await seedLead("notdue13", "tunda", 13);
    await seedLead("exact14", "tunda", 14);
    await seedLead("due20", "tunda", 20);
    await seedLead("held", "tunda", 20, { held: true });
    await seedLead("blocked", "blokir", 20);
    await seedLead("optout", "tunda", 20, { optout: true });

    runtime = make();
    let rt = runtime;

    const inactive = record(await rt.tundaSweepStatus());
    const inactiveRun = record(await rt.runTundaSweep());
    checks.check(
      "inactive sweep empty and run refused",
      inactive.state === "inactive" && inactive.due === 0 && inactive.lastState === null && !inactiveRun.done,
      JSON.stringify({ inactive, inactiveRun }),
    );

    const act = record(await rt.activate());
    checks.check("activate active", act.state === "active", JSON.stringify(act.services));

    // 1. The scheduled sweep runs in the runner. Exactly 14 days is due.
    const scheduledDone = await waitFor(
      "scheduled sweep done",
      async () => {
        const status = record(await rt.tundaSweepStatus());
        return status.lastState === "selesai" && status.drafted === 2;
      },
      60000,
    );
    const status1 = record(await rt.tundaSweepStatus());
    const overview1 = await rt.studioOverview();
    const draftLeadIds = overview1.drafts.map((draft) => draft.leadId).sort();
    const expectedDrafts = [leadIds.get("exact14") ?? "", leadIds.get("due20") ?? ""].sort();
    checks.check(
      "scheduled sweep drafts due leads and counts skipped honestly",
      scheduledDone &&
        status1.notDue === 1 &&
        status1.due === 0 &&
        status1.drafted === 2 &&
        status1.skippedHeld === 1 &&
        status1.skippedBlocked === 1 &&
        status1.skippedOptout === 1 &&
        status1.sent === 0 &&
        overview1.funnel.cold === 2 &&
        overview1.funnel.tunda === 3 &&
        overview1.funnel.blokir === 1 &&
        JSON.stringify(draftLeadIds) === JSON.stringify(expectedDrafts),
      JSON.stringify({ status1, funnel: overview1.funnel, draftLeadIds }),
    );

    // 2. Manual press queues one sweep. A second press queues nothing.
    // The rerun drafts nothing new.
    const press1 = record(await rt.runTundaSweep());
    const press2 = record(await rt.runTundaSweep());
    const rerunDone = await waitFor(
      "manual sweep done",
      async () => {
        const status = record(await rt.tundaSweepStatus());
        return status.lastState === "selesai" && status.drafted === 0;
      },
      60000,
    );
    const overview2 = await rt.studioOverview();
    checks.check(
      "manual sweep rerun makes no duplicate draft",
      press1.done &&
        !press2.done &&
        press2.reason === "already-queued" &&
        rerunDone &&
        overview2.drafts.length === 2 &&
        overview2.funnel.cold === 2 &&
        overview2.funnel.tunda === 3,
      JSON.stringify({ press1, press2, drafts: overview2.drafts.length, funnel: overview2.funnel }),
    );

    // 3. Restart mid sweep. One due lead was already moved with its
    // draft before the stop and the sweep job is left berjalan. The
    // recovered sweep drafts only the other due lead.
    await rt.stop();
    runtime = null;
    const dueAfterRestart = await seedLead("dueAfterRestart", "tunda", 15);
    const movedBeforeStop = await seedLead("movedBeforeStop", "cold", 0);
    const seed = createCrmDatabase({ dataDir: join(root, "database"), backupDir: join(root, "backups") });
    await seed.start();
    try {
      const episodeMicros = Math.floor((CLOCK_MS - 15 * DAY_MS) * 1000);
      await seed.execute(
        "INSERT INTO messages (lead_id, arah, isi, channel, status, asal, waktu) " +
          "VALUES ($1::uuid, 'keluar', 'draf sintetis', 'whatsapp', 'draf', $2, $3)",
        [movedBeforeStop, `tunda-sweep:${movedBeforeStop}:${episodeMicros}`, CLOCK],
      );
      await seed.execute(
        "INSERT INTO scrape_jobs (job_jenis, sumber, mode, parameter, status, progres) " +
          "VALUES ('tunda-sweep', 'tunda', 'manual', $1::jsonb, 'berjalan', $2::jsonb)",
        [JSON.stringify({ origin: "studio-tunda-sweep" }), JSON.stringify({ attempts: 1, claim: "sintetis" })],
      );
    } finally {
      await seed.stop();
    }

    runtime = make();
    rt = runtime;
    const actRestart = record(await rt.activate());
    const restartDone = await waitFor(
      "recovered sweep done",
      async () => {
        const status = record(await rt.tundaSweepStatus());
        return status.lastState === "selesai" && status.drafted === 1;
      },
      60000,
    );
    const status3 = record(await rt.tundaSweepStatus());
    const overview3 = await rt.studioOverview();
    const draftIds3 = overview3.drafts.map((draft) => draft.leadId);
    checks.check(
      "restart mid sweep drafts only the rest, sent stays 0",
      actRestart.state === "active" &&
        restartDone &&
        status3.sent === 0 &&
        status3.notDue === 1 &&
        status3.skippedHeld === 1 &&
        status3.skippedBlocked === 1 &&
        status3.skippedOptout === 1 &&
        overview3.drafts.length === 4 &&
        new Set(draftIds3).size === 4 &&
        draftIds3.includes(dueAfterRestart) &&
        draftIds3.includes(movedBeforeStop) &&
        overview3.funnel.cold === 4 &&
        overview3.funnel.tunda === 3 &&
        overview3.funnel.blokir === 1,
      JSON.stringify({ status3, drafts: overview3.drafts.length, funnel: overview3.funnel }),
    );

    const serialized = JSON.stringify(payloads);
    checks.check(
      "payloads clean of root, bearer, loopback, lead names",
      payloadClean(payloads, [root]) &&
        !serialized.includes("127.0.0.1") &&
        !serialized.includes("Lead Sweep Sintetis"),
      `payloads=${payloads.length}`,
    );

    await rt.stop();
    runtime = null;
  } finally {
    if (runtime) await runtime.stop().catch(() => undefined);
    await rm(root, { recursive: true, force: true });
  }

  const failed = await checks.finish("crm-tunda-sweep-e2e");
  if (failed > 0) process.exit(1);
}

await main();
