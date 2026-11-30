---
name: process-mapper
description: "Use when documenting an end-to-end business process (procurement, onboarding, handoffs) and finding where work waits. Maps it with process_documenter.py, measures stages with cycle_time_analyzer.py and finds bottlenecks with bottleneck_detector.py."
license: MIT
metadata:
  version: 2.8.0
  author: claude-code-skills
  tags: [bizops, process, bpmn, bottleneck, cycle-time, lean, six-sigma, value-stream]
  compatible_tools: [claude-code, codex-cli, cursor, antigravity, opencode, gemini-cli]
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined further down as a section with the same name — read that section when the text says to read the file. Nothing was removed; only the file references were rewritten to point at the sections. To run a command that names an inlined file, save that section to the same relative path first.

Inlined files:
- `references/bottleneck_anti_patterns.md`
- `references/bpmn_essentials.md`
- `references/lean_six_sigma_canon.md`
- `assets/process_template.md`
- `scripts/bottleneck_detector.py`
- `scripts/cycle_time_analyzer.py`
- `scripts/process_documenter.py`

Save the scripts together in one folder before running them.

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.

- None. Every file in the upstream skill directory other than SKILL.md is inlined above.


# process-mapper

BPMN-style business process documentation, bottleneck detection, and cycle-time analysis for internal-operations leaders.

## Purpose

Internal-operations work suffers from three recurring failure modes:

1. **Implicit process** — the steps exist only in tribal knowledge, so handoffs drop and onboarding takes weeks.
2. **Invisible waiting** — most of the elapsed time on any business process is queue / wait / approval time, not actual work; teams optimize the wrong stage.
3. **Local optimization** — Goldratt's Theory of Constraints is ignored; resources are added to non-constraint stages, gaining nothing.

This skill produces a documented process map, identifies where work waits, and points the constraint out by name with deterministic logic — not LLM intuition.

## When to use

- Documenting a new business process (procurement intake, vendor onboarding, employee onboarding, incident handoff, expense reimbursement, customer onboarding, claims adjudication).
- An existing process is "too slow" but nobody can name the bottleneck.
- Cycle time is being measured but value-add ratio is not — so the team can't tell whether the process is healthy or waste-heavy.
- Cross-functional handoffs are dropping work and root cause is unclear.

## Workflow

Five-step deterministic flow:

1. **Intake.** Capture the process as a JSON file with one entry per stage: `name`, `owner`, `type` (`value-add` | `wait` | `rework`), `duration_minutes_p50`, `duration_minutes_p90`. Use the `assets/process_template.md` section below and its JSON skeleton.
2. **Map stages.** Run the `scripts/process_documenter.py` section below to produce an ASCII swim-lane diagram + a normalized JSON artifact. The swim-lane separates lanes by owner so cross-functional handoffs become visible.
3. **Measure cycle time.** Run the `scripts/cycle_time_analyzer.py` section below to compute total P50, total P90, value-add ratio (VA%), and a Little's-Law throughput estimate. Verdict: VA% > 25% = HEALTHY, 10–25% = TYPICAL, < 10% = WASTE-HEAVY.
4. **Detect bottlenecks.** Run the `scripts/bottleneck_detector.py` section below with the appropriate `--profile` (saas / services / manufacturing / healthcare). Output is a ranked list with severity (CRITICAL / HIGH / MEDIUM), root-cause hypothesis, and one recommended action per finding.
5. **Recommend.** Pair the bottleneck list with the cycle-time verdict; recommend a single constraint-focused intervention per Goldratt's "subordinate everything to the constraint" rule. Don't recommend optimization of a non-constraint stage.

## Scripts

**the `scripts/process_documenter.py` section below** — Reads a process JSON, validates it, and emits a text-based BPMN-style swim-lane diagram in Markdown (lanes by owner, stages annotated with type + duration). Also outputs a normalized JSON artifact for downstream tools. Stdlib only. `--sample` prints a 6-stage procurement-intake example.

**the `scripts/bottleneck_detector.py` section below** — Applies three deterministic detection rules: (a) stage P50 > 2× mean of value-add stages, (b) wait-state % > 40% of total cycle, (c) rework % > 15%. Thresholds adjust by `--profile` because SaaS, services, manufacturing, and healthcare have different "normal" wait ratios. Output is a ranked list with severity, hypothesis, action.

**the `scripts/cycle_time_analyzer.py` section below** — Computes total P50 and P90 cycle time, value-add ratio (VA%), wait %, rework %, and a Little's-Law throughput estimate (WIP / cycle time). Per Lean canon: VA% > 25% = HEALTHY, 10–25% = TYPICAL (most non-manufacturing processes land here), < 10% = WASTE-HEAVY.

## Quick example

```bash
# Renders a BPMN-style swim-lane diagram + normalized JSON for the built-in 6-stage procurement-intake example
cd business-operations/skills/process-mapper && python3 the `scripts/process_documenter.py` section below --sample
```

## References

- the `references/lean_six_sigma_canon.md` section below — TIMWOOD wastes, value-stream mapping, Theory of Constraints, Kanban WIP, Little's Law. Cites Womack & Jones, Rother & Shook, Goldratt, Ohno, Liker, Pyzdek, Anderson.
- the `references/bpmn_essentials.md` section below — Pools, lanes, gateways, events, message flows, common notation mistakes. Cites the OMG BPMN 2.0 spec, Silver, Allweyer, Freund/Rücker, OASIS, ISO/IEC 19510:2013.
- the `references/bottleneck_anti_patterns.md` section below — Seven specific anti-patterns drawn from Goldratt, Kim et al., Spear, DORA, Deming, and process-mining research.

## Assumptions

1. The user can provide stage-level cycle-time data (even rough P50 / P90 estimates). If they cannot, the first step is to instrument the process — not to map it.
2. "Process" here means a repeatable business workflow with discrete stages, not a one-off project.
3. The user has authority to act on bottlenecks (or can route findings to someone who does). Without that, the output is academic.
4. Stage `type` is honest: a "value-add" stage labeled as such by the user really does change the work product from the customer's perspective. Mis-labelling waiting as value-add is the most common data-quality failure.

## Anti-patterns

- **Mapping every process at once.** Pick one. Goldratt: the constraint is a single point.
- **Optimizing the non-constraint.** If stage 4 is the bottleneck, speeding up stage 2 just builds inventory in front of stage 4. Subordinate everything to the constraint.
- **Mistaking total cycle time for processing time.** They are almost never the same; VA% reveals the gap.
- **Adding people to a wait-bound process.** Wait time is not solved by more headcount; it's solved by removing the handoff or batch.
- **Treating rework as a separate problem.** Rework loops belong in the process map. Hiding them understates true cycle time.

## Distinct from

- **business-growth skills** — external sales motion, lead-funnel conversion, customer-success retention. Process-mapper is *internal* operations.
- **engineering/slo-architect** — system-reliability SLOs / error budgets / burn-rate alerts. Process-mapper is *business-process* cycle time, not system uptime.
- **c-level-advisor (COO / CEO)** — strategic prioritization of which processes to fix. Process-mapper is the tactical instrument used after that prioritization decision.
- **project-management skills** — Jira / Confluence ticket workflow tooling. Process-mapper is process *design*, not ticket *tracking*.

## Forcing-question library (Matt Pocock grill discipline)

Before invoking the tools, the orchestrator (or `/cs-grill-bizops`) walks the user through these questions **one at a time, with a recommended answer + canon citation**. Never bundled.

1. **"Do you have measured cycle times for the top-3 longest stages, or only estimates?"**
   Recommended: insist on measured data.
   Canon: Goldratt 1984 (*The Goal*) — optimizing estimated bottlenecks reliably attacks the wrong constraint.

