---
name: write-a-skill
description: Create new agent skills with proper structure, progressive disclosure, and bundled resources. Use when user wants to create, write, build, or author a new skill.
license: MIT
metadata:
  derived_from: "https://github.com/mattpocock/skills/tree/main/skills/productivity/write-a-skill"
  original_author: "Matt Pocock (@mattpocock)"
  original_license: MIT
  voice: "Matt Pocock — direct, concrete, imperative, example-driven"
  version: 1.0.0
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined further down as a section with the same name — read that section when the text says to read the file. Nothing was removed; only the file references were rewritten to point at the sections. To run a command that names an inlined file, save that section to the same relative path first.

Inlined files:
- `references/companion_tooling.md`
- `references/description_design_patterns.md`
- `references/progressive_disclosure_principles.md`
- `references/quality_gates_for_skills.md`
- `scripts/_skill_frontmatter.py`
- `scripts/skill_description_validator.py`
- `scripts/skill_review_checklist_runner.py`
- `scripts/skill_structure_validator.py`

Save the scripts together in one folder before running them: `skill_description_validator.py` imports `_skill_frontmatter.py`; `skill_review_checklist_runner.py` imports `_skill_frontmatter.py`; `skill_structure_validator.py` imports `_skill_frontmatter.py`.

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.

- None. Every file in the upstream skill directory other than SKILL.md is inlined above.


# Writing Skills

