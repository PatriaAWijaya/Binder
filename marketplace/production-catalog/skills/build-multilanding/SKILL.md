---
name: build-multilanding
description: 'Design, build, audit, or scale a data-driven multi-segment landing-page system from one branded template, driven by search intent and a validated project marketing context. Use for paid-ad landing pages (Google/Meta/LinkedIn), personalized or programmatic landing pages, segment-specific campaign variants, message-match pages, lead attribution, campaign URL/UTM manifests. Reads .agents/product-marketing.md and the project marketing/ context first; never invents audiences, offers, or proof.'
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined
further down as a section with the same name — read that section when the text
says to read the file. Nothing was removed; only the file references were
rewritten to point at the sections.

Inlined files:
- `references/input-contract.md`
- `references/intent-and-message-match.md`
- `references/measurement-and-attribution.md`
- `references/page-composer.md`
- `references/performance-gate.md`
- `references/privacy-and-consent.md`
- `references/qa-checklist.md`
- `references/seo-and-indexation.md`
- `references/variant-schema.md`
- `references/worked-example.md`
- `scripts/validate_inputs.py`
- `scripts/validate_variants.py`
- `scripts/generate_campaign_manifest.py`
- `.agents/product-marketing.md`

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.

- `templates/audiences.yaml` — EXCLUDED: starter/example input file for the user's own project data (cf. v6 R5 pipeline.example.json precedent). Not named by path in the skill text; the user creates these files per references/input-contract.md.
- `templates/campaign-brief.yaml` — EXCLUDED: starter/example input file for the user's own project data (cf. v6 R5 pipeline.example.json precedent). Not named by path in the skill text; the user creates these files per references/input-contract.md.
- `templates/experiment-registry.csv` — EXCLUDED: starter/example input file for the user's own project data (cf. v6 R5 pipeline.example.json precedent). Not named by path in the skill text; the user creates these files per references/input-contract.md.
- `templates/keyword-intents.csv` — EXCLUDED: starter/example input file for the user's own project data (cf. v6 R5 pipeline.example.json precedent). Not named by path in the skill text; the user creates these files per references/input-contract.md.
- `templates/message-map.yaml` — EXCLUDED: starter/example input file for the user's own project data (cf. v6 R5 pipeline.example.json precedent). Not named by path in the skill text; the user creates these files per references/input-contract.md.
- `templates/offers.yaml` — EXCLUDED: starter/example input file for the user's own project data (cf. v6 R5 pipeline.example.json precedent). Not named by path in the skill text; the user creates these files per references/input-contract.md.
- `templates/source-map.yaml` — EXCLUDED: starter/example input file for the user's own project data (cf. v6 R5 pipeline.example.json precedent). Not named by path in the skill text; the user creates these files per references/input-contract.md.
- `agents/openai.yaml` — EXCLUDED: not referenced by the skill text; not bundled.
- `README.md` — EXCLUDED: not referenced by the skill text; not bundled.
- `LICENSE` — EXCLUDED: duplicate of the root MIT LICENSE (same text); root license covers this skill.

# Build Multilanding

A generic page is a promise to nobody. Paid traffic arrives with a specific
question, and the page either continues the conversation the ad started or
restarts it from zero at the visitor's expense. This skill builds the first
kind: one maintainable landing system where each URL keeps one promise to one
intent, and every variant is a testable hypothesis with its own paper trail
from ad click to revenue.

Build one system, not copied pages. Each row of the variant table is a
marketing hypothesis; each URL is a view of the same component system. The
payoff for paid traffic: kept promises raise relevance and trust, which lifts
conversion and drops the cost of each qualified lead. That is the entire
business case, and it is why the work starts with contracts, not copy.

The skill is the ENGINE (method, contracts, gates, scripts). The project is the
FUEL (its own audiences, offers, keywords, proof). The engine never stores or
invents a project's audiences or keywords. Read
the `references/input-contract.md` section below first. To see the
whole method in miniature, read
the `references/worked-example.md` section below: one offer, three
intents, three different pages.

## Segment by intent, not by demographic

The unit is `distinct search intent + awareness stage + offer + message = one
landing experience`. Several audiences can share one page; one audience can need
several pages. Group keywords by meaning, not by minor string variants.
See the `references/intent-and-message-match.md` section below.

## Start with the project context

1. Read the `.agents/product-marketing.md` section below (strategic source of truth) via the
   project `marketing/source-map.yaml`. Fallback: `.claude/product-marketing-context.md`.
2. Read the campaign brief for the launch. Load only the linked intents,
   messages, offers and proof.
3. Classify every fact as confirmed / derived / hypothesis / unknown.
4. If a confirmed offer, conversion action, audience/intent hypothesis, or the
   required proof is missing, produce a context-gap report and stop. Run
   the `scripts/validate_inputs.py` section below.

## Work in gates

### Gate 1: strategy and contracts
Build the intent matrix. For each variant write a landing contract before any
copy: what the searcher wants, what the ad promises, what the page promises, one
CTA, proof required, objections, conversion action and value, evidence.

### Gate 2: representative concepts
Build and review 3-5 deliberately different concepts, including the longest
realistic copy and one mobile-stress case. Do not generate at scale before this
passes review.

### Gate 3: compose and scale
Compose pages with the modular composer, not a fixed PAS template
(the `references/page-composer.md` section below); choose structure by
awareness stage. Generate variants from validated fields
(the `references/variant-schema.md` section below). Reject duplicate
ids/slugs, empty required fields, invalid enums, unverifiable claims, and
mismatched campaign/creative mappings via the `scripts/validate_variants.py` section below.

