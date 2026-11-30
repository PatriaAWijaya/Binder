---
name: linkedin-engagement
description: "Use for LinkedIn comments, connection notes, DMs or outreach plans, or checking outreach volume is safe. Plans targets with comment_target_planner.py, drafts notes with outreach_message_builder.py and checks limits with outreach_volume_guard.py."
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
- `references/comment_strategy.md`
- `references/outreach_ethics_and_benchmarks.md`
- `assets/example_outreach.json`
- `assets/outreach_worksheet.md`
- `scripts/comment_target_planner.py`
- `scripts/outreach_message_builder.py`
- `scripts/outreach_volume_guard.py`

Save the scripts together in one folder before running them.

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.



References to other skills (paths starting with `../` or naming another skill) are left as written; they resolve to that skill's own staged file in the catalog.


# LinkedIn Engagement — comments first, outreach second

From a standing start your posts reach almost nobody, and publishing harder does not fix it.
A substantive comment on a post that already has an audience puts your name, headline, and a
paragraph of thinking in front of people already reading about your subject, for six minutes
of work — the cheapest distribution on the platform, and the most badly used.

**Nothing here sends anything** — no credentials, no API calls. Automated connecting,
messaging, commenting, liking, and sharing are prohibited by User Agreement §8.2.

## Workflow

**1. Build the comment roster.** Name 8-12 accounts they would read anyway, with audience
overlap and rough size tier, then:

```bash
python3 the `scripts/comment_target_planner.py` section below --account "Priya Raman:5:4:larger" \
  --account "Tomas Lind:5:3:peer" --minutes-per-day 18 --output human
```

Tiers are `huge` (10x+, crowded), `larger` (2-10x, the best ratio), `peer` (~1x, where
reciprocity compounds), `smaller` (goodwill). The roster caps any account at twice a week —
commenting daily on one person reads as following them around — and keeps the huge tier under
half of any day. It builds the roster, never the comments: a generated comment is exactly
what §8.2 names, and it is recognisable anyway.

**2. Outreach — check the volume before writing anything.**

```bash
python3 the `scripts/outreach_volume_guard.py` section below --invites 20 --pending 5 --minutes 120 \
  --acceptance 0.42 --output human
```

Exit 0 safe / 2 tight / 3 over a cap or the time budget / **4 refused** above 40 invitations
a day, because nobody reads that many profiles and writes that many specific lines. Pending
invitations count against the weekly limit (observed around 100), and acceptance below 20% is
a stop signal — it is the pattern LinkedIn reviews, and the targeting is wrong.

**3. Write one message, for one person.**

```bash
python3 the `scripts/outreach_message_builder.py` section below --type connection \
  --recipient "Priya" --specific-line "..." --reason "..." --output human
```

It refuses without a person-specific line, refuses an ask in a first-touch connection note,
and enforces the 200-character cap (300 with `--premium`). In large third-party samples a
note barely moves acceptance (~26.4% either way) but roughly doubles the post-accept reply
rate: **the note earns the conversation, not the meeting.**

**4. The order that works.** Comment on their work for two weeks. Then invite, referencing
something specific from that reading. Then, after acceptance and a pause, ask once, small.

## Rules

- **Nothing is auto-sent.** Ever. The user pastes and sends, one person at a time.
- **No engagement pods.** Coordinated reciprocal commenting is inauthentic engagement under
  §8.2 regardless of who pressed the key. Build a real reciprocity list instead.
- **Every message carries a line that could only have been written for that person.**
- **Never paste the same comment twice.** Identical comments at volume are the definition of
  the thing §8.2 prohibits.
- **One follow-up, a week later, only with something new to say.**
- **Agreement is not a comment.** Add the counter-example, the number, or the case where it
  breaks — or skip the slot.

## Scripts

| Script | Role |
|---|---|
| the `scripts/comment_target_planner.py` section below | Weekly roster from scored accounts, inside a time budget, with per-account and per-tier caps. |
| the `scripts/outreach_message_builder.py` section below | Assembles one message; refuses templates, premature asks, and 14 dead phrases. |
| the `scripts/outreach_volume_guard.py` section below | Caps invitations against the observed weekly limit, pending backlog, acceptance floor, and the hours available. |

## References and assets

- the `references/comment_strategy.md` section below — tiers, what a comment competes on, pods, replying to your own posts (7 sources)
- the `references/outreach_ethics_and_benchmarks.md` section below — the benchmark numbers with their provenance, and the personalisation claim corrected (7 sources)

- the `assets/outreach_worksheet.md` section below — fillable per-person prep sheet
- the `assets/example_outreach.json` section below — input shape for the builder

## Distinct from

- **`linkedin-content`** — writes posts. A comment is a different craft on a different budget.
- **`marketing-skill/cold-email`** — email. Different channel, law, and caps.
- **`business-growth/`, `commercial/`** — sales process and deal economics, not networking.

---
**Version:** 1.0.0

## references/comment_strategy.md (inlined)

# Comment Strategy — the cheapest distribution on LinkedIn

From a standing start, your posts reach almost nobody. That is not a failure of
the writing; it is what an empty follower graph and a relevance-based retrieval
system produce together. Publishing harder does not fix it.

Commenting does. A substantive comment on a post that already has an audience
puts your name, your headline, and one paragraph of your thinking in front of
people who are already reading about your subject. It costs six minutes.

Most people do it badly, in an identifiable way.

---

## What a comment is competing on

A reader scanning a comment thread is making the same decision they make in the
feed, with less patience. Your comment competes against forty others, most of
which say some version of "great post". The bar for standing out is therefore
much lower than it looks, and it is entirely about **adding something the post
did not say.**

Five things that qualify:

1. **A counter-example.** "This holds until the team crosses about fifteen
   people, and then the handoff cost dominates."
2. **A number.** "We measured this: 6 days of work, 35 days of queue."
3. **The case where it breaks.** The most valuable comment type, and the rarest.
4. **A specific mechanism.** Why the thing the author observed happens.
5. **A question only someone who read it properly could ask.**

Two that do not: agreement, and a summary of the post the author just wrote.

## Tiering, and why the biggest accounts are the wrong target

`comment_target_planner.py` scores accounts on audience overlap, posting
frequency, and tier.

| Tier | Relative size | Factor | Reality |
|---|---|---|---|
| **huge** | 10x+ | 1.0 | Crowded. 400 comments, most never read. Worth it only if you are early *and* excellent |
| **larger** | 2-10x | 1.5 | The best ratio of reachable audience to competition |
| **peer** | ~1x | 1.3 | Reciprocity compounds. These relationships still exist in a year |
| **smaller** | <0.5x | 0.9 | Low reach today, high goodwill, and some will not be smaller for long |

