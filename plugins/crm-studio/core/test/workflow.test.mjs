import assert from "node:assert/strict";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { CrmRuntime } from "../src/runtime.mjs";
import { appHtml } from "../src/ui.mjs";
import {
  assignVariant,
  assignVariantIndex,
  channelHealth,
  classifyReply,
  normalizeCampaignMessage,
  parseCampaignVariants,
  scoreLeadExplain,
  segmentRuleMatches,
} from "../src/workflow.mjs";

const DAYTIME = Date.UTC(2026, 11, 18, 3, 0, 0); // 10.00 WIB
async function runtime(now = () => DAYTIME) {
  const dir = await mkdtemp(join(tmpdir(), "crm-workflow-"));
  return CrmRuntime.load(dir, { now });
}

test("skor transparan: fit kontak aktivitas kedaluwarsa gerbang dan alasan awam", () => {
  const lead = {
    name: "Resto Sintetis",
    phone: "+6281200000001",
    email: "halo@resto.example",
    city: "Surabaya",
    category: "restoran",
    website: "https://example.invalid",
  };
  const fresh = scoreLeadExplain(lead, {
    targetCategory: "restoran",
    targetCity: "Surabaya",
    signals: [{ kind: "tanya_harga", at: DAYTIME }],
    now: DAYTIME,
  });
  assert.ok(fresh.score >= 7 && fresh.score <= 10, fresh);
  assert.equal(fresh.band, "siap");
  assert.ok(fresh.reasons.some((reason) => reason.includes("Bertanya harga")));
  const old = scoreLeadExplain(lead, {
    signals: [{ kind: "tanya_harga", at: DAYTIME - 61 * 86_400_000 }],
    now: DAYTIME,
  });
  assert.equal(old.activity, 0);
  const noContact = scoreLeadExplain({ name: "Tanpa Kontak", category: "cafe", city: "Surabaya" }, { now: DAYTIME });
  assert.ok(noContact.score <= 3);
  assert.ok(noContact.missing.some((item) => item.includes("Nomor telepon")));
});

test("klasifikasi balasan Indonesia prioritas berhenti dan negasi", () => {
  assert.equal(classifyReply("Stop, jangan hubungi lagi, tapi berapa harganya?").class, "berhenti");
  assert.equal(classifyReply("Tidak tertarik, terima kasih").class, "tidak_minat");
  assert.equal(classifyReply("Berapa harga paketnya?").class, "tanya_harga");
  assert.equal(classifyReply("Bisa demo besok jam 10?").class, "jadwal");
  assert.equal(classifyReply("Nanti bulan depan saja, lagi sibuk").class, "tunda");
  assert.equal(classifyReply("Saya tertarik, kirim detailnya").class, "minat");
  assert.equal(classifyReply("Hmm").class, "tidak_jelas");
});

test("segmen dinamis berubah saat lead berubah dan mengecualikan blokir", async () => {
  const rt = await runtime();
  const a = await rt.addLead({ name: "Cafe A", phone: "081200000101", city: "Surabaya", category: "cafe" });
  const b = await rt.addLead({ name: "Cafe B", phone: "081200000102", city: "Malang", category: "cafe" });
  const segment = await rt.segmentLeads({
    name: "Cafe Surabaya",
    city: "Surabaya",
    category: "cafe",
    hasContact: true,
  });
  assert.equal(segment.dynamic, true);
  assert.deepEqual(segment.leadIds, [a.id]);
  await rt.advanceStage(a.id, "blokir");
  assert.equal(rt.listSegments().find((item) => item.id === segment.id).leadCount, 0);
  assert.equal(segmentRuleMatches({ ...b, deletedAt: null }, { city: "Surabaya" }), false);
  const queue = rt.priorityQueue();
  assert.ok(queue.every((row) => row.leadId !== a.id));
});

