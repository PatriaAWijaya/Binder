---
name: agent-launcher-orchestrator
description: "Use when someone wants to build, launch, grade or schedule a Claude Managed Agent in their own Anthropic account ('build me an agent', 'run this nightly'). Reads the session goal, routes with goal_router.py and compiles the loop with loop_compiler.py."
context: fork
license: MIT
metadata:
  version: 2.11.2
  author: Alireza Rezvani
  tags: [claude-managed-agents, cma, agent, launch, orchestrator, session-goal, loop, workflow, cron, outcome, byok]
  compatible_tools: [claude-code, codex-cli, cursor, antigravity, opencode, gemini-cli]
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined further down as a section with the same name — read that section when the text says to read the file. Nothing was removed; only the file references were rewritten to point at the sections. To run a command that names an inlined file, save that section to the same relative path first.

Inlined files:
- `scripts/goal_router.py`
- `scripts/goal_state.py`
- `scripts/loop_compiler.py`

Save the scripts together in one folder before running them.

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.

- `README.md` — EXCLUDED: plugin README, not referenced by the skill text; not bundled.
- `hooks/hooks.json` — EXCLUDED: plugin/group hook harness (router manifest + shared router); BINDER has no Claude Code hook harness.
- `hooks/session_end.py` — EXCLUDED: plugin hook script, not referenced by the skill text; not bundled.
- `hooks/session_start.py` — EXCLUDED: plugin hook script, not referenced by the skill text; not bundled.

References to other skills (paths starting with `../` or naming another skill) are left as written; they resolve to that skill's own staged file in the catalog.


# agent-launcher — Domain Orchestrator

Every session starts with a **goal** — one sentence for one CMA. This orchestrator
reads that goal, routes to the right phase, and compiles the goal into a **loop or
a workflow**. Heavy intake stays in the forked context; the parent gets a digest.

Inspired by Anthropic's `launch-your-agent` reference skill (Apache-2.0). This is
an independent re-implementation; CMA semantics come from
[`../../references/cma-primitives.md`](../../references/cma-primitives.md).

## The through-line: the session goal

