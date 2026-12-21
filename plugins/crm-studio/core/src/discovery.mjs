// Lead discovery for CRM Studio. Clean-room general pattern: choose a
// source, estimate volume and credits, run an entitled route, filter,
// enrich from data the user may use, dedupe, score, then commit to the
// database, a segment, a campaign draft, or export. No third-party
// database, interface, or technology is copied.
import { isIP } from "node:net";

export const DISCOVERY_SOURCES = Object.freeze({
  instagram: {
    name: "Instagram",
    creditPerProfile: 1,
    routes: ["official", "apify", "force", "manual"],
    note: "Resmi hanya akun profesional yang diizinkan Meta. Pencarian luas memakai Apify milik user atau impor manual. Force URL publik berisiko ToS.",
  },
  x: {
    name: "X",
    creditPerProfile: 2,
    routes: ["official", "apify", "force", "manual"],
    note: "Resmi memakai Bearer Token X milik user dan kuota tier API-nya. Alternatif Apify atau impor manual.",
  },
  google_maps: {
    name: "Google Maps",
    creditPerProfile: 1,
    routes: ["official", "apify"],
    note: "Places API (New) dengan kunci API dan billing Google Cloud milik user.",
  },
  google_places: {
    name: "Google Places",
    creditPerProfile: 1,
    routes: ["official", "apify"],
    note: "Places API (New).",
  },
  web_public: {
    name: "Web publik",
    creditPerProfile: 1,
    routes: ["official", "force", "manual"],
    note: "URL publik yang user berhak baca. Robots dihormati pada jalur resmi. Force melewati robots hanya dengan persetujuan risiko.",
  },
  facebook: {
    name: "Facebook",
    creditPerProfile: 1,
    routes: ["official", "apify", "force", "manual"],
    note: "Resmi Page dan Messenger sesudah review Meta. Pencarian lead luas memakai Apify atau impor manual.",
  },
  threads: {
    name: "Threads",
    creditPerProfile: 1,
    routes: ["official", "apify", "force", "manual"],
    note: "Resmi profil, posting, balasan, insights. Pencarian lead luas memakai Apify atau impor manual.",
  },
  linkedin: {
    name: "LinkedIn",
    creditPerProfile: 1,
    routes: ["manual"],
    note: "Server tidak pernah meminta linkedin.com. Bookmarklet manual di browser user lalu impor.",
  },
  tiktok: {
    name: "TikTok",
    creditPerProfile: 1,
    routes: ["official", "apify", "force", "manual"],
    note: "Resmi Login Kit dan Content Posting sesudah review. Pencarian lead luas memakai Apify atau impor manual.",
  },
});

export function discoveryCreditLimit(entitlement) {
  if (entitlement?.state === "owner" || entitlement?.tier === "premium") return 10000;
  if (entitlement?.tier === "business") return 5000;
  return 1000;
}

export function estimateDiscovery(input = {}, usage = {}, entitlement = null) {
  const sources = [...new Set((input.sources ?? []).filter((s) => DISCOVERY_SOURCES[s]))];
  const volume = Math.min(Math.max(Number(input.volumeTarget ?? input.volume ?? 100) || 100, 1), 5000);
  const perSource = sources.map((source) => ({
    source,
    name: DISCOVERY_SOURCES[source].name,
    volume,
    credits: volume * DISCOVERY_SOURCES[source].creditPerProfile,
    calls: Math.ceil(volume / (source === "google_maps" || source === "google_places" ? 20 : 100)),
  }));
  const credits = perSource.reduce((sum, row) => sum + row.credits, 0);
  const limit = discoveryCreditLimit(entitlement);
  const used = Number(usage.creditsUsed ?? 0);
  return {
    sources,
    volumeTarget: volume,
    perSource,
    credits,
    calls: perSource.reduce((sum, row) => sum + row.calls, 0),
    creditLimit: limit,
    creditsUsed: used,
    creditsRemaining: Math.max(0, limit - used),
    creditsAfter: Math.max(0, limit - used - credits),
    withinQuota: credits <= Math.max(0, limit - used),
    note: "Estimasi kredit internal CRM Studio. Biaya API, Apify, dan platform tetap mengikuti akun penyedia milik user.",
  };
}