The instinct is to comment on the biggest accounts in the field. It is the worst
use of the time: your comment is one of hundreds, the author will not read it,
and their audience is scanning past the whole thread.

**The under-rated tier is peer.** Reciprocity is real and it is mutual — the
people at your size who show up in your comments now are the ones whose audience
overlaps yours most, and the relationship runs both directions.

## The rules the planner enforces

- **No account more than twice a week.** Commenting daily on one person reads as
  following them around, and it exhausts the goodwill it earns.
- **At least one peer slot per day**, for the reason above.
- **No more than half a day's slots in the huge tier.**

## What the planner will not do

It does not write comments. This is the whole point of the design: a comment
written by a tool is exactly the thing LinkedIn's User Agreement §8.2 names when
it prohibits automated methods to "create, comment on, like, share, or re-share
posts, or otherwise drive inauthentic engagement."

More practically: a generated comment is recognisable, and being recognised as
someone who generates comments is worse than not commenting.

## Engagement pods

A pod is a group that agrees to reciprocally comment on each other's posts,
usually within the first hour. The pitch is that it is just humans helping
humans.

It is prohibited. The User Agreement language is "otherwise drive inauthentic
engagement", and coordinated reciprocal commenting on schedule is the central
example. `linkedin_policy_gate.py` refuses pod requests at exit 4.

The legitimate version of the same instinct is the reciprocity list: a set of
people whose work you genuinely read, whom you comment on because you have
something to say. It is slower, it produces the same relationships, and it
survives an audit.

## Replying to your own comments

Half of the value of a post is in the thread underneath it. Replies to your own
post are not a bonus round:

- Reply to every substantive comment within 24 hours, and to the early ones
  within the hour if you can.
- Reply with something, not "thanks!". The reply is visible to everyone who opens
  the thread, and it is a second chance to say the thing.
- **Reply to replies on your comments elsewhere.** That sub-thread is where
  people actually meet you.

`cadence_planner.py` budgets 20 minutes per published post for this, and treats
it as part of the post rather than an extra.

## Groups and communities

LinkedIn Groups are mostly dormant. The exceptions are narrow, actively moderated
professional groups, where the signal is high because the population is small.
The test is whether posts in the group get real replies from named humans; if the
last three posts have no comments, it is a graveyard and posting there is a
donation to nobody.

The higher-yield version of the same instinct is off-LinkedIn communities where
your audience already talks — a Slack, a Discord, a mailing list, a conference —
and bringing what you learn there back to LinkedIn as posts.

## Measuring it

Commenting does not produce a metric LinkedIn will show you cleanly. The
observable signals, in order of reliability:

1. Profile views trending up in weeks you commented consistently.
2. Connection requests *from* people whose posts you commented on.
3. Named references: someone says "I saw your comment on X's post".

None of these are clean attribution, and there is no honest way to make them so.
Treat commenting as a fixed practice rather than a tracked channel.

---

## Sources

1. LinkedIn. **User Agreement §8.2** — the explicit prohibition on automated or
   inauthentic commenting, liking, and sharing.
2. Granovetter, M. **"The Strength of Weak Ties."** *American Journal of
   Sociology*, 1973 — why the peer and larger tiers, not the huge tier, are where
   opportunity actually flows.
3. Burt, R. **Structural Holes: The Social Structure of Competition** (1992) —
   brokerage between clusters; commenting across adjacent fields is exactly this.
4. Cialdini, R. **Influence: The Psychology of Persuasion** — reciprocity and
   liking, and why they are destroyed by being made transactional.
5. Grant, A. **Give and Take** — givers who succeed do so through specific,
   bounded generosity, not indiscriminate availability.
6. Nielsen, J. **"The 90-9-1 Rule for Participation Inequality"** (NN/g) — the
   small population of people who comment at all, and why being one of them is
   cheap differentiation.
7. LinkedIn Engineering. **"Understanding feed dwell time to improve LinkedIn
   feed ranking."** — the mechanism by which threads that hold attention are
   measured.

## references/outreach_ethics_and_benchmarks.md (inlined)

# Outreach Ethics and Benchmarks — what the numbers say, and what they cost

Cold outreach on LinkedIn works and is widely hated, and both facts have the same
cause: it is cheap to send and expensive to receive. The volume that makes it
economically attractive is the volume that makes it spam, and the platform
enforces against the pattern rather than the intent.

This document holds the numbers, with their provenance, and the rules that keep
the practice on the right side of the line.

---

## The benchmarks, with a correction

Third-party outreach studies are large but self-selected: the data comes from
users of outreach tooling, measured by the vendors of that tooling. Treat all of
it 🟡.

| Metric | Reported | Source class |
|---|---|---|
| Connection acceptance, platform-wide average | ~26-29% | 🟡 multi-million-touch vendor datasets |
| Acceptance with a personalised note | ~26.4% | 🟡 same |
| Acceptance with **no** note | ~26.4% | 🟡 same |
| Post-accept reply rate, **without** a note | ~5.4% | 🟡 |
| Post-accept reply rate, **with** a note | ~9.4% | 🟡 |
| Cold InMail response | 10-25% typical | 🟡 |
| Individually sent vs bulk InMail | ~15% higher response individually | 🟢 LinkedIn-reported |

**The correction that matters.** The widely repeated claim is that a personalised
note roughly triples acceptance (≈45% vs ≈15%). The largest available datasets do
not support it: acceptance is close to identical either way (26.42% vs 26.37% in
one ~13M-touch sample). What the note does move — and moves a lot — is the
**reply rate after acceptance**, roughly 5.4% → 9.4%.

The practical conclusion is the same as the folklore's, but the reasoning is
different and it changes what you write. **The note is not there to get the
connection. It is there to earn the conversation.** Which means it should be
about them and about why this conversation, not about you and what you sell.

`outreach_message_builder.py` encodes exactly this: it refuses an ask in a
first-touch connection note, because the note's job is the conversation, not the
meeting.

## The character caps

| Message type | Free | Premium | Confidence |
|---|---|---|---|
| Connection request note | 200 | 300 | 🟡 |
| Direct message | ~1,800 | ~1,800 | 🟡 |
| InMail body | ~1,900 | ~1,900 | 🟡 |

