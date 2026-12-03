---
name: weekly-review
description: Use when someone wants to run a weekly review, close open loops, audit stalled projects and commitments, get their system back to trusted, restart a lapsed review habit, or says "/cs-weekly-review". Walks David Allen's three-phase loop — GET CLEAR, GET CURRENT, GET CREATIVE — with deterministic scripts that inventory open loops, gate the checklist with named gaps, and score commitment health 0-100.
argument-hint: "[optional: directory or notes to review]"
license: MIT
metadata:
  version: 1.0.0
  build_pattern: "Path-B ritual skill — GTD weekly-review loop preserved + deterministic scanner/gate/auditor scripts added"
  distinct_from: "reflect (per-conversation reflection, not a recurring cadence); capture (intake that feeds the system, not the review that maintains it); project-management sprint retros (team ceremony, not a personal trusted-system audit)"
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined further down as a section with the same name — read that section when the text says to read the file. Nothing was removed; only the file references were rewritten to point at the sections. To run a command that names an inlined file, save that section to the same relative path first.

Inlined files:
- `references/gtd_weekly_review_canon.md`
- `references/open_loop_psychology.md`
- `references/review_cadence_design.md`
- `assets/example_weekly_review.md`
- `assets/weekly_review_checklist.md`
- `scripts/commitment_auditor.py`
- `scripts/open_loop_scanner.py`
- `scripts/weekly_review_gate.py`

Save the scripts together in one folder before running them.

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.

- None. Every file in the upstream skill directory other than SKILL.md is inlined above.


# Weekly Review — GTD Loop → Trusted System

> **Portability:** Reasoning-led skill with 3 stdlib Python scripts. No external APIs, no LLM calls
> in scripts. Works in Claude Code CLI and Claude.ai web. The scripts do the inventory and the
> gating; Claude and the user do the thinking.

## What this does

A personal system is only trustworthy if it gets reviewed — David Allen calls the weekly review
the critical success factor of the whole method. This skill walks the three phases in order and
refuses to call the review COMPLETE while any of the five mandatory GET CURRENT steps is
unaccounted for. Evidence first: scan the workspace for open loops before asking the user to
recall anything, because their memory is exactly what the method says not to trust.

## Phase 1 — GET CLEAR (steps 1-3)

Collect loose inputs, process every inbox to zero (clarify, don't do — anything over two minutes
becomes a next action), then a mind sweep to empty the head. Start with evidence:

```bash
# Inventory open loops: unchecked checkboxes, TODO/FIXME markers, stale files
python3 the `scripts/open_loop_scanner.py` section below --dir ~/notes --stale-days 14
```

Route every loop found to a list — next action, waiting-for, someday/maybe, or trash.

## Phase 2 — GET CURRENT (steps 4-8, all mandatory)

Review the next-action lists (mark done, prune dead), the previous calendar (missed commitments
become actions), the upcoming calendar (prepare, don't react), the waiting-for list (chase or
drop), and every project for exactly one next action. Then gate honestly:

```bash
python3 the `scripts/weekly_review_gate.py` section below --list   # show the numbered ten-step checklist
python3 the `scripts/weekly_review_gate.py` section below --done "1,2,3,4,5,6,7,8" --skip "9:no someday list yet"
```

The gate computes completion %, names every missing step, and exits 0 (COMPLETE) or 2
(INCOMPLETE). An unskipped missing GET CURRENT step **always** forces INCOMPLETE.

## Phase 3 — GET CREATIVE (steps 9-10)

Review someday/maybe (activate, keep, or kill), capture new ideas while the head is clear, then
audit the whole commitment portfolio:

```bash
python3 the `scripts/commitment_auditor.py` section below --input commitments.json
```

Flags STALLED / NO-NEXT-ACTION / SOMEDAY-CANDIDATE, prints the health formula with the score, and
issues HEALTHY / DRIFTING / OVERCOMMITTED. End the review with one named next action.

## Scripts

| Script | Role |
|---|---|
| the `scripts/open_loop_scanner.py` section below | Inventories unchecked checkboxes, TODO/FIXME markers, and stale files across a directory; grouped counts + per-file locations; `--json`. |
| the `scripts/weekly_review_gate.py` section below | The ten-step three-phase checklist; `--done`/`--skip`/`--list`; completion % + named gaps → COMPLETE (exit 0) / INCOMPLETE (exit 2). |
| the `scripts/commitment_auditor.py` section below | Flags stalled and actionless commitments, computes the 0-100 health score with the formula shown → HEALTHY / DRIFTING / OVERCOMMITTED. |

## References

- the `references/gtd_weekly_review_canon.md` section below — why the weekly review is the critical success factor; the three-phase structure; cadence discipline (7 sources)
- the `references/open_loop_psychology.md` section below — Zeigarnik effect, plan-making research, attention residue: why open loops tax attention (6 sources)
- the `references/review_cadence_design.md` section below — horizons of focus, habit anchoring, timeboxing, failure modes, restart-after-lapse (7 sources)

## Assets

- the `assets/weekly_review_checklist.md` section below — fillable three-phase checklist
- the `assets/example_weekly_review.md` section below — a full worked review (scan → checklist → gate → audit → next action)

## Rules

- All five GET CURRENT steps are mandatory; skip only with a stated reason, and the gate still names it.
- Never self-certify — the gate issues the verdict; relay its exit code, don't soften it.
- Process, don't do: during the review, anything over two minutes becomes a next action, not a detour.
- Timebox 60-90 minutes; past two hours, gate what's done honestly and schedule the remainder.
- A lapsed habit restarts with a shorter pass and zero guilt — a review is maintenance, not judgment.

## Distinct From (don't reach for the wrong sibling)

- **`productivity/reflect`** — reflects on one conversation or piece of work, once. The weekly review is a recurring cadence over the whole system.
- **`productivity/capture`** — the intake funnel (brain dump → actions). Capture feeds the system; this review keeps it trusted.
- **`project-management` sprint retros** — a team ceremony about a shared iteration. This is a personal trusted-system audit.

---

**Version:** 1.0.0 · **Build pattern:** Path-B ritual skill — GTD weekly-review loop preserved + deterministic gate/scanner/auditor scripts added.

## references/gtd_weekly_review_canon.md (inlined)

# The GTD Weekly Review Canon

> Why David Allen calls the weekly review the "critical success factor" of the whole method, what
> the three phases actually contain, and why the cadence matters more than the format.

## The claim: the review is the keystone, not an accessory

Getting Things Done rests on one psychological bargain: your mind will stop nagging you about
commitments **only if** it trusts that the external system holds all of them and that the system
gets looked at. Capture alone doesn't buy that trust — a list nobody reviews is just a graveyard
with better formatting. Allen is explicit that the weekly review is "the critical success factor"
and that people who fall off GTD almost always fall off here first: they keep capturing, stop
reviewing, watch the lists rot, and then stop trusting the lists — at which point everything moves
back into their head and the whole system collapses.

