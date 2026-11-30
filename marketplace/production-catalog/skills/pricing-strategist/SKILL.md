---
name: pricing-strategist
description: "Use when choosing or revisiting pricing: seat, usage, value-based, freemium or hybrid, Van Westendorp willingness-to-pay analysis, or Good/Better/Best tiers. Runs pricing_model_picker.py, wtp_analyzer.py and packaging_designer.py and returns a range, not one number."
license: MIT
metadata:
  version: 2.8.0
  author: claude-code-skills
  tags: [commercial, pricing, packaging, wtp, van-westendorp, value-based-pricing, saas-pricing]
  compatible_tools: [claude-code, codex-cli, cursor, antigravity, opencode, gemini-cli]
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined further down as a section with the same name — read that section when the text says to read the file. Nothing was removed; only the file references were rewritten to point at the sections. To run a command that names an inlined file, save that section to the same relative path first.

Inlined files:
- `references/packaging_anti_patterns.md`
- `references/saas_pricing_canon.md`
- `references/van_westendorp_methodology.md`
- `assets/pricing_brief_template.md`
- `scripts/packaging_designer.py`
- `scripts/pricing_model_picker.py`
- `scripts/wtp_analyzer.py`

Save the scripts together in one folder before running them.

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.

- None. Every file in the upstream skill directory other than SKILL.md is inlined above.


# pricing-strategist

## Purpose

Help Commercial, Product Marketing, and CMO functions answer three questions at the pricing-design moment:

1. **Which pricing model fits this product + customer + market?** (subscription seat-based, usage-based, value-based, freemium, hybrid)
2. **What does the customer actually pay before it feels too expensive?** (Van Westendorp PSM on WTP survey responses)
3. **How should we package this into tiers?** (Good / Better / Best — with anti-pattern detection)

The skill recommends **a model and a range**. The human picks the number, owns the trade-offs, and runs the GTM.

## When to use

- Launching a new SaaS / API / AI tool and choosing the first pricing model
- Revisiting pricing after 18+ months of GTM data (model shift, not just price increase)
- Designing or redesigning tier packaging (Good/Better/Best, Bronze/Silver/Gold)
- You have Van Westendorp survey data and want the optimal price range
- A board / exec is asking "what should we charge?" and you need the structured answer
- You suspect your packaging has anti-patterns (decoy tier, feature dump, no upgrade trigger)

**Do not use for:**
- Per-deal discount approval → `deal-desk`
- Strategic CMO positioning, brand, category creation → `c-level-advisor/cmo-advisor`
- Whole-company revenue strategy → `c-level-advisor/cro-advisor`
- Technical-sale enablement → `business-growth/sales-engineer`

## Workflow

### Step 1 — Assess customer context

Fill the `assets/pricing_brief_template.md` section below (≈ 20 min). Capture: industry, deal size avg, customer count, value drivers, adoption curve, consumption pattern (seat / usage / value / hybrid), competitor models.

### Step 2 — Pick the pricing model

Run `scripts/pricing_model_picker.py --input brief.json --profile saas --output markdown`. Output ranks 5 models by fit-score 0-100 with trade-offs. Decision logic is deterministic: low usage variance + high seat-attach → subscription wins; power-law usage + variable customer value → usage-based wins.

### Step 3 — Validate WTP with Van Westendorp PSM

If you have survey data (≥ 4 questions per respondent: too cheap / bargain / getting expensive / too expensive), run `scripts/wtp_analyzer.py --input survey.json --output markdown`. Output: 4 intersection points (OPP, IDP, PMC, PME) and the Range of Acceptable Prices.

PSM gives a **range**, not the price. See the `references/van_westendorp_methodology.md` section below for common misinterpretations.

### Step 4 — Design packaging

Run `scripts/packaging_designer.py --input features.json --profile saas --output markdown`. Output: 3-tier Good/Better/Best assignment with anti-pattern flags (decoy tier, feature dump, no upgrade trigger, Bronze loss leader, Enterprise no-anchor).

### Step 5 — Decide

Take model + range + packaging into the pricing committee. Skill does not commit the number — you do.

## Scripts

- the `scripts/pricing_model_picker.py` section below — 5-model fit scorer (subscription / usage / value / freemium / hybrid)
- the `scripts/wtp_analyzer.py` section below — Van Westendorp PSM implementation
- the `scripts/packaging_designer.py` section below — Good/Better/Best tier designer with anti-pattern detection

All scripts: stdlib only. `--help` and `--sample` work on all three.

## Quick example

```bash
# Emits a scored 5-model pricing-fit recommendation (subscription / usage / value / freemium / hybrid) for the built-in example
cd commercial/skills/pricing-strategist && python3 the `scripts/pricing_model_picker.py` section below --sample
```

## References

- the `references/saas_pricing_canon.md` section below — Skok, Tunguz, Campbell, Ramanujam, BVP, Shevlin, Stanford GSB
- the `references/van_westendorp_methodology.md` section below — original 1976 paper, NMS refinement, Conjoint.ly, Sawtooth, ESOMAR, Lipovetsky, Decision Analyst
- the `references/packaging_anti_patterns.md` section below — ProfitWell, OpenView, BVP vertical SaaS, Ramanujam, Poyar, SaaS Capital

## Assumptions

- Pricing decisions are joint: Commercial owns the model + tier shape, Product owns the features-per-tier, Finance owns the discount envelope, Legal owns the contract.
- Van Westendorp PSM is a **directional** tool. N ≥ 30 minimum, N ≥ 100 preferred. Below 30, the script emits a sample-size warning.
- "Value-based pricing" requires a measurable customer value driver (revenue lift, cost saved, time recovered). If you can't measure it, don't pick value-based.
- Industry profiles tune defaults — they don't override your data.
- This is a decision-support skill, not a price oracle. Output is a model + range, never the number.

## Anti-patterns

- **Recommending a specific number.** This skill emits a model and a range. Final price is a human commercial decision involving deal-desk policy, competitive intel, and strategic intent that this skill cannot know.
- **Using PSM with N < 30.** Statistical noise dominates. The script warns; respect the warning.
- **Treating PSM as "the price."** PSM gives a Range of Acceptable Prices (RAP) and an Optimal Price Point (OPP). Test the range in market, don't anchor on a single intersection.
- **Picking value-based pricing without a measurable value metric.** Without instrumentation to show customer ROI, value-based collapses into "whatever they'll pay" — which is just bad usage-based pricing.
- **Designing tiers before picking a model.** Tier structure depends on the model. Run pricing_model_picker first.
- **Packaging "feature dumps" into the Best tier.** If Best has 3x the features for 2x the price, customers buy Better and never upgrade. See `packaging_anti_patterns.md`.
- **Hidden usage-based pricing inside subscription tiers.** "Up to 100k API calls/mo, then $X per 1k" disguised as a "Pro tier" is two pricing models in one. Customers notice. Pick one.
- **Confusing this skill with deal-desk.** Pricing strategy = the menu. Deal-desk = approving discounts off the menu. Different decision, different cadence, different owner.

## Distinct from

- **deal-desk** — per-deal discount approval, MEDDIC, deal scoring. Operates daily on existing pricing.
- **c-level-advisor/cmo-advisor** — strategic positioning, brand, category. Pricing strategist consumes positioning as input, doesn't generate it.
- **c-level-advisor/cro-advisor** — full-funnel revenue strategy, comp plans, territory design. Pricing strategist is one input to CRO.
- **business-growth/sales-engineer** — technical sale, POC scoping. Sales engineering operates after pricing is set.

## Forcing-question library (Matt Pocock grill discipline)

Walked one at a time by `/cs-grill-commercial` or the orchestrator. Recommended answer + canon citation per question. Never bundled.

1. **"Is your customer paying for outcomes, seats, or usage?"**
   Recommended: outcomes (value-based) if you can measure them; usage if marginal cost is variable; seats only if usage is roughly flat per user.
   Canon: Ramanujam 2016 (*Monetizing Innovation*) — Mistake #1 of 9: seat-based pricing on a usage-variable product caps TAM at ~20% of WTP.

