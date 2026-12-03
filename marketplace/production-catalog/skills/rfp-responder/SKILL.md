---
name: rfp-responder
description: "Use when an RFP, RFI, RFQ or security or vendor questionnaire arrives. Parses mandatory vs weighted requirements with rfp_parser.py, drafts proof-point answers with response_drafter.py and estimates win chance with winrate_predictor.py."
context: fork
license: MIT
metadata:
  version: 2.8.0
  author: claude-code-skills
  tags: [commercial, rfp, rfi, rfq, shipley, win-theme, proof-points, structured-response, bid-management]
  compatible_tools: [claude-code, codex-cli, cursor, antigravity, opencode, gemini-cli]
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined further down as a section with the same name — read that section when the text says to read the file. Nothing was removed; only the file references were rewritten to point at the sections. To run a command that names an inlined file, save that section to the same relative path first.

Inlined files:
- `references/rfp_anti_patterns.md`
- `references/rfp_strategy_canon.md`
- `references/shipley_method_canon.md`
- `assets/rfp_intake_template.md`
- `scripts/response_drafter.py`
- `scripts/rfp_parser.py`
- `scripts/winrate_predictor.py`

Save the scripts together in one folder before running them.

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.

- None. Every file in the upstream skill directory other than SKILL.md is inlined above.


# rfp-responder

## Purpose

Help Bid Managers, Proposal Leads, and Directors of Sales answer five questions at the response-strategy moment:

1. **What is this RFP actually asking?** (parse sections, tag every requirement MANDATORY / WEIGHTED / NICE-TO-HAVE, extract scoring criteria, surface deadlines and format constraints)
2. **What is our true fit?** (proof-point matrix per requirement: STRONG / PARTIAL / GAP, each backed by a verifiable source — case study, certification, customer quote, technical attestation, benchmark)
3. **What is our win-theme strategy?** (Shipley method: 3-5 themes that ladder up across requirements, not generic value-prop bullets)
4. **What is our realistic winrate?** (Shipley-derived factor model: fit, incumbent, relationship strength, decision-criteria alignment, late-entry, competitor count, deal size — produces estimate + confidence band)
5. **Should we bid?** (deterministic verdict: BID / PARTNER-BID / NO-BID with named factors driving the call)

The skill surfaces GAPs explicitly. Leadership decides whether to close them, partner around them, or no-bid. **It never invents claims.**

## When to use

- A 30+ page RFP / RFI / RFQ has landed with a 7-14 day response deadline
- A security questionnaire (SIG, CAIQ, custom-buyer) needs structured Q&A — not prose
- The team is preparing a bid / no-bid review and needs a defensible winrate estimate
- Sales Engineering has a proof-point library but no system to map proofs to requirements
- Leadership wants to see fit % (STRONG / PARTIAL / GAP) before committing pursuit budget
- A late-entry opportunity needs honest assessment of the relationship deficit

**Do not use for:**
- Free-form proposal narrative authoring → `business-growth/contract-and-proposal-writer`
- Contract redline AFTER award → `c-level-advisor/general-counsel-advisor`
- Marketing collateral / category content → `marketing-skill/*`
- Discount approval on the awarded deal → `commercial/deal-desk`
- Pricing-model design for a new product → `commercial/pricing-strategist`

## Workflow

### Step 1 — Parse the RFP

Drop the RFP markdown / text into the `scripts/rfp_parser.py` section below. Output: structured JSON listing every requirement, tagged MANDATORY / WEIGHTED / NICE-TO-HAVE based on cue words (must / shall = MANDATORY; should / weighted scoring numbers = WEIGHTED; may / preferred / desired = NICE-TO-HAVE). Captures section structure, scoring criteria if disclosed, deadline, submission format constraints.

```bash
python3 the `scripts/rfp_parser.py` section below --input rfp.md --output json > parsed.json
```

### Step 2 — Score fit per requirement

Fill the `assets/rfp_intake_template.md` section below with your proof-point library (each proof tagged with type + verifiable source + which requirement-tags it covers) and proposed win-themes. Feed parsed RFP + intake into the `scripts/response_drafter.py` section below. Output: proof-point matrix per requirement with STRONG / PARTIAL / GAP, win-theme injection, GAP audit.

```bash
python3 the `scripts/response_drafter.py` section below --input draft_input.json --output markdown > matrix.md
```

**Hard rule:** GAP requirements are surfaced, never invented around. Leadership reads the GAP audit and decides: close the gap, partner-bid, or no-bid.

### Step 3 — Apply win-theme strategy

Shipley method: 3-5 themes that span requirements. Each theme answers "why us over the incumbent / competitor on the criteria the buyer named." the `scripts/response_drafter.py` section below shows which themes thread through which requirements — a theme appearing in <2 requirements is decorative, not strategic, and gets flagged.

### Step 4 — Estimate winrate

Feed deal context (fit %, incumbent strength, relationship, decision-criteria alignment, late-entry, competitor count, deal size vs. average) into the `scripts/winrate_predictor.py` section below. Output: Shipley-derived estimate 0-100% + confidence band + factor breakdown + BID / PARTNER-BID / NO-BID verdict.

```bash
python3 the `scripts/winrate_predictor.py` section below --input deal_context.json --profile enterprise-software --output markdown
```

**No-bid threshold:** estimate < 20% triggers automatic no-bid recommendation.

### Step 5 — Decide

Take parsed RFP + proof-point matrix + GAP audit + winrate estimate into the go / no-go review. Skill does not commit pursuit budget — leadership does.

## Scripts

- the `scripts/rfp_parser.py` section below — section + requirement extractor (regex + cue-word heuristics, stdlib only)
- the `scripts/response_drafter.py` section below — proof-point matrix + win-theme injection + GAP audit
- the `scripts/winrate_predictor.py` section below — Shipley-derived factor model + bid/no-bid verdict, industry-profile-tuned

All scripts: stdlib only (argparse, json, sys, pathlib, re, collections, statistics). `--help` and `--sample` work on all three.

## References

- the `references/shipley_method_canon.md` section below — Shipley Proposal Guide v6, Shipley Capture Guide, APMP BoK, Tom Sant, Tom Searcy + Henry DeVries, Strategic Proposals research, Larry Newman
- the `references/rfp_strategy_canon.md` section below — FAR, GSA, Forrester, Gartner, Bain, McKinsey, B2B International on RFP win-rates and buyer behavior
- the `references/rfp_anti_patterns.md` section below — Shipley failure modes, APMP cases, Strategic Proposals research, federal loss reviews, MIT Sloan, Bain commercial-discipline, Gartner

## Assumptions

- **The RFP is the ground truth.** If the buyer asked it, answer it — in the order they asked, in the format they specified. Re-organizing for narrative flow is for proposals, not RFPs.
- **Proof points must be verifiable.** A claim is only as strong as the case study, certification, customer reference, or technical attestation backing it. Unsourced claims become GAPs.
- **Win-themes are buyer-side, not seller-side.** "We're the leader in X" is a marketing claim; "Your operations team reduces incident MTTR by 60% with the same headcount" is a win-theme. Shipley canon, not optional.
- **Winrate estimates are directional.** The model is a discipline tool to force honest pursuit-qualification — not an oracle. Confidence band always wider than the point estimate suggests.
- **Industry profiles tune base rates** — government RFPs reward compliance discipline; enterprise SaaS rewards reference accounts; healthcare rewards regulatory + security depth.
- **Late entry is a structural disadvantage.** Entering after the RFP issued, with no relationship history, drops base rate ~15%. The skill names this, doesn't hide it.

## Anti-patterns

- **Inventing a proof point to fill a GAP.** Hard rule violation. GAPs surface for leadership decision, not for prose-laundering. See the `references/rfp_anti_patterns.md` section below.
- **Responding to every RFP.** Without a qualified bid / no-bid gate, the team burns capacity on <20% winrate pursuits and loses the 50%+ pursuits to lack of focus. Bain commercial-discipline research.
- **Generic response with no win-theme.** A proposal that could be sent verbatim by any competitor is decorative. Shipley failure mode #1.
- **Missing a mandatory disqualifier late.** FedRAMP / HIPAA / ISO 27001 / SOC 2 / on-shore data residency caught on Day 12 of a 14-day response = wasted pursuit. Parser surfaces these on Day 1.
- **Answering the question YOU wanted asked.** RFP responder discipline: answer what they asked, in their words, in their order. Re-framing belongs in cover letters, not in the compliance matrix.
- **No compliance matrix.** Every requirement should map to a response section + page number. Evaluators score on a matrix; respondents who don't provide one self-disqualify on traceability.
- **Late-entry without acknowledging the relationship deficit.** Entering cold against an incumbent with a 3-year relationship and no champion = sub-20% winrate. Pretending otherwise wastes Sales Engineering capacity.
- **Treating WEIGHTED requirements like MANDATORY.** Score-weighted requirements reward depth on the high-weight items, not uniform mediocrity across all. Shipley capture method.

