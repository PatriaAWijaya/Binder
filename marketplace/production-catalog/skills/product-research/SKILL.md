---
name: product-research
description: "Use when planning or synthesizing user research: choosing the method, deciding how many participants, or turning coded notes into insights. Runs study_designer.py, saturation_planner.py and insight_synthesizer.py, which refuses single-source insights."
license: MIT
metadata:
  version: 2.9.0
  author: claude-code-skills
  tags: [research-ops, product-research, ux-research, jtbd, usability, saturation, insight-synthesis, research-repository]
  compatible_tools: [claude-code, codex-cli, cursor, antigravity, opencode, gemini-cli]
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined further down as a section with the same name — read that section when the text says to read the file. Nothing was removed; only the file references were rewritten to point at the sections. To run a command that names an inlined file, save that section to the same relative path first.

Inlined files:
- `references/repository_and_synthesis.md`
- `references/research_methods_canon.md`
- `references/sampling_and_saturation.md`
- `assets/research_plan_template.md`
- `scripts/ar_evaluator.py`
- `scripts/config_loader.py`
- `scripts/insight_synthesizer.py`
- `scripts/onboard.py`
- `scripts/saturation_planner.py`
- `scripts/study_designer.py`

Save the scripts together in one folder before running them: `ar_evaluator.py` imports `config_loader.py`, `insight_synthesizer.py`; `insight_synthesizer.py` imports `config_loader.py`; `onboard.py` imports `config_loader.py`; `saturation_planner.py` imports `config_loader.py`; `study_designer.py` imports `config_loader.py`.

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.

- None. Every file in the upstream skill directory other than SKILL.md is inlined above.


# product-research

Product / user research as an operational discipline: choosing the right method, sizing it honestly, and synthesizing findings into governed insights. The core rule: **method must match the goal**, and **an insight requires recurrence across independent participants** — a single quote is an anecdote.

## Purpose

Product researchers, ResearchOps teams, and PMs running discovery need method rigor and an insight repository they can trust. This skill structures three decisions:

Three deterministic tools:

1. the `scripts/study_designer.py` section below — Maps (research goal × product stage) to an appropriate method and emits a method-matched plan skeleton (objective, participant criteria, guide structure, success criteria). Redirects live A/B to `product-team/experiment-designer`.
2. the `scripts/saturation_planner.py` section below — Method-based sample guidance with an explicit **confidence label**: Nielsen problem-discovery (5/segment), Guest et al. thematic saturation (~12), and evaluative coverage. Never claims a prevalence rate from a small-n usability test.
3. the `scripts/insight_synthesizer.py` section below — Clusters coded observations by tag, counts distinct participants, ranks by cross-participant recurrence, and flags any candidate below the source threshold as an **ANECDOTE**, never promoting it to an insight.

## When to use

Invoke this skill when:

- You are planning a study and need the method to match the goal (generative vs evaluative vs validation).
- You need a defensible sample size / saturation rationale with a stated confidence.
- You have raw coded observations and need to synthesize insights without over-claiming.
- You are setting up or auditing a research repository and need the insight-vs-observation discipline.

**Do NOT use this skill to**: generate personas / journey maps (use `product-team/ux-researcher-designer`), plan a discovery sprint or validate an opportunity (use `product-team/product-discovery`), design or analyze a live product A/B experiment (use `product-team/experiment-designer`), or do market sizing / surveys (use the `market-research` sibling).

## Workflow

1. **Frame the study** — Fill the `assets/research_plan_template.md` section below (research questions, method rationale, participant criteria, analysis plan, repository tagging scheme).
2. **Pick the method** — Run the `scripts/study_designer.py` section below --goal {discovery|evaluative|validation} --stage {concept|prototype|beta|live} --profile {b2b-saas|consumer-app|enterprise|marketplace|hardware|platform}. Honor the redirect if it routes to experiment-designer.
3. **Size it** — Run the `scripts/saturation_planner.py` section below --method {usability|thematic|evaluative-coverage} --segments N. Record the confidence label and limits.
4. **Synthesize** — After fielding, code observations and run the `scripts/insight_synthesizer.py` section below --input observations.json --min-sources 3. Treat ANECDOTE-flagged clusters as signals to probe, not findings to ship.
5. **File in the repository** — Tag insights to the atomic schema at synthesis time, with their evidence and confidence.

## Scripts

| Script | Purpose | Profiles |
|---|---|---|
| the `scripts/study_designer.py` section below | (goal × stage) → method + plan skeleton | b2b-saas, consumer-app, enterprise, marketplace, hardware, platform |
| the `scripts/saturation_planner.py` section below | Method-based sample guidance + confidence | n/a (method-driven) |
| the `scripts/insight_synthesizer.py` section below | Cluster observations, flag anecdotes | n/a (evidence-driven) |

All three: stdlib-only, `--help`, `--sample`, `--output {human,json}`.

## Onboarding & customization

Run the onboarding questionnaire **once before you start** — it captures your defaults so every tool in this skill is pre-configured. Customization is the point: the answers actually change tool behavior (e.g. the insight source-threshold).

