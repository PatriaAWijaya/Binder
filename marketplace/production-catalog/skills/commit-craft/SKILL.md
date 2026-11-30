---
name: commit-craft
description: "Turn a mix of changes into clean, reviewable commits with good messages, blocking staged secrets and .env files. Use whenever the user says commit this, wants to split work into commits, write a commit message, or is about to push."
argument-hint: "[repo path | diff file | commit range]"
license: MIT
metadata:
  version: 1.0.0
  build_pattern: "Three deterministic stdlib scripts over git (series planner, staged-secret gate, message and series linter) with blocking exit codes and git hooks; rules cited to Git SubmittingPatches, the Linux kernel patch guide, Google's Small CLs, Conventional Commits 1.0.0 and the OWASP Secrets Management Cheat Sheet"
  distinct_from: "changelog-generator (turns merged commits into release notes; this shapes the commits before they exist); pr-review-expert and code-reviewer (review a pushed change); git-worktree-manager (parallel branches); security-guidance (warns on risky code patterns while editing, not on secrets at commit time)"
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined further down as a section with the same name — read that section when the text says to read the file. Nothing was removed; only the file references were rewritten to point at the sections. To run a command that names an inlined file, save that section to the same relative path first.

Inlined files:
- `references/commit_series_design.md`
- `references/message_discipline.md`
- `references/secret_response.md`
- `assets/commit-craft-allow.example`
- `assets/hooks/commit-msg`
- `assets/hooks/pre-commit`
- `assets/hooks/pre-push`
- `assets/series_checklist.md`
- `scripts/commit_planner.py`
- `scripts/message_linter.py`
- `scripts/secret_gate.py`

Save the scripts together in one folder before running them.

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.



References to other skills (paths starting with `../` or naming another skill) are left as written; they resolve to that skill's own staged file in the catalog.


# Commit Craft

> **Portability:** 3 stdlib Python scripts that call `git` read-only. No network.
> **The scripts never stage, commit or push.** You do, one group at a time, after the gate passes.

Agents leave large mixed diffs: a feature, a reformat, a dependency bump and a
stray `.env`, all in one tree. Committed as one blob, that diff cannot be
reviewed, reverted or bisected. This skill turns it into a series where each
commit is one logical change, builds on its own, holds no secrets and says why.

## Workflow

```bash
# 1 - Plan: which commits, in which order, staged how?
python3 the `scripts/commit_planner.py` section below                 # working tree vs HEAD, untracked included
# 2 - For each group: stage exactly its files, then gate what is staged
git add -- <files of group N>                     # or git add -p for MIXED_FORMATTING files
python3 the `scripts/secret_gate.py` section below                     # blocks before the commit exists
# 3 - Write the message, lint it, commit
python3 the `scripts/message_linter.py` section below -m "<message>" --staged && git commit -m "<message>"
# 4 - Before push: the whole series, and proof every commit builds
python3 the `scripts/message_linter.py` section below --range @{upstream}..HEAD
git rebase -x "<test command>" @{upstream}
```

**Step 1** groups files: manifest with lockfile, pure moves, whitespace-only
files, each module's changes with their tests, then docs and CI. It holds back
`.env`, keys and tfstate (exit 4), flags files that mix formatting with real
hunks, and flags a move whose callers' import edits sit in another group, since
that commit would not build. It never picks feat vs fix: decide from what the change does.

**Step 2** scans only the added lines of what is staged: provider-shaped
tokens, high-entropy values assigned to key/secret/token/password, sensitive
files and conflict markers. Output is redacted. A false positive is waived in
`.commit-craft-allow` by fingerprint or path, with a reason.

**Step 3** blocks vague subjects ("fix", "update"), subjects over 72 characters,
no blank line after the subject, and a change of 40+ lines or 4+ files with no
body. It enforces Conventional Commits only if the repo already uses them.

**Step 4** also blocks fixup!/squash!/WIP commits and warns on duplicates and
revert pairs. Install the `assets/hooks/` section below to run steps 2 to 4 on every commit and push.

## Hard rules

- **Never `git add -A` or `git add .` on a mixed tree.** Stage each group by name or by hunk.
- **A blocked gate means no commit.** Remove the value and load it at runtime. Never `--no-verify`, never waive a real secret.
- **A pushed secret is rotated first.** Deleting it in a new commit leaves it in history (the `references/secret_response.md` section below).
- **Each commit builds.** Tests ride with their change; moves carry their callers.
- **The body says why.** The diff already says what.
- **Rewrite only unpushed history.** Rebasing or amending shared commits is the user's call.

## Scripts

| Script | Role | Exit codes |
|---|---|---|
| the `scripts/commit_planner.py` section below | Groups, order, staging commands, MOVE/MIXED/SIZE flags | 0 one commit · 2 split · 3 bad input · 4 secrets file held back |
| the `scripts/secret_gate.py` section below | Staged or range scan for credentials, sensitive files, conflict markers | 0 · 2 warnings · 3 · 4 blocked |
| the `scripts/message_linter.py` section below | One message (`-m`, `--message-file`) or a series (`--range`) | 0 · 2 warnings · 3 · 4 blocked |

All support `--help`, `--sample` and `--output json`.

## References and assets

- the `references/commit_series_design.md` section below: split, order and verify, with sources (7)
- the `references/message_discipline.md` section below: subject, why-body, breaking changes, trailers (7)
- the `references/secret_response.md` section below: what the gate catches, its limits, and the leak response order (7)
- the `assets/hooks/` section below: `pre-commit`, `commit-msg`, `pre-push`
- the `assets/commit-craft-allow.example` section below: waiver format
- the `assets/series_checklist.md` section below: pre-push sign-off

## references/commit_series_design.md (inlined)

# Commit series design: split, order, verify

A commit series is read three times: by the reviewer before merge, by `git bisect`
when something breaks, and by whoever runs `git blame` on a line a year later.
All three want the same thing: one logical change per commit, in an order where
every commit still builds.

## The rules and where they come from

| Rule | Source | Confidence |
|---|---|---|
| One logical change per commit | Git `SubmittingPatches`: "Make separate commits for logically separate changes." Linux kernel: "Separate each logical change into a separate patch." | High: primary project docs |
| Every commit builds and runs | Kernel: "take special care to ensure that the kernel builds and runs properly after each patch in the series", because `git bisect` may stop at any commit | High |
| Refactors apart from behaviour changes | Google eng-practices, *Small CLs*: "It's usually best to do refactorings in a separate CL from feature changes or bug fixes." Small local cleanups may stay | High |
| Tests ride with the code they test | Google, *Small CLs*: "CLs should include related test code." Independent test changes may land first | High |
| Whitespace and reformatting in their own commit | OpenStack *GitCommitMessages* lists mixing whitespace changes with functional code as a bad practice; it hides the real change in the diff | Moderate: one large project's convention, widely copied |
| Size: about 100 lines is reasonable, 1,000 usually too large | Google, *Small CLs*; the reviewer's judgment decides | Moderate: a guideline, not a law |

## The order commit_planner.py proposes, and why

1. **Dependencies** (manifest with its lockfile). Later commits import the new package; if it lands last, every commit before it fails to build. Never split a lockfile from its manifest.
2. **Pure moves.** Git's rename detection works best when a move carries no edits, so the history shows a rename instead of a delete and an add. A move must carry the import updates of its callers (`MOVE_NEEDS_CALLERS`), or the build breaks at that commit.
3. **Formatting.** Once it is in, the following diffs show only real changes.
4. **Behaviour changes by module**, each with its tests.
5. **Tests without a changed source sibling**, docs, CI.

The planner cannot read intent. It never chooses feat or fix, and it cannot tell
two unrelated fixes in the same file apart. That is what `git add -p` is for.

## Failure modes on both sides

- **Under-splitting:** one commit with a long message covering five changes. Revert and bisect then take all five or none.
- **Over-splitting:** a change cut so fine that no commit can be reviewed alone: a function in one commit, its only caller in the next, its test in a third. Each commit must make sense, and build, by itself. `TOO_MANY_GROUPS` warns when a plan passes `--max-groups`.
- **Test-later commits:** "add tests" as the last commit means every earlier commit is untested at bisect time.
- **Fixup debris:** `fixup!`, `squash!` and WIP commits pushed for review. Run `git rebase -i --autosquash <upstream>` first.

## Proving each commit builds

```bash
git rebase -x "npm test" origin/main      # runs the command after each commit; stops at the first failure
```

`git rebase --exec` replays the series and runs the command at every commit
(see `git-rebase`, `--exec`). Do it on unpushed work only: rewriting commits
others already pulled is a separate decision.

## Sources

1. Git project, *SubmittingPatches*. https://git-scm.com/docs/SubmittingPatches
2. Linux kernel, *Submitting patches: the essential guide*. https://www.kernel.org/doc/html/latest/process/submitting-patches.html
3. Google, *Engineering Practices: Small CLs*. https://google.github.io/eng-practices/review/developer/small-cls.html
4. OpenStack, *Git Commit Good Practice*. https://wiki.openstack.org/wiki/GitCommitMessages
5. Git, `git-rebase` (`--exec`, `--autosquash`). https://git-scm.com/docs/git-rebase
6. Git, `git-bisect`. https://git-scm.com/docs/git-bisect
7. Git, `git-add` (`--patch`). https://git-scm.com/docs/git-add

