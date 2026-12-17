// OpenStreetMap fallback for natural-language place searches. Nominatim is
// used once to geocode the area named by the user; business rows come from
// Overpass. Attribution is carried in every row provenance.
const CATEGORIES = [
  {
    terms: ["kedai kopi", "coffee shop", "warung kopi", "kafe", "cafe", "kopi"],
    selectors: [["amenity", "cafe"]],
    label: "cafe",
  },
  {
    terms: ["rumah makan", "restoran", "restaurant", "resto"],
    selectors: [["amenity", "restaurant"]],
    label: "restoran",
  },
  { terms: ["makanan cepat saji", "fast food"], selectors: [["amenity", "fast_food"]], label: "fast food" },
  { terms: ["toko roti", "bakery"], selectors: [["shop", "bakery"]], label: "bakery" },
  { terms: ["apotek", "pharmacy"], selectors: [["amenity", "pharmacy"]], label: "apotek" },
  {
    terms: ["klinik", "clinic"],
    selectors: [
      ["amenity", "clinic"],
      ["healthcare", "clinic"],
    ],
    label: "klinik",
  },
  { terms: ["rumah sakit", "hospital"], selectors: [["amenity", "hospital"]], label: "rumah sakit" },
  { terms: ["hotel", "penginapan"], selectors: [["tourism", "hotel"]], label: "hotel" },
  {
    terms: ["salon", "barbershop", "barber"],
    selectors: [
      ["shop", "hairdresser"],
      ["shop", "beauty"],
    ],
    label: "salon",
  },
  { terms: ["bengkel"], selectors: [["shop", "car_repair"]], label: "bengkel" },
  { terms: ["laundry"], selectors: [["shop", "laundry"]], label: "laundry" },
  { terms: ["gym", "fitness"], selectors: [["leisure", "fitness_centre"]], label: "gym" },
  { terms: ["sekolah", "school"], selectors: [["amenity", "school"]], label: "sekolah" },
  { terms: ["kantor", "office"], selectors: [["office", null]], label: "kantor" },
  { terms: ["toko", "shop", "store"], selectors: [["shop", null]], label: "toko" },
];
const CONNECTORS = /\b(daerah|di|dekat|sekitar|area|wilayah|kecamatan|kelurahan|yang|dengan|nomor|whatsapp|aktif)\b/g;
let nominatimChain = Promise.resolve();
let lastNominatimAt = 0;
let overpassChain = Promise.resolve();
let lastOverpassAt = 0;
const geocodeCache = new Map();

