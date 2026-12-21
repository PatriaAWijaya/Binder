import assert from "node:assert/strict";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { canonicalUrl, expandBriefQueries, extractIntentSignal, scoreIntent } from "../src/intent.mjs";
import { CrmRuntime } from "../src/runtime.mjs";

const now = Date.UTC(2026, 11, 21, 5, 0, 0);
const plan = {
  who: "pemilik restoran",
  area: "Surabaya",
  brief: "restoran butuh pelanggan baru promo kuliner",
  summary: { goal: "pelanggan baru", audience: "pemilik restoran", offer: "promo kuliner", limits: "" },
  targetResult: "100 pelanggan",
};

test("query expansion per channel, quora locked, canonical dedupe", () => {
  const out = expandBriefQueries(plan, ["web", "quora"]);
  const web = out.find((e) => e.channel === "web");
  assert.ok(web.queries.length >= 3);
  assert.match(web.queries[0].q, /Surabaya/);
  assert.equal(out.find((e) => e.channel === "quora").blocked, "quora_perlu_izin");
  assert.equal(canonicalUrl("https://www.Contoh.id/a/?utm_source=x&b=1#frag"), "https://contoh.id/a?b=1");
});

test("intent score 1-10 with reasons and evidence extraction", () => {
  const scored = scoreIntent({
    text: "butuh rekomendasi harga promo restoran Surabaya",
    query: "restoran Surabaya",
    area: "Surabaya",
    hasContact: true,
    now,
  });
  assert.ok(scored.score >= 7 && scored.score <= 10);
  assert.ok(scored.reasons.length >= 2);
  const signal = extractIntentSignal(
    '<title>Resto A</title><meta property="article:published_time" content="2026-12-20T00:00:00Z">Butuh promo? Hubungi halo@resto.id 081234567890',
    "https://resto.id/promo?utm_source=x",
    { query: "restoran Surabaya", area: "Surabaya", now },
  );
  assert.equal(signal.url, "https://resto.id/promo");
  assert.equal(signal.hasContact, true);
  assert.ok(signal.confidence > 0.5);
  assert.ok(signal.publishedAt);
});

test("crawler preview approval extraction cache signal lead quora", async () => {
  const dir = await mkdtemp(join(tmpdir(), "crm-intent-"));
  let pageFetches = 0;
  const fetchImpl = async (url) => {
    const href = String(url);
    if (href.endsWith("/robots.txt")) return new Response("User-agent: *\nAllow: /", { status: 200 });
    pageFetches += 1;
    if (href.includes("tanpa-kontak"))
      return new Response("<title>Komunitas Kuliner</title>Pemilik restoran Surabaya butuh rekomendasi promo.", {
        status: 200,
      });
    return new Response(
      "<title>Resto A Surabaya</title>Butuh pelanggan? Hubungi halo@resto.id atau 081234567890. Promo kuliner Surabaya.",
      { status: 200 },
    );
  };
  const rt = await CrmRuntime.load(dir, { now: () => now, fetchImpl });
  const preview = await rt.crawlPreview(
    {
      ...plan,
      searchPlaces: false,
      seedUrls:
        "https://resto.id/promo?utm_source=x\nhttps://resto.id/promo\nhttps://komunitas.id/tanpa-kontak\nhttps://www.quora.com/q/butuh-promo",
    },
    { state: "owner" },
  );
  assert.equal(preview.job.items.length, 3);
  assert.equal(preview.job.estimate.credits, 2);
  assert.equal(preview.job.items.find((i) => i.host.includes("quora")).blocked, "quora_perlu_izin");
  assert.equal(pageFetches, 0, "no page read before approval");
  const done = await rt.crawlApprove(preview.job.id, {}, { state: "owner" });
  assert.equal(done.job.state, "done");
  assert.equal(done.job.signals, 2);
  assert.equal(rt.data.intentSignals.length, 2);
  assert.ok(rt.data.intentSignals.every((s) => s.intentScore >= 1 && s.intentScore <= 10 && s.confidence > 0));
  assert.equal(rt.data.leads.filter((l) => l.email === "halo@resto.id").length, 1, "published contact becomes lead");
  assert.equal(rt.data.leads.length, 1, "signal without contact makes no invented lead");
  const again = await rt.crawlPreview(
    { ...plan, searchPlaces: false, seedUrls: "https://resto.id/promo" },
    { state: "owner" },
  );
  assert.equal(again.job.estimate.credits, 0, "cache hit costs no credit");
  const cached = await rt.crawlApprove(again.job.id, {}, { state: "owner" });
  assert.equal(cached.job.state, "done");
  assert.equal(pageFetches, 2, "cache hit does not refetch");
  await assert.rejects(
    () => rt.crawlApprove(again.job.id, { force: true, riskAck: false }, { state: "owner" }),
    /discovery_risk_ack_required/,
  );
});
