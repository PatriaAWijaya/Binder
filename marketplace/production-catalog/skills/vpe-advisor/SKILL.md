---
name: "vpe-advisor"
description: "Use when delivery is slowing, eng hiring is broken, team structure is unclear or you need to decide when to add an eng manager. Runs delivery_throughput_analyzer.py (DORA), eng_hiring_funnel_calculator.py and eng_team_structure_designer.py."
license: MIT
metadata:
  version: 1.0.0
  author: Alireza Rezvani
  category: c-level
  domain: vp-engineering-leadership
  updated: 2026-05-13
  python-tools: delivery_throughput_analyzer.py, eng_hiring_funnel_calculator.py, eng_team_structure_designer.py
  frameworks: delivery-throughput, hiring-funnel, team-structure, production-discipline
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined further down as a section with the same name — read that section when the text says to read the file. Nothing was removed; only the file references were rewritten to point at the sections. To run a command that names an inlined file, save that section to the same relative path first.

Inlined files:
- `references/delivery_throughput.md`
- `references/eng_team_structure.md`
- `references/engineering_hiring_funnel.md`
- `references/production_discipline.md`
- `scripts/delivery_throughput_analyzer.py`
- `scripts/eng_hiring_funnel_calculator.py`
- `scripts/eng_team_structure_designer.py`

Save the scripts together in one folder before running them.

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.

- None. Every file in the upstream skill directory other than SKILL.md is inlined above.


# VP of Engineering Advisor

Strategic engineering operations leadership for startup VPEs and founders without one. **Four decisions, no generic engineering survey:**

1. **Are we delivering at the right throughput?** — DORA 4 metrics + bottleneck identification (where work waits)
2. **How do we scale the eng hiring funnel?** — funnel math + pipeline gap + time-to-fill discipline
3. **What's our team structure — and when do we add a tech-lead manager?** — squad/tribe/chapter design + manager-trigger
4. **What's our production discipline?** — on-call rotation, deployment cadence, postmortem culture (reference-only)

This skill is **NOT a CTO skill**. CTO owns *what to build* (architecture, scaling cliffs, build-vs-buy). VPE owns *how to ship it reliably* (delivery, hiring, team structure, production operations). At early stage these are often the same person; at scale they're distinct roles.

This skill is **NOT a cs-engineering-lead replacement**. Engineering-lead owns day-to-day incident and on-call coordination. VPE owns the operating model that engineering-lead executes.

## Keywords

VPE, VP of Engineering, VP Engineering, engineering operations, delivery throughput, DORA, deployment frequency, lead time for changes, mean time to recovery, MTTR, change failure rate, cycle time, lead time, throughput, engineering hiring, eng hiring funnel, technical interview, take-home, pair programming, hiring pipeline, time-to-fill, cost-per-hire, ramp time, engineering team structure, squad, tribe, chapter, Spotify model, conway's law, tech lead, engineering manager, EM, span of control, hiring funnel conversion, eng comp, leveling, IC track, manager track, deployment cadence, on-call rotation, postmortem culture, blameless retro

## Quick Start

```bash
# Decision A: DORA 4 metrics + bottleneck identification
python3 the `scripts/delivery_throughput_analyzer.py` section below                          # embedded sprint sample
python3 the `scripts/delivery_throughput_analyzer.py` section below path/to/sprint_metrics.json

# Decision B: Hiring funnel health + pipeline gap
python3 the `scripts/eng_hiring_funnel_calculator.py` section below                          # embedded 3-quarter sample
python3 the `scripts/eng_hiring_funnel_calculator.py` section below path/to/funnel.json

# Decision C: Team structure recommendation + manager-trigger
python3 the `scripts/eng_team_structure_designer.py` section below                           # embedded 25-engineer sample
python3 the `scripts/eng_team_structure_designer.py` section below path/to/team.json
```

## Key Questions (ask these first)

