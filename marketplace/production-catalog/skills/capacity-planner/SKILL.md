---
name: capacity-planner
description: "Size an ops or support team and plan headcount: Erlang C queue models, utilization risk, hiring order. Use whenever the user asks how many agents or staff they need, if the team is overloaded, or who to hire first."
license: MIT
metadata:
  version: 2.8.0
  author: claude-code-skills
  tags: [bizops, capacity, headcount, utilization, queueing-theory, ops-planning, little-law, workforce]
  compatible_tools: [claude-code, codex-cli, cursor, antigravity, opencode, gemini-cli]
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined further down as a section with the same name — read that section when the text says to read the file. Nothing was removed; only the file references were rewritten to point at the sections. To run a command that names an inlined file, save that section to the same relative path first.

Inlined files:
- `references/capacity_anti_patterns.md`
- `references/ops_workforce_planning_canon.md`
- `references/queueing_theory_canon.md`
- `assets/capacity_brief_template.md`
- `scripts/capacity_modeler.py`
- `scripts/hiring_sequencer.py`
- `scripts/utilization_analyzer.py`

Save the scripts together in one folder before running them.

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.
- None.



References to other skills (paths starting with `../` or naming another skill) are left as written; they resolve to that skill's own staged file in the catalog.


# capacity-planner

Sizing tool for **ops teams that handle queued work** — Support, CX,
Customer Success, BizOps, IT ops, Finance ops. Built on Erlang-C
queueing theory, Little's Law, and the operational-leadership canon
(Fournier, Larson, Cleveland, Reinertsen). Deterministic, stdlib-only,
no LLM calls.

## Purpose

You are an ops leader sized 15 → 35 with no idea how the 35-person org
will actually behave at peak load. Or you are at 88% utilization and
SLA is starting to slip. Or you have a hiring budget approved and need
to sequence it across four quarters without burning out the existing
team. This skill answers those questions with arithmetic, not vibes.

It produces three artifacts:

1. **Capacity sizing** at 70/80/90% utilization against P50/P90/P99
   demand, with P(SLA breach) at each point and a SAFE/WATCH/AT_RISK/CRITICAL
   risk band.
2. **Utilization health** at the per-member traffic-light level plus a
   team verdict (HEALTHY/SQUEEZED/OVERLOADED/UNBALANCED).
3. **12-month quarterly hiring plan** accounting for ramp curves,
   attrition, QoQ demand growth, and span-of-control manager triggers.

## When to use

- **Annual ops capacity planning** (October-November for the following
  fiscal year).
- **Quarterly re-sizing** if demand changed >15% or attrition spiked.
- **Pre-budget defense** — the math that justifies the headcount ask
  to your CFO.
- **Diagnostic** when an ops team is missing SLA and you need to know
  whether it's a sizing problem, a process problem, or a bottleneck
  problem.
- **M&A / new-segment launch** modeling — sizing a new team or
  combined org.

## Workflow

1. **Intake demand**. Pull P50/P90/P99 daily ticket/case volume from
   your work system (Zendesk, Intercom, JSM, ServiceNow, Salesforce).
   If you only have averages, stop and pull the distribution. Single-
   point demand estimates are the most expensive anti-pattern in ops.
2. **Model throughput**. Run the `scripts/capacity_modeler.py` section below with your demand,
   AHT, SLA target, current FTE, and shrinkage. Use `--profile` for
   your function (support / cx / bizops / finance-ops / it-ops). Read
   the 80%-utilization row — that's your sizing point.
3. **Flag utilization risk**. Run the `scripts/utilization_analyzer.py` section below against
   your current team's actual utilization data. Anyone >85% sustained
   is a throughput-collapse risk per Reinertsen. Spread >30 percentage
   points across team means UNBALANCED — fix that before hiring.
4. **Sequence hiring**. Run the `scripts/hiring_sequencer.py` section below with current FTE,
   target EOY, ramp time, attrition, and growth. It will front-load
   hires (Q1 35%, Q4 15%), apply ramp curves, and trigger a manager
   hire when span of control crosses 7 ICs/manager.
5. **Walk the Forcing-question library** (see below). One question at
   a time. Do not skip ahead. Answers must be written down before
   you commit the plan.

## Scripts

- the `scripts/capacity_modeler.py` section below — Erlang-C sizing with shrinkage
  adjustment and P50/P90/P99 breach probabilities. `--profile`
  for industry defaults.
- the `scripts/utilization_analyzer.py` section below — per-member traffic-light +
  team-level health verdict with variance detection.
- the `scripts/hiring_sequencer.py` section below — 12-month quarterly plan with ramp,
  attrition, growth, max-hires-per-quarter constraint, and
  manager-trigger logic.

All three accept `--input <path>` (JSON), `--output {markdown,json}`,
`--sample` (built-in example), and `--help`. Stdlib only.

## Quick example

```bash
# Emits an Erlang-C capacity model (required headcount + P50/P90/P99 breach probabilities) for the built-in example
cd business-operations/skills/capacity-planner && python3 the `scripts/capacity_modeler.py` section below --sample
```

## References

- the `references/queueing_theory_canon.md` section below — Erlang, Little, Hopp &
  Spearman, Reinertsen, Kingman, Cleveland, ITIL, Armony et al. (8
  sources). The math.
- the `references/ops_workforce_planning_canon.md` section below — Fournier, Larson,
  Google SRE Workbook, Frei, Lawler, Bersin, Gartner, Grove (8
  sources). The people factors.
- the `references/capacity_anti_patterns.md` section below — 11 named anti-patterns
  with cited sources, tool guards, and the meta-discipline that
  Lencioni + Goldratt + Christensen impose. (8+ named sources.)

## Assets

- the `assets/capacity_brief_template.md` section below — 20-minute fill-out template
  with JSON skeletons for all three tools and an output checklist.

## Assumptions

This skill assumes:

- Work is **queued** (tickets, cases, work items) — not project-style.
  If your team's work isn't queued, this is the wrong skill.
- Demand has a **stationary-enough distribution** within a quarter.
  Step-changes (new product launch, M&A, regulatory shift) require
  re-running mid-quarter.
- You have **at least 90 days of historical demand data** to compute
  P50/P90/P99. If not, generate the distribution from your sales /
  user-base forecast first.
- Service is **single-class** within a queue. If you have hard
  priority tiers (P1/P2/P3 with class-specific SLAs), model each as
  a separate queue and sum.
- **Channels are modeled coherently.** Multi-channel teams use the
  appropriate `--profile` with built-in shrinkage premium.

## Anti-patterns

See the `references/capacity_anti_patterns.md` section below for the full taxonomy with
sources. Top eight:

1. Plan-to-100%-utilization (Reinertsen Principle 12)
2. Treat-ramp-as-instant (Larson)
3. Ignore-attrition-in-12-month-plan (Bersin)
4. Hire-ICs-forever-with-no-manager-trigger (Fournier)
5. Size-to-P50-demand-only (Cleveland)
6. No-shrinkage-adjustment (Cleveland, SRE Workbook)
7. Single-channel-model-for-multi-channel-work (Gartner, Kingman)
8. No-surge-plan-for-P99-events (Hopp & Spearman, Reinertsen)

## Distinct from

- **`c-level-advisor/vpe-advisor`** measures *engineering* throughput
  via DORA 4 metrics, story points, deployment frequency, and cycle
  time bottlenecks. It is for engineering teams shipping code. This
  skill is for ops teams handling tickets/cases. Different unit of
  work, different math (Erlang-C vs. DORA), different bottleneck
  (queueing-blind staffing vs. WIP + lead time).
- **`c-level-advisor/chro-advisor`** does *strategic* workforce
  planning (1-5 year capability portfolios, talent supply, leadership
  succession). This skill does *operational* 0-12 month capacity
  sizing against demand. Per Lawler: conflating them gets you hired
  into the wrong jobs.
- **`project-management/*`** tracks delivery throughput on projects
  (Jira velocity, sprint capacity). This skill sizes around steady-
  state queued work.
- **Sibling `process-mapper`** *finds* the bottleneck. This skill
  *sizes the team around* a known bottleneck. Order of operations:
  process-mapper first → capacity-planner second. Hiring around the
  wrong constraint wastes the hires.
- **`business-growth/cs-coverage`** (if it exists) sizes Customer
  Success coverage by ARR/CSM ratio and segment. This skill sizes by
  queued work volume (tickets, cases, escalations). For a CS team
  that handles both relationship work AND a ticket queue, run both.

## Forcing-question library (Matt Pocock grill discipline)

**Discipline**: walk these one at a time. Do not skip ahead. Answers must
be written down. If you can't answer one, that is your next investigation.

### Q1 — "What is your bottleneck, and have you confirmed it empirically?"

**Recommended answer**: a named, measured stage in the workflow with
queue-time data showing where work waits. Not a vibe. Not "escalations
take too long". An actual measured queue.

**Why it's the first question**: Goldratt (*The Goal*, 1984) — every
system has exactly one binding constraint at a time. Sizing around the
wrong constraint wastes hires entirely. If you do not know your
bottleneck, run `process-mapper` BEFORE this skill.

**Canon**: Eli Goldratt, *The Goal* (1984); Reinertsen, *Principles of
Product Development Flow* (2009).

### Q2 — "What service trade-off are you accepting?"

**Recommended answer**: a written, explicit choice — fast vs. empathetic,
broad vs. deep, low-cost vs. high-quality. Frances Frei is unambiguous:
you cannot win all four. The team that tries wins zero.

**Why it matters**: AHT, SLA, and shrinkage inputs are the operational
expression of this trade-off. If they don't agree (e.g., you set AHT for
"empathy" but SLA for "speed"), the plan is internally inconsistent.

**Canon**: Frances Frei & Anne Morriss, *Uncommon Service* (HBR Press,
2012).

### Q3 — "What's your demand P90, and what's the gap to your P99?"