State lives at `./my-agent/goal.json` (the user's folder). Manage it with
the `scripts/goal_state.py` section below (init / set / status / advance) — it also backs the `/cs-goal`
command and the opt-in `SessionStart` hook. The goal's `phase` selects the lane;
the phase + recurrence selects the loop shape.

## Routing (deterministic)

Run the router, then act on its exit code:

```bash
python3 the `scripts/goal_router.py` section below --out-dir ./my-agent
# exit 0 ROUTE  -> fork to the named phase sub-skill
# exit 3 ASK    -> ask the one printed forcing question, then re-route
# exit 4 REFUSE -> goal too vague; get one sentence, then re-route
```

| Lane (phase) | Sub-skill | Loop/workflow |
|---|---|---|
| interview | `interview` | single-pass workflow |
| stage-launch | `stage-launch` | single-pass workflow |
| grade-iterate | `grade-iterate` | **bounded grade→iterate loop** |
| run-without-you | `run-without-you` | **recurring cron deployment loop** |
| wrap-up | `wrap-up` | — |

## Compile the loop

```bash
python3 the `scripts/loop_compiler.py` section below \
  --out-dir ./my-agent --max-iterations 5 --cron "0 9 * * *" --timezone Europe/Berlin --nest-outcome
```

the `scripts/loop_compiler.py` section below emits `plan.v1`: `single-pass`, `grade-iterate` (always with a
`max_iterations` cap 1..20), or `cron-loop` (optionally nesting a self-grading
outcome per firing). See [`../../references/loops-and-workflows.md`](../../references/loops-and-workflows.md).

## Pre-flight gates (hard refusals)

1. **No goal set.** If `goal.json` is missing, run
   the `scripts/goal_state.py` section below init --goal "..." first. The orchestrator does not guess a goal.
2. **Goal too vague.** Router exit 4 — get one sentence naming the one job before
   routing. Never route on under-3-word goals.
3. **Never make API calls.** Emit BYOK curl; the user runs it with their own
   `$ANTHROPIC_API_KEY`. No script in this plugin touches the network.
4. **Never print the key.** Launch scripts read the key from the environment.

## Hand-off contract

After routing, fork to the sub-skill with: the goal string, `agent_name`,
`out_dir` (`./my-agent`), and the compiled `plan.v1`. When the sub-skill returns,
the `scripts/goal_state.py` section below advance moves the phase and the parent gets a ≤100-word digest
(phase done, artifact paths, loop shape, one next step).

## Forcing-question library (walk one at a time; recommend + cite)

1. **"What one job should this agent do end-to-end?"** — *Recommend:* the single
   most repeated task. *Cite:* interview-to-config.md (six intake slots). Refuse to
   route a two-job goal; split into two `./my-agent-*/` folders.
2. **"What kicks it off — you ask it, an event, or a schedule?"** — *Recommend:*
   on-demand for v0, schedule as the Phase-4 upgrade. *Cite:* loops-and-workflows.md.
3. **"How would you grade a good run?"** — *Recommend:* 3–5 rubric lines grounded
   in the output. *Cite:* cma-primitives.md (outcomes; rubric required).
4. **"Is a real integration ready, or do we mock it in v0?"** — *Recommend:* mock
   with a schema-true custom tool; wire the MCP server as v1. *Cite:* interview-to-config.md.
5. **"Should run #10 be smarter than run #1?"** — *Recommend:* attach a memory
   store only if yes; else skip it. *Cite:* cma-primitives.md (memory limits + injection risk).

## Tools

- the `scripts/goal_state.py` section below — own `goal.json` (init/set/status/advance).
- the `scripts/goal_router.py` section below — goal → lane (exit 0 route / 3 ask / 4 refuse).
- the `scripts/loop_compiler.py` section below — goal+phase → `plan.v1` execution shape.

## scripts/goal_router.py (inlined — save as goal_router.py to run)

```python
#!/usr/bin/env python3
"""goal_router.py — deterministic router: session goal -> phase lane.

Reads the goal string (or ./my-agent/goal.json) and decides which phase skill
should run. Uses keyword scoring plus the recorded phase. Exit codes let the
orchestrator act without re-parsing prose:

  0  ROUTE  — a clear lane won; prints the lane and why.
  3  ASK    — ambiguous; prints the top candidates + one forcing question.
  4  REFUSE — goal is empty/too vague to route; prints what's missing.

Lanes: interview, stage-launch, grade-iterate, run-without-you, wrap-up.
Stdlib-only; no network calls.

Examples:
  goal_router.py --goal "grade my agent until the rubric passes"
  goal_router.py --out-dir ./my-agent --json
  goal_router.py --sample
"""
import argparse
import json
import sys
from pathlib import Path

LANES = ["interview", "stage-launch", "grade-iterate", "run-without-you", "wrap-up"]

# keyword -> lane weight
SIGNALS = {
    "interview": [
        ("what should", 2), ("scope", 2), ("plan", 2), ("requirements", 2), ("idea", 1),
        ("build sheet", 3), ("not sure what", 2), ("design the agent", 2), ("interview", 3),
    ],
    "stage-launch": [
        ("launch", 3), ("deploy it now", 2), ("stage", 2), ("payload", 3), ("create the agent", 2),
        ("first run", 2), ("kick it off", 2), ("environment", 1), ("api call", 2),
    ],
    "grade-iterate": [
        ("grade", 3), ("rubric", 3), ("iterate", 3), ("improve", 2), ("until it passes", 3),
        ("eval", 2), ("make it good", 2), ("success criteria", 2), ("outcome", 2), ("quality", 1),
    ],
    "run-without-you": [
        ("every morning", 3), ("every day", 3), ("weekly", 3), ("nightly", 3), ("schedule", 3),
        ("cron", 3), ("recurring", 3), ("without me", 2), ("run without you", 3), ("automate", 2),
        ("on a cadence", 2), ("at 9am", 2),
    ],
    "wrap-up": [
        ("wrap up", 3), ("close out", 3), ("recap", 2), ("what do i own", 2), ("summary", 1),
        ("done", 1), ("overview page", 2), ("hand off", 1),
    ],
}


def score(goal: str) -> dict:
    g = goal.lower()
    scores = {lane: 0 for lane in LANES}
    hits = {lane: [] for lane in LANES}
    for lane, kws in SIGNALS.items():
        for kw, w in kws:
            if kw in g:
                scores[lane] += w
                hits[lane].append(kw)
    return {"scores": scores, "hits": hits}


def load_goal(out_dir: Path):
    p = out_dir / "goal.json"
    if not p.exists():
        return None, None
    try:
        st = json.loads(p.read_text())
        return st.get("goal", ""), st.get("phase")
    except (json.JSONDecodeError, OSError):
        return None, None


def route(goal: str, recorded_phase):
    goal = (goal or "").strip()
    if len(goal.split()) < 3:
        return {
            "decision": "REFUSE",
            "exit": 4,
            "reason": "Goal is empty or under 3 words — too vague to route.",
            "need": "One sentence: what one job should the agent do end-to-end?",
        }
    sc = score(goal)
    scores = sc["scores"]
    ordered = sorted(scores.items(), key=lambda kv: kv[1], reverse=True)
    top_lane, top = ordered[0]
    runner_lane, runner = ordered[1]

    # If nothing scored, fall back to the recorded phase, else default to interview.
    if top == 0:
        lane = recorded_phase if recorded_phase in LANES else "interview"
        return {
            "decision": "ROUTE", "exit": 0, "lane": lane,
            "reason": f"No lane keywords matched; using recorded phase '{recorded_phase}' (default interview).",
            "scores": scores,
        }

    clear = top >= 3 and (runner == 0 or top >= 2 * runner)
    if clear:
        return {
            "decision": "ROUTE", "exit": 0, "lane": top_lane,
            "reason": f"'{top_lane}' won ({top} vs {runner}) on: {', '.join(sc['hits'][top_lane])}.",
            "scores": scores,
        }
    return {
        "decision": "ASK", "exit": 3,
        "candidates": [top_lane, runner_lane],
        "reason": f"Ambiguous: {top_lane} ({top}) vs {runner_lane} ({runner}).",
        "question": f"Is this about {top_lane.replace('-', ' ')} or {runner_lane.replace('-', ' ')}?",
        "scores": scores,
    }


def _emit(result: dict, as_json: bool):
    if as_json:
        print(json.dumps(result, indent=2))
        return
    d = result["decision"]
    print(f"{d}: {result['reason']}")
    if d == "ROUTE":
        print(f"  -> lane: {result['lane']}")
    elif d == "ASK":
        print(f"  candidates: {', '.join(result['candidates'])}")
        print(f"  ask: {result['question']}")
    elif d == "REFUSE":
        print(f"  need: {result['need']}")


def main() -> int:
    ap = argparse.ArgumentParser(description="Route a session goal to a phase lane (exit 0=route, 3=ask, 4=refuse).")
    ap.add_argument("--goal", default=None, help="Goal string. If omitted, read from goal.json.")
    ap.add_argument("--out-dir", default="./my-agent", help="Folder holding goal.json.")
    ap.add_argument("--json", action="store_true")
    ap.add_argument("--sample", action="store_true", help="Run a deterministic demo and exit.")
    args = ap.parse_args()

    if args.sample:
        results = []
        for g in [
            "grade my agent until the rubric passes",
            "run the report every morning at 9am",
            "I have an idea but not sure what to build",
            "launch it now with the payloads",
            "make it better",  # ambiguous-ish
            "go",  # refuse
        ]:
            r = route(g, None)
            if args.json:
                results.append({"goal": g, **r})
                continue
            print(f"[{r['decision']:6}] {g!r} -> {r.get('lane') or r.get('candidates') or r.get('need')}")
        if args.json:
            print(json.dumps(results, indent=2))
        return 0

    goal = args.goal
    recorded_phase = None
    if goal is None:
        goal, recorded_phase = load_goal(Path(args.out_dir))
        if goal is None:
            print("No --goal given and no goal.json found.", file=sys.stderr)
            return 4
    result = route(goal, recorded_phase)
    _emit(result, args.json)
    return result["exit"]


if __name__ == "__main__":
    raise SystemExit(main())
```

## scripts/goal_state.py (inlined — save as goal_state.py to run)

```python
#!/usr/bin/env python3
"""goal_state.py — read/write/advance the per-session goal file (./my-agent/goal.json).

The goal is the through-line of a CMA launch that spans multiple sessions. This
tool owns goal.json: init a new goal, set fields, print status, or advance to the
next phase. Stdlib-only; no network calls.

Phases (in order): interview -> stage-launch -> grade-iterate -> run-without-you
-> wrap-up -> done.

Examples:
  goal_state.py init --goal "Triage my inbox every morning" --agent-name inbox-triage
  goal_state.py set --phase grade-iterate --note "v0 = triage only"
  goal_state.py status --json
  goal_state.py advance
  goal_state.py --sample
"""
import argparse
import datetime as dt
import json
import sys
from pathlib import Path

PHASES = ["interview", "stage-launch", "grade-iterate", "run-without-you", "wrap-up", "done"]
DEFAULT_DIR = Path("./my-agent")
FILENAME = "goal.json"


def _now() -> str:
    return dt.datetime.now(dt.timezone.utc).replace(microsecond=0).isoformat()


def _path(out_dir: Path) -> Path:
    return out_dir / FILENAME


def _load(out_dir: Path) -> dict:
    p = _path(out_dir)
    if not p.exists():
        return {}
    try:
        return json.loads(p.read_text())
    except (json.JSONDecodeError, OSError):
        return {}


def _save(out_dir: Path, state: dict) -> Path:
    out_dir.mkdir(parents=True, exist_ok=True)
    state["updated_at"] = _now()
    p = _path(out_dir)
    p.write_text(json.dumps(state, indent=2) + "\n")
    return p


def _new_state(goal: str, agent_name: str) -> dict:
    return {
        "goal": goal,
        "agent_name": agent_name,
        "phase": "interview",
        "phases_done": [],
        "loop": None,
        "artifacts": {},
        "notes": "",
        "updated_at": _now(),
    }


def cmd_init(args) -> int:
    out_dir = Path(args.out_dir)
    if _path(out_dir).exists() and not args.force:
        print(f"goal.json already exists at {_path(out_dir)} (use --force to overwrite)", file=sys.stderr)
        return 1
    state = _new_state(args.goal, args.agent_name or _slug(args.goal))
    p = _save(out_dir, state)
    _emit(state, args.json, f"Initialized goal at {p}")
    return 0


def cmd_set(args) -> int:
    out_dir = Path(args.out_dir)
    state = _load(out_dir)
    if not state:
        print("No goal.json found. Run `init` first.", file=sys.stderr)
        return 1
    if args.goal is not None:
        state["goal"] = args.goal
    if args.agent_name is not None:
        state["agent_name"] = args.agent_name
    if args.phase is not None:
        if args.phase not in PHASES:
            print(f"Unknown phase '{args.phase}'. One of: {', '.join(PHASES)}", file=sys.stderr)
            return 2
        state["phase"] = args.phase
    if args.note is not None:
        state["notes"] = args.note
    if args.artifact:
        state.setdefault("artifacts", {})
        for kv in args.artifact:
            if "=" not in kv:
                print(f"--artifact expects key=value, got '{kv}'", file=sys.stderr)
                return 2
            k, v = kv.split("=", 1)
            state["artifacts"][k] = v
    p = _save(out_dir, state)
    _emit(state, args.json, f"Updated {p}")
    return 0


def cmd_status(args) -> int:
    state = _load(Path(args.out_dir))
    if not state:
        print("No goal set. Run `goal_state.py init --goal \"...\"`.", file=sys.stderr)
        return 1
    _emit(state, args.json, None)
    return 0


