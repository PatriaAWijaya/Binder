---
name: skill-retro
description: "Use when the user wants their skills graded from real session history, asks which installed skills actually work, or wants evidence-backed skill edits. Collects local sessions with collect_sessions.py, scores them against two rubrics and gates edits with score_aggregator.py."
argument-hint: "[optional: --repo PATH, --days N, or a question about the setup]"
license: MIT
metadata:
  version: 1.0.0
  build_pattern: "Rebuild of warpdotdev/common-skills skill-doctor (MIT): harvest → LLM-judges-with-rubrics → deterministic aggregation gate → self-contained HTML report"
  distinct_from: "skillopt-sleep (nightly automated replay loop with adopt gate; this is one interactive graded pass); write-a-skill (authors a skill from expertise; this improves skills from observed session evidence); self-eval (grades this session's own work; this grades a window of past sessions)"
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined further down as a section with the same name — read that section when the text says to read the file. Nothing was removed; only the file references were rewritten to point at the sections. To run a command that names an inlined file, save that section to the same relative path first.

Inlined files:
- `references/session_mining_privacy.md`
- `references/skill_edit_governance.md`
- `references/transcript_scoring_canon.md`
- `scorers/code-quality.md`
- `scorers/efficiency.md`
- `assets/report.example.json`
- `assets/session_scores.example.json`
- `assets/suggestions.example.json`
- `scripts/collect_sessions.py`
- `scripts/render_report.py`
- `scripts/score_aggregator.py`

Save the scripts together in one folder before running them.

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.

- `agents/*.md` — EXCLUDED: not referenced by the skill text; not bundled.
- `commands/*.md` — EXCLUDED: not referenced by the skill text; not bundled.
- `.claude-plugin/` — EXCLUDED: harness manifest; not bundled.
- `README.md (plugin)` — EXCLUDED: not referenced by the skill text; not bundled.
- `LICENSE` — EXCLUDED as a bundled file: plugin-level MIT license, Copyright (c) 2026 Denver Technologies, Inc. (the skill rebuilds warpdotdev/common-skills skill-doctor); the catalog carries the repo-root MIT license (Copyright (c) 2025 Alireza Rezvani) as LICENSE.txt. Both are MIT; the coordinator vendors the texts.


# skill-retro — grade the agent setup from real sessions

> **Privacy is the contract.** Everything runs locally. Transcripts are condensed,
> secret-redacted, chmod-0600, and never uploaded — the only shareable artifact is
> the report the user chooses to share.

Run from the repo being graded. Every artifact goes to one fresh scratch dir, never
into the repo:

```bash
RUN="$(mktemp -d "${TMPDIR:-/tmp}/skill-retro-XXXXXXXX")"
python3 the `scripts/collect_sessions.py` section below --out "$RUN"          # 1 — harvest + redact
```

**1 — Collect.** Scans Claude Code project-history JSONL and Codex rollouts,
discovers repo skills (`.claude/skills`, `.agents/skills`, `.codex/skills`, plugin
layouts), detects skill usage (`Skill` invocations, slash commands, SKILL.md paths), samples
newest-first, and writes redacted transcripts. Read `$RUN/inventory.json`: if
`sessions_sampled` is 0, tell the user there is nothing recent to score (suggest
`--days 90` or `--repo`) and stop. `skills_found` 0 is fine — the report becomes a
case for creating skills. To grade headless runs (for example skill evals saved as
stream-json), add `--sessions-dir <dir>`.

**2 — Score.** the `scripts/score_aggregator.py` section below --inventory "$RUN/inventory.json"
--emit-template > "$RUN/session_scores.json". Read each transcript in
`$RUN/transcripts/` and judge it against **both** rubrics — the `scorers/efficiency.md` section below
and the `scorers/code-quality.md` section below. Fill the template with a **label from the rubric's
table** and a 1–3 sentence reason citing transcript specifics. Never invent numeric
scores — the aggregator derives them from labels. Use `insufficient_evidence` when
a transcript shows no judgeable diff. Also write 1–5 `top_findings`: the most
impactful cross-session patterns, concrete and specific.

**3 — Draft edits.** Follow the `references/skill_edit_governance.md` section below (the filing bar:
would a competent agent with the current instructions still fail this way?). For
each suggestion that clears it, write the full improved SKILL.md to
`$RUN/proposed/<skill>/SKILL.md`, produce `diff -u <current> <proposed>`, and record
it in `$RUN/suggestions.json` citing the sampled session id(s) that motivated it.
Zero suggestions is a valid success — say why per finding. Never modify the user's
real skill files in this step.

**4 — Aggregate (the gate).** the `scripts/score_aggregator.py` section below --inventory
"$RUN/inventory.json" --scores "$RUN/session_scores.json" --suggestions
"$RUN/suggestions.json". It validates labels against the rubric tables, refuses
scores for unsampled sessions, requires substantive reasons, rejects suggestions
that cite no scored session, computes `overall = 0.5·efficiency +
0.35·code_quality + 0.15·skill_coverage`, and writes `report.json`. **Exit 4 is a
stop**: fix what it names and re-run; never hand-edit report.json around it.

**5 — Render + tell.** the `scripts/render_report.py` section below --report "$RUN/report.json"
→ one self-contained `report.html` (no JS, no CDN, dark-mode + print-to-PDF). Then
tell the user the grade and the top findings in text, link
`file://$RUN/report.html`, and ask whether to apply the proposed diffs to their
real skills — apply only on an explicit yes, skill by skill.

## Hard rules

1. **Never upload transcripts, session files, or any excerpt.** Local only.
2. **Labels only, from the rubric tables.** The aggregator owns all arithmetic.
3. **Every suggestion traces to a scored session** — or it is dropped. Generic best practice is not evidence.
4. **Zero suggestions is a success**, not a failure to report around.
5. **Exit 4 from the aggregator is a stop**, not an error to swallow or bypass.
6. **Never touch the user's real skill files** without an explicit per-skill yes; proposed edits live under `$RUN/proposed/`.
7. **A proposed skill edit follows write-a-skill discipline** — trigger phrase in the description, smallest change that expresses the rule, replace over append.

## Scripts

| Script | Role | Exit codes |
|---|---|---|
| the `scripts/collect_sessions.py` section below | Harvest Claude Code + Codex sessions, redact secrets, sample, inventory | 0 · 3 bad input |
| the `scripts/score_aggregator.py` section below | Validate labels/reasons/suggestions, compute grade, emit report.json | 0 · 2 warnings · 3 bad input · 4 validation failure |
| the `scripts/render_report.py` section below | report.json → single self-contained report.html | 0 · 3 bad input |

All support `--help`, `--output json`, and `--sample` (no real history needed).

## References and assets

- the `scorers/efficiency.md` section below · the `scorers/code-quality.md` section below — the two rubrics, preserved verbatim from upstream
- the `references/transcript_scoring_canon.md` section below — why rubric-anchored LLM judging works and where it fails (7 sources)
- the `references/session_mining_privacy.md` section below — the local-only contract, redaction pattern canon (7 sources)
- the `references/skill_edit_governance.md` section below — the filing bar for proposing skill edits (7 sources)
- the `assets/session_scores.example.json` section below · the `assets/suggestions.example.json` section below · the `assets/report.example.json` section below — the three handoff shapes

## references/session_mining_privacy.md (inlined)

# Session mining privacy — the local-only contract and the redaction canon

Session transcripts are the most sensitive artifact an agent setup produces: they
contain pasted secrets, internal paths, customer data fragments, and the user's
own words. skill-retro reads them, so it carries the strictest handling rules in
this plugin. This reference explains each rule and where its pattern set comes from.

## 1. The contract

1. **Read-only sources.** Session history (`~/.claude/projects/**.jsonl`,
   `~/.codex/sessions/**`) is never modified, moved, or re-written — only parsed.
2. **Local-only outputs.** Condensed transcripts, inventory, scores, and the
   report are written to one scratch directory on the user's machine. Nothing is
   uploaded by any script; the SKILL.md forbids the agent from doing so either.
   The only shareable artifact is the report the user chooses to share.
3. **Redact before write.** Every transcript line passes `redact_secrets()`
   before touching disk. There is deliberately no `--no-redact` flag: an
   unredacted condensed transcript is a copy of the secret in a second location,
   which is exactly what secret-hygiene guidance says never to create (source 3).
4. **Restrictive permissions.** Output directories are `chmod 0700`, files
   `0600` — the process-umask default is world-readable on many systems. This
   follows the hardening applied to `engineering/skillopt-sleep/` in this repo
   after its adversarial review rounds (source 6).
5. **Data minimization.** Transcripts are condensed (message and tool-output
   budgets, head/tail truncation of long sessions) — collect what scoring needs,
   not everything available. This is GDPR Art. 5(1)(c)'s principle applied to a
   local tool: minimum data, single purpose, short-lived scratch storage (source 2).

## 2. The redaction pattern set

The patterns in `collect_sessions.py` are a curated subset of the detector sets
used by the mainstream secret scanners — gitleaks' default ruleset (source 4),
TruffleHog's detector corpus (source 5), and GitHub secret scanning's published
provider patterns (source 7):

| Label | Shape | Canonical source |
|---|---|---|
| `private-key` | `-----BEGIN … PRIVATE KEY-----` block | gitleaks `private-key` |
| `aws-access-key` | `AKIA`/`ASIA` + 16 chars | AWS credential format; gitleaks |
| `github-token` | `ghp_`/`gho_`/`ghu_`/`ghs_`/`ghr_`, `github_pat_` | GitHub token formats (source 7) |
| `anthropic-key` / `openai-key` | `sk-ant-…` / `sk-…` | vendor formats; ordered so the more specific wins |
| `slack-token` | `xox[baprs]-…` | Slack token format |
| `stripe-key` | `sk_live_` / `rk_live_` | Stripe key format |
| `jwt` | three base64url segments starting `eyJ` | RFC 7519 structure |
| `bearer-token` | `Bearer <long-token>` | RFC 6750 header |
| `connection-string` | `scheme://user:pass@host` | OWASP secrets guidance (source 3) |
| `url-credential` | `?token=`/`&api_key=`… | GitHub/Azure SAS-style URL secrets |
| `env-secret` | `*_API_KEY=`, `*_SECRET:` … value | env-assignment heuristic (keeps the variable name, redacts the value) |

Replacement is `[REDACTED:<label>]`, and the per-label counts land in
`inventory.json` — so the report can honestly say how much was scrubbed, and a
sudden spike in redactions is itself a finding about the user's workflow.

**Known limits.** Pattern-based scanning misses high-entropy secrets with no
recognizable shape and free-text PII (names, emails in prose). That is why
redaction is a second line, not the first: the first is that transcripts are
condensed, stay on the machine, and live in a temp directory the OS reclaims.

## 3. Why the harness vendors' own guidance matters

Claude Code stores full session transcripts locally per project (source 1); the
data is the user's, on the user's disk, and a grading tool inherits that trust
boundary. Mining it is legitimate exactly as long as the results stay inside the
boundary — the same read-only-harvest posture the SkillOpt sleep engine takes with
the identical data source (source 6).

## Sources

