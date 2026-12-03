---
name: linkedin-strategy
description: "Build a LinkedIn plan rather than a post: content pillars, positioning, a sustainable cadence, whether to start a newsletter. Use whenever the user asks what to post about, how often, or how to grow."
license: MIT
metadata:
  version: 1.0.0
  author: Alireza Rezvani
  category: marketing
  updated: 2026-08-25
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined further down as a section with the same name — read that section when the text says to read the file. Nothing was removed; only the file references were rewritten to point at the sections. To run a command that names an inlined file, save that section to the same relative path first.

Inlined files:
- `references/cadence_and_consistency.md`
- `references/newsletter_playbook.md`
- `references/objective_to_pillars.md`
- `assets/example_brief.json`
- `assets/positioning_brief_template.md`
- `scripts/cadence_planner.py`
- `scripts/newsletter_planner.py`
- `scripts/positioning_brief.py`

Save the scripts together in one folder before running them.

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.

- None. Every file in the upstream skill directory other than SKILL.md is inlined above.

References to other skills (paths starting with `../` or naming another skill) are left as written; they resolve to that skill's own staged file in the catalog.


# LinkedIn Strategy — brief, cadence, newsletter

Three decisions, in this order. Out of order is why most LinkedIn efforts produce a feed of
unrelated observations and stop in week five.

## Workflow

**1. The brief — an editorial constitution, not a wish.** Walk the five questions one at a
time, each with a recommended answer, then validate:

```bash
python3 the `scripts/positioning_brief.py` section below --input brief.json --output human
```

It refuses on the two things that make everything downstream impossible: an objective that
is not one of the six real ones (`career-change`, `consulting`, `thought-leadership`,
`hiring`, `fundraising`, `community`), and an audience too broad to exclude anyone. It also
refuses fewer than two exclusions — **a positioning that excludes nothing is availability.**

Pillars: two to four, shares summing to 100, at least one backed by proof that already
exists, at least one at 10-20% as the experimental slot. Every pillar needs a "why you"; if
anyone could post it, cut it.

The script emits observable 90-day criteria. Follower count is deliberately absent — it moves
for reasons unrelated to whether the objective is being met.

**2. The cadence — priced against a bad week.**

```bash
python3 the `scripts/cadence_planner.py` section below --minutes 240 --stage starting --target-posts 3 --output human
```

Exit 0 fits / 2 below the 90-minute floor / 3 over budget with the overage named. Every
activity is priced in minutes including the reply window, which is part of the post and not
an extra. Allocation shifts with stage: from a standing start **60% of the budget belongs in
other people's comment sections**, because a post published to nobody reaches nobody.

Below 90 minutes a week it refuses to plan a posting schedule and returns a comment-only
week: a cadence abandoned in week five is worse than one never started, because the
abandonment is visible on the profile. Every plan ships with a minimum viable week.

**3. The newsletter — only if the promise can be paid.**

```bash
python3 the `scripts/newsletter_planner.py` section below --followers 1800 --cadence biweekly \
  --minutes-per-month 420 --pillar "..." --output human
```

Refuses below LinkedIn's published 150-follower evaluation floor, and refuses a cadence
whose six-month cost exceeds the budget. Emits a 12-issue arc rotating issue types across
pillars, and a stop rule written before issue one.

## Rules

- **One objective.** Two objectives serve neither; the audiences overlap less than they look.
- **The exclusion list is the positioning.** Refuse to skip it.
- **Price the week from a bad week, not a good one.**
- **Consistency over volume.** A skipped week is fine; a skipped month resets you.
- **Review the brief quarterly, not weekly.** A brief revised monthly is a mood.

## Scripts

| Script | Role |
|---|---|
| the `scripts/positioning_brief.py` section below | Validates objective, audience, 2-4 proof-backed pillars, and the exclusion list; emits observable 90-day criteria. |
| the `scripts/cadence_planner.py` section below | Prices the week in minutes, allocates by stage, refuses over-budget targets, emits the minimum viable week. |
| the `scripts/newsletter_planner.py` section below | Eligibility + six-month sustainability gate, 12-issue arc across pillars, stop rule. |

## References and assets

- the `references/objective_to_pillars.md` section below — the six objectives and the pillar arithmetic (7 sources)
- the `references/cadence_and_consistency.md` section below — what a post really costs and why the floor exists (7 sources)
- the `references/newsletter_playbook.md` section below — eligibility, cadence as a promise, the stop rule (7 sources)

- the `assets/positioning_brief_template.md` section below — fillable brief
- the `assets/example_brief.json` section below — a passing brief, for the validator

## Distinct from

- **`linkedin-content`** — drafts and lints individual posts. This decides what they are about
  and how many there are. Posts without pillars are noise; offer this first, never chain silently.
- **`linkedin-analytics`** — tells you what happened. This decides what to do next.
- **`marketing-skill/content-strategy`** — company-level content marketing. This is one
  person's own presence.

---

**Version:** 1.0.0

## references/cadence_and_consistency.md (inlined)

# Cadence and Consistency — the variable that actually compounds

Every LinkedIn strategy that fails, fails the same way: it was designed for a
week the person happened to have free. Week five arrives, the plan needs six
hours, ninety minutes exist, and the plan is abandoned rather than reduced.

`cadence_planner.py` exists to make that failure visible in week zero, when it is
still an arithmetic problem.

---

## What one post actually costs

Time estimates people use are drafting time. Real cost includes revision and the
reply window.

| Activity | Minutes | What is in there |
|---|---|---|
| Text post | 25 | Draft 15, revise and lint 10 |
| Image post | 30 | Above plus asset and alt text |
| Document carousel | 90 | Outline, 8-12 slides, export, cover |
| Native video | 120 | Script, record, edit, captions |
| Article | 180 | It is an essay |
| Newsletter issue | 150 | An essay with a standing promise attached |
| One substantive comment | 6 | Read the post properly, write something worth reading |
| Replying to your own post | 20 | Per published post, in the hours after |
| One outreach message | 5 | Read their work, write the specific line |

The line people leave out is the last-but-one. **Replying to comments on your own
post is part of the post**, not an optional extra: it is where readers actually
meet you, and skipping it wastes the distribution the post earned.

## Why the allocation shifts with stage

| Stage | Engagement share | Reasoning |
|---|---|---|
| **starting** (<~1k followers, or restarting) | 60% | Your posts have almost no distribution. A substantive comment on a post that already has an audience is the only lever that works from zero. |
| **rebuilding** (audience exists, went quiet) | 45% | Reach recovers with consistency, not with one big swing. |
| **established** (posts reach non-connections) | 30% | Distribution works; the constraint is now what you publish. |

The counter-intuitive part: **from a standing start, most of your budget belongs
in other people's comment sections.** People resist this because commenting feels
like helping someone else. It is the cheapest distribution available, and it is
the only one that works before anyone follows you.

## The floor

Under 90 minutes a week, `cadence_planner.py` refuses to plan a posting schedule
and returns a comment-only week instead. This is a deliberate refusal, not a
limitation:

- A cadence abandoned in week five is worse than one never started, because the
  abandonment is visible on the profile — a burst of posts followed by silence
  reads as a failed attempt, which is exactly the impression you were trying to
  avoid.
- Commenting degrades gracefully. A week with no time costs you a week. A missed
  publishing slot costs you the schedule.

## The minimum viable week

Every plan ships with the subset that survives a bad week:

1. One text post, on the same day each week.
2. One substantive comment per weekday.
3. Reply to every comment on your own post within 24 hours.

That is roughly two hours and it is enough to compound. Everything above it is
acceleration, and acceleration is optional in a way consistency is not.

## Same day, same time

The schedule is the product; the topic varies. Two reasons, one soft and one
mechanical:

- **Soft:** a returning reader learns when you appear. That is the beginning of
  an audience rather than a series of impressions.
- **Mechanical:** it makes your own data comparable. If you post at random times,
  time-of-day confounds every comparison you will ever want to make — see
  `linkedin-analytics/references/evidence_thresholds.md`.

## Batching, and its one real risk

Writing four posts in one sitting is more efficient than four separate sittings,
and it protects the cadence against a bad week. The risk is that batched posts
drift toward the abstract, because the specific detail that makes a post good
usually comes from the day you had.

The working compromise: batch the *drafting*, keep a running note of specifics as
they happen, and let each post steal one from the note.

## Streaks are a trap, consistency is not

A skipped week is fine. A skipped month resets you to the starting stage, because
the audience's memory is shorter than anyone's ego expects. The failure mode to
avoid is not the missed week — it is treating the missed week as proof the whole
thing failed, and stopping.

---

## Sources

1. Clear, J. **Atomic Habits** — systems over goals, and designing for the bad
   day rather than the good one.
2. Fogg, B.J. **Tiny Habits** — behaviour = motivation × ability × prompt;
   lowering the ability cost is what the minimum viable week does.
3. Newport, C. **Deep Work** — fixed-schedule productivity, and why the budget
   should be declared before the plan rather than after.
4. Reinertsen, D. **The Principles of Product Development Flow** — queues and
   work-in-progress limits; a content plan is a queue and overloading it stalls it.
5. Orbit Media. **Annual Blogger Survey** — the long-running longitudinal record
   showing that publishing frequency and time-per-post both rose while typical
   returns did not, which is the case for choosing a sustainable floor.
6. Parkinson, C.N. **Parkinson's Law** (*The Economist*, 1955) — work expands to
   fill the time available, which is why a timeboxed post cost is more honest
   than an open-ended one.
7. Kahneman, D. & Tversky, A. **"Intuitive Prediction: Biases and Corrective
   Procedures"** (1979) — the planning fallacy, the specific bias that makes
   every content calendar optimistic.

## references/newsletter_playbook.md (inlined)

# Newsletter Playbook — a standing promise, priced before it is made

A LinkedIn newsletter notifies every subscriber on every issue. That notification
is the whole value and the whole risk: it is a standing promise about frequency
and subject, made to people who opted in on the strength of the first issue.

Most LinkedIn newsletters are abandoned after four issues. Not because the topic
was wrong — because the cadence was chosen against a month the author happened to
have free.

---

## Eligibility — what LinkedIn actually says

LinkedIn Help states that members and Pages with **more than 150 followers and/or
connections** are eligible to be *evaluated* for newsletter access, and that
access is granted based on **a set of criteria, all of which must be met** —
criteria LinkedIn does not publish in full. Authors can run up to five
newsletters at a time.

Two things follow:

- 150 is a floor for evaluation, not a guarantee of access. 🟢
- The tool checks the published floor and says explicitly that LinkedIn, not the
  tool, decides. Anyone stating the complete criteria list is guessing. 🔴

Creator-mode access and newsletter access have been coupled and decoupled over
time; existing authors have retained access across those changes. Check the
current Help article rather than trusting any secondary source, including this
one.

## Sustainability, over six months

`newsletter_planner.py` prices cadence × issue cost against a **six-month**
horizon, not a good month. Six months is the horizon because that is roughly when
a newsletter starts to have a returning readership rather than a launch audience.

| Cadence | Issues/month | At 150 min/issue |
|---|---|---|
| Weekly | ~4.3 | ~645 min/month |
| Every two weeks | ~2.15 | ~322 min/month |
| Monthly | 1 | 150 min/month |

If the budget does not cover it, the tool refuses and names the cadence that
fits. **Dropping cadence before launch is free. Dropping it after launch is a
broken promise to people who opted in to a frequency.**

Under 20% headroom, it warns: one busy month breaks the cadence. The mitigations
that actually work are banking two issues before launch, and keeping one
low-cost format (the roundup) in reserve for a bad month.

## Shape — twelve issues, not twelve essays

An arc that alternates issue *types* is easier to sustain and better to read than
twelve variations of the same essay:

| Type | What it is | Cost |
|---|---|---|
| **framework** | A repeatable way to make one decision. The issue people forward. | High |
| **teardown** | One real artifact examined in public, with permission or anonymised. | High |
| **field-note** | What you actually did this fortnight, including what failed. | Low |
| **counter-take** | The received wisdom in your field, and where it breaks. | Medium |
| **reader-question** | One question a reader asked, answered at length. | Low |
| **roundup** | What you read and what changed your mind. | Lowest |

The planner rotates types across pillars, offsetting the cycles so pillar/type
pairs do not repeat in lockstep.

## Naming

Name it after the problem it solves, not after yourself. "The Analytics Trust
Letter" tells a stranger whether to subscribe. "Alex's Newsletter" requires them
to already know who Alex is, which is the audience you already have.

The subtitle does the qualifying work: who it is for, and how often.

## The stop rule, written before issue one

This is the part everyone skips, and it is the reason abandoned newsletters sit
on profiles for years.

- If three consecutive issues land below half the median engagement of your
  regular posts, the format is not earning its cost. Move the material back to
  posts.
- If you miss two scheduled issues in a quarter, drop the cadence one step rather
  than trying to catch up. Subscribers notice frequency, not effort.
- **Ending it deliberately, with a final issue that says so, costs nothing.**
  Letting it go quiet is the version people remember.

## Newsletter versus posts

A newsletter is worth it when the material genuinely needs length *and* an
audience is already asking for the next one. It is not a growth tactic on its
own — the notification reaches people who already subscribed.

Under ~500 followers the planner warns rather than refuses: eligible, but the
feedback is too sparse to tell you whether the topic is right, which is the main
thing a newsletter is supposed to teach you.

## Repurposing between the two

The clean direction is **newsletter → posts**: an issue yields two or three
standalone posts over the following fortnight, each linking to the issue in the
first comment. Run them through `repurpose_splitter.py` with a ledger so the same
unit does not go out twice.

The reverse direction — stitching old posts into an issue — works only if the
issue adds a synthesis the posts did not have. Otherwise subscribers are being
notified about something they already read.

---

## Sources

1. LinkedIn Help. **"LinkedIn Newsletter access criteria."** — the >150
   followers/connections threshold, and the existence of unpublished criteria.
2. LinkedIn Help. **"Manage a newsletter on LinkedIn"** and **"Newsletters on
   LinkedIn FAQ"** — the five-newsletter limit, cadence declaration, subscriber
   notification behaviour.
3. LinkedIn Help. **"Updates to Creator Mode."** — the coupling and decoupling of
   creator tools and newsletter access over time.
4. Kleon, A. **Show Your Work!** — the case for a recurring, low-ceremony
   publishing habit over occasional set pieces.
5. Handley, A. **Everybody Writes** — editorial calendars, the "bigger, braver"
   standard for anything that lands in a notification.
6. Clear, J. **Atomic Habits** — the two-minute rule and habit stacking, applied
   here as the reserve low-cost issue format.
