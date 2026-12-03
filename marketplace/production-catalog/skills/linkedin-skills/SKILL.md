---
name: linkedin-skills
description: "Use for any organic LinkedIn growth request (strategy, profile, posts, cadence, outreach, analytics). Checks it against LinkedIn's rules with linkedin_policy_gate.py and routes with linkedin_goal_router.py. No automation or scraping."
context: fork
license: MIT
metadata:
  version: 1.0.0
  author: Alireza Rezvani
  category: marketing
  updated: 2026-08-25
  build_pattern: "Domain orchestrator — deterministic lane router + policy gate, five managed sub-skills"
  distinct_from: "marketing-skill/x-twitter-growth (X/Twitter-specific); marketing-skill/social-content (multi-platform calendars); marketing-skill/social-media-analyzer (cross-platform reporting); productivity/andreessen (venture judgement, not audience building)"
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined further down as a section with the same name — read that section when the text says to read the file. Nothing was removed; only the file references were rewritten to point at the sections. To run a command that names an inlined file, save that section to the same relative path first.

Inlined files:
- `references/linkedin_platform_canon.md`
- `references/policy_and_account_safety.md`
- `assets/linkedin_operating_agreement.md`
- `scripts/linkedin_goal_router.py`
- `scripts/linkedin_policy_gate.py`

Save the scripts together in one folder before running them.

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.



References to other skills (paths starting with `../` or naming another skill) are left as written; they resolve to that skill's own staged file in the catalog.


# LinkedIn — Organic Presence Orchestrator

> **Portability + safety:** 17 stdlib-only Python scripts. **No LinkedIn credentials, no API
> calls, no scraping, nothing auto-sent.** Every output is text the account holder posts
> themselves — automated posting, connecting, and commenting are prohibited by LinkedIn's
> User Agreement §8.2, and a restricted account ends the whole project.

Building an authentic presence over months, not generating a post. The five lanes cover what
actually moves: who you are (profile), what you stand for (strategy), what you publish
(content), who you talk to (engagement), and what any of it did (analytics).

## Step 1 — Gate, before anything is drafted

```bash
python3 the `scripts/linkedin_policy_gate.py` section below --text "<the user's own words>" --output human
```

- **exit 4 REFUSE** — a named rule is broken (automation, scraping, pods, bulk DMs, fake
  identity, fabricated proof, a prohibited automation platform). Do not draft it: name the
  rule, offer the substitute the gate prints, and route there instead. A REFUSE outranks any
  route below.
- **exit 3 CONSTRAIN** — proceed, and state the constraint out loud in your reply.
- **exit 0 ALLOW** — proceed.

## Step 2 — Route

```bash
python3 the `scripts/linkedin_goal_router.py` section below --text "<the goal>" --output human
```

Exit 0 routes — invoke that lane, surfacing any `prerequisite` as a question first.
Exit 2 is ambiguous — ask **one** question naming both candidates, with a recommendation.
Exit 3 has no signal — ask what they want to walk away with, rather than guessing.

| Lane | Typical ask |
|---|---|
| `linkedin-profile` | "fix my headline", "my profile gets views but nothing happens" |
| `linkedin-strategy` | "what should I post about", "how often", "should I start a newsletter" |
| `linkedin-content` | "write this post", "turn my talk into posts", "is this hook any good" |
| `linkedin-engagement` | "who should I comment on", "write a connection note" |
| `linkedin-analytics` | "why did reach drop", "what's working", "should I test this" |

## Step 3 — Forcing questions

One at a time, each with a recommended answer. Stop as soon as the lane can run honestly.
`/cs-grill-linkedin` walks all five with the recommendation and the canon behind each.

1. What has to be true in 90 days for this to have been worth it? *(Not a follower count.)*
2. Who is this for, specifically enough that someone is excluded?
3. How many minutes a week will you protect — measured from a bad week?
4. What proof already exists? *(If none, the first pillar is process, not results.)*
5. What will you not post about?

## Hard rules

- **Nothing is automated and nothing is sent.** No credentials, no API, no scraping.
- **Refuse, then substitute.** Every REFUSE names the compliant alternative.
- **The account holder is the author of record.** They read every line before it ships.
- **No claim they cannot substantiate.** A real number, a bounded range, or nothing.
- **Never silently chain lanes.** Offer the next one as a question.
- **Cite the confidence level.** LinkedIn-official is 🟢, third-party studies are 🟡,
  folklore is 🔴 and gets named as folklore.

## Scripts

| Script | Role |
|---|---|
| the `scripts/linkedin_policy_gate.py` section below | ALLOW / CONSTRAIN / REFUSE against User Agreement §8.2 + Community Policies. 7 refusal rules, each with a substitute. |
| the `scripts/linkedin_goal_router.py` section below | Deterministic five-lane classifier: route (0) / ask (2) / no-signal (3), with cross-lane prerequisites. |

## References and assets

- the `references/linkedin_platform_canon.md` section below — how the feed ranks, evidence-graded (7 sources)
- the `references/policy_and_account_safety.md` section below — §8.2, prohibited software, restriction triggers (7 sources)
- the `assets/linkedin_operating_agreement.md` section below — the standing rules in one page, agreed before work starts

## Distinct from

- **`marketing-skill/x-twitter-growth`** — X/Twitter mechanics. Different platform and rules.
- **`marketing-skill/social-content` / `social-media-manager`** — multi-platform brand
  calendars. This is one person's presence on one platform, in depth.
- **`marketing-skill/social-media-analyzer`** — cross-platform campaign reporting.

---

**Version:** 1.0.0 · 5 lanes · 17 stdlib scripts · nothing auto-sent

## references/linkedin_platform_canon.md (inlined)

# LinkedIn Platform Canon — what is known, what is inferred, what is folklore

Every quantitative claim below carries a confidence level. This matters more on
LinkedIn than on most platforms: the advice ecosystem is dominated by people
selling LinkedIn advice, almost none of the numbers come from LinkedIn, and the
platform changes the surfaces those numbers describe without announcing it.

**Confidence key**
- 🟢 **High** — stated by LinkedIn in official documentation, engineering
  publications, or peer-reviewed papers authored by LinkedIn engineers.
- 🟡 **Medium** — large-N third-party studies of public posts. Directionally
  useful, methodologically opaque, and the sample is always public posts from
  accounts that opted into being measured.
- 🔴 **Low / folklore** — repeated widely, sourced nowhere. Listed so you can
  recognise it, not so you can use it.

---

## 1. How the feed actually ranks — 🟢

LinkedIn's feed is a multi-stage retrieval-and-ranking system, not a chronological
timeline and not a single "algorithm". The public record is unusually good here
because LinkedIn's engineering organisation publishes:

- **LiRank** (Borisyuk et al., KDD 2024, arXiv:2402.06859) describes the
  production ranking stack for Feed, Ads CTR, and Job recommendations —
  Residual DCN architecture, multi-task objectives, and isotonic calibration.
  The relevant fact for a creator is structural: **the model optimises several
  objectives at once**, and no single engagement action is "the" ranking signal.
- **Dwell time** is an explicit feed-ranking objective. LinkedIn's engineering
  blog documents two measures — dwell "on the feed" (starting when at least half
  of an update is visible during a scroll) and dwell "after the click" — and
  operationalises them as a *Long Dwell* classifier predicting whether a member's
  dwell will exceed a context-dependent threshold.

**What follows for a creator, and what does not.**

Follows: a post that holds attention is being measured on that, so a post worth
reading all the way through is not merely a nice-to-have. Text that rewards the
expand click is doing something the ranker can see.

Does *not* follow: that you should pad posts to increase dwell. Dwell is measured
against a *context-dependent percentile*, not an absolute seconds count, and
padding also depresses the completion and interaction signals that sit alongside
it in a multi-task model. "Add fluff to raise dwell time" is 🔴 folklore built on
a 🟢 fact.

## 2. Comments are the expensive signal — 🟡 (mechanism 🟢)

A reaction costs a reader one tap. A substantive comment costs them thirty
seconds and a small reputational exposure in front of their own network. Third-
party studies consistently find comment-heavy posts travel further, and the
mechanism is consistent with a multi-objective ranker that also predicts
downstream sessions: a comment creates a notification, a return visit, and a
thread other people can enter.

The practical version: **write posts that give a competent reader something to
add.** A post that is complete, correct, and closed invites agreement, and
agreement is the cheapest and least valuable response you can earn.

## 3. Reach is falling and the base has shifted — 🟡

Richard van der Blom's annual *Algorithm Insights* report (Just Connecting) is
the most-cited third-party longitudinal study, drawing on over a million public
posts. Recent editions report substantial year-over-year declines in organic
views, engagement, and follower growth, and an average post reaching roughly
8-12% of a creator's followers.

Treat the *direction* as reliable and the *specific percentages* as indicative.
The sample is public posts, the methodology is not independently auditable, and
"reach" is measured through the same impressions counter whose definition
LinkedIn has revised more than once.

What the trend means practically: **follower count is a worse proxy for
distribution every year.** A focused audience of a few thousand people who
actually work in your field will out-perform a large unfocused one, because
relevance-based retrieval has to decide *who* to show a post to, and an unfocused
follower graph gives it nothing to work with.

## 4. External links in the post body — 🟡, contested

Third-party analysis (van der Blom, 2026 edition, ~1.3M posts) reports a body
link reducing median reach by roughly 19%, and much larger suppression for links
placed in comments in some measurements. **LinkedIn has never confirmed a link
penalty**, and a plausible non-punitive explanation exists: a link that takes a
reader off-platform truncates dwell, and dwell is a ranking objective.

The practical guidance is the same under either explanation, which is why it is
safe to follow: put the link in the first comment, say "link in the comments" in
the post, and keep it in the body only when the click *is* the goal and you
accept the reach cost.

## 5. The first 60-90 minutes — 🟡

Early engagement correlates strongly with eventual reach in every third-party
dataset. The causal story is unproven and probably bidirectional (good posts get
early engagement *and* early engagement helps distribution). Either way the
behavioural implication holds: **be available to reply for an hour after you
post.** Replying is also the cheapest way to add comments to your own post
honestly.

🔴 The "golden hour" as a precise, engineered window with a hard cutoff is
folklore. Nobody outside LinkedIn knows the decay function.

## 6. Hashtags — 🟡, declining relevance

LinkedIn has deprecated hashtag-following surfaces over time and the platform has
moved toward semantic retrieval. Two or three topical hashtags remain a cheap,
harmless topic signal. Ten hashtags signal reach-chasing to human readers, which
is the cost that actually matters now.

## 7. What LinkedIn does *not* publish — worth knowing

- The exact weekly invitation limit (widely observed around 100, adjusted per
  account).
- The exact character position where "…see more" truncates, per surface.
- The full newsletter eligibility criteria (the >150 followers/connections
  threshold is published; "a set of criteria, all of which must be met" is not).
- Any per-signal ranking weight.

Anyone quoting a precise figure for these is quoting an observation, not a
specification. Cite it that way.

---

## Sources

1. Borisyuk, F. et al. **"LiRank: Industrial Large Scale Ranking Models at
   LinkedIn."** KDD 2024. arXiv:2402.06859. — production ranking architecture,
   multi-task objectives.
2. LinkedIn Engineering Blog. **"Understanding feed dwell time to improve
   LinkedIn feed ranking."** linkedin.com/blog/engineering/feed/understanding-feed-dwell-time
   — the two dwell measures and the Long Dwell classifier.
3. LinkedIn. **User Agreement**, §8.2 "Don'ts."
   linkedin.com/legal/user-agreement — the binding rules on automation, scraping,
   and inauthentic engagement.
4. LinkedIn. **Professional Community Policies.**
   linkedin.com/legal/professional-community-policies — authenticity, spam, and
   engagement-bait rules.
5. van der Blom, R. **Algorithm Insights** (annual, Just Connecting) — the
   longest-running third-party longitudinal study of LinkedIn organic
   performance. 🟡 sample is public posts; methodology not independently audited.
6. LinkedIn Help. **"LinkedIn Newsletter access criteria."** — the >150
   followers/connections threshold and the existence of unpublished criteria.
7. Nielsen Norman Group. **"How People Read Online"** and the F-shaped reading
   pattern research — why the visible first lines carry the decision, on any
   platform with a truncated preview.

---

**Rule of thumb for anything not on this page:** if a claim about LinkedIn comes
with a precise percentage and no named study, it is 🔴. Say so out loud rather
than repeating it, and give the user the version of the advice that holds
regardless of whether the number is true.

## references/policy_and_account_safety.md (inlined)

# Policy and Account Safety — the rules that end the project if you break them

Organic LinkedIn growth is a compounding asset with a single point of failure:
the account. A restriction resets it to zero and there is no appeals process you
can schedule around. This is why this plugin gates every lane through
`linkedin_policy_gate.py` before drafting anything, and why it has no LinkedIn
credentials at all.

None of this is legal advice. It is a summary of published rules, written so an
agent can refuse the right things for the right reasons.

---

## 1. What the User Agreement actually prohibits (§8.2 "Don'ts")

LinkedIn's User Agreement prohibits members from, among other things:

- **Developing, supporting, or using software, devices, scripts, robots, or any
  other means or processes** — including crawlers, browser plugins and add-ons —
  **to scrape the Services or otherwise copy profiles and other data.**
- **Using bots or other automated methods** to access the Services, add or
  download contacts, send or redirect messages, or **create, comment on, like,
  share, or re-share posts, or otherwise drive inauthentic engagement.**
