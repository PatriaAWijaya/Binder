// Clean-room outreach workflow patterns for CRM Studio: transparent lead
// scoring, dynamic segment rules, reply classification, sequence steps,
// A/B variant assignment, send-health guard and funnel analytics.
// Pure functions only. No data is invented: a missing field scores zero
// and is named in `missing` with a plain Indonesian reason.
import { createHash } from "node:crypto";

const DAY = 86_400_000;

function text(value) {
  return String(value ?? "").trim();
}
function lower(value) {
  return text(value).toLowerCase();
}
/** Lead score range is 1-10 everywhere. Old 0-100 values migrate
 * proportionally: 70 becomes 7, 100 becomes 10, 0 becomes 1. */
export function migrateScoreValue(value, fallback = 1) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  const scaled = n > 10 ? n / 10 : n;
  return Math.max(1, Math.min(10, Math.round(scaled)));
}
function pointsLabel(points) {
  const scaled = Math.round(points) / 10;
  const label = Number.isInteger(scaled) ? String(scaled) : scaled.toFixed(1).replace(".", ",");
  return points > 0 ? `+${label}` : label;
}
export function validPhoneValue(phone) {
  return /^\+\d{9,15}$/.test(text(phone));
}
export function validEmailValue(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text(email));
}
export function leadContactKeys(lead) {
  const keys = [];
  if (text(lead?.phone)) keys.push(`phone:${text(lead.phone)}`);
  if (text(lead?.email)) keys.push(`email:${lower(lead.email)}`);
  if (text(lead?.handle)) keys.push(`handle:${lower(lead.handle).replace(/^@/, "")}`);
  for (const [channel, value] of Object.entries(lead?.socials ?? {})) {
    if (text(value)) keys.push(`${channel}:${lower(value).replace(/^@/, "")}`);
  }
  return keys;
}

const SIGNAL_POINTS = Object.freeze({
  closing: 35,
  minat: 30,
  tanya_harga: 20,
  jadwal: 20,
  balasan: 8,
  tunda: 6,
  tidak_minat: -10,
  berhenti: -35,
  terkirim_tanpa_balasan: -3,
});

/**
 * Transparent 1-10 score: fit up to 4, contact up to 2,5, activity
 * up to 3,5. Activity decays with a 14-day half-life and is zero
 * after 60 days. Fit gate: no reachable contact caps at 3, weak
 * fit caps at 4. `signals` are real recorded events only.
 */
