---
name: run-without-you
description: "Use when a graded managed agent should run on a schedule, on an event trigger or on demand ('run it every morning'). Validates cron with cron_validator.py and builds the deployment with deployment_builder.py."
license: MIT
metadata:
  version: 2.11.2
  author: Alireza Rezvani
  tags: [cma, deployment, cron, schedule, recurring, run-without-you, next-directions, dst]
  compatible_tools: [claude-code, codex-cli, cursor, antigravity, opencode, gemini-cli]
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined further down as a section with the same name — read that section when the text says to read the file. Nothing was removed; only the file references were rewritten to point at the sections. To run a command that names an inlined file, save that section to the same relative path first.

Inlined files:
- `scripts/cron_validator.py`
- `scripts/deployment_builder.py`
- `scripts/next_directions_writer.py`

Save the scripts together in one folder before running them: `deployment_builder.py` imports `cron_validator.py`.

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.

- `README.md` — EXCLUDED: plugin README.md — not referenced by the skill text; not bundled.


# Phase 4 — Run Without You (the recurring loop)

A **scheduled deployment** fires a fresh session on a cron cadence — the agent
runs without you. Each firing can carry its own outcome, nesting the bounded
grade→iterate loop inside every recurring run.

See [`../../references/loops-and-workflows.md`](../../references/loops-and-workflows.md).

## Choose the trigger

| Answer | Shape | Tool |
|---|---|---|
| "every morning / weekly / nightly" | recurring cron deployment | the `scripts/deployment_builder.py` section below + the `scripts/cron_validator.py` section below |
| "when X happens" | event-driven curl (documented, not scheduled) | the `scripts/deployment_builder.py` section below (message only) |
| "only when I ask" | on-demand (no deployment) | none — just re-send a `user.message` |

## Workflow (recurring)

1. **Validate the schedule.**
   ```bash
   python3 the `scripts/cron_validator.py` section below --cron "0 9 * * *" --timezone Europe/Berlin
   ```
   Invalid cron/timezone → exit 1. Read the **DST note**: wall-clock semantics mean
   spring-forward times are skipped and fall-back times fire twice — avoid
   02:00–03:00 in DST zones if exactly-once matters.
2. **Build the deployment payload.**
   ```bash
   python3 the `scripts/deployment_builder.py` section below \
     --sheet ./my-agent/build-sheet.json --agent-id agent_123 --env-id env_456 \
     --nest-outcome --out ./my-agent/payloads/deployment.json
   ```
   `--nest-outcome` includes the rubric so **each firing self-grades**. The tool
   prints the BYOK curl to create it and to **test it once** with the manual `run`
   endpoint before trusting the schedule.
3. **Test before you trust.** Fire one manual `run`, read the verdict, only then
   leave the cron in place. Pin the agent version in the deployment once it passes.
4. **Finalize the roadmap.**
   ```bash
   python3 the `scripts/next_directions_writer.py` section below \
     --sheet ./my-agent/build-sheet.json --loop-shape cron-loop --last-verdict satisfied --out-dir ./my-agent
   ```
5. **Advance + hand to wrap-up.** `goal_state.py set --phase wrap-up`, then invoke
   the `wrap-up` skill.

## Hard rules

- **Test with a manual `run` first.** Never commit a schedule you haven't fired once.
- **Safety rails on by default.** `always_ask` MCP, `limited` networking where you
  can, `read_only` untrusted memory, `max_iterations` per firing, workspace spend
  limit. There is no spend cap inside CMA.
- **DST is wall-clock.** Surface the note; pick safe times.
- **≤1,000 deployments/org.**

## Forcing-question library (recommend + cite)

1. "Cadence, event, or on-request?" *Recommend:* on-request v0 → cadence once graded.
   *Cite:* loops-and-workflows.md.
2. "Should each firing self-grade?" *Recommend:* yes — nest the outcome. *Cite:*
   loops-and-workflows.md (nesting rule).
3. "Which timezone, and is the time DST-safe?" *Recommend:* avoid 02:00–03:00 in
   DST zones. *Cite:* cma-primitives.md (wall-clock DST).
