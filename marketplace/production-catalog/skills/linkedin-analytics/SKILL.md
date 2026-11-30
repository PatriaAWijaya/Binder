---
name: linkedin-analytics
description: "Use when someone asks why their LinkedIn reach dropped, which posts worked, whether a pattern is real or how to test one. Analyzes posts with post_performance_analyzer.py, mines patterns with pattern_miner.py and plans tests with experiment_planner.py."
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
- `references/evidence_thresholds.md`
- `references/linkedin_metrics_canon.md`
- `assets/example_post_export.csv`
- `assets/measurement_log_template.md`
- `scripts/experiment_planner.py`
- `scripts/pattern_miner.py`
- `scripts/post_performance_analyzer.py`

Save the scripts together in one folder before running them.

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.



References to other skills (paths starting with `../` or naming another skill) are left as written; they resolve to that skill's own staged file in the catalog.


# LinkedIn Analytics — describe honestly, then refuse to over-conclude

The characteristic sentence of LinkedIn analytics is "carousels do 3x better for me", built
on four posts. With engagement as heavy-tailed as it is, four posts will show a 3x difference
between almost any two groups you care to define. These three scripts stop that sentence
becoming a strategy.

**Your own data only.** Nothing is fetched; scraping post or profile data is prohibited by
User Agreement §8.2 and none of this analysis needs it.

## Workflow

**1. Get the export.** LinkedIn Analytics → Post impressions → Export, or Settings → Data
privacy → Get a copy of your data. CSV and JSON both work.

**2. Describe it.** Exit 0 analysed / 2 below the 10-post floor, descriptive only / 3
unusable. Reports median and MAD rather than mean and standard deviation — one breakout post
makes a mean describe a distribution none of your posts belong to — plus Tukey percentile
bands and a 1.5×IQR breakout threshold, so "this did well" has a number behind it.

```bash
python3 the `scripts/post_performance_analyzer.py` section below --input posts.csv --csv --output human
```

**3. Test the pattern they think they see.**

```bash
python3 the `scripts/pattern_miner.py` section below --input posts.json --output human
```

Exit 0 something survived / 2 nothing survived / 3 under 10 posts. Four gates: 5 posts in and
5 out; a 15% relative difference in medians; beating 90% of 2,000 seeded label shuffles; and
a multiple-comparisons accounting of how many candidates would pass on noise alone.

**"Nothing survived" is the most common honest answer and it is a real finding.** Report it
as one. Do not soften it into a hedge that reads like a conclusion.

**4. Turn a survivor into a test.**

```bash
python3 the `scripts/experiment_planner.py` section below --hypothesis "..." --variable "..." \
  --cv 0.45 --effect 0.30 --posts-per-week 2 --max-weeks 12 --output human
```

CV comes from step 2: `1.4826 * MAD / median`. Exit 0 feasible / 2 too long, with the minimum
detectable effect in their window / 3 refused. It will frequently say the test needs more
posts than a quarter allows — **that is the honest answer**, and more useful than a confident
conclusion from retrospective data.

## Rules

- **Under 10 posts, describe; do not conclude.** Say so plainly.
- **A pattern in past posts is a hypothesis.** Retrospective data is confounded — you made
  carousels when you had structured material, on topics you knew best, in weeks you had time.
  No statistics on the same data removes that.
- **Never benchmark against someone else's numbers.** Different denominator, different
  audience, usually a vendor's sample.
- **Follower count is not a success metric.** Track inbound conversations, specific
  references, invitations — the Tier 1 metrics you count by hand.
- **Report the confidence level.** LinkedIn-official 🟢, third-party study 🟡, folklore 🔴.
- **One good post is not evidence.** It is the most common cause of a strategy change and the
  least informative event available.

## Scripts

| Script | Role |
|---|---|
| the `scripts/post_performance_analyzer.py` section below | Median/MAD, percentile bands, IQR outlier fence, per-post BREAKOUT→DUD classification; refuses conclusions below 10 posts. |
| the `scripts/pattern_miner.py` section below | Four-gate permutation test with multiple-comparisons accounting; reports why every rejected candidate failed. |
| the `scripts/experiment_planner.py` section below | Sizes a two-arm posting experiment, names the confounds to hold constant, and writes the falsification condition before the first post. |

## References and assets

- the `references/linkedin_metrics_canon.md` section below — what each number is, what it is not, and which three tiers to track (7 sources)
- the `references/evidence_thresholds.md` section below — the four gates, forking paths, and the uncomfortable arithmetic of LinkedIn A/B tests (7 sources)

- the `assets/example_post_export.csv` section below — a 12-post export in the expected shape
- the `assets/measurement_log_template.md` section below — the Tier 1 outcome log you keep by hand

## Distinct from

- **`marketing-skill/social-media-analyzer`** — cross-platform brand campaign reporting. This
  is one person's own LinkedIn export, with refusals attached.
- **`linkedin-strategy`** — decides what to do next. This says what happened.
- **`product-team/experiment-designer`** — product A/B tests with real traffic; here n is
  posts, and usually too small.

---
**Version:** 1.0.0

## references/evidence_thresholds.md (inlined)

# Evidence Thresholds — why most LinkedIn "insights" are noise

The characteristic sentence of LinkedIn analytics is: "carousels do 3x better for
me." It is usually built on four posts. With engagement as heavy-tailed as it is,
four posts will show a 3x difference between almost any two groups you care to
define — including groups defined by the first letter of the first word.

`pattern_miner.py` exists to kill that sentence before it becomes a strategy.

---

## The four gates

A candidate pattern has to pass all four. Most fail at the first.

### 1. Group size floor — at least 5 in, 5 out
Below five, the median is one or two posts and any difference is a coin flip.
Reported as `NOT_TESTED`, with the counts, because "you do not have enough data
yet" is a real and useful finding.

### 2. Effect floor — 15% relative difference in medians
A statistically detectable 3% difference is not a decision. If you would not
change what you write over it, testing it is a waste of the posts. The floor is
set at the level where a rational person would actually act.

### 3. Permutation test — beat 90% of 2,000 label shuffles
The labels ("carousel" / "not carousel") are shuffled 2,000 times against a fixed
seed, the difference of medians recomputed each time, and the observed difference
must be larger than at least 90% of them.

A permutation test is the right instrument here because it makes **no
distributional assumption**. A t-test assumes something approximately normal;
engagement rate is not. The permutation null asks the only question that matters:
*given these exact numbers, how often would random labelling produce a gap this
big?*

The seed is fixed, so the same data always produces the same verdict. An analysis
tool that returns a different answer on re-run is not an analysis tool.

### 4. Multiple comparisons — count every test, report the expected false positives
This is the gate nobody else implements, and it is the one that catches the most
self-deception.

If you test twenty candidate patterns at α = 0.10, **two will pass on noise
alone**. That is not a flaw in the method; it is what the threshold means. The
miner reports how many candidates reached the test, how many you would expect to
pass by chance, and how many actually did. When those numbers are close, it says
so.

It also skips mirrored candidates: for a two-value attribute, "carousel vs rest"
and "text vs rest" are the same comparison with the sign flipped, and counting
both would double-count it in the accounting.