```bash
python3 the `scripts/onboard.py` section below            # interactive (also: --defaults, --set key=value, --reset)
python3 the `scripts/onboard.py` section below --show     # see the questions + current effective config
```

Answers are saved to `~/.config/research-ops/product-research.json` (global) or `./.research-ops/product-research.json` (`--scope project`) and are read automatically by the `scripts/config_loader.py` section below. They set the default product **profile**, the **insight source-threshold** (how many independent participants make a finding an insight, not an anecdote), the default **saturation method**, and the **high-stakes** flag. CLI flags always override saved config; `RESEARCH_OPS_NO_CONFIG=1` ignores it.

**The four questions:** product profile · insight source-threshold · saturation method · high-stakes flag.

## Optimize with autoresearch (opt-in)

This skill ships an **isolated, opt-in** bridge to `engineering/autoresearch-agent`. Only when you ask to "optimize the synthesis" / "run a loop" does an autoresearch experiment iteratively refine the coding/clustering of a fixed evidence set so more cross-participant patterns surface. the `scripts/ar_evaluator.py` section below is the ground-truth evaluator; it prints `validated_insights: <int>` (higher is better). It optimizes the **coding**, never fabricates evidence.

```bash
/autoresearch-agent:setup --domain custom --name insight-synthesis \
  --target observations.json \
  --eval "python3 ar_evaluator.py --target observations.json" \
  --metric validated_insights --direction higher
/ar-loop custom/insight-synthesis
```

Isolated: no hard dependency — autoresearch runs only on demand, and the loop edits `observations.json`, never the evaluator.

## References

- the `references/research_methods_canon.md` section below — Portigal *Interviewing Users*; Christensen/Ulwick JTBD; Rohrer's UX-research methods landscape (NN/g); Sauro & Lewis *Quantifying the User Experience*; Goodman/Kuniavsky.
- the `references/sampling_and_saturation.md` section below — Nielsen "test with 5 users"; Guest, Bunce & Johnson saturation; Faulkner on more-than-5; Sauro usability sample size; Braun & Clarke thematic analysis.
- the `references/repository_and_synthesis.md` section below — ResearchOps / atomic research (Tomer Sharon "Polaris"); insight-vs-observation discipline; repository governance; affinity mapping; democratization guardrails.

## Assumptions

- Method selection assumes you can name the goal honestly; if the goal is fuzzy, grill it first (the goal drives everything).
- Saturation guidance is method-based, not a power calculation — usability tests find problems, not prevalence rates.
- The synthesizer counts evidence you provide; coding quality is upstream of it. Garbage tags → garbage clusters.
- The insight threshold (`--min-sources`) defaults to 3; raise it for high-stakes or heterogeneous populations.

## Anti-patterns

- **Mismatching method to goal.** A usability test cannot discover unmet needs; an interview cannot measure task success.
- **Reporting usability problems as percentages.** Small-n tests surface problems, not population rates.
- **Promoting an anecdote to an insight.** One participant is a signal to probe, not a finding.
- **Framing interview questions as feature reactions.** Probe the job-to-be-done and recent real behavior, not hypothetical opinions.
- **Synthesizing without a repository scheme.** Tag at synthesis time, or insights rot unfindable.

## Distinct from

| Neighbor | Scope | Difference |
|---|---|---|
| `product-team/ux-researcher-designer` | Personas, journey maps, usability frameworks tied to design output | That produces **artifacts**; this is **method + repository discipline** |
| `product-team/product-discovery` | Opportunity validation, discovery-sprint planning | That plans **discovery sprints**; this designs and synthesizes the **research** |
| `product-team/experiment-designer` | Live product A/B hypothesis + sample size | That runs **live experiments**; this runs **qualitative/evaluative research** |
| `market-research` (sibling) | Market sizing, surveys, segmentation | That studies **the market**; this studies **users** |
| [`interview-mapper`](../interview-mapper/SKILL.md) (sibling) | Transcript-level coding: verbatim quote verification, per-lens coding, cross-run consensus | That codes the **transcript itself**; this synthesizes **already-coded observations** into insights — never touches the raw transcript |

## Quick examples

```bash
python3 the `scripts/study_designer.py` section below --sample
python3 the `scripts/saturation_planner.py` section below --method thematic --segments 3
python3 the `scripts/insight_synthesizer.py` section below --sample --min-sources 3
```

The synthesizer sample correctly promotes "import-confusion" (3 independent participants) to INSIGHT and flags "wants-slack" (1 participant) as an ANECDOTE.

## Forcing-question library (Matt Pocock grill discipline)

Walked one at a time by `/cs-grill-research-ops` or the orchestrator. Recommended answer + canon citation per question. Never bundled.

1. **"Is this study generative (discover problems) or evaluative (test a solution)?"**
   Recommended: name it first — the method follows from the goal.
   Canon: Rohrer, *When to Use Which User-Experience Research Methods* (NN/g).

2. **"What's your sample size and saturation rationale — and at what confidence?"**
   Recommended: method-based n (5/segment usability; ~12 for thematic saturation), state the confidence.
   Canon: Nielsen; Guest, Bunce & Johnson (2006); Faulkner (2003).

