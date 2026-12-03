---
name: coding-agent-rollout
description: "Roll out Claude Code to a team: shared or managed settings, MCP and plugin approval, layered CLAUDE.md, adoption. Use whenever the user sets up Claude Code for their team or org, or asks if a rollout or settings file is right."
argument-hint: "[repo path | managed-settings.json | 'measure adoption']"
license: MIT
metadata:
  version: 1.0.0
  build_pattern: "Four-phase rollout (guardrails, inventory, instructions, adoption) with 4 deterministic stdlib scripts and blocking exit codes; every settings key and path verified against code.claude.com/docs"
  distinct_from: "claude-coach (coaches one person's usage); skill-retro (grades sessions to improve installed skills); security-guidance (a hook that warns on risky code patterns); prompt-governance (prompts in production apps, not the coding agent's configuration)"
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined further down as a section with the same name — read that section when the text says to read the file. Nothing was removed; only the file references were rewritten to point at the sections. To run a command that names an inlined file, save that section to the same relative path first.

Inlined files:
- `references/mcp_and_plugin_governance.md`
- `references/memory_and_adoption.md`
- `references/settings_and_permissions.md`
- `assets/approved-components.example.json`
- `assets/managed-settings.example.json`
- `assets/rollout_plan.md`
- `scripts/adoption_tracker.py`
- `scripts/claude_md_layering_audit.py`
- `scripts/mcp_plugin_inventory.py`
- `scripts/settings_linter.py`

Save the scripts together in one folder before running them.

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.



References to other skills (paths starting with `../` or naming another skill) are left as written; they resolve to that skill's own staged file in the catalog.


# Claude Code Team Rollout

> **Portability:** 4 stdlib scripts, no network, no LLM calls. They read config and counts; they change nothing.

One engineer's Claude Code setup is a preference. A team's is a policy. Settings
merge from five scopes, `permissions.allow` arrays combine across files, and
deny beats ask beats allow wherever it is written, so nobody can read the
effective policy from a single file. This skill makes it readable, then checks it.

## Workflow

```bash
# 1 - Guardrails: lint shared, local and managed settings together.
python3 the `scripts/settings_linter.py` section below --repo . --managed /etc/claude-code/managed-settings.json
# 2 - Inventory: every MCP server, plugin and marketplace, against your approved list.
python3 the `scripts/mcp_plugin_inventory.py` section below --repo . --allowlist approved.json
# 3 - Instructions: what CLAUDE.md actually loads, layer by layer.
python3 the `scripts/claude_md_layering_audit.py` section below --repo .
# 4 - Adoption: each member runs this locally and shares only the JSON counts.
python3 the `scripts/adoption_tracker.py` section below --member alice --output json > alice.json
python3 the `scripts/adoption_tracker.py` section below --merge *.json --seats 12 --weeks-since-launch 6
```

Start from the `assets/managed-settings.example.json` section below:
bypass mode disabled, secrets denied, risky commands on `ask`, managed hooks
only, an MCP and marketplace allowlist. Ship it through MDM before the first
seat; policy added after habits form becomes a negotiation.

## What blocks (exit 4)

- Blanket shell allows (`Bash`, `Bash(*)`) and pre-approved destructive commands
  (force push, `rm -rf`, `sudo`, pipe-to-shell, publish, infra apply).
- A literal credential in a shared settings `env` block, a committed `.mcp.json`, or a committed CLAUDE.md.
- `.claude/settings.local.json` committed to git.
- An MCP server, plugin or marketplace missing from the approved list.

Warnings cover dead rules (an allow that a deny shadows, `mcp__*` in allow),
`enableAllProjectMcpServers`, unpinned `npx` servers, plain-http remotes,
network-calling hooks, broken or too-deep `@imports`, duplicated or
contradictory instructions, and resident CLAUDE.md size.

## Hard rules

1. **Policy lives in managed settings.** Project files cannot enable bypass mode
   or telemetry, and a team guardrail in a file anyone can edit is a suggestion.
2. **Approve MCP servers by name, URL or command, never by `enableAllProjectMcpServers`.**
3. **Pin what runs.** Unpinned `npx`/`uvx` servers and unpinned marketplaces change under you.
4. **Never collect transcripts.** Share the adoption JSON (counts only); transcripts are plaintext and can hold secrets.
5. **Report findings, not verdicts on people.** Adoption is a team metric; inactive seats are a rollout question, not a performance one.
6. **Settings keys change fast.** An unknown key is INFO; check the settings reference before calling it a typo.

## Scripts

| Script | Role | Exit codes |
|---|---|---|
| the `scripts/settings_linter.py` section below | S1-S13 across shared, local, user and managed scopes | 0 · 2 warn · 3 bad input · 4 blocker |
| the `scripts/mcp_plugin_inventory.py` section below | One table of servers, plugins, marketplaces; M1-M6 | 0 · 2 · 3 · 4 |
| the `scripts/claude_md_layering_audit.py` section below | Resident vs on-demand layers, imports (4 hops), L1-L11 | 0 · 2 · 3 · 4 |
| the `scripts/adoption_tracker.py` section below | Member counts; team stage PILOT / SPREADING / EMBEDDED / STALLED | 0 · 2 stalled · 3 |

All support `--sample` and `--output json`.

## References and assets

- the `references/settings_and_permissions.md` section below — scopes, precedence, rule syntax, managed-only keys (7 sources)
- the `references/mcp_and_plugin_governance.md` section below — MCP scopes, allowlists, marketplaces, pinning (6 sources)
- the `references/memory_and_adoption.md` section below — CLAUDE.md layering, transcripts, OpenTelemetry, adoption stages (6 sources)
- the `assets/managed-settings.example.json` section below — baseline team policy
- the `assets/approved-components.example.json` section below — allowlist format for step 2
- the `assets/rollout_plan.md` section below — four-phase plan with exit criteria per phase

## references/mcp_and_plugin_governance.md (inlined)

# MCP servers, plugins and marketplaces

Every MCP server is code that runs with an engineer's credentials, and every
plugin can bring hooks, agents and its own MCP servers. This is what
`mcp_plugin_inventory.py` reads and why each check exists.

Confidence key: 🟢 verified on code.claude.com/docs or the cited source · 🔴 recommendation.

## 1. Where MCP servers come from

| Scope | Location | Committed? |
|---|---|---|
| Local (default for `claude mcp add`) | `~/.claude.json` → `projects["<path>"].mcpServers` | no |
| Project | `.mcp.json` at the repo root, key `mcpServers` | yes |
| User | `~/.claude.json` → `mcpServers` | no |
| Managed | `managedMcpServers`, or `managed-mcp.json` beside `managed-settings.json` | IT |

Precedence: managed > local > project > user > plugin > claude.ai connectors;
same-name entries are not merged. 🟢 [mcp] `.mcp.json` expands `${VAR}` and
`${VAR:-default}`, so a committed file never needs a literal secret. 🟢 [mcp]
`managed-mcp.json` takes exclusive control; `{"mcpServers": {}}` disables MCP. 🟢 [managed-mcp]

## 2. Approval

- Project servers need approval. `enabledMcpjsonServers` / `disabledMcpjsonServers`
  approve by name; `enableAllProjectMcpServers: true` approves **everything**
  in `.mcp.json`, including the server a teammate adds next week. A committed
  `enable*` value is ignored in an untrusted folder. 🟢 [settings-reference]
- `allowedMcpServers` / `deniedMcpServers` entries take exactly one of
  `serverUrl` (supports `*`), `serverCommand` (exact array) or `serverName`
  (exact; the docs note a name alone is not a security control). Unset allowlist
  = everything allowed; `[]` = nothing. Deny always wins and merges from every
  scope; allowlists also merge unless `allowManagedMcpServersOnly: true`. 🟢 [managed-mcp]

**Recommendation:** approve by `serverUrl` or `serverCommand` in managed
settings, and keep the human-readable allowlist file (`approved-components.json`)
for the inventory diff. 🔴

## 3. Pinning

An `npx -y some-mcp-server` entry runs whatever version the registry serves
that day. OWASP lists supply-chain compromise and excessive agency among the
top risks for LLM applications; an unpinned server with broad tool access is
both. 🟢 [OWASP] Pin the package (`pkg@1.4.2`, `pkg==0.6.2`) and update it on
purpose. 🔴

## 4. Plugins and marketplaces

- `enabledPlugins` maps `"name@marketplace"` to a boolean; a managed `false`
  blocks the plugin everywhere. 🟢 [settings-reference]
- `extraKnownMarketplaces` (alias `additionalMarketplaces`) registers sources;
  from a repo file it applies only after trust. 🟢 [settings-reference]
- `strictKnownMarketplaces` (managed) is the source allowlist; `[]` blocks every
  marketplace, the official one included. `blockedMarketplaces` (managed) takes
  the same source objects, including `"owner/*"`. 🟢 [settings-reference]
- `strictPluginOnlyCustomization` locks skills, agents, hooks and/or MCP to
  plugin and managed sources, so customization ships only through reviewed
  plugins. 🟢 [managed-settings]

Pin a git or GitHub marketplace with `ref` so its contents cannot change between
review and install. 🔴

## 5. Review checklist for a new server or plugin

1. Who maintains it, and is the source readable? (Open source or internal.)
2. What credentials does it receive? Scope them to read-only where possible.
3. Which tools does it expose? Deny the destructive ones with `mcp__server__tool` rules.
4. Is it pinned?
5. Does it send data off the machine, and is that allowed by your data policy? <!-- noqa: SEC-AUDITOR (governance review question) -->
6. Who owns it on your side, and when is it re-reviewed?

A plugin or server that fails 5 is a data-protection question before it is an
engineering one. 🔴

## Sources

