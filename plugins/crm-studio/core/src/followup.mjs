// Follow-up dan pembayaran: pengaturan umum (Setting) ditimpa override
// per project plan. Modul murni, tanpa I/O. Kosong pada override berarti
// ikut umum. Berhenti saat balas, opt-out, atau sudah bayar adalah
// invarian, tidak bisa diatur.

export const TASK_DUE_CLASSES = Object.freeze(["tunda", "minat", "tanya_harga", "jadwal", "tidak_jelas"]);

export const DEFAULT_FOLLOWUP = Object.freeze({
  silenceEnabled: true,
  silenceDays: Object.freeze([3, 7, 14]),
  silenceMax: 3,
  taskDueHours: Object.freeze({ tunda: 24 * 14, minat: 4, tanya_harga: 4, jadwal: 8, tidak_jelas: 24 }),
  payment: Object.freeze({ price: "", methods: "", account: "", qris: "" }),
  afterPay: Object.freeze({ thanksDays: 1, usageDays: 7, renewBeforeDays: 3, cycleDays: 30 }),
});

const SHORTENERS = new Set(["bit.ly", "tinyurl.com", "t.co", "rb.gy", "cutt.ly", "is.gd", "ow.ly", "s.id"]);

export function followupError(plainMessage) {
  return Object.assign(new Error("followup_invalid"), { plainMessage });
}

const isBlank = (value) => value == null || value === "" || (Array.isArray(value) && value.length === 0);

function intIn(value, min, max, plain) {
  const number = Number(value);
  if (!Number.isInteger(number) || number < min || number > max) throw followupError(plain);
  return number;
}

function cleanText(value, max, plain) {
  const text = String(value ?? "").replaceAll("\u0000", "").trim();
  if (text.length > max) throw followupError(plain);
  return text;
}

/**
 * partial=false: pengaturan umum lengkap, field kosong memakai bawaan.
 * partial=true: override project, hanya field terisi yang disimpan.
 */
