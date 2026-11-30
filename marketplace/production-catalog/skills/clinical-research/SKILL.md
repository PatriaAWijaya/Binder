---
name: clinical-research
description: "Use when designing a prospective clinical study: choosing primary and secondary endpoints, estimating sample size and power, or scoring feasibility before submission. Runs endpoint_selector.py, sample_size_estimator.py and phase_gate_scorer.py; outputs are estimates for a biostatistician to confirm."
license: MIT
metadata:
  version: 2.9.0
  author: claude-code-skills
  tags: [research-ops, clinical-research, study-design, endpoint, sample-size, power, phase-gate, biostatistics]
  compatible_tools: [claude-code, codex-cli, cursor, antigravity, opencode, gemini-cli]
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined further down as a section with the same name — read that section when the text says to read the file. Nothing was removed; only the file references were rewritten to point at the sections. To run a command that names an inlined file, save that section to the same relative path first.

Inlined files:
- `references/endpoint_and_power.md`
- `references/study_design_canon.md`
- `references/trial_operations.md`
- `assets/protocol_synopsis_template.md`
- `scripts/ar_evaluator.py`
- `scripts/config_loader.py`
- `scripts/endpoint_selector.py`
- `scripts/onboard.py`
- `scripts/phase_gate_scorer.py`
- `scripts/sample_size_estimator.py`

Some scripts import sibling modules from this skill (config_loader, phase_gate_scorer) — save the scripts together in one folder before running them.

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.



References to other skills (paths starting with `../` or naming another skill) are left as written; they resolve to that skill's own staged file in the catalog.


# clinical-research

Prospective clinical study DESIGN: endpoints, sample size / power, and phase-gate feasibility. Every output is an **estimate with stated assumptions** routed to a **named human owner**. This skill never gives clinical advice as fact and never substitutes for a biostatistician or regulatory affairs.

## Purpose

R&D clinical teams, medical monitors, and biostatistics functions live at the moment between *we-have-a-hypothesis* and *we-have-a-protocol-ready-for-submission*. This skill structures three of the hardest design decisions:

Three deterministic tools:

1. the `scripts/sample_size_estimator.py` section below — Closed-form power / sample-size for two-arm **means** (Cohen's d), **proportions** (normal approximation), and **survival** (Schoenfeld events). Inflates for dropout. Prints an "ESTIMATE — confirm with a biostatistician" banner.
2. the `scripts/endpoint_selector.py` section below — Scores candidate endpoints across 5 weighted dimensions (clinical relevance, measurability, regulatory acceptance, sensitivity-to-change, burden) and classifies each as **PRIMARY / KEY-SECONDARY / EXPLORATORY**. Penalizes unvalidated surrogate endpoints.
3. the `scripts/phase_gate_scorer.py` section below — Scores a study plan 0-100 across recruitment feasibility, endpoint readiness, statistical power, operational complexity, and budget fit; returns **GO / GO-WITH-CONDITIONS / REDESIGN / NO-GO** plus the named owners who must sign.

## When to use

Invoke this skill when:

- You are choosing a primary endpoint and need to defend it against surrogate-endpoint scrutiny.
- You need a defensible first sample-size estimate for a protocol synopsis.
- A study plan needs a feasibility read before a phase-gate review.
- You are pressure-testing whether the planned enrollment is achievable given the eligible population and sites.

**Do NOT use this skill to**: prepare a regulatory submission or clinical evaluation report (use `ra-qm-team`), find or position a grant (use `research/grants`), design a live product A/B experiment (use `product-team/experiment-designer`), or replace a biostatistician's final sample-size justification.

## Workflow

1. **Draft the synopsis** — Fill the `assets/protocol_synopsis_template.md` section below (objectives, design, population, endpoints, statistical plan placeholder, owners-to-sign).
2. **Select the endpoint** — Run the `scripts/endpoint_selector.py` section below --input endpoints.json --profile {drug|device|biologic|diagnostic|digital-therapeutic}. Read the classification + surrogate flags. If >1 primary, plan multiplicity control.
3. **Estimate the sample size** — Run the `scripts/sample_size_estimator.py` section below --design {means|proportions|survival} .... Trace the effect/difference/HR to a published or anchor-based source; inflate for dropout.
4. **Score feasibility** — Run the `scripts/phase_gate_scorer.py` section below --input study.json --profile <same> --phase {1|2|3|4}. Read the verdict + blockers + named owners.
5. **Route for sign-off** — Assemble the synopsis + estimates into the gate packet. The packet is **a recommendation**; a biostatistician, medical monitor, and regulatory owner sign.

## Scripts

| Script | Purpose | Profiles |
|---|---|---|
| the `scripts/sample_size_estimator.py` section below | Power / sample-size for means, proportions, survival | n/a (design-driven) |
| the `scripts/endpoint_selector.py` section below | 5-dimension endpoint scoring + classification + surrogate flag | drug, device, biologic, diagnostic, digital-therapeutic |
| the `scripts/phase_gate_scorer.py` section below | Feasibility 0-100 + GO/GO-WITH-CONDITIONS/REDESIGN/NO-GO + owners | drug, device, biologic, diagnostic, digital-therapeutic |

All three: stdlib-only, `--help`, `--sample`, `--output {human,json}`.

## Onboarding & customization

Run the onboarding questionnaire **once before you start** — it captures your defaults and named owners so every tool in this skill is pre-configured. Customization is the point: the answers actually change tool behavior.

```bash
python3 the `scripts/onboard.py` section below            # interactive (also: --defaults, --set key=value, --reset)
python3 the `scripts/onboard.py` section below --show     # see the questions + current effective config
```

Answers are saved to `~/.config/research-ops/clinical-research.json` (global) or `./.research-ops/clinical-research.json` (`--scope project`) and are read automatically by the `scripts/config_loader.py` section below. They set the default development-area **profile**, default **alpha / power / dropout**, and the named **biostatistician / medical monitor / regulatory owner** printed on outputs. CLI flags always override saved config; `RESEARCH_OPS_NO_CONFIG=1` ignores it entirely.

**The seven questions:** development area · alpha · power · dropout · biostatistician · medical monitor · regulatory owner.

## Optimize with autoresearch (opt-in)

This skill ships an **isolated, opt-in** bridge to `engineering/autoresearch-agent`. Only when you ask to "optimize" / "run a loop" does an autoresearch experiment iteratively improve a study plan against this skill's own feasibility score. the `scripts/ar_evaluator.py` section below is the ground-truth evaluator; it prints `feasibility_composite: <0-100>` (higher is better).

```bash
/autoresearch-agent:setup --domain custom --name trial-feasibility \
  --target study.json \
  --eval "python3 the `scripts/ar_evaluator.py` section below --target study.json" \
  --metric feasibility_composite --direction higher
/ar-loop custom/trial-feasibility
```

Isolated: no hard dependency — autoresearch runs only on demand, and the loop edits `study.json`, never the evaluator (locked ground truth).

## References

- the `references/study_design_canon.md` section below — ICH E8(R1) general considerations; ICH E9 + E9(R1) estimand addendum; CONSORT 2010; SPIRIT 2013; FDA Multiple Endpoints guidance (2022).
- the `references/endpoint_and_power.md` section below — Cohen *Statistical Power Analysis*; Schoenfeld (1983) survival sample size; FDA Surrogate Endpoint Table / BEST glossary; FDA PRO guidance (2009); Chow, Shao & Wang *Sample Size Calculations in Clinical Research*.
- the `references/trial_operations.md` section below — ICH E6(R2/R3) GCP; TransCelerate risk-based monitoring; FDA RBM guidance; CTTI recruitment best practices; site-feasibility scoring literature.

## Assumptions

- Sample-size formulas use normal approximations with a built-in z-table. They are first-pass **estimates**; a biostatistician produces the final justification (and may use simulation, adaptive designs, or exact methods).
- The endpoint scorer applies *customary* regulatory priors per development area via `--profile`. Company- or indication-specific precedent overrides the prior.
- The phase-gate scorer bakes in a profile cost-per-patient benchmark; pass a real budget to override the default.
- An unvalidated surrogate cannot anchor a PRIMARY endpoint — the scorer enforces this with a penalty.

## Anti-patterns

- **Presenting a power estimate as fact.** Every output is an estimate with a named owner who must sign.
- **Powering for a convenience effect size.** The effect must trace to a published or anchor-based MCID, not to the n you can afford.
- **Anchoring a primary on an unvalidated surrogate.** Surrogate endpoints need validation evidence for the indication.
- **Ignoring multiplicity.** More than one primary endpoint requires pre-specified alpha allocation.
- **Skipping dropout inflation.** Raw n undersizes the study; inflate by 1/(1 − dropout).

## Distinct from

| Sibling / neighbor | Scope | Difference |
|---|---|---|
| `ra-qm-team` | ISO 13485 QMS, ISO 14971 risk, EU MDR tech docs + clinical evaluation, FDA 510(k)/PMA/De Novo/QSR submission | That is the **submission**; clinical-research designs the **study** beforehand |
| `research/grants` | NIH funding discovery + positioning | That **finds funding**; this **designs the trial** |
| `product-team/experiment-designer` | Live product A/B hypothesis + sample size | That is a **product experiment**; this is a **clinical trial** |
| `research-finance` (sibling) | R&D program budget + burn | That **funds** the program; this **scopes** the study |

## Quick examples

```bash
python3 the `scripts/sample_size_estimator.py` section below --sample
python3 the `scripts/sample_size_estimator.py` section below --design proportions --p1 0.30 --p2 0.45 --dropout 0.15
python3 the `scripts/endpoint_selector.py` section below --sample
python3 the `scripts/phase_gate_scorer.py` section below --sample --output json
```

The sample correctly flags an unvalidated serum-cytokine surrogate (cannot be primary) and ranks PASI-75 as the PRIMARY endpoint; the phase-gate sample returns a verdict with a named owner chain.

## Forcing-question library (Matt Pocock grill discipline)

Walked one at a time by `/cs-grill-research-ops` or the orchestrator. Recommended answer + canon citation per question. Never bundled.

1. **"Is your primary endpoint a clinical outcome or a surrogate — and if surrogate, is it on FDA's validated table?"**
   Recommended: clinical outcome unless the surrogate is validated for this indication.
   Canon: FDA Surrogate Endpoint Table; BEST (Biomarkers, EndpointS, and other Tools) glossary.

2. **"What's the minimal clinically important difference you're powering for — and where did that number come from?"**
   Recommended: a published or anchor-based MCID, cited; never a convenience effect size.
   Canon: ICH E9; Cohen *Statistical Power Analysis*.

3. **"What dropout rate are you assuming, and is the sample size inflated for it?"**
   Recommended: inflate n by 1/(1 − dropout) using a justified rate.
   Canon: Chow, Shao & Wang; ICH E9(R1).

4. **"Single primary endpoint or multiple — and if multiple, what's the multiplicity control?"**
   Recommended: pre-specify alpha allocation (hierarchical / Bonferroni).
   Canon: FDA Multiple Endpoints guidance (2022).

5. **"Who is the named biostatistician / medical monitor / regulatory owner signing this synopsis?"**
   Recommended: name them now — this output is a recommendation, not a protocol.
   Canon: ICH E6(R2) GCP roles & responsibilities.

Walk depth-first. Lock 1-2 before opening 3-5. After all are answered, invoke the `scripts/endpoint_selector.py` section below → the `scripts/sample_size_estimator.py` section below → the `scripts/phase_gate_scorer.py` section below.

## references/endpoint_and_power.md (inlined)

# Endpoints and Statistical Power

Reference for endpoint selection and sample-size estimation. Pairs with `endpoint_selector.py` and `sample_size_estimator.py`.

## Endpoint hierarchy

- **Clinical outcome** — directly measures how a patient feels, functions, or survives (mortality, stroke, symptom resolution). Strongest regulatory standing.
- **Surrogate endpoint** — a biomarker intended to substitute for a clinical outcome (LDL cholesterol, viral load, tumor response). Only acceptable if **validated** for the specific indication. FDA maintains a public Surrogate Endpoint Table listing surrogates that have supported approvals; the BEST glossary defines the validation hierarchy (candidate → reasonably likely → validated).
- **Patient-reported outcome (PRO)** — measured directly from the patient via a validated instrument. FDA's 2009 PRO guidance sets the bar for instrument validity, reliability, and content validity.

The tool penalizes an **unvalidated surrogate** so it cannot anchor a PRIMARY endpoint — this mirrors the regulatory reality that an unvalidated surrogate carries approval risk.

## Choosing the effect size (the hardest input)

The single most consequential — and most abused — input is the assumed effect size. It must be **clinically meaningful** and **externally justified**, never reverse-engineered from the n you can afford.

- For **means**, the effect is Cohen's d (standardized mean difference). Cohen's conventional small/medium/large (0.2 / 0.5 / 0.8) are last resorts, not anchors — prefer a published or anchor-based MCID.
- For **proportions**, specify the control and treatment rates from prior data; the absolute difference drives n.
- For **survival**, specify the target hazard ratio; required *events* (not patients) drive power via Schoenfeld's approximation, then n follows from the overall event probability.

## Power formulas the tool implements

- **Two-sample means:** n_per_arm = 2·((z_α + z_β)/d)², adjusted for allocation ratio k.
- **Two-sample proportions:** n = [z_α·√(2·p̄·q̄) + z_β·√(p₁q₁ + p₂q₂)]² / (p₁ − p₂)².
- **Survival (Schoenfeld):** required events E = 4·(z_α + z_β)² / (ln HR)²; n = E / P(event).

All inflate for dropout by 1/(1 − dropout). These are estimates; a biostatistician produces the binding justification, possibly via simulation.

## Sources

1. Cohen, J., *Statistical Power Analysis for the Behavioral Sciences*, 2nd ed. (1988).
2. Schoenfeld, D., *Sample-size formula for the proportional-hazards regression model* — Biometrics 1983;39:499-503.
3. Chow, Shao, Wang & Lokhnygina, *Sample Size Calculations in Clinical Research*, 3rd ed. (CRC, 2017).
4. FDA, *Surrogate Endpoint Resources for Drug and Biologic Development* (public Surrogate Endpoint Table).
5. FDA-NIH BEST (Biomarkers, EndpointS, and other Tools) Resource glossary (2016, updated).
6. FDA, *Patient-Reported Outcome Measures: Use in Medical Product Development* (2009).
7. Fleming & DeMets, *Surrogate end points in clinical trials: are we being misled?* — Ann Intern Med 1996;125:605-613.

## references/study_design_canon.md (inlined)

# Study Design Canon

Reference knowledge base for prospective clinical study design. Use this when filling the protocol synopsis and defending design choices at a phase gate.

## The estimand-first mindset (ICH E9(R1))

Before choosing an endpoint or a sample size, define the **estimand**: the precise treatment effect the trial will estimate. ICH E9(R1) defines five attributes — population, treatment, endpoint (variable), intercurrent-event handling strategy, and population-level summary. Skipping the estimand is the most common cause of a trial that "succeeds" statistically but answers the wrong question. Intercurrent events (treatment discontinuation, rescue medication, death) must have a pre-specified strategy (treatment-policy, hypothetical, composite, while-on-treatment, principal-stratum).

## Design selection

- **Parallel-group RCT** — the default for confirmatory efficacy. Two or more arms, randomized, concurrent controls.
- **Crossover** — each subject is their own control; only valid for chronic, stable, reversible conditions with adequate washout.
- **Adaptive designs** — pre-planned modifications (sample-size re-estimation, arm dropping, seamless phase 2/3). Powerful but require simulation and regulatory pre-agreement (FDA Adaptive Designs guidance, 2019).
- **Single-arm** — only defensible with a well-characterized natural history / external control, common in rare disease and oncology early phases.

## Randomization & blinding

Randomization removes selection bias; stratify on strong prognostic factors (and always on site in multicenter trials). Blinding (single / double / triple) removes ascertainment and analysis bias. Document the unblinding plan and the DSMB charter for any interim looks.

## Multiplicity

Any trial with more than one primary endpoint, more than two arms, or interim analyses inflates the family-wise type-I error. Pre-specify the control strategy: hierarchical (fixed-sequence) testing, Bonferroni / Holm, or a graphical (Bretz-Maurer) approach. The FDA Multiple Endpoints guidance (2022) is the operative reference.

## Reporting standards as design checklists

CONSORT 2010 (parallel-group RCT reporting) and SPIRIT 2013 (protocol content) are reporting standards — but used proactively they are design checklists. If you cannot fill a SPIRIT item, the design has a gap.

## Sources

1. ICH E8(R1), *General Considerations for Clinical Studies* (2021) — quality-by-design, fit-for-purpose study design.
2. ICH E9, *Statistical Principles for Clinical Trials* (1998) and the **E9(R1) Addendum on Estimands and Sensitivity Analysis** (2019).
3. Schulz, Altman & Moher, *CONSORT 2010 Statement* — BMJ 2010;340:c332.
4. Chan et al., *SPIRIT 2013 Statement: defining standard protocol items for clinical trials* — Ann Intern Med 2013;158:200-207.
5. FDA, *Multiple Endpoints in Clinical Trials: Guidance for Industry* (2022).
6. FDA, *Adaptive Designs for Clinical Trials of Drugs and Biologics* (2019).
7. Friedman, Furberg, DeMets, *Fundamentals of Clinical Trials*, 5th ed. (Springer, 2015).

## references/trial_operations.md (inlined)

# Trial Operations and Feasibility

Reference for study feasibility and the phase-gate decision. Pairs with `phase_gate_scorer.py`.

## Feasibility is the silent killer

Most trials that fail do not fail on science — they fail on **enrollment**. A study powered for 240 patients across 18 sites assumes a recruitment rate per site per month that is often optimistic by 2-3×. The feasibility scorer enforces two reality checks: the **eligible pool ratio** (eligible population ÷ target enrollment should comfortably exceed 3×, ideally 10×) and **site capacity** (sites × nominal enroll rate × duration vs target). The "enrolling funnel" loses patients at screening, eligibility, and consent — Lasagna's Law (clinicians overestimate the eligible pool the moment a trial opens) is the operative caution.

## Good Clinical Practice (GCP)

ICH E6(R2) — and the in-progress E6(R3) — define the responsibilities of sponsors, investigators, and monitors; informed consent; protocol adherence; and the trial master file. A study design that cannot satisfy GCP roles is not gate-ready. Name the Principal Investigator, Medical Monitor, and Biostatistician before the gate.

## Risk-based monitoring (RBM)

Centralized, risk-based monitoring (FDA's 2013 guidance, expanded 2023; TransCelerate's RBM methodology) replaces 100% source-data verification with targeted monitoring of the data and processes that most affect patient safety and data integrity. Building RBM into the design lowers operational complexity (a scored dimension).

## Operational complexity drivers

Visits per patient, invasive procedures, central-lab logistics, imaging adjudication, and the number of countries all raise operational complexity and recruitment difficulty. The scorer inverts complexity (simpler design → higher score) because every added visit or procedure raises dropout and cost-per-patient.

## Budget reality

Cost-per-patient varies enormously by area (a digital-therapeutic at ~$6k/patient vs a biologic at ~$50k+/patient). The scorer compares planned budget to a profile benchmark and flags under-funding below 75% of benchmark. Research-finance (the sibling skill) owns the full program budget; this scorer only checks gate-level adequacy.

## Sources

1. ICH E6(R2), *Good Clinical Practice* (2016); ICH E6(R3) draft (2023).
2. FDA, *A Risk-Based Approach to Monitoring of Clinical Investigations* (2013; Q&A revision 2023).
3. TransCelerate BioPharma, *Risk-Based Monitoring Methodology* position papers.
4. CTTI (Clinical Trials Transformation Initiative), *Recruitment* and *Feasibility* recommendations.
5. Lasagna, L. — "Lasagna's Law" on the overestimation of eligible patients (clinical-trials folklore widely cited in feasibility literature).
6. Treweek et al., *Strategies to improve recruitment to randomised trials* — Cochrane Database Syst Rev 2018.
7. Getz & Campo, *Trial complexity and protocol design* — Tufts CSDD impact reports.

## assets/protocol_synopsis_template.md (inlined)

# Protocol Synopsis — Template

> Fill this before running the tools. This is a synopsis, not a full protocol. Every section
> ends in a named owner who must sign. Output of this skill is an ESTIMATE — a biostatistician,
> medical monitor, and regulatory owner sign the final protocol.

## 1. Study identification
- Study ID:
- Sponsor / department:
- Phase: [1 | 2 | 3 | 4]
- Development area / profile: [drug | device | biologic | diagnostic | digital-therapeutic]

## 2. Objectives
- Primary objective:
- Secondary objective(s):
- Estimand (population, treatment, endpoint, intercurrent-event strategy, summary measure):

## 3. Design
- Type: [parallel-group RCT | crossover | adaptive | single-arm]
- Arms & allocation ratio:
- Randomization & stratification factors:
- Blinding:

## 4. Population
- Indication:
- Key inclusion criteria:
- Key exclusion criteria:
- Estimated eligible population:
- Number of sites / countries:

## 5. Endpoints
| Endpoint | Type (clinical / surrogate / PRO) | Validated? | Proposed class (PRIMARY / KEY-SECONDARY / EXPLORATORY) |
|---|---|---|---|
|  |  |  |  |

- Multiplicity control (if >1 primary):

## 6. Statistical plan (placeholder — biostatistician owns the final)
- Design for sample size: [means | proportions | survival]
- Assumed effect size / difference / HR + **source citation**:
- alpha (two-sided): ___   power: ___   dropout: ___
- Estimated n (from `sample_size_estimator.py`):

## 7. Feasibility & budget
- Target enrollment / enrollment months:
- Visits per patient / invasive procedures:
- Planned budget (USD):
- Phase-gate verdict (from `phase_gate_scorer.py`):

## 8. Owners to sign (named, not roles)
- Principal Investigator:
- Medical Monitor:
- Biostatistician:
- Regulatory Owner:

## 9. Assumptions register
- (List every assumption behind the effect size, dropout, eligible pool, and budget. Each must trace to a source or be flagged as an unverified planning assumption.)

## scripts/ar_evaluator.py (inlined — save as ar_evaluator.py to run)

```python
#!/usr/bin/env python3
"""ar_evaluator.py - Autoresearch evaluator for the clinical-research skill (OPT-IN).

Stdlib-only. This is the ISOLATED bridge to engineering/autoresearch-agent. It does
NOT call autoresearch; it is the ground-truth evaluator that an autoresearch loop runs
after editing the target study plan. It reads a study-plan JSON (the file the loop
optimizes), scores it with phase_gate_scorer, and prints ONE metric line to stdout:

    feasibility_composite: <0-100>   (higher is better)

Usage inside autoresearch (the user opts in explicitly):
    /autoresearch-agent:setup --domain custom --name trial-feasibility \\
      --target study.json --eval "python3 ar_evaluator.py --target study.json" \\
      --metric feasibility_composite --direction higher

Direct use:
    python3 ar_evaluator.py --sample
    python3 ar_evaluator.py --target study.json --profile drug
"""

from __future__ import annotations

import argparse
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import config_loader as cfg  # noqa: E402
import phase_gate_scorer as pgs  # noqa: E402

METRIC = "feasibility_composite"


def evaluate_target(study: dict, profile: str, phase: int) -> float:
    result = pgs.evaluate(study, profile, phase)
    return float(result["composite"])


def main(argv: list[str] | None = None) -> int:
    c = cfg.load_config()
    p = argparse.ArgumentParser(description="Autoresearch evaluator: study-plan feasibility composite.")
    p.add_argument("--target", help="path to study-plan JSON (or env AR_TARGET)")
    p.add_argument("--profile", default=None, help="overrides onboarding default_profile")
    p.add_argument("--phase", type=int, default=2, choices=[1, 2, 3, 4])
    p.add_argument("--sample", action="store_true", help="evaluate the embedded sample plan")
    args = p.parse_args(argv)

    profile = args.profile or c.get("default_profile", "drug")
    if args.sample:
        study = pgs.SAMPLE
    else:
        target = args.target or os.environ.get("AR_TARGET")
        if not target:
            print("error: provide --target <study.json> or set AR_TARGET", file=sys.stderr)
            return 2
        try:
            with open(target) as f:
                study = json.load(f)
        except (OSError, json.JSONDecodeError) as e:
            # autoresearch treats a crash as DISCARD; emit N/A and non-zero.
            print(f"{METRIC}: N/A")
            print(f"error: {e}", file=sys.stderr)
            return 1

    phase = study.get("phase", args.phase)
    value = evaluate_target(study, profile, phase)
    # The single machine-readable metric line autoresearch parses:
    print(f"{METRIC}: {value}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/config_loader.py (inlined — save as config_loader.py to run)

```python
#!/usr/bin/env python3
"""config_loader.py - Customization loader for the clinical-research skill.

Stdlib-only. Importable from the skill's other scripts. Precedence (highest wins):
  1. Project config:  <cwd>/.research-ops/clinical-research.json
  2. Global config:   ~/.config/research-ops/clinical-research.json
  3. Built-in DEFAULTS

The onboarding answers (written by onboard.py) live in these files and are read
here so every tool in this skill picks up the user's customization automatically.
Set RESEARCH_OPS_NO_CONFIG=1 (or pass --no-config to a tool) to ignore saved config.
"""

from __future__ import annotations

import argparse
import json
import os
import sys
from pathlib import Path
from typing import Any

SKILL = "clinical-research"

GLOBAL_CONFIG_DIR = Path.home() / ".config" / "research-ops"
GLOBAL_CONFIG_PATH = GLOBAL_CONFIG_DIR / f"{SKILL}.json"
PROJECT_CONFIG_DIRNAME = ".research-ops"

DEFAULTS: dict[str, Any] = {
    "version": 1,
    "skill": SKILL,
    "default_profile": "drug",
    "default_alpha": 0.05,
    "default_power": 0.80,
    "default_dropout": 0.15,
    "owners": {
        "biostatistician": None,
        "medical_monitor": None,
        "regulatory_owner": None,
    },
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
    """Effective config = DEFAULTS <- global <- project. Honors RESEARCH_OPS_NO_CONFIG."""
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
    if scope == "project":
        path = project_config_path(cwd)
    else:
        path = GLOBAL_CONFIG_PATH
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

## scripts/endpoint_selector.py (inlined — save as endpoint_selector.py to run)

```python
#!/usr/bin/env python3
"""endpoint_selector.py - Score candidate clinical endpoints and classify each.

Stdlib-only. Deterministic. NO LLM calls. ESTIMATE / decision-support only —
endpoint selection must be confirmed by a clinician + biostatistician + regulatory owner.

Each candidate endpoint is scored 0-100 across 5 weighted dimensions:
  1. clinical_relevance     does it measure benefit patients care about?       (weight 0.30)
  2. measurability          validated instrument, low measurement error?       (weight 0.20)
  3. regulatory_acceptance  precedent acceptance by FDA/EMA for this indication (weight 0.25)
  4. sensitivity_to_change  can it detect treatment effect in the trial window? (weight 0.15)
  5. burden                 patient/site burden (inverted: low burden = high)  (weight 0.10)

Classification:
  - top composite           -> PRIMARY
  - composite >= 60         -> KEY-SECONDARY
  - else                    -> EXPLORATORY
Surrogate endpoints flagged when is_surrogate=true and not validated.

Profiles tune the regulatory-acceptance prior by development area.

Usage:
    python3 endpoint_selector.py --sample
    python3 endpoint_selector.py --input endpoints.json --profile drug
    python3 endpoint_selector.py --input endpoints.json --output json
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

BANNER = "ESTIMATE ONLY — endpoint selection must be confirmed by clinician + biostatistician + regulatory owner."

WEIGHTS = {
    "clinical_relevance": 0.30,
    "measurability": 0.20,
    "regulatory_acceptance": 0.25,
    "sensitivity_to_change": 0.15,
    "burden": 0.10,
}

# Per-area regulatory-acceptance multiplier applied to the regulatory_acceptance score.
PROFILES = {
    "drug": 1.00,
    "device": 0.95,
    "biologic": 1.00,
    "diagnostic": 0.90,
    "digital-therapeutic": 0.80,
}

SAMPLE = {
    "indication": "moderate-to-severe plaque psoriasis",
    "endpoints": [
        {
            "name": "PASI-75 at week 16",
            "is_surrogate": False,
            "validated": True,
            "scores": {"clinical_relevance": 90, "measurability": 85, "regulatory_acceptance": 95,
                       "sensitivity_to_change": 90, "burden": 80},
        },
        {
            "name": "Serum cytokine level at week 4",
            "is_surrogate": True,
            "validated": False,
            "scores": {"clinical_relevance": 40, "measurability": 90, "regulatory_acceptance": 30,
                       "sensitivity_to_change": 85, "burden": 50},
        },
        {
            "name": "DLQI (quality of life) at week 16",
            "is_surrogate": False,
            "validated": True,
            "scores": {"clinical_relevance": 75, "measurability": 70, "regulatory_acceptance": 70,
                       "sensitivity_to_change": 65, "burden": 75},
        },
    ],
}


def score_endpoint(ep: dict, profile_mult: float) -> dict:
    raw = ep.get("scores", {})
    flags: list[str] = []
    composite = 0.0
    breakdown = {}
    for dim, w in WEIGHTS.items():
        s = float(raw.get(dim, 0.0))
        if dim == "regulatory_acceptance":
            s = min(100.0, s * profile_mult)
        composite += s * w
        breakdown[dim] = round(s, 1)
    if ep.get("is_surrogate") and not ep.get("validated"):
        flags.append("UNVALIDATED SURROGATE — not on a validated-surrogate table; confirm acceptability")
        composite *= 0.7  # heavy penalty: unvalidated surrogate cannot anchor a primary endpoint
    return {
        "name": ep.get("name", "UNNAMED"),
        "composite": round(composite, 1),
        "breakdown": breakdown,
        "is_surrogate": bool(ep.get("is_surrogate")),
        "validated": bool(ep.get("validated")),
        "flags": flags,
    }


def classify(scored: list[dict]) -> list[dict]:
    if not scored:
        return scored
    ordered = sorted(scored, key=lambda x: x["composite"], reverse=True)
    top = ordered[0]["composite"]
    for i, s in enumerate(ordered):
        if i == 0 and not s["flags"]:
            s["classification"] = "PRIMARY"
        elif i == 0 and s["flags"]:
            s["classification"] = "KEY-SECONDARY (flagged — cannot be primary)"
        elif s["composite"] >= 60.0:
            s["classification"] = "KEY-SECONDARY"
        else:
            s["classification"] = "EXPLORATORY"
    return ordered


def evaluate(data: dict, profile: str) -> dict:
    if profile not in PROFILES:
        raise ValueError(f"Unknown profile '{profile}'. Choose from {list(PROFILES)}.")
    mult = PROFILES[profile]
    scored = [score_endpoint(ep, mult) for ep in data.get("endpoints", [])]
    scored = classify(scored)
    return {
        "indication": data.get("indication", "UNSPECIFIED"),
        "profile": profile,
        "endpoints": scored,
        "note": "Multiplicity control (e.g., hierarchical alpha allocation) required if >1 primary endpoint.",
    }


def _render_human(result: dict) -> str:
    lines = [f"!! {BANNER}", "", f"Indication: {result['indication']}  (profile: {result['profile']})", ""]
    for ep in result["endpoints"]:
        lines.append(f"[{ep['classification']}] {ep['name']}  — composite {ep['composite']}/100")
        for dim, s in ep["breakdown"].items():
            lines.append(f"      {dim:24s} {s}")
        for f in ep["flags"]:
            lines.append(f"      ! {f}")
        lines.append("")
    lines.append(f"note: {result['note']}")
    return "\n".join(lines)


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description="Score and classify candidate clinical endpoints (ESTIMATE ONLY).")
    p.add_argument("--input", help="Path to JSON with {indication, endpoints[]}")
    p.add_argument("--profile", default=None, choices=list(PROFILES),
                   help="overrides onboarding default_profile")
    p.add_argument("--output", choices=["human", "json"], default="human")
    p.add_argument("--sample", action="store_true", help="use the embedded sample")
    args = p.parse_args(argv)

    conf = _cfg.load_config() if _cfg else {}
    profile = args.profile or conf.get("default_profile", "drug")
    data = SAMPLE if (args.sample or not args.input) else json.load(open(args.input))
    try:
        result = evaluate(data, profile)
    except ValueError as e:
        print(f"error: {e}", file=sys.stderr)
        return 2

    if args.output == "json":
        result["_banner"] = BANNER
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
"""onboard.py - Onboarding questionnaire for the clinical-research skill.

Stdlib-only. Asks the user a short set of questions BEFORE they start designing a
study, then writes their answers to a customization config (read by every tool in
this skill via config_loader.py). Customization is the point: the answers become the
defaults for profile, alpha/power/dropout, and the named owners printed on outputs.

Modes:
  --show               print the questions + the current effective config, then exit
  --defaults           write the built-in defaults without prompting (non-interactive)
  --set key=value ...  set specific answers non-interactively (repeatable)
  --reset              delete the saved config at the chosen scope
  --scope {global,project}  where to save (default: global = ~/.config/research-ops)

With no flags and an interactive terminal, it walks the questions one at a time.
"""

from __future__ import annotations

import argparse
import datetime as _dt
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import config_loader as cfg  # noqa: E402

# (key, prompt, choices_or_None, caster, default_key_in_DEFAULTS)
QUESTIONS = [
    ("default_profile",
     "1. What development area are you working in?",
     ["drug", "device", "biologic", "diagnostic", "digital-therapeutic"], str, "default_profile"),
    ("default_alpha",
     "2. Default two-sided significance level (alpha)?",
     ["0.10", "0.05", "0.025", "0.01"], float, "default_alpha"),
    ("default_power",
     "3. Default target power (1 - beta)?",
     ["0.80", "0.85", "0.90", "0.95"], float, "default_power"),
    ("default_dropout",
     "4. Default anticipated dropout fraction (for sample-size inflation)?",
     None, float, "default_dropout"),
    ("owner.biostatistician",
     "5. Named biostatistician who signs the sample-size justification?",
     None, str, None),
    ("owner.medical_monitor",
     "6. Named medical monitor for the study?",
     None, str, None),
    ("owner.regulatory_owner",
     "7. Named regulatory owner who signs the gate decision?",
     None, str, None),
]


def _apply(config: dict, key: str, value) -> None:
    if key.startswith("owner."):
        config.setdefault("owners", {})[key.split(".", 1)[1]] = value
    else:
        config[key] = value


def _print_questions() -> None:
    print(f"Onboarding questions — {cfg.SKILL}:\n")
    for _, prompt, choices, _c, _d in QUESTIONS:
        line = f"  {prompt}"
        if choices:
            line += f"   [{ ' / '.join(choices) }]"
        print(line)


def run_interactive(config: dict) -> dict:
    print(f"Onboarding — {cfg.SKILL}. Press Enter to keep the current/default value.\n")
    for key, prompt, choices, caster, dkey in QUESTIONS:
        current = config.get("owners", {}).get(key.split(".", 1)[1]) if key.startswith("owner.") \
            else config.get(key)
        suffix = f" [{ '/'.join(choices) }]" if choices else ""
        cur = f" (current: {current})" if current is not None else ""
        raw = input(f"{prompt}{suffix}{cur}: ").strip()
        if not raw:
            continue
        try:
            _apply(config, key, caster(raw))
        except ValueError:
            print(f"   ! invalid value for {key}, keeping current")
    return config


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description=f"Onboarding for the {cfg.SKILL} skill.")
    p.add_argument("--show", action="store_true", help="print questions + effective config")
    p.add_argument("--defaults", action="store_true", help="write built-in defaults, no prompt")
    p.add_argument("--set", action="append", default=[], metavar="key=value",
                   help="set an answer non-interactively (repeatable)")
    p.add_argument("--reset", action="store_true", help="delete saved config at the scope")
    p.add_argument("--scope", choices=["global", "project"], default="global")
    args = p.parse_args(argv)

    if args.show:
        _print_questions()
        print("\nCurrent effective config:")
        import json
        print(json.dumps(cfg.load_config(), indent=2, sort_keys=True))
        return 0

    if args.reset:
        path = cfg.project_config_path() if args.scope == "project" else cfg.GLOBAL_CONFIG_PATH
        if path.exists():
            path.unlink()
            print(f"removed {path}")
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
            # best-effort type coercion for known numeric keys
            if k in ("default_alpha", "default_power", "default_dropout"):
                try:
                    v = float(v)
                except ValueError:
                    pass
            _apply(config, k, v)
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

## scripts/phase_gate_scorer.py (inlined — save as phase_gate_scorer.py to run)

```python
#!/usr/bin/env python3
"""phase_gate_scorer.py - Score a study plan for feasibility and route a phase-gate verdict.

Stdlib-only. Deterministic. NO LLM calls. ESTIMATE / decision-support only: the verdict
names the human owner(s) who must sign — it never authorizes a study on its own.

Scores a study plan 0-100 across 5 dimensions:
  1. recruitment_feasibility   eligible-population size vs target enrollment + timeline
  2. endpoint_readiness        endpoint validated + instrument in place
  3. statistical_power         is the planned n adequate for the stated effect?
  4. operational_complexity    sites, visits, procedures (inverted: simpler = higher)
  5. budget_fit                planned budget vs profile cost-per-patient benchmark

Verdict:
  - composite >= 80 and no blockers  -> GO
  - composite 65-79                  -> GO-WITH-CONDITIONS
  - composite 50-64 or 1 blocker     -> REDESIGN
  - composite < 50 or 2+ blockers    -> NO-GO

Profiles tune the cost-per-patient benchmark and recruitment difficulty.

Usage:
    python3 phase_gate_scorer.py --sample
    python3 phase_gate_scorer.py --input study.json --profile device --phase 2
    python3 phase_gate_scorer.py --input study.json --output json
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

BANNER = "ESTIMATE ONLY — a medical monitor + biostatistician + regulatory owner must sign the gate decision."

WEIGHTS = {
    "recruitment_feasibility": 0.25,
    "endpoint_readiness": 0.20,
    "statistical_power": 0.25,
    "operational_complexity": 0.15,
    "budget_fit": 0.15,
}

# cost_per_patient_usd is the profile benchmark used for budget_fit scoring.
PROFILES = {
    "drug": {"cost_per_patient_usd": 41000, "recruit_difficulty": 1.0},
    "device": {"cost_per_patient_usd": 28000, "recruit_difficulty": 0.9},
    "biologic": {"cost_per_patient_usd": 52000, "recruit_difficulty": 1.1},
    "diagnostic": {"cost_per_patient_usd": 12000, "recruit_difficulty": 0.8},
    "digital-therapeutic": {"cost_per_patient_usd": 6000, "recruit_difficulty": 0.7},
}

OWNERS = {
    "GO": ["Principal Investigator", "Medical Monitor", "Biostatistician"],
    "GO-WITH-CONDITIONS": ["Principal Investigator", "Medical Monitor", "Biostatistician", "Regulatory Owner"],
    "REDESIGN": ["Medical Monitor", "Biostatistician", "Regulatory Owner", "Study Director"],
    "NO-GO": ["Medical Monitor", "Biostatistician", "Regulatory Owner", "Study Director", "R&D Head"],
}

SAMPLE = {
    "study_id": "PSO-2026-P2",
    "phase": 2,
    "eligible_population": 4200,
    "target_enrollment": 240,
    "enrollment_months": 14,
    "sites": 18,
    "endpoint_validated": True,
    "instrument_in_place": True,
    "planned_n": 240,
    "required_n": 260,
    "visits_per_patient": 9,
    "invasive_procedures": 2,
    "planned_budget_usd": 8200000,
}


def _clamp(x, lo=0.0, hi=100.0):
    return max(lo, min(hi, x))


def score_plan(study: dict, profile: dict, phase: int) -> dict:
    blockers: list[str] = []
    breakdown = {}

    # 1. recruitment feasibility: eligible pop must dwarf target; ~25 enroll/site/yr nominal
    elig = float(study.get("eligible_population", 0))
    target = float(study.get("target_enrollment", 1)) or 1
    months = float(study.get("enrollment_months", 12)) or 12
    sites = float(study.get("sites", 1)) or 1
    pool_ratio = elig / target if target else 0
    nominal_capacity = sites * 25.0 * (months / 12.0) / profile["recruit_difficulty"]
    capacity_ratio = nominal_capacity / target if target else 0
    recruit = _clamp(40.0 * min(pool_ratio / 10.0, 1.0) + 60.0 * min(capacity_ratio, 1.0))
    if pool_ratio < 3.0:
        blockers.append("recruitment: eligible pool < 3x target enrollment")
    breakdown["recruitment_feasibility"] = round(recruit, 1)

    # 2. endpoint readiness
    er = 0.0
    er += 60.0 if study.get("endpoint_validated") else 0.0
    er += 40.0 if study.get("instrument_in_place") else 0.0
    if not study.get("endpoint_validated"):
        blockers.append("endpoint: primary endpoint not validated")
    breakdown["endpoint_readiness"] = round(er, 1)

    # 3. statistical power: planned_n vs required_n
    planned_n = float(study.get("planned_n", 0))
    required_n = float(study.get("required_n", 0)) or 1
    ratio = planned_n / required_n if required_n else 0
    power = _clamp(100.0 * min(ratio, 1.0)) if ratio >= 1.0 else _clamp(100.0 * ratio - (1.0 - ratio) * 40.0)
    if ratio < 0.9:
        blockers.append(f"power: planned n ({planned_n:.0f}) < 90% of required n ({required_n:.0f})")
    breakdown["statistical_power"] = round(power, 1)

    # 4. operational complexity (inverted: more visits/procedures = lower score)
    visits = float(study.get("visits_per_patient", 6))
    procs = float(study.get("invasive_procedures", 0))
    complexity = _clamp(100.0 - (visits - 4) * 6.0 - procs * 10.0)
    breakdown["operational_complexity"] = round(complexity, 1)

    # 5. budget fit: planned budget vs benchmark cost-per-patient * target
    benchmark = profile["cost_per_patient_usd"] * target
    planned_budget = float(study.get("planned_budget_usd", 0))
    if planned_budget <= 0:
        budget = 0.0
        blockers.append("budget: no planned budget provided")
    else:
        coverage = planned_budget / benchmark if benchmark else 0
        # 100 if planned >= benchmark, sliding down if under-funded
        budget = _clamp(100.0 * min(coverage, 1.0)) if coverage >= 1.0 else _clamp(coverage * 100.0)
        if coverage < 0.75:
            blockers.append("budget: planned budget < 75% of benchmark cost")
    breakdown["budget_fit"] = round(budget, 1)

    composite = sum(breakdown[d] * w for d, w in WEIGHTS.items())
    verdict = _verdict(composite, blockers)
    return {
        "study_id": study.get("study_id", "UNSPECIFIED"),
        "phase": phase,
        "composite": round(composite, 1),
        "verdict": verdict,
        "named_owners": OWNERS[verdict],
        "breakdown": breakdown,
        "blockers": blockers,
        "benchmark_cost_usd": round(benchmark, 0),
    }


def _verdict(composite: float, blockers: list[str]) -> str:
    n = len(blockers)
    if n >= 2 or composite < 50.0:
        return "NO-GO"
    if n == 1 or composite < 65.0:
        return "REDESIGN"
    if composite < 80.0:
        return "GO-WITH-CONDITIONS"
    return "GO"


def evaluate(study: dict, profile_name: str, phase: int) -> dict:
    if profile_name not in PROFILES:
        raise ValueError(f"Unknown profile '{profile_name}'. Choose from {list(PROFILES)}.")
    return score_plan(study, PROFILES[profile_name], phase)


def _apply_named_owners(roles: list[str], owners: dict) -> list[str]:
    """Replace generic owner roles with 'Role (Name)' when onboarding named them."""
    role_to_key = {
        "Biostatistician": "biostatistician",
        "Medical Monitor": "medical_monitor",
        "Regulatory Owner": "regulatory_owner",
    }
    out = []
    for r in roles:
        name = owners.get(role_to_key.get(r, ""))
        out.append(f"{r} ({name})" if name else r)
    return out


def _render_human(r: dict) -> str:
    lines = [f"!! {BANNER}", "", f"Study: {r['study_id']}  (Phase {r['phase']})",
             f"Composite feasibility: {r['composite']}/100", f"Verdict: {r['verdict']}", ""]
    lines.append("Dimension breakdown:")
    for d, s in r["breakdown"].items():
        lines.append(f"  {d:26s} {s}")
    lines.append("")
    if r["blockers"]:
        lines.append("Blockers (each can force a downgrade):")
        for b in r["blockers"]:
            lines.append(f"  ! {b}")
        lines.append("")
    lines.append(f"Benchmark study cost (this profile): ${r['benchmark_cost_usd']:,.0f}")
    lines.append("Named owners who must sign the gate decision: " + ", ".join(r["named_owners"]))
    return "\n".join(lines)


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description="Score study feasibility and route a phase-gate verdict (ESTIMATE ONLY).")
    p.add_argument("--input", help="Path to JSON study plan")
    p.add_argument("--profile", default=None, choices=list(PROFILES),
                   help="overrides onboarding default_profile")
    p.add_argument("--phase", type=int, default=2, choices=[1, 2, 3, 4])
    p.add_argument("--output", choices=["human", "json"], default="human")
    p.add_argument("--sample", action="store_true", help="use the embedded sample")
    args = p.parse_args(argv)

    conf = _cfg.load_config() if _cfg else {}
    profile = args.profile or conf.get("default_profile", "drug")
    study = SAMPLE if (args.sample or not args.input) else json.load(open(args.input))
    phase = study.get("phase", args.phase) if (args.sample or not args.input) else args.phase
    try:
        result = evaluate(study, profile, phase)
    except ValueError as e:
        print(f"error: {e}", file=sys.stderr)
        return 2
    result["named_owners"] = _apply_named_owners(result["named_owners"], conf.get("owners") or {})

    if args.output == "json":
        result["_banner"] = BANNER
        print(json.dumps(result, indent=2))
    else:
        print(_render_human(result))
    return 0


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/sample_size_estimator.py (inlined — save as sample_size_estimator.py to run)

```python
#!/usr/bin/env python3
"""sample_size_estimator.py - Closed-form sample-size / power estimates for common trial designs.

Stdlib-only. Deterministic. NO LLM calls. This is an ESTIMATE, not a protocol:
every output prints a banner instructing the user to confirm with a biostatistician.

Supported designs (normal-approximation closed forms):
  - means        two-sample comparison of means (Cohen's d effect size)
  - proportions  two-sample comparison of proportions (arcsine-free normal approx)
  - survival     two-arm log-rank, Schoenfeld events approximation

z-values come from a small built-in lookup table (no scipy dependency).

Usage:
    python3 sample_size_estimator.py --sample
    python3 sample_size_estimator.py --design means --effect 0.5 --alpha 0.05 --power 0.8
    python3 sample_size_estimator.py --design proportions --p1 0.30 --p2 0.45 --dropout 0.15
    python3 sample_size_estimator.py --design survival --hr 0.65 --power 0.9 --output json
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
except ImportError:  # pragma: no cover - skill always ships config_loader
    _cfg = None

BANNER = "ESTIMATE ONLY — confirm with a biostatistician before finalizing the protocol."

# Two-sided z for alpha, and one-sided z for power (1 - beta). Lookup avoids scipy.
Z_ALPHA_TWO_SIDED = {0.10: 1.6449, 0.05: 1.9600, 0.025: 2.2414, 0.01: 2.5758}
Z_POWER = {0.80: 0.8416, 0.85: 1.0364, 0.90: 1.2816, 0.95: 1.6449, 0.975: 1.9600}


def _z_alpha(alpha: float) -> float:
    if alpha not in Z_ALPHA_TWO_SIDED:
        raise ValueError(f"alpha must be one of {sorted(Z_ALPHA_TWO_SIDED)} (two-sided).")
    return Z_ALPHA_TWO_SIDED[alpha]


def _z_power(power: float) -> float:
    if power not in Z_POWER:
        raise ValueError(f"power must be one of {sorted(Z_POWER)}.")
    return Z_POWER[power]


def _inflate(n: float, dropout: float) -> int:
    if not 0.0 <= dropout < 1.0:
        raise ValueError("dropout must be in [0, 1).")
    return math.ceil(n / (1.0 - dropout))


def estimate_means(effect: float, alpha: float, power: float, allocation: float, dropout: float) -> dict:
    """Two-sample means. effect = Cohen's d (standardized mean difference)."""
    if effect <= 0:
        raise ValueError("effect (Cohen's d) must be > 0.")
    za, zb = _z_alpha(alpha), _z_power(power)
    # Equal-n per-arm: n = 2 * ((za + zb) / d)^2 ; unequal handled via allocation ratio k.
    k = allocation
    base = ((za + zb) / effect) ** 2
    n1 = (1 + 1.0 / k) * base
    n2 = (1 + k) * base
    return {
        "design": "means",
        "effect_size_cohens_d": effect,
        "alpha_two_sided": alpha,
        "power": power,
        "allocation_ratio_k": k,
        "n_group1_raw": math.ceil(n1),
        "n_group2_raw": math.ceil(n2),
        "n_group1_with_dropout": _inflate(n1, dropout),
        "n_group2_with_dropout": _inflate(n2, dropout),
        "dropout_assumed": dropout,
        "formula": "n_i = (1 + 1/k or k) * ((z_alpha + z_beta)/d)^2",
    }


def estimate_proportions(p1: float, p2: float, alpha: float, power: float, dropout: float) -> dict:
    """Two-sample proportions, normal approximation (pooled + unpooled variance term)."""
    for p in (p1, p2):
        if not 0.0 < p < 1.0:
            raise ValueError("p1 and p2 must be in (0, 1).")
    if p1 == p2:
        raise ValueError("p1 and p2 must differ.")
    za, zb = _z_alpha(alpha), _z_power(power)
    pbar = (p1 + p2) / 2.0
    delta = abs(p1 - p2)
    num = (za * math.sqrt(2 * pbar * (1 - pbar)) + zb * math.sqrt(p1 * (1 - p1) + p2 * (1 - p2))) ** 2
    n_per_arm = num / (delta ** 2)
    return {
        "design": "proportions",
        "p1": p1,
        "p2": p2,
        "absolute_difference": round(delta, 4),
        "alpha_two_sided": alpha,
        "power": power,
        "n_per_arm_raw": math.ceil(n_per_arm),
        "n_per_arm_with_dropout": _inflate(n_per_arm, dropout),
        "n_total_with_dropout": 2 * _inflate(n_per_arm, dropout),
        "dropout_assumed": dropout,
        "formula": "n = [z_a*sqrt(2*pbar*qbar) + z_b*sqrt(p1q1+p2q2)]^2 / (p1-p2)^2",
    }


def estimate_survival(hr: float, alpha: float, power: float, prob_event: float, dropout: float) -> dict:
    """Two-arm log-rank, Schoenfeld events approximation + n from event probability."""
    if hr <= 0 or hr == 1.0:
        raise ValueError("hazard ratio must be > 0 and != 1.")
    if not 0.0 < prob_event <= 1.0:
        raise ValueError("prob_event (overall probability of event) must be in (0, 1].")
    za, zb = _z_alpha(alpha), _z_power(power)
    log_hr = math.log(hr)
    # Schoenfeld: total events E = 4*(za+zb)^2 / (log HR)^2  (1:1 allocation)
    events = 4.0 * ((za + zb) ** 2) / (log_hr ** 2)
    n_total = events / prob_event
    return {
        "design": "survival",
        "hazard_ratio": hr,
        "alpha_two_sided": alpha,
        "power": power,
        "required_events_raw": math.ceil(events),
        "overall_event_probability": prob_event,
        "n_total_raw": math.ceil(n_total),
        "n_total_with_dropout": _inflate(n_total, dropout),
        "dropout_assumed": dropout,
        "formula": "E = 4*(z_a+z_b)^2 / (ln HR)^2 ; n = E / P(event)",
    }


def _render_human(result: dict) -> str:
    lines = [f"!! {BANNER}", "", f"Design: {result['design']}", ""]
    for k, v in result.items():
        if k == "design":
            continue
        lines.append(f"  {k:28s} : {v}")
    lines += [
        "",
        "Assumptions block (state these in the protocol statistical section):",
        f"  - alpha (two-sided): {result.get('alpha_two_sided')}",
        f"  - power (1 - beta):  {result.get('power')}",
        f"  - dropout inflation: {result.get('dropout_assumed')}",
        "  - The effect/difference/HR must trace to a published or anchor-based source.",
        "",
        f"Named owner required: {result.get('_biostatistician') or 'a biostatistician (run onboard.py to name one)'} "
        "must sign the final sample-size justification.",
    ]
    return "\n".join(lines)


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description="Closed-form clinical sample-size / power estimates (ESTIMATE ONLY).")
    p.add_argument("--design", choices=["means", "proportions", "survival"], default="means")
    p.add_argument("--alpha", type=float, default=None, help="two-sided alpha (0.10/0.05/0.025/0.01)")
    p.add_argument("--power", type=float, default=None, help="target power (0.80/0.85/0.90/0.95/0.975)")
    p.add_argument("--dropout", type=float, default=None, help="anticipated dropout fraction [0,1)")
    # means
    p.add_argument("--effect", type=float, default=0.5, help="Cohen's d (means design)")
    p.add_argument("--allocation", type=float, default=1.0, help="allocation ratio k = n2/n1 (means)")
    # proportions
    p.add_argument("--p1", type=float, default=0.30, help="control proportion")
    p.add_argument("--p2", type=float, default=0.45, help="treatment proportion")
    # survival
    p.add_argument("--hr", type=float, default=0.65, help="hazard ratio (survival)")
    p.add_argument("--prob-event", type=float, default=0.60, help="overall probability of event (survival)")
    p.add_argument("--output", choices=["human", "json"], default="human")
    p.add_argument("--sample", action="store_true", help="run the embedded sample (means design)")
    args = p.parse_args(argv)

    conf = _cfg.load_config() if _cfg else {}
    alpha = args.alpha if args.alpha is not None else conf.get("default_alpha", 0.05)
    power = args.power if args.power is not None else conf.get("default_power", 0.80)
    dropout = args.dropout if args.dropout is not None else conf.get("default_dropout", 0.0)
    biostat = (conf.get("owners") or {}).get("biostatistician")

    try:
        if args.sample:
            result = estimate_means(0.5, alpha, power, 1.0, dropout if dropout else 0.15)
        elif args.design == "means":
            result = estimate_means(args.effect, alpha, power, args.allocation, dropout)
        elif args.design == "proportions":
            result = estimate_proportions(args.p1, args.p2, alpha, power, dropout)
        else:
            result = estimate_survival(args.hr, alpha, power, args.prob_event, dropout)
    except ValueError as e:
        print(f"error: {e}", file=sys.stderr)
        return 2
    result["_biostatistician"] = biostat

    if args.output == "json":
        result["_banner"] = BANNER
        print(json.dumps(result, indent=2))
    else:
        print(_render_human(result))
    return 0


if __name__ == "__main__":
    sys.exit(main())
```
