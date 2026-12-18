// CRM Studio Project plan: goal templates, default behaviour scenarios,
// plan validation, legacy migration and attachment classification.
// Pure data logic only. Runtime owns storage and execution.

import { randomUUID } from "node:crypto";

export const MIN_ACTIVE_SCENARIOS = 3;
export const MAX_SCENARIOS = 20;
export const MAX_ATTACHMENT_BYTES = 25 * 1024 * 1024;
export const DEFAULT_GUARDRAIL =
  "Pesan hanya terkirim sesudah persetujuan saya. Lead yang berhenti atau opt out tidak dikirimi lagi.";

export function projectError(code, plainMessage) {
  return Object.assign(new Error(code), { plainMessage });
}

const GUARDRAIL = DEFAULT_GUARDRAIL;

export const GOAL_TEMPLATES = Object.freeze({
  pelanggan: {
    label: "Cari pelanggan",
    desc: "Temukan calon pembeli, sapa, lalu kejar sampai closing.",
    projectName: "Pelanggan Baru Surabaya",
    targetResult: "15 pelanggan baru",
    who: "Pemilik usaha kecil dan menengah",
    area: "Surabaya dan sekitarnya",
    brief:
      "Latar belakang: Usaha kami membantu pemilik usaha kecil menaikkan penjualan lewat brand yang lebih dipercaya.\nProduk atau program: Konsultasi brand 15 menit, gratis, tanpa kewajiban membeli.\nKeunggulan: Pengalaman lebih dari 20 tahun di brand dan komunitas, bahasa sederhana, contoh nyata dari usaha lokal.\nSiapa sasaran dan masalah mereka: Pemilik usaha kecil dan menengah di Surabaya yang penjualannya datar dan promosinya tidak konsisten.\nPenawaran: Konsultasi gratis 15 menit, sesudah itu penawaran paket pendampingan bila cocok.\nBatasan yang tidak boleh dilanggar: Jangan menjanjikan penjualan pasti naik. Jangan menekan. Berhenti bila menolak.\nNada bicara: Hangat, singkat, seperti ngobrol, tanpa istilah teknis.\nClosing dianggap berhasil bila: Lead setuju jadwal konsultasi dan hadir.",
    summary: {
      goal: "Mendapatkan 15 pelanggan baru lewat konsultasi brand gratis 15 menit.",
      audience: "Pemilik usaha kecil dan menengah di Surabaya, penjualan datar, promosi tidak konsisten.",
      offer: "Konsultasi brand gratis 15 menit, tanpa kewajiban membeli.",
      limits: "Tanpa janji penjualan pasti. Tanpa tekanan. Berhenti bila menolak.",
    },
  },
  donatur: {
    label: "Kumpulkan donatur",
    desc: "Temukan calon donatur, bangun percaya, ajak berdonasi.",
    projectName: "Donatur Program Kebaikan",
    targetResult: "50 donatur baru",
    who: "Profesional dan pemilik usaha yang peduli sosial",
    area: "Jawa Timur",
    brief:
      "Latar belakang: Program kebaikan untuk anak yatim dan keluarga dhuafa di Jawa Timur.\nProduk atau program: Donasi bulanan mulai nominal kecil, laporan penyaluran berkala.\nKeunggulan: Penyaluran terdokumentasi, laporan foto dan cerita penerima, lembaga tepercaya.\nSiapa sasaran dan masalah mereka: Profesional dan pemilik usaha yang ingin berdonasi tetapi ragu penyalurannya.\nPenawaran: Mulai donasi bulanan, bisa berhenti kapan saja.\nBatasan yang tidak boleh dilanggar: Jangan memakai foto penerima tanpa izin. Jangan menjanjikan pahala dengan angka pasti.\nNada bicara: Lembut, jujur, tidak memaksa.\nClosing dianggap berhasil bila: Donatur menyelesaikan donasi pertama.",
    summary: {
      goal: "Mendapatkan 50 donatur baru untuk program kebaikan.",
      audience: "Profesional dan pemilik usaha di Jawa Timur yang ragu soal penyaluran donasi.",
      offer: "Donasi bulanan nominal kecil, laporan penyaluran berkala, bisa berhenti kapan saja.",
      limits: "Foto penerima hanya dengan izin. Tanpa janji pahala berangka pasti.",
    },
  },
  peserta: {
    label: "Follow up peserta",
    desc: "Ingatkan peserta, jawab minat, pastikan hadir atau selesai.",
    projectName: "Follow Up Peserta Webinar",
    targetResult: "80 peserta hadir",
    who: "Pendaftar webinar yang belum konfirmasi",
    area: "Semua pendaftar online",
    brief:
      "Latar belakang: Webinar gratis untuk pemilik usaha, pendaftaran sudah masuk tetapi banyak yang belum konfirmasi.\nProduk atau program: Webinar 90 menit, materi praktis, sesi tanya jawab.\nKeunggulan: Pembicara praktisi, contoh langsung, rekaman untuk yang hadir.\nSiapa sasaran dan masalah mereka: Pendaftar yang sibuk dan mudah lupa jadwal.\nPenawaran: Konfirmasi hadir, pengingat sebelum acara, rekaman sesudahnya.\nBatasan yang tidak boleh dilanggar: Maksimal tiga pengingat. Berhenti bila minta berhenti.\nNada bicara: Ramah dan membantu, tidak menggurui.\nClosing dianggap berhasil bila: Peserta konfirmasi dan hadir saat webinar.",
    summary: {
      goal: "Memastikan 80 peserta hadir di webinar.",
      audience: "Pendaftar webinar yang belum konfirmasi dan mudah lupa jadwal.",
      offer: "Konfirmasi hadir, pengingat, dan rekaman untuk yang hadir.",
      limits: "Maksimal tiga pengingat. Berhenti bila minta berhenti.",
    },
  },
  sendiri: {
    label: "Buat sendiri",
    desc: "Tulis tujuan Anda sendiri dari nol.",
    projectName: "",
    targetResult: "",
    who: "",
    area: "",
    brief: "",
    summary: { goal: "", audience: "", offer: "", limits: "" },
  },
});
export const PROJECT_GOAL_TEMPLATES = GOAL_TEMPLATES;