**Recommended answer**: two specific numbers from the last 90 days of
data, with the calendar context of each (e.g., "P90 was 480 tickets/day
on normal Tuesdays; P99 was 720 on the day after the November release").
A team sized to P50 misses SLA half the time. A team sized to P99
overstaffs by 30-50%. P90 is the right operating sizing point per
Cleveland.

**Canon**: Brad Cleveland, *Call Center Management on Fast Forward* (4th
ed., 2019); A.K. Erlang, *The Theory of Probabilities and Telephone
Conversations* (1909).

### Q4 — "At your planned utilization, what is P(SLA breach) at P90 and at P99?"

**Recommended answer**: two probabilities, computed (not guessed) from
Erlang-C with your specific N, AHT, and SLA target. If P(breach at P90)
> 10% you are understaffed at the sizing point. If P(breach at P99) >
50% you have no surge plan and the next peak event will be visible to
the CEO.

**Canon**: Erlang (1909); Hopp & Spearman, *Factory Physics* (3rd ed.,
2008), VUT equation.

### Q5 — "Have you budgeted replacement hires for the attrition you'll see this year?"

**Recommended answer**: yes, with a specific number. At 30% annual
attrition (Bersin BPO midpoint), a 20-FTE team loses ~6 people this year.
If your "add 5 net" plan is actually a "hire 11" plan, the recruiting
volume changes drastically. Anti-pattern #3.

**Canon**: Bersin/Deloitte talent benchmarks (2015-2023); Edward Lawler,
*Strategic Workforce Planning* (USC CEO, 2008).

### Q6 — "When does span of control trigger a manager hire, and who is the candidate?"

**Recommended answer**: a specific quarter (from the `scripts/hiring_sequencer.py` section below)
and at least one identified candidate (internal lead or external hire).
Past 7 ICs/manager, 1:1s degrade, feedback cycles slip, attrition
climbs. Past 10 you have a coverage crisis. Hire the manager BEFORE
crossing 10, not after.

**Canon**: Camille Fournier, *The Manager's Path* (O'Reilly, 2017),
ch. 5; Andy Grove, *High Output Management* (1983).

### Q7 — "What is your surge plan for the P99 day?"

**Recommended answer**: an explicit, documented plan — overflow tier,
BPO contracted capacity, on-call rotation, executive escalation tree,
OR a written degradation contract that says "on P99 days we extend SLA
to X minutes and notify customers proactively". If the answer is "we'll
figure it out", the P99 day is a fire visible to the board.

**Canon**: Hopp & Spearman, *Factory Physics* (2008); Reinertsen (2009)
on capacity-margin discipline.

---

**Walk these seven in order. One at a time. Write the answers down. The
plan you submit is only as defensible as your answers to these seven
questions.**

## references/capacity_anti_patterns.md (inlined)

# Capacity Planning Anti-Patterns

Every ops leader who has missed a peak season has fallen into one or
more of these patterns. The math (queueing-theory-canon.md) and the
people factors (ops-workforce-planning-canon.md) make each of these
predictably destructive. This reference enumerates the eight most
common failure modes with sources and the specific guard each tool
implements.

## The Anti-Patterns

### 1. Plan-to-100%-Utilization

**The mistake:** "We have 10 people billing 40 hours each, so we have
400 hours of capacity. Demand is 380 hours. We're fine."

**Why it fails:** Erlang-C and Hopp & Spearman's VUT equation both show
queue length grows as U/(1-U). At 95% utilization, average wait time is
~19× the service time. At 99%, it's ~99×. Variability turns a
"barely-covered" plan into nightly fires.

**Source:** Donald Reinertsen, *Principles of Product Development
Flow* (2009), Principle 12: "We need to operate at lower levels of
utilization."

**Tool guard:** `capacity_modeler.py` sizes against 70/80/90% scenarios
and flags any sizing point above 85% with a Reinertsen-cited warning.

### 2. Treat-Ramp-as-Instant

**The mistake:** "We approved 8 new hires for Q3, so we have +8 FTE
of capacity starting Q3."

**Why it fails:** A new T1 support hire is ~50% productive in weeks 1-8.
A new BizOps analyst is closer to ~30% productive in weeks 1-12 because
of tool sprawl and tribal knowledge. The "wait, they're not contributing
yet" gap is when your team burns out.

**Source:** Will Larson, *Staff Engineer* (Stripe Press, 2021); Camille
Fournier, *The Manager's Path* (O'Reilly, 2017).

**Tool guard:** `hiring_sequencer.py` applies a productivity factor
that linearly ramps 50% → 100% over `ramp_time_weeks`, and front-loads
hires (Q1 35%, Q2 30%, Q3 20%, Q4 15%) so EOY productivity catches the
adjusted target.

### 3. Ignore-Attrition

**The mistake:** "We have 15 today. We need 35 by EOY. Hire 20."

**Why it fails:** At 30% annual attrition (BPO-industry midpoint), you
will lose 4-5 of the original 15 during the year AND ~3-5 of your new
hires before they fully ramp. The real gap is 28-30 hires, not 20.

**Source:** Bersin / Deloitte talent benchmarks (2015-2023); Edward
Lawler, *Strategic Workforce Planning* (USC CEO, 2008).

**Tool guard:** `hiring_sequencer.py` requires `attrition_rate_annual_pct`
and distributes attrition quarterly via compounded probability, adding
the expected replacement hires to the gap calculation.

### 4. Hire-ICs-Forever

**The mistake:** "We don't need a manager — everyone's an
individual contributor reporting to the director."

**Why it fails:** Fournier's research (and Andy Grove's *High Output
Management* before her) is unambiguous: at 8-10+ direct reports, 1:1s
degrade, feedback cycles slip, attrition climbs, and the director
becomes the bottleneck. The cost shows up as attrition + ramp re-work,
not as a missed SLA.

**Source:** Camille Fournier, *The Manager's Path*, ch. 5; Andy
Grove, *High Output Management* (1983), ch. on managerial output.

**Tool guard:** `hiring_sequencer.py` triggers a manager hire when
projected span of control exceeds 7 ICs per manager, reallocating one
quarter's IC slot to a manager hire.

### 5. Size-to-P50-Demand-Only

**The mistake:** "Average daily volume is 320 tickets. We can handle
that."

**Why it fails:** Demand is a distribution, not a number. If P50 is
320 and P90 is 480, you will be staffed below SLA 10% of business
days. Customers don't care that you hit SLA on average; they
remember the day you didn't.

**Source:** Brad Cleveland, *Call Center Management on Fast Forward*
(4th ed., 2019); A.K. Erlang (1909) on traffic distributions.

**Tool guard:** `capacity_modeler.py` requires P50, P90, AND P99
demand inputs and sizes the recommendation to **P90** with breach
probability reported at all three percentiles.

### 6. No-Shrinkage-Adjustment

**The mistake:** "Our agents work 8 hours a day, so 8 hours of
capacity per agent."

**Why it fails:** 30% shrinkage is industry-typical. The 8 hours
actually delivers ~5.6 productive hours after breaks, training,
1:1s, sync meetings, ad-hoc interrupts, and the unspoken time spent
recovering between high-cognitive-load contacts.

**Source:** Cleveland, *Call Center Management on Fast Forward*;
Google SRE Workbook (2018) ch. 6 on toil budgets.

**Tool guard:** `capacity_modeler.py` requires `shrinkage_pct`,
applies a profile default if not provided (support 30%, BizOps 25%,
finance-ops 22%, IT-ops 28%), and outputs **loaded FTE** (post-shrinkage)
distinct from **raw FTE** (Erlang-C agents).

### 7. Single-Channel-Model-for-Multi-Channel-Work

**The mistake:** "Sum Erlang-C of voice + chat + email = total
required FTE."

**Why it fails:** Skill-switching cost. Demand-distribution mismatch
(chat is bursty; email queues overnight; voice spikes at 10-11am).
Real blended-agent productivity is 15-25% below the simple sum
because handoff context-loss is taxed per switch. Gartner research
consistently finds this premium.

**Source:** Gartner Customer Service & Support practice annual
benchmarks (2015-2023); Sir J.F.C. Kingman (1961) on G/G/1 queues
(variability amplifies wait time).

**Tool guard:** `capacity_modeler.py` `--profile` flag encodes
channel-mix realities (support, cx profiles assume blended channels
with a higher shrinkage default).

### 8. No-Surge-Plan-for-P99-Events

**The mistake:** "We're sized to P90 demand. The P99 day will be bad
but it's only 1% of days."

**Why it fails:** P99 days correlate with the highest-revenue events
(product launches, billing-cycle peaks, security incidents,
regulatory deadlines). Missing SLA on those days has
outsize commercial consequences relative to the calendar share.
You need an explicit surge plan: overflow tiering, on-call rotation,
contracted BPO overflow capacity, or a documented degradation contract.

**Source:** Hopp & Spearman, *Factory Physics* (3rd ed., 2008) on
peak-demand staffing; Reinertsen, *Principles of Product Development
Flow* on capacity-margin discipline.

**Tool guard:** `capacity_modeler.py` reports P(SLA breach) at P99 in
all three utilization scenarios, surfacing whether your 80%-utilization
sizing leaves you exposed on peak days.

## Additional Anti-Patterns Worth Naming

Beyond the eight, three more deserve mention because they appear in
nearly every quarterly planning cycle:

### 9. Use-Last-Year's-AHT

Average handle time creeps. Product complexity grows. Self-service
deflects the easy tickets, leaving harder ones in the queue. **Re-baseline
AHT every quarter**, not annually. (Source: Cleveland.)

### 10. Conflate-Operational-with-Strategic-Planning

This skill is for the *next 12 months*. If you are planning for a 3-year
automation reshape, you need chro-advisor or a strategic workforce plan,
not Erlang-C. (Source: Lawler.)

### 11. Plan-Without-Demand-Forecast-Confidence-Interval

A single point estimate of "we'll handle 4,000 tickets/month next year"
is a fiction. You need a forecast distribution. If sales forecasts a
40% YoY growth, your demand P90 grows faster than your demand P50 (more
variance). (Source: Kingman; Hopp-Spearman.)

## Christensen-Raynor on Resource Allocation

