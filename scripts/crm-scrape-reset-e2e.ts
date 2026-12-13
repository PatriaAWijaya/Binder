// CRM group scrape reset end to end proof. Synthetic data only.
// Queued and paused scrape jobs cancel honestly with the scrape_reset
// reason. Finished history stays readable. Leads, segments, campaigns, and
// drafts stay untouched. The fake WhatsApp session bytes and link status
// stay untouched. A second reset answers nothing to reset. Scrape all can
// queue the same targets again. A restart after reset stays clean.
// Nothing is sent and no network call is made. Temp dirs only.
// Usage: bun scripts/crm-scrape-reset-e2e.ts

import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createCrmDatabase } from "../plugins/crm-studio/foundation/database/src/index";
import type { CrmStudioRuntime } from "../src/main/crm-studio-runtime";
import { buildWhatsappHelpers, Checks, makeLicenceKit, makeRuntime, payloadClean } from "./crm-e2e-shared";

const checks = new Checks();
const payloads: unknown[] = [];
// A long claim delay keeps queued jobs queued for the whole proof, so the
// queued and paused mix is exact and no job runs during the reset.
const RUNNER = { pollMs: 100, claimDelayMs: 60000, maxPerCycle: 5, timeoutMs: 60000, staleMs: 60000 };

function record<T>(payload: T): T {
  payloads.push(payload);
  return payload;
}