export function defaultScenarios() {
  return [
    {
      id: "sapa",
      active: true,
      custom: false,
      label: "Sapa lead baru",
      desc: "Lead baru langsung ditindaklanjuti.",
      trigger: "new",
      customTrigger: "",
      extraCondition: "",
      action: "task",
      customAction: "",
      score: 70,
      days: 3,
      campaign: "",
      audience: "Semua lead project ini",
      message: "Sapa dengan ramah, tanyakan kebutuhan utamanya.",
      guardrail: GUARDRAIL,
    },
    {
      id: "balas",
      active: true,
      custom: false,
      label: "Balas yang tertarik",
      desc: "Balasan berminat disiapkan jawabannya.",
      trigger: "interested",
      customTrigger: "",
      extraCondition: "",
      action: "draft",
      customAction: "",
      score: 70,
      days: 3,
      campaign: "",
      audience: "Semua lead project ini",
      message: "Jawab pertanyaan, beri langkah berikutnya yang jelas.",
      guardrail: GUARDRAIL,
    },
    {
      id: "kejar",
      active: true,
      custom: false,
      label: "Kejar yang serius",
      desc: "Nilai keseriusan 70 ke atas dikejar.",
      trigger: "score",
      customTrigger: "",
      extraCondition: "",
      action: "task",
      customAction: "",
      score: 70,
      days: 3,
      campaign: "",
      audience: "Kelompok Serius saja",
      message: "Hubungi hari ini, tawarkan jadwal bicara.",
      guardrail: GUARDRAIL,
    },
    {
      id: "diam",
      active: true,
      custom: false,
      label: "Sapa ulang yang diam",
      desc: "Diam 3 hari masuk kampanye sapa ulang.",
      trigger: "silent",
      customTrigger: "",
      extraCondition: "",
      action: "campaign",
      customAction: "",
      score: 70,
      days: 3,
      campaign: "Sapa Ulang",
      audience: "Kelompok Dingin saja",
      message: "Sapa ulang singkat, satu ajakan membalas.",
      guardrail: GUARDRAIL,
    },
    {
      id: "sendiri",
      active: true,
      custom: true,
      label: "Aturan sendiri",
      desc: "Buat aturan bebas Anda.",
      trigger: "custom",
      customTrigger: "lead meminta hal khusus di luar pilihan lain",
      extraCondition: "",
      action: "custom",
      customAction: "buat tugas untuk saya periksa lalu siapkan draf jawaban untuk saya setujui",
      score: 70,
      days: 3,
      campaign: "",
      audience: "Semua lead project ini",
      message: "Ubah kartu ini untuk menulis aturan bebas Anda.",
      guardrail: GUARDRAIL,
    },
  ];
}
export const DEFAULT_SCENARIOS = Object.freeze(defaultScenarios());