3. **"How many independent participants support each insight — or is it a single-source anecdote?"**
   Recommended: require recurrence across ≥3 sources before calling it an insight; flag singletons.
   Canon: atomic research / ResearchOps; Braun & Clarke thematic analysis.

4. **"Are your interview / usability tasks framed as outcomes (jobs) or as feature reactions?"**
   Recommended: frame around the job-to-be-done and recent real behavior, not hypothetical opinion.
   Canon: Christensen/Ulwick Jobs-to-be-Done; Portigal *Interviewing Users*.

5. **"Where does this land in the repository, and how is it tagged for reuse?"**
   Recommended: tag to the atomic schema at synthesis time, not later.
   Canon: Tomer Sharon, *Polaris* / ResearchOps repository practice.

Walk depth-first. Lock 1-2 before opening 3-5. After all are answered, invoke the `scripts/study_designer.py` section below → the `scripts/saturation_planner.py` section below → (after fielding) the `scripts/insight_synthesizer.py` section below.

## references/repository_and_synthesis.md (inlined)

# Research Repository and Synthesis

Reference for turning observations into governed insights. Pairs with `insight_synthesizer.py`.

## Observation vs insight

The foundational discipline of ResearchOps is the distinction between an **observation** (a single piece of evidence — one participant did or said one thing) and an **insight** (a pattern that recurs across independent sources and carries an implication). Promoting an observation to an insight because it was vivid or confirmed a prior is the cardinal sin of synthesis. The synthesizer enforces a source threshold: a candidate supported by fewer than the threshold of distinct participants is labeled an ANECDOTE and is never promoted.

## Atomic research

Tomer Sharon's **atomic research** model (and the "Polaris" repository concept) decomposes research into reusable units: *Experiments → Facts (observations) → Insights → Recommendations*. Facts are tagged and stored so that insights can be traced back to evidence and reused across studies. The payoff is a repository where a claim can always be drilled down to the observations that support it — and where the same evidence can support future questions.

## Affinity mapping

The classic synthesis technique is affinity mapping: cluster observations into emergent themes bottom-up, then name the themes. The `insight_synthesizer.py` tool is a deterministic, tag-based proxy for this — it clusters by the codes you assign and ranks by cross-participant recurrence. The human still does the interpretive naming; the tool enforces the counting discipline.

## Repository governance and democratization

As organizations democratize research (PMs and designers running their own studies), the repository becomes the guardrail. Governance practices: a consistent tagging taxonomy, evidence linked to every insight, a confidence field, and a review step before an insight is marked "validated." Without governance, democratized research produces a pile of unsearchable anecdotes; with it, the repository compounds in value.

## Sources

1. Sharon, T., *Validating Product Ideas Through Lean User Research* (Rosenfeld, 2016) and the atomic-research / Polaris model.
2. ResearchOps Community, *Research Repositories* and *Democratization* working-group reports.
3. Braun, V., & Clarke, V., *Thematic Analysis: A Practical Guide* (Sage, 2022).
4. Beyer, H., & Holtzblatt, K., *Contextual Design* (1998) — affinity diagramming.
5. Dovetail / EnjoyHQ practitioner guides on insight repositories and tagging taxonomies.
6. Kaplan, K., *Taxonomy 101* and *Research Repositories* — Nielsen Norman Group.

## references/research_methods_canon.md (inlined)

# Product Research Methods Canon

Reference for method selection. Pairs with `study_designer.py`.

## The two-axis map

UX/product research methods sort along two axes (Rohrer, NN/g): **attitudinal vs behavioral** (what people say vs what they do) and **qualitative vs quantitative** (why/how vs how-many). The single most important pre-method decision is the **goal**:

- **Generative (discovery)** — you don't yet know the problem. Methods: semi-structured interviews, contextual inquiry, diary studies. Output: themes, unmet needs, jobs-to-be-done.
- **Evaluative** — you have a solution and want to know if it works. Methods: moderated/unmoderated usability tests, concept tests. Output: task-success, severity-rated problems.
- **Validation** — you want to confirm demand/desirability before building. Methods: surveys, preference tests, fake-door tests, and (when live) A/B experiments.

Picking an evaluative method for a generative goal — "let's usability-test our way to product strategy" — is the most common and most expensive error.

## Interviewing discipline

Steve Portigal's *Interviewing Users* is the operative craft reference: ask about **recent, specific, real behavior** ("tell me about the last time you…"), not hypotheticals or opinions ("would you use…"). People are unreliable narrators of their future selves but good storytellers of their past.

## Jobs-to-be-Done

Christensen's and Ulwick's JTBD reframes research around the **progress a person is trying to make** in a circumstance, not their demographics or feature preferences. Outcome-Driven Innovation (Ulwick) operationalizes this into measurable desired outcomes — a bridge between qualitative discovery and quantitative validation.

## Mixed methods

Strong research triangulates: qualitative discovery surfaces hypotheses; quantitative validation sizes them. Sauro & Lewis (*Quantifying the User Experience*) provides the statistical backbone for turning usability observations into defensible metrics (task time, completion, SUS) without over-claiming from small samples.

