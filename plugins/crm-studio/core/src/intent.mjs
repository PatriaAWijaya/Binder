// Intent signals for CRM Studio. Clean-room general pattern written from
// functional needs: expand a brief into structured queries, read public
// pages the user may read, keep evidence with provenance and confidence,
// score intent 1-10 with reasons. No third-party code, prompt, or schema.
import { extractPublicContacts } from "./discovery.mjs";

const clean = (v) =>
  String(v ?? "")
    .replace(/\s+/g, " ")
    .trim();
const words = (v) =>
  clean(v)
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 2);
const STOP = new Set([
  "yang",
  "dan",
  "untuk",
  "dengan",
  "dari",
  "pada",
  "kami",
  "anda",
  "usaha",
  "bisnis",
  "the",
  "and",
  "for",
]);

export function isQuoraHost(hostname) {
  return /(^|\.)quora\.com$/i.test(String(hostname ?? ""));
}

export function canonicalUrl(raw) {
  try {
    const url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    url.hash = "";
    url.hostname = url.hostname.toLowerCase().replace(/^www\./, "");
    for (const key of [...url.searchParams.keys()])
      if (/^(utm_|fbclid|gclid|ref$|source$)/i.test(key)) url.searchParams.delete(key);
    url.searchParams.sort();
    if (url.pathname.length > 1) url.pathname = url.pathname.replace(/\/+$/, "");
    return url.toString();
  } catch {
    return "";
  }
}

/** One brief becomes structured query variants per channel. Dimensions:
 * who, area, problem, offer, intent stage. Deterministic, bounded. */
export function expandBriefQueries(plan = {}, channels = ["web"]) {
  const who = clean(plan.who ?? plan.summary?.audience);
  const area = clean(plan.area);
  const offer = clean(plan.summary?.offer);
  const goal = clean(plan.summary?.goal ?? plan.targetResult);
  const briefTerms = [...new Set(words(plan.brief).filter((w) => !STOP.has(w)))].slice(0, 6);
  const base = [who, area].filter(Boolean).join(" ");
  const variants = [
    { stage: "cari", q: base, rationale: "Siapa dan wilayah dari brief" },
    {
      stage: "butuh",
      q: [who, offer, area].filter(Boolean).join(" "),
      rationale: "Sasaran dengan penawaran di wilayah",
    },
    { stage: "banding", q: [goal, area].filter(Boolean).join(" "), rationale: "Target hasil di wilayah" },
    {
      stage: "masalah",
      q: [briefTerms.slice(0, 4).join(" "), area].filter(Boolean).join(" "),
      rationale: "Istilah masalah dari brief",
    },
  ].filter((v, i, all) => v.q && all.findIndex((x) => x.q === v.q) === i);
  const out = [];
  for (const channel of [...new Set(channels)]) {
    if (channel === "quora") {
      out.push({
        channel,
        blocked: "quora_perlu_izin",
        reason: "Quora terkunci sampai ada izin atau jalur resmi.",
        queries: [],
      });
      continue;
    }
    out.push({ channel, blocked: null, queries: variants.map((v) => ({ ...v, channel })) });
  }
  return out;
}

const INTENT_WORDS = [
  ["butuh", 2],
  ["mencari", 2],
  ["cari", 1],
  ["rekomendasi", 2],
  ["harga", 1],
  ["beli", 2],
  ["daftar", 1],
  ["hubungi", 1],
  ["kontak", 1],
  ["promo", 1],
  ["looking for", 2],
  ["need", 1],
  ["recommend", 2],
  ["price", 1],
  ["buy", 2],
];

