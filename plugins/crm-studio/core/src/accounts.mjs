// Connected-account directory capability catalog. One catalog drives the
// Database left panel, REST routes, and MCP tools so every channel follows
// the same workflow: account, sync, contacts, groups, channels, search,
// choose scrape target, preview candidates, save with dedupe. States are
// honest: a channel whose official API does not expose a directory says so
// instead of showing an invented list.

export const ACCOUNT_KINDS = ["contacts", "groups", "channels"];
export const ACCOUNT_KIND_LABELS = { contacts: "Kontak", groups: "Grup", channels: "Channel" };

const cap = (state, note, nextStep = null) => ({ state, note, nextStep });

export const ACCOUNT_CAPABILITIES = Object.freeze({
  whatsapp: {
    contacts: cap("supported", "Kontak dari akun WhatsApp yang tertaut lewat gateway lokal."),
    groups: cap("supported", "Grup tempat akun ini menjadi anggota."),
    channels: cap("supported", "Channel WhatsApp yang diikuti atau dikelola akun ini."),
  },
  telegram: {
    contacts: cap(
      "supported_limited",
      "Bot Telegram hanya melihat orang yang pernah berinteraksi dengan bot. Daftar kontak pribadi tidak tersedia untuk bot.",
      "Minta orang itu mengirim pesan ke bot dulu, lalu sinkronkan lagi.",
    ),
    groups: cap("supported_limited", "Grup tempat bot menjadi anggota dan pernah terlihat aktivitasnya."),
    channels: cap("supported_limited", "Channel tempat bot menjadi admin dan pernah terlihat aktivitasnya."),
  },
  google: {
    contacts: cap(
      "needs_permission",
      "Kontak Google dibaca lewat People API setelah izin Kontak disetujui.",
      "Centang Kontak pada kartu Google di Setting Channel, lalu tautkan ulang dan setujui izinnya.",
    ),
    groups: cap(
      "needs_permission",
      "Label kontak Google dibaca lewat People API setelah izin Kontak disetujui.",
      "Centang Kontak pada kartu Google di Setting Channel, lalu tautkan ulang dan setujui izinnya.",
    ),
    channels: cap(
      "unsupported_official",
      "Google tidak punya daftar channel untuk akun Workspace. Jalur ini tidak tersedia lewat API resmi.",
      "Pakai kontak dan label kontak, atau impor file di Database.",
    ),
  },
  instagram: {
    contacts: cap(
      "unsupported_official",
      "API resmi Instagram tidak memberi daftar kontak atau pengikut untuk dijadikan leads.",
      "Pakai pencarian leads publik, Apify dengan token sendiri, atau impor file.",
    ),
    groups: cap(
      "unsupported_official",
      "API resmi Instagram tidak memberi daftar grup akun.",
      "Pakai jalur manual di aplikasi Instagram atau impor file.",
    ),
    channels: cap(
      "unsupported_official",
      "API resmi Instagram tidak memberi daftar channel akun.",
      "Pakai akun bisnis yang tertaut untuk posting dan inbox, bukan daftar channel.",
    ),
  },
  facebook: {
    contacts: cap(
      "unsupported_official",
      "API resmi Facebook tidak memberi daftar teman atau kontak pribadi.",
      "Pakai Page yang dikelola, pencarian leads publik, atau impor file.",
    ),
    groups: cap(
      "unsupported_official",
      "API resmi Facebook tidak lagi memberi daftar grup dan anggotanya untuk aplikasi umum.",
      "Pakai jalur manual di Facebook atau impor file yang kamu punya izinnya.",
    ),
    channels: cap("supported", "Facebook Page yang dikelola akun ini lewat Graph API."),
  },
  threads: {
    contacts: cap(
      "unsupported_official",
      "API resmi Threads tidak memberi daftar kontak atau pengikut untuk dijadikan leads.",
      "Pakai pencarian leads publik, Apify dengan token sendiri, atau impor file.",
    ),
    groups: cap("unsupported_official", "Threads tidak punya grup dan API resminya tidak memberi daftar komunitas."),
    channels: cap("unsupported_official", "API resmi Threads tidak memberi daftar channel akun."),
  },
  linkedin: {
    contacts: cap(
      "unsupported_official",
      "API resmi LinkedIn tidak memberi daftar koneksi untuk aplikasi umum. Server tidak pernah meminta linkedin.com.",
      "Pakai bookmarklet manual di browser sendiri lalu Import Database.",
    ),
    groups: cap(
      "unsupported_official",
      "API resmi LinkedIn tidak memberi daftar grup dan anggotanya untuk aplikasi umum.",
      "Pakai jalur manual di browser sendiri lalu Import Database.",
    ),
    channels: cap(
      "needs_permission",
      "Halaman organisasi LinkedIn butuh akses Community Management API yang disetujui LinkedIn.",
      "Ajukan akses produk itu di developer.linkedin.com. Sebelum disetujui daftar halaman tidak ditampilkan.",
    ),
  },
  tiktok: {
    contacts: cap(
      "unsupported_official",
      "API resmi TikTok tidak memberi daftar kontak atau pengikut untuk dijadikan leads.",
      "Pakai pencarian leads publik, Apify dengan token sendiri, atau impor file.",
    ),
    groups: cap("unsupported_official", "TikTok tidak punya grup dan API resminya tidak memberi daftar komunitas."),
    channels: cap(
      "unsupported_official",
      "API resmi TikTok tidak memberi daftar channel akun selain profil yang tertaut.",
      "Pakai profil tertaut untuk posting dan statistik, bukan daftar channel.",
    ),
  },
});

