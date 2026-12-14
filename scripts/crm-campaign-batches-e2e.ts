// CRM campaign batches end to end proof. Synthetic data only.
// Batches run in order with the recorded batch size. The first batch waits
// for explicit approval. Later batches follow the recorded rule. The kill
// switch holds the next batches. Quiet hours hold a batch until the next
// window on an injected synthetic clock. Held, blocked, and opt out leads
// never enter a batch. Restart mid batch makes no duplicate draft or job.
// Drafts stop at drafts and sent stays 0. Temp dirs only.
// Usage: bun scripts/crm-campaign-batches-e2e.ts

import { createHash } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createCrmDatabase } from "../plugins/crm-studio/foundation/database/src/index";
import type { CrmStudioRuntime } from "../src/main/crm-studio-runtime";
import { buildWhatsappHelpers, Checks, makeLicenceKit, makeRuntime, payloadClean, waitFor } from "./crm-e2e-shared";

const checks = new Checks();
const payloads: unknown[] = [];
const OPEN_CLOCK = "2026-12-13T03:00:00.000Z"; // 10.00 WIB
const QUIET_CLOCK = "2026-12-13T15:00:00.000Z"; // 22.00 WIB
const NEXT_WINDOW_CLOCK = "2026-12-14T02:00:00.000Z"; // 09.00 WIB next day

function record<T>(payload: T): T {
  payloads.push(payload);
  return payload;
}

