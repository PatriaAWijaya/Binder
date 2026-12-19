import assert from "node:assert/strict";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { estimateDiscovery, extractPublicContacts, isPrivateHost, robotsAllows } from "../src/discovery.mjs";
import { CrmRuntime } from "../src/runtime.mjs";

const noonWib = Date.UTC(2026, 11, 17, 5, 0, 0);
async function runtime(secrets = {}, fetchImpl) {
  const dir = await mkdtemp(join(tmpdir(), "crm-discovery-"));
  return CrmRuntime.load(dir, { now: () => noonWib, secrets, fetchImpl });
}

test("estimate credits quota by tier", () => {
  const est = estimateDiscovery(
    { sources: ["instagram", "x", "google_maps"], volumeTarget: 100 },
    { creditsUsed: 50 },
    { tier: "business" },
  );
  assert.equal(est.credits, 400);
  assert.equal(est.creditLimit, 5000);
  assert.equal(est.creditsAfter, 4550);
  assert.equal(
    estimateDiscovery({ sources: ["instagram"], volumeTarget: 2000 }, {}, { tier: "basic" }).withinQuota,
    false,
  );
});

test("public extraction robots private host", () => {
  const found = extractPublicContacts(
    "<title>Warung</title> halo@warung.id 081234567890 instagram.com/warung",
    "https://warung.id",
  );
  assert.equal(found.emails[0], "halo@warung.id");
  assert.match(found.socials.instagram, /instagram/);
  assert.equal(robotsAllows("User-agent: *\nDisallow: /private", "/private/x"), false);
  assert.equal(isPrivateHost("127.0.0.1"), true);
  assert.equal(isPrivateHost("example.com"), false);
});

test("manual discovery filters dedup score commit segment campaign optout", async () => {
  const rt = await runtime();
  await rt.addLead({ name: "Sudah ada", phone: "081200000001", email: "ada@example.id" });
  await rt.addLead({ name: "Optout", phone: "081200000002", email: "stop@example.id" });
  const optoutLead = rt.data.leads.find((l) => l.email === "stop@example.id");
  await rt.advanceStage(optoutLead.id, "blokir");
  const result = await rt.discoveryRun(
    {
      sources: ["instagram"],
      mode: "manual",
      keyword: "restoran",
      location: "Surabaya",
      niche: "kuliner",
      followersMin: 1000,
      volumeTarget: 10,
      manualCsv:
        "name,phone,email,city,category,website,handle,followers,engagement\nResto A,081200000003,a@resto.id,Surabaya,kuliner,https://resto.id,restoa,5000,4.5\nResto Dup,081200000003,a@resto.id,Surabaya,kuliner,https://resto.id,restoa,5000,4.5\nSudah,081200000001,ada@example.id,Surabaya,kuliner,,sudah,5000,4\nStop,081200000002,stop@example.id,Surabaya,kuliner,,stop,5000,4\nKecil,081200000004,kecil@example.id,Surabaya,kuliner,,kecil,10,1",
    },
    { state: "owner" },
  );
  assert.equal(result.candidates.length, 1);
  assert.equal(result.job.duplicates, 2);
  assert.equal(result.job.suppressed, 1);
  assert.ok(result.candidates[0].score >= 8 && result.candidates[0].score <= 10);
  const committed = await rt.discoveryCommit({
    jobId: result.job.id,
    destination: "campaign",
    segmentName: "Discovery Resto",
    campaignName: "Campaign Discovery",
  });
  assert.equal(committed.imported.added, 1);
  assert.equal(committed.approvalRequired, true);
  assert.equal(committed.drafted, 1);
  assert.equal(rt.data.drafts[0].state, "pending_approval");
});

test("force and apify require risk ack, quota enforced", async () => {
  const rt = await runtime();
  await assert.rejects(
    () => rt.discoveryRun({ sources: ["web_public"], mode: "force", url: "https://example.com" }),
    /discovery_risk_ack_required/,
  );
  await assert.rejects(() => rt.discoveryRun({ sources: ["instagram"], mode: "apify" }), /discovery_risk_ack_required/);
  await assert.rejects(
    () =>
      rt.discoveryRun(
        { sources: ["instagram"], mode: "manual", volumeTarget: 2000, manualCsv: "name,phone\nA,0812" },
        { tier: "basic" },
      ),
    /discovery_quota_exceeded/,
  );
});

test("web public official respects robots and enriches", async () => {
  const fetchImpl = async (url) => {
    const text = String(url);
    if (text.endsWith("/robots.txt")) return new Response("User-agent: *\nAllow: /", { status: 200 });
    return new Response("<title>Klinik Sehat</title> kontak@klinik.id 081298765432 facebook.com/kliniksehat", {
      status: 200,
    });
  };
  const rt = await runtime({}, fetchImpl);
  const result = await rt.discoveryRun(
    { sources: ["web_public"], mode: "official", url: "https://klinik.example.id", keyword: "klinik" },
    { state: "owner" },
  );
  assert.equal(result.candidates.length, 1);
  assert.equal(result.candidates[0].email, "kontak@klinik.id");
  assert.match(result.candidates[0].socials.facebook, /facebook/);
});

test("x official and apify adapters normalize followers", async () => {
  const fetchImpl = async (url) => {
    if (String(url).includes("api.x.com"))
      return Response.json({
        includes: {
          users: [
            {
              id: "1",
              name: "Brand X",
              username: "brandx",
              description: "kuliner Surabaya",
              location: "Surabaya",
              url: "https://brand.id",
              public_metrics: { followers_count: 9000 },
            },
          ],
        },
      });
    if (String(url).includes("api.apify.com"))
      return Response.json([
        {
          name: "IG Brand",
          username: "igbrand",
          email: "hi@igbrand.id",
          followersCount: 12000,
          engagementRate: 5,
          website: "https://igbrand.id",
        },
      ]);
    throw new Error(String(url));
  };
  const rt = await runtime({ xBearerToken: "x-test", apifyToken: "apify-test" }, fetchImpl);
  await rt.setSetting("scrape", { actor_instagram: "user/actor" });
  const x = await rt.discoveryRun(
    { sources: ["x"], mode: "official", keyword: "kuliner", location: "Surabaya" },
    { state: "owner" },
  );
  assert.equal(x.candidates[0].followers, 9000);
  const ig = await rt.discoveryRun(
    { sources: ["instagram"], mode: "apify", riskAck: true, keyword: "kuliner" },
    { state: "owner" },
  );
  assert.equal(ig.candidates[0].handle, "igbrand");
  assert.equal(ig.candidates[0].engagement, 5);
});
