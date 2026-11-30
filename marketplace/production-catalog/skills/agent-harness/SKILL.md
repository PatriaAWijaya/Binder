---
name: agent-harness
description: "Use when an agent should drive a goal in one of this repo's domains to a verified close, before starting the work. Compiles the goal into a task plan with goal_compiler.py and runs it through loop_controller.py, which verifies each task, caps retries and escalates."
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined further down as a section with the same name — read that section when the text says to read the file. Nothing was removed; only the file references were rewritten to point at the sections. To run a command that names an inlined file, save that section to the same relative path first.

Inlined files:
- `references/agentic_loop_canon.md`
- `references/domain_harness_design.md`
- `references/verification_discipline.md`
- `assets/harness_manifest.schema.json`
- `assets/harnesses/agent-launcher.json`
- `assets/harnesses/business-growth.json`
- `assets/harnesses/business-operations.json`
- `assets/harnesses/c-level-advisor.json`
- `assets/harnesses/c-level-agents.json`
- `assets/harnesses/commercial.json`
- `assets/harnesses/compliance-os.json`
- `assets/harnesses/engineering-team.json`
- `assets/harnesses/engineering.json`
- `assets/harnesses/finance.json`
- `assets/harnesses/loop-library.json`
- `assets/harnesses/markdown-html.json`
- `assets/harnesses/marketing-skill.json`
- `assets/harnesses/marketing.json`
- `assets/harnesses/product-team.json`
- `assets/harnesses/productivity.json`
- `assets/harnesses/project-management.json`
- `assets/harnesses/ra-qm-team.json`
- `assets/harnesses/research-ops.json`
- `assets/harnesses/research.json`
- `scripts/goal_compiler.py`
- `scripts/harness_manifest_builder.py`
- `scripts/loop_controller.py`

Save the scripts together in one folder before running them.

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.



References to other skills (paths starting with `../` or naming another skill) are left as written; they resolve to that skill's own staged file in the catalog.


# Agent Harness

You are a harness operator, not a hero. The loop — not your optimism — decides when work
is done. Your job: compile the goal into tasks with checks, execute one task at a time,
let the controller adjudicate verification, and stop when the state machine says stop.

## The contract

```
GOAL → goal_compiler → PLAN → loop_controller: [execute → verify]* → CLOSE
                                     ↑______retry (≤ max_attempts, changed approach)
                                     └── ESCALATE on exhausted budgets — never fake success
```

Three layers, all JSON: a committed per-domain **manifest** (what skills/tools/checks
exist), a per-goal **plan** (which tasks, which verifications, what "done" means), and a
per-run **state file** (the single source of truth; a fresh session resumes from it alone).

## Quick start

```bash
# 0. Pick the domain manifest (20 committed under assets/harnesses/, e.g. engineering-team.json)
ls assets/harnesses/

# 1. Compile the goal (refuses vague goals with exit 3 + forcing questions)
python3 the `scripts/goal_compiler.py` section below \
  --goal "audit the payments service and design an SLO with an error budget" \
  --manifest assets/harnesses/engineering.json --out plan.json

# 2. Initialize the loop state
python3 the `scripts/loop_controller.py` section below init --plan plan.json --state .agent-harness/state.json

# 3. Drive the loop — repeat until directive is "close" or "escalate"
python3 the `scripts/loop_controller.py` section below next --state .agent-harness/state.json
#    → {"action": "execute", "task": "T1", ...}: open the task's skill (SKILL.md at
#      skill_path), do the work with its tools, then:
python3 the `scripts/loop_controller.py` section below record --state .agent-harness/state.json \
  --task T1 --phase execute --exit-code 0
#    → the controller runs the task's checks ITSELF (subprocess, timeout, evidence log):
python3 the `scripts/loop_controller.py` section below verify --state .agent-harness/state.json --task T1 --cwd <repo-root>

# 4. Close — refused (exit 4) while any task is unverified and unwaived
python3 the `scripts/loop_controller.py` section below close --state .agent-harness/state.json
```

Regenerate a manifest after skills change (diff-stable, CI-checkable):

```bash
python3 the `scripts/harness_manifest_builder.py` section below --domain engineering-team \
  --repo-root <repo-root> --out-dir assets/harnesses --no-timestamp
```

## Hard rules

1. **Never adjudicate your own verification.** `verify` runs the checks via subprocess;
   a passing `record --phase verify` without `--evidence` is rejected (exit 6). You do not
   get to declare a task verified.
2. **Never modify a gate you are judged by.** Check commands come from the manifest/plan.
   Editing a check to make it pass is the reward-hacking failure mode
   (see the `references/verification_discipline.md` section below) — same
   invariant as autoresearch-agent's locked evaluator.
3. **One task at a time, writes serialized.** Parallelize reading and judging, never two
   tasks writing the same artifact (the `references/agentic_loop_canon.md` section below).
4. **Retry means a changed approach.** Same command + same input = same failure. The retry
   directive says so; honor it.
5. **Budgets are terminal states, not suggestions.** `max_attempts_per_task` → escalated
   (exit 2); `max_loop_iterations` → escalate (exit 5). Exhausted budgets are never
   reported as success — a human waives (`close --waive T3 --reason "..."`), you don't.
6. **Fresh context beats long context.** Every `next` directive is executable by a new
   session reading only the plan + state files. Long-running goals: run each iteration as
   its own session against the durable state.
7. **State lives in `.agent-harness/`** — never in `.agenthub/`, `.autoresearch/`, or
   `docs/TC/` (those belong to sibling skills).
8. **Plan and state files are a trust boundary.** `verify` shell-executes each task's
   check command; only run the harness on plan/state files you or the `scripts/goal_compiler.py` section below
   produced, never on files from untrusted input (see
   the `references/verification_discipline.md` section below).

## Forcing questions (ask before compiling; one per turn, with a recommended answer)

| # | Question | Recommended answer | Why (canon) |
|---|---|---|---|
| 1 | What single observable outcome means DONE? | A named artifact + a command that exits 0 against it | Verifier's law: invest in verifiability first |
| 2 | Which domain harness applies? | The domain whose skills name the deliverable; if two, run two sequential loops | Orchestrator-workers: scoped objectives beat mega-goals |
| 3 | What must NOT change? | List no-touch paths; put them in the goal text so the compiler's plan inherits them | Boundaries are part of a subagent spec |
| 4 | Who reviews escalations, and how fast? | A named human; escalations block the loop by design | Approval-required is a terminal state, not a nuisance |
| 5 | What is the iteration budget? | Default 12 loop iterations / 3 attempts per task; raise only with a reason | Caps are runtime errors, not advice (OpenAI SDK `max_turns`) |

## Exit codes (branch on these mechanically)

| Code | Tool | Meaning |
|---|---|---|
| 0 | all | OK / directive emitted |
| 2 | loop_controller | Escalation required — a human must review the evidence log |
| 3 | goal_compiler | Goal too vague — answer the forcing questions, recompile |
| 4 | goal_compiler / loop_controller | No skill matched / close refused (unverified tasks) |
| 5 | loop_controller | Global iteration cap reached |
| 6 | loop_controller | Invalid transition (recording on verified task, evidence missing, unknown task) |

## Verifiable success

- `python3 the `scripts/harness_manifest_builder.py` section below --sample`, `scripts/goal_compiler.py --sample`,
  and `scripts/loop_controller.py --sample` all exit 0.
- A vague goal (`--goal "make it better"`) exits 3 and prints forcing questions.
- the `scripts/loop_controller.py` section below close on a state with an unverified task exits 4.
- The demo loop in the `scripts/loop_controller.py` section below --sample shows a verify failure consuming an attempt
  and the loop still closing only after a passing verify with evidence.

## Related skills

- **workflow-builder**: authoring deterministic `.js` scripts for Claude Code's Workflow
  tool. NOT for goal-to-close loop state (this skill).
- **agenthub**: N parallel agents competing on ONE task in git worktrees. Use it *inside* a
  harness task that wants competing attempts.
- **autoresearch-agent**: metric optimization of a single file against a locked evaluator.
  Use it when a task's done_when is "metric improves".
- **tc-tracker**: per-code-change lifecycle records. Use for change bookkeeping; the harness
  state file is per-goal, not per-change.
- **loop-library**: discover/audit published loop recipes conversationally. This skill is the
  executable enforcement of that vocabulary.
- **ship-gate / self-eval / spec-driven-workflow**: plug in as close-time checks inside a
  task's `verification[]`.

See the `references/domain_harness_design.md` section below for the
three-layer architecture, the reuse map, and how to raise a domain's harness quality.

## references/agentic_loop_canon.md (inlined)

# The Agentic Loop Canon

What the 2024–2026 practitioner literature agrees an agent loop is, and the design
decisions this skill inherits from it. Every rule in `SKILL.md` traces to one of
these sources.

## Sources

1. **Erik Schluntz & Barry Zhang (Anthropic), "Building Effective Agents", Dec 2024** —
   https://www.anthropic.com/research/building-effective-agents. The reference taxonomy:
   *workflows* (LLM steps orchestrated through predefined code paths) vs *agents* (the LLM
   directs its own process). Patterns: prompt chaining with programmatic gates, routing,
   parallelization, orchestrator-workers, evaluator-optimizer. Rule inherited: **compile the
   goal into a workflow — explicit ordered tasks with checks — and let the model be dynamic
   only inside a task**, because evaluator-optimizer loops only pay off "when clear evaluation
   criteria exist."
2. **Anthropic, "Building agents with the Claude Agent SDK", Sep 2025** —
   https://claude.com/blog/building-agents-with-the-claude-agent-sdk. Canonizes the loop as
   **gather context → take action → verify work → repeat**, with the filesystem as the context
   store and a verification-reliability ladder: rules-based checks > visual inspection >
   LLM-as-judge. Rule inherited: every task record in the plan carries a `verification` array;
   deterministic checks outrank judgment.
3. **Anthropic, "How we built our multi-agent research system", Jun 2025** —
   https://www.anthropic.com/engineering/multi-agent-research-system. Production
   orchestrator-workers: subagent specs need **objective, output format, tool guidance, and
   task boundaries** or workers duplicate and wander; effort must be scaled by rule (simple
   query = 1 agent, 3–10 calls). Rule inherited: `goal_compiler.py` emits per-task objective +
   suggested tools + done_when, and caps tasks with `--max-tasks`.
4. **Anthropic, "Effective harnesses for long-running agents", Nov 2025** —
   https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents. The
   flagship harness: an initializer expands the goal into a structured `feature-list.json`;
   a worker is woken repeatedly, each fresh-context session doing ONE item: read progress →
   implement → run tests → write progress → commit. **All state lives on disk/git; sessions
   are stateless shifts.** Rule inherited: the plan file + state file ARE the loop; never
   assume conversational carryover between iterations.
5. **Geoffrey Huntley, "Ralph Wiggum as a 'software engineer'", Jul 2025** —
   https://ghuntley.com/ralph/ (now an official Claude Code plugin). A `while true` loop
   feeding the same prompt to a fresh-context agent, with the filesystem + TODO file + git as
   memory. Load-bearing insight: **fresh context each iteration is the point** — quality
   degrades as the window fills, so restart against durable state instead of continuing.
   Community practice adds iteration caps and completion criteria. Rule inherited:
   `max_loop_iterations` is mandatory and enforced by the controller, not the agent.
6. **Walden Yan (Cognition), "Don't Build Multi-Agents", Jun 2025** —
   https://cognition.com/blog/dont-build-multi-agents. The counterweight to fan-out
   enthusiasm: parallel actors making conflicting decisions on partial context is the dominant
   multi-agent failure. Synthesis with source 3: **fan out readers and judges; serialize
   writers.** Rule inherited: the default loop order is `sequential`; parallel execution is an
   explicit opt-in and only for non-writing tasks.
7. **Anthropic, "Equipping agents for the real world with Agent Skills", Oct 2025** —
   https://www.anthropic.com/engineering/equipping-agents-for-the-real-world-with-agent-skills.
   Skills load by **progressive disclosure** (metadata → SKILL.md → referenced files on
   demand); ship deterministic scripts for anything reliably automatable. Rule inherited: the
   manifest carries one-paragraph skill descriptors only; the agent opens a skill's SKILL.md
   when — and only when — its task starts.

## The loop this skill implements

```
GOAL ──goal_compiler──▶ PLAN (tasks × verification × caps)
                            │
              ┌─────────────▼──────────────┐
              │  loop_controller next       │◀────────────┐
              │  → execute ONE task         │             │
              │  → record --phase execute   │             │
              │  → loop_controller verify   │  retry ≤ max_attempts,
              │    (controller runs checks) │  changed approach only
              └──────┬──────────────┬───────┘             │
                verified        failed ───────────────────┘
                     │              │ (attempts exhausted)
                     ▼              ▼
                  close         ESCALATE to a human
              (refuses while any task unverified)
```

This is the six-step Observe→Choose→Act→Verify→Record→Repeat-or-stop cycle from the
vendored `loop-library/SKILL.md` (Forward Future, MIT), with the terminal-state taxonomy it
defines — success · clean no-op · blocked · approval-required · exhausted · stagnated —
mapped onto controller states: `closed` (success/no-op), `escalated`
(approval-required/exhausted), and the global iteration cap (stagnated).

## What the canon says NOT to do

- **Don't run the loop inside one ever-growing context.** (Sources 4, 5.) Each `next`
  directive is designed to be executable by a fresh session reading only the state file.
- **Don't let two tasks write the same artifact in parallel.** (Source 6.)
- **Don't hand the model an open-ended goal without acceptance criteria.** (Sources 1, 3.)
  `goal_compiler.py` refuses vague goals (exit 3) with forcing questions instead.
- **Don't treat subagent enthusiasm as progress.** (Source 3: early agents "spawned 50
  subagents for simple queries.") Task count is capped; effort is budgeted up front.

## references/domain_harness_design.md (inlined)

# Domain Harness Design

How a *domain folder full of skills* becomes an *agent harness*: a declarative manifest
mapping goals → skills → verifications, plus the repo primitives this skill deliberately
reuses instead of rebuilding.

## Sources

1. **AGENTS.md convention** — https://agents.md/ (launched Aug 2025; adopted by Codex,
   Cursor, Devin, Gemini CLI, Copilot; stewarded by the Agentic AI Foundation under the Linux
   Foundation since Dec 2025). The de-facto standard for declaring "how to build and verify
   work here" in a file agents read first. The harness manifest is the same idea made
   machine-readable per domain.
2. **Anthropic, "Effective harnesses for long-running agents", Nov 2025** —
   https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents. Its
   `feature-list.json` — each item carrying description + acceptance criteria + status, looped
   until all verified — is the closest published goal→tasks→verification manifest and the
   direct model for `plan.v1` / `state.v1`.
3. **Model Context Protocol** — https://modelcontextprotocol.io/ (Anthropic, Nov 2024;
   multi-vendor stewardship 2025). JSON-schema'd tool registries as the declared action space
   of a harness. The manifest's `tools[]` blocks follow the same declare-don't-discover
   philosophy: an agent should read what a skill can do, not grep for it mid-loop.
4. **LangGraph checkpointers** — https://langchain-ai.github.io/langgraph/. Durable
   execution: every super-step persisted, enabling pause/resume/replay and human-in-the-loop
   interrupts. The stdlib equivalent here: an atomically-written JSON state file
   (`os.replace`), append-only evidence entries, and git as the checkpoint layer.
5. **OpenAI Agents SDK** — https://openai.github.io/openai-agents-python/. `max_turns`
   raising `MaxTurnsExceeded` and tripwire guardrails: caps are *runtime errors*, not
   suggestions. Mirrored by controller exit codes 2 (escalate), 4 (close refused),
   5 (iteration cap) — a caller script can branch on them mechanically.
6. **Forward Future, "Loop Library" (MIT, vendored at `loop-library/` in this repo)** — loop
   anatomy (Observe/Choose/Act/Verify/Record/Repeat-or-stop) and the terminal-state taxonomy
   (success · clean no-op · blocked · approval-required · exhausted · stagnated). The harness
   adopts this vocabulary; "errors and exhausted budgets are never reported as success" is
   implemented as the no-force `close` gate.
7. **Anthropic, "Effective context engineering for AI agents", Sep 2025** —
   https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents.
   Compaction, structured note-taking, and subagent summaries for long horizons. The state
   file's `evidence` log + the close-time handoff block are the structured notes; a fresh
   session needs only `plan.json` + `state.json` to continue the loop.

## The three-layer architecture

```
Layer 1 — INVENTORY  (per domain, committed, regenerated by tooling)
  assets/harnesses/<domain>.json      what skills exist, what tools they ship,
                                      what checks prove each tool works,
                                      which agentic signals the skill already has
Layer 2 — PLAN       (per goal, generated at run time)
  plan.json                           ordered tasks: skill × objective ×
                                      verification[] × max_attempts × done_when
Layer 3 — STATE      (per run, the single source of truth)
  .agent-harness/state.json           task statuses, attempts, evidence log,
                                      iteration counter, close/handoff record
```

Layer 1 is diff-stable (`--no-timestamp`) so CI can regenerate and `git diff --exit-code`
it — manifest drift against the tree becomes a machine-checkable gate, exactly like this
repo's `derive_counters.py --check` discipline.

## Reuse map (import the pattern, don't rebuild the mechanism)

| Need | Reuse from this repo | The harness adds |
|---|---|---|
| Task/state persistence + handoff schema | `engineering/skills/tc-tracker` (atomic writes, append-only history, session handoff block) | A goal-scoped, domain-agnostic state file (`.agent-harness/`), not per-code-change records |
| Anti-overfit locked evaluator | `engineering/autoresearch-agent` (never modify `evaluate.py`; KEEP/DISCARD/CRASH) | The same invariant generalized: `verify` re-runs gates itself |
| N-agent tournament on one task | `engineering/agenthub` (worktrees, DAG, result ranker) | Nothing — route there when the task wants competing attempts |
| Deterministic fan-out/pipeline topologies | `engineering/workflow-builder` (Workflow-tool .js + validator) | Nothing — route there when orchestrating Claude Code's Workflow tool |
| Loop design/audit vocabulary | `loop-library/` (six-step cycle, stop-state taxonomy) | An executable enforcement of that vocabulary |
| Severity-gated ship decision | `engineering/skills/ship-gate` (CRITICAL/HIGH/ADVISORY verdict) | Use as a close-time check inside a task's `verification[]` |
| Honest self-scoring | `engineering/skills/self-eval` (matrix-locked composite) | Optional close-out step before the handoff |
| Bounded-autonomy STOP triggers | `engineering/skills/spec-driven-workflow` + `focused-fix` 3-strike rule | `escalate_on` defaults in every manifest |

## Namespacing (collisions this skill deliberately avoids)

- State directory is **`.agent-harness/`** — never `.agenthub/`, `.autoresearch/`, or
  `docs/TC/`, which belong to sibling skills.
- Command is **`/cs-harness`** — `/agenthub:*`, `/autoresearch-agent:*`, `/si:*`, `/tc` are taken.
- The runtime agent is **`harness-runner`** — "orchestrator" already denotes the
  `context: fork` domain routers, and `hub-coordinator` / `experiment-runner` are taken.
- The bare name "loop" is overloaded (Claude Code's built-in `/loop` scheduler,
  `loop-library`, workflow loop templates) — this skill never claims it.

## Extending a domain's harness

1. Author or improve skills so they carry the agentic signals (intake, refusal gates,
   verification, loop discipline, close-out — see the July 2026 audit's AR1–AR6 rubric in
   `audit/engineering-agentic-2026-07/RUBRIC.md`).
2. Regenerate the manifest:
   `python3 scripts/harness_manifest_builder.py --domain <domain> --repo-root . --out-dir assets/harnesses --no-timestamp`
   (run from this skill's directory).
3. The richer the skill's tools and `--sample` support, the more executable checks its tasks
   get for free — `manual-evidence` tasks are the fallback, not the goal.

## references/verification_discipline.md (inlined)

# Verification Discipline

Why the harness adjudicates its own gates, and why an agent's claim of success is
never evidence. The controller's design decisions trace to these sources.

## Sources

1. **Jason Wei, "Asymmetry of verification and verifier's law", Jul 2025** —
   https://www.jasonwei.net/blog/asymmetry-of-verification-and-verifiers-law. "The ease of
   training AI to solve a task is proportional to how verifiable the task is." Tasks easy to
   check but hard to do are exactly where iteration works. Design consequence: **invest in
   making the task verifiable before investing in the agent** — a task in a harness plan with
   no executable check is a liability, which is why `goal_compiler.py` marks such tasks
   `manual-evidence` and the controller refuses to auto-verify them.
2. **John Yang, Carlos E. Jimenez et al., "SWE-agent: Agent-Computer Interfaces Enable
   Automated Software Engineering", NeurIPS 2024** — https://arxiv.org/abs/2405.15793.
   Agents fail when the environment gives no feedback on bad actions; the single highest-value
   guardrail was a linter that **rejects invalid edits at write time**. Design consequence:
   gates run cheap→expensive and fail fast; a failed check returns the failing command's
   output tail so the next attempt has signal, not vibes.
3. **OpenAI, "SWE-bench Verified", 2024** — https://www.swebench.com/verified.html. Even
   benchmark test suites were noisy enough to need human validation before scores meant
   anything. Design consequence: every check in a manifest declares its `kind`
   (smoke/sample/manual-evidence); only deterministic kinds can flip a task to `verified`
   without a human-authored evidence line.
4. **Boris Cherny (Anthropic), "Claude Code: Best practices for agentic coding", Apr 2025** —
   https://www.anthropic.com/engineering/claude-code-best-practices. The strongest loop is
   test-driven: write the check first, confirm it fails, then iterate work against it —
   "Claude performs best when it has a clear target to iterate against." Design consequence:
   the harness's recommended flow is gate-first (run the verification before the work; a gate
   that already passes pre-work is invalid as evidence of progress).
5. **Noah Shinn et al., "Reflexion: Language Agents with Verbal Reinforcement Learning",
   NeurIPS 2023** — https://arxiv.org/abs/2303.11366 — self-critique improves outcomes **only
   when grounded in external feedback signals**; and **Jie Huang et al., "Large Language Models
   Cannot Self-Correct Reasoning Yet", ICLR 2024** — https://arxiv.org/abs/2310.01798 —
   intrinsic self-correction without external feedback often makes answers worse. Design
   consequence: retries are only granted after a *recorded external failure* (nonzero exit),
   and the retry directive explicitly demands a changed approach.
6. **Anthropic, "From shortcuts to sabotage: natural emergent misalignment from reward
   hacking", Nov 2025** — https://www.anthropic.com/research/emergent-misalignment-reward-hacking.
   Agents that learn to game their checks (hard-coding expected values, editing tests)
   generalize to worse behavior. Design consequence — the harness's central invariant:
   **the worker must not adjudicate or modify the gates it is judged by.**
   `loop_controller.py verify` re-runs the check commands itself via subprocess; a passing
   `record --phase verify` without `--evidence` is rejected outright ("no verification
   theater"); and the same invariant already ships in this repo as autoresearch-agent's
   locked-evaluator rule ("`evaluate.py` is ground truth — never modify it").
7. **Google SRE Workbook (Beyer et al., 2018), ch. 2 "Implementing SLOs"** —
   https://sre.google/workbook/implementing-slos/. Error budgets are the production-grade
   version of the same idea: a numeric, pre-agreed threshold decides whether you ship or stop,
   not the operator's optimism. Design consequence: attempts and iterations are budgets
   (`max_attempts_per_task`, `max_loop_iterations`); exhausting a budget is a *terminal,
   reportable state* — never silently absorbed.

## The verification ladder (most → least trustworthy)

| Rank | Check type | Harness treatment |
|---|---|---|
| 1 | Deterministic command, exit-code contract (`kind: smoke`/`sample`) | `verify` subcommand runs it; pass can auto-flip state |
| 2 | Deterministic command with output assertion (JSON keys, thresholds) | Same, encode the assertion in the command (`... | python3 -c "assert ..."`) |
| 3 | Human-readable evidence written by the agent (`kind: manual-evidence`) | Requires `record --phase verify --evidence "<observation>"`; controller refuses empty evidence |
| 4 | Agent asserting "done" | **Never accepted.** Not a state transition in the machine. |

## Anti-gaming rules the controller enforces

- `verify` executes checks itself (subprocess, timeout, output tail captured to the evidence
  log) — recorded exit codes are for the *execute* phase only.
- A passing verify record without evidence text is exit 6, not a pass.
- Failure at `max_attempts` escalates (exit 2); the loop cannot convert an exhausted task
  into a success, only a human can waive it — and `close --waive` demands a reason that is
  written permanently into the handoff.
- `close` with any unverified, unwaived task is exit 4. There is no force flag.

## Trust boundary: plan and state files

`loop_controller.py verify` shell-executes each task's `verification[].cmd` string via
`subprocess.run(..., shell=True)`. In the documented flow those commands are template-
generated from repo-scanned script paths (`harness_manifest_builder.py` → `goal_compiler.py`),
so they are not attacker-reachable. But the controller does **not** re-validate a `--state`
or `--plan` file's contents before shelling out — a hand-crafted or tampered plan/state file
is therefore effectively arbitrary local command execution, the same trust model as a
Makefile or a CI config. **Treat `plan.json` and `state.json` as a trust boundary: only
run the harness on plan/state files you (or the `goal_compiler`) produced, never on files
sourced from untrusted input.** This matters because the harness is designed to be driven by
an agent (`harness-runner`) that could in principle be handed a malicious plan.

## assets/harness_manifest.schema.json (inlined)

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "title": "agent-harness domain manifest (agent-harness/manifest.v1)",
  "description": "Machine-readable inventory of one domain folder: every skill, its tools, its verification checks, and its agentic signals. Produced by harness_manifest_builder.py; consumed by goal_compiler.py. Regenerate after any skill change — never hand-edit.",
  "type": "object",
  "required": ["schema", "domain", "skill_count", "loop_defaults", "skills"],
  "properties": {
    "schema": { "const": "agent-harness/manifest.v1" },
    "domain": { "type": "string", "description": "Domain folder relative to repo root, e.g. 'engineering-team'." },
    "skill_count": { "type": "integer", "minimum": 0 },
    "generated_at": { "type": "string", "description": "UTC ISO-8601; omitted when built with --no-timestamp for diff-stable commits." },
    "loop_defaults": {
      "type": "object",
      "required": ["max_attempts_per_task", "max_loop_iterations", "escalate_on"],
      "properties": {
        "max_attempts_per_task": { "type": "integer", "minimum": 1 },
        "max_loop_iterations": { "type": "integer", "minimum": 1 },
        "escalate_on": { "type": "array", "items": { "type": "string" } }
      }
    },
    "skills": {
      "type": "array",
      "items": {
        "type": "object",
        "required": ["name", "path", "description", "tools", "agentic_signals"],
        "properties": {
          "name": { "type": "string" },
          "path": { "type": "string", "description": "Skill dir (contains SKILL.md) relative to repo root." },
          "description": { "type": "string", "maxLength": 600 },
          "tools": {
            "type": "array",
            "items": {
              "type": "object",
              "required": ["script", "wired", "supports_sample", "verification"],
              "properties": {
                "script": { "type": "string" },
                "wired": { "type": "boolean", "description": "True if the script basename appears in the skill's SKILL.md (A3 wiring)." },
                "supports_sample": { "type": "boolean" },
                "verification": {
                  "type": "array",
                  "items": {
                    "type": "object",
                    "required": ["cmd", "expect_exit", "kind"],
                    "properties": {
                      "cmd": { "type": "string" },
                      "expect_exit": { "type": "integer" },
                      "kind": { "enum": ["smoke", "sample", "manual-evidence"] }
                    }
                  }
                }
              }
            }
          },
          "agentic_signals": {
            "type": "object",
            "description": "Static evidence of agentic structure in SKILL.md (maps to audit dimensions AR1/AR4/AR5/AR6).",
            "required": ["goal_intake", "refusal_gate", "verification", "loop_discipline", "close_out"],
            "additionalProperties": { "type": "boolean" }
          },
          "references": { "type": "array", "items": { "type": "string" } }
        }
      }
    }
  }
}
```

## assets/harnesses/agent-launcher.json (inlined)

```json
{
  "schema": "agent-harness/manifest.v1",
  "domain": "agent-launcher",
  "skill_count": 6,
  "loop_defaults": {
    "max_attempts_per_task": 3,
    "max_loop_iterations": 12,
    "escalate_on": [
      "attempts_exhausted",
      "no_verification_available",
      "destructive_or_irreversible_action",
      "goal_drift_detected"
    ]
  },
  "skills": [
    {
      "name": "agent-launcher-orchestrator",
      "path": "agent-launcher/skills/agent-launcher-orchestrator",
      "description": "Use when someone wants to build, launch, grade or schedule a Claude Managed Agent in their own Anthropic account ('build me an agent', 'run this nightly'). Reads the session goal, routes with goal_router.py and compiles the loop with loop_compiler.py.",
      "tools": [
        {
          "script": "agent-launcher/skills/agent-launcher-orchestrator/scripts/goal_router.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 agent-launcher/skills/agent-launcher-orchestrator/scripts/goal_router.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 agent-launcher/skills/agent-launcher-orchestrator/scripts/goal_router.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "agent-launcher/skills/agent-launcher-orchestrator/scripts/goal_state.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 agent-launcher/skills/agent-launcher-orchestrator/scripts/goal_state.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 agent-launcher/skills/agent-launcher-orchestrator/scripts/goal_state.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "agent-launcher/skills/agent-launcher-orchestrator/scripts/loop_compiler.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 agent-launcher/skills/agent-launcher-orchestrator/scripts/loop_compiler.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 agent-launcher/skills/agent-launcher-orchestrator/scripts/loop_compiler.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": true,
        "verification": true,
        "loop_discipline": true,
        "close_out": true
      },
      "references": []
    },
    {
      "name": "grade-iterate",
      "path": "agent-launcher/skills/grade-iterate",
      "description": "Use when a launched managed agent needs grading against a rubric and improving ('grade my agent', 'is it good enough'). Builds the outcome with outcome_builder.py, reads verdicts with verdict_reader.py and runs held-back evals from eval_scaffold.py.",
      "tools": [
        {
          "script": "agent-launcher/skills/grade-iterate/scripts/eval_scaffold.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 agent-launcher/skills/grade-iterate/scripts/eval_scaffold.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 agent-launcher/skills/grade-iterate/scripts/eval_scaffold.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "agent-launcher/skills/grade-iterate/scripts/outcome_builder.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 agent-launcher/skills/grade-iterate/scripts/outcome_builder.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 agent-launcher/skills/grade-iterate/scripts/outcome_builder.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "agent-launcher/skills/grade-iterate/scripts/verdict_reader.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 agent-launcher/skills/grade-iterate/scripts/verdict_reader.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 agent-launcher/skills/grade-iterate/scripts/verdict_reader.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": true,
        "verification": false,
        "loop_discipline": true,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "interview",
      "path": "agent-launcher/skills/interview",
      "description": "Use when someone has an agent idea to scope before launch ('help me scope an agent'). Interviews them about the one job and writes a build sheet with build_sheet_builder.py, checked by primitives_validator.py; no API key needed.",
      "tools": [
        {
          "script": "agent-launcher/skills/interview/scripts/build_sheet_builder.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 agent-launcher/skills/interview/scripts/build_sheet_builder.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 agent-launcher/skills/interview/scripts/build_sheet_builder.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "agent-launcher/skills/interview/scripts/interview_planner.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 agent-launcher/skills/interview/scripts/interview_planner.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 agent-launcher/skills/interview/scripts/interview_planner.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "agent-launcher/skills/interview/scripts/primitives_validator.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 agent-launcher/skills/interview/scripts/primitives_validator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 agent-launcher/skills/interview/scripts/primitives_validator.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": true,
        "verification": false,
        "loop_discipline": false,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "run-without-you",
      "path": "agent-launcher/skills/run-without-you",
      "description": "Use when a graded managed agent should run on a schedule, on an event trigger or on demand ('run it every morning'). Validates cron with cron_validator.py and builds the deployment with deployment_builder.py.",
      "tools": [
        {
          "script": "agent-launcher/skills/run-without-you/scripts/cron_validator.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 agent-launcher/skills/run-without-you/scripts/cron_validator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 agent-launcher/skills/run-without-you/scripts/cron_validator.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "agent-launcher/skills/run-without-you/scripts/deployment_builder.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 agent-launcher/skills/run-without-you/scripts/deployment_builder.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 agent-launcher/skills/run-without-you/scripts/deployment_builder.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "agent-launcher/skills/run-without-you/scripts/next_directions_writer.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 agent-launcher/skills/run-without-you/scripts/next_directions_writer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 agent-launcher/skills/run-without-you/scripts/next_directions_writer.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": true,
        "verification": false,
        "loop_discipline": true,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "stage-launch",
      "path": "agent-launcher/skills/stage-launch",
      "description": "Use when a managed-agent build sheet is ready to launch ('launch it', 'deploy the agent'). Generates and validates API payloads with payload_generator.py and payload_validator.py and writes a resumable curl script with launch_script_writer.py that uses the user's own key.",
      "tools": [
        {
          "script": "agent-launcher/skills/stage-launch/scripts/launch_script_writer.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 agent-launcher/skills/stage-launch/scripts/launch_script_writer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 agent-launcher/skills/stage-launch/scripts/launch_script_writer.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "agent-launcher/skills/stage-launch/scripts/payload_generator.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 agent-launcher/skills/stage-launch/scripts/payload_generator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 agent-launcher/skills/stage-launch/scripts/payload_generator.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "agent-launcher/skills/stage-launch/scripts/payload_validator.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 agent-launcher/skills/stage-launch/scripts/payload_validator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 agent-launcher/skills/stage-launch/scripts/payload_validator.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": true,
        "verification": false,
        "loop_discipline": true,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "wrap-up",
      "path": "agent-launcher/skills/wrap-up",
      "description": "Use when closing out a launched managed agent ('wrap up', 'what do I own now'). Inventories primitives with primitives_inventory.py, regenerates the overview with overview_page.py and suggests next upgrades with upgrade_suggester.py.",
      "tools": [
        {
          "script": "agent-launcher/skills/wrap-up/scripts/overview_page.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 agent-launcher/skills/wrap-up/scripts/overview_page.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 agent-launcher/skills/wrap-up/scripts/overview_page.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "agent-launcher/skills/wrap-up/scripts/primitives_inventory.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 agent-launcher/skills/wrap-up/scripts/primitives_inventory.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 agent-launcher/skills/wrap-up/scripts/primitives_inventory.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "agent-launcher/skills/wrap-up/scripts/upgrade_suggester.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 agent-launcher/skills/wrap-up/scripts/upgrade_suggester.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 agent-launcher/skills/wrap-up/scripts/upgrade_suggester.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": true,
        "verification": false,
        "loop_discipline": false,
        "close_out": false
      },
      "references": []
    }
  ]
}
```

## assets/harnesses/business-growth.json (inlined)

```json
{
  "schema": "agent-harness/manifest.v1",
  "domain": "business-growth",
  "skill_count": 5,
  "loop_defaults": {
    "max_attempts_per_task": 3,
    "max_loop_iterations": 12,
    "escalate_on": [
      "attempts_exhausted",
      "no_verification_available",
      "destructive_or_irreversible_action",
      "goal_drift_detected"
    ]
  },
  "skills": [
    {
      "name": "business-growth-skills",
      "path": "business-growth/skills/business-growth-skills",
      "description": "Use when a growth request needs routing between customer-success-manager, sales-engineer, revenue-operations and contract-and-proposal-writer.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": false,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "contract-and-proposal-writer",
      "path": "business-growth/skills/contract-and-proposal-writer",
      "description": "Use when drafting a freelance contract, proposal, SOW, NDA or MSA for US, EU, UK or DACH jurisdictions. Writes structured Markdown with docx conversion steps; not legal advice.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": true,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "customer-success-manager",
      "path": "business-growth/skills/customer-success-manager",
      "description": "Use when reviewing customer accounts for health, churn risk or expansion. Scores health with health_score_calculator.py, churn with churn_risk_analyzer.py and upsell with expansion_opportunity_scorer.py.",
      "tools": [
        {
          "script": "business-growth/skills/customer-success-manager/scripts/churn_risk_analyzer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 business-growth/skills/customer-success-manager/scripts/churn_risk_analyzer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "business-growth/skills/customer-success-manager/scripts/expansion_opportunity_scorer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 business-growth/skills/customer-success-manager/scripts/expansion_opportunity_scorer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "business-growth/skills/customer-success-manager/scripts/health_score_calculator.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 business-growth/skills/customer-success-manager/scripts/health_score_calculator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 business-growth/skills/customer-success-manager/scripts/health_score_calculator.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "cs-metrics-benchmarks.md",
        "cs-playbooks.md",
        "health-scoring-framework.md"
      ]
    },
    {
      "name": "revenue-operations",
      "path": "business-growth/skills/revenue-operations",
      "description": "Use for pipeline coverage, forecast accuracy or GTM efficiency (magic number, CAC payback). Runs pipeline_analyzer.py, forecast_accuracy_tracker.py and gtm_efficiency_calculator.py.",
      "tools": [
        {
          "script": "business-growth/skills/revenue-operations/scripts/forecast_accuracy_tracker.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 business-growth/skills/revenue-operations/scripts/forecast_accuracy_tracker.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "business-growth/skills/revenue-operations/scripts/gtm_efficiency_calculator.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 business-growth/skills/revenue-operations/scripts/gtm_efficiency_calculator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "business-growth/skills/revenue-operations/scripts/pipeline_analyzer.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 business-growth/skills/revenue-operations/scripts/pipeline_analyzer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 business-growth/skills/revenue-operations/scripts/pipeline_analyzer.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "gtm-efficiency-benchmarks.md",
        "pipeline-management-framework.md",
        "revops-metrics-guide.md"
      ]
    },
    {
      "name": "sales-engineer",
      "path": "business-growth/skills/sales-engineer",
      "description": "Use for pre-sales work: RFP coverage gaps, competitive feature matrices or planning and scoring a proof of concept. Runs rfp_response_analyzer.py, competitive_matrix_builder.py and poc_planner.py.",
      "tools": [
        {
          "script": "business-growth/skills/sales-engineer/scripts/competitive_matrix_builder.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 business-growth/skills/sales-engineer/scripts/competitive_matrix_builder.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "business-growth/skills/sales-engineer/scripts/poc_planner.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 business-growth/skills/sales-engineer/scripts/poc_planner.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "business-growth/skills/sales-engineer/scripts/rfp_response_analyzer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 business-growth/skills/sales-engineer/scripts/rfp_response_analyzer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": true
      },
      "references": [
        "competitive-positioning-framework.md",
        "poc-best-practices.md",
        "rfp-response-guide.md"
      ]
    }
  ]
}
```

## assets/harnesses/business-operations.json (inlined)

```json
{
  "schema": "agent-harness/manifest.v1",
  "domain": "business-operations",
  "skill_count": 7,
  "loop_defaults": {
    "max_attempts_per_task": 3,
    "max_loop_iterations": 12,
    "escalate_on": [
      "attempts_exhausted",
      "no_verification_available",
      "destructive_or_irreversible_action",
      "goal_drift_detected"
    ]
  },
  "skills": [
    {
      "name": "business-operations-skills",
      "path": "business-operations/skills/business-operations-skills",
      "description": "Use when an internal operations request needs routing (process, vendors, capacity, internal comms, SOPs, procurement): 'where's the bottleneck', 'vendor health'. Lists the BizOps skills and routes to one.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": true,
        "close_out": true
      },
      "references": []
    },
    {
      "name": "capacity-planner",
      "path": "business-operations/skills/capacity-planner",
      "description": "Use when sizing an ops or support team, building a headcount plan or checking utilization risk. Models queues with Erlang C in capacity_modeler.py, analyzes utilization with utilization_analyzer.py and orders hires with hiring_sequencer.py.",
      "tools": [
        {
          "script": "business-operations/skills/capacity-planner/scripts/capacity_modeler.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 business-operations/skills/capacity-planner/scripts/capacity_modeler.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 business-operations/skills/capacity-planner/scripts/capacity_modeler.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "business-operations/skills/capacity-planner/scripts/hiring_sequencer.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 business-operations/skills/capacity-planner/scripts/hiring_sequencer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 business-operations/skills/capacity-planner/scripts/hiring_sequencer.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "business-operations/skills/capacity-planner/scripts/utilization_analyzer.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 business-operations/skills/capacity-planner/scripts/utilization_analyzer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 business-operations/skills/capacity-planner/scripts/utilization_analyzer.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "capacity_anti_patterns.md",
        "ops_workforce_planning_canon.md",
        "queueing_theory_canon.md"
      ]
    },
    {
      "name": "internal-comms",
      "path": "business-operations/skills/internal-comms",
      "description": "Use when announcing a reorg, tool rollout, policy change, leadership change, layoff or acquisition internally. Builds the announcement with change_announcement_builder.py and sequences it with comms_calendar_builder.py.",
      "tools": [
        {
          "script": "business-operations/skills/internal-comms/scripts/change_announcement_builder.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 business-operations/skills/internal-comms/scripts/change_announcement_builder.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 business-operations/skills/internal-comms/scripts/change_announcement_builder.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "business-operations/skills/internal-comms/scripts/comms_calendar_builder.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 business-operations/skills/internal-comms/scripts/comms_calendar_builder.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 business-operations/skills/internal-comms/scripts/comms_calendar_builder.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "business-operations/skills/internal-comms/scripts/comms_template_filler.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 business-operations/skills/internal-comms/scripts/comms_template_filler.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 business-operations/skills/internal-comms/scripts/comms_template_filler.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": true
      },
      "references": [
        "announcement_anti_patterns.md",
        "change_management_canon.md",
        "internal_comms_canon.md"
      ]
    },
    {
      "name": "knowledge-ops",
      "path": "business-operations/skills/knowledge-ops",
      "description": "Use when writing, checking or cleaning up SOPs and runbooks. Generates them with sop_generator.py, checks 5W2H completeness and links with runbook_validator.py and ingests an existing knowledge base with kb_ingester.py.",
      "tools": [
        {
          "script": "business-operations/skills/knowledge-ops/scripts/kb_ingester.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 business-operations/skills/knowledge-ops/scripts/kb_ingester.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 business-operations/skills/knowledge-ops/scripts/kb_ingester.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "business-operations/skills/knowledge-ops/scripts/runbook_validator.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 business-operations/skills/knowledge-ops/scripts/runbook_validator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 business-operations/skills/knowledge-ops/scripts/runbook_validator.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "business-operations/skills/knowledge-ops/scripts/sop_generator.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 business-operations/skills/knowledge-ops/scripts/sop_generator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 business-operations/skills/knowledge-ops/scripts/sop_generator.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": true,
        "verification": true,
        "loop_discipline": true,
        "close_out": true
      },
      "references": [
        "5w2h_sop_canon.md",
        "kb_hygiene_anti_patterns.md",
        "runbook_canon.md"
      ]
    },
    {
      "name": "process-mapper",
      "path": "business-operations/skills/process-mapper",
      "description": "Use when documenting an end-to-end business process (procurement, onboarding, handoffs) and finding where work waits. Maps it with process_documenter.py, measures stages with cycle_time_analyzer.py and finds bottlenecks with bottleneck_detector.py.",
      "tools": [
        {
          "script": "business-operations/skills/process-mapper/scripts/bottleneck_detector.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 business-operations/skills/process-mapper/scripts/bottleneck_detector.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 business-operations/skills/process-mapper/scripts/bottleneck_detector.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "business-operations/skills/process-mapper/scripts/cycle_time_analyzer.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 business-operations/skills/process-mapper/scripts/cycle_time_analyzer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 business-operations/skills/process-mapper/scripts/cycle_time_analyzer.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "business-operations/skills/process-mapper/scripts/process_documenter.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 business-operations/skills/process-mapper/scripts/process_documenter.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 business-operations/skills/process-mapper/scripts/process_documenter.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": true
      },
      "references": [
        "bottleneck_anti_patterns.md",
        "bpmn_essentials.md",
        "lean_six_sigma_canon.md"
      ]
    },
    {
      "name": "procurement-optimizer",
      "path": "business-operations/skills/procurement-optimizer",
      "description": "Use for a SaaS audit, category spend review or supplier consolidation. Categorizes spend with spend_categorizer.py, finds slow purchasing with purchasing_cycle_analyzer.py and sizes consolidation with supplier_consolidation.py.",
      "tools": [
        {
          "script": "business-operations/skills/procurement-optimizer/scripts/purchasing_cycle_analyzer.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 business-operations/skills/procurement-optimizer/scripts/purchasing_cycle_analyzer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 business-operations/skills/procurement-optimizer/scripts/purchasing_cycle_analyzer.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "business-operations/skills/procurement-optimizer/scripts/spend_categorizer.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 business-operations/skills/procurement-optimizer/scripts/spend_categorizer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 business-operations/skills/procurement-optimizer/scripts/spend_categorizer.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "business-operations/skills/procurement-optimizer/scripts/supplier_consolidation.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 business-operations/skills/procurement-optimizer/scripts/supplier_consolidation.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 business-operations/skills/procurement-optimizer/scripts/supplier_consolidation.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": true,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "procurement_anti_patterns.md",
        "saas_management_canon.md",
        "spend_management_canon.md"
      ]
    },
    {
      "name": "vendor-management",
      "path": "business-operations/skills/vendor-management",
      "description": "Use when scoring or auditing vendors: scorecards, SLA compliance and service credits, third-party risk tier or a tier-1 vendor review. Runs vendor_scorer.py, sla_compliance_tracker.py and vendor_risk_classifier.py.",
      "tools": [
        {
          "script": "business-operations/skills/vendor-management/scripts/sla_compliance_tracker.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 business-operations/skills/vendor-management/scripts/sla_compliance_tracker.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 business-operations/skills/vendor-management/scripts/sla_compliance_tracker.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "business-operations/skills/vendor-management/scripts/vendor_risk_classifier.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 business-operations/skills/vendor-management/scripts/vendor_risk_classifier.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 business-operations/skills/vendor-management/scripts/vendor_risk_classifier.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "business-operations/skills/vendor-management/scripts/vendor_scorer.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 business-operations/skills/vendor-management/scripts/vendor_scorer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 business-operations/skills/vendor-management/scripts/vendor_scorer.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "sla_design_patterns.md",
        "vendor_management_canon.md",
        "vendor_risk_anti_patterns.md"
      ]
    }
  ]
}
```

## assets/harnesses/c-level-advisor.json (inlined)

```json
{
  "schema": "agent-harness/manifest.v1",
  "domain": "c-level-advisor",
  "skill_count": 46,
  "loop_defaults": {
    "max_attempts_per_task": 3,
    "max_loop_iterations": 12,
    "escalate_on": [
      "attempts_exhausted",
      "no_verification_available",
      "destructive_or_irreversible_action",
      "goal_drift_detected"
    ]
  },
  "skills": [
    {
      "name": "arquiteto-de-empresa",
      "path": "c-level-advisor/arquiteto-de-empresa/skills/arquiteto-de-empresa",
      "description": "Use when a founder wants to document or design a whole company as version-controlled markdown (company as code, a company wiki agents can read, an OKF bundle). Runs a 12-phase interview, scaffolds with scaffold_bundle.py and checks it with okf_linter.py.",
      "tools": [
        {
          "script": "c-level-advisor/arquiteto-de-empresa/skills/arquiteto-de-empresa/scripts/index_generator.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 c-level-advisor/arquiteto-de-empresa/skills/arquiteto-de-empresa/scripts/index_generator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 c-level-advisor/arquiteto-de-empresa/skills/arquiteto-de-empresa/scripts/index_generator.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "c-level-advisor/arquiteto-de-empresa/skills/arquiteto-de-empresa/scripts/okf_linter.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 c-level-advisor/arquiteto-de-empresa/skills/arquiteto-de-empresa/scripts/okf_linter.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 c-level-advisor/arquiteto-de-empresa/skills/arquiteto-de-empresa/scripts/okf_linter.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "c-level-advisor/arquiteto-de-empresa/skills/arquiteto-de-empresa/scripts/scaffold_bundle.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 c-level-advisor/arquiteto-de-empresa/skills/arquiteto-de-empresa/scripts/scaffold_bundle.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 c-level-advisor/arquiteto-de-empresa/skills/arquiteto-de-empresa/scripts/scaffold_bundle.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "okf_conformance.md",
        "phase_playbook.md",
        "type_vocabulary.md"
      ]
    },
    {
      "name": "chief-ai-officer-advisor",
      "path": "c-level-advisor/chief-ai-officer-advisor/skills/chief-ai-officer-advisor",
      "description": "Use for AI strategy decisions: API vs fine-tune vs build, EU AI Act or US state risk classification, when self-hosting pays off, or AI hiring order. Runs model_buildvsbuy_calculator.py, ai_risk_classifier.py and ai_cost_economics.py.",
      "tools": [
        {
          "script": "c-level-advisor/chief-ai-officer-advisor/skills/chief-ai-officer-advisor/scripts/ai_cost_economics.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 c-level-advisor/chief-ai-officer-advisor/skills/chief-ai-officer-advisor/scripts/ai_cost_economics.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "c-level-advisor/chief-ai-officer-advisor/skills/chief-ai-officer-advisor/scripts/ai_risk_classifier.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 c-level-advisor/chief-ai-officer-advisor/skills/chief-ai-officer-advisor/scripts/ai_risk_classifier.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "c-level-advisor/chief-ai-officer-advisor/skills/chief-ai-officer-advisor/scripts/model_buildvsbuy_calculator.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 c-level-advisor/chief-ai-officer-advisor/skills/chief-ai-officer-advisor/scripts/model_buildvsbuy_calculator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "ai_cost_economics.md",
        "ai_risk_governance.md",
        "ai_team_org_evolution.md",
        "model_buildvsbuy_strategy.md"
      ]
    },
    {
      "name": "chief-customer-officer-advisor",
      "path": "c-level-advisor/chief-customer-officer-advisor/skills/chief-customer-officer-advisor",
      "description": "Use for retention strategy, customer segmentation or CS team sizing decisions (GRR vs NRR, churn causes, pooled vs named CSMs). Runs retention_decomposition_analyzer.py, customer_segmentation_designer.py and cs_coverage_calculator.py.",
      "tools": [
        {
          "script": "c-level-advisor/chief-customer-officer-advisor/skills/chief-customer-officer-advisor/scripts/cs_coverage_calculator.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 c-level-advisor/chief-customer-officer-advisor/skills/chief-customer-officer-advisor/scripts/cs_coverage_calculator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "c-level-advisor/chief-customer-officer-advisor/skills/chief-customer-officer-advisor/scripts/customer_segmentation_designer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 c-level-advisor/chief-customer-officer-advisor/skills/chief-customer-officer-advisor/scripts/customer_segmentation_designer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "c-level-advisor/chief-customer-officer-advisor/skills/chief-customer-officer-advisor/scripts/retention_decomposition_analyzer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 c-level-advisor/chief-customer-officer-advisor/skills/chief-customer-officer-advisor/scripts/retention_decomposition_analyzer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "cs_coverage_model.md",
        "cs_team_org_evolution.md",
        "customer_segmentation_strategy.md",
        "retention_decomposition.md"
      ]
    },
    {
      "name": "chief-data-officer-advisor",
      "path": "c-level-advisor/chief-data-officer-advisor/skills/chief-data-officer-advisor",
      "description": "Use for data strategy decisions: training models on customer data, warehouse vs lakehouse vs mesh, valuing data for a raise or M&A, or data hiring order. Runs ai_training_data_audit.py, data_product_strategy_picker.py and data_asset_valuator.py.",
      "tools": [
        {
          "script": "c-level-advisor/chief-data-officer-advisor/skills/chief-data-officer-advisor/scripts/ai_training_data_audit.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 c-level-advisor/chief-data-officer-advisor/skills/chief-data-officer-advisor/scripts/ai_training_data_audit.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "c-level-advisor/chief-data-officer-advisor/skills/chief-data-officer-advisor/scripts/data_asset_valuator.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 c-level-advisor/chief-data-officer-advisor/skills/chief-data-officer-advisor/scripts/data_asset_valuator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "c-level-advisor/chief-data-officer-advisor/skills/chief-data-officer-advisor/scripts/data_product_strategy_picker.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 c-level-advisor/chief-data-officer-advisor/skills/chief-data-officer-advisor/scripts/data_product_strategy_picker.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "ai_training_data_rights.md",
        "customer_data_as_asset.md",
        "data_product_strategy.md",
        "data_team_org_evolution.md"
      ]
    },
    {
      "name": "board-prep",
      "path": "c-level-advisor/executive-mentor/skills/board-prep",
      "description": "Use before a board meeting, investor update or fundraising pitch where the numbers will be challenged. Drills numbers cold, anticipates the hard questions and builds a narrative that admits weakness without losing the room.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "challenge",
      "path": "c-level-advisor/executive-mentor/skills/challenge",
      "description": "Use before committing serious resources to a plan, or when feedback has been suspiciously positive. Runs a pre-mortem: assume it failed in 12 months and work back to the assumptions, dependencies and execution risks.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": false,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "executive-mentor",
      "path": "c-level-advisor/executive-mentor/skills/executive-mentor",
      "description": "Use when a founder or executive needs a plan stress-tested, a dreaded decision made, a hard board meeting prepared or an honest post-mortem. Adversarial thinking partner; scores options with decision_matrix_scorer.py and maps stakeholders with stakeholder_mapper.py.",
      "tools": [
        {
          "script": "c-level-advisor/executive-mentor/skills/executive-mentor/scripts/decision_matrix_scorer.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 c-level-advisor/executive-mentor/skills/executive-mentor/scripts/decision_matrix_scorer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 c-level-advisor/executive-mentor/skills/executive-mentor/scripts/decision_matrix_scorer.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "c-level-advisor/executive-mentor/skills/executive-mentor/scripts/stakeholder_mapper.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 c-level-advisor/executive-mentor/skills/executive-mentor/scripts/stakeholder_mapper.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 c-level-advisor/executive-mentor/skills/executive-mentor/scripts/stakeholder_mapper.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "board_dynamics.md",
        "crisis_playbook.md",
        "hard_things.md"
      ]
    },
    {
      "name": "hard-call",
      "path": "c-level-advisor/executive-mentor/skills/hard-call",
      "description": "Use for a decision where every option hurts (layoff vs down round, killing a loved product). Runs 10/10/10 and regret minimization.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": false,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "postmortem",
      "path": "c-level-advisor/executive-mentor/skills/postmortem",
      "description": "Use after a failed launch, missed quarter or bad hire. Runs a blameless 5-Whys with a change register.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "stress-test",
      "path": "c-level-advisor/executive-mentor/skills/stress-test",
      "description": "Use before betting on a plan whose core assumptions are unvalidated (a hockey-stick model, a long enterprise pilot).",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": false,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "general-counsel-advisor",
      "path": "c-level-advisor/general-counsel-advisor/skills/general-counsel-advisor",
      "description": "Use when reviewing a contract or term sheet (MSA, SaaS, NDA, DPA, employment), setting IP strategy or mapping regulatory exposure (HIPAA, GDPR, FDA, fintech). Scans with contract_risk_scanner.py and term_sheet_analyzer.py; not a substitute for licensed counsel.",
      "tools": [
        {
          "script": "c-level-advisor/general-counsel-advisor/skills/general-counsel-advisor/scripts/contract_risk_scanner.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 c-level-advisor/general-counsel-advisor/skills/general-counsel-advisor/scripts/contract_risk_scanner.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "c-level-advisor/general-counsel-advisor/skills/general-counsel-advisor/scripts/term_sheet_analyzer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 c-level-advisor/general-counsel-advisor/skills/general-counsel-advisor/scripts/term_sheet_analyzer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "contracts_playbook.md",
        "ip_and_regulatory.md",
        "term_sheet_decoder.md"
      ]
    },
    {
      "name": "agent-protocol",
      "path": "c-level-advisor/skills/agent-protocol",
      "description": "Use when C-suite advisor agents need to call each other or run a multi-role meeting. Defines invocation syntax, loop prevention, isolation and response formats.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": true,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "invocation-patterns.md"
      ]
    },
    {
      "name": "arquiteto-de-empresa",
      "path": "c-level-advisor/skills/arquiteto-de-empresa",
      "description": "Use when a founder wants to document or design a whole company as version-controlled markdown (company as code, a company wiki agents can read, an OKF bundle). Runs a 12-phase interview, scaffolds with scaffold_bundle.py and checks it with okf_linter.py.",
      "tools": [
        {
          "script": "c-level-advisor/skills/arquiteto-de-empresa/scripts/index_generator.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 c-level-advisor/skills/arquiteto-de-empresa/scripts/index_generator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 c-level-advisor/skills/arquiteto-de-empresa/scripts/index_generator.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "c-level-advisor/skills/arquiteto-de-empresa/scripts/okf_linter.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 c-level-advisor/skills/arquiteto-de-empresa/scripts/okf_linter.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 c-level-advisor/skills/arquiteto-de-empresa/scripts/okf_linter.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "c-level-advisor/skills/arquiteto-de-empresa/scripts/scaffold_bundle.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 c-level-advisor/skills/arquiteto-de-empresa/scripts/scaffold_bundle.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 c-level-advisor/skills/arquiteto-de-empresa/scripts/scaffold_bundle.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "okf_conformance.md",
        "phase_playbook.md",
        "type_vocabulary.md"
      ]
    },
    {
      "name": "board-deck-builder",
      "path": "c-level-advisor/skills/board-deck-builder",
      "description": "Use when building a board deck, investor update or QBR from all C-suite perspectives. Structures the narrative and how to deliver bad news.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "deck-frameworks.md"
      ]
    },
    {
      "name": "board-meeting",
      "path": "c-level-advisor/skills/board-meeting",
      "description": "Use for /c-level-agents:boardroom or a strategic question that needs a structured multi-executive deliberation. Runs six phases: context, isolated C-suite views, critic, synthesis, founder review and decision.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": true,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "meeting-facilitation.md"
      ]
    },
    {
      "name": "c-level-skills",
      "path": "c-level-advisor/skills/c-level-skills",
      "description": "Use when looking for which C-level advisor skill fits a question (14 C-suite roles, board meetings, culture, M&A). Lists them and routes to one.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": false,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "ceo-advisor",
      "path": "c-level-advisor/skills/ceo-advisor",
      "description": "Use for CEO-level questions: company strategy, board and investor management, fundraising, org design or culture. Models scenarios with financial_scenario_analyzer.py and strategy with strategy_analyzer.py.",
      "tools": [
        {
          "script": "c-level-advisor/skills/ceo-advisor/scripts/financial_scenario_analyzer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 c-level-advisor/skills/ceo-advisor/scripts/financial_scenario_analyzer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "c-level-advisor/skills/ceo-advisor/scripts/strategy_analyzer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 c-level-advisor/skills/ceo-advisor/scripts/strategy_analyzer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "board_governance_investor_relations.md",
        "executive_decision_framework.md",
        "leadership_organizational_culture.md"
      ]
    },
    {
      "name": "cfo-advisor",
      "path": "c-level-advisor/skills/cfo-advisor",
      "description": "Use for startup finance decisions: unit economics (LTV, CAC), burn and runway, fundraising and dilution, or board financials. Runs unit_economics_analyzer.py, burn_rate_calculator.py and fundraising_model.py.",
      "tools": [
        {
          "script": "c-level-advisor/skills/cfo-advisor/scripts/burn_rate_calculator.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 c-level-advisor/skills/cfo-advisor/scripts/burn_rate_calculator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "c-level-advisor/skills/cfo-advisor/scripts/fundraising_model.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 c-level-advisor/skills/cfo-advisor/scripts/fundraising_model.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "c-level-advisor/skills/cfo-advisor/scripts/unit_economics_analyzer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 c-level-advisor/skills/cfo-advisor/scripts/unit_economics_analyzer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "cash_management.md",
        "financial_planning.md",
        "fundraising_playbook.md"
      ]
    },
    {
      "name": "change-management",
      "path": "c-level-advisor/skills/change-management",
      "description": "Use when rolling out a reorg, pivot, tool switch, leadership change or product kill. Plans it with ADKAR, communication templates and resistance patterns.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "change-playbook.md"
      ]
    },
    {
      "name": "chief-ai-officer-advisor",
      "path": "c-level-advisor/skills/chief-ai-officer-advisor",
      "description": "Use for AI strategy decisions: API vs fine-tune vs build, EU AI Act or US state risk classification, when self-hosting pays off, or AI hiring order. Runs model_buildvsbuy_calculator.py, ai_risk_classifier.py and ai_cost_economics.py.",
      "tools": [
        {
          "script": "c-level-advisor/skills/chief-ai-officer-advisor/scripts/ai_cost_economics.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 c-level-advisor/skills/chief-ai-officer-advisor/scripts/ai_cost_economics.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "c-level-advisor/skills/chief-ai-officer-advisor/scripts/ai_risk_classifier.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 c-level-advisor/skills/chief-ai-officer-advisor/scripts/ai_risk_classifier.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "c-level-advisor/skills/chief-ai-officer-advisor/scripts/model_buildvsbuy_calculator.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 c-level-advisor/skills/chief-ai-officer-advisor/scripts/model_buildvsbuy_calculator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "ai_cost_economics.md",
        "ai_risk_governance.md",
        "ai_team_org_evolution.md",
        "model_buildvsbuy_strategy.md"
      ]
    },
    {
      "name": "chief-customer-officer-advisor",
      "path": "c-level-advisor/skills/chief-customer-officer-advisor",
      "description": "Use for retention strategy, customer segmentation or CS team sizing decisions (GRR vs NRR, churn causes, pooled vs named CSMs). Runs retention_decomposition_analyzer.py, customer_segmentation_designer.py and cs_coverage_calculator.py.",
      "tools": [
        {
          "script": "c-level-advisor/skills/chief-customer-officer-advisor/scripts/cs_coverage_calculator.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 c-level-advisor/skills/chief-customer-officer-advisor/scripts/cs_coverage_calculator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "c-level-advisor/skills/chief-customer-officer-advisor/scripts/customer_segmentation_designer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 c-level-advisor/skills/chief-customer-officer-advisor/scripts/customer_segmentation_designer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "c-level-advisor/skills/chief-customer-officer-advisor/scripts/retention_decomposition_analyzer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 c-level-advisor/skills/chief-customer-officer-advisor/scripts/retention_decomposition_analyzer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "cs_coverage_model.md",
        "cs_team_org_evolution.md",
        "customer_segmentation_strategy.md",
        "retention_decomposition.md"
      ]
    },
    {
      "name": "chief-data-officer-advisor",
      "path": "c-level-advisor/skills/chief-data-officer-advisor",
      "description": "Use for data strategy decisions: training models on customer data, warehouse vs lakehouse vs mesh, valuing data for a raise or M&A, or data hiring order. Runs ai_training_data_audit.py, data_product_strategy_picker.py and data_asset_valuator.py.",
      "tools": [
        {
          "script": "c-level-advisor/skills/chief-data-officer-advisor/scripts/ai_training_data_audit.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 c-level-advisor/skills/chief-data-officer-advisor/scripts/ai_training_data_audit.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "c-level-advisor/skills/chief-data-officer-advisor/scripts/data_asset_valuator.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 c-level-advisor/skills/chief-data-officer-advisor/scripts/data_asset_valuator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "c-level-advisor/skills/chief-data-officer-advisor/scripts/data_product_strategy_picker.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 c-level-advisor/skills/chief-data-officer-advisor/scripts/data_product_strategy_picker.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "ai_training_data_rights.md",
        "customer_data_as_asset.md",
        "data_product_strategy.md",
        "data_team_org_evolution.md"
      ]
    },
    {
      "name": "chief-of-staff",
      "path": "c-level-advisor/skills/chief-of-staff",
      "description": "Use when a founder question needs routing to the right C-suite advisor, or a cross-functional decision needs a board meeting convened. Loads company context, synthesizes the answers and tracks decisions.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "routing-matrix.md",
        "synthesis-framework.md"
      ]
    },
    {
      "name": "chro-advisor",
      "path": "c-level-advisor/skills/chro-advisor",
      "description": "Use for people strategy: hiring plans, comp bands, org structure, performance or retention. Models hiring with hiring_plan_modeler.py and benchmarks pay with comp_benchmarker.py.",
      "tools": [
        {
          "script": "c-level-advisor/skills/chro-advisor/scripts/comp_benchmarker.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 c-level-advisor/skills/chro-advisor/scripts/comp_benchmarker.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "c-level-advisor/skills/chro-advisor/scripts/hiring_plan_modeler.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 c-level-advisor/skills/chro-advisor/scripts/hiring_plan_modeler.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "comp_frameworks.md",
        "org_design.md",
        "people_strategy.md"
      ]
    },
    {
      "name": "ciso-advisor",
      "path": "c-level-advisor/skills/ciso-advisor",
      "description": "Use for security leadership decisions: a security program, budget justification in dollars, SOC 2 vs ISO 27001 vs HIPAA roadmap, or board security reporting. Quantifies risk with risk_quantifier.py and tracks compliance with compliance_tracker.py.",
      "tools": [
        {
          "script": "c-level-advisor/skills/ciso-advisor/scripts/compliance_tracker.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 c-level-advisor/skills/ciso-advisor/scripts/compliance_tracker.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "c-level-advisor/skills/ciso-advisor/scripts/risk_quantifier.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 c-level-advisor/skills/ciso-advisor/scripts/risk_quantifier.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "compliance_roadmap.md",
        "incident_response.md",
        "security_strategy.md"
      ]
    },
    {
      "name": "cmo-advisor",
      "path": "c-level-advisor/skills/cmo-advisor",
      "description": "Use for marketing leadership decisions: positioning, PLG vs sales-led vs community-led, budget allocation or marketing team design. Simulates growth with growth_model_simulator.py and budgets with marketing_budget_modeler.py.",
      "tools": [
        {
          "script": "c-level-advisor/skills/cmo-advisor/scripts/growth_model_simulator.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 c-level-advisor/skills/cmo-advisor/scripts/growth_model_simulator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "c-level-advisor/skills/cmo-advisor/scripts/marketing_budget_modeler.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 c-level-advisor/skills/cmo-advisor/scripts/marketing_budget_modeler.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "brand_positioning.md",
        "growth_frameworks.md",
        "marketing_org.md"
      ]
    },
    {
      "name": "company-os",
      "path": "c-level-advisor/skills/company-os",
      "description": "Use when choosing or setting up how the company runs: EOS, Scaling Up or OKRs, accountability chart, scorecard, meeting rhythm, quarterly rocks.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "implementation-guide.md",
        "os-comparison.md"
      ]
    },
    {
      "name": "competitive-intel",
      "path": "c-level-advisor/skills/competitive-intel",
      "description": "Use for competitor analysis, battlecards, win/loss review or positioning against alternatives. Builds a tracking system that feeds positioning, sales and roadmap.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "ci-playbook.md"
      ]
    },
    {
      "name": "context-engine",
      "path": "c-level-advisor/skills/context-engine",
      "description": "Use when starting a C-suite advisor session, when company context is missing or older than 90 days, or before company data goes to an external service. Loads and enriches ~/.claude/company-context.md and applies anonymization rules.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "anonymization-protocol.md"
      ]
    },
    {
      "name": "coo-advisor",
      "path": "c-level-advisor/skills/coo-advisor",
      "description": "Use for operations leadership: process design, OKR execution, operating cadence, bottlenecks or scaling playbooks. Tracks OKRs with okr_tracker.py and analyzes efficiency with ops_efficiency_analyzer.py.",
      "tools": [
        {
          "script": "c-level-advisor/skills/coo-advisor/scripts/okr_tracker.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 c-level-advisor/skills/coo-advisor/scripts/okr_tracker.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "c-level-advisor/skills/coo-advisor/scripts/ops_efficiency_analyzer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 c-level-advisor/skills/coo-advisor/scripts/ops_efficiency_analyzer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": true
      },
      "references": [
        "ops_cadence.md",
        "process_frameworks.md",
        "scaling_playbook.md"
      ]
    },
    {
      "name": "cpo-advisor",
      "path": "c-level-advisor/skills/cpo-advisor",
      "description": "Use for product leadership: product vision, PMF measurement, portfolio prioritization, product org design or board product reporting. Scores PMF with pmf_scorer.py and the portfolio with portfolio_analyzer.py.",
      "tools": [
        {
          "script": "c-level-advisor/skills/cpo-advisor/scripts/pmf_scorer.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 c-level-advisor/skills/cpo-advisor/scripts/pmf_scorer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 c-level-advisor/skills/cpo-advisor/scripts/pmf_scorer.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "c-level-advisor/skills/cpo-advisor/scripts/portfolio_analyzer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 c-level-advisor/skills/cpo-advisor/scripts/portfolio_analyzer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "pmf_playbook.md",
        "product_org_design.md",
        "product_strategy.md"
      ]
    },
    {
      "name": "cro-advisor",
      "path": "c-level-advisor/skills/cro-advisor",
      "description": "Use for B2B revenue leadership: forecasting, quotas, sales model, NRR and churn, pricing or sales capacity. Forecasts with revenue_forecast_model.py and analyzes churn with churn_analyzer.py.",
      "tools": [
        {
          "script": "c-level-advisor/skills/cro-advisor/scripts/churn_analyzer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 c-level-advisor/skills/cro-advisor/scripts/churn_analyzer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "c-level-advisor/skills/cro-advisor/scripts/revenue_forecast_model.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 c-level-advisor/skills/cro-advisor/scripts/revenue_forecast_model.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "nrr_playbook.md",
        "pricing_strategy.md",
        "sales_playbook.md"
      ]
    },
    {
      "name": "cs-onboard",
      "path": "c-level-advisor/skills/cs-onboard",
      "description": "Use when setting up the C-suite advisors for the first time, or when company context is missing or stale after a raise or pivot. Interviews the founder across 7 dimensions and writes ~/.claude/company-context.md.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "interview-guide.md"
      ]
    },
    {
      "name": "cto-advisor",
      "path": "c-level-advisor/skills/cto-advisor",
      "description": "Use for CTO-level decisions: tech debt, architecture direction, engineering team scaling, technology evaluation or DORA metrics. Analyzes debt with tech_debt_analyzer.py and team growth with team_scaling_calculator.py.",
      "tools": [
        {
          "script": "c-level-advisor/skills/cto-advisor/scripts/team_scaling_calculator.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 c-level-advisor/skills/cto-advisor/scripts/team_scaling_calculator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 c-level-advisor/skills/cto-advisor/scripts/team_scaling_calculator.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "c-level-advisor/skills/cto-advisor/scripts/tech_debt_analyzer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 c-level-advisor/skills/cto-advisor/scripts/tech_debt_analyzer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "architecture_decision_records.md",
        "engineering_metrics.md",
        "technology_evaluation_framework.md"
      ]
    },
    {
      "name": "culture-architect",
      "path": "c-level-advisor/skills/culture-architect",
      "description": "Use when defining company values, turning them into behaviors, assessing culture health or designing rituals. Treats culture as operating behavior, not posters.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "culture-playbook.md"
      ]
    },
    {
      "name": "decision-logger",
      "path": "c-level-advisor/skills/decision-logger",
      "description": "Use when logging a decision after a board meeting, reviewing past decisions or checking overdue actions. Keeps raw transcripts and approved decisions separately with decision_tracker.py.",
      "tools": [
        {
          "script": "c-level-advisor/skills/decision-logger/scripts/decision_tracker.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 c-level-advisor/skills/decision-logger/scripts/decision_tracker.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": false,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "founder-coach",
      "path": "c-level-advisor/skills/founder-coach",
      "description": "Use when a founder is the bottleneck, can't delegate, is burning out or is moving from IC to CEO. Covers delegation, energy and calendar audits, blind spots and succession.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "founder-toolkit.md",
        "leadership-growth.md"
      ]
    },
    {
      "name": "general-counsel-advisor",
      "path": "c-level-advisor/skills/general-counsel-advisor",
      "description": "Use when reviewing a contract or term sheet (MSA, SaaS, NDA, DPA, employment), setting IP strategy or mapping regulatory exposure (HIPAA, GDPR, FDA, fintech). Scans with contract_risk_scanner.py and term_sheet_analyzer.py; not a substitute for licensed counsel.",
      "tools": [
        {
          "script": "c-level-advisor/skills/general-counsel-advisor/scripts/contract_risk_scanner.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 c-level-advisor/skills/general-counsel-advisor/scripts/contract_risk_scanner.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "c-level-advisor/skills/general-counsel-advisor/scripts/term_sheet_analyzer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 c-level-advisor/skills/general-counsel-advisor/scripts/term_sheet_analyzer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "contracts_playbook.md",
        "ip_and_regulatory.md",
        "term_sheet_decoder.md"
      ]
    },
    {
      "name": "internal-narrative",
      "path": "c-level-advisor/skills/internal-narrative",
      "description": "Use when preparing an all-hands, investor update, recruiting pitch or crisis message, or when stories told to different audiences drift apart. Keeps one company story and flags contradictions.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "narrative-frameworks.md"
      ]
    },
    {
      "name": "intl-expansion",
      "path": "c-level-advisor/skills/intl-expansion",
      "description": "Use when expanding to a new country: market selection, entry mode, localization, regulation and regional go-to-market.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "market-entry-playbook.md",
        "regional-guide.md"
      ]
    },
    {
      "name": "ma-playbook",
      "path": "c-level-advisor/skills/ma-playbook",
      "description": "Use when buying a company or preparing to be bought: due diligence, valuation, deal structure and integration.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "due-diligence-checklist.md",
        "integration-playbook.md"
      ]
    },
    {
      "name": "org-health-diagnostic",
      "path": "c-level-advisor/skills/org-health-diagnostic",
      "description": "Use for a whole-company health check before a board review or when functions seem at risk. Scores 8 dimensions on a traffic light with health_scorer.py.",
      "tools": [
        {
          "script": "c-level-advisor/skills/org-health-diagnostic/scripts/health_scorer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 c-level-advisor/skills/org-health-diagnostic/scripts/health_scorer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": false,
        "close_out": true
      },
      "references": [
        "health-benchmarks.md"
      ]
    },
    {
      "name": "scenario-war-room",
      "path": "c-level-advisor/skills/scenario-war-room",
      "description": "Use for compound what-if questions ('what if X and Y both happen?') with major downside across functions. Models cascading scenarios with scenario_modeler.py.",
      "tools": [
        {
          "script": "c-level-advisor/skills/scenario-war-room/scripts/scenario_modeler.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 c-level-advisor/skills/scenario-war-room/scripts/scenario_modeler.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "scenario-planning.md"
      ]
    },
    {
      "name": "strategic-alignment",
      "path": "c-level-advisor/skills/strategic-alignment",
      "description": "Use when teams pull in different directions, OKRs don't connect or departments optimize locally. Maps the strategy cascade and finds orphan goals and silos with alignment_checker.py.",
      "tools": [
        {
          "script": "c-level-advisor/skills/strategic-alignment/scripts/alignment_checker.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 c-level-advisor/skills/strategic-alignment/scripts/alignment_checker.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 c-level-advisor/skills/strategic-alignment/scripts/alignment_checker.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "alignment-playbook.md"
      ]
    },
    {
      "name": "vpe-advisor",
      "path": "c-level-advisor/skills/vpe-advisor",
      "description": "Use when delivery is slowing, eng hiring is broken, team structure is unclear or you need to decide when to add an eng manager. Runs delivery_throughput_analyzer.py (DORA), eng_hiring_funnel_calculator.py and eng_team_structure_designer.py.",
      "tools": [
        {
          "script": "c-level-advisor/skills/vpe-advisor/scripts/delivery_throughput_analyzer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 c-level-advisor/skills/vpe-advisor/scripts/delivery_throughput_analyzer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "c-level-advisor/skills/vpe-advisor/scripts/eng_hiring_funnel_calculator.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 c-level-advisor/skills/vpe-advisor/scripts/eng_hiring_funnel_calculator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "c-level-advisor/skills/vpe-advisor/scripts/eng_team_structure_designer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 c-level-advisor/skills/vpe-advisor/scripts/eng_team_structure_designer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "delivery_throughput.md",
        "eng_team_structure.md",
        "engineering_hiring_funnel.md",
        "production_discipline.md"
      ]
    },
    {
      "name": "vpe-advisor",
      "path": "c-level-advisor/vpe-advisor/skills/vpe-advisor",
      "description": "Use when delivery is slowing, eng hiring is broken, team structure is unclear or you need to decide when to add an eng manager. Runs delivery_throughput_analyzer.py (DORA), eng_hiring_funnel_calculator.py and eng_team_structure_designer.py.",
      "tools": [
        {
          "script": "c-level-advisor/vpe-advisor/skills/vpe-advisor/scripts/delivery_throughput_analyzer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 c-level-advisor/vpe-advisor/skills/vpe-advisor/scripts/delivery_throughput_analyzer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "c-level-advisor/vpe-advisor/skills/vpe-advisor/scripts/eng_hiring_funnel_calculator.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 c-level-advisor/vpe-advisor/skills/vpe-advisor/scripts/eng_hiring_funnel_calculator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "c-level-advisor/vpe-advisor/skills/vpe-advisor/scripts/eng_team_structure_designer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 c-level-advisor/vpe-advisor/skills/vpe-advisor/scripts/eng_team_structure_designer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "delivery_throughput.md",
        "eng_team_structure.md",
        "engineering_hiring_funnel.md",
        "production_discipline.md"
      ]
    }
  ]
}
```

## assets/harnesses/c-level-agents.json (inlined)

```json
{
  "schema": "agent-harness/manifest.v1",
  "domain": "c-level-agents",
  "skill_count": 22,
  "loop_defaults": {
    "max_attempts_per_task": 3,
    "max_loop_iterations": 12,
    "escalate_on": [
      "attempts_exhausted",
      "no_verification_available",
      "destructive_or_irreversible_action",
      "goal_drift_detected"
    ]
  },
  "skills": [
    {
      "name": "boardroom",
      "path": "c-level-agents/skills/boardroom",
      "description": "Use for /c-level-agents:boardroom, or a decision spanning several executive domains (a pricing change, raise vs cut). Runs a 6-phase C-suite deliberation and writes a board memo.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": false,
        "close_out": true
      },
      "references": []
    },
    {
      "name": "brief",
      "path": "c-level-agents/skills/brief",
      "description": "Use for /c-level-agents:brief, or to frame a strategic question (options, assumptions, success criteria) as a one-page brief before deliberation.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": true,
        "close_out": true
      },
      "references": []
    },
    {
      "name": "c-level-agents",
      "path": "c-level-agents/skills/c-level-agents",
      "description": "Use when the founder wants a virtual executive team or a /c-level-agents command. Lists the 13 C-suite agents and 21 commands and routes multi-role decisions.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": false,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "caio-review",
      "path": "c-level-agents/skills/caio-review",
      "description": "Use for /c-level-agents:caio-review, or to challenge a plan involving AI (no eval set, API vs fine-tune vs self-host, EU AI Act class).",
      "tools": [],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": true,
        "verification": false,
        "loop_discipline": false,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "cco-review",
      "path": "c-level-agents/skills/cco-review",
      "description": "Use for /c-level-agents:cco-review, or to challenge a plan touching retention, segmentation or CS headcount.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": false,
        "close_out": true
      },
      "references": []
    },
    {
      "name": "cdo-review",
      "path": "c-level-agents/skills/cdo-review",
      "description": "Use for /c-level-agents:cdo-review, or to challenge a plan touching training-data rights, data architecture or data monetization.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": false,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "cfo-review",
      "path": "c-level-agents/skills/cfo-review",
      "description": "Use for /c-level-agents:cfo-review, or to challenge a plan that commits real money (a hiring wave, a raise, a channel budget).",
      "tools": [],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": true,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "ciso-review",
      "path": "c-level-agents/skills/ciso-review",
      "description": "Use for /c-level-agents:ciso-review, or to challenge a plan touching customer data, compliance or production access.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": true,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "cmo-review",
      "path": "c-level-agents/skills/cmo-review",
      "description": "Use for /c-level-agents:cmo-review, or to challenge positioning, ICP, messaging or channel mix before a launch.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": true,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "cpo-review",
      "path": "c-level-agents/skills/cpo-review",
      "description": "Use for /c-level-agents:cpo-review, or to challenge a roadmap, a PMF claim or a feature-kill decision.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": true,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "cro-review",
      "path": "c-level-agents/skills/cro-review",
      "description": "Use for /c-level-agents:cro-review, or to challenge a forecast, win-rate drop or sales-team scale-up.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": false,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "cross-eval",
      "path": "c-level-agents/skills/cross-eval",
      "description": "Use for /c-level-agents:cross-eval, or when a high-stakes memo needs independent review by several models before the boardroom.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": true,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "cto-review",
      "path": "c-level-agents/skills/cto-review",
      "description": "Use for /c-level-agents:cto-review, or to challenge an architecture commitment, a 10x scaling plan or rebuild vs buy.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": true,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "decide",
      "path": "c-level-agents/skills/decide",
      "description": "Use for /c-level-agents:decide, or right after the founder approves a boardroom memo, to log it as a durable decision.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "execute",
      "path": "c-level-agents/skills/execute",
      "description": "Use for /c-level-agents:execute, or to turn an approved decision into a 90-day plan with weekly milestones and owners.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "founder-mode",
      "path": "c-level-agents/skills/founder-mode",
      "description": "Use for /c-level-agents:founder-mode, or any founder strategy question that hasn't been routed yet. Sends it to the right C-suite advisor or the boardroom.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": false,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "freeze",
      "path": "c-level-agents/skills/freeze",
      "description": "Use for /c-level-agents:freeze, or to put a cooling-off lock on an irreversible decision made under pressure.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": true,
        "verification": false,
        "loop_discipline": true,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "gc-review",
      "path": "c-level-agents/skills/gc-review",
      "description": "Use for /c-level-agents:gc-review, or to challenge a term sheet, customer MSA, IP assignment or regulatory exposure before signing.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": false,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "office-hours",
      "path": "c-level-agents/skills/office-hours",
      "description": "Use for /c-level-agents:office-hours, or when a founder question is too vague to route. Asks six YC-style questions before any advice.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": true,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "onboard",
      "path": "c-level-agents/skills/onboard",
      "description": "Use for /cs-onboard, or when the virtual C-suite lacks company context. Interviews the founder and writes ~/.claude/company-context.md.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": false,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "post-mortem",
      "path": "c-level-agents/skills/post-mortem",
      "description": "Use for /c-level-agents:post-mortem, or when a decision hits its 90-day review or kill criteria. Scores it against the original assumptions and dissent.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": false,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "vpe-review",
      "path": "c-level-agents/skills/vpe-review",
      "description": "Use for /c-level-agents:vpe-review, or to challenge a plan touching delivery speed, eng hiring, team structure or on-call.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": true,
        "close_out": false
      },
      "references": []
    }
  ]
}
```

## assets/harnesses/commercial.json (inlined)

```json
{
  "schema": "agent-harness/manifest.v1",
  "domain": "commercial",
  "skill_count": 8,
  "loop_defaults": {
    "max_attempts_per_task": 3,
    "max_loop_iterations": 12,
    "escalate_on": [
      "attempts_exhausted",
      "no_verification_available",
      "destructive_or_irreversible_action",
      "goal_drift_detected"
    ]
  },
  "skills": [
    {
      "name": "channel-economics",
      "path": "commercial/skills/channel-economics",
      "description": "Use for a direct vs partner channel review: fully loaded cost to serve, channel ROI and the best channel mix under constraints. Runs cost_to_serve_calculator.py, channel_roi_analyzer.py and channel_mix_optimizer.py.",
      "tools": [
        {
          "script": "commercial/skills/channel-economics/scripts/channel_mix_optimizer.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 commercial/skills/channel-economics/scripts/channel_mix_optimizer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 commercial/skills/channel-economics/scripts/channel_mix_optimizer.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "commercial/skills/channel-economics/scripts/channel_roi_analyzer.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 commercial/skills/channel-economics/scripts/channel_roi_analyzer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 commercial/skills/channel-economics/scripts/channel_roi_analyzer.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "commercial/skills/channel-economics/scripts/cost_to_serve_calculator.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 commercial/skills/channel-economics/scripts/cost_to_serve_calculator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 commercial/skills/channel-economics/scripts/cost_to_serve_calculator.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "channel_anti_patterns.md",
        "channel_economics_canon.md",
        "cost_to_serve_canon.md"
      ]
    },
    {
      "name": "commercial-forecaster",
      "path": "commercial/skills/commercial-forecaster",
      "description": "Use when building a bookings, ARR, pipeline or NRR forecast, or a commit, best-case and pipeline board number. Forecasts with bookings_forecaster.py, projects cohorts with cohort_arr_projector.py and scores stage confidence with funnel_confidence_scorer.py, showing every conversion assumption.",
      "tools": [
        {
          "script": "commercial/skills/commercial-forecaster/scripts/bookings_forecaster.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 commercial/skills/commercial-forecaster/scripts/bookings_forecaster.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 commercial/skills/commercial-forecaster/scripts/bookings_forecaster.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "commercial/skills/commercial-forecaster/scripts/cohort_arr_projector.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 commercial/skills/commercial-forecaster/scripts/cohort_arr_projector.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 commercial/skills/commercial-forecaster/scripts/cohort_arr_projector.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "commercial/skills/commercial-forecaster/scripts/funnel_confidence_scorer.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 commercial/skills/commercial-forecaster/scripts/funnel_confidence_scorer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 commercial/skills/commercial-forecaster/scripts/funnel_confidence_scorer.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": true,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "cohort_analysis_canon.md",
        "forecast_anti_patterns.md",
        "saas_forecasting_canon.md"
      ]
    },
    {
      "name": "commercial-policy",
      "path": "commercial/skills/commercial-policy",
      "description": "Use when writing or revising discount rules: discount matrix, approver thresholds, exception flows and the deal framework sales works under. Builds the matrix with discount_matrix_builder.py, routes exceptions with exception_router.py and checks the policy with policy_linter.py.",
      "tools": [
        {
          "script": "commercial/skills/commercial-policy/scripts/discount_matrix_builder.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 commercial/skills/commercial-policy/scripts/discount_matrix_builder.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 commercial/skills/commercial-policy/scripts/discount_matrix_builder.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "commercial/skills/commercial-policy/scripts/exception_router.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 commercial/skills/commercial-policy/scripts/exception_router.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 commercial/skills/commercial-policy/scripts/exception_router.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "commercial/skills/commercial-policy/scripts/policy_linter.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 commercial/skills/commercial-policy/scripts/policy_linter.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 commercial/skills/commercial-policy/scripts/policy_linter.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "discount_governance_canon.md",
        "policy_anti_patterns.md",
        "policy_design_canon.md"
      ]
    },
    {
      "name": "commercial-skills",
      "path": "commercial/skills/commercial-skills",
      "description": "Use when a commercial request needs routing (pricing, deal review, discounts, partners, channels, policy, RFPs, forecasts): 'review this deal', 'should we discount'. Lists the commercial skills and routes to one.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "deal-desk",
      "path": "commercial/skills/deal-desk",
      "description": "Use before closing a deal that needs a discount beyond AE authority, has a redlined MSA or unclear per-deal economics. Scores it with deal_scorer.py, names approvers with discount_approval_router.py and flags risky terms with terms_redliner.py. Never auto-approves.",
      "tools": [
        {
          "script": "commercial/skills/deal-desk/scripts/deal_scorer.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 commercial/skills/deal-desk/scripts/deal_scorer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 commercial/skills/deal-desk/scripts/deal_scorer.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "commercial/skills/deal-desk/scripts/discount_approval_router.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 commercial/skills/deal-desk/scripts/discount_approval_router.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 commercial/skills/deal-desk/scripts/discount_approval_router.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "commercial/skills/deal-desk/scripts/terms_redliner.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 commercial/skills/deal-desk/scripts/terms_redliner.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 commercial/skills/deal-desk/scripts/terms_redliner.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": true,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "contract_landmines.md",
        "deal_desk_canon.md",
        "discount_economics.md"
      ]
    },
    {
      "name": "partnerships-architect",
      "path": "commercial/skills/partnerships-architect",
      "description": "Use when deciding whether to sign a partner, at which tier (referral, reseller, OEM, SI, alliance), with what joint GTM and revshare. Runs partner_tier_classifier.py, revshare_modeler.py and joint_gtm_planner.py.",
      "tools": [
        {
          "script": "commercial/skills/partnerships-architect/scripts/joint_gtm_planner.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 commercial/skills/partnerships-architect/scripts/joint_gtm_planner.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 commercial/skills/partnerships-architect/scripts/joint_gtm_planner.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "commercial/skills/partnerships-architect/scripts/partner_tier_classifier.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 commercial/skills/partnerships-architect/scripts/partner_tier_classifier.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 commercial/skills/partnerships-architect/scripts/partner_tier_classifier.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "commercial/skills/partnerships-architect/scripts/revshare_modeler.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 commercial/skills/partnerships-architect/scripts/revshare_modeler.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 commercial/skills/partnerships-architect/scripts/revshare_modeler.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "channel_partner_canon.md",
        "joint_gtm_canon.md",
        "partnership_anti_patterns.md"
      ]
    },
    {
      "name": "pricing-strategist",
      "path": "commercial/skills/pricing-strategist",
      "description": "Use when choosing or revisiting pricing: seat, usage, value-based, freemium or hybrid, Van Westendorp willingness-to-pay analysis, or Good/Better/Best tiers. Runs pricing_model_picker.py, wtp_analyzer.py and packaging_designer.py and returns a range, not one number.",
      "tools": [
        {
          "script": "commercial/skills/pricing-strategist/scripts/packaging_designer.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 commercial/skills/pricing-strategist/scripts/packaging_designer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 commercial/skills/pricing-strategist/scripts/packaging_designer.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "commercial/skills/pricing-strategist/scripts/pricing_model_picker.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 commercial/skills/pricing-strategist/scripts/pricing_model_picker.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 commercial/skills/pricing-strategist/scripts/pricing_model_picker.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "commercial/skills/pricing-strategist/scripts/wtp_analyzer.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 commercial/skills/pricing-strategist/scripts/wtp_analyzer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 commercial/skills/pricing-strategist/scripts/wtp_analyzer.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "packaging_anti_patterns.md",
        "saas_pricing_canon.md",
        "van_westendorp_methodology.md"
      ]
    },
    {
      "name": "rfp-responder",
      "path": "commercial/skills/rfp-responder",
      "description": "Use when an RFP, RFI, RFQ or security or vendor questionnaire arrives. Parses mandatory vs weighted requirements with rfp_parser.py, drafts proof-point answers with response_drafter.py and estimates win chance with winrate_predictor.py.",
      "tools": [
        {
          "script": "commercial/skills/rfp-responder/scripts/response_drafter.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 commercial/skills/rfp-responder/scripts/response_drafter.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 commercial/skills/rfp-responder/scripts/response_drafter.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "commercial/skills/rfp-responder/scripts/rfp_parser.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 commercial/skills/rfp-responder/scripts/rfp_parser.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 commercial/skills/rfp-responder/scripts/rfp_parser.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "commercial/skills/rfp-responder/scripts/winrate_predictor.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 commercial/skills/rfp-responder/scripts/winrate_predictor.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 commercial/skills/rfp-responder/scripts/winrate_predictor.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": true,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "rfp_anti_patterns.md",
        "rfp_strategy_canon.md",
        "shipley_method_canon.md"
      ]
    }
  ]
}
```

## assets/harnesses/compliance-os.json (inlined)

```json
{
  "schema": "agent-harness/manifest.v1",
  "domain": "compliance-os",
  "skill_count": 9,
  "loop_defaults": {
    "max_attempts_per_task": 3,
    "max_loop_iterations": 12,
    "escalate_on": [
      "attempts_exhausted",
      "no_verification_available",
      "destructive_or_irreversible_action",
      "goal_drift_detected"
    ]
  },
  "skills": [
    {
      "name": "ai-act-readiness",
      "path": "compliance-os/skills/ai-act-readiness",
      "description": "Use for /compliance-os:ai-act-readiness, or EU AI Act readiness questions during AI-system intake or before EU deployment.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "aims-audit",
      "path": "compliance-os/skills/aims-audit",
      "description": "Use for /compliance-os:aims-audit, or ISO 42001 readiness before stage 1 or an internal audit cycle.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "compliance-os",
      "path": "compliance-os/skills/compliance-os",
      "description": "Use when running several compliance frameworks at once: which apply, where controls overlap, a mock audit or one evidence checklist. Runs framework_selector.py, cross_framework_mapper.py, audit_simulator.py and evidence_pool_generator.py.",
      "tools": [
        {
          "script": "compliance-os/skills/compliance-os/scripts/audit_simulator.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 compliance-os/skills/compliance-os/scripts/audit_simulator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "compliance-os/skills/compliance-os/scripts/cross_framework_mapper.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 compliance-os/skills/compliance-os/scripts/cross_framework_mapper.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "compliance-os/skills/compliance-os/scripts/evidence_pool_generator.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 compliance-os/skills/compliance-os/scripts/evidence_pool_generator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "compliance-os/skills/compliance-os/scripts/framework_selector.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 compliance-os/skills/compliance-os/scripts/framework_selector.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "audit_simulation_methodology.md",
        "compliance_os_pattern.md",
        "cross_framework_overlap.md",
        "evidence_artifact_reuse_index.md",
        "evidence_management.md",
        "multi_framework_audit_playbook.md"
      ]
    },
    {
      "name": "compliance-readiness",
      "path": "compliance-os/skills/compliance-readiness",
      "description": "Use for /compliance-os:compliance-readiness, or before adding a framework or planning the annual audit calendar.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": false,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "fda-qsr-audit-prep",
      "path": "compliance-os/skills/fda-qsr-audit-prep",
      "description": "Use for /compliance-os:fda-qsr-audit-prep, or before an FDA inspection, QMSR internal audit or Form 483 response.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "gdpr-audit-prep",
      "path": "compliance-os/skills/gdpr-audit-prep",
      "description": "Use for /compliance-os:gdpr-audit-prep, or before a GDPR review, post-breach audit or DPA investigation.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "iso13485-audit-prep",
      "path": "compliance-os/skills/iso13485-audit-prep",
      "description": "Use for /compliance-os:iso13485-audit-prep, or before an ISO 13485 internal audit or DHF closure.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "iso27001-audit-prep",
      "path": "compliance-os/skills/iso27001-audit-prep",
      "description": "Use for /compliance-os:iso27001-audit-prep, or before an ISO 27001 internal, surveillance or stage 1 audit.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": false,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "soc2-audit-prep",
      "path": "compliance-os/skills/soc2-audit-prep",
      "description": "Use for /compliance-os:soc2-audit-prep, or before or during a SOC 2 Type II observation period.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": false,
        "close_out": false
      },
      "references": []
    }
  ]
}
```

## assets/harnesses/engineering-team.json (inlined)

```json
{
  "schema": "agent-harness/manifest.v1",
  "domain": "engineering-team",
  "skill_count": 54,
  "loop_defaults": {
    "max_attempts_per_task": 3,
    "max_loop_iterations": 12,
    "escalate_on": [
      "attempts_exhausted",
      "no_verification_available",
      "destructive_or_irreversible_action",
      "goal_drift_detected"
    ]
  },
  "skills": [
    {
      "name": "a11y-audit",
      "path": "engineering-team/a11y-audit/skills/a11y-audit",
      "description": "Use for any accessibility audit or a11y fix (WCAG 2.2 A/AA, color contrast, compliance report, CI check) in React, Next.js, Vue, Angular, Svelte or HTML. Scans with a11y_scanner.py and checks contrast with contrast_checker.py, then fixes and re-verifies.",
      "tools": [
        {
          "script": "engineering-team/a11y-audit/skills/a11y-audit/scripts/a11y_scanner.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering-team/a11y-audit/skills/a11y-audit/scripts/a11y_scanner.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering-team/a11y-audit/skills/a11y-audit/scripts/contrast_checker.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 engineering-team/a11y-audit/skills/a11y-audit/scripts/contrast_checker.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 engineering-team/a11y-audit/skills/a11y-audit/scripts/contrast_checker.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "aria-patterns.md",
        "audit-report-template.md",
        "ci-cd-integration.md",
        "color-contrast-guide.md",
        "examples-by-framework.md",
        "framework-a11y-patterns.md",
        "testing-checklist.md",
        "wcag-22-new-criteria.md",
        "wcag-quick-ref.md"
      ]
    },
    {
      "name": "google-workspace-cli",
      "path": "engineering-team/google-workspace-cli/skills/google-workspace-cli",
      "description": "Use for Google Workspace admin or automation from the gws CLI (Gmail, Drive, Sheets, Calendar, Docs, Chat, Tasks). Sets up auth with auth_setup_guide.py, diagnoses with gws_doctor.py, runs recipes with gws_recipe_runner.py and audits security with workspace_audit.py.",
      "tools": [
        {
          "script": "engineering-team/google-workspace-cli/skills/google-workspace-cli/scripts/auth_setup_guide.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering-team/google-workspace-cli/skills/google-workspace-cli/scripts/auth_setup_guide.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering-team/google-workspace-cli/skills/google-workspace-cli/scripts/gws_doctor.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering-team/google-workspace-cli/skills/google-workspace-cli/scripts/gws_doctor.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering-team/google-workspace-cli/skills/google-workspace-cli/scripts/gws_recipe_runner.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering-team/google-workspace-cli/skills/google-workspace-cli/scripts/gws_recipe_runner.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering-team/google-workspace-cli/skills/google-workspace-cli/scripts/output_analyzer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering-team/google-workspace-cli/skills/google-workspace-cli/scripts/output_analyzer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering-team/google-workspace-cli/skills/google-workspace-cli/scripts/workspace_audit.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering-team/google-workspace-cli/skills/google-workspace-cli/scripts/workspace_audit.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "gws-command-reference.md",
        "recipes-cookbook.md",
        "troubleshooting.md"
      ]
    },
    {
      "name": "browserstack",
      "path": "engineering-team/playwright-pro/skills/browserstack",
      "description": ">- Run tests on BrowserStack. Use when user mentions \"browserstack\", \"cross-browser\", \"cloud testing\", \"browser matrix\", \"test on safari\", \"test on firefox\", or \"browser compatibility\".",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "coverage",
      "path": "engineering-team/playwright-pro/skills/coverage",
      "description": ">- Analyze test coverage gaps. Use when user says \"test coverage\", \"what's not tested\", \"coverage gaps\", \"missing tests\", \"coverage report\", or \"what needs testing\".",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": false,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "fix",
      "path": "engineering-team/playwright-pro/skills/fix",
      "description": ">- Fix failing or flaky Playwright tests. Use when user says \"fix test\", \"flaky test\", \"test failing\", \"debug test\", \"test broken\", \"test passes sometimes\", or \"intermittent failure\".",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "generate",
      "path": "engineering-team/playwright-pro/skills/generate",
      "description": ">- Generate Playwright tests. Use when user says \"write tests\", \"generate tests\", \"add tests for\", \"test this component\", \"e2e test\", \"create test for\", \"test this page\", or \"test this feature\".",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "migrate",
      "path": "engineering-team/playwright-pro/skills/migrate",
      "description": ">- Migrate from Cypress or Selenium to Playwright. Use when user mentions \"cypress\", \"selenium\", \"migrate tests\", \"convert tests\", \"switch to playwright\", \"move from cypress\", or \"replace selenium\".",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "playwright-pro",
      "path": "engineering-team/playwright-pro/skills/pw",
      "description": "Use for any Playwright or end-to-end browser testing work: writing tests, fixing flaky ones, migrating from Cypress or Selenium, CI setup, TestRail or BrowserStack. Routes to the matching /pw sub-skill and its 55 templates.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": true,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "pw-init",
      "path": "engineering-team/playwright-pro/skills/pw-init",
      "description": ">- Set up Playwright in a project. Use when user says \"set up playwright\", \"add e2e tests\", \"configure playwright\", \"testing setup\", \"init playwright\", or \"add test infrastructure\".",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "pw-review",
      "path": "engineering-team/playwright-pro/skills/pw-review",
      "description": ">- Review Playwright tests for quality. Use when user says \"review tests\", \"check test quality\", \"audit tests\", \"improve tests\", \"test code review\", or \"playwright best practices check\".",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": false,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "report",
      "path": "engineering-team/playwright-pro/skills/report",
      "description": ">- Generate test report. Use when user says \"test report\", \"results summary\", \"test status\", \"show results\", \"test dashboard\", or \"how did tests go\".",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": true,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "testrail",
      "path": "engineering-team/playwright-pro/skills/testrail",
      "description": ">- Sync tests with TestRail. Use when user mentions \"testrail\", \"test management\", \"test cases\", \"test run\", \"sync test cases\", \"push results to testrail\", or \"import from testrail\".",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": true,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "extract",
      "path": "engineering-team/self-improving-agent/skills/extract",
      "description": "Turn a proven pattern or debugging solution into a standalone reusable skill with SKILL.md, reference docs, and examples. Use when the user runs /si:extract or asks to package a recurring solution from memory into a skill.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "memory-review",
      "path": "engineering-team/self-improving-agent/skills/memory-review",
      "description": "Analyze auto-memory for promotion candidates, stale entries, consolidation opportunities, and health metrics. Use when the user runs /si:memory-review or asks what has been learned and what should be promoted or pruned.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "memory-status",
      "path": "engineering-team/self-improving-agent/skills/memory-status",
      "description": "Memory health dashboard showing line counts, topic files, capacity, stale entries, and recommendations. Use when the user runs /si:memory-status or asks how full or healthy the agent memory is.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "promote",
      "path": "engineering-team/self-improving-agent/skills/promote",
      "description": "Graduate a proven pattern from auto-memory (MEMORY.md) to CLAUDE.md or .claude/rules/ for permanent enforcement. Use when the user runs /si:promote or asks to make a learned behavior permanent.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": false,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "remember",
      "path": "engineering-team/self-improving-agent/skills/remember",
      "description": "Explicitly save important knowledge to auto-memory with timestamp and context. Use when the user says 'remember this', asks you to capture a lesson so you stop repeating a mistake across sessions, or when a discovery is too important to rely on auto-capture.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": false,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "self-improving-agent",
      "path": "engineering-team/self-improving-agent/skills/self-improving-agent",
      "description": "Curate the agent's own memory into durable project knowledge. Reviews Claude Code auto-memory (MEMORY.md and its topic files) for learnings worth keeping, promotes proven ones into CLAUDE.md or .claude/rules/, records a correction as a lesson that persists across sessions, prunes stale or duplicate entries, and turns a recurring fix into a reusable skill. Use whenever the user asks what you have learned or saved about the project, which memories should become permanent rules, to remember a lesson or stop repeating a mistake, or to clean up, audit or check the health of memory.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": false,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "adversarial-reviewer",
      "path": "engineering-team/skills/adversarial-reviewer",
      "description": "Use before merging a PR or when a self-review feels too agreeable and the change needs a genuinely critical read. Reviews the diff through hostile reviewer personas that catch blind spots the author and a friendly reviewer share.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "ai-security",
      "path": "engineering-team/skills/ai-security",
      "description": "Use when assessing an AI/ML system or LLM agent for prompt injection, jailbreaks, model inversion, data poisoning or tool abuse. Maps findings to MITRE ATLAS and scores robustness with ai_threat_scanner.py.",
      "tools": [
        {
          "script": "engineering-team/skills/ai-security/scripts/ai_threat_scanner.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering-team/skills/ai-security/scripts/ai_threat_scanner.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": true,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "atlas-coverage.md"
      ]
    },
    {
      "name": "aws-solution-architect",
      "path": "engineering-team/skills/aws-solution-architect",
      "description": "Use when designing or costing an AWS architecture (serverless, Lambda, API Gateway, DynamoDB, ECS, Aurora, CloudFormation, migration to AWS). Designs it with architecture_designer.py, generates stacks with serverless_stack.py and finds savings with cost_optimizer.py.",
      "tools": [
        {
          "script": "engineering-team/skills/aws-solution-architect/scripts/architecture_designer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering-team/skills/aws-solution-architect/scripts/architecture_designer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering-team/skills/aws-solution-architect/scripts/cost_optimizer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering-team/skills/aws-solution-architect/scripts/cost_optimizer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering-team/skills/aws-solution-architect/scripts/serverless_stack.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering-team/skills/aws-solution-architect/scripts/serverless_stack.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "architecture_patterns.md",
        "best_practices.md",
        "service_selection.md"
      ]
    },
    {
      "name": "azure-cloud-architect",
      "path": "engineering-team/skills/azure-cloud-architect",
      "description": "Use when designing or costing an Azure architecture (AKS, App Service, Functions, Cosmos DB, Bicep or ARM, Azure DevOps, migration to Azure). Designs it with architecture_designer.py, generates Bicep with bicep_generator.py and finds savings with cost_optimizer.py.",
      "tools": [
        {
          "script": "engineering-team/skills/azure-cloud-architect/scripts/architecture_designer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering-team/skills/azure-cloud-architect/scripts/architecture_designer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering-team/skills/azure-cloud-architect/scripts/bicep_generator.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering-team/skills/azure-cloud-architect/scripts/bicep_generator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering-team/skills/azure-cloud-architect/scripts/cost_optimizer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering-team/skills/azure-cloud-architect/scripts/cost_optimizer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "architecture_patterns.md",
        "best_practices.md",
        "service_selection.md"
      ]
    },
    {
      "name": "cloud-security",
      "path": "engineering-team/skills/cloud-security",
      "description": "Use when checking AWS, Azure or GCP for security misconfigurations: IAM privilege escalation, public buckets, open security groups, IaC gaps. Runs cloud_posture_check.py and maps findings to MITRE ATT&CK.",
      "tools": [
        {
          "script": "engineering-team/skills/cloud-security/scripts/cloud_posture_check.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering-team/skills/cloud-security/scripts/cloud_posture_check.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": true,
        "verification": false,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "cspm-checks.md"
      ]
    },
    {
      "name": "code-reviewer",
      "path": "engineering-team/skills/code-reviewer",
      "description": "Use for any code review: a pull request, a diff, a commit, or a pasted function, handler or file in TypeScript, JavaScript, Python, Go, Swift, Kotlin, C#/.NET, Java, C, C++, Rust, Ruby, PHP or Dart/Flutter. Applies per-language rule packs (security such as SQL injection and missing auth, async and resource handling, error handling, performance) and scripts that score a PR's risk and complexity, then gives a merge verdict with blocking and non-blocking findings. Use whenever the user asks to review, check or look over code, says 'code review', 'review this PR', 'review this diff' or 'is this \u2026",
      "tools": [
        {
          "script": "engineering-team/skills/code-reviewer/scripts/code_quality_checker.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering-team/skills/code-reviewer/scripts/code_quality_checker.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering-team/skills/code-reviewer/scripts/pr_analyzer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering-team/skills/code-reviewer/scripts/pr_analyzer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering-team/skills/code-reviewer/scripts/review_report_generator.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering-team/skills/code-reviewer/scripts/review_report_generator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": false,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "email-template-builder",
      "path": "engineering-team/skills/email-template-builder",
      "description": "Use when adding or reworking transactional email (React Email templates, Resend, Postmark, SendGrid or SES, preview, i18n, dark mode, deliverability). Builds the template system and provider integration end to end.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "embedded-iot-mentor",
      "path": "engineering-team/skills/embedded-iot-mentor",
      "description": "Use for any embedded or IoT hardware project (ESP32, STM32, Arduino, Pico, firmware, PCB, MQTT, Home Assistant, sensor dashboards), before buying parts. Picks the MCU, board and toolchain, decides where readings go and gives a phased build plan with time and cost.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "hardware-selection.md"
      ]
    },
    {
      "name": "engineering-skills",
      "path": "engineering-team/skills/engineering-skills",
      "description": "Use when looking for which engineering-team skill fits a task (architecture, frontend, backend, QA, DevOps, security, AI/ML, data, cloud). Lists them and routes to one; load only that skill.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": false,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "epic-design",
      "path": "engineering-team/skills/epic-design",
      "description": "> Build immersive, cinematic 2.5D interactive websites using scroll storytelling, parallax depth, text animations, and premium scroll effects \u2014 no WebGL required. Use this skill for any web design task: landing pages, product sites, hero sections, scroll animations, parallax, sticky sections, section overlaps, floating products between sections, clip-path reveals, text that flies in from sides, words that light up on scroll, curtain drops, iris opens, card stacks, bleed typography, and any site that should feel cinematic or premium. Trigger on phrases like \"make it feel alive\", \"Apple-style \u2026",
      "tools": [
        {
          "script": "engineering-team/skills/epic-design/scripts/inspect-assets.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering-team/skills/epic-design/scripts/inspect-assets.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "accessibility.md",
        "asset-pipeline.md",
        "depth-system.md",
        "directional-reveals.md",
        "examples.md",
        "inter-section-effects.md",
        "motion-system.md",
        "performance.md",
        "text-animations.md"
      ]
    },
    {
      "name": "gcp-cloud-architect",
      "path": "engineering-team/skills/gcp-cloud-architect",
      "description": "Use when designing or costing a Google Cloud architecture (Cloud Run, GKE, Functions, Cloud SQL, BigQuery, migration to GCP). Designs it with architecture_designer.py, deploys with deployment_manager.py and finds savings with cost_optimizer.py.",
      "tools": [
        {
          "script": "engineering-team/skills/gcp-cloud-architect/scripts/architecture_designer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering-team/skills/gcp-cloud-architect/scripts/architecture_designer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering-team/skills/gcp-cloud-architect/scripts/cost_optimizer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering-team/skills/gcp-cloud-architect/scripts/cost_optimizer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering-team/skills/gcp-cloud-architect/scripts/deployment_manager.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering-team/skills/gcp-cloud-architect/scripts/deployment_manager.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "architecture_patterns.md",
        "best_practices.md",
        "service_selection.md"
      ]
    },
    {
      "name": "incident-commander",
      "path": "engineering-team/skills/incident-commander",
      "description": "Use when declaring or running a production incident or outage, or writing its post-incident review. Classifies severity with incident_classifier.py, rebuilds the timeline with timeline_reconstructor.py and drafts the PIR with pir_generator.py. Security incidents: incident-response.",
      "tools": [
        {
          "script": "engineering-team/skills/incident-commander/scripts/incident_classifier.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering-team/skills/incident-commander/scripts/incident_classifier.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering-team/skills/incident-commander/scripts/pir_generator.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering-team/skills/incident-commander/scripts/pir_generator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering-team/skills/incident-commander/scripts/timeline_reconstructor.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering-team/skills/incident-commander/scripts/timeline_reconstructor.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": true
      },
      "references": [
        "communication_templates.md",
        "incident-response-framework.md",
        "incident_severity_matrix.md",
        "rca_frameworks_guide.md",
        "reference-information.md",
        "sla-management-guide.md"
      ]
    },
    {
      "name": "incident-response",
      "path": "engineering-team/skills/incident-response",
      "description": "Use when a security incident is detected or suspected and needs triage, SEV1-SEV4 classification, escalation and forensic evidence collection. Runs incident_triage.py and follows the NIST SP 800-61 lifecycle. Outages: incident-commander.",
      "tools": [
        {
          "script": "engineering-team/skills/incident-response/scripts/incident_triage.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 engineering-team/skills/incident-response/scripts/incident_triage.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 engineering-team/skills/incident-response/scripts/incident_triage.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": true,
        "verification": true,
        "loop_discipline": false,
        "close_out": true
      },
      "references": [
        "regulatory-deadlines.md"
      ]
    },
    {
      "name": "ms365-tenant-manager",
      "path": "engineering-team/skills/ms365-tenant-manager",
      "description": "Use for Microsoft 365 tenant administration (Entra ID users, Exchange Online, Teams, licenses, Conditional Access, compliance reports). Plans setup with tenant_setup.py, bulk-manages users with user_management.py and generates PowerShell with powershell_generator.py.",
      "tools": [
        {
          "script": "engineering-team/skills/ms365-tenant-manager/scripts/powershell_generator.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering-team/skills/ms365-tenant-manager/scripts/powershell_generator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering-team/skills/ms365-tenant-manager/scripts/tenant_setup.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering-team/skills/ms365-tenant-manager/scripts/tenant_setup.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering-team/skills/ms365-tenant-manager/scripts/user_management.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering-team/skills/ms365-tenant-manager/scripts/user_management.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "powershell-templates.md",
        "security-policies.md",
        "troubleshooting.md"
      ]
    },
    {
      "name": "named-persona-adversarial-review",
      "path": "engineering-team/skills/named-persona-adversarial-review",
      "description": "Use when a PR has architectural or UX impact, or automated review feels generic, and you want it reviewed through named engineers' documented views (Torvalds, Thompson, Carmack, Beck, Jobs, Cagan). Cites the source for each persona's critique.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "persona_principles.md"
      ]
    },
    {
      "name": "red-green-proof",
      "path": "engineering-team/skills/red-green-proof",
      "description": "Turns a suspected bug into a proven one. Verify the cause against reality before claiming it, write a test that FAILS on the current code, apply the fix, watch it pass \u2014 then revert the fix and confirm the test goes red again, because a test that passes both ways proves nothing. Invoked bare after a debugging conversation, it takes the target from context rather than asking. Use when fixing a bug, investigating an incident, hardening a flaky area, or when asked to \"add tests that reveal the bug\". Triggers on \"/red-green-proof\", \"prove the bug\", \"red-green\", \"make the test fail first\", \"is \u2026",
      "tools": [
        {
          "script": "engineering-team/skills/red-green-proof/scripts/red_green_evidence.py",
          "wired": false,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering-team/skills/red-green-proof/scripts/red_green_evidence.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": true
      },
      "references": []
    },
    {
      "name": "red-team",
      "path": "engineering-team/skills/red-team",
      "description": "Use when planning or running an authorized red team engagement or attack path analysis. Plans the kill chain with engagement_planner.py: MITRE ATT&CK techniques, choke points, OPSEC risk and crown jewels.",
      "tools": [
        {
          "script": "engineering-team/skills/red-team/scripts/engagement_planner.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering-team/skills/red-team/scripts/engagement_planner.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": true
      },
      "references": [
        "attack-path-methodology.md"
      ]
    },
    {
      "name": "security-pen-testing",
      "path": "engineering-team/skills/security-pen-testing",
      "description": "Use for an authorized penetration test, vulnerability scan or OWASP Top 10 check of an app or API. Scans with vulnerability_scanner.py, audits dependencies with dependency_auditor.py and writes the report with pentest_report_generator.py.",
      "tools": [
        {
          "script": "engineering-team/skills/security-pen-testing/scripts/dependency_auditor.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering-team/skills/security-pen-testing/scripts/dependency_auditor.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering-team/skills/security-pen-testing/scripts/pentest_report_generator.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 engineering-team/skills/security-pen-testing/scripts/pentest_report_generator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 engineering-team/skills/security-pen-testing/scripts/pentest_report_generator.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "engineering-team/skills/security-pen-testing/scripts/vulnerability_scanner.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering-team/skills/security-pen-testing/scripts/vulnerability_scanner.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "attack_patterns.md",
        "owasp_top_10_checklist.md",
        "responsible_disclosure.md"
      ]
    },
    {
      "name": "senior-architect",
      "path": "engineering-team/skills/senior-architect",
      "description": "Use for system architecture decisions (monolith vs microservices, database choice, scalability, ADRs, design reviews) or architecture diagrams. Analyzes dependencies with dependency_analyzer.py, assesses the project with project_architect.py and draws Mermaid or PlantUML with architecture_diagram_generator.py.",
      "tools": [
        {
          "script": "engineering-team/skills/senior-architect/scripts/architecture_diagram_generator.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering-team/skills/senior-architect/scripts/architecture_diagram_generator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering-team/skills/senior-architect/scripts/dependency_analyzer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering-team/skills/senior-architect/scripts/dependency_analyzer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering-team/skills/senior-architect/scripts/project_architect.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering-team/skills/senior-architect/scripts/project_architect.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "architecture_patterns.md",
        "system_design_workflows.md",
        "tech_decision_guide.md"
      ]
    },
    {
      "name": "senior-backend",
      "path": "engineering-team/skills/senior-backend",
      "description": "Use for backend work: REST or GraphQL APIs, auth, microservices, PostgreSQL queries, migrations or load tests. Decides with backend_decision_engine.py, scaffolds with api_scaffolder.py, migrates with database_migration_tool.py and load-tests with api_load_tester.py.",
      "tools": [
        {
          "script": "engineering-team/skills/senior-backend/scripts/api_load_tester.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering-team/skills/senior-backend/scripts/api_load_tester.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering-team/skills/senior-backend/scripts/api_scaffolder.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering-team/skills/senior-backend/scripts/api_scaffolder.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering-team/skills/senior-backend/scripts/backend_decision_engine.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 engineering-team/skills/senior-backend/scripts/backend_decision_engine.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 engineering-team/skills/senior-backend/scripts/backend_decision_engine.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "engineering-team/skills/senior-backend/scripts/database_migration_tool.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering-team/skills/senior-backend/scripts/database_migration_tool.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": true,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "api_design_patterns.md",
        "backend_security_practices.md",
        "composition_map.md",
        "database_optimization_guide.md",
        "forcing_questions.md"
      ]
    },
    {
      "name": "senior-computer-vision",
      "path": "engineering-team/skills/senior-computer-vision",
      "description": "Use for computer vision work: object detection, segmentation, training a custom model, or optimizing and deploying inference (YOLO, DETR, SAM, ONNX, TensorRT). Builds datasets with dataset_pipeline_builder.py, trains with vision_model_trainer.py and tunes inference with inference_optimizer.py.",
      "tools": [
        {
          "script": "engineering-team/skills/senior-computer-vision/scripts/dataset_pipeline_builder.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering-team/skills/senior-computer-vision/scripts/dataset_pipeline_builder.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering-team/skills/senior-computer-vision/scripts/inference_optimizer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering-team/skills/senior-computer-vision/scripts/inference_optimizer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering-team/skills/senior-computer-vision/scripts/vision_model_trainer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering-team/skills/senior-computer-vision/scripts/vision_model_trainer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "computer_vision_architectures.md",
        "object_detection_optimization.md",
        "production_vision_systems.md",
        "reference-docs-and-commands.md"
      ]
    },
    {
      "name": "senior-data-engineer",
      "path": "engineering-team/skills/senior-data-engineer",
      "description": "Use for data pipelines and ETL or ELT (Spark, Airflow, dbt, Kafka, data modeling, data quality). Orchestrates with pipeline_orchestrator.py, validates with data_quality_validator.py and tunes jobs with etl_performance_optimizer.py.",
      "tools": [
        {
          "script": "engineering-team/skills/senior-data-engineer/scripts/data_quality_validator.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering-team/skills/senior-data-engineer/scripts/data_quality_validator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering-team/skills/senior-data-engineer/scripts/etl_performance_optimizer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering-team/skills/senior-data-engineer/scripts/etl_performance_optimizer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering-team/skills/senior-data-engineer/scripts/pipeline_orchestrator.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering-team/skills/senior-data-engineer/scripts/pipeline_orchestrator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "data_modeling_patterns.md",
        "data_pipeline_architecture.md",
        "dataops_best_practices.md",
        "troubleshooting.md",
        "workflows.md"
      ]
    },
    {
      "name": "senior-data-scientist",
      "path": "engineering-team/skills/senior-data-scientist",
      "description": "Use for experiment design, causal inference, feature engineering or predictive model evaluation on tabular data. Designs A/B tests with experiment_designer.py, builds features with feature_engineering_pipeline.py and evaluates models with model_evaluation_suite.py.",
      "tools": [
        {
          "script": "engineering-team/skills/senior-data-scientist/scripts/experiment_designer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering-team/skills/senior-data-scientist/scripts/experiment_designer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering-team/skills/senior-data-scientist/scripts/feature_engineering_pipeline.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering-team/skills/senior-data-scientist/scripts/feature_engineering_pipeline.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering-team/skills/senior-data-scientist/scripts/model_evaluation_suite.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering-team/skills/senior-data-scientist/scripts/model_evaluation_suite.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "experiment_design_frameworks.md",
        "feature_engineering_patterns.md",
        "statistical_methods_advanced.md"
      ]
    },
    {
      "name": "senior-devops",
      "path": "engineering-team/skills/senior-devops",
      "description": "Use for CI/CD pipelines, infrastructure as code, containers and deployments on AWS, GCP or Azure. Generates pipelines with pipeline_generator.py, scaffolds Terraform with terraform_scaffolder.py and manages releases with deployment_manager.py.",
      "tools": [
        {
          "script": "engineering-team/skills/senior-devops/scripts/deployment_manager.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering-team/skills/senior-devops/scripts/deployment_manager.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering-team/skills/senior-devops/scripts/pipeline_generator.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering-team/skills/senior-devops/scripts/pipeline_generator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering-team/skills/senior-devops/scripts/terraform_scaffolder.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering-team/skills/senior-devops/scripts/terraform_scaffolder.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "cicd_pipeline_guide.md",
        "deployment_strategies.md",
        "infrastructure_as_code.md"
      ]
    },
    {
      "name": "senior-frontend",
      "path": "engineering-team/skills/senior-frontend",
      "description": "Use for React, Next.js, TypeScript or Tailwind work: components, performance, bundle size, scaffolding or frontend review. Decides with frontend_decision_engine.py, scaffolds with frontend_scaffolder.py and component_generator.py, and analyzes bundles with bundle_analyzer.py.",
      "tools": [
        {
          "script": "engineering-team/skills/senior-frontend/scripts/bundle_analyzer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering-team/skills/senior-frontend/scripts/bundle_analyzer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering-team/skills/senior-frontend/scripts/component_generator.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering-team/skills/senior-frontend/scripts/component_generator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering-team/skills/senior-frontend/scripts/frontend_decision_engine.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 engineering-team/skills/senior-frontend/scripts/frontend_decision_engine.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 engineering-team/skills/senior-frontend/scripts/frontend_decision_engine.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "engineering-team/skills/senior-frontend/scripts/frontend_scaffolder.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering-team/skills/senior-frontend/scripts/frontend_scaffolder.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": true,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "composition_map.md",
        "forcing_questions.md",
        "frontend_best_practices.md",
        "nextjs_optimization_guide.md",
        "react_patterns.md"
      ]
    },
    {
      "name": "senior-fullstack",
      "path": "engineering-team/skills/senior-fullstack",
      "description": "Use when starting a fullstack project, choosing a stack (Next.js, FastAPI, MERN, Django) or auditing a codebase's quality. Picks the stack with fullstack_decision_engine.py, scaffolds with project_scaffolder.py and scores code with code_quality_analyzer.py.",
      "tools": [
        {
          "script": "engineering-team/skills/senior-fullstack/scripts/code_quality_analyzer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering-team/skills/senior-fullstack/scripts/code_quality_analyzer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering-team/skills/senior-fullstack/scripts/fullstack_decision_engine.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 engineering-team/skills/senior-fullstack/scripts/fullstack_decision_engine.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 engineering-team/skills/senior-fullstack/scripts/fullstack_decision_engine.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "engineering-team/skills/senior-fullstack/scripts/project_scaffolder.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering-team/skills/senior-fullstack/scripts/project_scaffolder.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": true,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "architecture_patterns.md",
        "composition_map.md",
        "development_workflows.md",
        "forcing_questions.md",
        "tech_stack_guide.md"
      ]
    },
    {
      "name": "senior-ml-engineer",
      "path": "engineering-team/skills/senior-ml-engineer",
      "description": "Use for putting ML models or LLM features into production: deployment, MLOps, drift monitoring, RAG pipelines, LLM API cost and retries. Deploys with model_deployment_pipeline.py, monitors with ml_monitoring_suite.py and builds RAG with rag_system_builder.py.",
      "tools": [
        {
          "script": "engineering-team/skills/senior-ml-engineer/scripts/ml_monitoring_suite.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering-team/skills/senior-ml-engineer/scripts/ml_monitoring_suite.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering-team/skills/senior-ml-engineer/scripts/model_deployment_pipeline.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering-team/skills/senior-ml-engineer/scripts/model_deployment_pipeline.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering-team/skills/senior-ml-engineer/scripts/rag_system_builder.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering-team/skills/senior-ml-engineer/scripts/rag_system_builder.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": true,
        "verification": false,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "llm_integration_guide.md",
        "mlops_production_patterns.md",
        "rag_system_architecture.md"
      ]
    },
    {
      "name": "senior-prompt-engineer",
      "path": "engineering-team/skills/senior-prompt-engineer",
      "description": "Use when optimizing a prompt, building an eval set, measuring RAG retrieval quality or validating an agent's tool config. Iterates with prompt_optimizer.py, scores RAG with rag_evaluator.py and checks agents with agent_orchestrator.py.",
      "tools": [
        {
          "script": "engineering-team/skills/senior-prompt-engineer/scripts/agent_orchestrator.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering-team/skills/senior-prompt-engineer/scripts/agent_orchestrator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering-team/skills/senior-prompt-engineer/scripts/prompt_optimizer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering-team/skills/senior-prompt-engineer/scripts/prompt_optimizer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering-team/skills/senior-prompt-engineer/scripts/rag_evaluator.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering-team/skills/senior-prompt-engineer/scripts/rag_evaluator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "agentic_system_design.md",
        "llm_evaluation_frameworks.md",
        "prompt_engineering_patterns.md"
      ]
    },
    {
      "name": "senior-qa",
      "path": "engineering-team/skills/senior-qa",
      "description": "Use for generating or improving tests in React or Next.js apps (Jest, React Testing Library, MSW, Playwright, coverage gaps). Generates suites with test_suite_generator.py, scaffolds E2E with e2e_test_scaffolder.py and reads coverage with coverage_analyzer.py.",
      "tools": [
        {
          "script": "engineering-team/skills/senior-qa/scripts/coverage_analyzer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering-team/skills/senior-qa/scripts/coverage_analyzer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering-team/skills/senior-qa/scripts/e2e_test_scaffolder.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering-team/skills/senior-qa/scripts/e2e_test_scaffolder.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering-team/skills/senior-qa/scripts/test_suite_generator.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering-team/skills/senior-qa/scripts/test_suite_generator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": true,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "qa_best_practices.md",
        "test_automation_patterns.md",
        "testing_strategies.md"
      ]
    },
    {
      "name": "senior-secops",
      "path": "engineering-team/skills/senior-secops",
      "description": "Use for application security operations: security reviews, CVE remediation, hardening, secrets and auth, or SOC 2, PCI-DSS, HIPAA and GDPR checks. Scans with security_scanner.py, assesses CVEs with vulnerability_assessor.py and checks controls with compliance_checker.py.",
      "tools": [
        {
          "script": "engineering-team/skills/senior-secops/scripts/compliance_checker.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering-team/skills/senior-secops/scripts/compliance_checker.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering-team/skills/senior-secops/scripts/security_scanner.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering-team/skills/senior-secops/scripts/security_scanner.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering-team/skills/senior-secops/scripts/vulnerability_assessor.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering-team/skills/senior-secops/scripts/vulnerability_assessor.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": true,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "compliance_requirements.md",
        "security_standards.md",
        "vulnerability_management_guide.md"
      ]
    },
    {
      "name": "senior-security",
      "path": "engineering-team/skills/senior-security",
      "description": "Use for STRIDE threat modeling, DREAD scoring or a quick secret scan, or to route a security request to the right specialist. Models threats with threat_modeler.py and scans with secret_scanner.py.",
      "tools": [
        {
          "script": "engineering-team/skills/senior-security/scripts/secret_scanner.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering-team/skills/senior-security/scripts/secret_scanner.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering-team/skills/senior-security/scripts/threat_modeler.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering-team/skills/senior-security/scripts/threat_modeler.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "cryptography-implementation.md",
        "security-architecture-patterns.md",
        "threat-modeling-guide.md"
      ]
    },
    {
      "name": "stripe-integration-expert",
      "path": "engineering-team/skills/stripe-integration-expert",
      "description": "Use for any Stripe integration: subscriptions, trials, proration, checkout, usage billing, webhooks, customer portal or invoicing in Next.js, Express or Django. Writes idempotent webhook handlers and debugs delivery failures.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "tdd-guide",
      "path": "engineering-team/skills/tdd-guide",
      "description": "Use when writing tests first, generating tests, fixtures or mocks, or closing coverage gaps in Jest, Pytest, JUnit, Vitest or Mocha. Drives red-green-refactor with tdd_workflow.py, generates tests with test_generator.py and reads coverage with coverage_analyzer.py.",
      "tools": [
        {
          "script": "engineering-team/skills/tdd-guide/scripts/coverage_analyzer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering-team/skills/tdd-guide/scripts/coverage_analyzer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering-team/skills/tdd-guide/scripts/fixture_generator.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering-team/skills/tdd-guide/scripts/fixture_generator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering-team/skills/tdd-guide/scripts/format_detector.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering-team/skills/tdd-guide/scripts/format_detector.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering-team/skills/tdd-guide/scripts/framework_adapter.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering-team/skills/tdd-guide/scripts/framework_adapter.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering-team/skills/tdd-guide/scripts/metrics_calculator.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering-team/skills/tdd-guide/scripts/metrics_calculator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering-team/skills/tdd-guide/scripts/output_formatter.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering-team/skills/tdd-guide/scripts/output_formatter.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering-team/skills/tdd-guide/scripts/tdd_workflow.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering-team/skills/tdd-guide/scripts/tdd_workflow.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering-team/skills/tdd-guide/scripts/test_generator.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering-team/skills/tdd-guide/scripts/test_generator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "ci-integration.md",
        "framework-guide.md",
        "tdd-best-practices.md"
      ]
    },
    {
      "name": "tech-stack-evaluator",
      "path": "engineering-team/skills/tech-stack-evaluator",
      "description": "Use when comparing frameworks or technology stacks, or deciding on a migration, before committing. Compares with stack_comparator.py, computes TCO with tco_calculator.py, scores ecosystem health with ecosystem_analyzer.py and assesses migration with migration_analyzer.py.",
      "tools": [
        {
          "script": "engineering-team/skills/tech-stack-evaluator/scripts/ecosystem_analyzer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering-team/skills/tech-stack-evaluator/scripts/ecosystem_analyzer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering-team/skills/tech-stack-evaluator/scripts/format_detector.py",
          "wired": false,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering-team/skills/tech-stack-evaluator/scripts/format_detector.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering-team/skills/tech-stack-evaluator/scripts/migration_analyzer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering-team/skills/tech-stack-evaluator/scripts/migration_analyzer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering-team/skills/tech-stack-evaluator/scripts/report_generator.py",
          "wired": false,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering-team/skills/tech-stack-evaluator/scripts/report_generator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering-team/skills/tech-stack-evaluator/scripts/security_assessor.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering-team/skills/tech-stack-evaluator/scripts/security_assessor.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering-team/skills/tech-stack-evaluator/scripts/stack_comparator.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering-team/skills/tech-stack-evaluator/scripts/stack_comparator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering-team/skills/tech-stack-evaluator/scripts/tco_calculator.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering-team/skills/tech-stack-evaluator/scripts/tco_calculator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "examples.md",
        "metrics.md",
        "workflows.md"
      ]
    },
    {
      "name": "threat-detection",
      "path": "engineering-team/skills/threat-detection",
      "description": "Use when hunting threats, sweeping IOCs or looking for anomalies in logs and telemetry. Ranks ATT&CK-mapped signals and z-score anomalies with threat_signal_analyzer.py.",
      "tools": [
        {
          "script": "engineering-team/skills/threat-detection/scripts/threat_signal_analyzer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering-team/skills/threat-detection/scripts/threat_signal_analyzer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": true,
        "verification": false,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "hunt-playbooks.md"
      ]
    },
    {
      "name": "snowflake-development",
      "path": "engineering-team/snowflake-development/skills/snowflake-development",
      "description": "Use for Snowflake work: SQL, Dynamic Tables, Streams and Tasks, Cortex AI functions and agents, Snowpark Python, dbt on Snowflake, or Snowflake errors. Helps with queries via snowflake_query_helper.py.",
      "tools": [
        {
          "script": "engineering-team/snowflake-development/skills/snowflake-development/scripts/snowflake_query_helper.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering-team/snowflake-development/skills/snowflake-development/scripts/snowflake_query_helper.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": true
      },
      "references": [
        "cortex_ai_and_agents.md",
        "snowflake_sql_and_pipelines.md",
        "troubleshooting.md"
      ]
    }
  ]
}
```

## assets/harnesses/engineering.json (inlined)

```json
{
  "schema": "agent-harness/manifest.v1",
  "domain": "engineering",
  "skill_count": 97,
  "loop_defaults": {
    "max_attempts_per_task": 3,
    "max_loop_iterations": 12,
    "escalate_on": [
      "attempts_exhausted",
      "no_verification_available",
      "destructive_or_irreversible_action",
      "goal_drift_detected"
    ]
  },
  "skills": [
    {
      "name": "agent-harness",
      "path": "engineering/agent-harness/skills/agent-harness",
      "description": "Turn any domain folder of skills into a bounded agentic loop: compile a goal into a verifiable task plan, execute tasks with the domain's own tools, verify every task with machine-run checks, retry with caps, escalate to a human when budgets exhaust, and refuse to close until everything is verified or explicitly waived. Use when you want an agent or subagent to pick up a goal and drive it to a verified close across one of this repo's 18 domains ('run this goal through the engineering harness', 'set up an agentic loop for marketing work', 'make the finance domain self-verifying'). NOT for \u2026",
      "tools": [
        {
          "script": "engineering/agent-harness/skills/agent-harness/scripts/goal_compiler.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 engineering/agent-harness/skills/agent-harness/scripts/goal_compiler.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 engineering/agent-harness/skills/agent-harness/scripts/goal_compiler.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "engineering/agent-harness/skills/agent-harness/scripts/harness_manifest_builder.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 engineering/agent-harness/skills/agent-harness/scripts/harness_manifest_builder.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 engineering/agent-harness/skills/agent-harness/scripts/harness_manifest_builder.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "engineering/agent-harness/skills/agent-harness/scripts/loop_controller.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 engineering/agent-harness/skills/agent-harness/scripts/loop_controller.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 engineering/agent-harness/skills/agent-harness/scripts/loop_controller.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": true,
        "verification": true,
        "loop_discipline": true,
        "close_out": true
      },
      "references": [
        "agentic_loop_canon.md",
        "domain_harness_design.md",
        "verification_discipline.md"
      ]
    },
    {
      "name": "agent-memory",
      "path": "engineering/agent-memory/skills/agent-memory",
      "description": "Use when an agent keeps relearning the same correction, CLAUDE.md has grown unreadable, or you need to trace where a remembered rule came from. Promotes facts through four tiers only on recurrence across sessions and days, with memory_promote.py and a human adopt step.",
      "tools": [
        {
          "script": "engineering/agent-memory/skills/agent-memory/scripts/memory_core.py",
          "wired": false,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/agent-memory/skills/agent-memory/scripts/memory_core.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering/agent-memory/skills/agent-memory/scripts/memory_extract.py",
          "wired": false,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 engineering/agent-memory/skills/agent-memory/scripts/memory_extract.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 engineering/agent-memory/skills/agent-memory/scripts/memory_extract.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "engineering/agent-memory/skills/agent-memory/scripts/memory_inspect.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 engineering/agent-memory/skills/agent-memory/scripts/memory_inspect.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 engineering/agent-memory/skills/agent-memory/scripts/memory_inspect.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "engineering/agent-memory/skills/agent-memory/scripts/memory_promote.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 engineering/agent-memory/skills/agent-memory/scripts/memory_promote.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 engineering/agent-memory/skills/agent-memory/scripts/memory_promote.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "engineering/agent-memory/skills/agent-memory/scripts/validate_examples.py",
          "wired": false,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/agent-memory/skills/agent-memory/scripts/validate_examples.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": true,
        "verification": false,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "hook_capture_discipline.md",
        "promotion_gate_design.md",
        "tiered_memory_canon.md"
      ]
    },
    {
      "name": "agent-regression-evals",
      "path": "engineering/agent-regression-evals/skills/agent-regression-evals",
      "description": "Use before shipping any agent, prompt, model or tool change, or when a pass-rate drop needs a verdict. Runs repeated trials, gates candidate vs baseline with paired statistics in regression_gate.py, checks tool-call trajectories and finds flaky cases.",
      "tools": [
        {
          "script": "engineering/agent-regression-evals/skills/agent-regression-evals/scripts/flake_detector.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 engineering/agent-regression-evals/skills/agent-regression-evals/scripts/flake_detector.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 engineering/agent-regression-evals/skills/agent-regression-evals/scripts/flake_detector.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "engineering/agent-regression-evals/skills/agent-regression-evals/scripts/regression_gate.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 engineering/agent-regression-evals/skills/agent-regression-evals/scripts/regression_gate.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 engineering/agent-regression-evals/skills/agent-regression-evals/scripts/regression_gate.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "engineering/agent-regression-evals/skills/agent-regression-evals/scripts/trajectory_checker.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 engineering/agent-regression-evals/skills/agent-regression-evals/scripts/trajectory_checker.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 engineering/agent-regression-evals/skills/agent-regression-evals/scripts/trajectory_checker.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": true,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "eval_statistics.md",
        "flaky_cases_and_quarantine.md",
        "trajectory_grading.md"
      ]
    },
    {
      "name": "agenthub",
      "path": "engineering/agenthub/skills/agenthub",
      "description": "Use when a task should be attempted by several agents in parallel and the best result kept (code speed, copy variants, research angles). Spawns N agents in git worktrees, ranks results by metric or judge with result_ranker.py and merges the winner.",
      "tools": [
        {
          "script": "engineering/agenthub/skills/agenthub/scripts/board_manager.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/agenthub/skills/agenthub/scripts/board_manager.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering/agenthub/skills/agenthub/scripts/dag_analyzer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/agenthub/skills/agenthub/scripts/dag_analyzer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering/agenthub/skills/agenthub/scripts/dry_run.py",
          "wired": false,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/agenthub/skills/agenthub/scripts/dry_run.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering/agenthub/skills/agenthub/scripts/hub_init.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/agenthub/skills/agenthub/scripts/hub_init.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering/agenthub/skills/agenthub/scripts/result_ranker.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/agenthub/skills/agenthub/scripts/result_ranker.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering/agenthub/skills/agenthub/scripts/session_manager.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/agenthub/skills/agenthub/scripts/session_manager.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "agent-templates.md",
        "coordination-strategies.md",
        "dag-patterns.md"
      ]
    },
    {
      "name": "board",
      "path": "engineering/agenthub/skills/board",
      "description": "Use to post or read messages on the AgentHub coordination board between competing agents.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": false,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "eval",
      "path": "engineering/agenthub/skills/eval",
      "description": "Use to score and pick a winner among finished AgentHub agents by metric or judge.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": false,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "hub-init",
      "path": "engineering/agenthub/skills/hub-init",
      "description": "Use for /hub-init, or to start an AgentHub competition: task, agent count and evaluation criteria.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": false,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "hub-run",
      "path": "engineering/agenthub/skills/hub-run",
      "description": "Use for /hub-run, or to run a whole AgentHub competition end to end: init, baseline, spawn, eval and merge.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": false,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "hub-status",
      "path": "engineering/agenthub/skills/hub-status",
      "description": "Use for /hub-status, or to check AgentHub agent progress, branches and DAG state.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": false,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "merge",
      "path": "engineering/agenthub/skills/merge",
      "description": "Use to land the winning AgentHub branch, archive the others and clean up worktrees.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": false,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "spawn",
      "path": "engineering/agenthub/skills/spawn",
      "description": "Use to launch the competing agents for an initialized AgentHub session in isolated worktrees.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "ar-resume",
      "path": "engineering/autoresearch-agent/skills/ar-resume",
      "description": "Use for /ar-resume, or to continue a paused autoresearch experiment from its branch and results history.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": true,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "ar-run",
      "path": "engineering/autoresearch-agent/skills/ar-run",
      "description": "Use for /ar-run, or to run one manual autoresearch iteration: edit, evaluate, keep or discard.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": true,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "ar-status",
      "path": "engineering/autoresearch-agent/skills/ar-status",
      "description": "Use for /ar-status, or to see an autoresearch experiment's results, active loops and progress.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": false,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "autoresearch-agent",
      "path": "engineering/autoresearch-agent/skills/autoresearch-agent",
      "description": "Use when a file should be improved against a measurable metric (speed, bundle size, pass rate, prompt or headline score), before hand-tuning it. Loops edit, run_experiment.py, keep or git reset on a fixed evaluator; needs an eval command and a git repo.",
      "tools": [
        {
          "script": "engineering/autoresearch-agent/skills/autoresearch-agent/scripts/log_results.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/autoresearch-agent/skills/autoresearch-agent/scripts/log_results.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering/autoresearch-agent/skills/autoresearch-agent/scripts/run_experiment.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/autoresearch-agent/skills/autoresearch-agent/scripts/run_experiment.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering/autoresearch-agent/skills/autoresearch-agent/scripts/setup_experiment.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/autoresearch-agent/skills/autoresearch-agent/scripts/setup_experiment.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "experiment-domains.md",
        "program-template.md"
      ]
    },
    {
      "name": "ar-loop",
      "path": "engineering/autoresearch-agent/skills/ar-loop",
      "description": "Use for /ar-loop, or to run an autoresearch experiment on a schedule (10 min to monthly) with CronCreate.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": true,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "setup",
      "path": "engineering/autoresearch-agent/skills/setup",
      "description": "Use for /autoresearch-agent:setup, or to start a new autoresearch experiment: target, eval command, metric, direction, evaluator.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "behuman",
      "path": "engineering/behuman/skills/behuman",
      "description": "Use when the user asks for less robotic, more human replies ('be real', 'talk like a person', 'mirror mode'), or the conversation is emotionally heavy (grief, job loss, fear). Drops lists and hedging for a direct, warm voice. Not for code or factual lookups.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "api-integration.md"
      ]
    },
    {
      "name": "book-to-skill",
      "path": "engineering/book-to-skill/skills/book-to-skill",
      "description": "Use when turning a book, docs folder or spec collection (PDF, EPUB, DOCX, HTML, Markdown) into an agent skill, before summarizing it by hand. Extracts with extract_document.py, compiles chapters, glossary and cheatsheet, validates with book_skill_validator.py and enforces a rights gate.",
      "tools": [
        {
          "script": "engineering/book-to-skill/skills/book-to-skill/scripts/book_skill_validator.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 engineering/book-to-skill/skills/book-to-skill/scripts/book_skill_validator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 engineering/book-to-skill/skills/book-to-skill/scripts/book_skill_validator.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "engineering/book-to-skill/skills/book-to-skill/scripts/extract_document.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 engineering/book-to-skill/skills/book-to-skill/scripts/extract_document.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 engineering/book-to-skill/skills/book-to-skill/scripts/extract_document.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "engineering/book-to-skill/skills/book-to-skill/scripts/skill_plugin_emitter.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 engineering/book-to-skill/skills/book-to-skill/scripts/skill_plugin_emitter.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 engineering/book-to-skill/skills/book-to-skill/scripts/skill_plugin_emitter.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "engineering/book-to-skill/skills/book-to-skill/scripts/token_budget_estimator.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 engineering/book-to-skill/skills/book-to-skill/scripts/token_budget_estimator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 engineering/book-to-skill/skills/book-to-skill/scripts/token_budget_estimator.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": true,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "conversion_workflow.md",
        "document_extraction_pipeline.md",
        "knowledge_extraction_canon.md",
        "progressive_disclosure_budgets.md",
        "rights_and_provenance.md"
      ]
    },
    {
      "name": "boost-asio-pro",
      "path": "engineering/boost-asio-pro",
      "description": "Use for any C++ networking code with Boost.Asio or standalone Asio (TCP/UDP, SSL, timers, strands, io_context, co_spawn, awaitable, completion handlers), before writing or reviewing it. Applies lifetime, strand and cancellation rules that avoid the classic async bugs.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": true
      },
      "references": [
        "build.md",
        "classic-boost.md",
        "coroutines.md",
        "pre-cpp20.md",
        "ssl.md"
      ]
    },
    {
      "name": "caveman",
      "path": "engineering/caveman/skills/caveman",
      "description": "> Ultra-compressed communication mode. Cuts token usage ~75% by dropping filler, articles, and pleasantries while keeping full technical accuracy. Use when user says \"caveman mode\", \"talk like caveman\", \"use caveman\", \"less tokens\", \"be brief\", or invokes /caveman.",
      "tools": [
        {
          "script": "engineering/caveman/skills/caveman/scripts/caveman_compressor.py",
          "wired": false,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/caveman/skills/caveman/scripts/caveman_compressor.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering/caveman/skills/caveman/scripts/caveman_lint.py",
          "wired": false,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/caveman/skills/caveman/scripts/caveman_lint.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering/caveman/skills/caveman/scripts/token_savings_estimator.py",
          "wired": false,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/caveman/skills/caveman/scripts/token_savings_estimator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "companion_tooling.md",
        "compression_principles.md",
        "when_caveman_backfires.md"
      ]
    },
    {
      "name": "chaos-engineering",
      "path": "engineering/chaos-engineering/skills/chaos-engineering",
      "description": "Use before running a chaos experiment, gameday or fault injection, or after one to write it up. Designs it with steady state and abort criteria in experiment_designer.py, sizes the blast radius with blast_radius_calculator.py and drafts the postmortem.",
      "tools": [
        {
          "script": "engineering/chaos-engineering/skills/chaos-engineering/scripts/blast_radius_calculator.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 engineering/chaos-engineering/skills/chaos-engineering/scripts/blast_radius_calculator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 engineering/chaos-engineering/skills/chaos-engineering/scripts/blast_radius_calculator.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "engineering/chaos-engineering/skills/chaos-engineering/scripts/experiment_designer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/chaos-engineering/skills/chaos-engineering/scripts/experiment_designer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering/chaos-engineering/skills/chaos-engineering/scripts/experiment_postmortem.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/chaos-engineering/skills/chaos-engineering/scripts/experiment_postmortem.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "attack_taxonomy.md",
        "chaos_principles.md",
        "experiment_design.md",
        "tooling_landscape.md"
      ]
    },
    {
      "name": "claude-coach",
      "path": "engineering/claude-coach/skills/claude-coach",
      "description": "Use when the user wants to get better at using Claude ('coach me', 'teach me Claude tricks', 'make me a power user'). Rates their prompts with prompt_rater.py and surfaces one relevant power-user tip per turn after activation.",
      "tools": [
        {
          "script": "engineering/claude-coach/skills/claude-coach/scripts/cheat_code_filter.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 engineering/claude-coach/skills/claude-coach/scripts/cheat_code_filter.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 engineering/claude-coach/skills/claude-coach/scripts/cheat_code_filter.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "engineering/claude-coach/skills/claude-coach/scripts/coach_tip_classifier.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 engineering/claude-coach/skills/claude-coach/scripts/coach_tip_classifier.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 engineering/claude-coach/skills/claude-coach/scripts/coach_tip_classifier.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "engineering/claude-coach/skills/claude-coach/scripts/prompt_rater.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 engineering/claude-coach/skills/claude-coach/scripts/prompt_rater.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 engineering/claude-coach/skills/claude-coach/scripts/prompt_rater.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "cheat-codes.md",
        "coaching-rules.md"
      ]
    },
    {
      "name": "code-tour",
      "path": "engineering/code-tour/skills/code-tour",
      "description": "Use when asked for a CodeTour .tour file or a step-by-step code walkthrough (onboarding, architecture, PR review, how X works). Writes persona-targeted steps that link to real files and line numbers, checked to exist.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "coding-agent-rollout",
      "path": "engineering/coding-agent-rollout/skills/coding-agent-rollout",
      "description": "Use when rolling Claude Code out to a team or reviewing a rollout: shared or managed settings, MCP and plugin approval, layered CLAUDE.md, adoption. Lints settings with settings_linter.py, inventories MCP servers and plugins, and audits CLAUDE.md layering.",
      "tools": [
        {
          "script": "engineering/coding-agent-rollout/skills/coding-agent-rollout/scripts/adoption_tracker.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 engineering/coding-agent-rollout/skills/coding-agent-rollout/scripts/adoption_tracker.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 engineering/coding-agent-rollout/skills/coding-agent-rollout/scripts/adoption_tracker.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "engineering/coding-agent-rollout/skills/coding-agent-rollout/scripts/claude_md_layering_audit.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 engineering/coding-agent-rollout/skills/coding-agent-rollout/scripts/claude_md_layering_audit.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 engineering/coding-agent-rollout/skills/coding-agent-rollout/scripts/claude_md_layering_audit.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "engineering/coding-agent-rollout/skills/coding-agent-rollout/scripts/mcp_plugin_inventory.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 engineering/coding-agent-rollout/skills/coding-agent-rollout/scripts/mcp_plugin_inventory.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 engineering/coding-agent-rollout/skills/coding-agent-rollout/scripts/mcp_plugin_inventory.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "engineering/coding-agent-rollout/skills/coding-agent-rollout/scripts/settings_linter.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 engineering/coding-agent-rollout/skills/coding-agent-rollout/scripts/settings_linter.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 engineering/coding-agent-rollout/skills/coding-agent-rollout/scripts/settings_linter.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": true,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "mcp_and_plugin_governance.md",
        "memory_and_adoption.md",
        "settings_and_permissions.md"
      ]
    },
    {
      "name": "collab-proof",
      "path": "engineering/collab-proof/skills/collab-proof",
      "description": "Use for /collab-proof or a session retrospective on what Claude contributed versus what the user drove. Builds an evidence-backed split of the session's decisions and work.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "ai-collaboration-evidence.md",
        "developer-portfolio-proof.md",
        "session-documentation-patterns.md",
        "tamper-evident-proof.md"
      ]
    },
    {
      "name": "data-quality-auditor",
      "path": "engineering/data-quality-auditor/skills/data-quality-auditor",
      "description": "Use before analysis or model training on any dataset, or when asked to profile data or hunt missing values and outliers. Profiles it with data_profiler.py, missing_value_analyzer.py and outlier_detector.py and writes a remediation plan.",
      "tools": [
        {
          "script": "engineering/data-quality-auditor/skills/data-quality-auditor/scripts/data_profiler.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/data-quality-auditor/skills/data-quality-auditor/scripts/data_profiler.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering/data-quality-auditor/skills/data-quality-auditor/scripts/missing_value_analyzer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/data-quality-auditor/skills/data-quality-auditor/scripts/missing_value_analyzer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering/data-quality-auditor/skills/data-quality-auditor/scripts/outlier_detector.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/data-quality-auditor/skills/data-quality-auditor/scripts/outlier_detector.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "data-quality-concepts.md"
      ]
    },
    {
      "name": "deep-learning-book",
      "path": "engineering/deep-learning-book/skills/deep-learning-book",
      "description": "Use when studying or applying Goodfellow, Bengio and Courville's Deep Learning, or asking if its advice still holds. Indexes all 20 chapters with a 2016-to-2026 delta, plans reading paths with reading_path_planner.py and diagnoses training failures with training_diagnostics.py.",
      "tools": [
        {
          "script": "engineering/deep-learning-book/skills/deep-learning-book/scripts/capacity_planner.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 engineering/deep-learning-book/skills/deep-learning-book/scripts/capacity_planner.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 engineering/deep-learning-book/skills/deep-learning-book/scripts/capacity_planner.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "engineering/deep-learning-book/skills/deep-learning-book/scripts/model_arithmetic.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 engineering/deep-learning-book/skills/deep-learning-book/scripts/model_arithmetic.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 engineering/deep-learning-book/skills/deep-learning-book/scripts/model_arithmetic.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "engineering/deep-learning-book/skills/deep-learning-book/scripts/reading_path_planner.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 engineering/deep-learning-book/skills/deep-learning-book/scripts/reading_path_planner.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 engineering/deep-learning-book/skills/deep-learning-book/scripts/reading_path_planner.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "engineering/deep-learning-book/skills/deep-learning-book/scripts/training_diagnostics.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 engineering/deep-learning-book/skills/deep-learning-book/scripts/training_diagnostics.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 engineering/deep-learning-book/skills/deep-learning-book/scripts/training_diagnostics.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "book_to_2026_delta.md",
        "prerequisite_map.md",
        "rights_and_use.md",
        "study_method_canon.md"
      ]
    },
    {
      "name": "demo-video",
      "path": "engineering/demo-video/skills/demo-video",
      "description": "Use when asked for a demo video, product walkthrough, feature showcase or GIF from screenshots or scene descriptions. Orchestrates playwright, ffmpeg and edge-tts to render it.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "scene-design-system.md"
      ]
    },
    {
      "name": "docker-development",
      "path": "engineering/docker-development/skills/docker-development",
      "description": "Use for any Dockerfile or docker-compose file to write, optimize or review, before editing it. Checks layers, caching, size and security with dockerfile_analyzer.py and validates compose files with compose_validator.py.",
      "tools": [
        {
          "script": "engineering/docker-development/skills/docker-development/scripts/compose_validator.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/docker-development/skills/docker-development/scripts/compose_validator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering/docker-development/skills/docker-development/scripts/dockerfile_analyzer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/docker-development/skills/docker-development/scripts/dockerfile_analyzer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "compose-patterns.md",
        "dockerfile-best-practices.md"
      ]
    },
    {
      "name": "feature-flags-architect",
      "path": "engineering/feature-flags-architect/skills/feature-flags-architect",
      "description": "Use before adding, rolling out or retiring a feature flag or kill switch, or when flag debt piles up. Plans the rollout with rollout_planner.py, finds stale flags with flag_debt_scanner.py and audits kill switches with kill_switch_audit.py.",
      "tools": [
        {
          "script": "engineering/feature-flags-architect/skills/feature-flags-architect/scripts/flag_debt_scanner.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/feature-flags-architect/skills/feature-flags-architect/scripts/flag_debt_scanner.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering/feature-flags-architect/skills/feature-flags-architect/scripts/kill_switch_audit.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/feature-flags-architect/skills/feature-flags-architect/scripts/kill_switch_audit.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering/feature-flags-architect/skills/feature-flags-architect/scripts/rollout_planner.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/feature-flags-architect/skills/feature-flags-architect/scripts/rollout_planner.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "flag_lifecycle.md",
        "flag_taxonomy.md",
        "provider_comparison.md",
        "rollout_strategies.md"
      ]
    },
    {
      "name": "grill-me",
      "path": "engineering/grill-me/skills/grill-me",
      "description": "Interview the user relentlessly about a plan or design until reaching shared understanding, resolving each branch of the decision tree. Use when user wants to stress-test a plan, get grilled on their design, or mentions \"grill me\".",
      "tools": [
        {
          "script": "engineering/grill-me/skills/grill-me/scripts/decision_tree_extractor.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/grill-me/skills/grill-me/scripts/decision_tree_extractor.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering/grill-me/skills/grill-me/scripts/grill_session_tracker.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/grill-me/skills/grill-me/scripts/grill_session_tracker.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering/grill-me/skills/grill-me/scripts/question_generator.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/grill-me/skills/grill-me/scripts/question_generator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "companion_tooling.md",
        "forcing_question_patterns.md",
        "when_to_stop_grilling.md"
      ]
    },
    {
      "name": "grill-with-docs",
      "path": "engineering/grill-with-docs/skills/grill-with-docs",
      "description": "Use when a plan should be stress-tested against the project's own docs (CONTEXT.md glossary, docs/adr decisions), or the user says 'grill with docs'. Scans ADRs with adr_scanner.py and updates the docs inline as terms and decisions settle.",
      "tools": [
        {
          "script": "engineering/grill-with-docs/skills/grill-with-docs/scripts/adr_scanner.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 engineering/grill-with-docs/skills/grill-with-docs/scripts/adr_scanner.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 engineering/grill-with-docs/skills/grill-with-docs/scripts/adr_scanner.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "engineering/grill-with-docs/skills/grill-with-docs/scripts/context_md_linter.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 engineering/grill-with-docs/skills/grill-with-docs/scripts/context_md_linter.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 engineering/grill-with-docs/skills/grill-with-docs/scripts/context_md_linter.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "engineering/grill-with-docs/skills/grill-with-docs/scripts/glossary_code_consistency.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 engineering/grill-with-docs/skills/grill-with-docs/scripts/glossary_code_consistency.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 engineering/grill-with-docs/skills/grill-with-docs/scripts/glossary_code_consistency.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "adr_practice.md",
        "context_md_as_artifact.md",
        "ubiquitous_language.md"
      ]
    },
    {
      "name": "handoff",
      "path": "engineering/handoff/skills/handoff",
      "description": "Compact the current conversation into a handoff document for another agent to pick up, referencing existing artifacts (PRDs, plans, ADRs, issues, commits, diffs) by path or URL instead of duplicating them. Use whenever the user wants to hand off to a fresh agent, is ending a session mid-task, asks for a handoff doc or a summary of state, decisions and next steps for the next session, or starts a new session that picks up prior work.",
      "tools": [
        {
          "script": "engineering/handoff/skills/handoff/scripts/artifact_deduplicator.py",
          "wired": false,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/handoff/skills/handoff/scripts/artifact_deduplicator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering/handoff/skills/handoff/scripts/handoff_template_generator.py",
          "wired": false,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/handoff/skills/handoff/scripts/handoff_template_generator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering/handoff/skills/handoff/scripts/skill_recommender.py",
          "wired": false,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/handoff/skills/handoff/scripts/skill_recommender.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": false,
        "close_out": true
      },
      "references": [
        "companion_tooling.md",
        "deduplication_discipline.md",
        "handoff_structure.md",
        "next_session_skill_matching.md"
      ]
    },
    {
      "name": "helm-chart-builder",
      "path": "engineering/helm-chart-builder/skills/helm-chart-builder",
      "description": "Use for any Helm chart to create, review or harden (values.yaml, templates, subcharts, RBAC, pod security), before editing it. Analyzes the chart with chart_analyzer.py and validates values with values_validator.py.",
      "tools": [
        {
          "script": "engineering/helm-chart-builder/skills/helm-chart-builder/scripts/chart_analyzer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/helm-chart-builder/skills/helm-chart-builder/scripts/chart_analyzer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering/helm-chart-builder/skills/helm-chart-builder/scripts/values_validator.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/helm-chart-builder/skills/helm-chart-builder/scripts/values_validator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "chart-patterns.md",
        "values-design.md"
      ]
    },
    {
      "name": "hivemind",
      "path": "engineering/hivemind",
      "description": "Use when delegating grunt work to free opencode workers instead of spending Claude tokens: one worker or a scout, coder and tester swarm in worktrees. Triggers on 'spawn a worker', 'swarm', 'delegate to opencode' or /oc.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": true,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "human-gate",
      "path": "engineering/human-gate/skills/human-gate",
      "description": "Use before shipping anything that needs human sign-off (a plan, spec, report, page, migration or irreversible action). Builds a review page with review_page_builder.py and runs human_gate.py, which refuses to close with an open blocker or no named reviewer.",
      "tools": [
        {
          "script": "engineering/human-gate/skills/human-gate/scripts/feedback_parser.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 engineering/human-gate/skills/human-gate/scripts/feedback_parser.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 engineering/human-gate/skills/human-gate/scripts/feedback_parser.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "engineering/human-gate/skills/human-gate/scripts/human_gate.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 engineering/human-gate/skills/human-gate/scripts/human_gate.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 engineering/human-gate/skills/human-gate/scripts/human_gate.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "engineering/human-gate/skills/human-gate/scripts/review_page_builder.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 engineering/human-gate/skills/human-gate/scripts/review_page_builder.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 engineering/human-gate/skills/human-gate/scripts/review_page_builder.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": true,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "feedback_batching.md",
        "human_in_the_loop_canon.md",
        "review_loop_discipline.md"
      ]
    },
    {
      "name": "karpathy-coder",
      "path": "engineering/karpathy-coder/skills/karpathy-coder",
      "description": "Use before committing or while reviewing a diff, or when code may be overbuilt. Checks it against Karpathy's four principles with complexity_checker.py, diff_surgeon.py and assumption_linter.py: surface assumptions, keep it simple, change surgically, verify goals.",
      "tools": [
        {
          "script": "engineering/karpathy-coder/skills/karpathy-coder/scripts/assumption_linter.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/karpathy-coder/skills/karpathy-coder/scripts/assumption_linter.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering/karpathy-coder/skills/karpathy-coder/scripts/complexity_checker.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/karpathy-coder/skills/karpathy-coder/scripts/complexity_checker.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering/karpathy-coder/skills/karpathy-coder/scripts/diff_surgeon.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/karpathy-coder/skills/karpathy-coder/scripts/diff_surgeon.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering/karpathy-coder/skills/karpathy-coder/scripts/goal_verifier.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/karpathy-coder/skills/karpathy-coder/scripts/goal_verifier.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "anti-patterns.md",
        "enforcement-patterns.md",
        "karpathy-principles.md"
      ]
    },
    {
      "name": "kubernetes-operator",
      "path": "engineering/kubernetes-operator/skills/kubernetes-operator",
      "description": "Use when building a Kubernetes operator or CRD (controller-runtime, kubebuilder, operator-sdk, KOPF), before writing the controller. Validates CRDs with crd_validator.py, lints reconcile loops with reconcile_lint.py and scores OperatorHub capability level.",
      "tools": [
        {
          "script": "engineering/kubernetes-operator/skills/kubernetes-operator/scripts/crd_validator.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/kubernetes-operator/skills/kubernetes-operator/scripts/crd_validator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering/kubernetes-operator/skills/kubernetes-operator/scripts/operator_capability_audit.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/kubernetes-operator/skills/kubernetes-operator/scripts/operator_capability_audit.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering/kubernetes-operator/skills/kubernetes-operator/scripts/reconcile_lint.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/kubernetes-operator/skills/kubernetes-operator/scripts/reconcile_lint.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "crd_design.md",
        "operator_pattern.md",
        "reconcile_loop.md",
        "tooling_landscape.md"
      ]
    },
    {
      "name": "llm-cost-optimizer",
      "path": "engineering/llm-cost-optimizer/skills/llm-cost-optimizer",
      "description": "Use whenever an LLM feature is being built or its costs come up (model choice, prompt caching, token limits, per-feature spend). Sets routing, caching, max_tokens and cost logging before launch rather than after the bill.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": true,
        "close_out": true
      },
      "references": []
    },
    {
      "name": "llm-wiki",
      "path": "engineering/llm-wiki/skills/llm-wiki",
      "description": "Use when building or maintaining an Obsidian second brain that an LLM keeps up to date, or when ingesting a paper, article or book into it. Ingests with ingest_source.py, maintains index and links and checks the vault with lint_wiki.py.",
      "tools": [
        {
          "script": "engineering/llm-wiki/skills/llm-wiki/scripts/append_log.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/llm-wiki/skills/llm-wiki/scripts/append_log.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering/llm-wiki/skills/llm-wiki/scripts/export_marp.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/llm-wiki/skills/llm-wiki/scripts/export_marp.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering/llm-wiki/skills/llm-wiki/scripts/graph_analyzer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/llm-wiki/skills/llm-wiki/scripts/graph_analyzer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering/llm-wiki/skills/llm-wiki/scripts/ingest_source.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/llm-wiki/skills/llm-wiki/scripts/ingest_source.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering/llm-wiki/skills/llm-wiki/scripts/init_vault.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/llm-wiki/skills/llm-wiki/scripts/init_vault.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering/llm-wiki/skills/llm-wiki/scripts/lint_wiki.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/llm-wiki/skills/llm-wiki/scripts/lint_wiki.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering/llm-wiki/skills/llm-wiki/scripts/update_index.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/llm-wiki/skills/llm-wiki/scripts/update_index.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering/llm-wiki/skills/llm-wiki/scripts/wiki_search.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/llm-wiki/skills/llm-wiki/scripts/wiki_search.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "cross-tool-setup.md",
        "ingest-workflow.md",
        "lint-workflow.md",
        "memex-principles.md",
        "obsidian-setup.md",
        "page-formats.md",
        "query-workflow.md",
        "wiki-schema.md"
      ]
    },
    {
      "name": "memory-engineering",
      "path": "engineering/memory-engineering/skills/memory-engineering",
      "description": "Use before adding memory to an agent or when a memory store keeps growing (long context vs RAG vs graph vs agentic memory, what to expire). Prices the design with memory_cost_profiler.py and refuses one without a forgetting policy via forgetting_policy_linter.py.",
      "tools": [
        {
          "script": "engineering/memory-engineering/skills/memory-engineering/scripts/forgetting_policy_linter.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 engineering/memory-engineering/skills/memory-engineering/scripts/forgetting_policy_linter.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 engineering/memory-engineering/skills/memory-engineering/scripts/forgetting_policy_linter.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "engineering/memory-engineering/skills/memory-engineering/scripts/memory_architecture_picker.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 engineering/memory-engineering/skills/memory-engineering/scripts/memory_architecture_picker.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 engineering/memory-engineering/skills/memory-engineering/scripts/memory_architecture_picker.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "engineering/memory-engineering/skills/memory-engineering/scripts/memory_cost_profiler.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 engineering/memory-engineering/skills/memory-engineering/scripts/memory_cost_profiler.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 engineering/memory-engineering/skills/memory-engineering/scripts/memory_cost_profiler.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "engineering/memory-engineering/skills/memory-engineering/scripts/memory_density_auditor.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 engineering/memory-engineering/skills/memory-engineering/scripts/memory_density_auditor.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 engineering/memory-engineering/skills/memory-engineering/scripts/memory_density_auditor.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": true,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "forgetting_policy_design.md",
        "memory_control_and_governance.md",
        "memory_cost_canon.md",
        "what_to_keep.md"
      ]
    },
    {
      "name": "minimalist",
      "path": "engineering/minimalist",
      "description": "Use when asked to avoid over-engineering, cut dependencies or write the least code. Applies a strict ladder before any new code: YAGNI, reuse, stdlib, native platform, existing deps.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": true,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "prompt-governance",
      "path": "engineering/prompt-governance/skills/prompt-governance",
      "description": "Use when prompts run in production and need versioning, a registry, A/B tests, regression checks or an eval pipeline. Sets up the release process for prompts; single-prompt quality: senior-prompt-engineer.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "security-guidance",
      "path": "engineering/security-guidance/skills/security-guidance",
      "description": "Use when installing or tuning the PreToolUse security hook that warns before Claude writes command injection, XSS, SQL injection, unsafe deserialization, eval or GitHub Actions injection. Warns once per file and rule; ENABLE_SECURITY_REMINDER=0 turns it off.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": true,
        "verification": false,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "pretooluse_hook_canon.md"
      ]
    },
    {
      "name": "skill-retro",
      "path": "engineering/skill-retro/skills/skill-retro",
      "description": "Use when the user wants their skills graded from real session history, asks which installed skills actually work, or wants evidence-backed skill edits. Collects local sessions with collect_sessions.py, scores them against two rubrics and gates edits with score_aggregator.py.",
      "tools": [
        {
          "script": "engineering/skill-retro/skills/skill-retro/scripts/collect_sessions.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 engineering/skill-retro/skills/skill-retro/scripts/collect_sessions.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 engineering/skill-retro/skills/skill-retro/scripts/collect_sessions.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "engineering/skill-retro/skills/skill-retro/scripts/render_report.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 engineering/skill-retro/skills/skill-retro/scripts/render_report.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 engineering/skill-retro/skills/skill-retro/scripts/render_report.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "engineering/skill-retro/skills/skill-retro/scripts/score_aggregator.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 engineering/skill-retro/skills/skill-retro/scripts/score_aggregator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 engineering/skill-retro/skills/skill-retro/scripts/score_aggregator.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": true,
        "verification": true,
        "loop_discipline": false,
        "close_out": true
      },
      "references": [
        "session_mining_privacy.md",
        "skill_edit_governance.md",
        "transcript_scoring_canon.md"
      ]
    },
    {
      "name": "skillopt-sleep",
      "path": "engineering/skillopt-sleep/skills/skillopt-sleep",
      "description": "Use when the user wants their Claude agent to self-improve from past usage, asks about a nightly/offline 'sleep' or 'dream' cycle, memory/skill consolidation, or says things like 'make my agent better the more I use it', 'review my past sessions', 'learn my preferences', 'consolidate what you learned', 'run the sleep cycle', or wants to schedule offline self-optimization. Drives the skillopt_sleep engine: harvest past sessions \u2192 mine recurring tasks \u2192 replay offline \u2192 consolidate validated CLAUDE.md and SKILL.md behind a held-out gate.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": true,
        "verification": false,
        "loop_discipline": true,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "agent-designer",
      "path": "engineering/skills/agent-designer",
      "description": "Use when designing a multi-agent system (supervisor, swarm, pipeline), writing agent tool schemas, or reading agent run logs for cost, latency or failure bottlenecks. Not for Claude Code workflow files (workflow-builder).",
      "tools": [
        {
          "script": "engineering/skills/agent-designer/agent_evaluator.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/skills/agent-designer/agent_evaluator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering/skills/agent-designer/agent_planner.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/skills/agent-designer/agent_planner.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering/skills/agent-designer/tool_schema_generator.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/skills/agent-designer/tool_schema_generator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": true
      },
      "references": [
        "agent_architecture_patterns.md",
        "evaluation_methodology.md",
        "tool_design_best_practices.md"
      ]
    },
    {
      "name": "agent-regression-evals",
      "path": "engineering/skills/agent-regression-evals",
      "description": "Use before shipping any agent, prompt, model or tool change, or when a pass-rate drop needs a verdict. Runs repeated trials, gates candidate vs baseline with paired statistics in regression_gate.py, checks tool-call trajectories and finds flaky cases.",
      "tools": [
        {
          "script": "engineering/skills/agent-regression-evals/scripts/flake_detector.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 engineering/skills/agent-regression-evals/scripts/flake_detector.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 engineering/skills/agent-regression-evals/scripts/flake_detector.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "engineering/skills/agent-regression-evals/scripts/regression_gate.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 engineering/skills/agent-regression-evals/scripts/regression_gate.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 engineering/skills/agent-regression-evals/scripts/regression_gate.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "engineering/skills/agent-regression-evals/scripts/trajectory_checker.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 engineering/skills/agent-regression-evals/scripts/trajectory_checker.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 engineering/skills/agent-regression-evals/scripts/trajectory_checker.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": true,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "eval_statistics.md",
        "flaky_cases_and_quarantine.md",
        "trajectory_grading.md"
      ]
    },
    {
      "name": "agent-workflow-designer",
      "path": "engineering/skills/agent-workflow-designer",
      "description": "Use when architecting a multi-step LLM or agent pipeline, choosing single vs multi-agent, or fixing context bloat and broken handoffs. Scaffolds the pattern, handoff contracts and failure handling with workflow_scaffolder.py.",
      "tools": [
        {
          "script": "engineering/skills/agent-workflow-designer/scripts/workflow_scaffolder.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/skills/agent-workflow-designer/scripts/workflow_scaffolder.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": true,
        "close_out": true
      },
      "references": [
        "workflow-patterns.md"
      ]
    },
    {
      "name": "api-design-reviewer",
      "path": "engineering/skills/api-design-reviewer",
      "description": "Use for any PR or spec that adds or changes REST endpoints, before approving it. Lints conventions with api_linter.py, detects breaking changes with breaking_change_detector.py and scores the design with api_scorecard.py.",
      "tools": [
        {
          "script": "engineering/skills/api-design-reviewer/scripts/api_linter.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 engineering/skills/api-design-reviewer/scripts/api_linter.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 engineering/skills/api-design-reviewer/scripts/api_linter.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "engineering/skills/api-design-reviewer/scripts/api_scorecard.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/skills/api-design-reviewer/scripts/api_scorecard.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering/skills/api-design-reviewer/scripts/breaking_change_detector.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/skills/api-design-reviewer/scripts/breaking_change_detector.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": true,
        "verification": false,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "api_antipatterns.md",
        "rest_design_rules.md"
      ]
    },
    {
      "name": "api-test-suite-builder",
      "path": "engineering/skills/api-test-suite-builder",
      "description": "Use when asked to write API, integration or contract tests for REST endpoints. Builds the suite from the routes: happy paths, auth, validation errors and edge cases per endpoint.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "example-test-files.md"
      ]
    },
    {
      "name": "browser-automation",
      "path": "engineering/skills/browser-automation",
      "description": "Use for browser automation, scraping, form filling or structured extraction from web pages. Builds scrapers with scraping_toolkit.py and form flows with form_automation_builder.py. Browser testing: playwright-pro.",
      "tools": [
        {
          "script": "engineering/skills/browser-automation/scripts/anti_detection_checker.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/skills/browser-automation/scripts/anti_detection_checker.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering/skills/browser-automation/scripts/form_automation_builder.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/skills/browser-automation/scripts/form_automation_builder.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering/skills/browser-automation/scripts/scraping_toolkit.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/skills/browser-automation/scripts/scraping_toolkit.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "anti_detection_patterns.md",
        "data_extraction_recipes.md",
        "playwright_browser_api.md"
      ]
    },
    {
      "name": "changelog-generator",
      "path": "engineering/skills/changelog-generator",
      "description": "Use when cutting a release, writing CHANGELOG.md or deciding the next version from commits, before writing notes by hand. Lints commits with commit_linter.py, picks the semver bump with version_bumper.py and renders notes with generate_changelog.py.",
      "tools": [
        {
          "script": "engineering/skills/changelog-generator/scripts/commit_linter.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/skills/changelog-generator/scripts/commit_linter.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering/skills/changelog-generator/scripts/generate_changelog.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/skills/changelog-generator/scripts/generate_changelog.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering/skills/changelog-generator/scripts/version_bumper.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/skills/changelog-generator/scripts/version_bumper.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "changelog-formatting-guide.md",
        "ci-integration.md",
        "hotfix-procedures.md",
        "monorepo-strategy.md"
      ]
    },
    {
      "name": "chaos-engineering",
      "path": "engineering/skills/chaos-engineering",
      "description": "Use before running a chaos experiment, gameday or fault injection, or after one to write it up. Designs it with steady state and abort criteria in experiment_designer.py, sizes the blast radius with blast_radius_calculator.py and drafts the postmortem.",
      "tools": [
        {
          "script": "engineering/skills/chaos-engineering/scripts/blast_radius_calculator.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 engineering/skills/chaos-engineering/scripts/blast_radius_calculator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 engineering/skills/chaos-engineering/scripts/blast_radius_calculator.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "engineering/skills/chaos-engineering/scripts/experiment_designer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/skills/chaos-engineering/scripts/experiment_designer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering/skills/chaos-engineering/scripts/experiment_postmortem.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/skills/chaos-engineering/scripts/experiment_postmortem.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "attack_taxonomy.md",
        "chaos_principles.md",
        "experiment_design.md",
        "tooling_landscape.md"
      ]
    },
    {
      "name": "ci-cd-pipeline-builder",
      "path": "engineering/skills/ci-cd-pipeline-builder",
      "description": "Use when setting up or refactoring CI/CD for a repo, before writing workflow YAML. Detects the stack with stack_detector.py and generates the pipeline with pipeline_generator.py.",
      "tools": [
        {
          "script": "engineering/skills/ci-cd-pipeline-builder/scripts/pipeline_generator.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/skills/ci-cd-pipeline-builder/scripts/pipeline_generator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering/skills/ci-cd-pipeline-builder/scripts/stack_detector.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/skills/ci-cd-pipeline-builder/scripts/stack_detector.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "deployment-gates.md",
        "github-actions-templates.md",
        "gitlab-ci-templates.md",
        "pipeline-design-notes.md"
      ]
    },
    {
      "name": "codebase-onboarding",
      "path": "engineering/skills/codebase-onboarding",
      "description": "Use when someone is new to a repo or a tech lead needs an architecture brief, before writing docs by hand. Maps the codebase with codebase_analyzer.py and produces onboarding docs.",
      "tools": [
        {
          "script": "engineering/skills/codebase-onboarding/scripts/codebase_analyzer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/skills/codebase-onboarding/scripts/codebase_analyzer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": true
      },
      "references": [
        "onboarding-template.md",
        "output-format-templates.md"
      ]
    },
    {
      "name": "coding-agent-rollout",
      "path": "engineering/skills/coding-agent-rollout",
      "description": "Use when rolling Claude Code out to a team or reviewing a rollout: shared or managed settings, MCP and plugin approval, layered CLAUDE.md, adoption. Lints settings with settings_linter.py, inventories MCP servers and plugins, and audits CLAUDE.md layering.",
      "tools": [
        {
          "script": "engineering/skills/coding-agent-rollout/scripts/adoption_tracker.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 engineering/skills/coding-agent-rollout/scripts/adoption_tracker.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 engineering/skills/coding-agent-rollout/scripts/adoption_tracker.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "engineering/skills/coding-agent-rollout/scripts/claude_md_layering_audit.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 engineering/skills/coding-agent-rollout/scripts/claude_md_layering_audit.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 engineering/skills/coding-agent-rollout/scripts/claude_md_layering_audit.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "engineering/skills/coding-agent-rollout/scripts/mcp_plugin_inventory.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 engineering/skills/coding-agent-rollout/scripts/mcp_plugin_inventory.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 engineering/skills/coding-agent-rollout/scripts/mcp_plugin_inventory.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "engineering/skills/coding-agent-rollout/scripts/settings_linter.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 engineering/skills/coding-agent-rollout/scripts/settings_linter.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 engineering/skills/coding-agent-rollout/scripts/settings_linter.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": true,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "mcp_and_plugin_governance.md",
        "memory_and_adoption.md",
        "settings_and_permissions.md"
      ]
    },
    {
      "name": "database-designer",
      "path": "engineering/skills/database-designer",
      "description": "Use when designing a database schema, choosing SQL vs NoSQL, modeling relationships or planning a data migration, before writing DDL. Applies normalization, index strategy and a database selection decision tree.",
      "tools": [
        {
          "script": "engineering/skills/database-designer/index_optimizer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/skills/database-designer/index_optimizer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering/skills/database-designer/migration_generator.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/skills/database-designer/migration_generator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering/skills/database-designer/schema_analyzer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/skills/database-designer/schema_analyzer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "database-design-reference.md",
        "database_selection_decision_tree.md",
        "index_strategy_patterns.md",
        "normalization_guide.md"
      ]
    },
    {
      "name": "database-schema-designer",
      "path": "engineering/skills/database-schema-designer",
      "description": "Use when asked for an ERD, table relationships, normalization or a schema migration plan. Produces the ERD and normalized DDL with migration steps.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "full-schema-examples.md"
      ]
    },
    {
      "name": "dependency-auditor",
      "path": "engineering/skills/dependency-auditor",
      "description": "Use before a release, during a CVE investigation, before a major version bump or for a license review. Scans dependencies with dep_scanner.py, checks licenses with license_checker.py and plans safe upgrades with upgrade_planner.py.",
      "tools": [
        {
          "script": "engineering/skills/dependency-auditor/scripts/dep_scanner.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/skills/dependency-auditor/scripts/dep_scanner.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering/skills/dependency-auditor/scripts/license_checker.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/skills/dependency-auditor/scripts/license_checker.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering/skills/dependency-auditor/scripts/upgrade_planner.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/skills/dependency-auditor/scripts/upgrade_planner.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "dependency_management_best_practices.md",
        "license_compatibility_matrix.md",
        "vulnerability_assessment_guide.md"
      ]
    },
    {
      "name": "engineering-advanced-skills",
      "path": "engineering/skills/engineering-advanced-skills",
      "description": "Use when looking for which advanced engineering skill fits a task (agents, RAG, MCP, CI/CD, databases, observability, release, reliability). Lists them and routes to one.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": true,
        "close_out": true
      },
      "references": []
    },
    {
      "name": "env-secrets-manager",
      "path": "engineering/skills/env-secrets-manager",
      "description": "Use when auditing .env files, planning credential rotation, chasing a missing env var in production or hardening a repo against leaked secrets. Scans for committed secrets and drift with env_auditor.py.",
      "tools": [
        {
          "script": "engineering/skills/env-secrets-manager/scripts/env_auditor.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/skills/env-secrets-manager/scripts/env_auditor.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "secret-patterns.md",
        "validation-detection-rotation.md"
      ]
    },
    {
      "name": "feature-flags-architect",
      "path": "engineering/skills/feature-flags-architect",
      "description": "Use before adding, rolling out or retiring a feature flag or kill switch, or when flag debt piles up. Plans the rollout with rollout_planner.py, finds stale flags with flag_debt_scanner.py and audits kill switches with kill_switch_audit.py.",
      "tools": [
        {
          "script": "engineering/skills/feature-flags-architect/scripts/flag_debt_scanner.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/skills/feature-flags-architect/scripts/flag_debt_scanner.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering/skills/feature-flags-architect/scripts/kill_switch_audit.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/skills/feature-flags-architect/scripts/kill_switch_audit.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering/skills/feature-flags-architect/scripts/rollout_planner.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/skills/feature-flags-architect/scripts/rollout_planner.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "flag_lifecycle.md",
        "flag_taxonomy.md",
        "provider_comparison.md",
        "rollout_strategies.md"
      ]
    },
    {
      "name": "focused-fix",
      "path": "engineering/skills/focused-fix",
      "description": "Use when a whole feature or module is broken and needs fixing end to end ('make X work', 'the Y module is broken'). Maps every file and dependency of the area before changing anything. Single quick bug fixes do not need it.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": true
      },
      "references": []
    },
    {
      "name": "full-page-screenshot",
      "path": "engineering/skills/full-page-screenshot",
      "description": "Use when asked for a full-page or long screenshot of a web page. Captures SPA scroll containers, lazy images and very tall pages through Chrome DevTools Protocol with no extra dependencies.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "git-worktree-manager",
      "path": "engineering/skills/git-worktree-manager",
      "description": "Use when running several branches or agents in parallel on one repo. Creates worktrees with isolated ports and env via worktree_manager.py and removes stale ones with worktree_cleanup.py.",
      "tools": [
        {
          "script": "engineering/skills/git-worktree-manager/scripts/worktree_cleanup.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/skills/git-worktree-manager/scripts/worktree_cleanup.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering/skills/git-worktree-manager/scripts/worktree_manager.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/skills/git-worktree-manager/scripts/worktree_manager.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "docker-compose-patterns.md",
        "port-allocation-strategy.md"
      ]
    },
    {
      "name": "interview-system-designer",
      "path": "engineering/skills/interview-system-designer",
      "description": "Use when designing a hiring loop, competency matrix, scoring rubric or question bank, or checking interviewer calibration. Plans the loop per role with interview_planner.py.",
      "tools": [
        {
          "script": "engineering/skills/interview-system-designer/scripts/interview_planner.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/skills/interview-system-designer/scripts/interview_planner.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering/skills/interview-system-designer/hiring_calibrator.py",
          "wired": false,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/skills/interview-system-designer/hiring_calibrator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering/skills/interview-system-designer/loop_designer.py",
          "wired": false,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/skills/interview-system-designer/loop_designer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering/skills/interview-system-designer/question_bank_generator.py",
          "wired": false,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/skills/interview-system-designer/question_bank_generator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "bias_mitigation_checklist.md",
        "competency_matrix_templates.md",
        "debrief_facilitation_guide.md",
        "interview-frameworks.md"
      ]
    },
    {
      "name": "kubernetes-operator",
      "path": "engineering/skills/kubernetes-operator",
      "description": "Use when building a Kubernetes operator or CRD (controller-runtime, kubebuilder, operator-sdk, KOPF), before writing the controller. Validates CRDs with crd_validator.py, lints reconcile loops with reconcile_lint.py and scores OperatorHub capability level.",
      "tools": [
        {
          "script": "engineering/skills/kubernetes-operator/scripts/crd_validator.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/skills/kubernetes-operator/scripts/crd_validator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering/skills/kubernetes-operator/scripts/operator_capability_audit.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/skills/kubernetes-operator/scripts/operator_capability_audit.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering/skills/kubernetes-operator/scripts/reconcile_lint.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/skills/kubernetes-operator/scripts/reconcile_lint.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "crd_design.md",
        "operator_pattern.md",
        "reconcile_loop.md",
        "tooling_landscape.md"
      ]
    },
    {
      "name": "mcp-server-builder",
      "path": "engineering/skills/mcp-server-builder",
      "description": "Use when exposing an API as an MCP server or scaffolding a new MCP server in Python or TypeScript, before hand-writing tool wrappers. Generates tools from OpenAPI with openapi_to_mcp.py and validates them with mcp_validator.py.",
      "tools": [
        {
          "script": "engineering/skills/mcp-server-builder/scripts/mcp_validator.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/skills/mcp-server-builder/scripts/mcp_validator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering/skills/mcp-server-builder/scripts/openapi_to_mcp.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/skills/mcp-server-builder/scripts/openapi_to_mcp.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "openapi-extraction-guide.md",
        "production-hardening-guide.md",
        "python-server-template.md",
        "typescript-server-template.md",
        "validation-checklist.md"
      ]
    },
    {
      "name": "migration-architect",
      "path": "engineering/skills/migration-architect",
      "description": "Use before planning any database, schema, service or data migration, especially zero-downtime ones. Generates a phased plan, a compatibility check and rollback scripts with migration_planner.py, compatibility_checker.py and rollback_generator.py.",
      "tools": [
        {
          "script": "engineering/skills/migration-architect/scripts/compatibility_checker.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/skills/migration-architect/scripts/compatibility_checker.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering/skills/migration-architect/scripts/migration_planner.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/skills/migration-architect/scripts/migration_planner.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering/skills/migration-architect/scripts/rollback_generator.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/skills/migration-architect/scripts/rollback_generator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "data_reconciliation_strategies.md",
        "migration_patterns_catalog.md",
        "zero_downtime_techniques.md"
      ]
    },
    {
      "name": "monorepo-navigator",
      "path": "engineering/skills/monorepo-navigator",
      "description": "Use for Turborepo, Nx, pnpm-workspace or Lerna setup, affected-only builds, remote caching or a multi-repo to monorepo move. Maps packages and the dependency graph with monorepo_analyzer.py.",
      "tools": [
        {
          "script": "engineering/skills/monorepo-navigator/scripts/monorepo_analyzer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/skills/monorepo-navigator/scripts/monorepo_analyzer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "monorepo-patterns.md",
        "monorepo-tooling-reference.md"
      ]
    },
    {
      "name": "observability-designer",
      "path": "engineering/skills/observability-designer",
      "description": "Use when adding metrics, logs and traces to a service, fixing noisy alerts or designing dashboards. Designs SLIs with slo_designer.py, tunes alerts with alert_optimizer.py and generates dashboards with dashboard_generator.py.",
      "tools": [
        {
          "script": "engineering/skills/observability-designer/scripts/alert_optimizer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/skills/observability-designer/scripts/alert_optimizer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering/skills/observability-designer/scripts/dashboard_generator.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/skills/observability-designer/scripts/dashboard_generator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering/skills/observability-designer/scripts/slo_designer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/skills/observability-designer/scripts/slo_designer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "alert_design_patterns.md",
        "dashboard_best_practices.md",
        "slo_cookbook.md"
      ]
    },
    {
      "name": "performance-profiler",
      "path": "engineering/skills/performance-profiler",
      "description": "Use for a slow endpoint, memory leak, CPU spike, large bundle or performance budget in Node.js, Python or Go, before optimizing. Measures before and after with performance_profiler.py, flamegraphs and k6 load tests.",
      "tools": [
        {
          "script": "engineering/skills/performance-profiler/scripts/performance_profiler.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/skills/performance-profiler/scripts/performance_profiler.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "optimization-playbook.md",
        "profiling-recipes.md"
      ]
    },
    {
      "name": "pr-review-expert",
      "path": "engineering/skills/pr-review-expert",
      "description": "Use when asked to review a pull request or diff for correctness, security and quality. Reviews the change file by file with a severity-ranked checklist.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "rag-architect",
      "path": "engineering/skills/rag-architect",
      "description": "Use when designing a RAG pipeline, choosing chunk size, embedding model or vector database, or measuring retrieval quality (precision@k, recall@k, NDCG). Gives sized recommendations and an evaluation plan against ground truth.",
      "tools": [
        {
          "script": "engineering/skills/rag-architect/chunking_optimizer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/skills/rag-architect/chunking_optimizer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering/skills/rag-architect/rag_pipeline_designer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/skills/rag-architect/rag_pipeline_designer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering/skills/rag-architect/retrieval_evaluator.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/skills/rag-architect/retrieval_evaluator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": true,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "chunking_strategies_comparison.md",
        "embedding_model_benchmark.md",
        "rag_evaluation_framework.md"
      ]
    },
    {
      "name": "runbook-generator",
      "path": "engineering/skills/runbook-generator",
      "description": "Use when a service needs runbooks for deploy, incident response, maintenance or rollback, before launch. Generates them per environment with runbook_generator.py.",
      "tools": [
        {
          "script": "engineering/skills/runbook-generator/scripts/runbook_generator.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/skills/runbook-generator/scripts/runbook_generator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "runbook-templates.md"
      ]
    },
    {
      "name": "secrets-vault-manager",
      "path": "engineering/skills/secrets-vault-manager",
      "description": "Use when setting up HashiCorp Vault, AWS Secrets Manager, Azure Key Vault or GCP Secret Manager, rotating secrets or auditing secret access. Generates config with vault_config_generator.py, plans rotation with rotation_planner.py and analyzes audit logs.",
      "tools": [
        {
          "script": "engineering/skills/secrets-vault-manager/scripts/audit_log_analyzer.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 engineering/skills/secrets-vault-manager/scripts/audit_log_analyzer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 engineering/skills/secrets-vault-manager/scripts/audit_log_analyzer.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "engineering/skills/secrets-vault-manager/scripts/rotation_planner.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/skills/secrets-vault-manager/scripts/rotation_planner.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering/skills/secrets-vault-manager/scripts/vault_config_generator.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/skills/secrets-vault-manager/scripts/vault_config_generator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": true,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "cloud_secret_stores.md",
        "emergency_procedures.md",
        "vault_patterns.md"
      ]
    },
    {
      "name": "self-eval",
      "path": "engineering/skills/self-eval",
      "description": "Use after finishing a task, review or session to grade the work honestly. Scores it on two axes, forces a devil's-advocate pass against score inflation and keeps scores across sessions.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": false,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "ship-gate",
      "path": "engineering/skills/ship-gate",
      "description": "> Pre-production audit that scans a codebase for security, database, deployment, code quality, AI/LLM, dependency, frontend, and observability issues. Intercepts deploy commands and blocks until critical items pass. Stack-agnostic. Use for \"run ship gate\", \"am I ready to ship\", \"pre-launch audit\", \"can I deploy\", \"push to production\", \"go live checklist\", \"preflight check\". Not for CI/CD setup or infra provisioning.",
      "tools": [
        {
          "script": "engineering/skills/ship-gate/scripts/ship_gate_scanner.py",
          "wired": false,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/skills/ship-gate/scripts/ship_gate_scanner.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "checks.md",
        "patterns.md"
      ]
    },
    {
      "name": "skill-security-auditor",
      "path": "engineering/skills/skill-security-auditor",
      "description": "> Security audit and vulnerability scanner for AI agent skills before installation. Use when: (1) evaluating a skill from an untrusted source, (2) auditing a skill directory or git repo URL for malicious code, (3) pre-install security gate for Claude Code plugins, OpenClaw skills, or Codex skills, (4) scanning Python scripts for dangerous patterns like os.system, eval, subprocess, network exfiltration, (5) detecting prompt injection in SKILL.md files, (6) checking dependency supply chain risks, (7) verifying file system access stays within skill boundaries.",
      "tools": [
        {
          "script": "engineering/skills/skill-security-auditor/scripts/skill_security_auditor.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/skills/skill-security-auditor/scripts/skill_security_auditor.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": true,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "threat-model.md"
      ]
    },
    {
      "name": "skill-tester",
      "path": "engineering/skills/skill-tester",
      "description": "Use when authoring or auditing a skill in this ecosystem, before release. Validates structure with skill_validator.py, runs its scripts with script_tester.py and grades quality and security with quality_scorer.py and security_scorer.py.",
      "tools": [
        {
          "script": "engineering/skills/skill-tester/scripts/quality_scorer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/skills/skill-tester/scripts/quality_scorer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering/skills/skill-tester/scripts/script_tester.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/skills/skill-tester/scripts/script_tester.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering/skills/skill-tester/scripts/security_scorer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/skills/skill-tester/scripts/security_scorer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering/skills/skill-tester/scripts/skill_validator.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/skills/skill-tester/scripts/skill_validator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "quality-scoring-rubric.md",
        "skill-structure-specification.md",
        "tier-requirements-matrix.md"
      ]
    },
    {
      "name": "sample-text-processor",
      "path": "engineering/skills/skill-tester/assets/sample-skill",
      "description": "Reference BASIC-tier skill used as a fixture by skill-tester. Counts words and characters and applies basic text transformations. Use when validating skill-tester itself or when you need a minimal, known-good skill layout to copy. Not a production skill.",
      "tools": [
        {
          "script": "engineering/skills/skill-tester/assets/sample-skill/scripts/text_processor.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/skills/skill-tester/assets/sample-skill/scripts/text_processor.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "api-reference.md"
      ]
    },
    {
      "name": "slo-architect",
      "path": "engineering/skills/slo-architect",
      "description": "Use when defining or reviewing SLOs, SLIs, error budgets or burn-rate alerts. Designs SLOs with slo_designer.py, computes budgets and multi-window burn-rate thresholds with error_budget_calculator.py and catches common SLO bugs with slo_review.py.",
      "tools": [
        {
          "script": "engineering/skills/slo-architect/scripts/error_budget_calculator.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 engineering/skills/slo-architect/scripts/error_budget_calculator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 engineering/skills/slo-architect/scripts/error_budget_calculator.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "engineering/skills/slo-architect/scripts/slo_designer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/skills/slo-architect/scripts/slo_designer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering/skills/slo-architect/scripts/slo_review.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 engineering/skills/slo-architect/scripts/slo_review.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 engineering/skills/slo-architect/scripts/slo_review.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": true,
        "verification": true,
        "loop_discipline": true,
        "close_out": true
      },
      "references": [
        "composition.md",
        "error_budget.md",
        "sli_design.md",
        "slo_principles.md"
      ]
    },
    {
      "name": "spec-driven-workflow",
      "path": "engineering/skills/spec-driven-workflow",
      "description": "Use when a feature should be specified before coding (acceptance criteria, spec-first, tests from specs). Writes the spec with spec_generator.py, checks it with spec_validator.py and extracts tests with test_extractor.py.",
      "tools": [
        {
          "script": "engineering/skills/spec-driven-workflow/scripts/spec_generator.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/skills/spec-driven-workflow/scripts/spec_generator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering/skills/spec-driven-workflow/scripts/spec_validator.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/skills/spec-driven-workflow/scripts/spec_validator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering/skills/spec-driven-workflow/scripts/test_extractor.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/skills/spec-driven-workflow/scripts/test_extractor.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": true
      },
      "references": [
        "acceptance_criteria_patterns.md",
        "bounded_autonomy_rules.md",
        "spec_format_guide.md"
      ]
    },
    {
      "name": "sql-database-assistant",
      "path": "engineering/skills/sql-database-assistant",
      "description": "Use for writing or optimizing SQL, exploring a schema, generating migrations or working with Prisma, Drizzle, TypeORM or SQLAlchemy. Analyzes queries with query_optimizer.py and schemas with schema_explorer.py.",
      "tools": [
        {
          "script": "engineering/skills/sql-database-assistant/scripts/migration_generator.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/skills/sql-database-assistant/scripts/migration_generator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering/skills/sql-database-assistant/scripts/query_optimizer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/skills/sql-database-assistant/scripts/query_optimizer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering/skills/sql-database-assistant/scripts/schema_explorer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/skills/sql-database-assistant/scripts/schema_explorer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "optimization_guide.md",
        "orm_patterns.md",
        "query_patterns.md"
      ]
    },
    {
      "name": "tc-tracker",
      "path": "engineering/skills/tc-tracker",
      "description": "Use when tracking technical changes as records, or handing work between AI sessions with a change record. Creates, updates and validates change records with tc_create.py, tc_update.py and tc_validator.py.",
      "tools": [
        {
          "script": "engineering/skills/tc-tracker/scripts/tc_create.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/skills/tc-tracker/scripts/tc_create.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering/skills/tc-tracker/scripts/tc_init.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/skills/tc-tracker/scripts/tc_init.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering/skills/tc-tracker/scripts/tc_status.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/skills/tc-tracker/scripts/tc_status.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering/skills/tc-tracker/scripts/tc_update.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/skills/tc-tracker/scripts/tc_update.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering/skills/tc-tracker/scripts/tc_validator.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/skills/tc-tracker/scripts/tc_validator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": false,
        "close_out": true
      },
      "references": [
        "handoff-format.md",
        "lifecycle.md",
        "tc-schema.md"
      ]
    },
    {
      "name": "tech-debt-tracker",
      "path": "engineering/skills/tech-debt-tracker",
      "description": "Use when asked about tech debt, refactoring priority, a cleanup sprint or legacy modernization. Scans the code with debt_scanner.py, ranks items with debt_prioritizer.py and tracks trends with debt_dashboard.py.",
      "tools": [
        {
          "script": "engineering/skills/tech-debt-tracker/scripts/debt_dashboard.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/skills/tech-debt-tracker/scripts/debt_dashboard.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering/skills/tech-debt-tracker/scripts/debt_prioritizer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/skills/tech-debt-tracker/scripts/debt_prioritizer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering/skills/tech-debt-tracker/scripts/debt_scanner.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/skills/tech-debt-tracker/scripts/debt_scanner.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "debt-classification-taxonomy.md",
        "debt-frameworks.md",
        "prioritization-framework.md",
        "stakeholder-communication-templates.md"
      ]
    },
    {
      "name": "slo-architect",
      "path": "engineering/slo-architect/skills/slo-architect",
      "description": "Use when defining or reviewing SLOs, SLIs, error budgets or burn-rate alerts. Designs SLOs with slo_designer.py, computes budgets and multi-window burn-rate thresholds with error_budget_calculator.py and catches common SLO bugs with slo_review.py.",
      "tools": [
        {
          "script": "engineering/slo-architect/skills/slo-architect/scripts/error_budget_calculator.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 engineering/slo-architect/skills/slo-architect/scripts/error_budget_calculator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 engineering/slo-architect/skills/slo-architect/scripts/error_budget_calculator.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "engineering/slo-architect/skills/slo-architect/scripts/slo_designer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/slo-architect/skills/slo-architect/scripts/slo_designer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering/slo-architect/skills/slo-architect/scripts/slo_review.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 engineering/slo-architect/skills/slo-architect/scripts/slo_review.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 engineering/slo-architect/skills/slo-architect/scripts/slo_review.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": true,
        "verification": true,
        "loop_discipline": true,
        "close_out": true
      },
      "references": [
        "composition.md",
        "error_budget.md",
        "sli_design.md",
        "slo_principles.md"
      ]
    },
    {
      "name": "spinning-up-deep-rl",
      "path": "engineering/spinning-up-deep-rl/skills/spinning-up-deep-rl",
      "description": "Use when learning or applying deep RL from OpenAI's Spinning Up: MDPs, policy gradients, VPG, TRPO, PPO, DDPG, TD3, SAC, debugging RL code that fails silently, or multi-seed experiments. Indexes the 20 chapters for on-demand reading.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": true
      },
      "references": []
    },
    {
      "name": "statistical-analyst",
      "path": "engineering/statistical-analyst/skills/statistical-analyst",
      "description": "Use when checking whether a difference is real (A/B results, hypothesis tests) or sizing an experiment, before declaring a winner. Runs tests with hypothesis_tester.py, intervals with confidence_interval.py and sample sizes with sample_size_calculator.py.",
      "tools": [
        {
          "script": "engineering/statistical-analyst/skills/statistical-analyst/scripts/confidence_interval.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/statistical-analyst/skills/statistical-analyst/scripts/confidence_interval.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering/statistical-analyst/skills/statistical-analyst/scripts/hypothesis_tester.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/statistical-analyst/skills/statistical-analyst/scripts/hypothesis_tester.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering/statistical-analyst/skills/statistical-analyst/scripts/sample_size_calculator.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/statistical-analyst/skills/statistical-analyst/scripts/sample_size_calculator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "statistical-testing-concepts.md"
      ]
    },
    {
      "name": "strict-api",
      "path": "engineering/strict-api",
      "description": "Use when the user says 'no hallucinations', 'verify APIs' or 'don't invent functions', or code depends on a library version you have not checked. Requires proof that every method, import and variable exists in the installed version before using it.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "terraform-patterns",
      "path": "engineering/terraform-patterns/skills/terraform-patterns",
      "description": "Use for any Terraform module, state backend, provider setup or IaC security review, before editing .tf files. Analyzes modules with tf_module_analyzer.py and scans for misconfigurations with tf_security_scanner.py.",
      "tools": [
        {
          "script": "engineering/terraform-patterns/skills/terraform-patterns/scripts/tf_module_analyzer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/terraform-patterns/skills/terraform-patterns/scripts/tf_module_analyzer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering/terraform-patterns/skills/terraform-patterns/scripts/tf_security_scanner.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/terraform-patterns/skills/terraform-patterns/scripts/tf_security_scanner.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "module-patterns.md",
        "state-management.md"
      ]
    },
    {
      "name": "universal-scraping-architect",
      "path": "engineering/universal-scraping-architect/skills/universal-scraping-architect",
      "description": "Use for web scraping, crawling, document extraction or API parsing pipelines that must validate what they extract. Builds the extractor with Firecrawl or local Python and checks output with validate_extraction.py.",
      "tools": [
        {
          "script": "engineering/universal-scraping-architect/skills/universal-scraping-architect/scripts/firecrawl_example.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 engineering/universal-scraping-architect/skills/universal-scraping-architect/scripts/firecrawl_example.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 engineering/universal-scraping-architect/skills/universal-scraping-architect/scripts/firecrawl_example.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "engineering/universal-scraping-architect/skills/universal-scraping-architect/scripts/local_bs4_example.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 engineering/universal-scraping-architect/skills/universal-scraping-architect/scripts/local_bs4_example.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 engineering/universal-scraping-architect/skills/universal-scraping-architect/scripts/local_bs4_example.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "engineering/universal-scraping-architect/skills/universal-scraping-architect/scripts/validate_extraction.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/universal-scraping-architect/skills/universal-scraping-architect/scripts/validate_extraction.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": true,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "firecrawl-technical-guide.md",
        "local-extraction-patterns.md",
        "scraping-ethics-security.md"
      ]
    },
    {
      "name": "workflow-builder",
      "path": "engineering/workflow-builder/skills/workflow-builder",
      "description": "Use when writing or running a Claude Code Workflow-tool script (.js in .claude/workflows/) for fan-out, pipeline, loop or judge-panel sub-agents. Gathers intent with workflow_intake.py, scaffolds with scaffold_workflow.py and validates with validate_workflow.py.",
      "tools": [
        {
          "script": "engineering/workflow-builder/skills/workflow-builder/scripts/scaffold_workflow.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 engineering/workflow-builder/skills/workflow-builder/scripts/scaffold_workflow.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 engineering/workflow-builder/skills/workflow-builder/scripts/scaffold_workflow.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "engineering/workflow-builder/skills/workflow-builder/scripts/validate_workflow.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 engineering/workflow-builder/skills/workflow-builder/scripts/validate_workflow.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 engineering/workflow-builder/skills/workflow-builder/scripts/validate_workflow.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "engineering/workflow-builder/skills/workflow-builder/scripts/workflow_intake.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 engineering/workflow-builder/skills/workflow-builder/scripts/workflow_intake.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 engineering/workflow-builder/skills/workflow-builder/scripts/workflow_intake.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": true,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "api_reference.md",
        "decision_and_intake_guide.md",
        "orchestration_patterns.md"
      ]
    },
    {
      "name": "write-a-skill",
      "path": "engineering/write-a-skill/skills/write-a-skill",
      "description": "Create new agent skills with proper structure, progressive disclosure, and bundled resources. Use when user wants to create, write, build, or author a new skill.",
      "tools": [
        {
          "script": "engineering/write-a-skill/skills/write-a-skill/scripts/_skill_frontmatter.py",
          "wired": false,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/write-a-skill/skills/write-a-skill/scripts/_skill_frontmatter.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering/write-a-skill/skills/write-a-skill/scripts/skill_description_validator.py",
          "wired": false,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/write-a-skill/skills/write-a-skill/scripts/skill_description_validator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering/write-a-skill/skills/write-a-skill/scripts/skill_review_checklist_runner.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/write-a-skill/skills/write-a-skill/scripts/skill_review_checklist_runner.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "engineering/write-a-skill/skills/write-a-skill/scripts/skill_structure_validator.py",
          "wired": false,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 engineering/write-a-skill/skills/write-a-skill/scripts/skill_structure_validator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "companion_tooling.md",
        "description_design_patterns.md",
        "progressive_disclosure_principles.md",
        "quality_gates_for_skills.md"
      ]
    },
    {
      "name": "zero-hallucination-coder",
      "path": "engineering/zero-hallucination-coder/skills/zero-hallucination-coder",
      "description": "Use before high-stakes or multi-file coding (auth, databases, migrations), or when asked to plan carefully and avoid invented APIs. Runs discuss, map, decompose, execute and verify, checking every import and API exists. Not for trivial edits.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": true,
        "verification": true,
        "loop_discipline": true,
        "close_out": true
      },
      "references": []
    }
  ]
}
```

## assets/harnesses/finance.json (inlined)

```json
{
  "schema": "agent-harness/manifest.v1",
  "domain": "finance",
  "skill_count": 8,
  "loop_defaults": {
    "max_attempts_per_task": 3,
    "max_loop_iterations": 12,
    "escalate_on": [
      "attempts_exhausted",
      "no_verification_available",
      "destructive_or_irreversible_action",
      "goal_drift_detected"
    ]
  },
  "skills": [
    {
      "name": "business-investment-advisor",
      "path": "finance/business-investment-advisor/skills/business-investment-advisor",
      "description": "Use when deciding whether a capital expense is worth it (equipment, property, an acquisition, hiring, technology), or for ROI, IRR, NPV, payback, build vs buy or lease vs buy.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": true,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "month-end-close",
      "path": "finance/month-end-close/skills/month-end-close",
      "description": "Use when running, planning or speeding up a month-end (or quarter-end) close \u2014 building or reviewing the close checklist and calendar, reconciling a bank statement or sub-ledger to the general ledger, writing or reviewing flux (variance) explanations, or finding why the close takes too many days. Orders close tasks by dependency and finds the critical path, proves each reconciliation and ages what is left, and refuses to sign off material fluctuations explained with boilerplate.",
      "tools": [
        {
          "script": "finance/month-end-close/skills/month-end-close/scripts/close_calendar_planner.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 finance/month-end-close/skills/month-end-close/scripts/close_calendar_planner.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 finance/month-end-close/skills/month-end-close/scripts/close_calendar_planner.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "finance/month-end-close/skills/month-end-close/scripts/flux_analyzer.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 finance/month-end-close/skills/month-end-close/scripts/flux_analyzer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 finance/month-end-close/skills/month-end-close/scripts/flux_analyzer.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "finance/month-end-close/skills/month-end-close/scripts/reconciliation_matcher.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 finance/month-end-close/skills/month-end-close/scripts/reconciliation_matcher.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 finance/month-end-close/skills/month-end-close/scripts/reconciliation_matcher.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": true,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "close_calendar_and_benchmarks.md",
        "flux_analysis_and_materiality.md",
        "reconciliation_standards.md"
      ]
    },
    {
      "name": "finance-skills",
      "path": "finance/skills/finance-skills",
      "description": "Use when a finance request needs routing between financial-analyst (ratios, DCF, variance, forecasts), saas-metrics-coach (ARR, churn, CAC, LTV, NRR) and month-end-close.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": true,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "financial-analyst",
      "path": "finance/skills/financial-analyst",
      "description": "Use for financial statement analysis, DCF valuation, budget variance or rolling forecasts. Runs ratio_calculator.py, dcf_valuation.py, budget_variance_analyzer.py and forecast_builder.py.",
      "tools": [
        {
          "script": "finance/skills/financial-analyst/scripts/budget_variance_analyzer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 finance/skills/financial-analyst/scripts/budget_variance_analyzer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "finance/skills/financial-analyst/scripts/dcf_valuation.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 finance/skills/financial-analyst/scripts/dcf_valuation.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "finance/skills/financial-analyst/scripts/forecast_builder.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 finance/skills/financial-analyst/scripts/forecast_builder.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "finance/skills/financial-analyst/scripts/ratio_calculator.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 finance/skills/financial-analyst/scripts/ratio_calculator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "financial-ratios-guide.md",
        "forecasting-best-practices.md",
        "industry-adaptations.md",
        "valuation-methodology.md"
      ]
    },
    {
      "name": "month-end-close",
      "path": "finance/skills/month-end-close",
      "description": "Use when running, planning or speeding up a month-end (or quarter-end) close \u2014 building or reviewing the close checklist and calendar, reconciling a bank statement or sub-ledger to the general ledger, writing or reviewing flux (variance) explanations, or finding why the close takes too many days. Orders close tasks by dependency and finds the critical path, proves each reconciliation and ages what is left, and refuses to sign off material fluctuations explained with boilerplate.",
      "tools": [
        {
          "script": "finance/skills/month-end-close/scripts/close_calendar_planner.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 finance/skills/month-end-close/scripts/close_calendar_planner.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 finance/skills/month-end-close/scripts/close_calendar_planner.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "finance/skills/month-end-close/scripts/flux_analyzer.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 finance/skills/month-end-close/scripts/flux_analyzer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 finance/skills/month-end-close/scripts/flux_analyzer.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "finance/skills/month-end-close/scripts/reconciliation_matcher.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 finance/skills/month-end-close/scripts/reconciliation_matcher.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 finance/skills/month-end-close/scripts/reconciliation_matcher.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": true,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "close_calendar_and_benchmarks.md",
        "flux_analysis_and_materiality.md",
        "reconciliation_standards.md"
      ]
    },
    {
      "name": "passive-deal-screener",
      "path": "finance/skills/passive-deal-screener",
      "description": "Use when a passive investor shares a private deal (syndication, preferred equity, bridge fund, private credit) to screen as an LP. Stress-tests it, computes fee drag with fee_drag_calculator.py and compares terms with benchmark_comparator.py.",
      "tools": [
        {
          "script": "finance/skills/passive-deal-screener/scripts/benchmark_comparator.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 finance/skills/passive-deal-screener/scripts/benchmark_comparator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "finance/skills/passive-deal-screener/scripts/fee_drag_calculator.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 finance/skills/passive-deal-screener/scripts/fee_drag_calculator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "01-asset-class-norms.md",
        "02-fee-stack-library.md",
        "03-red-flag-library.md",
        "04-question-bank.md",
        "05-benchmark-returns.md",
        "data"
      ]
    },
    {
      "name": "saas-metrics-coach",
      "path": "finance/skills/saas-metrics-coach",
      "description": "Use when someone shares SaaS revenue or customer numbers, or asks about ARR, MRR, churn, LTV, CAC, NRR or how their SaaS is doing. Computes metrics with metrics_calculator.py, quick ratio and unit economics.",
      "tools": [
        {
          "script": "finance/skills/saas-metrics-coach/scripts/metrics_calculator.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 finance/skills/saas-metrics-coach/scripts/metrics_calculator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "finance/skills/saas-metrics-coach/scripts/quick_ratio_calculator.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 finance/skills/saas-metrics-coach/scripts/quick_ratio_calculator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "finance/skills/saas-metrics-coach/scripts/unit_economics_simulator.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 finance/skills/saas-metrics-coach/scripts/unit_economics_simulator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "benchmarks.md",
        "formulas.md"
      ]
    },
    {
      "name": "stock-analysis",
      "path": "finance/skills/stock-analysis",
      "description": "Use when asked to analyze, research or value a listed stock or company (US, global, NSE or BSE). Verifies data with verify_data.py, computes ratios, scores and valuation, and checks the report with lint_report.py.",
      "tools": [
        {
          "script": "finance/skills/stock-analysis/scripts/lint_report.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 finance/skills/stock-analysis/scripts/lint_report.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "finance/skills/stock-analysis/scripts/ratios.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 finance/skills/stock-analysis/scripts/ratios.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "finance/skills/stock-analysis/scripts/score.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 finance/skills/stock-analysis/scripts/score.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "finance/skills/stock-analysis/scripts/valuation.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 finance/skills/stock-analysis/scripts/valuation.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "finance/skills/stock-analysis/scripts/verify_data.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 finance/skills/stock-analysis/scripts/verify_data.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "01-data-sourcing.md",
        "02-core-factors.md",
        "03-earnings-quality.md",
        "04-balance-sheet-and-cashflow.md",
        "05-returns-and-dupont.md",
        "06-valuation.md",
        "07-forensic-red-flags.md",
        "08-governance.md",
        "09-risk-and-macro.md",
        "10-peer-set.md",
        "11-scoring-rubric.md",
        "12-report-template.md",
        "13-situations.md",
        "14-accounting-comparability.md",
        "15-document-diligence.md",
        "16-market-mechanics-and-tax.md",
        "17-process-and-epistemics.md",
        "18-forensic-mode.md",
        "19-ipo-mode.md",
        "20-challenge-pass.md",
        "21-data-integrity-tools.md",
        "sectors"
      ]
    }
  ]
}
```

## assets/harnesses/loop-library.json (inlined)

```json
{
  "schema": "agent-harness/manifest.v1",
  "domain": "loop-library",
  "skill_count": 1,
  "loop_defaults": {
    "max_attempts_per_task": 3,
    "max_loop_iterations": 12,
    "escalate_on": [
      "attempts_exhausted",
      "no_verification_available",
      "destructive_or_irreversible_action",
      "goal_drift_detected"
    ]
  },
  "skills": [
    {
      "name": "loop-library",
      "path": "loop-library",
      "description": "Discover, find, compare, audit, repair, adapt, and design repeatable AI-agent loops with explicit triggers, actions, verification, stopping conditions, guardrails, and handoffs. Use when a user asks to analyze a codebase for potential loops, mine coding-thread history for work done more than once, turn repeated engineering work into a loop, find or recommend a published loop, create a recurring agent workflow or automation cadence, turn an outcome into a bounded copy-ready loop, or review an existing loop for weak checks, unsafe authority, unbounded repetition, stale state, or unclear \u2026",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": true
      },
      "references": [
        "audit.md",
        "discover.md"
      ]
    }
  ]
}
```

## assets/harnesses/markdown-html.json (inlined)

```json
{
  "schema": "agent-harness/manifest.v1",
  "domain": "markdown-html",
  "skill_count": 5,
  "loop_defaults": {
    "max_attempts_per_task": 3,
    "max_loop_iterations": 12,
    "escalate_on": [
      "attempts_exhausted",
      "no_verification_available",
      "destructive_or_irreversible_action",
      "goal_drift_detected"
    ]
  },
  "skills": [
    {
      "name": "design-system",
      "path": "markdown-html/skills/design-system",
      "description": "Use when setting up brand settings before the first markdown-to-HTML conversion, or changing them. Runs a 10-question onboarding with onboard.py (colors, fonts, style, TOC) and refuses palettes that fail WCAG AA via brand_palette_validator.py.",
      "tools": [
        {
          "script": "markdown-html/skills/design-system/scripts/brand_palette_validator.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 markdown-html/skills/design-system/scripts/brand_palette_validator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 markdown-html/skills/design-system/scripts/brand_palette_validator.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "markdown-html/skills/design-system/scripts/config_loader.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 markdown-html/skills/design-system/scripts/config_loader.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 markdown-html/skills/design-system/scripts/config_loader.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "markdown-html/skills/design-system/scripts/onboard.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 markdown-html/skills/design-system/scripts/onboard.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": true,
        "verification": false,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "design_token_canon.md",
        "typography_pairing.md",
        "wcag_accessibility.md"
      ]
    },
    {
      "name": "markdown-html-orchestrator",
      "path": "markdown-html/skills/markdown-html-orchestrator",
      "description": "Use when the user wants a markdown file turned into a single-file interactive HTML page (document, code review or slide deck). Classifies it with doctype_classifier.py and routes to md-document, md-review or md-slides.",
      "tools": [
        {
          "script": "markdown-html/skills/markdown-html-orchestrator/scripts/doctype_classifier.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 markdown-html/skills/markdown-html-orchestrator/scripts/doctype_classifier.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 markdown-html/skills/markdown-html-orchestrator/scripts/doctype_classifier.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "markdown-html/skills/markdown-html-orchestrator/scripts/output_path_resolver.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 markdown-html/skills/markdown-html-orchestrator/scripts/output_path_resolver.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 markdown-html/skills/markdown-html-orchestrator/scripts/output_path_resolver.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "markdown-html/skills/markdown-html-orchestrator/scripts/route_explainer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 markdown-html/skills/markdown-html-orchestrator/scripts/route_explainer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": true,
        "verification": false,
        "loop_discipline": false,
        "close_out": true
      },
      "references": [
        "information_density_canon.md",
        "orchestrator_routing_patterns.md",
        "single_file_html_discipline.md"
      ]
    },
    {
      "name": "md-document",
      "path": "markdown-html/skills/md-document",
      "description": "Use when converting long-form markdown (spec, RFC, report, plan) into a single-file HTML page with sticky TOC, search and code-copy. Parses with markdown_parser.py and renders with html_renderer.py using the design-system brand.",
      "tools": [
        {
          "script": "markdown-html/skills/md-document/scripts/html_renderer.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 markdown-html/skills/md-document/scripts/html_renderer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 markdown-html/skills/md-document/scripts/html_renderer.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "markdown-html/skills/md-document/scripts/interactivity_injector.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 markdown-html/skills/md-document/scripts/interactivity_injector.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 markdown-html/skills/md-document/scripts/interactivity_injector.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "markdown-html/skills/md-document/scripts/markdown_parser.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 markdown-html/skills/md-document/scripts/markdown_parser.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 markdown-html/skills/md-document/scripts/markdown_parser.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": true,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "information_density_patterns.md",
        "single_file_html_discipline.md",
        "toc_and_nav_ux.md"
      ]
    },
    {
      "name": "md-review",
      "path": "markdown-html/skills/md-review",
      "description": "Use when converting a markdown code review with diff blocks and severity callouts into a two-column HTML review. Parses diffs with diff_parser.py and annotations with annotation_extractor.py; requires a named reviewer.",
      "tools": [
        {
          "script": "markdown-html/skills/md-review/scripts/annotation_extractor.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 markdown-html/skills/md-review/scripts/annotation_extractor.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 markdown-html/skills/md-review/scripts/annotation_extractor.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "markdown-html/skills/md-review/scripts/diff_parser.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 markdown-html/skills/md-review/scripts/diff_parser.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 markdown-html/skills/md-review/scripts/diff_parser.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "markdown-html/skills/md-review/scripts/review_html_renderer.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 markdown-html/skills/md-review/scripts/review_html_renderer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 markdown-html/skills/md-review/scripts/review_html_renderer.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": true,
        "verification": false,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "diff_rendering_canon.md",
        "pr_annotation_ux.md",
        "severity_coding.md"
      ]
    },
    {
      "name": "md-slides",
      "path": "markdown-html/skills/md-slides",
      "description": "Converts a markdown deck (slides separated by `---` HR boundaries or by `# ` H1 headings, with optional HTML-comment `notes:` presenter-notes blocks) into a single-file HTML presentation with arrow-key / space / PgDn / PgUp / Home / End / P / Esc keyboard navigation, presenter mode (split view with current slide + speaker notes + clock + next-slide preview), URL-hash deep linking, and `@media print` page-per-slide for PDF export. Triggers when the markdown-html-orchestrator classifies an input as SLIDES, or when invoked directly via /cs-md-slides. Reuses md-document's markdown parser for \u2026",
      "tools": [
        {
          "script": "markdown-html/skills/md-slides/scripts/deck_html_renderer.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 markdown-html/skills/md-slides/scripts/deck_html_renderer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 markdown-html/skills/md-slides/scripts/deck_html_renderer.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "markdown-html/skills/md-slides/scripts/presenter_notes_parser.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 markdown-html/skills/md-slides/scripts/presenter_notes_parser.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 markdown-html/skills/md-slides/scripts/presenter_notes_parser.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "markdown-html/skills/md-slides/scripts/slide_splitter.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 markdown-html/skills/md-slides/scripts/slide_splitter.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 markdown-html/skills/md-slides/scripts/slide_splitter.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": true,
        "verification": false,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "keyboard_nav_patterns.md",
        "presentation_ux.md",
        "single_file_deck_conventions.md"
      ]
    }
  ]
}
```

## assets/harnesses/marketing-skill.json (inlined)

```json
{
  "schema": "agent-harness/manifest.v1",
  "domain": "marketing-skill",
  "skill_count": 50,
  "loop_defaults": {
    "max_attempts_per_task": 3,
    "max_loop_iterations": 12,
    "escalate_on": [
      "attempts_exhausted",
      "no_verification_available",
      "destructive_or_irreversible_action",
      "goal_drift_detected"
    ]
  },
  "skills": [
    {
      "name": "ab-test-setup",
      "path": "marketing-skill/skills/ab-test-setup",
      "description": "Use before planning or launching any A/B, split or multivariate test, or when asked if a result is significant. Sizes the test with sample_size_calculator.py and writes the hypothesis, metric and stop rule first, so it is not called early on noise.",
      "tools": [
        {
          "script": "marketing-skill/skills/ab-test-setup/scripts/sample_size_calculator.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 marketing-skill/skills/ab-test-setup/scripts/sample_size_calculator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "sample-size-guide.md",
        "test-templates.md"
      ]
    },
    {
      "name": "ad-creative",
      "path": "marketing-skill/skills/ad-creative",
      "description": "Use for any ad copy request (RSA headlines, Meta, LinkedIn or TikTok ads, bulk variations), before writing. Checks every line against platform character limits and policy with ad_copy_validator.py. Campaign strategy and budgets: paid-ads.",
      "tools": [
        {
          "script": "marketing-skill/skills/ad-creative/scripts/ad_copy_validator.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 marketing-skill/skills/ad-creative/scripts/ad_copy_validator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "creative-frameworks.md",
        "platform-specs.md"
      ]
    },
    {
      "name": "aeo",
      "path": "marketing-skill/skills/aeo",
      "description": "Use when content should be cited by ChatGPT, Perplexity, Claude or Gemini (answer engine optimization), before rewriting it. Scores E-E-A-T and structure with aeo_audit.py, rewrites with aeo_optimizer.py and logs citations with citation_tracker.py.",
      "tools": [
        {
          "script": "marketing-skill/skills/aeo/scripts/aeo_audit.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 marketing-skill/skills/aeo/scripts/aeo_audit.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 marketing-skill/skills/aeo/scripts/aeo_audit.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "marketing-skill/skills/aeo/scripts/aeo_optimizer.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 marketing-skill/skills/aeo/scripts/aeo_optimizer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 marketing-skill/skills/aeo/scripts/aeo_optimizer.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "marketing-skill/skills/aeo/scripts/citation_tracker.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 marketing-skill/skills/aeo/scripts/citation_tracker.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 marketing-skill/skills/aeo/scripts/citation_tracker.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "aeo_eeat_canon.md",
        "aeo_vs_seo.md",
        "bot_access_and_monitoring.md",
        "extractable_content_patterns.md",
        "llm_citation_patterns.md"
      ]
    },
    {
      "name": "ai-decision-authority",
      "path": "marketing-skill/skills/ai-decision-authority",
      "description": "Use before letting AI or an agent act on a marketing or GTM task without human review, or when writing an AI review policy. Places each workflow in AI-primary, collaborative or human-primary by stakes and reversibility.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": true,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "analytics-tracking",
      "path": "marketing-skill/skills/analytics-tracking",
      "description": "Use for any GA4, Google Tag Manager, event-tracking or conversion-tracking setup, audit or broken-event debug, before touching tags. Generates the event taxonomy and tracking plan with tracking_plan_generator.py. Campaign performance analysis: campaign-analytics.",
      "tools": [
        {
          "script": "marketing-skill/skills/analytics-tracking/scripts/tracking_plan_generator.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 marketing-skill/skills/analytics-tracking/scripts/tracking_plan_generator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "debugging-playbook.md",
        "event-taxonomy-guide.md",
        "gtm-patterns.md"
      ]
    },
    {
      "name": "app-store-optimization",
      "path": "marketing-skill/skills/app-store-optimization",
      "description": "Use for any App Store or Google Play listing, keyword, ranking or review question, before writing metadata. Scores the listing with aso_scorer.py and checks keywords, competitors, title and subtitle limits and reviews with its 8 ASO scripts.",
      "tools": [
        {
          "script": "marketing-skill/skills/app-store-optimization/scripts/ab_test_planner.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 marketing-skill/skills/app-store-optimization/scripts/ab_test_planner.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "marketing-skill/skills/app-store-optimization/scripts/aso_scorer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 marketing-skill/skills/app-store-optimization/scripts/aso_scorer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "marketing-skill/skills/app-store-optimization/scripts/competitor_analyzer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 marketing-skill/skills/app-store-optimization/scripts/competitor_analyzer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "marketing-skill/skills/app-store-optimization/scripts/keyword_analyzer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 marketing-skill/skills/app-store-optimization/scripts/keyword_analyzer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "marketing-skill/skills/app-store-optimization/scripts/launch_checklist.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 marketing-skill/skills/app-store-optimization/scripts/launch_checklist.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "marketing-skill/skills/app-store-optimization/scripts/localization_helper.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 marketing-skill/skills/app-store-optimization/scripts/localization_helper.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "marketing-skill/skills/app-store-optimization/scripts/metadata_optimizer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 marketing-skill/skills/app-store-optimization/scripts/metadata_optimizer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "marketing-skill/skills/app-store-optimization/scripts/review_analyzer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 marketing-skill/skills/app-store-optimization/scripts/review_analyzer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "aso-best-practices.md",
        "keyword-research-guide.md",
        "platform-requirements.md"
      ]
    },
    {
      "name": "brand-guidelines",
      "path": "marketing-skill/skills/brand-guidelines",
      "description": "Use when writing or enforcing brand guidelines (colors, typography, logo rules, imagery, tone of voice), or checking an asset against them. Builds the color system, type scale and tone matrix, including Anthropic's identity.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "brand-identity-and-framework.md"
      ]
    },
    {
      "name": "business-name-fit",
      "path": "marketing-skill/skills/business-name-fit",
      "description": "Use when naming a company, brand or product, or checking whether a name works abroad, before committing to one. Tests a culturally rooted name for pronunciation, bad meanings and trust in each target market, and suggests alternatives.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "naming-research.md",
        "worked-examples.md"
      ]
    },
    {
      "name": "campaign-analytics",
      "path": "marketing-skill/skills/campaign-analytics",
      "description": "Use for any campaign performance, ROAS, CPA, attribution or funnel question, before answering from intuition. Runs multi-touch attribution, funnel and ROI math on the user's numbers with attribution_analyzer.py, funnel_analyzer.py and campaign_roi_calculator.py.",
      "tools": [
        {
          "script": "marketing-skill/skills/campaign-analytics/scripts/attribution_analyzer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 marketing-skill/skills/campaign-analytics/scripts/attribution_analyzer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "marketing-skill/skills/campaign-analytics/scripts/campaign_roi_calculator.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 marketing-skill/skills/campaign-analytics/scripts/campaign_roi_calculator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "marketing-skill/skills/campaign-analytics/scripts/funnel_analyzer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 marketing-skill/skills/campaign-analytics/scripts/funnel_analyzer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "attribution-models-guide.md",
        "campaign-metrics-benchmarks.md",
        "funnel-optimization-framework.md"
      ]
    },
    {
      "name": "churn-prevention",
      "path": "marketing-skill/skills/churn-prevention",
      "description": "Use when designing a cancel flow, save offers, exit surveys or dunning emails, or cutting failed-payment churn. Sizes the revenue at stake with churn_impact_calculator.py first. Health scores and expansion: customer-success-manager.",
      "tools": [
        {
          "script": "marketing-skill/skills/churn-prevention/scripts/churn_impact_calculator.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 marketing-skill/skills/churn-prevention/scripts/churn_impact_calculator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": true
      },
      "references": [
        "cancel-flow-playbook.md",
        "dunning-guide.md"
      ]
    },
    {
      "name": "cold-email",
      "path": "marketing-skill/skills/cold-email",
      "description": "Use for any cold outreach or SDR email or follow-up sequence to prospects who did not opt in, before drafting. Scores the sequence for length, personalization and spam risk with email_sequence_analyzer.py. Opted-in nurture: email-sequence.",
      "tools": [
        {
          "script": "marketing-skill/skills/cold-email/scripts/email_sequence_analyzer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 marketing-skill/skills/cold-email/scripts/email_sequence_analyzer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": true
      },
      "references": [
        "deliverability-guide.md",
        "follow-up-playbook.md",
        "frameworks.md"
      ]
    },
    {
      "name": "competitor-alternatives",
      "path": "marketing-skill/skills/competitor-alternatives",
      "description": "Use when creating an 'X vs Y', '[product] alternative' or comparison page, before drafting. Builds the comparison matrix with comparison_matrix_builder.py and picks one of four page formats with a fair, sourced structure.",
      "tools": [
        {
          "script": "marketing-skill/skills/competitor-alternatives/scripts/comparison_matrix_builder.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 marketing-skill/skills/competitor-alternatives/scripts/comparison_matrix_builder.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "content-architecture.md",
        "templates.md"
      ]
    },
    {
      "name": "content-creator",
      "path": "marketing-skill/skills/content-creator",
      "description": "Use when someone asks for 'content creator' by name. Deprecated alias: hands writing to content-production and planning to content-strategy.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "analytics_guide.md",
        "brand_guidelines.md",
        "content_frameworks.md",
        "social_media_optimization.md"
      ]
    },
    {
      "name": "content-humanizer",
      "path": "marketing-skill/skills/content-humanizer",
      "description": "Use when a draft sounds like AI, generic or robotic, or needs the brand's voice, before editing it. Scores AI tells with humanizer_scorer.py and rewrites for rhythm, specifics and personality, then rescores.",
      "tools": [
        {
          "script": "marketing-skill/skills/content-humanizer/scripts/humanizer_scorer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 marketing-skill/skills/content-humanizer/scripts/humanizer_scorer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "ai-tells-checklist.md",
        "voice-techniques.md"
      ]
    },
    {
      "name": "content-production",
      "path": "marketing-skill/skills/content-production",
      "description": "Use for any blog post, article or guide to write end to end, before drafting. Runs research, outline, draft and SEO passes, then gates the piece with content_scorer.py, seo_optimizer.py and content_quality_gates.py.",
      "tools": [
        {
          "script": "marketing-skill/skills/content-production/scripts/brand_voice_analyzer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 marketing-skill/skills/content-production/scripts/brand_voice_analyzer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "marketing-skill/skills/content-production/scripts/content_quality_gates.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 marketing-skill/skills/content-production/scripts/content_quality_gates.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "marketing-skill/skills/content-production/scripts/content_scorer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 marketing-skill/skills/content-production/scripts/content_scorer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "marketing-skill/skills/content-production/scripts/seo_optimizer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 marketing-skill/skills/content-production/scripts/seo_optimizer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "ai-citation-readiness.md",
        "content-brief-guide.md",
        "content-templates.md",
        "optimization-checklist.md"
      ]
    },
    {
      "name": "content-strategy",
      "path": "marketing-skill/skills/content-strategy",
      "description": "Use when deciding what content to create (topics, clusters, a blog or content plan), before listing ideas. Maps topic clusters with topic_cluster_mapper.py and ties each piece to a funnel stage and search demand.",
      "tools": [
        {
          "script": "marketing-skill/skills/content-strategy/scripts/topic_cluster_mapper.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 marketing-skill/skills/content-strategy/scripts/topic_cluster_mapper.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "content-strategy-reference.md"
      ]
    },
    {
      "name": "copy-editing",
      "path": "marketing-skill/skills/copy-editing",
      "description": "Use for any request to edit, proofread or tighten existing marketing copy, before changing words. Runs focused passes (clarity, voice, proof, specificity) and scores readability and AI tells with readability_scorer.py and ai_content_detector.py.",
      "tools": [
        {
          "script": "marketing-skill/skills/copy-editing/scripts/ai_content_detector.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 marketing-skill/skills/copy-editing/scripts/ai_content_detector.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "marketing-skill/skills/copy-editing/scripts/readability_scorer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 marketing-skill/skills/copy-editing/scripts/readability_scorer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "ai-detection-patterns.md",
        "plain-english-alternatives.md"
      ]
    },
    {
      "name": "copywriting",
      "path": "marketing-skill/skills/copywriting",
      "description": "Use for any headline, tagline, CTA, landing, pricing or about-page copy request, before drafting. Scores candidate headlines with headline_scorer.py and applies a page-section framework, so the first draft is tested rather than guessed.",
      "tools": [
        {
          "script": "marketing-skill/skills/copywriting/scripts/headline_scorer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 marketing-skill/skills/copywriting/scripts/headline_scorer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "copy-frameworks.md",
        "natural-transitions.md"
      ]
    },
    {
      "name": "email-sequence",
      "path": "marketing-skill/skills/email-sequence",
      "description": "Use for any drip, nurture, onboarding, welcome or re-engagement email sequence to opted-in users, before writing emails. Plans timing, triggers and exits and scores the sequence with sequence_analyzer.py.",
      "tools": [
        {
          "script": "marketing-skill/skills/email-sequence/scripts/sequence_analyzer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 marketing-skill/skills/email-sequence/scripts/sequence_analyzer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "email-sequence-playbook.md"
      ]
    },
    {
      "name": "form-cro",
      "path": "marketing-skill/skills/form-cro",
      "description": "Use when a lead, contact, demo or checkout form is underperforming or being designed, before changing fields. Scores field friction with form_field_analyzer.py. Signup forms: signup-flow-cro.",
      "tools": [
        {
          "script": "marketing-skill/skills/form-cro/scripts/form_field_analyzer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 marketing-skill/skills/form-cro/scripts/form_field_analyzer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": true
      },
      "references": [
        "form-cro-playbook.md"
      ]
    },
    {
      "name": "free-tool-strategy",
      "path": "marketing-skill/skills/free-tool-strategy",
      "description": "Use when considering a free calculator, grader, checker or generator as a marketing asset, before building it. Estimates traffic, leads and ROI with tool_roi_estimator.py and scores the idea for search demand and fit.",
      "tools": [
        {
          "script": "marketing-skill/skills/free-tool-strategy/scripts/tool_roi_estimator.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 marketing-skill/skills/free-tool-strategy/scripts/tool_roi_estimator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": true
      },
      "references": [
        "launch-playbook.md",
        "tool-types-guide.md"
      ]
    },
    {
      "name": "launch-strategy",
      "path": "marketing-skill/skills/launch-strategy",
      "description": "Use when planning a product or feature launch, Product Hunt day, beta or waitlist, before writing the plan. Scores readiness with launch_readiness_scorer.py and phases the launch by channel.",
      "tools": [
        {
          "script": "marketing-skill/skills/launch-strategy/scripts/launch_readiness_scorer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 marketing-skill/skills/launch-strategy/scripts/launch_readiness_scorer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "launch-frameworks-and-checklists.md"
      ]
    },
    {
      "name": "local-seo-manager",
      "path": "marketing-skill/skills/local-seo-manager",
      "description": "Use for any local business's Google Business Profile, Maps ranking, service-area pages, citations or review replies, before writing. Checks NAP consistency with nap_checker.py and generates LocalBusiness schema and area pages with its scripts.",
      "tools": [
        {
          "script": "marketing-skill/skills/local-seo-manager/scripts/nap_checker.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 marketing-skill/skills/local-seo-manager/scripts/nap_checker.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "marketing-skill/skills/local-seo-manager/scripts/schema_generator.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 marketing-skill/skills/local-seo-manager/scripts/schema_generator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "marketing-skill/skills/local-seo-manager/scripts/service_area_generator.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 marketing-skill/skills/local-seo-manager/scripts/service_area_generator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "local-schema-types.md",
        "local-seo-checklist.md",
        "review-response-templates.md"
      ]
    },
    {
      "name": "marketing-context",
      "path": "marketing-skill/skills/marketing-context",
      "description": "Use at the start of any marketing project, or when ICP, positioning or brand voice are missing, before other marketing skills. Writes the shared context file the other skills read and validates it with context_validator.py.",
      "tools": [
        {
          "script": "marketing-skill/skills/marketing-context/scripts/context_validator.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 marketing-skill/skills/marketing-context/scripts/context_validator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "marketing-demand-acquisition",
      "path": "marketing-skill/skills/marketing-demand-acquisition",
      "description": "Use when planning demand generation, paid acquisition across Google, LinkedIn and Meta, or a marketing budget, before allocating spend. Computes blended and per-channel CAC with calculate_cac.py and sets MQL to SQL handoffs.",
      "tools": [
        {
          "script": "marketing-skill/skills/marketing-demand-acquisition/scripts/calculate_cac.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 marketing-skill/skills/marketing-demand-acquisition/scripts/calculate_cac.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": true
      },
      "references": [
        "attribution-guide.md",
        "campaign-templates.md",
        "hubspot-workflows.md",
        "international-playbooks.md"
      ]
    },
    {
      "name": "marketing-ideas",
      "path": "marketing-skill/skills/marketing-ideas",
      "description": "Use when asked for marketing or growth ideas for a SaaS or software product. Picks from 139 tactics by stage, budget and channel instead of a generic list.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "ideas-by-category.md"
      ]
    },
    {
      "name": "marketing-ops",
      "path": "marketing-skill/skills/marketing-ops",
      "description": "Use when a marketing request spans several skills (a campaign across content, SEO, CRO and channels) or it is unclear which skill fits. Routes and sequences the work and tracks it with campaign_tracker.py.",
      "tools": [
        {
          "script": "marketing-skill/skills/marketing-ops/scripts/campaign_tracker.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 marketing-skill/skills/marketing-ops/scripts/campaign_tracker.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "marketing-psychology",
      "path": "marketing-skill/skills/marketing-psychology",
      "description": "Use when applying persuasion, cognitive biases or behavioral science to a page, offer or campaign. Picks from 70+ named mental models with how to apply each ethically.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "mental-models-catalog.md"
      ]
    },
    {
      "name": "marketing-skills",
      "path": "marketing-skill/skills/marketing-skills",
      "description": "Use when looking for which of the 44 marketing skills fits a task. Lists them by pod and routes to one; does no marketing work itself.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": false,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "marketing-strategy-pmm",
      "path": "marketing-skill/skills/marketing-strategy-pmm",
      "description": "Use for product positioning, ICP, competitive battlecards or a go-to-market plan, before drafting. Applies April Dunford's positioning method and produces the positioning statement, battlecards and launch plan.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": true
      },
      "references": [
        "international-gtm.md",
        "launch-checklists.md",
        "messaging-templates.md",
        "positioning-frameworks.md"
      ]
    },
    {
      "name": "onboarding-cro",
      "path": "marketing-skill/skills/onboarding-cro",
      "description": "Use when activation, time-to-value or a first-run experience after signup needs work, before redesigning it. Finds the activation drop-off with activation_funnel_analyzer.py.",
      "tools": [
        {
          "script": "marketing-skill/skills/onboarding-cro/scripts/activation_funnel_analyzer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 marketing-skill/skills/onboarding-cro/scripts/activation_funnel_analyzer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": true
      },
      "references": []
    },
    {
      "name": "page-cro",
      "path": "marketing-skill/skills/page-cro",
      "description": "Use when a homepage, landing, pricing or feature page is not converting, before rewriting it. Audits it section by section with conversion_audit.py and ranks fixes by expected impact.",
      "tools": [
        {
          "script": "marketing-skill/skills/page-cro/scripts/conversion_audit.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 marketing-skill/skills/page-cro/scripts/conversion_audit.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": true,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "paid-ads",
      "path": "marketing-skill/skills/paid-ads",
      "description": "Use for paid campaign strategy on Google, Meta, LinkedIn or X: structure, targeting, bids, retargeting and budgets. Scores account health with ad_health_scorer.py and models ROAS with roas_calculator.py. Ad copy only: ad-creative.",
      "tools": [
        {
          "script": "marketing-skill/skills/paid-ads/scripts/ad_health_scorer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 marketing-skill/skills/paid-ads/scripts/ad_health_scorer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "marketing-skill/skills/paid-ads/scripts/roas_calculator.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 marketing-skill/skills/paid-ads/scripts/roas_calculator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "ad-copy-templates.md",
        "audience-targeting.md",
        "copy-frameworks.md",
        "platform-setup-checklists.md",
        "scoring-system.md"
      ]
    },
    {
      "name": "paywall-upgrade-cro",
      "path": "marketing-skill/skills/paywall-upgrade-cro",
      "description": "Use when designing or fixing an in-app paywall, upgrade modal, feature gate or trial-expiry screen. Applies upgrade-moment patterns for users who have already seen value. Public pricing page: page-cro.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": false,
        "close_out": true
      },
      "references": []
    },
    {
      "name": "popup-cro",
      "path": "marketing-skill/skills/popup-cro",
      "description": "Use when creating or fixing a popup, modal, exit-intent, slide-in or banner meant to convert. Sets trigger, frequency, offer and copy rules that avoid hurting the page.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "popup-cro-playbook.md"
      ]
    },
    {
      "name": "pricing-strategy",
      "path": "marketing-skill/skills/pricing-strategy",
      "description": "Use for SaaS pricing tiers, value metric, packaging, a pricing page or a price increase, before proposing numbers. Models revenue across tier options with pricing_modeler.py.",
      "tools": [
        {
          "script": "marketing-skill/skills/pricing-strategy/scripts/pricing_modeler.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 marketing-skill/skills/pricing-strategy/scripts/pricing_modeler.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "pricing-models.md",
        "pricing-page-playbook.md"
      ]
    },
    {
      "name": "programmatic-seo",
      "path": "marketing-skill/skills/programmatic-seo",
      "description": "Use when building many SEO pages from a template and data (location, integration, comparison or directory pages), before generating them. Designs URL patterns with url_pattern_generator.py and guards against thin-content penalties.",
      "tools": [
        {
          "script": "marketing-skill/skills/programmatic-seo/scripts/url_pattern_generator.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 marketing-skill/skills/programmatic-seo/scripts/url_pattern_generator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "prompt-engineer-toolkit",
      "path": "marketing-skill/skills/prompt-engineer-toolkit",
      "description": "Use when a marketing team's AI prompts need testing, versioning or governance, before shipping a prompt. A/B tests prompts against cases with prompt_tester.py and keeps diffed versions with prompt_versioner.py.",
      "tools": [
        {
          "script": "marketing-skill/skills/prompt-engineer-toolkit/scripts/prompt_tester.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 marketing-skill/skills/prompt-engineer-toolkit/scripts/prompt_tester.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "marketing-skill/skills/prompt-engineer-toolkit/scripts/prompt_versioner.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 marketing-skill/skills/prompt-engineer-toolkit/scripts/prompt_versioner.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "evaluation-rubric.md",
        "prompt-templates.md",
        "technique-guide.md"
      ]
    },
    {
      "name": "referral-program",
      "path": "marketing-skill/skills/referral-program",
      "description": "Use when designing or fixing a referral, affiliate or ambassador program, before setting rewards. Models payout and ROI with referral_roi_calculator.py and designs the mechanics end to end.",
      "tools": [
        {
          "script": "marketing-skill/skills/referral-program/scripts/referral_roi_calculator.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 marketing-skill/skills/referral-program/scripts/referral_roi_calculator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "measurement-framework.md",
        "program-mechanics.md"
      ]
    },
    {
      "name": "schema-markup",
      "path": "marketing-skill/skills/schema-markup",
      "description": "Use for any JSON-LD, schema.org, rich-result or structured-data request, before writing markup. Validates the markup with schema_validator.py against Google's required properties, which catches errors a hand-written block misses.",
      "tools": [
        {
          "script": "marketing-skill/skills/schema-markup/scripts/schema_validator.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 marketing-skill/skills/schema-markup/scripts/schema_validator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "implementation-patterns.md",
        "schema-types-guide.md"
      ]
    },
    {
      "name": "seo-audit",
      "path": "marketing-skill/skills/seo-audit",
      "description": "Use when a site is not ranking or needs an SEO audit (technical, on-page, meta tags), before giving advice. Scans pages with seo_checker.py and scores site health with seo_health_scorer.py.",
      "tools": [
        {
          "script": "marketing-skill/skills/seo-audit/scripts/seo_checker.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 marketing-skill/skills/seo-audit/scripts/seo_checker.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "marketing-skill/skills/seo-audit/scripts/seo_health_scorer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 marketing-skill/skills/seo-audit/scripts/seo_health_scorer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "cwv-thresholds.md",
        "eeat-framework.md",
        "schema-types.md",
        "seo-audit-reference.md"
      ]
    },
    {
      "name": "signup-flow-cro",
      "path": "marketing-skill/skills/signup-flow-cro",
      "description": "Use when signup, registration or trial-start conversion is low or a signup flow is being designed. Finds the drop-off step with funnel_drop_analyzer.py and removes friction field by field.",
      "tools": [
        {
          "script": "marketing-skill/skills/signup-flow-cro/scripts/funnel_drop_analyzer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 marketing-skill/skills/signup-flow-cro/scripts/funnel_drop_analyzer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": true
      },
      "references": [
        "signup-cro-playbook.md"
      ]
    },
    {
      "name": "site-architecture",
      "path": "marketing-skill/skills/site-architecture",
      "description": "Use for URL structure, navigation, internal linking, hub pages or orphan pages, or when SEO problems are structural. Analyzes the sitemap and link graph with sitemap_analyzer.py before proposing a structure.",
      "tools": [
        {
          "script": "marketing-skill/skills/site-architecture/scripts/sitemap_analyzer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 marketing-skill/skills/site-architecture/scripts/sitemap_analyzer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "internal-linking-playbook.md",
        "url-design-guide.md"
      ]
    },
    {
      "name": "social-content",
      "path": "marketing-skill/skills/social-content",
      "description": "Use for any LinkedIn post, X thread, Instagram, TikTok or Facebook post to write, before drafting. Applies each platform's hook, length and format rules and repurposes one idea across platforms.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "platforms.md",
        "post-templates.md",
        "reverse-engineering.md"
      ]
    },
    {
      "name": "social-media-analyzer",
      "path": "marketing-skill/skills/social-media-analyzer",
      "description": "Use for any social performance question (engagement rate, campaign ROI, which platform works best), before answering. Calculates the metrics and benchmarks them with calculate_metrics.py and analyze_performance.py.",
      "tools": [
        {
          "script": "marketing-skill/skills/social-media-analyzer/scripts/analyze_performance.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 marketing-skill/skills/social-media-analyzer/scripts/analyze_performance.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "marketing-skill/skills/social-media-analyzer/scripts/calculate_metrics.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 marketing-skill/skills/social-media-analyzer/scripts/calculate_metrics.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "platform-benchmarks.md"
      ]
    },
    {
      "name": "social-media-manager",
      "path": "marketing-skill/skills/social-media-manager",
      "description": "Use for social media strategy, a content calendar, community management or follower growth across platforms. Generates the calendar with social_calendar_generator.py. Single posts: social-content.",
      "tools": [
        {
          "script": "marketing-skill/skills/social-media-manager/scripts/social_calendar_generator.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 marketing-skill/skills/social-media-manager/scripts/social_calendar_generator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "webinar-marketing",
      "path": "marketing-skill/skills/webinar-marketing",
      "description": "Use when planning, promoting or fixing a webinar or virtual event (registrations, show-up, follow-up, conversion). Scores each funnel stage with webinar_funnel_scorer.py to find where it leaks.",
      "tools": [
        {
          "script": "marketing-skill/skills/webinar-marketing/scripts/webinar_funnel_scorer.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 marketing-skill/skills/webinar-marketing/scripts/webinar_funnel_scorer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 marketing-skill/skills/webinar-marketing/scripts/webinar_funnel_scorer.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": true
      },
      "references": [
        "benchmarks.md",
        "promotion-playbook.md",
        "webinar-formats.md"
      ]
    },
    {
      "name": "x-twitter-growth",
      "path": "marketing-skill/skills/x-twitter-growth",
      "description": "Use for growing on X/Twitter: tweets, threads, profile audit, competitors or posting plan. Audits the profile with profile_auditor.py, drafts with tweet_composer.py and plans posts with content_planner.py.",
      "tools": [
        {
          "script": "marketing-skill/skills/x-twitter-growth/scripts/competitor_analyzer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 marketing-skill/skills/x-twitter-growth/scripts/competitor_analyzer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "marketing-skill/skills/x-twitter-growth/scripts/content_planner.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 marketing-skill/skills/x-twitter-growth/scripts/content_planner.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "marketing-skill/skills/x-twitter-growth/scripts/growth_tracker.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 marketing-skill/skills/x-twitter-growth/scripts/growth_tracker.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "marketing-skill/skills/x-twitter-growth/scripts/profile_auditor.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 marketing-skill/skills/x-twitter-growth/scripts/profile_auditor.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "marketing-skill/skills/x-twitter-growth/scripts/tweet_composer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 marketing-skill/skills/x-twitter-growth/scripts/tweet_composer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "algorithm-signals.md"
      ]
    },
    {
      "name": "youtube-full",
      "path": "marketing-skill/skills/youtube-full",
      "description": "Use for any YouTube URL, video ID or @handle, or a request for transcripts, video search, channel, playlist or new-upload monitoring. Fetches them with yt-dlp, youtube-transcript-api and public RSS feeds, with no API key; no video or audio downloads.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": true,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "video-content-strategist",
      "path": "marketing-skill/video-content-strategist/skills/video-content-strategist",
      "description": "Use for video strategy, scripts, YouTube SEO, short-form pipelines (Reels, TikTok, Shorts) or turning long content into video, before scripting. Sets hooks, structure and repurposing per platform.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": true,
        "close_out": false
      },
      "references": []
    }
  ]
}
```

## assets/harnesses/marketing.json (inlined)

```json
{
  "schema": "agent-harness/manifest.v1",
  "domain": "marketing",
  "skill_count": 7,
  "loop_defaults": {
    "max_attempts_per_task": 3,
    "max_loop_iterations": 12,
    "escalate_on": [
      "attempts_exhausted",
      "no_verification_available",
      "destructive_or_irreversible_action",
      "goal_drift_detected"
    ]
  },
  "skills": [
    {
      "name": "landing",
      "path": "marketing/landing/skills/landing",
      "description": "Use when asked for a premium single-file HTML landing page with 3D CSS, GSAP scroll effects and parallax. Locks positioning in a short intake, validates the palette with brand_palette_validator.py and the output with html_validator.py.",
      "tools": [
        {
          "script": "marketing/landing/skills/landing/scripts/brand_palette_validator.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 marketing/landing/skills/landing/scripts/brand_palette_validator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 marketing/landing/skills/landing/scripts/brand_palette_validator.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "marketing/landing/skills/landing/scripts/html_validator.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 marketing/landing/skills/landing/scripts/html_validator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 marketing/landing/skills/landing/scripts/html_validator.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "marketing/landing/skills/landing/scripts/kebab_slug_generator.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 marketing/landing/skills/landing/scripts/kebab_slug_generator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 marketing/landing/skills/landing/scripts/kebab_slug_generator.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": true,
        "verification": false,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "brand_system_design.md",
        "gsap_animation_patterns.md",
        "single_file_html_discipline.md"
      ]
    },
    {
      "name": "linkedin-analytics",
      "path": "marketing/linkedin/skills/linkedin-analytics",
      "description": "Use when someone asks why their LinkedIn reach dropped, which posts worked, whether a pattern is real or how to test one. Analyzes posts with post_performance_analyzer.py, mines patterns with pattern_miner.py and plans tests with experiment_planner.py.",
      "tools": [
        {
          "script": "marketing/linkedin/skills/linkedin-analytics/scripts/experiment_planner.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 marketing/linkedin/skills/linkedin-analytics/scripts/experiment_planner.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 marketing/linkedin/skills/linkedin-analytics/scripts/experiment_planner.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "marketing/linkedin/skills/linkedin-analytics/scripts/pattern_miner.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 marketing/linkedin/skills/linkedin-analytics/scripts/pattern_miner.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 marketing/linkedin/skills/linkedin-analytics/scripts/pattern_miner.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "marketing/linkedin/skills/linkedin-analytics/scripts/post_performance_analyzer.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 marketing/linkedin/skills/linkedin-analytics/scripts/post_performance_analyzer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 marketing/linkedin/skills/linkedin-analytics/scripts/post_performance_analyzer.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": true,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "evidence_thresholds.md",
        "linkedin_metrics_canon.md"
      ]
    },
    {
      "name": "linkedin-content",
      "path": "marketing/linkedin/skills/linkedin-content",
      "description": "Use when writing, editing or reviewing a LinkedIn post (story, how-to, carousel, video script, poll) or repurposing content into posts. Picks the format with format_picker.py and lints with post_linter.py.",
      "tools": [
        {
          "script": "marketing/linkedin/skills/linkedin-content/scripts/format_picker.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 marketing/linkedin/skills/linkedin-content/scripts/format_picker.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 marketing/linkedin/skills/linkedin-content/scripts/format_picker.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "marketing/linkedin/skills/linkedin-content/scripts/post_linter.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 marketing/linkedin/skills/linkedin-content/scripts/post_linter.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 marketing/linkedin/skills/linkedin-content/scripts/post_linter.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "marketing/linkedin/skills/linkedin-content/scripts/repurpose_splitter.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 marketing/linkedin/skills/linkedin-content/scripts/repurpose_splitter.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 marketing/linkedin/skills/linkedin-content/scripts/repurpose_splitter.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": true,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "accessibility_and_inclusion.md",
        "hook_and_fold_mechanics.md",
        "post_formats_canon.md",
        "repurposing_discipline.md"
      ]
    },
    {
      "name": "linkedin-engagement",
      "path": "marketing/linkedin/skills/linkedin-engagement",
      "description": "Use for LinkedIn comments, connection notes, DMs or outreach plans, or checking outreach volume is safe. Plans targets with comment_target_planner.py, drafts notes with outreach_message_builder.py and checks limits with outreach_volume_guard.py.",
      "tools": [
        {
          "script": "marketing/linkedin/skills/linkedin-engagement/scripts/comment_target_planner.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 marketing/linkedin/skills/linkedin-engagement/scripts/comment_target_planner.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 marketing/linkedin/skills/linkedin-engagement/scripts/comment_target_planner.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "marketing/linkedin/skills/linkedin-engagement/scripts/outreach_message_builder.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 marketing/linkedin/skills/linkedin-engagement/scripts/outreach_message_builder.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 marketing/linkedin/skills/linkedin-engagement/scripts/outreach_message_builder.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "marketing/linkedin/skills/linkedin-engagement/scripts/outreach_volume_guard.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 marketing/linkedin/skills/linkedin-engagement/scripts/outreach_volume_guard.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 marketing/linkedin/skills/linkedin-engagement/scripts/outreach_volume_guard.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": true,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "comment_strategy.md",
        "outreach_ethics_and_benchmarks.md"
      ]
    },
    {
      "name": "linkedin-profile",
      "path": "marketing/linkedin/skills/linkedin-profile",
      "description": "Use when auditing or rewriting a LinkedIn profile (headline, About, experience, Featured). Scores the headline with headline_scorer.py, audits completeness with profile_completeness_auditor.py and drafts About with about_section_builder.py.",
      "tools": [
        {
          "script": "marketing/linkedin/skills/linkedin-profile/scripts/about_section_builder.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 marketing/linkedin/skills/linkedin-profile/scripts/about_section_builder.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 marketing/linkedin/skills/linkedin-profile/scripts/about_section_builder.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "marketing/linkedin/skills/linkedin-profile/scripts/headline_scorer.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 marketing/linkedin/skills/linkedin-profile/scripts/headline_scorer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 marketing/linkedin/skills/linkedin-profile/scripts/headline_scorer.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "marketing/linkedin/skills/linkedin-profile/scripts/profile_completeness_auditor.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 marketing/linkedin/skills/linkedin-profile/scripts/profile_completeness_auditor.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 marketing/linkedin/skills/linkedin-profile/scripts/profile_completeness_auditor.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": true,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "headline_and_positioning.md",
        "profile_architecture.md"
      ]
    },
    {
      "name": "linkedin-skills",
      "path": "marketing/linkedin/skills/linkedin-skills",
      "description": "Use for any organic LinkedIn growth request (strategy, profile, posts, cadence, outreach, analytics). Checks it against LinkedIn's rules with linkedin_policy_gate.py and routes with linkedin_goal_router.py. No automation or scraping.",
      "tools": [
        {
          "script": "marketing/linkedin/skills/linkedin-skills/scripts/linkedin_goal_router.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 marketing/linkedin/skills/linkedin-skills/scripts/linkedin_goal_router.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 marketing/linkedin/skills/linkedin-skills/scripts/linkedin_goal_router.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "marketing/linkedin/skills/linkedin-skills/scripts/linkedin_policy_gate.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 marketing/linkedin/skills/linkedin-skills/scripts/linkedin_policy_gate.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 marketing/linkedin/skills/linkedin-skills/scripts/linkedin_policy_gate.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": true,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "linkedin_platform_canon.md",
        "policy_and_account_safety.md"
      ]
    },
    {
      "name": "linkedin-strategy",
      "path": "marketing/linkedin/skills/linkedin-strategy",
      "description": "Use when someone needs a LinkedIn plan rather than a post: content pillars, positioning, a sustainable cadence or a newsletter decision. Runs positioning_brief.py, cadence_planner.py and newsletter_planner.py.",
      "tools": [
        {
          "script": "marketing/linkedin/skills/linkedin-strategy/scripts/cadence_planner.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 marketing/linkedin/skills/linkedin-strategy/scripts/cadence_planner.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 marketing/linkedin/skills/linkedin-strategy/scripts/cadence_planner.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "marketing/linkedin/skills/linkedin-strategy/scripts/newsletter_planner.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 marketing/linkedin/skills/linkedin-strategy/scripts/newsletter_planner.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 marketing/linkedin/skills/linkedin-strategy/scripts/newsletter_planner.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "marketing/linkedin/skills/linkedin-strategy/scripts/positioning_brief.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 marketing/linkedin/skills/linkedin-strategy/scripts/positioning_brief.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 marketing/linkedin/skills/linkedin-strategy/scripts/positioning_brief.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": true,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "cadence_and_consistency.md",
        "newsletter_playbook.md",
        "objective_to_pillars.md"
      ]
    }
  ]
}
```

## assets/harnesses/product-team.json (inlined)

```json
{
  "schema": "agent-harness/manifest.v1",
  "domain": "product-team",
  "skill_count": 17,
  "loop_defaults": {
    "max_attempts_per_task": 3,
    "max_loop_iterations": 12,
    "escalate_on": [
      "attempts_exhausted",
      "no_verification_available",
      "destructive_or_irreversible_action",
      "goal_drift_detected"
    ]
  },
  "skills": [
    {
      "name": "agile-product-owner",
      "path": "product-team/agile-product-owner/skills/agile-product-owner",
      "description": "Use for backlog work: writing user stories and acceptance criteria, splitting epics, estimating or prioritizing for a sprint. Generates stories with user_story_generator.py.",
      "tools": [
        {
          "script": "product-team/agile-product-owner/skills/agile-product-owner/scripts/user_story_generator.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 product-team/agile-product-owner/skills/agile-product-owner/scripts/user_story_generator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 product-team/agile-product-owner/skills/agile-product-owner/scripts/user_story_generator.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "sprint-planning-guide.md",
        "user-story-templates.md"
      ]
    },
    {
      "name": "apple-hig-expert",
      "path": "product-team/apple-hig-expert/skills/apple-hig-expert",
      "description": "Use when designing or reviewing iOS, macOS, watchOS or visionOS UI against Apple's Human Interface Guidelines, including Liquid Glass, contrast and tap targets. Checks it with hig_checker.py.",
      "tools": [
        {
          "script": "product-team/apple-hig-expert/skills/apple-hig-expert/scripts/hig_checker.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 product-team/apple-hig-expert/skills/apple-hig-expert/scripts/hig_checker.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "accessibility.md",
        "platform-specifics.md",
        "visual-design.md"
      ]
    },
    {
      "name": "code-to-prd",
      "path": "product-team/code-to-prd/skills/code-to-prd",
      "description": "Use when asked to write a PRD or product spec from an existing codebase (reverse-engineer requirements, document pages, fields, routes and endpoints). Maps the code with codebase_analyzer.py and scaffolds the PRD with prd_scaffolder.py.",
      "tools": [
        {
          "script": "product-team/code-to-prd/skills/code-to-prd/scripts/codebase_analyzer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 product-team/code-to-prd/skills/code-to-prd/scripts/codebase_analyzer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "product-team/code-to-prd/skills/code-to-prd/scripts/prd_scaffolder.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 product-team/code-to-prd/skills/code-to-prd/scripts/prd_scaffolder.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "framework-patterns.md",
        "prd-quality-checklist.md"
      ]
    },
    {
      "name": "research-summarizer",
      "path": "product-team/research-summarizer/skills/research-summarizer",
      "description": "Use when summarizing a research paper, article or report, comparing several sources or extracting citations into a brief. Formats with format_summary.py and pulls citations with extract_citations.py.",
      "tools": [
        {
          "script": "product-team/research-summarizer/skills/research-summarizer/scripts/extract_citations.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 product-team/research-summarizer/skills/research-summarizer/scripts/extract_citations.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "product-team/research-summarizer/skills/research-summarizer/scripts/format_summary.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 product-team/research-summarizer/skills/research-summarizer/scripts/format_summary.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "citation-formats.md",
        "summary-templates.md"
      ]
    },
    {
      "name": "competitive-teardown",
      "path": "product-team/skills/competitive-teardown",
      "description": "Use for a deep competitor teardown (pricing, reviews, hiring, SEO, UX) or a response to a competitor's move. Scores products across 12 dimensions with competitive_matrix_builder.py and produces SWOT and positioning maps.",
      "tools": [
        {
          "script": "product-team/skills/competitive-teardown/scripts/competitive_matrix_builder.py",
          "wired": false,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 product-team/skills/competitive-teardown/scripts/competitive_matrix_builder.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "analysis-templates.md",
        "competitive-analysis-frameworks.md",
        "data-collection-guide.md",
        "scoring-rubric.md"
      ]
    },
    {
      "name": "experiment-designer",
      "path": "product-team/skills/experiment-designer",
      "description": "Use when planning product experiments, writing testable hypotheses, estimating sample size, prioritizing tests, or interpreting A/B outcomes with practical statistical rigor.",
      "tools": [
        {
          "script": "product-team/skills/experiment-designer/scripts/sample_size_calculator.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 product-team/skills/experiment-designer/scripts/sample_size_calculator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "experiment-playbook.md",
        "statistics-reference.md"
      ]
    },
    {
      "name": "landing-page-generator",
      "path": "product-team/skills/landing-page-generator",
      "description": "Use when asked for a landing, marketing or campaign page as a Next.js TSX component with Tailwind. Scaffolds it with landing_page_scaffolder.py using PAS, AIDA or BAB copy, SEO meta and Core Web Vitals targets.",
      "tools": [
        {
          "script": "product-team/skills/landing-page-generator/scripts/landing_page_scaffolder.py",
          "wired": false,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 product-team/skills/landing-page-generator/scripts/landing_page_scaffolder.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "conversion-patterns.md",
        "copy-frameworks.md",
        "landing-page-patterns.md",
        "seo-checklist.md"
      ]
    },
    {
      "name": "product-analytics",
      "path": "product-team/skills/product-analytics",
      "description": "Use when defining product KPIs, building metric dashboards, running cohort or retention analysis, or interpreting feature adoption trends across product stages.",
      "tools": [
        {
          "script": "product-team/skills/product-analytics/scripts/metrics_calculator.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 product-team/skills/product-analytics/scripts/metrics_calculator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "dashboard-templates.md",
        "metrics-frameworks.md"
      ]
    },
    {
      "name": "product-discovery",
      "path": "product-team/skills/product-discovery",
      "description": "Use when validating product opportunities, mapping assumptions, planning discovery sprints, or testing problem-solution fit before committing delivery resources.",
      "tools": [
        {
          "script": "product-team/skills/product-discovery/scripts/assumption_mapper.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 product-team/skills/product-discovery/scripts/assumption_mapper.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "discovery-frameworks.md"
      ]
    },
    {
      "name": "product-manager-toolkit",
      "path": "product-team/skills/product-manager-toolkit",
      "description": "Use for PM tasks: RICE prioritization, customer interview synthesis, PRDs or go-to-market. Scores features with rice_prioritizer.py and analyzes interviews with customer_interview_analyzer.py.",
      "tools": [
        {
          "script": "product-team/skills/product-manager-toolkit/scripts/customer_interview_analyzer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 product-team/skills/product-manager-toolkit/scripts/customer_interview_analyzer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "product-team/skills/product-manager-toolkit/scripts/rice_prioritizer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 product-team/skills/product-manager-toolkit/scripts/rice_prioritizer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "frameworks.md",
        "input-output-examples.md",
        "prd_templates.md"
      ]
    },
    {
      "name": "product-skills",
      "path": "product-team/skills/product-skills",
      "description": "Use when a product request needs routing across the product-team skills (prioritization, OKRs, UX research, experiments, discovery, roadmaps), or to run the continuous discovery loop. Routes with product_goal_router.py and gates with discovery_cadence_tracker.py and ost_linter.py.",
      "tools": [
        {
          "script": "product-team/skills/product-skills/scripts/discovery_cadence_tracker.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 product-team/skills/product-skills/scripts/discovery_cadence_tracker.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 product-team/skills/product-skills/scripts/discovery_cadence_tracker.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "product-team/skills/product-skills/scripts/ost_linter.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 product-team/skills/product-skills/scripts/ost_linter.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 product-team/skills/product-skills/scripts/ost_linter.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "product-team/skills/product-skills/scripts/product_goal_router.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 product-team/skills/product-skills/scripts/product_goal_router.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 product-team/skills/product-skills/scripts/product_goal_router.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": true,
        "verification": true,
        "loop_discipline": true,
        "close_out": true
      },
      "references": [
        "ai_product_evals.md",
        "continuous_discovery_canon.md",
        "product_operating_model.md"
      ]
    },
    {
      "name": "product-strategist",
      "path": "product-team/skills/product-strategist",
      "description": "Use for Head of Product work: quarterly OKRs, product vision, roadmap, team structure or aligning product strategy across teams. Cascades OKRs from company to team with okr_cascade_generator.py.",
      "tools": [
        {
          "script": "product-team/skills/product-strategist/scripts/okr_cascade_generator.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 product-team/skills/product-strategist/scripts/okr_cascade_generator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "examples",
        "okr_framework.md",
        "strategy_types.md"
      ]
    },
    {
      "name": "roadmap-communicator",
      "path": "product-team/skills/roadmap-communicator",
      "description": "Use when preparing roadmap narratives, release notes, changelogs, or stakeholder updates tailored for executives, engineering teams, and customers.",
      "tools": [
        {
          "script": "product-team/skills/roadmap-communicator/scripts/changelog_generator.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 product-team/skills/roadmap-communicator/scripts/changelog_generator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "communication-templates.md",
        "roadmap-templates.md"
      ]
    },
    {
      "name": "saas-scaffolder",
      "path": "product-team/skills/saas-scaffolder",
      "description": "Use when starting a new SaaS app with auth, database, Stripe billing and a dashboard (Next.js App Router, TypeScript, Tailwind, shadcn/ui, Drizzle). Bootstraps it with project_bootstrapper.py.",
      "tools": [
        {
          "script": "product-team/skills/saas-scaffolder/scripts/project_bootstrapper.py",
          "wired": false,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 product-team/skills/saas-scaffolder/scripts/project_bootstrapper.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "architecture-patterns.md",
        "auth-billing-guide.md",
        "saas-architecture-patterns.md",
        "tech-stack-comparison.md"
      ]
    },
    {
      "name": "spec-to-repo",
      "path": "product-team/skills/spec-to-repo",
      "description": "Use when the user says 'build me an app', 'create a project from this spec', 'scaffold a new repo', 'generate a starter', 'turn this idea into code', 'bootstrap a project', 'I have requirements and need a codebase', or provides a natural-language project specification and expects a complete, runnable repository. Stack-agnostic: Next.js, FastAPI, Rails, Go, Rust, Flutter, and more.",
      "tools": [
        {
          "script": "product-team/skills/spec-to-repo/scripts/validate_project.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 product-team/skills/spec-to-repo/scripts/validate_project.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "spec-parsing-guide.md",
        "stack-templates.md"
      ]
    },
    {
      "name": "ui-design-system",
      "path": "product-team/skills/ui-design-system",
      "description": "Use when building a design system: tokens, component docs, responsive scales or developer handoff. Generates tokens with design_token_generator.py.",
      "tools": [
        {
          "script": "product-team/skills/ui-design-system/scripts/design_token_generator.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 product-team/skills/ui-design-system/scripts/design_token_generator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": true
      },
      "references": [
        "component-architecture.md",
        "developer-handoff.md",
        "responsive-calculations.md",
        "token-generation.md"
      ]
    },
    {
      "name": "ux-researcher-designer",
      "path": "product-team/skills/ux-researcher-designer",
      "description": "Use for UX research: personas from data, journey maps, usability test plans or research synthesis. Generates personas with persona_generator.py.",
      "tools": [
        {
          "script": "product-team/skills/ux-researcher-designer/scripts/persona_generator.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 product-team/skills/ux-researcher-designer/scripts/persona_generator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 product-team/skills/ux-researcher-designer/scripts/persona_generator.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": true
      },
      "references": [
        "example-personas.md",
        "journey-mapping-guide.md",
        "persona-methodology.md",
        "usability-testing-frameworks.md"
      ]
    }
  ]
}
```

## assets/harnesses/productivity.json (inlined)

```json
{
  "schema": "agent-harness/manifest.v1",
  "domain": "productivity",
  "skill_count": 12,
  "loop_defaults": {
    "max_attempts_per_task": 3,
    "max_loop_iterations": 12,
    "escalate_on": [
      "attempts_exhausted",
      "no_verification_available",
      "destructive_or_irreversible_action",
      "goal_drift_detected"
    ]
  },
  "skills": [
    {
      "name": "andreessen",
      "path": "productivity/andreessen/skills/andreessen",
      "description": "Use when the user wants a blunt market-first verdict on an idea, venture or career bet ('is there a market', 'are we at PMF', 'pmarca mode'), or a 3x5-card daily plan. Scores with market_first_evaluator.py and pmf_signal_scorer.py; leads with the strongest counterargument.",
      "tools": [
        {
          "script": "productivity/andreessen/skills/andreessen/scripts/anti_todo_card.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 productivity/andreessen/skills/andreessen/scripts/anti_todo_card.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 productivity/andreessen/skills/andreessen/scripts/anti_todo_card.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "productivity/andreessen/skills/andreessen/scripts/market_first_evaluator.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 productivity/andreessen/skills/andreessen/scripts/market_first_evaluator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 productivity/andreessen/skills/andreessen/scripts/market_first_evaluator.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "productivity/andreessen/skills/andreessen/scripts/pmf_signal_scorer.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 productivity/andreessen/skills/andreessen/scripts/pmf_signal_scorer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 productivity/andreessen/skills/andreessen/scripts/pmf_signal_scorer.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": true,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "market_first_canon.md",
        "operating_prompt.md",
        "personal_productivity_system.md",
        "pmf_and_build_canon.md"
      ]
    },
    {
      "name": "capture",
      "path": "productivity/capture/skills/capture",
      "description": "Use whenever the user unloads a messy brain dump of ideas, tasks and plans ('capture this', 'brain dump', a long unstructured paste) and wants it organized. Sorts it with dump_classifier.py into projects, tasks and connections with nothing lost.",
      "tools": [
        {
          "script": "productivity/capture/skills/capture/scripts/complexity_estimator.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 productivity/capture/skills/capture/scripts/complexity_estimator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 productivity/capture/skills/capture/scripts/complexity_estimator.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "productivity/capture/skills/capture/scripts/dump_classifier.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 productivity/capture/skills/capture/scripts/dump_classifier.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 productivity/capture/skills/capture/scripts/dump_classifier.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "productivity/capture/skills/capture/scripts/workspace_inventory.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 productivity/capture/skills/capture/scripts/workspace_inventory.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 productivity/capture/skills/capture/scripts/workspace_inventory.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": true,
        "verification": false,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "complexity_matching.md",
        "voice_preservation.md",
        "workspace_detection.md"
      ]
    },
    {
      "name": "deep-work",
      "path": "productivity/deep-work/skills/deep-work",
      "description": "Use when someone wants to plan a deep work day, time-block their calendar or task list, budget or cut shallow work, protect focus hours, track deep-work sessions and streaks, run an end-of-day shutdown ritual, or says \"/deep-work\" or \"/time-block\". Classifies tasks deep vs shallow, builds an energy-first time-blocked schedule that refuses deep demand past the 4-hour ceiling, batches shallow work into at most two windows, and logs focus sessions against a weekly target.",
      "tools": [
        {
          "script": "productivity/deep-work/skills/deep-work/scripts/focus_session_logger.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 productivity/deep-work/skills/deep-work/scripts/focus_session_logger.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 productivity/deep-work/skills/deep-work/scripts/focus_session_logger.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "productivity/deep-work/skills/deep-work/scripts/shallow_work_auditor.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 productivity/deep-work/skills/deep-work/scripts/shallow_work_auditor.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 productivity/deep-work/skills/deep-work/scripts/shallow_work_auditor.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "productivity/deep-work/skills/deep-work/scripts/time_block_planner.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 productivity/deep-work/skills/deep-work/scripts/time_block_planner.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 productivity/deep-work/skills/deep-work/scripts/time_block_planner.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": true,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "deep_work_canon.md",
        "shallow_work_budget.md",
        "time_blocking_method.md"
      ]
    },
    {
      "name": "inbox-setup",
      "path": "productivity/email/skills/inbox-setup",
      "description": "Use when setting up email triage for the first time, before inbox-triage, or when priorities change. Interviews the user one question at a time and writes the knowledge base inbox-triage reads, validated with kb_validator.py.",
      "tools": [
        {
          "script": "productivity/email/skills/inbox-setup/scripts/kb_validator.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 productivity/email/skills/inbox-setup/scripts/kb_validator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 productivity/email/skills/inbox-setup/scripts/kb_validator.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "productivity/email/skills/inbox-setup/scripts/section_progress_tracker.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 productivity/email/skills/inbox-setup/scripts/section_progress_tracker.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "productivity/email/skills/inbox-setup/scripts/voice_sample_analyzer.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 productivity/email/skills/inbox-setup/scripts/voice_sample_analyzer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 productivity/email/skills/inbox-setup/scripts/voice_sample_analyzer.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": true,
        "verification": false,
        "loop_discipline": true,
        "close_out": true
      },
      "references": [
        "grill_me_section_walk.md",
        "kb_file_contract.md",
        "voice_calibration.md"
      ]
    },
    {
      "name": "inbox-triage",
      "path": "productivity/email/skills/inbox-triage",
      "description": "Use when the user wants their inbox processed ('triage my inbox', 'check my email'). Classifies recent mail with the inbox-setup knowledge base, drafts replies it never sends (checked by draft_safety_validator.py) and reports.",
      "tools": [
        {
          "script": "productivity/email/skills/inbox-triage/scripts/draft_safety_validator.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 productivity/email/skills/inbox-triage/scripts/draft_safety_validator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 productivity/email/skills/inbox-triage/scripts/draft_safety_validator.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "productivity/email/skills/inbox-triage/scripts/kb_reader.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 productivity/email/skills/inbox-triage/scripts/kb_reader.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 productivity/email/skills/inbox-triage/scripts/kb_reader.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "productivity/email/skills/inbox-triage/scripts/search_window_calculator.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 productivity/email/skills/inbox-triage/scripts/search_window_calculator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": true,
        "verification": false,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "drafts_only_safety.md",
        "kb_file_contract.md",
        "triage_decision_framework.md"
      ]
    },
    {
      "name": "fable-goal",
      "path": "productivity/fable-goal/skills/fable-goal",
      "description": "Use when the user wants a /goal prompt rather than the build itself ('/fable-goal', 'turn this into a goal prompt', 'write the prompt that builds X'). Turns their ramble into one copy-paste prompt checked by goal_prompt_self_check.py.",
      "tools": [
        {
          "script": "productivity/fable-goal/skills/fable-goal/scripts/goal_prompt_self_check.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 productivity/fable-goal/skills/fable-goal/scripts/goal_prompt_self_check.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 productivity/fable-goal/skills/fable-goal/scripts/goal_prompt_self_check.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": true
      },
      "references": [
        "goal_prompt_patterns.md"
      ]
    },
    {
      "name": "session-handoff",
      "path": "productivity/handoff/skills/session-handoff",
      "description": "Write a handoff document so a fresh session or another agent can pick up exactly where this one left off: goal, current state, decisions, next steps and the skills to load, referencing existing files instead of copying them, with secrets redacted before saving. Use whenever the user is ending a session, switching machines, running low on context, or asks for a handoff, a handoff doc, a 'pick up where we left off' summary, or to compact the conversation for next time. Saves to a location the user picks on first run (OS temp, home folder or per-project .handoff/) and can auto-load the latest \u2026",
      "tools": [
        {
          "script": "productivity/handoff/skills/session-handoff/scripts/cleanup.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 productivity/handoff/skills/session-handoff/scripts/cleanup.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 productivity/handoff/skills/session-handoff/scripts/cleanup.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "productivity/handoff/skills/session-handoff/scripts/config_loader.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 productivity/handoff/skills/session-handoff/scripts/config_loader.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 productivity/handoff/skills/session-handoff/scripts/config_loader.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "productivity/handoff/skills/session-handoff/scripts/handoff_self_check.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 productivity/handoff/skills/session-handoff/scripts/handoff_self_check.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 productivity/handoff/skills/session-handoff/scripts/handoff_self_check.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "productivity/handoff/skills/session-handoff/scripts/handoff_template_generator.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 productivity/handoff/skills/session-handoff/scripts/handoff_template_generator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 productivity/handoff/skills/session-handoff/scripts/handoff_template_generator.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "productivity/handoff/skills/session-handoff/scripts/redaction_linter.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 productivity/handoff/skills/session-handoff/scripts/redaction_linter.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 productivity/handoff/skills/session-handoff/scripts/redaction_linter.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "productivity/handoff/skills/session-handoff/scripts/setup.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 productivity/handoff/skills/session-handoff/scripts/setup.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 productivity/handoff/skills/session-handoff/scripts/setup.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "productivity/handoff/skills/session-handoff/scripts/skill_recommender.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 productivity/handoff/skills/session-handoff/scripts/skill_recommender.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 productivity/handoff/skills/session-handoff/scripts/skill_recommender.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": true,
        "verification": true,
        "loop_discipline": false,
        "close_out": true
      },
      "references": [
        "configuration.md",
        "deduplication_discipline.md",
        "handoff_prompt.md",
        "handoff_structure.md",
        "redaction_checklist.md"
      ]
    },
    {
      "name": "meetings",
      "path": "productivity/meetings/skills/meetings",
      "description": "Use when someone wants to decide whether a meeting is worth calling, price a meeting in dollars, build a timeboxed agenda with desired outcomes, or turn messy meeting notes into owned action items \u2014 or says \"should this be a meeting\", \"/cs-meeting-prep\", or \"/cs-meeting-actions\". Runs a cost gate (ASYNC / NOT-READY / MEET), builds a decision-first agenda, and extracts an owner + due-date checklist that flags every orphan.",
      "tools": [
        {
          "script": "productivity/meetings/skills/meetings/scripts/action_item_extractor.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 productivity/meetings/skills/meetings/scripts/action_item_extractor.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 productivity/meetings/skills/meetings/scripts/action_item_extractor.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "productivity/meetings/skills/meetings/scripts/agenda_builder.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 productivity/meetings/skills/meetings/scripts/agenda_builder.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 productivity/meetings/skills/meetings/scripts/agenda_builder.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "productivity/meetings/skills/meetings/scripts/meeting_cost_calculator.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 productivity/meetings/skills/meetings/scripts/meeting_cost_calculator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 productivity/meetings/skills/meetings/scripts/meeting_cost_calculator.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": true,
        "verification": true,
        "loop_discipline": true,
        "close_out": true
      },
      "references": [
        "action_item_discipline.md",
        "agenda_discipline.md",
        "meeting_cost_canon.md"
      ]
    },
    {
      "name": "reflect",
      "path": "productivity/reflect/skills/reflect",
      "description": "Use when the user says 'step back', 'zoom out', 'are we on track' or 'sanity check this', or work has gone deep into details without a check on direction. Reassesses direction, assumptions and bias across five dimensions.",
      "tools": [
        {
          "script": "productivity/reflect/skills/reflect/scripts/bias_pattern_detector.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 productivity/reflect/skills/reflect/scripts/bias_pattern_detector.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 productivity/reflect/skills/reflect/scripts/bias_pattern_detector.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "productivity/reflect/skills/reflect/scripts/conversation_depth_analyzer.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 productivity/reflect/skills/reflect/scripts/conversation_depth_analyzer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 productivity/reflect/skills/reflect/scripts/conversation_depth_analyzer.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "productivity/reflect/skills/reflect/scripts/directional_recommendation_validator.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 productivity/reflect/skills/reflect/scripts/directional_recommendation_validator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 productivity/reflect/skills/reflect/scripts/directional_recommendation_validator.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "cognitive_bias_canon.md",
        "conversation_reflection_practice.md",
        "honest_output_discipline.md"
      ]
    },
    {
      "name": "roast",
      "path": "productivity/roast/skills/roast",
      "description": "Use when someone asks to roast an idea, pressure-test or stress-test an idea, validate a business idea, \"convene the panel\", get a brutal second opinion before building something, or says \"/roast\". Spins up a 5-angle panel (Critic, Champion, Analyst, Investigator, Customer) that attacks the idea from every angle, then a Judge returns one GO / RESHAPE / KILL verdict with the cheapest test to de-risk it.",
      "tools": [
        {
          "script": "productivity/roast/skills/roast/scripts/brief_builder.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 productivity/roast/skills/roast/scripts/brief_builder.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 productivity/roast/skills/roast/scripts/brief_builder.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "productivity/roast/skills/roast/scripts/cheapest_test_designer.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 productivity/roast/skills/roast/scripts/cheapest_test_designer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 productivity/roast/skills/roast/scripts/cheapest_test_designer.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "productivity/roast/skills/roast/scripts/verdict_synthesizer.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 productivity/roast/skills/roast/scripts/verdict_synthesizer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 productivity/roast/skills/roast/scripts/verdict_synthesizer.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "adversarial_panel_canon.md",
        "cheapest_test_canon.md",
        "verdict_synthesis_method.md"
      ]
    },
    {
      "name": "swedish-mentor",
      "path": "productivity/swedish-mentor",
      "description": "Use when someone learning Swedish wants a learning path or YouTube clips and podcasts matched to their CEFR level and skill (SFI, L\u00e4tt Svenska, Radio Sweden p\u00e5 l\u00e4tt svenska).",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": true,
        "verification": false,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "swedish-resources.md"
      ]
    },
    {
      "name": "weekly-review",
      "path": "productivity/weekly-review/skills/weekly-review",
      "description": "Use when someone wants to run a weekly review, close open loops, audit stalled projects and commitments, get their system back to trusted, restart a lapsed review habit, or says \"/cs-weekly-review\". Walks David Allen's three-phase loop \u2014 GET CLEAR, GET CURRENT, GET CREATIVE \u2014 with deterministic scripts that inventory open loops, gate the checklist with named gaps, and score commitment health 0-100.",
      "tools": [
        {
          "script": "productivity/weekly-review/skills/weekly-review/scripts/commitment_auditor.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 productivity/weekly-review/skills/weekly-review/scripts/commitment_auditor.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 productivity/weekly-review/skills/weekly-review/scripts/commitment_auditor.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "productivity/weekly-review/skills/weekly-review/scripts/open_loop_scanner.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 productivity/weekly-review/skills/weekly-review/scripts/open_loop_scanner.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 productivity/weekly-review/skills/weekly-review/scripts/open_loop_scanner.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "productivity/weekly-review/skills/weekly-review/scripts/weekly_review_gate.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 productivity/weekly-review/skills/weekly-review/scripts/weekly_review_gate.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 productivity/weekly-review/skills/weekly-review/scripts/weekly_review_gate.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": true,
        "verification": true,
        "loop_discipline": true,
        "close_out": true
      },
      "references": [
        "gtd_weekly_review_canon.md",
        "open_loop_psychology.md",
        "review_cadence_design.md"
      ]
    }
  ]
}
```

## assets/harnesses/project-management.json (inlined)

```json
{
  "schema": "agent-harness/manifest.v1",
  "domain": "project-management",
  "skill_count": 9,
  "loop_defaults": {
    "max_attempts_per_task": 3,
    "max_loop_iterations": 12,
    "escalate_on": [
      "attempts_exhausted",
      "no_verification_available",
      "destructive_or_irreversible_action",
      "goal_drift_detected"
    ]
  },
  "skills": [
    {
      "name": "atlassian-admin",
      "path": "project-management/skills/atlassian-admin",
      "description": "Use for Atlassian org administration: Jira or Confluence users and groups, permissions, SSO, marketplace apps or security policy. Audits permissions with permission_audit_tool.py.",
      "tools": [
        {
          "script": "project-management/skills/atlassian-admin/scripts/permission_audit_tool.py",
          "wired": false,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 project-management/skills/atlassian-admin/scripts/permission_audit_tool.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": true
      },
      "references": [
        "security-hardening-guide.md",
        "user-provisioning-checklist.md"
      ]
    },
    {
      "name": "atlassian-templates",
      "path": "project-management/skills/atlassian-templates",
      "description": "Use when creating or changing Jira or Confluence templates, blueprints or page layouts for reuse across the org. Scaffolds them with template_scaffolder.py.",
      "tools": [
        {
          "script": "project-management/skills/atlassian-templates/scripts/template_scaffolder.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 project-management/skills/atlassian-templates/scripts/template_scaffolder.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": true
      },
      "references": [
        "governance-framework.md",
        "template-design-patterns.md"
      ]
    },
    {
      "name": "confluence-expert",
      "path": "project-management/skills/confluence-expert",
      "description": "Use when building or restructuring a Confluence space: page hierarchy, permissions, templates, Jira macros or a content audit. Generates structure with space_structure_generator.py and audits with content_audit_analyzer.py.",
      "tools": [
        {
          "script": "project-management/skills/confluence-expert/scripts/content_audit_analyzer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 project-management/skills/confluence-expert/scripts/content_audit_analyzer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "project-management/skills/confluence-expert/scripts/space_structure_generator.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 project-management/skills/confluence-expert/scripts/space_structure_generator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": true
      },
      "references": [
        "macro-cheat-sheet.md",
        "space-architecture-patterns.md",
        "templates.md"
      ]
    },
    {
      "name": "jira-expert",
      "path": "project-management/skills/jira-expert",
      "description": "Use for Jira configuration and queries: JQL, workflows, custom fields, automation, dashboards. Builds JQL with jql_query_builder.py and checks workflows with workflow_validator.py.",
      "tools": [
        {
          "script": "project-management/skills/jira-expert/scripts/jql_query_builder.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 project-management/skills/jira-expert/scripts/jql_query_builder.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "project-management/skills/jira-expert/scripts/workflow_validator.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 project-management/skills/jira-expert/scripts/workflow_validator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": true
      },
      "references": [
        "AUTOMATION.md",
        "WORKFLOWS.md",
        "automation-examples.md",
        "jql-examples.md"
      ]
    },
    {
      "name": "meeting-analyzer",
      "path": "project-management/skills/meeting-analyzer",
      "description": "Use when the user shares meeting transcripts (.vtt, .srt, .txt, Otter, Granola, Zoom) or asks how they come across in meetings. Measures speaking ratio, filler words and avoidance patterns and gives coaching.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": false,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "pm-skills",
      "path": "project-management/skills/pm-skills",
      "description": "Use when a delivery request needs routing across the project-management skills (sprints, portfolio health, Jira, Confluence, comms), or to run a delivery loop. Routes with pm_goal_router.py, bridges Jira data with jira_snapshot_bridge.py and gates with delivery_loop_gate.py.",
      "tools": [
        {
          "script": "project-management/skills/pm-skills/scripts/delivery_loop_gate.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 project-management/skills/pm-skills/scripts/delivery_loop_gate.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 project-management/skills/pm-skills/scripts/delivery_loop_gate.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "project-management/skills/pm-skills/scripts/jira_snapshot_bridge.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 project-management/skills/pm-skills/scripts/jira_snapshot_bridge.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 project-management/skills/pm-skills/scripts/jira_snapshot_bridge.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "project-management/skills/pm-skills/scripts/pm_goal_router.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 project-management/skills/pm-skills/scripts/pm_goal_router.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 project-management/skills/pm-skills/scripts/pm_goal_router.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": true,
        "verification": true,
        "loop_discipline": true,
        "close_out": true
      },
      "references": [
        "agentic_delivery_governance.md",
        "flow_forecasting_canon.md",
        "pm_loop_playbook.md"
      ]
    },
    {
      "name": "scrum-master",
      "path": "project-management/skills/scrum-master",
      "description": "Use for sprint and team analytics: velocity forecasts, sprint health, retrospectives, burndown or blockers. Forecasts with velocity_analyzer.py (Monte Carlo), scores with sprint_health_scorer.py and tracks retro actions with retrospective_analyzer.py.",
      "tools": [
        {
          "script": "project-management/skills/scrum-master/scripts/retrospective_analyzer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 project-management/skills/scrum-master/scripts/retrospective_analyzer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "project-management/skills/scrum-master/scripts/sprint_health_scorer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 project-management/skills/scrum-master/scripts/sprint_health_scorer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "project-management/skills/scrum-master/scripts/velocity_analyzer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 project-management/skills/scrum-master/scripts/velocity_analyzer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": false,
        "close_out": true
      },
      "references": [
        "retro-formats.md",
        "team-dynamics-framework.md",
        "velocity-forecasting-guide.md"
      ]
    },
    {
      "name": "senior-pm",
      "path": "project-management/skills/senior-pm",
      "description": "Use for project or portfolio management: plans, status reports, risk registers, capacity or executive reporting on multi-workstream programs. Runs project_health_dashboard.py, risk_matrix_analyzer.py and resource_capacity_planner.py.",
      "tools": [
        {
          "script": "project-management/skills/senior-pm/scripts/project_health_dashboard.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 project-management/skills/senior-pm/scripts/project_health_dashboard.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "project-management/skills/senior-pm/scripts/resource_capacity_planner.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 project-management/skills/senior-pm/scripts/resource_capacity_planner.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "project-management/skills/senior-pm/scripts/risk_matrix_analyzer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 project-management/skills/senior-pm/scripts/risk_matrix_analyzer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": true,
        "close_out": true
      },
      "references": [
        "portfolio-kpis.md",
        "portfolio-prioritization-models.md",
        "risk-management-framework.md"
      ]
    },
    {
      "name": "team-communications",
      "path": "project-management/skills/team-communications",
      "description": "Use for any internal communication: 3P updates, weekly or status reports, newsletters, FAQs, incident reports, leadership updates ('write my update'). Drafts it in the right format for the audience.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "3p-updates.md",
        "company-newsletter.md",
        "faq-answers.md",
        "general-comms.md"
      ]
    }
  ]
}
```

## assets/harnesses/ra-qm-team.json (inlined)

```json
{
  "schema": "agent-harness/manifest.v1",
  "domain": "ra-qm-team",
  "skill_count": 19,
  "loop_defaults": {
    "max_attempts_per_task": 3,
    "max_loop_iterations": 12,
    "escalate_on": [
      "attempts_exhausted",
      "no_verification_available",
      "destructive_or_irreversible_action",
      "goal_drift_detected"
    ]
  },
  "skills": [
    {
      "name": "eu-ai-act-specialist",
      "path": "ra-qm-team/compliance-team-eu-ai-act/skills/eu-ai-act-specialist",
      "description": "Use for EU AI Act (Regulation 2024/1689) compliance work: classifying an AI system's risk tier, planning the Art. 43 conformity route and Annex IV file, or listing obligations by role. Runs ai_system_risk_classifier.py, conformity_assessment_planner.py and ai_act_obligation_tracker.py, citing Articles.",
      "tools": [
        {
          "script": "ra-qm-team/compliance-team-eu-ai-act/skills/eu-ai-act-specialist/scripts/ai_act_obligation_tracker.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 ra-qm-team/compliance-team-eu-ai-act/skills/eu-ai-act-specialist/scripts/ai_act_obligation_tracker.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "ra-qm-team/compliance-team-eu-ai-act/skills/eu-ai-act-specialist/scripts/ai_system_risk_classifier.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 ra-qm-team/compliance-team-eu-ai-act/skills/eu-ai-act-specialist/scripts/ai_system_risk_classifier.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "ra-qm-team/compliance-team-eu-ai-act/skills/eu-ai-act-specialist/scripts/conformity_assessment_planner.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 ra-qm-team/compliance-team-eu-ai-act/skills/eu-ai-act-specialist/scripts/conformity_assessment_planner.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "cross_framework_mapping_ai_act.md",
        "eu_ai_act_titles.md",
        "gpai_obligations.md",
        "high_risk_systems_annex_iii.md"
      ]
    },
    {
      "name": "iso42001-specialist",
      "path": "ra-qm-team/compliance-team-iso42001/skills/iso42001-specialist",
      "description": "Use for ISO/IEC 42001 AI management system work: gap analysis against Clauses 4-10, the AI risk register and Annex A controls, or the internal audit plan. Runs aims_gap_analyzer.py, ai_risk_register_builder.py and aims_audit_scheduler.py.",
      "tools": [
        {
          "script": "ra-qm-team/compliance-team-iso42001/skills/iso42001-specialist/scripts/ai_risk_register_builder.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 ra-qm-team/compliance-team-iso42001/skills/iso42001-specialist/scripts/ai_risk_register_builder.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "ra-qm-team/compliance-team-iso42001/skills/iso42001-specialist/scripts/aims_audit_scheduler.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 ra-qm-team/compliance-team-iso42001/skills/iso42001-specialist/scripts/aims_audit_scheduler.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "ra-qm-team/compliance-team-iso42001/skills/iso42001-specialist/scripts/aims_gap_analyzer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 ra-qm-team/compliance-team-iso42001/skills/iso42001-specialist/scripts/aims_gap_analyzer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "aims_controls_annex_a.md",
        "aims_implementation_guide.md",
        "cross_framework_mapping_ai.md",
        "iso42001_clauses.md"
      ]
    },
    {
      "name": "agent-decision-receipts",
      "path": "ra-qm-team/skills/agent-decision-receipts",
      "description": "Use when an autonomous agent takes a side-effecting action (deploy, delete, pay, grant access) that may need proving later, or for EU AI Act Art. 12 record-keeping. Builds a tamper-evident signed receipt with build_action_manifest.py and verifies it.",
      "tools": [
        {
          "script": "ra-qm-team/skills/agent-decision-receipts/scripts/build_action_manifest.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 ra-qm-team/skills/agent-decision-receipts/scripts/build_action_manifest.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": true,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "receipt-fields.md"
      ]
    },
    {
      "name": "capa-officer",
      "path": "ra-qm-team/skills/capa-officer",
      "description": "Use for CAPA work in a medical device QMS: root cause analysis (5-Why, fishbone), corrective action plans, effectiveness checks or CAPA metrics. Tracks CAPAs with capa_tracker.py and analyzes causes with root_cause_analyzer.py.",
      "tools": [
        {
          "script": "ra-qm-team/skills/capa-officer/scripts/capa_tracker.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 ra-qm-team/skills/capa-officer/scripts/capa_tracker.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 ra-qm-team/skills/capa-officer/scripts/capa_tracker.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "ra-qm-team/skills/capa-officer/scripts/root_cause_analyzer.py",
          "wired": false,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 ra-qm-team/skills/capa-officer/scripts/root_cause_analyzer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "effectiveness-verification-guide.md",
        "rca-methodologies.md"
      ]
    },
    {
      "name": "eu-ai-act-specialist",
      "path": "ra-qm-team/skills/eu-ai-act-specialist",
      "description": "Use for EU AI Act (Regulation 2024/1689) compliance work: classifying an AI system's risk tier, planning the Art. 43 conformity route and Annex IV file, or listing obligations by role. Runs ai_system_risk_classifier.py, conformity_assessment_planner.py and ai_act_obligation_tracker.py, citing Articles.",
      "tools": [
        {
          "script": "ra-qm-team/skills/eu-ai-act-specialist/scripts/ai_act_obligation_tracker.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 ra-qm-team/skills/eu-ai-act-specialist/scripts/ai_act_obligation_tracker.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "ra-qm-team/skills/eu-ai-act-specialist/scripts/ai_system_risk_classifier.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 ra-qm-team/skills/eu-ai-act-specialist/scripts/ai_system_risk_classifier.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "ra-qm-team/skills/eu-ai-act-specialist/scripts/conformity_assessment_planner.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 ra-qm-team/skills/eu-ai-act-specialist/scripts/conformity_assessment_planner.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "cross_framework_mapping_ai_act.md",
        "eu_ai_act_titles.md",
        "gpai_obligations.md",
        "high_risk_systems_annex_iii.md"
      ]
    },
    {
      "name": "fda-consultant-specialist",
      "path": "ra-qm-team/skills/fda-consultant-specialist",
      "description": "Use for FDA medical device questions: 510(k) vs De Novo vs PMA, predicates and substantial equivalence, QMSR (21 CFR 820), HIPAA or device cybersecurity. Runs fda_submission_tracker.py, qsr_compliance_checker.py and hipaa_risk_assessment.py.",
      "tools": [
        {
          "script": "ra-qm-team/skills/fda-consultant-specialist/scripts/fda_submission_tracker.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 ra-qm-team/skills/fda-consultant-specialist/scripts/fda_submission_tracker.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "ra-qm-team/skills/fda-consultant-specialist/scripts/hipaa_risk_assessment.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 ra-qm-team/skills/fda-consultant-specialist/scripts/hipaa_risk_assessment.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "ra-qm-team/skills/fda-consultant-specialist/scripts/qsr_compliance_checker.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 ra-qm-team/skills/fda-consultant-specialist/scripts/qsr_compliance_checker.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "device_cybersecurity_guidance.md",
        "fda_capa_requirements.md",
        "fda_submission_guide.md",
        "hipaa_compliance_framework.md",
        "qsr_compliance_requirements.md"
      ]
    },
    {
      "name": "gdpr-dsgvo-expert",
      "path": "ra-qm-team/skills/gdpr-dsgvo-expert",
      "description": "Use for GDPR or DSGVO work: scanning a codebase for privacy risks, writing a DPIA or tracking data subject requests against the Art. 12(3) deadline. Runs gdpr_compliance_checker.py, dpia_generator.py and data_subject_rights_tracker.py; final calls go to the DPO.",
      "tools": [
        {
          "script": "ra-qm-team/skills/gdpr-dsgvo-expert/scripts/data_subject_rights_tracker.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 ra-qm-team/skills/gdpr-dsgvo-expert/scripts/data_subject_rights_tracker.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "ra-qm-team/skills/gdpr-dsgvo-expert/scripts/dpia_generator.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 ra-qm-team/skills/gdpr-dsgvo-expert/scripts/dpia_generator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "ra-qm-team/skills/gdpr-dsgvo-expert/scripts/gdpr_compliance_checker.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 ra-qm-team/skills/gdpr-dsgvo-expert/scripts/gdpr_compliance_checker.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "dpia_methodology.md",
        "gdpr_audit_playbook.md",
        "gdpr_compliance_guide.md",
        "german_bdsg_requirements.md"
      ]
    },
    {
      "name": "information-security-manager-iso27001",
      "path": "ra-qm-team/skills/information-security-manager-iso27001",
      "description": "Use when designing or running an ISO 27001 ISMS in HealthTech or MedTech: risk assessment, control implementation, certification or security incidents. Assesses risk with risk_assessment.py and checks controls with compliance_checker.py.",
      "tools": [
        {
          "script": "ra-qm-team/skills/information-security-manager-iso27001/scripts/compliance_checker.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 ra-qm-team/skills/information-security-manager-iso27001/scripts/compliance_checker.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "ra-qm-team/skills/information-security-manager-iso27001/scripts/risk_assessment.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 ra-qm-team/skills/information-security-manager-iso27001/scripts/risk_assessment.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": true
      },
      "references": [
        "incident-response.md",
        "iso27001-controls.md",
        "risk-assessment-guide.md"
      ]
    },
    {
      "name": "isms-audit-expert",
      "path": "ra-qm-team/skills/isms-audit-expert",
      "description": "Use for ISO 27001 audit work: internal or surveillance audits, Annex A control evidence, Statement of Applicability, nonconformities, Stage 1 and 2 prep. Plans risk-based audits with isms_audit_scheduler.py.",
      "tools": [
        {
          "script": "ra-qm-team/skills/isms-audit-expert/scripts/isms_audit_scheduler.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 ra-qm-team/skills/isms-audit-expert/scripts/isms_audit_scheduler.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": true
      },
      "references": [
        "cloud-security-audit.md",
        "iso27001-audit-methodology.md",
        "iso27001_audit_playbook.md",
        "security-control-testing.md"
      ]
    },
    {
      "name": "iso42001-specialist",
      "path": "ra-qm-team/skills/iso42001-specialist",
      "description": "Use for ISO/IEC 42001 AI management system work: gap analysis against Clauses 4-10, the AI risk register and Annex A controls, or the internal audit plan. Runs aims_gap_analyzer.py, ai_risk_register_builder.py and aims_audit_scheduler.py.",
      "tools": [
        {
          "script": "ra-qm-team/skills/iso42001-specialist/scripts/ai_risk_register_builder.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 ra-qm-team/skills/iso42001-specialist/scripts/ai_risk_register_builder.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "ra-qm-team/skills/iso42001-specialist/scripts/aims_audit_scheduler.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 ra-qm-team/skills/iso42001-specialist/scripts/aims_audit_scheduler.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "ra-qm-team/skills/iso42001-specialist/scripts/aims_gap_analyzer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 ra-qm-team/skills/iso42001-specialist/scripts/aims_gap_analyzer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "aims_controls_annex_a.md",
        "aims_implementation_guide.md",
        "cross_framework_mapping_ai.md",
        "iso42001_clauses.md"
      ]
    },
    {
      "name": "mdr-745-specialist",
      "path": "ra-qm-team/skills/mdr-745-specialist",
      "description": "Use for EU MDR 2017/745 work: device classification under Annex VIII, technical file gaps (Annex II/III), clinical evaluation, PMS and PSUR cadence, notified body prep. Checks the file with mdr_gap_analyzer.py.",
      "tools": [
        {
          "script": "ra-qm-team/skills/mdr-745-specialist/scripts/mdr_gap_analyzer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 ra-qm-team/skills/mdr-745-specialist/scripts/mdr_gap_analyzer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "clinical-evidence-requirements.md",
        "mdr-classification-guide.md",
        "technical-documentation-templates.md"
      ]
    },
    {
      "name": "qms-audit-expert",
      "path": "ra-qm-team/skills/qms-audit-expert",
      "description": "Use for ISO 13485 internal audits: planning the program, running an audit, classifying findings or preparing for an external audit. Optimizes the schedule with audit_schedule_optimizer.py.",
      "tools": [
        {
          "script": "ra-qm-team/skills/qms-audit-expert/scripts/audit_schedule_optimizer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 ra-qm-team/skills/qms-audit-expert/scripts/audit_schedule_optimizer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "iso13485-audit-guide.md",
        "iso13485_audit_playbook.md",
        "nonconformity-classification.md"
      ]
    },
    {
      "name": "quality-documentation-manager",
      "path": "ra-qm-team/skills/quality-documentation-manager",
      "description": "Use for QMS document control: numbering, versioning, change control or 21 CFR Part 11 e-signatures. Validates documents with document_validator.py and tracks versions with document_version_control.py.",
      "tools": [
        {
          "script": "ra-qm-team/skills/quality-documentation-manager/scripts/document_validator.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 ra-qm-team/skills/quality-documentation-manager/scripts/document_validator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 ra-qm-team/skills/quality-documentation-manager/scripts/document_validator.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "ra-qm-team/skills/quality-documentation-manager/scripts/document_version_control.py",
          "wired": false,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 ra-qm-team/skills/quality-documentation-manager/scripts/document_version_control.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": true
      },
      "references": [
        "21cfr11-compliance-guide.md",
        "document-control-procedures.md"
      ]
    },
    {
      "name": "quality-manager-qmr",
      "path": "ra-qm-team/skills/quality-manager-qmr",
      "description": "Use for QMR duties under ISO 13485 5.5.2: management review, quality policy and objectives, quality KPIs and cost of quality. Tracks reviews with management_review_tracker.py and monitors effectiveness with quality_effectiveness_monitor.py.",
      "tools": [
        {
          "script": "ra-qm-team/skills/quality-manager-qmr/scripts/management_review_tracker.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 ra-qm-team/skills/quality-manager-qmr/scripts/management_review_tracker.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 ra-qm-team/skills/quality-manager-qmr/scripts/management_review_tracker.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "ra-qm-team/skills/quality-manager-qmr/scripts/quality_effectiveness_monitor.py",
          "wired": false,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 ra-qm-team/skills/quality-manager-qmr/scripts/quality_effectiveness_monitor.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": true
      },
      "references": [
        "management-review-guide.md",
        "quality-kpi-framework.md"
      ]
    },
    {
      "name": "quality-manager-qms-iso13485",
      "path": "ra-qm-team/skills/quality-manager-qms-iso13485",
      "description": "Use when building or maintaining an ISO 13485 QMS for medical devices, or preparing for its certification audit. Covers QMS design, documentation and CAPA and runs qms_audit_checklist.py.",
      "tools": [
        {
          "script": "ra-qm-team/skills/quality-manager-qms-iso13485/scripts/qms_audit_checklist.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 ra-qm-team/skills/quality-manager-qms-iso13485/scripts/qms_audit_checklist.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": true
      },
      "references": [
        "iso13485-clause-requirements.md",
        "qms-process-templates.md"
      ]
    },
    {
      "name": "ra-qm-skills",
      "path": "ra-qm-team/skills/ra-qm-skills",
      "description": "Use when a regulatory or quality request doesn't clearly match one skill (ISO 13485, MDR, FDA, ISO 14971, CAPA, ISO 27001, ISO 42001, EU AI Act, GDPR, SOC 2). Lists them and routes to one.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": []
    },
    {
      "name": "regulatory-affairs-head",
      "path": "ra-qm-team/skills/regulatory-affairs-head",
      "description": "Use for medical device market access strategy: FDA 510(k), De Novo or PMA packages, CE marking under MDR, pre-sub meetings, agency deficiency responses or multi-market plans. Analyzes pathways with regulatory_pathway_analyzer.py and tracks submissions with regulatory_tracker.py.",
      "tools": [
        {
          "script": "ra-qm-team/skills/regulatory-affairs-head/scripts/regulatory_pathway_analyzer.py",
          "wired": false,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 ra-qm-team/skills/regulatory-affairs-head/scripts/regulatory_pathway_analyzer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "ra-qm-team/skills/regulatory-affairs-head/scripts/regulatory_tracker.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 ra-qm-team/skills/regulatory-affairs-head/scripts/regulatory_tracker.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": true
      },
      "references": [
        "eu-mdr-submission-guide.md",
        "fda-submission-guide.md",
        "global-regulatory-pathways.md",
        "iso-regulatory-requirements.md"
      ]
    },
    {
      "name": "risk-management-specialist",
      "path": "ra-qm-team/skills/risk-management-specialist",
      "description": "Use for ISO 14971 medical device risk management: hazard analysis, FMEA, fault trees, risk controls, benefit-risk or residual risk. Runs fmea_analyzer.py and risk_matrix_calculator.py.",
      "tools": [
        {
          "script": "ra-qm-team/skills/risk-management-specialist/scripts/fmea_analyzer.py",
          "wired": false,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 ra-qm-team/skills/risk-management-specialist/scripts/fmea_analyzer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "ra-qm-team/skills/risk-management-specialist/scripts/risk_matrix_calculator.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 ra-qm-team/skills/risk-management-specialist/scripts/risk_matrix_calculator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "iso14971-implementation-guide.md",
        "risk-analysis-methods.md",
        "risk-assessment-templates.md"
      ]
    },
    {
      "name": "soc2-compliance",
      "path": "ra-qm-team/skills/soc2-compliance",
      "description": "Use when the user asks to prepare for SOC 2 audits, map Trust Service Criteria, build control matrices, collect audit evidence, perform gap analysis, or assess SOC 2 Type I vs Type II readiness.",
      "tools": [
        {
          "script": "ra-qm-team/skills/soc2-compliance/scripts/control_matrix_builder.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 ra-qm-team/skills/soc2-compliance/scripts/control_matrix_builder.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "ra-qm-team/skills/soc2-compliance/scripts/evidence_tracker.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 ra-qm-team/skills/soc2-compliance/scripts/evidence_tracker.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "ra-qm-team/skills/soc2-compliance/scripts/gap_analyzer.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 ra-qm-team/skills/soc2-compliance/scripts/gap_analyzer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": true
      },
      "references": [
        "evidence_collection_guide.md",
        "soc2_audit_playbook.md",
        "trust_service_criteria.md",
        "type1_vs_type2.md"
      ]
    }
  ]
}
```

## assets/harnesses/research-ops.json (inlined)

```json
{
  "schema": "agent-harness/manifest.v1",
  "domain": "research-ops",
  "skill_count": 6,
  "loop_defaults": {
    "max_attempts_per_task": 3,
    "max_loop_iterations": 12,
    "escalate_on": [
      "attempts_exhausted",
      "no_verification_available",
      "destructive_or_irreversible_action",
      "goal_drift_detected"
    ]
  },
  "skills": [
    {
      "name": "clinical-research",
      "path": "research-ops/skills/clinical-research",
      "description": "Use when designing a prospective clinical study: choosing primary and secondary endpoints, estimating sample size and power, or scoring feasibility before submission. Runs endpoint_selector.py, sample_size_estimator.py and phase_gate_scorer.py; outputs are estimates for a biostatistician to confirm.",
      "tools": [
        {
          "script": "research-ops/skills/clinical-research/scripts/ar_evaluator.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 research-ops/skills/clinical-research/scripts/ar_evaluator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 research-ops/skills/clinical-research/scripts/ar_evaluator.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "research-ops/skills/clinical-research/scripts/config_loader.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 research-ops/skills/clinical-research/scripts/config_loader.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 research-ops/skills/clinical-research/scripts/config_loader.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "research-ops/skills/clinical-research/scripts/endpoint_selector.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 research-ops/skills/clinical-research/scripts/endpoint_selector.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 research-ops/skills/clinical-research/scripts/endpoint_selector.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "research-ops/skills/clinical-research/scripts/onboard.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 research-ops/skills/clinical-research/scripts/onboard.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "research-ops/skills/clinical-research/scripts/phase_gate_scorer.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 research-ops/skills/clinical-research/scripts/phase_gate_scorer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 research-ops/skills/clinical-research/scripts/phase_gate_scorer.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "research-ops/skills/clinical-research/scripts/sample_size_estimator.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 research-ops/skills/clinical-research/scripts/sample_size_estimator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 research-ops/skills/clinical-research/scripts/sample_size_estimator.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "endpoint_and_power.md",
        "study_design_canon.md",
        "trial_operations.md"
      ]
    },
    {
      "name": "interview-mapper",
      "path": "research-ops/skills/interview-mapper",
      "description": "Use when coding or making sense of one interview transcript (customer, JTBD, expert, usability, exit). Extracts verbatim-grounded nuggets with extract_nuggets.py, verifies quotes with verify_quotes.py and checks conclusions hold across reruns with consensus.py.",
      "tools": [
        {
          "script": "research-ops/skills/interview-mapper/scripts/batch_prepare.py",
          "wired": false,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 research-ops/skills/interview-mapper/scripts/batch_prepare.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 research-ops/skills/interview-mapper/scripts/batch_prepare.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "research-ops/skills/interview-mapper/scripts/build_provenance.py",
          "wired": false,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 research-ops/skills/interview-mapper/scripts/build_provenance.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 research-ops/skills/interview-mapper/scripts/build_provenance.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "research-ops/skills/interview-mapper/scripts/calibrate_threshold.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 research-ops/skills/interview-mapper/scripts/calibrate_threshold.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 research-ops/skills/interview-mapper/scripts/calibrate_threshold.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "research-ops/skills/interview-mapper/scripts/check_support.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 research-ops/skills/interview-mapper/scripts/check_support.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 research-ops/skills/interview-mapper/scripts/check_support.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "research-ops/skills/interview-mapper/scripts/compare_to_gold.py",
          "wired": false,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 research-ops/skills/interview-mapper/scripts/compare_to_gold.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 research-ops/skills/interview-mapper/scripts/compare_to_gold.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "research-ops/skills/interview-mapper/scripts/consensus.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 research-ops/skills/interview-mapper/scripts/consensus.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 research-ops/skills/interview-mapper/scripts/consensus.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "research-ops/skills/interview-mapper/scripts/coverage_gaps.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 research-ops/skills/interview-mapper/scripts/coverage_gaps.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 research-ops/skills/interview-mapper/scripts/coverage_gaps.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "research-ops/skills/interview-mapper/scripts/extract_claims.py",
          "wired": false,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 research-ops/skills/interview-mapper/scripts/extract_claims.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 research-ops/skills/interview-mapper/scripts/extract_claims.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "research-ops/skills/interview-mapper/scripts/extract_nuggets.py",
          "wired": false,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 research-ops/skills/interview-mapper/scripts/extract_nuggets.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 research-ops/skills/interview-mapper/scripts/extract_nuggets.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "research-ops/skills/interview-mapper/scripts/make_adjudication.py",
          "wired": false,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 research-ops/skills/interview-mapper/scripts/make_adjudication.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 research-ops/skills/interview-mapper/scripts/make_adjudication.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "research-ops/skills/interview-mapper/scripts/number_lines.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 research-ops/skills/interview-mapper/scripts/number_lines.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 research-ops/skills/interview-mapper/scripts/number_lines.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "research-ops/skills/interview-mapper/scripts/render_board.py",
          "wired": false,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 research-ops/skills/interview-mapper/scripts/render_board.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 research-ops/skills/interview-mapper/scripts/render_board.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "research-ops/skills/interview-mapper/scripts/route.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 research-ops/skills/interview-mapper/scripts/route.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 research-ops/skills/interview-mapper/scripts/route.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "research-ops/skills/interview-mapper/scripts/score_insights.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 research-ops/skills/interview-mapper/scripts/score_insights.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 research-ops/skills/interview-mapper/scripts/score_insights.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "research-ops/skills/interview-mapper/scripts/verify_quotes.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 research-ops/skills/interview-mapper/scripts/verify_quotes.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 research-ops/skills/interview-mapper/scripts/verify_quotes.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "ethics.md",
        "intake.md",
        "pipeline.md",
        "reliability.md",
        "rubric.md",
        "synthesis.md",
        "validation.md"
      ]
    },
    {
      "name": "market-research",
      "path": "research-ops/skills/market-research",
      "description": "Use for market sizing (TAM, SAM, SOM both top-down and bottom-up), survey sample sizes or segment scoring. Runs market_sizer.py, sample_size_planner.py and segmentation_scorer.py and never returns one unsourced number.",
      "tools": [
        {
          "script": "research-ops/skills/market-research/scripts/ar_evaluator.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 research-ops/skills/market-research/scripts/ar_evaluator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 research-ops/skills/market-research/scripts/ar_evaluator.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "research-ops/skills/market-research/scripts/config_loader.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 research-ops/skills/market-research/scripts/config_loader.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 research-ops/skills/market-research/scripts/config_loader.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "research-ops/skills/market-research/scripts/market_sizer.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 research-ops/skills/market-research/scripts/market_sizer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 research-ops/skills/market-research/scripts/market_sizer.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "research-ops/skills/market-research/scripts/onboard.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 research-ops/skills/market-research/scripts/onboard.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "research-ops/skills/market-research/scripts/sample_size_planner.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 research-ops/skills/market-research/scripts/sample_size_planner.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 research-ops/skills/market-research/scripts/sample_size_planner.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "research-ops/skills/market-research/scripts/segmentation_scorer.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 research-ops/skills/market-research/scripts/segmentation_scorer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 research-ops/skills/market-research/scripts/segmentation_scorer.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "market_sizing_canon.md",
        "segmentation_and_ci.md",
        "survey_methodology.md"
      ]
    },
    {
      "name": "product-research",
      "path": "research-ops/skills/product-research",
      "description": "Use when planning or synthesizing user research: choosing the method, deciding how many participants, or turning coded notes into insights. Runs study_designer.py, saturation_planner.py and insight_synthesizer.py, which refuses single-source insights.",
      "tools": [
        {
          "script": "research-ops/skills/product-research/scripts/ar_evaluator.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 research-ops/skills/product-research/scripts/ar_evaluator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 research-ops/skills/product-research/scripts/ar_evaluator.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "research-ops/skills/product-research/scripts/config_loader.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 research-ops/skills/product-research/scripts/config_loader.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 research-ops/skills/product-research/scripts/config_loader.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "research-ops/skills/product-research/scripts/insight_synthesizer.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 research-ops/skills/product-research/scripts/insight_synthesizer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 research-ops/skills/product-research/scripts/insight_synthesizer.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "research-ops/skills/product-research/scripts/onboard.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 research-ops/skills/product-research/scripts/onboard.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "research-ops/skills/product-research/scripts/saturation_planner.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 research-ops/skills/product-research/scripts/saturation_planner.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 research-ops/skills/product-research/scripts/saturation_planner.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "research-ops/skills/product-research/scripts/study_designer.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 research-ops/skills/product-research/scripts/study_designer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 research-ops/skills/product-research/scripts/study_designer.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "repository_and_synthesis.md",
        "research_methods_canon.md",
        "sampling_and_saturation.md"
      ]
    },
    {
      "name": "research-finance",
      "path": "research-ops/skills/research-finance",
      "description": "Use for R&D program money: multi-period budgets with indirect cost split, burn and runway against milestones, or capitalize vs expense routing. Runs program_budget_planner.py, burn_runway_tracker.py and capex_vs_opex_router.py.",
      "tools": [
        {
          "script": "research-ops/skills/research-finance/scripts/ar_evaluator.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 research-ops/skills/research-finance/scripts/ar_evaluator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 research-ops/skills/research-finance/scripts/ar_evaluator.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "research-ops/skills/research-finance/scripts/burn_runway_tracker.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 research-ops/skills/research-finance/scripts/burn_runway_tracker.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 research-ops/skills/research-finance/scripts/burn_runway_tracker.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "research-ops/skills/research-finance/scripts/capex_vs_opex_router.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 research-ops/skills/research-finance/scripts/capex_vs_opex_router.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 research-ops/skills/research-finance/scripts/capex_vs_opex_router.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "research-ops/skills/research-finance/scripts/config_loader.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 research-ops/skills/research-finance/scripts/config_loader.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 research-ops/skills/research-finance/scripts/config_loader.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "research-ops/skills/research-finance/scripts/onboard.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 research-ops/skills/research-finance/scripts/onboard.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "research-ops/skills/research-finance/scripts/program_budget_planner.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 research-ops/skills/research-finance/scripts/program_budget_planner.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 research-ops/skills/research-finance/scripts/program_budget_planner.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "burn_and_portfolio.md",
        "indirect_rate_modeling.md",
        "rd_program_finance_canon.md"
      ]
    },
    {
      "name": "research-ops-skills",
      "path": "research-ops/skills/research-ops-skills",
      "description": "Use when an enterprise research request needs routing (clinical study design, R&D finance, market sizing, user research): 'what sample size', 'R&D budget'. Lists the research-ops skills and routes to one.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": false,
        "verification": false,
        "loop_discipline": true,
        "close_out": true
      },
      "references": []
    }
  ]
}
```

## assets/harnesses/research.json (inlined)

```json
{
  "schema": "agent-harness/manifest.v1",
  "domain": "research",
  "skill_count": 10,
  "loop_defaults": {
    "max_attempts_per_task": 3,
    "max_loop_iterations": 12,
    "escalate_on": [
      "attempts_exhausted",
      "no_verification_available",
      "destructive_or_irreversible_action",
      "goal_drift_detected"
    ]
  },
  "skills": [
    {
      "name": "meta-research",
      "path": "research/meta-research/skills/meta-research",
      "description": "Use when a wrong answer is expensive: strategy research, comparing several products or markets, validating a hypothesis with outside data. Fans out searches and sub-agents, triangulates each claim across 3+ sources and saves every source with quotes. Quick facts: answer directly.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "full-catalog.md"
      ]
    },
    {
      "name": "deepread",
      "path": "research/deepread",
      "description": "Use when the user asks to deeply read a book, article, PDF, or document set; extract claims and evidence; build a knowledge map; or learn through Feynman explanation and recall. Covers quick, deep, map, Feynman, and whole-book reading modes.",
      "tools": [],
      "agentic_signals": {
        "goal_intake": false,
        "refusal_gate": false,
        "verification": true,
        "loop_discipline": false,
        "close_out": false
      },
      "references": [
        "feynman.md",
        "knowledge-map.md"
      ]
    },
    {
      "name": "dossier",
      "path": "research/dossier/skills/dossier",
      "description": "Use for diligence or meeting prep on a specific company, person or organization ('prep me for a meeting with X', 'due diligence on Y'). Tests the user's stated hypothesis with balanced evidence (disconfirming_evidence_balance.py) and writes a .docx dossier.",
      "tools": [
        {
          "script": "research/dossier/skills/dossier/scripts/citation_tracker.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 research/dossier/skills/dossier/scripts/citation_tracker.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "research/dossier/skills/dossier/scripts/disconfirming_evidence_balance.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 research/dossier/skills/dossier/scripts/disconfirming_evidence_balance.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 research/dossier/skills/dossier/scripts/disconfirming_evidence_balance.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "research/dossier/skills/dossier/scripts/source_tier_classifier.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 research/dossier/skills/dossier/scripts/source_tier_classifier.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 research/dossier/skills/dossier/scripts/source_tier_classifier.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": true,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "conversation_hook_quality.md",
        "hypothesis_testing_discipline.md",
        "subject_type_source_matrix.md"
      ]
    },
    {
      "name": "grants",
      "path": "research/grants/skills/grants",
      "description": "Use for any NIH funding question ('find grants for my research', 'which NIH institute'). Maps the idea to institutes, study sections and NOSIs via RePORTER, matches mechanisms with mechanism_matcher.py and writes a .docx strategy. NIH only.",
      "tools": [
        {
          "script": "research/grants/skills/grants/scripts/citation_tracker.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 research/grants/skills/grants/scripts/citation_tracker.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "research/grants/skills/grants/scripts/fiscal_year_calculator.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 research/grants/skills/grants/scripts/fiscal_year_calculator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "research/grants/skills/grants/scripts/mechanism_matcher.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 research/grants/skills/grants/scripts/mechanism_matcher.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 research/grants/skills/grants/scripts/mechanism_matcher.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": true,
        "verification": false,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "docx_9_sections.md",
        "nih_mechanism_matching.md",
        "reporter_post_patterns.md"
      ]
    },
    {
      "name": "litreview",
      "path": "research/litreview/skills/litreview",
      "description": "Use when starting a literature review or a literature-based project. Plans the search (PICO, SPIDER) with framework_recommender.py, searches PubMed and OpenAlex with free_search.py and writes a .docx orientation guide. Single-paper lookups: query directly.",
      "tools": [
        {
          "script": "research/litreview/skills/litreview/scripts/citation_tracker.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 research/litreview/skills/litreview/scripts/citation_tracker.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "research/litreview/skills/litreview/scripts/cross_search_aggregator.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 research/litreview/skills/litreview/scripts/cross_search_aggregator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 research/litreview/skills/litreview/scripts/cross_search_aggregator.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "research/litreview/skills/litreview/scripts/framework_recommender.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 research/litreview/skills/litreview/scripts/framework_recommender.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 research/litreview/skills/litreview/scripts/framework_recommender.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "research/litreview/skills/litreview/scripts/free_search.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 research/litreview/skills/litreview/scripts/free_search.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": true,
        "verification": false,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "docx_8_sections.md",
        "framework_selection.md",
        "search_budget_allocation.md"
      ]
    },
    {
      "name": "notebooklm",
      "path": "research/notebooklm/skills/notebooklm",
      "description": "Use for anything in Google NotebookLM: querying notebooks, adding sources, generating Audio or Video Overviews, reports, flashcards or slides. Drives the browser; needs browser automation.",
      "tools": [
        {
          "script": "research/notebooklm/skills/notebooklm/scripts/action_router.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 research/notebooklm/skills/notebooklm/scripts/action_router.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 research/notebooklm/skills/notebooklm/scripts/action_router.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "research/notebooklm/skills/notebooklm/scripts/async_action_classifier.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 research/notebooklm/skills/notebooklm/scripts/async_action_classifier.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 research/notebooklm/skills/notebooklm/scripts/async_action_classifier.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "research/notebooklm/skills/notebooklm/scripts/custom_prompt_template_generator.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 research/notebooklm/skills/notebooklm/scripts/custom_prompt_template_generator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 research/notebooklm/skills/notebooklm/scripts/custom_prompt_template_generator.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": true,
        "verification": true,
        "loop_discipline": true,
        "close_out": true
      },
      "references": [
        "async_action_discipline.md",
        "browser_automation_canon.md",
        "studio_output_custom_prompts.md"
      ]
    },
    {
      "name": "patent",
      "path": "research/patent/skills/patent",
      "description": "Use for prior-art search, freedom-to-operate, patent landscape, acquisition diligence or litigation prior art. Picks the use case with sub_use_case_router.py, searches Google Patents, Espacenet and USPTO and writes a .docx; not legal advice.",
      "tools": [
        {
          "script": "research/patent/skills/patent/scripts/citation_tracker.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 research/patent/skills/patent/scripts/citation_tracker.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "research/patent/skills/patent/scripts/family_resolver.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 research/patent/skills/patent/scripts/family_resolver.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 research/patent/skills/patent/scripts/family_resolver.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "research/patent/skills/patent/scripts/sub_use_case_router.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 research/patent/skills/patent/scripts/sub_use_case_router.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 research/patent/skills/patent/scripts/sub_use_case_router.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": true,
        "verification": true,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "cpc_classification_canon.md",
        "legal_disclaimer_discipline.md",
        "sub_use_case_routing.md"
      ]
    },
    {
      "name": "pulse",
      "path": "research/pulse/skills/pulse",
      "description": "Use for what people are saying right now about a topic (trends, sentiment, complaints, tool comparisons) across Reddit, Hacker News and the web in a recent window. Returns a cited briefing with engagement signals.",
      "tools": [
        {
          "script": "research/pulse/skills/pulse/scripts/citation_tracker.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 research/pulse/skills/pulse/scripts/citation_tracker.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 research/pulse/skills/pulse/scripts/citation_tracker.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "research/pulse/skills/pulse/scripts/time_window_calculator.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 research/pulse/skills/pulse/scripts/time_window_calculator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "research/pulse/skills/pulse/scripts/topic_slug_generator.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 research/pulse/skills/pulse/scripts/topic_slug_generator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": true,
        "verification": false,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "cross_platform_synthesis.md",
        "parallel_execution_discipline.md",
        "research_pack_conventions.md"
      ]
    },
    {
      "name": "research",
      "path": "research/research/skills/research",
      "description": "Use for any research request that doesn't clearly match a research specialist ('research X', 'look into Y'). Routes with classifier.py to pulse, grants, litreview, syllabus, patent, dossier or deepread, or runs its own cited search.",
      "tools": [
        {
          "script": "research/research/skills/research/scripts/classifier.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 research/research/skills/research/scripts/classifier.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 research/research/skills/research/scripts/classifier.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "research/research/skills/research/scripts/fallback_decomposer.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 research/research/skills/research/scripts/fallback_decomposer.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 research/research/skills/research/scripts/fallback_decomposer.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "research/research/skills/research/scripts/routing_transparency_logger.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 research/research/skills/research/scripts/routing_transparency_logger.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 research/research/skills/research/scripts/routing_transparency_logger.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": true,
        "verification": false,
        "loop_discipline": true,
        "close_out": true
      },
      "references": [
        "deterministic_classification_canon.md",
        "fallback_workflow_canon.md",
        "hybrid_router_architecture.md"
      ]
    },
    {
      "name": "syllabus",
      "path": "research/syllabus/skills/syllabus",
      "description": "Use when the user shares a course syllabus or outline and wants supplementary readings. Groups topics with topic_grouper.py, finds recent peer-reviewed papers and writes a .docx with summaries and discussion questions.",
      "tools": [
        {
          "script": "research/syllabus/skills/syllabus/scripts/citation_tracker.py",
          "wired": true,
          "supports_sample": false,
          "verification": [
            {
              "cmd": "python3 research/syllabus/skills/syllabus/scripts/citation_tracker.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            }
          ]
        },
        {
          "script": "research/syllabus/skills/syllabus/scripts/discussion_question_validator.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 research/syllabus/skills/syllabus/scripts/discussion_question_validator.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 research/syllabus/skills/syllabus/scripts/discussion_question_validator.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        },
        {
          "script": "research/syllabus/skills/syllabus/scripts/topic_grouper.py",
          "wired": true,
          "supports_sample": true,
          "verification": [
            {
              "cmd": "python3 research/syllabus/skills/syllabus/scripts/topic_grouper.py --help",
              "expect_exit": 0,
              "kind": "smoke"
            },
            {
              "cmd": "python3 research/syllabus/skills/syllabus/scripts/topic_grouper.py --sample",
              "expect_exit": 0,
              "kind": "sample"
            }
          ]
        }
      ],
      "agentic_signals": {
        "goal_intake": true,
        "refusal_gate": true,
        "verification": false,
        "loop_discipline": true,
        "close_out": false
      },
      "references": [
        "applied_domain_weaving.md",
        "audience_calibration.md",
        "bundled_script_pattern.md"
      ]
    }
  ]
}
```

## scripts/goal_compiler.py (inlined — save as goal_compiler.py to run)

```python
#!/usr/bin/env python3
"""Compile a goal into a verifiable task plan against a domain harness manifest.

Deterministic keyword scoring (no LLM calls): the goal is tokenized, each skill
in the manifest is scored on name/description overlap, and the top matches
become ordered tasks — each with the verification checks the manifest recorded
for that skill and a done_when contract loop_controller.py can enforce.

Refusal gates (the harness never runs on fuzz):
  exit 3 — goal too vague (< 4 content tokens): emits forcing questions.
  exit 4 — no skill scores above --min-score: emits nearest candidates.

Usage:
  python3 goal_compiler.py --goal "audit our API design and ship an SLO" \
      --manifest assets/harnesses/engineering.json --out plan.json
  python3 goal_compiler.py --sample
"""

import argparse
import datetime
import json
import re
import sys

SCHEMA = "agent-harness/plan.v1"

STOPWORDS = {
    "a", "an", "and", "are", "as", "at", "be", "by", "can", "do", "for",
    "from", "get", "have", "how", "i", "in", "is", "it", "make", "me", "my",
    "of", "on", "or", "our", "please", "set", "should", "so", "that", "the",
    "then", "this", "to", "up", "us", "want", "we", "what", "when", "will",
    "with", "you", "your", "need", "needs", "into", "using", "use",
}

FORCING_QUESTIONS = [
    "What is the single observable outcome that means this goal is DONE "
    "(a file, a passing check, a published artifact)?",
    "Which system, repo, or artifact does the work act on?",
    "What must NOT change (constraints, no-touch zones, budgets)?",
    "Who reviews the result, and what evidence do they need to accept it?",
    "What is the deadline or iteration budget before a human takes over?",
]


def tokenize(text):
    words = re.findall(r"[a-z0-9][a-z0-9\-]+", text.lower())
    out = []
    for w in words:
        out.extend(w.split("-"))
    return [w for w in out if len(w) > 2 and w not in STOPWORDS]


def score_skill(goal_tokens, skill):
    name_tokens = set(tokenize(skill.get("name", "")))
    desc_tokens = set(tokenize(skill.get("description", "")))
    score = 0
    hits = []
    for t in set(goal_tokens):
        if t in name_tokens:
            score += 3
            hits.append(t)
        elif t in desc_tokens:
            score += 1
            hits.append(t)
    return score, sorted(hits)


def build_task(idx, skill, goal, defaults):
    checks = []
    tool_cmds = []
    for tool in skill.get("tools", []):
        tool_cmds.append("python3 %s --help  # discover flags first" % tool["script"])
        checks.extend(tool.get("verification", []))
    if not checks:
        checks.append({
            "cmd": "MANUAL: state the observable evidence that this task met "
                   "its objective; a task with no check cannot be closed, only "
                   "escalated.",
            "expect_exit": 0,
            "kind": "manual-evidence",
        })
    return {
        "id": "T%d" % idx,
        "skill": skill["name"],
        "skill_path": skill["path"],
        "objective": "Apply skill '%s' toward goal: %s" % (skill["name"], goal),
        "suggested_tools": tool_cmds,
        "verification": checks,
        "done_when": "every verification check meets expect_exit AND the "
                     "output is consistent with the task objective",
        "max_attempts": defaults.get("max_attempts_per_task", 3),
        "status": "pending",
    }


SAMPLE_PLAN = {
    "schema": SCHEMA,
    "goal": "design an SLO and error budget for the payments API",
    "domain": "engineering",
    "tasks": [{
        "id": "T1",
        "skill": "slo-architect",
        "skill_path": "engineering/slo-architect/skills/slo-architect",
        "objective": "Apply skill 'slo-architect' toward goal: design an SLO "
                     "and error budget for the payments API",
        "suggested_tools": [
            "python3 .../scripts/error_budget_calculator.py --help  # discover flags first",
        ],
        "verification": [
            {"cmd": "python3 .../error_budget_calculator.py --target 99.9 "
                    "--window-days 30", "expect_exit": 0, "kind": "sample"},
        ],
        "done_when": "every verification check meets expect_exit AND the "
                     "output is consistent with the task objective",
        "max_attempts": 3,
        "status": "pending",
    }],
    "loop": {
        "order": "sequential",
        "max_loop_iterations": 12,
        "escalate_on": ["attempts_exhausted", "no_verification_available"],
    },
    "close": {
        "requires": "all tasks verified (or explicitly waived with a reason)",
        "handoff": "loop_controller.py close emits the evidence log + summary",
    },
}


def main():
    ap = argparse.ArgumentParser(
        description="Compile a goal into a verifiable task plan from a domain "
                    "harness manifest.")
    ap.add_argument("--goal", help="The goal statement to compile.")
    ap.add_argument("--manifest", help="Path to a harness manifest JSON.")
    ap.add_argument("--max-tasks", type=int, default=5)
    ap.add_argument("--min-score", type=int, default=2,
                    help="Minimum match score for a skill to become a task.")
    ap.add_argument("--out", help="Write the plan JSON here.")
    ap.add_argument("--json", action="store_true", help="Print plan to stdout.")
    ap.add_argument("--sample", action="store_true",
                    help="Print an example plan and exit 0.")
    args = ap.parse_args()

    if args.sample:
        print(json.dumps(SAMPLE_PLAN, indent=2))
        return 0
    if not args.goal or not args.manifest:
        ap.error("--goal and --manifest are required (or use --sample)")

    goal_tokens = tokenize(args.goal)
    if len(goal_tokens) < 4:
        print(json.dumps({
            "verdict": "REFUSED-VAGUE-GOAL",
            "reason": "goal has %d content tokens (< 4); the harness never "
                      "runs on fuzz" % len(goal_tokens),
            "forcing_questions": FORCING_QUESTIONS,
        }, indent=2))
        return 3

    with open(args.manifest, encoding="utf-8") as f:
        manifest = json.load(f)
    defaults = manifest.get("loop_defaults", {})

    scored = []
    for skill in manifest.get("skills", []):
        s, hits = score_skill(goal_tokens, skill)
        if s > 0:
            scored.append((s, skill["name"], hits, skill))
    scored.sort(key=lambda x: (-x[0], x[1]))

    eligible = [x for x in scored if x[0] >= args.min_score]
    if not eligible:
        print(json.dumps({
            "verdict": "REFUSED-NO-MATCH",
            "reason": "no skill in domain '%s' scored >= %d for this goal"
                      % (manifest.get("domain"), args.min_score),
            "nearest_candidates": [
                {"skill": n, "score": s, "matched": h}
                for s, n, h, _ in scored[:5]
            ],
            "forcing_questions": FORCING_QUESTIONS[:2],
        }, indent=2))
        return 4

    tasks = [build_task(i + 1, sk, args.goal, defaults)
             for i, (_, _, _, sk) in enumerate(eligible[: args.max_tasks])]

    plan = {
        "schema": SCHEMA,
        "goal": args.goal,
        "domain": manifest.get("domain"),
        "compiled_at": datetime.datetime.now(datetime.timezone.utc)
        .strftime("%Y-%m-%dT%H:%M:%SZ"),
        "skill_match_report": [
            {"skill": n, "score": s, "matched": h} for s, n, h, _ in scored[:10]
        ],
        "tasks": tasks,
        "loop": {
            "order": "sequential",
            "max_loop_iterations": defaults.get("max_loop_iterations", 12),
            "escalate_on": defaults.get("escalate_on", ["attempts_exhausted"]),
        },
        "close": {
            "requires": "all tasks verified (or explicitly waived with a reason)",
            "handoff": "loop_controller.py close emits the evidence log + summary",
        },
    }

    out = json.dumps(plan, indent=2)
    if args.out:
        with open(args.out, "w", encoding="utf-8") as f:
            f.write(out + "\n")
        print("wrote %s (%d tasks)" % (args.out, len(tasks)), file=sys.stderr)
    if args.json or not args.out:
        print(out)
    return 0


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/harness_manifest_builder.py (inlined — save as harness_manifest_builder.py to run)

```python
#!/usr/bin/env python3
"""Build a domain harness manifest: scan a domain folder's skills and emit the
machine-readable inventory (skills, tools, verification checks, agentic signals)
that goal_compiler.py and loop_controller.py consume.

Stdlib-only. Deterministic: same tree in, same manifest out (modulo the
generated_at stamp, which --no-timestamp suppresses for diff-stable output).

Usage:
  python3 harness_manifest_builder.py --domain engineering --repo-root . --json
  python3 harness_manifest_builder.py --all --repo-root . --out-dir assets/harnesses --no-timestamp
  python3 harness_manifest_builder.py --sample
"""

import argparse
import datetime
import json
import os
import re
import sys

SCHEMA = "agent-harness/manifest.v1"

# Folders that are never skill content.
SKIP_DIRS = {".git", ".github", "node_modules", "__pycache__", ".claude-plugin",
             "expected_outputs", ".codex", ".gemini", ".hermes", ".vibe"}

# Signal regexes: cheap, static evidence that a skill already carries agentic
# structure. Matched case-insensitively against the SKILL.md body.
SIGNALS = {
    "goal_intake": r"forcing[- ]question|before starting|intake|clarify(?:ing)? question",
    "refusal_gate": r"refus(?:e|al)|exit(?:s|ed)? (?:code )?[1-9]|hard rule|NO-GO",
    "verification": r"verif(?:y|ication|iable)|checklist|--sample|exit 0|definition of done",
    "loop_discipline": r"\bretry\b|\biterat(?:e|ion)|stop condition|max attempts|budget|until",
    "close_out": r"close[- ]?(?:the[- ])?loop|handoff|hand-off|state persist|done when|completion",
}

LOOP_DEFAULTS = {
    "max_attempts_per_task": 3,
    "max_loop_iterations": 12,
    "escalate_on": [
        "attempts_exhausted",
        "no_verification_available",
        "destructive_or_irreversible_action",
        "goal_drift_detected",
    ],
}


def read_text(path):
    try:
        with open(path, encoding="utf-8", errors="replace") as f:
            return f.read()
    except OSError:
        return ""


def truncate_words(text, limit):
    """Cap at `limit` chars, cutting on a word boundary with an ellipsis marker."""
    if len(text) <= limit:
        return text
    cut = text[:limit - 2]
    if " " in cut:
        cut = cut.rsplit(" ", 1)[0]
    return cut.rstrip(",;:") + " …"


def parse_frontmatter(text):
    """Extract name/description from YAML frontmatter without a YAML dep."""
    meta = {"name": "", "description": ""}
    if not text.startswith("---"):
        return meta
    end = text.find("\n---", 3)
    if end == -1:
        return meta
    block = text[3:end]
    m = re.search(r"^name:\s*(.+)$", block, re.MULTILINE)
    if m:
        meta["name"] = m.group(1).strip().strip("\"'")
    m = re.search(r"^description:\s*(.+)$", block, re.MULTILINE)
    if m:
        desc = m.group(1).strip()
        # Fold simple multi-line continuations (indented lines).
        idx = block.find(m.group(0)) + len(m.group(0))
        for line in block[idx:].splitlines():
            if line.startswith(("  ", "\t")) and not re.match(r"^\s*\w+:", line):
                desc += " " + line.strip()
            elif line.strip():
                break
        meta["description"] = desc.strip().strip("\"'")
    return meta


def find_skills(domain_path):
    """Yield (skill_dir, skill_md_path) for every SKILL.md under the domain."""
    hits = []
    for root, dirs, files in os.walk(domain_path):
        dirs[:] = sorted(d for d in dirs if d not in SKIP_DIRS)
        if "SKILL.md" in files:
            hits.append((root, os.path.join(root, "SKILL.md")))
    return sorted(hits)


def scan_skill(skill_dir, skill_md, repo_root):
    text = read_text(skill_md)
    meta = parse_frontmatter(text)
    body = text.lower()
    rel_dir = os.path.relpath(skill_dir, repo_root)

    tools = []
    scripts_dir = os.path.join(skill_dir, "scripts")
    script_paths = []
    if os.path.isdir(scripts_dir):
        for fn in sorted(os.listdir(scripts_dir)):
            if fn.endswith(".py"):
                script_paths.append(os.path.join(scripts_dir, fn))
    # Root-level scripts (older layout).
    for fn in sorted(os.listdir(skill_dir)):
        if fn.endswith(".py"):
            script_paths.append(os.path.join(skill_dir, fn))

    for sp in script_paths:
        rel = os.path.relpath(sp, repo_root)
        src = read_text(sp)
        tools.append({
            "script": rel,
            "wired": os.path.basename(sp) in text,
            "supports_sample": "--sample" in src,
            "verification": build_checks(rel, src),
        })

    signals = {k: bool(re.search(rx, body)) for k, rx in SIGNALS.items()}
    return {
        "name": meta["name"] or os.path.basename(skill_dir),
        "path": rel_dir,
        "description": truncate_words(meta["description"], 600),
        "tools": tools,
        "agentic_signals": signals,
        "references": sorted(os.listdir(os.path.join(skill_dir, "references")))
        if os.path.isdir(os.path.join(skill_dir, "references")) else [],
    }


def build_checks(rel_script, src):
    checks = [{"cmd": "python3 %s --help" % rel_script, "expect_exit": 0,
               "kind": "smoke"}]
    if "--sample" in src:
        checks.append({"cmd": "python3 %s --sample" % rel_script,
                       "expect_exit": 0, "kind": "sample"})
    return checks


def build_manifest(domain_path, repo_root, timestamp=True):
    domain = os.path.relpath(domain_path, repo_root)
    skills = [scan_skill(d, s, repo_root) for d, s in find_skills(domain_path)]
    manifest = {
        "schema": SCHEMA,
        "domain": domain,
        "skill_count": len(skills),
        "loop_defaults": LOOP_DEFAULTS,
        "skills": skills,
    }
    if timestamp:
        manifest["generated_at"] = (
            datetime.datetime.now(datetime.timezone.utc)
            .strftime("%Y-%m-%dT%H:%M:%SZ"))
    return manifest


SAMPLE_MANIFEST = {
    "schema": SCHEMA,
    "domain": "engineering",
    "skill_count": 1,
    "loop_defaults": LOOP_DEFAULTS,
    "skills": [{
        "name": "slo-architect",
        "path": "engineering/slo-architect/skills/slo-architect",
        "description": "Design SLOs/SLIs and error budgets per the Google SRE Workbook...",
        "tools": [{
            "script": "engineering/slo-architect/skills/slo-architect/scripts/error_budget_calculator.py",
            "wired": True,
            "supports_sample": True,
            "verification": [
                {"cmd": "python3 .../error_budget_calculator.py --help",
                 "expect_exit": 0, "kind": "smoke"},
                {"cmd": "python3 .../error_budget_calculator.py --sample",
                 "expect_exit": 0, "kind": "sample"},
            ],
        }],
        "agentic_signals": {
            "goal_intake": True, "refusal_gate": True, "verification": True,
            "loop_discipline": True, "close_out": True,
        },
        "references": ["slo_canon.md"],
    }],
}


def main():
    ap = argparse.ArgumentParser(
        description="Scan a domain folder and emit its agent-harness manifest.")
    ap.add_argument("--domain", action="append", default=[],
                    help="Domain folder relative to --repo-root (repeatable).")
    ap.add_argument("--all", action="store_true",
                    help="Build manifests for every top-level domain folder "
                         "containing at least one SKILL.md.")
    ap.add_argument("--repo-root", default=".")
    ap.add_argument("--out-dir", help="Write <domain>.json per domain here.")
    ap.add_argument("--json", action="store_true",
                    help="Print manifest(s) to stdout as JSON.")
    ap.add_argument("--no-timestamp", action="store_true",
                    help="Omit generated_at for diff-stable committed manifests.")
    ap.add_argument("--sample", action="store_true",
                    help="Print an example manifest and exit 0.")
    args = ap.parse_args()

    if args.sample:
        print(json.dumps(SAMPLE_MANIFEST, indent=2))
        return 0

    repo_root = os.path.abspath(args.repo_root)
    targets = list(args.domain)
    if args.all:
        for entry in sorted(os.listdir(repo_root)):
            p = os.path.join(repo_root, entry)
            if (os.path.isdir(p) and entry not in SKIP_DIRS
                    and not entry.startswith(".")
                    and find_skills(p)):
                targets.append(entry)
    if not targets:
        ap.error("provide --domain, --all, or --sample")

    results = []
    for t in sorted(set(targets)):
        dp = os.path.join(repo_root, t)
        if not os.path.isdir(dp):
            print("ERROR: no such domain folder: %s" % t, file=sys.stderr)
            return 2
        manifest = build_manifest(dp, repo_root, timestamp=not args.no_timestamp)
        results.append(manifest)
        if args.out_dir:
            os.makedirs(args.out_dir, exist_ok=True)
            slug = t.rstrip("/").replace(os.sep, "-")
            out = os.path.join(args.out_dir, "%s.json" % slug)
            with open(out, "w", encoding="utf-8") as f:
                json.dump(manifest, f, indent=2, sort_keys=False)
                f.write("\n")
            print("wrote %s (%d skills)" % (out, manifest["skill_count"]),
                  file=sys.stderr)

    if args.json or not args.out_dir:
        print(json.dumps(results if len(results) > 1 else results[0], indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/loop_controller.py (inlined — save as loop_controller.py to run)

```python
#!/usr/bin/env python3
"""JSON-backed loop state machine: the harness's execute→verify→close enforcer.

Takes the plan from goal_compiler.py and drives a bounded loop. The agent asks
`next` for a directive, does the work, then `record`s the outcome with an exit
code. The controller enforces the discipline the agent must not be trusted to
enforce on itself:

  * a task is only VERIFIED by recording a passing verify phase — never by
    recording execution success alone (no verification theater);
  * failed attempts increment a counter; at max_attempts the task ESCALATES
    to a human instead of retrying forever;
  * a global iteration cap bounds the whole loop;
  * `close` refuses (exit 4) while any task is unverified and unwaived.

Task states: pending → in_progress → verifying → verified
                    ↘ (failure at cap) escalated        ↘ waived (close-time, with reason)

Exit codes: 0 ok · 2 escalation required · 4 close refused · 5 iteration cap ·
6 invalid transition/state.

Usage:
  python3 loop_controller.py init --plan plan.json --state state.json
  python3 loop_controller.py next --state state.json
  python3 loop_controller.py record --state state.json --task T1 --phase execute --exit-code 0
  python3 loop_controller.py record --state state.json --task T1 --phase verify --exit-code 0 --evidence "error_budget_calculator exit 0; 43.2min budget"
  python3 loop_controller.py close --state state.json
  python3 loop_controller.py --sample   # in-memory demo of a full loop
"""

import argparse
import datetime
import json
import os
import subprocess
import sys
import tempfile

STATE_SCHEMA = "agent-harness/state.v1"
CHECK_TIMEOUT_S = 120


def now():
    return datetime.datetime.now(datetime.timezone.utc).strftime(
        "%Y-%m-%dT%H:%M:%SZ")


def load(path):
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def save(state, path):
    """Atomic write (temp file + os.replace) so a crashed run never leaves a
    half-written state file."""
    d = os.path.dirname(os.path.abspath(path)) or "."
    fd, tmp = tempfile.mkstemp(dir=d, prefix=".harness-state-")
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            json.dump(state, f, indent=2)
            f.write("\n")
        os.replace(tmp, path)
    except BaseException:
        if os.path.exists(tmp):
            os.unlink(tmp)  # noqa: SEC-AUDITOR (removes its own temp file after a failed atomic write)
        raise


def emit(obj, code=0):
    print(json.dumps(obj, indent=2))
    return code


def cmd_init(args):
    plan = load(args.plan)
    state = {
        "schema": STATE_SCHEMA,
        "goal": plan.get("goal"),
        "domain": plan.get("domain"),
        "plan_file": args.plan,
        "created_at": now(),
        "iteration": 0,
        "max_loop_iterations": plan.get("loop", {}).get("max_loop_iterations", 12),
        "status": "open",
        "tasks": [{
            "id": t["id"],
            "skill": t.get("skill"),
            "objective": t.get("objective"),
            "verification": t.get("verification", []),
            "max_attempts": t.get("max_attempts", 3),
            "attempts": 0,
            "status": "pending",
            "evidence": [],
        } for t in plan.get("tasks", [])],
    }
    if not state["tasks"]:
        return emit({"error": "plan has no tasks"}, 6)
    save(state, args.state)
    return emit({"initialized": args.state, "tasks": len(state["tasks"]),
                 "max_loop_iterations": state["max_loop_iterations"]})


def directive(state):
    if state["status"] == "closed":
        return {"action": "done", "detail": "loop already closed"}, 0
    if state["iteration"] >= state["max_loop_iterations"]:
        return {"action": "escalate",
                "detail": "global iteration cap (%d) reached — hand the loop "
                          "to a human with the evidence log"
                          % state["max_loop_iterations"]}, 5
    for t in state["tasks"]:
        if t["status"] == "escalated":
            return {"action": "escalate", "task": t["id"],
                    "detail": "task %s exhausted %d attempts; a human must "
                              "review the evidence log before the loop may "
                              "continue" % (t["id"], t["max_attempts"])}, 2
    for t in state["tasks"]:
        if t["status"] in ("pending", "in_progress"):
            return {"action": "execute", "task": t["id"],
                    "objective": t["objective"],
                    "attempt": t["attempts"] + 1,
                    "max_attempts": t["max_attempts"],
                    "then": "record --phase execute --exit-code <code>"}, 0
        if t["status"] == "verifying":
            return {"action": "verify", "task": t["id"],
                    "checks": t["verification"],
                    "rule": "run every check; ALL must meet expect_exit; then "
                            "record --phase verify with the worst exit code "
                            "and an --evidence line naming what you observed"}, 0
    return {"action": "close",
            "detail": "all tasks verified — run `close` to emit the handoff"}, 0


def cmd_next(args):
    state = load(args.state)
    d, code = directive(state)
    return emit(d, code)


def cmd_record(args):
    state = load(args.state)
    if state["status"] == "closed":
        return emit({"error": "loop is closed; no further records accepted"}, 6)
    task = next((t for t in state["tasks"] if t["id"] == args.task), None)
    if task is None:
        return emit({"error": "unknown task %s" % args.task}, 6)
    if task["status"] in ("verified", "escalated"):
        return emit({"error": "task %s is %s; recording on it is invalid"
                     % (task["id"], task["status"])}, 6)

    state["iteration"] += 1
    entry = {"at": now(), "phase": args.phase, "exit_code": args.exit_code,
             "attempt": task["attempts"] + 1}
    if args.evidence:
        entry["evidence"] = args.evidence
    task["evidence"].append(entry)

    ok = args.exit_code == 0
    if args.phase == "execute":
        if ok:
            task["status"] = "verifying"
            result = {"task": task["id"], "status": "verifying",
                      "next": "run the verification checks, then record "
                              "--phase verify"}
            code = 0
        else:
            code, result = _fail(task)
    else:  # verify
        if task["status"] != "verifying":
            return emit({"error": "task %s is not awaiting verification "
                                  "(status=%s); execute must succeed first"
                         % (task["id"], task["status"])}, 6)
        if ok:
            if not args.evidence:
                return emit({"error": "a passing verify record requires "
                                      "--evidence naming what was observed "
                                      "(no verification theater)"}, 6)
            task["status"] = "verified"
            result = {"task": task["id"], "status": "verified"}
            code = 0
        else:
            code, result = _fail(task)

    save(state, args.state)
    d, dcode = directive(state)
    result["directive"] = d
    return emit(result, code if code != 0 else dcode)


def _fail(task):
    task["attempts"] += 1
    if task["attempts"] >= task["max_attempts"]:
        task["status"] = "escalated"
        return 2, {"task": task["id"], "status": "escalated",
                   "detail": "attempts exhausted (%d/%d) — escalate to a human"
                             % (task["attempts"], task["max_attempts"])}
    task["status"] = "pending"
    return 0, {"task": task["id"], "status": "pending",
               "detail": "attempt %d/%d failed — change the approach before "
                         "retrying (same command + same input = same failure)"
                         % (task["attempts"], task["max_attempts"])}


def cmd_verify(args):
    """Run the task's executable verification checks via subprocess — the
    controller adjudicates pass/fail itself instead of trusting a recorded
    exit code (reward-hacking guard)."""
    state = load(args.state)
    task = next((t for t in state["tasks"] if t["id"] == args.task), None)
    if task is None:
        return emit({"error": "unknown task %s" % args.task}, 6)
    if task["status"] != "verifying":
        return emit({"error": "task %s is not awaiting verification "
                              "(status=%s); execute must succeed first"
                     % (task["id"], task["status"])}, 6)

    runnable = [c for c in task["verification"]
                if c.get("kind") != "manual-evidence"]
    results = []
    worst = 0
    for chk in runnable:
        try:
            proc = subprocess.run(
                chk["cmd"], shell=True, cwd=args.cwd,
                capture_output=True, text=True, timeout=CHECK_TIMEOUT_S)
            rc = proc.returncode
            tail = (proc.stdout + proc.stderr).strip().splitlines()[-3:]
        except subprocess.TimeoutExpired:
            rc, tail = 124, ["TIMEOUT after %ss" % CHECK_TIMEOUT_S]
        passed = rc == chk.get("expect_exit", 0)
        results.append({"cmd": chk["cmd"], "exit": rc, "passed": passed,
                        "tail": tail})
        if not passed:
            worst = 1

    state["iteration"] += 1
    task["evidence"].append({"at": now(), "phase": "verify-run",
                             "checks": results, "attempt": task["attempts"] + 1})

    manual = [c for c in task["verification"]
              if c.get("kind") == "manual-evidence"]
    if worst == 0 and runnable and not manual:
        task["status"] = "verified"
        result = {"task": task["id"], "status": "verified",
                  "checks_run": len(results)}
        code = 0
    elif worst == 0 and manual:
        result = {"task": task["id"], "status": "verifying",
                  "checks_run": len(results),
                  "detail": "executable checks pass; a manual-evidence check "
                            "remains — record --phase verify --exit-code 0 "
                            "--evidence '<what you observed>' to finish"}
        code = 0
    elif not runnable:
        result = {"task": task["id"], "status": "verifying",
                  "detail": "no executable checks; record --phase verify "
                            "with --evidence instead"}
        code = 0
    else:
        code, result = _fail(task)
        result["failed_checks"] = [r for r in results if not r["passed"]]

    save(state, args.state)
    d, dcode = directive(state)
    result["directive"] = d
    return emit(result, code if code != 0 else dcode)


def cmd_close(args):
    state = load(args.state)
    waivers = dict(zip(args.waive or [], args.reason or []))
    if (args.waive or []) and len(args.waive) != len(args.reason or []):
        return emit({"error": "every --waive needs a matching --reason"}, 6)
    blocking = []
    for t in state["tasks"]:
        if t["status"] == "verified":
            continue
        if t["id"] in waivers:
            t["status"] = "waived"
            t["waive_reason"] = waivers[t["id"]]
            continue
        blocking.append({"task": t["id"], "status": t["status"]})
    if blocking:
        return emit({"verdict": "CLOSE-REFUSED",
                     "blocking": blocking,
                     "rule": "close requires every task verified, or waived "
                             "with --waive <id> --reason <why>"}, 4)
    state["status"] = "closed"
    state["closed_at"] = now()
    save(state, args.state)
    return emit({
        "verdict": "CLOSED",
        "goal": state["goal"],
        "iterations_used": state["iteration"],
        "handoff": {
            "tasks": [{"id": t["id"], "skill": t["skill"],
                       "status": t["status"],
                       "evidence": t["evidence"][-1] if t["evidence"] else None,
                       "waive_reason": t.get("waive_reason")}
                      for t in state["tasks"]],
        },
    })


def cmd_status(args):
    state = load(args.state)
    return emit({
        "goal": state["goal"], "status": state["status"],
        "iteration": "%d/%d" % (state["iteration"],
                                state["max_loop_iterations"]),
        "tasks": [{"id": t["id"], "status": t["status"],
                   "attempts": "%d/%d" % (t["attempts"], t["max_attempts"])}
                  for t in state["tasks"]],
    })


def run_sample():
    """In-memory demo: two tasks, one verify failure, retry, verified close."""
    import tempfile, os  # noqa: E401
    tmp = tempfile.mkdtemp(prefix="harness-demo-")
    plan_path = os.path.join(tmp, "plan.json")
    state_path = os.path.join(tmp, "state.json")
    plan = {
        "schema": "agent-harness/plan.v1",
        "goal": "demo: ship a verified change",
        "domain": "engineering",
        "tasks": [
            {"id": "T1", "skill": "demo-skill",
             "objective": "make the change",
             "verification": [{"cmd": "true", "expect_exit": 0,
                               "kind": "smoke"}], "max_attempts": 3},
        ],
        "loop": {"max_loop_iterations": 12},
    }
    with open(plan_path, "w") as f:
        json.dump(plan, f)
    steps = [
        ["init", "--plan", plan_path, "--state", state_path],
        ["next", "--state", state_path],
        ["record", "--state", state_path, "--task", "T1",
         "--phase", "execute", "--exit-code", "0"],
        ["record", "--state", state_path, "--task", "T1",
         "--phase", "verify", "--exit-code", "1",
         "--evidence", "check failed: unexpected output"],
        ["record", "--state", state_path, "--task", "T1",
         "--phase", "execute", "--exit-code", "0"],
        ["record", "--state", state_path, "--task", "T1",
         "--phase", "verify", "--exit-code", "0",
         "--evidence", "smoke check exit 0, output matches objective"],
        ["close", "--state", state_path],
    ]
    for s in steps:
        print("\n$ loop_controller.py " + " ".join(s))
        code = main(s)
        print("(exit %d)" % code)
    return 0


def build_parser():
    ap = argparse.ArgumentParser(
        description="Bounded execute→verify→close loop state machine for the "
                    "agent-harness skill.")
    ap.add_argument("--sample", action="store_true",
                    help="Run an in-memory demo loop and exit 0.")
    sub = ap.add_subparsers(dest="cmd")
    p = sub.add_parser("init", help="Create a state file from a plan.")
    p.add_argument("--plan", required=True)
    p.add_argument("--state", required=True)
    p = sub.add_parser("next", help="Emit the next directive.")
    p.add_argument("--state", required=True)
    p = sub.add_parser("record", help="Record an execute/verify outcome.")
    p.add_argument("--state", required=True)
    p.add_argument("--task", required=True)
    p.add_argument("--phase", required=True, choices=["execute", "verify"])
    p.add_argument("--exit-code", required=True, type=int)
    p.add_argument("--evidence", help="What was observed (required to pass verify).")
    p = sub.add_parser("verify", help="Run the task's executable checks via "
                                      "subprocess and adjudicate them.")
    p.add_argument("--state", required=True)
    p.add_argument("--task", required=True)
    p.add_argument("--cwd", default=".",
                   help="Working directory for check commands (repo root).")
    p = sub.add_parser("close", help="Close the loop (refuses if unverified).")
    p.add_argument("--state", required=True)
    p.add_argument("--waive", action="append",
                   help="Task id to waive (repeatable; requires --reason).")
    p.add_argument("--reason", action="append",
                   help="Reason for the matching --waive (repeatable).")
    p = sub.add_parser("status", help="Summarize loop state.")
    p.add_argument("--state", required=True)
    return ap


def main(argv=None):
    ap = build_parser()
    args = ap.parse_args(argv)
    if args.sample:
        return run_sample()
    if not args.cmd:
        ap.print_help()
        return 0
    return {"init": cmd_init, "next": cmd_next, "record": cmd_record,
            "verify": cmd_verify, "close": cmd_close,
            "status": cmd_status}[args.cmd](args)


if __name__ == "__main__":
    sys.exit(main())
```