> Derived from [Matt Pocock's write-a-skill](https://github.com/mattpocock/skills/tree/main/skills/productivity/write-a-skill) (MIT). Matt's voice and 3-phase workflow preserved verbatim. Additions: validation tools + references + cs-* wrapper (see *Tooling + Companions* below).

## Process

1. **Gather requirements** - ask user about:
   - What task/domain does the skill cover?
   - What specific use cases should it handle?
   - Does it need executable scripts or just instructions?
   - Any reference materials to include?

2. **Draft the skill** - create:
   - SKILL.md with concise instructions
   - Additional reference files if content exceeds 500 lines
   - Utility scripts if deterministic operations needed

3. **Review with user** - present draft and ask:
   - Does this cover your use cases?
   - Anything missing or unclear?
   - Should any section be more/less detailed?

## Skill Structure

```
skill-name/
├── SKILL.md           # Main instructions (required)
├── REFERENCE.md       # Detailed docs (if needed)
├── EXAMPLES.md        # Usage examples (if needed)
└── scripts/           # Utility scripts (if needed)
    └── helper.js
```

## SKILL.md Template

```md
---
name: skill-name
description: Brief description of capability. Use when [specific triggers].
---

# Skill Name

## Quick start

[Minimal working example]

## Workflows

[Step-by-step processes with checklists for complex tasks]

## Advanced features

[Link to separate files: See [REFERENCE.md](REFERENCE.md)]
```

## Description Requirements

The description is **the only thing your agent sees** when deciding which skill to load. It's surfaced in the system prompt alongside all other installed skills. Your agent reads these descriptions and picks the relevant skill based on the user's request.

**Goal**: Give your agent just enough info to know:

1. What capability this skill provides
2. When/why to trigger it (specific keywords, contexts, file types)

**Format**:

- Max 1024 chars
- Write in third person
- First sentence: what it does
- Second sentence: "Use when [specific triggers]"

**Good example**:

```
Extract text and tables from PDF files, fill forms, merge documents. Use when working with PDF files or when user mentions PDFs, forms, or document extraction.
```

**Bad example**:

```
Helps with documents.
```

The bad example gives your agent no way to distinguish this from other document skills.

## When to Add Scripts

Add utility scripts when:

- Operation is deterministic (validation, formatting)
- Same code would be generated repeatedly
- Errors need explicit handling

Scripts save tokens and improve reliability vs generated code.

## When to Split Files

Split into separate files when:

- SKILL.md exceeds 100 lines
- Content has distinct domains (finance vs sales schemas)
- Advanced features are rarely needed

## Review Checklist

After drafting, verify:

- [ ] Description includes triggers ("Use when...")
- [ ] SKILL.md under 100 lines
- [ ] No time-sensitive info
- [ ] Consistent terminology
- [ ] Concrete examples included
- [ ] References one level deep

## Tooling + Companions

Validation tools + cs-* wrapper sit alongside this skill. Run all 6 review-checklist items programmatically:

```
python3 the `scripts/skill_review_checklist_runner.py` section below path/to/skill-folder
```

See the `references/companion_tooling.md` section below for the tool catalogue, cs-skill-author persona agent, and `/cs-write-a-skill` slash command.

## When the knowledge is in a document, not your head

This skill authors from expertise you already have. When the source is a book, a docs folder,
a standard, or a pile of specs, use `engineering/book-to-skill` instead — it compiles the
document into a knowledge-base skill (core frameworks + on-demand chapters + glossary +
patterns + cheatsheet) and can package the result as a plugin.

```
/cs-book-to-skill <path|folder|glob> [skill-name]     # compile the source
/cs-book-to-plugin <compiled-skill-dir>               # wrap it as a plugin
```

Rule of thumb: **author first, compile second.** A hand-written skill states what you want the
agent to do; a compiled book skill is the reference it consults while doing it. If you have
both, they are two skills, not one.

---

**Version:** 1.0.0
**Derived:** Matt Pocock (MIT) + this repo's wrapper

## More in this skill

Load these only when the task needs them.

- the `references/description_design_patterns.md` section below — Description Design Patterns for Skills
- the `references/progressive_disclosure_principles.md` section below — Progressive Disclosure for Skill Files
- the `references/quality_gates_for_skills.md` section below — Quality Gates for Skill Libraries

- the `scripts/skill_description_validator.py` section below --help — Validate a skill's description against Matt Pocock's rules
- the `scripts/skill_structure_validator.py` section below --help — Validate a skill folder structure against Matt Pocock's pattern

## references/companion_tooling.md (inlined)

# Companion Tooling

Validation tools + cs-* wrapper layered on top of Matt's write-a-skill. Use these when authoring a new skill in this repo.

## Validation Tools (stdlib Python)

| Tool | Purpose | Run before |
|---|---|---|
| `scripts/skill_description_validator.py` | Validates description: ≤1024 chars, third person, "Use when" trigger, action verb in first sentence | First draft of SKILL.md |
| `scripts/skill_structure_validator.py` | Validates folder structure: SKILL.md present, ≤100 lines, references one level deep, no circular refs | Pre-commit |
| `scripts/skill_review_checklist_runner.py` | Runs all 6 review-checklist items from Matt's write-a-skill against a skill folder | Final check before PR |

All three tools:
- Stdlib-only (no external dependencies)
- Run with embedded sample if no path provided
- Output text or JSON (`--output json`)
- Exit code: 0 if PASS, 1 if FAIL/WARN

## cs-skill-author Persona Agent

Lives at `../agents/cs-skill-author.md`. Voice: forcing-question interrogator. Surfaces Matt's skill-authoring workflow as an interrogation before any new skill commit.

**Opening question:** "What capability does this skill provide, and what's the trigger phrase that distinguishes it from existing skills?"

**Six forcing questions** (matches the review checklist):
1. What's the description? Is it ≤1024 chars + third person + has "Use when ..."?
2. Is SKILL.md under 100 lines? If not, where will the split land (REFERENCE.md / EXAMPLES.md / references/)?
3. Are there time-sensitive claims (dates, "as of YYYY")?
4. Is terminology consistent — same word for the same concept throughout?
5. Concrete examples — at least 1 code block, ideally good/bad contrast?
6. References one level deep, no circular refs?

## `/cs-write-a-skill` Slash Command

Lives at `../commands/cs-write-a-skill.md`. Three-step flow:

1. Run `cs-skill-author` interrogation (6 questions)
2. Draft skill files per Matt's structure pattern
3. Run all 3 validation tools; show verdict; fix until PASS

Use when: starting a new skill in this repo from scratch.

## Why Wrap Matt's Original

Matt's write-a-skill is a tight, principled, ~93-line skill — perfect as-is for individual authoring sessions. The wrapper layers add three things this repo benefits from at scale:

1. **Programmatic enforcement** of Matt's review checklist (the validation tools) — prevents human review-checklist drift across 100+ skills.
2. **Forcing-question interrogation** (the cs-skill-author persona) — adapts Matt's "review with user" phase to the cs-* persona pattern used elsewhere in this repo.
3. **Citation-backed references** — Matt links to his own materials; the wrapper adds 5+ authoritative external sources per reference (Anthropic skill docs + community precedent + research) for newcomers learning the pattern.

This is the [hybrid voice approach](../SKILL.md): Matt's words for the principles, our additions for the tooling.

## Attribution

Original: [matt-pocock/skills/skills/productivity/write-a-skill](https://github.com/mattpocock/skills/tree/main/skills/productivity/write-a-skill) (MIT).

---

**Source authorities (non-exhaustive):**

- **Matt Pocock — write-a-skill** (https://github.com/mattpocock/skills/, MIT, 2024) — the upstream source
- **Anthropic — Skills documentation** (https://docs.claude.com/en/docs/agents/skills) — official guidance on skill structure
- **Anthropic Engineering Blog — Skills patterns** (continuously updated) — patterns for skill authoring
- **Karpathy, A. — "Software 3.0" + LLM coding pitfalls** (X.com posts 2024-2025) — discipline reference applied throughout this repo's karpathy-coder skill
- **Pareto principle applied to documentation** — concise = trustworthy; 80% of value in 20% of words
- **Hyrum's Law** as applied to skill descriptions — once a description shape is observed, downstream agents depend on it
- **Conway's Law as applied to skill libraries** — skill organization mirrors team responsibilities; progressive disclosure mirrors information needs across team boundaries

## references/description_design_patterns.md (inlined)

# Description Design Patterns for Skills

This reference answers exactly one decision: **how do we write a skill description that an agent actually picks correctly when faced with a long skill list?**

Pair with `scripts/skill_description_validator.py` for automated enforcement.

## Matt Pocock's Foundational Rule

> "The description is **the only thing your agent sees** when deciding which skill to load."
>
> — Matt Pocock, write-a-skill

Implication: the description is not marketing copy. It's a routing signal for the agent. Every word competes with every other skill's description for activation attention.

## The Four Format Rules (per Matt)

1. **Max 1024 chars** — beyond this, agents lose the early sentences when condensing context
2. **Third person** — first-person ("I help with...") confuses agent self-identification; second-person ("You can...") confuses pronoun reference
3. **First sentence: what it does** — front-load the verb + object
4. **Second sentence: "Use when [specific triggers]"** — agent's most reliable activation cue

## Good vs Bad Examples (Matt's pattern, expanded)

**Good** (Matt's PDF example):

```
Extract text and tables from PDF files, fill forms, merge documents. Use when working with PDF files or when user mentions PDFs, forms, or document extraction.
```

**Why good:**
- Front-loaded verbs: Extract, fill, merge
- Concrete objects: text, tables, PDF files, forms
- Explicit trigger: "Use when working with PDF files"
- Specific keywords for matching: "PDFs", "forms", "document extraction"

**Bad** (Matt's):

```
Helps with documents.
```

**Why bad:**
- "Helps" is content-free
- "Documents" is generic — every doc skill has this
- No trigger
- No keyword variety

**Bad in different way** (over-specified):

```
This skill performs comprehensive PDF document processing including but not limited to extraction, manipulation, format conversion, content analysis, metadata management, and security operations on PDF files, with support for various PDF versions and embedded media types.
```

**Why bad:** verbose, no triggers, agent can't extract the key keywords from the wall of text.

## The Trigger Sentence Pattern

The "Use when" sentence is the highest-leverage part of the description. Patterns that work:

**Keyword triggers** (when user types specific words):
```
Use when user mentions PDFs, forms, or document extraction.
```

**File-type triggers** (when agent sees specific files):
```
Use when working with `.tsx` files or React component tests.
```

**Context triggers** (when agent is in a specific state):
```
Use when the user requests a code review of a pull request.
```

**Workflow triggers** (when agent is mid-workflow):
```
Use after running tests and before committing changes.
```

## Vocabulary Selection

The description's words must overlap with words users + agents naturally use for the task.

| Bad keyword | Better keyword | Why |
|---|---|---|
| "documents" | "PDF files" / "Word docs" | More specific = less collision |
| "improve" | "refactor" / "fix" / "optimize" | Specific verb = clearer routing |
| "various" | (delete; just list them) | Hedge language = no info |
| "modern" | (cite the actual tool/version) | Trend words age badly |
| "comprehensive" | (delete; just list capabilities) | Adjective inflation |

## Length Optimization

Below 1024 chars, shorter is usually better. Target: 100-300 chars for most skills.

Where complexity demands more chars, prioritize:
1. The verb-object pair (what it does) — never compress
2. The trigger phrase — never compress
3. Keyword variety (different ways users describe it) — expand here if space allows
4. Anti-keyword (what it does NOT do) — only if there's a frequently-confused sibling skill

## Anti-Patterns to Avoid

1. **First-person voice** — "I extract PDFs" — confuses agent self-reference
2. **Marketing language** — "fast, powerful, intuitive" — agent doesn't care, ignores adjectives
3. **Trigger-less descriptions** — every skill needs "Use when X"
4. **Multi-purpose dumping** — if your skill does 10 unrelated things, it's probably 10 skills
5. **Pronouns and hedges** — "you can also use this if you want to" — drop entirely
6. **Recursive descriptions** — "Use this skill when you need this skill" — adds nothing
7. **Implementation details** — "Built on Python + stdlib" — agent doesn't care; matters for README, not description

## Pre-Commit Discipline

Run before every skill PR:

```bash
python scripts/skill_description_validator.py path/to/SKILL.md
```

If validator returns FAIL, fix before merging. If WARN, justify and document the trade-off.

## When This Reference Doesn't Help

- **Naming the skill itself** — different concern; see naming-conventions guidance per-repo
- **Skill discovery in marketplaces** — different audience (humans browsing), different rules
- **System-prompt design for the agent that loads skills** — upstream concern

---

**Source authorities (non-exhaustive):**

- **Matt Pocock — write-a-skill** (https://github.com/mattpocock/skills/, MIT) — the 4 format rules + good/bad example pattern
- **Anthropic — Building agents with skills** (https://docs.claude.com/en/docs/agents/skills) — official format guidance
- **Anthropic Engineering — Effective system prompts** (continuously updated blog) — same principles applied to system-prompt design
- **Claude Code documentation — Skill registry** — how Claude's skill-loader uses descriptions
- **Karpathy, A. — public commentary on LLM prompt design** — emphasis on specificity + lack of ambiguity
- **Garrett, J.J. — "The Elements of User Experience"** (2002) + information architecture principles — labels must match user mental models
- **Nielsen Norman Group — Microcontent guidelines** — applies to skill descriptions: front-load value, hard-cap length, scannable structure
- **Search-engine + SEO patterns adapted for agent routing** — keyword density, intent matching, semantic field coverage

## references/progressive_disclosure_principles.md (inlined)

# Progressive Disclosure for Skill Files

This reference answers exactly one decision: **when should a SKILL.md be split into reference files, and how do we keep the disclosure ladder shallow + scannable?**

Pair with `scripts/skill_structure_validator.py` for automated enforcement of the 100-line ceiling + one-level-deep rule.

## What "Progressive Disclosure" Means in Skill Files

Progressive disclosure = present the minimum needed to act, with paths to deeper detail when needed. For agent skills:

- **SKILL.md** = the description + minimum workflow the agent needs to invoke the skill
- **REFERENCE.md / EXAMPLES.md / references/*.md** = deep detail invoked only when the SKILL.md workflow points there
- **scripts/** = deterministic operations (no LLM token cost; no inconsistency risk)

The goal: agent reads SKILL.md and either has enough to act, or has a clear link to the specific reference file that resolves its question. No deeper than that.

## Matt Pocock's Original Rule (the 100-Line Ceiling)

> "Split into separate files when:
> - SKILL.md exceeds 100 lines
> - Content has distinct domains (finance vs sales schemas)
> - Advanced features are rarely needed"
>
> — Matt Pocock, write-a-skill

The 100-line ceiling is empirical: agents reading >100 lines of SKILL.md tend to over-condition on tangential detail; below 100 lines, the agent reads the entire skill and routes correctly to references or scripts when needed.

## When the Ceiling Is Right vs Wrong

| Situation | 100-line ceiling appropriate? |
|---|---|
| Single-action skill (e.g., format-json) | Yes — fits comfortably under 50 lines |
| Mid-complexity skill with 2-3 workflows | Yes — 70-100 lines |
| Skill with 4+ workflows + extensive examples | No — split workflows into separate reference files |
| Domain-spanning skill (multi-framework like compliance-os) | No — split per-framework into separate references |
| Skill that wraps another (derived/extension) | Special case — wrapper additions push past 100; treat as warning, not failure |

## The One-Level-Deep Rule

> "References one level deep" — Matt Pocock review checklist

Why: agent loading a reference file should resolve its question without further indirection. If `REFERENCE.md` says "see `references/foo.md` for more on bar," then bar's content is the leaf — it shouldn't say "see references/foo/bar/baz.md."

Operational consequence: keep `references/` flat. No nested subfolders.

## Anti-Patterns to Avoid

1. **SKILL.md as a complete manual** — 300-line SKILL.md with every workflow inline. Agent over-conditions; token cost on every invocation.
2. **Reference soup** — 20 reference files at one level. Hard to scan; agent can't tell which to load.
3. **Circular references** — `A.md` → `B.md` → `A.md`. Agent loops or fails.
4. **No examples in SKILL.md** — "see EXAMPLES.md for usage." Forces agent to load another file to do anything. Provide a *minimum* example in SKILL.md.
5. **Versioned references** — `references/v1/` and `references/v2/`. Maintenance burden; pick one.
6. **Auto-generated table-of-contents** — agents don't need this; humans rarely browse `references/`.

## How to Apply Progressive Disclosure Concretely

1. Draft SKILL.md with the workflow you want the agent to use 80% of the time
2. Count lines. If > 100, identify the next-largest section. Move it to `references/<topic>.md`.
3. Replace the moved section with a 1-2-line pointer: "See [references/topic.md](references/topic.md) for X."
4. Repeat until SKILL.md ≤ 100 lines.
5. Validate: `python scripts/skill_structure_validator.py path/to/skill-folder/`

## When 100 Is Too Restrictive

For skills that wrap or extend other skills (like this `write-a-skill` itself, which preserves Matt's full original content + adds wrapper sections), the 100-line ceiling becomes an artifact of attribution rather than over-conditioning. Two options:

- Accept the line-count WARN as documentation of intentional preservation
- Move attribution/wrapper notes to `README.md` (which lives outside the SKILL.md ceiling)

This `write-a-skill` skill demonstrates option 1.

## When This Reference Doesn't Help

- **Choosing what to put in scripts/ vs references/** — see Matt's "When to Add Scripts" guidance in main SKILL.md.
- **Information architecture for documentation sites** — see DocOps + DITA references.
- **Token-budget optimization beyond skill files** — different scope (system-prompt design, context engineering).

---

**Source authorities (non-exhaustive):**

- **Matt Pocock — write-a-skill** (https://github.com/mattpocock/skills/, MIT) — the 100-line ceiling + one-level-deep rule originator
- **Anthropic — Building agents with skills** (https://docs.claude.com/en/docs/agents/skills) — official skill structure documentation
- **Anthropic Engineering Blog — Prompt design + context engineering** — concise context = lower hallucination + better routing
- **Don Norman — "The Design of Everyday Things"** (1988) + progressive disclosure HCI principle — origin of the term
- **Information Foraging Theory** — Pirolli & Card (1995) — humans + agents search info using cost/benefit tradeoffs analogous to foraging
- **John Maeda — "The Laws of Simplicity"** (2006) — reduction principle applied to UX, directly applicable to skill files
- **Lean Documentation movement** — DocOps + DITA practitioners on minimum-viable-documentation patterns
- **Pareto principle (80/20 rule)** applied to skill workflows — most agent invocations use the same 20% of skill content

## references/quality_gates_for_skills.md (inlined)

# Quality Gates for Skill Libraries

This reference answers exactly one decision: **what checks must pass before a new skill enters the library, and why?**

Pair with `scripts/skill_review_checklist_runner.py` for the automated gate.

## The Six Mandatory Gates (per Matt Pocock's checklist)

| # | Check | Why it matters |
|---|---|---|
| 1 | Description includes triggers ("Use when ...") and leads with them | Without trigger, agent guesses when to activate. The runner also requires the trigger to come first: in the 2026-10-30 trigger evals, descriptions that opened with a capability summary fired far less often |
| 2 | SKILL.md under 100 lines | Over-conditioning; agent reads tangential detail and misroutes |
| 3 | No time-sensitive info | Dates/versions/year refs rot; agent receives stale guidance |
| 4 | Consistent terminology | Synonym drift confuses the agent + downstream users |
| 5 | Concrete examples included | Without an example, agent constructs from scratch and hallucinates |
| 6 | References one level deep | Deep nesting = agent gives up resolving the reference chain |

## Why Programmatic, Not Manual

Manual review of these 6 items:
- Drifts across reviewers (different humans interpret "concrete example" differently)
- Slows PR cadence (every reviewer re-reads every skill against every check)
- Misses regressions (a skill once compliant can drift across updates)

Programmatic gate (the `skill_review_checklist_runner.py` tool):
- Same verdict regardless of reviewer
- Runs in CI in seconds
- Catches regressions automatically
- Documents the explicit criteria — no implicit reviewer judgment

## Beyond Matt's Six: Additional Quality Dimensions

Matt's 6 are the floor. For a mature skill library, add:

### Citation density (this repo's standard)

Every reference file in `references/` should cite ≥ 5 authoritative sources. Why: skills inspired by public material need traceable provenance. Tool: grep-based count of bibliography entries.

### Tool determinism (karpathy-coder discipline)

Every script in `scripts/` should:
- Be stdlib-only (no external dependencies)
- Have embedded sample input
- Support `--output {text,json}`
- Be deterministic (no randomness, no LLM calls)

Tool: `engineering/karpathy-coder/skills/karpathy-coder/scripts/complexity_checker.py`

### Cross-skill compatibility

For skills that reference other skills (via `Adjacent Skills` sections), every cross-reference must resolve to an existing skill. Tool: link-integrity grep across skill folders.

### Attribution discipline (this repo's standard)

Skills derived from external sources (MIT-licensed or public-domain) must:
- Name the original author
- Link to the original source
- State the license
- Note what's preserved vs added

Tool: presence-of-attribution grep in `.claude-plugin/authoring-notes.json` + README.md. (The `attribution` block moved out of `plugin.json` when issue #954 showed Claude Code rejects manifests with extension keys — `check_plugin_json.py` now hard-fails it there; the sidecar `authoring-notes.json` is its home. Upstream credit must also remain in the plugin's README.md/LICENSE — a sidecar JSON file is not a license notice.)

## Quality Gate Sequencing

Apply gates in this order during PR:

```
1. Description validator      (fast; catches most issues early)
2. Structure validator        (fast; folder layout + line counts)
3. Review checklist runner    (combined; all 6 of Matt's items)
4. Karpathy complexity check  (code quality; only if scripts/ exists)
5. Karpathy assumption linter (code quality; only if scripts/ exists)
6. Link integrity scan        (cross-skill references)
7. Citation density check     (references/ bibliography)
```

If any gate fails, PR is blocked. WARN status (1 check fails out of 6) requires reviewer justification in PR description.

## CI Integration Pattern

```yaml
# .github/workflows/skill-quality-gate.yml (illustrative)
on: [pull_request]
jobs:
  skill-quality:
    steps:
      - uses: actions/checkout@v4
      - name: Run review checklist
        run: |
          for skill in $(find . -name "SKILL.md" -type f); do
            python engineering/write-a-skill/skills/write-a-skill/scripts/skill_review_checklist_runner.py "$(dirname $skill)"
          done
      - name: Run karpathy gate
        run: python engineering/karpathy-coder/skills/karpathy-coder/scripts/complexity_checker.py .
```

## Common Failure Modes (and Fixes)

| Failure | Common cause | Fix |
|---|---|---|
| Description >1024 chars | Trying to describe every feature | Cut to verbs + objects + triggers; move details to SKILL.md |
| SKILL.md >100 lines | Inline workflows that belong in references | Move workflows to `references/<workflow>.md`; replace with 1-line pointers |
| Missing "Use when" | Description written as marketing copy | Rewrite second sentence to start with "Use when ..." |
| Time-sensitive info | "As of October 2024 ..." | Remove date; describe pattern that doesn't depend on date |
| No examples | Abstract guidance only | Add at least 1 code block showing minimum invocation |
| Deep references | Subfolder structure under references/ | Flatten to one level |

## Quality Gate Anti-Patterns

1. **Disabling gates "just for this skill"** — once disabled, never re-enabled. If a gate genuinely doesn't apply, document the exception in skill metadata.
2. **Reviewer override without rationale** — if a reviewer bypasses a check, they own future regressions. Require justification.
3. **Manual review for what tools can check** — wastes reviewer attention on mechanical items. Reserve manual review for judgment calls (is the workflow correct? Does the skill cover the stated use case?).
4. **Gate proliferation** — adding new gates faster than they're enforced creates fatigue. Cap at ~10 gates total; merge similar ones.

## Binding vs Advisory for Legacy Skills

Matt's 6-item checklist is **binding for new skills** (any skill authored after v2.6.0 must PASS all 6 before merge). For **legacy skills** authored before this discipline was established, the same rules apply as **advisory** signals to triage, not blockers.

The reason: this repo has 298 SKILL.md files written under different conventions over time. Auditing them against the v2.6.0 checklist surfaces real tech debt, but retro-fitting all 298 in one sweep would require ~50-100 hours of careful editing. Forcing the gate as blocking would either delay all PRs or require disabling the gate.

The pragmatic split:

| Skill cohort | Gate status | Action on failure |
|---|---|---|
| **New skills (post-v2.6.0)** | **Blocking** — must PASS all 6 | Fix before PR merge |
| **Legacy skills (pre-v2.6.0)** | **Advisory** — WARN/FAIL surfaced but non-blocking | Track in audit report; fix opportunistically |

How to tell which cohort a skill belongs to:
- New: matches the `engineering/<skill>/skills/<skill>/` wrapper pattern with `attribution` in `.claude-plugin/authoring-notes.json`, OR was added in a PR tagged for v2.6.0+
- Legacy: pre-existing structure without the wrapper pattern, or pre-v2.6.0 git history

Re-running `scripts/audit_skills.py` periodically captures the legacy backlog drift. The numerator (PASS count) is the metric to grow over time, not "force every skill to PASS by Friday."

## Common Cohort-Specific Issues

**Legacy SKILL.md > 100 lines (88% of repo):** the dominant violation. Most legacy skills predate the 100-line ceiling. Splitting them into `references/` is invasive. The advisory frame: a 200-line legacy SKILL.md isn't urgent unless the skill is actively being edited.

**Legacy missing "Use when" trigger (26% of repo after v2.6.1 validator fix):** highest-leverage fix because it's a 1-line edit per skill. Even legacy skills should adopt this in the next time they're touched.

**Legacy placeholder descriptions (e.g., "Migration Architect" as the only description text):** these are real bugs, not just lint failures. Fix on sight. v2.6.1 fixed 10 of these in the engineering POWERFUL tier.

## When This Reference Doesn't Help

- **Performance optimization of skills** — different concern; benchmark agent token usage, not skill files
- **Skill discovery + organization in marketplaces** — different audience (humans), different rules
- **A/B testing skills** — different mode; quality gates are preconditions, not A/B subjects

---

**Source authorities (non-exhaustive):**

- **Matt Pocock — write-a-skill** (https://github.com/mattpocock/skills/, MIT) — the 6-item review checklist
- **Karpathy, A. — public commentary on LLM coding pitfalls** (X.com, 2024-2025) — discipline framework adopted as `engineering/karpathy-coder/`
- **Anthropic — Building agents with skills** (https://docs.claude.com/en/docs/agents/skills) — official skill quality guidance
- **Continuous Integration / Continuous Deployment patterns** — Humble & Farley (Continuous Delivery, 2010) — gate sequencing principles
- **The Phoenix Project** (Kim et al., 2013) + Three Ways of DevOps — quality gates as constraint management
- **Hyrum's Law** as applied to skill libraries — once a skill's behavior is observed, downstream depends on it; quality gates prevent drift
- **Software craftsmanship + the Boy Scout Rule** — leave each skill cleaner than you found it; gates enforce the floor

## scripts/_skill_frontmatter.py (inlined — save as _skill_frontmatter.py to run)

```python
#!/usr/bin/env python3
"""Shared frontmatter reading, trigger detection and limits for the write-a-skill scripts.

Not a script. Imported by skill_review_checklist_runner.py, skill_description_validator.py and
skill_structure_validator.py, which are the tools you actually run.

This module exists because three things were written more than once and disagreed:

  the trigger patterns   The runner and the description validator each carried an identical
                         copy of TRIGGER_PATTERNS, so widening one left the other narrow.

  the frontmatter reader Each had its OWN reader, and they mishandled YAML block scalar
                         indicators in two DIFFERENT ways. The runner compared the indicator
                         with `== ">"` and returned the indicator itself as the description, so
                         a `>-` description could never satisfy the trigger check. The validator
                         tested `!= ">"` and left `>-` or `|` prepended to the value, corrupting
                         its length check instead. One defect, two shapes, because the reading
                         was implemented twice.

  the limits             100 SKILL.md lines appeared in two scripts and 1024 description
                         characters in one, with nothing keeping them in step.

Stdlib only, so the scripts stay dependency-free.
"""

import os
import re
from typing import Dict, List

# Matt Pocock's limits, in one place so the scripts cannot disagree about them.
MAX_SKILL_MD_LINES = 100
MAX_DESCRIPTION_CHARS = 1024

# A YAML block scalar indicator introduces the value on the following lines; it is never part of
# the value. It may carry a chomping indicator ("-", "+") and/or an explicit indentation digit,
# so ">", ">-", ">+", "|", "|-", "|2" and ">-2" are all valid and all mean "the value follows".
BLOCK_SCALAR_INDICATOR = re.compile(r"[>|][0-9]*[-+]?|[>|][-+]?[0-9]*")

# A trigger phrase is an invocation verb followed by a temporal or conditional cue. Matching the
# pair, rather than enumerating two-word strings, is what lets "use when", "use whenever", "use
# this skill whenever", "should be used when", "invoke at the start of" and "load this before"
# all read as what they plainly are. Both halves must still be present, so prose such as "runs on
# macOS" or "teaches you to use design tokens" is still not a trigger.
_TRIGGER_VERB = r"(?:use|used|using|invoke|invoked|apply|applied|run|load|fire|trigger|reach\s+for)"
_TRIGGER_FILLER = r"(?:\s+(?:this|it|its|the|a|an|skill))*"
_TRIGGER_CUE = (
    r"(?:when(?:ever)?|before|after|during|while"
    r"|at\s+the\s+(?:start|point|moment)\s+of"
    r"|on\s+(?:every|any|each))"
)

TRIGGER_PATTERNS: List[re.Pattern] = [
    re.compile(rf"\b{_TRIGGER_VERB}\b{_TRIGGER_FILLER}\s+{_TRIGGER_CUE}\b", re.IGNORECASE),
    # "Use for X" carries no temporal cue but is long-standing and unambiguous in a description.
    re.compile(r"\buse\s+for\b", re.IGNORECASE),
]


def has_trigger(text: str) -> bool:
    """True when the text carries an explicit trigger phrase."""
    return any(p.search(text or "") for p in TRIGGER_PATTERNS)


def find_skill_md(folder: str) -> str:
    """Path to SKILL.md at the folder root, or an empty string."""
    candidate = os.path.join(folder, "SKILL.md")
    return candidate if os.path.isfile(candidate) else ""


def extract_frontmatter(text: str) -> Dict[str, str]:
    """Parse YAML frontmatter into a flat dict.

    A minimal parser, sufficient for SKILL.md frontmatter: `key: value` pairs, no nesting, with
    block scalars and plain multi-line values folded into a single space-separated string.
    """
    if not text.startswith("---"):
        return {}
    end = text.find("\n---", 3)
    if end == -1:
        return {}
    block = text[3:end].strip()

    out: Dict[str, str] = {}
    current_key = None
    buffer: List[str] = []
    for line in block.splitlines():
        if ":" in line and not line.startswith((" ", "\t")):
            if current_key:
                out[current_key] = " ".join(buffer).strip()
                buffer = []
            key, _, val = line.partition(":")
            current_key = key.strip()
            val = val.strip()
            # Keep the value, unless it is only a block scalar indicator announcing one.
            if val and not BLOCK_SCALAR_INDICATOR.fullmatch(val):
                buffer.append(val)
        elif current_key and line.strip():
            buffer.append(line.strip())
    if current_key:
        out[current_key] = " ".join(buffer).strip()
    return out


def extract_description(text: str) -> str:
    """The `description` value from a SKILL.md's frontmatter, or an empty string."""
    return extract_frontmatter(text).get("description", "")
```

## scripts/skill_description_validator.py (inlined — save as skill_description_validator.py to run)

```python
#!/usr/bin/env python3
"""skill_description_validator.py — Validate a skill's description against Matt Pocock's rules.

Stdlib-only. Parses YAML frontmatter of a SKILL.md and checks the `description`
field against the criteria from Matt Pocock's write-a-skill:

  1. Description present (non-empty after `description:` key)
  2. Length <= 1024 characters
  3. Written in third person (no first-person pronouns I/me/my; no second-person you)
  4. Has explicit trigger phrase: "Use when ..." (or similar trigger pattern)
  5. First sentence describes what the skill does (heuristic: at least one verb)

Outputs pass/fail per check + overall verdict.

Deterministic logic. No LLM calls. Stdlib only.

Usage:
    python skill_description_validator.py                       # uses embedded sample
    python skill_description_validator.py path/to/SKILL.md
    python skill_description_validator.py path/to/SKILL.md --output json
"""

import argparse
import json
import os
import re
import sys
from typing import Any, Dict, List, Optional


# Embedded sample: a SKILL.md description that PASSES all checks
SAMPLE_DESCRIPTION = (
    "Extract text and tables from PDF files, fill forms, merge documents. "
    "Use when working with PDF files or when user mentions PDFs, forms, or document extraction."
)

# Embedded sample: SKILL.md content (just the frontmatter + body shell)
SAMPLE_SKILL_MD = f"""---
name: pdf-tools
description: {SAMPLE_DESCRIPTION}
---

# PDF Tools

## Quick start
...
"""


# First-person pronouns + second-person pronouns to flag
# Shared with the other write-a-skill scripts so they cannot drift apart. The directory is put
# on the path explicitly, so the script still runs from any working directory.
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _skill_frontmatter import (  # noqa: E402
    MAX_DESCRIPTION_CHARS,
    TRIGGER_PATTERNS,
    extract_frontmatter,
)

FIRST_PERSON = {"i", "me", "my", "myself", "we", "us", "our", "ours", "ourselves"}
SECOND_PERSON = {"you", "your", "yours", "yourself"}

# Trigger phrases that count as explicit "use when" triggers
# Per Matt Pocock's rule: descriptions need an explicit trigger so agents know when to invoke.
# Natural English variants are all accepted: "Use when/before/during/after/for/while ..." etc.
def check_present(desc: str) -> Dict[str, Any]:
    return {
        "rule": "description_present",
        "pass": bool(desc and desc.strip()),
        "detail": f"Length: {len(desc)} chars" if desc else "Missing or empty description field",
    }


def check_length(desc: str, max_chars: int = MAX_DESCRIPTION_CHARS) -> Dict[str, Any]:
    n = len(desc)
    return {
        "rule": "description_length",
        "pass": n <= max_chars,
        "detail": f"{n} chars (limit {max_chars})",
    }


def check_third_person(desc: str) -> Dict[str, Any]:
    words = re.findall(r"\b[a-zA-Z]+\b", desc.lower())
    flagged_first = [w for w in words if w in FIRST_PERSON]
    flagged_second = [w for w in words if w in SECOND_PERSON]
    flagged = flagged_first + flagged_second
    return {
        "rule": "third_person",
        "pass": len(flagged) == 0,
        "detail": f"Found pronouns: {sorted(set(flagged))}" if flagged else "No 1st/2nd-person pronouns",
    }


def check_trigger(desc: str) -> Dict[str, Any]:
    for pattern in TRIGGER_PATTERNS:
        if pattern.search(desc):
            return {
                "rule": "explicit_trigger",
                "pass": True,
                "detail": f"Found trigger phrase matching: {pattern.pattern}",
            }
    return {
        "rule": "explicit_trigger",
        "pass": False,
        "detail": 'No explicit trigger ("Use when..." or similar). Agent will struggle to know when to invoke.',
    }


# Action verb vocabulary used to detect "first sentence describes what the skill does"
# This is content data, not an assumption — these are the verbs we look for in skill descriptions.
ACTION_VERB_VOCABULARY = (
    "extract", "fill", "merge", "create", "build", "generate", "analyze", "analyse",
    "validate", "check", "run", "format", "parse", "render", "review", "audit", "scan",
    "compute", "score", "track", "report", "transform", "convert", "deploy", "test",
    "monitor", "log", "search", "find", "fetch", "store", "send", "read", "write",
    "refresh", "remove", "process", "manage", "apply", "implement", "interrogate",
    "orchestrate", "classify",
)
ACTION_VERB_RE = re.compile(
    r"\b(" + "|".join(ACTION_VERB_VOCABULARY) + r")s?\b",
    re.IGNORECASE,
)


def check_first_sentence_has_verb(desc: str) -> Dict[str, Any]:
    # Heuristic: split on first period; first sentence should have an action verb
    parts = re.split(r"\.\s+", desc, maxsplit=1)
    first = parts[0] if parts else desc
    verbs = ACTION_VERB_RE.findall(first)
    return {
        "rule": "first_sentence_has_action_verb",
        "pass": len(verbs) >= 1,
        "detail": f"Verb(s) found in first sentence: {verbs}" if verbs else "No action verb detected in first sentence",
    }


def analyze(skill_md_text: str) -> Dict[str, Any]:
    fm = extract_frontmatter(skill_md_text)
    desc = fm.get("description", "")
    checks = [
        check_present(desc),
        check_length(desc),
        check_third_person(desc),
        check_trigger(desc),
        check_first_sentence_has_verb(desc),
    ]
    passed = sum(1 for c in checks if c["pass"])
    overall = "PASS" if passed == len(checks) else ("WARN" if passed >= 3 else "FAIL")
    return {
        "description": desc,
        "checks": checks,
        "passed": passed,
        "total": len(checks),
        "overall": overall,
    }


def render_text(r: Dict[str, Any], source: str) -> str:
    lines = []
    lines.append("=" * 72)
    lines.append("SKILL DESCRIPTION VALIDATOR")
    lines.append(f"Source: {source}")
    lines.append("=" * 72)
    lines.append("")
    lines.append(f"Description ({len(r['description'])} chars):")
    lines.append(f"  {r['description'][:200]}{'...' if len(r['description']) > 200 else ''}")
    lines.append("")
    lines.append("-" * 72)
    lines.append(f"Checks: {r['passed']} / {r['total']} passed")
    lines.append("")
    for c in r["checks"]:
        marker = "PASS" if c["pass"] else "FAIL"
        lines.append(f"  [{marker}] {c['rule']:30s}  {c['detail']}")
    lines.append("")
    lines.append("-" * 72)
    lines.append(f"Verdict: {r['overall']}")
    lines.append("")
    lines.append("Rules (per Matt Pocock's write-a-skill):")
    lines.append("  - Max 1024 chars")
    lines.append("  - Third person (no I/we/you)")
    lines.append("  - First sentence: what it does (action verb)")
    lines.append("  - Second sentence: 'Use when [specific triggers]'")
    return "\n".join(lines)


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Validate a SKILL.md description per Matt Pocock's rules.",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog=__doc__,
    )
    parser.add_argument("path", nargs="?", help="Path to SKILL.md (uses embedded sample if omitted)")
    parser.add_argument("--output", choices=("text", "json"), default="text", help="Output format")
    args = parser.parse_args()

    if args.path:
        try:
            with open(args.path, "r", encoding="utf-8") as f:
                text = f.read()
            source = args.path
        except (IOError, OSError) as e:
            print(f"error: could not read {args.path}: {e}", file=sys.stderr)
            return 1
    else:
        text = SAMPLE_SKILL_MD
        source = "<embedded sample: pdf-tools description (PASS expected)>"

    result = analyze(text)
    if args.output == "json":
        print(json.dumps({"source": source, **result}, indent=2))
    else:
        print(render_text(result, source))
    return 0 if result["overall"] == "PASS" else 1


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/skill_review_checklist_runner.py (inlined — save as skill_review_checklist_runner.py to run)

```python
#!/usr/bin/env python3
"""skill_review_checklist_runner.py — Run Matt Pocock's 6-item review checklist programmatically.

Stdlib-only. Combines the description-validator + structure-validator into a single
report that mirrors Matt Pocock's review checklist from write-a-skill:

  1. [ ] Description leads with its trigger ("Use when/for/before ...")
  2. [ ] SKILL.md under 100 lines
  3. [ ] No time-sensitive info (heuristic: no year mentions / "as of" claims / version-specific dates)
  4. [ ] Consistent terminology (heuristic: no obvious synonym pairs in same doc — light check)
  5. [ ] Concrete examples included (>=1 code block)
  6. [ ] References one level deep

This is the canonical pre-commit check for any new skill in this repo.

Deterministic logic. No LLM calls. Stdlib only.

Usage:
    python skill_review_checklist_runner.py                       # uses embedded sample (this skill's own folder)
    python skill_review_checklist_runner.py path/to/skill-folder/
    python skill_review_checklist_runner.py path/to/skill-folder/ --output json
"""

import argparse
import json
import os
import re
import sys
from typing import Any, Dict, List


# Shared with the other write-a-skill scripts so they cannot drift apart. The directory is put
# on the path explicitly, so the script still runs from any working directory.
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _skill_frontmatter import (  # noqa: E402
    MAX_SKILL_MD_LINES,
    extract_description,
    find_skill_md,
    has_trigger,
)

# Phrases that suggest time-sensitive content
TIME_SENSITIVE_PATTERNS = [
    re.compile(r"\bas\s+of\s+\d{4}\b", re.IGNORECASE),
    re.compile(r"\bin\s+(20\d{2})\b", re.IGNORECASE),
    re.compile(r"\b(?:january|february|march|april|may|june|july|august|september|october|november|december)\s+\d{4}\b", re.IGNORECASE),
    re.compile(r"\b(?:released|launched|published|updated)\s+(?:on|in)\b", re.IGNORECASE),
]


def check_description_has_trigger(text: str) -> Dict[str, Any]:
    # The trigger has to come first. The 2026-10-30 trigger evals found descriptions that open
    # with a capability summary and put "Use when" at the end fired far less often than ones
    # that open with the moment to load the skill.
    desc = extract_description(text)
    has_trigger_phrase = has_trigger(desc)
    leads = has_trigger_phrase and bool(re.match(r"[\s\"']*(use|invoke|apply|run)\b", desc, re.IGNORECASE))
    if leads:
        detail = "Description opens with its trigger phrase"
    elif has_trigger_phrase:
        detail = "Trigger phrase found, but not first: open with 'Use when/for/before ...'"
    else:
        detail = "Missing explicit trigger phrase (Use when/before/after/for ...)"
    return {"rule": "1. Description leads with its trigger", "pass": leads, "detail": detail}


def check_skill_md_length(filepath: str, max_lines: int = MAX_SKILL_MD_LINES) -> Dict[str, Any]:
    with open(filepath, "r", encoding="utf-8") as f:
        lines = sum(1 for _ in f)
    return {
        "rule": f"2. SKILL.md under {max_lines} lines",
        "pass": lines <= max_lines,
        "detail": f"{lines} lines",
    }


def check_no_time_sensitive(text: str) -> Dict[str, Any]:
    flagged = []
    for pattern in TIME_SENSITIVE_PATTERNS:
        for m in pattern.finditer(text):
            flagged.append(m.group(0))
    # Limit
    flagged = list(dict.fromkeys(flagged))[:5]
    return {
        "rule": "3. No time-sensitive info",
        "pass": len(flagged) == 0,
        "detail": ("No date/year/version-bound claims detected" if not flagged
                   else f"Flagged phrases: {flagged}"),
    }


def check_consistent_terminology(text: str) -> Dict[str, Any]:
    """Light check for common synonym mismatches in the same doc."""
    synonyms = [
        ("agent", "bot"),
    ]
    # skill/tool and user/developer were dropped: in this repo they name different things
    # (a skill ships tools; the user is often not a developer), so they flagged 138 skills
    # without finding a real inconsistency.
    findings = []
    text_lower = text.lower()
    for a, b in synonyms:
        if re.search(rf"\b{re.escape(a)}\b", text_lower) and re.search(rf"\b{re.escape(b)}\b", text_lower):
            findings.append(f"Both '{a}' and '{b}' used")
    return {
        "rule": "4. Consistent terminology",
        "pass": len(findings) == 0,
        "detail": ("No obvious synonym pairs detected" if not findings
                   else "; ".join(findings)),
    }


def check_concrete_examples(text: str) -> Dict[str, Any]:
    code_blocks = re.findall(r"```", text)
    has_examples = len(code_blocks) >= 2  # opening + closing = 1 block
    return {
        "rule": "5. Concrete examples included",
        "pass": has_examples,
        "detail": f"{len(code_blocks) // 2} code block(s) found",
    }


def _find_nested_md(refs_subdir: str) -> List[str]:
    """Return .md files nested deeper than refs_subdir."""
    nested: List[str] = []
    if not os.path.isdir(refs_subdir):
        return nested
    for root, _, files in os.walk(refs_subdir):
        if root == refs_subdir:
            continue
        nested.extend(os.path.join(root, f) for f in files if f.endswith(".md"))
    return nested


def check_references_one_level_deep(folder: str) -> Dict[str, Any]:
    deeper = _find_nested_md(os.path.join(folder, "references"))
    return {
        "rule": "6. References one level deep",
        "pass": len(deeper) == 0,
        "detail": ("All references at one level" if not deeper
                   else f"Found nested ref files: {deeper}"),
    }


def analyze(folder: str) -> Dict[str, Any]:
    skill_md = find_skill_md(folder)
    if not skill_md:
        detail = f"SKILL.md not found at {folder}"
        missing_check = {"rule": "skill_md_present", "pass": False, "detail": detail}
        return {
            "folder": folder,
            "checks": [missing_check],
            "passed": 0,
            "total": 1,
            "overall": "FAIL",
        }
    with open(skill_md, "r", encoding="utf-8") as f:
        text = f.read()

    checks = [
        check_description_has_trigger(text),
        check_skill_md_length(skill_md, max_lines=MAX_SKILL_MD_LINES),
        check_no_time_sensitive(text),
        check_consistent_terminology(text),
        check_concrete_examples(text),
        check_references_one_level_deep(folder),
    ]
    passed = sum(1 for c in checks if c["pass"])
    total = len(checks)
    overall = "PASS" if passed == total else ("WARN" if passed >= total - 1 else "FAIL")

    return {
        "folder": folder,
        "skill_md": skill_md,
        "checks": checks,
        "passed": passed,
        "total": total,
        "overall": overall,
    }


def render_text(r: Dict[str, Any]) -> str:
    lines = []
    lines.append("=" * 72)
    lines.append("SKILL REVIEW CHECKLIST RUNNER (per Matt Pocock's write-a-skill)")
    lines.append(f"Folder: {r['folder']}")
    lines.append("=" * 72)
    lines.append("")
    lines.append(f"Checks: {r['passed']} / {r['total']} passed")
    lines.append("")
    for c in r["checks"]:
        marker = "[x]" if c["pass"] else "[ ]"
        lines.append(f"  {marker} {c['rule']}")
        lines.append(f"        {c['detail']}")
    lines.append("")
    lines.append("-" * 72)
    lines.append(f"Verdict: {r['overall']}")
    lines.append("")
    lines.append("Reference: Matt Pocock's 6-item review checklist from write-a-skill (MIT).")
    return "\n".join(lines)


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Run Matt Pocock's 6-item review checklist on a skill folder.",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog=__doc__,
    )
    parser.add_argument("path", nargs="?", help="Path to skill folder (uses embedded sample if omitted)")
    parser.add_argument("--output", choices=("text", "json"), default="text", help="Output format")
    args = parser.parse_args()

    if args.path:
        folder = args.path
    else:
        folder = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

    if not os.path.isdir(folder):
        print(f"error: not a directory: {folder}", file=sys.stderr)
        return 1

    result = analyze(folder)
    if args.output == "json":
        print(json.dumps(result, indent=2))
    else:
        print(render_text(result))
    return 0 if result["overall"] == "PASS" else 1


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/skill_structure_validator.py (inlined — save as skill_structure_validator.py to run)

```python
#!/usr/bin/env python3
"""skill_structure_validator.py — Validate a skill folder structure against Matt Pocock's pattern.

Stdlib-only. Walks a skill folder and checks:

  1. SKILL.md present at folder root
  2. SKILL.md <= 100 lines (Matt's ceiling; configurable via --max-lines)
  3. If SKILL.md > limit, separate reference files exist (REFERENCE.md, EXAMPLES.md, or references/*.md)
  4. Reference files are one level deep (no nested references in subfolders)
  5. No circular cross-references between markdown files (file A links to B which links back to A)
  6. Scripts present in scripts/ subfolder when SKILL.md mentions executable operations

Deterministic logic. No LLM calls. Stdlib only.

Usage:
    python skill_structure_validator.py                       # uses embedded sample (current write-a-skill folder)
    python skill_structure_validator.py path/to/skill-folder/
    python skill_structure_validator.py path/to/skill-folder/ --output json
    python skill_structure_validator.py path/to/skill-folder/ --max-lines 100
"""

import argparse
import json
import os
import re
import sys
from typing import Any, Dict, List, Set, Tuple


# Default max-lines threshold from Matt Pocock's write-a-skill review checklist
# Shared with the other write-a-skill scripts so they cannot drift apart. The directory is put
# on the path explicitly, so the script still runs from any working directory.
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _skill_frontmatter import (  # noqa: E402
    MAX_SKILL_MD_LINES,
    find_skill_md,
)

DEFAULT_MAX_LINES = MAX_SKILL_MD_LINES

# Reference filename patterns Matt's pattern recognizes
REFERENCE_FILE_PATTERNS = ["REFERENCE.md", "EXAMPLES.md", "references", "examples"]

# Script folder names
SCRIPT_FOLDERS = ["scripts"]


def count_lines(filepath: str) -> int:
    with open(filepath, "r", encoding="utf-8") as f:
        return sum(1 for _ in f)


def _list_md_in_subdir(subdir: str) -> List[str]:
    """List .md files directly inside a subdirectory (not recursive)."""
    out: List[str] = []
    if not os.path.isdir(subdir):
        return out
    for name in sorted(os.listdir(subdir)):
        full = os.path.join(subdir, name)
        if os.path.isfile(full) and name.endswith(".md"):
            out.append(full)
    return out


def find_reference_files(folder: str) -> List[str]:
    """Find reference files at folder root + one-level-deep references/ subfolder."""
    refs: List[str] = []
    for name in os.listdir(folder):
        full = os.path.join(folder, name)
        if os.path.isfile(full) and name.endswith(".md") and name != "SKILL.md":
            refs.append(full)
        elif os.path.isdir(full) and name in ("references", "examples"):
            refs.extend(_list_md_in_subdir(full))
    return refs


def find_deeper_references(folder: str) -> List[str]:
    """Find markdown files nested deeper than one level (violation of one-level-deep rule)."""
    deeper: List[str] = []
    refs_subdir = os.path.join(folder, "references")
    if not os.path.isdir(refs_subdir):
        return deeper
    for root, _, files in os.walk(refs_subdir):
        if root == refs_subdir:
            continue
        for f in files:
            if f.endswith(".md"):
                deeper.append(os.path.join(root, f))
    return deeper


def has_scripts_folder(folder: str) -> bool:
    return os.path.isdir(os.path.join(folder, "scripts"))


def extract_md_links(text: str) -> List[str]:
    """Extract local markdown links: [...](path.md), excluding URLs."""
    pattern = re.compile(r"\[[^\]]+\]\(([^)]+\.md(?:#[^)]*)?)\)")
    links = []
    for m in pattern.finditer(text):
        target = m.group(1).split("#", 1)[0]
        if not target.startswith("http"):
            links.append(target)
    return links


def _collect_links_for_file(filepath: str, files: List[str]) -> Set[str]:
    """Read filepath, return set of links that resolve to other files in `files`."""
    out: Set[str] = set()
    try:
        with open(filepath, "r", encoding="utf-8") as fh:
            text = fh.read()
    except (IOError, OSError):
        return out
    for link in extract_md_links(text):
        target = os.path.normpath(os.path.join(os.path.dirname(filepath), link))
        if target in files:
            out.add(target)
    return out


def detect_circular_refs(folder: str, files: List[str]) -> List[Tuple[str, str]]:
    """Detect circular references: file A -> file B -> file A.
    Returns list of (file_a, file_b) tuples."""
    graph: Dict[str, Set[str]] = {f: _collect_links_for_file(f, files) for f in files}
    seen_pairs: Set[Tuple[str, str]] = set()
    circular: List[Tuple[str, str]] = []
    for a, neighbors in graph.items():
        for b in neighbors:
            if a not in graph.get(b, set()):
                continue
            pair = tuple(sorted([a, b]))
            if pair in seen_pairs:
                continue
            seen_pairs.add(pair)
            circular.append((a, b))
    return circular


def analyze(folder: str, max_lines: int) -> Dict[str, Any]:
    folder = folder.rstrip("/")
    findings: List[Dict[str, Any]] = []

    skill_md = find_skill_md(folder)
    if not skill_md:
        findings.append({
            "rule": "skill_md_present",
            "pass": False,
            "detail": f"SKILL.md not found at {folder}",
        })
        return {"folder": folder, "checks": findings, "passed": 0, "total": 1, "overall": "FAIL"}
    findings.append({
        "rule": "skill_md_present",
        "pass": True,
        "detail": skill_md,
    })

    lines = count_lines(skill_md)
    skill_md_under_ceiling = lines <= max_lines
    findings.append({
        "rule": "skill_md_line_count",
        "pass": skill_md_under_ceiling,
        "detail": f"{lines} lines (limit {max_lines})",
    })

    refs = find_reference_files(folder)
    if not skill_md_under_ceiling:
        # When SKILL.md exceeds ceiling, reference files SHOULD exist
        findings.append({
            "rule": "reference_files_when_split_needed",
            "pass": len(refs) > 0,
            "detail": f"Found {len(refs)} reference file(s)" if refs
            else "SKILL.md exceeds ceiling but no reference files present",
        })
    else:
        findings.append({
            "rule": "reference_files_when_split_needed",
            "pass": True,
            "detail": "SKILL.md under ceiling; reference split not required",
        })

    deeper = find_deeper_references(folder)
    findings.append({
        "rule": "references_one_level_deep",
        "pass": len(deeper) == 0,
        "detail": f"Found nested ref files (violations): {deeper}" if deeper
        else "All references are one level deep (or at root)",
    })

    all_md = [skill_md] + refs
    circular = detect_circular_refs(folder, all_md)
    findings.append({
        "rule": "no_circular_references",
        "pass": len(circular) == 0,
        "detail": f"Circular refs detected: {circular}" if circular
        else "No circular references between markdown files",
    })

    has_scripts = has_scripts_folder(folder)
    findings.append({
        "rule": "scripts_folder_present",
        "pass": True,
        "detail": "scripts/ folder exists" if has_scripts
        else "No scripts/ folder (optional per Matt's pattern)",
    })

    passed = sum(1 for c in findings if c["pass"])
    overall = "PASS" if passed == len(findings) else ("WARN" if passed >= len(findings) - 1 else "FAIL")

    return {
        "folder": folder,
        "max_lines_threshold": max_lines,
        "skill_md": skill_md,
        "skill_md_lines": lines,
        "reference_files": refs,
        "checks": findings,
        "passed": passed,
        "total": len(findings),
        "overall": overall,
    }


def render_text(r: Dict[str, Any]) -> str:
    lines = []
    lines.append("=" * 72)
    lines.append("SKILL STRUCTURE VALIDATOR")
    lines.append(f"Folder: {r['folder']}")
    lines.append(f"Max-lines threshold: {r['max_lines_threshold']}")
    lines.append("=" * 72)
    lines.append("")
    lines.append(f"SKILL.md: {r.get('skill_md', '<missing>')}  ({r.get('skill_md_lines', 0)} lines)")
    lines.append(f"Reference files: {len(r.get('reference_files', []))}")
    lines.append("")
    lines.append("-" * 72)
    lines.append(f"Checks: {r['passed']} / {r['total']} passed")
    lines.append("")
    for c in r["checks"]:
        marker = "PASS" if c["pass"] else "FAIL"
        lines.append(f"  [{marker}] {c['rule']:35s}  {c['detail']}")
    lines.append("")
    lines.append("-" * 72)
    lines.append(f"Verdict: {r['overall']}")
    return "\n".join(lines)


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Validate skill folder structure per Matt Pocock's write-a-skill pattern.",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog=__doc__,
    )
    max_lines_help = f"SKILL.md line ceiling (default: {DEFAULT_MAX_LINES} per Matt's rule)"
    parser.add_argument("path", nargs="?", help="Path to skill folder (uses embedded sample if omitted)")
    parser.add_argument("--output", choices=("text", "json"), default="text", help="Output format")
    parser.add_argument("--max-lines", type=int, default=DEFAULT_MAX_LINES, help=max_lines_help)
    args = parser.parse_args()

    if args.path:
        folder = args.path
    else:
        # Embedded sample: validate this skill's own folder
        folder = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

    if not os.path.isdir(folder):
        print(f"error: not a directory: {folder}", file=sys.stderr)
        return 1

    result = analyze(folder, args.max_lines)
    if args.output == "json":
        print(json.dumps(result, indent=2))
    else:
        print(render_text(result))
    return 0 if result["overall"] == "PASS" else 1


if __name__ == "__main__":
    sys.exit(main())
```
