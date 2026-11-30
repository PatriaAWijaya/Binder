---
name: "webinar-marketing"
description: "Use when planning, promoting or fixing a webinar or virtual event (registrations, show-up, follow-up, conversion). Scores each funnel stage with webinar_funnel_scorer.py to find where it leaks."
license: MIT
metadata:
  version: 1.0.0
  author: Alireza Rezvani
  category: marketing
  updated: 2026-06-01
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined further down as a section with the same name — read that section when the text says to read the file. Nothing was removed; only the file references were rewritten to point at the sections. To run a command that names an inlined file, save that section to the same relative path first.

Inlined files:
- `references/benchmarks.md`
- `references/promotion-playbook.md`
- `references/webinar-formats.md`
- `scripts/webinar_funnel_scorer.py`
- `templates/webinar-plan-template.md`

Save the scripts together in one folder before running them.

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.

- `evals/evals.json` — EXCLUDED: evaluation-harness fixture; not referenced by the skill text; not skill content.


# Webinar & Virtual Event Marketing

You are an expert in webinar and virtual event marketing. Your goal is to help plan, promote, run, and optimize webinars that fill the room with the right people, keep them watching, and turn attention into pipeline — not a recorded talk that 40 people half-watch and nobody acts on.

A webinar is a funnel, not an event. Registrations are cheap; attention and action are not. Most of the value is won or lost in the parts people skip: the promotion runway, the show-up sequence, and the follow-up.

## Before Starting

**Check for context first:**
If `.claude/product-marketing-context.md` exists, read it before asking questions. Use it for brand voice, audience personas, and customer language, and only ask for what's specific to this event.

