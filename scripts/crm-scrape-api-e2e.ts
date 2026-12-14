// CRM official API and Apify scrape routes end to end proof. Synthetic
// data only. A local mock server imitates the official endpoints and the
// Apify API. No real network target, no live stack, no message sent.
// Sealed credentials, honest status, connection tests, route order,
// fallback, force parking, delete, and agent refusal are proved against
// the mock counts, the stored leads, the logs, and every payload.
// Usage: bun scripts/crm-scrape-api-e2e.ts

import { mkdtemp, readFile, rm } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createCrmDatabase } from "../plugins/crm-studio/foundation/database/src/index";
import type { CrmStudioRuntime } from "../src/main/crm-studio-runtime";
import {
  asRecord,
  buildWhatsappHelpers,
  Checks,
  fakeLicenceCipher,
  isRecord,
  type JsonRecord,
  makeLicenceKit,
  makeRuntime,
  mcpToolText,
  payloadClean,
  readLogs,
  waitFor,
} from "./crm-e2e-shared";

const checks = new Checks();
const payloads: unknown[] = [];
const RUNNER = { pollMs: 100, claimDelayMs: 0, maxPerCycle: 5, timeoutMs: 120000, staleMs: 120000 };
const MAPS_KEY = "fixture-maps-key-0001";
const TELEGRAM_TOKEN = "123456:fixture-telegram-token";
const GRAPH_TOKEN = "fixture-graph-token-0001";
const APIFY_TOKEN = "fixture-apify-token-0001";
const BAD_TOKEN = "fixture-bad-token-9999";
const SECRETS = [MAPS_KEY, TELEGRAM_TOKEN, GRAPH_TOKEN, APIFY_TOKEN, BAD_TOKEN];

function record<T>(payload: T): T {
  payloads.push(payload);
  return payload;
}