2. **"Do you have a measurable value metric, or are you guessing?"**
   Recommended: instrument the value metric BEFORE going to market with value-based pricing.
   Canon: Patrick Campbell / ProfitWell research — value-based without instrumentation collapses into bad usage-based pricing.

3. **"What's the variance in customer usage across your top decile vs. median?"**
   Recommended: variance > 10x → usage-based wins; variance < 3x → subscription wins; in between → hybrid with usage overage.
   Canon: Kyle Poyar (*Growth Unhinged*) — high-variance products lose 60%+ of revenue on flat-rate plans.

4. **"What's your competitor's pricing model, and why are you choosing the same or different?"**
   Recommended: surface the differentiation hypothesis explicitly. Identical pricing = identical value claim.
   Canon: David Skok (*For Entrepreneurs*) — pricing is a positioning signal.

5. **"What sample size do you have for WTP analysis, and is it segmented?"**
   Recommended: N≥30 per segment for PSM, N≥100 for conjoint.
   Canon: van Westendorp 1976 / Sawtooth Software methodology — sub-30 PSM is statistical noise.

6. **"What's the ONE feature that forces a tier upgrade?"**
   Recommended: every Better and Best tier needs a single non-negotiable upgrade trigger.
   Canon: Ramanujam (*Monetizing Innovation*) — Mistake #4: tiers with no clear differentiator make 70% of customers pick the cheapest.

Walk depth-first. Lock 1-3 before opening 4-6. After all 6 are answered, invoke the `scripts/pricing_model_picker.py` section below → the `scripts/wtp_analyzer.py` section below → the `scripts/packaging_designer.py` section below in sequence.

## references/packaging_anti_patterns.md (inlined)

# Packaging Anti-Patterns

Reference for `packaging_designer.py`. The anti-pattern detectors in the tool implement the
flags below. This document is the source-of-truth for *why* each pattern is harmful.

---

## The seven anti-patterns

### 1. Decoy tier that fools no one

A middle tier designed to make the top tier look reasonable — but the price gap is too small,
the feature list is too thin, or the differentiation is purely cosmetic. Customers see through
it, and worse: it trains them to question your pricing integrity.

**Detection:** Best tier > 2x Better price with < 1.5x value.
**Fix:** Either compress Better and Best closer (real differentiation) or widen the value gap.

### 2. Feature dump in the Best tier

Every roadmap feature gets tossed into Best because "Enterprise wants it." Result: Best has
3x the features for 2x the price. Customers buy Better and never upgrade.

**Detection:** Best feature count > 2x Better's with price ratio < 1.5x.
**Fix:** Move 1-3 "upgrade trigger" features down to Better and re-price.

### 3. No clear upgrade trigger

A customer on Good has no specific friction that pushes them to Better. Marketing fixes this
with "more advanced features" copy — but if you can't name the *single event* that triggers
the upgrade ("you hit 10k API calls", "you added a 5th seat", "you needed SSO"), customers
don't upgrade.

**Detection:** Better tier features have lower average importance than Good tier features.
**Fix:** Identify 1-2 "moment of pain" features and move them into the gate.

### 4. Usage-based pricing hidden inside subscription tiers

"Pro tier: includes up to 100k events, then $X per 1k." This is two pricing models pretending
to be one. Customers feel deceived when overage hits. Either commit to subscription (with a
realistic cap) or commit to usage (with a transparent meter).

**Detection:** Pricing-page narrative inspection — not algorithmic. Flag manually.
**Fix:** Pick one model. If you genuinely need both, use a clean Platform + Consumption hybrid,
not a hidden-overage subscription.

### 5. Bronze / Good tier as loss leader

Good is so cheap that cost-to-serve eats most of the revenue. Customers stay on Good forever
because the value-per-dollar is too good. Acquisition costs amortize through Better/Best
upgrades that never happen.

**Detection:** Cost-to-serve aggregate > 80% of Good tier price.
**Fix:** Raise Good's price floor, or strip a feature down to Better.

### 6. Enterprise / Best = "Call us" with no anchor

"Contact sales for pricing" at the top tier with no published anchor price. Prospects with
budget constraints disqualify themselves without ever talking to you. Competitors who publish
ranges win the consideration set.

**Detection:** Best tier has features but no published price.
**Fix:** Publish a "Starting at $X" anchor. The number doesn't have to be precise — it just
has to disqualify the wrong-fit prospects and qualify the right-fit ones.

### 7. Feature appears in all 3 tiers (no differentiation)

If "API access" is in Good, Better, and Best with the same scope, it's not a tier feature —
it's a base feature. Listing it three times wastes pricing-page real estate and dilutes the
upgrade narrative.

**Detection:** Feature appears in all 3 tiers' assigned-feature lists.
**Fix:** Either drop it from the tier comparison or differentiate scope (rate-limited /
metered / unlimited).

---

## Authoritative sources

1. **Patrick Campbell — ProfitWell / Paddle research on packaging**.
   "The State of Subscription Pricing" reports and the ProfitWell podcast.
   Empirical: tier redesigns that fixed clear upgrade triggers grew NRR by 8-15 points on
   average across their cohort. https://www.paddle.com/resources

2. **Madhavan Ramanujam — Monetizing Innovation (Wiley, 2016)**.
   The "9 mistakes" framework: feature shock, minivation, hidden gem, undead. Anti-patterns 2
   (feature dump), 3 (no upgrade trigger), and 7 (no differentiation) map directly to
   Ramanujam's mistake taxonomy.

3. **OpenView — SaaS Benchmarks + Product-Led Growth reports**.
   Annual benchmarks on tier mix, free-to-paid conversion, and the cost of bad packaging.
   https://openviewpartners.com/saas-benchmarks-report/

4. **Bessemer Venture Partners — Vertical SaaS Index + Cloud 100 Memos**.
   Documents the move from 3-tier to 4-tier packaging in vertical SaaS as products mature, and
   the failure modes when the 4th tier is added without removing complexity from existing tiers.
   https://www.bvp.com/atlas

5. **Kyle Poyar — Growth Unhinged**.
   "The Anatomy of a Great Pricing Page" series. Anti-patterns 5 (loss leader) and 6 (no
   anchor) come from Poyar's documented PLG-to-enterprise transition patterns.
   https://www.growthunhinged.com/

6. **SaaS Capital — Spending Benchmarks for Private B2B SaaS Companies (annual)**.
   Cost-to-serve benchmarks by ACV band. Source for the "Bronze tier loss leader" threshold
   (80% cost-to-serve ratio).

7. **Tomasz Tunguz — Theory Ventures**.
   Multi-year posts on tier-mix evolution in Cloud 100 cohort. Documents the death of 5-tier
   pricing pages and the consolidation toward Good/Better/Best + Enterprise.
   https://tomtunguz.com/

8. **Simon-Kucher & Partners — Global Pricing Studies**.
   Cross-industry data on pricing-page complexity vs conversion. Their research underpins the
   "more tiers = more cognitive load" finding behind anti-pattern 4 (hidden usage inside subscription).

## How this skill uses the references

- `packaging_designer.py` runs deterministic detection for 7 anti-patterns (the manual-inspection
  one — hidden usage in subscription — is documented but not auto-detected; the tool relies on
  the human reading the pricing-page narrative).
- Industry profiles encode tier-mix priors (Good 50% / Better 30% / Best 20% for SaaS, etc.)
  derived from OpenView and BVP benchmarks.
- Price-ratio thresholds (2.5x Good → Better, 2.0x Better → Best for SaaS) come from
  ProfitWell + Tunguz cohort averages.
- The "no anchor price" flag implements the Poyar / BVP guidance that Enterprise tiers need
  published starting prices.

## references/saas_pricing_canon.md (inlined)

# SaaS Pricing Canon

Curated, opinionated knowledge base for pricing model selection. This is the source material
behind `pricing_model_picker.py`'s scoring rules.

## Core principle