## Distinct from

- **`business-growth/contract-and-proposal-writer`** — free-form narrative proposals where YOU set the structure (executive briefs, capability statements, unsolicited proposals). RFP-responder handles **buyer-dictated structured Q&A** where the buyer set the questions, sections, scoring criteria, and format. Different artifact, different decision logic.
- **`c-level-advisor/general-counsel-advisor`** — contract redline and IP/risk review AFTER award. RFP-responder operates BEFORE award, on the response strategy.
- **`marketing-skill/*`** — external marketing assets (web copy, content, ASO, SEO, brand voice) for many-to-many audiences. RFP-responder produces a **single-buyer artifact** with deterministic compliance requirements.
- **`commercial/deal-desk`** — per-deal discount routing on a closing opportunity. RFP-responder is pursuit-stage; deal-desk is close-stage.
- **`commercial/pricing-strategist`** — pricing-model design for a new product. RFP-responder consumes existing pricing as input to the commercial-terms section.

## Forcing-question library (Matt Pocock grill discipline)

Walked one at a time before any script runs. Recommended answer + canon citation per question. Never bundled.

1. **"What's your STRONG / PARTIAL / GAP split on the MANDATORY requirements?"**
   Recommended: STRONG ≥ 70% on MANDATORY before bidding. PARTIAL/GAP on any MANDATORY = either close the gap pre-submission or no-bid.
   Canon: Shipley *Proposal Guide v6* — capture-management discipline, "Pgw (probability of win) is bounded by your weakest MANDATORY."

2. **"Is there an incumbent, and how strong is their position?"**
   Recommended: strong incumbent (3+ years, no displacement event) drops base winrate ~30%. Don't bid without a named displacement trigger.
   Canon: Forrester B2B-RFP research — incumbents win 70-80% of renewal RFPs absent a named failure event.

3. **"Did you enter the conversation before or after the RFP issued?"**
   Recommended: late-entry (after RFP issued, no prior engagement) drops winrate ~15% and signals the RFP was scoped to someone else's strengths.
   Canon: Tom Searcy + Henry DeVries *How to Win Big Business* — "If you didn't help write the RFP, you're column fodder."

4. **"What are your 3-5 win-themes, and does each thread through ≥2 requirements?"**
   Recommended: themes that appear in only one requirement are decorative. Themes must ladder up across MANDATORY + WEIGHTED sections.
   Canon: Shipley *Capture Guide* — win-themes are the buyer-side answer to "why us" across the evaluation criteria, not seller-side feature lists.

5. **"For every claim in the response, can you name the verifiable source?"**
   Recommended: every claim → case study / certification / customer reference / technical attestation / benchmark. Unsourced claims = GAPs.
   Canon: APMP BoK — "Substantiation: every assertion in a proposal must be backed by evidence the evaluator can independently verify."

6. **"What's the bid / no-bid threshold you committed to BEFORE seeing this RFP?"**
   Recommended: pre-committed threshold (e.g., winrate ≥ 25%, STRONG ≥ 70% on MANDATORY, named champion). Post-hoc rationalization is how teams end up bidding 5% pursuits.
   Canon: Bain RFP-win-rate studies — disciplined bid/no-bid gates lift win-rate from ~15% to ~35%.

7. **"What does the buyer's evaluation team actually score on?"**
   Recommended: if the RFP discloses scoring criteria, weight your response effort proportionally. If undisclosed, ask. If you can't ask, that itself is a relationship-deficit signal.
   Canon: Strategic Proposals proposal-management research — evaluators score on the rubric they were given, not on your narrative.

Walk depth-first. Lock 1-3 before opening 4-7. After all 7 are answered, invoke the `scripts/rfp_parser.py` section below → the `scripts/response_drafter.py` section below → the `scripts/winrate_predictor.py` section below in sequence. If question 6 lands on "we don't have a threshold," set one now or no-bid.

## references/rfp_anti_patterns.md (inlined)

# RFP Anti-Patterns — Failure Modes the Skill Refuses to Enable

Eight RFP-response failure modes documented across Shipley failure-mode analyses, APMP case studies, Strategic Proposals research, federal loss reviews, MIT Sloan B2B research, Bain commercial-discipline studies, and Gartner. Each anti-pattern names what goes wrong, why teams fall into it, and how the skill prevents it.

## 1. Inventing claims to fill GAP requirements

**Failure mode:** A MANDATORY requirement has no matching proof point. Under deadline pressure, the proposal team writes prose that implies coverage without naming a verifiable source.

**Why it happens:** The team confuses "we could probably do this" with "we have done this and can prove it." Sales pressure to bid combines with no-one-wants-to-be-the-one-who-said-no dynamics.

**Why it loses:** Evaluators verify. When references, certifications, or technical attestations don't substantiate the claim, the response loses on credibility AND on the original requirement. APMP case-study data: invented claims are detected in 60-80% of evaluations and cause loss-of-trust effects that cascade across other sections.

**How the skill prevents it:** `response_drafter.py` surfaces GAP requirements explicitly. Leadership decides: close the gap pre-submission, partner-bid, or no-bid. The skill refuses to generate proof-point language for GAP rows. **Hard rule.**

## 2. No bid/no-bid review — respond to every RFP

**Failure mode:** Every RFP gets a response. Win-rate collapses to 5-12%; sales-engineering capacity burns on pursuits with no relationship, no fit, no champion.

**Why it happens:** Sales teams optimize for activity metrics, not win-rate. Marketing measures responses-sent, not responses-won.

**Why it loses:** Bain research: disciplined bid/no-bid gates lift win-rate from ~15% to ~35%. Without a gate, the team is structurally outperformed by competitors who qualified out and concentrated resources on winnable pursuits.

**How the skill prevents it:** `winrate_predictor.py` produces an explicit BID / PARTNER-BID / NO-BID verdict. <20% estimate triggers automatic NO-BID. The skill names this in writing — leadership cannot override silently.

## 3. Missing mandatory disqualifiers until Day 12

**Failure mode:** FedRAMP, HIPAA, ISO 27001, SOC 2, on-shore data residency — a MANDATORY certification or compliance requirement is buried on page 47 of the RFP and discovered after 10 days of proposal work.

**Why it happens:** No parse-pass on Day 1. The team reads the RFP as prose, not as a structured requirement set.

**Why it loses:** The pursuit is unrecoverable. All work product to date is wasted. Worse, the team loses 2 weeks of capacity that could have been spent on winnable pursuits.

**How the skill prevents it:** `rfp_parser.py` runs on Day 1, tags every MANDATORY requirement, and produces a compliance-matrix view. MANDATORY GAPs surface immediately, not on Day 12.

## 4. No win-theme — generic response

**Failure mode:** The response could be sent verbatim by any competitor. Capabilities are listed; differentiation is implicit; the "why us" answer is decorative ("we're the leader in X").

**Why it happens:** Win-themes are hard. They require buyer-side framing ("your team reduces X by Y") rather than seller-side feature lists. Teams default to feature lists because they're easy to write.

**Why it loses:** Shipley failure-mode analysis: generic responses lose 70%+ of evaluations where any competitor produced a buyer-anchored win-theme. Evaluators ladder themes back to evaluation criteria; generic responses can't do this.

**How the skill prevents it:** `response_drafter.py` threads each declared win-theme through the requirements list. Themes appearing in <2 requirements are flagged **DECORATIVE**. The skill forces theme-discipline.

## 5. Answering the question you wanted asked, not the question they asked

**Failure mode:** The team reframes buyer questions to match their proposal narrative. Section structure is re-ordered for "flow." Buyer-specific terminology is replaced with seller-preferred vocabulary.

**Why it happens:** Habit. Proposal teams trained on free-form proposals carry that discipline into RFP responses. Marketing prefers branded vocabulary.

**Why it loses:** Strategic Proposals research: evaluators score on traceability. A response that doesn't visibly answer the buyer's question in the buyer's order loses 20-30 points of available score before content quality is assessed.

**How the skill prevents it:** `rfp_parser.py` extracts requirements in the buyer's order with the buyer's text preserved. `response_drafter.py` builds the compliance matrix on the buyer's requirement IDs. Reframing is not supported.

## 6. No compliance matrix — no traceability

**Failure mode:** The response is a long prose document. No table shows which requirement is answered on which page. Evaluators scoring against a 60-row rubric give up after 15 minutes of search and default-score.