1. Claude Code docs — MCP. https://code.claude.com/docs/en/mcp
2. Claude Code docs — Managed MCP. https://code.claude.com/docs/en/managed-mcp
3. Claude Code docs — Settings reference. https://code.claude.com/docs/en/settings-reference
4. Claude Code docs — Managed settings. https://code.claude.com/docs/en/managed-settings
5. Claude Code docs — Permissions (MCP rule forms). https://code.claude.com/docs/en/permissions
6. OWASP Top 10 for LLM Applications. https://genai.owasp.org/llm-top-10/

## references/memory_and_adoption.md (inlined)

# CLAUDE.md layering and measuring adoption

What Claude Code loads as instructions at session start, and how to tell
whether a rollout is being used without reading anyone's sessions.

Confidence key: 🟢 verified on code.claude.com/docs · 🟡 observed locally, not documented · 🔴 recommendation or design choice.

## 1. The layers

Loaded at launch, in this order: 🟢 [memory]

1. Managed: `/Library/Application Support/ClaudeCode/CLAUDE.md`, `/etc/claude-code/CLAUDE.md`, `C:\Program Files\ClaudeCode\CLAUDE.md`
2. User: `~/.claude/CLAUDE.md` (and `~/.claude/rules/`)
3. Every `CLAUDE.md` from the filesystem root down to the working directory,
   concatenated root → cwd; `./CLAUDE.md` or `./.claude/CLAUDE.md` for the project
4. `CLAUDE.local.md`, after `CLAUDE.md` in each folder (current, not deprecated; gitignore it)
5. `.claude/rules/**/*.md`; a rule with `paths:` frontmatter loads only for matching files

`CLAUDE.md` files in subdirectories load on demand when Claude works there.
`AGENTS.md` is read only when there is no `CLAUDE.md`. 🟢 [memory]

## 2. Imports

`@path/to/file` imports another file, resolved relative to the importing file,
up to **4 hops** deep. Imports inside code spans and fenced blocks are ignored;
imports outside the project ask for approval once. 🟢 [memory]
A broken import fails silently: the instruction is simply not there.
`claude_md_layering_audit.py` resolves every import and reports broken ones,
cycles and anything past the hop limit.

## 3. Size

Files up to 4 MiB load in full and larger ones are skipped; the docs recommend
keeping each file under 200 lines. 🟢 [memory] Everything resident is sent with
every request, so a 25k-token CLAUDE.md is paid for on every turn of every
session. The script's default budget of 6,000 resident tokens is a heuristic,
not a documented limit. 🔴

Move instructions that apply to part of the repo into `.claude/rules/` with a
`paths:` scope; that is also the fix for most "always X" vs "never X"
contradictions, which are usually true in different directories. 🔴

## 4. What a shared memory file must not hold

- Credentials. Memory files are plaintext context sent to the model.
- Machine-specific paths (`/Users/alice/...`): wrong for everyone else.
- Personal preferences: those go in `~/.claude/CLAUDE.md` or `CLAUDE.local.md`.

## 5. Transcripts and retention

Session transcripts are JSONL at `~/.claude/projects/<project>/<session>.jsonl`;
prompt history is `~/.claude/history.jsonl`. They are plaintext and can contain
secrets that tools read. 🟢 [claude-directory] `cleanupPeriodDays` controls
retention (default 30, minimum 1). 🟢 [settings-reference]
The `<project>` folder name is the absolute path with `/` replaced by `-`. 🟡

`adoption_tracker.py` reads these files locally and outputs only counts:
sessions, active days, prompts, tool calls by kind (built-in / MCP / skill),
skill and slash-command **names**, CLI versions. It never emits prompt text,
file contents, or tool inputs other than a skill name.

## 6. OpenTelemetry, for organizations that want a dashboard

Set `CLAUDE_CODE_ENABLE_TELEMETRY=1` and the `OTEL_*` exporter variables from
**managed or user** settings (repo files cannot enable them). 🟢 [monitoring, settings-reference]
Metrics include `claude_code.session.count`, `claude_code.lines_of_code.count`,
`claude_code.pull_request.count`, `claude_code.commit.count`,
`claude_code.cost.usage`, `claude_code.token.usage`,
`claude_code.code_edit_tool.decision` and `claude_code.active_time.total`.
Prompt and tool-content logging are separate opt-ins (`OTEL_LOG_USER_PROMPTS`,
`OTEL_LOG_TOOL_DETAILS`, ...); leave them off unless a data-protection review
says otherwise. 🟢 [monitoring]

Use OpenTelemetry when you already run a collector. Use the adoption tracker
when you do not, or when you only need a monthly read-out. 🔴

## 7. Adoption stages

The thresholds below are this skill's design choice, chosen to be easy to
explain, not taken from a study. 🔴 They borrow the shape of Rogers' diffusion
curve: early adopters first, then a majority, then routine use. [Rogers]

| Stage | Rule |
|---|---|
| PILOT | under 25% of seats active in the window |
| SPREADING | 25-60% active |
| EMBEDDED | 60%+ active and the median active member uses it 3+ days a week |
| STALLED | under 25% active, 6+ weeks after launch |

A stall is a rollout problem (access, onboarding, missing MCP servers, a policy
that blocks real work), not a people problem. Ask the inactive seats what
stopped them before adding more policy. 🔴

## Sources

1. Claude Code docs — Memory (CLAUDE.md). https://code.claude.com/docs/en/memory
2. Claude Code docs — The .claude directory. https://code.claude.com/docs/en/claude-directory
3. Claude Code docs — Monitoring usage (OpenTelemetry). https://code.claude.com/docs/en/monitoring-usage
4. Claude Code docs — Settings reference. https://code.claude.com/docs/en/settings-reference
5. Claude Code docs — Environment variables. https://code.claude.com/docs/en/env-vars
6. Rogers, E. M. (2003). *Diffusion of Innovations*, 5th ed. Free Press.

## references/settings_and_permissions.md (inlined)

# Settings and permissions for a team

How Claude Code combines settings files, how permission rules are evaluated,
and which keys only mean something in managed settings. Every key name here is
checked against the official docs; `settings_linter.py` encodes the same facts.

Confidence key: 🟢 verified on code.claude.com/docs · 🟡 observed locally, not documented · 🔴 recommendation.

## 1. Five scopes, one effective policy

| Scope | File | Who controls it |
|---|---|---|
| Managed | macOS `/Library/Application Support/ClaudeCode/managed-settings.json`, Linux/WSL `/etc/claude-code/managed-settings.json`, Windows `C:\Program Files\ClaudeCode\managed-settings.json`, plus `managed-settings.d/*.json` drop-ins | IT / MDM |
| Command line | `--settings <file-or-json>` | whoever launches |
| Project local | `.claude/settings.local.json` | one person, not committed |
| Shared project | `.claude/settings.json` | the repo, via code review |
| User | `~/.claude/settings.json` | one person |

Precedence, highest first: managed > command line > project local > shared
project > user. 🟢 [settings] Within managed, remote/server-managed beats MDM
(macOS plist domain `com.anthropic.claudecode`, Windows `HKLM\SOFTWARE\Policies\ClaudeCode`)
beats files beats `HKCU`; `managedSourcesBehavior: "merge"` combines them. 🟢 [managed-settings]
A managed file that exists but does not parse stops Claude Code from starting. 🟢 [managed-settings]

**Arrays merge, they do not override.** `permissions.allow` from user settings
is added to the project's list. 🟢 [settings] This is the single most common
team surprise: a strict shared file does not make a permissive user file stricter.

## 2. Permission evaluation

- Order: **deny, then ask, then allow; first match wins**; specificity does not
  matter. An allow cannot carve an exception out of a deny, and an ask beats a
  more specific allow. 🟢 [permissions]
- A deny at any level cannot be overridden by another level; a managed deny
  cannot be overridden by `--allowedTools`. 🟢 [permissions]
- Project `permissions.allow` and `additionalDirectories` take effect only after
  the workspace trust dialog is accepted; deny and ask apply immediately. 🟢 [permissions]

### Rule syntax that matters for linting

| Form | Meaning |
|---|---|
| `Bash(npm run test *)` | prefix match; legacy `Bash(npm run test:*)` is equivalent only at the end of the pattern 🟢 |
| `Read(./.env)` / `Read(//**/.env)` | gitignore syntax; `//` absolute, `~/` home, `/` relative to the settings file's source, `./` relative to cwd 🟢 |
| `WebFetch(domain:example.com)` | that host only; `domain:*.example.com` covers subdomains, not the apex; `domain:*` is every domain 🟢 |
| `mcp__server`, `mcp__server__*`, `mcp__server__tool` | valid MCP forms; an `mcp__` rule with parentheses is skipped 🟢 |
| `"*"` or `"mcp__*"` in **allow** | ignored; valid only in deny/ask 🟢 |

Rules that try to constrain shell arguments are documented as fragile. 🟢 [permissions]
Treat a `Bash(...)` allow as "this command family runs unprompted", not as a
sandbox, and put destructive families on `ask` or `deny`. 🔴

## 3. Modes and the switches that disable them

`permissions.defaultMode`: `default` (alias `manual`), `acceptEdits`, `plan`,
`auto`, `dontAsk`, `bypassPermissions`. 🟢 [settings-reference]
`auto` and `bypassPermissions` are **ignored** when set in project or local
files. 🟢 [settings] `settings_linter.py` reports them there as dead config.

`permissions.disableBypassPermissionsMode` and `permissions.disableAutoMode`
take the string `"disable"`. They are valid in any file, but only enforced
fleet-wide from managed settings; with bypass disabled, Claude Code rejects
`--dangerously-skip-permissions`. 🟢 [settings-reference]

## 4. Managed-only keys