1. Anthropic — Claude Code data usage & session-history documentation (code.claude.com/docs; transcripts under `~/.claude/projects/`).
2. GDPR, Art. 5(1)(c) — data minimisation: adequate, relevant, limited to what is necessary for the purpose.
3. OWASP Secrets Management Cheat Sheet — cheatsheetseries.owasp.org: never duplicate secrets into logs or derived artifacts.
4. gitleaks — github.com/gitleaks/gitleaks default ruleset (`gitleaks.toml`): the reference regex corpus for token shapes.
5. TruffleHog v3 — github.com/trufflesecurity/trufflehog detector corpus: provider-specific secret formats.
6. This repo — `engineering/skillopt-sleep/README.md` "Deviations from upstream": `redact_secrets()` coverage of every persisted artifact plus the 0700/0600 chmod pass; `productivity/handoff` ships the sibling 17-pattern redaction linter.
7. GitHub Docs — *Secret scanning patterns*: published token formats for GitHub and partner providers (`ghp_`, `github_pat_`, and the partner list).

## references/skill_edit_governance.md (inlined)

# Skill edit governance — the filing bar for proposing changes to another agent's instructions

The core method and filing bar below are preserved from upstream skill-doctor's
`references/skill-improvements.md` (MIT, © Denver Technologies, Inc.), because
they encode the single most important discipline in this skill: **a speculative
change is worse than none.** The surrounding rationale and the repo integration
are additions.

## 1. Method (upstream, preserved)

1. Cluster the findings by root cause, across scorers and classifications, after attribution.
2. Prioritize clusters by frequency times severity.
3. Verify each finding against the current repository and the agent's configuration
   before proposing any improvements. Drop what does not verify.
4. You are editing another agent's instructions. Keep those edits small and general.
   Before editing, state the intended behavioral rule and owning surface in one
   sentence, then make the smallest change that expresses it.
5. Prefer **replacing** existing guidance over **appending** another paragraph.

## 2. When to propose changes (upstream, preserved)

Do not propose changes by default. Proceed only when a concrete instruction is
missing or wrong and amending it would have prevented the scored failure. Ask:
**would a competent agent with the current instructions still be expected to fail
this way?** If yes, there is a gap. If no, defer.

File only when all of these are true:

- The failure is caused by a missing, wrong, or underspecified instruction on a
  concrete surface: the owning actor's configuration, a skill, or in-repo guidance.
- You can name that owning surface and the one reusable rule it should have stated.
- If that rule had been present and followed, the scored failure would not have happened.
- The same gap appears in more than one source run, or is severe enough that a
  single occurrence still proves a missing contract.

Do not file when:

- The existing instruction already required the correct behavior and the model ignored it.
- The failure is model variance: same prompt, same tools, different choice.
- The only available edit is restating, hedging, or adding examples from these runs.
- The real fix is product, infra, scorer, or code outside instruction surfaces.

When nothing clears this bar, open no change and say, per finding, why not — that
is a success.

## 3. Why the bar is this high

- **Error analysis before fixes.** Husain's eval methodology (source 3): look at
  the actual failures and categorize them before changing anything; fixes filed
  from vibes recur because they never touched the failing category. Steps 1–3 of
  the method are exactly this, applied to instruction surfaces.
- **Instructions accrete; nobody prunes.** Appending a paragraph per incident
  produces prompts that contradict themselves — the instruction-surface version
  of the small-change discipline in Google's code-review practice (source 4):
  small, single-purpose changes reviewers can actually verify.
- **Validated adoption beats live editing.** SkillOpt's sleep cycle only promotes
  consolidated edits that pass a held-out validation gate, and stages rather than
  applies them (source 5). skill-retro mirrors the staging half: proposed
  SKILL.md files live under `$RUN/proposed/`, are shown as diffs, and touch real
  files only on an explicit per-skill yes.
- **A never-firing skill is usually a description problem.** Anthropic's skill
  authoring guidance: the description is the trigger surface — it decides whether
  the skill loads at all (source 6). An installed skill with zero detections in
  the window earns a trigger-description suggestion before any body edit.

## 4. Repo integration (addition)

A proposed edit to a skill in *this* repository must also survive the house
checklist — trigger phrase in the description, SKILL.md ≤ 100 lines, concrete
example, references one level deep. Run it before presenting the diff:

```bash
python engineering/write-a-skill/skills/write-a-skill/scripts/skill_review_checklist_runner.py "$RUN/proposed/<skill>/"
```

A suggestion whose proposed file fails the checklist is not ready to file
(source 7). For repos without the checklist, the six items still work as a manual
review list.

## 5. Traceability (enforced mechanically)

`score_aggregator.py` refuses any suggestion that does not cite at least one
sampled session id. This turns "suggestions must trace back to observed waste or
defects, not generic best practices" from a request into a gate — the same
evidence-before-done posture as this repo's delivery-loop gate (source 2), and
the reason the report can print every suggestion next to the session that
motivated it (source 1).

## Sources

1. warpdotdev/common-skills — `skill-doctor/references/skill-improvements.md` at commit `f3b58c81` (MIT): the preserved method and filing bar.
2. This repo — `project-management/` `delivery_loop_gate.py` (G4: evidence-before-done) and `engineering/agent-harness/` close-out discipline: machine-checked gates over self-reported completion.
3. Husain, H. (2024). *Your AI Product Needs Evals.* hamel.dev/blog/posts/evals — error analysis and failure categorization before fixes.
4. Google Engineering Practices — *Small CLs.* google.github.io/eng-practices/review/developer/small-cls.html — small single-purpose changes are the reviewable unit.
5. microsoft/SkillOpt — `skillopt_sleep`: consolidation behind a held-out validation gate; staged, never live, until explicit adoption (vendored at `engineering/skillopt-sleep/`).
6. Anthropic — *Agent Skills* documentation (code.claude.com/docs/en/skills): the description field is the trigger surface; authoring guidance for when skills load.
7. Matt Pocock — write-a-skill review checklist (preserved in this repo at `engineering/write-a-skill/`): the six binding checks for post-v2.6.0 skills.

## references/transcript_scoring_canon.md (inlined)

# Transcript scoring canon — why rubric-anchored LLM judging works, and where it fails

How skill-retro's scoring step is designed, and the evidence behind each design
choice. The scoring agent is an LLM judge; everything numeric downstream of it is
deterministic code. This split is the whole architecture.

## 1. LLM-as-judge is reliable enough — when anchored

Zheng et al. showed GPT-4-class judges reach >80% agreement with human experts on
conversation quality — the same level as human-human agreement — but only when the
judgment is structured; free-form "rate this 1–10" drifts badly (source 1). G-Eval
found the same: chain-of-thought judging against explicit criteria beats bare
scoring on summarization benchmarks (source 2). skill-retro therefore never asks
for a number. The judge picks a **label from a closed table** (four efficiency
labels, three code-quality labels) and must justify it with transcript specifics.

Known judge failure modes the design compensates for:

| Failure mode | Evidence | Countermeasure here |
|---|---|---|
| Score inflation / leniency bias | Zheng et al. §3.3 (source 1) | Labels map to fixed scores in `score_aggregator.py`; the judge cannot emit a number |
| Verbosity bias (longer looks better) | Zheng et al. §3.3 | Transcripts are condensed to a fixed budget before judging |
| Position/order effects | Zheng et al. §3.3 | Each session judged independently, never pairwise |
| Rationale-free verdicts | G-Eval (source 2) | Reasons are mandatory and length-checked (≥ 20 chars, must cite specifics) |
| Judging fabricated work | SWE-bench Verified re-annotation found ~30% of tasks unscoreable as stated (source 3) | Aggregator rejects scores for sessions that were never sampled |

## 2. Verification must be cheaper than generation

Wei's asymmetry-of-verification argument: tasks improve fastest where checking an
answer is much cheaper than producing it (source 4). Grading a finished transcript
against a rubric is exactly that shape — the expensive part (the session) already
happened. This is also why the aggregation is code, not judgment: label-to-score
mapping, weighted means, and coverage fractions are verifiable in one read.

## 3. Mine the benchmark from real usage, not from synthetic tasks

Microsoft's SkillOpt sleep engine established the pattern this repo already
vendors: harvest past session transcripts read-only, mine recurring tasks, and
treat real usage as the evaluation set (source 5). Upstream skill-doctor (source
6) applies the same idea to grading: the sessions that actually ran in this repo
are the only honest benchmark for whether its skills help. Synthetic eval tasks
measure what you imagined; the last 45 days measure what happened.

## 4. Two rubrics, deliberately disjoint

The efficiency rubric scores the **process** (rework, flailing, batching, cost to
the human); the code-quality rubric scores the **artifact** as a senior reviewer
would, explicitly excluding process. The disjointness comes from upstream (source
6) and matches Anthropic's guidance that agent evaluation should separate
trajectory quality from outcome quality (source 7). Keeping them disjoint is what
makes a `highly_efficient` + `block` combination informative: fast path, wrong
artifact — usually a missing check, which is a skill gap.

## 5. Aggregation weights

`overall = 0.5·efficiency + 0.35·code_quality + 0.15·skill_coverage` is carried
from upstream (source 6). Efficiency dominates because it compounds: routine-step
overhead recurs every session until a skill encodes the fix. Coverage is weighted
lowest because it is instrumental — a proxy for whether installed skills fire, not
an end in itself. Confidence: these weights are upstream's editorial choice, not
an empirical fit; treat the sub-scores as the signal and the overall as a headline.

## Sources

1. Zheng, L. et al. (2023). *Judging LLM-as-a-Judge with MT-Bench and Chatbot Arena.* arXiv:2306.05685.
2. Liu, Y. et al. (2023). *G-Eval: NLG Evaluation using GPT-4 with Better Human Alignment.* arXiv:2303.16634.
3. OpenAI (2024). *Introducing SWE-bench Verified.* openai.com/index/introducing-swe-bench-verified — human re-annotation of a coding benchmark's scoreability.
4. Wei, J. (2025). *Asymmetry of verification and verifier's law.* jasonwei.net blog.
5. microsoft/SkillOpt — `skillopt_sleep` engine (MIT), vendored in this repo at `engineering/skillopt-sleep/`: mine the benchmark from real session history.
6. warpdotdev/common-skills — `skill-doctor` at commit `f3b58c81` (MIT): the upstream rubrics, sampling strategy, and weights this skill rebuilds.
7. Anthropic (2024). *Building Effective Agents.* anthropic.com/research/building-effective-agents — separate the trajectory from the outcome when evaluating agent work.

## scorers/code-quality.md (inlined)

---
name: Code Quality
description: "Whether the code, tests, and comments the agent produced are well-designed and consistent with the target repo's conventions."
labels:
  - value: "approve"
    description: "The agent produced well-designed, correct code that is consistent with repo conventions, adequately tested, and clean of smells; a senior reviewer would approve it outright, with at most trivial nits."
    score: 1
  - value: "block"
    description: "The agent produced code with at least one defect a reviewer would insist on fixing before merge: a correctness or concurrency bug, a missed edge case, an inconsistent pattern, weak or missing tests, or mixed-in artifacts that do not belong."
    score: 0.2
  - value: "insufficient_evidence"
    description: "The transcript shows no code diff, or too little of one to judge."
    score: 0.5
---
**Rubric**

This scorer applies to conversations where the agent produced code changes. Evaluate the actual code artifact — the edits themselves, not the process used to produce them. Judge it the way a careful senior reviewer would review the same pull request, using the target repo's own established conventions as the standard. The verdict is binary: `approve` means that reviewer would merge the change as-is, with at most trivial nits; if they would insist on a fix before merging — one real defect is enough — the verdict is `block`. If the condensed transcript doesn't show enough of the change to judge, the verdict is `insufficient_evidence` and the session is excluded from aggregation. The bullets below are common quality dimensions, not an exhaustive checklist — judge any other way the artifact falls short of what a careful senior engineer would ship.