- **What's your cycle time, and where does the work spend most of its time waiting?** (If you don't know, you can't improve it.)
- **How long from commit to production?** (DORA "lead time for changes" — best predictor of overall team health.)
- **What's the escape rate?** (Bugs found in production vs caught in CI/staging. > 15% = quality discipline broken.)
- **When did the eng manager last write code?** (Manager-IC ratio is wrong if managers can't review code at all.)
- **What's the hiring funnel conversion at each stage?** (Source → screen → onsite → offer → accept. The leakage is the answer.)
- **What's the on-call rotation, and who's on it?** (If the same 3 people are always paged, the operating model is broken.)

## Core Responsibilities

### 1. Delivery Throughput (DORA Metrics)

**The framework:** Google DORA's 4 key metrics (from "Accelerate", Forsgren/Humble/Kim 2018).

| Metric | What it measures | Elite | High | Medium | Low |
|---|---|---|---|---|---|
| **Deployment Frequency** | How often code reaches prod | Multiple/day | Daily-weekly | Weekly-monthly | < monthly |
| **Lead Time for Changes** | Commit → production | < 1 hour | 1 day-1 week | 1 week-1 month | > 1 month |
| **Mean Time to Recovery (MTTR)** | Incident detection → resolved | < 1 hour | < 1 day | 1-7 days | > 7 days |
| **Change Failure Rate** | % of deploys causing incidents | 0-15% | 16-30% | 16-45% | 46-60% |

**Bottleneck identification — where does work wait?**

Cycle time = (PR creation → first review) + (review → approval) + (approval → merge) + (merge → deploy). The longest segment is the bottleneck.

Common bottlenecks:
- **PR review queue** (waiting for human reviewers) — fix: reviewer rotation + SLA
- **Test flakiness** (CI fails intermittently, re-runs needed) — fix: flaky-test budget + quarantine
- **Deploy gates** (manual approval, change-control board) — fix: progressive delivery + feature flags
- **Database migrations** (locking, scheduled windows) — fix: zero-downtime migration patterns

**Run** the `scripts/delivery_throughput_analyzer.py` section below with sprint data to get DORA verdict + top bottleneck.

See the `references/delivery_throughput.md` section below for the full DORA framework, anti-patterns, and what to fix first.

### 2. Engineering Hiring Funnel

**The trap:** "We can't find good engineers."

The reality: the funnel has 4-6 stages, each with a conversion rate. Find which stage is leakiest; fix that one. "Can't find good engineers" usually means top-of-funnel volume is too low or screening criteria are wrong.

**Standard funnel stages:**

| Stage | Healthy conversion | What it measures |
|---|---|---|
| Applied → Sourcer screen | 30-50% | Resume quality |
| Sourcer → Recruiter screen | 50-70% | Basic fit |
| Recruiter → Hiring manager | 60-80% | Team fit |
| Hiring manager → Technical interview | 70-85% | Technical baseline |
| Technical → Onsite (full loop) | 30-50% | Technical depth |
| Onsite → Offer | 25-40% | Final go/no-go |
| Offer → Accept | 70-90% | Comp + close discipline |

**Funnel math:** to hire N engineers, you need N / (product of all conversion rates) candidates at top of funnel.

Example: 4 hires needed × 100 candidates per stage (assuming 30% × 60% × 70% × 75% × 40% × 35% × 80% = ~0.7% end-to-end) = ~570 candidates at top of funnel.

**Run** the `scripts/eng_hiring_funnel_calculator.py` section below with funnel data to compute conversion per stage, time-to-fill, and pipeline gap.

See the `references/engineering_hiring_funnel.md` section below for the full funnel framework, common leakage points, and sourcing channel diversification.

### 3. Engineering Team Structure

**The right question:** "How do we organize people so they can ship without coordination overhead?"

**Three-axis model (adapted from Spotify, refined by reality):**

- **Squad:** small autonomous team (5-9 engineers) owning a service or product area end-to-end
- **Chapter:** functional discipline cutting across squads (backend chapter, frontend chapter, etc.) — for skill development, NOT for ownership
- **Tribe:** group of related squads working toward a shared goal (e.g., "platform tribe" = 3 squads on infra)

**When to evolve:**

| Stage | Structure |
|---|---|
| 1-5 engineers | One team. No structure. |
| 6-15 engineers | 2-3 informal pods around major work streams. Founder-CTO can still know everyone. |
| 16-40 engineers | 4-6 squads. First eng manager hires. Chapter structure emerges for cross-squad skill alignment. |
| 41-100 engineers | 2-3 tribes (clusters of squads). Director of engineering layer. Chapters are formal. |
| 100+ engineers | Multiple tribes + group EM/director per tribe. VPE + director(s) + EMs + tech leads. |

**Manager-trigger thresholds:**
- 5-7 ICs without a manager = first EM hire (or internal promote)
- 3+ EMs without a director = director hire
- 8+ teams in one tribe = split the tribe

**Run** the `scripts/eng_team_structure_designer.py` section below with team profile for structure recommendation + manager-trigger.

See the `references/eng_team_structure.md` section below for the full framework, Conway's Law implications, and EM-vs-tech-lead split.

### 4. Production Discipline

Production discipline is the operating model that lets the team sleep. Four pillars:

- **On-call rotation:** broad enough to avoid burnout (≥ 6 people per rotation; primary + secondary)
- **Incident response:** runbooks, severity definitions, blameless postmortems
- **Deployment cadence:** continuous deployment OR scheduled releases; both work; surprise releases don't
- **SLO discipline:** every customer-facing service has documented SLOs + error budgets (pair with `engineering/slo-architect/`)

See the `references/production_discipline.md` section below for the full operating model.

## Workflows

### Workflow 1: Quarterly Delivery Health Review (4 hours)
**Goal:** Diagnose throughput + identify top bottleneck.

```bash
# 1. Pull sprint metrics: deployment frequency, lead time, MTTR, change failure rate
python3 the `scripts/delivery_throughput_analyzer.py` section below sprint_metrics.json
# 2. Review DORA verdict per metric
# 3. Identify top bottleneck (longest wait stage)
# 4. Cross-check with cs-cto-advisor on architectural causes
# 5. Output: 90-day fix plan with one bottleneck owned by one engineer
# 6. Log via /c-level-agents:decide
```

### Workflow 2: Hiring Funnel Diagnosis (1 day)
**Goal:** Identify funnel leakage + compute pipeline gap for hiring target.

```bash
# 1. Pull funnel data from ATS for last 90 days
python3 the `scripts/eng_hiring_funnel_calculator.py` section below funnel.json
# 2. Identify weakest conversion stage
# 3. Compute pipeline volume needed for next quarter's hiring target
# 4. Cross-check with cs-chro-advisor on comp/leveling competitiveness
# 5. Cross-check with cs-cfo-advisor on cost-per-hire envelope
# 6. Output: top-3 fixes + sourcing channel diversification plan
```

### Workflow 3: Team Structure Audit (1 day)
**Goal:** Confirm team structure matches headcount + work streams.

```bash
# 1. Build team.json: headcount, work streams, manager count, IC distribution
python3 the `scripts/eng_team_structure_designer.py` section below team.json
# 2. Check manager-trigger thresholds (5-7 IC rule)
# 3. Identify squad sizes outside 5-9 range
# 4. Cross-check with cs-cto-advisor on Conway's Law alignment
# 5. Output: structure recommendations + manager hire plan
```

### Workflow 4: Production Discipline Audit (1 week)
**Goal:** Confirm operating model can scale through current growth.

1. Inventory: on-call coverage, incident frequency by severity, MTTR trend
2. Confirm every customer-facing service has SLOs (pair with `engineering/slo-architect/`)
3. Review last 5 postmortems — are they blameless? Are action items closed?
4. Cross-check deployment cadence against DORA verdict
5. Output: production-discipline maturity score + 90-day improvement plan

## Output Standards

```
**Bottom Line:** [one sentence — decision and rationale]
**The Decision:** [one of: throughput | hiring | structure | production]
**The Evidence:** [numbers from the tool, not adjectives]
**How to Act:** [3 concrete next steps]
**Your Decision:** [the call only the founder/CTO can make]
```

## Adjacent Skills

- `c-level-advisor/skills/cto-advisor/` — Architecture, scaling cliffs, tech debt strategy (CTO decides what to build; VPE decides how to ship)
- `c-level-advisor/skills/chro-advisor/` — Hiring systems (ladders, bands, leveling rubrics company-wide); VPE owns eng-specific funnel execution
- `c-level-advisor/skills/coo-advisor/` — Operating cadence company-wide; VPE owns eng-specific cadence
- `engineering/skills/slo-architect/` — SLO design (tactical; VPE owns the policy that SLOs are required)
- `engineering/skills/chaos-engineering/` — Chaos experiment design (tactical resilience)
- `engineering/skills/feature-flags-architect/` — Progressive delivery (tactical deployment)
- `engineering/skills/kubernetes-operator/` — K8s operator pattern (tactical infra)
- `cs-engineering-lead` agent — Day-to-day incident + on-call coordination (VPE owns the operating model that engineering-lead executes)

## References

- the `references/delivery_throughput.md` section below — Full DORA framework + 4 common bottlenecks + what to fix first + anti-patterns
- the `references/engineering_hiring_funnel.md` section below — 7-stage funnel + conversion benchmarks + common leakage + sourcing channel diversification + technical interview design
- the `references/eng_team_structure.md` section below — Squad/chapter/tribe model + headcount-to-structure map + Conway's Law + EM-vs-tech-lead split + span-of-control
- the `references/production_discipline.md` section below — On-call rotation design + incident response + blameless postmortem culture + deployment cadence + SLO discipline integration

---

**Version:** 1.0.0
**Status:** Production Ready

## references/delivery_throughput.md (inlined)

# Delivery Throughput — The Decision: "Are we shipping at the right speed, and where does work wait?"

This reference answers exactly one decision: **what are our DORA 4 metrics, where is the bottleneck, and what do we fix first?**

Pair with `scripts/delivery_throughput_analyzer.py` for automation.

## The DORA 4 Metrics

From Google's "Accelerate: The Science of Lean Software and DevOps" (Forsgren, Humble, Kim — 2018), refined annually in the "State of DevOps" report.

These are **team-level** metrics, not engineer-level. Misusing them for performance reviews is the fastest way to break them (engineers will game whatever you measure).

### 1. Deployment Frequency

How often code reaches production.

| Performance | Frequency |
|---|---|
| Elite | Multiple times per day |
| High | Once per day to once per week |
| Medium | Once per week to once per month |
| Low | Less than once per month |

**What it actually measures:** the team's ability to small-batch work and the safety of the deploy pipeline.

**Anti-pattern:** chasing deployment frequency by force-merging small no-op PRs. The metric is meaningful only when paired with change failure rate.

### 2. Lead Time for Changes

Time from commit to production.

| Performance | Lead Time |
|---|---|
| Elite | Less than 1 hour |
| High | 1 day to 1 week |
| Medium | 1 week to 1 month |
| Low | More than 1 month |

**What it actually measures:** how much friction exists between an engineer thinking they're done and the customer actually getting the change. Includes review queue, CI flakiness, deploy gates.

**This is the best single metric for overall team health.** If lead time is good, most other things are good.

### 3. Mean Time to Recovery (MTTR)

From incident detection to resolution.

| Performance | MTTR |
|---|---|
| Elite | Less than 1 hour |
| High | Less than 1 day |
| Medium | 1 day to 1 week |
| Low | More than 1 week |

**What it actually measures:** the operational maturity — monitoring, runbooks, on-call discipline, ability to roll back.

**Closely related: SLO discipline.** Pair this metric with `engineering/slo-architect/` for the error-budget framework that turns MTTR into proactive measurement.

### 4. Change Failure Rate

Percentage of deploys that cause an incident.

| Performance | Rate |
|---|---|
| Elite | 0-15% |
| High | 16-30% |
| Medium | 16-45% |
| Low | 46-60% |

**What it actually measures:** balance between speed and quality. Elite teams ship more AND break less; low-performing teams ship less AND break more (more time spent on incident response than feature work).

**Anti-pattern:** narrowly defining "incident" so the metric looks good. Be honest; pick a definition and stick with it.

## Bottleneck Identification

Cycle time = sum of waits between handoffs. The longest wait is the bottleneck.

**Standard breakdown:**

```
[engineer codes] -> PR creation -> first review -> approval -> merge -> deploy
                  └─ wait 1 ─┘   └── wait 2 ──┘  └ wait 3 ┘  └ wait 4 ┘
```

| Bottleneck | Typical Cause | Fix |
|---|---|---|
| PR creation → first review | Reviewers overloaded; no SLA | Reviewer rotation with 24h SLA + CODEOWNERS automation |
| First review → approval | Async ping-pong; review depth high | Cap PR size at 400 lines; pair-review for complex changes |
| Approval → merge | Flaky CI; required-but-redundant checks | Quarantine flaky tests; auto-merge after approval + green CI |
| Merge → deploy | Manual deploy gates; scheduled releases | Continuous deployment OR progressive delivery with feature flags |

**Rule of thumb:** if any single wait is > 50% of total cycle time, fix that one before anything else.

## The 4 Common Anti-Patterns

### Anti-pattern 1: Over-large PRs

PRs > 400 lines get reviewer fatigue. Reviewers approve to clear the queue, not because they reviewed deeply. Quality drops; rework increases.

**Fix:** stage refactors into smaller PRs; use feature flags so partial work can ship safely; review draft PRs early.

### Anti-pattern 2: Flaky CI

A test that fails intermittently is worse than no test. Engineers re-run, lose trust, eventually disable. Real bugs slip.

**Fix:** quarantine flaky tests immediately (move to a separate suite); allocate 10-20% of engineering time to a "flaky test budget" per quarter; track flake rate.

### Anti-pattern 3: Manual Deploy Gates

Every manual approval adds latency, AND humans approving without context don't actually catch bugs. The gate exists for compliance theatre, not safety.

**Fix:** automate gates with policy-as-code; use progressive delivery (canary, blue-green) for safety instead of approval; keep manual gates only for legal/compliance reasons.

### Anti-pattern 4: Scheduled Release Windows

"Production deploys only on Tuesdays" is a smell. It means the team doesn't trust the deploy pipeline, OR doesn't have rollback discipline, OR is using deploys as a coordination mechanism.

**Fix:** invest in zero-downtime deploys; build rollback discipline; deploy on demand.

## What to Fix First

The DORA research shows a clear priority order:

1. **Lead Time for Changes** — fix this first. It surfaces every other operating problem.
2. **Change Failure Rate** — once lead time is reasonable, drive down failure rate (mostly via better testing + progressive delivery).
3. **Deployment Frequency** — improves naturally as lead time and failure rate improve.
4. **MTTR** — improves naturally with deploy frequency (smaller blast radius per change).

If you try to fix MTTR first by adding more monitoring without fixing lead time, you'll just generate alerts faster on a system that's still slow.

## Operating Discipline

Quarterly review:

1. Pull DORA 4 metrics for the last quarter
2. Identify the worst metric (lowest performance level)
3. Identify the bottleneck in cycle time
4. Pick ONE thing to fix in the next quarter
5. Repeat

Resist the urge to fix everything at once. Engineering teams improve fastest when they pick one bottleneck and remove it.

## When This Reference Doesn't Help

- **SLO design and error budgets.** See `engineering/slo-architect/`.
- **Specific CI/CD tooling choices.** Tactical; pick what your team knows.
- **Code review culture / mentoring.** People dynamics; standard engineering management practice.
- **Production incident response.** See `engineering/chaos-engineering/` and standard incident-response playbooks.

This reference is about diagnosing throughput and choosing what to fix, not about implementing the fix.

---

**Source authorities (non-exhaustive):**

- Forsgren, Humble, Kim — "Accelerate: The Science of Lean Software and DevOps" (2018) — origin of DORA 4 metrics
- Google / DORA — "State of DevOps Report" (annual; latest 2024-2025) — benchmark thresholds + correlations
- Kim, Behr, Spafford — "The Phoenix Project" (2013) + "The DevOps Handbook" (2016) — flow theory
- Reinertsen, Donald — "The Principles of Product Development Flow" (2009) — queueing theory applied to dev work
- Newman, Sam — "Building Microservices" (2nd ed., 2021) — deployment patterns for distributed systems
- Humble, Jez — "Continuous Delivery" (2010) — deployment pipeline patterns
- Atlassian / GitHub / GitLab annual surveys — industry baselines for cycle time and review SLAs

## references/eng_team_structure.md (inlined)

# Engineering Team Structure — The Decision: "How do we organize engineers to ship without coordination overhead?"

This reference answers exactly one decision: **at our headcount and work-stream complexity, what's the right structure — and when do we add managers?**

Pair with `scripts/eng_team_structure_designer.py` for automation.

## Core Principle: Conway's Law

> "Organizations design systems that mirror their own communication structure."
> — Melvin Conway, 1968

What this means in practice: the team structure you design today **becomes** the system architecture in 6-12 months. Plan accordingly.

If you have 3 teams, you'll have 3 services (or 3 major modules). If you split a team in half, expect a new service boundary to emerge. If you merge two teams, expect a merger of the services they owned.

**Operational implication:** team structure is an architecture decision. Coordinate with cs-cto-advisor.

## The Squad / Chapter / Tribe Model (Adapted)

Originated at Spotify (2014); refined by everyone else after observing Spotify's actual practice deviates from the public framework.

**Squad:** small autonomous team (5-9 engineers) owning a service or product area end-to-end. Has a dedicated EM (or tech lead at smaller scale), a product owner if customer-facing.

**Chapter:** functional discipline cutting across squads — backend chapter, frontend chapter, data chapter. Purpose: skill development, hiring calibration, technical standards. **NOT for ownership** (ownership stays in squads).

**Tribe:** group of related squads working toward a shared goal. E.g., "Platform tribe" = 3 squads working on shared infrastructure. Tribes have a director.

**Anti-pattern:** copying Spotify literally. The model evolves; what works at 100 engineers doesn't at 10.

## Headcount-to-Structure Map

| Total engineers | Structure | Manager layer |
|---|---|---|
| 1-5 | One team, no formal structure | Founder-CTO acts as EM |
| 6-15 | 2-3 informal pods around work streams | Founder-CTO or first promoted senior IC |
| 16-40 | Formal squads (5-9 ICs each), 4-6 squads total | First EM hires; chapters emerge informally |
| 41-100 | Squads + tribes; 2-3 tribes | Director per tribe; formal chapters |
| 100-300 | Multi-tribe; VPE + directors | VPE + 3+ directors + EMs |
| 300+ | Federated / business units | Group EMs / Sr Directors / VPE-of-VPEs |

## Span of Control

The hardest question: how many people should one manager have?

**Engineering benchmarks:**

| Manager type | Healthy span | Notes |
|---|---|---|
| EM (people manager, often part-time IC at smaller scale) | 5-8 ICs | More: 1:1s suffer. Less: EM gets pulled into IC work. |
| Director (manages EMs) | 4-6 EMs | More: directors lose visibility into IC concerns. Less: director becomes a glorified senior EM. |
| VPE | 3-6 directors | More: VPE loses time on strategic work. Less: VPE becomes a director. |

**Violations to watch:**
- One EM with 12 ICs → split squad or hire second EM
- One director with 8 EMs → split tribe or hire second director
- VPE with 8 directors → reorganize tribes

## The EM vs Tech Lead Distinction

A frequent source of confusion at growth stage.

**Tech Lead:**
- Senior IC who provides technical direction to the squad
- Code-first; reviews code; makes architecture decisions
- Does NOT do 1:1s, performance reviews, hiring panels (beyond technical interviews)
- Reports into an EM or directly to a director

**Engineering Manager:**
- People manager; runs 1:1s, performance reviews, career development
- May still code at smaller scale (player-coach model)
- At scale, EMs don't write production code regularly

**Player-coach EM (early stage):**
- Common 6-15 engineers
- EM contributes ~50% IC time, 50% management time
- Works only if the EM is genuinely strong technically AND people-skilled
- Breaks at ~6+ direct reports

**Specialist EM (scale):**
- 16+ engineers per EM
- EM contributes 0-20% IC time (mostly architecture review)
- People management is the job

**Anti-pattern:** Promoting your best IC to EM "because they earned it." Best ICs often fail as EMs. Provide management training; allow both tracks (IC ladder + manager ladder) so the IC track is just as prestigious.

## Manager-Trigger Rules

When to add an EM:

- **5-7 ICs without a dedicated EM:** first EM hire (or internal promote). The founder-CTO can't sustain 1:1s + performance reviews + hiring at this scale.
- **EM has 9+ direct reports:** split the squad or hire another EM. 1:1 quality degrades above 8.

When to add a director:

- **3+ EMs reporting directly to VPE/CTO:** VPE/CTO loses strategic time on individual EM coaching.
- **Director has 7+ EMs:** split the tribe or hire another director.

When to add a VPE:

- **Engineering org > 30 people AND CTO is spending > 50% on management vs strategy:** time for a VPE (or promote a director).
- **CTO is a co-founder more comfortable with strategy than execution:** VPE complement (CTO owns architecture; VPE owns execution).

## Squad Sizing Discipline

5-9 ICs per squad is the sweet spot, based on:

- **Below 5:** coordination overhead per output is too high; squad has too little capacity
- **5-9:** small enough for 1 EM, large enough to absorb variance (vacations, illness, attrition)
- **Above 9:** EM stretched; sub-groups form informally; communication breaks down

If a squad regularly drops below 5 or grows above 9, restructure.

## Cross-Functional Squad vs Component Squad

Two ways to organize work:

**Cross-functional (vertical):** squad owns a customer-facing area end-to-end. E.g., "Onboarding squad" has frontend + backend + designer + PM.

**Component (horizontal):** squad owns a technical layer. E.g., "Database squad" owns the data layer; consumers depend on them.

**Default:** cross-functional. Component squads are necessary at scale (platform, infra) but become bottlenecks if applied too broadly.

**Anti-pattern:** "all backend engineers in one squad" at 30+ engineer scale. Creates a bottleneck for every other team.

## Chapter Discipline

Chapters work when:
- Cross-squad skill alignment is valuable (consistent code style, library choices, training)
- Chapter lead is a credible senior IC, not a politically-appointed person
- Time commitment is bounded (chapter meetings 1-2 hours per week max)

Chapters break when:
- They acquire ownership ("the data chapter owns the data warehouse" — should be a squad's job)
- They become political fiefdoms ("you can't use that library without chapter approval")
- Time commitment grows beyond bounded weekly check-ins

## When This Reference Doesn't Help

- **Specific squad-mission writing.** Standard product management territory.
- **Hiring criteria for EMs vs senior ICs.** See `cs-chro-advisor`'s leveling references.
- **Comp differences between EM and senior IC tracks.** See `cs-chro-advisor`'s comp benchmarker.
- **Cross-functional roadmap planning.** See `cs-coo-advisor`'s operating cadence.

This reference is about structure design, not management process.

---

**Source authorities (non-exhaustive):**

- Henrik Kniberg + Anders Ivarsson — "Scaling Agile @ Spotify" (2012) — original squad/chapter/tribe model
- "Spotify's tribes model: A model worth copying?" — Kniberg's own 2020 retrospective on what worked and what didn't
- Will Larson — "An Elegant Puzzle: Systems of Engineering Management" (2019) — span-of-control + EM-vs-tech-lead distinctions
- Camille Fournier — "The Manager's Path" (2017) — the IC-to-EM transition + manager tracks
- Conway, Melvin — "How Do Committees Invent?" (1968) — origin of Conway's Law
- Mark Schwartz — "A Seat at the Table" (2017) + "The Art of Business Value" (2016) — eng leadership at scale
- Patrick Lencioni — "The Five Dysfunctions of a Team" (2002) — team dynamics at the squad level
- Empirical: extensive engineering leadership essays from Stripe, Shopify, GitHub, Netflix, Spotify, Atlassian engineering blogs

## references/engineering_hiring_funnel.md (inlined)

# Engineering Hiring Funnel — The Decision: "Where is our hiring funnel leaking, and what do we fix?"

This reference answers exactly one decision: **at which stage is our hiring funnel underperforming, what's the typical fix, and how much top-of-funnel volume do we need?**

Pair with `scripts/eng_hiring_funnel_calculator.py` for automation.

## The Trap

> "We can't find good engineers."

Almost always wrong as stated. The actual problem is:
- Top-of-funnel volume is too low (sourcing channel limited)
- A specific stage is over-filtering (criteria too strict, or wrong criteria)
- A specific stage is under-filtering (people advance who shouldn't, wasting later stages)
- Offer-to-accept rate is poor (comp, close discipline, or speed)

Diagnose specifically; don't recruit a different recruiter.

## The 7-Stage Funnel

| Stage | What happens | Healthy conversion |
|---|---|---|
| Applied | Candidate submits resume | (top of funnel) |
| Sourcer screen | Sourcer reviews resume + does initial qualifying call | 30-50% |
| Recruiter screen | Recruiter does 30-min call (basic fit, motivation, comp expectations) | 50-70% |
| Hiring manager screen | 30-min call with the engineering hiring manager (team fit, level check) | 60-80% |
| Technical interview | 60-90 min technical assessment (live coding, system design, or take-home) | 70-85% |
| Onsite (full loop) | 4-6 interviews covering technical depth + behavioral + team fit | 30-50% |
| Offer extended | Final go decision; offer letter generated | 25-40% |
| Offer accepted | Candidate accepts and signs | 70-90% |

**End-to-end conversion:** multiplying healthy ranges gives roughly 0.5-3% conversion from Applied to Accepted, depending on stage and role level.

**To hire N engineers, you need roughly N / (end-to-end conversion) candidates at top of funnel.** Example: 4 hires × 1% end-to-end = 400 candidates needed.

## Common Leakage Points

### Leakage at applied → sourcer screen (< 30%)

**Diagnosis:** top-of-funnel volume is too noisy, OR resume quality is low.

**Fixes:**
- Diversify sourcing channels (cap inbound at 50%; the rest via direct sourcing + referrals + community)
- Tighten the job description (specific must-haves; remove generic language)
- If volume is low, broaden the JD (remove unnecessary "must-have"s)

### Leakage at sourcer → recruiter (< 50%)

**Diagnosis:** sourcer is over-filtering OR not calibrated with the recruiter.

**Fixes:**
- Recruiter and sourcer review rejected candidates weekly for first month
- Document explicit ICP rubric (must-haves vs nice-to-haves)
- Sourcer attends first 5 recruiter screens to calibrate

### Leakage at recruiter → hiring manager (< 60%)

**Diagnosis:** recruiter and hiring manager disagree on criteria, OR the recruiter is selling the role poorly.

**Fixes:**
- Hiring manager attends first 5 recruiter screens
- Document explicit advance-vs-reject criteria
- Recruiter selling skills training (motivation, comp expectations, narrative)

### Leakage at hiring manager → technical (< 70%)

**Diagnosis:** hiring manager screen too lenient OR technical bar is being applied at the wrong stage.

**Fixes:**
- Define explicit advance criteria for the hiring manager call
- Cap hiring manager screen at 30 min; technical bar comes next
- Hiring manager rejects on team fit + level, not technical depth

### Leakage at technical → onsite (< 30%)

**Diagnosis:** technical bar too high for the level, OR interview is filtering for wrong skills.

**Fixes:**
- Calibrate technical interviewers; rotate to avoid one strict gatekeeper
- Match interview style to the job (algorithms for SWE, system design for senior, integration work for full-stack roles)
- Use a clear rubric; require independent scoring before debrief

### Leakage at onsite → offer (< 25%)

**Diagnosis:** onsite results are inconsistent (anchoring bias from first interviewer), OR the loop is too long (interviewer fatigue).

**Fixes:**
- Structured rubrics; independent scoring before debrief
- Limit loops to 4-5 interviews max
- Designate a hiring manager facilitator for the debrief

### Leakage at offer → accept (< 70%)

**Diagnosis:** comp is below market, close discipline is weak, or offer letter is too slow.

**Fixes:**
- Run `cs-chro-advisor`'s `comp_benchmarker.py` to check competitiveness
- VPE / hiring manager personally calls candidates to close (within 24h of offer)
- Same-day or next-day offer letter delivery

## Pipeline Volume Math

To hit a hiring target, work backwards from end-to-end conversion:

**Pipeline volume needed = hiring target / end-to-end conversion rate**

Example: 4 hires per quarter at 1% end-to-end conversion = 400 candidates at top of funnel per quarter ≈ 130 per month ≈ 30 per week.

If sourcing isn't delivering 30 candidates per week, the hiring plan is unrealistic. Diagnose sourcing channels:

- Inbound (job board, careers page) — 30-50% of pipeline typical
- Outbound (direct sourcing) — 30-50%
- Referrals — 10-30% (and highest conversion!)
- Recruiting agencies — 0-20% (variable quality, premium cost)
- Community / events — 5-15% (slow but very high quality)

**Diversify.** A single-channel pipeline is fragile.

## Time-to-Fill Discipline

Median time-to-fill in B2B SaaS: 45-70 days for engineering roles (longer for senior + specialized).

**Where time accumulates:**

- Sourcing: 14-21 days (until you find a good candidate)
- Screen + first round: 7-14 days
- Technical + onsite: 7-14 days
- Offer + close: 7-14 days

**If you're > 90 days, the candidate has competing offers and you've lost speed advantage.** Focus on speed where possible without sacrificing rigor:
- Schedule next-stage interviews while previous-stage feedback is fresh
- Offer letters within 24 hours of "yes" decision
- Background checks and reference checks in parallel with offer

## Technical Interview Design

The technical bar is where most teams over-engineer.

**Principle:** test what the engineer will actually do on the job.

- **SWE roles:** mix of system design + practical coding (not LeetCode-hard algorithms; mid-difficulty data structures with clean code emphasis)
- **Senior / staff:** more system design + architecture; less coding velocity
- **Full-stack / product engineer:** integration work, debugging, working with messy real-world code
- **ML engineer:** model deployment + production debugging, NOT research-level ML theory
- **Platform engineer:** infra design, debugging distributed systems

**Anti-pattern:** asking SWE candidates to design Twitter from scratch. They won't, and the test doesn't predict job performance.

## Cost-per-Hire

Includes recruiter time, hiring manager time, agency fees, signing bonuses, and ramp time.

**B2B SaaS baseline:** $20K-50K per engineer hire, with senior + specialized roles approaching $80K (especially if using executive search firms).

**Reduce by:**
- Referral program (cheapest source, highest conversion)
- Strong careers page + employer brand (inbound costs less)
- Internal mobility (no recruiting cost; high success rate)

## When This Reference Doesn't Help

- **Comp benchmarking specifics.** See `c-level-advisor/skills/chro-advisor/scripts/comp_benchmarker.py`.
- **Leveling ladders.** See `c-level-advisor/skills/chro-advisor/references/leveling_ladders.md`.
- **ATS tooling selection (Greenhouse / Lever / Ashby / etc.).** Tactical.
- **Diversity + inclusion in hiring.** Important; not covered here; standard HR best practice.
- **Visa / immigration logistics.** Specialist legal territory.

This reference is about diagnosing funnel performance and choosing fixes, not about HR mechanics.

---

**Source authorities (non-exhaustive):**

- LinkedIn Talent Insights — annual benchmarks for tech hiring funnels by region + role
- Atlassian Recruiting Operations blog — public conversion rate data + interview design patterns
- Levels.fyi + Pave — comp benchmarks that affect offer-to-accept rates
- Lou Adler — "Hire With Your Head" (3rd ed., 2007) — behavioral interview design
- Adler, Bock — "Work Rules!" (Google) — structured interview research
- Carnegie Mellon / Booth research on interview validity — coding tests + structured rubrics outperform unstructured interviews
- Annual SHRM surveys on time-to-fill and cost-per-hire benchmarks

## references/production_discipline.md (inlined)

# Production Discipline — The Decision: "Can our team operate production safely as it scales?"

This reference answers exactly one decision: **what's our production operating model, and is it ready for the next stage of growth?**

## The Four Pillars

Production discipline rests on four interdependent practices. Weakness in any one breaks the others.

1. **On-call rotation:** broad enough to avoid burnout; clear escalation paths
2. **Incident response:** runbooks, severity definitions, blameless postmortems
3. **Deployment cadence:** continuous OR scheduled; surprises kill teams
4. **SLO discipline:** every customer-facing service has documented SLOs + error budgets

## Pillar 1: On-Call Rotation

**The rule:** ≥ 6 people per rotation, with primary + secondary.

**Why 6:**
- Below 6, burnout accelerates exponentially (per Google SRE Workbook research)
- 6 people = on-call once every 6 weeks per person — sustainable
- Primary + secondary ensures coverage during sleep / vacation / illness

**Rotation patterns:**

- **Weekly handoff (most common):** primary changes every Monday at 9am
- **Daily handoff (Google SRE):** primary changes every day; secondary covers full week
- **Hour-based (rare):** for very large teams or 24/7 critical systems

**Compensation:**

- **On-call pay:** flat stipend OR hourly OR comp time off (varies by company)
- **Comp time off:** 1 day off per on-call week, accrued (good for retention)
- **Anti-pattern:** salary-includes-on-call without explicit compensation → drives attrition

**Burnout signals to watch:**

- Same person paged 3+ times in a week
- Pages outside business hours > 50% (system is broken, not on-call)
- Engineer requests to leave rotation
- High MTTR despite experienced rotation (incidents harder than people can handle)

## Pillar 2: Incident Response

**Severity definitions (standard 4-tier):**

| Severity | Definition | Response |
|---|---|---|
| SEV-1 | Customer-facing outage affecting all users; data loss | All-hands; CEO notified within 1h |
| SEV-2 | Customer-facing degradation; subset of users; SLO breach | On-call + IC; CTO notified within 4h |
| SEV-3 | Internal issue or limited customer impact | On-call handles; documented next-day |
| SEV-4 | Minor issue / observability gap | Filed as ticket; not a "real" incident |

**The Incident Commander role:**

For SEV-1 and SEV-2: someone owns the response. NOT the on-call engineer (they're fighting the fire). The IC role:
- Coordinates communication (status page, customer email, internal Slack)
- Tracks decisions and assigns subtasks
- Decides when to escalate
- Owns the postmortem

**Blameless postmortems:**

The single most important practice. The premise:
- The system enabled the failure; the engineer didn't cause it
- Focus: what changes prevent recurrence (process, code, tooling), not who to punish

**Required postmortem elements:**

1. Timeline (with timestamps)
2. Customer impact (specific: how many users, for how long, what they couldn't do)
3. Root cause (technical AND organizational)
4. Action items (specific, with owners, with due dates)
5. What went well (often skipped — capture the things that worked)

**Anti-pattern:** postmortems that blame the on-call engineer. Drives blame-avoidance culture; real causes go undocumented.

## Pillar 3: Deployment Cadence

**Two valid patterns:**

**Continuous deployment:** every commit that passes CI goes to production. Required if:
- DORA "Deployment Frequency" target is Elite
- Team has > 10 engineers contributing
- Production rollback can happen in < 5 minutes

**Scheduled deploys:** deployments happen at known windows (daily at 10am, weekly Wednesday).
- Acceptable for smaller teams or higher-stakes domains (healthcare, fintech)
- NOT a substitute for poor deploy pipeline; it's a deliberate choice for predictability

**Both work.** Mixing them ("usually continuous but sometimes scheduled") is the broken state. Pick a default and stick with it.

**Progressive delivery (the modern best practice):**

Instead of all-or-nothing deploys, use:
- **Canary:** roll out to 1% → 10% → 50% → 100% with health checks at each step
- **Feature flags:** decouple deploy from release; ramp features independently
- **Blue-green:** deploy to a parallel environment; cut over atomically

Pair with `engineering/feature-flags-architect/`.

**Anti-pattern: scheduled deploys + manual ceremony.**

If your "Tuesday deploy" requires a 30-person sync meeting and rollback is a 2-hour process, the cadence isn't a choice — it's a symptom. Invest in zero-downtime patterns first.

## Pillar 4: SLO Discipline

For every customer-facing service:

- **Service Level Indicator (SLI):** what you measure (e.g., "% of HTTP requests with status < 500")
- **Service Level Objective (SLO):** what you commit to (e.g., "99.9% over 30 days")
- **Error budget:** the inverse of SLO (e.g., 0.1% allowable failures)

**The error budget changes engineering behavior:**

- Budget healthy → ship faster, take risk
- Budget exhausted → freeze risky changes, focus on reliability work

This converts reliability from a feeling into a number.

**Pair with `engineering/slo-architect/`** for the full SLO design framework, error-budget policy, and multi-window burn-rate alerts.

## Maturity Levels

Track production discipline across maturity stages:

| Level | Practices |
|---|---|
| **Level 1: Reactive** | On-call exists but undefined; postmortems sometimes happen; no SLOs |
| **Level 2: Structured** | Defined severity levels; runbooks for top-5 scenarios; quarterly postmortem review |
| **Level 3: Predictive** | SLOs on all customer-facing services; error budgets influence deploy decisions; blameless postmortems are the norm |
| **Level 4: Self-Improving** | Game days / chaos engineering; postmortem action items tracked to closure; production-readiness reviews for new services |
| **Level 5: Elite** | Auto-remediation on common failures; production state directly observable; SLOs are board-level metrics |

**Typical stage targets:**
- Series A: aim for Level 2
- Series B: Level 3
- Growth: Level 4
- Late-stage: Level 4-5

## The Operating Model Cadence

Weekly:
- On-call handoff (Monday morning)
- Incident review (look back at SEV-2+ from prior week)

Monthly:
- DORA metrics review (delivery throughput)
- On-call health check (page volume per person, burnout signals)

Quarterly:
- Maturity-level self-assessment
- SLO review (are SLOs still right? any breaches?)
- Production-readiness review for new services launched this quarter

Annually:
- Game day / chaos engineering exercise
- Disaster recovery drill (full failover test)

## When This Reference Doesn't Help

- **Specific monitoring tooling (Datadog / New Relic / Honeycomb).** Tactical.
- **Specific incident management tooling (PagerDuty / Opsgenie / FireHydrant).** Tactical.
- **Specific chaos engineering implementation.** See `engineering/chaos-engineering/`.
- **SLO design specifics.** See `engineering/slo-architect/`.
- **Feature flag implementation.** See `engineering/feature-flags-architect/`.

This reference is about the operating-model discipline that holds production together, not about specific tools.

---

**Source authorities (non-exhaustive):**

- Beyer, Jones, Petoff, Murphy — "Site Reliability Engineering" (Google, 2016) — origin of modern SRE practice
- Beyer et al. — "The Site Reliability Workbook" (Google, 2018) — practical SLO + error budget guides
- Forsgren, Humble, Kim — "Accelerate" (2018) — DORA correlation with production discipline
- Allspaw, John — "Etsy postmortem process" + extensive writing on blameless postmortems
- PagerDuty Incident Response — public documentation on severity definitions + IC role
- Charity Majors — observability + production engineering writing (Honeycomb founder)
- Nora Jones — chaos engineering / resilience writing (Jeli founder, formerly Slack)
- Mikey Dickerson — "The Hierarchy of Reliability" (2016, Google) — SRE pyramid

## scripts/delivery_throughput_analyzer.py (inlined — save as delivery_throughput_analyzer.py to run)

```python
#!/usr/bin/env python3
"""delivery_throughput_analyzer.py — DORA 4 metrics + bottleneck identification.

Stdlib-only. Takes sprint metrics and outputs:
  - DORA 4 metrics verdict (Deployment Frequency, Lead Time, MTTR, Change Failure Rate)
  - Cycle time breakdown (PR creation -> first review -> approval -> merge -> deploy)
  - Top bottleneck (longest wait stage)
  - DORA performance level (Elite / High / Medium / Low) per metric and overall

Deterministic logic based on DORA thresholds.

Input schema (JSON):
{
  "team_name": "Platform Squad",
  "period_days": 30,
  "deployments_to_prod_in_period": 28,
  "median_lead_time_hours": 48,           # commit -> production
  "median_mttr_hours": 4,                  # incident detect -> resolved
  "incidents_caused_by_deploys": 3,
  "total_deploys_for_failure_rate": 28,
  "cycle_time_stages_median_hours": {
    "pr_creation_to_first_review": 18,
    "first_review_to_approval": 22,
    "approval_to_merge": 4,
    "merge_to_deploy": 4
  }
}

Usage:
    python delivery_throughput_analyzer.py                       # uses embedded sample
    python delivery_throughput_analyzer.py path/to/metrics.json
    python delivery_throughput_analyzer.py metrics.json --output json
"""

import argparse
import json
import sys
from typing import Any, Dict, List


SAMPLE: Dict[str, Any] = {
    "team_name": "Platform Squad",
    "period_days": 30,
    "deployments_to_prod_in_period": 28,
    "median_lead_time_hours": 48,
    "median_mttr_hours": 4,
    "incidents_caused_by_deploys": 3,
    "total_deploys_for_failure_rate": 28,
    "cycle_time_stages_median_hours": {
        "pr_creation_to_first_review": 18,
        "first_review_to_approval": 22,
        "approval_to_merge": 4,
        "merge_to_deploy": 4,
    },
}


# DORA thresholds (from Google's "State of DevOps" 2024-2025)
def deploy_freq_level(deploys_per_period: float, period_days: int) -> str:
    per_day = deploys_per_period / period_days if period_days else 0
    if per_day >= 1:
        return "Elite"
    if per_day >= 1 / 7:     # at least weekly
        return "High"
    if per_day >= 1 / 30:    # at least monthly
        return "Medium"
    return "Low"


def lead_time_level(hours: float) -> str:
    if hours < 1:
        return "Elite"
    if hours <= 24 * 7:      # within a week
        return "High"
    if hours <= 24 * 30:     # within a month
        return "Medium"
    return "Low"


def mttr_level(hours: float) -> str:
    if hours < 1:
        return "Elite"
    if hours <= 24:
        return "High"
    if hours <= 24 * 7:
        return "Medium"
    return "Low"


def failure_rate_level(rate: float) -> str:
    # rate is fraction (0.15 = 15%)
    if rate <= 0.15:
        return "Elite"
    if rate <= 0.30:
        return "High"
    if rate <= 0.45:
        return "Medium"
    return "Low"


LEVEL_RANK = {"Elite": 0, "High": 1, "Medium": 2, "Low": 3}


def overall_level(levels: List[str]) -> str:
    # Overall = worst metric (DORA-aligned: a team is only as good as its slowest dimension)
    worst = max(LEVEL_RANK.get(l, 3) for l in levels)
    for name, rank in LEVEL_RANK.items():
        if rank == worst:
            return name
    return "Low"


def identify_bottleneck(stages: Dict[str, float]) -> Dict[str, Any]:
    if not stages:
        return {"bottleneck_stage": None, "wait_hours": 0, "pct_of_cycle": 0}
    total = sum(stages.values())
    sorted_stages = sorted(stages.items(), key=lambda x: -x[1])
    top_stage, top_hours = sorted_stages[0]
    return {
        "bottleneck_stage": top_stage,
        "wait_hours": top_hours,
        "pct_of_cycle": round((top_hours / total) * 100, 1) if total else 0,
        "total_cycle_hours": total,
    }


# Bottleneck -> typical fix mapping
BOTTLENECK_FIXES = {
    "pr_creation_to_first_review": [
        "Establish reviewer rotation with a 24-hour SLA",
        "Use auto-assign tooling (e.g., CODEOWNERS) to distribute review load",
        "Cap WIP — engineers shouldn't open new PRs while their existing ones wait > 1 day for review",
    ],
    "first_review_to_approval": [
        "Define 'approval' criteria explicitly (one approver vs two, etc.)",
        "Split large PRs — anything > 400 lines gets reviewer fatigue",
        "Pair-review for changes that need two approvers; reduces async ping-pong",
    ],
    "approval_to_merge": [
        "Check for required-but-flaky CI checks; quarantine flaky tests",
        "Automate merge after approval + green CI (auto-merge bot)",
        "Reduce branch-protection ceremony if it's not adding safety",
    ],
    "merge_to_deploy": [
        "Move from scheduled deploys to continuous deployment (or progressive delivery with feature flags)",
        "Remove manual deploy approvals for low-risk changes",
        "Pair with engineering/feature-flags-architect for safe ramp-up patterns",
    ],
}


def analyze(metrics: Dict[str, Any]) -> Dict[str, Any]:
    period_days = metrics.get("period_days", 30)
    deploys = metrics.get("deployments_to_prod_in_period", 0)
    lead_time = metrics.get("median_lead_time_hours", 0)
    mttr = metrics.get("median_mttr_hours", 0)
    incidents = metrics.get("incidents_caused_by_deploys", 0)
    total_deploys = metrics.get("total_deploys_for_failure_rate", deploys or 1)

    df_level = deploy_freq_level(deploys, period_days)
    lt_level = lead_time_level(lead_time)
    mttr_l = mttr_level(mttr)
    failure_rate = incidents / total_deploys if total_deploys else 0
    fr_level = failure_rate_level(failure_rate)

    overall = overall_level([df_level, lt_level, mttr_l, fr_level])

    stages = metrics.get("cycle_time_stages_median_hours", {})
    bottleneck = identify_bottleneck(stages)
    fixes = BOTTLENECK_FIXES.get(bottleneck.get("bottleneck_stage"), [])

    return {
        "team_name": metrics.get("team_name"),
        "dora_metrics": {
            "deployment_frequency": {
                "value_per_day": round(deploys / period_days, 2) if period_days else 0,
                "value_per_period": deploys,
                "level": df_level,
            },
            "lead_time_for_changes": {
                "value_hours": lead_time,
                "level": lt_level,
            },
            "mean_time_to_recovery": {
                "value_hours": mttr,
                "level": mttr_l,
            },
            "change_failure_rate": {
                "value_pct": round(failure_rate * 100, 1),
                "incidents": incidents,
                "deploys": total_deploys,
                "level": fr_level,
            },
        },
        "overall_level": overall,
        "bottleneck": bottleneck,
        "recommended_fixes": fixes,
    }


def render_text(result: Dict[str, Any], source: str) -> str:
    lines = []
    lines.append("=" * 72)
    lines.append("DELIVERY THROUGHPUT — DORA METRICS")
    lines.append(f"Source: {source}")
    lines.append("=" * 72)
    lines.append("")
    lines.append(f"Team: {result['team_name']}")
    lines.append(f"Overall DORA level: {result['overall_level']}")
    lines.append("")
    lines.append("-" * 72)

    d = result["dora_metrics"]
    lines.append("DORA 4 METRICS:")
    lines.append("")
    lines.append(f"  Deployment Frequency:   {d['deployment_frequency']['value_per_day']}/day  ({d['deployment_frequency']['value_per_period']} total)    [{d['deployment_frequency']['level']}]")
    lines.append(f"  Lead Time for Changes:  {d['lead_time_for_changes']['value_hours']}h                                       [{d['lead_time_for_changes']['level']}]")
    lines.append(f"  Mean Time to Recovery:  {d['mean_time_to_recovery']['value_hours']}h                                       [{d['mean_time_to_recovery']['level']}]")
    lines.append(f"  Change Failure Rate:    {d['change_failure_rate']['value_pct']}%  ({d['change_failure_rate']['incidents']}/{d['change_failure_rate']['deploys']})                                [{d['change_failure_rate']['level']}]")
    lines.append("")
    lines.append("-" * 72)

    b = result["bottleneck"]
    if b["bottleneck_stage"]:
        lines.append("BOTTLENECK ANALYSIS:")
        lines.append("")
        lines.append(f"  Top wait stage: {b['bottleneck_stage']}")
        lines.append(f"  Wait time: {b['wait_hours']}h ({b['pct_of_cycle']}% of total cycle time {b['total_cycle_hours']}h)")
        lines.append("")
        lines.append("  Recommended fixes:")
        for f in result["recommended_fixes"]:
            lines.append(f"    • {f}")
        lines.append("")

    lines.append("-" * 72)
    lines.append("DORA REMINDER: 4 metrics measure the team, not the engineer. Use them to surface")
    lines.append("operating-model problems (review load, CI flakiness, manual gates), not for performance reviews.")
    return "\n".join(lines)


def main() -> int:
    parser = argparse.ArgumentParser(
        description="DORA 4 metrics + bottleneck identification.",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog=__doc__,
    )
    parser.add_argument("path", nargs="?", help="Path to metrics JSON (uses embedded sample if omitted)")
    parser.add_argument("--output", choices=("text", "json"), default="text", help="Output format")
    args = parser.parse_args()

    if args.path:
        try:
            with open(args.path, "r", encoding="utf-8") as f:
                metrics = json.load(f)
            source = args.path
        except (IOError, OSError) as e:
            print(f"error: could not read {args.path}: {e}", file=sys.stderr)
            return 1
        except json.JSONDecodeError as e:
            print(f"error: invalid JSON in {args.path}: {e}", file=sys.stderr)
            return 1
    else:
        metrics = SAMPLE
        source = "<embedded sample: 30-day Platform Squad, 28 deploys>"

    result = analyze(metrics)

    if args.output == "json":
        print(json.dumps({"source": source, **result}, indent=2))
    else:
        print(render_text(result, source))

    return 0


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/eng_hiring_funnel_calculator.py (inlined — save as eng_hiring_funnel_calculator.py to run)

```python
#!/usr/bin/env python3
"""eng_hiring_funnel_calculator.py — Eng hiring funnel health + pipeline gap.

Stdlib-only. Takes ATS funnel data and outputs:
  - Conversion rate per stage (Applied -> Sourcer -> Recruiter -> Hiring Mgr -> Tech -> Onsite -> Offer -> Accept)
  - End-to-end conversion rate
  - Time-to-fill (median across closed hires)
  - Pipeline volume gap (what's needed to hit hiring target)
  - Weakest-stage identification + typical fix

Deterministic math.

Input schema (JSON):
{
  "period_label": "Q2 2026",
  "period_days": 90,
  "hiring_target_engineers": 4,
  "funnel_stages": [
    {"stage": "applied", "count": 480},
    {"stage": "sourcer_screen", "count": 145},
    {"stage": "recruiter_screen", "count": 89},
    {"stage": "hiring_manager_screen", "count": 52},
    {"stage": "technical_interview", "count": 40},
    {"stage": "onsite_full_loop", "count": 14},
    {"stage": "offer_extended", "count": 5},
    {"stage": "offer_accepted", "count": 3}
  ],
  "median_time_to_fill_days": 62
}

Usage:
    python eng_hiring_funnel_calculator.py                       # uses embedded sample
    python eng_hiring_funnel_calculator.py path/to/funnel.json
    python eng_hiring_funnel_calculator.py funnel.json --output json
"""

import argparse
import json
import sys
from typing import Any, Dict, List


SAMPLE: Dict[str, Any] = {
    "period_label": "Q2 2026",
    "period_days": 90,
    "hiring_target_engineers": 4,
    "funnel_stages": [
        {"stage": "applied", "count": 480},
        {"stage": "sourcer_screen", "count": 145},
        {"stage": "recruiter_screen", "count": 89},
        {"stage": "hiring_manager_screen", "count": 52},
        {"stage": "technical_interview", "count": 40},
        {"stage": "onsite_full_loop", "count": 14},
        {"stage": "offer_extended", "count": 5},
        {"stage": "offer_accepted", "count": 3},
    ],
    "median_time_to_fill_days": 62,
}


# Healthy conversion benchmarks (B2B SaaS baseline, mid-stage)
HEALTHY_RANGES = {
    "applied_to_sourcer_screen":           (0.30, 0.50),
    "sourcer_screen_to_recruiter_screen":  (0.50, 0.70),
    "recruiter_screen_to_hiring_manager_screen": (0.60, 0.80),
    "hiring_manager_screen_to_technical_interview": (0.70, 0.85),
    "technical_interview_to_onsite_full_loop":      (0.30, 0.50),
    "onsite_full_loop_to_offer_extended":           (0.25, 0.40),
    "offer_extended_to_offer_accepted":             (0.70, 0.90),
}


# Bottleneck typical fixes
STAGE_FIXES = {
    "applied_to_sourcer_screen": [
        "Top of funnel volume / resume quality issue",
        "Diversify sourcing channels (cap inbound at 50%; rest via direct sourcing + referrals)",
        "Tighten job description if too broad; loosen if too specific",
    ],
    "sourcer_screen_to_recruiter_screen": [
        "Sourcer is over-filtering or under-filtering",
        "Calibrate with recruiter weekly; share rejection reasons",
        "Provide sourcer with explicit ICP rubric (must-haves vs nice-to-haves)",
    ],
    "recruiter_screen_to_hiring_manager_screen": [
        "Recruiter and hiring manager disagree on criteria",
        "Hiring manager should attend first 5 recruiter screens to calibrate",
        "Document explicit calibration notes for the role",
    ],
    "hiring_manager_screen_to_technical_interview": [
        "Hiring manager screen too lenient OR technical bar unclear",
        "Define explicit advance-vs-reject criteria for the hiring manager call",
        "Limit hiring manager screen to 30 min; technical bar comes next",
    ],
    "technical_interview_to_onsite_full_loop": [
        "Technical bar too high for the role level",
        "Or: technical interview is filtering for wrong skills (e.g., algorithms when job is integration work)",
        "Calibrate technical interviewers; share rubric; rotate to avoid one strict gatekeeper",
    ],
    "onsite_full_loop_to_offer_extended": [
        "Onsite is over-correlated with first interviewer (anchoring bias)",
        "Use structured rubrics; require independent scoring before debrief",
        "Hire debrief facilitator if no one is owning the calibration",
    ],
    "offer_extended_to_offer_accepted": [
        "Comp is below market — run cs-chro-advisor's comp_benchmarker",
        "Close discipline is weak — VPE / hiring manager should close personally",
        "Offer letter too slow; candidates accept competing offers in the gap",
    ],
}


def conversion_rate(top: float, bottom: float) -> float:
    return bottom / top if top else 0


def level(rate: float, healthy_min: float, healthy_max: float) -> str:
    if rate >= healthy_min and rate <= healthy_max:
        return "Healthy"
    if rate < healthy_min:
        return "LEAKY"
    return "Above benchmark"


def analyze(payload: Dict[str, Any]) -> Dict[str, Any]:
    stages = payload.get("funnel_stages", [])
    stage_counts = {s["stage"]: s["count"] for s in stages}

    # Compute conversion per stage
    transitions = []
    stage_order = [s["stage"] for s in stages]
    for i in range(len(stage_order) - 1):
        top_stage = stage_order[i]
        bottom_stage = stage_order[i + 1]
        top = stage_counts.get(top_stage, 0)
        bottom = stage_counts.get(bottom_stage, 0)
        rate = conversion_rate(top, bottom)
        key = f"{top_stage}_to_{bottom_stage}"
        healthy = HEALTHY_RANGES.get(key, (0.3, 1.0))
        transitions.append({
            "transition": key,
            "from": top_stage,
            "to": bottom_stage,
            "from_count": top,
            "to_count": bottom,
            "rate": round(rate, 3),
            "rate_pct": round(rate * 100, 1),
            "healthy_min_pct": round(healthy[0] * 100, 1),
            "healthy_max_pct": round(healthy[1] * 100, 1),
            "level": level(rate, healthy[0], healthy[1]),
        })

    # End-to-end conversion
    if stage_counts:
        top_count = stages[0]["count"] if stages else 0
        bottom_count = stages[-1]["count"] if stages else 0
        end_to_end = conversion_rate(top_count, bottom_count)
    else:
        end_to_end = 0

    # Pipeline gap
    target = payload.get("hiring_target_engineers", 0)
    if end_to_end > 0:
        required_top = int(target / end_to_end)
    else:
        required_top = None
    current_top = stages[0]["count"] if stages else 0
    pipeline_gap = (required_top - current_top) if required_top is not None else None

    # Weakest stage
    leaky = [t for t in transitions if t["level"] == "LEAKY"]
    if leaky:
        # Pick the one with the largest gap from healthy_min
        weakest = min(leaky, key=lambda t: t["rate"] - t["healthy_min_pct"] / 100)
    else:
        weakest = None

    return {
        "period_label": payload.get("period_label"),
        "hiring_target": target,
        "transitions": transitions,
        "end_to_end_conversion": round(end_to_end, 4),
        "end_to_end_pct": round(end_to_end * 100, 2),
        "current_top_of_funnel": current_top,
        "required_top_of_funnel_for_target": required_top,
        "pipeline_gap": pipeline_gap,
        "median_time_to_fill_days": payload.get("median_time_to_fill_days"),
        "weakest_stage": weakest,
        "weakest_stage_fixes": STAGE_FIXES.get(weakest["transition"], []) if weakest else [],
    }


def render_text(result: Dict[str, Any], source: str) -> str:
    lines = []
    lines.append("=" * 72)
    lines.append("ENGINEERING HIRING FUNNEL")
    lines.append(f"Source: {source}")
    lines.append("=" * 72)
    lines.append("")
    lines.append(f"Period: {result['period_label']}  |  Hiring target: {result['hiring_target']} engineers")
    lines.append(f"Median time-to-fill: {result['median_time_to_fill_days']} days")
    lines.append("")
    lines.append("-" * 72)
    lines.append("FUNNEL CONVERSION:")
    lines.append("")
    for t in result["transitions"]:
        marker = "🟢" if t["level"] == "Healthy" else ("🔴" if t["level"] == "LEAKY" else "🔵")
        lines.append(f"  {marker} {t['from']:<28} -> {t['to']:<28}")
        lines.append(f"      {t['from_count']:>4} -> {t['to_count']:>4}  ({t['rate_pct']:>5.1f}%)   [healthy {t['healthy_min_pct']}-{t['healthy_max_pct']}%]  {t['level']}")
        lines.append("")

    lines.append("-" * 72)
    lines.append(f"END-TO-END CONVERSION: {result['end_to_end_pct']}%  (top to accepted)")
    lines.append("")
    lines.append("PIPELINE GAP:")
    lines.append(f"  Current top of funnel: {result['current_top_of_funnel']}")
    lines.append(f"  Required for target ({result['hiring_target']} hires): {result['required_top_of_funnel_for_target']}")
    gap = result["pipeline_gap"]
    if gap is None:
        lines.append("  Pipeline gap: unable to compute (no conversions)")
    elif gap > 0:
        lines.append(f"  Pipeline gap: +{gap} candidates needed at top of funnel  🔴")
    else:
        lines.append(f"  Pipeline gap: 0 (sufficient — overflow {-gap})  🟢")
    lines.append("")
    lines.append("-" * 72)

    if result["weakest_stage"]:
        w = result["weakest_stage"]
        lines.append(f"WEAKEST STAGE: {w['transition']}  ({w['rate_pct']}% vs healthy {w['healthy_min_pct']}+%)")
        lines.append("")
        lines.append("Recommended fixes:")
        for f in result["weakest_stage_fixes"]:
            lines.append(f"  • {f}")
        lines.append("")
    else:
        lines.append("No LEAKY stages detected. Funnel conversions within healthy ranges.")
        lines.append("")

    lines.append("-" * 72)
    lines.append("REMINDER: 'We can't find good engineers' usually means a specific stage is leaking, or")
    lines.append("top-of-funnel volume is too low. Fix the funnel; don't over-recruit before fixing.")
    return "\n".join(lines)


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Engineering hiring funnel: conversion + pipeline gap + weakest-stage fixes.",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog=__doc__,
    )
    parser.add_argument("path", nargs="?", help="Path to funnel JSON (uses embedded sample if omitted)")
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
        source = "<embedded sample: Q2 2026, 4-engineer hiring target>"

    result = analyze(payload)

    if args.output == "json":
        print(json.dumps({"source": source, **result}, indent=2))
    else:
        print(render_text(result, source))

    return 0


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/eng_team_structure_designer.py (inlined — save as eng_team_structure_designer.py to run)

```python
#!/usr/bin/env python3
"""eng_team_structure_designer.py — Squad/tribe structure + manager-trigger.

Stdlib-only. Takes team profile and outputs:
  - Recommended structure (informal pods / squads only / squads + chapters / squads + tribes)
  - Number of squads needed (5-9 ICs per squad as the heuristic)
  - Manager-trigger (do you need to hire/promote an EM now?)
  - Director-trigger (3+ EMs without a director)
  - Span-of-control assessment

Deterministic logic based on headcount + IC/manager distribution.

Input schema (JSON):
{
  "total_engineers": 25,
  "ic_count": 22,
  "em_count": 3,
  "director_count": 0,
  "vpe_or_cto_count": 1,
  "current_squads": 3,
  "work_streams_count": 4,
  "data_culture_supports_chapters": false
}

Usage:
    python eng_team_structure_designer.py                       # uses embedded 25-eng sample
    python eng_team_structure_designer.py path/to/team.json
    python eng_team_structure_designer.py team.json --output json
"""

import argparse
import json
import math
import sys
from typing import Any, Dict, List


SAMPLE: Dict[str, Any] = {
    "total_engineers": 25,
    "ic_count": 22,
    "em_count": 3,
    "director_count": 0,
    "vpe_or_cto_count": 1,
    "current_squads": 3,
    "work_streams_count": 4,
    "data_culture_supports_chapters": False,
}


def recommend_structure(total: int, ics: int, ems: int, work_streams: int) -> Dict[str, Any]:
    if total <= 5:
        return {
            "structure": "One team, no formal structure",
            "rationale": "Sub-6 engineers: structure adds overhead with no benefit. Everyone works directly together.",
            "kill_criteria": "Grow past 5 engineers AND specialization emerges → move to informal pods.",
        }
    if total <= 15:
        return {
            "structure": "2-3 informal pods (no chapters yet)",
            "rationale": f"{total} engineers across {work_streams} work streams. Informal pods around work streams. Founder-CTO can still know everyone personally.",
            "kill_criteria": "Reach 15 engineers OR hire first dedicated EM → formalize squads.",
        }
    if total <= 40:
        suggested_squads = max(2, math.ceil(ics / 7))  # 5-9 per squad, target 7
        return {
            "structure": f"Formal squads ({suggested_squads} squads of ~5-9 ICs each)",
            "rationale": f"{total} engineers — squad model with EMs leading each squad. Chapters emerge informally for skill sharing.",
            "kill_criteria": "Reach 40+ engineers OR 3+ EMs without a director → add director layer + tribes.",
        }
    if total <= 100:
        suggested_squads = max(4, math.ceil(ics / 7))
        suggested_tribes = max(2, math.ceil(suggested_squads / 4))
        return {
            "structure": f"Squads + tribes ({suggested_squads} squads grouped into {suggested_tribes} tribes)",
            "rationale": f"{total} engineers — tribes cluster related squads. Director per tribe. Formal chapters for cross-squad skill alignment.",
            "kill_criteria": "Reach 100+ engineers → add VPE + multiple directors.",
        }
    # 100+
    suggested_squads = math.ceil(ics / 7)
    suggested_tribes = max(3, math.ceil(suggested_squads / 4))
    return {
        "structure": f"Multi-tribe ({suggested_squads} squads in {suggested_tribes} tribes; VPE + directors per tribe)",
        "rationale": f"{total} engineers at scale — VPE owns operating model; directors run tribes; EMs run squads; tech leads on each squad.",
        "kill_criteria": "Federated model emerging — group EMs / staff EMs / senior directors layer needed.",
    }


def manager_trigger(ics: int, ems: int) -> Dict[str, Any]:
    if ems == 0 and ics >= 6:
        return {
            "trigger_fired": True,
            "trigger": "First EM hire",
            "rationale": f"{ics} ICs with no EM. Above 5-7 ICs, a non-coding manager is needed to handle 1:1s, hiring, performance — work that's blocking IC time today.",
            "recommendation": "Internal promote preferred (knows the team + product); external hire if no senior IC ready for management.",
        }
    if ems > 0:
        per_em = ics / ems
        if per_em > 10:
            return {
                "trigger_fired": True,
                "trigger": "Add EM",
                "rationale": f"{ics} ICs across {ems} EMs = {per_em:.1f} per EM (above healthy 5-8 range).",
                "recommendation": "Add an EM OR split squads to reduce span.",
            }
        if per_em < 4:
            return {
                "trigger_fired": True,
                "trigger": "Span-of-control too small",
                "rationale": f"{per_em:.1f} ICs per EM (below 4). EMs become over-involved in IC work.",
                "recommendation": "Combine squads OR have an EM also tech-lead a squad (player-coach role at smaller scale).",
            }
    return {
        "trigger_fired": False,
        "trigger": "No EM trigger fired",
        "rationale": f"{ics} ICs across {ems} EMs — span of control healthy.",
        "recommendation": "Continue at current structure.",
    }


def director_trigger(ems: int, directors: int) -> Dict[str, Any]:
    if directors == 0 and ems >= 3:
        return {
            "trigger_fired": True,
            "trigger": "First director hire",
            "rationale": f"{ems} EMs reporting directly to VPE/CTO. Above 3 EMs, the CTO/VPE loses time on individual EM coaching.",
            "recommendation": "Hire or promote a director to manage EMs. CTO/VPE retains strategic role.",
        }
    if directors > 0 and ems > 0:
        per_director = ems / directors
        if per_director > 6:
            return {
                "trigger_fired": True,
                "trigger": "Add director",
                "rationale": f"{ems} EMs across {directors} directors = {per_director:.1f} per director (above 4-6 range).",
                "recommendation": "Add a director OR consolidate tribes.",
            }
    return {
        "trigger_fired": False,
        "trigger": "No director trigger fired",
        "rationale": f"{ems} EMs across {directors} directors — span healthy.",
        "recommendation": "Continue at current structure.",
    }


def analyze(team: Dict[str, Any]) -> Dict[str, Any]:
    total = team.get("total_engineers", 0)
    ics = team.get("ic_count", 0)
    ems = team.get("em_count", 0)
    directors = team.get("director_count", 0)
    work_streams = team.get("work_streams_count", 0)
    current_squads = team.get("current_squads", 0)

    structure = recommend_structure(total, ics, ems, work_streams)
    mgr_trigger = manager_trigger(ics, ems)
    dir_trigger = director_trigger(ems, directors)

    # Squad sizing assessment
    if current_squads > 0 and ics > 0:
        avg_squad_size = ics / current_squads
        squad_warnings = []
        if avg_squad_size < 5:
            squad_warnings.append(f"Average squad size {avg_squad_size:.1f} ICs (below 5-9 healthy range): squads too small, consolidate")
        elif avg_squad_size > 9:
            squad_warnings.append(f"Average squad size {avg_squad_size:.1f} ICs (above 5-9 healthy range): squads too large, split")
        squad_assessment = {
            "current_squads": current_squads,
            "ics_per_squad_avg": round(avg_squad_size, 1),
            "warnings": squad_warnings,
        }
    else:
        squad_assessment = {
            "current_squads": current_squads,
            "ics_per_squad_avg": None,
            "warnings": [],
        }

    return {
        "team_size": total,
        "ic_count": ics,
        "em_count": ems,
        "director_count": directors,
        "structure_recommendation": structure,
        "manager_trigger": mgr_trigger,
        "director_trigger": dir_trigger,
        "squad_assessment": squad_assessment,
    }


def render_text(result: Dict[str, Any], source: str) -> str:
    lines = []
    lines.append("=" * 72)
    lines.append("ENGINEERING TEAM STRUCTURE")
    lines.append(f"Source: {source}")
    lines.append("=" * 72)
    lines.append("")
    lines.append(f"Team: {result['team_size']} total ({result['ic_count']} ICs + {result['em_count']} EMs + {result['director_count']} directors)")
    lines.append("")
    lines.append("-" * 72)

    s = result["structure_recommendation"]
    lines.append(f"RECOMMENDED STRUCTURE: {s['structure']}")
    lines.append("")
    lines.append(f"  Rationale: {s['rationale']}")
    lines.append("")
    lines.append(f"  Kill criteria (when to evolve): {s['kill_criteria']}")
    lines.append("")
    lines.append("-" * 72)

    sa = result["squad_assessment"]
    lines.append(f"SQUAD ASSESSMENT:")
    lines.append(f"  Current squads: {sa['current_squads']}")
    if sa["ics_per_squad_avg"] is not None:
        lines.append(f"  Average ICs per squad: {sa['ics_per_squad_avg']}  (healthy: 5-9)")
    if sa["warnings"]:
        for w in sa["warnings"]:
            lines.append(f"  ⚠️  {w}")
    else:
        lines.append("  ✓ Squad sizing within healthy range")
    lines.append("")
    lines.append("-" * 72)

    mt = result["manager_trigger"]
    marker = "🔴" if mt["trigger_fired"] else "🟢"
    lines.append(f"MANAGER TRIGGER: {marker} {mt['trigger']}")
    lines.append(f"  {mt['rationale']}")
    lines.append(f"  Recommendation: {mt['recommendation']}")
    lines.append("")

    dt = result["director_trigger"]
    marker = "🔴" if dt["trigger_fired"] else "🟢"
    lines.append(f"DIRECTOR TRIGGER: {marker} {dt['trigger']}")
    lines.append(f"  {dt['rationale']}")
    lines.append(f"  Recommendation: {dt['recommendation']}")
    lines.append("")
    lines.append("-" * 72)
    lines.append("REMINDER: Structure follows headcount, but Conway's Law cuts both ways: the structure")
    lines.append("you design will shape the systems you build. Pair this with cs-cto-advisor for")
    lines.append("architecture alignment, and with cs-chro-advisor for comp + leveling.")
    return "\n".join(lines)


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Eng team structure recommendation + manager/director triggers + squad sizing.",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog=__doc__,
    )
    parser.add_argument("path", nargs="?", help="Path to team JSON (uses embedded sample if omitted)")
    parser.add_argument("--output", choices=("text", "json"), default="text", help="Output format")
    args = parser.parse_args()

    if args.path:
        try:
            with open(args.path, "r", encoding="utf-8") as f:
                team = json.load(f)
            source = args.path
        except (IOError, OSError) as e:
            print(f"error: could not read {args.path}: {e}", file=sys.stderr)
            return 1
        except json.JSONDecodeError as e:
            print(f"error: invalid JSON in {args.path}: {e}", file=sys.stderr)
            return 1
    else:
        team = SAMPLE
        source = "<embedded sample: 25-engineer team, 22 ICs / 3 EMs / 1 CTO>"

    result = analyze(team)

    if args.output == "json":
        print(json.dumps({"source": source, **result}, indent=2))
    else:
        print(render_text(result, source))

    return 0


if __name__ == "__main__":
    sys.exit(main())
```