Gelman and Loken's "garden of forking paths" is the sharper version of the
problem: even without formally testing twenty hypotheses, an analyst who *would
have* tested a different cut had the data looked different is effectively
multiple-testing. The defence is to declare the cuts in advance — which is why
the miner takes a fixed attribute list rather than searching for whatever splits
best.

## Why a found pattern is a hypothesis, not a finding

Everything the miner reports is retrospective. It found a difference in posts you
already wrote, chosen for reasons that correlate with everything else about them:
you probably made carousels when you had structured material, on topics you knew
best, in weeks when you had time.

That is confounding, and no amount of statistics on the same dataset removes it.

The only way to get a finding is a deliberate test: decide the variable in
advance, alternate the arms, hold the confounds constant, and run the window.
`experiment_planner.py` sizes it — and will frequently tell you the test needs
more posts than you can produce in a quarter. **That is an honest answer**, and
it is more useful than a confident conclusion from retrospective data.

## The uncomfortable arithmetic

At a realistic coefficient of variation (0.35-0.6 for most accounts) and a
30% target effect, a two-arm test needs roughly 20-60 posts. At two posts a week,
that is 5-30 weeks.

Which means: **most of the LinkedIn A/B tests people describe are not runnable at
their actual posting volume.** The honest responses are to test only variables
where you expect a large effect, to accept a large minimum detectable effect and
say so, or to stop testing and write the thing you would rather write.

## Things that are not evidence

- **One post that did well.** The single most common cause of a strategy change,
  and the least informative event available. A breakout post tells you a specific
  post worked, in a specific week, with a specific audience state.
- **Comparing this month to last month.** Confounded by season, news cycle,
  audience growth, and LinkedIn product changes, all at once.
- **Someone else's benchmark.** Different denominator, different audience,
  usually a vendor's sample.
- **A pattern that appeared after you went looking for one.** See forking paths
  above.

## What to do instead of measuring more

Post consistently for a quarter against a brief. Track the Tier 1 outcome metrics
by hand — conversations, references, invitations. Re-run the miner every six
weeks and expect it to say "nothing survived" most times, because that is what
honest analysis of a small sample looks like.

The compounding comes from consistency, not from optimisation, and the
optimisation is unavailable at this sample size anyway.

---

## Sources

1. Good, P. **Permutation, Parametric, and Bootstrap Tests of Hypotheses**
   (3rd ed.) — the permutation framework and its distribution-free guarantee.
2. Gelman, A. & Loken, E. **"The Garden of Forking Paths"** (2013) — why
   researcher degrees of freedom produce false positives without any explicit
   p-hacking.
3. Cohen, J. **Statistical Power Analysis for the Behavioral Sciences** (2nd ed.)
   — the two-sample sizing formula used by `experiment_planner.py`, and the case
   for declaring a minimum effect of interest.
4. Tukey, J. **Exploratory Data Analysis** (1977) — robust summaries, and the
   distinction between exploratory and confirmatory analysis that this whole
   document rests on.
5. Ioannidis, J. **"Why Most Published Research Findings Are False."** *PLoS
   Medicine*, 2005 — the relationship between small samples, many tests, and
   false discovery.
6. Benjamini, Y. & Hochberg, Y. **"Controlling the False Discovery Rate."**
   *JRSS-B*, 1995 — the formal treatment of the multiple-comparisons accounting
   the miner reports informally.
7. Taleb, N.N. **Statistical Consequences of Fat Tails** (2020) — why sample
   means and standard deviations mislead for heavy-tailed processes, and why
   medians are used throughout.

## references/linkedin_metrics_canon.md (inlined)

# LinkedIn Metrics Canon — what each number is, and what it is not

LinkedIn gives creators a small set of numbers and almost no definitions. The
result is a advice ecosystem built on metrics whose meaning has changed at least
twice, compared across periods where they meant different things.

This is what each one actually is, and which ones are worth tracking.

---

## The numbers LinkedIn shows you

### Impressions
The count of times a post was rendered in a feed. **Not unique people.** One
person scrolling past your post twice can produce two impressions. LinkedIn has
revised the counting rules (notably around what counts as "viewed") more than
once, without a changelog a creator can read.

Consequence: **compare posts from the same period, not across a year.** A 2024
impression and a 2026 impression are not obviously the same object.

### Members reached
Where available, this is closer to unique people and is the better denominator.
It is not exposed everywhere, which is why engagement rate is usually computed on
impressions.

### Reactions, comments, reposts
Counts of the three interaction types. Reposts split into "repost" and "repost
with your thoughts", which behave differently and are usually reported together.

### Engagement rate
LinkedIn does not publish a single definition, and neither does anyone else
consistently. This plugin uses:

```
engagement_rate = (reactions + comments + reposts) / impressions
```

Stated explicitly because the alternative definitions (including clicks,
including follows, dividing by followers) produce numbers that differ by 3-5x.
**Any benchmark you read elsewhere is on an unknown denominator.** Compare
against your own history, not against a published benchmark.

### Profile views
Weakly attributable and heavily lagged. Useful as a trend across weeks, useless
per post.

### Followers gained
The metric people optimise and should not. It moves for reasons unrelated to
whether the work is working: one post reaching an adjacent audience adds
followers who will never engage again. A quarter of excellent, well-targeted work
can add very few.

---

## What to actually track

Three tiers, in descending reliability.

**Tier 1 — outcome metrics.** Inbound conversations, specific references
("I saw your post on X"), invitations, referrals, qualified enquiries. Counted by
hand, in a note. These are the only numbers tied to the objective, and they are
the ones nobody tracks because they require writing things down.

**Tier 2 — behavioural proxies.** Comment count and comment *share*
(comments / total interactions). A comment costs a reader thirty seconds and a
small reputational exposure; a reaction costs a tap. Comment share is the
cleanest available proxy for whether the work is landing with people who care.

**Tier 3 — reach metrics.** Impressions, engagement rate, followers. Noisy,
redefined without notice, and easy to move in ways that do not serve the
objective. Track them to notice large changes, not to make weekly decisions.

## Why median, not mean

`post_performance_analyzer.py` reports median and MAD (median absolute
deviation), not mean and standard deviation. LinkedIn post performance is
heavy-tailed: a small number of posts reach far outside the normal range, and one
of them drags a mean to a value that describes none of your posts.

The bands the analyzer reports are Tukey's: Q1, Q3, and a 1.5×IQR fence above Q3
for "breakout". This is the standard robust definition of an outlier and it means
"breakout" has a threshold rather than a feeling.

## The floor

The analyzer refuses to characterise a body of work under **10 posts**, and the
pattern miner refuses to test anything under 10.

This is not conservatism. The between-post variance on LinkedIn is routinely
larger than any group difference eight posts could show — which means with eight
posts you can "discover" almost any pattern you go looking for. See
`evidence_thresholds.md`.

## Exporting your own data

LinkedIn provides two routes, both to *your own* data:

- **Analytics → Post impressions → Export** for per-post performance.
- **Settings → Data privacy → Get a copy of your data** for a fuller archive.