## Sources

1. Portigal, S., *Interviewing Users*, 2nd ed. (Rosenfeld, 2023).
2. Christensen, Hall, Dillon & Duncan, *Competing Against Luck* (2016) — Jobs-to-be-Done.
3. Ulwick, A., *Jobs to Be Done: Theory to Practice* (2016) — Outcome-Driven Innovation.
4. Rohrer, C., *When to Use Which User-Experience Research Methods* — Nielsen Norman Group.
5. Sauro, J., & Lewis, J., *Quantifying the User Experience*, 2nd ed. (Morgan Kaufmann, 2016).
6. Goodman, Kuniavsky & Moed, *Observing the User Experience*, 2nd ed. (2012).

## references/sampling_and_saturation.md (inlined)

# Sampling and Saturation

Reference for how many participants. Pairs with `saturation_planner.py`.

## Usability: the "5 users" result

Nielsen and Landauer's model says the proportion of usability problems found with n users is 1 − (1 − p)ⁿ, where p is the average probability that a single user surfaces a given problem (~0.31 in their data). At n = 5, that is ~85% of problems — hence "test with 5 users." Two crucial caveats the planner enforces:

1. **Per segment.** The 5-user result holds *within a homogeneous user group*. If you have distinct segments that behave differently, you need ~5 per segment.
2. **Problems, not rates.** A small-n usability test finds *whether* a problem exists; it cannot estimate the *prevalence* of that problem in the population. Never report "60% of users struggled" from a 5-person test.

Faulkner (2003) showed real variance: while the average across many 5-person samples is ~85%, individual 5-person runs ranged from ~55% to 100%. When stakes or heterogeneity are high, run more.

## Qualitative: thematic saturation

For interview-based thematic research, Guest, Bunce & Johnson (2006) found that **saturation** — the point where new interviews stop yielding new themes — typically occurs by ~12 interviews in a homogeneous group, with the basic elements present by ~6. Saturation is **observed, not guaranteed**: track the new-theme rate and stop when it flattens, rather than committing to a fixed n blindly. Heterogeneous populations need more, and per-group saturation applies just as in usability.

## Reporting confidence honestly

The planner attaches a confidence label (LOW / MODERATE / MODERATE-HIGH) and explicit limits to every plan, because the failure mode in product research is not too-small samples per se — it is **over-claiming** from whatever sample you ran. State the method, the n, and what the method can and cannot support.

## Sources

1. Nielsen, J., & Landauer, T., *A mathematical model of the finding of usability problems* — INTERCHI 1993.
2. Nielsen, J., *Why You Only Need to Test with 5 Users* — NN/g (2000).
3. Faulkner, L., *Beyond the five-user assumption* — Behavior Research Methods 2003;35:379-383.
4. Guest, G., Bunce, A., & Johnson, L., *How many interviews are enough?* — Field Methods 2006;18:59-82.
5. Braun, V., & Clarke, V., *Using thematic analysis in psychology* — Qual Res Psychol 2006;3:77-101.
6. Sauro, J., & Lewis, J., *Quantifying the User Experience*, 2nd ed. (2016) — confidence intervals for small samples.

## assets/research_plan_template.md (inlined)

# Product Research Plan — Template

> Fill this before running the tools. Method must match the goal. An insight requires
> recurrence across independent participants — a single quote is an anecdote.

## 1. Study identification
- Study name:
- Product / feature:
- Stage: [concept | prototype | beta | live]
- Profile: [b2b-saas | consumer-app | enterprise | marketplace | hardware | platform]

## 2. Goal & questions
- Goal: [discovery (generative) | evaluative | validation]
- Research questions (3-5, answerable, not leading):
- The product decision this informs:

## 3. Method (from `study_designer.py`)
- Recommended method:
- Why it matches the goal:
- (If live A/B → route to product-team/experiment-designer.)

## 4. Participants
- Target segment(s) + screener (screen for the job, not a job title):
- Per-segment recruiting if reporting per segment? [yes/no]
- Exclusions (internal, biased, repeat):

## 5. Sample & saturation (from `saturation_planner.py`)
- Method: [usability | thematic | evaluative-coverage]
- n per segment + total:
- Confidence label + limits:

## 6. Study guide skeleton
1.
2.
3.
4.
5.

## 7. Analysis & synthesis
- Coding / tagging scheme (atomic taxonomy):
- Insight threshold (min distinct participants): ___ (default 3)
- Synthesis tool: `insight_synthesizer.py`

## 8. Repository
- Where insights are filed + tagging taxonomy:
- Evidence linked to each insight? [yes — required]
- Confidence field per insight? [yes — required]

## 9. Confidence statement
- What this study can and cannot support:

## scripts/ar_evaluator.py (inlined — save as ar_evaluator.py to run)