test("sequence sintetis ujung ke ujung tanpa kirim nyata: draf, tunggu, tugas, balasan berhenti", async () => {
  let now = DAYTIME;
  const rt = await runtime(() => now);
  const lead = await rt.addLead({ name: "Resto Uji", phone: "081200000201", city: "Surabaya", category: "restoran" });
  const segment = await rt.segmentLeads({ name: "Resto", category: "restoran" });
  const campaign = await rt.createCampaign({
    name: "Sequence Uji",
    segmentId: segment.id,
    channel: "whatsapp",
    autoSendApproved: true,
    steps: [
      { type: "message", text: "Halo {name}, boleh kami kirim info?", variantB: "Halo {name}, mau lihat contohnya?" },
      { type: "wait", waitDays: 2 },
      { type: "task", taskTitle: "Telepon manual Resto Uji" },
      { type: "message", text: "Halo {name}, tindak lanjut terakhir kami." },
    ],
  });
  const run = await rt.runCampaign(campaign.id);
  assert.equal(run.drafted, 1);
  assert.equal(run.queued, 0);
  const again = await rt.runCampaign(campaign.id);
  assert.equal(again.enrolled, 0);
  assert.equal(rt.data.drafts.filter((draft) => draft.state === "pending_approval").length, 1);
  await rt.approveFirstBatch(campaign.id, { viaUi: true });
  assert.equal(rt.data.outbox.filter((item) => item.state === "queued").length, 1);
  assert.equal(rt.data.enrollments[0].state, "waiting");
  now += 2 * 86_400_000;
  await rt.tick();
  assert.equal(rt.data.enrollments[0].state, "task_pending");
  const task = rt.listTasks().find((item) => item.source === "sequence");
  assert.ok(task);
  await rt.completeTask(task.id);
  assert.equal(rt.data.outbox.filter((item) => item.state === "queued").length, 2);
  const reply = await rt.logReply(lead.id, "Berapa harganya?");
  assert.equal(reply.classification.class, "tanya_harga");
  assert.equal(rt.data.leads.find((item) => item.id === lead.id).stage, "hot");
  assert.equal(rt.data.enrollments[0].state, "stopped_reply");
  assert.ok(rt.data.outbox.every((item) => item.state !== "queued"));
  assert.ok(rt.listTasks().some((item) => item.title.includes("harga")));
  const analytics = rt.workflowAnalytics(campaign.id);
  assert.equal(analytics.campaigns[0].replied, 1);
  assert.equal(analytics.campaigns[0].interested, 1);
  assert.ok(analytics.campaigns[0].verdict.length > 10);
});

test("tanpa aturan auto-send disetujui langkah kedua jadi draf, opt-out mutlak lintas identitas", async () => {
  let now = DAYTIME;
  const rt = await runtime(() => now);
  const lead = await rt.addLead({
    name: "Lead Optout",
    phone: "081200000301",
    email: "optout@example.id",
    handle: "@LeadOptout",
    city: "Surabaya",
    category: "cafe",
  });
  const campaign = await rt.createCampaign({
    name: "Tanpa Auto",
    leadIds: [lead.id],
    steps: [
      { type: "message", text: "Halo {name}" },
      { type: "wait", waitDays: 1 },
      { type: "message", text: "Lanjut {name}" },
    ],
  });
  await rt.runCampaign(campaign.id);
  await rt.approveFirstBatch(campaign.id, { viaUi: true });
  now += 86_400_000;
  await rt.tick();
  assert.equal(rt.data.drafts.filter((draft) => draft.state === "pending_approval").length, 1);
  assert.equal(rt.data.outbox.filter((item) => item.stepIndex === 2).length, 0);
  const reply = await rt.logReply(lead.id, "Berhenti, jangan hubungi lagi");
  assert.equal(reply.optedOut, true);
  assert.equal(rt.data.leads.find((item) => item.id === lead.id).stage, "blokir");
  assert.equal(
    rt.canSend(
      rt.data.leads.find((item) => item.id === lead.id),
      { channel: "whatsapp", firstBatchApproved: true },
    ).reason,
    "stage_blokir",
  );
  const segment = await rt.segmentLeads({ name: "Semua cafe", category: "cafe" });
  assert.equal(segment.leadCount, 0);
});

test("gerbang batas harian dan kesehatan akun sampel kecil tidak menjeda", async () => {
  const rt = await runtime();
  const lead = await rt.addLead({ name: "Lead Cap", phone: "081200000401", city: "Surabaya", category: "cafe" });
  assert.equal(channelHealth({ sent: 5, failed: 5 }).state, "belum_cukup_data");
  assert.equal(channelHealth({ sent: 80, failed: 20 }).state, "jeda");
  await rt.setSetting("queue", { ...rt.queueSettings(), dailyCapPerChannel: 1 });
  rt.data.outbox.push({
    id: "sent-today",
    campaignId: null,
    leadId: lead.id,
    channel: "whatsapp",
    text: "sintetis",
    state: "sent",
    sentAt: DAYTIME,
    createdAt: DAYTIME,
  });
  const gate = rt.canSend(
    rt.data.leads.find((item) => item.id === lead.id),
    { channel: "whatsapp", firstBatchApproved: true },
  );
  assert.equal(gate.reason, "daily_cap");
});

test("workflow pemicu aksi idempoten dan A/B sticky", async () => {
  const rt = await runtime();
  await rt.createWorkflow({
    name: "Lead baru tugas",
    trigger: "lead_created",
    action: "create_task",
    taskTitle: "Sambut lead baru",
  });
  const lead = await rt.addLead({ name: "Lead Workflow", phone: "081200000501", city: "Surabaya", category: "cafe" });
  assert.equal(rt.listTasks().filter((task) => task.leadId === lead.id).length, 1);
  await rt.evaluateWorkflows();
  assert.equal(rt.listTasks().filter((task) => task.leadId === lead.id).length, 1);
  await assert.rejects(
    () =>
      rt.createWorkflow({ name: "Tanpa setuju", trigger: "reply_minat", action: "enroll_campaign", campaignId: "x" }),
    /workflow_approval_required/,
  );
  assert.equal(assignVariant("c", "l", "s", true), assignVariant("c", "l", "s", true));
  const variants = new Set(Array.from({ length: 100 }, (_, index) => assignVariant("c", `lead-${index}`, "s", true)));
  assert.deepEqual([...variants].sort(), ["A", "B"]);
  await rt.markClosing(lead.id);
  await rt.markClosing(lead.id);
  assert.ok(rt.data.leads.find((item) => item.id === lead.id).closingAt);
});

