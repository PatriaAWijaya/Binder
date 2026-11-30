---
name: "product-skills"
description: "Use when a product request needs routing across the product-team skills (prioritization, OKRs, UX research, experiments, discovery, roadmaps), or to run the continuous discovery loop. Routes with product_goal_router.py and gates with discovery_cadence_tracker.py and ost_linter.py."
context: fork
license: MIT
metadata:
  version: 2.11.1
  author: Alireza Rezvani
  tags: [product, product-management, orchestrator, discovery, ux, analytics, agent-harness]
  compatible_tools: [claude-code, codex-cli, cursor, antigravity, opencode, gemini-cli]
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined further down as a section with the same name — read that section when the text says to read the file. Nothing was removed; only the file references were rewritten to point at the sections. To run a command that names an inlined file, save that section to the same relative path first.

Inlined files:
- `references/ai_product_evals.md`
- `references/continuous_discovery_canon.md`
- `references/product_operating_model.md`
- `assets/sample_discovery_log.json`
- `assets/sample_ost.json`
- `scripts/discovery_cadence_tracker.py`
- `scripts/ost_linter.py`
- `scripts/product_goal_router.py`

Save the scripts together in one folder before running them.

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.

- None. Every file in the upstream skill directory other than SKILL.md is inlined above.


# Product Team — Domain Orchestrator & Discovery Loop

This orchestrator does two jobs. **Routing:** fork context, classify a product inquiry
with the `scripts/product_goal_router.py` section below across all 16 product-team lanes (12 bundled + 4
standalone plugins), run exactly one, return a digest. **Looping:** run product work as
bounded agentic loops with machine-checkable gates — the continuous-discovery loop
(weekly cadence scored by the `scripts/discovery_cadence_tracker.py` section below, tree structure enforced by
the `scripts/ost_linter.py` section below) and goal-scale runs through the repo-wide agent-harness.

## When to invoke

| Symptom | Sub-skill |
|---|---|
| "Prioritize features / RICE / PRD" | `product-manager-toolkit` |
| "OKRs, strategy cascade" | `product-strategist` |
| "Personas, usability, research synthesis" | `ux-researcher-designer` |
| "Design tokens, WCAG contrast" | `ui-design-system` |
| "Competitor matrix, teardown" | `competitive-teardown` |
| "Retention, cohorts, funnels, KPIs" | `product-analytics` |
| "A/B test, sample size, hypothesis" | `experiment-designer` |
| "Discovery, assumptions, opportunity trees" | `product-discovery` |
| "Roadmap comms, release notes, changelog" | `roadmap-communicator` |
| "Spec → runnable repo" | `spec-to-repo` |
| "Landing page (Next.js/Tailwind)" | `landing-page-generator` |
| "SaaS boilerplate" | `saas-scaffolder` |
| "User stories, sprint capacity" | `agile-product-owner` (standalone) |
| "Apple HIG audit" | `apple-hig-expert` (standalone) |
| "PRD from an existing codebase" | `code-to-prd` (standalone) |
| "Summarize papers/articles" | `research-summarizer` (standalone) |

## Routing logic (deterministic)

```bash
python3 the `scripts/product_goal_router.py` section below --text "<the goal>" --output json
```

Exit 0 → `route_to` names the skill (with `skill_path`, including the standalone
plugins): load its SKILL.md and follow its workflow. Exit 2 → ask ONE clarifying question
naming the listed candidates, with a recommended answer. Exit 3 → no signal: ask the user
to restate the goal with the deliverable named. Never guess silently; never silently
chain — digest first, confirm, then chain.

## The discovery loop (the domain's recurring agentic loop)

Modern discovery is a weekly habit, not a project phase (Torres). Run it as a bounded
loop with two machine gates:

1. **Observe** — maintain `discovery_log.json` (interviews, assumption tests; shape in
   the `assets/sample_discovery_log.json` section below) and score the cadence:
   ```bash
   python3 the `scripts/discovery_cadence_tracker.py` section below --input discovery_log.json
   ```
   Refuses on < 2 interviews (exit 5) — there is no cadence to measure yet. Output:
   health 0–100, verdict HEALTHY/AT-RISK/DORMANT, named gaps, and `next_loop_action`.
