---
name: linkedin-profile
description: "Use when auditing or rewriting a LinkedIn profile (headline, About, experience, Featured). Scores the headline with headline_scorer.py, audits completeness with profile_completeness_auditor.py and drafts About with about_section_builder.py."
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
- `references/headline_and_positioning.md`
- `references/profile_architecture.md`
- `assets/example_profile.json`
- `assets/profile_worksheet.md`
- `scripts/about_section_builder.py`
- `scripts/headline_scorer.py`
- `scripts/profile_completeness_auditor.py`

Save the scripts together in one folder before running them.

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.



References to other skills (paths starting with `../` or naming another skill) are left as written; they resolve to that skill's own staged file in the catalog.


# LinkedIn Profile — audit, then rewrite the parts that pay

A profile is not a CV. A CV is read by someone who already decided to consider you; a
profile is read by someone deciding whether to. Three readers, in descending volume: the
**scanner** (three seconds, from your comment on someone else's post — sees photo and
headline only), the **evaluator** (forty seconds — headline, half the About, Featured), the
**decider** (minutes — everything). Almost all traffic is the scanner. Almost all conversion
is the decider.

## Workflow

**1. Audit before rewriting.** Ask them to describe their profile section by section, or
have them fill the `assets/profile_worksheet.md` section below, then:

```bash
python3 the `scripts/profile_completeness_auditor.py` section below --input profile.json --output human
```

Exit 0 STRONG / 2 INCOMPLETE / 3 WEAK. It ranks every gap by **points per hour** and prints
a first-hour plan — usually Featured, Open To, and skills, which cost minutes and recover
real points. Start there, not with the About section they wanted to agonise over.

**2. Headline next — it is the only string that travels.** It rides along with every comment,
search result, and invitation.

```bash
python3 the `scripts/headline_scorer.py` section below --headline "..." --output human
```

Five dimensions at 20 points: audience, outcome, proof, searchability, clarity. Exit 0 SHIP
(≥75) / 2 SHARPEN / 3 REWRITE. It also checks the 220-character cap and whether the first
~60 characters — the part that survives in search results and invitation previews — carry
anything.

Iterate here. Two or three passes is normal; the stop condition is exit 0, or the user
saying they would say it out loud to a peer.

**3. About section — write to the fold.** LinkedIn collapses it after roughly 265-300
characters. Collect the five parts from the user, then assemble:

```bash
python3 the `scripts/about_section_builder.py` section below --input about.json --output human
```

It refuses a fold that cuts mid-sentence, a fold carrying no audience and no proof, a
missing call to action, and anything over 2,600 characters.

**4. Experience, Featured, recommendations.** Rewrite duty lists as outcomes. Pin one
artifact a stranger could evaluate in sixty seconds. Ask for two specific recommendations by
naming the project and offering a first draft.

## Rules

- **Never invent a credential, a metric, or a role.** Every number on a profile is checkable
  by someone. If the proof does not exist, the claim is qualitative or it is absent.
- **First person.** A profile in third person reads as a press release someone else wrote.
- **The fold is the section.** Whatever sits above "…see more" is what most readers get.
- **Front-load the headline.** The strongest segment first; everything after is a bonus.
- **Do not fetch anything.** The user describes their own profile; nothing is scraped.

## Scripts

| Script | Role |
|---|---|
| the `scripts/headline_scorer.py` section below | Headline 0-100 on audience / outcome / proof / searchability / clarity, plus the 220-char cap and front-load check. |
| the `scripts/profile_completeness_auditor.py` section below | Whole profile 0-100 across 14 weighted checks; fixes ranked by points per hour with a first-hour plan. |
| the `scripts/about_section_builder.py` section below | Assembles the About section from named parts and refuses a broken fold, a missing CTA, or an over-length section. |

## References and assets

- the `references/profile_architecture.md` section below — what each section is for, and the three readers (7 sources)
- the `references/headline_and_positioning.md` section below — the 220 characters that follow you everywhere (7 sources)

- the `assets/profile_worksheet.md` section below — fillable section-by-section worksheet
- the `assets/example_profile.json` section below — input shape for the auditor

## Distinct from

- **`linkedin-strategy`** — what to post and how often. This is who you are before you post.
  If the audience answer is fuzzy, run `positioning_brief.py` there first; the headline
  falls out of a good brief in ten minutes.
- **`product-team/`, `c-level-advisor/`** — career and role strategy. This writes the profile,
  not the career plan.

---

**Version:** 1.0.0

## references/headline_and_positioning.md (inlined)

# Headline and Positioning — 220 characters that follow you everywhere

The headline is the only string on LinkedIn that travels with you. It rides along
with every comment you leave in someone else's thread, every search result you
appear in, and every connection request you send. A person may see your headline
forty times before they ever open your profile.

Most headlines are a job title. A job title is the one thing a reader could have
guessed.

---

## The constraint

| Limit | Value | Confidence |
|---|---|---|
| Hard character cap | 220 | 🟡 third-party documented, stable for years |
| Visible in search results / invitation previews | ~60-70 characters | 🟡 varies by surface and viewport |
| Visible next to a comment | Fewer still, and it truncates mid-word | 🟡 |

So the headline has a **front-loaded budget**: the first sixty characters do most
of the work, and everything after them is a bonus that some readers will see.
This is why "Senior Engineer | Ex-Google | Speaker | Mentor | Dog dad" fails —
the strongest segment is second and the weakest is where a reader's eye lands.

## The five things a headline has to do

`headline_scorer.py` scores these at 20 points each.

1. **Name the audience.** "for Series A SaaS founders", "for clinical data teams".
   A headline that could belong to anyone is addressed to no one.
2. **Name the outcome.** What changes because of you. "Cut onboarding from six
   weeks to four days" is an outcome. "Passionate about customer experience" is
   a mood.
3. **Carry one piece of proof.** A number, a prior company (`ex-Stripe`), a
   credential, a scale figure. One is enough and it has to be true.
4. **Stay searchable.** LinkedIn search matches headline text. An invented title
   ("Chief Clarity Officer") ranks for nothing. Keep at least one conventional
   role or skill term alongside the creative framing.
5. **Stay readable.** Three segments maximum. At most one emoji. No buzzword
   filler — "results-driven", "passionate about", "thought leader" all describe an
   attitude rather than a capability, and every reader has learned to skip them.

## Structures that work

```
[Role a recruiter would search] for [specific audience] | [proof] | [the line that is yours]

Fractional Head of Data for Series A SaaS | Cut BigQuery spend 62% at
Zendesk scale | I make dashboards people trust
```

```
I help [audience] [outcome] without [the cost they expect]

I help clinical teams pass MDR audits without a six-month documentation freeze
```

```
[Current title] · [the thing you are moving toward] · [proof of the move]

Backend engineer moving into developer advocacy · 40 conference talks
watched, 3 given · I write the docs I wish existed
```

That third pattern matters for career transitions. **State the destination, not
only the origin.** A headline that describes only where you have been makes every
reader do the imaginative work of placing you somewhere else, and most will not
bother.