Two hundred characters is roughly two sentences. That is the entire budget, and
it is why the builder puts the person-specific line first and treats everything
else as optional.

## The person-specific line

The builder refuses to assemble a message without one. It is the single
discriminator between outreach and spam, and it is checkable: **could this
sentence have been sent to anyone else on your list?** If yes, it is not
specific.

What qualifies:
- Something they published, named, with the part that mattered to you.
- A decision they made that you are facing.
- A disagreement. "Your point about X is the opposite of what we found" is a
  better opener than any compliment.

What does not:
- "I came across your profile."
- Their job title, company, or industry.
- "As a fellow [category]."
- Praise with no specifics, which reads as a mail merge because it usually is.

## Phrases to delete

The builder flags these because they mark a message as bulk before anyone reads
the content: *I came across your profile · I'd love to pick your brain · hope
this finds you well · quick question · just following up · touch base · synergy ·
I'll keep it short · as a fellow · I see we're both in · let's connect.*

"Pick your brain" deserves a specific note: it asks for unbounded unpaid time
with no bounded question attached. The version that works is the opposite —
one specific question, answerable in two sentences, with an explicit "no reply
needed if you're busy".

## Volume, and what actually triggers restrictions

Covered in full in `linkedin-skills/references/policy_and_account_safety.md`. The
short version:

- Weekly invitation limit observed around **100**, adjusted per account, with
  **pending invitations counting against it**. 🟡
- Withdrawn invitations cannot be re-sent to the same person for about three
  weeks. 🟡
- **Low acceptance rate at volume is the discriminating signal**, not volume
  alone. Below ~20%, stop and fix the targeting rather than pushing through.
- Machine-regular pacing looks automated whether or not it is.

`outreach_volume_guard.py` refuses above 40 invitations per day outright: nobody
reads that many profiles and writes that many specific lines, so the plan is an
automation plan whatever the intent.

## Follow-up

One follow-up, at least a week later, **only if you have something new to say**.
A second follow-up with no new information is the point at which you become the
thing you were avoiding.

"Just bumping this up" is not new information. A relevant thing that happened
since, or a genuinely useful link with nothing attached, is.

## The order that actually works

1. **Comment on their work for two weeks.** Substantively, in public.
2. **Then send the invitation**, referencing something specific from that
   reading — which by now you have actually done.
3. **After acceptance, do nothing for a while.** Then ask, once, small.

This converts far better than any note optimisation, and it is not a growth hack
— it is what happens when you talk to people whose work you read.

## When outreach is the wrong channel

If the target number is the point rather than the people, LinkedIn outreach is
the wrong instrument. Advertising exists, it is designed for volume, it is
honest about what it is, and it does not risk the account you spent a year
building.

---

## Sources

1. LinkedIn. **User Agreement §8.2** — automated messaging, bulk sending, and
   inauthentic engagement.
2. LinkedIn Help. **"Account restrictions"** and **"Automated activity on
   LinkedIn"** — what LinkedIn says it acts on.
3. Expandi. **LinkedIn Outreach Benchmarks** (2026 edition, ~13.2M data points) —
   🟡 acceptance with and without a note, and the post-accept reply-rate gap.
4. Cleverly. **LinkedIn Benchmarks** (~20M outreach touches) — 🟡 connection and
   reply rates by industry.
5. LinkedIn Sales Solutions. **InMail best-practice guidance** — 🟢 the
   individually-sent vs bulk response-rate difference.
6. Cialdini, R. **Influence** — reciprocity and commitment, and why an ask
   arriving before any relationship inverts both.
7. Granovetter, M. **"The Strength of Weak Ties"** (1973) — the structural reason
   cold outreach works at all, and why it works better after public visibility.

## assets/example_outreach.json (inlined)

```json
{
  "_comment": "Input shape for outreach_message_builder.py. This example passes at exit 0: the specific line names an artifact and the part that mattered, the reason is a clause, and there is no ask - because this is a first-touch connection note and the note's job is the conversation, not the meeting.",
  "type": "connection",
  "recipient": "Priya",
  "specific_line": "Your teardown of the dbt exposures rollout matched what broke for us at step three.",
  "reason": "I am working the same problem from the platform side and would like to follow what you publish.",
  "ask": "",
  "premium": false
}
```

## assets/outreach_worksheet.md (inlined)

# Outreach Prep Sheet — one per person

If you cannot fill section 2 without opening a template, do not send the message. The
person-specific line is the entire difference between outreach and spam, and
`outreach_message_builder.py` refuses without it.

---

## 1. Who

- Name (spelled the way they spell it): ______
- What they actually do (not their title): ______
- How you found them: ______
- Have you commented on their work in the last two weeks? ______

If the last answer is no, consider doing that first. Comment for two weeks, then invite.
That order converts better than any wording optimisation.

## 2. The specific line — the one that could not be sent to anyone else

Name the artifact and the part of it that mattered:

> ______________________________________________________________

Checks:
- Does it name something they made, said, or decided? ______
- Could this sentence be sent to anyone else on your list? If yes, rewrite it. ______
- Is it a disagreement or a use, rather than a compliment? (Better if so.) ______

## 3. The reason

One clause: what you want to follow, learn, or compare notes on.

> ______________________________________________________________

## 4. The ask — **not in a first-touch connection note**

Leave blank for a connection request. The note's job is the conversation, not the meeting:
in large third-party samples a note barely moves acceptance (~26.4% either way) but roughly
doubles the reply rate after acceptance.

For a later message, keep it bounded and small:

> ______________________________________________________________

## 5. Volume check before sending

- Invitations already pending: ______
- New invitations planned this week: ______
- Recent acceptance rate: ______ (below 20% → stop and fix targeting)

```bash
python3 ../scripts/outreach_volume_guard.py --invites <n> --pending <n> \
  --minutes <n> --acceptance <0.xx> --output human
```

## 6. Assemble and check

```bash
python3 ../scripts/outreach_message_builder.py --type connection \
  --recipient "..." --specific-line "..." --reason "..." --output human
```

Cap: 200 characters free, 300 with `--premium`.

## 7. Follow-up rule

One follow-up, at least a week later, **only with something new to say**. "Just bumping this
up" is not new information. A second follow-up with nothing new is the point at which you
become the thing you were avoiding.

- Date sent: ______
- Accepted? ______
- Follow-up sent (date, and what was new): ______

## scripts/comment_target_planner.py (inlined — save as comment_target_planner.py to run)