const clean = (v) => String(v ?? "").trim();
export function normalizeHandle(v) {
  return clean(v).replace(/^@/, "").toLowerCase();
}
export function domainOf(url) {
  try {
    return new URL(/^https?:\/\//i.test(url) ? url : `https://${url}`).hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return "";
  }
}

export function normalizeCandidate(raw = {}, source = "manual", query = {}) {
  const socials = { ...(raw.socials ?? {}) };
  for (const key of ["instagram", "facebook", "threads", "linkedin", "tiktok", "x", "twitter"]) {
    const value = raw[key] ?? raw[`${key}Url`] ?? raw[`${key}_url`];
    if (value) socials[key === "twitter" ? "x" : key] = clean(value);
  }
  const website = clean(raw.website ?? raw.websiteUri ?? raw.url ?? raw.profileUrl ?? raw.profile_url);
  if (website && ["instagram", "facebook", "threads", "linkedin", "tiktok", "x"].includes(source) && !socials[source])
    socials[source] = website;
  return {
    name: clean(raw.name ?? raw.title ?? raw.displayName?.text ?? raw.username ?? raw.handle),
    handle: normalizeHandle(raw.handle ?? raw.username ?? raw.screenName ?? ""),
    phone: clean(
      raw.phone ?? raw.phoneNumber ?? raw.whatsapp ?? raw.internationalPhoneNumber ?? raw.nationalPhoneNumber,
    ),
    email: clean(raw.email).toLowerCase(),
    city: clean(raw.city ?? query.location ?? query.city),
    category: clean(raw.category ?? raw.niche ?? query.niche ?? (Array.isArray(raw.types) ? raw.types.join(", ") : "")),
    address: clean(raw.address ?? raw.formattedAddress ?? raw.location),
    website,
    socials,
    followers:
      Number(raw.followers ?? raw.followersCount ?? raw.follower_count ?? raw.public_metrics?.followers_count) || null,
    engagement: Number(raw.engagement ?? raw.engagementRate ?? raw.engagement_rate) || null,
    rating: Number(raw.rating) || null,
    bio: clean(raw.bio ?? raw.description ?? raw.snippet).slice(0, 1000),
    source,
    sourceRef: clean(raw.id ?? raw.placeId ?? raw.place_id ?? raw.username ?? raw.handle ?? website),
    provenance: raw.provenance ?? { basis: raw.basis ?? "source_returned", fetchedAt: Date.now() },
  };
}

export function candidateKeys(c) {
  const keys = [];
  if (c.email) keys.push(`email:${c.email.toLowerCase()}`);
  const digits = String(c.phone ?? "").replace(/\D/g, "");
  if (digits) keys.push(`phone:${digits.startsWith("0") ? `62${digits.slice(1)}` : digits}`);
  if (c.handle) keys.push(`handle:${c.source}:${c.handle}`);
  const domain = domainOf(c.website);
  if (domain && !/(instagram|facebook|threads|linkedin|tiktok|x|twitter)\.com$/.test(domain))
    keys.push(`domain:${domain}`);
  if (c.sourceRef) keys.push(`ref:${c.source}:${c.sourceRef}`);
  if (c.name && c.city) keys.push(`namecity:${c.name.toLowerCase()}:${c.city.toLowerCase()}`);
  return keys;
}

export function scoreCandidate(c, query = {}) {
  const reasons = [];
  let score = 0;
  if (c.phone) {
    score += 25;
    reasons.push("telepon ada");
  }
  if (c.email) {
    score += 25;
    reasons.push("email ada");
  }
  if (c.website) {
    score += 15;
    reasons.push("website ada");
  }
  if (Object.keys(c.socials ?? {}).length) {
    score += 10;
    reasons.push("sosial ada");
  }
  if (c.name) {
    score += 5;
    reasons.push("nama ada");
  }
  if (c.city || c.address) {
    score += 5;
    reasons.push("lokasi ada");
  }
  if (c.category) {
    score += 5;
    reasons.push("kategori ada");
  }
  const keyword = clean(query.keyword ?? query.query).toLowerCase();
  if (keyword && `${c.name} ${c.bio} ${c.category}`.toLowerCase().includes(keyword.split(/\s+/)[0])) {
    score += 5;
    reasons.push("cocok kata kunci");
  }
  if (c.followers != null) {
    score += 3;
    reasons.push("follower diketahui");
  }
  if (c.engagement != null) {
    score += 2;
    reasons.push("engagement diketahui");
  }
  if (/^(info|admin|hello|contact|sales)@/.test(c.email ?? "")) {
    score -= 5;
    reasons.push("email peran umum");
  }
  return { score: Math.max(1, Math.min(10, Math.round(score / 10))), reasons };
}

export function applyDiscoveryFilters(candidates, query = {}) {
  const location = clean(query.location ?? query.city).toLowerCase();
  const niche = clean(query.niche).toLowerCase();
  const minFollowers = Number(query.followersMin) || null;
  const maxFollowers = Number(query.followersMax) || null;
  const minEngagement = Number(query.engagementMin) || null;
  const unsupported = [];
  return candidates
    .filter((c) => {
      // Keyword is sent to the source as targeting. It is not a hard
      // post-filter because many official and Apify rows omit bio/category.
      if (location && c.city && !`${c.city} ${c.address}`.toLowerCase().includes(location.split(/\s+/)[0]))
        return false;
      if (niche && c.category && !c.category.toLowerCase().includes(niche.split(/\s+/)[0])) return false;
      if (minFollowers != null) {
        if (c.followers == null) unsupported.push("followers");
        else if (c.followers < minFollowers) return false;
      }
      if (maxFollowers != null && c.followers != null && c.followers > maxFollowers) return false;
      if (minEngagement != null) {
        if (c.engagement == null) unsupported.push("engagement");
        else if (c.engagement < minEngagement) return false;
      }
      if (query.hasWebsite && !c.website) return false;
      if (query.hasPhone && !c.phone) return false;
      if (query.hasEmail && !c.email) return false;
      return true;
    })
    .map((c) => ({
      ...c,
      filterNotes: [...new Set(unsupported)].map((f) => `${f} tidak tersedia dari sumber, filter tidak diterapkan`),
    }));
}

export function extractPublicContacts(html, pageUrl = "") {
  const text = String(html ?? "").slice(0, 750000);
  const emails = [...new Set((text.match(/[\w.+-]+@[\w-]+\.[\w.-]+/g) ?? []).map((e) => e.toLowerCase()))]
    .filter((e) => !/\.(png|jpg|jpeg|gif|svg|webp)$/.test(e))
    .slice(0, 20);
  const phones = [...new Set(text.match(/(?:\+62|62|0)8\d{7,12}|\+?\d[\d\s()-]{8,16}\d/g) ?? [])]
    .map((p) => p.trim())
    .filter((p) => p.replace(/\D/g, "").length >= 9)
    .slice(0, 20);
  const socials = {};
  for (const [key, pattern] of Object.entries({
    instagram: /(?:https?:\/\/)?(?:www\.)?instagram\.com\/[A-Za-z0-9_.-]+/i,
    facebook: /(?:https?:\/\/)?(?:www\.)?facebook\.com\/[A-Za-z0-9_.-]+/i,
    threads: /(?:https?:\/\/)?(?:www\.)?threads\.net\/@?[A-Za-z0-9_.-]+/i,
    linkedin: /(?:https?:\/\/)?(?:www\.)?linkedin\.com\/(?:company|in)\/[A-Za-z0-9_.-]+/i,
    tiktok: /(?:https?:\/\/)?(?:www\.)?tiktok\.com\/@[A-Za-z0-9_.-]+/i,
    x: /(?:https?:\/\/)?(?:www\.)?(?:x|twitter)\.com\/[A-Za-z0-9_.-]+/i,
  })) {
    const found = text.match(pattern)?.[0];
    if (found) socials[key] = found;
  }
  const title =
    text
      .match(/<title[^>]*>([^<]{1,160})<\/title>/i)?.[1]
      ?.replace(/\s+/g, " ")
      .trim() ?? "";
  return { title, emails, phones, socials, website: pageUrl };
}

export function isPrivateHost(hostname) {
  let host = String(hostname ?? "").toLowerCase().trim();
  if (host.startsWith("[") && host.endsWith("]")) host = host.slice(1, -1);
  if (host.endsWith(".")) host = host.slice(0, -1);
  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host.endsWith(".home.arpa")
  )
    return true;
  // Numeric host encodings (single integer, hex, octal parts) are never a
  // public name we need to fetch. Browsers and resolvers may decode them
  // to private addresses, so fail closed.
  if (/^0x[0-9a-f]+$/i.test(host) || /^\d+$/.test(host)) return true;
  if (/^[0-9.]+$/.test(host) && host.split(".").some((part) => /^0\d+$/.test(part))) return true;
  if (!isIP(host)) return false;
  if (host.includes(":")) {
    const lower = host.toLowerCase();
    if (lower === "::" || lower === "::1") return true;
    if (/^fe[89ab]/.test(lower)) return true;
    if (/^f[cd]/.test(lower)) return true;
    if (lower.startsWith("ff")) return true;
    if (lower.startsWith("2001:db8")) return true;
    const mapped = lower.match(/::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (mapped) return isPrivateHost(mapped[1]);
    if (lower.startsWith("::ffff:")) return true;
    return false;
  }
  const p = host.split(".").map(Number);
  return (
    p[0] === 0 ||
    p[0] === 10 ||
    p[0] === 127 ||
    (p[0] === 100 && p[1] >= 64 && p[1] <= 127) ||
    (p[0] === 169 && p[1] === 254) ||
    (p[0] === 172 && p[1] >= 16 && p[1] <= 31) ||
    (p[0] === 192 && p[1] === 0) ||
    (p[0] === 192 && p[1] === 88 && p[2] === 99) ||
    (p[0] === 192 && p[1] === 168) ||
    (p[0] === 198 && (p[1] === 18 || p[1] === 19)) ||
    (p[0] === 198 && p[1] === 51 && p[2] === 100) ||
    (p[0] === 203 && p[1] === 0 && p[2] === 113) ||
    p[0] >= 224
  );
}

/** Every resolved address must be public. Empty resolution fails closed. */
export function resolvedAddressesArePublic(addresses) {
  const list = Array.isArray(addresses) ? addresses : [];
  return list.length > 0 && list.every((entry) => !isPrivateHost(entry?.address ?? entry));
}

export function robotsAllows(robotsText, path = "/") {
  let applies = false;
  for (const rawLine of String(robotsText ?? "").split(/\r?\n/)) {
    const line = rawLine.replace(/#.*$/, "").trim();
    const [keyRaw, ...rest] = line.split(":");
    const key = keyRaw.trim().toLowerCase();
    const value = rest.join(":").trim();
    if (key === "user-agent") applies = value === "*" || /crm-studio/i.test(value);
    else if (applies && key === "disallow" && value && path.startsWith(value)) return false;
    else if (applies && key === "allow" && value && path.startsWith(value)) return true;
  }
  return true;
}
