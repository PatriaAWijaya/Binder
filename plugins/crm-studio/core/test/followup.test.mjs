import assert from "node:assert/strict";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import {
  afterPaySchedule,
  buildPaymentText,
  detectPaymentAsk,
  normalizeFollowup,
  resolveFollowup,
} from "../src/followup.mjs";
import { normalizeProjectPlan } from "../src/project.mjs";
import { CrmRuntime } from "../src/runtime.mjs";
import { appHtml } from "../src/ui.mjs";
import { replyStageAndTask } from "../src/workflow.mjs";

const DAY = 86_400_000;
const T0 = Date.UTC(2026, 11, 18, 3, 0, 0); // 10.00 WIB

async function runtimeAt(nowRef) {
  const dir = await mkdtemp(join(tmpdir(), "crm-followup-"));
  return CrmRuntime.load(dir, { now: () => nowRef.value });
}

test("bawaan follow-up sama dengan perilaku lama, override kosong ikut umum", () => {
  const cfg = resolveFollowup({}, {});
  assert.deepEqual(cfg.silenceDays, [3, 7, 14]);
  assert.equal(cfg.silenceMax, 3);
  assert.equal(replyStageAndTask("minat", cfg.taskDueHours).task.dueHours, 4);
  assert.equal(replyStageAndTask("tunda", cfg.taskDueHours).task.dueHours, 24 * 14);
  assert.equal(replyStageAndTask("jadwal").task.dueHours, 8);
  const over = resolveFollowup(
    { payment: { price: "Rp600.000", account: "BCA 1234567890 a.n. Sintetis" }, silenceDays: [2, 5] },
    { payment: { price: "Rp900.000" }, taskDueHours: { minat: 2 } },
  );
  assert.equal(over.payment.price, "Rp900.000");
  assert.equal(over.payment.account, "BCA 1234567890 a.n. Sintetis");
  assert.deepEqual(over.silenceDays, [2, 5]);
  assert.equal(over.taskDueHours.minat, 2);
  assert.equal(over.taskDueHours.jadwal, 8);
  assert.throws(() => normalizeFollowup({ silenceDays: [3, 3] }), /followup_invalid/);
  assert.throws(() => normalizeFollowup({ payment: { qris: "https://bit.ly/qris" } }), /followup_invalid/);
  assert.throws(() => normalizeFollowup({ afterPay: { cycleDays: 3, renewBeforeDays: 3 } }), /followup_invalid/);
  const plan = normalizeProjectPlan({ followup: { silenceDays: "2, 6", payment: { price: "Rp1" } } });
  assert.deepEqual(plan.followup.silenceDays, [2, 6]);
  assert.equal(plan.followup.payment.price, "Rp1");
});

test("deteksi tanya bayar dan jadwal sesudah bayar", () => {
  assert.equal(detectPaymentAsk("Cara bayarnya gimana?").ask, true);
  assert.equal(detectPaymentAsk("Minta nomor rekeningnya").ask, true);
  assert.equal(detectPaymentAsk("Ada QRIS?").ask, true);
  assert.equal(detectPaymentAsk("Sudah transfer ya").claimsPaid, true);
  assert.equal(detectPaymentAsk("Sudah transfer ya").ask, false);
  assert.equal(detectPaymentAsk("Belum mau bayar dulu").ask, false);
  assert.deepEqual(
    afterPaySchedule(resolveFollowup({}, {})).map((row) => [row.kind, row.dueInDays]),
    [
      ["thanks", 1],
      ["usage", 7],
      ["renewal", 27],
    ],
  );
  const text = buildPaymentText(
    resolveFollowup({ payment: { price: "Rp600.000", account: "BCA 1234567890 a.n. Sintetis" } }, {}),
    "Resto Sintetis",
  );
  assert.match(text, /Harga: Rp600\.000/);
  assert.match(text, /Rekening: BCA 1234567890/);
});

test("setting umum tersimpan, tenggat tugas mengikuti setting", async () => {
  const nowRef = { value: T0 };
  const rt = await runtimeAt(nowRef);
  await rt.setSetting("followup", {
    silenceDays: "3, 7, 14",
    silenceMax: 3,
    taskDueHours: { minat: 2 },
    payment: { price: "Rp600.000 per tahun", methods: "transfer bank", account: "BCA 1234567890 a.n. Sintetis", qris: "" },
  });
  assert.equal(rt.getSettings().settings.followup.taskDueHours.minat, 2);
  assert.equal(rt.getSettings().settings.followup.taskDueHours.jadwal, 8);
  const lead = await rt.addLead({ name: "Resto Sintetis", phone: "081200000101", city: "Surabaya" });
  const reply = await rt.logReply(lead.id, "Saya tertarik, kirim detailnya");
  assert.equal(reply.task.dueAt, T0 + 2 * 3600_000);
});