export function accountCapability(channel) {
  return structuredClone(ACCOUNT_CAPABILITIES[channel] ?? {});
}

export function maskPhone(value) {
  const digits = String(value ?? "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.length <= 6) return `${digits.slice(0, 2)}••${digits.slice(-2)}`;
  return `+${digits.slice(0, 3)}•••${digits.slice(-4)}`;
}

export function maskEmail(value) {
  const text = String(value ?? "").trim();
  const at = text.indexOf("@");
  if (at < 1) return text ? "•••" : "";
  const local = text.slice(0, at);
  return `${local.slice(0, 1)}•••${text.slice(at)}`;
}

// One name resolver for every channel. Saved address-book name wins, then
// official profile name, then username, then a masked generic label. A
// user-edited name is never overwritten by a later sync.
export const CONTACT_NAME_RANK = Object.freeze({ generic: 0, username: 1, profile: 2, saved: 3, user: 4 });

export function cleanContactName(value) {
  const text = [...String(value ?? "")]
    .map((ch) => (ch.codePointAt(0) < 32 || ch.codePointAt(0) === 127 ? " " : ch))
    .join("")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 160);
  if (!text || /^[+\d][\d\s().-]*$/.test(text)) return "";
  if (/^(anonymous|tanpa nama|kontak tanpa nama|unknown|anggota grup(?:\s|$)|peserta grup(?:\s|$))/i.test(text))
    return "";
  return text;
}

export function isGenericContactName(value) {
  return !cleanContactName(value);
}

export function normalizeIdentityPhone(value) {
  let digits = String(value ?? "").replace(/\D/g, "");
  if (digits.startsWith("0")) digits = `62${digits.slice(1)}`;
  return digits;
}

export const ANONYMOUS_NAME = "Anonymous";

