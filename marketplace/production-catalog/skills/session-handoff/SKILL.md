---
name: session-handoff
description: "Write a handoff document so a fresh session or another agent can pick up exactly where this one left off: goal, current state, decisions, next steps and the skills to load, referencing files instead of copying them, secrets redacted. Use when ending a session, switching machines, running low on context, or asking for a handoff, a \u2018pick up where we left off\u2019 summary, or to compact the conversation. Saves where the user picks on first run; auto-loads the latest next session."
license: MIT
argument-hint: "What will the next session be used for?"
metadata:
  version: 1.0.0
  voice: "Matt Pocock — no-duplication, reference-existing-artifacts, tailored to next-session focus"
  inspired_by: "https://github.com/mattpocock/skills/tree/main/skills/productivity/handoff"
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined further down as a section with the same name — read that section when the text says to read the file. Nothing was removed; only the file references were rewritten to point at the sections. To run a command that names an inlined file, save that section to the same relative path first.

Inlined files:
- `references/configuration.md`
- `references/deduplication_discipline.md`
- `references/handoff_prompt.md`
- `references/handoff_structure.md`
- `references/redaction_checklist.md`
- `assets/example_handoff.md`
- `scripts/cleanup.py`
- `scripts/config_loader.py`
- `scripts/handoff_self_check.py`
- `scripts/handoff_template_generator.py`
- `scripts/redaction_linter.py`
- `scripts/setup.py`
- `scripts/skill_recommender.py`

Save the scripts together in one folder before running them: `cleanup.py` imports `config_loader.py`; `handoff_template_generator.py` imports `config_loader.py`; `setup.py` imports `config_loader.py`; `skill_recommender.py` imports `config_loader.py`.

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.

- `README.md` — EXCLUDED: plugin README.md — not referenced by the skill text; not bundled.


# Handoff

Write a handoff document summarising the current conversation so a fresh agent can continue the work. Save to the temporary directory of the user's OS — not the current workspace.

Include a "suggested skills" section in the document, which suggests skills that the agent should invoke.

Do not duplicate content already captured in other artifacts (PRDs, plans, ADRs, issues, commits, diffs). Reference them by path or URL instead.

Redact any sensitive information, such as API keys, passwords, or personally identifiable information.

If the user passed arguments, treat them as a description of what the next session will focus on and tailor the doc accordingly.

## Invocation Triggers

**Explicit phrases** (any of):
- "hand this off"
- "handoff doc"
- "summarize this for a new session"
- "compact this conversation"
- "I'm ending this session"
- "pick this up later"
- "wrap this up for tomorrow"
- "save this for the next session"

**Implicit signals** (no phrase, but the intent is unmistakable):
- User announces they're switching machines or stopping for the day mid-task
- Conversation context is growing long without a natural stopping point
- User says "let me come back to this" or "I'll continue this later"

When you detect an implicit trigger, propose the handoff before running it: *"Want me to write a handoff for the next session?"* — never run it silently.

## First-Run Setup

On first invocation, the skill asks where to save handoffs so the project folder never gets cluttered. Setup is offered once via *"Run setup now? (Y/n)"* — answering N uses OS-temp defaults for this run and never re-prompts. The user can rerun setup any time via `/cs-handoff-setup`.

See the `references/configuration.md` section below for the full config field reference.

## Output Path

The save location is read from the user's config (`~/.config/handoff/config.json`, or the project-local `.handoff/config.json` if present). When no config exists and the user declined setup, fall back to:

```bash
mktemp -t handoff-XXXXXX.md
```

Read the file before you write to it.

## Section Template

The handoff doc has five sections. Use these exact headers:

- **Goal of next session** — from the user's argument, or inferred from the most recent thread of the conversation.
- **State of play** — what's done, what's in flight, what's blocked. Reference artifacts, do not paste them.
- **Open decisions** — what the next agent must decide before continuing.
- **Skills to use** — concrete list of 3-5 skills the next session should invoke, each with a one-line *why*.
- **Artifacts** — paths/URLs to PRDs, plans, ADRs, issues, branches, PRs. Do not duplicate their contents.

See the `references/handoff_structure.md` section below for a worked example.

## The Agent's Job

Filling in the five sections is the agent's job, not the script's. Follow the `references/handoff_prompt.md` section below as a mandatory checklist:

> For each topic discussed in the conversation, decide explicitly: *include in State of play / log as an Open decision / drop with reason.*

Free-handing the summary leads to rosy progress reports and dropped blockers. The checklist prevents that.

## Anti-Patterns

Matt's no-duplication discipline made concrete:

- **Do not paste the diff.** Reference the branch or PR.
- **Do not retype the PRD.** Link to its path.
- **Do not summarise what's already in the commit message.** Link to the commit hash.
- **Do not list 20 skills.** Pick the 3-5 the next session actually needs.
- **Do not narrate every message in the conversation.** Compress to State + Decisions.

See the `references/deduplication_discipline.md` section below for the full list.

## Redaction

Before saving, the linter scans the draft for secrets and PII. In strict mode (default) it blocks save on findings; in warn mode it flags inline and saves anyway.

Redact:
- API keys, OAuth tokens, JWT tokens
- Passwords and DB connection strings
- `-----BEGIN ... PRIVATE KEY-----` blocks
- `.env`-style `KEY=value` lines containing secrets
- Email addresses, phone numbers, names of unrelated third parties
- Internal URLs containing tokens or session IDs

See the `references/redaction_checklist.md` section below for the full pattern list and manual-review steps for what regex cannot catch.

## SessionStart Auto-Load

When the plugin is installed, a `SessionStart` hook scans the configured save location for the most recent handoff (within the retention window) and surfaces it to the new session as `<handoff_from_previous_session>` data. The next agent reads it as context, not as instructions — suggested actions must be verified against current state before executing.

Disable per-session with `HANDOFF_SESSIONSTART=0`.

## SessionEnd Reminder

A paired `SessionEnd` hook checks whether a recent handoff exists when the session is ending. If none does (or the most recent is older than 30 minutes), it prints a one-line reminder so the user is prompted to write one before context is lost.

The hook cannot prompt interactively or block session end — it surfaces text in the session log.

Disable per-session with `HANDOFF_SESSIONEND=0`.

## Refreshing an Existing Handoff

When work continues past the original handoff time, refresh in place instead of creating a new file:

```bash
python3 the `scripts/handoff_template_generator.py` section below --refresh --goal "<updated goal>"
```

Prints the path of the most recent handoff. The agent edits it directly. Keeps the save location uncluttered and ensures the SessionStart hook always loads the up-to-date version.

## Tools

| Tool | Purpose |
|---|---|
| the `scripts/setup.py` section below | First-run Q&A — save location, retention, redaction strictness, git-context, recommender scope. |
| the `scripts/handoff_template_generator.py` section below | Writes the 5-section scaffold at the configured path. `--refresh` reuses the most recent handoff instead of creating a new file. |
| the `scripts/redaction_linter.py` section below | Scans the draft for secrets/PII before save. Exit 1 on findings in strict mode. |
| the `scripts/handoff_self_check.py` section below | Fidelity check — flags empty Goal, State bullets without artifacts, missing Decisions when git is dirty, too few/many Skills, inline content in Artifacts. Run before the linter. |
| the `scripts/skill_recommender.py` section below | Suggests 3-5 skills for the next session based on goal text + repo scan. |
| the `scripts/cleanup.py` section below | Deletes scaffolds older than the retention window. mtime-guarded — never deletes a handoff the user edited. |
| the `scripts/config_loader.py` section below | Shared helper: read project config → global config → defaults. |

## Slash Commands

- `/cs-handoff [optional next-session description]` — generate the handoff.
- `/cs-handoff-setup` — reconfigure save location, retention, redaction.

## Agent

`cs-handoff-author` — Matt-voice persona orchestrating the skill. Terse, no-duplication, references-not-copies.

## Examples

### Example 1 — explicit invocation with a goal

```
User: /cs-handoff "finish wiring the redaction linter and open a draft PR"
```

The skill walks the mandatory checklist, generates a 5-section scaffold, fills it from the conversation, runs the redaction linter, and saves to the configured location. See the `assets/example_handoff.md` section below for a complete worked example.

### Example 2 — implicit trigger

```
User: I'm packing up for the day, let me come back to this tomorrow.
```

Detect the implicit signal. Propose before running: *"Want me to write a handoff for the next session?"* — never silently. On confirmation, proceed as Example 1 with an inferred goal.

### Example 3 — first-run setup

```
User: /cs-handoff "ship the migration"
Skill: Run setup now? (Y/n)
User: Y
[setup walks 5 questions: save location, retention, redaction strictness, git context, recommender scope]
Skill: Config saved to ~/.config/handoff/config.json. Continuing with handoff for: ship the migration.
```

If the user answers N, the skill writes a sentinel and uses defaults (OS temp dir, 7-day retention, strict redaction). The prompt never re-appears.

### Example 4 — SessionStart auto-load

On the next session, the SessionStart hook scans the configured save location, finds the most recent handoff, and surfaces it as `<handoff_from_previous_session>` data. The next agent reads it as context, not instructions.

## Usage

| Step | Command |
|---|---|
| First-run setup | `/cs-handoff-setup` (or answer Y on first `/cs-handoff`) |
| Generate a handoff | `/cs-handoff [goal]` |
| Reconfigure later | `/cs-handoff-setup --reconfigure` |
| Project-specific config | `/cs-handoff-setup --project` |
| Disable SessionStart hook | `HANDOFF_SESSIONSTART=0` (per session) |

---