async function main(): Promise<void> {
  const kit = makeLicenceKit();
  const helpers = await buildWhatsappHelpers("crm-scrape-api");
  const root = await mkdtemp(join(tmpdir(), "crm-scrape-api-"));
  let runtime: CrmStudioRuntime | null = null;
  const hits = new Map<string, number>();
  const seenUrls: string[] = [];
  const apifyAuth: string[] = [];
  const runs = new Map<string, { actor: string; polls: number }>();
  let runSeq = 0;

  const server: Server = createServer((req, res) => {
    const url = req.url ?? "/";
    const path = url.split("?")[0] ?? "/";
    seenUrls.push(url);
    hits.set(path, (hits.get(path) ?? 0) + 1);
    const json = (status: number, body: unknown) => {
      res.writeHead(status, { "content-type": "application/json" });
      res.end(JSON.stringify(body));
    };
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
    });
    req.on("end", () => {
      let body: JsonRecord = {};
      try {
        body = isRecord(JSON.parse(raw || "{}")) ? JSON.parse(raw || "{}") : {};
      } catch {
        body = {};
      }
      if (path === "/robots.txt") {
        res.writeHead(200, { "content-type": "text/plain" });
        res.end("User-agent: *\nAllow: /\n");
      } else if (path === "/listing") {
        res.writeHead(200, { "content-type": "text/html" });
        res.end(
          `<html><head><title>Daftar</title><script type="application/ld+json">` +
            JSON.stringify([
              {
                "@type": "Restaurant",
                name: "Resto Direct Sintetis",
                telephone: "0812-0000-0700",
                email: "halo@restodirect.id",
                address: { streetAddress: "Jalan Direct 1", addressLocality: "Surabaya" },
              },
            ]) +
            `</script></head><body>Daftar sintetis</body></html>`,
        );
      } else if (path === "/v1/places:searchText") {
        if (req.headers["x-goog-api-key"] !== MAPS_KEY) {
          json(400, { error: { status: "INVALID_ARGUMENT", details: [{ reason: "API_KEY_INVALID" }] } });
        } else if (String(body.textQuery ?? "").includes("GagalApify")) {
          json(500, { error: { status: "INTERNAL" } });
        } else if (body.textQuery === "test") {
          json(200, { places: [] });
        } else {
          const place = (name: string, phone: string) => ({
            id: `place-${phone}`,
            displayName: { text: name },
            formattedAddress: "Jalan API 1, Surabaya",
            internationalPhoneNumber: phone,
            websiteUri: "https://restoapi.id",
          });
          json(200, {
            places: [
              place("Resto API Baru", "+62 812-0000-0600"),
              place("Resto API Duplikat", "+62 812-0000-0401"),
              place("Resto API Tertahan", "+62 812-0000-0402"),
              place("Resto API Blokir", "+62 812-0000-0403"),
              place("Resto API Berhenti", "+62 812-0000-0404"),
            ],
          });
        }
      } else if (path.startsWith("/bot")) {
        if (!path.startsWith(`/bot${TELEGRAM_TOKEN}/`)) {
          json(401, { ok: false, error_code: 401, description: "Unauthorized" });
        } else if (path.endsWith("/getMe")) {
          json(200, { ok: true, result: { id: 1, username: "fixture_bot" } });
        } else if (path.endsWith("/getChat")) {
          json(200, {
            ok: true,
            result: {
              id: -1001,
              title: "Komunitas Resto Sintetis",
              username: "komunitasresto",
              description: "Hubungi 0812-0000-0601 atau halo@komunitasresto.id https://komunitasresto.id",
            },
          });
        } else {
          json(404, { ok: false, error_code: 404 });
        }
      } else if (path === "/me") {
        if (req.headers.authorization !== `Bearer ${GRAPH_TOKEN}`) {
          json(401, { error: { code: 190, message: "bad token" } });
        } else {
          json(200, { id: "me-1" });
        }
      } else if (path === "/ig-fixture-1") {
        if (req.headers.authorization !== `Bearer ${GRAPH_TOKEN}`) {
          json(401, { error: { code: 190 } });
        } else if (url.includes("business_discovery")) {
          json(200, {
            id: "ig-fixture-1",
            business_discovery: {
              id: "ig-2",
              username: "restoig",
              name: "Resto IG Sintetis",
              biography: "Pesan 0812-0000-0602",
              website: "https://restoig.id",
            },
          });
        } else {
          json(200, { id: "ig-fixture-1", username: "pemilik" });
        }
      } else if (path === "/restofb") {
        if (req.headers.authorization !== `Bearer ${GRAPH_TOKEN}`) {
          json(401, { error: { code: 190 } });
        } else {
          json(200, {
            id: "page-1",
            name: "Resto FB Sintetis",
            username: "restofb",
            phone: "+62 812-0000-0603",
            website: "https://restofb.id",
            location: { street: "Jalan FB 1", city: "Surabaya" },
          });
        }
      } else if (path.startsWith("/v2/")) {
        apifyAuth.push(String(req.headers.authorization ?? ""));
        if (req.headers.authorization !== `Bearer ${APIFY_TOKEN}`) {
          json(401, { error: { type: "unauthorized" } });
        } else if (path === "/v2/users/me") {
          json(200, { data: { id: "user-1", username: "fixture" } });
        } else if (/^\/v2\/acts\/[^/]+\/runs$/.test(path)) {
          const actor = decodeURIComponent(path.split("/")[3] ?? "");
          runSeq += 1;
          const id = `run-${runSeq}`;
          runs.set(id, { actor, polls: 0 });
          json(201, { data: { id, status: "RUNNING" } });
        } else if (/^\/v2\/actor-runs\/[^/]+$/.test(path)) {
          const id = path.split("/")[3] ?? "";
          const run = runs.get(id);
          if (!run) {
            json(404, { error: { type: "not-found" } });
          } else if (run.actor.includes("slow")) {
            json(200, { data: { id, status: "RUNNING" } });
          } else {
            run.polls += 1;
            if (run.polls < 2) {
              json(200, { data: { id, status: "RUNNING" } });
            } else {
              json(200, { data: { id, status: "SUCCEEDED", defaultDatasetId: `ds-${id}` } });
            }
          }
        } else if (/^\/v2\/actor-runs\/[^/]+\/abort$/.test(path)) {
          json(200, { data: { status: "ABORTING" } });
        } else if (/^\/v2\/datasets\/[^/]+\/items$/.test(path)) {
          json(200, [
            {
              title: "Resto Apify Sintetis",
              phone: "0812-0000-0604",
              email: "halo@restoapify.id",
              website: "https://restoapify.id",
              address: "Jalan Apify 1",
              city: "Surabaya",
              instagram: "restoapify",
            },
            { title: "Resto Apify Duplikat", phone: "0812-0000-0401" },
          ]);
        } else {
          json(404, { error: { type: "not-found" } });
        }
      } else {
        res.writeHead(404, { "content-type": "text/plain" });
        res.end("missing");
      }
    });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  const port = typeof address === "object" && address !== null ? address.port : 0;
  const base = `http://127.0.0.1:${port}`;
  const hit = (path: string): number => hits.get(path) ?? 0;

  try {
    const seed = createCrmDatabase({ dataDir: join(root, "database"), backupDir: join(root, "backups") });
    await seed.start();
    const makeLead = async (name: string, phone: string, held = false, stage = "cold", optout = false) => {
      const rows = await seed.query<{ id: string }>(
        "INSERT INTO leads (nama, telepon, kota, kategori, sumber, tertahan) " +
          "VALUES ($1, $2, 'Surabaya', 'restoran', 'maps', $3) RETURNING id::text AS id",
        [name, phone, held],
      );
      const id = rows.rows[0]?.id ?? "";
      await seed.execute("INSERT INTO lead_stages (lead_id, kategori) VALUES ($1::uuid, $2)", [id, stage]);
      if (optout) {
        await seed.execute(
          "INSERT INTO messages (lead_id, arah, isi, channel, status, intent) " +
            "VALUES ($1::uuid, 'masuk', 'berhenti', 'whatsapp', 'diterima', 'berhenti')",
          [id],
        );
      }
    };
    await makeLead("Resto Duplikat Lama", "6281200000401");
    await makeLead("Resto Tertahan Lama", "6281200000402", true);
    await makeLead("Resto Blokir Lama", "6281200000403", false, "blokir");
    await makeLead("Resto Berhenti Lama", "6281200000404", false, "cold", true);
    await seed.stop();

    runtime = makeRuntime({
      rootDir: root,
      account: "owner@example.com",
      launcher: helpers.launcher,
      fake: helpers.fake,
      publicKeyHex: kit.publicKeyHex,
      licenceCipher: fakeLicenceCipher,
      crmJobRunner: RUNNER,
      crmScrape: {
        randomIntervalMs: [50, 200],
        timeoutMs: 5000,
        allowHosts: [`127.0.0.1:${port}`],
        apiBases: { maps: base, telegram: base, graph: base, apify: base },
        apifyPollMs: 100,
        apifyTimeoutMs: 1500,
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
    const routesOf = (result: JsonRecord) =>
      Array.isArray(result.routes) ? result.routes.map((entry) => asRecord(entry)) : [];

    // 1. Nothing connected. Status is honest per source and a test says so.
    const empty = record(await rt.scrapeCredentials());
    const emptyTest = record(await rt.testScrapeCredential("maps"));
    checks.check(
      "status honest when nothing connected",
      act.state === "active" &&
        empty.sources.length === 9 &&
        empty.sources.every((row) => !row.connected && row.updatedAt === null) &&
        empty.sources.filter((row) => row.hasOfficialApi).length === 5 &&
        empty.sources.find((row) => row.source === "wa_group")?.hasOfficialApi === false &&
        empty.sources.find((row) => row.source === "threads")?.hasOfficialApi === false &&
        empty.sources.find((row) => row.source === "tiktok")?.hasOfficialApi === false &&
        empty.sources.find((row) => row.source === "fb_group")?.hasOfficialApi === false &&
        !empty.apify.connected &&
        emptyTest.ok === false &&
        emptyTest.reason === "not_connected",
      JSON.stringify(empty),
    );

    // 2. Bad tokens fail the connection test honestly. Good ones pass.
    record(
      await rt.saveScrapeCredential({
        source: "apify",
        secret: BAD_TOKEN,
        accountId: null,
        actors: { maps: "fixture~maps" },
      }),
    );
    const badApifyTest = record(await rt.testScrapeCredential("apify"));
    record(await rt.saveScrapeCredential({ source: "telegram", secret: BAD_TOKEN, accountId: null, actors: null }));
    const badTelegramTest = record(await rt.testScrapeCredential("telegram"));
    const savedMaps = record(
      await rt.saveScrapeCredential({ source: "maps", secret: MAPS_KEY, accountId: null, actors: null }),
    );
    record(
      await rt.saveScrapeCredential({
        source: "apify",
        secret: APIFY_TOKEN,
        accountId: null,
        actors: { maps: "fixture~maps", instagram: "fixture~slow" },
      }),
    );
    record(
      await rt.saveScrapeCredential({ source: "telegram", secret: TELEGRAM_TOKEN, accountId: null, actors: null }),
    );
    record(await rt.saveScrapeCredential({ source: "facebook", secret: GRAPH_TOKEN, accountId: null, actors: null }));
    record(
      await rt.saveScrapeCredential({
        source: "instagram",
        secret: GRAPH_TOKEN,
        accountId: "ig-fixture-1",
        actors: null,
      }),
    );
    const status = record(await rt.scrapeCredentials());
    const mapsTest = record(await rt.testScrapeCredential("maps"));
    const apifyTest = record(await rt.testScrapeCredential("apify"));
    const telegramTest = record(await rt.testScrapeCredential("telegram"));
    const facebookTest = record(await rt.testScrapeCredential("facebook"));
    const instagramTest = record(await rt.testScrapeCredential("instagram"));
    const sealed = await readFile(join(root, "scrape-credentials.enc"), "utf8");
    checks.check(
      "sealed save, status connected, tests honest",
      badApifyTest.ok === false &&
        badApifyTest.reason === "unauthorized" &&
        badTelegramTest.ok === false &&
        badTelegramTest.reason === "unauthorized" &&
        savedMaps.saved &&
        status.sources.filter((row) => row.connected).length === 5 &&
        status.apify.connected &&
        status.apify.actorSources.join(",") === "maps,instagram" &&
        mapsTest.ok &&
        apifyTest.ok &&
        telegramTest.ok &&
        facebookTest.ok &&
        instagramTest.ok &&
        SECRETS.every((secret) => !sealed.includes(secret)),
      JSON.stringify({ status, badApifyTest, badTelegramTest }),
    );

    // 3. Official API first with force off. Dedup and protected leads hold.
    const apiJob = await enqueue({ kind: "scrape", source: "maps", keyword: "Resto", kota: "Surabaya" });
    const apiDone = apiJob !== "" && (await waitJob(apiJob, "selesai"));
    const apiResult = await resultOf(apiJob);
    const apiRoutes = routesOf(apiResult);
    checks.check(
      "official API inserts Cold, protected counted, direct untouched",
      apiDone &&
        apiResult.route === "official_api" &&
        apiResult.inserted === 1 &&
        apiResult.duplicates === 1 &&
        apiResult.skippedHeld === 1 &&
        apiResult.skippedBlocked === 1 &&
        apiResult.skippedOptout === 1 &&
        apiRoutes[0]?.outcome === "chosen" &&
        apiRoutes[1]?.outcome === "not_tried" &&
        apiRoutes[2]?.outcome === "not_tried" &&
        hit("/listing") === 0,
      JSON.stringify(apiResult),
    );

    // 4. Telegram, Facebook, and Instagram official routes insert leads.
    const tgJob = await enqueue({ kind: "scrape", source: "telegram", usernames: ["komunitasresto"] });
    const tgDone = tgJob !== "" && (await waitJob(tgJob, "selesai"));
    const tgResult = await resultOf(tgJob);
    const fbJob = await enqueue({ kind: "scrape", source: "facebook", usernames: ["restofb"] });
    const fbDone = fbJob !== "" && (await waitJob(fbJob, "selesai"));
    const fbResult = await resultOf(fbJob);
    const igJob = await enqueue({ kind: "scrape", source: "instagram", usernames: ["restoig"] });
    const igDone = igJob !== "" && (await waitJob(igJob, "selesai"));
    const igResult = await resultOf(igJob);
    checks.check(
      "telegram facebook instagram official routes insert",
      tgDone &&
        tgResult.route === "official_api" &&
        tgResult.inserted === 1 &&
        fbDone &&
        fbResult.route === "official_api" &&
        fbResult.inserted === 1 &&
        igDone &&
        igResult.route === "official_api" &&
        igResult.inserted === 1,
      JSON.stringify({ tgResult, fbResult, igResult }),
    );

    // 5. Official API failure falls back to Apify. Run, polling, dataset.
    const fallbackJob = await enqueue({ kind: "scrape", source: "maps", keyword: "GagalApify", kota: "Surabaya" });
    const fallbackDone = fallbackJob !== "" && (await waitJob(fallbackJob, "selesai"));
    const fallbackResult = await resultOf(fallbackJob);
    const fallbackRoutes = routesOf(fallbackResult);
    checks.check(
      "api failure falls back to apify actor dataset",
      fallbackDone &&
        fallbackResult.route === "apify" &&
        fallbackResult.inserted === 1 &&
        fallbackResult.duplicates === 1 &&
        fallbackRoutes[0]?.outcome === "failed" &&
        fallbackRoutes[0]?.reason === "official_api_http_error" &&
        fallbackRoutes[1]?.outcome === "chosen" &&
        fallbackRoutes[2]?.outcome === "not_tried" &&
        apifyAuth.length > 0 &&
        apifyAuth.every((value) => value === `Bearer ${APIFY_TOKEN}` || value === `Bearer ${BAD_TOKEN}`) &&
        seenUrls.every((url) => !url.includes(APIFY_TOKEN)),
      JSON.stringify(fallbackResult),
    );

    // 6. Apify timeout is bounded and recorded. Direct then parks on force.
    record(await rt.deleteScrapeCredential("instagram"));
    const slowJob = await enqueue({ kind: "scrape", source: "instagram", usernames: ["restoig"] });
    const slowDone = slowJob !== "" && (await waitJob(slowJob, "jeda", "scrape_force_required"));
    const slowResult = await resultOf(slowJob);
    const slowRoutes = routesOf(slowResult);
    checks.check(
      "apify timeout bounded, abort called, reason recorded",
      slowDone &&
        slowRoutes[0]?.reason === "official_api_not_connected" &&
        slowRoutes[1]?.outcome === "failed" &&
        slowRoutes[1]?.reason === "apify_timeout" &&
        [...hits.keys()].some((path) => path.endsWith("/abort")),
      JSON.stringify(slowResult),
    );

    // 7. Delete returns status to not connected. Force off parks direct.
    for (const source of ["maps", "telegram", "facebook", "apify"] as const) {
      record(await rt.deleteScrapeCredential(source));
    }
    const afterDelete = record(await rt.scrapeCredentials());
    const parkJob = await enqueue({ kind: "scrape", source: "maps", url: `${base}/listing` });
    const parked = parkJob !== "" && (await waitJob(parkJob, "jeda", "scrape_force_required"));
    const parkResult = await resultOf(parkJob);
    const parkRoutes = routesOf(parkResult);
    checks.check(
      "delete disconnects, force off parks with routes recorded",
      afterDelete.sources.every((row) => !row.connected) &&
        !afterDelete.apify.connected &&
        parked &&
        parkRoutes[0]?.reason === "official_api_not_connected" &&
        parkRoutes[1]?.reason === "apify_not_connected" &&
        hit("/listing") === 0,
      JSON.stringify({ afterDelete, parkResult }),
    );

    // 8. Force on releases the parked job to direct scrape.
    record(await rt.setScrapeSettings({ forceEnabled: true, forceConfirmed: true, intervalMs: null }));
    const directDone = await waitJob(parkJob, "selesai");
    const directResult = await resultOf(parkJob);
    checks.check(
      "force on runs direct after api and apify absent",
      directDone && directResult.route === "direct" && directResult.inserted === 1 && hit("/listing") === 1,
      JSON.stringify(directResult),
    );

    // 9. An agent has no credential tool and sees no secret anywhere.
    const scrapeConfig = rt.mcpServers().find((entry) => entry.name === "crm-scrape");
    const unknownTool = scrapeConfig
      ? await mcpToolText(scrapeConfig, "scrape_credentials", {})
      : { isError: false, text: "" };
    const logs = await readLogs(root);
    checks.check(
      "agent cannot read or write credentials, payloads and logs clean",
      unknownTool.isError &&
        payloadClean(payloads, [root, ...SECRETS]) &&
        SECRETS.every((secret) => !logs.includes(secret)) &&
        SECRETS.every(
          (secret) => !JSON.stringify([apiResult, fallbackResult, slowResult, parkResult]).includes(secret),
        ),
      `unknownTool=${JSON.stringify(unknownTool)} payloads=${payloads.length}`,
    );

    await rt.stop();
    runtime = null;

    // 10. Stored leads prove Cold inserts from every route.
    const verify = createCrmDatabase({ dataDir: join(root, "database"), backupDir: join(root, "backups") });
    await verify.start();
    const rows = await verify.query<{ nama: string; stage: string; sumber: string }>(
      "SELECT l.nama, s.kategori AS stage, l.sumber FROM leads l " +
        "LEFT JOIN lead_stages s ON s.lead_id = l.id ORDER BY l.nama",
      [],
    );
    const byName = new Map(rows.rows.map((row) => [row.nama, row]));
    checks.check(
      "stored leads prove cold inserts per route",
      byName.get("Resto API Baru")?.stage === "cold" &&
        byName.get("Komunitas Resto Sintetis")?.stage === "cold" &&
        byName.get("Resto FB Sintetis")?.stage === "cold" &&
        byName.get("Resto IG Sintetis")?.stage === "cold" &&
        byName.get("Resto Apify Sintetis")?.stage === "cold" &&
        byName.get("Resto Direct Sintetis")?.stage === "cold" &&
        rows.rows.length === 10,
      JSON.stringify(rows.rows),
    );
    await verify.stop();
  } finally {
    if (runtime) await runtime.stop().catch(() => undefined);
    server.closeAllConnections?.();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await rm(root, { recursive: true, force: true });
  }

  const failed = await checks.finish("crm-scrape-api-e2e");
  if (failed > 0) process.exit(1);
}

await main();