## Positioning before wording

A headline cannot fix a positioning that does not exist. If you cannot answer
these three, the headline will keep coming out generic no matter how many times
it is rewritten:

1. Who specifically is this for — specifically enough that someone is excluded?
2. What do they get that they would not get from the next person with your title?
3. What is the evidence, and is it already public?

That is the `positioning_brief.py` conversation in `linkedin-strategy`. Run it
first when the answers are fuzzy; the headline falls out of a good brief in
about ten minutes.

## Changing the headline mid-career-transition

Two competing risks, and people usually only see one:

- Change too early and current colleagues read it as "already leaving".
- Change too late and every new reader files you under the old category, which
  is the category you are trying to leave.

The resolution is that **the headline is read overwhelmingly by strangers**, and
strangers are the audience of a transition. Change it, and let the current role
carry the continuity in the Experience section where it belongs.

## Testing

You cannot A/B test a headline on LinkedIn — there is one, it applies
retroactively to everything, and profile-view counts are too noisy at individual
scale. What you can do:

- Read it out loud. If you would not say it to someone at a conference, cut it.
- Show it to one person in the target audience and ask what they think you do.
  If they paraphrase it back wrong, the headline is wrong, and that single test
  is worth more than any tool.
- Run `headline_scorer.py` for the mechanical faults, then use the person.

---

## Sources

1. Ries, A. & Trout, J. **Positioning: The Battle for Your Mind** — the origin of
   "positioning is what you do to the mind of the prospect", and why a category
   claim beats an attribute list.
2. Heath, C. & Heath, D. **Made to Stick** — concreteness and the curse of
   knowledge, which is exactly why practitioners write headlines only other
   practitioners can parse.
3. Nielsen Norman Group. **Microcontent: How to Write Headlines, Page Titles, and
   Subject Lines** — the front-loading rule for any truncated string.
4. Clark, D. **Stand Out** — building a positioning around one distinctive idea
   rather than a portfolio of competences.
5. Ibarra, H. **Working Identity** — why career transitions require acting into
   the new identity publicly rather than deciding it privately first.
6. Zinsser, W. **On Writing Well** — the discipline of cutting every word that
   does no work, which is the entire craft of a 220-character string.
7. LinkedIn Help. **Search and profile visibility** documentation — headline text
   is matched in search; invented titles are not.

## references/profile_architecture.md (inlined)

# Profile Architecture — what each section is actually for

A LinkedIn profile is not a CV. A CV is read by someone who has already decided
to consider you; a profile is read by someone deciding whether to. The sections
are therefore ordered by a different logic, and most people fill them in as if
they were the same document.

The frame that makes this concrete: **a profile has three distinct readers**, and
a section that serves none of them is dead weight.

| Reader | Arrives from | Decides in | Reads |
|---|---|---|---|
| **The scanner** | Your comment on someone else's post | ~3 seconds | Photo, name, headline. Nothing else. |
| **The evaluator** | A search result, a referral, your post | ~40 seconds | Headline, the visible half of About, Featured, current role. |
| **The decider** | Already interested, doing diligence | Several minutes | Everything, including recommendations and the gaps in your history. |

Almost all traffic is the scanner. Almost all conversion is the decider. The
sections in between exist to move people down that list.

---

## Section by section

### Photo — for the scanner
A face, well lit, roughly filling the frame, recognisable at 48 pixels. That is
the entire specification. The common failure is a full-body shot that renders as
a smudge at feed size.

### Banner (1584 × 396) — the most wasted space on the platform
The default gradient says nothing. This is the cheapest place to state what you
do, name your audience, or show one artifact. Rendering caveat: the profile photo
and the mobile layout crop the lower-left corner, so keep text in the upper right
and never centre it.

### Headline — the only string that travels
It appears next to every comment you leave, in every search result, in every
invitation you send. See `headline_and_positioning.md`; this is the single
highest-leverage edit available.

### About — for the evaluator, and it is truncated
LinkedIn collapses it after roughly the first 265-300 characters. Whatever is
above that fold is the whole section for most readers. Structure that survives:

1. **The tension** — the problem your audience recognises, stated in their words.
2. **Who you are for** — specific enough that someone could be excluded.
3. **Proof** — two or three results, with real numbers.
4. **How you work** — the part that is yours rather than your job title's.
5. **A call to action** — who should reach out, and what they get.

Written in first person. A profile written in the third person reads as a press
release someone else wrote, which on a personal profile is exactly what it is.

### Experience — outcomes, not duties
A duty list is interchangeable across everyone who has ever held the title.
"Responsible for backend services" describes several hundred thousand people.
"Cut p99 checkout latency from 1.9s to 340ms by moving the pricing call
off the critical path" describes one.

Two or three bullets per role, and only the roles that support the current
positioning. Older roles get a line each. Gaps are fine and unexplained gaps are
also fine — most readers do not care, and the ones who do will ask.

### Featured — the one section you fully control
Whatever you pin here is what a visitor sees before your feed. Empty, and they
see whatever you last reposted. Put the artifact a buyer, hiring manager, or peer
could evaluate in sixty seconds: the talk, the repo, the teardown, the post that
did what you want more of.

Refresh it quarterly. A featured item from three years ago dates the whole
profile.

### Skills — a matching surface, not a personality test
Recruiters and LinkedIn's own matching use these. List the ones you would accept
an interview on. The endorsement counts matter far less than people assume; the
presence of the term matters more.

### Recommendations — the only text you did not write
Two specific recommendations outperform ten generic ones. The way to get a
specific one is to ask for a specific one: tell the person the project and the
aspect you want them to speak to, and offer to write a first draft they can edit.
That request is normal and almost always accepted.

### Custom URL, Open To / Services, contact info — two-minute fixes
Low individual value, near-zero cost, and their absence signals a profile nobody
maintains.

---

## The ordering rule

When time is short, work in this order, because it is the order in which readers
encounter the sections and drop out:

1. Headline (every reader, always)
2. Photo (every reader, three seconds)
3. About opening — the first two sentences only
4. Featured (one item, today)
5. Current role bullets
6. Everything else

`profile_completeness_auditor.py` implements this as points-per-hour and will
usually put Featured and Open To first, because they cost minutes and recover
real points.

---

## Sources

1. Nielsen Norman Group. **F-Shaped Pattern for Reading Web Content** and
   **"How People Read Online"** — why the first lines carry the decision and the
   rest is skimmed.
2. Krug, S. **Don't Make Me Think** (3rd ed.) — scannability as the design
   constraint for anything a stranger reads without commitment.
3. Minto, B. **The Pyramid Principle** — the answer first, support after; the
   structure the About fold forces on you whether you like it or not.
4. Goffman, E. **The Presentation of Self in Everyday Life** (1959) — a profile
   is a front-stage performance with an audience that knows it is one; the
   credibility comes from specificity, not polish.
5. Heath, C. & Heath, D. **Made to Stick** — concreteness as the property that
   makes a claim memorable and checkable.
6. LinkedIn Help. **Creators Core / Updates to Creator Mode** — what the creator
   surfaces actually change on a profile.
