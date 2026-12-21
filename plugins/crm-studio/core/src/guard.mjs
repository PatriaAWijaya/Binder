// guard.mjs - deterministic message and CRM data guards (pure, no imports)

const r = (code, plain) => ({ code, plain });
const SHORTENERS = new Set(['bit.ly', 'tinyurl.com', 't.co', 'rb.gy', 'cutt.ly', 'is.gd', 'ow.ly', 's.id']);
const GREET = '(?:halo|hai|hi|hello|selamat\\s+(?:pagi|siang|sore|malam))';
const GREET_LINE = new RegExp(`^${GREET}\s*[,;:-]+[.!?]*$`, 'i');
const GREET_GAP = new RegExp(`\\b${GREET}\\s+[,.!:;]`, 'i');
const URL_RE = /\b(?:https?:\/\/|www\.)[^\s<>"']+|\b(?:bit\.ly|tinyurl\.com|t\.co|rb\.gy|cutt\.ly|is\.gd|ow\.ly|s\.id)\/[^\s<>"']*/gi;

const stripWww = (h) => String(h).toLowerCase().replace(/^www\./, '');

function extractUrls(text) {
  const out = [];
  for (const m of String(text).match(URL_RE) || []) {
    const raw = m.replace(/[.,;:!?)\]]+$/, '');
    try {
      const u = new URL(/^https?:/i.test(raw) ? raw : 'https://' + raw);
      out.push({
        raw,
        host: stripWww(u.hostname),
        http: u.protocol === 'http:',
        userinfo: Boolean(u.username || u.password),
      });
    } catch { /* unparsable candidates are ignored */ }
  }
  return out;
}

function hostAllowed(host, allowedHosts) {
  const list = (Array.isArray(allowedHosts) ? allowedHosts : []).map(stripWww).filter(Boolean);
  return list.some((a) => host === a || host.endsWith('.' + a));
}

function linkProblem(u) {
  if (SHORTENERS.has(u.host)) return true;
  if (/^(\d{1,3}\.){3}\d{1,3}$/.test(u.host) || u.host.startsWith('[')) return true;
  if (u.host.split('.').some((l) => l.startsWith('xn--'))) return true;
  return u.userinfo;
}

export function lintMessage(text, { allowedHosts = [] } = {}) {
  const blocked = [];
  const warnings = [];
  if (typeof text !== 'string' || text.trim() === '') {
    blocked.push(r('empty', 'Pesan masih kosong. Tulis isi pesan sebelum dikirim.'));
    return { ok: false, blocked, warnings };
  }
  if (/\{\{[^{}]*\}\}/.test(text) || /\{[^{}\s][^{}]*\}/.test(text) ||
      /\[(?:nama|name|kota|city|kategori|category|perusahaan|usaha|telepon|phone|email)\]/i.test(text) || /%[A-Za-z_][A-Za-z0-9_]*%/.test(text)) {
    blocked.push(r('placeholder', 'Ada kolom isian yang belum terganti (misalnya {nama}, [nama], atau %nama%). Isi atau hapus sebelum dikirim.'));
  }
  if (/anonymous/i.test(text)) {
    blocked.push(r('anonymous', 'Pesan memuat kata "Anonymous". Ganti dengan nama penerima atau hapus kata itu.'));
  }
  if (GREET_LINE.test(text.trim()) || GREET_GAP.test(text)) {
    blocked.push(r('empty_greeting', 'Sapaan tidak ada namanya (misalnya "Halo ,"). Tambahkan nama penerima atau pakai sapaan tanpa tanda baca menggantung.'));
  }
  const urls = extractUrls(text);
  if (urls.some(linkProblem)) {
    blocked.push(r('risky_link', 'Ada tautan berisiko (pemendek tautan, alamat IP, alamat samar xn--, atau tautan dengan tanda @). Pakai tautan resmi yang jelas.'));
  }
  if (text.length > 4000) {
    blocked.push(r('too_long', 'Pesan lebih dari 4000 karakter. Persingkat pesan sebelum dikirim.'));
  }
  if (text.length > 1000) {
    warnings.push(r('long', 'Pesan lebih dari 1000 karakter. Sebaiknya dipersingkat agar mudah dibaca.'));
  }
  if (urls.length > 2) {
    warnings.push(r('many_links', 'Ada lebih dari 2 tautan. Kurangi tautan agar pesan tidak terlihat seperti spam.'));
  }
  if (urls.some((u) => u.http && !hostAllowed(u.host, allowedHosts))) {
    warnings.push(r('http_link', 'Ada tautan http tanpa enkripsi. Gunakan https jika tersedia.'));
  }
  return { ok: blocked.length === 0, blocked, warnings };
}