Pricing is a product decision, not a finance decision. The pricing model encodes how customers
experience value capture — get it wrong and every other GTM lever (sales, retention, expansion)
compounds the mistake.

---

## The five pricing models

### 1. Subscription seat-based

Customers pay per user, per period. Works when:
- Value scales linearly with user count
- Usage variance per seat is low
- Procurement prefers predictable line items
- Competitive set already trains the market on seat pricing

Failure modes: usage power-law (top 10% of users drive 80% of value) leaves money on the table;
"seat sprawl" makes customers hide users; expansion is gated on hiring, which is slow.

### 2. Usage-based (consumption)

Customers pay for what they consume — API calls, tokens, GB stored, messages sent. Works when:
- Value is tightly coupled to a measurable unit
- Usage variance across customers is high (power-law)
- Customer wants to start small and scale
- The metering infrastructure exists

Failure modes: bill-shock (variance scares procurement); cohort-NRR volatility; "cost of a query"
becomes a feature-velocity tax; revenue forecasting becomes hard.

### 3. Value-based

Price is anchored to the customer's economic outcome (revenue lift, cost saved, time recovered).
Works when:
- The value driver is measurable and attributable
- Customer count is small enough to calibrate per-account
- Deal size is large enough to justify the sales motion
- ROI proof is part of the product (not a slide)

Failure modes: requires instrumented ROI per customer; doesn't scale operationally beyond ~50-200
accounts without specialization; collapses to "whatever they'll pay" when value isn't measurable.

### 4. Freemium

Free tier acquires users, paid tiers monetize. Works when:
- Adoption is bottom-up / viral / PLG
- Free-tier cost-to-serve is < 5% of paid LTV
- There is a natural upgrade trigger inside the free experience
- Sales motion is self-serve or low-touch

Failure modes: enterprise sale + freemium dilutes positioning; free-tier costs balloon faster than
conversion; the "free forever for 10 users" cliff trains customers to game it.

### 5. Hybrid

Combinations — seat + usage overage, platform + per-event, base + value uplift. Works when:
- Multiple value drivers exist (seats AND usage)
- Customer segments split on dominant driver
- Deal sizes are large enough to absorb pricing-page complexity

Failure modes: cognitive load on the prospect; CS overhead in tier-to-tier moves; invoice disputes;
hybrid sometimes hides "we couldn't decide" — which customers detect.

---

## Authoritative sources

1. **David Skok — For Entrepreneurs**.
   "SaaS Metrics 2.0" + "Unit Economics" series. The canonical playbook on CAC, LTV, and how
   pricing model interacts with both. https://www.forentrepreneurs.com/saas-metrics-2/

2. **Tomasz Tunguz — Theory Ventures blog**.
   Years of empirical posts on Cloud 100 pricing patterns, hybrid-pricing adoption curves,
   usage-based unit economics. https://tomtunguz.com/

3. **Patrick Campbell — ProfitWell / Paddle research**.
   The largest body of public SaaS pricing data. Key findings: prospects who see clear value
   metrics convert 2x; freemium converts 2-5% on average; bad packaging is the #1 churn cause.
   https://www.paddle.com/resources

4. **Madhavan Ramanujam — Monetizing Innovation (Wiley, 2016)**.
   Simon-Kucher partner. The "9 Pricing Mistakes" frame: feature shock, minivation, hidden gem,
   undead. Establishes the discipline that pricing comes before product, not after.

5. **Bessemer Venture Partners — State of the Cloud + Memos**.
   Annual benchmarks: Rule of 40, NRR by ACV band, pricing-model mix in Cloud 100. The
   reference for "what good looks like" in SaaS.
   https://www.bvp.com/atlas

6. **Ron Shevlin — Cornerstone Advisors / Forbes columns**.
   Pricing psychology applied to financial services SaaS — anchoring, decoy effect, charm
   pricing's diminishing returns in B2B.

7. **Stanford GSB pricing research (Bertini, Gourville, Anderson)**.
   Academic foundation on price-quality signaling, reference price formation, and the
   penny-gap problem (the $0 → $0.01 conversion cliff). See Bertini & Gourville HBR 2012,
   "Pricing to Create Shared Value."

8. **Kyle Poyar — OpenView / Growth Unhinged**.
   Practitioner depth on PLG monetization, packaging redesigns, and the shift from seat to
   hybrid pricing in 2020-2025 cohort. https://www.growthunhinged.com/

## How this skill uses the canon

- `pricing_model_picker.py` weights consumption-pattern signals per the Skok/Tunguz/Campbell
  empirical priors.
- Industry profiles (`saas`, `api`, `ai-tools`, `enterprise-software`, `marketplace`) encode
  default biases observed in BVP and ProfitWell cohort data.
- The "value-based requires measurable driver" gate comes directly from Ramanujam's "minivation"
  failure mode.
- Freemium scoring penalties for high-ACV deals come from Poyar's documented PLG-to-enterprise
  transition patterns.

## references/van_westendorp_methodology.md (inlined)

# Van Westendorp Price Sensitivity Meter — Methodology

Reference for `wtp_analyzer.py`. Covers the 4 questions, the 4 intersection points,
sample size discipline, segmentation requirements, and the most common misinterpretations.

---

## The four questions

Each respondent answers, for the product or feature described:

1. **Too cheap** — "At what price would you consider the product so inexpensive that you'd
   doubt its quality and not buy it?"
2. **Bargain** — "At what price would you consider the product a bargain — a great buy for the
   money?"
3. **Getting expensive** — "At what price would you start to feel the product is getting
   expensive, but you'd still consider buying it?"
4. **Too expensive** — "At what price would you consider the product so expensive that you
   would not consider buying it?"

For each respondent, the answers should obey:
`too_cheap ≤ bargain ≤ getting_expensive ≤ too_expensive`

Respondents who violate this ordering are typically screened out before analysis (the tool
flags them as warnings).

---

## The four intersection points

Build cumulative curves on a sorted price grid:

- **% too cheap (≥ price)** — decreasing in price (more respondents say "too cheap" at low prices)
- **% bargain (≥ price)** — decreasing
- **% getting expensive (≤ price)** — increasing
- **% too expensive (≤ price)** — increasing

Then find the four intersections:

| Point | Curves | Interpretation |
|---|---|---|
| **OPP** — Optimal Price Point | too cheap ↔ too expensive | Equal % reject as too cheap and too expensive. Theoretical sweet spot. |
| **IDP** — Indifference Price Point | bargain ↔ getting expensive | Median respondent's perceived "fair" price. |
| **PMC** — Point of Marginal Cheapness | too cheap ↔ getting expensive | Lower bound of acceptable range — below this, quality doubt dominates. |
| **PME** — Point of Marginal Expensiveness | bargain ↔ too expensive | Upper bound of acceptable range — above this, purchase rejection dominates. |

**Range of Acceptable Prices (RAP) = [PMC, PME].**

---

## Sample size discipline

- **N < 30:** Directional only. Tool emits a warning. Do not anchor decisions on these results.
- **N = 30-99:** Acceptable for hypothesis generation; expect noisy intersections.
- **N ≥ 100:** Preferred. ESOMAR conventions cite N=200-400 for stable PSM in B2C; B2B can
  work with smaller but more carefully screened panels.
- **Segmented PSM:** Run separately for ICP vs non-ICP, and per buying-role segment. Aggregate
  PSM averages across segments hide the structure you need.

---

## Common misinterpretations (the high-cost ones)

1. **"PSM gives THE price."** — No. PSM gives a **range**. The number inside the range is a
   commercial decision involving competition, positioning, and margin targets.

2. **"OPP is the optimal price."** — OPP is named misleadingly. It's the point of *equal
   resistance from both sides*, not a profit-maximizing price. The optimal price often sits
   between OPP and PME if the market tolerates upside.

3. **"PSM works on non-customers."** — PSM measures *perceived* price thresholds. Run it on
   the actual ICP. Random survey panels produce intersection points for an imaginary buyer.

