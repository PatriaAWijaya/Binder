import assert from "node:assert/strict";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { parseOsmQuery, searchOpenStreetMap } from "../src/osm.mjs";
import { CrmRuntime } from "../src/runtime.mjs";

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
