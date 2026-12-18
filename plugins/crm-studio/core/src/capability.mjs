// Capability catalog and job economics for CRM Studio. Clean-room general
// pattern: one catalog drives UI, MCP, and CLI names; a job estimates its
// maximum internal credits first and only found results use credits.
// No third-party database, interface, text, or technology is copied.
import { discoveryCreditLimit } from "./discovery.mjs";

export const CAPABILITIES = Object.freeze({
  website_contacts: {
    name: "Kontak dari website",
    unit: "website yang kontaknya ditemukan",
    creditPerFound: 1,
    input: "urls",
    plain: "Membaca kontak yang tertulis di halaman publik website usaha.",
  },
  company_team: {
    name: "Tim dari halaman perusahaan",
    unit: "perusahaan yang timnya ditemukan",
    creditPerFound: 1,
    input: "urls",
    plain: "Membaca nama dan jabatan yang dipublikasikan perusahaan. Email tidak ditebak.",
  },
  store_technographic: {
    name: "Sinyal toko dan teknologi website",
    unit: "website yang teknologinya terdeteksi",
    creditPerFound: 1,
    input: "urls",
    plain: "Mendeteksi Shopify, WooCommerce, WordPress, dan platform lain dari tanda publik website.",
  },
  csv_enrichment: {
    name: "Lengkapi daftar CSV",
    unit: "baris yang berhasil dilengkapi",
    creditPerFound: 1,
    input: "csv",
    plain: "Daftar milikmu dilengkapi dari website publiknya, hasil kembali sebagai CSV dan masuk Database.",
  },
  contact_validation: {
    name: "Cek ulang kontak lead",
    unit: "lead yang status kontaknya dipastikan",
    creditPerFound: 1,
    input: "leads",
    plain: "Status kontak dicap waktu. Lewat 30 hari perlu cek ulang sebelum kirim.",
  },
});

export function capabilityCatalog() {
  return Object.entries(CAPABILITIES).map(([id, def]) => ({ id, ...def }));
}

export function estimateCapability(capabilityId, itemCount, usage = {}, entitlement = null, reserved = 0) {
  const def = CAPABILITIES[capabilityId];
  if (!def) throw new Error("capability_unknown");
  const items = Math.min(Math.max(Math.floor(Number(itemCount) || 0), 0), 500);
  const maxCredits = items * def.creditPerFound;
  const limit = discoveryCreditLimit(entitlement);
  const used = Number(usage.creditsUsed ?? 0);
  const remaining = Math.max(0, limit - used - reserved);
  const withinQuota = maxCredits <= remaining;
  return {
    capabilityId,
    name: def.name,
    items,
    unit: def.unit,
    creditPerFound: def.creditPerFound,
    maxCredits,
    creditLimit: limit,
    creditsUsed: used,
    creditsReserved: reserved,
    creditsRemaining: remaining,
    withinQuota,
    chargeRule:
      "Hanya hasil yang ditemukan yang memakai kredit. Tidak ditemukan, gagal, dan dilewati tidak memakai kredit.",
    verdict:
      items === 0
        ? "Belum ada yang bisa dijalankan. Isi daftar dulu."
        : withinQuota
          ? `Aman dijalankan. Paling banyak ${maxCredits} kredit untuk ${items} item. Hanya yang ditemukan yang memakai kredit. Sisa kuota bulan ini ${remaining}.`
          : `Kredit tidak cukup. Perlu paling banyak ${maxCredits}, sisa ${remaining}. Kurangi daftar dulu.`,
  };
}

const DAY = 86_400_000;
export const VALIDATION_FRESH_DAYS = 30;

export function validateContact(lead = {}, now = Date.now()) {
  const email = String(lead.email ?? "")
    .trim()
    .toLowerCase();
  const digits = String(lead.phone ?? "").replace(/\D/g, "");
  const emailOk = /^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(email);
  const phoneOk = digits.length >= 9 && digits.length <= 15;
  const roleEmail = /^(info|admin|hello|contact|sales|support|cs)@/.test(email);
  let status = "unknown";
  let label = "Belum bisa dipastikan";
  if (emailOk || phoneOk) {
    status = roleEmail && !phoneOk ? "risky" : "valid";
    label = status === "valid" ? "Kontak siap" : "Email umum perusahaan, bisa lambat dibalas";
  } else if (email || digits) {
    status = "invalid";
    label = "Kontak tidak valid";
  }
  return {
    status,
    label,
    methods: [emailOk ? "email_format" : null, phoneOk ? "phone_format" : null].filter(Boolean),
    checkedAt: now,
    freshUntil: now + VALIDATION_FRESH_DAYS * DAY,
  };
}

export function validationState(lead = {}, now = Date.now()) {
  const v = lead.validation;
  if (!v?.checkedAt) return { state: "unchecked", label: "Kontak belum dicek", fresh: false, blocksSend: false };
  const ageDays = Math.floor((now - v.checkedAt) / DAY);
  if (v.status === "invalid")
    return {
      state: "invalid",
      label: "Kontak tidak valid, perbaiki dulu",
      fresh: ageDays <= VALIDATION_FRESH_DAYS,
      blocksSend: true,
      ageDays,
    };
  if (ageDays > VALIDATION_FRESH_DAYS)
    return {
      state: "stale",
      label: `Kontak dicek ${ageDays} hari lalu, cek ulang sebelum kirim`,
      fresh: false,
      blocksSend: true,
      ageDays,
    };
  return { state: v.status, label: v.label ?? "Kontak siap", fresh: true, blocksSend: false, ageDays };
}