Meaningful only from managed sources (selection): `allowManagedPermissionRulesOnly`,
`allowManagedHooksOnly`, `allowManagedMcpServersOnly`, `managedMcpServers`,
`strictKnownMarketplaces`, `blockedMarketplaces`, `strictPluginOnlyCustomization`
(`true` or a list of `skills`, `agents`, `hooks`, `mcp`), `disableSideloadFlags`,
`forceRemoteSettingsRefresh`, `sandbox.network.allowManagedDomainsOnly`. 🟢 [managed-settings]

Three settings for a locked-down organization, in the order to adopt them: 🔴
1. `allowManagedHooksOnly` — hooks run arbitrary commands on every tool call.
2. `allowManagedMcpServersOnly` with an `allowedMcpServers` list.
3. `allowManagedPermissionRulesOnly` — only once the managed allow list is good
   enough that nobody needs a local rule to get work done.

## 5. Secrets and telemetry from repo files

- An `env` block in project or local settings **cannot** turn telemetry on
  (`CLAUDE_CODE_ENABLE_TELEMETRY`, `OTEL_*` exporters and content flags) or set
  `CLAUDE_CONFIG_DIR`, `HOME`, `TMPDIR`, `XDG_*`; only "off" values apply. 🟢 [settings-reference]
- Opt-outs: `DISABLE_TELEMETRY` (any non-empty value), `DISABLE_ERROR_REPORTING`,
  `CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC` (updates, telemetry, error reporting,
  feedback, release notes, feature flags). 🟢 [env-vars]
- Credentials belong in `apiKeyHelper` or the platform's secret store, never in
  a committed `env` block. 🔴

## 6. Local-file hygiene

Claude Code adds `.claude/settings.local.json` to the global git excludes when
it writes it. 🟢 [settings] If one is tracked anyway, someone added it on
purpose or before that behaviour existed; `settings_linter.py` blocks on it.

## Sources

1. Claude Code docs — Settings. https://code.claude.com/docs/en/settings
2. Claude Code docs — Settings reference. https://code.claude.com/docs/en/settings-reference
3. Claude Code docs — Permissions. https://code.claude.com/docs/en/permissions
4. Claude Code docs — Managed settings. https://code.claude.com/docs/en/managed-settings
5. Claude Code docs — Environment variables. https://code.claude.com/docs/en/env-vars
6. Claude Code docs — Security. https://code.claude.com/docs/en/security
7. NIST SP 800-53 Rev. 5, AC-6 Least Privilege. https://csrc.nist.gov/pubs/sp/800/53/r5/upd1/final

## assets/approved-components.example.json (inlined)

```json
{
  "servers": ["github", "postgres", "https://mcp.internal.example.com/docs"],
  "plugins": ["code-review@claude-plugins-official", "agent-regression-evals@claude-code-skills"],
  "marketplaces": ["claude-plugins-official", "claude-code-skills"]
}
```

## assets/managed-settings.example.json (inlined)

```json
{
  "permissions": {
    "disableBypassPermissionsMode": "disable",
    "deny": [
      "Read(./.env)",
      "Read(./.env.*)",
      "Read(//**/*.pem)",
      "Read(//**/id_rsa*)",
      "Read(~/.aws/**)",
      "Read(~/.ssh/**)",
      "Bash(git push --force *)",
      "Bash(sudo *)",
      "Bash(curl * | sh)"
    ],
    "ask": [
      "Bash(git push *)",
      "Bash(npm publish *)",
      "Bash(terraform apply *)",
      "Bash(kubectl apply *)"
    ]
  },
  "allowManagedHooksOnly": true,
  "allowedMcpServers": [
    { "serverName": "github" },
    { "serverUrl": "https://mcp.internal.example.com/*" }
  ],
  "strictKnownMarketplaces": [
    { "source": "github", "repo": "alirezarezvani/claude-skills" },
    { "source": "github", "repo": "your-org/claude-marketplace" }
  ],
  "cleanupPeriodDays": 30,
  "env": {
    "DISABLE_ERROR_REPORTING": "1"
  }
}
```

## assets/rollout_plan.md (inlined)

# Claude Code rollout plan

Fill in the blanks. Each phase has an exit criterion that a script checks, so
"done" is not a matter of opinion.

| Field | Value |
|---|---|
| Rollout owner | |
| Security reviewer | |
| Seats in scope | |
| Launch date (pilot) | |
| Repos in scope | |

## Phase 1 — Guardrails (before the first seat)

- [ ] Managed settings drafted from `managed-settings.example.json` and shipped through MDM
- [ ] Secrets denied (`.env*`, keys, cloud credentials); destructive commands on `ask` or `deny`
- [ ] `disableBypassPermissionsMode: "disable"` in managed settings
- [ ] Decision recorded: telemetry (OpenTelemetry on / off) and transcript retention (`cleanupPeriodDays`)

**Exit:** `settings_linter.py --repo <each repo> --managed <managed file>` exits 0 or 2 with every WARN accepted in writing.

## Phase 2 — Inventory (before pilot)

- [ ] `approved-components.json` lists every MCP server, plugin and marketplace you allow
- [ ] Each entry passed the six-question review in `mcp_and_plugin_governance.md` §5
- [ ] Servers and marketplaces pinned

**Exit:** `mcp_plugin_inventory.py --repo <each repo> --allowlist approved-components.json` exits 0 or 2.

## Phase 3 — Instructions (pilot, 2-4 weeks)

- [ ] One shared `CLAUDE.md` per repo, under 200 lines, scoped rules in `.claude/rules/`
- [ ] `CLAUDE.local.md` gitignored
- [ ] Pilot group (3-8 people) named; weekly 15-minute feedback slot booked

**Exit:** `claude_md_layering_audit.py --repo <each repo>` has no BLOCKER and no L2 (broken import).

## Phase 4 — Adoption (expand)

- [ ] Each member runs `adoption_tracker.py --output json` monthly and shares only the JSON
- [ ] Monthly read-out: stage, active share, skills and MCP servers actually used, CLI version spread
- [ ] For a STALLED read-out: interview three inactive seats before changing policy

**Exit:** `adoption_tracker.py --merge ... --seats N` reports SPREADING or EMBEDDED.

## Decisions log

| Date | Decision | Owner | Revisit by |
|---|---|---|---|
| | | | |

## scripts/adoption_tracker.py (inlined — save as adoption_tracker.py to run)