def cmd_advance(args) -> int:
    out_dir = Path(args.out_dir)
    state = _load(out_dir)
    if not state:
        print("No goal.json found. Run `init` first.", file=sys.stderr)
        return 1
    cur = state.get("phase", "interview")
    if cur == "done":
        _emit(state, args.json, "Already at 'done'.")
        return 0
    idx = PHASES.index(cur) if cur in PHASES else 0
    state.setdefault("phases_done", [])
    if cur not in state["phases_done"] and cur != "done":
        state["phases_done"].append(cur)
    state["phase"] = PHASES[min(idx + 1, len(PHASES) - 1)]
    p = _save(out_dir, state)
    _emit(state, args.json, f"Advanced {cur} -> {state['phase']} ({p})")
    return 0


def _slug(text: str) -> str:
    s = "".join(c.lower() if c.isalnum() else "-" for c in text).strip("-")
    while "--" in s:
        s = s.replace("--", "-")
    return (s[:40] or "agent").strip("-")


def _emit(state: dict, as_json: bool, msg) -> None:
    if as_json:
        print(json.dumps(state, indent=2))
        return
    if msg:
        print(msg)
    print(f"  goal:        {state.get('goal','')}")
    print(f"  agent_name:  {state.get('agent_name','')}")
    print(f"  phase:       {state.get('phase','')}")
    done = state.get("phases_done") or []
    print(f"  phases_done: {', '.join(done) if done else '(none)'}")
    loop = state.get("loop")
    if loop:
        print(f"  loop:        {loop.get('shape','?')} (max_iterations={loop.get('max_iterations','-')})")
    if state.get("notes"):
        print(f"  notes:       {state['notes']}")


