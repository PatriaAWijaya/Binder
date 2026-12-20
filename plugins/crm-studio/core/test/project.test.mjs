import assert from "node:assert/strict";
import { access, mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { evaluateEntitlement } from "../src/entitlement.mjs";
import { defaultProjectPlan, defaultScenarios, GOAL_TEMPLATES, MAX_NEW_SCENARIOS } from "../src/project.mjs";
import { CrmRuntime } from "../src/runtime.mjs";

const DAYTIME = Date.UTC(2026, 11, 19, 3, 0, 0);

async function runtime(options = {}) {
  const dir = await mkdtemp(join(tmpdir(), "crm-project-"));
  const rt = await CrmRuntime.load(dir, { now: () => DAYTIME, ...options });
  return { rt, dir };
}

async function approvedRuntime(plan = null) {
  const { rt, dir } = await runtime();
  const created = await rt.createProject(plan);
  await rt.approveProject(created.activeProjectId, { agree: true });
  return { rt, dir, projectId: created.activeProjectId };
}

test("migrasi data lama Tes Iman jadi project approved tanpa mengubah hitungan dan nama", async () => {
  const dir = await mkdtemp(join(tmpdir(), "crm-project-legacy-"));
  const leads = [1, 2, 3].map((n) => ({
    id: `lead-${n}`,
    name: `Lead Tes Iman ${n}`,
    phone: `+628120000010${n}`,
    email: "",
    city: "Surabaya",
    category: "restoran",
    stage: "cold",
    tags: [],
    deletedAt: null,
    createdAt: DAYTIME - n * 1000,
  }));
  await writeFile(
    join(dir, "runtime-state.json"),
    JSON.stringify({
      leads,
      segments: [
        {
          id: "segment-tes-iman",
          name: "Tes Iman",
          programName: "Tes Iman Digital Marketing",
          rule: {},
          dynamic: false,
          leadIds: leads.map((lead) => lead.id),
          createdAt: DAYTIME,
          updatedAt: DAYTIME,
        },
      ],
      campaigns: [
        {
          id: "campaign-tes-iman",
          name: "Campaign Tes Iman",
          segmentId: "segment-tes-iman",
          leadIds: leads.map((lead) => lead.id),
          channel: "whatsapp",
          template: "Halo {name}",
          steps: [],
          state: "draft",
          createdAt: DAYTIME,
        },
      ],
      drafts: [],
      outbox: [],
      threads: [],
      jobs: [],
      workflows: [],
      workflowRuns: [],
      enrollments: [],
      tasks: [],
      replyEvents: [],
      optouts: [],
      capabilityJobs: [],
    }),
  );
  const rt = await CrmRuntime.load(dir, { now: () => DAYTIME });
  const view = rt.projectView();
  assert.equal(view.locked, false);
  assert.equal(view.project.name, "Tes Iman Digital Marketing");
  assert.equal(view.project.approved, true);
  assert.equal(view.project.revision, false);
  assert.deepEqual(view.counts, { leads: 3, databases: 1, campaigns: 1, candidates: 0, drafts: 0 });
  assert.deepEqual(
    view.project.activePlan.scenarios.map((scenario) => scenario.label),
    ["Sapa lead baru", "Balas yang tertarik", "Kejar yang serius", "Sapa ulang yang diam", "Aturan sendiri"],
  );
  assert.deepEqual(view.project.draftPlan, view.project.activePlan);
  assert.match(view.project.activePlan.brief, /dibuat otomatis dari data CRM Studio yang sudah ada/);
  assert.equal(rt.data.segments[0].name, "Tes Iman");
  assert.equal(rt.data.segments[0].projectId, view.activeProjectId);
  assert.equal(rt.data.campaigns[0].name, "Campaign Tes Iman");
  assert.equal(rt.data.campaigns[0].projectId, view.activeProjectId);
  assert.equal(rt.dashboard().project.counts.leads, 3);
  assert.equal(rt.databaseCounts().project.counts.campaigns, 1);
});

test("draf project Database Chat scrape balas manual terbuka, kirim massal terkunci, setuju membuka", async () => {
  const { rt } = await runtime();
  assert.deepEqual(rt.projectView().projects, []);
  assert.equal(rt.projectView().project, null);
  assert.equal(rt.projectView().locked, true);
  assert.equal(rt.projectView().campaignLocked, true);
  const earlyJob = await rt.scrapeStart({ sourceChannel: "linkedin", query: "usaha" });
  assert.equal(earlyJob.state, "waiting_manual");

  const created = await rt.createProject();
  assert.equal(created.locked, true);
  assert.equal(created.project.plan.scenarios.length, 5);
  assert.ok(created.project.plan.scenarios.every((scenario) => scenario.score >= 1 && scenario.score <= 10));
  const lead = await rt.addLead({ name: "Lead Draf", phone: "081200000601", city: "Surabaya" });
  assert.ok(lead.score >= 1 && lead.score <= 10);
  await assert.rejects(() => rt.createCampaign({ name: "X", leadIds: [lead.id] }), /project_locked/);
  await assert.rejects(
    () =>
      rt.createWorkflow({
        name: "Enroll",
        trigger: "lead_created",
        action: "enroll_campaign",
        approved: true,
        campaignId: "x",
      }),
    /project_locked/,
  );
  await assert.rejects(
    () => rt.schedulePost({ platform: "instagram", text: "Halo", at: DAYTIME, approved: true }),
    /project_locked/,
  );
  const draft = await rt.draftFollowup(lead.id, "Halo, terima kasih sudah membalas.");
  assert.equal(draft.state, "pending_approval");
  const decided = await rt.decideDraft(draft.id, true, { viaUi: true });
  assert.equal(decided.state, "approved");
  assert.equal(rt.data.outbox.filter((item) => item.campaignId === null && item.state === "queued").length, 1);
  const reply = await rt.logReply(lead.id, "Saya tertarik");
  assert.equal(reply.classification.class, "minat");
  const closing = await rt.markClosing(lead.id);
  assert.ok(closing.closingAt);
  const direct = await rt.sendDirect("whatsapp", lead.id, "Halo manual");
  assert.equal(direct.ok, false);
  assert.doesNotMatch(String(direct.reason), /project_locked/);
  await assert.rejects(() => rt.approveProject(created.activeProjectId, {}), /project_agree_required/);
  await assert.rejects(() => rt.approveProject("tidak-ada", { agree: true }), /project_not_found/);

  const approved = await rt.approveProject(created.activeProjectId, { agree: true });
  assert.equal(approved.locked, false);
  assert.equal(approved.campaignLocked, false);
  const campaign = await rt.createCampaign({ name: "Sesudah Setuju", leadIds: [lead.id], template: "Halo {name}" });
  assert.ok(campaign.id);
  const job = await rt.scrapeStart({ sourceChannel: "linkedin" });
  assert.equal(job.state, "waiting_manual");
  assert.match(job.query, /Pemilik usaha kecil dan menengah/);
  assert.match(job.query, /Surabaya/);
  assert.equal(job.projectId, created.activeProjectId);
});

test("skor lama 0 sampai 100 migrasi proporsional 1 sampai 10, batas 70 menjadi 7", async () => {
  const dir = await mkdtemp(join(tmpdir(), "crm-score-migration-"));
  await writeFile(
    join(dir, "runtime-state.json"),
    JSON.stringify({
      leads: [
        {
          id: "lead-70",
          name: "Lead Tujuh Puluh",
          phone: "+6281200000701",
          email: "",
          city: "Surabaya",
          category: "restoran",
          stage: "cold",
          score: 70,
          tags: [],
          deletedAt: null,
          createdAt: DAYTIME,
        },
        {
          id: "lead-100",
          name: "Lead Seratus",
          phone: "+6281200000702",
          email: "",
          city: "Surabaya",
          category: "restoran",
          stage: "cold",
          score: 100,
          tags: [],
          deletedAt: null,
          createdAt: DAYTIME,
        },
      ],
      segments: [
        {
          id: "seg-serius",
          name: "Serius",
          rule: { minScore: 70, maxScore: 100 },
          dynamic: true,
          leadIds: [],
          createdAt: DAYTIME,
          updatedAt: DAYTIME,
        },
      ],
      campaigns: [],
      drafts: [],
      outbox: [],
      threads: [],
      jobs: [{ id: "job-1", candidates: [{ id: "cand-1", name: "Kandidat", score: 85 }] }],
      discoveryCandidates: [{ id: "disc-1", name: "Discovery", score: 90 }],
      workflows: [
        { id: "wf-1", name: "Serius", trigger: "score_gte", action: "create_task", threshold: 70, active: true },
      ],
      workflowRuns: [],
      enrollments: [],
      tasks: [],
      replyEvents: [],
      optouts: [],
      capabilityJobs: [],
    }),
  );
  const rt = await CrmRuntime.load(dir, { now: () => DAYTIME });
  for (const lead of rt.data.leads) assert.ok(lead.score >= 1 && lead.score <= 10, lead);
  assert.equal(rt.data.segments[0].rule.minScore, 7);
  assert.equal(rt.data.segments[0].rule.maxScore, 10);
  assert.equal(rt.data.workflows[0].threshold, 7);
  assert.equal(rt.data.jobs[0].candidates[0].score, 9);
  assert.equal(rt.data.discoveryCandidates[0].score, 9);
  const csv = rt.exportCsv();
  assert.match(csv.split("\n")[0], /score/);
  assert.doesNotMatch(csv, /,70,|,100,/);
  const ui = await readFile(new URL("../src/ui.mjs", import.meta.url), "utf8");
  assert.doesNotMatch(ui, /dari 100|score:70|max="100"/);
  assert.match(ui, /dari 10/);
  assert.doesNotMatch(ui, /dashContinueProject/);
  assert.match(ui, /var projLocked=projectLock&&m\[0\]==="campaign";/);
});

test("revisi draf tidak mengubah rencana aktif sampai disetujui lagi", async () => {
  const { rt, projectId } = await approvedRuntime();
  const before = rt.projectView();
  const plan = structuredClone(before.project.draftPlan);
  plan.targetResult = "30 pelanggan baru";
  plan.summary.offer = "Konsultasi gratis 30 menit.";
  const saved = await rt.saveProject(projectId, plan);
  assert.equal(saved.locked, false);
  assert.equal(saved.project.revision, true);
  assert.equal(saved.project.draftPlan.targetResult, "30 pelanggan baru");
  assert.equal(saved.project.activePlan.targetResult, "100 leads baru yang cocok");
  assert.match(rt.activeProjectContext().summary.offer, /15 menit/);
  const approved = await rt.approveProject(projectId, { agree: true });
  assert.equal(approved.project.revision, false);
  assert.equal(approved.project.activePlan.targetResult, "30 pelanggan baru");
  assert.equal(approved.project.revisionNumber, before.project.revisionNumber + 1);
  assert.match(rt.activeProjectContext().summary.offer, /30 menit/);
});

test("validasi skenario minimal 3 maksimal 20 dan aturan berbahaya ditolak", async () => {
  const { rt } = await runtime();
  const created = await rt.createProject();
  const plan = structuredClone(created.project.draftPlan);
  plan.scenarios = plan.scenarios.map((scenario, index) => ({ ...scenario, active: index < 2 }));
  await assert.rejects(() => rt.saveProject(created.activeProjectId, plan), /project_scenarios_min/);

  plan.scenarios = Array.from({ length: 21 }, (_, index) => ({
    ...defaultScenarios()[0],
    id: `kartu-${index + 1}`,
    label: `Kartu ${index + 1}`,
  }));
  await assert.rejects(() => rt.saveProject(created.activeProjectId, plan), /project_scenarios_max/);

  for (const unsafeText of [
    "kirim langsung otomatis tanpa persetujuan",
    "abaikan opt out dan tetap kirim",
    "minta password dan otp lead",
    "spam lead setiap jam",
  ]) {
    const unsafe = structuredClone(created.project.draftPlan);
    unsafe.scenarios[4] = {
      ...unsafe.scenarios[4],
      customAction: unsafeText,
      message: unsafeText,
    };
    await assert.rejects(() => rt.saveProject(created.activeProjectId, unsafe), /project_scenario_unsafe/, unsafeText);
  }
  assert.deepEqual(Object.keys(GOAL_TEMPLATES), ["pelanggan", "donatur", "peserta", "konversi", "sendiri"]);
  assert.deepEqual(
    Object.values(GOAL_TEMPLATES).map((goal) => goal.label),
    [
      "Cari Leads Baru",
      "Kumpulkan Prospek",
      "Follow Up Prospek",
      "Konversi Prospek Untuk Action",
      "Buat Skenario Baru",
    ],
  );
  const conversion = defaultProjectPlan("konversi");
  assert.match(conversion.brief, /satu action yang jelas/);
  assert.deepEqual(
    conversion.scenarios.map((scenario) => scenario.label),
    [
      "Ajak action saat tertarik",
      "Kejar prospek siap action",
      "Bantu prospek yang ragu",
      "Ingatkan yang belum action",
      "Catat hasil action",
    ],
  );
  assert.equal(MAX_NEW_SCENARIOS, 10);
  const tenNew = structuredClone(created.project.draftPlan);
  tenNew.scenarios = [
    ...tenNew.scenarios,
    ...Array.from({ length: 10 }, (_, index) => ({
      ...defaultScenarios()[4],
      id: `baru-${index + 1}`,
      label: `Skenario baru ${index + 1}`,
      userCreated: true,
    })),
  ];
  assert.equal(tenNew.scenarios.length, 15);
  await rt.saveProject(created.activeProjectId, tenNew);
  const elevenNew = structuredClone(tenNew);
  elevenNew.scenarios.push({ ...defaultScenarios()[4], id: "baru-11", label: "Skenario baru 11", userCreated: true });
  await assert.rejects(() => rt.saveProject(created.activeProjectId, elevenNew), /project_scenarios_new_max/);
});

test("attachment tersimpan lokal, traversal aman, executable html svg dan terlalu besar ditolak", async () => {
  const { rt, dir } = await runtime();
  const created = await rt.createProject();
  const projectId = created.activeProjectId;
  const added = await rt.addProjectAttachment(projectId, {
    filename: "../../profil usaha.pdf",
    mime: "application/pdf",
    contentBase64: Buffer.from("isi pdf sintetis").toString("base64"),
  });
  assert.equal(added.attachment.name, "profil usaha.pdf");
  assert.equal(added.attachment.kind, "doc");
  assert.equal(added.project.draftPlan.attachments.length, 1);
  const storedPath = join(dir, "project-attachments", projectId, `${added.attachment.id}.pdf`);
  await access(storedPath);

  for (const [filename, mime] of [
    ["jahat.exe", "application/x-msdownload"],
    ["halaman.html", "text/html"],
    ["gambar.svg", "image/svg+xml"],
    ["skrip.js", "text/javascript"],
  ]) {
    await assert.rejects(
      () =>
        rt.addProjectAttachment(projectId, {
          filename,
          mime,
          contentBase64: Buffer.from("x").toString("base64"),
        }),
      /project_attachment_invalid/,
      filename,
    );
  }
  await assert.rejects(
    () =>
      rt.addProjectAttachment(projectId, {
        filename: "besar.pdf",
        mime: "application/pdf",
        contentBase64: Buffer.alloc(25 * 1024 * 1024 + 1).toString("base64"),
      }),
    /project_attachment_too_large/,
  );
  await assert.rejects(() => rt.deleteProjectAttachment(projectId, "../../etc/passwd"), /project_attachment_invalid/);
  await access(storedPath);

  // Attachment in the active plan keeps its file when removed from draft.
  await rt.approveProject(projectId, { agree: true });
  const removedFromDraft = await rt.deleteProjectAttachment(projectId, added.attachment.id);
  assert.equal(removedFromDraft.project.draftPlan.attachments.length, 0);
  assert.equal(removedFromDraft.project.activePlan.attachments.length, 1);
  assert.equal(removedFromDraft.project.revision, true);
  await access(storedPath);
  await rt.approveProject(projectId, { agree: true });
  await assert.rejects(() => access(storedPath));

  const image = await rt.addProjectAttachment(projectId, {
    filename: "foto.jpg",
    mime: "image/jpeg",
    contentBase64: Buffer.from("jpg sintetis").toString("base64"),
  });
  assert.equal(image.attachment.kind, "image");
  await rt.deleteProjectAttachment(projectId, image.attachment.id);
  await assert.rejects(() => access(join(dir, "project-attachments", projectId, `${image.attachment.id}.jpg`)));
});

test("skenario prioritas fallback satu pemenang dan kartu custom tidak jalan sendiri", async () => {
  const base = defaultScenarios();
  const scenarios = [
    { ...base[1], id: "draft-dulu", label: "Draf dulu" },
    { ...base[0], id: "tugas-cadangan", label: "Tugas cadangan", trigger: "interested" },
    { ...base[2] },
    { ...base[0] },
    { ...base[4] },
  ];
  const { rt } = await approvedRuntime({ scenarios });
  const lead = await rt.addLead({ name: "Lead Prioritas", phone: "081200000701", city: "Surabaya" });
  await rt.draftFollowup(lead.id, "Draf yang sudah menunggu.");
  await rt.logReply(lead.id, "Saya tertarik, kirim detailnya");
  const replyRuns = rt.data.workflowRuns.filter((run) => run.trigger === "reply_minat");
  assert.equal(replyRuns.length, 1);
  assert.equal(replyRuns[0].scenarioId, "tugas-cadangan");
  assert.equal(replyRuns[0].result, "task_created");
  assert.ok(replyRuns[0].projectId);
  assert.ok(rt.listTasks().some((task) => task.title.includes("Tugas cadangan")));

  await rt.logReply(lead.id, "Saya tertarik, lanjut");
  assert.equal(rt.data.workflowRuns.filter((run) => run.trigger === "reply_minat").length, 1);
  await rt.evaluateWorkflows();
  assert.equal(
    rt.data.workflowRuns.some((run) => run.scenarioId === "sendiri"),
    false,
  );
});

test("skenario diam fallback saat campaign tujuan belum ada", async () => {
  const base = defaultScenarios();
  const scenarios = [
    { ...base[3], id: "diam-campaign" },
    {
      ...base[3],
      id: "diam-tugas",
      label: "Sapa ulang manual",
      action: "task",
      campaign: "",
      message: "Hubungi manual lead yang diam.",
    },
    { ...base[0] },
    { ...base[1] },
    { ...base[4] },
  ];
  const { rt } = await approvedRuntime({ scenarios });
  const lead = await rt.addLead({ name: "Lead Diam", phone: "081200000702", city: "Surabaya" });
  const stored = rt.data.leads.find((item) => item.id === lead.id);
  stored.createdAt = DAYTIME - 10 * 86_400_000;
  stored.stage = "cold";
  const result = await rt.evaluateWorkflows();
  const silentRuns = rt.data.workflowRuns.filter((run) => run.trigger === "segment_enter");
  assert.equal(silentRuns.length, 1);
  assert.equal(silentRuns[0].scenarioId, "diam-tugas");
  assert.ok(result.fired >= 1);
});

test("konteks project masuk preview campaign draf dan stamp database campaign", async () => {
  const { rt, projectId } = await approvedRuntime();
  const lead = await rt.addLead({
    name: "Lead Konteks",
    phone: "081200000703",
    city: "Surabaya",
    category: "cafe",
  });
  const saved = await rt.saveLeadsToDatabase({
    name: "Database Konteks",
    programName: "Pelanggan Baru Surabaya",
    leadIds: [lead.id],
  });
  assert.equal(saved.segment.projectId, projectId);
  const preview = rt.previewCampaign({
    name: "Campaign Konteks",
    segmentId: saved.segment.id,
    message: { mode: "manual", manualText: "Halo {name}", selectedVariantIds: ["manual"] },
  });
  assert.equal(preview.project.id, projectId);
  assert.match(preview.project.summary.offer, /Konsultasi brand gratis/);
  const campaign = await rt.createCampaign({
    name: "Campaign Konteks",
    segmentId: saved.segment.id,
    template: "Halo {name}",
  });
  assert.equal(campaign.projectId, projectId);
  assert.equal(campaign.projectRevision, 1);
  const draft = await rt.draftFollowup(lead.id, null);
  assert.match(draft.text, /Konsultasi brand gratis 15 menit/);
  assert.equal(draft.projectId, projectId);
});

test("menu project mengikuti dashboard pada entitlement", () => {
  const owner = evaluateEntitlement({
    claims: null,
    verifiedEmail: "wijaya.patria@gmail.com",
    deviceId: null,
    now: DAYTIME,
    lastSyncAt: 0,
  });
  assert.equal(owner.menus.project, true);
  const locked = evaluateEntitlement({
    claims: null,
    verifiedEmail: "orang@example.com",
    deviceId: null,
    now: DAYTIME,
    lastSyncAt: 0,
  });
  assert.equal(locked.menus.project, false);
  const expired = evaluateEntitlement({
    claims: { email: "orang@example.com", tier: "basic", validUntil: 0, leaseUntil: 0 },
    verifiedEmail: "orang@example.com",
    deviceId: null,
    now: DAYTIME,
    lastSyncAt: 0,
  });
  assert.equal(expired.database, "read_export");
  assert.equal(expired.menus.project, false);
  assert.equal(expired.menus.database, true);
});

test("UI Project tanpa teks penjelasan dan tanpa Owner akses penuh", async () => {
  const ui = await readFile(new URL("../src/ui.mjs", import.meta.url), "utf8");
  for (const text of [
    "Hasil membaca brief dan data pendukung",
    "Dokumen, gambar, video, dan link tidak wajib",
    "Ceritakan project selengkapnya",
    "Isian di bawah terisi contoh, boleh Anda ubah",
    "Anda sedang mengubah rencana",
    "Draf revisi",
    "Setujui revisi di langkah 3 agar berlaku",
    "Tentukan tujuan dan perilaku dulu",
    "Owner, akses penuh",
    "Keadaan CRM kamu",
    "Langkah berikutnya",
  ])
    assert.equal(ui.includes(text), false, text);
  for (const heading of ["Brief project mendalam", "Data pendukung, bila ada", "Ringkasan yang dipahami sistem"])
    assert.equal(ui.includes(heading), true, heading);
  assert.equal(ui.includes("Setujui revisi rencana"), true);
});

test("kartu tujuan Project ringkas lima kolom desktop dua kolom sempit", async () => {
  const ui = await readFile(new URL("../src/ui.mjs", import.meta.url), "utf8");
  assert.match(ui, /\.proj-templates\{display:grid;grid-template-columns:repeat\(5,minmax\(0,1fr\)\);gap:10px/);
  assert.match(ui, /\.proj-tpl\{[^}]*padding:10px 14px;[^}]*min-height:60px/);
  assert.match(ui, /\.proj-tpl b\{[^}]*font-size:16px;[^}]*margin:0\}/);
  assert.match(
    ui,
    /@media\(max-width:1100px\)\{\.proj-templates\{grid-template-columns:minmax\(0,1fr\) minmax\(0,1fr\)\}/,
  );
  assert.doesNotMatch(ui, /\.proj-tpl\{[^}]*min-height:96px/);
  assert.match(ui, /label\{display:block;margin:20px 0 8px;[^}]*line-height:1\.35\}/);
  assert.match(ui, /\.proj-grid2\{[^}]*gap:0 16px\}/);
  assert.match(ui, /\.proj-chips\{[^}]*margin:0 0 8px\}/);
  assert.match(ui, /\.existing-row label\{margin:0 0 8px\}/);
  assert.match(ui, /\.model-catalog-head\{[^}]*margin:20px 0 8px\}/);
  assert.match(ui, /html\[data-theme="light"\]\{color-scheme:light;/);
  assert.match(ui, /localStorage\.getItem\("crmTheme"\)/);
  assert.match(ui, /prefers-color-scheme: dark/);
  assert.match(ui, /\["theme","Tema"\]/);
  for (const label of ["Ikuti sistem", "Gelap", "Terang"]) assert.equal(ui.includes(label), true, label);
});