export function scoreLeadExplain(lead, { targetCategory = "", targetCity = "", signals = [], now = Date.now() } = {}) {
  const reasons = [];
  const missing = [];
  let fit = 0;
  const category = lower(lead?.category);
  const city = lower(lead?.city);
  if (targetCategory && category === lower(targetCategory)) {
    fit += 18;
    reasons.push(`Kategori ${lead.category} cocok dengan target (+1,8)`);
  } else if (category) {
    fit += 10;
    reasons.push(`Kategori usaha tercatat: ${lead.category} (+1)`);
  } else missing.push("Kategori usaha belum tercatat");
  if (targetCity && city === lower(targetCity)) {
    fit += 12;
    reasons.push(`Kota ${lead.city} cocok dengan target (+1,2)`);
  } else if (city) {
    fit += 7;
    reasons.push(`Kota tercatat: ${lead.city} (+0,7)`);
  } else missing.push("Kota belum tercatat");
  if (text(lead?.name)) {
    fit += 5;
    reasons.push("Nama usaha atau lead tercatat (+0,5)");
  } else missing.push("Nama belum tercatat");
  if (text(lead?.website) || text(lead?.handle) || Object.keys(lead?.socials ?? {}).length) {
    fit += 5;
    reasons.push("Ada situs atau akun sosial untuk dicek (+0,5)");
  } else missing.push("Situs atau akun sosial belum tercatat");
  fit = Math.min(40, fit);

  let contact = 0;
  if (validPhoneValue(lead?.phone)) {
    contact += 15;
    reasons.push("Nomor telepon formatnya valid (+1,5)");
  } else missing.push("Nomor telepon valid belum ada");
  if (validEmailValue(lead?.email)) {
    contact += 7;
    reasons.push("Email formatnya valid (+0,7)");
  }
  if (text(lead?.handle) || Object.keys(lead?.socials ?? {}).length) {
    contact += 3;
    reasons.push("Ada handle sosial (+0,3)");
  }
  if (text(lead?.address)) {
    contact += 0;
    reasons.push("Alamat tercatat");
  }
  contact = Math.min(25, contact);
  const reachable = validPhoneValue(lead?.phone) || validEmailValue(lead?.email);

  let activity = 0;
  let lastSignalAt = null;
  let sentWithoutReply = 0;
  for (const signal of signals) {
    const base = SIGNAL_POINTS[signal.kind];
    if (base === undefined || !Number.isFinite(signal.at)) continue;
    const ageDays = Math.max(0, (now - signal.at) / DAY);
    if (ageDays > 60) continue;
    if (signal.kind === "terkirim_tanpa_balasan") {
      sentWithoutReply += 1;
      if (sentWithoutReply > 3) continue;
    }
    const points = Math.round(base * 0.5 ** (ageDays / 14));
    activity += points;
    if (!lastSignalAt || signal.at > lastSignalAt) lastSignalAt = signal.at;
    if (points !== 0) {
      const label =
        {
          closing: "Sudah closing",
          minat: "Membalas dengan minat",
          tanya_harga: "Bertanya harga",
          jadwal: "Membahas jadwal",
          balasan: "Pernah membalas",
          tunda: "Meminta ditunda",
          tidak_minat: "Menyatakan tidak minat",
          berhenti: "Meminta berhenti dihubungi",
          terkirim_tanpa_balasan: "Pesan terkirim belum dibalas",
        }[signal.kind] ?? signal.kind;
      const when = ageDays < 1 ? "hari ini" : `${Math.floor(ageDays)} hari lalu`;
      reasons.push(`${label} ${when} (${pointsLabel(points)})`);
    }
  }
  activity = Math.max(-35, Math.min(35, activity));
  if (!signals.length) missing.push("Belum ada aktivitas tercatat");

  let raw = Math.max(0, Math.min(100, fit + contact + activity));
  let gate = null;
  if (!reachable && raw > 34) {
    raw = 34;
    gate = "tanpa_kontak";
    reasons.push("Skor dibatasi 3 karena belum ada kontak yang bisa dihubungi");
  } else if (fit < 15 && raw > 44) {
    raw = 44;
    gate = "kecocokan_lemah";
    reasons.push("Skor dibatasi 4 karena kecocokan kategori dan lokasi masih lemah");
  }
  const score = migrateScoreValue(raw / 10);
  const band = score >= 7 ? "siap" : score >= 4 ? "cukup" : "perlu_dilengkapi";
  const bandLabel = { siap: "siap dihubungi", cukup: "cukup baik", perlu_dilengkapi: "perlu dilengkapi" }[band];
  return {
    score,
    fit: Math.round(fit) / 10,
    contact: Math.round(contact) / 10,
    activity: Math.round(activity) / 10,
    band,
    bandLabel,
    gate,
    reasons,
    missing,
    lastSignalAt,
    verdict:
      band === "siap"
        ? `Prioritas atas. ${reasons[0] ?? ""}`.trim()
        : band === "cukup"
          ? `Layak dihubungi sesudah prioritas atas. ${missing[0] ? `${missing[0]}.` : ""}`.trim()
          : `Lengkapi dulu. ${missing[0] ? `${missing[0]}.` : "Aktivitasnya belum ada."}`,
  };
}