2. **"Are you mapping the *current* process (as-is) or the *intended* process (to-be)?"**
   Recommended: map as-is first. To-be after bottleneck is identified.
   Canon: Rother & Shook 1999 (*Learning to See*) — value-stream mapping starts with the current state, always.

3. **"Where do handoffs occur between teams, and how long does each handoff wait?"**
   Recommended: log every handoff with median wait time.
   Canon: Reinertsen 2009 (*Principles of Product Development Flow*) — wait time at handoffs is the largest invisible cost.

4. **"What's your batch size at each stage?"**
   Recommended: drive batch size toward 1 wherever possible.
   Canon: Anderson 2010 (*Kanban*) — batch size correlates 1:1 with cycle time variance.

5. **"What's the rework rate per stage?"**
   Recommended: surface it explicitly; rework loops belong in the map.
   Canon: Pyzdek (*Six Sigma Handbook*) — hidden rework drives 30-50% of total cycle time in service processes.

Walk depth-first. Don't open question 4 before 1-3 are answered. After all 5 are locked, invoke the `scripts/process_documenter.py` section below → the `scripts/bottleneck_detector.py` section below → the `scripts/cycle_time_analyzer.py` section below in sequence.

## references/bottleneck_anti_patterns.md (inlined)

# Bottleneck Anti-Patterns

Seven plus specific anti-patterns that recur in business-process improvement
work. Each is sourced to primary literature, and each has a corresponding
detection or recommendation in the skill's tools.

## Sources

1. **Goldratt, E. M. (1984). _The Goal._** North River Press. — Theory of Constraints.
2. **Kim, G., Behr, K. & Spafford, G. (2013). _The Phoenix Project: A Novel About IT, DevOps, and Helping Your Business Win._** IT Revolution Press. — TOC applied to IT operations.
3. **Spear, S. J. (2009). _The High-Velocity Edge._** McGraw-Hill. — Toyota-derived discipline for complex operations; explicit treatment of why local optimization fails.
4. **Forsgren, N., Humble, J. & Kim, G. (2018). _Accelerate: The Science of Lean Software and DevOps._** IT Revolution. — DORA research; empirical link between flow metrics and outcomes.
5. **Deming, W. E. (1986). _Out of the Crisis._** MIT Press. — System-of-profound-knowledge framework; root-cause discipline.
6. **van der Aalst, W. M. P. (2016). _Process Mining: Data Science in Action,_ 2nd ed.** Springer. — Empirical methodology for discovering actual process behavior vs. documented behavior.
7. **Reinertsen, D. G. (2009). _The Principles of Product Development Flow._** Celeritas Publishing. — Queueing theory and cost of delay.
8. **Forrester Research. (Multiple years.) _Process Mining: Vendor and Market Analyses._** — Industry research on process-mining adoption and the gap between modeled and actual process.

---

## AP-1. Optimizing the non-constraint

**Source:** Goldratt (1984), Kim et al. (2013).

A team identifies that stage 2 of a process is "slow" (relative to other
non-constraint stages) and optimizes it. The actual constraint is stage 4.
Result: throughput is unchanged; inventory grows in front of stage 4.

**Detection:** Compare every stage's P50 to the value-add mean (Rule R1) but
weight the recommendation by impact on total cycle. The skill's
`bottleneck_detector.py` ranks by impact_minutes_p50 specifically to direct
attention to the binding constraint.

**Counter-pattern:** Always solve the longest wait or longest stage first;
ignore "quick wins" elsewhere until the constraint moves.

---

## AP-2. Adding resources before identifying the constraint

**Source:** Goldratt (1984), Reinertsen (2009).