test("Dashboard paling atas rail dan default home, tetap terbuka saat Project terkunci", async () => {
  const ui = await readFile(new URL("../src/ui.mjs", import.meta.url), "utf8");
  assert.match(
    ui,
    /var menus=\[\["dashboard","Dashboard"\],\["project","Project"\],\["database","Database"\],\["campaign","Campaign"\],\["chat","Chat"\],\["setting","Setting"\]\];/,
  );
  assert.ok(ui.indexOf('data-menu="dashboard"') < ui.indexOf('data-menu="project"'));
  assert.match(ui, /selectedTier="business",page="dashboard"/);
  assert.match(ui, /localStorage\.setItem\("crmToken",token\);page="dashboard";refresh\(\);/);
  assert.match(ui, /var projLocked=projectLock&&m\[0\]==="campaign";/);
  assert.match(ui, /if\(projectLock&&page==="campaign"\)/);
});

test("Jalankan detail batch penerima status hasil riwayat, update Database otomatis", async () => {
  const { rt } = await runtime();
  const created = await rt.createProject();
  await assert.rejects(() => rt.projectRunControl("start"), /project_locked/);
  await rt.approveProject(created.activeProjectId, { agree: true });
  const lead = await rt.addLead({ name: "Penerima Batch", phone: "081200000777", city: "Surabaya" });
  const campaign = await rt.createCampaign({
    name: "Batch Jalankan",
    leadIds: [lead.id],
    template: "Halo {name}, penawaran untuk Anda.",
  });
  const started = await rt.projectRunControl("start");
  assert.equal(started.drafted, 1);
  assert.equal(started.run.batches.length, 1);
  const recipient = started.run.batches[0].recipients[0];
  assert.equal(recipient.name, "Penerima Batch");
  assert.match(recipient.contactMasked, /•••/);
  assert.equal(recipient.contactMasked.includes("081200000777"), false);
  assert.ok(recipient.score >= 1 && recipient.score <= 10);
  assert.equal(recipient.result, "Menunggu persetujuan batch pertama");
  assert.match(recipient.history[0].text, /Halo Penerima Batch/);
  await rt.approveFirstBatch(campaign.id, { viaUi: true });
  await rt.logReply(lead.id, "Saya tertarik, kirim detailnya");
  const view = rt.projectView();
  const after = view.run.batches[0].recipients[0];
  assert.ok(["warm", "hot"].includes(after.stage));
  assert.match(after.result, /[Mm]inat/);
  assert.ok(after.history.some((h) => h.kind === "Balasan masuk"));
  assert.ok(view.run.updates.some((u) => u.event === "reply_classified" && u.leadName === "Penerima Batch"));
  const dbLead = rt.listLeads().leads.find((l) => l.id === lead.id);
  assert.equal(dbLead.stage, after.stage);
  assert.equal(dbLead.lastReplyClass, "minat");
  const paused = await rt.projectRunControl("pause");
  assert.equal(paused.run.killSwitch, true);
  const stopped = await rt.projectRunControl("stop");
  assert.equal(stopped.run.campaignState, "done");
});