/** Priority queue: reachable, not blocked, highest score first. */
export function priorityQueue(rows, limit = 50) {
  return rows
    .filter((row) => !row.lead.deletedAt && !["blokir", "tidak_valid"].includes(row.lead.stage))
    .sort(
      (a, b) =>
        b.detail.score - a.detail.score ||
        (b.detail.lastSignalAt ?? 0) - (a.detail.lastSignalAt ?? 0) ||
        String(a.lead.name).localeCompare(String(b.lead.name)),
    )
    .slice(0, Math.max(1, Math.min(500, limit)));
}

export function normalizeSegmentRule(rule = {}) {
  const stages = Array.isArray(rule.stages) ? rule.stages : rule.stage ? [rule.stage] : [];
  return {
    stages: stages.map(String).filter(Boolean),
    city: text(rule.city) || null,
    category: text(rule.category) || null,
    source: text(rule.source) || null,
    tag: text(rule.tag) || null,
    minScore: rule.minScore == null || rule.minScore === "" ? null : migrateScoreValue(rule.minScore),
    maxScore: rule.maxScore == null || rule.maxScore === "" ? null : migrateScoreValue(rule.maxScore),
    hasContact: rule.hasContact == null ? null : Boolean(rule.hasContact),
    hasPhone: rule.hasPhone == null ? null : Boolean(rule.hasPhone),
    hasEmail: rule.hasEmail == null ? null : Boolean(rule.hasEmail),
  };
}

export function segmentRuleMatches(lead, rawRule, { suppressedKeys = new Set() } = {}) {
  if (!lead || lead.deletedAt) return false;
  const rule = normalizeSegmentRule(rawRule);
  const wantsBlocked = rule.stages.includes("blokir") || rule.stages.includes("tidak_valid");
  if (!wantsBlocked && ["blokir", "tidak_valid"].includes(lead.stage)) return false;
  if (!wantsBlocked && leadContactKeys(lead).some((key) => suppressedKeys.has(key))) return false;
  if (rule.stages.length && !rule.stages.includes(lead.stage)) return false;
  if (rule.city && lower(lead.city) !== lower(rule.city)) return false;
  if (rule.category && lower(lead.category) !== lower(rule.category)) return false;
  if (rule.source && lower(lead.source) !== lower(rule.source)) return false;
  if (rule.tag && !(lead.tags ?? []).some((tag) => lower(tag) === lower(rule.tag))) return false;
  const score = migrateScoreValue(lead.score ?? 1);
  if (rule.minScore != null && Number.isFinite(rule.minScore) && score < rule.minScore) return false;
  if (rule.maxScore != null && Number.isFinite(rule.maxScore) && score > rule.maxScore) return false;
  const reachable = validPhoneValue(lead.phone) || validEmailValue(lead.email);
  if (rule.hasContact != null && reachable !== rule.hasContact) return false;
  if (rule.hasPhone != null && validPhoneValue(lead.phone) !== rule.hasPhone) return false;
  if (rule.hasEmail != null && validEmailValue(lead.email) !== rule.hasEmail) return false;
  return true;
}

function normalizeReplyText(value) {
  return lower(value)
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\b(gk|ga|gak|nggak|ngga|enggak|kaga)\b/g, "tidak")
    .replace(/\s+/g, " ")
    .trim();
}

const REPLY_RULES = [
  [
    "berhenti",
    [
      "stop",
      "berhenti",
      "jangan hubungi",
      "jangan dihubungi",
      "hapus nomor",
      "unsubscribe",
      "spam",
      "mengganggu",
      "jangan kirim",
      "tidak usah hubungi",
      "blokir saja",
    ],
  ],
  [
    "tidak_minat",
    ["tidak tertarik", "tidak minat", "tidak butuh", "tidak perlu", "sudah ada", "sudah pakai", "bukan kebutuhan"],
  ],
  ["tanya_harga", ["harga", "berapa", "biaya", "tarif", "paket", "diskon", "promo", "bayar"]],
  ["jadwal", ["jadwal", "besok", "kapan", "demo", "telepon", "meeting", "ketemu", "jam berapa", "minggu ini"]],
  ["tunda", ["nanti", "bulan depan", "sibuk", "lain kali", "belum sekarang", "tunda", "minggu depan", "tahun depan"]],
  ["minat", ["tertarik", "minat", "mau", "boleh", "info", "lanjut", "kirim detail", "detailnya", "oke", "siap"]],
];

