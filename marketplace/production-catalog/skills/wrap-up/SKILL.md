---
name: wrap-up
description: "Use when closing out a launched managed agent ('wrap up', 'what do I own now'). Inventories primitives with primitives_inventory.py, regenerates the overview with overview_page.py and suggests next upgrades with upgrade_suggester.py."
license: MIT
metadata:
  version: 2.11.2
  author: Alireza Rezvani
  tags: [cma, wrap-up, closeout, inventory, overview, upgrades, next-directions]
  compatible_tools: [claude-code, codex-cli, cursor, antigravity, opencode, gemini-cli]
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined further down as a section with the same name — read that section when the text says to read the file. Nothing was removed; only the file references were rewritten to point at the sections. To run a command that names an inlined file, save that section to the same relative path first.

Inlined files:
- `scripts/overview_page.py`
- `scripts/primitives_inventory.py`
- `scripts/upgrade_suggester.py`

Save the scripts together in one folder before running them.

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.

- `README.md` — EXCLUDED: plugin README.md — not referenced by the skill text; not bundled.


# Wrap-up — close it out

The explicit close-out. Confirm what's live, regenerate the shareable overview,
and name the next 1–2 upgrades so the founder leaves with a clear roadmap. The
`./my-agent/` folder keeps working after the session ends.

## Workflow

1. **Inventory what they own.**
   ```bash
   python3 the `scripts/primitives_inventory.py` section below \
     --sheet ./my-agent/build-sheet.json --goal ./my-agent/goal.json
   ```
   Tables agent / environment / session / memory / outcome / deployment and the
   phases completed.
2. **Regenerate the overview page.**
   ```bash
   python3 the `scripts/overview_page.py` section below \
     --sheet ./my-agent/build-sheet.json --out-dir ./my-agent \
     --status live --loop-shape cron-loop --last-verdict satisfied
   ```
   Self-contained `agent-overview.html` (inline CSS, theme-aware, no external
   assets) — shareable as-is.
3. **Suggest the next moves.**
   ```bash
   python3 the `scripts/upgrade_suggester.py` section below --sheet ./my-agent/build-sheet.json --top 2
   ```
   Ranks recorded deferrals (v1 before v2, real-integration first) plus standing
   hardening (tighten networking, pin the agent version, nest an outcome).
4. **Finalize.** Ensure `NEXT-DIRECTIONS.md` is current (Phase-4 tool), then
   `goal_state.py advance` → `phase=done`.

## Hard rules

- **Recap what's actually live** — read it from the sheet + goal state, never
  assert primitives that weren't created.
- **The overview is single-file** — no external assets, so it shares cleanly.
- **Every next move names the exact mechanism.**

## Forcing-question library (recommend + cite)

1. "Confirm what's live vs still a plan?" *Recommend:* inventory from the sheet.
   *Cite:* this SKILL. 
2. "Which single upgrade has the highest payoff?" *Recommend:* the top-ranked v1
   deferral. *Cite:* upgrade_suggester ranking.
3. "Is the overview page current?" *Recommend:* regenerate after any change.
   *Cite:* this SKILL.

## Tools

- the `scripts/primitives_inventory.py` section below — recap every owned primitive.
- the `scripts/overview_page.py` section below — regenerate single-file agent-overview.html.
- the `scripts/upgrade_suggester.py` section below — next 1–2 upgrades with mechanisms.

## scripts/overview_page.py (inlined — save as overview_page.py to run)