test("tanya bayar membuat draf resmi siap setujui, bukan terkirim, lint transfer dikecualikan", async () => {
  const nowRef = { value: T0 };
  const rt = await runtimeAt(nowRef);
  await rt.setSetting("followup", {
    payment: { price: "Rp600.000", methods: "transfer bank", account: "BCA 1234567890 a.n. Sintetis", qris: "https://bayar.example.id/qris" },
  });
  const lead = await rt.addLead({ name: "Resto Sintetis", phone: "081200000102", city: "Surabaya" });
  await rt.logReply(lead.id, "Cara bayarnya gimana? Minta nomor rekeningnya");
  const draft = rt.data.drafts.find((item) => item.origin === "official_payment");
  assert.ok(draft, "draf resmi ada");
  assert.equal(draft.state, "pending_approval");
  assert.equal(draft.heldReason, null);
  assert.equal(draft.risk.risky, false);
  assert.match(draft.text, /1234567890/);
  assert.equal(rt.data.outbox.length, 0);
  // Draf bebas yang meniru isi resmi tetap tertahan risiko transfer.
  const manual = await rt.draftFollowup(lead.id, "Silakan transfer ke nomor rekening 999888777 sekarang");
  assert.equal(manual.heldReason, "guard");
  assert.ok(manual.risk.reasons.some((item) => item.code === "money_transfer"));
  // Setujui draf resmi: masuk antrean, belum terkirim.
  await rt.decideDraft(draft.id, true, { viaUi: true });
  assert.equal(rt.data.outbox.length, 1);
  assert.equal(rt.data.outbox[0].state, "queued");
  assert.equal(rt.data.outbox[0].origin, "official_payment");
});

test("tanya bayar tanpa info resmi menjadi tugas lengkapi setting", async () => {
  const nowRef = { value: T0 };
  const rt = await runtimeAt(nowRef);
  const lead = await rt.addLead({ name: "Kafe Sintetis", phone: "081200000103", city: "Surabaya" });
  await rt.logReply(lead.id, "Bayarnya gimana?");
  assert.equal(rt.data.drafts.filter((item) => item.origin === "official_payment").length, 0);
  assert.ok(rt.data.tasks.some((task) => task.source === "payment_info_missing" && task.state === "pending"));
});

test("sapa ulang diam dievaluasi tick, maks 3, berhenti saat balas dan sudah bayar", async () => {
  const nowRef = { value: T0 };
  const rt = await runtimeAt(nowRef);
  const created = await rt.createProject();
  await rt.approveProject(created.activeProjectId, { agree: true });
  const lead = await rt.addLead({ name: "Resto Diam", phone: "081200000104", city: "Surabaya" });
  // Belum hari ke-3: tidak ada artefak diam.
  await rt.tick();
  assert.equal(rt.data.drafts.filter((item) => item.origin === "silence_followup").length, 0);
  nowRef.value = T0 + 3 * DAY;
  await rt.tick();
  await rt.tick();
  const drafts = rt.data.drafts.filter((item) => item.origin === "silence_followup");
  assert.equal(drafts.length, 1);
  assert.equal(drafts[0].state, "pending_approval");
  assert.equal(rt.data.outbox.filter((item) => item.state === "sent").length, 0);
  // Balas menghentikan siklus, tick berikutnya tidak membuat baru.
  await rt.logReply(lead.id, "Halo, terima kasih sudah menyapa");
  nowRef.value = T0 + 20 * DAY;
  await rt.tick();
  assert.equal(rt.data.drafts.filter((item) => item.origin === "silence_followup").length, 1);
});

test("sudah bayar: Menang, penjualan berhenti, draf terima kasih, pengingat H+1 H+7 H-3", async () => {
  const nowRef = { value: T0 };
  const rt = await runtimeAt(nowRef);
  const lead = await rt.addLead({ name: "Resto Bayar", phone: "081200000105", city: "Surabaya" });
  await rt.logReply(lead.id, "Saya tertarik");
  assert.ok(rt.data.tasks.some((task) => task.source === "reply" && task.state === "pending"));
  const result = await rt.markPaid(lead.id, { amount: 600000, paidAt: T0 });
  assert.equal(result.lead.paidAt, T0);
  assert.equal(result.lead.paidAmount, 600000);
  assert.ok(result.lead.closingAt);
  assert.equal(rt.data.tasks.filter((task) => task.source === "reply" && task.state === "pending").length, 0);
  assert.equal(result.draft.origin, "paid_thanks");
  assert.equal(result.draft.state, "pending_approval");
  assert.deepEqual(
    result.tasks.map((task) => task.dueAt - T0).sort((a, b) => a - b),
    [1 * DAY, 7 * DAY, 27 * DAY],
  );
  assert.equal(rt.data.outbox.filter((item) => item.state === "sent").length, 0);
  // Tekan lagi data sama: tidak dobel.
  const again = await rt.markPaid(lead.id, { amount: 600000, paidAt: T0 });
  assert.equal(again.duplicate, true);
  assert.equal(rt.data.payments.length, 1);
  // Tick sesudah bayar tidak membuat sapa ulang diam.
  nowRef.value = T0 + 30 * DAY;
  await rt.tick();
  assert.equal(rt.data.drafts.filter((item) => item.origin === "silence_followup").length, 0);
  await assert.rejects(() => rt.markPaid(lead.id, { amount: 0 }), /payment_amount_invalid/);
});