The corollary this skill enforces: a review that skims is not a review. Marking the ritual "done"
while the core steps went unwalked actively *damages* trust in the system, because now the lists
are stale **and** carry a false freshness stamp. Hence the hard gate: unaccounted-for GET CURRENT
steps always force an INCOMPLETE verdict.

## The three phases

Allen's own material organizes the checklist into three movements, in a deliberate order:

### 1. GET CLEAR — return to ground zero

- **Collect loose papers and materials.** Physical and digital strays: receipts, notes, downloads,
  screenshots, business cards. Everything into an inbox.
- **Get "in" to zero.** Process every inbox — email, notes app, task inbox, desk tray — by
  *clarifying*, not doing. Each item becomes a next action, a project, a waiting-for, a
  someday/maybe, reference material, or trash. The two-minute rule is the only exception: if
  acting takes under two minutes, do it now.
- **Empty your head.** A mind sweep: write down every new project, task, or nagging thought still
  riding in working memory. This is the step that converts psychic RAM into system entries.

### 2. GET CURRENT — make the system match reality (the mandatory core)

- **Review next-action lists.** Mark off what's done, prune what's dead, notice what's stuck.
- **Review the previous calendar.** Look back over the past week or two for missed commitments,
  follow-ups spawned by meetings, promises made in passing. Each becomes a captured item.
- **Review the upcoming calendar.** Look ahead so preparation happens now instead of panic later.
- **Review the waiting-for list.** Everything delegated or pending from others: chase it, re-date
  it, or drop it. Unreviewed waiting-fors are where other people's slippage becomes your surprise.
- **Review project lists.** The load-bearing step: every active project must have **exactly one
  next action** on a list. A project with none is a wish; a project whose next action is buried is
  stalled. This step is why GTD projects keep moving without daily replanning.

### 3. GET CREATIVE — lift your eyes off the runway

- **Review someday/maybe.** Activate what's become timely, keep what still sparks, kill what
  doesn't. This list only works if it's periodically culled — otherwise it becomes a guilt museum.
- **Capture new ideas.** With a clear head and a current system, ambition is safe again. Allen's
  point: creativity shows up *after* clearing, not instead of it.

## Cadence discipline

- **Weekly is the resolution of most working commitments.** Allen's observation is pragmatic, not
  mystical: most people's world shifts materially over a week — meetings compound, projects drift,
  promises accumulate. Daily is too granular to see project-level drift; monthly lets loops rot.
- **Same time, same trigger.** The canonical recommendation (echoed by every serious GTD guide) is
  a recurring, protected block — commonly Friday afternoon or Sunday evening — anchored to an
  existing rhythm so the review doesn't depend on motivation.
- **Timeboxed.** One to two hours. A review that regularly takes three hours gets skipped the
  moment a week is busy, and skipped reviews are how the habit dies. Better a 45-minute honest
  pass with steps explicitly skipped-with-reason than a marathon that happens twice and never again.
- **The review is steering, not rowing.** Forte's periodic-review framing and Allen's original
  agree: during the review you decide and route; you do not execute (two-minute items excepted).
  A review that turns into a work session never finishes.

## What "done" means

The review is complete when: every inbox is empty, every open loop found is on a list, every
active project has one next action, both calendars have been swept, every waiting-for has been
touched, and someday/maybe has been consciously kept or culled. That definition is checkable,
which is why this skill gates it with a script instead of a feeling.

## Sources

1. David Allen, *Getting Things Done: The Art of Stress-Free Productivity* (Penguin, original
   edition 2001; revised edition 2015) — chapter on the power of the weekly review; the "critical
   success factor" claim; the two-minute rule; the project/next-action distinction.
2. David Allen, *Ready for Anything: 52 Productivity Principles for Getting Things Done* (Viking,
   2003) — principles on review cadence and why unrenegotiated commitments erode self-trust.
3. GTD® methodology guides, gettingthingsdone.com (David Allen Company) — the official Weekly
   Review® checklist with the GET CLEAR / GET CURRENT / GET CREATIVE structure used here.
4. Tiago Forte, *Building a Second Brain* (Atria, 2022) and the PARA method essays (fortelabs.com)
   — periodic review as the maintenance loop of any personal knowledge system; weekly review as
   routing, not execution.
5. Doist, "The Complete Guide to Getting Things Done" (todoist.com/productivity-methods) — a
   widely used practitioner's walkthrough of the weekly review steps and common adaptations.
6. Cal Newport, *Deep Work* (Grand Central, 2016) and the weekly-planning essays at
   calnewport.com — weekly planning as the scale at which meaningful work is steered; the
   shutdown-ritual analogue of closing loops before rest.
7. Francis Wade, *Perfect Time-Based Productivity* (2014) — on why review cadences fail and how
   habit load, not intention, predicts whether a review sticks.

## references/open_loop_psychology.md (inlined)

# The Psychology of Open Loops

> Why unfinished commitments tax attention even when you're not working on them — the research
> behind Allen's "mind like water," and why writing a next action down genuinely quiets the mind.

## The Zeigarnik effect: unfinished tasks stay resident

Bluma Zeigarnik's classic experiments found that interrupted, unfinished tasks are recalled
substantially better than completed ones — the canonical finding is roughly a 2:1 recall
advantage. The interpretation that survived a century of follow-up work: an unfinished task
maintains a state of tension that keeps it active in memory. Completion releases the tension;
interruption preserves it.

For a personal system, the implication is direct: every commitment you've made and not resolved —
the un-replied email, the half-done project, the promise made in a hallway — is an *open loop*
that your memory keeps rehearsing whether or not rehearsing helps. Allen's term for the
accumulated hum of these loops is "psychic RAM": working memory spent tracking commitments instead
of thinking.

## Masicampo & Baumeister: the plan, not the completion, closes the loop

The most important modern refinement for GTD comes from E.J. Masicampo and Roy Baumeister's
"Consider It Done!" studies. Unfulfilled goals were shown to intrude on unrelated tasks — subjects
with an unfinished goal performed worse on reading comprehension and were more distracted by
goal-related words. The striking result: **making a specific plan for the goal eliminated the
intrusions**, even though the goal itself remained unfinished. The mind doesn't demand completion
before it stands down; it demands a *credible plan* held somewhere it trusts.

This is the experimental vindication of the weekly review's core move. You don't have to finish
your projects to stop them from nagging you — you have to give each one a concrete next action in
a system you demonstrably revisit. The "demonstrably revisit" clause is why the review has to
actually happen on cadence: a plan written into a system that never gets read stops being
credible, and the intrusions come back.

## Attention residue: switching without closing costs twice

Sophie Leroy's work on attention residue shows that when people switch from Task A to Task B
without closing A, part of their attention remains allocated to A — and performance on B suffers.
Residue is worst when the prior task is unfinished and low in "closure." Open loops therefore
don't just occupy memory at rest; they degrade the quality of whatever you *are* working on,
because each unclosed thread leaks attention into the current one.