def _sample() -> int:
    import tempfile
    d = Path(tempfile.mkdtemp(prefix="al-goal-"))
    st = _new_state("Triage my support inbox every morning", "support-triage")
    _save(d, st)
    print("SAMPLE: initialized goal, then advanced twice")
    s = _load(d)
    _emit(s, False, None)
    # advance twice
    for _ in range(2):
        cur = s["phase"]
        s.setdefault("phases_done", [])
        if cur not in s["phases_done"]:
            s["phases_done"].append(cur)
        s["phase"] = PHASES[min(PHASES.index(cur) + 1, len(PHASES) - 1)]
    _save(d, s)
    print("\nafter two advances:")
    _emit(s, False, None)
    return 0


def main() -> int:
    ap = argparse.ArgumentParser(description="Read/write/advance the per-session CMA launch goal (./my-agent/goal.json).")
    ap.add_argument("--sample", action="store_true", help="Run a deterministic demo and exit.")
    sub = ap.add_subparsers(dest="cmd")

    common = argparse.ArgumentParser(add_help=False)
    common.add_argument("--out-dir", default=str(DEFAULT_DIR), help="Folder holding goal.json (default ./my-agent).")
    common.add_argument("--json", action="store_true", help="Emit the full state as JSON.")

    p_init = sub.add_parser("init", parents=[common], help="Create a new goal.json.")
    p_init.add_argument("--goal", required=True, help="One-sentence job the agent does.")
    p_init.add_argument("--agent-name", default=None, help="Short name (default: slug of the goal).")
    p_init.add_argument("--force", action="store_true", help="Overwrite an existing goal.json.")
    p_init.set_defaults(func=cmd_init)

    p_set = sub.add_parser("set", parents=[common], help="Update goal fields.")
    p_set.add_argument("--goal", default=None)
    p_set.add_argument("--agent-name", default=None)
    p_set.add_argument("--phase", default=None, help=f"One of: {', '.join(PHASES)}")
    p_set.add_argument("--note", default=None)
    p_set.add_argument("--artifact", action="append", help="key=value artifact path (repeatable).")
    p_set.set_defaults(func=cmd_set)

    p_status = sub.add_parser("status", parents=[common], help="Print the current goal + phase.")
    p_status.set_defaults(func=cmd_status)

    p_adv = sub.add_parser("advance", parents=[common], help="Move to the next phase.")
    p_adv.set_defaults(func=cmd_advance)

    args = ap.parse_args()
    if args.sample:
        return _sample()
    if not getattr(args, "cmd", None):
        ap.print_help()
        return 0
    return args.func(args)