Both tools in this skill read these exports. **Nothing is fetched from LinkedIn
and no other member's data is involved** — scraping profiles or post data is
prohibited by User Agreement §8.2, and there is no version of this analysis that
needs it.

## Benchmarks against other people

Don't. Three reasons, any one of which is sufficient:

1. The denominators differ and are usually unstated.
2. Audience composition dominates. A 12% engagement rate on 400 followers who
   all know you personally is not comparable to 2% on 20,000.
3. The published benchmarks come from samples of accounts that opted into being
   measured, usually by a vendor selling to them.

Your own history is the only honest baseline, which is another argument for
posting consistently enough to have one.

---

## Sources

1. LinkedIn Help. **Analytics and post performance** documentation — the
   definitions LinkedIn does publish, and the export path.
2. LinkedIn Help. **"Get a copy of your data"** — the supported self-export.
3. LinkedIn. **User Agreement §8.2** — why analysis here is limited to your own
   exports.
4. Tukey, J. **Exploratory Data Analysis** (1977) — median, IQR, and the 1.5×IQR
   outlier fence used for the band thresholds.
5. Huber, P. & Ronchetti, E. **Robust Statistics** (2nd ed.) — MAD as a robust
   scale estimate, and the 1.4826 consistency constant used to derive CV.
6. Taleb, N.N. **The Black Swan** / **Statistical Consequences of Fat Tails** —
   why sample means are unreliable descriptors for heavy-tailed processes.
7. Nielsen, J. **"The 90-9-1 Rule for Participation Inequality"** (NN/g) — the
   structural reason interaction counts are small and skewed relative to reach.

## assets/example_post_export.csv (inlined)

```csv
date,title,impressions,reactions,comments,reposts,format,pillar,chars
2026-05-04,Onboarding 6 weeks to 4 days,8120,214,63,11,text-post,trust-debt,1450
2026-05-11,dbt exposures rollout,3050,61,9,2,text-post,modelling,620
2026-05-18,Hiring the first analytics engineer,2110,39,6,1,text-post,hiring,540
2026-05-25,Cost teardown carousel,5400,132,28,9,document-carousel,trust-debt,900
2026-06-01,Why we deleted the kickoff call,4300,97,24,5,text-post,trust-debt,1610
2026-06-08,Modelling tradeoffs,1780,28,3,0,text-post,modelling,480
2026-06-15,Analytics engineer job spec,2450,44,11,2,text-post,hiring,700
2026-06-22,Queue time carousel,6900,168,41,14,document-carousel,trust-debt,1100
2026-06-29,Three dbt anti-patterns,3600,74,15,3,document-carousel,modelling,950
2026-07-06,What I got wrong about capacity,5100,121,33,6,text-post,trust-debt,1720
2026-07-13,Interview loop for analytics engineers,1950,31,4,1,text-post,hiring,510
2026-07-20,Freshness SLAs,2800,52,12,2,text-post,modelling,820
```

## assets/measurement_log_template.md (inlined)

# Measurement Log

The Tier 1 metrics — the ones tied to your objective — are not in LinkedIn's analytics. They
have to be written down as they happen, which is why almost nobody has them and why the
people who do can actually tell whether the work is working.

Five minutes a week. Keep it in the repo or wherever the positioning brief lives.

---

## Tier 1 — outcomes (count these by hand)

| Date | What happened | Traceable to | Objective advanced? |
|---|---|---|---|
| | Inbound conversation started by them | post / comment / profile / referral | |
| | Someone referenced a specific post in their first message | | |
| | Invitation (podcast, panel, guest post, talk) | | |
| | Referral or intro offered without asking | | |
| | Qualified enquiry (they named budget, timeline, or a scoped problem) | | |

Attribution is never clean. Record what they said, not what you infer.

## Tier 2 — behavioural proxies (weekly)

| Week | Posts | Median comments/post | Comment share (comments ÷ total interactions) | Notes |
|---|---|---|---|---|
| | | | | |

Comment share is the cleanest available proxy for whether the work lands with people who
care: a comment costs a reader thirty seconds and a small reputational exposure; a reaction
costs a tap.

## Tier 3 — reach (monthly, to notice large changes only)

| Month | Posts | Median impressions | Median engagement rate | Followers | What changed |
|---|---|---|---|---|---|
| | | | | | |

Do not make weekly decisions on these. They are noisy, redefined without notice, and easy to
move in ways that do not serve the objective.

## Quarterly review

Against the 90-day criteria in the positioning brief:

- [ ] Criterion 1: ______ — met / not met
- [ ] Criterion 2: ______ — met / not met
- [ ] Criterion 3: ______ — met / not met

Then three questions:

1. Which pillar produced the **outcomes**, as opposed to the engagement?
2. Did the experimental pillar earn promotion, or should it be replaced?
3. Has the audience description got vaguer? (It always drifts broader. Drag it back.)

## Re-run the tools

```bash
python3 ../scripts/post_performance_analyzer.py --input export.csv --csv --output human
python3 ../scripts/pattern_miner.py --input export.csv --csv --output human
```

Expect `NOTHING_SURVIVED` most times. That is what honest analysis of a small sample looks
like, and it is a finding — not a reason to keep slicing the data until something passes.

## scripts/experiment_planner.py (inlined — save as experiment_planner.py to run)