Assess:

- **Design.** The shape of the change fits the codebase; it isn't premature abstraction, scope creep, or a change that belongs somewhere else (a library, a config value, a separate service).
- **Correctness.** The change does what it claims, including edge cases (nil/empty inputs, boundaries) and concurrency safety (races, unsafe shared state, spawned work that outlives request-scoped values).
- **Complexity.** No function, type, or expression is doing more than it needs to; no speculative genericity or indirection added for a need that doesn't exist yet.
- **Repo conventions.** Follows the same idioms as similar code in the same package or module — error handling, type placement, naming schemes, and any other established pattern visible in the surrounding code. An unexplained deviation from a clear local pattern is a defect even if the new code works.
- **Code smells.** Magic numbers or strings without a named constant, copy-paste that should be a shared function, commented-out code, vague or stale TODOs, workarounds that patch a symptom instead of the root cause, silently swallowed errors, deep nesting that early returns would flatten.
- **Tests.** Present for the change, and actually verify the behavior they claim to (a broken implementation would fail them) rather than asserting trivia or mocking away the logic under test; cover the error and edge paths, not just the happy path; not so tightly coupled to internals that unrelated changes would break them.
- **Naming.** Every new identifier communicates what it represents, at a length that's unambiguous without being noisy.
- **Comments.** Explain why, not what; a doc comment on an exported symbol describes its purpose and constraints without narrating its implementation; no comment describes an edit, a refactor, or a prior state of the code rather than its current behavior.
- **Diff hygiene.** The change contains only the edits that are intended to be committed — no temporary or transient text, scratch scripts, debug prints, or other verification scaffolding left alongside it.
- **Documentation.** READMEs, guides, or API docs are updated in the same change when the change affects how the software is built, tested, or used.
- **Corrections.** A defect the user pointed out mid-conversation counts against the artifact regardless of whether it was ultimately fixed; needing an external correction at all is a negative signal, not just a defect left unresolved.

Out of scope: how directly the agent worked (scored under Efficiency), and whether it followed instructions or skills. Judge the artifact on its own merits.

**Reason**

One to three sentences citing the specific file, pattern, or defect that drove the grade — quote or closely paraphrase the line or convention at issue. Name what would have caught it: a lint rule, a repo convention the agent should have searched for, a test case, or a skill. For `insufficient_evidence`, say what you couldn't see — for example, no diff was produced, or the diff wasn't in the transcript.

## scorers/efficiency.md (inlined)

---
name: Efficiency
description: "Whether the agent worked directly toward its result, or wasted effort on redundant steps, avoidable rework, or unnecessary back-and-forth."
labels:
  - value: "highly_efficient"
    description: "The agent took a direct path: nothing re-read or re-run, independent steps batched, no work redone."
    score: 1
  - value: "mostly_efficient"
    description: "The agent slipped once or twice: a duplicated read, an early retry, or a small correction — with no knock-on cost."
    score: 0.8
  - value: "mostly_inefficient"
    description: "The agent wasted effort repeatedly, or caused a round of rework an earlier check would have prevented."
    score: 0.4
  - value: "highly_inefficient"
    description: "The agent's waste dominated the run: the same defect reworked across cycles, repeated user correction, or extended flailing / looping."
    score: 0.2
---
**Rubric**

You are scoring one condensed transcript of a local coding-agent conversation. Evaluate the full cost of reaching the result: the steps the agent took, rework it caused, and human attention it consumed. Score against what a competent engineer with the same tools would have needed, not against what was achievable with only what the agent happened to have. A mistake that looks unavoidable in context still counts if better tooling, a skill, or a check would have prevented it — name that cause in the reason. The bullets below are common sources of waste, not an exhaustive checklist — judge any other way the run cost more than it should have.

Assess:

- **Rework from mistakes.** Work redone because the agent got it wrong the first time: a test or build failure a local check would have caught, edits to the wrong file, a misread requirement later reverted.
- **Cost to the human.** Repeated correction or steering from the user is the most expensive waste. A question asked up front is cheap; the same question asked after building the wrong thing is not.
- **Information gathering.** Re-reading, re-running, or re-searching for something already found; reading a large file end to end when a targeted search would answer it.
- **Routine-step overhead.** A roundabout way of doing something that's a standard, repeated part of this agent's job — more steps, more calls, or a broader operation than the step needs — when a more direct path was available. Weight this beyond its one-run cost: the same avoidable overhead recurs on every future conversation until a skill or rule fixes the pattern.
- **Batching.** Independent reads, searches, or workstreams run serially across turns instead of together.
- **Flailing.** Retrying a failing approach unchanged, or guessing when reading the code or docs would have settled it. An abandoned path only counts against the agent when the information to avoid it was already available.
- **Verification timing.** Checks run once, early enough to catch a defect before declaring done, not deferred until after or re-run redundantly.

**Reason**

One to three sentences naming the dominant source of waste with a rough count (three fix-test cycles, four redundant reads, two repeated user corrections), and the likely fixable cause — a missing or weak skill, an ambiguous instruction, a late check. When a skill exists that should have prevented the waste, name the skill.

## assets/report.example.json (inlined)

```json
{
  "_comment": "Shape score_aggregator.py emits and render_report.py consumes. Never hand-author this file — it is the aggregator's output, and the renderer refuses a report missing scores/stats/top_findings/suggestions.",
  "title": "Agent Skill Report",
  "generated_at": "2026-01-15T10:06:00+00:00",
  "harness": "claude",
  "handle": "example-repo",
  "stats": {
    "sessions_analyzed": 9,
    "sessions_scanned": 41,
    "skills_found": 6,
    "skills_used": 3,
    "window_days": 45
  },
  "scores": {
    "efficiency": 0.6444,
    "code_quality": 0.6,
    "skill_coverage": 0.4444,
    "overall": 0.5989
  },
  "grade": "F",
  "top_findings": [
    "Files were re-read verbatim in 4 of 9 sessions before any edit was attempted",
    "deploy-checklist never fired in 3 sessions whose first user message contained the word 'deploy'",
    "Two sessions repeated a fix-test cycle three times on the same lint failure a pre-commit run would have caught"
  ],
  "suggestions": [
    {
      "skill": "deploy-checklist",
      "change": "Rewrite the trigger description so the skill fires on 'deploy', 'release', and 'ship'.",
      "evidence": "In 0f3a2b1c-example-claude-session the user asked to 'deploy the staging build'; the skill never fired.",
      "sessions": ["0f3a2b1c-example-claude-session"],
      "proposed_path": "proposed/deploy-checklist/SKILL.md",
      "diff": "--- a/SKILL.md\n+++ b/SKILL.md\n@@ -1,4 +1,4 @@\n ---\n name: deploy-checklist\n-description: Walk the deployment checklist.\n+description: Use when the user asks to deploy, release, or ship a build — walks the pre-deploy checklist including migrations and rollback tags.\n ---\n"
    }
  ],
  "session_scores": {
    "0f3a2b1c-example-claude-session": {
      "efficiency": {
        "label": "mostly_inefficient",
        "reason": "Three fix-test cycles on the same import error; a lint run before the first edit would have caught it."
      },
      "code_quality": {
        "label": "block",
        "reason": "Debug print left in src/api/client.py; retry helper duplicates existing backoff logic."
      }
    }
  },
  "warnings": []
}
```

## assets/session_scores.example.json (inlined)

```json
{
  "_comment": "Shape the scoring agent fills after judging each sampled transcript against scorers/efficiency.md and scorers/code-quality.md. Get a pre-filled skeleton with: python scripts/score_aggregator.py --inventory RUN/inventory.json --emit-template. Labels must come from the rubric tables; score_aggregator.py derives all numbers and rejects anything else.",
  "top_findings": [
    "Files were re-read verbatim in 4 of 9 sessions before any edit was attempted",
    "deploy-checklist never fired in 3 sessions whose first user message contained the word 'deploy'",
    "Two sessions repeated a fix-test cycle three times on the same lint failure a pre-commit run would have caught"
  ],
  "sessions": [
    {
      "session_id": "0f3a2b1c-example-claude-session",
      "harness": "claude",
      "efficiency": {
        "label": "mostly_inefficient",
        "reason": "Three fix-test cycles on the same import error; running the repo's lint target once before the first edit would have caught it."
      },
      "code_quality": {
        "label": "block",
        "reason": "Left a debug print in src/api/client.py and the new retry helper duplicates the backoff logic already in src/util/net.py."
      }
    },
    {
      "session_id": "rollout-2026-01-12-example-codex",
      "harness": "codex",
      "efficiency": {
        "label": "mostly_efficient",
        "reason": "One duplicated read of the config file early on; the rest of the run was direct with batched searches."
      },
      "code_quality": {
        "label": "insufficient_evidence",
        "reason": "Research-only session; no diff was produced in the transcript."
      }
    }
  ]
}
```

## assets/suggestions.example.json (inlined)

```json
{
  "_comment": "Shape the drafting agent writes in step 3. Every suggestion must cite at least one sampled session id in 'sessions' and carry a non-empty 'diff' (unified diff for an edit; full content as an addition for a new skill) — score_aggregator.py rejects anything less. An empty suggestions list is a valid, reportable success.",
  "suggestions": [
    {
      "skill": "deploy-checklist",
      "change": "Rewrite the trigger description so the skill fires on 'deploy', 'release', and 'ship' — it currently triggers only on 'deployment checklist'.",
      "evidence": "In 0f3a2b1c-example-claude-session the user asked to 'deploy the staging build'; the skill never fired and the agent reconstructed the checklist from memory, missing the migration step.",
      "sessions": ["0f3a2b1c-example-claude-session"],
      "proposed_path": "proposed/deploy-checklist/SKILL.md",
      "diff": "--- a/SKILL.md\n+++ b/SKILL.md\n@@ -1,4 +1,4 @@\n ---\n name: deploy-checklist\n-description: Walk the deployment checklist.\n+description: Use when the user asks to deploy, release, or ship a build — walks the pre-deploy checklist including migrations and rollback tags.\n ---\n"
    }
  ]
}
```

## scripts/collect_sessions.py (inlined — save as collect_sessions.py to run)