export function resolveContactName(entry = {}, genericLabel = ANONYMOUS_NAME) {
  const saved = cleanContactName(entry.savedName ?? entry.saved_name);
  if (saved) return { name: saved, nameSource: "saved", rank: CONTACT_NAME_RANK.saved };
  const profile = cleanContactName(
    entry.profileName ?? entry.pushName ?? entry.pushname ?? entry.verifiedName ?? entry.shortName ?? entry.displayName,
  );
  if (profile) return { name: profile, nameSource: "profile", rank: CONTACT_NAME_RANK.profile };
  // Directory rows created before saved/profile were separated carry one
  // name. Their source tells us which rank that name deserves.
  const legacy = cleanContactName(entry.name);
  if (legacy) {
    const source = String(entry.source ?? "");
    const savedSources = ["whatsapp_contact", "google_contact", "facebook_page", "phone_import"];
    const nameSource = savedSources.includes(source) ? "saved" : "profile";
    return { name: legacy, nameSource, rank: CONTACT_NAME_RANK[nameSource] };
  }
  const username = cleanContactName(entry.username ?? entry.handle);
  if (username)
    return {
      name: username.startsWith("@") ? username : `@${username}`,
      nameSource: "username",
      rank: CONTACT_NAME_RANK.username,
    };
  return { name: genericLabel, nameSource: "generic", rank: CONTACT_NAME_RANK.generic };
}

export function enrichDirectoryContact(entry = {}, channel = "") {
  const resolved = resolveContactName(entry);
  return {
    ...entry,
    channel: entry.channel ?? channel,
    savedName: cleanContactName(entry.savedName) || (resolved.nameSource === "saved" ? resolved.name : ""),
    profileName:
      cleanContactName(
        entry.profileName ?? entry.pushName ?? entry.pushname ?? entry.verifiedName ?? entry.shortName,
      ) || (resolved.nameSource === "profile" ? resolved.name : ""),
    username: String(entry.username ?? entry.handle ?? "").replace(/^@/, ""),
    name: resolved.nameSource === "generic" ? "" : resolved.name,
    nameSource: resolved.nameSource,
  };
}

export function contactIdentityKeys(entry = {}, channel = "") {
  const keys = new Set();
  const phone = normalizeIdentityPhone(entry.phone ?? entry.phoneNumber ?? entry.number);
  if (phone) keys.add(`phone:${phone}`);
  const email = String(entry.email ?? "")
    .trim()
    .toLowerCase();
  if (email) keys.add(`email:${email}`);
  const handle = String(entry.username ?? entry.handle ?? "")
    .trim()
    .replace(/^@/, "")
    .toLowerCase();
  if (handle) keys.add(`handle:${channel}:${handle}`);
  const ids = [entry.id, entry.lid, entry.externalId, entry.provenance?.externalId];
  for (const raw of ids) {
    const id = String(raw ?? "").trim();
    if (!id) continue;
    keys.add(`id:${channel}:${id.toLowerCase()}`);
    const bare = id.includes(":") ? id.slice(id.indexOf(":") + 1) : id;
    keys.add(`id:${channel}:${bare.toLowerCase()}`);
    if (!bare.includes("@lid")) {
      const idPhone = normalizeIdentityPhone(bare);
      if (idPhone.length >= 9) keys.add(`phone:${idPhone}`);
    }
  }
  return [...keys];
}

export function buildContactNameIndex(contacts = [], channel = "") {
  const index = new Map();
  for (const raw of contacts) {
    const entry = enrichDirectoryContact(raw, channel);
    const resolved = resolveContactName(entry);
    if (resolved.nameSource === "generic") continue;
    for (const key of contactIdentityKeys(entry, channel)) {
      const prev = index.get(key);
      if (!prev || resolved.rank > prev.rank) index.set(key, { ...resolved, entry });
    }
  }
  return index;
}

export function lookupContactName(index, entry = {}, channel = "") {
  let best = null;
  for (const key of contactIdentityKeys(entry, channel)) {
    const hit = index?.get(key);
    if (hit && (!best || hit.rank > best.rank)) best = hit;
  }
  return best;
}

