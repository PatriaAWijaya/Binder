---
name: market-research
description: "Use for market sizing (TAM, SAM, SOM both top-down and bottom-up), survey sample sizes or segment scoring. Runs market_sizer.py, sample_size_planner.py and segmentation_scorer.py and never returns one unsourced number."
license: MIT
metadata:
  version: 2.9.0
  author: claude-code-skills
  tags: [research-ops, market-research, tam-sam-som, market-sizing, survey, sampling, segmentation, competitive-intelligence]
  compatible_tools: [claude-code, codex-cli, cursor, antigravity, opencode, gemini-cli]
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined further down as a section with the same name — read that section when the text says to read the file. Nothing was removed; only the file references were rewritten to point at the sections. To run a command that names an inlined file, save that section to the same relative path first.

Inlined files:
- `references/market_sizing_canon.md`
- `references/segmentation_and_ci.md`
- `references/survey_methodology.md`
- `assets/market_research_brief_template.md`
- `scripts/ar_evaluator.py`
- `scripts/config_loader.py`
- `scripts/market_sizer.py`
- `scripts/onboard.py`
- `scripts/sample_size_planner.py`
- `scripts/segmentation_scorer.py`

Some scripts import sibling modules from this skill (config_loader, market_sizer) — save the scripts together in one folder before running them.

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.



References to other skills (paths starting with `../` or naming another skill) are left as written; they resolve to that skill's own staged file in the catalog.


# market-research

Upstream market-research methodology: market sizing, survey/sampling design, and segmentation. The discipline here is **method + assumptions**: a TAM is never a single number, a survey is never powered only in aggregate, and a segment is never a demographic slice.

## Purpose

Market-research analysts, product marketers, and strategy teams need rigorous evidence *before* anyone optimizes a campaign or sets a strategy. This skill structures three methodology decisions:

Three deterministic tools:

1. the `scripts/market_sizer.py` section below — Computes TAM/SAM/SOM by **both** top-down and bottoms-up methods side-by-side, reports the divergence, and flags failed triangulation. Never returns a single number.
2. the `scripts/sample_size_planner.py` section below — Survey sample size from confidence, margin of error, and expected proportion, with the finite-population correction and **per-segment minimums** (a survey powered overall is not powered per reported segment).
3. the `scripts/segmentation_scorer.py` section below — Scores candidate segments against Kotler's five criteria and enforces a substantiality + accessibility gate; a slice that is too small or unreachable is dropped.

## When to use

Invoke this skill when:

- A board or exec asks "how big is this market?" and you need a defensible, triangulated answer.
- You are fielding a survey and need a sample size that holds up per segment, not just overall.
- You have a list of candidate segments and need to know which are real markets vs demographic slices.
- You are synthesizing competitive intelligence and need a methodological backbone.

**Do NOT use this skill to**: measure a live campaign (attribution, ROAS, CPA → `marketing-skill/campaign-analytics`), build demand-gen / paid-media plans (`marketing-skill/marketing-demand-acquisition`), set positioning / GTM strategy (`marketing-skill/marketing-strategy-pmm`), or set pricing (`commercial/pricing-strategist`).

## Workflow

1. **Write the brief** — Fill the `assets/market_research_brief_template.md` section below (objective, the decision this informs, sizing approach, sampling plan, assumptions register).
2. **Size the market** — Run the `scripts/market_sizer.py` section below --input market.json --method both --profile {b2b-saas|consumer|enterprise|marketplace|hardware|services}. Reconcile the top-down/bottoms-up delta before quoting anything.
3. **Plan the survey** — Run the `scripts/sample_size_planner.py` section below --input survey.json. Fund the per-segment floors, not just the overall n.
4. **Score the segments** — Run the `scripts/segmentation_scorer.py` section below --input segments.json --profile <same>. Drop segments failing the substantiality/accessibility gate.
5. **Assemble the evidence pack** — Combine into a brief. Every number carries its method + assumptions + confidence.

## Scripts

| Script | Purpose | Profiles |
|---|---|---|
| the `scripts/market_sizer.py` section below | TAM/SAM/SOM top-down AND bottoms-up + triangulation flag | b2b-saas, consumer, enterprise, marketplace, hardware, services |
| the `scripts/sample_size_planner.py` section below | Survey n + FPC + per-segment minima | n/a (parameter-driven) |
| the `scripts/segmentation_scorer.py` section below | Kotler 5-criteria scoring + gate | b2b-saas, consumer, enterprise, marketplace, hardware, services |

All three: stdlib-only, `--help`, `--sample`, `--output {human,json}`.

## Onboarding & customization

Run the onboarding questionnaire **once before you start** — it captures your defaults so every tool in this skill is pre-configured. Customization is the point: the answers actually change tool behavior.

```bash
python3 the `scripts/onboard.py` section below            # interactive (also: --defaults, --set key=value, --reset)
python3 the `scripts/onboard.py` section below --show     # see the questions + current effective config
```

Answers are saved to `~/.config/research-ops/market-research.json` (global) or `./.research-ops/market-research.json` (`--scope project`) and are read automatically by the `scripts/config_loader.py` section below. They set the default market **profile**, the default survey **confidence** and **margin of error**, and the default **sizing method**. CLI flags always override saved config; `RESEARCH_OPS_NO_CONFIG=1` ignores it.

**The four questions:** market profile · survey confidence · margin of error · sizing method.

## Optimize with autoresearch (opt-in)

This skill ships an **isolated, opt-in** bridge to `engineering/autoresearch-agent`. Only when you ask to "optimize" / "reconcile the sizing" / "run a loop" does an autoresearch experiment iteratively reconcile your market model so top-down and bottoms-up triangulate. the `scripts/ar_evaluator.py` section below is the ground-truth evaluator; it prints `tam_divergence: <fraction>` (**lower** is better).

```bash
/autoresearch-agent:setup --domain custom --name tam-triangulation \
  --target market.json \
  --eval "python3 the `scripts/ar_evaluator.py` section below --target market.json" \
  --metric tam_divergence --direction lower
/ar-loop custom/tam-triangulation
```

