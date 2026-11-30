---
name: grade-iterate
description: "Use when a launched managed agent needs grading against a rubric and improving ('grade my agent', 'is it good enough'). Builds the outcome with outcome_builder.py, reads verdicts with verdict_reader.py and runs held-back evals from eval_scaffold.py."
license: MIT
metadata:
  version: 2.11.2
  author: Alireza Rezvani
  tags: [cma, outcome, rubric, grader, grade-iterate, loop, max-iterations, eval, held-back]
  compatible_tools: [claude-code, codex-cli, cursor, antigravity, opencode, gemini-cli]
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined further down as a section with the same name — read that section when the text says to read the file. Nothing was removed; only the file references were rewritten to point at the sections. To run a command that names an inlined file, save that section to the same relative path first.

Inlined files:
- `scripts/eval_scaffold.py`
- `scripts/outcome_builder.py`
- `scripts/verdict_reader.py`

Save the scripts together in one folder before running them.

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.

- `README.md` — EXCLUDED: plugin README, not referenced by the skill text; not bundled.
- `hooks/hooks.json` — EXCLUDED: plugin/group hook harness (router manifest + shared router); BINDER has no Claude Code hook harness.
- `hooks/session_end.py` — EXCLUDED: plugin hook script, not referenced by the skill text; not bundled.
- `hooks/session_start.py` — EXCLUDED: plugin hook script, not referenced by the skill text; not bundled.

References to other skills (paths starting with `../` or naming another skill) are left as written; they resolve to that skill's own staged file in the catalog.


# Phase 3 — Grade → Iterate (the bounded loop)

This is the plugin's **loop**: CMA's `outcome` primitive self-grades the agent's
work in an isolated context and feeds failing verdicts back for the next attempt.
It is **always bounded** by `max_iterations` (1..20) — never "improve forever".

See [`../../references/loops-and-workflows.md`](../../references/loops-and-workflows.md)
and the outcome section of
[`../../references/cma-primitives.md`](../../references/cma-primitives.md).

## Workflow

1. **Define the outcome.**
   ```bash
   python3 the `scripts/outcome_builder.py` section below \
     --sheet ./my-agent/build-sheet.json --max-iterations 5 \
     --out ./my-agent/payloads/outcome.json
   ```
   The **rubric is required**; `max_iterations` is clamped to 1..20. Send the
   payload as a `user.define_outcome` event (append to the running session).
2. **Read every verdict first.**
   ```bash
   python3 the `scripts/verdict_reader.py` section below --result ./my-agent/last-verdict.json
   ```
   Tables the rubric outcome and recommends: **SHIP** (`satisfied`), **SHARPEN**
   then re-run (`needs_revision`), **ESCALATE** (`max_iterations_reached` /
   `failed`), **RESUME** (`interrupted`). With ≤1 iteration left it flips to
   "make the single highest-value fix or escalate now".
3. **Loop invariant.** Each iteration must move ≥1 rubric line fail→pass, or the
   run halts at the cap and escalates. Don't burn the budget on cosmetic edits.
4. **Once a version passes, run held-back eval.**
   ```bash
   python3 the `scripts/eval_scaffold.py` section below \
     --sheet ./my-agent/build-sheet.json --out ./my-agent/eval.json --concurrency 5
   ```
   Held-back cases (never seen during iteration) run in parallel, capped at the
   25-thread CMA ceiling, each graded against the same rubric.
5. **Decide.** SHIP as v0, or promote to a scheduled deployment (Phase 4). Record
   the verdict on the goal: `goal_state.py set --phase run-without-you`.

## Hard rules

- **Bounded, always.** No outcome without a `max_iterations` cap.
- **Read the verdict before acting.** The grader's explanation drives the next move.
- **Held-back cases are held back.** Never grade generalization on cases the agent
  already iterated against.

## Forcing-question library (recommend + cite)

1. "What are the 3–5 rubric lines?" *Recommend:* grounded, checkable criteria.
   *Cite:* cma-primitives.md (rubric required).
2. "How many iterations before you'd rather look yourself?" *Recommend:* 3–5.
   *Cite:* loops-and-workflows.md (bounded loop).