2. **Choose** — the tracker's `next_loop_action` IS the choice: book the touchpoint,
   re-anchor the guide on the outcome, or test the top untested assumption (route to
   `product-discovery`'s assumption_mapper for prioritization).
3. **Act** — run the interview / assumption test with the routed sub-skill's tools.
4. **Verify** — keep the tree structurally sound before it may drive a roadmap:
   ```bash
   python3 the `scripts/ost_linter.py` section below --input ost.json    # exit 2 = NEEDS-REWORK, fix before citing the tree
   ```
   Rules: one measurable outcome root (O1), opportunities are needs not features (O2),
   targeted opportunities compare ≥ 2 solutions (O3), every solution has an assumption
   test (O4), no orphan solutions (O5 — the feature-factory tell).
5. **Record / Repeat-or-stop** — update the log, keep the weekly streak alive. Stop
   states: HEALTHY + validated assumption → graduate to `experiment-designer` (build the
   A/B gate) or `product-manager-toolkit` (PRD); DORMANT for 4+ weeks → escalate to the
   product lead by name — do not quietly let discovery die.

For build-scale goals ("turn this validated spec into a repo and verify it"), compile
through the repo-wide harness instead:

```bash
python3 engineering/agent-harness/skills/agent-harness/scripts/goal_compiler.py \
  --goal "<goal>" --manifest engineering/agent-harness/skills/agent-harness/assets/harnesses/product-team.json \
  --out .agent-harness/plan.json
```

The domain's three strongest close-out gates plug in as task verifications:
`../spec-to-repo/scripts/validate_project.py` (exit 0), `code-to-prd`'s golden
`expected_outputs/`, and `research-summarizer`'s citation-count check.

## Hard rules

1. **Evidence before conviction**: no roadmap item cites the OST unless the `scripts/ost_linter.py` section below
   exits 0; no insight is asserted from a single participant (anecdote, not insight).
2. **Outcome-first**: every loop hangs from one measurable outcome — the linter's O1 rule
   is the intake gate.
3. **Experiments are gated by math**: sample size from
   `../experiment-designer/scripts/sample_size_calculator.py`, never gut feel; report the
   MDE with the verdict.
4. **Prioritization shows its framework**: RICE for steady-state, WSJF/cost-of-delay when
   time sensitivity dominates, opportunity scoring for underserved needs — name which and
   why (see the `references/product_operating_model.md` section below).
5. **AI features ship with evals**: a golden set + rubric is the PRD's quality contract
   for probabilistic features
   (the `references/ai_product_evals.md` section below).
6. **Never modify a gate you are judged by**; exhausted budgets escalate to a named human,
   never report as success.

## Forcing-question library (grill-with-docs pattern)

One per turn, recommended answer, canon citation. Never run a sub-skill or start a loop
until the lane-defining decision is locked:

- **DISCOVERY lane**: "What is the single outcome this discovery serves, stated with a
  number? Recommended: write it as the OST root first — opportunities without an outcome
  are a feature factory. Canon: Torres, *Continuous Discovery Habits*; opportunity
  solution trees (producttalk.org)."
- **PRIORITIZE lane**: "Does time sensitivity change this ranking — would delaying any
  item a quarter erode its value? Recommended: if yes, run WSJF/cost-of-delay alongside
  RICE and compare ranks; flag items whose rank flips on a one-step estimate change.
  Canon: Reinertsen, *Principles of Product Development Flow*; SAFe WSJF false-precision
  critique."
- **EXPERIMENT lane**: "What baseline rate and MDE justify this test's runtime?
  Recommended: compute n first; if you can't reach it in 4 weeks, test a bigger lever.
  Canon: statistical power analysis (experiment-designer)."
- **ANALYTICS lane**: "Is your North Star a leading indicator of value exchange, or
  revenue/vanity? Recommended: leading value metric with an input tree. Canon: Amplitude,
  *The North Star Playbook*."
- **STRATEGY lane**: "Are these OKRs outcomes or shipping lists? Recommended: outcomes —
  output OKRs are the #1 operating-model failure. Canon: Cagan, *Transformed* (SVPG,
  2024)."
- **BUILD lanes (spec-to-repo / saas-scaffolder)**: "Which validated assumption says this
  should be built at all? Recommended: link the OST test that survived; building is the
  most expensive way to test an idea. Canon: Torres; Bland, *Testing Business Ideas*."

## Assumptions

1. The user owns (or advises the owner of) the product decision.
2. Discovery data lives in the workspace as JSON logs — the loop is file-backed and
   resumable; every tool ships `--sample` so the shape is visible first.
3. The four standalone plugins are installed alongside the bundle (the router still
   routes to them by path if not).

## Non-goals

- Not the delivery loop — sprint/flow/Jira work routes to `project-management`.
- Not the generic loop engine — that is `engineering/agent-harness`; this orchestrator is
  the product-domain adapter (router + discovery gates).
- Not campaign marketing — `marketing/landing` builds from-scratch marketing pages;
  `landing-page-generator` here scaffolds product Next.js/TSX pages.

## Output artifacts

| Mode | Artifact |
|---|---|
| Route | Sub-skill's own artifact + ≤ 200-word digest with one canon-cited challenge |
| Discovery loop | `discovery_log.json` + cadence report + linted `ost.json` |
| Harness run | `.agent-harness/plan.json` + `state.json` + close handoff |

## Anti-patterns (do not)

- ❌ Run all 16 lanes "to be thorough" — route to one, digest, chain on confirmation
- ❌ Cite an OST that fails the linter, or promote a single-participant anecdote to insight
- ❌ Ship an AI feature whose PRD has no eval (golden set + rubric)
- ❌ Let the discovery streak die silently — DORMANT escalates by name
- ❌ Treat RICE as the only prioritization lens when deadlines dominate

## References

- the `references/continuous_discovery_canon.md` section below —
  Torres, OST, assumption testing, JTBD switch interviews, story mapping
- the `references/product_operating_model.md` section below — Cagan
  *Transformed*, North Star framework, PLG benchmarks, WSJF/ODI vs RICE
- the `references/ai_product_evals.md` section below — evals-as-PRD, model
  cards, evaluator-optimizer loops
- Loop engine: `engineering/agent-harness` · Loop vocabulary: `loop-library`

## references/ai_product_evals.md (inlined)

# AI Product Evals — the new PRD quality contract

The single most-demanded new PM competency of 2025–2026, and the biggest coverage gap
this domain had. For deterministic features the PRD's acceptance criteria are the quality
contract; for **probabilistic (AI) features, the eval is the contract** — encode what
"good" means as data + rubric *before* building, or you ship on vibes.

## Evals are the new PRD

The PM owns three artifacts per AI feature:

1. **Golden set** — a labeled collection of real inputs with expected-quality outputs,
   covering every intent the feature claims to handle plus the known failure modes
   (hallucination, refusal, off-topic, unsafe). Floor: enough examples per intent that a
   regression is statistically visible, and the set grows from production incidents.