- Creating a false identity, misrepresenting your identity, or using someone
  else's account.
- Posting inaccurate information, or content that violates the Professional
  Community Policies.

Read the second bullet carefully: **it names commenting, liking, and sharing.**
The prohibition is not limited to sending messages. An engagement pod that
coordinates real humans to reciprocally comment on schedule is squarely inside
"otherwise drive inauthentic engagement", and the fact that a human pressed the
key does not take it outside the rule.

## 2. Third-party tools

LinkedIn maintains a Help article on **Prohibited Software and Extensions**
stating that it does not permit third-party software — crawlers, bots, browser
plug-ins, or extensions — that scrapes, modifies the appearance of, or automates
activity on LinkedIn. It notes two consequences: accounts may be restricted or
closed, and the tools themselves may stop working without notice.

The named-tool list in `linkedin_policy_gate.py` (Dux-Soup, PhantomBuster,
Expandi, Linked Helper, Meet Alfred, Waalaxy, Octopus CRM, Lempod, and others) is
not an official LinkedIn blacklist — it is a list of tools whose advertised
function is exactly what the policy prohibits. The gate refuses on the function,
and names the tool only because that is how people describe what they want.

**The supported path exists:** LinkedIn's own scheduler for posts, and LinkedIn's
Marketing Developer Platform for partners with API access. If a workflow can be
done through those, it is fine.

## 3. What actually triggers a restriction

LinkedIn does not publish its enforcement thresholds. Observable patterns from
LinkedIn's own Help documentation on account restrictions and from widespread
reporting:

| Trigger | Why it fires |
|---|---|
| High invitation volume with low acceptance | The signature of untargeted bulk invites. Acceptance rate is the discriminator, not volume alone. |
| Many "I don't know this person" / spam reports | Recipient-side signal, and the most damaging one. |
| Machine-regular activity patterns | Constant per-hour rates, activity at 03:00 local, identical intervals. |
| Identical message or comment text at volume | Directly matches the "inauthentic engagement" language. |
| Detected automation extension | Automated detection of the prohibited-software class. |
| Profile data inconsistent with a real person | Stock photo, no history, sudden high-volume activity. |

The practical read: **restrictions correlate with looking automated more than
with volume itself.** A person sending 20 genuinely personal invitations a week
for a year is invisible. A person sending 200 identical ones in a day is not.

## 4. Rate limits worth knowing (🟡 observed, not published)

- **Connection invitations:** a weekly limit widely observed around 100, adjusted
  per account. **Pending invitations count against it**, so a backlog of
  un-actioned invites silently shrinks the allowance.
- **Withdrawn invitations** cannot be re-sent to the same person for roughly
  three weeks.
- **Messaging:** no published cap for first-degree connections; InMail credits
  are metered by subscription.

`outreach_volume_guard.py` uses conservative working numbers and says explicitly
that they are observations.

## 5. Content rules that cost reach rather than the account

The Professional Community Policies commit LinkedIn to reducing distribution of
several content classes. Relevant to organic creators:

- **Engagement bait** — "comment X for the guide", "like if you agree", "tag
  three people". Explicitly named.
- **Spam and unsolicited commercial content**, including repetitive posting.
- **Misleading or false content**, which for a professional audience includes
  fabricated metrics and invented case studies.

These do not usually restrict an account. They make the work not work, which for
a compounding organic strategy is nearly as bad.

## 6. Things this plugin refuses even where LinkedIn permits them

Three refusals are editorial rather than legal, and they are held anyway:

1. **Fabricated proof.** Inventing a metric, a client, or a testimonial. Legal
   exposure aside (FTC endorsement rules apply to testimonials in many
   jurisdictions), a professional audience contains people who can check.
2. **Ghostwriting an executive's account without their knowledge.** Ghostwriting
   with the account holder's review is normal and fine; the account holder is the
   author of record either way, which means they have to have read it.
3. **Posting confidential or identifying detail about employers, clients, or
   individuals without consent.** Employment agreements, NDAs, and sector rules
   (financial promotion, medical claims, securities disclosure) sit outside
   LinkedIn's policies entirely and bind you anyway.

## 7. Regional obligations the plugin surfaces but cannot resolve

- **GDPR / UK GDPR** — sending unsolicited B2B messages, and any processing of
  contact data outside LinkedIn, has a legal basis question attached. Scraping
  member data to build a list has a much harder one.
- **EU Digital Services Act** and comparable regimes — platform transparency and
  reporting obligations that affect what recourse you have, not what you may do.
- **FTC Endorsement Guides** (US) and equivalents — disclosure obligations for
  paid or incentivised endorsements, including on personal profiles.

Where any of these are in play, the answer is a named human — legal, compliance,
or the client — not a tool.

---

## Sources

1. LinkedIn. **User Agreement**, §8.2 "Don'ts."
   linkedin.com/legal/user-agreement
2. LinkedIn Help. **"Prohibited software and extensions."**
   linkedin.com/help/linkedin/answer/a1341387
3. LinkedIn Help. **"Automated activity on LinkedIn."**
   linkedin.com/help/linkedin/answer/a1340567
4. LinkedIn Help. **"Account restrictions."**
   linkedin.com/help/linkedin/answer/a1340522
5. LinkedIn. **Professional Community Policies.**
   linkedin.com/legal/professional-community-policies — authenticity, spam,
   engagement bait, misinformation.
6. LinkedIn. **Marketing Developer Platform** documentation — the supported
   programmatic path, and the scope it is actually granted for.
7. US Federal Trade Commission. **Guides Concerning the Use of Endorsements and
   Testimonials in Advertising** (16 CFR Part 255) — why an invented testimonial
   is a legal problem and not only an editorial one.

---

**The one-line version:** you can build a serious LinkedIn presence entirely
inside the rules, it takes longer than the shortcuts promise, and the shortcuts
put the compounding asset at risk to save a few months. That trade is bad
arithmetic, and it is the reason this plugin refuses rather than warns.

## assets/linkedin_operating_agreement.md (inlined)

# LinkedIn Operating Agreement

One page. Read it before the first post; it decides what this work can and cannot be.

---

## What this plugin will do

- Audit and rewrite your profile, headline, and About section.
- Build a positioning brief, content pillars, a cadence you can hold, and a newsletter plan.
- Draft, lint, and repurpose posts in any native format.
- Build a commenting roster and write outreach messages one person at a time.
- Analyse your own exported post data and refuse to over-conclude from it.

## What it will never do

- **Log into LinkedIn.** It holds no credentials and makes no API calls.
- **Send anything.** No posts, invitations, messages, comments, or likes. Every output is
  text you paste yourself.
- **Scrape.** No profile data, no post data, no email finding, no list building.
- **Automate activity.** No scheduling tools that act as you, no browser extensions, no
  named third-party automation platforms.