4. **"PSM works for any product."** — Original method (van Westendorp, 1976) was built for
   consumer non-durables. It works for SaaS, but breaks for products where the customer cannot
   form a reference price (truly novel categories). Use Newton-Miller-Smith (NMS) refinement
   in those cases — adds purchase-likelihood at each price.

5. **"Higher RAP upper bound = we can charge more."** — Only if your willingness-to-act
   matches willingness-to-state. Always validate with a real purchase test (conjoint, A/B,
   or sales-priced cohort) before anchoring at PME.

---

## Authoritative sources

1. **Peter van Westendorp — "NSS-Price Sensitivity Meter (PSM)" — 29th ESOMAR Congress
   Proceedings, 1976.** The original paper. Establishes the four questions and intersection
   method. Still the canonical reference 50 years later.

2. **Gabor & Granger (1966), Newton, Miller & Smith (NMS).** Extension that adds
   purchase-likelihood at each price. Conjoint.ly and Sawtooth both implement NMS variants
   for novel products without strong reference prices.

3. **Conjoint.ly — "Price Sensitivity Meter (Van Westendorp) Explained"**.
   Practitioner-grade explanation including segmentation guidance and NMS comparison.
   https://conjointly.com/guides/van-westendorp-price-sensitivity-analysis/

4. **Sawtooth Software — Lighthouse Studio documentation on PSM**.
   Industry-standard tooling. Their guidance on respondent screening, monotonicity checks,
   and segmentation is the operational standard most pricing consultancies use.

5. **ESOMAR — Code of Conduct + price-sensitivity research guidance**.
   Sample-size conventions, respondent qualification, ethical pricing research. PSM is
   referenced in their pricing research best-practice papers.

6. **Stan Lipovetsky (2006) — "Van Westendorp Price Sensitivity in statistical modeling,"
   International Journal of Operational Research.** Critique and statistical refinement —
   shows that classical PSM intersections are biased estimators under common response
   distributions. Recommends bootstrap CIs and ordinal regression overlays.

7. **Decision Analyst — "Van Westendorp PSM Handbook"**.
   Operational handbook including a worked example, screening criteria, and segmentation
   templates. https://www.decisionanalyst.com/

8. **Madhavan Ramanujam — Monetizing Innovation (Wiley, 2016), Ch. 4.**
   PSM as one of three WTP techniques (alongside direct WTP and conjoint). Ramanujam's
   guidance: PSM for category baseline, conjoint for feature-level WTP, direct WTP for
   confirmation.

## How this skill uses the methodology

- `wtp_analyzer.py` implements classical PSM intersections using linear interpolation on the
  sorted price grid — the standard approach per van Westendorp (1976) and Sawtooth.
- Tool emits sample-size warnings at N<30 and N<100, per ESOMAR / Decision Analyst conventions.
- Tool checks per-respondent monotonicity (`tc ≤ bg ≤ ge ≤ te`) and reports inconsistent rows.
- Output explicitly frames PSM as a **range**, not a price, and recommends segmented re-runs —
  per the documented misinterpretation patterns above.
- Tool does not implement NMS extension; for novel categories without reference prices, point
  the user to conjoint or NMS-specific tooling.

## assets/pricing_brief_template.md (inlined)

# Pricing Strategy Brief

**Owner:** _______________  **Date:** _______________
**Time to fill out:** ≈ 20 minutes

Fill this brief out *before* running `pricing_model_picker.py`. The skill outputs are only
as good as the inputs. Be specific. If you don't know a field, write "unknown" — don't guess.

---

## 1. Product context

- **Product / feature being priced:** _______________
- **Customer-visible name:** _______________
- **One-line value prop:** _______________
- **Stage:** [ ] new launch  [ ] re-pricing  [ ] adding tier  [ ] expansion play

## 2. Customer context

- **Industry:** _______________ (e.g., "B2B SaaS — sales intelligence")
- **ICP (Ideal Customer Profile, 1 sentence):** _______________
- **Avg deal size today (annual contract value):** $_______________
- **Customer count today:** _______________
- **Geographic concentration:** _______________

## 3. Value drivers (rank top 3)

The customer outcome that pricing should track. Be specific — "saves time" is not a value
driver. "Reduces lead-research time by 6 hours/rep/week" is.

1. _______________
2. _______________
3. _______________

For each, can you measure it? [ ] yes  [ ] partly  [ ] no

## 4. Adoption curve

- [ ] Top-down enterprise sale (CIO/VP signs)
- [ ] Bottom-up / PLG (individual user adopts, expands)
- [ ] Hybrid (champion-led, exec-approved)
- [ ] Viral (referral loops within or across orgs)

## 5. Consumption pattern (assign 0.0 - 1.0 to each)

How does customer value scale with what they use?

- **Seat-based** (more users = more value): _______________
- **Usage-based** (more events / API calls / volume = more value): _______________
- **Value-based** (measurable customer outcome = more value): _______________
- **Hybrid** (multiple drivers, no single dominant): _______________

## 6. Competitive pricing landscape

List the 3-5 closest competitors and their pricing model:

| Competitor | Pricing model | Notable mechanics |
|---|---|---|
|   |   |   |
|   |   |   |
|   |   |   |

## 7. Strategic constraints

- **Margin floor (gross margin %):** _______________
- **Discount envelope (max % off list):** _______________
- **Sales motion (self-serve / inside / field):** _______________
- **Any contractual / regulatory pricing constraints?** _______________

## 8. Anti-goals

What pricing outcomes would be a *failure* even if NRR looks fine?

- _______________
- _______________

---

## JSON skeleton (for the script)

Copy this into a file (e.g., `brief.json`) and fill in. Then run:

```bash
python scripts/pricing_model_picker.py --input brief.json --profile saas --output markdown
```

```json
{
  "industry": "",
  "deal_size_avg": 0,
  "customer_count": 0,
  "value_drivers": [
    ""
  ],
  "adoption_curve": "",
  "consumption_pattern": {
    "seat-based": 0.0,
    "usage-based": 0.0,
    "value-based": 0.0,
    "hybrid": 0.0
  },
  "competitor_pricing_models": [
    ""
  ]
}
```

---

## After running the picker

1. Take the top 1-2 model recommendations into a 30-min review with Product + Finance.
2. If a model is selected, run a **Van Westendorp PSM survey** (≥ 30 respondents, preferably 100+).
3. Feed survey data to `wtp_analyzer.py` to get the Range of Acceptable Prices.
4. Run `packaging_designer.py` on your feature list to draft Good/Better/Best tiers.
5. Pressure-test in pricing committee. The skill output is one input, not the decision.

## scripts/packaging_designer.py (inlined — save as packaging_designer.py to run)

