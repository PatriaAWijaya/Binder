---
name: "chief-customer-officer-advisor"
description: "Use for retention strategy, customer segmentation or CS team sizing decisions (GRR vs NRR, churn causes, pooled vs named CSMs). Runs retention_decomposition_analyzer.py, customer_segmentation_designer.py and cs_coverage_calculator.py."
license: MIT
metadata:
  version: 1.0.0
  author: Alireza Rezvani
  category: c-level
  domain: chief-customer-officer-leadership
  updated: 2026-05-13
  python-tools: retention_decomposition_analyzer.py, customer_segmentation_designer.py, cs_coverage_calculator.py
  frameworks: retention-decomposition, customer-segmentation, cs-coverage-model, cs-team-org
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined further down as a section with the same name — read that section when the text says to read the file. Nothing was removed; only the file references were rewritten to point at the sections. To run a command that names an inlined file, save that section to the same relative path first.

Inlined files:
- `references/cs_coverage_model.md`
- `references/cs_team_org_evolution.md`
- `references/customer_segmentation_strategy.md`
- `references/retention_decomposition.md`
- `scripts/cs_coverage_calculator.py`
- `scripts/customer_segmentation_designer.py`
- `scripts/retention_decomposition_analyzer.py`

Save the scripts together in one folder before running them.

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.



References to other skills (paths starting with `../` or naming another skill) are left as written; they resolve to that skill's own staged file in the catalog.


# Chief Customer Officer Advisor

Strategic customer leadership for startup CCOs and founders without one. **Four decisions, no generic CS survey:**

1. **What's our retention architecture — and is gross retention vs NRR honest?** — decomposition into gross retention, contraction, expansion + churn root-cause taxonomy
2. **How do we segment customers for differential investment?** — tier design + ICP fit scoring + investment-per-segment math
3. **What's the CS team's coverage model — and when do we go pooled vs named?** — coverage ratio calculator + transition thresholds
4. **What CS role do we hire next?** — stage-to-role map (CS ≠ Support ≠ AM ≠ Implementation)

This skill does **not** cover tactical CS implementation. For health-score tooling, CRM workflows, NPS survey infrastructure, or onboarding automation, see `business-growth/customer-success-management/` and adjacent tactical skills.

## Keywords

CCO, chief customer officer, customer success, retention strategy, gross retention, net retention, NRR, GRR, logo retention, dollar retention, churn, contraction, expansion, downsell, customer lifetime value, CLV, LTV, time-to-value, TTV, time-to-first-value, customer health score, NPS, CSAT, customer effort score, segmentation, ICP fit, tier design, low-touch, high-touch, tech-touch, pooled CSM, named CSM, customer success manager, account manager, AM, implementation manager, IM, customer success operations, CS ops, book of business, ratio, ARR-per-CSM, customer marketing, advocacy, expansion playbook, voice of customer, VoC

## Quick Start

```bash
# Decision A: Decompose retention honestly
python3 the `scripts/retention_decomposition_analyzer.py` section below                          # embedded B2B SaaS sample
python3 the `scripts/retention_decomposition_analyzer.py` section below path/to/cohorts.json

# Decision B: Design customer segmentation + differential investment
python3 the `scripts/customer_segmentation_designer.py` section below                            # embedded 4-tier sample
python3 the `scripts/customer_segmentation_designer.py` section below path/to/customers.json

# Decision C: Calculate CS team coverage model
python3 the `scripts/cs_coverage_calculator.py` section below                                    # embedded 350-customer sample
python3 the `scripts/cs_coverage_calculator.py` section below path/to/book.json
```

## Key Questions (ask these first)

- **What's your GROSS retention rate?** (Not NRR — NRR hides churn behind expansion. Ask gross first.)
- **What's the #1 reason customers leave?** (If you can't name it, you don't understand churn.)
- **What's the median time-to-value (TTV) by segment?** (Long TTV in low tier = misfit; long TTV in high tier = onboarding broken.)
- **Which customer would you fire today?** (If "none" — your segmentation is broken; some accounts cost more than they earn.)
- **What's your ARR-per-CSM ratio, and what's the model — pooled or named?** (Stage and ACV determine the right answer.)
- **Is CS in your comp plan, and how is it different from Sales comp?** (CS comp on retention; misalignment is a leading indicator of failure.)

## Core Responsibilities

### 1. Retention Decomposition

**The trap:** "Our NRR is 115%, retention is great."

The truth: NRR = Gross Retention − Contraction + Expansion. A 115% NRR with 85% gross retention is a leaky bucket masked by upsells. A 115% NRR with 98% gross retention is a healthy product.

**Mandatory decomposition every quarter:**

| Metric | What it measures | Health threshold (B2B SaaS) |
|---|---|---|
| **Gross Retention (GRR)** | $ from existing customers minus churn + contraction | ≥ 90% at growth stage; ≥ 95% at scale |
| **Logo Retention** | % of customers who renewed | ≥ 85% at growth; ≥ 90% at scale |
| **Net Revenue Retention (NRR)** | GRR + expansion | ≥ 110% at growth; ≥ 120% at scale |
| **Contraction** | $ from existing customers reducing seats/usage | < 5% annually |
| **Expansion** | $ from existing customers growing | 15-25% annually at healthy |

**Run** the `scripts/retention_decomposition_analyzer.py` section below with cohort data for honest decomposition + churn root-cause categorization.

See the `references/retention_decomposition.md` section below for the 7-category churn taxonomy + leading indicator playbook.

### 2. Customer Segmentation

**The trap:** "Every customer is important."

The reality: customers exist on a spectrum of ICP fit × strategic value. Treating them identically wastes CS capacity and ignores expansion opportunity.

**4-tier framework (B2B SaaS baseline):**

| Tier | ARR range | Coverage | Investment per account/yr |
|---|---|---|---|
| **Strategic** | Top 5%, often $100K+ | Named CSM + executive sponsor | $20K-50K |
| **Enterprise** | Next 15-20%, $20K-100K | Named CSM | $5K-15K |
| **Mid-market** | Next 30-40%, $5K-20K | Pooled CSM + automation | $1K-3K |
| **SMB / Long-tail** | Bottom 40-50%, <$5K | Tech-touch + self-serve | $50-500 |

**Run** the `scripts/customer_segmentation_designer.py` section below to design segmentation tiers + differential investment + ICP fit scoring.

See the `references/customer_segmentation_strategy.md` section below for ICP fit framework, tier transition triggers, and the kill list (customers below the investment floor).

### 3. CS Team Coverage Model

**The trap:** "Hire one CSM per X customers" with a single ratio across all segments.

The reality: coverage model depends on segment, ACV, and complexity. Pooled CSM works for low-touch; named CSM is required for strategic accounts.

**Coverage models:**

| Model | Best for | Ratio (ARR-per-CSM) | Trade-offs |
|---|---|---|---|
| **Tech-touch (no human)** | SMB, low ACV | $5M-15M+ | Automation cost; cannot save high-stakes deals |
| **Pooled CSM** | Mid-market | $2M-5M | Lower cost; less account intimacy |
| **Named CSM** | Enterprise | $500K-2M | Higher cost; deeper relationships |
| **Named CSM + exec sponsor** | Strategic | $300K-1M | Highest cost; reserved for top accounts |

**Run** the `scripts/cs_coverage_calculator.py` section below with book characteristics to calculate required CSM headcount and identify transition thresholds.

See the `references/cs_coverage_model.md` section below for ratios, ramp curves, and the "when to add a manager" trigger.

### 4. CS Team Org Evolution

**The wrong question:** "Should we hire a CSM or a Support engineer?"
**The right question:** "What's the next customer outcome we're failing to deliver, and what role unblocks that?"

**Critical distinctions (founders confuse these):**

| Role | Owns | Does NOT own |
|---|---|---|
| Customer Support | Reactive issue resolution (ticket queue) | Renewal, expansion, success outcomes |
| Customer Success Manager | Proactive value realization + renewal + expansion lead | Day-to-day tickets, implementation |
| Account Manager | Commercial relationship + expansion close | Day-to-day success, technical depth |
| Implementation Manager | Onboarding + go-live | Ongoing success after launch |
| CS Operations | Tooling, data, analytics, playbooks | Direct customer relationships |
| Customer Marketing | Advocacy, case studies, references | 1:1 customer relationships |

See the `references/cs_team_org_evolution.md` section below for stage-to-role map (seed → late-stage) + the AM-vs-CSM split decision.

## Workflows

### Workflow 1: Quarterly Retention Review (4 hours)
**Goal:** Decompose retention honestly + identify top-3 churn drivers.

```bash
# 1. Pull cohort data: closed/won by quarter for last 8 quarters
python3 the `scripts/retention_decomposition_analyzer.py` section below cohorts.json
# 2. Review GRR / NRR / contraction / expansion separately
# 3. For each cohort showing GRR < 90%: identify churn root cause (7-category taxonomy)
# 4. Cross-check with cs-cro-advisor: does the expansion math add up?
# 5. Cross-check with cs-cpo-advisor: are product gaps driving churn?
# 6. Output: top-3 leakage points + 90-day mitigation plan
```

### Workflow 2: Customer Segmentation Audit (1 day)
**Goal:** Re-segment customer base + reset differential investment.

```bash
# 1. Build customers.json with ARR, tenure, ICP fit signals
python3 the `scripts/customer_segmentation_designer.py` section below customers.json
# 2. Identify segment migration (mid-market → enterprise upgrades, downsells)
# 3. Identify kill list (customers below investment floor)
# 4. Output: new tier assignment + investment-per-tier + kill list for sales review
```

### Workflow 3: CS Team Sizing (1 week)
**Goal:** Size the CS team aligned to book composition + coverage model.

```bash
# 1. Build book.json with current customer base + planned acquisition
python3 the `scripts/cs_coverage_calculator.py` section below book.json
# 2. Calculate required CSM headcount by segment
# 3. Compare to current team; identify gaps
# 4. Cross-check with cs-chro-advisor on comp + leveling
# 5. Cross-check with cs-cfo-advisor on the cost
# 6. Output: 12-month hiring plan + role sequence
```

