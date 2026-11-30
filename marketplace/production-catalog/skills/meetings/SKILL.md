---
name: meetings
description: Use when someone wants to decide whether a meeting is worth calling, price a meeting in dollars, build a timeboxed agenda with desired outcomes, or turn messy meeting notes into owned action items — or says "should this be a meeting", "/cs-meeting-prep", or "/cs-meeting-actions". Runs a cost gate (ASYNC / NOT-READY / MEET), builds a decision-first agenda, and extracts an owner + due-date checklist that flags every orphan.
argument-hint: "[the meeting to gate, or the notes to extract actions from]"
license: MIT
metadata:
  version: 1.0.0
  build_pattern: "Path-B discipline skill — Rogelberg/HBR meeting-science canon + deterministic gate/agenda/extraction scripts"
  distinct_from: "project-management (team ceremonies + Jira delivery flow; this is personal meeting hygiene); business-operations/internal-comms (org-level communication design; this never auto-sends); productivity/capture (private brain-dump triage; this parses shared meeting notes)"
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined further down as a section with the same name — read that section when the text says to read the file. Nothing was removed; only the file references were rewritten to point at the sections. To run a command that names an inlined file, save that section to the same relative path first.

Inlined files:
- `references/action_item_discipline.md`
- `references/agenda_discipline.md`
- `references/meeting_cost_canon.md`
- `assets/example_agenda.md`
- `assets/meeting_gate_worksheet.md`
- `scripts/action_item_extractor.py`
- `scripts/agenda_builder.py`
- `scripts/meeting_cost_calculator.py`

Save the scripts together in one folder before running them.

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.



References to other skills (paths starting with `../` or naming another skill) are left as written; they resolve to that skill's own staged file in the catalog.


# Meetings — Cost Gate → Timeboxed Agenda → Owned Actions

> **Portability:** Reasoning-led skill with 3 stdlib Python scripts. No external APIs, no LLM calls
> in scripts, nothing auto-sent. The scripts fix the discipline; the user runs the meeting.

## What this does

Most meetings should be an email. This skill makes that testable: it prices a meeting in real
dollars, refuses to let it exist without a decision + agenda + owner, builds a timeboxed
decision-first agenda for the survivors, and afterwards turns raw notes into an owner + due-date
checklist that flags every orphan. An ASYNC verdict is a win, not a failure.

## Workflow — gate → agenda → run → extract

**1. Gate.** Before starting, ask one clarifying question if the decision to be made is unstated —
the gate cannot run honestly without it. Then price it and apply the three checks. No decision → ASYNC (exit 2): draft a memo
instead, stop here. Decision but missing agenda/owner → NOT-READY (exit 3), naming the gap.
All present → MEET (exit 0) with total cost and a cost-per-minute line.

**2. Agenda.** Only for MEET. Every topic needs a desired outcome — empty outcomes are refused by
name (exit 2). Decision topics (decide/choose/approve) sort before discuss/inform. Timeboxes plus
the mandatory 5-minute closing "actions recap" slot must fit `--length`, or the overflow is refused
with the exact overage (exit 3). Iterate — trim or split the named topic and re-run until it fits;
the stop condition is exit 0 (or the meeting goes async). Output includes a pre-read line.

**3. Run.** The user runs the meeting from the printed agenda. Hold the timeboxes; use the closing
slot to read every action aloud with its owner and date.

**4. Extract.** Feed the raw notes to the extractor: checkboxes, `ACTION:`/`TODO:` lines,
"@name will …" and "Name will … by date" patterns become a checklist grouped by owner, with
ORPHAN (no owner) and NO-DUE flags plus summary counts. Assign every orphan before posting — the
meeting is done when every action has an owner and a date; that completion check closes the loop.

```bash
# 1. Gate: should this meeting exist?
python3 the `scripts/meeting_cost_calculator.py` section below --attendees 6 --minutes 60 \
  --avg-rate 90 --include-refocus --has-decision --has-agenda --has-owner

# 2. Agenda: timeboxed, decision-first, outcomes mandatory
python3 the `scripts/agenda_builder.py` section below --length 45 \
  --topic "Q3 pricing:Decide usage-based vs seat-based:15:maria" \
  --topic "Launch risks:Discuss open launch blockers:15:sam"

# 4. Extract: raw notes -> owner + due-date checklist with ORPHAN/NO-DUE flags
python3 the `scripts/action_item_extractor.py` section below --input notes.md
```

## Scripts

| Script | Role |
|---|---|
| the `scripts/meeting_cost_calculator.py` section below | Dollars (attendees × minutes × rate, optional 23-min refocus overhead per attendee) + decision/agenda/owner gate → ASYNC / NOT-READY / MEET. |
| the `scripts/agenda_builder.py` section below | Timeboxed decision-first agenda; refuses empty outcomes and overflow; enforces pre-read line + 5-min closing actions-recap slot. |
| the `scripts/action_item_extractor.py` section below | Raw notes → owner-grouped markdown checklist with due dates, ORPHAN/NO-DUE flags, and summary counts. |

## References

- the `references/meeting_cost_canon.md` section below — the real cost of meetings and the should-this-exist gate (7 sources)
- the `references/agenda_discipline.md` section below — agendas as questions, timeboxing, decision-first ordering, pre-reads (7 sources)
- the `references/action_item_discipline.md` section below — why meetings without owned actions are theater (6 sources)

## Assets

- the `assets/example_agenda.md` section below — a full worked timeboxed agenda (gate verdict → ordered topics → closing recap)
- the `assets/meeting_gate_worksheet.md` section below — fillable should-this-be-a-meeting worksheet

## Rules

- **Gate before agenda.** Never build an agenda for a meeting that hasn't passed the gate.
- **No decision, no meeting.** Status updates go async, every time.
- **No desired outcome, no agenda slot.** The builder refuses; go get the outcome.
- **Every action item has an owner and a date — or it is not an action item.** Flag, never drop.
- **Never auto-send.** No invites, no emails, no messages. Output is text the user sends.

## Distinct From (don't reach for the wrong skill)

- **`project-management/`** — team ceremonies, sprint cadence, Jira delivery flow. This gates one
  meeting at a time for the person calling it.
- **`business-operations/internal-comms`** — org-level communication design. This never designs a
  comms program and never sends anything.
- **`productivity/capture`** — triages a private brain-dump. This parses a shared meeting's notes.

---

**Version:** 1.0.0
**Build pattern:** Path-B discipline skill — meeting-science canon preserved + deterministic gate/agenda/extraction scripts added.

## references/action_item_discipline.md (inlined)

# Action-Item Discipline — why meetings without owned actions are theater

The third discipline of the `meetings` skill: the meeting's output is not the discussion, the
slides, or even the decision — it is the set of committed next actions that exist afterwards. A
meeting that ends without owned, dated actions consumed its budget and produced a feeling. This
file documents the canon behind `action_item_extractor.py` and its two flags, **ORPHAN** (no
owner) and **NO-DUE** (no date).

## The next-action rule (why vague intentions don't survive)