Clayton Christensen and Michael Raynor's *The Innovator's Solution*
(HBR Press, 2003) makes the meta-point: **a company's actual strategy
is what it staffs**, not what it says. If your capacity plan funds
firefighting at 80% and improvement at 20%, your strategy is
firefighting regardless of any PowerPoint deck. The capacity plan is
where strategy meets payroll. Take it seriously.

## Lencioni and Goldratt: The Two Disciplines

Pat Lencioni's *The Five Dysfunctions of a Team* (2002) and Eli
Goldratt's *The Goal* (1984) bookend the operational reality:

- **Lencioni**: trust + healthy conflict are prerequisites for
  capacity discussions to be honest. Teams that can't have direct
  conversations about whether someone is overloaded will silently
  fail the capacity plan.
- **Goldratt**: subordinate everything to the bottleneck. If your
  bottleneck is escalation engineering, don't hire more T1s — you'll
  just queue more work at the choke point.

These appear in the *Forcing-question library* of SKILL.md.

## McKinsey + MIT Sloan on Queueing-Blind Staffing

McKinsey's Customer Care practice (2018-2023 reports) and MIT Sloan's
Service Operations research repeatedly document the gap between
"intuitive" staffing (manager judgment, headcount ratios) and
queueing-theory staffing. The gap is empirically 15-35%: intuitive
plans understaff at peak and overstaff at trough. The fix is not more
intuition; it is the math in `capacity_modeler.py`.

## The Closing Discipline

For every capacity plan, ask three questions:

1. **What's the queueing math?** (Erlang-C, P90 demand, ≤80% util.)
2. **What's the people reality?** (Ramp, attrition, span of control.)
3. **What's the bottleneck?** (Capacity-planner sizes around a
   bottleneck; it does not find it. Use `process-mapper` first.)

Miss any of these and the plan is fiction.

## references/ops_workforce_planning_canon.md (inlined)

# Ops Workforce Planning Canon

Capacity sizing is half the answer. The other half is the human reality
of hiring, ramping, retaining, and structuring the people who staff the
queue. This reference assembles the operational-leadership canon needed
to translate an Erlang-C number into an executable 12-month plan.

## The Canon

### 1. Camille Fournier — *The Manager's Path* (O'Reilly, 2017)

Definitive guide to engineering management ladder, but the
**span-of-control** chapters apply to any ops team. Key thresholds the
`hiring_sequencer.py` enforces:

- **5-7 direct reports** is the healthy band for an ops manager.
- **8-9** is the warning zone — the manager starts dropping 1:1s,
  feedback cycles slip, and team-level decisions queue.
- **10+** = you have a coverage problem, not a leadership problem.
  Hire another manager BEFORE crossing 10.

Fournier also formalizes the **player-coach → pure manager → manager of
managers** progression that gates when a team needs a director.

### 2. Will Larson — *Staff Engineer* (Stripe Press, 2021) and *An Elegant Puzzle*

Larson's chapter on **ramp time as a real cost** is the source for the
"productive ~50% during ramp, 100% after" curve in
`hiring_sequencer.py`. Empirical observations:

- Support T1 hires: 6-10 weeks to full ramp.
- BizOps / Finance ops hires: 12-16 weeks (tool sprawl + tribal
  knowledge).
- IT ops on-call rotation: 8-12 weeks before first solo on-call.

Larson's broader point: **hiring during a fire is too late**. The
sequencer's front-loaded weight (Q1 35%, Q4 15%) is the operational
expression of this principle.

### 3. Betsy Beyer, Niall Murphy, et al. — *The Site Reliability Workbook* (O'Reilly, 2018), Chapter 6: "Eliminating Toil"

Google SRE's framework for **toil budgets** maps directly to ops
shrinkage. Key staffing principle:

- An on-call ops engineer should spend **≤50% on toil**, the rest on
  engineering work that reduces toil.
- If the toil fraction exceeds 50% for >1 quarter, you are
  understaffed relative to incident volume.

The capacity-planner sibling skills (incident-coordinator,
process-mapper) feed inputs into this; the workforce-planning
implication is that "100% of paid hours = available capacity" is
**always** wrong.

### 4. Frances Frei & Anne Morriss — *Uncommon Service* (HBR Press, 2012)

Frei's central argument: **you cannot deliver excellent service across
all attributes simultaneously**. Service-design trade-offs — speed vs.
empathy, breadth vs. depth, low cost vs. high quality — directly
constrain how you size a team. A team chasing all four wins zero of
them. Capacity-planner inputs (AHT, SLA, channel mix) implicitly encode
which trade-off is being made; surfacing that explicitly in the
*Forcing-question library* is what separates a competent ops leader
from a guesser.

### 5. Edward Lawler — *Strategic Workforce Planning* (USC Marshall Center for Effective Organizations, 2008)

Lawler's research distinguishes **operational** workforce planning
(this skill: 0-12 months, role-specific, demand-driven) from
**strategic** workforce planning (CHRO's job: 1-5 years, capability
portfolio, talent supply analysis). The hard rule:

- If you are sizing against next quarter's tickets, you need
  capacity-planner.
- If you are sizing against the company's 3-year automation strategy,
  you need a strategic workforce plan (chro-advisor).
- **Conflating them gets you hired into the wrong jobs.**

### 6. Bersin / Deloitte — *Talent Acquisition Maturity Model* and benchmarks (2015-2023)

Source for the empirically reasonable **attrition + replacement-hire
defaults** in `hiring_sequencer.py` profiles. Bersin benchmarks:

- Support frontline: 25-35% annual attrition. The 30% default reflects
  the BPO-industry midpoint.
- CX/Customer success: 22-28%. Slightly stickier than raw support due
  to relationship investment.
- BizOps/Finance ops: 15-22%. Specialist + analytical work has lower
  turnover.
- Open ops headcount fills in 45-90 days for T1, 90-180 days for
  T2/specialist.

These figures must be sanity-checked against your own HR data — they
are starting points, not commitments.

### 7. Gartner Service Delivery Research — annual reports (Customer Service & Support practice)

Gartner's annual ops benchmarks codify the **multi-channel staffing
premium**: a team that handles voice + email + chat needs ~15-25% MORE
FTE than the simple-sum Erlang-C of each channel alone, because:

- Skill switching cost (context loss between channels).
- Non-uniform demand distributions across channels.
- The classic "blended-agent illusion" — agents claim to be 100%
  flexible across channels but their effective handle times degrade.

The `--profile` flag in capacity_modeler is the place to encode this;
support and CX profiles assume multi-channel realities.

### 8. Andy Grove — *High Output Management* (1983, re-issued 1995)

Grove's framework for **leveraged output** — the manager's output is
the output of her team plus the output of every team she influences.
Applied to ops capacity:

- **A manager's "productive" contribution is not their own ticket
  handles** (which should approach zero past 6 directs); it's their
  effect on the team's throughput, accuracy, and retention.
- This is why the hiring_sequencer counts managers separately from ICs
  and triggers manager hires preemptively at span-of-control limits.

## How These Connect to the Tools

| Tool | Primary Canon |
|---|---|
| `capacity_modeler.py` | Frei (service trade-offs encoded in inputs), Gartner (multi-channel) |
| `utilization_analyzer.py` | SRE Workbook (toil budget = ceiling), Grove (manager leverage) |
| `hiring_sequencer.py` | Fournier (span of control), Larson (ramp curves), Bersin (attrition), Lawler (operational vs. strategic) |

## The Hard Truths

1. **Ramp is real and is a 6-16 week tax.** Plans that assume new
   hires are productive day one are works of fiction.
2. **You will lose 15-35% of your team this year.** Hiring plans that
   don't budget replacement hires understaff you by exactly that much.
3. **You cannot manage 10+ direct reports.** Past 7-8, you are picking
   which directs to neglect.
4. **Service trade-offs are non-negotiable.** Pick which dimensions to
   win and accept losses elsewhere — Frei's central thesis.

## references/queueing_theory_canon.md (inlined)

# Queueing Theory Canon for Ops Capacity Planning

Capacity planning for ops teams (Support, CX, BizOps, Finance ops, IT ops)
without queueing theory is guesswork. The fundamental insight: as
utilization approaches 100%, wait time approaches infinity non-linearly.
Plan to 90% and your SLA collapses. Plan to 70-80% and you have surge
capacity. The math is over 100 years old, and ignoring it is the most
expensive mistake an ops leader makes.

## The Canon

### 1. A.K. Erlang (1909) — *The Theory of Probabilities and Telephone Conversations*

Erlang's seminal paper on telephone-traffic load. Introduced the Erlang
unit of offered load (a = arrival_rate × service_time) and gave the
formula now called Erlang-B (loss systems) and Erlang-C (waiting systems).
**Erlang-C** is what you want for any ops queue where tickets/calls wait
rather than being dropped:

```
P(wait) = (a^N / N!) * (N / (N - a)) / [ sum_{k=0..N-1} a^k/k! + (a^N/N!)*(N/(N-a)) ]
```

Where N is the number of agents, a is the offered load. **This is the
single most important formula in ops capacity planning.** Implemented in
`scripts/capacity_modeler.py` in ~30 lines of stdlib Python.

### 2. J.D.C. Little (1961) — *A Proof for the Queuing Formula L = λW*

**Little's Law**: in steady state, the average number of items in a queue
(L) equals the average arrival rate (λ) multiplied by the average time an
item spends in the system (W). Three implications for ops leaders:

- **You cannot pick L, λ, and W independently.** If demand (λ) doubles
  and headcount (L capacity) stays flat, wait time (W) must double — and
  via Erlang-C, it actually grows much faster than that near saturation.
- **Reducing average handle time** is mathematically equivalent to
  hiring, up to the utilization ceiling.
- **WIP limits work** because they put a hard cap on L, which (given fixed
  capacity throughput) directly caps W.

### 3. Hopp & Spearman — *Factory Physics* (3rd ed., 2008)