```python
#!/usr/bin/env python3
"""packaging_designer.py — Good/Better/Best tier designer with anti-pattern detection.

Input: JSON with feature list (importance + cost-to-serve), customer segments, and
current pricing. Output: 3-tier packaging assignment with anti-pattern flags.

Deterministic logic — features are bucketed into tiers by importance × segment-fit.
No LLM calls.

Usage:
    packaging_designer.py --input features.json --profile saas --output markdown
    packaging_designer.py --sample
"""
from __future__ import annotations

import argparse
import json
import sys
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

PROFILES = {
    "saas": {"good_pct": 0.50, "better_pct": 0.30, "best_pct": 0.20, "price_ratio_good_to_better": 2.5, "price_ratio_better_to_best": 2.0},
    "api": {"good_pct": 0.40, "better_pct": 0.30, "best_pct": 0.30, "price_ratio_good_to_better": 3.0, "price_ratio_better_to_best": 2.5},
    "enterprise": {"good_pct": 0.30, "better_pct": 0.35, "best_pct": 0.35, "price_ratio_good_to_better": 2.0, "price_ratio_better_to_best": 2.5},
    "prosumer": {"good_pct": 0.60, "better_pct": 0.25, "best_pct": 0.15, "price_ratio_good_to_better": 3.0, "price_ratio_better_to_best": 2.0},
}


@dataclass
class Feature:
    name: str
    importance: float       # 0..1, how much customers value it
    cost_to_serve: float    # relative cost units
    segment_fit: dict[str, float] = field(default_factory=dict)  # segment → fit 0..1

    @classmethod
    def from_dict(cls, d: dict[str, Any]) -> "Feature":
        return cls(
            name=d["name"],
            importance=float(d.get("importance", 0.5)),
            cost_to_serve=float(d.get("cost_to_serve", 1.0)),
            segment_fit=d.get("segment_fit", {}),
        )


@dataclass
class Tier:
    name: str
    features: list[Feature] = field(default_factory=list)
    price: float = 0.0


def assign_tiers(features: list[Feature], segments: list[str], profile: str) -> dict[str, Tier]:
    """Assign each feature to Good / Better / Best based on importance and segment fit.

    Rule: high importance across all segments → Good (base).
          mid importance OR segment-skewed to mid → Better.
          low importance OR enterprise-skewed OR high cost-to-serve → Best.
    """
    good = Tier("Good")
    better = Tier("Better")
    best = Tier("Best")

    # Identify enterprise-leaning segments (last in declared order is convention)
    enterprise_seg = segments[-1] if segments else None

    for f in features:
        avg_fit = sum(f.segment_fit.values()) / len(f.segment_fit) if f.segment_fit else 0.5
        enterprise_fit = f.segment_fit.get(enterprise_seg, avg_fit) if enterprise_seg else avg_fit

        # High importance + broad fit → Good
        if f.importance >= 0.75 and avg_fit >= 0.6 and f.cost_to_serve <= 2.0:
            good.features.append(f)
        # Enterprise-skewed OR high cost → Best
        elif enterprise_fit >= 0.7 and avg_fit < 0.6:
            best.features.append(f)
        elif f.cost_to_serve >= 3.0:
            best.features.append(f)
        elif f.importance <= 0.4:
            best.features.append(f)
        # Everything else → Better
        else:
            better.features.append(f)

    return {"good": good, "better": better, "best": best}


def price_tiers(tiers: dict[str, Tier], current_pricing: dict[str, float], profile: str) -> None:
    """Anchor pricing to current_pricing if provided; else use profile ratios from a base of 100."""
    cfg = PROFILES[profile]
    if current_pricing.get("good"):
        tiers["good"].price = float(current_pricing["good"])
    else:
        tiers["good"].price = 100.0
    if current_pricing.get("better"):
        tiers["better"].price = float(current_pricing["better"])
    else:
        tiers["better"].price = tiers["good"].price * cfg["price_ratio_good_to_better"]
    if current_pricing.get("best"):
        tiers["best"].price = float(current_pricing["best"])
    else:
        tiers["best"].price = tiers["better"].price * cfg["price_ratio_better_to_best"]


def detect_anti_patterns(tiers: dict[str, Tier]) -> list[str]:
    """Return list of human-readable anti-pattern flags."""
    flags: list[str] = []
    good, better, best = tiers["good"], tiers["better"], tiers["best"]

    # 1. Empty tier
    for t in (good, better, best):
        if not t.features:
            flags.append(f"Empty tier: '{t.name}' has no features — collapse or re-balance.")

    # 2. Feature in all tiers (no differentiation)
    good_names = {f.name for f in good.features}
    better_names = {f.name for f in better.features}
    best_names = {f.name for f in best.features}
    all_three = good_names & better_names & best_names
    if all_three:
        flags.append(f"No differentiation: features appear in all 3 tiers — {sorted(all_three)}.")

    # 3. Feature dump in Best (>2x the count of Better with <1.5x the price)
    if better.features and best.features and better.price > 0 and best.price > 0:
        feature_ratio = len(best.features) / max(1, len(better.features))
        price_ratio = best.price / better.price
        if feature_ratio > 2.0 and price_ratio < 1.5:
            flags.append(
                f"Feature dump in Best: {len(best.features)} features vs Better's {len(better.features)} "
                f"({feature_ratio:.1f}x) for only {price_ratio:.1f}x the price — customers will buy Better and never upgrade."
            )

    # 4. Best tier > 2x Better price with < 1.5x value (proxy: feature count weighted by importance)
    def value(t: Tier) -> float:
        return sum(f.importance for f in t.features)
    if better.price > 0 and best.price > 0 and value(better) > 0:
        price_jump = best.price / better.price
        value_jump = value(best) / value(better)
        if price_jump > 2.0 and value_jump < 1.5:
            flags.append(
                f"Best tier price-to-value mismatch: {price_jump:.1f}x price for only {value_jump:.1f}x value — "
                "Best becomes a decoy that no one upgrades to."
            )

    # 5. No clear upgrade trigger from Good → Better
    if good.features and better.features:
        good_imp = sum(f.importance for f in good.features) / len(good.features)
        better_imp = sum(f.importance for f in better.features) / len(better.features)
        if better_imp < good_imp - 0.1:
            flags.append(
                "No clear upgrade trigger Good → Better: Better-tier features have lower avg importance than Good. "
                "Why would a Good customer ever upgrade?"
            )

    # 6. Bronze tier as loss leader (cost-to-serve > effective price share)
    if good.features and good.price > 0:
        good_cost = sum(f.cost_to_serve for f in good.features)
        if good_cost > good.price * 0.8:
            flags.append(
                f"Good tier near loss-leader: cost-to-serve ({good_cost:.1f}) > 80% of price ({good.price:.2f}). "
                "Either raise the price floor or strip a feature down to Better."
            )

    # 7. Best tier "Enterprise — call us" with no anchor
    if best.price == 0 and best.features:
        flags.append(
            "Best/Enterprise tier has no published anchor price. 'Call us' without a starting number "
            "loses prospects to competitors who publish ranges."
        )

    return flags


def render_markdown(tiers: dict[str, Tier], flags: list[str], profile: str, segments: list[str]) -> str:
    lines: list[str] = []
    lines.append("# Packaging Recommendation: Good / Better / Best")
    lines.append("")
    lines.append(f"**Profile:** `{profile}`  •  **Segments:** {', '.join(segments) if segments else 'unspecified'}")
    lines.append("")
    for key in ("good", "better", "best"):
        t = tiers[key]
        lines.append(f"## {t.name} — ${t.price:,.2f}")
        if t.features:
            for f in t.features:
                lines.append(f"- **{f.name}** (importance={f.importance:.2f}, cost-to-serve={f.cost_to_serve:.1f})")
        else:
            lines.append("- *(no features assigned)*")
        lines.append("")
    if flags:
        lines.append("## Anti-pattern flags")
        for f in flags:
            lines.append(f"- {f}")
    else:
        lines.append("## Anti-pattern flags")
        lines.append("- None detected.")
    lines.append("")
    lines.append("## Notes")
    lines.append("- Prices are a **starting frame**, not the final number. Validate with Van Westendorp PSM.")
    lines.append("- Re-run after every meaningful feature addition; tier balance drifts as the product grows.")
    return "\n".join(lines)


def sample_input() -> dict[str, Any]:
    return {
        "segments": ["SMB", "Mid-market", "Enterprise"],
        "current_pricing": {"good": 49, "better": 149, "best": 499},
        "features": [
            {"name": "Core dashboard", "importance": 0.95, "cost_to_serve": 0.5, "segment_fit": {"SMB": 1.0, "Mid-market": 1.0, "Enterprise": 1.0}},
            {"name": "Basic reporting", "importance": 0.85, "cost_to_serve": 0.8, "segment_fit": {"SMB": 0.9, "Mid-market": 0.9, "Enterprise": 0.8}},
            {"name": "API access", "importance": 0.6, "cost_to_serve": 1.5, "segment_fit": {"SMB": 0.3, "Mid-market": 0.7, "Enterprise": 0.9}},
            {"name": "Advanced analytics", "importance": 0.65, "cost_to_serve": 2.0, "segment_fit": {"SMB": 0.2, "Mid-market": 0.8, "Enterprise": 0.9}},
            {"name": "Custom workflows", "importance": 0.55, "cost_to_serve": 2.5, "segment_fit": {"SMB": 0.1, "Mid-market": 0.5, "Enterprise": 0.9}},
            {"name": "SSO / SAML", "importance": 0.4, "cost_to_serve": 1.0, "segment_fit": {"SMB": 0.05, "Mid-market": 0.4, "Enterprise": 1.0}},
            {"name": "SLA + dedicated CSM", "importance": 0.3, "cost_to_serve": 5.0, "segment_fit": {"SMB": 0.0, "Mid-market": 0.2, "Enterprise": 1.0}},
            {"name": "On-prem deployment", "importance": 0.2, "cost_to_serve": 4.0, "segment_fit": {"SMB": 0.0, "Mid-market": 0.1, "Enterprise": 0.9}},
            {"name": "Audit logs", "importance": 0.5, "cost_to_serve": 0.8, "segment_fit": {"SMB": 0.1, "Mid-market": 0.5, "Enterprise": 0.95}},
        ],
    }


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    p.add_argument("--input", type=Path, help="Path to features JSON.")
    p.add_argument("--profile", default="saas", choices=list(PROFILES.keys()), help="Industry profile.")
    p.add_argument("--output", default="markdown", choices=["markdown", "json"], help="Output format.")
    p.add_argument("--sample", action="store_true", help="Run with built-in sample data.")
    args = p.parse_args(argv)

    if args.sample:
        data = sample_input()
    elif args.input:
        data = json.loads(args.input.read_text())
    else:
        p.error("Provide --input or --sample.")
        return 2

    segments = data.get("segments", [])
    current_pricing = data.get("current_pricing", {})
    features = [Feature.from_dict(f) for f in data.get("features", [])]

    tiers = assign_tiers(features, segments, args.profile)
    price_tiers(tiers, current_pricing, args.profile)
    flags = detect_anti_patterns(tiers)

    if args.output == "json":
        out = {
            "profile": args.profile,
            "segments": segments,
            "tiers": {
                k: {
                    "name": t.name,
                    "price": t.price,
                    "features": [{"name": f.name, "importance": f.importance, "cost_to_serve": f.cost_to_serve} for f in t.features],
                }
                for k, t in tiers.items()
            },
            "anti_pattern_flags": flags,
        }
        print(json.dumps(out, indent=2))
    else:
        print(render_markdown(tiers, flags, args.profile, segments))
    return 0


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/pricing_model_picker.py (inlined — save as pricing_model_picker.py to run)

```python
#!/usr/bin/env python3
"""pricing_model_picker.py — rank pricing models by fit-score for a given customer context.

Input: JSON describing customer context (industry, deal size, customer count, value drivers,
adoption curve, consumption pattern, competitor pricing models).

Output: ranked list of 5 pricing models (subscription seat-based, usage-based, value-based,
freemium, hybrid) with fit-score 0-100 and trade-offs.

Deterministic decision logic. No LLM calls. No third-party deps.

Usage:
    pricing_model_picker.py --input brief.json --profile saas --output markdown
    pricing_model_picker.py --sample
"""
from __future__ import annotations

