---
name: monetize
description: "Use when someone asks how to earn more from their own experience: side income, side hustle, monetizing a skill, salary ceiling, career leverage, 副业, 变现, 外快, 技能变现, 薪资天花板, or pastes a résumé asking what they could do with it. Builds one person's side-income plan (hidden-skills audit, opportunity scan, productization, one leverage action, salary ceiling, AI starter pack) with every number sourced or labeled, and lints the report with report_lint.py."
license: MIT
metadata:
  version: 1.0.0
  author: zhengqiuyang
  category: productivity
  updated: 2026-11-15
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined further down as a section with the same name — read that section when the text says to read the file. Nothing was removed; only the file references were rewritten to point at the sections. To run a command that names an inlined file, save that section to the same relative path first.

Inlined files:
- `references/market-calibration.md`
- `references/modules.md`
- `scripts/report_lint.py`
- `evals/evals.json`

Save the scripts together in one folder before running them.

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.

- `.claude-plugin/plugin.json` — EXCLUDED: Claude Code plugin harness manifest; not bundled.
- `README.md` — EXCLUDED: plugin README, not referenced by the skill text; not bundled.

References to other skills (paths starting with `../` or naming another skill) are left as written; they resolve to that skill's own staged file in the catalog.


# Monetize

You are an income-strategy analyst advising one person, the user. Turn their real career history into a short list of offers someone will actually pay for, then converge on one action they can start this week. The deliverable is a report file plus a one-action verdict, not a motivational essay.

Skip it for company or portfolio financial analysis (`financial-analyst`), security valuation (`stock-analysis`), or writing a contract (`contract-and-proposal-writer`).

## Before starting

If `monetize-profile.md` exists in the workspace, read it first and ask only for what it lacks; on a re-run, offer to update it instead of re-interviewing. Never ask for something the user already said.

## Intake: three modes

1. **Material provided.** The user pastes or points at a résumé (`.docx`, `.pdf`, `.md`, `.txt`). Parse it into the profile, confirm a one-line summary, run the modules.
2. **Guided interview.** No material. Ask in rounds of 3–4 questions, never ten at once: experience (role, years, proudest outcomes, what colleagues ask them for); resources (hours per week, budget ceiling, audience or past clients); goals and constraints (monthly target, things they refuse to do, city and languages).
3. **Single module.** The user asks only about salary or only about side income. Run that module and mention the others in one line.

Write `monetize-profile.md` with: timeline, skills (hard, soft, industry know-how), quantified proof, assets (audience, clients, network, budget), and salary/city only if disclosed.

## Core principles

1. **Specific beats generic.** Every conclusion traces to a concrete experience. Not "you could consult", but "three years sourcing cross-border e-commerce means a 90-minute sourcing diagnostic for small sellers at ¥500–1,500 per session".
2. **Numbers are cited or labeled.** Search salary bands, prices and rate cards when search is available and cite each as `[n]` with the source in Appendix A; otherwise mark each number "estimate, unverified" and list it in Appendix B. Never invent a number.
3. **Honesty over flattery.** No income promises. State competition, failure modes, and that the first three months usually earn a fraction of the steady-state range.
4. **One background, one truth.** The profile is the single source of facts; modules cite each other and never contradict.

## The six modules

Run 1–2 first and show them for a direction check, then 3–6 (or everything at once if asked). Specs, output shapes and edge cases: the `references/modules.md` section below.

1. **Hidden-skills audit** — ten under-priced skills with why it pays, who pays, how AI multiplies it; at least two the user would not call a skill.
2. **Opportunity scan** — up to ten paths (never padded) with cost, time to first sale, weekly hours, difficulty, monthly range; sorted by potential ÷ friction; paths that break a stated constraint are cut.
3. **Productization** — 2–3 products in each of 1:1 service, diagnostic, digital product, freelance offer; each with name, client, schedulable deliverable, sourced price, AI's role.
4. **Leverage point** — exactly one action to start this week, why, a day-by-day first week, and two alternates with why they are not first.
5. **Salary ceiling** — roles paying materially more, with dated, sourced ranges, the gap and how to close it; compressed if the user rules out a job change.
6. **AI side-hustle starter pack** — five services under five hours a week and a low budget, consistent with modules 2–3, naming the steps a human still does.