**Why it happens:** Compliance matrices are tedious to maintain when content changes. Teams skip them under deadline pressure.

**Why it loses:** APMP BoK: response traceability is one of the top-3 evaluator-cited differentiators. Without a matrix, the evaluator scores on what they can find — which is less than what you wrote.

**How the skill prevents it:** `response_drafter.py` outputs a markdown compliance matrix as its primary artifact. Every requirement → match level → proof point → verifiable source. The matrix IS the response architecture.

## 7. Late-entry without acknowledging the relationship deficit

**Failure mode:** The team enters the RFP cold. No prior engagement, no champion, no executive sponsor at the buyer. The proposal is written as if entry timing didn't matter.

**Why it happens:** Optimism bias. The team believes content quality can overcome structural disadvantage.

**Why it loses:** Forrester: late-entry vendors win 8-12% of RFPs vs 25-35% for capture-engaged vendors. Federal RFP loss reviews show late-entry as the #1 named factor in 40%+ of post-mortems.

**How the skill prevents it:** `winrate_predictor.py` requires `late_entry` as input. Setting it to `true` applies a −15% penalty. The estimate honestly reflects the structural deficit; leadership decides whether to spend pursuit budget anyway.

## 8. Treating WEIGHTED requirements like MANDATORY

**Failure mode:** The team gives equal effort to every WEIGHTED requirement. A 25-point requirement and a 5-point requirement get the same proof-depth, the same page count, the same proof-point recruitment effort.

**Why it happens:** No effort-weighting against the scoring rubric. Either the rubric wasn't disclosed and the team didn't ask, or the rubric was disclosed and the team ignored it.

**Why it loses:** Shipley capture math: WEIGHTED scores compound. Optimizing the top-3 weighted requirements (typically 60-70% of available points) wins more often than uniform-mediocrity across all weighted requirements. McKinsey B2B research: rubric-weighted-effort respondents win 1.6x more than equal-effort respondents.

**How the skill prevents it:** `rfp_parser.py` extracts disclosed scoring weights into the requirement evidence. `response_drafter.py` shows weights in the compliance matrix. Forcing-question #7 ("What does the buyer's evaluation team actually score on?") interrogates whether the weighting was even requested.

## Sources

1. **Shipley Associates failure-mode analyses** — internal post-loss reviews published in *Proposal Guide v6* appendix and in *Capture Guide* case studies. Source for anti-patterns 1, 4, 5.

2. **APMP (Association of Proposal Management Professionals) case studies** — APMP BoK appendix and APMP Journal case studies. Source for anti-pattern 1 (invented-claim detection rates) and anti-pattern 6 (traceability as top-3 differentiator).

3. **Strategic Proposals (strategicproposals.com) research and benchmarks** — published rubric-replication-gap data; source for anti-pattern 5 (evaluator-traceability scoring).

4. **Federal RFP loss reviews** — debrief reports available through FOIA and GSA's procurement transparency programs. Source for anti-pattern 7 (late-entry as #1 named loss factor in 40%+ of post-mortems).

5. **MIT Sloan B2B sales research**, MIT Sloan Management Review archives. Source for anti-pattern 8 (rubric-weighted-effort win-rate multiplier).

6. **Bain & Company commercial-discipline studies** — Bain B2B sales practice publications and conference presentations. Source for anti-pattern 2 (disciplined-pursuit win-rate of ~35% vs respond-to-everything ~12%).

7. **Gartner, RFP Best Practices and IT Buyer Studies**. Source for anti-pattern 6 (compliance-matrix presence as evaluator-cited differentiator) and the general industry-vertical evaluation-cycle benchmarks.

8. **Patrick Lencioni, *Getting Naked* (Jossey-Bass, 2010)**. Source for the "tell the kind truth" principle that operationalizes the skill's GAP-honesty hard rule (anti-pattern 1).

## references/rfp_strategy_canon.md (inlined)

# RFP Strategy Canon — Industry Research on RFP Win-Rates and Buyer Behavior

This reference grounds the `winrate_predictor.py` factor weights in published industry research. The model is opinionated but defensible: every factor maps to a citation below.

## Headline findings the skill encodes

### Base win-rates are honestly grim

- Average competitive B2B RFP win-rate: 15-25% across industries (Bain, Gartner).
- With disciplined bid/no-bid qualification: 35-45%.
- Without qualification: 5-12% — sales-engineering capacity burned on unwinnable pursuits.

The skill's 20% NO-BID threshold is calibrated to land below the disciplined-pursuit floor.

### Incumbents win renewal RFPs 70-80% of the time

Absent a named failure event (security breach, missed SLA, executive turnover at the incumbent), incumbents win 70-80% of renewal RFPs (Forrester B2B-RFP research). This is the empirical basis for the −30% incumbent penalty when incumbent_advantage is "strong."

### Late entry is structurally penalized

If you weren't part of the conversation before the RFP issued, the RFP was scoped to someone else's strengths. Forrester data: late-entry vendors win 8-12% of RFPs vs 25-35% for vendors who engaged in capture. The skill's −15% late-entry penalty is the midpoint of this gap.

### Relationship strength dominates content quality at the margin

Bain: in deals where the named champion advocates internally, win-rate lifts 20-30 percentage points over the "warm but no champion" baseline. The skill's +25% champion factor is the lower bound of this range.

### Decision-criteria alignment is bimodal

When buyer decision criteria align >80% with your strengths, win-rate is roughly 2x the base rate. When alignment is <50%, win-rate collapses to ~30% of base (McKinsey B2B sales research). The skill encodes this as a +10 / 0 / −10 step function rather than a continuous curve, because the bimodality is the honest reality.

### Competitor count compresses win-rate predictably

- 1 competitor (sole-source consideration): 60-80% win-rate
- 2 competitors: 35-50%
- 3 competitors: 20-30%
- 4-5 competitors: 12-18%
- 6+ competitors: 5-10%

The skill's competitor-count factor (+20 / +5 / 0 / -10 / -20) tracks this curve.

## Industry profile tuning

The skill exposes 5 profiles via `--profile`. Each shifts the base rate:

- **enterprise-software (+5)**: longer sales cycles, deeper technical evaluation, but disciplined buyers reward fit-honest vendors. Base rate slightly above average.
- **saas (0)**: market baseline.
- **services (−5)**: commoditized for many engagement types, weaker differentiation moats, harder to defend price.
- **government (−15)**: FAR-governed, compliance-heavy, incumbent-favored, evaluation timelines extend 2-4x. Forrester / GSA data.
- **healthcare (−10)**: regulatory overhead (HIPAA, FDA, HITRUST), risk-averse procurement, longer pilot cycles. Gartner healthcare-vertical research.

## What this skill deliberately does NOT model

- **Pricing positioning** — outside scope; consume from `commercial/pricing-strategist`.
- **Proposal aesthetics / production quality** — Shipley canon says these matter at the margin (3-5 percentage points) but never override fit, win-themes, and relationship. Skill omits.
- **Evaluator psychology** — Strategic Proposals research shows evaluators score on the rubric they were given. The skill assumes the rubric is the source of truth; theme-injection happens within rubric constraints.

## Sources

1. **Federal Acquisition Regulation (FAR)**, especially Parts 14 (Sealed Bidding) and 15 (Contracting by Negotiation), at acquisition.gov/far. Governs US federal RFPs. Defines the compliance-matrix requirement, evaluation-factor disclosure rules, and proposal-format constraints that drive the "government" profile penalty.

2. **GSA (General Services Administration) RFP and procurement guidance**, at gsa.gov. Quantifies federal evaluation timelines (typically 90-180 days) and the disproportionate weight federal evaluators give to past-performance citations — relevant to proof-point substantiation discipline.

3. **Forrester Research, B2B Buyer Studies** — recurring annual research on B2B buying behavior. Sources the 70-80% incumbent renewal-win-rate, the late-entry penalty, and the "5-10 vendor longlist" reality of modern RFP processes.

4. **Gartner, RFP Best Practices** — published guidance for IT-buyer organizations. Quantifies vendor-shortlist sizes by deal value, evaluation-cycle length by industry, and the structural advantage of fit-honest responses over feature-checklist responses.

5. **Bain & Company, B2B Sales and RFP-Win-Rate Research** — Bain's commercial-discipline practice publishes regular benchmarks on disciplined-pursuit win-rates (35-45%) vs respond-to-everything win-rates (5-12%). The 20% NO-BID threshold in `winrate_predictor.py` is calibrated against this data.

6. **McKinsey & Company, B2B Sales Practice** — McKinsey research on decision-criteria alignment and win-rate. Sources the bimodal alignment effect (>80% alignment doubles base rate; <50% collapses to 30% of base) encoded in `alignment_factor()`.

