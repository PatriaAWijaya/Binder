import assert from "node:assert/strict";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { parseOsmQuery, searchOpenStreetMap } from "../src/osm.mjs";
import { CrmRuntime } from "../src/runtime.mjs";
import { appHtml } from "../src/ui.mjs";

function osmFetch(calls = [], failFirstOverpass = false) {
  return async (url, init = {}) => {
    calls.push({ url: String(url), init });
    if (String(url).includes("nominatim")) {
      return {
        ok: true,
        status: 200,
        text: async () =>
          JSON.stringify([
            {
              lat: "-7.31",
              lon: "112.72",
              type: "suburb",
              display_name: "Ketintang, Surabaya, Indonesia",
              boundingbox: ["-7.32", "-7.30", "112.71", "112.73"],
              address: { city: "Surabaya" },
            },
          ]),
      };
    }
    assert.match(String(init.body), /amenity.*cafe/);
    if (failFirstOverpass && String(url).includes("overpass-api.de"))
      return { ok: false, status: 502, text: async () => "Bad Gateway" };
    return {
      ok: true,
      status: 200,
      text: async () =>
        JSON.stringify({
          elements: [
            {
              type: "node",
              id: 1,
              lat: -7.31,
              lon: 112.72,
              tags: {
                name: "Cafe Sintetis Ketintang",
                "contact:phone": "081200001111",
                "addr:street": "Jalan Ketintang",
                "addr:city": "Surabaya",
              },
            },
            {
              type: "way",
              id: 2,
              center: { lat: -7.311, lon: 112.721 },
              tags: { name: "Kopi Tanpa Telepon", website: "https://example.com" },
            },
          ],
        }),
    };
  };
}

async function approveProject(runtime) {
  const created = await runtime.createProject();
  await runtime.approveProject(created.activeProjectId, { agree: true });
}

test("natural Maps query parses category and area", () => {
  assert.deepEqual(parseOsmQuery("cafe daerah ketintang, surabaya"), {
    category: "cafe",
    selectors: [["amenity", "cafe"]],
    location: "ketintang surabaya",
  });
  assert.equal(parseOsmQuery("kedai kopi dekat Ketintang Surabaya").category, "cafe");
  assert.throws(() => parseOsmQuery("sesuatu di Surabaya"), /osm_category_unknown/);
});

test("OSM fallback returns attributed rows", async () => {
  const calls = [];
  const result = await searchOpenStreetMap("cafe daerah ketintang surabaya", {
    fetchImpl: osmFetch(calls),
    now: () => 123,
  });
  assert.equal(result.rows.length, 2);
  assert.equal(result.rows[0].provenance.attribution, "© OpenStreetMap contributors");
  assert.equal(calls.length, 2);
});

test("force checkboxes do not block Maps query, leads dedupe", async () => {
  const dir = await mkdtemp(join(tmpdir(), "crm-osm-"));
  const runtime = await CrmRuntime.load(dir, { fetchImpl: osmFetch(), now: () => 123456 });
  await approveProject(runtime);
  const first = await runtime.scrapeStart({
    sourceChannel: "maps",
    description: "cafe daerah ketintang, surabaya",
    query: "cafe daerah ketintang, surabaya",
    url: "cafe daerah ketintang, surabaya",
    force: true,
    riskAck: true,
  });
  assert.equal(first.state, "done");
  assert.equal(first.found, 2);
  assert.equal(first.added, 2);
  assert.match(first.reason, /OpenStreetMap/);
  assert.equal(runtime.data.leads.filter((lead) => lead.stage === "cold").length, 2);
  const second = await runtime.scrapeStart({
    sourceChannel: "maps",
    query: "cafe daerah ketintang surabaya",
    force: true,
    riskAck: true,
  });
  assert.equal(second.added, 0);
  assert.equal(second.duplicates, 2);
});

test("OSM mirror fallback after Overpass 502", async () => {
  const calls = [];
  const result = await searchOpenStreetMap("cafe daerah ketintang surabaya", {
    fetchImpl: osmFetch(calls, true),
    now: () => 456,
  });
  assert.equal(result.rows.length, 2);
  assert.equal(calls.filter((call) => call.url.includes("overpass")).length, 2);
  assert.match(calls.at(-1).url, /overpass\.kumi\.systems/);
});