4. "Did you fire one manual run first?" *Recommend:* always. *Cite:* this SKILL.

## Tools

- the `scripts/deployment_builder.py` section below — POST /v1/deployments payload (+ test-run curl).
- the `scripts/cron_validator.py` section below — 5-field cron + IANA tz + DST note.
- the `scripts/next_directions_writer.py` section below — write/refresh NEXT-DIRECTIONS.md.

## scripts/cron_validator.py (inlined — save as cron_validator.py to run)

```python
#!/usr/bin/env python3
"""cron_validator.py — validate a 5-field POSIX cron expression + IANA timezone.

CMA scheduled deployments use standard 5-field POSIX cron (minute granularity)
with an IANA timezone and wall-clock DST semantics. This validates the shape and
ranges, resolves the timezone against the local zoneinfo database when available,
and prints the DST behavior note. Exit 0 valid, 1 invalid. Stdlib-only.

Fields: minute(0-59) hour(0-23) day-of-month(1-31) month(1-12) day-of-week(0-6).
Each supports *, a-b ranges, a,b,c lists, and */step.

Examples:
  cron_validator.py --cron "0 9 * * *" --timezone Europe/Berlin
  cron_validator.py --cron "*/15 0-6 * * 1-5" --timezone America/New_York
  cron_validator.py --sample
"""
import argparse
import json
import sys

RANGES = [(0, 59), (0, 23), (1, 31), (1, 12), (0, 6)]
NAMES = ["minute", "hour", "day-of-month", "month", "day-of-week"]


def _valid_field(field: str, lo: int, hi: int):
    for part in field.split(","):
        if part == "*":
            continue
        step_base, _, step = part.partition("/")
        if step:
            if not step.isdigit() or int(step) < 1:
                return False, f"bad step '{part}'"
        if step_base == "*" or step_base == "":
            continue
        if "-" in step_base:
            a, _, b = step_base.partition("-")
            if not (a.isdigit() and b.isdigit()):
                return False, f"bad range '{part}'"
            a, b = int(a), int(b)
            if a < lo or b > hi or a > b:
                return False, f"range '{part}' outside {lo}-{hi}"
        else:
            if not step_base.isdigit():
                return False, f"non-numeric '{part}'"
            v = int(step_base)
            if v < lo or v > hi:
                return False, f"value {v} outside {lo}-{hi}"
    return True, None


def validate_cron(expr: str):
    fields = expr.split()
    if len(fields) != 5:
        return False, [f"expected 5 fields, got {len(fields)}: {expr!r}"]
    errors = []
    for field, (lo, hi), name in zip(fields, RANGES, NAMES):
        ok, err = _valid_field(field, lo, hi)
        if not ok:
            errors.append(f"{name}: {err}")
    return (not errors), errors


def validate_tz(tz: str):
    if not tz:
        return False, "no timezone given (IANA id required, e.g. Europe/Berlin)"
    try:
        from zoneinfo import ZoneInfo, ZoneInfoNotFoundError
        try:
            ZoneInfo(tz)
            return True, None
        except ZoneInfoNotFoundError:
            return False, f"IANA timezone '{tz}' not found in the zoneinfo database"
    except ImportError:
        # zoneinfo unavailable; do a light sanity check.
        if "/" in tz or tz in ("UTC",):
            return True, "zoneinfo unavailable; shape looks like an IANA id (not verified)"
        return False, f"'{tz}' does not look like an IANA id and zoneinfo is unavailable"


DST_NOTE = ("Wall-clock DST: the expression fires at literal local time. On "
            "spring-forward, a nonexistent local time is skipped; on fall-back, a "
            "repeated local time fires twice. Avoid scheduling 02:00-03:00 in "
            "DST-observing zones if exactly-once matters.")


def main() -> int:
    ap = argparse.ArgumentParser(description="Validate a 5-field POSIX cron + IANA timezone for a CMA deployment.")
    ap.add_argument("--cron", help="5-field cron expression.")
    ap.add_argument("--timezone", default="UTC")
    ap.add_argument("--json", action="store_true")
    ap.add_argument("--sample", action="store_true")
    args = ap.parse_args()

    if args.sample:
        results = []
        for expr, tz in [("0 9 * * *", "Europe/Berlin"), ("*/15 0-6 * * 1-5", "America/New_York"),
                         ("0 25 * * *", "UTC"), ("0 9 * *", "Mars/Olympus")]:
            ok, errs = validate_cron(expr)
            tzok, tznote = validate_tz(tz)
            if args.json:
                results.append({"cron": expr, "cron_valid": ok, "cron_errors": errs,
                                "timezone": tz, "timezone_valid": tzok, "timezone_note": tznote})
                continue
            print(f"[{'OK ' if ok and tzok else 'BAD'}] {expr!r} @ {tz}: "
                  f"{'valid' if ok else errs}; tz {'valid' if tzok else tznote}")
        if args.json:
            print(json.dumps({"samples": results, "dst_note": DST_NOTE}, indent=2))
            return 0
        print(f"\n{DST_NOTE}")
        return 0

    if not args.cron:
        print("Provide --cron.", file=sys.stderr)
        return 2
    ok, errs = validate_cron(args.cron)
    tzok, tznote = validate_tz(args.timezone)
    result = {"cron": args.cron, "cron_valid": ok, "cron_errors": errs,
              "timezone": args.timezone, "timezone_valid": tzok, "timezone_note": tznote,
              "dst_note": DST_NOTE}
    if args.json:
        print(json.dumps(result, indent=2))
    else:
        print(f"cron:     {'VALID' if ok else 'INVALID'} — {args.cron}")
        for e in errs:
            print(f"  - {e}")
        print(f"timezone: {'VALID' if tzok else 'INVALID'} — {args.timezone}")
        if tznote:
            print(f"  {tznote}")
        print(f"DST: {DST_NOTE}")
    return 0 if (ok and tzok) else 1


if __name__ == "__main__":
    raise SystemExit(main())
```