7. Clark, D. **Reinventing You** — sequencing a positioning change so the public
   record supports the new claim before you make it.

## assets/example_profile.json (inlined)

```json
{
  "_comment": "Input shape for profile_completeness_auditor.py. Every key is optional; a missing key is treated as absent. Nothing here is fetched from LinkedIn - you fill it in from your own profile.",
  "photo": true,
  "banner_custom": true,
  "custom_url": true,
  "headline": "Fractional Head of Data for Series A SaaS | Cut BigQuery spend 62% at Zendesk scale | ex-Stripe | I make dashboards people trust",
  "about": "Most data teams do not have a data problem. They have a trust problem - nobody believes the dashboard, so everyone rebuilds the number in a spreadsheet. I work with Series A SaaS companies whose analytics stack grew faster than anyone's confidence in it. Cut BigQuery spend 62% at Zendesk scale without dropping a single dashboard. Rebuilt reporting for three Series B teams; two retired their shadow spreadsheets inside a quarter. If your team is re-deriving the same metric in three places, message me.",
  "current_role": {
    "title": "Fractional Head of Data",
    "bullets": [
      "Cut BigQuery spend 62% while keeping every dashboard live",
      "Reduced median time-to-trusted-number from 9 days to under 1",
      "Led the migration of 140 legacy models down to 38"
    ]
  },
  "featured_items": 2,
  "featured_updated_days_ago": 45,
  "skills": ["analytics engineering", "dbt", "BigQuery", "data governance", "SQL", "Python"],
  "recommendations_received": 3,
  "open_to_or_services": true,
  "education": true,
  "certifications": 1,
  "contact_info": true,
  "days_since_last_post": 6
}
```

## assets/profile_worksheet.md (inlined)

# Profile Worksheet

Fill this in before any rewriting. The auditor and the About builder both read from it.

---

## Presence

- [ ] Photo: face, well lit, recognisable at 48px? ______
- [ ] Banner: custom, or still the default gradient? ______
- [ ] Custom URL set? ______
- [ ] Contact info reachable? ______
- [ ] Open To / Services block set? ______
- [ ] Days since your last post: ______

## Headline (220 characters)

Current: ______________________________________________

- Who is it for (specifically enough to exclude someone)? ______
- What changes because of you? ______
- One piece of proof (number / ex-company / credential)? ______
- Which conventional role or skill term keeps it searchable? ______

First 60 characters — is the strongest segment there? ______

## About (fold at ~265-300 characters)

1. **Hook** — the tension your audience recognises, in their words:

2. **Audience** — who you are for:

3. **Proof** — two or three real results, with numbers:

4. **Approach** — how you work; the part that is yours, not your title's:

5. **CTA** — who should reach out, and what they get:

6. **Keywords** you want to be findable for (work them into real sentences, not a list):

## Current role

Title: ______

Rewrite each bullet as an outcome, not a duty:

| Duty (what it says now) | Outcome (what actually changed) |
|---|---|
| | |
| | |

## Featured

- What is pinned now? ______
- Last updated? ______
- What could a stranger evaluate in 60 seconds? ______

## Recommendations

- Received: ______
- Two people to ask, and the specific project to ask them about:
  1. ______
  2. ______

---

**Then run:**

```bash
python3 ../scripts/profile_completeness_auditor.py --input profile.json --output human
python3 ../scripts/headline_scorer.py --headline "..." --output human
python3 ../scripts/about_section_builder.py --input about.json --output human
```

## scripts/about_section_builder.py (inlined — save as about_section_builder.py to run)