2. **Rubric** — the dimensions of "good" (accuracy, groundedness, tone, format,
   safety), each with a pass criterion a grader (human or LLM-judge) can apply
   consistently. Check grader consistency with inter-rater agreement (Cohen's kappa)
   before trusting LLM-judge scores.
3. **Guardrail metrics** — the SLOs that page someone: hallucination rate ceiling,
   refusal-rate band, latency/cost budgets.

Anti-pattern: "vibe check" launches — demo-driven quality assessment with no golden set,
no rubric, no regression gate. It is the AI equivalent of shipping without tests.

## Model/system cards

Enterprise and regulated buyers expect a model card documenting intended use,
out-of-scope use, eval data and results (disaggregated where bias matters), and
limitations (Mitchell et al.'s nine canonical sections; Anthropic/OpenAI system cards in
current practice). The PM owns the product-facing half: intended use, eval results,
limitations users will hit.

## The loop connection (evaluator-optimizer)

The same generator/critic loop that powers agent harnesses is what PM-owned evals feed:
the golden set + rubric become the evaluator's criteria, and Anthropic's guidance is
explicit that the evaluator-optimizer pattern pays off exactly "when there are clear
evaluation criteria and iterative refinement provides measurable value." Practically:

- The eval spec is the `done_when` of any agent-harness task that touches an AI feature.
- Eval runs are the locked evaluator — the feature loop may edit prompts/retrieval/
  models, never the golden set it is judged by (autoresearch invariant).
- Experiment-designer's sample-size math applies to eval deltas too: a 2-point rubric
  improvement on 30 examples is noise.

## Where this lands in the domain today

- `experiment-designer` — extend hypothesis gates to eval-delta hypotheses.
- `product-manager-toolkit` — PRD template gains an "Eval spec" section for AI features
  (golden set size, rubric dimensions, guardrail SLOs, owner).
- `product-analytics` — guardrail metrics join the KPI tree as SLO-style entries.

## Sources

1. Lenny's Newsletter, "Beyond vibe checks: A PM's complete guide to evals" —
   https://www.lennysnewsletter.com/p/beyond-vibe-checks-a-pms-complete
2. Braintrust, "Evals for PMs" — https://www.braintrust.dev/blog/evals-for-pms
3. Aakash Gupta, "AI Evals" — https://www.news.aakashg.com/p/ai-evals
4. Mitchell et al., "Model Cards for Model Reporting" (FAT* 2019) —
   https://arxiv.org/abs/1810.03993
5. Anthropic, "Building Effective Agents" (evaluator-optimizer applicability) —
   https://www.anthropic.com/research/building-effective-agents
6. Jacob Cohen, "A Coefficient of Agreement for Nominal Scales" (1960) — kappa as the
   inter-rater agreement statistic
7. This repo: `engineering/autoresearch-agent` (locked evaluator), `engineering/self-eval`
   (anti-inflation scoring)

## references/continuous_discovery_canon.md (inlined)

# Continuous Discovery Canon

The method layer behind `discovery_cadence_tracker.py` and `ost_linter.py`. The
2024–2026 discovery canon reframed discovery from a project phase into a **weekly
operating rhythm** with a structural artifact (the Opportunity Solution Tree) and a unit
of progress (the assumption test).

## The weekly habit (Torres)

Teresa Torres' definition of continuous discovery: the product trio (PM, designer,
engineer) has **at least weekly touchpoints with customers**, in pursuit of a desired
**outcome**, conducting **small research activities** (interviews, assumption tests).
Corollaries the tracker scores:

- **Cadence, not volume**: 4 interviews in one week then silence for a month is a broken
  habit — hence the streak (30 pts) and week-coverage (30 pts) components.
- **Outcome-anchored**: interviews that don't tie back to the outcome drift into feature
  tourism — hence the linkage component (20 pts).
- **Assumption tests are the throughput**: Torres' target rhythm resolves assumptions
  continuously; piling up untested assumptions is discovery theater — hence the
  throughput component (20 pts) and the untested-backlog gap.

## The Opportunity Solution Tree (why each lint rule exists)

- **O1 — one measurable outcome root**: the tree hangs from exactly one outcome, stated
  with a metric and target. Multiple outcomes = multiple trees.
- **O2 — opportunities are needs, not features**: an opportunity is a customer need,
  pain, or desire surfaced by research. "Add an onboarding wizard" is a solution wearing
  an opportunity's clothes; the build-verb heuristic catches it.
- **O3 — compare ≥ 2 solutions per targeted opportunity**: Torres' compare-and-contrast
  discipline; a single pet solution skips the decision.
- **O4 — every solution carries an assumption test**: untested solutions are opinions;
  the test types (interview, prototype, smoke test, concierge) come from Bland's
  desirability/viability/feasibility/usability mapping.
- **O5 — no orphan solutions**: a solution attached to no opportunity is the
  feature-factory anti-pattern in its purest form.

## Assumption mapping & test sequencing (Bland)

Rank assumptions by **importance × evidence-weakness** and test the riskiest first
(leap-of-faith assumptions). Match test type to assumption class — desirability →
interview/smoke test; feasibility → spike/prototype; viability → pricing test/concierge.
This is `product-discovery/scripts/assumption_mapper.py`'s scoring model; the tracker's
untested-backlog gap feeds it.

## JTBD switch interviews (Moesta)

When interviews need depth, run the switch interview: reconstruct a real past purchase
timeline (first thought → passive looking → active looking → decision) and code the four
forces — push of the current situation, pull of the new solution, anxiety of the new,
habit of the present. Progress happens when push + pull outweigh anxiety + habit.

## Story mapping (Patton)

The bridge from a validated opportunity to a sliced backlog: backbone of activities
left-to-right, stories vertically, release slices horizontally — each slice an
end-to-end walking skeleton, never a vertical feature column.

## Sources

1. Teresa Torres, *Continuous Discovery Habits* (Product Talk LLC, 2021) and
   https://www.producttalk.org/opportunity-solution-trees/