## scripts/deployment_builder.py (inlined — save as deployment_builder.py to run)

```python
#!/usr/bin/env python3
"""deployment_builder.py — build a POST /v1/deployments payload (the recurring loop).

A scheduled deployment fires a fresh session on a POSIX-cron cadence ("run without
you"). initial_events MUST include a user.message; it MAY also carry a
user.define_outcome so each firing self-grades (the nested loop). Emits the
deployment payload + a BYOK curl snippet to create it and to test it once via the
manual `run` endpoint. Stdlib-only; no network calls and no key handling.

Examples:
  deployment_builder.py --sheet ./my-agent/build-sheet.json --nest-outcome --out ./my-agent/payloads/deployment.json
  deployment_builder.py --name nightly --agent-id agent_123 --env-id env_456 \
     --message "Run the audit" --cron "0 2 * * *" --timezone UTC
  deployment_builder.py --sample
"""
import argparse
import json
import sys
from pathlib import Path

# reuse cron validation from the sibling tool
sys.path.insert(0, str(Path(__file__).resolve().parent))
try:
    import cron_validator  # type: ignore
except ImportError:
    cron_validator = None


def build(name, agent_ref, env_id, message, cron, timezone, outcome):
    initial_events = [{"type": "user.message", "content": message}]
    if outcome:
        initial_events.append(outcome if outcome.get("type") == "user.define_outcome"
                              else {"type": "user.define_outcome", **outcome})
    payload = {
        "name": name,
        "agent": agent_ref,
        "environment_id": env_id,
        "initial_events": initial_events,
        "schedule": {"type": "cron", "expression": cron, "timezone": timezone or "UTC"},
    }
    return payload


def curl_snippet(name):
    return (
        "# Create the deployment (reads $ANTHROPIC_API_KEY from your env; never paste the key):\n"
        "curl -sS -X POST \"$ANTHROPIC_BASE_URL/v1/deployments\" \\\n"
        "  -H \"x-api-key: $ANTHROPIC_API_KEY\" -H \"anthropic-version: 2023-06-01\" \\\n"
        "  -H \"anthropic-beta: managed-agents-2026-04-01\" -H \"content-type: application/json\" \\\n"
        f"  -d @./my-agent/payloads/deployment.json\n"
        "# Test it ONCE before trusting the schedule (manual run):\n"
        "curl -sS -X POST \"$ANTHROPIC_BASE_URL/v1/deployments/$DEPL_ID/run\" \\\n"
        "  -H \"x-api-key: $ANTHROPIC_API_KEY\" -H \"anthropic-version: 2023-06-01\" \\\n"
        "  -H \"anthropic-beta: managed-agents-2026-04-01\"\n"
    )


def main() -> int:
    ap = argparse.ArgumentParser(description="Build a POST /v1/deployments payload (recurring cron loop).")
    ap.add_argument("--sheet", help="build-sheet.json (reads agent_name, goal, outcome, deployment.schedule).")
    ap.add_argument("--name")
    ap.add_argument("--agent-id", help="agent_... id (or use --agent-version to pin).")
    ap.add_argument("--agent-version", type=int, default=None)
    ap.add_argument("--env-id")
    ap.add_argument("--message")
    ap.add_argument("--cron")
    ap.add_argument("--timezone", default="UTC")
    ap.add_argument("--nest-outcome", action="store_true", help="Include the outcome so each firing self-grades.")
    ap.add_argument("--out")
    ap.add_argument("--json", action="store_true")
    ap.add_argument("--sample", action="store_true")
    args = ap.parse_args()

    if args.sample:
        sheet = json.loads((Path(__file__).resolve().parents[3] / "assets" / "example-build-sheet.json").read_text())
        oc = sheet["primitives"].get("outcome")
        sched = sheet["primitives"].get("deployment", {}).get("schedule", {})
        payload = build(sheet["agent_name"] + "-nightly",
                        {"type": "agent", "id": "agent_EXAMPLE"}, "env_EXAMPLE",
                        sheet["goal"], sched.get("expression", "0 9 * * *"),
                        sched.get("timezone", "UTC"),
                        {"type": "user.define_outcome", **oc} if oc else None)
        print(json.dumps(payload, indent=2))
        print("\n" + curl_snippet(payload["name"]), file=sys.stderr)
        return 0

    name = args.name
    message = args.message
    cron = args.cron
    timezone = args.timezone
    outcome = None
    agent_ref = None

    if args.sheet:
        sheet = json.loads(Path(args.sheet).read_text())
        name = name or (sheet.get("agent_name", "agent") + "-scheduled")
        message = message or sheet.get("goal", "Run the task.")
        sched = sheet.get("primitives", {}).get("deployment", {}).get("schedule", {})
        cron = cron or sched.get("expression")
        timezone = timezone if args.timezone != "UTC" else sched.get("timezone", "UTC")
        if args.nest_outcome and sheet.get("primitives", {}).get("outcome"):
            oc = sheet["primitives"]["outcome"]
            outcome = {"type": "user.define_outcome", **oc}

    if args.agent_id:
        agent_ref = {"type": "agent", "id": args.agent_id}
        if args.agent_version is not None:
            agent_ref["version"] = args.agent_version
    elif agent_ref is None:
        agent_ref = {"type": "agent", "id": "${AGENT_ID}"}

    if not (name and message and cron):
        print("Need at least --name/--message/--cron (or a --sheet supplying them).", file=sys.stderr)
        return 2

    # validate cron before emitting
    if cron_validator:
        ok, errs = cron_validator.validate_cron(cron)
        tzok, _ = cron_validator.validate_tz(timezone)
        if not ok:
            print(f"ERROR: invalid cron {cron!r}: {errs}", file=sys.stderr)
            return 1
        if not tzok:
            print(f"WARN: timezone {timezone!r} may be invalid.", file=sys.stderr)

    payload = build(name, agent_ref, args.env_id or "${ENV_ID}", message, cron, timezone, outcome)
    text = json.dumps(payload, indent=2)
    if args.out:
        Path(args.out).parent.mkdir(parents=True, exist_ok=True)
        Path(args.out).write_text(text + "\n")
        print(f"Wrote {args.out}")
        print("\n" + curl_snippet(name), file=sys.stderr)
    if args.json or not args.out:
        print(text)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
```

