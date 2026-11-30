---
name: geo-ai-search
description: 'Audit any website for visibility in AI search engines (ChatGPT, Claude, Perplexity, Google AI Overviews, Gemini, Copilot) and produce a probabilistic, diagnostic-first optimization plan. Grounded in Princeton KDD 2024, AutoGEO, Mike King''s Relevance Engineering, Aleyda Solis''s checklist v4, Kevin Indig''s citation data, and Pedro Dias''s critique of vendor determinism. Triggers on GEO, AEO, AI search optimization, ChatGPT visibility, Perplexity citations, AI Overviews, llms.txt, or AI crawlers.'
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined
further down as a section with the same name — read that section when the text
says to read the file. Nothing was removed; only the file references were
rewritten to point at the sections.

Inlined files:
- `references/changelog_2026.md`
- `references/engines.md`
- `scripts/geo_audit.py`
- `scripts/llms_txt_generator.py`
- `scripts/schema_validator.py`
- `templates/audit_report.md`
- `templates/fan_out_prompt.md`

## Note on previously excluded files (BINDER)

The script(s) below were EXCLUDED in the v7 staging under the old rule (no network access at all / no subprocess at all). They were re-audited line by line on 28 Nov 2026 and inlined under Patria's verdict of 27 Nov 2026 16:49 WIB ("jika tidak berbahaya bagi user dan binder, maka pasang sebagai inline"): the network/subprocess use is the skill's documented function, it sends nothing out, touches no credentials, and writes only where the operator points it — see `audit-skrip-r5-r9.md` in the katalog-v8 log. References to them in the text below were rewritten to point at their inline sections.

# GEO / AI Search Optimization

## Honesty preamble (read this first, every time)

AI search is probabilistic. The same prompt produces different answers across sessions, users, temperatures, model versions, and days (Pedro Dias, *The Whole Point Was the Mess*). This skill produces directional lifts and confidence bands, not deterministic ranking promises. Tactics that worked in classic SEO often do not translate — keyword stuffing, the closest analogue, performed *below baseline* in the Princeton KDD 2024 benchmark.

Foundation models are frozen between training cuts. Optimization affects the **retrieval layer** and the **citation choice**, not model weights (Peec AI). Most eye-catching vendor numbers (AirOps's 13% schema lift, 49% short-paragraph lift, 91% Perplexity UGC, Discovered Labs' 23×/47%/87.4%) trace back to those vendors' own studies. Treat them as illustrative, not load-bearing.

This skill will refuse to promise specific citation counts, refuse to recommend keyword stuffing, and refuse to over-prioritize llms.txt as a primary lever (ALLMO 2026: no measurable correlation with citation rankings yet — ship it because it's low-cost, not because it works).

## Skill resources (load on demand)

This skill ships with executable scripts, runnable templates, and reference files. Load only what the task needs.

**Scripts** (`scripts/`, all stdlib-only Python 3, no external deps):
- the `scripts/geo_audit.py` section below — fetches robots.txt + llms.txt + sitemap, parses against the 18-UA matrix, scores sample pages on BLUF / ski-ramp / paragraph length / schema / freshness / stats density. Run this FIRST in any audit.
- the `scripts/llms_txt_generator.py` section below — reads sitemap (URL or file, handles sitemap-index), categorizes URLs by path heuristic, emits llms.txt skeleton per llmstxt.org.
- the `scripts/schema_validator.py` section below — extracts JSON-LD from a page, validates Org/sameAs chain, flags missing Wikidata link, audits Article freshness, FAQPage question count, Product aggregateRating.

**Templates** (`templates/`, runnable directly in Claude or fillable as markdown):
- the `templates/fan_out_prompt.md` section below — Mike King's 9 synthetic query types (per Google's Search-with-Stateful-Chat patent). The only public alternative to Qforia. Run before any content audit so you know what queries to test against.
- the `templates/audit_report.md` section below — fixed markdown skeleton every audit fills in. Includes confidence-band format `score ± band, p=confidence`, 5-pillar scoring table, prioritized 30-day plan, stop conditions.

**References** (`references/`, load when relevant):
- the `references/engines.md` section below — full per-engine deep-dive for all 7 engines (ChatGPT, Claude, Perplexity, AIO, AI Mode, Gemini, Copilot). Crawler behavior, citation source mix, what works, what doesn't, 30-day plan template per engine. Load this when the user names a specific engine or asks "why aren't we cited on X."
- the `references/changelog_2026.md` section below — rolling list of 2026 deltas with date stamps. **Check the "Last refresh" date at the top of that file. If it's >45 days old, flag to the user that data may be stale.** Refresh on a 30-day cadence.

## Mandatory diagnostic flow

**Do NOT recommend anything before running the audit.** The order is: fan-out → audit → recommend → implement → measure. This is the obra/superpowers-style brainstorm-plan-execute discipline applied to GEO.

When the user asks for a GEO audit:
1. Read the `templates/fan_out_prompt.md` section below and run the fan-out on their top 10 buyer queries (or ask for them). The fan-out becomes the coverage rubric.
2. Run the `scripts/geo_audit.py` section below for the retrievability + answer-shape pillars.
3. Run the `scripts/schema_validator.py` section below and the `scripts/schema_validator.py` section below for the entity pillar.
4. Output the result using the `templates/audit_report.md` section below as the skeleton.
5. If the user names a specific engine, also load the `references/engines.md` section below and quote the relevant per-engine playbook.

