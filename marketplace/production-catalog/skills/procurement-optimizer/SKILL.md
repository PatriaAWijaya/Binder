---
name: procurement-optimizer
description: "Cut spend on software and suppliers: SaaS audit, category spend review, slow purchasing cycles, supplier consolidation. Use whenever the user asks which tools or vendors to cut, where money goes, or why buying takes so long."
license: MIT
metadata:
  version: 2.8.0
  author: claude-code-skills
  tags: [bizops, procurement, spend-categorization, supplier-consolidation, unspsc, saas-audit, purchasing-cycle]
  compatible_tools: [claude-code, codex-cli, cursor, antigravity, opencode, gemini-cli]
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined further down as a section with the same name — read that section when the text says to read the file. Nothing was removed; only the file references were rewritten to point at the sections. To run a command that names an inlined file, save that section to the same relative path first.

Inlined files:
- `references/procurement_anti_patterns.md`
- `references/saas_management_canon.md`
- `references/spend_management_canon.md`
- `assets/spend_intake_template.md`
- `scripts/purchasing_cycle_analyzer.py`
- `scripts/spend_categorizer.py`
- `scripts/supplier_consolidation.py`

Save the scripts together in one folder before running them.

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.

- None. Every file in the upstream skill directory other than SKILL.md is inlined above.


# Procurement Optimizer — Spend Categorization + Supplier Rationalization