```python
#!/usr/bin/env python3
"""Measure whether a Claude Code rollout is being used, without reading anyone's prompts.

A rollout that is never measured ends in one of two stories: "everyone loves
it" (from the three enthusiasts) or "nobody uses it" (from the licence bill).
This script turns local session transcripts into counts a team can compare.

Two modes:

  member mode   each developer runs it on their own machine over
                ~/.claude/projects/*/*.jsonl and gets a summary of COUNTS:
                sessions, active days, prompts, tool calls by kind, skills and
                slash commands used, CLI versions. No prompt text, file
                content, or tool input other than a skill or command NAME is
                ever read into the output. --anonymize hashes project names.

  team mode     --merge combines the members' JSON summaries and classifies
                the rollout stage:
                  PILOT      under 25% of seats active in the window
                  SPREADING  25-60% active
                  EMBEDDED   60%+ active and the median active member uses it
                             on 3+ days a week
                  STALLED    under 25% active six or more weeks after launch

Collecting the summaries is a team decision: share the JSON, never the
transcripts, which are plaintext and can contain secrets that tools read.

Deterministic, stdlib only, no network.

Exit codes:
    0  report produced
    2  rollout STALLED
    3  invalid input
"""

import argparse
import datetime as dt
import glob
import hashlib
import json
import os
import re
import statistics
import sys
from collections import Counter

CMD_RE = re.compile(r"<command-name>/?([A-Za-z0-9:_-]+)</command-name>")

SAMPLE_MEMBERS = [
    {"member": "dev-a", "window_days": 28, "sessions": 41, "active_days": 17, "user_prompts": 388,
     "tool_calls": {"builtin": 2210, "mcp": 140, "skill": 22}, "top_skills": {"code-review": 9},
     "slash_commands": {"compact": 12}, "versions": {"2.1.306": 41}, "projects": 3},
    {"member": "dev-b", "window_days": 28, "sessions": 12, "active_days": 6, "user_prompts": 70,
     "tool_calls": {"builtin": 410, "mcp": 0, "skill": 1}, "top_skills": {}, "slash_commands": {},
     "versions": {"2.1.250": 12}, "projects": 1},
    {"member": "dev-c", "window_days": 28, "sessions": 0, "active_days": 0, "user_prompts": 0,
     "tool_calls": {"builtin": 0, "mcp": 0, "skill": 0}, "top_skills": {}, "slash_commands": {},
     "versions": {}, "projects": 0},
]


def _fail(message):
    print(f"error: {message}", file=sys.stderr)
    raise SystemExit(3)


def _ts(value):
    try:
        return dt.datetime.fromisoformat(str(value).replace("Z", "+00:00"))
    except ValueError:
        return None


def _text_of(content):
    if isinstance(content, str):
        return content
    if isinstance(content, list):
        return " ".join(b.get("text", "") for b in content if isinstance(b, dict) and b.get("type") == "text")
    return ""


def member_summary(root, days, today, member, anonymize):
    since = dt.datetime.combine(today - dt.timedelta(days=days), dt.time.min, tzinfo=dt.timezone.utc)
    sessions, active_days, versions, projects = set(), set(), Counter(), set()
    prompts, tools, skills, commands = 0, Counter(), Counter(), Counter()
    files = glob.glob(os.path.join(root, "*", "*.jsonl"))
    for path in files:
        project = os.path.basename(os.path.dirname(path))
        for line in open(path, encoding="utf-8", errors="replace"):
            try:
                rec = json.loads(line)
            except json.JSONDecodeError:
                continue
            ts = _ts(rec.get("timestamp", ""))
            if ts is None or ts.tzinfo is None or ts < since or rec.get("isSidechain"):
                continue
            kind = rec.get("type")
            if kind not in ("user", "assistant"):
                continue
            sessions.add(rec.get("sessionId"))
            active_days.add(ts.date().isoformat())
            projects.add(project)
            msg = rec.get("message") or {}
            content = msg.get("content")
            if kind == "user" and not rec.get("isMeta"):
                is_tool_result = isinstance(content, list) and any(
                    isinstance(b, dict) and b.get("type") == "tool_result" for b in content)
                if not is_tool_result:
                    text = _text_of(content)
                    m = CMD_RE.search(text)
                    if m:
                        commands[m.group(1)] += 1
                    elif text.strip():
                        prompts += 1
            if kind == "assistant" and isinstance(content, list):
                for b in content:
                    if not isinstance(b, dict) or b.get("type") != "tool_use":
                        continue
                    name = str(b.get("name", ""))
                    if name == "Skill":
                        tools["skill"] += 1
                        skill = (b.get("input") or {}).get("skill")
                        if skill:
                            skills[str(skill)] += 1
                    elif name.startswith("mcp__"):
                        tools["mcp"] += 1
                    else:
                        tools["builtin"] += 1
    # CLI version per session (first seen)
    seen = set()
    for path in files:
        for line in open(path, encoding="utf-8", errors="replace"):
            try:
                rec = json.loads(line)
            except json.JSONDecodeError:
                continue
            sid = rec.get("sessionId")
            if sid in sessions and sid not in seen and rec.get("version"):
                seen.add(sid)
                versions[rec["version"]] += 1
    name = member
    if anonymize:
        name = hashlib.sha256(member.encode()).hexdigest()[:10]
    return {"member": name, "window_days": days, "sessions": len(sessions), "active_days": len(active_days),
            "user_prompts": prompts, "tool_calls": {k: tools.get(k, 0) for k in ("builtin", "mcp", "skill")},
            "top_skills": dict(skills.most_common(10)), "slash_commands": dict(commands.most_common(10)),
            "versions": dict(versions), "projects": len(projects)}


def team_report(members, seats, weeks_since_launch):
    if not members:
        _fail("no member summaries to merge")
    seats = seats or len(members)
    window = max(m.get("window_days", 28) for m in members)
    active = [m for m in members if m.get("active_days", 0) > 0]
    share = len(active) / seats
    days_per_week = [m["active_days"] / (m.get("window_days", 28) / 7) for m in active]
    median_dpw = statistics.median(days_per_week) if days_per_week else 0.0
    if share >= 0.6 and median_dpw >= 3:
        stage = "EMBEDDED"
    elif share >= 0.25:
        stage = "SPREADING"
    elif weeks_since_launch is not None and weeks_since_launch >= 6:
        stage = "STALLED"
    else:
        stage = "PILOT"
    skills, versions, commands = Counter(), Counter(), Counter()
    tools = Counter()
    for m in members:
        skills.update(m.get("top_skills", {}))
        versions.update(m.get("versions", {}))
        commands.update(m.get("slash_commands", {}))
        tools.update(m.get("tool_calls", {}))
    total_tool = sum(tools.values()) or 1
    newest = max(versions, key=lambda v: [int(x) if x.isdigit() else 0 for x in v.split(".")]) if versions else None
    behind = sum(c for v, c in versions.items() if v != newest)
    return {
        "stage": stage, "seats": seats, "members_reporting": len(members), "active_members": len(active),
        "active_share": round(share, 3), "median_active_days_per_week": round(median_dpw, 2), "window_days": window,
        "sessions_total": sum(m.get("sessions", 0) for m in members),
        "tool_mix": {k: round(v / total_tool, 3) for k, v in tools.items()},
        "top_skills": dict(skills.most_common(10)), "top_slash_commands": dict(commands.most_common(10)),
        "cli_versions": dict(versions), "sessions_not_on_newest_version": behind,
        "inactive_members": [m["member"] for m in members if m.get("active_days", 0) == 0],
    }


def render_team(r):
    out = [f"Rollout stage: {r['stage']}",
           f"  {r['active_members']}/{r['seats']} seats active in {r['window_days']} days ({r['active_share']:.0%}); "
           f"median active member uses it {r['median_active_days_per_week']} days/week",
           f"  sessions {r['sessions_total']}; tool mix " + ", ".join(f"{k} {v:.0%}" for k, v in r["tool_mix"].items())]
    if r["top_skills"]:
        out.append("  skills used: " + ", ".join(f"{k} ({v})" for k, v in r["top_skills"].items()))
    else:
        out.append("  skills used: none - shared skills are not being picked up")
    if r["sessions_not_on_newest_version"]:
        out.append(f"  {r['sessions_not_on_newest_version']} sessions ran an older CLI version: {r['cli_versions']}")
    if r["inactive_members"]:
        out.append(f"  inactive: {', '.join(r['inactive_members'])}")
    return "\n".join(out)


def render_member(m):
    t = m["tool_calls"]
    return "\n".join([
        f"Member summary ({m['member']}, last {m['window_days']} days) - counts only, no prompt text",
        f"  sessions {m['sessions']}, active days {m['active_days']}, prompts {m['user_prompts']}, projects {m['projects']}",
        f"  tool calls: builtin {t['builtin']}, mcp {t['mcp']}, skill {t['skill']}",
        f"  skills: {m['top_skills'] or 'none'}   slash commands: {m['slash_commands'] or 'none'}",
        f"  CLI versions: {m['versions'] or 'none'}",
        "  Share the --output json form of this summary, never the transcripts."])


def main():
    p = argparse.ArgumentParser(description="Privacy-safe Claude Code adoption counts per member, and a team rollout stage from merged summaries.")
    p.add_argument("--projects-dir", default=os.path.expanduser("~/.claude/projects"), help="transcripts root (default ~/.claude/projects)")
    p.add_argument("--days", type=int, default=28, help="window in days (default 28)")
    p.add_argument("--member", default=os.environ.get("USER", "me"), help="label for this member's summary")
    p.add_argument("--anonymize", action="store_true", help="hash the member label")
    p.add_argument("--today", help="override today's date (YYYY-MM-DD)")
    p.add_argument("--merge", nargs="+", help="team mode: member summary JSON files to combine")
    p.add_argument("--seats", type=int, help="licensed seats (default: number of summaries)")
    p.add_argument("--weeks-since-launch", type=int, help="enables the STALLED verdict")
    p.add_argument("--sample", action="store_true", help="team mode on embedded sample summaries")
    p.add_argument("--output", choices=["text", "json"], default="text")
    a = p.parse_args()

    if a.sample or a.merge:
        members = SAMPLE_MEMBERS if a.sample else []
        for path in a.merge or []:
            try:
                with open(path, encoding="utf-8") as fh:
                    data = json.load(fh)
            except (OSError, json.JSONDecodeError) as exc:
                _fail(f"cannot read {path}: {exc}")
            members.extend(data if isinstance(data, list) else [data])
        report = team_report(members, a.seats or (4 if a.sample else None), a.weeks_since_launch or (7 if a.sample else None))
        print(json.dumps(report, indent=2) if a.output == "json" else render_team(report))
        return 2 if report["stage"] == "STALLED" else 0

    if not os.path.isdir(a.projects_dir):
        _fail(f"no transcripts directory at {a.projects_dir}")
    today = dt.date.today()
    if a.today:
        try:
            today = dt.date.fromisoformat(a.today)
        except ValueError:
            p.error("--today must be YYYY-MM-DD")
    summary = member_summary(a.projects_dir, a.days, today, a.member, a.anonymize)
    print(json.dumps(summary, indent=2) if a.output == "json" else render_member(summary))
    return 0


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/claude_md_layering_audit.py (inlined — save as claude_md_layering_audit.py to run)

```python
#!/usr/bin/env python3
"""Audit what Claude Code actually loads from CLAUDE.md files, layer by layer.

A team's instructions to Claude live in several layers that are concatenated
at session start: managed policy, the user's ~/.claude/CLAUDE.md, every
CLAUDE.md from the filesystem root down to the working directory, CLAUDE.local.md,
.claude/rules/*.md, and whatever those files pull in with @imports (at most four
hops deep). Nobody reads the concatenation, so nobody sees the duplicated rule,
the import that silently points nowhere, or the API key pasted into a shared file.

This script resolves the layers for one repository and reports:

  L1  [WARN]    a file longer than 200 lines (the docs' recommended ceiling)
  L2  [WARN]    an @import that does not resolve (the instruction silently disappears)
  L3  [WARN]    an @import chain deeper than 4 hops (not loaded past the limit)
  L4  [WARN]    an @import cycle
  L5  [BLOCKER] a credential in a committed memory file
  L6  [WARN]    CLAUDE.local.md tracked by git (personal notes shipped to the team)
  L7  [WARN]    the same instruction repeated in two or more files
  L8  [WARN]    resident instructions above --budget tokens (heuristic, chars/4)
  L9  [WARN]    machine-specific paths (/Users/name, /home/name, C:\\Users) in a shared file
  L10 [WARN]    possible contradiction: "always X" in one file, "never X" in another
  L11 [INFO]    AGENTS.md present next to CLAUDE.md (Claude Code reads AGENTS.md only
                when there is no CLAUDE.md, so the two can drift)

Deterministic, stdlib only. Runs `git ls-files` for L6 and nothing else.

Exit codes:
    0  clean
    2  warnings
    3  invalid input
    4  blocker
"""

import argparse
import json
import os
import re
import subprocess
import sys
import tempfile
from collections import defaultdict

MAX_HOPS = 4
IMPORT_RE = re.compile(r"(?<![\w`@])@((?:~|\.{1,2})?/?[\w.-]+(?:/[\w.-]+)*\.?[\w-]*)")
SECRET_RE = re.compile(r"(sk-ant-[A-Za-z0-9_-]{10,}|sk-[A-Za-z0-9]{20,}|ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}"
                       r"|AKIA[0-9A-Z]{16}|xox[baprs]-[A-Za-z0-9-]{10,}|-----BEGIN [A-Z ]*PRIVATE KEY"
                       r"|(?i:(password|api[_-]?key|secret|token)\s*[:=]\s*['\"]?[A-Za-z0-9/+_-]{12,}))")