function plain(code, message) {
  return Object.assign(new Error(code), { plainMessage: message });
}
function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
function normalize(text) {
  return String(text ?? "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
export function parseOsmQuery(query, city = "") {
  const text = normalize(query);
  let best = null;
  for (const category of CATEGORIES) {
    for (const term of category.terms) {
      const at = ` ${text} `.indexOf(` ${term} `);
      if (at >= 0 && (!best || term.length > best.term.length)) best = { category, term, at: Math.max(0, at - 1) };
    }
  }
  if (!best)
    throw plain(
      "osm_category_unknown",
      "Kategori belum dikenali. Tulis misalnya cafe, restoran, klinik, apotek, hotel, salon, bengkel, laundry, atau gym, lalu nama daerah dan kota.",
    );
  let location = `${text.slice(0, best.at)} ${text.slice(best.at + best.term.length)}`
    .replace(CONNECTORS, " ")
    .replace(/\s+/g, " ")
    .trim();
  const extra = normalize(city);
  if (extra && !location.includes(extra)) location = `${location} ${extra}`.trim();
  if (!location)
    throw plain(
      "osm_location_missing",
      "Nama daerah atau kota belum ada. Tulis misalnya cafe daerah Ketintang Surabaya.",
    );
  return { category: best.category.label, selectors: best.category.selectors, location };
}
async function serialized(kind, task) {
  if (kind === "nominatim") {
    const run = nominatimChain.then(async () => {
      const wait = Math.max(0, 1100 - (Date.now() - lastNominatimAt));
      if (wait) await sleep(wait);
      try {
        return await task();
      } finally {
        lastNominatimAt = Date.now();
      }
    });
    nominatimChain = run.catch(() => {});
    return run;
  }
  const run = overpassChain.then(async () => {
    const wait = Math.max(0, 2000 - (Date.now() - lastOverpassAt));
    if (wait) await sleep(wait);
    try {
      return await task();
    } finally {
      lastOverpassAt = Date.now();
    }
  });
  overpassChain = run.catch(() => {});
  return run;
}
async function readJson(response, label) {
  const text = await response.text();
  if (text.length > 10_000_000)
    throw plain("osm_response_large", `${label} memberi data terlalu besar. Persempit daerah lalu coba lagi.`);
  try {
    return JSON.parse(text);
  } catch {
    throw plain("osm_bad_response", `${label} memberi jawaban yang tidak terbaca. Coba lagi sebentar.`);
  }
}
function headers() {
  return { "user-agent": "CRM-Studio/0.2 (+https://github.com/PatriaAWijaya/Binder)", accept: "application/json" };
}
export async function searchOpenStreetMap(query, { city = "", fetchImpl = fetch, now = () => Date.now() } = {}) {
  const parsed = parseOsmQuery(query, city);
  const cacheKey = parsed.location;
  let place = geocodeCache.get(cacheKey);
  if (!place || place.expiresAt < now()) {
    const url = new URL("https://nominatim.openstreetmap.org/search");
    url.searchParams.set("q", `${parsed.location}, Indonesia`);
    url.searchParams.set("format", "jsonv2");
    url.searchParams.set("limit", "5");
    url.searchParams.set("addressdetails", "1");
    url.searchParams.set("countrycodes", "id");
    url.searchParams.set("accept-language", "id");
    const response = await serialized("nominatim", () =>
      fetchImpl(url, { headers: headers(), signal: AbortSignal.timeout(10000) }),
    ).catch(() => {
      throw plain("osm_unreachable", "OpenStreetMap belum bisa dihubungi. Periksa internet lalu coba lagi.");
    });
    if (!response.ok)
      throw plain(
        "osm_geocode_failed",
        `OpenStreetMap menolak pencarian daerah (${response.status}). Coba lagi beberapa menit.`,
      );
    const results = await readJson(response, "OpenStreetMap");
    const preferred = ["suburb", "neighbourhood", "village", "town", "city", "administrative"];
    place = (Array.isArray(results) ? results : []).sort(
      (a, b) =>
        (preferred.indexOf(a.type) < 0 ? 99 : preferred.indexOf(a.type)) -
        (preferred.indexOf(b.type) < 0 ? 99 : preferred.indexOf(b.type)),
    )[0];
    if (!place)
      throw plain(
        "osm_location_not_found",
        `Daerah ${parsed.location} tidak ditemukan di OpenStreetMap. Periksa ejaan daerah dan kota.`,
      );
    place = { ...place, expiresAt: now() + 30 * 86400000 };
    geocodeCache.set(cacheKey, place);
  }
  const lat = Number(place.lat),
    lon = Number(place.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon))
    throw plain(
      "osm_location_invalid",
      "Koordinat daerah dari OpenStreetMap tidak valid. Coba nama daerah yang lebih spesifik.",
    );
  let radius = 2500;
  const bbox = (place.boundingbox ?? []).map(Number);
  if (bbox.length === 4 && bbox.every(Number.isFinite)) {
    const height = Math.abs(bbox[1] - bbox[0]) * 111320;
    const width = Math.abs(bbox[3] - bbox[2]) * 111320 * Math.cos((lat * Math.PI) / 180);
    radius = Math.round(Math.min(3500, Math.max(1200, Math.hypot(width, height) / 2)));
  }
  const selectors = parsed.selectors
    .map(([key, value]) => `nwr["${key}"${value ? `="${value}"` : ""}]["name"](around:${radius},${lat},${lon});`)
    .join("\n");
  const ql = `[out:json][timeout:25][maxsize:10485760];\n(\n${selectors}\n);\nout center tags 100;`;
  const endpoints = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
    "https://overpass.private.coffee/api/interpreter",
  ];
  let response = null;
  let lastStatus = 0;
  for (const endpoint of endpoints) {
    try {
      response = await serialized("overpass", () =>
        fetchImpl(endpoint, {
          method: "POST",
          headers: { ...headers(), "content-type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({ data: ql }),
          signal: AbortSignal.timeout(35000),
        }),
      );
    } catch {
      response = null;
      continue;
    }
    if (response.ok) break;
    lastStatus = response.status;
    if (![429, 502, 503, 504].includes(response.status)) break;
    response = null;
  }
  if (!response?.ok)
    throw plain(
      "osm_overpass_failed",
      lastStatus === 429 || lastStatus === 504
        ? "Sumber data peta sedang sibuk. Tunggu beberapa menit lalu tekan Scrape lagi."
        : lastStatus
          ? `Sumber data peta menolak pencarian (${lastStatus}). Coba lagi beberapa menit.`
          : "OpenStreetMap belum bisa dihubungi. Periksa internet lalu coba lagi.",
    );
  const body = await readJson(response, "OpenStreetMap");
  if (body.remark && /timeout|error/i.test(body.remark) && !body.elements?.length)
    throw plain("osm_overpass_timeout", "Pencarian peta kehabisan waktu. Persempit daerah lalu coba lagi.");
  const cityName = place.address?.city || place.address?.town || place.address?.county || "";
  const rows = [];
  for (const element of body.elements ?? []) {
    const tags = element.tags ?? {};
    const name = tags.name || tags["name:id"] || tags.brand || tags.operator || "";
    if (!name) continue;
    const elat = Number(element.lat ?? element.center?.lat),
      elon = Number(element.lon ?? element.center?.lon);
    const address =
      tags["addr:full"] ||
      [tags["addr:housenumber"], tags["addr:street"], tags["addr:suburb"], tags["addr:city"], tags["addr:postcode"]]
        .filter(Boolean)
        .join(", ");
    const phone = String(tags["contact:phone"] || tags.phone || tags["contact:mobile"] || tags.mobile || "")
      .split(";")[0]
      .trim();
    const website = tags["contact:website"] || tags.website || "";
    const email = tags["contact:email"] || tags.email || "";
    rows.push({
      name,
      phone,
      email,
      website,
      address,
      city: tags["addr:city"] || cityName || parsed.location,
      category: parsed.category,
      externalId: `osm:${element.type}/${element.id}`,
      latitude: Number.isFinite(elat) ? elat : null,
      longitude: Number.isFinite(elon) ? elon : null,
      score: Math.min(100, 35 + (phone ? 30 : 0) + (website ? 15 : 0) + (address ? 10 : 0) + (email ? 10 : 0)),
      provenance: {
        provider: "openstreetmap",
        externalId: `osm:${element.type}/${element.id}`,
        url: `https://www.openstreetmap.org/${element.type}/${element.id}`,
        attribution: "© OpenStreetMap contributors",
        licence: "ODbL",
        latitude: Number.isFinite(elat) ? elat : null,
        longitude: Number.isFinite(elon) ? elon : null,
        openingHours: tags.opening_hours || null,
        fetchedAt: now(),
      },
    });
  }
  rows.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
  return { rows: rows.slice(0, 100), parsed, placeName: place.display_name || parsed.location, radius };
}
