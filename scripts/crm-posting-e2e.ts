// Scheduled posting end to end proof. Synthetic data and a loopback
// mock sender only. No real posting, no platform credential, no network
// beyond 127.0.0.1. Drafts never publish. Approval is explicit. The
// window is 09.00 to 20.00 WIB. Late over 60 minutes is terlewat. The
// global kill switch and the shared daily cap park and release.
// Transient errors retry with bounds. A restart replay with the same
// idempotency key publishes no second post.
// Usage: bun scripts/crm-posting-e2e.ts

import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import { createCrmDatabase } from "../plugins/crm-studio/foundation/database/src/index";
import type { CrmStudioRuntime } from "../src/main/crm-studio-runtime";
import { buildWhatsappHelpers, Checks, makeLicenceKit, makeRuntime, waitFor } from "./crm-e2e-shared";

const checks = new Checks();
// 10.00 WIB.
const T0 = "2026-12-13T03:00:00.000Z";

async function main(): Promise<void> {
  const kit = makeLicenceKit();
  const helpers = await buildWhatsappHelpers("crm-posting");
  const root = await mkdtemp(join(tmpdir(), "crm-posting-"));

  let mode: "ok" | "fail500" | "fail400" = "ok";
  let failLeft = 0;
  const seen = new Map<string, string>();
  let requests = 0;
  const mock = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    async fetch(request) {
      requests += 1;
      const parsed = await request.json();
      const key = isDynamicRecord(parsed) && typeof parsed.idempotencyKey === "string" ? parsed.idempotencyKey : "";
      if (seen.has(key)) {
        return Response.json({ post_id: seen.get(key), url: `https://mock.local/${seen.get(key)}` });
      }
      if (mode === "fail400") return new Response("no", { status: 400 });
      if (mode === "fail500" && failLeft > 0) {
        failLeft -= 1;
        return new Response("later", { status: 500 });
      }
      const postId = `post-${seen.size + 1}`;
      seen.set(key, postId);
      return Response.json({ post_id: postId, url: `https://mock.local/${postId}` });
    },
  });
  const mockUrl = `http://127.0.0.1:${mock.port}/post`;

  const make = (clockIso: string, withMock: boolean): CrmStudioRuntime =>
    makeRuntime({
      rootDir: root,
      account: "owner@example.com",
      launcher: helpers.launcher,
      fake: helpers.fake,
      publicKeyHex: kit.publicKeyHex,
      crmJobRunner: { pollMs: 100, claimDelayMs: 200, maxPerCycle: 3, timeoutMs: 60000, staleMs: 60000, clockIso },
      crmPosting: withMock ? { postingMockUrl: mockUrl, mockTimeoutMs: 5000 } : {},
    });

  let rt = make(T0, true);
  const schedule = async (id: string) => (await rt.postingStatus()).schedules.find((row) => row.id === id);
  const waitState = async (id: string, state: string, label: string): Promise<boolean> =>
    waitFor(label, async () => (await schedule(id))?.state === state, 60000);
  const waitJobReason = async (reason: string, label: string): Promise<boolean> =>
    waitFor(
      label,
      async () => (await rt.jobsStatus()).jobs.some((job) => job.kind === "posting" && job.reason === reason),
      60000,
    );

  try {
    const act = await rt.activate();
    checks.check("activate active", act.state === "active", JSON.stringify(act.services));
    const status0 = await rt.postingStatus();
    checks.check(
      "channels honest: phase1 connected via mock, rest not available",
      status0.channels.filter((c) => c.available && c.connected).length === 3 &&
        status0.channels.filter((c) => !c.available).length === 4 &&
        status0.gate.capHarian === 100 &&
        !status0.gate.killSwitch,
      JSON.stringify(status0.channels),
    );

    // Draft never publishes. Approval moves it to waiting.
    const draft = await rt.createPosting({
      channel: "telegram",
      target: "@grup-sintetis",
      body: "Draf posting sintetis",
      mediaName: null,
      publishAt: "2026-12-13T03:05:00.000Z",
      approve: false,
    });
    checks.check("draft saved", draft.done && draft.id !== null, JSON.stringify(draft));
    await new Promise((resolve) => setTimeout(resolve, 1500));
    checks.check("draft never publishes", (await schedule(draft.id ?? ""))?.state === "draf" && requests === 0);
    const approved = await rt.approvePosting({ id: draft.id ?? "" });
    checks.check("approve draft waits", approved.done && (await schedule(draft.id ?? ""))?.state === "menunggu");

    // Content edit after approval returns to draft. Time edit keeps waiting.
    const edited = await rt.updatePosting({
      id: draft.id ?? "",
      target: "@grup-sintetis",
      body: "Draf posting diubah",
      mediaName: null,
      publishAt: "2026-12-13T03:05:00.000Z",
    });
    checks.check("content edit returns to draft", edited.done && (await schedule(draft.id ?? ""))?.state === "draf");
    await rt.approvePosting({ id: draft.id ?? "" });
    const timeEdit = await rt.updatePosting({
      id: draft.id ?? "",
      target: "@grup-sintetis",
      body: "Draf posting diubah",
      mediaName: null,
      publishAt: "2026-12-13T03:06:00.000Z",
    });
    checks.check("time edit stays waiting", timeEdit.done && (await schedule(draft.id ?? ""))?.state === "menunggu");
    await rt.cancelPosting({ id: draft.id ?? "" });

    // Validation: window, threads media, duplicate.
    const outside = await rt.createPosting({
      channel: "telegram",
      target: "@grup-sintetis",
      body: "Di luar jendela",
      mediaName: null,
      publishAt: "2026-12-13T14:00:00.000Z",
      approve: true,
    });
    checks.check(
      "outside window refused at create",
      !outside.done && outside.reason === "outside-window",
      JSON.stringify(outside),
    );
    const threadsMedia = await rt.createPosting({
      channel: "threads",
      target: "@sintetis",
      body: "Threads media",
      mediaName: "foto.jpg",
      publishAt: T0,
      approve: true,
    });
    checks.check("threads media refused", !threadsMedia.done && threadsMedia.reason === "media-not-allowed");

    // Due approved schedule publishes through the mock and claims cap.
    const due = await rt.createPosting({
      channel: "telegram",
      target: "@grup-sintetis",
      body: "Posting jatuh tempo sintetis",
      mediaName: "lampiran.pdf",
      publishAt: T0,
      approve: true,
    });
    const dup = await rt.createPosting({
      channel: "telegram",
      target: "@grup-sintetis",
      body: "Posting jatuh tempo sintetis",
      mediaName: "lampiran.pdf",
      publishAt: T0,
      approve: true,
    });
    checks.check(
      "duplicate active schedule refused",
      due.done && !dup.done && dup.reason === "duplicate",
      JSON.stringify(dup),
    );
    checks.check("due schedule publishes", await waitState(due.id ?? "", "terbit", "due terbit"));
    const dueRow = await schedule(due.id ?? "");
    const status1 = await rt.postingStatus();
    checks.check(
      "history post id url and cap used 1",
      Boolean(dueRow?.postId) &&
        Boolean(dueRow?.postUrl) &&
        status1.channels.find((c) => c.channel === "telegram")?.capUsedToday === 1,
      JSON.stringify(dueRow),
    );

    // Late 30 minutes inside the window still publishes, marked late.
    const late = await rt.createPosting({
      channel: "whatsapp",
      target: "120363000000000000@g.us",
      body: "Posting telat sintetis",
      mediaName: null,
      publishAt: "2026-12-13T02:30:00.000Z",
      approve: true,
    });
    checks.check("late 30m publishes", await waitState(late.id ?? "", "terbit", "late terbit"));
    checks.check("late flag recorded", (await schedule(late.id ?? ""))?.late === true);

    // Global kill switch parks, release publishes.
    await rt.setSendGate({ killSwitch: true, capHarian: 100 });
    const killed = await rt.createPosting({
      channel: "threads",
      target: "@sintetis",
      body: "Posting kill switch sintetis",
      mediaName: null,
      publishAt: T0,
      approve: true,
    });
    checks.check("kill switch parks", await waitJobReason("posting_kill_switch", "kill park"));
    checks.check("killed schedule still waiting", (await schedule(killed.id ?? ""))?.state === "menunggu");
    await rt.setSendGate({ killSwitch: false, capHarian: 100 });
    checks.check("kill release publishes", await waitState(killed.id ?? "", "terbit", "kill release"));

    // Cap full parks, raising the cap releases.
    await rt.setSendGate({ killSwitch: false, capHarian: 1 });
    const capped = await rt.createPosting({
      channel: "telegram",
      target: "@grup-sintetis",
      body: "Posting cap sintetis",
      mediaName: null,
      publishAt: T0,
      approve: true,
    });
    checks.check("cap full parks", await waitJobReason("posting_cap_reached", "cap park"));
    await rt.setSendGate({ killSwitch: false, capHarian: 100 });
    checks.check("cap raise releases", await waitState(capped.id ?? "", "terbit", "cap release"));

    // Permanent error fails now.
    mode = "fail400";
    const permanent = await rt.createPosting({
      channel: "telegram",
      target: "@grup-sintetis",
      body: "Posting ditolak sintetis",
      mediaName: null,
      publishAt: T0,
      approve: true,
    });
    checks.check("permanent 4xx fails", await waitState(permanent.id ?? "", "gagal", "permanent gagal"));
    mode = "ok";

    // Transient errors retry 5 then 15 minutes, then publish.
    mode = "fail500";
    failLeft = 2;
    const retry = await rt.createPosting({
      channel: "telegram",
      target: "@grup-sintetis",
      body: "Posting coba lagi sintetis",
      mediaName: null,
      publishAt: T0,
      approve: true,
    });
    checks.check("transient parks retry", await waitJobReason("posting_retry", "retry park"));
    await rt.stop();
    rt = make("2026-12-13T03:06:00.000Z", true); // +6 minutes
    await rt.activate();
    checks.check(
      "second attempt parks retry again",
      await waitFor("retry attempts 2", async () => (await schedule(retry.id ?? ""))?.attempts === 2, 60000),
    );
    await rt.stop();
    mode = "ok";
    rt = make("2026-12-13T03:22:00.000Z", true); // +22 minutes
    await rt.activate();
    checks.check("retry publishes on third attempt", await waitState(retry.id ?? "", "terbit", "retry terbit"));
    checks.check("retry attempts counted 3", (await schedule(retry.id ?? ""))?.attempts === 3);

    // Not connected parks with no network.
    await rt.stop();
    rt = make("2026-12-13T03:25:00.000Z", false);
    await rt.activate();
    const beforeRequests = requests;
    const offline = await rt.createPosting({
      channel: "telegram",
      target: "@grup-sintetis",
      body: "Posting belum terhubung sintetis",
      mediaName: null,
      publishAt: "2026-12-13T03:25:00.000Z",
      approve: true,
    });
    checks.check("not connected parks", await waitJobReason("posting_not_connected", "offline park"));
    checks.check("not connected no network", requests === beforeRequests);
    const offlineStatus = await rt.postingStatus();
    checks.check(
      "channel reads not connected",
      offlineStatus.channels.find((c) => c.channel === "telegram")?.connected === false,
    );
    await rt.cancelPosting({ id: offline.id ?? "" });
    await rt.stop();

    // Missed over 60 minutes becomes terlewat. Publish now makes a new
    // schedule at now inside the window and closes the missed one.
    const seed = createCrmDatabase({ dataDir: join(root, "database"), backupDir: join(root, "backups") });
    await seed.start();
    let missedId = "";
    let replayId = "";
    try {
      const missed = await seed.query<{ id: string }>(
        "INSERT INTO jadwal_posting (channel, target, isi, waktu_terbit, status) " +
          "VALUES ('telegram', '@grup-sintetis', 'Posting terlewat sintetis', $1::timestamptz, 'menunggu') RETURNING id::text AS id",
        ["2026-12-13T01:00:00.000Z"],
      );
      missedId = missed.rows[0]?.id ?? "";
      await seed.execute(
        "INSERT INTO scrape_jobs (job_jenis, sumber, mode, parameter, status) VALUES ('posting', 'posting', 'jadwal', $1::jsonb, 'antre')",
        [JSON.stringify({ jadwalId: missedId })],
      );
      // Restart mid publish: already menerbitkan, mock already has the key.
      const replay = await seed.query<{ id: string }>(
        "INSERT INTO jadwal_posting (channel, target, isi, waktu_terbit, status, percobaan) " +
          "VALUES ('whatsapp', '120363000000000000@g.us', 'Posting replay sintetis', $1::timestamptz, 'menerbitkan', 1) RETURNING id::text AS id",
        ["2026-12-13T03:30:00.000Z"],
      );
      replayId = replay.rows[0]?.id ?? "";
      seen.set(replayId, "post-replay");
      await seed.execute(
        "INSERT INTO scrape_jobs (job_jenis, sumber, mode, parameter, status) VALUES ('posting', 'posting', 'jadwal', $1::jsonb, 'antre')",
        [JSON.stringify({ jadwalId: replayId })],
      );
    } finally {
      await seed.stop();
    }
    rt = make("2026-12-13T03:30:00.000Z", true);
    await rt.activate();
    checks.check("missed over 60m terlewat", await waitState(missedId, "terlewat", "missed terlewat"));
    checks.check("restart replay publishes same post", await waitState(replayId, "terbit", "replay terbit"));
    checks.check("replay post id unchanged", (await schedule(replayId))?.postId === "post-replay");
    const publishNow = await rt.publishNowPosting({ id: missedId });
    checks.check(
      "publish now creates new schedule",
      publishNow.done && publishNow.id !== missedId,
      JSON.stringify(publishNow),
    );
    checks.check("publish now terbit", await waitState(publishNow.id ?? "", "terbit", "publish now terbit"));
    checks.check("missed closed dibatalkan", (await schedule(missedId))?.state === "dibatalkan");
    await rt.stop();
  } finally {
    mock.stop(true);
    await rm(root, { recursive: true, force: true });
  }
  process.exitCode = (await checks.finish("crm-posting-e2e")) > 0 ? 1 : 0;
}

await main();