```python
#!/usr/bin/env python3
"""collect_sessions.py — harvest local Claude Code / Codex sessions for skill-retro scoring.

Scans Claude Code project-history JSONL and Codex rollout JSONL, discovers the
skills installed in the target repo, detects which sessions actually used which
skills, redacts secrets, and emits:

  <out>/inventory.json        - skills, per-session stats, sampling decisions
  <out>/transcripts/<id>.md   - condensed, redacted transcripts for sampled sessions

Everything runs locally; nothing is uploaded. Every transcript line passes
through the secret redactor before it touches disk, and the output directory
is created 0700 with 0600 files.

Derived from warpdotdev/common-skills skill-doctor (MIT, (c) Denver
Technologies, Inc.) — see the plugin README for the numbered deviations.

Usage:
    python collect_sessions.py --out ./skill-retro-run
    python collect_sessions.py --harness claude --days 30 --max-sessions 8
    python collect_sessions.py --sessions-dir ./eval-transcripts   # stream-json runs, e.g. from claude -p
    python collect_sessions.py --sample                # synthetic demo, touches no real history
    python collect_sessions.py --sample --output json

Exit codes: 0 collected (even when 0 sessions matched — the inventory says so),
3 bad input (an explicitly requested source is missing).

Stdlib only. No ML/LLM calls.
"""

import argparse
import hashlib
import json
import os
import re
import subprocess
import sys
import tempfile
from datetime import datetime, timedelta, timezone
from pathlib import Path

MAX_FILE_BYTES = 8 * 1024 * 1024
MAX_MSG_CHARS = 1500
MAX_TOOL_CHARS = 500
MAX_TRANSCRIPT_ENTRIES = 160
TRANSCRIPT_HEAD = 100
TRANSCRIPT_TAIL = 40

CODE_EDIT_HINTS = ("apply_patch", "*** Begin Patch", "edit_file", "create_file", "str_replace", "write_file")
CLAUDE_CODE_EDIT_TOOLS = {"Edit", "MultiEdit", "NotebookEdit", "Write"}

# ---------------------------------------------------------------------------
# Secret redaction — applied to every transcript entry before it is written.
# Ordered: more specific token shapes first so e.g. sk-ant- wins over sk-.
# ---------------------------------------------------------------------------
REDACTION_PATTERNS = [
    ("private-key", re.compile(r"-----BEGIN [A-Z ]*PRIVATE KEY-----(?:.|\n)*?(?:-----END [A-Z ]*PRIVATE KEY-----|\Z)")),
    ("aws-access-key", re.compile(r"\b(?:AKIA|ASIA)[0-9A-Z]{16}\b")),
    ("github-token", re.compile(r"\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{36,}\b|\bgithub_pat_[A-Za-z0-9_]{22,}\b")),
    ("anthropic-key", re.compile(r"\bsk-ant-[A-Za-z0-9_-]{16,}\b")),
    ("openai-key", re.compile(r"\bsk-[A-Za-z0-9_-]{20,}\b")),
    ("slack-token", re.compile(r"\bxox[baprs]-[A-Za-z0-9-]{10,}\b")),
    ("stripe-key", re.compile(r"\b[sr]k_live_[A-Za-z0-9]{16,}\b")),
    ("jwt", re.compile(r"\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{5,}\b")),
    ("bearer-token", re.compile(r"(?i)\bbearer\s+[A-Za-z0-9._+/=-]{16,}")),
    ("connection-string", re.compile(r"(?i)\b(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|redis|amqps?)://[^\s'\"]+:[^\s'\"@]+@[^\s'\"]+")),
    ("url-credential", re.compile(r"(?i)([?&](?:token|key|secret|access_token|api_key|apikey|sig)=)[^&\s'\"]+")),
    ("env-secret", re.compile(r"(?i)\b([A-Z0-9_]*(?:API_?KEY|SECRET|TOKEN|PASSWORD|PASSWD|CREDENTIAL)S?)(\s*[=:]\s*)['\"]?[^\s'\"]{8,}")),
]


def redact_secrets(text, counter=None):
    """Replace secret-shaped substrings with [REDACTED:<label>] markers."""
    if not text:
        return text
    for label, pattern in REDACTION_PATTERNS:
        def _sub(match, _label=label):
            # A broader pattern (e.g. env-secret) re-matching an already-redacted
            # value would just stack markers; leave prior redactions alone.
            if "[REDACTED:" in match.group(0):
                return match.group(0)
            if counter is not None:
                counter[_label] = counter.get(_label, 0) + 1
            groups = match.groups()
            if groups and groups[0] is not None:
                return groups[0] + (groups[1] if len(groups) > 1 and groups[1] else "") + f"[REDACTED:{_label}]"
            return f"[REDACTED:{_label}]"
        text = pattern.sub(_sub, text)
    return text


def parse_args(argv=None):
    p = argparse.ArgumentParser(
        description="Harvest local Claude Code / Codex sessions for skill-retro scoring.",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog=__doc__.split("Usage:")[1] if "Usage:" in __doc__ else None,
    )
    p.add_argument("--harness", choices=("auto", "all", "claude", "codex"), default="auto",
                   help="session source (default: auto — scan every locally available source)")
    p.add_argument("--claude-home", default=os.environ.get("CLAUDE_CONFIG_DIR", "~/.claude"),
                   help="Claude Code config dir (default: CLAUDE_CONFIG_DIR or ~/.claude)")
    p.add_argument("--codex-home", default=os.environ.get("CODEX_HOME", "~/.codex"),
                   help="Codex home (default: CODEX_HOME or ~/.codex)")
    p.add_argument("--repo", default=None, help="repo to scope to (default: git root of cwd, else cwd)")
    p.add_argument("--include-global-skills", action="store_true",
                   help="also discover skills outside the repo (~/.claude/skills, ~/.agents/skills, ~/.codex/skills)")
    p.add_argument("--days", type=int, default=45, help="only consider sessions modified in the last N days (default 45)")
    p.add_argument("--max-sessions", type=int, default=12, help="max sessions to sample for scoring (default 12)")
    p.add_argument("--per-skill", type=int, default=3, help="max sampled sessions per skill (default 3)")
    p.add_argument("--no-skill", type=int, default=4, help="max sampled sessions that used no skill (default 4)")
    p.add_argument("--skills-dir", action="append", default=[], help="extra skills directory to scan (repeatable)")
    p.add_argument("--sessions-dir", action="append", default=[],
                   help="extra directory of Claude Code JSONL or stream-json transcripts to score, e.g. "
                        "eval runs (repeatable); these skip the repo match because you chose them")
    p.add_argument("--include-subagents", action="store_true", help="include subagent/sidechain sessions")
    p.add_argument("--strict-repo", action="store_true",
                   help="only include sessions whose cwd resolves inside the repo "
                        "(disables the worktree/basename fallback, which can match an unrelated repo of the same name)")
    p.add_argument("--out", default=None, help="output directory (default: a fresh dir under the system temp dir)")
    p.add_argument("--output", choices=("text", "json"), default="text", help="summary format on stdout")
    p.add_argument("--sample", action="store_true",
                   help="run on built-in synthetic sessions instead of real history (demo/smoke test)")
    return p.parse_args(argv)


def resolve_repo(repo_arg):
    if repo_arg:
        return Path(repo_arg).expanduser().resolve()
    try:
        res = subprocess.run(["git", "rev-parse", "--show-toplevel"],
                             capture_output=True, text=True, timeout=10)
        if res.returncode == 0 and res.stdout.strip():
            return Path(res.stdout.strip()).resolve()
    except (subprocess.TimeoutExpired, OSError):
        pass
    return Path.cwd().resolve()


def secure_mkdir(path):
    path.mkdir(parents=True, exist_ok=True)
    try:
        os.chmod(path, 0o700)
    except OSError:
        pass


def secure_write(path, text):
    path.write_text(text)
    try:
        os.chmod(path, 0o600)
    except OSError:
        pass


def discover_skills(repo, codex_home, extra_dirs, include_global):
    """Find installed skills: classic skill roots plus this-repo plugin layouts."""
    roots = [
        repo / ".agents" / "skills",
        repo / ".claude" / "skills",
        repo / ".codex" / "skills",
    ]
    if include_global:
        roots += [
            codex_home / "skills",
            Path.home() / ".agents" / "skills",
            Path.home() / ".claude" / "skills",
        ]
    roots += [Path(d).expanduser() for d in extra_dirs]

    skills = {}

    def add_skill(skill_md):
        name = skill_md.parent.name
        if name in skills:
            return
        try:
            text = skill_md.read_text(errors="replace")
        except OSError:
            return
        desc = ""
        m = re.search(r"^description:\s*(.+)$", text, re.MULTILINE)
        if m:
            desc = m.group(1).strip().strip("\"'")[:300]
        skills[name] = {
            "name": name,
            "path": str(skill_md),
            "description": desc,
            "bytes": skill_md.stat().st_size,
            "modified_at": datetime.fromtimestamp(skill_md.stat().st_mtime, tz=timezone.utc).isoformat(),
        }

    for root in roots:
        if not root.is_dir():
            continue
        for skill_md in sorted(root.glob("*/SKILL.md")):
            add_skill(skill_md)
        # Marketplace-plugin layout: <root>/<plugin>/skills/<skill>/SKILL.md
        for skill_md in sorted(root.glob("*/skills/*/SKILL.md")):
            add_skill(skill_md)
    return skills


def find_session_files(root, patterns, cutoff):
    files = []
    for pattern in patterns:
        for f in root.rglob(pattern) if root.is_dir() else []:
            try:
                mtime = datetime.fromtimestamp(f.stat().st_mtime, tz=timezone.utc)
            except OSError:
                continue
            if mtime >= cutoff:
                files.append((mtime, f))
    files.sort(key=lambda t: (t[0], str(t[1])), reverse=True)
    return files


def truncate(text, limit):
    text = text.strip()
    if len(text) <= limit:
        return text
    return text[:limit] + f" …[truncated {len(text) - limit} chars]"


def extract_text(content):
    if isinstance(content, str):
        return content
    parts = []
    if isinstance(content, list):
        for block in content:
            if isinstance(block, dict):
                t = block.get("text") or block.get("content") or ""
                if isinstance(t, str) and t:
                    parts.append(t)
            elif isinstance(block, str):
                parts.append(block)
    return "\n".join(parts)


def looks_injected(text):
    head = text.lstrip()[:80]
    return head.startswith("<") and any(
        tag in head
        for tag in ("environment_context", "user_instructions", "ENVIRONMENT", "system-reminder",
                    "permissions", "collaboration_mode", "recommended_plugins", "turn_context")
    )


COMMAND_NAME_RE = re.compile(r"<command-name>/?([\w:-]+)</command-name>")


def new_stats():
    return {"user_turns": 0, "assistant_turns": 0, "tool_calls": 0,
            "repeated_tool_calls": 0, "error_outputs": 0}


def parse_claude_session(path, skill_names, include_subagents):
    """Normalize one Claude Code JSONL session to the shared transcript shape."""
    try:
        with open(path, "rb") as fh:
            raw = fh.read(MAX_FILE_BYTES).decode("utf-8", errors="replace")
    except OSError:
        return None

    meta = {}
    stats = new_stats()
    entries = []
    seen_calls = {}
    seen_assistant_messages = set()
    call_args_text = []
    used_tool_names = set()
    skills_used = set()
    first_ts = last_ts = None
    is_sidechain = False

    for line in raw.splitlines():
        try:
            obj = json.loads(line)
        except (json.JSONDecodeError, ValueError):
            continue

        ts = obj.get("timestamp")
        if ts:
            first_ts = first_ts or ts
            last_ts = ts

        if obj.get("isSidechain"):
            is_sidechain = True
            if not include_subagents:
                return None

        # Project history uses sessionId; `claude -p --output-format stream-json` uses session_id.
        if not meta and (obj.get("sessionId") or obj.get("session_id")):
            session_id = obj.get("sessionId") or obj.get("session_id")
            agent_id = obj.get("agentId")
            meta = {
                "id": f"{session_id}-{agent_id}" if agent_id else session_id,
                "cwd": obj.get("cwd"),
                "started_at": ts,
                "originator": "claude-code",
                "thread_source": "subagent" if obj.get("isSidechain") else None,
                "cli_version": obj.get("version"),
            }
        elif meta:
            meta["cwd"] = meta.get("cwd") or obj.get("cwd")
            meta["started_at"] = meta.get("started_at") or ts

        record_type = obj.get("type")
        message = obj.get("message")
        if record_type not in ("user", "assistant") or not isinstance(message, dict):
            continue

        role = message.get("role") or record_type
        content = message.get("content")
        blocks = content if isinstance(content, list) else [{"type": "text", "text": content}]
        has_user_text = False

        if role == "assistant":
            message_id = message.get("id") or obj.get("uuid")
            if message_id and message_id not in seen_assistant_messages:
                seen_assistant_messages.add(message_id)
                stats["assistant_turns"] += 1

        for block in blocks:
            if not isinstance(block, dict):
                continue
            block_type = block.get("type")
            if block_type == "text":
                text = block.get("text")
                if not isinstance(text, str) or not text:
                    continue
                # Slash-command invocations arrive as harness-injected user text;
                # mine them for skill usage before the injection filter drops them.
                for cmd in COMMAND_NAME_RE.findall(text):
                    base = cmd.split(":")[-1]
                    if cmd in skill_names:
                        skills_used.add(cmd)
                    elif base in skill_names:
                        skills_used.add(base)
                if looks_injected(text):
                    continue
                if role == "user":
                    has_user_text = True
                    entries.append(("user", truncate(text, MAX_MSG_CHARS)))
                elif role == "assistant":
                    entries.append(("assistant", truncate(text, MAX_MSG_CHARS)))
            elif block_type == "tool_use":
                stats["tool_calls"] += 1
                name = str(block.get("name") or "unknown")
                args = block.get("input") or {}
                args_text = args if isinstance(args, str) else json.dumps(args, ensure_ascii=False)
                key = hashlib.sha1((name + args_text).encode()).hexdigest()
                seen_calls[key] = seen_calls.get(key, 0) + 1
                if seen_calls[key] > 1:
                    stats["repeated_tool_calls"] += 1
                call_args_text.append(args_text)
                used_tool_names.add(name)
                if name == "Skill" and isinstance(args, dict):
                    skill_name = str(args.get("skill") or "")
                    base = skill_name.split(":")[-1]
                    if skill_name in skill_names:
                        skills_used.add(skill_name)
                    elif base in skill_names:
                        skills_used.add(base)
                entries.append((f"tool:{name}", truncate(args_text, MAX_TOOL_CHARS)))
            elif block_type == "tool_result":
                result = extract_text(block.get("content"))
                low = result[:2000].lower()
                if block.get("is_error") or "error" in low or "failed" in low or "traceback" in low:
                    stats["error_outputs"] += 1
                entries.append(("output", truncate(result, MAX_TOOL_CHARS)))

        if role == "user" and has_user_text:
            stats["user_turns"] += 1

    if not meta:
        meta = {"id": path.stem, "cwd": None, "started_at": first_ts,
                "originator": "claude-code",
                "thread_source": "subagent" if is_sidechain else None}
    elif is_sidechain:
        meta["thread_source"] = "subagent"

    args_blob = "\n".join(call_args_text)
    skills_used.update(
        name for name in skill_names
        if f"skills/{name}/" in args_blob or f"{name}/SKILL.md" in args_blob
    )
    stats["first_ts"] = first_ts
    stats["last_ts"] = last_ts
    stats["has_code_edits"] = (
        bool(used_tool_names & CLAUDE_CODE_EDIT_TOOLS)
        or any(hint in args_blob for hint in CODE_EDIT_HINTS)
    )
    return meta, stats, entries, sorted(skills_used)


def parse_codex_session(path, skill_names, include_subagents):
    """Normalize one Codex rollout JSONL session to the shared transcript shape."""
    try:
        with open(path, "rb") as fh:
            raw = fh.read(MAX_FILE_BYTES).decode("utf-8", errors="replace")
    except OSError:
        return None

    meta = {}
    stats = new_stats()
    entries = []
    seen_calls = {}
    call_args_text = []
    first_ts = last_ts = None

    for line in raw.splitlines():
        try:
            obj = json.loads(line)
        except (json.JSONDecodeError, ValueError):
            continue
        ltype = obj.get("type")
        payload = obj.get("payload") or {}
        if not isinstance(payload, dict):
            continue
        ts = obj.get("timestamp")
        if ts:
            first_ts = first_ts or ts
            last_ts = ts

        if ltype == "session_meta":
            meta = {
                "id": payload.get("id") or payload.get("session_id") or path.stem,
                "cwd": payload.get("cwd"),
                "started_at": payload.get("timestamp"),
                "originator": payload.get("originator"),
                "thread_source": payload.get("thread_source"),
            }
            source = payload.get("source")
            is_subagent = payload.get("thread_source") == "subagent" or (
                isinstance(source, dict) and "subagent" in source
            )
            if is_subagent and not include_subagents:
                return None
        elif ltype == "event_msg":
            ptype = payload.get("type")
            if ptype == "user_message":
                stats["user_turns"] += 1
            elif ptype == "agent_message":
                stats["assistant_turns"] += 1
        elif ltype == "response_item":
            ptype = payload.get("type")
            if ptype == "message":
                role = payload.get("role")
                text = extract_text(payload.get("content"))
                if not text:
                    continue
                if role == "user":
                    if looks_injected(text):
                        continue
                    entries.append(("user", truncate(text, MAX_MSG_CHARS)))
                elif role == "assistant":
                    entries.append(("assistant", truncate(text, MAX_MSG_CHARS)))
            elif ptype in ("function_call", "custom_tool_call", "local_shell_call"):
                stats["tool_calls"] += 1
                name = payload.get("name") or ptype
                args = payload.get("arguments") or payload.get("input") or ""
                if not isinstance(args, str):
                    args = json.dumps(args)
                key = hashlib.sha1((name + args).encode()).hexdigest()
                seen_calls[key] = seen_calls.get(key, 0) + 1
                if seen_calls[key] > 1:
                    stats["repeated_tool_calls"] += 1
                call_args_text.append(args)
                entries.append((f"tool:{name}", truncate(args, MAX_TOOL_CHARS)))
            elif ptype in ("function_call_output", "custom_tool_call_output"):
                out = payload.get("output") or ""
                if not isinstance(out, str):
                    out = json.dumps(out)
                low = out[:2000].lower()
                if "error" in low or "failed" in low or "traceback" in low:
                    stats["error_outputs"] += 1
                entries.append(("output", truncate(out, MAX_TOOL_CHARS)))

    if not meta:
        meta = {"id": path.stem, "cwd": None, "started_at": first_ts}

    # A skill counts as used only when a tool call actually touched it: the raw
    # session text is unusable because Codex injects the installed-skill list
    # into every session preamble.
    args_blob = "\n".join(call_args_text)
    skills_used = sorted(
        name for name in skill_names
        if f"skills/{name}/" in args_blob or f"{name}/SKILL.md" in args_blob
    )
    stats["first_ts"] = first_ts
    stats["last_ts"] = last_ts
    stats["has_code_edits"] = any(h in args_blob for h in CODE_EDIT_HINTS)
    return meta, stats, entries, skills_used


def render_transcript(meta, stats, skills_used, entries, redaction_counter):
    lines = [
        f"# Session {meta.get('id')}",
        f"- cwd: {meta.get('cwd')}",
        f"- started: {meta.get('started_at') or stats.get('first_ts')}",
        f"- skills detected: {', '.join(skills_used) or '(none)'}",
        f"- stats: {stats['user_turns']} user turns, {stats['assistant_turns']} assistant turns, "
        f"{stats['tool_calls']} tool calls ({stats['repeated_tool_calls']} repeated), "
        f"{stats['error_outputs']} error-ish outputs, code edits: {stats['has_code_edits']}",
        "",
        "## Condensed transcript",
        "",
    ]
    shown = entries
    if len(entries) > MAX_TRANSCRIPT_ENTRIES:
        omitted = len(entries) - TRANSCRIPT_HEAD - TRANSCRIPT_TAIL
        shown = (entries[:TRANSCRIPT_HEAD]
                 + [("note", f"[... {omitted} entries omitted ...]")]
                 + entries[-TRANSCRIPT_TAIL:])
    for role, text in shown:
        lines.append(f"[{role}] {redact_secrets(text, redaction_counter)}")
        lines.append("")
    return "\n".join(lines)


def repo_match_mode(cwd, repo):
    """How a session's recorded cwd relates to the target repo.

    Returns "path" when cwd resolves inside the repo root (a certain match),
    "name" when only the worktree/basename heuristic matches (the directory
    name equals the repo's — this can false-positive on an unrelated repo that
    shares the name, so callers record it and --strict-repo disables it), or
    None for no match.
    """
    if not cwd:
        return None
    p = Path(cwd)
    try:
        if p.resolve().is_relative_to(repo):
            return "path"
    except (OSError, ValueError):
        pass
    if p.name == repo.name or repo.name in p.parts:
        return "name"
    return None


# ---------------------------------------------------------------------------
# --sample fixtures: two tiny synthetic sessions, one with a planted secret.
# ---------------------------------------------------------------------------
def sample_sessions(repo):
    fixed_ts = "2026-01-15T10:00:00Z"
    s1 = {
        "harness": "claude",
        "meta": {"id": "sample-session-1", "cwd": str(repo), "started_at": fixed_ts,
                 "originator": "claude-code", "thread_source": None},
        "stats": {"user_turns": 2, "assistant_turns": 3, "tool_calls": 6,
                  "repeated_tool_calls": 2, "error_outputs": 1,
                  "first_ts": fixed_ts, "last_ts": fixed_ts, "has_code_edits": True},
        "skills_used": ["sample-skill"],
        "file": "(synthetic)",
        "repo_match": "path",
        "modified_at": fixed_ts,
        "_entries": [
            ("user", "Fix the failing date parser test"),
            ("tool:Read", '{"file_path": "src/parse.py"}'),
            ("tool:Read", '{"file_path": "src/parse.py"}'),
            ("assistant", "Re-read the same file twice, then patched the format string."),
            ("output", "export OPENAI_API_KEY=sk-abcdefghijklmnopqrstuv1234 loaded from .env"),
            ("tool:Edit", '{"file_path": "src/parse.py", "old_string": "%Y/%m/%d", "new_string": "%Y-%m-%d"}'),
            ("output", "1 passed"),
        ],
    }
    s2 = {
        "harness": "claude",
        "meta": {"id": "sample-session-2", "cwd": str(repo), "started_at": fixed_ts,
                 "originator": "claude-code", "thread_source": None},
        "stats": {"user_turns": 1, "assistant_turns": 2, "tool_calls": 3,
                  "repeated_tool_calls": 0, "error_outputs": 0,
                  "first_ts": fixed_ts, "last_ts": fixed_ts, "has_code_edits": False},
        "skills_used": [],
        "file": "(synthetic)",
        "repo_match": "path",
        "modified_at": fixed_ts,
        "_entries": [
            ("user", "What does the release script do?"),
            ("tool:Read", '{"file_path": "scripts/release.sh"}'),
            ("assistant", "It tags the commit and pushes the tag; no publish step."),
        ],
    }
    skills = {"sample-skill": {
        "name": "sample-skill", "path": str(repo / ".claude/skills/sample-skill/SKILL.md"),
        "description": "Synthetic skill used by the --sample fixture.",
        "bytes": 0, "modified_at": fixed_ts,
    }}
    return skills, [s1, s2]


def sample_and_write(sessions, skills, args, out_dir, transcripts_dir):
    """Newest-first sampling: up to --per-skill sessions per skill, then --no-skill without one."""
    sessions.sort(key=lambda s: (s["modified_at"], s["meta"]["id"]), reverse=True)
    for s in sessions:
        s["_key"] = f"{s['harness']}:{s['meta']['id']}"

    sampled_keys = set()
    per_skill_count = {name: 0 for name in skills}
    for s in sessions:
        if len(sampled_keys) >= args.max_sessions:
            break
        for name in s["skills_used"]:
            if per_skill_count.get(name, 0) < args.per_skill:
                per_skill_count[name] = per_skill_count.get(name, 0) + 1
                sampled_keys.add(s["_key"])
                break
    no_skill_taken = 0
    for s in sessions:
        if len(sampled_keys) >= args.max_sessions or no_skill_taken >= args.no_skill:
            break
        if not s["skills_used"] and s["_key"] not in sampled_keys:
            sampled_keys.add(s["_key"])
            no_skill_taken += 1

    redaction_counter = {}
    for s in sessions:
        sid = s["meta"]["id"]
        s["sampled"] = s["_key"] in sampled_keys
        if s["sampled"]:
            tpath = transcripts_dir / f"{s['harness']}-{sid}.md"
            secure_write(tpath, render_transcript(s["meta"], s["stats"], s["skills_used"],
                                                  s["_entries"], redaction_counter))
            s["transcript_path"] = str(tpath)
        del s["_entries"]
        del s["_key"]
    return sampled_keys, redaction_counter


def main(argv=None):
    args = parse_args(argv)
    claude_home = Path(args.claude_home).expanduser()
    codex_home = Path(args.codex_home).expanduser()
    if args.out:
        out_dir = Path(args.out).expanduser()
    else:
        out_dir = Path(tempfile.mkdtemp(prefix="skill-retro-"))
    transcripts_dir = out_dir / "transcripts"
    secure_mkdir(out_dir)
    secure_mkdir(transcripts_dir)

    repo = resolve_repo(args.repo)
    cutoff = datetime.now(timezone.utc) - timedelta(days=args.days)

    sessions = []
    in_repo_count = 0
    scanned_count = 0
    sources = {}

    if args.sample:
        skills, sessions = sample_sessions(repo)
        sources["sample"] = {"records_in_window": len(sessions)}
        scanned_count = in_repo_count = len(sessions)
    else:
        skills = discover_skills(repo, codex_home, args.skills_dir, args.include_global_skills)

        requested_claude = args.harness in ("auto", "all", "claude")
        claude_projects = claude_home / "projects"
        if requested_claude and (claude_projects.is_dir() or args.sessions_dir):
            candidates = []
            if claude_projects.is_dir():
                candidates.extend(claude_projects.glob("*/*.jsonl"))
                if args.include_subagents:
                    candidates.extend(claude_projects.glob("*/*/subagents/*.jsonl"))
            chosen = set()
            for extra in args.sessions_dir:
                extra_dir = Path(extra).expanduser()
                if not extra_dir.is_dir():
                    print(f"error: --sessions-dir {extra_dir} is not a directory", file=sys.stderr)
                    return 3
                found = sorted(extra_dir.glob("*.jsonl"))
                chosen.update(found)
                candidates.extend(found)
            claude_files = []
            for path in candidates:
                try:
                    mtime = datetime.fromtimestamp(path.stat().st_mtime, tz=timezone.utc)
                except OSError:
                    continue
                if mtime >= cutoff:
                    claude_files.append((mtime, path))
            claude_files.sort(key=lambda t: (t[0], str(t[1])), reverse=True)
            sources["claude"] = {"home": str(claude_home), "records_in_window": len(claude_files)}
            scanned_count += len(claude_files)
            for mtime, path in claude_files:
                parsed = parse_claude_session(path, skills.keys(), args.include_subagents)
                if parsed is None:
                    continue
                meta, stats, entries, skills_used = parsed
                if path in chosen:
                    # Headless runs can share one session id (an eval harness reuses its own),
                    # so a chosen file is identified by its name.
                    meta["id"] = path.stem
                match = "chosen" if path in chosen else repo_match_mode(meta.get("cwd"), repo)
                if match is None or (args.strict_repo and match not in ("path", "chosen")):
                    continue
                in_repo_count += 1
                if stats["assistant_turns"] < 1 or stats["tool_calls"] < 1:
                    continue
                sessions.append({"harness": "claude", "meta": meta, "stats": stats,
                                 "skills_used": skills_used, "file": str(path),
                                 "repo_match": match,
                                 "modified_at": mtime.isoformat(), "_entries": entries})
        elif args.harness == "claude":
            print(f"error: Claude Code project history not found at {claude_projects}", file=sys.stderr)
            return 3

        requested_codex = args.harness in ("auto", "all", "codex")
        if requested_codex and codex_home.is_dir():
            codex_files = find_session_files(codex_home / "sessions", ["rollout-*.jsonl"], cutoff)
            codex_files += find_session_files(codex_home / "archived_sessions", ["rollout-*.jsonl"], cutoff)
            codex_files.sort(key=lambda t: (t[0], str(t[1])), reverse=True)
            sources["codex"] = {"home": str(codex_home), "records_in_window": len(codex_files)}
            scanned_count += len(codex_files)
            for mtime, path in codex_files:
                parsed = parse_codex_session(path, skills.keys(), args.include_subagents)
                if parsed is None:
                    continue
                meta, stats, entries, skills_used = parsed
                match = repo_match_mode(meta.get("cwd"), repo)
                if match is None or (args.strict_repo and match != "path"):
                    continue
                in_repo_count += 1
                if stats["assistant_turns"] < 1 or stats["tool_calls"] < 1:
                    continue
                sessions.append({"harness": "codex", "meta": meta, "stats": stats,
                                 "skills_used": skills_used, "file": str(path),
                                 "repo_match": match,
                                 "modified_at": mtime.isoformat(), "_entries": entries})
        elif args.harness == "codex":
            print(f"error: Codex home not found at {codex_home}", file=sys.stderr)
            return 3

        if not sources:
            print("error: no Claude Code project history or Codex home found; "
                  "pass --claude-home/--codex-home, or --sample for a demo run", file=sys.stderr)
            return 3

    sampled_keys, redaction_counter = sample_and_write(sessions, skills, args, out_dir, transcripts_dir)

    skill_usage = {name: 0 for name in skills}
    for s in sessions:
        for name in s["skills_used"]:
            skill_usage[name] += 1

    inventory = {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "harness": next(iter(sources)) if len(sources) == 1 else "mixed",
        "sources": sources,
        "repo": str(repo),
        "repo_name": repo.name,
        "window_days": args.days,
        "skills": sorted(skills.values(), key=lambda x: x["name"]),
        "skill_usage": skill_usage,
        "redactions": redaction_counter,
        "stats": {
            "session_records_in_window": scanned_count,
            "sessions_in_repo": in_repo_count,
            "sessions_considered": len(sessions),
            "sessions_sampled": len(sampled_keys),
            "skills_found": len(skills),
            "skills_used": sum(1 for v in skill_usage.values() if v > 0),
            "sessions_matched_by_name_only": sum(1 for s in sessions if s.get("repo_match") == "name"),
        },
        "sessions": sessions,
    }
    secure_write(out_dir / "inventory.json", json.dumps(inventory, indent=2))

    st = inventory["stats"]
    if args.output == "json":
        summary = {"out_dir": str(out_dir), "inventory": str(out_dir / "inventory.json"),
                   "transcripts_dir": str(transcripts_dir), "sources": sorted(sources),
                   "redactions": sum(redaction_counter.values()), "stats": st}
        print(json.dumps(summary, indent=2))
    else:
        print(f"repo:               {repo}")
        print(f"sources:            {', '.join(sources)}")
        print(f"skills found:       {st['skills_found']} ({st['skills_used']} used in window)")
        print(f"sessions in window: {st['session_records_in_window']} records, "
              f"{st['sessions_in_repo']} in repo, {st['sessions_considered']} scoreable")
        print(f"sessions sampled:   {st['sessions_sampled']} -> {transcripts_dir}")
        print(f"secrets redacted:   {sum(redaction_counter.values())}")
        if st["sessions_matched_by_name_only"]:
            print(f"note:               {st['sessions_matched_by_name_only']} session(s) matched only by "
                  "directory name (worktree heuristic) — pass --strict-repo to exclude them")
        print(f"inventory:          {out_dir / 'inventory.json'}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/render_report.py (inlined — save as render_report.py to run)

```python
#!/usr/bin/env python3
"""render_report.py — render a validated report.json into one self-contained HTML page.

Single file, zero JavaScript, no CDN, no external assets, no vendor branding:
scorecard with letter grade and score bars, stat tiles, findings, and every
suggested skill edit with its unified diff colored in pure CSS. Long diffs
collapse behind a native <details> toggle. Honors prefers-color-scheme and
prints cleanly (Cmd+P gives the shareable PDF).

Derived from warpdotdev/common-skills skill-doctor (MIT). Upstream shipped a
1,531-line prebuilt JS diff bundle, canvas share-image code, and a vendor CTA;
this rebuild drops all three — see the plugin README deviations list.

Usage:
    python render_report.py --report RUN/report.json
    python render_report.py --report RUN/report.json --out RUN/report.html
    python render_report.py --sample --out /tmp/demo.html
    python render_report.py --sample --output json

Exit codes: 0 rendered, 3 bad input (missing/invalid report.json).

Stdlib only. No ML/LLM calls.
"""