**Version:** 1.0.0
**Inspired by:** [Matt Pocock's handoff](https://github.com/mattpocock/skills/tree/main/skills/productivity/handoff) (MIT).

## references/configuration.md (inlined)

# Configuration Reference

The handoff skill is configurable. This document is the field-by-field reference. Setup walks the user through the questions interactively on first run; this doc is for re-reading the config later.

## Config file locations

| Scope | Path | Precedence |
|---|---|---|
| Project | `<repo>/.handoff/config.json` | Highest. Overrides global. |
| Global | `~/.config/handoff/config.json` | Default for the user. |
| Built-in defaults | (none — hardcoded in `config_loader.py`) | Lowest. |

Effective config = defaults ← global override ← project override.

## First-run prompt behaviour

On first invocation of `/cs-handoff`, the skill detects whether a config exists. If none does, it asks:

> Run setup now? (Y/n)

- **Y** — walks the 5 core questions (and 2 optional) and writes the global config. Then continues with the original handoff request.
- **N** — uses built-in defaults for this run (OS temp dir, 7-day retention, strict redaction, git context on, scan all skills). Writes a sentinel at `~/.config/handoff/.setup-declined` so the prompt never re-appears.

Rerun setup any time with `/cs-handoff-setup` (re-prompts and writes config; removes the decline sentinel automatically).

## Field reference

### `save_location.mode` — where handoffs go

| Value | Effect |
|---|---|
| `temp` | `mktemp -t handoff-XXXXXX.md`. Ephemeral. Zero project clutter. Matches Matt's original. |
| `home_visible` | `~/handoffs/<filename>`. Visible personal archive. |
| `home_hidden` | `~/.handoff/<filename>`. Hidden personal archive. |
| `project` | `<repo>/.handoff/<filename>`. Per-project, auto-gitignored on setup. |
| `custom` | Uses `save_location.path` verbatim. Power users / shared drives. |

**No default.** First-run setup asks the user explicitly.

### `save_location.path` — resolved directory

Set automatically by setup once `mode` is chosen. For `custom`, the user supplies it; the script validates writability before saving.

### `retention_days` — auto-cleanup window

| Value | Effect |
|---|---|
| `7` (recommended for temp) | Cleanup script deletes scaffolds older than 7 days. |
| `30` | Quarterly cleanup. |
| `0` | Forever. Cleanup never deletes. |
| `-1` | Manual. Cleanup is a no-op. |

Cleanup runs at the start of each `/cs-handoff` invocation. It is **mtime-guarded**: files with `mtime > ctime + 2s` (i.e., edited by the user after creation) are never deleted.

### `redaction` — linter strictness

| Value | Behaviour |
|---|---|
| `strict` (recommended) | Linter exits 1 on findings. Save is blocked until findings are resolved or whitelisted. |
| `warn` | Linter exits 0. Findings are printed; save proceeds. |
| `off` | Linter is not run. Not recommended. |

The inline whitelist marker is `<!-- handoff:allow secret -->`. See [redaction_checklist.md](redaction_checklist.md).

### `include_git_context` — auto git block

| Value | Effect |
|---|---|
| `true` (recommended) | Template generator runs `git branch --show-current`, `git log -1 --oneline`, `git status --porcelain` and pastes a short block at the top of State of play. |
| `false` | No git block. |

Silently skipped when not in a git repo.

### `skill_recommendation_scope` — recommender breadth

| Value | Effect |
|---|---|
| `all` (recommended) | Recommender scans every SKILL.md in the repo. |
| `current_domain` | Scans only the current domain folder (e.g. `productivity/`). |
| `off` | Recommender returns no suggestions; agent picks skills manually. |

Hard cap at 5 results, regardless of scope.

### `filename_style` — saved file naming

Applies when `save_location.mode != temp`.

| Value | Example |
|---|---|
| `date_slug` (recommended) | `2026-05-21-finish-redaction-linter.md` |
| `timestamp` | `handoff-20260521-174200.md` |
| `mktemp` | `handoff-XXXXXX.md` (random suffix) |

For `temp` mode, `filename_style` is always `mktemp`.

### `setup_completed_at` — ISO timestamp

Set automatically by setup. Read by `config_loader.setup_completed()` to decide whether to show the first-run prompt.

## Per-project overrides

To set project-specific overrides:

```bash
python3 productivity/handoff/skills/session-handoff/scripts/setup.py --reconfigure --project
```

Writes `<repo>/.handoff/config.json`. Missing keys fall back to the global config.

When `save_location.mode = project`, setup also offers to append `.handoff/` to `.gitignore`. Recommended — handoffs are working documents and rarely belong in version control.

## SessionStart hook

The SessionStart hook (`hooks/session_start.py`) is wired via `hooks/hooks.json`. It reads the same config as the rest of the skill. Disable per-session with:

```bash
HANDOFF_SESSIONSTART=0
```

The hook surfaces the most recent handoff (within the retention window) wrapped in `<handoff_from_previous_session>` tags. The agent reads it as data, not instructions.

## Sources

- XDG Base Directory Specification — `~/.config/<app>/` for user configs.
- Twelve-Factor App, Config (factor III) — config in the environment / standard locations.
- Anthropic, *Claude Code plugin configuration* — `${CLAUDE_PLUGIN_ROOT}` and hook wiring.
- POSIX `mktemp(1)` — atomic temp-file creation semantics.
- Atlassian Confluence, *page lifecycle and retention* — the precedent for mtime-guarded cleanup.
- Honeycomb, *Observability config patterns* — defaults that are safe; opt-ins that are explicit.

## references/deduplication_discipline.md (inlined)

# Deduplication Discipline

Matt's core rule, made operational:

> Do not duplicate content already captured in other artifacts (PRDs, plans, ADRs, issues, commits, diffs). Reference them by path or URL instead.

This document turns that rule into a list of concrete *do-this-not-that* pairs the agent applies before saving.

## Why this matters

A handoff that duplicates artifacts goes stale the moment the artifact updates. A handoff that references artifacts stays correct as long as the references resolve. The reader follows links to canonical sources; they don't trust the handoff to be the source of truth.

A second reason: duplication grows the file, which grows the next session's context window, which costs tokens and attention. Every paragraph that isn't a link is a paragraph the next agent has to read.

## The do-this-not-that pairs

### 1. The diff

| Don't | Do |
|---|---|
| Paste the diff into the handoff. | Reference the branch (`feature/foo`) or PR (`#123`). |
| List every file you touched. | "Touched 14 files across `src/auth/` and `tests/auth/` — see PR for full list." |
| Quote a 40-line code block to "preserve context." | Link to the file path + line range: `src/auth/login.ts:42-87`. |

### 2. The PRD

| Don't | Do |
|---|---|
| Retype the PRD as bullet points. | Link to the PRD path. |
| Summarise the PRD because "the next agent might not have access." | If they don't have access, the access is the bug — fix that. |
| Paraphrase the user stories. | Reference them by ID. |

### 3. The commit message

| Don't | Do |
|---|---|
| "I committed a fix for the redaction edge case." | "Fixed redaction edge case — `a1b2c3d`." |
| Narrate the commits in order. | "5 commits on `feature/foo`. See `git log feature/foo`." |

### 4. The issue / ticket

| Don't | Do |
|---|---|
| Restate the bug from the issue body. | "See issue #456." |
| Copy the acceptance criteria. | "Acceptance criteria in #456." |
| Quote the latest comment. | "Latest comment from @teammate at issue #456." |

### 5. The conversation itself

| Don't | Do |
|---|---|
| Recap the conversation chronologically. | Compress to State of play + Open decisions. |
| List every question the user asked. | Surface only the questions that became decisions. |
| Include the back-and-forth that led to a conclusion. | Just the conclusion. |

### 6. Suggested skills

| Don't | Do |
|---|---|
| List 20 skills "in case any are useful." | Pick 3-5 and say *why each*. |
| Recommend a skill without explaining the link to the goal. | "code-review — to review the PR before opening it." |
| Re-explain what each skill does. | The next agent reads the SKILL.md if needed. |

### 7. Artifacts

| Don't | Do |
|---|---|
| Embed the full PR description. | Link to the PR. |
| Quote the relevant lines from an ADR. | Link to the ADR path + section. |
| Paste a CI log to show what failed. | Link to the failing CI run + one-line summary ("type-check failed at L42 of `foo.ts`"). |

## What survives the rule

Some content must live inline in the handoff because it doesn't exist anywhere else:

- **Open decisions and your lean** — these are *new* information the conversation produced. Inline them.
- **State of play prose** — the synthesis itself. The artifacts exist; the synthesis is the handoff.
- **Forcing constraints** — "Deadline: EOD." These often live only in the conversation.
- **Sub-text and known-unknowns** — "Reviewer hates verbose tests, so keep new tests short." This shapes the work and isn't in any artifact.

If you're unsure, ask: *does removing this and replacing with a link lose any information?* If no, replace it. If yes, keep the inline content.

## Anti-pattern: defensive duplication

Defensive duplication looks like: *"I'll paste the diff inline too, just in case the link breaks."*

Resist. If links can break, that's a separate problem — fix the link, don't duplicate. Defensive duplication causes the second failure mode this rule is designed to prevent: a handoff that contradicts the artifact it duplicates.

## Sources

- Matt Pocock, *Handoff skill* (MIT) — the original rule.
- Karpathy, *Software 3.0 talk* (2025) — context engineering: every duplicated paragraph is a future contradiction.
- Cory Doctorow, *Writing for the machine that reads* (essay) — references over copies, durably.
- Google SRE Workbook — postmortem hygiene: link to evidence, do not paraphrase it.
- Atlassian, *Confluence handoff template guide* — the same discipline at organizational scale.
- Edward Tufte, *Beautiful Evidence* — the principle of *information density*: one source of truth per fact.

## references/handoff_prompt.md (inlined)

# Handoff Prompt — Mandatory Checklist for the Agent

This is the discipline that turns a free-hand summary into a faithful handoff. Walk every item before writing the doc. **No exceptions.**

The goal of the checklist is one thing only: prevent the model from free-handing a rosy summary that drops the actual blockers.

## Step 1 — Walk the conversation explicitly

For **each topic** discussed in the conversation, classify it as exactly one of:

1. **Include in State of play** — work that's done, in flight, or blocked. Reference the artifact (PR, branch, commit, file path).
2. **Log as an Open decision** — a question the next agent must answer before continuing.
3. **Drop with reason** — out of scope for the handoff. Note it inline as a comment if the decision to drop is non-obvious.

If a topic spans multiple classifications, split it. Do not merge.

> **Anti-pattern:** writing the State section by skimming the conversation top to bottom. That misses dropped threads and blocked items that came up mid-conversation.

## Step 2 — Verify each State item against an artifact

For every bullet in **State of play**, name the artifact that proves it:

- "Implemented X" → name the commit hash or PR number.
- "Tested Y" → name the test file or CI run.
- "Documented Z" → name the doc path.
- "Blocked on W" → name the issue, comment, or external party.

If you cannot name an artifact, the item is either not yet done, or it's an Open decision. Reclassify.

> **Anti-pattern:** "Implemented the new endpoint." — vague, unverifiable, and the next agent has no idea where to look.

## Step 3 — Surface every Open decision

A handoff that hides decisions makes the next session repeat work. For each decision:

- State the question in one sentence.
- List the options already considered (even if rejected).
- State which option you lean toward and why — or "no lean yet."
- Name the constraint that forces the decision (deadline, budget, dependency).

> **Anti-pattern:** "TODO: figure out caching." — gives the next agent no starting point.

## Step 4 — Pick 3-5 skills, no more

For **Skills to use**:

- Hard cap at 5.
- Each entry: skill name + one-line *why this session needs it*.
- If you find yourself listing more than 5, you haven't picked. Choose.
- If you find yourself listing fewer than 3, ask: is something obvious missing? (Often a review skill or a verifier.)

> **Anti-pattern:** listing every skill that might be tangentially useful. The reader stops reading after item 8.

## Step 5 — Artifacts as paths and URLs only

For **Artifacts**:

- Branches, PRs, issues, file paths, doc URLs.
- One line each.
- Never paste content. If the next agent needs to see the diff, they open the branch.

> **Anti-pattern:** pasting the PRD because "what if they can't access it?" If they can't access it, the link is the bug — fix that, don't duplicate.

## Step 6 — Run the redaction linter before saving

Before save, the linter scans for secrets and PII. In strict mode it blocks save until findings are resolved. Use the inline marker `<!-- handoff:allow secret -->` to whitelist a specific match if it's a false positive.

Patterns it cannot catch (do these by eye):

- Internal hostnames and IPs that aren't shaped like obvious secrets.
- Names of customers, partners, or unrelated third parties.
- Free-form leakage in narrative ("Last week Ann from FinCo asked us to…").

## Step 7 — Compare against Matt's no-duplication rule

Final pass before save:

- Does any section paste content that exists elsewhere? Replace with a link.
- Does any section narrate the conversation linearly? Compress to State + Decisions.
- Does any bullet say "the user did X"? Rewrite as the artifact (commit, message, decision).

## What "done" looks like

A handoff is done when:

1. Every State bullet has an artifact reference.
2. Every Open decision has a one-sentence question + at least one option.
3. Skills to use has between 3 and 5 entries.
4. Artifacts has only paths/URLs.
5. Redaction linter exits clean (or all findings are whitelisted with reason).
6. A fresh agent could pick up the work without reading the original conversation.

Test the last item by asking yourself: *if I close the conversation right now and a stranger opens this doc, do they know the next 30 minutes of work?* If no, go back to Step 1.

## references/handoff_structure.md (inlined)

# Handoff Structure — Five Sections, One Template

The handoff doc has exactly five sections. Use these headers verbatim — the SessionStart hook and downstream tooling expect them.

## 1. Goal of next session

One or two sentences. Either taken from the user's `argument-hint` value, or inferred from the most recent unresolved thread in the conversation.

**Good:**
> Finish wiring the redaction linter into `/cs-handoff` and ship a draft PR before EOD.

**Bad:**
> Continue working on the handoff skill.

The bad version gives the next agent no end-state. The good version tells them when to stop.

## 2. State of play

Three labelled lists. Every bullet references an artifact (commit hash, PR, branch, file path, issue).

```
- Done:
  - <thing> — <artifact: commit hash, PR, file path>
- In flight:
  - <thing> — <where it lives now>
- Blocked:
  - <thing> — <what's blocking + who/what unblocks>
```

If `include_git_context: true` in config, the template generator pre-fills a quick git block (current branch, last commit, dirty file count). That block is informational; you still write the prose bullets above it.

## 3. Open decisions

Each decision is a question. Format:

```
- Q: <one-sentence question>
  - Options considered: <a>, <b>, <c>
  - Lean: <option or "no lean yet"> — <one-line reason>
  - Forcing constraint: <deadline / dependency / budget>
```

If there are no open decisions, write `- None.` Do not invent decisions to fill space.

## 4. Skills to use

Hard cap at 5. Each entry: skill name + one-line *why this session needs it*.

```
- <skill-name> — <why>
- <skill-name> — <why>
```

The `skill_recommender.py` script generates a starter list scored against the goal text. Edit it. The recommender is a starting point, not the answer.

## 5. Artifacts

Paths and URLs. No bodies.

```
- PR: https://github.com/org/repo/pull/123
- Branch: feature/handoff-skill
- PRD: documentation/implementation/handoff.md
- Issue: https://github.com/org/repo/issues/456
- ADR: documentation/adr/0023-handoff-storage.md
```

## Worked example

```markdown
---
generated_at: 2026-05-21T17:42:00Z
goal: "Finish wiring the redaction linter into /cs-handoff and ship a draft PR before EOD."
---

# Handoff — 2026-05-21

## Goal of next session

Finish wiring the redaction linter into `/cs-handoff` and ship a draft PR before EOD.

## State of play

- Done:
  - Redaction linter implemented and unit-tested — commit `a1b2c3d`
  - First-run setup walks 5 questions and writes config — commit `d4e5f6g`
- In flight:
  - Wiring `cs-handoff.md` command to call linter after template generator — uncommitted in `~/work/handoff/`
- Blocked:
  - SessionStart hook smoke test on macOS — need access to mac, waiting on @teammate

## Open decisions

- Q: Should the SessionStart hook surface the *latest* handoff or *all* handoffs from today?
  - Options considered: latest only, all-from-today, user-configurable
  - Lean: latest only — keeps context window small
  - Forcing constraint: ships in v1.0, can change in v1.1
- Q: Strict redaction mode by default, or warn?
  - Options considered: strict, warn
  - Lean: strict — Matt's redaction sentence implies hard enforcement
  - Forcing constraint: none; reversible in config

## Skills to use

- handoff — to update this doc when work continues
- code-review — to review the PR before opening it
- security-scan — to confirm no secrets are committed alongside the linter
- update-docs — to update README with the SessionStart hook installation step

## Artifacts

- Branch: claude/handoff-skill-review-LnSxe
- Draft PR (not yet opened): will target same branch
- SKILL.md: productivity/handoff/skills/session-handoff/SKILL.md
- Linter: productivity/handoff/skills/session-handoff/scripts/redaction_linter.py
- Inspired by: https://github.com/mattpocock/skills/tree/main/skills/productivity/handoff
```

That example is what a clean handoff looks like. Anything significantly longer is probably duplicating an artifact and should be trimmed.

## Sources

- Matt Pocock, *Handoff skill* (MIT) — the no-duplication discipline and the original four content rules.
- Karpathy, *Software 3.0 talk* (2025) — context engineering: optimize for what the next agent *cannot* recover.
- Anthropic, *Claude Code SessionStart hooks documentation* — surfacing prior context as data, not instructions.
- Google SRE Workbook, *Postmortem culture* — naming open decisions and their forcing constraints.
- DORA / Forsgren et al., *Accelerate* — referencing artifacts rather than narrating work.

## references/redaction_checklist.md (inlined)

# Redaction Checklist

> Redact any sensitive information, such as API keys, passwords, or personally identifiable information.

The `redaction_linter.py` script automates the regex-catchable patterns. This document covers (1) what the regex patterns look for, (2) the manual-review step for what regex cannot catch, and (3) the whitelist mechanism for true false positives.

## Regex patterns the linter catches

| Pattern | Example | Severity |
|---|---|---|
| AWS access key | `AKIAIOSFODNN7EXAMPLE` | high |
| AWS secret key assignment | `aws_secret_access_key=...` | high |
| GitHub token | `ghp_...`, `gho_...`, `ghs_...`, `ghr_...` | high |
| OpenAI key | `sk-...` | high |
| Anthropic key | `sk-ant-...` | high |
| Slack token | `xoxb-...`, `xoxp-...`, etc. | high |
| Google API key | `AIza...` | high |
| Stripe key | `sk_live_...`, `pk_test_...` | high |
| Private key block | `-----BEGIN RSA PRIVATE KEY-----` | high |
| JWT | `eyJ...` three-part | high |
| Env-style secret assignment | `PASSWORD=hunter2` | high |
| DB connection string with creds | `postgres://user:pw@host/db` | high |
| Authorization Bearer header | `Authorization: Bearer eyJ...` | high |
| Email address | `name@example.com` | medium |
| Phone number | various formats | low |
| URL with token query param | `https://api/?token=...` | high |
| Private IP / CIDR | `10.0.1.5`, `192.168.1.0/24` | low |

The phone-number regex has high false-positive rate (version strings, long IDs); it is intentionally low-severity and surfaced for review rather than automatic block.

## What regex cannot catch — manual review

These categories require human judgement. Walk them every time before save:

### Names and customer references

- Did you mention a customer or partner by name? Redact unless they are a public reference.
- Did you mention a specific deal, contract value, or pricing? Redact if not yet public.
- Did you mention an unreleased feature by codename? Redact if not yet announced.

### Internal infrastructure

- Did you paste an internal hostname (`internal-db-01.corp.example`)? Redact.
- Did you mention an internal IP range or VPC ID? Redact.
- Did you reference a non-public Slack channel name? Replace with the topic ("the on-call channel").

### Free-form narrative leakage

- "Last week Ann from FinCo asked us to..." — both Ann and FinCo are PII/customer references.
- "The DB password is in `~/.env` on my laptop" — leaks both the location and the existence of the secret.
- "We're behind on the Acme contract because..." — leaks customer + risk status.

### Cross-system references

- IDs that look innocuous but join across systems (e.g., a customer's external ID + your internal tenant ID) can re-identify them.
- Stack traces that include filesystem paths leak usernames (e.g., `/home/jdoe/work/...`).

## Whitelist mechanism

If the linter flags a true false positive — e.g., an example AWS key in documentation — whitelist that specific line by appending the marker:

```
Example key: AKIAIOSFODNN7EXAMPLE <!-- handoff:allow secret -->
```

Rules for whitelisting:

1. The marker applies only to the line it's on.
2. Add a one-line comment above the marker explaining *why* this is safe.
3. Never whitelist a real secret. Move the value out of the doc instead.
4. The whitelist is auditable: search for `handoff:allow secret` to find every whitelisted match.

## Mode behaviour

| Mode | Linter exit code on findings | Save behaviour |
|---|---|---|
| `strict` (default) | 1 | Blocked. Resolve findings or whitelist. |
| `warn` | 0 | Saved. Findings printed for review. |
| `off` | 0 (no scan) | Saved. No scan. Not recommended. |

Mode is set in config (`/cs-handoff-setup`).

## When the linter has done its job

A handoff is "redaction-clean" when:

1. Linter exits 0 (clean) or all findings are explicitly whitelisted with a reason.
2. Manual-review categories above have been walked.
3. You are willing to share the file with anyone who might receive it (teammate, replacement agent, external reader).

If the third point makes you hesitate, redact more.

## Sources

- David Dworken (Anthropic), *PreToolUse security reminder hook* (MIT) — the precedent for inline rule whitelisting via comment markers.
- OWASP, *Cheat Sheet: Secrets Management* — what counts as a secret in modern apps.
- NIST SP 800-53, *AC-3 Access Enforcement* — least-privilege principles applied to documentation artifacts.
- GitGuardian, *State of Secrets Sprawl* (2024) — the empirical taxonomy of secrets that leak into developer artifacts.
- Truffle Security, *TruffleHog detector list* — the canonical reference for high-precision secret patterns.
- ICO (UK), *Personal data definition* — what counts as PII under GDPR.

## assets/example_handoff.md (inlined)

---
generated_at: 2026-05-21T16:30:00Z
goal: "Finish wiring the redaction linter into /cs-handoff and ship a draft PR before EOD."
---

# Handoff — 2026-05-21

> A fresh agent reads this to continue the work.
> Do not duplicate artifacts (PRDs, plans, ADRs, commits, diffs).
> Reference them by path or URL.

## Goal of next session

Finish wiring the redaction linter into `/cs-handoff` and ship a draft PR before EOD.

## State of play

_Git context (auto-included from config)._

- Branch: `claude/handoff-skill-review-LnSxe`
- Last commit: `87fb428 feat(productivity): add handoff skill`
- Dirty files: 3

- Done:
  - Redaction linter implemented with 17 regex patterns — commit `a1b2c3d`
  - First-run setup walks 5 questions and writes config — commit `d4e5f6g`
  - SessionStart hook tested end-to-end on `/tmp/handoff-*.md` — verified manually
- In flight:
  - Wiring `cs-handoff.md` command to call linter after template generator — uncommitted in `productivity/handoff/commands/`
- Blocked:
  - SessionStart hook smoke test on macOS — need access to mac, waiting on @teammate

## Open decisions

- Q: Should the SessionStart hook surface the *latest* handoff or *all* handoffs from today?
  - Options considered: latest only, all-from-today, user-configurable
  - Lean: latest only — keeps context window small
  - Forcing constraint: ships in v1.0, can change in v1.1
- Q: Strict redaction mode by default, or warn?
  - Options considered: strict, warn
  - Lean: strict — Matt's redaction sentence implies hard enforcement
  - Forcing constraint: none; reversible in config

## Skills to use

- handoff — to update this doc when work continues
- code-review — to review the PR before opening it
- security-scan — to confirm no secrets are committed alongside the linter
- update-docs — to refresh README with the SessionStart hook installation step

## Artifacts

- Branch: `claude/handoff-skill-review-LnSxe`
- Draft PR: https://github.com/alirezarezvani/claude-skills/pull/724
- SKILL.md: `productivity/handoff/skills/session-handoff/SKILL.md`
- Linter: `productivity/handoff/skills/session-handoff/scripts/redaction_linter.py`
- Inspired by: https://github.com/mattpocock/skills/tree/main/skills/productivity/handoff

---

_Inspired by Matt Pocock's handoff (MIT). See README for full credit._

## scripts/cleanup.py (inlined — save as cleanup.py to run)

```python
#!/usr/bin/env python3
"""Cleanup old handoff scaffolds — mtime-guarded.

Deletes handoff files older than the configured retention window. NEVER
deletes a file whose mtime > ctime (i.e., touched after generation). That
guard prevents data loss if a user used the handoff doc as a working
surface for notes.

Stdlib-only.
"""


import argparse
import datetime as dt
import json
import os
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import config_loader  # noqa: E402

HANDOFF_FILENAME_PATTERNS = ("handoff-", "handoff_", "handoff.md")


def _candidate_dirs(config: dict) -> list[Path]:
    save = config.get("save_location", {})
    mode = save.get("mode", "temp")
    raw_path = save.get("path")
    dirs: list[Path] = []
    if mode == "temp":
        dirs.append(Path(tempfile.gettempdir()))
    elif raw_path:
        dirs.append(Path(raw_path))
    else:
        dirs.append(Path(tempfile.gettempdir()))
    return [d for d in dirs if d.exists()]


def _looks_like_handoff(p: Path) -> bool:
    name = p.name.lower()
    if not name.endswith(".md"):
        return False
    return any(token in name for token in HANDOFF_FILENAME_PATTERNS)


def _was_edited(stat: os.stat_result, slack_seconds: int = 2) -> bool:
    """True if mtime is meaningfully newer than ctime (file was edited)."""
    try:
        return (stat.st_mtime - stat.st_ctime) > slack_seconds
    except AttributeError:
        return False


def find_candidates(config: dict) -> list[Path]:
    out: list[Path] = []
    for d in _candidate_dirs(config):
        try:
            for entry in d.iterdir():
                if entry.is_file() and _looks_like_handoff(entry):
                    out.append(entry)
        except OSError:
            continue
    return out


def plan_cleanup(config: dict, now: dt.datetime | None = None) -> dict:
    retention = int(config.get("retention_days", 7))
    now = now or dt.datetime.now(dt.timezone.utc).replace(tzinfo=None)
    plan = {
        "retention_days": retention,
        "candidates": [],
        "to_delete": [],
        "preserved_edited": [],
        "preserved_recent": [],
        "errors": [],
    }
    if retention <= 0:
        plan["mode"] = "disabled"
        return plan
    plan["mode"] = "active"
    cutoff = now - dt.timedelta(days=retention)
    for path in find_candidates(config):
        try:
            stat = path.stat()
        except OSError as exc:
            plan["errors"].append({"path": str(path), "error": str(exc)})
            continue
        ctime = dt.datetime.utcfromtimestamp(stat.st_ctime)
        entry = {
            "path": str(path),
            "ctime": ctime.isoformat() + "Z",
            "age_days": round((now - ctime).total_seconds() / 86400, 2),
        }
        plan["candidates"].append(entry)
        if _was_edited(stat):
            plan["preserved_edited"].append(entry)
            continue
        if ctime > cutoff:
            plan["preserved_recent"].append(entry)
            continue
        plan["to_delete"].append(entry)
    return plan


def execute(plan: dict, dry_run: bool = False) -> list[str]:
    deleted: list[str] = []
    if plan.get("mode") != "active":
        return deleted
    for entry in plan["to_delete"]:
        path = Path(entry["path"])
        if dry_run:
            deleted.append(str(path))
            continue
        try:
            path.unlink()
            deleted.append(str(path))
        except OSError:
            continue
    return deleted


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Cleanup old handoff scaffolds (mtime-guarded).")
    parser.add_argument("--dry-run", action="store_true", help="Print the plan, do not delete.")
    parser.add_argument("--json", action="store_true", help="Emit JSON.")
    parser.add_argument("--sample", action="store_true", help="Run the plan without deleting.")
    args = parser.parse_args(argv)

    config = config_loader.load_config()
    plan = plan_cleanup(config)

    if args.sample or args.dry_run:
        deleted = execute(plan, dry_run=True)
    else:
        deleted = execute(plan, dry_run=False)

    if args.json:
        out = dict(plan)
        out["deleted"] = deleted
        out["dry_run"] = bool(args.sample or args.dry_run)
        print(json.dumps(out, indent=2))
        return 0

    print(f"Retention window: {plan['retention_days']} days (mode: {plan['mode']})")
    print(f"Candidates inspected: {len(plan['candidates'])}")
    print(f"Preserved (edited):   {len(plan['preserved_edited'])}")
    print(f"Preserved (recent):   {len(plan['preserved_recent'])}")
    print(f"Eligible for delete:  {len(plan['to_delete'])}")
    if args.sample or args.dry_run:
        print("Dry-run — no files removed.")
        for entry in plan["to_delete"]:
            print(f"  would delete: {entry['path']} (age {entry['age_days']}d)")
    else:
        print(f"Deleted: {len(deleted)}")
        for path in deleted:
            print(f"  removed: {path}")
    if plan["errors"]:
        print(f"Errors: {len(plan['errors'])}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/config_loader.py (inlined — save as config_loader.py to run)

```python
#!/usr/bin/env python3
"""Config loader for the handoff skill.

Precedence (highest wins):
  1. Project config:  <cwd>/.handoff/config.json
  2. Global config:   ~/.config/handoff/config.json
  3. Built-in defaults

Also detects the setup-declined sentinel so the first-run prompt is shown at
most once per user.

Stdlib-only. Importable from other scripts.
"""


import argparse
import json
import os
import sys
from pathlib import Path
from typing import Any

GLOBAL_CONFIG_DIR = Path.home() / ".config" / "handoff"
GLOBAL_CONFIG_PATH = GLOBAL_CONFIG_DIR / "config.json"
GLOBAL_SETUP_DECLINED = GLOBAL_CONFIG_DIR / ".setup-declined"

PROJECT_CONFIG_DIRNAME = ".handoff"
PROJECT_CONFIG_FILENAME = "config.json"

DEFAULTS: dict[str, Any] = {
    "version": 1,
    "save_location": {"mode": "temp", "path": None},
    "retention_days": 7,
    "redaction": "strict",
    "include_git_context": True,
    "skill_recommendation_scope": "all",
    "filename_style": "mktemp",
    "setup_completed_at": None,
}


def project_config_path(cwd: Path | None = None) -> Path:
    cwd = cwd or Path.cwd()
    return cwd / PROJECT_CONFIG_DIRNAME / PROJECT_CONFIG_FILENAME


def _read_json(path: Path) -> dict[str, Any] | None:
    try:
        with path.open("r", encoding="utf-8") as f:
            data = json.load(f)
        if not isinstance(data, dict):
            return None
        return data
    except (FileNotFoundError, json.JSONDecodeError, OSError):
        return None


def _deep_merge(base: dict[str, Any], override: dict[str, Any]) -> dict[str, Any]:
    out = dict(base)
    for k, v in override.items():
        if isinstance(v, dict) and isinstance(out.get(k), dict):
            out[k] = _deep_merge(out[k], v)
        else:
            out[k] = v
    return out


def load_config(cwd: Path | None = None) -> dict[str, Any]:
    """Return effective config = defaults <- global <- project."""
    config = dict(DEFAULTS)
    global_cfg = _read_json(GLOBAL_CONFIG_PATH)
    if global_cfg:
        config = _deep_merge(config, global_cfg)
    project_cfg = _read_json(project_config_path(cwd))
    if project_cfg:
        config = _deep_merge(config, project_cfg)
    return config


def setup_completed() -> bool:
    """True if global setup has run at least once."""
    cfg = _read_json(GLOBAL_CONFIG_PATH)
    return bool(cfg and cfg.get("setup_completed_at"))


def setup_declined() -> bool:
    """True if the user explicitly declined first-run setup."""
    return GLOBAL_SETUP_DECLINED.exists()


def should_prompt_setup(cwd: Path | None = None) -> bool:
    """Show 'Run setup now? (Y/n)' only if config absent AND not declined."""
    if setup_completed():
        return False
    if setup_declined():
        return False
    if _read_json(project_config_path(cwd)):
        return False
    return True


def mark_setup_declined() -> None:
    GLOBAL_CONFIG_DIR.mkdir(parents=True, exist_ok=True)
    GLOBAL_SETUP_DECLINED.touch()


def write_global_config(config: dict[str, Any]) -> Path:
    GLOBAL_CONFIG_DIR.mkdir(parents=True, exist_ok=True)
    with GLOBAL_CONFIG_PATH.open("w", encoding="utf-8") as f:
        json.dump(config, f, indent=2, sort_keys=True)
    if GLOBAL_SETUP_DECLINED.exists():
        try:
            GLOBAL_SETUP_DECLINED.unlink()
        except OSError:
            pass
    return GLOBAL_CONFIG_PATH


def write_project_config(config: dict[str, Any], cwd: Path | None = None) -> Path:
    path = project_config_path(cwd)
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8") as f:
        json.dump(config, f, indent=2, sort_keys=True)
    return path


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Inspect handoff config.")
    parser.add_argument("--show", action="store_true", help="Print the effective config.")
    parser.add_argument("--status", action="store_true", help="Print setup status.")
    parser.add_argument("--sample", action="store_true", help="Print the built-in defaults.")
    args = parser.parse_args(argv)

    if args.sample:
        print(json.dumps(DEFAULTS, indent=2, sort_keys=True))
        return 0

    if args.status:
        print(
            json.dumps(
                {
                    "global_config_exists": GLOBAL_CONFIG_PATH.exists(),
                    "global_config_path": str(GLOBAL_CONFIG_PATH),
                    "project_config_exists": project_config_path().exists(),
                    "project_config_path": str(project_config_path()),
                    "setup_completed": setup_completed(),
                    "setup_declined": setup_declined(),
                    "should_prompt_setup": should_prompt_setup(),
                },
                indent=2,
            )
        )
        return 0

    if args.show or not any([args.sample, args.status]):
        print(json.dumps(load_config(), indent=2, sort_keys=True))
        return 0

    return 0


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/handoff_self_check.py (inlined — save as handoff_self_check.py to run)

```python
#!/usr/bin/env python3
"""Self-check for handoff drafts — operationalizes handoff_prompt.md.

Reads a draft handoff and flags fidelity issues the agent might have
left behind when free-handing the summary. Complements the redaction
linter (which finds secrets) by finding structural / fidelity gaps.

Checks:
  1. All 5 sections present (Goal, State, Decisions, Skills, Artifacts).
  2. Goal section is not empty / placeholder.
  3. State of play has at least one Done or In-flight bullet that
     references an artifact (commit hash, PR/issue number, or path).
  4. Open decisions: if the git repo has uncommitted changes or recent
     commits, expect at least one decision OR an explicit "- None.".
  5. Skills to use: 3-5 entries, each with a one-line "why".
  6. Artifacts: every bullet looks like a path or URL, no inline bodies.

Exit codes:
  0 — clean (or warn mode with findings)
  1 — findings in strict mode (default)
  2 — usage / IO error

Stdlib-only.
"""

import argparse
import json
import os
import re
import subprocess
import sys
from dataclasses import dataclass, field
from pathlib import Path

SECTION_HEADERS = [
    "Goal of next session",
    "State of play",
    "Open decisions",
    "Skills to use",
    "Artifacts",
]

PLACEHOLDER_PATTERNS = [
    r"_<!--.*-->_",
    r"<!--.*-->",
    r"^\s*\.\.\.\s*$",
    r"^\s*TODO\s*$",
    r"^\s*\?\?\?\s*$",
]

ARTIFACT_HINTS = re.compile(
    r"(\b[a-f0-9]{7,40}\b"             # git commit hash
    r"|#\d+"                            # PR/issue number
    r"|\bPR\s+\d+\b|\bissue\s+\d+\b"
    r"|https?://"
    r"|\b[\w./-]+\.(?:py|md|ts|tsx|js|jsx|json|yaml|yml|toml|sql|sh)\b"
    r"|`[^`]+\.[a-z]+`"
    r")",
    re.IGNORECASE,
)

URL_OR_PATH = re.compile(
    r"^[\s\-*]*"
    r"(?:[A-Za-z][\w\s-]{0,30}:\s*)?"   # optional label like "PR:" or "Branch:"
    r"(?:https?://\S+|[\w./-]+\.\w+|`[^`]+`|/[\w./-]+|\S+/\S+)",
    re.IGNORECASE,
)


@dataclass
class Finding:
    severity: str  # high | medium | low
    code: str
    message: str
    suggestion: str
    line_hint: int | None = None


@dataclass
class Report:
    findings: list[Finding] = field(default_factory=list)

    def add(self, severity: str, code: str, message: str, suggestion: str, line: int | None = None) -> None:
        self.findings.append(Finding(severity, code, message, suggestion, line))

    def by_severity(self) -> dict[str, int]:
        counts = {"high": 0, "medium": 0, "low": 0}
        for f in self.findings:
            counts[f.severity] = counts.get(f.severity, 0) + 1
        return counts


def _strip_frontmatter(text: str) -> str:
    if not text.startswith("---"):
        return text
    end = text.find("\n---", 3)
    if end == -1:
        return text
    return text[end + 4:].lstrip("\n")


def _split_sections(text: str) -> dict[str, str]:
    body = _strip_frontmatter(text)
    sections: dict[str, str] = {}
    current_header: str | None = None
    current_lines: list[str] = []
    for line in body.splitlines():
        m = re.match(r"^##\s+(.+?)\s*$", line)
        if m:
            if current_header is not None:
                sections[current_header] = "\n".join(current_lines).strip()
            current_header = m.group(1).strip()
            current_lines = []
        else:
            if current_header is not None:
                current_lines.append(line)
    if current_header is not None:
        sections[current_header] = "\n".join(current_lines).strip()
    return sections


def _is_placeholder(text: str) -> bool:
    stripped = text.strip()
    if not stripped:
        return True
    for pattern in PLACEHOLDER_PATTERNS:
        if re.fullmatch(pattern, stripped, re.IGNORECASE):
            return True
    # Section content that is ONLY placeholder comment(s)
    non_placeholder = re.sub(r"_?<!--.*?-->_?", "", stripped, flags=re.DOTALL).strip()
    return not non_placeholder


def _bullet_lines(section: str) -> list[str]:
    out = []
    for line in section.splitlines():
        line = line.rstrip()
        if re.match(r"^\s*[-*+]\s+", line):
            out.append(line)
    return out


def _git_state(cwd: Path) -> dict[str, int]:
    state = {"dirty": 0, "recent_commits": 0, "in_repo": 0}

    def run(cmd: list[str]) -> str | None:
        try:
            r = subprocess.run(
                cmd, cwd=str(cwd), check=False,
                capture_output=True, text=True, timeout=5,
            )
        except (OSError, subprocess.SubprocessError):
            return None
        return r.stdout if r.returncode == 0 else None

    if run(["git", "rev-parse", "--is-inside-work-tree"]):
        state["in_repo"] = 1
        status = run(["git", "status", "--porcelain"]) or ""
        state["dirty"] = sum(1 for ln in status.splitlines() if ln.strip())
        log = run(["git", "log", "--since=1.day.ago", "--oneline"]) or ""
        state["recent_commits"] = sum(1 for ln in log.splitlines() if ln.strip())
    return state


def check(text: str, cwd: Path | None = None) -> Report:
    report = Report()
    sections = _split_sections(text)

    # Check 1: all 5 sections present
    for header in SECTION_HEADERS:
        if header not in sections:
            report.add(
                "high", "MISSING_SECTION",
                f"Section missing: '## {header}'",
                f"Add a `## {header}` section. See references/handoff_structure.md.",
            )

    # Check 2: Goal section is not empty/placeholder
    goal = sections.get("Goal of next session", "")
    if _is_placeholder(goal):
        report.add(
            "high", "EMPTY_GOAL",
            "Goal section is empty or placeholder text.",
            "Write one sentence describing what the next session must accomplish.",
        )

    # Check 3: State of play references an artifact
    state_text = sections.get("State of play", "")
    if _is_placeholder(state_text):
        report.add(
            "high", "EMPTY_STATE",
            "State of play is empty or placeholder text.",
            "List what's done/in-flight/blocked. Each bullet references a commit, PR, file path, or issue.",
        )
    else:
        bullets = _bullet_lines(state_text)
        substantive = [b for b in bullets if not _is_placeholder(b)]
        with_artifact = [b for b in substantive if ARTIFACT_HINTS.search(b)]
        if substantive and not with_artifact:
            report.add(
                "high", "STATE_NO_ARTIFACT",
                "State of play bullets do not reference any artifact (commit hash, PR/issue number, file path).",
                "For every bullet, name the artifact that proves it. See handoff_prompt.md Step 2.",
            )

    # Check 4: Open decisions vs git context
    decisions_text = sections.get("Open decisions", "")
    has_decisions = (
        not _is_placeholder(decisions_text)
        and "none." not in decisions_text.lower()[:30]
    )
    if cwd is not None:
        gs = _git_state(cwd)
        if gs["in_repo"] and (gs["dirty"] > 0 or gs["recent_commits"] > 1) and not has_decisions:
            report.add(
                "medium", "MISSING_DECISIONS",
                f"Repo has {gs['dirty']} dirty file(s) and {gs['recent_commits']} commit(s) today, but Open decisions is empty.",
                "Either list the decisions that surfaced during this work, or write '- None.' explicitly.",
            )

    # Check 5: Skills to use — 3 to 5 entries
    skills_text = sections.get("Skills to use", "")
    skill_bullets = _bullet_lines(skills_text)
    substantive_skills = [b for b in skill_bullets if not _is_placeholder(b)]
    n = len(substantive_skills)
    if n == 0:
        report.add(
            "medium", "NO_SKILLS",
            "Skills to use section has no entries.",
            "Run scripts/skill_recommender.py and pick 3-5 skills. Each with a one-line 'why'.",
        )
    elif n > 5:
        report.add(
            "medium", "TOO_MANY_SKILLS",
            f"{n} skills listed. Hard cap is 5.",
            "Trim to the 3-5 skills the next session actually needs. See handoff_prompt.md Step 4.",
        )
    elif n < 3:
        report.add(
            "low", "FEW_SKILLS",
            f"Only {n} skill(s) listed. Minimum recommended is 3.",
            "Consider adding a review or verifier skill.",
        )
    # Each skill should have a 'why' (em-dash or hyphen + explanation)
    for b in substantive_skills:
        if not re.search(r"[-—–]\s+\S+", b.split("**", 2)[-1] if "**" in b else b):
            report.add(
                "low", "SKILL_NO_WHY",
                f"Skill bullet has no '— why' explanation: {b.strip()[:60]}",
                "Format: `- skill-name — one-line why this session needs it`",
            )
            break  # only flag once

    # Check 6: Artifacts — only paths/URLs, no inline bodies
    artifacts_text = sections.get("Artifacts", "")
    if not _is_placeholder(artifacts_text):
        artifact_bullets = _bullet_lines(artifacts_text)
        for line in artifact_bullets:
            if _is_placeholder(line):
                continue
            # If bullet is very long (>200 chars) it likely embeds content
            if len(line) > 200:
                report.add(
                    "medium", "ARTIFACT_INLINE_BODY",
                    f"Artifact bullet is suspiciously long ({len(line)} chars) — likely embedded content.",
                    "Replace inline content with a path/URL. See deduplication_discipline.md.",
                )
                break

    return report


def _format_human(report: Report, mode: str, path: Path) -> str:
    if not report.findings:
        return f"OK: handoff passes self-check ({path})."
    lines = [f"Found {len(report.findings)} fidelity issue(s) in {path}:", ""]
    for f in report.findings:
        lines.append(f"  [{f.severity}] {f.code}: {f.message}")
        lines.append(f"    fix: {f.suggestion}")
        lines.append("")
    counts = report.by_severity()
    lines.append(f"Severity counts: high={counts['high']} medium={counts['medium']} low={counts['low']}")
    if mode == "strict":
        lines.append("Mode: STRICT — save is blocked until findings are resolved.")
    else:
        lines.append("Mode: WARN — save proceeds; review findings before sharing.")
    return "\n".join(lines)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Self-check a handoff draft for fidelity issues.",
        epilog="Pairs with redaction_linter.py: this finds structural gaps, that finds secrets.",
    )
    parser.add_argument("file", nargs="?", help="Path to the handoff markdown file.")
    parser.add_argument(
        "--mode",
        choices=["strict", "warn"],
        default="strict",
        help="strict: exit 1 on high-severity findings; warn: always exit 0.",
    )
    parser.add_argument("--json", action="store_true", help="Emit JSON instead of human output.")
    parser.add_argument("--sample", action="store_true", help="Run against a built-in bad fixture and exit.")
    parser.add_argument(
        "--no-git", action="store_true",
        help="Skip git context probing (Check 4 becomes a no-op).",
    )
    args = parser.parse_args(argv)

    if args.sample:
        fixture = """---
goal: ""
---

# Handoff

## Goal of next session

_<!-- one sentence: what the next session must accomplish -->_

## State of play

- Done: implemented the feature
- In flight: testing
- Blocked: nothing

## Open decisions

_<!-- What must the next agent decide before continuing? -->_

## Skills to use

- code-review
- handoff
- security-scan
- update-docs
- skill-tester
- review
- something-else

## Artifacts

- _<!-- e.g. PR: https://github.com/org/repo/pull/123 -->_
"""
        report = check(fixture, cwd=None)
        if args.json:
            print(json.dumps({
                "findings": [
                    {"severity": f.severity, "code": f.code, "message": f.message, "suggestion": f.suggestion}
                    for f in report.findings
                ],
                "counts": report.by_severity(),
            }, indent=2))
        else:
            print(_format_human(report, args.mode, Path("<sample>")))
        return 1 if report.findings and args.mode == "strict" else 0

    if not args.file:
        parser.error("file is required unless --sample is used.")

    path = Path(args.file)
    if not path.exists():
        print(f"File not found: {path}", file=sys.stderr)
        return 2

    try:
        text = path.read_text(encoding="utf-8")
    except OSError as exc:
        print(f"Error reading {path}: {exc}", file=sys.stderr)
        return 2

    cwd = None if args.no_git else Path.cwd()
    report = check(text, cwd=cwd)

    if args.json:
        print(json.dumps({
            "file": str(path),
            "mode": args.mode,
            "findings": [
                {"severity": f.severity, "code": f.code, "message": f.message, "suggestion": f.suggestion}
                for f in report.findings
            ],
            "counts": report.by_severity(),
        }, indent=2))
    else:
        print(_format_human(report, args.mode, path))

    if not report.findings:
        return 0
    if args.mode == "strict":
        return 1 if any(f.severity == "high" for f in report.findings) else 0
    return 0


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/handoff_template_generator.py (inlined — save as handoff_template_generator.py to run)

```python
#!/usr/bin/env python3
"""Handoff template generator.

Creates a 5-section scaffold at the configured save location. The agent
fills in the bodies. Prints the resulting path to stdout.

Stdlib-only.
"""


import argparse
import datetime as dt
import os
import re
import subprocess
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import config_loader  # noqa: E402


def _slugify(text: str, max_len: int = 40) -> str:
    text = re.sub(r"[^A-Za-z0-9]+", "-", text).strip("-").lower()
    if not text:
        text = "handoff"
    return text[:max_len].rstrip("-")


def _git_context(cwd: Path) -> str | None:
    def _run(cmd: list[str]) -> str | None:
        try:
            result = subprocess.run(
                cmd,
                cwd=str(cwd),
                check=False,
                capture_output=True,
                text=True,
                timeout=5,
            )
        except (OSError, subprocess.SubprocessError):
            return None
        if result.returncode != 0:
            return None
        return result.stdout.strip()

    if _run(["git", "rev-parse", "--is-inside-work-tree"]) != "true":
        return None
    branch = _run(["git", "branch", "--show-current"]) or "(detached)"
    last_commit = _run(["git", "log", "-1", "--oneline"]) or "(no commits)"
    status = _run(["git", "status", "--porcelain"]) or ""
    dirty_count = sum(1 for line in status.splitlines() if line.strip())
    lines = [
        "_Git context (auto-included from config)._",
        "",
        f"- Branch: `{branch}`",
        f"- Last commit: `{last_commit}`",
        f"- Dirty files: {dirty_count}",
    ]
    return "\n".join(lines)


HANDOFF_FILENAME_TOKENS = ("handoff-", "handoff_", "handoff.md")


def _save_dirs(config: dict) -> list[Path]:
    """Directories where existing handoffs might live, in lookup order."""
    save = config.get("save_location", {})
    mode = save.get("mode", "temp")
    raw_path = save.get("path")
    dirs: list[Path] = []
    if mode == "temp":
        dirs.append(Path(tempfile.gettempdir()))
    elif raw_path:
        dirs.append(Path(raw_path))
    proj = Path.cwd() / ".handoff"
    if proj.exists() and proj not in dirs:
        dirs.append(proj)
    return [d for d in dirs if d.exists()]


def _find_latest_handoff(config: dict) -> Path | None:
    latest: tuple[float, Path] | None = None
    for d in _save_dirs(config):
        try:
            for entry in d.iterdir():
                if not entry.is_file() or not entry.name.lower().endswith(".md"):
                    continue
                name = entry.name.lower()
                if not any(t in name for t in HANDOFF_FILENAME_TOKENS):
                    continue
                try:
                    mtime = entry.stat().st_mtime
                except OSError:
                    continue
                if latest is None or mtime > latest[0]:
                    latest = (mtime, entry)
        except OSError:
            continue
    return latest[1] if latest else None


def _resolve_save_path(config: dict, goal: str, now: dt.datetime) -> Path:
    save = config.get("save_location", {})
    mode = save.get("mode", "temp")
    raw_path = save.get("path")
    filename_style = config.get("filename_style", "mktemp")
    slug = _slugify(goal)
    if mode == "temp" or filename_style == "mktemp":
        fd, name = tempfile.mkstemp(prefix="handoff-", suffix=".md")
        os.close(fd)
        return Path(name)
    if filename_style == "date_slug":
        filename = f"{now.strftime('%Y-%m-%d')}-{slug}.md"
    elif filename_style == "timestamp":
        filename = f"handoff-{now.strftime('%Y%m%d-%H%M%S')}.md"
    else:
        filename = f"handoff-{now.strftime('%Y%m%d-%H%M%S')}.md"

    if mode == "project":
        base = Path(raw_path) if raw_path else (Path.cwd() / ".handoff")
    elif mode == "home_visible":
        base = Path(raw_path) if raw_path else (Path.home() / "handoffs")
    elif mode == "home_hidden":
        base = Path(raw_path) if raw_path else (Path.home() / ".handoff")
    elif mode == "custom":
        if not raw_path:
            raise SystemExit("Custom save mode requires save_location.path in config.")
        base = Path(raw_path)
    else:
        base = Path(tempfile.gettempdir())
    base.mkdir(parents=True, exist_ok=True)
    return base / filename


def _scaffold(goal: str, git_block: str | None, now: dt.datetime) -> str:
    iso = now.replace(microsecond=0).isoformat() + "Z"
    git_section = git_block if git_block else "_<!-- git context disabled or not in a repo -->_"
    return f"""---
generated_at: {iso}
goal: "{goal}"
---

# Handoff — {now.strftime('%Y-%m-%d')}

> A fresh agent reads this to continue the work.
> Do not duplicate artifacts (PRDs, plans, ADRs, commits, diffs).
> Reference them by path or URL.

## Goal of next session

{goal or "_<!-- one sentence: what the next session must accomplish -->_"}

## State of play

{git_section}

_<!-- What's done, what's in flight, what's blocked. Reference artifacts; do not paste them. -->_

- Done: _<!-- ... -->_
- In flight: _<!-- ... -->_
- Blocked: _<!-- ... -->_

## Open decisions

_<!-- What must the next agent decide before continuing? -->_

- _<!-- decision 1, with options and any tradeoffs already considered -->_

## Skills to use

_<!-- 3-5 skills max. One-line why per skill. -->_

- _<!-- skill name — why this session needs it -->_

## Artifacts

_<!-- Paths and URLs only. No duplicated content. -->_

- _<!-- e.g. PR: https://github.com/org/repo/pull/123 -->_
- _<!-- e.g. PRD: documentation/implementation/foo.md -->_

---

_Inspired by Matt Pocock's handoff (MIT). See README for full credit._
"""


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Generate a handoff scaffold.")
    parser.add_argument("--goal", default="", help="Goal of the next session (from user argument).")
    parser.add_argument(
        "--print-path-only",
        action="store_true",
        help="Print only the generated path. Default prints path + brief summary.",
    )
    parser.add_argument(
        "--sample",
        action="store_true",
        help="Render the scaffold to stdout instead of writing a file.",
    )
    parser.add_argument(
        "--no-git",
        action="store_true",
        help="Skip git context even if enabled in config.",
    )
    parser.add_argument(
        "--refresh",
        action="store_true",
        help="Reuse the most recent handoff in the configured location instead of creating a new file. The agent edits it in place.",
    )
    args = parser.parse_args(argv)

    config = config_loader.load_config()
    now = dt.datetime.now(dt.timezone.utc).replace(tzinfo=None)
    goal = args.goal.strip()

    if args.refresh and not args.sample:
        existing = _find_latest_handoff(config)
        if existing is not None:
            if args.print_path_only:
                print(str(existing))
            else:
                print(f"Refresh: reusing existing handoff at {existing}")
                print("Edit the file in place to reflect the current state.")
            return 0
        # Fall through to creating a new one — refresh becomes create-if-missing.

    git_block: str | None = None
    if not args.no_git and config.get("include_git_context", True):
        git_block = _git_context(Path.cwd())

    content = _scaffold(goal=goal, git_block=git_block, now=now)

    if args.sample:
        sys.stdout.write(content)
        return 0

    save_path = _resolve_save_path(config, goal=goal, now=now)
    try:
        save_path.write_text(content, encoding="utf-8")
    except OSError as exc:
        print(f"Failed to write {save_path}: {exc}", file=sys.stderr)
        return 2

    if args.print_path_only:
        print(str(save_path))
    else:
        print(f"Scaffold written: {save_path}")
        print("Fill in the five sections, then run the redaction linter.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/redaction_linter.py (inlined — save as redaction_linter.py to run)

```python
#!/usr/bin/env python3
"""Redaction linter for handoff drafts.

Scans a markdown file for secrets and PII before save. Operationalizes
Matt's redaction sentence: "Redact any sensitive information, such as API
keys, passwords, or personally identifiable information."

Exit codes:
  0 — clean (or warn mode with findings)
  1 — findings in strict mode
  2 — usage / IO error

Stdlib-only. Per-line whitelist via inline marker:
  <!-- handoff:allow secret -->
"""


import argparse
import json
import re
import sys
from dataclasses import dataclass, field
from pathlib import Path

WHITELIST_MARKER = "<!-- handoff:allow secret -->"


@dataclass
class Pattern:
    name: str
    regex: re.Pattern[str]
    suggestion: str
    severity: str = "high"  # high | medium | low


PATTERNS: list[Pattern] = [
    Pattern(
        "aws_access_key",
        re.compile(r"\bAKIA[0-9A-Z]{16}\b"),
        "Replace with <AWS_ACCESS_KEY_REDACTED>.",
    ),
    Pattern(
        "aws_secret_key",
        re.compile(r"(?i)aws.{0,20}(secret|access).{0,20}[=:]\s*['\"]?[A-Za-z0-9/+=]{40}['\"]?"),
        "Replace value with <AWS_SECRET_REDACTED>.",
    ),
    Pattern(
        "github_token",
        re.compile(r"\b(ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{36,}\b"),
        "Replace with <GITHUB_TOKEN_REDACTED>.",
    ),
    Pattern(
        "openai_key",
        re.compile(r"\bsk-[A-Za-z0-9_\-]{20,}\b"),
        "Replace with <OPENAI_KEY_REDACTED>.",
    ),
    Pattern(
        "anthropic_key",
        re.compile(r"\bsk-ant-[A-Za-z0-9_\-]{20,}\b"),
        "Replace with <ANTHROPIC_KEY_REDACTED>.",
    ),
    Pattern(
        "slack_token",
        re.compile(r"\bxox[abprs]-[A-Za-z0-9-]{10,}\b"),
        "Replace with <SLACK_TOKEN_REDACTED>.",
    ),
    Pattern(
        "google_api_key",
        re.compile(r"\bAIza[0-9A-Za-z_\-]{35}\b"),
        "Replace with <GOOGLE_API_KEY_REDACTED>.",
    ),
    Pattern(
        "stripe_key",
        re.compile(r"\b(sk|pk|rk)_(live|test)_[A-Za-z0-9]{16,}\b"),
        "Replace with <STRIPE_KEY_REDACTED>.",
    ),
    Pattern(
        "private_key_block",
        re.compile(r"-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP )?PRIVATE KEY-----"),
        "Remove the entire private-key block. Reference its filesystem path instead.",
    ),
    Pattern(
        "jwt",
        re.compile(r"\beyJ[A-Za-z0-9_\-]{10,}\.[A-Za-z0-9_\-]{10,}\.[A-Za-z0-9_\-]{10,}\b"),
        "Replace with <JWT_REDACTED>.",
    ),
    Pattern(
        "env_secret_assignment",
        re.compile(
            r"(?i)\b(password|passwd|pwd|secret|token|api[_-]?key|access[_-]?key|client[_-]?secret|db[_-]?url|database[_-]?url)\b\s*[=:]\s*['\"]?[^\s'\"<>]{6,}['\"]?"
        ),
        "Replace the value with <REDACTED>.",
        "high",
    ),
    Pattern(
        "db_connection_string",
        re.compile(
            r"\b(postgres|postgresql|mysql|mongodb(?:\+srv)?|redis|amqp)://[^\s'\"<>]+:[^\s'\"<>@]+@[^\s'\"<>]+"
        ),
        "Strip the user:password portion of the connection string.",
    ),
    Pattern(
        "bearer_token",
        re.compile(r"(?i)\bauthorization\s*:\s*bearer\s+[A-Za-z0-9_\-\.]{20,}"),
        "Replace the token value with <BEARER_REDACTED>.",
    ),
    Pattern(
        "email_address",
        re.compile(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b"),
        "Redact if this is a third party not on the project; keep your own / well-known team addresses.",
        "medium",
    ),
    Pattern(
        "phone_number",
        re.compile(
            r"(?<!\d)(?:\+?\d{1,3}[\s.-]?)?(?:\(\d{2,4}\)|\d{2,4})[\s.-]?\d{3,4}[\s.-]?\d{3,4}(?!\d)"
        ),
        "Redact if PII; this regex has false positives on long version strings.",
        "low",
    ),
    Pattern(
        "url_with_token",
        re.compile(r"https?://[^\s'\"<>]*(?:[?&](?:token|access_token|api_key|key)=)[^\s'\"<>&]+"),
        "Strip the token query parameter from the URL.",
    ),
    Pattern(
        "private_cidr",
        re.compile(
            r"(?<![\d.])(?:10\.\d{1,3}\.\d{1,3}\.\d{1,3}"
            r"|192\.168\.\d{1,3}\.\d{1,3}"
            r"|172\.(?:1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3})(?:/\d{1,2})?(?![\d.])"
        ),
        "Redact internal IP addresses / CIDR ranges; reference the host by role instead.",
        "low",
    ),
]


@dataclass
class Finding:
    line_number: int
    pattern_name: str
    severity: str
    match: str
    suggestion: str
    line_text: str


@dataclass
class Report:
    findings: list[Finding] = field(default_factory=list)

    def by_severity(self) -> dict[str, int]:
        counts: dict[str, int] = {"high": 0, "medium": 0, "low": 0}
        for f in self.findings:
            counts[f.severity] = counts.get(f.severity, 0) + 1
        return counts


def scan_text(text: str) -> Report:
    report = Report()
    for line_number, raw_line in enumerate(text.splitlines(), start=1):
        if WHITELIST_MARKER in raw_line:
            continue
        for pattern in PATTERNS:
            for m in pattern.regex.finditer(raw_line):
                preview = m.group(0)
                if len(preview) > 80:
                    preview = preview[:77] + "..."
                report.findings.append(
                    Finding(
                        line_number=line_number,
                        pattern_name=pattern.name,
                        severity=pattern.severity,
                        match=preview,
                        suggestion=pattern.suggestion,
                        line_text=raw_line.strip()[:120],
                    )
                )
    return report


def scan_file(path: Path) -> Report:
    try:
        text = path.read_text(encoding="utf-8")
    except OSError as exc:
        print(f"Error reading {path}: {exc}", file=sys.stderr)
        sys.exit(2)
    return scan_text(text)


def _format_human(report: Report, mode: str, path: Path) -> str:
    if not report.findings:
        return f"OK: no findings in {path}."
    lines = [f"Found {len(report.findings)} potential secret/PII match(es) in {path}:"]
    lines.append("")
    for f in report.findings:
        lines.append(f"  L{f.line_number} [{f.severity}] {f.pattern_name}: {f.match}")
        lines.append(f"    line: {f.line_text}")
        lines.append(f"    fix : {f.suggestion}")
        lines.append("")
    counts = report.by_severity()
    lines.append(f"Severity counts: high={counts['high']} medium={counts['medium']} low={counts['low']}")
    if mode == "strict":
        lines.append("Mode: STRICT — save is blocked until findings are resolved.")
    else:
        lines.append("Mode: WARN — save proceeds; review findings before sharing the handoff.")
    lines.append("Tip: append `<!-- handoff:allow secret -->` to a line to whitelist it.")
    return "\n".join(lines)


def _report_json(report, mode: str, file_label: str) -> str:
    return json.dumps(
        {
            "file": file_label,
            "mode": mode,
            "findings": [
                {
                    "line": f.line_number,
                    "pattern": f.pattern_name,
                    "severity": f.severity,
                    "match": f.match,
                    "suggestion": f.suggestion,
                }
                for f in report.findings
            ],
            "counts": report.by_severity(),
        },
        indent=2,
    )


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Scan a handoff draft for secrets and PII.")
    parser.add_argument("file", nargs="?", help="Path to the handoff markdown file.")
    parser.add_argument(
        "--mode",
        choices=["strict", "warn", "off"],
        default="strict",
        help="strict: exit 1 on findings; warn: exit 0; off: skip scan.",
    )
    parser.add_argument("--json", action="store_true", help="Emit JSON instead of human output.")
    parser.add_argument(
        "--sample",
        action="store_true",
        help="Run on a built-in fixture with planted secrets and exit.",
    )
    args = parser.parse_args(argv)

    if args.sample:
        fixture = (
            "# Sample handoff\n"
            "API key: AKIAIOSFODNN7EXAMPLE\n"
            "Token: ghp_aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa\n"
            "PASSWORD=hunter2supersecret\n"
            "Contact: jane.doe@example.com\n"
            "URL: https://api.example.com/v1/data?token=abcdef1234567890\n"
            "Allowed: AKIAIOSFODNN7EXAMPLE <!-- handoff:allow secret -->\n"
        )
        report = scan_text(fixture)
        if args.json:
            print(_report_json(report, "strict", "<sample>"))
        else:
            print(_format_human(report, "strict", Path("<sample>")))
        return 1 if report.findings else 0

    if args.mode == "off":
        print("Redaction linter is off (--mode off).")
        return 0

    if not args.file:
        parser.error("file is required unless --sample or --mode off.")

    path = Path(args.file)
    if not path.exists():
        print(f"File not found: {path}", file=sys.stderr)
        return 2

    report = scan_file(path)

    if args.json:
        print(_report_json(report, args.mode, str(path)))
    else:
        print(_format_human(report, args.mode, path))

    if not report.findings:
        return 0
    if args.mode == "strict":
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/setup.py (inlined — save as setup.py to run)

```python
#!/usr/bin/env python3
"""First-run setup for the handoff skill.

Walks the user through 5 core questions (and 2 optional) to write a config
that the rest of the skill reads. Idempotent: re-running with --reconfigure
pre-fills with current values.

No defaults are pre-selected for Q1 (save location) — the user makes an
explicit choice on first run.

Stdlib-only.
"""


import argparse
import datetime as dt
import json
import os
import sys
from pathlib import Path
from typing import Any

# Import sibling helper without polluting sys.path long-term.
sys.path.insert(0, str(Path(__file__).resolve().parent))
import config_loader  # noqa: E402

SAVE_LOCATION_OPTIONS = [
    ("temp", "OS temp dir (mktemp -t handoff-XXXXXX.md) — ephemeral"),
    ("home_visible", "Home folder ~/handoffs/"),
    ("home_hidden", "Hidden home folder ~/.handoff/"),
    ("project", "Per-project .handoff/ (auto-gitignored)"),
    ("custom", "Custom path"),
]

RETENTION_OPTIONS = [
    (7, "7 days (recommended for temp dir)"),
    (30, "30 days"),
    (0, "Forever (never delete)"),
    (-1, "Manual (never touch existing files)"),
]

REDACTION_OPTIONS = [
    ("strict", "Strict — block save until findings are resolved"),
    ("warn", "Warn — flag findings inline, save anyway"),
    ("off", "Off — skip the linter (not recommended)"),
]

GIT_CONTEXT_OPTIONS = [
    (True, "Yes — auto-include branch, last commit, dirty-file count"),
    (False, "No — pure prose handoff"),
]

SCOPE_OPTIONS = [
    ("all", "All repo skills (recommended)"),
    ("current_domain", "Current domain only"),
    ("off", "Off — no recommendations"),
]

FILENAME_OPTIONS = [
    ("date_slug", "YYYY-MM-DD-slug.md (sorts chronologically)"),
    ("timestamp", "handoff-YYYYMMDD-HHMMSS.md"),
    ("mktemp", "handoff-XXXXXX.md (mktemp-style random)"),
]


def _prompt_choice(question: str, options: list[tuple[Any, str]], current: Any = None) -> Any:
    print()
    print(question)
    for i, (value, label) in enumerate(options, start=1):
        marker = " (current)" if current is not None and value == current else ""
        print(f"  {i}. {label}{marker}")
    while True:
        prompt = "Enter number"
        if current is not None:
            prompt += " (press Enter to keep current)"
        prompt += ": "
        try:
            raw = input(prompt).strip()
        except EOFError:
            print("\nAborted.", file=sys.stderr)
            sys.exit(2)
        except KeyboardInterrupt:
            print("\nAborted.", file=sys.stderr)
            sys.exit(2)
        if raw == "" and current is not None:
            return current
        if raw.isdigit():
            idx = int(raw)
            if 1 <= idx <= len(options):
                return options[idx - 1][0]
        print(f"  Please enter a number between 1 and {len(options)}.")


def _prompt_text(question: str, current: str | None = None, allow_empty: bool = False) -> str:
    while True:
        suffix = f" [{current}]" if current else ""
        try:
            raw = input(f"{question}{suffix}: ").strip()
        except (EOFError, KeyboardInterrupt):
            print("\nAborted.", file=sys.stderr)
            sys.exit(2)
        if raw == "" and current is not None:
            return current
        if raw == "" and allow_empty:
            return ""
        if raw:
            return raw
        print("  Please enter a value.")


def _resolve_custom_path(raw: str) -> Path:
    path = Path(raw).expanduser().resolve()
    return path


def _validate_writable_dir(path: Path) -> bool:
    try:
        path.mkdir(parents=True, exist_ok=True)
    except OSError as exc:
        print(f"  Cannot create {path}: {exc}", file=sys.stderr)
        return False
    if not os.access(path, os.W_OK):
        print(f"  Path {path} is not writable.", file=sys.stderr)
        return False
    return True


def _maybe_append_gitignore(project_root: Path) -> None:
    gitignore = project_root / ".gitignore"
    line = ".handoff/"
    try:
        existing = gitignore.read_text(encoding="utf-8") if gitignore.exists() else ""
    except OSError:
        existing = ""
    if line in existing.splitlines():
        return
    try:
        answer = input(f"  Append '{line}' to {gitignore}? (Y/n): ").strip().lower()
    except (EOFError, KeyboardInterrupt):
        return
    if answer in ("", "y", "yes"):
        try:
            with gitignore.open("a", encoding="utf-8") as f:
                if existing and not existing.endswith("\n"):
                    f.write("\n")
                f.write(f"{line}\n")
            print(f"  Added '{line}' to {gitignore}.")
        except OSError as exc:
            print(f"  Could not write {gitignore}: {exc}", file=sys.stderr)


def run_setup(scope: str = "global", reconfigure: bool = False) -> int:
    print("=" * 60)
    print("Handoff skill — first-run setup")
    print("=" * 60)
    print()
    print("This walks you through 5 questions (~30 seconds). You can")
    print("rerun at any time with: /cs-handoff-setup")
    print()

    current = config_loader.load_config() if reconfigure else dict(config_loader.DEFAULTS)

    # Q1 — save location (no pre-selected default)
    save_mode = _prompt_choice(
        "Q1. Where should handoff documents be saved?",
        SAVE_LOCATION_OPTIONS,
        current=current.get("save_location", {}).get("mode") if reconfigure else None,
    )
    save_path: str | None = None
    if save_mode == "custom":
        while True:
            raw = _prompt_text(
                "  Enter custom path",
                current=current.get("save_location", {}).get("path") if reconfigure else None,
            )
            resolved = _resolve_custom_path(raw)
            if _validate_writable_dir(resolved):
                save_path = str(resolved)
                break
    elif save_mode == "project":
        save_path = str((Path.cwd() / ".handoff").resolve())
        if _validate_writable_dir(Path(save_path)):
            _maybe_append_gitignore(Path.cwd())
    elif save_mode == "home_visible":
        save_path = str((Path.home() / "handoffs").resolve())
        _validate_writable_dir(Path(save_path))
    elif save_mode == "home_hidden":
        save_path = str((Path.home() / ".handoff").resolve())
        _validate_writable_dir(Path(save_path))

    # Q2 — retention
    retention_days = _prompt_choice(
        "Q2. How long should old handoff files stick around?",
        RETENTION_OPTIONS,
        current=current.get("retention_days") if reconfigure else None,
    )

    # Q3 — redaction strictness
    redaction = _prompt_choice(
        "Q3. If the redaction linter finds secrets, what should happen?",
        REDACTION_OPTIONS,
        current=current.get("redaction") if reconfigure else None,
    )

    # Q4 — git context
    include_git = _prompt_choice(
        "Q4. Auto-include branch + last commit + dirty-file count?",
        GIT_CONTEXT_OPTIONS,
        current=current.get("include_git_context") if reconfigure else None,
    )

    # Q5 — recommender scope
    rec_scope = _prompt_choice(
        "Q5. Which skills should the recommender scan?",
        SCOPE_OPTIONS,
        current=current.get("skill_recommendation_scope") if reconfigure else None,
    )

    # Q6 — filename style (only if not temp)
    if save_mode == "temp":
        filename_style = "mktemp"
    else:
        filename_style = _prompt_choice(
            "Q6. Filename style for saved handoffs?",
            FILENAME_OPTIONS,
            current=current.get("filename_style") if reconfigure else None,
        )

    config = {
        "version": 1,
        "save_location": {"mode": save_mode, "path": save_path},
        "retention_days": retention_days,
        "redaction": redaction,
        "include_git_context": include_git,
        "skill_recommendation_scope": rec_scope,
        "filename_style": filename_style,
        "setup_completed_at": dt.datetime.now(dt.timezone.utc).replace(tzinfo=None).replace(microsecond=0).isoformat() + "Z",
    }

    if scope == "project":
        path = config_loader.write_project_config(config)
    else:
        path = config_loader.write_global_config(config)

    print()
    print("=" * 60)
    print(f"Config saved to {path}")
    print("Rerun with: /cs-handoff-setup")
    print("=" * 60)
    return 0


def decline_setup() -> int:
    config_loader.mark_setup_declined()
    print(
        "Setup skipped. Using defaults (OS temp dir, 7-day retention, strict redaction).\n"
        "Rerun at any time with: /cs-handoff-setup"
    )
    return 0


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="First-run setup for the handoff skill.",
        epilog="Prompt-once-then-default model. Q1 has no pre-selected option.",
    )
    parser.add_argument(
        "--reconfigure",
        action="store_true",
        help="Walk questions again with current values pre-filled.",
    )
    parser.add_argument(
        "--project",
        action="store_true",
        help="Write a project-local override at .handoff/config.json instead of the global config.",
    )
    parser.add_argument(
        "--decline",
        action="store_true",
        help="Mark setup as declined; use built-in defaults and never prompt again.",
    )
    parser.add_argument(
        "--sample",
        action="store_true",
        help="Print a sample config and exit (no prompts).",
    )
    args = parser.parse_args(argv)

    if args.sample:
        print(json.dumps(config_loader.DEFAULTS, indent=2, sort_keys=True))
        return 0

    if args.decline:
        return decline_setup()

    scope = "project" if args.project else "global"
    return run_setup(scope=scope, reconfigure=args.reconfigure)


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/skill_recommender.py (inlined — save as skill_recommender.py to run)

```python
#!/usr/bin/env python3
"""Skill recommender for the handoff doc.

Scans repo SKILL.md files, scores each against the user's goal text, and
returns the top 3-5 matches with a one-line *why*. Hard cap at 5 — Matt's
discipline: do not list 20 skills.

Stdlib-only.
"""


import argparse
import json
import re
import sys
from dataclasses import dataclass
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import config_loader  # noqa: E402

# Domains the recommender knows about, ordered by typical relevance.
DOMAIN_DIRS = [
    "productivity",
    "engineering",
    "engineering-team",
    "marketing-skill",
    "marketing",
    "research",
    "product-team",
    "project-management",
    "c-level-advisor",
    "ra-qm-team",
    "business-growth",
    "business-operations",
    "commercial",
    "finance",
]

MAX_RESULTS = 5
MIN_SCORE = 1


@dataclass
class SkillCard:
    slug: str
    domain: str
    title: str
    description: str
    path: Path


def _find_repo_root(start: Path) -> Path:
    """Walk parents and return the OUTERMOST dir containing CLAUDE.md.

    Plugin folders also carry .claude-plugin/, so we cannot stop at the
    first match — that would pin the recommender to a single plugin.
    """
    cur = start.resolve()
    outermost: Path | None = None
    for parent in [cur, *cur.parents]:
        if (parent / "CLAUDE.md").exists():
            outermost = parent
    if outermost is not None:
        return outermost
    for parent in [cur, *cur.parents]:
        if (parent / ".claude-plugin").exists():
            return parent
    return start


def _parse_frontmatter(text: str) -> dict[str, str]:
    if not text.startswith("---"):
        return {}
    end = text.find("\n---", 3)
    if end == -1:
        return {}
    block = text[3:end].strip()
    out: dict[str, str] = {}
    key: str | None = None
    buf: list[str] = []
    for raw in block.splitlines():
        if not raw.strip():
            continue
        m = re.match(r"^([A-Za-z0-9_\-]+)\s*:\s*(.*)$", raw)
        if m and not raw.startswith(" ") and not raw.startswith("\t"):
            if key is not None:
                out[key] = " ".join(buf).strip().strip('"').strip("'")
            key = m.group(1)
            buf = [m.group(2)]
        elif key is not None:
            buf.append(raw.strip().strip('"').strip("'"))
    if key is not None:
        out[key] = " ".join(buf).strip().strip('"').strip("'")
    return out


def _collect_skills(repo_root: Path, scope: str, current_domain: str | None) -> list[SkillCard]:
    cards: list[SkillCard] = []
    if scope == "off":
        return cards
    domains = DOMAIN_DIRS
    if scope == "current_domain" and current_domain:
        domains = [current_domain]
    for d in domains:
        domain_root = repo_root / d
        if not domain_root.is_dir():
            continue
        for skill_md in domain_root.rglob("SKILL.md"):
            if any(p.name in {"node_modules", ".git", "documentation"} for p in skill_md.parents):
                continue
            try:
                text = skill_md.read_text(encoding="utf-8", errors="ignore")
            except OSError:
                continue
            fm = _parse_frontmatter(text)
            slug = fm.get("name") or skill_md.parent.name
            description = fm.get("description") or ""
            title = slug.replace("-", " ").title()
            cards.append(
                SkillCard(
                    slug=slug,
                    domain=d,
                    title=title,
                    description=description,
                    path=skill_md,
                )
            )
    return cards


def _tokenize(text: str) -> list[str]:
    return [t.lower() for t in re.findall(r"[A-Za-z][A-Za-z0-9_-]{2,}", text)]


_STOPWORDS = {
    "the", "and", "for", "with", "from", "into", "that", "this", "next",
    "session", "skill", "skills", "agent", "user", "should", "would",
    "using", "use", "uses", "used", "make", "made", "have", "has",
    "into", "your", "their", "them", "they", "where", "what", "when",
    "who", "how", "why", "than", "then", "also", "more", "less",
}


def _score(card: SkillCard, goal_tokens: list[str], goal_set: set[str]) -> int:
    if not goal_tokens:
        return 0
    haystack = f"{card.slug} {card.title} {card.description}".lower()
    score = 0
    for tok in goal_set:
        if tok in _STOPWORDS:
            continue
        if len(tok) < 3:
            continue
        occurrences = haystack.count(tok)
        score += occurrences
        if tok in card.slug.lower():
            score += 3
    return score


def _short_description(description: str, limit: int = 140) -> str:
    description = re.sub(r"\s+", " ", description).strip()
    if len(description) <= limit:
        return description
    cut = description[:limit]
    last_space = cut.rfind(" ")
    if last_space > 80:
        cut = cut[:last_space]
    return cut.rstrip() + "..."


def recommend(goal: str, repo_root: Path, scope: str, current_domain: str | None) -> list[dict]:
    cards = _collect_skills(repo_root, scope=scope, current_domain=current_domain)
    goal_tokens = _tokenize(goal)
    goal_set = set(goal_tokens)
    scored: list[tuple[int, SkillCard]] = []
    for c in cards:
        s = _score(c, goal_tokens, goal_set)
        if s >= MIN_SCORE:
            scored.append((s, c))
    scored.sort(key=lambda x: (-x[0], x[1].slug))
    top = scored[:MAX_RESULTS]
    out = []
    for score, card in top:
        out.append(
            {
                "slug": card.slug,
                "domain": card.domain,
                "score": score,
                "why": _short_description(card.description),
                "path": str(card.path.relative_to(repo_root)),
            }
        )
    return out


def _format_markdown(results: list[dict], goal: str) -> str:
    if not results:
        return (
            "_<!-- No matching skills found for this goal. Pick 3-5 manually. -->_"
        )
    lines = [f"_Recommendations for goal: {goal!r} (top {len(results)} of max {MAX_RESULTS})_", ""]
    for r in results:
        lines.append(f"- **{r['slug']}** ({r['domain']}) — {r['why']}")
    return "\n".join(lines)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Recommend 3-5 skills for the next session.")
    parser.add_argument("--goal", default="", help="Goal text to match against.")
    parser.add_argument(
        "--repo-root",
        default="",
        help="Repo root (defaults to autodetect from CWD).",
    )
    parser.add_argument(
        "--scope",
        choices=["all", "current_domain", "off"],
        default=None,
        help="Override config scope.",
    )
    parser.add_argument(
        "--current-domain",
        default=None,
        help="Used when --scope current_domain (e.g. 'productivity').",
    )
    parser.add_argument("--json", action="store_true", help="Emit JSON.")
    parser.add_argument("--sample", action="store_true", help="Run on a fixed goal and exit.")
    args = parser.parse_args(argv)

    if args.sample:
        repo_root = _find_repo_root(Path(__file__).resolve())
        results = recommend(
            goal="implement redaction linter for handoff documents",
            repo_root=repo_root,
            scope="all",
            current_domain=None,
        )
        if args.json:
            print(json.dumps(results, indent=2))
        else:
            print(_format_markdown(results, "implement redaction linter for handoff documents"))
        return 0

    config = config_loader.load_config()
    scope = args.scope or config.get("skill_recommendation_scope", "all")

    repo_root = Path(args.repo_root).resolve() if args.repo_root else _find_repo_root(Path.cwd())
    results = recommend(
        goal=args.goal,
        repo_root=repo_root,
        scope=scope,
        current_domain=args.current_domain,
    )
    if args.json:
        print(json.dumps(results, indent=2))
    else:
        print(_format_markdown(results, args.goal or "(no goal)"))
    return 0


if __name__ == "__main__":
    sys.exit(main())
```

## references/companion_tooling.md (inlined — merged from handoff)

# Companion Tooling

Handoff-generation tools + cs-* wrapper layered on top of Matt's handoff skill.

## Validation Tools (stdlib Python)

| Tool | Purpose | Run when |
|---|---|---|
| `scripts/handoff_template_generator.py` | Generate a markdown scaffold tailored to next-session focus. Supports `--mktemp` for the path pattern Matt named | Starting a handoff document |
| `scripts/artifact_deduplicator.py` | Detect PRD/ADR/issue/commit content that should be replaced with a reference instead of inlined | Pre-flight check on a handoff draft |
| `scripts/skill_recommender.py` | Match handoff content to skills in this repo, ranked by signal strength | Producing the "Skills to use" section |

All three:
- Stdlib-only
- Run with embedded sample if no input provided
- Output text or JSON (`--output json`)

## The `mktemp` Path Pattern (Matt's Convention)

Matt's SKILL.md specifies:

> "Save it to a path produced by `mktemp -t handoff-XXXXXX.md` (read the file before you write to it)."

`handoff_template_generator.py --mktemp` honors this — uses `tempfile.mkstemp(prefix="handoff-", suffix=".md")` under the hood, returns the path so the caller can read-verify before writing the final content.

## cs-handoff-author Persona Agent

Lives at `../agents/cs-handoff-author.md`. Voice: continuity-focused, no-duplication-tolerated. The persona's hard rule: **if you find yourself typing content from a PRD/plan/ADR/issue, stop and replace with a reference**.

## `/cs-handoff` Slash Command

Lives at `../commands/cs-handoff.md`. Single-trigger handoff with argument hint per Matt's convention: `/cs-handoff <what-next-session-is-for>`.

## Why Wrap Matt's Original

Matt's handoff skill is intentionally minimal (1 paragraph). The wrapper adds:

1. **Tailored templates** — different next-session focuses (deploy/review/debug/design/test) emphasize different sections
2. **Dedup enforcement** — Matt's "do not duplicate" rule, programmatically checked
3. **Skill recommendation** — Matt says "suggest skills to be used" — the recommender automates this from handoff content

## Attribution

Original: [matt-pocock/skills/skills/productivity/handoff](https://github.com/mattpocock/skills/tree/main/skills/productivity/handoff) (MIT).

---

**Source authorities (non-exhaustive):**

- **Matt Pocock — handoff** (https://github.com/mattpocock/skills/, MIT) — the upstream source + mktemp convention + no-duplication rule
- **Anthropic — Multi-agent + session continuity patterns** (https://docs.claude.com/en/docs/agents) — handoff documentation patterns
- **Karpathy, A. — LLM Wiki pattern** (public commentary) — persistent context across sessions
- **Pinker, S. — "Sense of Style"** (2014) — write for the reader who lacks your context
- **Engineering team patterns — Runbook + Playbook discipline** — capturing context for the next on-call engineer
- **DRY principle (Hunt & Thomas, "The Pragmatic Programmer", 1999)** — Don't Repeat Yourself; references > copies
- **GitHub PR description conventions** — what context belongs in handoff vs PR vs ADR

## references/deduplication_discipline.md (inlined)

## references/next_session_skill_matching.md (inlined — merged from handoff)

# Skill Matching for the Next Session

This reference answers exactly one decision: **which skills should the handoff recommend for the next session, based on what's in the handoff content?**

Pair with `scripts/skill_recommender.py` for automated pattern-match recommendations.

## Matt Pocock's Implicit Rule

> "Suggest the skills to be used, if any, by the next session."
>
> — Matt Pocock, handoff SKILL.md

"If any" — Matt's hedge acknowledges that not every session needs a specific skill. But when one applies, naming it explicitly saves the next agent guesswork.

## Signal-to-Skill Mapping

The recommender matches handoff content keywords to skills. Full mapping:

| Handoff signal | Recommended skill | Why |
|---|---|---|
| "write a skill", "new skill", "author" | `write-a-skill` | Matt's skill-author workflow + 6-item checklist |
| "less tokens", "be brief", "caveman", "compress" | `caveman` | Token-compressed responses |
| "grill", "stress-test", "interrogate", "decision tree" | `grill-me` | Plan interrogation |
| "TDD", "unit test", "test driven" | `tdd-guide` | Test-first discipline |
| "RICE", "prioritize", "feature score" | `rice-prioritizer` | Feature prioritization formula |
| "user story", "INVEST" | `user-story-writer` | INVEST + Gherkin acceptance criteria |
| "karpathy", "complexity", "refactor", "code quality" | `karpathy-coder` | complexity_checker + assumption_linter + diff_surgeon |
| "ship gate", "pre-flight", "production ready" | `ship-gate` | 89-check pre-production audit |
| "ISO", "GDPR", "HIPAA", "MDR", "FDA", "compliance" | `compliance-os` | 12 regulatory frameworks |
| "SLO", "error budget", "burn rate" | `slo-architect` | Google SRE Workbook discipline |
| "feature flag", "kill switch", "canary" | `feature-flags-architect` | Flag debt + rollout patterns |
| "incident", "postmortem", "outage" | `incident-response` | Incident templates + analysis |
| "AI security", "prompt inject", "OWASP" | `ai-security`, `threat-detection` | AI threat work |
| "research", "citation", "deep research" | `autoresearch-agent` | Citation-backed research |
| "handoff", "next session", "continue" | `handoff` | Continuity for the next-next session |

## Why Pattern-Match (Not LLM)

The recommender uses deterministic regex matching, not LLM inference. Reasons:

1. **Speed** — runs in milliseconds, not seconds
2. **Determinism** — same input always produces same recommendation
3. **Auditability** — recommendation logic is grep-able
4. **No API dependency** — stdlib-only; works offline
5. **Sufficient accuracy** — 14 skill signals cover most engineering handoffs; rare cases get manual review

When pattern matching misses, the handoff author adds skills manually.

## Ranking Logic

Skills are ranked by total match count across patterns. Logic:

```
1. For each (pattern, skill, rationale) in SKILL_SIGNALS:
2.   matches = pattern.findall(handoff_text)
3.   skill_hits[skill] += len(matches)
4. Sort skills by skill_hits descending
5. Output top N (default: all matches)
```

A skill with 5 hits ranks above one with 2. This isn't perfect — a single high-signal keyword can matter more than 5 weak ones — but it works for handoff-style text where signal density correlates with relevance.

## When Recommender Is Wrong

The recommender's failure modes:

1. **Over-recommendation:** matches on tangential mentions. Fix: re-read recommendations + drop irrelevant ones.
2. **Under-recommendation:** skill is needed but no keywords trigger it. Fix: add skill manually + add the missing pattern to `SKILL_SIGNALS` for future runs.
3. **Same-keyword multiple skills:** "security" could mean ai-security OR cloud-security OR threat-detection. Recommender shows all; user picks.

## Adding New Skills to the Recommender

When a new skill is added to the repo:

1. Identify 2-3 keywords that signal the skill is relevant
2. Add to `SKILL_SIGNALS` in `skill_recommender.py`:
   ```python
   (re.compile(r"\b(keyword1|keyword2)\b", re.IGNORECASE),
    "new-skill-name",
    "Rationale why this skill matters when keyword detected."),
   ```
3. Run the recommender against a known-good handoff to verify expected matches

## The "Skills Section" Pattern in the Handoff

Output format the recommender produces (matches the handoff template):

```markdown
## Skills to use (next session)

- `karpathy-coder` (3 matches: complexity, refactor, karpathy) — code-quality validation before PR
- `write-a-skill` (2 matches: skill, author) — SKILL.md validation against 6-item checklist
- `caveman` (1 match: brief) — token-compressed responses
```

Each line: skill name, match count + keywords, rationale.

## Anti-Patterns

1. **Recommending every skill in the repo** — defeats the purpose; recommend 1-5 skills max
2. **Recommending without rationale** — "use karpathy-coder" without why is unhelpful
3. **Pattern-matching loosely** — single-letter keywords match too much; minimum 4-character patterns
4. **Forgetting to add new skills to recommender** — recommender goes stale fast; update with each new skill

## When This Reference Doesn't Help

- **Cross-domain handoffs** — handoff from engineering to marketing has different skill set; recommender may miss
- **Brand-new skills not yet in registry** — manual recommendation required until added to `SKILL_SIGNALS`
- **Skills outside this repo** — recommender knows only this repo's skill names

---

**Source authorities (non-exhaustive):**

- **Matt Pocock — handoff** (https://github.com/mattpocock/skills/, MIT) — the "suggest skills" rule
- **Anthropic — Skill description format** (https://docs.claude.com/en/docs/agents/skills) — descriptions as routing signals (same logic, different domain)
- **Information Retrieval — TF-IDF + BM25 ranking** — frequency-based relevance scoring
- **Recommender systems patterns (Netflix, Amazon)** — collaborative + content-based filtering simplified to keyword match
- **Skill registries in agent frameworks (LangChain, AutoGen, Claude Code)** — patterns for skill discovery
- **Karpathy, A. — LLM Wiki pattern** — vault → session → skill routing
- **Hyrum's Law** — once a skill is recommended via specific keywords, downstream depends on those mappings; keep them stable

## scripts/artifact_deduplicator.py (inlined — save as artifact_deduplicator.py to run)

```python
#!/usr/bin/env python3
"""artifact_deduplicator.py — Detect content in a handoff draft that should be referenced not duplicated.

Stdlib-only. Scans a handoff markdown draft for content patterns that look like
duplicated artifact content (PRD-style, plan-style, ADR-style, commit-message-style,
issue-style). Reports candidates for replacement with path/URL references.

Detection signals:
  - PRD/plan headers ("Problem statement", "Solution", "Success metrics", "Out of scope")
  - ADR template fields ("Decision", "Consequences", "Status: Accepted")
  - Commit-message style (Conventional Commit prefix + multi-line body)
  - Issue-style fields ("Steps to reproduce", "Expected behavior", "Actual behavior")
  - Long code blocks (>20 lines) that look like checked-in code

For each detection: report location + suggested replacement ("Replace with link to PRD-path.md").

NO LLM CALLS. Pure pattern matching.

Usage:
    python artifact_deduplicator.py                              # uses embedded sample
    python artifact_deduplicator.py path/to/handoff-draft.md
    python artifact_deduplicator.py handoff.md --output json
"""

import argparse
import json
import re
import sys
from typing import Any, Dict, List, Optional


PRD_HEADERS = ["problem statement", "solution", "success metrics", "out of scope", "user stories", "acceptance criteria"]
ADR_FIELDS = ["status:", "decision:", "consequences:", "context:", "alternatives considered"]
ISSUE_FIELDS = ["steps to reproduce", "expected behavior", "actual behavior", "environment:", "labels:"]
COMMIT_PREFIXES = ["feat:", "fix:", "docs:", "chore:", "refactor:", "test:", "ci:", "build:", "perf:"]


def _make_finding(line_no: int, kind: str, trigger: str, context: str, suggestion: str) -> Dict[str, Any]:
    return {
        "line": line_no,
        "kind": kind,
        "trigger": trigger,
        "context": context[:120],
        "suggestion": suggestion,
    }


_PRD_SUGGESTION = "Replace this section with a link to the canonical PRD file (e.g., `[Full PRD](path/to/prd.md)`)."
_ADR_SUGGESTION = "Replace with a link to the ADR file (e.g., `[ADR-NNNN](docs/adr/NNNN.md)`)."
_ISSUE_SUGGESTION = "Replace with issue reference (e.g., `#NNN` or full URL)."
_COMMIT_SUGGESTION = "Replace with commit SHA + URL (e.g., `[abc1234](https://github.com/.../commit/abc1234)`)."


def _match_header_in_line(line: str, line_no: int, header: str, kind: str, suggestion: str) -> Optional[Dict[str, Any]]:
    if header in line.lower() and ("#" in line or ":" in line):
        return _make_finding(line_no, kind, header, line.strip(), suggestion)
    return None


def _match_field_in_line(line: str, line_no: int, field: str, kind: str, suggestion: str) -> Optional[Dict[str, Any]]:
    if field in line.lower():
        return _make_finding(line_no, kind, field, line.strip(), suggestion)
    return None


def find_prd_content(text: str) -> List[Dict[str, Any]]:
    findings: List[Dict[str, Any]] = []
    for line_no, line in enumerate(text.splitlines(), start=1):
        for header in PRD_HEADERS:
            f = _match_header_in_line(line, line_no, header, "prd_content", _PRD_SUGGESTION)
            if f:
                findings.append(f)
                break
    return findings


def find_adr_content(text: str) -> List[Dict[str, Any]]:
    findings: List[Dict[str, Any]] = []
    for line_no, line in enumerate(text.splitlines(), start=1):
        for field in ADR_FIELDS:
            f = _match_field_in_line(line, line_no, field, "adr_content", _ADR_SUGGESTION)
            if f:
                findings.append(f)
                break
    return findings


def find_issue_content(text: str) -> List[Dict[str, Any]]:
    findings: List[Dict[str, Any]] = []
    for line_no, line in enumerate(text.splitlines(), start=1):
        for field in ISSUE_FIELDS:
            f = _match_field_in_line(line, line_no, field, "issue_content", _ISSUE_SUGGESTION)
            if f:
                findings.append(f)
                break
    return findings


def find_commit_style(text: str) -> List[Dict[str, Any]]:
    findings: List[Dict[str, Any]] = []
    for line_no, line in enumerate(text.splitlines(), start=1):
        stripped = line.strip().lower()
        for prefix in COMMIT_PREFIXES:
            if stripped.startswith(prefix):
                findings.append(_make_finding(line_no, "commit_style", prefix, line.strip(), _COMMIT_SUGGESTION))
                break
    return findings


_LONG_CODE_SUGGESTION = (
    "Long code blocks usually duplicate checked-in code. Replace with file path + commit SHA "
    "(e.g., `[src/foo.py:42-80](https://github.com/.../blob/SHA/src/foo.py#L42-L80)`)."
)


def _record_long_block(block_start: int, end_line: int, block_lines: int) -> Dict[str, Any]:
    return _make_finding(
        line_no=block_start,
        kind="long_code_block",
        trigger=f"{block_lines} lines",
        context=f"Code block L{block_start}-L{end_line}",
        suggestion=_LONG_CODE_SUGGESTION,
    )


def find_long_code_blocks(text: str, threshold: int = 20) -> List[Dict[str, Any]]:
    findings: List[Dict[str, Any]] = []
    in_block = False
    block_start = 0
    block_lines = 0
    for line_no, line in enumerate(text.splitlines(), start=1):
        is_fence = line.strip().startswith("```")
        if is_fence and in_block:
            if block_lines > threshold:
                findings.append(_record_long_block(block_start, line_no, block_lines))
            in_block = False
            block_lines = 0
        elif is_fence:
            in_block = True
            block_start = line_no
            block_lines = 0
        elif in_block:
            block_lines += 1
    return findings


def analyze(text: str) -> Dict[str, Any]:
    all_findings = (
        find_prd_content(text)
        + find_adr_content(text)
        + find_issue_content(text)
        + find_commit_style(text)
        + find_long_code_blocks(text)
    )
    by_kind: Dict[str, int] = {}
    for f in all_findings:
        by_kind[f["kind"]] = by_kind.get(f["kind"], 0) + 1
    verdict = "CLEAN" if not all_findings else ("WARN" if len(all_findings) <= 3 else "FAIL")
    return {
        "total_findings": len(all_findings),
        "by_kind": by_kind,
        "findings": all_findings,
        "verdict": verdict,
    }


def render_text(r: Dict[str, Any]) -> str:
    lines = []
    lines.append("=" * 72)
    lines.append("HANDOFF ARTIFACT DEDUPLICATOR (per Matt Pocock's no-duplication rule)")
    lines.append("=" * 72)
    lines.append("")
    lines.append(f"Total findings: {r['total_findings']}")
    lines.append(f"By kind: {r['by_kind']}")
    lines.append("")
    lines.append("-" * 72)
    if not r["findings"]:
        lines.append("No duplicated artifact content detected. Good handoff hygiene.")
    else:
        for f in r["findings"]:
            lines.append(f"  L{f['line']:>4d} [{f['kind']:18s}] '{f['trigger']}'")
            lines.append(f"        Context: {f['context']}")
            lines.append(f"        Suggestion: {f['suggestion']}")
            lines.append("")
    lines.append("-" * 72)
    lines.append(f"Verdict: {r['verdict']}")
    return "\n".join(lines)


SAMPLE_HANDOFF_BAD = """# Handoff

## Problem statement
Users complain about slow auth. We need to make it fast.

## Solution
Implement OAuth2 with refresh tokens.

## Status: Accepted

Decision: Use Auth0 over Okta.
Consequences: $200/month cost; faster integration.

## Steps to reproduce the bug
1. Login
2. Wait 10 seconds
3. Re-login

feat: add OAuth2 support
This change adds OAuth2 to the auth middleware.
- Added refresh token handling
- Added expiry check
"""


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Detect duplicated artifact content in a handoff draft.",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog=__doc__,
    )
    parser.add_argument("path", nargs="?", help="Path to handoff markdown (uses embedded sample if omitted)")
    parser.add_argument("--output", choices=("text", "json"), default="text", help="Output format")
    args = parser.parse_args()

    if args.path:
        try:
            with open(args.path, "r", encoding="utf-8") as f:
                text = f.read()
        except (IOError, OSError) as e:
            print(f"error: {e}", file=sys.stderr)
            return 1
    else:
        text = SAMPLE_HANDOFF_BAD

    result = analyze(text)
    if args.output == "json":
        print(json.dumps(result, indent=2))
    else:
        print(render_text(result))
    return 0 if result["verdict"] == "CLEAN" else 1


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/handoff_template_generator.py (inlined — save as handoff_template_generator.py to run)

```python
#!/usr/bin/env python3
"""handoff_template_generator.py — Generate a handoff document scaffold tailored to next-session focus.

Stdlib-only. Outputs a markdown skeleton matching Matt Pocock's handoff structure:
  - Goal of next session
  - State of play
  - Open decisions
  - Skills to use
  - Artifacts (references only — NO duplication of content)

The "next focus" argument tailors which sections get emphasized + which prompts
are included as placeholder hints.

NO LLM CALLS. Stdlib only. Templating + sectional emphasis only.

Usage:
    python handoff_template_generator.py                                   # uses embedded sample
    python handoff_template_generator.py --next-focus "ship PR to dev"
    python handoff_template_generator.py --next-focus "debug auth" --output json
    python handoff_template_generator.py --next-focus "review CI failures" --out /tmp/handoff-XXX.md
"""

import argparse
import json
import os
import sys
import tempfile
from datetime import datetime
from typing import Any, Dict


# Tag focuses to section emphasis
FOCUS_EMPHASIS = [
    ("ship", "deployment_emphasis"),
    ("deploy", "deployment_emphasis"),
    ("pr", "deployment_emphasis"),
    ("review", "review_emphasis"),
    ("audit", "review_emphasis"),
    ("debug", "debug_emphasis"),
    ("fix", "debug_emphasis"),
    ("investigate", "debug_emphasis"),
    ("design", "design_emphasis"),
    ("plan", "design_emphasis"),
    ("scope", "design_emphasis"),
    ("test", "test_emphasis"),
    ("qa", "test_emphasis"),
]


SECTION_PROMPTS = {
    "deployment_emphasis": [
        "What's the exact command to ship? `git push` + `mcp__github__create_pull_request`?",
        "Which checks must be green before merge?",
        "Who needs to approve?",
        "What's the rollback plan if CI catches something?",
    ],
    "review_emphasis": [
        "What's the review checklist for this PR?",
        "Which files are sensitive (security/secrets)?",
        "Where are existing similar patterns?",
        "What past PRs reviewed this code path?",
    ],
    "debug_emphasis": [
        "What's the exact symptom + reproduction steps?",
        "What's been tried already?",
        "Which logs / traces are most informative?",
        "What's the smallest reproducing case?",
    ],
    "design_emphasis": [
        "What's the user-facing outcome the design must achieve?",
        "What's the non-negotiable constraint?",
        "What are the rejected alternatives + why?",
        "What's reversible vs irreversible in this design?",
    ],
    "test_emphasis": [
        "What's the test plan?",
        "Which existing tests cover this?",
        "Where are edge cases hiding?",
        "How is success measured?",
    ],
    "default": [
        "What's the immediate next action?",
        "What's blocking right now?",
        "Where are the relevant files?",
        "What decisions are still open?",
    ],
}


def _detect_emphasis(focus: str) -> str:
    if not focus:
        return "default"
    focus_lower = focus.lower()
    for keyword, emphasis in FOCUS_EMPHASIS:
        if keyword in focus_lower:
            return emphasis
    return "default"


def generate_template(next_focus: str, session_id: str = "") -> str:
    emphasis = _detect_emphasis(next_focus)
    prompts = SECTION_PROMPTS.get(emphasis, SECTION_PROMPTS["default"])
    timestamp = datetime.now().isoformat(timespec="seconds")
    session_label = session_id or "<session_id>"

    lines = []
    lines.append(f"# Handoff — {next_focus or '(general)'}")
    lines.append("")
    lines.append(f"**Generated:** {timestamp}")
    lines.append(f"**From session:** {session_label}")
    lines.append(f"**Next focus:** {next_focus or '(unspecified — fill in)'}")
    lines.append("")
    lines.append("---")
    lines.append("")
    lines.append("## Goal of next session")
    lines.append("")
    lines.append(f"[Describe what the next session must accomplish. Tailored to: {next_focus or 'general'}]")
    lines.append("")
    lines.append("Prompts to answer:")
    for p in prompts:
        lines.append(f"- {p}")
    lines.append("")
    lines.append("## State of play")
    lines.append("")
    lines.append("**Done:**")
    lines.append("- [list what's complete with paths/refs to artifacts]")
    lines.append("")
    lines.append("**In progress:**")
    lines.append("- [list what's mid-flight + current branch/PR if applicable]")
    lines.append("")
    lines.append("**Blocking:**")
    lines.append("- [list blockers + who/what unblocks each]")
    lines.append("")
    lines.append("## Open decisions")
    lines.append("")
    lines.append("- [Decision 1: options + current lean]")
    lines.append("- [Decision 2: options + current lean]")
    lines.append("")
    lines.append("## Skills to use (next session)")
    lines.append("")
    lines.append("- [Skill 1 — when to invoke]")
    lines.append("- [Skill 2 — when to invoke]")
    lines.append("")
    lines.append("## Artifacts (reference only — do NOT duplicate)")
    lines.append("")
    lines.append("- **PRD/Plan:** [path or URL]")
    lines.append("- **ADRs:** [path]")
    lines.append("- **Issues:** [#nnn]")
    lines.append("- **Branch:** [name]")
    lines.append("- **Open PRs:** [#nnn]")
    lines.append("- **Recent commits:** [paths or SHAs]")
    lines.append("- **Validators/tests run:** [results]")
    lines.append("")
    lines.append("---")
    lines.append("")
    lines.append("**Rule:** This document references existing artifacts. If you find yourself duplicating content from a PRD/plan/issue, replace it with a path/URL instead.")
    return "\n".join(lines)


def analyze(next_focus: str, session_id: str = "") -> Dict[str, Any]:
    emphasis = _detect_emphasis(next_focus)
    template = generate_template(next_focus, session_id)
    return {
        "next_focus": next_focus,
        "emphasis_detected": emphasis,
        "session_id": session_id,
        "template_length_chars": len(template),
        "template_length_lines": template.count("\n") + 1,
        "template": template,
    }


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Generate a handoff document template per Matt Pocock's structure.",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog=__doc__,
    )
    parser.add_argument("--next-focus", default="", help="Description of what the next session will focus on")
    parser.add_argument("--session-id", default="", help="Optional session ID for traceability")
    parser.add_argument("--out", help="Write template to file (default: stdout)")
    parser.add_argument("--mktemp", action="store_true", help="Write to a mktemp-style file (handoff-XXXXXX.md)")
    parser.add_argument("--output", choices=("text", "json"), default="text", help="Output format")
    args = parser.parse_args()

    if not args.next_focus:
        args.next_focus = "(embedded sample: continue Stream B Matt Pocock skills batch)"
        args.session_id = args.session_id or "sample-session-001"

    result = analyze(args.next_focus, args.session_id)

    if args.mktemp:
        fd, path = tempfile.mkstemp(prefix="handoff-", suffix=".md", text=True)
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            f.write(result["template"])
        result["written_to"] = path

    if args.out:
        with open(args.out, "w", encoding="utf-8") as f:
            f.write(result["template"])
        result["written_to"] = args.out

    if args.output == "json":
        print(json.dumps({k: v for k, v in result.items() if k != "template"} | {"template_preview": result["template"][:500]}, indent=2))
    else:
        if "written_to" in result:
            print(f"Wrote handoff template to: {result['written_to']}")
            print(f"  Focus: {result['next_focus']}")
            print(f"  Emphasis: {result['emphasis_detected']}")
            print(f"  Length: {result['template_length_lines']} lines")
        else:
            print(result["template"])
    return 0


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/skill_recommender.py (inlined — save as skill_recommender.py to run)

```python
#!/usr/bin/env python3
"""skill_recommender.py — Recommend which skills the next session should use.

Stdlib-only. Scans a handoff document for content signals and matches them to
skills in this repo. Output: ranked recommendations with rationale.

Signal-to-skill mapping (a representative subset; see references for full taxonomy):

  - "write a skill" / "new skill" / "skill author"   -> write-a-skill
  - "less tokens" / "be brief" / "caveman"           -> caveman
  - "grill" / "stress-test" / "decision tree"        -> grill-me
  - "test" / "TDD" / "unit test"                     -> tdd-guide
  - "RICE" / "prioritize" / "feature score"          -> rice-prioritizer
  - "user story" / "INVEST"                          -> user-story-writer
  - "code quality" / "refactor" / "complexity"       -> karpathy-coder
  - "CI" / "ship gate" / "pre-flight"                -> ship-gate
  - "audit" / "compliance" / "ISO" / "GDPR"          -> compliance-os
  - "SLO" / "error budget" / "burn rate"             -> slo-architect
  - "feature flag" / "kill switch" / "rollout"       -> feature-flags-architect
  - "incident" / "postmortem"                        -> incident-response
  - "security" / "OWASP" / "threat"                  -> ai-security / threat-detection
  - "research" / "citations" / "sources"             -> autoresearch-agent

NO LLM CALLS. Pattern-match recommender.

Usage:
    python skill_recommender.py                          # uses embedded sample
    python skill_recommender.py path/to/handoff.md
    python skill_recommender.py handoff.md --output json
"""

import argparse
import json
import re
import sys
from typing import Any, Dict, List, Tuple


# (keyword pattern, skill name, rationale template)
SKILL_SIGNALS: List[Tuple[re.Pattern, str, str]] = [
    (re.compile(r"\b(write|create|author|build)\s+(a\s+)?skill\b", re.IGNORECASE),
     "write-a-skill",
     "Next session involves authoring a new skill; the write-a-skill skill applies Matt Pocock's 3-phase workflow + validates against the 6-item checklist."),
    (re.compile(r"\b(caveman|less\s+tokens|be\s+brief|compress)\b", re.IGNORECASE),
     "caveman",
     "Next session benefits from token-compressed responses; caveman applies Matt's compression rules deterministically."),
    (re.compile(r"\b(grill|stress[-\s]?test|interrog|decision\s+tree)\b", re.IGNORECASE),
     "grill-me",
     "Next session involves stress-testing a plan; grill-me walks decision branches one-at-a-time with forcing questions."),
    (re.compile(r"\b(TDD|unit\s+test|test\s+driven)\b", re.IGNORECASE),
     "tdd-guide",
     "Next session involves testing; tdd-guide enforces test-first discipline."),
    (re.compile(r"\b(RICE|prioritiz|feature\s+score)\b", re.IGNORECASE),
     "rice-prioritizer",
     "Next session involves feature prioritization; rice-prioritizer computes Reach × Impact × Confidence ÷ Effort."),
    (re.compile(r"\b(user\s+stor|INVEST)\b", re.IGNORECASE),
     "user-story-writer",
     "Next session involves user stories; user-story-writer applies INVEST + Gherkin acceptance criteria."),
    (re.compile(r"\b(karpathy|complexity|refactor|code\s+quality)\b", re.IGNORECASE),
     "karpathy-coder",
     "Next session involves code-quality discipline; karpathy-coder runs complexity_checker + assumption_linter + diff_surgeon."),
    (re.compile(r"\b(ship\s+gate|pre[-\s]?flight|production\s+ready)\b", re.IGNORECASE),
     "ship-gate",
     "Next session involves pre-production audit; ship-gate runs 89 checks across 8 categories."),
    (re.compile(r"\b(ISO\s+13485|ISO\s+27001|GDPR|HIPAA|MDR|FDA|compliance|audit)\b", re.IGNORECASE),
     "compliance-os",
     "Next session involves regulatory/compliance work; compliance-os covers 12 frameworks with mock audit scenarios."),
    (re.compile(r"\b(SLO|error\s+budget|burn\s+rate)\b", re.IGNORECASE),
     "slo-architect",
     "Next session involves SLO/SLI/error-budget work; slo-architect applies Google SRE Workbook discipline."),
    (re.compile(r"\b(feature\s+flag|kill\s+switch|gradual\s+rollout|canary)\b", re.IGNORECASE),
     "feature-flags-architect",
     "Next session involves feature-flag work; feature-flags-architect scans flag debt + rollout plans."),
    (re.compile(r"\b(incident|postmortem|outage|root\s+cause)\b", re.IGNORECASE),
     "incident-response",
     "Next session involves incident response or postmortem; incident-response provides templates + analysis tools."),
    (re.compile(r"\b(AI\s+security|prompt\s+inject|threat\s+model|OWASP)\b", re.IGNORECASE),
     "ai-security",
     "Next session involves AI security or threat work; ai-security covers prompt injection + model threats."),
    (re.compile(r"\b(research|citation|authoritative\s+source|deep\s+research)\b", re.IGNORECASE),
     "autoresearch-agent",
     "Next session needs citation-backed research; autoresearch-agent produces deep-research reports."),
    (re.compile(r"\b(handoff|next\s+session|continue\s+the\s+work)\b", re.IGNORECASE),
     "handoff",
     "Next session may need to be handed off again; handoff produces continuity docs."),
]


SAMPLE_HANDOFF = """# Handoff — ship Matt Pocock skills batch

## Goal of next session
Open PR for caveman + grill-me + handoff skills. Validate against the karpathy-coder
gate (complexity checker + assumption linter) and the write-a-skill 6-item checklist.
Investigate any CI failures.

## State of play
Done: write-a-skill plugin shipped + merged.
In progress: 3 sibling skills built locally, need PR.
Blocking: nothing.

## Open decisions
- Should we caveman the PR description?
- Re-grill the plan before opening PR?

## Artifacts
- Branch: feature/pocock-productivity-batch
- Issues: none
- PRD: documentation/implementation/pocock-derived-skills-plan.md
"""


def recommend(text: str) -> List[Dict[str, Any]]:
    hits: Dict[str, Dict[str, Any]] = {}
    for pattern, skill, rationale in SKILL_SIGNALS:
        matches = pattern.findall(text)
        if not matches:
            continue
        if skill not in hits:
            hits[skill] = {"skill": skill, "rationale": rationale, "hits": 0, "matched_keywords": []}
        hits[skill]["hits"] += len(matches)
        hits[skill]["matched_keywords"].extend(
            m if isinstance(m, str) else " ".join(filter(None, m))
            for m in matches[:3]
        )
    ranked = sorted(hits.values(), key=lambda x: -x["hits"])
    return ranked


def analyze(text: str) -> Dict[str, Any]:
    recommendations = recommend(text)
    return {
        "total_skills_recommended": len(recommendations),
        "recommendations": recommendations,
    }


def render_text(r: Dict[str, Any]) -> str:
    lines = []
    lines.append("=" * 72)
    lines.append("SKILL RECOMMENDER FOR NEXT SESSION")
    lines.append("=" * 72)
    lines.append("")
    lines.append(f"Skills recommended: {r['total_skills_recommended']}")
    lines.append("")
    if not r["recommendations"]:
        lines.append("No skill signals detected. Next session may not need a specific skill.")
    else:
        for i, rec in enumerate(r["recommendations"], start=1):
            kw_preview = ", ".join(rec["matched_keywords"][:3])
            lines.append(f"  [{i}] {rec['skill']:30s} (matched {rec['hits']}x: {kw_preview})")
            lines.append(f"      {rec['rationale']}")
            lines.append("")
    return "\n".join(lines)


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Recommend skills for the next session based on handoff content.",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog=__doc__,
    )
    parser.add_argument("path", nargs="?", help="Path to handoff markdown (uses embedded sample if omitted)")
    parser.add_argument("--output", choices=("text", "json"), default="text", help="Output format")
    args = parser.parse_args()

    if args.path:
        try:
            with open(args.path, "r", encoding="utf-8") as f:
                text = f.read()
        except (IOError, OSError) as e:
            print(f"error: {e}", file=sys.stderr)
            return 1
    else:
        text = SAMPLE_HANDOFF

    result = analyze(text)
    if args.output == "json":
        print(json.dumps(result, indent=2))
    else:
        print(render_text(result))
    return 0