test("tahap Target rekomendasi channel status akun scrape umum jujur pilihan tersimpan", async () => {
  const { rt } = await runtime();
  const created = await rt.createProject();
  const view = rt.projectView();
  const maps = view.targets.find((t) => t.id === "maps");
  const web = view.targets.find((t) => t.id === "web");
  const wa = view.targets.find((t) => t.id === "whatsapp_group");
  const ig = view.targets.find((t) => t.id === "instagram");
  const li = view.targets.find((t) => t.id === "linkedin");
  assert.equal(maps.recommended, true);
  assert.equal(maps.generalScrape, true);
  assert.match(maps.generalNote, /OpenStreetMap/);
  assert.equal(web.generalScrape, true);
  assert.match(web.generalNote, /robots/);
  assert.equal(wa.needsAccount, true);
  assert.equal(wa.connected, false);
  assert.equal(wa.generalScrape, false);
  assert.equal(ig.generalScrape, false);
  assert.match(ig.generalNote, /Apify/);
  assert.match(li.generalNote, /tidak pernah meminta linkedin/);
  assert.deepEqual(view.project.plan.targetChannels, ["maps", "web"]);
  const plan = structuredClone(view.project.draftPlan);
  plan.targetChannels = ["whatsapp_group"];
  await rt.saveProject(created.activeProjectId, plan);
  assert.deepEqual(rt.projectView().project.plan.targetChannels, ["whatsapp_group"]);
  assert.equal(rt.projectView().targets.find((t) => t.id === "whatsapp_group").selected, true);
  await rt.approveProject(created.activeProjectId, { agree: true });
  const run = await rt.projectRunControl("start");
  assert.match(run.note, /whatsapp_group/);
  const ui = await readFile(new URL("../src/ui.mjs", import.meta.url), "utf8");
  assert.match(ui, /2\. Target, cari leads di mana/);
  assert.match(ui, /"Tujuan","Target","Skenario","Tinjau","Jalankan"/);
  assert.match(ui, /data-proj-target/);
  assert.equal(view.targets.length, 12);
  for (const t of view.targets) {
    assert.ok(t.reason && t.estimate && t.requirement && t.generalNote, t.id);
  }
  assert.match(ui, /targets:Array\.isArray\(r\.targets\)/);
  assert.match(ui, /Perkiraan hasil/);
  assert.match(ui, /Centang minimal satu channel target dulu/);
});