7. Doerr, J. **Measure What Matters** — committing the stop condition in advance,
   while it is still a decision rather than a defeat.

## references/objective_to_pillars.md (inlined)

# Objective to Pillars — turning "grow my LinkedIn" into an editorial constitution

"Build my personal brand" is not an objective. It is a wish with no failure
condition, which means no post can ever be judged against it and no post can ever
be refused. That is why feeds drift: without a stated objective, every idea is
equally on-topic.

---

## The six real objectives

Each one implies a different audience, a different proof requirement, and a
different definition of a good week. `positioning_brief.py` accepts only these
six, on purpose.

| Objective | The audience that matters | Proof it demands | The thing people get wrong |
|---|---|---|---|
| **career-change** | Practitioners and hiring managers in the *target* field | Evidence of doing the new thing, however small | Writing to their current colleagues, who cannot hire them into the new role |
| **consulting** | The person who signs the invoice | One artifact a buyer can evaluate in 60 seconds | Writing for peers, who are flattering and never buy |
| **thought-leadership** | Practitioners who could disagree competently | A position that could be wrong | Writing agreeable summaries nobody argues with |
| **hiring** | The specific person you want to hire | The team's real working conditions, stated publicly | Job-ad language, which repels the candidates worth having |
| **fundraising** | Operators and angels in the category | A dated public track record of the thesis | Starting three weeks before the raise, which is legible |
| **community** | People with the same problem, who would recognise each other | A recurring format they anticipate | Broadcasting instead of convening |

**Pick one.** Two objectives produce a feed that serves neither, because the
audiences do not overlap as much as they appear to. If two genuinely matter, run
one for a quarter and then the other; sequencing works, blending does not.

## Pillars: two to four, and the arithmetic matters

A pillar is a recurring subject you have standing to speak on. The brief requires
each one to carry three fields:

- **name** — what it is about, in the audience's language
- **why you** — the specific standing you have. If anyone could post it, cut it.
- **proof** — the thing that already exists: shipped work, a measurement, a repo,
  a hire, a talk. Empty proof marks the pillar experimental.
- **share** — the percentage of your output. This is a budget, and its job is to
  decide what gets cut in a busy week.

Rules the tool enforces, and why:

- **Two to four.** Under two is a monologue; over four is a magazine nobody
  subscribed to, and it prevents any single association forming.
- **Shares sum to 100.** If they do not, there is no budget, only preferences.
- **At least one pillar proof-backed.** Otherwise every pillar is a claim you
  would have to invent evidence for — see the fabrication refusal in
  `policy_and_account_safety.md`.
- **At least one pillar at 10-20%.** The experimental slot. Next quarter's main
  pillar comes from here, and without it the plan can only shrink.

## The exclusion list is the actual positioning

`positioning_brief.py` refuses a brief with fewer than two exclusions, and this
is the rule people push back on hardest.

A positioning that excludes nothing is not a positioning; it is availability.
Naming two or three topics you will not post about does three things: it settles
the "should I comment on this news cycle" question in advance, it stops the feed
drifting toward whatever is trending, and it makes the pillars mean something by
contrast.

Good exclusions are specific and reasoned:

- "Generic AI commentary — I have no edge there and neither does anyone posting it."
- "Hot takes on other companies' layoffs."
- "Vendor comparisons that would compromise client confidentiality."

Bad exclusions are performative: "politics", "negativity". Nobody was going to
post those anyway.

## Success criteria that someone else could verify

The brief emits observable 90-day criteria per objective. They share one
property: **another person could check them.**

Follower count is deliberately not among them. It moves for reasons unrelated to
whether the objective is being met — one post reaching an adjacent audience adds
followers who will never engage again, and a quarter of excellent, well-targeted
work can add very few. Optimising the number you can see instead of the outcome
you want is the most common way a LinkedIn strategy fails while appearing to work.

Better criteria, by shape:

- **Conversations you did not start.** Inbound is the honest signal.
- **Specific references.** Someone citing a specific post in their first message.
- **Invitations.** Podcast, panel, guest post, referral.
- **The sentence test.** Can you name the one idea people now associate with you?

## Reviewing the brief

Quarterly, not weekly. A brief revised every month is not a constitution; it is a
mood. At the review, three questions:

1. Which pillar produced the outcomes, as opposed to the engagement?
2. Did the experimental pillar earn promotion, or should it be replaced?
3. Has the audience description got vaguer? (It always drifts toward broader.
   Drag it back.)

---

## Sources

1. Ries, A. & Trout, J. **Positioning: The Battle for Your Mind** — a position is
   defined by what it excludes.
2. Porter, M. **"What Is Strategy?"** *Harvard Business Review*, 1996 — strategy
   is the deliberate choice of what not to do; the exclusion list is that idea at
   the scale of one feed.
3. Clark, D. **Stand Out** — building a public identity around one distinctive
   idea rather than a portfolio of competences.
4. Ibarra, H. **Working Identity** — career transitions proceed by public action
   in the new field, not by private decision followed by announcement.
5. Kleon, A. **Show Your Work!** — process as publishable material, which is what
   makes an unproven pillar survivable before the proof exists.
6. Doerr, J. **Measure What Matters** — objectives paired with observable key
   results; the 90-day criteria are that pattern at personal scale.
7. Godin, S. **This Is Marketing** — "the smallest viable audience", the direct
   answer to an audience description that keeps drifting broader.

## assets/example_brief.json (inlined)

```json
{
  "_comment": "A brief that passes positioning_brief.py at exit 0. Note the audience is specific enough to exclude someone, three of four pillars carry proof that already exists, one pillar sits at 10% as the experimental slot, and there are three reasoned exclusions.",
  "objective": "consulting",
  "audience": "heads of data at Series A-B SaaS companies who have three analysts and no analytics engineer, and whose CEO does not trust the dashboard",
  "pillars": [
    {
      "name": "Trust debt in analytics",
      "why_you": "I have rebuilt this at three companies and measured it each time",
      "proof": "the 6-vs-35-days handoff measurement, published",
      "share": 40
    },
    {
      "name": "dbt and modelling decisions",
      "why_you": "I maintain two open-source dbt packages",
      "proof": "public repos plus a conference talk",
      "share": 35
    },
    {
      "name": "Hiring the first analytics engineer",
      "why_you": "I have written three of these job specs and run the loops",
      "proof": "two hires who are still in role two years later",
      "share": 15
    },
    {
      "name": "Field notes and experiments",
      "why_you": "unproven; testing whether the audience wants this",
      "proof": "",
      "share": 10
    }
  ],
  "exclusions": [
    "generic AI commentary - I have no edge there and neither does anyone posting it",
    "hot takes on other companies' layoffs",
    "vendor comparison posts that would compromise client confidentiality"
  ]
}
```

## assets/positioning_brief_template.md (inlined)

# Positioning Brief

The editorial constitution. When a post idea does not fit a pillar, the answer is not to add
a pillar — it is to not post it, or to put it in the experimental slot and see.

Review quarterly. A brief revised monthly is a mood.

---

## 1. Objective — pick exactly one

- [ ] `career-change` — move into a different role or field
- [ ] `consulting` — generate consulting or freelance work
- [ ] `thought-leadership` — be cited as a credible voice on one specific thing
- [ ] `hiring` — attract candidates to a team you are building
- [ ] `fundraising` — build investor and operator awareness ahead of a raise
- [ ] `community` — build a durable group around a shared problem

