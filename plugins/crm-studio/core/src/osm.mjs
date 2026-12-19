// OpenStreetMap fallback for natural-language place searches. Nominatim is
// used once to geocode the area named by the user, Photon geocodes when
// Nominatim returns a non-place centre, business rows come from Overpass
// mirrors, and Photon search is the last public fallback when every
// Overpass mirror fails. Attribution is carried in every row provenance.
const CATEGORIES = [
  {
    terms: ["kedai kopi", "coffee shop", "warung kopi", "kafe", "cafe", "kopi"],
    selectors: [["amenity", "cafe"]],
    label: "cafe",
    photonTerms: ["cafe", "kopi", "warkop"],
  },
  {
    terms: ["rumah makan", "restoran", "restaurant", "resto"],
    selectors: [["amenity", "restaurant"]],
    label: "restoran",
    photonTerms: ["restoran", "rumah makan", "resto"],
  },
  {
    terms: ["makanan cepat saji", "fast food"],
    selectors: [["amenity", "fast_food"]],
    label: "fast food",
    photonTerms: ["fast food"],
  },
  {
    terms: ["toko roti", "bakery"],
    selectors: [["shop", "bakery"]],
    label: "bakery",
    photonTerms: ["bakery", "toko roti"],
  },
  { terms: ["apotek", "pharmacy"], selectors: [["amenity", "pharmacy"]], label: "apotek", photonTerms: ["apotek"] },
  {
    terms: ["klinik", "clinic"],
    selectors: [
      ["amenity", "clinic"],
      ["healthcare", "clinic"],
    ],
    label: "klinik",
    photonTerms: ["klinik"],
  },
  {
    terms: ["rumah sakit", "hospital"],
    selectors: [["amenity", "hospital"]],
    label: "rumah sakit",
    photonTerms: ["rumah sakit"],
  },
  { terms: ["hotel", "penginapan"], selectors: [["tourism", "hotel"]], label: "hotel", photonTerms: ["hotel"] },
  {
    terms: ["salon", "barbershop", "barber"],
    selectors: [
      ["shop", "hairdresser"],
      ["shop", "beauty"],
    ],
    label: "salon",
    photonTerms: ["salon", "barber"],
  },
  { terms: ["bengkel"], selectors: [["shop", "car_repair"]], label: "bengkel", photonTerms: ["bengkel"] },
  { terms: ["laundry"], selectors: [["shop", "laundry"]], label: "laundry", photonTerms: ["laundry"] },
  {
    terms: ["gym", "fitness"],
    selectors: [["leisure", "fitness_centre"]],
    label: "gym",
    photonTerms: ["gym", "fitness"],
  },
  { terms: ["sekolah", "school"], selectors: [["amenity", "school"]], label: "sekolah", photonTerms: ["sekolah"] },
  { terms: ["kantor", "office"], selectors: [["office", null]], label: "kantor", photonTerms: ["kantor"] },
  { terms: ["toko", "shop", "store"], selectors: [["shop", null]], label: "toko", photonTerms: ["toko"] },
];
const CONNECTORS = /\b(daerah|di|dekat|sekitar|area|wilayah|kecamatan|kelurahan|yang|dengan|nomor|whatsapp|aktif)\b/g;
const OVERPASS_ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
];
const PLACE_TYPES = ["suburb", "neighbourhood", "village", "town", "city", "administrative", "district"];
const MIRROR_COOLDOWN_MS = 90_000;
let nominatimChain = Promise.resolve();
let lastNominatimAt = 0;
let overpassChain = Promise.resolve();
let lastOverpassAt = 0;
const geocodeCache = new Map();
const mirrorCooldownUntil = new Map();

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
function headers() {
  return { "user-agent": "CRM-Studio/0.2 (+https://github.com/PatriaAWijaya/Binder)", accept: "application/json" };
}
async function readJsonOrNull(response) {
  const text = await response.text();
  if (text.length > 10_000_000) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}
