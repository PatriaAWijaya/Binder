---
name: stage-launch
description: "Use when a managed-agent build sheet is ready to launch ('launch it', 'deploy the agent'). Generates and validates API payloads with payload_generator.py and payload_validator.py and writes a resumable curl script with launch_script_writer.py that uses the user's own key."
license: MIT
metadata:
  version: 2.11.2
  author: Alireza Rezvani
  tags: [cma, launch, payloads, curl, byok, api-key-safety, environment, agent, session]
  compatible_tools: [claude-code, codex-cli, cursor, antigravity, opencode, gemini-cli]
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined further down as a section with the same name — read that section when the text says to read the file. Nothing was removed; only the file references were rewritten to point at the sections. To run a command that names an inlined file, save that section to the same relative path first.

Inlined files:
- `scripts/launch_script_writer.py`
- `scripts/payload_generator.py`
- `scripts/payload_validator.py`

Save the scripts together in one folder before running them.

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.

- `README.md` — EXCLUDED: plugin README.md — not referenced by the skill text; not bundled.


# Phase 2 — Stage → Launch

Turn the build sheet into runnable artifacts, then let the founder launch with
their own key. **No script here touches the network or the key** — the user runs
`launch.sh`.

## Workflow

1. **Generate payloads.**
   ```bash
   python3 the `scripts/payload_generator.py` section below \
     --sheet ./my-agent/build-sheet.json --out-dir ./my-agent
   # -> ./my-agent/payloads/{01-environment,02-agent,03-session,04-kickoff}.json
   ```
   Agent toolset → `always_allow`; every MCP toolset → `always_ask` (baked into
   the agent payload's `permission_policies`).
2. **Write the launch script.**
   ```bash
   python3 the `scripts/launch_script_writer.py` section below --out-dir ./my-agent
   ```
   `launch.sh` creates environment → agent → session → kickoff **in order**,
   chaining IDs, and **resumes** on re-run (each step skips if its `*.id` file
   exists). It reads `$ANTHROPIC_API_KEY` at runtime.
3. **Validate before launch.**
   ```bash
   python3 the `scripts/payload_validator.py` section below --dir ./my-agent
   ```
   FAIL blocks — especially a `key_leak` finding. Fix and re-run.
4. **Minimal key step (never in chat).** Check the shell first:
   ```bash
   [ -n "$ANTHROPIC_API_KEY" ] && echo "key present" || echo "export ANTHROPIC_API_KEY=... first"
   ```
   Point the founder to platform.claude.com → API keys. **Never print the key to
   chat, never write it to a file.**
5. **Launch + watch the first poll.**
   ```bash
   export ANTHROPIC_API_KEY=...      # in their shell, not in chat
   ./my-agent/launch.sh
   ```
   Mark checkpoints with Console deep links. Then `goal_state.py set --phase
   grade-iterate` and advance.

## Hard rules (API-key safety)

- **The key never enters chat, a file, a payload, or a log.** `launch.sh` reads it
  from the environment; the `scripts/payload_validator.py` section below scans for `sk-ant-…` leaks and FAILs.
- **Sequential launch.** environment → agent → session → kickoff. Watch the first
  poll foreground before declaring success.
- **Resumable.** Re-running `launch.sh` continues from the last created ID.

## Forcing-question library (recommend + cite)

1. "Is the key in your shell env already?" *Recommend:* check `$ANTHROPIC_API_KEY`
   before anything. *Cite:* this SKILL, key-safety rules.
2. "Cloud or self-hosted environment?" *Recommend:* cloud for v0. *Cite:*
   cma-primitives.md (environment).
3. "Any MCP server in the payload?" *Recommend:* keep it `always_ask`. *Cite:*
   cma-primitives.md (permissions).
4. "Did the first poll return idle/running cleanly?" *Recommend:* watch it
   foreground before moving on. *Cite:* cma-primitives.md (session lifecycle).

## Tools

- the `scripts/payload_generator.py` section below — build sheet → 4 ordered API payloads.
- the `scripts/launch_script_writer.py` section below — resumable BYOK curl launcher (no key handling).
- the `scripts/payload_validator.py` section below — pre-launch check + API-key-leak scan.

## scripts/launch_script_writer.py (inlined — save as launch_script_writer.py to run)

```python
#!/usr/bin/env python3
"""launch_script_writer.py — emit a resumable BYOK curl launch script.

Writes ./my-agent/launch.sh that creates environment -> agent -> session ->
kickoff in order, chaining IDs between steps. The script reads the key from
$ANTHROPIC_API_KEY at runtime; this generator NEVER accepts, prints, logs, or
writes an API key. Idempotent-ish: each step guards on whether its ID file
already exists so a re-run resumes rather than duplicates.

Stdlib-only; no network calls.

Examples:
  launch_script_writer.py --out-dir ./my-agent
  launch_script_writer.py --sample
"""
import argparse
import stat
import sys
from pathlib import Path

BASE_URL_DEFAULT = "https://api.anthropic.com"

TEMPLATE = r'''#!/usr/bin/env bash
# agent-launcher — resumable CMA launch (BYOK).
# Reads the key from the environment; NEVER hardcode it here.
#   export ANTHROPIC_API_KEY=sk-ant-...    # do NOT paste the key into chat
# Re-running resumes: each step skips if its *.id file already exists.
set -euo pipefail

BASE_URL="${{ANTHROPIC_BASE_URL:-{base_url}}}"
API_VERSION="${{ANTHROPIC_VERSION:-2023-06-01}}"
BETA="${{ANTHROPIC_BETA:-managed-agents-2026-04-01}}"
DIR="$(cd "$(dirname "$0")" && pwd)"
P="$DIR/payloads"

if [[ -z "${{ANTHROPIC_API_KEY:-}}" ]]; then
  echo "ERROR: export ANTHROPIC_API_KEY first (never paste it into chat)." >&2
  exit 1
fi

hdr=(-H "x-api-key: $ANTHROPIC_API_KEY"
     -H "anthropic-version: $API_VERSION"
     -H "anthropic-beta: $BETA"
     -H "content-type: application/json")

extract_id() {{ python3 -c 'import sys,json;print(json.load(sys.stdin).get("id",""))'; }}

# 1) Environment
if [[ -f "$DIR/env.id" ]]; then
  ENV_ID="$(cat "$DIR/env.id")"; echo "resume: env $ENV_ID"
else
  ENV_ID="$(curl -sS "${{hdr[@]}}" -X POST "$BASE_URL/v1/environments" -d @"$P/01-environment.json" | extract_id)"
  [[ -n "$ENV_ID" ]] || {{ echo "env create failed" >&2; exit 1; }}
  echo "$ENV_ID" > "$DIR/env.id"; echo "created env $ENV_ID"
fi

# 2) Agent
if [[ -f "$DIR/agent.id" ]]; then
  AGENT_ID="$(cat "$DIR/agent.id")"; echo "resume: agent $AGENT_ID"
else
  AGENT_ID="$(curl -sS "${{hdr[@]}}" -X POST "$BASE_URL/v1/agents" -d @"$P/02-agent.json" | extract_id)"
  [[ -n "$AGENT_ID" ]] || {{ echo "agent create failed" >&2; exit 1; }}
  echo "$AGENT_ID" > "$DIR/agent.id"; echo "created agent $AGENT_ID"
fi

# 3) Session (substitute env/agent ids into the payload)
if [[ -f "$DIR/session.id" ]]; then
  SESSION_ID="$(cat "$DIR/session.id")"; echo "resume: session $SESSION_ID"
else
  SESS_PAYLOAD="$(sed -e "s/\${{ENV_ID}}/$ENV_ID/g" -e "s/\${{AGENT_ID}}/$AGENT_ID/g" "$P/03-session.json")"
  SESSION_ID="$(printf '%s' "$SESS_PAYLOAD" | curl -sS "${{hdr[@]}}" -X POST "$BASE_URL/v1/sessions" -d @- | extract_id)"
  [[ -n "$SESSION_ID" ]] || {{ echo "session create failed" >&2; exit 1; }}
  echo "$SESSION_ID" > "$DIR/session.id"; echo "created session $SESSION_ID"
fi

# 4) Kickoff (send the first event(s))
echo "kickoff -> session $SESSION_ID"
curl -sS "${{hdr[@]}}" -X POST "$BASE_URL/v1/sessions/$SESSION_ID/events" -d @"$P/04-kickoff.json" >/dev/null
echo "launched. watch: $BASE_URL/v1/sessions/$SESSION_ID/stream"
echo "Console: https://platform.claude.com/  (agent $AGENT_ID / session $SESSION_ID)"
'''


def render(base_url: str) -> str:
    return TEMPLATE.format(base_url=base_url)


def main() -> int:
    ap = argparse.ArgumentParser(description="Emit a resumable BYOK curl launch script (never handles the key).")
    ap.add_argument("--out-dir", default="./my-agent")
    ap.add_argument("--base-url", default=BASE_URL_DEFAULT)
    ap.add_argument("--stdout", action="store_true")
    ap.add_argument("--sample", action="store_true")
    args = ap.parse_args()

    script = render(args.base_url)

    if args.sample or args.stdout:
        print(script)
        if args.sample:
            print("\n# NOTE: reads $ANTHROPIC_API_KEY at runtime; no key is embedded.", file=sys.stderr)
        return 0

    out_dir = Path(args.out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    dest = out_dir / "launch.sh"
    dest.write_text(script)
    dest.chmod(dest.stat().st_mode | stat.S_IXUSR | stat.S_IXGRP)
    print(f"Wrote {dest} (chmod +x). Run: export ANTHROPIC_API_KEY=... && {dest}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
```

## scripts/payload_generator.py (inlined — save as payload_generator.py to run)

```python
#!/usr/bin/env python3
"""payload_generator.py — build-sheet.json -> exact CMA API payloads.

Emits the four JSON payloads a launch needs, in order, under
./my-agent/payloads/: 01-environment.json, 02-agent.json, 03-session.json,
04-kickoff.json (a user.message event, optionally with user.define_outcome).
Deterministic; stdlib-only; NO network calls and NO API key handling.

Examples:
  payload_generator.py --sheet ./my-agent/build-sheet.json --out-dir ./my-agent
  payload_generator.py --sample
"""
import argparse
import json
import sys
from pathlib import Path


def gen(sheet: dict, kickoff_message: str):
    prim = sheet.get("primitives", {})
    agent = prim.get("agent", {})
    env = prim.get("environment", {})
    session = prim.get("session", {})
    outcome = prim.get("outcome")

    env_payload = {
        "config": {"type": env.get("type", "cloud")},
        "networking": {"mode": env.get("networking", "unrestricted")},
    }
    if env.get("networking") == "limited" and env.get("allowed_hosts"):
        env_payload["networking"]["allowed_hosts"] = env["allowed_hosts"]
    if env.get("packages"):
        env_payload["packages"] = env["packages"]

    agent_payload = {"name": sheet.get("agent_name", "agent"), "model": agent.get("model", "claude-opus-5")}
    if agent.get("system"):
        agent_payload["system"] = agent["system"]
    for k in ("tools", "mcp_servers", "skills", "multiagent", "description", "metadata"):
        if agent.get(k):
            agent_payload[k] = agent[k]
    # permission-policy hint: agent toolset always_allow, mcp always_ask
    agent_payload["permission_policies"] = _permissions(agent)

    session_payload = {
        "environment_id": "${ENV_ID}",
        "agent": {"type": "agent", "id": "${AGENT_ID}"},
    }
    if session.get("resources"):
        session_payload["resources"] = session["resources"]
    if session.get("vault_ids"):
        session_payload["vault_ids"] = session["vault_ids"]
    if session.get("memory_stores"):
        session_payload["memory_stores"] = [
            {"type": "memory_store", **m} for m in session["memory_stores"]
        ]

    msg = kickoff_message or sheet.get("goal", "Begin the task.")
    kickoff = {"events": [{"type": "user.message", "content": msg}]}
    if outcome:
        kickoff["events"].append({
            "type": "user.define_outcome",
            "description": outcome.get("description", sheet.get("goal", "")),
            "rubric": outcome.get("rubric", ""),
            "max_iterations": int(outcome.get("max_iterations", 3)),
        })

    return {
        "01-environment.json": env_payload,
        "02-agent.json": agent_payload,
        "03-session.json": session_payload,
        "04-kickoff.json": kickoff,
    }


def _permissions(agent: dict):
    pols = []
    for t in agent.get("tools", []):
        ttype = t.get("type", "")
        if ttype.startswith("agent_toolset"):
            pols.append({"toolset": ttype, "policy": "always_allow"})
        elif ttype == "custom":
            pols.append({"tool": t.get("name", "custom"), "policy": "always_ask"})
    for s in agent.get("mcp_servers", []):
        pols.append({"mcp_server": s.get("name", s.get("url", "mcp")), "policy": "always_ask"})
    return pols


def main() -> int:
    ap = argparse.ArgumentParser(description="Generate CMA API payloads from a build sheet.")
    ap.add_argument("--sheet", help="Path to build-sheet.json.")
    ap.add_argument("--out-dir", default="./my-agent")
    ap.add_argument("--message", default=None, help="Override the kickoff user.message.")
    ap.add_argument("--json", action="store_true", help="Print all payloads instead of writing files.")
    ap.add_argument("--sample", action="store_true")
    args = ap.parse_args()

    if args.sample:
        sheet = json.loads((Path(__file__).resolve().parents[3] / "assets" / "example-build-sheet.json").read_text())
        payloads = gen(sheet, None)
        print(json.dumps(payloads, indent=2))
        return 0

    if not args.sheet:
        print("Provide --sheet path.", file=sys.stderr)
        return 2
    sheet = json.loads(Path(args.sheet).read_text())
    payloads = gen(sheet, args.message)
    if args.json:
        print(json.dumps(payloads, indent=2))
        return 0
    pdir = Path(args.out_dir) / "payloads"
    pdir.mkdir(parents=True, exist_ok=True)
    for name, body in payloads.items():
        (pdir / name).write_text(json.dumps(body, indent=2) + "\n")
    print(f"Wrote {len(payloads)} payloads to {pdir}/")
    for name in payloads:
        print(f"  {name}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
```

## scripts/payload_validator.py (inlined — save as payload_validator.py to run)

```python
#!/usr/bin/env python3
"""payload_validator.py — pre-launch check of generated payloads.

Validates the four payloads in ./my-agent/payloads/ before you run launch.sh:
required fields present, IDs left as ${ENV_ID}/${AGENT_ID} placeholders (the
script substitutes them), kickoff includes a user.message, an outcome (if any)
has a non-empty rubric and max_iterations in 1..20, and — critically — that NO
payload or the launch script contains an embedded API key. Exit 0 pass, 1 fail.

Stdlib-only; no network calls.

Examples:
  payload_validator.py --dir ./my-agent
  payload_validator.py --sample
"""
import argparse
import json
import re
import sys
from pathlib import Path

KEY_PATTERNS = [re.compile(r"sk-ant-[A-Za-z0-9_\-]{10,}"), re.compile(r"x-api-key:\s*sk-")]
MAX_ITER = 20


def _fail(checks, name, msg):
    checks.append({"level": "FAIL", "check": name, "detail": msg})


def _ok(checks, name, msg):
    checks.append({"level": "PASS", "check": name, "detail": msg})


def _warn(checks, name, msg):
    checks.append({"level": "WARN", "check": name, "detail": msg})


def validate(directory: Path):
    checks = []
    pdir = directory / "payloads"
    files = ["01-environment.json", "02-agent.json", "03-session.json", "04-kickoff.json"]

    payloads = {}
    for f in files:
        p = pdir / f
        if not p.exists():
            _fail(checks, f, "payload missing")
            continue
        try:
            payloads[f] = json.loads(p.read_text())
            _ok(checks, f, "present + valid JSON")
        except json.JSONDecodeError as e:
            _fail(checks, f, f"invalid JSON: {e}")

    # env
    env = payloads.get("01-environment.json", {})
    if env and not env.get("config", {}).get("type"):
        _fail(checks, "env.config.type", "missing config.type")

    # agent
    agent = payloads.get("02-agent.json", {})
    if agent:
        if not agent.get("name"):
            _fail(checks, "agent.name", "missing name")
        if not agent.get("model"):
            _fail(checks, "agent.model", "missing model")
        else:
            _ok(checks, "agent.model", agent["model"])
        # permission discipline: any MCP server should be always_ask
        pols = {p.get("mcp_server"): p.get("policy") for p in agent.get("permission_policies", []) if p.get("mcp_server")}
        for server, pol in pols.items():
            if pol != "always_ask":
                _warn(checks, "permission", f"MCP server {server} not always_ask (got {pol})")

    # session: placeholders should be intact for the script to substitute
    session = payloads.get("03-session.json", {})
    raw_session = json.dumps(session)
    if session:
        if "${ENV_ID}" not in raw_session:
            _warn(checks, "session.env_id", "no ${ENV_ID} placeholder (already substituted? re-generate to be safe)")
        if "${AGENT_ID}" not in raw_session:
            _warn(checks, "session.agent_id", "no ${AGENT_ID} placeholder")

    # kickoff
    kickoff = payloads.get("04-kickoff.json", {})
    events = kickoff.get("events", []) if kickoff else []
    if not any(e.get("type") == "user.message" for e in events):
        _fail(checks, "kickoff.user_message", "kickoff must include a user.message event")
    else:
        _ok(checks, "kickoff.user_message", "present")
    for e in events:
        if e.get("type") == "user.define_outcome":
            if not (e.get("rubric") or "").strip():
                _fail(checks, "outcome.rubric", "define_outcome has empty rubric")
            mi = e.get("max_iterations", 3)
            try:
                mi = int(mi)
                if not (1 <= mi <= MAX_ITER):
                    _fail(checks, "outcome.max_iterations", f"{mi} outside 1..{MAX_ITER}")
                else:
                    _ok(checks, "outcome.max_iterations", str(mi))
            except (TypeError, ValueError):
                _fail(checks, "outcome.max_iterations", "not an integer")

    # KEY LEAK SCAN across payloads + launch.sh
    scan_targets = list(pdir.glob("*.json")) if pdir.exists() else []
    launch = directory / "launch.sh"
    if launch.exists():
        scan_targets.append(launch)
    leaked = []
    for t in scan_targets:
        try:
            text = t.read_text()
        except OSError:
            continue
        for pat in KEY_PATTERNS:
            if pat.search(text):
                # x-api-key: sk- in launch.sh header line with a literal key is a leak;
                # the templated $ANTHROPIC_API_KEY reference is fine.
                if "$ANTHROPIC_API_KEY" in text and pat.pattern.startswith("x-api-key"):
                    continue
                leaked.append(t.name)
    if leaked:
        _fail(checks, "key_leak", f"possible embedded API key in: {', '.join(sorted(set(leaked)))}")
    else:
        _ok(checks, "key_leak", "no embedded key found")

    fails = [c for c in checks if c["level"] == "FAIL"]
    warns = [c for c in checks if c["level"] == "WARN"]
    verdict = "FAIL" if fails else ("WARN" if warns else "PASS")
    return verdict, checks


def _emit(verdict, checks, as_json):
    if as_json:
        print(json.dumps({"verdict": verdict, "checks": checks}, indent=2))
        return
    print(f"VERDICT: {verdict}")
    for c in checks:
        print(f"  [{c['level']:4}] {c['check']}: {c['detail']}")


def main() -> int:
    ap = argparse.ArgumentParser(description="Validate generated payloads pre-launch (incl. API-key leak scan).")
    ap.add_argument("--dir", default="./my-agent", help="Folder containing payloads/ and launch.sh.")
    ap.add_argument("--json", action="store_true")
    ap.add_argument("--sample", action="store_true")
    args = ap.parse_args()

    if args.sample:
        import tempfile
        d = Path(tempfile.mkdtemp(prefix="al-payload-"))
        (d / "payloads").mkdir()
        (d / "payloads" / "01-environment.json").write_text('{"config":{"type":"cloud"},"networking":{"mode":"unrestricted"}}')
        (d / "payloads" / "02-agent.json").write_text('{"name":"a","model":"claude-opus-5","permission_policies":[]}')
        (d / "payloads" / "03-session.json").write_text('{"environment_id":"${ENV_ID}","agent":{"type":"agent","id":"${AGENT_ID}"}}')
        (d / "payloads" / "04-kickoff.json").write_text('{"events":[{"type":"user.message","content":"go"},{"type":"user.define_outcome","rubric":"- works","max_iterations":5}]}')
        v, c = validate(d)
        _emit(v, c, args.json)
        return 0

    v, c = validate(Path(args.dir))
    _emit(v, c, args.json)
    return 1 if v == "FAIL" else 0


if __name__ == "__main__":
    raise SystemExit(main())
```