Two objectives serve neither. If both matter, run one this quarter and the other next.

## 2. Audience

Specific enough that a real person could be excluded. Role + company stage + the problem
they have *this quarter*.

> ______________________________________________________________

Bad: "business leaders", "professionals in tech", "my network".
Good: "heads of data at Series A-B SaaS with three analysts, no analytics engineer, and a
CEO who does not trust the dashboard".

## 3. Pillars — two to four, shares summing to 100

| Pillar | Why you (your specific standing) | Proof that already exists | Share |
|---|---|---|---|
| | | | % |
| | | | % |
| | | | % |
| | | | % |

Rules:
- At least one pillar must rest on proof that **already exists**.
- At least one pillar at **10-20%** — the experimental slot. Next quarter's main pillar
  comes from here.
- Empty "why you" means anyone could post it. Cut the pillar.

## 4. Exclusions — at least two

What you will not post about, and why. This is the actual positioning.

1. ______________________________________________________________
2. ______________________________________________________________
3. ______________________________________________________________

The trending topic you have no edge on belongs here.

## 5. 90-day criteria

Filled in by `positioning_brief.py` from the objective. Every one is observable by someone
other than you. Follower count is deliberately absent.

- [ ] ______________________________________________________________
- [ ] ______________________________________________________________
- [ ] ______________________________________________________________

## 6. Budget

- Minutes per week I will protect (from a bad week): ______
- Stage: `starting` / `rebuilding` / `established`
- Formats I can actually produce: ______

---

**Then run:**

```bash
python3 ../scripts/positioning_brief.py --input brief.json --output human
python3 ../scripts/cadence_planner.py --minutes <n> --stage <stage> --output human
```

## scripts/cadence_planner.py (inlined — save as cadence_planner.py to run)