## references/message_discipline.md (inlined)

# Commit messages: subject, why, trailers

The diff shows what changed. The message exists for what the diff cannot show:
why the change was needed, why this approach, and what it is safe to assume.

## Subject

- **Imperative mood.** Git: "Describe your changes in imperative mood, e.g. 'make xyzzy do frotz' instead of '[This patch] makes xyzzy do frotz'." The kernel guide says the same. Test: the subject completes "If applied, this commit will …" (Beams).
- **Short.** Git `SubmittingPatches`: "50 characters is the soft limit" and skip the full stop. `message_linter.py` warns past 50 for plain subjects and blocks past 72, the width where many tools truncate. For Conventional Commits it checks 72 only, since the prefix spends part of the budget.
- **Specific.** "fix", "update", "address review comments" give bisect and blame nothing. They block.
- **Area prefix.** Git's own project uses `area: description`. Conventional Commits formalise it as `type(scope): description`. Use what the repo already uses: `--convention auto` enforces Conventional Commits only when at least 60% of the last 50 subjects follow it.

## Body: the why

Git `SubmittingPatches` says the body should explain:

1. the problem: what is wrong with the current code without the change;
2. why the result is better with the change;
3. alternatives considered and discarded, if any.

A body that lists the touched files repeats the diff (`BODY_LISTS_FILES`). A body
for a large change is not optional: `BODY_MISSING` blocks when a commit reaches
`--body-lines` (40) changed lines or `--body-files` (4) files. Dependency bumps,
formatting, docs, tests, CI and reverts are exempt.

`WHY_MISSING` looks for words that usually carry a reason (because, so that,
previously, fails, `#123`). It is a heuristic, so it only warns. A body can
explain why with none of those words, and a body full of them can still say
nothing.

Example:

```
fix(invoices): reject two-letter currency codes at the API

Invoices with a two-letter currency code reached the ledger and failed
at month-end close, because validate() only checked the total. The
schema rejects them at the boundary, where the caller can still fix
the request.

Refs #412
```

## Breaking changes and trailers

- Conventional Commits 1.0.0: a breaking change is marked with `!` before the colon, or a footer `BREAKING CHANGE: <description>` (uppercase). `BREAKING_UNMARKED` warns when the body says "breaking" without either.
- The spec itself defines only `feat` and `fix`. `build`, `chore`, `ci`, `docs`, `style`, `refactor`, `perf` and `test` come from the commitlint convention it cites; pass `--types` for a repo with its own list.
- Trailers (`Refs:`, `Co-authored-by:`, `Signed-off-by:`) go in the last paragraph, `Key: value` per line (`git interpret-trailers`). The linter exempts them from wrapping.

## Sources

1. Git project, *SubmittingPatches*. https://git-scm.com/docs/SubmittingPatches
2. Git, `git-commit`, DISCUSSION. https://git-scm.com/docs/git-commit
3. Linux kernel, *Submitting patches*. https://www.kernel.org/doc/html/latest/process/submitting-patches.html
4. Chris Beams, *How to Write a Git Commit Message*. https://cbea.ms/git-commit/
5. Tim Pope, *A Note About Git Commit Messages* (2008). https://tbaggery.com/2008/04/19/a-note-about-git-commit-messages.html
6. *Conventional Commits 1.0.0*. https://www.conventionalcommits.org/en/v1.0.0/
7. Git, `git-interpret-trailers`. https://git-scm.com/docs/git-interpret-trailers

## references/secret_response.md (inlined)

# Secrets at commit time, and what to do when one got out

A secret is cheapest to stop before the commit exists. After a push it is in
every clone, fork and CI cache, and deleting it in a later commit removes it from
nothing but the tip.

## What secret_gate.py checks

Only lines the commit **adds**, plus the names of staged files:

| Code | What | Why it blocks |
|---|---|---|
| `SECRET` | provider-shaped tokens: AWS access key ids, GitHub/GitLab tokens, Slack tokens and webhooks, Stripe live keys, Google API keys, Anthropic/OpenAI keys, npm/PyPI tokens, private key blocks, JWTs, passwords in URLs | These shapes are rarely anything else |
| `GENERIC_SECRET` | `api_key`/`secret`/`token`/`password` assigned a literal of 16+ characters with Shannon entropy ≥ 3.5 bits/char | Catches in-house keys; placeholders such as `changeme`, `<token>`, `${VAR}` and environment reads are skipped |
| `SENSITIVE_FILE` | `.env` (but not `.env.example`), `*.pem`, `*.key`, keystores, SSH keys, `credentials.json`, `.netrc`, `*.tfstate` | Terraform state stores secrets in plain text |
| `CONFLICT_MARKER` | `<<<<<<<` / `>>>>>>>` | A broken file, not a secret, but just as certainly unwanted |

It warns on debugger leftovers and large files. Matches are printed redacted, and
the allowlist stores a hash, so neither the output nor the allowlist leaks the value.

**Measured (October 2026).** On 174,018 lines added to this repository over four
months, the gate raised 7 blocking findings: all were deliberate fake keys in
fixtures or examples, which a path waiver covers. On a 13-file set of synthetic
secrets in YAML, JSON, .env, Dockerfile, shell, Terraform, Go, Python and JS, it
caught 11 on the first run and 12 after unquoted config values were added; the
miss is a low-entropy password (`Winter2024!`), which no pattern gate catches
reliably.

**Limits, stated plainly.** It is pattern matching: it misses secrets with no
known shape and low-entropy passwords, and it cannot tell a live key from a
revoked one. It is a gate at the point of commit, not an audit of history. For a
deeper scan of history, an open-source scanner such as gitleaks (MIT) or Yelp's
detect-secrets (which OWASP names) does more.

## Waiving a false positive

Add a line to `.commit-craft-allow` at the repo root, with a reason of at least
10 characters. An entry without one is ignored.

```
3f9a0c1e5b7d2a44  documented example key from the vendor's public test docs
path:tests/fixtures/certs/*  throwaway certs generated for TLS tests, never deployed
```

Never waive to get a commit through. If the value is real, the waiver puts it in history.

## When a secret has already been committed

Order matters:

1. **Revoke or rotate it first.** OWASP: "Keys that were exposed should undergo immediate revocation", then a replacement is issued. GitHub's guide on removing sensitive data says the same, and that once the secret is revoked or rotated, rewriting history "may not be warranted".
2. **Only then consider rewriting history** with `git filter-repo` (GitHub recommends it; `--sensitive-data-removal` needs 2.47+). A rewrite of a shared branch changes every later commit id and needs everyone to re-clone, so it is a team decision.
3. **Check where else it went:** CI logs, build artifacts, forks, chat pastes.
4. **Add the gate** (`assets/hooks/pre-commit`) so the next one stops at the keyboard.

Not yet pushed? `git reset --soft HEAD~1` (or an interactive rebase on local
commits), remove the value, and commit again. Rotate anyway if it was ever in a
shared place such as a CI run or a screen share.

## Sources

1. OWASP, *Secrets Management Cheat Sheet* (8.1 detection before commit; 9.2 revocation and rotation). https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html
2. GitHub Docs, *Removing sensitive data from a repository*. https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository
3. MITRE, *CWE-798: Use of Hard-coded Credentials*. https://cwe.mitre.org/data/definitions/798.html
4. Git, `githooks` (pre-commit, commit-msg, pre-push). https://git-scm.com/docs/githooks
5. git-filter-repo (MIT). https://github.com/newren/git-filter-repo
6. gitleaks (MIT). https://github.com/gitleaks/gitleaks
7. Yelp, detect-secrets (Apache-2.0). https://github.com/Yelp/detect-secrets

## assets/commit-craft-allow.example (inlined)

```text
# .commit-craft-allow — waivers for secret_gate.py, at the repo root.
# Every line needs a reason of at least 10 characters; a line without one is ignored.
#
# <fingerprint printed by secret_gate.py>  <reason>
# path:<glob>                              <reason>

3f9a0c1e5b7d2a44  documented example key copied from the vendor's public test docs
path:tests/fixtures/certs/*  throwaway certificates generated for the TLS tests, never deployed
```

## assets/hooks/commit-msg (inlined)

```text
#!/bin/sh
# commit-craft commit-msg hook: block vague subjects and large changes with no "why".
# Install: cp commit-msg .git/hooks/commit-msg && chmod +x .git/hooks/commit-msg
SCRIPTS="${COMMIT_CRAFT_SCRIPTS:-$HOME/.claude/skills/commit-craft/scripts}"
if [ ! -f "$SCRIPTS/message_linter.py" ]; then
  echo "commit-craft: message_linter.py not found in $SCRIPTS; set COMMIT_CRAFT_SCRIPTS" >&2
  exit 1
fi
python3 "$SCRIPTS/message_linter.py" --message-file "$1" --staged
status=$?
[ "$status" -eq 0 ] || [ "$status" -eq 2 ] || exit 1
```

## assets/hooks/pre-commit (inlined)