if __name__ == "__main__":
    raise SystemExit(main())
```

## scripts/loop_compiler.py (inlined — save as loop_compiler.py to run)

```python
#!/usr/bin/env python3
"""loop_compiler.py — compile a goal + phase into an execution shape (plan.v1).

Turns "what are we doing and where are we" into exactly one of three shapes:

  single-pass  — interview -> plan -> stage -> launch (Phases 1-2)
  grade-iterate — CMA user.define_outcome self-grading, BOUNDED by max_iterations
  cron-loop    — recurring scheduled deployment ("run without you")

A grade-iterate loop is NEVER emitted without a max_iterations cap (1..20). A
cron-loop may nest an outcome so each firing self-grades. Stdlib-only.

Examples:
  loop_compiler.py --phase grade-iterate --max-iterations 5
  loop_compiler.py --phase run-without-you --cron "0 9 * * *" --timezone Europe/Berlin --nest-outcome
  loop_compiler.py --out-dir ./my-agent          # read phase from goal.json
  loop_compiler.py --sample
"""
import argparse
import json
import sys
from pathlib import Path

MAX_ITER_CEILING = 20
MAX_ITER_DEFAULT = 3

PHASE_TO_SHAPE = {
    "interview": "single-pass",
    "stage-launch": "single-pass",
    "grade-iterate": "grade-iterate",
    "run-without-you": "cron-loop",
    "wrap-up": "single-pass",
    "done": "single-pass",
}