async function main(): Promise<void> {
  const kit = makeLicenceKit();
  const helpers = await buildWhatsappHelpers("crm-campaign-batches");
  const root = await mkdtemp(join(tmpdir(), "crm-campaign-batches-"));
  let runtime: CrmStudioRuntime | null = null;
  let phone = 0;

  const make = (clockIso: string): CrmStudioRuntime =>
    makeRuntime({
      rootDir: root,
      account: "owner@example.com",
      launcher: helpers.launcher,
      fake: helpers.fake,
      publicKeyHex: kit.publicKeyHex,
      crmJobRunner: { pollMs: 100, claimDelayMs: 300, maxPerCycle: 2, timeoutMs: 60000, staleMs: 60000, clockIso },
    });

  const seedCampaign = async (
    name: string,
    eligible: number,
    extras: { held?: number; blocked?: number; optout?: number } = {},
  ): Promise<string> => {
    const seed = createCrmDatabase({ dataDir: join(root, "database"), backupDir: join(root, "backups") });
    await seed.start();
    try {
      const segRows = await seed.query<{ id: string }>(
        "INSERT INTO segments (nama) VALUES ($1) RETURNING id::text AS id",
        [`Seg ${name}`],
      );
      const segId = segRows.rows[0]?.id ?? "";
      const campRows = await seed.query<{ id: string }>(
        "INSERT INTO campaigns (nama, segment_id) VALUES ($1, $2::uuid) RETURNING id::text AS id",
        [name, segId],
      );
      const campaignId = campRows.rows[0]?.id ?? "";
      const makeLead = async (stage: string, held: boolean, optout: boolean): Promise<void> => {
        phone += 1;
        const rows = await seed.query<{ id: string }>(
          "INSERT INTO leads (nama, telepon, kota, kategori, sumber, tertahan) " +
            "VALUES ($1, $2, 'Surabaya', 'restoran', 'maps', $3) RETURNING id::text AS id",
          [`Lead Batch Sintetis ${phone}`, `628120002${String(phone).padStart(4, "0")}`, held],
        );
        const leadId = rows.rows[0]?.id ?? "";
        await seed.execute("INSERT INTO lead_stages (lead_id, kategori) VALUES ($1::uuid, $2)", [leadId, stage]);
        await seed.execute("INSERT INTO lead_segments (lead_id, segment_id) VALUES ($1::uuid, $2::uuid)", [
          leadId,
          segId,
        ]);
        if (optout) {
          await seed.execute(
            "INSERT INTO messages (lead_id, arah, isi, channel, status, intent) " +
              "VALUES ($1::uuid, 'masuk', 'STOP', 'whatsapp', 'dibalas', 'berhenti')",
            [leadId],
          );
        }
      };
      for (let i = 0; i < eligible; i += 1) await makeLead("cold", false, false);
      for (let i = 0; i < (extras.held ?? 0); i += 1) await makeLead("cold", true, false);
      for (let i = 0; i < (extras.blocked ?? 0); i += 1) await makeLead("blokir", false, false);
      for (let i = 0; i < (extras.optout ?? 0); i += 1) await makeLead("cold", false, true);
      return campaignId;
    } finally {
      await seed.stop();
    }
  };

  try {
    const campaignA = await seedCampaign("Campaign Batch A", 4, { held: 1, blocked: 1, optout: 1 });
    const campaignB = await seedCampaign("Campaign Batch B", 4);
    const campaignC = await seedCampaign("Campaign Batch C", 2);

    runtime = make(OPEN_CLOCK);
    let rt = runtime;

    const inactive = record(await rt.batchesStatus());
    const inactivePlan = record(await rt.planBatches({ campaignId: campaignA, batchSize: 2 }));
    checks.check(
      "inactive batches empty and plan refused",
      inactive.state === "inactive" && inactive.batches.length === 0 && !inactivePlan.done,
      `state=${inactive.state} plan=${JSON.stringify(inactivePlan)}`,
    );

    const act = record(await rt.activate());
    checks.check("activate active", act.state === "active", JSON.stringify(act.services));

    const batchRows = async (campaignId: string) => {
      const status = record(await rt.batchesStatus());
      return status.batches.filter((batch) => batch.campaignId === campaignId);
    };
    const waitBatches = async (
      campaignId: string,
      label: string,
      read: (rows: Awaited<ReturnType<typeof batchRows>>) => boolean,
    ): Promise<boolean> => waitFor(label, async () => read(await batchRows(campaignId)), 60000);

    // 1. Plan A. First batch waits for approval and drafts nothing.
    const planA = record(await rt.planBatches({ campaignId: campaignA, batchSize: 2 }));
    const waitingA = await waitBatches(
      campaignA,
      "batch A waiting approval",
      (rows) => rows.length === 2 && rows[0]?.state === "menunggu-approval",
    );
    const rowsA1 = await batchRows(campaignA);
    checks.check(
      "plan counts eligible and refused honestly, first batch waits approval",
      planA.done &&
        planA.batches === 2 &&
        planA.eligible === 4 &&
        planA.refusedHeld === 1 &&
        planA.refusedBlocked === 1 &&
        planA.refusedOptout === 1 &&
        waitingA &&
        rowsA1.every((row) => row.drafted === 0 && row.sent === 0),
      JSON.stringify({ planA, rowsA1 }),
    );

    // 2. Approve A. Batch one and batch two run in order, sent stays 0.
    const approveA = record(await rt.approveBatches({ campaignId: campaignA }));
    const doneA = await waitBatches(
      campaignA,
      "batches A done",
      (rows) => rows.length === 2 && rows.every((row) => row.state === "selesai"),
    );
    const rowsA2 = await batchRows(campaignA);
    checks.check(
      "approval runs batch one and batch two follows recorded rule",
      approveA.done &&
        doneA &&
        rowsA2[0]?.drafted === 2 &&
        rowsA2[1]?.drafted === 2 &&
        rowsA2.every((row) => row.sent === 0) &&
        rowsA2[0]?.refusedHeld === 1 &&
        rowsA2[0]?.refusedBlocked === 1 &&
        rowsA2[0]?.refusedOptout === 1,
      JSON.stringify(rowsA2),
    );

    // 3. Replan A makes no duplicate batch job or draft.
    const replanA = record(await rt.planBatches({ campaignId: campaignA, batchSize: 2 }));
    const rowsA3 = await batchRows(campaignA);
    checks.check(
      "replan makes no duplicate batch",
      replanA.done && rowsA3.length === 2 && rowsA3.every((row) => row.state === "selesai" && row.drafted === 2),
      JSON.stringify({ replanA, rowsA3 }),
    );

    // 4. Kill switch holds B even after approval, off releases it.
    const planB = record(await rt.planBatches({ campaignId: campaignB, batchSize: 2 }));
    const killOn = record(await rt.setKillSwitch({ campaignId: campaignB, on: true }));
    const approveB = record(await rt.approveBatches({ campaignId: campaignB }));
    const heldB = await waitBatches(
      campaignB,
      "batch B held by kill switch",
      (rows) => rows.length === 2 && rows[0]?.state === "ditahan" && rows[0]?.reason === "batch_kill_switch",
    );
    const rowsB1 = await batchRows(campaignB);
    checks.check(
      "kill switch holds next batches with honest status",
      planB.done && killOn.done && approveB.done && heldB && rowsB1.every((row) => row.drafted === 0 && row.sent === 0),
      JSON.stringify(rowsB1),
    );
    const killOff = record(await rt.setKillSwitch({ campaignId: campaignB, on: false }));
    const doneB = await waitBatches(
      campaignB,
      "batches B done after kill off",
      (rows) =>
        rows.length === 2 && rows.every((row) => row.state === "selesai" && row.drafted === 2 && row.sent === 0),
    );
    checks.check(
      "kill switch off releases held batches",
      killOff.done && doneB,
      JSON.stringify(await batchRows(campaignB)),
    );

    // 5. Quiet hours hold C on the synthetic clock.
    await rt.stop();
    runtime = make(QUIET_CLOCK);
    rt = runtime;
    const actQuiet = record(await rt.activate());
    const planC = record(await rt.planBatches({ campaignId: campaignC, batchSize: 2 }));
    const approveC = record(await rt.approveBatches({ campaignId: campaignC }));
    const quietC = await waitBatches(
      campaignC,
      "batch C held quiet hours",
      (rows) => rows.length === 1 && rows[0]?.state === "ditahan" && rows[0]?.reason === "batch_quiet_hours",
    );
    const rowsC1 = await batchRows(campaignC);
    checks.check(
      "quiet hours hold batch with honest status",
      actQuiet.state === "active" &&
        planC.done &&
        approveC.done &&
        quietC &&
        rowsC1[0]?.drafted === 0 &&
        rowsC1[0]?.sent === 0,
      JSON.stringify(rowsC1),
    );

    // 6. Restart at the next window releases C. No duplicate draft.
    await rt.stop();
    runtime = make(NEXT_WINDOW_CLOCK);
    rt = runtime;
    const actNext = record(await rt.activate());
    const doneC = await waitBatches(
      campaignC,
      "batch C done next window",
      (rows) => rows.length === 1 && rows[0]?.state === "selesai" && rows[0]?.drafted === 2 && rows[0]?.sent === 0,
    );
    checks.check(
      "next window releases quiet batch",
      actNext.state === "active" && doneC,
      JSON.stringify(await batchRows(campaignC)),
    );

    // 7. Restart mid batch drafts only the rest of the batch.
    await rt.stop();
    runtime = null;
    const campaignD = await seedCampaign("Campaign Batch D", 3);
    const campaignE = await seedCampaign("Campaign Batch E", 2);
    const seed = createCrmDatabase({ dataDir: join(root, "database"), backupDir: join(root, "backups") });
    await seed.start();
    const segRows = await seed.query<{ segment_id: string }>(
      "SELECT segment_id::text AS segment_id FROM campaigns WHERE id=$1::uuid",
      [campaignD],
    );
    const segmentId = segRows.rows[0]?.segment_id ?? "";
    const ruleHash = createHash("sha256").update(`${segmentId}|whatsapp|2`).digest("hex");
    await seed.execute("UPDATE campaigns SET aturan=$2::jsonb WHERE id=$1::uuid", [
      campaignD,
      JSON.stringify({ batchSize: 2, approvedRuleHash: ruleHash }),
    ]);
    const leadRows = await seed.query<{ id: string }>(
      "SELECT l.id::text AS id FROM leads l JOIN lead_segments s ON s.lead_id=l.id " +
        "WHERE s.segment_id=$1::uuid ORDER BY l.id LIMIT 1",
      [segmentId],
    );
    await seed.execute(
      "INSERT INTO messages (lead_id, campaign_id, arah, isi, channel, status, batch_no) " +
        "VALUES ($1::uuid, $2::uuid, 'keluar', 'draf sintetis', 'whatsapp', 'draf', 1)",
      [leadRows.rows[0]?.id ?? "", campaignD],
    );
    await seed.execute(
      "INSERT INTO scrape_jobs (job_jenis, sumber, mode, parameter, status) " +
        "VALUES ('campaign-batch', 'campaign', 'batch', $1::jsonb, 'antre')",
      [JSON.stringify({ campaignId: campaignD, batchNo: 1, batchSize: 2, ruleHash, origin: "studio-batches" })],
    );
    // Campaign E: the rule changed after approval, so the batch parks.
    const segERows = await seed.query<{ segment_id: string }>(
      "SELECT segment_id::text AS segment_id FROM campaigns WHERE id=$1::uuid",
      [campaignE],
    );
    const segmentE = segERows.rows[0]?.segment_id ?? "";
    const oldHash = createHash("sha256").update(`${segmentE}|whatsapp|2`).digest("hex");
    const newHash = createHash("sha256").update(`${segmentE}|whatsapp|3`).digest("hex");
    await seed.execute("UPDATE campaigns SET aturan=$2::jsonb WHERE id=$1::uuid", [
      campaignE,
      JSON.stringify({ batchSize: 3, approvedRuleHash: oldHash }),
    ]);
    await seed.execute(
      "INSERT INTO scrape_jobs (job_jenis, sumber, mode, parameter, status) " +
        "VALUES ('campaign-batch', 'campaign', 'batch', $1::jsonb, 'antre')",
      [
        JSON.stringify({
          campaignId: campaignE,
          batchNo: 1,
          batchSize: 3,
          ruleHash: newHash,
          origin: "studio-batches",
        }),
      ],
    );
    await seed.stop();

    runtime = make(OPEN_CLOCK);
    rt = runtime;
    const actD = record(await rt.activate());
    const doneD = await waitBatches(
      campaignD,
      "batch D done after restart",
      (rows) => rows.length === 1 && rows[0]?.state === "selesai",
    );
    const rowsD = await batchRows(campaignD);
    const overview = await rt.studioOverview();
    const draftsD = overview.drafts.filter((draft) => draft.campaignName === "Campaign Batch D");
    checks.check(
      "restart mid batch drafts only the rest, sent stays 0",
      actD.state === "active" && doneD && rowsD[0]?.drafted === 2 && rowsD[0]?.sent === 0 && draftsD.length === 2,
      JSON.stringify({ rowsD, draftsD: draftsD.length }),
    );

    const waitingE = await waitBatches(
      campaignE,
      "batch E waiting approval after rule change",
      (rows) => rows.length === 1 && rows[0]?.state === "menunggu-approval" && rows[0]?.drafted === 0,
    );
    checks.check("changed rule needs approval again", waitingE, JSON.stringify(await batchRows(campaignE)));

    const serialized = JSON.stringify(payloads);
    checks.check(
      "payloads clean of root, bearer, loopback, lead names",
      payloadClean(payloads, [root]) &&
        !serialized.includes("127.0.0.1") &&
        !serialized.includes("Lead Batch Sintetis"),
      `payloads=${payloads.length}`,
    );

    await rt.stop();
    runtime = null;
  } finally {
    if (runtime) await runtime.stop().catch(() => undefined);
    await rm(root, { recursive: true, force: true });
  }

  const failed = await checks.finish("crm-campaign-batches-e2e");
  if (failed > 0) process.exit(1);
}

await main();