export const REPLY_CLASS_LABELS = Object.freeze({
  minat: "Minat",
  tidak_minat: "Tidak minat",
  berhenti: "Minta berhenti",
  tanya_harga: "Tanya harga",
  jadwal: "Bahas jadwal",
  tunda: "Minta tunda",
  tidak_jelas: "Belum jelas",
});

/**
 * Transparent Indonesian reply rules. Priority is safety first:
 * berhenti beats every other reading of the same message.
 */
export function classifyReply(value) {
  const normalized = normalizeReplyText(value);
  if (!normalized) return { class: "tidak_jelas", label: REPLY_CLASS_LABELS.tidak_jelas, confidence: 0, matched: [] };
  for (const [klass, phrases] of REPLY_RULES) {
    const matched = phrases.filter((phrase) =>
      phrase.includes(" ") ? normalized.includes(phrase) : new RegExp(`(^| )${phrase}( |$)`).test(normalized),
    );
    if (matched.length) {
      return {
        class: klass,
        label: REPLY_CLASS_LABELS[klass],
        confidence: klass === "berhenti" ? 1 : Math.min(0.95, 0.7 + matched.length * 0.1),
        matched,
        method: "aturan",
      };
    }
  }
  return {
    class: "tidak_jelas",
    label: REPLY_CLASS_LABELS.tidak_jelas,
    confidence: 0.3,
    matched: [],
    method: "aturan",
  };
}

export function replyStageAndTask(klass, taskDueHours = null) {
  const due = (key, fallback) => {
    const value = Number(taskDueHours?.[key]);
    return Number.isFinite(value) && value > 0 ? value : fallback;
  };
  return (
    {
      berhenti: { stage: "blokir", task: null },
      tidak_minat: { stage: "tunda", task: null },
      tunda: { stage: "tunda", task: { title: "Hubungi lagi sesuai permintaan tunda", dueHours: due("tunda", 24 * 14) } },
      minat: { stage: "hot", task: { title: "Balas lead yang berminat", dueHours: due("minat", 4) } },
      tanya_harga: { stage: "hot", task: { title: "Jawab pertanyaan harga", dueHours: due("tanya_harga", 4) } },
      jadwal: { stage: "hot", task: { title: "Kunci jadwal dengan lead", dueHours: due("jadwal", 8) } },
      tidak_jelas: { stage: "warm", task: { title: "Baca dan balas pesan lead", dueHours: due("tidak_jelas", 24) } },
    }[klass] ?? { stage: "warm", task: { title: "Baca dan balas pesan lead", dueHours: due("tidak_jelas", 24) } }
  );
}

export const SEQUENCE_STEP_TYPES = Object.freeze(["message", "wait", "task"]);