async function main(): Promise<void> {
  const kit = makeLicenceKit();
  const helpers = await buildWhatsappHelpers("crm-scrape-reset");
  const root = await mkdtemp(join(tmpdir(), "crm-scrape-reset-"));
  let runtime: CrmStudioRuntime | null = null;

  const make = (): CrmStudioRuntime =>
    makeRuntime({
      rootDir: root,
      account: "patria",
      launcher: helpers.launcher,
      fake: helpers.fake,
      publicKeyHex: kit.publicKeyHex,
      crmJobRunner: RUNNER,
    });

  try {
    // Seed six registered WhatsApp group targets with one segment, one
    // campaign, and one draft. Scrape jobs: two queued, two paused, one
    // done, one failed. One enrichment job and one segment job prove that
    // other kinds stay untouched.
    const seed = createCrmDatabase({ dataDir: join(root, "database"), backupDir: join(root, "backups") });
    await seed.start();
    const leadIds: string[] = [];
    for (let i = 1; i <= 6; i += 1) {
      const inserted = await seed.query<{ id: string }>(
        "INSERT INTO leads (nama, telepon, kota, kategori, sumber, asal_grup) " +
          "VALUES ($1, $2, 'Surabaya', 'restoran', 'wa_group', $3) RETURNING id::text AS id",
        [`Lead Sintetis ${i}`, `628120002${String(i).padStart(4, "0")}`, `Grup Sintetis Reset ${i}`],
      );
      const id = inserted.rows[0]?.id ?? "";
      leadIds.push(id);
      await seed.execute("INSERT INTO lead_stages (lead_id, kategori) VALUES ($1::uuid, 'cold')", [id]);
    }
    const segment = await seed.query<{ id: string }>(
      "INSERT INTO segments (nama, jumlah_lead) VALUES ('Segmen Sintetis Reset', 6) RETURNING id::text AS id",
      [],
    );
    const segmentId = segment.rows[0]?.id ?? "";
    for (const leadId of leadIds) {
      await seed.execute("INSERT INTO lead_segments (lead_id, segment_id) VALUES ($1::uuid, $2::uuid)", [
        leadId,
        segmentId,
      ]);
    }
    const campaign = await seed.query<{ id: string }>(
      "INSERT INTO campaigns (nama, segment_id) VALUES ('Campaign Sintetis Reset', $1::uuid) RETURNING id::text AS id",
      [segmentId],
    );
    const campaignId = campaign.rows[0]?.id ?? "";
    await seed.execute(
      "INSERT INTO messages (lead_id, campaign_id, arah, isi, channel, status) " +
        "VALUES ($1::uuid, $2::uuid, 'keluar', 'Draf sintetis reset.', 'whatsapp', 'draf')",
      [leadIds[0], campaignId],
    );
    const scrapeJob = async (group: number, status: string, galat: string | null): Promise<void> => {
      await seed.execute(
        "INSERT INTO scrape_jobs (job_jenis, sumber, mode, parameter, status, galat, selesai) VALUES " +
          "('scrape', 'wa_group', 'scrape-all', $1::jsonb, $2, $3, " +
          "CASE WHEN $2 IN ('selesai', 'gagal') THEN now() END)",
        [
          JSON.stringify({
            source: "wa_group",
            group: `Grup Sintetis Reset ${group}`,
            targetKey: `wa_group:Grup Sintetis Reset ${group}`,
            origin: "scrape-all",
          }),
          status,
          galat,
        ],
      );
    };
    await scrapeJob(1, "antre", null);
    await scrapeJob(2, "antre", null);
    await scrapeJob(3, "jeda", "scrape_awaiting_verdict");
    await scrapeJob(4, "jeda", "scrape_awaiting_verdict");
    await scrapeJob(5, "selesai", null);
    await scrapeJob(6, "gagal", "internal_error");
    await seed.execute(
      "INSERT INTO scrape_jobs (job_jenis, sumber, mode, parameter, status, galat) VALUES " +
        "('enrichment', 'worker', 'antre-runner', '{}'::jsonb, 'jeda', 'enrichment_awaiting_verdict')",
      [],
    );
    await seed.execute(
      "INSERT INTO scrape_jobs (job_jenis, sumber, mode, parameter, status) VALUES " +
        "('segment', 'worker', 'antre-runner', '{}'::jsonb, 'antre')",
      [],
    );
    await seed.stop();

    // A fake WhatsApp session file. Reset must leave the bytes alone.
    const sessionDir = join(root, "whatsapp", "synthetic-session");
    await mkdir(sessionDir, { recursive: true });
    const sessionFile = join(sessionDir, "pairing.synthetic");
    await writeFile(sessionFile, "synthetic pairing bytes, never a real credential\n");
    const sessionHash = async (): Promise<string> =>
      createHash("sha256")
        .update(await readFile(sessionFile))
        .digest("hex");
    const hashBefore = await sessionHash();

    runtime = make();
    const rt = runtime;

    // 1. Inactive: status is empty and reset refuses honestly.
    const inactiveStatus = record(await rt.scrapeResetStatus());
    const inactiveReset = record(await rt.resetScrape());
    checks.check(
      "inactive status empty and reset refused",
      inactiveStatus.state === "inactive" &&
        inactiveStatus.queued === 0 &&
        inactiveStatus.paused === 0 &&
        !inactiveReset.done &&
        inactiveReset.reason === "inactive",
      JSON.stringify({ inactiveStatus, inactiveReset }),
    );

    // 2. Activate. The confirmation summary counts queued, paused, history.
    const act = record(await rt.activate());
    const status1 = record(await rt.scrapeResetStatus());
    const linkBefore = record(await rt.whatsappLinkStatus());
    checks.check(
      "active summary counts 2 queued, 2 paused, 0 running, 2 history",
      act.state === "active" &&
        status1.state === "active" &&
        status1.queued === 2 &&
        status1.paused === 2 &&
        status1.running === 0 &&
        status1.history === 2,
      JSON.stringify({ act, status1, linkBefore }),
    );

    // 3. Reset cancels queued and paused scrape jobs only.
    const reset1 = record(await rt.resetScrape());
    const status2 = record(await rt.scrapeResetStatus());
    const jobs2 = record(await rt.jobsStatus());
    const scrapeRows = jobs2.jobs.filter((job) => job.kind === "scrape");
    const enrichmentRow = jobs2.jobs.find((job) => job.kind === "enrichment");
    const segmentRow = jobs2.jobs.find((job) => job.kind === "segment");
    checks.check(
      "reset cancels 2 queued and 2 paused, history grows to 6",
      reset1.done &&
        reset1.reason === null &&
        reset1.cancelledQueued === 2 &&
        reset1.cancelledPaused === 2 &&
        reset1.running === 0 &&
        reset1.history === 6 &&
        status2.queued === 0 &&
        status2.paused === 0 &&
        status2.history === 6,
      JSON.stringify({ reset1, status2 }),
    );
    checks.check(
      "cancelled rows keep group and scrape_reset reason, history readable",
      scrapeRows.filter((job) => job.state === "dibatalkan" && job.reason === "scrape_reset").length === 4 &&
        scrapeRows.every((job) => job.group?.startsWith("Grup Sintetis Reset") === true) &&
        scrapeRows.some((job) => job.state === "selesai") &&
        scrapeRows.some((job) => job.state === "gagal"),
      scrapeRows.map((job) => `${job.group}:${job.state}:${job.reason ?? "-"}`).join(" "),
    );
    checks.check(
      "other job kinds untouched",
      enrichmentRow?.state === "jeda" && segmentRow?.state === "antre",
      JSON.stringify({ enrichmentRow, segmentRow }),
    );

    // 4. Leads, segment, campaign, and draft stay untouched. Sent stays 0.
    const overview1 = record(await rt.studioOverview());
    const sweep1 = record(await rt.tundaSweepStatus());
    checks.check(
      "leads, segment, campaign, draft intact and sent 0",
      overview1.funnel.total === 6 &&
        overview1.segments.length === 1 &&
        overview1.campaigns.length === 1 &&
        overview1.drafts.length === 1 &&
        sweep1.sent === 0,
      JSON.stringify({ funnel: overview1.funnel, drafts: overview1.drafts.length, sent: sweep1.sent }),
    );

    // 5. The fake WhatsApp session bytes and link status stay untouched.
    const linkAfter = record(await rt.whatsappLinkStatus());
    checks.check(
      "whatsapp session bytes and link status untouched",
      (await sessionHash()) === hashBefore && JSON.stringify(linkAfter) === JSON.stringify(linkBefore),
      JSON.stringify({ linkBefore, linkAfter }),
    );

    // 6. A second reset answers honestly that nothing was reset.
    const reset2 = record(await rt.resetScrape());
    checks.check(
      "second reset nothing to reset, history stays 6",
      !reset2.done && reset2.reason === "nothing-to-reset" && reset2.history === 6,
      JSON.stringify(reset2),
    );

    // 7. Button state is back to initial. Scrape all queues all 6 targets
    // again with no duplicate, then reset cancels the 6 queued jobs.
    const press = record(await rt.scrapeAllJobs());
    const reset3 = record(await rt.resetScrape());
    checks.check(
      "scrape all queues 6 again after reset, reset cancels 6 queued",
      press.done &&
        press.targets === 6 &&
        press.queued === 6 &&
        press.duplicates === 0 &&
        reset3.done &&
        reset3.cancelledQueued === 6 &&
        reset3.cancelledPaused === 0 &&
        reset3.history === 12,
      JSON.stringify({ press, reset3 }),
    );

    // 8. Restart after reset. The state stays clean and reset stays honest.
    await rt.stop();
    runtime = make();
    const rt2 = runtime;
    const act2 = record(await rt2.activate());
    const status3 = record(await rt2.scrapeResetStatus());
    const reset4 = record(await rt2.resetScrape());
    const overview2 = record(await rt2.studioOverview());
    checks.check(
      "restart after reset stays clean, nothing to reset, data intact",
      act2.state === "active" &&
        status3.queued === 0 &&
        status3.paused === 0 &&
        status3.running === 0 &&
        status3.history === 12 &&
        !reset4.done &&
        reset4.reason === "nothing-to-reset" &&
        overview2.funnel.total === 6 &&
        overview2.drafts.length === 1 &&
        (await sessionHash()) === hashBefore,
      JSON.stringify({ status3, reset4, total: overview2.funnel.total }),
    );

    // 9. Payloads stay clean.
    const serialized = JSON.stringify(payloads);
    checks.check(
      "payloads clean of root, bearer, loopback, target keys",
      payloadClean(payloads, [root]) &&
        !serialized.includes("127.0.0.1") &&
        !serialized.includes("targetKey") &&
        !serialized.includes("resetFrom"),
      `payloads=${payloads.length}`,
    );

    await rt2.stop();
    runtime = null;
  } finally {
    if (runtime) await runtime.stop().catch(() => undefined);
    await rm(root, { recursive: true, force: true });
  }

  const failed = await checks.finish("crm-scrape-reset-e2e");
  if (failed > 0) process.exit(1);
}

await main();