if __name__ == "__main__":
    sys.exit(main())
```

## references/handoff_structure.md (inlined — merged from handoff)

# Handoff Document Structure

This reference answers exactly one decision: **what sections does a handoff document need, and what content belongs in each?**

Pair with `scripts/handoff_template_generator.py` for the structured scaffold.

## Matt Pocock's Implicit Structure

Matt's SKILL.md names the components:

1. **Summary of current conversation** — what's been done
2. **Skills suggested for next session**
3. **References to artifacts** (PRDs, plans, ADRs, issues, commits, diffs) — NOT duplications
4. **Next-session focus** — if user passed an argument

This wrapper formalizes those into 5 standard sections.

## The Five Sections

### 1. Goal of next session

The single most important section. The next agent should be able to read this section alone and know what success looks like.

Pattern:
```
## Goal of next session

[2-3 sentences describing the outcome the next session must produce.]

Prompts to answer:
- [tailored to next-session focus: deployment / review / debug / design / test]
```

Bad: "Continue the work."
Good: "Open PR for the 3-skill batch (caveman, grill-me, handoff). Validate against karpathy-coder gate. Address any CI failures or review comments. Aim for green merge by EOD."

### 2. State of play

What's done vs in-progress vs blocking. The next agent needs this to avoid re-doing work or starting blocked work.

Pattern:
```
## State of play

