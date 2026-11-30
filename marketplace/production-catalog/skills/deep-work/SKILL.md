---
name: deep-work
description: Use when someone wants to plan a deep work day, time-block their calendar or task list, budget or cut shallow work, protect focus hours, track deep-work sessions and streaks, run an end-of-day shutdown ritual, or says "/deep-work" or "/time-block". Classifies tasks deep vs shallow, builds an energy-first time-blocked schedule that refuses deep demand past the 4-hour ceiling, batches shallow work into at most two windows, and logs focus sessions against a weekly target.
argument-hint: "[today's task list]"
license: MIT
metadata:
  version: 1.0.0
  build_pattern: "Path-B method skill — Cal Newport time-block discipline preserved + deterministic scheduling scripts added"
  distinct_from: "andreessen 3x5 card (picks WHAT to do today; deep-work plans WHEN and HOW with attention protected); project-management capacity planning (team capacity; this is one person's attention)"
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined further down as a section with the same name — read that section when the text says to read the file. Nothing was removed; only the file references were rewritten to point at the sections. To run a command that names an inlined file, save that section to the same relative path first.

Inlined files:
- `references/deep_work_canon.md`
- `references/shallow_work_budget.md`
- `references/time_blocking_method.md`
- `assets/example_time_block_plan.md`
- `assets/shutdown_checklist.md`
- `scripts/focus_session_logger.py`
- `scripts/shallow_work_auditor.py`
- `scripts/time_block_planner.py`

Save the scripts together in one folder before running them.

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.



References to other skills (paths starting with `../` or naming another skill) are left as written; they resolve to that skill's own staged file in the catalog.


# Deep Work — Time-Block the Day, Budget the Shallow

> **Portability:** Reasoning-led skill with 3 stdlib Python scripts. No external APIs, no LLM calls in scripts. Works in Claude Code CLI and Claude.ai web. The scripts fix the arithmetic; you keep the judgment.

## What this does

A calendar full of reactions is not a plan. This skill turns a raw task list into a day where
attention is the protected resource: deep tasks get the earliest hours in blocks of at least 90
minutes, shallow work is batched into at most two windows, buffers absorb attention residue, and the
schedule flatly refuses more than 4 hours of deep demand — the trained daily ceiling. A local ledger
of focus sessions keeps the weekly deep-hours target measured, not felt.

## Step 1 — Classify and budget the shallow

Ask for today's task list with rough minutes per task (or take it from `$ARGUMENTS`). The auditor
classifies each task deep vs shallow (keyword heuristics; an explicit `:deep`/`:shallow` suffix always
wins), computes the shallow share against the budget, and prints the forcing question for every
shallow item — *how long would it take to train a smart recent graduate to do this?*

```bash
python3 the `scripts/shallow_work_auditor.py` section below \
  --task "Write investor update:60" --task "Email triage:45" \
  --task "Analyze churn cohort:90:deep" --budget 50
```

`OVER-BUDGET` (exit 2) means cut, batch, or delegate before any schedule is built.

## Step 2 — Block the day

Feed the surviving tasks to the planner with the day's hard start and hard end (fixed-schedule
productivity: the end time does not move). Deep first and earliest, 10-minute buffers, shallow in
two batches (late morning + end of day), an optional fixed lunch:

```bash
python3 the `scripts/time_block_planner.py` section below --start 08:30 --end 17:00 --lunch 12:30 \
  --task "Write product spec:120:deep" --task "Email sweep:30:shallow"
```

Two refusals, both exit 2: deep demand past the 4-hour cap (the planner names what to defer), and shallow overflow past `--end` (the planner names what to drop — the day never silently extends).

## Step 3 — Log the session, keep the streak

After each real focus block, log it. `status` shows this week's deep hours against the target (default 15); `streak` counts consecutive days with at least one session:

```bash
python3 the `scripts/focus_session_logger.py` section below log --minutes 90 --label "Write product spec"
python3 the `scripts/focus_session_logger.py` section below status --target 15
```

## Step 4 — Shutdown ritual

End the day with the shutdown checklist (the `assets/shutdown_checklist.md` section below): capture every open loop, glance at tomorrow, say the closing phrase. An incompletely closed day steals tomorrow's first block.

## Scripts

| Script | Role |
|---|---|
| the `scripts/shallow_work_auditor.py` section below | Deep/shallow classification + shallow share vs budget → WITHIN-BUDGET / OVER-BUDGET (exit 2) + the recent-graduate forcing question per shallow item. |
| the `scripts/time_block_planner.py` section below | Energy-first schedule: deep blocks ≥90 min earliest, 4-hour deep cap (refuses, exit 2), ≤2 shallow batches, 10-min buffers, fixed lunch, overflow refusal. |
| the `scripts/focus_session_logger.py` section below | JSON ledger of focus sessions: `log` / `status` (weekly hours vs target) / `streak`; atomic writes. |

## References

- the `references/deep_work_canon.md` section below — deep vs shallow, the deep work hypothesis, the 4-hour ceiling, attention residue (6 sources)
- the `references/time_blocking_method.md` section below — plan every minute, block sizes, buffers, guilt-free revision, fixed-schedule productivity (6 sources)
- the `references/shallow_work_budget.md` section below — the 30-50% band, saying no, batching, the recent-graduate heuristic, why the shutdown ritual works (6 sources)

## Assets

- the `assets/example_time_block_plan.md` section below — a full worked day (audit → plan → mid-day revision → shutdown)
- the `assets/shutdown_checklist.md` section below — end-of-day shutdown ritual template

## Rules

- **Depth first, earliest.** Deep blocks take the best hours; shallow work gets what is left, never the reverse.
- **Respect the refusals.** More than 4 deep hours is fake depth; overflow past the hard stop is a broken budget, not extra output.
- **Batch, never sprinkle.** Shallow work lives in at most two windows; a sprinkled inbox costs a full refocus each time.
- **Revise, don't abandon.** A broken block means redraw the rest of the day, not "the plan failed."
- **Close the day.** No shutdown ritual, no evening — open loops steal tomorrow's first block.

## Distinct From (don't reach for the wrong skill)

- **`productivity/andreessen`** — the 3x5 card picks WHAT matters today. Deep-work plans WHEN and HOW, with attention protected. Run the card first, then block the day here.
- **`project-management` capacity planning** — team-level capacity and sprint math. This is one person's attention across one day and one week.

---

**Version:** 1.0.0
**Build pattern:** Path-B method skill — Newport discipline preserved + deterministic scheduling scripts added.

## references/deep_work_canon.md (inlined)

# The Deep Work Canon — Deep vs Shallow, the Hypothesis, the Ceiling, the Residue

> Reference for the `deep-work` skill. This is the conceptual spine behind all three scripts:
> why deep and shallow are different kinds of work, why depth is scarce and valuable, why the
> planner caps deep time at 4 hours, and why buffers between blocks are not optional.

## 1. The deep/shallow distinction

Cal Newport defines the two modes precisely (*Deep Work*, 2016):

- **Deep work** — "professional activities performed in a state of distraction-free concentration
  that push your cognitive capabilities to their limit. These efforts create new value, improve
  your skill, and are hard to replicate."
- **Shallow work** — "noncognitively demanding, logistical-style tasks, often performed while
  distracted. These efforts tend to not create much new value in the world and are easy to
  replicate."

The operational test Newport supplies — and the one `shallow_work_auditor.py` prints for every
shallow item — is the **recent-graduate heuristic**: *how long would it take to train a smart
recent college graduate with no specialized training to do this task?* Months or years of training
means the task is probably deep. Days or weeks means it is shallow, however urgent it feels.

The auditor's keyword heuristic (email, slack, status, meeting, expense, scheduling, admin →
shallow; write, design, code, build, research, analyze, study → deep) is a first-pass proxy for
this test — which is why the explicit `:deep`/`:shallow` override always wins. The heuristic
starts the conversation; the recent-graduate question settles it.