const TECH_SIGNALS = [
  ["Shopify", "toko online", [/cdn\.shopify\.com/i, /shopify/i], true],
  ["WooCommerce", "toko online", [/woocommerce/i, /wc-ajax/i], true],
  ["WordPress", "website", [/wp-content/i, /wp-includes/i, /meta[^>]+generator[^>]+wordpress/i], false],
  ["Wix", "website", [/static\.wixstatic\.com/i, /wix\.com/i], false],
  ["Squarespace", "website", [/squarespace/i], false],
  ["Webflow", "website", [/webflow/i], false],
  ["Blogger", "website", [/blogspot/i, /blogger/i], false],
  ["Magento", "toko online", [/magento/i, /mage\/cookies/i], true],
  ["PrestaShop", "toko online", [/prestashop/i], true],
];

export function detectTechnographic(html = "", url = "") {
  const text = String(html).slice(0, 750000);
  const found = [];
  for (const [name, category, patterns, store] of TECH_SIGNALS) {
    const hits = patterns.filter((p) => p.test(text) || p.test(url));
    if (!hits.length) continue;
    found.push({
      name,
      category,
      store,
      confidence: hits.length >= 2 || name === "Shopify" || name === "WooCommerce" ? "tinggi" : "sedang",
      evidence: hits.map((p) => p.source.slice(0, 60)),
    });
  }
  return { technologies: found, isStore: found.some((t) => t.store), detectedAt: Date.now() };
}

const TITLES = [
  "CEO",
  "Founder",
  "Co-Founder",
  "Owner",
  "Pemilik",
  "Direktur",
  "Komisaris",
  "General Manager",
  "Manager",
  "Kepala",
  "Ketua",
  "President Director",
];
export function extractTeam(html = "") {
  const text = String(html)
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, "\n")
    .replace(/&amp;/g, "&")
    .split(/\n+/)
    .map((s) => s.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .slice(0, 4000);
  const people = [];
  const seen = new Set();
  const nameRe = /^([A-Z][a-zA-Z.'-]+(?: [A-Z][a-zA-Z.'-]+){1,3})$/;
  for (let i = 0; i < text.length; i += 1) {
    const line = text[i];
    for (const title of TITLES) {
      const inline = line.match(
        new RegExp(`^([A-Z][a-zA-Z.'-]+(?: [A-Z][a-zA-Z.'-]+){1,3})\\s*[-–—,|]\\s*(${title}[A-Za-z ]*)$`, "i"),
      );
      const next = text[i + 1] ?? "";
      const pair =
        nameRe.test(line) && new RegExp(`^${title}\\b`, "i").test(next)
          ? { name: line, title: next.slice(0, 60) }
          : null;
      const hit = inline ? { name: inline[1], title: inline[2].trim().slice(0, 60) } : pair;
      if (hit && !seen.has(hit.name.toLowerCase())) {
        seen.add(hit.name.toLowerCase());
        people.push(hit);
      }
    }
    if (people.length >= 30) break;
  }
  return people;
}

export function jobProgress(job = {}) {
  const items = job.items ?? [];
  const done = items.filter((i) => ["done", "not_found", "error", "skipped"].includes(i.status)).length;
  const found = items.filter((i) => i.status === "done").length;
  return {
    total: items.length,
    done,
    found,
    notFound: items.filter((i) => i.status === "not_found").length,
    errors: items.filter((i) => i.status === "error").length,
    percent: items.length ? Math.round((done / items.length) * 100) : 0,
    chargedCredits: items.filter((i) => i.charged).length * (CAPABILITIES[job.capabilityId]?.creditPerFound ?? 1),
  };
}

export function jobVerdict(job = {}) {
  const p = jobProgress(job);
  const name = CAPABILITIES[job.capabilityId]?.name ?? "Pekerjaan";
  if (job.state === "queued") return `${name} menunggu giliran. Boleh tinggalkan halaman ini.`;
  if (job.state === "running")
    return `${name} berjalan ${p.percent} persen, ${p.found} ditemukan. Boleh tinggalkan halaman ini.`;
  if (job.state === "cancelled")
    return `${name} berhenti. ${p.found} ditemukan, ${p.chargedCredits} kredit terpakai. Bisa dilanjutkan.`;
  if (job.state === "failed")
    return `${name} gagal. ${job.reason ?? "Coba lagi."} Kredit hanya untuk ${p.found} yang ditemukan.`;
  if (job.state === "partial")
    return `${name} selesai sebagian. ${p.found} ditemukan, ${p.errors} gagal, ${p.chargedCredits} kredit terpakai.`;
  return `${name} selesai. ${p.found} ditemukan dari ${p.total}, ${p.chargedCredits} kredit terpakai. Yang tidak ditemukan tidak memakai kredit.`;
}

export function invalidReasons(lead = {}, { suppressed = false, duplicate = false } = {}) {
  const reasons = [];
  const email = String(lead.email ?? "").trim();
  const phone = String(lead.phone ?? "").trim();
  const digits = phone.replace(/\D/g, "");
  const emailOk = /^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(email);
  const phoneOk = digits.length >= 9 && digits.length <= 15;
  if (!email && !phone) reasons.push("Belum ada nomor telepon dan email, jadi lead ini tidak bisa dihubungi");
  if (phone && !phoneOk) reasons.push("Nomor telepon tidak valid");
  if (email && !emailOk) reasons.push("Alamat email tidak valid");
  if (!String(lead.name ?? "").trim()) reasons.push("Nama lead kosong");
  if (duplicate) reasons.push("Kontak duplikat dengan lead lain");
  if (suppressed || lead.stage === "blokir") reasons.push("Lead minta berhenti atau diblokir, jangan dihubungi");
  if (lead.validation?.status === "invalid" && !reasons.length) reasons.push("Kontak gagal cek validasi terakhir");
  return reasons;
}