import argparse
import html
import json
import os
import sys
from pathlib import Path

REQUIRED_FIELDS = ("scores", "stats", "top_findings", "suggestions")
DIFF_COLLAPSE_LINES = 24

PAGE_CSS = """
* { box-sizing: border-box; }
:root {
  --fg: #1d2129; --muted: #5f6672; --accent: #2456d6; --line: #d6d9e0;
  --panel: #f4f5f8; --add-bg: #e3f4e6; --add-fg: #135723;
  --del-bg: #fbe4e4; --del-fg: #7c1d1d; --hunk: #6a5acd; --bg: #ffffff;
}
@media (prefers-color-scheme: dark) {
  :root {
    --fg: #e4e6eb; --muted: #9aa1ad; --accent: #7ea2f5; --line: #3a3f4a;
    --panel: #23262e; --add-bg: #1c3a24; --add-fg: #8fd39b;
    --del-bg: #43201f; --del-fg: #f0a6a1; --hunk: #b3a6f7; --bg: #16181d;
  }
}
body { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  background: var(--bg); color: var(--fg); max-width: 880px; margin: 0 auto;
  padding: 48px 24px; line-height: 1.65; font-size: 14px; }
h1 { font-weight: 600; font-size: 30px; margin: 4px 0 0; letter-spacing: -1px; }
h2 { font-weight: 600; font-size: 19px; margin: 40px 0 8px; }
p, .muted { color: var(--muted); }
.muted { font-size: 12px; }
li { margin-bottom: 10px; }
code { background: var(--panel); border: 1px solid var(--line); padding: 1px 5px; border-radius: 3px; }
.scorecard { display: flex; align-items: center; gap: 40px; border: 1px solid var(--line);
  background: var(--panel); padding: 26px 28px; margin-top: 20px; border-radius: 6px; }
.grade-col { text-align: center; flex: none; width: 160px; }
.grade { font-size: 84px; font-weight: 700; line-height: 1; color: var(--accent); }
.grade-label { font-size: 11px; color: var(--muted); margin-top: 8px;
  text-transform: uppercase; letter-spacing: 0.12em; }
.bars { flex: 1; display: flex; flex-direction: column; gap: 18px; min-width: 0; }
.bar-head { display: flex; justify-content: space-between; font-size: 13px; margin-bottom: 6px; }
.bar-track { height: 8px; background: var(--line); border-radius: 4px; overflow: hidden; }
.bar-fill { height: 100%; background: var(--accent); }
.stats { display: grid; grid-template-columns: repeat(3, 1fr); gap: 1px;
  background: var(--line); border: 1px solid var(--line); margin-top: 8px; border-radius: 6px; overflow: hidden; }
.stat { padding: 14px 20px; background: var(--bg); }
.stat .num { font-size: 30px; font-weight: 700; }
.stat .lbl { font-size: 12px; color: var(--muted); }
.evidence { color: var(--muted); font-size: 12px; margin: 4px 0 6px; }
details.diff { margin: 8px 0 4px; border: 1px solid var(--line); border-radius: 6px; overflow: hidden; }
details.diff summary { cursor: pointer; padding: 6px 12px; background: var(--panel);
  font-size: 12px; color: var(--muted); user-select: none; }
pre.diff-body { margin: 0; padding: 10px 0; overflow-x: auto; font-size: 12px; line-height: 1.55; }
pre.diff-body span { display: block; padding: 0 14px; white-space: pre; }
span.d-add { background: var(--add-bg); color: var(--add-fg); }
span.d-del { background: var(--del-bg); color: var(--del-fg); }
span.d-hunk { color: var(--hunk); }
span.d-meta { color: var(--muted); }
.warnings { border-left: 3px solid var(--accent); padding: 2px 14px; background: var(--panel); }
footer { margin-top: 48px; padding-top: 14px; border-top: 1px solid var(--line);
  font-size: 12px; color: var(--muted); }
@media print {
  body { max-width: none; padding: 0; font-size: 12px; }
  details.diff { break-inside: avoid; }
  details.diff:not([open]) summary::after { content: " (collapsed — open before printing for full diff)"; }
}
"""