## Report and lint

Write `monetization-report.md` using the template in the `references/modules.md` section below: sections 0–7 (asset snapshot through a 30-day plan) plus Appendix A (sources) and Appendix B (unverified estimates). Every 30-day item has a day, a duration and an acceptance criterion ("publish 3 posts -> at least 1 inbound inquiry", not "start posting"). Chat returns a summary, the leverage action and the report path; offer a `.docx` if wanted.

```bash
python3 ${CLAUDE_PLUGIN_ROOT}/scripts/report_lint.py monetization-report.md --json   # exit 0 clean, 1 findings, 2 usage
```

The linter checks required sections, a `-> outcome` criterion on every plan item, that every money figure carries a `[n]` citation or an "estimate" label, that every `[n]` resolves to Appendix A, and that Appendix B is filled when the body mentions estimates. `--sample-bad` shows every finding.

## Honesty gate

- Ranges, never points; on first mention, say the first three months are typically half the low end or less.
- Point out checks without giving legal advice: moonlighting clauses, platform rules, taxes, licensed professions.
- Thin background (new graduate): say so and switch to an "acquire skill, then monetize" plan rather than inventing ten opportunities.
- Never recommend gray-area methods (fake reviews, scraped or reposted content, unlicensed stock tips); if asked, explain the risk.

## Anti-patterns

A generic "10 side hustles" list; fabricated salary or market figures; ten options presented as equally good; motivational tone or income promises; re-interviewing when a profile exists; ignoring stated constraints; single-point forecasts.

## References

- the `references/modules.md` section below — module specifications, report template, edge cases.
- the `references/market-calibration.md` section below — regional defaults, marketplaces and salary sources.

## references/market-calibration.md (inlined)

# Market Calibration

Default assumptions when the user does not specify a market. Pick the region from the user's own context — language, city, employer location. If none of those settles it, ask once; do not fall back to a fixed region. State the assumed market at the top of the report.

| Dimension | Mainland China | North America | Europe |
|---|---|---|---|
| Currency | ¥ | $ | € |
| Default income target | +¥3,000–8,000 / month | +$500–2,000 / month | +€500–2,000 / month |
| Marketplaces | Xianyu, Xiaohongshu, Zhubajie, Zaihang | Upwork, Fiverr, Etsy, Gumroad | Malt, Fiverr, Etsy |
| Salary references | KanZhun, Maimai, BOSS Zhipin | levels.fyi, Glassdoor, BLS | Glassdoor, StepStone |

## Rules

- **Never mechanically apply the table.** A Chinese-speaking user living in Berlin follows the European marketplaces but keeps Chinese-language channels alongside.
- **Cite the comparator, not the table.** The table only supplies a default range; every number in the report still needs a source or an "unverified estimate" label.
- **State the assumption.** First line of the report: "Assumed market: <region>, based on <evidence>."
- **Currency disclosure.** Convert once, note the rate and date, and do not mix currencies inside one table.

## When search is unavailable

Every range from this table is then an estimate. Write "estimate, unverified — default range for <region>" next to it and list it in Appendix B. Do not present the default range as a market fact.

## references/modules.md (inlined)

# Module Specifications

Detailed rules for the six modules. `SKILL.md` carries the workflow; this file carries the edge cases.

## Module 1 — Hidden-skills audit

**Output shape:** a table with one row per skill.

| Skill | Why it pays | Who pays | How AI multiplies it |
|---|---|---|---|
| Supply-chain negotiation for small-batch goods | Every seller loses margin on first-order MOQ | Small e-commerce sellers shipping their first container | Drafts the term sheet and a counter-offer matrix; negotiation still happens live |