Symptom: "We need to hire more procurement analysts." Reality: the analysts
are not the constraint; manager approval queues are. Adding analysts increases
WIP, lengthens cycle time (per Little's Law), and makes the queue worse.

**Detection:** Rule R2 (wait-share > 40%) catches the case where the wait —
not capacity — dominates.

**Counter-pattern:** First check whether wait time exceeds value-add time. If
it does, no amount of new staffing will help. Remove the handoff, parallelize
the approval, or apply WIP limits.

---

## AP-3. Mistaking wait time for processing time

**Source:** Rother & Shook (1999), Deming (1986).

A team reports that "manager approval takes two days." On inspection, the
manager spends 10 minutes reviewing each request; the rest is queue time.
Process time is 10 minutes; lead time is two days. Treating them as the same
hides the real problem.

**Detection:** The skill's stage `type` field separates `value-add` from
`wait`. The value-add ratio (VA%) in `cycle_time_analyzer.py` quantifies the
gap.

**Counter-pattern:** Force stages to declare their type honestly. Any stage
where the worker is not actively engaged is a wait stage, regardless of who
"owns" it.

---

## AP-4. Inspection-as-quality

**Source:** Pyzdek (Six Sigma Handbook), Deming (1986), Spear (2009).

Defects keep escaping, so the team adds a final QA review. The defects don't
go down (the upstream stages haven't changed) — but cycle time goes up because
of the new stage. Worse, the QA reviewer is now blamed for misses.

**Detection:** Rule R3 (rework share > 15%) with the hypothesis "defects
escape upstream stages."

**Counter-pattern:** Find the earliest stage that could detect the defect; add
the check there (poka-yoke). Stop the line on detection; don't queue defects
for downstream rework.

---

## AP-5. Optimizing the documented process, not the actual one

**Source:** van der Aalst (2016), Forrester process-mining reports.

The team documents the "official" process and optimizes it. Process-mining
tools then reveal that 60% of cases skip stages, loop back, or take undocumented
routes. The optimization had no effect because it targeted a fiction.

**Detection:** The skill cannot detect this from the input JSON alone — it
relies on the user to report actual stage durations from real cases, not
target durations. The "Assumptions" section in SKILL.md surfaces this
explicitly.

**Counter-pattern:** Use ticket-system data, time-stamps, or event logs to
ground stage durations in actual cases. If the data isn't available, the
first step is instrumentation, not mapping.

---

## AP-6. Batched approvals as the default

**Source:** Reinertsen (2009), Anderson (Kanban, 2010).

Approvers batch requests: "I'll review everyone's POs on Friday afternoon."
This adds half the batch interval (typically 3–4 days) to the average wait
time of every request, with no quality benefit.

**Detection:** Wait stages with P50 durations measured in days (hundreds of
minutes) are almost always batched. The skill flags them via R1 and R2.

**Counter-pattern:** Move to continuous-flow approval. If continuous is
infeasible (e.g., a committee that meets weekly), at least shrink the batch
interval or move approval to a lower level where it can run continuously.

---

## AP-7. Local efficiency metrics

**Source:** Goldratt (1984), Deming (1986), Spear (2009).

Each stage is measured on its own efficiency (e.g., "manager handles 95% of
requests within SLA"). The system as a whole is not measured. Each role
optimizes locally, pushing work as fast as possible to the next queue —
which is exactly where it stalls.

**Detection:** The skill's verdict is always at the **process** level (VA%,
total cycle time), never at the stage level. The `bottleneck_detector.py`
recommendation text explicitly invokes Goldratt's "subordinate everything to
the constraint."

**Counter-pattern:** Measure throughput and total cycle time at the process
level. Stage-level metrics are diagnostic, not goal-setting.

---

## AP-8. Skipping the value-stream map and going straight to automation

**Source:** Kim et al. (2013), Forrester process-mining research.

A team buys an RPA / workflow automation tool, then automates the existing
broken process. Result: the bad process now runs faster, with the same wait
queues and same rework rate. Goldratt's term for this is "automating the
mess."

**Detection:** Outside the skill's automated detection; surfaced in
SKILL.md's "Anti-patterns" list.

**Counter-pattern:** Map the value stream first. Eliminate wait and rework
stages. Then — and only then — consider automating what remains.

---

## AP-9. Treating cycle time as fixed

**Source:** Forsgren, Humble & Kim (2018, _Accelerate_).

A team reports cycle time as a single number ("it takes 5 days"). Real cycle
times are distributions, often log-normal, with heavy P90 / P99 tails. A 5-day
P50 with a 30-day P90 is a wildly different process than a 5-day P50 with a
6-day P90; the first is unpredictable, the second is reliable.

**Detection:** The skill captures both P50 and P90 per stage and reports
both totals. A large P90 / P50 ratio in `cycle_time_analyzer.py` is a flag
for high variability even when total cycle time looks acceptable.

**Counter-pattern:** Always quote P50 and P90 (or P50 and P95). DORA's
_Accelerate_ research finds that lead-time **variability** correlates with
business outcomes as strongly as median lead time.

## references/bpmn_essentials.md (inlined)

# BPMN Essentials for Business-Process Documentation

A practical reference on BPMN (Business Process Model and Notation) for
process-mapper users. The skill emits text-based swim-lane diagrams that
approximate the BPMN structure without requiring users to install Visio,
Lucidchart, or Camunda. This file explains the canon those diagrams reflect.

## Sources

1. **Object Management Group. (2011). _Business Process Model and Notation (BPMN), Version 2.0._** OMG Document Number formal/2011-01-03. — The normative specification.
2. **Silver, B. (2011). _BPMN Method and Style,_ 2nd ed.** Cody-Cassidy Press. — The canonical practitioner book; defines the "method and style" rules now widely treated as informal BPMN convention.
3. **Allweyer, T. (2010). _BPMN 2.0: Introduction to the Standard for Business Process Modeling._** Books on Demand. — Approachable academic introduction.
4. **Freund, J. & Rücker, B. (2019). _Real-Life BPMN,_ 4th ed.** CreateSpace. — Practical patterns from the Camunda team.
5. **OASIS. (2010). _Web Services Business Process Execution Language (WS-BPEL), Version 2.0._** — Related execution standard; clarifies the interplay between BPMN modeling and BPEL execution.
6. **ISO/IEC 19510:2013. _Information technology — Object Management Group Business Process Model and Notation._** — The international-standard version of OMG BPMN 2.0.
7. **Recker, J. (2010). "Opportunities and constraints: the current struggle with BPMN." _Business Process Management Journal,_ 16(1), 181–201.** — Peer-reviewed analysis of BPMN adoption pain points; sources the "common notation mistakes" list below.
8. **Dumas, M., La Rosa, M., Mendling, J. & Reijers, H. A. (2018). _Fundamentals of Business Process Management,_ 2nd ed.** Springer. — Textbook covering BPMN within the broader BPM lifecycle.

---

## Core BPMN elements

BPMN has hundreds of symbols. In practice, ~80% of useful diagrams use only
~10 of them. The skill's swim-lane output uses precisely these.

### Flow objects

- **Activity (task)** — a unit of work done by one role. Rectangle with rounded
  corners. In the skill's swim-lane: this is a `value-add` or `rework` stage.
- **Event** — something that happens (start, intermediate, end). Circles. The
  skill represents start/end implicitly as the first and last stage.
- **Gateway** — branching / merging point. Diamond. Common types:
  - **Exclusive (XOR)** — one path taken.
  - **Parallel (AND)** — all paths taken.
  - **Inclusive (OR)** — one or more paths taken based on data.

### Connecting objects

- **Sequence flow** — solid arrow inside one pool. The skill renders these as
  `->` between stages in the lane.
- **Message flow** — dashed arrow across pool boundaries. The skill's
  cross-lane handoffs (e.g., Requestor -> Manager) are message-flow-equivalents.
- **Association** — dotted line linking a data object to an activity.

### Swim lanes

- **Pool** — represents a participant (a company, a department, or a system).
  Each pool is independent; communication between pools uses message flow only.
- **Lane** — a sub-partition within a pool, usually a role or sub-team.

The skill maps one stage's `owner` field to one lane. The full diagram is a
single pool with multiple lanes — appropriate for an internal business process
where one organization controls the whole flow.

---

## Method and Style rules (Silver)

Silver's "Method and Style" is a set of practitioner conventions that make
BPMN diagrams readable. The most load-bearing rules:

1. **One start, one end** per pool. Multiple end events are allowed only if
   they represent different end-states (e.g., approved vs. rejected).
2. **Label every flow out of a gateway** with the condition (e.g., "amount >
   $10K"). An unlabeled gateway is unreadable.
3. **Sequence flow stays inside a pool.** Use message flow between pools.
4. **One verb-noun task name.** "Approve PO" beats "Approval step."
5. **Black-box pools** for participants you don't model in detail (e.g., the
   customer). Show only the message exchanges with them.

The skill enforces rule #4 implicitly by encouraging "Stage" names like
"Manager approves request" rather than "Approval."

---

## Common notation mistakes (Recker 2010; Freund/Rücker)

The following errors appear in over half of real-world BPMN diagrams:

| Mistake | Why it's wrong | What to do |
|---------|----------------|------------|
| Using sequence flow across pools | Pools are independent; only messages cross | Use dashed message flow |
| Missing gateway labels | The reader can't tell which path is taken when | Label every outbound flow |
| Multiple unrelated end events | Reader can't tell why a process ends in each spot | Consolidate or label by end-state |
| Conflating role with system | "JIRA" is a system, not a role; "Engineering Manager" is a role | Lanes = roles, not tools |
| Implicit gateways | Diverging sequence flows without a gateway diamond | Add an explicit XOR or parallel gateway |
| Modeling exceptions inline | Cluttered happy path | Use boundary events or a separate exception sub-process |
| No data objects | Reader doesn't know what artifacts move through | Add data-object boxes where they help |

The skill's stage-level `type` field (`value-add` | `wait` | `rework`) captures
the rework case explicitly so it doesn't get hidden inline. Users who want
full BPMN fidelity should export the normalized JSON and ingest it into a
BPMN-aware tool (Camunda Modeler, bpmn.io, Signavio).

---

## When to use BPMN vs. simpler notations

BPMN is appropriate when:

- The process has cross-functional handoffs (multiple lanes).
- The process has branching logic (gateways).
- The diagram will be reviewed by people who don't sit through a walkthrough.

For purely linear processes with no branching, a numbered list or a value
stream map is faster to produce and easier to read. The skill's swim-lane
output deliberately occupies the middle ground: more structured than a list,
less ceremony than full BPMN.

---

## BPMN 2.0 execution semantics

ISO/IEC 19510:2013 specifies executable semantics so that a BPMN diagram can
be loaded into a workflow engine (Camunda, jBPM, Activiti) and run directly.
The skill does not target executable BPMN — its output is for human reading
and constraint analysis. If a user wants to move from documentation to
automation, the normalized JSON is a starting point; mapping to the BPMN 2.0
XML schema is a separate exercise.

## references/lean_six_sigma_canon.md (inlined)

# Lean / Six Sigma / Theory-of-Constraints Canon

A working reference for the process-mapper skill. The concepts below are the
intellectual foundation for every detection rule and verdict band the skill
emits. Citations are deliberately to the primary sources, not blog posts.

## Sources

1. **Womack, J. P. & Jones, D. T. (1996). _Lean Thinking: Banish Waste and Create Wealth in Your Corporation._** Free Press. — The five-step Lean discipline: specify value, identify the value stream, make value flow, let the customer pull, pursue perfection.
2. **Rother, M. & Shook, J. (1999). _Learning to See: Value Stream Mapping to Add Value and Eliminate Muda._** Lean Enterprise Institute. — The canonical text on Value Stream Mapping (VSM); origin of current-state / future-state map distinction.
3. **Goldratt, E. M. (1984). _The Goal: A Process of Ongoing Improvement._** North River Press. — The Theory of Constraints: identify, exploit, subordinate, elevate, repeat. Every process has exactly one binding constraint at a time.
4. **Ohno, T. (1988). _Toyota Production System: Beyond Large-Scale Production._** Productivity Press. — Origin of the seven wastes (muda), pull system, jidoka, and andon discipline.
5. **Liker, J. K. (2004). _The Toyota Way: 14 Management Principles from the World's Greatest Manufacturer._** McGraw-Hill. — Modern systemic treatment of TPS principles for non-manufacturing operations.
6. **Pyzdek, T. & Keller, P. (2018). _The Six Sigma Handbook,_ 5th ed.** McGraw-Hill. — DMAIC discipline, SIPOC, process-capability indices, defect-rate measurement.
7. **Anderson, D. J. (2010). _Kanban: Successful Evolutionary Change for Your Technology Business._** Blue Hole Press. — WIP limits, pull system applied to knowledge work, cumulative flow diagrams.
8. **Reinertsen, D. G. (2009). _The Principles of Product Development Flow._** Celeritas Publishing. — Queueing theory for knowledge-work product development; cost of delay.

---

## The Seven Wastes (TIMWOOD)

Ohno's original taxonomy, with the eighth ("non-utilized talent") added later:

| Code | Waste | What it looks like in business processes |
|------|-------|--------------------------------------------|
| **T** | Transport | Moving work between systems / inboxes / queues for no reason |
| **I** | Inventory | Backlogs of pending tickets, unprocessed invoices, open POs |
| **M** | Motion | People hunting for information, switching tools, reading email threads to reconstruct context |
| **W** | Waiting | Work sitting in someone's queue (the largest waste in office work) |
| **O** | Over-production | Producing forecasts, reports, or work nobody requested |
| **O** | Over-processing | Approval chains that add no scrutiny, gold-plating |
| **D** | Defects | Errors that force rework downstream |
| **(N)** | Non-utilized talent | Skilled people doing low-skill work |

The process-mapper skill identifies these via stage `type`: `wait` captures
**W** (and often **I**); `rework` captures **D**. Mis-labelling a wait stage as
`value-add` is the most common data-quality failure and will mask the true
constraint.

---

## Value Stream Mapping (Rother & Shook)

VSM separates **process time** (PT) from **lead time** (LT). For each stage:

- **PT** = the time work actually spends being touched.
- **LT** = the elapsed wall-clock time from when work arrives at the stage to
  when it leaves.

In the process-mapper schema, a `value-add` stage's `duration_minutes_p50` is
PT-like; a `wait` stage's duration is the LT component between PT-stages.

The **process cycle efficiency** (PCE) is:

    PCE = Total value-add time / Total lead time

This is exactly what `cycle_time_analyzer.py` computes as the "value-add ratio."
Rother & Shook's published benchmarks: office processes typically score
PCE < 10%; well-run service operations land 10–25%; world-class manufacturing
can clear 25–40%.

---

## Theory of Constraints (Goldratt)

Goldratt's Five Focusing Steps:

1. **Identify** the constraint.
2. **Exploit** it (squeeze every minute of capacity from the constraint).
3. **Subordinate** everything else to the constraint.
4. **Elevate** the constraint (only after step 2 is exhausted, add capacity).
5. **Repeat** — once the constraint moves, return to step 1.

Two implications used in the skill:

- **Optimizing a non-constraint stage produces no system improvement.** It
  builds inventory in front of the constraint. The `bottleneck_detector.py`
  output is ranked by impact specifically so users target the constraint
  first.
- **The constraint is almost always a wait stage in office work.** This is
  why Rule R2 (wait-share > 40%) is heavily weighted.

---

## Kanban WIP Limits (Anderson)

Little's Law:

    L = lambda * W

Where L = items in the system (WIP), lambda = throughput (items per unit time),
and W = average cycle time. Rearranged:

    lambda = L / W

Two practical consequences:

- **Cycle time scales linearly with WIP.** Cutting WIP in half cuts cycle time
  in half (other things equal). This is why the skill computes throughput from
  WIP / cycle time and surfaces a WIP-limit recommendation when wait-share is
  high.
- **Adding people to a wait-bound process makes it worse.** New workers add
  WIP without expanding the constraint, lengthening cycle time. The
  `bottleneck_detector` action text says this explicitly.

---

## Six Sigma DMAIC and Rework

Pyzdek's DMAIC (Define, Measure, Analyze, Improve, Control) treats rework as
a downstream symptom of an upstream defect. The Six-Sigma rule the skill
encodes: **rework is always solved upstream, never downstream.** Adding a
quality-control inspector at the end of the line catches defects but doesn't
prevent them, and inspection-as-quality is itself a TIMWOOD waste
(over-processing).

The poka-yoke (error-proofing) recommendation in Rule R3 follows directly:
add the check at the earliest stage that can detect the defect.

---

## Reinertsen's Queueing Insights

Reinertsen's _Principles of Product Development Flow_ adapts manufacturing
queueing theory to knowledge work. Key results used in the skill:

- **High utilization explodes queue length.** A worker at 90% utilization has
  ~10x the queue of a worker at 50% utilization. Office workflows that pin
  approvers at 100% utilization see wait stages grow without bound.
- **Small batches cut queue time.** Batched approvals (e.g., weekly review
  cycles) inflate P50 wait times by half the batch interval on average.

When the skill recommends "remove the handoff or batch," this is the canon
behind it.

## assets/process_template.md (inlined)

# Process Template

Use this template to document a business process before running it through
the process-mapper tools. Fill in the stage table first, then translate it
into the JSON skeleton at the bottom of this file. Feed that JSON into the
three CLI tools:

```
python3 scripts/process_documenter.py    --input my-process.json
python3 scripts/bottleneck_detector.py   --input my-process.json --profile saas
python3 scripts/cycle_time_analyzer.py   --input my-process.json --profile saas
```

---

## Process metadata

- **Process name:** _(e.g., Procurement Intake, Employee Onboarding, Incident Handoff)_
- **Owner role:** _(who is accountable for the end-to-end process)_
- **Frequency:** _(how often this process runs — daily, weekly, on-demand)_
- **Trigger event:** _(what starts the process)_
- **End state:** _(what marks the process complete)_
- **WIP at any time:** _(how many items are typically in process at once; needed for Little's-Law throughput)_

---

## Stage table

Six rows to start. Add or remove as needed. **Honesty about stage `type` is
the single most important data-quality choice.** If a stage is queue / wait,
mark it `wait`. If it changes the work product from the customer's
perspective, mark it `value-add`. If it exists to fix an upstream defect,
mark it `rework`.

| # | Stage name | Owner (role) | Type | P50 (min) | P90 (min) | Notes |
|---|------------|--------------|------|-----------|-----------|-------|
| 1 | _e.g., Submit request_ | Requestor | value-add | 15 | 30 | |
| 2 | _e.g., Wait for manager approval queue_ | Manager | wait | 480 | 1440 | Typically batched |
| 3 | _e.g., Manager approves_ | Manager | value-add | 10 | 25 | |
| 4 | _e.g., Wait for finance review_ | Finance | wait | 720 | 2880 | |
| 5 | _e.g., Finance validates budget code_ | Finance | value-add | 20 | 60 | |
| 6 | _e.g., Rework — missing vendor W-9_ | Requestor | rework | 120 | 360 | Frequent escape |

**Type definitions (Lean canon):**

- `value-add` — the stage changes the work product in a way the end customer
  would willingly pay for. Most stages are NOT value-add.
- `wait` — work is queued, idle, or waiting for someone. Wait stages are the
  largest source of cycle-time bloat in most office processes.
- `rework` — the stage exists to fix a defect introduced upstream. Six-Sigma
  canon: rework is always an upstream-quality problem.

---

## JSON skeleton

Copy this into `my-process.json`, edit the values to match your stage table,
and pass it to the CLI tools.

```json
{
  "process_name": "Replace with your process name",
  "wip": 12,
  "stages": [
    {
      "name": "Stage 1 name",
      "owner": "Owning role",
      "type": "value-add",
      "duration_minutes_p50": 15,
      "duration_minutes_p90": 30
    },
    {
      "name": "Stage 2 name",
      "owner": "Owning role",
      "type": "wait",
      "duration_minutes_p50": 480,
      "duration_minutes_p90": 1440
    },
    {
      "name": "Stage 3 name",
      "owner": "Owning role",
      "type": "value-add",
      "duration_minutes_p50": 10,
      "duration_minutes_p90": 25
    },
    {
      "name": "Stage 4 name",
      "owner": "Owning role",
      "type": "wait",
      "duration_minutes_p50": 720,
      "duration_minutes_p90": 2880
    },
    {
      "name": "Stage 5 name",
      "owner": "Owning role",
      "type": "value-add",
      "duration_minutes_p50": 20,
      "duration_minutes_p90": 60
    },
    {
      "name": "Stage 6 name",
      "owner": "Owning role",
      "type": "rework",
      "duration_minutes_p50": 120,
      "duration_minutes_p90": 360
    }
  ]
}
```

---

## Tips

- **Use real data when you can.** Pull stage durations from your ticket system
  (Jira, ServiceNow, Zendesk). Estimated durations are fine for a first pass
  but should be replaced before any change decision is made.
- **One process at a time.** Goldratt: every system has exactly one binding
  constraint. Mapping ten processes simultaneously dilutes attention away
  from the one that's actually limiting throughput.
- **Profile choice matters.** Pass `--profile manufacturing` for physical-goods
  flows, `--profile services` for human-delivered services with longer
  acceptable wait times, `--profile healthcare` for clinical or regulated
  human-in-the-loop flows, `--profile saas` for everything else.

## scripts/bottleneck_detector.py (inlined — save as bottleneck_detector.py to run)

```python
#!/usr/bin/env python3
"""bottleneck_detector.py

Apply three deterministic detection rules to a process JSON and emit a ranked
list of bottlenecks with severity, root-cause hypothesis, and a recommended
action.

Rules (defaults; tuned per industry profile):
  R1. Stage P50 > 2x mean of value-add stages              -> stage bottleneck
  R2. Wait-state share of total cycle > 40%                -> handoff bottleneck
  R3. Rework share of total cycle > 15%                    -> quality bottleneck

Stdlib only.
"""
from __future__ import annotations

import argparse
import json
import statistics
import sys
from dataclasses import dataclass, asdict
from pathlib import Path


# Per-industry threshold calibration. Manufacturing tolerates less wait;
# healthcare and services tolerate more given regulatory / human-in-the-loop steps.
PROFILES: dict[str, dict[str, float]] = {
    "saas": {
        "stage_multiplier": 2.0,
        "wait_share_max": 0.40,
        "rework_share_max": 0.15,
    },
    "services": {
        "stage_multiplier": 2.5,
        "wait_share_max": 0.50,
        "rework_share_max": 0.15,
    },
    "manufacturing": {
        "stage_multiplier": 1.8,
        "wait_share_max": 0.30,
        "rework_share_max": 0.10,
    },
    "healthcare": {
        "stage_multiplier": 2.5,
        "wait_share_max": 0.55,
        "rework_share_max": 0.12,
    },
}


@dataclass
class Finding:
    severity: str            # CRITICAL | HIGH | MEDIUM
    rule: str                # R1 | R2 | R3
    title: str
    detail: str
    hypothesis: str
    action: str
    impact_minutes_p50: float

    def severity_rank(self) -> int:
        return {"CRITICAL": 0, "HIGH": 1, "MEDIUM": 2}.get(self.severity, 3)


def load(path: Path) -> dict:
    with path.open("r", encoding="utf-8") as f:
        return json.load(f)


def classify_severity(share: float, threshold: float) -> str:
    """Severity based on how far over the threshold the offender is."""
    if share <= threshold:
        return "MEDIUM"
    if share >= threshold * 2:
        return "CRITICAL"
    if share >= threshold * 1.5:
        return "HIGH"
    return "MEDIUM"


def detect(normalized: dict, profile: str) -> list[Finding]:
    prof = PROFILES.get(profile, PROFILES["saas"])
    stages = normalized.get("stages", [])
    findings: list[Finding] = []

    if not stages:
        return findings

    total_p50 = sum(s["duration_minutes_p50"] for s in stages) or 1.0
    wait_p50 = sum(s["duration_minutes_p50"] for s in stages if s["type"] == "wait")
    rework_p50 = sum(s["duration_minutes_p50"] for s in stages if s["type"] == "rework")
    va_durations = [
        s["duration_minutes_p50"] for s in stages if s["type"] == "value-add"
    ]
    va_mean = statistics.mean(va_durations) if va_durations else 0.0

    # R1: per-stage runaway vs value-add mean
    if va_mean > 0:
        threshold_minutes = va_mean * prof["stage_multiplier"]
        for s in stages:
            if s["duration_minutes_p50"] > threshold_minutes:
                ratio = s["duration_minutes_p50"] / va_mean
                if ratio >= prof["stage_multiplier"] * 3:
                    sev = "CRITICAL"
                elif ratio >= prof["stage_multiplier"] * 2:
                    sev = "HIGH"
                else:
                    sev = "MEDIUM"
                hypothesis = (
                    "Stage runs much longer than the typical value-add step; "
                    "common causes: batched approvals, single approver, "
                    "missing self-service, or unclear acceptance criteria."
                )
                action = (
                    "Decompose the stage; check if approval can be parallelized "
                    "or made conditional. If wait-state, apply Kanban WIP limit "
                    "or remove the handoff."
                )
                findings.append(
                    Finding(
                        severity=sev,
                        rule="R1",
                        title=f"Slow stage: {s['name']}",
                        detail=(
                            f"P50 {s['duration_minutes_p50']:.0f} min vs value-add "
                            f"mean {va_mean:.1f} min (ratio {ratio:.1f}x)."
                        ),
                        hypothesis=hypothesis,
                        action=action,
                        impact_minutes_p50=s["duration_minutes_p50"],
                    )
                )

    # R2: wait-state share
    wait_share = wait_p50 / total_p50
    if wait_share > prof["wait_share_max"]:
        sev = classify_severity(wait_share, prof["wait_share_max"])
        findings.append(
            Finding(
                severity=sev,
                rule="R2",
                title="Process is dominated by wait time",
                detail=(
                    f"Wait stages account for {wait_share*100:.0f}% of total P50, "
                    f"vs {prof['wait_share_max']*100:.0f}% profile threshold."
                ),
                hypothesis=(
                    "Handoffs queue work behind a single role or batch. Per "
                    "Theory of Constraints, the system throughput is set by "
                    "whichever queue is longest, not by stage speed."
                ),
                action=(
                    "Identify the longest wait stage; pull it forward, eliminate "
                    "it via self-service, or apply a WIP limit upstream so the "
                    "queue cannot grow."
                ),
                impact_minutes_p50=wait_p50,
            )
        )

    # R3: rework share
    rework_share = rework_p50 / total_p50
    if rework_share > prof["rework_share_max"]:
        sev = classify_severity(rework_share, prof["rework_share_max"])
        findings.append(
            Finding(
                severity=sev,
                rule="R3",
                title="Process has excessive rework",
                detail=(
                    f"Rework accounts for {rework_share*100:.0f}% of total P50, "
                    f"vs {prof['rework_share_max']*100:.0f}% profile threshold."
                ),
                hypothesis=(
                    "Defects escape upstream stages. Six-Sigma canon: rework is "
                    "always an upstream-quality problem, never a downstream one."
                ),
                action=(
                    "Add a poka-yoke (error-proofing) check at the earliest stage "
                    "that can detect the defect; do not add inspection downstream."
                ),
                impact_minutes_p50=rework_p50,
            )
        )

    findings.sort(key=lambda f: (f.severity_rank(), -f.impact_minutes_p50))
    return findings


def render_markdown(normalized: dict, findings: list[Finding], profile: str) -> str:
    name = normalized.get("process_name", "Untitled Process")
    lines: list[str] = []
    lines.append(f"# Bottleneck Detection: {name}")
    lines.append("")
    lines.append(f"**Profile:** `{profile}`  ")
    lines.append(f"**Findings:** {len(findings)}")
    lines.append("")
    if not findings:
        lines.append("_No bottlenecks detected at the configured thresholds._")
        return "\n".join(lines)
    for i, f in enumerate(findings, 1):
        lines.append(f"## {i}. [{f.severity}] {f.title}")
        lines.append("")
        lines.append(f"- **Rule:** `{f.rule}`")
        lines.append(f"- **Detail:** {f.detail}")
        lines.append(f"- **Hypothesis:** {f.hypothesis}")
        lines.append(f"- **Recommended action:** {f.action}")
        lines.append(f"- **Impact (P50 minutes):** {f.impact_minutes_p50:.0f}")
        lines.append("")
    return "\n".join(lines)


def sample_process() -> dict:
    # Reuses procurement-intake shape from process_documenter
    return {
        "process_name": "Procurement Intake (Sample)",
        "wip": 12,
        "stages": [
            {"name": "Submit PO", "owner": "Requestor", "type": "value-add",
             "duration_minutes_p50": 15, "duration_minutes_p90": 30},
            {"name": "Wait for manager", "owner": "Manager", "type": "wait",
             "duration_minutes_p50": 480, "duration_minutes_p90": 1440},
            {"name": "Manager approves", "owner": "Manager", "type": "value-add",
             "duration_minutes_p50": 10, "duration_minutes_p90": 25},
            {"name": "Wait for finance", "owner": "Finance", "type": "wait",
             "duration_minutes_p50": 720, "duration_minutes_p90": 2880},
            {"name": "Finance validates", "owner": "Finance", "type": "value-add",
             "duration_minutes_p50": 20, "duration_minutes_p90": 60},
            {"name": "Rework: missing W-9", "owner": "Requestor", "type": "rework",
             "duration_minutes_p50": 120, "duration_minutes_p90": 360},
        ],
    }


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Detect bottlenecks in a documented business process."
    )
    parser.add_argument("--input", type=Path, help="Path to process JSON file.")
    parser.add_argument(
        "--profile",
        choices=sorted(PROFILES.keys()),
        default="saas",
        help="Industry profile for threshold calibration (default: saas).",
    )
    parser.add_argument(
        "--output",
        choices=["markdown", "json"],
        default="markdown",
        help="Output format (default: markdown).",
    )
    parser.add_argument(
        "--sample",
        action="store_true",
        help="Use a built-in sample process and exit.",
    )
    args = parser.parse_args()

    if args.sample:
        raw = sample_process()
    else:
        if not args.input:
            parser.error("--input is required unless --sample is given")
        if not args.input.exists():
            parser.error(f"input file not found: {args.input}")
        raw = load(args.input)

    # Minimal normalization: tolerate the same fields as process_documenter
    stages = []
    for s in raw.get("stages", []):
        stages.append(
            {
                "name": s.get("name", ""),
                "owner": s.get("owner", ""),
                "type": s.get("type", ""),
                "duration_minutes_p50": float(s.get("duration_minutes_p50", 0)),
                "duration_minutes_p90": float(s.get("duration_minutes_p90", 0)),
            }
        )
    normalized = {
        "process_name": raw.get("process_name", "Untitled Process"),
        "wip": int(raw.get("wip", 0) or 0),
        "stages": stages,
    }

    findings = detect(normalized, args.profile)

    if args.output == "json":
        print(
            json.dumps(
                {
                    "process_name": normalized["process_name"],
                    "profile": args.profile,
                    "findings": [asdict(f) for f in findings],
                },
                indent=2,
            )
        )
    else:
        print(render_markdown(normalized, findings, args.profile))
    return 0


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/cycle_time_analyzer.py (inlined — save as cycle_time_analyzer.py to run)

```python
#!/usr/bin/env python3
"""cycle_time_analyzer.py

Compute total cycle time (P50, P90), value-add ratio (VA%), wait %, rework %,
and a Little's-Law throughput estimate for a documented business process.

Verdict per Lean canon:
  VA% > 25%         -> HEALTHY
  10% <= VA% <= 25% -> TYPICAL
  VA% < 10%         -> WASTE-HEAVY

Stdlib only.
"""
from __future__ import annotations

import argparse
import json
import sys
from dataclasses import dataclass, asdict
from pathlib import Path


# Per-industry verdict bands. Manufacturing benchmarks higher VA% than services.
PROFILES: dict[str, dict[str, float]] = {
    "saas":          {"healthy": 0.25, "typical": 0.10},
    "services":      {"healthy": 0.20, "typical": 0.08},
    "manufacturing": {"healthy": 0.35, "typical": 0.15},
    "healthcare":    {"healthy": 0.20, "typical": 0.08},
}


@dataclass
class CycleTimeReport:
    process_name: str
    profile: str
    stage_count: int
    total_p50_minutes: float
    total_p90_minutes: float
    value_add_minutes_p50: float
    wait_minutes_p50: float
    rework_minutes_p50: float
    value_add_ratio: float
    wait_ratio: float
    rework_ratio: float
    verdict: str
    wip: int
    throughput_per_hour: float | None
    notes: list[str]


def analyze(normalized: dict, profile: str) -> CycleTimeReport:
    prof = PROFILES.get(profile, PROFILES["saas"])
    stages = normalized.get("stages", [])
    name = normalized.get("process_name", "Untitled Process")
    wip = int(normalized.get("wip", 0) or 0)

    total_p50 = sum(s["duration_minutes_p50"] for s in stages)
    total_p90 = sum(s["duration_minutes_p90"] for s in stages)
    va_p50 = sum(s["duration_minutes_p50"] for s in stages if s["type"] == "value-add")
    wait_p50 = sum(s["duration_minutes_p50"] for s in stages if s["type"] == "wait")
    rework_p50 = sum(s["duration_minutes_p50"] for s in stages if s["type"] == "rework")

    denom = total_p50 if total_p50 > 0 else 1.0
    va_ratio = va_p50 / denom
    wait_ratio = wait_p50 / denom
    rework_ratio = rework_p50 / denom

    if va_ratio >= prof["healthy"]:
        verdict = "HEALTHY"
    elif va_ratio >= prof["typical"]:
        verdict = "TYPICAL"
    else:
        verdict = "WASTE-HEAVY"

    # Little's Law: L = lambda * W  =>  lambda = L / W
    # WIP is items currently in process; W (cycle time) is P50.
    # Convert minutes to hours for a per-hour throughput.
    throughput = None
    if wip > 0 and total_p50 > 0:
        cycle_hours = total_p50 / 60.0
        throughput = wip / cycle_hours

    notes: list[str] = []
    if wip <= 0:
        notes.append(
            "WIP not provided; Little's-Law throughput estimate skipped. "
            "Set 'wip' in the input JSON to enable it."
        )
    if total_p50 == 0:
        notes.append("All stage P50 durations are zero; check input data.")
    if rework_ratio > 0.0 and verdict == "HEALTHY":
        notes.append(
            "Process is healthy by VA%, but rework is non-zero. Six-Sigma canon: "
            "any rework signal is worth a poka-yoke check."
        )
    if wait_ratio > 0.5:
        notes.append(
            "More than half the cycle is wait time. Throughput improves more "
            "from queue removal than from speeding up value-add stages."
        )

    return CycleTimeReport(
        process_name=name,
        profile=profile,
        stage_count=len(stages),
        total_p50_minutes=round(total_p50, 2),
        total_p90_minutes=round(total_p90, 2),
        value_add_minutes_p50=round(va_p50, 2),
        wait_minutes_p50=round(wait_p50, 2),
        rework_minutes_p50=round(rework_p50, 2),
        value_add_ratio=round(va_ratio, 4),
        wait_ratio=round(wait_ratio, 4),
        rework_ratio=round(rework_ratio, 4),
        verdict=verdict,
        wip=wip,
        throughput_per_hour=round(throughput, 4) if throughput is not None else None,
        notes=notes,
    )


def render_markdown(report: CycleTimeReport) -> str:
    lines: list[str] = []
    lines.append(f"# Cycle-Time Analysis: {report.process_name}")
    lines.append("")
    lines.append(f"**Profile:** `{report.profile}`  ")
    lines.append(f"**Verdict:** **{report.verdict}**")
    lines.append("")
    lines.append("## Summary")
    lines.append("")
    lines.append("| Metric | Value |")
    lines.append("|--------|-------|")
    lines.append(f"| Stage count | {report.stage_count} |")
    lines.append(f"| Total P50 (minutes) | {report.total_p50_minutes:.1f} |")
    lines.append(f"| Total P90 (minutes) | {report.total_p90_minutes:.1f} |")
    lines.append(
        f"| Value-add minutes (P50) | {report.value_add_minutes_p50:.1f} |"
    )
    lines.append(f"| Wait minutes (P50) | {report.wait_minutes_p50:.1f} |")
    lines.append(f"| Rework minutes (P50) | {report.rework_minutes_p50:.1f} |")
    lines.append(f"| Value-add ratio (VA%) | {report.value_add_ratio*100:.1f}% |")
    lines.append(f"| Wait ratio | {report.wait_ratio*100:.1f}% |")
    lines.append(f"| Rework ratio | {report.rework_ratio*100:.1f}% |")
    lines.append(f"| WIP (items in process) | {report.wip} |")
    if report.throughput_per_hour is not None:
        lines.append(
            f"| Little's-Law throughput | {report.throughput_per_hour:.3f} items/hour |"
        )
    else:
        lines.append("| Little's-Law throughput | _(needs WIP > 0 in input)_ |")
    lines.append("")
    if report.notes:
        lines.append("## Notes")
        lines.append("")
        for n in report.notes:
            lines.append(f"- {n}")
        lines.append("")
    return "\n".join(lines)


def sample_process() -> dict:
    return {
        "process_name": "Procurement Intake (Sample)",
        "wip": 12,
        "stages": [
            {"name": "Submit PO", "owner": "Requestor", "type": "value-add",
             "duration_minutes_p50": 15, "duration_minutes_p90": 30},
            {"name": "Wait for manager", "owner": "Manager", "type": "wait",
             "duration_minutes_p50": 480, "duration_minutes_p90": 1440},
            {"name": "Manager approves", "owner": "Manager", "type": "value-add",
             "duration_minutes_p50": 10, "duration_minutes_p90": 25},
            {"name": "Wait for finance", "owner": "Finance", "type": "wait",
             "duration_minutes_p50": 720, "duration_minutes_p90": 2880},
            {"name": "Finance validates", "owner": "Finance", "type": "value-add",
             "duration_minutes_p50": 20, "duration_minutes_p90": 60},
            {"name": "Rework: missing W-9", "owner": "Requestor", "type": "rework",
             "duration_minutes_p50": 120, "duration_minutes_p90": 360},
        ],
    }


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Analyze cycle time, value-add ratio, and throughput of a process."
    )
    parser.add_argument("--input", type=Path, help="Path to process JSON file.")
    parser.add_argument(
        "--profile",
        choices=sorted(PROFILES.keys()),
        default="saas",
        help="Industry profile for verdict band (default: saas).",
    )
    parser.add_argument(
        "--output",
        choices=["markdown", "json"],
        default="markdown",
        help="Output format (default: markdown).",
    )
    parser.add_argument(
        "--sample",
        action="store_true",
        help="Use a built-in sample process and exit.",
    )
    args = parser.parse_args()

    if args.sample:
        raw = sample_process()
    else:
        if not args.input:
            parser.error("--input is required unless --sample is given")
        if not args.input.exists():
            parser.error(f"input file not found: {args.input}")
        with args.input.open("r", encoding="utf-8") as f:
            raw = json.load(f)

    stages = []
    for s in raw.get("stages", []):
        stages.append(
            {
                "name": s.get("name", ""),
                "owner": s.get("owner", ""),
                "type": s.get("type", ""),
                "duration_minutes_p50": float(s.get("duration_minutes_p50", 0)),
                "duration_minutes_p90": float(s.get("duration_minutes_p90", 0)),
            }
        )
    normalized = {
        "process_name": raw.get("process_name", "Untitled Process"),
        "wip": int(raw.get("wip", 0) or 0),
        "stages": stages,
    }

    report = analyze(normalized, args.profile)

    if args.output == "json":
        print(json.dumps(asdict(report), indent=2))
    else:
        print(render_markdown(report))
    return 0


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/process_documenter.py (inlined — save as process_documenter.py to run)

```python
#!/usr/bin/env python3
"""process_documenter.py

Read a JSON description of a business process (one entry per stage) and emit:
  - a text-based BPMN-style swim-lane diagram in Markdown, OR
  - a normalized JSON artifact for downstream tools.

Stdlib only. Use `--sample` to print a 6-stage procurement-intake example to
stdout.

Input schema (JSON):
{
  "process_name": "Procurement Intake",
  "wip": 12,                       # optional, integer; used by cycle_time_analyzer
  "stages": [
    {
      "name": "Requestor submits PO request",
      "owner": "Requestor",
      "type": "value-add",         # one of: value-add | wait | rework
      "duration_minutes_p50": 15,
      "duration_minutes_p90": 30
    },
    ...
  ]
}
"""
from __future__ import annotations

import argparse
import json
import sys
from dataclasses import dataclass, asdict
from enum import Enum
from pathlib import Path


VALID_TYPES = {"value-add", "wait", "rework"}


class StageType(str, Enum):
    VALUE_ADD = "value-add"
    WAIT = "wait"
    REWORK = "rework"


@dataclass
class Stage:
    name: str
    owner: str
    type: str
    duration_minutes_p50: float
    duration_minutes_p90: float

    def validate(self, idx: int) -> list[str]:
        errs: list[str] = []
        if not self.name:
            errs.append(f"stage[{idx}]: missing 'name'")
        if not self.owner:
            errs.append(f"stage[{idx}]: missing 'owner'")
        if self.type not in VALID_TYPES:
            errs.append(
                f"stage[{idx}] ('{self.name}'): invalid type '{self.type}' "
                f"(expected one of {sorted(VALID_TYPES)})"
            )
        if self.duration_minutes_p50 < 0:
            errs.append(f"stage[{idx}] ('{self.name}'): p50 must be >= 0")
        if self.duration_minutes_p90 < self.duration_minutes_p50:
            errs.append(
                f"stage[{idx}] ('{self.name}'): p90 ({self.duration_minutes_p90}) "
                f"< p50 ({self.duration_minutes_p50})"
            )
        return errs


def load_process(path: Path) -> dict:
    with path.open("r", encoding="utf-8") as f:
        return json.load(f)


def normalize(raw: dict) -> dict:
    """Validate + return a normalized dict. Raises ValueError on bad input."""
    if "stages" not in raw or not isinstance(raw["stages"], list):
        raise ValueError("input must include a non-empty 'stages' list")

    stages: list[Stage] = []
    errors: list[str] = []
    for idx, s in enumerate(raw["stages"]):
        try:
            stage = Stage(
                name=s.get("name", ""),
                owner=s.get("owner", ""),
                type=s.get("type", ""),
                duration_minutes_p50=float(s.get("duration_minutes_p50", 0)),
                duration_minutes_p90=float(s.get("duration_minutes_p90", 0)),
            )
        except (TypeError, ValueError) as e:
            errors.append(f"stage[{idx}]: parse error: {e}")
            continue
        errors.extend(stage.validate(idx))
        stages.append(stage)

    if errors:
        raise ValueError("invalid input:\n  - " + "\n  - ".join(errors))

    return {
        "process_name": raw.get("process_name", "Untitled Process"),
        "wip": int(raw.get("wip", 0)) if raw.get("wip") is not None else 0,
        "stages": [asdict(s) for s in stages],
    }


def render_markdown(normalized: dict) -> str:
    """Render a text-based BPMN-style swim-lane diagram in Markdown."""
    name = normalized["process_name"]
    stages = normalized["stages"]
    lines: list[str] = []

    lines.append(f"# Process Map: {name}")
    lines.append("")
    lines.append(f"**Stages:** {len(stages)}  ")
    lines.append(
        f"**Total P50:** {sum(s['duration_minutes_p50'] for s in stages):.1f} min  "
    )
    lines.append(
        f"**Total P90:** {sum(s['duration_minutes_p90'] for s in stages):.1f} min"
    )
    lines.append("")

    # Group by owner -> swim lane
    lanes: dict[str, list[tuple[int, dict]]] = {}
    for idx, s in enumerate(stages):
        lanes.setdefault(s["owner"], []).append((idx, s))

    lines.append("## Swim Lanes")
    lines.append("")
    type_glyph = {"value-add": "[V]", "wait": "[W]", "rework": "[R]"}
    lane_width = max(20, max((len(o) for o in lanes), default=20) + 4)
    sep = "+" + "-" * (lane_width + 2) + "+" + "-" * 72 + "+"

    lines.append("```")
    lines.append(sep)
    lines.append(
        "| " + "OWNER".ljust(lane_width) + " | " + "STAGES (in process order)".ljust(70) + " |"
    )
    lines.append(sep)
    for owner, owned in lanes.items():
        owner_cell = owner.ljust(lane_width)
        cells = []
        for idx, s in owned:
            glyph = type_glyph.get(s["type"], "[?]")
            cells.append(
                f"#{idx+1} {glyph} {s['name'][:32]} "
                f"(p50={s['duration_minutes_p50']:.0f}m)"
            )
        row_text = "  ->  ".join(cells)
        # Wrap row_text to 70 chars
        wrapped = []
        cur = ""
        for token in row_text.split(" "):
            if len(cur) + len(token) + 1 > 70:
                wrapped.append(cur)
                cur = token
            else:
                cur = (cur + " " + token).strip()
        if cur:
            wrapped.append(cur)
        for i, line in enumerate(wrapped):
            left = owner_cell if i == 0 else " " * lane_width
            lines.append(f"| {left} | {line.ljust(70)} |")
        lines.append(sep)
    lines.append("```")
    lines.append("")
    lines.append("Legend: `[V]` value-add  `[W]` wait  `[R]` rework")
    lines.append("")

    lines.append("## Linear sequence")
    lines.append("")
    lines.append("| # | Stage | Owner | Type | P50 (min) | P90 (min) |")
    lines.append("|---|-------|-------|------|-----------|-----------|")
    for idx, s in enumerate(stages):
        lines.append(
            f"| {idx+1} | {s['name']} | {s['owner']} | {s['type']} | "
            f"{s['duration_minutes_p50']:.1f} | {s['duration_minutes_p90']:.1f} |"
        )
    lines.append("")
    return "\n".join(lines)


def sample_process() -> dict:
    return {
        "process_name": "Procurement Intake (Sample)",
        "wip": 12,
        "stages": [
            {
                "name": "Requestor submits PO request",
                "owner": "Requestor",
                "type": "value-add",
                "duration_minutes_p50": 15,
                "duration_minutes_p90": 30,
            },
            {
                "name": "Wait for manager review queue",
                "owner": "Manager",
                "type": "wait",
                "duration_minutes_p50": 480,
                "duration_minutes_p90": 1440,
            },
            {
                "name": "Manager approves request",
                "owner": "Manager",
                "type": "value-add",
                "duration_minutes_p50": 10,
                "duration_minutes_p90": 25,
            },
            {
                "name": "Wait for finance review queue",
                "owner": "Finance",
                "type": "wait",
                "duration_minutes_p50": 720,
                "duration_minutes_p90": 2880,
            },
            {
                "name": "Finance validates budget code",
                "owner": "Finance",
                "type": "value-add",
                "duration_minutes_p50": 20,
                "duration_minutes_p90": 60,
            },
            {
                "name": "Rework: missing vendor W-9",
                "owner": "Requestor",
                "type": "rework",
                "duration_minutes_p50": 120,
                "duration_minutes_p90": 360,
            },
        ],
    }


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Document a business process as a BPMN-style swim-lane diagram."
    )
    parser.add_argument("--input", type=Path, help="Path to process JSON file.")
    parser.add_argument(
        "--output", type=Path, help="Output file path (default: stdout)."
    )
    parser.add_argument(
        "--format",
        choices=["markdown", "json"],
        default="markdown",
        help="Output format (default: markdown).",
    )
    parser.add_argument(
        "--sample",
        action="store_true",
        help="Print a 6-stage procurement-intake sample and exit.",
    )
    args = parser.parse_args()

    if args.sample:
        raw = sample_process()
    else:
        if not args.input:
            parser.error("--input is required unless --sample is given")
        if not args.input.exists():
            parser.error(f"input file not found: {args.input}")
        raw = load_process(args.input)

    try:
        normalized = normalize(raw)
    except ValueError as e:
        print(f"ERROR: {e}", file=sys.stderr)
        return 1

    if args.format == "json":
        out = json.dumps(normalized, indent=2)
    else:
        out = render_markdown(normalized)

    if args.output:
        args.output.write_text(out, encoding="utf-8")
        print(f"wrote {args.output}", file=sys.stderr)
    else:
        print(out)
    return 0


if __name__ == "__main__":
    sys.exit(main())
```