```text
#!/bin/sh
# commit-craft pre-commit hook: refuse to commit staged secrets.
# Install: cp pre-commit .git/hooks/pre-commit && chmod +x .git/hooks/pre-commit
# Set COMMIT_CRAFT_SCRIPTS to the skill's scripts/ folder (or edit the default below).
SCRIPTS="${COMMIT_CRAFT_SCRIPTS:-$HOME/.claude/skills/commit-craft/scripts}"
if [ ! -f "$SCRIPTS/secret_gate.py" ]; then
  echo "commit-craft: secret_gate.py not found in $SCRIPTS; set COMMIT_CRAFT_SCRIPTS" >&2
  exit 1
fi
python3 "$SCRIPTS/secret_gate.py"
status=$?
# 2 = warnings only: let the commit through
[ "$status" -eq 0 ] || [ "$status" -eq 2 ] || exit 1
```

## assets/hooks/pre-push (inlined)

```text
#!/bin/sh
# commit-craft pre-push hook: lint the series and re-scan it for secrets before it leaves the machine.
# Install: cp pre-push .git/hooks/pre-push && chmod +x .git/hooks/pre-push
SCRIPTS="${COMMIT_CRAFT_SCRIPTS:-$HOME/.claude/skills/commit-craft/scripts}"
zero=0000000000000000000000000000000000000000
fail=0
while read -r local_ref local_sha remote_ref remote_sha; do
  [ "$local_sha" = "$zero" ] && continue                  # deleting a branch
  if [ "$remote_sha" = "$zero" ]; then
    base=$(git merge-base "$local_sha" "@{upstream}" 2>/dev/null || git merge-base "$local_sha" origin/HEAD 2>/dev/null)
    if [ -z "$base" ]; then echo "commit-craft: no upstream to compare $local_ref with; skipping" >&2; continue; fi
  else
    base=$remote_sha
  fi
  [ "$base" = "$local_sha" ] && continue
  python3 "$SCRIPTS/secret_gate.py" --range "$base..$local_sha"
  s=$?; [ "$s" -eq 0 ] || [ "$s" -eq 2 ] || fail=1
  python3 "$SCRIPTS/message_linter.py" --range "$base..$local_sha"
  s=$?; [ "$s" -eq 0 ] || [ "$s" -eq 2 ] || fail=1
done
exit $fail
```

## assets/series_checklist.md (inlined)

# Commit series checklist (before push)

Branch: ________________   Upstream: ________________   Date: ________

## Plan
- [ ] `commit_planner.py` run; verdict: ______ ; commits planned: ____
- [ ] No DO_NOT_COMMIT files staged; `.gitignore` updated where needed
- [ ] Moves carry their callers' import edits (no MOVE_NEEDS_CALLERS left)
- [ ] Formatting is its own commit; mixed files were staged with `git add -p`
- [ ] Each behaviour change carries its tests

## Gate
- [ ] `secret_gate.py` clean (or WARN only) for every commit
- [ ] Every waiver in `.commit-craft-allow` names a reason a reviewer would accept
- [ ] Anything that was ever pushed or shared and looked like a secret has been rotated

## Messages
- [ ] `message_linter.py --range <upstream>..HEAD` has no BLOCKER
- [ ] Every commit over ~40 lines says why in its body
- [ ] No fixup!/squash!/WIP commits left (`git rebase -i --autosquash <upstream>`)

## Proof
- [ ] `git rebase -x "<test command>" <upstream>` passed at every commit

Signed off by: ________________ (a person, not the agent)

## scripts/commit_planner.py (inlined — save as commit_planner.py to run)