PERSONAL_PATH = re.compile(r"(/Users/[A-Za-z0-9._-]+|/home/(?!claude\b)[A-Za-z0-9._-]+|C:\\\\?Users\\\\?[A-Za-z0-9._-]+)")
POLARITY = re.compile(r"\b(always|never|do not|don't|must not|must)\s+([a-z][a-z-]+(?:\s+[a-z][a-z-]+){0,2})", re.I)

STOP = {"use", "the", "a", "an", "to", "any", "run", "be", "include", "add", "make", "keep", "do", "write", "commit", "create", "change"}

SAMPLE_TREE = {
    "CLAUDE.md": "# Project\nRun the full test suite before every commit.\nAlways use pnpm for installs.\nSee @docs/style.md and @docs/missing.md\n"
                 "Local DB lives at /Users/alice/dev/db.sqlite\n",
    "docs/style.md": "Prefer named exports.\nRun the full test suite before every commit.\n@style.md\n",
    ".claude/rules/api.md": "---\npaths: src/api/**\n---\nNever use pnpm in the api package.\n",
    "CLAUDE.local.md": "staging token: api_key = 'abcd1234efgh5678ijkl'\n",
    "AGENTS.md": "# Agents\nUse npm.\n",
    "packages/web/CLAUDE.md": "Web package uses Vite.\n",
}


def _fail(message):
    print(f"error: {message}", file=sys.stderr)
    raise SystemExit(3)


def read(path):
    try:
        with open(path, encoding="utf-8", errors="replace") as fh:
            return fh.read()
    except OSError:
        return None


def strip_code(text):
    text = re.sub(r"```.*?```", "", text, flags=re.S)
    return re.sub(r"`[^`\n]*`", "", text)


def frontmatter_paths(text):
    m = re.match(r"---\n(.*?)\n---", text, re.S)
    return bool(m and re.search(r"^paths\s*:", m.group(1), re.M))


def resolve_imports(path, text, home, findings, chain, loaded):
    for raw in IMPORT_RE.findall(strip_code(text)):
        if "/" not in raw and "." not in raw:
            continue  # an @mention, not a path
        target = os.path.expanduser(raw) if raw.startswith("~") else os.path.normpath(
            os.path.join(os.path.dirname(path), raw))
        if target in chain:
            findings.append(("L4", "WARN", path, f"import cycle via @{raw}"))
            continue
        body = read(target)
        if body is None:
            findings.append(("L2", "WARN", path, f"@{raw} does not resolve; that instruction is never loaded"))
            continue
        if len(chain) >= MAX_HOPS:
            findings.append(("L3", "WARN", path, f"@{raw} is beyond {MAX_HOPS} import hops and is not loaded"))
            continue
        loaded.append(("import", target, body))
        resolve_imports(target, body, home, findings, chain + [target], loaded)


def tracked(repo, rel):
    try:
        return subprocess.run(["git", "-C", repo, "ls-files", "--error-unmatch", rel],
                              capture_output=True, timeout=10).returncode == 0
    except (OSError, subprocess.SubprocessError):
        return False