```python
#!/usr/bin/env python3
"""experiment_planner.py — turn a LinkedIn hypothesis into a test you could actually lose.

A pattern found in past posts is a hypothesis. This sizes the deliberate test:
how many posts per arm, how many weeks that takes at your cadence, what to hold
constant, and — the part that gets skipped — what result would make you abandon
the idea.

Sizing uses the standard two-sample formula with the coefficient of variation of
your own engagement rate:

    n per arm = 2 * (z_alpha/2 + z_beta)^2 * CV^2 / effect^2

Get CV from post_performance_analyzer.py: a robust estimate is
1.4826 * MAD / median. It is typically 0.3-0.6 for an established account and
higher for a new one, which is why honest LinkedIn experiments need more posts
than people expect.

Treat the number as a planning estimate, not inference. Engagement rate is
heavy-tailed and posts are not independent draws — the same week's news moves all
of them. Analyse the result with pattern_miner.py's permutation test rather than
a t-test.

Exit codes:
  0  FEASIBLE     — the test fits the window
  2  TOO_LONG     — does not fit; the minimum detectable effect in the window is returned
  3  REFUSED      — the hypothesis or the effect size is not worth testing

Stdlib only. No network. Deterministic.
"""

import argparse
import json
import math
import sys

# Two-sided z for alpha, one-sided z for power. Small table, no scipy.
Z_ALPHA = {0.20: 1.282, 0.10: 1.645, 0.05: 1.960}
Z_POWER = {0.70: 0.524, 0.80: 0.842, 0.90: 1.282}

MIN_ACTIONABLE_EFFECT = 0.10

CONFOUNDS = [
    "Post at the same time of day in both arms. Time of day and day of week move "
    "engagement more than most of the variables people test.",
    "Alternate arms post by post. Running arm A for a month and arm B for the next month "
    "tests the month, not the variable.",
    "Hold the pillar mix steady. If arm A is all your strongest topic, you measured the topic.",
    "Do not change the profile, headline, or posting cadence mid-test.",
    "Log the arm before you publish, not after. Deciding which arm a post belonged to once "
    "you have seen the numbers is how every informal test goes wrong.",
]

# Chosen to be feasible so the sample shows the full happy path. Note how narrow
# the feasible region is: at CV 0.45 and a 30% target effect this same test needs
# 28 weeks. Most LinkedIn "A/B tests" people describe are not runnable at their
# actual posting volume, and the tool says so rather than pretending otherwise.
SAMPLE = {
    "hypothesis": "Document carousels earn a higher engagement rate than text posts for my audience",
    "variable": "format (document-carousel vs text-post)",
    "baseline_median_er": 0.025,
    "cv": 0.35,
    "effect": 0.40,
    "posts_per_week": 3,
    "max_weeks": 16,
}


def plan(hypothesis: str, variable: str, cv: float, effect: float,
         posts_per_week: float, max_weeks: int, alpha: float, power: float,
         baseline: float) -> dict:
    if not hypothesis.strip() or not variable.strip():
        return {"verdict": "REFUSED", "exit_code": 3,
                "finding": "No hypothesis or no named variable.",
                "fix": "State it as a sentence you could be wrong about: 'X earns a higher "
                       "engagement rate than Y for my audience.' If you cannot say what would "
                       "disprove it, it is a preference, not a hypothesis."}
    if effect < MIN_ACTIONABLE_EFFECT:
        return {"verdict": "REFUSED", "exit_code": 3,
                "finding": f"A {effect:.0%} relative effect is below the "
                           f"{MIN_ACTIONABLE_EFFECT:.0%} floor.",
                "fix": "Test something you would actually change your approach over. Detecting a "
                       "5% difference needs hundreds of posts and would not change a single "
                       "decision when you found it."}
    if cv <= 0:
        return {"verdict": "REFUSED", "exit_code": 3,
                "finding": "Coefficient of variation must be positive.",
                "fix": "Run post_performance_analyzer.py and compute 1.4826 * MAD / median. "
                       "With fewer than 10 posts you do not have a usable CV yet."}

    z_a = Z_ALPHA[alpha]
    z_b = Z_POWER[power]
    n_per_arm = math.ceil(2 * (z_a + z_b) ** 2 * cv ** 2 / effect ** 2)
    total = n_per_arm * 2
    weeks = math.ceil(total / posts_per_week) if posts_per_week > 0 else 10 ** 6

    common = {
        "hypothesis": hypothesis.strip(),
        "variable": variable.strip(),
        "design": {
            "arms": 2, "alpha": alpha, "power": power, "cv": cv,
            "target_relative_effect": effect,
            "baseline_median_engagement_rate": baseline,
            "posts_per_arm": n_per_arm, "total_posts": total,
            "weeks_at_cadence": weeks, "posts_per_week": posts_per_week,
        },
        "hold_constant": CONFOUNDS,
        "analysis_rule": "Analyse with pattern_miner.py (difference of medians, permutation "
                         "test). Do not use a t-test: engagement rate is heavy-tailed and one "
                         "breakout post will carry a mean on its own.",
        "caveat": "Posts are not independent draws — a busy news week moves every arm at once. "
                  "This sizing is a planning aid, not a guarantee of power.",
    }

    if weeks > max_weeks:
        affordable_per_arm = max(1, int(max_weeks * posts_per_week / 2))
        mde = math.sqrt(2 * (z_a + z_b) ** 2 * cv ** 2 / affordable_per_arm)
        return {**common, "verdict": "TOO_LONG", "exit_code": 2,
                "finding": f"{total} posts at {posts_per_week}/week is {weeks} weeks, past the "
                           f"{max_weeks}-week window.",
                "options": [
                    f"Accept a bigger minimum detectable effect: in {max_weeks} weeks you can "
                    f"detect about {mde:.0%} relative, not {effect:.0%}. If a {mde:.0%} "
                    "difference would still change your decision, run it.",
                    "Raise the cadence — but only if the cadence is sustainable for the whole "
                    "window; an abandoned test is worse than none.",
                    "Accept lower power (0.70) and treat the result as directional.",
                    "Do not run it, and pick the option you would rather write anyway. Not every "
                    "question is worth a quarter of your output.",
                ],
                "minimum_detectable_effect_in_window": round(mde, 3),
                "stop_rule": "If you change the plan mid-test, the test is over. Start again or "
                             "accept the result as anecdote."}

    return {**common, "verdict": "FEASIBLE", "exit_code": 0,
            "schedule": f"{n_per_arm} posts per arm, alternating, {posts_per_week}/week — "
                        f"{weeks} weeks.",
            "falsification": f"If the median engagement rate of the {variable.strip()} arm is not "
                             f"at least {effect:.0%} above the other arm at the end of the window, "
                             "the hypothesis failed. Write that down now, before the first post.",
            "stop_rule": [
                "Run the full window. Stopping early because the numbers look good is how a "
                "coin flip becomes a strategy.",
                "One exception: stop if something outside the test changes — a job change, a "
                "viral post, a LinkedIn product change. Then restart rather than salvage.",
            ]}


def render_human(r: dict) -> str:
    if r["verdict"] == "REFUSED":
        return (f"Experiment: REFUSED\n{'=' * 44}\n{r['finding']}\nfix → {r['fix']}")
    d = r["design"]
    lines = [f"Experiment: {r['verdict']}", "=" * 60,
             f"Hypothesis : {r['hypothesis']}",
             f"Variable   : {r['variable']}",
             f"Design     : 2 arms, alpha {d['alpha']}, power {d['power']}, CV {d['cv']}, "
             f"target effect {d['target_relative_effect']:.0%}",
             f"Sample     : {d['posts_per_arm']} posts/arm ({d['total_posts']} total) = "
             f"{d['weeks_at_cadence']} weeks at {d['posts_per_week']}/week", ""]
    if r["verdict"] == "TOO_LONG":
        lines += [r["finding"], "", "Options:"]
        for o in r["options"]:
            lines.append(f"  - {o}")
        lines += ["", f"Stop rule: {r['stop_rule']}"]
    else:
        lines += [f"Schedule   : {r['schedule']}", "",
                  f"Falsification: {r['falsification']}", "", "Stop rule:"]
        for s in r["stop_rule"]:
            lines.append(f"  - {s}")
    lines.append("\nHold constant:")
    for c in r["hold_constant"]:
        lines.append(f"  - {c}")
    lines += ["", r["analysis_rule"], "", r["caveat"]]
    return "\n".join(lines)


def main() -> int:
    ap = argparse.ArgumentParser(
        description="Size a LinkedIn posting experiment "
                    "(feasible=0 / too-long=2 / refused=3).")
    ap.add_argument("--hypothesis", default="", help="The claim, stated so it can fail.")
    ap.add_argument("--variable", default="", help="The one thing that differs between arms.")
    ap.add_argument("--cv", type=float, default=0.0,
                    help="Coefficient of variation of your engagement rate "
                         "(1.4826 * MAD / median from post_performance_analyzer.py).")
    ap.add_argument("--effect", type=float, default=0.30,
                    help="Relative effect you would act on (default 0.30 = 30%%).")
    ap.add_argument("--posts-per-week", type=float, default=2.0)
    ap.add_argument("--max-weeks", type=int, default=12)
    ap.add_argument("--alpha", type=float, choices=sorted(Z_ALPHA), default=0.10)
    ap.add_argument("--power", type=float, choices=sorted(Z_POWER), default=0.80)
    ap.add_argument("--baseline-er", type=float, default=0.0,
                    help="Your median engagement rate, for reference in the output.")
    ap.add_argument("--output", choices=["json", "human"], default="json")
    ap.add_argument("--sample", action="store_true", help="Size a built-in example experiment.")
    args = ap.parse_args()

    if args.sample:
        s = SAMPLE
        result = plan(s["hypothesis"], s["variable"], s["cv"], s["effect"],
                      s["posts_per_week"], s["max_weeks"], 0.10, 0.80,
                      s["baseline_median_er"])
    else:
        if not args.hypothesis:
            ap.error("--hypothesis is required (or use --sample)")
        result = plan(args.hypothesis, args.variable, args.cv, args.effect,
                      args.posts_per_week, args.max_weeks, args.alpha, args.power,
                      args.baseline_er)

    print(json.dumps(result, indent=2) if args.output == "json" else render_human(result))
    return result["exit_code"]


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/pattern_miner.py (inlined — save as pattern_miner.py to run)

```python
#!/usr/bin/env python3
"""pattern_miner.py — test whether an apparent LinkedIn pattern survives a null test.

The standard failure of LinkedIn analytics is a confident sentence built on four
posts: "carousels do 3x better for you". With post engagement as heavy-tailed as
it is, four posts will show a 3x difference between almost any two groups you
care to define.

So this tool tries to kill every candidate pattern before reporting it:

  1. Group size floor — at least 5 posts in the group and 5 outside it.
  2. Effect floor — the median engagement rate must differ by at least 15%
     relative. A statistically detectable 3% difference is not a decision.
  3. Permutation test — labels are shuffled a fixed number of times against a
     fixed seed, and the observed difference must beat at least 90% of the
     shuffles. Same data in, same verdict out.
  4. Multiple-comparisons note — every candidate tested is counted, and the
     expected number of false positives at the chosen threshold is reported
     alongside the number that passed. If you test twenty things at p<0.10, two
     will "pass" on noise alone, and the report says so.

Every rejected candidate is reported with the reason it failed, because "not
enough data yet" is the finding most of the time and it is a useful one.

Input: the same export shape as post_performance_analyzer.py.

Exit codes:
  0  at least one candidate survived
  2  nothing survived — reasons listed per candidate
  3  not enough posts to test anything (under 10)

Stdlib only. No network. Deterministic (fixed seed).
"""

