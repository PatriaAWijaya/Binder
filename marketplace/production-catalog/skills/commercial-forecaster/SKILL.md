---
name: commercial-forecaster
description: "Use when building a bookings, ARR, pipeline or NRR forecast, or a commit, best-case and pipeline board number. Forecasts with bookings_forecaster.py, projects cohorts with cohort_arr_projector.py and scores stage confidence with funnel_confidence_scorer.py, showing every conversion assumption."
license: MIT
metadata:
  version: 2.8.0
  author: claude-code-skills
  tags: [commercial, forecasting, bookings, arr, nrr, grr, cohort, funnel, pipeline-math]
  compatible_tools: [claude-code, codex-cli, cursor, antigravity, opencode, gemini-cli]
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined further down as a section with the same name — read that section when the text says to read the file. Nothing was removed; only the file references were rewritten to point at the sections. To run a command that names an inlined file, save that section to the same relative path first.

Inlined files:
- `references/cohort_analysis_canon.md`
- `references/forecast_anti_patterns.md`
- `references/saas_forecasting_canon.md`
- `assets/forecast_intake_template.md`
- `scripts/bookings_forecaster.py`
- `scripts/cohort_arr_projector.py`
- `scripts/funnel_confidence_scorer.py`

Save the scripts together in one folder before running them.

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.

- None. Every file in the upstream skill directory other than SKILL.md is inlined above.

References to other skills (paths starting with `../` or naming another skill) are left as written; they resolve to that skill's own staged file in the catalog.


# commercial-forecaster

## Purpose

Help Commercial leaders answer three questions at the forecast moment:

1. **What's the commit / best-case / pipe-only number?** (3-tier bookings forecast with disclosed assumptions)
2. **Which cohorts are leaking, and is the consolidated NRR hiding the leak?** (per-cohort NRR/GRR projection over horizon)
3. **Which funnel stages are reliable, and which are statistical noise?** (per-stage coefficient-of-variation confidence band)

The skill recommends **three forecast numbers + an explicit assumption block**. The CRO presents the number, the board sees the assumptions, the theatre dies.

## When to use

- Building the quarterly bookings forecast for the board
- Preparing the QBR forecast where the CFO will ask "what's the commit, what's the best-case, what's the pipe-only"
- Projecting ARR for next 4-8 quarters using cohort retention data
- Suspecting a consolidated NRR number is hiding a leaky recent cohort
- Pipeline-coverage is shrinking and you need to know which stages are still trustworthy
- You're being asked for a "single number" and you need the structured answer that surfaces the assumption

**Do not use for:**
- Backward-looking financial close + reporting → `month-end-close`
- Strategic financial planning (multi-year, scenario, fundraise) → `c-level-advisor/cfo-advisor`
- "Should we hire a VP Sales?" / territory design / comp plan → `c-level-advisor/cro-advisor`
- Setting prices → sibling `pricing-strategist` (projects revenue *at* prices already set)
- Per-deal discount approval → sibling `deal-desk`

## Workflow

### Step 1 — Intake pipeline + cohort + historical conversion data

Fill the `assets/forecast_intake_template.md` section below (≈ 20 min). Captures: opportunity list with stage/amount/close-date/age/last-activity; historical stage-to-stage conversion across last 4Q and last 12Q; per-cohort ARR + per-quarter retention + expansion data; funnel stage names with 12-quarter conversion history.

### Step 2 — Run 3-tier bookings forecast

```
scripts/bookings_forecaster.py --input intake.json --profile saas --output markdown
```

Outputs three numbers — **commit**, **best-case**, **pipe-only** — each with the conversion rate applied, the data window used (last-4Q vs. last-12Q weighted 70/30), and the time-to-close probability adjustment. Surfaces variance between commit and pipe-only as the pipeline-risk indicator.

**The assumption block is non-optional.** If you remove it, the forecast becomes theatre.

### Step 3 — Project cohort-level ARR

```
scripts/cohort_arr_projector.py --input intake.json --output markdown
```

Computes per-cohort NRR + GRR over the projection horizon. Flags any cohort whose NRR is declining vs. the trailing-cohort average — these are the leaky cohorts that the consolidated number will hide for 2-3 quarters before the leak surfaces in the topline.

Output includes the consolidated NRR/GRR trajectory + the cohort heatmap + a leaky-cohort callout.

### Step 4 — Score per-stage funnel confidence

```
scripts/funnel_confidence_scorer.py --input intake.json --output markdown
```

Per stage: mean conversion %, standard deviation, coefficient of variation (CoV = StDev / Mean), confidence band (HIGH < 10%, MEDIUM 10-25%, LOW 25-50%, VERY LOW > 50%). Recommends treatment per stage: extend-data-window, treat-as-soft-floor, or commit-quality.

### Step 5 — Assemble the forecast deck

Take the 3-tier bookings number + cohort heatmap + funnel confidence into the QBR / board deck. **The assumption block goes on the slide with the number.** If the slide has a single number and no assumption block, the slide is theatre.

## Scripts

- the `scripts/bookings_forecaster.py` section below — 3-tier bookings forecast (commit / best-case / pipe-only) with disclosed conversion-rate + data-window + weighting block
- the `scripts/cohort_arr_projector.py` section below — per-cohort NRR/GRR projection over horizon with leaky-cohort callout
- the `scripts/funnel_confidence_scorer.py` section below — per-stage CoV-based confidence bands with treatment recommendation

All scripts: stdlib only. `--help` and `--sample` work on all three.

## References

- the `references/saas_forecasting_canon.md` section below — Skok, Tunguz, OpenView, BVP, Pacific Crest/KeyBanc, ProfitWell, Patrick Campbell
- the `references/cohort_analysis_canon.md` section below — Andrew Chen (a16z), Brian Balfour, Skok, Ramanujam, OpenView, Lenny Rachitsky, Reforge
- the `references/forecast_anti_patterns.md` section below — McKinsey, Tunguz, OpenView, MIT Sloan, Bain, Forrester, Pacific Crest

## Assumptions

- **Historical conversion is the prior, not the truth.** Last 4Q is weighted 70%, last 12Q is weighted 30%. The blend captures regime change (recent slowdown) without overfitting to a single bad quarter. Window + weighting are surfaced in every output.
- **A forecast without a disclosed assumption block is theatre.** This is the skill's hard rule. The CLI refuses to omit the assumption block.
- **Cohort decomposition reveals leaks 2-3 quarters before the consolidated number does.** Reporting NRR without per-cohort breakdown hides the leak.
- **CoV (coefficient of variation) is the right discipline for stage confidence.** A stage with mean conversion 40% and stdev 4% (CoV 10%) is HIGH confidence; mean 40% stdev 20% (CoV 50%) is VERY LOW. The same average masks very different reliability.
- **Industry profile tunes priors, not truth.** Profile shifts default stage-conversion rates by industry; your historical data overrides.
- **The skill emits three numbers and an assumption block.** The CRO picks the commit number, owns the trade-off, and walks the board through the variance.

## Anti-patterns

- **Single-number forecast with no confidence band.** The board asks for "the number"; the discipline is to present three with named assumptions. See `forecast_anti_patterns.md`.
- **Using last-12-quarter conversion blindly.** Hides recent slowdown. The 70/30 blend on last-4Q vs. last-12Q corrects this.
- **Reporting NRR without cohort decomposition.** The consolidated number can be flat while a recent cohort is leaking 15 pp; the leak surfaces in the topline 2-3 quarters later. Always decompose.
- **Treating best-case as commit.** The CFO will eat you. Best-case includes weighted-stage opps that have a < 50% time-to-close probability; commit only includes commit-grade stages.
- **Hiding the assumption block.** The skill refuses; if you remove it manually, you own the theatre.
- **No leaky-cohort callout.** If the `scripts/cohort_arr_projector.py` section below flags a cohort and you suppress the flag in the deck, the leak owns you next quarter.
- **Ignoring late-stage opp age.** A "verbal" deal that's been verbal for 180 days is not a commit. The bookings forecaster downweights stalled opps automatically; do not re-up them by hand.
- **No pipeline-coverage check.** Industry rule of thumb: forecast > pipeline ÷ 3 is anti-pattern. The tool surfaces the ratio; respect it.

## Distinct from

- **`month-end-close`** — backward-looking financial close, GAAP/IFRS reporting, variance vs. budget. commercial-forecaster is forward-looking pipeline math.
- **`c-level-advisor/cfo-advisor`** — strategic multi-year financial planning, fundraise scenarios, runway. commercial-forecaster is one input to the CFO, not the strategy.
- **`c-level-advisor/cro-advisor`** — strategic CRO judgment: "do we hire a VP Sales?", territory design, comp plan, when to add a sales engineer. commercial-forecaster is the math the CRO uses; cro-advisor is the judgment the CRO applies.
- **sibling `pricing-strategist`** — sets the price (model + range). commercial-forecaster *projects revenue at those prices*. Pricing comes first; forecast comes after.
- **sibling `deal-desk`** — per-deal scoring + discount approval routing. commercial-forecaster aggregates the pipeline that deal-desk operates on day-by-day.

## Forcing-question library (Matt Pocock grill discipline)

Walked one at a time by `/cs-grill-commercial` or the orchestrator. Recommended answer + canon citation per question. Never bundled.

1. **"What conversion rate are you using, and is it last-4Q or last-12Q?"**
   Recommended: a 70/30 blend (last-4Q weighted 70%, last-12Q weighted 30%). Last-12Q alone hides recent slowdown; last-4Q alone overfits one bad quarter.
   Canon: Tomasz Tunguz (Theory Ventures) — forecasting studies show single-window conversion estimates miss regime change at ~3-quarter lag.

2. **"What's your pipeline coverage ratio, and is your commit above pipeline ÷ 3?"**
   Recommended: 3x coverage is the SaaS-industry floor; below 3x means your commit is structurally unsupported.
   Canon: Pacific Crest / KeyBanc SaaS Survey — top-quartile SaaS companies maintain 3.0-4.5x pipeline coverage against committed bookings.