```python
#!/usr/bin/env python3
"""about_section_builder.py — assemble a LinkedIn About section that survives the fold.

LinkedIn collapses the About section after roughly the first 265-300 characters and
hides the rest behind "…see more". Most people spend that window on a warm-up
sentence, so the only part a stranger reads is the part that says nothing.

This tool assembles the section from named parts, then refuses the ones that break:
  - anything past the 2,600-character cap
  - a fold window that does not end on a sentence boundary (a truncated word is the
    reader's cue to stop)
  - a fold window carrying no audience and no proof
  - buzzword filler
  - a missing call to action (a profile that converts needs a next step)

It does not invent claims. Every part comes from you; the tool only orders,
measures, and refuses.

Exit codes:
  0  PASS  — assembled and clean
  2  WARN  — assembled, with non-blocking findings
  3  FAIL  — blocking findings; fix and re-run before publishing

Stdlib only. No network. Deterministic.
"""

import argparse
import json
import re
import sys

HARD_LIMIT = 2600
FOLD_SAFE = 265          # conservative end of the observed 265-300 truncation window
FOLD_OBSERVED = 300

BUZZWORDS = [
    "passionate about", "results-driven", "results driven", "detail-oriented",
    "detail oriented", "self-starter", "team player", "hard worker", "guru",
    "ninja", "rockstar", "thought leader", "seasoned professional", "dynamic",
    "proven track record", "wear many hats", "think outside the box",
    "synergy", "leverage my skills", "world-class", "cutting-edge",
]

PROOF_RE = re.compile(
    r"\d+\s*(%|x\b|×)|[$€£]\s?\d|\b\d+\s*(k|m|bn)\b|\bex-[A-Z]|"
    r"\b\d{1,3}(,\d{3})+\b|\b\d+\s*(users|customers|clients|teams|engineers|"
    r"subscribers|downloads|countries|years)\b", re.I)

AUDIENCE_RE = re.compile(
    r"\b(for|helping|i help|we help|i work with|my clients|founders|ctos?|cmos?|"
    r"engineers|designers|marketers|recruiters|startups|smbs|teams|operators|"
    r"clinicians|students|investors|product managers|data teams)\b", re.I)

SAMPLE = {
    "hook": "Most data teams do not have a data problem. They have a trust problem — "
            "nobody believes the dashboard, so everyone rebuilds the number in a spreadsheet.",
    "audience": "I work with Series A SaaS companies whose analytics stack grew faster than "
                "anyone's confidence in it.",
    "proof": [
        "Cut BigQuery spend 62% at Zendesk scale without dropping a single dashboard.",
        "Rebuilt reporting for three Series B teams; two of them retired their shadow spreadsheets inside a quarter.",
    ],
    "approach": "I start by finding the number people actually argue about, then work backwards "
                "through the dbt models to the BigQuery tables that produce it. Usually the fix "
                "is fewer models and clearer ownership, not more tooling — analytics engineering "
                "is a data governance problem wearing a modelling costume.",
    "cta": "If your team is re-deriving the same metric in three places, message me — I will tell "
           "you in one call whether it is a modelling problem or an ownership problem.",
    "keywords": ["analytics engineering", "dbt", "BigQuery", "data governance", "Series A SaaS"],
}

ORDER = ["hook", "audience", "proof", "approach", "cta"]


def assemble(parts: dict) -> str:
    blocks = []
    for key in ORDER:
        val = parts.get(key)
        if not val:
            continue
        if isinstance(val, list):
            blocks.append("\n".join(f"— {v.strip()}" for v in val if v.strip()))
        else:
            blocks.append(str(val).strip())
    body = "\n\n".join(b for b in blocks if b)
    kws = [k for k in (parts.get("keywords") or []) if k.strip()]
    if kws:
        body += "\n\nAreas I work in: " + " · ".join(k.strip() for k in kws)
    return body


def _fold_window(text: str) -> tuple:
    """Return (window, ends_cleanly, boundary_index)."""
    window = text[:FOLD_SAFE]
    if len(text) <= FOLD_SAFE:
        return window, True, len(text)
    # Last sentence-ending punctuation inside the safe window.
    boundary = max(window.rfind("."), window.rfind("!"), window.rfind("?"))
    return window, boundary >= FOLD_SAFE - 90, boundary


def validate(text: str, parts: dict) -> list:
    findings = []
    n = len(text)
    if n > HARD_LIMIT:
        findings.append({
            "severity": "blocking", "check": "length",
            "finding": f"{n} characters — {n - HARD_LIMIT} over the {HARD_LIMIT} cap. "
                       "LinkedIn will truncate or refuse it.",
            "fix": "Cut the approach block first; it is the part a reader can infer.",
        })
    if n < 400:
        findings.append({
            "severity": "warning", "check": "length",
            "finding": f"{n} characters. Under ~400 there is not room for both a claim and its proof.",
            "fix": "Add one concrete result with a number, or one sentence about who you are for.",
        })

    window, clean, boundary = _fold_window(text)
    if not clean:
        findings.append({
            "severity": "blocking", "check": "fold",
            "finding": f"The visible window (first ~{FOLD_SAFE} chars, truncation observed at "
                       f"{FOLD_SAFE}-{FOLD_OBSERVED}) cuts mid-sentence. A reader sees a broken "
                       "thought and stops.",
            "fix": f"Rewrite the opening so a sentence ends between character "
                   f"{FOLD_SAFE - 90} and {FOLD_SAFE}.",
        })
    if not AUDIENCE_RE.search(window) and not PROOF_RE.search(window):
        findings.append({
            "severity": "blocking", "check": "fold-content",
            "finding": "The visible window names no audience and carries no proof — it is a "
                       "warm-up, and the warm-up is all most readers get.",
            "fix": "Move the sentence that names who you are for, or the one with the number, "
                   "into the first two sentences.",
        })

    low = text.lower()
    hits = [b for b in BUZZWORDS if b in low]
    if hits:
        findings.append({
            "severity": "warning", "check": "buzzwords",
            "finding": f"Filler present: {', '.join(hits)}.",
            "fix": "Delete each one. If deleting it removes meaning, replace it with the "
                   "specific thing it was standing in for.",
        })

    if not parts.get("cta"):
        findings.append({
            "severity": "blocking", "check": "cta",
            "finding": "No call to action. The section ends and the reader has nothing to do.",
            "fix": "One line naming who should get in touch and what they will get from it.",
        })

    if not PROOF_RE.search(text):
        findings.append({
            "severity": "warning", "check": "proof",
            "finding": "No number, prior company, or scale signal anywhere in the section.",
            "fix": "One real, checkable data point. A range is fine; an invented figure is not.",
        })

    first_person = len(re.findall(r"\bI\b|\bmy\b|\bme\b", text))
    if first_person < 2:
        findings.append({
            "severity": "warning", "check": "voice",
            "finding": "Written in third person or with no first-person voice. On a personal "
                       "profile that reads as a press release someone else wrote.",
            "fix": "Write it as you would say it: 'I work with…', not 'Alex is a…'.",
        })

    kws = [k.strip().lower() for k in (parts.get("keywords") or []) if k.strip()]
    # Check against the prose only — the trailing "Areas I work in" list would
    # otherwise satisfy every keyword and make this check vacuous.
    prose = low.split("\n\nareas i work in:")[0]
    missing = [k for k in kws if k not in prose]
    if missing:
        findings.append({
            "severity": "warning", "check": "keywords",
            "finding": f"Declared keywords not present in the body: {', '.join(missing)} "
                       "(they appear only in the trailing list).",
            "fix": "Work the important ones into a real sentence. A keyword list at the bottom "
                   "is weaker than the same term used in context.",
        })
    return findings


def build(parts: dict) -> dict:
    text = assemble(parts)
    findings = validate(text, parts)
    blocking = [f for f in findings if f["severity"] == "blocking"]
    warnings = [f for f in findings if f["severity"] == "warning"]
    verdict, code = (("FAIL", 3) if blocking else ("WARN", 2) if warnings else ("PASS", 0))
    window, clean, _ = _fold_window(text)
    return {
        "verdict": verdict,
        "exit_code": code,
        "about": text,
        "chars": len(text),
        "limit": HARD_LIMIT,
        "visible_before_see_more": window,
        "fold_ends_on_sentence": clean,
        "findings": blocking + warnings,
        "note": ("The 2,600-character cap and the ~265-300 truncation window are "
                 "third-party-documented, not published by LinkedIn. The tool enforces the "
                 "conservative end of the window on purpose."),
    }


def render_human(r: dict) -> str:
    lines = [f"About section: {r['verdict']}  ({r['chars']}/{r['limit']} chars)", "=" * 56,
             "", "VISIBLE BEFORE \"…see more\":",
             f"  {r['visible_before_see_more']}",
             f"  [ends on a sentence: {'yes' if r['fold_ends_on_sentence'] else 'NO'}]", ""]
    if r["findings"]:
        lines.append("Findings:")
        for f in r["findings"]:
            lines.append(f"  [{f['severity'].upper():<8}] {f['check']}: {f['finding']}")
            lines.append(f"             fix → {f['fix']}")
    else:
        lines.append("No findings.")
    lines += ["", "-" * 56, "FULL SECTION", "-" * 56, r["about"], "", r["note"]]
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
        description="Assemble and validate a LinkedIn About section "
                    "(PASS=0 / WARN=2 / FAIL=3).")
    ap.add_argument("--hook", help="Opening line: the tension or observation.")
    ap.add_argument("--audience", help="Who you are for, in their words.")
    ap.add_argument("--proof", action="append", default=[],
                    help="A real, checkable result. Repeatable.")
    ap.add_argument("--approach", help="How you work — the part that is yours.")
    ap.add_argument("--cta", help="Who should reach out and what they get.")
    ap.add_argument("--keyword", action="append", default=[],
                    help="A term you want to be findable for. Repeatable.")
    ap.add_argument("--input", help="Read all parts from a JSON file ('-' for stdin).")
    ap.add_argument("--output", choices=["json", "human"], default="json")
    ap.add_argument("--sample", action="store_true", help="Build the built-in sample section.")
    ap.add_argument("--print-schema", action="store_true",
                    help="Print the input JSON shape and exit.")
    args = ap.parse_args()

    if args.print_schema:
        print(json.dumps(SAMPLE, indent=2))
        return 0
    if args.sample:
        parts = SAMPLE
    elif args.input:
        raw = _read_input(args.input)
        try:
            parts = json.loads(raw)
        except json.JSONDecodeError as exc:
            print(f"ERROR: input is not valid JSON: {exc}", file=sys.stderr)
            return 4
    else:
        parts = {"hook": args.hook, "audience": args.audience, "proof": args.proof,
                 "approach": args.approach, "cta": args.cta, "keywords": args.keyword}
        if not any(parts.values()):
            ap.error("provide at least --hook (or use --input / --sample / --print-schema)")

    result = build(parts)
    print(json.dumps(result, indent=2) if args.output == "json" else render_human(result))
    return result["exit_code"]


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/headline_scorer.py (inlined — save as headline_scorer.py to run)

```python
#!/usr/bin/env python3
"""headline_scorer.py — score a LinkedIn headline 0-100 on the five things it must do.

The headline is the single highest-leverage string on LinkedIn: it rides along with
every comment you leave, every search result you appear in, and every connection
request you send. Most of them are a job title, which tells a reader nothing they
could not have guessed.

Five dimensions, 20 points each:
  AUDIENCE       — does it name who this person is for?
  OUTCOME        — does it name what changes for that audience?
  PROOF          — is there a specific, checkable signal (number, company, credential)?
  SEARCHABILITY  — does it contain role/skill terms a recruiter or buyer would type?
  CLARITY        — front-loaded, readable, free of buzzword filler, within limits

Limits enforced (🟡 third-party-documented, LinkedIn does not publish a limits page):
  220 characters hard cap; the first ~60-70 characters are what survive in search
  results and invitation previews, so the load-bearing words go there.

Exit codes:
  0  SHIP     (>= 75)  — good enough to publish
  2  SHARPEN  (50-74)  — usable, but named gaps cost real visibility
  3  REWRITE  (< 50)   — start over; the findings say what is missing

Stdlib only. No network. Deterministic.
"""