### Workflow 4: CS Team Roadmap (1 week)
**Goal:** Sequence next 18 months of CS hires aligned to customer outcomes.

1. List top 5 customer outcomes the company is failing to deliver
2. Map each outcome to the role that unblocks it (CSM / AM / IM / Support / CS Ops)
3. Sequence hires; respect prerequisite order
4. Cross-check with cs-chro-advisor

## Output Standards

```
**Bottom Line:** [one sentence — decision and rationale]
**The Decision:** [one of: retention | segmentation | coverage | next hire]
**The Evidence:** [numbers from the tool, not adjectives]
**How to Act:** [3 concrete next steps]
**Your Decision:** [the call only the founder can make]
```

## Adjacent Skills

- `c-level-advisor/skills/cro-advisor/` — Revenue math, NRR, expansion comp (CCO owns customer experience; CRO owns revenue math; clean split)
- `c-level-advisor/skills/cpo-advisor/` — Product strategy, JTBD (CCO surfaces product gaps; CPO decides roadmap)
- `c-level-advisor/skills/cmo-advisor/` — Customer marketing, advocacy, references
- `c-level-advisor/skills/cfo-advisor/` — CS team cost, retention-impact-on-revenue math
- `c-level-advisor/skills/chro-advisor/` — CS team hiring + leveling
- `business-growth/` — Tactical CS execution: health scores, CRM workflows, onboarding tooling

## References

- the `references/retention_decomposition.md` section below — GRR vs NRR honest math + 7-category churn taxonomy + leading indicator playbook
- the `references/customer_segmentation_strategy.md` section below — 4-tier framework + ICP fit scoring + tier transition triggers + kill list criteria
- the `references/cs_coverage_model.md` section below — Coverage model decision (tech-touch / pooled / named / named+exec) + ratio benchmarks + manager-trigger
- the `references/cs_team_org_evolution.md` section below — Stage-to-role map + 6-role definition table (CSM ≠ Support ≠ AM ≠ IM ≠ CS Ops ≠ Customer Marketing) + AM-vs-CSM split decision + anti-patterns

---

**Version:** 1.0.0
**Status:** Production Ready
**Disclaimer:** Retention benchmarks vary significantly by ACV, segment, and industry. This skill provides B2B SaaS-baseline guidance; consumer SaaS, marketplaces, and hardware all have materially different retention math.

## references/cs_coverage_model.md (inlined)

# CS Coverage Model — The Decision: "How do we cover our customer base — and when do we add CSMs?"

This reference answers exactly one decision: **what coverage model do we use, what's the ratio, and when do we add headcount?**

Pair with `scripts/cs_coverage_calculator.py` for automation.

## The Four Coverage Models

### Tech-Touch (no human CSM)
- **Best for:** SMB / long-tail, ACV < $5K, high-volume PLG products
- **Ratio:** Often $5M-$15M ARR per CSM-equivalent (a single CSM handles escalations only)
- **How it works:** Self-serve onboarding, in-product guidance, lifecycle email automation, community support
- **Tooling stack:** Pendo / Appcues / Userpilot (in-product), Customer.io / HubSpot (email), Discourse / Slack community

**Trade-offs:**
- Lowest cost per customer
- Cannot save high-stakes deals; tech-touch customers churn silently
- Requires investment in product onboarding UX and content
- Escalation path must exist — when a tech-touch account becomes valuable, a human takes over

### Pooled CSM (1:many)
- **Best for:** Mid-market, ACV $5K-$20K
- **Ratio:** $2M-$5M ARR per CSM; 50-150 accounts per CSM
- **How it works:** One CSM owns a pool of accounts; automation triggers proactive outreach; reactive when customers ask
- **Hallmarks:** Quarterly automated check-ins, library of playbooks, on-demand 1:1 when triggered

**Trade-offs:**
- Lower cost than named
- Less account intimacy; CSMs don't know all 100 customers deeply
- Works well only with strong CS Ops + health-score automation
- Burnout risk if pool grows too large

### Named CSM (1:few)
- **Best for:** Enterprise, ACV $20K-$100K
- **Ratio:** $500K-$2M ARR per CSM; 20-30 accounts per CSM
- **How it works:** Each customer has a named CSM who knows their business; weekly to monthly cadence; CSM owns the renewal
- **Hallmarks:** Account plans, QBRs, named relationship with customer contacts

**Trade-offs:**
- Standard for enterprise SaaS
- Higher cost (~$180K fully-loaded per CSM)
- CSM ramp time 3-6 months; turnover is expensive
- Named CSMs become single point of failure if they leave

### Named CSM + Executive Sponsor
- **Best for:** Strategic accounts, ACV $100K+
- **Ratio:** $300K-$1M ARR per CSM; 5-10 accounts per CSM; exec sponsor allocates 4-8 hrs/quarter per account
- **How it works:** Named CSM handles tactical relationship; executive sponsor handles strategic + reputation + escalation
- **Hallmarks:** EBRs with customer C-suite, custom roadmap input, multi-year contracts