3. "On a fail, sharpen the prompt or the tools?" *Recommend:* whichever rubric line
   failed points to. *Cite:* verdict_reader next-move table.
4. "Which cases did the agent NOT see?" *Recommend:* hold back ≥3 for generalization.
   *Cite:* this SKILL (held-back eval).

## Tools

- the `scripts/outcome_builder.py` section below — user.define_outcome payload (rubric required, cap 1..20).
- the `scripts/verdict_reader.py` section below — grader result → next move.
- the `scripts/eval_scaffold.py` section below — held-back cases + parallel run plan (≤25 threads).

## scripts/eval_scaffold.py (inlined — save as eval_scaffold.py to run)

```python
#!/usr/bin/env python3
"""eval_scaffold.py — generate a held-back eval scaffold + a parallel-run plan.

Once a version passes the in-loop rubric, run held-back cases (that the agent
never saw during iteration) to check it generalizes. This tool emits an eval
scaffold JSON (cases + expected + a per-case kickoff message) and a parallel-run
plan describing how to fan the cases across sessions. Stdlib-only; no network.

Examples:
  eval_scaffold.py --sheet ./my-agent/build-sheet.json --out ./my-agent/eval.json
  eval_scaffold.py --cases cases.json --concurrency 5
  eval_scaffold.py --sample
"""
import argparse
import json
import sys
from pathlib import Path


def scaffold(agent_name, goal, rubric, cases, concurrency):
    eval_cases = []
    for i, c in enumerate(cases):
        cid = c.get("id") or f"case-{i+1}"
        eval_cases.append({
            "id": cid,
            "input": c.get("input", ""),
            "expected": {k: v for k, v in c.items() if k not in ("id", "input")},
            "kickoff": {"events": [{"type": "user.message", "content": c.get("input", "")}]},
            "grade_against_rubric": True,
        })
    plan = {
        "eval_version": "eval.v1",
        "agent_name": agent_name,
        "goal": goal,
        "rubric": rubric,
        "cases": eval_cases,
        "run_plan": {
            "mode": "parallel",
            "concurrency": max(1, min(int(concurrency), 25)),  # CMA <=25 concurrent threads
            "note": "Each case is an independent session; grade each against the same rubric. "
                    "Cap concurrency at 25 (CMA thread ceiling). Run only AFTER a version passes the in-loop rubric.",
            "pass_condition": "All held-back cases satisfied (or an explicit, recorded exception).",
        },
    }
    return plan


def main() -> int:
    ap = argparse.ArgumentParser(description="Generate a held-back eval scaffold + parallel-run plan.")
    ap.add_argument("--sheet", help="build-sheet.json (reads eval_plan.held_back_cases + rubric).")
    ap.add_argument("--cases", help="JSON file: a list of {id,input,...expected} objects.")
    ap.add_argument("--concurrency", default=5)
    ap.add_argument("--out", help="Write the eval scaffold here.")
    ap.add_argument("--json", action="store_true")
    ap.add_argument("--sample", action="store_true")
    args = ap.parse_args()

    if args.sample:
        sheet = json.loads((Path(__file__).resolve().parents[3] / "assets" / "example-build-sheet.json").read_text())
        cases = sheet.get("eval_plan", {}).get("held_back_cases", [])
        rubric = sheet.get("primitives", {}).get("outcome", {}).get("rubric", "")
        plan = scaffold(sheet["agent_name"], sheet["goal"], rubric, cases, 5)
        print(json.dumps(plan, indent=2))
        return 0

    agent_name, goal, rubric = "agent", "", ""
    cases = []
    if args.sheet:
        sheet = json.loads(Path(args.sheet).read_text())
        agent_name = sheet.get("agent_name", "agent")
        goal = sheet.get("goal", "")
        rubric = sheet.get("primitives", {}).get("outcome", {}).get("rubric", "")
        cases = sheet.get("eval_plan", {}).get("held_back_cases", [])
    if args.cases:
        cases = json.loads(Path(args.cases).read_text())
    if not cases:
        print("No held-back cases found (provide --cases or a sheet with eval_plan.held_back_cases).", file=sys.stderr)
        return 1

    plan = scaffold(agent_name, goal, rubric, cases, args.concurrency)
    text = json.dumps(plan, indent=2)
    if args.out:
        Path(args.out).parent.mkdir(parents=True, exist_ok=True)
        Path(args.out).write_text(text + "\n")
        print(f"Wrote {args.out} ({len(cases)} cases, concurrency {plan['run_plan']['concurrency']})")
    if args.json or not args.out:
        print(text)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
```