import argparse
import json
import sys
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

MODELS = [
    "subscription_seat_based",
    "usage_based",
    "value_based",
    "freemium",
    "hybrid",
]

# Industry profile tuning — base biases (additive, capped at ±15)
PROFILES: dict[str, dict[str, int]] = {
    "saas": {
        "subscription_seat_based": 10,
        "usage_based": 0,
        "value_based": 0,
        "freemium": 5,
        "hybrid": 5,
    },
    "api": {
        "subscription_seat_based": -10,
        "usage_based": 15,
        "value_based": 0,
        "freemium": 5,
        "hybrid": 5,
    },
    "ai-tools": {
        "subscription_seat_based": -5,
        "usage_based": 10,
        "value_based": 5,
        "freemium": 5,
        "hybrid": 10,
    },
    "enterprise-software": {
        "subscription_seat_based": 5,
        "usage_based": -5,
        "value_based": 10,
        "freemium": -10,
        "hybrid": 5,
    },
    "marketplace": {
        "subscription_seat_based": -10,
        "usage_based": 10,
        "value_based": 10,
        "freemium": 5,
        "hybrid": 5,
    },
}


@dataclass
class ModelScore:
    model: str
    score: int
    rationale: list[str] = field(default_factory=list)
    tradeoffs: list[str] = field(default_factory=list)


def clamp(n: int, lo: int = 0, hi: int = 100) -> int:
    return max(lo, min(hi, n))


def score_models(ctx: dict[str, Any], profile: str) -> list[ModelScore]:
    """Deterministic per-model scoring. Each model starts at 50 and is adjusted by signals."""
    cp = (ctx.get("consumption_pattern") or {})
    deal_size = float(ctx.get("deal_size_avg") or 0)
    customer_count = int(ctx.get("customer_count") or 0)
    value_drivers = ctx.get("value_drivers") or []
    adoption = (ctx.get("adoption_curve") or "").lower()
    competitor_models = ctx.get("competitor_pricing_models") or []

    seat_signal = float(cp.get("seat-based") or 0)
    usage_signal = float(cp.get("usage-based") or 0)
    value_signal = float(cp.get("value-based") or 0)
    hybrid_signal = float(cp.get("hybrid") or 0)

    scores = {m: ModelScore(model=m, score=50) for m in MODELS}

    # --- Subscription seat-based ---
    s = scores["subscription_seat_based"]
    if seat_signal >= 0.6:
        s.score += 20
        s.rationale.append(f"Strong seat-based consumption signal ({seat_signal:.2f}).")
    elif seat_signal >= 0.3:
        s.score += 8
        s.rationale.append(f"Moderate seat-based signal ({seat_signal:.2f}).")
    if usage_signal > 0.5 and seat_signal < 0.4:
        s.score -= 15
        s.tradeoffs.append("Usage variance is high; seat licensing leaves money on the table.")
    if deal_size > 0 and deal_size < 5000:
        s.score += 5
        s.rationale.append("SMB-friendly deal size — predictable seat math.")
    if "subscription" in " ".join(competitor_models).lower():
        s.score += 5
        s.rationale.append("Competitors already train the market on subscription.")
    s.tradeoffs.append("Predictable revenue, but customers feel friction when adding seats.")

    # --- Usage-based ---
    s = scores["usage_based"]
    if usage_signal >= 0.6:
        s.score += 25
        s.rationale.append(f"Strong usage-variance signal ({usage_signal:.2f}) — power-law users.")
    elif usage_signal >= 0.3:
        s.score += 10
        s.rationale.append(f"Moderate usage signal ({usage_signal:.2f}).")
    if seat_signal > 0.6 and usage_signal < 0.3:
        s.score -= 15
        s.tradeoffs.append("Usage is flat per seat; usage-based adds billing complexity for no upside.")
    if "api" in (ctx.get("industry") or "").lower() or profile == "api":
        s.score += 8
        s.rationale.append("API/infra products align naturally with usage metering.")
    if "usage" in " ".join(competitor_models).lower() or "consumption" in " ".join(competitor_models).lower():
        s.score += 5
        s.rationale.append("Competitive usage pricing trains the market.")
    s.tradeoffs.append("Aligned to value but introduces revenue unpredictability and bill-shock risk.")

    # --- Value-based ---
    s = scores["value_based"]
    measurable = any(
        kw in " ".join(value_drivers).lower()
        for kw in ["revenue", "cost saved", "time saved", "conversion", "fraud prevented", "downtime"]
    )
    if value_signal >= 0.6 and measurable:
        s.score += 25
        s.rationale.append("Customer value is measurable AND signaled as primary.")
    elif value_signal >= 0.4 and measurable:
        s.score += 15
        s.rationale.append("Value signal moderate, measurement plausible.")
    elif value_signal >= 0.4 and not measurable:
        s.score -= 10
        s.tradeoffs.append("Value signal present but no measurable driver — collapses to bad usage pricing.")
    if deal_size >= 50000:
        s.score += 10
        s.rationale.append("Enterprise deal size justifies bespoke value-pricing motion.")
    if customer_count > 0 and customer_count < 50:
        s.score += 5
        s.rationale.append("Small customer count supports per-customer value calibration.")
    if customer_count > 500:
        s.score -= 10
        s.tradeoffs.append("High customer count — value-based does not scale operationally.")
    s.tradeoffs.append("Highest yield model but requires instrumented ROI proof per customer.")

    # --- Freemium ---
    s = scores["freemium"]
    if adoption in ("viral", "bottom-up", "plg", "product-led"):
        s.score += 20
        s.rationale.append(f"Adoption curve '{adoption}' aligns with PLG/freemium funnel.")
    if customer_count > 1000:
        s.score += 10
        s.rationale.append("Large addressable user base supports freemium economics.")
    if deal_size > 25000:
        s.score -= 15
        s.tradeoffs.append("Enterprise ACV — freemium acquisition cost rarely amortizes.")
    if adoption in ("top-down", "enterprise"):
        s.score -= 15
        s.tradeoffs.append("Top-down sale — freemium dilutes positioning without unlocking pipeline.")
    s.tradeoffs.append("Powerful acquisition channel but free-tier cost-to-serve must be a small fraction of paid LTV.")

    # --- Hybrid (platform + usage, or seat + overage) ---
    s = scores["hybrid"]
    if hybrid_signal >= 0.5:
        s.score += 20
        s.rationale.append(f"Hybrid signal explicit ({hybrid_signal:.2f}).")
    if seat_signal >= 0.4 and usage_signal >= 0.4:
        s.score += 15
        s.rationale.append("Both seat AND usage drivers present — natural hybrid candidate.")
    if len(value_drivers) >= 3:
        s.score += 5
        s.rationale.append("Multiple value drivers — single model leaves segments under-served.")
    if deal_size < 1000:
        s.score -= 10
        s.tradeoffs.append("Small deal size — hybrid complexity is not worth the friction.")
    s.tradeoffs.append("Captures more value across segments but increases pricing-page complexity and CS overhead.")

    # Profile bias
    bias = PROFILES.get(profile, {})
    for m, b in bias.items():
        if m in scores:
            scores[m].score += b
            if b != 0:
                scores[m].rationale.append(f"Industry profile '{profile}' adjustment: {b:+d}.")

    # Clamp
    for s in scores.values():
        s.score = clamp(s.score)

    return sorted(scores.values(), key=lambda x: -x.score)