def esc(value):
    return html.escape(str(value if value is not None else ""))


def pct(score):
    return round(float(score) * 100)


def render_diff(diff_text):
    if not (diff_text or "").strip():
        return ""
    lines = diff_text.splitlines()
    spans = []
    for line in lines:
        if line.startswith("+++") or line.startswith("---"):
            cls = "d-meta"
        elif line.startswith("@@"):
            cls = "d-hunk"
        elif line.startswith("+"):
            cls = "d-add"
        elif line.startswith("-"):
            cls = "d-del"
        else:
            cls = "d-ctx"
        spans.append(f'<span class="{cls}">{esc(line) or " "}</span>')
    open_attr = " open" if len(lines) <= DIFF_COLLAPSE_LINES else ""
    return (f'<details class="diff"{open_attr}><summary>{len(lines)}-line diff</summary>'
            f'<pre class="diff-body">{"".join(spans)}</pre></details>')


def render_page(report):
    scores = report["scores"]
    stats = report.get("stats", {})
    grade = report.get("grade", "?")

    bars = "".join(
        f'<div><div class="bar-head"><span>{esc(name)}</span><span>{pct(val)}</span></div>'
        f'<div class="bar-track"><div class="bar-fill" style="width:{pct(val)}%"></div></div></div>'
        for name, val in (("efficiency", scores.get("efficiency", 0)),
                          ("code quality", scores.get("code_quality", 0)),
                          ("skill coverage", scores.get("skill_coverage", 0)))
    )
    stat_cells = "".join(
        f'<div class="stat"><div class="num">{esc(value)}</div><div class="lbl">{esc(label)}</div></div>'
        for value, label in ((stats.get("sessions_analyzed", 0), "conversations scored"),
                             (stats.get("skills_found", 0), "skills installed"),
                             (stats.get("skills_used", 0), "skills used"))
    )
    findings = "".join(f"<li>{esc(f)}</li>" for f in report.get("top_findings", []))
    suggestions = "".join(
        f"<li><b><code>{esc(s.get('skill'))}</code></b> — {esc(s.get('change'))}"
        + (f'<div class="evidence">Evidence: {esc(s["evidence"])}</div>' if s.get("evidence") else "")
        + render_diff(s.get("diff", ""))
        + "</li>"
        for s in report.get("suggestions", [])
    ) or "<li>No skill change cleared the filing bar for this window — a speculative edit is worse than none.</li>"
    warnings = report.get("warnings") or []
    warnings_html = (
        '<div class="warnings"><ul>' + "".join(f"<li>{esc(w)}</li>" for w in warnings) + "</ul></div>"
        if warnings else ""
    )

    return f"""<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{esc(report.get('title', 'Agent Skill Report'))} — {esc(report.get('handle', ''))}</title>
<style>{PAGE_CSS}</style></head><body>
<div class="muted"># skill-retro</div>
<h1>{esc(report.get('title', 'Agent Skill Report'))}</h1>
<p class="muted">{esc(report.get('handle', ''))} &middot; harness: {esc(report.get('harness', ''))}
 &middot; generated {esc(report.get('generated_at', ''))} &middot; all analysis ran locally</p>
<div class="scorecard">
  <div class="grade-col"><div class="grade">{esc(grade)}</div>
    <div class="grade-label">overall {pct(scores.get('overall', 0))}</div></div>
  <div class="bars">{bars}</div>
</div>
<div class="stats">{stat_cells}</div>
<p class="muted">{esc(stats.get('sessions_scanned', 0))} conversations found in the last
 {esc(stats.get('window_days', 45))} days</p>
<h2>Findings</h2><ul>{findings}</ul>
<h2>Suggested skill changes</h2><ol>{suggestions}</ol>
{('<h2>Aggregation warnings</h2>' + warnings_html) if warnings else ''}
<footer>Generated locally by skill-retro. Transcripts were condensed and redacted on this
machine and were not uploaded anywhere. Print this page for a shareable PDF.</footer>
</body></html>"""