export function currentNameRank(target = {}) {
  if (target.nameSource && CONTACT_NAME_RANK[target.nameSource] !== undefined)
    return CONTACT_NAME_RANK[target.nameSource];
  if (isGenericContactName(target.name)) return CONTACT_NAME_RANK.generic;
  const handle = String(target.handle ?? "")
    .trim()
    .toLowerCase();
  if (handle && String(target.name).trim().toLowerCase() === handle) return CONTACT_NAME_RANK.username;
  // Legacy non-generic names may be user edits. Protect them.
  return CONTACT_NAME_RANK.user;
}

/** Apply a resolved name only when it outranks the current one. Leads use
 * genericOnly so sync never replaces a real lead name, only a generic. */
export function applyResolvedContactName(target, resolved, { genericOnly = false } = {}) {
  if (!target || !resolved || resolved.nameSource === "generic") return false;
  const current = currentNameRank(target);
  if (current >= CONTACT_NAME_RANK.user) return false;
  if (genericOnly && current > CONTACT_NAME_RANK.generic) return false;
  if (resolved.rank < current) return false;
  if (resolved.rank === current && cleanContactName(target.name) === resolved.name) return false;
  target.name = resolved.name;
  target.nameSource = resolved.nameSource;
  return true;
}

/** Monotonic directory merge: a later sync that arrives before WhatsApp
 * history sync finishes (contacts empty, participants only) must never
 * erase names an earlier sync already proved. Identity clusters join by
 * phone, email, handle, and external id (including @lid); the best ranked
 * saved/profile name in the cluster wins. Scoped by caller to one account. */
export function mergeDirectoryContacts(previous = [], next = [], channel = "") {
  const clusters = [];
  const byKey = new Map();
  const absorb = (raw) => {
    const entry = enrichDirectoryContact(raw, channel);
    const keys = contactIdentityKeys(entry, channel);
    if (entry.lid) keys.push(`id:${channel}:${String(entry.lid).toLowerCase()}`);
    let cluster = null;
    for (const key of keys) {
      const hit = byKey.get(key);
      if (hit && hit !== cluster) {
        if (!cluster) cluster = hit;
        else {
          // Union two clusters bridged by this entry.
          for (const k of hit.keys) {
            byKey.set(k, cluster);
            cluster.keys.add(k);
          }
          cluster.entries.push(...hit.entries);
          hit.entries = [];
          hit.keys = new Set();
        }
      }
    }
    if (!cluster) {
      cluster = { keys: new Set(), entries: [] };
      clusters.push(cluster);
    }
    for (const key of keys) {
      byKey.set(key, cluster);
      cluster.keys.add(key);
    }
    cluster.entries.push(entry);
  };
  // Newer sync first so equal-rank names update; older proved names still
  // win over a newer empty participant row by rank.
  for (const entry of next) absorb(entry);
  for (const entry of previous) absorb(entry);
  const sourceRank = (s) =>
    ({ phone_import: 5, whatsapp_contact: 4, google_contact: 4, whatsapp_chat: 3, whatsapp_group_participant: 1 })[s] ??
    2;
  return clusters
    .filter((c) => c.entries.length)
    .map((cluster) => {
      const entries = [...cluster.entries].sort(
        (a, b) =>
          resolveContactName(b).rank - resolveContactName(a).rank || sourceRank(b.source) - sourceRank(a.source),
      );
      const best = { ...entries[0] };
      for (const entry of entries.slice(1)) {
        if (!best.savedName && entry.savedName) best.savedName = entry.savedName;
        if (!best.profileName && entry.profileName) best.profileName = entry.profileName;
        if (!best.phone && entry.phone) best.phone = entry.phone;
        if (!best.email && entry.email) best.email = entry.email;
        if (!best.handle && entry.handle) best.handle = entry.handle;
        if (!best.lid && entry.lid) best.lid = entry.lid;
        if (entry.admin) best.admin = true;
      }
      return enrichDirectoryContact(best, channel);
    });
}

