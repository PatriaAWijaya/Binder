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

export function directoryEntryView(entry, kind) {
  if (kind === "contacts") {
    return {
      id: entry.id,
      name: entry.name || "Tanpa nama",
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
    name: entry.name || "Tanpa nama",
    memberCount: entry.memberCount ?? null,
    followerCount: entry.followerCount ?? null,
    description: String(entry.description ?? "").slice(0, 240),
    isAdmin: Boolean(entry.isAdmin),
    isOwner: Boolean(entry.isOwner),
    source: entry.source ?? "",
  };
}