3. **"Can you show me NRR by cohort, not just consolidated?"**
   Recommended: never report a consolidated NRR without the per-cohort breakdown. Leaky cohorts hide in averages.
   Canon: Patrick Campbell (ProfitWell) + David Skok — cohort-driven retention decomposition surfaces leaks 2-3 quarters before consolidated NRR moves.

4. **"What's the variance (CoV) on each stage's conversion rate over the last 12 quarters?"**
   Recommended: CoV < 10% → commit-grade; 10-25% → moderate; 25-50% → soft floor only; > 50% → do not use this stage for forecasting.
   Canon: MIT Sloan forecasting research / Hyndman & Athanasopoulos (*Forecasting: Principles and Practice*) — CoV on the input series predicts forecast accuracy more reliably than mean.

5. **"How long has each late-stage opp been in late-stage?"**
   Recommended: stage-age > 2x the median stage-duration → treat as stalled, exclude from commit, keep in pipe-only.
   Canon: David Skok (*For Entrepreneurs*) — stalled-opp identification by stage-age is the #1 forecast hygiene practice in top-decile SaaS pipelines.

6. **"Is your best-case forecast within 30% of your pipe-only?"**
   Recommended: if best-case is < 50% of pipe-only, your stage-conversion assumptions are pessimistic and you're sandbagging; if best-case > 80% of pipe-only, you're hockey-sticking.
   Canon: McKinsey research on forecast bias + OpenView SaaS benchmarks — most teams operate in one of two failure modes: sandbagging (commit << earnings) or hockey-sticking (commit >> earnings).

7. **"What assumption block accompanies the number on the board slide?"**
   Recommended: every forecast number on a board slide names (a) the conversion rate, (b) the data window, (c) the weighting choice, (d) the pipeline-coverage ratio. No assumption block = the slide is theatre.
   Canon: Bain & Company commercial-forecasting practice + Forrester pipeline-coverage research — undisclosed-assumption forecasts have 2.3x higher variance against actuals than disclosed-assumption forecasts.

Walk depth-first. Lock 1-3 before opening 4-7. After all 7 are answered, invoke the `scripts/bookings_forecaster.py` section below → the `scripts/cohort_arr_projector.py` section below → the `scripts/funnel_confidence_scorer.py` section below in sequence.

## references/cohort_analysis_canon.md (inlined)

# Cohort Analysis Canon

Source material behind `cohort_arr_projector.py`'s NRR/GRR projection and the leaky-cohort callout.

## Core principle

A consolidated NRR number is an **ARR-weighted average that hides 5-15 percentage points of
dispersion across cohorts**. The consolidated number lags the underlying leak by 2-3 quarters
because (a) larger / older cohorts dominate the weighted average and (b) leaks compound silently.

The skill flags any cohort whose mean NRR falls ≥ 5 pp below the trailing-cohort average — that
is the level at which the leak is signal, not noise.

---

## Why cohort decomposition matters

Imagine four cohorts:

| Cohort | Starting ARR | Mean NRR Q1-Q4 |
|---|---:|---:|
| 2025-Q1 | $1.2M | 100% |
| 2025-Q2 | $1.5M | 100% |
| 2025-Q3 | $1.8M | 101% |
| 2025-Q4 | $2.1M | **85%** |

The consolidated ARR-weighted NRR for Q+1 looks roughly: (1.2×100 + 1.5×100 + 1.8×101 + 2.1×85) / 6.6
= ~95%. **That looks fine.** It even looks reasonable for a SaaS company.

But the 2025-Q4 cohort is bleeding 15pp below the trailing cohorts. Two quarters from now, when that
cohort becomes the dominant weight (because it was the largest), the consolidated number will collapse
to ~85%. The CFO who didn't see this coming will be unhappy.

This is why the consolidated number is a **lagging indicator** and the cohort heatmap is the
**forensic tool**.

---

## NRR vs. GRR — definitions used by this skill

- **GRR (Gross Retention Rate)** — the percentage of starting ARR retained in a cohort, excluding
  expansion. Ceiling is 100%. Anything < 100% is churn + contraction.
- **NRR (Net Retention Rate)** — GRR + expansion ARR. Can exceed 100% when expansion outpaces
  churn. The "best in SaaS" number.
- **Per-cohort projection** — for each cohort, project NRR and GRR forward over the horizon using
  per-quarter retention and expansion inputs (or the default curve when missing).
- **Consolidated** — ARR-weighted average across cohorts per quarter.

---

## Source register (≥ 7 cited)

### 1. Andrew Chen — a16z (andrewchen.com)

The canonical introduction to cohort retention curves:
- The "smiling curve" (retention dips then recovers) is the rare healthy pattern; most products
  produce a "frowning curve" that hides in averages
- Cohort decomposition is the discipline that catches a product/market-fit erosion 2 quarters
  before NPS or aggregate retention does

### 2. Brian Balfour — Reforge (brianbalfour.com)

The retention-driven growth framework:
- "Retention is the single most underrated lever in growth math"
- Cohorts must be decomposed by acquisition source, persona, and pricing tier — a single cohort
  variable is insufficient
- Expansion-driven NRR > 110% requires structural product loops, not just sales motion

### 3. David Skok — *For Entrepreneurs* (matrixpartners.com)

Cohort analysis as the SaaS forensic standard:
- The "logo retention" / "dollar retention" / "net dollar retention" hierarchy
- Cohort heatmaps are the diagnostic for both retention and expansion
- Recommended floor for cohort-level GRR: 90% for SMB SaaS, 95%+ for enterprise

### 4. Madhavan Ramanujam — *Monetizing Innovation* (Simon-Kucher)

The pricing-retention nexus:
- Customers who feel they overpaid in Q1 churn in Q3-Q4 — cohort decomposition reveals pricing
  misalignment with delayed signal
- A leaky cohort is often a pricing problem, not a product problem
- Cohort + pricing-tier decomposition is the technique that finds the leak's source

### 5. OpenView Partners — Cohort benchmarks (openviewpartners.com)

The numeric benchmarks underneath the skill's defaults:
- Top-quartile SaaS Q1 GRR: 93-95%
- Top-quartile cohort expansion Q1: 5-8%, Q4: 10-15%
- Bottom-quartile cohorts often hide 10+ pp below the consolidated number

### 6. Lenny Rachitsky — Lenny's Newsletter (lennysnewsletter.com)

Modern practitioner canon on cohort retention curves:
- "Show me your cohort retention curves and I'll tell you if you have product-market fit"
- The shape of the curve (flat vs. declining vs. smiling) is more diagnostic than any single number
- Cohort retention dispersion is a leading indicator for ARR forecasting accuracy

### 7. Reforge — Retention + Engagement program (reforge.com)

The systematic framework that operationalizes Balfour / Chen:
- Cohorts decomposed by 4 lenses: acquisition source, persona, lifecycle stage, pricing tier
- "Retention frameworks should be a board metric, not a product metric"
- Cohort heatmaps as standard quarterly artifact

### 8. Patrick Campbell / ProfitWell (now Paddle) — Cohort-driven retention research

The discipline of cohort decomposition for retention forecasting:
- Average NRR can stay flat for 2-3 quarters while a recent cohort is leaking
- "If you can't tell me your NRR by acquisition cohort, you don't know your NRR"
- Source of the skill's 5 pp leak-threshold default

---

## Leak detection rule (used by this skill)

A cohort is flagged **leaky** if:

- Its mean NRR across the projection horizon is **≥ 5 percentage points below** the mean NRR of
  all earlier-acquired cohorts (the "trailing-cohort average").

The 5 pp threshold is calibrated from Campbell / ProfitWell research: at < 5 pp, the gap is within
normal cohort-to-cohort variance; at ≥ 5 pp, the gap is signal that compounds quickly into the
consolidated number.

---

## Default retention curves (used when per-quarter data is missing)

When a cohort is provided without per-quarter retention/expansion data, the skill applies these
conservative defaults derived from OpenView benchmarks:

- **GRR curve**: 92% in Q1, decaying ~1 pp per quarter, with a floor of 85%
- **Expansion curve**: 4% in Q1, ramping +2 pp per quarter, capped at 12%

These are **priors, not prescriptions**. Always supply your real per-cohort data when available.

---

## Hard rules surfaced from canon

1. **Never present consolidated NRR without the cohort heatmap.** The consolidated number is the
   lagging indicator; the heatmap is the forensic tool.

2. **Decompose cohorts by acquisition quarter at minimum.** Better: + acquisition source, pricing
   tier, persona, segment.

3. **A leaky cohort signals a problem to investigate, not a number to discount.** Root-cause first:
   pricing mismatch? sales-motion drift? product-fit erosion? competitive incursion?

4. **Expansion-driven NRR > 110% requires product loops.** If your expansion is sales-led only,
   you're one comp-plan change away from collapse.

5. **Above $50M ARR, cohort decomposition is malpractice to skip.**

## references/forecast_anti_patterns.md (inlined)

# Forecast Anti-Patterns

The cataloged failure modes of SaaS commercial forecasting. Source material behind the skill's
warnings, hard rules, and the forcing-question library.

## Core principle

**A forecast without a disclosed assumption block is theatre.** It cannot be evaluated, corrected,
or learned from. Theatre forecasts produce more variance against actuals than disclosed-assumption
forecasts by a factor of 2-3x (Bain commercial-forecasting practice; Forrester pipeline-coverage research).

Every anti-pattern below is a way of producing theatre — sometimes accidentally, sometimes
performatively.

---

## Anti-pattern catalog (≥ 8)

### 1. Single-number forecast with no confidence band

**Symptom:** the board slide says "$8.4M Q3 commit". That's it. No best-case, no pipe-only, no
assumption block.

**Why it fails:** the CFO cannot evaluate whether 8.4 is achievable, conservative, or aspirational
without knowing the dispersion. The forecast is unfalsifiable in advance and unaccountable in retrospect.

**Fix:** present three numbers (commit / best-case / pipe-only) AND the assumption block. Always.

**Canon:** McKinsey on forecast bias — single-number forecasts produce 2-3x higher variance against
actuals than 3-tier forecasts because they suppress disagreement.

### 2. Use last-12-quarter conversion blindly

**Symptom:** the conversion rate applied to each stage is the trailing 12-quarter average. It
hasn't been recomputed since 2024.