def render_markdown(ranked: list[ModelScore], ctx: dict[str, Any], profile: str) -> str:
    lines: list[str] = []
    lines.append("# Pricing Model Recommendation")
    lines.append("")
    lines.append(f"**Profile:** `{profile}`  •  **Industry:** {ctx.get('industry', 'unspecified')}")
    lines.append(f"**Deal size avg:** {ctx.get('deal_size_avg', 'n/a')}  •  **Customers:** {ctx.get('customer_count', 'n/a')}")
    lines.append("")
    lines.append("> This skill recommends a **model and trade-offs**, not a final price. The human owns the decision.")
    lines.append("")
    lines.append("## Ranked models")
    lines.append("")
    for i, s in enumerate(ranked, 1):
        marker = " *(top recommendation)*" if i == 1 else ""
        lines.append(f"### {i}. {s.model.replace('_', ' ').title()} — fit-score **{s.score}/100**{marker}")
        if s.rationale:
            lines.append("**Why it fits:**")
            for r in s.rationale:
                lines.append(f"- {r}")
        if s.tradeoffs:
            lines.append("**Trade-offs:**")
            for t in s.tradeoffs:
                lines.append(f"- {t}")
        lines.append("")
    lines.append("## Next steps")
    lines.append("1. Validate WTP for the top model with `wtp_analyzer.py` (≥ 30 respondents).")
    lines.append("2. Design tiers with `packaging_designer.py`.")
    lines.append("3. Pressure-test in pricing committee — this output is one input.")
    return "\n".join(lines)


def sample_context() -> dict[str, Any]:
    return {
        "industry": "B2B SaaS — sales intelligence",
        "deal_size_avg": 18000,
        "customer_count": 220,
        "value_drivers": ["revenue lift from better leads", "time saved in research", "conversion uplift"],
        "adoption_curve": "bottom-up",
        "consumption_pattern": {
            "seat-based": 0.45,
            "usage-based": 0.55,
            "value-based": 0.40,
            "hybrid": 0.50,
        },
        "competitor_pricing_models": ["subscription seat-based", "hybrid seat + usage overage"],
    }


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    p.add_argument("--input", type=Path, help="Path to customer-context JSON.")
    p.add_argument(
        "--profile",
        default="saas",
        choices=list(PROFILES.keys()),
        help="Industry profile for default tuning.",
    )
    p.add_argument("--output", default="markdown", choices=["markdown", "json"], help="Output format.")
    p.add_argument("--sample", action="store_true", help="Run with built-in sample context.")
    args = p.parse_args(argv)

    if args.sample:
        ctx = sample_context()
    elif args.input:
        ctx = json.loads(args.input.read_text())
    else:
        p.error("Provide --input or --sample.")
        return 2

    ranked = score_models(ctx, args.profile)
    if args.output == "json":
        out = {
            "profile": args.profile,
            "context": ctx,
            "ranked": [
                {"model": s.model, "score": s.score, "rationale": s.rationale, "tradeoffs": s.tradeoffs}
                for s in ranked
            ],
        }
        print(json.dumps(out, indent=2))
    else:
        print(render_markdown(ranked, ctx, args.profile))
    return 0


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/wtp_analyzer.py (inlined — save as wtp_analyzer.py to run)