```python
#!/usr/bin/env python3
"""cadence_planner.py — size a LinkedIn week against the hours that actually exist.

Content plans do not fail on ideas. They fail in week five, when the plan assumed
six hours and the person has ninety minutes. This tool prices every activity in
minutes, allocates the real budget by stage, and refuses a target it cannot pay
for — naming the overage rather than quietly shrinking the plan.

It also emits a minimum viable week: the subset to keep when the week collapses.
Consistency is the compounding variable, so the fallback matters more than the
ideal plan.

Allocation shifts with stage on purpose. From a standing start, most of the budget
belongs in other people's comment sections — a post published to nobody reaches
nobody, and a substantive comment on a well-read post is the cheapest distribution
available.

Exit codes:
  0  plan fits the budget
  2  budget is below the floor — a comment-only week is returned instead
  3  the plan does not fit: either the requested target overruns the budget, or the
     chosen format costs more than the budget allows for even one post

Stdlib only. No network. Deterministic.
"""

import argparse
import json
import sys

# Minutes per unit of work, drafting + revision + posting included.
COST = {
    "text-post": 25,
    "document-carousel": 90,
    "native-video": 120,
    "image-post": 30,
    "article": 180,
    "newsletter-issue": 150,
    "comment": 6,
    "outreach-message": 5,
    "own-post-replies": 20,     # per published post, in the first hours after posting
}

FLOOR_MINUTES = 90

STAGES = {
    "starting": {
        "label": "Under ~1,000 followers, or restarting after a long gap",
        "engagement_share": 0.60,
        "why": "Your own posts have almost no distribution yet. Comments on posts that already "
               "have an audience are the only lever that works from zero.",
        "comment_floor_per_day": 5,
    },
    "rebuilding": {
        "label": "An audience exists but has gone quiet",
        "engagement_share": 0.45,
        "why": "Reach recovers with consistency, not with a big swing. Split the budget while "
               "the cadence re-establishes.",
        "comment_floor_per_day": 3,
    },
    "established": {
        "label": "Posts reliably reach people who are not your connections",
        "engagement_share": 0.30,
        "why": "Distribution is working; the constraint is now the quality and frequency of "
               "what you publish.",
        "comment_floor_per_day": 2,
    },
}


def plan(minutes: int, stage: str, target_posts: int, formats: list,
         outreach_per_week: int) -> dict:
    spec = STAGES[stage]
    findings = []

    if minutes < FLOOR_MINUTES:
        return {
            "verdict": "BELOW_FLOOR",
            "exit_code": 2,
            "minutes_available": minutes,
            "floor": FLOOR_MINUTES,
            "recommendation": {
                "posts_per_week": 0,
                "comments_per_week": max(1, minutes // COST["comment"]),
                "note": "Under 90 minutes a week, publishing on a schedule will break before it "
                        "compounds. Spend the whole budget on substantive comments in other "
                        "people's threads: it builds the same recognition, costs a fraction of "
                        "the time, and stops cleanly when a week disappears.",
            },
            "when_to_revisit": "Come back to publishing when you can protect 2 hours a week for "
                               "eight consecutive weeks.",
            "rule": "A cadence you abandon in week five is worse than a cadence you never started, "
                    "because the abandoned one is visible on your profile.",
        }

    engagement_budget = round(minutes * spec["engagement_share"])
    creation_budget = minutes - engagement_budget

    outreach_cost = outreach_per_week * COST["outreach-message"]
    if outreach_cost > engagement_budget * 0.5:
        findings.append({
            "severity": "warning", "area": "outreach",
            "finding": f"{outreach_per_week} outreach messages cost {outreach_cost} min — over "
                       f"half the {engagement_budget}-min engagement budget.",
            "fix": "Outreach converts far better after someone has seen you in their feed or "
                   "comments. Shift the balance toward comments until then.",
        })
    comment_budget = max(0, engagement_budget - outreach_cost)
    comments = comment_budget // COST["comment"]
    comments_per_day = round(comments / 7, 1)

    chosen = [f for f in formats if f in COST] or ["text-post"]
    avg_create = sum(COST[f] for f in chosen) / len(chosen)
    cost_per_post = avg_create + COST["own-post-replies"]
    affordable = int(creation_budget // cost_per_post)

    verdict, code = "FITS", 0
    if target_posts:
        if target_posts > affordable:
            need = round(target_posts * cost_per_post + engagement_budget)
            findings.append({
                "severity": "blocking", "area": "capacity",
                "finding": f"{target_posts} posts/week in {', '.join(chosen)} costs about "
                           f"{round(target_posts * cost_per_post)} min of creation "
                           f"({round(cost_per_post)} min each including replying to your own "
                           f"comments). With engagement, the week needs ~{need} min; you have "
                           f"{minutes}.",
                "fix": f"Either drop to {affordable} post(s)/week, move to a cheaper format "
                       f"(text-post at {COST['text-post']} min), or find {need - minutes} more "
                       "minutes. Do not solve it by skipping the reply window — replying to "
                       "early comments is part of the post, not an extra.",
            })
            verdict, code = "OVER_BUDGET", 3
        else:
            affordable = target_posts

    if affordable == 0 and verdict == "FITS":
        # A week with zero posts is not a cadence that fits — it is a budget that
        # cannot buy the chosen format. Reporting FITS/0 here told the caller the
        # plan was fine while handing them a plan with nothing in it.
        verdict, code = "NO_POSTS_AFFORDABLE", 3
        findings.append({
            "severity": "blocking", "area": "capacity",
            "finding": f"The chosen formats ({', '.join(chosen)}) cost more than the "
                       f"{creation_budget}-min creation budget allows for even one post.",
            "fix": "Add text-post to the format mix, or accept a fortnightly cadence for the "
                   "expensive format.",
        })

    if comments_per_day < spec["comment_floor_per_day"]:
        findings.append({
            "severity": "warning", "area": "engagement",
            "finding": f"{comments_per_day} comments/day is below the {spec['comment_floor_per_day']} "
                       f"floor for the '{stage}' stage. {spec['why']}",
            "fix": "Shift one post's worth of time into comments. At this stage comments buy "
                   "more reach per minute than publishing does.",
        })

    minimum_week = ["1 substantive comment per weekday (30 min total)"]
    if affordable >= 1:
        minimum_week.insert(0, "1 text post, published on the same day each week")
    minimum_week.append("Reply to every comment on your own post within 24 hours")

    return {
        "verdict": verdict,
        "exit_code": code,
        "stage": stage,
        "stage_label": spec["label"],
        "minutes_available": minutes,
        "budget_split": {"creation": creation_budget, "engagement": engagement_budget,
                         "engagement_share": spec["engagement_share"], "why": spec["why"]},
        "weekly_plan": {
            "posts": affordable,
            "formats": chosen,
            "minutes_per_post_including_replies": round(cost_per_post),
            "comments": int(comments),
            "comments_per_day": comments_per_day,
            "outreach_messages": outreach_per_week,
        },
        "minimum_viable_week": minimum_week,
        "findings": findings,
        "rules": [
            "Same day, same time, every week. The schedule is the product; the topic varies.",
            "Reply time is post time. Block the 60-90 minutes after publishing — early comments "
            "are where a post either travels or dies.",
            "A skipped week is fine. A skipped month resets you to the starting stage.",
        ],
    }


def render_human(r: dict) -> str:
    if r["verdict"] == "BELOW_FLOOR":
        rec = r["recommendation"]
        return "\n".join([
            f"Cadence: BELOW_FLOOR ({r['minutes_available']} min/week, floor {r['floor']})",
            "=" * 56, rec["note"], "",
            f"This week: {rec['comments_per_week']} substantive comments, 0 posts.",
            f"Revisit  : {r['when_to_revisit']}", "", r["rule"]])
    w = r["weekly_plan"]
    b = r["budget_split"]
    lines = [f"Cadence: {r['verdict']}  ({r['minutes_available']} min/week, stage: {r['stage']})",
             "=" * 56,
             f"{r['stage_label']}",
             f"Split: {b['creation']} min creating / {b['engagement']} min engaging "
             f"({int(b['engagement_share'] * 100)}% engagement)",
             f"  why: {b['why']}", "",
             "Weekly plan:",
             f"  posts            : {w['posts']}  ({', '.join(w['formats'])}, "
             f"~{w['minutes_per_post_including_replies']} min each incl. replies)",
             f"  comments         : {w['comments']}  (~{w['comments_per_day']}/day)",
             f"  outreach msgs    : {w['outreach_messages']}"]
    if r["findings"]:
        lines.append("\nFindings:")
        for f in r["findings"]:
            lines.append(f"  [{f['severity'].upper():<8}] {f['area']}: {f['finding']}")
            lines.append(f"             fix → {f['fix']}")
    lines.append("\nMinimum viable week (what survives a bad week):")
    for m in r["minimum_viable_week"]:
        lines.append(f"  - {m}")
    lines.append("\nRules:")
    for rule in r["rules"]:
        lines.append(f"  - {rule}")
    return "\n".join(lines)


def main() -> int:
    ap = argparse.ArgumentParser(
        description="Size a sustainable LinkedIn week "
                    "(fits=0 / below-floor=2 / over-budget or no-posts-affordable=3).")
    ap.add_argument("--minutes", type=int, help="Minutes per week you will actually protect.")
    ap.add_argument("--stage", choices=sorted(STAGES), default="starting")
    ap.add_argument("--target-posts", type=int, default=0,
                    help="Posts per week you want. Omit to be told what fits.")
    ap.add_argument("--format", action="append", default=[], choices=sorted(
        k for k in COST if k not in ("comment", "outreach-message", "own-post-replies")),
        help="Format(s) you intend to publish. Repeatable. Default text-post.")
    ap.add_argument("--outreach", type=int, default=0,
                    help="Manual outreach messages per week (default 0).")
    ap.add_argument("--output", choices=["json", "human"], default="json")
    ap.add_argument("--sample", action="store_true", help="Run a built-in example week.")
    args = ap.parse_args()

    if args.sample:
        minutes, stage, target, formats, outreach = 240, "starting", 3, ["text-post"], 10
    else:
        if args.minutes is None:
            ap.error("--minutes is required (or use --sample)")
        minutes, stage = args.minutes, args.stage
        target, formats, outreach = args.target_posts, args.format, args.outreach

    result = plan(minutes, stage, target, formats, outreach)
    result["inputs"] = {"minutes": minutes, "stage": stage, "target_posts": target,
                        "formats": formats or ["text-post"], "outreach": outreach}
    print(json.dumps(result, indent=2) if args.output == "json" else render_human(result))
    return result["exit_code"]


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/newsletter_planner.py (inlined — save as newsletter_planner.py to run)

```python
#!/usr/bin/env python3
"""newsletter_planner.py — gate a LinkedIn newsletter, then lay out its first arc.

A LinkedIn newsletter notifies every subscriber on every issue. That is a standing
promise about cadence and topic, and it is the reason most of them are abandoned
after four issues: the promise was made against a month the author happened to
have free.

This tool gates the promise before it is made:

  ELIGIBILITY  LinkedIn evaluates access for members and Pages with more than 150
               followers and/or connections, among other criteria it does not
               publish in full. Below that, the answer is "not yet".
  SUSTAINABILITY  Cadence x issue cost, checked against a six-month horizon rather
               than a good week. Six months is the horizon because that is roughly
               when a newsletter starts to have a returning readership.
  SHAPE        Issues mapped across the declared pillars with rotating issue types,
               so the arc is not twelve variations of the same essay.
  STOP RULE    The condition under which you slow down or end it, written before
               issue one, when it is still a decision rather than a defeat.

Exit codes:
  0  green — eligible, sustainable, arc emitted
  2  eligible but thin (named risks; proceed knowingly)
  3  refused — not eligible yet, or the cadence cannot be sustained

Stdlib only. No network. Deterministic.
"""

import argparse
import json
import sys

ELIGIBILITY_FLOOR = 150      # LinkedIn Help: newsletters evaluated above 150 followers/connections
THIN_AUDIENCE = 500
ISSUE_MINUTES_DEFAULT = 150
HORIZON_MONTHS = 6

CADENCES = {
    "weekly": {"issues_per_month": 4.3, "label": "Weekly"},
    "biweekly": {"issues_per_month": 2.15, "label": "Every two weeks"},
    "monthly": {"issues_per_month": 1.0, "label": "Monthly"},
}

# Rotating issue shapes so the arc does not become twelve identical essays.
ISSUE_TYPES = [
    ("framework", "A repeatable way to make one decision. The issue people forward."),
    ("teardown", "One real artifact examined in public — with permission, or anonymised."),
    ("field-note", "What you actually did this fortnight, including what failed."),
    ("counter-take", "The received wisdom in your field, and where it breaks."),
    ("reader-question", "One question a reader asked, answered at length."),
    ("roundup", "What you read and what changed your mind. Cheapest issue to produce — "
                "keep one in reserve for a bad month."),
]