### Gate 4: conversion, tracking, privacy
Make forms accessible, concise, spam-resistant and idempotent. Wire attribution
to money, not form fills (the `references/measurement-and-attribution.md` section below).
Gate all non-essential tags behind consent
(the `references/privacy-and-consent.md` section below).

### Gate 5: QA
Run the `references/qa-checklist.md` section below: schema, routes,
links, forms, analytics, consent, indexation, metadata, performance
(the `references/performance-gate.md` section below) and
accessibility. Set indexation intentionally per variant
(the `references/seo-and-indexation.md` section below).

### Gate 6: launch and learning
Generate the campaign manifest (the `scripts/generate_campaign_manifest.py` section below) and a
rollback plan. Launch the minimum viable set, usually 1-2 genuinely different
hypotheses per intent cluster, not all concepts. After traffic, compare qualified
conversion and downstream revenue, not clicks. Pause weak hypotheses; feed
verified lessons back into the matrix and `experiments/landing-experiments.csv`.

## Adjacent skills (invoke lazily, via contracts)

Do not load every skill for every task. Hand off only what the step needs, to the
project's own installed skills:

- audience pains and voice of customer -> the project's research/storytelling skill
- offer shaping -> the project's offers work
- campaign and measurement setup -> your project's paid-ads launch checklist
- indexable-page SEO and schema -> `seo-optimization`
- image assets -> your project's image guidelines
- FAQ blocks and objections -> `faq-hub`
- post-conversion nurture -> your email automation, as an OPTIONAL downstream
  adapter only; never a hard dependency, and never auto-connected.

## Safety and authority boundaries

- Never place API keys, CRM tokens, payment secrets, or `.env` contents in
  prompts, source data, pages, logs, or commits. Use placeholders; the user
  enters secrets in the trusted service UI.
- Do not connect CRM, analytics, auth, ad accounts, payment providers, or
  deploy/publish without explicit permission for that service and action.
- Treat production payments, public launch, campaign activation, and bulk
  messaging as separate human sign-off gates.
- Do not promise unsupported claims (fixed build time, cost, conversion lift, or
  unlimited scale). Respect the project's regulated-claim restrictions.
- Respect project house style: language and bilingual rules, no em dashes in
  public copy, headings without a final period, no AI-tool traces in shipped code.

## Deliverables

Return the smallest useful set: intent/variant matrix; landing contracts; schema
and validated data file; one reusable template and route resolver; representative
previews; campaign/URL manifest; form and attribution contract; consent map;
QA results; launch/rollback checklist; experiment readout plan. State what was
verified, what is assumed, and what still needs human approval.

## references/input-contract.md (inlined)

# Input contract: engine and fuel

The global skill is the ENGINE (method, contracts, gates, scripts). Each project
supplies its own FUEL (audiences, offers, keywords, proof). The engine never
stores a specific project's audiences or keywords, and never invents them.

## Read order

1. Find the project's `marketing_context:` line in the project CLAUDE.md, or
   default to `marketing/source-map.yaml`.
2. Read the `.agents/product-marketing.md` section below (fallback `.claude/product-marketing-context.md`).
   This is the strategic source of truth: audiences/personas, pains, proof,
   brand voice, business goal, conversion action, words to use/avoid.
3. Read the campaign brief for the launch you are working on
   (`marketing/campaigns/<id>.yaml`).
4. Load only the operational data linked to that campaign: the intents, messages,
   offers and proof it references. Do not load the whole project.

On conflict, `product-marketing.md` wins for content; the operational files add
stable IDs and fields the generator needs (awareness stage, price model,
conversion value, campaign/creative mapping).

## Evidence classification

Tag every fact used to build a page:

- `confirmed` verified against a source or observation
- `derived` reasoned from confirmed facts
- `hypothesis` a testable guess, never presented to a visitor as fact
- `unknown` no access, no evidence

## Context-gap behavior (hard rule)

Do NOT write landing copy when any of these is missing or only `hypothesis`:

- a confirmed offer with its conversion action,
- an audience/intent hypothesis to test,
- the proof required to make the promise credible,
- the regulated-claim restrictions.

When blocked, produce a short **context-gap report** listing exactly what is
missing and where it should live, and stop. Run the `scripts/validate_inputs.py` section below to
detect missing sources automatically.

## Do not invent

If `product-marketing.md` has no audience for a segment an ad targets, say so.
Never fabricate a persona, a pain, a statistic, or a proof point to fill a page.
A visible gap stays a visible gap.

## references/intent-and-message-match.md (inlined)

# Intent-first segmentation and message match

## Segment by intent, not by demographic

The unit is not "one audience = one page". It is:

> distinct search intent + awareness stage + offer + message promise = one landing experience.

Several audiences can share one intent and one page. One audience can need
several pages for different intents or stages. The same person may search
"куда поехать в Грузии" today and "Svaneti tour September price" next week:
same audience, different intent, different page.

Identity chain carried through the whole system:

    audience_id -> intent_id -> awareness_stage -> offer_id -> message_id
      -> campaign_id / ad_group_id / creative_id -> landing_variant_id
      -> conversion_action -> qualified lead / deposit / sale / revenue

Group keywords by MEANING (intent), not by minor string variants. A keyword
cluster does not become a page until it has an intent, an offer, a message and
a landing contract.

## Message match: semantic, not word-for-word