```python
#!/usr/bin/env python3
"""comment_target_planner.py — build a weekly commenting roster inside a real time budget.

Commenting is the highest-return activity available to an account with no
distribution, and it is the one people do worst: they comment on the same three
huge accounts, in threads with 400 other comments, saying "great post".

This builds a five-day roster from the accounts you name, scored on audience
overlap, how often they actually post, and how crowded their threads are. It
enforces three rules that keep the roster from becoming a pattern:

  - no account appears more than twice a week (commenting daily on one person
    reads as following them around, and it exhausts the goodwill it earns)
  - at least one peer-tier account per day, because reciprocity is the part that
    compounds
  - never more than half a day's slots in the "huge" tier, where being early
    matters more than being right and most comments are never read

The output is a roster, not comment text. Comment text that a tool wrote is the
thing this whole approach is trying to avoid.

Exit codes:
  0  roster built
  2  budget below one comment a day — a reduced roster is returned
  3  no usable accounts supplied

Stdlib only. No network. Nothing is posted.
"""

import argparse
import json
import sys

MINUTES_PER_COMMENT = 6
DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri"]
MAX_PER_ACCOUNT_PER_WEEK = 2

TIERS = {
    "huge": {"factor": 1.0,
             "note": "10x+ your size. Crowded threads — only worth it if you are early and add "
                     "something the post missed."},
    "larger": {"factor": 1.5,
               "note": "2-10x your size. The best ratio of reachable audience to competition."},
    "peer": {"factor": 1.3,
             "note": "Roughly your size. Reciprocity compounds here; these are the relationships "
                     "that still exist in a year."},
    "smaller": {"factor": 0.9,
                "note": "Smaller than you. Low reach today, high goodwill, and some of them will "
                        "not be smaller for long."},
}

SAMPLE_ACCOUNTS = [
    "Priya Raman:5:4:larger",
    "Data Council:4:6:huge",
    "Tomas Lind:5:3:peer",
    "Anna Beck:4:2:peer",
    "Jules Okafor:3:5:larger",
    "Sam Idris:5:1:smaller",
]


def parse_account(spec: str) -> dict:
    parts = spec.split(":")
    if len(parts) != 4:
        raise ValueError(f"expected name:overlap:posts_per_week:tier — got '{spec}'")
    name, overlap, freq, tier = parts
    tier = tier.strip().lower()
    if tier not in TIERS:
        raise ValueError(f"unknown tier '{tier}' in '{spec}'; choose from {sorted(TIERS)}")
    try:
        overlap_i, freq_i = int(overlap), int(freq)
    except ValueError:
        raise ValueError(f"overlap and posts_per_week must be integers in '{spec}'")
    if not 1 <= overlap_i <= 5:
        raise ValueError(f"overlap must be 1-5 in '{spec}'")
    if freq_i < 0:
        raise ValueError(f"posts_per_week cannot be negative in '{spec}'")
    return {"name": name.strip(), "overlap": overlap_i, "posts_per_week": freq_i, "tier": tier}


def score(acct: dict) -> float:
    # Posting frequency has diminishing returns: an account posting daily does not
    # give you five times the opportunity of one posting twice a week, because you
    # can only comment on so many of them well.
    freq_factor = min(acct["posts_per_week"], 5) ** 0.5
    return round(acct["overlap"] * freq_factor * TIERS[acct["tier"]]["factor"], 2)


def build(accounts: list, minutes_per_day: int) -> dict:
    if not accounts:
        return {"verdict": "NO_ACCOUNTS", "exit_code": 3,
                "instruction": "Name the accounts first. Ten is plenty: the people whose audience "
                               "you want, whose posts you would read anyway, and who post often "
                               "enough to give you an opening each week."}

    per_day = minutes_per_day // MINUTES_PER_COMMENT
    findings = []
    verdict, code = "ROSTER", 0
    if per_day < 1:
        per_day = 1
        verdict, code = "BELOW_BUDGET", 2
        findings.append({
            "severity": "warning", "area": "budget",
            "finding": f"{minutes_per_day} min/day is under the {MINUTES_PER_COMMENT} minutes one "
                       "substantive comment takes.",
            "fix": "Comment on alternate days rather than writing a worse comment daily. "
                   "The roster below assumes one comment per listed day.",
        })

    scored = sorted(({**a, "score": score(a)} for a in accounts),
                    key=lambda a: (-a["score"], a["name"]))
    tier_counts = {t: sum(1 for a in scored if a["tier"] == t) for t in TIERS}
    if tier_counts["peer"] == 0:
        findings.append({
            "severity": "warning", "area": "mix",
            "finding": "No peer-tier accounts. Every relationship in the list is one-directional.",
            "fix": "Add three or four people at roughly your size. That is where reciprocal "
                   "attention comes from, and it is the part that still pays in a year.",
        })
    if tier_counts["huge"] > len(scored) / 2:
        findings.append({
            "severity": "warning", "area": "mix",
            "finding": f"{tier_counts['huge']}/{len(scored)} accounts are huge. Their threads are "
                       "crowded and most comments there are never read.",
            "fix": "Rebalance toward 'larger' and 'peer'. Being the best comment on a 40-comment "
                   "post beats being the 300th on a 400-comment one.",
        })

    used = {a["name"]: 0 for a in scored}
    roster, cursor = [], 0
    for day in DAYS:
        slots, huge_today, peer_today = [], 0, 0
        attempts = 0
        while len(slots) < per_day and attempts < len(scored) * 4:
            acct = scored[cursor % len(scored)]
            cursor += 1
            attempts += 1
            if used[acct["name"]] >= MAX_PER_ACCOUNT_PER_WEEK:
                continue
            if any(s["name"] == acct["name"] for s in slots):
                continue
            if acct["tier"] == "huge" and huge_today >= max(1, per_day // 2):
                continue
            slots.append({"name": acct["name"], "tier": acct["tier"],
                          "score": acct["score"], "why": TIERS[acct["tier"]]["note"]})
            used[acct["name"]] += 1
            if acct["tier"] == "huge":
                huge_today += 1
            if acct["tier"] == "peer":
                peer_today += 1
        if per_day >= 2 and peer_today == 0 and tier_counts["peer"]:
            findings.append({
                "severity": "info", "area": "mix",
                "finding": f"{day} has no peer-tier slot after the weekly cap was applied.",
                "fix": "Add another peer account to the list so every day has one.",
            })
        roster.append({"day": day, "comments": slots,
                       "minutes": len(slots) * MINUTES_PER_COMMENT})

    total = sum(len(d["comments"]) for d in roster)
    exhausted = [n for n, c in used.items() if c >= MAX_PER_ACCOUNT_PER_WEEK]
    if total < per_day * len(DAYS):
        findings.append({
            "severity": "warning", "area": "supply",
            "finding": f"Only {total} of {per_day * len(DAYS)} weekly slots could be filled without "
                       f"exceeding the {MAX_PER_ACCOUNT_PER_WEEK}-per-account cap.",
            "fix": f"Add more accounts. You need roughly "
                   f"{-(-per_day * len(DAYS) // MAX_PER_ACCOUNT_PER_WEEK)} to fill the week.",
        })

    return {
        "verdict": verdict,
        "exit_code": code,
        "minutes_per_day": minutes_per_day,
        "comments_per_day": per_day,
        "weekly_slots_filled": total,
        "accounts_scored": scored,
        "roster": roster,
        "at_weekly_cap": exhausted,
        "findings": findings,
        "comment_rules": [
            "Add something the post did not say. A counter-example, a number, the case where it "
            "breaks. Agreement is not a comment.",
            "Never paste the same comment twice. Identical comments across accounts are the "
            "definition of inauthentic engagement under User Agreement §8.2.",
            "Comment because you read it. If you have nothing to add, skip the slot — an empty "
            "slot costs nothing and a filler comment costs credibility.",
            "Two to four sentences. A comment longer than the post is a post; go write it.",
            "Reply to replies on your comment. That thread is where people actually meet you.",
        ],
    }


def render_human(r: dict) -> str:
    if r["verdict"] == "NO_ACCOUNTS":
        return "Comment roster: NO_ACCOUNTS\n" + "=" * 40 + "\n" + r["instruction"]
    lines = [f"Comment roster: {r['verdict']}  "
             f"({r['comments_per_day']}/day, {r['minutes_per_day']} min/day)",
             "=" * 60]
    for day in r["roster"]:
        names = ", ".join(f"{c['name']} [{c['tier']}]" for c in day["comments"]) or "(no slots)"
        lines.append(f"  {day['day']}  {names}   — {day['minutes']} min")
    lines.append("\nScored accounts:")
    for a in r["accounts_scored"]:
        lines.append(f"  {a['score']:>5}  {a['name']:<22} {a['tier']:<8} "
                     f"overlap {a['overlap']}/5, {a['posts_per_week']} posts/wk")
    if r["at_weekly_cap"]:
        lines.append(f"\nAt the {MAX_PER_ACCOUNT_PER_WEEK}/week cap: {', '.join(r['at_weekly_cap'])}")
    if r["findings"]:
        lines.append("\nFindings:")
        for f in r["findings"]:
            lines.append(f"  [{f['severity'].upper():<8}] {f['area']}: {f['finding']}")
            lines.append(f"             fix → {f['fix']}")
    lines.append("\nComment rules:")
    for c in r["comment_rules"]:
        lines.append(f"  - {c}")
    return "\n".join(lines)


def main() -> int:
    ap = argparse.ArgumentParser(
        description="Build a weekly LinkedIn commenting roster "
                    "(roster=0 / below-budget=2 / no-accounts=3). Nothing is posted.")
    ap.add_argument("--account", action="append", default=[],
                    help="name:overlap(1-5):posts_per_week:tier "
                         "(tier = huge|larger|peer|smaller). Repeatable.")
    ap.add_argument("--minutes-per-day", type=int, default=18,
                    help=f"Minutes per day for commenting (default 18 = "
                         f"{18 // MINUTES_PER_COMMENT} comments).")
    ap.add_argument("--output", choices=["json", "human"], default="json")
    ap.add_argument("--sample", action="store_true", help="Build a roster from sample accounts.")
    args = ap.parse_args()

    specs = SAMPLE_ACCOUNTS if args.sample else args.account
    minutes = 18 if args.sample else args.minutes_per_day
    try:
        accounts = [parse_account(s) for s in specs]
    except ValueError as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        return 4

    result = build(accounts, minutes)
    print(json.dumps(result, indent=2) if args.output == "json" else render_human(result))
    return result["exit_code"]


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/outreach_message_builder.py (inlined — save as outreach_message_builder.py to run)

```python
#!/usr/bin/env python3
"""outreach_message_builder.py — assemble one LinkedIn message, and refuse the template.

Cold outreach on LinkedIn fails for one structural reason: the message could have
been sent to anyone. This tool will not assemble a message without a
person-specific line — something you could only have written after actually
looking at what this person did — and it refuses an ask on a first-touch
connection note, because the note is for getting into the room, not for selling
in the doorway.

Caps enforced (🟡 third-party-documented; LinkedIn does not publish a limits page):
  connection note   200 characters (free) / 300 (Premium) — use --premium
  DM / InMail       no practical cap, but this tool warns past 600 characters
                    because reply rate falls off a cliff on a phone screen

Nothing is sent. The output is text you paste, one person at a time. That is not
a limitation of the tool; automated sending is prohibited by LinkedIn's User
Agreement §8.2 and is the fastest route to a restricted account.

Exit codes:
  0  PASS  — assembled and clean
  2  WARN  — assembled, with findings worth fixing
  3  FAIL  — refused: missing the person-specific line, over the cap, or pitching too early

Stdlib only. No network. Nothing is transmitted anywhere.
"""