### Step 1 — Retrievability audit
- Fetch `robots.txt`. List ALLOW/DISALLOW per UA across the 16-UA matrix below.
- Detect `llms.txt` presence; validate against [llmstxt.org](https://llmstxt.org).
- Verify SSR (server-side rendering) for any JS-heavy pages — AI crawlers largely don't execute JS.
- Check sitemap.xml exists and is referenced from robots.txt.

### Step 2 — Content shape audit (sample 5 pages)
Score each page 0–1 unless noted:
- BLUF present (front-loaded direct answer in first 60–80 words)
- Ski-ramp front-load (0–3): how much value is in the first third
- Paragraph length 40–120 words (% of paragraphs in compliance)
- FAQ schema present
- Org + sameAs schema present
- Wikipedia/Wikidata entity exists and is linked
- Publication date AND last-updated within 13 weeks
- Inline citations to primary sources (count)
- Statistics density (count per 1k words)
- Expert quotes (count)

### Step 3 — Entity audit
- Wikidata item exists? (P31 type + P279 subclass + P856 official site at minimum)
- Wikipedia article exists?
- sameAs chain across LinkedIn, Crunchbase, GitHub, G2, YouTube
- Brand name consistent across 7+ authoritative sources
- Knowledge Panel triggered (search "[brand]" on Google)

### Step 4 — Co-citation audit
- Reddit presence (note: ChatGPT Reddit citations collapsed mid-Sept 2025 from ~60% → ~10%; still strong on AI Overviews/Perplexity)
- YouTube channel + transcript-rich videos (YouTube is now #1 cited domain at ~16%)
- LinkedIn (now #2 cited domain at ~14.3% on ChatGPT, ~13.5% AI Mode; **individual creators outperform company pages** — 59% of citations come from creators)
- G2 listing (Capterra/Software Advice/GetApp consolidated into G2 on Feb 5 2026)
- Wikipedia presence
- Trade-press mentions (NYT, Forbes, NIH for credibility-weighted engines)

### Step 5 — Visibility sample (10 prompts × 7 engines)
Pull or have the user provide 10 representative buyer-intent prompts. Run across ChatGPT, Claude, Perplexity, AI Overviews, AI Mode, Gemini, Copilot. Record cited / not-cited per engine, plus position when cited.

### Step 6 — Score with confidence band
Each pillar 0–20, total 0–100. Always express as `score ± band, p=confidence` (e.g. `82 ± 7, p=0.6`). Never report a single deterministic number.

Only after Step 6 produce the prioritized 30-day plan.

## The 5 operational pillars

### 1. Be retrievable
Crawlers must reach you, parse you, and not be blocked by accident. Default Q2 2026 stance: **allow citation/search bots, block training bots**. (See robots.txt template below.)

### 2. Be answer-shaped
- **Ski-ramp**: 44% of ChatGPT citations come from the first third of the page (Indig). Front-load the answer.
- **40–120 word paragraphs** (Aleyda) — chunk-retrievable.
- **200–400 word RAG blocks** (Discovered Labs CITABLE).
- **60–80 word direct answer leads** (BLUF — Bottom Line Up Front).
- **Definitional opening**: "NAME is a CATEGORY that PURPOSE for AUDIENCE."
- **Word-count sweet spot**: 5–10K words for SaaS/editorial; pages >20K chars average 10.18 citations vs 2.39 for <500 chars. **Finance inverts**: peaks at 5–10K words, sometimes <2K.
- **Princeton's nine tested methods (KDD 2024, 10K-query benchmark):**
  1. **Cite Sources** ~+40% visibility (top lift)
  2. **Statistics Addition** ~+37%
  3. **Quotation Addition** ~+30%
  4. **Authoritative Tone** ~+25%
  5. **Fluency Optimization** moderate positive lift
  6. **Easy-to-Understand** moderate positive lift
  7. **Unique Words** small positive lift
  8. **Technical Terms** small positive lift, vertical-dependent
  9. **Keyword Stuffing** **tested BELOW baseline** — do not recommend
- **AutoGEO (arXiv:2510.11438, Oct 2025)** extends Princeton with learned preference rules — cite when the user wants academic credibility.

### 3. Be an entity
- **Wikidata first**, then Wikipedia. P31 (instance of), P279 (subclass), P856 (official site) are the minimum claims.
- **Schema.org sameAs chain** to Wikidata + Wikipedia + LinkedIn + Crunchbase + GitHub + G2 + YouTube + ProductHunt where applicable.
- **13-week freshness rule** for entity attributes (refresh founder bios, funding rounds, product changes quarterly).
- **Knowledge Panel trigger checklist** (Jason Barnard's "Brand SERP" canon): consistent name across 7+ authoritative sources, clear category definition, Wikidata item with the three minimum claims.

### 4. Be co-cited
The current 2026 cited-domain hierarchy:
- **YouTube** (~16% — #1 as of Q1 2026)
- **Reddit** (~10% on AI Overviews/Perplexity; ~10% on ChatGPT after the Sept 2025 collapse, down from ~60%)
- **LinkedIn** (#2 on ChatGPT/AI Mode at 14.3%/13.5%; #1 for professional queries; **individual creators dominate**: 500–2K word articles, 50–299 word feed posts)
- **Wikipedia** (still strong on Perplexity/AI Mode; collapsed on ChatGPT to <20%)
- **G2** (newly consolidated with Capterra/Software Advice/GetApp; absent-on-G2 is now 4× costlier)
- **Trade press** (NYT, Forbes, NIH, GitHub) — Claude cites legacy journalism disproportionately

### 5. Measure honestly
- **Citation Rate**: % of buyer queries where you appear (per engine).
- **Share of Voice**: vs named competitors.
- **Sentiment + Position**: when cited.
- **AI-referred MQL/SQL volume** (HubSpot now labels these "LLM Referred").
- **Pipeline contribution** (AI-referred conversions are 2.4–23× organic per Discovered Labs — vendor data, treat as directional).
- **Zero-click reality**: ~95% of AI Mode queries end without a click; only ~15% of pages ChatGPT *retrieves* are actually cited.
- **GSC AI-Mode landmine**: AI Mode impressions/clicks are folded into GSC *Web* totals with no filter. Treat GSC totals as polluted.

## Per-engine playbooks (compressed)

**ChatGPT** — Crawlers: OAI-SearchBot (citation), ChatGPT-User (on-demand fetch), GPTBot (training). Reddit collapsed Sept 2025; LinkedIn surged to ~14.3%; ads launched at the bottom of answers Feb 9 2026 (do not influence answer body per OpenAI). Strategy: ski-ramp, 5–10K words, BLUF, statistics-rich, LinkedIn creator content, original data.

**Claude** — Crawlers: ClaudeBot (now most-blocked AI UA after CCBot), anthropic-ai, Claude-Web. Cites NYT, Atlantic, New Yorker, Economist disproportionately. Only 36% of journalism citations from past year vs 56% for ChatGPT. No native Reddit access in standard mode. Strategy: legacy-journalism PR, expert quotes, slow-decay evergreen content.

**Perplexity** — Crawlers: PerplexityBot, Perplexity-User, **plus disputed stealth UA** (`Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36`). Cloudflare delisted Perplexity as a verified bot in Aug 2025 for stealth crawling. UGC-heavy (~91% UGC citations vs Gemini's ~7%). Strategy: Reddit, YouTube, NIH-tier sources, structured comparison tables. **robots.txt alone cannot enforce a Perplexity block** — need WAF / fingerprint rules.

**Google AI Overviews** — Crawlers: Googlebot + Google-Extended (controls Gemini training opt-out). 38% of AIO citations come from outside the top-10 (down from 76% mid-2025); 82% from deep pages, not homepage. Strategy: deep pages with original data, query fan-out coverage (Qforia), rapid-update freshness loops.

**Google AI Mode** — Gemini 2.5 Pro under the hood. Query fan-out across 9 synthetic types (Related, Implicit, Comparative, Recent, Personalized, Reformulation, Entity-Expanded + 2 more) drawn from Google's Search-with-Stateful-Chat patent. Only ~12% overlap with classic SERP. LinkedIn ~13.5%. Strategy: omni-media coverage, Qforia fan-out audit, entity-expanded reformulations.

**Gemini** — Google-Extended controls training. Cites Google properties heavily (YouTube, Maps, Knowledge Panel). Low Reddit (~3% AI Mode social, 0.1% Reddit on Tinuiti Q1 2026). Strategy: Google ecosystem first, Wikidata + Wikipedia, structured data first.

**Copilot** — Bingbot + bingbot-AI. Microsoft's three-data-source framework (Crawled Data + Product Feeds/APIs + Live Website Data). Strategy: Bing Webmaster Tools + IndexNow; product feeds (Microsoft Merchant Center) for ecom.

## AI crawler UA matrix (Q2 2026)

| UA | Purpose | Cloudflare Radar Q1/Q2 2026 |
|---|---|---|
| GPTBot | OpenAI training | 9.84% of AI crawler traffic (down) |
| OAI-SearchBot | OpenAI citation/search | Net positive in robots.txt |
| ChatGPT-User | OpenAI on-demand fetch | Net positive |
| ClaudeBot | Anthropic crawler | **2nd most-blocked, overtook CCBot** |
| anthropic-ai | Anthropic | Net negative |
| Claude-Web | Anthropic web | — |
| PerplexityBot | Perplexity citation | Net positive |
| Perplexity-User | Perplexity user-action | Net positive |
| Google-Extended | Gemini training opt-out | Net negative |
| Googlebot | Google search + AIO | Allow always |
| Bingbot | Microsoft Copilot + Bing | Allow always |
| Applebot | Apple Intelligence | **Share doubled into top 5** |
| Applebot-Extended | Apple training opt-out | Net negative |
| CCBot | Common Crawl | Most-blocked overall |
| Bytespider | ByteDance | Heavy block share |
| Meta-ExternalAgent | Meta | Mixed |
| Amazonbot | Amazon Rufus | Net positive |
| Diffbot | 3rd-party crawler | Mixed |

## robots.txt — pro-AI-search default (Q2 2026)

```
# Allow citation/search bots; block training where possible.

User-agent: GPTBot
Disallow: /

User-agent: OAI-SearchBot
Allow: /

User-agent: ChatGPT-User
Allow: /

User-agent: ClaudeBot
Disallow: /

User-agent: anthropic-ai
Disallow: /

User-agent: Claude-Web
Allow: /

User-agent: PerplexityBot
Allow: /

User-agent: Perplexity-User
Allow: /

User-agent: Google-Extended
Disallow: /

User-agent: Applebot-Extended
Disallow: /

User-agent: Bytespider
Disallow: /

User-agent: CCBot
Disallow: /

# Note: Perplexity has been documented (Cloudflare, Aug 2025) to crawl
# under undeclared UAs and rotating IPs. WAF rules are required.

Sitemap: https://example.com/sitemap.xml
```

## JSON-LD Organization template

```json
{
  "@context": "https://schema.org",
  "@type": "Organization",
  "name": "Example Co",
  "url": "https://example.com",
  "logo": "https://example.com/logo.png",
  "description": "Example Co is a [category] for [audience] that [purpose].",
  "foundingDate": "2018-04-12",
  "sameAs": [
    "https://www.wikidata.org/wiki/Qxxxxxxx",
    "https://en.wikipedia.org/wiki/Example_Co",
    "https://www.linkedin.com/company/example-co/",
    "https://www.crunchbase.com/organization/example-co",
    "https://github.com/example-co",
    "https://www.g2.com/products/example-co",
    "https://www.youtube.com/@example-co"
  ],
  "knowsAbout": ["Topic A", "Topic B"]
}
```

Other JSON-LD types to layer in as relevant: `Person`, `Product`, `SoftwareApplication`, `Article`, `FAQPage`, `HowTo`, `BreadcrumbList`, `WebSite`, `VideoObject`, `Review`, `AggregateRating`.

## llms.txt skeleton (per llmstxt.org)

```markdown
# Example Co

> Example Co is a [category] for [audience] that [purpose]. Founded 2018.

## Core
- [What we do](https://example.com/product.md): [60–80 word definition]
- [Pricing](https://example.com/pricing.md): [60–80 word summary, current Q]

## Documentation
- [API reference](https://example.com/docs/api.md)
- [Getting started](https://example.com/docs/start.md)

## Comparisons (citation-worthy)
- [Example Co vs Competitor A](https://example.com/vs/a.md)

## Original research
- [Q1 2026 industry report](https://example.com/research/2026-q1.md)

## Optional
- [Blog](https://example.com/blog.md)
```

**Honest caveat to relay to the user**: ALLMO 2026 found no measurable correlation between llms.txt and AI citation rankings. Ship it because it's low-cost / low-risk, not because it lifts citations.

## Decision thresholds & stop conditions

Stop optimizing a page when:
- It already scores ≥85/100 against the 5-pillar rubric AND ranks in classic top-10. Move on.
- The topic's top-30 citation share is held by ≥3 unmovable domains (Wikipedia, .gov, top-3 publisher) AND the brand has no Wikidata item yet — **pivot to entity establishment first**.
- The page is finance/legal/regulated and exceeds 10K words (Indig data shows inversion in finance — peak is 5–10K, sometimes <2K).
- A topic's "30 seats" (Indig: top 30 domains take ~67% of citations) are filled by entities you cannot displace in 90 days. Pick a different topic.

## 2026 platform deltas (always reference these in any audit)

- **2025-08** — Cloudflare delists Perplexity as a verified bot for stealth crawling.
- **2025-09** — Reddit citation collapse on ChatGPT (~60% → ~10%); Wikipedia (~55% → <20%).
- **2026-01-16 → 2026-02-09** — ChatGPT ads go live for Free + Go ($8/mo) tiers in US. ~$60 CPM. Plus/Pro/Business/Enterprise/Education stay ad-free.
- **2026-01-29 → 2026-02-05** — G2 acquires Capterra, Software Advice, GetApp from Gartner. ~6M reviews, 200M+ buyers, 10K+ vendors collapse into one taxonomy.
- **2026-Q1** — LinkedIn surges to #2 most-cited domain across engines (Semrush 325K-prompt + Profound 1.4M-citation studies).
- **2026-Q1** — ClaudeBot overtakes CCBot in robots.txt blocking volume.
- **2026-Q1** — YouTube overtakes Reddit as #1 cited domain (~16% vs ~10%).
- **2026-Q2** — Applebot share doubles into top 5; Bytespider passes Google-Extended in DISALLOW share.
- **2026** — HubSpot acquires XFunnel; ships native AEO Grader + "LLM Referred" channel labelling in Marketing Hub.
- **Ongoing** — Microsoft Jan 2026 AEO/GEO three-data-source guide (Crawled / Feeds / Live).
- **GSC quirk** — AI Mode impressions/clicks folded into Web totals with no filter.

## Industry variants (load the right one)

- **B2B SaaS**: CITABLE structure + LinkedIn creator content + G2.ai listing/reviews + comparison pages + original research.
- **B2C ecom + agentic commerce**: E-GEO findings (longer, more persuasive product copy wins ~90% in shopping context) + Schema.org Product + Microsoft Merchant Center feeds.
- **Local services**: Google Business Profile + local KG triples + city/category pages + review schema.
- **Publisher/media**: Direct YouTube presence + Reddit-native engagement + AirOps Carta/Webflow/Ramp omni-media pattern.
- **Regulated (finance/health/legal)**: ≤2K words; authoritative-source citations; YMYL caution; conservative claims; cite primary sources.
- **Education**: Topic-cluster + Coursera-style structured curriculum + Wikidata for institutions.
- **Government**: Wikidata-first; .gov domain authority; structured data over copywriting.

## Measurement tools matrix

| Tier | Tools | When |
|---|---|---|
| Free / baseline | HubSpot AEO Grader, Ahrefs Webmaster Tools, GSC (with AI-Mode caveat), GA4 with custom AI-referral channels | First audit, no budget |
| Mid-market | Otterly ($27–79/mo, also via Semrush App Center), Peec AI (€89/mo+, MCP, Looker Studio connector), Frase ($15+/mo, Watchdog) | Single-brand monitoring |
| Enterprise | Profound (10+ engines, 400M-prompt corpus), AirOps (content + visibility, MCP into Claude), Conductor, Scrunch | Multi-brand or agency |
| In-existing-stack | Ahrefs Brand Radar (260M prompts, 6 platforms), Semrush AI Toolkit + Sensor + Otterly App | Already on Ahrefs/Semrush |
| Specialty | Athena HQ, GetMint, Quattr, Wellows, GEORaiser, Bluefish AI, Evertune, AI Peekaboo | Niche / experimental |

## What this skill will NOT do

- Promise specific citation counts.
- Promise deterministic outcomes per engine.
- Recommend keyword stuffing (Princeton: tested *below baseline*).
- Recommend pure llms.txt as a primary citation lever (ALLMO 2026: unproven).
- Cite vendor self-published numbers (AirOps 13%/49%/91%; Discovered Labs 23×/47%/87.4%; AthenaHQ 30-day showdown) as load-bearing evidence — they are illustrative only.
- Pretend GSC's Web totals are clean (they include AI Mode without a filter).

## Hand-off rules

- If the user has Profound / Peec AI / Otterly / Ahrefs Brand Radar / Semrush AI Toolkit / AirOps MCP / HubSpot AEO Grader, integrate via documented endpoints and use them as the measurement spine.
- If they have none, run with first-party data only (GSC + GA4 + manual prompt sampling) and **flag observability gaps explicitly** in the audit output.
- For Next.js/React App Router sites, layer in SSR/streaming/static-export checks before content recommendations.
- For sites where Wikidata/Wikipedia entity does not yet exist, the entity-establishment workflow comes BEFORE on-page optimization. Sequence: Wikidata item → 7+ authoritative source mentions → Wikipedia article (if notability threshold met) → sameAs chain → on-page schema.

## Honest framing snippets (quote verbatim where applicable)

These are pre-approved language blocks. Use them in audit reports / recommendations / disclaimers. They are the "honesty layer" the doc identifies as the unique positioning slot.

> "AI search is probabilistic. Identical prompts produce different answers across sessions, users, temperatures, model versions, and days. This skill produces *expected lift bands*, not deterministic ranking promises." — paraphrasing Pedro Dias

> "Most eye-catching numbers in vendor playbooks (AirOps's 13% schema lift, 49% short-paragraph lift, 91% Perplexity UGC; Discovered Labs' 23×, 47%, 87.4%) trace back to those vendors' own studies. We treat them as illustrative, not load-bearing."

> "Foundation models are frozen between training cuts. Your optimization affects the *retrieval layer* and the *citation choice*, not the model's weights." — Peec AI

> "Citation concentration is winner-take-most: ~30 domains take ~67% of citations on any given topic. If your topic's seats are filled by Wikipedia, .gov, and top-3 publishers, pivot to entity establishment in Wikidata before fighting for citation share." — Indig

> "llms.txt is currently low-cost / low-risk / unproven-lift. The ALLMO 2026 study found no measurable correlation with AI citation rankings. Ship it because it can't hurt; do not over-prioritize it."

> "Many tactics that worked in classic SEO do not translate. Keyword stuffing, the closest analogue, performed *below baseline* in the Princeton KDD 2024 benchmark."

> "AI Mode impressions are now folded into Search Console *Web* totals with no filter. Treat GSC totals as polluted until Google ships a separator."

> "Perplexity has been documented (Cloudflare, Aug 2025) to crawl under undeclared user agents and rotating IPs. robots.txt alone cannot enforce a Perplexity block. WAF or fingerprint-based rules are required."

## Final ship-readiness checklist (before declaring an audit done)

1. ☐ Did you open with the honesty preamble?
2. ☐ Did you run the audit BEFORE recommending?
3. ☐ Did you score with a probabilistic confidence band, not a single number?
4. ☐ Did you produce per-engine guidance, not a single generic voice?
5. ☐ Did you check the current 16+ AI-crawler UA matrix?
6. ☐ Did you flag the Cloudflare/Perplexity stealth-crawler dispute if Perplexity is a target?
7. ☐ Did you check Wikidata/Wikipedia entity status?
8. ☐ Did you check LinkedIn (creator vs page), YouTube (transcripts/chapters), G2.ai, Reddit?
9. ☐ Did you note relevant 2026 deltas (LinkedIn surge, Reddit collapse, YouTube #1, G2 consolidation, ChatGPT ads)?
10. ☐ Did you provide stop conditions / decision thresholds, not just a list?
11. ☐ Did you tell the user this skill refuses to lie about determinism?

## references/engines.md (inlined)

# Per-engine deep playbooks

Load this when the user names a specific engine, plans engine-specific optimization, or asks "why aren't we cited on X." Each section: crawler behavior → citation source mix → what works → what doesn't → a 30-day plan template.

**Universal honesty caveat (re-state in any per-engine recommendation):** these playbooks describe retrieval-layer signals observed in 2025–early 2026. Foundation models are frozen; engines change their citation policies on a quarterly cadence (the Reddit collapse on ChatGPT in Sept 2025 took practitioners by surprise). Any recommendation is directional with a confidence band, never deterministic.

---

## 1. ChatGPT

### Crawlers
- **OAI-SearchBot** — citation/search crawler. *Allow.* This is what fetches pages for in-answer citations.
- **ChatGPT-User** — user-action fetch (when a user asks ChatGPT to read a specific URL). *Allow.*
- **GPTBot** — training crawler. *Block* if you don't want your content training future models.

### Citation source mix (current)
- **LinkedIn** ~14.3% (surge from rank #11 to #5 on ChatGPT in three months — Profound, Q1 2026). Individual creators outperform company pages: ~59% of LinkedIn citations on ChatGPT come from individuals.
- **Reddit** ~10% (collapsed from ~60% in Aug 2025 to ~10% by mid-Sept 2025; Semrush attributes it to OpenAI throttling over-cited domains).
- **Wikipedia** <20% on ChatGPT (down from ~55%).
- **YouTube** rising, ~16% across engines as of Q1 2026.
- **Trade press / blogs** balance.
- Editorial/B2B/SaaS pages cluster in the 5–10K word range.

### Ad surfaces (new Feb 2026)
ChatGPT ads went live Feb 9 2026 for Free + Go ($8/mo) tiers in the US. Ads appear at the bottom of answers. OpenAI states ads do not influence the answer body. Plus / Pro / Business / Enterprise / Education stay ad-free. eMarketer projects $2.08B in 2026 → ~$26B by 2029.

### What works
- **Ski-ramp**: 44% of ChatGPT citations come from the first third of the page (Indig). Front-load the answer.
- **Statistics density**: cite per-1k-word stats. Princeton's Statistics Addition was a top-2 lift method (~+37%).
- **LinkedIn creator content** — bidirectional linking with site pillar pages. Sweet spot: 500–2K-word LinkedIn articles + 50–299-word feed posts.
- **Original research**: pages with proprietary data are disproportionately cited.
- **Long pages** (>20K characters average 10.18 citations vs 2.39 for <500 chars) — but only in evergreen / SaaS / editorial verticals.
- **Inline expert quotes**: Princeton Quotation Addition (~+30%).

### What doesn't
- Generic listicle pages without primary data.
- Reddit-heavy strategy (post-Sept 2025 collapse — still works *some*, but cannot be the spine).
- Keyword-stuffed pages (Princeton: below baseline).
- Pages older than 13 weeks without a `dateModified` refresh.

### 30-day plan template
- **Week 1**: open robots.txt to OAI-SearchBot + ChatGPT-User; close GPTBot. Verify llms.txt; add JSON-LD Organization with Wikidata sameAs.
- **Week 2**: rewrite top 5 pages with a 60–80-word BLUF lead and ski-ramp structure. Inject 3+ stats and 1 expert quote per page.
- **Week 3**: publish 2 LinkedIn posts (under your top creators' accounts) that link to those pages; reciprocally link from the pages.
- **Week 4**: refresh `dateModified` on 5 evergreen pages with material updates; track via Profound / Peec / Otterly.

---

## 2. Claude

### Crawlers
- **ClaudeBot** — Anthropic crawler. **Q1 2026: now most-blocked AI UA after CCBot.** Block if you don't want training; allow if you want Claude to use you in retrieval-augmented contexts.
- **anthropic-ai** — older UA. Block.
- **Claude-Web** — web access for Claude.ai. Allow.

### Citation source mix
- **Legacy journalism disproportionately favored**: NYT, Atlantic, New Yorker, Economist, Wired, Bloomberg.
- **No native Reddit access** in standard mode (Claude does not browse Reddit by default).
- Only ~36% of journalism citations from past year vs 56% on ChatGPT — Claude leans heavier on **evergreen / canonical** sources.
- Wikipedia + Wikidata: heavy weighting for entity grounding.
- Academic and government domains overrepresented vs ChatGPT.

### What works
- **Legacy-journalism PR** — earned mentions in NYT, Atlantic, Wired, Bloomberg are disproportionately valuable for Claude.
- **Slow-decay evergreen content** — pillar pages, definitive guides, tutorial spines. Claude rewards sources that don't need refresh churn.
- **Expert quotes from named, search-resolvable individuals** (linked LinkedIn / academic profile / Wikidata).
- **Authoritative tone** (Princeton: ~+25%) — measured, primary-source-cited.

### What doesn't
- Reddit-first strategies.
- Trend-chasing news content (Claude underweights it).
- Pages without clear authorship or expertise signals.

### 30-day plan template
- **Week 1**: audit your top 5 pages for clear author attribution. Add `Person` schema with `sameAs` to LinkedIn + Wikidata for any author.
- **Week 2**: identify 3 legacy-press citation targets. Pitch 1 expert column or 1 data-led story.
- **Week 3**: convert 1 evergreen page into a "definitive guide" with primary citations and inline quotes.
- **Week 4**: monitor citations via Otterly / Peec (which support Claude tracking).

---

## 3. Perplexity

### Crawlers
- **PerplexityBot** — primary citation crawler. Allow.
- **Perplexity-User** — user-action fetch. Allow.
- **Disputed stealth UA** (Cloudflare, Aug 2025): `Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36`. Cloudflare delisted Perplexity as a verified bot in August 2025 for stealth crawling (rotating IPs, ASN switching, Chrome-on-Mac UA spoofing). Perplexity's response: an "agent" is not a "bot" and need not honor robots.txt. **This is now an open standards dispute, not a settled rule.**
- **robots.txt alone cannot enforce a Perplexity block.** WAF or fingerprint-based rules required.

### Citation source mix
- **UGC-heavy: ~91% UGC citations** (vs Gemini's ~7%).
- Reddit, YouTube, Wikipedia, Stack Overflow, NIH, GitHub, Quora — heavy weight.
- Comparison and "best X for Y" queries pull structured tables.

### What works
- **Reddit** (Perplexity did NOT collapse Reddit citations; still strong source).
- **YouTube** — transcripts ≥250-word descriptions, chapter markers, on-screen text density.
- **NIH / academic / government** sources.
- **Structured comparison tables** — Perplexity surfaces tables disproportionately.
- **Wikipedia** — still strong on Perplexity (vs collapsed on ChatGPT).

### What doesn't
- Marketing-only landing pages (Perplexity strongly prefers UGC over branded content).
- Pages without external authority signals.
- Closed-access content (Perplexity needs to read it).

### 30-day plan template
- **Week 1**: build/refresh Reddit presence in 1 relevant subreddit; publish 1 high-quality post per week (no spam, value-first).
- **Week 2**: optimize 5 YouTube videos — transcripts, chapters, descriptions ≥250 words.
- **Week 3**: publish 1 comparison table page with Schema.org structured data.
- **Week 4**: if Perplexity blocking is a goal, layer WAF rules (NOT robots.txt alone).

---

## 4. Google AI Overviews (AIO)

### Crawlers
- **Googlebot** — citation crawler.
- **Google-Extended** — Gemini training opt-out (controls whether your content trains Gemini, but does NOT block AIO citation).

### Citation source mix
- **38% of AIO citations now come from outside the top-10 organic results** (down from ~76% mid-2025).
- **82% from deep pages**, not the homepage (separate study).
- UGC growth (YouTube, Reddit, Facebook) — Reddit is *still strong* on AIO (unlike ChatGPT).
- Medium/Quora/LinkedIn declining on some windows.

### What works
- **Deep pages with original data** — homepage rarely cited.
- **Query fan-out coverage** (use Qforia or the `templates/fan_out_prompt.md` section below) — AIO synthesizes from synthetic queries; cover the variants.
- **Rapid-update freshness loops** — content updated within 30 days gets 3.2× more AI citations (ConvertMate study). **Domain authority shows a *negative* correlation with AI citations** — freshness beats DA.
- **FAQ schema** for direct-answer queries.
- **HowTo schema** for procedural queries.

### What doesn't
- Homepage-centric strategies.
- Long-form pillar pages without deep child pages.
- Content not refreshed on a 30-day cadence.

### 30-day plan template
- **Week 1**: run fan-out simulation on top 10 buyer queries. Identify deep-page coverage gaps.
- **Week 2**: publish 3 deep pages targeting the highest-gap fan-out variants. Add FAQ + HowTo schema.
- **Week 3**: refresh 10 evergreen pages with material updates and a new `dateModified`.
- **Week 4**: monitor AIO appearance via GSC (caveat: AI Mode is folded into *Web* totals).

---

## 5. Google AI Mode (Gemini 2.5 Pro)

### Engine
Gemini 2.5 Pro under the hood. Distinct from AIO — full conversational mode. **Only ~12% overlap with classic SERP.** ~95% of AI Mode queries end without a click (zero-click reality).

### Query fan-out
9 synthetic query types per Google's *Search with Stateful Chat* patent (US 12,242,548 B2):
1. Related
2. Implicit
3. Comparative
4. Recent
5. Personalized
6. Reformulation
7. Entity-Expanded
8. Procedural
9. Verification

See the `templates/fan_out_prompt.md` section below for the runnable simulation prompt.

### Citation source mix
- **LinkedIn ~13.5%** (surge — top-5 cited domain).
- **Google-owned domains** unusually highly weighted (YouTube, Maps, Knowledge Panel results).
- Wikipedia and Wikidata strongly favored for entity-expanded synthetics.
- Reddit ~3% (much lower than ChatGPT/Perplexity).

### What works
- **Omni-media coverage**: be on YouTube + LinkedIn + Wikipedia + your own pages.
- **Fan-out audit** before content briefs.
- **Entity-expanded reformulations** — content that names specific products, people, organizations gets pulled into entity-expanded synthetics.
- **Knowledge Panel triggering** (Wikidata + 7+ authoritative sources).

### What doesn't
- Single-format strategies (only-text, only-video, only-LinkedIn) — AI Mode pulls multi-modal.
- Pages without entity grounding.

### 30-day plan template
- **Week 1**: run fan-out on 10 seed queries. Map current coverage by synthetic type.
- **Week 2**: publish/expand on the 3 weakest synthetics.
- **Week 3**: ensure Wikidata item exists with P31, P279, P856; add sameAs chain.
- **Week 4**: publish 1 LinkedIn article + 1 YouTube video on your top topic.

---

## 6. Gemini

### Crawlers
- **Google-Extended** controls training; same crawler infrastructure as Googlebot.

### Citation source mix
- **Google ecosystem dominant**: YouTube, Maps, Knowledge Panel results, Google Scholar.
- Low Reddit (~3% on AI Mode social citations; Tinuiti Q1 2026: 0.1% Reddit).
- Low Wikipedia compared to AIO/Perplexity.
- Schema.org structured data has outsized influence.

### What works
- **YouTube channel + transcripts** — Gemini is YouTube-native.
- **Wikidata + Wikipedia** for entity grounding.
- **Schema.org structured data first** — Product, FAQ, HowTo, Article, Organization.
- **Google Business Profile** for local queries.

### What doesn't
- Reddit/UGC-heavy strategies.
- Sites without structured data.

### 30-day plan template
- **Week 1**: audit Schema.org coverage. Add missing types.
- **Week 2**: launch or refresh YouTube channel; transcripts on top 5 videos.
- **Week 3**: Wikidata claim audit; add P31 + P279 + P856 + sameAs.
- **Week 4**: GBP audit if local relevance.

---

## 7. Copilot (Microsoft)

### Crawlers
- **Bingbot** + bingbot-AI.

### Microsoft's three-data-source framework (Jan 2026 AEO/GEO guide)
1. **Crawled Data** — same as classic Bing.
2. **Product Feeds / APIs** — Microsoft Merchant Center for ecom; Azure Marketplace for SaaS.
3. **Live Website Data** — real-time fetch via Bingbot at query time.

### Citation source mix
- Bing-grounded results.
- LinkedIn (Microsoft owns it — disproportionately surfaced).
- GitHub (Microsoft owns it — surfaced for technical queries).
- Standard web mix otherwise.

### What works
- **Bing Webmaster Tools + IndexNow** — instant index updates.
- **Product feeds** to Microsoft Merchant Center for ecom.
- **LinkedIn presence** — cross-pollinates into Copilot.
- **GitHub presence** — for any technical / developer-focused brand.

### What doesn't
- Google-only optimization without Bing equivalents.
- No IndexNow integration (slower indexing).

### 30-day plan template
- **Week 1**: register Bing Webmaster Tools; submit IndexNow.
- **Week 2**: if ecom, set up Microsoft Merchant Center feed.
- **Week 3**: LinkedIn company + creator content on top topics.
- **Week 4**: if dev-tool, publish 1 GitHub README / Awesome list / docs site.

---

## Cross-engine action priority (90-day rollup)

If the user can only do one thing per week for the next 13 weeks, this is the order:

1. robots.txt + llms.txt (allow citation bots, block training)
2. JSON-LD Organization + sameAs chain to Wikidata
3. Wikidata item with P31 + P279 + P856
4. Top 5 pages → BLUF + ski-ramp + Princeton 4 lift moves
5. Run fan-out on top 10 buyer queries → publish coverage on top 3 gaps
6. LinkedIn creator content (3 articles + 5 feed posts)
7. YouTube transcripts + chapters on top 5 videos
8. Refresh `dateModified` on 10 evergreen pages
9. Set up Otterly OR Peec OR HubSpot AEO Grader
10. Pillar page → comparison table page → FAQ schema
11. Earned legacy-press placement (1 column or data story)
12. Reddit value-first presence in 1 relevant subreddit (long-game)
13. Measure: Citation Rate, Share of Voice, AI-referred MQL, pipeline contribution

If after 13 weeks you have not seen movement, the issue is almost certainly **entity establishment** (Wikidata + 7+ authoritative sources), not on-page optimization. Pivot.

## references/changelog_2026.md (inlined)

# 2026 Platform Changelog

The single most-overlooked file in every existing GEO skill. Refresh on a 30-day cadence — this file is the difference between a skill that ages well and one that decays into 2025-era prescriptions.

**Last refresh:** 2026-05-08
**Next scheduled refresh:** 2026-06-08

When you load this file, check the "Last refresh" date. If it's >45 days old, flag to the user that some deltas may be stale and recommend a refresh pass.

---

## Crawler / robots.txt deltas

### 2025-08 — Cloudflare delists Perplexity as a verified bot
- Cloudflare Radar published evidence Perplexity was crawling under undeclared UAs and rotating IPs.
- Stealth UA pattern: `Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36`.
- Perplexity's response: an "agent" is not a "bot" and need not honor robots.txt. **Open standards dispute** — not a settled rule.
- **Implication:** robots.txt alone cannot enforce a Perplexity block. Use WAF / fingerprint rules.

### 2026-Q1 — ClaudeBot overtakes CCBot in robots.txt blocking volume
- Cloudflare Radar Q1 2026: ClaudeBot is now the **#2 most-blocked AI UA** (after CCBot).
- Implication: site owners are increasingly comfortable signaling "block training, allow search" — Anthropic's stated separation between ClaudeBot (training) and Claude-Web (web access) helps here.

### 2026-Q2 — Applebot share doubles into top 5
- Applebot's share of AI crawler traffic more than doubled (Cloudflare Radar Q2 2026).
- Driven by Apple Intelligence rollouts on iOS / macOS.
- **Implication:** allow Applebot if you want surfacing in Apple Intelligence; block Applebot-Extended if you don't want training.

### 2026-Q2 — GPTBot share falls to ~9.84%
- GPTBot fell to 9.84% of AI crawler traffic (down from peak).
- OAI-SearchBot, ChatGPT-User, and PerplexityBot are **net positive in robots.txt** (more ALLOW than DISALLOW).
- Bytespider and CCBot remain the most-blocked overall.

---

## Citation behavior deltas

### 2025-09 — Reddit citation collapse on ChatGPT
- ChatGPT cited Reddit in ~60% of responses in early August → ~10% by mid-September 2025.
- Wikipedia ~55% → <20% on ChatGPT in the same window.
- AI Mode / Perplexity Reddit citations stayed roughly flat (~3% AI Mode, ~0.8% Perplexity).
- Semrush attributes it to "an attempt to avoid over-citing certain websites."
- Conductor / Wellows confirm the asymmetry.
- **Implication:** Reddit-first strategies must factor in engine-asymmetry. Still strong on Perplexity / AIO; collapsed on ChatGPT.

### 2026-Q1 — LinkedIn surges to #2 cited domain
- Semrush 325K-prompt study + Profound 1.4M-citation study (Nov 2025–Feb 2026):
  - LinkedIn now cited in **14.3% of ChatGPT responses, 13.5% of AI Mode, 5.3% Perplexity, 11% average**.
  - **#1 most-cited domain for professional queries** across all six major engines.
  - LinkedIn jumped from rank #11 to #5 on ChatGPT in three months.
- **59% of LinkedIn citations on ChatGPT/AI Mode come from individual creators**, not company pages.
- Sweet spot: 500–2,000-word articles, 50–299-word feed posts.
- 95% of LinkedIn citations are original posts; 5% reshares.
- **Implication:** LinkedIn is now a primary distribution channel, and individual creator accounts beat company pages.

### 2026-Q1 — YouTube overtakes Reddit as #1 most-cited domain
- GEORaiser Q1 2026 study; corroborated by Search Engine Land's 30M-source study.
- YouTube ~16% vs Reddit ~10% across major engines.
- **Implication:** YouTube transcripts, chapter markers, on-screen text density are now first-class GEO signals.

### Conflicting data — resolve transparently
- 5W "AI Platform Citation Index 2026" reports Reddit at ~40% of all citations.
- This conflicts with GEORaiser/Search Engine Land's YouTube-#1 finding.
- Most likely reconciliation: methodological — 5W uses different per-citation weighting and may include Wikipedia training-data overlap.
- **In any audit: cite both numbers; do not pick one.**

### 2026-Q1 — Tinuiti AI Citations Trends Report
- Social citations >9% on ChatGPT.
- Reddit only 0.1% on Gemini.
- Confirms the per-engine asymmetry described above.

---

## Commerce / monetization deltas

### 2026-01-16 → 2026-02-09 — ChatGPT ads launch
- Announced Jan 16 2026; live Feb 9 2026.
- **Free + Go ($8/mo) tiers in US only** (initial rollout).
- Plus / Pro / Business / Enterprise / Education stay ad-free.
- ~$60 CPM on impression model; ~$1M minimum spend in early program.
- Ads appear at the **bottom of answers**; OpenAI claims ads do not influence answer body.
- eMarketer projects AI search ads at $2.08B in 2026 → ~$26B by 2029.
- **Implication:** answer-body citations are still organic — but click-share from AI search will face new competition from paid surfaces.

### 2026-01-29 → 2026-02-05 — G2 acquires Capterra, Software Advice, GetApp from Gartner
- Announced Jan 29 2026; closed Feb 5 2026.
- Combined: ~6M reviews, 200M+ annual buyers, 10K+ vendors, 2,000+ categories.
- **Implication for B2B SaaS GEO:** four ranking grids collapse into one. Being absent on G2.ai is now ~4× costlier post-merger. Re-audit category badges and review counts.

### 2026 (Spring Spotlight) — HubSpot acquires XFunnel, ships native AEO tools
- HubSpot AEO Grader (free entry-point diagnostic).
- Marketing Hub now ships native AEO module.
- HubSpot Traffic Analytics labels new contacts **"LLM Referred"** — built-in attribution channel.
- **Implication:** for HubSpot users, AI-referred traffic measurement is now a built-in channel — no custom GA4 setup required.

---

## Measurement / tooling deltas

### 2026-01 — Microsoft AEO/GEO three-data-source guide
- Microsoft Jan 2026 AEO/GEO guide formalizes the three Copilot data inputs:
  1. Crawled Data
  2. Product Feeds / APIs (Microsoft Merchant Center for ecom; Azure for SaaS)
  3. Live Website Data
- **Implication:** Copilot optimization is multi-channel; product feeds matter for ecom even if you don't run Bing Shopping ads.

### Ongoing — GSC AI-Mode quirk
- AI Mode impressions and clicks are folded into Google Search Console *Web* totals.
- **No separate filter as of May 2026.**
- **Implication:** treat GSC totals as polluted until Google ships a separator. Audit findings should never assume GSC clicks reflect classic SERP behavior.

---

## Concentration / market structure deltas

### Top-30 domain concentration (Indig + 5W)
- **Top 10 domains take 46% of citations** on a topic.
- **Top 30 take 67%** (Indig).
- **Top 15 domains hold 68% of all AI citations** across major engines (5W index).
- **Implication:** if your topic's "30 seats" are filled by Wikipedia, .gov, and top-3 publishers, you cannot brute-force in. Pivot to entity establishment OR pick a less concentrated topic.

### AIO citation source breadth (mid-2025 → Q1 2026)
- **38% of AIO citations come from outside the top-10** (down from ~76% mid-2025).
- **82% from deep pages**, not the homepage.
- **Implication:** classic SEO ranking is now necessary but not sufficient. Deep pages with original data outrank homepage dominance.

### Freshness > Domain Authority
- ConvertMate: content updated within 30 days gets **3.2× more AI citations**.
- Domain authority shows a **negative correlation** with AI citations.
- **Implication:** the freshness loop is the highest-leverage tactical move for established sites with stale content.

---

## Format / structure deltas

### Word-count sweet spots (vertical-dependent)
- SaaS / editorial: 5,000–10,000 words. Pages >20K characters average 10.18 citations vs 2.39 for <500 chars.
- **Finance INVERTS** the rule — peaks at 5–10K words, sometimes <2K.
- Regulated (legal / health): ≤2K words preferred. YMYL caution.
- Source: Indig 1.2M-ChatGPT-citation analysis.

### Ski-ramp confirmed
- 44% of ChatGPT citations come from the first third of the page (Indig).
- **Implication:** front-loaded BLUF + dense first-third content is now table-stakes.

### Princeton four highest-lift moves (KDD 2024, still load-bearing)
1. Cite Sources (~+40%)
2. Statistics Addition (~+37%)
3. Quotation Addition (~+30%)
4. Authoritative Tone (~+25%)

Keyword stuffing tested **below baseline** — still true.

### AutoGEO (arXiv:2510.11438, Oct 2025)
- Extends Princeton with learned preference rules.
- No existing competitor skill references this.
- **Implication:** this is the one citeable academic update beyond Princeton — useful for honesty/credibility framing.

---

## Refresh checklist for next pass (target: 2026-06-08)

- [ ] Re-pull Cloudflare Radar Q2/Q3 2026 data
- [ ] Re-check Profound longitudinal citation data
- [ ] Verify ChatGPT ads expansion to other tiers / regions
- [ ] Check for new engine launches (Apple Intelligence, Anthropic web search if rolled out)
- [ ] Re-pull Indig Growth Memo for new data points
- [ ] Re-check Pedro Dias / Aleyda / Mike King for new artifacts
- [ ] Verify the LinkedIn / YouTube / Reddit citation share numbers haven't shifted again
- [ ] Check for Wikipedia citation rebound on ChatGPT (was at <20% on ChatGPT as of Q1 2026)

If any of the above shows a meaningful change, update the relevant section AND bump the "Last refresh" date at the top.

## templates/fan_out_prompt.md (inlined)

# Query Fan-Out Prompt Template

Mike King's 9 synthetic query types, derived from Google's *Search with Stateful Chat* patent (US 12,242,548 B2). AI Mode generates these synthetics from a single user query before retrieval. Optimizing for the *seed* query alone is not enough — coverage across the fan-out is the actual visibility surface.

This is the only public alternative to ipullrank.com/tools/qforia. Run it directly in Claude — no Python needed.

## How to use

Paste the prompt below into Claude. Replace the `[SEED QUERY]` and `[CONTEXT]` placeholders. Claude returns a structured fan-out you can use to:

1. Audit which fan-out queries already have coverage on your site
2. Identify content gaps (synthetics with no matching page)
3. Brief writers on the *exact* sub-questions a piece needs to answer
4. Build comparison/Recent/Personalized/Reformulation variants for your top topics

## The prompt

```
You are simulating Google AI Mode's query fan-out (per US 12,242,548 B2,
"Search with Stateful Chat"). Given a seed query and user context,
generate 9 synthetic queries — one for each fan-out type Google's
patent describes:

  1. Related — adjacent topics the user is likely curious about
  2. Implicit — questions the user did not ask but probably wants
     answered to fully resolve their intent
  3. Comparative — competitor / alternative / vs queries
  4. Recent — time-sensitive variants (this week / 2026 / latest)
  5. Personalized — variants conditioned on the user's segment
     (role, vertical, region, deployment size)
  6. Reformulation — the same intent rephrased in 2-3 ways a different
     persona would phrase it
  7. Entity-Expanded — variants that pull in named entities
     (specific products, people, organizations) related to the seed
  8. Procedural — how-to / step-by-step variants
  9. Verification — fact-check / "is it true that" / safety variants

For each, output:
- query: the synthetic query as a real user would type it
- intent_class: informational | navigational | commercial | transactional
- likely_engines: which AI engines (ChatGPT, Claude, Perplexity, AIO,
  AI Mode, Gemini, Copilot) would receive this and which sources they
  would prefer
- coverage_test: a 1-line check the auditor can run on the site
  ("does any page answer this in the first 80 words?")

Output as a markdown table with columns: # | Type | Query | Intent |
Likely engines | Coverage test.

Then, after the table, list:
- 3 content gaps the fan-out reveals
- 1 "entity establishment" move (Wikidata/Wikipedia/sameAs) that would
  lift coverage across multiple synthetics at once
- 1 measurement plan: which 3 synthetics are highest-ROI to track
  monthly via Profound / Peec / Otterly / Brand Radar

SEED QUERY: [SEED QUERY]

CONTEXT:
- Brand / site: [BRAND or domain]
- Category: [CATEGORY, e.g. "B2B SaaS for revenue ops"]
- Primary audience: [PERSONA, e.g. "VP Marketing at Series B-D SaaS"]
- Top 3 competitors: [LIST]
- Region / market: [REGION]
- Date context: [TODAY'S DATE]

Honesty constraint: you are simulating a fan-out, not generating it
from Google's actual model. Treat synthetics as directional. Mark any
synthetic where you are <50% confident with a "low-confidence" tag.
```

## Example seed → fan-out (reference output shape)

Seed: `best CRM for early-stage startups`

| # | Type | Query | Intent | Likely engines | Coverage test |
|---|---|---|---|---|---|
| 1 | Related | "what should a startup look for in a CRM" | Informational | ChatGPT, Perplexity (UGC-favored) | Does the page open with a 60-80 word direct answer to this? |
| 2 | Implicit | "when is a startup too early to need a CRM" | Informational | Claude, AIO | Is there a section answering "when do you need a CRM" with a clear threshold? |
| 3 | Comparative | "HubSpot vs Pipedrive for 5-person startup" | Commercial | ChatGPT, AI Mode | Comparison table present? |
| 4 | Recent | "best startup CRM 2026" | Commercial | ChatGPT, AIO (freshness-weighted) | Does the page have dateModified within 13 weeks? |
| 5 | Personalized | "CRM for solo founder doing outbound" | Commercial | ChatGPT (LinkedIn creator content), Perplexity (Reddit) | Is there a use-case variant for this persona? |
| 6 | Reformulation | "free CRM that won't slow us down later" | Commercial | ChatGPT | Does the page address scaling/migration pain? |
| 7 | Entity-Expanded | "is HubSpot for Startups program worth it" | Commercial | ChatGPT, Perplexity | Named-entity coverage of the program? |
| 8 | Procedural | "how to set up a CRM in week 1" | Informational | Claude, Gemini | Step-by-step section with HowTo schema? |
| 9 | Verification | "is HubSpot really free" | Informational | All | Direct yes/no answer in first 80 words? |

## Embedding into the audit flow

When the user asks for a GEO audit, run this fan-out *before* the page-content audit. The output of the fan-out becomes the **coverage rubric** the page audit scores against. This is what the doc means by "diagnostic-first": the audit knows what queries to test against, not just what schema to look for.

## Honest caveat

This prompt simulates the fan-out behavior described in Google's patent. It is not a call to Google's actual model. AI Mode's true synthetic-query generation is a black box. Use this as a *coverage-planning tool*, not as a deterministic prediction of which synthetics will fire on a given query.

## templates/audit_report.md (inlined)

# GEO Audit — [BRAND / DOMAIN]

**Audited:** [DATE]
**Audit type:** Full / Quick / Pillar-specific
**Engines in scope:** ChatGPT, Claude, Perplexity, AI Overviews, AI Mode, Gemini, Copilot

---

## 0. Honesty preamble

AI search is probabilistic. The same prompt produces different answers across sessions, users, temperatures, model versions, and days (Pedro Dias, *The Whole Point Was the Mess*). This audit reports observable retrieval-layer signals and produces **expected lift bands**, not deterministic ranking promises. Foundation models are frozen between training cuts — optimization affects retrieval and citation choice, not model weights (Peec AI).

Vendor-published numbers (AirOps's 13% schema lift, Discovered Labs' 23×, AthenaHQ's 30-day showdown) are treated as illustrative only.

---

## 1. Audit scores (with confidence bands)

Each pillar 0–20. Total 0–100. Always reported as `score ± band, p=confidence`.

| Pillar | Score | Confidence | Top gap |
|---|---|---|---|
| Be retrievable | __ ± _, p=_._ | | |
| Be answer-shaped | __ ± _, p=_._ | | |
| Be an entity | __ ± _, p=_._ | | |
| Be co-cited | __ ± _, p=_._ | | |
| Measure honestly | __ ± _, p=_._ | | |
| **TOTAL** | **__ ± _, p=_._** | | |

Confidence rubric:
- **p=0.8** — direct observation (robots.txt fetched, schema parsed, pages crawled)
- **p=0.6** — sampled observation (5–10 pages tested, 10-prompt visibility sweep)
- **p=0.4** — inferred from external data (citation-share studies, vendor benchmarks)
- **p=0.2** — speculative (engine behavior in unobserved conditions)

---

## 2. Retrievability findings

**robots.txt status:** [found / missing]

**Crawler matrix vs Q2 2026 default stance:**

| UA | Default | Current | Action |
|---|---|---|---|
| GPTBot | block | _ | _ |
| OAI-SearchBot | allow | _ | _ |
| ChatGPT-User | allow | _ | _ |
| ClaudeBot | block | _ | _ |
| anthropic-ai | block | _ | _ |
| Claude-Web | allow | _ | _ |
| PerplexityBot | allow | _ | _ |
| Perplexity-User | allow | _ | _ |
| Google-Extended | block | _ | _ |
| Googlebot | allow | _ | _ |
| Bingbot | allow | _ | _ |
| Applebot | allow | _ | _ |
| Applebot-Extended | block | _ | _ |
| CCBot | block | _ | _ |
| Bytespider | block | _ | _ |
| Amazonbot | allow | _ | _ |

**llms.txt:** [present / absent / malformed]

**Sitemap:** [present / absent]

**SSR / JS-heavy gaps:** [list any pages where the meaningful content is JS-rendered and unlikely to be parsed by AI crawlers]

**Cloudflare/Perplexity stealth-crawler note:** Perplexity has been documented to crawl under undeclared UAs and rotating IPs (Cloudflare, Aug 2025). robots.txt alone cannot enforce a Perplexity block. If Perplexity blocking is a goal, add WAF / fingerprint-based rules.

---

## 3. Answer-shape findings (sample of 5 pages)

| URL | Word count | BLUF (40-120w) | Ski-ramp 0-3 | 40-120w paras % | Stats / 1k | Quotes | Freshness |
|---|---|---|---|---|---|---|---|
| | | | | | | | |
| | | | | | | | |
| | | | | | | | |
| | | | | | | | |
| | | | | | | | |

**Princeton KDD 2024 lift moves to apply (in priority order):**
1. Cite Sources (~+40% visibility)
2. Statistics Addition (~+37%)
3. Quotation Addition (~+30%)
4. Authoritative Tone (~+25%)
5. Avoid keyword stuffing — tested *below baseline*.

**Word-count fit:** [SaaS/editorial 5-10K words; finance INVERTS, target 5-10K or <2K; ecom variable]

---

## 4. Entity findings

| Signal | Status |
|---|---|
| Wikidata item exists | yes / no — [Q-ID if yes] |
| Wikipedia article exists | yes / no |
| Schema.org Organization on homepage | yes / no |
| sameAs chain length | _ entries |
| sameAs links to Wikidata | yes / no |
| sameAs links to Wikipedia | yes / no |
| sameAs links to LinkedIn / Crunchbase / GitHub / G2 / YouTube | _ of 5 |
| Brand name consistent across 7+ authoritative sources | yes / no |
| Knowledge Panel triggered (Google "[brand]") | yes / no |

**If no Wikidata item:** the entity-establishment workflow comes BEFORE on-page optimization. Sequence: Wikidata item (P31 + P279 + P856) → 7+ authoritative source mentions → Wikipedia article (if notability threshold met) → sameAs chain → on-page schema.

---

## 5. Co-citation findings

| Channel | 2026 weight | Current presence | Gap |
|---|---|---|---|
| YouTube (~16%, #1 cited domain Q1 2026) | high | | |
| LinkedIn (~14% on ChatGPT/AI Mode; creators > pages, 59% creator share) | high | | |
| Reddit (~10% — collapsed on ChatGPT Sept 2025; still strong on Perplexity / AIO) | medium | | |
| Wikipedia (collapsed on ChatGPT to <20%; strong on Perplexity / Gemini) | medium | | |
| G2 (post-Capterra/SoftwareAdvice/GetApp consolidation Feb 2026) | high for B2B SaaS | | |
| Trade press (NYT / Forbes / NIH — Claude favors legacy journalism) | medium | | |
| Industry-specific UGC (Stack Overflow, Dribbble, Behance, etc.) | varies | | |

---

## 6. Visibility sample (10 prompts × 7 engines)

| Prompt | ChatGPT | Claude | Perplexity | AIO | AI Mode | Gemini | Copilot |
|---|---|---|---|---|---|---|---|
| 1. | cited / not / position | | | | | | |
| 2. | | | | | | | |
| 3. | | | | | | | |
| 4. | | | | | | | |
| 5. | | | | | | | |
| 6. | | | | | | | |
| 7. | | | | | | | |
| 8. | | | | | | | |
| 9. | | | | | | | |
| 10. | | | | | | | |
| **% cited** | _% | _% | _% | _% | _% | _% | _% |

**Citation Rate (composite):** _% across 70 engine-query pairs.
**Share of Voice vs top 3 competitors:** _.
**Confidence band:** ± _% (n=10 is low; recommend n=50+ for stable share-of-voice).

---

## 7. Prioritized 30-day plan

Ordered by `(expected lift × confidence) / effort`. Each item carries an expected band and a confidence note.

### Week 1 — retrievability + entity foundation
- [ ] Item 1: [action]. Expected: [+_% to +_%, p=_._]. Effort: [S/M/L].
- [ ] Item 2: [action]. Expected: [_]. Effort: [_].

### Week 2 — answer-shape on the top 5 pages
- [ ] [action]
- [ ] [action]

### Week 3 — co-citation moves
- [ ] [action]
- [ ] [action]

### Week 4 — measurement + freshness loop
- [ ] [action]
- [ ] [action]

---

## 8. Stop conditions / decisions

- ☐ Page already scores ≥85/100 AND ranks classic top-10 → STOP optimizing this page.
- ☐ Top-30 citation share held by ≥3 unmovable domains AND no Wikidata item yet → PIVOT to entity establishment first.
- ☐ Page is finance/legal/regulated AND >10K words → SHRINK to 5-10K or <2K (Indig finance inversion).
- ☐ Topic's "30 seats" filled by entities you cannot displace in 90 days → PICK A DIFFERENT TOPIC.

---

## 9. What this audit deliberately did NOT promise

- No specific citation count target. Citations are probabilistic.
- No deterministic per-engine ranking promise.
- No reliance on llms.txt as a primary citation lever (ALLMO 2026: unproven).
- No reliance on vendor self-published lift numbers as load-bearing evidence.
- No promise that GSC's *Web* totals are clean (they include AI Mode without a filter).

---

## 10. Measurement next steps

| Tool | Why | When |
|---|---|---|
| HubSpot AEO Grader | free baseline | now |
| GSC + GA4 with AI-referral channels | first-party | now |
| Otterly ($27-79/mo) or Peec AI (€89/mo+) | per-engine citation tracking | when budget exists |
| Profound or AirOps | enterprise multi-engine + content ops | when scaling |
| Ahrefs Brand Radar / Semrush AI Toolkit | if already on those stacks | now |

KPIs to track monthly:
- Citation Rate (% of buyer queries where you appear, per engine)
- Share of Voice vs named competitors
- Sentiment + Position when cited
- AI-referred MQL/SQL volume (HubSpot "LLM Referred")
- Pipeline contribution from AI-referred sessions

---

*Generated by `geo-ai-search` skill. Refresh the `references/changelog_2026.md` section below monthly.*

## scripts/geo_audit.py (inlined — save as geo_audit.py to run)

The script the commands above call is inlined here verbatim — upstream `geo-ai-search/scripts/geo_audit.py`, MIT, benjaminard/storyskills @ f97d643db5850eb5c4e4d17c4894274b3c120db6. Audited 28 Nov 2026 (see `audit-skrip-r5-r9.md` in the katalog-v8 log): standard library only; GET-only fetch of the operator's domain (robots.txt, llms.txt, sitemap.xml) plus operator-supplied sample pages, 15 s timeout, identifying User-Agent — the skill's documented audit function; no POST, no credentials, no subprocess, no eval/exec; it writes nothing (stdout only). BINDER ships skills as text only, so there is no separate `scripts/geo_audit.py` file: save the block below as `geo_audit.py` in this skill's folder first, then run the commands above against the saved file.

```python
#!/usr/bin/env python3
"""
geo_audit.py — diagnostic-first GEO audit.

Fetches robots.txt and llms.txt, parses them against the 18-UA matrix
(Q2 2026), and optionally scores sample pages on BLUF / ski-ramp /
paragraph length / schema presence / freshness.

Usage:
    python3 geo_audit.py https://example.com
    python3 geo_audit.py https://example.com --pages https://example.com/about https://example.com/pricing

Stdlib-only. No external dependencies.
"""
from __future__ import annotations

import argparse
import json
import re
import sys
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from html.parser import HTMLParser
from typing import Iterable

USER_AGENT = "geo-audit/1.0 (+https://llmstxt.org)"
TIMEOUT = 15

AI_UAS = [
    ("GPTBot", "OpenAI training", "block"),
    ("OAI-SearchBot", "OpenAI citation/search", "allow"),
    ("ChatGPT-User", "OpenAI on-demand fetch", "allow"),
    ("ClaudeBot", "Anthropic crawler (now most-blocked AI UA after CCBot)", "block"),
    ("anthropic-ai", "Anthropic", "block"),
    ("Claude-Web", "Anthropic web", "allow"),
    ("PerplexityBot", "Perplexity citation", "allow"),
    ("Perplexity-User", "Perplexity user-action", "allow"),
    ("Google-Extended", "Gemini training opt-out", "block"),
    ("Googlebot", "Google search + AIO", "allow"),
    ("Bingbot", "Microsoft Copilot + Bing", "allow"),
    ("Applebot", "Apple Intelligence", "allow"),
    ("Applebot-Extended", "Apple training opt-out", "block"),
    ("CCBot", "Common Crawl", "block"),
    ("Bytespider", "ByteDance", "block"),
    ("Meta-ExternalAgent", "Meta", "neutral"),
    ("Amazonbot", "Amazon Rufus", "allow"),
    ("Diffbot", "3rd-party crawler", "neutral"),
]


def fetch(url: str) -> tuple[int, str]:
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    try:
        with urllib.request.urlopen(req, timeout=TIMEOUT) as resp:
            body = resp.read().decode("utf-8", errors="replace")
            return resp.status, body
    except urllib.error.HTTPError as e:
        return e.code, ""
    except (urllib.error.URLError, TimeoutError, ConnectionError) as e:
        return 0, f"__error__: {e}"


def parse_robots(body: str) -> dict[str, dict[str, list[str]]]:
    """Returns {ua: {"allow": [...], "disallow": [...]}}. Wildcards preserved."""
    rules: dict[str, dict[str, list[str]]] = {}
    current: list[str] = []
    for raw in body.splitlines():
        line = raw.split("#", 1)[0].strip()
        if not line:
            current = []
            continue
        if ":" not in line:
            continue
        key, _, val = line.partition(":")
        key = key.strip().lower()
        val = val.strip()
        if key == "user-agent":
            current = [val]
            rules.setdefault(val, {"allow": [], "disallow": []})
        elif key == "allow" and current:
            for ua in current:
                rules.setdefault(ua, {"allow": [], "disallow": []})
                rules[ua]["allow"].append(val)
        elif key == "disallow" and current:
            for ua in current:
                rules.setdefault(ua, {"allow": [], "disallow": []})
                rules[ua]["disallow"].append(val)
    return rules


def ua_status(rules: dict[str, dict[str, list[str]]], ua: str) -> str:
    """Returns 'allowed', 'blocked', 'partial', or 'no rule'."""
    target = next((k for k in rules if k.lower() == ua.lower()), None)
    if target is None:
        wildcard = rules.get("*")
        if wildcard and "/" in wildcard.get("disallow", []):
            return "blocked (via *)"
        return "no rule"
    r = rules[target]
    if "/" in r["disallow"] and not r["allow"]:
        return "blocked"
    if r["allow"] and not r["disallow"]:
        return "allowed"
    if r["disallow"] and r["allow"]:
        return "partial"
    if not r["disallow"]:
        return "allowed (no disallow)"
    return "partial"


class TextExtractor(HTMLParser):
    SKIP = {"script", "style", "noscript", "svg"}

    def __init__(self) -> None:
        super().__init__()
        self.parts: list[str] = []
        self.paragraphs: list[str] = []
        self._buf: list[str] = []
        self._skip = 0
        self.jsonld_blocks: list[str] = []
        self._in_jsonld = False
        self._jsonld_buf: list[str] = []
        self.title = ""
        self._in_title = False
        self.h1: list[str] = []
        self._in_h1 = False
        self.meta_dates: dict[str, str] = {}

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        a = dict(attrs)
        if tag in self.SKIP:
            if tag == "script" and a.get("type", "").lower() == "application/ld+json":
                self._in_jsonld = True
                self._jsonld_buf = []
            else:
                self._skip += 1
        elif tag == "p":
            self._buf = []
        elif tag == "title":
            self._in_title = True
        elif tag == "h1":
            self._in_h1 = True
        elif tag == "meta":
            name = (a.get("name") or a.get("property") or "").lower()
            content = a.get("content") or ""
            if name in {
                "article:published_time", "article:modified_time",
                "datepublished", "datemodified", "last-modified",
                "og:updated_time", "publication_date",
            }:
                self.meta_dates[name] = content

    def handle_endtag(self, tag: str) -> None:
        if tag in self.SKIP:
            if tag == "script" and self._in_jsonld:
                self.jsonld_blocks.append("".join(self._jsonld_buf))
                self._in_jsonld = False
            else:
                self._skip = max(0, self._skip - 1)
        elif tag == "p":
            text = " ".join("".join(self._buf).split())
            if text:
                self.paragraphs.append(text)
                self.parts.append(text)
            self._buf = []
        elif tag == "title":
            self._in_title = False
        elif tag == "h1":
            self._in_h1 = False

    def handle_data(self, data: str) -> None:
        if self._in_jsonld:
            self._jsonld_buf.append(data)
            return
        if self._skip:
            return
        self._buf.append(data)
        if self._in_title:
            self.title += data
        if self._in_h1:
            self.h1.append(data)


def score_page(url: str, html: str) -> dict:
    ext = TextExtractor()
    try:
        ext.feed(html)
    except Exception as e:
        return {"url": url, "error": f"parse failed: {e}"}

    paragraphs = ext.paragraphs
    full_text = " ".join(ext.parts)
    word_count = len(full_text.split())
    first_third = full_text[: max(1, len(full_text) // 3)]
    first_third_words = len(first_third.split())

    bluf_lead = " ".join(paragraphs[:1]) if paragraphs else ""
    bluf_words = len(bluf_lead.split())
    bluf_score = 1 if 40 <= bluf_words <= 120 else 0

    in_range = sum(1 for p in paragraphs if 40 <= len(p.split()) <= 120)
    para_compliance = round(100 * in_range / len(paragraphs), 1) if paragraphs else 0.0

    ski_ramp = 0
    if word_count:
        ratio = first_third_words / max(1, word_count)
        if ratio >= 0.45:
            ski_ramp = 3
        elif ratio >= 0.35:
            ski_ramp = 2
        elif ratio >= 0.28:
            ski_ramp = 1

    schemas = []
    has_org = has_faq = has_sameas = wikidata = False
    for block in ext.jsonld_blocks:
        try:
            obj = json.loads(block)
        except json.JSONDecodeError:
            continue
        candidates = obj if isinstance(obj, list) else [obj]
        if isinstance(obj, dict) and "@graph" in obj:
            candidates = obj["@graph"]
        for c in candidates:
            if not isinstance(c, dict):
                continue
            t = c.get("@type", "")
            types = t if isinstance(t, list) else [t]
            schemas.extend(types)
            if "Organization" in types:
                has_org = True
                same = c.get("sameAs") or []
                if same:
                    has_sameas = True
                    if any("wikidata.org" in s.lower() for s in same):
                        wikidata = True
            if "FAQPage" in types:
                has_faq = True

    fresh = "unknown"
    for v in ext.meta_dates.values():
        try:
            d = datetime.fromisoformat(v.replace("Z", "+00:00"))
            age = (datetime.now(timezone.utc) - d).days
            fresh = f"{age} days old"
            break
        except ValueError:
            continue

    stats_count = len(re.findall(r"\b\d+(?:\.\d+)?\s*(?:%|percent|million|billion|x)\b", full_text, re.I))
    stats_density = round(1000 * stats_count / max(1, word_count), 2)

    quote_count = len(re.findall(r"[\"“][^\"”]{20,}[\"”]", full_text))

    return {
        "url": url,
        "word_count": word_count,
        "paragraphs": len(paragraphs),
        "bluf_present": bluf_score,
        "bluf_lead_words": bluf_words,
        "ski_ramp_0_3": ski_ramp,
        "paragraph_40_120_pct": para_compliance,
        "schemas_found": sorted(set(s for s in schemas if s)),
        "org_schema": has_org,
        "sameas_present": has_sameas,
        "wikidata_linked": wikidata,
        "faq_schema": has_faq,
        "freshness": fresh,
        "stats_per_1k_words": stats_density,
        "quotes_count": quote_count,
        "title": ext.title.strip(),
    }


def audit(domain: str, sample_pages: Iterable[str] = ()) -> dict:
    parsed = urllib.parse.urlparse(domain if "://" in domain else f"https://{domain}")
    base = f"{parsed.scheme}://{parsed.netloc}"

    robots_status, robots_body = fetch(f"{base}/robots.txt")
    llms_status, llms_body = fetch(f"{base}/llms.txt")
    sitemap_status, _ = fetch(f"{base}/sitemap.xml")

    rules = parse_robots(robots_body) if robots_status == 200 else {}
    ua_table = []
    for ua, purpose, default in AI_UAS:
        status = ua_status(rules, ua) if rules else "no robots.txt"
        deviates = (
            (default == "block" and "block" not in status)
            or (default == "allow" and "block" in status)
        )
        ua_table.append({
            "ua": ua, "purpose": purpose,
            "default_q2_2026": default, "current": status,
            "deviates_from_default": deviates,
        })

    pages = []
    for url in sample_pages:
        code, html = fetch(url)
        if code == 200 and not html.startswith("__error__"):
            pages.append(score_page(url, html))
        else:
            pages.append({"url": url, "error": f"fetch failed (status={code})"})

    return {
        "audit_target": base,
        "audited_at_utc": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "robots_txt": {"status": robots_status, "found": robots_status == 200},
        "llms_txt": {
            "status": llms_status,
            "found": llms_status == 200,
            "byte_size": len(llms_body) if llms_status == 200 else 0,
        },
        "sitemap_xml": {"status": sitemap_status, "found": sitemap_status == 200},
        "ua_matrix": ua_table,
        "pages_sampled": pages,
        "honesty_note": (
            "AI search is probabilistic. The same prompt produces different answers "
            "across sessions, users, temperatures, model versions, and days "
            "(Pedro Dias). This audit reports observable retrieval-layer signals; "
            "treat any lift implication as directional, not deterministic."
        ),
    }


def main() -> int:
    p = argparse.ArgumentParser(description="Diagnostic-first GEO audit.")
    p.add_argument("domain", help="Site to audit, e.g. https://example.com")
    p.add_argument("--pages", nargs="*", default=[], help="Sample page URLs to score")
    p.add_argument("--json", action="store_true", help="Emit JSON only (no human summary)")
    args = p.parse_args()

    report = audit(args.domain, args.pages)

    if args.json:
        print(json.dumps(report, indent=2))
        return 0

    print(f"\nGEO audit — {report['audit_target']} ({report['audited_at_utc']})")
    print("=" * 72)
    r = report["robots_txt"]; l = report["llms_txt"]; s = report["sitemap_xml"]
    print(f"  robots.txt  : {'found' if r['found'] else 'MISSING'} (status {r['status']})")
    print(f"  llms.txt    : {'found' if l['found'] else 'absent'} (status {l['status']})")
    print(f"  sitemap.xml : {'found' if s['found'] else 'MISSING'} (status {s['status']})")

    print("\nAI crawler matrix (vs Q2 2026 default stance):")
    print("-" * 72)
    print(f"  {'UA':<22} {'default':<9} {'current':<28} {'deviates'}")
    for row in report["ua_matrix"]:
        flag = "!" if row["deviates_from_default"] else " "
        print(f"  {row['ua']:<22} {row['default_q2_2026']:<9} {row['current']:<28} {flag}")

    if report["pages_sampled"]:
        print("\nSampled pages:")
        print("-" * 72)
        for p in report["pages_sampled"]:
            if "error" in p:
                print(f"  ! {p['url']}: {p['error']}")
                continue
            print(f"\n  {p['url']}")
            print(f"    title           : {p['title'][:80]}")
            print(f"    word_count      : {p['word_count']}")
            print(f"    BLUF (lead 40-120 words) : {'yes' if p['bluf_present'] else 'NO'} ({p['bluf_lead_words']} words)")
            print(f"    ski-ramp (0-3)  : {p['ski_ramp_0_3']}")
            print(f"    paragraphs 40-120 words  : {p['paragraph_40_120_pct']}%")
            print(f"    JSON-LD types   : {', '.join(p['schemas_found']) or 'none'}")
            print(f"    Org/sameAs/Wikidata      : {p['org_schema']}/{p['sameas_present']}/{p['wikidata_linked']}")
            print(f"    FAQPage schema  : {p['faq_schema']}")
            print(f"    freshness       : {p['freshness']}")
            print(f"    stats per 1k    : {p['stats_per_1k_words']}")
            print(f"    inline quotes   : {p['quotes_count']}")

    print(f"\nNote: {report['honesty_note']}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/schema_validator.py (inlined — save as schema_validator.py to run)

The script the commands above call is inlined here verbatim — upstream `geo-ai-search/scripts/schema_validator.py`, MIT, benjaminard/storyskills @ f97d643db5850eb5c4e4d17c4894274b3c120db6. Audited 28 Nov 2026 (see `audit-skrip-r5-r9.md` in the katalog-v8 log): standard library only; GET-only fetch of one operator-supplied URL, 15 s timeout; it parses the page's JSON-LD locally with json.loads (no eval) and writes nothing (stdout only); no subprocess, no credentials. BINDER ships skills as text only, so there is no separate `scripts/schema_validator.py` file: save the block below as `schema_validator.py` in this skill's folder first, then run the commands above against the saved file.

```python
#!/usr/bin/env python3
"""
schema_validator.py — extract and validate JSON-LD on a page.

Pulls every <script type="application/ld+json"> block from a URL,
parses each, and audits Organization / Person / Product / Article /
FAQPage / SoftwareApplication / WebSite types against GEO-relevant
checks:

  - Org has sameAs and the sameAs chain includes Wikidata
  - sameAs chain length (target: >=4 high-authority destinations)
  - Org has logo, url, description, foundingDate
  - Article has datePublished AND dateModified, freshness within 13 weeks
  - FAQPage has >=3 questions
  - Product has aggregateRating + brand

Usage:
    python3 schema_validator.py https://example.com
    python3 schema_validator.py https://example.com --json

Stdlib-only.
"""
from __future__ import annotations

import argparse
import json
import re
import sys
import urllib.error
import urllib.request
from datetime import datetime, timezone
from html.parser import HTMLParser

USER_AGENT = "geo-schema-validator/1.0"
TIMEOUT = 15

HIGH_AUTH_HOSTS = {
    "wikidata.org": "Wikidata",
    "wikipedia.org": "Wikipedia",
    "linkedin.com": "LinkedIn",
    "crunchbase.com": "Crunchbase",
    "github.com": "GitHub",
    "g2.com": "G2",
    "youtube.com": "YouTube",
    "x.com": "X",
    "twitter.com": "X (legacy)",
    "facebook.com": "Facebook",
    "instagram.com": "Instagram",
    "producthunt.com": "Product Hunt",
    "trustpilot.com": "Trustpilot",
    "capterra.com": "Capterra (now G2)",
    "softwareadvice.com": "Software Advice (now G2)",
    "getapp.com": "GetApp (now G2)",
}


class JsonLdExtractor(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self.blocks: list[str] = []
        self._in_block = False
        self._buf: list[str] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag == "script":
            a = dict(attrs)
            if (a.get("type") or "").lower() == "application/ld+json":
                self._in_block = True
                self._buf = []

    def handle_endtag(self, tag: str) -> None:
        if tag == "script" and self._in_block:
            self.blocks.append("".join(self._buf))
            self._in_block = False

    def handle_data(self, data: str) -> None:
        if self._in_block:
            self._buf.append(data)


def fetch(url: str) -> tuple[int, str]:
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    try:
        with urllib.request.urlopen(req, timeout=TIMEOUT) as resp:
            return resp.status, resp.read().decode("utf-8", errors="replace")
    except urllib.error.HTTPError as e:
        return e.code, ""
    except (urllib.error.URLError, TimeoutError, ConnectionError) as e:
        return 0, f"__error__: {e}"


def extract_jsonld(html: str) -> list[dict | list]:
    ext = JsonLdExtractor()
    try:
        ext.feed(html)
    except Exception:
        pass
    out: list[dict | list] = []
    for raw in ext.blocks:
        cleaned = re.sub(r"^\s*<!\[CDATA\[", "", raw)
        cleaned = re.sub(r"\]\]>\s*$", "", cleaned)
        try:
            out.append(json.loads(cleaned))
        except json.JSONDecodeError as e:
            out.append({"__parse_error__": str(e), "__raw__": raw[:200]})
    return out


def flatten(obj) -> list[dict]:
    """Flatten arrays + @graph into list of typed dicts."""
    items: list[dict] = []
    if isinstance(obj, list):
        for x in obj:
            items.extend(flatten(x))
    elif isinstance(obj, dict):
        if "@graph" in obj and isinstance(obj["@graph"], list):
            items.extend(flatten(obj["@graph"]))
        else:
            items.append(obj)
    return items


def types_of(item: dict) -> list[str]:
    t = item.get("@type", "")
    return t if isinstance(t, list) else [t] if t else []


def host_of(url: str) -> str:
    try:
        from urllib.parse import urlparse
        h = urlparse(url).netloc.lower()
        return h[4:] if h.startswith("www.") else h
    except Exception:
        return ""


def check_organization(item: dict) -> dict:
    findings: list[str] = []
    same_as = item.get("sameAs") or []
    if isinstance(same_as, str):
        same_as = [same_as]

    matched_authority: dict[str, str] = {}
    for url in same_as:
        h = host_of(url)
        for known, label in HIGH_AUTH_HOSTS.items():
            if h.endswith(known):
                matched_authority[label] = url
                break

    has_wikidata = "Wikidata" in matched_authority
    has_wikipedia = "Wikipedia" in matched_authority

    if not same_as:
        findings.append("CRITICAL: no sameAs chain — entity is not linked to external authorities")
    elif len(same_as) < 4:
        findings.append(f"sameAs chain has {len(same_as)} entries; target >=4 high-authority destinations")

    if not has_wikidata:
        findings.append("CRITICAL: sameAs does not link to Wikidata (Knowledge Panel + entity grounding signal)")
    if not has_wikipedia:
        findings.append("sameAs does not link to Wikipedia (high citation-weight on Perplexity / Gemini)")

    for required in ("name", "url", "logo", "description"):
        if not item.get(required):
            findings.append(f"missing recommended field: {required}")
    if not item.get("foundingDate"):
        findings.append("missing foundingDate (helps with entity disambiguation)")

    return {
        "type": "Organization",
        "name": item.get("name"),
        "sameAs_count": len(same_as),
        "linked_authorities": sorted(matched_authority.keys()),
        "has_wikidata": has_wikidata,
        "has_wikipedia": has_wikipedia,
        "findings": findings,
    }


def parse_iso(s: str) -> datetime | None:
    if not s:
        return None
    try:
        return datetime.fromisoformat(s.replace("Z", "+00:00"))
    except ValueError:
        return None


def check_article(item: dict) -> dict:
    findings: list[str] = []
    pub = parse_iso(item.get("datePublished") or "")
    mod = parse_iso(item.get("dateModified") or "")
    if not pub:
        findings.append("CRITICAL: missing or unparseable datePublished")
    if not mod:
        findings.append("missing dateModified (freshness signal)")
    if mod:
        age_days = (datetime.now(timezone.utc) - mod).days
        if age_days > 91:
            findings.append(f"stale: dateModified is {age_days} days old (target: <91 days for the 13-week rule)")
    if not item.get("author"):
        findings.append("missing author (E-E-A-T signal)")
    if not item.get("headline"):
        findings.append("missing headline")
    return {
        "type": "Article",
        "headline": item.get("headline"),
        "datePublished": item.get("datePublished"),
        "dateModified": item.get("dateModified"),
        "findings": findings,
    }


def check_faqpage(item: dict) -> dict:
    findings: list[str] = []
    qs = item.get("mainEntity") or []
    if isinstance(qs, dict):
        qs = [qs]
    if len(qs) < 3:
        findings.append(f"FAQPage has {len(qs)} questions; target >=3 (and chunk-shaped 40-120 word answers)")
    return {"type": "FAQPage", "questions": len(qs), "findings": findings}


def check_product(item: dict) -> dict:
    findings: list[str] = []
    if not item.get("aggregateRating"):
        findings.append("missing aggregateRating (review schema is a strong AI-search signal for ecom/SaaS)")
    if not item.get("brand"):
        findings.append("missing brand")
    if not item.get("description"):
        findings.append("missing description")
    return {"type": "Product", "name": item.get("name"), "findings": findings}


def validate(jsonld_objects: list) -> dict:
    items = []
    for obj in jsonld_objects:
        items.extend(flatten(obj))

    type_counts: dict[str, int] = {}
    reports: list[dict] = []

    for item in items:
        if "__parse_error__" in item:
            reports.append({"type": "PARSE_ERROR", "error": item["__parse_error__"]})
            continue
        ts = types_of(item)
        for t in ts:
            type_counts[t] = type_counts.get(t, 0) + 1
        if "Organization" in ts or "Corporation" in ts or "LocalBusiness" in ts:
            reports.append(check_organization(item))
        elif any(t in ts for t in ("Article", "BlogPosting", "NewsArticle", "TechArticle")):
            reports.append(check_article(item))
        elif "FAQPage" in ts:
            reports.append(check_faqpage(item))
        elif any(t in ts for t in ("Product", "SoftwareApplication")):
            reports.append(check_product(item))

    overall_findings: list[str] = []
    if not type_counts:
        overall_findings.append("CRITICAL: no JSON-LD found on this page")
    else:
        if not any(t in type_counts for t in ("Organization", "Corporation", "LocalBusiness")):
            overall_findings.append("no Organization-class schema (entity grounding gap)")
        if "WebSite" not in type_counts:
            overall_findings.append("no WebSite schema (missing search-action signal)")

    return {
        "schema_types_present": type_counts,
        "per_item_reports": reports,
        "overall_findings": overall_findings,
    }


def main() -> int:
    p = argparse.ArgumentParser(description="Validate JSON-LD on a page.")
    p.add_argument("url")
    p.add_argument("--json", action="store_true")
    args = p.parse_args()

    code, html = fetch(args.url)
    if code != 200:
        print(f"error: fetch failed (status={code})", file=sys.stderr)
        return 1

    blocks = extract_jsonld(html)
    report = {
        "url": args.url,
        "jsonld_blocks_found": len(blocks),
        "validation": validate(blocks),
    }

    if args.json:
        print(json.dumps(report, indent=2))
        return 0

    print(f"\nSchema audit — {args.url}")
    print("=" * 72)
    print(f"  JSON-LD blocks found: {report['jsonld_blocks_found']}")

    v = report["validation"]
    print(f"  Schema types present: {dict(v['schema_types_present']) or 'NONE'}")

    if v["overall_findings"]:
        print("\n  Overall findings:")
        for f in v["overall_findings"]:
            print(f"    - {f}")

    for r in v["per_item_reports"]:
        print(f"\n  [{r['type']}] {r.get('name') or r.get('headline') or ''}")
        if "linked_authorities" in r:
            print(f"    linked authorities: {', '.join(r['linked_authorities']) or 'none'}")
            print(f"    Wikidata: {r['has_wikidata']}    Wikipedia: {r['has_wikipedia']}")
        if "questions" in r:
            print(f"    questions: {r['questions']}")
        if "datePublished" in r:
            print(f"    published: {r['datePublished']}    modified: {r['dateModified']}")
        for f in r.get("findings", []):
            print(f"    - {f}")

    print("\nNote: schema fixes the retrieval-layer signals an audit can detect.")
    print("      Citation outcomes remain probabilistic. Expect lift bands, not promises.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/llms_txt_generator.py (inlined — save as llms_txt_generator.py to run)

The script the commands above call is inlined here verbatim — upstream `geo-ai-search/scripts/llms_txt_generator.py`, MIT, benjaminard/storyskills @ f97d643db5850eb5c4e4d17c4894274b3c120db6. Audited 28 Nov 2026 (see `audit-skrip-r5-r9.md` in the katalog-v8 log): standard library only; GET-only fetch of the operator-supplied sitemap URL (or a local file read), recursing one level into sitemap-index entries from that sitemap; it writes only to the operator's --out path (stdout by default); no subprocess, no credentials, no eval/exec. BINDER ships skills as text only, so there is no separate `scripts/llms_txt_generator.py` file: save the block below as `llms_txt_generator.py` in this skill's folder first, then run the commands above against the saved file.

```python
#!/usr/bin/env python3
"""
llms_txt_generator.py — generate an llms.txt skeleton from a sitemap.

Reads a sitemap (HTTP URL or local file), groups URLs by path heuristic,
and emits an llms.txt skeleton per llmstxt.org spec.

Honest caveat printed in output: ALLMO 2026 found no measurable
correlation between llms.txt and AI citation rankings. Ship it because
it's low-cost / low-risk, NOT because it lifts citations.

Usage:
    python3 llms_txt_generator.py https://example.com/sitemap.xml
    python3 llms_txt_generator.py https://example.com/sitemap.xml --name "Acme Co" --tagline "B2B widget platform"
    python3 llms_txt_generator.py path/to/sitemap.xml --max-per-section 25

Stdlib-only. Handles sitemap-index files (recurses one level).
"""
from __future__ import annotations

import argparse
import sys
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from collections import defaultdict
from pathlib import Path

USER_AGENT = "geo-llms-txt-generator/1.0"
TIMEOUT = 15
NS = {"sm": "http://www.sitemaps.org/schemas/sitemap/0.9"}


SECTION_RULES: list[tuple[str, list[str]]] = [
    ("Documentation", ["/docs", "/documentation", "/guide", "/reference", "/api"]),
    ("Product", ["/product", "/features", "/platform", "/solutions"]),
    ("Pricing", ["/pricing", "/plans"]),
    ("Comparisons", ["/vs/", "/compare", "/alternative", "/comparison"]),
    ("Original research", ["/research", "/report", "/study", "/whitepaper", "/data"]),
    ("Customers", ["/customers", "/case-stud", "/case_stud", "/stories"]),
    ("Blog", ["/blog", "/posts", "/article", "/news"]),
    ("Help", ["/help", "/support", "/faq"]),
    ("Legal", ["/legal", "/privacy", "/terms", "/security"]),
]


def fetch(url: str) -> str:
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(req, timeout=TIMEOUT) as resp:
        return resp.read().decode("utf-8", errors="replace")


def load(source: str) -> str:
    if source.startswith(("http://", "https://")):
        return fetch(source)
    return Path(source).read_text(encoding="utf-8")


def parse_sitemap(xml_text: str) -> tuple[list[str], list[str]]:
    """Returns (urls, sub_sitemaps). Handles both <urlset> and <sitemapindex>."""
    try:
        root = ET.fromstring(xml_text)
    except ET.ParseError:
        return [], []
    tag = root.tag.split("}", 1)[-1]
    urls: list[str] = []
    subs: list[str] = []
    if tag == "urlset":
        for u in root.findall("sm:url/sm:loc", NS):
            if u.text:
                urls.append(u.text.strip())
    elif tag == "sitemapindex":
        for s in root.findall("sm:sitemap/sm:loc", NS):
            if s.text:
                subs.append(s.text.strip())
    return urls, subs


def collect_urls(source: str, depth_limit: int = 1) -> list[str]:
    seen: set[str] = set()
    urls: list[str] = []
    queue: list[tuple[str, int]] = [(source, 0)]
    while queue:
        src, depth = queue.pop(0)
        if src in seen:
            continue
        seen.add(src)
        try:
            text = load(src)
        except Exception as e:
            print(f"# warning: failed to load {src}: {e}", file=sys.stderr)
            continue
        page_urls, sub_sitemaps = parse_sitemap(text)
        urls.extend(page_urls)
        if depth < depth_limit:
            for s in sub_sitemaps:
                queue.append((s, depth + 1))
    return urls


def categorize(url: str) -> str:
    path = urllib.parse.urlparse(url).path.lower()
    if path in ("", "/"):
        return "_home"
    for section, patterns in SECTION_RULES:
        if any(pat in path for pat in patterns):
            return section
    return "Other"


def slug_to_title(url: str) -> str:
    path = urllib.parse.urlparse(url).path.rstrip("/")
    if not path:
        return "Home"
    last = path.rsplit("/", 1)[-1]
    return last.replace("-", " ").replace("_", " ").strip().title() or "Home"


def render(
    name: str, tagline: str, sections: dict[str, list[str]], max_per: int
) -> str:
    lines: list[str] = []
    lines.append(f"# {name}")
    lines.append("")
    lines.append(f"> {tagline}")
    lines.append("")
    lines.append("<!--")
    lines.append("  Generated by geo-ai-search skill.")
    lines.append("  Honest caveat: ALLMO 2026 found no measurable correlation between")
    lines.append("  llms.txt and AI citation rankings. This is low-cost / low-risk")
    lines.append("  hygiene, not a primary lever. Replace section descriptions with")
    lines.append("  60-80 word summaries before publishing.")
    lines.append("-->")
    lines.append("")

    if "_home" in sections:
        for u in sections["_home"][:1]:
            lines.append("## Core")
            lines.append(f"- [Home]({u}): [60-80 word definition of who you are]")
            lines.append("")
        del sections["_home"]

    preferred_order = [s for s, _ in SECTION_RULES] + ["Other"]
    for section in preferred_order:
        if section not in sections:
            continue
        urls = sections[section][:max_per]
        if not urls:
            continue
        lines.append(f"## {section}")
        for u in urls:
            title = slug_to_title(u)
            lines.append(f"- [{title}]({u}): [short summary]")
        if len(sections[section]) > max_per:
            lines.append(f"  <!-- {len(sections[section]) - max_per} more URLs omitted -->")
        lines.append("")

    return "\n".join(lines).rstrip() + "\n"


def main() -> int:
    p = argparse.ArgumentParser(description="Generate llms.txt from a sitemap.")
    p.add_argument("sitemap", help="URL or path to sitemap.xml (sitemap-index ok)")
    p.add_argument("--name", default="Your Site")
    p.add_argument("--tagline", default="[CATEGORY] for [AUDIENCE] that [PURPOSE]. Founded YYYY.")
    p.add_argument("--max-per-section", type=int, default=20)
    p.add_argument("--out", default="-", help="Output file or '-' for stdout")
    args = p.parse_args()

    urls = collect_urls(args.sitemap)
    if not urls:
        print("# error: no URLs found in sitemap", file=sys.stderr)
        return 1

    sections: dict[str, list[str]] = defaultdict(list)
    for u in urls:
        sections[categorize(u)].append(u)

    output = render(args.name, args.tagline, dict(sections), args.max_per_section)

    if args.out == "-":
        sys.stdout.write(output)
    else:
        Path(args.out).write_text(output, encoding="utf-8")
        print(f"wrote {args.out} ({len(urls)} URLs across {len(sections)} sections)", file=sys.stderr)
    return 0


if __name__ == "__main__":
    sys.exit(main())
```