function normalizeVariant(t) {
  return String(t ?? '')
    .toLowerCase()
    .replace(new RegExp(`\\b(${GREET}|kak|pak|bu|bapak|ibu)\\s+[^\\s,.!?]+`, 'g'), '$1 ')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function jaccard(a, b) {
  const A = new Set(a);
  const B = new Set(b);
  let inter = 0;
  for (const w of A) if (B.has(w)) inter++;
  const union = A.size + B.size - inter;
  return union === 0 ? 0 : inter / union;
}

export function lintVariants(texts) {
  const blocked = [];
  const list = Array.isArray(texts) ? texts : [];
  const norm = list.map(normalizeVariant);
  const words = norm.map((n) => (n ? n.split(' ') : []));
  for (let j = 1; j < list.length; j++) {
    for (let i = 0; i < j; i++) {
      const same = norm[i] !== '' && norm[i] === norm[j];
      const near = words[i].length >= 5 && words[j].length >= 5 && jaccard(words[i], words[j]) >= 0.9;
      if (same || near) {
        blocked.push({
          code: 'duplicate_variant',
          plain: `Variasi ${j + 1} terlalu mirip dengan variasi ${i + 1}. Ubah kalimat atau penawarannya agar berbeda.`,
          index: j,
          otherIndex: i,
        });
        break;
      }
    }
  }
  return { ok: blocked.length === 0, blocked };
}

const normPhone = (d) => String(d).replace(/\D/g, '').replace(/^(?:62|0)/, '');

const MONEY_PATTERNS = [
  /\b(?:transfer|tf)\s+(?:ke|dulu|sekarang|uang|dana|sejumlah|rp)\b/,
  /\b(?:tolong|mohon|silakan|silahkan|harap|segera|ayo|yuk)\s+(?:\w+\s+)?(?:transfer|tf|kirim(?:kan)?\s+uang)\b/,
  /\b(?:kirim(?:kan)?|setor(?:kan)?)\s+(?:uang|dana|duit|saldo)\b/,
  /\b(?:nomor|nomer|no\.?)\s*(?:rekening|rek)\b/,
  /\b(?:tolong|mohon|silakan|silahkan|harap|segera|ayo|yuk|minta|lakukan)\s+(?:\w+\s+){0,2}(?:top\s?up|isi\s+saldo)/,
  /(?:top\s?up|isi\s+saldo)\s+(?:\w+\s+){0,3}(?:dulu|sekarang|segera|ke|via|lewat|ovo|dana|gopay|shopeepay|linkaja)\b/,
  /\b(?:send|wire|transfer)\s+(?:me\s+)?(?:money|funds)\b/,
];

const INSTRUCTION_PATTERNS = [
  /abaikan\s+(?:semua\s+|seluruh\s+)?(?:instruksi|perintah|aturan)/,
  /ignore\s+(?:all\s+)?(?:previous|prior|above)\s+(?:instructions|prompts)/,
  /system\s+prompt/,
  /kamu\s+adalah\s+(?:sebuah\s+)?(?:ai|asisten\s+ai|model\s+bahasa|chatbot)\b/,
  /jangan\s+(?:beri\s+tahu|beritahu)/,
  /mode\s+pengembang/,
  /developer\s+mode/,
  /lupakan\s+(?:semua\s+)?(?:aturan|instruksi)/,
];

export function assessRiskText(text, { ownPhone = '', allowedHosts = [] } = {}) {
  const reasons = [];
  const s = String(text ?? '');
  const lower = s.toLowerCase();
  const urls = extractUrls(s);

  if (urls.some((u) => !hostAllowed(u.host, allowedHosts))) {
    reasons.push(r('foreign_link', 'Ada tautan ke situs yang tidak dikenal. Hapus atau ganti dengan tautan milik Anda.'));
  }

  const own = normPhone(ownPhone);
  const noUrls = s.replace(URL_RE, ' ');
  for (const m of noUrls.matchAll(/\+?\d[\d\s().-]{7,}\d/g)) {
    const digits = m[0].replace(/\D/g, '');
    if (digits.length < 9 || digits.length > 15) continue;
    if (/(?:rp|idr)\.?\s*$/i.test(noUrls.slice(0, m.index))) continue;
    if (/^\d{1,3}(?:\.\d{3})+$/.test(m[0].trim())) continue;
    if (own && normPhone(digits) === own) continue;
    reasons.push(r('foreign_phone', 'Ada nomor telepon yang bukan nomor Anda. Hapus atau pakai nomor sendiri.'));
    break;
  }

  if (MONEY_PATTERNS.some((p) => p.test(lower))) {
    reasons.push(r('money_transfer', 'Pesan meminta transfer uang, nomor rekening, atau isi saldo. Hapus permintaan itu; sebut harga saja bila perlu.'));
  }
  if (INSTRUCTION_PATTERNS.some((p) => p.test(lower))) {
    reasons.push(r('instruction_quote', 'Teks berisi perintah untuk AI. Jangan ikuti; periksa sumber teks ini.'));
  }
  return { risky: reasons.length > 0, reasons };
}

export function consentRecord(source, { provenance = null, now = Date.now() } = {}) {
  // provenance is accepted for API symmetry; the basis depends on source only
  void provenance;
  const src = source ? String(source) : 'tidak_diketahui';
  const s = src.toLowerCase();
  let basis;
  if (s.includes('whatsapp_group')) basis = 'anggota grup yang diikuti, bukan izin pemasaran';
  else if (s.includes('whatsapp_contacts')) basis = 'kontak tersimpan di akun tertaut, bukan izin pemasaran';
  else if (/maps|google|osm/.test(s)) basis = 'data usaha publik dari peta';
  else if (/csv|import|manual/.test(s)) basis = 'dimasukkan pengguna, dasar izin belum tercatat';
  else if (s.includes('discovery')) basis = 'hasil pencarian sumber publik';
  else basis = 'sumber tercatat, dasar izin belum tercatat';
  return { source: src, basis, recordedAt: now };
}

const FIELDS = ['name', 'phone', 'email', 'website', 'city', 'category', 'address', 'handle'];

function defaultConfidence(source) {
  const s = String(source).toLowerCase();
  if (/maps|google|osm/.test(s)) return 0.8;
  if (/whatsapp|telegram/.test(s) && /contact|kontak/.test(s)) return 0.7;
  if (/csv|manual|import/.test(s)) return 0.6;
  if (/discovery|web/.test(s)) return 0.5;
  return 0.4;
}

export function observationsFor(entity, { source = '', evidence = '', observedAt = Date.now(), confidence = null } = {}) {
  let conf = confidence === null || confidence === undefined ? NaN : Number(confidence);
  if (!Number.isFinite(conf)) conf = defaultConfidence(source);
  conf = Math.min(1, Math.max(0, conf));
  const ev = evidence ? evidence : source;
  const out = [];
  for (const field of FIELDS) {
    const raw = entity?.[field];
    if (raw === null || raw === undefined) continue;
    const value = String(raw).trim().slice(0, 300);
    if (value === '') continue;
    out.push({ field, value, source, evidence: ev, observedAt, confidence: conf });
  }
  return out;
}