```python
#!/usr/bin/env python3
"""Turn a tangled working tree into a planned commit series a reviewer can read one commit at a time.

Reads `git diff HEAD` plus untracked files by default, or a unified diff file.
Each changed file gets a role from its path and its hunks, then files are grouped
into commits in an order where each one should still build:

  1 build      manifests and their lockfiles together            build(deps)
  2 move       pure renames (100% similar), apart from edits    refactor
  3 style      files whose every hunk is whitespace-only         style
  4 change     a source file with its changed test is one commit;
               other source is grouped by module                 feat|fix|refactor (you decide)
  5 test       tests with no changed source sibling              test
  6 docs       documentation                                     docs
  7 ci         pipelines                                         ci

Flags
  DO_NOT_COMMIT      .env, keys, tfstate: left out of every group              BLOCKER
  MIXED_FORMATTING   whitespace-only and real hunks in one file: git add -p    WARN
  OVERSIZED_GROUP    a group over --max-lines changed lines: split it by hunk  WARN
  TOO_MANY_GROUPS    more than --max-groups commits: merge related modules     WARN
  GENERATED          build output or minified files: should they be in git?   WARN
  MOVE_NEEDS_CALLERS a move whose callers' import edits sit in another group   WARN

The planner cannot know intent: it never picks feat vs fix, and it cannot prove
each commit builds. Run your tests at every commit before pushing
(`git rebase -x "<test command>" <upstream>`). Deterministic, stdlib only.
"""
import argparse
import json
import os
import re
import subprocess
import sys

EXIT = {"SINGLE": 0, "SPLIT": 2, "BAD_INPUT": 3, "BLOCKED": 4}
ORDER = ["build", "move", "style", "change", "test", "docs", "ci", "config", "generated"]
TYPE = {"build": "build(deps)", "move": "refactor", "style": "style", "change": "feat|fix|refactor",
        "test": "test", "docs": "docs", "ci": "ci", "config": "chore", "generated": "chore"}

LOCK_OR_MANIFEST = re.compile(
    r"(^|/)(package(-lock)?\.json|npm-shrinkwrap\.json|yarn\.lock|pnpm-lock\.yaml|bun\.lockb?|poetry\.lock|Pipfile(\.lock)?|"
    r"pyproject\.toml|uv\.lock|[\w.-]+\.lock|requirements[\w.-]*\.(txt|in|lock)|setup\.(py|cfg)|Cargo\.(toml|lock)|go\.(mod|sum)|"
    r"Gemfile(\.lock)?|composer\.(json|lock)|pom\.xml|build\.gradle(\.kts)?|gradle\.lockfile|pubspec\.(yaml|lock)|"
    r"Package\.resolved|mix\.(exs|lock))$")
CI = re.compile(r"(^|/)(\.github/workflows/|\.gitlab-ci\.yml$|Jenkinsfile$|\.circleci/|azure-pipelines\.ya?ml$|\.buildkite/|bitbucket-pipelines\.yml$)")
DOCS = re.compile(r"(\.(md|mdx|rst|adoc|txt)$|(^|/)docs?/)", re.I)
TEST = re.compile(r"((^|/)(tests?|__tests__|spec|specs|e2e)/|(^|/)test_[^/]+\.py$|_test\.(py|go|rb|exs?)$|\.(test|spec)\.[jt]sx?$|Tests?\.(java|kt|cs|swift)$|__snapshots__/)")
GENERATED = re.compile(r"((^|/)(dist|build|out|target|coverage|\.next)/|\.min\.(js|css)$|\.pb\.go$|_pb2\.py$|\.map$)")
CONFIG = re.compile(r"(^|/)\.[\w.-]+$|(^|/)[\w.-]+\.(ya?ml|toml|ini|cfg|conf)$")
DO_NOT_COMMIT = re.compile(r"((^|/)\.env(\.[\w-]+)?$|\.(pem|key|p12|pfx|jks|keystore|kdbx)$|(^|/)id_(rsa|dsa|ecdsa|ed25519)$|\.tfstate(\.backup)?$)")
SAFE_ENV = re.compile(r"\.(example|sample|template|dist|defaults?)$", re.I)
TEST_STEM = [re.compile(p) for p in (r"^test_(.+)$", r"^(.+)_test$", r"^(.+)\.(?:test|spec)$", r"^(.+?)Tests?$")]

SAMPLE_DIFF = """diff --git a/package.json b/package.json
--- a/package.json
+++ b/package.json
@@ -10,1 +10,2 @@
+    "zod": "^3.23.8",
diff --git a/package-lock.json b/package-lock.json
--- a/package-lock.json
+++ b/package-lock.json
@@ -100,0 +101,12 @@
+    "node_modules/zod": {
+      "version": "3.23.8",
+      "resolved": "https://registry.npmjs.org/zod/-/zod-3.23.8.tgz",
+      "integrity": "sha512-placeholder",
+      "license": "MIT"
+    },
+    "x": 1,
+    "y": 2,
+    "z": 3,
+    "w": 4,
+    "v": 5,
+    "u": 6
diff --git a/src/utils/format.ts b/src/lib/format.ts
similarity index 100%
rename from src/utils/format.ts
rename to src/lib/format.ts
diff --git a/src/invoices/validate.ts b/src/invoices/validate.ts
--- a/src/invoices/validate.ts
+++ b/src/invoices/validate.ts
@@ -1,4 +1,4 @@
-import {fmt} from '../utils/format'
+import {fmt} from '../lib/format'
@@ -20,3 +20,9 @@
-export function validate(inv) { return inv.total > 0 }
+export const InvoiceSchema = z.object({ total: z.number().positive(), currency: z.string().length(3) })
+export function validate(inv) {
+  const r = InvoiceSchema.safeParse(inv)
+  if (!r.success) throw new ValidationError(r.error)
+  return true
+}
diff --git a/src/invoices/validate.test.ts b/src/invoices/validate.test.ts
--- a/src/invoices/validate.test.ts
+++ b/src/invoices/validate.test.ts
@@ -5,0 +6,6 @@
+it('rejects a three-letter currency typo', () => {
+  expect(() => validate({ total: 5, currency: 'EU' })).toThrow(ValidationError)
+})
+it('accepts a valid invoice', () => {
+  expect(validate({ total: 5, currency: 'EUR' })).toBe(true)
+})
diff --git a/src/auth/session.ts b/src/auth/session.ts
--- a/src/auth/session.ts
+++ b/src/auth/session.ts
@@ -40,3 +40,3 @@
-  if(expired){
+  if (expired) {
@@ -60,1 +60,2 @@
-  return refresh(token)
+  if (!token) return null
+  return refresh(token)
diff --git a/src/api/routes.ts b/src/api/routes.ts
--- a/src/api/routes.ts
+++ b/src/api/routes.ts
@@ -1,3 +1,3 @@
-const  a = 1
+const a = 1
diff --git a/README.md b/README.md
--- a/README.md
+++ b/README.md
@@ -30,0 +31,2 @@
+Invoices are validated with a schema; a bad currency code now fails with a ValidationError.
+
diff --git a/.github/workflows/ci.yml b/.github/workflows/ci.yml
--- a/.github/workflows/ci.yml
+++ b/.github/workflows/ci.yml
@@ -12,1 +12,1 @@
-      node-version: 18
+      node-version: 20
diff --git a/.env.local b/.env.local
new file mode 100644
--- /dev/null
+++ b/.env.local
@@ -0,0 +1 @@
+STRIPE_KEY=placeholder
"""


def parse_diff(text):
    files, cur = [], None
    for raw in text.splitlines():
        if raw.startswith("diff --git "):
            m = re.match(r"diff --git a/(.+?) b/(.+)$", raw)
            cur = {"path": m.group(2) if m else raw.split()[-1], "old_path": m.group(1) if m else None,
                   "hunks": [], "rename": False, "similarity": None, "new": False, "deleted": False, "binary": False}
            files.append(cur)
        elif cur is None:
            continue
        elif raw.startswith("similarity index"):
            cur["similarity"] = int(re.sub(r"\D", "", raw) or 0)
        elif raw.startswith("rename to "):
            cur["rename"], cur["path"] = True, raw[len("rename to "):]
        elif raw.startswith("new file mode"):
            cur["new"] = True
        elif raw.startswith("deleted file mode"):
            cur["deleted"] = True
        elif raw.startswith("Binary files"):
            cur["binary"] = True
        elif raw.startswith("@@"):
            cur["hunks"].append({"add": [], "del": []})
        elif raw.startswith(("+++", "---")):
            continue
        elif cur["hunks"] and raw.startswith("+"):
            cur["hunks"][-1]["add"].append(raw[1:])
        elif cur["hunks"] and raw.startswith("-"):
            cur["hunks"][-1]["del"].append(raw[1:])
    return files


def whitespace_only(hunk):
    squash = lambda lines: "".join("".join(l.split()) for l in lines)
    return bool(hunk["add"] or hunk["del"]) and squash(hunk["add"]) == squash(hunk["del"])


def stem(path):
    base = os.path.basename(path)
    return base.split(".")[0] if not re.search(r"\.(test|spec)\.", base) else base.rsplit(".", 1)[0]


def tested_stem(path):
    s = stem(path)
    for rx in TEST_STEM:
        m = rx.match(s)
        if m:
            return m.group(1).lower()
    return None


def module_of(path, depth):
    parts = path.split("/")[:-1]
    return "/".join(parts[:depth]) or "(root)"


def classify(f):
    p = f["path"]
    churn = sum(len(h["add"]) + len(h["del"]) for h in f["hunks"])
    f["lines"] = churn
    if DO_NOT_COMMIT.search(p) and not SAFE_ENV.search(p):
        return "do_not_commit"
    if f["rename"] and (f["similarity"] or 0) == 100 and not f["hunks"]:
        return "move"
    if GENERATED.search(p):
        return "generated"
    if LOCK_OR_MANIFEST.search(p):
        return "build"
    if CI.search(p):
        return "ci"
    if TEST.search(p):
        return "test"
    if DOCS.search(p):
        return "docs"
    ws = [whitespace_only(h) for h in f["hunks"]]
    f["mixed_formatting"] = bool(ws) and any(ws) and not all(ws)
    if ws and all(ws):
        return "style"
    if CONFIG.search(p):
        return "config"
    return "change"


def plan(files, depth=2, max_lines=400, max_groups=7):
    groups, flags, held = {}, [], []
    for f in files:
        role = classify(f)
        f["role"] = role
        if role == "do_not_commit":
            held.append(f["path"])
            flags.append({"code": "DO_NOT_COMMIT", "severity": "BLOCKER", "file": f["path"],
                          "detail": "secrets file: add it to .gitignore; it is left out of every group"})
            continue
        key = (role, module_of(f["path"], depth)) if role == "change" else (role, "")
        groups.setdefault(key, []).append(f)
        if f.get("mixed_formatting"):
            flags.append({"code": "MIXED_FORMATTING", "severity": "WARN", "file": f["path"],
                          "detail": "whitespace-only hunks next to real ones: stage with `git add -p` and commit the reformat as style first"})
        if role == "generated":
            flags.append({"code": "GENERATED", "severity": "WARN", "file": f["path"],
                          "detail": "build output or minified file: commit it only if the repo deliberately tracks it"})

    # tests ride with the source they test
    sources = {}
    for (role, mod), fs in groups.items():
        if role == "change":
            for f in fs:
                sources.setdefault(stem(f["path"]).lower(), (role, mod))
    # a source file with its own changed test is a unit of change: it gets its own commit
    for f in list(groups.get(("test", ""), [])):
        target = sources.get(tested_stem(f["path"]) or "")
        if not target:
            continue
        src = next(g for g in groups[target] if stem(g["path"]).lower() == tested_stem(f["path"]))
        unit = ("change", target[1] + "::" + stem(src["path"]))
        groups[("test", "")].remove(f)
        if src in groups[target]:
            groups[target].remove(src)
            groups.setdefault(unit, []).append(src)
        groups.setdefault(unit, []).append(f)
        f["attached"] = True
    groups = {k: v for k, v in groups.items() if v}

    # a move commit that leaves callers importing the old path breaks the build at that commit
    for f in files:
        if f.get("role") != "move" or not f.get("old_path"):
            continue
        old = re.sub(r"\.[^./]+$", "", f["old_path"])
        tail = "/".join(old.split("/")[-2:])
        needles = {old, tail, old.replace("/", "."), tail.replace("/", ".")}  # path and dotted (Python, Java) imports
        callers = [g["path"] for g in files if g is not f and any(
            n in line for h in g["hunks"] for line in h["del"] for n in needles)]
        if callers:
            flags.append({"code": "MOVE_NEEDS_CALLERS", "severity": "WARN", "file": f["path"],
                          "detail": "callers still import the old path in this commit; stage their import hunks with the move "
                                    "(`git add -p` " + " ".join(callers) + ") or the build breaks between commits"})

    ordered = sorted(groups.items(), key=lambda kv: (ORDER.index(kv[0][0]), kv[0][1]))
    out = []
    for i, ((role, mod), fs) in enumerate(ordered, 1):
        lines = sum(f["lines"] for f in fs)
        base_mod = mod.split("::")[0]
        scope = base_mod.split("/")[-1] if role == "change" and base_mod != "(root)" else ""
        typ = TYPE[role]
        whole, stage = [], []
        for f in fs:
            if f.get("mixed_formatting"):
                stage.append(f"git add -p -- {f['path']}")
            elif f["rename"] and f.get("old_path"):
                whole += [f["old_path"], f["path"]]
            else:
                whole.append(f["path"])
        if whole:
            stage.insert(0, "git add -A -- " + " ".join(whole) if any(f["rename"] for f in fs) else "git add -- " + " ".join(whole))
        g = {"n": i, "role": role, "module": mod or None, "type": typ,
             "subject_stub": f"{typ.split('|')[0] if role != 'change' else '<feat|fix|refactor>'}{'(' + scope + ')' if scope else ''}: <why, in the imperative>",
             "files": [{"path": f["path"], "lines": f["lines"], "with_source": bool(f.get("attached"))} for f in fs],
             "lines": lines, "stage": stage}
        if lines > max_lines:
            flags.append({"code": "OVERSIZED_GROUP", "severity": "WARN", "group": i,
                          "detail": f"{lines} changed lines (> {max_lines}): split by hunk with `git add -p` or by sub-feature"})
        out.append(g)
    if len(out) > max_groups:
        flags.append({"code": "TOO_MANY_GROUPS", "severity": "WARN",
                      "detail": f"{len(out)} commits (> {max_groups}): merge modules that only make sense together; each commit must still be reviewable alone"})
    return out, flags, held


def git(args):
    proc = subprocess.run(["git", *args], capture_output=True, text=True, errors="replace")
    if proc.returncode != 0:
        raise RuntimeError(proc.stderr.strip() or f"git {' '.join(args)} failed")
    return proc.stdout


def working_tree_diff():
    """git diff HEAD plus untracked files; a plain `mv` (delete + untracked copy) is reported as a rename."""
    deleted = {}
    for path in git(["diff", "HEAD", "--name-only", "--diff-filter=D"]).splitlines():
        try:
            deleted[git(["show", f"HEAD:{path}"])] = path
        except RuntimeError:
            pass
    untracked, renames = [], []
    for path in git(["ls-files", "--others", "--exclude-standard"]).splitlines():
        try:
            with open(path, encoding="utf-8", errors="replace") as fh:
                body = fh.read()
        except OSError:
            body = ""
        if body in deleted:
            renames.append((deleted.pop(body), path))
        else:
            untracked.append((path, body.splitlines()))
    exclude = [f":(exclude){old}" for old, _ in renames]
    text = git(["diff", "HEAD", "--no-color", "--no-ext-diff", "-M", "-U0", "--", ".", *exclude])
    for old, new in renames:
        text += f"diff --git a/{old} b/{new}\nsimilarity index 100%\nrename from {old}\nrename to {new}\n"
    for path, body in untracked:
        text += f"diff --git a/{path} b/{path}\nnew file mode 100644\n--- /dev/null\n+++ b/{path}\n@@ -0,0 +1,{len(body)} @@\n"
        text += "".join(f"+{l}\n" for l in body)
    return text


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0],
                                 epilog="Exit codes: 0 one coherent commit · 2 split proposed · 3 bad input · 4 secrets file in the tree",
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    src = ap.add_mutually_exclusive_group()
    src.add_argument("--diff", help="unified diff file ('-' for stdin) instead of the working tree")
    src.add_argument("--sample", action="store_true", help="plan a built-in tangled diff")
    ap.add_argument("--depth", type=int, default=2, help="path depth that defines a module (default 2: src/invoices)")
    ap.add_argument("--max-lines", type=int, default=400, help="flag a group above this many changed lines")
    ap.add_argument("--max-groups", type=int, default=7, help="flag a plan with more commits than this")
    ap.add_argument("--output", choices=["text", "json"], default="text")
    a = ap.parse_args(argv)
    try:
        if a.sample:
            text = SAMPLE_DIFF
        elif a.diff:
            text = sys.stdin.read() if a.diff == "-" else open(a.diff, encoding="utf-8", errors="replace").read()
        else:
            text = working_tree_diff()
    except (OSError, RuntimeError) as exc:
        print(f"BAD_INPUT: {exc}", file=sys.stderr)
        return EXIT["BAD_INPUT"]
    files = parse_diff(text)
    if not files:
        print("BAD_INPUT: no changes to plan", file=sys.stderr)
        return EXIT["BAD_INPUT"]
    groups, flags, held = plan(files, a.depth, a.max_lines, a.max_groups)
    verdict = "BLOCKED" if held else ("SPLIT" if len(groups) > 1 else "SINGLE")
    result = {"verdict": verdict, "files": len(files), "commits": len(groups), "groups": groups,
              "held_back": held, "flags": flags,
              "verify": "git rebase -x '<your test command>' <upstream>  # runs the tests at every commit"}
    if a.output == "json":
        print(json.dumps(result, indent=2))
        return EXIT[verdict]
    print(f"{verdict}: {len(files)} files -> {len(groups)} commit(s)" + (f"; {len(held)} file(s) held back" if held else ""))
    for g in groups:
        print(f"\n[{g['n']}] {g['subject_stub']}   ({g['lines']} lines)")
        for f in g["files"]:
            print(f"     {f['path']}" + ("   (test for this change)" if f["with_source"] else ""))
        for s in g["stage"]:
            print(f"     $ {s}")
    if flags:
        print("\nFlags")
        for fl in flags:
            where = fl.get("file") or (f"group {fl['group']}" if fl.get("group") else "plan")
            print(f"  {fl['severity']:7} {fl['code']:18} {where}: {fl['detail']}")
    print("\nPick feat, fix or refactor from what each change does; the planner cannot. "
          "Before pushing, run the tests at every commit:\n  " + result["verify"])
    return EXIT[verdict]


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/message_linter.py (inlined — save as message_linter.py to run)

```python
#!/usr/bin/env python3
"""Lint commit messages, one at a time (commit-msg hook) or as a series before push.

A good series reads as a story a reviewer and a future `git blame` can follow:
each subject says what the commit does in the imperative, and each non-trivial
commit says WHY in its body, because the diff already shows what.

Per message
  EMPTY                no subject                                             BLOCKER
  NO_BLANK_LINE        line 2 is not blank, so tools merge it into the subject BLOCKER
  SUBJECT_TOO_LONG     subject over 72 chars (over 50 warns, plain style only) BLOCKER
  VAGUE_SUBJECT        "fix", "update", "wip", "address review comments"...    BLOCKER
  BODY_MISSING         a change of --body-lines lines or --body-files files
                       or more with no body explaining why                    BLOCKER
  CONVENTIONAL_FORMAT  type(scope)!: description, when the repo uses it       BLOCKER
  NOT_IMPERATIVE       "Added", "Fixes", "Updating" instead of "Add", "Fix"   WARN
  TRAILING_PERIOD      subject ends with a period                             WARN
  WHY_MISSING          body names no reason (because, so that, previously...)  WARN
  BODY_LISTS_FILES     body is mostly file names: the diff already says that   WARN
  BREAKING_UNMARKED    body says "breaking" but no ! or BREAKING CHANGE: footer WARN
  BODY_LINE_LONG       body line over 72 chars (URLs, code and trailers exempt) WARN

Series (--range)
  FIXUP_PENDING        fixup!/squash!/amend! or WIP left in: autosquash first  BLOCKER
  DUPLICATE_SUBJECT    two commits with the same subject                      WARN
  REVERT_PAIR          a commit and its revert in the same push: drop both    WARN
  OVERSIZED_COMMIT     one commit over --max-lines changed lines              WARN

--convention auto (default) enforces Conventional Commits only when most recent
subjects on HEAD already follow it: match the repo, do not impose a style.
WHY_MISSING is a keyword heuristic and only warns. Deterministic, stdlib only.
"""
import argparse
import json
import re
import subprocess
import sys