SAMPLE = {
    "followers": 1800,
    "cadence": "biweekly",
    "minutes_per_month": 420,
    "issue_minutes": 150,
    "pillars": ["Trust debt in analytics", "dbt and modelling decisions",
                "Hiring the first analytics engineer"],
    "issues": 12,
}


def build(followers: int, cadence: str, minutes_per_month: int, issue_minutes: int,
          pillars: list, issues: int) -> dict:
    findings = []
    spec = CADENCES[cadence]

    if followers < ELIGIBILITY_FLOOR:
        return {
            "verdict": "NOT_ELIGIBLE",
            "exit_code": 3,
            "followers": followers,
            "floor": ELIGIBILITY_FLOOR,
            "finding": f"{followers} followers/connections. LinkedIn evaluates newsletter access "
                       f"above {ELIGIBILITY_FLOOR}, and applies further criteria it does not "
                       "publish in full.",
            "instead": "Publish the same material as regular posts on the same day each week. "
                       "It builds the audience the newsletter will need, and it costs less to "
                       "abandon if the topic turns out to be wrong.",
            "recheck_at": ELIGIBILITY_FLOOR,
        }

    if followers < THIN_AUDIENCE:
        findings.append({
            "severity": "warning", "area": "audience",
            "finding": f"{followers} followers. Eligible, but a newsletter to a small list has a "
                       "high abandonment rate — the feedback is too sparse to tell you whether "
                       "the topic is right.",
            "fix": "Consider running the format as posts for another quarter. The newsletter "
                   "converts better when there is already an audience asking for the next one.",
        })

    monthly_cost = spec["issues_per_month"] * issue_minutes
    sustainable = monthly_cost <= minutes_per_month
    if not sustainable:
        affordable = [c for c, s in CADENCES.items()
                      if s["issues_per_month"] * issue_minutes <= minutes_per_month]
        return {
            "verdict": "UNSUSTAINABLE",
            "exit_code": 3,
            "cadence": cadence,
            "monthly_cost_minutes": round(monthly_cost),
            "monthly_budget_minutes": minutes_per_month,
            "horizon_months": HORIZON_MONTHS,
            "finding": f"{spec['label']} at {issue_minutes} min/issue costs about "
                       f"{round(monthly_cost)} min/month against a {minutes_per_month}-min budget. "
                       f"Over {HORIZON_MONTHS} months that is a "
                       f"{round(monthly_cost * HORIZON_MONTHS)}-minute commitment you cannot pay.",
            "instead": (f"Drop to {', '.join(affordable)}." if affordable else
                        "Cut the issue cost — a 60-minute field-note format is a real newsletter; "
                        "a 150-minute essay you skip is not."),
            "rule": "Cadence is the promise. Missing it is more damaging than never having made it, "
                    "because subscribers opted in to a frequency.",
        }

    headroom = round((minutes_per_month - monthly_cost) / minutes_per_month * 100)
    if headroom < 20:
        findings.append({
            "severity": "warning", "area": "sustainability",
            "finding": f"Only {headroom}% headroom. One busy month breaks the cadence.",
            "fix": "Bank two issues before launching, and keep the roundup format in reserve as "
                   "the low-cost issue for a bad month.",
        })

    pillars = [p for p in pillars if str(p).strip()] or ["(no pillars declared)"]
    if pillars == ["(no pillars declared)"]:
        findings.append({
            "severity": "warning", "area": "shape",
            "finding": "No pillars declared, so the arc cannot be balanced against your positioning.",
            "fix": "Run positioning_brief.py first. A newsletter with no pillars drifts within "
                   "three issues.",
        })

    arc = []
    for i in range(issues):
        # Offset the pillar cycle by the type cycle so pillar/type pairs do not
        # repeat in lockstep every LCM(pillars, types) issues.
        pillar = pillars[(i + i // len(ISSUE_TYPES)) % len(pillars)]
        itype, why = ISSUE_TYPES[i % len(ISSUE_TYPES)]
        arc.append({"issue": i + 1, "pillar": pillar, "type": itype, "shape": why})

    verdict, code = ("THIN", 2) if findings else ("GREEN", 0)
    return {
        "verdict": verdict,
        "exit_code": code,
        "eligibility": {"followers": followers, "floor": ELIGIBILITY_FLOOR, "eligible": True,
                        "note": "LinkedIn also applies criteria it does not publish; eligibility "
                                "is evaluated by LinkedIn, not by this tool."},
        "cadence": {"choice": cadence, "label": spec["label"],
                    "issues_per_month": spec["issues_per_month"],
                    "monthly_cost_minutes": round(monthly_cost),
                    "monthly_budget_minutes": minutes_per_month,
                    "headroom_pct": headroom},
        "arc": arc,
        "findings": findings,
        "stop_rule": [
            "Write it now, before issue one.",
            "If three consecutive issues land below half the median engagement of your regular "
            "posts, the format is not earning its cost — move the material back to posts.",
            "If you miss two scheduled issues in a quarter, drop the cadence one step rather "
            "than trying to catch up. Subscribers notice frequency, not effort.",
            "Ending it deliberately with a final issue costs nothing. Letting it go quiet is "
            "the version people remember.",
        ],
        "naming_rule": "Name the newsletter after the problem it solves, not after yourself. "
                       "'The Analytics Trust Letter' tells a stranger whether to subscribe; "
                       "'Alex's Newsletter' does not.",
    }


def render_human(r: dict) -> str:
    if r["verdict"] in ("NOT_ELIGIBLE", "UNSUSTAINABLE"):
        lines = [f"Newsletter: {r['verdict']}", "=" * 52, r["finding"], "",
                 f"Instead: {r['instead']}"]
        if "rule" in r:
            lines += ["", r["rule"]]
        return "\n".join(lines)
    c = r["cadence"]
    lines = [f"Newsletter: {r['verdict']}", "=" * 52,
             f"Eligibility : {r['eligibility']['followers']} followers "
             f"(floor {r['eligibility']['floor']}) — {r['eligibility']['note']}",
             f"Cadence     : {c['label']} — {c['monthly_cost_minutes']} of "
             f"{c['monthly_budget_minutes']} min/month, {c['headroom_pct']}% headroom", ""]
    if r["findings"]:
        lines.append("Findings:")
        for f in r["findings"]:
            lines.append(f"  [{f['severity'].upper():<8}] {f['area']}: {f['finding']}")
            lines.append(f"             fix → {f['fix']}")
        lines.append("")
    lines.append("Arc:")
    for a in r["arc"]:
        lines.append(f"  #{a['issue']:<3} {a['type']:<15} {a['pillar']}")
    lines.append("\nStop rule:")
    for s in r["stop_rule"]:
        lines.append(f"  - {s}")
    lines.append(f"\n{r['naming_rule']}")
    return "\n".join(lines)


def main() -> int:
    ap = argparse.ArgumentParser(
        description="Gate and plan a LinkedIn newsletter (green=0 / thin=2 / refused=3).")
    ap.add_argument("--followers", type=int, help="Followers and/or connections.")
    ap.add_argument("--cadence", choices=sorted(CADENCES), default="biweekly")
    ap.add_argument("--minutes-per-month", type=int, default=300,
                    help="Minutes per month you will protect for the newsletter.")
    ap.add_argument("--issue-minutes", type=int, default=ISSUE_MINUTES_DEFAULT,
                    help=f"Minutes one issue really takes (default {ISSUE_MINUTES_DEFAULT}).")
    ap.add_argument("--pillar", action="append", default=[],
                    help="A content pillar from the positioning brief. Repeatable.")
    ap.add_argument("--issues", type=int, default=12, help="Issues to lay out (default 12).")
    ap.add_argument("--output", choices=["json", "human"], default="json")
    ap.add_argument("--sample", action="store_true", help="Run a built-in example.")
    args = ap.parse_args()

    if args.sample:
        s = SAMPLE
        followers, cadence = s["followers"], s["cadence"]
        mpm, im, pillars, issues = (s["minutes_per_month"], s["issue_minutes"],
                                    s["pillars"], s["issues"])
    else:
        if args.followers is None:
            ap.error("--followers is required (or use --sample)")
        followers, cadence = args.followers, args.cadence
        mpm, im, pillars, issues = (args.minutes_per_month, args.issue_minutes,
                                    args.pillar, args.issues)
    if issues < 1 or issues > 52:
        ap.error("--issues must be between 1 and 52")

    result = build(followers, cadence, mpm, im, pillars, issues)
    print(json.dumps(result, indent=2) if args.output == "json" else render_human(result))
    return result["exit_code"]


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/positioning_brief.py (inlined — save as positioning_brief.py to run)

```python
#!/usr/bin/env python3
"""positioning_brief.py — validate a LinkedIn positioning brief before any post is written.

Posting without a brief produces a feed of unrelated observations that reads as
noise even when each individual post is good. This tool does not invent the brief
— that is a conversation, and the SKILL.md walks it. It enforces the four things a
brief has to survive:

  1. An objective that is one of the six real ones, not "build my brand".
  2. An audience specific enough that someone could be excluded from it.
  3. Two to four pillars whose shares sum to 100, at least one backed by proof you
     already have, and at least one small enough to be an experiment.
  4. An exclusion list. A positioning that excludes nothing positions nothing.

It then emits observable 90-day criteria for the declared objective, so "is this
working" has an answer that does not depend on how the week felt.

Exit codes:
  0  brief is sound
  2  brief has fixable defects (each one named)
  3  brief is not usable — the objective or audience is too vague to proceed

Stdlib only. No network. Deterministic.
"""

import argparse
import json
import sys

OBJECTIVES = {
    "career-change": {
        "label": "Move into a different role or field",
        "criteria": [
            "≥3 inbound conversations with people who hold the target role (not recruiters)",
            "≥1 referral or intro offered without you asking",
            "Profile headline and About describe the target role, not the current one",
        ],
        "audience_hint": "hiring managers and practitioners in the target field, not your "
                         "current colleagues",
    },
    "consulting": {
        "label": "Generate consulting or freelance work",
        "criteria": [
            "≥5 qualified inbound enquiries (they named a budget, timeline, or scoped problem)",
            "≥1 closed engagement traceable to a post or a comment thread",
            "Featured section contains one artifact a buyer can evaluate in 60 seconds",
        ],
        "audience_hint": "the person who signs the invoice, not the person who does the work",
    },
    "thought-leadership": {
        "label": "Be cited as a credible voice on one specific thing",
        "criteria": [
            "≥3 posts where practitioners in the field argued with you substantively in comments",
            "≥1 invitation (podcast, panel, guest post) that referenced a specific post",
            "You can name the one sentence people now associate with you",
        ],
        "audience_hint": "practitioners who could disagree with you competently",
    },
    "hiring": {
        "label": "Attract candidates to a team you are building",
        "criteria": [
            "≥10 candidate conversations sourced without an agency",
            "≥2 candidates who referenced a specific post in their first message",
            "The team's actual working conditions are described somewhere public",
        ],
        "audience_hint": "the specific engineer/designer/seller you want, not 'talent'",
    },
    "fundraising": {
        "label": "Build investor and operator awareness ahead of a raise",
        "criteria": [
            "≥5 investor or operator conversations initiated by them",
            "A public track record of the thesis dated before the raise, not after",
            "No confidential metric published that the cap table would object to",
        ],
        "audience_hint": "operators and angels in your category, not generalist VC accounts",
    },
    "community": {
        "label": "Build a durable group around a shared problem",
        "criteria": [
            "≥20 named people who reliably show up in your comments",
            "≥1 recurring format the audience anticipates",
            "Conversation continues without you starting it",
        ],
        "audience_hint": "people with the same problem, who would recognise each other",
    },
}

VAGUE_AUDIENCE = [
    "everyone", "professionals", "people", "business leaders", "the industry",
    "anyone interested", "my network", "b2b", "companies", "the market",
    "decision makers", "tech people", "the community",
]

SAMPLE = {
    "objective": "consulting",
    "audience": "heads of data at Series A-B SaaS companies who have three analysts and no "
                "analytics engineer, and whose CEO does not trust the dashboard",
    "pillars": [
        {"name": "Trust debt in analytics", "why_you": "I have rebuilt this at three companies",
         "proof": "the 6-vs-35-days handoff measurement", "share": 40},
        {"name": "dbt and modelling decisions", "why_you": "I maintain two OSS dbt packages",
         "proof": "public repos + a conference talk", "share": 35},
        {"name": "Hiring the first analytics engineer",
         "why_you": "I have written three of these job specs",
         "proof": "two hires who are still in role", "share": 15},
        {"name": "Field notes / experiments", "why_you": "unproven, testing the appetite",
         "proof": "", "share": 10},
    ],
    "exclusions": [
        "generic AI commentary — I have no edge there",
        "hot takes on other companies' layoffs",
        "vendor comparison posts that would compromise client confidentiality",
    ],
}


def validate(brief: dict) -> dict:
    findings, blocking = [], []

    def add(sev, field, msg, fix):
        entry = {"severity": sev, "field": field, "finding": msg, "fix": fix}
        (blocking if sev == "blocking" else findings).append(entry)

    obj = (brief.get("objective") or "").strip().lower()
    if obj not in OBJECTIVES:
        add("blocking", "objective",
            f"'{brief.get('objective')}' is not one of the six real objectives "
            f"({', '.join(OBJECTIVES)}).",
            "Pick the one that would make you stop posting if it were achieved. "
            "'Build my brand' is not an objective; it is a side effect of one.")

    aud = (brief.get("audience") or "").strip()
    aud_low = aud.lower()
    if not aud:
        add("blocking", "audience", "No audience declared.",
            "Name them so specifically that a real person could be excluded.")
    elif len(aud.split()) < 6 or any(v == aud_low or aud_low.startswith(v) for v in VAGUE_AUDIENCE):
        add("blocking", "audience",
            f"'{aud}' is too broad to exclude anyone, which means it cannot guide a single "
            "editorial decision.",
            "Add the situation they are in, not just their title: role + company stage + the "
            "problem they have this quarter."
            + (f" For {obj}, aim at {OBJECTIVES[obj]['audience_hint']}." if obj in OBJECTIVES else ""))

    pillars = brief.get("pillars") or []
    if not 2 <= len(pillars) <= 4:
        add("blocking", "pillars",
            f"{len(pillars)} pillar(s). Under two is a monologue; over four is a magazine "
            "nobody subscribed to.",
            "Two to four. If a fifth matters that much, it is displacing one of the others.")
    else:
        total = sum(int(p.get("share") or 0) for p in pillars)
        if abs(total - 100) > 2:
            add("major", "pillars", f"Shares sum to {total}, not 100.",
                "Rebalance. The share is a budget: it decides what gets cut in a busy week.")
        backed = [p for p in pillars if (p.get("proof") or "").strip()]
        if not backed:
            add("blocking", "pillars",
                "No pillar has a proof asset behind it. Every pillar is a claim you would have "
                "to invent evidence for.",
                "At least one pillar must rest on something that already exists: a shipped "
                "project, a measurement, a repo, a hire, a talk.")
        elif len(backed) < len(pillars) - 1:
            add("major", "pillars",
                f"Only {len(backed)}/{len(pillars)} pillars are proof-backed.",
                "One unproven experimental pillar is healthy. Two or more means you are "
                "positioning on ambition rather than track record.")
        experimental = [p for p in pillars if int(p.get("share") or 0) <= 20]
        if not experimental:
            add("major", "pillars",
                "Every pillar is a major commitment; there is no small slot to test something new.",
                "Keep one pillar at 10-20%. It is where next quarter's main pillar comes from.")
        for p in pillars:
            if not (p.get("why_you") or "").strip():
                add("major", "pillars",
                    f"Pillar '{p.get('name', '?')}' has no 'why you'. Anyone could post it.",
                    "State the specific standing you have. If there is none, cut the pillar.")

    exclusions = [e for e in (brief.get("exclusions") or []) if str(e).strip()]
    if len(exclusions) < 2:
        add("blocking", "exclusions",
            f"{len(exclusions)} exclusion(s). A positioning that excludes nothing is not a "
            "positioning — it is availability.",
            "Name at least two topics you will not post about, and why. The trending one you "
            "have no edge on is usually the first.")

    all_findings = blocking + findings
    if blocking:
        verdict, code = ("NOT_USABLE", 3) if any(
            f["field"] in ("objective", "audience") for f in blocking) else ("DEFECTIVE", 2)
    elif findings:
        verdict, code = "DEFECTIVE", 2
    else:
        verdict, code = "SOUND", 0

    out = {
        "verdict": verdict,
        "exit_code": code,
        "objective": obj if obj in OBJECTIVES else None,
        "objective_label": OBJECTIVES[obj]["label"] if obj in OBJECTIVES else None,
        "audience": aud,
        "pillar_mix": [{"name": p.get("name"), "share": p.get("share"),
                        "proof_backed": bool((p.get("proof") or "").strip())}
                       for p in pillars],
        "exclusions": exclusions,
        "findings": all_findings,
        "rule": ("The brief is the editorial constitution. When a post idea does not fit a "
                 "pillar, the answer is not to add a pillar — it is to not post it, or to "
                 "put it in the experimental slot and see."),
    }
    if obj in OBJECTIVES:
        out["ninety_day_criteria"] = OBJECTIVES[obj]["criteria"]
        out["criteria_rule"] = ("Observable by someone other than you. Follower count is not on "
                                "this list on purpose — it moves for reasons unrelated to whether "
                                "the objective is being met.")
    return out


def render_human(r: dict) -> str:
    lines = [f"Positioning brief: {r['verdict']}", "=" * 52]
    if r["objective_label"]:
        lines.append(f"Objective : {r['objective']} — {r['objective_label']}")
    lines.append(f"Audience  : {r['audience'] or '(none)'}")
    if r["pillar_mix"]:
        lines.append("Pillars   :")
        for p in r["pillar_mix"]:
            mark = "proof-backed" if p["proof_backed"] else "UNPROVEN"
            lines.append(f"   {str(p['share']):>3}%  {p['name']}  [{mark}]")
    if r["exclusions"]:
        lines.append("Will not post about:")
        for e in r["exclusions"]:
            lines.append(f"   - {e}")
    if r["findings"]:
        lines.append("\nFindings:")
        for f in r["findings"]:
            lines.append(f"  [{f['severity'].upper():<8}] {f['field']}: {f['finding']}")
            lines.append(f"             fix → {f['fix']}")
    else:
        lines.append("\nNo findings.")
    if r.get("ninety_day_criteria"):
        lines.append("\n90-day success criteria:")
        for c in r["ninety_day_criteria"]:
            lines.append(f"   [ ] {c}")
        lines.append(f"   ({r['criteria_rule']})")
    lines.append(f"\n{r['rule']}")
    return "\n".join(lines)


def _read_input(path: str) -> str:
    """Read --input, turning an unreadable path into a usage error, not a traceback.

    Every script in this plugin caught a JSON decode error but let OSError escape, so
    a mistyped path exited 1 with a FileNotFoundError stack instead of a typed code.
    """
    if path == "-":
        return sys.stdin.read()
    try:
        with open(path, encoding="utf-8") as handle:
            return handle.read()
    except (OSError, UnicodeDecodeError) as err:
        # UnicodeDecodeError is a ValueError subclass, not an OSError, so a file that
        # exists but is not valid UTF-8 escaped the OSError catch as a traceback -
        # the same failure mode this helper exists to prevent for a bad path.
        print(f"cannot read --input {path}: {err}", file=sys.stderr)
        raise SystemExit(2)


def main() -> int:
    ap = argparse.ArgumentParser(
        description="Validate a LinkedIn positioning brief "
                    "(sound=0 / defective=2 / not-usable=3).")
    ap.add_argument("--objective", choices=sorted(OBJECTIVES))
    ap.add_argument("--audience", help="Who this is for, specifically.")
    ap.add_argument("--pillar", action="append", default=[],
                    help="name:why_you:proof:share — repeatable. Empty proof = experimental.")
    ap.add_argument("--exclude", action="append", default=[],
                    help="A topic you will not post about. Repeatable.")
    ap.add_argument("--input", help="Read the whole brief from a JSON file ('-' for stdin).")
    ap.add_argument("--output", choices=["json", "human"], default="json")
    ap.add_argument("--sample", action="store_true", help="Validate a built-in sample brief.")
    ap.add_argument("--print-schema", action="store_true", help="Print the JSON shape and exit.")
    args = ap.parse_args()

    if args.print_schema:
        print(json.dumps(SAMPLE, indent=2))
        return 0
    if args.sample:
        brief = SAMPLE
    elif args.input:
        raw = _read_input(args.input)
        try:
            brief = json.loads(raw)
        except json.JSONDecodeError as exc:
            print(f"ERROR: input is not valid JSON: {exc}", file=sys.stderr)
            return 4
    else:
        pillars = []
        for spec in args.pillar:
            parts = spec.split(":")
            while len(parts) < 4:
                parts.append("")
            name, why, proof, share = parts[0], parts[1], parts[2], parts[3]
            try:
                share_val = int(share) if share.strip() else 0
            except ValueError:
                print(f"ERROR: pillar share must be an integer: '{spec}'", file=sys.stderr)
                return 4
            pillars.append({"name": name.strip(), "why_you": why.strip(),
                            "proof": proof.strip(), "share": share_val})
        brief = {"objective": args.objective, "audience": args.audience,
                 "pillars": pillars, "exclusions": args.exclude}
        if not brief["objective"] and not brief["audience"]:
            ap.error("provide --objective and --audience (or --input / --sample)")

    result = validate(brief)
    print(json.dumps(result, indent=2) if args.output == "json" else render_human(result))
    return result["exit_code"]


if __name__ == "__main__":
    sys.exit(main())
```