The bible of operations science applied to manufacturing. Chapters 8-9
cover variability and queueing rigorously. Key takeaway for ops leaders:
**the VUT equation** for cycle time at a workstation,

```
CT_q ≈ V × U × T
```

where V is variability (coefficient-of-variation squared), U is utilization
factor U/(1-U), and T is mean service time. Notice U/(1-U): at U=0.80, the
multiplier is 4. At U=0.90, it's 9. At U=0.95, it's 19. **This is why
"plan to 100% utilization" is the most expensive sentence in ops.**

### 4. Donald Reinertsen — *The Principles of Product Development Flow* (2009)

The most important book on queueing in knowledge work. Principle 7
("Queue size, not capacity utilization, is the primary control variable")
and Principle 12 ("We need to operate at lower levels of utilization")
make the case rigorously: **80% utilization is the safe operating ceiling
for variable-arrival queues**. Past that, queue length and cycle time
explode super-linearly. Reinertsen's diagnostic chart of "% utilization
vs. queue length" should be hanging in every ops leader's office.

### 5. Sir J.F.C. Kingman — *On Queues in Heavy Traffic* (1961)

**Kingman's formula** for a G/G/1 queue (general arrival + general
service distribution, single server):

```
E[W_q] ≈ (ρ / (1-ρ)) × ((c_a^2 + c_s^2) / 2) × τ
```

where ρ is utilization, c_a and c_s are coefficients of variation for
arrivals and service, τ is mean service time. **Implication: variability
in either arrivals or service amplifies wait time as much as utilization
does.** This is why bursty channels (email tickets that all arrive at
9am Monday) require MORE staffing slack than steady channels.

### 6. Brad Cleveland — *Call Center Management on Fast Forward* (4th ed., 2019)

The applied operating manual for service-level queues. Conventions
codified by Cleveland and used in `scripts/capacity_modeler.py`:

- Size to **P90 demand** (not P50, not P99) — P50 leaves you breaking
  SLA half the time; P99 over-staffs by 30-50%.
- **Shrinkage** must be a line item. 30% is a reasonable default for
  support (training, breaks, sync meetings, PTO, ad-hoc interrupts).
- **Service level** is the right SLA metric, not abandon rate alone:
  "answered within T seconds" as a probability.

### 7. ITIL 4 Service Management Practices (Axelos, 2019)

ITIL's *Service Operation* practice guidance codifies the canonical
demand-and-capacity-management process for IT ops teams. Key constructs
borrowed:

- **Demand management** = forecasting + smoothing (e.g., release calendars
  scheduling fewer changes during peak ticket windows).
- **Capacity management** = three sub-processes: business capacity
  (forecast), service capacity (workload analysis), component capacity
  (resource-level).
- **Service-level management** = the SLA contract that ties Erlang-C
  inputs to commitments.

### 8. M. Armony, S. Israelit, A. Mandelbaum, et al. — *On Patient Flow in Hospitals* (Stochastic Systems, 2015)

Modern empirical research on multi-class queues with priorities and
abandonment — directly applicable to multi-tier support (T1/T2/T3 with
escalation paths). Empirically validates that **abandonment plus
priority routing** in a real call/ticket center produces wait-time
distributions very close to G/G/c with class-specific service rates.
Confirms Erlang-C is the right "first model" for capacity sizing.

## How These Connect to the Tools

| Tool | Primary Canon |
|---|---|
| `capacity_modeler.py` | Erlang (1909) Erlang-C, Cleveland (sizing convention) |
| `utilization_analyzer.py` | Reinertsen (>80% threshold), Hopp-Spearman VUT, Little's Law |
| `hiring_sequencer.py` | Cleveland (shrinkage), Kingman (variability premium), ITIL (demand management) |

## The One-Sentence Summary

If you remember nothing else: **never plan an ops team to above 80%
sustained utilization** — Reinertsen Principle 12, validated by Hopp &
Spearman's VUT equation and Erlang's 1909 telephone-traffic math. The
arithmetic is unforgiving.

## assets/capacity_brief_template.md (inlined)

# Capacity Planning Brief — {{TEAM_NAME}}

> 20-minute fill-out. Bring this brief plus your last 90 days of ticket /
> case / work-item data and you have everything needed to produce a
> defensible Q+1 plan.

## Section 1 — Context (5 minutes)

- **Team name:** {{TEAM_NAME}}
- **Function:** [support / cx / bizops / finance-ops / it-ops]
- **Planning horizon:** [Q+1 / annual / 12-month rolling]
- **Current headcount:** {{CURRENT_FTE}}
- **Working hours/day:** {{WORKING_HOURS_PER_DAY}}
- **Top business event driving this plan:** _(growth target, peak season,
  M&A integration, regulatory change, etc.)_

## Section 2 — Demand (5 minutes)

Pull from your ticketing system (Zendesk, Intercom, Jira Service
Management, Salesforce, ServiceNow, etc.) the daily volume for the last
90 days. Compute or read off:

- **P50 (median day):** {{P50_TICKETS_PER_DAY}}
- **P90 (peak-band day):** {{P90_TICKETS_PER_DAY}}
- **P99 (annual peak day):** {{P99_TICKETS_PER_DAY}}