import argparse
import json
import re
import sys

HARD_LIMIT = 220
FRONT_LOAD = 60          # characters that survive in search results / invite previews

# Filler that reads as self-description rather than evidence.
BUZZWORDS = [
    "guru", "ninja", "rockstar", "wizard", "evangelist", "thought leader",
    "visionary", "passionate about", "results-driven", "results driven",
    "detail-oriented", "detail oriented", "self-starter", "go-getter",
    "dynamic", "synergy", "disruptor", "innovator", "serial entrepreneur",
    "world-class", "world class", "best-in-class", "growth hacker",
    "seasoned", "proven track record", "hard worker", "team player",
]

# Words that signal an audience is being named.
AUDIENCE_MARKERS = [
    # Bare "for " and "to " were removed: they matched ordinary prose ("excited
    # to share...") while adding nothing, since a headline that names an audience
    # already hits one of the nouns below.
    "helping", "i help", "we help", "founders", "ctos", "cto",
    "cmos", "engineers", "designers", "marketers", "recruiters", "startups",
    "smbs", "smes", "enterprises", "teams", "b2b", "b2c", "saas", "agencies",
    "nonprofits", "students", "clinicians", "operators", "pms", "product managers",
    "developers", "data teams", "hr", "sales teams", "investors",
]

# Words that signal an outcome / transformation rather than a job description.
OUTCOME_MARKERS = [
    "ship", "grow", "scale", "reduce", "cut", "increase", "double", "win",
    "hire", "raise", "launch", "fix", "unblock", "automate", "migrate",
    "build", "turn", "convert", "retain", "save", "speed", "faster",
    "without", "so they", "so you", "so that", "→", "->",
    # Bare "from " and "into " matched any sentence containing them; the
    # transformation shapes they were meant to catch are kept explicitly.
    "from scratch", "from zero", "from manual",
]

# Terms recruiters and buyers actually type into LinkedIn search.
SEARCH_TERMS = [
    "engineer", "developer", "architect", "manager", "director", "head of",
    "vp", "founder", "consultant", "designer", "analyst", "scientist",
    "marketer", "writer", "researcher", "advisor", "coach", "lead",
    "python", "react", "kubernetes", "aws", "gcp", "azure", "sql", "ml",
    "ai", "llm", "security", "devops", "sre", "data", "product", "ux",
    "seo", "content", "finance", "legal", "clinical", "regulatory",
    "recruiter", "sales", "customer success", "operations", "platform",
]

SAMPLE_GOOD = ("Fractional Head of Data for Series A/B SaaS | Cut BigQuery spend 62% at "
               "Zendesk scale | ex-Stripe | I make dashboards people trust")
SAMPLE_WEAK = "Senior Software Engineer | Passionate about technology | Team player"


# Directed-at constructions. Bare "for " and "to " used to live in AUDIENCE_MARKERS
# and matched ordinary prose ("excited to share..."), but dropping them outright cost
# a real signal: "Head of Data for Series A/B SaaS" names an audience through the
# construction, not through a noun alone. These require "for"/"serving"/"helping" to
# actually land on an audience.
AUDIENCE_SHAPES = (
    re.compile(r"\b(for|serving|helping)\s+[^|,.]{0,30}\b("
               r"founders?|ctos?|cmos?|cios?|engineers?|designers?|marketers?|recruiters?|"
               r"startups?|smbs?|smes?|enterprises?|teams?|b2b|b2c|saas|agencies|"
               r"nonprofits?|students?|clinicians?|operators?|pms|product managers?|"
               r"developers?|hr|investors?)\b", re.I),
    re.compile(r"\bfor\s+(pre[- ]?)?(seed|series\s+[a-d](\s*/\s*[a-d])?)\b", re.I),
    re.compile(r"\bfor\s+(mid[- ]market|enterprise|smb|early[- ]stage)\b", re.I),
)


# "from " kept idiomatic replacements ("from scratch"/"from zero"/"from manual")
# when the bare prepositions were removed; "into " had none, so a headline built on
# an explicit transformation lost the signal unless it also used turn/convert. This
# restores it as the construction itself rather than a bare preposition, so ordinary
# prose ("putting budget into growth") still scores nothing.
OUTCOME_SHAPES = (
    re.compile(r"\bfrom\b[^|,.]{0,30}\b(to|into)\b", re.I),
)


def _find_shapes(text: str, shapes) -> list:
    return [m.group(0).strip() for r in shapes for m in [r.search(text)] if m]


def _find(text_low: str, needles: list) -> list:
    return [n for n in needles if n in text_low]


def _has_proof(text: str) -> list:
    """Specific checkable signals: numbers, %/$, ex-Company, named credentials."""
    signals = []
    if re.search(r"\d+\s*(%|x\b|×)", text):
        signals.append("percentage or multiple")
    if re.search(r"[$€£]\s?\d", text) or re.search(r"\d+\s?(k|m|bn|b)\b", text, re.I):
        signals.append("money or magnitude")
    if re.search(r"\bex-[A-Z][\w&.-]+", text):
        signals.append("prior company (ex-)")
    if re.search(r"\b(phd|md|mba|cpa|pmp|cissp|cfa|rn|jd)\b", text, re.I):
        signals.append("credential")
    if re.search(r"\b(author|speaker|patent|award|forbes|ycombinator|y combinator|"
                 r"techstars|open[- ]source maintainer)\b", text, re.I):
        signals.append("third-party proof")
    if re.search(r"\b\d{1,3}(,\d{3})+\b|\b\d+\s*(users|customers|clients|teams|"
                 r"engineers|downloads|subscribers)\b", text, re.I):
        signals.append("scale number")
    return signals