export function scoreIntent({
  text = "",
  query = "",
  area = "",
  publishedAt = null,
  hasContact = false,
  now = Date.now(),
} = {}) {
  const hay = clean(text).toLowerCase();
  const reasons = [];
  let score = 1;
  for (const [word, weight] of INTENT_WORDS)
    if (hay.includes(word)) {
      score += weight;
      reasons.push(`kata niat "${word}"`);
    }
  const terms = [...new Set(words(query).filter((w) => !STOP.has(w)))];
  const matched = terms.filter((t) => hay.includes(t));
  if (matched.length) {
    score += Math.min(3, matched.length);
    reasons.push(`cocok brief: ${matched.slice(0, 4).join(", ")}`);
  }
  if (area && hay.includes(clean(area).toLowerCase())) {
    score += 1;
    reasons.push(`wilayah ${clean(area)} disebut`);
  }
  if (hasContact) {
    score += 1;
    reasons.push("kontak diterbitkan di halaman");
  }
  if (publishedAt) {
    const ageDays = (now - publishedAt) / 86400000;
    if (ageDays >= 0 && ageDays <= 90) {
      score += 1;
      reasons.push("konten segar, di bawah 90 hari");
    } else if (ageDays > 730) {
      score -= 1;
      reasons.push("konten lama, di atas 2 tahun");
    }
  }
  if (!reasons.length) reasons.push("tidak ada kata niat yang terbaca");
  return { score: Math.max(1, Math.min(10, Math.round(score))), reasons: reasons.slice(0, 6) };
}

function stripHtml(html) {
  return clean(
    String(html ?? "")
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#39;|&apos;/g, "'")
      .replace(/&nbsp;/g, " "),
  );
}

function publishedAtOf(html) {
  const text = String(html ?? "");
  const found =
    text.match(/property=["']article:published_time["']\s+content=["']([^"']+)["']/i)?.[1] ??
    text.match(/"datePublished"\s*:\s*"([^"]+)"/i)?.[1] ??
    text.match(/<time[^>]+datetime=["']([^"']+)["']/i)?.[1];
  const at = found ? Date.parse(found) : NaN;
  return Number.isFinite(at) ? at : null;
}

/** Structured extraction owned by CRM Studio: title, short quote,
 * published time when the page states it, published contacts only. */
export function extractIntentSignal(html, pageUrl, { query = "", area = "", now = Date.now() } = {}) {
  const contacts = extractPublicContacts(html, pageUrl);
  const body = stripHtml(html).slice(0, 20000);
  const publishedAt = publishedAtOf(html);
  const hasContact = Boolean(contacts.emails.length || contacts.phones.length);
  const intent = scoreIntent({
    text: `${contacts.title} ${body.slice(0, 4000)}`,
    query,
    area,
    publishedAt,
    hasContact,
    now,
  });
  const evidencePoints = [contacts.title, body.length > 200, publishedAt, hasContact].filter(Boolean).length;
  const confidence = Math.round((0.35 + evidencePoints * 0.15) * 100) / 100;
  return {
    title: contacts.title || pageUrl,
    quote: body.slice(0, 280),
    publishedAt,
    fetchedAt: now,
    url: canonicalUrl(pageUrl),
    emails: contacts.emails,
    phones: contacts.phones,
    socials: contacts.socials,
    hasContact,
    intentScore: intent.score,
    intentReasons: intent.reasons,
    confidence: Math.min(0.95, confidence),
  };
}

export function estimateCrawl(items = [], usage = {}, limit = 1000) {
  const uncached = items.filter((i) => !i.cached && !i.blocked).length;
  const cached = items.filter((i) => i.cached).length;
  const blocked = items.filter((i) => i.blocked).length;
  const used = Number(usage.creditsUsed ?? 0);
  return {
    urls: items.length,
    uncached,
    cached,
    blocked,
    credits: uncached,
    calls: uncached,
    creditLimit: limit,
    creditsUsed: used,
    creditsRemaining: Math.max(0, limit - used),
    withinQuota: uncached <= Math.max(0, limit - used),
    note: "Satu kredit per URL yang benar benar dibaca. URL dari cache dan yang terkunci tidak kena kredit.",
  };
}