Isolated: no hard dependency — autoresearch runs only on demand, and the loop edits `market.json`, never the evaluator.

## References

- the `references/market_sizing_canon.md` section below — TAM/SAM/SOM frameworks (Bessemer, a16z); top-down vs bottoms-up; Fermi estimation; market-model conventions; common sizing fallacies.
- the `references/survey_methodology.md` section below — Cochran *Sampling Techniques*; Dillman *Tailored Design Method*; Groves *Survey Methodology*; question-wording bias (Schuman & Presser); AAPOR standards.
- the `references/segmentation_and_ci.md` section below — Kotler segmentation criteria; needs-based vs firmographic; Porter Five Forces; SCIP ethics; Christensen JTBD; conjoint/MaxDiff primer.

## Assumptions

- The sizer reports both methods but cannot validate your inputs — a top-down "1% of a $40B market" is only as good as the cited source and the serviceable fraction.
- Sample-size uses the conservative p=0.5 (maximum variance) unless you supply an expected proportion.
- Segment scores are inputs you provide; the tool enforces the gates and the weighting, it does not gather the underlying evidence.
- Competitive intelligence must follow the SCIP code of ethics — no misrepresentation, no protected information.

## Anti-patterns

- **A single TAM number with no method.** Always triangulate top-down against bottoms-up.
- **Spurious precision.** Size to the decision's tolerance; "$3.7142B" implies a confidence you do not have.
- **Powering only the total.** Each reported segment needs its own sample floor.
- **Leading or double-barreled survey questions.** Pre-test wording against the bias literature.
- **Calling a demographic slice a segment.** It must be substantial AND accessible.

## Distinct from

| Neighbor | Scope | Difference |
|---|---|---|
| `marketing-skill/campaign-analytics` | Attribution, ROAS, CPA, funnel of a live campaign | That **measures spend deployed**; this is **upstream methodology** |
| `marketing-skill/marketing-demand-acquisition` | Demand-gen, paid media, channel mix | That **runs acquisition**; this **builds the evidence** |
| `marketing-skill/marketing-strategy-pmm` | Positioning, GTM, category | That **sets strategy**; this **sizes and segments the market** |
| `commercial/pricing-strategist` | Pricing model + WTP + packaging | That **sets price**; this **sizes the market** |
| `product-research` (sibling) | User/product discovery methods | That studies **users**; this studies **the market** |

## Quick examples

```bash
python3 the `scripts/market_sizer.py` section below --sample
python3 the `scripts/sample_size_planner.py` section below --population 62000 --confidence 0.95 --moe 0.05
python3 the `scripts/segmentation_scorer.py` section below --sample --output json
```

The sample market triangulates a ~$1.47B top-down SAM against the bottoms-up figure and flags the divergence; the segmentation sample drops the "solopreneurs who might want analytics" slice for failing the substantiality and accessibility gates.

## Forcing-question library (Matt Pocock grill discipline)

Walked one at a time by `/cs-grill-research-ops` or the orchestrator. Recommended answer + canon citation per question. Never bundled.

1. **"Is your TAM top-down or bottoms-up — and have you computed it both ways to triangulate?"**
   Recommended: both; reconcile the delta before quoting a number.
   Canon: Bessemer / a16z market-sizing; Fermi estimation.

2. **"What decision will this market size actually drive — and at what precision does it matter?"**
   Recommended: size to the decision's tolerance, not to a spurious-precision number.
   Canon: market-model conventions (Gartner/Forrester); decision-driven analysis.

3. **"What's your target margin of error and confidence — and does your sample clear it per segment, not just overall?"**
   Recommended: power each reported segment, not only the total.
   Canon: Cochran *Sampling Techniques*; AAPOR standards.

4. **"Are your survey questions free of leading and double-barreled wording?"**
   Recommended: pre-test the wording; cite the bias source.
   Canon: Schuman & Presser; Dillman *Tailored Design Method*.

5. **"Do your segments pass measurable / substantial / accessible / actionable — or are they just demographic slices?"**
   Recommended: drop segments that fail substantiality or accessibility.
   Canon: Kotler segmentation criteria.

Walk depth-first. Lock 1-2 before opening 3-5. After all are answered, invoke the `scripts/market_sizer.py` section below → the `scripts/sample_size_planner.py` section below → the `scripts/segmentation_scorer.py` section below.

## references/market_sizing_canon.md (inlined)

# Market Sizing Canon

Reference for TAM/SAM/SOM. Pairs with `market_sizer.py`.

## The three numbers

- **TAM (Total Addressable Market)** — total revenue if you captured 100% of the market for your category.
- **SAM (Serviceable Addressable Market)** — the portion of TAM you can serve given your geography, segment focus, and product scope.
- **SOM (Serviceable Obtainable Market)** — the realistic, capacity-constrained share of SAM you can win in the planning window.

## Two methods — always do both

- **Top-down**: start from a published total market value (analyst report, government statistic) and apply serviceable and reachable fractions. Fast, but only as good as the source and inherits its biases. The classic failure is "1% of a huge number" — a TAM that sounds enormous and means nothing.
- **Bottoms-up**: start from the number of potential customers × the price they would pay, then apply serviceable and adoption fractions. Slower but grounded in units you can defend. The discipline is that bottoms-up forces you to name customer counts and price points.

When the two methods diverge by more than a tolerance, **triangulation has failed** — you do not yet have a defensible number. The tool flags this rather than averaging the two (averaging hides the disagreement).

## Fermi discipline

Good sizing is Fermi estimation: decompose the unknown into knowable factors, estimate each with a stated assumption, and carry the uncertainty through. A market size is a chain of assumptions; surfacing the chain is the deliverable, not the point estimate.

## Common fallacies

- **Double counting** — summing overlapping segments or counting the same revenue at multiple layers of the value chain.
- **Percent-of-a-big-number** — anchoring on "if we just get 1%" without a bottoms-up cross-check.
- **Confusing TAM growth with your growth** — a growing TAM does not entitle you to a fixed share.
- **Spurious precision** — quoting a TAM to four significant figures when the inputs are order-of-magnitude estimates.