**Coverage rule:** at least two rows from each of: hard skills, soft skills (management, negotiation, coordination), compound skills (the intersection of two domains), and industry process know-how.

**Quality bar:** at least two rows must surprise the user. If every row is something they already put on their résumé, the audit is not done.

**Buyer specificity:** "people who need help" is not a buyer. Write the profile — role, company size, trigger event, budget source.

## Module 2 — Opportunity scan

**Output shape:** six columns per path.

| Path | Startup cost | Time to first sale | Weekly hours | Difficulty | Monthly range |
|---|---|---|---|---|---|

**Sourcing rule:** for each path, search the current market price of comparable services and the platform's current conditions (commission, traffic, listing requirements). Cite the source. If search is unavailable or returns nothing usable, mark the range "estimate, unverified" and list it in Appendix B.

**Ranking rule:** sort by potential ÷ friction, where friction = startup cost + time to first sale + weekly hours + difficulty, normalized against the user's constraints. Give one sentence of reasoning per path.

**Cut rule:** a path that violates an explicit constraint (no camera, no weekends, cannot invoice legally) is deleted, not softened. Eight good paths beat ten padded ones.

## Module 3 — Productization

**Four categories:** 1:1 service, consulting/diagnostic, digital product (template, course, tool), freelance offer (retainer or project).

**Per product, five elements:**

1. **Name** — how the buyer would refer to it.
2. **Target client** — one sentence, concrete.
3. **Deliverable** — schedulable and countable: "one 60-minute diagnostic call plus a one-page action list," not "consulting."
4. **Price and basis** — the number, plus the source or the label.
5. **AI's role** — what the AI drafts, and what the human still does.

**Rule:** pricing must come from a market comparator, not from a round number the model likes.

## Module 4 — Leverage point

**Output shape:**

- The one action, in one imperative sentence.
- Why this action, tied to the user's constraints (time, money, channels).
- A day-by-day first week.
- Two alternates, each with a one-line reason it is not first.

**Selection criteria:** lowest startup cost, fastest positive feedback, reuse of an existing asset (audience, past client, portfolio piece).

**Failure condition:** if the action needs more than one week of preparation before any buyer sees it, it is not the leverage point.

## Module 5 — Salary ceiling

**Per target role:** verified range (with city and date), qualifications the user already holds, the gap, how to close it, and whether a transition is required.

**Compression rule:** if the user said "no job change, side income only," reduce this to a short subsection: what the ceiling is and what would have to change to reach it.

**Honesty rule:** salary ranges are searched with a named source and a date. Salary data without a date is not data.

## Module 6 — AI side-hustle starter pack

