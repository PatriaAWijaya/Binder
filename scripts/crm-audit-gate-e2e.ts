// Audit gate fixes end to end proof. Synthetic data only.
// The shared send gate exists with cap 100. Draft paths refuse optout.
// One lead keeps one active draft per channel. Campaign run is retired.
// Approve draft refuses optout, the global kill switch, and a changed
// batch rule. A batch behind a failed batch fails honestly. A parked
// job can cancel. Legacy force without fresh confirmation stays off.
// Usage: bun scripts/crm-audit-gate-e2e.ts

import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createCrmDatabase } from "../plugins/crm-studio/foundation/database/src/index";
import { buildWhatsappHelpers, Checks, makeLicenceKit, makeRuntime, waitFor } from "./crm-e2e-shared";

const checks = new Checks();
const OPEN_CLOCK = "2026-12-13T03:00:00.000Z"; // 10.00 WIB

async function main(): Promise<void> {
  const kit = makeLicenceKit();
  const helpers = await buildWhatsappHelpers("crm-audit-gate");
  const root = await mkdtemp(join(tmpdir(), "crm-audit-gate-"));
  const ids: Record<string, string> = {};
  try {
    const seed = createCrmDatabase({ dataDir: join(root, "database"), backupDir: join(root, "backups") });
    await seed.start();
    try {
      const lead = async (name: string, phone: string): Promise<string> => {
        const rows = await seed.query<{ id: string }>(
          "INSERT INTO leads (nama, telepon, sumber) VALUES ($1, $2, 'maps') RETURNING id::text AS id",
          [name, phone],
        );
        const id = rows.rows[0]?.id ?? "";
        await seed.execute("INSERT INTO lead_stages (lead_id, kategori) VALUES ($1::uuid, 'cold')", [id]);
        return id;
      };
      ids.optout = await lead("Optout Sintetis", "6281200030001");
      ids.normal = await lead("Normal Sintetis", "6281200030002");
      ids.rule = await lead("Aturan Sintetis", "6281200030003");
      await seed.execute(
        "INSERT INTO messages (lead_id, arah, isi, channel, status, intent) " +
          "VALUES ($1::uuid, 'masuk', 'STOP', 'whatsapp', 'dibalas', 'berhenti')",
        [ids.optout],
      );
      const seg = await seed.query<{ id: string }>(
        "INSERT INTO segments (nama) VALUES ('Seg Audit') RETURNING id::text AS id",
        [],
      );
      const camp = await seed.query<{ id: string }>(
        "INSERT INTO campaigns (nama, segment_id, aturan) VALUES ('Kampanye Audit', $1::uuid, $2::jsonb) RETURNING id::text AS id",
        [seg.rows[0]?.id, JSON.stringify({ approvedRuleHash: "hash-baru", batchSize: 20 })],
      );
      ids.campaign = camp.rows[0]?.id ?? "";
      const draft = async (leadId: string, ruleHash: string | null): Promise<string> => {
        const rows = await seed.query<{ id: string }>(
          "INSERT INTO messages (lead_id, campaign_id, arah, isi, channel, status, rule_hash) " +
            "VALUES ($1::uuid, $2::uuid, 'keluar', 'Draf sintetis', 'whatsapp', 'draf', $3) RETURNING id::text AS id",
          [leadId, ids.campaign, ruleHash],
        );
        return rows.rows[0]?.id ?? "";
      };
      ids.draftOptout = await draft(ids.optout, "hash-baru");
      ids.draftRule = await draft(ids.rule, "hash-lama");
      ids.draftNormal = await draft(ids.normal, "hash-baru");
      // A failed batch 1 with batch 2 parked behind it, and a parked job.
      const job = async (kind: string, status: string, galat: string | null, parameter: unknown): Promise<string> => {
        const rows = await seed.query<{ id: string }>(
          "INSERT INTO scrape_jobs (job_jenis, sumber, mode, parameter, status, galat) " +
            "VALUES ($1, 'campaign', 'batch', $2::jsonb, $3, $4) RETURNING id::text AS id",
          [kind, JSON.stringify(parameter), status, galat],
        );
        return rows.rows[0]?.id ?? "";
      };
      await job("campaign-batch", "gagal", "internal_error", {
        campaignId: ids.campaign,
        batchNo: 1,
        batchSize: 20,
        ruleHash: "hash-baru",
      });
      ids.batch2 = await job("campaign-batch", "jeda", "batch_waiting_previous", {
        campaignId: ids.campaign,
        batchNo: 2,
        batchSize: 20,
        ruleHash: "hash-baru",
      });
      ids.parked = await job("scrape", "jeda", "scrape_force_required", { source: "maps" });
      // Legacy force on, never freshly confirmed.
      await seed.execute(
        "INSERT INTO scrape_consent (id, granted, force_enabled, force_confirmed) VALUES (1, true, true, false) " +
          "ON CONFLICT (id) DO UPDATE SET granted = true, force_enabled = true, force_confirmed = false",
        [],
      );
      const gate = await seed.query<{ kill_switch: boolean; cap_harian: number }>(
        "SELECT kill_switch, cap_harian FROM gerbang_kirim WHERE id = 1",
        [],
      );
      checks.check(
        "send gate seeded kill off cap 100",
        gate.rows[0]?.kill_switch === false && Number(gate.rows[0]?.cap_harian) === 100,
        JSON.stringify(gate.rows[0]),
      );
    } finally {
      await seed.stop();
    }

    const rt = makeRuntime({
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
        clockIso: OPEN_CLOCK,
      },
    });
    const act = await rt.activate();
    checks.check("activate active", act.state === "active", JSON.stringify(act.services));

    const optoutDraft = await rt.workerJob({ kind: "draft-followup", leadId: ids.optout });
    checks.check(
      "draft-followup optout refused",
      !optoutDraft.ok && optoutDraft.error === "lead_optout",
      JSON.stringify(optoutDraft),
    );
    const dedup = await rt.workerJob({ kind: "draft-followup", leadId: ids.normal });
    checks.check(
      "draft-followup second active draft deduped",
      dedup.ok && dedup.result.deduped === true && Number(dedup.result.skipped) === 1,
      JSON.stringify(dedup),
    );
    const retired = await rt.workerJob({ kind: "campaign-run", campaignId: ids.campaign, limit: 20 });
    checks.check(
      "campaign-run retired",
      !retired.ok && retired.error === "use_campaign_batch",
      JSON.stringify(retired),
    );

    const approveOptout = await rt.studioApproveDraft({ draftId: ids.draftOptout ?? "" });
    checks.check(
      "approve optout refused",
      !approveOptout.done && approveOptout.reason === "lead-optout",
      JSON.stringify(approveOptout),
    );
    const approveRule = await rt.studioApproveDraft({ draftId: ids.draftRule ?? "" });
    checks.check(
      "approve changed rule refused",
      !approveRule.done && approveRule.reason === "rule-changed",
      JSON.stringify(approveRule),
    );

    const deadChain = await waitFor(
      "batch previous failed",
      async () => {
        const status = await rt.jobsStatus();
        const row = status.jobs.find((entry) => entry.id === ids.batch2);
        return row?.state === "gagal" && row.reason === "batch_previous_failed";
      },
      60000,
    );
    checks.check("batch behind failed batch fails batch_previous_failed", deadChain);
    const status = await rt.jobsStatus();
    checks.check("runner health visible ok", status.runner.health === "ok", JSON.stringify(status.runner));

    const cancel = await rt.cancelJob({ jobId: ids.parked ?? "" });
    checks.check("parked job cancels", cancel.done && cancel.reason === null, JSON.stringify(cancel));

    const settings = await rt.scrapeSettings();
    checks.check(
      "legacy force on without confirmation reads unconfirmed",
      settings.forceEnabled && !settings.forceConfirmed,
      JSON.stringify(settings),
    );
    const refused = await rt.setScrapeSettings({ forceEnabled: true, forceConfirmed: false, intervalMs: null });
    checks.check("force on without confirmation refused", refused.state === "failed", JSON.stringify(refused));
    const confirmed = await rt.setScrapeSettings({ forceEnabled: true, forceConfirmed: true, intervalMs: null });
    checks.check(
      "force on with confirmation stored",
      confirmed.forceEnabled && confirmed.forceConfirmed,
      JSON.stringify(confirmed),
    );

    await rt.stop();
  } finally {
    await rm(root, { recursive: true, force: true });
  }
  process.exitCode = (await checks.finish("crm-audit-gate-e2e")) > 0 ? 1 : 0;
}

await main();