David Allen's *Getting Things Done* (Penguin, 2001) built its entire system on one observation:
outcomes don't get done, **next actions** do. "Handle the pricing situation" is a project;
"Maria sends the pricing one-pager by Friday" is an action. Allen's test — *what's the very next
physical, visible activity, and who takes it?* — is exactly the shape the extractor demands: a
verb, an owner, a date. Anything in the notes that fails the test ("we should think about X",
"the team agreed X matters") is deliberately not extracted, because promoting sentiment to a
checklist launders vagueness into false progress.

## One owner, not a committee

Every extracted item gets exactly one owner or an **ORPHAN** flag. This is the "Driver" /
"Accountable" insight of the DACI and RACI decision frameworks (documented in the Atlassian Team
Playbook's DACI play): when a task has two owners it has zero, because each can reasonably assume
the other has it. The extractor never auto-assigns an orphan — assignment is a human commitment,
and a name typed by a script is not a commitment. The flag's job is to force the assignment
conversation while the room (or thread) still remembers agreeing to the work.

## A date, or it drifts

George Doran's original SMART memo ("There's a S.M.A.R.T. Way to Write Management's Goals and
Objectives," *Management Review*, 1981) made **time-bound** one of the five criteria for a reason:
an undated commitment cannot be late, so it never becomes urgent, so it loses every scheduling
contest against work that can. The extractor captures "by/due/before <date>" phrasings and flags
the rest **NO-DUE**. The fix costs five seconds at recap time ("Alex — by when?") and is the
highest-leverage edit anyone makes to meeting notes.

## Implementation intentions (the psychology of "who + when")

The owner + date rule is not managerial superstition; it has a mechanism. Peter Gollwitzer's
implementation-intentions research shows that goals formulated as *if-then* plans — specifying
when, where, and how the action happens — are acted on at substantially higher rates than
equally-motivated abstract goals, across dozens of studies (Peter M. Gollwitzer, "Implementation
Intentions: Strong Effects of Simple Plans," *American Psychologist*, 1999; meta-analysis:
Gollwitzer & Sheeran, *Advances in Experimental Social Psychology*, 2006). An action item with an
owner and a date is an implementation intention; one without is a wish. Likewise, Locke and
Latham's goal-setting research — the most replicated result in organizational psychology — shows
specific, difficult goals reliably outperform "do your best" vagueness (Edwin A. Locke & Gary P.
Latham, "Building a Practically Useful Theory of Goal Setting and Task Motivation,"
*American Psychologist*, 2002).

## Follow-through is the dropped phase

Steven Rogelberg's meeting research finds the post-meeting phase is where most meeting value
leaks: actions go unrecorded, unowned, or unrevisited, and recurring meetings quietly re-discuss
last week's conclusions (*The Surprising Science of Meetings*, Oxford University Press, 2019).
His prescriptions map one-to-one onto this skill's mechanics: end with a recap of commitments
(the agenda builder's mandatory closing slot), record owner + deadline for each (the extractor's
output shape), and open the next meeting against the last list (the emitted markdown checklist is
built to be pasted into the next agenda's pre-read).

## Why extraction is deterministic

The extractor uses fixed patterns — checkboxes, `ACTION:`/`TODO:` prefixes, "@name will …",
"Name will … by date" — rather than judgment. Two reasons. First, auditability: anyone can look at
a line of notes and know whether it will extract, so the discipline is teachable ("write it as
`ACTION: @sam … by Friday` and it will never be lost"). Second, honesty: a fuzzy extractor that
infers actions from vibes recreates the original problem — commitments nobody actually made. If
the notes contain no extractable actions, the correct output is the uncomfortable summary line
saying so, not an invented checklist.

## Sources

1. David Allen, *Getting Things Done: The Art of Stress-Free Productivity*, Penguin, 2001
   (next-action discipline; the verb-owner test).
2. Steven G. Rogelberg, *The Surprising Science of Meetings*, Oxford University Press, 2019
   (follow-through as the dropped phase; end-with-recap prescription).
3. Atlassian Team Playbook, "DACI: Decision-making framework" (single Driver/Accountable;
   two owners = zero owners).
4. George T. Doran, "There's a S.M.A.R.T. Way to Write Management's Goals and Objectives,"
   *Management Review*, 1981 (time-bound as a first-class criterion).
5. Peter M. Gollwitzer, "Implementation Intentions: Strong Effects of Simple Plans," *American
   Psychologist*, 1999 (and Gollwitzer & Sheeran 2006 meta-analysis) — who/when/where plans get
   acted on; wishes don't.
6. Edwin A. Locke & Gary P. Latham, "Building a Practically Useful Theory of Goal Setting and
   Task Motivation," *American Psychologist*, 2002 (specific goals beat vague ones).

## references/agenda_discipline.md (inlined)

# Agenda Discipline — questions, timeboxes, decisions first, an owner, a pre-read

The second discipline of the `meetings` skill: a meeting that passed the cost gate still fails if
its agenda is a list of nouns. This file documents the canon behind `agenda_builder.py` — why every
topic must carry a desired outcome, why timeboxes are budgets rather than suggestions, why decision
topics go first, and why the pre-read and the closing actions-recap slot are non-negotiable.

## Agendas as questions (the desired-outcome rule)

Steven Rogelberg's meeting research produced a counterintuitive result: merely *having* an agenda
does not predict meeting effectiveness — attendees rate agenda'd and agenda-less meetings about the
same. What predicts effectiveness is an agenda built from **questions to be answered**, because a
question forces the organizer to know what "done" looks like, makes the right attendee list
self-evident (invite whoever is needed to answer), and gives the meeting a natural end (the
question is answered) (Rogelberg, *The Surprising Science of Meetings*, Oxford University Press,
2019; and his HBR guidance "Why Your Meetings Stink — and What to Do About It," *Harvard Business
Review*, January–February 2019).

`agenda_builder.py` operationalizes this as a hard rule: **no desired outcome, no agenda slot.**
A topic supplied with an empty outcome field is refused by name (exit 2). "Roadmap" is a noun;
"Decide whether the roadmap slips two weeks" is a meeting.

## Timeboxing (Parkinson's law made operational)

"Work expands so as to fill the time available for its completion" (C. Northcote Parkinson,
"Parkinson's Law," *The Economist*, 1955). Discussion is the purest case: an unbounded topic
consumes whatever remains. The counter-discipline is the timebox — a fixed allocation that ends
the topic whether or not the room feels finished — which is the load-bearing mechanism of Scrum's
every ceremony: the sprint, the daily scrum's fifteen minutes, the review, the retro (Jeff
Sutherland, *Scrum: The Art of Doing Twice the Work in Half the Time*, Crown Business, 2014;
Schwaber & Sutherland, *The Scrum Guide*). The builder therefore:

- requires per-topic minutes and refuses an agenda whose timeboxes (plus the closing buffer)
  exceed the meeting length, naming the exact overflow (exit 3) — a budget you can silently
  overdraw is not a budget;
- prints start–end offsets per topic so the running meeting can see the clock, not just the list;
- treats slack as a feature: finish early, end early.

## Decisions first

The builder sorts topics whose outcome starts with **decide / choose / approve** ahead of
discuss/inform topics. Three converging reasons:

1. **Energy and attention decay.** Decision quality degrades as a session wears on; putting the
   decision in the last five minutes buys either a rushed call or a follow-up meeting. HBR's
   practical agenda guidance consistently recommends sequencing the most important items first —
   also because meetings compress from the end when they start late or run over.
2. **Grove's mission-meeting logic.** If the meeting exists to produce a decision (Grove, *High
   Output Management*, 1983), the decision *is* the meeting; everything else is garnish and should
   be treated as such — or moved to the pre-read.
3. **Inform topics are the weakest claim on synchronous time.** If an inform topic gets squeezed
   out by the sort order, that is the system working: it likely belonged in the memo anyway.

## The owner role

Every topic carries a named owner — the person who drives that timebox, states the question, and
is accountable for its outcome landing in the actions recap. The meeting as a whole has an owner
too (checked upstream by the cost gate). This is Rogelberg's "meeting leader as steward of
everyone's time" plus Grove's chairman-accountability rule, made explicit per-slot so
responsibility cannot diffuse across the invite list.

## The pre-read line

Every generated agenda opens with a pre-read instruction: circulate the material ahead; the
meeting starts assuming it was read. This is Amazon's narrative-memo practice inverted for
ordinary meetings — Bezos's argument for the six-page memo (documented in Amazon shareholder
letters and public remarks) is that writing forces complete thoughts and reading in advance means
the meeting spends its synchronous minutes on the decision, not the download. A meeting that
re-presents the pre-read punishes exactly the people who prepared.