## 2. The deep work hypothesis

Newport's central economic claim: **the ability to perform deep work is becoming increasingly rare
at exactly the same time it is becoming increasingly valuable.** As machines and markets absorb
routine cognitive work, the two abilities that compound are (a) quickly mastering hard things and
(b) producing at an elite level of quality and speed — and both are functions of depth. The people
who cultivate deep work "will thrive"; those who default to reactive shallowness compete in the
most crowded segment of the labor market.

This is why the skill treats attention — not time — as the protected resource. Eight hours of
fragmented availability produce less durable value than three well-defended deep hours.

## 3. The 4-hour trained limit

The planner's hard cap (`DEEP_CAP_MIN = 240`) comes from the deliberate-practice literature that
Newport builds on. Ericsson, Krampe, and Tesch-Römer's landmark study of expert violinists (1993)
found that even elite performers sustain roughly **four hours of deliberate, maximally effortful
practice per day** — typically in sessions of about 60-90 minutes with rest between — before the
quality of the work collapses. Newport translates this directly: "for someone new to such practice,
an hour a day is a reasonable limit. For experts, four hours — but rarely more."

Two consequences are encoded in `time_block_planner.py`:

1. Scheduling more than 4 hours of deep blocks is refused (exit 2), not warned about. Depth past
   the ceiling is fake depth — the block is on the calendar but the concentration is not in it.
2. The minimum deep block is 90 minutes. Csikszentmihalyi's flow research shows that full
   absorption takes time to enter and rewards long uninterrupted stretches; blocks shorter than
   about 90 minutes spend most of their length ramping up rather than producing.

## 4. Attention residue — why buffers and batching exist

Sophie Leroy (2009) named the mechanism that fragmented schedules quietly bleed: **attention
residue**. When a person switches from Task A to Task B, part of their attention remains stuck on
A — especially when A was unfinished or left under time pressure — and performance on B measurably
degrades. People who worked on a single task without switching significantly outperformed those
who hopped, even when total time was equal.

Gloria Mark's field studies of information workers quantify the recovery cost: after a significant
interruption, it takes on the order of **23 minutes** to fully re-engage with the original task,
and interrupted workers compensate by working faster at the price of more stress and frustration.

The planner encodes both findings:

- **10-minute buffers** between consecutive work blocks give residue somewhere to drain — stand
  up, reset, close the loop — instead of carrying it into the next block.
- **Shallow work is batched into at most two windows.** Every sprinkle of "just one email" between
  deep tasks is a residue event plus a ~23-minute refocus tax. Two batches means at most two
  context-switch penalties per day instead of a dozen.

## 5. Maker's schedule — why deep blocks go earliest

Paul Graham's essay "Maker's Schedule, Manager's Schedule" (2009) explains why a single meeting
can destroy an afternoon: makers operate in units of half a day at minimum, because "a single
meeting can blow a whole afternoon, by breaking it into two pieces each too small to do anything
hard in." The planner therefore front-loads deep blocks into the earliest hours — before the
manager-schedule world wakes up and starts fragmenting the calendar — and pushes shallow batches
to late morning and end of day, where fragmentation does the least damage.

## Sources

1. Cal Newport, *Deep Work: Rules for Focused Success in a Distracted World* (Grand Central, 2016) — the deep/shallow definitions, the deep work hypothesis, the recent-graduate heuristic, the 4-hour claim.
2. Sophie Leroy, "Why is it so hard to do my work? The challenge of attention residue when switching between work tasks," *Organizational Behavior and Human Decision Processes* 109(2), 2009.
3. Gloria Mark, Daniela Gudith, and Ulrich Klocke, "The Cost of Interrupted Work: More Speed and Stress," *Proceedings of CHI 2008* — the ~23-minute refocus finding popularized from Mark's research program.
4. K. Anders Ericsson, Ralf Th. Krampe, and Clemens Tesch-Römer, "The Role of Deliberate Practice in the Acquisition of Expert Performance," *Psychological Review* 100(3), 1993 — the ~4-hour daily limit on deliberate practice.
5. Mihaly Csikszentmihalyi, *Flow: The Psychology of Optimal Experience* (Harper & Row, 1990) — absorption, the cost of entry into flow, why long blocks outperform fragments.
6. Paul Graham, "Maker's Schedule, Manager's Schedule" (paulgraham.com, 2009) — half-day units of maker time; why meetings fragment afternoons.

## references/shallow_work_budget.md (inlined)

# The Shallow-Work Budget — The 30-50% Band, Saying No, and the Shutdown Ritual

> Reference for `shallow_work_auditor.py` and the Step-4 shutdown ritual. Why shallow work gets
> an explicit percentage budget, how to enforce it (batching, refusal), and why the day must be
> closed with a ritual rather than simply stopped.

## 1. The 30-50% band

Newport's prescription in *Deep Work* (Rule #4, "Drain the Shallows") is to confront shallow work
quantitatively: decide, ideally with whoever you answer to, **what fraction of your time should go
to shallow work — and hold the line**. His reported experience: for almost anyone in a
non-entry-level knowledge role, the honest answer lands in the **30-50% band**. Below 30% is
usually fantasy (organizations run on some coordination overhead); consistently above 50% means
the role is being consumed by work "easy to replicate" and the deep output that justifies the
seat is quietly starving.

The auditor's `--budget` default of 50 is deliberately the *top* of the band — the most permissive
defensible line. `OVER-BUDGET` (exit 2) at 50% is not a style warning; it means the day as listed
cannot contain the deep work that matters, so something must be cut, batched, or delegated
*before* a schedule is built. Budgeting after scheduling is how shallow work wins.

## 2. The recent-graduate heuristic

Classifying honestly is the hard part — everything feels important to the person doing it. Newport's
forcing question, printed by the auditor for every shallow item:

> **"How long would it take (in months) to train a smart recent college graduate with no
> specialized training in my field to complete this task?"**

Months of training → the task leverages hard-won expertise → probably deep. Days or weeks → the
task is shallow *regardless of how urgent, social, or visible it is*. The question works because
it strips away urgency and identity and asks only about the skill embedded in the work.

## 3. What time audits actually find

Self-estimates of deep time are systematically inflated, which is why the auditor computes the
share from declared minutes instead of asking for a feeling:

- **RescueTime's** analyses of anonymized knowledge-worker data found users averaging only about
  **2 hours 48 minutes of productive device time per day**, checking email or IM roughly every
  6 minutes, and getting long uninterrupted focus stretches rarely — most days contained no block
  of more than an hour without a communication check.
- **Atlassian's** workplace research aggregates put the average worker at **~62 meetings a month**,
  with half of surveyed workers rating many of them unnecessary, and inbox/context-switch overhead
  consuming a large share of nominal working hours.

The pattern across both: unbudgeted shallow work does not stay small; it metastasizes to fill
whatever attention is left unclaimed. Hence: budget first, then schedule.

## 4. Saying no and batching — enforcing the budget

Three enforcement moves, in order of leverage:

1. **Refuse.** The budget gives the refusal a number: "that puts me over my shallow budget this
   week" is a policy, not a mood. Newport pairs this with fixed-schedule productivity — a hard
   stop makes every yes visibly displace something.