The query intent, ad promise, landing headline, offer, proof and CTA must be
consistent. Match the PROMISE, not the exact keyword string. Google asks you to
align query, ad and landing page and deliver what was promised; it does not
require copying the search phrase verbatim into the H1.

Write the **landing contract** before any copy:

- what the searcher wants
- what the ad promises
- what the landing page promises (must honor the ad)
- primary CTA (one)
- proof required
- objections to resolve
- conversion action and its value
- source references (evidence)

Skeleton before the dress: no copy until the contract is filled.

## Intent ladder: which pages to build, and how hot each is

Order intents by how ready the searcher is to act. Each tier needs a different
page treatment:

1. **Brand** (searches your name): shortest page, offer and proof up top, no warm-up.
2. **High-intent category** (direct solution searches): product page, price/dates,
   strong CTA, minimal problem framing.
3. **Problem-aware** (searches the pain, not the solution): lead with the problem,
   PAS is appropriate, build the case before the offer.
4. **Awareness / competitor** (broad, educational): most context, comparison and
   education, softer CTA.

Build hot tiers first (brand, high-intent): they convert cheapest. Expand
downward only when the top tiers reach their volume ceiling.

## Headline mirroring

The strongest form of message match: take the ad headline that actually won on
click-through and downstream conversion, and put it on the H1 and subheadline.
When a variant maps to a tested winning ad, mirror that headline closely
(near-verbatim is fine here). When generating a fresh page before any test,
match the promise semantically. Either way, the visitor must see the promise
they clicked. Mismatched headlines bounce even strong pages.

## Why message match lowers cost (the economic reason)

Google officially frames Quality Score as a diagnostic, not a KPI or a direct
auction input; it does not publish exact weights or guaranteed discounts. In
practice, practitioners consistently report that landing page experience is a
major component and that better ad-to-page consistency lowers cost per click and
raises conversion. Reported industry figures (treat as indicative, not law):

- Landing page experience is often cited around a third of Quality Score weight.
- Low quality scores can cost multiples more per click than high ones.
- Strong quality scores are associated with meaningful CPC discounts.

The mechanism the client cares about: a dedicated page that keeps the ad's
promise raises relevance and trust, which lifts conversion and tends to lower the
cost of each qualified lead. That is the whole reason we build variants instead
of sending paid traffic to a generic page.

Sources (indicative, verify before quoting to a client):
- https://leadpages.com/blog/landing-page-message-match
- https://foundrycro.com/blog/google-ads-landing-page-best-practices-2026/
- https://growleads.io/blog/fix-your-google-ads-quality-score/

## references/measurement-and-attribution.md (inlined)

# Measurement and attribution

Optimize to money, not to form fills. A page that produces many cheap curious
leads and zero deposits is a loss dressed as a win.

## Track the full chain

    ad click -> intent -> message -> landing variant
      -> form / deposit -> qualified lead -> booking / sale -> revenue

Preserve and store, per conversion:

- the Google click identifier (gclid) and any first-party id,
- `landing_variant_id`, `intent_id`, `message_id`, `campaign_id`,
- the offer shown and the conversion action taken,
- the downstream CRM status and the final value or revenue.

## Rules

- Carry click ids and canonical variant ids through every redirect and into the
  lead record, server-side. Client input must never overwrite canonical ids.
- UTMs are acquisition CONTEXT, not the source of variant identity.
- Analytics events fire once, with documented names and properties.

## Google, done with the right terms

- **Auto-tagging** adds gclid to link ad clicks to web and offline conversions.
- **Enhanced Conversions** (hashed first-party data) improves match quality for
  lead-gen; enable only after the legal basis is confirmed.
- **Offline conversion import** feeds the real downstream result (qualified lead,
  deposit, sale) back to Google so bidding optimizes to value, not form fills.
- Note: "CAPI" (Conversions API) is Meta terminology. Do not use it as the
  generic Google term. Meta uses CAPI; Google uses the mechanisms above.

## Experiment contract (per variant)

hypothesis, expected mechanism, primary metric, downstream business metric,
guardrail metric, launch date, version, result, decision. Record these in
`experiments/landing-experiments.csv`. Do not declare a winner from a tiny
sample or many uncorrected comparisons. Preserve the variant/version that
produced each lead.

## references/page-composer.md (inlined)

# Page composer (modular, not a fixed PAS template)

Do not force every page through Problem-Agitate-Solution. PAS is one available
pattern, best for cold, problem-unaware traffic. A visitor who already searched
for a specific tour with a date and price should not have to wade through pain
agitation to reach the button.

## Required core (every page answers these, in an order that fits the intent)

1. What is this? (headline that honors the ad promise)
2. Is it relevant to me? (message match, the specific segment)
3. What do I get? (offer, mechanism, concrete outcome)
4. Why should I trust it? (proof: verified, specific)
5. What does it cost or require? (price, terms, effort, objection handling)
6. What happens next? (one clear CTA, repeated with identical wording)

## Optional modules (select by intent and awareness stage)

pricing, dates, itinerary or specifications, comparison, process/how-it-works,
testimonials, case studies, guarantees, scarcity/availability, eligibility,
FAQ, personalization.

## Choose structure by awareness stage

- **Problem / solution-unaware (cold):** lead with the problem, use PAS, build
  the case before the offer.
- **Product-aware / most-aware (hot):** lead with the offer and proof in the
  hero, cut the warm-up, remove friction to the CTA.

## CRO invariants