import argparse
import csv
import datetime
import io
import json
import random
import sys

MIN_GROUP = 5
MIN_RELATIVE_EFFECT = 0.15
ALPHA = 0.10
SHUFFLES = 2000
SEED = 20260825
MIN_POSTS = 10

WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]

SAMPLE = [
    {"date": "2026-05-04", "impressions": 8120, "reactions": 214, "comments": 63, "reposts": 11,
     "format": "text-post", "pillar": "trust-debt", "chars": 1450},
    {"date": "2026-05-06", "impressions": 3050, "reactions": 61, "comments": 9, "reposts": 2,
     "format": "text-post", "pillar": "modelling", "chars": 620},
    {"date": "2026-05-11", "impressions": 2110, "reactions": 39, "comments": 6, "reposts": 1,
     "format": "text-post", "pillar": "hiring", "chars": 540},
    {"date": "2026-05-13", "impressions": 5400, "reactions": 132, "comments": 28, "reposts": 9,
     "format": "document-carousel", "pillar": "trust-debt", "chars": 900},
    {"date": "2026-05-18", "impressions": 4300, "reactions": 97, "comments": 24, "reposts": 5,
     "format": "text-post", "pillar": "trust-debt", "chars": 1610},
    {"date": "2026-05-20", "impressions": 1780, "reactions": 28, "comments": 3, "reposts": 0,
     "format": "text-post", "pillar": "modelling", "chars": 480},
    {"date": "2026-05-25", "impressions": 2450, "reactions": 44, "comments": 11, "reposts": 2,
     "format": "text-post", "pillar": "hiring", "chars": 700},
    {"date": "2026-05-27", "impressions": 6900, "reactions": 168, "comments": 41, "reposts": 14,
     "format": "document-carousel", "pillar": "trust-debt", "chars": 1100},
    {"date": "2026-06-01", "impressions": 3600, "reactions": 74, "comments": 15, "reposts": 3,
     "format": "document-carousel", "pillar": "modelling", "chars": 950},
    {"date": "2026-06-03", "impressions": 5100, "reactions": 121, "comments": 33, "reposts": 6,
     "format": "text-post", "pillar": "trust-debt", "chars": 1720},
    {"date": "2026-06-08", "impressions": 1950, "reactions": 31, "comments": 4, "reposts": 1,
     "format": "text-post", "pillar": "hiring", "chars": 510},
    {"date": "2026-06-10", "impressions": 2800, "reactions": 52, "comments": 12, "reposts": 2,
     "format": "text-post", "pillar": "modelling", "chars": 820},
    {"date": "2026-06-15", "impressions": 7400, "reactions": 181, "comments": 47, "reposts": 12,
     "format": "document-carousel", "pillar": "trust-debt", "chars": 1050},
    {"date": "2026-06-17", "impressions": 2300, "reactions": 40, "comments": 5, "reposts": 1,
     "format": "text-post", "pillar": "hiring", "chars": 560},
    {"date": "2026-06-22", "impressions": 6100, "reactions": 149, "comments": 38, "reposts": 10,
     "format": "document-carousel", "pillar": "trust-debt", "chars": 1180},
    {"date": "2026-06-24", "impressions": 2650, "reactions": 47, "comments": 9, "reposts": 2,
     "format": "text-post", "pillar": "modelling", "chars": 760},
]


def median(xs):
    s = sorted(xs)
    n = len(s)
    if not n:
        return 0.0
    mid = n // 2
    return float(s[mid]) if n % 2 else (s[mid - 1] + s[mid]) / 2.0


def _num(row, key, default=0):
    val = row.get(key, default)
    if val in (None, ""):
        return default
    try:
        return float(str(val).replace(",", "").strip())
    except ValueError:
        return default


def prepare(rows: list) -> list:
    out = []
    for r in rows:
        imp = _num(r, "impressions")
        if imp <= 0:
            continue
        inter = sum(_num(r, f) for f in ("reactions", "comments", "reposts"))
        rec = {"er": inter / imp,
               "format": str(r.get("format") or "unspecified"),
               "pillar": str(r.get("pillar") or "unspecified")}
        date = str(r.get("date") or "")
        try:
            rec["weekday"] = WEEKDAYS[datetime.date.fromisoformat(date[:10]).weekday()]
        except (ValueError, IndexError):
            rec["weekday"] = "unspecified"
        chars = _num(r, "chars", 0)
        if chars:
            rec["length"] = ("short (<800)" if chars < 800 else
                             "medium (800-1500)" if chars <= 1500 else "long (>1500)")
        else:
            rec["length"] = "unspecified"
        links = _num(r, "links_in_body", -1)
        rec["link_in_body"] = "unspecified" if links < 0 else ("yes" if links else "no")
        out.append(rec)
    return out