## scripts/next_directions_writer.py (inlined — save as next_directions_writer.py to run)

```python
#!/usr/bin/env python3
"""next_directions_writer.py — write/refresh ./my-agent/NEXT-DIRECTIONS.md.

Renders the versioned roadmap from a build sheet's deferrals + the current goal
state: v0 (live) plus a table of deferred upgrades (version/item/reason/mechanism)
and the suggested next 1-2 moves. Uses the assets/NEXT-DIRECTIONS.template.md
shape. Stdlib-only; no network calls.

Examples:
  next_directions_writer.py --sheet ./my-agent/build-sheet.json --out-dir ./my-agent
  next_directions_writer.py --sample
"""
import argparse
import datetime as dt
import json
import sys
from pathlib import Path


def _now():
    return dt.datetime.now(dt.timezone.utc).replace(microsecond=0).isoformat()


def render(sheet, loop_shape, last_verdict):
    goal = sheet.get("goal", "")
    name = sheet.get("agent_name", "agent")
    prim = sheet.get("primitives", {})
    live = []
    if prim.get("agent", {}).get("model"):
        live.append(f"agent[{prim['agent']['model']}]")
    live.append(f"env[{prim.get('environment', {}).get('type', 'cloud')}]")
    if prim.get("outcome"):
        live.append("outcome[rubric]")
    if prim.get("session", {}).get("memory_stores"):
        live.append(f"memory[{len(prim['session']['memory_stores'])}]")
    if prim.get("deployment"):
        live.append("deployment[cron]")

    deferrals = sheet.get("deferrals", []) or []
    if deferrals:
        rows = "\n".join(
            f"| {d.get('version','v?')} | {d.get('item','')} | {d.get('reason','')} | {d.get('mechanism','')} |"
            for d in deferrals
        )
    else:
        rows = "| — | (none recorded) | | |"

    next_moves = _next_moves(deferrals, prim)

    tmpl_path = Path(__file__).resolve().parents[3] / "assets" / "NEXT-DIRECTIONS.template.md"
    tmpl = tmpl_path.read_text()
    return tmpl.format(
        agent_name=name,
        goal=goal,
        loop_shape=loop_shape or sheet.get("loop_hint", "single-pass"),
        live_primitives=", ".join(live),
        last_verdict=last_verdict or "(not graded yet)",
        deferral_rows=rows,
        next_moves=next_moves,
        updated_at=_now(),
    )


def _next_moves(deferrals, prim):
    moves = []
    v1s = [d for d in deferrals if d.get("version") == "v1"]
    if v1s:
        moves.append(f"1. Ship {v1s[0].get('item')} — {v1s[0].get('mechanism')}")
    if not prim.get("deployment"):
        moves.append(f"{len(moves)+1}. Promote to a scheduled deployment once a version passes the rubric.")
    elif prim.get("environment", {}).get("networking") == "unrestricted":
        moves.append(f"{len(moves)+1}. Harden networking to 'limited' with an allowed_hosts list.")
    if not moves:
        moves.append("1. Monitor the first few scheduled runs; tighten the rubric if verdicts drift.")
    return "\n".join(moves)


def main() -> int:
    ap = argparse.ArgumentParser(description="Write/refresh NEXT-DIRECTIONS.md from a build sheet.")
    ap.add_argument("--sheet", help="build-sheet.json.")
    ap.add_argument("--out-dir", default="./my-agent")
    ap.add_argument("--loop-shape", default=None)
    ap.add_argument("--last-verdict", default=None)
    ap.add_argument("--stdout", action="store_true")
    ap.add_argument("--sample", action="store_true")
    args = ap.parse_args()

    if args.sample:
        sheet = json.loads((Path(__file__).resolve().parents[3] / "assets" / "example-build-sheet.json").read_text())
        print(render(sheet, "cron-loop", "satisfied"))
        return 0

    if not args.sheet:
        print("Provide --sheet path.", file=sys.stderr)
        return 2
    sheet = json.loads(Path(args.sheet).read_text())
    md = render(sheet, args.loop_shape, args.last_verdict)
    if args.stdout:
        print(md)
        return 0
    out_dir = Path(args.out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    dest = out_dir / "NEXT-DIRECTIONS.md"
    dest.write_text(md)
    print(f"Wrote {dest}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
```