```python
#!/usr/bin/env python3
"""overview_page.py — regenerate a single-file ./my-agent/agent-overview.html.

Fills assets/agent-overview.template.html with the build sheet's primitives, the
latest verdict, and the next moves. Self-contained (inline CSS, no external
assets, theme-aware). Stdlib-only; no network calls.

Examples:
  overview_page.py --sheet ./my-agent/build-sheet.json --out-dir ./my-agent \
     --status live --loop-shape cron-loop --last-verdict satisfied
  overview_page.py --sample
"""
import argparse
import datetime as dt
import html
import json
import sys
from pathlib import Path


def _now():
    return dt.datetime.now(dt.timezone.utc).replace(microsecond=0).isoformat()


def _esc(x):
    return html.escape(str(x), quote=True)


def render(sheet, status, loop_shape, last_verdict, console_link):
    prim = sheet.get("primitives", {})
    agent = prim.get("agent", {})
    env = prim.get("environment", {})
    session = prim.get("session", {})

    rows = []

    def row(k, v):
        rows.append(f"<tr><td>{_esc(k)}</td><td>{_esc(v)}</td></tr>")

    row("agent model", agent.get("model", "?"))
    row("tools", ", ".join(t.get("type", t.get("name", "?")) for t in agent.get("tools", [])) or "—")
    if agent.get("skills"):
        row("skills", ", ".join(agent["skills"]))
    row("environment", f"{env.get('type', 'cloud')} / {env.get('networking', 'unrestricted')}")
    if session.get("resources"):
        row("resources", ", ".join(r.get("type", "?") for r in session["resources"]))
    if session.get("memory_stores"):
        row("memory stores", str(len(session["memory_stores"])))
    row("outcome", "self-grading rubric" if prim.get("outcome") else "none")

    schedule = "none (on-demand)"
    if prim.get("deployment"):
        s = prim["deployment"].get("schedule", {})
        schedule = f"{s.get('expression', '?')} [{s.get('timezone', 'UTC')}]"
    iterations = str(prim.get("outcome", {}).get("max_iterations", "-")) if prim.get("outcome") else "-"

    moves = []
    for d in (sheet.get("deferrals", []) or [])[:2]:
        moves.append(f"<li>{_esc(d.get('version', 'v?'))}: {_esc(d.get('item', ''))} — {_esc(d.get('mechanism', ''))}</li>")
    if not moves:
        moves.append("<li>Monitor the first scheduled runs; tighten the rubric if verdicts drift.</li>")

    tmpl = (Path(__file__).resolve().parents[3] / "assets" / "agent-overview.template.html").read_text()
    out = tmpl
    subs = {
        "{{agent_name}}": _esc(sheet.get("agent_name", "agent")),
        "{{status}}": _esc(status),
        "{{loop_shape}}": _esc(loop_shape or sheet.get("loop_hint", "single-pass")),
        "{{goal}}": _esc(sheet.get("goal", "")),
        "{{primitives_rows}}": "\n      ".join(rows),
        "{{last_verdict}}": _esc(last_verdict or "(not graded yet)"),
        "{{iterations}}": _esc(iterations),
        "{{schedule}}": _esc(schedule),
        "{{next_moves}}": "".join(moves),
        "{{updated_at}}": _esc(_now()),
        "{{console_link}}": _esc(console_link or "https://platform.claude.com/"),
    }
    for k, v in subs.items():
        out = out.replace(k, v)
    return out


def main() -> int:
    ap = argparse.ArgumentParser(description="Regenerate a single-file agent-overview.html.")
    ap.add_argument("--sheet", help="build-sheet.json.")
    ap.add_argument("--out-dir", default="./my-agent")
    ap.add_argument("--status", default="live")
    ap.add_argument("--loop-shape", default=None)
    ap.add_argument("--last-verdict", default=None)
    ap.add_argument("--console-link", default=None)
    ap.add_argument("--stdout", action="store_true")
    ap.add_argument("--sample", action="store_true")
    args = ap.parse_args()

    if args.sample:
        sheet = json.loads((Path(__file__).resolve().parents[3] / "assets" / "example-build-sheet.json").read_text())
        html_out = render(sheet, "live", "cron-loop", "satisfied", None)
        print(html_out[:800] + "\n... [truncated in --sample] ...")
        return 0

    if not args.sheet:
        print("Provide --sheet path.", file=sys.stderr)
        return 2
    sheet = json.loads(Path(args.sheet).read_text())
    html_out = render(sheet, args.status, args.loop_shape, args.last_verdict, args.console_link)
    if args.stdout:
        print(html_out)
        return 0
    out_dir = Path(args.out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    dest = out_dir / "agent-overview.html"
    dest.write_text(html_out)
    print(f"Wrote {dest} ({len(html_out)} bytes, self-contained)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
```