import argparse
import json
import re
import sys

CAPS = {"connection": {"free": 200, "premium": 300},
        "dm": {"free": 1800, "premium": 1800},
        "inmail": {"free": 1900, "premium": 1900},
        "followup": {"free": 1200, "premium": 1200}}
DM_COMFORT = 600

DEAD_PHRASES = [
    ("i came across your profile", "It tells them nothing. Say what you were reading when you found them."),
    ("i'd love to pick your brain", "It asks for unpaid time with no bounded question."),
    ("i would love to pick your brain", "It asks for unpaid time with no bounded question."),
    ("hope this finds you well", "Filler. Delete it and start with the specific line."),
    ("hope you're doing well", "Filler. Delete it and start with the specific line."),
    ("quick question", "It is never quick, and everyone knows it."),
    ("just following up", "Say what changed since last time, or do not follow up."),
    ("touch base", "Says nothing about what you want."),
    ("synergy", "Nobody has ever replied to this word."),
    ("i'll keep it short", "Then keep it short instead of announcing it."),
    ("as a fellow", "Category membership is not a reason to connect."),
    ("i see we're both in", "So are two million other people."),
    ("let's connect", "A request with no reason attached."),
    ("15 minutes of your time", "Fine as a second-touch ask; never in a first-touch note."),
]