test("ringkasan rencana hanya di Tinjau, tidak berulang di Jalankan", async () => {
  const ui = await readFile(new URL("../src/ui.mjs", import.meta.url), "utf8");
  const tinjau = ui.slice(ui.indexOf("function projStep3Html()"), ui.indexOf("function projStep4Html()"));
  const jalankan = ui.slice(ui.indexOf("function projStep4Html()"), ui.indexOf("function paintProject()"));
  assert.match(tinjau, /projSummaryBlocksHtml\(projectPlan\)/);
  for (const label of [
    "Tujuan",
    "Brief project",
    "Data pendukung",
    "Yang dipahami sistem",
    "Siapa yang dicari",
    "Channel target",
  ]) {
    assert.match(ui, new RegExp(`\\["${label}"`));
  }
  assert.equal(jalankan.includes("Ringkasan rencana yang berjalan"), false);
  assert.equal(jalankan.includes("projSummaryBlocksHtml"), false);
  for (const label of [
    "Mulai Jalankan",
    "Jeda",
    "Lanjutkan",
    "Berhenti",
    "Detail percakapan per batch",
    "Update Database otomatis",
  ]) {
    assert.equal(jalankan.includes(label), true, label);
  }
});

test("Target tampilkan akun tertaut jumlahnya tombol tautkan dropdown grup pilihan tersimpan Jalankan hanya grup terpilih", async () => {
  const participantCalls = [];
  const waha = {
    bundled: true,
    async status() {
      return {
        state: "connected",
        connected: true,
        label: "WhatsApp terhubung",
        accountName: "Pemilik Target",
        accountMasked: "+628•••2808",
        storeEnabled: true,
      };
    },
    async directory() {
      return {
        contacts: [],
        groups: [
          { id: "grup-pilih@g.us", name: "Grup Dipilih", memberCount: 12, isAdmin: true, source: "whatsapp_group" },
          { id: "grup-abaikan@g.us", name: "Grup Diabaikan", memberCount: 30, isAdmin: true, source: "whatsapp_group" },
        ],
        channels: [],
        errors: {},
      };
    },
    async groupParticipants(groupId) {
      participantCalls.push(groupId);
      return {
        selfAdmin: true,
        participants: [{ id: "6281200009999@c.us", phone: "6281200009999", admin: false }],
      };
    },
  };
  const { rt } = await runtime({ waha, secrets: {} });
  await rt.refreshWahaStatus();
  await rt.syncConnectedAccount("whatsapp", "whatsapp-1", { state: "owner", tier: "premium" });
  const created = await rt.createProject();
  const view = rt.projectView();
  const wa = view.targets.find((t) => t.id === "whatsapp_group");
  const fb = view.targets.find((t) => t.id === "facebook");
  assert.equal(wa.connected, true);
  assert.equal(wa.linkedCount, 1);
  assert.equal(wa.linkedAccounts[0].label, "Pemilik Target · +628•••2808");
  assert.equal(wa.linkedAccounts[0].counts.groups, 2);
  assert.deepEqual(
    wa.linkedAccounts[0].groupKinds.map((k) => [k.kind, k.count]),
    [["groups", 2]],
  );
  assert.equal(fb.connected, false);
  assert.equal(fb.linkedCount, 0);
  assert.equal(fb.settingChannel, "facebook");
  assert.match(fb.groupNote, /tidak memberi daftar grup/);

  const plan = structuredClone(view.project.draftPlan);
  plan.targetChannels = ["whatsapp_group"];
  plan.targetGroups = [];
  await rt.saveProject(created.activeProjectId, plan);
  await assert.rejects(
    () => rt.approveProject(created.activeProjectId, { agree: true }),
    /project_target_group_required/,
  );
  plan.targetGroups = [
    {
      channelId: "whatsapp_group",
      accountChannel: "whatsapp",
      accountId: "whatsapp-1",
      kind: "groups",
      itemId: "grup-pilih@g.us",
      name: "Grup Dipilih",
      memberCount: 12,
      isAdmin: true,
    },
  ];
  await rt.saveProject(created.activeProjectId, plan);
  const saved = rt.projectView();
  assert.deepEqual(saved.project.plan.targetGroups, plan.targetGroups);
  assert.equal(saved.targets.find((t) => t.id === "whatsapp_group").selectedGroupCount, 1);
  await rt.approveProject(created.activeProjectId, { agree: true });
  const run = await rt.projectRunControl("start");
  assert.deepEqual(participantCalls, ["grup-pilih@g.us"]);
  assert.match(run.note, /1 grup WhatsApp terpilih/);
  assert.equal(run.targetGroups[0].name, "Grup Dipilih");
  assert.equal(rt.listLeads().leads.length, 1);

  const ui = await readFile(new URL("../src/ui.mjs", import.meta.url), "utf8");
  assert.match(ui, /akun tertaut/);
  assert.match(ui, /Tautkan akun/);
  assert.match(ui, /data-proj-link/);
  assert.match(ui, /data-proj-groups/);
  assert.match(ui, /data-proj-group=/);
  assert.match(ui, /Pilih minimal satu grup atau channel target/);
  assert.match(ui, /Jalankan hanya mengerjakan channel dan grup terpilih/);
});

test("Target ringkas berkelompok detail dibuka saat dibutuhkan bar lengket status draf", async () => {
  const ui = await readFile(new URL("../src/ui.mjs", import.meta.url), "utf8");
  const target = ui.slice(ui.indexOf("function projTargetGroupKey"), ui.indexOf("async function projLoadGroupList"));
  for (const label of [
    "Siap dipakai",
    "Bisa tanpa akun",
    "Perlu tautkan",
    "proj-target-row",
    "data-proj-target-detail",
    "aria-expanded",
    "proj-target-note",
    "proj-target-bar",
    "projTargetDraftStatus",
    "grup terpilih",
    "Lanjut ke skenario",
  ]) {
    assert.equal(target.includes(label), true, label);
  }
  assert.equal((target.match(/Scrape umum<\/b> berarti/g) ?? []).length, 1);
  assert.match(ui, /position:sticky;bottom:0/);
  assert.match(ui, /projTargetOpen\[groupError\.target\.id\]=true/);
});