function jsonResponse(body, status = 200) {
  return { ok: status >= 200 && status < 300, status, text: async () => JSON.stringify(body) };
}
function overpassOk() {
  return jsonResponse({
    elements: [
      {
        type: "node",
        id: 7,
        lat: -7.31,
        lon: 112.72,
        tags: { name: "Cafe Mirror Berikut", "contact:phone": "081200002222" },
      },
    ],
  });
}
function photonFeature(id, name, lat = -7.31, lon = 112.72) {
  return {
    type: "Feature",
    geometry: { type: "Point", coordinates: [lon, lat] },
    properties: { osm_type: "node", osm_id: id, name, street: "Jalan Ketintang", city: "Surabaya", type: "house" },
  };
}

test("Overpass HTML 200 continues to next mirror", async () => {
  const calls = [];
  const fetchImpl = async (url, init = {}) => {
    calls.push(String(url));
    if (String(url).includes("overpass-api.de"))
      return { ok: true, status: 200, text: async () => "<html><body>error</body></html>" };
    return overpassOk();
  };
  const result = await searchOpenStreetMap("cafe daerah ketintang surabaya", {
    fetchImpl,
    now: () => 1_000_000,
    photonDelayMs: 0,
  });
  assert.equal(result.source, "overpass");
  assert.equal(result.rows[0].name, "Cafe Mirror Berikut");
  assert.equal(calls.filter((url) => url.includes("overpass")).length, 2);
});

test("Overpass remark timeout without elements continues to next mirror", async () => {
  const fetchImpl = async (url) => {
    if (String(url).includes("overpass-api.de"))
      return jsonResponse({ remark: "runtime error: Query timed out", elements: [] });
    return overpassOk();
  };
  const result = await searchOpenStreetMap("cafe daerah ketintang surabaya", {
    fetchImpl,
    now: () => 2_000_000,
    photonDelayMs: 0,
  });
  assert.equal(result.source, "overpass");
  assert.equal(result.rows.length, 1);
});

test("all Overpass mirrors fail then Photon rows enter deduped", async () => {
  const photonUrls = [];
  const fetchImpl = async (url) => {
    const text = String(url);
    if (text.includes("overpass-api.de")) return jsonResponse({}, 502);
    if (text.includes("overpass.kumi")) return { ok: true, status: 200, text: async () => "<html>error</html>" };
    if (text.includes("overpass.private")) throw new Error("network down");
    if (text.includes("photon.komoot.io")) {
      photonUrls.push(new URL(text));
      const q = new URL(text).searchParams.get("q");
      if (q === "cafe")
        return jsonResponse({
          features: [
            photonFeature(11, "Cafe Photon Satu"),
            photonFeature(11, "Cafe Photon Satu"),
            photonFeature(12, "Cafe Terlalu Jauh", -7.5, 112.9),
          ],
        });
      if (q === "kopi") return jsonResponse({ features: [photonFeature(13, "Kopi Photon Dua", -7.311, 112.721)] });
      return jsonResponse({ features: [] });
    }
    throw new Error(`unexpected ${text}`);
  };
  const result = await searchOpenStreetMap("cafe daerah ketintang surabaya", {
    fetchImpl,
    now: () => 3_000_000,
    photonDelayMs: 0,
  });
  assert.equal(result.source, "photon");
  assert.deepEqual(result.rows.map((row) => row.name).sort(), ["Cafe Photon Satu", "Kopi Photon Dua"]);
  assert.equal(result.rows[0].provenance.provider, "photon");
  assert.equal(result.rows[0].provenance.source, "openstreetmap");
  assert.equal(result.rows[0].provenance.attribution, "© OpenStreetMap contributors");
  assert.match(result.rows[0].externalId, /^osm:node\/1[13]$/);
  assert.equal(photonUrls.length, 3);
  for (const url of photonUrls) {
    assert.equal(url.searchParams.get("lang"), null);
    assert.equal(url.searchParams.get("osm_tag"), "amenity:cafe");
    const bbox = url.searchParams.get("bbox").split(",").map(Number);
    assert.equal(bbox.length, 4);
    assert.ok(Math.abs(bbox[0] - 112.7019) < 0.001 && Math.abs(bbox[1] - -7.328) < 0.001);
    assert.ok(Math.abs(bbox[2] - 112.7381) < 0.001 && Math.abs(bbox[3] - -7.292) < 0.001);
  }
});

