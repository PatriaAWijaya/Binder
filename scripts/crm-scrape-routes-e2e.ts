// CRM scrape route end to end proof. Synthetic data only.
// A local mock server is the only scrape target. No real network scrape,
// no live stack, no message sent. Route order, force park and release,
// force off, polite stop on 429 and block, size cap, LinkedIn refusal, and
// old verdict jobs running again are proved against the mock counts.
// Usage: bun scripts/crm-scrape-routes-e2e.ts

import { mkdtemp, rm } from "node:fs/promises";
import { createServer, type Server } from "node:http";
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
const RUNNER = { pollMs: 100, claimDelayMs: 0, maxPerCycle: 5, timeoutMs: 60000, staleMs: 60000 };

function record<T>(payload: T): T {
  payloads.push(payload);
  return payload;
}

async function main(): Promise<void> {
  const kit = makeLicenceKit();
  const helpers = await buildWhatsappHelpers("crm-scrape-routes");
  const root = await mkdtemp(join(tmpdir(), "crm-scrape-routes-"));
  let runtime: CrmStudioRuntime | null = null;
  const hits = new Map<string, number>();
  const server: Server = createServer((req, res) => {
    const path = (req.url ?? "/").split("?")[0] ?? "/";
    hits.set(path, (hits.get(path) ?? 0) + 1);
    if (path === "/ok") {
      res.writeHead(200, { "content-type": "text/html" });
      res.end("<html><body>Resto Sintetis</body></html>");
    } else if (path === "/redirect") {
      res.writeHead(302, { location: "/ok" });
      res.end();
    } else if (path === "/to-linkedin") {
      res.writeHead(302, { location: "https://www.linkedin.com/company/sintetis" });
      res.end();
    } else if (path === "/blocked") {
      res.writeHead(403, { "content-type": "text/plain" });
      res.end("no");
    } else if (path === "/limited") {
      res.writeHead(429, { "retry-after": "120", "content-type": "text/plain" });
      res.end("slow down");
    } else if (path === "/big") {
      const body = "x".repeat(8192);
      res.writeHead(200, { "content-type": "text/plain", "content-length": String(body.length) });
      res.end(body);
    } else {
      res.writeHead(404, { "content-type": "text/plain" });
      res.end("missing");
    }
  });
  await new Promise<void>((resolve) => server.listen(0, "0.0.0.0", resolve));
  const address = server.address();
  const port = typeof address === "object" && address !== null ? address.port : 0;
  const base = `http://127.0.0.1:${port}`;
  const base2 = `http://127.0.0.2:${port}`;
  const hit = (path: string): number => hits.get(path) ?? 0;

  const make = (flags: boolean): CrmStudioRuntime =>
    makeRuntime({
      rootDir: root,
      account: "owner@example.com",
      launcher: helpers.launcher,
      fake: helpers.fake,
      publicKeyHex: kit.publicKeyHex,
      crmJobRunner: RUNNER,
      crmScrape: {
        officialApiSources: flags ? ["maps"] : [],
        apifyConnected: flags,
        randomIntervalMs: [50, 120],
        timeoutMs: 5000,
        maxBytes: 4096,
        allowHosts: [`127.0.0.1:${port}`, `127.0.0.2:${port}`],
      },
    });

  try {
    // Seed leads and old parked verdict jobs before activation.
    const seed = createCrmDatabase({ dataDir: join(root, "database"), backupDir: join(root, "backups") });
    await seed.start();
    const insertId = async (sql: string, params: unknown[]): Promise<string> => {
      const rows = await seed.query<{ id: string }>(sql, params);
      return rows.rows[0]?.id ?? "";
    };
    const makeLead = async (name: string, phone: string, website: string | null, held: boolean): Promise<void> => {
      const id = await insertId(
        "INSERT INTO leads (nama, telepon, website, kota, kategori, sumber, tertahan) " +
          "VALUES ($1, $2, $3, 'Surabaya', 'restoran', 'maps', $4) RETURNING id::text AS id",
        [name, phone, website, held],
      );
      await seed.execute("INSERT INTO lead_stages (lead_id, kategori) VALUES ($1::uuid, 'cold')", [id]);
    };
    await makeLead("Resto Jalur Satu", "6281200000301", `${base}/ok`, false);
    await makeLead("Resto Jalur Tertahan", "6281200000302", `${base}/ok`, true);
    await makeLead("Resto Jalur Tanpa Situs", "6281200000303", null, false);
    const oldScrape = await insertId(
      "INSERT INTO scrape_jobs (job_jenis, sumber, mode, parameter, status, galat) " +
        "VALUES ('scrape', 'maps', 'antre-runner', $1::jsonb, 'jeda', 'scrape_awaiting_verdict') " +
        "RETURNING id::text AS id",
      [JSON.stringify({ source: "maps", url: `${base}/ok` })],
    );
    const oldEnrichment = await insertId(
      "INSERT INTO scrape_jobs (job_jenis, sumber, mode, parameter, status, galat) " +
        "VALUES ('enrichment', 'leads', 'enrichment:Hemat', $1::jsonb, 'jeda', 'enrichment_awaiting_verdict') " +
        "RETURNING id::text AS id",
      [JSON.stringify({ preset: "Hemat", batas: 50, lead_ids: [] })],
    );
    await seed.stop();

    runtime = make(false);
    let rt = runtime;
    const settingsBefore = record(await rt.scrapeSettings());
    const act = record(await rt.activate());
    const settingsInitial = record(await rt.scrapeSettings());
    checks.check(
      "activate active, force scrape off yet",
      act.state === "active" &&
        settingsBefore.state === "inactive" &&
        !settingsBefore.forceEnabled &&
        settingsInitial.state === "active" &&
        !settingsInitial.forceEnabled &&
        settingsInitial.forceChangedAt === null &&
        settingsInitial.intervalMs === null,
      JSON.stringify({ settingsBefore, settingsInitial }),
    );

    const jobRow = async (id: string) => {
      const status = record(await rt.jobsStatus());
      return status.jobs.find((job) => job.id === id) ?? null;
    };
    const waitJob = async (id: string, state: string, reason?: string): Promise<boolean> =>
      waitFor(
        `job ${id} ${state} ${reason ?? ""}`,
        async () => {
          const row = await jobRow(id);
          return row !== null && row.state === state && (reason === undefined || row.reason === reason);
        },
        60000,
      );
    const progresOf = async (id: string) => {
      const config = rt.mcpServers().find((entry) => entry.name === "crm-scrape");
      if (!config) return {};
      const result = await mcpToolText(config, "scrape_status", { job_id: id });
      try {
        const data = asRecord(JSON.parse(result.text));
        return asRecord(asRecord(data.job).progres);
      } catch {
        return {};
      }
    };
    const resultOf = async (id: string) => asRecord((await progresOf(id)).result);
    const enqueue = async (job: { kind: string; [key: string]: unknown }): Promise<string> => {
      const result = record(await rt.enqueueWorkerJob(job));
      return result.ok ? result.jobId : "";
    };

    // 1. Old verdict jobs run again. Both park on force with zero mock
    // hits. Enrichment counts its targets honestly while parked.
    const oldParked = await waitJob(oldScrape, "jeda", "scrape_force_required");
    const enrichmentParked = await waitJob(oldEnrichment, "jeda", "scrape_force_required");
    const enrichmentResult = await resultOf(oldEnrichment);
    checks.check(
      "old verdict jobs run, both park on force, zero network",
      oldParked &&
        enrichmentParked &&
        hit("/ok") === 0 &&
        hit("/robots.txt") === 0 &&
        enrichmentResult.network === false &&
        enrichmentResult.eligibleTotal === 1 &&
        enrichmentResult.skippedHeld === 1 &&
        enrichmentResult.skippedNoWebsite === 1,
      `hits=${hit("/ok")} enrichment=${JSON.stringify(enrichmentResult)}`,
    );

    // 2. A fresh scrape job also parks on force. Mock stays untouched.
    const fresh = await enqueue({ kind: "scrape", source: "maps", url: `${base}/ok` });
    const freshParked = fresh !== "" && (await waitJob(fresh, "jeda", "scrape_force_required"));
    checks.check(
      "force off parks scrape, mock sees zero requests",
      freshParked && hit("/ok") === 0,
      `hits=${hit("/ok")}`,
    );

    // 3. Turn force on. Parked jobs release and fetch the fixture.
    const granted = record(await rt.setScrapeSettings({ forceEnabled: true, forceConfirmed: true, intervalMs: null }));
    const oldDone = await waitJob(oldScrape, "selesai");
    const freshDone = await waitJob(fresh, "selesai");
    const freshResult = await resultOf(fresh);
    const routes = Array.isArray(freshResult.routes) ? freshResult.routes.map((entry) => asRecord(entry)) : [];
    checks.check(
      "grant releases parked jobs, direct route, fallback recorded",
      granted.forceEnabled &&
        granted.forceChangedAt !== null &&
        granted.intervalMs === null &&
        oldDone &&
        freshDone &&
        hit("/ok") === 3 &&
        freshResult.route === "direct" &&
        freshResult.fetched === 1 &&
        freshResult.leads === 0 &&
        freshResult.network === true &&
        routes.length === 3 &&
        routes[0]?.reason === "official_api_not_connected" &&
        routes[1]?.reason === "apify_not_connected" &&
        routes[2]?.outcome === "chosen",
      `hits=${hit("/ok")} result=${JSON.stringify(freshResult)}`,
    );

    // 4. Turning force on twice keeps the first change time.
    const grantedAgain = record(
      await rt.setScrapeSettings({ forceEnabled: true, forceConfirmed: true, intervalMs: null }),
    );
    checks.check(
      "second force on keeps change time",
      grantedAgain.forceEnabled && grantedAgain.forceChangedAt === granted.forceChangedAt,
      JSON.stringify(grantedAgain),
    );

    // 5. Polite and honest stops while force is on.
    const redirectJob = await enqueue({ kind: "scrape", source: "maps", url: `${base}/redirect` });
    const redirectDone = redirectJob !== "" && (await waitJob(redirectJob, "selesai"));
    const redirectResult = await resultOf(redirectJob);
    const blockedJob = await enqueue({ kind: "scrape", source: "maps", url: `${base}/blocked` });
    const blockedDone = blockedJob !== "" && (await waitJob(blockedJob, "gagal", "scrape_blocked"));
    const bigJob = await enqueue({ kind: "scrape", source: "maps", url: `${base}/big` });
    const bigDone = bigJob !== "" && (await waitJob(bigJob, "gagal", "scrape_response_too_large"));
    const linkedinJob = await enqueue({
      kind: "scrape",
      source: "maps",
      url: "https://www.linkedin.com/company/sintetis",
    });
    const linkedinDone = linkedinJob !== "" && (await waitJob(linkedinJob, "gagal", "scrape_linkedin_manual_only"));
    const linkedinResult = await resultOf(linkedinJob);
    const toLinkedinJob = await enqueue({ kind: "scrape", source: "maps", url: `${base}/to-linkedin` });
    const toLinkedinDone =
      toLinkedinJob !== "" && (await waitJob(toLinkedinJob, "gagal", "scrape_linkedin_manual_only"));
    checks.check(
      "redirect fetched, block and size cap stop, LinkedIn never requested",
      redirectDone &&
        redirectResult.requests === 2 &&
        blockedDone &&
        bigDone &&
        linkedinDone &&
        linkedinResult.network === false &&
        linkedinResult.requests === 0 &&
        toLinkedinDone &&
        hit("/blocked") === 1 &&
        hit("/big") === 1,
      `hits=${JSON.stringify([...hits.entries()])}`,
    );

    // 6. No target address fails honestly, force or not.
    const noTarget = await enqueue({ kind: "scrape", source: "instagram", group: "Grup Sintetis" });
    const noTargetDone = noTarget !== "" && (await waitJob(noTarget, "gagal", "scrape_no_target"));
    const noTargetResult = await resultOf(noTarget);
    checks.check(
      "scrape without target fails honest, network false",
      noTargetDone && noTargetResult.network === false && noTargetResult.requests === 0,
      JSON.stringify(noTargetResult),
    );

    // 7. Force off. The next direct job parks again, mock unchanged.
    const okBefore = hit("/ok");
    const revoked = record(
      await rt.setScrapeSettings({ forceEnabled: false, forceConfirmed: false, intervalMs: null }),
    );
    const afterRevoke = await enqueue({ kind: "scrape", source: "maps", url: `${base}/ok` });
    const revokeParked = afterRevoke !== "" && (await waitJob(afterRevoke, "jeda", "scrape_force_required"));
    checks.check(
      "force off parks later direct jobs, mock untouched",
      !revoked.forceEnabled &&
        revoked.forceChangedAt !== granted.forceChangedAt &&
        revokeParked &&
        hit("/ok") === okBefore,
      `hits=${hit("/ok")} before=${okBefore}`,
    );

    // 8. Force on again, then 429 stops and the host cools down.
    record(await rt.setScrapeSettings({ forceEnabled: true, forceConfirmed: true, intervalMs: null }));
    const releasedAgain = await waitJob(afterRevoke, "selesai");
    const limitedJob = await enqueue({ kind: "scrape", source: "maps", url: `${base2}/limited` });
    const limitedDone = limitedJob !== "" && (await waitJob(limitedJob, "gagal", "scrape_rate_limited"));
    const limitedResult = await resultOf(limitedJob);
    const cooldownJob = await enqueue({ kind: "scrape", source: "maps", url: `${base2}/ok` });
    const cooldownParked = cooldownJob !== "" && (await waitJob(cooldownJob, "jeda", "scrape_host_cooldown"));
    checks.check(
      "429 stops honest, same host parks in cooldown, no retry",
      releasedAgain &&
        limitedDone &&
        limitedResult.retryAfterSeconds === 120 &&
        typeof limitedResult.cooldownUntil === "number" &&
        cooldownParked &&
        hit("/limited") === 1,
      `limited=${JSON.stringify(limitedResult)} hits=${hit("/limited")}`,
    );

    // 9. Restart with route flags set but no sealed credential. Force
    // persists on. Flags alone never connect a route, so the honest
    // not connected fallback is recorded and direct still fetches.
    await rt.stop();
    runtime = make(true);
    rt = runtime;
    const act2 = record(await rt.activate());
    const settingsAfterRestart = record(await rt.scrapeSettings());
    const flagJob = await enqueue({ kind: "scrape", source: "maps", url: `${base}/ok` });
    const flagDone = flagJob !== "" && (await waitJob(flagJob, "selesai"));
    const flagResult = await resultOf(flagJob);
    const flagRoutes = Array.isArray(flagResult.routes) ? flagResult.routes.map((entry) => asRecord(entry)) : [];
    checks.check(
      "restart keeps force, flags alone stay not connected, direct fetches",
      act2.state === "active" &&
        settingsAfterRestart.forceEnabled &&
        flagDone &&
        flagRoutes[0]?.reason === "official_api_not_connected" &&
        flagRoutes[1]?.reason === "apify_not_connected" &&
        flagResult.route === "direct" &&
        flagResult.fetched === 1,
      JSON.stringify(flagResult),
    );

    // 10. Payloads stay clean. Sent stays zero, no drafts were made.
    const overview = record(await rt.studioOverview());
    const serialized = JSON.stringify(payloads);
    checks.check(
      "payloads clean, no drafts, lead total unchanged",
      payloadClean(payloads, [root]) &&
        !serialized.includes("127.0.0.1") &&
        overview.drafts.length === 0 &&
        overview.funnel.total === 3,
      `payloads=${payloads.length} drafts=${overview.drafts.length} total=${overview.funnel.total}`,
    );

    await rt.stop();
    runtime = null;
  } finally {
    if (runtime) await runtime.stop().catch(() => undefined);
    server.closeAllConnections?.();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await rm(root, { recursive: true, force: true });
  }

  const failed = await checks.finish("crm-scrape-routes-e2e");
  if (failed > 0) process.exit(1);
}

await main();
