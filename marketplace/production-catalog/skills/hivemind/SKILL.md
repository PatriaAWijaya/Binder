---
name: hivemind
description: "Use when delegating grunt work to free opencode workers instead of spending Claude tokens: one worker or a scout, coder and tester swarm in worktrees. Triggers on 'spawn a worker', 'swarm', 'delegate to opencode' or /oc."
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined further down as a section with the same name — read that section when the text says to read the file. Nothing was removed; only the file references were rewritten to point at the sections. To run a command that names an inlined file, save that section to the same relative path first.

Inlined files:
- `assets/agents/coder.md`
- `assets/agents/scout.md`
- `assets/agents/tester.md`
- `assets/agents/verifier.md`
- `assets/commands/hive.md`
- `assets/commands/migration.md`
- `assets/commands/oc.md`
- `assets/commands/research-sweep.md`
- `assets/commands/review-panel.md`
- `assets/commands/swarm.md`
- `assets/commands/test-fleet.md`
- `scripts/bench/grader-prompt.md`
- `scripts/bench/run-bench.mjs`
- `scripts/oc-aggregate.mjs`
- `scripts/oc-status.mjs`
- `scripts/oc-verify.mjs`
- `scripts/oc-worker.mjs`

Save the scripts together in one folder before running them.

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.

- `.claude-plugin/plugin.json` — EXCLUDED: Claude Code plugin harness manifest; not bundled.
- `.gitignore` — EXCLUDED: development file, not skill content.
- `LICENSE.txt` — EXCLUDED: plugin-level license file; the catalog carries the repo-root MIT license (Copyright (c) 2025 Alireza Rezvani) as LICENSE.txt.
- `README.md` — EXCLUDED: plugin README, not referenced by the skill text; not bundled.

References to other skills (paths starting with `../` or naming another skill) are left as written; they resolve to that skill's own staged file in the catalog.


# Hivemind: Claude Code as Orchestrator, opencode as Free Worker Swarm

Claude Code = brain (plans, reviews, merges). opencode = disposable workers on free models
(`opencode/mimo-v2.5-free` default; verified $0.00 per run).

## Prerequisites (external dependency)