function isPlaceLike(result) {
  if (!result) return false;
  if (result.photonGeocode) return true;
  const klass = String(result.class ?? result.category ?? "");
  if (["landuse", "amenity", "building"].includes(klass)) return false;
  if (klass === "place" || klass === "boundary") return true;
  return PLACE_TYPES.includes(String(result.type ?? ""));
}
function photonPlace(feature) {
  const props = feature?.properties ?? {};
  const coords = feature?.geometry?.coordinates ?? [];
  const lon = Number(coords[0]);
  const lat = Number(coords[1]);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  const extent = (props.extent ?? []).map(Number);
  // Photon extent order is minLon, maxLat, maxLon, minLat. Store the
  // Nominatim boundingbox order minLat, maxLat, minLon, maxLon internally.
  const boundingbox =
    extent.length === 4 && extent.every(Number.isFinite) ? [extent[3], extent[1], extent[0], extent[2]] : [];
  const display = [props.name, props.city, props.state, props.country].filter(Boolean).join(", ");
  return {
    lat,
    lon,
    type: props.type ?? "",
    display_name: display || props.name || "",
    boundingbox,
    address: { city: props.city || "" },
    photonGeocode: true,
  };
}
async function photonGeocode(location, fetchImpl) {
  const url = new URL("https://photon.komoot.io/api/");
  url.searchParams.set("q", location);
  url.searchParams.set("limit", "10");
  const response = await fetchImpl(url, { headers: headers(), signal: AbortSignal.timeout(10000) });
  if (!response.ok) return null;
  const body = await readJsonOrNull(response);
  const features = Array.isArray(body?.features) ? body.features : [];
  const rank = (props) =>
    props?.type === "district" ? 0 : props?.type === "locality" ? 1 : props?.type === "city" ? 2 : 3;
  const candidates = features
    .filter((feature) => {
      const props = feature?.properties ?? {};
      return ["district", "city", "locality"].includes(props.type) || props.osm_key === "place";
    })
    .sort((a, b) => rank(a.properties) - rank(b.properties));
  for (const feature of candidates) {
    const place = photonPlace(feature);
    if (place) return place;
  }
  return null;
}
async function geocode(parsed, { fetchImpl, now }) {
  const cacheKey = parsed.location;
  const cached = geocodeCache.get(cacheKey);
  if (cached && cached.expiresAt >= now() && isPlaceLike(cached)) return cached;
  if (cached) geocodeCache.delete(cacheKey);
  let results = [];
  try {
    const url = new URL("https://nominatim.openstreetmap.org/search");
    url.searchParams.set("q", `${parsed.location}, Indonesia`);
    url.searchParams.set("format", "jsonv2");
    url.searchParams.set("limit", "5");
    url.searchParams.set("addressdetails", "1");
    url.searchParams.set("countrycodes", "id");
    url.searchParams.set("accept-language", "id");
    const response = await serialized("nominatim", () =>
      fetchImpl(url, { headers: headers(), signal: AbortSignal.timeout(10000) }),
    );
    if (response.ok) {
      const body = await readJsonOrNull(response);
      if (Array.isArray(body)) results = body;
    }
  } catch {
    results = [];
  }
  const preferred = PLACE_TYPES;
  const sorted = [...results].sort(
    (a, b) =>
      (preferred.indexOf(a.type) < 0 ? 99 : preferred.indexOf(a.type)) -
      (preferred.indexOf(b.type) < 0 ? 99 : preferred.indexOf(b.type)),
  );
  let place = sorted.find((result) => isPlaceLike(result)) ?? null;
  if (!place) {
    place = await photonGeocode(parsed.location, fetchImpl).catch(() => null);
  }
  if (!place) place = sorted[0] ?? null;
  if (!place)
    throw plain(
      "osm_location_not_found",
      `Daerah ${parsed.location} tidak ditemukan di OpenStreetMap. Periksa ejaan daerah dan kota.`,
    );
  place = { ...place, expiresAt: now() + 30 * 86400000 };
  if (isPlaceLike(place)) geocodeCache.set(cacheKey, place);
  return place;
}
function radiusFor(place, lat) {
  const bbox = (place.boundingbox ?? []).map(Number);
  if (bbox.length === 4 && bbox.every(Number.isFinite)) {
    const height = Math.abs(bbox[1] - bbox[0]) * 111320;
    const width = Math.abs(bbox[3] - bbox[2]) * 111320 * Math.cos((lat * Math.PI) / 180);
    return Math.round(Math.min(3500, Math.max(2000, Math.hypot(width, height) / 2 + 300)));
  }
  return 2500;
}
function haversineMeters(lat1, lon1, lat2, lon2) {
  const rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad;
  const dLon = (lon2 - lon1) * rad;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) ** 2;
  return 6371000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