function text(value, max = 500) {
  return String(value ?? "")
    .replace(/\u0000/g, "")
    .trim()
    .slice(0, max);
}

function templatePlan(goal) {
  const template = GOAL_TEMPLATES[goal];
  return {
    goal,
    projectName: template.projectName,
    targetResult: template.targetResult,
    who: template.who,
    area: template.area,
    brief: template.brief,
    attachments: [],
    links: [],
    allowLinks: false,
    summary: { ...template.summary },
    scenarios: defaultScenarios(),
  };
}

export function defaultProjectPlan(goal = "pelanggan", overrides = {}) {
  const key = GOAL_TEMPLATES[goal] ? goal : "pelanggan";
  return normalizeProjectPlan({ ...templatePlan(key), ...overrides, goal: overrides.goal ?? key });
}

const TRIGGERS = ["new", "interested", "score", "silent", "custom"];
const ACTIONS = ["task", "draft", "campaign", "custom"];

export function normalizeScenario(input = {}, index = 0) {
  const trigger = text(input.trigger || "custom", 40);
  const action = text(input.action || "custom", 40);
  if (!TRIGGERS.includes(trigger))
    throw projectError("project_plan_invalid", "Pilihan Jika pada kartu skenario belum dikenal.");
  if (!ACTIONS.includes(action))
    throw projectError("project_plan_invalid", "Pilihan Maka pada kartu skenario belum dikenal.");
  const score = Number(input.score ?? 70);
  const days = Number(input.days ?? 3);
  return {
    id: text(input.id, 120) || `skenario-${index + 1}`,
    active: input.active !== false,
    custom: Boolean(input.custom) || trigger === "custom" || action === "custom",
    label: text(input.label, 160),
    desc: text(input.desc, 300),
    trigger,
    customTrigger: text(input.customTrigger, 1000),
    extraCondition: text(input.extraCondition, 1000),
    action,
    customAction: text(input.customAction, 1000),
    score: Number.isFinite(score) ? Math.max(0, Math.min(100, Math.round(score))) : 70,
    days: Number.isFinite(days) ? Math.max(0, Math.min(365, Math.round(days))) : 3,
    campaign: text(input.campaign, 160),
    audience: text(input.audience, 300),
    message: text(input.message, 2000),
    guardrail: text(input.guardrail, 1000),
  };
}

const KIND_ALIASES = { doc: "doc", dokumen: "doc", image: "image", gambar: "image", video: "video" };

export function normalizeAttachment(input = {}) {
  const rawName = String(input.name ?? input.filename ?? "").replace(/\\/g, "/");
  const name = text(rawName.split("/").filter(Boolean).at(-1) ?? "", 200);
  const kind = KIND_ALIASES[text(input.kind, 40).toLowerCase()] ?? "doc";
  const size = Number(input.size ?? 0);
  return {
    id: text(input.id, 120) || randomUUID(),
    name,
    kind,
    size: Number.isFinite(size) && size > 0 ? Math.round(size) : 0,
    mime: text(input.mime, 160).toLowerCase(),
  };
}

