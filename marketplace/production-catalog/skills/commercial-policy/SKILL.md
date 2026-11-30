---
name: commercial-policy
description: "Use when writing or revising discount rules: discount matrix, approver thresholds, exception flows and the deal framework sales works under. Builds the matrix with discount_matrix_builder.py, routes exceptions with exception_router.py and checks the policy with policy_linter.py."
license: MIT
metadata:
  version: 2.8.0
  author: claude-code-skills
  tags: [commercial, discount-policy, discount-matrix, exception-flow, governance, deal-framework, commercial-discipline]
  compatible_tools: [claude-code, codex-cli, cursor, antigravity, opencode, gemini-cli]
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined further down as a section with the same name — read that section when the text says to read the file. Nothing was removed; only the file references were rewritten to point at the sections. To run a command that names an inlined file, save that section to the same relative path first.

Inlined files:
- `references/discount_governance_canon.md`
- `references/policy_anti_patterns.md`
- `references/policy_design_canon.md`
- `assets/policy_design_template.md`
- `scripts/discount_matrix_builder.py`
- `scripts/exception_router.py`
- `scripts/policy_linter.py`

Save the scripts together in one folder before running them.

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.



References to other skills (paths starting with `../` or naming another skill) are left as written; they resolve to that skill's own staged file in the catalog.


# commercial-policy

## Purpose

Design the **rules of engagement** that govern discounting off list price — the artifact that Deal Desk and AEs operate under. Three deterministic tools:

1. the `scripts/discount_matrix_builder.py` section below — builds a 4-dimensional matrix (ARR band × term length × payment terms × strategic value tier), each cell carrying an approved discount band backed by current win-rate + NRR data, plus an approver tier (AE / Manager / Director / VP / CFO).
2. the `scripts/exception_router.py` section below — when an asks-for-discount lands outside the matrix, routes it through the named approver chain, attaches required compensating commitments (multi-year prepay + named expansion path + reference commitment + MSA tightening), produces machine-readable audit-trail metadata, and flags precedent risk if 3+ similar exceptions have landed in the trailing quarter.
3. the `scripts/policy_linter.py` section below — lints the matrix for governance defects: approver inversion, band inversion, margin-floor violation, coverage gaps, cliff edges, undefined strategic tiers, inconsistent margin floors, thin data backing.

The output is the **policy itself** (matrix + exception flow + lint report), not a per-deal application of it.

## When to use

- A new Head of Commercial or Head of Deal Desk is writing the company's first formal commercial policy
- The existing matrix is older than 6 months and discount drift is showing in margin reviews
- Reps are citing "Maria approved 28% on Acme last quarter" as precedent and you need to break the precedent loop
- Q-over-Q exception count is rising and you suspect the matrix bands are mispriced
- CFO has tightened the margin floor and the matrix needs to be rebuilt against the new constraint
- A board / exec is asking "why do we discount this much?" and you need a data-backed defensible policy

**Do NOT use this skill to:**
- Approve a specific deal — that's `commercial/skills/deal-desk`
- Set the pricing model + list price — that's `commercial/skills/pricing-strategist`
- Author a proposal / SOW / MSA prose — that's `business-growth/contract-and-proposal-writer`
- Make the strategic "when do we hire a VP Sales" call — that's `c-level-advisor/cro-advisor`

## Workflow

1. **Audit current discount distribution.** Pull the last 4 quarters of closed-won + closed-lost deals from CRM. Fill the `assets/policy_design_template.md` section below (~20 minutes). Capture: `arr`, `discount_pct`, `term_months`, `payment_terms_days`, `strategic_value`, `win_lost`, `nrr_12mo` per deal.

2. **Design the data-backed matrix.** Run `scripts/discount_matrix_builder.py --input policy_intake.json --profile {saas|enterprise-software|api|marketplace|services}`. Output is a 4-dimensional matrix with approved discount band + approver tier + margin floor + observed win-rate + observed NRR per cell. Cells with `n < 5` observed deals are flagged `THIN`.

3. **Design the exception flow.** Run `scripts/exception_router.py --sample` to see the structure. For each severity band of exception (0-5 pts over, 5-10, 10-20, 20+), the router enforces required compensating commitments. Codify the flow in your policy doc; the router becomes the operational implementation.

4. **Lint the matrix.** Run `scripts/policy_linter.py --input matrix.json`. Get a ranked findings report — BLOCKER / MAJOR / MINOR — across 10 lint rules. Resolve every BLOCKER before publishing the matrix to AEs.

5. **Publish + quarterly review.** Publish the matrix as a versioned artifact. Re-run the builder and the linter every quarter against the new 4-quarter rolling deal corpus. Cells where observed NRR < `target_nrr` are flagged for review.

## Scripts

| Script | Purpose | Industry profiles |
|---|---|---|
| the `scripts/discount_matrix_builder.py` section below | 4-dim data-backed matrix with approver tiers + margin floors | saas, enterprise-software, api, marketplace, services |
| the `scripts/exception_router.py` section below | Routes exception requests with compensating commitments + audit trail | n/a (matrix-driven) |
| the `scripts/policy_linter.py` section below | 10-rule lint pass over the matrix | n/a (deterministic across profiles) |

All three: stdlib-only, `--help`, `--sample`, `--input <json>`, `--output {markdown,json}`.

## References

- the `references/discount_governance_canon.md` section below — Discount governance evidence base: OpenView Partners benchmarks, David Skok (For Entrepreneurs) discount math, Tomasz Tunguz on discount distribution, Bessemer State of the Cloud, KeyBanc Capital Markets SaaS Survey, Bridge Group AE-compensation research, RevOps Co-op playbooks, Forrester deal-desk research. 8 sources.
- the `references/policy_design_canon.md` section below — Policy-as-artifact design: SaaStr (Jason Lemkin), Winning by Design (Jacco van der Kooij) on commercial discipline, Forrester deal-desk maturity research, MIT Sloan on incentive-system gaming, McKinsey on commercial-policy effectiveness, Bain *Pricing Power*, Salesforce CPQ implementation guides. 7 sources.
- the `references/policy_anti_patterns.md` section below — 8 named anti-patterns with sourced studies + countermeasures + lint-rule mapping: precedent-sets-policy, no-data-backing, no-compensating-commitments, approver/margin misalignment, no audit trail, cliff edges, undefined "strategic value", no quarterly review. 8 sources.

## Assumptions

- The skill assumes the **pricing model and list price already exist** (set via `commercial/skills/pricing-strategist`). Commercial-policy governs **discounts off list** — it does not set list.
- The CFO owns the `min_margin_pct` constraint (margin floor). The CRO / Head of Deal Desk owns the `max_discount_pct_without_exception` constraint (band cap). The skill keeps these inputs separate by design (per Bain *Pricing Power* — mixing accountability is the most common cause of policy drift).
- Industry profiles bake in *customary* band widths. Companies with idiosyncratic economics should pass overrides via the input JSON.
- The matrix is data-backed but **not data-driven**: the band is set by the constraints + profile; observed data is annotation that tells you whether the cell is performing. If observed NRR < target, that's a signal to **review the band**, not to keep discounting deeper.
- "Strategic value" tiers (`logo`, `expansion`, `lighthouse`) are useful only if defined with concrete tests. The lint rule L06 enforces this.
- This is a policy-design skill, not a deal-approval skill. It never says "approve" — it produces the matrix + exception flow that **deal-desk** then applies.

## Anti-patterns

- **Setting discount bands without data backing.** "VP Sales argued for it in a Slack thread" is not data backing. If you can't show win-rate and NRR for the band, the band is rhetoric. (Caught by `data_backing` per cell + lint L08.)
- **Letting precedent set policy.** "Maria approved 28% on Acme last quarter" is not a band — it's an exception that didn't break the policy. the `scripts/exception_router.py` section below flags 3+ similar exceptions as a signal that **the matrix is wrong**, not the deal. (Anti-pattern AP-1.)
- **Approving exceptions without compensating commitments.** Discount-for-nothing is a leak (Winning by Design). Every exception severity band requires non-negotiable commitments. (`exception_router.COMPENSATING_LIBRARY`.)
- **Cliff edges at round-number ARR thresholds.** A hard $100K threshold produces deal-size gaming within 2 quarters (MIT Sloan agency theory). Smooth the gradient. (Lint L05.)
- **"Strategic value" as an undefined catch-all.** If "strategic" is undefined, within a quarter 60% of deals will be flagged strategic and the matrix is dead. Define with concrete tests. (Lint L06.)
- **No quarterly review.** Markets shift; matrices unchanged for 12 months are mispriced. Re-run the builder and linter every quarter. (Anti-pattern AP-8.)
- **Mixing CFO and CRO accountabilities.** CFO owns the margin floor; CRO owns the band cap. Same accountable owner = predictable drift toward whatever they're compensated on (Bain *Pricing Power*).
- **Skipping the lint pass before publishing.** BLOCKER findings (approver inversion, margin-floor violation, inverted bands) make the policy unsignable. Lint is the gate, not the after-action review.

## Distinct from

| Sibling | Scope | Difference |
|---|---|---|
| `commercial/skills/deal-desk` | **Applies** the policy to one deal at a time | Commercial-policy **designs the policy itself**. Deal-desk consumes the matrix; commercial-policy produces it. |
| `commercial/skills/pricing-strategist` | Sets pricing **model** (per-seat / usage / value / tiered) + **list price** | Commercial-policy governs **discounts off list**. Pricing-strategist sets the menu; commercial-policy governs the menu's discount discipline. |
| `c-level-advisor/cro-advisor` | Strategic CRO judgment ("when do we hire VP Sales?", "is our motion product-led or sales-led?") | Strategic, not operational. Commercial-policy is the artifact CRO commissions; it isn't CRO judgment itself. |
| `c-level-advisor/cfo-advisor` | Margin floor + unit-economics judgment | The CFO supplies `min_margin_pct` to commercial-policy as an input. Commercial-policy **operationalizes** the CFO's constraint as per-cell margin floors. |
| `business-growth/contract-and-proposal-writer` | Authors proposal/SOW/MSA **prose** | Commercial-policy emits structured matrix + audit-trail JSON, not customer-facing prose. |

## Forcing-question library (Matt Pocock grill discipline)

Walked one at a time by `/cs-grill-commercial` or the Commercial orchestrator before the skill runs. Recommended answer + canon citation per question. Never bundled.

1. **"What's your observed discount distribution across the last 4 quarters — and is the median inside or outside your current matrix?"**
   Recommended: pull the corpus before designing any band. If the observed median is outside the matrix, the matrix is rhetoric.
   Canon: OpenView SaaS Benchmarks; RevOps Co-op playbooks. Anti-pattern AP-2.

2. **"What's the win-rate AND the 12-month NRR for deals at your current 'max discount' band?"**
   Recommended: both, not one. A band with high win-rate but low NRR is buying logos with leaky-bucket retention. Tunguz benchmarks: top-NRR-quartile companies discount 6 pts less than bottom quartile.
   Canon: Tomasz Tunguz; Bessemer State of the Cloud.