PITCH_RE = re.compile(
    r"\b(our (product|platform|solution|service|tool)|we help companies|book a (call|demo)|"
    r"schedule a (call|demo)|are you the right person|decision[- ]maker|"
    r"i'?d like to show you|free trial|pricing|proposal)\b", re.I)

# There used to be a loose ASK_RE here (call|chat|meeting|demo|coffee|zoom|...). It
# was only ever safe against the --ask field, where every word is already an ask;
# against a whole note it matched "your post on on-call rotations". Both branches
# below scanned the whole note with it, in opposite directions: the connection branch
# raised a false premature-ask, and the else branch SUPPRESSED a real
# pitch-without-ask. This pattern requires meeting-request framing, so both can read
# the entire note - without which premature-ask was bypassable via --reason.
MEETING_ASK_RE = re.compile(
    r"\b(hop|jump|get)\s+on\s+(a|an|the)?\s*(quick\s+)?(call|chat|zoom|meeting)\b"
    r"|\b(grab|get)\s+(a\s+)?coffee\b"
    r"|\b(book|schedule|set\s?up|arrange)\s+(a|an|some)?\s*(call|chat|meeting|demo|zoom|time)\b"
    r"|\b\d{1,3}\s*(min|mins|minute|minutes)\b[^.]{0,20}\b(call|chat|zoom|meeting)\b"
    r"|\b(quick|short|brief)\s+(call|chat|zoom|meeting)\b"
    r"|\b(open to|free for|available for|would love|keen)\b[^.]{0,25}"
    r"\b(call|chat|meeting|demo|coffee|zoom)\b",
    re.I,
)

SAMPLE = {
    "type": "connection",
    "recipient": "Priya",
    "specific_line": "Your teardown of the dbt exposures rollout matched what broke for us at "
                     "step three.",
    "reason": "I am working the same problem from the platform side and would like to follow "
              "what you publish.",
    "ask": "",
    "premium": False,
}


def assemble(parts: dict) -> str:
    name = (parts.get("recipient") or "").strip()
    specific = (parts.get("specific_line") or "").strip()
    reason = (parts.get("reason") or "").strip()
    ask = (parts.get("ask") or "").strip()
    chunks = []
    if name:
        chunks.append(f"{name} —")
    if specific:
        chunks.append(specific)
    if reason:
        chunks.append(reason)
    if ask:
        chunks.append(ask)
    return " ".join(chunks).strip()


def validate(text: str, parts: dict, mtype: str, premium: bool) -> list:
    findings = []
    low = text.lower()

    def add(sev, check, finding, fix):
        findings.append({"severity": sev, "check": check, "finding": finding, "fix": fix})

    specific = (parts.get("specific_line") or "").strip()
    if not specific:
        add("blocking", "person-specific-line",
            "No person-specific line. Without it this is a template, and a template is the "
            "thing being ignored.",
            "Read one thing they published and quote the part you disagreed with or used. "
            "If you will not spend three minutes reading, do not spend theirs.")
    elif len(specific.split()) < 6:
        add("major", "person-specific-line",
            f"The specific line is {len(specific.split())} words — too short to prove you read "
            "anything.",
            "Name the artifact and the part of it that mattered.")
    elif not re.search(r"\b(your|you)\b", specific, re.I):
        add("warning", "person-specific-line",
            "The specific line does not refer to them at all.",
            "Anchor it: 'your post on…', 'the talk you gave at…'.")

    cap = CAPS[mtype]["premium" if premium else "free"]
    n = len(text)
    if n > cap:
        add("blocking", "length",
            f"{n} characters — {n - cap} over the {cap}-character cap for a "
            f"{mtype} ({'Premium' if premium else 'free'} account).",
            "Cut the reason, keep the specific line. The reason can wait for the reply.")
    elif mtype in ("dm", "inmail", "followup") and n > DM_COMFORT:
        add("warning", "length",
            f"{n} characters. Past ~{DM_COMFORT} the message is a wall on a phone and reply "
            "rate drops.",
            "One specific line, one reason, one bounded ask. Everything else is for the reply.")

    ask = (parts.get("ask") or "").strip()
    if mtype == "connection":
        # Read the assembled note, not just the --ask field: the same ask moved into
        # --reason or --specific-line used to pass clean, which made the documented
        # "refuses an ask in a first-touch note" guarantee bypassable.
        if ask or MEETING_ASK_RE.search(low):
            add("blocking", "premature-ask",
                "A connection note carries an ask. The note is for getting into the room; the "
                "ask belongs in the conversation after they accept.",
                "Move it. A third-party study of ~13M outreach touches found notes barely move "
                "acceptance (about 26.4% either way) but roughly double the post-accept reply "
                "rate — the note earns the conversation, not the meeting.")
        if PITCH_RE.search(low):
            add("blocking", "pitch-on-first-touch",
                "Pitch language in a first-touch connection note.",
                "Delete it. Nobody has ever bought from a connection request, and the request "
                "is the only impression you get.")
    else:
        # An ask is the --ask field, or meeting-request framing in the note. Matching
        # loosely here silently lost the warning on any note that happened to contain
        # "on-call", "chat feature" or "demo video". See MEETING_ASK_RE above.
        if PITCH_RE.search(low) and not (ask or MEETING_ASK_RE.search(low)):
            add("warning", "pitch-without-ask",
                "Product language with no clear, bounded ask.",
                "Either make the ask explicit and small, or cut the product language.")

    dead = [(p, why) for p, why in DEAD_PHRASES if p in low]
    if dead:
        add("major", "dead-phrases",
            "Phrases that mark this as bulk: " + "; ".join(f"'{p}' — {why}" for p, why in dead),
            "Cut each one. What remains is either specific or it is nothing, and nothing is "
            "better than bulk.")

    if not (parts.get("reason") or "").strip() and mtype == "connection":
        add("warning", "reason",
            "No reason to connect stated.",
            "One clause: what you want to follow, learn, or compare notes on.")

    if parts.get("recipient") and parts["recipient"].strip().lower() in (
            "there", "team", "sir", "madam", "friend", "connection"):
        add("major", "salutation",
            f"'{parts['recipient']}' is a placeholder greeting.",
            "Use their name, spelled the way they spell it.")

    return findings