## scripts/primitives_inventory.py (inlined — save as primitives_inventory.py to run)

```python
#!/usr/bin/env python3
"""primitives_inventory.py — recap every CMA primitive the founder now owns.

Reads build-sheet.json (+ optional goal.json) and prints an inventory: agent
(model, tools, skills), environment, session resources, memory stores, vaults,
outcome, deployment schedule. The close-out "here's what you own" table.
Stdlib-only; no network calls.

Examples:
  primitives_inventory.py --sheet ./my-agent/build-sheet.json
  primitives_inventory.py --sheet ./my-agent/build-sheet.json --goal ./my-agent/goal.json --json
  primitives_inventory.py --sample
"""
import argparse
import json
import sys
from pathlib import Path


def inventory(sheet, goal_state):
    prim = sheet.get("primitives", {})
    agent = prim.get("agent", {})
    env = prim.get("environment", {})
    session = prim.get("session", {})
    inv = {
        "agent_name": sheet.get("agent_name", "agent"),
        "goal": sheet.get("goal", ""),
        "agent": {
            "model": agent.get("model"),
            "tools": [t.get("type", t.get("name", "?")) for t in agent.get("tools", [])],
            "mcp_servers": [s.get("name", s.get("url", "?")) for s in agent.get("mcp_servers", [])],
            "skills": agent.get("skills", []),
            "multiagent": bool(agent.get("multiagent")),
        },
        "environment": {"type": env.get("type"), "networking": env.get("networking")},
        "session": {
            "resources": [r.get("type", "?") for r in session.get("resources", [])],
            "memory_stores": len(session.get("memory_stores", [])),
            "vaults": len(session.get("vault_ids", [])),
        },
        "outcome": bool(prim.get("outcome")),
        "deployment": prim.get("deployment", {}).get("schedule") if prim.get("deployment") else None,
        "deferrals": len(sheet.get("deferrals", [])),
    }
    if goal_state:
        inv["phase"] = goal_state.get("phase")
        inv["phases_done"] = goal_state.get("phases_done", [])
    return inv


def _emit(inv, as_json):
    if as_json:
        print(json.dumps(inv, indent=2))
        return
    print(f"=== {inv['agent_name']} — primitives owned ===")
    print(f"goal: {inv['goal']}")
    a = inv["agent"]
    print(f"agent:        model={a['model']}  tools={a['tools']}  skills={a['skills'] or '[]'}"
          + (f"  mcp={a['mcp_servers']}" if a['mcp_servers'] else "")
          + ("  multiagent=yes" if a["multiagent"] else ""))
    print(f"environment:  {inv['environment']['type']} / {inv['environment']['networking']}")
    s = inv["session"]
    print(f"session:      resources={s['resources'] or '[]'}  memory_stores={s['memory_stores']}  vaults={s['vaults']}")
    print(f"outcome:      {'yes (self-grading)' if inv['outcome'] else 'no'}")
    print(f"deployment:   {inv['deployment'] if inv['deployment'] else 'none (on-demand)'}")
    print(f"deferrals:    {inv['deferrals']} recorded")
    if "phase" in inv:
        print(f"phase:        {inv['phase']}  (done: {', '.join(inv['phases_done']) or 'none'})")


def main() -> int:
    ap = argparse.ArgumentParser(description="Recap every CMA primitive the founder owns.")
    ap.add_argument("--sheet", help="build-sheet.json.")
    ap.add_argument("--goal", help="goal.json (optional, for phase context).")
    ap.add_argument("--json", action="store_true")
    ap.add_argument("--sample", action="store_true")
    args = ap.parse_args()

    if args.sample:
        sheet = json.loads((Path(__file__).resolve().parents[3] / "assets" / "example-build-sheet.json").read_text())
        _emit(inventory(sheet, {"phase": "wrap-up", "phases_done": ["interview", "stage-launch", "grade-iterate", "run-without-you"]}), args.json)
        return 0

    if not args.sheet:
        print("Provide --sheet path.", file=sys.stderr)
        return 2
    sheet = json.loads(Path(args.sheet).read_text())
    goal_state = json.loads(Path(args.goal).read_text()) if args.goal and Path(args.goal).exists() else None
    _emit(inventory(sheet, goal_state), args.json)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
```