```python
#!/usr/bin/env python3
"""wtp_analyzer.py — Van Westendorp Price Sensitivity Meter (PSM).

Implements the classical PSM analysis (van Westendorp, 1976). Each respondent answers
4 questions:

  1. Too cheap     — price at which you'd doubt the quality
  2. Bargain       — price that feels like a great deal
  3. Getting expensive — price where you'd start to hesitate
  4. Too expensive — price at which you would never buy

Computes the 4 intersection points:

  - OPP (Optimal Price Point):    intersection of "too cheap" and "too expensive"
  - IDP (Indifference Price Point): intersection of "bargain" and "getting expensive"
  - PMC (Point of Marginal Cheapness):  intersection of "too cheap" and "getting expensive"
  - PME (Point of Marginal Expensiveness): intersection of "bargain" and "too expensive"

Range of Acceptable Prices (RAP) = [PMC, PME].

Output: markdown or JSON. Stdlib only.

Usage:
    wtp_analyzer.py --input survey.json --output markdown
    wtp_analyzer.py --sample
"""
from __future__ import annotations

import argparse
import json
import math
import random
import statistics
import sys
from dataclasses import dataclass
from pathlib import Path
from typing import Any


@dataclass
class Curves:
    prices: list[float]
    too_cheap: list[float]          # P(too cheap >= price)  — decreasing in price
    bargain: list[float]            # P(bargain >= price)    — decreasing in price
    getting_expensive: list[float]  # P(getting expensive <= price) — increasing
    too_expensive: list[float]      # P(too expensive <= price)     — increasing


def build_price_grid(respondents: list[dict[str, float]]) -> list[float]:
    """Build a sorted unique-price grid from all responses."""
    prices: set[float] = set()
    for r in respondents:
        for k in ("too_cheap", "bargain", "getting_expensive", "too_expensive"):
            v = r.get(k)
            if v is not None:
                prices.add(float(v))
    grid = sorted(prices)
    if not grid:
        return []
    # Densify with intermediate steps to make intersection detection stable.
    densified: list[float] = []
    for i, p in enumerate(grid):
        densified.append(p)
        if i + 1 < len(grid):
            nxt = grid[i + 1]
            mid = (p + nxt) / 2.0
            if mid not in prices:
                densified.append(mid)
    return sorted(set(densified))


def cumulative_curves(respondents: list[dict[str, float]], grid: list[float]) -> Curves:
    n = len(respondents)
    too_cheap: list[float] = []
    bargain: list[float] = []
    getting_expensive: list[float] = []
    too_expensive: list[float] = []
    for p in grid:
        tc = sum(1 for r in respondents if (r.get("too_cheap") is not None) and float(r["too_cheap"]) >= p)
        bg = sum(1 for r in respondents if (r.get("bargain") is not None) and float(r["bargain"]) >= p)
        ge = sum(1 for r in respondents if (r.get("getting_expensive") is not None) and float(r["getting_expensive"]) <= p)
        te = sum(1 for r in respondents if (r.get("too_expensive") is not None) and float(r["too_expensive"]) <= p)
        too_cheap.append(tc / n)
        bargain.append(bg / n)
        getting_expensive.append(ge / n)
        too_expensive.append(te / n)
    return Curves(grid, too_cheap, bargain, getting_expensive, too_expensive)


def find_intersection(prices: list[float], a: list[float], b: list[float]) -> float | None:
    """Find first price where curve a crosses curve b (linear interp between grid points)."""
    if len(prices) < 2:
        return None
    prev_diff = a[0] - b[0]
    for i in range(1, len(prices)):
        diff = a[i] - b[i]
        if prev_diff == 0:
            return prices[i - 1]
        if (prev_diff < 0 < diff) or (prev_diff > 0 > diff):
            # Linear interpolation
            p0, p1 = prices[i - 1], prices[i]
            t = prev_diff / (prev_diff - diff)
            return p0 + t * (p1 - p0)
        prev_diff = diff
    return None


@dataclass
class PSMResult:
    n: int
    opp: float | None
    idp: float | None
    pmc: float | None
    pme: float | None
    rap_low: float | None
    rap_high: float | None
    warnings: list[str]


def analyze(respondents: list[dict[str, float]]) -> PSMResult:
    warnings: list[str] = []
    n = len(respondents)
    if n < 30:
        warnings.append(
            f"Sample size N={n} is below 30. PSM results are directional only; "
            "treat the range as a hypothesis, not a recommendation. Aim for N≥100."
        )
    elif n < 100:
        warnings.append(f"Sample size N={n} is acceptable but below the preferred N≥100 threshold.")

    # Sanity-check monotonicity (too_cheap < bargain < getting_expensive < too_expensive per respondent)
    inconsistent = 0
    for r in respondents:
        try:
            tc = float(r["too_cheap"])
            bg = float(r["bargain"])
            ge = float(r["getting_expensive"])
            te = float(r["too_expensive"])
        except (KeyError, TypeError, ValueError):
            inconsistent += 1
            continue
        if not (tc <= bg <= ge <= te):
            inconsistent += 1
    if inconsistent:
        warnings.append(
            f"{inconsistent} of {n} respondents have inconsistent price ordering "
            "(expected too_cheap ≤ bargain ≤ getting_expensive ≤ too_expensive). "
            "Consider screening these before reporting."
        )

    grid = build_price_grid(respondents)
    if not grid:
        return PSMResult(n=n, opp=None, idp=None, pmc=None, pme=None, rap_low=None, rap_high=None, warnings=warnings)

    c = cumulative_curves(respondents, grid)
    opp = find_intersection(c.prices, c.too_cheap, c.too_expensive)
    idp = find_intersection(c.prices, c.bargain, c.getting_expensive)
    pmc = find_intersection(c.prices, c.too_cheap, c.getting_expensive)
    pme = find_intersection(c.prices, c.bargain, c.too_expensive)

    return PSMResult(n=n, opp=opp, idp=idp, pmc=pmc, pme=pme, rap_low=pmc, rap_high=pme, warnings=warnings)


def _fmt(v: float | None) -> str:
    return f"{v:,.2f}" if v is not None else "n/a"


def render_markdown(res: PSMResult) -> str:
    lines: list[str] = []
    lines.append("# Van Westendorp PSM Analysis")
    lines.append("")
    lines.append(f"**Respondents:** N = {res.n}")
    lines.append("")
    if res.warnings:
        lines.append("> **Warnings:**")
        for w in res.warnings:
            lines.append(f"> - {w}")
        lines.append("")
    lines.append("## Four intersection points")
    lines.append("")
    lines.append("| Point | Definition | Value |")
    lines.append("|---|---|---|")
    lines.append(f"| **OPP** — Optimal Price Point | too cheap ↔ too expensive | {_fmt(res.opp)} |")
    lines.append(f"| **IDP** — Indifference Price Point | bargain ↔ getting expensive | {_fmt(res.idp)} |")
    lines.append(f"| **PMC** — Point of Marginal Cheapness | too cheap ↔ getting expensive | {_fmt(res.pmc)} |")
    lines.append(f"| **PME** — Point of Marginal Expensiveness | bargain ↔ too expensive | {_fmt(res.pme)} |")
    lines.append("")
    lines.append("## Range of Acceptable Prices (RAP)")
    lines.append("")
    if res.rap_low is not None and res.rap_high is not None:
        lines.append(f"**RAP = [{_fmt(res.rap_low)}, {_fmt(res.rap_high)}]**")
        lines.append("")
        lines.append("Prices outside this range are likely to be rejected as either too cheap (quality doubt) or too expensive (no purchase).")
    else:
        lines.append("RAP could not be computed — check input data and sample size.")
    lines.append("")
    lines.append("## Interpretation guidance")
    lines.append("")
    lines.append("- PSM gives a **range**, not the price. Final price is a commercial decision.")
    lines.append("- OPP is a theoretical mid-point — the price at which equal % of respondents reject as too cheap and too expensive.")
    lines.append("- IDP is the median respondent's perceived 'fair' price.")
    lines.append("- Re-run with segmented samples (ICP vs non-ICP) — overall PSM averages across segments hide structure.")
    lines.append("- Validate the upper end with willingness-to-pay experiments in market before anchoring at PME.")
    return "\n".join(lines)


def synthetic_sample(n: int = 50, seed: int = 17) -> list[dict[str, float]]:
    """Generate N synthetic respondents with realistic price ordering and segmentation noise."""
    rng = random.Random(seed)
    respondents: list[dict[str, float]] = []
    for _ in range(n):
        anchor = rng.gauss(80, 20)  # respondent's reference price
        anchor = max(20.0, anchor)
        tc = max(5.0, anchor * rng.uniform(0.3, 0.5))
        bg = anchor * rng.uniform(0.6, 0.85)
        ge = anchor * rng.uniform(0.95, 1.15)
        te = anchor * rng.uniform(1.3, 1.8)
        respondents.append({
            "too_cheap": round(tc, 2),
            "bargain": round(bg, 2),
            "getting_expensive": round(ge, 2),
            "too_expensive": round(te, 2),
        })
    return respondents


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    p.add_argument("--input", type=Path, help="Path to survey JSON: {respondents: [{too_cheap, bargain, getting_expensive, too_expensive}]}.")
    p.add_argument("--output", default="markdown", choices=["markdown", "json"], help="Output format.")
    p.add_argument("--sample", action="store_true", help="Run with synthetic 50-respondent sample.")
    args = p.parse_args(argv)

    if args.sample:
        respondents = synthetic_sample(50)
    elif args.input:
        data = json.loads(args.input.read_text())
        respondents = data.get("respondents", data) if isinstance(data, dict) else data
    else:
        p.error("Provide --input or --sample.")
        return 2

    if not isinstance(respondents, list) or not respondents:
        print("ERROR: respondents must be a non-empty list.", file=sys.stderr)
        return 1

    res = analyze(respondents)
    if args.output == "json":
        out = {
            "n": res.n,
            "opp": res.opp,
            "idp": res.idp,
            "pmc": res.pmc,
            "pme": res.pme,
            "rap": [res.rap_low, res.rap_high],
            "warnings": res.warnings,
        }
        print(json.dumps(out, indent=2))
    else:
        print(render_markdown(res))
    return 0


if __name__ == "__main__":
    sys.exit(main())
```