2. David J. Bland & Alexander Osterwalder, *Testing Business Ideas* (Wiley, 2019)
3. Bob Moesta, *Demand-Side Sales 101* (2020); Jobs-to-be-Done switch-interview practice
   — https://jobstobedone.org/
4. Jeff Patton, *User Story Mapping* (O'Reilly, 2014)
5. Christian Rohrer, "When to Use Which User-Experience Research Methods", NN/g —
   https://www.nngroup.com/articles/which-ux-research-methods/
6. Marty Cagan, *Inspired* (2nd ed., Wiley, 2018) — discovery/delivery separation
7. Product Talk, "The Product Operating Model and Continuous Discovery" —
   https://www.producttalk.org/the-product-operating-model/

## references/product_operating_model.md (inlined)

# Product Operating Model, Metrics & Prioritization Brackets

The strategy layer behind the orchestrator's STRATEGY/ANALYTICS/PRIORITIZE forcing
questions. Three moves define the 2024–2026 canon: the product operating model as the
org-level frame, the North Star framework as the metrics spine, and prioritization as a
**bracket of frameworks** rather than RICE-for-everything.

## The product operating model (Cagan, *Transformed*, 2024)

The transformation agenda in three principles: **empowered teams** (problems to solve,
not features to build), **outcomes over output**, **innovation over predictability** —
elaborated as 20 first principles across how you build / solve problems / decide what to
work on. The tell-tale failures the orchestrator grills for: OKRs that are shipping
lists, roadmaps as commitments of output, teams measured on velocity instead of outcome.

## North Star framework (Amplitude)

A valid North Star Metric is (a) a **leading indicator** of sustainable business results,
(b) a measure of **value exchange** with the customer, (c) not revenue and not a vanity
count. It decomposes into an **input-metric tree** (breadth × depth × frequency ×
efficiency) that teams can actually move. AARRR remains the funnel taxonomy, but the
NSM + input tree is the strategy-to-analytics bridge product-analytics work should hang
from.

## PLG benchmark bands

Verdicts need bands, not vibes (medians from ProductLed/OpenView benchmark corpora,
2024–2025): signup→activation median ≈ 17% (best-in-class 33–50%+); free→paid median
≈ 9% (PQL-driven motions 25–30%). A funnel scorer without calibrated bands cannot say
"weak stage" honestly.

## Prioritization: bracket RICE, don't replace it

| Situation | Framework | Why |
|---|---|---|
| Steady-state backlog | **RICE** | Reach/impact/confidence/effort — cheap, comparable |
| Time sensitivity dominates (deadlines, market windows) | **WSJF / Cost of Delay** (Reinertsen) | RICE is time-blind; CoD/duration surfaces value erosion |
| Underserved-needs hunting | **Opportunity scoring** (Ulwick ODI) | importance + max(importance − satisfaction, 0) ranks unmet outcomes |

Two disciplines regardless of framework: (1) **name which framework and why** before
scoring; (2) **sensitivity-check the ranking** — perturb each estimate one step and flag
items whose rank flips (the documented WSJF false-precision failure; SAFe's own critics'
point). `rice_prioritizer.py` covers lane 1; lanes 2–3 are scored by hand against the
formulas here until dedicated tools land.

## Event taxonomy governance (PostHog/Amplitude-era)

Analytics rot starts at instrumentation: enforce snake_case, present-tense verb
allowlists, object_verb ordering, compact event sets, and tracking-plan review before
new events ship. A taxonomy with near-duplicate events ("signup", "sign_up",
"user_signed_up") cannot support any metric above it.

## Sources

1. Marty Cagan (SVPG), *Transformed: Moving to the Product Operating Model* (Wiley,
   2024); https://www.svpg.com/the-product-operating-model-an-introduction/
2. Amplitude, *The North Star Playbook* —
   https://amplitude.com/books/north-star/about-north-star-framework
3. ProductLed, "Product-Led Growth Benchmarks" —
   https://productled.com/blog/product-led-growth-benchmarks; OpenView PLG benchmarks —
   https://openviewpartners.com/blog/your-guide-to-product-led-growth-benchmarks/
4. Don Reinertsen, *The Principles of Product Development Flow* (Celeritas, 2009) — cost
   of delay; SAFe WSJF — https://framework.scaledagile.com/wsjf
5. Anthony Ulwick, *What Customers Want* (McGraw-Hill, 2005) — Outcome-Driven Innovation
   opportunity algorithm (strategyn.com)
6. Jason Yip, "Problems I have with SAFe-style WSJF" —
   https://jchyip.medium.com/problems-i-have-with-safe-style-wsjf-772df2beaf02
7. PostHog, product analytics best practices —
   https://posthog.com/docs/product-analytics/best-practices

## assets/sample_discovery_log.json (inlined)

```json
{
  "_comment": "Continuous-discovery log shape — feed to scripts/discovery_cadence_tracker.py.",
  "outcome": "increase paid conversion from 9% to 12% by Q4",
  "interviews": [
    {"date": "2026-05-05", "participant": "P1", "outcome_linked": true,
     "assumptions_tested": ["users understand the trial limits"]},
    {"date": "2026-05-12", "participant": "P2", "outcome_linked": true,
     "assumptions_tested": []},
    {"date": "2026-05-26", "participant": "P3", "outcome_linked": false,
     "assumptions_tested": ["pricing page is the drop-off point"]},
    {"date": "2026-06-02", "participant": "P4", "outcome_linked": true,
     "assumptions_tested": ["annual plan framing increases upgrades"]}
  ],
  "assumption_tests": [
    {"date": "2026-05-15", "assumption": "users understand the trial limits",
     "result": "invalidated"},
    {"date": "2026-06-05", "assumption": "annual plan framing increases upgrades",
     "result": "inconclusive"}
  ]
}
```

## assets/sample_ost.json (inlined)

```json
{
  "_comment": "Opportunity Solution Tree shape — feed to scripts/ost_linter.py. This sample deliberately contains one O2 violation (feature-phrased opportunity) and one O4 violation (untested solution).",
  "outcome": {
    "statement": "Increase week-4 retention from 22% to 30%",
    "metric": "week-4 retention"
  },
  "opportunities": [
    {
      "statement": "New users can't tell whether setup worked",
      "target": true,
      "solutions": [
        {"statement": "Post-setup verification checklist",
         "tests": [{"assumption": "users abandon because they doubt setup succeeded", "type": "interview"}]},
        {"statement": "Live sample-data preview after connect",
         "tests": [{"assumption": "a working preview reduces first-week drop-off", "type": "prototype"}]}
      ]
    },
    {
      "statement": "Add an onboarding wizard",
      "solutions": [
        {"statement": "Onboarding wizard v2", "tests": []}
      ]
    }
  ],
  "solutions": []
}
```

## scripts/discovery_cadence_tracker.py (inlined — save as discovery_cadence_tracker.py to run)

```python
#!/usr/bin/env python3
"""discovery_cadence_tracker.py — score a team's continuous-discovery habit.

Operationalizes Teresa Torres' continuous-discovery canon (weekly customer
touchpoints, outcome-first framing, assumption tests as the unit of progress) as a
deterministic recurring loop: feed it the discovery log each week (Observe), read the
named gaps (Choose), run the next interview or assumption test (Act), re-run the
tracker (Verify), and keep the streak alive (Repeat). The health score is the loop's
acceptance gate — a subagent can branch on it mechanically.

Input JSON (see --sample):
  {"outcome": "increase paid conversion from 9% to 12% by Q4",
   "interviews": [{"date": "YYYY-MM-DD", "participant": str,
                   "outcome_linked": bool, "assumptions_tested": [str]}],
   "assumption_tests": [{"date": "YYYY-MM-DD", "assumption": str,
                         "result": "validated|invalidated|inconclusive"}]}

Scoring (0–100): weekly streak 30 · week coverage 30 · outcome linkage 20 ·
assumption-test throughput 20. Verdicts: HEALTHY >= 70 · AT-RISK 40–69 · DORMANT < 40.

Exit codes: 0 scored · 2 unreadable input · 5 insufficient history (< 2 interviews —
start the habit before measuring it). Deterministic: the analysis date defaults to
the newest date in the log, never the wall clock (override with --as-of).
Stdlib only.
"""

import argparse
import json
import sys
from datetime import date, timedelta

SAMPLE_LOG = {
    "outcome": "increase paid conversion from 9% to 12% by Q4",
    "interviews": [
        {"date": "2026-05-05", "participant": "P1", "outcome_linked": True,
         "assumptions_tested": ["users understand the trial limits"]},
        {"date": "2026-05-12", "participant": "P2", "outcome_linked": True,
         "assumptions_tested": []},
        {"date": "2026-05-26", "participant": "P3", "outcome_linked": False,
         "assumptions_tested": ["pricing page is the drop-off point"]},
        {"date": "2026-06-02", "participant": "P4", "outcome_linked": True,
         "assumptions_tested": ["annual plan framing increases upgrades"]},
    ],
    "assumption_tests": [
        {"date": "2026-05-15", "assumption": "users understand the trial limits",
         "result": "invalidated"},
        {"date": "2026-06-05", "assumption": "annual plan framing increases upgrades",
         "result": "inconclusive"},
    ],
}


def parse_date(value):
    try:
        return date.fromisoformat(str(value)[:10])
    except (TypeError, ValueError):
        return None


def week_of(d: date):
    return d.isocalendar()[:2]


def analyze(log: dict, as_of: date) -> dict:
    interviews = [
        {**i, "date": parse_date(i.get("date"))}
        for i in log.get("interviews", [])
    ]
    interviews = [i for i in interviews if i["date"] and i["date"] <= as_of]
    tests = [
        {**t, "date": parse_date(t.get("date"))}
        for t in log.get("assumption_tests", [])
    ]
    tests = [t for t in tests if t["date"] and t["date"] <= as_of]

    interview_weeks = {week_of(i["date"]) for i in interviews}
    first = min(i["date"] for i in interviews)
    total_weeks = max(((as_of - first).days // 7) + 1, 1)

    # Streak: consecutive weeks with >= 1 interview, counting back from as_of's week.
    streak, cursor = 0, as_of
    while week_of(cursor) in interview_weeks:
        streak += 1
        cursor -= timedelta(days=7)

    coverage = len(interview_weeks) / total_weeks
    linked = sum(1 for i in interviews if i.get("outcome_linked"))
    linkage = linked / len(interviews)
    resolved = sum(1 for t in tests if t.get("result") in ("validated", "invalidated"))
    # Torres cadence target: >= 1 resolved assumption test per 2 weeks.
    test_target = max(total_weeks / 2, 1)
    throughput = min(resolved / test_target, 1.0)

    score = round(
        min(streak / 4, 1.0) * 30 + coverage * 30 + linkage * 20 + throughput * 20, 1)
    verdict = "HEALTHY" if score >= 70 else ("AT-RISK" if score >= 40 else "DORMANT")

    gaps = []
    if streak == 0:
        gaps.append("no interview in the current week — the weekly habit is broken "
                    "(Torres: touchpoints are a cadence, not a project phase)")
    if coverage < 0.75:
        missed = total_weeks - len(interview_weeks)
        gaps.append(f"{missed} of {total_weeks} weeks had zero customer touchpoints")
    if linkage < 0.8:
        gaps.append(f"only {linked}/{len(interviews)} interviews tie back to the outcome — "
                    "re-anchor the interview guide on the outcome")
    if throughput < 1.0:
        gaps.append(f"{resolved} resolved assumption tests vs a target of "
                    f"{int(test_target)} — assumptions are piling up untested")
    untested = {a for i in interviews for a in i.get("assumptions_tested", [])}
    tested = {t.get("assumption") for t in tests}
    backlog = sorted(untested - tested)
    if backlog:
        gaps.append(f"assumptions surfaced but never tested: {'; '.join(backlog[:3])}")

    return {
        "outcome": log.get("outcome", ""),
        "as_of": as_of.isoformat(),
        "weeks_observed": total_weeks,
        "interviews": len(interviews),
        "distinct_participants": len({i.get("participant") for i in interviews}),
        "weekly_streak": streak,
        "week_coverage_pct": round(coverage * 100, 1),
        "outcome_linkage_pct": round(linkage * 100, 1),
        "assumption_tests_resolved": resolved,
        "health_score": score,
        "verdict": verdict,
        "gaps": gaps,
        "next_loop_action": (gaps[0] if gaps else
                             "cadence healthy — book next week's touchpoint before this one ends"),
    }


def main() -> int:
    ap = argparse.ArgumentParser(
        description="Score a continuous-discovery log for cadence health (Torres canon).")
    ap.add_argument("--input", help="Path to the discovery log JSON ('-' for stdin).")
    ap.add_argument("--as-of", help="Analysis date YYYY-MM-DD (default: newest date in log).")
    ap.add_argument("--output", choices=["json", "human"], default="json")
    ap.add_argument("--sample", action="store_true",
                    help="Analyze a built-in sample log and exit 0.")
    args = ap.parse_args()

    if args.sample:
        log = SAMPLE_LOG
    elif args.input:
        try:
            log = json.load(sys.stdin if args.input == "-"
                            else open(args.input, encoding="utf-8"))
        except (OSError, ValueError) as exc:
            print(f"ERROR: cannot read log: {exc}", file=sys.stderr)
            return 2
    else:
        ap.error("--input is required (or use --sample)")

    interview_dates = [d for d in
                       (parse_date(i.get("date")) for i in log.get("interviews", [])) if d]
    all_dates = interview_dates + [
        d for d in (parse_date(t.get("date")) for t in log.get("assumption_tests", [])) if d]
    as_of = parse_date(args.as_of) if args.as_of else (max(all_dates) if all_dates else None)
    if as_of is None or sum(1 for d in interview_dates if d <= as_of) < 2:
        print("REFUSED: fewer than 2 dated interviews on or before the analysis date — "
              "there is no cadence to measure yet. Book the first two weekly touchpoints "
              "(or widen --as-of), then re-run.", file=sys.stderr)
        return 5
    report = analyze(log, as_of)

    if args.output == "json":
        print(json.dumps(report, indent=2))
    else:
        print(f"Discovery health: {report['health_score']}/100 ({report['verdict']})")
        print(f"Streak: {report['weekly_streak']} wk · coverage "
              f"{report['week_coverage_pct']}% · linkage {report['outcome_linkage_pct']}% "
              f"· tests resolved {report['assumption_tests_resolved']}")
        for g in report["gaps"]:
            print(f"  gap: {g}")
        print(f"Next: {report['next_loop_action']}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/ost_linter.py (inlined — save as ost_linter.py to run)

```python
#!/usr/bin/env python3
"""ost_linter.py — structural linter for Opportunity Solution Trees.

The OST (Torres) is the structural artifact of modern product discovery:
outcome → opportunities → solutions → assumption tests. Teams don't need prose
advice about trees — they need their actual tree checked. This linter enforces the
structural rules deterministically, so an agent loop can use "ost_linter exits 0"
as the acceptance gate before a roadmap or experiment plan is allowed to cite the
tree.

Rules:
  O1 exactly one outcome root, phrased measurably (contains a number, or a
     `metric` field is present)
  O2 opportunities are needs/pains/desires, not features — flag statements that
     start with build-verbs (add/build/implement/create/integrate/launch/ship)
  O3 every opportunity marked "target": true has >= 2 solutions under
     consideration (compare-and-contrast, never a single pet solution)
  O4 every solution carries >= 1 assumption test
  O5 no orphan solutions attached directly to the outcome — a solution without an
     opportunity is the feature-factory anti-pattern

Input JSON (see --sample):
  {"outcome": {"statement": str, "metric": str?},
   "opportunities": [{"statement": str, "target": bool?,
                      "children": [<nested opportunities>]?,
                      "solutions": [{"statement": str,
                                     "tests": [{"assumption": str, "type": str}]}]}],
   "solutions": [ ... ]   # anything here is an O5 violation by definition
  }

Exit codes: 0 clean (warnings allowed) · 2 violations found · 3 unreadable input.
Exception: `--sample` always exits 0 — it is a smoke test, and the bundled tree
deliberately contains one O2 and one O4 violation so the report output is visible.
Stdlib only, deterministic.
"""

import argparse
import json
import re
import sys

BUILD_VERBS = re.compile(
    r"^\s*(add|build|implement|create|integrate|launch|ship|develop|make)\b", re.I)

SAMPLE_TREE = {
    "outcome": {"statement": "Increase week-4 retention from 22% to 30%",
                "metric": "week-4 retention"},
    "opportunities": [
        {"statement": "New users can't tell whether setup worked",
         "target": True,
         "solutions": [
             {"statement": "Post-setup verification checklist",
              "tests": [{"assumption": "users abandon because they doubt setup succeeded",
                         "type": "interview"}]},
             {"statement": "Live sample-data preview after connect",
              "tests": [{"assumption": "a working preview reduces first-week drop-off",
                         "type": "prototype"}]},
         ]},
        {"statement": "Add an onboarding wizard",
         "solutions": [
             {"statement": "Onboarding wizard v2", "tests": []},
         ]},
    ],
    "solutions": [],
}


def walk_opportunities(nodes, path="opportunities"):
    for idx, node in enumerate(nodes or []):
        here = f"{path}[{idx}]"
        yield here, node
        yield from walk_opportunities(node.get("children"), here + ".children")


def lint(tree: dict):
    violations, warnings = [], []
    outcome = tree.get("outcome")
    if not isinstance(outcome, dict) or not str(outcome.get("statement", "")).strip():
        violations.append({"rule": "O1", "where": "outcome",
                           "problem": "missing outcome root — an OST hangs from exactly one outcome"})
    else:
        stmt = outcome.get("statement", "")
        if not (re.search(r"\d", stmt) or str(outcome.get("metric", "")).strip()):
            violations.append({"rule": "O1", "where": "outcome",
                               "problem": f"outcome is not measurable: '{stmt[:80]}' — "
                                          "state a metric and a target number"})

    opp_count = 0
    for where, opp in walk_opportunities(tree.get("opportunities")):
        opp_count += 1
        stmt = str(opp.get("statement", ""))
        if BUILD_VERBS.match(stmt):
            violations.append({"rule": "O2", "where": where,
                               "problem": f"opportunity phrased as a feature: '{stmt[:80]}' — "
                                          "rewrite as the customer need/pain/desire behind it"})
        solutions = opp.get("solutions") or []
        if opp.get("target") and len(solutions) < 2:
            violations.append({"rule": "O3", "where": where,
                               "problem": f"targeted opportunity has {len(solutions)} solution(s) — "
                                          "Torres: compare >= 2 candidate solutions, never one pet idea"})
        for sidx, sol in enumerate(solutions):
            if not (sol.get("tests") or []):
                violations.append({"rule": "O4", "where": f"{where}.solutions[{sidx}]",
                                   "problem": f"solution '{str(sol.get('statement', ''))[:60]}' has no "
                                              "assumption test — untested solutions are opinions"})

    orphans = tree.get("solutions") or []
    for sidx, sol in enumerate(orphans):
        violations.append({"rule": "O5", "where": f"solutions[{sidx}]",
                           "problem": f"orphan solution '{str(sol.get('statement', ''))[:60]}' attached to "
                                      "no opportunity — the feature-factory anti-pattern"})

    if opp_count == 0 and not violations:
        warnings.append("tree has an outcome but zero opportunities — map the opportunity "
                        "space before jumping to solutions")
    return violations, warnings, opp_count


def main() -> int:
    ap = argparse.ArgumentParser(
        description="Lint an Opportunity Solution Tree for structural discipline (Torres canon).")
    ap.add_argument("--input", help="Path to the OST JSON ('-' for stdin).")
    ap.add_argument("--output", choices=["json", "human"], default="json")
    ap.add_argument("--sample", action="store_true",
                    help="Lint a built-in sample tree (contains one O2 and one O4 violation) and exit 0.")
    args = ap.parse_args()

    if args.sample:
        tree = SAMPLE_TREE
    elif args.input:
        try:
            tree = json.load(sys.stdin if args.input == "-"
                             else open(args.input, encoding="utf-8"))
        except (OSError, ValueError) as exc:
            print(f"ERROR: cannot read tree: {exc}", file=sys.stderr)
            return 3
    else:
        ap.error("--input is required (or use --sample)")

    violations, warnings, opp_count = lint(tree)
    result = {
        "opportunities": opp_count,
        "violations": violations,
        "warnings": warnings,
        "verdict": "STRUCTURALLY-SOUND" if not violations else "NEEDS-REWORK",
    }
    if args.output == "json":
        print(json.dumps(result, indent=2))
    else:
        print(f"Verdict: {result['verdict']} ({opp_count} opportunities, "
              f"{len(violations)} violation(s))")
        for v in violations:
            print(f"  [{v['rule']}] {v['where']}: {v['problem']}")
        for w in warnings:
            print(f"  (warn) {w}")
    if args.sample:
        return 0
    return 0 if not violations else 2


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/product_goal_router.py (inlined — save as product_goal_router.py to run)

```python
#!/usr/bin/env python3
"""product_goal_router.py — deterministic lane classifier for the product-team domain.

Scores a product goal/inquiry against the 12 bundled sub-skill lanes plus the 4
standalone product-team plugins (same two-signal threshold discipline as the
research-ops / commercial / markdown-html orchestrators). Emits a routing decision
an agent can branch on mechanically.

Exit codes:
  0  confident route emitted (route_to set)
  2  ambiguous — ask ONE clarifying question naming the top two lanes
  3  no signal — do not guess; ask the user to restate the goal
Stdlib only. Deterministic: same text in, same route out.
"""

import argparse
import json
import sys

SIGNALS = {
    "PRIORITIZE": {
        "skill": "product-manager-toolkit",
        "path": "product-team/skills/product-manager-toolkit",
        "keywords": ["prioritize", "rice", "backlog ranking", "feature ranking",
                      "prd", "product requirements", "interview synthesis", "wsjf",
                      "cost of delay"],
    },
    "STRATEGY": {
        "skill": "product-strategist",
        "path": "product-team/skills/product-strategist",
        "keywords": ["okr", "objective", "strategy", "quarterly planning",
                      "north star", "vision", "alignment"],
    },
    "UX": {
        "skill": "ux-researcher-designer",
        "path": "product-team/skills/ux-researcher-designer",
        "keywords": ["persona", "journey map", "usability", "user research",
                      "research synthesis", "interview guide"],
    },
    "DESIGN_SYSTEM": {
        "skill": "ui-design-system",
        "path": "product-team/skills/ui-design-system",
        "keywords": ["design token", "component spec", "design system",
                      "wcag", "contrast", "typography scale"],
    },
    "COMPETITIVE": {
        "skill": "competitive-teardown",
        "path": "product-team/skills/competitive-teardown",
        "keywords": ["competitor", "competitive", "teardown", "pricing matrix",
                      "market position", "feature comparison"],
    },
    "ANALYTICS": {
        "skill": "product-analytics",
        "path": "product-team/skills/product-analytics",
        "keywords": ["retention", "cohort", "funnel", "kpi", "activation",
                      "churn", "aarrr", "north star metric", "tracking plan",
                      "event taxonomy"],
    },
    "EXPERIMENT": {
        "skill": "experiment-designer",
        "path": "product-team/skills/experiment-designer",
        "keywords": ["a/b test", "ab test", "experiment", "sample size",
                      "hypothesis", "mde", "statistical power", "eval"],
    },
    "DISCOVERY": {
        "skill": "product-discovery",
        "path": "product-team/skills/product-discovery",
        "keywords": ["discovery", "opportunity", "assumption", "opportunity solution tree",
                      "ost", "continuous discovery", "customer interview cadence",
                      "jtbd", "jobs to be done"],
    },
    "ROADMAP": {
        "skill": "roadmap-communicator",
        "path": "product-team/skills/roadmap-communicator",
        "keywords": ["roadmap", "release notes", "changelog", "launch comms",
                      "now next later"],
    },
    "SPEC_TO_REPO": {
        "skill": "spec-to-repo",
        "path": "product-team/skills/spec-to-repo",
        "keywords": ["spec to repo", "scaffold from spec", "build from spec",
                      "generate the repo", "turn this spec into"],
    },
    "LANDING": {
        "skill": "landing-page-generator",
        "path": "product-team/skills/landing-page-generator",
        "keywords": ["landing page", "hero section", "waitlist page", "marketing page"],
    },
    "SAAS_SCAFFOLD": {
        "skill": "saas-scaffolder",
        "path": "product-team/skills/saas-scaffolder",
        "keywords": ["saas boilerplate", "saas skeleton", "bootstrap a saas",
                      "auth and billing", "stripe integration scaffold"],
    },
    # Standalone product-team plugins (packaged separately, routable all the same)
    "STORIES": {
        "skill": "agile-product-owner",
        "path": "product-team/agile-product-owner/skills/agile-product-owner",
        "keywords": ["user story", "user stories", "acceptance criteria", "invest",
                      "epic breakdown", "sprint capacity", "story splitting"],
    },
    "HIG": {
        "skill": "apple-hig-expert",
        "path": "product-team/apple-hig-expert/skills/apple-hig-expert",
        "keywords": ["hig", "human interface guidelines", "ios design", "liquid glass",
                      "tap target", "apple design"],
    },
    "CODE_TO_PRD": {
        "skill": "code-to-prd",
        "path": "product-team/code-to-prd/skills/code-to-prd",
        "keywords": ["reverse engineer", "code to prd", "prd from code",
                      "document this codebase as a prd", "existing app into a prd"],
    },
    "SUMMARIZE": {
        "skill": "research-summarizer",
        "path": "product-team/research-summarizer/skills/research-summarizer",
        "keywords": ["summarize this paper", "summarize research", "citation extraction",
                      "compare these papers", "article summary"],
    },
}

SAMPLE_GOAL = ("we keep shipping features nobody uses — I want a weekly discovery "
               "habit and an opportunity solution tree before the next roadmap review")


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


def main() -> int:
    ap = argparse.ArgumentParser(
        description="Deterministic lane router for product-team goals.")
    src = ap.add_mutually_exclusive_group()
    src.add_argument("--text", help="Goal / inquiry text to classify.")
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
        text = (sys.stdin.read() if args.input == "-"
                else open(args.input, encoding="utf-8").read())
    else:
        ap.error("one of --text, --input, or --sample is required")

    result = score(text)
    verdict = decide(result["scores"])
    out = {
        "goal": text.strip()[:300],
        "scores": {k: v for k, v in result["scores"].items() if v},
        "decision": verdict["decision"],
    }
    if verdict["decision"] == "ROUTE":
        lane = verdict["lane"]
        out["route_to"] = SIGNALS[lane]["skill"]
        out["skill_path"] = SIGNALS[lane]["path"]
        out["matched_signals"] = result["hits"][lane]
    elif verdict["decision"] == "ASK":
        out["candidates"] = [
            {"lane": lane, "skill": SIGNALS[lane]["skill"], "score": result["scores"][lane]}
            for lane in verdict["candidates"]
        ]
        out["instruction"] = ("Ask ONE clarifying question naming both candidate lanes, "
                              "with a recommended answer. Never guess silently.")
    else:
        out["instruction"] = ("No lane signal. Ask the user to restate the goal with the "
                              "deliverable named. Do not route on fuzz.")

    if args.output == "json":
        print(json.dumps(out, indent=2))
    else:
        print(f"Decision: {out['decision']}")
        if "route_to" in out:
            print(f"Route to: {out['route_to']} ({out['skill_path']})")
            print(f"Signals:  {', '.join(out['matched_signals'])}")
        elif "candidates" in out:
            names = " vs ".join(c["skill"] for c in out["candidates"])
            print(f"Ambiguous: {names} — ask one clarifying question.")
        else:
            print("No signal — ask the user to restate the goal.")
    return verdict["exit"]


if __name__ == "__main__":
    sys.exit(main())
```