/** Validate and normalize at most 7 sequence steps. Throws plain codes. */
export function normalizeSequenceSteps(steps) {
  if (steps == null) return [];
  if (!Array.isArray(steps)) throw new Error("sequence_steps_invalid");
  if (steps.length > 7) throw new Error("sequence_steps_too_many");
  return steps.map((step, index) => {
    const type = text(step?.type || "message");
    if (!SEQUENCE_STEP_TYPES.includes(type)) throw new Error("sequence_step_type_invalid");
    const waitDays = Math.max(0, Math.min(30, Number(step?.waitDays ?? (type === "wait" ? 2 : 0)) || 0));
    const waitHours = Math.max(0, Math.min(720, Number(step?.waitHours ?? 0) || 0));
    const variants = (Array.isArray(step?.variants) ? step.variants : [])
      .slice(0, 5)
      .map((variant, variantIndex) => ({
        id: text(variant?.id) || `varian-${variantIndex + 1}`,
        label: text(variant?.label) || `Varian ${variantIndex + 1}`,
        text: text(variant?.text ?? variant),
      }))
      .filter((variant) => variant.text);
    const normalized = {
      id: text(step?.id) || `step-${index + 1}`,
      type,
      channel: text(step?.channel) || null,
      text: text(step?.text) || variants[0]?.text || "",
      variantB: text(step?.variantB),
      variants,
      waitDays,
      waitHours,
      taskTitle: text(step?.taskTitle) || (type === "task" ? "Tindak lanjut manual" : ""),
      condition: text(step?.condition) || "tanpa_balasan",
    };
    if (type === "message" && !normalized.text && !normalized.variantB && !variants.length)
      throw new Error("sequence_message_empty");
    if (type === "wait" && waitDays === 0 && waitHours === 0) throw new Error("sequence_wait_empty");
    return normalized;
  });
}