## The closing actions-recap slot

The builder reserves a mandatory 5-minute closing slot: read every action aloud — owner and due
date — before anyone leaves. Two safety properties motivate making it structural rather than
aspirational. First, follow-through is the most commonly dropped meeting phase (Rogelberg), and a
slot on the clock cannot be skipped invisibly. Second, in decision meetings, dissent and confusion
surface late; a recap slot is the last cheap moment to catch "wait, that's not what I agreed to" —
which only happens if people feel safe saying it, Amy Edmondson's core argument for psychological
safety in decision-making teams (Amy C. Edmondson, *The Fearless Organization*, Wiley, 2018).

## Sources

1. Steven G. Rogelberg, *The Surprising Science of Meetings*, Oxford University Press, 2019
   (agenda-as-questions; leader as steward; follow-through gap).
2. Steven G. Rogelberg, "Why Your Meetings Stink — and What to Do About It," *Harvard Business
   Review*, January–February 2019 (question-shaped agendas; invite-list implications).
3. C. Northcote Parkinson, "Parkinson's Law," *The Economist*, 1955 (work expands to fill the time
   available — the case for timeboxes).
4. Jeff Sutherland, *Scrum: The Art of Doing Twice the Work in Half the Time*, Crown Business,
   2014 (timeboxing as the core ceremony mechanism; also Schwaber & Sutherland, *The Scrum Guide*).
5. Andrew S. Grove, *High Output Management*, Random House, 1983 (process vs mission meetings;
   the decision is the meeting; chairman accountability).
6. Jeff Bezos, Amazon shareholder letters + public remarks (narrative memo pre-read; synchronous
   time spent on the decision, not the download).
7. Amy C. Edmondson, *The Fearless Organization*, Wiley, 2018 (psychological safety in decision
   meetings — why the recap slot must invite dissent).

## references/meeting_cost_canon.md (inlined)

# Meeting Cost Canon — what a meeting really costs, and the should-this-exist gate

The first discipline of the `meetings` skill is treating a meeting as a purchase. Nobody would sign
a $600 invoice without asking what it buys, yet a six-person hour at a $90 fully-loaded rate is
exactly that — approved with one calendar click. This file documents the canon behind
`meeting_cost_calculator.py`: why the price must be said out loud, why the refocus overhead is real,
and why "no decision, no meeting" is the correct default.

## The scale of the problem

- **Executives average ~23 hours a week in meetings**, up from under 10 hours in the 1960s, and 71%
  of senior managers surveyed said meetings are unproductive and inefficient (Leslie Perlow,
  Constance Noonan Hadley & Eunice Eun, "Stop the Meeting Madness," *Harvard Business Review*,
  July–August 2017). Perlow et al.'s core finding: dysfunctional meeting cultures self-perpetuate
  because no individual meeting ever gets billed for its cost.
- **Most meetings fail by design, not execution.** Steven Rogelberg's research program (surveying
  thousands of employees and leaders) finds roughly half of meeting time is rated ineffective by
  attendees, and the strongest lever is what happens *before* the meeting: whether it should exist,
  who is invited, and what the agenda demands (Steven G. Rogelberg, *The Surprising Science of
  Meetings*, Oxford University Press, 2019).
- **Deleting meetings works.** Shopify started 2023 by removing all recurring meetings with more
  than two people (~12,000 events) and later shipped an internal **meeting cost calculator** that
  embeds a dollar figure into every calendar invite — a typical 30-minute, 3-person meeting priced
  between $700 and $1,600. The point was behavioral: people decline purchases they would have
  accepted as invites.
- **Industry surveys agree on the waste.** Doodle's "State of Meetings" report estimated poorly
  organized meetings cost businesses in the tens of billions annually across the US and UK alone;
  Atlassian's long-running "you waste a lot of time at work" meeting statistics put the average
  employee at ~31 hours per month in unproductive meetings. Exact figures vary by survey; the
  direction never does.

## The refocus overhead (`--include-refocus`)