def permutation_p(group_ers, other_ers, observed, rng) -> float:
    pool = group_ers + other_ers
    k = len(group_ers)
    extreme = 0
    for _ in range(SHUFFLES):
        rng.shuffle(pool)
        diff = median(pool[:k]) - median(pool[k:])
        if abs(diff) >= abs(observed):
            extreme += 1
    return (extreme + 1) / (SHUFFLES + 1)


def mine(rows: list, attributes: list) -> dict:
    data = prepare(rows)
    if len(data) < MIN_POSTS:
        return {"verdict": "INSUFFICIENT_DATA", "exit_code": 3, "posts": len(data),
                "floor": MIN_POSTS,
                "finding": f"{len(data)} usable posts. Under {MIN_POSTS} there is nothing to test: "
                           "the between-post variance on LinkedIn swamps any group difference this "
                           "small a sample could show.",
                "instead": "Keep posting on the plan you have and re-run this in six weeks. "
                           "Changing strategy on eight posts is how people end up rewriting their "
                           "approach every month and compounding nothing."}

    rng = random.Random(SEED)
    candidates = []
    mirrored = []
    for attr in attributes:
        values = sorted({d[attr] for d in data if d[attr] != "unspecified"})
        # A two-value attribute is one test, not two: "carousel vs rest" and
        # "text vs rest" are the same comparison with the sign flipped. Testing
        # both would double-count it in the multiple-comparisons accounting.
        if len(values) == 2:
            mirrored.append(f"{attr}: only '{values[0]}' tested — '{values[1]}' is the same "
                            "comparison mirrored")
            values = values[:1]
        for val in values:
            group = [d["er"] for d in data if d[attr] == val]
            other = [d["er"] for d in data if d[attr] != val and d[attr] != "unspecified"]
            entry = {"attribute": attr, "value": val,
                     "n_group": len(group), "n_other": len(other)}
            if len(group) < MIN_GROUP or len(other) < MIN_GROUP:
                entry.update({"verdict": "NOT_TESTED",
                              "reason": f"needs {MIN_GROUP} in and {MIN_GROUP} out; "
                                        f"has {len(group)} and {len(other)}"})
                candidates.append(entry)
                continue
            m_g, m_o = median(group), median(other)
            observed = m_g - m_o
            rel = (m_g - m_o) / m_o if m_o else 0.0
            entry.update({"median_group": round(m_g, 5), "median_other": round(m_o, 5),
                          "relative_effect": round(rel, 3)})
            if abs(rel) < MIN_RELATIVE_EFFECT:
                entry.update({"verdict": "TOO_SMALL",
                              "reason": f"{rel:+.1%} relative difference is under the "
                                        f"{MIN_RELATIVE_EFFECT:.0%} floor — real or not, it is "
                                        "not a reason to change anything"})
                candidates.append(entry)
                continue
            p = permutation_p(list(group), list(other), observed, rng)
            entry["p_value"] = round(p, 4)
            if p < ALPHA:
                entry.update({"verdict": "SUPPORTED",
                              "reason": f"{rel:+.1%} median difference, beat {1 - p:.0%} of "
                                        f"{SHUFFLES} label shuffles"})
            else:
                entry.update({"verdict": "NOT_SUPPORTED",
                              "reason": f"{rel:+.1%} difference, but {p:.0%} of random shuffles "
                                        "produced one as large — this is noise"})
            candidates.append(entry)

    tested = [c for c in candidates if "p_value" in c]
    supported = [c for c in candidates if c["verdict"] == "SUPPORTED"]
    expected_false = round(len(tested) * ALPHA, 1)

    return {
        "verdict": "PATTERNS_FOUND" if supported else "NOTHING_SURVIVED",
        "exit_code": 0 if supported else 2,
        "posts": len(data),
        "method": {"min_group": MIN_GROUP, "min_relative_effect": MIN_RELATIVE_EFFECT,
                   "alpha": ALPHA, "shuffles": SHUFFLES, "seed": SEED,
                   "statistic": "difference of medians, permutation test"},
        "candidates_generated": len(candidates),
        "candidates_tested": len(tested),
        "supported": supported,
        "all_candidates": candidates,
        "mirrored_candidates_skipped": mirrored,
        "independence_note": (
            "Candidates within one attribute are not independent of each other — each group is "
            "tested against the rest of the same posts. Read them as one question about that "
            "attribute, not as several separate findings."),
        "multiple_comparisons_note": (
            f"{len(tested)} candidate(s) reached the test at alpha {ALPHA}. On noise alone you "
            f"would expect about {expected_false} to pass. {len(supported)} did. "
            "This is an accounting of that expectation, not an applied correction: no "
            "Bonferroni or Benjamini-Hochberg adjustment is made to the per-candidate "
            "threshold, so a single passing candidate is weak evidence on its own. "
            + ("Treat these as hypotheses to test deliberately, not as conclusions."
               if len(supported) <= max(1, expected_false)
               else "More passed than chance predicts, which is mild evidence something real is "
                    "here — still worth confirming with a deliberate experiment.")),
        "next_step": "Feed a supported candidate to experiment_planner.py. A pattern found in "
                     "past data is a hypothesis; a pattern that survives a planned test is a "
                     "finding.",
    }