The weekly review is a batch closure operation: one scheduled session in which every dangling
thread gets an explicit disposition (done, next action, waiting-for, someday/maybe, trash), so the
rest of the week can be spent with attention undivided.

## Cognitive load: the system as external memory

John Sweller's cognitive load theory frames working memory as severely capacity-limited (a handful
of elements at a time) while schemas and external supports offload that limit. A trusted external
system is precisely such an offload: it converts "remember to remember" (extraneous load, paid
continuously) into "consult the list" (paid once, at review time). The weekly review is the
maintenance the offload requires — an external memory that drifts from reality re-imports its
contents back into working memory, with interest.

## "Mind like water"

Allen's martial-arts image summarizes the target state: a mind that responds to what's in front of
it with appropriate force and returns to calm — neither over-reacting to a new input nor
under-reacting because it's busy rehearsing forty old ones. The research above cashes the metaphor
out: capture ends rehearsal (Zeigarnik), a next action ends intrusion (Masicampo & Baumeister),
closure ends residue (Leroy), and the external system ends the memory tax (Sweller). The review is
what keeps all four working.

## Practical consequences encoded in this skill

- **Scan, don't recall.** The open-loop scanner walks the actual workspace because self-report of
  open loops is exactly what the research says is unreliable — loops intrude, but they don't
  enumerate themselves on demand.
- **Every project leaves with one next action.** Not "review the project" — a physical,
  visible next step. That's the specific-plan condition from the plan-making studies.
- **Skipping the waiting-for review is a real cost.** Delegated items are open loops too; the
  tension doesn't care that someone else is holding the ball.
- **Restart without guilt.** The loops don't punish you for lapsing; they just come back. The
  correct response to a lapsed cadence is a shorter review, not a longer apology.

## Sources