The invite says 30 minutes; the attention bill is larger. Gloria Mark's interruption research at
UC Irvine measured an average of about **23 minutes to return to the interrupted task** after a
context switch (Gloria Mark, Daniela Gudith & Ulrich Klocke, "The Cost of Interrupted Work: More
Speed and Stress," *CHI*, 2008). A mid-morning meeting is an interruption for every attendee doing
focused work, which is why the calculator's `--include-refocus` flag adds 23 minutes per attendee
at the same hourly rate. It is an estimate — deliberately conservative (one refocus, not two) — and
it routinely doubles the sticker price of short meetings, which is the point.

## The gate: decision, agenda, owner

The calculator refuses a MEET verdict unless three things exist:

1. **A decision** (`--has-decision`). Andy Grove's taxonomy separates *process* meetings
   (one-on-ones, staff reviews — scheduled, informational) from *mission* meetings, which exist to
   produce a decision (Andrew S. Grove, *High Output Management*, Random House, 1983). An ad-hoc
   meeting with no decision is a status update wearing a meeting's clothes — Grove's rule was that
   a mission meeting that produces no decision is a failure of the chairman, not the attendees.
   Status flows async: Amazon's practice replaces presentation meetings with a silently-read
   six-page narrative memo, and its "two-pizza team" rule caps the audience — both documented across
   Jeff Bezos's shareholder letters and his explanation that "PowerPoint-style presentations
   somehow give permission to gloss over ideas."
2. **An agenda** (`--has-agenda`). Rogelberg's finding is blunt: agendas per se don't correlate
   with meeting quality — *prepared, question-shaped* agendas do (see
   [`agenda_discipline.md`](agenda_discipline.md)). The gate checks existence; the agenda builder
   enforces quality.
3. **An owner** (`--has-owner`). Perlow et al. and Rogelberg converge here: someone must be
   accountable for the meeting achieving its outcome and for follow-through afterwards. A meeting
   nobody owns produces minutes nobody reads.

Missing the decision → **ASYNC** (the cheapest meeting is no meeting). Missing agenda or owner with
a real decision on the table → **NOT-READY**: the meeting may deserve to exist, but not yet.

## Why the verdict is ternary, not a score

A 0–100 "meeting quality score" invites negotiation. Three verdicts with hard edges do not:
ASYNC ends the conversation (write the memo), NOT-READY names exactly what to fix, and MEET prints
the invoice — total cost plus cost-per-minute — so the agenda's timeboxes get budgeted like money.
This mirrors Shopify's design insight: the number changes behavior only when it arrives *before*
the commitment is made.

## Sources

1. Leslie Perlow, Constance Noonan Hadley & Eunice Eun, "Stop the Meeting Madness," *Harvard
   Business Review*, July–August 2017 (23 hrs/week; self-perpetuating meeting cultures).
2. Steven G. Rogelberg, *The Surprising Science of Meetings*, Oxford University Press, 2019
   (meeting-science canon; pre-meeting levers dominate).
3. Shopify meeting-cost calculator + recurring-meeting purge, 2023 (cost surfaced in the invite;
   ~12,000 events deleted; widely covered, incl. Bloomberg/Reuters reporting).
4. Jeff Bezos, Amazon shareholder letters + public remarks (silent six-page narrative memo;
   two-pizza team rule capping meeting size).
5. Doodle, "State of Meetings" report (survey-based estimate of the cost of poorly organized
   meetings across US/UK).
6. Atlassian, "You Waste a Lot of Time at Work" meeting statistics (~31 unproductive meeting
   hours/month per employee).
7. Andrew S. Grove, *High Output Management*, Random House, 1983 (meetings as the medium of
   managerial work; process vs mission meetings; a decision-less mission meeting is a failure).
8. Gloria Mark, Daniela Gudith & Ulrich Klocke, "The Cost of Interrupted Work," *CHI* 2008
   (~23-minute refocus after interruption — the basis of `--include-refocus`).

## assets/example_agenda.md (inlined)

# Worked Example — Q3 Pricing Decision Meeting

A full pass through the `meetings` skill for a real meeting, from gate to agenda. Use it as the
canonical shape for what the scripts produce and how the pieces snap together.

## Step 1 — The gate

```bash
python scripts/meeting_cost_calculator.py --attendees 6 --minutes 45 \
  --avg-rate 90 --include-refocus --has-decision --has-agenda --has-owner
```

```
Meeting Cost Gate (should this meeting exist?)
================================================================
  Attendees: 6   Length: 45 min   Rate: $90/hr
  Direct cost:  $    405.00   (6 x 45 min x $90/hr)
  Refocus cost: $    207.00   (23 min refocus overhead per attendee)
  TOTAL COST:   $    612.00

  Gate: decision=yes | agenda=yes | owner=yes

  VERDICT: MEET
  Gate passed: decision + agenda + owner. This meeting has earned its slot. It costs $612.00 —
  budget the agenda timeboxes like money.

  Every minute of this meeting costs $13.60 — price each agenda topic's timebox against that.
```

**MEET** — proceed to the agenda. (Had there been no decision, the verdict would be ASYNC and the
next step would be a memo outline, not an agenda.)

## Step 2 — The agenda

```bash
python scripts/agenda_builder.py --length 45 \
  --topic "Metrics review:Inform team of the activation trend:5:alex" \
  --topic "Q3 pricing:Decide usage-based vs seat-based:15:maria" \
  --topic "Launch risks:Discuss open launch blockers:15:sam"
```

Note what the builder did below: the **decision topic sorted to the front** even though it was
supplied second, every topic carries a desired outcome and an owner, and the closing actions-recap
slot is pinned to the end of the meeting.

```markdown
# Agenda — 45 minutes, 3 topics

**Pre-read:** circulate the relevant doc(s) at least a day ahead. The meeting starts assuming the
pre-read was read — no recap slot for skippers.

| # | Timebox | Topic | Desired outcome | Owner |
|---|---------|-------|-----------------|-------|
| 1 | 00–15 min (15 min) | Q3 pricing | Decide usage-based vs seat-based | maria |
| 2 | 15–20 min (5 min) | Metrics review | Inform team of the activation trend | alex |
| 3 | 20–35 min (15 min) | Launch risks | Discuss open launch blockers | sam |
| ✔ | 40–45 min (5 min) | **Actions recap** | Read every action aloud: owner + due date, or it is not an action | meeting owner |

_5 min of slack before the recap — if topics finish early, end early. Nobody has ever complained
about a meeting ending early._
```

## What refusal looks like

Two inputs the builder will not accept, so you see them before you hit them:

- **Empty desired outcome** (`--topic "Roadmap::10:sam"`) → exit 2:
  `REFUSED (REFUSED-NO-OUTCOME): No desired outcome, no agenda slot. Topics refused: "Roadmap". Go get the outcome, then rebuild.`
- **Overflow** (topics totaling 50 min into `--length 45`) → exit 3:
  `REFUSED (REFUSED-OVERFLOW): Timeboxes (50 min) + closing actions-recap buffer (5 min) = 55 min, but the meeting is 45 min — 10 min over. Cut a topic, shrink a timebox, or move an inform topic to the pre-read.`

## Step 3 — After the meeting

Feed the raw notes to `action_item_extractor.py` and walk the flags — see
[`meeting_gate_worksheet.md`](meeting_gate_worksheet.md) for the fillable pre-meeting worksheet
that keeps the next meeting honest too.

## assets/meeting_gate_worksheet.md (inlined)

# Should This Be a Meeting? — Fillable Gate Worksheet

Fill this in **before** sending the invite. If you can't fill a required line, the meeting is not
ready to be called — that's the worksheet working, not failing. Pairs with
`scripts/meeting_cost_calculator.py`, which turns the answers into an ASYNC / NOT-READY / MEET
verdict with a dollar figure.

## 1. The decision (required)

> No decision, no meeting. A status update goes async, every time.

**The specific decision this meeting will make:**

- _____________________________________________________________________

**What happens if this decision is NOT made this week:**

- _____________________________________________________________________

*If you wrote "share an update", "align", or "sync" above — stop. Draft the memo/thread instead
and send it to the same list. You just saved the full cost below.*

## 2. The price

| Input | Value |
|---|---|
| Attendees (only people needed to make the decision) | _______ |
| Length in minutes | _______ |
| Avg fully-loaded hourly rate ($90 if unsure) | _______ |
| Include 23-min refocus overhead per attendee? (y/n) | _______ |

```bash
python scripts/meeting_cost_calculator.py \
  --attendees ___ --minutes ___ --avg-rate ___ --include-refocus \
  --has-decision --has-agenda --has-owner
```

**Total cost: $ _______** — Would you approve this as an invoice for the decision in section 1?
If no, cut attendees or minutes until you would.

## 3. The owner (required)

**Named meeting owner** (runs the timeboxes, owns the recap, chases the actions):

- _____________________________________________________________________

## 4. The agenda (required — outcomes, not nouns)

Every topic needs a desired outcome starting with a verb. **Decide / choose / approve** topics go
first. If a topic's outcome starts with "inform", ask whether it belongs in the pre-read instead.

| Topic | Desired outcome (verb first) | Minutes | Topic owner |
|---|---|---|---|
| ______________ | ______________________________ | _____ | _________ |
| ______________ | ______________________________ | _____ | _________ |
| ______________ | ______________________________ | _____ | _________ |

**Timebox check:** topics total _____ min + 5 min closing actions-recap = _____ min ≤ meeting
length _____ min? If not, cut — don't stretch the meeting.

## 5. The pre-read

**Doc(s) to circulate ahead:** _______________________________________________

**Sent by (owner + date):** _________________________________________________

## 6. Commitments for the room

- [ ] The meeting ends with the actions recap: every action read aloud with **owner + due date**.
- [ ] Actions without an owner get assigned before anyone leaves — no orphans out the door.
- [ ] Notes go through `scripts/action_item_extractor.py` and the checklist is posted the same day.
- [ ] If the decision gets made early, the meeting ends early.

---

**Gate verdict (from the calculator):**  ASYNC ☐   NOT-READY ☐   MEET ☐

*ASYNC → write the memo. NOT-READY → fix the named gap, re-run. MEET → build the agenda with
`scripts/agenda_builder.py` and send the invite with the pre-read attached.*

## scripts/action_item_extractor.py (inlined — save as action_item_extractor.py to run)

```python
#!/usr/bin/env python3
"""action_item_extractor.py — Turn raw meeting notes into an owned, dated action checklist.

The `meetings` skill's third discipline: a meeting that ends without owned, dated actions was
theater. This script parses raw notes (from --input FILE or stdin) and extracts action items via
deterministic patterns:

  - "- [ ] ..." / "* [ ] ..."          markdown checkboxes
  - "ACTION: ..." / "TODO: ..."        explicit prefixes (case-insensitive)
  - "@name will ..." / "@name to ..."  mention-owned commitments
  - "Name will <verb> ... by <date>"   prose commitments (capitalized name, pronouns excluded)

For every item it captures the OWNER (an @mention leading the item, or the leading
"Name will/to" name) and the DUE DATE ("by/due/before <weekday|today|tomorrow|EOD|EOW|
YYYY-MM-DD|D/M|Month D>") when present, then flags:

  ORPHAN  — no owner captured. Unowned actions die; assign before posting.
  NO-DUE  — owner but no date. Undated actions drift; date them now.

Output: a markdown checklist grouped by owner (orphans last, loudly) + summary counts, or --json.

NO LLM CALLS. Pure regex + grouping. Stdlib only. Nothing is sent anywhere.

Usage:
    python action_item_extractor.py --input notes.md
    cat notes.md | python action_item_extractor.py
    python action_item_extractor.py --sample --json
"""

import argparse
import json
import re
import sys
from typing import Any, Dict, List, Optional, Tuple

CHECKBOX_RE = re.compile(r"^\s*[-*]\s*\[\s*\]\s*(?P<text>.+)$")
PREFIX_RE = re.compile(r"^\s*(?:ACTION|TODO)\s*:\s*(?P<text>.+)$", re.IGNORECASE)
MENTION_OWNED_RE = re.compile(r"^\s*@(?P<owner>[A-Za-z][\w.\-]*)\s+(?:will|to)\s+(?P<text>.+)$")
NAME_WILL_RE = re.compile(r"^\s*(?P<owner>[A-Z][a-zA-Z]+)\s+(?:will|to)\s+(?P<text>.+)$")
MENTION_HEAD_RE = re.compile(r"^\s*@(?P<owner>[A-Za-z][\w.\-]*)\s*[:,—-]?\s*(?P<text>.*)$")
INNER_NAME_WILL_RE = re.compile(r"^(?P<owner>[A-Z][a-zA-Z]+)\s+(?:will|to)\s+(?P<text>.+)$")

_DATE_TOKEN = (
    r"(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|today|tomorrow|eod|eow"
    r"|\d{4}-\d{2}-\d{2}"
    r"|\d{1,2}/\d{1,2}(?:/\d{2,4})?"
    r"|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+\d{1,2})"
)
DUE_RE = re.compile(r"\b(?:by|due|before)\s+(?P<due>" + _DATE_TOKEN + r")\b", re.IGNORECASE)

PRONOUNS = {"We", "I", "It", "They", "This", "That", "You", "He", "She",
            "Everyone", "Someone", "Anybody", "Nobody", "Team", "The"}

# Sentence-initial capitalized words that are never a person committing to an action.
NON_OWNER_WORDS = PRONOUNS | {
    "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday",
    "January", "February", "March", "April", "May", "June", "July", "August",
    "September", "October", "November", "December",
    "Today", "Tomorrow", "Tonight", "Next", "Last", "There",
    "Everything", "Nothing", "Something", "Everybody",
}

# "Name will <stative>" is a prediction or status, not a commitment
# ("Friday will be a half day", "Design will need another pass").
STATIVE_CONTINUATIONS = {"be", "need", "probably", "likely", "not", "also",
                         "still", "never", "just", "only"}


def _is_commitment(text: str, owner: str) -> bool:
    """A 'Name will/to ...' line is a commitment only if Name can be a person
    and what follows reads as an action, not a stative prediction."""
    if owner in NON_OWNER_WORDS:
        return False
    first = text.strip().split(None, 1)[0].lower() if text.strip() else ""
    return first not in STATIVE_CONTINUATIONS

EPILOG = """\
exit codes:
  0   success — checklist emitted (ORPHAN / NO-DUE items are flagged in the output, not fatal)
  2   no input — neither --input, --sample, nor piped stdin was provided (or file unreadable)

--help and --sample exit 0.
"""


def _extract_owner_and_text(text: str, owner: Optional[str]) -> Tuple[Optional[str], str]:
    """Refine owner from an already-captured action text.

    Only a mention that LEADS the item confers ownership ("@sam: book the room",
    "@sam to book the room"). A mid-text mention is the task's object, not its
    owner ("follow up with @sam") — those stay ORPHAN for a human to assign.
    """
    m = MENTION_OWNED_RE.match(text.strip())
    if m:  # "@owner will/to rest" at the head — strip the owner phrase from the text
        return m.group("owner"), m.group("text")
    m = MENTION_HEAD_RE.match(text.strip())
    if m:
        return m.group("owner"), (m.group("text") or text)
    m = INNER_NAME_WILL_RE.match(text.strip())
    if m and _is_commitment(m.group("text"), m.group("owner")):
        return m.group("owner"), m.group("text")
    return owner, text


def extract(notes: str) -> List[Dict[str, Any]]:
    items: List[Dict[str, Any]] = []
    for lineno, raw in enumerate(notes.splitlines(), 1):
        line = raw.rstrip()
        if not line.strip():
            continue
        owner: Optional[str] = None
        text: Optional[str] = None

        m = CHECKBOX_RE.match(line)
        if m:
            text = m.group("text").strip()
        else:
            m = PREFIX_RE.match(line)
            if m:
                text = m.group("text").strip()
            else:
                m = MENTION_OWNED_RE.match(line)
                if m:
                    owner, text = m.group("owner"), m.group("text").strip()
                else:
                    m = NAME_WILL_RE.match(line)
                    if m and _is_commitment(m.group("text"), m.group("owner")):
                        owner, text = m.group("owner"), m.group("text").strip()

        if text is None:
            continue

        # Refine only when no owner was captured at the head of the line — an
        # already-owned commitment may legitimately name other people in its text
        # ("@maria will ask @sam to review") without transferring ownership.
        if owner is None:
            owner, text = _extract_owner_and_text(text, owner)
        due_m = DUE_RE.search(line)
        due = due_m.group("due") if due_m else None
        text = text.rstrip(".").strip()

        flags: List[str] = []
        if not owner:
            flags.append("ORPHAN")
        if not due:
            flags.append("NO-DUE")
        items.append({"line": lineno, "text": text, "owner": owner, "due": due, "flags": flags})
    return items


def summarize(items: List[Dict[str, Any]]) -> Dict[str, int]:
    return {
        "total": len(items),
        "owned": sum(1 for i in items if i["owner"]),
        "orphans": sum(1 for i in items if "ORPHAN" in i["flags"]),
        "no_due": sum(1 for i in items if "NO-DUE" in i["flags"]),
    }


def render_markdown(items: List[Dict[str, Any]]) -> str:
    out: List[str] = ["## Action Items", ""]
    if not items:
        out.append("_No action items detected. If decisions were made, they left no owners — "
                    "that is worth fixing in the room next time._")
        return "\n".join(out)

    owners = sorted({i["owner"] for i in items if i["owner"]}, key=str.lower)
    for owner in owners:
        out.append(f"### {owner}")
        for i in items:
            if i["owner"] == owner:
                due = f" — due {i['due']}" if i["due"] else "  **[NO-DUE — date it now]**"
                out.append(f"- [ ] {i['text']}{due}")
        out.append("")

    orphans = [i for i in items if not i["owner"]]
    if orphans:
        out.append("### (unassigned) — ORPHANS, assign before posting")
        for i in orphans:
            due = f" — due {i['due']}" if i["due"] else ""
            out.append(f"- [ ] {i['text']}{due}  **[ORPHAN]**")
        out.append("")

    s = summarize(items)
    out.append(f"**Summary:** {s['total']} actions · {s['owned']} owned · "
               f"{s['orphans']} ORPHAN · {s['no_due']} NO-DUE")
    if s["orphans"]:
        out.append("")
        out.append("_Every action item has an owner and a date — or it is not an action item. "
                   "Assign the orphans while the room still remembers agreeing to them._")
    return "\n".join(out)


SAMPLE_NOTES = """\
Notes — Q3 planning sync

Maria will send the pricing one-pager by Friday.
We agreed the roadmap shape looks fine overall.
- [ ] update the launch checklist
ACTION: @sam to book the security review by 2026-07-24
TODO: draft the customer announcement email
Alex will confirm vendor pricing.
It will probably rain during the offsite.
"""


def main(argv: List[str]) -> int:
    p = argparse.ArgumentParser(
        description="Extract owned, dated action items from raw meeting notes (flags ORPHAN / NO-DUE).",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog=EPILOG,
    )
    p.add_argument("--input", metavar="FILE", help="Notes file to read (otherwise stdin is used)")
    p.add_argument("--sample", action="store_true", help="Run on the embedded example notes")
    p.add_argument("--json", action="store_true", help="Emit machine-readable JSON instead of markdown")
    args = p.parse_args(argv)

    if args.sample:
        notes = SAMPLE_NOTES
    elif args.input:
        try:
            with open(args.input, "r", encoding="utf-8") as f:
                notes = f.read()
        except OSError as e:
            print(f"error: cannot read {args.input}: {e}", file=sys.stderr)
            return 2
    elif not sys.stdin.isatty():
        notes = sys.stdin.read()
    else:
        p.print_help()
        print("\nerror: provide --input FILE, pipe notes on stdin, or use --sample", file=sys.stderr)
        return 2

    items = extract(notes)
    if args.json:
        print(json.dumps({"items": items, "summary": summarize(items)}, indent=2))
    else:
        print(render_markdown(items))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
```

## scripts/agenda_builder.py (inlined — save as agenda_builder.py to run)

```python
#!/usr/bin/env python3
"""agenda_builder.py — Build a timeboxed, decision-first agenda where every topic has an outcome.

The `meetings` skill's second discipline. Feed it topics as
    --topic "title:desired_outcome:minutes:owner"
plus the total meeting length (--length). It enforces the agenda canon deterministically:

  1. NO DESIRED OUTCOME, NO AGENDA SLOT — any topic with an empty outcome is refused, by name.
  2. TIMEBOXES ARE A BUDGET — topic timeboxes + a mandatory 5-minute closing "actions recap"
     buffer must fit --length, or the agenda is refused with the exact overflow.
  3. DECISIONS FIRST — topics whose outcome starts with decide/choose/approve sort before
     discuss/inform topics, so the decision gets fresh brains, not the last five minutes.
  4. PRE-READ — the agenda opens with a pre-read line (circulate ahead; the meeting assumes it
     was read) and closes with the actions-recap slot (every action gets an owner + a date).

NO LLM CALLS. Pure parsing + ordering + arithmetic. Stdlib only. Nothing is sent or scheduled.

Usage:
    python agenda_builder.py --length 45 \\
        --topic "Q3 pricing:Decide usage-based vs seat-based:15:maria" \\
        --topic "Launch risks:Discuss open launch blockers:15:sam"
    python agenda_builder.py --sample
    python agenda_builder.py --sample --json
"""

import argparse
import json
import sys
from typing import Any, Dict, List

CLOSING_BUFFER_MIN = 5  # mandatory closing "actions recap" slot
DECISION_PREFIXES = ("decide", "choose", "approve")

EPILOG = """\
exit codes:
  0   agenda built (timeboxes + 5-min closing buffer fit --length; all outcomes present)
  1   usage error — malformed --topic spec or bad/missing flags (never a verdict)
  2   refused — one or more topics has an empty desired outcome (named in output)
  3   refused — timeboxes + 5-min closing buffer exceed --length (overflow named in output)

--help and --sample exit 0.
"""


def parse_topic(spec: str) -> Dict[str, Any]:
    # Split the two structured fields (minutes, owner) from the right, then the
    # title at the first colon — so a desired outcome may itself contain colons.
    parts = spec.rsplit(":", 2)
    if len(parts) != 3 or ":" not in parts[0]:
        raise ValueError(
            f'malformed --topic "{spec}" — expected 4 colon-separated fields: '
            '"title:desired_outcome:minutes:owner" (colons are allowed inside '
            "desired_outcome; the title must not contain one)"
        )
    head, minutes_raw, owner = parts
    title, outcome = head.split(":", 1)
    title, outcome, minutes_raw, owner = (p.strip() for p in (title, outcome, minutes_raw, owner))
    try:
        minutes = int(minutes_raw)
    except ValueError:
        raise ValueError(f'malformed --topic "{spec}" — minutes must be an integer, got "{minutes_raw}"')
    if minutes < 1:
        raise ValueError(f'malformed --topic "{spec}" — minutes must be >= 1')
    if not title:
        raise ValueError(f'malformed --topic "{spec}" — title is empty')
    is_decision = outcome.lower().startswith(DECISION_PREFIXES)
    return {"title": title, "outcome": outcome, "minutes": minutes, "owner": owner,
            "kind": "decision" if is_decision else "discuss/inform"}


def build(topics: List[Dict[str, Any]], length: int) -> Dict[str, Any]:
    empty = [t["title"] for t in topics if not t["outcome"]]
    if empty:
        return {
            "status": "REFUSED-NO-OUTCOME",
            "exit_code": 2,
            "offenders": empty,
            "message": ("No desired outcome, no agenda slot. Topics refused: "
                        + ", ".join(f'"{t}"' for t in empty)
                        + ". Go get the outcome, then rebuild."),
        }

    topic_minutes = sum(t["minutes"] for t in topics)
    budget = topic_minutes + CLOSING_BUFFER_MIN
    if budget > length:
        overflow = budget - length
        return {
            "status": "REFUSED-OVERFLOW",
            "exit_code": 3,
            "topic_minutes": topic_minutes,
            "closing_buffer": CLOSING_BUFFER_MIN,
            "length": length,
            "overflow_minutes": overflow,
            "message": (f"Timeboxes ({topic_minutes} min) + closing actions-recap buffer "
                        f"({CLOSING_BUFFER_MIN} min) = {budget} min, but the meeting is "
                        f"{length} min — {overflow} min over. Cut a topic, shrink a timebox, "
                        "or move an inform topic to the pre-read."),
        }

    # Decisions first (stable within each group — caller's order is preserved otherwise).
    ordered = sorted(topics, key=lambda t: 0 if t["kind"] == "decision" else 1)

    cursor = 0
    slots: List[Dict[str, Any]] = []
    for t in ordered:
        slots.append({**t, "start_min": cursor, "end_min": cursor + t["minutes"]})
        cursor += t["minutes"]
    recap_start = length - CLOSING_BUFFER_MIN
    slack = recap_start - cursor

    return {
        "status": "OK",
        "exit_code": 0,
        "length": length,
        "topic_minutes": topic_minutes,
        "closing_buffer": CLOSING_BUFFER_MIN,
        "slack_minutes": slack,
        "slots": slots,
        "recap": {"title": "Actions recap", "start_min": recap_start, "end_min": length,
                  "outcome": "Read every action aloud: owner + due date, or it is not an action"},
    }


def render_markdown(r: Dict[str, Any]) -> str:
    out: List[str] = []
    out.append(f"# Agenda — {r['length']} minutes, {len(r['slots'])} topics")
    out.append("")
    out.append("**Pre-read:** circulate the relevant doc(s) at least a day ahead. "
               "The meeting starts assuming the pre-read was read — no recap slot for skippers.")
    out.append("")
    out.append("| # | Timebox | Topic | Desired outcome | Owner |")
    out.append("|---|---------|-------|-----------------|-------|")
    for idx, s in enumerate(r["slots"], 1):
        out.append(f"| {idx} | {s['start_min']:02d}–{s['end_min']:02d} min ({s['minutes']} min) "
                   f"| {s['title']} | {s['outcome']} | {s['owner']} |")
    rec = r["recap"]
    out.append(f"| ✔ | {rec['start_min']:02d}–{rec['end_min']:02d} min ({CLOSING_BUFFER_MIN} min) "
               f"| **{rec['title']}** | {rec['outcome']} | meeting owner |")
    out.append("")
    if r["slack_minutes"] > 0:
        out.append(f"_{r['slack_minutes']} min of slack before the recap — if topics finish early, "
                   "end early. Nobody has ever complained about a meeting ending early._")
    else:
        out.append("_Zero slack — hold the timeboxes or the recap gets eaten. "
                   "The recap is the most valuable slot; protect it._")
    return "\n".join(out)


SAMPLE_ARGS = {
    "length": 45,
    "topics": [
        "Metrics review:Inform team of the activation trend:5:alex",
        "Q3 pricing:Decide usage-based vs seat-based:15:maria",
        "Launch risks:Discuss open launch blockers:15:sam",
    ],
}


def main(argv: List[str]) -> int:
    p = argparse.ArgumentParser(
        description="Build a timeboxed, decision-first agenda (refuses empty outcomes and overflow).",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog=EPILOG,
    )
    p.add_argument("--topic", action="append", default=[], metavar="SPEC",
                   help='Repeatable. "title:desired_outcome:minutes:owner" '
                        '(outcome starting decide/choose/approve sorts first)')
    p.add_argument("--length", type=int, help="Total meeting length in minutes")
    p.add_argument("--sample", action="store_true", help="Run the embedded 3-topic sample")
    p.add_argument("--json", action="store_true", help="Emit machine-readable JSON instead of markdown")
    args = p.parse_args(argv)

    if args.sample:
        length, specs = SAMPLE_ARGS["length"], SAMPLE_ARGS["topics"]
    elif args.topic and args.length is not None:
        length, specs = args.length, args.topic
    else:
        p.print_help()
        print("\nerror: provide --length and at least one --topic, or --sample", file=sys.stderr)
        return 1

    if length < CLOSING_BUFFER_MIN + 1:
        print(f"error: --length must be at least {CLOSING_BUFFER_MIN + 1} minutes "
              f"({CLOSING_BUFFER_MIN}-min closing buffer is mandatory)", file=sys.stderr)
        return 1

    try:
        topics = [parse_topic(s) for s in specs]
    except ValueError as e:
        print(f"error: {e}", file=sys.stderr)
        return 1

    result = build(topics, length)
    if args.json:
        print(json.dumps(result, indent=2))
    elif result["status"] == "OK":
        print(render_markdown(result))
    else:
        print(f"REFUSED ({result['status']}): {result['message']}", file=sys.stderr)
    return result["exit_code"]


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
```

## scripts/meeting_cost_calculator.py (inlined — save as meeting_cost_calculator.py to run)

```python
#!/usr/bin/env python3
"""meeting_cost_calculator.py — Price a meeting in real dollars and gate whether it should exist.

The `meetings` skill's first discipline: a meeting is a purchase. This script prices it
(attendees x minutes x hourly rate, optionally + a 23-minute refocus overhead per attendee,
per Gloria Mark's interruption-recovery research) and then applies the should-this-exist gate:

  1. Is there a DECISION to make?      (--has-decision)  -> without one, it's a status update
  2. Is there an AGENDA?               (--has-agenda)    -> without one, nobody can prepare
  3. Is there a named meeting OWNER?   (--has-owner)     -> without one, nobody is accountable

Verdicts:
  ASYNC      — no decision needed. Send a memo/thread instead. The cheapest meeting is no meeting.
  NOT-READY  — a decision exists but the agenda and/or owner is missing (named explicitly).
  MEET       — decision + agenda + owner all present. Cost printed, plus a cost-per-minute line
               so agenda timeboxes get budgeted like money.

NO LLM CALLS. Pure arithmetic + thresholds. Stdlib only. Never sends or schedules anything.

Usage:
    python meeting_cost_calculator.py --attendees 6 --minutes 60 --avg-rate 90 \
        --include-refocus --has-decision --has-agenda --has-owner
    python meeting_cost_calculator.py --attendees 8 --minutes 30            # no decision -> ASYNC
    python meeting_cost_calculator.py --sample
    python meeting_cost_calculator.py --sample --json
"""

import argparse
import json
import sys
from typing import Any, Dict, List

REFOCUS_MINUTES = 23  # avg time to refocus after a context switch (Gloria Mark, UC Irvine)

EPILOG = """\
exit codes:
  0   MEET      — decision + agenda + owner present; cost printed
  1   usage error — bad or missing flags (never a verdict)
  2   ASYNC     — no decision needed; recommend a memo/thread instead of a meeting
  3   NOT-READY — decision exists but agenda and/or owner missing (named in output)

--help and --sample always exit per the verdict rules above (--sample is a MEET scenario, exit 0).
"""


def evaluate(attendees: int, minutes: int, avg_rate: float, include_refocus: bool,
             has_decision: bool, has_agenda: bool, has_owner: bool) -> Dict[str, Any]:
    direct_cost = round(attendees * (minutes / 60.0) * avg_rate, 2)
    refocus_cost = round(attendees * (REFOCUS_MINUTES / 60.0) * avg_rate, 2) if include_refocus else 0.0
    total_cost = round(direct_cost + refocus_cost, 2)
    cost_per_minute = round(total_cost / minutes, 2) if minutes else 0.0

    missing: List[str] = []
    if not has_agenda:
        missing.append("agenda")
    if not has_owner:
        missing.append("meeting owner")

    if not has_decision:
        verdict, exit_code = "ASYNC", 2
        headline = (
            "No decision to make -> this is a status update, not a meeting. "
            f"Send it as a memo/thread and save the ${total_cost:,.2f}. "
            "The cheapest meeting is the one you don't hold."
        )
    elif missing:
        verdict, exit_code = "NOT-READY", 3
        headline = (
            "A decision exists, but the meeting is not ready to be called. "
            f"Missing: {' and '.join(missing)}. "
            "Fix that, re-run the gate, and only then send the invite."
        )
    else:
        verdict, exit_code = "MEET", 0
        headline = (
            "Gate passed: decision + agenda + owner. This meeting has earned its slot. "
            f"It costs ${total_cost:,.2f} — budget the agenda timeboxes like money."
        )

    return {
        "inputs": {
            "attendees": attendees,
            "minutes": minutes,
            "avg_rate_per_hour": avg_rate,
            "include_refocus": include_refocus,
            "has_decision": has_decision,
            "has_agenda": has_agenda,
            "has_owner": has_owner,
        },
        "direct_cost": direct_cost,
        "refocus_cost": refocus_cost,
        "refocus_minutes_per_attendee": REFOCUS_MINUTES if include_refocus else 0,
        "total_cost": total_cost,
        "cost_per_minute": cost_per_minute,
        "missing": missing,
        "verdict": verdict,
        "exit_code": exit_code,
        "headline": headline,
    }


def render_human(r: Dict[str, Any]) -> str:
    i = r["inputs"]
    out: List[str] = []
    out.append("Meeting Cost Gate (should this meeting exist?)")
    out.append("=" * 64)
    out.append(f"  Attendees: {i['attendees']}   Length: {i['minutes']} min   "
               f"Rate: ${i['avg_rate_per_hour']:,.0f}/hr")
    out.append(f"  Direct cost:  ${r['direct_cost']:>10,.2f}   "
               f"({i['attendees']} x {i['minutes']} min x ${i['avg_rate_per_hour']:,.0f}/hr)")
    if i["include_refocus"]:
        out.append(f"  Refocus cost: ${r['refocus_cost']:>10,.2f}   "
                   f"({REFOCUS_MINUTES} min refocus overhead per attendee)")
    out.append(f"  TOTAL COST:   ${r['total_cost']:>10,.2f}")
    out.append("")
    out.append(f"  Gate: decision={'yes' if i['has_decision'] else 'NO'} | "
               f"agenda={'yes' if i['has_agenda'] else 'NO'} | "
               f"owner={'yes' if i['has_owner'] else 'NO'}")
    out.append("")
    out.append(f"  VERDICT: {r['verdict']}")
    out.append(f"  {r['headline']}")
    if r["verdict"] == "MEET":
        out.append("")
        out.append(f"  Every minute of this meeting costs ${r['cost_per_minute']:,.2f} — "
                   "price each agenda topic's timebox against that.")
    return "\n".join(out)


SAMPLE = dict(attendees=6, minutes=60, avg_rate=90.0, include_refocus=True,
              has_decision=True, has_agenda=True, has_owner=True)


def main(argv: List[str]) -> int:
    p = argparse.ArgumentParser(
        description="Price a meeting and gate whether it should exist (ASYNC / NOT-READY / MEET).",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog=EPILOG,
    )
    p.add_argument("--attendees", type=int, help="Number of attendees")
    p.add_argument("--minutes", type=int, help="Scheduled meeting length in minutes")
    p.add_argument("--avg-rate", type=float, default=90.0,
                   help="Average fully-loaded hourly rate per attendee in dollars (default: 90)")
    p.add_argument("--include-refocus", action="store_true",
                   help=f"Add a {REFOCUS_MINUTES}-minute refocus overhead per attendee to the cost")
    p.add_argument("--has-decision", action="store_true",
                   help="A specific decision will be made in this meeting")
    p.add_argument("--has-agenda", action="store_true",
                   help="A timeboxed agenda with desired outcomes exists")
    p.add_argument("--has-owner", action="store_true",
                   help="A named meeting owner is accountable for outcome + follow-through")
    p.add_argument("--sample", action="store_true", help="Run the embedded sample (a MEET scenario)")
    p.add_argument("--json", action="store_true", help="Emit machine-readable JSON instead of text")
    args = p.parse_args(argv)

    if args.sample:
        vals = dict(SAMPLE)
    elif args.attendees is not None and args.minutes is not None:
        if args.attendees < 1 or args.minutes < 1:
            print("error: --attendees and --minutes must both be >= 1", file=sys.stderr)
            return 1
        vals = dict(attendees=args.attendees, minutes=args.minutes, avg_rate=args.avg_rate,
                    include_refocus=args.include_refocus, has_decision=args.has_decision,
                    has_agenda=args.has_agenda, has_owner=args.has_owner)
    else:
        p.print_help()
        print("\nerror: provide --attendees and --minutes, or --sample", file=sys.stderr)
        return 1

    result = evaluate(**vals)
    if args.json:
        print(json.dumps(result, indent=2))
    else:
        print(render_human(result))
    return result["exit_code"]


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
```