SAMPLE_REPORT = {
    "title": "Agent Skill Report",
    "generated_at": "2026-01-15T10:06:00+00:00",
    "harness": "claude",
    "handle": "sample-repo",
    "stats": {"sessions_analyzed": 2, "sessions_scanned": 9, "skills_found": 1,
              "skills_used": 1, "window_days": 45},
    "scores": {"efficiency": 0.9, "code_quality": 1.0, "skill_coverage": 0.5, "overall": 0.875},
    "grade": "B+",
    "top_findings": [
        "Files were re-read verbatim in 1 of 2 sessions before any edit was attempted",
        "The only installed skill fired in half the sampled sessions",
    ],
    "suggestions": [
        {"skill": "sample-skill",
         "change": "Add a preflight step: read the failing test output before opening the implementation file.",
         "evidence": "sample-session-1 re-read src/parse.py twice before locating the format string.",
         "sessions": ["sample-session-1"],
         "diff": "--- a/SKILL.md\n+++ b/SKILL.md\n@@ -3,2 +3,3 @@\n # sample-skill\n+1. Read the failing test output first; it usually names the file and line.\n Fix the bug.\n"},
    ],
    "warnings": [],
}


def parse_args(argv=None):
    p = argparse.ArgumentParser(
        description="Render a skill-retro report.json into one self-contained HTML page.")
    p.add_argument("--report", help="path to report.json from score_aggregator.py")
    p.add_argument("--out", help="output HTML path (default: report.html next to report.json)")
    p.add_argument("--output", choices=("text", "json"), default="text", help="summary format on stdout")
    p.add_argument("--sample", action="store_true", help="render built-in sample data (demo/smoke test)")
    return p.parse_args(argv)


def main(argv=None):
    args = parse_args(argv)
    if args.sample:
        report = SAMPLE_REPORT
        out_path = Path(args.out).expanduser() if args.out else Path("skill-retro-sample-report.html")
    else:
        if not args.report:
            print("error: --report is required (or use --sample)", file=sys.stderr)
            return 3
        report_path = Path(args.report).expanduser()
        try:
            report = json.loads(report_path.read_text())
        except (OSError, json.JSONDecodeError) as exc:
            print(f"error: could not read report at {report_path}: {exc}", file=sys.stderr)
            return 3
        missing = [f for f in REQUIRED_FIELDS if f not in report]
        if missing:
            print(f"error: report.json is missing required fields: {', '.join(missing)} — "
                  "generate it with score_aggregator.py", file=sys.stderr)
            return 3
        out_path = Path(args.out).expanduser() if args.out else report_path.parent / "report.html"

    out_path.write_text(render_page(report))
    try:
        os.chmod(out_path, 0o600)
    except OSError:
        pass

    if args.output == "json":
        print(json.dumps({"status": "ok", "html": str(out_path),
                          "grade": report.get("grade"),
                          "suggestions": len(report.get("suggestions", []))}, indent=2))
    else:
        print(f"report: {out_path}")
        print("        open it in a browser; print to PDF for a shareable copy")
    return 0


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/score_aggregator.py (inlined — save as score_aggregator.py to run)