1. Bluma Zeigarnik, "Über das Behalten von erledigten und unerledigten Handlungen" ("On Finished
   and Unfinished Tasks"), *Psychologische Forschung* 9, 1927 — the original recall-advantage
   experiments for interrupted tasks.
2. E.J. Masicampo & Roy F. Baumeister, "Consider It Done! Plan Making Can Eliminate the Cognitive
   Effects of Unfulfilled Goals," *Journal of Personality and Social Psychology* 101(4), 2011 —
   plan-making eliminates goal intrusions without completion.
3. Sophie Leroy, "Why Is It So Hard to Do My Work? The Challenge of Attention Residue When
   Switching Between Work Tasks," *Organizational Behavior and Human Decision Processes* 109(2),
   2009 — attention residue from unclosed tasks degrades subsequent performance.
4. John Sweller, "Cognitive Load During Problem Solving: Effects on Learning," *Cognitive Science*
   12(2), 1988 (and later cognitive load theory syntheses) — working-memory limits and the case
   for external offloading.
5. David Allen, *Getting Things Done* (Penguin, revised edition 2015) — "psychic RAM," "mind like
   water," and open loops as the phenomenology the research explains.
6. Roy F. Baumeister & John Tierney, *Willpower: Rediscovering the Greatest Human Strength*
   (Penguin, 2011) — the accessible synthesis of the Zeigarnik and plan-making work, including its
   explicit connection to GTD.

## references/review_cadence_design.md (inlined)

# Designing a Review Cadence That Survives Contact With Real Weeks

> Choosing the right horizon for each review, anchoring the habit so it fires without motivation,
> timeboxing so it keeps firing, and restarting after the inevitable lapse.

## Match the review to the horizon

GTD's "horizons of focus" model assigns different altitudes to different cadences. The mistake to
avoid is asking one review to do every altitude's job:

| Horizon | Cadence | What gets reviewed | What it is NOT |
|---|---|---|---|
| Ground — next actions & calendar | Daily (minutes) | What's next *right now*; today's hard landscape | Not a system audit |
| Projects & waiting-for | **Weekly** (60-90 min) | Every list, both calendars, every project's next action | Not goal-setting |
| Areas of responsibility | Monthly-ish | Are whole areas (health, finances, team) getting neglected? | Not task triage |
| Goals, vision, purpose | Quarterly / yearly | Direction: right projects at all? | Not maintenance |

The weekly review is the load-bearing middle: frequent enough that loops can't rot, high enough to
see project drift the daily view can't. Skipping it and hoping the daily check compensates is the
most common cadence failure — daily views show *tasks*, and a system can be current on tasks while
five projects silently stall.

## Anchor the habit; don't schedule the intention

Habit research is unambiguous that repetition after a **stable cue** — not motivation, not
importance — is what makes a behavior automatic. Applied to the review:

- **Fogg's recipe:** After I [existing anchor], I will [first tiny step]. "After Friday's last
  meeting ends, I open the review checklist" beats "do weekly review Friday" — the anchor is an
  event that already happens, and the committed behavior is deliberately tiny (open the checklist,
  not finish the review). Momentum does the rest; celebration seals it.
- **Clear's environment framing:** make it obvious (recurring calendar block with the checklist
  linked), easy (everything in one place — this skill's scripts and checklist), and satisfying
  (the COMPLETE verdict and health score are the visible reward). Habit formation takes weeks to
  months of repetition — expect the review to feel effortful for the first dozen iterations.
- **Protect the block like a meeting with someone important,** because it is: it's the meeting
  where you renegotiate every commitment you've made with yourself.

## Timebox it — the review must be cheap enough to repeat

A review that costs three hours will be skipped the first busy week, and skipped once is the
beginning of lapsed. Working discipline:

- **Target 60-90 minutes; hard-stop at two.** At the stop, gate what's done honestly
  (INCOMPLETE is information, not failure), schedule the remainder, leave.
- **Process, don't do.** The two-minute rule is the *only* execution allowed. Everything else
  becomes a next action. Reviews balloon when they silently turn into work sessions.
- **Let the scripts carry the clerical weight.** Scanning for loops and computing portfolio health
  are mechanical; spend the human minutes on decisions (chase or drop? activate or kill?).

## Failure modes

- **The guilt ritual.** The review becomes a weekly confrontation with everything undone, feels
  bad, and gets avoided. Countermeasures: the someday/maybe list exists precisely so ambitions can
  be parked without shame; the commitment auditor names SOMEDAY-CANDIDATEs so parking is a normal
  verdict, not an admission of defeat.
- **The marathon.** Usually caused by processing debt (inboxes untouched all week) or by doing
  work mid-review. Fix the input side (a 10-minute daily sweep keeps inboxes shallow) and enforce
  process-don't-do.
- **The skimmed review.** All boxes ticked in fifteen minutes, no calendar swept, no project
  touched. Worse than skipping, because it stamps stale lists as fresh. This is exactly what the
  gate's mandatory GET CURRENT rule exists to catch.
- **The floating review.** No anchor, so it happens "when there's time," which is never. Re-anchor
  to a fixed event and shrink the committed first step.
- **Altitude creep.** The weekly review turns into an existential goals session every week and
  becomes exhausting. Goals live at the quarterly horizon; the weekly review only has to make the
  system current.

## Restarting after a lapse

Everyone lapses. The restart protocol that preserves the habit:

1. **No back-processing marathon.** Don't attempt to review the missed weeks; review *now*. Old
   loops are still in the system or will surface in the scan.
2. **Run a shorter pass.** GET CLEAR + the five GET CURRENT steps; explicitly skip GET CREATIVE
   with a reason if energy is short. An honest 80% INCOMPLETE beats a fantasized 100%.
3. **Zero self-punishment.** Missing-then-restarting is what successful habit maintenance actually
   looks like in the data; a single missed instance measurably does not derail formation — quitting
   in response to missing does.
4. **Re-anchor before re-ambitioning.** Fix the cue and shrink the step; don't respond to a lapse
   by designing a grander review.

## Sources

1. David Allen, *Getting Things Done* (Penguin, revised edition 2015) — horizons of focus;
   the weekly review's altitude; the two-minute rule.
2. BJ Fogg, *Tiny Habits: The Small Changes That Change Everything* (Houghton Mifflin Harcourt,
   2020) — anchor → tiny behavior → celebration; behavior = motivation × ability × prompt.
3. James Clear, *Atomic Habits* (Avery, 2018) — cue/craving/response/reward; make it obvious,
   easy, satisfying; "never miss twice."
4. Phillippa Lally et al., "How Are Habits Formed: Modelling Habit Formation in the Real World,"
   *European Journal of Social Psychology* 40(6), 2010 — automaticity takes ~18-254 days; a single
   missed repetition does not materially harm formation.
5. Cal Newport, *Deep Work* (Grand Central, 2016) and weekly/quarterly-planning essays at
   calnewport.com — multi-scale planning; the shutdown ritual as daily loop-closing.
6. Tiago Forte, "The Weekly Review Is an Operating System" (fortelabs.com) — the review as routing
   and maintenance, and why doing work inside it kills it.
7. GTD® methodology guides, gettingthingsdone.com (David Allen Company) — official guidance on
   scheduling, protecting, and recovering the Weekly Review®.

## assets/example_weekly_review.md (inlined)

# Example: A Full Worked Weekly Review

> A realistic Friday-afternoon run of the whole loop — scan → checklist → gate → audit → next
> action — including an honest INCOMPLETE on the first gate and what happened next.

**Context:** Solo consultant, ~2 weeks since the last full review (one lapse). Notes and projects
live in `~/notes` as markdown. Timebox: 90 minutes, started 15:00.

---

## Step 0 — Scan for evidence (2 min)

```bash
python scripts/open_loop_scanner.py --dir ~/notes --stale-days 14
```

Result: **19 open loops** — 11 unchecked checkboxes across 5 files, 3 TODO markers in scripts,
5 stale files (worst: `someday/write-a-novel.md`, 63 days untouched).

## Phase 1 — GET CLEAR (25 min)

1. **Collect:** 4 paper receipts photographed, 6 screenshots moved out of the desktop, 2 voicemail
   notes transcribed → all into the task inbox.
2. **Inboxes to zero:** 47 emails processed (31 archived, 9 became next actions, 4 waiting-for,
   3 replied under two minutes). Task inbox: 14 items clarified. Notes-app inbox: 8 items.
3. **Mind sweep:** 9 new items surfaced, including "renew professional insurance" (a real loop
   that was living rent-free in working memory) and "pitch retainer renewal to Acme."

## Phase 2 — GET CURRENT (40 min)

4. **Next-action lists:** 12 marked done, 3 pruned as dead, 2 flagged stuck (both blocked on the
   same unanswered client email — chased in step 7).
5. **Previous calendar (2 weeks back, because of the lapse):** the Acme kickoff spawned 3
   follow-ups never captured; a dentist appointment was missed → rebook action created.
6. **Upcoming calendar:** conference talk in 12 days → "draft outline" created *now* instead of
   the night before; two client calls need agendas → 2 prep actions.
7. **Waiting-for:** 6 items. 2 chased (incl. the blocker from step 4), 1 re-dated, 1 dropped
   (the vendor clearly isn't answering — found an alternative instead).
8. **Project lists:** exported to `commitments.json` and audited:

```bash
python scripts/commitment_auditor.py --input commitments.json
```

```
Flags: STALLED 3 · NO-NEXT-ACTION 2 · SOMEDAY-CANDIDATE 1
Formula: score = 100 - 30*(stalled/total) - 40*(no_next_action/total) - 30*(someday_candidates/total)
COMMITMENT HEALTH: 66.7/100    VERDICT: DRIFTING
```

Resolutions: "Hire a designer" got a next action ("post the brief in two freelance communities");
"Write a novel" was honestly moved to someday/maybe; "Learn Spanish" got a concrete next action
("book Tuesday trial lesson") instead of the standing guilt entry.

## First gate — honest INCOMPLETE (15:05 + 67 min)

Ten minutes left in the timebox and phase 3 untouched. Gate what's true:

```bash
python scripts/weekly_review_gate.py --done "1,2,3,4,5,6,7,8"
```

```
Completion: 80.0%  (done 8 · skipped 0 · missing 2)
Missing steps: 9. [GET CREATIVE] Review someday/maybe · 10. [GET CREATIVE] Capture new ideas
VERDICT: INCOMPLETE        (exit code 2)
```

All five GET CURRENT steps done, so nothing *forced* the incomplete — GET CREATIVE was simply not
done yet. Ten minutes remained, and step 9 was half-triggered by the audit anyway, so: continue.

## Phase 3 — GET CREATIVE (10 min)

9. **Someday/maybe:** 14 items reviewed. 1 activated ("small-group workshop" — two people asked
   about it this month), 2 killed without ceremony, novel filed with a clear conscience.
10. **New ideas:** 3 captured, including a productized-audit offering sketched in four bullets.

## Final gate — COMPLETE

```bash
python scripts/weekly_review_gate.py --done "1,2,3,4,5,6,7,8,9,10"
```

```
Completion: 100.0%  (done 10 · skipped 0 · missing 0)
VERDICT: COMPLETE          (exit code 0)
```

## Close (total: 82 min)

**One next action for the coming week:** send the Acme retainer-renewal email (drafted Monday
09:00, calendar-blocked).

**What made this a good review:** evidence first (the scan found loops memory had dropped); the
lapse was handled with a look-back, not a guilt marathon; the first gate was allowed to say
INCOMPLETE; every flagged project left with a disposition; and it ended inside the timebox with
one concrete commitment.

## assets/weekly_review_checklist.md (inlined)

# Weekly Review Checklist

> Fillable template. Copy this file (or print it), work top to bottom, then gate it:
> `python scripts/weekly_review_gate.py --done "..." --skip "N:reason"`

**Week of:** ____________  **Started:** ____:____  **Timebox ends (max 2h):** ____:____

---

## Phase 1 — GET CLEAR

- [ ] **1. Collect loose inputs** — papers, receipts, notes, screenshots, downloads → into an inbox
  - Scanner run? `python scripts/open_loop_scanner.py --dir ______ --stale-days 14`
  - Loops found: checkboxes ____ · TODO/FIXME ____ · stale files ____
- [ ] **2. Process inboxes to zero** — clarify, don't do (two-minute rule is the only exception)
  - Inboxes processed: ☐ email ☐ task inbox ☐ notes app ☐ desk/physical ☐ other: ______
- [ ] **3. Empty your head** — mind sweep; capture every commitment still riding in memory
  - New items captured: ____

## Phase 2 — GET CURRENT (all five mandatory)

- [ ] **4. Review next-action lists** — mark done, prune dead, surface stuck
  - Done: ____ · Pruned: ____ · Stuck (needs decision): ____
- [ ] **5. Review previous calendar** — missed or spawned commitments become captured items
  - Items captured from the look-back: ____
- [ ] **6. Review upcoming calendar** — prepare, don't react
  - Prep actions created: ____
- [ ] **7. Review waiting-for list** — chase, re-date, or drop each item
  - Chased: ____ · Re-dated: ____ · Dropped: ____
- [ ] **8. Review project lists** — every active project has exactly one next action
  - Auditor run? `python scripts/commitment_auditor.py --input ______`
  - Health score: ____/100 · Verdict: ______
  - STALLED: ____ · NO-NEXT-ACTION: ____ · SOMEDAY-CANDIDATE: ____

## Phase 3 — GET CREATIVE

- [ ] **9. Review someday/maybe** — activate, keep, or kill
  - Activated: ____ · Killed: ____
- [ ] **10. Capture new ideas** — add them while the head is clear
  - New ideas captured: ____

---

## Gate it

```bash
python scripts/weekly_review_gate.py --done "____________" --skip "____________"
```

**Gate verdict:** ☐ COMPLETE (exit 0) ☐ INCOMPLETE (exit 2)
**Missing steps named by the gate:** ______________________________________

## Close

**One next action for the coming week:** ______________________________________
**Finished:** ____:____ (total: ____ min — target 60-90)

> Skipped a step? Write the reason above and give it first priority next week.
> Lapsed last week? Shorter pass, zero guilt. The review is maintenance, not judgment.

## scripts/commitment_auditor.py (inlined — save as commitment_auditor.py to run)

```python
#!/usr/bin/env python3
"""commitment_auditor.py — Audit a commitment portfolio: flags, health score, one honest verdict.

Step 8 of the weekly review (review project lists) in numbers. Reads a JSON list of commitments:

    [{"name": "Website relaunch", "days_since_touched": 3, "has_next_action": true}, ...]

and flags each one:

  STALLED            days_since_touched > 14  (a week-and-a-half of silence is drift, not rest)
  NO-NEXT-ACTION     has_next_action is false (a project with no next action is a wish)
  SOMEDAY-CANDIDATE  days_since_touched > 45  (be honest: activate it or move it to someday/maybe)

Then computes a 0-100 commitment-health score. The formula is printed with the output so the
number is auditable, never mystical:

    score = 100 - 30*(stalled/total) - 40*(no_next_action/total) - 30*(someday/total)

(SOMEDAY-CANDIDATEs also count as STALLED — the double penalty is deliberate escalation.)

Verdict:  HEALTHY (>= 80) · DRIFTING (50-79) · OVERCOMMITTED (< 50)

Deterministic logic. No LLM calls, no network. Stdlib only.

Usage:
    python commitment_auditor.py --input commitments.json
    python commitment_auditor.py --input commitments.json --json
    python commitment_auditor.py --sample

Exit codes:
    0  audit complete (any verdict) — also --sample / --help
    2  input file missing, unreadable, or not the expected JSON shape
"""

import argparse
import json
import sys
from typing import Any, Dict, List

STALLED_DAYS = 14
SOMEDAY_DAYS = 45

FORMULA = ("score = 100 - 30*(stalled/total) - 40*(no_next_action/total) "
           "- 30*(someday_candidates/total)")

SAMPLE_COMMITMENTS = [
    {"name": "Website relaunch", "days_since_touched": 3, "has_next_action": True},
    {"name": "Q3 budget draft", "days_since_touched": 9, "has_next_action": True},
    {"name": "Hire a designer", "days_since_touched": 21, "has_next_action": False},
    {"name": "Learn Spanish", "days_since_touched": 41, "has_next_action": True},
    {"name": "Write a novel", "days_since_touched": 63, "has_next_action": False},
    {"name": "Renew passports", "days_since_touched": 2, "has_next_action": True},
]


def validate(data: Any) -> List[Dict[str, Any]]:
    if not isinstance(data, list) or not data:
        raise ValueError("input must be a non-empty JSON list of commitment objects")
    for i, c in enumerate(data):
        if not isinstance(c, dict):
            raise ValueError(f"entry {i} is not an object")
        for key in ("name", "days_since_touched", "has_next_action"):
            if key not in c:
                raise ValueError(f"entry {i} ({c.get('name', '?')!r}) missing key: {key!r}")
        if not isinstance(c["days_since_touched"], (int, float)) or c["days_since_touched"] < 0:
            raise ValueError(f"entry {i}: days_since_touched must be a non-negative number")
        if not isinstance(c["has_next_action"], bool):
            raise ValueError(f"entry {i}: has_next_action must be true or false")
    return data


def audit(commitments: List[Dict[str, Any]]) -> Dict[str, Any]:
    total = len(commitments)
    rows = []
    n_stalled = n_no_action = n_someday = 0
    for c in commitments:
        flags = []
        if c["days_since_touched"] > STALLED_DAYS:
            flags.append("STALLED")
            n_stalled += 1
        if not c["has_next_action"]:
            flags.append("NO-NEXT-ACTION")
            n_no_action += 1
        if c["days_since_touched"] > SOMEDAY_DAYS:
            flags.append("SOMEDAY-CANDIDATE")
            n_someday += 1
        rows.append({"name": c["name"],
                     "days_since_touched": c["days_since_touched"],
                     "has_next_action": c["has_next_action"],
                     "flags": flags})

    score = 100.0 - 30.0 * (n_stalled / total) - 40.0 * (n_no_action / total) \
        - 30.0 * (n_someday / total)
    score = round(max(0.0, min(100.0, score)), 1)

    if score >= 80:
        verdict = "HEALTHY"
        headline = ("The portfolio is honest: most commitments are moving and have a next "
                    "action. Keep the cadence.")
    elif score >= 50:
        verdict = "DRIFTING"
        headline = ("Several commitments are coasting on good intentions. Give each flagged "
                    "item a next action, a waiting-for, or a someday/maybe home this review.")
    else:
        verdict = "OVERCOMMITTED"
        headline = ("More commitments than attention. Kill or park the SOMEDAY-CANDIDATEs, "
                    "then rebuild next actions for what survives — fewer, moving projects "
                    "beat many, stalled ones.")

    return {
        "total_commitments": total,
        "flag_counts": {"STALLED": n_stalled, "NO-NEXT-ACTION": n_no_action,
                        "SOMEDAY-CANDIDATE": n_someday},
        "thresholds": {"stalled_days": STALLED_DAYS, "someday_days": SOMEDAY_DAYS},
        "commitments": rows,
        "formula": FORMULA,
        "health_score": score,
        "verdict": verdict,
        "headline": headline,
    }


def render_human(r: Dict[str, Any]) -> str:
    out = ["Commitment Auditor (project lists in numbers)", "=" * 64]
    out.append(f"  Commitments: {r['total_commitments']}   "
               f"Stalled > {r['thresholds']['stalled_days']}d · "
               f"Someday-candidate > {r['thresholds']['someday_days']}d")
    out.append("")
    for c in r["commitments"]:
        mark = "OK " if not c["flags"] else "!! "
        flags = f"  [{', '.join(c['flags'])}]" if c["flags"] else ""
        out.append(f"  {mark}{c['name']}  — {c['days_since_touched']}d since touched, "
                   f"next action: {'yes' if c['has_next_action'] else 'NO'}{flags}")
    fc = r["flag_counts"]
    out.append("")
    out.append(f"  Flags: STALLED {fc['STALLED']} · NO-NEXT-ACTION {fc['NO-NEXT-ACTION']} · "
               f"SOMEDAY-CANDIDATE {fc['SOMEDAY-CANDIDATE']}")
    out.append(f"  Formula: {r['formula']}")
    out.append(f"  COMMITMENT HEALTH: {r['health_score']}/100    VERDICT: {r['verdict']}")
    out.append("")
    out.append(f"  {r['headline']}")
    return "\n".join(out)


def main(argv: List[str]) -> int:
    p = argparse.ArgumentParser(
        description="Audit commitments: STALLED / NO-NEXT-ACTION / SOMEDAY-CANDIDATE flags + 0-100 health score.",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog=__doc__,
    )
    p.add_argument("--input", help="Path to a JSON list of "
                   '{"name", "days_since_touched", "has_next_action"} objects')
    p.add_argument("--sample", action="store_true", help="Run on embedded example data and exit 0")
    p.add_argument("--json", action="store_true", help="Emit JSON instead of text")
    args = p.parse_args(argv)

    try:
        if args.sample:
            commitments = validate(SAMPLE_COMMITMENTS)
        elif args.input:
            with open(args.input, "r", encoding="utf-8") as f:
                commitments = validate(json.load(f))
        else:
            p.print_help()
            print("\nerror: provide --input <file.json> or --sample", file=sys.stderr)
            return 2
    except (OSError, ValueError, json.JSONDecodeError) as e:
        print(f"error: {e}", file=sys.stderr)
        return 2

    result = audit(commitments)
    if args.json:
        print(json.dumps(result, indent=2))
    else:
        print(render_human(result))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
```

## scripts/open_loop_scanner.py (inlined — save as open_loop_scanner.py to run)

```python
#!/usr/bin/env python3
"""open_loop_scanner.py — Inventory the open loops hiding in a directory.

The GET CLEAR phase of a weekly review starts with evidence, not memory. This script scans a
directory for three kinds of open loop:

  1. checkbox    — unchecked markdown checkboxes:  - [ ] / * [ ]
  2. todo_fixme  — TODO / FIXME markers in text and source files
  3. stale_file  — files not modified in --stale-days days (default 14)

Output is an inventory grouped by kind, with counts and per-file locations, so the review walks
real loops instead of whatever the user happens to remember.

Deterministic logic. No LLM calls, no network. Stdlib only.

Usage:
    python open_loop_scanner.py --dir ~/notes
    python open_loop_scanner.py --dir . --stale-days 30 --json
    python open_loop_scanner.py --sample

Exit codes:
    0  scan complete (even if zero loops found) — also --sample / --help
    2  directory not found or not a directory
"""

import argparse
import json
import os
import re
import sys
import time
from typing import Any, Dict, List

SKIP_DIRS = {".git", ".hg", ".svn", "node_modules", "__pycache__", ".venv", "venv",
             "dist", "build", ".idea", ".vscode", ".cache"}
CHECKBOX_EXTS = {".md", ".markdown", ".txt"}
TEXT_EXTS = CHECKBOX_EXTS | {".py", ".js", ".ts", ".tsx", ".jsx", ".sh", ".rb", ".go",
                             ".rs", ".java", ".c", ".h", ".cpp", ".css", ".html",
                             ".yaml", ".yml", ".toml", ".ini", ".cfg", ".sql"}

CHECKBOX_RE = re.compile(r"^\s*[-*]\s+\[ \]\s+(.*)$")
TODO_RE = re.compile(r"\b(TODO|FIXME)\b[:\s]*(.*)", re.IGNORECASE)


def _snippet(text: str, limit: int = 80) -> str:
    text = text.strip()
    return text if len(text) <= limit else text[: limit - 1] + "…"


def scan(directory: str, stale_days: int) -> Dict[str, Any]:
    now = time.time()
    stale_cutoff = now - stale_days * 86400
    checkboxes: List[Dict[str, Any]] = []
    todos: List[Dict[str, Any]] = []
    stale: List[Dict[str, Any]] = []
    files_scanned = 0

    for root, dirs, files in os.walk(directory):
        dirs[:] = sorted(d for d in dirs if d not in SKIP_DIRS and not d.startswith("."))
        for fname in sorted(files):
            ext = os.path.splitext(fname)[1].lower()
            if ext not in TEXT_EXTS:
                continue
            path = os.path.join(root, fname)
            rel = os.path.relpath(path, directory)
            files_scanned += 1

            try:
                mtime = os.path.getmtime(path)
                if mtime < stale_cutoff:
                    stale.append({"file": rel,
                                  "days_since_modified": int((now - mtime) // 86400)})
                with open(path, "r", encoding="utf-8", errors="replace") as f:
                    for lineno, line in enumerate(f, 1):
                        if ext in CHECKBOX_EXTS:
                            m = CHECKBOX_RE.match(line)
                            if m:
                                checkboxes.append({"file": rel, "line": lineno,
                                                   "text": _snippet(m.group(1))})
                        m = TODO_RE.search(line)
                        if m:
                            todos.append({"file": rel, "line": lineno,
                                          "marker": m.group(1).upper(),
                                          "text": _snippet(m.group(2))})
            except OSError:
                continue

    total = len(checkboxes) + len(todos) + len(stale)
    return {
        "directory": os.path.abspath(directory),
        "stale_days_threshold": stale_days,
        "files_scanned": files_scanned,
        "total_open_loops": total,
        "loops": {
            "checkbox": {"count": len(checkboxes), "items": checkboxes},
            "todo_fixme": {"count": len(todos), "items": todos},
            "stale_file": {"count": len(stale), "items": stale},
        },
    }


SAMPLE_RESULT: Dict[str, Any] = {
    "directory": "/home/sample/notes",
    "stale_days_threshold": 14,
    "files_scanned": 12,
    "total_open_loops": 7,
    "loops": {
        "checkbox": {
            "count": 3,
            "items": [
                {"file": "projects/website-relaunch.md", "line": 14,
                 "text": "email designer about the hero image"},
                {"file": "projects/website-relaunch.md", "line": 15,
                 "text": "draft the pricing page copy"},
                {"file": "inbox.md", "line": 3, "text": "book dentist appointment"},
            ],
        },
        "todo_fixme": {
            "count": 2,
            "items": [
                {"file": "scripts/rotate-archives.sh", "line": 22, "marker": "TODO",
                 "text": "rotate old archives after 90 days"},
                {"file": "notes/tax-prep.md", "line": 8, "marker": "FIXME",
                 "text": "the mileage total is wrong, recount Q2"},
            ],
        },
        "stale_file": {
            "count": 2,
            "items": [
                {"file": "projects/learn-spanish.md", "days_since_modified": 41},
                {"file": "someday/write-a-novel.md", "days_since_modified": 63},
            ],
        },
    },
}

KIND_LABEL = {
    "checkbox": "Unchecked checkboxes (- [ ])",
    "todo_fixme": "TODO / FIXME markers",
    "stale_file": "Stale files (untouched past threshold)",
}


def render_human(r: Dict[str, Any]) -> str:
    out = ["Open Loop Scanner (evidence first, memory second)", "=" * 64]
    out.append(f"  Directory:     {r['directory']}")
    out.append(f"  Files scanned: {r['files_scanned']}   "
               f"Stale threshold: {r['stale_days_threshold']} days")
    out.append(f"  TOTAL OPEN LOOPS: {r['total_open_loops']}")
    for kind in ("checkbox", "todo_fixme", "stale_file"):
        bucket = r["loops"][kind]
        out.append(f"\n  {KIND_LABEL[kind]} — {bucket['count']}")
        for item in bucket["items"][:25]:
            if kind == "stale_file":
                out.append(f"    - {item['file']}  ({item['days_since_modified']} days untouched)")
            elif kind == "todo_fixme":
                out.append(f"    - {item['file']}:{item['line']}  [{item['marker']}] {item['text']}")
            else:
                out.append(f"    - {item['file']}:{item['line']}  {item['text']}")
        if bucket["count"] > 25:
            out.append(f"    … and {bucket['count'] - 25} more")
    out.append("")
    out.append("  Feed these into GET CLEAR: collect, clarify, and route every loop")
    out.append("  to a list — next action, waiting-for, someday/maybe, or trash.")
    return "\n".join(out)


def main(argv: List[str]) -> int:
    p = argparse.ArgumentParser(
        description="Scan a directory for open loops: unchecked checkboxes, TODO/FIXME, stale files.",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog=__doc__,
    )
    p.add_argument("--dir", default=".", help="Directory to scan (default: current directory)")
    p.add_argument("--stale-days", type=int, default=14,
                   help="Flag files not modified in this many days (default: 14)")
    p.add_argument("--sample", action="store_true",
                   help="Print a canned deterministic scan result and exit 0")
    p.add_argument("--json", action="store_true", help="Emit JSON instead of text")
    args = p.parse_args(argv)

    if args.sample:
        result = SAMPLE_RESULT
    else:
        if not os.path.isdir(args.dir):
            print(f"error: not a directory: {args.dir}", file=sys.stderr)
            return 2
        result = scan(args.dir, args.stale_days)

    if args.json:
        print(json.dumps(result, indent=2))
    else:
        print(render_human(result))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
```

## scripts/weekly_review_gate.py (inlined — save as weekly_review_gate.py to run)

```python
#!/usr/bin/env python3
"""weekly_review_gate.py — Gate a GTD weekly review: completion %, named gaps, one honest verdict.

Encodes David Allen's weekly-review checklist as three phases and ten numbered steps:

  GET CLEAR    1. Collect loose inputs (papers, receipts, notes, downloads)
               2. Process inboxes to zero (clarify, don't do)
               3. Empty your head (mind sweep — capture everything still riding in RAM)
  GET CURRENT  4. Review next-action lists (mark done, prune dead, surface stuck)
               5. Review previous calendar (missed/spawned commitments become actions)
               6. Review upcoming calendar (prepare, don't react)
               7. Review waiting-for list (chase, re-date, or drop each item)
               8. Review project lists (every active project has exactly one next action)
  GET CREATIVE 9. Review someday/maybe (activate, keep, or kill)
              10. Capture new ideas (add to the system while your head is clear)

The gate's one hard rule: ALL FIVE GET CURRENT steps (4-8) are mandatory. A GET CURRENT step that
is neither done nor explicitly skipped with a reason ALWAYS forces INCOMPLETE — a review that
skims the core is a guilt ritual, not a review.

Deterministic logic. No LLM calls. Stdlib only.

Usage:
    python weekly_review_gate.py --list
    python weekly_review_gate.py --done "1,2,3,4,5,6,7,8,10" --skip "9:no someday list yet"
    python weekly_review_gate.py --done "1,4,6" --json
    python weekly_review_gate.py --sample

Exit codes:
    0  review COMPLETE (every step done or skipped with a reason) — also --list / --sample / --help
    2  review INCOMPLETE (at least one step neither done nor skipped)
    3  bad input (unknown step number, malformed --done/--skip, step both done and skipped)
"""

import argparse
import json
import sys
from typing import Any, Dict, List

STEPS = [
    (1, "GET CLEAR", "Collect loose inputs (papers, receipts, notes, downloads)"),
    (2, "GET CLEAR", "Process inboxes to zero (clarify, don't do)"),
    (3, "GET CLEAR", "Empty your head (mind sweep — capture everything still in RAM)"),
    (4, "GET CURRENT", "Review next-action lists (mark done, prune dead, surface stuck)"),
    (5, "GET CURRENT", "Review previous calendar (missed/spawned commitments become actions)"),
    (6, "GET CURRENT", "Review upcoming calendar (prepare, don't react)"),
    (7, "GET CURRENT", "Review waiting-for list (chase, re-date, or drop each item)"),
    (8, "GET CURRENT", "Review project lists (every active project has one next action)"),
    (9, "GET CREATIVE", "Review someday/maybe (activate, keep, or kill)"),
    (10, "GET CREATIVE", "Capture new ideas (add them while your head is clear)"),
]

MANDATORY_PHASE = "GET CURRENT"
PHASE_ORDER = ["GET CLEAR", "GET CURRENT", "GET CREATIVE"]


def parse_done(raw: str) -> List[int]:
    if not raw or not raw.strip():
        return []
    nums = []
    for part in raw.split(","):
        part = part.strip()
        if not part:
            continue
        if not part.isdigit():
            raise ValueError(f"--done entries must be step numbers, got: {part!r}")
        nums.append(int(part))
    return sorted(set(nums))


def parse_skips(raw_list: List[str]) -> Dict[int, str]:
    skips: Dict[int, str] = {}
    for raw in raw_list or []:
        if ":" not in raw:
            raise ValueError(f"--skip must be 'N:reason', got: {raw!r}")
        num_s, reason = raw.split(":", 1)
        num_s, reason = num_s.strip(), reason.strip()
        if not num_s.isdigit():
            raise ValueError(f"--skip step must be a number, got: {num_s!r}")
        if not reason:
            raise ValueError(f"--skip requires a non-empty reason: {raw!r}")
        skips[int(num_s)] = reason
    return skips


def evaluate(done: List[int], skips: Dict[int, str]) -> Dict[str, Any]:
    valid = {n for n, _, _ in STEPS}
    for n in done:
        if n not in valid:
            raise ValueError(f"unknown step number in --done: {n} (valid: 1-10)")
    for n in skips:
        if n not in valid:
            raise ValueError(f"unknown step number in --skip: {n} (valid: 1-10)")
    overlap = set(done) & set(skips)
    if overlap:
        raise ValueError(f"step(s) both done and skipped: {sorted(overlap)}")

    rows = []
    missing: List[Dict[str, Any]] = []
    for n, phase, label in STEPS:
        if n in done:
            status = "DONE"
        elif n in skips:
            status = "SKIPPED"
        else:
            status = "MISSING"
            missing.append({"step": n, "phase": phase, "label": label})
        rows.append({"step": n, "phase": phase, "label": label, "status": status,
                     "skip_reason": skips.get(n)})

    considered = len(STEPS) - len(skips)
    completion_pct = round(100.0 * len(done) / considered, 1) if considered else 100.0

    missing_mandatory = [m for m in missing if m["phase"] == MANDATORY_PHASE]
    skipped_mandatory = [n for n in skips if 4 <= n <= 8]

    verdict = "COMPLETE" if not missing else "INCOMPLETE"
    forced = bool(missing_mandatory)

    warnings = []
    if skipped_mandatory:
        warnings.append(
            f"GET CURRENT step(s) {sorted(skipped_mandatory)} skipped with a reason — "
            "allowed, but the core of the review was not fully walked. Do them first next week."
        )
    if forced:
        warnings.append(
            "Unskipped GET CURRENT step(s) missing — this ALWAYS forces INCOMPLETE, "
            "regardless of completion %."
        )

    return {
        "steps": rows,
        "done_count": len(done),
        "skipped_count": len(skips),
        "missing_count": len(missing),
        "completion_pct": completion_pct,
        "missing_steps": missing,
        "missing_mandatory": missing_mandatory,
        "mandatory_gate_forced_incomplete": forced,
        "warnings": warnings,
        "verdict": verdict,
        "exit_code": 0 if verdict == "COMPLETE" else 2,
    }


def render_list() -> str:
    out = ["GTD Weekly Review — the ten steps", "=" * 64]
    for phase in PHASE_ORDER:
        tag = " (all mandatory)" if phase == MANDATORY_PHASE else ""
        out.append(f"\n{phase}{tag}")
        for n, p, label in STEPS:
            if p == phase:
                out.append(f"  {n:>2}. {label}")
    out.append("\nMark progress with --done \"1,2,3\" and --skip \"N:reason\".")
    return "\n".join(out)


def render_human(r: Dict[str, Any]) -> str:
    out = ["Weekly Review Gate (GET CLEAR -> GET CURRENT -> GET CREATIVE)", "=" * 64]
    current_phase = None
    for row in r["steps"]:
        if row["phase"] != current_phase:
            current_phase = row["phase"]
            tag = " (mandatory)" if current_phase == MANDATORY_PHASE else ""
            out.append(f"\n  {current_phase}{tag}")
        mark = {"DONE": "[x]", "SKIPPED": "[s]", "MISSING": "[ ]"}[row["status"]]
        line = f"    {mark} {row['step']:>2}. {row['label']}"
        if row["status"] == "SKIPPED":
            line += f"  (skipped: {row['skip_reason']})"
        out.append(line)
    out.append("")
    out.append(f"  Completion: {r['completion_pct']}%  "
               f"(done {r['done_count']} · skipped {r['skipped_count']} · missing {r['missing_count']})")
    if r["missing_steps"]:
        out.append("\n  Missing steps (do these to finish):")
        for m in r["missing_steps"]:
            star = "  <- MANDATORY" if m["phase"] == MANDATORY_PHASE else ""
            out.append(f"    - {m['step']}. [{m['phase']}] {m['label']}{star}")
    for w in r["warnings"]:
        out.append(f"\n  WARNING: {w}")
    out.append("")
    out.append(f"  VERDICT: {r['verdict']}" +
               ("  (mandatory GET CURRENT gate forced this)" if r["mandatory_gate_forced_incomplete"] else ""))
    return "\n".join(out)


def main(argv: List[str]) -> int:
    p = argparse.ArgumentParser(
        description="Gate a GTD weekly review: completion %, named gaps, COMPLETE/INCOMPLETE verdict.",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog=__doc__,
    )
    p.add_argument("--done", default="", help='Comma-separated step numbers completed, e.g. "1,3,5"')
    p.add_argument("--skip", action="append", default=[],
                   help='Skip a step with a reason, e.g. --skip "9:no someday list yet" (repeatable)')
    p.add_argument("--list", action="store_true", help="Show the numbered ten-step checklist and exit")
    p.add_argument("--sample", action="store_true",
                   help="Run an embedded example review (always exits 0; the sample shows an INCOMPLETE verdict)")
    p.add_argument("--json", action="store_true", help="Emit JSON instead of text")
    args = p.parse_args(argv)

    if args.list:
        print(render_list())
        return 0

    try:
        if args.sample:
            done = parse_done("1,2,3,4,6,7,8")
            skips = parse_skips(["9:no someday list yet"])
        else:
            done = parse_done(args.done)
            skips = parse_skips(args.skip)
        result = evaluate(done, skips)
    except ValueError as e:
        print(f"error: {e}", file=sys.stderr)
        return 3

    if args.json:
        print(json.dumps(result, indent=2))
    else:
        print(render_human(result))

    if args.sample:
        return 0  # sample is illustrative; documented to always exit 0
    return result["exit_code"]


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
```