test("geocode landuse falls to Photon district extent", async () => {
  const calls = [];
  const fetchImpl = async (url, init = {}) => {
    const text = String(url);
    calls.push({ url: text, body: String(init.body ?? "") });
    if (text.includes("nominatim"))
      return jsonResponse([
        {
          lat: "-7.30",
          lon: "112.72",
          class: "landuse",
          type: "commercial",
          display_name: "Telkom, Wonokromo, Surabaya",
          boundingbox: ["-7.301", "-7.299", "112.719", "112.721"],
          address: { city: "Surabaya" },
        },
      ]);
    if (text.includes("photon.komoot.io")) {
      assert.equal(new URL(text).searchParams.get("lang"), null);
      return jsonResponse({
        features: [
          {
            type: "Feature",
            geometry: { type: "Point", coordinates: [112.725, -7.295] },
            properties: {
              osm_key: "place",
              osm_value: "suburb",
              type: "district",
              name: "Wonokromo",
              city: "Surabaya",
              extent: [112.71, -7.28, 112.74, -7.31],
            },
          },
        ],
      });
    }
    return overpassOk();
  };
  const result = await searchOpenStreetMap("cafe daerah wonokromo surabaya", {
    fetchImpl,
    now: () => 4_000_000,
    photonDelayMs: 0,
  });
  assert.equal(result.source, "overpass");
  assert.match(result.placeName, /Wonokromo/);
  const overpass = calls.find((call) => call.url.includes("overpass"));
  assert.match(decodeURIComponent(overpass.body), /around:2[0-9]{3},-7\.295,112\.725/);
});

test("final map error is plain busy without unreadable wording", async () => {
  const fetchImpl = async (url) => {
    if (String(url).includes("photon.komoot.io")) return jsonResponse({}, 500);
    return jsonResponse({}, 502);
  };
  await assert.rejects(
    searchOpenStreetMap("cafe daerah ketintang surabaya", {
      fetchImpl,
      now: () => 5_000_000,
      photonDelayMs: 0,
    }),
    (error) => {
      assert.match(error.plainMessage, /Sumber peta sedang sibuk/);
      assert.doesNotMatch(error.plainMessage, /tidak terbaca/);
      return true;
    },
  );
});

test("UI scrape preview saves selected leads only, idempotent, survives restart", async () => {
  const dir = await mkdtemp(join(tmpdir(), "crm-osm-preview-"));
  const runtime = await CrmRuntime.load(dir, { fetchImpl: osmFetch(), now: () => 6_000_000 });
  await approveProject(runtime);
  const before = runtime.data.leads.length;
  const job = await runtime.scrapeStart({
    sourceChannel: "maps",
    query: "cafe daerah ketintang surabaya",
    force: true,
    riskAck: true,
    preview: true,
  });
  assert.equal(job.state, "preview");
  assert.equal(job.found, 2);
  assert.equal(job.added, 0);
  assert.equal(runtime.data.leads.length, before);
  assert.equal(job.candidates.length, 2);
  const first = await runtime.scrapeSaveLeads(job.id, [job.candidates[0].id]);
  assert.equal(first.added, 1);
  assert.equal(runtime.data.leads.length, before + 1);
  const restarted = await CrmRuntime.load(dir, { fetchImpl: osmFetch(), now: () => 6_100_000 });
  const pending = restarted.scrapeStatus(job.id);
  assert.equal(pending.candidates.filter((c) => !c.saved).length, 1);
  const rest = await restarted.scrapeSaveLeads(job.id, null);
  assert.equal(rest.added, 1);
  assert.equal(rest.job.state, "saved");
  const again = await restarted.scrapeSaveLeads(job.id, null);
  assert.equal(again.alreadySaved, true);
  assert.equal(again.added, 0);
  assert.equal(restarted.data.leads.length, before + 2);
  assert.ok(restarted.data.audit.some((entry) => entry.event === "scrape_leads_saved"));
});

test("UI script parses and contains Simpan Leads", () => {
  const html = appHtml();
  for (const match of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) new Function(match[1]);
  assert.match(html, /Simpan Leads/);
  assert.match(html, /Hasil scrape/);
});
