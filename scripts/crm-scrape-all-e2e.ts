// CRM scrape all end to end proof. Synthetic data only.
// One press queues one scrape job per registered source or group in local
// leads. The cap is 20 new jobs per press. Active duplicates in antre,
// berjalan, or jeda are skipped and counted. A queued job can cancel.
// Scrape jobs park in jeda with no network. A restart mid queue makes no
// duplicate job. Nothing is sent. Temp dirs only, removed at the end.
// Usage: bun scripts/crm-scrape-all-e2e.ts

import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createCrmDatabase } from "../plugins/crm-studio/foundation/database/src/index";
import type { CrmStudioRuntime } from "../src/main/crm-studio-runtime";
import {
  asRecord,
  buildWhatsappHelpers,
  Checks,
  makeLicenceKit,
  makeRuntime,
  mcpToolText,
  payloadClean,
  waitFor,
} from "./crm-e2e-shared";

const checks = new Checks();
const payloads: unknown[] = [];
const RUNNER = { pollMs: 100, claimDelayMs: 2500, maxPerCycle: 2, timeoutMs: 60000, staleMs: 60000 };

function record<T>(payload: T): T {
  payloads.push(payload);
  return payload;
}

async function main(): Promise<void> {
  const kit = makeLicenceKit();
  const helpers = await buildWhatsappHelpers("crm-scrape-all");
  const root = await mkdtemp(join(tmpdir(), "crm-scrape-all-"));
  let runtime: CrmStudioRuntime | null = null;

  const make = (): CrmStudioRuntime =>
    makeRuntime({
      rootDir: root,
      account: "owner@example.com",
      launcher: helpers.launcher,
      fake: helpers.fake,
      publicKeyHex: kit.publicKeyHex,
      crmJobRunner: RUNNER,
    });

  try {
    // Seed 23 registered targets. One maps target with no group, 12 WhatsApp
    // groups, 5 Facebook groups, 3 Telegram groups, 2 Instagram targets.
    // One CSV lead and one second lead in a known group add no target.
    const seed = createCrmDatabase({ dataDir: join(root, "database"), backupDir: join(root, "backups") });
    await seed.start();
    let phone = 0;
    const makeLead = async (sumber: string, grup: string | null): Promise<void> => {
      phone += 1;
      await seed.execute(
        "INSERT INTO leads (nama, telepon, kota, kategori, sumber, asal_grup) VALUES ($1, $2, 'Surabaya', 'restoran', $3, $4)",
        [`Lead Sintetis ${phone}`, `628120001${String(phone).padStart(4, "0")}`, sumber, grup],
      );
    };
    await makeLead("maps", null);
    for (let i = 1; i <= 12; i += 1) await makeLead("wa_group", `Grup Sintetis WA ${String(i).padStart(2, "0")}`);
    for (let i = 1; i <= 5; i += 1) await makeLead("fb_group", `Grup Sintetis FB ${String(i).padStart(2, "0")}`);
    for (let i = 1; i <= 3; i += 1) await makeLead("telegram", `Grup Sintetis TG ${String(i).padStart(2, "0")}`);
    for (let i = 1; i <= 2; i += 1) await makeLead("instagram", `Akun Sintetis IG ${String(i).padStart(2, "0")}`);
    await makeLead("csv", null);
    await makeLead("wa_group", "Grup Sintetis WA 01");
    await seed.stop();

    runtime = make();
    const rt = runtime;

    // 1. Inactive: scrape all and cancel refuse honestly, nothing queues.
    const refusedPress = record(await rt.scrapeAllJobs());
    const refusedCancel = record(await rt.cancelJob({ jobId: "11111111-1111-4111-8111-111111111111" }));
    checks.check(
      "inactive scrape all and cancel refused",
      !refusedPress.done &&
        refusedPress.reason === "inactive" &&
        refusedPress.queued === 0 &&
        !refusedCancel.done &&
        refusedCancel.reason === "inactive",
      JSON.stringify({ refusedPress, refusedCancel }),
    );

    // 2. Activate and press once. Cap 20 queues, 3 stay for a later press.
    const act = record(await rt.activate());
    checks.check("activate active", act.state === "active", JSON.stringify(act.services));
    // The scheduled Tunda sweep runs first and finishes. Counts below
    // include that one finished job.
    await waitFor("scheduled tunda sweep done", async () => (await rt.jobsStatus()).counts.selesai === 1, 60000);
    const press1 = record(await rt.scrapeAllJobs());
    const status1 = record(await rt.jobsStatus());
    checks.check(
      "first press queues 20 of 23 targets, 3 over the limit",
      press1.done &&
        press1.targets === 23 &&
        press1.queued === 20 &&
        press1.duplicates === 0 &&
        press1.overLimit === 3 &&
        status1.counts.total === 21 &&
        status1.counts.antre + status1.counts.berjalan + status1.counts.jeda === 20,
      JSON.stringify({ press1, counts: status1.counts }),
    );
    const scrapeRows = status1.jobs.filter((job) => job.kind === "scrape");
    checks.check(
      "status rows carry source and group, no payload",
      scrapeRows.length === 20 &&
        scrapeRows.every((job) => job.source !== null) &&
        scrapeRows.some((job) => job.group?.startsWith("Grup Sintetis") === true),
      scrapeRows.map((job) => `${job.source}:${job.group ?? "-"}`).join(" "),
    );

    // 3. Cancel the newest queued job inside the claim delay window.
    const newestQueued = status1.jobs.find((job) => job.state === "antre");
    const cancelled = newestQueued
      ? record(await rt.cancelJob({ jobId: newestQueued.id }))
      : { done: false, reason: "unknown" as const };
    const statusAfterCancel = record(await rt.jobsStatus());
    checks.check(
      "cancel queued job done",
      cancelled.done && cancelled.reason === null && statusAfterCancel.counts.dibatalkan === 1,
      JSON.stringify({ cancelled, counts: statusAfterCancel.counts }),
    );

    // 4. Second press queues the 3 over limit targets and the cancelled
    // target again. The 19 active jobs are honest duplicates.
    const press2 = record(await rt.scrapeAllJobs());
    checks.check(
      "second press queues 4, skips 19 active duplicates",
      press2.done && press2.targets === 23 && press2.queued === 4 && press2.duplicates === 19 && press2.overLimit === 0,
      JSON.stringify(press2),
    );

    // 5. Third press queues nothing. Every target has an active job.
    const press3 = record(await rt.scrapeAllJobs());
    const status3 = record(await rt.jobsStatus());
    checks.check(
      "third press queues 0, 23 duplicates, total stays 25",
      press3.done &&
        press3.queued === 0 &&
        press3.duplicates === 23 &&
        press3.overLimit === 0 &&
        status3.counts.total === 25,
      JSON.stringify({ press3, counts: status3.counts }),
    );

    // 6. Restart mid queue while jobs still wait in antre. A press after
    // restart queues zero and the job total does not grow.
    await rt.stop();
    runtime = make();
    const rt2 = runtime;
    const act2 = record(await rt2.activate());
    const pressAfterRestart = record(await rt2.scrapeAllJobs());
    const statusAfterRestart = record(await rt2.jobsStatus());
    checks.check(
      "restart mid queue makes no duplicate, press queues 0",
      act2.state === "active" &&
        pressAfterRestart.done &&
        pressAfterRestart.queued === 0 &&
        pressAfterRestart.duplicates === 23 &&
        statusAfterRestart.counts.total === 25,
      JSON.stringify({ pressAfterRestart, counts: statusAfterRestart.counts }),
    );

    // 7. The queue drains through the route plan. Source jobs carry no
    // target address yet, so each fails honestly with no network request
    // and no consent asked. No job runs twice, none sends.
    const drained = await waitFor(
      "scrape queue drained to gagal no target",
      async () => {
        const status = record(await rt2.jobsStatus());
        return status.counts.antre === 0 && status.counts.berjalan === 0 && status.counts.gagal === 23;
      },
      90000,
    );
    const statusDrained = record(await rt2.jobsStatus());
    checks.check(
      "23 scrape jobs fail no target, 1 cancelled, sweep done, none parked",
      drained &&
        statusDrained.counts.jeda === 0 &&
        statusDrained.counts.dibatalkan === 1 &&
        statusDrained.counts.gagal === 23 &&
        statusDrained.counts.selesai === 1 &&
        statusDrained.jobs.filter((job) => job.state === "gagal").every((job) => job.reason === "scrape_no_target"),
      JSON.stringify(statusDrained.counts),
    );

    // 8. Cancel refusals stay honest after the drain.
    const jedaJob = statusDrained.jobs.find((job) => job.state === "gagal");
    const cancelJeda = jedaJob
      ? record(await rt2.cancelJob({ jobId: jedaJob.id }))
      : { done: false, reason: "unknown" as const };
    const cancelUnknown = record(await rt2.cancelJob({ jobId: "99999999-9999-4999-8999-999999999999" }));
    const cancelAgain = newestQueued
      ? record(await rt2.cancelJob({ jobId: newestQueued.id }))
      : { done: false, reason: "unknown" as const };
    checks.check(
      "cancel finished, unknown, and cancelled jobs refused honestly",
      !cancelJeda.done &&
        cancelJeda.reason === "not-queued" &&
        !cancelUnknown.done &&
        cancelUnknown.reason === "not-found" &&
        !cancelAgain.done &&
        cancelAgain.reason === "not-queued",
      JSON.stringify({ cancelJeda, cancelUnknown, cancelAgain }),
    );

    // 9. Progres proves no network. Overview proves no draft and no send.
    let networkFalse = false;
    const scrapeConfig = rt2.mcpServers().find((config) => config.name === "crm-scrape");
    if (scrapeConfig && jedaJob) {
      const result = await mcpToolText(scrapeConfig, "scrape_status", { job_id: jedaJob.id });
      try {
        const data = asRecord(JSON.parse(result.text));
        networkFalse = asRecord(asRecord(data.job).progres).network === false;
      } catch {
        networkFalse = false;
      }
    }
    const overview = record(await rt2.studioOverview());
    checks.check(
      "no target scrape network false, no drafts, lead total unchanged",
      networkFalse && overview.drafts.length === 0 && overview.funnel.total === 25,
      `networkFalse=${networkFalse} drafts=${overview.drafts.length} total=${overview.funnel.total}`,
    );

    // 10. Payloads stay clean.
    const serialized = JSON.stringify(payloads);
    checks.check(
      "payloads clean of root, bearer, loopback, lead names",
      payloadClean(payloads, [root]) &&
        !serialized.includes("127.0.0.1") &&
        !serialized.includes("Lead Sintetis") &&
        !serialized.includes("targetKey"),
      `payloads=${payloads.length}`,
    );

    await rt2.stop();
    runtime = null;
  } finally {
    if (runtime) await runtime.stop().catch(() => undefined);
    await rm(root, { recursive: true, force: true });
  }

  const failed = await checks.finish("crm-scrape-all-e2e");
  if (failed > 0) process.exit(1);
}

await main();