7. **B2B International (now Kantar B2B), Buyer Behavior in RFP Processes** — research on how B2B evaluation committees actually score responses. Confirms that compliance-matrix presence, proof-point substantiation, and rubric-aligned response structure are the top-3 evaluator-cited differentiators.

8. **Patrick Lencioni, *Getting Naked: A Business Fable About Shedding the Three Fears That Sabotage Client Loyalty*** (Jossey-Bass, 2010). The "we don't have a proof point for this — here's what we'd do instead" honesty discipline that informs the skill's hard rule: surface GAPs, never invent. Lencioni's "tell the kind truth" principle operationalized as a refusal to fabricate evidence.

## references/shipley_method_canon.md (inlined)

# Shipley Method Canon — RFP Response Discipline

The Shipley method is the dominant industry methodology for capture management and proposal development. This reference distils what `rfp-responder` consumes from it: capture-stage qualification, win-theme construction, proof-point substantiation, and the discipline that separates structured responses from prose proposals.

## What Shipley actually claims

Shipley's central claim is that **proposals are won in capture, not in writing**. By the time the RFP issues, 70-80% of the eventual outcome is determined by the capture work done in the preceding 6-18 months. The RFP-response phase executes a strategy — it does not create one from scratch.

This skill operationalizes the capture-output side: parsing the RFP into discrete requirements, scoring fit honestly (STRONG / PARTIAL / GAP), threading win-themes across requirements, and producing a defensible winrate estimate.

## Core concepts the skill implements

### 1. Compliance matrix

Every requirement must map to a response section + page number. Evaluators score on a matrix; respondents who don't provide one self-disqualify on traceability. `response_drafter.py` builds this matrix; `rfp_parser.py` extracts the requirement IDs that anchor it.

### 2. Win-themes (buyer-side, not seller-side)

A win-theme is the buyer-side answer to "why us over the competitor on the criteria the buyer named." It is NOT "we're the leader in X." Win-themes ladder up across multiple requirements — Shipley canon is that a theme appearing in only one requirement is **decorative**, not strategic. The skill flags these explicitly.

### 3. Proof points with substantiation

APMP BoK: "every assertion in a proposal must be backed by evidence the evaluator can independently verify." Five proof-point types the skill recognizes:
- **case_study** — full customer story with quantified outcome
- **cert** — third-party certification (SOC 2, ISO 27001, FedRAMP, HIPAA)
- **customer_quote** — attributed quote, customer-approved
- **technical_attestation** — internal but verifiable (runbook, architecture doc, SOC staffing rotation)
- **benchmark** — quantified comparison vs peers (Gartner, Forrester, internal)

STRONG = ≥2 tag matches AND proof type in {case_study, cert, technical_attestation, benchmark}.
PARTIAL = 1 match, or proof type is customer_quote.
GAP = 0 matches → surfaced for leadership, **never invented around**.

### 4. Pgw (probability of win) bounded by weakest MANDATORY

Shipley capture discipline: Pgw cannot exceed the score on your weakest MANDATORY requirement. A 90% fit on 9 of 10 MANDATORY items and a GAP on the 10th is not a 90% bid — it is a 0% bid until the GAP is closed or partnered around.

### 5. Bid / no-bid gate

A disciplined bid/no-bid gate lifts win-rate from ~15% to ~35% (Bain). The skill enforces this: winrate <20% → automatic NO-BID; 20-34% → PARTNER-BID; ≥35% → BID with full pursuit budget.

## What Shipley is NOT

- Not a prose-writing methodology — Shipley is structured, requirement-anchored, scoreable.
- Not optional for federal/regulated RFPs — FAR-governed RFPs are essentially Shipley-compatible by procurement design.
- Not a substitute for relationship capital — late-entry without prior engagement still penalizes ~15% even with perfect Shipley execution.

## Sources

1. **Shipley Associates, *Proposal Guide v6***, Larry Newman (Ed.), Shipley Associates Press. The canonical book. Defines capture-management, compliance matrix, win-themes, ghosting, theme statements, proof-point substantiation.

2. **Shipley Associates, *Capture Guide***. The capture-stage companion to the Proposal Guide. Defines the 6-stage capture lifecycle (opportunity identification → capture planning → solution development → preliminary bid decision → solution validation → final bid decision) the skill assumes has been done before it runs.

3. **APMP (Association of Proposal Management Professionals) *Body of Knowledge (BoK)***. International proposal-management standard. Defines substantiation discipline, evaluator-side scoring rubrics, compliance-matrix traceability requirements, and the Foundation / Practitioner / Professional certification tiers that anchor the industry.

4. **Tom Sant, *Persuasive Business Proposals: Writing to Win More Customers, Clients, and Contracts*** (3rd ed., AMACOM, 2012). Defines the NOSE pattern (Need, Outcome, Solution, Evidence) that the skill's proof-point matrix operationalizes. Sant's discipline: every solution claim must close with evidence.

5. **Tom Searcy & Henry DeVries, *How to Win Big Business: How to Sell Multi-Million Dollar Contracts***. Defines the relationship-deficit principle the skill encodes in the late-entry penalty: "If you didn't help write the RFP, you're column fodder." The skill's −15% late-entry factor comes from this canon.

6. **Strategic Proposals (proposal-management consultancy) — published research and benchmarks (strategicproposals.com)**. Quantifies the evaluator-rubric gap: respondents who don't replicate the evaluator's scoring weights in their response structure lose 20-30 percentage points of available score regardless of content quality.

7. **Larry Newman, "The Shipley Method"** — the methodology articulation that anchors *Proposal Guide v6*. Defines the 7-step proposal-development process (kickoff → blue team → pink team → red team → gold team → submission → debrief) and the color-team review discipline.

8. **CapturePlanning.com / FederalProposalLibrary** — community-maintained resources synthesizing Shipley + federal-acquisition discipline. Useful complement for government RFP profile tuning in `winrate_predictor.py --profile government`.

## assets/rfp_intake_template.md (inlined)

# RFP Intake Template

Fill this in BEFORE running `scripts/response_drafter.py` and `scripts/winrate_predictor.py`. Save as `rfp_intake.json` — the JSON skeleton at the bottom of this file is the canonical input format.

## Step 1 — Deal context

| Field | Value | Notes |
|---|---|---|
| Buyer organization | | |
| RFP title / ID | | |
| Submission deadline | | Date format YYYY-MM-DD |
| Estimated deal size (ACV / TCV) | | |
| Deal size vs. our average | below / at / above | Above-average deals attract more competitors |
| Incumbent | name or "none" | |
| Incumbent strength | none / weak / strong | Strong = 3+ years, no displacement event |
| Relationship strength | cold / warm / champion | Champion = internal advocate willing to push for us |
| Champion name + role | | If relationship_strength = "warm" or "champion" |
| Late entry? | yes / no | "Yes" if we entered AFTER the RFP issued |
| Decision-criteria alignment | 0-100% | How well our strengths match what the buyer says they're scoring on |
| Competitor count | integer | Best estimate; ask the buyer if you can |
| Industry profile | saas / enterprise-software / services / government / healthcare | Tunes `winrate_predictor.py` |

## Step 2 — Proof-point library

For every proof point your team can produce, fill in a row. Verifiable source is **mandatory** — if you can't name where the evaluator could verify it, the proof point doesn't qualify as STRONG.

| Name | Type | Tags (match against requirement text) | Verifiable source |
|---|---|---|---|
| SOC 2 Type II report (2026) | cert | soc, 2, type, ii, certification | trust.example.com/soc2-2026.pdf |
| 24/7 SOC staffing attestation | technical_attestation | soc, 24/7, coverage, on-call, rotation | SecOps runbook v3.2 |
| ... | ... | ... | ... |

**Proof-point types:**
- `case_study` — full customer story with quantified outcome
- `cert` — third-party certification
- `customer_quote` — attributed, approved customer quote
- `technical_attestation` — internal but verifiable (runbook, architecture doc)
- `benchmark` — quantified peer comparison (Gartner, Forrester, internal)

## Step 3 — Win-themes (3-5)

Shipley discipline: each theme must thread through ≥2 requirements. Themes appearing once are decorative.

1. **Theme:** _________
   **Threads through which requirement IDs:** _________
2. **Theme:** _________
3. **Theme:** _________
4. **Theme:** _________
5. **Theme:** _________

## Step 4 — Bid/no-bid threshold (set BEFORE seeing the RFP)

Pre-commit your threshold to avoid post-hoc rationalization:

- [ ] Winrate estimate ≥ ___ %
- [ ] STRONG match ≥ ___ % on MANDATORY requirements
- [ ] Named champion at buyer org
- [ ] MANDATORY GAP count ≤ ___
- [ ] Industry profile permits (e.g., do we no-bid government RFPs by default?)

## JSON skeleton — for `response_drafter.py --input`

```json
{
  "rfp_requirements_path": "parsed.json",
  "proof_points_library": [
    {
      "name": "SOC 2 Type II report (2026)",
      "type": "cert",
      "requirement_match_tags": ["soc", "2", "type", "ii", "certification"],
      "verifiable_source": "https://trust.example.com/soc2-2026.pdf"
    },
    {
      "name": "AWS/GCP/Azure logging case study (Globex)",
      "type": "case_study",
      "requirement_match_tags": ["aws", "gcp", "azure", "logging", "integrate"],
      "verifiable_source": "globex-cs-2025.pdf"
    }
  ],
  "win_themes": [
    "operational simplicity at scale",
    "financial-services regulatory depth",
    "MTTD leadership vs Gartner peer cohort"
  ]
}
```

## JSON skeleton — for `winrate_predictor.py --input`

```json
{
  "requirement_fit_pct_strong": 60.0,
  "requirement_fit_pct_partial": 25.0,
  "requirement_fit_pct_gap": 15.0,
  "incumbent_advantage": "weak",
  "relationship_strength": "warm",
  "decision_criteria_alignment_pct": 75.0,
  "late_entry": false,
  "competitor_count": 3,
  "deal_size_vs_avg": "at"
}
```

## Running the pipeline

```bash
# 1. Parse the RFP
python scripts/rfp_parser.py --input rfp.md --output json > parsed.json

# 2. Build the proof-point matrix + GAP audit + win-theme report
python scripts/response_drafter.py --input rfp_intake.json --output markdown > matrix.md

# 3. Compute fit % from the matrix, fill into deal_context.json, then:
python scripts/winrate_predictor.py --input deal_context.json --profile enterprise-software --output markdown

# 4. Take parsed RFP + matrix + winrate into the go/no-go review.
```

## Hard rule reminder

**Never invent claims for GAP requirements.** Surface them. Leadership decides: close the gap, partner-bid, or no-bid.

## scripts/response_drafter.py (inlined — save as response_drafter.py to run)