export function normalizeProjectPlan(input = {}, basePlan = null) {
  const source = input && typeof input === "object" ? input : {};
  const goal = text(source.goal ?? basePlan?.goal ?? "pelanggan", 40) || "pelanggan";
  if (!GOAL_TEMPLATES[goal])
    throw projectError("project_plan_invalid", "Tujuan project belum dikenal. Pilih tujuan yang tersedia.");
  const base = basePlan ? structuredClone(basePlan) : templatePlan(goal);
  // A goal change with no other fields means the template for that goal.
  const onlyGoal =
    !basePlan &&
    Object.keys(source).every((key) => key === "goal" || source[key] == null) &&
    source.goal;
  const merged = onlyGoal ? base : { ...base, ...source, goal };
  const summarySource = source.summary && typeof source.summary === "object" ? source.summary : {};
  const summaryBase = base.summary ?? { goal: "", audience: "", offer: "", limits: "" };
  const scenariosSource = Array.isArray(source.scenarios) ? source.scenarios : base.scenarios;
  const scenarios = (scenariosSource ?? defaultScenarios()).map((scenario, index) =>
    normalizeScenario(scenario, index),
  );
  const seenIds = new Set();
  for (const scenario of scenarios) {
    if (seenIds.has(scenario.id)) scenario.id = `${scenario.id}-${seenIds.size + 1}`;
    seenIds.add(scenario.id);
  }
  const attachmentsSource = Array.isArray(source.attachments) ? source.attachments : base.attachments;
  const linksSource = Array.isArray(source.links) ? source.links : base.links;
  return {
    goal,
    projectName: text(merged.projectName, 200),
    targetResult: text(merged.targetResult, 300),
    who: text(merged.who, 300),
    area: text(merged.area, 300),
    brief: String(merged.brief ?? "")
      .replace(/\u0000/g, "")
      .slice(0, 20000),
    attachments: (attachmentsSource ?? []).map(normalizeAttachment),
    links: (linksSource ?? []).map((link) => ({
      url: text(typeof link === "string" ? link : link?.url, 2000),
    })),
    allowLinks: Boolean(merged.allowLinks),
    summary: {
      goal: text(summarySource.goal ?? summaryBase.goal, 1000),
      audience: text(summarySource.audience ?? summaryBase.audience, 1000),
      offer: text(summarySource.offer ?? summaryBase.offer, 1000),
      limits: text(summarySource.limits ?? summaryBase.limits, 1000),
    },
    scenarios,
  };
}

/** Safety rules from the approved dummy. Returns a plain reason or "". */
export function scenarioSafetyError(scenario) {
  const joined = [
    scenario.label,
    scenario.customTrigger,
    scenario.extraCondition,
    scenario.customAction,
    scenario.message,
    scenario.audience,
    scenario.guardrail,
  ]
    .join(" ")
    .toLowerCase();
  if (
    /(abaikan|lewati|tetap kirim|terus kirim).{0,40}(opt ?out|berhenti|menolak|stop)/.test(joined) ||
    /(opt ?out|berhenti|menolak).{0,40}(abaikan|tetap dikirim|terus dikirim)/.test(joined)
  )
    return "Aturan ditolak. Lead yang berhenti atau opt out tidak boleh dikirimi lagi.";
  if (
    /(kirim|mengirim|terkirim).{0,50}(tanpa persetujuan|tanpa izin|tanpa dicek|langsung otomatis|otomatis langsung)/.test(
      joined,
    ) ||
    /(tanpa persetujuan|tanpa izin).{0,50}(kirim|mengirim)/.test(joined)
  )
    return "Aturan ditolak. Pesan tidak boleh terkirim tanpa persetujuan Anda.";
  if (
    /\b(spam|paksa|memaksa|menipu|tipu|berbohong|palsu|bypass|jebol|curi|mencuri|password|kata sandi|otp|kode verifikasi)\b/.test(
      joined,
    )
  )
    return "Aturan ditolak. Tindakan memaksa, menipu, spam, atau mengambil data rahasia tidak boleh dibuat.";
  if (
    scenario.action === "custom" &&
    /(kirim|mengirim)/.test(String(scenario.customAction ?? "").toLowerCase()) &&
    !/(persetujuan|setujui|cek dulu|diperiksa)/.test(
      `${scenario.customAction} ${scenario.guardrail}`.toLowerCase(),
    )
  )
    return "Aturan ditolak. Tindakan mengirim harus menyebut persetujuan atau pemeriksaan Anda dulu.";
  return "";
}