export function normalizeFollowup(input = {}, { partial = false } = {}) {
  const source = input && typeof input === "object" && !Array.isArray(input) ? input : {};
  const out = partial ? {} : structuredClone(DEFAULT_FOLLOWUP);

  if (!isBlank(source.silenceEnabled)) {
    if (typeof source.silenceEnabled !== "boolean")
      throw followupError("Pilihan sapa ulang yang diam harus ya atau tidak.");
    out.silenceEnabled = source.silenceEnabled;
  }
  if (!isBlank(source.silenceDays)) {
    const raw = Array.isArray(source.silenceDays)
      ? source.silenceDays
      : String(source.silenceDays).split(/[,\s]+/).filter(Boolean);
    if (raw.length > 5) throw followupError("Jadwal sapa ulang maksimal 5 kali. Kurangi harinya.");
    const days = raw.map((day) =>
      intIn(day, 1, 90, "Hari sapa ulang harus angka 1 sampai 90, misalnya 3, 7, 14."),
    );
    const sorted = [...new Set(days)].sort((a, b) => a - b);
    if (sorted.length !== days.length)
      throw followupError("Hari sapa ulang tidak boleh dobel. Tulis tiap hari sekali saja.");
    out.silenceDays = sorted;
  }
  if (!isBlank(source.silenceMax))
    out.silenceMax = intIn(source.silenceMax, 0, 5, "Maksimal sapa ulang harus angka 0 sampai 5.");

  const dueSource = source.taskDueHours && typeof source.taskDueHours === "object" ? source.taskDueHours : {};
  for (const key of Object.keys(dueSource)) {
    if (!TASK_DUE_CLASSES.includes(key))
      throw followupError("Ada tenggat tugas untuk jenis balasan yang tidak dikenal.");
  }
  const due = {};
  for (const klass of TASK_DUE_CLASSES) {
    if (!isBlank(dueSource[klass]))
      due[klass] = intIn(dueSource[klass], 1, 720, "Tenggat tugas harus angka jam 1 sampai 720.");
  }
  if (partial) {
    if (Object.keys(due).length) out.taskDueHours = due;
  } else out.taskDueHours = { ...DEFAULT_FOLLOWUP.taskDueHours, ...due };

  const paySource = source.payment && typeof source.payment === "object" ? source.payment : {};
  const payment = {};
  if (!isBlank(paySource.price))
    payment.price = cleanText(paySource.price, 120, "Harga terlalu panjang. Tulis singkat, misalnya Rp600.000 per tahun.");
  if (!isBlank(paySource.methods))
    payment.methods = cleanText(paySource.methods, 200, "Metode pembayaran terlalu panjang. Tulis singkat saja.");
  if (!isBlank(paySource.account))
    payment.account = cleanText(paySource.account, 200, "Rekening terlalu panjang. Tulis bank, nomor, dan nama pemilik saja.");
  if (!isBlank(paySource.qris)) {
    const qris = cleanText(paySource.qris, 300, "QRIS terlalu panjang. Tulis teks atau link QRIS resmi saja.");
    if (/^https?:\/\//i.test(qris)) {
      let url = null;
      try {
        url = new URL(qris);
      } catch {
        url = null;
      }
      if (!url || url.protocol !== "https:" || url.username || url.password || SHORTENERS.has(url.hostname.replace(/^www\./, "")))
        throw followupError("Link QRIS harus alamat https resmi yang jelas, bukan pemendek tautan.");
    }
    payment.qris = qris;
  }
  if (partial) {
    if (Object.keys(payment).length) out.payment = payment;
  } else out.payment = { ...DEFAULT_FOLLOWUP.payment, ...payment };

  const afterSource = source.afterPay && typeof source.afterPay === "object" ? source.afterPay : {};
  const afterPay = {};
  const afterRules = [
    ["thanksDays", 0, 30, "Pengingat terima kasih harus 0 sampai 30 hari. Angka 0 berarti mati."],
    ["usageDays", 0, 90, "Pengingat cek pemakaian harus 0 sampai 90 hari. Angka 0 berarti mati."],
    ["renewBeforeDays", 0, 60, "Pengingat perpanjangan harus 0 sampai 60 hari sebelum jatuh tempo. Angka 0 berarti mati."],
    ["cycleDays", 1, 730, "Hari siklus harus angka 1 sampai 730."],
  ];
  for (const [key, min, max, plain] of afterRules) {
    if (!isBlank(afterSource[key])) afterPay[key] = intIn(afterSource[key], min, max, plain);
  }
  if (partial) {
    if (Object.keys(afterPay).length) out.afterPay = afterPay;
  } else out.afterPay = { ...DEFAULT_FOLLOWUP.afterPay, ...afterPay };

  const cycleDays = out.afterPay?.cycleDays;
  const renewBeforeDays = out.afterPay?.renewBeforeDays;
  if ((!partial || (cycleDays != null && renewBeforeDays != null)) && renewBeforeDays >= cycleDays)
    throw followupError("Pengingat perpanjangan harus lebih kecil dari hari siklus. Perbesar hari siklusnya.");
  return out;
}

/** Umum ditimpa override project per daun. Array dan teks diganti utuh. */
export function resolveFollowup(general, override) {
  const base = normalizeFollowup(general ?? {});
  const over = normalizeFollowup(override ?? {}, { partial: true });
  return assertCycle({
    silenceEnabled: over.silenceEnabled ?? base.silenceEnabled,
    silenceDays: over.silenceDays ?? base.silenceDays,
    silenceMax: over.silenceMax ?? base.silenceMax,
    taskDueHours: { ...base.taskDueHours, ...(over.taskDueHours ?? {}) },
    payment: { ...base.payment, ...(over.payment ?? {}) },
    afterPay: { ...base.afterPay, ...(over.afterPay ?? {}) },
  });
}

function assertCycle(cfg) {
  if (cfg.afterPay.renewBeforeDays >= cfg.afterPay.cycleDays)
    throw followupError("Pengingat perpanjangan harus lebih kecil dari hari siklus. Perbesar hari siklusnya.");
  return cfg;
}