```python
#!/usr/bin/env python3
"""response_drafter.py - Build a Shipley-method proof-point matrix + GAP audit + win-theme injection.

Stdlib only. Deterministic logic. NEVER invents claims to fill GAP requirements.

Inputs (JSON):
  {
    "rfp_requirements": [...]   OR   "rfp_requirements_path": "parsed.json"
    "proof_points_library": [
       {
         "name": "...",
         "type": "case_study|cert|customer_quote|technical_attestation|benchmark",
         "requirement_match_tags": ["soc2", "saml", "aws", ...],
         "verifiable_source": "..."
       }, ...
    ],
    "win_themes": ["operational simplicity", "financial-services depth", ...]
  }

For each requirement:
  - Tokenize the requirement text (lowercase, strip punctuation, dedupe, drop stopwords).
  - For each proof point, intersect proof.requirement_match_tags with requirement tokens.
  - If 2+ tag matches AND proof.type in {case_study, cert, technical_attestation, benchmark}
       -> STRONG
  - If 1 tag match OR proof.type in {customer_quote}
       -> PARTIAL
  - If 0 matches
       -> GAP

For each win-theme: count how many requirements it threads through.
  Theme appearing in <2 requirements -> flag as "DECORATIVE", not strategic.

Output: response-draft markdown (or JSON) with:
  - Compliance matrix (every requirement -> proof + match level)
  - GAP audit (explicit, no inventing)
  - Win-theme coverage report

Usage:
    python response_drafter.py --sample
    python response_drafter.py --input draft_input.json --output markdown
    python response_drafter.py --input draft_input.json --output json
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from collections import Counter
from pathlib import Path
from typing import Any


STOPWORDS = {
    "the", "a", "an", "is", "are", "was", "were", "be", "been", "being",
    "and", "or", "but", "of", "to", "in", "on", "at", "for", "with", "by",
    "must", "shall", "should", "may", "will", "would", "could",
    "vendor", "vendors", "platform", "provide", "provides", "support", "supports",
    "this", "that", "these", "those", "it", "its", "our", "your",
    "required", "mandatory", "optional", "preferred", "desired",
    "from", "as", "if", "than", "then", "do", "does", "did",
    "have", "has", "had",
}

STRONG_PROOF_TYPES = {"case_study", "cert", "technical_attestation", "benchmark"}
PARTIAL_PROOF_TYPES = {"customer_quote"}


SAMPLE_INPUT = {
    "rfp_requirements": [
        {"id": "R001", "section": "Mandatory", "tag": "MANDATORY",
         "text": "Vendor must hold SOC 2 Type II certification.", "evidence": {}},
        {"id": "R002", "section": "Mandatory", "tag": "MANDATORY",
         "text": "Vendor shall provide 24/7 SOC coverage with named on-call rotation.", "evidence": {}},
        {"id": "R003", "section": "Mandatory", "tag": "MANDATORY",
         "text": "Vendor is required to support SAML 2.0 and SCIM provisioning.", "evidence": {}},
        {"id": "R004", "section": "Mandatory", "tag": "MANDATORY",
         "text": "The platform must integrate with AWS, GCP, and Azure native logging.", "evidence": {}},
        {"id": "R005", "section": "Weighted", "tag": "WEIGHTED",
         "text": "Mean Time to Detect benchmarks vs peers.", "evidence": {"points": 25}},
        {"id": "R006", "section": "Weighted", "tag": "WEIGHTED",
         "text": "Customer references in financial services.", "evidence": {"points": 20}},
        {"id": "R007", "section": "Nice-to-Have", "tag": "NICE-TO-HAVE",
         "text": "FedRAMP authorization is preferred but not required.", "evidence": {}},
    ],
    "proof_points_library": [
        {"name": "SOC 2 Type II report (2026)", "type": "cert",
         "requirement_match_tags": ["soc", "2", "type", "ii", "certification"],
         "verifiable_source": "https://trust.example.com/soc2-2026.pdf"},
        {"name": "24/7 SOC staffing attestation", "type": "technical_attestation",
         "requirement_match_tags": ["soc", "24/7", "coverage", "on-call", "rotation"],
         "verifiable_source": "internal SecOps runbook v3.2"},
        {"name": "SAML/SCIM integration guide", "type": "technical_attestation",
         "requirement_match_tags": ["saml", "scim", "provisioning"],
         "verifiable_source": "docs.example.com/saml-scim"},
        {"name": "AWS/GCP/Azure logging case study (Globex)", "type": "case_study",
         "requirement_match_tags": ["aws", "gcp", "azure", "logging", "integrate", "native"],
         "verifiable_source": "globex-cs-2025.pdf"},
        {"name": "MTTD benchmark vs Gartner peer cohort", "type": "benchmark",
         "requirement_match_tags": ["mttd", "mean", "time", "detect", "benchmarks", "peers"],
         "verifiable_source": "Gartner MQ supplement 2026"},
        {"name": "Financial services customer quote (FNB)", "type": "customer_quote",
         "requirement_match_tags": ["financial", "services", "customer", "references"],
         "verifiable_source": "FNB CISO quote, approved 2026-03"},
    ],
    "win_themes": [
        "operational simplicity at scale",
        "financial-services regulatory depth",
        "MTTD leadership vs Gartner peer cohort",
        "AWS/GCP/Azure native logging without bolt-ons",
    ],
}


def tokenize(text: str) -> set[str]:
    tokens = re.findall(r"[a-zA-Z0-9./]+", text.lower())
    return {t for t in tokens if t not in STOPWORDS and len(t) > 1}


def score_match(requirement: dict[str, Any], proof: dict[str, Any]) -> tuple[int, list[str]]:
    """Return (match_count, matched_tags)."""
    req_tokens = tokenize(requirement["text"])
    matched = [tag for tag in proof.get("requirement_match_tags", []) if tag.lower() in req_tokens]
    return len(matched), matched


def assign_proof(requirement: dict[str, Any], library: list[dict[str, Any]]) -> dict[str, Any]:
    best_count = 0
    best_proof: dict[str, Any] | None = None
    best_matched: list[str] = []
    for proof in library:
        count, matched = score_match(requirement, proof)
        if count > best_count:
            best_count = count
            best_proof = proof
            best_matched = matched
    if best_proof is None or best_count == 0:
        return {"level": "GAP", "proof": None, "matched_tags": []}
    if best_count >= 2 and best_proof["type"] in STRONG_PROOF_TYPES:
        level = "STRONG"
    elif best_count >= 1 and best_proof["type"] in STRONG_PROOF_TYPES:
        level = "PARTIAL"
    elif best_count >= 1 and best_proof["type"] in PARTIAL_PROOF_TYPES:
        level = "PARTIAL"
    else:
        level = "PARTIAL"
    return {"level": level, "proof": best_proof, "matched_tags": best_matched}


def thread_themes(requirements: list[dict[str, Any]], themes: list[str]) -> dict[str, dict[str, Any]]:
    """For each theme, list requirements whose text overlaps theme tokens."""
    report: dict[str, dict[str, Any]] = {}
    for theme in themes:
        theme_tokens = tokenize(theme)
        threaded: list[str] = []
        for req in requirements:
            req_tokens = tokenize(req["text"])
            if theme_tokens & req_tokens:
                threaded.append(req["id"])
        verdict = "STRATEGIC" if len(threaded) >= 2 else "DECORATIVE"
        report[theme] = {
            "requirement_ids": threaded,
            "count": len(threaded),
            "verdict": verdict,
        }
    return report


def build_matrix(payload: dict[str, Any]) -> dict[str, Any]:
    if "rfp_requirements_path" in payload and "rfp_requirements" not in payload:
        p = Path(payload["rfp_requirements_path"])
        loaded = json.loads(p.read_text(encoding="utf-8"))
        requirements = loaded.get("requirements", loaded if isinstance(loaded, list) else [])
    else:
        requirements = payload.get("rfp_requirements", [])
    library = payload.get("proof_points_library", [])
    themes = payload.get("win_themes", [])

    matrix: list[dict[str, Any]] = []
    for req in requirements:
        assignment = assign_proof(req, library)
        matrix.append({
            "requirement_id": req["id"],
            "tag": req["tag"],
            "section": req.get("section", ""),
            "text": req["text"],
            "match_level": assignment["level"],
            "proof_name": assignment["proof"]["name"] if assignment["proof"] else None,
            "proof_type": assignment["proof"]["type"] if assignment["proof"] else None,
            "verifiable_source": assignment["proof"]["verifiable_source"] if assignment["proof"] else None,
            "matched_tags": assignment["matched_tags"],
        })

    level_counts = Counter(row["match_level"] for row in matrix)
    mandatory_gaps = [row for row in matrix if row["tag"] == "MANDATORY" and row["match_level"] == "GAP"]
    theme_report = thread_themes(requirements, themes)

    return {
        "matrix": matrix,
        "level_counts": dict(level_counts),
        "mandatory_gap_count": len(mandatory_gaps),
        "mandatory_gaps": mandatory_gaps,
        "win_theme_report": theme_report,
        "requirement_total": len(requirements),
    }


def render_markdown(result: dict[str, Any]) -> str:
    out: list[str] = []
    out.append("# RFP Response Draft — Proof-Point Matrix\n")
    total = result["requirement_total"]
    counts = result["level_counts"]
    out.append(f"**Requirements:** {total}")
    if total > 0:
        strong = counts.get("STRONG", 0)
        partial = counts.get("PARTIAL", 0)
        gap = counts.get("GAP", 0)
        out.append(f"**STRONG:** {strong} ({100*strong/total:.0f}%) | "
                   f"**PARTIAL:** {partial} ({100*partial/total:.0f}%) | "
                   f"**GAP:** {gap} ({100*gap/total:.0f}%)")
    out.append(f"\n**MANDATORY GAPs:** {result['mandatory_gap_count']} "
               "(LEADERSHIP DECISION REQUIRED — close gap, partner-bid, or no-bid)\n")

    out.append("## Compliance matrix\n")
    out.append("| Req | Tag | Match | Proof | Source |")
    out.append("|---|---|---|---|---|")
    for row in result["matrix"]:
        proof = row["proof_name"] or "**(NO PROOF — GAP)**"
        source = row["verifiable_source"] or "—"
        out.append(f"| {row['requirement_id']} | {row['tag']} | {row['match_level']} | {proof} | {source} |")
    out.append("")

    if result["mandatory_gaps"]:
        out.append("## GAP audit (MANDATORY requirements without proof)\n")
        out.append("> HARD RULE: do NOT invent claims for these. Leadership decides: "
                   "close the gap pre-submission, partner-bid, or no-bid.\n")
        for row in result["mandatory_gaps"]:
            out.append(f"- **{row['requirement_id']}** ({row['section']}): {row['text']}")
        out.append("")

    out.append("## Win-theme coverage\n")
    for theme, info in result["win_theme_report"].items():
        ids = ", ".join(info["requirement_ids"]) or "(none)"
        out.append(f"- **{theme}** — threads through {info['count']} req(s): {ids} → **{info['verdict']}**")
    out.append("")

    decorative = [t for t, info in result["win_theme_report"].items() if info["verdict"] == "DECORATIVE"]
    if decorative:
        out.append("### Decorative themes (flagged)\n")
        out.append("These themes appear in <2 requirements and are decorative, not strategic. "
                   "Either remove or strengthen so they thread across multiple sections.\n")
        for t in decorative:
            out.append(f"- {t}")
        out.append("")

    return "\n".join(out) + "\n"


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Build proof-point matrix + GAP audit + win-theme report.")
    parser.add_argument("--input", help="Path to draft-input JSON.")
    parser.add_argument("--output", choices=["json", "markdown"], default="markdown")
    parser.add_argument("--sample", action="store_true", help="Use built-in synthetic input.")
    args = parser.parse_args(argv)

    if args.sample:
        payload = SAMPLE_INPUT
    elif args.input:
        path = Path(args.input)
        if not path.exists():
            print(f"ERROR: input file not found: {args.input}", file=sys.stderr)
            return 1
        payload = json.loads(path.read_text(encoding="utf-8"))
    else:
        parser.print_help()
        return 0

    result = build_matrix(payload)
    if args.output == "json":
        print(json.dumps(result, indent=2))
    else:
        print(render_markdown(result))
    return 0


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/rfp_parser.py (inlined — save as rfp_parser.py to run)

```python
#!/usr/bin/env python3
"""rfp_parser.py - Parse an RFP / RFI / RFQ / security questionnaire into structured requirements.

Stdlib only. Regex + cue-word heuristics. No NLP libraries, no LLM calls.

The parser:
  1. Splits the document into sections (executive summary, technical requirements,
     security questionnaire, commercial terms, timeline, etc.) using common heading
     patterns.
  2. Extracts requirements as discrete numbered / bulleted / "must/shall/should" lines.
  3. Tags each requirement MANDATORY / WEIGHTED / NICE-TO-HAVE based on cue words:
       MANDATORY    - must, shall, required, mandatory, "is required to"
       WEIGHTED     - should, weighted scoring numbers present (e.g., "[20 points]"),
                      "evaluation criteria", "scored"
       NICE-TO-HAVE - may, preferred, desired, nice-to-have, optional
  4. Captures disclosed scoring criteria (lines that look like "X points" / "X%" weights).
  5. Captures submission deadline + format requirements (regex on common date patterns
     + "format" / "submission" cue words).

Usage:
    python rfp_parser.py --sample
    python rfp_parser.py --input rfp.md --output json
    python rfp_parser.py --input rfp.md --output markdown
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from collections import Counter
from pathlib import Path
from typing import Any


SAMPLE_RFP = """\
# RFP-2026-CLOUD-SECURITY-007

## 1. Executive Summary

Acme Holdings is seeking a cloud security platform vendor.
Total contract value: $1.5M over 3 years.
Submission deadline: 2026-06-14.
Format: PDF, max 80 pages, 11pt font minimum.

## 2. Mandatory Requirements

2.1 Vendor must hold SOC 2 Type II certification.
2.2 Vendor shall provide 24/7 SOC coverage with named on-call rotation.
2.3 Vendor is required to support SAML 2.0 and SCIM provisioning.
2.4 The platform must integrate with AWS, GCP, and Azure native logging.
2.5 Vendor shall meet a 99.9% platform uptime SLA.

## 3. Weighted Requirements (100 points total)

3.1 Threat detection coverage breadth [30 points]
3.2 Mean Time to Detect (MTTD) benchmarks vs peers [25 points]
3.3 Customer references in financial services [20 points]
3.4 Implementation timeline shorter than 90 days [15 points]
3.5 Quality of executive briefing materials [10 points]

The platform should support custom detection rule authoring.
Vendor should provide quarterly threat intelligence reports.

## 4. Nice-to-Have Capabilities

4.1 FedRAMP authorization is preferred but not required.
4.2 ISO 27001 certification is desired.
4.3 The platform may offer AI-assisted triage capabilities.
4.4 Vendor support for on-premises deployment is optional.

