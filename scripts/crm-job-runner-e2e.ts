// CRM job runner end to end proof. Synthetic data only.
// Jobs queue through the main process and through MCP. The worker runner
// claims them one by one from scrape_jobs. Drafts stop at drafts, scrape
// runs through the route plan, and dispatch is refused. Sent stays 0.
// Temp dirs only, removed at the end. No live stack is touched.
// Usage: bun scripts/crm-job-runner-e2e.ts

import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createCrmDatabase } from "../plugins/crm-studio/foundation/database/src/index";
import type { CrmStudioRuntime } from "../src/main/crm-studio-runtime";
import {
  asArray,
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

function csvRows(prefix: string, count: number, phoneBase: number): string {
  const lines = ["nama,telepon,kota,kategori"];
  for (let i = 0; i < count; i += 1) {
    lines.push(`${prefix} ${i},62813${String(phoneBase + i).padStart(8, "0")},Surabaya,restoran`);
  }
  return lines.join("\n");
}

async function main(): Promise<void> {
  const kit = makeLicenceKit();
  const helpers = await buildWhatsappHelpers("crm-job-runner");
  const root = await mkdtemp(join(tmpdir(), "crm-job-runner-"));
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
    // Seed synthetic leads, one segment, one campaign.
    const seed = createCrmDatabase({ dataDir: join(root, "database"), backupDir: join(root, "backups") });
    await seed.start();
    const insertId = async (sql: string, params: unknown[]): Promise<string> => {
      const rows = await seed.query<{ id: string }>(sql, params);
      return rows.rows[0]?.id ?? "";
    };
    const segId = await insertId("INSERT INTO segments (nama) VALUES ($1) RETURNING id::text AS id", ["SegRunner"]);
    const campaignId = await insertId(
      "INSERT INTO campaigns (nama, segment_id) VALUES ($1, $2::uuid) RETURNING id::text AS id",
      ["KampRunner", segId],
    );
    const makeLead = async (name: string, phone: string, stage: string, held: boolean): Promise<string> => {
      const id = await insertId(
        "INSERT INTO leads (nama, telepon, email, kota, kategori, sumber, tertahan) " +
          "VALUES ($1, $2, $3, 'Surabaya', 'restoran', 'maps', $4) RETURNING id::text AS id",
        [name, phone, `${name.replaceAll(" ", ".").toLowerCase()}@sintetis.invalid`, held],
      );
      await seed.execute("INSERT INTO lead_stages (lead_id, kategori) VALUES ($1::uuid, $2)", [id, stage]);
      return id;
    };
    const leadA = await makeLead("Resto Runner A", "6281200000101", "cold", false);
    const leadHeld = await makeLead("Resto Runner Tertahan", "6281200000102", "cold", true);
    const leadBlocked = await makeLead("Resto Runner Blokir", "6281200000103", "blokir", false);
    const leadD = await makeLead("Resto Runner D", "6281200000104", "warm", false);
    for (const id of [leadA, leadD, leadHeld, leadBlocked]) {
      await seed.execute("INSERT INTO lead_segments (lead_id, segment_id) VALUES ($1::uuid, $2::uuid)", [id, segId]);
    }
    await seed.stop();

    runtime = make();
    const rt = runtime;

    // 1. Inactive: empty status, enqueue refused.
    const before = record(await rt.jobsStatus());
    const refused = record(await rt.enqueueWorkerJob({ kind: "segment", name: "X", rule: {} }));
    checks.check(
      "inactive jobs status empty and enqueue refused",
      before.state === "inactive" && before.jobs.length === 0 && before.counts.total === 0 && !refused.ok,
      `state=${before.state} refused=${JSON.stringify(refused)}`,
    );

    // 2. Activate.
    const act = record(await rt.activate());
    checks.check("activate active", act.state === "active", JSON.stringify(act.services));

    const scrapeConfig = () => rt.mcpServers().find((config) => config.name === "crm-scrape");
    const dashboardConfig = () => rt.mcpServers().find((config) => config.name === "crm-dashboard");
    const tool = async (which: "scrape" | "dashboard", name: string, args: unknown) => {
      const config = which === "scrape" ? scrapeConfig() : dashboardConfig();
      if (!config) return { isError: true, data: asRecord(null), text: "no config" };
      const result = await mcpToolText(config, name, args);
      let data = asRecord(null);
      try {
        data = asRecord(JSON.parse(result.text));
      } catch {
        data = asRecord(null);
      }
      return { isError: result.isError, data, text: result.text };
    };
    const jobRow = async (id: string) => {
      const status = record(await rt.jobsStatus());
      return status.jobs.find((job) => job.id === id) ?? null;
    };
    const waitState = async (id: string, states: string[], timeoutMs = 60000): Promise<boolean> =>
      waitFor(
        `job ${id} ${states.join("/")}`,
        async () => {
          const row = await jobRow(id);
          return row !== null && states.includes(row.state);
        },
        timeoutMs,
      );
    const progresOf = async (id: string) => {
      const result = await tool("scrape", "scrape_status", { job_id: id });
      return asRecord(asRecord(result.data.job).progres);
    };
    const enqueue = async (job: { kind: string; [key: string]: unknown }): Promise<string> => {
      const result = record(await rt.enqueueWorkerJob(job));
      return result.ok ? result.jobId : "";
    };

    // 3. One batch through the main process, in a known order.
    const batch: Array<{ id: string; kind: string }> = [];
    const queue = async (kind: string, job: { [key: string]: unknown }) => {
      const id = await enqueue({ kind, ...job });
      batch.push({ id, kind });
      return id;
    };
    const segJob = await queue("segment", { name: "SegAntre", rule: { kota: "Surabaya" } });
    const scoreJob = await queue("score-tag", { tag: "antre" });
    const heldJob = await queue("draft-followup", { leadId: leadHeld });
    const blockedJob = await queue("draft-followup", { leadId: leadBlocked });
    const campaignJob = await queue("campaign-run", { campaignId, limit: 20 });
    const importJob = await queue("import-csv", {
      csvText:
        "nama,telepon,kota,kategori\nResto Impor Satu,6281200000201,Surabaya,restoran\nResto Impor Satu,6281200000201,Surabaya,restoran\nResto Impor Dua,6281200000202,Surabaya,restoran",
      sumber: "csv",
    });
    const dispatchJob = await queue("whatsapp-dispatch", { leadId: leadA, body: "sintetis" });
    const scrapeContractJob = await queue("scrape-contract", { source: "maps" });
    checks.check(
      "batch queued 8 jobs through main process",
      batch.length === 8 && batch.every((entry) => entry.id.length === 36),
      batch.map((entry) => entry.kind).join(","),
    );

    const batchDone = await waitFor(
      "batch terminal",
      async () => {
        const status = record(await rt.jobsStatus());
        const byId = new Map(status.jobs.map((job) => [job.id, job]));
        return batch.every((entry) => {
          const row = byId.get(entry.id);
          return row !== undefined && ["selesai", "gagal", "jeda"].includes(row.state);
        });
      },
      90000,
    );
    const afterBatch = record(await rt.jobsStatus());
    const rowOf = (id: string) => afterBatch.jobs.find((job) => job.id === id);
    checks.check(
      "batch end states honest",
      batchDone &&
        rowOf(segJob)?.state === "selesai" &&
        rowOf(scoreJob)?.state === "selesai" &&
        rowOf(heldJob)?.state === "gagal" &&
        rowOf(heldJob)?.reason === "lead_held" &&
        rowOf(blockedJob)?.state === "gagal" &&
        rowOf(blockedJob)?.reason === "lead_blocked" &&
        rowOf(campaignJob)?.state === "gagal" &&
        rowOf(campaignJob)?.reason === "use_campaign_batch" &&
        rowOf(importJob)?.state === "selesai" &&
        rowOf(dispatchJob)?.state === "gagal" &&
        rowOf(dispatchJob)?.reason === "dispatch_refused_empty_allowlist" &&
        rowOf(scrapeContractJob)?.state === "selesai" &&
        rowOf(scrapeContractJob)?.reason === null,
      afterBatch.jobs.map((job) => `${job.kind}:${job.state}:${job.reason ?? "-"}`).join(" "),
    );

    // 4. Sequential order and result data from progres.
    const orders: number[] = [];
    for (const entry of batch) {
      const progres = await progresOf(entry.id);
      orders.push(typeof progres.runnerOrder === "number" ? progres.runnerOrder : -1);
    }
    // The scheduled Tunda sweep claims first, so the batch orders follow it.
    const ordered = orders.every((value, index) => index === 0 || value === (orders[index - 1] ?? 0) + 1);
    checks.check(
      "runner executed sequentially in queue order",
      ordered && orders[0] === 2,
      `orders=${orders.join(",")}`,
    );
    const campaignResult = asRecord((await progresOf(campaignJob)).result);
    const importResult = asRecord((await progresOf(importJob)).result);
    const dispatchResult = asRecord((await progresOf(dispatchJob)).result);
    const scrapeResult = asRecord((await progresOf(scrapeContractJob)).result);
    checks.check(
      "campaign run retired drafted 0, import dedup, dispatch sent 0, scrape network false",
      campaignResult.drafted === 0 &&
        campaignResult.sent === 0 &&
        importResult.inserted === 2 &&
        importResult.skipped === 1 &&
        dispatchResult.sent === 0 &&
        scrapeResult.network === false,
      JSON.stringify({ campaignResult, importResult, dispatchResult, scrapeResult }),
    );

    // 5. Sent stays 0 and held or blocked leads have no draft.
    const stats = await tool("dashboard", "campaign_stats", { campaign_id: campaignId });
    const campaignRow = asRecord(asArray(stats.data.campaigns)[0]);
    const overview = record(await rt.studioOverview());
    checks.check(
      "campaign sent 0 with 0 drafts, funnel total 6",
      campaignRow.terkirim === 0 && campaignRow.draf === 0 && overview.funnel.total === 6,
      `terkirim=${String(campaignRow.terkirim)} draf=${String(campaignRow.draf)} total=${overview.funnel.total}`,
    );

    // 6. Pause a queued job through MCP. It must not run. Resume runs it.
    const pauseJob = await enqueue({ kind: "segment", name: "SegJeda", rule: { kota: "Surabaya" } });
    const paused = await tool("scrape", "scrape_pause", { job_id: pauseJob });
    await new Promise((resolve) => setTimeout(resolve, 4500));
    const pausedRow = await jobRow(pauseJob);
    const overviewPaused = record(await rt.studioOverview());
    checks.check(
      "paused queued job not executed",
      !paused.isError &&
        paused.data.status === "jeda" &&
        pausedRow?.state === "jeda" &&
        !overviewPaused.segments.some((segment) => segment.name === "SegJeda"),
      `state=${pausedRow?.state}`,
    );
    const resumed = await tool("scrape", "scrape_resume", { job_id: pauseJob });
    const resumedDone = await waitState(pauseJob, ["selesai"]);
    const overviewResumed = record(await rt.studioOverview());
    checks.check(
      "resumed job executes",
      !resumed.isError && resumedDone && overviewResumed.segments.some((segment) => segment.name === "SegJeda"),
      `resume=${String(resumed.data.status)}`,
    );

    // 7. Cancel a queued job through MCP. It must not run.
    const cancelJob = await enqueue({ kind: "segment", name: "SegBatal", rule: { kota: "Surabaya" } });
    const cancelled = await tool("scrape", "scrape_cancel", { job_id: cancelJob });
    await new Promise((resolve) => setTimeout(resolve, 4500));
    const cancelledRow = await jobRow(cancelJob);
    const overviewCancelled = record(await rt.studioOverview());
    checks.check(
      "cancelled queued job not executed",
      !cancelled.isError &&
        cancelledRow?.state === "dibatalkan" &&
        !overviewCancelled.segments.some((segment) => segment.name === "SegBatal"),
      `state=${cancelledRow?.state}`,
    );

    // 8. Scrape through MCP with no target address fails honestly.
    // No consent is asked and no network request is made.
    const scrapeStart = await tool("scrape", "scrape_start", { sumber: "maps", keyword: "resto", kota: "Surabaya" });
    const scrapeId = typeof scrapeStart.data.job_id === "string" ? scrapeStart.data.job_id : "";
    const scrapeParked = scrapeId !== "" && (await waitState(scrapeId, ["gagal"]));
    const scrapeRow = scrapeId ? await jobRow(scrapeId) : null;
    const scrapeProgres = scrapeId ? await progresOf(scrapeId) : {};
    checks.check(
      "MCP scrape no target fails honest network false",
      scrapeParked && scrapeRow?.reason === "scrape_no_target" && scrapeProgres.network === false,
      `state=${scrapeRow?.state} reason=${scrapeRow?.reason}`,
    );
    if (scrapeId) await tool("scrape", "scrape_cancel", { job_id: scrapeId });

    // 9. Timeout fails honestly and the queue continues.
    const timeoutJob = await enqueue({
      kind: "import-csv",
      csvText: csvRows("Resto Timeout", 300, 100000),
      sumber: "csv",
      timeoutMs: 250,
    });
    const afterTimeoutJob = await enqueue({ kind: "segment", name: "SegSesudahTimeout", rule: { kota: "Surabaya" } });
    const timeoutDone = await waitState(timeoutJob, ["gagal"], 90000);
    const afterDone = await waitState(afterTimeoutJob, ["selesai"], 90000);
    const timeoutRow = await jobRow(timeoutJob);
    const overviewTimeout = record(await rt.studioOverview());
    checks.check(
      "timeout job gagal job_timeout, next job selesai, partial import only",
      timeoutDone &&
        afterDone &&
        timeoutRow?.reason === "job_timeout" &&
        overviewTimeout.funnel.total > 6 &&
        overviewTimeout.funnel.total < 306,
      `reason=${timeoutRow?.reason} total=${overviewTimeout.funnel.total}`,
    );

    // 10. Cycle bound from worker health.
    const health = await rt.workerHealth();
    checks.check(
      "max per cycle bound held",
      health !== null && health.runner.maxCycle >= 1 && health.runner.maxCycle <= RUNNER.maxPerCycle,
      `maxCycle=${health?.runner.maxCycle} claimed=${health?.runner.claimed}`,
    );

    // 11. Restart mid job recovers without duplicates.
    const restartCsv = csvRows("Resto Restart", 500, 200000);
    const restartJob = await enqueue({ kind: "import-csv", csvText: restartCsv, sumber: "csv" });
    const running = await waitState(restartJob, ["berjalan"], 30000);
    checks.check("restart job reached berjalan", running, `job=${restartJob}`);
    await rt.stop();
    runtime = make();
    const rt2 = runtime;
    const act2 = record(await rt2.activate());
    checks.check("reactivate after stop", act2.state === "active", JSON.stringify(act2.services));
    const jobRow2 = async (id: string) => {
      const status = record(await rt2.jobsStatus());
      return status.jobs.find((job) => job.id === id) ?? null;
    };
    const recoveredDone = await waitFor(
      "recovered job selesai",
      async () => {
        const row = await jobRow2(restartJob);
        return row?.state === "selesai";
      },
      120000,
    );
    const recoveredRow = await jobRow2(restartJob);
    const scrape2 = rt2.mcpServers().find((config) => config.name === "crm-scrape");
    let recoveredCount = -1;
    if (scrape2) {
      const result = await mcpToolText(scrape2, "scrape_status", { job_id: restartJob });
      try {
        const data = asRecord(JSON.parse(result.text));
        const progres = asRecord(asRecord(data.job).progres);
        recoveredCount = typeof progres.recovered === "number" ? progres.recovered : -1;
      } catch {
        recoveredCount = -1;
      }
    }
    checks.check(
      "restart mid job recovered and finished, attempts 2",
      recoveredDone && recoveredRow?.attempts === 2 && recoveredCount >= 1,
      `attempts=${recoveredRow?.attempts} recovered=${recoveredCount}`,
    );

    // 12. Same CSV again inserts nothing. No duplicates from recovery.
    const again = record(await rt2.enqueueWorkerJob({ kind: "import-csv", csvText: restartCsv, sumber: "csv" }));
    const againId = again.ok ? again.jobId : "";
    const againDone =
      againId !== "" &&
      (await waitFor("again selesai", async () => (await jobRow2(againId))?.state === "selesai", 120000));
    let againInserted = -1;
    let againSkipped = -1;
    if (scrape2 && againId) {
      const result = await mcpToolText(scrape2, "scrape_status", { job_id: againId });
      try {
        const data = asRecord(JSON.parse(result.text));
        const progresResult = asRecord(asRecord(asRecord(data.job).progres).result);
        againInserted = typeof progresResult.inserted === "number" ? progresResult.inserted : -1;
        againSkipped = typeof progresResult.skipped === "number" ? progresResult.skipped : -1;
      } catch {
        againInserted = -1;
      }
    }
    checks.check(
      "reimport after recovery inserts 0 skips 500",
      againDone && againInserted === 0 && againSkipped === 500,
      `inserted=${againInserted} skipped=${againSkipped}`,
    );

    // 13. Final status counts and clean payloads.
    const finalStatus = record(await rt2.jobsStatus());
    const sum =
      finalStatus.counts.antre +
      finalStatus.counts.berjalan +
      finalStatus.counts.jeda +
      finalStatus.counts.selesai +
      finalStatus.counts.gagal +
      finalStatus.counts.dibatalkan;
    checks.check(
      "final counts add up, no antre or berjalan left",
      sum === finalStatus.counts.total && finalStatus.counts.antre === 0 && finalStatus.counts.berjalan === 0,
      JSON.stringify(finalStatus.counts),
    );
    const serialized = JSON.stringify(payloads);
    checks.check(
      "payloads clean of root, bearer, loopback, csv payload",
      payloadClean(payloads, [root]) &&
        !serialized.includes("127.0.0.1") &&
        !serialized.includes("Resto Restart 0") &&
        !serialized.includes("csvText"),
      `payloads=${payloads.length}`,
    );

    await rt2.stop();
    runtime = null;
  } finally {
    if (runtime) await runtime.stop().catch(() => undefined);
    await rm(root, { recursive: true, force: true });
  }

  const failed = await checks.finish("crm-job-runner-e2e");
  if (failed > 0) process.exit(1);
}

await main();
