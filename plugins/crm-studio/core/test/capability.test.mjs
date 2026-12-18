import assert from "node:assert/strict";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import {
  detectTechnographic,
  estimateCapability,
  extractTeam,
  validateContact,
  validationState,
} from "../src/capability.mjs";
import { CrmRuntime } from "../src/runtime.mjs";

const html = `<html><head><title>Toko Uji</title><script src="https://cdn.shopify.com/x.js"></script></head>
<body><p>Hubungi halo@toko-uji.id atau 081234567890</p><p>Budi Santoso - Owner</p><p>Sari Dewi</p><p>Manager</p></body></html>`;

async function runtime() {
  const dir = await mkdtemp(join(tmpdir(), "crm-cap-"));
  return CrmRuntime.load(dir, {
    fetchImpl: async (url) => {
      const text = String(url);
      if (text.endsWith("/robots.txt"))
        return { ok: true, status: 200, url: text, text: async () => "User-agent: *\nAllow: /" };
      if (text.includes("kosong"))
        return { ok: true, status: 200, url: text, text: async () => "<html><body>Tidak ada kontak</body></html>" };
      return { ok: true, status: 200, url: text, text: async () => html };
    },
  });
}

test("estimate plain, only found uses credits, technographic and team from public page", async () => {
  const estimate = estimateCapability("website_contacts", 2, { creditsUsed: 0 }, { state: "owner" });
  assert.equal(estimate.maxCredits, 2);
  assert.match(estimate.verdict, /Hanya yang ditemukan/);
  assert.equal(detectTechnographic(html).technologies[0].name, "Shopify");
  assert.equal(detectTechnographic(html).isStore, true);
  assert.deepEqual(
    extractTeam(html).map((p) => p.name),
    ["Budi Santoso", "Sari Dewi"],
  );
});

test("job center async, not found free, idempotent, result csv, cancel resume no double charge", async () => {
  const rt = await runtime();
  const job = await rt.capabilityJobCreate(
    { capabilityId: "website_contacts", urls: ["https://toko-uji.id", "https://kosong.id"], idempotencyKey: "uji-1" },
    { state: "owner" },
  );
  const again = await rt.capabilityJobCreate(
    { capabilityId: "website_contacts", urls: ["https://toko-uji.id"], idempotencyKey: "uji-1" },
    { state: "owner" },
  );
  assert.equal(again.id, job.id);
  const done = await rt.capabilityJobWait(job.id);
  assert.equal(done.state, "done");
  assert.equal(done.progress.found, 1);
  assert.equal(done.progress.notFound, 1);
  assert.equal(done.progress.chargedCredits, 1);
  assert.match(rt.capabilityJobResultCsv(job.id), /halo@toko-uji\.id/);
  const resumed = await rt.capabilityJobResume(job.id);
  assert.equal(resumed.progress.chargedCredits, 1);
});

test("csv enrichment in out and validation freshness gate", async () => {
  const rt = await runtime();
  const job = await rt.capabilityJobCreate(
    { capabilityId: "csv_enrichment", csv: "name,website\nToko Uji,https://toko-uji.id\nTanpa Web,\n" },
    { state: "owner" },
  );
  const done = await rt.capabilityJobWait(job.id);
  assert.equal(done.progress.found, 1);
  assert.match(rt.capabilityJobResultCsv(job.id), /enr_email/);
  assert.equal(
    rt.data.leads.some((lead) => lead.email === "halo@toko-uji.id"),
    true,
  );
  const now = Date.now();
  const validation = validateContact({ email: "halo@toko-uji.id" }, now);
  assert.equal(validation.status, "valid");
  assert.equal(validationState({ validation }, now + 31 * 86_400_000).blocksSend, true);
  const checked = await rt.contactRevalidate();
  assert.equal(checked.checked >= 1, true);
  assert.equal(rt.validationSummary().fresh >= 1, true);
});

test("save leads to named database and program idempotent", async () => {
  const rt = await runtime();
  await rt.importRows(
    [
      { name: "A", phone: "081234567890" },
      { name: "B", phone: "081234567891" },
    ],
    "test",
  );
  const ids = rt.data.leads.map((lead) => lead.id);
  await assert.rejects(
    () => rt.saveLeadsToDatabase({ name: "", programName: "P", leadIds: ids }),
    /database_name_missing/,
  );
  await assert.rejects(
    () => rt.saveLeadsToDatabase({ name: "D", programName: "", leadIds: ids }),
    /program_name_missing/,
  );
  const first = await rt.saveLeadsToDatabase({ name: "Restoran", programName: "Promo", leadIds: ids });
  assert.equal(first.added, 2);
  const again = await rt.saveLeadsToDatabase({ name: "Restoran", programName: "Promo", leadIds: ids });
  assert.equal(again.added, 0);
  assert.equal(again.total, 2);
});

test("invalid reasons plain from real data", async () => {
  const { invalidReasons } = await import("../src/capability.mjs");
  assert.match(invalidReasons({ name: "Kopi", phone: "", email: "" })[0], /tidak bisa dihubungi/);
  assert.deepEqual(invalidReasons({ name: "A", phone: "123", email: "rusak" }), [
    "Nomor telepon tidak valid",
    "Alamat email tidak valid",
  ]);
  assert.match(invalidReasons({ name: "A", phone: "081234567890", stage: "blokir" })[0], /minta berhenti/);
  assert.deepEqual(invalidReasons({ name: "A", phone: "081234567890", email: "a@b.id" }), []);
});