def score_headline(text: str) -> dict:
    raw = text.strip()
    low = raw.lower()
    findings, dims = [], {}

    # --- AUDIENCE -----------------------------------------------------------
    aud = _find(low, AUDIENCE_MARKERS) + _find_shapes(raw, AUDIENCE_SHAPES)
    dims["audience"] = 20 if len(aud) >= 2 else (12 if aud else 0)
    if not aud:
        findings.append({
            "severity": "blocking", "dimension": "audience",
            "finding": "No audience named. A reader cannot tell whether this person is for them.",
            "fix": "Name the group in plain words: 'for Series A SaaS founders', 'for clinical data teams'.",
        })

    # --- OUTCOME ------------------------------------------------------------
    out = _find(low, OUTCOME_MARKERS) + _find_shapes(raw, OUTCOME_SHAPES)
    dims["outcome"] = 20 if len(out) >= 2 else (12 if out else 0)
    if not out:
        findings.append({
            "severity": "blocking", "dimension": "outcome",
            "finding": "States a role, not a result. Titles are interchangeable; outcomes are not.",
            "fix": "Add what changes because of you: 'cut onboarding from 6 weeks to 4 days'.",
        })

    # --- PROOF --------------------------------------------------------------
    proof = _has_proof(raw)
    dims["proof"] = 20 if len(proof) >= 2 else (12 if proof else 0)
    if not proof:
        findings.append({
            "severity": "major", "dimension": "proof",
            "finding": "No checkable signal. Every claim here is self-assessed.",
            "fix": "One number, one prior company, or one credential. Real, or leave it out.",
        })

    # --- SEARCHABILITY ------------------------------------------------------
    terms = _find(low, SEARCH_TERMS)
    dims["searchability"] = 20 if len(terms) >= 3 else (13 if len(terms) == 2 else
                                                        (7 if terms else 0))
    if len(terms) < 2:
        findings.append({
            "severity": "major", "dimension": "searchability",
            "finding": f"Only {len(terms)} recognizable search term(s). "
                       "LinkedIn search matches headline text; invented job titles do not rank.",
            "fix": "Keep at least one conventional role or skill term alongside the creative framing.",
        })

    # --- CLARITY ------------------------------------------------------------
    clarity = 20
    hits = _find(low, BUZZWORDS)
    if hits:
        clarity -= min(10, 4 * len(hits))
        findings.append({
            "severity": "major", "dimension": "clarity",
            "finding": f"Buzzword filler: {', '.join(hits)}. These describe an attitude, not a capability.",
            "fix": "Delete them. The space buys you a real number or a real audience.",
        })
    pipes = raw.count("|") + raw.count("•") + raw.count("·")
    if pipes > 3:
        clarity -= 5
        findings.append({
            "severity": "minor", "dimension": "clarity",
            "finding": f"{pipes} separators. Past three, it reads as a list of keywords rather than a claim.",
            "fix": "Keep three segments: who you help / what changes / one proof.",
        })
    emoji = len(re.findall(r"[\U0001F300-\U0001FAFF☀-➿]", raw))
    if emoji > 2:
        clarity -= 4
        findings.append({
            "severity": "minor", "dimension": "clarity",
            "finding": f"{emoji} emoji. They survive truncation and crowd out words that carry meaning.",
            "fix": "At most one, and only if it separates segments.",
        })
    caps_words = [w for w in raw.split() if len(w) > 3 and w.isupper()]
    if len(caps_words) > 1:
        clarity -= 3
        findings.append({
            "severity": "minor", "dimension": "clarity",
            "finding": "Multiple ALL-CAPS words read as shouting and hurt scannability.",
            "fix": "Sentence case. Emphasis comes from specificity, not capitals.",
        })
    dims["clarity"] = max(0, clarity)

    # --- Length + front-loading (structural, reported alongside the score) ---
    length = len(raw)
    front = raw[:FRONT_LOAD]
    over = max(0, length - HARD_LIMIT)
    if over:
        findings.append({
            "severity": "blocking", "dimension": "length",
            "finding": f"{length} characters — {over} over the 220-character cap. LinkedIn will refuse it.",
            "fix": f"Cut {over} characters. Start with the segment carrying the least proof.",
        })
    front_has_proof = bool(_has_proof(front)) or bool(_find(front.lower(), AUDIENCE_MARKERS))
    if not front_has_proof:
        findings.append({
            "severity": "major", "dimension": "front-load",
            "finding": f"The first {FRONT_LOAD} characters — the part that survives in search "
                       f"results and invitation previews — carry no audience and no proof: "
                       f"\"{front}\"",
            "fix": "Move the strongest segment first. Everything after it is a bonus, not a plan.",
        })

    total = sum(dims.values())
    if over:                       # a headline LinkedIn will not accept cannot ship
        total = min(total, 49)
    verdict, code = (("SHIP", 0) if total >= 75 else
                     ("SHARPEN", 2) if total >= 50 else ("REWRITE", 3))

    return {
        "headline": raw,
        "score": total,
        "verdict": verdict,
        "exit_code": code,
        "dimensions": dims,
        "length": {"chars": length, "limit": HARD_LIMIT, "over_by": over,
                   "front_loaded_preview": front},
        "signals": {"audience": aud, "outcome": out, "proof": proof, "search_terms": terms},
        "findings": sorted(findings,
                           key=lambda f: {"blocking": 0, "major": 1, "minor": 2}[f["severity"]]),
        "note": ("Character limits are documented by third parties, not by an official LinkedIn "
                 "limits page — treat 220 as reliable and the ~60-70 front-load window as an "
                 "estimate that shifts with UI changes."),
    }