## Sources

1. Bessemer Venture Partners, *State of the Cloud* and market-sizing memos (TAM/SAM/SOM discipline).
2. Andreessen Horowitz (a16z), *The truth about market sizing* and bottoms-up TAM essays.
3. Gartner / Forrester / IDC market-model methodology notes (forecast construction conventions).
4. Weinstein, L., & Adam, J., *Guesstimation* (Princeton, 2008) — Fermi estimation.
5. Blank, S., *The Four Steps to the Epiphany* — market-type and sizing in customer development.
6. Damodaran, A., *Narrative and Numbers* (Columbia, 2017) — disciplining market-size narratives with numbers.

## references/segmentation_and_ci.md (inlined)

# Segmentation and Competitive Intelligence

Reference for segmentation scoring and competitive-intelligence synthesis. Pairs with `segmentation_scorer.py`.

## What makes a segment useful (Kotler)

A market segment is only useful if it meets five criteria. The scorer weights and gates them:

1. **Measurable** — you can size and identify it.
2. **Substantial** — it is large and profitable enough to be worth serving. (Gate: a tiny slice is not a market.)
3. **Accessible** — you can reach it through channels you can afford. (Gate: an unreachable segment is academic.)
4. **Differentiable** — it responds differently to your offer than other segments do; otherwise it is not a distinct segment.
5. **Actionable** — you can design and execute a program for it.

Substantiality and accessibility are **gates** because they are the two that most often fail silently: teams fall in love with a precisely-described segment that is too small or has no viable channel.

## Bases of segmentation

- **Firmographic** (B2B): industry, size, geography — easy to measure, weak at predicting behavior.
- **Demographic** (B2C): age, income, role — same trade-off.
- **Needs-based / behavioral**: grouping by the job customers are trying to get done. Stronger predictor of response, harder to measure. Christensen's **Jobs-to-be-Done** reframes segmentation around the progress a customer is trying to make, not who they are.

The strongest segmentations pair a needs-based core with a firmographic/demographic proxy you can actually target.

## Competitive intelligence

CI synthesis is structured, ethical analysis of the competitive landscape:

- **Porter's Five Forces** frames structural attractiveness (rivalry, new entrants, substitutes, supplier power, buyer power).
- **SCIP (Strategic and Competitive Intelligence Professionals)** publishes a code of ethics: no misrepresentation of identity, no acquisition of protected/confidential information, full compliance with law. CI is built from public and ethically-obtained sources.

## Advanced preference measurement

When you need to quantify trade-offs, **conjoint analysis** and **MaxDiff** (best-worst scaling) estimate the relative importance of attributes and the willingness to trade one for another — far more reliable than directly asking "how important is X?"

## Sources

1. Kotler, P., & Keller, K., *Marketing Management*, 15th ed. — segmentation criteria.
2. Christensen, Hall, Dillon & Duncan, *Competing Against Luck* (2016) — Jobs-to-be-Done.
3. Porter, M., *Competitive Strategy* (1980) — Five Forces.
4. SCIP, *Code of Ethics for CI Professionals*.
5. Orme, B., *Getting Started with Conjoint Analysis*, 4th ed. (Sawtooth, Research Publishers).
6. Smith, W., *Product Differentiation and Market Segmentation as Alternative Marketing Strategies* — J Marketing 1956 (the founding segmentation paper).

## references/survey_methodology.md (inlined)

# Survey Methodology

Reference for survey design and sampling. Pairs with `sample_size_planner.py`.

## Sample size from first principles

For estimating a proportion, the required sample is n₀ = z²·p·(1−p)/e², where z is the critical value for the confidence level, p the expected proportion, and e the margin of error. The maximum-variance choice p = 0.5 is the conservative default. When the sample is a meaningful fraction of a finite population N, apply the **finite-population correction**: n = n₀ / (1 + (n₀−1)/N). The planner does both.

The most common analyst error: powering the **overall** sample but then reporting **per-segment** results that the sample cannot support. If you will report three segments at ±8%, each segment needs ~150 respondents — so the survey must be sized to the segment floors, not the aggregate. The planner computes per-segment minimums explicitly.

## The total survey error framework

Sample size only addresses **sampling error**. Groves' total-survey-error framework names the others, often larger:

- **Coverage error** — the sampling frame omits part of the population (e.g., an email panel misses non-users).
- **Non-response error** — those who respond differ systematically from those who don't.
- **Measurement error** — the instrument itself biases answers (question wording, order, scale).

A tight margin of error on a biased frame is precision without accuracy.

## Question design

- **Avoid leading questions** that imply a preferred answer.
- **Avoid double-barreled questions** that ask two things at once ("Is the product fast and reliable?").
- **Watch scale and order effects** — response options and question sequence shift answers.
- **Pre-test** every instrument with a small cognitive-interview pass before fielding.

## Standards

AAPOR (American Association for Public Opinion Research) publishes disclosure standards and the standard definitions for response-rate calculation. Reputable market research follows them so results are comparable and auditable.

## Sources

1. Cochran, W.G., *Sampling Techniques*, 3rd ed. (Wiley, 1977).
2. Dillman, Smyth & Christian, *Internet, Phone, Mail, and Mixed-Mode Surveys: The Tailored Design Method*, 4th ed. (2014).
3. Groves et al., *Survey Methodology*, 2nd ed. (Wiley, 2009) — total survey error.
4. Schuman, H., & Presser, S., *Questions and Answers in Attitude Surveys* (1981) — wording/order effects.
5. AAPOR, *Standard Definitions: Final Dispositions of Case Codes and Outcome Rates for Surveys*.
6. Tourangeau, Rips & Rasinski, *The Psychology of Survey Response* (Cambridge, 2000).

## assets/market_research_brief_template.md (inlined)

# Market Research Brief — Template

> Fill this before running the tools. Every number in the final brief must carry its method,
> assumptions, and confidence. Size to the decision's tolerance, not to false precision.