test("override project menimpa umum untuk info pembayaran", async () => {
  const nowRef = { value: T0 };
  const rt = await runtimeAt(nowRef);
  await rt.setSetting("followup", { payment: { price: "Rp600.000", account: "BCA 111222333 a.n. Umum" } });
  const created = await rt.createProject({ followup: { payment: { price: "Rp900.000" } } });
  await rt.approveProject(created.activeProjectId, { agree: true });
  const lead = await rt.addLead({ name: "Resto Override", phone: "081200000106", city: "Surabaya" });
  await rt.logReply(lead.id, "Cara bayarnya gimana?");
  const draft = rt.data.drafts.find((item) => item.origin === "official_payment");
  assert.match(draft.text, /Rp900\.000/);
  assert.match(draft.text, /111222333/);
});

test("permukaan UI memuat tab Follow Up dan tombol Sudah bayar", () => {
  const html = appHtml();
  assert.match(html, /Follow Up/);
  assert.match(html, /Sudah bayar/);
  assert.match(html, /Info pembayaran resmi/);
  assert.match(html, /Follow Up project ini/);
  assert.match(html, /Ikut umum/);
});

test("pola chat per fase dan pemicu, variabel, link, override project", async () => {
  const { renderChatPattern } = await import("../src/followup.mjs");
  const cfg = resolveFollowup(
    { payment: { price: "Rp600.000", methods: "transfer bank" }, patterns: { tanya_harga: { text: "Halo {name} di {city}, harga {category} {price} via {method}. {link}", link: "https://contoh.id/harga" } } },
    { patterns: { hot: { text: "Halo {name}, pola project hot." } } },
  );
  assert.equal(
    renderChatPattern(cfg, "tanya_harga", { name: "Resto Sintetis", city: "Surabaya", category: "restoran" }),
    "Halo Resto Sintetis di Surabaya, harga restoran Rp600.000 via transfer bank. https://contoh.id/harga",
  );
  assert.equal(renderChatPattern(cfg, "hot", { name: "Resto Sintetis" }), "Halo Resto Sintetis, pola project hot.");
  assert.match(renderChatPattern(cfg, "cold", { name: "Resto Sintetis" }), /boleh saya bantu/);
  assert.equal(renderChatPattern(cfg, "blokir", { name: "Resto Sintetis" }), "");
  assert.throws(() => normalizeFollowup({ patterns: { hot: { text: "Halo {foo}" } } }), /followup_invalid/);
  assert.throws(() => normalizeFollowup({ patterns: { hot: { link: "https://bit.ly/x" } } }), /followup_invalid/);

  const nowRef = { value: T0 };
  const rt = await runtimeAt(nowRef);
  await rt.setSetting("followup", {
    payment: { price: "Rp600.000", methods: "transfer bank", account: "BCA 1234567890 a.n. Sintetis" },
    patterns: {
      tanya_harga: { text: "Halo {name}, harganya {price}. Detailnya di {link}", link: "https://contoh.id/harga" },
      pembayaran_diterima: { text: "Halo {name}, pembayaran diterima, terima kasih banyak." },
    },
  });
  const lead = await rt.addLead({ name: "Resto Pola", phone: "081200000107", city: "Surabaya", category: "restoran" });
  await rt.logReply(lead.id, "Berapa harganya?");
  const priceDraft = rt.data.drafts.find((item) => item.origin === "chat_pattern" && item.patternKey === "tanya_harga");
  assert.ok(priceDraft);
  assert.match(priceDraft.text, /Rp600\.000/);
  assert.match(priceDraft.text, /https:\/\/contoh\.id\/harga/);
  assert.equal(priceDraft.state, "pending_approval");
  assert.equal(rt.data.outbox.length, 0);
  const paid = await rt.markPaid(lead.id, { amount: 600000, paidAt: T0 });
  assert.match(paid.draft.text, /pembayaran diterima/);
  const html = appHtml();
  assert.match(html, /Pola chat per fase dan pemicu/);
  assert.match(html, /Prospek bertanya pembayaran/);
  assert.match(html, /Pratinjau/);
});