def render_human(r: dict) -> str:
    if r["verdict"] == "INSUFFICIENT_DATA":
        return (f"Pattern mining: INSUFFICIENT_DATA\n{'=' * 46}\n{r['finding']}\n\n"
                f"Instead: {r['instead']}")
    lines = [f"Pattern mining: {r['verdict']}  ({r['posts']} posts)", "=" * 62,
             f"Method: {r['method']['statistic']}, {r['method']['shuffles']} shuffles, "
             f"seed {r['method']['seed']}, alpha {r['method']['alpha']}, "
             f"min effect {r['method']['min_relative_effect']:.0%}, "
             f"min group {r['method']['min_group']}", ""]
    if r["supported"]:
        lines.append("SUPPORTED:")
        for c in r["supported"]:
            lines.append(f"  {c['attribute']}={c['value']}  n={c['n_group']} vs {c['n_other']}  "
                         f"{c['relative_effect']:+.1%}  p={c['p_value']}")
            lines.append(f"    {c['reason']}")
        lines.append("")
    lines.append("All candidates:")
    for c in r["all_candidates"]:
        lines.append(f"  [{c['verdict']:<14}] {c['attribute']}={c['value']:<20} {c['reason']}")
    if r.get("mirrored_candidates_skipped"):
        lines.append("\nSkipped as mirrored:")
        for m in r["mirrored_candidates_skipped"]:
            lines.append(f"  - {m}")
    lines += ["", r["independence_note"], "", r["multiple_comparisons_note"], "", r["next_step"]]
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
        description="Test candidate LinkedIn patterns against a permutation null "
                    "(found=0 / nothing-survived=2 / insufficient-data=3).")
    ap.add_argument("--input", help="Post export file ('-' for stdin).")
    ap.add_argument("--csv", action="store_true", help="Input is CSV rather than JSON.")
    ap.add_argument("--attribute", action="append", default=[],
                    choices=["format", "pillar", "weekday", "length", "link_in_body"],
                    help="Attribute to test. Repeatable. Default: all five.")
    ap.add_argument("--output", choices=["json", "human"], default="json")
    ap.add_argument("--sample", action="store_true", help="Mine a built-in 16-post sample.")
    args = ap.parse_args()

    if args.sample:
        rows = SAMPLE
    elif args.input:
        raw = _read_input(args.input)
        try:
            rows = ([dict(r) for r in csv.DictReader(io.StringIO(raw))] if args.csv
                    else json.loads(raw))
        except (json.JSONDecodeError, csv.Error) as exc:
            print(f"ERROR: could not parse input: {exc}", file=sys.stderr)
            return 4
        if isinstance(rows, dict):
            rows = rows.get("posts") or rows.get("rows") or []
        if not isinstance(rows, list) or any(not isinstance(r, dict) for r in rows):
            print("ERROR: input must be a list of post objects (a bare list of values "
                  "cannot be mined).", file=sys.stderr)
            return 4
    else:
        ap.error("--input or --sample is required")

    attrs = args.attribute or ["format", "pillar", "weekday", "length", "link_in_body"]
    result = mine(rows, attrs)
    print(json.dumps(result, indent=2) if args.output == "json" else render_human(result))
    return result["exit_code"]


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/post_performance_analyzer.py (inlined — save as post_performance_analyzer.py to run)