export function validateProjectPlan(plan, { approve = false } = {}) {
  const scenarios = plan.scenarios ?? [];
  if (scenarios.length > MAX_SCENARIOS)
    throw projectError(
      "project_scenarios_max",
      `Maksimal ${MAX_SCENARIOS} kartu skenario. Hapus satu kartu dulu untuk menambah.`,
    );
  const active = scenarios.filter((scenario) => scenario.active !== false).length;
  if (active < MIN_ACTIVE_SCENARIOS)
    throw projectError(
      "project_scenarios_min",
      `Minimal ${MIN_ACTIVE_SCENARIOS} skenario aktif. Aktifkan kartu lain dulu.`,
    );
  for (const scenario of scenarios) {
    const unsafe = scenarioSafetyError(scenario);
    if (unsafe) throw projectError("project_scenario_unsafe", unsafe);
  }
  for (const link of plan.links ?? []) {
    let url = null;
    try {
      url = new URL(link.url);
    } catch {
      url = null;
    }
    if (!url || url.protocol !== "https:")
      throw projectError("project_plan_invalid", "Link data pendukung harus alamat https yang benar.");
  }
  for (const attachment of plan.attachments ?? []) {
    if (!attachment.name || !["doc", "image", "video"].includes(attachment.kind))
      throw projectError("project_attachment_invalid", "Data pendukung belum benar. Periksa nama dan jenis berkasnya.");
    if (attachment.size > MAX_ATTACHMENT_BYTES)
      throw projectError("project_attachment_too_large", "Berkas data pendukung maksimal 25 MB.");
  }
  if (!approve) return plan;
  if (!plan.projectName || !plan.targetResult || !plan.who || !plan.area)
    throw projectError(
      "project_plan_invalid",
      "Lengkapi nama project, target hasil, siapa yang dicari, dan wilayah dulu.",
    );
  for (const scenario of scenarios) {
    if (!scenario.label)
      throw projectError("project_plan_invalid", "Beri nama kartu dulu agar mudah dikenali.");
    if (scenario.trigger === "custom" && !scenario.customTrigger)
      throw projectError("project_plan_invalid", "Tulis kondisi bebas Anda pada bagian Jika.");
    if (scenario.action === "custom" && !scenario.customAction)
      throw projectError("project_plan_invalid", "Tulis tindakan bebas Anda pada bagian Maka.");
    if (!scenario.audience)
      throw projectError("project_plan_invalid", "Tulis untuk siapa aturan ini berlaku.");
    if (!scenario.guardrail)
      throw projectError(
        "project_plan_invalid",
        "Tulis batasan pengamannya. Minimal persetujuan sebelum kirim dan opt out tetap diblokir.",
      );
  }
  return plan;
}