## 1. Objective
- Research question:
- **The decision this informs** (and who makes it):
- Precision required (order-of-magnitude / ±20% / ±5%):

## 2. Market sizing
- Approach: [top-down | bottoms-up | both — recommended both]
- Top-down inputs: total market value + source citation; serviceable fraction; reachable share.
- Bottoms-up inputs: total potential customers + source; annual price; serviceable fraction; realistic adoption.
- Triangulation result (from `market_sizer.py`) + divergence:

## 3. Survey plan (if primary data)
- Population (N) + sampling frame:
- Confidence level / overall margin of error / expected proportion:
- Segments to report + per-segment margin of error:
- Recommended n (overall + per-segment floors, from `sample_size_planner.py`):
- Mode (online panel / phone / mixed) + coverage risk:

## 4. Segmentation
- Candidate segments + scores across measurable / substantial / accessible / differentiable / actionable:
- Verdicts (from `segmentation_scorer.py`): TARGET / WATCH / DROP

## 5. Competitive intelligence
- Sources (public, ethically obtained — SCIP code):
- Five Forces summary:

## 6. Assumptions register
- (List every assumption behind the sizing, sampling, and segmentation. Each must trace to a source or be flagged as an unverified planning assumption.)

## 7. Confidence statement
- Overall confidence in the headline numbers (high / moderate / low) and why:

## scripts/ar_evaluator.py (inlined — save as ar_evaluator.py to run)

```python
#!/usr/bin/env python3
"""ar_evaluator.py - Autoresearch evaluator for the market-research skill (OPT-IN).

Stdlib-only. The ISOLATED bridge to engineering/autoresearch-agent. It does NOT call
autoresearch; it is the ground-truth evaluator an autoresearch loop runs after editing
the target market model. It reads a market-model JSON, runs market_sizer in "both" mode,
and prints ONE metric line:

    tam_divergence: <fraction>   (LOWER is better — top-down and bottoms-up should agree)

Optimize a market model so the two sizing methods triangulate (reconcile assumptions),
while the agent edits the target. The user opts in explicitly:
    /autoresearch-agent:setup --domain custom --name tam-triangulation \\
      --target market.json --eval "python3 ar_evaluator.py --target market.json" \\
      --metric tam_divergence --direction lower

Direct use:
    python3 ar_evaluator.py --sample
    python3 ar_evaluator.py --target market.json --profile enterprise
"""

from __future__ import annotations

import argparse
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import config_loader as cfg  # noqa: E402
import market_sizer as ms  # noqa: E402

METRIC = "tam_divergence"


def main(argv: list[str] | None = None) -> int:
    c = cfg.load_config()
    p = argparse.ArgumentParser(description="Autoresearch evaluator: TAM triangulation divergence.")
    p.add_argument("--target", help="path to market-model JSON (or env AR_TARGET)")
    p.add_argument("--profile", default=None, help="overrides onboarding default_profile")
    p.add_argument("--sample", action="store_true")
    args = p.parse_args(argv)

    profile = args.profile or c.get("default_profile", "b2b-saas")
    if args.sample:
        data = ms.SAMPLE
    else:
        target = args.target or os.environ.get("AR_TARGET")
        if not target:
            print("error: provide --target <market.json> or set AR_TARGET", file=sys.stderr)
            return 2
        try:
            with open(target) as f:
                data = json.load(f)
        except (OSError, json.JSONDecodeError) as e:
            print(f"{METRIC}: N/A")
            print(f"error: {e}", file=sys.stderr)
            return 1

    try:
        result = ms.size_market(data, "both", profile)
    except ValueError as e:
        print(f"{METRIC}: N/A")
        print(f"error: {e}", file=sys.stderr)
        return 1

    div = result.get("tam_divergence")
    if div is None:
        print(f"{METRIC}: N/A")
        print("error: need both top_down and bottoms_up blocks to triangulate", file=sys.stderr)
        return 1
    print(f"{METRIC}: {div}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/config_loader.py (inlined — save as config_loader.py to run)

```python
#!/usr/bin/env python3
"""config_loader.py - Customization loader for the market-research skill.

Stdlib-only. Importable from the skill's other scripts. Precedence (highest wins):
  1. Project config:  <cwd>/.research-ops/market-research.json
  2. Global config:   ~/.config/research-ops/market-research.json
  3. Built-in DEFAULTS

Onboarding answers (written by onboard.py) live in these files; every tool in this
skill reads them so the user's customization applies automatically.
Set RESEARCH_OPS_NO_CONFIG=1 to ignore saved config.
"""

from __future__ import annotations

import argparse
import json
import os
import sys
from pathlib import Path
from typing import Any

SKILL = "market-research"

GLOBAL_CONFIG_DIR = Path.home() / ".config" / "research-ops"
GLOBAL_CONFIG_PATH = GLOBAL_CONFIG_DIR / f"{SKILL}.json"
PROJECT_CONFIG_DIRNAME = ".research-ops"

DEFAULTS: dict[str, Any] = {
    "version": 1,
    "skill": SKILL,
    "default_profile": "b2b-saas",
    "default_confidence": 0.95,
    "default_moe": 0.05,
    "sizing_method": "both",
    "setup_completed_at": None,
}


def project_config_path(cwd: Path | None = None) -> Path:
    cwd = cwd or Path.cwd()
    return cwd / PROJECT_CONFIG_DIRNAME / f"{SKILL}.json"


def _read_json(path: Path) -> dict[str, Any] | None:
    try:
        with path.open(encoding="utf-8") as f:
            data = json.load(f)
        return data if isinstance(data, dict) else None
    except (FileNotFoundError, json.JSONDecodeError, OSError):
        return None


def _deep_merge(base: dict[str, Any], override: dict[str, Any]) -> dict[str, Any]:
    out = dict(base)
    for k, v in override.items():
        if isinstance(v, dict) and isinstance(out.get(k), dict):
            out[k] = _deep_merge(out[k], v)
        else:
            out[k] = v
    return out