const PAYMENT_STRONG = [
  "cara bayar",
  "bayarnya gimana",
  "bayarnya bagaimana",
  "bayar gimana",
  "bayar bagaimana",
  "bayar ke mana",
  "bayar kemana",
  "nomor rekening",
  "no rekening",
  "no rek",
  "rekeningnya",
  "metode pembayaran",
  "cara pembayaran",
  "link pembayaran",
  "mau bayar",
  "siap bayar",
  "bisa transfer",
  "transfer ke mana",
  "transfer kemana",
  "qris",
];
const PAID_CLAIM = ["sudah bayar", "sudah transfer", "sudah lunas", "telah bayar", "baru bayar", "baru transfer"];
const PAYMENT_NEGATIVE = ["belum mau bayar", "tidak mau bayar", "nggak mau bayar", "tidak jadi", "jangan dulu"];

/** Deteksi prospek bertanya cara bayar. Klaim sudah bayar bukan tanya bayar. */
export function detectPaymentAsk(value) {
  const text = ` ${String(value ?? "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}? ]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()} `;
  if (PAID_CLAIM.some((phrase) => text.includes(` ${phrase}`))) return { ask: false, claimsPaid: true };
  if (PAYMENT_NEGATIVE.some((phrase) => text.includes(phrase))) return { ask: false, claimsPaid: false };
  if (PAYMENT_STRONG.some((phrase) => text.includes(phrase))) return { ask: true, claimsPaid: false };
  const weak = /\b(bayar|transfer|pembayaran|cicilan|dp)\b/.test(text);
  const asking = text.includes("?") || /\b(gimana|bagaimana|berapa|bisa|apa|kemana|ke mana)\b/.test(text);
  return { ask: weak && asking, claimsPaid: false };
}

export function paymentInfoReady(cfg) {
  const payment = cfg?.payment ?? {};
  return Boolean(payment.price || payment.methods || payment.account || payment.qris);
}

/** Teks resmi info pembayaran dari setting. Hanya baris terisi yang tampil. */
export function buildPaymentText(cfg, leadName = "") {
  const payment = cfg?.payment ?? {};
  const name = String(leadName ?? "").trim();
  const lines = [name ? `Halo ${name}, terima kasih. Berikut info pembayaran resminya:` : "Terima kasih. Berikut info pembayaran resminya:"];
  if (payment.price) lines.push(`Harga: ${payment.price}`);
  if (payment.methods) lines.push(`Metode: ${payment.methods}`);
  if (payment.account) lines.push(`Rekening: ${payment.account}`);
  if (payment.qris) lines.push(`QRIS: ${payment.qris}`);
  lines.push("Sesudah membayar, kabari kami di sini ya, nanti kami catat dan bantu langkah berikutnya.");
  return lines.join("\n");
}

export function buildThanksText(leadName = "") {
  const name = String(leadName ?? "").trim();
  return name
    ? `Halo ${name}, terima kasih, pembayaran Anda sudah kami catat. Kami bantu sampai layanan berjalan. Bila ada kendala, kabari kami di sini ya.`
    : "Terima kasih, pembayaran Anda sudah kami catat. Kami bantu sampai layanan berjalan. Bila ada kendala, kabari kami di sini ya.";
}

/** Jadwal pengingat sesudah bayar. dueInDays relatif dari tanggal bayar. */
export function afterPaySchedule(cfg) {
  const after = cfg?.afterPay ?? DEFAULT_FOLLOWUP.afterPay;
  const rows = [];
  if (after.thanksDays > 0)
    rows.push({ kind: "thanks", title: "Kirim ucapan terima kasih sesudah bayar", dueInDays: after.thanksDays });
  if (after.usageDays > 0 && after.usageDays < after.cycleDays)
    rows.push({ kind: "usage", title: "Cek pemakaian sesudah bayar", dueInDays: after.usageDays });
  if (after.renewBeforeDays > 0)
    rows.push({
      kind: "renewal",
      title: "Ingatkan perpanjangan sebelum jatuh tempo",
      dueInDays: after.cycleDays - after.renewBeforeDays,
    });
  return rows;
}
