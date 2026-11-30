---
name: handoff
description: "Compact the current conversation into a handoff document for another agent to pick up, referencing existing artifacts (PRDs, plans, ADRs, issues, commits, diffs) by path or URL instead of duplicating them. Use whenever the user wants to hand off to a fresh agent, is ending a session mid-task, asks for a handoff doc or a summary of state, decisions and next steps for the next session, or starts a new session that picks up prior work."
argument-hint: "What will the next session be used for?"
license: MIT
metadata:
  derived_from: "https://github.com/mattpocock/skills/tree/main/skills/productivity/handoff"
  original_author: "Matt Pocock (@mattpocock)"
  original_license: MIT
  voice: "Matt Pocock — no-duplication, reference-existing-artifacts, tailored to next-session focus"
  version: 1.0.0
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined further down as a section with the same name — read that section when the text says to read the file. Nothing was removed; only the file references were rewritten to point at the sections. To run a command that names an inlined file, save that section to the same relative path first.

Inlined files:
- `references/companion_tooling.md`
- `references/deduplication_discipline.md`
- `references/handoff_structure.md`
- `references/next_session_skill_matching.md`
- `scripts/artifact_deduplicator.py`
- `scripts/handoff_template_generator.py`
- `scripts/skill_recommender.py`

Save the scripts together in one folder before running them.

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.



References to other skills (paths starting with `../` or naming another skill) are left as written; they resolve to that skill's own staged file in the catalog.


# Handoff