test("Dashboard tidak terpotong dan bar konteks dihapus", () => {
  const html = appHtml();
  assert.ok(html.includes("html,body{height:100%;overflow:hidden"));
  assert.ok(html.includes("main{grid-area:main;overflow:hidden"));
  assert.ok(html.includes(".split>.pane{overflow-y:auto;overflow-x:hidden"));
  assert.ok(html.includes('tabindex="0" aria-label="Kolom kiri"'));
  assert.ok(html.includes('tabindex="0" aria-label="Kolom kanan"'));
  assert.ok(
    html.includes(
      ".dash{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,2fr);grid-template-rows:none;grid-auto-rows:max-content",
    ),
  );
  assert.ok(html.includes(".dash>.pane{overflow:visible;height:auto;min-height:max-content;align-self:start}"));
  assert.ok(!html.includes("ctxbar"));
  assert.ok(!html.includes("Konteks saat ini"));
  assert.ok(!html.includes("Sumber: "));
  assert.ok(!html.includes("Tanpa centang itu"));
  assert.ok(!html.includes("Belum ada channel terhubung."));
  assert.ok(!html.includes("Tahapan lead"));
  assert.ok(!html.includes("chatFunnel"));
  assert.ok(!html.includes('id="fStage"'));
  assert.ok(!html.includes("(stage?"));
  assert.ok(html.includes("Detail Leads"));
  assert.ok(html.includes("Inbox belum dibalas"));
  assert.ok(html.includes("lead-scroll"));
});

test("Inbox belum dibalas tampil lalu hilang sesudah draf disetujui, opt-out perlu perhatian", async () => {
  const rt = await runtime();
  const a = await rt.addLead({ name: "Inbox A", phone: "081200000101", category: "restoran", city: "Surabaya" });
  const b = await rt.addLead({ name: "Inbox B", phone: "081200000102", category: "restoran", city: "Surabaya" });
  await rt.logReply(a.id, "Saya tertarik, kirim detailnya");
  await rt.logReply(b.id, "STOP jangan hubungi lagi");
  let inbox = rt.inbox();
  assert.equal(inbox.unreplied.length, 2);
  assert.equal(inbox.unreplied.find((u) => u.leadId === b.id).needsAttention, true);
  const draft = await rt.draftFollowup(a.id, "Baik, ini detailnya.");
  await rt.decideDraft(draft.id, true, { viaUi: true });
  inbox = rt.inbox();
  assert.equal(
    inbox.unreplied.some((u) => u.leadId === a.id),
    false,
  );
  assert.equal(inbox.unreplied.length, 1);
});
test("campaign manual AI dropdown 1-5 preview gate tanpa Varian B dan Langkah lanjutan", () => {
  const html = appHtml();
  for (const label of [
    "Tulis Pesan Manual",
    "Generate AI",
    "Brief untuk AI",
    "Jumlah varian",
    "campVariantCount",
    "Varian Pesan ",
    "Preview campaign",
    "Setujui dan jalankan campaign",
    "Ubah pesan",
  ])
    assert.ok(html.includes(label), label);
  assert.ok(!html.includes("Varian B"));
  for (const gone of [
    "Langkah lanjutan",
    "Tugas manual",
    "Pesan lanjutan",
    "campWaitDays",
    "campTask",
    "campStep2",
    "campAutoSend",
  ])
    assert.ok(!html.includes(gone), gone);
  assert.ok(!html.includes("Buat dan jalankan campaign"));
  assert.equal(assignVariantIndex("c", "l", "s", 5), assignVariantIndex("c", "l", "s", 5));
  assert.ok(assignVariantIndex("c", "l", "s", 5) >= 0 && assignVariantIndex("c", "l", "s", 5) < 5);
  assert.throws(() => parseCampaignVariants('{"variants":[{"text":"satu"}]}', 5), /campaign_variants_invalid/);
  for (const count of [1, 3, 5]) {
    const parsed = parseCampaignVariants(
      JSON.stringify({ variants: Array.from({ length: count }, (_, i) => ({ text: `varian ${i + 1}` })) }),
      count,
    );
    assert.equal(parsed.length, count);
  }
  const trimmed = normalizeCampaignMessage({
    mode: "ai",
    brief: "brief",
    variantCount: 3,
    variants: [1, 2, 3, 4, 5].map((n) => ({ id: `varian-${n}`, text: `teks ${n}` })),
    selectedVariantIds: ["varian-1", "varian-4", "varian-5"],
  });
  assert.equal(trimmed.variantCount, 3);
  assert.equal(trimmed.variants.length, 3);
  assert.deepEqual(trimmed.selectedVariantIds, ["varian-1"]);
});