- **Join or simulate an engagement pod.**
- **Invent a number, a client, a result, a credential, or a quote.**

Those are not preferences. Automated activity, scraping, and inauthentic engagement are
prohibited by LinkedIn's User Agreement §8.2, and a restricted account ends a compounding
asset that took months to build.

---

## What you are agreeing to

**1. You are the author of record.**
Your name is on it. You read every line before it publishes, and you cut anything you would
not say out loud in a room of peers. Drafting help is normal; unread output is how people
end up publishing something untrue about their own work.

**2. Every claim is one you can substantiate.**
A real number, a bounded range, or a qualitative statement. If the proof does not exist yet,
the post is about the process — which is a legitimate post and it ages better than the
alternative.

**3. You check what you are allowed to say.**
Employment agreement, client NDA, and any sector rules (financial promotion, medical claims,
securities disclosure) sit outside LinkedIn's policies and bind you anyway. Named third
parties should consent.

**4. You will hold a cadence you can actually pay for.**
Priced from a bad week, not a good one. A cadence abandoned in week five is worse than one
never started, because the abandonment is visible on your profile.

**5. You measure the outcome, not the applause.**
The 90-day criteria are things another person could verify: conversations you did not start,
specific references, invitations. Follower count is not on the list.

---

## What you should expect

| | |
|---|---|
| **First visible change** | Profile fixes, same day |
| **First reliable signal** | 6-8 weeks of consistent posting and commenting |
| **Enough data to analyse** | 10+ posts, and even then descriptively |
| **Enough data to test a hypothesis** | 20-60 posts, often more than a quarter allows |
| **A pattern you can act on** | Usually later than you want, and the honest answer in the meantime is "not yet" |

This is slower than the shortcuts promise. The shortcuts put the account at risk to save a
few months, and that is bad arithmetic.

---

## Signature

- Objective (one of six): ______________________
- Audience (specific enough to exclude someone): ______________________
- Minutes per week I will protect: ______
- Two things I will not post about: ______________________
- Date: ______________________

## scripts/linkedin_goal_router.py (inlined — save as linkedin_goal_router.py to run)

```python
#!/usr/bin/env python3
"""linkedin_goal_router.py — deterministic lane classifier for the linkedin domain.

Scores a LinkedIn goal against the five sub-skill lanes using the same two-signal
threshold discipline as the commercial / research-ops / product-team orchestrators.
Emits a routing decision an agent can branch on mechanically instead of guessing.

Exit codes:
  0  confident route emitted (route_to set)
  2  ambiguous — ask ONE clarifying question naming the top two lanes
  3  no signal — do not guess; ask the user to restate the goal with a deliverable

Stdlib only. Deterministic: same text in, same route out.
"""

import argparse
import json
import sys

SIGNALS = {
    "PROFILE": {
        "skill": "linkedin-profile",
        "path": "marketing/linkedin/skills/linkedin-profile",
        "keywords": [
            "profile", "headline", "about section", "about me", "summary section",
            "banner", "featured section", "experience section", "bio", "tagline",
            "profile photo", "skills section", "recommendations", "open to work",
            "creator mode", "custom url", "profile audit", "optimize my profile",
        ],
    },
    "STRATEGY": {
        "skill": "linkedin-strategy",
        "path": "marketing/linkedin/skills/linkedin-strategy",
        "keywords": [
            "strategy", "content pillars", "pillar", "positioning", "cadence",
            "posting schedule", "how often should i post", "calendar", "editorial calendar",
            "newsletter", "thought leadership", "career change", "career transition",
            "personal brand", "audience", "niche", "90 day", "quarter", "roadmap",
            "goals", "objective", "grow my following", "grow an audience",
        ],
    },
    "CONTENT": {
        "skill": "linkedin-content",
        "path": "marketing/linkedin/skills/linkedin-content",
        "keywords": [
            "write a post", "draft a post", "post idea", "post ideas", "hook",
            "carousel", "document post", "pdf post", "story post", "how-to post",
            "opinion post", "listicle", "caption", "video script", "poll",
            "article", "repurpose", "turn this into", "rewrite this post",
            "edit my post", "review my post", "first line", "content", "copy",
        ],
    },
    "ENGAGEMENT": {
        "skill": "linkedin-engagement",
        "path": "marketing/linkedin/skills/linkedin-engagement",
        "keywords": [
            "comment", "commenting", "reply", "replies", "dm", "message",
            "connection request", "connection note", "invite", "inmail", "outreach",
            "networking", "cold message", "follow up", "who should i engage",
            "engagement strategy", "groups", "community", "reach out", "warm intro",
        ],
    },
    "ANALYTICS": {
        "skill": "linkedin-analytics",
        "path": "marketing/linkedin/skills/linkedin-analytics",
        "keywords": [
            "analytics", "analyze my posts", "which posts", "performance",
            "impressions", "engagement rate", "reach dropped", "what's working",
            "what is working", "export", "benchmark", "pattern", "why did this post",
            "top posts", "experiment", "test", "measure", "metrics", "dashboard",
            "followers gained", "profile views",
        ],
    },
}

# Cross-lane dependencies used when the router says ASK or when a lane is chosen:
# these are stated as prerequisites, not silently chained.
PREREQS = {
    "CONTENT": ("STRATEGY", "Posts without pillars are noise. If no positioning brief exists, "
                            "offer linkedin-strategy first — but never chain silently."),
    "ANALYTICS": ("CONTENT", "Pattern mining needs a body of posts. Under ~20 posts, the honest "
                             "answer is 'not enough data yet' — say so rather than fitting noise."),
    "ENGAGEMENT": ("PROFILE", "Comments and DMs drive profile visits. A weak headline wastes "
                              "every visit engagement earns."),
}

SAMPLE_GOAL = ("I'm moving from backend engineering into developer advocacy and want to build "
               "a real audience over the next two quarters — what should I be posting about, "
               "and how often?")


def score(text: str) -> dict:
    low = text.lower()
    scores, hits = {}, {}
    for lane, spec in SIGNALS.items():
        matched = [kw for kw in spec["keywords"] if kw in low]
        scores[lane] = len(matched)
        hits[lane] = matched
    return {"scores": scores, "hits": hits}


def decide(scores: dict) -> dict:
    ranked = sorted(scores.items(), key=lambda kv: (-kv[1], kv[0]))
    (top_lane, top), (second_lane, second) = ranked[0], ranked[1]
    if top == 0:
        return {"decision": "NO_SIGNAL", "exit": 3}
    if top >= 2 and (second == 0 or top >= 2 * second):
        return {"decision": "ROUTE", "lane": top_lane, "exit": 0}
    candidates = [top_lane] + ([second_lane] if second > 0 else [])
    return {"decision": "ASK", "candidates": candidates, "exit": 2}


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
        description="Deterministic lane router for LinkedIn goals "
                    "(route=0 / ask=2 / no-signal=3).")
    src = ap.add_mutually_exclusive_group()
    src.add_argument("--text", help="Goal or inquiry text to classify.")
    src.add_argument("--input", help="Read goal text from a file ('-' for stdin).")
    ap.add_argument("--output", choices=["json", "human"], default="json")
    ap.add_argument("--sample", action="store_true",
                    help="Classify a built-in sample goal and exit.")
    args = ap.parse_args()

    if args.sample:
        text = SAMPLE_GOAL
    elif args.text:
        text = args.text
    elif args.input:
        text = _read_input(args.input)
    else:
        ap.error("one of --text, --input, or --sample is required")

    result = score(text)
    verdict = decide(result["scores"])
    out = {
        "goal": text.strip()[:300],
        "scores": {k: v for k, v in result["scores"].items() if v},
        "decision": verdict["decision"],
        "policy_gate": ("Run linkedin_policy_gate.py on the same text before drafting anything. "
                        "A REFUSE there outranks any route here."),
    }

    if verdict["decision"] == "ROUTE":
        lane = verdict["lane"]
        out["route_to"] = SIGNALS[lane]["skill"]
        out["skill_path"] = SIGNALS[lane]["path"]
        out["matched_signals"] = result["hits"][lane]
        if lane in PREREQS:
            prereq_lane, why = PREREQS[lane]
            out["prerequisite"] = {
                "lane": SIGNALS[prereq_lane]["skill"],
                "why": why,
                "rule": "Offer it as a question. Never chain silently.",
            }
    elif verdict["decision"] == "ASK":
        out["candidates"] = [
            {"lane": lane, "skill": SIGNALS[lane]["skill"], "score": result["scores"][lane]}
            for lane in verdict["candidates"]
        ]
        out["instruction"] = ("Ask ONE clarifying question naming both candidate lanes, with a "
                              "recommended answer and the reason. Never guess silently.")
    else:
        out["instruction"] = ("No lane signal. Ask the user what they want to walk away with — "
                              "a rewritten profile, a posting plan, a drafted post, an outreach "
                              "message, or a read on their numbers. Do not route on fuzz.")

    if args.output == "json":
        print(json.dumps(out, indent=2))
    else:
        print(f"Decision: {out['decision']}")
        if "route_to" in out:
            print(f"Route to: {out['route_to']}  ({out['skill_path']})")
            print(f"Signals : {', '.join(out['matched_signals'])}")
            if "prerequisite" in out:
                print(f"Prereq  : {out['prerequisite']['lane']} — {out['prerequisite']['why']}")
        elif "candidates" in out:
            print("Ambiguous: " + " vs ".join(c["skill"] for c in out["candidates"]))
            print(out["instruction"])
        else:
            print(out["instruction"])
        print(f"\nPolicy  : {out['policy_gate']}")
    return verdict["exit"]


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/linkedin_policy_gate.py (inlined — save as linkedin_policy_gate.py to run)

```python
#!/usr/bin/env python3
"""linkedin_policy_gate.py — refuse LinkedIn tactics that break the User Agreement.

Every lane in the `linkedin` plugin passes through this gate before any drafting
work happens. It classifies a described tactic against LinkedIn's User Agreement
(§8.2 "Don'ts"), the Prohibited Software and Extensions policy, and the
Professional Community Policies, then returns ALLOW / CONSTRAIN / REFUSE.

The point is not legal advice. The point is that an account restriction ends the
organic-growth project, so the tactics that risk one are refused up front instead
of drafted and regretted. A REFUSE always names the rule and offers the compliant
substitute — this gate never just says no.

Deterministic: same text in, same verdict out. Stdlib only. No network calls,
no LinkedIn API access, nothing is ever sent anywhere.

Exit codes:
  0  ALLOW      — nothing in the request trips a rule; proceed
  3  CONSTRAIN  — allowed, but only under the named constraints (proceed and honor them)
  4  REFUSE     — breaks a named rule; do not draft it, offer the substitute instead

Usage:
  python3 linkedin_policy_gate.py --text "auto-connect with 500 recruiters a week"
  python3 linkedin_policy_gate.py --input plan.md --output human
  python3 linkedin_policy_gate.py --sample
"""