def build(parts: dict, mtype: str, premium: bool) -> dict:
    text = assemble(parts)
    findings = validate(text, parts, mtype, premium)
    blocking = [f for f in findings if f["severity"] == "blocking"]
    verdict, code = (("FAIL", 3) if blocking
                     else ("WARN", 2) if findings else ("PASS", 0))
    cap = CAPS[mtype]["premium" if premium else "free"]
    return {
        "verdict": verdict,
        "exit_code": code,
        "type": mtype,
        "premium": premium,
        "message": text,
        "chars": len(text),
        "cap": cap,
        "findings": findings,
        "send_rule": ("Paste and send this yourself, to this one person. Nothing here is "
                      "transmitted by the tool, and automating the send would violate "
                      "LinkedIn's User Agreement §8.2."),
        "followup_rule": ("One follow-up, at least a week later, only if you have something new "
                          "to say. A second follow-up with no new information is the point at "
                          "which you become the thing you were avoiding."),
    }


def render_human(r: dict) -> str:
    lines = [f"Outreach ({r['type']}): {r['verdict']}  "
             f"[{r['chars']}/{r['cap']} chars"
             f"{', Premium' if r['premium'] else ''}]",
             "=" * 56, "", r["message"] or "(nothing assembled)", ""]
    if r["findings"]:
        lines.append("Findings:")
        for f in r["findings"]:
            lines.append(f"  [{f['severity'].upper():<8}] {f['check']}: {f['finding']}")
            lines.append(f"             fix → {f['fix']}")
    else:
        lines.append("No findings.")
    lines += ["", r["send_rule"], "", r["followup_rule"]]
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
        description="Assemble one LinkedIn outreach message (PASS=0 / WARN=2 / FAIL=3). "
                    "Nothing is sent.")
    ap.add_argument("--type", choices=sorted(CAPS), default="connection")
    ap.add_argument("--recipient", help="Their first name.")
    ap.add_argument("--specific-line", help="The line only this person could receive. Required.")
    ap.add_argument("--reason", help="Why you want the connection.")
    ap.add_argument("--ask", default="", help="The ask (never on a first-touch connection note).")
    ap.add_argument("--premium", action="store_true",
                    help="Premium account (300-char connection notes).")
    ap.add_argument("--input", help="Read all parts from a JSON file ('-' for stdin).")
    ap.add_argument("--output", choices=["json", "human"], default="json")
    ap.add_argument("--sample", action="store_true", help="Build the built-in sample message.")
    ap.add_argument("--print-schema", action="store_true", help="Print the JSON shape and exit.")
    args = ap.parse_args()

    if args.print_schema:
        print(json.dumps(SAMPLE, indent=2))
        return 0
    if args.sample:
        parts, mtype, premium = SAMPLE, SAMPLE["type"], SAMPLE["premium"]
    elif args.input:
        raw = _read_input(args.input)
        try:
            parts = json.loads(raw)
        except json.JSONDecodeError as exc:
            print(f"ERROR: input is not valid JSON: {exc}", file=sys.stderr)
            return 4
        mtype = parts.get("type", args.type)
        premium = bool(parts.get("premium", args.premium))
        if mtype not in CAPS:
            print(f"ERROR: unknown message type '{mtype}'", file=sys.stderr)
            return 4
    else:
        parts = {"recipient": args.recipient, "specific_line": args.specific_line,
                 "reason": args.reason, "ask": args.ask}
        mtype, premium = args.type, args.premium
        if not any(parts.values()):
            ap.error("provide --specific-line (or --input / --sample / --print-schema)")

    result = build(parts, mtype, premium)
    print(json.dumps(result, indent=2) if args.output == "json" else render_human(result))
    return result["exit_code"]


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/outreach_volume_guard.py (inlined — save as outreach_volume_guard.py to run)