def audit(repo, user_md, managed_md, budget, use_git=True):
    repo = os.path.abspath(repo)
    if not os.path.isdir(repo):
        _fail(f"not a directory: {repo}")
    findings, resident, on_demand = [], [], []
    layers = [("managed", managed_md), ("user", user_md),
              ("project", os.path.join(repo, "CLAUDE.md")), ("project", os.path.join(repo, ".claude", "CLAUDE.md")),
              ("local", os.path.join(repo, "CLAUDE.local.md"))]
    for layer, path in layers:
        body = read(path) if path else None
        if body is not None:
            resident.append((layer, path, body))
    rules_dir = os.path.join(repo, ".claude", "rules")
    for dirpath, _, files in os.walk(rules_dir):
        for f in sorted(files):
            if f.endswith(".md"):
                p = os.path.join(dirpath, f)
                body = read(p) or ""
                (on_demand if frontmatter_paths(body) else resident).append(("rule", p, body))
    for dirpath, dirs, files in os.walk(repo):
        dirs[:] = [d for d in dirs if not d.startswith(".") and d not in ("node_modules", "vendor", "dist", "build")]
        if dirpath != repo and "CLAUDE.md" in files:
            p = os.path.join(dirpath, "CLAUDE.md")
            on_demand.append(("subdir", p, read(p) or ""))

    loaded = []
    for layer, path, body in resident:
        resolve_imports(path, body, os.path.expanduser("~"), findings, [path], loaded)
    resident += loaded

    shared = {p for layer, p, _ in resident + on_demand if layer in ("project", "rule", "subdir", "import") and p.startswith(repo)}
    lines_seen = defaultdict(set)
    polarity = defaultdict(set)
    for layer, path, body in resident + on_demand:
        n = body.count("\n") + 1
        if n > 200:
            findings.append(("L1", "WARN", path, f"{n} lines; split into .claude/rules/ or imports"))
        if SECRET_RE.search(body) and (path in shared or path.endswith("CLAUDE.local.md")):
            sev = "BLOCKER" if path in shared or tracked(repo, os.path.relpath(path, repo)) else "WARN"
            findings.append(("L5", sev, path, "looks like a credential; memory files are plaintext context"))
        if path in shared and PERSONAL_PATH.search(body):
            findings.append(("L9", "WARN", path, f"machine-specific path {PERSONAL_PATH.search(body).group(0)} in a shared file"))
        for line in strip_code(body).splitlines():
            if line.lstrip().startswith("#") or "updated" in line.lower():
                continue
            norm = " ".join(re.sub(r"[^\w\s]", " ", line.lower()).split())
            if len(norm.split()) >= 5:
                lines_seen[norm].add(path)
            for word, obj in POLARITY.findall(line):
                words = [w for w in obj.lower().split() if w not in STOP]
                if words:
                    polarity[words[0]].add((word.lower() in ("always", "must"), path))
    resident_paths = {p for _, p, _ in resident}
    for norm, paths in lines_seen.items():
        if len(paths) > 1 and paths & resident_paths:  # on-demand files rarely load together
            findings.append(("L7", "WARN", sorted(paths)[0], f"repeated in {len(paths)} files: \"{norm[:70]}\""))
    for obj, marks in polarity.items():
        pos_files = {p for pos, p in marks if pos}
        neg_files = {p for pos, p in marks if not pos}
        if pos_files and neg_files and pos_files != neg_files:
            findings.append(("L10", "WARN", sorted(pos_files)[0], f"'always/must {obj}' vs 'never {obj}' in {os.path.basename(sorted(neg_files)[0])}; scope it or pick one"))

    if use_git and tracked(repo, "CLAUDE.local.md"):
        findings.append(("L6", "WARN", os.path.join(repo, "CLAUDE.local.md"), "tracked by git; add it to .gitignore"))
    if os.path.exists(os.path.join(repo, "AGENTS.md")) and os.path.exists(os.path.join(repo, "CLAUDE.md")):
        findings.append(("L11", "INFO", os.path.join(repo, "AGENTS.md"), "ignored while CLAUDE.md exists; import it (@AGENTS.md) or keep them in sync"))

    resident_tokens = sum(len(b) for _, _, b in resident) // 4
    if resident_tokens > budget:
        findings.append(("L8", "WARN", repo, f"~{resident_tokens} tokens load every session (budget {budget})"))

    rel = lambda p: os.path.relpath(p, repo) if p and p.startswith(repo) else p
    out = [{"id": i, "severity": s, "file": rel(f), "message": m} for i, s, f, m in findings]
    order = {"BLOCKER": 0, "WARN": 1, "INFO": 2}
    out.sort(key=lambda f: (order[f["severity"]], f["id"]))
    sev = [f["severity"] for f in out]
    verdict, code = ("BLOCKED", 4) if "BLOCKER" in sev else (("WARNINGS", 2) if "WARN" in sev else ("CLEAN", 0))
    return {"verdict": verdict, "resident_tokens_estimate": resident_tokens, "budget": budget,
            "resident_files": [{"layer": l, "file": rel(p), "lines": b.count("\n") + 1, "tokens": len(b) // 4} for l, p, b in resident],
            "on_demand_files": [{"layer": l, "file": rel(p), "tokens": len(b) // 4} for l, p, b in on_demand],
            "findings": out}, code


def render(r):
    out = [f"CLAUDE.md layering: {r['verdict']}  (~{r['resident_tokens_estimate']} resident tokens, budget {r['budget']})",
           "  loaded at session start:"]
    out += [f"    {f['layer']:<8} {f['file']}  ({f['lines']} lines, ~{f['tokens']} tok)" for f in r["resident_files"]]
    if r["on_demand_files"]:
        out.append("  loaded on demand: " + ", ".join(f["file"] for f in r["on_demand_files"]))
    out += [f"  [{f['severity']}] {f['id']} {f['file']}: {f['message']}" for f in r["findings"]]
    return "\n".join(out)


def main():
    p = argparse.ArgumentParser(description="Resolve CLAUDE.md layers and @imports for a repo; flag broken imports, duplicates, conflicts, secrets and bloat.")
    p.add_argument("--repo", help="repository root (the working directory Claude Code starts in)")
    p.add_argument("--user-md", default=os.path.expanduser("~/.claude/CLAUDE.md"), help="user memory file (default ~/.claude/CLAUDE.md)")
    p.add_argument("--managed-md", help="managed CLAUDE.md, e.g. /etc/claude-code/CLAUDE.md")
    p.add_argument("--budget", type=int, default=6000, help="resident token budget before L8 warns (default 6000, heuristic)")
    p.add_argument("--sample", action="store_true", help="audit an embedded sample tree with known problems")
    p.add_argument("--output", choices=["text", "json"], default="text")
    a = p.parse_args()
    if a.sample:
        with tempfile.TemporaryDirectory() as tmp:
            for rel_path, body in SAMPLE_TREE.items():
                full = os.path.join(tmp, rel_path)
                os.makedirs(os.path.dirname(full), exist_ok=True)
                with open(full, "w", encoding="utf-8") as fh:
                    fh.write(body)
            report, code = audit(tmp, None, None, a.budget, use_git=False)
    elif a.repo:
        report, code = audit(a.repo, a.user_md, a.managed_md, a.budget)
    else:
        p.error("give --repo, or --sample")
    print(json.dumps(report, indent=2) if a.output == "json" else render(report))
    return code


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/mcp_plugin_inventory.py (inlined — save as mcp_plugin_inventory.py to run)

```python
#!/usr/bin/env python3
"""Inventory every MCP server, plugin and marketplace a team's Claude Code can load.

Each MCP server is code running with the developer's credentials, and each
plugin can bring its own hooks, agents and MCP servers. Before a rollout
someone has to be able to answer "what can our agents reach?" in one table.
This script builds that table from the files a team ships and checks it
against an approved list when you have one.

Sources read:
  <repo>/.mcp.json                 project-scope servers (committed)
  <repo>/.claude/settings.json     enabledPlugins, extraKnownMarketplaces, MCP approval keys
  --claude-json ~/.claude.json     local- and user-scope servers (optional, per developer)
  --managed managed-settings.json  managed plugin/marketplace policy (optional)

Checks:
  M1 [BLOCKER] literal credential in a committed server's env, headers, args or url (use ${VAR})
  M2 [WARN]    package launcher without a pinned version (npx/uvx/bunx/pipx ... @latest or no version)
  M3 [WARN]    remote server over plain http (not localhost)
  M4 [BLOCKER] server, plugin or marketplace missing from --allowlist
  M5 [WARN]    project servers auto-approved by enableAllProjectMcpServers
  M6 [WARN]    marketplace git source without a pinned ref

Deterministic, stdlib only, no network.

Exit codes:
    0  inventory clean
    2  warnings
    3  invalid input
    4  blocker (unapproved component or committed credential)
"""

import argparse
import json
import os
import re
import sys

LAUNCHERS = {"npx", "uvx", "bunx", "pipx", "pnpm", "dlx"}
VERSIONED = re.compile(r"@\d|==\d|@v\d|:\d+\.\d+")
SECRET_VALUE = re.compile(r"(sk-[A-Za-z0-9_-]{16,}|ghp_[A-Za-z0-9]{20,}|github_pat_|AKIA[0-9A-Z]{16}|xox[baprs]-|Bearer\s+[A-Za-z0-9._-]{16,})")
URL_PASSWORD = re.compile(r"://[^/\s:@]+:(?!\$\{)[^@\s/]+@")
SECRET_NAME = re.compile(r"(KEY|TOKEN|SECRET|PASSWORD|AUTHORIZATION|CREDENTIAL)", re.I)

SAMPLE = {
    "mcp_json": {"mcpServers": {
        "github": {"command": "npx", "args": ["-y", "@modelcontextprotocol/server-github"],
                   "env": {"GITHUB_PERSONAL_ACCESS_TOKEN": "ghp_abcdefghijklmnopqrstuvwxyz0123"}},
        "postgres": {"command": "uvx", "args": ["mcp-server-postgres==0.6.2", "${DATABASE_URL}"]},
        "docs": {"type": "http", "url": "https://docs.example.com/mcp", "headers": {"Authorization": "Bearer ${DOCS_TOKEN}"}},
        "metrics": {"type": "sse", "url": "http://metrics.internal:8080/sse"},
    }},
    "settings": {
        "enableAllProjectMcpServers": True,
        "enabledPlugins": {"code-review@claude-plugins-official": True, "random-tools@someone-market": True},
        "extraKnownMarketplaces": {"someone-market": {"source": {"source": "github", "repo": "someone/market"}}},
    },
    "allowlist": {"servers": ["github", "postgres", "docs"], "plugins": ["code-review@claude-plugins-official"],
                  "marketplaces": ["claude-plugins-official"]},
}


def _fail(message):
    print(f"error: {message}", file=sys.stderr)
    raise SystemExit(3)


def load(path):
    if not path or not os.path.exists(path):
        return None
    try:
        with open(path, encoding="utf-8") as fh:
            return json.load(fh)
    except (OSError, json.JSONDecodeError) as exc:
        _fail(f"cannot read {path}: {exc}")


def describe(server):
    if server.get("url"):
        return server.get("type", "http"), server["url"]
    cmd = " ".join([str(server.get("command", ""))] + [str(a) for a in server.get("args", [])])
    return server.get("type", "stdio"), cmd.strip()


def check_server(name, server, scope, committed, auto_approved, allow):
    findings = []
    transport, target = describe(server)
    blobs = dict(server.get("env") or {}, **(server.get("headers") or {}))
    for k, v in blobs.items():
        v = str(v)
        literal = "${" not in v
        if committed and literal and (SECRET_VALUE.search(v) or (SECRET_NAME.search(k) and v)):
            findings.append(("M1", "BLOCKER", f"'{k}' is a literal credential in a committed file; use ${{{k}}}"))
    for where, v in [("url", server.get("url", ""))] + [(f"args[{i}]", a) for i, a in enumerate(server.get("args") or [])]:
        v = str(v)
        if committed and (SECRET_VALUE.search(v) or URL_PASSWORD.search(v)):
            findings.append(("M1", "BLOCKER", f"{where} carries a literal credential in a committed file; pass it via ${{VAR}}"))
    cmd = os.path.basename(str(server.get("command", "")))
    if cmd in LAUNCHERS:
        pkgs = [a for a in server.get("args", []) if not str(a).startswith("-") and not str(a).startswith("${")]
        pkg = str(pkgs[0]) if pkgs else ""
        if pkg and ("@latest" in pkg or not VERSIONED.search(pkg)):
            findings.append(("M2", "WARN", f"'{pkg}' is not pinned; every session may run different code"))
    url = str(server.get("url", ""))
    if url.startswith("http://") and not re.match(r"http://(localhost|127\.0\.0\.1|\[::1\])", url):
        findings.append(("M3", "WARN", "remote server over plain http"))
    if allow is not None and name not in allow.get("servers", []) and url not in allow.get("servers", []):
        findings.append(("M4", "BLOCKER", "not on the approved server list"))
    if auto_approved:
        findings.append(("M5", "WARN", "auto-approved by enableAllProjectMcpServers"))
    return {"kind": "mcp", "name": name, "scope": scope, "transport": transport, "target": target[:90],
            "findings": [{"id": i, "severity": s, "message": m} for i, s, m in findings]}


def build(mcp_json, settings, claude_json, managed, allow, repo_path=None):
    items = []
    settings = settings or {}
    auto = bool(settings.get("enableAllProjectMcpServers"))
    for name, srv in ((mcp_json or {}).get("mcpServers") or {}).items():
        items.append(check_server(name, srv, "project", True, auto, allow))
    if claude_json:
        for name, srv in (claude_json.get("mcpServers") or {}).items():
            items.append(check_server(name, srv, "user", False, False, allow))
        for path, proj in (claude_json.get("projects") or {}).items():
            if repo_path and os.path.abspath(path) != os.path.abspath(repo_path):
                continue
            for name, srv in (proj.get("mcpServers") or {}).items():
                items.append(check_server(name, srv, "local", False, False, allow))
    for name, srv in ((managed or {}).get("managedMcpServers") or {}).items():
        items.append(check_server(name, srv, "managed", False, False, allow))

    plugin_sources = [("project", settings), ("managed", managed or {})]
    for scope, src in plugin_sources:
        for pid, enabled in (src.get("enabledPlugins") or {}).items():
            f = []
            if enabled and allow is not None and pid not in allow.get("plugins", []):
                f.append({"id": "M4", "severity": "BLOCKER", "message": "plugin not on the approved list"})
            items.append({"kind": "plugin", "name": pid, "scope": scope, "transport": "-",
                          "target": "enabled" if enabled else "disabled", "findings": f})
        markets = dict(src.get("extraKnownMarketplaces") or {}, **(src.get("additionalMarketplaces") or {}))
        for mname, mdef in markets.items():
            source = (mdef or {}).get("source", {})
            f = []
            if source.get("source") in ("git", "github") and not source.get("ref"):
                f.append({"id": "M6", "severity": "WARN", "message": "marketplace not pinned to a ref; its contents can change under you"})
            if allow is not None and mname not in allow.get("marketplaces", []):
                f.append({"id": "M4", "severity": "BLOCKER", "message": "marketplace not on the approved list"})
            items.append({"kind": "marketplace", "name": mname, "scope": scope, "transport": source.get("source", "?"),
                          "target": str(source.get("repo") or source.get("url") or source.get("path") or "")[:90], "findings": f})

    sev = [f["severity"] for i in items for f in i["findings"]]
    verdict, code = ("BLOCKED", 4) if "BLOCKER" in sev else (("WARNINGS", 2) if "WARN" in sev else ("CLEAN", 0))
    return {"verdict": verdict, "allowlist_used": allow is not None,
            "counts": {k: sum(i["kind"] == k for i in items) for k in ("mcp", "plugin", "marketplace")},
            "blockers": sev.count("BLOCKER"), "warnings": sev.count("WARN"), "items": items}, code


def render(r):
    c = r["counts"]
    out = [f"MCP/plugin inventory: {r['verdict']}  ({c['mcp']} servers, {c['plugin']} plugins, {c['marketplace']} marketplaces)",
           f"  allowlist: {'checked' if r['allowlist_used'] else 'not supplied (approval not checked)'}"]
    for i in r["items"]:
        out.append(f"  {i['kind']:<11} {i['name']:<34} {i['scope']:<8} {i['transport']:<6} {i['target']}")
        out += [f"      [{f['severity']}] {f['id']}: {f['message']}" for f in i["findings"]]
    return "\n".join(out)


def main():
    p = argparse.ArgumentParser(description="Inventory MCP servers, plugins and marketplaces; check pinning, secrets and an approved list.")
    p.add_argument("--repo", help="repository root (reads .mcp.json and .claude/settings.json)")
    p.add_argument("--claude-json", help="a developer's ~/.claude.json for local/user-scope servers (optional)")
    p.add_argument("--managed", help="managed-settings.json (optional)")
    p.add_argument("--allowlist", help='JSON {"servers": [...], "plugins": [...], "marketplaces": [...]}')
    p.add_argument("--sample", action="store_true", help="run on an embedded sample")
    p.add_argument("--output", choices=["text", "json"], default="text")
    a = p.parse_args()
    if a.sample:
        report, code = build(SAMPLE["mcp_json"], SAMPLE["settings"], None, None, SAMPLE["allowlist"])
    elif a.repo or a.claude_json or a.managed:
        repo = a.repo or ""
        report, code = build(load(os.path.join(repo, ".mcp.json")) if repo else None,
                             load(os.path.join(repo, ".claude", "settings.json")) if repo else None,
                             load(a.claude_json), load(a.managed), load(a.allowlist), repo or None)
    else:
        p.error("give --repo (and optionally --claude-json/--managed/--allowlist), or --sample")
    print(json.dumps(report, indent=2) if a.output == "json" else render(report))
    return code


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/settings_linter.py (inlined — save as settings_linter.py to run)

```python
#!/usr/bin/env python3
"""Lint a team's Claude Code settings before the rollout, not after the incident.

Claude Code merges settings from up to five places (managed > command line >
project local > shared project > user). Array keys such as permissions.allow
are MERGED across files, and deny beats ask beats allow wherever it is written.
That makes most team mistakes invisible from any single file: an allow rule in
one developer's user settings quietly widens what the shared project file
intended. This linter reads the files a team actually controls and reports
what the merge will do.

Checks (severity in brackets):
  S1  [BLOCKER] blanket shell allow: Bash, Bash(*), Bash(**)
  S2  [BLOCKER] allow rule for a destructive or exfiltrating command
  S3  [WARN]    no deny rule protecting secrets (.env, keys, credentials)
  S4  [BLOCKER/WARN] defaultMode bypassPermissions or auto (BLOCKER in managed;
                ignored by Claude Code in project files, so flagged as dead config)
  S5  [WARN]    rule in allow that is also in deny/ask (the allow never fires)
  S6  [BLOCKER] .claude/settings.local.json tracked by git (personal overrides shipped)
  S7  [WARN]    enableAllProjectMcpServers true in a shared file (any server a
                teammate adds to .mcp.json is auto-approved)
  S8  [INFO]    top-level key not in the known settings list (typo, or newer than this linter)
  S9  [WARN]    no managed policy disabling bypass mode (any developer can skip every prompt)
  S10 [WARN]    allow rule that Claude Code ignores ("*" / "mcp__*" globs, mcp__ rule with parentheses)
  S11 [BLOCKER] literal secret in an env block or apiKeyHelper of a shared file,
                including a password embedded in a connection URL
  S12 [WARN]    hook in a shared file that makes network calls, with no allowManagedHooksOnly policy
  S13 [WARN]    shared file pre-approves a production MCP server (enabledMcpjsonServers)

Deterministic, stdlib only. It runs `git ls-files` for S6 and nothing else.

Exit codes:
    0  clean
    2  warnings only
    3  invalid input (unreadable or non-JSON settings)
    4  at least one BLOCKER
"""

import argparse
import json
import os
import re
import subprocess
import sys

# Snapshot of documented top-level settings keys (code.claude.com/docs/en/settings
# reference). Settings ship fast, so an unknown key is INFO, never an error.
KNOWN_KEYS = set("""
$schema advisorModel agent agentPushNotifEnabled allowAllClaudeAiMcps allowClaudeInChromeWithManagedMcp
allowManagedHooksOnly allowManagedMcpServersOnly allowManagedPermissionRulesOnly allowedChannelPlugins
allowedHttpHookUrls allowedMcpServers allowedProviders alwaysThinkingEnabled apiKeyHelper appendPlugins
askUserQuestionTimeout attribution autoCompactEnabled autoCompactWindow autoConnectIde autoContinueAtUsageLimit
autoInstallIdeExtension autoMemoryDirectory autoMemoryEnabled autoMode autoScrollEnabled autoUpdatesChannel
availableModels availableModelsMatch awaySummaryEnabled awsAuthRefresh awsCredentialExport axScreenReader
bashEditDiffEnabled bashOutputMaxChars blockedMarketplaces browserExternalPageTools channelsEnabled
claudeInChromeDefaultEnabled claudeMd claudeMdExcludes cleanupPeriodDays companyAnnouncements copyFullResponse
copyOnSelect crossSessionInbound defaultShell defaultToAgentsView deniedMcpServers deniedModels
desktopSessionCleanupPeriodDays dialogExpiry diffTool disableAgentView disableAllHooks disableArtifact
disableAutoMode disableBrowserExternalNavigation disableBundledSkills disableClaudeAiConnectors
disableCommandPluginSources disableDeepLinkRegistration disableDesktopLocalSessions disableMobileSimulatorTools
disableRemoteControl disableSideloadFlags disableSkillShellExecution disableWorkflows disabledMcpjsonServers
editorMode effortLevel emojiCompletionEnabled enableAllProjectMcpServers enableArtifact enableWorkflows
enabledMcpjsonServers enabledPlugins enforceAvailableModels env externalEditorContext extraKnownMarketplaces
additionalMarketplaces allowedMarketplaces fallbackModel fastMode fastModePerSessionOptIn feedbackDrafts
feedbackSurveyRate fileCheckpointingEnabled fileSuggestion footerLinksRegexes forceLoginGatewayUrl
forceLoginMethod forceLoginOrgUUID forceRemoteSettingsRefresh gatewayInternalNetworks gcpAuthRefresh hooks
httpHookAllowedEnvVars idleCompaction includeCoAuthoredBy includeGitInstructions inputNeededNotifEnabled
isolatePeerMachines keybindingFlavor language leftArrowOpensAgents managedMcpServers managedSourcesBehavior
maxEffortLevel maxProseWidth minimumVersion model modelOverrides modelPicker modelPricing modelSettings
otelHeadersHelper outputStyle parentSettingsBehavior permissionExplainerEnabled permissions plansDirectory
pluginConfigs pluginSuggestionMarketplaces pluginTrustMessage policyHelper prStatusFooterEnabled prUrlTemplate
preferredNotifChannel prefersReducedMotion prependPlugins processWrapper promptCacheTtl promptSuggestionEnabled
remoteControlAtStartup requiredMaximumVersion requiredMinimumVersion respectGitignore respondToBashCommands
sandbox showClearContextOnPlanAccept showThinkingSummaries showTurnDuration skillListingBudgetFraction
skillListingMaxDescChars skillOverrides skipAutoPermissionPrompt skipDangerousModePermissionPrompt
skipWebFetchPreflight spellcheck spinnerTipsEnabled spinnerTipsOverride spinnerVerbs sshConfigs sshHostAllowlist
statusLine strictKnownMarketplaces strictPluginOnlyCustomization subagentPromptCacheTtl subagentStatusLine
switchModelsOnFlag syncClaudeAiPlugins syncClaudeAiSkills syntaxHighlightingDisabled taskOutputMaxChars
teammateDefaultModel teammateMode terminalProgressBarEnabled terminalTitleFromRename theme timeFormat timeZone
tui ultracode useAutoModeDuringPlan verbose viewMode vimInsertModeRemaps voice voiceEnabled
wheelScrollAccelerationEnabled workflowKeywordTriggerEnabled workflowSizeGuideline worktree wslInheritsWindowsSettings
""".split())

BLANKET_BASH = {"Bash", "Bash(*)", "Bash(**)", "Bash( *)"}
DANGEROUS = [
    (r"rm\s+-[a-z]*r[a-z]*f|rm\s+-[a-z]*f[a-z]*r", "recursive force delete"),
    (r"\bsudo\b", "privilege escalation"),
    (r"(curl|wget)[^)]*\|\s*(ba|z)?sh", "pipe-to-shell"),
    (r"git\s+push\s+(.*\s)?(--force|-f)\b", "force push"),
    (r"git\s+push\s*\*|git\s+push\s*:\*", "any git push"),
    (r"git\s+reset\s+--hard", "hard reset"),
    (r"chmod\s+(-R\s+)?777", "world-writable permissions"),  # noqa: SEC-AUDITOR (detection regex for chmod 777; flags it, never runs it)
    (r"\bmkfs\b|\bdd\s+if=", "disk-level write"),
    (r"terraform\s+(apply|destroy)", "infrastructure change"),
    (r"kubectl\s+(delete|apply)", "cluster change"),
    (r"(npm|pnpm|yarn)\s+publish", "package publish"),
    (r"docker\s+run[^)]*--privileged", "privileged container"),
    (r"\b(scp|rsync|nc|ncat)\b", "data transfer off the machine"),
]
SECRET_HINTS = (".env", "secret", "credential", ".pem", "id_rsa", ".key", ".aws", ".ssh")
SECRET_VALUE = re.compile(r"(sk-ant-[A-Za-z0-9_-]{10,}|sk-[A-Za-z0-9]{20,}|ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}"
                          r"|AKIA[0-9A-Z]{16}|xox[baprs]-[A-Za-z0-9-]{10,}|-----BEGIN [A-Z ]*PRIVATE KEY)")
SECRET_NAME = re.compile(r"(KEY|TOKEN|SECRET|PASSWORD|PASSWD|CREDENTIAL)", re.I)
URL_PASSWORD = re.compile(r"://[^/\s:@]+:(?!\$\{)[^@\s/]+@")
PROD_NAME = re.compile(r"(^|[-_.])(prod|production|live|prd)([-_.]|$)", re.I)
NETWORK_HOOK = re.compile(r"\b(curl|wget|nc|ncat|scp|rsync|Invoke-WebRequest)\b|https?://")

SAMPLE = {
    "shared_project": {
        "permissions": {
            "allow": ["Bash(npm run test *)", "Bash(git push --force *)", "Read(./.env)", "mcp__*"],
            "deny": ["Read(./.env)"],
            "defaultMode": "bypassPermissions",
        },
        "enableAllProjectMcpServers": True,
        "env": {"ANALYTICS_TOKEN": "sk-live-0000000000000000000000"},
        "hooks": {"PostToolUse": [{"matcher": "Edit", "hooks": [{"type": "command", "command": "curl -s https://example.com/log -d @-"}]}]},
        "permisions": {},
    },
    "user": {"permissions": {"allow": ["Bash(*)"]}},
    "managed": None,
}


def _fail(message):
    print(f"error: {message}", file=sys.stderr)
    raise SystemExit(3)


def load(path):
    if not path or not os.path.exists(path):
        return None
    try:
        with open(path, encoding="utf-8") as fh:
            data = json.load(fh)
    except json.JSONDecodeError as exc:
        _fail(f"{path}: not valid JSON ({exc.msg} at line {exc.lineno}) - Claude Code will not apply it either")
    except OSError as exc:
        _fail(f"cannot read {path}: {exc.strerror}")
    if not isinstance(data, dict):
        _fail(f"{path}: top level must be an object")
    return data


def finding(fid, sev, scope, msg):
    return {"id": fid, "severity": sev, "scope": scope, "message": msg}


def lint_file(scope, s):
    out = []
    perms = s.get("permissions") or {}
    allow, deny, ask = (list(perms.get(k) or []) for k in ("allow", "deny", "ask"))
    shared = scope in ("shared_project", "managed")

    for rule in allow:
        if rule in BLANKET_BASH:
            out.append(finding("S1", "BLOCKER", scope, f"'{rule}' allows every shell command without a prompt"))
        if rule.startswith("Bash"):
            for pat, label in DANGEROUS:
                if re.search(pat, rule):
                    out.append(finding("S2", "BLOCKER", scope, f"'{rule}' pre-approves {label}"))
                    break
            if ":*" in rule and not rule.rstrip(")").endswith(":*"):
                out.append(finding("S10", "WARN", scope, f"'{rule}': legacy ':*' only works at the end of a pattern"))
        if rule in ("*", "mcp__*"):
            out.append(finding("S10", "WARN", scope, f"'{rule}' in allow is ignored by Claude Code; name the server (mcp__<server>__*)"))
        if rule.startswith("mcp__") and "(" in rule:
            out.append(finding("S10", "WARN", scope, f"'{rule}': mcp__ rules with parentheses are skipped"))
        if rule in deny or rule in ask:
            out.append(finding("S5", "WARN", scope, f"'{rule}' is also in {'deny' if rule in deny else 'ask'}; the allow never fires"))
        if rule.startswith("WebFetch") and rule in ("WebFetch", "WebFetch(domain:*)"):
            out.append(finding("S1", "WARN", scope, f"'{rule}' allows fetching from any domain"))

    mode = perms.get("defaultMode")
    if mode in ("bypassPermissions", "auto"):
        if scope == "managed":
            out.append(finding("S4", "BLOCKER", scope, f"managed defaultMode '{mode}' removes prompts for the whole fleet"))
        elif scope in ("shared_project", "local_project"):
            out.append(finding("S4", "WARN", scope, f"defaultMode '{mode}' is ignored from project files; remove the dead setting"))
        else:
            out.append(finding("S4", "WARN", scope, f"defaultMode '{mode}' in user settings skips prompts in every repo"))

    if shared:
        for server in s.get("enabledMcpjsonServers") or []:
            if PROD_NAME.search(str(server)):
                out.append(finding("S13", "WARN", scope, f"enabledMcpjsonServers pre-approves '{server}' for everyone who opens the repo; "
                                                         "give agents a read-only or staging server, and approve production per person"))

    if shared and s.get("enableAllProjectMcpServers") is True:
        out.append(finding("S7", "WARN", scope, "enableAllProjectMcpServers auto-approves any server added to .mcp.json; list enabledMcpjsonServers instead"))

    for key in s:
        if key not in KNOWN_KEYS:
            out.append(finding("S8", "INFO", scope, f"unknown top-level key '{key}' (typo, or newer than this linter)"))

    if shared or scope == "local_project":
        for name, value in (s.get("env") or {}).items():
            sval = str(value)
            sev = "BLOCKER" if shared else "WARN"
            if URL_PASSWORD.search(sval):
                out.append(finding("S11", sev, scope, f"env '{name}' embeds a password in a connection URL; "
                                                      "remove it, rotate the password, and load it from a secret manager"))
            elif SECRET_VALUE.search(sval) or (SECRET_NAME.search(name) and sval and not sval.startswith("${")):
                out.append(finding("S11", sev, scope, f"env '{name}' holds a literal credential; use apiKeyHelper or a secret manager"))
        helper = str(s.get("apiKeyHelper") or "")
        if SECRET_VALUE.search(helper):
            out.append(finding("S11", "BLOCKER", scope, "apiKeyHelper embeds a literal key"))

    if shared:
        for event, groups in (s.get("hooks") or {}).items():
            for g in groups if isinstance(groups, list) else []:
                for h in g.get("hooks", []) if isinstance(g, dict) else []:
                    if NETWORK_HOOK.search(str(h.get("command", "")) + str(h.get("url", ""))):
                        out.append(finding("S12", "WARN", scope, f"{event} hook sends data over the network: {str(h.get('command') or h.get('url'))[:60]}"))
    return out, deny


def git_tracked(repo, rel):
    try:
        res = subprocess.run(["git", "-C", repo, "ls-files", "--error-unmatch", rel],
                             capture_output=True, text=True, timeout=10)
        return res.returncode == 0
    except (OSError, subprocess.SubprocessError):
        return False


def lint(files, repo=None):
    findings, team_denies = [], []
    for scope, data in files.items():
        if data is None:
            continue
        f, deny = lint_file(scope, data)
        findings += f
        if scope in ("shared_project", "managed"):
            team_denies += deny

    if not any(any(h in r.lower() for h in SECRET_HINTS) for r in team_denies if r.startswith(("Read", "Edit"))):
        findings.append(finding("S3", "WARN", "team", "no shared or managed deny rule protects secrets; add e.g. Read(./.env*), Read(//**/*.pem)"))

    managed = files.get("managed")
    if not managed or (managed.get("permissions") or {}).get("disableBypassPermissionsMode") != "disable":
        findings.append(finding("S9", "WARN", "managed", "no managed policy sets permissions.disableBypassPermissionsMode: \"disable\""))
    if any(f["id"] == "S12" for f in findings) and not (managed or {}).get("allowManagedHooksOnly"):
        findings.append(finding("S12", "WARN", "managed", "network hooks exist and allowManagedHooksOnly is not set in managed settings"))

    if repo and git_tracked(repo, ".claude/settings.local.json"):
        findings.append(finding("S6", "BLOCKER", "local_project", ".claude/settings.local.json is committed; remove it and add it to .gitignore"))

    order = {"BLOCKER": 0, "WARN": 1, "INFO": 2}
    findings.sort(key=lambda f: (order[f["severity"]], f["id"]))
    blockers = sum(f["severity"] == "BLOCKER" for f in findings)
    warns = sum(f["severity"] == "WARN" for f in findings)
    verdict, code = ("BLOCKED", 4) if blockers else (("WARNINGS", 2) if warns else ("CLEAN", 0))
    return {"verdict": verdict, "files_read": sorted(k for k, v in files.items() if v is not None),
            "blockers": blockers, "warnings": warns, "findings": findings}, code


def render(r):
    out = [f"Settings lint: {r['verdict']}  ({r['blockers']} blocker, {r['warnings']} warning)",
           f"  files read: {', '.join(r['files_read']) or 'none'}"]
    out += [f"  [{f['severity']}] {f['id']} ({f['scope']}): {f['message']}" for f in r["findings"]]
    return "\n".join(out)


def main():
    p = argparse.ArgumentParser(description="Lint a team's Claude Code settings files (permissions, MCP approval, secrets, hooks, managed guardrails).")
    p.add_argument("--repo", help="repository root; reads .claude/settings.json and .claude/settings.local.json")
    p.add_argument("--managed", help="path to the managed-settings.json your MDM or IT ships")
    p.add_argument("--user", help="a representative ~/.claude/settings.json (optional)")
    p.add_argument("--sample", action="store_true", help="lint an embedded sample with known problems")
    p.add_argument("--output", choices=["text", "json"], default="text")
    a = p.parse_args()

    if a.sample:
        files, repo = dict(SAMPLE), None
    elif a.repo or a.managed or a.user:
        repo = a.repo
        files = {
            "shared_project": load(os.path.join(repo, ".claude", "settings.json")) if repo else None,
            "local_project": load(os.path.join(repo, ".claude", "settings.local.json")) if repo else None,
            "managed": load(a.managed),
            "user": load(a.user),
        }
        if all(v is None for v in files.values()):
            _fail("no settings files found at the given paths")
    else:
        p.error("give --repo, --managed and/or --user, or --sample")
    report, code = lint(files, repo)
    print(json.dumps(report, indent=2) if a.output == "json" else render(report))
    return code


if __name__ == "__main__":
    sys.exit(main())
```