def render_human(r: dict) -> str:
    lines = [
        f"Headline score: {r['score']}/100 — {r['verdict']}",
        "=" * 52,
        f"\"{r['headline']}\"",
        f"{r['length']['chars']}/{r['length']['limit']} chars"
        + (f"  (OVER BY {r['length']['over_by']})" if r["length"]["over_by"] else ""),
        f"Search/invite preview: \"{r['length']['front_loaded_preview']}\"",
        "",
        "Dimensions (20 each):",
    ]
    for k, v in r["dimensions"].items():
        bar = "#" * (v // 2) + "." * (10 - v // 2)
        lines.append(f"  {k:<14} {v:>2}/20  [{bar}]")
    if r["findings"]:
        lines.append("\nFindings:")
        for f in r["findings"]:
            lines.append(f"  [{f['severity'].upper():<8}] {f['dimension']}: {f['finding']}")
            lines.append(f"             fix → {f['fix']}")
    else:
        lines.append("\nNo findings. Ship it.")
    lines.append(f"\n{r['note']}")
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
        description="Score a LinkedIn headline 0-100 (SHIP=0 / SHARPEN=2 / REWRITE=3).")
    src = ap.add_mutually_exclusive_group()
    src.add_argument("--headline", help="The headline text to score.")
    src.add_argument("--input", help="Read the headline from a file ('-' for stdin).")
    ap.add_argument("--output", choices=["json", "human"], default="json")
    ap.add_argument("--sample", action="store_true",
                    help="Score a built-in strong sample headline.")
    ap.add_argument("--sample-weak", action="store_true",
                    help="Score a built-in weak sample headline (shows the failure modes).")
    args = ap.parse_args()

    if args.sample:
        text = SAMPLE_GOOD
    elif args.sample_weak:
        text = SAMPLE_WEAK
    elif args.headline:
        text = args.headline
    elif args.input:
        text = _read_input(args.input)
    else:
        ap.error("one of --headline, --input, --sample, or --sample-weak is required")

    result = score_headline(text)
    print(json.dumps(result, indent=2) if args.output == "json" else render_human(result))
    return result["exit_code"]


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/profile_completeness_auditor.py (inlined — save as profile_completeness_auditor.py to run)