def load_config(cwd: Path | None = None) -> dict[str, Any]:
    config = dict(DEFAULTS)
    if os.environ.get("RESEARCH_OPS_NO_CONFIG") == "1":
        return config
    global_cfg = _read_json(GLOBAL_CONFIG_PATH)
    if global_cfg:
        config = _deep_merge(config, global_cfg)
    project_cfg = _read_json(project_config_path(cwd))
    if project_cfg:
        config = _deep_merge(config, project_cfg)
    return config


def setup_completed() -> bool:
    cfg = _read_json(GLOBAL_CONFIG_PATH) or _read_json(project_config_path())
    return bool(cfg and cfg.get("setup_completed_at"))


def write_config(config: dict[str, Any], scope: str = "global", cwd: Path | None = None) -> Path:
    path = project_config_path(cwd) if scope == "project" else GLOBAL_CONFIG_PATH
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8") as f:
        json.dump(config, f, indent=2, sort_keys=True)
    return path


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description=f"Inspect {SKILL} customization config.")
    p.add_argument("--show", action="store_true", help="Print the effective config")
    p.add_argument("--status", action="store_true", help="Print setup status + paths")
    p.add_argument("--sample", action="store_true", help="Print the built-in defaults")
    args = p.parse_args(argv)

    if args.sample:
        print(json.dumps(DEFAULTS, indent=2, sort_keys=True))
    elif args.status:
        print(json.dumps({
            "skill": SKILL,
            "global_config_path": str(GLOBAL_CONFIG_PATH),
            "global_config_exists": GLOBAL_CONFIG_PATH.exists(),
            "project_config_path": str(project_config_path()),
            "project_config_exists": project_config_path().exists(),
            "setup_completed": setup_completed(),
        }, indent=2))
    else:
        print(json.dumps(load_config(), indent=2, sort_keys=True))
    return 0


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/market_sizer.py (inlined — save as market_sizer.py to run)

```python
#!/usr/bin/env python3
"""market_sizer.py - Compute TAM / SAM / SOM by BOTH top-down and bottoms-up methods.

Stdlib-only. Deterministic. NO LLM calls. NEVER returns a single number: it computes both
methods side-by-side, reports the delta, and prints a mandatory method + assumptions block.

Top-down:   TAM = total_market_value ; SAM = TAM * serviceable_fraction ; SOM = SAM * reachable_share
Bottoms-up: TAM = total_potential_customers * annual_price
            SAM = TAM * serviceable_fraction
            SOM = SAM * realistic_adoption (capacity-constrained)

If the two TAMs diverge by more than the tolerance, the tool flags it: triangulation failed.

Usage:
    python3 market_sizer.py --sample
    python3 market_sizer.py --input market.json --method both
    python3 market_sizer.py --input market.json --profile b2b-saas --output json
"""

from __future__ import annotations

import argparse
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
try:
    import config_loader as _cfg
except ImportError:  # pragma: no cover
    _cfg = None

# Profiles tune the divergence tolerance and a sanity note.
PROFILES = {
    "b2b-saas": {"tolerance": 0.30},
    "consumer": {"tolerance": 0.40},
    "enterprise": {"tolerance": 0.25},
    "marketplace": {"tolerance": 0.40},
    "hardware": {"tolerance": 0.30},
    "services": {"tolerance": 0.35},
}

SAMPLE = {
    "market_name": "Mid-market HR analytics SaaS (US)",
    "top_down": {
        "total_market_value": 4200000000,
        "serviceable_fraction": 0.35,
        "reachable_share": 0.04,
    },
    "bottoms_up": {
        "total_potential_customers": 62000,
        "annual_price": 18000,
        "serviceable_fraction": 0.35,
        "realistic_adoption": 0.03,
    },
}


def top_down(td: dict) -> dict:
    tam = float(td.get("total_market_value", 0.0))
    sam = tam * float(td.get("serviceable_fraction", 0.0))
    som = sam * float(td.get("reachable_share", 0.0))
    return {"method": "top-down", "TAM": round(tam, 0), "SAM": round(sam, 0), "SOM": round(som, 0)}


def bottoms_up(bu: dict) -> dict:
    customers = float(bu.get("total_potential_customers", 0.0))
    price = float(bu.get("annual_price", 0.0))
    tam = customers * price
    sam = tam * float(bu.get("serviceable_fraction", 0.0))
    som = sam * float(bu.get("realistic_adoption", 0.0))
    return {"method": "bottoms-up", "TAM": round(tam, 0), "SAM": round(sam, 0),
            "SOM": round(som, 0), "implied_customers_at_SOM": round((sam / price) * float(bu.get("realistic_adoption", 0.0))) if price else None}


def size_market(data: dict, method: str, profile: str) -> dict:
    if profile not in PROFILES:
        raise ValueError(f"Unknown profile '{profile}'. Choose from {list(PROFILES)}.")
    tol = PROFILES[profile]["tolerance"]
    out = {"market_name": data.get("market_name", "UNSPECIFIED"), "profile": profile}

    td = top_down(data.get("top_down", {})) if method in ("top-down", "both") else None
    bu = bottoms_up(data.get("bottoms_up", {})) if method in ("bottoms-up", "both") else None
    if td:
        out["top_down"] = td
    if bu:
        out["bottoms_up"] = bu

    flags = []
    if td and bu and td["TAM"] > 0:
        delta = abs(td["TAM"] - bu["TAM"]) / td["TAM"]
        out["tam_divergence"] = round(delta, 3)
        if delta > tol:
            flags.append(f"TRIANGULATION FAILED: top-down and bottoms-up TAM differ by {delta:.0%} "
                         f"(> {tol:.0%} tolerance). Reconcile before quoting a number.")
        else:
            flags.append(f"Triangulation OK: TAMs within {delta:.0%} (tolerance {tol:.0%}).")
    out["flags"] = flags
    out["method_and_assumptions"] = [
        "NEVER quote a single TAM number without stating the method and the assumptions below.",
        "Top-down TAM = total market value (cite the source: analyst report, gov stat).",
        "Bottoms-up TAM = total potential customers x annual price (cite both counts).",
        "SAM = TAM x serviceable fraction (geography/segment you can actually serve).",
        "SOM = SAM x realistic, capacity-constrained share you can win in the planning window.",
    ]
    return out


def _fmt(n):
    return f"${n:,.0f}" if isinstance(n, (int, float)) else str(n)


def _render_human(r: dict) -> str:
    lines = [f"Market Sizing: {r['market_name']}  (profile: {r['profile']})", ""]
    for key in ("top_down", "bottoms_up"):
        if key in r:
            m = r[key]
            lines.append(f"  [{m['method']}]  TAM {_fmt(m['TAM'])} | SAM {_fmt(m['SAM'])} | SOM {_fmt(m['SOM'])}")
            if m.get("implied_customers_at_SOM") is not None:
                lines.append(f"      implied customers at SOM: {m['implied_customers_at_SOM']:,}")
    if "tam_divergence" in r:
        lines.append(f"  TAM divergence (top-down vs bottoms-up): {r['tam_divergence']:.1%}")
    lines.append("")
    for f in r["flags"]:
        lines.append(f"  ! {f}")
    lines.append("")
    lines.append("Method & assumptions (must travel with the number):")
    for a in r["method_and_assumptions"]:
        lines.append(f"  - {a}")
    return "\n".join(lines)


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description="Compute TAM/SAM/SOM by top-down AND bottoms-up (never a single number).")
    p.add_argument("--input", help="Path to JSON with top_down{} and bottoms_up{}")
    p.add_argument("--method", choices=["top-down", "bottoms-up", "both"], default=None,
                   help="overrides onboarding sizing_method")
    p.add_argument("--profile", default=None, choices=list(PROFILES),
                   help="overrides onboarding default_profile")
    p.add_argument("--output", choices=["human", "json"], default="human")
    p.add_argument("--sample", action="store_true", help="use the embedded sample")
    args = p.parse_args(argv)

    conf = _cfg.load_config() if _cfg else {}
    method = args.method or conf.get("sizing_method", "both")
    profile = args.profile or conf.get("default_profile", "b2b-saas")
    data = SAMPLE if (args.sample or not args.input) else json.load(open(args.input))
    try:
        result = size_market(data, method, profile)
    except ValueError as e:
        print(f"error: {e}", file=sys.stderr)
        return 2

    if args.output == "json":
        print(json.dumps(result, indent=2))
    else:
        print(_render_human(result))
    return 0


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/onboard.py (inlined — save as onboard.py to run)

```python
#!/usr/bin/env python3
"""onboard.py - Onboarding questionnaire for the market-research skill.

Stdlib-only. Asks the user a short set of questions BEFORE they size a market or field
a survey, then writes the answers to a customization config read by every tool in this
skill via config_loader.py. The answers become defaults for profile, survey confidence,
margin of error, and sizing method.

Modes: --show | --defaults | --set key=value (repeatable) | --reset | --scope {global,project}
"""