3. **"Who at the company owns the margin floor, AND who owns the discount-band cap — are those the same person?"**
   Recommended: CFO owns floor; CRO/Head of Deal Desk owns cap. Same owner = drift toward what they're compensated on.
   Canon: Bain *Pricing Power* — separation of accountability is the structural fix. Anti-pattern AP-4.

4. **"How is 'strategic value' defined in your current policy — with concrete tests, or with adjectives?"**
   Recommended: concrete tests. "Top-20 named account in 2026 target list" is a test; "important customer" is not.
   Canon: SaaStr (Lemkin); Forrester deal-desk research. Lint rule L06. Anti-pattern AP-7.

5. **"For exceptions above your matrix max, what compensating commitments are required — and are they in writing before the approver signs?"**
   Recommended: minimum multi-year prepay + named expansion path; deeper exceptions require reference commitment + MSA tightening + executive sponsor.
   Canon: Winning by Design (van der Kooij); McKinsey B2B pricing studies. Anti-pattern AP-3.

6. **"Has the same kind of exception been approved 3+ times in the trailing quarter — and if so, is the matrix wrong?"**
   Recommended: 3+ similar exceptions means the band is mispriced. Rebuild the matrix; don't keep approving exceptions.
   Canon: OpenView discount drift studies; `exception_router._precedent_risk`. Anti-pattern AP-1.

7. **"When was the last time you re-ran the matrix against the previous 4 quarters of data?"**
   Recommended: quarterly. Annual review is too slow; the disciplined cohort revises quarterly.
   Canon: OpenView benchmarks; RevOps Co-op. Anti-pattern AP-8.

8. **"For every exception in the last quarter, is there a machine-readable audit-trail record — or is the approval in Slack and email?"**
   Recommended: structured record in CPQ or equivalent. Slack/email approvals don't survive year-2 renewal negotiations.
   Canon: Salesforce CPQ best practices; Forrester deal-desk maturity research. Anti-pattern AP-5.

Walk depth-first. Lock 1-4 before opening 5-8. After all 8 are answered, invoke the `scripts/discount_matrix_builder.py` section below → the `scripts/policy_linter.py` section below → the `scripts/exception_router.py` section below --sample in sequence to produce the policy artifact.

## Quick examples

```bash
# Design the matrix
python3 the `scripts/discount_matrix_builder.py` section below --sample
python3 the `scripts/discount_matrix_builder.py` section below --input policy_intake.json --profile saas --output json > matrix.json

# Lint the matrix
python3 the `scripts/policy_linter.py` section below --sample
python3 the `scripts/policy_linter.py` section below --input matrix.json

# Walk the exception flow
python3 the `scripts/exception_router.py` section below --sample
python3 the `scripts/exception_router.py` section below --input request.json --output json
```

The sample matrix lints to **FAIL** with 4 BLOCKERs + 6 MAJORs + 2 MINORs — by design, to exercise every rule path. A real policy intake should lint to PASS or PASS_WITH_WARNINGS. The sample exception (42% on a $320K logo deal) routes to AE → Sales Manager → Director → VP Sales with 3 required compensating commitments (multi-year 36mo, prepay, named expansion path).

## references/discount_governance_canon.md (inlined)

# Discount Governance Canon

Authoritative sources on **how mature SaaS companies govern discounts off list price** — the rules of engagement that the commercial-policy skill operationalizes. Cite these in any policy doc this skill produces.

The unifying claim across every source below: **discount discipline correlates more strongly with retention and gross margin expansion than top-of-funnel velocity.** Bands aren't conservative for the sake of it — they protect the LTV math that funds the next year of GTM.

---

## 1. OpenView Partners — Annual SaaS Benchmarks (2018-2025)

OpenView's annual State of the SaaS Industry survey publishes discount distributions by ARR band and growth stage. Two consistent findings across 7 years:

- **Median enterprise discount = 18–22% off list.** Anything above 30% is the top decile and correlates with weaker NRR (typically 8–12 pts lower than disciplined peers).
- **The top quartile on net dollar retention discounts ~6 pts less than the bottom quartile.** Less discount, more retention — the leaky-bucket effect of "buying logos" with deep discounts shows up at renewal.

**Cite this for:** the empirical floor on what a "normal" discount band looks like across the SaaS industry. If your band exceeds 30% for non-strategic deals, you're outside the disciplined cohort.

URL: https://openviewpartners.com/blog/saas-benchmarks/

---

## 2. David Skok — For Entrepreneurs ("Discount Math")

Skok's canonical post on discount math shows that a percentage discount off list price erodes margin **more than proportionally**:

> A 30% discount on an 80% gross-margin product reduces margin by **37.5%**, not 30%. The discount is taken before the cost of goods sold is subtracted, so each percentage of discount removes a larger percentage of gross margin.

He further argues that the LTV impact compounds: discounted customers tend to expand less (lower NRR) and churn earlier (lower retention). The compound effect on LTV/CAC is often 2-3× the headline discount percentage.

**Cite this for:** the margin-floor calculation in `discount_matrix_builder.py`. The skill's per-cell `margin_floor_pct` enforces a hard floor below which no cell can publish a discount band.

URL: https://www.forentrepreneurs.com/

---

## 3. Tomasz Tunguz — Discount Distribution Studies (Redpoint)

Tunguz has published multiple analyses of discount distribution across enterprise SaaS deals (using anonymized Redpoint portfolio data). Three structural findings:

- **End-of-quarter discounts are 7-10 pts deeper than mid-quarter** across every ARR band. This is a forecast-pressure artifact, not a customer-value signal.
- **Deals closing in the last week of a quarter have NRR 4-6 pts lower at year 1** than deals closing in week 1-11.
- **Logo discounts that aren't accompanied by a written expansion commitment** show no NRR premium over standard discounts — the strategic value never materializes.

**Cite this for:** the "named expansion path in writing" compensating commitment in `exception_router.py`. Tunguz's data is the empirical reason verbal expansion promises aren't enough.

URL: https://tomtunguz.com/

---

## 4. Bessemer Venture Partners — State of the Cloud (annual)

BVP's State of the Cloud report (2020-2026) tracks discount and retention by cohort. Key claims this skill leans on:

- **Companies with formal discount matrices have NRR 8-15 pts higher** than peers with ad-hoc approval.
- **"Approver-of-record" governance** (every discount tied to a named human, not a role) reduces discount creep year-over-year by ~50%.
- The "Rule of 40" companies (growth + margin > 40%) consistently sit in the bottom quartile on discount depth.

**Cite this for:** the requirement that every cell in the matrix carry a named `approver_tier`, and that exceptions produce an `audit_trail` block with `requested_by` and `approver_chain` recorded.

URL: https://www.bvp.com/atlas/state-of-the-cloud-2025

---

## 5. KeyBanc Capital Markets — Annual SaaS Survey (formerly Pacific Crest)

KeyBanc's annual private-SaaS survey (~400 respondents) consistently publishes payment-terms and term-length data. Two findings the matrix encodes:

- **Every 15 days of payment terms adds ~2% to effective deal value.** NET-60 vs NET-30 is worth ~4% — so a customer asking for NET-60 plus 30% discount is asking for ~34% effective discount.
- **Multi-year prepay deals carry ~3-5 pts of NRR premium** over annual auto-renew, even at higher discount levels, because the cash and the commitment lock retention.

**Cite this for:** the `payment_penalty` and `term_bonus` parameters in `discount_matrix_builder.py`. NET-60 carries a penalty; multi-year prepay carries a bonus.

URL: https://key.com/businesses-institutions/industries-expertise/technology.jsp

---

## 6. Bridge Group — SaaS AE Compensation & Approval Research

Bridge Group's annual benchmark study of SaaS sales orgs publishes approver-chain practices. Two structural findings:

- **AEs allowed to self-approve discounts > 15% show 30%+ year-over-year discount creep.** Self-approval normalizes deeper discounts; AEs anchor on what they themselves approved last quarter.
- **Named-human approval reduces precedent drift by 50%+** vs. role-only approval. "VP Sales approves" is structurally weaker than "Maria Singh, VP Sales, approved on date X with these compensating commitments".

**Cite this for:** the audit-trail metadata block in `exception_router.py`, and the explicit `requested_by` field. The lint rule L09 (`cell_unreviewed`) is downstream of Bridge's finding that unobserved bands drift.

URL: https://bridgegroupinc.com/sales-research/

---

## 7. RevOps Co-op — Policy Design Playbooks

The RevOps Co-op community (Rosalyn Santa Elena, Jeff Ignacio, others) has published several playbooks on commercial-policy design. Three principles the skill enforces:

- **Discount bands must be backed by win-rate AND retention data**, not by sales leadership's negotiating room. If you can't show "at this band, we win X% and retain at NRR Y", the band is rhetoric.
- **Every exception must produce written compensating commitments** before the approver signs. "Strategic" isn't enough — what specifically does the customer commit to, in writing?
- **Quarterly policy review is non-optional.** Markets shift, competitors shift, customer mix shifts — a matrix unchanged for 12 months is almost certainly mispriced in some band.

**Cite this for:** the `data_backing` field per cell in `discount_matrix_builder.py` and the `required_compensating_commitments` block in `exception_router.py`. Lint rule L08 (thin data in critical cell) operationalizes RevOps Co-op's first principle.

URL: https://www.revopscoop.com/

---

## 8. Forrester — Deal Desk & Commercial Policy Research

Forrester's Deal Desk research (Mary Shea, Anthony McPartlin, Bob Apollo) consistently finds that companies with **formalized, data-backed commercial policy** outperform peers on three metrics:

- Cycle time (faster approvals when policy is clear)
- Win rate (AEs don't waste time on deals outside policy)
- Renewal margin (discounts at sign predict renewal economics)

The Forrester model treats commercial policy as a **product** that the RevOps team ships and maintains — not a memo that lives in the CFO's drawer.

**Cite this for:** the framing of commercial-policy as a designed artifact (with the lint pass), versus a precedent that accumulates through deal-by-deal exceptions.

URL: https://www.forrester.com/research/

---

## Synthesis: how the canon maps to this skill

| Canon source | Maps to |
|---|---|
| OpenView discount benchmarks | `base_max_pct` defaults in `PROFILES` |
| Skok discount math | `margin_floor_pct` enforcement per cell + lint L03 |
| Tunguz expansion-commitment data | `named_expansion_path` compensating commitment |
| BVP discount discipline | `approver_tier` per cell + audit trail |
| KeyBanc payment-terms data | `payment_penalty` and `term_bonus` parameters |
| Bridge Group AE-approval research | `requested_by` + audit trail metadata |
| RevOps Co-op playbooks | `data_backing` per cell + quarterly review hook |
| Forrester deal-desk research | The skill's existence — policy as designed artifact |

## references/policy_anti_patterns.md (inlined)

# Policy Anti-Patterns

Eight named anti-patterns that the commercial-policy skill is built to prevent. Each is observed in the wild (with sourced studies), each has a concrete countermeasure encoded in the skill's tools, and each maps to a lint rule or a forcing question.

The unifying claim: **discount policy drifts by mechanism, not by malice.** The job of the skill is to make the drift mechanism visible so leadership can decide whether to accept it.

---

## AP-1: Precedent sets policy — "Maria approved 28% on Acme last Q"

**Pattern.** An AE cites a previous exception as precedent for a new deal. Three exceptions in a quarter become the new normal. The matrix on paper says 25%; the operational floor is 32%.

**Why it's seductive.** AEs are anchored to the most recent approved discount, not the policy band. Sales managers are anchored to their own past approvals because reversing would be a tacit admission of error.

**Evidence.** OpenView discount-benchmark data shows companies without a formal precedent-breaking mechanism drift +3-5 pts per year. Tunguz's Redpoint data shows ~50% of "strategic exceptions" never produce the strategic value claimed at sign — but the discount sticks.

**Countermeasure in skill.** `exception_router.py` runs a `_precedent_risk` check: if 3+ similar exceptions in the trailing quarter, the verdict is `PRECEDENT_RISK FLAGGED` and the matrix itself is recommended for rebuild. The deal isn't the problem; the band is.

**Lint rule.** None — this is a flow-level check, not a matrix defect.

---

## AP-2: No data backing for discount bands

**Pattern.** A discount band is set because "feels about right" or because the VP Sales argued for it in a Slack thread. There's no win-rate or NRR data showing the band actually wins deals at the rate claimed or retains them at the NRR claimed.

**Why it's seductive.** Setting the band by feel is fast. Building the data infrastructure to back it is slow and exposes uncomfortable findings (e.g., "our 35% band has 15% lower NRR than the 20% band").

**Evidence.** RevOps Co-op playbooks consistently identify "policy designed without retention data" as the #1 cause of margin erosion in years 2-3 post-launch. Bessemer's State of the Cloud benchmarks the gap: policies with retention backing show NRR 8-15 pts higher.

**Countermeasure in skill.** `discount_matrix_builder.py` requires `current_deals[]` as input and emits a `data_backing` block per cell showing `n_observed_deals`, `win_rate`, `nrr_12mo_observed`. Cells with `n < 5` are flagged `THIN`.

**Lint rule.** L08 (`thin_data_in_critical_cell`) — fires for enterprise/strategic cells with thin data.

---

## AP-3: No compensating commitments required for exception discount

**Pattern.** An AE asks for 40% (above the 35% policy max). VP Sales approves via email. No multi-year prepay, no expansion path, no reference commitment, no MSA tightening. The customer banks the discount and gives nothing structural back.

**Why it's seductive.** Asking for commitments slows the deal. At quarter end, the AE and the VP both prefer the path of least resistance.

**Evidence.** Winning by Design (van der Kooij) frames this as the "discount-for-nothing leak": the single highest-leverage place to find margin in a mature GTM. McKinsey B2B pricing studies find that capturing compensating commitments on exceptions alone returns 1-2 pts of margin annually.

**Countermeasure in skill.** `exception_router.py` populates `required_compensating_commitments[]` for any non-in-policy request, scaled by severity (deeper exception → more commitments).

**Lint rule.** L10 (`missing_exception_marker`) — fires when a high-discount cell exists without `exception_required=true`, which would route it through the router.

---

## AP-4: Approver tiers misaligned with margin floor

**Pattern.** Sales Manager is authorized to approve discounts up to a cap that produces margins below the CFO-set floor. The CFO never sees the deal because the chain stops at the manager. By the time the CFO learns about it (in the quarterly margin review), 12 deals are already signed.

**Why it's seductive.** Aligning approver tiers with margin floors requires the CFO, CRO, and Head of Deal Desk to agree on numbers — which is hard.

**Evidence.** Bain's *Pricing Power* research identifies this as the single most common policy defect in mid-market SaaS. The fix is structural: the CFO must own the margin floor; that floor must show up as a per-cell field in the matrix.

**Countermeasure in skill.** `discount_matrix_builder.py` derives `margin_floor_pct` per cell from the input `target_constraints.min_margin_pct`, and surfaces it next to the approver tier.

**Lint rule.** L03 (`margin_floor_below_constraint`) — fires when any cell falls below 50% margin floor.

---

## AP-5: No audit trail for exceptions

**Pattern.** An exception is approved by Slack DM or email. No timestamp, no structured justification, no record of the compensating commitments. Six months later, the customer asks for the same discount at renewal — and no one can find the original commitments.

**Why it's seductive.** Slack and email are faster than CPQ or a structured form. At quarter end, structure feels like friction.

**Evidence.** Salesforce CPQ implementation guides cite this as the #1 reason commercial-policy efforts fail in years 2-3. Forrester's deal-desk maturity model puts "machine-readable audit trail" at the boundary between level 2 (formalized) and level 3 (operationalized).

**Countermeasure in skill.** `exception_router.py` emits a structured `audit_trail` block: `deal_id`, `requested_by`, `submitted_at`, `justification`, `compensating_commitments_required`, `approver_chain`. The block is JSON, so it can be persisted to CPQ or a deal-desk system.

**Lint rule.** None — flow-level, not matrix-level.

---

## AP-6: Cliff edges at round-number ARR thresholds

**Pattern.** Policy says: ARR ≥ $100K → enterprise band (up to 30% discount). ARR < $100K → mid band (up to 22% discount). An AE working a $98K deal pads it to $100K to access the deeper band. Or splits a $105K deal into two $52.5K deals to dodge approval.

**Why it's seductive.** Round-number thresholds are easy to remember and easy to write into policy. The gaming surface is invisible until you look at the deal distribution and notice an unnatural cluster at $100,001.

**Evidence.** MIT Sloan agency-theory literature (Holmström, Gibbons) on multitask gaming. The practical evidence in SaaS: any policy with a hard cliff produces a visible bimodal distribution of deal sizes around the cliff within 2-3 quarters.

**Countermeasure in skill.** Bands in the matrix are smoothed by adjacent strategic-tier bonuses, term bonuses, and payment penalties — so the maximum discount changes gradually rather than cliffing.

**Lint rule.** L05 (`cliff_edge`) — fires when adjacent cells differ by > 10 pts on the discount max.

---

## AP-7: "Strategic value" undefined → catch-all for any discount

**Pattern.** The policy includes a "strategic value" override that allows AEs to exceed the band. "Strategic" is undefined or defined vaguely ("important customer"). Within a quarter, 60% of deals are flagged strategic and the matrix has been rendered meaningless.

**Why it's seductive.** Defining "strategic" with concrete tests requires the GTM leadership team to write down which customers count and which don't — a politically expensive exercise.

**Evidence.** SaaStr (Lemkin) covers this as one of the top-three policy failures. Forrester deal-desk research cites it as the #1 cause of "operationalized" policies sliding back to "formalized."

**Countermeasure in skill.** The matrix has explicit strategic tiers (`standard`, `logo`, `expansion`, `lighthouse`). The user must supply `strategic_value_definitions_supplied=true` plus tests; if not, the lint flags it.

**Lint rule.** L06 (`strategic_value_undefined`) — fires when strategic tiers are used without verifiable definitions.

---

## AP-8: No quarterly policy review based on win-rate data

**Pattern.** The matrix is published, AEs are trained, the policy is declared "live" — and then nobody touches it for 18 months. Meanwhile competitive pricing, customer mix, and product economics shift. The matrix is now wrong in 30-50% of cells, and nobody knows which ones.

**Why it's seductive.** A live policy is a finished policy. Revisiting it implies the previous version was wrong, which is politically awkward.

**Evidence.** OpenView discount-benchmark research shows the disciplined-cohort companies revise their matrix quarterly. The undisciplined cohort revises annually or less, and shows margin drift of -2 to -4 pts per year. RevOps Co-op community studies replicate the finding.

**Countermeasure in skill.** The matrix is a versioned artifact. Each cell's `data_backing` block surfaces the empirical win-rate and NRR; cells where observed NRR < `target_nrr` are flagged `meets_target_nrr=false`, signaling cells due for review.

**Lint rule.** L09 (`cell_unreviewed`) — fires when a cell has zero observed deals (i.e., nobody has tested the band yet).

---

## Synthesis: the 8 anti-patterns and where they're caught

| # | Anti-pattern | Caught by | Lint rule |
|---|---|---|---|
| AP-1 | Precedent sets policy | `exception_router._precedent_risk` | — |
| AP-2 | No data backing | `discount_matrix_builder.data_backing` per cell | L08 |
| AP-3 | No compensating commitments | `exception_router.COMPENSATING_LIBRARY` | L10 |
| AP-4 | Approver/margin misalignment | per-cell `margin_floor_pct` next to approver | L03 |
| AP-5 | No audit trail | `exception_router.audit_trail` JSON block | — |
| AP-6 | Cliff edges | smoothed bands in matrix builder | L05 |
| AP-7 | Strategic value undefined | `strategic_value_definitions_supplied` flag | L06 |
| AP-8 | No quarterly review | `data_backing.n_observed_deals` per cell | L09 |

## Sources (8)

1. OpenView Partners — Annual SaaS Benchmark Survey (2018-2025): https://openviewpartners.com/blog/saas-benchmarks/
2. Tomasz Tunguz — Discount Distribution Studies (Redpoint blog): https://tomtunguz.com/
3. MIT Sloan — Robert Gibbons / Bengt Holmström agency-theory papers: https://mitsloan.mit.edu/faculty/directory/robert-gibbons
4. SaaStr (Jason Lemkin) — Discount Policy + Strategic-Value Posts: https://www.saastr.com/
5. Winning by Design (Jacco van der Kooij) — *Revenue Architecture*: https://winningbydesign.com/
6. Forrester — Deal Desk Maturity Research: https://www.forrester.com/research/
7. RevOps Co-op — Community Policy Design Playbooks: https://www.revopscoop.com/
8. Bain — *Pricing Power* + Discount Discipline Studies: https://www.bain.com/insights/topics/pricing/

## references/policy_design_canon.md (inlined)

# Policy Design Canon

Authoritative sources on **how to design a commercial policy as an artifact** — not how to discount, but how to write the document that governs discounting. The seven sources below ground the *structure* the skill emits (matrix + exception flow + lint).

The shared insight: a policy is only as good as the gaming surface it removes. Cliffs, ambiguous strategic-value definitions, and missing approver tiers are not stylistic flaws — they are gaming surfaces that AEs and customers will discover within one quarter.

---

## 1. SaaStr (Jason Lemkin) — Deal Policy Structure

Lemkin's SaaStr corpus on deal policy makes one structural argument repeatedly: **the policy must be writable on a single page that AEs can scan in the deal room.** If the policy needs a six-page memo to operate, no AE will follow it under quarter-close pressure.

Concrete practices:

- One discount matrix, one exception flow, one approver table. Three artifacts, max.
- Approver chains stop at the **lowest-authority hop that can sign** — not "escalate to CFO every time." Over-escalation trains AEs to over-discount because they assume the chain will accept whatever they propose.
- "Strategic value" must be defined with **concrete tests**, not adjectives. "Top-20 named account in 2026 target list" is a test; "important customer" is not.

**Cite this for:** the single-table matrix output of `discount_matrix_builder.py` and the lint rule L06 (`strategic_value_undefined`).

URL: https://www.saastr.com/

---

## 2. Winning by Design (Jacco van der Kooij) — Commercial Discipline

Van der Kooij's *Revenue Architecture* and the Winning by Design blueprints frame commercial policy as one of the **four operating systems** that govern recurring revenue (alongside ICP, motion, and metrics). Two principles the skill enforces:

- **Discount is a tool, not a verb.** Every discount must trade for something the customer commits to in writing — term length, prepay, expansion, reference. Discount-for-nothing is a leak.
- **The policy must distinguish "concession" from "investment"** — a strategic discount that pays back via expansion is an investment; a year-end discount that buys forecast is a concession. Investments get logged on the strategic-value tier; concessions don't.

**Cite this for:** the structure of `COMPENSATING_LIBRARY` in `exception_router.py` — every band of exception severity carries a non-negotiable list of customer commitments.

URL: https://winningbydesign.com/

---

## 3. Forrester — Deal Desk Maturity Research

Forrester's deal-desk research (Bob Apollo, Mary Shea) defines four maturity levels:

1. **Ad hoc** — discounts approved by relationship; no consistent record
2. **Formalized** — written policy exists; not data-backed; reviewed annually at best
3. **Operationalized** — policy is data-backed; quarterly reviewed; approver chain enforced
4. **Strategic** — policy is a product; A/B-tested band changes; tied to NRR targets

The skill targets level 3-4. The lint pass enforces the structural requirements (no inversion, no gaps, no cliffs, data-backed bands).

**Cite this for:** the framing that commercial policy is a designed artifact subject to lint, version control, and review — not folklore.

URL: https://www.forrester.com/

---

## 4. MIT Sloan — Incentive-System Gaming Research

MIT Sloan (Robert Gibbons, Bengt Holmström) published the foundational work on **multitask agency problems**: when agents are paid for outcome A but can game on dimension B, they will. Apply directly to discount policy:

- If "strategic value" lets an AE override the matrix, AEs will define every deal as strategic.
- If there's a cliff at $99K vs $100K ARR, AEs will split deals or pad them.
- If the precedent rule (last quarter's exception = this quarter's floor) isn't broken explicitly in policy, drift compounds.

**Cite this for:** lint rule L05 (`cliff_edge`) and the precedent-risk flag in `exception_router.py` — both are responses to predictable gaming surfaces that the agency-theory literature identifies.

URL: https://mitsloan.mit.edu/faculty/directory/robert-gibbons

---

## 5. McKinsey — Commercial Policy Effectiveness Studies

McKinsey's B2B pricing practice has published multiple studies on commercial policy effectiveness. The headline finding across deployments:

- **Companies that move from ad-hoc to operationalized commercial policy capture 2-4 pts of margin within 4 quarters** — without raising prices, without losing deals.
- **The biggest single move is closing the strategic-value loophole** — defining concrete tests so the tier isn't a catch-all.

**Cite this for:** the ROI claim that justifies the skill's existence. The skill produces the policy; the policy captures 2-4 pts of margin via McKinsey's deployment evidence.

URL: https://www.mckinsey.com/capabilities/growth-marketing-and-sales/our-insights

---

## 6. Bain — Discount Discipline & Pricing Power

Bain's *Pricing Power* research argues that commercial-policy maturity is the strongest internal predictor of pricing power. Two structural claims:

- **Discount discipline > price increases** for margin expansion. Raising list 5% and giving 10% more discount nets to a margin loss; holding list and tightening discount bands nets to a gain.
- **The CFO must own margin floors; the CRO must own discount bands; the Head of Deal Desk owns the matrix.** Mixing these accountabilities is the most common source of policy drift.

**Cite this for:** the `min_margin_pct` constraint input to `discount_matrix_builder.py` (CFO-owned) versus the `max_discount_pct_without_exception` (CRO/Deal-Desk-owned). The skill separates these by design.

URL: https://www.bain.com/insights/topics/pricing/

---

## 7. Salesforce CPQ — Commercial Policy Implementation Best Practices

Salesforce's CPQ implementation guides (and the surrounding ISV community) document the operational reality of encoding commercial policy in a system of record. Three practical lessons:

- **Every exception must produce machine-readable audit metadata.** "VP approved by email" doesn't survive an audit; "approval record in CPQ with timestamped justification + compensating commitments + named approver" does.
- **Approver chains should be enforced by the system, not by manager discipline.** Manager discipline degrades under quarter-end pressure; system enforcement doesn't.
- **The matrix must be versioned.** When you change a band, the old version must remain readable so historical deals can be audited against the policy that was in force at sign.

**Cite this for:** the structured `audit_trail` JSON block emitted by `exception_router.py` — designed to be machine-readable and persistable.

URL: https://www.salesforce.com/products/cpq/

---

## Synthesis: design principles the skill enforces

| Principle | Source | Where it shows up in the skill |
|---|---|---|
| One-page matrix, no six-page memo | SaaStr / Lemkin | `discount_matrix_builder.py --output markdown` produces one table |
| Discount-for-nothing is a leak | Winning by Design | `COMPENSATING_LIBRARY` per severity band in exception router |
| Policy as designed artifact | Forrester | The lint pass exists |
| Gaming surfaces are predictable | MIT Sloan | Lint rules L05 (cliff), L06 (undefined strategic), L01 (inversion) |
| Operationalized policy = 2-4 pts margin | McKinsey | ROI justification for the skill |
| CFO owns floor, CRO owns bands | Bain | Separate input parameters in `target_constraints` |
| Machine-readable audit metadata | Salesforce CPQ | `audit_trail` JSON block |

## assets/policy_design_template.md (inlined)

# Commercial Policy Design — Intake

**Time to fill out: ~20 minutes.** Output of this intake feeds directly into the three skill scripts:

- `discount_matrix_builder.py` ← Section 4 (current deals) + Section 5 (constraints) + Section 6 (industry)
- `exception_router.py` ← Section 7 (exception flow) + audit trail spec
- `policy_linter.py` ← runs against the matrix output once built

Re-pricings or major matrix revisions create a *new* intake — do not edit in place. Version the intake the same way you version the matrix.

---

## 1. Policy owner

| Field | Value |
|---|---|
| Head of Deal Desk / Commercial owner | |
| CFO sign-off contact | |
| CRO / VP Sales sign-off contact | |
| GC / legal contact for exceptions | |
| Target publish date | |
| Version | v1.0.0 |

## 2. Scope

- [ ] New-business discounts
- [ ] Renewal discounts
- [ ] Expansion/upsell discounts
- [ ] Partner/channel-sourced discounts
- [ ] Multi-product bundle discounts

Anything unchecked is **out of scope** for this matrix.

## 3. Industry profile

Pick one (drives the `--profile` flag and tunes the base band widths):

- [ ] `saas` — subscription seat-based or hybrid; typical product GM 75-85%
- [ ] `enterprise-software` — large ACVs; longer cycles; multi-year norm
- [ ] `api` — usage-based; tight bands; consumption-led
- [ ] `marketplace` — take-rate model; thinnest bands
- [ ] `services` — labor-bound; aggressive escalation on small discounts

## 4. Current deal corpus (data backing)

Pull from CRM the **last 4 quarters of closed-won + closed-lost** deals. Aim for n ≥ 50, n ≥ 200 preferred. Each row:

| Field | Notes |
|---|---|
| `arr` | Annual recurring revenue, USD |
| `discount_pct` | Discount taken off list, 0-100 |
| `term_months` | Contract term in months |
| `payment_terms_days` | NET-30 / NET-45 / NET-60 / etc. |
| `strategic_value` | one of: `standard`, `logo`, `expansion`, `lighthouse` |
| `win_lost` | `win` or `lost` |
| `nrr_12mo` | 12-month NRR for the cohort that signed (for closed-won; 0 for closed-lost) |

Save as JSON, populate the `current_deals` array in the intake JSON below.

## 5. Target constraints

| Field | Value | Sourced from |
|---|---|---|
| `min_margin_pct` | | CFO — the gross margin floor below which NO cell can publish |
| `max_discount_pct_without_exception` | | CRO / Head of Deal Desk — the cap above which every deal becomes an exception |
| `target_nrr` | | CFO/CRO — the NRR target the policy is designed to protect |

These three numbers are non-negotiable inputs. The matrix builder will respect them; cells that can't satisfy them will be flagged for explicit exception treatment.

## 6. Strategic-value definitions (REQUIRED — anti-pattern AP-7)

If you use any tier above `standard`, you must define it with **concrete tests**. Vague definitions get flagged by `policy_linter.py` rule L06.

| Tier | Definition (must be testable) | Example |
|---|---|---|
| `standard` | Default. No special strategic claim. | Any deal not meeting one of the below |
| `logo` | Reference-quality customer name | Top-20 named target list for 2026 GTM motion |
| `expansion` | Signed expansion path | MSA includes named BU or product-line expansion within 12 months |
| `lighthouse` | Co-marketed reference + multi-year | Public case study + 2 reference calls/year + 36-month term |

Without `strategic_value_definitions_supplied=true` in the matrix JSON, the linter will reject the matrix.

## 7. Exception flow spec

For exception requests (discount > `max_discount_pct_without_exception`):

- [ ] Required: structured submission (no Slack/email)
- [ ] Required: written justification
- [ ] Required: named approver chain (no role-only approvals)
- [ ] Required: compensating commitments per severity band (per `exception_router.COMPENSATING_LIBRARY`)
- [ ] Required: precedent-risk check across trailing 90 days
- [ ] Required: audit-trail JSON persisted to system of record (CPQ or equivalent)

Severity tiers (severity = `requested_discount` − `max_without_exception`):

| Severity range | Minimum compensating commitments |
|---|---|
| 0-5 pts over | multi-year term + annual prepay |
| 5-10 pts over | + named expansion path in writing |
| 10-20 pts over | + reference commitment + MSA tightening |
| 20+ pts over | + executive sponsor + co-marketing + kill-switch on expansion target |

## 8. Quarterly review trigger

| Check | Owner | Cadence |
|---|---|---|
| Re-pull current deals corpus; re-run `discount_matrix_builder.py` | Head of Deal Desk | Quarterly |
| Re-run `policy_linter.py` on current matrix | Head of Deal Desk | Quarterly |
| Review cells flagged `meets_target_nrr=false` | CFO + CRO | Quarterly |
| Review cells flagged `thin_data_flag=true` | Head of Deal Desk | Bi-quarterly |
| Review precedent-risk flags from `exception_router.py` | Head of Deal Desk + CRO | Quarterly |

---

## JSON skeletons

### `policy_intake.json` (feeds `discount_matrix_builder.py`)

```json
{
  "industry": "saas",
  "current_deals": [
    {
      "arr": 0,
      "discount_pct": 0,
      "term_months": 12,
      "payment_terms_days": 30,
      "strategic_value": "standard",
      "win_lost": "win",
      "nrr_12mo": 1.0
    }
  ],
  "target_constraints": {
    "min_margin_pct": 70.0,
    "max_discount_pct_without_exception": 35.0,
    "target_nrr": 1.15
  }
}
```

### `exception_request.json` (feeds `exception_router.py`)

```json
{
  "exception_request": {
    "deal_id": "",
    "requested_by": "",
    "deal_arr": 0,
    "requested_discount": 0,
    "term_months": 0,
    "payment_terms_days": 30,
    "justification": "",
    "strategic_value": "standard",
    "customer_threats": [],
    "submitted_at": ""
  },
  "policy_matrix": {
    "profile": "saas",
    "max_discount_pct_without_exception": 35.0,
    "approver_thresholds": [
      [15, "AE"], [25, "Sales Manager"], [35, "Director"], [50, "VP Sales"], [100.1, "CFO + CRO"]
    ]
  },
  "recent_exceptions": []
}
```

### `matrix.json` (output of `discount_matrix_builder.py`, input to `policy_linter.py`)

The linter expects the matrix shape emitted by the builder — `profile`, `constraints`, `cells[]` with the per-cell fields. Add the top-level boolean `strategic_value_definitions_supplied: true` once you've published the definitions from Section 6.

---

## 20-minute workflow

1. (~3 min) Fill Section 1 + Section 2 + Section 3.
2. (~6 min) Pull the deal corpus from CRM, format into `current_deals[]` JSON.
3. (~2 min) Fill Section 5 — get the three numbers from CFO + CRO.
4. (~5 min) Write Section 6 strategic-value definitions with concrete tests.
5. (~2 min) Confirm Section 7 exception flow with Head of Deal Desk.
6. (~2 min) Run the three scripts in order, lock the matrix, publish.

## scripts/discount_matrix_builder.py (inlined — save as discount_matrix_builder.py to run)

```python
#!/usr/bin/env python3
"""discount_matrix_builder.py - Design a data-backed discount matrix.

Stdlib-only. Builds a 4-dimensional discount matrix indexed by:
  (ARR band) x (term length) x (payment terms days) x (strategic value tier)

Each cell carries:
  - approved_discount_band (min%, max%) — backed by current win-rate and NRR
    distribution observed at that cell in the input `current_deals[]` corpus
  - approver_tier (AE / Manager / Director / VP / CFO)
  - margin_floor_pct — derived from target_constraints.min_margin_pct minus
    a per-cell allowance proportional to strategic value
  - data_backing — n_deals, win_rate, nrr_12mo observed; flagged THIN if n<5
  - exception_required — TRUE when target max% exceeds matrix max%

Industry profiles tune the band widths and approver thresholds:
  saas, enterprise-software, api, marketplace, services

Usage:
    python discount_matrix_builder.py --sample
    python discount_matrix_builder.py --input policy_intake.json --profile saas
    python discount_matrix_builder.py --input policy_intake.json --output json
"""

from __future__ import annotations

import argparse
import json
import sys
from typing import Any


# ------------------------------ Sample input ------------------------------ #

SAMPLE_INPUT: dict[str, Any] = {
    "industry": "saas",
    "current_deals": [
        {"arr": 18000,  "discount_pct": 8,  "term_months": 12, "payment_terms_days": 30, "strategic_value": "standard",  "win_lost": "win",  "nrr_12mo": 1.08},
        {"arr": 22000,  "discount_pct": 12, "term_months": 12, "payment_terms_days": 30, "strategic_value": "standard",  "win_lost": "win",  "nrr_12mo": 1.05},
        {"arr": 28000,  "discount_pct": 18, "term_months": 12, "payment_terms_days": 45, "strategic_value": "standard",  "win_lost": "lost", "nrr_12mo": 0.0},
        {"arr": 75000,  "discount_pct": 14, "term_months": 24, "payment_terms_days": 30, "strategic_value": "standard",  "win_lost": "win",  "nrr_12mo": 1.12},
        {"arr": 95000,  "discount_pct": 22, "term_months": 24, "payment_terms_days": 30, "strategic_value": "logo",      "win_lost": "win",  "nrr_12mo": 1.18},
        {"arr": 130000, "discount_pct": 28, "term_months": 24, "payment_terms_days": 45, "strategic_value": "logo",      "win_lost": "win",  "nrr_12mo": 1.10},
        {"arr": 260000, "discount_pct": 26, "term_months": 36, "payment_terms_days": 30, "strategic_value": "expansion", "win_lost": "win",  "nrr_12mo": 1.22},
        {"arr": 410000, "discount_pct": 30, "term_months": 36, "payment_terms_days": 30, "strategic_value": "expansion", "win_lost": "win",  "nrr_12mo": 1.25},
        {"arr": 540000, "discount_pct": 38, "term_months": 36, "payment_terms_days": 60, "strategic_value": "logo",      "win_lost": "lost", "nrr_12mo": 0.0},
        {"arr": 720000, "discount_pct": 32, "term_months": 36, "payment_terms_days": 30, "strategic_value": "expansion", "win_lost": "win",  "nrr_12mo": 1.20},
    ],
    "target_constraints": {
        "min_margin_pct": 70.0,
        "max_discount_pct_without_exception": 35.0,
        "target_nrr": 1.15,
    },
}


# ------------------------------ Dimensions ------------------------------ #

ARR_BANDS = [
    ("smb",        0,       25_000),
    ("mid",        25_000,  100_000),
    ("enterprise", 100_000, 500_000),
    ("strategic",  500_000, 10_000_000_000),
]

TERM_BANDS = [
    ("annual",      0,  12),
    ("two_year",    13, 24),
    ("multi_year",  25, 120),
]

PAYMENT_BANDS = [
    ("net30_prepay", 0,  30),
    ("net45",        31, 45),
    ("net60_plus",   46, 365),
]

STRATEGIC_TIERS = ["standard", "logo", "expansion", "lighthouse"]


PROFILES: dict[str, dict[str, Any]] = {
    "saas": {
        # max_discount per (arr_band, term_band, payment_band, strat_tier)
        # baseline maxima; tuned by strategic tier and term shape
        "base_max_pct": {"smb": 15, "mid": 22, "enterprise": 30, "strategic": 38},
        "term_bonus":   {"annual": 0, "two_year": 3, "multi_year": 6},
        "payment_penalty": {"net30_prepay": 0, "net45": -2, "net60_plus": -5},
        "strategic_bonus": {"standard": 0, "logo": 4, "expansion": 6, "lighthouse": 10},
        "approver_thresholds": [(15, "AE"), (25, "Sales Manager"), (35, "Director"), (50, "VP Sales"), (100.1, "CFO + CRO")],
    },
    "enterprise-software": {
        "base_max_pct": {"smb": 20, "mid": 28, "enterprise": 38, "strategic": 48},
        "term_bonus":   {"annual": 0, "two_year": 4, "multi_year": 8},
        "payment_penalty": {"net30_prepay": 0, "net45": -2, "net60_plus": -6},
        "strategic_bonus": {"standard": 0, "logo": 5, "expansion": 8, "lighthouse": 12},
        "approver_thresholds": [(20, "AE"), (30, "Sales Manager"), (40, "Director"), (55, "VP Sales"), (100.1, "CFO + CRO")],
    },
    "api": {
        "base_max_pct": {"smb": 10, "mid": 18, "enterprise": 25, "strategic": 32},
        "term_bonus":   {"annual": 0, "two_year": 2, "multi_year": 5},
        "payment_penalty": {"net30_prepay": 0, "net45": -2, "net60_plus": -4},
        "strategic_bonus": {"standard": 0, "logo": 3, "expansion": 5, "lighthouse": 8},
        "approver_thresholds": [(10, "AE"), (18, "Sales Manager"), (25, "Director"), (35, "VP Sales"), (100.1, "CFO + CRO")],
    },
    "marketplace": {
        "base_max_pct": {"smb": 8, "mid": 12, "enterprise": 18, "strategic": 25},
        "term_bonus":   {"annual": 0, "two_year": 2, "multi_year": 4},
        "payment_penalty": {"net30_prepay": 0, "net45": -1, "net60_plus": -3},
        "strategic_bonus": {"standard": 0, "logo": 2, "expansion": 4, "lighthouse": 6},
        "approver_thresholds": [(8, "AE"), (15, "Sales Manager"), (22, "Director"), (30, "VP"), (100.1, "CFO + CRO")],
    },
    "services": {
        # margin-thin; tight bands and fast escalation
        "base_max_pct": {"smb": 5, "mid": 10, "enterprise": 15, "strategic": 22},
        "term_bonus":   {"annual": 0, "two_year": 2, "multi_year": 3},
        "payment_penalty": {"net30_prepay": 0, "net45": -1, "net60_plus": -3},
        "strategic_bonus": {"standard": 0, "logo": 2, "expansion": 3, "lighthouse": 5},
        "approver_thresholds": [(5, "AE"), (12, "Sales Manager"), (20, "Director"), (30, "VP Services"), (100.1, "CFO + COO")],
    },
}


# ------------------------------ Logic ------------------------------ #

def _band(value: float, bands: list[tuple]) -> str:
    for name, lo, hi in bands:
        if lo <= value <= hi:
            return name
    return bands[-1][0]


def _approver_for(max_pct: float, thresholds: list[tuple[float, str]]) -> str:
    for cutoff, name in thresholds:
        if max_pct <= cutoff:
            return name
    return thresholds[-1][1]


def _classify_deal(deal: dict[str, Any]) -> tuple[str, str, str, str]:
    return (
        _band(deal["arr"], ARR_BANDS),
        _band(deal["term_months"], TERM_BANDS),
        _band(deal["payment_terms_days"], PAYMENT_BANDS),
        deal.get("strategic_value", "standard"),
    )


def build_matrix(payload: dict[str, Any], profile_name: str) -> dict[str, Any]:
    profile = PROFILES.get(profile_name, PROFILES["saas"])
    deals = payload.get("current_deals", [])
    constraints = payload.get("target_constraints", {})
    min_margin = float(constraints.get("min_margin_pct", 70.0))
    max_without_exception = float(constraints.get("max_discount_pct_without_exception", 35.0))
    target_nrr = float(constraints.get("target_nrr", 1.10))

    # Bucket observed deals by cell.
    buckets: dict[tuple, list[dict]] = {}
    for d in deals:
        key = _classify_deal(d)
        buckets.setdefault(key, []).append(d)

    cells: list[dict[str, Any]] = []
    for arr_band, _, _ in ARR_BANDS:
        for term_band, _, _ in TERM_BANDS:
            for pay_band, _, _ in PAYMENT_BANDS:
                for strat_tier in STRATEGIC_TIERS:
                    key = (arr_band, term_band, pay_band, strat_tier)
                    base = profile["base_max_pct"][arr_band]
                    bonus_term = profile["term_bonus"][term_band]
                    pen_pay = profile["payment_penalty"][pay_band]
                    bonus_strat = profile["strategic_bonus"][strat_tier]
                    cell_max = max(0.0, base + bonus_term + pen_pay + bonus_strat)
                    cell_min = max(0.0, cell_max * 0.5)  # min discount in this band

                    # Observed data backing
                    obs = buckets.get(key, [])
                    n = len(obs)
                    wins = sum(1 for d in obs if d.get("win_lost") == "win")
                    win_rate = (wins / n) if n else None
                    nrr_vals = [d.get("nrr_12mo", 0.0) for d in obs if d.get("win_lost") == "win"]
                    nrr_obs = (sum(nrr_vals) / len(nrr_vals)) if nrr_vals else None

                    # Margin floor: every 1% discount typically costs ~(1/gm)% of margin.
                    # Cap the cell at the constraint-driven max as well.
                    capped_max = min(cell_max, max_without_exception + bonus_strat)  # strategic gets a touch more
                    exception_required = capped_max > max_without_exception

                    # Margin floor: subtract a strategic-value allowance.
                    margin_floor = max(min_margin - bonus_strat, 50.0)

                    approver = _approver_for(capped_max, profile["approver_thresholds"])

                    cells.append({
                        "arr_band": arr_band,
                        "term_band": term_band,
                        "payment_band": pay_band,
                        "strategic_tier": strat_tier,
                        "approved_discount_min_pct": round(cell_min, 1),
                        "approved_discount_max_pct": round(capped_max, 1),
                        "approver_tier": approver,
                        "margin_floor_pct": round(margin_floor, 1),
                        "exception_required_above_pct": round(max_without_exception, 1),
                        "data_backing": {
                            "n_observed_deals": n,
                            "win_rate": round(win_rate, 3) if win_rate is not None else None,
                            "nrr_12mo_observed": round(nrr_obs, 3) if nrr_obs is not None else None,
                            "thin_data_flag": n < 5,
                        },
                        "meets_target_nrr": (nrr_obs is not None and nrr_obs >= target_nrr),
                        "exception_required": exception_required,
                    })

    return {
        "profile": profile_name,
        "constraints": {
            "min_margin_pct": min_margin,
            "max_discount_pct_without_exception": max_without_exception,
            "target_nrr": target_nrr,
        },
        "n_cells": len(cells),
        "n_observed_deals": len(deals),
        "cells": cells,
    }


# ------------------------------ Rendering ------------------------------ #

def render_markdown(matrix: dict[str, Any]) -> str:
    out: list[str] = []
    out.append(f"# Discount Matrix — profile: `{matrix['profile']}`")
    out.append("")
    out.append("## Constraints")
    for k, v in matrix["constraints"].items():
        out.append(f"- **{k}**: {v}")
    out.append("")
    out.append(f"## Cells ({matrix['n_cells']}) — backed by {matrix['n_observed_deals']} observed deals")
    out.append("")
    out.append("| ARR | Term | Payment | Strategic | Discount band | Approver | Margin floor | n | Win rate | NRR | Exception? |")
    out.append("|---|---|---|---|---|---|---|---|---|---|---|")
    for c in matrix["cells"]:
        db = c["data_backing"]
        wr = f"{db['win_rate']:.0%}" if db["win_rate"] is not None else "—"
        nrr = f"{db['nrr_12mo_observed']:.2f}" if db["nrr_12mo_observed"] is not None else "—"
        thin = " (THIN)" if db["thin_data_flag"] else ""
        exc = "YES" if c["exception_required"] else "no"
        out.append(
            f"| {c['arr_band']} | {c['term_band']} | {c['payment_band']} | {c['strategic_tier']} | "
            f"{c['approved_discount_min_pct']}-{c['approved_discount_max_pct']}% | "
            f"{c['approver_tier']} | {c['margin_floor_pct']}% | "
            f"{db['n_observed_deals']}{thin} | {wr} | {nrr} | {exc} |"
        )
    out.append("")
    out.append("## Notes")
    out.append("- THIN data flag means n<5 observed deals in this cell — treat the band as directional, not data-backed.")
    out.append("- Strategic tiers carry a margin-floor allowance proportional to their bonus; lighthouse cells absorb the deepest discounts.")
    out.append("- Cells flagged `Exception? YES` exceed the policy's max-without-exception threshold and must route through `exception_router.py`.")
    return "\n".join(out)


# ------------------------------ CLI ------------------------------ #

def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser(description="Design a data-backed discount matrix.")
    ap.add_argument("--input", help="Path to policy intake JSON.")
    ap.add_argument("--profile", default="saas",
                    choices=list(PROFILES.keys()),
                    help="Industry profile (default: saas).")
    ap.add_argument("--output", default="markdown", choices=["markdown", "json"],
                    help="Output format (default: markdown).")
    ap.add_argument("--sample", action="store_true", help="Run with the built-in sample payload.")
    args = ap.parse_args(argv)

    if args.sample:
        payload = SAMPLE_INPUT
        profile = args.profile or payload.get("industry", "saas")
    elif args.input:
        try:
            with open(args.input, "r", encoding="utf-8") as f:
                payload = json.load(f)
        except Exception as e:
            print(f"ERROR: could not read {args.input}: {e}", file=sys.stderr)
            return 1
        profile = args.profile or payload.get("industry", "saas")
    else:
        ap.print_help()
        return 0

    matrix = build_matrix(payload, profile)

    if args.output == "json":
        print(json.dumps(matrix, indent=2))
    else:
        print(render_markdown(matrix))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
```

## scripts/exception_router.py (inlined — save as exception_router.py to run)

```python
#!/usr/bin/env python3
"""exception_router.py - Route a discount exception through the policy.

Stdlib-only. Takes an exception request and a matrix path. Decides:
  - IN_POLICY → no exception needed; surface the standard approver
  - EXCEPTION → produces:
      * required approver chain (AE -> ... -> CFO/CRO)
      * required compensating commitments (multi-year prepay, named
        expansion path, reference commitment, MSA tightening, etc.)
      * audit-trail metadata block (timestamp, requested_by, justification,
        compensating_commitments_text, approver_chain)
  - PRECEDENT_RISK → flagged if recent_exceptions[] shows 3+ similar
    asks in the trailing quarter. Signals the matrix may be wrong, not
    the deal.

Usage:
    python exception_router.py --sample
    python exception_router.py --input request.json
    python exception_router.py --input request.json --output json
"""

from __future__ import annotations

import argparse
import json
import sys
import datetime
from typing import Any


SAMPLE_INPUT: dict[str, Any] = {
    "exception_request": {
        "deal_id": "ACME-2026-Q3-204",
        "requested_by": "Jordan Smith, AE",
        "deal_arr": 320000,
        "requested_discount": 42.0,
        "term_months": 36,
        "payment_terms_days": 30,
        "justification": "Customer is a logo competitor displacement; CFO sponsor; pipeline expansion to 3 BU committed verbally.",
        "strategic_value": "logo",
        "customer_threats": ["competitor_proposal", "fy_close_pressure"],
        "submitted_at": "2026-05-19T10:00:00Z",
    },
    "policy_matrix": {
        "profile": "saas",
        "max_discount_pct_without_exception": 35.0,
        "approver_thresholds": [
            [15, "AE"], [25, "Sales Manager"], [35, "Director"], [50, "VP Sales"], [100.1, "CFO + CRO"]
        ],
    },
    "recent_exceptions": [
        {"deal_id": "BETA-2026-Q2-188", "discount": 40, "arr": 280000, "strategic": "logo"},
        {"deal_id": "GAMMA-2026-Q2-192", "discount": 41, "arr": 310000, "strategic": "logo"},
        {"deal_id": "DELTA-2026-Q2-201", "discount": 43, "arr": 350000, "strategic": "expansion"},
    ],
}


# Compensating commitments are NON-NEGOTIABLE per band of exception severity.
# Severity = (requested_discount - max_without_exception).
COMPENSATING_LIBRARY: list[dict[str, Any]] = [
    {
        "severity_floor": 0.0, "severity_ceiling": 5.0,
        "commitments": [
            "multi_year_term (>= 24 months)",
            "annual_prepay (NET-30 or shorter)",
        ],
    },
    {
        "severity_floor": 5.0, "severity_ceiling": 10.0,
        "commitments": [
            "multi_year_term (>= 36 months)",
            "annual_prepay (NET-30 or shorter)",
            "named_expansion_path (BU or product, in writing)",
        ],
    },
    {
        "severity_floor": 10.0, "severity_ceiling": 20.0,
        "commitments": [
            "multi_year_term (>= 36 months) with prepay of years 1+2",
            "named_expansion_path (BU or product, in writing)",
            "reference_commitment (case study + 2 customer-reference calls per year)",
            "msa_tightening (auto-renewal, MFN-protection, indemnity-cap)",
        ],
    },
    {
        "severity_floor": 20.0, "severity_ceiling": 1000.0,
        "commitments": [
            "multi_year_term (>= 36 months) with prepay of years 1+2",
            "named_expansion_path with quantified expansion ARR target",
            "reference_commitment + co-marketing agreement",
            "msa_tightening (auto-renewal, MFN-protection, indemnity-cap)",
            "executive_sponsor_signoff (customer C-level on the contract)",
            "kill_switch: if expansion ARR target missed by end of year 2, renewal reverts to list",
        ],
    },
]


def _approver_chain_for(discount: float, thresholds: list[tuple[float, str]]) -> list[str]:
    """Build cumulative approver chain up to the named human who must sign."""
    chain: list[str] = []
    for cutoff, name in thresholds:
        chain.append(name)
        if discount <= cutoff:
            return chain
    return chain


def _compensating_for(severity: float) -> list[str]:
    for band in COMPENSATING_LIBRARY:
        if band["severity_floor"] <= severity < band["severity_ceiling"]:
            return list(band["commitments"])
    return list(COMPENSATING_LIBRARY[-1]["commitments"])


def _precedent_risk(recent: list[dict[str, Any]], requested_discount: float, strategic_value: str) -> dict[str, Any]:
    similar = [
        r for r in recent
        if abs(r.get("discount", 0) - requested_discount) <= 5
        and r.get("strategic") == strategic_value
    ]
    flag = len(similar) >= 3
    return {
        "similar_recent_count": len(similar),
        "trigger_threshold": 3,
        "flag": flag,
        "matrix_review_recommended": flag,
        "rationale": (
            "3+ similar exceptions in trailing quarter — the policy band may be set wrong; "
            "rebuild the matrix with discount_matrix_builder.py before approving another."
            if flag else "Pattern within tolerance; treat as individual exception."
        ),
    }


def route_exception(payload: dict[str, Any]) -> dict[str, Any]:
    req = payload["exception_request"]
    matrix = payload.get("policy_matrix", {})
    recent = payload.get("recent_exceptions", [])

    max_without = float(matrix.get("max_discount_pct_without_exception", 35.0))
    thresholds: list[tuple[float, str]] = [
        (float(c), n) for c, n in matrix.get("approver_thresholds", [(15, "AE"), (35, "Director"), (100.1, "CFO + CRO")])
    ]

    requested = float(req["requested_discount"])
    in_policy = requested <= max_without
    severity = max(0.0, requested - max_without)

    chain = _approver_chain_for(requested, thresholds)
    if not in_policy:
        # Exceptions always escalate to at least Director — never stop at AE/Manager.
        promoted = []
        seen_director_or_above = False
        for hop in chain:
            promoted.append(hop)
            if hop in ("Director", "Director of Sales", "VP Sales", "VP", "VP Services", "CFO + CRO", "CFO + COO"):
                seen_director_or_above = True
        if not seen_director_or_above:
            promoted.append("Director")
            promoted.append("VP Sales")
        chain = promoted

    compensating = _compensating_for(severity) if not in_policy else []
    precedent = _precedent_risk(recent, requested, req.get("strategic_value", "standard"))

    audit_trail = {
        "deal_id": req.get("deal_id"),
        "requested_by": req.get("requested_by"),
        "requested_discount_pct": requested,
        "deal_arr": req.get("deal_arr"),
        "term_months": req.get("term_months"),
        "justification": req.get("justification"),
        "strategic_value": req.get("strategic_value"),
        "customer_threats": req.get("customer_threats", []),
        "submitted_at": req.get("submitted_at") or datetime.datetime.now(datetime.timezone.utc).replace(tzinfo=None).isoformat() + "Z",
        "compensating_commitments_required": compensating,
        "approver_chain": chain,
        "verdict": "IN_POLICY" if in_policy else "EXCEPTION",
    }

    return {
        "verdict": "IN_POLICY" if in_policy else "EXCEPTION",
        "severity_pct_over_threshold": round(severity, 2),
        "approver_chain": chain,
        "required_compensating_commitments": compensating,
        "precedent_risk": precedent,
        "audit_trail": audit_trail,
        "notes": [
            ("In-policy request — route to standard approver; no compensating commitments required."
             if in_policy else
             "EXCEPTION — the chain must capture each compensating commitment in writing before sign."),
            ("Precedent risk FLAGGED — rebuild the matrix before approving."
             if precedent["flag"] else
             "No precedent flag."),
        ],
    }


def render_markdown(result: dict[str, Any]) -> str:
    out = []
    audit = result["audit_trail"]
    out.append(f"# Exception Routing — {audit['deal_id']}")
    out.append("")
    out.append(f"**Verdict:** `{result['verdict']}` "
               f"(severity: {result['severity_pct_over_threshold']} pts over threshold)")
    out.append("")
    out.append("## Approver chain")
    for i, hop in enumerate(result["approver_chain"], 1):
        out.append(f"{i}. {hop}")
    out.append("")
    if result["required_compensating_commitments"]:
        out.append("## Required compensating commitments (NON-NEGOTIABLE)")
        for c in result["required_compensating_commitments"]:
            out.append(f"- {c}")
        out.append("")
    out.append("## Precedent risk")
    pr = result["precedent_risk"]
    out.append(f"- Similar recent exceptions: **{pr['similar_recent_count']}** (trigger: {pr['trigger_threshold']})")
    out.append(f"- Flag: **{'YES' if pr['flag'] else 'no'}**")
    out.append(f"- Rationale: {pr['rationale']}")
    out.append("")
    out.append("## Audit trail")
    out.append("```json")
    out.append(json.dumps(audit, indent=2))
    out.append("```")
    out.append("")
    out.append("## Notes")
    for n in result["notes"]:
        out.append(f"- {n}")
    return "\n".join(out)


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser(description="Route a discount exception through the policy.")
    ap.add_argument("--input", help="Path to exception request JSON (with policy_matrix + recent_exceptions).")
    ap.add_argument("--output", default="markdown", choices=["markdown", "json"],
                    help="Output format (default: markdown).")
    ap.add_argument("--sample", action="store_true", help="Run with the built-in sample request.")
    args = ap.parse_args(argv)

    if args.sample:
        payload = SAMPLE_INPUT
    elif args.input:
        try:
            with open(args.input, "r", encoding="utf-8") as f:
                payload = json.load(f)
        except Exception as e:
            print(f"ERROR: could not read {args.input}: {e}", file=sys.stderr)
            return 1
    else:
        ap.print_help()
        return 0

    result = route_exception(payload)

    if args.output == "json":
        print(json.dumps(result, indent=2))
    else:
        print(render_markdown(result))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
```

## scripts/policy_linter.py (inlined — save as policy_linter.py to run)

```python
#!/usr/bin/env python3
"""policy_linter.py - Lint a discount matrix for governance defects.

Stdlib-only. Reads the JSON output of discount_matrix_builder.py (or a
hand-authored matrix in the same shape). Returns a ranked findings report:
  BLOCKER  — policy is internally contradictory or unsignable
  MAJOR    — discoverable gaming surface or missing data backing in a critical cell
  MINOR    — stylistic / completeness issue

Lint rules (deterministic):
  L01 BLOCKER  approver_hierarchy_inversion   — lower-tier approves more than higher-tier
  L02 BLOCKER  cell_band_inverted             — min > max in a cell band
  L03 BLOCKER  margin_floor_below_constraint  — cell margin floor < 50%
  L04 MAJOR    coverage_gap                   — cell missing approver_tier
  L05 MAJOR    cliff_edge                     — adjacent ARR/term/payment cells differ by > 10 pts
  L06 MAJOR    strategic_value_undefined      — strategic tier present but no verifiable definition supplied
  L07 MAJOR    inconsistent_margin_floor      — same arr_band has > 5pt floor variance across cells
  L08 MAJOR    thin_data_in_critical_cell     — critical cell (enterprise/strategic) flagged THIN
  L09 MINOR    cell_unreviewed                — n_observed_deals == 0
  L10 MINOR    missing_exception_marker       — high discount cell without exception flag

Usage:
    python policy_linter.py --sample
    python policy_linter.py --input matrix.json
    python policy_linter.py --input matrix.json --output json
"""

from __future__ import annotations

import argparse
import json
import sys
from typing import Any


SAMPLE_INPUT: dict[str, Any] = {
    "profile": "saas",
    "constraints": {
        "min_margin_pct": 70.0,
        "max_discount_pct_without_exception": 35.0,
        "target_nrr": 1.10,
    },
    "strategic_value_definitions_supplied": False,
    "cells": [
        # A clean cell
        {
            "arr_band": "smb", "term_band": "annual", "payment_band": "net30_prepay", "strategic_tier": "standard",
            "approved_discount_min_pct": 0, "approved_discount_max_pct": 15,
            "approver_tier": "AE", "margin_floor_pct": 70,
            "data_backing": {"n_observed_deals": 8, "win_rate": 0.62, "nrr_12mo_observed": 1.05, "thin_data_flag": False},
            "exception_required": False,
        },
        # Approver inversion — Manager allows 25%, Director below allows only 20%
        {
            "arr_band": "mid", "term_band": "annual", "payment_band": "net30_prepay", "strategic_tier": "standard",
            "approved_discount_min_pct": 8, "approved_discount_max_pct": 25,
            "approver_tier": "Sales Manager", "margin_floor_pct": 70,
            "data_backing": {"n_observed_deals": 6, "win_rate": 0.5, "nrr_12mo_observed": 1.10, "thin_data_flag": False},
            "exception_required": False,
        },
        {
            "arr_band": "mid", "term_band": "two_year", "payment_band": "net30_prepay", "strategic_tier": "standard",
            "approved_discount_min_pct": 5, "approved_discount_max_pct": 20,
            "approver_tier": "Director", "margin_floor_pct": 70,
            "data_backing": {"n_observed_deals": 3, "win_rate": 0.4, "nrr_12mo_observed": 1.12, "thin_data_flag": True},
            "exception_required": False,
        },
        # Inverted band (BLOCKER)
        {
            "arr_band": "enterprise", "term_band": "two_year", "payment_band": "net30_prepay", "strategic_tier": "logo",
            "approved_discount_min_pct": 25, "approved_discount_max_pct": 20,
            "approver_tier": "Director", "margin_floor_pct": 65,
            "data_backing": {"n_observed_deals": 2, "win_rate": 0.5, "nrr_12mo_observed": 1.18, "thin_data_flag": True},
            "exception_required": False,
        },
        # Margin floor below constraint (BLOCKER)
        {
            "arr_band": "strategic", "term_band": "multi_year", "payment_band": "net60_plus", "strategic_tier": "lighthouse",
            "approved_discount_min_pct": 25, "approved_discount_max_pct": 48,
            "approver_tier": "CFO + CRO", "margin_floor_pct": 45,
            "data_backing": {"n_observed_deals": 1, "win_rate": 1.0, "nrr_12mo_observed": 1.30, "thin_data_flag": True},
            "exception_required": True,
        },
        # Coverage gap (no approver)
        {
            "arr_band": "enterprise", "term_band": "multi_year", "payment_band": "net45", "strategic_tier": "expansion",
            "approved_discount_min_pct": 15, "approved_discount_max_pct": 36,
            "approver_tier": None, "margin_floor_pct": 64,
            "data_backing": {"n_observed_deals": 0, "win_rate": None, "nrr_12mo_observed": None, "thin_data_flag": True},
            "exception_required": True,
        },
        # High discount with no exception flag (MINOR)
        {
            "arr_band": "enterprise", "term_band": "two_year", "payment_band": "net30_prepay", "strategic_tier": "logo",
            "approved_discount_min_pct": 18, "approved_discount_max_pct": 40,
            "approver_tier": "VP Sales", "margin_floor_pct": 66,
            "data_backing": {"n_observed_deals": 4, "win_rate": 0.5, "nrr_12mo_observed": 1.12, "thin_data_flag": True},
            "exception_required": False,
        },
    ],
}


APPROVER_RANK = {
    "AE": 1, "Sales Manager": 2, "Director": 3, "Director of Sales": 3,
    "VP Sales": 4, "VP": 4, "VP Services": 4, "CFO + CRO": 5, "CFO + COO": 5,
}


def _rank(approver: str | None) -> int:
    return APPROVER_RANK.get(approver or "", 0)


def lint(matrix: dict[str, Any]) -> dict[str, Any]:
    cells = matrix.get("cells", [])
    constraints = matrix.get("constraints", {})
    max_without = float(constraints.get("max_discount_pct_without_exception", 35.0))
    findings: list[dict[str, Any]] = []

    # L01: approver hierarchy inversion across all cells
    # For each pair, if approver_A rank > approver_B rank but approved_max_A < approved_max_B
    # => the lower-rank approver authorizes a higher discount than the higher-rank approver.
    for i, ci in enumerate(cells):
        for cj in cells[i + 1:]:
            ri, rj = _rank(ci.get("approver_tier")), _rank(cj.get("approver_tier"))
            if ri == 0 or rj == 0 or ri == rj:
                continue
            mi, mj = ci["approved_discount_max_pct"], cj["approved_discount_max_pct"]
            # Identify the higher-rank and lower-rank cell, then check inversion.
            if ri > rj:
                higher, lower, mh, ml = ci, cj, mi, mj
            else:
                higher, lower, mh, ml = cj, ci, mj, mi
            if mh < ml:
                findings.append({
                    "rule_id": "L01", "severity": "BLOCKER",
                    "name": "approver_hierarchy_inversion",
                    "detail": (
                        f"{lower['approver_tier']} approves up to {ml}% in "
                        f"({lower['arr_band']}/{lower['term_band']}/{lower['strategic_tier']}), but "
                        f"{higher['approver_tier']} approves only up to {mh}% in "
                        f"({higher['arr_band']}/{higher['term_band']}/{higher['strategic_tier']})."
                    ),
                    "fix": "Raise the higher-rank approver's cap above the lower-rank cap, or demote the lower-rank cap.",
                })

    # L02: inverted bands
    for c in cells:
        if c["approved_discount_min_pct"] > c["approved_discount_max_pct"]:
            findings.append({
                "rule_id": "L02", "severity": "BLOCKER",
                "name": "cell_band_inverted",
                "detail": f"Cell ({c['arr_band']}/{c['term_band']}/{c['payment_band']}/{c['strategic_tier']}) has min {c['approved_discount_min_pct']}% > max {c['approved_discount_max_pct']}%.",
                "fix": "Recompute the band — min must be <= max.",
            })

    # L03: margin floor below sanity (<50%)
    for c in cells:
        if c["margin_floor_pct"] < 50.0:
            findings.append({
                "rule_id": "L03", "severity": "BLOCKER",
                "name": "margin_floor_below_constraint",
                "detail": f"Cell ({c['arr_band']}/{c['term_band']}/{c['strategic_tier']}) margin floor is {c['margin_floor_pct']}% (< 50%).",
                "fix": "Raise the floor, or carve out this cell as an explicit exception band requiring CFO sign.",
            })

    # L04: coverage gap (no approver)
    for c in cells:
        if not c.get("approver_tier"):
            findings.append({
                "rule_id": "L04", "severity": "MAJOR",
                "name": "coverage_gap",
                "detail": f"Cell ({c['arr_band']}/{c['term_band']}/{c['payment_band']}/{c['strategic_tier']}) has no approver_tier assigned.",
                "fix": "Assign a named approver tier per the approver_thresholds table.",
            })

    # L05: cliff edges — same dim differing by > 10 pts on adjacent bands.
    # Compare cells differing only in arr_band (adjacent), then only in term_band, then only in payment.
    ARR_ORDER = ["smb", "mid", "enterprise", "strategic"]
    TERM_ORDER = ["annual", "two_year", "multi_year"]
    PAY_ORDER = ["net30_prepay", "net45", "net60_plus"]

    by_key: dict[tuple, dict[str, Any]] = {}
    for c in cells:
        key = (c["arr_band"], c["term_band"], c["payment_band"], c["strategic_tier"])
        by_key[key] = c

    def _adj(order: list[str], v: str) -> str | None:
        try:
            idx = order.index(v)
            return order[idx + 1] if idx + 1 < len(order) else None
        except ValueError:
            return None

    for key, c in by_key.items():
        arr, term, pay, strat = key
        for dim, order, axis in [(arr, ARR_ORDER, "arr"), (term, TERM_ORDER, "term"), (pay, PAY_ORDER, "payment")]:
            nxt = _adj(order, dim)
            if not nxt:
                continue
            adj_key = (
                nxt if axis == "arr" else arr,
                nxt if axis == "term" else term,
                nxt if axis == "payment" else pay,
                strat,
            )
            adj = by_key.get(adj_key)
            if not adj:
                continue
            delta = abs(adj["approved_discount_max_pct"] - c["approved_discount_max_pct"])
            if delta > 10:
                findings.append({
                    "rule_id": "L05", "severity": "MAJOR",
                    "name": "cliff_edge",
                    "detail": (
                        f"{axis} cliff between ({c['arr_band']}/{c['term_band']}/{c['payment_band']}/{c['strategic_tier']}) "
                        f"max {c['approved_discount_max_pct']}% and ({adj['arr_band']}/{adj['term_band']}/{adj['payment_band']}/{adj['strategic_tier']}) "
                        f"max {adj['approved_discount_max_pct']}% — {delta} pts apart."
                    ),
                    "fix": "Smooth the gradient — large jumps create gaming surfaces (e.g., AE splits a $101K deal into 2x $50.5K to dodge the band).",
                })

    # L06: strategic_value_undefined — if any strategic tier > 'standard' is used and definitions absent
    used_strategic = {c["strategic_tier"] for c in cells if c["strategic_tier"] != "standard"}
    if used_strategic and not matrix.get("strategic_value_definitions_supplied", False):
        findings.append({
            "rule_id": "L06", "severity": "MAJOR",
            "name": "strategic_value_undefined",
            "detail": f"Strategic tiers used ({sorted(used_strategic)}) but no verifiable definition supplied in the matrix.",
            "fix": "Add strategic_value_definitions_supplied=true plus a definitions section: e.g., 'logo = top-20 enterprise in named target list; expansion = signed MSA with named BU expansion path'.",
        })

    # L07: inconsistent margin floor within an arr_band
    by_arr: dict[str, list[float]] = {}
    for c in cells:
        by_arr.setdefault(c["arr_band"], []).append(c["margin_floor_pct"])
    for arr_band, floors in by_arr.items():
        if floors and (max(floors) - min(floors)) > 5:
            findings.append({
                "rule_id": "L07", "severity": "MAJOR",
                "name": "inconsistent_margin_floor",
                "detail": f"Margin floor in arr_band={arr_band} varies by {max(floors) - min(floors):.1f} pts (min {min(floors)}, max {max(floors)}).",
                "fix": "Pick one floor per arr_band — variance > 5 pts suggests the strategic-tier allowance is undisciplined.",
            })

    # L08: thin data in critical cell
    for c in cells:
        if c["arr_band"] in ("enterprise", "strategic") and c.get("data_backing", {}).get("thin_data_flag"):
            findings.append({
                "rule_id": "L08", "severity": "MAJOR",
                "name": "thin_data_in_critical_cell",
                "detail": f"Critical cell ({c['arr_band']}/{c['term_band']}/{c['strategic_tier']}) flagged THIN (n={c['data_backing'].get('n_observed_deals')}).",
                "fix": "Treat band as directional until n>=5; do not publish to AEs as binding without flagging directional.",
            })

    # L09: cell unreviewed (n=0)
    for c in cells:
        if (c.get("data_backing", {}) or {}).get("n_observed_deals", 0) == 0:
            findings.append({
                "rule_id": "L09", "severity": "MINOR",
                "name": "cell_unreviewed",
                "detail": f"Cell ({c['arr_band']}/{c['term_band']}/{c['payment_band']}/{c['strategic_tier']}) has zero observed deals.",
                "fix": "Mark as PROVISIONAL in the matrix doc; revisit at the next quarterly review.",
            })

    # L10: high discount cell w/o exception flag
    for c in cells:
        if c["approved_discount_max_pct"] > max_without and not c.get("exception_required"):
            findings.append({
                "rule_id": "L10", "severity": "MINOR",
                "name": "missing_exception_marker",
                "detail": (
                    f"Cell ({c['arr_band']}/{c['term_band']}/{c['strategic_tier']}) max {c['approved_discount_max_pct']}% "
                    f"exceeds max_without_exception ({max_without}%) but exception_required is False."
                ),
                "fix": "Set exception_required=True so deal-desk routes through exception_router.py.",
            })

    severity_rank = {"BLOCKER": 0, "MAJOR": 1, "MINOR": 2}
    findings.sort(key=lambda f: (severity_rank[f["severity"]], f["rule_id"]))

    counts = {"BLOCKER": 0, "MAJOR": 0, "MINOR": 0}
    for f in findings:
        counts[f["severity"]] += 1

    return {
        "n_cells_linted": len(cells),
        "n_findings": len(findings),
        "counts": counts,
        "verdict": (
            "PASS" if counts["BLOCKER"] == 0 and counts["MAJOR"] == 0
            else "FAIL" if counts["BLOCKER"] > 0
            else "PASS_WITH_WARNINGS"
        ),
        "findings": findings,
    }


def render_markdown(report: dict[str, Any]) -> str:
    out = []
    out.append("# Policy Lint Report")
    out.append("")
    out.append(f"- Cells linted: **{report['n_cells_linted']}**")
    out.append(f"- Findings: **{report['n_findings']}** "
               f"(BLOCKER: {report['counts']['BLOCKER']}, MAJOR: {report['counts']['MAJOR']}, MINOR: {report['counts']['MINOR']})")
    out.append(f"- Verdict: **{report['verdict']}**")
    out.append("")
    if not report["findings"]:
        out.append("No findings. Matrix passes lint.")
        return "\n".join(out)
    out.append("## Findings (ranked)")
    out.append("")
    out.append("| # | Severity | Rule | Detail | Suggested fix |")
    out.append("|---|---|---|---|---|")
    for i, f in enumerate(report["findings"], 1):
        out.append(
            f"| {i} | **{f['severity']}** | `{f['rule_id']}` {f['name']} | {f['detail']} | {f['fix']} |"
        )
    out.append("")
    out.append("## Next steps")
    if report["counts"]["BLOCKER"] > 0:
        out.append("- Resolve every BLOCKER before publishing the matrix to AEs. Blockers indicate the policy is unsignable as written.")
    if report["counts"]["MAJOR"] > 0:
        out.append("- Address MAJOR findings within one policy-review cycle. They surface gaming risk or coverage holes.")
    if report["counts"]["MINOR"] > 0:
        out.append("- Track MINOR findings in the quarterly policy review.")
    return "\n".join(out)


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser(description="Lint a discount matrix for governance defects.")
    ap.add_argument("--input", help="Path to matrix JSON (output of discount_matrix_builder.py).")
    ap.add_argument("--output", default="markdown", choices=["markdown", "json"],
                    help="Output format (default: markdown).")
    ap.add_argument("--sample", action="store_true", help="Run with the built-in sample matrix.")
    args = ap.parse_args(argv)

    if args.sample:
        matrix = SAMPLE_INPUT
    elif args.input:
        try:
            with open(args.input, "r", encoding="utf-8") as f:
                matrix = json.load(f)
        except Exception as e:
            print(f"ERROR: could not read {args.input}: {e}", file=sys.stderr)
            return 1
    else:
        ap.print_help()
        return 0

    report = lint(matrix)

    if args.output == "json":
        print(json.dumps(report, indent=2))
    else:
        print(render_markdown(report))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
```