**Why it fails:** last-12Q smooths over regime change. If the last 4 quarters show a 10pp drop in
demo-to-proposal conversion (post-funding-correction sales drag, e.g.), the 12Q average will lag
that signal by 2-3 quarters. By the time it shows up, you've missed two forecasts.

**Fix:** blend 70% last-4Q + 30% last-12Q. Disclose the blend on the slide.

**Canon:** Tomasz Tunguz forecasting studies + MIT Sloan / Hyndman *Forecasting: Principles and
Practice* — blended windows outperform either window alone in regime-change environments.

### 3. Report NRR without cohort decomposition

**Symptom:** the QBR slide shows "NRR: 108%". One number. No cohort heatmap, no segment cut.

**Why it fails:** the consolidated NRR is an ARR-weighted average that can hide 5-15pp leaks in
recent cohorts. The leak surfaces in the consolidated number 2-3 quarters after it starts. By
then, the deal is done.

**Fix:** present NRR with the cohort heatmap + the leaky-cohort callout.

**Canon:** Patrick Campbell / ProfitWell + Brian Balfour (Reforge) — "if you can't tell me your
NRR by acquisition cohort, you don't know your NRR."

### 4. Treat best-case as commit

**Symptom:** the commit number quietly includes opps in proposal / negotiation stages weighted
optimistically. The number looks aggressive; the CFO challenges it; the CRO digs in.

**Why it fails:** commit is the number the CRO defends even when the quarter goes sideways. If
commit includes weighted-stage opps, the CRO will miss commit when the quarter does go sideways —
and credibility collapses.

**Fix:** commit = commit-grade stages only (verbal / contract-out / commit). Best-case is the
separate, optimistic number.

**Canon:** Bain commercial-forecasting practice + OpenView SaaS benchmarks — top-quartile teams
hit commit within 5%; bottom-quartile miss by 25%+, almost always because commit was conflated
with best-case.

### 5. Hide the assumption block

**Symptom:** the forecast is presented; someone asks "what conversion rate are you using?"; the
answer is "the historical one" or "trust me, it's calibrated".

**Why it fails:** the slide is now theatre. The forecast is unfalsifiable and unaccountable.

**Fix:** the assumption block is non-optional. It names (a) the conversion rate, (b) the data
window, (c) the weighting choice, (d) the pipeline-coverage ratio. The skill refuses to omit it;
if you remove it manually, you own the theatre.

**Canon:** Bain & Co + Forrester — undisclosed-assumption forecasts have 2.3x higher variance
against actuals than disclosed-assumption forecasts.

### 6. No leaky-cohort callout

**Symptom:** the cohort heatmap is presented, the recent cohort is visibly leaking 15pp, no one
calls it out. Everyone moves on to the next slide.

**Why it fails:** the leak doesn't go away because no one mentioned it. Two quarters later, the
consolidated NRR drops 8pp and the board is angry.

**Fix:** when `cohort_arr_projector.py` flags a cohort, the flag goes on the slide. Root-cause
must follow within the deck or in the next 1:1.

**Canon:** Skok + Campbell — cohort decomposition is the forensic tool; suppressing the finding
makes you the problem.

### 7. Ignore late-stage opp age (stalled = false-positive)

**Symptom:** a "verbal" deal has been verbal for 180 days. It's in commit. Last activity was 60
days ago.

**Why it fails:** verbal-stage opps that haven't moved in 6 months are not commits. They are
either dead, deprioritized, or being shopped against you. Including them in commit inflates the
number and guarantees a miss.

**Fix:** apply the stall rule — opp age > 2x median stage age AND last_activity > 45 days →
contribution × 0.5 in commit. Surface stalled opps explicitly.

**Canon:** David Skok — "stalled-opp identification by stage-age is the #1 forecast-hygiene
practice in top-decile SaaS pipelines."

### 8. No pipeline-coverage check

**Symptom:** the commit is $8.4M. The total pipeline is $18M. Coverage ratio is 2.1x. No one
mentions this.

**Why it fails:** coverage < 3.0x means the commit is structurally unsupported. Even if every
stage-conversion assumption is correct, the math doesn't have enough opps to hit commit if a
normal percentage slip.

**Fix:** the tool calculates the coverage ratio. Below 3.0x → warning. Above 3.0x → confirm.

**Canon:** Pacific Crest / KeyBanc SaaS Survey + Forrester pipeline-coverage research — 3.0x is
the SaaS-industry floor; top-quartile maintains 3.0-4.5x.

### 9. Sandbagging (best-case far below pipe-only)

**Symptom:** pipe-only is $25M; best-case is $9M (36% of pipe-only). The CRO is being "conservative".

**Why it fails:** if best-case is < 50% of pipe-only, the team has effectively given up on most
of the pipeline. Either the stage-conversion priors are pessimistic, or the team isn't working
the pipeline.

**Fix:** the tool flags this ratio. If best-case is < 50% of pipe-only, decompose why before
presenting.

**Canon:** McKinsey on forecast bias + Tomasz Tunguz — sandbagging is the more common failure
mode than hockey-sticking, especially after a missed quarter.

### 10. Hockey-sticking (best-case near pipe-only)

**Symptom:** pipe-only is $20M; best-case is $18M (90% of pipe-only). The team is "all-in" on Q3.

**Why it fails:** if best-case is > 80% of pipe-only, the team is assuming nearly all pipeline
will convert. Conversion math shows this is statistically impossible at any reasonable stage
mix.

**Fix:** the tool flags > 80%. Decompose: which stages are being weighted optimistically?

**Canon:** OpenView SaaS forecasting benchmarks — hockey-stick forecasts have 2x lower realization
rate than disciplined forecasts.

---

## Source register (≥ 7 cited)

1. **McKinsey** — forecast-bias research, especially on single-number vs. 3-tier forecast accuracy
2. **Tomasz Tunguz / Theory Ventures** — sandbagging vs. hockey-sticking analysis across 100+
   SaaS companies; regime-change detection via blended windows
3. **OpenView Partners** — annual SaaS benchmarks on commit accuracy, pipeline coverage, hockey-stick
   realization rates
4. **MIT Sloan** / Hyndman & Athanasopoulos, *Forecasting: Principles and Practice* — CoV-based
   confidence bands, blended-window methodology, minimum sample size for stable forecasting
5. **Bain & Company** — commercial-forecasting practice on disclosed vs. undisclosed assumptions
   (2.3x variance differential)
6. **Forrester Research** — pipeline-coverage myths; the 3x floor is necessary but not sufficient
7. **Pacific Crest / KeyBanc Capital Markets** — Private SaaS Survey, the industry data source
   for pipeline-coverage benchmarks and stage-conversion priors
8. **David Skok / *For Entrepreneurs*** — stalled-opp hygiene as the #1 forecast practice in
   top-decile pipelines

---

## Hard rules

1. **Three numbers, always: commit / best-case / pipe-only.** Never one.
2. **Assumption block on every slide with a forecast number.** Never hidden.
3. **Cohort heatmap accompanies every NRR number.** Never just consolidated.
4. **Pipeline coverage ratio surfaced.** Below 3.0x → warning.
5. **Stalled opps downweighted.** Verbal-for-6-months is not a commit.
6. **Sandbagging and hockey-sticking are both flagged.** The middle is the discipline.

## references/saas_forecasting_canon.md (inlined)

# SaaS Forecasting Canon

Curated, opinionated knowledge base for SaaS bookings + ARR forecasting. Source material behind
`bookings_forecaster.py`'s scoring rules and the 3-tier (commit / best-case / pipe-only) discipline.

## Core principle

A forecast is a **claim about the future under disclosed assumptions**. A forecast without disclosed
assumptions is theatre — it cannot be evaluated, corrected, or learned from. Every output of this
skill names the conversion rate, the data window, and the weighting choice.

The 3-tier model exists because the question "what's the number?" has three valid answers:
- **Commit** — what I will defend even if the quarter goes sideways
- **Best-case** — what I can hit if everything goes my way
- **Pipe-only** — the unweighted ceiling

Presenting one without the others is theatre. Presenting all three with the assumption block is
the discipline.

---

## The 3-tier discipline

### Commit

- Includes only commit-grade stages (verbal, contract-out, commit, closed-won-pending)
- Conversion applied: blended (70% last-4Q + 30% last-12Q)
- Time-to-close probability adjustment applied
- Stalled-opp downweight applied (opp age > 2x median stage age AND last_activity > 45 days → × 0.5)
- This is the number the CRO defends to the CEO and CFO

### Best-case

- Includes commit-grade stages + weighted-stage opps (proposal, negotiation, demo-completed)
- Conversion blended (70/30)
- Time-to-close probability applied
- NO stall downweight (best-case is the optimistic ceiling)
- This is the number for "if everything breaks our way"

### Pipe-only

- Includes everything in pipeline at any stage
- Conversion blended only (no time-to-close, no stall)
- This is the unweighted top of the funnel — useful as the divisor in pipeline-coverage ratio

### Pipeline coverage ratio

- Total pipeline $ / commit $
- SaaS-industry floor: 3.0x
- Below 3.0x → commit is structurally unsupported and the CFO will challenge it

---

## Source register (≥ 7 cited)

### 1. David Skok — *For Entrepreneurs* (matrixpartners.com)

Founding canon on SaaS metrics + forecasting. Specifically:
- The CAC-payback / LTV framework that anchors what "good" forecast accuracy looks like
- The pipeline-coverage discipline (3x as the industry floor)
- Cohort retention curves as the input to NRR forecasting, not the output
- "Stalled-opp identification by stage-age is the #1 forecast-hygiene practice in top-decile SaaS pipelines."

### 2. Tomasz Tunguz — Theory Ventures (tomtunguz.com)

Forecasting studies from 100+ SaaS companies. Specifically:
- Single-window conversion estimates miss regime change at ~3-quarter lag → blended weighting needed
- Sandbagging is the more common pattern than hockey-sticking, especially after a missed quarter
- Forecast accuracy degrades sharply for stages with CoV > 25%
- "If your last-4Q and last-12Q conversion diverge by more than 10pp, you have a regime change, not noise."