from __future__ import annotations

import argparse
import datetime as _dt
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import config_loader as cfg  # noqa: E402

NUMERIC_KEYS = {"default_confidence", "default_moe"}

QUESTIONS = [
    ("default_profile",
     "1. What market are you researching?",
     ["b2b-saas", "consumer", "enterprise", "marketplace", "hardware", "services"], str),
    ("default_confidence",
     "2. Default survey confidence level?",
     ["0.80", "0.85", "0.90", "0.95", "0.99"], float),
    ("default_moe",
     "3. Default survey margin of error (fraction, e.g. 0.05)?",
     None, float),
    ("sizing_method",
     "4. Default market-sizing method?",
     ["top-down", "bottoms-up", "both"], str),
]


def _print_questions() -> None:
    print(f"Onboarding questions — {cfg.SKILL}:\n")
    for _k, prompt, choices, _c in QUESTIONS:
        line = f"  {prompt}"
        if choices:
            line += f"   [{' / '.join(choices)}]"
        print(line)


def run_interactive(config: dict) -> dict:
    print(f"Onboarding — {cfg.SKILL}. Press Enter to keep the current/default value.\n")
    for key, prompt, choices, caster in QUESTIONS:
        suffix = f" [{'/'.join(choices)}]" if choices else ""
        cur = f" (current: {config.get(key)})" if config.get(key) is not None else ""
        raw = input(f"{prompt}{suffix}{cur}: ").strip()
        if not raw:
            continue
        try:
            config[key] = caster(raw)
        except ValueError:
            print(f"   ! invalid value for {key}, keeping current")
    return config


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description=f"Onboarding for the {cfg.SKILL} skill.")
    p.add_argument("--show", action="store_true")
    p.add_argument("--defaults", action="store_true", help="write built-in defaults, no prompt")
    p.add_argument("--set", action="append", default=[], metavar="key=value")
    p.add_argument("--reset", action="store_true")
    p.add_argument("--scope", choices=["global", "project"], default="global")
    args = p.parse_args(argv)

    if args.show:
        _print_questions()
        print("\nCurrent effective config:")
        print(json.dumps(cfg.load_config(), indent=2, sort_keys=True))
        return 0

    if args.reset:
        path = cfg.project_config_path() if args.scope == "project" else cfg.GLOBAL_CONFIG_PATH
        if path.exists():
            path.unlink(); print(f"removed {path}")
        else:
            print(f"no config at {path}")
        return 0

    config = cfg.load_config()

    if args.set:
        for item in args.set:
            if "=" not in item:
                print(f"error: --set expects key=value, got '{item}'", file=sys.stderr)
                return 2
            k, v = item.split("=", 1)
            if k in NUMERIC_KEYS:
                try:
                    v = float(v)
                except ValueError:
                    pass
            config[k] = v
    elif not args.defaults:
        if sys.stdin.isatty():
            config = run_interactive(config)
        else:
            print("non-interactive shell: use --defaults or --set key=value. Showing questions:\n")
            _print_questions()
            return 0

    config["setup_completed_at"] = _dt.datetime.now(_dt.timezone.utc).isoformat()
    path = cfg.write_config(config, scope=args.scope)
    print(f"saved {cfg.SKILL} customization -> {path}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/sample_size_planner.py (inlined — save as sample_size_planner.py to run)

```python
#!/usr/bin/env python3
"""sample_size_planner.py - Survey sample-size with finite-population correction + per-segment minima.

Stdlib-only. Deterministic. NO LLM calls.

Computes the classic proportion-estimate sample size:
    n0 = z^2 * p * (1-p) / e^2
then applies the finite-population correction (FPC) when a population N is given:
    n  = n0 / (1 + (n0 - 1)/N)
Also computes per-segment minimums and a proportional quota allocation, because a survey
powered overall is NOT powered per reported segment.

Usage:
    python3 sample_size_planner.py --sample
    python3 sample_size_planner.py --population 62000 --confidence 0.95 --moe 0.05 --proportion 0.5
    python3 sample_size_planner.py --input survey.json --output json
"""

from __future__ import annotations

import argparse
import json
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
try:
    import config_loader as _cfg
except ImportError:  # pragma: no cover
    _cfg = None

Z = {0.80: 1.2816, 0.85: 1.4395, 0.90: 1.6449, 0.95: 1.9600, 0.99: 2.5758}

SAMPLE = {
    "population": 62000,
    "confidence": 0.95,
    "margin_of_error": 0.05,
    "expected_proportion": 0.5,
    "segments": [
        {"name": "1-50 employees", "population_share": 0.55},
        {"name": "51-250 employees", "population_share": 0.30},
        {"name": "251-1000 employees", "population_share": 0.15},
    ],
    "segment_moe": 0.08,
}


def _z(conf: float) -> float:
    if conf not in Z:
        raise ValueError(f"confidence must be one of {sorted(Z)}.")
    return Z[conf]


def base_n(conf: float, moe: float, p: float, population: float | None) -> dict:
    if not 0.0 < p < 1.0:
        raise ValueError("expected_proportion must be in (0,1).")
    if not 0.0 < moe < 1.0:
        raise ValueError("margin_of_error must be in (0,1).")
    z = _z(conf)
    n0 = (z ** 2) * p * (1 - p) / (moe ** 2)
    if population and population > 0:
        n = n0 / (1 + (n0 - 1) / population)
        fpc_applied = True
    else:
        n = n0
        fpc_applied = False
    return {
        "confidence": conf,
        "margin_of_error": moe,
        "expected_proportion": p,
        "population": population,
        "n_unadjusted": math.ceil(n0),
        "n_with_fpc": math.ceil(n),
        "fpc_applied": fpc_applied,
        "z": z,
    }


def segment_plan(data: dict, overall: dict) -> dict:
    seg_moe = float(data.get("segment_moe", data.get("margin_of_error", 0.05)))
    conf = float(data.get("confidence", 0.95))
    p = float(data.get("expected_proportion", 0.5))
    z = _z(conf)
    per_seg_min = math.ceil((z ** 2) * p * (1 - p) / (seg_moe ** 2))

    segs = data.get("segments", [])
    total_quota = max(overall["n_with_fpc"], per_seg_min * len(segs)) if segs else overall["n_with_fpc"]
    out_segs = []
    for s in segs:
        share = float(s.get("population_share", 0.0))
        proportional = math.ceil(total_quota * share)
        quota = max(proportional, per_seg_min)
        out_segs.append({
            "name": s.get("name", "UNNAMED"),
            "population_share": share,
            "proportional_quota": proportional,
            "minimum_for_segment_moe": per_seg_min,
            "recommended_quota": quota,
        })
    return {
        "segment_margin_of_error": seg_moe,
        "minimum_per_segment": per_seg_min,
        "recommended_total_with_segment_floors": sum(s["recommended_quota"] for s in out_segs) if out_segs else total_quota,
        "segments": out_segs,
    }


def plan(data: dict) -> dict:
    overall = base_n(
        float(data.get("confidence", 0.95)),
        float(data.get("margin_of_error", 0.05)),
        float(data.get("expected_proportion", 0.5)),
        data.get("population"),
    )
    result = {"overall": overall}
    if data.get("segments"):
        result["segmentation"] = segment_plan(data, overall)
    result["notes"] = [
        "A survey powered overall is NOT powered per reported segment — fund the segment floors.",
        "expected_proportion=0.5 is the conservative (maximum-variance) default.",
        "FPC matters when the sample is a large fraction of the population (small N).",
    ]
    return result


def _render_human(r: dict) -> str:
    o = r["overall"]
    lines = ["Survey Sample-Size Plan", "",
             f"  Confidence: {o['confidence']:.0%}   MoE: {o['margin_of_error']:.0%}   p: {o['expected_proportion']}",
             f"  n (unadjusted):      {o['n_unadjusted']}",
             f"  n (with FPC):        {o['n_with_fpc']}  (population {o['population']}, fpc_applied={o['fpc_applied']})"]
    if "segmentation" in r:
        s = r["segmentation"]
        lines += ["", f"  Per-segment MoE: {s['segment_margin_of_error']:.0%}  => minimum {s['minimum_per_segment']} per segment",
                  f"  Recommended total with segment floors: {s['recommended_total_with_segment_floors']}", ""]
        for seg in s["segments"]:
            lines.append(f"    {seg['name']:24s} share {seg['population_share']:.0%}  "
                         f"proportional {seg['proportional_quota']}  recommended {seg['recommended_quota']}")
    lines += ["", "Notes:"]
    for n in r["notes"]:
        lines.append(f"  - {n}")
    return "\n".join(lines)


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description="Survey sample size with FPC + per-segment minima.")
    p.add_argument("--input", help="Path to JSON survey spec")
    p.add_argument("--population", type=float, default=None)
    p.add_argument("--confidence", type=float, default=None, help="overrides onboarding default_confidence")
    p.add_argument("--moe", type=float, default=None, help="margin of error (overrides onboarding default_moe)")
    p.add_argument("--proportion", type=float, default=0.5, help="expected proportion")
    p.add_argument("--output", choices=["human", "json"], default="human")
    p.add_argument("--sample", action="store_true", help="use the embedded sample")
    args = p.parse_args(argv)

    conf = _cfg.load_config() if _cfg else {}
    confidence = args.confidence if args.confidence is not None else conf.get("default_confidence", 0.95)
    moe = args.moe if args.moe is not None else conf.get("default_moe", 0.05)

    if args.sample:
        data = SAMPLE
    elif args.input:
        data = json.load(open(args.input))
    else:
        data = {"population": args.population, "confidence": confidence,
                "margin_of_error": moe, "expected_proportion": args.proportion}

    try:
        result = plan(data)
    except ValueError as e:
        print(f"error: {e}", file=sys.stderr)
        return 2

    if args.output == "json":
        print(json.dumps(result, indent=2))
    else:
        print(_render_human(result))
    return 0


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/segmentation_scorer.py (inlined — save as segmentation_scorer.py to run)

```python
#!/usr/bin/env python3
"""segmentation_scorer.py - Score candidate market segments against Kotler's actionability criteria.

Stdlib-only. Deterministic. NO LLM calls.

Each candidate segment is scored 0-100 across the five Kotler criteria for a useful segment:
  1. measurable      can you size and identify it?
  2. substantial     is it large/profitable enough to serve?
  3. accessible      can you reach it through channels?
  4. differentiable   does it respond differently from other segments?
  5. actionable      can you design and execute a program for it?

Segments failing the substantiality or accessibility gates are flagged: a demographic slice
that is unreachable or too small is not a market segment.

Usage:
    python3 segmentation_scorer.py --sample
    python3 segmentation_scorer.py --input segments.json --profile enterprise
    python3 segmentation_scorer.py --input segments.json --output json
"""

from __future__ import annotations

import argparse
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
try:
    import config_loader as _cfg
except ImportError:  # pragma: no cover
    _cfg = None

CRITERIA = ["measurable", "substantial", "accessible", "differentiable", "actionable"]
WEIGHTS = {"measurable": 0.15, "substantial": 0.25, "accessible": 0.25,
           "differentiable": 0.20, "actionable": 0.15}
GATE_FLOOR = 40.0  # substantiality + accessibility gate

# Profiles nudge the substantiality expectation (enterprise tolerates smaller, higher-value segments).
PROFILES = {
    "b2b-saas": 1.0,
    "consumer": 1.0,
    "enterprise": 0.85,
    "marketplace": 1.0,
    "hardware": 1.0,
    "services": 0.9,
}

SAMPLE = {
    "segments": [
        {"name": "Mid-market HR teams (51-250 emp)",
         "scores": {"measurable": 85, "substantial": 80, "accessible": 75, "differentiable": 70, "actionable": 80}},
        {"name": "Solopreneurs who 'might' want analytics",
         "scores": {"measurable": 40, "substantial": 30, "accessible": 35, "differentiable": 30, "actionable": 40}},
        {"name": "Enterprise CHROs (1000+ emp)",
         "scores": {"measurable": 90, "substantial": 95, "accessible": 50, "differentiable": 85, "actionable": 70}},
    ],
}


def score_segment(seg: dict, sub_mult: float) -> dict:
    raw = seg.get("scores", {})
    breakdown = {}
    composite = 0.0
    for c in CRITERIA:
        s = float(raw.get(c, 0.0))
        if c == "substantial":
            s = min(100.0, s / sub_mult)  # enterprise: smaller segments still count (divide by <1 raises)
        breakdown[c] = round(s, 1)
        composite += s * WEIGHTS[c]
    flags = []
    if breakdown["substantial"] < GATE_FLOOR:
        flags.append("FAILS SUBSTANTIALITY GATE: too small/unprofitable to be a target segment.")
    if breakdown["accessible"] < GATE_FLOOR:
        flags.append("FAILS ACCESSIBILITY GATE: no viable channel to reach it.")
    verdict = "DROP" if flags else ("TARGET" if composite >= 65 else "WATCH")
    return {
        "name": seg.get("name", "UNNAMED"),
        "composite": round(composite, 1),
        "breakdown": breakdown,
        "flags": flags,
        "verdict": verdict,
    }


def evaluate(data: dict, profile: str) -> dict:
    if profile not in PROFILES:
        raise ValueError(f"Unknown profile '{profile}'. Choose from {list(PROFILES)}.")
    mult = PROFILES[profile]
    scored = sorted((score_segment(s, mult) for s in data.get("segments", [])),
                    key=lambda x: x["composite"], reverse=True)
    return {
        "profile": profile,
        "segments": scored,
        "note": "A demographic or firmographic slice is not a segment unless it is substantial AND accessible.",
    }


def _render_human(r: dict) -> str:
    lines = [f"Segmentation Scoring (profile: {r['profile']})", ""]
    for s in r["segments"]:
        lines.append(f"[{s['verdict']}] {s['name']}  — composite {s['composite']}/100")
        for c, v in s["breakdown"].items():
            lines.append(f"      {c:16s} {v}")
        for f in s["flags"]:
            lines.append(f"      ! {f}")
        lines.append("")
    lines.append(f"note: {r['note']}")
    return "\n".join(lines)


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description="Score market segments against Kotler's 5 criteria.")
    p.add_argument("--input", help="Path to JSON with segments[]")
    p.add_argument("--profile", default=None, choices=list(PROFILES),
                   help="overrides onboarding default_profile")
    p.add_argument("--output", choices=["human", "json"], default="human")
    p.add_argument("--sample", action="store_true", help="use the embedded sample")
    args = p.parse_args(argv)

    conf = _cfg.load_config() if _cfg else {}
    profile = args.profile or conf.get("default_profile", "b2b-saas")
    data = SAMPLE if (args.sample or not args.input) else json.load(open(args.input))
    try:
        result = evaluate(data, profile)
    except ValueError as e:
        print(f"error: {e}", file=sys.stderr)
        return 2

    if args.output == "json":
        print(json.dumps(result, indent=2))
    else:
        print(_render_human(result))
    return 0


if __name__ == "__main__":
    sys.exit(main())
```