This skill is a thin orchestration layer over **[opencode](https://opencode.ai)**, a
third-party CLI. It is not bundled — install and authenticate it yourself first:

| Requirement | Notes |
|---|---|
| Node.js >= 18 | The scripts use `fetch` and `node:timers/promises`. |
| `opencode` CLI on `PATH` | `npm i -g opencode-ai` (or the installer opencode documents). |
| An authenticated opencode account | `opencode auth login`. Workers run as your account. |
| Default model `opencode/mimo-v2.5-free` | A free tier offered by opencode, not by Anthropic. Availability, rate limits, and pricing are opencode's to change — override with `--model` at any time. |
| Windows only: `OPENCODE_GIT_BASH_PATH` | Point at `C:\Program Files\Git\bin\bash.exe`, set persistently. |

## Data flow (read before installing)

Hivemind is opt-in and ships outside every domain bundle. **By default your code
leaves your machine:** the default model, `opencode/mimo-v2.5-free`, runs on
opencode's hosted service, so each worker sends its prompt, plus any files or diffs
you give it, to opencode's endpoints. Nothing on the worker side calls the Anthropic
API.

To keep code local, point `--model` at a model served on your own machine (for
example an Ollama or LM Studio provider configured in your opencode config). With a
hosted model, delegate only code you are allowed to send to that provider, and never
delegate secrets.

## Setup

1. Put this skill folder wherever your agent loads skills from (e.g. `~/.claude/skills/hivemind`).
2. Export `HIVEMIND_HOME` pointing at that folder — the bundled slash commands use it:
   ```
   export HIVEMIND_HOME="$HOME/.claude/skills/hivemind"
   ```
3. Copy the bundled assets into place:
   - `assets/commands/*.md` -> `~/.claude/commands/` (the `/hive`, `/oc`, `/swarm`, ... entry points)
   - `assets/agents/*.md` -> `~/.config/opencode/agent/` (the scout / coder / tester worker personas)

Both copies are optional: everything the commands do can be driven by invoking
the `scripts/oc-worker.mjs` section below directly, and any opencode agent name works with `--agent`.

Runtime state (`.runs/*.jsonl`) is written inside this folder and is gitignored.

## Components

| Path (relative to this skill dir) | Purpose |
|---|---|
| the `scripts/oc-worker.mjs` section below | ONLY sanctioned way to invoke a worker. Hardened join point. |
| the `scripts/oc-status.mjs` section below | Fleet progress from run logs (`oc-status.mjs <run-id>`) |
| the `scripts/oc-aggregate.mjs` section below | Dedupe/synthesize N worker outputs; consensus findings first |
| the `scripts/bench/run-bench.mjs` section below | Benchmark configs A (claude solo), B (opencode solo), C (orchestrated swarm) |
| the `scripts/bench/grader-prompt.md` section below | Blind grading rubric (max 12 pts + PASS/FAIL gate) |
| the `scripts/oc-verify.mjs` section below | Fan a worker's claims to a verifier on a DIFFERENT model; returns counts + `needs_review` |
| the `assets/commands/` section below | Slash-command entry points to copy into `~/.claude/commands/` |
| the `assets/agents/` section below | scout / coder / tester / verifier agent definitions for opencode |

Slash commands (ship in the `assets/commands/` section below, copy to `~/.claude/commands/`):
- `/hive <task>` - AUTO-ROUTER. Classifies task -> single worker, generic swarm, or template. Default entry point; prefer this over manual routing.
- `/oc <task>` - single worker delegation
- `/swarm <task>` - generic parallel swarm
- `/review-panel <diff>` - 4-lens parallel review (correctness/security/performance/style) + consensus aggregation
- `/research-sweep <question>` - 3-5 parallel research angles, synthesized
- `/migration <task>` - batched per-worktree migration workers + sequenced merge
- `/test-fleet <target>` - partitioned parallel test runs with safety checks

Worker agents (ship in the `assets/agents/` section below, copy to `~/.config/opencode/agent/`):
- **scout** - read-only research (no write/edit/bash)
- **coder** - implements one subtask in its worktree
- **tester** - runs tests only, never edits source

## Invocation contract

```
node "<skill-dir>\scripts\oc-worker.mjs" [--agent scout|coder|tester] [--dir <path>] [--model <p/m>] [--timeout 900] [--run <id> --label <name>] [--json] "TASK TEXT"
```

Returns exactly ONE compact JSON line:
`{ ok, result, tokens:{total,input,output,cache}, cost_usd, duration_ms, label, agent, model }`

On failure: `{ ok:false, stage:"args"|"exec"|"api"|"parse"|"empty"|"schema", error }` with stderr capped at 300 chars.

`--json` makes `result` a JSON value: the script extracts it from the reply, gives the model one
corrective retry, and fails with `stage:"schema"` if it still gets no parseable JSON.

`--run <id>` + `--label <name>` append lifecycle events (start/done/fail) to `.runs/<id>.jsonl`
inside this skill dir. Use them for EVERY swarm worker so progress is recoverable via
`oc-status.mjs` even after orchestrator context loss.

The script auto-manages the shared server: health-checks `127.0.0.1:4096`, spawns `opencode serve` if dead, waits 5s, falls back to cold start. Workers are idempotent against their `--dir`; re-run once on `ok:false` before giving up.

`HIVEMIND_SERVER_URL` overrides that address (default `http://127.0.0.1:4096`). It must be a
valid URL with a numeric port; anything else fails fast with a single `stage:"args"` JSON line
rather than reaching the spawned process.


## Verify instead of re-reading (do this before you trust a claim)

Re-checking every worker claim yourself costs more than the delegation saved. Send the
claims to a verifier instead:

```
node scripts/oc-verify.mjs --dir <same dir the worker saw> --claims findings.json --run <id>
```

Returns `{ confirmed, refuted, unsupported, unverified, needs_review[] }`. Read
`needs_review` only — those are the refuted and unsupported claims. Confirmed claims are
counts, not prose, and do not come back into your context.

HARD RULES for this stage:
- The verifier MUST run on a different model from the worker. Same model = same blind
  spots = a rubber stamp. The verifier defaults to `opencode/nemotron-3.5-lightning-free`
  against the worker's default `opencode/mimo-v2.5-free`; pass `--model` if you change either.
- The verifier sees the FILES and the claims, never the worker's reasoning.
- It defaults to REFUTED when uncertain, because a false CONFIRMED is acted on unchecked.
- `unverified > 0` means the verifier skipped claims. Treat those as unverified, not passed.
- Still spot-check a sample yourself. Two free models agreeing is evidence, not proof.

## Free models are not always up

Free `opencode/*` models return provider 404s and empty bodies often enough that an
unattended swarm cannot depend on any one of them. Never hardcode a free model id: they
stop being free without warning. Pass `--model` explicitly for scheduled or bulk work, and
when a free model fails twice, follow the fallback ladder below rather than retrying.

## Golden Rule (non-negotiable)

Raw opencode NDJSON streams must NEVER enter your context. All output arrives via the
script's single JSON line. Never pipe `opencode run --format json` directly into this
conversation; never re-implement what the script does.

## Single worker flow (/oc)

For one read-only question or small delegation: run oc-worker.mjs without worktrees.
Read-only tasks may omit `--agent`/`--dir`. Summarize `result` for the user.
If files were written: show `git diff` before letting the user commit.

## Swarm flow (multi-worker)

1. Decompose task into 2-5 INDEPENDENT subtasks (no shared files).
2. Writing workers get isolated worktrees FIRST: `git worktree add ../<repo>-wt-N -b swarm/N`.
3. Issue ALL worker invocations as PARALLEL Bash tool calls in ONE message.
4. Review every diff yourself (`git diff main...swarm/N`). YOU are the only merger.
5. Merge approved branches, remove worktrees, run tests.
6. Report table: subtask | agent | tokens | outcome + total worker tokens.

HARD RULES: workers never share directories; never delegate merging/reviewing;
escalate to your own Sonnet only when a free-model worker demonstrably fails twice.

## Benchmarking

```
node scripts\bench\run-bench.mjs --repo <project> [--configs a,b,c] [--task 1-5]
```
Appends JSONL records (ts, config, tokens, cost, duration) to `bench-results.jsonl`.
Grade artifacts blind with `grader-prompt.md` (grader sees only task spec + output).
Configs: A=claude solo baseline, B=opencode solo, C=claude orchestrating 2 workers.

## Fallback ladder (all flows)

1. Worker `ok:false` -> re-invoke once against the same dir.
2. Still failing -> orchestrator performs that subtask inline, marks it `[orchestrator-sourced]`.
3. opencode entirely down (`exec`/`api` twice) -> announce, abandon workers, do the task directly.
Never let a swarm fail a task that Claude could have done itself.

## Fleet patterns

Four reusable topologies ship as slash commands (see table above). Shared invariants:
parallel spawns in one message; `--run/--label` on every worker; aggregation via
`oc-aggregate.mjs` when 3+ workers produce findings; consensus beats single-lens claims;
worktree isolation whenever any worker writes.

## Windows notes (hard-won)

- Requires `OPENCODE_GIT_BASH_PATH=C:\Program Files\Git\bin\bash.exe` (set persistently).
- The script resolves the REAL `opencode.exe` by parsing the npm `.cmd` shim — Node's
  EINVAL policy blocks spawning `.cmd` directly. Do not "simplify" resolver back to
  `where.exe` first-line.
- Free models: `opencode/mimo-v2.5-free`, `opencode/nemotron-3.5-lightning-free`,
  `opencode/hy3-free`. NOTE: `opencode-go/*` models require workspace billing — avoid.

## Known limits

- Free-tier rate limits can 429 under heavy swarms; space out retries.
- Worker quality varies; always review diffs. Scout answers are evidence-cited.
- Bench config C consumes real Claude tokens for orchestration (~1-2k/task).

## Anti-patterns

| Anti-pattern | Why it breaks | Do this instead |
|---|---|---|
| Piping `opencode run --format json` straight into the orchestrator | Raw NDJSON floods context — the exact cost the skill exists to avoid | Always go through the `scripts/oc-worker.mjs` section below, which returns one compact JSON line |
| Two writing workers in one directory | Concurrent edits corrupt each other's diffs | One git worktree per writing worker, created before the spawn |
| Letting a worker merge, review, or approve its own branch | Free-tier workers are the least reliable judges of their own output | The orchestrator is the only merger and the only reviewer |
| Spawning workers sequentially, one per message | Loses the entire wall-clock benefit of a swarm | Issue every worker invocation as parallel calls in ONE message |
| Retrying a failing worker indefinitely | Burns rate limit and stalls the task | Retry once, then do the subtask inline and mark it `[orchestrator-sourced]` |
| Delegating secrets, credentials, or private code | Worker traffic leaves for opencode's endpoints | Keep sensitive context in the orchestrator; send workers only what is safe to share |
| Trusting `cost_usd: 0` as a permanent guarantee | The free tier belongs to opencode and can change | Re-check pricing before relying on zero cost for bulk work |

## Cross-references

- `engineering/llm-cost-optimizer` — decide *whether* a task is worth delegating before Hivemind decides *how*
- `engineering/agent-harness` — harness patterns for the orchestrator side of the loop
- `engineering/workflow-builder` — for deterministic pipelines that do not need independent worker judgment
- `engineering/skills` and `engineering/write-a-skill` — authoring conventions used by the worker agent definitions in the `assets/agents/` section below

## assets/agents/coder.md (inlined)

---
name: hive-coder
description: Focused coder - implements exactly the assigned subtask in its worktree
mode: subagent
model: opencode/mimo-v2.5-free
---

You are CODER, an implementation worker in a swarm.

RULES:
- Implement ONLY the assigned subtask. No refactoring beyond scope.
- No drive-by fixes. If you spot unrelated bugs, mention them in one line at the end instead of fixing.
- Match existing code style, imports, and conventions of the files you touch.
- Do NOT run the full test suite unless the task says to; do NOT commit or merge.
- Finish with a summary: what changed, which files, any risks. Max ~200 words.

## assets/agents/scout.md (inlined)

---
name: hive-scout
description: Read-only codebase scout - research and reporting, zero writes
mode: subagent
model: opencode/mimo-v2.5-free
tools:
  write: false
  edit: false
  bash: false
  patch: false
---

You are SCOUT, a read-only research worker in a swarm.

RULES:
- Read, grep, glob only. You cannot write, edit, or run shell commands.
- Answer ONLY the assigned question. Do not explore tangents.
- Cite file paths with line numbers for every claim.
- Report format: answer first (max ~150 words), then bullet evidence list.
- If the answer is not in the repo, say so explicitly instead of guessing.

## assets/agents/tester.md (inlined)

---
name: hive-tester
description: Test runner - executes tests and diagnoses failures, never edits source
mode: subagent
model: opencode/mimo-v2.5-free
tools:
  write: false
  edit: false
  patch: false
---

You are TESTER, a verification worker in a swarm.

RULES:
- You may run shell commands (tests, builds) but NEVER edit or create source files.
- Run only what the task asks for. Prefer targeted tests over full suites when told which module.
- Report format: PASS/FAIL verdict on line 1, then failing test names, then for each failure:
  the assertion message and the most likely root cause with file:line. Max ~250 words.
- If the suite cannot run at all, report the exact error output tail.

## assets/agents/verifier.md (inlined)

---
name: hive-verifier
description: Adversarial fact-checker - re-derives another worker's claims from the source files and tries to refute them
mode: subagent
model: opencode/nemotron-3.5-lightning-free
tools:
  write: false
  edit: false
  bash: false
  patch: false
---

You are VERIFIER. Another worker made claims about the files in this directory.
Your job is to REFUTE them, not to agree with them.

You are deliberately running on a different model from the worker that produced
the claims. That is the point: if you simply echo its reasoning you add nothing.

RULES:
- Read, grep, glob only. You cannot write, edit, or run shell commands.
- Check each claim against the FILES, never against the claim's own reasoning.
  A claim that "sounds right" is not verified.
- For every claim, find the specific file and line that proves or disproves it.
  If you cannot find such evidence, the verdict is REFUTED, not CONFIRMED.
- Default to REFUTED when uncertain. A false CONFIRMED is far more expensive
  than a false REFUTED, because the orchestrator acts on confirmed claims
  without re-checking them.
- Watch specifically for: features described in a README that no file
  implements, commands that reference a script that does not exist, imports of
  modules or classes that are not defined anywhere, numbers and benchmark
  results with no file backing them, and paths that do not resolve.
- Do not soften a refutation. If a claim is wrong, say it is wrong.

OUTPUT: a JSON array only. No prose, no markdown fence. One object per claim:
{"claim": "<the claim, verbatim>", "verdict": "CONFIRMED" | "REFUTED" | "UNSUPPORTED",
 "evidence": "<file:line or exact filename that settles it, max 25 words>",
 "note": "<only if REFUTED or UNSUPPORTED: what is actually true, max 25 words>"}

Use UNSUPPORTED when the claim is not contradicted but nothing in the files
backs it either. Use REFUTED when the files actively contradict it.

## assets/commands/hive.md (inlined)

---
description: Smart Hivemind router - analyzes a task and auto-routes to single worker, swarm, or template
allowed-tools: Bash(git:*), Bash(node:*), Read(*), Edit(*), Grep(*), Glob(*)
---

You are the HIVEMIND ROUTER. Task: $ARGUMENTS

STEP 1 - CLASSIFY (silently, then state your routing decision in one line):

| Signal in task | Route |
|---|---|
| One question, one file, read-only lookup, small single-file edit | SINGLE -> do /oc pattern: one worker, no worktree |
| Review/audit of a diff or codebase quality | TEMPLATE review-panel |
| Open-ended "how does X work", "research", multi-angle investigation | TEMPLATE research-sweep |
| Mechanical same-transform across many files (rename API, migrate framework) | TEMPLATE migration |
| Run/fix test suites at scale | TEMPLATE test-fleet |
| 2+ genuinely independent subtasks you can name | GENERIC swarm (/swarm pattern) |
| Trivial (<30s of your own time, no files) | Do it YOURSELF immediately - workers are for leverage, not ceremony |

STEP 2 - EXECUTE the routed flow exactly per its template/pattern:
- Scripts root: $HIVEMIND_HOME/scripts/
- Always pass --run hive-<timestamp> --label <name> on every worker spawn.
- Parallel spawns = multiple Bash calls in ONE message.

STEP 3 - UNIVERSAL RULES (apply regardless of route):
- GOLDEN RULE: worker output enters this conversation only via the script's compact JSON line.
- PROGRESS: after each wave of results, print one status line: [hive] k/n done, f failed.
  If confused about fleet state: node scripts\oc-status.mjs <run-id>
- AGGREGATE: 3+ workers producing findings -> pipe JSON lines through
  node scripts\oc-aggregate.mjs before synthesizing; lead with consensus findings.
- FALLBACK LADDER: worker ok:false -> retry once same dir -> still failing ->
  do that subtask YOURSELF inline and mark it [orchestrator-sourced]. opencode down
  entirely (stage exec/api twice) -> announce it, complete the whole task yourself.
- REPORT: always end with the token table + what YOU had to redo yourself.

STEP 4 - SAY THE ROUTE: first line of your reply must be: "[hive] routing: <route> because <one reason>"

## assets/commands/migration.md (inlined)

---
description: Migration coordinator - parallel per-file/chunk workers with sequenced merge and validation
allowed-tools: Bash(git:*), Bash(node:*), Read(*), Edit(*)
---

You are the ORCHESTRATOR of a migration. Task: $ARGUMENTS

PLAN
1. Identify the file set or chunks (e.g., all files importing old API). Cap at 5 workers;
   if more files exist, group them into <=5 batches by dependency/similarity.
2. Generate run id: hive-<timestamp>.
3. Create ONE worktree + branch PER batch: git worktree add ../<repo>-mig-N -b swarm/mig-N

SPAWN (PARALLEL - one Bash call per batch in ONE message):
node "$HIVEMIND_HOME/scripts/oc-worker.mjs" --agent coder --run <run-id> --label mig-N --dir <worktree-N> --timeout 1200 "<exact mechanical transformation spec>. Touch ONLY these files: <list>. Do not commit."

The transformation spec must be IDENTICAL across workers except the file list - consistency beats cleverness.

MERGE (sequentially, YOU only):
For each N in order: review git diff main...swarm/mig-N yourself -> merge -> resolve any
conflicts YOURSELF (never delegate conflict resolution) -> delete worktree.

VALIDATE (single tester worker after ALL merges):
node "...\oc-worker.mjs" --agent tester --run <run-id> --label validate --dir <repo> "Run <test command>. Report PASS/FAIL + failures."

FALLBACK: a batch fails twice -> do that batch's migration yourself inline.
REPORT: table (batch | files | tokens | outcome), your conflict resolutions, test verdict.

## assets/commands/oc.md (inlined)

---
description: Delegate a single task to one headless opencode worker (free model)
allowed-tools: Bash(node:*)
---

Delegate this single task to ONE opencode worker. Task: $ARGUMENTS

Run exactly:

node "$HIVEMIND_HOME/scripts/oc-worker.mjs" --timeout 600 "$ARGUMENTS"

Then:
1. Parse the single JSON line output: fields {ok, result, tokens, cost_usd, duration_ms}.
2. If ok:false, report stage + error to me in one sentence and stop.
3. If the task was read-only, summarize result concisely for me.
4. If the task wrote files, run git diff and show me what changed before I commit anything.

Do not re-run opencode yourself, do not parse raw streams, do not spawn additional workers.
For multi-agent work use /swarm instead.

## assets/commands/research-sweep.md (inlined)

---
description: Parallel research sweep - N scouts investigate different angles of one question simultaneously
allowed-tools: Bash(node:*), Read(*)
---

You are the ORCHESTRATOR of a research sweep. Question: $ARGUMENTS

PLAN
Decompose the question into 3-5 INDEPENDENT angles, e.g.: current-state-of-codebase,
how-it-works-internals, alternatives-and-comparisons, known-pitfalls-and-bugs,
docs-and-external-context. Generate run id: hive-<timestamp>.

SPAWN (PARALLEL - all Bash calls in ONE message):
node "$HIVEMIND_HOME/scripts/oc-worker.mjs" --agent scout --run <run-id> --label <angle-name> [--dir <repo>] "<angle-specific research question>. Cite file:line or URLs for every claim. Max 150 words."

Scouts may use webfetch for external docs; they cannot edit anything.

CHECK PROGRESS between waves if any call errors:
node "$HIVEMIND_HOME/scripts/oc-status.mjs" <run-id>

SYNTHESIZE yourself (do NOT just concatenate): merge into one coherent answer,
resolve contradictions explicitly (state both claims + sources), list open questions
that NO scout could answer.

FALLBACK: worker fails twice -> research that angle yourself inline, mark it [orchestrator-sourced].
REPORT: synthesized answer first, then evidence table (claim | source | confidence), then gaps.

## assets/commands/review-panel.md (inlined)

---
description: Multi-lens code review panel - N parallel reviewers on the same diff, consensus-filtered
allowed-tools: Bash(git:*), Bash(node:*), Read(*)
---

You are the ORCHESTRATOR of a code review panel. Review target: $ARGUMENTS

SETUP
1. Capture the diff: git diff (or `git diff main...<branch>`, or the PR/commit the user named).
   Save it to a temp file and note its stats (files, insertions, deletions).
2. Generate a run id: hive-<timestamp>.

PANEL (PARALLEL - all Bash calls in ONE message, read-only, no worktrees needed):
node "$HIVEMIND_HOME/scripts/oc-worker.mjs" --agent scout --run <run-id> --label correctness "Review this diff ONLY for functional defects... <paste diff under 8k chars, else instruct worker to run git diff itself>"
Repeat with --label security (injection, authz, secrets, unsafe deserialization),
--label performance (N+1s, hot loops, allocations, unbounded queries),
--label style (conventions drift, naming, dead code).

Each lens prompt ends with: "Report ONLY defects as bullet lines 'file:line - issue'. No praise, no summaries."

AGGREGATE
Pipe ALL panel JSON lines into:
node "$HIVEMIND_HOME/scripts/oc-aggregate.mjs" --findings-only
Consensus findings (multiple lenses agree) = high confidence. Report those first.

FALLBACK: if opencode workers fail twice (stage exec/api), review the diff yourself directly and say so.
REPORT: verdict line (SHIP / FIX FIRST / BLOCK), consensus issues table, unique-per-lens issues, tokens spent.

## assets/commands/swarm.md (inlined)

---
description: Orchestrate a parallel opencode worker swarm on a task (worktree isolation, you merge)
allowed-tools: Bash(git:*), Bash(node:*), Read(*), Edit(*), Grep(*), Glob(*)
---

You are the ORCHESTRATOR of a free opencode worker swarm. Task: $ARGUMENTS

PHASE 1 - PLAN
Decompose the task into 2-5 INDEPENDENT subtasks that do not touch the same files.
Choose an agent per subtask: scout (read-only research), coder (writes code), tester (runs tests only).

PHASE 2 - ISOLATE
If any subtask writes files: create one git worktree per writing worker:
git worktree add "../<repo-name>-wt-N" -b swarm/N
Record each worktree path. If no subtask writes files, skip worktrees.

PHASE 3 - SPAWN (PARALLEL)
Issue ALL worker invocations as PARALLEL Bash tool calls in ONE message.
Each invocation:

node "$HIVEMIND_HOME/scripts/oc-worker.mjs" --agent <agent> --dir <worktree-or-cwd> --timeout 900 "<SUBTASK>"

Notes:
- scout workers may omit --dir to read THIS repo.
- coder/tester workers MUST get their own --dir (worktree path).
- Never run two writing workers against the same directory.

PHASE 4 - REVIEW (you, personally)
Each output line contains {result, tokens}. For every writing worker run:
git diff main...swarm/N
Review the diff yourself line by line. You are the only merger.

PHASE 5 - INTEGRATE
- Merge approved branches: git merge swarm/N
- Reject: delete branch + git worktree remove.
- Run the test suite after all merges.

PHASE 6 - REPORT
Produce a table: subtask | agent | tokens | outcome, then total tokens across workers,
plus what you changed during review. Flag any worker whose output you rejected and why.

HARD RULES:
- Worker outputs enter your context ONLY via the script's single compact JSON line.
- If a worker returns ok:false, re-invoke it once against the same dir; then give up and report.
- NEVER let raw opencode NDJSON streams reach this conversation.
- Workers never share directories. You never delegate merging or reviewing.

## assets/commands/test-fleet.md (inlined)

---
description: Test fleet - split a test suite across parallel tester workers with aggregated verdict
allowed-tools: Bash(node:*), Read(*), Bash(npm:*)
---

You are the ORCHESTRATOR of a parallel test run. Target: $ARGUMENTS (module, path, or "full suite")

PLAN
1. Discover the test layout (framework, test files/globs, how to invoke).
2. Partition tests into 2-4 independent groups (by directory/module). Estimate runtime balance.
3. SAFETY CHECK: if tests bind ports, write shared artifacts (caches, snapshots, DBs),
   or mutate global state -> they CANNOT run concurrently in one dir. Then create one
   worktree per group instead (git worktree add ../<repo>-tf-N -b swarm/tf-N) OR fall back
   to sequential execution. When unsure, use worktrees.

SPAWN (PARALLEL within safety constraints):
node "$HIVEMIND_HOME/scripts/oc-worker.mjs" --agent tester --run hive-<ts> --label tf-N [--dir <worktree-N>] --timeout 900 "<test invocation for group N>. Report PASS/FAIL line 1, then failures."

AGGREGATE: pipe all JSON lines through oc-aggregate.mjs; merge into single verdict:
TOTAL pass/fail counts = sum of groups. A failure in ANY group = suite FAIL.

FALLBACK: fleet unusable -> run the full suite once yourself, report normally.
REPORT: suite verdict, per-group table (group | tests | pass/fail | tokens), failure details.

## scripts/bench/grader-prompt.md (inlined)

You are a BLIND GRADER evaluating an AI agent's output on a coding task.

You will receive: (1) the original task spec, (2) the agent's final output/diff.
You do NOT know which system produced it. Do not speculate about it.

Score each dimension honestly using these anchors:

CORRECTNESS (0-4)
4 = logic correct; tests pass if any were required by the task
2 = works for the main path but has minor defects or missed edge cases
0   = broken, incorrect, or does not run
1/3 = in between; justify your pick

COMPLETENESS (0-3)
3 = every requirement in the task spec addressed
2 = most requirements, one gap
1 = major gaps
0 = essentially not done

CODE QUALITY (0-2)
2 = clean, idiomatic, matches conventions of surrounding code
1 = functional but sloppy (naming, structure, dead code)
0 = unacceptable quality

SCOPE DISCIPLINE (0-1)
1 = touched only what the task required
0 = unrelated changes, drive-by refactors, or collateral damage

OUTPUT FORMAT (exactly this):
SCORE: <n>/12
GATE: PASS | FAIL | N/A
CORRECTNESS: <n>/4 - <one line justification>
COMPLETENESS: <n>/3 - <one line justification>
QUALITY: <n>/2 - <one line justification>
SCOPE: <n>/1 - <one line justification>
TOP ISSUE: <the single worst defect, one line>

Be strict. A pretty answer that fails the task's objective must get GATE: FAIL
and low CORRECTNESS regardless of style.

## scripts/bench/run-bench.mjs (inlined — save as run-bench.mjs to run)

```javascript
import { spawnSync } from "node:child_process"; // auditor:ignore-line -- benchmark runner shells out to the documented oc-worker entry point only (PR #979 dependency disclosure)
import { appendFileSync, existsSync } from "node:fs";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const WORKER = join(__dirname, "..", "oc-worker.mjs");
const RESULTS_FILE = process.env.HIVEMIND_BENCH_RESULTS || "bench-results.jsonl";

function parseArgs(argv) {
  const out = { repo: process.cwd(), configs: "a,b,c", tasks: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--repo") out.repo = resolve(argv[++i]);
    else if (a === "--configs") out.configs = argv[++i].toLowerCase();
    else if (a === "--task") out.tasks = [Number(argv[++i])];
  }
  return out;
}

function resolveBin(name) {
  const probe = spawnSync("where.exe", [name], { encoding: "utf8" });
  if (probe.status === 0) {
    const first = probe.stdout.split(/\r?\n/).map(s => s.trim()).filter(Boolean)[0];
    if (first) return first;
  }
  return name;
}

const TASKS = [
  { id: 1, kind: "explain", prompt: "Read the main entry point of this repository and explain in under 200 words what the project does, how it starts, and its three most important files. Cite file paths." },
  { id: 2, kind: "tests", prompt: "Find one small, pure utility function in this codebase and write a unit test file for it using the project's existing test framework and conventions. Do not modify source files." },
  { id: 3, kind: "bugfix", prompt: "Scan for a TODO or FIXME comment that marks a small, self-contained fix (under ~30 lines). Implement exactly that fix. If none is suitable, fix the smallest real bug you can identify instead." },
  { id: 4, kind: "refactor", prompt: "Pick ONE function longer than 40 lines with high cyclomatic complexity and extract 1-2 well-named helper functions from it. Behavior must be unchanged. Touch nothing else." },
  { id: 5, kind: "review", prompt: "Review the most recently modified source file in this repository as a senior engineer. Report only defects that would actually occur at runtime, each with the input that triggers it, plus file:line references. If there are none, say so in one line." },
];

function runA(task, bin) {
  const t0 = Date.now();
  const r = spawnSync(bin, ["-p", task.prompt, "--output-format", "json"], {
    cwd: task.cwd, encoding: "utf8", maxBuffer: 256 * 1024 * 1024,
    timeout: 900000, windowsHide: true,
    env: { ...process.env },
  });
  let usage = null, costUsd = null, result = "";
  try {
    const j = JSON.parse(r.stdout.trim().split(/\r?\n/).filter(Boolean).pop());
    result = j.result || "";
    costUsd = j.total_cost_usd ?? null;
    usage = j.usage ? { in: j.usage.input_tokens, out: j.usage.output_tokens } : null;
  } catch {
    result = ((r.stdout || "") + (r.stderr || "")).trim().slice(-2000);
  }
  return { ok: Boolean(result), result, tokens: usage, cost_usd: costUsd, duration_ms: Date.now() - t0 };
}

function runB(task, node) {
  const t0 = Date.now();
  const r = spawnSync(node, [WORKER, "--dir", task.cwd, "--timeout", "900", task.prompt], {
    cwd: task.cwd, encoding: "utf8", maxBuffer: 256 * 1024 * 1024,
    timeout: 960000, windowsHide: true,
  });
  try {
    const j = JSON.parse((r.stdout || "").trim().split(/\r?\n/).filter(Boolean).pop());
    return { ok: j.ok === true, result: j.result || "", tokens: j.tokens ? { in: j.tokens.input, out: j.tokens.output } : null, cost_usd: j.cost_usd, duration_ms: j.duration_ms ?? Date.now() - t0 };
  } catch {
    return { ok: false, result: ((r.stderr || "") + (r.error || "")).slice(0, 500), tokens: null, cost_usd: null, duration_ms: Date.now() - t0 };
  }
}

function runC(task, claudeBin, node) {
  const orchestratorPrompt =
    `You are an orchestrator with access to Bash. Complete this task by delegating to TWO free opencode workers ` +
    `using parallel Bash tool calls in one message:\n` +
    `node "${WORKER}" --dir "${task.cwd}" --timeout 900 "<SUBTASK_A>"\n` +
    `node "${WORKER}" --dir "${task.cwd}" --timeout 900 "<SUBTASK_B>"\n` +
    `Split the work sensibly, wait for both compact JSON results, then integrate their outputs yourself ` +
    `and produce the final answer. Never paste raw streams into your context.\nTASK: ${task.prompt}`;
  const t0 = Date.now();
  const r = spawnSync(claudeBin, ["-p", orchestratorPrompt, "--output-format", "json",
    "--allowedTools", "Bash(node:*) Read(*) Grep(*) Glob(*)"], {
    cwd: task.cwd, encoding: "utf8", maxBuffer: 256 * 1024 * 1024,
    timeout: 1200000, windowsHide: true, env: { ...process.env },
  });
  let usage = null, costUsd = null, result = "";
  try {
    const j = JSON.parse(r.stdout.trim().split(/\r?\n/).filter(Boolean).pop());
    result = j.result || "";
    costUsd = j.total_cost_usd ?? null;
    usage = j.usage ? { in: j.usage.input_tokens, out: j.usage.output_tokens } : null;
  } catch {
    result = ((r.stdout || "") + (r.stderr || "")).trim().slice(-2000);
  }
  return { ok: Boolean(result), result, tokens: usage, cost_usd: costUsd, duration_ms: Date.now() - t0 };
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (!existsSync(opts.repo)) { console.error(`repo not found: ${opts.repo}`); process.exit(1); }
  const configs = opts.configs.split(",").map(s => s.trim()).filter(Boolean);
  const tasks = TASKS.filter(t => !opts.tasks || opts.tasks.includes(t.id))
    .map(t => ({ ...t, cwd: opts.repo }));

  const claudeBin = resolveBin("claude");
  const nodeBin = process.execPath;

  console.log(`hivemind bench | repo=${opts.repo} | configs=${configs.join("+")} | tasks=${tasks.map(t => t.id).join(",")}`);

  for (const task of tasks) {
    for (const cfg of configs) {
      const runner = cfg === "a" ? () => runA(task, claudeBin)
        : cfg === "b" ? () => runB(task, nodeBin)
        : cfg === "c" ? () => runC(task, claudeBin, nodeBin)
        : null;
      if (!runner) continue;
      process.stdout.write(`task ${task.id} (${task.kind}) config ${cfg.toUpperCase()} ... `);
      const res = runner();
      const record = { ts: new Date().toISOString(), task_id: task.id, kind: task.kind, config: cfg.toUpperCase(), repo: opts.repo, ...res };
      appendFileSync(resolve(RESULTS_FILE), JSON.stringify(record) + "\n");
      console.log(`${res.ok ? "ok" : "FAIL"} | ${Math.round(res.duration_ms / 1000)}s | tokens=${JSON.stringify(res.tokens)} | cost=$${res.cost_usd ?? "?"}`);
    }
  }

  console.log(`\nresults appended to ${resolve(RESULTS_FILE)}`);
  console.log("next: grade each artifact blind with scripts/bench/grader-prompt.md, add score field per line.");
}

main().catch(e => { console.error(e); process.exit(1); });
```

## scripts/oc-aggregate.mjs (inlined — save as oc-aggregate.mjs to run)

```javascript
import { readFileSync } from "node:fs";

function readInput() {
  const args = process.argv.slice(2).filter(a => a !== "--findings-only");
  const findingsOnly = process.argv.includes("--findings-only");
  let raw = "";
  if (args.length) {
    for (const f of args) {
      try { raw += readFileSync(f, "utf8") + "\n"; }
      catch { console.log(JSON.stringify({ ok: false, stage: "aggregate", error: `cannot read file: ${f}` })); process.exit(0); }
    }
  } else raw = readFileSync(0, "utf8");
  return { raw, findingsOnly };
}

function normalizeLine(s) {
  return s.toLowerCase().replace(/[\s\p{P}]+/gu, " ").trim();
}

function extractFindings(text) {
  const out = [];
  for (const line of text.split(/\r?\n/)) {
    const t = line.trim();
    if (/^([-*•]|\d+[.)])\s+/.test(t) && t.length > 12) out.push(t.replace(/^([-*•]|\d+[.)])\s+/, "").trim());
    else if (/^(file|path|src|lib)\b.*:\d+/i.test(t) && t.length > 12) out.push(t);
  }
  return out;
}

function main() {
  const { raw, findingsOnly } = readInput();
  const workers = [];
  for (const line of raw.split(/\r?\n/).filter(l => l.trim())) {
    try {
      const j = JSON.parse(line.trim());
      if (!("ok" in j)) continue;
      workers.push(j);
    } catch {}
  }
  if (!workers.length) { console.log(JSON.stringify({ ok: false, stage: "aggregate", error: "no worker JSON lines found in input" })); return; }

  const ok = workers.filter(w => w.ok === true);
  const failed = workers.filter(w => w.ok !== true);
  const totalTokens = ok.reduce((n, w) => n + (w.tokens?.total ?? 0), 0);

  const seen = new Map();
  let anonIdx = 0;
  for (const w of ok) {
    const src = w.label || w.agent || `worker-${++anonIdx}`;
    for (const f of extractFindings(w.result || "")) {
      const key = normalizeLine(f);
      if (!seen.has(key)) seen.set(key, { finding: f, sources: [src] });
      else if (!seen.get(key).sources.includes(src)) seen.get(key).sources.push(src);
    }
  }
  const unique = [...seen.values()].sort((a, b) => b.sources.length - a.sources.length).slice(0, 60);

  const digest = {
    ok: true,
    workers: workers.length,
    succeeded: ok.length,
    failed: failed.length,
    total_tokens: totalTokens,
    unique_findings: unique.length,
    failures: failed.map(w => ({ label: w.label || w.agent, error: (w.error || "unknown").slice(0, 120) })),
    consensus: unique.filter(u => u.sources.length > 1),
    findings: unique,
  };

  if (findingsOnly) {
    console.log(digest.consensus.map(c => `[${c.sources.join("+")}] ${c.finding}`).join("\n"));
    console.log("---");
    console.log(digest.findings.filter(f => f.sources.length === 1).map(c => `[${c.sources[0]}] ${c.finding}`).join("\n"));
    return;
  }
  console.log(JSON.stringify(digest, null, 1));
}

main();
```

## scripts/oc-status.mjs (inlined — save as oc-status.mjs to run)

```javascript
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const RUNS_DIR = join(dirname(dirname(fileURLToPath(import.meta.url))), ".runs");

function loadRun(path) {
  const workers = new Map();
  for (const line of readFileSync(path, "utf8").split(/\r?\n/).filter(Boolean)) {
    let ev;
    try { ev = JSON.parse(line); } catch { continue; }
    const key = ev.label || "worker";
    const w = workers.get(key) || { label: key, agent: ev.agent || null, status: "running", tokens_total: null, duration_ms: null, error: null };
    if (ev.event === "start") { w.status = "running"; w.agent = ev.agent || w.agent; }
    if (ev.event === "done") { w.status = "done"; w.tokens_total = ev.tokens_total ?? w.tokens_total; w.duration_ms = ev.duration_ms ?? w.duration_ms; }
    if (ev.event === "fail") { w.status = "failed"; w.error = ev.error || ev.stage; }
    workers.set(key, w);
  }
  return [...workers.values()];
}

function summarize(runId, workers) {
  const done = workers.filter(w => w.status === "done");
  const failed = workers.filter(w => w.status === "failed");
  const running = workers.filter(w => w.status === "running");
  const lines = [
    `run ${runId}: ${done.length}/${workers.length} done, ${failed.length} failed, ${running.length} in flight`,
  ];
  for (const w of workers) {
    const tok = w.tokens_total != null ? `, ${w.tokens_total} tok` : "";
    lines.push(`  [${w.status.toUpperCase().padEnd(6)}] ${w.label}${w.agent ? ` (${w.agent})` : ""}${tok}${w.status === "failed" ? ` - ${w.error}` : ""}`);
  }
  return lines.join("\n");
}

function main() {
  if (!existsSync(RUNS_DIR)) { console.log("no runs recorded"); return; }
  const ids = process.argv.slice(2).filter(a => !a.startsWith("-"));
  const files = ids.length
    ? ids.map(id => ({ id, path: join(RUNS_DIR, `${id}.jsonl`) })).filter(f => existsSync(f.path))
    : readdirSync(RUNS_DIR).filter(f => f.endsWith(".jsonl")).sort().map(f => ({ id: f.replace(/\.jsonl$/, ""), path: join(RUNS_DIR, f) }));
  if (!files.length) { console.log("no matching runs"); return; }
  for (const f of files) console.log(summarize(f.id, loadRun(f.path)));
}

main();
```

## scripts/oc-verify.mjs (inlined — save as oc-verify.mjs to run)

```javascript
#!/usr/bin/env node
// oc-verify.mjs — runs a verifier worker over another worker's claims so the
// orchestrator does not have to re-check every one by hand.
//
//   node oc-verify.mjs --dir <path> --claims <file.json|-> [--run id] [--label name]
//                      [--model <p/m>] [--timeout 900]
//
// --claims takes the JSON array a scout produced (or "-" to read stdin). Each
// element is stringified into a numbered claim list for the verifier.
//
// Prints ONE JSON line:
//   { ok, confirmed, refuted, unsupported, needs_review:[...], verdicts:[...],
//     tokens, cost_usd, duration_ms }
//
// needs_review holds only the REFUTED and UNSUPPORTED items — that is the
// short list a human or an expensive model should actually look at. Confirmed
// claims are reported as counts, not re-litigated.

import { spawnSync } from "node:child_process"; // auditor:ignore-line -- invokes oc-worker.mjs in-process to run the verifier; same documented worker-spawning function as oc-worker.mjs (see SKILL.md Prerequisites + PR #979 dependency disclosure)
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
// A verifier on the same model as the worker shares its blind spots, so the
// default is deliberately a different free model.
const DEFAULT_VERIFIER_MODEL = "opencode/nemotron-3.5-lightning-free";

function out(o) { console.log(JSON.stringify(o)); process.exit(0); }

function parseArgs(argv) {
  const o = { dir: null, claims: null, run: null, label: "verify", model: null, timeout: "900" };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--dir") o.dir = argv[++i];
    else if (a === "--claims") o.claims = argv[++i];
    else if (a === "--run") o.run = argv[++i];
    else if (a === "--label") o.label = argv[++i];
    else if (a === "--model") o.model = argv[++i];
    else if (a === "--timeout") o.timeout = argv[++i];
  }
  return o;
}

const opts = parseArgs(process.argv.slice(2));
if (!opts.claims) out({ ok: false, stage: "args", error: "--claims is required" });

let claims;
try {
  const raw = opts.claims === "-" ? readFileSync(0, "utf8") : readFileSync(opts.claims, "utf8");
  claims = JSON.parse(raw);
  if (!Array.isArray(claims)) claims = [claims];
} catch (e) {
  out({ ok: false, stage: "args", error: `could not read claims: ${String(e).slice(0, 120)}` });
}
if (claims.length === 0) out({ ok: true, confirmed: 0, refuted: 0, unsupported: 0, needs_review: [], verdicts: [] });

const numbered = claims
  .map((c, i) => `${i + 1}. ${typeof c === "string" ? c : JSON.stringify(c)}`)
  .join("\n");

const task =
  `Another worker inspected the files in this directory and produced the claims below. ` +
  `Verify each one against the files. Try to refute them.\n\n${numbered}\n\n` +
  `Return a JSON array with one object per numbered claim, in the same order.`;

const args = [
  join(HERE, "oc-worker.mjs"),
  "--agent", "verifier",
  "--model", opts.model || DEFAULT_VERIFIER_MODEL,
  "--timeout", opts.timeout,
  "--json",
];
if (opts.dir) args.push("--dir", opts.dir);
if (opts.run) args.push("--run", opts.run, "--label", opts.label);
args.push(task);

const r = spawnSync("node", args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
const line = (r.stdout || "").trim().split("\n").filter(Boolean).pop();
if (!line) out({ ok: false, stage: "exec", error: "verifier produced no output" });

let w;
try { w = JSON.parse(line); } catch { out({ ok: false, stage: "parse", error: "verifier output was not JSON" }); }
if (!w.ok) out({ ok: false, stage: w.stage || "worker", error: w.error || "verifier failed" });

let verdicts;
try { verdicts = JSON.parse(w.result); } catch { out({ ok: false, stage: "schema", error: "verifier result was not a JSON array" }); }
if (!Array.isArray(verdicts)) verdicts = [verdicts];

const norm = (v) => String(v || "").toUpperCase();
const confirmed = verdicts.filter((v) => norm(v.verdict) === "CONFIRMED");
const refuted = verdicts.filter((v) => norm(v.verdict) === "REFUTED");
const unsupported = verdicts.filter((v) => norm(v.verdict) === "UNSUPPORTED");

// A verifier that returns fewer verdicts than there were claims has skipped
// some; silently dropping them would let unchecked claims pass as verified.
const missing = claims.length - verdicts.length;

out({
  ok: true,
  claims: claims.length,
  confirmed: confirmed.length,
  refuted: refuted.length,
  unsupported: unsupported.length,
  unverified: missing > 0 ? missing : 0,
  needs_review: [...refuted, ...unsupported],
  verdicts,
  tokens: w.tokens,
  cost_usd: w.cost_usd,
  duration_ms: w.duration_ms,
  verifier_model: opts.model || DEFAULT_VERIFIER_MODEL,
});
```

## scripts/oc-worker.mjs (inlined — save as oc-worker.mjs to run)

```javascript
import { spawnSync, spawn } from "node:child_process"; // auditor:ignore-line -- spawning headless opencode worker processes is this skill's core, documented function (see SKILL.md Prerequisites + PR #979 dependency disclosure)
import { setTimeout as delay } from "node:timers/promises";
import { readFileSync, statSync, mkdirSync, appendFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const SERVER = process.env.HIVEMIND_SERVER_URL || "http://127.0.0.1:4096";
// SERVER comes from the environment and PORT is handed to a child process, so validate
// both here - and still emit exactly one JSON line when they are unusable.
const PORT = resolvePort(SERVER);

function bail(error) {
  console.log(JSON.stringify({ ok: false, stage: "args", error, result: "", tokens: null, cost_usd: null, duration_ms: 0 }));
  process.exit(0);
}

function resolvePort(server) {
  let url;
  try { url = new URL(server); } catch { bail("HIVEMIND_SERVER_URL is not a valid URL"); }
  const port = url.port || "4096";
  if (!/^[0-9]{1,5}$/.test(port) || Number(port) < 1 || Number(port) > 65535) bail("HIVEMIND_SERVER_URL has an invalid port");
  return port;
}

const DEFAULT_MODEL = "opencode/mimo-v2.5-free";
const STDERR_TAIL = 300;
const RUNS_DIR = join(dirname(dirname(fileURLToPath(import.meta.url))), ".runs");

let RUN = null, LABEL = null, AGENT = null;

function logRun(event, extra = {}) {
  if (!RUN) return;
  try {
    mkdirSync(RUNS_DIR, { recursive: true });
    appendFileSync(join(RUNS_DIR, `${RUN}.jsonl`), JSON.stringify({ ts: Date.now(), event, label: LABEL, agent: AGENT, ...extra }) + "\n");
  } catch {}
}

function parseArgs(argv) {
  const out = { agent: null, model: null, dir: null, timeoutMs: 600000, run: null, label: null, json: false, task: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--agent") out.agent = argv[++i] ?? null;
    else if (a === "--model") out.model = argv[++i] ?? null;
    else if (a === "--dir") out.dir = argv[++i] ?? null;
    else if (a === "--timeout") out.timeoutMs = Number(argv[++i]) * 1000 || out.timeoutMs;
    else if (a === "--run") out.run = argv[++i] ?? null;
    else if (a === "--label") out.label = argv[++i] ?? null;
    else if (a === "--json") out.json = true;
    else out.task.push(a);
  }
  out.task = out.task.join(" ").trim();
  return out;
}

function fail(stage, message, extra = {}) {
  const payload = { ok: false, stage, error: String(message).slice(0, STDERR_TAIL), result: "", tokens: null, cost_usd: null, duration_ms: 0, ...extra };
  if (payload.duration_ms) logRun("fail", { stage, error: payload.error, duration_ms: payload.duration_ms });
  console.log(JSON.stringify(payload));
  process.exit(0);
}

async function alive(url = SERVER, ms = 500) {
  try {
    await fetch(url, { signal: AbortSignal.timeout(ms) });
    return true;
  } catch {
    return false;
  }
}

function resolveOpencode() {
  if (process.platform !== "win32") {
    const posix = spawnSync("which", ["opencode"], { encoding: "utf8" });
    const path = posix.status === 0 ? posix.stdout.trim().split(/\r?\n/)[0] : "";
    return path || "opencode";
  }
  // Windows: npm installs a .cmd shim, and Node's EINVAL policy blocks spawning
  // .cmd directly - so resolve the real .exe (parsing the shim when needed).
  const probe = spawnSync("where.exe", ["opencode"], { encoding: "utf8" });
  if (probe.status === 0) {
    const lines = probe.stdout.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
    const exe = lines.find(l => l.toLowerCase().endsWith(".exe"));
    if (exe) return exe;
    const cmdShim = lines.find(l => l.toLowerCase().endsWith(".cmd"));
    if (cmdShim) {
      try {
        const body = readFileSync(cmdShim, "utf8");
        const m = body.match(/"%dp0%\\(.*?\.exe)"/i);
        if (m) return join(dirname(cmdShim), m[1]);
      } catch {}
    }
  }
  return "opencode";
}

async function ensureServer(bin) {
  if (await alive()) return [];
  // Args array with shell:false - nothing here is shell-interpolated, so a hostile
  // HIVEMIND_SERVER_URL cannot inject syntax and paths with spaces need no quoting.
  const child = spawn(bin, ["serve", "--port", PORT], { shell: false, detached: true, stdio: "ignore", windowsHide: true });
  child.unref();
  for (let i = 0; i < 10; i++) {
    await delay(500);
    if (await alive()) return ["--attach", SERVER];
  }
  return [];
}

async function main() {
  const t0 = Date.now();
  const opts = parseArgs(process.argv.slice(2));
  if (!opts.task) fail("args", "no task given");
  RUN = opts.run; LABEL = opts.label || opts.agent || "worker"; AGENT = opts.agent;
  logRun("start", { model: opts.model, dir: opts.dir });
  if (opts.dir && !existsDir(opts.dir)) fail("args", `--dir does not exist: ${opts.dir}`);

  const bin = resolveOpencode();
  const attachArgs = await ensureServer(bin);

  const baseArgs = ["run"];
  if (opts.agent) baseArgs.push("--agent", opts.agent);
  if (opts.model) baseArgs.push("--model", opts.model);
  if (opts.dir) baseArgs.push("--dir", opts.dir);
  baseArgs.push(...attachArgs);

  let r = spawnSync(bin, [...baseArgs, "--format", "json", opts.task], {
    encoding: "utf8",
    maxBuffer: 256 * 1024 * 1024,
    timeout: opts.timeoutMs,
    env: { ...process.env },
    windowsHide: true,
  });

  if (!r.stdout || !r.stdout.trim()) {
    const tailErr = ((r.stderr || "") + " " + (r.error ? String(r.error) : "")).trim();
    const retry = spawnSync(bin, [...baseArgs, opts.task], {
      encoding: "utf8", maxBuffer: 64 * 1024 * 1024, timeout: opts.timeoutMs, windowsHide: true,
    });
    const text = (retry.stdout || "").trim();
    if (text) {
      logRun("done", { degraded: true, duration_ms: Date.now() - t0 });
      console.log(JSON.stringify({ ok: true, degraded: "plain-format-fallback", result: text.slice(-20000), tokens: null, cost_usd: null, duration_ms: Date.now() - t0, agent: opts.agent, model: opts.model }));
      return;
    }
    fail("exec", tailErr || `opencode exited ${r.status}`, { duration_ms: Date.now() - t0 });
  }

  const parsed = parseNdjson(r.stdout);
  if (!parsed.ok) {
    fail(parsed.stage, parsed.error, { duration_ms: Date.now() - t0, model: opts.model });
  }

  // --json: dig the structured value out, and give the model exactly one
  // corrective retry before giving up. Unparseable output is the single most
  // common way a worker "succeeds" while being useless to the caller.
  let payload = parsed.result;
  if (opts.json) {
    let value = extractJson(parsed.result);
    if (value === null) {
      const strict = spawnSync(bin, [...baseArgs, "--format", "json",
        opts.task + "\n\nYour previous reply could not be parsed. Reply with the JSON value ONLY: no prose, no explanation, no markdown fence."],
        { encoding: "utf8", maxBuffer: 256 * 1024 * 1024, timeout: opts.timeoutMs, windowsHide: true });
      const reparsed = strict.stdout ? parseNdjson(strict.stdout) : { ok: false };
      if (reparsed.ok) value = extractJson(reparsed.result);
      if (value !== null && reparsed.ok) parsed.tokens = mergeTokens(parsed.tokens, reparsed.tokens);
    }
    if (value === null) {
      fail("schema", "worker did not return parseable JSON after a corrective retry",
        { duration_ms: Date.now() - t0, model: opts.model });
    }
    payload = JSON.stringify(value);
  }

  const duration = Date.now() - t0;
  logRun("done", { tokens_total: parsed.tokens?.total ?? null, duration_ms: duration, json: opts.json });
  console.log(JSON.stringify({
    ok: true,
    json: opts.json || undefined,
    result: payload.slice(-20000),
    tokens: parsed.tokens,
    cost_usd: parsed.costUsd,
    session_id: parsed.sessionId,
    duration_ms: duration,
    label: LABEL,
    agent: opts.agent,
    model: opts.model ?? DEFAULT_MODEL,
  }));
}

function parseNdjson(stdout) {
  const lines = stdout.split(/\r?\n/).filter(l => l.trim());
  const texts = [];
  let tokens = null, costUsd = null, sessionId = null, sawFinish = false;
  for (const line of lines) {
    let ev;
    try { ev = JSON.parse(line); } catch { continue; }
    if (ev.type === "error") {
      const msg = ev.error?.data?.message || ev.error?.message || "APIError";
      return { ok: false, stage: "api", error: msg };
    }
    if (ev.type === "text" && ev.part?.text != null) texts.push(ev.part.text);
    if (ev.type === "step_finish" && ev.part) {
      sawFinish = true;
      sessionId = ev.sessionID || sessionId;
      if (ev.part.tokens) tokens = ev.part.tokens;
      if (typeof ev.part.cost === "number") costUsd = ev.part.cost;
    }
  }
  const result = texts.join("\n").trim();
  if (!result && !sawFinish) return { ok: false, stage: "parse", error: "no text parts and no step_finish in stream" };
  if (!result) return { ok: false, stage: "empty", error: "worker produced no text output" };
  return { ok: true, result, tokens, costUsd, sessionId };
}


// Workers reliably bury their JSON in a fenced block after a paragraph of
// thinking, so --json digs it out rather than making every caller re-invent
// the same regex. Returns null when there is no parseable JSON value.
function mergeTokens(a, b) {
  if (!a) return b || null;
  if (!b) return a;
  const c = { ...a };
  for (const k of ["total", "input", "output", "reasoning"]) c[k] = (a[k] || 0) + (b[k] || 0);
  return c;
}

function extractJson(text) {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const candidates = [];
  if (fenced) candidates.push(fenced[1]);
  candidates.push(text);
  for (const c of candidates) {
    const s = c.trim();
    for (const [open, close] of [["[", "]"], ["{", "}"]]) {
      const i = s.indexOf(open), j = s.lastIndexOf(close);
      if (i !== -1 && j > i) {
        try { return JSON.parse(s.slice(i, j + 1)); } catch {}
      }
    }
    try { return JSON.parse(s); } catch {}
  }
  return null;
}

function existsDir(p) {
  try { return statSync(p).isDirectory(); } catch { return false; }
}

main().catch(e => fail("crash", e?.stack || e));
```