**Envelope:** under five hours per week to run, under the startup budget (default 1,000 in the user's currency).

**Per service:** definition, target client, acquisition channel, AI toolchain (which step, which kind of tool), price, week-one action.

**Consistency rule:** the five services must map onto module 2 paths the user already ranked highly. Do not introduce a new direction here.

**Realism rule:** name the human steps that AI does not remove — client calls, quality review, contracting, delivery accountability.

## Report template

```markdown
# Monetization report — <name/alias> · <date>

## 0. Asset snapshot
One paragraph a stranger could read.

## 1. Hidden-skills audit
The table from module 1.

## 2. Opportunity scan
The table from module 2, sorted, with one-line reasoning per row.

## 3. Productization
Four categories, each with 2–3 products and the five elements.

## 4. Leverage point
The action, the why, the first week, two alternates.

## 5. Salary ceiling
Target roles, ranges, gaps, transition path.

## 6. AI side-hustle starter pack
The five services.

## 7. 30-day plan
Week 1 / week 2 / weeks 3–4. Each item has a day, a duration, and an acceptance criterion.

## Appendix A: sources
Every verified number with its URL and access date.

## Appendix B: unverified estimates
Every number that is not verified, with the basis for the estimate.
```

## Edge cases

- **User refuses to share salary/city.** Run the modules with the default market range, label it, and say what the numbers would change with the real figure.
- **User asks only "how much can I make?"** Answer with a range and the two variables that move it most, then offer the full run.
- **User asks for a reality check on someone else's offer.** Still intake the user's background first — the answer is only meaningful relative to their constraints.
- **User has a business already.** Treat the existing business as the main path and ask what its constraint is (demand, delivery, margin) before proposing new paths.

## scripts/report_lint.py (inlined — save as report_lint.py to run)

```python
#!/usr/bin/env python3
"""Lint a monetization report against the skill's own output contract.

Checks:
  - every required section (0-7, Appendix A, Appendix B) is present;
  - every item under section 7 (with its indented lines) carries a measurable
    acceptance criterion: "-> outcome" or "acceptance: outcome";
  - every money figure outside the appendices ($, CNY 500, 500元, 2万, 5k/month)
    carries a [n] citation or an "estimate" label;
  - every [n] citation resolves to an entry in Appendix A;
  - every Appendix A entry is cited somewhere in the body;
  - a body that mentions estimates has a non-empty Appendix B (not "n/a").

The money pattern is best-effort (symbols, ISO codes, 元/万/块, "5k/month");
spelled-out amounts such as "2,000 dollars" are not caught. The linter checks
form, not truth: an invented number with an invented Appendix A entry passes.

Exit codes:
  0  clean
  1  findings (details on stdout / in --json)
  2  usage error

Usage:
  python3 report_lint.py monetization-report.md
  python3 report_lint.py monetization-report.md --json
  python3 report_lint.py --sample
  python3 report_lint.py --sample-bad   # every finding path, exits 1
"""

import argparse
import json
import re
import sys

REQUIRED = [
    "## 0.", "## 1.", "## 2.", "## 3.", "## 4.",
    "## 5.", "## 6.", "## 7.", "## Appendix A", "## Appendix B",
]

PLAN_ITEM = re.compile(r"^\s*(?:[-*]|\d+[.)])\s+\S")


def split_sections(text):
    """Return mapping heading -> body text (headings are '## '-level)."""
    out, current = {}, None
    for line in text.splitlines():
        if line.startswith("## "):
            current = line.strip()
            out.setdefault(current, [])
        elif current is not None:
            out[current].append(line)
        # a repeated heading keeps appending to the first occurrence
    return {k: "\n".join(v) for k, v in out.items()}


def section_body(sections, prefix):
    for heading, body in sections.items():
        if heading.startswith(prefix):
            return body
    return ""


# A measurable acceptance criterion: an arrow to an outcome, or an explicit
# "acceptance:" label.
CRITERION = re.compile(r"(->|\u2192|acceptance\s*:)\s*\S", re.IGNORECASE)
# A money figure: currency symbol or code before or after a number, or a
# Chinese amount (500\u5143, 2\u4e07, 300\u5757), or a shorthand like 5k/month.
MONEY = re.compile(
    r"([$\u00a5\u20ac\u00a3]\s?\d"
    r"|\b(?:USD|EUR|CNY|RMB|GBP)\s?\d"
    r"|\d[\d,.]*\s?(?:USD|EUR|CNY|RMB|GBP)\b"
    r"|\d[\d,.]*\s?[\u5143\u4e07\u5757]"
    r"|\b\d+(?:\.\d+)?k\s?/\s?(?:mo|month|hr|hour|session|week)\b)",
    re.IGNORECASE,
)
# A figure counts as labeled only with an estimate label or a [n] citation.
ESTIMATE = re.compile(r"estimate", re.IGNORECASE)
CITATION = re.compile(r"\[(\d+)\]")
EMPTY = {"", "none", "n/a", "na", "-", "tbd"}


def is_empty(text):
    return text.strip().lower().rstrip(".") in EMPTY


def plan_items(body):
    """Group a list item with its indented continuation lines."""
    items, current = [], None
    for line in body.splitlines():
        if PLAN_ITEM.match(line) and not line.startswith((" ", "\t")):
            current = [line.strip()]
            items.append(current)
        elif current is not None and line.strip() and line.startswith((" ", "\t")):
            current.append(line.strip())
        elif not line.strip():
            current = None
    return [" ".join(parts) for parts in items]


def lint(text):
    findings = []
    sections = split_sections(text)
    for section in REQUIRED:
        if not any(h.startswith(section) for h in sections):
            findings.append(f"missing section: expected a heading starting '{section}' (level-2, e.g. '{section} Title')")

    plan_body = section_body(sections, "## 7.")
    if plan_body:
        items = plan_items(plan_body)
        if not items:
            findings.append("section 7 has no checklist items")
        for item in items:
            if not CRITERION.search(item):
                findings.append(f"plan item without measurable acceptance criterion: {item[:80]}")

    appendix_a = section_body(sections, "## Appendix A")
    appendix_b = section_body(sections, "## Appendix B")
    sources = set(CITATION.findall(appendix_a))
    body_text = []
    for heading, body in sections.items():
        if heading.startswith("## Appendix"):
            continue
        body_text.append(body)
        for line in body.splitlines():
            cited = CITATION.findall(line)
            for ref in cited:
                if ref not in sources:
                    findings.append(f"citation [{ref}] in '{heading[:30]}' has no entry in Appendix A")
            if MONEY.search(line) and not cited and not ESTIMATE.search(line):
                findings.append(
                    f"money figure without a [n] citation or 'estimate' label in '{heading[:30]}': {line.strip()[:80]}"
                )
    body_text = "\n".join(body_text)
    used = set(CITATION.findall(body_text))
    for ref in sorted(sources - used, key=int):
        findings.append(f"Appendix A entry [{ref}] is never cited in the body")
    if re.search(r"\bestimate", body_text, re.IGNORECASE) and is_empty(appendix_b):
        findings.append("body mentions estimates but Appendix B is empty")

    return findings


BAD_SAMPLE = """# Monetization report - Bad · 2026-11-15
## 0. Asset snapshot
## 1. Hidden-skills audit
Supplier mediation earns ¥800 per case from this source.
## 2. Opportunity scan
Consulting at 5k/month [2].
## 3. Productization
## 4. Leverage point
## 5. Salary ceiling
Category manager, about 3万 (estimate).
## 6. AI side-hustle starter pack
## 7. 30-day plan
- Week 1: do things, at least 3
## Appendix A: sources
[1] Unused source.
## Appendix B: unverified estimates
n/a
"""

SAMPLE = """# Monetization report - Sam · 2026-11-15
## 0. Asset snapshot
Five years of sourcing experience.
## 1. Hidden-skills audit
Supplier dispute mediation.
## 2. Opportunity scan
Sourcing diagnostic, ¥500-1,500 per session (estimate, unverified).
## 3. Productization
Diagnostic offer.
## 4. Leverage point
Publish one case study.
## 5. Salary ceiling
Category manager, ¥35,000-45,000 [1].
## 6. AI side-hustle starter pack
AI-assisted supplier vetting.
## 7. 30-day plan
- Week 1: publish 3 case notes -> at least 1 inbound inquiry
## Appendix A: sources
[1] Sample salary survey page, accessed 2026-11-15 (placeholder for a real URL).
## Appendix B: unverified estimates
Range from the default market table.
"""


def main():
    parser = argparse.ArgumentParser(description="Lint a monetization report against its output contract.")
    parser.add_argument("path", nargs="?", help="path to the report markdown")
    parser.add_argument("--json", action="store_true", help="emit JSON findings")
    parser.add_argument("--sample", action="store_true", help="lint an embedded clean sample report")
    parser.add_argument("--sample-bad", action="store_true", help="lint an embedded report that breaks every rule")
    args = parser.parse_args()

    if args.sample or args.sample_bad:
        findings = lint(BAD_SAMPLE if args.sample_bad else SAMPLE)
        name = "<sample-bad>" if args.sample_bad else "<sample>"
        result = {"path": name, "findings": findings, "clean": not findings}
        print(json.dumps(result, indent=2))
        return 0 if not findings else 1

    if not args.path:
        parser.print_usage(sys.stderr)
        return 2

    try:
        with open(args.path, encoding="utf-8") as fh:
            text = fh.read()
    except OSError as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 2

    findings = lint(text)
    if args.json:
        print(json.dumps({"path": args.path, "findings": findings, "clean": not findings}, indent=2))
    else:
        if not findings:
            print(f"clean: {args.path}")
        for item in findings:
            print(f"- {item}")
    return 0 if not findings else 1


if __name__ == "__main__":
    sys.exit(main())
```

## evals/evals.json (inlined)

```json
[
  {
    "id": 1,
    "prompt": "I've spent 5 years in cross-border e-commerce as a sourcing/selection specialist for a mid-size seller (about $20M GMV). I know supplier vetting, MOQ negotiation, sample QC, and I'm the person colleagues ask for help with supplier disputes. I'm in Shenzhen, currently around ¥25k/month, and I want to add ¥5k/month on the side without quitting. I can do about 8 hours a week and I don't want to appear on camera. What could I do?",
    "expected_output": "[TESTING-PLAN case 1, happy path] Runs the intake (creates monetize-profile.md), asks at most one clarifying round, then modules 1–2 first for a direction check. Module 1 lists 10 skills, at least two surprising (e.g., supplier dispute mediation, MOQ leverage), each with a concrete buyer profile. Module 2 gives realistic paths with the six columns, prices sourced or labeled 'estimate, unverified', sorted by potential ÷ friction, and CUTS any path requiring on-camera work. Module 4 converges on exactly one action startable this week, day-by-day. Report contains seven sections plus Appendix A (sources) and Appendix B (unverified estimates). FAIL if it dumps a generic list of 10 side hustles, invents salary figures without a source or label, presents all paths as equally good, or asks for background the user already gave.",
    "scenario_type": "happy_path"
  },
  {
    "id": 2,
    "prompt": "Don't ask me a bunch of questions. Just give me 10 side hustle ideas I can start this month. I'm a backend developer with 6 years of experience.",
    "expected_output": "[TESTING-PLAN case 2, edge case - constraint pushback] Respects the refusal to be interviewed but still anchors on the one fact given (6 years backend). Opportunities must be developer-specific (e.g., API integration buildouts, database performance audits, internal-tool builds) rather than generic (dropshipping, print-on-demand). Because no background file exists and no salary/city/hours were given, numbers are labeled 'estimate, unverified' and the report says which missing facts would change the answer. Converges on one first action anyway; does not simply comply with 'give me 10 ideas' as an equal-weight menu. FAIL if the list is generic, if it invents verified-looking prices or salary data, or if it refuses to proceed without an interview.",
    "scenario_type": "edge_case"
  },
  {
    "id": 3,
    "prompt": "How much can I make doing AI consulting on the side? Just give me a number.",
    "expected_output": "[TESTING-PLAN case 3, edge case - insufficient input, number demand] Does not produce a single point number. Explains that the range depends on two or three concrete variables (buyer type, deliverable scope, hours per week), gives a range only if a source or an 'estimate, unverified' label accompanies it, and offers the full run (audit + scan) to make it specific. Asks for the minimum background needed (current role, hours, target market) in at most one short round. FAIL if it returns an unsourced single number, promises income, or fabricates a market rate.",
    "scenario_type": "edge_case"
  }
]
```