EXIT = {"CLEAN": 0, "FINDINGS": 2, "BAD_INPUT": 3, "BLOCKED": 4}
BLOCKER, WARN = "BLOCKER", "WARN"
CC = re.compile(r"^(?P<type>[a-z]+)(?:\((?P<scope>[^()\s][^()]*)\))?(?P<bang>!)?: (?P<desc>\S.*)$")
CC_TYPES = {"feat", "fix", "docs", "style", "refactor", "perf", "test", "build", "ci", "chore", "revert"}
VAGUE = {"fix", "fixes", "fixed", "bugfix", "fix bug", "fix bugs", "fix stuff", "fix tests", "fix test", "small fix",
         "minor fix", "update", "updates", "updated", "wip", "changes", "change", "misc", "stuff", "cleanup",
         "clean up", "tweaks", "tweak", "minor", "minor changes", "more", "again", "final", "final fix", "test",
         "testing", "asdf", "temp", "tmp", "refactor", "refactoring", "improvements", "address review comments",
         "address comments", "address feedback", "review comments", "pr feedback", "code review", "lint", "oops",
         "typo", "save", "commit", "done", "work", "progress"}
NON_IMPERATIVE = {
    "added", "adds", "adding", "fixed", "fixes", "fixing", "updated", "updates", "updating", "changed", "changes",
    "changing", "removed", "removes", "removing", "refactored", "refactors", "refactoring", "improved", "improves",
    "improving", "implemented", "implements", "implementing", "created", "creates", "creating", "deleted",
    "deletes", "deleting", "moved", "moves", "moving", "renamed", "renames", "renaming", "bumped", "bumps",
    "bumping", "upgraded", "upgrades", "upgrading", "merged", "merges", "merging", "cleaned", "cleans",
    "cleaning", "introduced", "introduces", "introducing", "replaced", "replaces", "replacing", "converted",
    "converts", "converting", "enabled", "enables", "enabling", "disabled", "disables", "disabling",
    "made", "makes", "making", "used", "uses", "using", "allowed", "allows", "allowing", "handled", "handles",
    "handling", "prevented", "prevents", "preventing", "reverted", "reverts", "reverting", "simplified",
    "simplifies", "simplifying", "extracted", "extracts", "extracting", "documented", "documents",
    "documenting", "tested", "tests", "ensured", "ensures", "ensuring", "supported", "supports", "supporting"}
WHY = re.compile(r"(?i)\b(because|since|so|in order to|why|needs?|needed|would|could|fails?|failed|broke|broken|bug|"
                 r"can now|lets?|#\d+|issue|request(?:ed)?|to (?:avoid|prevent|allow|keep|stop|make|fix|"
                 r"support|ensure|match|reduce|unblock)|otherwise|previously|before this|caused|causes|was (?:failing|"
                 r"broken|wrong)|which meant|led to|leads to|fixes #|closes #|resolves #|refs? #|instead of|"
                 r"no longer|now (?:fails|returns|rejects|accepts)|without this|the problem|the issue|motivation|"
                 r"required by|needed (?:for|by)|regression|incident|customer|user(?:s)? (?:saw|hit|reported))")
TRAILER = re.compile(r"^[A-Za-z][\w-]*: \S|^[A-Za-z][\w-]* #\d+")
PATHLIKE = re.compile(r"^\s*[-*]?\s*`?[\w./-]+\.(\w{1,5})`?\s*:?\s*$|^\s*[-*]\s*(?:update|change|modify|edit)d?\s+`?[\w./-]+`?\s*$", re.I)
SCISSORS = "# ------------------------ >8 ------------------------"
EXEMPT_BODY = re.compile(r"^(Merge |Revert \"|revert|bump |style|chore\((?:deps|release)\)|build\(deps\)|ci|docs|test)", re.I)