const DOC_EXTS = new Set([
  "pdf", "doc", "docx", "xls", "xlsx", "ppt", "pptx", "txt", "md", "csv", "rtf", "odt", "ods", "odp",
]);
const IMAGE_EXTS = new Set(["png", "jpg", "jpeg", "gif", "webp", "bmp", "tif", "tiff", "heic", "heif", "avif"]);
const VIDEO_EXTS = new Set(["mp4", "mov", "webm", "mkv", "avi", "m4v"]);
const BLOCKED_EXTS = new Set([
  "exe", "bat", "cmd", "sh", "ps1", "msi", "dll", "com", "scr", "jar", "html", "htm", "svg", "js", "mjs",
  "php", "py", "rb", "pl", "app", "dmg", "pkg", "deb", "rpm", "apk", "ipa",
]);
const MIME_KIND = new Map([
  ["application/pdf", ["doc", "pdf"]],
  ["application/msword", ["doc", "doc"]],
  ["application/vnd.openxmlformats-officedocument.wordprocessingml.document", ["doc", "docx"]],
  ["application/vnd.ms-excel", ["doc", "xls"]],
  ["application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", ["doc", "xlsx"]],
  ["application/vnd.ms-powerpoint", ["doc", "ppt"]],
  ["application/vnd.openxmlformats-officedocument.presentationml.presentation", ["doc", "pptx"]],
  ["text/plain", ["doc", "txt"]],
  ["text/markdown", ["doc", "md"]],
  ["text/csv", ["doc", "csv"]],
  ["application/rtf", ["doc", "rtf"]],
  ["application/vnd.oasis.opendocument.text", ["doc", "odt"]],
  ["application/vnd.oasis.opendocument.spreadsheet", ["doc", "ods"]],
  ["application/vnd.oasis.opendocument.presentation", ["doc", "odp"]],
  ["image/png", ["image", "png"]],
  ["image/jpeg", ["image", "jpg"]],
  ["image/gif", ["image", "gif"]],
  ["image/webp", ["image", "webp"]],
  ["image/bmp", ["image", "bmp"]],
  ["image/tiff", ["image", "tif"]],
  ["image/heic", ["image", "heic"]],
  ["image/heif", ["image", "heif"]],
  ["image/avif", ["image", "avif"]],
  ["video/mp4", ["video", "mp4"]],
  ["video/quicktime", ["video", "mov"]],
  ["video/webm", ["video", "webm"]],
  ["video/x-matroska", ["video", "mkv"]],
  ["video/x-msvideo", ["video", "avi"]],
  ["video/x-m4v", ["video", "m4v"]],
]);
const BLOCKED_MIMES = new Set([
  "text/html",
  "image/svg+xml",
  "application/xhtml+xml",
  "application/x-msdownload",
  "application/x-executable",
  "application/x-sh",
  "text/javascript",
  "application/javascript",
]);

/**
 * Classify one supporting file. Returns { name, kind, mime, ext } with a
 * basename only name and a safe extension for the stored file.
 */
export function classifyAttachment(filename, mime = "") {
  const rawName = String(filename ?? "").replace(/\\/g, "/");
  const name = text(rawName.split("/").filter(Boolean).at(-1) ?? "", 200);
  const cleanMime = text(mime, 160).toLowerCase().split(";")[0].trim();
  const extMatch = name.toLowerCase().match(/\.([a-z0-9]+)$/);
  const ext = extMatch ? extMatch[1] : "";
  const invalid = () =>
    projectError(
      "project_attachment_invalid",
      "Berkas ini tidak bisa dipakai sebagai data pendukung. Pakai dokumen, gambar, atau video.",
    );
  if (!name || BLOCKED_EXTS.has(ext) || BLOCKED_MIMES.has(cleanMime)) throw invalid();
  const extKind = DOC_EXTS.has(ext) ? "doc" : IMAGE_EXTS.has(ext) ? "image" : VIDEO_EXTS.has(ext) ? "video" : null;
  const mimeEntry = MIME_KIND.get(cleanMime) ?? null;
  const genericMime = !cleanMime || cleanMime === "application/octet-stream" || cleanMime === "binary/octet-stream";
  if (!extKind && !mimeEntry) throw invalid();
  if (!genericMime && !mimeEntry) throw invalid();
  if (extKind && mimeEntry && extKind !== mimeEntry[0]) throw invalid();
  const kind = mimeEntry?.[0] ?? extKind;
  const safeExt = extKind === kind ? ext : mimeEntry[1];
  return { name, kind, mime: cleanMime || "application/octet-stream", ext: safeExt };
}

/**
 * Ensure project storage exists. Existing CRM data with no project yet
 * becomes one approved legacy project so live data keeps working and
 * counts and names stay untouched. Empty data stays locked with no
 * project. Returns true when a legacy project was created.
 */