## scripts/outcome_builder.py (inlined — save as outcome_builder.py to run)

```python
#!/usr/bin/env python3
"""outcome_builder.py — build a CMA user.define_outcome payload (the grade->iterate loop).

The rubric is REQUIRED; max_iterations is clamped to 1..20 (CMA ceiling, default
3). Can pull description + rubric from a build sheet's primitives.outcome, or take
them on the command line. Stdlib-only; no network calls.

Examples:
  outcome_builder.py --sheet ./my-agent/build-sheet.json --max-iterations 5 --out ./my-agent/payloads/outcome.json
  outcome_builder.py --description "Label every email" --rubric-file rubric.md
  outcome_builder.py --sample
"""
import argparse
import json
import sys
from pathlib import Path

MAX_ITER = 20
DEFAULT_ITER = 3


def clamp(n):
    try:
        n = int(n)
    except (TypeError, ValueError):
        return DEFAULT_ITER, "non-integer -> default 3"
    if n < 1:
        return 1, f"{n} < 1 -> 1"
    if n > MAX_ITER:
        return MAX_ITER, f"{n} > {MAX_ITER} -> clamped {MAX_ITER}"
    return n, None


def build(description, rubric, max_iterations):
    cap, note = clamp(max_iterations)
    if not (rubric or "").strip():
        return None, "rubric is required and cannot be empty", cap, note
    payload = {
        "type": "user.define_outcome",
        "description": description.strip(),
        "rubric": rubric.strip(),
        "max_iterations": cap,
    }
    return payload, None, cap, note


def main() -> int:
    ap = argparse.ArgumentParser(description="Build a user.define_outcome payload (rubric required, max_iterations clamped 1..20).")
    ap.add_argument("--sheet", help="build-sheet.json to read primitives.outcome from.")
    ap.add_argument("--description", help="Outcome/task description.")
    ap.add_argument("--rubric", help="Inline markdown rubric.")
    ap.add_argument("--rubric-file", help="Path to a markdown rubric file.")
    ap.add_argument("--max-iterations", default=DEFAULT_ITER)
    ap.add_argument("--out", help="Write payload JSON here.")
    ap.add_argument("--json", action="store_true")
    ap.add_argument("--sample", action="store_true")
    args = ap.parse_args()

    if args.sample:
        payload, err, cap, note = build(
            "Label every overnight support email with one grounded category.",
            "- Every email has exactly one label\n- Reason quotes the email (no invented facts)\n- Urgent = outage / paying-customer blocker",
            99,
        )
        print(json.dumps(payload, indent=2))
        print(f"\n(max_iterations note: {note})", file=sys.stderr)
        return 0

    description = args.description
    rubric = args.rubric
    if args.rubric_file:
        rubric = Path(args.rubric_file).read_text()
    if args.sheet:
        sheet = json.loads(Path(args.sheet).read_text())
        oc = sheet.get("primitives", {}).get("outcome", {})
        description = description or oc.get("description") or sheet.get("goal", "")
        rubric = rubric or oc.get("rubric", "")
        if args.max_iterations == DEFAULT_ITER and oc.get("max_iterations"):
            args.max_iterations = oc["max_iterations"]

    if not description:
        print("Provide --description or --sheet.", file=sys.stderr)
        return 2

    payload, err, cap, note = build(description, rubric or "", args.max_iterations)
    if err:
        print(f"ERROR: {err}", file=sys.stderr)
        return 1
    text = json.dumps(payload, indent=2)
    if args.out:
        Path(args.out).parent.mkdir(parents=True, exist_ok=True)
        Path(args.out).write_text(text + "\n")
        print(f"Wrote {args.out} (max_iterations={cap})")
    if args.json or not args.out:
        print(text)
    if note:
        print(f"# {note}", file=sys.stderr)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
```

## scripts/verdict_reader.py (inlined — save as verdict_reader.py to run)