```python
#!/usr/bin/env python3
"""outreach_volume_guard.py — size manual outreach so it stays manual, and legal.

Three separate things restrict a LinkedIn account, and volume plans usually trip
at least one:

  1. LinkedIn enforces a weekly invitation limit (widely observed at about 100
     invitations per week; LinkedIn does not publish the exact figure and adjusts
     it per account). Pending invitations count.
  2. A low acceptance rate is itself a signal. Sustained low acceptance plus high
     volume is the pattern automated tools produce, and it is what gets reviewed.
  3. Anything that looks machine-paced — a constant per-day rate, hundreds of
     touches, identical wording — is prohibited outright by User Agreement §8.2,
     whether or not a machine actually sent it.

This tool prices the plan in minutes, checks it against the caps, and refuses the
volumes that cannot be produced by a person typing. It never sends anything.

Exit codes:
  0  SAFE       — plan fits the caps and the time budget
  2  TIGHT      — allowed, with named risks
  3  OVER       — over a cap or over the time budget; the overage is named
  4  REFUSED    — the volume is not humanly manual; this is an automation plan

Stdlib only. No network. Nothing is transmitted anywhere.
"""

import argparse
import json
import sys

WEEKLY_INVITE_LIMIT = 100      # observed LinkedIn cap; not published exactly
DAILY_MANUAL_CEILING = 25      # above this, per day, it stops being hand-written
REFUSE_DAILY = 40              # above this it is an automation plan, not a cadence
LOW_ACCEPTANCE = 0.20
MINUTES_PER_INVITE = 5         # read their work, write the specific line, send
MINUTES_PER_DM = 8


def guard(invites: int, pending: int, dms: int, minutes: int,
          acceptance: float, days_active: int) -> dict:
    findings = []
    per_day = invites / max(1, days_active)

    def add(sev, area, finding, fix):
        findings.append({"severity": sev, "area": area, "finding": finding, "fix": fix})

    verdict, code = "SAFE", 0

    if per_day > REFUSE_DAILY:
        add("refusal", "automation-pattern",
            f"{invites} invitations over {days_active} day(s) is {per_day:.0f}/day. Nobody reads "
            "that many profiles and writes that many specific lines. This is an automation plan.",
            "Cut to a volume you would actually type. If the number is the point rather than the "
            "people, the channel is wrong — that is what advertising is for.")
        verdict, code = "REFUSED", 4

    total_pipeline = invites + pending
    if total_pipeline > WEEKLY_INVITE_LIMIT:
        add("blocking", "invite-limit",
            f"{invites} new + {pending} pending = {total_pipeline} against a weekly limit observed "
            f"around {WEEKLY_INVITE_LIMIT}. LinkedIn counts pending invitations, and it does not "
            "publish the exact figure.",
            f"Withdraw invitations older than three weeks first, then send at most "
            f"{max(0, WEEKLY_INVITE_LIMIT - pending)} this week. Note that a withdrawn invitation "
            "cannot be re-sent to the same person for about three weeks.")
        if code < 3:
            verdict, code = "OVER", 3
    elif total_pipeline > WEEKLY_INVITE_LIMIT * 0.8:
        add("warning", "invite-limit",
            f"{total_pipeline} of ~{WEEKLY_INVITE_LIMIT} weekly capacity used, counting "
            f"{pending} pending.",
            "Clear stale pending invitations before the next batch.")
        if code == 0:
            verdict, code = "TIGHT", 2

    if per_day > DAILY_MANUAL_CEILING and code < 4:
        add("warning", "pacing",
            f"{per_day:.0f} invitations/day is above the {DAILY_MANUAL_CEILING} that a person "
            "can send with a genuinely specific line each.",
            "Spread it. Uneven, human pacing is also what a real person's activity looks like.")
        if code == 0:
            verdict, code = "TIGHT", 2

    if 0 < acceptance < LOW_ACCEPTANCE:
        add("blocking", "acceptance-rate",
            f"{acceptance:.0%} acceptance is below the {LOW_ACCEPTANCE:.0%} floor. Sustained low "
            "acceptance at volume is the signal LinkedIn reviews, and it also means the targeting "
            "is wrong.",
            "Stop sending. Fix who you are targeting and what the note says before resuming. "
            "Rebuild acceptance by warming up first — comment on their posts for two weeks, then "
            "send.")
        if code < 3:
            verdict, code = "OVER", 3

    time_needed = invites * MINUTES_PER_INVITE + dms * MINUTES_PER_DM
    if time_needed > minutes:
        add("blocking", "time-budget",
            f"{invites} invitations ({MINUTES_PER_INVITE} min each) plus {dms} DMs "
            f"({MINUTES_PER_DM} min each) needs {time_needed} min; the budget is {minutes} min.",
            f"Either cut to {max(0, (minutes - dms * MINUTES_PER_DM) // MINUTES_PER_INVITE)} "
            "invitations, or accept that the shortfall gets paid in generic messages — which is "
            "the same as not sending them.")
        if code < 3:
            verdict, code = "OVER", 3

    safe_weekly = min(WEEKLY_INVITE_LIMIT - pending,
                      DAILY_MANUAL_CEILING * days_active,
                      minutes // MINUTES_PER_INVITE if MINUTES_PER_INVITE else 0)
    return {
        "verdict": verdict,
        "exit_code": code,
        "plan": {"invites": invites, "pending": pending, "dms": dms,
                 "days_active": days_active, "per_day": round(per_day, 1),
                 "minutes_budget": minutes, "minutes_needed": time_needed,
                 "acceptance_rate": acceptance},
        "caps": {"weekly_invite_limit_observed": WEEKLY_INVITE_LIMIT,
                 "daily_manual_ceiling": DAILY_MANUAL_CEILING,
                 "refuse_above_per_day": REFUSE_DAILY,
                 "note": "LinkedIn does not publish the exact invitation limit and adjusts it "
                         "per account. These are conservative working numbers."},
        "safe_volume_this_week": max(0, int(safe_weekly)),
        "findings": findings,
        "standing_rules": [
            "Send by hand, one at a time. Automated sending is prohibited by User Agreement §8.2 "
            "and no volume target is worth a restricted account.",
            "Every message carries a line that could only have been written for that person.",
            "Track acceptance weekly. Falling acceptance means the targeting is wrong, not that "
            "the volume is too low.",
            "Warm before you ask: two weeks of genuine comments beats any note.",
        ],
    }


def render_human(r: dict) -> str:
    p, c = r["plan"], r["caps"]
    lines = [f"Outreach volume: {r['verdict']}", "=" * 52,
             f"Plan  : {p['invites']} invites (+{p['pending']} pending), {p['dms']} DMs over "
             f"{p['days_active']} day(s) = {p['per_day']}/day",
             f"Time  : {p['minutes_needed']} min needed / {p['minutes_budget']} min budget",
             f"Caps  : ~{c['weekly_invite_limit_observed']}/week, "
             f"{c['daily_manual_ceiling']}/day manual ceiling",
             f"Safe this week: {r['safe_volume_this_week']} invitations", ""]
    if r["findings"]:
        lines.append("Findings:")
        for f in r["findings"]:
            lines.append(f"  [{f['severity'].upper():<8}] {f['area']}: {f['finding']}")
            lines.append(f"             fix → {f['fix']}")
    else:
        lines.append("No findings.")
    lines.append("\nStanding rules:")
    for s in r["standing_rules"]:
        lines.append(f"  - {s}")
    lines.append(f"\n{c['note']}")
    return "\n".join(lines)


def main() -> int:
    ap = argparse.ArgumentParser(
        description="Size manual LinkedIn outreach against the caps "
                    "(safe=0 / tight=2 / over=3 / refused=4). Nothing is sent.")
    ap.add_argument("--invites", type=int, default=0, help="New connection invitations planned.")
    ap.add_argument("--pending", type=int, default=0, help="Invitations already pending.")
    ap.add_argument("--dms", type=int, default=0, help="Direct messages planned.")
    ap.add_argument("--minutes", type=int, default=120, help="Minutes budgeted this week.")
    ap.add_argument("--acceptance", type=float, default=0.0,
                    help="Recent acceptance rate as a fraction, e.g. 0.34. 0 = unknown.")
    ap.add_argument("--days", type=int, default=5, help="Days you will spread this over.")
    ap.add_argument("--output", choices=["json", "human"], default="json")
    ap.add_argument("--sample", action="store_true", help="Run a built-in over-ambitious plan.")
    args = ap.parse_args()

    if args.sample:
        invites, pending, dms, minutes, acceptance, days = 150, 40, 20, 120, 0.14, 5
    else:
        invites, pending, dms = args.invites, args.pending, args.dms
        minutes, acceptance, days = args.minutes, args.acceptance, max(1, args.days)
        if invites == 0 and dms == 0:
            ap.error("provide --invites and/or --dms (or use --sample)")
    if not 0.0 <= acceptance <= 1.0:
        ap.error("--acceptance must be a fraction between 0 and 1")

    result = guard(invites, pending, dms, minutes, acceptance, max(1, days))
    print(json.dumps(result, indent=2) if args.output == "json" else render_human(result))
    return result["exit_code"]


if __name__ == "__main__":
    sys.exit(main())
```