**Trade-offs:**
- Highest cost (CSM + 5-10% of an exec's time)
- Reserved for top accounts where loss would be material to the company
- Exec sponsor must actually engage — ceremonial sponsorship destroys trust

## Choosing the Model per Segment

Rule of thumb: model follows segment, segment follows ARR + ICP fit.

| Segment | Default model | Override when |
|---|---|---|
| Strategic (top 5%) | Named + exec sponsor | Always — the cost is justified by retention + reference value |
| Enterprise (15-20%) | Named CSM | Downgrade to pooled if ACV barely qualifies AND tenure stable |
| Mid-market (30-40%) | Pooled CSM | Upgrade to named if customer is on Strategic-upgrade trajectory |
| SMB / Long-tail (40-50%) | Tech-touch | Upgrade to pooled if expansion potential is exceptional |

## The Ratio Math

ARR-per-CSM is the most-cited CS metric. It's a useful starting point but **not a target**.

**What "ARR-per-CSM" actually measures:** the ratio of revenue under a CSM's responsibility. Higher = more leveraged; lower = more intimate.

**Ratios by stage (B2B SaaS baseline):**

| Stage | Strategic | Enterprise | Mid-market | SMB |
|---|---|---|---|---|
| Seed | n/a | $300K-$800K | $1M-$3M | n/a |
| Series A | $500K-$1M | $800K-$1.5M | $2M-$4M | $5M+ |
| Series B / Growth | $700K-$1.5M | $1M-$2M | $3M-$5M | $8M+ |
| Late-stage | $1M-$2M | $1.5M-$3M | $4M-$8M | $15M+ |

**Industry variation:**
- **Lower ratios (more CSM density needed):** complex products, regulated industries, customer success critical to expansion
- **Higher ratios (more leverage possible):** simple products, low-complexity workflows, strong product UX

## When to Add a CSM

Two independent triggers:

1. **By ARR:** total tier ARR exceeds (current_csm_count × target_ratio + 20% buffer)
   - The 20% buffer absorbs ramp time of new hires
   - Don't wait until existing CSMs are at 100% capacity to hire

2. **By account count:** total tier accounts exceeds (current_csm_count × accounts_cap)
   - Named CSM cap is ~25 accounts; beyond that, attention degrades
   - Pooled CSM cap is ~150 accounts; beyond that, automation must increase

**Whichever triggers first.** Run `cs_coverage_calculator.py` quarterly.

## When to Add a Manager

A CS manager is needed when **any of these become true:**

1. **5+ ICs in a single tier:** the original CSM lead can no longer code AND manage
2. **8+ CSMs across the entire CS function:** spans of control exceed comfortable management
3. **CS is escalating to CTO/CEO for non-product issues weekly:** clear leadership gap

**Manager profile:**
- Internal promotion preferred (knows the playbooks)
- Strong on people management + cross-functional skills
- Has run a CS book themselves; not a pure people manager

## Ramp Curve

New CSMs are not productive at hire.

| Tier | Time to 50% productive | Time to fully productive |
|---|---|---|
| Strategic | 3 months | 6-9 months |
| Enterprise | 2 months | 4-6 months |
| Mid-market | 1 month | 2-3 months |
| SMB / Tech-touch | 2 weeks | 1 month |

**Operational implication:** hire 90 days BEFORE you need the capacity, not when you're already underwater.

## CS Comp Design

CS comp aligned to retention + expansion is the standard.

**Common structure (named CSM):**

- 70% base salary + 30% variable
- Variable split:
  - 50% of variable on gross retention (renewals)
  - 30% on net retention (expansion)
  - 20% on activity (QBRs completed, health-score green %, etc.)

**Critical anti-pattern:** comp CSMs on "customer happiness" or NPS only. They game it and don't drive renewals.

**Pooled CSM comp:** more weight on activity + automation health, less on individual account outcomes (which are statistical at this volume).

## When This Reference Doesn't Help

- **CS technology stack selection (Gainsight, ChurnZero, Vitally, etc.).** Tactical; see CS Ops resources.
- **Health-score formula design.** Tactical; depends on product data model.
- **Comp negotiation with individual CSMs.** HR / management territory.

This reference is about the strategic decision of coverage model + ratio + hiring trigger, not the operational implementation.

---

**Source authorities (non-exhaustive):**

- Gainsight — "CS Maturity Model" + state-of-the-industry reports
- TSIA (Technology Services Industry Association) — annual CS benchmarks including ARR-per-CSM by segment
- Nick Mehta, Allison Pickens — "The Customer Success Economy" (Wiley, 2020)
- ChurnZero — "CS Salary Survey" annual report (CSM comp benchmarks)
- David Skok — SaaS Metrics 2.0 (CAC payback economics that fund CS)
- Lincoln Murphy — extensive writing on pooled vs named models
- Pacific Crest / KeyBanc Capital Markets — annual SaaS survey including CS-as-% of revenue benchmarks

## references/cs_team_org_evolution.md (inlined)

# CS Team Org Evolution — The Decision: "What CS role do we hire next, and how is CS different from Support / AM / IM?"

This reference answers exactly one decision: **for our stage and the customer outcomes we're failing to deliver, what is the next CS role to hire?**

## The Wrong Question

> "Should we hire a CSM or a Support engineer?"

This is the wrong question. Most CSMs and Support engineers hired at the wrong stage cannot deliver value because:
- The role they're hired into doesn't match the customer outcomes being missed
- The infrastructure (CRM, health scores, playbooks) isn't ready for them to be productive
- Founders confuse the four customer-facing roles and hire the wrong one

## The Right Question

> "What customer outcome are we failing to deliver, and which role unblocks that?"

This shifts hiring from role-taxonomy to outcome-shipping. CS org grows in response to specific failure modes.

## The Six Customer-Facing Roles (founders confuse these)

| Role | Owns | Does NOT own |
|---|---|---|
| **Customer Support** | Reactive issue resolution (ticket queue); product knowledge; first response | Renewal, expansion, strategic relationship, proactive outreach |
| **Customer Success Manager (CSM)** | Proactive value realization + renewal + expansion lead | Day-to-day support tickets, technical implementation |
| **Account Manager (AM)** | Commercial relationship + expansion close + contract negotiation | Day-to-day success, technical depth, ticket resolution |
| **Implementation Manager (IM)** | Onboarding + go-live + first-value delivery | Ongoing success after launch (hands off to CSM) |
| **CS Operations (CS Ops)** | Tooling, data, analytics, playbooks, health scores | Direct customer relationships |
| **Customer Marketing** | Advocacy, case studies, references, customer events | 1:1 customer relationships, renewal/expansion |

**The most common confusions:**
- **CSM = Support:** No. CSMs do proactive value realization. Support is reactive.
- **CSM = AM:** Some companies combine; risky. CSM lens is success outcomes; AM lens is commercial.
- **CSM = Implementation:** No. Implementation is launch-bounded; CSM is ongoing.

## The Five Stages

### Stage 1: Pre-PMF / Pre-seed / Seed
**Team size:** 1-15 people. **CS team:** 0 dedicated.

**Reality:** Founder does customer success. Every customer is hand-held by a co-founder. This is fine and even useful — customer obsession is the right founder behavior at this stage.

**Don't hire:** CSM, Support engineer, AM. Premature.

**Tooling:** Direct customer Slack channels, email, weekly founder check-ins. No CRM needed beyond a spreadsheet.

**When to move to stage 2:** Founder is spending >40% of week on customer issues AND has 10+ paying customers AND can articulate the post-sale playbook clearly.

### Stage 2: Series A
**Team size:** 15-50 people. **CS team:** 1-3.

**First hire: Customer Success Manager (NOT Support engineer first).**

Why: at this stage the biggest leakage is proactive value realization, not ticket volume. CSM handles onboarding, renewal preparation, expansion identification.

Profile:
- 3-5 years experience in B2B SaaS CS
- Strong product fluency (can demo and explain)
- Comfortable with ambiguity (playbooks don't exist yet — they'll build them)

**Second hire: Customer Support engineer / specialist.**

Why: once you have 30+ paying customers, ticket volume becomes real. Support handles the reactive load so CSMs can stay proactive.

Profile:
- Strong technical aptitude + customer empathy
- Comfortable with the product
- Documentation-oriented (will build the knowledge base)

**Third hire: Implementation specialist (often part-time / shared with CSM).**

Why: at higher ACVs, onboarding is its own discipline. Bad onboarding kills retention before the customer ever sees the product's value.

**Don't hire yet:** AM (CSM handles renewals), CS Ops (CSMs do their own ops), Customer Marketing.

**When to move to stage 3:** 100+ paying customers, $1M+ ARR, 3+ CSMs, segmentation tiers are real.

### Stage 3: Series B
**Team size:** 50-200. **CS team:** 4-10.

**Fourth hire: CS Manager (internal promotion).**

Why: 4+ CSMs need a manager. Original CSM lead should be promoted internally; external hires miss the playbook context.

**Fifth hire: CS Operations.**

Why: by Series B, CSMs are spending 30%+ of their time on tooling, reporting, and data work. CS Ops centralizes this; CSMs get their time back for customer-facing work.

Profile:
- Analytical (SQL + spreadsheets minimum; ideally light scripting)
- Has run CRM workflows (Gainsight, ChurnZero, Vitally, or even just Salesforce reports)
- Builds health scores, playbook automation, exec dashboards

**Sixth hire (conditional): Account Manager — separate from CSM.**

Trigger:
- CSMs are good at success but bad at commercial (renewals delayed, expansion under-closed)
- ACV justifies a dedicated commercial role (Enterprise+ segment)
- Multi-product company where cross-sell motion is distinct

Profile: closer / commercial DNA, NOT a success person. AM owns the contract; CSM owns the relationship and success outcomes.

**Seventh hire (conditional): Customer Marketing.**

Trigger:
- 5+ public reference customers
- Conference / event presence needed
- Advocacy is a strategic priority

**When to move to stage 4:** 250+ customers, $5M+ ARR, multiple segment tiers, CS team is 8+ people.

### Stage 4: Growth (Series C / pre-IPO)
**Team size:** 200-1000. **CS team:** 10-50.

**Director / VP CS.**

Triggers:
- CS team is 10+
- CS is a board-level conversation (NRR is in the company narrative)
- CS strategy needs an executive who isn't the founder

Profile: has run CS org at $20M+ ARR, scaled CS through hyper-growth, has comp + ladder + comp-plan design experience.

**Tier-specific specialization:**

By this stage, CSM roles should specialize:
- Strategic CSM: senior, multi-account, executive-facing
- Enterprise CSM: standard CSM career path
- Mid-market CSM: pooled coverage, automation-heavy
- SMB / tech-touch lead: 1 CSM owns the entire long-tail

**Implementation team scaled separately:** dedicated Implementation Managers for Strategic + Enterprise, hand-offs to CSMs at go-live.

**Add: Renewals team (optional but common at growth stage).**

Trigger: CSMs are losing focus on success outcomes because renewal-cycle work consumes them. Dedicated Renewals team takes contract management; CSMs stay on success.

### Stage 5: Late-stage (Series D+, post-IPO)
**Team size:** 1000+. **CS team:** 50-300+.

**CCO promotion or hire.**

Triggers:
- CS is in the company strategic narrative
- Customer experience as a whole (CS + Support + Marketing + Product feedback loops) needs a single leader
- Multi-product portfolio needs unified customer view

CCO profile:
- Has run CS / CX at scale ($100M+ ARR)
- Strong on cross-functional (product, marketing, sales) collaboration
- Comfortable with board-level reporting on retention

**Customer Operations (CustOps) as a unified function.**

Combines: CS Ops + Support Ops + Customer Marketing Ops + Customer Data infra. Centralized, serves all customer-facing teams.

**Federated CSM model.**

CSMs embed in product lines / verticals / geographies. Central CS function provides playbooks + tooling + governance; embedded CSMs deliver day-to-day.

## The AM vs CSM Split Decision

The single most-debated CS org question.

**When to split (separate AM and CSM):**
- ACV $20K+ (Enterprise+)
- CSMs hate commercial work and are losing renewals
- Multi-product cross-sell motion is distinct from success outcomes
- Sales-led GTM model (AM is a natural extension of the AE)

**When NOT to split (CSM owns commercial):**
- Mid-market and below
- PLG / self-serve motion
- Small CS team where context-switching cost is low
- Founder still close enough to deals

**The hybrid (most common):**
- CSM owns relationship + renewal
- AM exists ONLY for expansion close (when complex commercial work justifies a closer)
- AM commission split between CSM (who identified) and AM (who closed)

## Anti-Patterns

- **Hiring Support as the first CS hire.** Support solves a problem you may not yet have at sub-50 customers; CSM solves a problem you have at day one (proactive value).
- **Hiring CS Ops before CSMs.** Premature; nothing to operate. CS Ops emerges from the friction CSMs experience.
- **Promoting the top CSM to manager without training.** Best ICs often fail as managers; provide management training or external hire.
- **CSM + AM combined indefinitely.** Works at sub-$5M ARR; breaks above. Plan the split before it becomes a crisis.
- **CSM = "Support Plus."** Tickets routed to CSMs because "they know the customer best" destroys CSM proactive time. Strict ticket routing to Support.
- **Treating Customer Marketing as a CS extension.** Different discipline; reports up through Marketing, not CS, in most healthy orgs.
- **Hiring a CCO at sub-$10M ARR.** Political role; nothing to operate. Wait until the function justifies an executive.

## The Hiring Sequencing Rule

Never hire the next CS role until:
1. The current role is filled and ramped (3-6 months in seat)
2. That role has shipped a specific customer outcome
3. You can name the gap the next hire will fill

**The discipline:** every CS hire ties to a specific customer outcome the business is currently failing to deliver.

## When This Reference Doesn't Help

- **Comp benchmarking for specific roles.** See `c-level-advisor/skills/chro-advisor/scripts/comp_benchmarker.py`.
- **Leveling ladders.** See `c-level-advisor/skills/chro-advisor/references/leveling_ladders.md`.
- **CS Ops tooling selection (Gainsight, ChurnZero, Vitally, etc.).** Tactical; not strategic.
- **Performance management.** Standard people management.

This reference is about strategic CS team evolution as a function of customer outcomes, not HR mechanics.

---

**Source observations (non-exhaustive):**

- Nick Mehta, Dan Steinman, Lincoln Murphy — "Customer Success" (Wiley, 2016)
- Nick Mehta, Allison Pickens — "The Customer Success Economy" (Wiley, 2020) — chapters on org evolution
- Bessemer Venture Partners — "State of the Cloud" annual report (CS-as-% of revenue benchmarks)
- TSIA — annual CS benchmarks including org structure across SaaS stages
- Gainsight — Pulse conference talks on org maturity
- Direct observations from 30+ B2B SaaS CS org evolutions, 2018-2026
- ChurnZero — annual CS salary + ratio surveys
- Lincoln Murphy — extensive blog writing on AM vs CSM split

## references/customer_segmentation_strategy.md (inlined)

# Customer Segmentation Strategy — The Decision: "How do we invest differently across customers?"

This reference answers exactly one decision: **which customers get how much investment from CS — and why?**

Pair with `scripts/customer_segmentation_designer.py` for automation.

## The Failure Mode

> "We treat all our customers equally."

This is operationally false (you can't) and strategically wrong (you shouldn't). Equal treatment means:
- Strategic accounts get under-served (executive sponsorship goes to whoever's loudest)
- SMB accounts get over-served (high-touch CS time that destroys unit economics)
- Misfit accounts consume resources that should fund the next strategic acquisition

The discipline is **differential investment**: more CS time and budget per dollar of ARR for high-fit, high-value accounts; less or none for low-fit, low-value accounts.

## The 4-Tier Framework

Standard B2B SaaS framework. ARR ranges are baseline; adjust for your ACV distribution.

### Tier 1: Strategic
- **ARR range:** Top 5% of accounts, typically $100K+
- **% of customers:** ~5%
- **% of ARR:** often 30-50% (Pareto distribution)
- **Coverage model:** Named CSM + executive sponsor + dedicated implementation
- **Investment per account/yr:** $20K-50K (CSM time + exec time + custom work)
- **Examples:** Top 10 logos by ARR, design-partner accounts, public-reference customers

**Hallmarks:**
- Multi-year contracts with QBRs / EBRs
- Custom integrations, API support, prioritized roadmap input
- Executive sponsor on the customer side AND on yours
- Reference + advocacy expected

### Tier 2: Enterprise
- **ARR range:** Next 15-20%, typically $20K-$100K
- **% of customers:** ~15-20%
- **% of ARR:** often 25-35%
- **Coverage model:** Named CSM
- **Investment per account/yr:** $5K-15K
- **Examples:** Mid-sized companies, departmental deployments at large companies

**Hallmarks:**
- Annual contracts, quarterly check-ins
- Standard integrations
- Single primary CSM, no executive sponsor unless escalated

### Tier 3: Mid-Market
- **ARR range:** Next 30-40%, typically $5K-$20K
- **% of customers:** ~30-40%
- **% of ARR:** ~15-25%
- **Coverage model:** Pooled CSM + automation (1:many)
- **Investment per account/yr:** $1K-3K
- **Examples:** Growing SMBs, smaller departmental deployments

**Hallmarks:**
- Pooled CSM model: one CSM owns 50-150 accounts, automation triggers human touch
- Annual contract auto-renew default
- Self-serve onboarding with optional human support
- Standard health scoring + trigger-based intervention

### Tier 4: SMB / Long-Tail
- **ARR range:** Bottom 40-50%, typically <$5K
- **% of customers:** ~40-50%
- **% of ARR:** often <10%
- **Coverage model:** Tech-touch + self-serve
- **Investment per account/yr:** $50-500 (mostly automation cost)
- **Examples:** Solo users, small teams, freemium/PLG converts

**Hallmarks:**
- Fully self-serve onboarding
- Email-based + community-based support
- 1 CSM for the entire tier (escalation handler only)
- Monthly or annual contracts; high price sensitivity

## ICP Fit Scoring (0-10 weighted)

Segmentation by ARR alone is incomplete. A $50K customer with poor ICP fit may cost more than they earn. Layer ICP fit on top.

**Recommended weighting:**

| Signal | Weight | Why |
|---|---|---|
| in_target_industry | 2.0 | Industry fit drives product-market fit |
| in_target_size_range | 1.5 | Wrong size = wrong feature requirements |
| uses_target_workflow | 2.0 | Workflow fit is the strongest retention predictor |
| has_executive_sponsor | 1.5 | Single-threaded accounts churn 3-5x more |
| advocates_publicly | 1.0 | Public advocacy is a strong forward signal |
| expansion_potential_high | 1.0 | Existing customers ARE the next round of revenue |
| competitor_concentration_low | 1.0 | High competitor concentration = price war risk |

**Score interpretation:**

| Score | Meaning |
|---|---|
| 8-10 | Strong ICP fit; invest aggressively, regardless of current ARR |
| 5-7 | Decent fit; standard tier investment |
| 0-4 | Poor fit; consider tech-touch only, or kill list |

## The Kill List (politically difficult, financially obvious)

**Kill candidate criteria** (any one is a yellow flag; two or more is a kill):

- ICP fit score < 5
- Annual support cost > 50% of ARR
- Tenure < 12 months AND multiple escalations
- Customer's company has recently been acquired by a larger conflicting entity
- Customer is in a declining industry / shutting down

**The 3 paths for kill candidates:**

1. **Do not renew.** Send a polite non-renewal communication 60-90 days before contract end.
2. **Downgrade to tech-touch.** Remove CSM coverage; let the customer self-serve. Many will churn naturally; some will stick if the product is actually serving them.
3. **Raise price to cost-recover.** Make the renewal pricing reflect the real cost of serving them. If they accept, great. If they leave, also fine.

**Anti-pattern:** "Strategic accounts" that are actually kill candidates. Founders often protect their first 5-10 customers far past the point of economic sense. Quarterly audits force the conversation.

## Tier Transition Triggers

Customers migrate between tiers. Standard triggers:

- **SMB → Mid-market:** ARR grows above $5K AND tenure > 12 months AND ICP fit ≥ 6
- **Mid-market → Enterprise:** ARR grows above $20K AND has dedicated executive contact
- **Enterprise → Strategic:** ARR above $100K AND multi-year deal AND expansion potential AND named exec sponsor on both sides
- **Down-tier:** ARR drops below tier floor OR ICP fit drops AND quarterly review confirms

**Operational discipline:** quarterly tier review forced for every customer above $5K. Below $5K, automation handles tier assignment.

## Why Segmentation Is Strategic, Not Operational

Segmentation seems like an ops question ("how do we organize the book?"). It's actually a strategic question: **which customers does the company exist to serve?**

A segmentation that has 70% of customers in the "Strategic" tier means the company isn't choosing — and likely is over-investing in the long tail relative to ARR concentration. A segmentation with 70% in "SMB / long-tail" means the company is a PLG/SMB business and should design CS, product, and pricing accordingly.

**Segmentation = strategy in operational form.** Get it wrong, and your CS team, product roadmap, and pricing all misfire.

## When This Reference Doesn't Help

- **Setting up segmentation in your CRM.** Tactical; use Salesforce / HubSpot / etc. native tier fields.
- **ICP refinement when product-market fit is unclear.** See `c-level-advisor/skills/cpo-advisor/` for PMF framework first.
- **Pricing strategy across tiers.** See `c-level-advisor/skills/cmo-advisor/` and consider Patrick Campbell's "Monetizing Innovation".

This reference is about the strategic design of differential investment, not the CRM implementation.

---

**Source authorities (non-exhaustive):**

- Lincoln Murphy — "Customer Success" (Wiley, 2016) + extensive blog on segmentation
- Bain & Co. — "Net Promoter System" research on differential treatment of "promoters"
- Bain — "The Loyalty Effect" (Reichheld) — economics of long-term customer value
- Tomasz Tunguz (Redpoint) — multiple essays on tiered CS coverage
- David Skok — SaaS Metrics 2.0 on the Pareto distribution of revenue and the long-tail problem
- ChartMogul / ProfitWell SaaS benchmarks — distribution of customers by ACV across SaaS companies
- Adamson, Dixon, Toman — "The Challenger Customer" (Portfolio, 2015) — buying-center concentration and CS implication

## references/retention_decomposition.md (inlined)

# Retention Decomposition — The Decision: "Is our retention number honest?"

This reference answers exactly one decision: **what does our retention number actually mean, and where is the leakage?**

Pair with `scripts/retention_decomposition_analyzer.py` for automation.

## The Vanity Trap

> "Our NRR is 115%, retention is great."

Wrong question. NRR can hide a leaky bucket: 85% gross retention + 30% expansion from existing customers = 115% NRR. The product is failing for 15% of paying customers; expansion from the survivors is masking the failure.

**Always decompose:**

```
NRR = Gross Retention (GRR) − Contraction + Expansion
```

If GRR < 85% but NRR > 100%, you have a **leaky bucket**. Acquisition spend keeps the metric up; eventually expansion can't outrun churn.

## The Honest Metrics

### Gross Revenue Retention (GRR)
**Definition:** Of the ARR that existed at the start of period N, how much remains at the end of period N+1, NOT counting expansion?

**Formula:** `GRR = (starting_arr - churn_arr - contraction_arr) / starting_arr`

**Thresholds (B2B SaaS baseline):**

| Stage | Healthy | Concerning | Critical |
|---|---|---|---|
| Seed / Series A | ≥ 85% | 75-85% | < 75% |
| Series B / Growth | ≥ 90% | 85-90% | < 85% |
| Late-stage / Scale | ≥ 95% | 90-95% | < 90% |

**This is the truth metric.** Without it, you cannot diagnose product-market fit problems.

### Net Revenue Retention (NRR)
**Definition:** GRR plus expansion from existing customers.

**Formula:** `NRR = GRR + (expansion_arr / starting_arr)`

**Thresholds:**

| Stage | Healthy | Concerning | Critical |
|---|---|---|---|
| Seed / Series A | ≥ 100% | 95-100% | < 95% |
| Series B / Growth | ≥ 110% | 100-110% | < 100% |
| Late-stage / Scale | ≥ 120% | 110-120% | < 110% |

**This is the vanity metric in isolation.** Useful only when reported alongside GRR.

### Logo Retention
**Definition:** % of customers (count, not dollars) who renewed.

**Why it matters separately:** dollar retention can stay healthy if you lose lots of small customers and retain big ones. Logo retention exposes whether you're losing the long tail.

**Thresholds:** typically tracks GRR within 3-5 percentage points.

## The 7-Category Churn Taxonomy

Every churned customer falls into one of these categories. Tracking the distribution tells you what to fix.

| Category | Definition | Preventable? | Fix |
|---|---|---|---|
| **product_fit** | Product didn't solve the customer's actual JTBD | Mostly yes (long term) | Sharpen ICP, fix onboarding mismatch, OR accept and price-segment out |
| **competitor_loss** | Lost to a competitor with better fit / price | Partially | Competitive intelligence, product differentiation, pricing review |
| **no_value_realized** | Customer never reached time-to-value; onboarding gap | Yes | Onboarding redesign, milestone tracking, intervention triggers |
| **pricing** | Price-driven churn (too expensive, or perceived as low value) | Sometimes | Price-value re-audit; segmentation; downsell offers vs churn |
| **champion_left** | Internal champion changed roles or left the customer company | Partially | Multi-threading: avoid single-champion dependency |
| **company_event** | M&A, layoffs, shutdown — not your fault | No | Track frequency; if high, your ICP may be unstable |
| **tactical_failure** | Service / support failure — preventable with better CS execution | Yes (always) | CS playbook gaps, response time, escalation paths |

**Preventable churn = product_fit + no_value_realized + tactical_failure.** If preventable churn > 50% of total, your CS function has clear leverage. Below 30%, churn is mostly structural (ICP, market, competitors).

## Leading Indicators (catch churn before it happens)

By the time a customer cancels, you're 60-90 days late. Leading indicators give 30-90 days warning.

**Product engagement signals:**
- Drop in daily active users (DAU) per account (week-over-week trend)
- Drop in "depth of use" — features touched per session
- Drop in API calls (for technical products)
- No login from any user in account for 14+ days

**Commercial signals:**
- Failed payment / payment delay
- Reduction in seat count (often precedes contraction or full churn)
- Champion stops responding to QBR scheduling
- Account team reassignment on customer's side

**Sentiment signals:**
- NPS / CSAT drop > 2 points
- Support ticket volume spike (paradoxically — high engagement, not low)
- Negative sentiment in support tickets (manual or NLP-tagged)
- Public review or social media complaint

**Action:** Build a health score using 3-5 of these. When score crosses threshold, CSM intervention triggers.

## Cohort Analysis: Mandatory Discipline

Pull retention by **acquisition cohort** (quarter or month), not by reporting period. Reporting-period retention mixes cohorts and hides which acquisition vintage is leaky.

**Pattern to watch:**

- Cohort GRR **improves over time** = product quality improving, onboarding maturing
- Cohort GRR **flat** = stable product, no quality regression but no improvement
- Cohort GRR **degrading** = recent cohorts churning faster than older ones → quality regression, ICP drift, or wrong customer acquisition

The third pattern is a critical signal. Acquire less, fix product, or both.

## NPS / CSAT — Use Carefully

NPS is a directional indicator, not a precise measurement. Useful for:
- Trends quarter-over-quarter
- Comparison across segments (e.g., enterprise NPS vs SMB NPS)
- Specific transactional moments (post-onboarding, post-renewal)

NOT useful for:
- Benchmarking against other companies (calculation methodology varies)
- Predicting individual customer churn (better signals exist)
- Single-shot decisions ("our NPS is 35, so we're good")

## When This Reference Doesn't Help

- **Implementing health scores in your CRM.** Tactical; see business-growth/ skills.
- **Setting up NPS survey infrastructure.** Use Delighted, Wootric, Pendo, etc.
- **CS comp design.** See `c-level-advisor/skills/chro-advisor/`.
- **Pricing strategy.** See `c-level-advisor/skills/cmo-advisor/` and consider Patrick Campbell's "Monetizing Innovation" framework.

This reference is about reading retention data honestly, not about gathering it.

---

**Source authorities (non-exhaustive):**

- Nick Mehta, Dan Steinman, Lincoln Murphy — "Customer Success" (Wiley, 2016) — foundational text for the modern CS discipline
- Lincoln Murphy — "Customer Success: Building a Customer Engagement and Retention Framework" — defines GRR/NRR/CHURN clearly
- David Skok (Matrix Partners) — "SaaS Metrics 2.0" (forEntrepreneurs blog) — financial framework for retention math
- Bessemer Venture Partners — "State of the Cloud" annual report — benchmark retention numbers across SaaS stages
- ChartMogul / ProfitWell SaaS Benchmarks — public industry benchmarks for NRR/GRR by stage and ACV
- Reichheld, Fred — "The Loyalty Effect" (HBS Press, 1996) — origin of NPS framework and retention economics
- Tomasz Tunguz (Redpoint) — extensive writing on NRR vs GRR and the leaky bucket pattern

## scripts/cs_coverage_calculator.py (inlined — save as cs_coverage_calculator.py to run)

```python
#!/usr/bin/env python3
"""cs_coverage_calculator.py — Calculate CS team headcount per coverage model.

Stdlib-only. Takes a book of business and outputs:
  - Required CSM headcount per tier
  - Coverage model recommendation (tech-touch / pooled / named / named+exec)
  - Manager-trigger threshold (when to add a CS manager)
  - 12-month hiring plan if growth_target_pct is provided

Deterministic logic based on ratios + model thresholds.

Input schema (JSON):
{
  "book": {
    "strategic": {"customer_count": 8, "total_arr_usd": 3200000, "current_csm_count": 1},
    "enterprise": {"customer_count": 42, "total_arr_usd": 2100000, "current_csm_count": 2},
    "mid_market": {"customer_count": 120, "total_arr_usd": 1080000, "current_csm_count": 1},
    "smb_long_tail": {"customer_count": 280, "total_arr_usd": 560000, "current_csm_count": 0}
  },
  "growth_target_pct": 0.40   # expected book growth in next 12 months
}

Usage:
    python cs_coverage_calculator.py                       # uses embedded sample
    python cs_coverage_calculator.py path/to/book.json
    python cs_coverage_calculator.py book.json --output json
"""

import argparse
import json
import math
import sys
from typing import Any, Dict, List


SAMPLE: Dict[str, Any] = {
    "book": {
        "strategic": {"customer_count": 8, "total_arr_usd": 3_200_000, "current_csm_count": 1},
        "enterprise": {"customer_count": 42, "total_arr_usd": 2_100_000, "current_csm_count": 2},
        "mid_market": {"customer_count": 120, "total_arr_usd": 1_080_000, "current_csm_count": 1},
        "smb_long_tail": {"customer_count": 280, "total_arr_usd": 560_000, "current_csm_count": 0},
    },
    "growth_target_pct": 0.40,
}


# Coverage model ratios (ARR-per-CSM target by tier)
COVERAGE_MODELS = {
    "strategic": {
        "model": "Named CSM + exec sponsor",
        "arr_per_csm_target": 800_000,    # mid-range of $300K-$1M ratio
        "accounts_per_csm_max": 8,        # named coverage cap
        "fully_loaded_cost_yr": 220_000,  # CSM total comp at strategic
    },
    "enterprise": {
        "model": "Named CSM",
        "arr_per_csm_target": 1_200_000,  # mid-range of $500K-$2M
        "accounts_per_csm_max": 25,       # named caps at 20-30
        "fully_loaded_cost_yr": 180_000,
    },
    "mid_market": {
        "model": "Pooled CSM + automation",
        "arr_per_csm_target": 3_500_000,  # mid-range of $2M-$5M
        "accounts_per_csm_max": 150,      # pooled allows higher count
        "fully_loaded_cost_yr": 140_000,
    },
    "smb_long_tail": {
        "model": "Tech-touch + self-serve",
        "arr_per_csm_target": 10_000_000, # 1 CSM for escalations only
        "accounts_per_csm_max": 1000,     # primarily tech-touch
        "fully_loaded_cost_yr": 110_000,
    },
}


def required_csms(tier_book: Dict[str, Any], model: Dict[str, Any]) -> Dict[str, Any]:
    arr = tier_book.get("total_arr_usd", 0)
    accounts = tier_book.get("customer_count", 0)
    if arr == 0 and accounts == 0:
        return {"required": 0, "binding_constraint": "no book"}

    by_arr = math.ceil(arr / model["arr_per_csm_target"]) if arr else 0
    by_accounts = math.ceil(accounts / model["accounts_per_csm_max"]) if accounts else 0
    required = max(by_arr, by_accounts)
    binding = "arr" if by_arr >= by_accounts else "accounts"

    return {
        "required": required,
        "by_arr_constraint": by_arr,
        "by_accounts_constraint": by_accounts,
        "binding_constraint": binding,
    }


def analyze(payload: Dict[str, Any]) -> Dict[str, Any]:
    book = payload.get("book", {})
    growth = payload.get("growth_target_pct", 0)

    per_tier = []
    total_required_now = 0
    total_required_future = 0
    total_current = 0
    total_cost_now = 0
    total_cost_future = 0

    for tier_key in ("strategic", "enterprise", "mid_market", "smb_long_tail"):
        tier_book = book.get(tier_key, {})
        model = COVERAGE_MODELS[tier_key]

        req_now = required_csms(tier_book, model)

        # Future book (12mo with growth)
        future_arr = tier_book.get("total_arr_usd", 0) * (1 + growth)
        future_accounts = math.ceil(tier_book.get("customer_count", 0) * (1 + growth))
        future_book = {"total_arr_usd": future_arr, "customer_count": future_accounts}
        req_future = required_csms(future_book, model)

        current = tier_book.get("current_csm_count", 0)
        gap_now = req_now["required"] - current
        gap_future = req_future["required"] - current

        per_tier.append({
            "tier": tier_key,
            "model": model["model"],
            "arr_per_csm_target": model["arr_per_csm_target"],
            "current_arr": tier_book.get("total_arr_usd", 0),
            "current_customers": tier_book.get("customer_count", 0),
            "current_csm_count": current,
            "required_csm_now": req_now["required"],
            "required_csm_12mo": req_future["required"],
            "binding_constraint": req_now["binding_constraint"],
            "gap_now": gap_now,
            "gap_12mo": gap_future,
            "annual_cost_required_now": req_now["required"] * model["fully_loaded_cost_yr"],
            "annual_cost_required_12mo": req_future["required"] * model["fully_loaded_cost_yr"],
        })

        total_required_now += req_now["required"]
        total_required_future += req_future["required"]
        total_current += current
        total_cost_now += req_now["required"] * model["fully_loaded_cost_yr"]
        total_cost_future += req_future["required"] * model["fully_loaded_cost_yr"]

    # Manager trigger: a CS manager is needed when a single function has 5+ ICs
    manager_triggers = []
    for t in per_tier:
        if t["required_csm_12mo"] >= 5:
            manager_triggers.append({
                "tier": t["tier"],
                "trigger": "5+ ICs in tier",
                "recommendation": f"Add CS manager for {t['tier']} when scaling to {t['required_csm_12mo']}+ CSMs",
            })
    # Overall function trigger
    if total_required_future >= 8 and not manager_triggers:
        manager_triggers.append({
            "tier": "overall",
            "trigger": "8+ CSMs across team",
            "recommendation": "Add CS manager / Head of CS",
        })

    # Hiring sequencing (largest gap first, but cap at one hire per quarter per tier)
    hiring_plan = []
    sorted_gaps = sorted(per_tier, key=lambda x: -x["gap_12mo"])
    quarter = 1
    for t in sorted_gaps:
        if t["gap_12mo"] <= 0:
            continue
        for i in range(t["gap_12mo"]):
            hiring_plan.append({
                "quarter": f"Q{quarter}",
                "tier": t["tier"],
                "role": f"CSM ({t['model']})",
            })
            quarter = (quarter % 4) + 1

    return {
        "per_tier": per_tier,
        "manager_triggers": manager_triggers,
        "hiring_plan_12mo": hiring_plan,
        "totals": {
            "current_csm_count": total_current,
            "required_csm_now": total_required_now,
            "required_csm_12mo": total_required_future,
            "gap_now": total_required_now - total_current,
            "gap_12mo": total_required_future - total_current,
            "annual_cost_required_now": total_cost_now,
            "annual_cost_required_12mo": total_cost_future,
            "growth_target_pct": payload.get("growth_target_pct", 0),
        },
    }


def render_text(result: Dict[str, Any], source: str) -> str:
    lines = []
    lines.append("=" * 72)
    lines.append("CS TEAM COVERAGE CALCULATION")
    lines.append(f"Source: {source}")
    lines.append("=" * 72)
    lines.append("")

    t = result["totals"]
    lines.append(f"Book growth assumption (12mo): {t['growth_target_pct']*100:.0f}%")
    lines.append("")
    lines.append(f"Current CSMs: {t['current_csm_count']}")
    lines.append(f"Required now: {t['required_csm_now']}  (gap: {t['gap_now']:+d})")
    lines.append(f"Required in 12mo: {t['required_csm_12mo']}  (gap: {t['gap_12mo']:+d})")
    lines.append("")
    lines.append(f"Annual CSM cost (now): ${t['annual_cost_required_now']:,}")
    lines.append(f"Annual CSM cost (12mo at growth): ${t['annual_cost_required_12mo']:,}")
    lines.append("")
    lines.append("-" * 72)
    lines.append("PER-TIER BREAKDOWN:")
    lines.append("")

    for r in result["per_tier"]:
        gap_marker = "⚠️ " if r["gap_now"] > 0 else "✓"
        lines.append(f"  {r['tier']:<16} {r['model']}")
        lines.append(f"    Book: ${r['current_arr']:,.0f} across {r['current_customers']} customers")
        lines.append(f"    Target ratio: ${r['arr_per_csm_target']:,}/CSM (binding: {r['binding_constraint']})")
        lines.append(f"    Current CSMs: {r['current_csm_count']}  |  Required now: {r['required_csm_now']}  |  Required 12mo: {r['required_csm_12mo']}")
        lines.append(f"    {gap_marker} Gap now: {r['gap_now']:+d}  |  Gap 12mo: {r['gap_12mo']:+d}")
        lines.append("")

    lines.append("-" * 72)

    if result["manager_triggers"]:
        lines.append("MANAGER TRIGGER(S):")
        for mt in result["manager_triggers"]:
            lines.append(f"  • {mt['tier']:<12} — {mt['trigger']}: {mt['recommendation']}")
        lines.append("")

    if result["hiring_plan_12mo"]:
        lines.append(f"12-MONTH HIRING PLAN ({len(result['hiring_plan_12mo'])} hires):")
        for h in result["hiring_plan_12mo"]:
            lines.append(f"  {h['quarter']}: {h['role']:<45} (tier: {h['tier']})")
        lines.append("")

    lines.append("-" * 72)
    lines.append("REMINDER: ARR-per-CSM ratios are starting points, not laws. ACV, product complexity,")
    lines.append("and customer maturity shift the ratios materially. Re-run quarterly with updated book.")
    return "\n".join(lines)


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Calculate CS team headcount per coverage model + 12-month hiring plan.",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog=__doc__,
    )
    parser.add_argument("path", nargs="?", help="Path to book JSON (uses embedded sample if omitted)")
    parser.add_argument("--output", choices=("text", "json"), default="text", help="Output format")
    args = parser.parse_args()

    if args.path:
        try:
            with open(args.path, "r", encoding="utf-8") as f:
                payload = json.load(f)
            source = args.path
        except (IOError, OSError) as e:
            print(f"error: could not read {args.path}: {e}", file=sys.stderr)
            return 1
        except json.JSONDecodeError as e:
            print(f"error: invalid JSON in {args.path}: {e}", file=sys.stderr)
            return 1
    else:
        payload = SAMPLE
        source = "<embedded sample: 450-customer B2B SaaS book at $6.9M ARR>"

    result = analyze(payload)

    if args.output == "json":
        print(json.dumps({"source": source, **result}, indent=2))
    else:
        print(render_text(result, source))

    return 0


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/customer_segmentation_designer.py (inlined — save as customer_segmentation_designer.py to run)

```python
#!/usr/bin/env python3
"""customer_segmentation_designer.py — Design tiered segmentation + ICP fit scoring.

Stdlib-only. Takes a customer list and outputs:
  - Tier assignment (Strategic / Enterprise / Mid-market / SMB-long-tail)
  - ICP fit score per customer (0-10) based on weighted attributes
  - Differential investment recommendation per tier
  - Kill list (customers below investment-payback floor)

Deterministic logic. Same input -> same output.

Input schema (JSON):
{
  "customers": [
    {
      "name": "AcmeCorp",
      "arr_usd": 180000,
      "tenure_months": 18,
      "icp_fit_signals": {
        "in_target_industry": true,
        "in_target_size_range": true,
        "uses_target_workflow": true,
        "has_executive_sponsor": true,
        "advocates_publicly": false,
        "expansion_potential_high": true,
        "competitor_concentration_low": true
      },
      "annual_support_cost_usd": 8000   # CSM time + support time + custom work
    }
  ]
}

Usage:
    python customer_segmentation_designer.py                       # uses embedded sample
    python customer_segmentation_designer.py path/to/customers.json
    python customer_segmentation_designer.py customers.json --output json
"""

import argparse
import json
import sys
from typing import Any, Dict, List, Tuple


SAMPLE: Dict[str, Any] = {
    "customers": [
        {
            "name": "MegaCorp Industries",
            "arr_usd": 420_000,
            "tenure_months": 26,
            "icp_fit_signals": {
                "in_target_industry": True,
                "in_target_size_range": True,
                "uses_target_workflow": True,
                "has_executive_sponsor": True,
                "advocates_publicly": True,
                "expansion_potential_high": True,
                "competitor_concentration_low": True,
            },
            "annual_support_cost_usd": 35000,
        },
        {
            "name": "MidSize Co.",
            "arr_usd": 38_000,
            "tenure_months": 12,
            "icp_fit_signals": {
                "in_target_industry": True,
                "in_target_size_range": True,
                "uses_target_workflow": True,
                "has_executive_sponsor": False,
                "advocates_publicly": False,
                "expansion_potential_high": True,
                "competitor_concentration_low": True,
            },
            "annual_support_cost_usd": 4500,
        },
        {
            "name": "Misfit Customer LLC",
            "arr_usd": 12_000,
            "tenure_months": 8,
            "icp_fit_signals": {
                "in_target_industry": False,
                "in_target_size_range": True,
                "uses_target_workflow": False,
                "has_executive_sponsor": False,
                "advocates_publicly": False,
                "expansion_potential_high": False,
                "competitor_concentration_low": False,
            },
            "annual_support_cost_usd": 14000,
        },
        {
            "name": "Small Biz",
            "arr_usd": 2_400,
            "tenure_months": 4,
            "icp_fit_signals": {
                "in_target_industry": True,
                "in_target_size_range": False,
                "uses_target_workflow": True,
                "has_executive_sponsor": False,
                "advocates_publicly": False,
                "expansion_potential_high": False,
                "competitor_concentration_low": True,
            },
            "annual_support_cost_usd": 500,
        },
        {
            "name": "Enterprise Co",
            "arr_usd": 75_000,
            "tenure_months": 15,
            "icp_fit_signals": {
                "in_target_industry": True,
                "in_target_size_range": True,
                "uses_target_workflow": True,
                "has_executive_sponsor": True,
                "advocates_publicly": False,
                "expansion_potential_high": True,
                "competitor_concentration_low": True,
            },
            "annual_support_cost_usd": 9000,
        },
    ]
}


# ICP signal weights (sum to 10)
ICP_WEIGHTS = {
    "in_target_industry": 2.0,
    "in_target_size_range": 1.5,
    "uses_target_workflow": 2.0,
    "has_executive_sponsor": 1.5,
    "advocates_publicly": 1.0,
    "expansion_potential_high": 1.0,
    "competitor_concentration_low": 1.0,
}


# Tier definitions: ARR ranges + recommended coverage + investment
TIER_DEFINITIONS = [
    {
        "tier": "Strategic",
        "arr_min": 100_000,
        "coverage": "Named CSM + executive sponsor",
        "investment_per_account_yr_min": 20000,
        "investment_per_account_yr_max": 50000,
    },
    {
        "tier": "Enterprise",
        "arr_min": 20_000,
        "coverage": "Named CSM",
        "investment_per_account_yr_min": 5000,
        "investment_per_account_yr_max": 15000,
    },
    {
        "tier": "Mid-market",
        "arr_min": 5_000,
        "coverage": "Pooled CSM + automation",
        "investment_per_account_yr_min": 1000,
        "investment_per_account_yr_max": 3000,
    },
    {
        "tier": "SMB / Long-tail",
        "arr_min": 0,
        "coverage": "Tech-touch + self-serve",
        "investment_per_account_yr_min": 50,
        "investment_per_account_yr_max": 500,
    },
]


def assign_tier(arr: float) -> Dict[str, Any]:
    for t in TIER_DEFINITIONS:
        if arr >= t["arr_min"]:
            return t
    return TIER_DEFINITIONS[-1]


def icp_fit_score(signals: Dict[str, bool]) -> float:
    score = 0.0
    for signal, weight in ICP_WEIGHTS.items():
        if signals.get(signal, False):
            score += weight
    return round(score, 1)


def analyze_customer(c: Dict[str, Any]) -> Dict[str, Any]:
    arr = c.get("arr_usd", 0)
    tier_def = assign_tier(arr)
    fit_score = icp_fit_score(c.get("icp_fit_signals", {}))
    support_cost = c.get("annual_support_cost_usd", 0)

    # Investment-to-ARR ratio
    cost_ratio = (support_cost / arr) if arr else float("inf")

    # Kill list candidate: support cost > 50% of ARR AND ICP fit < 5
    kill_candidate = cost_ratio > 0.5 and fit_score < 5.0

    # Strategic upgrade candidate: at top of current tier + high ICP fit + expansion potential
    upgrade_signal = (
        fit_score >= 8.0
        and c.get("icp_fit_signals", {}).get("expansion_potential_high", False)
    )

    return {
        "name": c.get("name"),
        "arr_usd": arr,
        "tenure_months": c.get("tenure_months", 0),
        "tier": tier_def["tier"],
        "coverage": tier_def["coverage"],
        "investment_floor_yr": tier_def["investment_per_account_yr_min"],
        "investment_ceiling_yr": tier_def["investment_per_account_yr_max"],
        "icp_fit_score": fit_score,
        "annual_support_cost_usd": support_cost,
        "support_cost_pct_of_arr": round(cost_ratio * 100, 1) if cost_ratio != float("inf") else None,
        "kill_candidate": kill_candidate,
        "upgrade_candidate": upgrade_signal,
    }


def aggregate(customer_results: List[Dict[str, Any]]) -> Dict[str, Any]:
    by_tier: Dict[str, List[Dict[str, Any]]] = {t["tier"]: [] for t in TIER_DEFINITIONS}
    for r in customer_results:
        by_tier[r["tier"]].append(r)

    summary = []
    total_arr = sum(r["arr_usd"] for r in customer_results)
    for t in TIER_DEFINITIONS:
        tier_customers = by_tier[t["tier"]]
        tier_arr = sum(c["arr_usd"] for c in tier_customers)
        summary.append({
            "tier": t["tier"],
            "customer_count": len(tier_customers),
            "tier_arr": tier_arr,
            "tier_arr_pct_of_total": round((tier_arr / total_arr * 100) if total_arr else 0, 1),
            "coverage": t["coverage"],
            "investment_per_account_yr": f"${t['investment_per_account_yr_min']:,}-${t['investment_per_account_yr_max']:,}",
        })

    kill_list = [r for r in customer_results if r["kill_candidate"]]
    upgrade_list = [r for r in customer_results if r["upgrade_candidate"]]

    return {
        "tier_summary": summary,
        "kill_list": kill_list,
        "upgrade_list": upgrade_list,
        "total_arr": total_arr,
        "total_customers": len(customer_results),
    }


def analyze(payload: Dict[str, Any]) -> Dict[str, Any]:
    customers = [analyze_customer(c) for c in payload.get("customers", [])]
    return {
        "customers": customers,
        "summary": aggregate(customers),
    }


def render_text(result: Dict[str, Any], source: str) -> str:
    lines = []
    lines.append("=" * 72)
    lines.append("CUSTOMER SEGMENTATION DESIGN")
    lines.append(f"Source: {source}")
    lines.append("=" * 72)
    lines.append("")

    s = result["summary"]
    lines.append(f"Total customers: {s['total_customers']}  |  Total ARR: ${s['total_arr']:,.0f}")
    lines.append("")
    lines.append("TIER BREAKDOWN:")
    lines.append("")
    for t in s["tier_summary"]:
        lines.append(f"  {t['tier']:<20} {t['customer_count']:>3} customers  ${t['tier_arr']:>10,.0f}  ({t['tier_arr_pct_of_total']:.1f}% of ARR)")
        lines.append(f"    Coverage: {t['coverage']}")
        lines.append(f"    Investment per account/yr: {t['investment_per_account_yr']}")
        lines.append("")
    lines.append("-" * 72)

    if s["kill_list"]:
        lines.append(f"")
        lines.append(f"🔴 KILL LIST ({len(s['kill_list'])} customers): support cost > 50% of ARR AND ICP fit < 5")
        for k in s["kill_list"]:
            lines.append(f"   • {k['name']}: ARR ${k['arr_usd']:,.0f}, support ${k['annual_support_cost_usd']:,.0f} ({k['support_cost_pct_of_arr']}%), ICP fit {k['icp_fit_score']}/10")
        lines.append("")
        lines.append("   Recommendation: do not renew, OR downgrade to tech-touch, OR raise price to cost-recover.")
        lines.append("")

    if s["upgrade_list"]:
        lines.append(f"")
        lines.append(f"🟢 UPGRADE CANDIDATES ({len(s['upgrade_list'])} customers): high ICP fit + expansion potential")
        for u in s["upgrade_list"]:
            lines.append(f"   • {u['name']}: tier {u['tier']}, ICP fit {u['icp_fit_score']}/10, ARR ${u['arr_usd']:,.0f}")
        lines.append("")
        lines.append("   Recommendation: assign named CSM (if not already) + executive sponsor + expansion playbook.")
        lines.append("")

    lines.append("-" * 72)
    lines.append("PER-CUSTOMER DETAIL:")
    lines.append("")
    for c in result["customers"]:
        markers = ""
        if c["kill_candidate"]:
            markers += " 🔴"
        if c["upgrade_candidate"]:
            markers += " 🟢"
        lines.append(f"  {c['name']:<25} ${c['arr_usd']:>8,.0f}   {c['tier']:<20}  ICP fit: {c['icp_fit_score']}/10{markers}")
    lines.append("")
    lines.append("-" * 72)
    lines.append("REMINDER: Segmentation is a quarterly review. Customers migrate between tiers; ICP fit drifts.")
    lines.append("Pair this output with cs_coverage_calculator.py to size the CS team for the new segmentation.")
    return "\n".join(lines)


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Design customer segmentation tiers + ICP fit scoring + differential investment.",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog=__doc__,
    )
    parser.add_argument("path", nargs="?", help="Path to customers JSON (uses embedded sample if omitted)")
    parser.add_argument("--output", choices=("text", "json"), default="text", help="Output format")
    args = parser.parse_args()

    if args.path:
        try:
            with open(args.path, "r", encoding="utf-8") as f:
                payload = json.load(f)
            source = args.path
        except (IOError, OSError) as e:
            print(f"error: could not read {args.path}: {e}", file=sys.stderr)
            return 1
        except json.JSONDecodeError as e:
            print(f"error: invalid JSON in {args.path}: {e}", file=sys.stderr)
            return 1
    else:
        payload = SAMPLE
        source = "<embedded sample: 5 mixed B2B SaaS customers>"

    result = analyze(payload)

    if args.output == "json":
        print(json.dumps({"source": source, **result}, indent=2))
    else:
        print(render_text(result, source))

    return 0


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/retention_decomposition_analyzer.py (inlined — save as retention_decomposition_analyzer.py to run)

```python
#!/usr/bin/env python3
"""retention_decomposition_analyzer.py — Honest retention decomposition for B2B SaaS.

Stdlib-only. Takes cohort data and outputs:
  - Gross Revenue Retention (GRR), Net Revenue Retention (NRR), Logo Retention by cohort
  - Contraction vs Expansion separation (NRR alone hides churn)
  - Churn root-cause categorization (7-category taxonomy)
  - Health verdict per cohort with thresholds

Deterministic logic derived from inputs. No projections.

Input schema (JSON):
{
  "cohorts": [
    {
      "name": "2025-Q1",
      "starting_arr": 2400000,         # ARR of customers acquired in this cohort
      "starting_customer_count": 80,
      "renewed_arr": 2280000,           # ARR retained at 1-year mark (after churn + contraction)
      "renewed_customer_count": 72,
      "expansion_arr": 360000,          # ARR from upsells / seat additions in same cohort
      "contraction_arr": 80000,         # ARR lost from downsells (without churn)
      "churn_reasons": {                # logo-count by category
        "product_fit": 3,
        "competitor_loss": 2,
        "no_value_realized": 1,
        "pricing": 1,
        "champion_left": 1,
        "company_event": 0,
        "tactical_failure": 0
      }
    }
  ]
}

Usage:
    python retention_decomposition_analyzer.py                       # uses embedded sample
    python retention_decomposition_analyzer.py path/to/cohorts.json
    python retention_decomposition_analyzer.py cohorts.json --output json
"""

import argparse
import json
import sys
from typing import Any, Dict, List


# 7-category churn taxonomy
CHURN_CATEGORIES = {
    "product_fit": "Product didn't solve customer's actual job-to-be-done",
    "competitor_loss": "Lost to a competitor with better fit or price",
    "no_value_realized": "Customer never reached time-to-value; onboarding gap",
    "pricing": "Price-driven churn (too expensive, or perceived as low value)",
    "champion_left": "Internal champion changed roles or left the company",
    "company_event": "Customer's company event (M&A, layoffs, shutdown) — not preventable",
    "tactical_failure": "Service / support failure — preventable with better CS execution",
}

# Health thresholds (B2B SaaS baseline)
THRESHOLDS = {
    "grr": {"healthy": 0.90, "concerning": 0.85, "critical": 0.80},
    "nrr": {"healthy": 1.10, "concerning": 1.00, "critical": 0.95},
    "logo": {"healthy": 0.85, "concerning": 0.75, "critical": 0.65},
}


SAMPLE: Dict[str, Any] = {
    "cohorts": [
        {
            "name": "2025-Q1",
            "starting_arr": 2_400_000,
            "starting_customer_count": 80,
            "renewed_arr": 2_280_000,
            "renewed_customer_count": 72,
            "expansion_arr": 360_000,
            "contraction_arr": 80_000,
            "churn_reasons": {
                "product_fit": 3,
                "competitor_loss": 2,
                "no_value_realized": 1,
                "pricing": 1,
                "champion_left": 1,
                "company_event": 0,
                "tactical_failure": 0,
            },
        },
        {
            "name": "2025-Q2",
            "starting_arr": 3_100_000,
            "starting_customer_count": 95,
            "renewed_arr": 2_790_000,
            "renewed_customer_count": 81,
            "expansion_arr": 280_000,
            "contraction_arr": 165_000,
            "churn_reasons": {
                "product_fit": 6,
                "competitor_loss": 3,
                "no_value_realized": 2,
                "pricing": 2,
                "champion_left": 1,
                "company_event": 0,
                "tactical_failure": 0,
            },
        },
    ]
}


def analyze_cohort(cohort: Dict[str, Any]) -> Dict[str, Any]:
    starting_arr = cohort.get("starting_arr", 0)
    renewed_arr = cohort.get("renewed_arr", 0)
    expansion = cohort.get("expansion_arr", 0)
    contraction = cohort.get("contraction_arr", 0)
    starting_count = cohort.get("starting_customer_count", 0)
    renewed_count = cohort.get("renewed_customer_count", 0)

    # GRR = (starting_arr - churn - contraction) / starting_arr
    # renewed_arr already reflects churn but NOT contraction (per schema)
    grr = (renewed_arr - contraction) / starting_arr if starting_arr else 0
    # NRR = GRR + expansion / starting
    nrr = grr + (expansion / starting_arr) if starting_arr else 0
    logo = renewed_count / starting_count if starting_count else 0

    return {
        "cohort": cohort.get("name"),
        "starting_arr": starting_arr,
        "renewed_arr": renewed_arr,
        "expansion_arr": expansion,
        "contraction_arr": contraction,
        "gross_retention": round(grr, 4),
        "net_retention": round(nrr, 4),
        "logo_retention": round(logo, 4),
        "expansion_pct": round((expansion / starting_arr * 100) if starting_arr else 0, 1),
        "contraction_pct": round((contraction / starting_arr * 100) if starting_arr else 0, 1),
        "churn_customers": starting_count - renewed_count,
        "churn_reasons": cohort.get("churn_reasons", {}),
    }


def verdict(grr: float, nrr: float, logo: float) -> Dict[str, str]:
    def bucket(value: float, kind: str) -> str:
        t = THRESHOLDS[kind]
        if value >= t["healthy"]:
            return "HEALTHY"
        if value >= t["concerning"]:
            return "CONCERNING"
        if value >= t["critical"]:
            return "POOR"
        return "CRITICAL"

    grr_v = bucket(grr, "grr")
    nrr_v = bucket(nrr, "nrr")
    logo_v = bucket(logo, "logo")

    # Special detection: NRR healthy but GRR poor → leaky bucket masked by expansion
    overall = "HEALTHY"
    notes: List[str] = []
    if nrr >= THRESHOLDS["nrr"]["healthy"] and grr < THRESHOLDS["grr"]["concerning"]:
        overall = "LEAKY BUCKET"
        notes.append(
            "NRR looks healthy but GRR is poor: expansion is masking churn. "
            "Fix retention before celebrating NRR."
        )
    elif "CRITICAL" in (grr_v, nrr_v, logo_v):
        overall = "CRITICAL"
    elif "POOR" in (grr_v, nrr_v, logo_v):
        overall = "POOR"
    elif "CONCERNING" in (grr_v, nrr_v, logo_v):
        overall = "CONCERNING"

    return {
        "grr_verdict": grr_v,
        "nrr_verdict": nrr_v,
        "logo_verdict": logo_v,
        "overall": overall,
        "notes": " | ".join(notes) if notes else "",
    }


def churn_root_cause_summary(cohort_results: List[Dict[str, Any]]) -> Dict[str, Any]:
    """Aggregate churn reasons across all cohorts; identify top drivers."""
    totals: Dict[str, int] = {k: 0 for k in CHURN_CATEGORIES}
    for r in cohort_results:
        for cat, count in (r.get("churn_reasons") or {}).items():
            if cat in totals:
                totals[cat] += count

    total_churn = sum(totals.values())
    if total_churn == 0:
        return {"total_churn_customers": 0, "top_drivers": [], "preventable_pct": 0.0}

    ranked = sorted(totals.items(), key=lambda x: -x[1])
    top_drivers = [
        {
            "category": cat,
            "description": CHURN_CATEGORIES[cat],
            "count": cnt,
            "pct": round((cnt / total_churn) * 100, 1),
        }
        for cat, cnt in ranked if cnt > 0
    ][:3]

    # Preventable = product_fit, no_value_realized, tactical_failure (within CS control)
    # Less preventable = competitor_loss, pricing, champion_left (mixed)
    # Not preventable = company_event
    preventable_count = totals["product_fit"] + totals["no_value_realized"] + totals["tactical_failure"]
    preventable_pct = round((preventable_count / total_churn) * 100, 1)

    return {
        "total_churn_customers": total_churn,
        "top_drivers": top_drivers,
        "preventable_pct": preventable_pct,
    }


def analyze(payload: Dict[str, Any]) -> Dict[str, Any]:
    cohort_results = []
    for cohort in payload.get("cohorts", []):
        result = analyze_cohort(cohort)
        result["verdict"] = verdict(
            result["gross_retention"],
            result["net_retention"],
            result["logo_retention"],
        )
        cohort_results.append(result)

    return {
        "cohorts": cohort_results,
        "churn_summary": churn_root_cause_summary(cohort_results),
    }


def render_text(result: Dict[str, Any], source: str) -> str:
    lines = []
    lines.append("=" * 72)
    lines.append("RETENTION DECOMPOSITION")
    lines.append(f"Source: {source}")
    lines.append("=" * 72)
    lines.append("")

    for c in result["cohorts"]:
        v = c["verdict"]
        lines.append(f"📊 Cohort {c['cohort']}  —  {v['overall']}")
        lines.append(f"   Starting ARR: ${c['starting_arr']:,.0f}")
        lines.append(f"   Renewed ARR:  ${c['renewed_arr']:,.0f}")
        lines.append("")
        lines.append(f"   GRR: {c['gross_retention']*100:5.1f}%  [{v['grr_verdict']}]   (healthy ≥ 90%)")
        lines.append(f"   NRR: {c['net_retention']*100:5.1f}%  [{v['nrr_verdict']}]   (healthy ≥ 110%)")
        lines.append(f"   Logo: {c['logo_retention']*100:4.1f}%  [{v['logo_verdict']}]   (healthy ≥ 85%)")
        lines.append("")
        lines.append(f"   Contraction: {c['contraction_pct']:.1f}%   |   Expansion: {c['expansion_pct']:.1f}%")
        lines.append(f"   Customers churned: {c['churn_customers']}")
        if v["notes"]:
            lines.append("")
            lines.append(f"   ⚠️  {v['notes']}")
        lines.append("")
        lines.append("-" * 72)

    cs = result["churn_summary"]
    lines.append("")
    lines.append(f"CHURN ROOT-CAUSE TAXONOMY (across all cohorts)")
    lines.append(f"  Total customers churned: {cs['total_churn_customers']}")
    if cs["total_churn_customers"] > 0:
        lines.append(f"  Preventable (CS-controllable): {cs['preventable_pct']}%")
        lines.append("")
        lines.append("  Top drivers:")
        for d in cs["top_drivers"]:
            lines.append(f"    {d['category']:<20} {d['count']:>3} ({d['pct']}%)  — {d['description']}")
    lines.append("")
    lines.append("-" * 72)
    lines.append("HONEST READ: NRR is the vanity metric; GRR is the truth metric. If GRR < 85% and NRR > 100%,")
    lines.append("you have a leaky bucket masked by upsells. Fix retention before scaling acquisition.")
    return "\n".join(lines)


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Decompose retention honestly (GRR vs NRR) and categorize churn root causes.",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog=__doc__,
    )
    parser.add_argument("path", nargs="?", help="Path to cohorts JSON (uses embedded sample if omitted)")
    parser.add_argument("--output", choices=("text", "json"), default="text", help="Output format")
    args = parser.parse_args()

    if args.path:
        try:
            with open(args.path, "r", encoding="utf-8") as f:
                payload = json.load(f)
            source = args.path
        except (IOError, OSError) as e:
            print(f"error: could not read {args.path}: {e}", file=sys.stderr)
            return 1
        except json.JSONDecodeError as e:
            print(f"error: invalid JSON in {args.path}: {e}", file=sys.stderr)
            return 1
    else:
        payload = SAMPLE
        source = "<embedded sample: 2 quarterly B2B SaaS cohorts>"

    result = analyze(payload)

    if args.output == "json":
        print(json.dumps({"source": source, **result}, indent=2))
    else:
        print(render_text(result, source))

    return 0


if __name__ == "__main__":
    sys.exit(main())
```