2. **Batch.** Shallow work that survives triage is consolidated into at most two windows (the
   planner enforces this), converting many context switches into two. Leslie Perlow's field
   experiments — from "quiet time" studies with software engineers to the **predictable time off**
   program run with Boston Consulting Group teams (*HBR*, "Making Time Off Predictable — and
   Required," 2009) — showed that even elite always-on teams could carve out protected,
   communication-free periods and see collaboration, satisfaction, and work quality *improve*.
   Protection works when it is scheduled and collectively respected, not heroic.
3. **Delegate or automate.** Anything a recent graduate could learn in days is a candidate.

## 5. The shutdown ritual — why closing loops works

Newport's rule: end every workday with a **shutdown ritual** — review every open loop, capture it
into a trusted plan (today's incompletes get a home on tomorrow's list or the calendar), glance at
the next day, and mark completion with a fixed phrase ("shutdown complete"). No work thoughts
after the phrase.

The mechanism is Zeigarnik's classic finding (1927) that **interrupted and unfinished tasks
intrude on memory far more than finished ones** — open loops keep firing. Masicampo and
Baumeister's follow-up (2011) supplies the crucial refinement: unfulfilled goals stop intruding
**not only when completed, but as soon as a specific plan for them is made**. The shutdown ritual
is that plan-making, done in batch at day's end: it purchases a genuinely recovered evening, and
recovery is what refills the capacity the 4-hour ceiling spends. Skipping the ritual leaks
rumination into the evening and taxes tomorrow's first — best — deep block.

The `assets/shutdown_checklist.md` template operationalizes exactly this sequence, and
`focus_session_logger.py status` gives the ritual its review step: hours banked this week vs the
target, and the streak worth protecting.

## Sources

1. Cal Newport, *Deep Work*, Rule #4 "Drain the Shallows" (Grand Central, 2016) — the shallow-work budget, the 30-50% band, the recent-graduate question, and the shutdown ritual ("shutdown complete").
2. Bluma Zeigarnik, "Über das Behalten von erledigten und unerledigten Handlungen" ("On Finished and Unfinished Tasks"), *Psychologische Forschung* 9, 1927 — unfinished tasks intrude on memory.
3. E. J. Masicampo and Roy F. Baumeister, "Consider It Done! Plan Making Can Eliminate the Cognitive Effects of Unfulfilled Goals," *Journal of Personality and Social Psychology* 101(4), 2011 — making a plan quiets the loop without finishing the task.
4. RescueTime research reports on knowledge-worker attention (rescuetime.com/blog) — ~2h48m of daily productive device time; communication checks about every 6 minutes; rarity of hour-plus focus stretches.
5. Leslie A. Perlow and Jessica L. Porter, "Making Time Off Predictable — and Required," *Harvard Business Review*, October 2009 (and Perlow, *Sleeping with Your Smartphone*, HBR Press, 2012) — predictable, protected off-time improves both wellbeing and output.
6. Atlassian, "You Waste a Lot of Time at Work" workplace research (atlassian.com/time-wasting-at-work-infographic) — meeting load (~62/month) and the cost of unnecessary coordination overhead.

## references/time_blocking_method.md (inlined)

# The Time-Blocking Method — Plan Every Minute, Revise Without Guilt

> Reference for `time_block_planner.py`. The mechanics of turning a task list into a
> time-blocked day: why every minute gets a job, how big blocks should be, why buffers and
> revision are part of the method (not failures of it), and why the day needs a hard stop.

## 1. Plan every minute

Newport's core scheduling rule: **give every minute of the workday a job.** At the start of the
day (or the evening before), divide the hours into blocks and assign each block to an activity —
including lunch, buffers, and an explicit "flex" block. The point is not rigidity; it is that an
unassigned minute defaults to the path of least resistance, which is almost always shallow:
inboxes, feeds, "quick checks."

Newport's own estimate from years of running this system: a time-blocked hour is worth roughly
**1.5-2x** an unstructured hour of the same nominal work, because decisions about *what to do
next* are made once, in batch, instead of continuously under depletion.

The planner enforces this literally: its output timeline is gap-free from `--start` to `--end`.
Anything not claimed by a deep block, shallow batch, buffer, or lunch becomes a named **flex
block** — scheduled slack, not accidental drift.

## 2. Block sizes

- **Deep blocks: 90 minutes minimum.** Entry into real concentration is slow (see the canon
  reference on flow and attention residue); a 30-minute "deep" block spends most of itself
  ramping. The planner widens any deep task below 90 minutes up to the floor and says so.
- **Shallow batches: consolidated, not sprinkled.** Shallow tasks are individually small; their
  cost is the switch, not the task. Batching them into one late-morning and one end-of-day window
  converts a dozen context switches into two.
- **Buffers: 10 minutes between work blocks.** Attention residue needs somewhere to drain.
  Buffers are also where the tiny physical resets live — stand up, water, close the previous
  block's tabs.

## 3. Implementation intentions — why written blocks beat willpower

The psychology underneath time-blocking is Gollwitzer's research on **implementation intentions**
(1999): plans of the form "at time X in situation Y, I will do Z" dramatically outperform bare
goal intentions ("I'll write the spec this week"). Meta-analytic effect sizes are medium-to-large
(d ≈ .65 across ~94 studies in Gollwitzer & Sheeran's later review). A time-block is exactly an
implementation intention: the when and where are pre-decided, so the depleted 2 p.m. self doesn't
renegotiate the plan — it just follows it.

Nir Eyal (*Indistractable*) builds his "timeboxing" chapter on the same foundation and adds the
inversion that matters for auditing: **"you can't call something a distraction unless you know
what it distracted you from."** Without a time-blocked plan there is no such thing as
off-plan behavior — which is why the planner runs *after* the shallow audit has decided what
deserves time at all.

## 4. Rescheduling without guilt

Every practitioner's day breaks by mid-morning. Newport's rule (*The Time-Block Planner*): the
plan's value survives its own destruction. When a block is blown up — an incident, an overrun, a
surprise call — you do not abandon the system; you **redraw the remaining blocks at the next free
moment**. His planner pages literally provide columns for multiple revisions of the same day. The
goal, in his words, is not to win a fight against a changing schedule; it is "to maintain, at all
times, a thoughtful say in what you're doing with your time going forward."

Two disciplines follow:

1. **Revision is normal.** Re-run the planner with the surviving tasks and the current time as
   `--start`. Same rules, shorter day.
2. **Overflow is a decision, not an accident.** If the redrawn day no longer fits, something gets
   deferred by name. The planner's exit-2 overflow refusal forces that choice to be explicit.

## 5. Fixed-schedule productivity — the hard stop

Newport's "fixed-schedule productivity" (first described on his Study Hacks blog, later formalized
in *Deep Work*, Rule #4): **fix the endpoint of the workday first — then work backward from it.**
The hard stop functions as a forcing constraint: it makes shallow-work budgets real, forces
ruthless triage of commitments, and converts "I'll just stay late" from a safety valve into a
visible system failure.

Parkinson's observation (*The Economist*, 1955) — "work expands so as to fill the time available
for its completion" — is the mechanism the hard stop exploits in reverse: bounded time compresses
work back toward its true size. This is why `--end` in the planner is immovable and why shallow
overflow past it is a refusal (exit 2, naming what to defer) rather than a silent extension of the
evening.

## Sources

1. Cal Newport, *The Time-Block Planner: A Daily Method for Deep Work in a Distracted World* (Portfolio, 2020) — plan every minute, revision columns, the 1.5-2x estimate.
2. Cal Newport, *Deep Work*, Rule #4 "Drain the Shallows" (Grand Central, 2016) — schedule every minute; fixed-schedule productivity as a forcing function.
3. Cal Newport, "Fixed-Schedule Productivity: How I Accomplish a Large Amount of Work in a Small Number of Work Hours" (Study Hacks blog, calnewport.com, 2008) — the original formulation of the hard stop.
4. Peter M. Gollwitzer, "Implementation Intentions: Strong Effects of Simple Plans," *American Psychologist* 54(7), 1999; and Gollwitzer & Sheeran, "Implementation Intentions and Goal Achievement: A Meta-analysis," *Advances in Experimental Social Psychology* 38, 2006.
5. Nir Eyal, *Indistractable: How to Control Your Attention and Choose Your Life* (BenBella, 2019) — the timeboxing chapter; "you can't call something a distraction unless you know what it distracted you from."
6. C. Northcote Parkinson, "Parkinson's Law," *The Economist*, November 1955 — work expands to fill the time available.
7. Paul Graham, "Maker's Schedule, Manager's Schedule" (paulgraham.com, 2009) — why deep blocks must be defended as contiguous half-day units.

## assets/example_time_block_plan.md (inlined)

# Worked Example — A Full Deep-Work Day (Audit → Plan → Mid-Day Revision → Shutdown)

> A complete pass through the `deep-work` skill for one realistic day, showing the exact script
> invocations and their outputs, including the mid-day revision that every real day eventually needs.

## The raw task list (as the user gave it)

- Write the Q3 product spec — ~2h, the week's most important output
- Design the onboarding flow — ~1.5h
- Email sweep — 30 min
- Team status update — 20 min
- Expense report — 15 min

Day: 08:30 hard start, 17:00 hard stop, lunch 12:30.

## Step 1 — Shallow audit

```bash
python scripts/shallow_work_auditor.py \
  --task "Write Q3 product spec:120" \
  --task "Design onboarding flow:90" \
  --task "Email sweep:30" \
  --task "Team status update:20" \
  --task "Expense report:15" \
  --budget 50
```

Result: `Write Q3 product spec` and `Design onboarding flow` classify DEEP (write/design signals);
the other three classify SHALLOW (email/status/expense signals). Shallow share = 65 of 275 min =
**23.6% vs a 50% budget → WITHIN-BUDGET (exit 0)**. The forcing question printed for each shallow
item confirmed none of them deserves a promotion to deep. Proceed.

## Step 2 — The plan

```bash
python scripts/time_block_planner.py --start 08:30 --end 17:00 --lunch 12:30 \
  --task "Write Q3 product spec:120:deep" \
  --task "Design onboarding flow:90:deep" \
  --task "Email sweep:30:shallow" \
  --task "Team status update:20:shallow" \
  --task "Expense report:15:shallow"
```

| Start | End | Block | Mode |
|-------|-----|-------|------|
| 08:30 | 10:30 | DEEP — Write Q3 product spec | DEEP |
| 10:30 | 10:40 | Buffer — stand up, reset | BUFFER |
| 10:40 | 12:10 | DEEP — Design onboarding flow | DEEP |
| 12:10 | 12:20 | Buffer — stand up, reset | BUFFER |
| 12:20 | 12:30 | Flex — reset, no inputs | FLEX |
| 12:30 | 13:00 | Lunch — away from the desk | BREAK |
| 13:00 | 13:50 | SHALLOW batch (late morning) — Email sweep · Team status update | SHALLOW |
| 13:50 | 16:45 | Flex — overflow absorber | FLEX |
| 16:45 | 17:00 | SHALLOW batch (end of day) — Expense report | SHALLOW |

Deep 3h30 / 4h cap · Shallow 1h05 · Flex 3h05 · Buffers 20min

Reading the plan: both deep blocks own the morning — the best hours — before the manager-schedule
world wakes up. Shallow work exists in exactly two windows. The big afternoon flex block is not
waste; it is where meetings, overruns, and surprises land without touching the deep blocks.

## The revision (because the day broke, as days do)

At 10:15 an incident call ate the rest of the spec block. The rule: **revise, don't abandon.**
At 11:00, re-plan the remaining day with what actually survives:

```bash
python scripts/time_block_planner.py --start 11:00 --end 17:00 --lunch 12:30 \
  --task "Finish Q3 product spec:90:deep" \
  --task "Email sweep:30:shallow" \
  --task "Team status update:20:shallow" \
  --task "Expense report:15:shallow"
```

The onboarding-flow design moved to tomorrow's first block — named and deferred, not silently
squeezed into the evening. The redrawn day still has one protected 90-minute deep block, and the
hard stop did not move.

## Step 3 — Log what actually happened

```bash
python scripts/focus_session_logger.py log --minutes 75 --label "Q3 product spec (pre-incident)"
python scripts/focus_session_logger.py log --minutes 90 --label "Q3 product spec (finish)"
python scripts/focus_session_logger.py status --target 15
```

2h45 banked today. The week's ledger, not memory, decides whether the 15-hour target is on track.

## Step 4 — Shutdown

Run `assets/shutdown_checklist.md`: the deferred design block is already on tomorrow's plan, the
incident follow-up is captured as a task, tomorrow's first block is confirmed. **"Shutdown
complete."** No work thoughts after the phrase.

## assets/shutdown_checklist.md (inlined)

# End-of-Day Shutdown Ritual — Checklist Template

> Run this at the hard stop, every working day. The ritual exists because unfinished tasks keep
> firing in memory until they either finish or get a concrete plan — and a plan is enough
> (Zeigarnik; Masicampo & Baumeister). Ten minutes here buys a recovered evening and protects
> tomorrow's first deep block. Copy this file into your notes system, or fill it in place.

**Date:** ____________  **Hard stop:** ____________

## 1. Capture every open loop

Sweep every place a commitment can hide. Nothing stays only in your head.

- [ ] Inbox — no unread message that represents an action I haven't captured
- [ ] Chat (Slack/Teams/etc.) — same standard as email
- [ ] Notes and scratch files from today — actions extracted
- [ ] The day's time-block plan — every unfinished block accounted for

Open loops captured (task + where it now lives):

| Open loop | Captured to (tomorrow's list / calendar / project plan) |
|---|---|
|  |  |
|  |  |
|  |  |

## 2. Give every incomplete a plan

For each item above: either it has a **time block tomorrow**, a **calendar date**, or an explicit
**deferred / dropped** decision. "I'll get to it" is not a plan — a plan names when.

- [ ] Every incomplete has a when, or a conscious "not doing this"

## 3. Glance at tomorrow

- [ ] Calendar checked — no surprise that should reshape tomorrow's blocks
- [ ] Tomorrow's **first deep block** is chosen and written down:

  **Tomorrow, first block:** ____________________________________________

## 4. Bank today's evidence

- [ ] Focus sessions logged (`focus_session_logger.py log ...`)
- [ ] Weekly status glanced at (`focus_session_logger.py status`) — hours vs target, streak intact

## 5. Close

- [ ] Say the closing phrase, out loud or written: **"Shutdown complete."**

After the phrase: no email, no chat, no "quick checks." If a work thought surfaces tonight, the
answer is already true — *it's captured, it has a plan, shutdown is complete.*

## scripts/focus_session_logger.py (inlined — save as focus_session_logger.py to run)

```python
#!/usr/bin/env python3
"""focus_session_logger.py — JSON-backed focus-session log: deep hours this week, streaks, targets.

You cannot improve a deep-work practice you do not measure. This script keeps a tiny local
ledger of focus sessions and answers two questions:

  status  — how many deep hours this week (ISO week, Mon-Sun) vs --target (default 15)?
  streak  — how many consecutive days (ending today, with a one-day grace) have at least
            one logged session?

Subcommands:
  log     --minutes N --label X [--date YYYY-MM-DD]   append one focus session
  status  [--target HOURS] [--date YYYY-MM-DD]        this week's deep hours vs target
  streak  [--date YYYY-MM-DD]                         consecutive-day streak

State lives in a single JSON file (--state, default ~/.deep-work/sessions.json), created on
demand. Writes are atomic (tmp file + os.replace) so a crash never corrupts the ledger.
The top-level --sample flag prints a canned status report WITHOUT touching disk.

NO LLM CALLS. Stdlib only. Deterministic given the same state file and --date.

Exit codes:
  0  success (log appended / report printed)
  1  usage error, bad date, or unreadable/corrupt state file

Usage:
    python focus_session_logger.py log --minutes 90 --label "Write product spec"
    python focus_session_logger.py status --target 15
    python focus_session_logger.py streak
    python focus_session_logger.py --sample
"""

import argparse
import datetime as dt
import json
import os
import sys
import tempfile
from typing import Any, Dict, List, Tuple

DEFAULT_STATE = os.path.join(os.path.expanduser("~"), ".deep-work", "sessions.json")
DEFAULT_TARGET_HOURS = 15.0


def parse_date(value: str, flag: str) -> dt.date:
    try:
        return dt.date.fromisoformat(value)
    except ValueError:
        raise ValueError(f"{flag} must be YYYY-MM-DD, got: {value!r}")


def load_state(path: str) -> Dict[str, Any]:
    if not os.path.exists(path):
        return {"sessions": []}
    try:
        with open(path, "r", encoding="utf-8") as f:
            state = json.load(f)
    except (OSError, json.JSONDecodeError) as exc:
        raise ValueError(f"cannot read state file {path}: {exc}")
    if not isinstance(state, dict) or not isinstance(state.get("sessions"), list):
        raise ValueError(f"state file {path} is not a valid session ledger")
    return state


def save_state(path: str, state: Dict[str, Any]) -> None:
    """Atomic write: temp file in the same directory, then os.replace."""
    directory = os.path.dirname(os.path.abspath(path))
    os.makedirs(directory, exist_ok=True)
    fd, tmp = tempfile.mkstemp(prefix=".sessions-", suffix=".tmp", dir=directory)
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            json.dump(state, f, indent=2)
            f.write("\n")
        os.replace(tmp, path)
    except BaseException:
        if os.path.exists(tmp):
            os.unlink(tmp)  # noqa: SEC-AUDITOR (removes its own temp file after a failed atomic write)
        raise


def week_bounds(day: dt.date) -> Tuple[dt.date, dt.date]:
    monday = day - dt.timedelta(days=day.weekday())
    return monday, monday + dt.timedelta(days=6)


def cmd_log(state: Dict[str, Any], minutes: int, label: str, day: dt.date) -> Dict[str, Any]:
    state["sessions"].append({"date": day.isoformat(), "minutes": minutes, "label": label})
    total_today = sum(s["minutes"] for s in state["sessions"] if s["date"] == day.isoformat())
    return {"logged": {"date": day.isoformat(), "minutes": minutes, "label": label},
            "sessions_total": len(state["sessions"]),
            "minutes_today": total_today}


def cmd_status(state: Dict[str, Any], target_hours: float, day: dt.date) -> Dict[str, Any]:
    monday, sunday = week_bounds(day)
    week = [s for s in state["sessions"]
            if monday.isoformat() <= s["date"] <= sunday.isoformat()]
    minutes = sum(s["minutes"] for s in week)
    hours = round(minutes / 60.0, 2)
    by_day: Dict[str, int] = {}
    for s in week:
        by_day[s["date"]] = by_day.get(s["date"], 0) + s["minutes"]
    remaining = round(max(0.0, target_hours - hours), 2)
    on_track = hours >= target_hours
    return {
        "week": f"{monday.isoformat()} .. {sunday.isoformat()}",
        "as_of": day.isoformat(),
        "sessions_this_week": len(week),
        "deep_hours_this_week": hours,
        "target_hours": target_hours,
        "remaining_hours": remaining,
        "on_track": on_track,
        "by_day_minutes": dict(sorted(by_day.items())),
        "headline": (f"{hours}h of deep work this week vs a {target_hours:g}h target — "
                     + ("target met. Protect the streak."
                        if on_track else f"{remaining}h still to block.")),
    }


def cmd_streak(state: Dict[str, Any], day: dt.date) -> Dict[str, Any]:
    days = {s["date"] for s in state["sessions"]}
    cursor = day
    if cursor.isoformat() not in days:          # one-day grace: today not logged yet
        cursor = cursor - dt.timedelta(days=1)
    streak = 0
    while cursor.isoformat() in days:
        streak += 1
        cursor = cursor - dt.timedelta(days=1)
    return {
        "as_of": day.isoformat(),
        "streak_days": streak,
        "headline": (f"{streak} consecutive day(s) with at least one focus session."
                     if streak else "No active streak — one 90-minute block today starts it."),
    }


def render_human(kind: str, r: Dict[str, Any]) -> str:
    out: List[str] = []
    if kind == "log":
        s = r["logged"]
        out.append(f"Logged: {s['minutes']} min — \"{s['label']}\" on {s['date']}")
        out.append(f"  Today so far: {r['minutes_today']} min · Ledger total: {r['sessions_total']} session(s)")
    elif kind == "status":
        out.append(f"Deep-Work Status — week {r['week']} (as of {r['as_of']})")
        out.append("=" * 64)
        tail = "ON TRACK" if r["on_track"] else f"{r['remaining_hours']}h remaining"
        out.append(f"  Deep hours: {r['deep_hours_this_week']}h / {r['target_hours']:g}h target   ({tail})")
        for d, m in r["by_day_minutes"].items():
            out.append(f"    {d}: {m} min")
        out.append(f"  {r['headline']}")
    else:  # streak
        out.append(f"Deep-Work Streak (as of {r['as_of']})")
        out.append("=" * 64)
        out.append(f"  {r['headline']}")
    return "\n".join(out)


SAMPLE_STATUS = {
    "kind": "status",
    "sample": True,
    "week": "2026-07-13 .. 2026-07-19",
    "as_of": "2026-07-16",
    "deep_hours_this_week": 8.5,
    "target_hours": 15.0,
    "on_track": False,
    "remaining_hours": 6.5,
    "by_day_minutes": {"2026-07-13": 120, "2026-07-14": 180,
                       "2026-07-15": 90, "2026-07-16": 120},
    "streak_days": 4,
    "headline": "8.5h of deep work this week vs a 15h target — 6.5h still to block.",
}

SAMPLE_REPORT = """Deep-Work Status — week 2026-07-13 .. 2026-07-19 (sample, no disk touched)
================================================================
  Deep hours: 8.5h / 15h target   (6.5h remaining)
    2026-07-13: 120 min
    2026-07-14: 180 min
    2026-07-15: 90 min
    2026-07-16: 120 min
  8.5h of deep work this week vs a 15h target — 6.5h still to block.
  Streak: 4 consecutive day(s) with at least one focus session."""


def main(argv: List[str]) -> int:
    p = argparse.ArgumentParser(
        description="JSON-backed focus-session log: deep hours this week, streaks, targets.",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog=("Exit codes:\n"
                "  0  success (log appended / report printed)\n"
                "  1  usage error, bad date, or unreadable/corrupt state file"),
    )
    p.add_argument("--state", default=DEFAULT_STATE,
                   help=f"Path to the JSON ledger (default {DEFAULT_STATE})")
    p.add_argument("--sample", action="store_true",
                   help="Print a canned status report without touching disk")
    p.add_argument("--json", action="store_true",
                   help="Emit JSON instead of the report (also honored with --sample)")
    common = argparse.ArgumentParser(add_help=False)
    common.add_argument("--json", action="store_true", help="Emit JSON instead of the report")
    sub = p.add_subparsers(dest="cmd")

    p_log = sub.add_parser("log", help="Append one focus session", parents=[common])
    p_log.add_argument("--minutes", type=int, required=True, help="Session length in minutes")
    p_log.add_argument("--label", default="deep work", help="What the session was spent on")
    p_log.add_argument("--date", help="Session date YYYY-MM-DD (default today)")

    p_status = sub.add_parser("status", help="This week's deep hours vs target", parents=[common])
    p_status.add_argument("--target", type=float, default=DEFAULT_TARGET_HOURS,
                          help=f"Weekly deep-hours target (default {DEFAULT_TARGET_HOURS:g})")
    p_status.add_argument("--date", help="As-of date YYYY-MM-DD (default today)")

    p_streak = sub.add_parser("streak", help="Consecutive days with at least one session", parents=[common])
    p_streak.add_argument("--date", help="As-of date YYYY-MM-DD (default today)")

    args = p.parse_args(argv)

    if args.sample:
        if args.json:
            print(json.dumps(SAMPLE_STATUS, indent=2))
        else:
            print(SAMPLE_REPORT)
        return 0
    if not args.cmd:
        p.print_help()
        print("\nerror: a subcommand is required (log / status / streak) or --sample",
              file=sys.stderr)
        return 1

    try:
        day = parse_date(args.date, "--date") if getattr(args, "date", None) else dt.date.today()
        state = load_state(args.state)
        if args.cmd == "log":
            if args.minutes <= 0:
                raise ValueError("--minutes must be a positive integer")
            result = cmd_log(state, args.minutes, args.label, day)
            save_state(args.state, state)
        elif args.cmd == "status":
            result = cmd_status(state, args.target, day)
        else:
            result = cmd_streak(state, day)
    except ValueError as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 1

    if args.json:
        print(json.dumps(result, indent=2))
    else:
        print(render_human(args.cmd, result))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
```

## scripts/shallow_work_auditor.py (inlined — save as shallow_work_auditor.py to run)

```python
#!/usr/bin/env python3
"""shallow_work_auditor.py — Classify tasks deep vs shallow and audit the shallow share against a budget.

Encodes Cal Newport's shallow-work budget discipline:

  1. Every task is classified DEEP or SHALLOW by keyword heuristics on its name:
       shallow signals: email, inbox, slack, status, standup, meeting, expense, invoice,
                        scheduling, calendar, admin, paperwork, timesheet, errand, triage
       deep signals:    write, draft, design, code, build, research, analyze, study,
                        architect, prototype, prove, strategy, model
     A tie (or no signal at all) counts as SHALLOW — depth must be claimed deliberately.
     Override any task with an explicit :deep or :shallow suffix; the suffix always wins.
  2. The shallow share of total hours is compared against --budget percent (default 50 —
     the top of Newport's 30-50 percent band for most knowledge roles).
  3. For every shallow item, the forcing question is printed:
       "How long would it take to train a smart recent graduate to do this?"
     Months of training -> it is probably deep; days or weeks -> it is shallow. Batch it,
     delegate it, or say no to it.

Verdicts:
  WITHIN-BUDGET  (exit 0)  shallow share <= budget
  OVER-BUDGET    (exit 2)  shallow share  > budget — cut, batch, or delegate before planning the day

NO LLM CALLS. Deterministic keyword scoring. Identical inputs, identical verdict.

Exit codes:
  0  WITHIN-BUDGET
  1  usage / input error (bad task spec)
  2  OVER-BUDGET

Usage:
    python shallow_work_auditor.py --task "Write investor update:60" \\
        --task "Email triage:45" --task "Analyze churn cohort:90:deep" --budget 50
    python shallow_work_auditor.py --sample
    python shallow_work_auditor.py --sample --json
"""

import argparse
import json
import re
import sys
from typing import Any, Dict, List

SHALLOW_KEYWORDS = [
    "email", "inbox", "slack", "status", "standup", "meeting", "expense", "invoice",
    "scheduling", "schedule", "calendar", "admin", "paperwork", "timesheet", "errand",
    "triage",
]
DEEP_KEYWORDS = [
    "write", "writing", "draft", "design", "code", "coding", "program", "build",
    "research", "analyze", "analysis", "study", "architect", "prototype", "prove",
    "strategy", "model",
]

FORCING_QUESTION = ('How long would it take to train a smart recent graduate to do "{name}"? '
                    "Days or weeks -> shallow: batch it, delegate it, or say no.")


def parse_task(spec: str) -> Dict[str, Any]:
    """Accepts "name:minutes" (heuristic classifies) or "name:minutes:deep|shallow" (override)."""
    parts = spec.rsplit(":", 2)
    override = None
    if len(parts) == 3 and parts[2].strip().lower() in ("deep", "shallow"):
        name, minutes_s, override = parts[0], parts[1], parts[2].strip().lower()
    else:
        parts = spec.rsplit(":", 1)
        if len(parts) != 2:
            raise ValueError(f'task must be "name:minutes[:deep|shallow]", got: {spec!r}')
        name, minutes_s = parts
    name, minutes_s = name.strip(), minutes_s.strip()
    if not name:
        raise ValueError(f"task name is empty in: {spec!r}")
    if not minutes_s.isdigit() or int(minutes_s) <= 0:
        raise ValueError(f"task minutes must be a positive integer in: {spec!r}")
    return {"name": name, "minutes": int(minutes_s), "override": override}


def classify(name: str) -> Dict[str, Any]:
    lowered = name.lower()
    deep_hits = [k for k in DEEP_KEYWORDS if re.search(rf"\b{re.escape(k)}\b", lowered)]
    shallow_hits = [k for k in SHALLOW_KEYWORDS if re.search(rf"\b{re.escape(k)}\b", lowered)]
    if len(deep_hits) > len(shallow_hits):
        mode, why = "deep", f"deep signals: {', '.join(deep_hits)}"
    elif shallow_hits:
        mode, why = "shallow", f"shallow signals: {', '.join(shallow_hits)}"
    else:
        mode, why = "shallow", "no signal — unclassified counts as shallow; claim :deep explicitly if wrong"
    return {"mode": mode, "why": why}


def audit(tasks: List[Dict[str, Any]], budget_pct: float) -> Dict[str, Any]:
    items = []
    for t in tasks:
        if t["override"]:
            mode, why = t["override"], f"explicit :{t['override']} override"
        else:
            c = classify(t["name"])
            mode, why = c["mode"], c["why"]
        item = {"name": t["name"], "minutes": t["minutes"], "mode": mode, "why": why}
        if mode == "shallow":
            item["forcing_question"] = FORCING_QUESTION.format(name=t["name"])
        items.append(item)

    total = sum(i["minutes"] for i in items)
    shallow_min = sum(i["minutes"] for i in items if i["mode"] == "shallow")
    deep_min = total - shallow_min
    share = round(100.0 * shallow_min / total, 1) if total else 0.0
    verdict = "WITHIN-BUDGET" if share <= budget_pct else "OVER-BUDGET"
    return {
        "items": items,
        "total_minutes": total,
        "deep_minutes": deep_min,
        "shallow_minutes": shallow_min,
        "shallow_share_pct": share,
        "budget_pct": budget_pct,
        "verdict": verdict,
        "headline": (
            f"Shallow work is {share}% of the day against a {budget_pct:.0f}% budget. "
            + ("Within budget — protect the deep hours you just earned."
               if verdict == "WITHIN-BUDGET"
               else "Over budget — cut, batch, or delegate shallow items before planning the day.")
        ),
    }


def render_human(r: Dict[str, Any]) -> str:
    out: List[str] = []
    out.append("Shallow-Work Audit (deep vs shallow, share vs budget)")
    out.append("=" * 64)
    out.append("")
    out.append("| Task | Min | Mode | Basis |")
    out.append("|------|-----|------|-------|")
    for i in r["items"]:
        out.append(f"| {i['name']} | {i['minutes']} | {i['mode'].upper()} | {i['why']} |")
    out.append("")
    out.append(f"  Deep {r['deep_minutes']} min · Shallow {r['shallow_minutes']} min · "
               f"Shallow share {r['shallow_share_pct']}% vs budget {r['budget_pct']:.0f}%")
    out.append("")
    out.append(f"  VERDICT: {r['verdict']}")
    out.append(f"  {r['headline']}")
    shallow_items = [i for i in r["items"] if i["mode"] == "shallow"]
    if shallow_items:
        out.append("")
        out.append("  The forcing question, per shallow item:")
        for i in shallow_items:
            out.append(f"    - {i['forcing_question']}")
    return "\n".join(out)


SAMPLE_TASKS = [
    "Write investor update:60",
    "Analyze churn cohort:90:deep",
    "Email triage:45",
    "Slack catch-up:30",
    "Expense report:20",
    "Team scheduling:15",
]


def main(argv: List[str]) -> int:
    p = argparse.ArgumentParser(
        description="Classify tasks deep vs shallow and audit the shallow share against a budget.",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog=("Exit codes:\n"
                "  0  WITHIN-BUDGET — shallow share <= --budget\n"
                "  1  usage / input error\n"
                "  2  OVER-BUDGET — shallow share > --budget; cut, batch, or delegate first"),
    )
    p.add_argument("--task", action="append", default=[],
                   help='Repeatable: "name:minutes" (heuristic) or "name:minutes:deep|shallow" (override)')
    p.add_argument("--budget", type=float, default=50.0,
                   help="Shallow budget as percent of total time (default 50 — top of the 30-50 band)")
    p.add_argument("--json", action="store_true", help="Emit JSON instead of the table")
    p.add_argument("--sample", action="store_true", help="Run the embedded sample task list")
    args = p.parse_args(argv)

    if args.sample:
        args.task = SAMPLE_TASKS
    if not args.task:
        p.print_help()
        print("\nerror: at least one --task is required (or --sample)", file=sys.stderr)
        return 1
    if not 0 < args.budget <= 100:
        print("error: --budget must be in (0, 100]", file=sys.stderr)
        return 1
    try:
        tasks = [parse_task(s) for s in args.task]
    except ValueError as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 1

    result = audit(tasks, args.budget)
    if args.json:
        print(json.dumps(result, indent=2))
    else:
        print(render_human(result))
    return 0 if result["verdict"] == "WITHIN-BUDGET" else 2


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
```

## scripts/time_block_planner.py (inlined — save as time_block_planner.py to run)

```python
#!/usr/bin/env python3
"""time_block_planner.py — Build a time-blocked day: deep work first, shallow batched, buffers everywhere.

Encodes Cal Newport's time-block planning discipline as deterministic scheduling:

  1. Deep tasks are scheduled FIRST, in the earliest hours of the day (energy-first).
     Each deep task gets a block of at least 90 minutes — shorter blocks never reach depth.
  2. Total deep time is capped at 4 hours (240 min) — the trained practitioner's daily
     ceiling. Demand beyond the cap is not squeezed in; the planner REFUSES (exit 2)
     and names exactly which deep tasks to cut or defer.
  3. Shallow tasks are batched into at most two batches: one late morning (right after
     the deep blocks) and one at the end of the day. A single shallow task goes to the
     end-of-day batch so the morning stays protected.
  4. A 10-minute buffer separates consecutive work blocks (attention residue is real).
  5. An optional --lunch HH:MM inserts a fixed 30-minute break; blocks never straddle it.
  6. Shallow work that spills past --end is an overflow: the planner REFUSES (exit 2)
     and names the overflow instead of silently extending the day.

NO LLM CALLS. Pure arithmetic. Identical inputs always produce the identical plan.

Exit codes:
  0  plan fits — markdown schedule (or --json) emitted
  1  usage / input error (bad time format, bad task spec, end <= start)
  2  refusal — deep demand exceeds the 4-hour cap, or the day overflows --end

Usage:
    python time_block_planner.py --start 08:30 --end 17:00 --lunch 12:30 \\
        --task "Write product spec:120:deep" --task "Email sweep:30:shallow"
    python time_block_planner.py --sample
    python time_block_planner.py --sample --json
"""

import argparse
import json
import sys
from typing import Any, Dict, List, Optional

DEEP_CAP_MIN = 240        # Newport's trained-limit ceiling: ~4 hours of deep work per day
MIN_DEEP_BLOCK = 90       # a deep block shorter than this never reaches depth
BUFFER_MIN = 10           # context-switch buffer between consecutive work blocks
LUNCH_MIN = 30            # fixed lunch break length


def parse_hhmm(value: str, flag: str) -> int:
    parts = value.split(":")
    if len(parts) != 2 or not parts[0].isdigit() or not parts[1].isdigit():
        raise ValueError(f"{flag} must be HH:MM, got: {value!r}")
    h, m = int(parts[0]), int(parts[1])
    if h > 23 or m > 59:
        raise ValueError(f"{flag} out of range: {value!r}")
    return h * 60 + m


def fmt(minutes: int) -> str:
    return f"{minutes // 60:02d}:{minutes % 60:02d}"


def fmt_dur(minutes: int) -> str:
    h, m = divmod(minutes, 60)
    if h and m:
        return f"{h}h{m:02d}"
    if h:
        return f"{h}h"
    return f"{m}min"


def parse_task(spec: str) -> Dict[str, Any]:
    parts = spec.rsplit(":", 2)
    if len(parts) != 3:
        raise ValueError(f'task must be "name:minutes:deep|shallow", got: {spec!r}')
    name, minutes_s, mode = parts[0].strip(), parts[1].strip(), parts[2].strip().lower()
    if not name:
        raise ValueError(f"task name is empty in: {spec!r}")
    if not minutes_s.isdigit() or int(minutes_s) <= 0:
        raise ValueError(f"task minutes must be a positive integer in: {spec!r}")
    if mode not in ("deep", "shallow"):
        raise ValueError(f'task mode must be "deep" or "shallow" in: {spec!r}')
    return {"name": name, "minutes": int(minutes_s), "mode": mode}


def _ev(start: int, end: int, label: str, kind: str) -> Dict[str, Any]:
    return {"start": start, "end": end, "label": label, "kind": kind,
            "minutes": end - start}


def plan(start: int, end: int, tasks: List[Dict[str, Any]],
         lunch: Optional[int]) -> Dict[str, Any]:
    """Return a plan dict. verdict is PLANNED, DEEP-CAP-EXCEEDED, or OVERFLOW."""
    deep = [t for t in tasks if t["mode"] == "deep"]
    shallow = [t for t in tasks if t["mode"] == "shallow"]
    notes: List[str] = []

    # --- 1. Deep blocks: at least 90 min each, earliest hours, capped at 4h total ---
    deep_blocks = []
    for t in deep:
        dur = max(MIN_DEEP_BLOCK, t["minutes"])
        if dur > t["minutes"]:
            notes.append(f'"{t["name"]}" widened from {t["minutes"]} to {dur} min '
                         f"(deep blocks below {MIN_DEEP_BLOCK} min never reach depth).")
        deep_blocks.append({"name": t["name"], "dur": dur})
    total_deep = sum(b["dur"] for b in deep_blocks)
    if total_deep > DEEP_CAP_MIN:
        acc, cut = 0, []
        for b in deep_blocks:
            if acc + b["dur"] <= DEEP_CAP_MIN:
                acc += b["dur"]
            else:
                cut.append(b["name"])
        return {
            "verdict": "DEEP-CAP-EXCEEDED",
            "reason": (f"Deep demand is {fmt_dur(total_deep)} but the trained daily ceiling "
                       f"is {fmt_dur(DEEP_CAP_MIN)}. Depth past the cap is fake depth — "
                       f"cut or defer to another day: " + ", ".join(f'"{n}"' for n in cut)),
            "deep_demand_minutes": total_deep,
            "deep_cap_minutes": DEEP_CAP_MIN,
            "cut_or_defer": cut,
        }

    # --- 2. Shallow batches: at most two (late morning + end of day) ---
    if len(shallow) >= 2:
        n_a = (len(shallow) + 1) // 2
        batch_a, batch_b = shallow[:n_a], shallow[n_a:]
    elif len(shallow) == 1:
        batch_a, batch_b = [], shallow[:]   # single batch goes end-of-day
    else:
        batch_a, batch_b = [], []
    dur_a = sum(t["minutes"] for t in batch_a)
    dur_b = sum(t["minutes"] for t in batch_b)

    # --- 3. Forward pass: deep blocks, then shallow batch A, lunch-aware ---
    events: List[Dict[str, Any]] = []
    ctx = {"lunch": lunch, "lunch_placed": lunch is None}
    cursor = start

    def advance(cursor: int, dur: int, label: str, kind: str) -> int:
        if events and events[-1]["kind"] in ("deep", "shallow"):
            events.append(_ev(cursor, cursor + BUFFER_MIN, "Buffer — stand up, reset", "buffer"))
            cursor += BUFFER_MIN
        if not ctx["lunch_placed"]:
            if cursor >= ctx["lunch"]:
                events.append(_ev(cursor, cursor + LUNCH_MIN, "Lunch — away from the desk", "break"))
                cursor += LUNCH_MIN
                ctx["lunch_placed"] = True
            elif cursor + dur > ctx["lunch"]:
                if ctx["lunch"] > cursor:
                    events.append(_ev(cursor, ctx["lunch"], "Flex — reset, no inputs", "flex"))
                events.append(_ev(ctx["lunch"], ctx["lunch"] + LUNCH_MIN,
                                  "Lunch — away from the desk", "break"))
                cursor = ctx["lunch"] + LUNCH_MIN
                ctx["lunch_placed"] = True
        events.append(_ev(cursor, cursor + dur, label, kind))
        return cursor + dur

    for b in deep_blocks:
        cursor = advance(cursor, b["dur"], f'DEEP — {b["name"]}', "deep")
    if batch_a:
        label_a = "SHALLOW batch (late morning) — " + " · ".join(t["name"] for t in batch_a)
        cursor = advance(cursor, dur_a, label_a, "shallow")

    # --- 4. Backward pass: shallow batch B ends exactly at --end ---
    # The 10-min buffer invariant applies before batch B too: when batch B would
    # directly follow a work block, that buffer is part of the day's budget.
    need_buffer = (BUFFER_MIN if batch_b and events and events[-1]["kind"] in ("deep", "shallow")
                   else 0)
    if cursor + need_buffer + dur_b > end:
        overflow = cursor + need_buffer + dur_b - end
        return {
            "verdict": "OVERFLOW",
            "reason": (f"The day overflows {fmt(end)} by {overflow} min. "
                       + (("Defer shallow work instead of extending the day: "
                           + ", ".join(f'"{t["name"]}"' for t in (batch_b or batch_a)))
                          if (batch_b or batch_a) else
                          "Deep demand alone exceeds the day — trim a deep block or extend --end.")),
            "overflow_minutes": overflow,
            "defer_candidates": [t["name"] for t in (batch_b or batch_a)],
        }
    if need_buffer:
        events.append(_ev(cursor, cursor + BUFFER_MIN, "Buffer — stand up, reset", "buffer"))
        cursor += BUFFER_MIN
    start_b = end - dur_b
    if start_b > cursor:
        if not ctx["lunch_placed"] and cursor <= ctx["lunch"] and ctx["lunch"] + LUNCH_MIN <= start_b:
            if ctx["lunch"] > cursor:
                events.append(_ev(cursor, ctx["lunch"], "Flex — overflow absorber", "flex"))
            events.append(_ev(ctx["lunch"], ctx["lunch"] + LUNCH_MIN,
                              "Lunch — away from the desk", "break"))
            cursor = ctx["lunch"] + LUNCH_MIN
            ctx["lunch_placed"] = True
        if start_b > cursor:
            events.append(_ev(cursor, start_b, "Flex — overflow absorber", "flex"))
    if not ctx["lunch_placed"]:
        notes.append(f"Lunch could not be placed at {fmt(lunch)} without splitting a block — "
                     "move it or shorten a block.")
    if batch_b:
        label_b = "SHALLOW batch (end of day) — " + " · ".join(t["name"] for t in batch_b)
        events.append(_ev(start_b, end, label_b, "shallow"))

    totals = {}
    for e in events:
        totals[e["kind"]] = totals.get(e["kind"], 0) + e["minutes"]
    return {
        "verdict": "PLANNED",
        "start": fmt(start),
        "end": fmt(end),
        "events": [{"start": fmt(e["start"]), "end": fmt(e["end"]),
                    "label": e["label"], "kind": e["kind"], "minutes": e["minutes"]}
                   for e in events],
        "totals_minutes": totals,
        "deep_total_minutes": totals.get("deep", 0),
        "deep_cap_minutes": DEEP_CAP_MIN,
        "notes": notes,
    }


def render_human(r: Dict[str, Any]) -> str:
    out: List[str] = []
    if r["verdict"] != "PLANNED":
        out.append(f"REFUSED — {r['verdict']}")
        out.append("=" * 64)
        out.append(f"  {r['reason']}")
        return "\n".join(out)
    out.append(f"## Time-Block Plan — {r['start']} → {r['end']}")
    out.append("")
    out.append("| Start | End | Block | Mode |")
    out.append("|-------|-----|-------|------|")
    for e in r["events"]:
        out.append(f"| {e['start']} | {e['end']} | {e['label']} | {e['kind'].upper()} |")
    out.append("")
    t = r["totals_minutes"]
    out.append(f"Deep {fmt_dur(t.get('deep', 0))} / {fmt_dur(r['deep_cap_minutes'])} cap · "
               f"Shallow {fmt_dur(t.get('shallow', 0))} · "
               f"Flex {fmt_dur(t.get('flex', 0))} · "
               f"Buffers {fmt_dur(t.get('buffer', 0))}")
    for n in r["notes"]:
        out.append(f"- Note: {n}")
    out.append("")
    out.append("Flex absorbs what the plan didn't foresee — when the day breaks, "
               "revise the blocks; never abandon them.")
    return "\n".join(out)


SAMPLE = {
    "start": "08:30", "end": "17:00", "lunch": "12:30",
    "tasks": [
        "Write product spec:120:deep",
        "Design onboarding flow:90:deep",
        "Email sweep:30:shallow",
        "Team status update:20:shallow",
        "Expense report:15:shallow",
    ],
}


def main(argv: List[str]) -> int:
    p = argparse.ArgumentParser(
        description="Build a time-blocked day: deep work first, shallow batched, buffers everywhere.",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog=("Exit codes:\n"
                "  0  plan fits — schedule emitted\n"
                "  1  usage / input error\n"
                "  2  refusal — deep demand exceeds the 4-hour cap, or the day overflows --end"),
    )
    p.add_argument("--start", help="Day start, HH:MM")
    p.add_argument("--end", help="Day end, HH:MM (hard stop — fixed-schedule productivity)")
    p.add_argument("--task", action="append", default=[],
                   help='Repeatable: "name:minutes:deep|shallow"')
    p.add_argument("--lunch", help="Optional lunch start, HH:MM (fixed 30-min break)")
    p.add_argument("--json", action="store_true", help="Emit JSON instead of markdown")
    p.add_argument("--sample", action="store_true", help="Run the embedded sample day")
    args = p.parse_args(argv)

    if args.sample:
        args.start, args.end = SAMPLE["start"], SAMPLE["end"]
        args.lunch, args.task = SAMPLE["lunch"], SAMPLE["tasks"]
    if not args.start or not args.end or not args.task:
        p.print_help()
        print("\nerror: --start, --end and at least one --task are required (or --sample)",
              file=sys.stderr)
        return 1
    try:
        start = parse_hhmm(args.start, "--start")
        end = parse_hhmm(args.end, "--end")
        lunch = parse_hhmm(args.lunch, "--lunch") if args.lunch else None
        if end <= start:
            raise ValueError("--end must be after --start")
        tasks = [parse_task(s) for s in args.task]
    except ValueError as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 1

    result = plan(start, end, tasks, lunch)
    if args.json:
        print(json.dumps(result, indent=2))
    else:
        print(render_human(result))
    return 0 if result["verdict"] == "PLANNED" else 2


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
```