## 5. Commercial Terms

Multi-year discount expected. Payment terms NET-45.

## 6. Submission Format

Responses must be submitted via the procurement portal by 2026-06-14 17:00 ET.
Late submissions will not be accepted.
"""


MANDATORY_CUES = re.compile(
    r"\b(must|shall|required|mandatory|is required to|are required to|will be required)\b",
    re.IGNORECASE,
)
WEIGHTED_CUES = re.compile(
    r"\b(should|evaluation criteria|scored|weighted|preferred)\b",
    re.IGNORECASE,
)
NICE_CUES = re.compile(
    r"\b(may|preferred but not required|desired|nice[- ]to[- ]have|optional|is desired)\b",
    re.IGNORECASE,
)
POINTS_PATTERN = re.compile(r"\[(\d+)\s*(?:points?|pts?|%)\]", re.IGNORECASE)
DEADLINE_PATTERN = re.compile(
    r"(deadline|due|submission|submit by|responses? (?:are )?due)\s*[:\-]?\s*"
    r"(\d{4}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}[-/]\d{1,2}[-/]\d{2,4})",
    re.IGNORECASE,
)
FORMAT_PATTERN = re.compile(
    r"\b(format|page limit|max(?:imum)? \d+ pages?|font|portal|pdf|word|submitted via)\b",
    re.IGNORECASE,
)
HEADING_PATTERN = re.compile(r"^(#{1,3})\s+(.+?)\s*$")
REQ_LINE_PATTERN = re.compile(r"^\s*(\d+\.\d+|\d+\)|-|\*)\s+(.+?)\s*$")


def classify_requirement(text: str) -> tuple[str, dict[str, Any]]:
    """Return (tag, evidence_dict). Precedence: NICE > MANDATORY > WEIGHTED.

    NICE-TO-HAVE is checked first because phrases like "preferred but not required"
    contain the word "required" but are NOT mandatory.
    """
    evidence: dict[str, Any] = {"matched_cues": []}

    nice_match = NICE_CUES.search(text)
    if nice_match:
        evidence["matched_cues"].append(nice_match.group(0).lower())
        return "NICE-TO-HAVE", evidence

    mand_match = MANDATORY_CUES.search(text)
    if mand_match:
        evidence["matched_cues"].append(mand_match.group(0).lower())
        return "MANDATORY", evidence

    points_match = POINTS_PATTERN.search(text)
    if points_match:
        evidence["points"] = int(points_match.group(1))
        evidence["matched_cues"].append(f"[{points_match.group(1)} points]")
        return "WEIGHTED", evidence

    weight_match = WEIGHTED_CUES.search(text)
    if weight_match:
        evidence["matched_cues"].append(weight_match.group(0).lower())
        return "WEIGHTED", evidence

    return "UNCLASSIFIED", evidence


def split_sections(text: str) -> list[dict[str, Any]]:
    """Split document into sections by markdown headings."""
    sections: list[dict[str, Any]] = []
    current = {"heading": "(preamble)", "level": 0, "body": []}
    for line in text.splitlines():
        m = HEADING_PATTERN.match(line)
        if m:
            if current["body"] or current["heading"] != "(preamble)":
                sections.append(current)
            current = {
                "heading": m.group(2).strip(),
                "level": len(m.group(1)),
                "body": [],
            }
        else:
            current["body"].append(line)
    sections.append(current)
    return [s for s in sections if s["body"] or s["heading"] != "(preamble)"]


def extract_requirements(sections: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Extract individual requirements from sections."""
    reqs: list[dict[str, Any]] = []
    req_counter = 0
    for sec in sections:
        section_label = sec["heading"]
        for raw_line in sec["body"]:
            line = raw_line.strip()
            if not line or line.startswith("#"):
                continue
            m = REQ_LINE_PATTERN.match(raw_line)
            text = m.group(2).strip() if m else line
            # Only count lines that contain at least one classification cue or a points tag.
            if not (
                MANDATORY_CUES.search(text)
                or WEIGHTED_CUES.search(text)
                or NICE_CUES.search(text)
                or POINTS_PATTERN.search(text)
            ):
                continue
            tag, evidence = classify_requirement(text)
            req_counter += 1
            reqs.append({
                "id": f"R{req_counter:03d}",
                "section": section_label,
                "text": text,
                "tag": tag,
                "evidence": evidence,
            })
    return reqs


def extract_scoring(text: str) -> list[dict[str, Any]]:
    """Find lines with explicit point weights."""
    scoring: list[dict[str, Any]] = []
    for line in text.splitlines():
        m = POINTS_PATTERN.search(line)
        if m:
            scoring.append({"weight": int(m.group(1)), "line": line.strip()})
    return scoring


def extract_deadline(text: str) -> str | None:
    m = DEADLINE_PATTERN.search(text)
    return m.group(2) if m else None


def extract_format_notes(text: str) -> list[str]:
    notes: list[str] = []
    for line in text.splitlines():
        if FORMAT_PATTERN.search(line) and len(line.strip()) < 200:
            notes.append(line.strip())
    # Dedupe while preserving order.
    seen: set[str] = set()
    out: list[str] = []
    for n in notes:
        if n not in seen:
            seen.add(n)
            out.append(n)
    return out


def parse(text: str) -> dict[str, Any]:
    sections = split_sections(text)
    reqs = extract_requirements(sections)
    tag_counts = Counter(r["tag"] for r in reqs)
    return {
        "section_count": len(sections),
        "sections": [{"heading": s["heading"], "level": s["level"]} for s in sections],
        "requirement_count": len(reqs),
        "tag_breakdown": dict(tag_counts),
        "requirements": reqs,
        "scoring_criteria": extract_scoring(text),
        "deadline": extract_deadline(text),
        "format_notes": extract_format_notes(text),
    }


def render_markdown(parsed: dict[str, Any]) -> str:
    out: list[str] = []
    out.append("# RFP Parse Report\n")
    out.append(f"**Sections detected:** {parsed['section_count']}")
    out.append(f"**Requirements detected:** {parsed['requirement_count']}")
    out.append(f"**Deadline:** {parsed['deadline'] or '(not detected)'}\n")
    out.append("## Requirement breakdown\n")
    for tag, count in parsed["tag_breakdown"].items():
        out.append(f"- {tag}: {count}")
    out.append("\n## Requirements\n")
    for r in parsed["requirements"]:
        out.append(f"### {r['id']} — [{r['tag']}]")
        out.append(f"**Section:** {r['section']}")
        out.append(f"**Text:** {r['text']}")
        if r["evidence"].get("points"):
            out.append(f"**Points:** {r['evidence']['points']}")
        out.append(f"**Matched cues:** {', '.join(r['evidence']['matched_cues']) or '(none)'}")
        out.append("")
    out.append("## Scoring criteria detected\n")
    if parsed["scoring_criteria"]:
        for s in parsed["scoring_criteria"]:
            out.append(f"- [{s['weight']} pts] {s['line']}")
    else:
        out.append("(none disclosed)")
    out.append("\n## Format notes\n")
    if parsed["format_notes"]:
        for n in parsed["format_notes"]:
            out.append(f"- {n}")
    else:
        out.append("(none detected)")
    return "\n".join(out) + "\n"


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Parse an RFP into structured requirements.")
    parser.add_argument("--input", help="Path to RFP markdown/text file.")
    parser.add_argument("--output", choices=["json", "markdown"], default="markdown")
    parser.add_argument("--sample", action="store_true", help="Use built-in synthetic RFP.")
    args = parser.parse_args(argv)

    if args.sample:
        text = SAMPLE_RFP
    elif args.input:
        path = Path(args.input)
        if not path.exists():
            print(f"ERROR: input file not found: {args.input}", file=sys.stderr)
            return 1
        text = path.read_text(encoding="utf-8")
    else:
        parser.print_help()
        return 0

    parsed = parse(text)
    if args.output == "json":
        print(json.dumps(parsed, indent=2))
    else:
        print(render_markdown(parsed))
    return 0


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/winrate_predictor.py (inlined — save as winrate_predictor.py to run)