SINGLE_PASS_STEPS = ["interview", "plan", "validate", "stage", "launch"]


def clamp_iters(n) -> int:
    try:
        n = int(n)
    except (TypeError, ValueError):
        n = MAX_ITER_DEFAULT
    return max(1, min(MAX_ITER_CEILING, n))


def compile_plan(phase, max_iterations, cron, timezone, event, nest_outcome):
    shape = PHASE_TO_SHAPE.get(phase, "single-pass")

    # run-without-you can be recurring (cron), event-driven, or on-demand.
    if phase == "run-without-you":
        if cron:
            shape = "cron-loop"
        elif event:
            shape = "event-driven"
        else:
            shape = "on-demand"

    plan = {"plan_version": "plan.v1", "phase": phase, "shape": shape}

    if shape == "single-pass":
        plan["terminal_state"] = "a live session produced its first output"
        plan["steps"] = SINGLE_PASS_STEPS
        plan["repeats"] = False
    elif shape == "grade-iterate":
        cap = clamp_iters(max_iterations)
        plan["repeats"] = True
        plan["bounded"] = True
        plan["max_iterations"] = cap
        plan["mechanism"] = "user.define_outcome (isolated grader) -> verdict -> next attempt"
        plan["terminal_states"] = ["satisfied", "max_iterations_reached", "failed", "interrupted"]
        plan["loop_invariant"] = "each iteration moves >=1 rubric line fail->pass or the run halts"
        plan["next_moves"] = ["sharpen prompt/tools", "re-run as-is", "promote to schedule"]
    elif shape == "cron-loop":
        plan["repeats"] = True
        plan["bounded"] = False
        plan["mechanism"] = "POST /v1/deployments schedule.cron -> a session per firing (drun_)"
        plan["schedule"] = {"expression": cron, "timezone": timezone or "UTC"}
        plan["safety"] = ["always_ask MCP", "limited networking", "read_only memory where possible",
                          "max_iterations per firing", "workspace spend limit", "test with manual run first"]
        plan["terminal_state"] = "none by design; runs until paused/archived"
        if nest_outcome:
            plan["nested_outcome"] = {"bounded": True, "max_iterations": clamp_iters(max_iterations),
                                      "note": "each firing self-grades before finishing"}
    elif shape == "event-driven":
        plan["repeats"] = True
        plan["bounded"] = False
        plan["mechanism"] = "documented curl to send user.message on your event (not scheduled)"
        plan["event"] = event
    elif shape == "on-demand":
        plan["repeats"] = False
        plan["mechanism"] = "no deployment; send user.message when you ask"

    # warnings
    warnings = []
    if shape == "cron-loop" and not cron:
        warnings.append("cron-loop selected but no --cron expression given; schedule is a placeholder")
    if shape == "grade-iterate" and max_iterations and int_or_none(max_iterations) and int(max_iterations) > MAX_ITER_CEILING:
        warnings.append(f"max_iterations clamped to {MAX_ITER_CEILING} (CMA ceiling)")
    plan["warnings"] = warnings
    return plan