export function directoryEntryView(entry, kind) {
  if (kind === "contacts") {
    return {
      id: entry.id,
      name: resolveContactName(entry).name,
      contactMasked: maskPhone(entry.phone) || maskEmail(entry.email) || entry.handle || "",
      hasPhone: Boolean(entry.phone),
      hasEmail: Boolean(entry.email),
      handle: entry.handle ?? "",
      source: entry.source ?? "",
      admin: Boolean(entry.admin),
    };
  }
  return {
    id: entry.id,
    name: entry.name || ANONYMOUS_NAME,
    memberCount: entry.memberCount ?? null,
    followerCount: entry.followerCount ?? null,
    description: String(entry.description ?? "").slice(0, 240),
    isAdmin: Boolean(entry.isAdmin),
    isOwner: Boolean(entry.isOwner),
    source: entry.source ?? "",
  };
}

/** Parse a phone address-book export (vCard .vcf or CSV nama,telepon).
 * Saved names from the user's own phone outrank profile names. Local
 * file only: nothing leaves the machine. */
export function parsePhoneContacts(content, filename = "") {
  const text = String(content ?? "").slice(0, 5_000_000);
  const out = [];
  const seen = new Set();
  const push = (name, phoneRaw, email = "") => {
    const phone = normalizeIdentityPhone(phoneRaw);
    const savedName = cleanContactName(name);
    if (!savedName || phone.length < 9 || seen.has(phone)) return;
    seen.add(phone);
    out.push({
      id: `phone-import:${phone}`,
      savedName,
      profileName: "",
      name: savedName,
      phone,
      email: String(email ?? "")
        .trim()
        .toLowerCase(),
      handle: "",
      source: "phone_import",
    });
  };
  if (/BEGIN:VCARD/i.test(text) || /\.vcf$/i.test(filename)) {
    for (const card of text.split(/BEGIN:VCARD/i).slice(1)) {
      const unfolded = card.replace(/\r?\n[ \t]/g, "");
      const fn = unfolded.match(/^FN[^:]*:(.+)$/im)?.[1]?.trim();
      const n = unfolded
        .match(/^N[^:]*:(.+)$/im)?.[1]
        ?.split(";")
        .filter(Boolean)
        .reverse()
        .join(" ")
        .trim();
      const email = unfolded.match(/^EMAIL[^:]*:(.+)$/im)?.[1]?.trim() ?? "";
      for (const tel of unfolded.matchAll(/^TEL[^:]*:(.+)$/gim)) push(fn || n, tel[1], email);
    }
    return out;
  }
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  if (!lines.length) return out;
  const split = (line) => {
    const cells = [];
    let cur = "";
    let quoted = false;
    for (const ch of line) {
      if (ch === '"') quoted = !quoted;
      else if ((ch === "," || ch === ";") && !quoted) {
        cells.push(cur.trim());
        cur = "";
      } else cur += ch;
    }
    cells.push(cur.trim());
    return cells;
  };
  const head = split(lines[0]).map((h) => h.toLowerCase());
  const nameIdx = head.findIndex((h) => /nama|name|display/.test(h));
  const phoneIdx = head.findIndex((h) => /telepon|phone|tel|mobile|wa|nomor|number/.test(h));
  const emailIdx = head.findIndex((h) => /email/.test(h));
  const start = nameIdx >= 0 || phoneIdx >= 0 ? 1 : 0;
  for (const line of lines.slice(start)) {
    const cells = split(line);
    if (nameIdx >= 0 && phoneIdx >= 0) push(cells[nameIdx], cells[phoneIdx], emailIdx >= 0 ? cells[emailIdx] : "");
    else if (cells.length >= 2) {
      const phoneCell = cells.find((c) => c.replace(/\D/g, "").length >= 9);
      const nameCell = cells.find((c) => c !== phoneCell && cleanContactName(c));
      if (phoneCell && nameCell) push(nameCell, phoneCell);
    }
  }
  return out;
}