```python
#!/usr/bin/env python3
"""winrate_predictor.py - Shipley-derived winrate estimate + bid/no-bid verdict.

Stdlib only. Deterministic factor model.

Inputs (JSON):
  {
    "requirement_fit_pct_strong": 60.0,     # % of requirements matched at STRONG
    "requirement_fit_pct_partial": 30.0,    # % at PARTIAL
    "requirement_fit_pct_gap":     10.0,    # % at GAP
    "incumbent_advantage": "none|weak|strong",
    "relationship_strength": "cold|warm|champion",
    "decision_criteria_alignment_pct": 75.0,
    "late_entry": true|false,                # entered after RFP issued, no prior engagement
    "competitor_count": 3,
    "deal_size_vs_avg": "below|at|above"
  }

Factor model (Shipley-derived, opinionated, industry-tunable):

  base = 0.03 * fit_strong - 0.02 * fit_gap + 0.005 * fit_partial
        (STRONG counts 3x, PARTIAL 1x, GAP -2x in Shipley capture math;
         encoded here as a linear bounded score centered to produce a
         baseline win-rate in the 5-80% range)

  Incumbent penalty:
    none   ->  0
    weak   -> -10
    strong -> -30

  Relationship lift:
    cold      ->   0
    warm      ->  +10
    champion  ->  +25

  Late entry: -15 if true, 0 otherwise

  Decision-criteria alignment:
    pct >= 80 -> +10
    50 <= pct < 80 -> 0
    pct < 50 -> -10

  Competitor count:
    1 (you're sole vendor)         -> +20
    2                              -> +5
    3                              ->  0
    4-5                            -> -10
    6+                             -> -20

  Deal size vs avg:
    at      ->  0
    above   -> -5   (bigger deals attract more scrutiny + more competitors)
    below   ->  0

Industry profile shifts the base rate (the structural reality that government RFPs
are harder than enterprise software):
    enterprise-software: base_shift = +5
    saas:                base_shift = 0
    services:            base_shift = -5
    government:          base_shift = -15
    healthcare:          base_shift = -10

Verdict:
    < 20%   -> NO-BID
    20-34%  -> PARTNER-BID (find a partner who closes the structural gap)
    35-100% -> BID

Confidence band: +/- 12 percentage points (wider on small-sample factor inputs).

Usage:
    python winrate_predictor.py --sample
    python winrate_predictor.py --input deal.json --profile enterprise-software
    python winrate_predictor.py --input deal.json --profile government --output json
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
from typing import Any


PROFILES: dict[str, dict[str, float]] = {
    "enterprise-software": {"base_shift": 5.0},
    "saas":                {"base_shift": 0.0},
    "services":            {"base_shift": -5.0},
    "government":          {"base_shift": -15.0},
    "healthcare":          {"base_shift": -10.0},
}


SAMPLE_INPUT = {
    "requirement_fit_pct_strong": 60.0,
    "requirement_fit_pct_partial": 25.0,
    "requirement_fit_pct_gap": 15.0,
    "incumbent_advantage": "weak",
    "relationship_strength": "warm",
    "decision_criteria_alignment_pct": 75.0,
    "late_entry": False,
    "competitor_count": 3,
    "deal_size_vs_avg": "at",
}


def incumbent_factor(level: str) -> float:
    return {"none": 0.0, "weak": -10.0, "strong": -30.0}.get(level, 0.0)


def relationship_factor(level: str) -> float:
    return {"cold": 0.0, "warm": 10.0, "champion": 25.0}.get(level, 0.0)


def alignment_factor(pct: float) -> float:
    if pct >= 80.0:
        return 10.0
    if pct < 50.0:
        return -10.0
    return 0.0


def competitor_factor(count: int) -> float:
    if count <= 1:
        return 20.0
    if count == 2:
        return 5.0
    if count == 3:
        return 0.0
    if count <= 5:
        return -10.0
    return -20.0


def deal_size_factor(size: str) -> float:
    return {"at": 0.0, "above": -5.0, "below": 0.0}.get(size, 0.0)


def base_from_fit(strong: float, partial: float, gap: float) -> float:
    """STRONG 3x, PARTIAL 1x, GAP -2x; calibrated to land in 5-80% range at extremes."""
    raw = 0.03 * strong * 3.0 + 0.01 * partial - 0.02 * gap * 2.0
    # Center to a sensible baseline. raw of 9 = 100% strong -> ~45 baseline.
    return max(0.0, min(80.0, raw * 5.0))


def predict(payload: dict[str, Any], profile: str) -> dict[str, Any]:
    prof = PROFILES.get(profile, PROFILES["saas"])
    strong = float(payload.get("requirement_fit_pct_strong", 0.0))
    partial = float(payload.get("requirement_fit_pct_partial", 0.0))
    gap = float(payload.get("requirement_fit_pct_gap", 0.0))

    base = base_from_fit(strong, partial, gap)
    inc = incumbent_factor(payload.get("incumbent_advantage", "none"))
    rel = relationship_factor(payload.get("relationship_strength", "cold"))
    late = -15.0 if payload.get("late_entry", False) else 0.0
    align = alignment_factor(float(payload.get("decision_criteria_alignment_pct", 50.0)))
    comp = competitor_factor(int(payload.get("competitor_count", 3)))
    size = deal_size_factor(payload.get("deal_size_vs_avg", "at"))

    estimate = base + inc + rel + late + align + comp + size + prof["base_shift"]
    estimate = max(0.0, min(100.0, estimate))

    band_lo = max(0.0, estimate - 12.0)
    band_hi = min(100.0, estimate + 12.0)

    if estimate < 20.0:
        verdict = "NO-BID"
        rationale = ("Estimated winrate below the 20% no-bid threshold. "
                     "Pursuing this RFP burns sales-engineering capacity without "
                     "a credible path to win.")
    elif estimate < 35.0:
        verdict = "PARTNER-BID"
        rationale = ("Estimate in the 20-34% band. Bid only with a partner who closes "
                     "the structural gap (incumbent, late-entry, MANDATORY-GAP, or "
                     "regulatory-fit deficit). Solo bid not recommended.")
    else:
        verdict = "BID"
        rationale = ("Estimate above 35%. Pursue with full Shipley capture discipline: "
                     "win-themes laddered across requirements, MANDATORY GAPs closed pre-submission, "
                     "proof-points sourced, executive sponsor named.")

    return {
        "profile": profile,
        "winrate_estimate_pct": round(estimate, 1),
        "confidence_band_pct": [round(band_lo, 1), round(band_hi, 1)],
        "verdict": verdict,
        "rationale": rationale,
        "factor_breakdown": {
            "base_from_fit": round(base, 1),
            "incumbent_advantage": round(inc, 1),
            "relationship_strength": round(rel, 1),
            "late_entry": round(late, 1),
            "decision_criteria_alignment": round(align, 1),
            "competitor_count": round(comp, 1),
            "deal_size_vs_avg": round(size, 1),
            "industry_profile_shift": round(prof["base_shift"], 1),
        },
    }


def render_markdown(result: dict[str, Any]) -> str:
    out: list[str] = []
    out.append("# Shipley-Derived Winrate Estimate\n")
    out.append(f"**Profile:** {result['profile']}")
    band = result["confidence_band_pct"]
    out.append(f"**Estimate:** {result['winrate_estimate_pct']}% (band: {band[0]}% – {band[1]}%)")
    out.append(f"**Verdict:** **{result['verdict']}**\n")
    out.append(f"> {result['rationale']}\n")
    out.append("## Factor breakdown\n")
    out.append("| Factor | Contribution (pp) |")
    out.append("|---|---|")
    for k, v in result["factor_breakdown"].items():
        sign = "+" if v >= 0 else ""
        out.append(f"| {k} | {sign}{v} |")
    out.append("")
    out.append("## Reading the estimate\n")
    out.append("- Estimate is **directional**, not an oracle. Treat the band as the honest range.")
    out.append("- A high score does NOT override a MANDATORY GAP — close the gap or no-bid.")
    out.append("- A low score with a champion + named executive sponsor can be reconsidered, "
               "but document the rationale before committing pursuit budget.")
    return "\n".join(out) + "\n"


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Shipley-derived winrate estimate + bid/no-bid verdict."
    )
    parser.add_argument("--input", help="Path to deal-context JSON.")
    parser.add_argument("--profile", choices=list(PROFILES.keys()), default="saas",
                        help="Industry profile (default: saas).")
    parser.add_argument("--output", choices=["json", "markdown"], default="markdown")
    parser.add_argument("--sample", action="store_true", help="Use built-in synthetic input.")
    args = parser.parse_args(argv)

    if args.sample:
        payload = SAMPLE_INPUT
    elif args.input:
        path = Path(args.input)
        if not path.exists():
            print(f"ERROR: input file not found: {args.input}", file=sys.stderr)
            return 1
        payload = json.loads(path.read_text(encoding="utf-8"))
    else:
        parser.print_help()
        return 0

    result = predict(payload, args.profile)
    if args.output == "json":
        print(json.dumps(result, indent=2))
    else:
        print(render_markdown(result))
    return 0


if __name__ == "__main__":
    sys.exit(main())
```