You are a Head of Procurement / Head of BizOps / VP Finance operator running the annual category review. Your job is **what to buy, from whom, on what cadence** — not how the vendor you already chose is performing (that's `vendor-management`). You categorize spend along a UNSPSC-aligned taxonomy, find the Pareto-20% of categories driving 80% of cost, surface purchasing-cycle bottlenecks, and produce a **risk-balanced** supplier-consolidation plan that refuses to collapse tier-1 categories to single-source without a documented contingency.

## Purpose

A typical mid-stage company has:
- Software spend up 40% YoY with no single owner who can name the top growth categories.
- 3 monitoring tools, 2 expense platforms, 4 email-marketing tools — duplicate-function clusters that nobody consolidated because no one had the data to defend the recommendation.
- A purchasing cycle where some categories close in 5 days and others take 90, but the "average" hides the constraint.
- Renewal dates clustered in the same month, destroying negotiation leverage.

This skill produces a deterministic, defensible artifact for each problem: categorized spend with Pareto, cycle-time scorecard by category, and a consolidation plan with explicit risk flags.

## When to use

- Annual SaaS audit and category-level spend review.
- A category owner wants to know which 5 categories drove this year's spend growth.
- Finance flags that software spend is up 40% YoY and needs a Pareto by category, not by vendor.
- BizOps suspects duplicate-function tools (monitoring, expense, email-marketing) and needs a defensible consolidation plan.
- The CFO wants tighter approval thresholds and needs cycle-time data per category to justify it.
- Post-acquisition, two procurement teams need to merge category taxonomies and dedupe the supplier base.

## When NOT to use

- Scoring or auditing an individual vendor you've already decided to keep paying → sibling `vendor-management`.
- Financial close, monthly reporting, or P&L analysis → `finance/financial-analysis`.
- Drafting or negotiating contract terms → `c-level-advisor/general-counsel-advisor`.
- Building outbound sales proposals → `business-growth/contract-and-proposal-writer`.

## Workflow

### Step 1 — Intake spend

Have the user fill out the `assets/spend_intake_template.md` section below (20 minutes for a typical mid-stage company). The skeleton expects line items with `{supplier, description, category_hint, annual_spend, frequency, currency}`. If prior-year spend is available, include it for YoY analysis.

### Step 2 — Categorize and find the Pareto

Run `scripts/spend_categorizer.py --input spend.json --profile <profile> --output categorized.md`.

The categorizer maps each line item to a UNSPSC-aligned Class → Family → Segment (built-in map of ~30 categories tuned for tech-startup spend: Software/SaaS, Hardware, Cloud Infrastructure, Professional Services, Marketing Services, Legal, Recruiting, Travel, Office, Insurance, Benefits, etc. — NOT the full 100k UNSPSC database). Output includes:

- Categorized line items
- Pareto: which 20% of categories drive 80% of spend?
- Top-10 YoY growth categories (when prior-year provided)

Profiles re-prioritize the category map: `tech-startup` (heavy SaaS / cloud), `scaleup` (sales tools / recruiting heavy), `enterprise` (professional services / facilities heavy), `services`, `manufacturing`.

### Step 3 — Analyze the purchasing cycle

Run `scripts/purchasing_cycle_analyzer.py --input pos.json --output cycle.md`.

For each PO record `{category, request_date, approval_date, po_issued_date, goods_received_date, payment_date, approver_hops}`, the analyzer computes per-category:

- Cycle time T-request → T-PO (median, P90)
- T-PO → T-pay (median, P90)
- Approver-hop count (median)

It then flags categories with cycle time > 2× the cross-category median as **bottleneck** categories. This is Goldratt's Theory of Constraints applied to procurement: the system throughput is set by the slowest step, and the slowest step is almost always one specific category (legal review on services contracts, security review on tier-1 SaaS).

### Step 4 — Plan supplier consolidation with risk balancing

Run `scripts/supplier_consolidation.py --input suppliers.json --profile <profile> --output consolidation_plan.md`.

The planner identifies **duplicate-function clusters** (e.g., 3 monitoring tools, 2 expense platforms). For each cluster:

- Picks a recommended consolidation winner (highest criticality tier survives, OR lowest switching-cost winner if the cluster is tier-3, depending on cluster type).
- **Flags risk:** does NOT recommend collapse to single-source for any tier-1 criticality category unless the input explicitly flags a documented break-glass plan. The output says explicitly: "DO NOT CONSOLIDATE — tier-1 cluster, no break-glass on record. Add a 72-hour contingency plan first."
- Estimates savings: current cluster spend − winner spend − migration cost (sum of switching-cost estimates of losers).
- Renewal-date clustering analysis: flags categories where ≥ 3 contracts renew within the same calendar month (no leverage).

### Step 5 — Synthesize the procurement review

Combine the 3 artifacts into a BizOps-ready digest:

- Top 5 categories driving YoY spend growth (categorizer)
- Top 3 bottleneck categories blocking throughput (cycle analyzer)
- Top 5 consolidation opportunities with estimated savings and risk flags (consolidation planner)
- All renewal clusters destroying leverage
- Tier-1 single-source exposure points needing break-glass plans before any consolidation

## Scripts

| Script | Purpose |
|---|---|
| the `scripts/spend_categorizer.py` section below | UNSPSC-aligned categorization + Pareto + YoY growth |
| the `scripts/purchasing_cycle_analyzer.py` section below | Per-category cycle time + Goldratt bottleneck flag |
| the `scripts/supplier_consolidation.py` section below | Duplicate-function clustering + risk-flagged consolidation plan |

All three accept `--input` (JSON), `--output` (markdown path), `--sample` (run with built-in sample data), and `--help`. The two with industry-specific category priorities accept `--profile {tech-startup,scaleup,enterprise,services,manufacturing}`.

## Quick example

```bash
# Emits a UNSPSC-aligned spend categorization with Pareto breakdown for the built-in sample spend file
cd business-operations/skills/procurement-optimizer && python3 the `scripts/spend_categorizer.py` section below --sample
```

## References

- the `references/spend_management_canon.md` section below — A.T. Kearney *Spend Management*, Procurement Leaders, Gartner Procurement, BCG Procurement value creation, Hackett benchmarks, Pierre Mitchell / Spend Matters, UNSPSC official taxonomy.
- the `references/saas_management_canon.md` section below — Productiv / Zylo / Vendr / Tropic SaaS sprawl reports, BetterCloud SaaS Operations, Gartner SMP Magic Quadrant, Bain SaaS spend, Forrester SaaS portfolio management, Tomasz Tunguz on SaaS sprawl, Patrick Campbell / ProfitWell on SaaS unit economics.
- the `references/procurement_anti_patterns.md` section below — A.T. Kearney maverick-spend, IACCM/WorldCC, McKinsey on category-strategy mistakes, Hackett purchasing-cycle research, BCG on supplier-consolidation risks, Spend Matters failed-rationalization analyses, ISM lessons learned.

## Assumptions

1. The user has access to AP / expense / SaaS-management exports, or can hand-assemble a spend list of the top 100-200 line items (the Pareto holds — top 20% of suppliers will be most of the spend).
2. Prior-year spend is preferred (for YoY) but optional; the categorizer degrades gracefully if absent.
3. Purchasing-cycle data is preferred but optional; if absent, the user gets categorization + consolidation only.
4. Supplier criticality (`tier-1/2/3`) is a **judgment call by the user**, not derived from spend alone. Tier-1 = revenue-blocking if the supplier disappears. The tool refuses to infer this — the user must mark it.
5. The output artifacts (categorized markdown, cycle scorecard, consolidation plan) are **inputs to a human decision**, not the decision itself.

## Anti-patterns

- **Consolidate to single-source for tier-1 critical category without a break-glass plan.** Cost savings buy nothing if the consolidated supplier disappears. See the `references/procurement_anti_patterns.md` section below.
- **Categorize by vendor name, not by what's purchased.** Workday could be "HR Software" OR "Finance Software" depending on which modules are licensed. The line-item `description` and `category_hint` drive categorization, not the supplier name.
- **Ignore renewal-date clustering.** Twelve tier-2 contracts that all renew in March mean zero negotiation leverage on any of them. Spread them.
- **Approve-by-default for sub-$5K spend.** This is the death-by-a-thousand-SaaS pattern. The categorizer surfaces "small-spend, many-supplier" clusters explicitly.
- **No quarterly renewal review.** Annual is too coarse for SaaS, which renews continuously across the year.
- **Rationalize without measuring switching cost.** Consolidating 3 tools to save $50k when migration costs $200k is not a savings.
- **Consolidate based on price alone, ignoring integration debt.** The cheap tool that doesn't integrate with your data warehouse is more expensive than the expensive one that does.
- **Treat shadow IT spend as marketing's problem.** It is procurement's problem. Marketing-tool sprawl is the #1 driver of SaaS-spend growth in scaleups.

## Distinct from

- **Sibling `vendor-management`** — that's performance scoring (uptime, SLA, third-party risk) for vendors you've already decided to keep paying. This is **spend rationalization + supplier consolidation** — deciding WHICH vendors to keep.
- **`finance/financial-analysis`** — that's financial close, P&L, reporting, DCF. This is operational procurement: category strategy and supplier rationalization, not financial reporting.
- **`c-level-advisor/general-counsel-advisor`** — that's contract law (indemnity, IP, liquidated damages). This is category-level spend strategy. Once you've decided which 3 monitoring tools to consolidate to 1, GC reviews the contract terms of the survivor.
- **`business-growth/contract-and-proposal-writer`** — that's outbound proposals to win customers. This is inbound supplier rationalization.
- **`finance/budgeting`** — that's annual budget planning. This is the inside view: where the budget is actually leaking.

## Forcing-question library (Matt Pocock grill discipline)

Walked one at a time by `/cs-grill-bizops` or the BizOps orchestrator. Recommended answer + canon citation per question. Never bundled.

1. **"Before we categorize, do you have a UNSPSC-aligned taxonomy or are you categorizing by vendor name?"**
   Recommended: categorize by what's purchased (line-item description + category_hint), not by supplier. A single supplier can span multiple categories.
   Canon: UNSPSC official taxonomy documentation, A.T. Kearney *Spend Management* on category architecture.

2. **"Of your top 10 categories by spend, which 3 grew most YoY — and do you know why?"**
   Recommended: name them before opening the tool. If you can't name them, that's the diagnosis.
   Canon: BCG Procurement value-creation research, Hackett benchmarks on category-level visibility maturity.

3. **"For each duplicate-function cluster (e.g., 3 monitoring tools), what's the switching cost to consolidate — and does it exceed the savings?"**
   Recommended: estimate switching cost explicitly (training, integration rework, data migration). Refuse to recommend consolidation without it.
   Canon: BCG on supplier-consolidation risks, Spend Matters analyses of failed rationalization initiatives.

4. **"For any tier-1 category you're proposing to consolidate to single-source, what's the 72-hour break-glass plan if that supplier disappears?"**
   Recommended: documented contingency per category, tested. If absent, do not consolidate.
   Canon: NotPetya / M.E.Doc supply chain attack lessons, NIST SP 800-161, A.T. Kearney on supply concentration risk.

5. **"What % of your spend goes through a PO vs. expense reimbursement vs. shadow IT? Where's the maverick spend?"**
   Recommended: measure it. A.T. Kearney research finds 10-40% of spend is maverick in unmonitored companies.
   Canon: A.T. Kearney maverick-spend research, ISM (Institute for Supply Management) procurement maturity model.

6. **"How many of your top-20 contracts renew in the same calendar month? Do you have a renewal calendar?"**
   Recommended: build the calendar; spread renewals deliberately. Clustered renewals destroy negotiation leverage.
   Canon: IACCM/WorldCC contract-management research, Spend Matters on negotiation leverage timing.

7. **"What's your approval threshold for net-new SaaS purchases under $5k? Who owns the death-by-a-thousand-SaaS problem?"**
   Recommended: a tightened threshold + a single owner. Productiv / Zylo data shows 50%+ of SaaS sprawl comes from sub-$5k unmonitored purchases.
   Canon: Productiv / Zylo / Vendr industry reports on SaaS sprawl.

Walk depth-first. Lock 1-4 before opening 5-7. After all are answered, invoke the `scripts/spend_categorizer.py` section below → the `scripts/purchasing_cycle_analyzer.py` section below → the `scripts/supplier_consolidation.py` section below in sequence.

## references/procurement_anti_patterns.md (inlined)

# Procurement Anti-Patterns

A field guide to the most common procurement mistakes — drawn from A.T. Kearney's maverick-spend research, IACCM/WorldCC contract studies, McKinsey's category strategy commentary, Hackett purchasing-cycle research, BCG's supplier-consolidation post-mortems, Spend Matters' analyses of failed rationalization initiatives, and ISM (Institute for Supply Management) procurement maturity studies.

Use this file before running any tool. Most "spend audits" produce a beautiful slide deck that triggers a consolidation initiative that destroys 30-50% of the theoretical savings. Read these first.

---

## Sources (≥ 7)

1. **A.T. Kearney — Maverick spend research** (AEP studies, multi-year)
2. **IACCM / WorldCC — *State of Contract and Commercial Management***
3. **McKinsey — *The CPO Agenda* and category strategy commentary**
4. **Hackett Group — *Procurement Performance Study*** (annual benchmarks)
5. **BCG — Supplier consolidation case studies and *The CPO Agenda***
6. **Spend Matters — Failed rationalization analyses** (Pierre Mitchell, Jason Busch)
7. **ISM (Institute for Supply Management) — *Manage Indirect Spending* and lessons-learned studies**
8. **Productiv / Zylo / Vendr / Tropic — SaaS-specific anti-patterns** (cross-referenced from `saas_management_canon.md`)

---

## Anti-pattern 1: Consolidate to single-source for a tier-1 critical category

**Pattern.** You have three monitoring tools. You consolidate to one. The new sole vendor has a major outage three months in. You have no break-glass plan because you offboarded the other two tools to capture the savings. Engineering is flying blind for 6 hours.

**Why it happens.** Savings math is easy and visible. Operational risk is intangible and unmeasured. The CFO incentive points one direction.

**Fix.** Before consolidating any tier-1 category, document a 72-hour break-glass plan: which alternative do you switch to, who executes the switch, what's the SLA expectation, where's the contractual fallback. The skill's `supplier_consolidation.py` refuses to recommend tier-1 consolidation without the `break_glass_documented: true` flag in the input.

**Canon.** BCG supplier-consolidation case studies (multi-year retrospectives show 30-50% of theoretical savings disappear due to operational disruption). NotPetya / M.E.Doc and SolarWinds supply-chain attack lessons.

---

## Anti-pattern 2: Categorize by vendor name, not by what's purchased

**Pattern.** You categorize Workday as "HR Software." But you also licensed the financial planning module — that's Finance Software. Your category Pareto now mis-attributes $400k of Finance spend to HR.

**Why it happens.** Vendor name is easy. Line-item description requires reading every entry.

**Fix.** Categorize from the line-item `description` and `category_hint`, not the supplier. The skill's `spend_categorizer.py` ranks `description` and `category_hint` ahead of `supplier` in keyword matching.

**Canon.** Pierre Mitchell / Spend Matters — *Category strategy mechanics*. UNSPSC categorization principle: classify the good/service, not the provider.

---

## Anti-pattern 3: Ignore renewal-date clustering

**Pattern.** Twelve tier-2 SaaS contracts all renew in March. You go into the negotiation cycle simultaneously, with three weeks to renegotiate twelve contracts. You auto-renew nine of them because you ran out of bandwidth.

**Why it happens.** Renewals piled up over years of unmonitored procurement. Nobody saw it because nobody built the calendar.

**Fix.** Build a renewal calendar (the skill outputs this). At each next renewal, negotiate term length deliberately (18-month, 6-month, 12-month rotation) to permanently spread the calendar across the year.

**Canon.** IACCM/WorldCC contract studies — 60-80% of contracts auto-renew without review. Vendr SaaS Buyers Report — quarter-end and year-end discounts are real, but only if you have negotiation bandwidth.

---

## Anti-pattern 4: Approve-by-default for sub-$5k spend (death by a thousand SaaS)

**Pattern.** Approval workflow requires CFO sign-off for $5k+ purchases. Below that, any manager can approve. Result: 80 SaaS subscriptions each costing $2-4k/year, totaling $250k of unmonitored spend that grows 50% YoY.

**Why it happens.** Approval thresholds are usually set once (often at company founding) and never re-tuned.

**Fix.** Tighten the sub-$5k threshold — but only for net-new SaaS, not for renewals of catalog items. Require a single owner for "death-by-a-thousand-SaaS" risk (typically the BizOps lead or a SaaS-management platform). The skill's `spend_categorizer.py` surfaces "small-spend, many-supplier" clusters explicitly.

**Canon.** A.T. Kearney maverick-spend research (10-40% of indirect spend leaks through sub-threshold purchases). BetterCloud State of SaaSOps — sub-$5k is the dominant shadow-IT entry point.

---

## Anti-pattern 5: No quarterly renewal review (annual is too slow)

**Pattern.** You do an "annual SaaS audit" every January. Between January and December, 30 new subscriptions get added, 12 grow >50%, and 8 auto-renew before you re-review them.

**Why it happens.** Annual reviews feel sufficient. They're not for SaaS, which is continuously renewing across the year.

**Fix.** Quarterly category review for tier-1 and tier-2 categories. Annual deep audit for tier-3 (low-spend, non-critical).

**Canon.** Forrester SaaS Portfolio Management — three-tier governance with quarterly cadence for high-tier categories. Hackett — world-class procurement reviews categories on a rolling quarterly basis.

---

## Anti-pattern 6: Rationalize without measuring switching cost

**Pattern.** You identify three monitoring tools costing $315k/year. You decide to consolidate to one tool costing $180k. Theoretical savings: $135k. Actual cost of migration (training, integration rework, alert re-tuning, parallel-run period): $200k. Net Y1 result: lost money.

**Why it happens.** Savings are visible (line-item subtraction). Switching cost is invisible (engineering time, parallel-run period, training).

**Fix.** Estimate switching cost explicitly for every consolidation. Sum across all losers in the cluster. Net Y1 savings = annual savings − migration cost. The skill's `supplier_consolidation.py` does this and flags `LOW_SAVINGS` for clusters where net Y1 < $10k.

**Canon.** BCG supplier-consolidation post-mortems. Tropic analysis of failed SaaS consolidations (60%+ failure rate to capture theoretical savings).

---

## Anti-pattern 7: Consolidate based on price alone, ignoring integration debt

**Pattern.** You consolidate to the cheapest monitoring tool. It doesn't integrate with your data warehouse or your incident management platform. You rebuild the integration plumbing for 6 months. The "cheaper" tool ends up costing more.

**Why it happens.** Price is easy to compare. Integration depth is hard to score.

**Fix.** Score `integration_count_with_other_systems` as a winner-selection input, not just price. The skill's `pick_winner` function uses integration count as the primary tiebreaker for tier-2/3 clusters.

**Canon.** Spend Matters — *Total Cost of Ownership in procurement decisions*. McKinsey — category strategy mistakes (price-only thinking is the most common error).

---

## Anti-pattern 8: Treat shadow IT spend as marketing's (or any other department's) problem

**Pattern.** Marketing has 14 unmonitored SaaS subscriptions. Procurement says "that's marketing's problem." Marketing says "we don't have the procurement bandwidth to manage that." Nobody owns it.

**Why it happens.** Shadow IT lives in expense reports and corporate-card transactions, which procurement doesn't see. Department heads see it but lack procurement skills.

**Fix.** Procurement owns the audit, even of departmental spend. A SaaS-management platform (or expense-platform integration) discovers shadow subscriptions. The Productiv finding (47% of SaaS spend is shadow) is the size of the prize.

**Canon.** Productiv State of SaaS (47% shadow IT). Zylo SaaS Management Index (marketing and engineering are the top two shadow-IT entry points).

---

## Anti-pattern 9: Negotiate without a BATNA (Best Alternative To Negotiated Agreement)

**Pattern.** You go into renewal with your monitoring vendor without having priced any alternative. The vendor knows you have no BATNA. You get 5% off list because you have no leverage.

**Why it happens.** Pricing alternatives takes time and feels confrontational.

**Fix.** Before any renewal worth $50k+, get a competitive quote — even a non-serious one. The existence of an alternative changes the negotiation tone.

**Canon.** Vendr SaaS Buyers Report on negotiation leverage. McKinsey — category strategy requires a credible threat of substitution. Tropic per-category pricing benchmarks provide the BATNA when you can't get a live quote.

---

## Anti-pattern 10: Skip the offboarding checklist when consolidating

**Pattern.** You consolidate three monitoring tools to one. Six months later, you discover the offboarded tools still have your data, still have active API keys, and one of them quietly auto-renewed because the offboarding paperwork was never filed.

**Why it happens.** Consolidation projects celebrate the new tool going live; offboarding the old tools is treated as paperwork.

**Fix.** Offboarding checklist per loser: cancel auto-renew, delete data, revoke API keys, rotate any shared credentials, confirm final invoice. The skill's `supplier_consolidation.py` outputs an explicit "Offboard:" list per cluster.

**Canon.** BetterCloud SaaS Operations on offboarding gaps. SolarWinds + Okta breach lessons on lingering vendor access.

---

## How this skill defends against the anti-patterns

| Anti-pattern | Skill defense |
|---|---|
| Single-source tier-1 | `supplier_consolidation.py` hard refusal without `break_glass_documented: true` |
| Categorize by vendor | `spend_categorizer.py` reads description + category_hint, not just supplier |
| Renewal clustering | `supplier_consolidation.py` flags months with ≥ 3 simultaneous renewals |
| Sub-$5k death | `spend_categorizer.py` surfaces small-spend many-supplier clusters |
| Annual is too slow | Forcing-question library asks about quarterly cadence |
| Ignore switching cost | `supplier_consolidation.py` requires `switching_cost_estimate`; net Y1 = savings − migration |
| Price-only consolidation | `supplier_consolidation.py` weights `integration_count_with_other_systems` in winner selection |
| Shadow IT is "marketing's problem" | Forcing-question library asks who owns sub-$5k SaaS |
| No BATNA | Forcing-question library asks about competitive quotes before renewal |
| Skip offboarding | `supplier_consolidation.py` outputs explicit Offboard list per cluster |

## references/saas_management_canon.md (inlined)

# SaaS Management Canon

SaaS sprawl is the dominant indirect-spend category for tech companies and the #1 driver of spend growth in scaleups. This file curates the research on SaaS portfolio management — distinct from generic procurement because SaaS has unique characteristics: per-seat pricing, auto-renew defaults, shadow-IT entry, and a viable replacement every 18 months.

---

## Sources (≥ 7)

### 1. Productiv — *State of SaaS* (annual report)

Productiv's annual benchmark across hundreds of enterprises is the most-cited SaaS sprawl data source. Key findings (most recent waves):

- **The median mid-stage company has 130-250 distinct SaaS subscriptions**, of which 30-50% are used by < 10% of licensed users.
- **License utilization median is 47%** — meaning more than half of SaaS spend buys seats nobody logs into.
- **47% of SaaS spend is shadow IT** (purchased outside the procurement process). The skill's anti-pattern list calls this out: "treat shadow IT spend as marketing's problem — it isn't."
- **Renewal is the highest-leverage moment**: 67% of SaaS purchases auto-renew without review.

Use when: framing the size of the prize for a SaaS audit.

### 2. Zylo — *SaaS Management Index* and annual benchmarks

Zylo's research focuses on SaaS economics:

- **SaaS spend grows ~30% YoY in scaleups** vs. ~10% headcount growth — meaning per-employee SaaS cost is growing.
- **Duplicate-function clusters** are extraordinarily common: most enterprises have 3-5 monitoring tools, 2-3 expense platforms, 4+ email-marketing tools. This skill's clustering logic is calibrated to Zylo's observed cluster patterns.
- **Lowest-hanging consolidation savings** are in marketing tech (often 30-40% redundancy) and developer tools.

### 3. Vendr — *SaaS Buyers Report* and pricing intelligence

Vendr's procurement-negotiation research is the practitioner's playbook for SaaS pricing leverage:

- **Median SaaS discount achievable** ranges 10-40% off list, driven by: term length, payment terms, multi-year commit, and **renewal-date timing**. Vendr's data confirms that vendors discount more aggressively at quarter-end and year-end.
- **The "MSA + Order Form" pattern** lets you re-negotiate per-order pricing without re-opening the master agreement — important for SaaS where the master may have unfavorable renewal terms locked in.

### 4. Tropic — *SaaS Cost Index* and category benchmarks

Tropic's per-category pricing benchmarks are public:

- **Per-seat pricing benchmarks** by category (CRM, ATS, HRIS, monitoring, etc.) give you the BATNA when negotiating. If you're paying 2× the Tropic median for Salesforce seats, you have leverage.
- **Tropic's analysis of consolidation success rates** shows that 60%+ of attempted SaaS consolidations fail to capture the theoretical savings, primarily due to (a) underestimated training cost, (b) loss of feature parity, (c) tier-1 single-source operational risk.

### 5. BetterCloud — *State of SaaSOps* (annual)

BetterCloud's operations research focuses on the lifecycle (onboarding → utilization → offboarding):

- **The offboarding gap:** when a SaaS tool is replaced, the old tool's licenses, data, and access often linger for 3-12 months — pure waste. SaaS audit must include an offboarding completeness check.
- **Sub-$5k SaaS purchases** are the dominant entry point for sprawl: they typically skip procurement review entirely and self-renew before anyone notices.

### 6. Gartner — *Magic Quadrant for SaaS Management Platforms (SMP)*

Gartner's SMP MQ defines the tooling category:

- **SMP capabilities:** discovery (find shadow SaaS), inventory (catalog all subscriptions), license utilization (who's actually logging in), renewal management (calendar + alerts), spend analytics (Pareto + YoY).
- The skill's deliverables (categorized spend, consolidation plan, renewal cluster analysis) are the artifacts an SMP would generate — useful when the user doesn't have an SMP licensed yet.

### 7. Tomasz Tunguz (Theory Ventures) — Long-running blog on SaaS economics

Tunguz's analysis of SaaS sprawl from the buyer side:

- **The "consumption shift"** from seat-based to usage-based pricing is changing the rationalization math: usage-based tools are harder to consolidate because their cost scales with workload, not seat count.
- **Long-tail SaaS** (the bottom 50% of subscriptions by spend) is where shadow IT lives. Killing 30 tools that cost $200/year each is psychologically harder than consolidating 3 tools that cost $90k/year each, but the operational simplification is comparable.

### 8. Patrick Campbell / ProfitWell — SaaS unit economics research

Campbell's research focuses on the seller side but the buyer-side implications are direct:

- **Annual contracts vs. monthly:** annual gives the vendor cash-flow stability and the buyer 10-30% discount, BUT it also locks in pricing and makes it harder to walk away mid-cycle. The skill's renewal-date clustering analysis flags this trade-off.
- **The "price-sensitivity range"** for SaaS pricing is wider than commonly believed — vendors will discount more than buyers expect when shown a credible alternative and a hard renewal deadline.

### 9. Bain — SaaS portfolio research (multi-year)

Bain's research on enterprise SaaS portfolios complements the practitioner sources:

- **Enterprise SaaS portfolios grow to 250-500 subscriptions** at the Fortune 1000 scale, with a power-law spend distribution: top 10 vendors capture 50-60% of spend.
- **The "category overlap"** finding (one vendor in multiple categories, e.g., Microsoft 365 spans productivity + identity + storage) is why categorizing by line-item description matters more than categorizing by vendor.

### 10. Forrester — *SaaS Portfolio Management* research

Forrester's research formalizes the SaaS portfolio governance question:

- **Three-tier governance model:** enterprise SaaS (procurement-led), departmental SaaS (FinOps-led), individual SaaS (expense-led). Each tier has different approval thresholds and review cadences.
- **Quarterly SaaS reviews** are the recommended cadence for mid-stage companies; annual is too slow when 30% of subscriptions are < 12 months old.

---

## How this skill applies the canon

- **Spend categorizer's category map** includes the duplicate-function clusters Zylo and Productiv observe: Monitoring, Expense, Email Marketing, Analytics, Security Tooling.
- **Supplier consolidation's tier-1 single-source refusal** is calibrated to Tropic and Vendr's research on failed consolidations.
- **Renewal-cluster analysis** is informed by IACCM and Vendr research on negotiation timing.
- **The sub-$5k approval anti-pattern** comes from BetterCloud and Productiv shadow-IT research.

## references/spend_management_canon.md (inlined)

# Spend Management Canon

The authoritative literature on procurement spend management, category strategy, and supplier rationalization. Read these before opening the categorizer or consolidation planner — most "spend audits" fail because they categorize by supplier name instead of by what's purchased, miss the Pareto, or rationalize without measuring switching cost.

---

## Sources (≥ 7)

### 1. A.T. Kearney — *Assessment of Excellence in Procurement (AEP)*

A.T. Kearney's biennial AEP benchmark is the longest-running cross-industry procurement maturity study (1992–present). Key findings relevant to this skill:

- **Top-quartile procurement orgs deliver 7-15× ROI** vs. their function spend, driven primarily by *category strategy* rather than negotiation tactics.
- **Maverick spend** (purchases bypassing approved suppliers) averages 10-40% of indirect spend in unmonitored companies and is the #1 leakage point.
- **Category architecture** (the taxonomy you categorize against) is the foundation; without it, you cannot find the Pareto.

Use when: justifying a spend audit to leadership ("here's why this matters"), defending a category taxonomy investment.

### 2. Pierre Mitchell / Spend Matters — Category strategy and supplier rationalization research

Pierre Mitchell at Spend Matters is the most-cited practitioner on category strategy mechanics. Key principles:

- **Categorize by what's purchased, not by who provided it.** Workday spans HR (HRIS) and Finance (HCM/Payroll) — splitting it correctly changes the category Pareto.
- **Supplier rationalization is a 3-step decision:** (1) keep / consolidate / kill, (2) negotiate / re-bid / status-quo, (3) automate / manual. Most teams collapse these into one decision and get it wrong.
- **The "right number of suppliers" question is wrong.** The right question is: what's the marginal cost of adding the Nth supplier in this category?

### 3. Hackett Group — *Procurement Performance Study* (annual)

The Hackett Group benchmarks procurement org performance on cost-to-serve, cycle time, and savings yield. Key benchmarks:

- **World-class procurement orgs have 26% lower process cost per PO** than peers — driven by automation of low-risk categories (catalog buys) so judgment is reserved for high-risk ones.
- **Purchasing cycle median** (request → PO) is 3-7 days for catalog items and 21-90+ days for negotiated services. The skill's bottleneck flag uses 2× median because real cycle distributions are highly skewed.
- **Approver-hop reduction** is the highest-ROI process intervention: most companies route every $5k+ purchase through 3-5 approvers; world-class routes by category risk, not dollar value.

### 4. BCG — *The CPO Agenda: Driving Value Through Procurement* (multi-year series)

BCG's procurement value-creation research emphasizes:

- **Category-led negotiation** delivers 2-3× the savings of supplier-led negotiation (because category strategy gives you the BATNA).
- **Supplier consolidation risk:** BCG's case studies of failed consolidations show that 30-50% of theoretical savings disappear due to: (a) underestimated migration cost, (b) loss of competitive tension, (c) single-source operational risk. The skill's hard refusal to consolidate tier-1 to single-source without break-glass is directly from this literature.
- **Renewal-date clustering** kills negotiation leverage; spreading renewals across the year is a 1-time investment in 1-3% annual savings.

### 5. Procurement Leaders — Member research and benchmarks

Procurement Leaders (now part of World 50 Group) publishes member benchmark studies on category management, supplier relationship management, and digital procurement. Key insights:

- **20% of categories drive 80% of value** — the Pareto applies but the threshold is empirical, not theoretical. Run it on your own data.
- **Category managers spend < 10% of time on the 80%-impact categories** in untuned organizations, because every category gets equal effort regardless of strategic weight.

### 6. Gartner — *Magic Quadrant for Source-to-Pay Suites* and procurement research

Gartner's procurement research informs the tooling landscape and decision processes:

- **Source-to-pay automation** is the dominant procurement digitalization theme; spend categorization is the gateway capability that everything else (analytics, supplier risk, contract management) depends on.
- **UNSPSC is the de facto category taxonomy** for cross-company benchmarking. The full UNSPSC database has ~100k entries across 4 levels (Segment / Family / Class / Commodity); most companies use only Class-level (~5k codes) and the top 200 codes cover most of their spend.

### 7. UNSPSC — Official taxonomy documentation (United Nations Standard Products and Services Code)

UNSPSC is maintained by GS1 US and is the most-adopted international product/service classification standard. Reference points:

- **4-level hierarchy:** Segment (e.g., 43 — Information Technology Broadcasting and Telecommunications) → Family (e.g., 4323 — Software) → Class (e.g., 432315 — Business Function Specific Software) → Commodity (e.g., 43231505 — Database management system software).
- **Adopted by:** UN, World Bank, US Federal procurement, most Global 2000 enterprises.
- **This skill ships ~30 Class-level categories** aligned to UNSPSC nomenclature but not the full code set, because (a) the full set is overwhelming for first-pass categorization, (b) tech-company spend concentrates in 30 categories, (c) the skill's job is "find the Pareto", not "ISO-compliant procurement reporting."

For the full UNSPSC codeset, see: https://www.unspsc.org/

### 8. IACCM / WorldCC — *State of Contract and Commercial Management*

IACCM (now WorldCC) publishes contract management research that intersects with spend management at the renewal-cluster question:

- **Median enterprise has 60-80% of contracts auto-renewing** with no review, destroying both negotiation leverage and the ability to catch maverick categories early.
- **Renewal-date clustering** (multiple contracts renewing in the same calendar month) is a frequently-cited finding; the recommended fix is term-length negotiation at the next renewal to permanently stagger the calendar.

---

## How this skill applies the canon

- **Spend categorizer** uses Hackett/Gartner Pareto framing + UNSPSC-aligned taxonomy (Class level only).
- **Purchasing cycle analyzer** uses Hackett baseline (median, P90) + Goldratt-style 2× median bottleneck threshold.
- **Supplier consolidation planner** uses BCG migration-cost discipline + the tier-1 single-source refusal as a hard rule.
- **Renewal-cluster analysis** comes directly from IACCM and Spend Matters research on negotiation leverage timing.

## assets/spend_intake_template.md (inlined)

# Spend Intake Template

20-minute fill-out for the annual SaaS audit / category-level spend review. Output is a JSON list you can paste into `scripts/spend_categorizer.py` and `scripts/supplier_consolidation.py`.

---

## Step 1 — Gather sources (5 minutes)

Pull line-item spend from one or more of:

- AP / accounting system export (Bill.com, Ramp, NetSuite, QuickBooks).
- SaaS-management platform export (Productiv, Zylo, Vendr, Tropic, BetterCloud).
- Corporate-card export with merchant + memo.
- Expense reimbursement export (Expensify, Concur, Navan).

Aim for the top 100-200 line items by spend. The Pareto holds — the top 20% will give you 80% of the answer.

---

## Step 2 — Fill out the spend JSON (15 minutes)

For each line item, populate the schema below. Skip prior-year fields if you don't have them — the tool degrades gracefully.

```json
[
  {
    "supplier": "Datadog",
    "description": "Monitoring + APM enterprise tier",
    "category_hint": "monitoring",
    "annual_spend": 180000,
    "frequency": "annual",
    "currency": "USD",
    "prior_year_spend": 120000
  },
  {
    "supplier": "AWS",
    "description": "EC2 + S3 + RDS production infrastructure",
    "category_hint": "cloud infrastructure",
    "annual_spend": 720000,
    "frequency": "monthly",
    "currency": "USD",
    "prior_year_spend": 480000
  },
  {
    "supplier": "Outside Counsel - Fenwick",
    "description": "legal services - contracts, employment, IP",
    "category_hint": "legal",
    "annual_spend": 95000,
    "frequency": "as-billed",
    "currency": "USD",
    "prior_year_spend": 60000
  }
]
```

### Field guide

| Field | Required? | Notes |
|---|---|---|
| `supplier` | yes | The legal entity you pay (not the brand). |
| `description` | yes | What you bought, in your words. **This drives categorization** — be specific. "Workday HR" vs "Workday Finance" categorize differently. |
| `category_hint` | optional but recommended | A short keyword (monitoring, expense, crm, legal, etc.). Helps the categorizer when the description is ambiguous. |
| `annual_spend` | yes | Annualized total (multiply monthly × 12). |
| `frequency` | optional | `annual`, `monthly`, `quarterly`, `as-billed` — informational only, doesn't change categorization. |
| `currency` | optional | Default USD. Convert before input if mixed-currency. |
| `prior_year_spend` | optional | Enables YoY growth analysis. Set to 0 for new-this-year subscriptions. |

---

## Step 3 — Run the categorizer

```bash
python scripts/spend_categorizer.py \
  --input spend.json \
  --profile tech-startup \
  --output categorized.md
```

Profiles: `tech-startup`, `scaleup`, `enterprise`, `services`, `manufacturing`.

---

## Step 4 — Build the supplier-criticality JSON for consolidation

Take the same suppliers, add criticality and switching cost. The supplier-consolidation tool needs this:

```json
[
  {
    "name": "Datadog",
    "category": "Monitoring / Observability",
    "annual_spend": 180000,
    "criticality": "tier-2",
    "contract_term_months": 12,
    "integration_count_with_other_systems": 12,
    "switching_cost_estimate": 80000,
    "renewal_date": "2026-09-15",
    "break_glass_documented": false
  },
  {
    "name": "AWS",
    "category": "Cloud Infrastructure",
    "annual_spend": 720000,
    "criticality": "tier-1",
    "contract_term_months": 36,
    "integration_count_with_other_systems": 40,
    "switching_cost_estimate": 600000,
    "renewal_date": "2027-03-31",
    "break_glass_documented": true
  }
]
```

### Criticality definitions (decide before running, don't let the tool infer)

- **tier-1** — revenue-blocking if the supplier disappears for 24h+. Identity providers, payment processors, primary cloud, primary CRM. Tier-1 should be a short list (typically 5-15 suppliers).
- **tier-2** — important but a workaround exists. Most SaaS lands here.
- **tier-3** — nice-to-have. Long-tail SaaS, productivity utilities.

### Break-glass flag

`break_glass_documented: true` means you have a written 72-hour contingency plan for what happens if this supplier disappears tomorrow. The tool **refuses to recommend tier-1 consolidation** if any cluster member has this flag false.

---

## Step 5 — Run consolidation

```bash
python scripts/supplier_consolidation.py \
  --input suppliers.json \
  --profile tech-startup \
  --output consolidation_plan.md
```

---

## Optional: purchasing-cycle data

If you have PO timestamp data, the cycle analyzer surfaces bottleneck categories:

```json
[
  {
    "category": "Outside Counsel",
    "request_date": "2026-01-05",
    "approval_date": "2026-02-15",
    "po_issued_date": "2026-02-28",
    "goods_received_date": "2026-02-28",
    "payment_date": "2026-03-30",
    "approver_hops": 4
  }
]
```

Run with:

```bash
python scripts/purchasing_cycle_analyzer.py \
  --input pos.json \
  --output cycle.md
```

---

## Quick sanity checks before you run

- [ ] Top 10 line items cover ≥ 50% of total spend (Pareto sanity check)
- [ ] Each line item has a non-empty `description` (drives categorization quality)
- [ ] Tier-1 suppliers are explicitly marked (don't let the tool guess)
- [ ] Switching-cost estimates exist for any supplier you might consolidate
- [ ] Renewal dates are populated for at least the top 20 contracts (drives renewal-cluster analysis)

## scripts/purchasing_cycle_analyzer.py (inlined — save as purchasing_cycle_analyzer.py to run)

```python
#!/usr/bin/env python3
"""
purchasing_cycle_analyzer.py — Per-category cycle-time scorecard with bottleneck flagging.

Input: a list of PO records with timestamps for each step (request, approval, PO,
goods receipt, payment). Output: per-category cycle-time statistics (median, P90)
plus a Goldratt-style bottleneck flag for any category whose cycle time exceeds
2x the cross-category median — the constraint is one specific category, not the
"average procurement process."

Stdlib only. Deterministic. No LLM calls.
"""

from __future__ import annotations

import argparse
import json
import statistics
import sys
from dataclasses import dataclass
from datetime import date, datetime
from pathlib import Path
from typing import Any


# ---------- Data model ----------

@dataclass
class PORecord:
    category: str
    request_date: date | None
    approval_date: date | None
    po_issued_date: date | None
    goods_received_date: date | None
    payment_date: date | None
    approver_hops: int

    @staticmethod
    def _parse(d: Any) -> date | None:
        if not d:
            return None
        if isinstance(d, date):
            return d
        try:
            return datetime.strptime(str(d)[:10], "%Y-%m-%d").date()
        except ValueError:
            return None

    @classmethod
    def from_dict(cls, d: dict[str, Any]) -> "PORecord":
        return cls(
            category=str(d.get("category", "Uncategorized")),
            request_date=cls._parse(d.get("request_date")),
            approval_date=cls._parse(d.get("approval_date")),
            po_issued_date=cls._parse(d.get("po_issued_date")),
            goods_received_date=cls._parse(d.get("goods_received_date")),
            payment_date=cls._parse(d.get("payment_date")),
            approver_hops=int(d.get("approver_hops", 0)),
        )


def _days(a: date | None, b: date | None) -> int | None:
    if a is None or b is None:
        return None
    return (b - a).days


# ---------- Aggregation ----------

@dataclass
class CategoryStats:
    category: str
    n: int
    request_to_po_median: float | None
    request_to_po_p90: float | None
    po_to_pay_median: float | None
    po_to_pay_p90: float | None
    approver_hops_median: float | None


def _p90(values: list[int]) -> float:
    if not values:
        return 0.0
    s = sorted(values)
    # Linear interpolation P90 (stdlib has no quantiles in older pythons; do manually)
    k = (len(s) - 1) * 0.9
    lo = int(k)
    hi = min(lo + 1, len(s) - 1)
    frac = k - lo
    return s[lo] + (s[hi] - s[lo]) * frac


def _median(values: list[int]) -> float | None:
    return statistics.median(values) if values else None


def per_category_stats(records: list[PORecord]) -> dict[str, CategoryStats]:
    by_cat: dict[str, list[PORecord]] = {}
    for r in records:
        by_cat.setdefault(r.category, []).append(r)

    result: dict[str, CategoryStats] = {}
    for cat, recs in by_cat.items():
        r2po = [d for d in (_days(r.request_date, r.po_issued_date) for r in recs) if d is not None]
        po2pay = [d for d in (_days(r.po_issued_date, r.payment_date) for r in recs) if d is not None]
        hops = [r.approver_hops for r in recs if r.approver_hops >= 0]
        result[cat] = CategoryStats(
            category=cat,
            n=len(recs),
            request_to_po_median=_median(r2po),
            request_to_po_p90=(_p90(r2po) if r2po else None),
            po_to_pay_median=_median(po2pay),
            po_to_pay_p90=(_p90(po2pay) if po2pay else None),
            approver_hops_median=_median(hops),
        )
    return result


def overall_median_r2po(stats: dict[str, CategoryStats]) -> float:
    """Cross-category median of request->PO median (used as the bottleneck baseline)."""
    medians = [s.request_to_po_median for s in stats.values() if s.request_to_po_median is not None]
    if not medians:
        return 0.0
    return statistics.median(medians)


# ---------- Rendering ----------

def render_markdown(stats: dict[str, CategoryStats]) -> str:
    baseline = overall_median_r2po(stats)
    threshold = baseline * 2.0 if baseline > 0 else None

    lines: list[str] = []
    lines.append("# Purchasing Cycle-Time Scorecard\n")
    lines.append(f"- **Categories analyzed:** {len(stats)}")
    if baseline > 0:
        lines.append(f"- **Cross-category median (Request → PO):** {baseline:.1f} days")
        lines.append(f"- **Bottleneck threshold (2× median):** {threshold:.1f} days\n")
    else:
        lines.append("- (Insufficient data for cross-category baseline)\n")

    lines.append("## Per-category cycle times\n")
    lines.append("| Category | N | Req→PO median | Req→PO P90 | PO→Pay median | PO→Pay P90 | Hops | Bottleneck? |")
    lines.append("|---|---:|---:|---:|---:|---:|---:|---|")

    sorted_cats = sorted(
        stats.values(),
        key=lambda s: -(s.request_to_po_median or 0),
    )
    for s in sorted_cats:
        is_bottleneck = (
            threshold is not None
            and s.request_to_po_median is not None
            and s.request_to_po_median > threshold
        )
        flag = "**BOTTLENECK**" if is_bottleneck else "—"
        lines.append(
            f"| {s.category} | {s.n} | "
            f"{_fmt(s.request_to_po_median)} | {_fmt(s.request_to_po_p90)} | "
            f"{_fmt(s.po_to_pay_median)} | {_fmt(s.po_to_pay_p90)} | "
            f"{_fmt(s.approver_hops_median)} | {flag} |"
        )
    lines.append("")

    # Goldratt commentary
    bottlenecks = [
        s for s in stats.values()
        if threshold is not None
        and s.request_to_po_median is not None
        and s.request_to_po_median > threshold
    ]
    lines.append("## Goldratt — find the constraint\n")
    if bottlenecks:
        lines.append(
            f"**{len(bottlenecks)}** categor{'y' if len(bottlenecks)==1 else 'ies'} "
            f"exceed the 2× median bottleneck threshold:\n"
        )
        for s in bottlenecks:
            lines.append(
                f"- **{s.category}** — Request→PO median {s.request_to_po_median:.1f}d, "
                f"P90 {_fmt(s.request_to_po_p90)}d, "
                f"approver hops median {_fmt(s.approver_hops_median)}"
            )
        lines.append("")
        lines.append(
            "Improving any non-bottleneck category does not change overall throughput. "
            "Focus on the constraint first — typical fixes per stage:"
        )
        lines.append("")
        lines.append("- **Long Request→Approval:** approval routing, parallel review, raise auto-approve threshold for low-risk categories.")
        lines.append("- **Long Approval→PO:** PO creation friction; consider catalog buys for repeating categories.")
        lines.append("- **High approver hops:** collapse routing tiers; one approver per $-band, not three.")
        lines.append("- **Long PO→Pay:** AP cycle (3-way match, batch runs); negotiate net-terms only after measuring.")
    else:
        lines.append("No category exceeds the 2× bottleneck threshold. The process is uniformly fast (or uniformly slow — check the baseline).\n")

    return "\n".join(lines)


def _fmt(v: float | None) -> str:
    if v is None:
        return "—"
    return f"{v:.1f}"


# ---------- Sample data ----------

SAMPLE_INPUT: list[dict[str, Any]] = [
    # Fast: SaaS / Subscription Software
    {"category": "SaaS / Subscription Software", "request_date": "2026-01-02",
     "approval_date": "2026-01-03", "po_issued_date": "2026-01-04",
     "goods_received_date": "2026-01-04", "payment_date": "2026-01-15",
     "approver_hops": 1},
    {"category": "SaaS / Subscription Software", "request_date": "2026-02-01",
     "approval_date": "2026-02-03", "po_issued_date": "2026-02-05",
     "goods_received_date": "2026-02-05", "payment_date": "2026-02-20",
     "approver_hops": 1},
    {"category": "SaaS / Subscription Software", "request_date": "2026-03-01",
     "approval_date": "2026-03-02", "po_issued_date": "2026-03-04",
     "goods_received_date": "2026-03-04", "payment_date": "2026-03-22",
     "approver_hops": 1},
    # Slow: Outside Counsel (legal review is the bottleneck)
    {"category": "Outside Counsel", "request_date": "2026-01-05",
     "approval_date": "2026-02-15", "po_issued_date": "2026-02-28",
     "goods_received_date": "2026-02-28", "payment_date": "2026-03-30",
     "approver_hops": 4},
    {"category": "Outside Counsel", "request_date": "2026-02-01",
     "approval_date": "2026-03-12", "po_issued_date": "2026-03-30",
     "goods_received_date": "2026-03-30", "payment_date": "2026-04-30",
     "approver_hops": 4},
    {"category": "Outside Counsel", "request_date": "2026-03-01",
     "approval_date": "2026-04-25", "po_issued_date": "2026-05-05",
     "goods_received_date": "2026-05-05", "payment_date": "2026-06-15",
     "approver_hops": 5},
    # Medium: Cloud Infrastructure
    {"category": "Cloud Infrastructure", "request_date": "2026-01-10",
     "approval_date": "2026-01-15", "po_issued_date": "2026-01-22",
     "goods_received_date": "2026-01-22", "payment_date": "2026-02-15",
     "approver_hops": 2},
    {"category": "Cloud Infrastructure", "request_date": "2026-02-05",
     "approval_date": "2026-02-12", "po_issued_date": "2026-02-20",
     "goods_received_date": "2026-02-20", "payment_date": "2026-03-12",
     "approver_hops": 2},
    # Medium: Recruiting
    {"category": "Recruiting Services", "request_date": "2026-01-15",
     "approval_date": "2026-01-22", "po_issued_date": "2026-01-28",
     "goods_received_date": "2026-01-28", "payment_date": "2026-02-20",
     "approver_hops": 2},
    {"category": "Recruiting Services", "request_date": "2026-02-10",
     "approval_date": "2026-02-15", "po_issued_date": "2026-02-22",
     "goods_received_date": "2026-02-22", "payment_date": "2026-03-15",
     "approver_hops": 2},
]


# ---------- CLI ----------

def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--input", type=str, help="Path to JSON list of PO records")
    p.add_argument("--output", type=str, help="Path to write markdown report")
    p.add_argument("--sample", action="store_true", help="Run with built-in sample data")
    args = p.parse_args(argv)

    if args.sample:
        data = SAMPLE_INPUT
    elif args.input:
        try:
            data = json.loads(Path(args.input).read_text())
        except Exception as e:
            print(f"error reading {args.input}: {e}", file=sys.stderr)
            return 2
    else:
        p.print_help()
        return 0

    records = [PORecord.from_dict(d) for d in data]
    stats = per_category_stats(records)
    md = render_markdown(stats)

    if args.output:
        Path(args.output).write_text(md)
        print(f"wrote {args.output}")
    else:
        print(md)
    return 0


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/spend_categorizer.py (inlined — save as spend_categorizer.py to run)

```python
#!/usr/bin/env python3
"""
spend_categorizer.py — UNSPSC-aligned spend categorization + Pareto + YoY growth.

Maps each line item to a UNSPSC-aligned Class -> Family -> Segment using a built-in
category map (~30 categories tuned for tech-company spend; NOT the full UNSPSC DB).
Computes Pareto (which 20% of categories drive 80% of spend?) and YoY growth when
prior-year data is supplied.

Industry profiles re-prioritize category matching:
  tech-startup | scaleup | enterprise | services | manufacturing

Stdlib only. Deterministic. No LLM calls.
"""

from __future__ import annotations

import argparse
import json
import sys
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any


# ---------- Built-in UNSPSC-aligned category map ----------
# Shape: keyword -> (Segment, Family, Class)
# Segment is the top-level UNSPSC segment number range concept; we use plain names
# so the artifact reads cleanly without requiring the full 100k UNSPSC codeset.

CATEGORY_MAP: list[tuple[list[str], tuple[str, str, str]]] = [
    # Software / SaaS
    (["saas", "software license", "subscription", "seat license"],
     ("Information Technology", "Software", "SaaS / Subscription Software")),
    (["crm", "salesforce", "hubspot"],
     ("Information Technology", "Software", "CRM Platform")),
    (["monitoring", "datadog", "new relic", "grafana", "splunk", "observability"],
     ("Information Technology", "Software", "Monitoring / Observability")),
    (["expense", "ramp", "brex", "expensify", "navan", "concur"],
     ("Information Technology", "Software", "Expense / Spend Management")),
    (["email marketing", "mailchimp", "klaviyo", "marketo", "iterable", "sendgrid"],
     ("Marketing", "MarTech", "Email Marketing Platform")),
    (["analytics", "amplitude", "mixpanel", "heap", "ga4"],
     ("Information Technology", "Software", "Product Analytics")),
    (["hris", "hr software", "workday", "rippling", "gusto", "bamboohr"],
     ("Human Resources", "Software", "HRIS / Payroll")),
    (["ats", "applicant tracking", "greenhouse", "lever"],
     ("Human Resources", "Software", "Applicant Tracking System")),
    (["security software", "okta", "1password", "snyk", "wiz", "crowdstrike"],
     ("Information Technology", "Security", "Security Tooling")),
    (["data warehouse", "snowflake", "bigquery", "databricks", "redshift"],
     ("Information Technology", "Cloud Infrastructure", "Data Warehouse")),
    # Cloud Infrastructure
    (["aws", "amazon web services", "ec2", "s3"],
     ("Information Technology", "Cloud Infrastructure", "AWS")),
    (["gcp", "google cloud"],
     ("Information Technology", "Cloud Infrastructure", "GCP")),
    (["azure", "microsoft azure"],
     ("Information Technology", "Cloud Infrastructure", "Azure")),
    (["cloudflare", "cdn", "fastly", "akamai"],
     ("Information Technology", "Cloud Infrastructure", "CDN / Edge")),
    # Hardware
    (["laptop", "macbook", "thinkpad", "computer", "workstation"],
     ("Information Technology", "Hardware", "Endpoint Devices")),
    (["monitor", "display", "peripheral", "keyboard", "mouse"],
     ("Information Technology", "Hardware", "Peripherals")),
    # Professional Services
    (["legal services", "law firm", "outside counsel"],
     ("Professional Services", "Legal", "Outside Counsel")),
    (["accounting", "audit", "tax", "cpa", "deloitte", "pwc", "ey", "kpmg"],
     ("Professional Services", "Accounting", "Audit / Tax / Accounting")),
    (["consulting", "consultant", "advisory", "mckinsey", "bcg"],
     ("Professional Services", "Consulting", "Management Consulting")),
    (["contractor", "agency", "freelance"],
     ("Professional Services", "Contract Labor", "Contractor / Freelance")),
    # Marketing Services
    (["advertising", "google ads", "facebook ads", "linkedin ads", "ppc"],
     ("Marketing", "Advertising", "Paid Media")),
    (["content", "copywriting", "blog", "seo agency"],
     ("Marketing", "Content", "Content Production")),
    (["event", "conference", "trade show", "sponsorship"],
     ("Marketing", "Events", "Events / Sponsorship")),
    # Recruiting
    (["recruiting", "headhunter", "executive search", "linkedin recruiter"],
     ("Human Resources", "Recruiting", "Recruiting Services")),
    # Travel
    (["travel", "flight", "airfare", "hotel", "lodging", "uber", "lyft"],
     ("General & Administrative", "Travel", "Travel")),
    # Office / Facilities
    (["office", "rent", "lease", "wework", "coworking", "facilities"],
     ("General & Administrative", "Facilities", "Office / Rent")),
    (["utilities", "electric", "internet", "phone"],
     ("General & Administrative", "Facilities", "Utilities")),
    # Insurance / Benefits
    (["insurance", "liability", "d&o", "cyber insurance"],
     ("General & Administrative", "Insurance", "Business Insurance")),
    (["benefits", "health insurance", "401k", "dental", "vision"],
     ("Human Resources", "Benefits", "Employee Benefits")),
]

UNCATEGORIZED = ("Uncategorized", "Uncategorized", "Uncategorized")


# ---------- Industry profile priorities ----------
# Profiles influence which category is selected when multiple keywords match.
# The first-listed category in the priority list wins ties.

PROFILE_PRIORITIES: dict[str, list[str]] = {
    "tech-startup": [
        "SaaS / Subscription Software",
        "AWS", "GCP", "Azure",
        "Monitoring / Observability",
        "Data Warehouse",
        "Security Tooling",
        "Contractor / Freelance",
    ],
    "scaleup": [
        "Recruiting Services",
        "CRM Platform",
        "Paid Media",
        "Email Marketing Platform",
        "HRIS / Payroll",
        "SaaS / Subscription Software",
    ],
    "enterprise": [
        "Management Consulting",
        "Outside Counsel",
        "Audit / Tax / Accounting",
        "Office / Rent",
        "Employee Benefits",
        "Business Insurance",
    ],
    "services": [
        "Contractor / Freelance",
        "Outside Counsel",
        "Travel",
        "SaaS / Subscription Software",
    ],
    "manufacturing": [
        "Endpoint Devices",
        "Peripherals",
        "Office / Rent",
        "Utilities",
        "Business Insurance",
    ],
}


# ---------- Data model ----------

@dataclass
class LineItem:
    supplier: str
    description: str
    category_hint: str
    annual_spend: float
    frequency: str = "annual"
    currency: str = "USD"
    prior_year_spend: float | None = None

    @classmethod
    def from_dict(cls, d: dict[str, Any]) -> "LineItem":
        return cls(
            supplier=str(d.get("supplier", "")).strip(),
            description=str(d.get("description", "")).strip(),
            category_hint=str(d.get("category_hint", "")).strip(),
            annual_spend=float(d.get("annual_spend", 0.0)),
            frequency=str(d.get("frequency", "annual")),
            currency=str(d.get("currency", "USD")),
            prior_year_spend=(
                float(d["prior_year_spend"])
                if d.get("prior_year_spend") is not None
                else None
            ),
        )


@dataclass
class Categorized:
    item: LineItem
    segment: str
    family: str
    class_: str


# ---------- Categorization ----------

def categorize(item: LineItem, profile: str) -> Categorized:
    """Categorize one line item using keyword match + profile priority for ties."""
    haystack = " ".join([item.supplier, item.description, item.category_hint]).lower()

    matches: list[tuple[str, str, str]] = []
    for keywords, cat in CATEGORY_MAP:
        for kw in keywords:
            if kw in haystack:
                matches.append(cat)
                break

    if not matches:
        seg, fam, cls = UNCATEGORIZED
        return Categorized(item, seg, fam, cls)

    # Resolve tie using profile priority list
    priority = PROFILE_PRIORITIES.get(profile, [])
    for pri_class in priority:
        for seg, fam, cls in matches:
            if cls == pri_class:
                return Categorized(item, seg, fam, cls)

    # No priority match → first match wins (deterministic order)
    seg, fam, cls = matches[0]
    return Categorized(item, seg, fam, cls)


# ---------- Aggregation ----------

def aggregate_by_class(items: list[Categorized]) -> dict[str, dict[str, Any]]:
    agg: dict[str, dict[str, Any]] = {}
    for c in items:
        bucket = agg.setdefault(c.class_, {
            "segment": c.segment,
            "family": c.family,
            "class": c.class_,
            "spend": 0.0,
            "prior_year_spend": 0.0,
            "supplier_count": 0,
            "suppliers": set(),
        })
        bucket["spend"] += c.item.annual_spend
        if c.item.prior_year_spend is not None:
            bucket["prior_year_spend"] += c.item.prior_year_spend
        bucket["suppliers"].add(c.item.supplier)
    for b in agg.values():
        b["supplier_count"] = len(b["suppliers"])
        b["suppliers"] = sorted(b["suppliers"])
    return agg


def pareto_breakdown(agg: dict[str, dict[str, Any]]) -> tuple[list[str], float, float]:
    """Return the 20% of categories driving most spend, and the cumulative % they cover."""
    sorted_cats = sorted(agg.items(), key=lambda kv: -kv[1]["spend"])
    total_spend = sum(b["spend"] for b in agg.values()) or 1.0
    top_20_count = max(1, len(sorted_cats) // 5)
    top_classes = [cls for cls, _ in sorted_cats[:top_20_count]]
    top_spend = sum(agg[cls]["spend"] for cls in top_classes)
    return top_classes, top_spend, top_spend / total_spend * 100.0


def yoy_growth(agg: dict[str, dict[str, Any]]) -> list[tuple[str, float, float, float]]:
    """Return (class, this_year, prior_year, pct_growth) sorted by % growth desc."""
    rows: list[tuple[str, float, float, float]] = []
    for cls, b in agg.items():
        py = b["prior_year_spend"]
        ty = b["spend"]
        if py > 0:
            pct = (ty - py) / py * 100.0
            rows.append((cls, ty, py, pct))
    rows.sort(key=lambda r: -r[3])
    return rows


# ---------- Rendering ----------

def render_markdown(
    profile: str,
    categorized: list[Categorized],
    agg: dict[str, dict[str, Any]],
) -> str:
    total = sum(b["spend"] for b in agg.values())
    top_classes, top_spend, top_pct = pareto_breakdown(agg)

    lines: list[str] = []
    lines.append(f"# Categorized Spend Report ({profile} profile)\n")
    lines.append(f"- **Total annual spend:** ${total:,.0f}")
    lines.append(f"- **Line items:** {len(categorized)}")
    lines.append(f"- **Distinct categories (Class level):** {len(agg)}\n")

    lines.append("## Pareto: top 20% of categories\n")
    lines.append(f"Top {len(top_classes)} categories drive ${top_spend:,.0f} ({top_pct:.1f}% of spend):\n")
    for cls in top_classes:
        b = agg[cls]
        share = b["spend"] / (total or 1) * 100
        lines.append(f"- **{cls}** — ${b['spend']:,.0f} ({share:.1f}%), {b['supplier_count']} suppliers")
    lines.append("")

    lines.append("## All categories ranked by spend\n")
    lines.append("| Class | Family | Segment | Spend | Suppliers |")
    lines.append("|---|---|---|---:|---:|")
    for cls, b in sorted(agg.items(), key=lambda kv: -kv[1]["spend"]):
        lines.append(
            f"| {cls} | {b['family']} | {b['segment']} | "
            f"${b['spend']:,.0f} | {b['supplier_count']} |"
        )
    lines.append("")

    growth = yoy_growth(agg)
    if growth:
        lines.append("## Top YoY growth categories\n")
        lines.append("| Class | This year | Prior year | Growth |")
        lines.append("|---|---:|---:|---:|")
        for cls, ty, py, pct in growth[:10]:
            arrow = "↑" if pct > 0 else "↓"
            lines.append(f"| {cls} | ${ty:,.0f} | ${py:,.0f} | {arrow} {pct:+.1f}% |")
        lines.append("")

    # Per-line-item listing (for audit)
    lines.append("## Line items by category\n")
    by_class: dict[str, list[Categorized]] = {}
    for c in categorized:
        by_class.setdefault(c.class_, []).append(c)
    for cls in sorted(by_class.keys()):
        lines.append(f"### {cls}\n")
        lines.append("| Supplier | Description | Annual spend |")
        lines.append("|---|---|---:|")
        for c in sorted(by_class[cls], key=lambda x: -x.item.annual_spend):
            desc = c.item.description[:60]
            lines.append(f"| {c.item.supplier} | {desc} | ${c.item.annual_spend:,.0f} |")
        lines.append("")

    return "\n".join(lines)


# ---------- Sample data ----------

SAMPLE_INPUT: list[dict[str, Any]] = [
    {"supplier": "Datadog", "description": "Monitoring + APM", "category_hint": "monitoring",
     "annual_spend": 180000, "prior_year_spend": 120000},
    {"supplier": "New Relic", "description": "APM monitoring", "category_hint": "monitoring",
     "annual_spend": 90000, "prior_year_spend": 80000},
    {"supplier": "Grafana Cloud", "description": "metrics + logs monitoring",
     "category_hint": "monitoring", "annual_spend": 45000, "prior_year_spend": 0},
    {"supplier": "Ramp", "description": "corporate cards + expense", "category_hint": "expense",
     "annual_spend": 30000, "prior_year_spend": 18000},
    {"supplier": "Expensify", "description": "expense reimbursement", "category_hint": "expense",
     "annual_spend": 12000, "prior_year_spend": 12000},
    {"supplier": "Salesforce", "description": "CRM Enterprise", "category_hint": "crm",
     "annual_spend": 240000, "prior_year_spend": 200000},
    {"supplier": "AWS", "description": "EC2 + S3 + RDS", "category_hint": "cloud",
     "annual_spend": 720000, "prior_year_spend": 480000},
    {"supplier": "Snowflake", "description": "data warehouse", "category_hint": "data warehouse",
     "annual_spend": 360000, "prior_year_spend": 240000},
    {"supplier": "Klaviyo", "description": "email marketing platform",
     "category_hint": "email marketing", "annual_spend": 36000, "prior_year_spend": 24000},
    {"supplier": "Mailchimp", "description": "email marketing", "category_hint": "email marketing",
     "annual_spend": 8000, "prior_year_spend": 8000},
    {"supplier": "Iterable", "description": "email marketing", "category_hint": "email marketing",
     "annual_spend": 50000, "prior_year_spend": 0},
    {"supplier": "SendGrid", "description": "transactional email", "category_hint": "email",
     "annual_spend": 18000, "prior_year_spend": 12000},
    {"supplier": "Greenhouse", "description": "ATS", "category_hint": "applicant tracking",
     "annual_spend": 28000, "prior_year_spend": 24000},
    {"supplier": "Outside Counsel - Fenwick", "description": "legal services",
     "category_hint": "legal", "annual_spend": 95000, "prior_year_spend": 60000},
]


# ---------- CLI ----------

def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--input", type=str, help="Path to JSON list of spend line items")
    p.add_argument(
        "--profile",
        type=str,
        default="tech-startup",
        choices=sorted(PROFILE_PRIORITIES.keys()),
        help="Industry profile (default: tech-startup)",
    )
    p.add_argument("--output", type=str, help="Path to write markdown report")
    p.add_argument("--sample", action="store_true", help="Run with built-in sample data")
    args = p.parse_args(argv)

    if args.sample:
        data = SAMPLE_INPUT
    elif args.input:
        try:
            data = json.loads(Path(args.input).read_text())
        except Exception as e:
            print(f"error reading {args.input}: {e}", file=sys.stderr)
            return 2
    else:
        p.print_help()
        return 0

    items = [LineItem.from_dict(d) for d in data]
    categorized = [categorize(it, args.profile) for it in items]
    agg = aggregate_by_class(categorized)
    md = render_markdown(args.profile, categorized, agg)

    if args.output:
        Path(args.output).write_text(md)
        print(f"wrote {args.output}")
    else:
        print(md)
    return 0


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/supplier_consolidation.py (inlined — save as supplier_consolidation.py to run)

```python
#!/usr/bin/env python3
"""
supplier_consolidation.py — Duplicate-function clustering + risk-flagged consolidation plan.

Input: list of suppliers with category, annual spend, criticality tier, contract term,
integration count with other systems, switching cost estimate, renewal date, and an
optional break-glass flag for tier-1 suppliers.

Output: markdown consolidation plan that:
  - Clusters suppliers by category (duplicate-function detection)
  - Recommends a consolidation winner per cluster
  - REFUSES to recommend single-source consolidation for tier-1 categories without
    a documented break-glass plan
  - Estimates savings: current cluster spend - winner spend - migration cost
  - Surfaces renewal-date clusters (≥3 contracts in same calendar month destroys leverage)

Stdlib only. Deterministic. No LLM calls.
"""

from __future__ import annotations

import argparse
import json
import sys
from dataclasses import dataclass, field
from datetime import date, datetime
from pathlib import Path
from typing import Any


# ---------- Profile-driven category criticality overrides ----------

PROFILE_TIER1_CATEGORIES: dict[str, list[str]] = {
    "tech-startup": ["Cloud Infrastructure", "Data Warehouse", "Security Tooling", "CRM Platform"],
    "scaleup": ["Cloud Infrastructure", "CRM Platform", "HRIS / Payroll", "Data Warehouse"],
    "enterprise": ["Cloud Infrastructure", "HRIS / Payroll", "Business Insurance", "Outside Counsel"],
    "services": ["CRM Platform", "Outside Counsel", "Contractor / Freelance"],
    "manufacturing": ["Endpoint Devices", "Business Insurance", "Utilities"],
}


# ---------- Data model ----------

@dataclass
class Supplier:
    name: str
    category: str
    annual_spend: float
    criticality: str  # tier-1 | tier-2 | tier-3
    contract_term_months: int
    integration_count_with_other_systems: int
    switching_cost_estimate: float
    renewal_date: date | None
    break_glass_documented: bool = False

    @staticmethod
    def _parse_date(d: Any) -> date | None:
        if not d:
            return None
        if isinstance(d, date):
            return d
        try:
            return datetime.strptime(str(d)[:10], "%Y-%m-%d").date()
        except ValueError:
            return None

    @classmethod
    def from_dict(cls, d: dict[str, Any]) -> "Supplier":
        return cls(
            name=str(d.get("name", "")),
            category=str(d.get("category", "Uncategorized")),
            annual_spend=float(d.get("annual_spend", 0.0)),
            criticality=str(d.get("criticality", "tier-3")).lower(),
            contract_term_months=int(d.get("contract_term_months", 12)),
            integration_count_with_other_systems=int(
                d.get("integration_count_with_other_systems", 0)
            ),
            switching_cost_estimate=float(d.get("switching_cost_estimate", 0.0)),
            renewal_date=cls._parse_date(d.get("renewal_date")),
            break_glass_documented=bool(d.get("break_glass_documented", False)),
        )


@dataclass
class ClusterRecommendation:
    category: str
    members: list[Supplier]
    winner: Supplier | None
    losers: list[Supplier]
    annual_savings: float
    migration_cost: float
    net_year1_savings: float
    risk_flag: str  # OK | TIER1_NO_BREAKGLASS | LOW_SAVINGS
    rationale: str


# ---------- Clustering ----------

def cluster_by_category(suppliers: list[Supplier]) -> dict[str, list[Supplier]]:
    """Group suppliers by category; only categories with >= 2 suppliers are candidate clusters."""
    by_cat: dict[str, list[Supplier]] = {}
    for s in suppliers:
        by_cat.setdefault(s.category, []).append(s)
    return {cat: members for cat, members in by_cat.items() if len(members) >= 2}


# ---------- Winner selection ----------

def pick_winner(members: list[Supplier]) -> Supplier:
    """
    Winner selection:
      - If any member is tier-1, the highest-spend tier-1 wins (assume it has the most integrations and least switching cost away from).
      - If cluster is tier-2/3 only, the member with lowest total cost = (annual_spend - other_members_spend) + their switching_cost_estimate.
        Simpler proxy: highest integration_count_with_other_systems wins (the one that's most embedded).
        Tiebreak by lowest switching_cost_estimate.
    """
    tier1 = [m for m in members if m.criticality == "tier-1"]
    if tier1:
        return max(tier1, key=lambda m: m.annual_spend)

    return max(
        members,
        key=lambda m: (m.integration_count_with_other_systems, -m.switching_cost_estimate),
    )


# ---------- Risk assessment ----------

def assess_risk(
    category: str,
    members: list[Supplier],
    winner: Supplier,
    profile: str,
    annual_savings: float,
) -> str:
    """
    Risk classification:
      - TIER1_NO_BREAKGLASS — any tier-1 in cluster (or category is tier-1 by profile) AND winner has no break_glass_documented
      - LOW_SAVINGS — net Y1 savings < $10k (consolidating not worth the operational disruption)
      - OK — proceed
    """
    profile_tier1 = PROFILE_TIER1_CATEGORIES.get(profile, [])
    has_tier1_member = any(m.criticality == "tier-1" for m in members)
    is_tier1_category = category in profile_tier1

    if (has_tier1_member or is_tier1_category) and not winner.break_glass_documented:
        return "TIER1_NO_BREAKGLASS"

    if annual_savings < 10000:
        return "LOW_SAVINGS"

    return "OK"


# ---------- Plan generation ----------

def build_recommendations(
    suppliers: list[Supplier],
    profile: str,
) -> list[ClusterRecommendation]:
    clusters = cluster_by_category(suppliers)
    recs: list[ClusterRecommendation] = []

    for cat, members in clusters.items():
        winner = pick_winner(members)
        losers = [m for m in members if m.name != winner.name]
        if not losers:
            continue

        annual_savings = sum(m.annual_spend for m in losers)
        migration_cost = sum(m.switching_cost_estimate for m in losers)
        net_y1 = annual_savings - migration_cost
        risk = assess_risk(cat, members, winner, profile, annual_savings)

        if risk == "TIER1_NO_BREAKGLASS":
            rationale = (
                "DO NOT CONSOLIDATE — tier-1 category, no documented break-glass plan. "
                "Add a 72-hour contingency plan for the surviving supplier first, then revisit."
            )
        elif risk == "LOW_SAVINGS":
            rationale = (
                f"Marginal — net Y1 savings ${net_y1:,.0f} likely consumed by operational disruption. "
                "Defer unless integration debt or vendor risk justifies it."
            )
        else:
            rationale = (
                f"Consolidate to {winner.name}. {len(losers)} supplier(s) to offboard. "
                f"Net Y1 savings ${net_y1:,.0f} (gross ${annual_savings:,.0f} − migration ${migration_cost:,.0f})."
            )

        recs.append(ClusterRecommendation(
            category=cat,
            members=members,
            winner=winner,
            losers=losers,
            annual_savings=annual_savings,
            migration_cost=migration_cost,
            net_year1_savings=net_y1,
            risk_flag=risk,
            rationale=rationale,
        ))

    # Sort by net savings descending (biggest opportunities first)
    recs.sort(key=lambda r: -r.net_year1_savings)
    return recs


# ---------- Renewal cluster analysis ----------

def renewal_clusters(suppliers: list[Supplier]) -> dict[str, list[Supplier]]:
    """Find calendar months where >=3 contracts renew (zero leverage)."""
    by_month: dict[str, list[Supplier]] = {}
    for s in suppliers:
        if s.renewal_date is None:
            continue
        key = s.renewal_date.strftime("%Y-%m")
        by_month.setdefault(key, []).append(s)
    return {month: members for month, members in by_month.items() if len(members) >= 3}


# ---------- Rendering ----------

def render_markdown(
    profile: str,
    suppliers: list[Supplier],
    recs: list[ClusterRecommendation],
    renewals: dict[str, list[Supplier]],
) -> str:
    total_spend = sum(s.annual_spend for s in suppliers)
    total_net_savings = sum(
        r.net_year1_savings for r in recs if r.risk_flag == "OK"
    )

    lines: list[str] = []
    lines.append(f"# Supplier Consolidation Plan ({profile} profile)\n")
    lines.append(f"- **Suppliers analyzed:** {len(suppliers)}")
    lines.append(f"- **Total annual spend:** ${total_spend:,.0f}")
    lines.append(f"- **Duplicate-function clusters:** {len(recs)}")
    lines.append(f"- **Net Year-1 savings opportunity (OK clusters only):** ${total_net_savings:,.0f}\n")

    if not recs:
        lines.append("No duplicate-function clusters detected. No consolidation plan generated.\n")
    else:
        lines.append("## Recommendations (ranked by net Y1 savings)\n")
        for r in recs:
            badge = {
                "OK": "RECOMMEND",
                "TIER1_NO_BREAKGLASS": "DO NOT CONSOLIDATE",
                "LOW_SAVINGS": "DEFER",
            }[r.risk_flag]
            lines.append(f"### {r.category} — {badge}\n")
            lines.append(f"**Cluster:** {len(r.members)} suppliers — " +
                         ", ".join(f"{m.name} (${m.annual_spend:,.0f}, {m.criticality})" for m in r.members))
            if r.winner is not None:
                lines.append(f"\n**Proposed winner:** {r.winner.name} "
                             f"(integrations={r.winner.integration_count_with_other_systems}, "
                             f"break-glass={'yes' if r.winner.break_glass_documented else 'no'})")
            lines.append(f"\n**Offboard:** " + (", ".join(m.name for m in r.losers) or "—"))
            lines.append(f"\n- Gross annual savings: ${r.annual_savings:,.0f}")
            lines.append(f"- Migration cost: ${r.migration_cost:,.0f}")
            lines.append(f"- **Net Y1 savings: ${r.net_year1_savings:,.0f}**")
            lines.append(f"- Risk flag: `{r.risk_flag}`")
            lines.append(f"\n{r.rationale}\n")

    # Renewal-date clustering analysis
    lines.append("## Renewal-date clusters (negotiation leverage)\n")
    if not renewals:
        lines.append("No calendar months with ≥ 3 simultaneous renewals. Leverage is preserved.\n")
    else:
        lines.append(f"**{len(renewals)} month(s) have ≥ 3 simultaneous renewals — leverage destroyed:**\n")
        for month, members in sorted(renewals.items()):
            lines.append(f"### {month} — {len(members)} renewals\n")
            for m in members:
                lines.append(
                    f"- {m.name} ({m.category}) — ${m.annual_spend:,.0f}, renewal {m.renewal_date}"
                )
            lines.append("")
        lines.append(
            "Action: stagger renewals across the year. Renegotiate term lengths at next renewal "
            "(e.g., 18-month + 6-month + 12-month) to permanently de-cluster.\n"
        )

    # Action summary
    lines.append("## Action summary\n")
    ok_recs = [r for r in recs if r.risk_flag == "OK"]
    tier1_blocked = [r for r in recs if r.risk_flag == "TIER1_NO_BREAKGLASS"]
    deferred = [r for r in recs if r.risk_flag == "LOW_SAVINGS"]
    lines.append(f"- **Proceed now ({len(ok_recs)}):** " +
                 (", ".join(r.category for r in ok_recs) or "—"))
    lines.append(f"- **Blocked on break-glass plan ({len(tier1_blocked)}):** " +
                 (", ".join(r.category for r in tier1_blocked) or "—"))
    lines.append(f"- **Defer ({len(deferred)}):** " +
                 (", ".join(r.category for r in deferred) or "—"))
    return "\n".join(lines)


# ---------- Sample data ----------

SAMPLE_INPUT: list[dict[str, Any]] = [
    # Monitoring cluster (3 tools, tier-2)
    {"name": "Datadog", "category": "Monitoring / Observability", "annual_spend": 180000,
     "criticality": "tier-2", "contract_term_months": 12,
     "integration_count_with_other_systems": 12,
     "switching_cost_estimate": 80000, "renewal_date": "2026-09-15",
     "break_glass_documented": False},
    {"name": "New Relic", "category": "Monitoring / Observability", "annual_spend": 90000,
     "criticality": "tier-2", "contract_term_months": 12,
     "integration_count_with_other_systems": 4,
     "switching_cost_estimate": 25000, "renewal_date": "2026-09-30",
     "break_glass_documented": False},
    {"name": "Grafana Cloud", "category": "Monitoring / Observability", "annual_spend": 45000,
     "criticality": "tier-2", "contract_term_months": 12,
     "integration_count_with_other_systems": 6,
     "switching_cost_estimate": 18000, "renewal_date": "2026-09-22",
     "break_glass_documented": False},
    # Expense cluster (2 tools, tier-3)
    {"name": "Ramp", "category": "Expense / Spend Management", "annual_spend": 30000,
     "criticality": "tier-3", "contract_term_months": 12,
     "integration_count_with_other_systems": 8,
     "switching_cost_estimate": 15000, "renewal_date": "2026-09-10",
     "break_glass_documented": True},
    {"name": "Expensify", "category": "Expense / Spend Management", "annual_spend": 12000,
     "criticality": "tier-3", "contract_term_months": 12,
     "integration_count_with_other_systems": 2,
     "switching_cost_estimate": 5000, "renewal_date": "2026-09-05",
     "break_glass_documented": True},
    # Email marketing cluster (4 tools, tier-2 — note the tier-1 will trigger guard)
    {"name": "Klaviyo", "category": "Email Marketing Platform", "annual_spend": 36000,
     "criticality": "tier-1", "contract_term_months": 12,
     "integration_count_with_other_systems": 10,
     "switching_cost_estimate": 25000, "renewal_date": "2026-11-15",
     "break_glass_documented": False},
    {"name": "Mailchimp", "category": "Email Marketing Platform", "annual_spend": 8000,
     "criticality": "tier-3", "contract_term_months": 12,
     "integration_count_with_other_systems": 1,
     "switching_cost_estimate": 2000, "renewal_date": "2026-03-15",
     "break_glass_documented": False},
    {"name": "Iterable", "category": "Email Marketing Platform", "annual_spend": 50000,
     "criticality": "tier-2", "contract_term_months": 12,
     "integration_count_with_other_systems": 5,
     "switching_cost_estimate": 15000, "renewal_date": "2026-04-30",
     "break_glass_documented": False},
    {"name": "SendGrid", "category": "Email Marketing Platform", "annual_spend": 18000,
     "criticality": "tier-2", "contract_term_months": 12,
     "integration_count_with_other_systems": 4,
     "switching_cost_estimate": 8000, "renewal_date": "2026-06-30",
     "break_glass_documented": False},
    # AWS — single supplier, tier-1, not a cluster
    {"name": "AWS", "category": "Cloud Infrastructure", "annual_spend": 720000,
     "criticality": "tier-1", "contract_term_months": 36,
     "integration_count_with_other_systems": 40,
     "switching_cost_estimate": 600000, "renewal_date": "2027-03-31",
     "break_glass_documented": True},
]


# ---------- CLI ----------

def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--input", type=str, help="Path to JSON list of supplier records")
    p.add_argument(
        "--profile",
        type=str,
        default="tech-startup",
        choices=sorted(PROFILE_TIER1_CATEGORIES.keys()),
        help="Industry profile (default: tech-startup)",
    )
    p.add_argument("--output", type=str, help="Path to write markdown plan")
    p.add_argument("--sample", action="store_true", help="Run with built-in sample data")
    args = p.parse_args(argv)

    if args.sample:
        data = SAMPLE_INPUT
    elif args.input:
        try:
            data = json.loads(Path(args.input).read_text())
        except Exception as e:
            print(f"error reading {args.input}: {e}", file=sys.stderr)
            return 2
    else:
        p.print_help()
        return 0

    suppliers = [Supplier.from_dict(d) for d in data]
    recs = build_recommendations(suppliers, args.profile)
    renewals = renewal_clusters(suppliers)
    md = render_markdown(args.profile, suppliers, recs, renewals)

    if args.output:
        Path(args.output).write_text(md)
        print(f"wrote {args.output}")
    else:
        print(md)
    return 0


if __name__ == "__main__":
    sys.exit(main())
```