```python
#!/usr/bin/env python3
"""post_performance_analyzer.py — read your own exported post stats and describe them honestly.

Input is the export LinkedIn gives you for your own content (Analytics → Post
impressions → Export, or the JSON shape below). Nothing is fetched and no other
member's data is involved.

What it does that a spreadsheet does not:

  - engagement rate per post on a consistent denominator, so posts are comparable
  - median and MAD rather than mean and standard deviation, because LinkedIn post
    performance is heavy-tailed and one breakout post drags a mean somewhere
    useless
  - percentile bands and an IQR outlier test, so "this did well" has a threshold
  - an explicit refusal to characterise a body of work under 10 posts

The last one is the point. Ten posts is not enough to conclude anything, and the
tool says so rather than producing a confident-looking table.

Input JSON: [{"date": "2026-05-04", "title": "...", "impressions": 4210,
              "reactions": 88, "comments": 21, "reposts": 4,
              "format": "text-post", "pillar": "trust-debt"}, ...]
CSV with the same column names also works.

Exit codes:
  0  analysed
  2  analysed, but below the 10-post floor — descriptive only, no conclusions
  3  unusable input (no rows, or no impressions column)

Stdlib only. No network.
"""

import argparse
import csv
import io
import json
import sys

MIN_POSTS_FOR_CONCLUSIONS = 10
REQUIRED = ("impressions",)
INTERACTION_FIELDS = ("reactions", "comments", "reposts")

SAMPLE = [
    {"date": "2026-05-04", "title": "Onboarding 6 weeks to 4 days", "impressions": 8120,
     "reactions": 214, "comments": 63, "reposts": 11, "format": "text-post", "pillar": "trust-debt"},
    {"date": "2026-05-11", "title": "dbt exposures rollout", "impressions": 3050,
     "reactions": 61, "comments": 9, "reposts": 2, "format": "text-post", "pillar": "modelling"},
    {"date": "2026-05-18", "title": "Hiring the first AE", "impressions": 2110,
     "reactions": 39, "comments": 6, "reposts": 1, "format": "text-post", "pillar": "hiring"},
    {"date": "2026-05-25", "title": "Cost teardown carousel", "impressions": 5400,
     "reactions": 132, "comments": 28, "reposts": 9, "format": "document-carousel",
     "pillar": "trust-debt"},
    {"date": "2026-06-01", "title": "Why we deleted the kickoff call", "impressions": 4300,
     "reactions": 97, "comments": 24, "reposts": 5, "format": "text-post", "pillar": "trust-debt"},
    {"date": "2026-06-08", "title": "Modelling tradeoffs", "impressions": 1780,
     "reactions": 28, "comments": 3, "reposts": 0, "format": "text-post", "pillar": "modelling"},
    {"date": "2026-06-15", "title": "Analytics eng job spec", "impressions": 2450,
     "reactions": 44, "comments": 11, "reposts": 2, "format": "text-post", "pillar": "hiring"},
    {"date": "2026-06-22", "title": "Queue time carousel", "impressions": 6900,
     "reactions": 168, "comments": 41, "reposts": 14, "format": "document-carousel",
     "pillar": "trust-debt"},
    {"date": "2026-06-29", "title": "Three dbt anti-patterns", "impressions": 3600,
     "reactions": 74, "comments": 15, "reposts": 3, "format": "document-carousel",
     "pillar": "modelling"},
    {"date": "2026-07-06", "title": "What I got wrong about capacity", "impressions": 5100,
     "reactions": 121, "comments": 33, "reposts": 6, "format": "text-post", "pillar": "trust-debt"},
    {"date": "2026-07-13", "title": "Interview loop for AEs", "impressions": 1950,
     "reactions": 31, "comments": 4, "reposts": 1, "format": "text-post", "pillar": "hiring"},
    {"date": "2026-07-20", "title": "Freshness SLAs", "impressions": 2800,
     "reactions": 52, "comments": 12, "reposts": 2, "format": "text-post", "pillar": "modelling"},
]


def median(xs):
    s = sorted(xs)
    n = len(s)
    if not n:
        return 0.0
    mid = n // 2
    return float(s[mid]) if n % 2 else (s[mid - 1] + s[mid]) / 2.0


def percentile(xs, p):
    s = sorted(xs)
    if not s:
        return 0.0
    k = (len(s) - 1) * (p / 100.0)
    lo, hi = int(k), min(int(k) + 1, len(s) - 1)
    return float(s[lo] + (s[hi] - s[lo]) * (k - lo))


def load_rows(raw: str, as_csv: bool) -> list:
    if as_csv:
        return [dict(r) for r in csv.DictReader(io.StringIO(raw))]
    data = json.loads(raw)
    if isinstance(data, dict):
        data = data.get("posts") or data.get("rows") or []
    if not isinstance(data, list):
        raise ValueError(f"expected a list of post objects, got {type(data).__name__}")
    # A bare list of scalars ([1,2,3]) used to reach row.get() and die with an
    # AttributeError traceback instead of a typed exit code.
    bad = next((r for r in data if not isinstance(r, dict)), None)
    if bad is not None:
        raise ValueError(
            f"every row must be an object with an 'impressions' field; found a "
            f"{type(bad).__name__} ({bad!r:.40})"
        )
    return data


def _num(row, key):
    val = row.get(key, 0)
    if val in (None, ""):
        return 0
    try:
        return float(str(val).replace(",", "").strip())
    except ValueError:
        return 0


def analyse(rows: list) -> dict:
    clean = []
    for r in rows:
        imp = _num(r, "impressions")
        if imp <= 0:
            continue
        inter = sum(_num(r, f) for f in INTERACTION_FIELDS)
        clean.append({
            "date": str(r.get("date", "")),
            "title": str(r.get("title", ""))[:80],
            "impressions": int(imp),
            "reactions": int(_num(r, "reactions")),
            "comments": int(_num(r, "comments")),
            "reposts": int(_num(r, "reposts")),
            "interactions": int(inter),
            "engagement_rate": round(inter / imp, 5),
            "comment_share": round(_num(r, "comments") / inter, 3) if inter else 0.0,
            "format": str(r.get("format", "") or "unspecified"),
            "pillar": str(r.get("pillar", "") or "unspecified"),
        })

    if not clean:
        return {"verdict": "UNUSABLE", "exit_code": 3,
                "finding": "No rows with a positive impressions value.",
                "fix": "Export from LinkedIn Analytics → Post impressions → Export, or supply "
                       "JSON with an 'impressions' field per post."}

    ers = [p["engagement_rate"] for p in clean]
    imps = [p["impressions"] for p in clean]
    med = median(ers)
    mad = median([abs(e - med) for e in ers])
    q1, q3 = percentile(ers, 25), percentile(ers, 75)
    iqr = q3 - q1
    hi_fence, lo_fence = q3 + 1.5 * iqr, q1 - 1.5 * iqr
    # With no dispersion (identical or heavily rounded rates) every fence collapses
    # onto the median, and the >= hi_fence test below would label every post
    # BREAKOUT - the opposite of describing the data honestly.
    #
    # But iqr == 0 only means the middle 50% is flat, which is a realistic shape for
    # a real export: many similar posts plus a couple of viral ones. Collapsing
    # everything to TYPICAL there hides genuine breakouts, trading one honesty
    # problem for another. So when the centre is degenerate, rank against the median
    # itself: equal to it is TYPICAL, above it is a real standout, below it is weak.
    degenerate = iqr == 0

    for p in clean:
        e = p["engagement_rate"]
        if degenerate:
            p["band"] = "TYPICAL" if e == med else ("BREAKOUT" if e > med else "WEAK")
            continue
        if e >= hi_fence:
            p["band"] = "BREAKOUT"
        elif e >= q3:
            p["band"] = "STRONG"
        elif e >= q1:
            p["band"] = "TYPICAL"
        elif e > lo_fence:
            p["band"] = "WEAK"
        else:
            p["band"] = "DUD"

    n = len(clean)
    below_floor = n < MIN_POSTS_FOR_CONCLUSIONS
    result = {
        "verdict": "DESCRIPTIVE_ONLY" if below_floor else "ANALYSED",
        "exit_code": 2 if below_floor else 0,
        "posts_analysed": n,
        "floor": MIN_POSTS_FOR_CONCLUSIONS,
        "engagement_rate": {
            "median": round(med, 5),
            "mad": round(mad, 5),
            "p10": round(percentile(ers, 10), 5),
            "p25": round(q1, 5), "p75": round(q3, 5),
            "p90": round(percentile(ers, 90), 5),
            "breakout_threshold": round(hi_fence, 5),
        },
        "impressions": {"median": round(median(imps)), "p90": round(percentile(imps, 90)),
                        "total": int(sum(imps))},
        "bands": {b: sum(1 for p in clean if p["band"] == b)
                  for b in ("BREAKOUT", "STRONG", "TYPICAL", "WEAK", "DUD")},
        "posts": sorted(clean, key=lambda p: -p["engagement_rate"]),
        "reading_notes": [
            "Median and MAD, not mean and standard deviation: one breakout post makes a mean "
            "describe a distribution nobody's posts belong to.",
            "Impressions are not unique people, and LinkedIn's definition has changed over time. "
            "Compare posts from the same period, not across a year.",
            "Comment share is worth watching separately: comments are the costlier signal for a "
            "reader to give, and the one most closely tied to distribution.",
        ],
    }
    if below_floor:
        result["warning"] = (
            f"{n} posts is below the {MIN_POSTS_FOR_CONCLUSIONS}-post floor. Everything above is "
            "description, not evidence. Do not change strategy on it — the variance between two "
            "posts on the same topic is routinely larger than the difference this would 'show'.")
    return result


def render_human(r: dict) -> str:
    if r["verdict"] == "UNUSABLE":
        return f"Post analysis: UNUSABLE\n{'=' * 40}\n{r['finding']}\nfix → {r['fix']}"
    e = r["engagement_rate"]
    lines = [f"Post analysis: {r['verdict']}  ({r['posts_analysed']} posts)", "=" * 60]
    if "warning" in r:
        lines += [f"! {r['warning']}", ""]
    lines += [
        f"Engagement rate  median {e['median']:.2%}  (MAD {e['mad']:.2%})",
        f"                 p10 {e['p10']:.2%} · p25 {e['p25']:.2%} · p75 {e['p75']:.2%} · "
        f"p90 {e['p90']:.2%}",
        f"Breakout above   {e['breakout_threshold']:.2%}",
        f"Impressions      median {r['impressions']['median']:,} · "
        f"p90 {r['impressions']['p90']:,} · total {r['impressions']['total']:,}",
        f"Bands            " + " · ".join(f"{k} {v}" for k, v in r["bands"].items()),
        "", "Posts by engagement rate:"]
    for p in r["posts"]:
        lines.append(f"  {p['band']:<9} {p['engagement_rate']:>7.2%}  "
                     f"{p['impressions']:>7,} imp  {p['comments']:>3}c  "
                     f"{p['date']:<11} {p['title']}")
    lines.append("\nReading notes:")
    for note in r["reading_notes"]:
        lines.append(f"  - {note}")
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
        description="Describe your own LinkedIn post export honestly "
                    "(analysed=0 / below-floor=2 / unusable=3).")
    ap.add_argument("--input", help="Post export file ('-' for stdin).")
    ap.add_argument("--csv", action="store_true", help="Input is CSV rather than JSON.")
    ap.add_argument("--output", choices=["json", "human"], default="json")
    ap.add_argument("--sample", action="store_true", help="Analyse a built-in 12-post sample.")
    ap.add_argument("--print-schema", action="store_true", help="Print the input shape and exit.")
    args = ap.parse_args()

    if args.print_schema:
        print(json.dumps(SAMPLE[:2], indent=2))
        return 0
    if args.sample:
        rows = SAMPLE
    elif args.input:
        raw = _read_input(args.input)
        try:
            rows = load_rows(raw, args.csv)
        except (ValueError, csv.Error) as exc:
            # ValueError covers json.JSONDecodeError (its subclass) and the explicit
            # row-shape errors load_rows raises.
            print(f"ERROR: could not parse input: {exc}", file=sys.stderr)
            return 4
    else:
        ap.error("--input or --sample is required (see --print-schema)")

    result = analyse(rows)
    print(json.dumps(result, indent=2) if args.output == "json" else render_human(result))
    return result["exit_code"]


if __name__ == "__main__":
    sys.exit(main())
```