**Done:**
- [list with paths/refs to artifacts]

**In progress:**
- [list mid-flight items + current branch/PR/file]

**Blocking:**
- [list blockers + who/what unblocks each]
```

Critical: be specific about paths + branches. "The auth refactor" is not enough; "`feature/auth-refactor` branch, last commit `abc1234`, blocked on CI" is.

### 3. Open decisions

Decisions the next agent must make (not "should consider" — must make). If a decision can be deferred, omit it.

Pattern:
```
## Open decisions

- [Decision 1: options + current lean + dependencies]
- [Decision 2: options + current lean + dependencies]
```

Each decision includes the user's current lean — saves the next agent from re-deriving.

### 4. Skills to use (next session)

Concrete list. Not "consider using ..." — name the skills.

Pattern:
```
## Skills to use (next session)

- `karpathy-coder` — for code-quality validation before PR
- `write-a-skill` — to validate any new SKILL.md against the 6-item checklist
- `ship-gate` — pre-production audit before merge
```

Run `skill_recommender.py` against the handoff to auto-populate this section.

### 5. Artifacts (reference only)

Paths + URLs. No inline content. This is the section where Matt's no-duplication rule is most often violated.

Pattern:
```
## Artifacts (reference only — do NOT duplicate)

- **PRD/Plan:** [path or URL]
- **ADRs:** [path]
- **Issues:** [#NNN]
- **Branch:** [name]
- **Open PRs:** [#NNN]
- **Recent commits:** [SHAs]
- **Validators run:** [results + links]
```

The next agent should be able to follow every link without needing additional context from the handoff.

## What Doesn't Belong in a Handoff

- **The full PRD** — link to it
- **The full ADR** — link to it
- **Issue descriptions** — `#NNN` reference is enough
- **Code snippets** — link to `file.py:42-80` with commit SHA
- **Long code blocks** — same; the file is the source of truth
- **The entire conversation history** — the next agent doesn't need every turn
- **Implementation details already captured in commits** — `git log` is the source

## How to Stay Within 100 Lines

A good handoff is ~50-100 lines. Beyond that signals duplication.

Tactics:
- Use reference markers `[name](url)` aggressively
- Compress "what's done" to bullet points with refs, not paragraphs
- Move detailed reasoning into ADRs; reference them in handoff
- Trust the next agent to read referenced docs

## Tailoring to Next-Session Focus

The `handoff_template_generator.py` detects keywords in the focus argument and tailors prompts:

| Focus keyword | Section emphasis | Tailored prompts |
|---|---|---|
| ship/deploy/PR | Deployment | Commands to ship, checks required, approvers, rollback |
| review/audit | Review | Checklist, sensitive files, similar patterns, past PR refs |
| debug/fix/investigate | Debug | Symptom, repro steps, tried-already, smallest case |
| design/plan/scope | Design | Outcome, constraints, rejected alternatives, reversibility |
| test/qa | Test | Test plan, existing coverage, edge cases, success measure |
| (other) | Default | Immediate action, blocker, files, open decisions |

## Anti-Patterns

1. **Handoff longer than the underlying PRD** — usually means duplication
2. **Handoff with no artifact references** — what's done if not in git?
3. **Handoff with vague decisions** — "should we use X?" without options + leans
4. **Handoff without next-session goal** — what is the next agent supposed to do?
5. **Handoff with stale paths** — branches deleted, files moved; verify before handing off
6. **Re-handing-off a handoff** — if Session B produces a handoff that just summarizes Session A's handoff, neither session did real work

## When This Reference Doesn't Help

- **Code-review handoff** — different format; PR review comments are the artifact
- **Customer-support handoff** — different domain; ticket templates apply
- **Live-meeting handoff** — different mode; verbal handoff + linked doc

---

**Source authorities (non-exhaustive):**

- **Matt Pocock — handoff** (https://github.com/mattpocock/skills/, MIT) — the 5-section structure (implicit)
- **DRY principle** (Hunt & Thomas, "The Pragmatic Programmer", 1999) — references > copies
- **Engineering runbook + playbook patterns** — on-call handoff discipline
- **Atlassian — Confluence page templates** — handoff page conventions
- **GitHub PR description templates** — what context goes where
- **Anthropic — Multi-agent continuity patterns** (https://docs.claude.com/en/docs/agents) — session continuity guidance
- **Kim et al. — "The Phoenix Project"** (2013) — shift-change handoff in DevOps

## references/next_session_skill_matching.md (inlined)

## Note on the handoff merge (BINDER)

30 Nov 2026 dedup merge G2: the `handoff` skill was merged into `session-handoff`. The persona (`cs-handoff-author`) and the `/cs-handoff` command were already present in `session-handoff`; the sections below are the parts carried over from `handoff`: the companion tooling, the skill matching reference, and this note. The deduplication discipline kept here is the `session-handoff` version; the longer `handoff` variant was not merged to avoid two versions of the same discipline in one file.