> If you only have averages, this plan is built on sand. Pull the
> distribution. (Anti-pattern #5: size-to-P50-only.)

- **Average handle time (AHT, minutes):** {{AHT_MINUTES}}
- **SLA target (minutes to first response or resolution):** {{SLA_MINUTES}}
- **Channels in scope:** _(voice / email / chat / async / multi)_
- **Multi-channel premium expected:** [yes / no — if multi, add 15-25%]

## Section 3 — People Realities (5 minutes)

- **Shrinkage % (paid time NOT productive):** {{SHRINKAGE_PCT}}
  _(default if unknown: support 30, cx 32, bizops 25, finance-ops 22, it-ops 28)_
- **Ramp time for new hire (weeks to full productivity):** {{RAMP_WEEKS}}
  _(default: support 8, cx 10, bizops 12, finance-ops 14, it-ops 10)_
- **Annual attrition observed last 12 months:** {{ATTRITION_PCT}}
  _(default: support 30, cx 28, bizops 18, finance-ops 15, it-ops 20)_
- **Max hires per quarter (recruiting + onboarding constraint):**
  {{MAX_HIRES_PER_QUARTER}}
- **Current managers and span of control:** _(list manager names + their
  direct-report counts)_

## Section 4 — Strategic Constraints (5 minutes)

- **QoQ demand growth assumption:** {{GROWTH_QOQ_PCT}}
- **Bottleneck identified upstream (via process-mapper or similar):**
  _(if you don't know your bottleneck, run process-mapper FIRST — sizing
  around the wrong constraint is wasted hires)_
- **Service trade-off accepted:** _(per Frances Frei — pick which
  attributes to win: speed / empathy / breadth / cost)_
- **Surge plan for P99 events:** _(overflow tier? BPO? on-call?
  documented degradation?)_

---

## Tool Inputs

### Input JSON for `capacity_modeler.py`

```json
{
  "team_name": "{{TEAM_NAME}}",
  "demand": {
    "tickets_per_day_p50": {{P50_TICKETS_PER_DAY}},
    "tickets_per_day_p90": {{P90_TICKETS_PER_DAY}},
    "tickets_per_day_p99": {{P99_TICKETS_PER_DAY}}
  },
  "sla_target_minutes": {{SLA_MINUTES}},
  "current_fte": {{CURRENT_FTE}},
  "avg_handle_time_minutes": {{AHT_MINUTES}},
  "shrinkage_pct": {{SHRINKAGE_PCT}},
  "working_hours_per_day": {{WORKING_HOURS_PER_DAY}}
}
```

Run:

```bash
python3 scripts/capacity_modeler.py --input my_brief.json --profile support
```

### Input JSON for `utilization_analyzer.py`

```json
{
  "team_members": [
    {
      "name": "<name>",
      "role": "<role>",
      "utilization_pct": <0-100>,
      "handles_count": <int>,
      "hours_billable": <float>,
      "hours_capacity": <float>
    }
  ]
}
```

Run:

```bash
python3 scripts/utilization_analyzer.py --input team_util.json
```

### Input JSON for `hiring_sequencer.py`

```json
{
  "team_name": "{{TEAM_NAME}}",
  "current_fte": {{CURRENT_FTE}},
  "target_fte_end_of_year": {{TARGET_EOY_FTE}},
  "ramp_time_weeks": {{RAMP_WEEKS}},
  "attrition_rate_annual_pct": {{ATTRITION_PCT}},
  "growth_assumption_qoq_pct": {{GROWTH_QOQ_PCT}},
  "hiring_constraints": {
    "max_hires_per_quarter": {{MAX_HIRES_PER_QUARTER}}
  }
}
```

Run:

```bash
python3 scripts/hiring_sequencer.py --input my_brief.json --profile support
```

---

## Output Checklist

After running all three tools, you should have:

- [ ] **Erlang-C sizing**: required FTE at 70/80/90% utilization (size to 80%)
- [ ] **Headroom %**: extra demand tolerable before SLA breaks (target >20%)
- [ ] **Risk band**: SAFE / WATCH / AT_RISK / CRITICAL
- [ ] **Team health verdict**: HEALTHY / SQUEEZED / OVERLOADED / UNBALANCED
- [ ] **Quarterly hiring plan**: ICs + managers + expected attrition per quarter
- [ ] **Manager-trigger callouts**: which quarter you add a manager
- [ ] **Warnings**: any quarter where hiring constraint blocks your plan
- [ ] **Forcing-question answers**: documented decisions on bottleneck,
  service trade-offs, surge plan, P99 strategy (see SKILL.md
  *Forcing-question library*)

## Sign-off

- **Prepared by:** ______________
- **Reviewed by (finance + HR + CS leader):** ______________
- **Decision and date:** ______________
- **Re-test trigger:** _(quarterly review date or demand-level threshold
  that forces re-run)_

## scripts/capacity_modeler.py (inlined — save as capacity_modeler.py to run)

```python
#!/usr/bin/env python3
"""capacity_modeler.py — Ops capacity sizing via Erlang-C queueing math.

Sizes an ops team (Support / CX / BizOps / Finance ops / IT ops) against
demand and an SLA target. Implements Erlang-C in pure stdlib to compute:

  * Required FTE at 70%, 80%, and 90% utilization
  * Probability of SLA breach at each utilization level
  * Capacity headroom — extra tickets/day before SLA breaks

Industry profiles tune default shrinkage and SLA conventions.

Stdlib only. No LLM calls. Deterministic. Save the JSON sample for shape.
"""
from __future__ import annotations

import argparse
import json
import math
import sys
from dataclasses import dataclass, field
from enum import Enum
from pathlib import Path
from typing import Any


# ---------------------------------------------------------------------------
# Industry profiles
# ---------------------------------------------------------------------------
PROFILES: dict[str, dict[str, float]] = {
    # shrinkage = % of paid time NOT available for productive ticket-handling
    # (training, breaks, sync, PTO accrual, ad-hoc interrupts)
    "support": {"shrinkage_pct_default": 30.0, "sla_target_minutes_default": 60.0},
    "cx": {"shrinkage_pct_default": 32.0, "sla_target_minutes_default": 30.0},
    "bizops": {"shrinkage_pct_default": 25.0, "sla_target_minutes_default": 240.0},
    "finance-ops": {"shrinkage_pct_default": 22.0, "sla_target_minutes_default": 480.0},
    "it-ops": {"shrinkage_pct_default": 28.0, "sla_target_minutes_default": 120.0},
}


class RiskBand(str, Enum):
    SAFE = "SAFE"
    WATCH = "WATCH"
    AT_RISK = "AT_RISK"
    CRITICAL = "CRITICAL"


# ---------------------------------------------------------------------------
# Erlang-C — pure stdlib implementation
# ---------------------------------------------------------------------------
def erlang_c_probability(agents: int, traffic_intensity: float) -> float:
    """Erlang-C: probability an arriving call/ticket has to wait.

    agents (N)             : number of servers
    traffic_intensity (a)  : offered load in Erlangs (lambda * AHT)
                              dimensionless; must satisfy a < N for stability.

    Returns P(wait) in [0, 1]. Returns 1.0 if system unstable (a >= N).
    """
    if agents <= 0:
        return 1.0
    if traffic_intensity <= 0:
        return 0.0
    if traffic_intensity >= agents:
        return 1.0

    # Numerator: a^N / N! * N / (N - a)
    # Denominator: sum_{k=0}^{N-1} a^k / k!  +  numerator
    # Computed in log-space to avoid overflow on big numbers.
    a = traffic_intensity
    n = agents
    # log(a^n / n!) = n*log(a) - lgamma(n+1)
    log_a_n_over_nfact = n * math.log(a) - math.lgamma(n + 1)
    numerator_term = math.exp(log_a_n_over_nfact) * (n / (n - a))

    sum_terms = 0.0
    for k in range(n):
        log_term = k * math.log(a) - math.lgamma(k + 1)
        sum_terms += math.exp(log_term)

    denom = sum_terms + numerator_term
    if denom <= 0:
        return 1.0
    return numerator_term / denom


def service_level(agents: int, traffic_intensity: float,
                  aht_seconds: float, sla_target_seconds: float) -> float:
    """P(answered within SLA target) for M/M/c queue.

    SL = 1 - P_wait * exp(-(N - a) * T / AHT)
    """
    pw = erlang_c_probability(agents, traffic_intensity)
    if agents <= traffic_intensity:
        return 0.0
    exponent = -(agents - traffic_intensity) * (sla_target_seconds / aht_seconds)
    # guard against overflow
    if exponent < -700:
        return 1.0 - pw * 0.0
    return 1.0 - pw * math.exp(exponent)


def required_agents_for_utilization(traffic_intensity: float,
                                    target_utilization: float) -> int:
    """Minimum N such that traffic_intensity / N <= target_utilization."""
    if target_utilization <= 0 or target_utilization >= 1:
        raise ValueError("target_utilization must be in (0,1)")
    n = math.ceil(traffic_intensity / target_utilization)
    return max(n, 1)


# ---------------------------------------------------------------------------
# Data model
# ---------------------------------------------------------------------------
@dataclass
class Demand:
    tickets_per_day_p50: float
    tickets_per_day_p90: float
    tickets_per_day_p99: float


@dataclass
class CapacityInput:
    team_name: str
    demand: Demand
    sla_target_minutes: float
    current_fte: float
    avg_handle_time_minutes: float
    shrinkage_pct: float
    working_hours_per_day: float = 8.0


@dataclass
class UtilizationScenario:
    target_utilization: float
    required_fte_raw: int      # before shrinkage
    required_fte_loaded: float  # after shrinkage
    p_sla_breach_p50: float
    p_sla_breach_p90: float
    p_sla_breach_p99: float
    actual_utilization_at_demand: float


@dataclass
class CapacityResult:
    team_name: str
    inputs: CapacityInput
    scenarios: list[UtilizationScenario] = field(default_factory=list)
    headroom_extra_tickets_per_day: float = 0.0
    headroom_pct: float = 0.0
    risk_band: RiskBand = RiskBand.SAFE
    recommendation: str = ""
    notes: list[str] = field(default_factory=list)


# ---------------------------------------------------------------------------
# Modeling
# ---------------------------------------------------------------------------
def model_capacity(inp: CapacityInput) -> CapacityResult:
    aht_sec = inp.avg_handle_time_minutes * 60.0
    sla_sec = inp.sla_target_minutes * 60.0

    seconds_per_day_per_fte = inp.working_hours_per_day * 3600.0
    productive_fraction = max(0.0, 1.0 - inp.shrinkage_pct / 100.0)

    def traffic_for(volume_per_day: float) -> float:
        # Erlang offered load (a) = arrival_rate * AHT, in consistent time units.
        # Per-day arrival rate normalized to per-second:
        arrival_per_sec = volume_per_day / seconds_per_day_per_fte
        return arrival_per_sec * aht_sec

    a_p50 = traffic_for(inp.demand.tickets_per_day_p50)
    a_p90 = traffic_for(inp.demand.tickets_per_day_p90)
    a_p99 = traffic_for(inp.demand.tickets_per_day_p99)

    scenarios: list[UtilizationScenario] = []
    for util in (0.70, 0.80, 0.90):
        # Sizing is done against P90 demand by convention (Cleveland).
        n_raw = required_agents_for_utilization(a_p90, util)
        # Loaded headcount accounts for shrinkage: each "agent slot" needs
        # 1 / productive_fraction headcount to staff it.
        n_loaded = n_raw / productive_fraction if productive_fraction > 0 else float("inf")

        sl_p50 = service_level(n_raw, a_p50, aht_sec, sla_sec)
        sl_p90 = service_level(n_raw, a_p90, aht_sec, sla_sec)
        sl_p99 = service_level(n_raw, a_p99, aht_sec, sla_sec)

        scenarios.append(UtilizationScenario(
            target_utilization=util,
            required_fte_raw=n_raw,
            required_fte_loaded=round(n_loaded, 2),
            p_sla_breach_p50=round(1.0 - sl_p50, 4),
            p_sla_breach_p90=round(1.0 - sl_p90, 4),
            p_sla_breach_p99=round(1.0 - sl_p99, 4),
            actual_utilization_at_demand=round(a_p90 / n_raw, 4) if n_raw > 0 else 1.0,
        ))

    # Headroom: with current_fte (loaded), how many extra tickets/day before
    # P(SLA breach) at P90 crosses 10%?
    current_productive_fte = max(1, int(round(inp.current_fte * productive_fraction)))
    headroom_volume = inp.demand.tickets_per_day_p90
    step = max(1.0, inp.demand.tickets_per_day_p90 * 0.02)
    while headroom_volume < inp.demand.tickets_per_day_p90 * 5:
        a = traffic_for(headroom_volume)
        if a >= current_productive_fte:
            break
        sl = service_level(current_productive_fte, a, aht_sec, sla_sec)
        if (1.0 - sl) > 0.10:
            break
        headroom_volume += step
    headroom_extra = max(0.0, headroom_volume - inp.demand.tickets_per_day_p90)
    headroom_pct = (headroom_extra / inp.demand.tickets_per_day_p90 * 100.0
                    if inp.demand.tickets_per_day_p90 > 0 else 0.0)

    # Risk band — pick from 80%-utilization scenario (canonical sizing point)
    s80 = next(s for s in scenarios if s.target_utilization == 0.80)
    if inp.current_fte >= s80.required_fte_loaded and headroom_pct >= 20:
        band = RiskBand.SAFE
        rec = (f"Sized correctly at {inp.current_fte} FTE for P90 demand at 80% "
               f"utilization. Headroom is healthy ({headroom_pct:.0f}%).")
    elif inp.current_fte >= s80.required_fte_loaded:
        band = RiskBand.WATCH
        rec = (f"Headcount adequate ({inp.current_fte} FTE vs. "
               f"{s80.required_fte_loaded} required) but headroom thin "
               f"({headroom_pct:.0f}%). Re-test in 30 days.")
    elif inp.current_fte >= s80.required_fte_loaded * 0.85:
        band = RiskBand.AT_RISK
        rec = (f"Understaffed for P90 demand: have {inp.current_fte}, need "
               f"{s80.required_fte_loaded} at 80% utilization. Expect SLA "
               f"misses at P90 surges. Hire {math.ceil(s80.required_fte_loaded - inp.current_fte)} FTE.")
    else:
        band = RiskBand.CRITICAL
        rec = (f"Critically understaffed: have {inp.current_fte}, need "
               f"{s80.required_fte_loaded}. Throughput collapse risk per "
               f"queueing theory at sustained >85% utilization. Escalate.")

    notes: list[str] = []
    if s80.actual_utilization_at_demand > 0.85:
        notes.append(
            "WARNING: Sizing point pushes >85% utilization. Reinertsen's "
            "principle 7: throughput collapses non-linearly past 80%."
        )
    if inp.shrinkage_pct < 15:
        notes.append("Shrinkage <15% likely understates non-productive time.")
    if inp.shrinkage_pct > 40:
        notes.append("Shrinkage >40% — verify against actual time-on-task data.")

    return CapacityResult(
        team_name=inp.team_name,
        inputs=inp,
        scenarios=scenarios,
        headroom_extra_tickets_per_day=round(headroom_extra, 1),
        headroom_pct=round(headroom_pct, 1),
        risk_band=band,
        recommendation=rec,
        notes=notes,
    )


# ---------------------------------------------------------------------------
# Rendering
# ---------------------------------------------------------------------------
def to_markdown(result: CapacityResult) -> str:
    inp = result.inputs
    lines = [
        f"# Capacity Model — {result.team_name}",
        "",
        f"**Risk band:** {result.risk_band.value}",
        "",
        f"**Recommendation:** {result.recommendation}",
        "",
        "## Inputs",
        f"- Current FTE: {inp.current_fte}",
        f"- AHT: {inp.avg_handle_time_minutes} min",
        f"- SLA target: {inp.sla_target_minutes} min",
        f"- Shrinkage: {inp.shrinkage_pct}%",
        f"- Working hours / day: {inp.working_hours_per_day}",
        f"- Demand P50 / P90 / P99: {inp.demand.tickets_per_day_p50} / "
        f"{inp.demand.tickets_per_day_p90} / {inp.demand.tickets_per_day_p99} tickets/day",
        "",
        "## Sizing Scenarios (Erlang-C, sized to P90 demand)",
        "",
        "| Target Util | Raw FTE | Loaded FTE (post-shrinkage) | P(SLA breach @ P50) | P(SLA breach @ P90) | P(SLA breach @ P99) |",
        "|---|---|---|---|---|---|",
    ]
    for s in result.scenarios:
        lines.append(
            f"| {int(s.target_utilization*100)}% | {s.required_fte_raw} | "
            f"{s.required_fte_loaded} | {s.p_sla_breach_p50*100:.1f}% | "
            f"{s.p_sla_breach_p90*100:.1f}% | {s.p_sla_breach_p99*100:.1f}% |"
        )
    lines.extend([
        "",
        "## Headroom",
        f"- Extra tickets/day before SLA breaks: {result.headroom_extra_tickets_per_day}",
        f"- Headroom %: {result.headroom_pct:.1f}%",
        "",
    ])
    if result.notes:
        lines.append("## Notes")
        for n in result.notes:
            lines.append(f"- {n}")
        lines.append("")
    lines.append("## Canon")
    lines.append("- Erlang (1909), Little (1961), Cleveland *Call Center Mgmt on Fast Forward*, Reinertsen *Principles of Product Development Flow*.")
    return "\n".join(lines)


def to_dict(result: CapacityResult) -> dict[str, Any]:
    return {
        "team_name": result.team_name,
        "risk_band": result.risk_band.value,
        "recommendation": result.recommendation,
        "headroom_extra_tickets_per_day": result.headroom_extra_tickets_per_day,
        "headroom_pct": result.headroom_pct,
        "scenarios": [
            {
                "target_utilization": s.target_utilization,
                "required_fte_raw": s.required_fte_raw,
                "required_fte_loaded": s.required_fte_loaded,
                "p_sla_breach_p50": s.p_sla_breach_p50,
                "p_sla_breach_p90": s.p_sla_breach_p90,
                "p_sla_breach_p99": s.p_sla_breach_p99,
                "actual_utilization_at_demand": s.actual_utilization_at_demand,
            }
            for s in result.scenarios
        ],
        "notes": result.notes,
        "inputs": {
            "current_fte": result.inputs.current_fte,
            "avg_handle_time_minutes": result.inputs.avg_handle_time_minutes,
            "sla_target_minutes": result.inputs.sla_target_minutes,
            "shrinkage_pct": result.inputs.shrinkage_pct,
            "working_hours_per_day": result.inputs.working_hours_per_day,
            "demand": {
                "tickets_per_day_p50": result.inputs.demand.tickets_per_day_p50,
                "tickets_per_day_p90": result.inputs.demand.tickets_per_day_p90,
                "tickets_per_day_p99": result.inputs.demand.tickets_per_day_p99,
            },
        },
    }


# ---------------------------------------------------------------------------
# Sample + parsing
# ---------------------------------------------------------------------------
SAMPLE_INPUT: dict[str, Any] = {
    "team_name": "Tier-1 Support",
    "demand": {
        "tickets_per_day_p50": 320,
        "tickets_per_day_p90": 480,
        "tickets_per_day_p99": 720,
    },
    "sla_target_minutes": 60,
    "current_fte": 12,
    "avg_handle_time_minutes": 18,
    "shrinkage_pct": 30,
    "working_hours_per_day": 8,
}


def parse_input(raw: dict[str, Any], profile: str | None) -> CapacityInput:
    prof = PROFILES.get(profile or "", {})
    shrinkage = raw.get("shrinkage_pct", prof.get("shrinkage_pct_default", 30.0))
    sla = raw.get("sla_target_minutes",
                  prof.get("sla_target_minutes_default", 60.0))
    d = raw["demand"]
    return CapacityInput(
        team_name=raw["team_name"],
        demand=Demand(
            tickets_per_day_p50=float(d["tickets_per_day_p50"]),
            tickets_per_day_p90=float(d["tickets_per_day_p90"]),
            tickets_per_day_p99=float(d["tickets_per_day_p99"]),
        ),
        sla_target_minutes=float(sla),
        current_fte=float(raw["current_fte"]),
        avg_handle_time_minutes=float(raw["avg_handle_time_minutes"]),
        shrinkage_pct=float(shrinkage),
        working_hours_per_day=float(raw.get("working_hours_per_day", 8.0)),
    )


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(
        description="Erlang-C ops capacity sizer (stdlib only).",
    )
    p.add_argument("--input", type=Path, help="Path to JSON input file.")
    p.add_argument(
        "--profile",
        choices=list(PROFILES.keys()),
        default=None,
        help="Industry profile (defaults for shrinkage + SLA).",
    )
    p.add_argument(
        "--output",
        choices=["markdown", "json"],
        default="markdown",
        help="Output format.",
    )
    p.add_argument(
        "--sample",
        action="store_true",
        help="Run on built-in sample input and print result.",
    )
    args = p.parse_args(argv)

    if args.sample:
        raw = SAMPLE_INPUT
    elif args.input:
        raw = json.loads(args.input.read_text())
    else:
        p.error("Provide --input or --sample.")
        return 2

    try:
        inp = parse_input(raw, args.profile)
    except (KeyError, ValueError) as e:
        print(f"ERROR parsing input: {e}", file=sys.stderr)
        return 2

    result = model_capacity(inp)

    if args.output == "json":
        print(json.dumps(to_dict(result), indent=2))
    else:
        print(to_markdown(result))
    return 0


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/hiring_sequencer.py (inlined — save as hiring_sequencer.py to run)

```python
#!/usr/bin/env python3
"""hiring_sequencer.py — 12-month quarterly hiring plan for ops teams.

Accounts for:
  * Ramp time (productive ~50% for ramp_time_weeks, then 100%)
  * Annual attrition (compounded weekly across the year)
  * Quarter-over-quarter demand growth
  * Hiring constraints (max hires / quarter)
  * Manager-trigger: when span of control crosses 7-8 ICs, schedule manager hire

Stdlib only.
"""
from __future__ import annotations

import argparse
import json
import math
import sys
from dataclasses import dataclass, field
from enum import Enum
from pathlib import Path
from typing import Any


# Industry profiles — typical ramp + attrition
PROFILES: dict[str, dict[str, float]] = {
    "support":    {"ramp_time_weeks": 8.0,  "attrition_rate_annual_pct": 30.0},
    "cx":         {"ramp_time_weeks": 10.0, "attrition_rate_annual_pct": 28.0},
    "bizops":     {"ramp_time_weeks": 12.0, "attrition_rate_annual_pct": 18.0},
    "finance-ops":{"ramp_time_weeks": 14.0, "attrition_rate_annual_pct": 15.0},
    "it-ops":     {"ramp_time_weeks": 10.0, "attrition_rate_annual_pct": 20.0},
}

SPAN_OF_CONTROL_MAX = 7  # ICs per manager threshold (Fournier)


class Quarter(str, Enum):
    Q1 = "Q1"
    Q2 = "Q2"
    Q3 = "Q3"
    Q4 = "Q4"


@dataclass
class HiringInput:
    team_name: str
    current_fte: int
    target_fte_end_of_year: int
    ramp_time_weeks: float
    attrition_rate_annual_pct: float
    growth_assumption_qoq_pct: float
    max_hires_per_quarter: int


@dataclass
class QuarterPlan:
    quarter: Quarter
    ic_hires: int
    manager_hires: int
    expected_attrition: int
    productive_fte_end_of_quarter: float
    headcount_end_of_quarter: int
    span_of_control: float
    notes: list[str] = field(default_factory=list)


@dataclass
class HiringResult:
    team_name: str
    inputs: HiringInput
    quarters: list[QuarterPlan]
    total_ic_hires: int
    total_manager_hires: int
    total_attrition: int
    headline: str
    warnings: list[str] = field(default_factory=list)


def _productivity_factor(weeks_since_hire: float, ramp_weeks: float) -> float:
    """Linear ramp 50% → 100% over ramp_weeks (Larson)."""
    if weeks_since_hire >= ramp_weeks:
        return 1.0
    if weeks_since_hire <= 0:
        return 0.5
    return 0.5 + 0.5 * (weeks_since_hire / ramp_weeks)


def sequence(inp: HiringInput) -> HiringResult:
    # Demand-side ratchet: target adjusted up by QoQ growth (compounded)
    growth_factor_eoy = (1.0 + inp.growth_assumption_qoq_pct / 100.0) ** 4
    adjusted_target = int(math.ceil(inp.target_fte_end_of_year * growth_factor_eoy))

    # Per-quarter attrition probability — split annual rate across 4 quarters
    q_attrition_rate = 1.0 - (1.0 - inp.attrition_rate_annual_pct / 100.0) ** 0.25

    # Total gap to close: target + replacement hires over the year
    expected_total_attrition = int(math.ceil(
        inp.current_fte * (inp.attrition_rate_annual_pct / 100.0)
    ))
    raw_gap = adjusted_target - inp.current_fte + expected_total_attrition
    total_hires_needed = max(0, raw_gap)

    # Distribute hires front-loaded but capped
    quarters: list[QuarterPlan] = []
    headcount = inp.current_fte
    remaining = total_hires_needed
    cumulative_managers = max(1, math.ceil(inp.current_fte / SPAN_OF_CONTROL_MAX))
    cumulative_ic_hires = 0
    cumulative_manager_hires = 0
    cumulative_attrition = 0
    warnings: list[str] = []

    # Pre-emptive front-load: aim higher in early quarters so ramp completes by EOY
    # Allocation weights Q1>Q2>Q3>Q4 since later hires miss ramp window.
    weights = [0.35, 0.30, 0.20, 0.15]

    for i, qname in enumerate(Quarter):
        ideal_q_hires = math.ceil(total_hires_needed * weights[i])
        q_hires = min(ideal_q_hires, inp.max_hires_per_quarter, remaining)
        if q_hires < ideal_q_hires:
            warnings.append(
                f"{qname.value}: wanted {ideal_q_hires} hires but constrained "
                f"to {q_hires} by max_hires_per_quarter."
            )

        # Attrition realized this quarter
        q_attrition = int(round(headcount * q_attrition_rate))
        cumulative_attrition += q_attrition

        # New headcount after hires + attrition
        new_headcount = headcount + q_hires - q_attrition

        # Manager trigger check — if ICs / managers > threshold, add a manager hire
        # (counted within the ic_hires bucket reallocated as manager)
        ic_count_eoq = new_headcount - cumulative_managers
        span = ic_count_eoq / max(cumulative_managers, 1)
        notes: list[str] = []
        manager_hires_this_q = 0
        if span > SPAN_OF_CONTROL_MAX and q_hires > 0:
            manager_hires_this_q = 1
            q_hires -= 1
            cumulative_managers += 1
            notes.append(
                f"Manager trigger fired: span was {span:.1f} ICs/manager > "
                f"{SPAN_OF_CONTROL_MAX}. Reallocated 1 IC hire to manager hire."
            )
            # Recompute span after manager hire
            ic_count_eoq = new_headcount - cumulative_managers
            span = ic_count_eoq / max(cumulative_managers, 1)

        cumulative_ic_hires += q_hires
        cumulative_manager_hires += manager_hires_this_q
        remaining -= (q_hires + manager_hires_this_q)

        # Productive FTE = full-time members + ramp-fraction for in-quarter hires
        # in-quarter hires are halfway through ramp on average at EOQ → ~halfway up the ramp curve
        avg_weeks_for_q_hires = 6.5  # quarter midpoint (13 weeks / 2)
        ramp_fraction = _productivity_factor(avg_weeks_for_q_hires, inp.ramp_time_weeks)
        productive_fte = (headcount - q_attrition) + (q_hires + manager_hires_this_q) * ramp_fraction

        if productive_fte < adjusted_target * 0.85 and i == 3:
            warnings.append(
                f"EOY productive FTE ({productive_fte:.1f}) below 85% of adjusted "
                f"target ({adjusted_target}) — ramp will extend into next year."
            )

        quarters.append(QuarterPlan(
            quarter=qname,
            ic_hires=q_hires,
            manager_hires=manager_hires_this_q,
            expected_attrition=q_attrition,
            productive_fte_end_of_quarter=round(productive_fte, 1),
            headcount_end_of_quarter=new_headcount,
            span_of_control=round(span, 2),
            notes=notes,
        ))

        headcount = new_headcount

    headline = (
        f"Hire {cumulative_ic_hires} ICs + {cumulative_manager_hires} managers "
        f"across 4 quarters. End-of-year nominal headcount: {headcount} "
        f"(adjusted target: {adjusted_target}). Expect ~{cumulative_attrition} "
        f"attrition over the year."
    )

    return HiringResult(
        team_name=inp.team_name,
        inputs=inp,
        quarters=quarters,
        total_ic_hires=cumulative_ic_hires,
        total_manager_hires=cumulative_manager_hires,
        total_attrition=cumulative_attrition,
        headline=headline,
        warnings=warnings,
    )


def to_markdown(r: HiringResult) -> str:
    lines = [
        f"# Hiring Plan — {r.team_name}",
        "",
        f"**Headline:** {r.headline}",
        "",
        "## Assumptions",
        f"- Current FTE: {r.inputs.current_fte}",
        f"- Target EOY FTE (nominal): {r.inputs.target_fte_end_of_year}",
        f"- Ramp time: {r.inputs.ramp_time_weeks} weeks",
        f"- Annual attrition: {r.inputs.attrition_rate_annual_pct}%",
        f"- QoQ growth: {r.inputs.growth_assumption_qoq_pct}%",
        f"- Max hires per quarter: {r.inputs.max_hires_per_quarter}",
        "",
        "## Quarterly Plan",
        "",
        "| Quarter | IC Hires | Manager Hires | Attrition | Headcount EOQ | Productive FTE EOQ | Span of Control |",
        "|---|---|---|---|---|---|---|",
    ]
    for q in r.quarters:
        lines.append(
            f"| {q.quarter.value} | {q.ic_hires} | {q.manager_hires} | "
            f"{q.expected_attrition} | {q.headcount_end_of_quarter} | "
            f"{q.productive_fte_end_of_quarter} | {q.span_of_control} |"
        )
    lines.append("")
    notes_present = any(q.notes for q in r.quarters)
    if notes_present:
        lines.append("## Quarter Notes")
        for q in r.quarters:
            for n in q.notes:
                lines.append(f"- {q.quarter.value}: {n}")
        lines.append("")
    if r.warnings:
        lines.append("## Warnings")
        for w in r.warnings:
            lines.append(f"- {w}")
        lines.append("")
    lines.extend([
        "## Canon",
        "- Camille Fournier, *The Manager's Path* — span of control thresholds.",
        "- Will Larson, *Staff Engineer* — ramp productivity curves.",
        "- Bersin/Deloitte talent benchmarks — attrition + replacement hire ratios.",
    ])
    return "\n".join(lines)


def to_dict(r: HiringResult) -> dict[str, Any]:
    return {
        "team_name": r.team_name,
        "headline": r.headline,
        "totals": {
            "ic_hires": r.total_ic_hires,
            "manager_hires": r.total_manager_hires,
            "attrition": r.total_attrition,
        },
        "quarters": [
            {
                "quarter": q.quarter.value,
                "ic_hires": q.ic_hires,
                "manager_hires": q.manager_hires,
                "expected_attrition": q.expected_attrition,
                "productive_fte_end_of_quarter": q.productive_fte_end_of_quarter,
                "headcount_end_of_quarter": q.headcount_end_of_quarter,
                "span_of_control": q.span_of_control,
                "notes": q.notes,
            }
            for q in r.quarters
        ],
        "warnings": r.warnings,
        "inputs": {
            "current_fte": r.inputs.current_fte,
            "target_fte_end_of_year": r.inputs.target_fte_end_of_year,
            "ramp_time_weeks": r.inputs.ramp_time_weeks,
            "attrition_rate_annual_pct": r.inputs.attrition_rate_annual_pct,
            "growth_assumption_qoq_pct": r.inputs.growth_assumption_qoq_pct,
            "max_hires_per_quarter": r.inputs.max_hires_per_quarter,
        },
    }


SAMPLE_INPUT: dict[str, Any] = {
    "team_name": "Tier-1 Support",
    "current_fte": 15,
    "target_fte_end_of_year": 35,
    "ramp_time_weeks": 8,
    "attrition_rate_annual_pct": 30,
    "growth_assumption_qoq_pct": 8,
    "hiring_constraints": {"max_hires_per_quarter": 8},
}


def parse_input(raw: dict[str, Any], profile: str | None) -> HiringInput:
    prof = PROFILES.get(profile or "", {})
    ramp = raw.get("ramp_time_weeks", prof.get("ramp_time_weeks", 10.0))
    attr = raw.get(
        "attrition_rate_annual_pct",
        prof.get("attrition_rate_annual_pct", 25.0),
    )
    constraints = raw.get("hiring_constraints", {}) or {}
    return HiringInput(
        team_name=raw["team_name"],
        current_fte=int(raw["current_fte"]),
        target_fte_end_of_year=int(raw["target_fte_end_of_year"]),
        ramp_time_weeks=float(ramp),
        attrition_rate_annual_pct=float(attr),
        growth_assumption_qoq_pct=float(raw.get("growth_assumption_qoq_pct", 0.0)),
        max_hires_per_quarter=int(constraints.get("max_hires_per_quarter", 999)),
    )


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(
        description="12-month quarterly hiring sequencer with ramp + attrition.",
    )
    p.add_argument("--input", type=Path, help="Path to JSON input file.")
    p.add_argument(
        "--profile",
        choices=list(PROFILES.keys()),
        default=None,
        help="Industry profile (defaults for ramp + attrition).",
    )
    p.add_argument(
        "--output", choices=["markdown", "json"], default="markdown",
        help="Output format.",
    )
    p.add_argument("--sample", action="store_true",
                   help="Run on built-in sample input.")
    args = p.parse_args(argv)

    if args.sample:
        raw = SAMPLE_INPUT
    elif args.input:
        raw = json.loads(args.input.read_text())
    else:
        p.error("Provide --input or --sample.")
        return 2

    try:
        inp = parse_input(raw, args.profile)
    except (KeyError, ValueError) as e:
        print(f"ERROR parsing input: {e}", file=sys.stderr)
        return 2

    result = sequence(inp)
    if args.output == "json":
        print(json.dumps(to_dict(result), indent=2))
    else:
        print(to_markdown(result))
    return 0


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/utilization_analyzer.py (inlined — save as utilization_analyzer.py to run)

```python
#!/usr/bin/env python3
"""utilization_analyzer.py — per-member + team-level utilization health.

Detects:
  * RED  : sustained >85% utilization (throughput collapse risk, Reinertsen)
  * AMBER: 70-85% (acceptable but watch — Little's Law tightening)
  * GREEN: 40-70% (healthy)
  * BLUE : <40% (under-loaded or wrong skills)

Team verdict:
  HEALTHY    — most green, no reds, low variance
  SQUEEZED   — majority amber, some red
  OVERLOADED — >30% of team red
  UNBALANCED — utilization variance >30 percentage points across team

Stdlib only.
"""
from __future__ import annotations

import argparse
import json
import statistics
import sys
from dataclasses import dataclass, field
from enum import Enum
from pathlib import Path
from typing import Any


class Light(str, Enum):
    GREEN = "GREEN"
    AMBER = "AMBER"
    RED = "RED"
    BLUE = "BLUE"


class TeamVerdict(str, Enum):
    HEALTHY = "HEALTHY"
    SQUEEZED = "SQUEEZED"
    OVERLOADED = "OVERLOADED"
    UNBALANCED = "UNBALANCED"


@dataclass
class Member:
    name: str
    role: str
    utilization_pct: float
    handles_count: int
    hours_billable: float
    hours_capacity: float


@dataclass
class MemberAssessment:
    name: str
    role: str
    utilization_pct: float
    light: Light
    notes: list[str] = field(default_factory=list)


@dataclass
class TeamReport:
    verdict: TeamVerdict
    member_assessments: list[MemberAssessment]
    mean_util: float
    median_util: float
    stdev_util: float
    spread_pct_points: float
    counts: dict[str, int]
    headline: str
    recommendations: list[str]


def classify(member: Member) -> MemberAssessment:
    u = member.utilization_pct
    notes: list[str] = []
    if u >= 85:
        light = Light.RED
        notes.append("Throughput collapse risk per queueing theory (>85% sustained).")
    elif u >= 70:
        light = Light.AMBER
        notes.append("Within tolerable band but no surge capacity.")
    elif u >= 40:
        light = Light.GREEN
    else:
        light = Light.BLUE
        notes.append("Under-loaded — verify scope or reassign work.")

    # Cross-check billable vs capacity hours — if claimed utilization
    # disagrees with hours math by >10 points, flag.
    if member.hours_capacity > 0:
        computed = member.hours_billable / member.hours_capacity * 100
        if abs(computed - u) > 10:
            notes.append(
                f"Reported util ({u:.0f}%) disagrees with hours math "
                f"({computed:.0f}%). Reconcile time tracking."
            )

    return MemberAssessment(
        name=member.name,
        role=member.role,
        utilization_pct=u,
        light=light,
        notes=notes,
    )


def assess_team(members: list[Member]) -> TeamReport:
    if not members:
        raise ValueError("No team members in input.")

    assessments = [classify(m) for m in members]
    utils = [m.utilization_pct for m in members]
    mean_u = statistics.fmean(utils)
    median_u = statistics.median(utils)
    stdev_u = statistics.pstdev(utils) if len(utils) > 1 else 0.0
    spread = max(utils) - min(utils)

    counts = {
        "RED": sum(1 for a in assessments if a.light == Light.RED),
        "AMBER": sum(1 for a in assessments if a.light == Light.AMBER),
        "GREEN": sum(1 for a in assessments if a.light == Light.GREEN),
        "BLUE": sum(1 for a in assessments if a.light == Light.BLUE),
    }
    n = len(members)

    # Verdict logic — order matters
    if spread > 30:
        verdict = TeamVerdict.UNBALANCED
        headline = (f"Load spread of {spread:.0f} percentage points across team — "
                    f"some are red while others are blue.")
    elif counts["RED"] / n > 0.30:
        verdict = TeamVerdict.OVERLOADED
        headline = (f"{counts['RED']} of {n} members in RED zone. Throughput "
                    f"collapse risk.")
    elif counts["AMBER"] / n >= 0.50 or counts["RED"] >= 1:
        verdict = TeamVerdict.SQUEEZED
        headline = f"Team running hot — {counts['AMBER']} amber, {counts['RED']} red."
    else:
        verdict = TeamVerdict.HEALTHY
        headline = f"Team utilization healthy: mean {mean_u:.0f}%, spread {spread:.0f}pp."

    recs: list[str] = []
    if verdict == TeamVerdict.UNBALANCED:
        recs.append("Rebalance load — investigate whether reds need different skills, "
                    "specialization, or just more hands at their queue.")
    if verdict == TeamVerdict.OVERLOADED:
        recs.append("Stop adding scope. Hire or shed work BEFORE attempting "
                    "process improvements (Goldratt: subordinate to the constraint).")
    if verdict == TeamVerdict.SQUEEZED:
        recs.append("Plan to hire next quarter. Re-test in 30 days; squeeze tends "
                    "to become overload during seasonal peaks.")
    if counts["BLUE"] > 0:
        recs.append(f"{counts['BLUE']} member(s) under-loaded — check whether "
                    f"work is reaching them or whether scope/skill needs adjustment.")
    if not recs:
        recs.append("Maintain current sizing; revisit at next quarterly planning cycle.")

    return TeamReport(
        verdict=verdict,
        member_assessments=assessments,
        mean_util=round(mean_u, 1),
        median_util=round(median_u, 1),
        stdev_util=round(stdev_u, 1),
        spread_pct_points=round(spread, 1),
        counts=counts,
        headline=headline,
        recommendations=recs,
    )


def to_markdown(r: TeamReport) -> str:
    lines = [
        "# Utilization Analysis",
        "",
        f"**Verdict:** {r.verdict.value}",
        "",
        f"**Headline:** {r.headline}",
        "",
        "## Team Stats",
        f"- Mean utilization: {r.mean_util}%",
        f"- Median utilization: {r.median_util}%",
        f"- Stdev: {r.stdev_util}pp",
        f"- Spread (max - min): {r.spread_pct_points}pp",
        f"- Counts: RED {r.counts['RED']} / AMBER {r.counts['AMBER']} / "
        f"GREEN {r.counts['GREEN']} / BLUE {r.counts['BLUE']}",
        "",
        "## Member Detail",
        "",
        "| Name | Role | Utilization | Light | Notes |",
        "|---|---|---|---|---|",
    ]
    for a in r.member_assessments:
        notes_str = "; ".join(a.notes) if a.notes else "—"
        lines.append(
            f"| {a.name} | {a.role} | {a.utilization_pct:.0f}% | {a.light.value} | {notes_str} |"
        )
    lines.extend(["", "## Recommendations"])
    for rec in r.recommendations:
        lines.append(f"- {rec}")
    lines.extend([
        "",
        "## Canon",
        "- Reinertsen, *Principles of Product Development Flow*, principle 7.",
        "- Little (1961), *A Proof for the Queuing Formula L = λW*.",
        "- Goldratt, *The Goal* — bottleneck subordination.",
    ])
    return "\n".join(lines)


def to_dict(r: TeamReport) -> dict[str, Any]:
    return {
        "verdict": r.verdict.value,
        "headline": r.headline,
        "stats": {
            "mean_util": r.mean_util,
            "median_util": r.median_util,
            "stdev_util": r.stdev_util,
            "spread_pct_points": r.spread_pct_points,
            "counts": r.counts,
        },
        "members": [
            {
                "name": a.name,
                "role": a.role,
                "utilization_pct": a.utilization_pct,
                "light": a.light.value,
                "notes": a.notes,
            }
            for a in r.member_assessments
        ],
        "recommendations": r.recommendations,
    }


SAMPLE_INPUT: dict[str, Any] = {
    "team_members": [
        {"name": "Alice", "role": "T1 Support", "utilization_pct": 92,
         "handles_count": 48, "hours_billable": 7.4, "hours_capacity": 8},
        {"name": "Bob",   "role": "T1 Support", "utilization_pct": 88,
         "handles_count": 42, "hours_billable": 7.0, "hours_capacity": 8},
        {"name": "Carol", "role": "T1 Support", "utilization_pct": 72,
         "handles_count": 36, "hours_billable": 5.8, "hours_capacity": 8},
        {"name": "Dan",   "role": "T2 Support", "utilization_pct": 65,
         "handles_count": 18, "hours_billable": 5.2, "hours_capacity": 8},
        {"name": "Eve",   "role": "T2 Support", "utilization_pct": 35,
         "handles_count": 8,  "hours_billable": 2.8, "hours_capacity": 8},
    ]
}


def parse_members(raw: dict[str, Any]) -> list[Member]:
    out: list[Member] = []
    for m in raw["team_members"]:
        out.append(Member(
            name=m["name"],
            role=m.get("role", "unspecified"),
            utilization_pct=float(m["utilization_pct"]),
            handles_count=int(m.get("handles_count", 0)),
            hours_billable=float(m.get("hours_billable", 0)),
            hours_capacity=float(m.get("hours_capacity", 0)),
        ))
    return out


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(
        description="Per-member + team-level utilization traffic-light analyzer.",
    )
    p.add_argument("--input", type=Path, help="Path to JSON input file.")
    p.add_argument(
        "--output", choices=["markdown", "json"], default="markdown",
        help="Output format.",
    )
    p.add_argument("--sample", action="store_true",
                   help="Run on built-in sample input.")
    args = p.parse_args(argv)

    if args.sample:
        raw = SAMPLE_INPUT
    elif args.input:
        raw = json.loads(args.input.read_text())
    else:
        p.error("Provide --input or --sample.")
        return 2

    try:
        members = parse_members(raw)
    except (KeyError, ValueError) as e:
        print(f"ERROR parsing input: {e}", file=sys.stderr)
        return 2

    report = assess_team(members)
    if args.output == "json":
        print(json.dumps(to_dict(report), indent=2))
    else:
        print(to_markdown(report))
    return 0


if __name__ == "__main__":
    sys.exit(main())
```