```python
#!/usr/bin/env python3
"""ar_evaluator.py - Autoresearch evaluator for the product-research skill (OPT-IN).

Stdlib-only. The ISOLATED bridge to engineering/autoresearch-agent. It does NOT call
autoresearch; it is the ground-truth evaluator an autoresearch loop runs after editing
the target coded-observations file. It reads an observations JSON, runs insight_synthesizer
at the configured source threshold, and prints ONE metric line:

    validated_insights: <int>   (higher is better — clusters that clear the source threshold)

This optimizes the CODING/synthesis of a fixed evidence set (merging/splitting tags so
cross-participant patterns surface) — not the evidence itself. The user opts in explicitly:
    /autoresearch-agent:setup --domain custom --name insight-synthesis \\
      --target observations.json --eval "python3 ar_evaluator.py --target observations.json" \\
      --metric validated_insights --direction higher

Direct use:
    python3 ar_evaluator.py --sample
    python3 ar_evaluator.py --target observations.json --min-sources 3
"""

from __future__ import annotations

import argparse
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import config_loader as cfg  # noqa: E402
import insight_synthesizer as isyn  # noqa: E402

METRIC = "validated_insights"


def main(argv: list[str] | None = None) -> int:
    c = cfg.load_config()
    p = argparse.ArgumentParser(description="Autoresearch evaluator: count of validated insights.")
    p.add_argument("--target", help="path to observations JSON (or env AR_TARGET)")
    p.add_argument("--min-sources", type=int, default=None, help="overrides onboarding insight_min_sources")
    p.add_argument("--sample", action="store_true")
    args = p.parse_args(argv)

    min_sources = args.min_sources if args.min_sources is not None else int(c.get("insight_min_sources", 3))

    if args.sample:
        data = isyn.SAMPLE
    else:
        target = args.target or os.environ.get("AR_TARGET")
        if not target:
            print("error: provide --target <observations.json> or set AR_TARGET", file=sys.stderr)
            return 2
        try:
            with open(target) as f:
                data = json.load(f)
        except (OSError, json.JSONDecodeError) as e:
            print(f"{METRIC}: N/A")
            print(f"error: {e}", file=sys.stderr)
            return 1

    result = isyn.synthesize(data, min_sources)
    count = sum(1 for c2 in result["candidates"] if c2["classification"] == "INSIGHT")
    print(f"{METRIC}: {count}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/config_loader.py (inlined — save as config_loader.py to run)

```python
#!/usr/bin/env python3
"""config_loader.py - Customization loader for the product-research skill.

Stdlib-only. Importable from the skill's other scripts. Precedence (highest wins):
  1. Project config:  <cwd>/.research-ops/product-research.json
  2. Global config:   ~/.config/research-ops/product-research.json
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

SKILL = "product-research"

GLOBAL_CONFIG_DIR = Path.home() / ".config" / "research-ops"
GLOBAL_CONFIG_PATH = GLOBAL_CONFIG_DIR / f"{SKILL}.json"
PROJECT_CONFIG_DIRNAME = ".research-ops"

DEFAULTS: dict[str, Any] = {
    "version": 1,
    "skill": SKILL,
    "default_profile": "b2b-saas",
    "insight_min_sources": 3,
    "default_method": "usability",
    "stakes_high": False,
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

## scripts/insight_synthesizer.py (inlined — save as insight_synthesizer.py to run)

```python
#!/usr/bin/env python3
"""insight_synthesizer.py - Cluster coded observations into candidate insights; flag anecdotes.

Stdlib-only. Deterministic. NO LLM calls. NEVER fabricates an insight: it counts evidence,
clusters by tag, ranks by cross-participant recurrence, and flags any candidate supported by
fewer than --min-sources independent participants as an ANECDOTE, not an insight.

Input: a list of observations, each with {participant, tag, note}. The synthesizer groups by
tag, counts distinct participants per tag, and ranks. This is the atomic-research discipline:
an observation is evidence; an insight requires recurrence across independent sources.

Usage:
    python3 insight_synthesizer.py --sample
    python3 insight_synthesizer.py --input observations.json --min-sources 3
    python3 insight_synthesizer.py --input observations.json --output json