async function photonSearch(parsed, place, lat, lon, radius, { fetchImpl, now, photonDelayMs }) {
  // Photon bbox is the search square around the area centre. The district
  // extent alone is too narrow and misses businesses at its edge. Photon
  // wants minLon, minLat, maxLon, maxLat.
  const dLat = radius / 111320;
  const dLon = radius / (111320 * Math.cos((lat * Math.PI) / 180));
  const bboxParam = `${lon - dLon},${lat - dLat},${lon + dLon},${lat + dLat}`;
  const cityName = place.address?.city || place.address?.town || place.address?.county || "";
  const seen = new Set();
  const rows = [];
  let anyOk = false;
  let first = true;
  for (const [key, value] of parsed.selectors) {
    const osmTag = value ? `${key}:${value}` : key;
    for (const term of CATEGORIES.find((c) => c.label === parsed.category)?.photonTerms ?? [parsed.category]) {
      if (!first && photonDelayMs > 0) await sleep(photonDelayMs);
      first = false;
      const url = new URL("https://photon.komoot.io/api/");
      url.searchParams.set("q", term);
      url.searchParams.set("bbox", bboxParam);
      url.searchParams.set("osm_tag", osmTag);
      url.searchParams.set("limit", "50");
      let body = null;
      try {
        const response = await fetchImpl(url, { headers: headers(), signal: AbortSignal.timeout(10000) });
        if (response.ok) body = await readJsonOrNull(response);
      } catch {
        body = null;
      }
      if (!body || !Array.isArray(body.features)) continue;
      anyOk = true;
      for (const feature of body.features) {
        const props = feature?.properties ?? {};
        const coords = feature?.geometry?.coordinates ?? [];
        const elon = Number(coords[0]);
        const elat = Number(coords[1]);
        const name = props.name || "";
        if (!name || !Number.isFinite(elat) || !Number.isFinite(elon)) continue;
        if (haversineMeters(lat, lon, elat, elon) > radius) continue;
        const osmType = props.osm_type || "node";
        const osmId = props.osm_id;
        const externalId = osmId != null ? `osm:${osmType}/${osmId}` : `osm:photon/${name}|${elat}|${elon}`;
        if (seen.has(externalId)) continue;
        seen.add(externalId);
        const address = [props.housenumber, props.street, props.district, props.city, props.postcode]
          .filter(Boolean)
          .join(", ");
        rows.push({
          name,
          phone: "",
          email: "",
          website: "",
          address,
          city: props.city || cityName || parsed.location,
          category: parsed.category,
          externalId,
          latitude: elat,
          longitude: elon,
          score: Math.max(1, Math.min(10, Math.round((20 + (address ? 10 : 0)) / 10))),
          provenance: {
            provider: "photon",
            source: "openstreetmap",
            externalId,
            url: osmId != null ? `https://www.openstreetmap.org/${osmType}/${osmId}` : "https://www.openstreetmap.org/",
            attribution: "© OpenStreetMap contributors",
            licence: "ODbL",
            latitude: elat,
            longitude: elon,
            openingHours: null,
            fetchedAt: now(),
          },
        });
      }
    }
  }
  return { rows, anyOk };
}
export async function searchOpenStreetMap(
  query,
  { city = "", fetchImpl = fetch, now = () => Date.now(), photonDelayMs = 1000 } = {},
) {
  const parsed = parseOsmQuery(query, city);
  const place = await geocode(parsed, { fetchImpl, now });
  const lat = Number(place.lat);
  const lon = Number(place.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon))
    throw plain(
      "osm_location_invalid",
      "Koordinat daerah dari OpenStreetMap tidak valid. Coba nama daerah yang lebih spesifik.",
    );
  const radius = radiusFor(place, lat);
  const selectors = parsed.selectors
    .map(([key, value]) => `nwr["${key}"${value ? `="${value}"` : ""}]["name"](around:${radius},${lat},${lon});`)
    .join("\n");
  const ql = `[out:json][timeout:12][maxsize:10485760];\n(\n${selectors}\n);\nout center tags 100;`;
  const deadline = Date.now() + 75_000;
  let body = null;
  for (const endpoint of OVERPASS_ENDPOINTS) {
    if ((mirrorCooldownUntil.get(endpoint) ?? 0) > now()) continue;
    const remaining = deadline - Date.now();
    if (remaining < 5000) break;
    let parsedBody = null;
    try {
      const response = await serialized("overpass", () =>
        fetchImpl(endpoint, {
          method: "POST",
          headers: { ...headers(), "content-type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({ data: ql }),
          signal: AbortSignal.timeout(Math.min(15000, remaining)),
        }),
      );
      if (response.ok) parsedBody = await readJsonOrNull(response);
    } catch {
      parsedBody = null;
    }
    const usable =
      parsedBody &&
      Array.isArray(parsedBody.elements) &&
      !(parsedBody.remark && /timeout|error/i.test(parsedBody.remark) && parsedBody.elements.length === 0);
    if (usable) {
      body = parsedBody;
      break;
    }
    mirrorCooldownUntil.set(endpoint, now() + MIRROR_COOLDOWN_MS);
  }
  const cityName = place.address?.city || place.address?.town || place.address?.county || "";
  if (!body) {
    const photon = await photonSearch(parsed, place, lat, lon, radius, { fetchImpl, now, photonDelayMs });
    if (!photon.anyOk) throw plain("osm_map_busy", "Sumber peta sedang sibuk. Coba lagi beberapa menit.");
    const rows = photon.rows.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
    return {
      rows: rows.slice(0, 100),
      parsed,
      placeName: place.display_name || parsed.location,
      radius,
      source: "photon",
    };
  }
  const rows = [];
  for (const element of body.elements ?? []) {
    const tags = element.tags ?? {};
    const name = tags.name || tags["name:id"] || tags.brand || tags.operator || "";
    if (!name) continue;
    const elat = Number(element.lat ?? element.center?.lat);
    const elon = Number(element.lon ?? element.center?.lon);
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
      score: Math.max(
        1,
        Math.min(
          10,
          Math.round((35 + (phone ? 30 : 0) + (website ? 15 : 0) + (address ? 10 : 0) + (email ? 10 : 0)) / 10),
        ),
      ),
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
  return {
    rows: rows.slice(0, 100),
    parsed,
    placeName: place.display_name || parsed.location,
    radius,
    source: "overpass",
  };
}