## scripts/upgrade_suggester.py (inlined — save as upgrade_suggester.py to run)

```python
#!/usr/bin/env python3
"""upgrade_suggester.py — suggest the next 1-2 upgrades for a launched agent.

Ranks the build sheet's deferrals (v1 before v2, real-integration before
nice-to-have) and adds standing hardening suggestions (tighten networking, pin the
agent version in the deployment, nest an outcome if a schedule lacks one). Prints
the top 1-2 with the exact mechanism. Stdlib-only; no network calls.

Examples:
  upgrade_suggester.py --sheet ./my-agent/build-sheet.json
  upgrade_suggester.py --sheet ./my-agent/build-sheet.json --top 2 --json
  upgrade_suggester.py --sample
"""
import argparse
import json
import sys
from pathlib import Path


def suggest(sheet):
    prim = sheet.get("primitives", {})
    env = prim.get("environment", {})
    candidates = []

    # 1) recorded deferrals, v1 first
    for d in sorted(sheet.get("deferrals", []) or [], key=lambda x: x.get("version", "v9")):
        weight = 100 if d.get("version") == "v1" else 60
        if any(w in (d.get("item", "") + d.get("mechanism", "")).lower() for w in ("mcp", "real", "integration")):
            weight += 10
        candidates.append({"weight": weight, "title": f"{d.get('version','v?')} — {d.get('item','')}",
                           "why": d.get("reason", ""), "mechanism": d.get("mechanism", "")})

    # 2) standing hardening moves
    if env.get("networking", "unrestricted") == "unrestricted":
        candidates.append({"weight": 55, "title": "Harden networking to 'limited'",
                           "why": "unrestricted egress is broader than needed",
                           "mechanism": "Set environment networking to 'limited' with an explicit allowed_hosts list."})
    if prim.get("deployment") and not prim.get("outcome"):
        candidates.append({"weight": 70, "title": "Nest a self-grading outcome in the schedule",
                           "why": "each firing should self-grade",
                           "mechanism": "Add user.define_outcome to the deployment's initial_events (--nest-outcome)."})
    if prim.get("deployment"):
        candidates.append({"weight": 50, "title": "Pin the agent version in the deployment",
                           "why": "avoid a config change silently altering scheduled runs",
                           "mechanism": "Set agent {type:agent,id,version:N} in the deployment payload once a version passes."})
    if not prim.get("outcome"):
        candidates.append({"weight": 65, "title": "Add an outcome rubric (grade→iterate)",
                           "why": "no self-grading defined yet",
                           "mechanism": "Run grade-iterate/outcome_builder.py to add a rubric + max_iterations."})

    candidates.sort(key=lambda c: c["weight"], reverse=True)
    return candidates


def main() -> int:
    ap = argparse.ArgumentParser(description="Suggest the next 1-2 upgrades for a launched agent.")
    ap.add_argument("--sheet", help="build-sheet.json.")
    ap.add_argument("--top", type=int, default=2)
    ap.add_argument("--json", action="store_true")
    ap.add_argument("--sample", action="store_true")
    args = ap.parse_args()

    if args.sample:
        sheet = json.loads((Path(__file__).resolve().parents[3] / "assets" / "example-build-sheet.json").read_text())
        cands = suggest(sheet)[:2]
        if args.json:
            print(json.dumps(cands, indent=2))
            return 0
        for i, c in enumerate(cands, 1):
            print(f"{i}. {c['title']}\n   why: {c['why']}\n   how: {c['mechanism']}")
        return 0

    if not args.sheet:
        print("Provide --sheet path.", file=sys.stderr)
        return 2
    sheet = json.loads(Path(args.sheet).read_text())
    cands = suggest(sheet)[: max(1, args.top)]
    if args.json:
        print(json.dumps(cands, indent=2))
    else:
        for i, c in enumerate(cands, 1):
            print(f"{i}. {c['title']}\n   why: {c['why']}\n   how: {c['mechanism']}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
```