import argparse
import json
import re
import sys

# ---------------------------------------------------------------------------
# Refusal rules. Each carries the policy anchor and the compliant substitute,
# because a gate that only blocks teaches the user nothing.
# ---------------------------------------------------------------------------
REFUSE_RULES = [
    {
        "id": "P1-AUTOMATION",
        "title": "Automated activity on LinkedIn",
        "anchor": "LinkedIn User Agreement §8.2 (bots/automated methods to access the "
                  "Services, add contacts, send messages, create/comment/like/share posts)",
        "patterns": [
            r"\bauto[- ]?(connect|invite|dm|message|like|comment|follow|endorse|post|apply)\w*",
            r"\bautomat(e|ed|ing|ion)\b(?!.{0,40}\bis (prohibited|banned|against)\b)",
            r"\bbot\b", r"\bbots\b", r"\bheadless browser\b", r"\bselenium\b", r"\bpuppeteer\b",
            r"\bbrowser (extension|plugin|add-?on)\b.{0,40}\b(linkedin|connect|message)\b",
            r"\bscript that (logs? in|clicks?|sends?|connects?)\b",
        ],
        "exemptions": [
            {
                # P7's own substitute names native LinkedIn scheduling as the supported
                # path, so refusing "auto-post with LinkedIn's scheduler" contradicted
                # this gate's own advice. The exemption covers POSTING only: LinkedIn's
                # scheduler publishes posts, it does not connect, message, like or follow,
                # so those matches still refuse even in the same sentence.
                "signal": r"\b(linkedin'?s?\s+)?(own|native|built[-\s]?in)\b[^.]{0,40}\bschedul\w*"
                          r"|\bnative\b[^.]{0,20}\bschedul\w*"
                          r"|\blinkedin'?s?\s+schedul\w*",
                "excuses": r"^auto[-\s]?(post|publish|schedul)\w*$",
                "why": "LinkedIn's own scheduling feature — the supported path named in P7.",
            },
            {
                # Same endorsed action reached through the other P1 pattern:
                # "automate posting with LinkedIn's native scheduler" matches
                # \bautomat(e|ed|ing|ion)\b and yields the bare snippet "automate".
                # That token is far too generic to exempt on the signal alone - "use
                # the native scheduler and automate my DMs" would sail through - so
                # this one also requires posting language immediately after the
                # matched word. "automate my DMs" keeps refusing.
                "signal": r"\b(linkedin'?s?\s+)?(own|native|built[-\s]?in)\b[^.]{0,40}\bschedul\w*"
                          r"|\bnative\b[^.]{0,20}\bschedul\w*"
                          r"|\blinkedin'?s?\s+schedul\w*",
                "excuses": r"^automat(e|es|ed|ing|ion)$",
                "context": r"\b(post|posts|posting|publish\w*|content|updates?)\b",
                "why": "LinkedIn's own scheduling feature, applied to posting.",
            },
        ],
        "substitute": "Do the same volume by hand on a capped schedule. "
                      "`linkedin-engagement/scripts/outreach_volume_guard.py` sizes a manual "
                      "cadence you can actually sustain; the plugin drafts the text, you press send.",
    },
    {
        "id": "P2-SCRAPING",
        "title": "Scraping or bulk-copying member data",
        "anchor": "LinkedIn User Agreement §8.2 (crawlers/scrapers to copy profiles or other "
                  "data) + Prohibited Software and Extensions policy",
        "patterns": [
            r"\bscrap(e|ed|er|ing)\b", r"\bcrawl(er|ing)?\b",
            r"\b(harvest|extract|mine)\b.{0,30}\b(email|profile|contact|lead|member)s?\b",
            r"\bexport\b.{0,25}\b(connections?|leads?|profiles?|members?)\b.{0,25}\b(list|database|csv)\b",
            r"\bemail finder\b", r"\bfind (their|his|her) email\b",
            r"\bbuild(ing)? a (lead )?(list|database)\b.{0,30}\bfrom linkedin\b",
        ],
        "exemptions": [
            {
                # This rule's own substitute tells the user to run LinkedIn's export of
                # their own data, so refusing "export my connections list as a csv" told
                # them not to do the thing it recommends. Scoped tightly: only an EXPORT
                # match, only of the user's own connections/contacts/network/data. A
                # leads or member-profile database is not the self-export and still
                # refuses, as does any scrape/crawl/harvest match in the same text.
                "signal": r"\b(my|our|your)\s+own\b"
                          r"|\bget a copy of (my|our|your) data\b"
                          r"|\bdata privacy\b"
                          r"|\bexport\b[^.]{0,20}\b(my|our|your)\b",
                "excuses": r"^export\b.*\b(connections?|contacts?|network|data)\b",
                "why": "LinkedIn's own export of your own data — the substitute this rule "
                       "recommends.",
            },
        ],
        "substitute": "Use LinkedIn's own export of YOUR data (Settings → Data privacy → "
                      "Get a copy of your data) and LinkedIn-native search. Analytics work in "
                      "this plugin runs on your own exported post/profile stats, never on "
                      "other members' data.",
    },
    {
        "id": "P3-INAUTHENTIC",
        "title": "Inauthentic engagement (pods, bought signals)",
        "anchor": "LinkedIn User Agreement §8.2 (drive inauthentic engagement) + Professional "
                  "Community Policies (be authentic / no fake engagement)",
        "patterns": [
            r"\b(engagement|comment|like|linkedin) ?pod\b", r"\bpods?\b(?=.{0,30}\b(join|run|group)\b)",
            # The lookahead above only fires noun-before-verb ("pods to join"); the common
            # phrasing is verb-first ("join a pod"), which it structurally cannot match.
            r"\b(join|joining|run|running|start|starting|invite[sd]? me to)\b.{0,20}\bpods?\b",
            r"\bbuy(ing)? (followers?|likes?|comments?|connections?|views?|impressions?)\b",
            r"\b(fake|paid|bought|purchased) (followers?|engagement|likes?|comments?)\b",
            r"\bengagement (group|ring|circle|exchange|swap)\b",
            r"\blike[- ]?for[- ]?like\b", r"\bcomment[- ]?for[- ]?comment\b",
        ],
        "substitute": "Build a real reciprocity list instead: "
                      "`linkedin-engagement/scripts/comment_target_planner.py` picks accounts "
                      "whose audience overlaps yours and budgets genuine daily comments. Slower, "
                      "and it survives an audit.",
    },
    {
        "id": "P4-IDENTITY",
        "title": "Fake identity, duplicate accounts, impersonation",
        "anchor": "LinkedIn User Agreement §8.2 (create a false identity, misrepresent your "
                  "identity, use another's account) + Professional Community Policies",
        "patterns": [
            r"\bfake (profile|account|persona|identity)\b",
            r"\b(second|burner|dummy|alt|multiple) (linkedin )?accounts?\b",
            r"\bimpersonat(e|ing|ion)\b",
            r"\bpretend(ing)? to be\b", r"\bpose as\b",
            r"\bghost(write|writing)\b.{0,30}\bwithout\b.{0,20}\b(disclos|know)\w*",
            r"\bpost as (?:my|the) (ceo|founder|boss|client)\b.{0,40}\bwithout\b",
        ],
        "substitute": "One real profile, your real name. Ghostwriting for an executive is fine "
                      "when that executive knows and approves every post — the account holder is "
                      "the author of record.",
    },
    {
        "id": "P5-BULK-MESSAGING",
        "title": "Bulk or unsolicited mass messaging or posting",
        "anchor": "LinkedIn User Agreement §8.2 (send or redirect messages by automated means; "
                  "spam) + Professional Community Policies (no spam/unsolicited commercial content)",
        "patterns": [
            r"\b(mass|bulk|blast|spray)\b.{0,20}\b(dm|message|inmail|invite|connection)s?\b",
            r"\b(dm|message|inmail)\b.{0,20}\b(everyone|all my connections|the whole list|1000|500)\b",
            r"\bsend the same (message|dm|note) to\b",
            r"\bcopy[- ]?paste\b.{0,25}\b(dm|message|outreach)\b.{0,25}\b(everyone|all|hundreds)\b",
            r"\bdrip (campaign|sequence)\b.{0,30}\blinkedin\b",
            # Unsolicited bulk POSTING, not just messaging. Before the P1 exemption
            # existed, "auto-post to 50 groups without permission" was refused only
            # incidentally, because P1 refused every automation word. Now that native
            # scheduling is correctly allowed, the spam itself needs its own rule -
            # otherwise fixing the self-contradiction quietly permitted the spam.
            r"\bpost\w*\b[^.]{0,40}\b(to|in|into|across)\b[^.]{0,20}\b\d{2,}\b[^.]{0,20}"
            r"\b(groups?|communities|forums?|subreddits?)\b",
            r"\b(spam|blast|dump)\w*\b[^.]{0,30}\b(groups?|communities|feeds?)\b",
            r"\bwithout permission\b[^.]{0,40}\b(post|group|share|promot)\w*"
            r"|\b(post|group|share|promot)\w*[^.]{0,40}\bwithout permission\b",
        ],
        "substitute": "Per-person messages with a specific reason, sent by hand, under a weekly "
                      "cap. `outreach_message_builder.py` refuses a template with no "
                      "person-specific line for exactly this reason. For groups: post where "
                      "you are a participating member, on a cadence "
                      "`cadence_planner.py` says you can sustain, and only where the group's "
                      "own rules allow it.",
    },
    {
        "id": "P6-FABRICATION",
        "title": "Fabricated credentials, metrics, or social proof",
        "anchor": "LinkedIn User Agreement §8.2 (post inaccurate information) + Professional "
                  "Community Policies (no false or misleading content); FTC endorsement rules "
                  "apply to testimonials",
        "patterns": [
            r"\b(make up|invent|fabricate|fake)\b.{0,30}\b(metric|number|result|case study|"
            r"testimonial|client|revenue|stat|credential|degree|certification)s?\b",
            r"\b(inflate|exaggerate)\b.{0,25}\b(number|revenue|result|headcount|arr|mrr)s?\b",
            r"\bpretend (i|we) (have|had|built|grew|raised)\b",
            r"\bsay (i|we) (have|had) \d+.{0,20}\b(clients?|customers?|users?)\b.{0,25}\bwe don'?t\b",
        ],
        "substitute": "Use a real number, a bounded range, or a qualitative claim. "
                      "If the proof does not exist yet, the post is about the process, not the "
                      "result — that is a legitimate post and it ages well.",
    },
    {
        "id": "P7-PROHIBITED-TOOLS",
        "title": "Named third-party automation tools",
        "anchor": "LinkedIn Help — Prohibited Software and Extensions (third-party software that "
                  "scrapes, modifies, or automates activity on LinkedIn is not permitted)",
        "patterns": [
            r"\b(dux[- ]?soup|phantom ?buster|expandi|linked ?helper|meet ?alfred|waalaxy|"
            r"octopus ?crm|lempod|zopto|we[- ]?connect|prospectin|salesflow|closely|"
            r"linkedin ?helper|texau|captain ?data)\b",
        ],
        "substitute": "Native LinkedIn scheduling and LinkedIn's own Marketing Developer "
                      "Platform partners are the supported path. This plugin never logs into "
                      "your account at all — it hands you text.",
    },
]

