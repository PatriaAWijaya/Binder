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

test("runtime kosong terkunci, draf project mengunci gate, setuju membuka", async () => {
  const { rt } = await runtime();
  assert.deepEqual(rt.projectView().projects, []);
  assert.equal(rt.projectView().project, null);
  assert.equal(rt.projectView().locked, true);
  await assert.rejects(() => rt.scrapeStart({ sourceChannel: "linkedin", query: "usaha" }), /project_locked/);

  const created = await rt.createProject();
  assert.equal(created.locked, true);
  assert.equal(created.project.plan.scenarios.length, 5);
  const lead = await rt.addLead({ name: "Lead Terkunci", phone: "081200000601", city: "Surabaya" });
  await assert.rejects(() => rt.createCampaign({ name: "X", leadIds: [lead.id] }), /project_locked/);
  await assert.rejects(() => rt.draftFollowup(lead.id, "Halo"), /project_locked/);
  await assert.rejects(() => rt.logReply(lead.id, "Saya tertarik"), /project_locked/);
  await assert.rejects(() => rt.markClosing(lead.id), /project_locked/);
  await assert.rejects(() => rt.approveProject(created.activeProjectId, {}), /project_agree_required/);
  await assert.rejects(() => rt.approveProject("tidak-ada", { agree: true }), /project_not_found/);

  const approved = await rt.approveProject(created.activeProjectId, { agree: true });
  assert.equal(approved.locked, false);
  const job = await rt.scrapeStart({ sourceChannel: "linkedin" });
  assert.equal(job.state, "waiting_manual");
  assert.match(job.query, /Pemilik usaha kecil dan menengah/);
  assert.match(job.query, /Surabaya/);
  assert.equal(job.projectId, created.activeProjectId);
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
  assert.match(ui, /var projLocked=projectLock&&\(m\[0\]==="database"\|\|m\[0\]==="campaign"\|\|m\[0\]==="chat"\);/);
  assert.match(ui, /if\(projectLock&&\(page==="database"\|\|page==="campaign"\|\|page==="chat"\)\)/);
});