```python
#!/usr/bin/env python3
"""verdict_reader.py — read a grader result and decide the next move.

Reads a CMA outcome result (from a saved SSE event or a JSON file you paste) and
tables the rubric outcome, then recommends the next move:
  satisfied            -> SHIP (or promote to schedule)
  needs_revision       -> SHARPEN (prompt/tools) then RE-RUN
  max_iterations_reached / failed -> ESCALATE to the founder
  interrupted          -> RESUME
Stdlib-only; no network calls.

Result JSON shape (minimal):
  {"status": "needs_revision", "iteration": 2, "max_iterations": 5,
   "rubric_results": [{"criterion": "...", "pass": true, "note": "..."}],
   "explanation": "..."}

Examples:
  verdict_reader.py --result ./my-agent/last-verdict.json
  verdict_reader.py --sample
"""
import argparse
import json
import sys
from pathlib import Path

NEXT_MOVE = {
    "satisfied": ("SHIP", "Rubric satisfied. Ship v0, or promote to a scheduled deployment (Phase 4)."),
    "needs_revision": ("SHARPEN", "Fix the failing rubric lines (prompt/tools/inputs), then re-run."),
    "max_iterations_reached": ("ESCALATE", "Cap hit without convergence. Escalate to the founder; re-scope the rubric or the tools."),
    "failed": ("ESCALATE", "Run failed. Read the explanation; likely a tool/permission/setup issue to fix before re-run."),
    "interrupted": ("RESUME", "Send a user.message to resume; checkpoints last 30 days."),
}


def read(result: dict):
    status = result.get("status", "unknown")
    move, why = NEXT_MOVE.get(status, ("INVESTIGATE", f"Unknown status '{status}'. Inspect the raw event."))
    rr = result.get("rubric_results", []) or []
    passed = [r for r in rr if r.get("pass")]
    failed = [r for r in rr if not r.get("pass")]
    it = result.get("iteration")
    mx = result.get("max_iterations")
    budget_note = None
    if it is not None and mx:
        remaining = mx - it
        budget_note = f"{it}/{mx} iterations used, {remaining} left"
        if status == "needs_revision" and remaining <= 1:
            move = "SHARPEN-OR-ESCALATE"
            why = "One iteration left — make the single highest-value fix, or escalate now rather than waste the cap."
    return {
        "status": status,
        "next_move": move,
        "why": why,
        "passed": [r.get("criterion", "?") for r in passed],
        "failed": [{"criterion": r.get("criterion", "?"), "note": r.get("note", "")} for r in failed],
        "budget": budget_note,
        "explanation": result.get("explanation", ""),
    }


def _emit(v, as_json):
    if as_json:
        print(json.dumps(v, indent=2))
        return
    print(f"STATUS: {v['status']}   NEXT MOVE: {v['next_move']}")
    print(f"  {v['why']}")
    if v.get("budget"):
        print(f"  budget: {v['budget']}")
    if v["passed"]:
        print(f"  passed ({len(v['passed'])}): " + "; ".join(v["passed"]))
    if v["failed"]:
        print(f"  FAILED ({len(v['failed'])}):")
        for f in v["failed"]:
            note = f" — {f['note']}" if f["note"] else ""
            print(f"    - {f['criterion']}{note}")
    if v["explanation"]:
        print(f"  grader: {v['explanation']}")


def main() -> int:
    ap = argparse.ArgumentParser(description="Read a grader verdict and recommend the next move.")
    ap.add_argument("--result", help="Path to a grader result JSON.")
    ap.add_argument("--json", action="store_true")
    ap.add_argument("--sample", action="store_true")
    args = ap.parse_args()

    if args.sample:
        sample = {
            "status": "needs_revision", "iteration": 4, "max_iterations": 5,
            "rubric_results": [
                {"criterion": "Every email labeled", "pass": True},
                {"criterion": "No invented facts", "pass": False, "note": "row 7 invented an SLA"},
                {"criterion": "Urgent precision", "pass": True},
            ],
            "explanation": "Close, but one reason wasn't grounded in the email text.",
        }
        _emit(read(sample), args.json)
        return 0

    if not args.result:
        print("Provide --result path.", file=sys.stderr)
        return 2
    result = json.loads(Path(args.result).read_text())
    _emit(read(result), args.json)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
```