"""

from __future__ import annotations

import argparse
import json
import os
import sys
from collections import defaultdict

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
try:
    import config_loader as _cfg
except ImportError:  # pragma: no cover
    _cfg = None

SAMPLE = {
    "study": "Onboarding discovery (mid-market HR)",
    "observations": [
        {"participant": "P1", "tag": "import-confusion", "note": "Couldn't find CSV import."},
        {"participant": "P2", "tag": "import-confusion", "note": "Expected import on the dashboard."},
        {"participant": "P3", "tag": "import-confusion", "note": "Gave up looking for bulk upload."},
        {"participant": "P1", "tag": "permissions-unclear", "note": "Unsure who could see reports."},
        {"participant": "P4", "tag": "permissions-unclear", "note": "Worried about data visibility."},
        {"participant": "P2", "tag": "wants-slack", "note": "Asked for a Slack integration."},
    ],
}


def synthesize(data: dict, min_sources: int) -> dict:
    obs = data.get("observations", [])
    by_tag_participants = defaultdict(set)
    by_tag_notes = defaultdict(list)
    for o in obs:
        tag = o.get("tag", "untagged")
        part = o.get("participant", "UNKNOWN")
        by_tag_participants[tag].add(part)
        by_tag_notes[tag].append({"participant": part, "note": o.get("note", "")})

    candidates = []
    for tag, parts in by_tag_participants.items():
        n_sources = len(parts)
        is_insight = n_sources >= min_sources
        candidates.append({
            "tag": tag,
            "distinct_participants": n_sources,
            "observation_count": len(by_tag_notes[tag]),
            "classification": "INSIGHT" if is_insight else "ANECDOTE (single/low-source — do not generalize)",
            "evidence": by_tag_notes[tag],
        })
    candidates.sort(key=lambda c: (c["distinct_participants"], c["observation_count"]), reverse=True)

    total_participants = len({o.get("participant") for o in obs})
    return {
        "study": data.get("study", "UNSPECIFIED"),
        "min_sources_for_insight": min_sources,
        "total_participants": total_participants,
        "candidates": candidates,
        "note": "An observation is evidence; an insight requires recurrence across independent participants. "
                "Anecdotes are surfaced, never promoted to insights.",
    }


def _render_human(r: dict) -> str:
    lines = [f"Insight Synthesis: {r['study']}",
             f"  total participants: {r['total_participants']}   insight threshold: >= {r['min_sources_for_insight']} sources", ""]
    for c in r["candidates"]:
        lines.append(f"[{c['classification']}] {c['tag']}  "
                     f"({c['distinct_participants']} participants, {c['observation_count']} observations)")
        for e in c["evidence"]:
            lines.append(f"      {e['participant']}: {e['note']}")
        lines.append("")
    lines.append(f"note: {r['note']}")
    return "\n".join(lines)


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description="Cluster coded observations into insights; flag anecdotes.")
    p.add_argument("--input", help="Path to JSON with observations[]")
    p.add_argument("--min-sources", type=int, default=None,
                   help="min distinct participants to call it an insight (overrides onboarding)")
    p.add_argument("--output", choices=["human", "json"], default="human")
    p.add_argument("--sample", action="store_true", help="use the embedded sample")
    args = p.parse_args(argv)

    conf = _cfg.load_config() if _cfg else {}
    min_sources = args.min_sources if args.min_sources is not None else int(conf.get("insight_min_sources", 3))
    data = SAMPLE if (args.sample or not args.input) else json.load(open(args.input))
    result = synthesize(data, min_sources)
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
"""onboard.py - Onboarding questionnaire for the product-research skill.

Stdlib-only. Asks the user a short set of questions BEFORE they plan a study, then
writes the answers to a customization config read by every tool in this skill via
config_loader.py. The answers become defaults for profile, the insight source-threshold,
the default saturation method, and the high-stakes flag.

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

INT_KEYS = {"insight_min_sources"}
BOOL_KEYS = {"stakes_high"}

QUESTIONS = [
    ("default_profile",
     "1. What kind of product is this?",
     ["b2b-saas", "consumer-app", "enterprise", "marketplace", "hardware", "platform"], str),
    ("insight_min_sources",
     "2. How many independent participants must support a finding before it counts as an insight (not an anecdote)?",
     None, int),
    ("default_method",
     "3. Default sample-saturation method?",
     ["usability", "thematic", "evaluative-coverage"], str),
    ("stakes_high",
     "4. Is this high-stakes / high-heterogeneity research (raise sample sizes)?",
     ["true", "false"], str),
]


def _coerce(key: str, value: str):
    if key in INT_KEYS:
        return int(value)
    if key in BOOL_KEYS:
        return str(value).strip().lower() in ("true", "yes", "y", "1")
    return value


def _print_questions() -> None:
    print(f"Onboarding questions — {cfg.SKILL}:\n")
    for _k, prompt, choices, _c in QUESTIONS:
        line = f"  {prompt}"
        if choices:
            line += f"   [{' / '.join(choices)}]"
        print(line)


def run_interactive(config: dict) -> dict:
    print(f"Onboarding — {cfg.SKILL}. Press Enter to keep the current/default value.\n")
    for key, prompt, choices, _caster in QUESTIONS:
        suffix = f" [{'/'.join(choices)}]" if choices else ""
        cur = f" (current: {config.get(key)})" if config.get(key) is not None else ""
        raw = input(f"{prompt}{suffix}{cur}: ").strip()
        if not raw:
            continue
        try:
            config[key] = _coerce(key, raw)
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
            try:
                config[k] = _coerce(k, v)
            except ValueError:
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

## scripts/saturation_planner.py (inlined — save as saturation_planner.py to run)