def int_or_none(v):
    try:
        int(v)
        return True
    except (TypeError, ValueError):
        return False


def load_phase(out_dir: Path):
    p = out_dir / "goal.json"
    if not p.exists():
        return None
    try:
        return json.loads(p.read_text()).get("phase")
    except (json.JSONDecodeError, OSError):
        return None


def _emit(plan: dict, as_json: bool):
    if as_json:
        print(json.dumps(plan, indent=2))
        return
    print(f"shape: {plan['shape']}  (phase={plan['phase']})")
    if plan.get("bounded") is True:
        print(f"  bounded loop, max_iterations={plan.get('max_iterations')}")
    if plan.get("bounded") is False:
        print("  unbounded (safety rails required)")
    if "schedule" in plan:
        print(f"  schedule: {plan['schedule']['expression']} [{plan['schedule']['timezone']}]")
    if "nested_outcome" in plan:
        print(f"  nested outcome: each firing self-grades (max_iterations={plan['nested_outcome']['max_iterations']})")
    if plan.get("steps"):
        print(f"  steps: {' -> '.join(plan['steps'])}")
    print(f"  mechanism: {plan.get('mechanism','-')}")
    for w in plan.get("warnings", []):
        print(f"  WARN: {w}")


def main() -> int:
    ap = argparse.ArgumentParser(description="Compile a goal+phase into an execution shape (single-pass / grade-iterate / cron-loop).")
    ap.add_argument("--phase", default=None, help="One of interview, stage-launch, grade-iterate, run-without-you, wrap-up.")
    ap.add_argument("--out-dir", default="./my-agent", help="Read phase from goal.json when --phase omitted.")
    ap.add_argument("--max-iterations", default=MAX_ITER_DEFAULT, help="Grade-loop cap (clamped 1..20).")
    ap.add_argument("--cron", default=None, help="5-field POSIX cron expression (run-without-you).")
    ap.add_argument("--timezone", default=None, help="IANA timezone for the schedule.")
    ap.add_argument("--event", default=None, help="Event description for an event-driven trigger.")
    ap.add_argument("--nest-outcome", action="store_true", help="Nest a self-grading outcome inside each cron firing.")
    ap.add_argument("--json", action="store_true")
    ap.add_argument("--sample", action="store_true", help="Run a deterministic demo and exit.")
    args = ap.parse_args()

    if args.sample:
        results = []
        for kw in [
            dict(phase="interview"),
            dict(phase="grade-iterate", max_iterations=99),
            dict(phase="run-without-you", cron="0 9 * * *", timezone="Europe/Berlin", nest_outcome=True),
            dict(phase="run-without-you"),
        ]:
            plan = compile_plan(kw.get("phase"), kw.get("max_iterations", 3), kw.get("cron"),
                                kw.get("timezone"), kw.get("event"), kw.get("nest_outcome", False))
            if args.json:
                results.append({"input": kw, "plan": plan})
                continue
            print(f"--- {kw} ---")
            _emit(plan, False)
        if args.json:
            print(json.dumps(results, indent=2))
        return 0

    phase = args.phase or load_phase(Path(args.out_dir))
    if not phase:
        print("No --phase given and no goal.json phase found.", file=sys.stderr)
        return 2
    plan = compile_plan(phase, args.max_iterations, args.cron, args.timezone, args.event, args.nest_outcome)
    _emit(plan, args.json)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
```