SAMPLE_SERIES = [
    {"sha": "a1", "lines": 3, "files": 1, "message": "build(deps): add zod for invoice schema validation"},
    {"sha": "b2", "lines": 160, "files": 4, "message": "feat(invoices): validate invoices against a schema\n\n"
     "Invoices with a two-letter currency code reached the ledger and failed\nat month-end close, because validate() only checked the total. The\n"
     "schema rejects them at the API boundary instead.\n\nRefs #412"},
    {"sha": "c3", "lines": 90, "files": 3, "message": "Updated session handling"},
    {"sha": "d4", "lines": 12, "files": 2, "message": "fix"},
    {"sha": "e5", "lines": 4, "files": 1, "message": "fixup! feat(invoices): validate invoices against a schema"},
    {"sha": "f6", "lines": 55, "files": 5, "message": "refactor(api): move route helpers\n\n- src/api/routes.ts\n- src/api/helpers.ts\n- src/api/index.ts"},
]


def clean(message):
    if SCISSORS in message:
        message = message.split(SCISSORS)[0]
    lines = [l.rstrip() for l in message.splitlines() if not l.startswith("#")]
    while lines and not lines[0].strip():
        lines.pop(0)
    while lines and not lines[-1].strip():
        lines.pop()
    return lines


def lint_message(message, lines_changed=None, files_changed=None, conventional=False, series=False,
                 body_lines=40, body_files=4, types=CC_TYPES):
    out = []
    add = lambda code, sev, detail: out.append({"code": code, "severity": sev, "detail": detail})
    lines = clean(message)
    if not lines:
        add("EMPTY", BLOCKER, "no subject line")
        return out
    subject = lines[0].strip()
    body = [l for l in lines[2:]] if len(lines) > 2 else []
    if len(lines) > 1 and lines[1].strip():
        add("NO_BLANK_LINE", BLOCKER, "put a blank line between the subject and the body")
        body = lines[1:]
    m = CC.match(subject)
    desc = m.group("desc") if m else subject
    if re.match(r"(?i)^(fixup|squash|amend)! |^wip\b|^\[wip\]", subject):
        add("FIXUP_PENDING", BLOCKER if series else WARN,
            "autosquash before pushing: git rebase -i --autosquash <upstream>" if series else "fine locally; squash it before pushing")
        return out
    if len(subject) > 72:
        add("SUBJECT_TOO_LONG", BLOCKER, f"{len(subject)} chars; keep it under 72 (50 is the target)")
    elif len(subject) > 50 and not m:
        add("SUBJECT_TOO_LONG", WARN, f"{len(subject)} chars; 50 is the target, 72 the limit")
    if desc.lower().rstrip(".!") in VAGUE or subject.lower().rstrip(".!") in VAGUE:
        add("VAGUE_SUBJECT", BLOCKER, f"'{subject}' says nothing a reviewer or bisect can use; name what changes")
    if conventional:
        if not m:
            add("CONVENTIONAL_FORMAT", BLOCKER, "expected 'type(scope): description', e.g. 'fix(auth): refresh expired sessions'")
        elif m.group("type") not in types:
            add("CONVENTIONAL_FORMAT", BLOCKER, f"type '{m.group('type')}' is not one of {', '.join(sorted(types))}")
    first = re.split(r"\s+", desc.strip())[0].lower().strip(":,") if desc.strip() else ""
    if first in NON_IMPERATIVE:
        add("NOT_IMPERATIVE", WARN, f"'{first}': write it as a command ('Fix', 'Add'): it completes 'If applied, this commit will ...'")
    if subject.endswith(".") and not subject.endswith("..."):
        add("TRAILING_PERIOD", WARN, "drop the period at the end of the subject")
    text_body = [l for l in body if l.strip() and not TRAILER.match(l.strip())]
    big = (lines_changed or 0) >= body_lines or (files_changed or 0) >= body_files
    if not text_body:
        if big and not EXEMPT_BODY.match(subject):
            add("BODY_MISSING", BLOCKER, f"{lines_changed} lines in {files_changed} files with no body: say why the change is needed")
    else:
        if all(PATHLIKE.match(l) for l in text_body):
            add("BODY_LISTS_FILES", WARN, "the body only lists files; the diff already shows them. Say why instead")
        elif not WHY.search(" ".join(body)):
            add("WHY_MISSING", WARN, "the body describes what, not why (heuristic): what broke, who needs it, what it enables")
        if re.search(r"(?i)\bbreaking\b", " ".join(body)) and not (m and m.group("bang")) and "BREAKING CHANGE:" not in message \
                and "BREAKING-CHANGE:" not in message:
            add("BREAKING_UNMARKED", WARN, "mark it with '!' after the type or a 'BREAKING CHANGE:' footer")
        for l in body:
            if len(l) > 72 and not re.search(r"https?://", l) and not l.startswith(("    ", "\t")) and not TRAILER.match(l):
                add("BODY_LINE_LONG", WARN, f"{len(l)}-char body line; wrap at 72")
                break
    return out


def lint_series(commits, conventional, max_lines, **kw):
    results, series_flags = [], []
    seen = {}
    for c in commits:
        findings = lint_message(c["message"], c.get("lines"), c.get("files"), conventional, True, **kw)
        if (c.get("lines") or 0) > max_lines:
            findings.append({"code": "OVERSIZED_COMMIT", "severity": WARN,
                             "detail": f"{c['lines']} changed lines: hard to review and to bisect; can it split?"})
        subj = (clean(c["message"]) or [""])[0].strip()
        if subj and subj in seen:
            findings.append({"code": "DUPLICATE_SUBJECT", "severity": WARN, "detail": f"same subject as {seen[subj]}"})
        seen.setdefault(subj, c["sha"][:8])
        results.append({"sha": c["sha"][:8], "subject": subj, "findings": findings})
    shas = {c["sha"] for c in commits}
    for c in commits:
        m = re.search(r"This reverts commit ([0-9a-f]{7,40})", c["message"])
        if m and any(s.startswith(m.group(1)) or m.group(1).startswith(s) for s in shas):
            series_flags.append({"code": "REVERT_PAIR", "severity": WARN,
                                 "detail": f"{c['sha'][:8]} reverts {m.group(1)[:8]} in the same push: drop both"})
    return results, series_flags


def git(args):
    proc = subprocess.run(["git", *args], capture_output=True, text=True, errors="replace")
    if proc.returncode != 0:
        raise RuntimeError(proc.stderr.strip() or f"git {' '.join(args)} failed")
    return proc.stdout


def commits_in(rng):
    raw = git(["log", "--reverse", "--no-merges", "--format=%x1e%H%x1f%B%x1f", "--numstat", rng])
    commits = []
    for chunk in raw.split("\x1e")[1:]:
        sha, msg, stats = (chunk.split("\x1f") + ["", ""])[:3]
        lines = files = 0
        for row in stats.strip().splitlines():
            parts = row.split("\t")
            if len(parts) == 3:
                files += 1
                lines += sum(int(x) for x in parts[:2] if x.isdigit())
        commits.append({"sha": sha.strip(), "message": msg, "lines": lines, "files": files})
    return commits


def staged_size():
    lines = files = 0
    for row in git(["diff", "--cached", "--numstat"]).splitlines():
        parts = row.split("\t")
        if len(parts) == 3:
            files += 1
            lines += sum(int(x) for x in parts[:2] if x.isdigit())
    return lines, files


def repo_is_conventional():
    try:
        subjects = git(["log", "-50", "--no-merges", "--format=%s"]).splitlines()
    except RuntimeError:
        return False
    return len(subjects) >= 5 and sum(bool(CC.match(s)) for s in subjects) / len(subjects) >= 0.6


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0],
                                 epilog="Exit codes: 0 clean · 2 warnings only · 3 bad input · 4 blocked",
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    src = ap.add_mutually_exclusive_group()
    src.add_argument("--message-file", help="message file (commit-msg hook passes .git/COMMIT_EDITMSG)")
    src.add_argument("-m", "--message", help="message text")
    src.add_argument("--range", help="lint a series before pushing, e.g. origin/main..HEAD")
    src.add_argument("--sample", action="store_true", help="lint a built-in six-commit series")
    ap.add_argument("--staged", action="store_true", help="size the change from the index (for BODY_MISSING in a commit-msg hook)")
    ap.add_argument("--lines", type=int, help="changed lines of this commit, if known")
    ap.add_argument("--files", type=int, help="changed files of this commit, if known")
    ap.add_argument("--convention", choices=["auto", "conventional", "plain"], default="auto")
    ap.add_argument("--types", help="comma-separated Conventional Commit types to allow")
    ap.add_argument("--body-lines", type=int, default=40, help="a body is required from this many changed lines (default 40)")
    ap.add_argument("--body-files", type=int, default=4, help="... or from this many changed files (default 4)")
    ap.add_argument("--max-lines", type=int, default=800, help="series: flag a commit above this many changed lines")
    ap.add_argument("--output", choices=["text", "json"], default="text")
    a = ap.parse_args(argv)

    types = set(a.types.split(",")) if a.types else CC_TYPES
    kw = {"body_lines": a.body_lines, "body_files": a.body_files, "types": types}
    try:
        conventional = a.convention == "conventional" or (
            a.convention == "auto" and (True if a.sample else repo_is_conventional()))
        if a.sample or a.range:
            commits = SAMPLE_SERIES if a.sample else commits_in(a.range)
            if not commits:
                print(f"BAD_INPUT: no commits in {a.range}", file=sys.stderr)
                return EXIT["BAD_INPUT"]
            results, series_flags = lint_series(commits, conventional, a.max_lines, **kw)
        else:
            if a.message_file:
                with open(a.message_file, encoding="utf-8", errors="replace") as fh:
                    message = fh.read()
            elif a.message is not None:
                message = a.message
            else:
                ap.error("give --message-file, -m, --range or --sample")
            lines, files = (staged_size() if a.staged else (a.lines, a.files))
            results = [{"sha": None, "subject": (clean(message) or [""])[0],
                        "findings": lint_message(message, lines, files, conventional, False, **kw)}]
            series_flags = []
    except (OSError, RuntimeError) as exc:
        print(f"BAD_INPUT: {exc}", file=sys.stderr)
        return EXIT["BAD_INPUT"]

    every = [f for r in results for f in r["findings"]] + series_flags
    blockers = sum(f["severity"] == BLOCKER for f in every)
    verdict = "BLOCKED" if blockers else ("FINDINGS" if every else "CLEAN")
    result = {"verdict": verdict, "convention": "conventional" if conventional else "plain", "commits": len(results),
              "blockers": blockers, "warnings": len(every) - blockers, "results": results, "series": series_flags}
    if a.output == "json":
        print(json.dumps(result, indent=2))
        return EXIT[verdict]
    print(f"{verdict}: {len(results)} message(s), {blockers} blocking, {len(every) - blockers} warnings "
          f"(convention: {result['convention']})")
    for r in results:
        if not r["findings"]:
            continue
        print(f"\n  {r['sha'] + '  ' if r['sha'] else ''}{r['subject'][:72]}")
        for f in r["findings"]:
            print(f"    {f['severity']:7} {f['code']:19} {f['detail']}")
    for f in series_flags:
        print(f"\n  {f['severity']:7} {f['code']:19} {f['detail']}")
    return EXIT[verdict]


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/secret_gate.py (inlined — save as secret_gate.py to run)