> Derived from [Matt Pocock's handoff](https://github.com/mattpocock/skills/tree/main/skills/productivity/handoff) (MIT). Matt's no-duplication discipline preserved verbatim. Additions: tools + references + cs-* wrapper (see the `references/companion_tooling.md` section below).

Write a handoff document summarising the current conversation so a fresh agent can continue the work. Save it to a path produced by `mktemp -t handoff-XXXXXX.md` (read the file before you write to it).

Suggest the skills to be used, if any, by the next session.

Do not duplicate content already captured in other artifacts (PRDs, plans, ADRs, issues, commits, diffs). Reference them by path or URL instead.

If the user passed arguments, treat them as a description of what the next session will focus on and tailor the doc accordingly.

## Sections

- **Goal of next session** (from user argument or inferred)
- **State of play** (what's done, what's blocking)
- **Open decisions** (what the next agent must decide)
- **Skills to use** (concrete list)
- **Artifacts** (paths/URLs to PRDs, plans, ADRs, issues, branches, PRs — do not duplicate)

## Tooling

See the `references/companion_tooling.md` section below. Tools: template + dedup + recommender. Agent: `cs-handoff-author`. Command: `/cs-handoff`.

---

**Version:** 1.0.0
**Derived:** Matt Pocock (MIT) + this repo's wrapper

## More in this skill

Load these only when the task needs them.

- the `references/deduplication_discipline.md` section below — Deduplication Discipline for Handoffs
- the `references/handoff_structure.md` section below — Handoff Document Structure
- the `references/next_session_skill_matching.md` section below — Skill Matching for the Next Session

- `python3 the `scripts/artifact_deduplicator.py` section below --help` — Detect content in a handoff draft that should be referenced not duplicated
- `python3 the `scripts/handoff_template_generator.py` section below --help` — Generate a handoff document scaffold tailored to next-session focus
- `python3 the `scripts/skill_recommender.py` section below --help` — Recommend which skills the next session should use

## references/companion_tooling.md (inlined)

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

# Deduplication Discipline for Handoffs

This reference answers exactly one decision: **what counts as duplication, and how do we replace it with a reference?**

Pair with `scripts/artifact_deduplicator.py` for automated detection.

## Matt Pocock's Non-Negotiable Rule

> "Do not duplicate content already captured in other artifacts (PRDs, plans, ADRs, issues, commits, diffs). Reference them by path or URL instead."
>
> — Matt Pocock, handoff SKILL.md

This is the most violated rule in handoffs. Duplication is seductive — copying content into the handoff feels comprehensive. But it creates 4 problems.

## Why Duplication Is Bad

### Problem 1: Drift

The handoff drifts from the source. If the PRD updates, the handoff is now wrong. The next agent reads stale info and makes wrong decisions.

### Problem 2: Bloat

Handoffs grow unbounded. A 500-line handoff is unusable — the next agent skims it and misses critical context.

### Problem 3: Ownership

When the handoff has its own version of the PRD content, ownership becomes unclear. Which version is canonical?

### Problem 4: Erosion of upstream artifacts

If handoffs duplicate PRD content, the PRD itself stops getting updated — "we'll just put it in the handoff." The upstream artifact rots.

## Five Categories of Common Duplication (How `artifact_deduplicator.py` Detects)

### Category 1: PRD content

**Signals:** headers like "Problem statement", "Solution", "Success metrics", "Out of scope", "User stories", "Acceptance criteria"

**Fix:** Replace the section with a link to the PRD file.

**Before:**
```markdown
## Problem statement
Users complain about slow auth. We need to make it fast.

## Solution
Implement OAuth2 with refresh tokens.

## Success metrics
- Login p95 < 500ms
- 0 OAuth errors per 10k requests
```

**After:**
```markdown
## Context
See full PRD: [docs/prd/auth-refactor.md](docs/prd/auth-refactor.md)
```

### Category 2: ADR content

**Signals:** "Status:", "Decision:", "Consequences:", "Context:", "Alternatives considered"

**Fix:** Replace with a link to the ADR.

**Before:**
```markdown
## Status: Accepted
Decision: Use Auth0 over Okta.
Consequences: $200/month cost; faster integration.
```

**After:**
```markdown
## Decisions locked in
See [ADR-0042](docs/adr/0042-auth-provider.md)
```

### Category 3: Issue content

**Signals:** "Steps to reproduce", "Expected behavior", "Actual behavior", "Environment:"

**Fix:** Issue reference is enough.

**Before:**
```markdown
## Bug
### Steps to reproduce
1. Login
2. Wait 10 seconds
3. Re-login
### Expected behavior
Stay logged in.
### Actual behavior
Session expires.
```

**After:**
```markdown
## Active bug
[#142 — Session expires after 10 seconds](https://github.com/.../issues/142)
```

### Category 4: Commit-message style content

**Signals:** Conventional Commit prefixes (feat:, fix:, docs:, chore:, refactor:) with multi-line body

**Fix:** Replace with commit SHA + URL.

**Before:**
```markdown
## What was shipped
feat: add OAuth2 support
This change adds OAuth2 to the auth middleware.
- Added refresh token handling
- Added expiry check
```

**After:**
```markdown
## What was shipped
[abc1234](https://github.com/.../commit/abc1234) feat: add OAuth2 support
```

### Category 5: Long code blocks

**Signals:** code blocks >20 lines — usually duplicating checked-in code

**Fix:** Link to file + line range + commit SHA.

**Before:**
````markdown
## The fix
```python
def authenticate(token):
    # 30 lines of code...
```
````

**After:**
```markdown
## The fix
[src/auth.py:42-80 @ abc1234](https://github.com/.../blob/abc1234/src/auth.py#L42-L80)
```

## What's NOT Duplication

Some content should live in the handoff and only the handoff:

- **Synthesis** — your interpretation across multiple artifacts ("the PRD says X but the issue suggests Y; reconciling here")
- **Current state** — "as of this moment, branch X is at commit Y" (changes too fast to capture elsewhere)
- **Next-session-specific instruction** — the focus + prompts tailored to what comes next
- **Open decisions** — decisions not yet captured in any artifact (because they're still open)
- **Quick links** — paths/URLs are duplication-OK; they're indexes, not content

## The "Could the Next Agent Find This Themselves?" Test

For every paragraph in the handoff, ask:
1. Is this content captured in a referenceable artifact (PRD, ADR, issue, commit, code)?
2. If yes — replace with a reference. Duplication.
3. If no — keep it in the handoff. This is original synthesis.

## How `artifact_deduplicator.py` Helps

The tool scans for the 5 signal categories above and flags candidates. It does NOT delete or rewrite — it surfaces findings for human review. The handoff author makes the final call (sometimes context demands a brief restatement; the tool's "FAIL" verdict is advisory).

Verdict thresholds:
- 0 findings → CLEAN
- 1-3 findings → WARN (review; sometimes intentional)
- >3 findings → FAIL (probably duplicating; refactor before handing off)

## Anti-Patterns

1. **Copying PRD content "for convenience"** — convenience for whom? The next agent has the PRD link.
2. **"Quick summary" of an ADR** — if the ADR needs a summary, fix the ADR.
3. **Inline code dumps** — git is the source of truth; commit SHA + path is enough.
4. **Issue descriptions copy-pasted** — `#NNN` is enough.
5. **Recreating diff content** — `git diff` is the source.

## When This Reference Doesn't Help

- **Standalone documentation** — handoff dedup rules don't apply to docs meant as primary sources
- **Customer-facing summaries** — duplication may be necessary for accessibility
- **Audit trails** — sometimes you need a frozen copy of content at a point in time

---

**Source authorities (non-exhaustive):**

- **Matt Pocock — handoff** (https://github.com/mattpocock/skills/, MIT) — the no-duplication rule
- **Hunt & Thomas — "The Pragmatic Programmer"** (1999) — DRY (Don't Repeat Yourself)
- **Fowler, M. — "Refactoring"** (1999, 2018) — duplication as code smell
- **DocOps + Lean Documentation Movement** — references > copies; canonical sources
- **Karpathy, A. — LLM Wiki pattern** — persistent vault as canonical store; sessions reference it
- **Git as source of truth principle** — commits + diffs are the historical record
- **API Versioning patterns (Stripe, Twilio)** — canonical-source + reference pattern at API level

## references/handoff_structure.md (inlined)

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