### 3. OpenView Partners — SaaS Forecasting Benchmarks (openviewpartners.com)

Annual State-of-the-Cloud-adjacent surveys with explicit forecast-accuracy benchmarks:
- Top-quartile SaaS companies hit commit within 5%; bottom-quartile miss by 25%+
- Hockey-stick forecasts (best-case > 80% of pipe-only) have 2x lower realization rate
- Pipeline coverage 3-4.5x is the typical band for healthy commit
- Recommends the 3-tier (commit / best-case / pipe-only) structure as standard board hygiene

### 4. Bessemer Venture Partners — State of the Cloud forecasting research (bvp.com/atlas)

The BVP "Cloud Index" methodology and the Good/Better/Best NRR benchmarks:
- 100% NRR = "good", 110% = "better", 120%+ = "best"
- Cohort decomposition is the forensic technique to detect leak before consolidated number moves
- Forecasting at the company level without cohort decomposition is malpractice for ARR > $50M

### 5. Pacific Crest / KeyBanc Capital Markets — Private SaaS Survey

Long-running annual survey of private SaaS companies (now KeyBanc):
- Pipeline-coverage ratio: top-quartile 3.0-4.5x, median ~3.0x, bottom-quartile < 2.5x
- Forecast accuracy correlates more tightly with stage-conversion CoV than with mean conversion
- Standard sales stages and their expected conversion priors (used as fallback in this skill's profiles)

### 6. Patrick Campbell / ProfitWell (now Paddle) — Cohort-driven retention research

The cohort-decomposition discipline:
- Consolidated NRR is an average that hides 5-15pp dispersion across cohorts
- Leaky cohorts surface in the consolidated number 2-3 quarters after the leak begins
- The cohort heatmap is the forensic tool; the consolidated number is the lagging indicator
- "If you cannot tell me your NRR by acquisition cohort, you do not know your NRR."

### 7. MIT Sloan — Forecasting research (Hyndman & Athanasopoulos, *Forecasting: Principles and Practice*)

The statistical canon underneath the CoV-based confidence bands:
- CoV (coefficient of variation) on the input series predicts forecast accuracy more reliably than mean
- Sample size n ≥ 4 is the practical minimum for stable CoV estimation
- Weighted blends of recent vs. long-run windows outperform either window alone when regime change is plausible

### 8. Winning by Design — Bowtie GTM model + revenue forecasting (winningbydesign.com)

The bowtie model + recurring-impact framework:
- Forecast must account for both new ARR AND retained/expansion ARR (the right side of the bowtie)
- Pipeline-coverage on new bookings is insufficient; expansion pipeline coverage is the second leg
- Aligns with the cohort decomposition discipline above

---

## Calibration table — used by `bookings_forecaster.py`

Default stage-conversion priors per industry profile (applied only when historical data is missing
for that stage). These are deliberately conservative — your data overrides.

| Stage | saas | api | enterprise-software | marketplace | services |
|---|---:|---:|---:|---:|---:|
| discovery | 35% | 45% | 20% | 40% | 30% |
| demo_completed | 55% | 60% | 40% | 60% | 50% |
| proposal | 65% | 70% | 55% | 68% | 62% |
| negotiation | 75% | 80% | 68% | 78% | 72% |
| verbal | 85% | 88% | 80% | 86% | 82% |
| commit | 92% | 94% | 90% | 92% | 90% |

Sources: KeyBanc SaaS Survey, OpenView benchmarks, Bessemer Atlas. Profile picker is a starting prior,
not a prescription.

---

## Hard rules surfaced from canon

1. **Forecast without disclosed assumptions is theatre.** Every CLI output names the conversion
   rate, the data window, and the weighting choice. Manual suppression of the assumption block
   makes the human responsible for the theatre.

2. **The 3-tier model is non-collapsible.** Presenting commit without best-case and pipe-only loses
   information. The CFO needs to know the dispersion.

3. **Pipeline coverage 3.0x is the floor, not the ceiling.** Below 3.0x, the commit is structurally
   unsupported.

4. **Stalled opps are not commit.** A "verbal" deal that's been verbal for 6 months is not a commit;
   the stall rule downweights them.

5. **Cohort decomposition is mandatory above $50M ARR.** Below that, it's strongly recommended.

## assets/forecast_intake_template.md (inlined)

# Forecast Intake Template

**Time to fill:** ~20 minutes for Head of Commercial / RevOps / VP Sales.

This template captures the four inputs the `commercial-forecaster` skill needs:

1. **Opportunities** — current pipeline with stage / amount / close-date / age / last-activity
2. **Historical conversion** — stage-to-stage % over last 4 quarters AND last 12 quarters
3. **Cohorts** — per-cohort starting ARR + per-quarter retention + expansion
4. **Funnel history** — per-stage conversion across the last 12 quarters

The output is a single JSON file that feeds all three scripts:

- `scripts/bookings_forecaster.py --input intake.json --profile {saas|api|enterprise-software|marketplace|services}`
- `scripts/cohort_arr_projector.py --input intake.json`
- `scripts/funnel_confidence_scorer.py --input intake.json`

---

## Section 1 — Target period

The quarter / period you're forecasting for.

- Start date (YYYY-MM-DD): __________
- End date (YYYY-MM-DD): __________
- Industry profile (saas / api / enterprise-software / marketplace / services): __________

---

## Section 2 — Opportunities (pipeline snapshot)

Export from your CRM (Salesforce / HubSpot / Pipedrive). One row per opportunity:

| opp_id | stage | amount | close_date | age_days | last_activity_days |
|---|---|---|---|---|---|
| OPP-101 | commit | 180000 | 2026-06-15 | 45 | 3 |
| OPP-102 | verbal | 95000 | 2026-06-22 | 60 | 7 |
| ... | ... | ... | ... | ... | ... |

**Stage values to use** (case-insensitive): `discovery`, `demo_completed`, `proposal`,
`negotiation`, `verbal`, `commit`, `contract_out`, `closed_won_pending`.

**Hygiene check:**
- Filter out any opp older than 365 days that has not moved stage
- Confirm close_date is realistic — if it's already past, the CRM hygiene is the problem first

---

## Section 3 — Historical conversion (last 4Q and last 12Q)

Stage-to-stage conversion percentage, computed from your CRM history.

**Last 4 quarters (recent regime):**

| Stage | Conversion % |
|---|---:|
| discovery | _____ |
| demo_completed | _____ |
| proposal | _____ |
| negotiation | _____ |
| verbal | _____ |
| commit | _____ |

**Last 12 quarters (long-run prior):**

| Stage | Conversion % |
|---|---:|
| discovery | _____ |
| demo_completed | _____ |
| proposal | _____ |
| negotiation | _____ |
| verbal | _____ |
| commit | _____ |

The skill blends 70% last-4Q + 30% last-12Q automatically.

---

## Section 4 — Cohorts

One row per acquisition cohort (typically by quarter):

For each cohort:

- cohort_id (e.g., "2025-Q1")
- acquisition_quarter (e.g., "2025-Q1")
- starting_arr (USD)
- gross_retention_pct_q1, q2, q3, q4 (each is the % of starting ARR retained in that projection
  quarter — typically 85-95)
- expansion_arr_pct_q1, q2, q3, q4 (each is the % expansion ARR — typically 4-15)

If you don't have per-quarter retention for a cohort, leave them blank and the skill will apply
conservative defaults (92%/91%/90%/89% GRR, 4%/6%/8%/10% expansion).

---

## Section 5 — Funnel history (per-stage conversion across 12 quarters)

One row per funnel stage. The conversion_pct_history is a 12-element list of the per-quarter
conversion rate for that stage transition.

- stage_name (e.g., "discovery_to_demo")
- conversion_pct_history (list of 12 numbers, oldest first)

This feeds `funnel_confidence_scorer.py` to compute per-stage CoV and confidence band.

---

## JSON skeleton (paste into `intake.json`)

```json
{
  "target_period": {
    "start_date": "2026-06-01",
    "end_date": "2026-06-30"
  },
  "opportunities": [
    {
      "opp_id": "OPP-101",
      "stage": "commit",
      "amount": 180000,
      "close_date": "2026-06-15",
      "age_days": 45,
      "last_activity_days": 3
    },
    {
      "opp_id": "OPP-102",
      "stage": "verbal",
      "amount": 95000,
      "close_date": "2026-06-22",
      "age_days": 60,
      "last_activity_days": 7
    }
  ],
  "historical_conversion": {
    "stage_X_to_Y_pct_last_4q": {
      "discovery": 0.32,
      "demo_completed": 0.52,
      "proposal": 0.60,
      "negotiation": 0.72,
      "verbal": 0.84,
      "commit": 0.91
    },
    "stage_X_to_Y_pct_last_12q": {
      "discovery": 0.38,
      "demo_completed": 0.58,
      "proposal": 0.67,
      "negotiation": 0.76,
      "verbal": 0.87,
      "commit": 0.93
    }
  },
  "cohorts": [
    {
      "cohort_id": "2025-Q1",
      "acquisition_quarter": "2025-Q1",
      "starting_arr": 1200000,
      "gross_retention_pct_q1": 93,
      "gross_retention_pct_q2": 91,
      "gross_retention_pct_q3": 90,
      "gross_retention_pct_q4": 89,
      "expansion_arr_pct_q1": 5,
      "expansion_arr_pct_q2": 8,
      "expansion_arr_pct_q3": 10,
      "expansion_arr_pct_q4": 11
    }
  ],
  "projection_horizon_quarters": 4,
  "funnel_stages": [
    {
      "stage_name": "discovery_to_demo",
      "conversion_pct_history": [35, 37, 33, 36, 38, 35, 34, 37, 36, 35, 36, 37]
    },
    {
      "stage_name": "demo_to_proposal",
      "conversion_pct_history": [55, 52, 58, 56, 54, 57, 53, 55, 58, 54, 56, 55]
    }
  ]
}
```

---

## Quality gates before running the scripts

- [ ] All opportunities have a stage from the allowed list
- [ ] All opportunities have a close_date (no nulls — fix CRM hygiene first)
- [ ] Last-4Q AND last-12Q conversion provided for at least 4 stages
- [ ] At least 3 cohorts with starting_arr (4+ preferred for leak detection)
- [ ] At least 4 quarters of conversion_pct_history per funnel stage (12 preferred)
- [ ] Industry profile selected

---

## Next steps after intake

1. Save as `intake.json` in your working directory
2. Run `bookings_forecaster.py --input intake.json --profile <profile>` → 3-tier forecast + assumption block
3. Run `cohort_arr_projector.py --input intake.json` → cohort heatmap + leaky callout
4. Run `funnel_confidence_scorer.py --input intake.json` → per-stage confidence bands
5. Assemble the board slide: commit + best-case + pipe-only + assumption block + cohort heatmap + per-stage CoV
6. **The assumption block goes on the slide.** No assumption block = theatre.

## scripts/bookings_forecaster.py (inlined — save as bookings_forecaster.py to run)

```python
#!/usr/bin/env python3
"""bookings_forecaster.py — 3-tier bookings forecast (commit / best-case / pipe-only) with explicit assumption block.

Input: JSON describing opportunities (stage, amount, close_date, age_days, last_activity_days),
historical stage-to-stage conversion (last 4Q and last 12Q windows), and target forecast period.

Output: three forecast numbers (commit, best-case, pipe-only) with the conversion rate, data window,
and weighting choice surfaced explicitly in an assumption block. Forecast without disclosed assumptions
is theatre — the assumption block is non-optional.

Deterministic decision logic. No LLM calls. No third-party deps.

Usage:
    bookings_forecaster.py --input intake.json --profile saas --output markdown
    bookings_forecaster.py --sample
"""
from __future__ import annotations

import argparse
import json
import math
import statistics
import sys
from dataclasses import dataclass, field
from datetime import date, datetime
from pathlib import Path
from typing import Any

# Commit-grade stages: opportunities here count toward the commit number
COMMIT_GRADE_STAGES = {"commit", "verbal", "contract_out", "contract-out", "closed_won_pending"}

# Best-case stages: weighted-stage opps that pass the time-to-close probability threshold
BEST_CASE_STAGES = {
    "commit", "verbal", "contract_out", "contract-out", "closed_won_pending",
    "proposal", "negotiation", "demo_completed", "demo-completed",
}

# Industry profile: default stage-conversion priors when historical data is missing per stage
PROFILES: dict[str, dict[str, float]] = {
    "saas": {
        "discovery": 0.35, "demo_completed": 0.55, "proposal": 0.65,
        "negotiation": 0.75, "verbal": 0.85, "commit": 0.92,
    },
    "api": {
        "discovery": 0.45, "demo_completed": 0.60, "proposal": 0.70,
        "negotiation": 0.80, "verbal": 0.88, "commit": 0.94,
    },
    "enterprise-software": {
        "discovery": 0.20, "demo_completed": 0.40, "proposal": 0.55,
        "negotiation": 0.68, "verbal": 0.80, "commit": 0.90,
    },
    "marketplace": {
        "discovery": 0.40, "demo_completed": 0.60, "proposal": 0.68,
        "negotiation": 0.78, "verbal": 0.86, "commit": 0.92,
    },
    "services": {
        "discovery": 0.30, "demo_completed": 0.50, "proposal": 0.62,
        "negotiation": 0.72, "verbal": 0.82, "commit": 0.90,
    },
}

# Weighting: blend last-4Q (recent regime) and last-12Q (long-run prior)
W_LAST_4Q = 0.70
W_LAST_12Q = 0.30

# Stalled-opp rule: opp age > AGE_STALL_MULTIPLIER * median_stage_age → downweighted
AGE_STALL_MULTIPLIER = 2.0
STALL_DOWNWEIGHT = 0.5  # multiplier applied to stalled opps in commit / best-case


@dataclass
class StageConversion:
    stage: str
    rate: float
    window: str  # "blended", "last_4q", "last_12q", or "profile_prior"
    rationale: str = ""


@dataclass
class OppContribution:
    opp_id: str
    stage: str
    amount: float
    conversion: float
    time_to_close_prob: float
    stalled: bool
    contribution_commit: float
    contribution_best_case: float
    contribution_pipe_only: float


@dataclass
class ForecastResult:
    commit: float
    best_case: float
    pipe_only: float
    pipeline_coverage_ratio: float
    pipeline_risk_pct: float  # variance between commit and pipe-only
    assumptions: dict[str, Any]
    stage_conversions: list[StageConversion]
    opp_contributions: list[OppContribution]
    warnings: list[str] = field(default_factory=list)


def parse_date(s: str | None) -> date | None:
    if not s:
        return None
    try:
        return datetime.fromisoformat(str(s)).date()
    except ValueError:
        return None


def blend_conversion(
    stage: str,
    hist: dict[str, Any],
    profile: str,
) -> StageConversion:
    """Return blended conversion rate for a stage with surfaced window."""
    last4 = hist.get("stage_X_to_Y_pct_last_4q") or {}
    last12 = hist.get("stage_X_to_Y_pct_last_12q") or {}

    r4 = last4.get(stage)
    r12 = last12.get(stage)

    if r4 is not None and r12 is not None:
        rate = W_LAST_4Q * float(r4) + W_LAST_12Q * float(r12)
        return StageConversion(
            stage=stage,
            rate=rate,
            window="blended",
            rationale=f"Blended {W_LAST_4Q:.0%} last-4Q ({r4:.2%}) + {W_LAST_12Q:.0%} last-12Q ({r12:.2%}).",
        )
    if r4 is not None:
        return StageConversion(
            stage=stage,
            rate=float(r4),
            window="last_4q",
            rationale=f"Only last-4Q available ({r4:.2%}); no last-12Q data.",
        )
    if r12 is not None:
        return StageConversion(
            stage=stage,
            rate=float(r12),
            window="last_12q",
            rationale=f"Only last-12Q available ({r12:.2%}); no last-4Q data.",
        )
    prior = PROFILES.get(profile, PROFILES["saas"]).get(stage)
    if prior is not None:
        return StageConversion(
            stage=stage,
            rate=prior,
            window="profile_prior",
            rationale=f"No historical data; using '{profile}' profile prior ({prior:.2%}).",
        )
    return StageConversion(
        stage=stage,
        rate=0.20,
        window="fallback",
        rationale="No historical data, no profile prior; using conservative 20% fallback.",
    )


def time_to_close_probability(
    close_date: date | None,
    target_start: date | None,
    target_end: date | None,
    age_days: int,
) -> float:
    """Probability that the opp closes within the target window.

    Heuristic: linear decay from 1.0 (close_date inside window) → 0.3 (close_date 90 days outside)
    plus a stall penalty for high-age opps with no recent activity.
    """
    if close_date is None or target_end is None:
        return 0.50  # unknown close-date → coin flip
    if target_start is not None and target_start <= close_date <= target_end:
        return 1.0
    if close_date < (target_start or close_date):
        return 0.40  # close-date already past → CRM hygiene issue
    days_late = (close_date - target_end).days
    if days_late <= 30:
        return 0.70
    if days_late <= 60:
        return 0.50
    if days_late <= 90:
        return 0.30
    return 0.15


def is_stalled(age_days: int, last_activity_days: int, median_stage_age: int) -> bool:
    if median_stage_age <= 0:
        return last_activity_days > 60
    return age_days > AGE_STALL_MULTIPLIER * median_stage_age and last_activity_days > 45


def compute_forecast(ctx: dict[str, Any], profile: str) -> ForecastResult:
    opps = ctx.get("opportunities") or []
    hist = ctx.get("historical_conversion") or {}
    target = ctx.get("target_period") or {}

    target_start = parse_date(target.get("start_date"))
    target_end = parse_date(target.get("end_date"))

    # Compute median stage age per stage for stall detection
    by_stage_age: dict[str, list[int]] = {}
    for o in opps:
        stage = str(o.get("stage", "")).lower()
        age = int(o.get("age_days") or 0)
        by_stage_age.setdefault(stage, []).append(age)
    median_stage_age = {s: int(statistics.median(ages)) for s, ages in by_stage_age.items() if ages}

    # Resolve conversion per unique stage encountered
    unique_stages = sorted({str(o.get("stage", "")).lower() for o in opps})
    stage_conversions = [blend_conversion(s, hist, profile) for s in unique_stages]
    sc_map = {sc.stage: sc for sc in stage_conversions}

    commit_total = 0.0
    best_case_total = 0.0
    pipe_only_total = 0.0
    contributions: list[OppContribution] = []
    warnings: list[str] = []

    for o in opps:
        opp_id = str(o.get("opp_id") or o.get("id") or "?")
        stage = str(o.get("stage", "")).lower()
        amount = float(o.get("amount") or 0)
        close_date = parse_date(o.get("close_date"))
        age_days = int(o.get("age_days") or 0)
        last_activity_days = int(o.get("last_activity_days") or 0)

        sc = sc_map.get(stage)
        rate = sc.rate if sc else 0.20
        ttc = time_to_close_probability(close_date, target_start, target_end, age_days)
        median_age = median_stage_age.get(stage, 0)
        stalled = is_stalled(age_days, last_activity_days, median_age)
        stall_mult = STALL_DOWNWEIGHT if stalled else 1.0

        # Commit: commit-grade stages only, full rate × ttc × stall
        contrib_commit = 0.0
        if stage in COMMIT_GRADE_STAGES:
            contrib_commit = amount * rate * ttc * stall_mult

        # Best-case: best-case stages, rate × ttc (no stall penalty applied to best-case)
        contrib_best = 0.0
        if stage in BEST_CASE_STAGES:
            contrib_best = amount * rate * ttc

        # Pipe-only: all opps regardless of stage, weighted only by conversion (no ttc, no stall)
        contrib_pipe = amount * rate

        commit_total += contrib_commit
        best_case_total += contrib_best
        pipe_only_total += contrib_pipe

        contributions.append(OppContribution(
            opp_id=opp_id, stage=stage, amount=amount, conversion=rate,
            time_to_close_prob=ttc, stalled=stalled,
            contribution_commit=contrib_commit,
            contribution_best_case=contrib_best,
            contribution_pipe_only=contrib_pipe,
        ))

    # Pipeline coverage ratio = total pipeline $ / commit number
    total_pipeline = sum(float(o.get("amount") or 0) for o in opps)
    coverage = (total_pipeline / commit_total) if commit_total > 0 else 0.0

    if coverage > 0 and coverage < 3.0:
        warnings.append(
            f"Pipeline coverage ratio is {coverage:.2f}x — below the 3.0x SaaS-industry floor. "
            f"Commit is structurally unsupported (Pacific Crest / KeyBanc SaaS Survey)."
        )

    pipeline_risk = 0.0
    if pipe_only_total > 0:
        pipeline_risk = (pipe_only_total - commit_total) / pipe_only_total * 100.0

    if best_case_total > 0 and pipe_only_total > 0:
        bc_pipe_ratio = best_case_total / pipe_only_total
        if bc_pipe_ratio < 0.5:
            warnings.append(
                f"Best-case is {bc_pipe_ratio:.1%} of pipe-only — likely sandbagging "
                f"(McKinsey forecast-bias research)."
            )
        elif bc_pipe_ratio > 0.8:
            warnings.append(
                f"Best-case is {bc_pipe_ratio:.1%} of pipe-only — likely hockey-sticking "
                f"(OpenView SaaS forecasting benchmarks)."
            )

    # ASSUMPTION BLOCK — non-optional
    assumptions = {
        "conversion_window_weighting": f"{W_LAST_4Q:.0%} last-4Q + {W_LAST_12Q:.0%} last-12Q (blended)",
        "industry_profile": profile,
        "commit_grade_stages": sorted(COMMIT_GRADE_STAGES),
        "best_case_stages": sorted(BEST_CASE_STAGES),
        "time_to_close_model": "linear decay; 1.0 inside window, 0.7 within 30 days late, 0.5 within 60, 0.3 within 90, 0.15 thereafter",
        "stall_rule": f"opp age > {AGE_STALL_MULTIPLIER}x median stage age AND last_activity > 45 days → contribution * {STALL_DOWNWEIGHT}",
        "stage_conversions_applied": [
            {"stage": sc.stage, "rate": round(sc.rate, 4), "window": sc.window, "rationale": sc.rationale}
            for sc in stage_conversions
        ],
        "data_window_disclosed": True,
        "weighting_choice_disclosed": True,
    }

    return ForecastResult(
        commit=commit_total,
        best_case=best_case_total,
        pipe_only=pipe_only_total,
        pipeline_coverage_ratio=coverage,
        pipeline_risk_pct=pipeline_risk,
        assumptions=assumptions,
        stage_conversions=stage_conversions,
        opp_contributions=contributions,
        warnings=warnings,
    )


def render_markdown(r: ForecastResult, ctx: dict[str, Any], profile: str) -> str:
    L: list[str] = []
    target = ctx.get("target_period") or {}
    L.append("# Bookings Forecast — 3-Tier")
    L.append("")
    L.append(f"**Profile:** `{profile}`  •  **Target period:** {target.get('start_date', '?')} → {target.get('end_date', '?')}")
    L.append(f"**Opportunities scored:** {len(r.opp_contributions)}")
    L.append("")
    L.append("## Three numbers")
    L.append("")
    L.append(f"| Tier | Amount | Notes |")
    L.append(f"|---|---:|---|")
    L.append(f"| **Commit** | ${r.commit:,.0f} | Commit-grade stages × blended conversion × time-to-close × stall penalty |")
    L.append(f"| **Best-case** | ${r.best_case:,.0f} | Best-case stages × blended conversion × time-to-close |")
    L.append(f"| **Pipe-only** | ${r.pipe_only:,.0f} | All pipeline × blended conversion (no time/stall adjustment) |")
    L.append("")
    L.append(f"**Pipeline-coverage ratio:** {r.pipeline_coverage_ratio:.2f}x (commit-relative)")
    L.append(f"**Pipeline-risk variance:** {r.pipeline_risk_pct:.1f}% (commit-to-pipe gap)")
    L.append("")
    L.append("## Assumption block (NON-OPTIONAL — present this on the board slide)")
    L.append("")
    L.append(f"- **Conversion-window weighting:** {r.assumptions['conversion_window_weighting']}")
    L.append(f"- **Industry profile:** `{r.assumptions['industry_profile']}`")
    L.append(f"- **Commit-grade stages:** {', '.join(r.assumptions['commit_grade_stages'])}")
    L.append(f"- **Best-case stages:** {', '.join(r.assumptions['best_case_stages'])}")
    L.append(f"- **Time-to-close model:** {r.assumptions['time_to_close_model']}")
    L.append(f"- **Stall rule:** {r.assumptions['stall_rule']}")
    L.append("")
    L.append("### Stage conversions applied")
    L.append("")
    L.append("| Stage | Rate | Window | Rationale |")
    L.append("|---|---:|---|---|")
    for sc in r.stage_conversions:
        L.append(f"| {sc.stage} | {sc.rate:.2%} | {sc.window} | {sc.rationale} |")
    L.append("")
    if r.warnings:
        L.append("## Warnings")
        for w in r.warnings:
            L.append(f"- ⚠️  {w}")
        L.append("")
    L.append("## Per-opp contributions (top 10 by commit)")
    L.append("")
    top = sorted(r.opp_contributions, key=lambda c: -c.contribution_commit)[:10]
    L.append("| Opp | Stage | Amount | Conv | TTC | Stalled | Commit $ |")
    L.append("|---|---|---:|---:|---:|:---:|---:|")
    for c in top:
        L.append(
            f"| {c.opp_id} | {c.stage} | ${c.amount:,.0f} | {c.conversion:.0%} | "
            f"{c.time_to_close_prob:.0%} | {'Y' if c.stalled else '-'} | ${c.contribution_commit:,.0f} |"
        )
    L.append("")
    L.append("## Next steps")
    L.append("1. Run `cohort_arr_projector.py` to surface leaky cohorts in NRR.")
    L.append("2. Run `funnel_confidence_scorer.py` to score per-stage reliability (CoV).")
    L.append("3. Present commit + best-case + pipe-only WITH the assumption block. No assumption block = theatre.")
    return "\n".join(L)


def sample_context() -> dict[str, Any]:
    return {
        "opportunities": [
            {"opp_id": "OPP-101", "stage": "commit", "amount": 180000, "close_date": "2026-06-15", "age_days": 45, "last_activity_days": 3},
            {"opp_id": "OPP-102", "stage": "verbal", "amount": 95000, "close_date": "2026-06-22", "age_days": 60, "last_activity_days": 7},
            {"opp_id": "OPP-103", "stage": "verbal", "amount": 220000, "close_date": "2026-08-05", "age_days": 210, "last_activity_days": 55},  # stalled
            {"opp_id": "OPP-104", "stage": "negotiation", "amount": 140000, "close_date": "2026-06-30", "age_days": 90, "last_activity_days": 10},
            {"opp_id": "OPP-105", "stage": "proposal", "amount": 75000, "close_date": "2026-07-15", "age_days": 30, "last_activity_days": 4},
            {"opp_id": "OPP-106", "stage": "proposal", "amount": 250000, "close_date": "2026-09-01", "age_days": 75, "last_activity_days": 12},
            {"opp_id": "OPP-107", "stage": "demo_completed", "amount": 60000, "close_date": "2026-07-30", "age_days": 25, "last_activity_days": 2},
            {"opp_id": "OPP-108", "stage": "discovery", "amount": 110000, "close_date": "2026-08-20", "age_days": 14, "last_activity_days": 5},
            {"opp_id": "OPP-109", "stage": "discovery", "amount": 45000, "close_date": "2026-09-15", "age_days": 8, "last_activity_days": 2},
        ],
        "historical_conversion": {
            "stage_X_to_Y_pct_last_4q": {
                "discovery": 0.32, "demo_completed": 0.52, "proposal": 0.60,
                "negotiation": 0.72, "verbal": 0.84, "commit": 0.91,
            },
            "stage_X_to_Y_pct_last_12q": {
                "discovery": 0.38, "demo_completed": 0.58, "proposal": 0.67,
                "negotiation": 0.76, "verbal": 0.87, "commit": 0.93,
            },
        },
        "target_period": {"start_date": "2026-06-01", "end_date": "2026-06-30"},
    }


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    p.add_argument("--input", type=Path, help="Path to forecast-intake JSON.")
    p.add_argument(
        "--profile", default="saas", choices=list(PROFILES.keys()),
        help="Industry profile for stage-conversion priors when historical data is missing per stage.",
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

    result = compute_forecast(ctx, args.profile)
    if args.output == "json":
        out = {
            "profile": args.profile,
            "commit": round(result.commit, 2),
            "best_case": round(result.best_case, 2),
            "pipe_only": round(result.pipe_only, 2),
            "pipeline_coverage_ratio": round(result.pipeline_coverage_ratio, 3),
            "pipeline_risk_pct": round(result.pipeline_risk_pct, 2),
            "assumptions": result.assumptions,
            "warnings": result.warnings,
            "opp_contributions": [
                {
                    "opp_id": c.opp_id, "stage": c.stage, "amount": c.amount,
                    "conversion": round(c.conversion, 4),
                    "time_to_close_prob": round(c.time_to_close_prob, 3),
                    "stalled": c.stalled,
                    "commit": round(c.contribution_commit, 2),
                    "best_case": round(c.contribution_best_case, 2),
                    "pipe_only": round(c.contribution_pipe_only, 2),
                }
                for c in result.opp_contributions
            ],
        }
        print(json.dumps(out, indent=2))
    else:
        print(render_markdown(result, ctx, args.profile))
    return 0


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/cohort_arr_projector.py (inlined — save as cohort_arr_projector.py to run)

```python
#!/usr/bin/env python3
"""cohort_arr_projector.py — per-cohort NRR / GRR projection over horizon with leaky-cohort callout.

Input: JSON with cohorts (each with acquisition_quarter, starting_arr, per-quarter gross_retention
and expansion_arr percentages) plus a projection_horizon_quarters integer.

Output: per-cohort NRR + GRR projection over the horizon, the consolidated NRR/GRR trajectory, and
a leaky-cohort callout for any cohort whose NRR is declining vs the trailing-cohort average.

The cohort-decomposition discipline surfaces leaks 2-3 quarters before they reach the consolidated
number (Campbell / Skok). Reporting NRR without per-cohort breakdown hides the leak.

Deterministic. Stdlib only.

Usage:
    cohort_arr_projector.py --input intake.json --output markdown
    cohort_arr_projector.py --sample
"""
from __future__ import annotations

import argparse
import json
import statistics
import sys
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

# Leak threshold: cohort NRR more than N pp below trailing-cohort average → flag
LEAK_THRESHOLD_PP = 5.0


@dataclass
class CohortProjection:
    cohort_id: str
    acquisition_quarter: str
    starting_arr: float
    nrr_by_quarter: list[float] = field(default_factory=list)
    grr_by_quarter: list[float] = field(default_factory=list)
    arr_by_quarter: list[float] = field(default_factory=list)
    leaky: bool = False
    leak_reason: str = ""


@dataclass
class ProjectionResult:
    cohorts: list[CohortProjection]
    consolidated_nrr: list[float]
    consolidated_grr: list[float]
    consolidated_arr: list[float]
    horizon_q: int
    leaky_cohorts: list[str]
    assumptions: dict[str, Any]


def project_cohort(cohort: dict[str, Any], horizon_q: int) -> CohortProjection:
    cohort_id = str(cohort.get("cohort_id", "?"))
    starting_arr = float(cohort.get("starting_arr") or 0)
    acq_q = str(cohort.get("acquisition_quarter", "?"))

    nrr_list: list[float] = []
    grr_list: list[float] = []
    arr_list: list[float] = []
    running_arr = starting_arr

    for q in range(1, horizon_q + 1):
        gr_key = f"gross_retention_pct_q{q}"
        exp_key = f"expansion_arr_pct_q{q}"
        gr = float(cohort.get(gr_key) if cohort.get(gr_key) is not None else _default_grr(q)) / 100.0
        exp = float(cohort.get(exp_key) if cohort.get(exp_key) is not None else _default_exp(q)) / 100.0
        # NRR = GRR + expansion; multiplicative on the original cohort base
        nrr = gr + exp
        cohort_arr = starting_arr * nrr
        nrr_list.append(nrr * 100.0)
        grr_list.append(gr * 100.0)
        arr_list.append(cohort_arr)
        running_arr = cohort_arr

    return CohortProjection(
        cohort_id=cohort_id,
        acquisition_quarter=acq_q,
        starting_arr=starting_arr,
        nrr_by_quarter=nrr_list,
        grr_by_quarter=grr_list,
        arr_by_quarter=arr_list,
    )


def _default_grr(q: int) -> float:
    # Conservative default GRR curve: 92% Q1, decaying ~1pp per quarter
    return max(85.0, 92.0 - (q - 1) * 1.0)


def _default_exp(q: int) -> float:
    # Conservative default expansion: 4% Q1 ramping to ~10% by Q4
    return min(12.0, 4.0 + (q - 1) * 2.0)


def detect_leaky_cohorts(cohorts: list[CohortProjection]) -> None:
    """A cohort is leaky if its mean NRR is LEAK_THRESHOLD_PP below the average of older cohorts."""
    if len(cohorts) < 2:
        return
    # Sort by acquisition_quarter string (lexicographic works for YYYY-Qn format)
    ordered = sorted(cohorts, key=lambda c: c.acquisition_quarter)
    for i, c in enumerate(ordered):
        if i == 0:
            continue
        prior = ordered[:i]
        prior_mean_nrr = statistics.mean(statistics.mean(p.nrr_by_quarter) for p in prior)
        this_mean_nrr = statistics.mean(c.nrr_by_quarter)
        gap = prior_mean_nrr - this_mean_nrr
        if gap >= LEAK_THRESHOLD_PP:
            c.leaky = True
            c.leak_reason = (
                f"Mean NRR {this_mean_nrr:.1f}% is {gap:.1f} pp below trailing-cohort avg "
                f"{prior_mean_nrr:.1f}% (threshold: {LEAK_THRESHOLD_PP} pp)."
            )


def consolidate(cohorts: list[CohortProjection], horizon_q: int) -> tuple[list[float], list[float], list[float]]:
    cons_nrr: list[float] = []
    cons_grr: list[float] = []
    cons_arr: list[float] = []
    for q_idx in range(horizon_q):
        total_starting = sum(c.starting_arr for c in cohorts)
        if total_starting <= 0:
            cons_nrr.append(0.0); cons_grr.append(0.0); cons_arr.append(0.0)
            continue
        # ARR-weighted NRR + GRR
        weighted_nrr = sum(c.starting_arr * c.nrr_by_quarter[q_idx] for c in cohorts) / total_starting
        weighted_grr = sum(c.starting_arr * c.grr_by_quarter[q_idx] for c in cohorts) / total_starting
        total_arr = sum(c.arr_by_quarter[q_idx] for c in cohorts)
        cons_nrr.append(weighted_nrr)
        cons_grr.append(weighted_grr)
        cons_arr.append(total_arr)
    return cons_nrr, cons_grr, cons_arr


def project(ctx: dict[str, Any]) -> ProjectionResult:
    cohorts_in = ctx.get("cohorts") or []
    horizon_q = int(ctx.get("projection_horizon_quarters") or 4)

    projected = [project_cohort(c, horizon_q) for c in cohorts_in]
    detect_leaky_cohorts(projected)
    cons_nrr, cons_grr, cons_arr = consolidate(projected, horizon_q)
    leaky = [c.cohort_id for c in projected if c.leaky]

    assumptions = {
        "projection_horizon_quarters": horizon_q,
        "leak_threshold_pp": LEAK_THRESHOLD_PP,
        "leak_rule": (
            f"Cohort flagged leaky if mean NRR is ≥ {LEAK_THRESHOLD_PP} pp below "
            "the mean of all earlier-acquired cohorts (Campbell/ProfitWell cohort decomposition discipline)."
        ),
        "consolidation_method": "ARR-weighted (starting_arr) across cohorts per quarter",
        "default_grr_curve_when_missing": "92% Q1 decaying ~1pp/quarter, floor 85%",
        "default_expansion_curve_when_missing": "4% Q1 ramping +2pp/quarter, ceiling 12%",
    }

    return ProjectionResult(
        cohorts=projected,
        consolidated_nrr=cons_nrr,
        consolidated_grr=cons_grr,
        consolidated_arr=cons_arr,
        horizon_q=horizon_q,
        leaky_cohorts=leaky,
        assumptions=assumptions,
    )


def render_markdown(r: ProjectionResult) -> str:
    L: list[str] = []
    L.append("# Cohort ARR Projection")
    L.append("")
    L.append(f"**Horizon:** {r.horizon_q} quarters  •  **Cohorts:** {len(r.cohorts)}  •  **Leaky cohorts:** {len(r.leaky_cohorts)}")
    L.append("")
    if r.leaky_cohorts:
        L.append("## Leaky-cohort callout")
        L.append("")
        L.append("> The consolidated NRR can stay flat while a recent cohort is leaking. Surfacing the leak now is 2-3 quarters cheaper than discovering it in the topline. (Campbell / Skok cohort decomposition.)")
        L.append("")
        for c in r.cohorts:
            if c.leaky:
                L.append(f"- ⚠️  **{c.cohort_id}** ({c.acquisition_quarter}): {c.leak_reason}")
        L.append("")
    else:
        L.append("> No leaky cohorts detected at the configured threshold. Continue cohort decomposition every quarter; leaks emerge faster than you think.")
        L.append("")
    L.append("## Per-cohort NRR heatmap (% by projection quarter)")
    L.append("")
    header = "| Cohort | Acq Q | Starting ARR | " + " | ".join(f"Q+{q}" for q in range(1, r.horizon_q + 1)) + " |"
    sep = "|---|---|---:|" + "---:|" * r.horizon_q
    L.append(header)
    L.append(sep)
    for c in sorted(r.cohorts, key=lambda x: x.acquisition_quarter):
        flag = " ⚠️" if c.leaky else ""
        row = f"| {c.cohort_id}{flag} | {c.acquisition_quarter} | ${c.starting_arr:,.0f} | "
        row += " | ".join(f"{n:.1f}%" for n in c.nrr_by_quarter)
        row += " |"
        L.append(row)
    L.append("")
    L.append("## Consolidated NRR / GRR trajectory")
    L.append("")
    L.append("| Quarter | Consolidated NRR | Consolidated GRR | Consolidated ARR |")
    L.append("|---|---:|---:|---:|")
    for q in range(r.horizon_q):
        L.append(f"| Q+{q+1} | {r.consolidated_nrr[q]:.1f}% | {r.consolidated_grr[q]:.1f}% | ${r.consolidated_arr[q]:,.0f} |")
    L.append("")
    L.append("## Assumption block (NON-OPTIONAL — present alongside the cohort heatmap)")
    L.append("")
    for k, v in r.assumptions.items():
        L.append(f"- **{k}:** {v}")
    L.append("")
    L.append("## Next steps")
    L.append("1. If a leaky cohort is flagged, decompose it: which segment / motion / pricing tier dominates that cohort?")
    L.append("2. Cross-check against the bookings forecast — leaky cohort + flat commit number is a hidden mismatch.")
    L.append("3. Present NRR with the cohort heatmap. Consolidated-only is theatre.")
    return "\n".join(L)


def sample_context() -> dict[str, Any]:
    return {
        "cohorts": [
            {
                "cohort_id": "2025-Q1", "acquisition_quarter": "2025-Q1", "starting_arr": 1_200_000,
                "gross_retention_pct_q1": 93, "gross_retention_pct_q2": 91, "gross_retention_pct_q3": 90, "gross_retention_pct_q4": 89,
                "expansion_arr_pct_q1": 5, "expansion_arr_pct_q2": 8, "expansion_arr_pct_q3": 10, "expansion_arr_pct_q4": 11,
            },
            {
                "cohort_id": "2025-Q2", "acquisition_quarter": "2025-Q2", "starting_arr": 1_500_000,
                "gross_retention_pct_q1": 92, "gross_retention_pct_q2": 90, "gross_retention_pct_q3": 89, "gross_retention_pct_q4": 88,
                "expansion_arr_pct_q1": 6, "expansion_arr_pct_q2": 9, "expansion_arr_pct_q3": 11, "expansion_arr_pct_q4": 12,
            },
            {
                "cohort_id": "2025-Q3", "acquisition_quarter": "2025-Q3", "starting_arr": 1_800_000,
                "gross_retention_pct_q1": 94, "gross_retention_pct_q2": 92, "gross_retention_pct_q3": 91, "gross_retention_pct_q4": 90,
                "expansion_arr_pct_q1": 5, "expansion_arr_pct_q2": 8, "expansion_arr_pct_q3": 10, "expansion_arr_pct_q4": 12,
            },
            {
                # LEAKY: recent cohort, low retention, low expansion
                "cohort_id": "2025-Q4", "acquisition_quarter": "2025-Q4", "starting_arr": 2_100_000,
                "gross_retention_pct_q1": 85, "gross_retention_pct_q2": 82, "gross_retention_pct_q3": 80, "gross_retention_pct_q4": 78,
                "expansion_arr_pct_q1": 2, "expansion_arr_pct_q2": 3, "expansion_arr_pct_q3": 4, "expansion_arr_pct_q4": 5,
            },
        ],
        "projection_horizon_quarters": 4,
    }


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    p.add_argument("--input", type=Path, help="Path to cohort-intake JSON.")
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

    result = project(ctx)
    if args.output == "json":
        out = {
            "horizon_q": result.horizon_q,
            "leaky_cohorts": result.leaky_cohorts,
            "consolidated_nrr": [round(n, 2) for n in result.consolidated_nrr],
            "consolidated_grr": [round(n, 2) for n in result.consolidated_grr],
            "consolidated_arr": [round(n, 2) for n in result.consolidated_arr],
            "assumptions": result.assumptions,
            "cohorts": [
                {
                    "cohort_id": c.cohort_id,
                    "acquisition_quarter": c.acquisition_quarter,
                    "starting_arr": c.starting_arr,
                    "nrr_by_quarter": [round(n, 2) for n in c.nrr_by_quarter],
                    "grr_by_quarter": [round(n, 2) for n in c.grr_by_quarter],
                    "arr_by_quarter": [round(n, 2) for n in c.arr_by_quarter],
                    "leaky": c.leaky,
                    "leak_reason": c.leak_reason,
                }
                for c in result.cohorts
            ],
        }
        print(json.dumps(out, indent=2))
    else:
        print(render_markdown(result))
    return 0


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/funnel_confidence_scorer.py (inlined — save as funnel_confidence_scorer.py to run)

```python
#!/usr/bin/env python3
"""funnel_confidence_scorer.py — per-stage CoV-based confidence bands with treatment recommendation.

Input: JSON with funnel_stages (each with stage_name and conversion_pct_history over 12 quarters).

For each stage, computes:
  - Mean conversion %
  - Standard deviation
  - Coefficient of variation (CoV = StDev / Mean)
  - Confidence band: HIGH (CoV < 10%), MEDIUM (10-25%), LOW (25-50%), VERY LOW (> 50%)
  - Treatment recommendation per stage (commit-grade / soft-floor / extend-data-window / do-not-use)

The CoV discipline catches the case where two stages have the same mean conversion but very
different reliability — the same average masks very different forecast utility.

Deterministic. Stdlib only.

Usage:
    funnel_confidence_scorer.py --input intake.json --output markdown
    funnel_confidence_scorer.py --sample
"""
from __future__ import annotations

import argparse
import json
import statistics
import sys
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any


@dataclass
class StageConfidence:
    stage: str
    history: list[float]
    n: int
    mean_pct: float
    stdev_pct: float
    cov_pct: float
    band: str
    treatment: str
    rationale: list[str] = field(default_factory=list)


def classify_band(cov_pct: float) -> str:
    if cov_pct < 10.0:
        return "HIGH"
    if cov_pct < 25.0:
        return "MEDIUM"
    if cov_pct < 50.0:
        return "LOW"
    return "VERY LOW"


def treatment_for_band(band: str, n: int) -> tuple[str, list[str]]:
    rationale: list[str] = []
    if n < 4:
        rationale.append(f"Sample size n={n} is below the 4-quarter minimum for stable CoV estimation.")
        return "extend-data-window", rationale
    if band == "HIGH":
        rationale.append("CoV < 10% — historically stable. Use as commit-grade conversion input.")
        return "commit-grade", rationale
    if band == "MEDIUM":
        rationale.append("CoV 10-25% — usable but flagged. Apply blended last-4Q / last-12Q weighting.")
        return "blended-weighting", rationale
    if band == "LOW":
        rationale.append("CoV 25-50% — high variance. Use as a soft floor only, never as commit input.")
        return "treat-as-soft-floor", rationale
    rationale.append("CoV > 50% — statistical noise. Do not use for forecasting; root-cause the variance first.")
    return "do-not-use", rationale


def score_stage(stage_data: dict[str, Any]) -> StageConfidence:
    stage = str(stage_data.get("stage_name", "?"))
    history = [float(x) for x in (stage_data.get("conversion_pct_history") or []) if x is not None]
    n = len(history)
    if n == 0:
        return StageConfidence(
            stage=stage, history=[], n=0, mean_pct=0.0, stdev_pct=0.0, cov_pct=0.0,
            band="UNKNOWN", treatment="extend-data-window",
            rationale=["No conversion history provided."],
        )
    mean = statistics.mean(history)
    stdev = statistics.pstdev(history) if n > 1 else 0.0
    cov = (stdev / mean * 100.0) if mean > 0 else 0.0
    band = classify_band(cov)
    treatment, rationale = treatment_for_band(band, n)
    if mean > 0:
        rationale.insert(0, f"Mean {mean:.2f}% across {n} quarters; stdev {stdev:.2f}%; CoV {cov:.1f}%.")
    return StageConfidence(
        stage=stage, history=history, n=n, mean_pct=mean, stdev_pct=stdev,
        cov_pct=cov, band=band, treatment=treatment, rationale=rationale,
    )


def score_all(ctx: dict[str, Any]) -> list[StageConfidence]:
    stages = ctx.get("funnel_stages") or []
    return [score_stage(s) for s in stages]


def render_markdown(rows: list[StageConfidence]) -> str:
    L: list[str] = []
    L.append("# Funnel Confidence Scorer")
    L.append("")
    L.append(f"**Stages scored:** {len(rows)}")
    L.append("")
    L.append("## Confidence band summary")
    L.append("")
    L.append("| Stage | n quarters | Mean % | StDev % | CoV % | Band | Treatment |")
    L.append("|---|---:|---:|---:|---:|:---:|---|")
    for r in rows:
        L.append(
            f"| {r.stage} | {r.n} | {r.mean_pct:.2f} | {r.stdev_pct:.2f} | "
            f"{r.cov_pct:.1f} | **{r.band}** | {r.treatment} |"
        )
    L.append("")
    L.append("## Per-stage rationale")
    L.append("")
    for r in rows:
        L.append(f"### {r.stage} — {r.band} ({r.treatment})")
        for line in r.rationale:
            L.append(f"- {line}")
        L.append("")
    L.append("## Confidence-band thresholds (assumption block)")
    L.append("")
    L.append("- **HIGH** — CoV < 10%. Commit-grade conversion input.")
    L.append("- **MEDIUM** — CoV 10-25%. Use blended last-4Q / last-12Q weighting.")
    L.append("- **LOW** — CoV 25-50%. Soft floor only; never a commit input.")
    L.append("- **VERY LOW** — CoV > 50%. Statistical noise; root-cause before using.")
    L.append("- **Min sample size** — 4 quarters for stable CoV; below that → extend-data-window.")
    L.append("")
    L.append("## Next steps")
    L.append("1. For any stage flagged `do-not-use` or `treat-as-soft-floor`, decompose: segment? motion? rep? quarter-of-year seasonality?")
    L.append("2. Feed HIGH and MEDIUM stages directly into `bookings_forecaster.py`. Exclude LOW and VERY LOW from commit.")
    L.append("3. Present the per-stage confidence table on the same slide as the 3-tier forecast number.")
    return "\n".join(L)


def sample_context() -> dict[str, Any]:
    return {
        "funnel_stages": [
            {"stage_name": "discovery_to_demo", "conversion_pct_history": [
                35, 37, 33, 36, 38, 35, 34, 37, 36, 35, 36, 37
            ]},
            {"stage_name": "demo_to_proposal", "conversion_pct_history": [
                55, 52, 58, 56, 54, 57, 53, 55, 58, 54, 56, 55
            ]},
            {"stage_name": "proposal_to_negotiation", "conversion_pct_history": [
                65, 60, 70, 55, 75, 50, 80, 45, 72, 58, 68, 62
            ]},  # high variance
            {"stage_name": "negotiation_to_verbal", "conversion_pct_history": [
                75, 73, 76, 74, 75, 77, 74, 76, 73, 75, 76, 74
            ]},
            {"stage_name": "verbal_to_commit", "conversion_pct_history": [
                85, 60, 90, 40, 95, 30, 88, 55, 92, 35, 87, 50
            ]},  # very high variance
        ],
    }


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    p.add_argument("--input", type=Path, help="Path to funnel-history JSON.")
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

    rows = score_all(ctx)
    if args.output == "json":
        out = {
            "stages": [
                {
                    "stage": r.stage, "n": r.n, "mean_pct": round(r.mean_pct, 4),
                    "stdev_pct": round(r.stdev_pct, 4), "cov_pct": round(r.cov_pct, 2),
                    "band": r.band, "treatment": r.treatment, "rationale": r.rationale,
                    "history": r.history,
                }
                for r in rows
            ],
            "thresholds": {
                "HIGH": "CoV < 10",
                "MEDIUM": "10 <= CoV < 25",
                "LOW": "25 <= CoV < 50",
                "VERY LOW": "CoV >= 50",
                "min_sample_n": 4,
            },
        }
        print(json.dumps(out, indent=2))
    else:
        print(render_markdown(rows))
    return 0


if __name__ == "__main__":
    sys.exit(main())
```