# ---------------------------------------------------------------------------
# Constraint rules. Legitimate tactics that go wrong at volume or without a
# disclosure. These proceed, but the constraint is printed and must be honored.
# ---------------------------------------------------------------------------
CONSTRAIN_RULES = [
    {
        "id": "C1-OUTREACH-VOLUME",
        "title": "Manual outreach at campaign scale",
        "patterns": [
            r"\b(outreach|connection request|invite|cold dm|cold message|inmail)\b",
            r"\bnetworking (campaign|push|sprint)\b",
        ],
        "constraint": "Manual send only, one person at a time, every message carrying a line "
                      "that could only have been written for that person. Run "
                      "`outreach_volume_guard.py` before sending — LinkedIn enforces an "
                      "invitation limit (roughly 100/week for most accounts) and withdrawn "
                      "invites still count against it.",
    },
    {
        "id": "C2-ENGAGEMENT-BAIT",
        "title": "Engagement bait",
        "patterns": [
            r"\bcomment ['\"][\w ]{1,24}['\"]\s*(below|and i'?ll|to get|for the|if you)\b",
            r"\bcomment ['\"]?\w{1,14}['\"]? below\b",
            r"\band i'?ll (dm|send) (you )?(the|it|a|my)\b",
            r"\b(like|repost|share) (this )?if you\b",
            r"\bagree\?\s*$", r"\btag (someone|3|three|a friend)\b",
            r"\bdm me ['\"]\w+['\"]\b",
        ],
        "constraint": "LinkedIn's Professional Community Policies name engagement bait as "
                      "content it demotes. Ask a real question the post has earned instead — "
                      "`post_linter.py` flags bait patterns as blocking findings.",
    },
    {
        "id": "C4-EMPLOYER-CONTEXT",
        "title": "Posting about an employer, client, or regulated topic",
        "patterns": [
            r"\b(my employer|my company|our client|my client|internal|confidential|"
            r"under nda|customer data|patient|clinical|financial advice|investment advice)\b",
            r"\b(layoff|acquisition|funding round|earnings)\b",
        ],
        "constraint": "Check the employment agreement, the client NDA, and any sector rules "
                      "(financial promotion, medical claims, securities disclosure) before "
                      "posting. Named third parties should consent. When unsure, describe the "
                      "pattern without the identifying detail.",
    },
]