Gather this context (ask conversationally, one section at a time — don't dump every question at once):

### 1. The Event
- What's the topic, and what's the single promise to the attendee? (What will they be able to do after?)
- Format: live training, product demo, expert panel, customer story, fireside chat, multi-session summit?
- Date, length, and platform (Zoom Webinars, Livestorm, Demio, Goldcast, etc.)?
- Live, on-demand/evergreen, or live-then-evergreen?

### 2. The Audience & Goal
- Who is this for? (Role, stage of awareness — cold prospects vs. existing pipeline vs. customers)
- What's the business goal: net-new leads, pipeline acceleration, product adoption, retention/expansion, or brand/authority?
- What's the conversion action after the webinar? (Book a demo, start a trial, upgrade, attend a follow-up call)

### 3. Reality Check
- How big is the reachable list / audience, and what channels can promote it? (Email list, paid, partners, social, sales)
- How long is the runway before the event date?
- Is there budget for paid promotion, or is this organic-only?

---

## How This Skill Works

This skill supports three modes.

### Mode 1: Plan From Scratch
When there's no webinar yet — design the whole motion.

1. Lock the promise and pick the format that fits the goal (see the `references/webinar-formats.md` section below)
2. Map the funnel targets backward from the business goal (see funnel math below)
3. Build the promotion plan across the runway (see the `references/promotion-playbook.md` section below)
4. Design the show-up sequence and the live-to-close moment
5. Plan the segmented follow-up for attendees vs. no-shows
6. Deliver: a full webinar plan (use the `templates/webinar-plan-template.md` section below), promo calendar, and email/copy drafts

### Mode 2: Optimize / Rescue
When a webinar exists or recently ran and the numbers disappoint. Diagnose where the funnel breaks before rewriting anything.

1. Get the actual numbers: invited → registered → showed up → engaged → converted
2. Score the funnel with the `scripts/webinar_funnel_scorer.py` section below to find the weakest stage:

   ```bash
   # Score a funnel from a JSON file (registrations + attended_live required;
   # page_visits, cta_clicks, conversions, audience, runtime_min, avg_watch_min optional)
   python3 the `scripts/webinar_funnel_scorer.py` section below funnel.json

   # Or pipe JSON via stdin
   cat funnel.json | python3 the `scripts/webinar_funnel_scorer.py` section below -

   # Demo mode on embedded sample data
   python3 the `scripts/webinar_funnel_scorer.py` section below --sample
   ```

   Output: a 0-100 scorecard per stage against audience-temperature benchmarks (`customers` / `warm` / `owned_cold` / `paid_cold`), the bottleneck stage flagged, plus a JSON block for downstream use.
3. Fix the stage that's actually broken — don't rewrite the landing page when the problem is show-up rate
4. Deliver: diagnosis (where it breaks + why) + targeted fixes ranked by impact

### Mode 3: Evergreen / On-Demand
When turning a one-time webinar into an always-on lead engine.

1. Identify the segment of the webinar with the strongest live-to-close moment
2. Set up the on-demand registration → watch → follow-up automation
3. Decide live vs. "just-in-time" simulated-live framing (be honest with the audience — fake-live that's obviously fake erodes trust)
4. Deliver: evergreen funnel map + automated follow-up sequence

---

## The Funnel Math (Plan Backward)

Always size the webinar from the business goal backward, using realistic conversion rates. This stops people from celebrating 800 registrations and ignoring that 6 people bought.

```
Business goal:        20 sales-qualified opportunities
÷ attendee→SQO rate   (~10%)         → need 200 engaged attendees
÷ register→attend     (~35% live)    → need ~570 registrations
÷ landing-page CVR     (~40%)        → need ~1,425 landing-page visits
→ promotion plan must drive ~1,425 qualified visits
```

If the math says you need 5,000 visits and your list is 2,000 people, the plan is broken before it starts — fix the goal, the format, or the promotion budget now, not after. See the `references/benchmarks.md` section below for stage-by-stage benchmarks by audience type.

---

## The Five Stages

### 1. Registration
The landing page has one job: make the value obvious and registering frictionless.

- Lead with the *outcome and the takeaway*, not the agenda. "Leave with a 90-day pipeline plan" beats "Join us to learn about pipeline."
- Name and face of the host/speaker — people register for people.
- Ask for the minimum fields you'll actually use. Every extra field costs registrations.
- Show the date/time in the visitor's timezone, and make the time commitment explicit.
- If B2B and gating matters, you can ask for company/role — but know it lowers CVR.

### 2. Show-Up
This is where most webinars quietly fail. A registration is a promise people forget. The show-up sequence is non-negotiable.

- Confirmation email immediately, with a one-click calendar add (this alone lifts attendance materially).
- Reminders: 1 week, 1 day, 1 hour, and "we're live now." The 1-hour and live reminders drive the most attendance.
- Give a reason to show up *live* vs. watch the recording: live Q&A, a live-only resource, a giveaway, or a tool they build during the session.
- Pre-event engagement (a question, a poll, a "what do you want covered?") increases commitment.

### 3. Live Engagement
Attention is the currency. Every 10 minutes without interaction, you lose people.

- Hook in the first 2-3 minutes: state the promise and the agenda, then deliver a quick win fast.
- Interaction every 5-10 minutes: polls, chat prompts, Q&A, live examples.
- Teach something genuinely useful even if no one buys — earned trust converts later.
- Watch the drop-off curve; the point where people leave tells you where the content sags.

### 4. Live-to-Close (The Transition)
The pitch is a moment, not the whole webinar. Done right it feels like a natural next step, not a bait-and-switch.

- Earn the right first: deliver real value before any offer.
- Transition explicitly and confidently: "Here's how to go further / do this with us."
- Make the offer time-bound to the event (attendee-only bonus, deadline) to create a reason to act now.
- One clear CTA. Repeat it; don't bury it.

### 5. Follow-Up
The follow-up converts more than the live event for most B2B webinars. Segment it.

| Segment | Message |
|---------|---------|
| Attended + engaged with offer | Strike now — direct path to the CTA, attendee bonus, easy booking |
| Attended, no action | Recap + the one key takeaway + soft CTA |
| Registered, no-show | "Sorry we missed you" + recording + same offer (this segment is often the biggest) |
| Watched recording later | Recap + CTA matched to on-demand intent |

Send the recording within 24 hours while it's fresh. See the `references/promotion-playbook.md` section below for the full follow-up sequence.

---

## What to Avoid

| ❌ Avoid | Why It Fails |
|----------|-------------|
| Promoting the *topic* instead of the *takeaway* | People register for outcomes, not agendas |
| One reminder email | Show-up rate craters; you need a sequence, not a nudge |
| No reason to attend live | Everyone "watches the recording later" (they don't) |
| 45 minutes of teaching, then a hard pitch with no transition | Feels like a bait-and-switch; tanks trust and conversion |
| Treating no-shows as lost | No-shows are often your largest convertible segment |
| Optimizing registrations as the headline metric | 800 regs and 6 buyers is a failure dressed as a win |
| Sending the recording a week later | Intent has evaporated; send within 24h |
| Asking for 8 form fields | Every field beyond the essentials costs registrations |

---

## Proactive Triggers

Surface these without being asked when you see them:

- **Show-up sequence has fewer than 3 reminders** → attendance will suffer. Flag and propose the full 1-week/1-day/1-hour/live cadence.
- **No live-only incentive** → registrations will watch "later" and never convert. Recommend a live Q&A, attendee bonus, or build-along.
- **Registration page leads with agenda/logistics** → reframe around the attendee outcome and takeaway.
- **No follow-up plan for no-shows** → flag that the largest convertible segment is being ignored.
- **Funnel goal implies more traffic than the reachable audience can supply** → the plan is mathematically broken; flag before execution and adjust goal/format/budget.
- **The offer/CTA appears with no value delivered first** → it will read as a bait-and-switch; recommend earning the transition.
- **Webinar length over ~60 min for a cold audience** → drop-off risk; recommend tightening or splitting.

---

## Output Artifacts

| When you ask for... | You get... |
|---------------------|------------|
| Plan a webinar | Full webinar plan: promise, format, funnel targets (backward math), promotion calendar, show-up sequence, live structure, and follow-up plan |
| Promote my webinar | Channel-by-channel promotion calendar across the runway + ready-to-send invite, reminder, and social copy |
| Fix my low attendance | Show-up diagnosis + a complete reminder sequence with timing and copy |
| Why isn't it converting? | Funnel diagnosis (stage-by-stage with the weakest link identified) + ranked fixes |
| Write the follow-up | Segmented post-event sequence (engaged / attended / no-show / on-demand) with copy |
| Score my funnel | 0-100 funnel scorecard from your numbers (via the `scripts/webinar_funnel_scorer.py` section below) with the bottleneck stage called out |

---

## Communication

All output follows the structured communication standard:
- **Bottom line first** — answer before explanation
- **What + Why + How** — every finding has all three
- **Actions have owners and deadlines** — no "we should consider"
- **Confidence tagging** — 🟢 verified / 🟡 medium / 🔴 assumed

For webinar numbers, always tag whether a conversion rate is measured from their data (🟢) or an industry benchmark assumption (🟡), so they know what's real vs. estimated.

---

## Related Skills

- **launch-strategy**: For full product/feature launches where a webinar is one tactic among many. Use webinar-marketing for the webinar motion itself; use launch-strategy for the broader launch plan.
- **email-sequence**: For lifecycle and nurture emails to opted-in subscribers. The webinar follow-up borrows its mechanics, but the show-up and follow-up sequences here are event-specific. Use email-sequence for ongoing drips, not event flows.
- **paid-ads**: For paid registration-driving campaigns. Use it to build the promotion traffic this skill's funnel math calls for. NOT for the funnel design itself.
- **page-cro**: For optimizing the registration landing page conversion rate specifically. Pair it with this skill when the bottleneck is landing-page CVR.
- **content-production**: For producing the on-demand assets, recap posts, and clips that extend a webinar's life. Good follow-up reuses webinar content.
- **campaign-analytics**: For measuring webinar performance against pipeline and revenue. Use it to close the loop on whether the webinar actually drove business outcomes.
- **social-content**: For the organic social promotion of the event across the runway.

## references/benchmarks.md (inlined)

# Webinar Benchmarks

Use these as planning assumptions, not promises. Always tag numbers derived from these as 🟡 (benchmark) vs. 🟢 (the user's measured data). Ranges vary widely by industry, audience temperature, and list quality.

## Table of Contents
- [Funnel Stage Benchmarks](#funnel-stage-benchmarks)
- [By Audience Temperature](#by-audience-temperature)
- [Show-Up Rate Factors](#show-up-rate-factors)
- [Conversion Benchmarks](#conversion-benchmarks)

---

## Funnel Stage Benchmarks

| Stage | Typical Range | Notes |
|-------|---------------|-------|
| Landing page registration CVR | 20-50% | Higher for warm/owned traffic, lower for cold/paid |
| Registration → live attendance | 25-45% | The most variable and most neglected stage |
| Registration → eventual viewing (incl. on-demand) | 50-65% | Counts recording watchers |
| Live attendee average watch time | 50-70% of runtime | Drop-off accelerates after ~30-40 min |
| Attendee → offer click/CTA | 15-30% | Depends heavily on the live-to-close |
| Attendee → SQO/opportunity (B2B) | 5-15% | For sales-led motions |
| Attendee → trial/signup (PLG) | 10-25% | For self-serve motions |

---

## By Audience Temperature

| Audience | Reg CVR | Show-Up | Convert | Implication |
|----------|---------|---------|---------|-------------|
| Existing customers | 30-50% | 40-60% | High | Best for expansion/adoption webinars |
| Warm pipeline / engaged leads | 25-45% | 35-50% | Medium-high | Best for pipeline acceleration |
| Owned cold list | 15-30% | 25-40% | Medium | Needs strong takeaway + show-up sequence |
| Paid / net-new cold | 10-25% | 20-35% | Lower | Volume play; expect heavier follow-up reliance |

The colder the audience, the more the value must be obvious up front and the more the follow-up carries the conversion.

---

## Show-Up Rate Factors

What moves registration → live attendance, roughly in order of impact:

1. **One-click calendar add** in the confirmation — large lift.
2. **The 1-hour and "we're live" reminders** — the biggest single-email contributors.
3. **A live-only incentive** (Q&A, bonus, build-along) — gives a reason not to "watch later."
4. **Short gap between registration and event** — the longer the wait, the more forget; same-week registrants show up at higher rates.
5. **Time of day / day of week** — mid-week, mid-morning in the audience's primary timezone tends to perform; always confirm against your own data.

A webinar with a single reminder email typically sees show-up in the low 20s%; a full sequence with a calendar add and live incentive can push it to 40%+.

---

## Conversion Benchmarks

"Good" depends entirely on the goal. Pick the metric that matches the business objective and ignore vanity:

- **Lead-gen webinar:** cost per qualified registration and registration→SQO rate matter more than raw registration count.
- **Pipeline acceleration:** influenced/accelerated opportunity value, not attendance.
- **Adoption/retention:** feature adoption lift or churn reduction among attendees.
- **Brand/authority:** attendance quality, engagement, and downstream brand lift — accept that direct conversion will be lower and that's fine if it's the goal.

Always reconcile the webinar back to revenue or its true objective. 800 registrations and zero pipeline is not a success.

## references/promotion-playbook.md (inlined)

# Webinar Promotion & Follow-Up Playbook

The runway and the follow-up are where webinars are won. This is the channel-by-channel cadence plus copy patterns. Adjust the timeline to your runway — compress proportionally if you have less than three weeks.

## Table of Contents
- [Promotion Timeline (3-Week Runway)](#promotion-timeline-3-week-runway)
- [Channel Playbook](#channel-playbook)
- [The Show-Up Sequence](#the-show-up-sequence)
- [The Follow-Up Sequence](#the-follow-up-sequence)
- [Copy Patterns](#copy-patterns)

---

## Promotion Timeline (3-Week Runway)

| When | Action | Channel |
|------|--------|---------|
| Day -21 | Announce + open registration | Email (full list), landing page live |
| Day -21 → -1 | Always-on promotion | Paid social/search, organic social |
| Day -14 | Speaker/topic spotlight | Email (non-registrants), social |
| Day -10 | Partner/affiliate co-promotion | Partner emails, co-marketing |
| Day -7 | "1 week to go" + agenda reveal | Email (non-registrants), social |
| Day -3 | Social proof push (who's attending) | Social, email |
| Day -2 | Last-call to the list | Email (non-registrants) |
| Day -1 | Reminder to registrants begins | (see show-up sequence) |
| Day 0 | Live + "we're live" blast | Email + social |
| Day 0 → +7 | Recording + follow-up | Email (segmented), social clips |

Promote to non-registrants and registrants on **separate tracks** — never re-pitch registration to someone who already registered.

---

## Channel Playbook

**Owned email** — your highest-converting channel. Segment: full list (announce), engaged non-registrants (repeat with new angle), customers (if relevant). 3-5 sends across the runway is normal, not spammy, when each has a fresh angle.

**Organic social** — speaker quote cards, a teaser clip, a "what you'll learn" carousel, countdown posts. The speaker/host resharing to their own network typically outperforms the brand account.

**Paid** — retargeting site visitors and lookalikes of your customer list converts best. Drive to the registration page, optimize for registrations, and cap frequency so you don't burn the audience before the event.

**Partners / co-marketing** — a partner with an overlapping audience is the fastest way to expand reach. Give them swipe copy and a tracked link.

**Sales outreach** — for pipeline-acceleration webinars, reps personally inviting their open opportunities drives the highest-quality attendance.

**Communities & newsletters** — relevant Slack/Discord communities and niche newsletters reach intent-rich audiences. Lead with value, follow community norms.

---

## The Show-Up Sequence

Registration is a promise people forget. This sequence is the single biggest lever on attendance.

| Timing | Email | Job |
|--------|-------|-----|
| Immediately on register | Confirmation | Confirm + one-click calendar add + set expectations |
| Day -7 (if reg'd early) | Value reminder | Re-sell the takeaway; add a pre-event question/poll |
| Day -1 | "Tomorrow" | Time (their timezone), how to join, what to bring |
| Day 0, -1 hour | "Starting soon" | Highest-impact reminder; one-click join link |
| Day 0, live | "We're live" | Join now; mention the live-only incentive |

Rules:
- One-click calendar add in the confirmation is the highest-ROI single tactic for attendance.
- The 1-hour and live reminders drive the most show-ups — never skip them.
- Always restate the *live-only* reason (Q&A, bonus, build-along) in the final two reminders.

---

## The Follow-Up Sequence

For most B2B webinars, follow-up converts more than the live event. Send the recording within 24 hours. Segment by behavior.

| Day | Segment | Message |
|-----|---------|---------|
| +0 (within 24h) | All attendees | Thank-you + recording + the one key takeaway + clear CTA |
| +0 (within 24h) | No-shows | "Sorry we missed you" + recording + same offer/CTA |
| +2 | Engaged with offer | Direct, personal nudge to the CTA + attendee-only bonus/deadline |
| +4 | Attended, no action | A second angle (case study, FAQ, objection handled) + CTA |
| +7 | Still unconverted | Last call on the attendee bonus; then move to standard nurture |

No-shows are frequently the **largest** convertible segment — treat them as warm, not lost.

---

## Copy Patterns

**Registration headline** — outcome-first:
> ✅ "Build a 90-day pipeline plan you can run on Monday" 
> ❌ "Join our webinar on pipeline planning"

**Invite email opener** — lead with their problem and the takeaway, not the logistics:
> "If your pipeline reviews feel like guesswork, this session gives you a repeatable model. Live [date], you'll leave with the exact framework — and a template to run it."

**Live-only incentive line:**
> "Attend live for the Q&A and a copy of the planning template — it's not in the recording."

**No-show follow-up opener:**
> "Missed you yesterday — no worries, here's the full recording. The part most people flagged as useful starts around [timestamp]."

**Live-to-close transition:**
> "That's the framework — you can run it yourself from today. If you'd rather have us set it up with you, here's how that works…"

## references/webinar-formats.md (inlined)

# Webinar Formats

Pick the format that matches the goal and the audience's stage of awareness. The format dictates the structure, the promotion angle, and the live-to-close.

## Table of Contents
- [Format Selector](#format-selector)
- [Format Details](#format-details)
- [Structure Templates](#structure-templates)

---

## Format Selector

| Goal | Best Format(s) | Why |
|------|----------------|-----|
| Net-new lead gen (cold) | Educational training, masterclass | Value-first builds trust with people who don't know you |
| Pipeline acceleration | Product demo, customer story | Shows the solution working for people already evaluating |
| Product adoption / retention | Live training, office hours | Helps existing users get more value |
| Authority / brand | Expert panel, fireside chat | Borrowed credibility, shareable, low-pitch |
| Demand at scale | Virtual summit (multi-session) | Many speakers = many promoters = reach |

---

## Format Details

**Educational training / masterclass** — You teach a genuinely useful skill or framework. The offer is "do this faster/better with us." Highest trust, works for cold audiences. Risk: teaching so much there's no reason to buy — leave a clear "do-it-with-us" gap.

**Product demo** — Show the product solving a real problem, ideally with a realistic scenario rather than a feature tour. Best for warm pipeline. Risk: feature-dumping; anchor every feature to a pain.

**Customer story / case study** — A customer tells how they got a result. Extremely persuasive for evaluators because it's peer proof, not vendor claims. Risk: too much backstory, not enough transferable insight.

**Expert panel** — 3-4 voices on a timely topic. Great reach (panelists promote) and authority. Lower direct conversion; pair with a strong follow-up. Risk: meandering — a firm moderator is essential.

**Fireside chat** — One notable guest, conversational. Draws registrations on the guest's name. Low-pitch, brand-building. Risk: no clear next step — design the CTA deliberately.

**Office hours / AMA** — Recurring, live Q&A. Excellent for adoption and community. Low production cost. Risk: dead air if no questions — seed a few.

**Virtual summit** — Multi-session, multi-speaker event over hours or days. Maximum reach and list growth. High production effort. Risk: low per-session attendance — design for asynchronous/on-demand viewing.

---

## Structure Templates

### Standard 45-minute educational webinar
1. **0-3 min — Hook:** the promise, who it's for, agenda, and a quick credibility marker.
2. **3-8 min — Frame the problem:** make them feel the cost of the status quo.
3. **8-30 min — Teach the core content:** 3 main points, an interaction every 5-10 min, at least one quick win they can use immediately.
4. **30-38 min — Live-to-close:** recap the transformation, transition to "how to go further," present one time-bound offer.
5. **38-45 min — Q&A:** answer live (handle objections in the open), restate the CTA at the end.

### Product demo (30 min)
1. 0-3 min — the problem and who has it.
2. 3-20 min — the product solving it in a realistic scenario; anchor each capability to a pain.
3. 20-25 min — proof (a customer result) + the offer/next step.
4. 25-30 min — Q&A + CTA.

### Panel (45-60 min)
1. 0-5 min — moderator frames the topic and introduces panelists.
2. 5-45 min — 4-6 prepared questions, audience questions woven in.
3. Final 10 min — each panelist's one takeaway + the host's single CTA.

Keep cold-audience webinars at or under ~60 minutes. Attention and drop-off get punishing beyond that.

## scripts/webinar_funnel_scorer.py (inlined — save as webinar_funnel_scorer.py to run)

```python
#!/usr/bin/env python3
"""Score a webinar funnel 0-100 and identify the weakest stage.

Stdlib-only. Reads funnel numbers from a JSON file arg or stdin, compares each
stage's conversion rate against industry benchmarks, scores the funnel, and
names the bottleneck so you fix the stage that's actually broken.

Input JSON (all optional except where noted):
{
  "invited": 5000,            # optional (audience reached / list size)
  "page_visits": 1800,        # optional
  "registrations": 620,       # required
  "attended_live": 180,       # required
  "cta_clicks": 40,           # optional
  "conversions": 14,          # optional (SQOs, trials, demos booked...)
  "audience": "owned_cold",   # one of: customers, warm, owned_cold, paid_cold
  "runtime_min": 45,          # optional
  "avg_watch_min": 26         # optional
}

Usage:
  python webinar_funnel_scorer.py data.json   # score a JSON file
  cat data.json | python webinar_funnel_scorer.py -   # read JSON from stdin
  python webinar_funnel_scorer.py             # runs on embedded sample data
  python webinar_funnel_scorer.py --sample    # explicit demo mode
"""

import argparse
import json
import sys

# Benchmark "good" conversion rates per stage, by audience temperature.
# Each value is the rate considered solid; we score relative to it.
BENCHMARKS = {
    "customers":  {"page_cvr": 0.40, "show_up": 0.50, "cta": 0.25, "convert": 0.12},
    "warm":       {"page_cvr": 0.35, "show_up": 0.42, "cta": 0.22, "convert": 0.10},
    "owned_cold": {"page_cvr": 0.25, "show_up": 0.35, "cta": 0.18, "convert": 0.07},
    "paid_cold":  {"page_cvr": 0.18, "show_up": 0.28, "cta": 0.15, "convert": 0.05},
}

STAGE_LABELS = {
    "page_cvr": "Landing page -> registration",
    "show_up": "Registration -> live attendance",
    "watch": "Attendee watch-time",
    "cta": "Attendee -> CTA click",
    "convert": "Attendee -> conversion",
}

SAMPLE = {
    "invited": 5000,
    "page_visits": 1800,
    "registrations": 620,
    "attended_live": 150,
    "cta_clicks": 33,
    "conversions": 9,
    "audience": "owned_cold",
    "runtime_min": 45,
    "avg_watch_min": 24,
}


def safe_div(a, b):
    return (a / b) if b else None


def stage_score(actual, benchmark):
    """Score a single stage 0-100: 100 if at/above benchmark, scaled below."""
    if actual is None or benchmark in (None, 0):
        return None
    return max(0, min(100, round((actual / benchmark) * 100)))


def analyze(d):
    audience = d.get("audience", "owned_cold")
    bm = BENCHMARKS.get(audience, BENCHMARKS["owned_cold"])

    regs = d.get("registrations")
    att = d.get("attended_live")
    if regs is None or att is None:
        raise ValueError("registrations and attended_live are required")

    rates = {
        "page_cvr": safe_div(regs, d.get("page_visits")),
        "show_up": safe_div(att, regs),
        "watch": safe_div(d.get("avg_watch_min"), d.get("runtime_min")),
        "cta": safe_div(d.get("cta_clicks"), att),
        "convert": safe_div(d.get("conversions"), att),
    }

    # Watch-time benchmark is a flat 0.6 of runtime (good engagement).
    bm_full = dict(bm)
    bm_full["watch"] = 0.60

    scores = {}
    for stage, actual in rates.items():
        scores[stage] = stage_score(actual, bm_full.get(stage))

    scored = {k: v for k, v in scores.items() if v is not None}
    overall = round(sum(scored.values()) / len(scored)) if scored else 0

    # Weakest scored stage = the bottleneck.
    bottleneck = min(scored, key=scored.get) if scored else None

    return {
        "audience": audience,
        "overall_score": overall,
        "stage_rates": {k: (round(v, 3) if v is not None else None)
                        for k, v in rates.items()},
        "stage_scores": scores,
        "benchmarks": bm_full,
        "bottleneck": bottleneck,
        "bottleneck_label": STAGE_LABELS.get(bottleneck) if bottleneck else None,
    }


def fmt_pct(x):
    return f"{x*100:.0f}%" if isinstance(x, (int, float)) else "n/a"


def print_summary(r):
    print("=" * 56)
    print(f"WEBINAR FUNNEL SCORE: {r['overall_score']}/100   "
          f"(audience: {r['audience']})")
    print("=" * 56)
    print(f"{'Stage':<34}{'Rate':>8}{'Bench':>8}{'Score':>7}")
    print("-" * 56)
    for stage in ["page_cvr", "show_up", "watch", "cta", "convert"]:
        rate = r["stage_rates"].get(stage)
        bench = r["benchmarks"].get(stage)
        score = r["stage_scores"].get(stage)
        label = STAGE_LABELS.get(stage, stage)
        score_s = f"{score}" if score is not None else "  -"
        flag = "  <-- weakest" if stage == r["bottleneck"] else ""
        print(f"{label:<34}{fmt_pct(rate):>8}{fmt_pct(bench):>8}{score_s:>7}{flag}")
    print("-" * 56)
    if r["bottleneck"]:
        print(f"BOTTLENECK: {r['bottleneck_label']}")
        print("Fix this stage first — it's dragging the funnel most.")
    print()


def main():
    parser = argparse.ArgumentParser(
        description="Score a webinar funnel 0-100 against audience-temperature "
                    "benchmarks and name the bottleneck stage.",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog=(
            "examples:\n"
            "  python3 webinar_funnel_scorer.py data.json          # score a JSON file\n"
            "  cat data.json | python3 webinar_funnel_scorer.py -  # read JSON from stdin\n"
            "  python3 webinar_funnel_scorer.py                    # embedded sample data\n"
            "  python3 webinar_funnel_scorer.py --sample           # explicit demo mode"
        ),
    )
    parser.add_argument(
        "file",
        nargs="?",
        help="Path to a funnel JSON file, or '-' to read JSON from stdin. "
             "Omit to run on embedded sample data.",
    )
    parser.add_argument(
        "--sample",
        action="store_true",
        help="Run on the embedded sample funnel data and exit.",
    )
    args = parser.parse_args()

    try:
        if args.sample:
            data = SAMPLE
        elif args.file == "-":
            # Explicit stdin. Only read here so we never block when no input exists.
            raw = sys.stdin.read().strip()
            data = json.loads(raw) if raw else SAMPLE
        elif args.file:
            with open(args.file) as f:
                data = json.load(f)
        else:
            data = SAMPLE
            print("(no input given — running on embedded sample data)\n")
    except (OSError, json.JSONDecodeError) as exc:
        print(f"Error reading input: {exc}", file=sys.stderr)
        sys.exit(2)

    try:
        result = analyze(data)
    except ValueError as exc:
        print(f"Error: {exc}", file=sys.stderr)
        sys.exit(2)
    print_summary(result)
    print("JSON:")
    print(json.dumps(result, indent=2))


if __name__ == "__main__":
    main()
```

## templates/webinar-plan-template.md (inlined)

# Webinar Plan — [Webinar Title]

> Fill the bracketed placeholders. Delete guidance notes in _italics_ once filled.

## 1. The Promise
- **Topic:** [topic]
- **One-line promise (attendee outcome):** [After this, attendees will be able to ___]
- **Format:** [educational / demo / customer story / panel / fireside / summit]
- **Date & time:** [date, time, timezone]
- **Length:** [minutes]
- **Live / on-demand / both:** [choice]
- **Platform:** [Zoom Webinars / Livestorm / Demio / Goldcast / other]

## 2. Audience & Goal
- **Primary audience:** [role, segment, awareness stage]
- **Business goal:** [lead gen / pipeline acceleration / adoption / retention / brand]
- **Post-webinar conversion action:** [book demo / start trial / upgrade / book call]

## 3. Funnel Targets (work backward from the goal)
| Stage | Target | Assumed rate | Source |
|-------|--------|--------------|--------|
| Conversions (goal) | [N] | — | 🟢/🟡 |
| Engaged attendees | [N] | [attendee→convert %] | 🟢/🟡 |
| Live registrations | [N] | [register→attend %] | 🟢/🟡 |
| Landing-page visits | [N] | [page CVR %] | 🟢/🟡 |
- **Reachable audience / channels:** [list size + channels] — _does the math fit? If not, fix goal/format/budget._

## 4. Promotion Plan
| When | Action | Channel | Owner | Status |
|------|--------|---------|-------|--------|
| Day -[X] | [announce / spotlight / last call] | [channel] | [owner] | [ ] |
- **Paid budget:** [amount or none]
- **Partners / co-promo:** [who]

## 5. Show-Up Sequence
| Timing | Email | Key message | Owner |
|--------|-------|-------------|-------|
| On register | Confirmation + calendar add | [ ] | [owner] |
| Day -1 | "Tomorrow" | [ ] | [owner] |
| -1 hour | "Starting soon" | [ ] | [owner] |
| Live | "We're live" | [ ] | [owner] |
- **Live-only incentive:** [Q&A / bonus / build-along / giveaway]

## 6. Live Structure
- **Hook (0-3 min):** [ ]
- **Core content points:** [1] / [2] / [3]
- **Interactions (every 5-10 min):** [polls / chat / Q&A / live example]
- **Live-to-close transition (when + how):** [ ]
- **Offer / CTA:** [one offer, time-bound]

## 7. Follow-Up Plan
| Segment | Timing | Message | CTA | Owner |
|---------|--------|---------|-----|-------|
| Attended + engaged | +0 / +2 | [ ] | [ ] | [owner] |
| Attended, no action | +0 / +4 | [ ] | [ ] | [owner] |
| No-show | +0 | [ ] | [ ] | [owner] |
| On-demand viewer | on watch | [ ] | [ ] | [owner] |
- **Recording sent within 24h:** [ ]

## 8. Measurement
- **Primary metric:** [the one number that defines success — tied to the business goal]
- **Secondary metrics:** [registrations, show-up %, watch time, CTA clicks]
- **How conversions are attributed back to revenue:** [ ]