```python
#!/usr/bin/env python3
"""profile_completeness_auditor.py — score a LinkedIn profile 0-100 and rank the fixes.

Takes a JSON description of the profile YOU control (never scraped, never fetched —
you fill it in or dictate it) and returns a weighted completeness score plus a fix
list ordered by points-per-hour, so the first hour of work is the one that moves
the most.

Weights are set by what the section actually does for discovery and conversion,
not by how prominent it looks. The headline and the About opening are worth more
than education because they are what a stranger reads before deciding to care.

Input JSON (every key optional; missing = absent):
  {
    "photo": true, "banner_custom": false, "custom_url": true,
    "headline": "...", "about": "...",
    "current_role": {"title": "...", "bullets": ["cut X 40%", "..."]},
    "featured_items": 2, "featured_updated_days_ago": 400,
    "skills": ["python", "sql"], "recommendations_received": 1,
    "open_to_or_services": false, "education": true, "certifications": 0,
    "contact_info": true, "days_since_last_post": 90
  }

Exit codes:
  0  STRONG      (>= 80)
  2  INCOMPLETE  (50-79) — fix list returned
  3  WEAK        (< 50)  — the profile is costing you every visit it receives

Stdlib only. No network. Deterministic.
"""

import argparse
import json
import re
import sys

# (key, weight, effort_hours, label)
CHECKS = [
    ("photo", 8, 0.5, "Profile photo"),
    ("banner", 5, 0.5, "Custom banner"),
    ("headline", 14, 1.0, "Headline that is not just a job title"),
    ("about", 14, 1.5, "About section with a self-contained opening"),
    ("experience", 12, 2.0, "Current role written as outcomes, not duties"),
    ("featured", 8, 0.5, "Featured section with something recent"),
    ("skills", 6, 0.3, "Skills listed and relevant"),
    ("recommendations", 8, 1.0, "Recommendations received"),
    ("custom_url", 3, 0.1, "Custom profile URL"),
    ("open_to", 4, 0.2, "Open To / Services block set"),
    ("education", 3, 0.2, "Education filled in"),
    ("certifications", 2, 0.5, "Certifications listed"),
    ("contact_info", 3, 0.2, "A reachable contact method"),
    ("activity", 10, 1.0, "Posted in the last 30 days"),
]

WHY = {
    "photo": "Profiles without a photo read as abandoned or fake; a stranger's first "
             "judgement happens before they read a word.",
    "banner": "The default blue banner is 1,584x396 pixels of unused positioning. It is the "
              "cheapest place to state what you do.",
    "headline": "It travels with every comment, search result, and invitation you send. A bare "
                "job title spends that space saying nothing a reader could not guess.",
    "about": "LinkedIn truncates it after roughly the first 265-300 characters. If those do not "
             "stand alone, the rest is never read.",
    "experience": "Duty lists are interchangeable across everyone with the same title. Outcomes "
                  "are the only part a reader cannot get elsewhere.",
    "featured": "The one place you choose what a visitor sees first. Empty, and they see whatever "
                "you last reposted.",
    "skills": "Skills are a matching surface for search and for recruiter filters.",
    "recommendations": "The only text on the profile written by someone other than you. Two "
                       "specific ones beat ten generic.",
    "custom_url": "Shareable, memorable, and it is a two-minute fix.",
    "open_to": "Tells LinkedIn's matching systems and human visitors what you want. Absent, they "
               "guess — usually wrong.",
    "education": "A weak signal on its own, but it is a common filter and a common icebreaker.",
    "certifications": "Only worth points where the certification is a gate in your field.",
    "contact_info": "A profile that converts interest into a conversation needs a way to start one.",
    "activity": "A profile with no recent activity converts a visit into nothing. Consistency, not "
                "volume, is the signal.",
}

SAMPLE = {
    "photo": True,
    "banner_custom": False,
    "custom_url": True,
    "headline": "Senior Software Engineer at Acme",
    "about": "Experienced engineer passionate about building great software.",
    "current_role": {"title": "Senior Software Engineer",
                     "bullets": ["Responsible for backend services",
                                 "Worked with cross-functional teams"]},
    "featured_items": 0,
    "featured_updated_days_ago": None,
    "skills": ["python", "sql", "aws"],
    "recommendations_received": 0,
    "open_to_or_services": False,
    "education": True,
    "certifications": 0,
    "contact_info": True,
    "days_since_last_post": 210,
}

# Matched on word boundaries, never as substrings. As plain `w in low` tests, "led"
# credited "scheduled", "installed", "handled" and "recalled", and "cut" credited
# "executed" - so "Scheduled onboarding for new hires", a pure duty bullet, scored
# as outcome-carrying. That is the same substring defect that removing bare "to" /
# "from" / "x" from this tuple was meant to end; these two just survived it.
OUTCOME_WORDS = ("cut", "grew", "reduced", "increased", "shipped", "launched", "saved",
                 "doubled", "migrated", "led")
OUTCOME_WORD_RE = re.compile(r"\b(" + "|".join(OUTCOME_WORDS) + r")\b", re.I)

# Bare "x", "to" and "from" used to sit in OUTCOME_WORDS as loose substrings, which
# credited pure duty bullets: "Reported to the VP of Engineering" scored as
# outcome-carrying on the word "to". A multiplier and a from/to delta are genuine
# outcome signals, so they are kept - as shapes that require a number, not as
# substrings that match any prose.
OUTCOME_SHAPES = (
    re.compile(r"\b\d+(\.\d+)?\s*x\b"),                    # 3x, 2.5x
    re.compile(r"\bfrom\b[^.]{0,40}\bto\b[^.]{0,25}\d"),    # from 4h to 20m
    re.compile(r"\d+\s*%"),                                 # 40%
)


def carries_outcome(bullet: str) -> bool:
    """True when a bullet claims a result rather than a responsibility."""
    low = bullet.lower()
    if OUTCOME_WORD_RE.search(low):
        return True
    return any(r.search(low) for r in OUTCOME_SHAPES)


def evaluate_check(key: str, p: dict) -> tuple:
    """Return (earned_fraction 0..1, detail string)."""
    if key == "photo":
        return (1.0, "present") if p.get("photo") else (0.0, "missing")
    if key == "banner":
        return (1.0, "custom") if p.get("banner_custom") else (0.0, "default LinkedIn banner")
    if key == "headline":
        h = (p.get("headline") or "").strip()
        if not h:
            return 0.0, "empty"
        title_only = len(h) < 60 and "|" not in h and "for " not in h.lower()
        return (0.4, f"job-title-shaped ({len(h)} chars) — run headline_scorer.py") if title_only \
            else (1.0, f"{len(h)} chars, structured")
    if key == "about":
        a = (p.get("about") or "").strip()
        if not a:
            return 0.0, "empty"
        if len(a) < 300:
            return 0.4, f"{len(a)} chars — too short to say anything specific"
        if len(a) < 600:
            return 0.7, f"{len(a)} chars — thin but usable"
        return 1.0, f"{len(a)} chars"
    if key == "experience":
        role = p.get("current_role") or {}
        bullets = role.get("bullets") or []
        if not role.get("title"):
            return 0.0, "no current role listed"
        if not bullets:
            return 0.3, "role listed with no description"
        with_outcome = [b for b in bullets if carries_outcome(b)]
        frac = 0.4 + 0.6 * (len(with_outcome) / max(1, len(bullets)))
        return min(1.0, frac), f"{len(with_outcome)}/{len(bullets)} bullets carry an outcome"
    if key == "featured":
        n = p.get("featured_items") or 0
        if not n:
            return 0.0, "empty"
        age = p.get("featured_updated_days_ago")
        if age is not None and age > 365:
            return 0.5, f"{n} item(s), last updated {age} days ago — stale"
        return 1.0, f"{n} item(s)"
    if key == "skills":
        n = len(p.get("skills") or [])
        return (1.0, f"{n} listed") if n >= 5 else (n / 5.0, f"only {n} listed")
    if key == "recommendations":
        n = p.get("recommendations_received") or 0
        return (1.0, f"{n} received") if n >= 2 else (n / 2.0, f"{n} received")
    if key == "custom_url":
        return (1.0, "set") if p.get("custom_url") else (0.0, "still the default /in/name-8a3f2b")
    if key == "open_to":
        return (1.0, "set") if p.get("open_to_or_services") else (0.0, "not set")
    if key == "education":
        return (1.0, "present") if p.get("education") else (0.0, "missing")
    if key == "certifications":
        n = p.get("certifications") or 0
        return (1.0, f"{n} listed") if n else (0.0, "none listed")
    if key == "contact_info":
        return (1.0, "present") if p.get("contact_info") else (0.0, "missing")
    if key == "activity":
        d = p.get("days_since_last_post")
        if d is None:
            return 0.0, "no posting activity reported"
        if d <= 30:
            return 1.0, f"last post {d} days ago"
        if d <= 90:
            return 0.4, f"last post {d} days ago — the profile reads as dormant"
        return 0.0, f"last post {d} days ago — effectively inactive"
    return 0.0, "unknown check"


def audit(profile: dict) -> dict:
    rows, fixes, total = [], [], 0.0
    for key, weight, effort, label in CHECKS:
        frac, detail = evaluate_check(key, profile)
        earned = round(weight * frac, 2)
        total += earned
        rows.append({"check": key, "label": label, "weight": weight,
                     "earned": earned, "detail": detail})
        lost = round(weight - earned, 2)
        if lost >= 0.5:
            fixes.append({
                "check": key, "label": label, "points_available": lost,
                "effort_hours": effort,
                "points_per_hour": round(lost / effort, 1),
                "current": detail,
                "why": WHY[key],
            })
    fixes.sort(key=lambda f: (-f["points_per_hour"], -f["points_available"]))
    score = round(total)
    verdict, code = (("STRONG", 0) if score >= 80 else
                     ("INCOMPLETE", 2) if score >= 50 else ("WEAK", 3))
    first_hour = []
    budget = 1.0
    for f in fixes:
        if f["effort_hours"] <= budget:
            first_hour.append(f["label"])
            budget -= f["effort_hours"]
    return {
        "score": score,
        "verdict": verdict,
        "exit_code": code,
        "checks": rows,
        "fixes_by_leverage": fixes,
        "first_hour_plan": first_hour,
        "points_recoverable_in_first_hour": round(
            sum(f["points_available"] for f in fixes if f["label"] in first_hour), 1),
        "note": ("Scores your own profile from your own description. Nothing is fetched, "
                 "scraped, or sent. Weights reflect discovery and conversion impact, not "
                 "LinkedIn's internal 'profile strength' meter, which is a different and "
                 "undocumented measure."),
    }


def render_human(r: dict) -> str:
    lines = [f"Profile completeness: {r['score']}/100 — {r['verdict']}", "=" * 56]
    for row in r["checks"]:
        mark = "OK " if row["earned"] >= row["weight"] - 0.01 else "-- "
        lines.append(f"  {mark}{row['label']:<48} {row['earned']:>5}/{row['weight']:<3} {row['detail']}")
    lines.append("\nFixes ranked by points per hour:")
    for f in r["fixes_by_leverage"]:
        lines.append(f"  +{f['points_available']:<5} pts  ~{f['effort_hours']}h  "
                     f"({f['points_per_hour']} pts/h)  {f['label']}")
        lines.append(f"        now : {f['current']}")
        lines.append(f"        why : {f['why']}")
    if r["first_hour_plan"]:
        lines.append(f"\nFirst hour: {', '.join(r['first_hour_plan'])} "
                     f"(+{r['points_recoverable_in_first_hour']} points)")
    lines.append(f"\n{r['note']}")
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
        description="Audit a LinkedIn profile 0-100 and rank fixes by points per hour "
                    "(STRONG=0 / INCOMPLETE=2 / WEAK=3).")
    src = ap.add_mutually_exclusive_group()
    src.add_argument("--input", help="Profile JSON file ('-' for stdin).")
    ap.add_argument("--output", choices=["json", "human"], default="json")
    ap.add_argument("--sample", action="store_true",
                    help="Audit a built-in sample profile (a typical unoptimized one).")
    ap.add_argument("--print-schema", action="store_true",
                    help="Print the input JSON schema/sample and exit.")
    args = ap.parse_args()

    if args.print_schema:
        print(json.dumps(SAMPLE, indent=2))
        return 0
    if args.sample:
        profile = SAMPLE
    elif args.input:
        raw = _read_input(args.input)
        try:
            profile = json.loads(raw)
        except json.JSONDecodeError as exc:
            print(f"ERROR: input is not valid JSON: {exc}", file=sys.stderr)
            return 4
    else:
        ap.error("--input or --sample is required (see --print-schema)")

    result = audit(profile)
    print(json.dumps(result, indent=2) if args.output == "json" else render_human(result))
    return result["exit_code"]


if __name__ == "__main__":
    sys.exit(main())
```