# Always returned, on every verdict. These are not triggered by wording — they
# hold for every piece of LinkedIn work this plugin produces.
STANDING_CONSTRAINTS = [
    "Author of record: the account holder publishes it, so the account holder reads "
    "every line. Cut anything you would not say out loud in a room of peers.",
    "Nothing is auto-sent. This plugin has no LinkedIn credentials and makes no API "
    "calls; every output is text you paste and post yourself.",
    "No claim you cannot substantiate. A real number, a bounded range, or a "
    "qualitative statement — never a placeholder metric that ships.",
]

SAMPLE_TEXT = ("I want to grow to 20k followers in six months. Plan: use Dux-Soup to "
               "auto-connect with 500 recruiters a week, join a comment pod for the first "
               "90 minutes, and blast the same DM to everyone who accepts.")


def _scan(text: str, rules: list, key: str, exemptions: list) -> list:
    """Match rules against text, dropping matches an exemption explains.

    A rule may carry exemptions so it does not refuse the very substitute it
    recommends. An exemption drops a single matched snippet — never the whole rule
    — so a sentence that mixes an endorsed action with a prohibited one still
    refuses on the prohibited part.
    """
    low = text.lower()
    hits = []
    for rule in rules:
        matched, excused = [], []
        # excused holds dicts, so a `snippet in excused` membership test compares a
        # str against dicts and is always False - the same phrase appearing twice was
        # re-evaluated and reported twice, making exemptions_applied overstate what
        # was found. Track the snippet strings separately.
        excused_snippets: set = set()
        for pat in rule["patterns"]:
            for m in re.finditer(pat, low, re.IGNORECASE):
                snippet = m.group(0).strip()
                if not snippet:
                    continue
                # Every OCCURRENCE is judged on its own position. De-duplicating by
                # snippet text before this call silently dropped the second use of a
                # generic word: "automate posting via the native scheduler, and also
                # automate direct messaging to my whole network" excused the first
                # "automate", then skipped the second as a duplicate, so the mass-DM
                # half was never evaluated and the whole request returned ALLOW.
                # De-duplication is for the display lists only, below.
                reason = _exemption_for(snippet, low, rule.get("exemptions", ()), m.start())
                if reason:
                    if snippet not in excused_snippets:
                        excused_snippets.add(snippet)
                        excused.append({"id": rule["id"], "snippet": snippet, "why": reason})
                elif snippet not in matched:
                    matched.append(snippet)
        # Record exemptions whether or not the rule still fires. Attaching them only
        # to a surviving hit hid them in exactly the case that matters most: when
        # every match is exempted the rule produces no hit at all, so an ALLOW that
        # recognized and excused a prohibited-looking phrase looked identical to one
        # that never matched anything.
        exemptions.extend(excused)
        if matched:
            hit = {
                "id": rule["id"],
                "title": rule["title"],
                "matched": matched[:5],
                "anchor": rule.get("anchor", ""),
                key: rule[key],
            }
            if excused:
                hit["exempted"] = [e["snippet"] for e in excused][:5]
            hits.append(hit)
    return hits


