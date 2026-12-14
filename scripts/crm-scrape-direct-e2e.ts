// CRM direct scrape executor end to end proof. Synthetic data only.
// A local mock server is the only scrape target. No real network scrape,
// no live stack, no message sent. Extraction, dedup, protected leads,
// enrichment fill only, force on and off, manual and random intervals,
// robots, timeout, non HTML, 429 cooldown, and LinkedIn refusal are
// proved against the mock counts and the stored leads.
// Usage: bun scripts/crm-scrape-direct-e2e.ts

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
const RUNNER = { pollMs: 100, claimDelayMs: 0, maxPerCycle: 5, timeoutMs: 120000, staleMs: 120000 };

function record<T>(payload: T): T {
  payloads.push(payload);
  return payload;
}

function ldPage(businesses: unknown[]): string {
  return `<html><head><title>Daftar</title><script type="application/ld+json">${JSON.stringify(businesses)}</script></head><body>Daftar sintetis</body></html>`;
}

async function main(): Promise<void> {
  const kit = makeLicenceKit();
  const helpers = await buildWhatsappHelpers("crm-scrape-direct");
  const root = await mkdtemp(join(tmpdir(), "crm-scrape-direct-"));
  let runtime: CrmStudioRuntime | null = null;
  const hits = new Map<string, number>();
  const server: Server = createServer((req, res) => {
    const path = (req.url ?? "/").split("?")[0] ?? "/";
    hits.set(path, (hits.get(path) ?? 0) + 1);
    const host = req.headers.host ?? "";
    if (path === "/robots.txt") {
      res.writeHead(200, { "content-type": "text/plain" });
      res.end(host.startsWith("127.0.0.3") ? "User-agent: *\nDisallow: /\n" : "User-agent: *\nDisallow: /private\n");
    } else if (path === "/listing") {
      res.writeHead(200, { "content-type": "text/html" });
      res.end(
        ldPage([
          {
            "@type": "Restaurant",
            name: "Resto Baru Sintetis",
            telephone: "0812-0000-0500",
            email: "halo@restobaru.id",
            address: { streetAddress: "Jalan Sintetis 1", addressLocality: "Surabaya" },
            sameAs: ["https://www.instagram.com/restobaru"],
          },
          { "@type": "Restaurant", name: "Resto Duplikat", telephone: "0812-0000-0401" },
          { "@type": "Restaurant", name: "Resto Tertahan", telephone: "0812-0000-0402" },
          { "@type": "Restaurant", name: "Resto Blokir", telephone: "0812-0000-0403" },
          { "@type": "Restaurant", name: "Resto Berhenti", telephone: "0812-0000-0404" },
        ]),
      );
    } else if (path === "/single") {
      res.writeHead(200, { "content-type": "text/html" });
      res.end(
        `<html><head><title>Resto Tunggal</title></head><body><h1>Resto Tunggal Sintetis</h1>` +
          `<a href="tel:+6281200000502">Telepon</a> <a href="mailto:halo@restotunggal.id">Email</a>` +
          `<a href="https://www.instagram.com/restotunggal">Instagram</a>` +
          `<address>Jalan Tunggal 2, Surabaya</address></body></html>`,
      );
    } else if (path === "/registry") {
      res.writeHead(200, { "content-type": "text/html" });
      res.end(
        ldPage([
          {
            "@type": "Restaurant",
            name: "Resto Registry Baru",
            telephone: "0812-0000-0501",
            url: `http://${host}/registry-baru`,
          },
        ]),
      );
    } else if (path === "/enrich") {
      res.writeHead(200, { "content-type": "text/html" });
      res.end(
        ldPage([
          {
            "@type": "Restaurant",
            name: "Resto Enrich",
            telephone: "0812-0000-0999",
            email: "halo@restoenrich.id",
            address: { streetAddress: "Jalan Enrich 3", addressLocality: "Gresik" },
            sameAs: ["https://www.instagram.com/restoenrich"],
          },
        ]),
      );
    } else if (path === "/private") {
      res.writeHead(200, { "content-type": "text/html" });
      res.end("<html><body><h1>Rahasia</h1></body></html>");
    } else if (path === "/plain") {
      res.writeHead(200, { "content-type": "text/plain" });
      res.end("bukan halaman web");
    } else if (path === "/slow") {
      setTimeout(() => {
        res.writeHead(200, { "content-type": "text/html" });
        res.end("<html><body>Lambat</body></html>");
      }, 6000);
    } else if (path === "/limited") {
      res.writeHead(429, { "retry-after": "120", "content-type": "text/plain" });
      res.end("slow down");
    } else if (/^\/(m|r)\d+$/.test(path) || path === "/enrich-held") {
      res.writeHead(200, { "content-type": "text/html" });
      res.end(`<html><body><h1>Halaman ${path}</h1></body></html>`);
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
  const base3 = `http://127.0.0.3:${port}`;
  const hit = (path: string): number => hits.get(path) ?? 0;

  try {
    const seed = createCrmDatabase({ dataDir: join(root, "database"), backupDir: join(root, "backups") });
    await seed.start();
    const insertId = async (sql: string, params: unknown[]): Promise<string> => {
      const rows = await seed.query<{ id: string }>(sql, params);
      return rows.rows[0]?.id ?? "";
    };
    const makeLead = async (input: {
      name: string;
      phone: string;
      website?: string | null;
      held?: boolean;
      stage?: string;
      source?: string;
      group?: string | null;
      optout?: boolean;
    }): Promise<string> => {
      const id = await insertId(
        "INSERT INTO leads (nama, telepon, website, kota, kategori, sumber, asal_grup, tertahan) " +
          "VALUES ($1, $2, $3, 'Surabaya', 'restoran', $4, $5, $6) RETURNING id::text AS id",
        [
          input.name,
          input.phone,
          input.website ?? null,
          input.source ?? "maps",
          input.group ?? null,
          input.held ?? false,
        ],
      );
      await seed.execute("INSERT INTO lead_stages (lead_id, kategori) VALUES ($1::uuid, $2)", [
        id,
        input.stage ?? "cold",
      ]);
      if (input.optout) {
        await seed.execute(
          "INSERT INTO messages (lead_id, arah, isi, channel, status, intent) VALUES ($1::uuid, 'masuk', 'berhenti', 'whatsapp', 'diterima', 'berhenti')",
          [id],
        );
      }
      return id;
    };
    await makeLead({ name: "Resto Duplikat Lama", phone: "6281200000401" });
    await makeLead({ name: "Resto Tertahan Lama", phone: "6281200000402", held: true });
    await makeLead({ name: "Resto Blokir Lama", phone: "6281200000403", stage: "blokir" });
    await makeLead({ name: "Resto Berhenti Lama", phone: "6281200000404", optout: true });
    const enrichId = await makeLead({ name: "Resto Enrich", phone: "6281200000405", website: `${base}/enrich` });
    const enrichHeldId = await makeLead({
      name: "Resto Enrich Tertahan",
      phone: "6281200000406",
      website: `${base}/enrich-held`,
      held: true,
    });
    const enrichBlockedId = await makeLead({
      name: "Resto Enrich Blokir",
      phone: "6281200000407",
      website: `${base}/enrich-held`,
      stage: "blokir",
    });
    const enrichOptoutId = await makeLead({
      name: "Resto Enrich Berhenti",
      phone: "6281200000408",
      website: `${base}/enrich-held`,
      optout: true,
    });
    const noWebId = await makeLead({ name: "Resto Tanpa Situs", phone: "6281200000409" });
    const manualIds = [
      await makeLead({ name: "Resto Manual Satu", phone: "6281200000410", website: `${base}/m1` }),
      await makeLead({ name: "Resto Manual Dua", phone: "6281200000411", website: `${base}/m2` }),
    ];
    const randomIds: string[] = [];
    for (let i = 1; i <= 8; i += 1) {
      randomIds.push(await makeLead({ name: `Resto Acak ${i}`, phone: `628120000042${i}`, website: `${base}/r${i}` }));
    }
    await makeLead({
      name: "Resto Registry Lama",
      phone: "6281200000430",
      website: `${base}/registry`,
      source: "maps",
      group: "GrupA",
    });
    await seed.stop();

    runtime = makeRuntime({
      rootDir: root,
      account: "owner@example.com",
      launcher: helpers.launcher,
      fake: helpers.fake,
      publicKeyHex: kit.publicKeyHex,
      crmJobRunner: RUNNER,
      crmScrape: {
        officialApiSources: [],
        apifyConnected: false,
        randomIntervalMs: [50, 400],
        timeoutMs: 5000,
        maxBytes: 100000,
        allowHosts: [`127.0.0.1:${port}`, `127.0.0.2:${port}`, `127.0.0.3:${port}`],
      },
    });
    const rt = runtime;
    const act = record(await rt.activate());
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
        45000,
      );
    const resultOf = async (id: string) => {
      const config = rt.mcpServers().find((entry) => entry.name === "crm-scrape");
      if (!config) return {};
      const result = await mcpToolText(config, "scrape_status", { job_id: id });
      try {
        const data = asRecord(JSON.parse(result.text));
        return asRecord(asRecord(asRecord(data.job).progres).result);
      } catch {
        return {};
      }
    };
    const enqueue = async (job: { kind: string; [key: string]: unknown }): Promise<string> => {
      const result = record(await rt.enqueueWorkerJob(job));
      return result.ok ? result.jobId : "";
    };

    // 1. Force off parks with zero network, robots included.
    const listing = await enqueue({ kind: "scrape", source: "maps", url: `${base}/listing` });
    const parked = listing !== "" && (await waitJob(listing, "jeda", "scrape_force_required"));
    checks.check(
      "force off parks scrape, mock sees zero requests",
      act.state === "active" && parked && hit("/listing") === 0 && hit("/robots.txt") === 0,
      `hits=${JSON.stringify([...hits.entries()])}`,
    );

    // 2. Force on. The listing extracts five candidates. One is new and
    // enters Cold. Duplicate, held, blocked, and opt out stay untouched.
    const on = record(await rt.setScrapeSettings({ forceEnabled: true, forceConfirmed: true, intervalMs: null }));
    const listingDone = await waitJob(listing, "selesai");
    const listingResult = await resultOf(listing);
    checks.check(
      "listing extracts, one new lead, protected counted",
      on.forceEnabled &&
        listingDone &&
        listingResult.parsed === true &&
        listingResult.found === 5 &&
        listingResult.inserted === 1 &&
        listingResult.duplicates === 1 &&
        listingResult.skippedHeld === 1 &&
        listingResult.skippedBlocked === 1 &&
        listingResult.skippedOptout === 1 &&
        listingResult.leads === 1 &&
        listingResult.intervalMode === "random" &&
        Array.isArray(listingResult.intervalsUsed) &&
        listingResult.intervalsUsed.every((v) => typeof v === "number" && v >= 50 && v <= 400),
      JSON.stringify(listingResult),
    );

    // 3. A single page extracts from heading and links. A second run is
    // a duplicate and inserts nothing twice.
    const single = await enqueue({ kind: "scrape", source: "maps", url: `${base}/single` });
    const singleDone = single !== "" && (await waitJob(single, "selesai"));
    const singleResult = await resultOf(single);
    const singleAgain = await enqueue({ kind: "scrape", source: "maps", url: `${base}/single` });
    const singleAgainDone = singleAgain !== "" && (await waitJob(singleAgain, "selesai"));
    const singleAgainResult = await resultOf(singleAgain);
    checks.check(
      "single page inserts once, rerun duplicates",
      singleDone &&
        singleResult.inserted === 1 &&
        singleAgainDone &&
        singleAgainResult.inserted === 0 &&
        singleAgainResult.duplicates === 1,
      `first=${JSON.stringify(singleResult)} second=${JSON.stringify(singleAgainResult)}`,
    );

    // 4. Robots disallow stops before the page. A whole host disallow on
    // another origin also stops. The private page is never requested.
    const priv = await enqueue({ kind: "scrape", source: "maps", url: `${base}/private` });
    const privDone = priv !== "" && (await waitJob(priv, "gagal", "scrape_robots_disallowed"));
    const whole = await enqueue({ kind: "scrape", source: "maps", url: `${base3}/single` });
    const wholeDone = whole !== "" && (await waitJob(whole, "gagal", "scrape_robots_disallowed"));
    checks.check(
      "robots disallow stops honest, page never requested",
      privDone && wholeDone && hit("/private") === 0 && hit("/single") === 2,
      `hits=${JSON.stringify([...hits.entries()])}`,
    );

    // 5. Non HTML and timeout stop honest with their own codes.
    const plain = await enqueue({ kind: "scrape", source: "maps", url: `${base}/plain` });
    const plainDone = plain !== "" && (await waitJob(plain, "gagal", "scrape_not_html"));
    const slow = await enqueue({ kind: "scrape", source: "maps", url: `${base}/slow` });
    const slowDone = slow !== "" && (await waitJob(slow, "gagal", "scrape_fetch_failed"));
    const slowResult = await resultOf(slow);
    checks.check(
      "non HTML and timeout stop honest",
      plainDone && slowDone && slowResult.detail === "timeout",
      JSON.stringify(slowResult),
    );

    // 6. A source job without a URL uses the registered target website.
    // A source with no registered website fails scrape_no_target.
    const registry = await enqueue({ kind: "scrape", source: "maps", group: "GrupA" });
    const registryDone = registry !== "" && (await waitJob(registry, "selesai"));
    const registryResult = await resultOf(registry);
    const noTarget = await enqueue({ kind: "scrape", source: "instagram", group: "GrupTidakAda" });
    const noTargetDone = noTarget !== "" && (await waitJob(noTarget, "gagal", "scrape_no_target"));
    const noTargetResult = await resultOf(noTarget);
    checks.check(
      "registered target resolves, missing target fails honest",
      registryDone &&
        registryResult.inserted === 1 &&
        noTargetDone &&
        noTargetResult.network === false &&
        noTargetResult.requests === 0,
      `registry=${JSON.stringify(registryResult)} noTarget=${JSON.stringify(noTargetResult)}`,
    );

    // 7. LinkedIn is never requested.
    const linkedin = await enqueue({
      kind: "scrape",
      source: "maps",
      url: "https://www.linkedin.com/company/sintetis",
    });
    const linkedinDone = linkedin !== "" && (await waitJob(linkedin, "gagal", "scrape_linkedin_manual_only"));
    const linkedinResult = await resultOf(linkedin);
    checks.check(
      "LinkedIn manual only, zero requests",
      linkedinDone && linkedinResult.network === false && linkedinResult.requests === 0,
      JSON.stringify(linkedinResult),
    );

    // 8. Enrichment fills empty fields only. Held, blocked, opt out, and
    // no website leads are counted and never fetched.
    const enrich = await enqueue({
      kind: "enrichment",
      preset: "Hemat",
      batas: 50,
      lead_ids: [enrichId, enrichHeldId, enrichBlockedId, enrichOptoutId, noWebId],
    });
    const enrichDone = enrich !== "" && (await waitJob(enrich, "selesai"));
    const enrichResult = await resultOf(enrich);
    checks.check(
      "enrichment fills one lead, protected skipped unfetched",
      enrichDone &&
        enrichResult.enriched === 1 &&
        Number(enrichResult.fieldsFilled) >= 4 &&
        enrichResult.skippedHeld === 1 &&
        enrichResult.skippedBlocked === 1 &&
        enrichResult.skippedOptout === 1 &&
        enrichResult.skippedNoWebsite === 1 &&
        hit("/enrich") === 1 &&
        hit("/enrich-held") === 0,
      JSON.stringify(enrichResult),
    );

    // 9. Manual interval is recorded and measured between requests.
    record(await rt.setScrapeSettings({ forceEnabled: true, forceConfirmed: true, intervalMs: 2000 }));
    const manualStart = Date.now();
    const manual = await enqueue({ kind: "enrichment", preset: "Hemat", batas: 50, lead_ids: manualIds });
    const manualDone = manual !== "" && (await waitJob(manual, "selesai"));
    const manualElapsed = Date.now() - manualStart;
    const manualResult = await resultOf(manual);
    checks.check(
      "manual interval recorded and honoured",
      manualDone &&
        manualResult.intervalMode === "manual" &&
        manualResult.intervalMs === 2000 &&
        Array.isArray(manualResult.intervalsUsed) &&
        manualResult.intervalsUsed.length === 2 &&
        manualResult.intervalsUsed.every((v) => v === 2000) &&
        manualElapsed >= 1800,
      `elapsed=${manualElapsed} result=${JSON.stringify(manualResult)}`,
    );

    // 10. Empty interval draws random per request inside the range and
    // does not repeat one fixed pattern across the sample.
    record(await rt.setScrapeSettings({ forceEnabled: true, forceConfirmed: true, intervalMs: null }));
    const randomJob = await enqueue({ kind: "enrichment", preset: "Hemat", batas: 50, lead_ids: randomIds });
    const randomDone = randomJob !== "" && (await waitJob(randomJob, "selesai"));
    const randomResult = await resultOf(randomJob);
    const intervals = Array.isArray(randomResult.intervalsUsed)
      ? randomResult.intervalsUsed.filter((v): v is number => typeof v === "number")
      : [];
    checks.check(
      "random interval per request, in range, no fixed pattern",
      randomDone &&
        randomResult.intervalMode === "random" &&
        randomResult.intervalMs === null &&
        intervals.length === 8 &&
        intervals.every((v) => v >= 50 && v <= 400) &&
        new Set(intervals).size >= 3,
      `intervals=${JSON.stringify(intervals)}`,
    );

    // 11. An aggressive manual interval is refused by the settings path.
    let refused = false;
    try {
      const bad = record(await rt.setScrapeSettings({ forceEnabled: true, forceConfirmed: true, intervalMs: 500 }));
      refused = bad.intervalMs !== 500;
    } catch {
      refused = true;
    }
    const afterBad = record(await rt.scrapeSettings());
    checks.check(
      "aggressive interval refused, random stays",
      refused && afterBad.intervalMs === null && afterBad.forceEnabled,
      JSON.stringify(afterBad),
    );

    // 12. 429 with Retry-After stops. The same host then parks in
    // cooldown with no new request.
    const limited = await enqueue({ kind: "scrape", source: "maps", url: `${base2}/limited` });
    const limitedDone = limited !== "" && (await waitJob(limited, "gagal", "scrape_rate_limited"));
    const limitedResult = await resultOf(limited);
    const cooldown = await enqueue({ kind: "scrape", source: "maps", url: `${base2}/single` });
    const cooldownParked = cooldown !== "" && (await waitJob(cooldown, "jeda", "scrape_host_cooldown"));
    checks.check(
      "429 stops honest, host cools down, no retry",
      limitedDone && limitedResult.retryAfterSeconds === 120 && cooldownParked && hit("/limited") === 1,
      JSON.stringify(limitedResult),
    );

    // 13. Force off again parks the next job with no new request.
    const singleBefore = hit("/single");
    record(await rt.setScrapeSettings({ forceEnabled: false, forceConfirmed: false, intervalMs: null }));
    const afterOff = await enqueue({ kind: "scrape", source: "maps", url: `${base}/single` });
    const afterOffParked = afterOff !== "" && (await waitJob(afterOff, "jeda", "scrape_force_required"));
    checks.check(
      "force off again parks, mock untouched",
      afterOffParked && hit("/single") === singleBefore,
      `hits=${hit("/single")} before=${singleBefore}`,
    );

    // 14. Payloads stay clean and nothing was sent.
    const overview = record(await rt.studioOverview());
    const serialized = JSON.stringify(payloads);
    checks.check(
      "payloads clean, no drafts",
      payloadClean(payloads, [root]) && !serialized.includes("127.0.0.1") && overview.drafts.length === 0,
      `payloads=${payloads.length} drafts=${overview.drafts.length}`,
    );

    await rt.stop();
    runtime = null;

    // 15. Stored leads prove the writes. New leads sit in Cold with the
    // extracted fields. Enrichment filled empty fields and kept the
    // existing phone and city. Protected leads keep their old values.
    const verify = createCrmDatabase({ dataDir: join(root, "database"), backupDir: join(root, "backups") });
    await verify.start();
    const leadByPhone = async (phone: string) => {
      const rows = await verify.query<{
        nama: string;
        telepon: string;
        telepon_lain: string | null;
        email: string | null;
        alamat: string | null;
        kota: string | null;
        sosial: Record<string, string>;
        handle: string | null;
        stage: string;
      }>(
        "SELECT l.nama, l.telepon, l.telepon_lain, l.email, l.alamat, l.kota, l.sosial, l.handle, s.kategori AS stage " +
          "FROM leads l LEFT JOIN lead_stages s ON s.lead_id = l.id WHERE l.telepon = $1",
        [phone],
      );
      return rows.rows[0];
    };
    const baru = await leadByPhone("6281200000500");
    const tunggal = await leadByPhone("6281200000502");
    const enriched = await leadByPhone("6281200000405");
    const held = await leadByPhone("6281200000402");
    const countRows = await verify.query<{ n: number }>(
      "SELECT count(*)::int AS n FROM leads WHERE telepon = '6281200000502'",
      [],
    );
    const settingsRows = await verify.query<{ force_enabled: boolean; interval_ms: number | null }>(
      "SELECT force_enabled, interval_ms FROM scrape_consent WHERE id = 1",
      [],
    );
    checks.check(
      "stored leads prove Cold insert and fill only enrichment",
      baru?.stage === "cold" &&
        baru?.email === "halo@restobaru.id" &&
        baru?.kota === "Surabaya" &&
        tunggal?.stage === "cold" &&
        countRows.rows[0]?.n === 1 &&
        enriched?.telepon_lain === "6281200000999" &&
        enriched?.email === "halo@restoenrich.id" &&
        enriched?.kota === "Surabaya" &&
        held?.email === null &&
        settingsRows.rows[0]?.force_enabled === false,
      JSON.stringify({ baru, tunggal, enriched, held, settings: settingsRows.rows[0] }),
    );
    await verify.stop();
  } finally {
    if (runtime) await runtime.stop().catch(() => undefined);
    server.closeAllConnections?.();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await rm(root, { recursive: true, force: true });
  }

  const failed = await checks.finish("crm-scrape-direct-e2e");
  if (failed > 0) process.exit(1);
}

await main();