```python
#!/usr/bin/env python3
"""saturation_planner.py - Method-based participant/sample guidance with a confidence label.

Stdlib-only. Deterministic. NO LLM calls. NEVER fabricates insight: it gives method-based
sample guidance and an explicit confidence level, surfacing limits.

Models:
  - usability (Nielsen): ~5 users per segment uncovers ~85% of problems at typical p=0.31;
    problems found = 1 - (1 - p)^n.
  - thematic saturation (Guest et al.): ~12 interviews per homogeneous group typically
    reaches saturation; >5 (Faulkner) when stakes/heterogeneity are high.
  - evaluative coverage: detectable-problem coverage for a chosen per-problem detection rate.

Usage:
    python3 saturation_planner.py --sample
    python3 saturation_planner.py --method usability --segments 2 --detection-rate 0.31
    python3 saturation_planner.py --method thematic --segments 3 --output json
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

METHODS = ["usability", "thematic", "evaluative-coverage"]


def usability_plan(segments: int, p: float, target_coverage: float) -> dict:
    # n per segment to reach target coverage: n = ln(1 - target) / ln(1 - p)
    import math
    if not 0.0 < p < 1.0:
        raise ValueError("detection-rate must be in (0,1).")
    n = math.ceil(math.log(1 - target_coverage) / math.log(1 - p))
    coverage_at_5 = 1 - (1 - p) ** 5
    return {
        "method": "usability",
        "per_problem_detection_rate": p,
        "target_coverage": target_coverage,
        "n_per_segment": n,
        "segments": segments,
        "total_participants": n * segments,
        "coverage_at_5_per_segment": round(coverage_at_5, 3),
        "confidence": "MODERATE" if n >= 5 else "LOW (small-n usability finds problems, not rates)",
        "limits": "Usability tests surface problems, not their population prevalence. Do not report percentages.",
    }


def thematic_plan(segments: int, stakes_high: bool) -> dict:
    base = 12  # Guest et al. typical saturation for a homogeneous group
    per_segment = base if not stakes_high else max(base, 15)
    return {
        "method": "thematic",
        "n_per_segment": per_segment,
        "segments": segments,
        "total_participants": per_segment * segments,
        "confidence": "MODERATE-HIGH" if per_segment >= 12 else "LOW",
        "limits": "Saturation is observed, not guaranteed; track new-theme rate and stop when it flattens. "
                  "Faulkner (2003): more than 5 when heterogeneity or stakes are high.",
    }


def evaluative_coverage_plan(segments: int, n_per_segment: int, p: float) -> dict:
    coverage = 1 - (1 - p) ** n_per_segment
    return {
        "method": "evaluative-coverage",
        "per_problem_detection_rate": p,
        "n_per_segment": n_per_segment,
        "segments": segments,
        "expected_problem_coverage": round(coverage, 3),
        "confidence": "MODERATE" if coverage >= 0.8 else "LOW",
        "limits": "Coverage is for the assumed detection rate; rarer problems need more participants.",
    }


def plan(method: str, segments: int, p: float, target: float, stakes_high: bool, n: int) -> dict:
    if method == "usability":
        out = usability_plan(segments, p, target)
    elif method == "thematic":
        out = thematic_plan(segments, stakes_high)
    elif method == "evaluative-coverage":
        out = evaluative_coverage_plan(segments, n, p)
    else:
        raise ValueError(f"method must be one of {METHODS}.")
    out["disclaimer"] = "Method-based guidance with explicit confidence. This is not a power calculation; " \
                        "it never claims an insight the data cannot support."
    return out


def _render_human(r: dict) -> str:
    lines = [f"Saturation / Sample Plan  (method: {r['method']})", ""]
    for k, v in r.items():
        if k in ("method",):
            continue
        lines.append(f"  {k:32s} : {v}")
    return "\n".join(lines)


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description="Method-based product-research sample guidance with confidence.")
    p.add_argument("--method", choices=METHODS, default=None, help="overrides onboarding default_method")
    p.add_argument("--segments", type=int, default=1)
    p.add_argument("--detection-rate", type=float, default=0.31, help="per-problem detection rate (usability)")
    p.add_argument("--target-coverage", type=float, default=0.85, help="target problem coverage (usability)")
    p.add_argument("--stakes-high", action="store_true", help="raise thematic n for high heterogeneity/stakes")
    p.add_argument("--n-per-segment", type=int, default=8, help="n per segment (evaluative-coverage)")
    p.add_argument("--output", choices=["human", "json"], default="human")
    p.add_argument("--sample", action="store_true", help="use the embedded sample")
    args = p.parse_args(argv)

    conf = _cfg.load_config() if _cfg else {}
    method = args.method or conf.get("default_method", "usability")
    stakes_high = args.stakes_high or bool(conf.get("stakes_high", False))

    if args.sample:
        try:
            result = plan("usability", 2, 0.31, 0.85, False, 8)
        except ValueError as e:
            print(f"error: {e}", file=sys.stderr)
            return 2
    else:
        try:
            result = plan(method, args.segments, args.detection_rate,
                          args.target_coverage, stakes_high, args.n_per_segment)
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

## scripts/study_designer.py (inlined — save as study_designer.py to run)

```python
#!/usr/bin/env python3
"""study_designer.py - Select a product-research method from goal + stage, emit a plan skeleton.

Stdlib-only. Deterministic. NO LLM calls.

Maps (research goal x product stage) to an appropriate method and emits a method-matched
plan skeleton (objective framing, participant criteria, task/guide structure, success
criteria). The core discipline: GENERATIVE goals (discover problems) and EVALUATIVE goals
(test a solution) demand different methods — picking the wrong one is the most common error.

Usage:
    python3 study_designer.py --sample
    python3 study_designer.py --goal discovery --stage concept --profile b2b-saas
    python3 study_designer.py --goal evaluative --stage live --output json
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

PROFILES = ["b2b-saas", "consumer-app", "enterprise", "marketplace", "hardware", "platform"]

# (goal, stage) -> method. goal in {discovery, evaluative, validation}; stage in {concept, prototype, beta, live}
METHOD_MAP = {
    ("discovery", "concept"): "generative interviews (semi-structured)",
    ("discovery", "prototype"): "contextual inquiry",
    ("discovery", "beta"): "diary study + follow-up interviews",
    ("discovery", "live"): "behavioral analytics review + generative interviews",
    ("evaluative", "concept"): "concept test (comprehension + desirability)",
    ("evaluative", "prototype"): "moderated usability test",
    ("evaluative", "beta"): "unmoderated usability test + task-success metrics",
    ("evaluative", "live"): "benchmark usability study (SUS / task time)",
    ("validation", "concept"): "survey (desirability + willingness signals)",
    ("validation", "prototype"): "prototype A/B preference test",
    ("validation", "beta"): "fake-door / feature-demand test",
    ("validation", "live"): "live A/B experiment (route to product-team/experiment-designer)",
}

GUIDE_SKELETONS = {
    "generative": ["Warm-up + context", "Recent relevant experience (story, not opinion)",
                   "Workarounds + frustrations", "Jobs-to-be-done probe", "Magic-wand / wrap"],
    "evaluative": ["Pre-task context", "Task 1 (representative)", "Task 2 (edge)",
                   "Observation: where do they hesitate/err?", "Post-task SUS / debrief"],
    "validation": ["Screener", "Stimulus exposure", "Comprehension + desirability items",
                   "Trade-off / preference items", "Behavioral-intent item"],
}


def design(goal: str, stage: str, profile: str) -> dict:
    if profile not in PROFILES:
        raise ValueError(f"Unknown profile '{profile}'. Choose from {PROFILES}.")
    key = (goal, stage)
    if key not in METHOD_MAP:
        raise ValueError(f"No method for goal={goal}, stage={stage}. "
                         f"goal in [discovery,evaluative,validation]; stage in [concept,prototype,beta,live].")
    method = METHOD_MAP[key]
    family = "generative" if goal == "discovery" else ("evaluative" if goal == "evaluative" else "validation")
    redirect = None
    if "experiment-designer" in method:
        redirect = "Live A/B is a product experiment — use product-team/experiment-designer, not this skill."
    return {
        "goal": goal,
        "stage": stage,
        "profile": profile,
        "method": method,
        "method_family": family,
        "objective_framing": f"A {family} study at the {stage} stage to {('discover unmet needs' if family=='generative' else 'evaluate the solution' if family=='evaluative' else 'validate demand/desirability')}.",
        "participant_criteria": [
            "Recruit to the target segment (screen for the job, not a job title).",
            "Exclude internal/biased participants and prior-study repeats unless longitudinal.",
            "Recruit per-segment if results will be reported per-segment.",
        ],
        "guide_skeleton": GUIDE_SKELETONS[family],
        "success_criteria": [
            "Generative: themes recur across independent participants (saturation).",
            "Evaluative: task-success rate + severity-rated problem list.",
            "Validation: pre-registered desirability / preference threshold.",
        ],
        "redirect": redirect,
        "note": "Method must match the goal. A usability test cannot discover unmet needs; an interview cannot measure task success.",
    }


def _render_human(r: dict) -> str:
    lines = [f"Study Design: goal={r['goal']}, stage={r['stage']}, profile={r['profile']}", "",
             f"  Recommended method: {r['method']}  (family: {r['method_family']})",
             f"  Objective: {r['objective_framing']}", "", "  Participant criteria:"]
    for c in r["participant_criteria"]:
        lines.append(f"    - {c}")
    lines.append("  Guide skeleton:")
    for i, g in enumerate(r["guide_skeleton"], 1):
        lines.append(f"    {i}. {g}")
    lines.append("  Success criteria:")
    for s in r["success_criteria"]:
        lines.append(f"    - {s}")
    if r["redirect"]:
        lines += ["", f"  !! {r['redirect']}"]
    lines += ["", f"note: {r['note']}"]
    return "\n".join(lines)


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description="Select a product-research method from goal + stage.")
    p.add_argument("--goal", choices=["discovery", "evaluative", "validation"], default="discovery")
    p.add_argument("--stage", choices=["concept", "prototype", "beta", "live"], default="prototype")
    p.add_argument("--profile", default=None, choices=PROFILES,
                   help="overrides onboarding default_profile")
    p.add_argument("--output", choices=["human", "json"], default="human")
    p.add_argument("--sample", action="store_true", help="use the embedded sample")
    args = p.parse_args(argv)

    conf = _cfg.load_config() if _cfg else {}
    profile_default = conf.get("default_profile", "b2b-saas")
    goal, stage, profile = ("discovery", "prototype", profile_default) if args.sample \
        else (args.goal, args.stage, args.profile or profile_default)
    try:
        result = design(goal, stage, profile)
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