- One primary action per page. Secondary links must not compete with it.
- Repeat the SAME CTA (wording, color, shape) in hero, after proof, and at close.
- Proof near every claim; place a trust block right after the first CTA.
- Concrete copy, real numbers, no vague benefit language.
- Semantic HTML, accessible forms, fast mobile render (see performance-gate.md).
- Headings without a final period; no em dashes in public copy.

For deeper copy or CRO work, hand off lazily to the project's copy/CRO skills
(see measurement-and-attribution.md and the SKILL.md adjacent-skills contract).

## references/performance-gate.md (inlined)

# Performance gate

Speed is both a conversion factor and part of landing page quality. Most paid
traffic is mobile, so the target is mobile-first.

## Acceptance thresholds (Core Web Vitals, 75th percentile of real mobile loads)

- LCP <= 2.5 s
- INP <= 200 ms
- CLS <= 0.1

Measure at the 75th percentile of real mobile field data where available, not a
single lab Lighthouse run on a fast desktop. A lab run is a smoke test, not proof.

## Functional performance checks

- Arbitrary query parameters (gclid and other click ids) work and are preserved.
- Redirects do not drop attribution parameters.
- Forms and conversion events work on mobile, including slow and error states.
- No 404/403 for AdsBot; unknown or disabled variants return a real 404.
- Images optimized (see the project's image guidelines), sized to avoid layout
  shift; fonts loaded without blocking or causing CLS.

## Common regressions to watch

- Fonts in preload causing layout shift.
- Missing width/height on images (CLS).
- Third-party tags loading before consent and blocking render.

## references/privacy-and-consent.md (inlined)

# Privacy and consent (EU / France aware)

For France and the EU, non-essential advertising trackers generally require
prior consent. Consent is a gate that sits before tags fire, not an afterthought.

## The consent gate

- Identify the CMP (consent management platform) the project uses.
- Set the default consent state (before any choice) to denied for ad/analytics
  storage where required.
- Google **Consent Mode v2** supports basic and advanced implementations; pick
  the one the project actually needs, do not blindly force one.
- Verify tag behavior BEFORE and AFTER consent. Nothing non-essential should
  fire before consent.
- Validate with Tag Assistant (or the project's equivalent) end to end.
- Document exactly which tags and what data fire in each consent state.
- Do not enable Enhanced Conversions or first-party data sharing without a
  confirmed legal basis and a matching privacy notice.

## Form and data hygiene

- Consent copy on the form matches the actual data flow and retention.
- Collect the minimum needed; no secrets or unexpected personal data on the page.
- Idempotent submission: handle retries and duplicates without double-counting.

## Boundaries

Do not connect ad accounts, analytics, CRM, or payment providers, and do not
publish or activate a campaign, without explicit permission for that specific
service and action. Treat launch, bulk messaging and payments as separate human
sign-off gates. This composes with the project's paid-ads launch checklist.

## references/qa-checklist.md (inlined)

# QA checklist (run before launch)

## Data and routing

- `validate_inputs.py` passes: every referenced source exists, no context gaps.
- `validate_variants.py` passes: unique stable ids/slugs, valid enums.
- Every active variant resolves; unknown/paused variants return a real 404.
- Canonical ids are attached server-side and cannot be spoofed by query params.

## Message match and content

- Ad promise, headline, offer, proof and CTA are consistent per variant.
- No `hypothesis`-level claim is presented to a visitor as fact.
- No unverifiable claims, placeholder proof, or regulated-claim violations.
- Copy respects house style: no em dashes in public text, headings without a
  final period, no AI-tool traces in shipped code.
- Bilingual: each required locale exists, paired by mirror URL, with hreflang
  and a language switcher pointing to the exact analog page.

## Conversion and tracking

- Form validation, success, error, retry and duplicate paths work; submission is
  idempotent.
- Analytics events fire once with documented names.
- Consent gate correct: nothing non-essential fires before consent (see
  privacy-and-consent.md). Tag Assistant checked.
- Click ids preserved through redirects into the lead record.

## SEO and metadata

- Indexation policy per variant is intentional (see seo-and-indexation.md).
- Title, description, H1, canonical, robots, sitemap, Open Graph, locale and
  structured data are intentional and correct.
- AdsBot can reach every paid landing page (not blocked in robots.txt).

## Performance and accessibility

- CWV thresholds met on real mobile (LCP <= 2.5s, INP <= 200ms, CLS <= 0.1).
- Keyboard use, labels, focus, contrast, reduced motion, long copy and slow/error
  states checked.

## Launch and rollback

- Launch manifest generated (`generate_campaign_manifest.py`).
- Rollback disables routes/forms/campaigns without losing attribution history.
- No secrets, test endpoints, or personal data ship.

## references/seo-and-indexation.md (inlined)

# SEO and indexation policy

Paid-ad variants and organic pages need different indexation. Decide it per
variant, do not blanket-apply one rule.

## Policy table

| Page type | Policy |
|---|---|
| Paid-only variant, no standalone SEO value | `noindex`, crawlable, excluded from sitemap |
| True duplicate of an indexable page | `rel=canonical` to the preferred page |
| Genuinely useful page for a real intent | Indexable, self-canonical, in sitemap |
| Temporary A/B variant | Project test policy (usually canonical or noindex) |

Rules:

- Never block a Google Ads landing page from Google AdsBot in `robots.txt`.
  AdsBot must reach the page, or Ads may reject the destination. `noindex` only
  works if the crawler can open the page and read the tag.
- `canonical` and `noindex` solve different problems (consolidation vs exclusion).
  Do not stack them mechanically "just in case".
- For a bilingual site, every indexable page carries `hreflang` (self + pair +
  x-default) and links to its exact-analog page, not the other language's home.

## Doorway / thin-content boundary

Google penalizes large volumes of low-value pages built to manipulate search,
not automation itself. The crime is lack of unique value, not templating. Each
variant that competes in organic search must give real, segment-specific value.
This is why paid-only variants are usually kept out of the organic index: they
exist to serve a click, not to rank.

(Do not hardcode a specific dated algorithm update as law; cite a current
primary source if a date is needed.)

For structured data (FAQPage and similar) and deeper technical SEO, hand off to
the project's SEO/schema skill only for indexable pages.

## references/variant-schema.md (inlined)

# Variant data contract (intent-first)

One row per landing hypothesis in `marketing/generated/variants.csv`. Validate
with the `scripts/validate_variants.py` section below. IDs are stable and never recycled.

## Required fields

| Field | Purpose |
|---|---|
| `id` | Landing variant id (stable, internal) |
| `slug` | Unique lowercase URL slug |
| `status` | `draft`, `active`, or `paused` |
| `locale` | BCP 47 language/region tag |
| `audience_id` | Who this is for (from product-marketing.md) |
| `intent_id` | What they are trying to solve now (from keyword-intents.csv) |
| `awareness_stage` | `problem`, `solution`, `product`, or `most-aware` |
| `offer_id` | Canonical offer (from offers.yaml) |
| `message_id` | The promise shown (from message-map.yaml) |
| `campaign_id` | Canonical campaign mapping |
| `ad_group_id` | Canonical ad group mapping |
| `creative_id` | Canonical ad/creative mapping |
| `headline` | Segment promise that honors the ad |
| `subheadline` | Clarification and fit |
| `problem` | Concrete pain/context (may be light for hot intents) |
| `solution` | Mechanism, not vague benefit |
| `proof` | Verified proof or approved proof id |
| `objection` | Primary objection addressed |
| `cta_label` | Visible action label (one primary CTA) |
| `form_id` | Approved form configuration reference |
| `conversion_action` | What counts as conversion (from offers.yaml) |
| `indexation_policy` | `noindex-paid`, `canonical-to`, `indexable-self`, or `test` |
| `canonical_url` | Required when `indexation_policy=canonical-to` |
| `evidence_status` | `confirmed`, `derived`, or `hypothesis` |

Optional: `benefits` (structured list), and governance fields `owner`,
`created_at`, `updated_at`, `approved_by`, `experiment_id`, `start_at`,
`end_at`, `notes`.

## Rules

- Never store secrets, CRM credentials, personal lead data, or executable
  HTML/JavaScript in the table. Render text as text.
- `evidence_status=hypothesis` content is never shown to a visitor as fact.
- The identity chain (audience -> intent -> offer -> message -> campaign/creative
  -> variant -> conversion) must be internally consistent: every referenced id
  exists in its source file.
- UTMs are not stored here as identity; they are generated in the campaign
  manifest from the canonical ids.

## references/worked-example.md (inlined)

# Worked example: one offer, three intents

A complete miniature of the system. One tour operator, one offer, three search
intents, three landing experiences. Copy the shape, not the words. All names
and data are fictional; brand style: no em dashes, headings without a final
period, one primary CTA per page.

## The offer (from offers.yaml)

```yaml
- offer_id: offer-svaneti-sep
  name: Svaneti small-group trek, September
  what: 6-day guided trek in Svaneti, groups of 8, local guide, hotels booked
  price_model: fixed
  price_value: "1290 EUR"
  primary_conversion: deposit
  conversion_value: "300 EUR deposit, ~1290 EUR booking"
  proof_refs: [proof-reviews-49, proof-groups-140]
```

Same offer. Three different people are searching. Watch how everything else
changes while the offer stays identical.

## Intent 1: most-aware, the price checker

**Keyword cluster:** "svaneti tour september price", "svaneti trek cost 2026",
"mestia guided tour price"

This person has already chosen Svaneti and September. They are comparing
numbers. Do not sell them the dream; they bought the dream weeks ago. Sell
certainty.

**Landing contract:**

```yaml
intent_id: intent-svaneti-price
audience_id: aud-planner
awareness_stage: most-aware
message_id: msg-price-certainty
searcher_wants: a real price with real dates, no "from EUR..." tricks
ad_promise: fixed price, September dates, small group
landing_promise: the exact price, what it includes, and live availability
primary_cta: Reserve your spot
proof_required: [proof-reviews-49, proof-groups-140]
objections_to_resolve: [is the price final, what if the weather turns]
conversion_action: deposit
indexation_policy: noindex-paid
```

**Ad headline (test winner, mirrored on page):**
"Svaneti in September: 1290 EUR, all included, 8 people max"

**Page hero (mirrors the ad, near-verbatim):**

> H1: Svaneti in September: 1290 EUR, all included
> Sub: Six days, groups of eight, local guide, hotels booked. The price you
> see is the price you pay.
> CTA: Reserve your spot

Structure: hero with price → what is included (line by line, so nothing feels
hidden) → dates and availability → reviews → the two objections answered
plainly → CTA repeated. No problem section, no agitation. This page respects
that the visitor has done their homework.

## Intent 2: solution-aware, the comparer

**Keyword cluster:** "georgia hiking tours small group", "guided trek georgia
caucasus", "georgia trekking company"

This person knows they want a guided trek in Georgia but has not chosen where
or with whom. They are comparing operators. Sell the mechanism and the trust.

**Landing contract:**

```yaml
intent_id: intent-georgia-trek-compare
audience_id: aud-planner
awareness_stage: solution
message_id: msg-why-us-svaneti
searcher_wants: a trustworthy operator and a route worth the flight
ad_promise: small groups, local guides, one region done properly
landing_promise: why one deep route beats a highlights race, and who runs it
primary_cta: See the September trek
proof_required: [proof-reviews-49, proof-guide-bio]
objections_to_resolve: [why only Svaneti, is a small operator reliable]
conversion_action: deposit
indexation_policy: indexable-self
```

**Page hero:**

> H1: One region, done properly: six days deep in Svaneti
> Sub: Big tours race through five regions in a week. We spend six days where
> the towers are, with a guide who grew up under them.
> CTA: See the September trek

Structure: hero with differentiation → how the trek works day by day →
guide bio with a real face → reviews → comparison block (us vs typical
multi-region tour, honest, no strawmen) → objections → CTA. This page is
indexable: it answers a real query with real substance, so it earns organic
visits alongside paid ones.

## Intent 3: problem-aware, the dreamer

**Keyword cluster:** "where to go in georgia mountains", "georgia in september
worth it", "unusual hiking destinations europe"

This person has an itch, not a plan. Two weeks of vacation, a feeling that the
usual options are worn out, and a browser full of tabs. Name that feeling
before offering anything.

**Landing contract:**

```yaml
intent_id: intent-mountains-idea
audience_id: aud-dreamer
awareness_stage: problem
message_id: msg-stop-scrolling
searcher_wants: a destination that feels like a discovery, not a package
ad_promise: the mountain region most people miss
landing_promise: a concrete answer to "where", with an easy first step
primary_cta: Get the route and dates
proof_required: [proof-reviews-49]
objections_to_resolve: [is Georgia safe and easy, am I fit enough]
conversion_action: form (route guide + dates by email)
indexation_policy: noindex-paid
```

**Page hero (PAS is right at this stage):**

> H1: Still scrolling for a mountain trip that does not feel like a package
> Sub: There is a region in Georgia where 12th-century towers stand in
> villages higher than most ski resorts. Groups of eight go in September.
> CTA: Get the route and dates

Structure: hero naming the itch → the reveal (Svaneti, shown not described:
three strong photos, one map) → what six days there look like → "is this for
me" (fitness, safety, logistics answered honestly) → light CTA (email the
route guide, not a deposit) → reviews → CTA. The conversion here is softer on
purpose: this visitor needs a smaller first step, and the email feeds the
nurture flow.

## The three rows (variants.csv, abridged)

| id | intent | stage | headline promise | CTA | conversion | indexation |
| --- | --- | --- | --- | --- | --- | --- |
| var-sv-price | intent-svaneti-price | most-aware | exact price, all included | Reserve your spot | deposit | noindex-paid |
| var-ge-compare | intent-georgia-trek-compare | solution | one region done properly | See the September trek | deposit | indexable-self |
| var-mt-idea | intent-mountains-idea | problem | the region most people miss | Get the route and dates | form | noindex-paid |

One template renders all three. One offer sits behind all three. What changed:
the promise, the structure, the proof placement, the size of the first step.
That is the whole method.

## What the readout looks like

After two weeks: var-sv-price wins on cost per deposit, var-mt-idea fills the
email list cheaply but converts to deposits slowly, var-ge-compare converts
mid but also ranks organically and compounds. Decision: scale price and
compare, keep idea as list-builder, write the next hypothesis from what the
leads actually asked.

## scripts/validate_inputs.py (inlined — save as validate_inputs.py to run)

```python
"""Validate the project marketing context before generating landing variants.

Checks that source-map.yaml resolves to real files and that keyword-intents.csv
has the required shape. Missing sources are reported as context gaps (UNKNOWN)
so the skill stops instead of inventing audiences, offers or keywords.

Usage:  python validate_inputs.py path/to/source-map.yaml [--root PROJECT_ROOT]
Exit 0 = all referenced sources present, exit 1 = context gaps or errors.

No external dependencies: source-map.yaml is read with a minimal flat parser
(top-level `key: value` lines only, which is all this check needs).
"""

from __future__ import annotations

import argparse
import csv
import sys
from pathlib import Path

# Keys in source-map.yaml that must point to an existing file or directory.
PATH_KEYS = (
    "audiences", "offers", "proof", "messages", "keyword_intents",
    "brand_voice", "restrictions", "tracking", "campaigns", "experiments",
)

KEYWORD_INTENT_COLUMNS = {
    "intent_id", "query_cluster", "keywords", "audience_hypothesis",
    "awareness_stage", "offer_id", "message_id", "status",
}
INTENT_STATUSES = {"confirmed", "derived", "hypothesis", "rejected"}


def read_flat_yaml(path: Path) -> dict[str, str]:
    """Parse top-level `key: value` pairs; ignore lists, nesting and comments."""
    values: dict[str, str] = {}
    for raw in path.read_text(encoding="utf-8").splitlines():
        if not raw or raw[0] in " #-" or ":" not in raw:
            continue
        key, _, value = raw.partition(":")
        value = value.split("#", 1)[0].strip().strip('"').strip("'")
        if value:
            values[key.strip()] = value
    return values


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source_map", type=Path)
    parser.add_argument("--root", type=Path, default=None,
                        help="project root for relative paths (default: cwd)")
    args = parser.parse_args()

    if not args.source_map.is_file():
        print("INVALID")
        print(f"- source-map not found: {args.source_map}")
        return 1

    root = args.root or Path.cwd()
    mapping = read_flat_yaml(args.source_map)

    gaps: list[str] = []
    for key in PATH_KEYS:
        target = mapping.get(key)
        if not target:
            gaps.append(f"UNKNOWN: source-map has no path for '{key}'")
            continue
        resolved = (root / target)
        if not resolved.exists():
            gaps.append(f"UNKNOWN: '{key}' -> {target} does not exist")

    errors: list[str] = []
    ki = mapping.get("keyword_intents")
    if ki and (root / ki).is_file():
        with (root / ki).open("r", encoding="utf-8-sig", newline="") as handle:
            reader = csv.DictReader(handle)
            cols = set(reader.fieldnames or [])
            missing = sorted(KEYWORD_INTENT_COLUMNS - cols)
            if missing:
                errors.append("keyword-intents.csv missing columns: " + ", ".join(missing))
            for line, row in enumerate(reader, start=2):
                status = (row.get("status") or "").strip()
                if status and status not in INTENT_STATUSES:
                    errors.append(f"keyword-intents.csv line {line}: invalid status {status!r}")

    if gaps or errors:
        print("INVALID")
        print("\n".join(f"- {item}" for item in (*gaps, *errors)))
        return 1
    print("VALID inputs: all referenced sources present")
    return 0


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/validate_variants.py (inlined — save as validate_variants.py to run)

```python
"""Validate a multilanding variants CSV (intent-first schema) with no external deps.

Usage:  python validate_variants.py variants.csv
Exit 0 = VALID, exit 1 = INVALID (errors printed).
"""

from __future__ import annotations

import argparse
import csv
import re
import sys
from pathlib import Path
from urllib.parse import urlparse

# Intent-first data contract. Identity flows:
#   audience_id -> intent_id -> awareness_stage -> offer_id -> message_id
#   -> campaign_id/ad_group_id/creative_id -> id(landing_variant) -> conversion_action
REQUIRED = {
    "id", "slug", "status", "locale",
    "audience_id", "intent_id", "awareness_stage",
    "offer_id", "message_id",
    "campaign_id", "ad_group_id", "creative_id",
    "headline", "subheadline", "problem", "solution", "proof",
    "objection", "cta_label", "form_id", "conversion_action",
    "indexation_policy", "canonical_url", "evidence_status",
}

SLUG = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
STATUSES = {"draft", "active", "paused"}
STAGES = {"problem", "solution", "product", "most-aware"}
INDEXATION = {"noindex-paid", "canonical-to", "indexable-self", "test"}
EVIDENCE = {"confirmed", "derived", "hypothesis"}


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("csv_file", type=Path)
    args = parser.parse_args()

    errors: list[str] = []
    with args.csv_file.open("r", encoding="utf-8-sig", newline="") as handle:
        reader = csv.DictReader(handle)
        fields = set(reader.fieldnames or [])
        missing = sorted(REQUIRED - fields)
        if missing:
            errors.append("missing columns: " + ", ".join(missing))
        rows = list(reader)

    seen_ids: dict[str, int] = {}
    seen_slugs: dict[str, int] = {}
    for line, row in enumerate(rows, start=2):
        status = (row.get("status") or "").strip()
        indexation = (row.get("indexation_policy") or "").strip()

        # Empty required fields. canonical_url is checked conditionally below,
        # because a noindex-paid or indexable-self page may legitimately omit it.
        for field in sorted((REQUIRED - {"canonical_url"}) & set(row)):
            if not (row.get(field) or "").strip():
                errors.append(f"line {line}: empty {field}")

        for field, seen in (("id", seen_ids), ("slug", seen_slugs)):
            value = (row.get(field) or "").strip()
            if value in seen:
                errors.append(f"line {line}: duplicate {field} {value!r} (first line {seen[value]})")
            elif value:
                seen[value] = line

        slug = (row.get("slug") or "").strip()
        if slug and not SLUG.fullmatch(slug):
            errors.append(f"line {line}: invalid slug {slug!r}")
        if status and status not in STATUSES:
            errors.append(f"line {line}: invalid status {status!r}")

        stage = (row.get("awareness_stage") or "").strip()
        if stage and stage not in STAGES:
            errors.append(f"line {line}: invalid awareness_stage {stage!r}")
        if indexation and indexation not in INDEXATION:
            errors.append(f"line {line}: invalid indexation_policy {indexation!r}")
        evidence = (row.get("evidence_status") or "").strip()
        if evidence and evidence not in EVIDENCE:
            errors.append(f"line {line}: invalid evidence_status {evidence!r}")

        canonical = (row.get("canonical_url") or "").strip()
        if indexation == "canonical-to" and not canonical:
            errors.append(f"line {line}: indexation_policy 'canonical-to' requires canonical_url")
        if canonical:
            parsed = urlparse(canonical)
            if parsed.scheme not in {"http", "https"} or not parsed.netloc:
                errors.append(f"line {line}: invalid canonical_url {canonical!r}")

    if errors:
        print("INVALID")
        print("\n".join(f"- {error}" for error in errors))
        return 1
    active = sum((row.get("status") or "").strip() == "active" for row in rows)
    print(f"VALID rows={len(rows)} active={active}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/generate_campaign_manifest.py (inlined — save as generate_campaign_manifest.py to run)

```python
"""Generate a campaign/URL manifest from active landing variants.

Reads variants.csv, keeps active rows, and emits one manifest row per variant:
the ad mapping (campaign/ad_group/creative), the full landing URL, tagged UTMs
and the indexation policy. This manifest is the bridge you paste into the ad
account and the analytics plan.

Usage:
  python generate_campaign_manifest.py variants.csv --base-url https://example.com \
      [--default-locale fr] [--utm-source google] [--utm-medium cpc] [--out manifest.csv]

No external dependencies.
"""

from __future__ import annotations

import argparse
import csv
import sys
from pathlib import Path
from urllib.parse import urlencode

MANIFEST_COLUMNS = [
    "landing_variant_id", "campaign_id", "ad_group_id", "creative_id",
    "intent_id", "locale", "landing_url", "final_url", "indexation_policy",
]


def build_url(base: str, locale: str, slug: str, default_locale: str) -> str:
    base = base.rstrip("/")
    prefix = "" if locale == default_locale else f"/{locale}"
    return f"{base}{prefix}/{slug}"


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("csv_file", type=Path)
    parser.add_argument("--base-url", required=True)
    parser.add_argument("--default-locale", default="fr")
    parser.add_argument("--utm-source", default="google")
    parser.add_argument("--utm-medium", default="cpc")
    parser.add_argument("--out", type=Path, default=None)
    args = parser.parse_args()

    with args.csv_file.open("r", encoding="utf-8-sig", newline="") as handle:
        rows = [r for r in csv.DictReader(handle)
                if (r.get("status") or "").strip() == "active"]

    manifest: list[dict[str, str]] = []
    for row in rows:
        locale = (row.get("locale") or args.default_locale).strip()
        slug = (row.get("slug") or "").strip()
        url = build_url(args.base_url, locale, slug, args.default_locale)
        utm = urlencode({
            "utm_source": args.utm_source,
            "utm_medium": args.utm_medium,
            "utm_campaign": (row.get("campaign_id") or "").strip(),
            "utm_content": (row.get("creative_id") or "").strip(),
        })
        manifest.append({
            "landing_variant_id": (row.get("id") or "").strip(),
            "campaign_id": (row.get("campaign_id") or "").strip(),
            "ad_group_id": (row.get("ad_group_id") or "").strip(),
            "creative_id": (row.get("creative_id") or "").strip(),
            "intent_id": (row.get("intent_id") or "").strip(),
            "locale": locale,
            "landing_url": url,
            "final_url": f"{url}?{utm}",
            "indexation_policy": (row.get("indexation_policy") or "").strip(),
        })

    out = args.out.open("w", encoding="utf-8", newline="") if args.out else sys.stdout
    try:
        writer = csv.DictWriter(out, fieldnames=MANIFEST_COLUMNS)
        writer.writeheader()
        writer.writerows(manifest)
    finally:
        if args.out:
            out.close()

    if args.out:
        print(f"wrote {len(manifest)} rows to {args.out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
```

## .agents/product-marketing.md (inlined)

# Product marketing context

<!--
Canonical strategic context for this project. Put this at:  .agents/product-marketing.md
This follows the coreyhaines31/marketingskills convention (MIT), so any
Agent-Skills-compatible marketing skill reads the same source of truth. You do
NOT need to install that skill: this scaffold is enough. build-multilanding
reads this file FIRST and treats it as the source of truth for content.
Mark every non-obvious claim: (confirmed) | (derived) | (hypothesis).
Keep it real: if you do not know something, write UNKNOWN, do not invent it.
-->

version: 0.1
updated: YYYY-MM-DD

## Product overview
What it is, in one honest paragraph. Mechanism, not hype.

## Business goal and conversion action
- Primary conversion action: (e.g. request a quote, book a call, deposit)
- What one conversion is worth, if known:
- What happens after submission:

## Audiences and personas
<!-- Give each a STABLE id; the generator and attribution use these ids. -->
- audience_id: aud-...
  who: One concrete line, not demographic theatre.
  pains: The problem in their own words.
  jobs_to_be_done: What they are trying to get done.
  buying_role: decision maker | user | influencer | payer
  evidence: hypothesis

## Jobs to be done and use cases
Situations that trigger the search. When and why they look now.

## Competitors and alternatives
Including the "do nothing" and "do it manually" alternatives.

## Differentiation
Why us, in terms the buyer cares about. No unverifiable superlatives.

## Objections and anti-personas
- Main objections and the honest answer to each.
- Who this is NOT for (anti-persona).

## Switching dynamics (forces of progress)
Why someone changes behavior now. Use these four forces to find the real
message, not just features:
- push: what frustrates them about their current situation
- pull: what attracts them to a new solution
- habit: what keeps them stuck with the status quo
- anxiety: what they fear about switching (address this on the page)

## Customer language
- Words and phrases customers actually use (verbatim).
- words_to_use:
- words_to_avoid:

## Brand voice
How we sound. House style: no em dashes in public copy, headings without a
final period, no AI-tool traces in shipped code, project language/bilingual rule.

## Proof points
<!-- Give each a STABLE id; pages reference these. Only verified proof. -->
- proof_id: proof-...
  claim:
  evidence: confirmed
  source:

## Restrictions and regulated claims
What must not be promised. Legal, medical, financial, or platform limits.

## Changelog
- 0.1 YYYY-MM-DD initial context