```python
#!/usr/bin/env python3
"""Refuse to commit credentials: scan the lines a commit adds, before it exists.

Reads the staged diff (`git diff --cached`) by default, a commit range with
--range (for a pre-push hook), or a unified diff file. Only added lines are
scanned, so a secret already in history is not re-reported on every commit;
rotating that one is a separate job (see references/secret_response.md).

Findings
  SECRET            provider-shaped credential (AWS, GitHub, Slack, Stripe, Google,
                    Anthropic, OpenAI, npm, private key block, JWT, password in a URL)  BLOCKER
  GENERIC_SECRET    key/secret/token/password assigned a high-entropy literal (quoted,
                    or filling a config line)                                         BLOCKER
  SENSITIVE_FILE    .env, private keys, keystores, tfstate, credentials files            BLOCKER
  CONFLICT_MARKER   <<<<<<< or >>>>>>> left from a merge                                 BLOCKER
  DEBUG_LEFTOVER    debugger;, breakpoint(), pdb.set_trace(), binding.pry               WARN
  LARGE_FILE        staged blob over --max-kb (history keeps it forever)                 WARN
  ALLOW_NO_REASON   allowlist entry without a reason (ignored until it has one)          WARN

A finding is waived only by an allowlist entry WITH a reason, in
.commit-craft-allow at the repo root (or --allow FILE):

  <fingerprint>  <reason>          one finding, by the fingerprint this script prints
  path:<glob>    <reason>          every finding in matching files (test fixtures)

The fingerprint is a hash of the match, so the allowlist never holds the secret.
Matches are printed redacted. Deterministic, stdlib only, no network.
"""
import argparse
import fnmatch
import hashlib
import json
import math
import os
import re
import subprocess
import sys

EXIT = {"CLEAN": 0, "FINDINGS": 2, "BAD_INPUT": 3, "BLOCKED": 4}
BLOCKER, WARN = "BLOCKER", "WARN"

PATTERNS = [
    ("aws-access-key-id", re.compile(r"\b(?:AKIA|ASIA|AGPA|AIDA|AROA|ANPA)[0-9A-Z]{16}\b")),
    ("aws-secret-access-key", re.compile(r"(?i)aws.{0,20}?secret.{0,20}?[\"'=:\s]([A-Za-z0-9/+=]{40})\b")),
    ("github-token", re.compile(r"\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{36,}\b")),
    ("github-fine-grained-pat", re.compile(r"\bgithub_pat_[A-Za-z0-9_]{60,}\b")),
    ("gitlab-pat", re.compile(r"\bglpat-[A-Za-z0-9_-]{20,}\b")),
    ("slack-token", re.compile(r"\bxox[abposr]-[A-Za-z0-9-]{10,}\b")),
    ("slack-webhook", re.compile(r"https://hooks\.slack\.com/services/T[A-Za-z0-9]+/B[A-Za-z0-9]+/[A-Za-z0-9]+")),
    ("stripe-live-key", re.compile(r"\b(?:sk|rk)_live_[A-Za-z0-9]{16,}\b")),
    ("google-api-key", re.compile(r"\bAIza[0-9A-Za-z_-]{35}\b")),
    ("anthropic-api-key", re.compile(r"\bsk-ant-[A-Za-z0-9_-]{20,}")),
    ("openai-api-key", re.compile(r"\bsk-(?:proj-|svcacct-)?[A-Za-z0-9_-]{32,}")),
    ("npm-token", re.compile(r"\bnpm_[A-Za-z0-9]{36}\b")),
    ("pypi-token", re.compile(r"\bpypi-[A-Za-z0-9_-]{50,}")),
    ("private-key-block", re.compile(r"-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP |ENCRYPTED )?PRIVATE KEY(?: BLOCK)?-----")),
    ("jwt", re.compile(r"\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}")),
    ("password-in-url", re.compile(r"\b[a-z][a-z0-9+.-]{1,20}://[^\s:/@\"']{1,64}:([^\s@/\"']{3,128})@[\w.-]+")),
]
SECRET_NAME = r"[\w.-]*(?:api[_-]?key|secret|token|passw(?:or)?d|pwd|access[_-]?key|client[_-]?secret|auth[_-]?key)[\w.-]*"
GENERIC = [
    # quoted literal anywhere: api_key = "...", "client_secret": "..."
    re.compile(r"(?i)\b(" + SECRET_NAME + r")[\"']?\s*(?::=|=>|[:=])\s*[\"']([^\"'\s]{16,})[\"']"),
    # unquoted value filling the rest of a config line: YAML, .env, ini, Dockerfile ENV
    re.compile(r"(?i)^\s*(?:export\s+|ENV\s+)?(" + SECRET_NAME + r")\s*[:=]\s*([A-Za-z0-9/+_=-]{16,})\s*$"),
]
PLACEHOLDER = re.compile(
    r"(?i)example|changeme|change[_-]?me|dummy|fake|sample|placeholder|your[_-]|xxxx|\*\*\*|redacted|"
    r"<[^>]*>|\$\{|\{\{|process\.env|os\.environ|getenv|secrets\.|vault:|^(.)\1+$|test[_-]?(?:key|token|secret)")
SENSITIVE_FILES = [
    (re.compile(r"(^|/)\.env(\.[\w-]+)?$"), "environment file"),
    (re.compile(r"\.(pem|key|p12|pfx|keystore|jks|kdbx|ppk)$", re.I), "key or keystore"),
    (re.compile(r"(^|/)id_(rsa|dsa|ecdsa|ed25519)$"), "SSH private key"),
    (re.compile(r"(^|/)(credentials|client_secrets?|service[-_]account[\w-]*)\.json$", re.I), "credentials file"),
    (re.compile(r"(^|/)\.(pypirc|netrc|git-credentials|htpasswd)$"), "credentials file"),
    (re.compile(r"\.tfstate(\.backup)?$"), "Terraform state (holds secrets in plain text)"),
]
SAFE_ENV_SUFFIX = re.compile(r"\.(example|sample|template|dist|defaults?)$", re.I)
CONFLICT = re.compile(r"^(<{7}|>{7})(\s|$)")
DEBUG = re.compile(r"^\s*(debugger;?\s*$|breakpoint\(\)|import i?pdb;\s*i?pdb\.set_trace\(\)|i?pdb\.set_trace\(\)|binding\.pry\b)")
HUNK = re.compile(r"^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@")

SAMPLE_DIFF = """diff --git a/src/billing/client.py b/src/billing/client.py
--- a/src/billing/client.py
+++ b/src/billing/client.py
@@ -1,3 +1,8 @@
 import os
+import pdb; pdb.set_trace()
+STRIPE_KEY = "sk_live_""" + "51HxQyT2eZvKYlo2C0aBcDeFgHiJ" + """"
+API_TOKEN = os.environ["API_TOKEN"]
+client_secret = "changeme-in-production-please"
+DB = "postgres://app:""" + "s3cr3tPassw0rd" + """@db.internal:5432/app"
 def charge():
     pass
diff --git a/.env b/.env
new file mode 100644
--- /dev/null
+++ b/.env
@@ -0,0 +1 @@
+DEBUG=1
diff --git a/tests/fixtures/keys/test_key.pem b/tests/fixtures/keys/test_key.pem
new file mode 100644
--- /dev/null
+++ b/tests/fixtures/keys/test_key.pem
@@ -0,0 +1 @@
+""" + "-----BEGIN RSA " + "PRIVATE KEY-----" + """
"""
SAMPLE_ALLOW = "path:tests/fixtures/keys/*  throwaway key generated for the TLS handshake tests, never used anywhere\n"


def fingerprint(text):
    return hashlib.sha256(text.encode("utf-8", "replace")).hexdigest()[:16]


def redact(text):
    text = text.strip()
    if len(text) <= 8:
        return "*" * len(text)
    return f"{text[:4]}…[{len(text)} chars redacted]"


def entropy(s):
    counts = {c: s.count(c) for c in set(s)}
    return -sum(n / len(s) * math.log2(n / len(s)) for n in counts.values())


def parse_diff(text):
    """Return {path: {"new": bool, "added": [(lineno, text)]}} from a unified diff."""
    files, cur, lineno = {}, None, 0
    for raw in text.splitlines():
        if raw.startswith("diff --git "):
            cur = None
        elif raw.startswith("+++ "):
            path = raw[4:].strip()
            if path == "/dev/null":
                cur = None
                continue
            path = path[2:] if path.startswith("b/") else path
            cur = files.setdefault(path, {"new": False, "added": []})
        elif raw.startswith("@@"):
            m = HUNK.match(raw)
            lineno = int(m.group(1)) if m else 0
        elif cur is not None and raw.startswith("+"):
            cur["added"].append((lineno, raw[1:]))
            lineno += 1
        elif cur is not None and not raw.startswith("-") and not raw.startswith("\\"):
            lineno += 1
    return files


def load_allow(path):
    entries, problems = [], []
    if not path or not os.path.isfile(path):
        return entries, problems
    with open(path, encoding="utf-8") as fh:
        for n, line in enumerate(fh, 1):
            line = line.strip()
            if not line or line.startswith("#"):
                continue
            key, _, reason = line.partition(" ")
            reason = reason.strip()
            if len(reason) < 10:
                problems.append({"code": "ALLOW_NO_REASON", "severity": WARN, "file": path, "line": n,
                                 "detail": f"entry '{key}' has no reason (10+ chars); it is ignored"})
                continue
            entries.append((key, reason))
    return entries, problems


def waived(finding, allow):
    for key, reason in allow:
        if key.startswith("path:"):
            if fnmatch.fnmatch(finding["file"], key[5:]):
                return reason
        elif key == finding.get("fingerprint"):
            return reason
    return None


def scan(files, sizes=None, max_kb=1024):
    findings = []
    for path, info in sorted(files.items()):
        base = os.path.basename(path)
        for rx, what in SENSITIVE_FILES:
            if rx.search(path) and not SAFE_ENV_SUFFIX.search(base):
                findings.append({"code": "SENSITIVE_FILE", "severity": BLOCKER, "file": path, "line": 0,
                                 "detail": f"{what} staged; keep it out of git (.gitignore) and load it at runtime",
                                 "fingerprint": fingerprint("file:" + path)})
                break
        for lineno, line in info["added"]:
            seen = set()
            for name, rx in PATTERNS:
                for m in rx.finditer(line):
                    value = m.group(1) if m.groups() else m.group(0)
                    if name not in ("private-key-block",) and PLACEHOLDER.search(value):
                        continue
                    if (m.start(), name) in seen:
                        continue
                    seen.add((m.start(), name))
                    findings.append({"code": "SECRET", "severity": BLOCKER, "file": path, "line": lineno,
                                     "kind": name, "match": redact(m.group(0)), "fingerprint": fingerprint(m.group(0))})
            if not any(f["file"] == path and f["line"] == lineno and f["code"] == "SECRET" for f in findings):
                for m in (m for rx in GENERIC for m in rx.finditer(line)):
                    value = m.group(2)
                    if PLACEHOLDER.search(value) or PLACEHOLDER.search(line) and "environ" in line:
                        continue
                    if entropy(value) < 3.5 or not (re.search(r"\d", value) and re.search(r"[A-Za-z]", value)):
                        continue
                    findings.append({"code": "GENERIC_SECRET", "severity": BLOCKER, "file": path, "line": lineno,
                                     "kind": m.group(1), "match": redact(value), "fingerprint": fingerprint(value)})
            if CONFLICT.match(line):
                findings.append({"code": "CONFLICT_MARKER", "severity": BLOCKER, "file": path, "line": lineno,
                                 "detail": "merge conflict marker", "fingerprint": fingerprint(f"{path}:{lineno}:conflict")})
            if DEBUG.match(line):
                findings.append({"code": "DEBUG_LEFTOVER", "severity": WARN, "file": path, "line": lineno,
                                 "detail": line.strip()[:60], "fingerprint": fingerprint(f"{path}:{line.strip()}")})
        if sizes and sizes.get(path, 0) > max_kb * 1024:
            findings.append({"code": "LARGE_FILE", "severity": WARN, "file": path, "line": 0,
                             "detail": f"{sizes[path] // 1024} KB; history keeps every version (Git LFS or an artifact store?)",
                             "fingerprint": fingerprint("size:" + path)})
    return findings


def git(args, cwd=None):
    proc = subprocess.run(["git", *args], cwd=cwd, capture_output=True, text=True, errors="replace")
    if proc.returncode != 0:
        raise RuntimeError(proc.stderr.strip() or f"git {' '.join(args)} failed")
    return proc.stdout


def staged_sizes(paths):
    sizes = {}
    for p in paths:
        try:
            sizes[p] = int(git(["cat-file", "-s", f":{p}"]).strip())
        except (RuntimeError, ValueError):
            pass
    return sizes


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0],
                                 epilog="Exit codes: 0 clean · 2 warnings only · 3 bad input · 4 blocked",
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    src = ap.add_mutually_exclusive_group()
    src.add_argument("--diff", help="unified diff file to scan ('-' for stdin) instead of the staged changes")
    src.add_argument("--range", help="commit range to scan, e.g. origin/main..HEAD (pre-push)")
    src.add_argument("--sample", action="store_true", help="scan a built-in tangled diff")
    ap.add_argument("--allow", help="allowlist file (default: .commit-craft-allow at the repo root)")
    ap.add_argument("--max-kb", type=int, default=1024, help="warn on staged files larger than this (default 1024)")
    ap.add_argument("--output", choices=["text", "json"], default="text")
    a = ap.parse_args(argv)

    sizes, allow_path, source = None, a.allow, "staged"
    try:
        if a.sample:
            text, source = SAMPLE_DIFF, "sample"
        elif a.diff:
            text = sys.stdin.read() if a.diff == "-" else open(a.diff, encoding="utf-8", errors="replace").read()
            source = a.diff
        else:
            root = git(["rev-parse", "--show-toplevel"]).strip()
            allow_path = allow_path or os.path.join(root, ".commit-craft-allow")
            if a.range:
                text, source = git(["diff", "--no-color", "--no-ext-diff", "-U0", a.range]), a.range
            else:
                text = git(["diff", "--cached", "--no-color", "--no-ext-diff", "-U0"])
                names = git(["diff", "--cached", "--name-only", "--diff-filter=AM"]).split()
                sizes = staged_sizes(names)
    except (OSError, RuntimeError) as exc:
        print(f"BAD_INPUT: {exc}", file=sys.stderr)
        return EXIT["BAD_INPUT"]

    files = parse_diff(text)
    findings = scan(files, sizes, a.max_kb)
    if a.sample:
        allow, problems = [(k, r.strip()) for k, _, r in (l.partition("  ") for l in SAMPLE_ALLOW.splitlines())], []
    else:
        allow, problems = load_allow(allow_path)
    for f in findings:
        reason = waived(f, allow)
        if reason:
            f["waived"] = reason
    active = [f for f in findings if not f.get("waived")]
    blockers = [f for f in active if f["severity"] == BLOCKER]
    verdict = "BLOCKED" if blockers else ("FINDINGS" if active or problems else "CLEAN")
    result = {"verdict": verdict, "source": source, "files_scanned": len(files),
              "added_lines": sum(len(v["added"]) for v in files.values()),
              "blockers": len(blockers), "warnings": len(active) - len(blockers) + len(problems),
              "waived": [f for f in findings if f.get("waived")], "findings": active + problems}

    if a.output == "json":
        print(json.dumps(result, indent=2))
    else:
        print(f"{verdict}: {result['files_scanned']} files, {result['added_lines']} added lines scanned ({source}); "
              f"{result['blockers']} blocking, {result['warnings']} warnings, {len(result['waived'])} waived")
        for f in active + problems:
            where = f"{f['file']}:{f['line']}" if f.get("line") else f["file"]
            what = f.get("detail") or f"{f.get('kind')}: {f.get('match')}"
            fp = f"  [fp {f['fingerprint']}]" if f.get("fingerprint") else ""
            print(f"  {f['severity']:7} {f['code']:16} {where}  {what}{fp}")
        for f in result["waived"]:
            print(f"  waived  {f['code']:16} {f['file']}  ({f['waived']})")
        if blockers:
            print("\nNothing is committed. Remove the value, load it from the environment or a secret store, "
                  "and unstage the file. If it was ever pushed, rotate it first: deleting it does not un-leak it. "
                  "A real false positive gets an allowlist line with its fingerprint and a reason.")
        if not files and source == "staged":
            print("  (nothing staged)")
    return EXIT[verdict]


if __name__ == "__main__":
    sys.exit(main())
```