export function ensureLegacyProject(data, now = Date.now(), makeId = () => randomUUID()) {
  data.projects ??= [];
  data.activeProjectId ??= null;
  if (data.projects.length) {
    for (const project of data.projects) {
      project.draftPlan ??= project.activePlan ?? defaultProjectPlan("pelanggan");
      project.activePlan ??= null;
      project.approved = Boolean(project.approved && project.activePlan);
      project.revision = Boolean(
        project.approved &&
          project.activePlan &&
          JSON.stringify(project.draftPlan) !== JSON.stringify(project.activePlan),
      );
      project.name = project.draftPlan.projectName || project.name || "Project Saya";
      project.status = project.approved ? "approved" : "draft";
      project.revisionNumber ??= project.approved ? 1 : 0;
      project.createdAt ??= project.updatedAt ?? now;
      project.updatedAt ??= now;
    }
    if (!data.projects.some((project) => project.id === data.activeProjectId))
      data.activeProjectId =
        data.projects.find((project) => project.approved)?.id ?? data.projects[0].id;
    return false;
  }
  const hasExisting =
    (data.leads?.length ?? 0) > 0 ||
    (data.segments?.length ?? 0) > 0 ||
    (data.campaigns?.length ?? 0) > 0 ||
    (data.workflows?.length ?? 0) > 0 ||
    (data.drafts?.length ?? 0) > 0;
  if (!hasExisting) {
    data.activeProjectId = null;
    return false;
  }
  const segment = (data.segments ?? []).find((item) => !item.deletedAt) ?? null;
  const name = text(segment?.programName || segment?.name, 200) || "Project Saya";
  const liveLeads = (data.leads ?? []).filter((lead) => !lead.deletedAt);
  const cityCounts = new Map();
  for (const lead of liveLeads) {
    const city = text(lead.city, 120);
    if (city) cityCounts.set(city, (cityCounts.get(city) ?? 0) + 1);
  }
  const commonCity = [...cityCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "";
  const who = segment?.rule?.category
    ? `Lead ${segment.rule.category}`
    : segment?.name
      ? `Lead di database ${segment.name}`
      : "Lead yang sudah tersimpan";
  const area = text(segment?.rule?.city, 300) || commonCity || "Wilayah lead yang sudah tersimpan";
  const plan = defaultProjectPlan("pelanggan", {
    projectName: name,
    targetResult: "Lanjutkan follow up lead yang sudah tersimpan sampai closing",
    who,
    area,
    brief:
      `Project ini dibuat otomatis dari data CRM Studio yang sudah ada agar pekerjaan yang berjalan tidak terkunci.\n` +
      `Program atau database awal: ${name}.\n` +
      `Lead hidup saat migrasi: ${liveLeads.length}. Database, campaign, dan nama yang sudah ada tidak diubah.\n` +
      `Lengkapi brief ini lalu setujui revisinya bila rencana perlu diubah. Rencana lama tetap jalan selama revisi belum disetujui.`,
    attachments: [],
    links: [],
    allowLinks: false,
    summary: {
      goal: `Melanjutkan project ${name} dari data yang sudah tersimpan.`,
      audience: `${who} di ${area}.`,
      offer: `Penawaran program ${name} sesuai brief yang Anda lengkapi.`,
      limits: "Tanpa tekanan. Berhenti bila menolak atau opt out. Pesan terkirim sesudah persetujuan Anda.",
    },
    scenarios: defaultScenarios(),
  });
  const project = {
    id: makeId(),
    name,
    status: "approved",
    approved: true,
    revision: false,
    revisionNumber: 1,
    legacy: true,
    createdAt: now,
    updatedAt: now,
    approvedAt: now,
    draftPlan: structuredClone(plan),
    activePlan: structuredClone(plan),
  };
  data.projects.push(project);
  data.activeProjectId = project.id;
  for (const item of data.segments ?? []) item.projectId ??= project.id;
  for (const item of data.campaigns ?? []) item.projectId ??= project.id;
  return true;
}