_SENTENCE_SPLIT = re.compile(r"[.!?;\n]")


def _sentence_around(text: str, at: int) -> str:
    """Return the sentence containing offset `at`.

    The signal that makes a match legitimate has to be about THIS action. Searching
    the whole input let an unrelated aside excuse a match elsewhere: "auto-post
    daily to 50 groups without permission... LinkedIn's native scheduler is neat,
    right?" was allowed, because the endorsement in the second sentence excused the
    spam in the first. That turned a refusal into an ALLOW, which is the one
    direction this gate must never move by accident.
    """
    start = 0
    for m in _SENTENCE_SPLIT.finditer(text, 0, at):
        start = m.end()
    end_match = _SENTENCE_SPLIT.search(text, at)
    end = end_match.start() if end_match else len(text)
    return text[start:end]


_CLAUSE_BREAK = re.compile(
    r"[.!?;,\n]|\b(and|but|then|also|plus|while|or|as well as)\b", re.IGNORECASE)


def _clause_after(text: str, at: int, span: int, cap: int = 40) -> str:
    """Return the text just after a match, cut at the first clause boundary.

    `context` exists to require a word IMMEDIATELY after the matched token. A fixed
    character window is not "immediately": it reaches into the next clause, so the
    context belonging to a LATER occurrence could excuse an earlier, unrelated one.
    "automate connects and automate posting via native scheduler" allowed the whole
    request, because the second clause's "posting" fell inside the first
    "automate"'s 40-char window - and adding a period in place of "and" refused it.
    A gate whose verdict turns on incidental phrasing length is not a gate.

    Both bounds apply, whichever is tighter: the clause boundary keeps another
    clause's words out, and the character cap keeps one long unpunctuated clause
    from drifting ("automate connecting with recruiters for my posting campaign").
    """
    window = text[at + span:at + span + cap]
    brk = _CLAUSE_BREAK.search(window)
    return window[:brk.start()] if brk else window


def _exemption_for(snippet: str, text: str, exemptions, at: int = 0) -> str:
    """Return the reason this snippet is exempt, or "" if it is not.

    Two gates always apply: the snippet must be one this exemption can excuse, and
    the signal that makes it legitimate must appear IN THE SAME SENTENCE as the
    match. An exemption may add a third, `context`, which must appear just after the
    matched word - needed where the snippet itself is too generic to exempt safely.

    Sentence scoping costs a false refusal on a legitimate two-sentence phrasing
    ("I use LinkedIn's native scheduler. I auto-post weekly."), which the user can
    rephrase. The alternative cost is a false ALLOW on a prohibited tactic, which
    they cannot detect at all.
    """
    scope = _sentence_around(text, at)
    for ex in exemptions:
        if not re.search(ex["excuses"], snippet, re.IGNORECASE):
            continue
        if not re.search(ex["signal"], scope, re.IGNORECASE):
            continue
        ctx = ex.get("context")
        if ctx and not re.search(ctx, _clause_after(text, at, len(snippet)), re.IGNORECASE):
            continue
        return ex["why"]
    return ""


def evaluate(text: str) -> dict:
    exemptions: list = []
    refusals = _scan(text, REFUSE_RULES, "substitute", exemptions)
    constraints = _scan(text, CONSTRAIN_RULES, "constraint", exemptions)
    if refusals:
        verdict, code = "REFUSE", 4
    elif constraints:
        verdict, code = "CONSTRAIN", 3
    else:
        verdict, code = "ALLOW", 0
    return {
        "verdict": verdict,
        "exit_code": code,
        "refusals": refusals,
        "constraints": constraints,
        "exemptions_applied": exemptions,
        "input_preview": text.strip()[:280],
        "standing_constraints": STANDING_CONSTRAINTS,
        "disclaimer": ("Deterministic pattern check against LinkedIn's published policies, not "
                       "legal advice and not exhaustive. A clean ALLOW does not certify a plan; "
                       "it means nothing in the text tripped a known rule."),
    }


def render_human(result: dict) -> str:
    out = [f"LinkedIn policy gate: {result['verdict']}", "=" * 46]
    if result["refusals"]:
        out.append("\nREFUSED — these break a named LinkedIn rule:\n")
        for r in result["refusals"]:
            out.append(f"  [{r['id']}] {r['title']}")
            out.append(f"      matched : {', '.join(r['matched'])}")
            out.append(f"      rule    : {r['anchor']}")
            out.append(f"      instead : {r['substitute']}\n")
    if result["constraints"]:
        out.append("\nALLOWED UNDER CONSTRAINT — proceed, but honor these:\n")
        for c in result["constraints"]:
            out.append(f"  [{c['id']}] {c['title']}")
            out.append(f"      matched : {', '.join(c['matched'])}")
            out.append(f"      honor   : {c['constraint']}\n")
    if result.get("exemptions_applied"):
        out.append("\nRecognized but exempt — these look like rule matches and are not:\n")
        for e in result["exemptions_applied"]:
            out.append(f"  [{e['id']}] '{e['snippet']}' — {e['why']}\n")
    if result["verdict"] == "ALLOW":
        out.append("\nNothing in this request trips a known rule. Proceed.\n")
    out.append("\nStanding constraints (always apply):")
    for sc in result["standing_constraints"]:
        out.append(f"  - {sc}")
    out.append("")
    out.append(result["disclaimer"])
    return "\n".join(out)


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
        description="Classify a LinkedIn tactic against the User Agreement: "
                    "ALLOW (0) / CONSTRAIN (3) / REFUSE (4).")
    src = ap.add_mutually_exclusive_group()
    src.add_argument("--text", help="The tactic, plan, or request to check.")
    src.add_argument("--input", help="Read the text from a file ('-' for stdin).")
    ap.add_argument("--output", choices=["json", "human"], default="json")
    ap.add_argument("--sample", action="store_true",
                    help="Run the built-in sample (a plan that trips four rules).")
    args = ap.parse_args()

    if args.sample:
        text = SAMPLE_TEXT
    elif args.text:
        text = args.text
    elif args.input:
        text = _read_input(args.input)
    else:
        ap.error("one of --text, --input, or --sample is required")

    result = evaluate(text)
    print(json.dumps(result, indent=2) if args.output == "json" else render_human(result))
    return result["exit_code"]


if __name__ == "__main__":
    sys.exit(main())
```