function hashCode(value) {
  let hash = 2166136261;
  for (const char of String(value)) {
    hash ^= char.codePointAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/** Sticky deterministic A/B assignment, 50/50, no automatic winner. */
export function assignVariant(campaignId, leadId, stepId, hasVariantB) {
  if (!hasVariantB) return "A";
  return hashCode(`${campaignId}:${leadId}:${stepId}`) % 100 < 50 ? "A" : "B";
}

/**
 * Account health from real send outcomes in the last 7 days.
 * Small samples never pause a channel. Red pauses, yellow halves the cap.
 */
export function channelHealth({ sent = 0, failed = 0, stopped = 0 } = {}) {
  const sample = sent + failed;
  if (sample < 30) return { state: "belum_cukup_data", sample, failureRate: null, stopRate: null, capFactor: 1 };
  const failureRate = failed / sample;
  const stopRate = sent ? stopped / sent : 0;
  if (failureRate >= 0.15 || stopRate >= 0.03) return { state: "jeda", sample, failureRate, stopRate, capFactor: 0 };
  if (failureRate >= 0.08 || stopRate >= 0.015)
    return { state: "waspada", sample, failureRate, stopRate, capFactor: 0.5 };
  return { state: "sehat", sample, failureRate, stopRate, capFactor: 1 };
}

export function analyticsVerdict({ sent = 0, replied = 0, interested = 0, stopped = 0 } = {}) {
  if (!sent) return "Belum ada pesan terkirim, hasil belum bisa dinilai.";
  if (sent < 30) return `Baru ${sent} pesan terkirim. Data belum cukup untuk vonis, lanjutkan sambil pantau balasan.`;
  const stopRate = stopped / sent;
  const interestRate = interested / sent;
  if (stopRate >= 0.03) return "Terlalu banyak yang minta berhenti. Ubah pesan atau hentikan langkah ini.";
  if (interestRate >= 0.05) return "Layak dilanjutkan. Minat balasan sudah terlihat dan permintaan berhenti rendah.";
  if (!replied) return "Belum ada balasan dari pengiriman yang cukup banyak. Pesan kurang menarik, coba varian lain.";
  return "Ada balasan tetapi minat belum kuat. Perbaiki ajakan di pesan berikutnya.";
}

export function variantVerdict(a, b) {
  if (!a || !b || a.sent < 30 || b.sent < 30) return "Belum ada pemenang. Tiap varian butuh minimal 30 pesan terkirim.";
  const rateA = a.interested / a.sent;
  const rateB = b.interested / b.sent;
  if (Math.abs(rateA - rateB) < 0.05) return "Belum ada pemenang. Selisih minat kedua varian masih kecil.";
  return `Varian ${rateA > rateB ? "A" : "B"} lebih banyak menghasilkan minat. Kamu yang memutuskan memakainya.`;
} /** Deterministic sticky assignment across 1-5 selected message variants. */
export function assignVariantIndex(campaignId, leadId, stepId, count) {
  const total = Math.max(1, Math.min(5, Math.floor(Number(count) || 1)));
  return hashCode(`${campaignId}:${leadId}:${stepId}:variants`) % total;
}

function parseJsonObject(value) {
  const raw = text(value)
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("campaign_variants_invalid");
  try {
    return JSON.parse(raw.slice(start, end + 1));
  } catch {
    throw new Error("campaign_variants_invalid");
  }
}

/** Strict provider result: exactly the chosen 1-5 distinct, non-empty variants. */
export function parseCampaignVariants(value, count = 5) {
  const wanted = Math.max(1, Math.min(5, Math.floor(Number(count) || 5)));
  const parsed = parseJsonObject(value);
  const rows = Array.isArray(parsed.variants) ? parsed.variants : [];
  const variants = rows.map((row) => text(row?.text ?? row)).filter(Boolean);
  if (variants.length !== wanted || new Set(variants.map(lower)).size !== wanted)
    throw new Error("campaign_variants_invalid");
  return variants.map((variantText, index) => ({
    id: `varian-${index + 1}`,
    label: `Varian ${index + 1}`,
    text: variantText,
    source: "ai",
    edited: false,
  }));
}

export function parseCampaignVariant(value, index = 0) {
  let variantText = "";
  try {
    const parsed = parseJsonObject(value);
    variantText = text(parsed.text ?? parsed.variant ?? parsed.variants?.[0]?.text ?? parsed.variants?.[0]);
  } catch {
    variantText = text(value);
  }
  if (!variantText || variantText.length > 4000) throw new Error("campaign_variants_invalid");
  return {
    id: `varian-${index + 1}`,
    label: `Varian ${index + 1}`,
    text: variantText,
    source: "ai",
    edited: false,
  };
}

/** Normalize manual/AI campaign message input without inventing AI text. */
export function normalizeCampaignMessage(input = {}, template = "") {
  const mode = input?.mode === "ai" ? "ai" : "manual";
  const manualText = text(input?.manualText ?? input?.manual?.text ?? template).slice(0, 4000);
  const brief = text(input?.brief ?? input?.ai?.brief).slice(0, 4000);
  const rawVariants = Array.isArray(input?.variants) ? input.variants : input?.ai?.variants;
  const rawVariantCount = input?.variantCount ?? input?.count ?? input?.ai?.variantCount ?? input?.ai?.count;
  const variantCount = Math.max(
    1,
    Math.min(5, Math.floor(Number(rawVariantCount) || (Array.isArray(rawVariants) ? rawVariants.length : 5) || 5)),
  );
  const variants = (Array.isArray(rawVariants) ? rawVariants : []).slice(0, variantCount).map((variant, index) => ({
    id: text(variant?.id) || `varian-${index + 1}`,
    label: `Varian ${index + 1}`,
    text: text(variant?.text ?? variant).slice(0, 4000),
    source: "ai",
    edited: Boolean(variant?.edited),
  }));
  const selectedIds = new Set((Array.isArray(input?.selectedVariantIds) ? input.selectedVariantIds : []).map(String));
  const selectedVariants =
    mode === "ai"
      ? variants.filter((variant, index) => selectedIds.has(variant.id) || selectedIds.has(String(index + 1)))
      : manualText
        ? [
            {
              id: "manual",
              label: "Pesan manual",
              text: manualText,
              source: "manual",
              edited: false,
            },
          ]
        : [];
  return {
    mode,
    manualText,
    brief,
    variantCount,
    variants,
    selectedVariantIds: selectedVariants.map((variant) => variant.id),
    selectedVariants,
  };
}

export function campaignPreviewHash(value) {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}