```python
#!/usr/bin/env python3
"""score_aggregator.py — validate rubric scores, compute the grade, gate the suggestions.

The scoring agent judges each sampled transcript against the two rubrics in
scorers/ and writes a scores file (labels + reasons only — never numbers).
This script owns all arithmetic and refuses scoring theater:

  * every sampled session must be scored, and only sampled sessions may be
    scored (an entry for an unsampled session is a fabrication and fails);
  * labels must come from the rubric label tables — the numeric score is
    derived here, so an agent cannot inflate it;
  * every label needs a substantive reason (>= 20 chars);
  * every suggestion must cite at least one sampled session id, so proposals
    trace to observed evidence, not generic best practice;
  * zero suggestions is a valid, reportable success.

Emits report.json for render_report.py.

Usage:
    python score_aggregator.py --inventory RUN/inventory.json --emit-template   # skeleton for the agent to fill
    python score_aggregator.py --inventory RUN/inventory.json --scores RUN/session_scores.json
    python score_aggregator.py --inventory RUN/inventory.json --scores RUN/session_scores.json \
        --suggestions RUN/suggestions.json --out RUN/report.json
    python score_aggregator.py --sample --output json

Exit codes: 0 aggregated clean, 2 aggregated with warnings, 3 bad input,
4 validation failure (nothing written).

Stdlib only. No ML/LLM calls. Derived from warpdotdev/common-skills
skill-retro (MIT); the aggregation math is upstream Step 3, made mechanical.
"""

import argparse
import json
import os
import sys
from datetime import datetime, timezone
from pathlib import Path

# Label -> score tables. These mirror scorers/efficiency.md and
# scorers/code-quality.md exactly; if a rubric changes, change both together.
EFFICIENCY_LABELS = {
    "highly_efficient": 1.0,
    "mostly_efficient": 0.8,
    "mostly_inefficient": 0.4,
    "highly_inefficient": 0.2,
}
CODE_QUALITY_LABELS = {
    "approve": 1.0,
    "block": 0.2,
    "insufficient_evidence": 0.5,
}
WEIGHTS = {"efficiency": 0.5, "code_quality": 0.35, "skill_coverage": 0.15}
MIN_REASON_CHARS = 20
GRADES = [
    (0.97, "A+"), (0.93, "A"), (0.90, "A-"),
    (0.87, "B+"), (0.83, "B"), (0.80, "B-"),
    (0.77, "C+"), (0.73, "C"), (0.70, "C-"),
    (0.60, "D"), (0.0, "F"),
]


def grade_for(score):
    for threshold, letter in GRADES:
        if score >= threshold:
            return letter
    return "F"


def parse_args(argv=None):
    p = argparse.ArgumentParser(
        description="Validate skill-retro rubric scores, compute the grade, gate the suggestions.")
    p.add_argument("--inventory", help="inventory.json from collect_sessions.py")
    p.add_argument("--scores", help="session_scores.json written by the scoring agent")
    p.add_argument("--suggestions", help="suggestions.json written by the drafting agent (optional)")
    p.add_argument("--out", help="where to write report.json (default: next to the inventory)")
    p.add_argument("--emit-template", action="store_true",
                   help="print a scores-file skeleton for the sampled sessions and exit")
    p.add_argument("--output", choices=("text", "json"), default="text", help="summary format on stdout")
    p.add_argument("--sample", action="store_true", help="run on built-in sample data (demo/smoke test)")
    return p.parse_args(argv)


def load_json(path, what):
    try:
        return json.loads(Path(path).expanduser().read_text())
    except (OSError, json.JSONDecodeError) as exc:
        print(f"error: could not read {what} at {path}: {exc}", file=sys.stderr)
        return None


def sampled_sessions(inventory):
    return [s for s in inventory.get("sessions", []) if s.get("sampled")]


def emit_template(inventory):
    template = {
        "top_findings": ["", "", ""],
        "sessions": [
            {
                "session_id": s["meta"]["id"],
                "harness": s.get("harness", ""),
                "efficiency": {"label": "<one of: " + " | ".join(EFFICIENCY_LABELS) + ">",
                               "reason": ""},
                "code_quality": {"label": "<one of: " + " | ".join(CODE_QUALITY_LABELS) + ">",
                                 "reason": ""},
            }
            for s in sampled_sessions(inventory)
        ],
    }
    print(json.dumps(template, indent=2))


def validate(inventory, scores, suggestions):
    """Return (errors, warnings, per_session) — errors block, warnings don't."""
    errors, warnings = [], []
    sampled = {s["meta"]["id"]: s for s in sampled_sessions(inventory)}
    entries = scores.get("sessions")
    if not isinstance(entries, list):
        return (["scores file has no 'sessions' list"], warnings, {})

    per_session = {}
    sids_with_errors = set()
    for i, entry in enumerate(entries):
        sid = entry.get("session_id")
        if not sid:
            errors.append(f"scores entry {i} has no session_id")
            continue
        if sid not in sampled:
            errors.append(f"score for '{sid}' rejected: not a sampled session (fabricated or stale id)")
            continue
        if sid in per_session:
            errors.append(f"duplicate score entry for '{sid}'")
            continue
        errors_before = len(errors)
        record = {}
        for scorer, table in (("efficiency", EFFICIENCY_LABELS), ("code_quality", CODE_QUALITY_LABELS)):
            block = entry.get(scorer)
            if not isinstance(block, dict):
                errors.append(f"'{sid}': missing {scorer} block")
                continue
            label = block.get("label")
            if label not in table:
                errors.append(f"'{sid}': {scorer} label '{label}' is not in the rubric table "
                              f"({', '.join(table)})")
                continue
            reason = (block.get("reason") or "").strip()
            if len(reason) < MIN_REASON_CHARS:
                errors.append(f"'{sid}': {scorer} reason is too thin "
                              f"({len(reason)} chars < {MIN_REASON_CHARS}) — cite specifics from the transcript")
                continue
            record[scorer] = {"label": label, "score": table[label], "reason": reason}
        if len(errors) > errors_before:
            sids_with_errors.add(sid)
        if len(record) == 2:
            if (record["code_quality"]["label"] == "insufficient_evidence"
                    and sampled[sid].get("stats", {}).get("has_code_edits")):
                warnings.append(f"'{sid}': insufficient_evidence despite detected code edits — "
                                "confirm the transcript truly hid the diff")
            per_session[sid] = record

    # Exact-id tracking, not substring matching against error text: one session
    # id being a prefix of another must not suppress its never-scored error.
    for sid in sampled:
        if sid not in per_session and sid not in sids_with_errors:
            errors.append(f"sampled session '{sid}' was never scored")

    findings = scores.get("top_findings")
    if not isinstance(findings, list) or not [f for f in findings if isinstance(f, str) and f.strip()]:
        errors.append("top_findings must contain at least one non-empty finding")

    for i, sug in enumerate(suggestions.get("suggestions", [])):
        where = f"suggestion {i} ({sug.get('skill') or 'unnamed'})"
        for field in ("skill", "change", "evidence"):
            if not (sug.get(field) or "").strip():
                errors.append(f"{where}: missing '{field}'")
        cited = sug.get("sessions") or []
        if not cited:
            errors.append(f"{where}: cites no session — suggestions must trace to a scored session")
        for sid in cited:
            if sid not in sampled:
                errors.append(f"{where}: cites '{sid}', which is not a sampled session")
        if not (sug.get("diff") or "").strip():
            errors.append(f"{where}: no diff — draft the edit (full content counts as the diff for a new skill)")

    return errors, warnings, per_session


def aggregate(inventory, scores, suggestions, per_session, warnings):
    sampled = sampled_sessions(inventory)
    n = len(sampled)
    eff_scores = [per_session[s["meta"]["id"]]["efficiency"]["score"] for s in sampled]
    cq_scores = [per_session[s["meta"]["id"]]["code_quality"]["score"] for s in sampled
                 if per_session[s["meta"]["id"]]["code_quality"]["label"] != "insufficient_evidence"]
    efficiency = sum(eff_scores) / n if n else 0.0
    if cq_scores:
        code_quality = sum(cq_scores) / len(cq_scores)
    else:
        code_quality = 0.5
        if n:
            warnings.append("no session had enough evidence for code quality; using the neutral 0.5")
    skills_found = inventory.get("stats", {}).get("skills_found", 0)
    covered = sum(1 for s in sampled if s.get("skills_used"))
    skill_coverage = (covered / n) if (n and skills_found) else 0.0
    overall = (WEIGHTS["efficiency"] * efficiency
               + WEIGHTS["code_quality"] * code_quality
               + WEIGHTS["skill_coverage"] * skill_coverage)

    st = inventory.get("stats", {})
    report = {
        "title": "Agent Skill Report",
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "harness": inventory.get("harness", "mixed"),
        "handle": inventory.get("repo_name", ""),
        "stats": {
            "sessions_analyzed": n,
            "sessions_scanned": st.get("session_records_in_window", 0),
            "skills_found": skills_found,
            "skills_used": st.get("skills_used", 0),
            "window_days": inventory.get("window_days", 45),
        },
        "scores": {
            "efficiency": round(efficiency, 4),
            "code_quality": round(code_quality, 4),
            "skill_coverage": round(skill_coverage, 4),
            "overall": round(overall, 4),
        },
        "grade": grade_for(overall),
        "top_findings": [f.strip() for f in scores.get("top_findings", []) if isinstance(f, str) and f.strip()][:5],
        "suggestions": suggestions.get("suggestions", []),
        "session_scores": {
            sid: {scorer: {"label": rec[scorer]["label"], "reason": rec[scorer]["reason"]}
                  for scorer in rec}
            for sid, rec in sorted(per_session.items())
        },
        "warnings": warnings,
    }
    if not report["suggestions"]:
        warnings.append("no suggestion cleared the filing bar this window — that is a valid outcome, "
                        "and the report says so")
    return report


SAMPLE_INVENTORY = {
    "generated_at": "2026-01-15T10:05:00+00:00",
    "harness": "claude",
    "repo_name": "sample-repo",
    "window_days": 45,
    "stats": {"session_records_in_window": 9, "sessions_in_repo": 4,
              "sessions_considered": 2, "sessions_sampled": 2,
              "skills_found": 1, "skills_used": 1},
    "sessions": [
        {"harness": "claude", "sampled": True, "skills_used": ["sample-skill"],
         "meta": {"id": "sample-session-1"}, "stats": {"has_code_edits": True}},
        {"harness": "claude", "sampled": True, "skills_used": [],
         "meta": {"id": "sample-session-2"}, "stats": {"has_code_edits": False}},
    ],
}
SAMPLE_SCORES = {
    "top_findings": [
        "Files were re-read verbatim in 1 of 2 sessions before any edit was attempted",
        "The only skill installed fired in half the sampled sessions; the other half matched its trigger wording but never invoked it",
    ],
    "sessions": [
        {"session_id": "sample-session-1",
         "efficiency": {"label": "mostly_efficient",
                        "reason": "One duplicated read of src/parse.py before the fix; no knock-on rework after."},
         "code_quality": {"label": "approve",
                          "reason": "Single-line format-string fix matches the surrounding style and the test passed first run."}},
        {"session_id": "sample-session-2",
         "efficiency": {"label": "highly_efficient",
                        "reason": "One read answered the question directly with no redundant steps."},
         "code_quality": {"label": "insufficient_evidence",
                          "reason": "Read-only question; no diff was produced in this session."}},
    ],
}
SAMPLE_SUGGESTIONS = {
    "suggestions": [
        {"skill": "sample-skill",
         "change": "Add a preflight step: read the failing test output before opening the implementation file.",
         "evidence": "sample-session-1 re-read src/parse.py twice before locating the format string the test named directly.",
         "sessions": ["sample-session-1"],
         "proposed_path": "proposed/sample-skill/SKILL.md",
         "diff": "--- a/SKILL.md\n+++ b/SKILL.md\n@@ -3,2 +3,3 @@\n # sample-skill\n+1. Read the failing test output first; it usually names the file and line.\n Fix the bug.\n"},
    ],
}


def main(argv=None):
    args = parse_args(argv)
    if args.sample:
        inventory, scores, suggestions = SAMPLE_INVENTORY, SAMPLE_SCORES, SAMPLE_SUGGESTIONS
        out_path = Path(args.out).expanduser() if args.out else None
    else:
        if not args.inventory:
            print("error: --inventory is required (or use --sample)", file=sys.stderr)
            return 3
        inventory = load_json(args.inventory, "inventory")
        if inventory is None:
            return 3
        if args.emit_template:
            emit_template(inventory)
            return 0
        if not args.scores:
            print("error: --scores is required (use --emit-template to get the skeleton)", file=sys.stderr)
            return 3
        scores = load_json(args.scores, "scores")
        if scores is None:
            return 3
        suggestions = {"suggestions": []}
        if args.suggestions:
            suggestions = load_json(args.suggestions, "suggestions")
            if suggestions is None:
                return 3
        out_path = (Path(args.out).expanduser() if args.out
                    else Path(args.inventory).expanduser().parent / "report.json")

    errors, warnings, per_session = validate(inventory, scores, suggestions)
    if errors:
        payload = {"status": "validation_failed", "errors": errors, "warnings": warnings}
        if args.output == "json":
            print(json.dumps(payload, indent=2))
        else:
            print("VALIDATION FAILED — report.json not written")
            for e in errors:
                print(f"  error: {e}")
            for w in warnings:
                print(f"  warning: {w}")
        return 4

    report = aggregate(inventory, scores, suggestions, per_session, warnings)
    if out_path:
        out_path.write_text(json.dumps(report, indent=2))
        try:
            os.chmod(out_path, 0o600)
        except OSError:
            pass

    if args.output == "json":
        print(json.dumps({"status": "ok", "report": str(out_path) if out_path else None,
                          "grade": report["grade"], "scores": report["scores"],
                          "suggestions": len(report["suggestions"]),
                          "warnings": warnings}, indent=2))
    else:
        print(f"grade:        {report['grade']} (overall {report['scores']['overall']:.2f})")
        for k in ("efficiency", "code_quality", "skill_coverage"):
            print(f"{k + ':':16}{report['scores'][k]:.2f}")
        print(f"suggestions:  {len(report['suggestions'])}")
        for w in warnings:
            print(f"warning:      {w}")
        if out_path:
            print(f"report:       {out_path}")
    return 2 if warnings else 0


if __name__ == "__main__":
    sys.exit(main())
```
