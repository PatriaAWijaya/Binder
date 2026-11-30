---
name: md-review
description: "Use when converting a markdown code review with diff blocks and severity callouts into a two-column HTML review. Parses diffs with diff_parser.py and annotations with annotation_extractor.py; requires a named reviewer."
license: MIT
metadata:
  version: 2.10.2
  author: Alireza Rezvani
  tags: [markdown, html, code-review, diff, severity, annotations, single-file, design-system, wcag-1.4.1]
  compatible_tools: [claude-code, codex-cli, cursor, antigravity, opencode, gemini-cli]
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined further down as a section with the same name — read that section when the text says to read the file. Nothing was removed; only the file references were rewritten to point at the sections. To run a command that names an inlined file, save that section to the same relative path first.

Inlined files:
- `references/diff_rendering_canon.md`
- `references/pr_annotation_ux.md`
- `references/severity_coding.md`
- `assets/md_review_template.html`
- `scripts/annotation_extractor.py`
- `scripts/diff_parser.py`
- `scripts/review_html_renderer.py`

Save the scripts together in one folder before running them.

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.



References to other skills (paths starting with `../` or naming another skill) are left as written; they resolve to that skill's own staged file in the catalog.


# md-review — Code-review markdown → 2-column HTML

The code-review converter from Tier 2 of Shihipar's essay ("Code Review and PR Writeups"). Takes a markdown PR writeup with diff blocks + severity callouts and produces a single-file HTML review with a jump-nav, 2-column diff + annotation layout, and a named reviewer footer.

Three stdlib tools pipeline together:

```
diff_parser.py  →  annotation_extractor.py  →  review_html_renderer.py
   (md → diff hunks)   (md → severity-tagged    (hunks + annotations
                        annotations attached     + tokens → 2-col HTML)
                        to nearest hunk)
```

## When to invoke

| Symptom | Action |
|---|---|
| `markdown-html-orchestrator` routes input as REVIEW | Invoke this skill |
| User runs `/cs-md-review <path>.md` directly | Invoke this skill |
| Input contains ` ```diff ` fenced blocks + `> [!MAJOR]`/`> [!BLOCKER]`/etc. callouts | Invoke this skill |
| Input is a long-form spec / report (no diff blocks) | Route to `md-document` instead |
| Input is a slide deck | Route to `md-slides` instead |
| Input < 100 lines | Refuse (Shihipar threshold) |
| Design-system not onboarded | Refuse; surface `/cs-design-system` |

## Pipeline

```bash
# 1. Parse markdown → diff hunks JSON
python3 the `scripts/diff_parser.py` section below \
    --input <path>.md --output hunks.json

# 2. Extract severity-tagged annotations, attach to nearest preceding hunk
python3 the `scripts/annotation_extractor.py` section below \
    --input <path>.md --diff-blocks hunks.json --output annotations.json

# 3. Render 2-col HTML (--reviewer is mandatory — refuses without)
python3 the `scripts/review_html_renderer.py` section below \
    --diff-blocks hunks.json --annotations annotations.json \
    --reviewer "Jane Doe" --title "PR #123: Add retry logic" \
    --output review.html
```

## What gets rendered

- **Top jump-nav** — every annotation with severity badge + 80-char preview + jump link; severity counts in the heading ("3 BLOCKER · 2 MAJOR · 1 NIT")
- **2-column hunk rows** — unified diff on the left (per-line old/new line numbers, +/− marks, addition/deletion background tint from design-system tokens), annotation cards on the right (color + icon + aria-label per WCAG 1.4.1)
- **Approval bar** — if `LGTM` markers are present and no severity annotations, a success-tinted "LGTM — no findings flagged" bar
- **General comments** — annotations not attached to any hunk render at the bottom in their own section
- **Reviewer footer** — mandatory; refuses to render without `--reviewer`
- **Responsive** — 2-col collapses to stacked on viewports < 900px

## Hard rules

1. **`--reviewer` is mandatory.** A code review must name a human reviewer. Refuses with exit 3 otherwise. Mirrors research-ops's "named owner" discipline.
2. **Refuses if no hunks present.** No `--- a/file` + `@@ ... @@` blocks means this isn't a code review — refuses with exit 4 and recommends `md-document`.
3. **Refuses input < 100 lines.** Markdown wins below the threshold (Shihipar).
4. **Refuses without onboarding.** Same gate as every converter.
5. **Severity is never color-only.** Each badge ships color + icon + `aria-label` + text. WCAG 1.4.1 enforced at the renderer level.
6. **Single-file output.** All CSS inline. Only external is Google Fonts CSS. No Prism in md-review (diff coloring conflicts with syntax highlighting).
7. **Custom severity convention.** `--severity-convention "critical,important,suggestion,nit"` swaps tier names; position 0 is most severe. Default is BLOCKER / MAJOR / MINOR / NIT (Google Code Review Developer Guide).

## Forcing-question library (Matt Pocock grill discipline)

1. **Who is the named reviewer?** Recommended: the user signing off on the review. Canon: research-ops named-owner pattern; *SWE at Google* ch. 9.
2. **Which severity convention applies — default (BLOCKER/MAJOR/MINOR/NIT) or custom?** Recommended: default unless your team has a documented alternative. Canon: Google *Code Review Developer Guide*.
3. **Are annotations anchored to specific hunks, or are some general?** Recommended: anchor everything you can; general goes to the unanchored section. Canon: *SWE at Google* ch. 9 — "Comments must reference a specific line".
4. **What's the PR title for the `<title>` and header?** Recommended: the actual PR / commit title. Canon: docs-as-context-for-readers.
5. **Should `LGTM` markers ship as the approval bar?** Recommended: yes if there are no severity annotations; otherwise the findings take precedence.

## Distinct from

- **`md-document`** — that converter renders prose + tables + code + callouts. This one renders diff hunks + margin annotations.
- **`md-slides`** — that converter splits on `---` boundaries. This one is a single-page artifact.
- **GitHub PR comments** — those are a thread. This is a single-author snapshot artifact.

## Output artifact

`{default_output_dir}/review-{slug}.html` (path resolved by orchestrator's `output_path_resolver.py`; collision suffix `-2`, `-3`, … by default).

## References

- Shihipar — *Claude Code HTML output* (Medium, 2026), Tier 2 use case
- *Software Engineering at Google* (Manshreck & Wright, O'Reilly 2020), ch. 9 "Code Review"
- Google *Code Review Developer Guide* — severity convention source
- WCAG 2.2 §1.4.1 — color-not-sole-signal enforcement
- See `references/` for full citations (diff_rendering_canon, severity_coding, pr_annotation_ux)

## references/diff_rendering_canon.md (inlined)

# Diff Rendering Canon

**Why this exists:** The `md-review` converter renders unified diffs into a two-column HTML layout. Diff rendering has 50 years of UI history; this document records the conventions it inherits from and where it diverges.

## The convention

Unified-diff format (the `--- a/file`, `+++ b/file`, `@@ -10,7 +10,8 @@` shape) is the lingua franca every modern code-review tool reads:

- `+` (green tint): line added in the new version
- `-` (red tint): line removed from the old version
- ` ` (no tint): unchanged context line
- `@@ -old_start,old_count +new_start,new_count @@ optional_context`: hunk header
- `\ No newline at end of file`: meta line (rendered italic, no color)

`md-review` honors this exactly. The renderer assigns per-line numbers on both the old side (`lo`) and the new side (`ln`), with a clear visual separation by border.

## Color discipline

WCAG 1.4.1 (Use of Color) requires that color must not be the *sole* signal. Our diff rendering uses:
- **Tint backgrounds** (`color-mix(in srgb, var(--md-success) 15%, transparent)` for additions; `color-mix(... --md-warn 12% ...)` for deletions) — derived from the design-system palette, so they automatically follow the user's brand and stay within WCAG-validated contrast on the user's chosen bg.
- **Mark column** (`+` / `−` / ` `) — visible character, redundant with the color, screen-reader-skipped via `aria-hidden="true"`.
- **Line numbers in both columns** — provides spatial grounding independent of color.

Result: a deuteranopic reader (red-green color blindness) still distinguishes additions from deletions via the mark column and line-number columns.

## What we deliberately don't do

- **Syntax highlighting inside diffs** — Prism.js doesn't track per-line edits well, and conflicting addition/deletion backgrounds + token colors produce noisy output. Plain monospace is more legible. (Engineers reviewing diffs spend most attention on the change itself, not the surrounding language.)
- **Word-level diffing** — `difftastic`-style intra-line highlighting is great for tiny edits but ambiguous for refactors. We render whole lines and let the reader compare them visually.
- **Inline-reply threading** — md-review is a generator (markdown → HTML); it produces an artifact, not a thread. For threaded discussion, use the host platform (GitHub PR comments, GitLab discussions).
- **Split-pane (old | new) view** — the convention this converter targets is the *unified* diff (sequential, single column), because that's what gets pasted into markdown review notes. Split-pane is a tool for active reviewing in an IDE.

## Sources

### 1. POSIX `diff -u` (Single Unix Specification, c. 1990)
The format spec. The `@@ -A,B +C,D @@` hunk header, the `+`/`-`/` ` prefixes, the `--- a/` / `+++ b/` file headers — all defined here. Every tool that follows reads the same shape.

### 2. GitHub PR diff view
The reference UI for two decades. Established:
- Per-line line numbers on both old and new sides
- Tinted backgrounds for additions/deletions
- File-header sticky bar
- Hunk separator with grey background
We mirror the convention; we don't reinvent it.

### 3. GitLab MR diff view
Same convention as GitHub, with one small refinement: the per-hunk `@@` header context (the function name after the `@@`) is rendered as a sticky element so the reader knows what function they're in. We render this header context in the hunk-head bar.

### 4. `difftastic` — semantic diff tool (github.com/Wilfred/difftastic)
Argues for AST-aware intra-line diffing instead of line-based. We acknowledge the case but rejected it for two reasons: (1) parsing every language is out of scope; (2) most agent-generated review markdown contains a few short hunks, where intra-line diff adds noise more than signal.

### 5. *Software Engineering at Google* — Tom Manshreck & Hyrum Wright (O'Reilly, 2020), Ch. 9 "Code Review"
The discipline around how diffs get read. Three claims used here:
- "Reviewers spend most of their attention on a few hunks, not all of them" → jump-nav at top is essential
- "Comments must reference a specific line" → annotations are attached to hunks, not free-floating
- "Approval should be explicit and recorded" → `LGTM` markers are surfaced as the approval bar

### 6. Google *Code Review Developer Guide* (google.github.io/eng-practices/review/reviewer)
The taxonomy of severity (blocker, must-fix, nice-to-have, nit) maps to our default BLOCKER / MAJOR / MINOR / NIT convention. The phrase "nit:" specifically is from Google's recommended review vocabulary.

### 7. GitHub Markdown — fenced code blocks with language hints (` ```diff `)
The convention this converter targets. Agent-generated review markdown wraps every diff in ` ```diff `, which becomes our extraction grammar in `diff_parser.py`.

## Applied to `md-review`

`diff_parser.py` extracts the hunks from ` ```diff ` fenced blocks. `review_html_renderer.py` lays them out in the standard unified-diff shape, with the addition/deletion coloring derived from the design-system palette so reviews look on-brand without losing the universal color convention.

## references/pr_annotation_ux.md (inlined)

# PR Annotation UX

**Why this exists:** The 2-column layout (diff on the left, annotation cards on the right) isn't arbitrary — it's the convergent UX that emerged after 15 years of PR tools experimenting with placement. This document records why we render this shape and not the alternatives.

## The shape

| Region | Content | Why |
|---|---|---|
| Top: jump-nav | Every annotation listed with severity badge + 1-line preview + jump link | Reviewers skim the findings list before reading any hunk (`SWE at Google`, ch. 9) |
| Left column: diff | Unified-diff lines with line numbers and +/− coloring | The work being reviewed; gets the bigger column |
| Right column: annotation cards | Severity badge + body text + "jump to diff" backlink | Anchored to the diff but visually distinct |
| Bottom: unanchored | Annotations not attached to any hunk | Folder-level / general comments live here |
| Footer: reviewer | "Reviewer: <name>" mandatory | A code review without a named reviewer is not a code review |

## Why 2-col and not stacked

Alternatives we considered:

1. **Inline annotations between diff lines** (the GitHub PR style). Pros: maximum proximity between annotation and code. Cons: breaks the diff's visual continuity; hard to skim the diff without re-encountering every annotation; cards force the diff to scroll.
2. **Annotations in a sidebar separate from any hunk** (Jira's review style). Pros: clean diff. Cons: the spatial relationship between annotation and code is lost; reviewer has to mentally re-anchor each annotation.
3. **2-col: diff left, annotations right, aligned to first hunk of the block.** What we do. Pros: diff stays continuous and skimmable; annotation is visible at the same scroll position as the relevant hunk; on narrow screens (< 900px), the layout collapses to stacked. Cons: when there are many annotations per block, they stack vertically beyond the hunk height — but this is the right failure mode (more findings = more space, not hidden).

## The jump-nav specifically

The top-of-page findings list is the highest-leverage element. Empirically (every tool that ships this — GitHub, GitLab, Reviewable, CodeStream — has converged on it):

- Reviewers + authors both look here first
- A 4-finding PR is easier to triage from the list than from scrolling
- The author can use the list to mentally check off as they address each finding

Each list entry has: severity badge + 80-char preview + "(#1)" target reference. Click jumps to the annotation card.

## What we deliberately don't do

- **Resolve/Unresolve workflow** — md-review generates an artifact, not a thread. Resolution belongs in the host platform.
- **Avatar / author images** — out of scope; this is a single-author review (the `--reviewer` field names them).
- **Filtering by severity** — the jump-nav lists them all; severity badges already group them visually. Filter UI would add JS complexity without much value for a typical 3-10-finding review.
- **Cross-PR comparison** — single review, single artifact.
- **Re-review threading** — same reason; artifact, not thread.

## Sources

### 1. GitHub PR review UI
The reference implementation that established expectations: per-line inline comments, severity through icon (😄 / 👍 / 🚀 reactions), file/folder tree on the left, top-level summary. Our 2-col layout is a simplification: we keep the spatial proximity but drop the inline-thread complication.

### 2. GitLab MR review UI
Similar to GitHub. Adds: sticky hunk-context header (the function name after `@@`). We render this in the hunk-head.

### 3. Reviewable.io
Argued for a more structured review process with explicit annotation state (resolved, deferred, addressed). Our artifact doesn't have state — it's a snapshot of one reviewer's findings — but the jump-nav with per-finding "(#N)" reference is borrowed from Reviewable's "comment numbering" UX.

### 4. CodeStream (now part of New Relic)
Pioneered the margin-comment pattern in IDE plugins: code in the editor, comments in a right-side panel aligned to the relevant line. The 2-col layout in md-review mirrors that pattern for a single-file artifact.

### 5. *Software Engineering at Google* (Manshreck & Wright, O'Reilly 2020), Ch. 9 "Code Review"
- "The review summary at the top is the most-read element"
- "Comments must be anchored to specific lines"
- "Approval should be explicit"

Three claims, three corresponding UI elements (jump-nav, hunk-anchored annotations, LGTM/approval bar).

### 6. *People + AI Guidebook* (Google PAIR, pair.withgoogle.com)
For AI-assisted code review specifically: the artifact should make clear who the reviewer is (the `--reviewer` field is mandatory for exactly this reason). An AI-generated review without a named human reviewer is an artifact looking for ownership; we refuse to render it.

### 7. NN/g — *Web Page Scanning Patterns* (Jakob Nielsen, 2006, updated 2024)
The F-shape reading pattern: users fixate on the top + left edges first. Our jump-nav (top) + diff (left column) + annotation (right column) honors this — the reader sees what's most important first.

## Applied to `md-review`

`review_html_renderer.py` emits the jump-nav at top, the 2-col `.hunk-row` for each diff block, and the mandatory reviewer footer. It refuses to render without `--reviewer` (rule 1) and refuses to render without any hunks (rule 2 — wrong skill, route to md-document). Resolution / threading / cross-PR comparison are out of scope.

## references/severity_coding.md (inlined)

# Severity Coding

**Why this exists:** Code-review annotations need a severity dimension or every comment carries the same weight. This skill ships a default 4-tier convention (BLOCKER / MAJOR / MINOR / NIT), accepts custom conventions via `--severity-convention`, and enforces WCAG 1.4.1 (color is not the sole signal — every badge has color + icon + aria-label).

## The default convention

| Tier | Meaning | Source | Visual |
|---|---|---|---|
| **BLOCKER** | Must fix before merge. Author cannot proceed without addressing. | Found in many engineering teams' written conventions; Google calls this "must-fix" | Filled square ■ + derived danger color (accent rotated 120° toward red) |
| **MAJOR** | Strongly recommended. Author should address unless they have a good counter-argument. | Common in Google's *Code Review Developer Guide* as the "non-nit substantive comment" | Filled triangle ▲ + `--md-warn` |
| **MINOR** | Worth fixing. Reasonable to address now; reasonable to defer. | Common middle tier | Filled circle ● + `--md-link` |
| **NIT** | Cosmetic / style preference. Author may address or ignore. | Google's nit: prefix is the canonical example | Open circle ◦ + `--md-text-muted` |

Position 0 (BLOCKER) is most severe; position 3 (NIT) is least. Position determines the `severity_rank` field in the JSON output, which the renderer uses for sort + display order.

## Custom conventions

`--severity-convention "critical,important,suggestion,nit"` swaps the tier list. Same rank ordering applies (position 0 = most severe). Renderer uses the same icon/color mapping when the tier name matches a default; otherwise falls back to the `_text-muted` token + open-circle icon for the unknown tier.

## WCAG 1.4.1 — color is not the sole signal

Every severity badge ships:
1. **Color** — derived from the design-system palette, validated for AA contrast against bg.
2. **Icon** — ■ / ▲ / ● / ◦ — a glyph that's distinct shape-wise. (Deuteranopic readers see the shape difference even if the color difference is muted.)
3. **`aria-label`** — full text spelled out: "Blocker — must fix before merge". Screen readers announce this; sighted readers don't see it but get the icon + color + text.
4. **Text label** — the severity name itself ("BLOCKER") is in the badge. Triple-redundancy: color, icon, text.

A reader who is completely color-blind, or viewing on a grayscale monitor, or screen-reading the page, still has full access to severity.

## What we deliberately don't do

- **Emoji icons** — render inconsistently across OS / font (Windows vs macOS vs Linux vs iOS), break in monochrome printing. We use Unicode geometric shapes (■▲●◦) that ship with every system font.
- **Color-only badges** — the WCAG floor.
- **Severity arithmetic** — no "this PR has score X = blockers × 10 + majors × 3 + …" auto-rollup. Review quality is qualitative; numeric rollups create gaming incentives.
- **Auto-block merge based on severity** — that's a CI concern, not a renderer concern.

## Sources

### 1. WCAG 2.2 §1.4.1 *Use of Color* (w3.org/WAI/WCAG22)
The hard rule: color must not be the only visual means of conveying information. Our color + icon + label + aria-label is the canonical implementation.

### 2. Google *Code Review Developer Guide* (google.github.io/eng-practices/review/reviewer)
Source of the `nit:` prefix convention and the "blocker / major / minor / nit" taxonomy. We adopt it as the default.

### 3. *Software Engineering at Google* (Manshreck & Wright, O'Reilly 2020), Ch. 9
The taxonomy is documented here: blockers are tickets that fail review; nits are "I'd prefer X but it's not a blocker"; majors are substantive comments.

### 4. Phabricator / Sourcegraph / Reviewable.io
Each tool ships its own severity vocabulary; ours is compatible by adopting the most-common 4-tier convention.

### 5. Don Norman — *The Design of Everyday Things* (2013 ed., Basic Books)
The "signifier" concept: visual elements must communicate function. A red badge is a signifier; a red badge that says "BLOCKER" with a filled square is a stronger signifier; a red badge with `aria-label="Blocker — must fix before merge"` adds the non-visual channel.

### 6. NN/g — *Color in UX* (Therese Fessenden, 2024)
Empirical: relying on color alone fails for 8% of male readers (red-green color blindness). The triple-redundancy approach is standard.

### 7. Anil Dash — *The Web We Lost* (dashes.com, 2012)
Indirectly: portable web artifacts. A single-file review must render correctly even when CSS variables fail to load — which is why the badge text label (in addition to color + icon) is essential. If `var(--md-warn)` doesn't resolve, the user still sees "MAJOR" with a triangle.

## Applied to `md-review`

The `_render_severity_badge` helper in `review_html_renderer.py` emits the color + icon + label + aria-label combo for every severity, derived from the design-system palette. The convention is overridable via `--severity-convention`. Refuses to render a badge with color alone.

## assets/md_review_template.html (inlined)

```html
<!DOCTYPE html>
<!--
  md_review_template.html — Reference shape for review_html_renderer.py output.

  Documents the canonical 2-column review HTML. The actual renderer produces
  this same shape dynamically from a parsed diff (diff_parser.py) plus
  annotations (annotation_extractor.py) plus the design-system config.

  See: review_html_renderer.py for the live implementation.
-->
<html lang="en">
<head>
<meta charset="utf-8">
<title>{{PR_TITLE}}</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family={{HEADING_FONT}}&family={{BODY_FONT}}&display=swap">
<style>
:root {
    /* 12 brand tokens from design-system.derived_palette */
    --md-bg: {{BG}}; --md-surface: {{SURFACE}}; --md-border: {{BORDER}};
    --md-text: {{TEXT}}; --md-text-muted: {{TEXT_MUTED}};
    --md-accent: {{ACCENT}}; --md-accent-soft: {{ACCENT_SOFT}};
    --md-code-bg: {{CODE_BG}}; --md-link: {{LINK}}; --md-link-hover: {{LINK_HOVER}};
    --md-success: {{SUCCESS}}; --md-warn: {{WARN}};
    /* Computed danger: accent hue rotated 120° toward red */
    --md-danger: {{DANGER}};
}
/* ... BASE_CSS ... */
</style>
</head>
<body class="style-{{DESIGN_STYLE}}">

<header><h1>{{PR_TITLE}}</h1></header>

<!-- TOP JUMP-NAV: findings list with severity badges + preview + jump links -->
<nav class="jump-nav" aria-label="Review annotations">
    <h2>Findings (1 BLOCKER · 2 MAJOR · 3 MINOR · 1 NIT)</h2>
    <ul>
        <li>
            <span class="sev-badge" style="color: var(--md-danger)" role="status"
                  aria-label="Blocker — must fix before merge">
                <span class="sev-icon" aria-hidden="true">■</span>BLOCKER
            </span>
            <a href="#ann-0">SQL injection — user input goes straight into a string-formatted query…</a>
            <span class="nav-target">#1</span>
        </li>
        <!-- ... more findings ... -->
    </ul>
</nav>

<!-- 2-COLUMN HUNK ROW: diff on left, annotation cards on right -->
<div class="hunk-row">
    <div class="hunk" id="hunk-b0-f0-h0">
        <div class="hunk-head">
            <strong>payments/retry.py</strong>
            <span>@10 → @10</span>
            <span>def schedule_retry(payment_id, attempt)</span>
        </div>
        <pre>
            <div class="line context">
                <span class="lo">10</span><span class="ln">10</span>
                <span class="mark" aria-hidden="true"> </span>
                <span class="src">    if attempt > MAX_ATTEMPTS:</span>
            </div>
            <div class="line deletion">
                <span class="lo">11</span><span class="ln"></span>
                <span class="mark" aria-hidden="true">−</span>
                <span class="src">    return _enqueue(payment_id, delay)</span>
            </div>
            <div class="line addition">
                <span class="lo"></span><span class="ln">12</span>
                <span class="mark" aria-hidden="true">+</span>
                <span class="src">    jitter = random.uniform(0, delay * 0.1)</span>
            </div>
        </pre>
    </div>
    <div class="hunk-annotations">
        <div class="annotation" id="ann-0" style="border-left-color: var(--md-warn)">
            <div class="annotation-head">
                <span class="sev-badge" style="color: var(--md-warn)"
                      role="status" aria-label="Major — strongly recommended fix">
                    <span class="sev-icon" aria-hidden="true">▲</span>MAJOR
                </span>
                <a href="#hunk-b0-f0-h0">jump to diff →</a>
            </div>
            <div class="annotation-body">
                <code>random.uniform()</code> is not seeded — tests will be flaky.
            </div>
        </div>
    </div>
</div>

<!-- UNANCHORED ANNOTATIONS: general comments not attached to any hunk -->
<h2>General comments</h2>
<div class="hunk-annotations">
    <div class="annotation unanchored" id="ann-N">
        <div class="annotation-head">
            <span class="sev-badge" style="color: var(--md-text-muted)"
                  role="status" aria-label="Nit — cosmetic preference">
                <span class="sev-icon" aria-hidden="true">◦</span>NIT
            </span>
        </div>
        <div class="annotation-body">PR title could mention "retry" explicitly.</div>
    </div>
</div>

<!-- MANDATORY REVIEWER FOOTER: refuses to render without --reviewer -->
<footer class="review-footer">
    <span>Reviewer: <strong>{{REVIEWER_NAME}}</strong></span>
    <span>· {{COMPANY_NAME}}</span>
    <span style="margin-left:auto">Generated by markdown-html / md-review</span>
</footer>

</body>
</html>
```

## scripts/annotation_extractor.py (inlined — save as annotation_extractor.py to run)

```python
#!/usr/bin/env python3
"""annotation_extractor.py - Extract severity-tagged review annotations from markdown.

Stdlib-only. Scans the same markdown source the diff_parser walks, finds
severity callouts and inline review markers, and attaches each annotation to
the nearest preceding diff block. The result is what the renderer puts in
the right margin of the 2-column layout.

Severity conventions accepted:

  GFM callouts (preferred):
      > [!BLOCKER]    must-fix before merge
      > [!MAJOR]      strongly recommend addressing
      > [!MINOR]      worth fixing
      > [!NIT]        cosmetic / style preference

  Inline markers (legacy, less structured):
      blocker: <prose>
      major:   <prose>
      minor:   <prose>
      nit:     <prose>
      LGTM     (treated as APPROVAL marker; not severity-coded)

The --severity-convention flag accepts a custom 4-tier ordering, e.g.
"critical,important,suggestion,nit" — but defaults to the BLOCKER/MAJOR/
MINOR/NIT convention. The order matters: position 0 = most severe.

Attachment heuristic: each annotation attaches to the most recent diff block
that appeared above it in the markdown source (by source line number). If
no diff appears above, the annotation is "unanchored" and the renderer
shows it in a "general comments" section.

NO LLM CALLS. Pure regex + line-index attachment.

Usage:
    python annotation_extractor.py --input review.md --diff-blocks hunks.json
    python annotation_extractor.py --sample
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path
from typing import Any

DEFAULT_SEVERITY_CONVENTION = ["BLOCKER", "MAJOR", "MINOR", "NIT"]

CALLOUT_OPEN_RE = re.compile(r"^>\s*\[!([A-Z]+)\]\s*$")
BLOCKQUOTE_RE = re.compile(r"^>\s?(.*)$")
INLINE_MARKER_RE = re.compile(r"^(?P<sev>[A-Za-z]+):\s+(?P<body>.+)$")
APPROVAL_RE = re.compile(r"^(LGTM|👍|approved|approve)\s*$", re.IGNORECASE)


def extract_annotations(
    text: str,
    diff_blocks: dict[str, Any] | None,
    severity_convention: list[str],
) -> dict[str, Any]:
    """Returns {annotations: [...], approvals: [...], summary: {...}}."""
    lines = text.splitlines()
    upper_severities = {s.upper() for s in severity_convention}

    # Index of diff-block source lines, for attachment lookup
    diff_source_lines: list[tuple[int, int]] = []  # (source_line, block_index)
    if diff_blocks:
        for b in diff_blocks.get("blocks", []):
            diff_source_lines.append((b["source_line"], b["block_index"]))

    def nearest_preceding_block(line_index: int) -> int | None:
        best: int | None = None
        for src_line, block_idx in diff_source_lines:
            if src_line <= line_index:
                best = block_idx
            else:
                break
        return best

    annotations: list[dict[str, Any]] = []
    approvals: list[dict[str, Any]] = []

    i = 0
    while i < len(lines):
        ln = lines[i]

        # GFM callout (multi-line)
        m_open = CALLOUT_OPEN_RE.match(ln)
        if m_open:
            severity_raw = m_open.group(1).upper()
            body_lines: list[str] = []
            j = i + 1
            while j < len(lines):
                bq = BLOCKQUOTE_RE.match(lines[j])
                if not bq:
                    break
                body_lines.append(bq.group(1))
                j += 1
            if severity_raw in upper_severities:
                annotations.append({
                    "kind": "callout",
                    "severity": severity_raw,
                    "severity_rank": severity_convention.index(
                        next(s for s in severity_convention if s.upper() == severity_raw)
                    ),
                    "body": " ".join(b.strip() for b in body_lines).strip(),
                    "source_line": i,
                    "attached_block": nearest_preceding_block(i),
                })
            i = j
            continue

        # Approval marker (LGTM, etc.)
        if APPROVAL_RE.match(ln.strip()):
            approvals.append({
                "kind": "approval",
                "marker": ln.strip(),
                "source_line": i,
                "attached_block": nearest_preceding_block(i),
            })
            i += 1
            continue

        # Inline marker (single-line, prose-leading)
        m_inline = INLINE_MARKER_RE.match(ln.strip())
        if m_inline:
            sev_raw = m_inline.group("sev").upper()
            if sev_raw in upper_severities:
                annotations.append({
                    "kind": "inline",
                    "severity": sev_raw,
                    "severity_rank": severity_convention.index(
                        next(s for s in severity_convention if s.upper() == sev_raw)
                    ),
                    "body": m_inline.group("body").strip(),
                    "source_line": i,
                    "attached_block": nearest_preceding_block(i),
                })
        i += 1

    # Sort annotations primarily by source_line (preserves narrative order
    # in the renderer's jump-nav), then group by severity in summary.
    annotations.sort(key=lambda a: a["source_line"])

    counts_by_severity: dict[str, int] = {}
    for a in annotations:
        counts_by_severity[a["severity"]] = counts_by_severity.get(a["severity"], 0) + 1

    return {
        "annotations": annotations,
        "approvals": approvals,
        "summary": {
            "total_annotations": len(annotations),
            "total_approvals": len(approvals),
            "counts_by_severity": counts_by_severity,
            "severity_convention": severity_convention,
        },
    }


def main(argv: list[str]) -> int:
    p = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    p.add_argument("--input", help="Path to markdown file, or '-' for stdin")
    p.add_argument("--diff-blocks", help="Path to diff_parser JSON output (for attachment)")
    p.add_argument("--severity-convention",
                   default=",".join(DEFAULT_SEVERITY_CONVENTION),
                   help="Comma-separated severity tier list, most-to-least severe. "
                        "Default: BLOCKER,MAJOR,MINOR,NIT")
    p.add_argument("--output", help="Path to write JSON output (else stdout)")
    p.add_argument("--sample", action="store_true",
                   help="Run on a built-in sample PR review")
    args = p.parse_args(argv)

    severity_convention = [s.strip().upper() for s in args.severity_convention.split(",")]
    if len(severity_convention) < 2:
        print("error: --severity-convention needs at least 2 tiers", file=sys.stderr)
        return 2

    if args.sample:
        sys.path.insert(0, str(Path(__file__).resolve().parent))
        import diff_parser
        text = diff_parser.SAMPLE_MARKDOWN
        diff_blocks = diff_parser.parse_markdown_for_diffs(text)
    elif args.input:
        text = sys.stdin.read() if args.input == "-" else Path(args.input).read_text(encoding="utf-8")
        diff_blocks = (
            json.loads(Path(args.diff_blocks).read_text(encoding="utf-8"))
            if args.diff_blocks else None
        )
    else:
        p.print_help()
        return 0

    result = extract_annotations(text, diff_blocks, severity_convention)
    payload = json.dumps(result, indent=2)
    if args.output:
        Path(args.output).write_text(payload, encoding="utf-8")
        print(f"wrote {args.output}: {result['summary']['total_annotations']} annotations, "
              f"{result['summary']['total_approvals']} approvals, "
              f"counts={result['summary']['counts_by_severity']}")
    else:
        print(payload)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
```

## scripts/diff_parser.py (inlined — save as diff_parser.py to run)

````python
#!/usr/bin/env python3
"""diff_parser.py - Extract unified-diff hunks from markdown code review notes.

Stdlib-only. Scans markdown for ```diff fenced code blocks (the convention used
in PR writeups), parses each one as a unified diff, and returns structured
hunk data the renderer can lay out as a 2-column annotated diff.

Pattern (the standard unified-diff shape):

    ```diff
    --- a/path/to/file.py
    +++ b/path/to/file.py
    @@ -10,7 +10,8 @@ def existing_context
     context line (unchanged)
    -removed line
    +added line
    +another added line
     context line
    @@ -50,3 +51,4 @@
     ...
    ```

Also accepts:
  - Multiple ```diff blocks (each treated as a separate "section")
  - Inline-fenced diffs (no language tag) IF --infer-diff is passed
  - Per-hunk @@ header context strings (preserved in output)

NO LLM CALLS. Pure regex + state machine.

Usage:
    python diff_parser.py --input review.md --output hunks.json
    python diff_parser.py --sample
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path
from typing import Any

FENCE_OPEN_RE = re.compile(r"^```(diff)?\s*$")
FENCE_CLOSE_RE = re.compile(r"^```\s*$")
FILE_OLD_RE = re.compile(r"^---\s+(?:a/)?(.+?)\s*$")
FILE_NEW_RE = re.compile(r"^\+\+\+\s+(?:b/)?(.+?)\s*$")
HUNK_RE = re.compile(
    r"^@@\s+-(\d+)(?:,(\d+))?\s+\+(\d+)(?:,(\d+))?\s+@@\s*(.*)$"
)


def _parse_hunk_body(lines: list[str], old_start: int, new_start: int) -> list[dict[str, Any]]:
    """Walk hunk body lines and assign source-side and target-side line numbers."""
    body: list[dict[str, Any]] = []
    old_num = old_start
    new_num = new_start
    for ln in lines:
        if not ln:
            # treat as context (truly empty line in diff)
            body.append({"kind": "context", "text": "", "old": old_num, "new": new_num})
            old_num += 1
            new_num += 1
            continue
        prefix = ln[0]
        text = ln[1:] if len(ln) > 1 else ""
        if prefix == "+":
            body.append({"kind": "addition", "text": text, "old": None, "new": new_num})
            new_num += 1
        elif prefix == "-":
            body.append({"kind": "deletion", "text": text, "old": old_num, "new": None})
            old_num += 1
        elif prefix == " ":
            body.append({"kind": "context", "text": text, "old": old_num, "new": new_num})
            old_num += 1
            new_num += 1
        elif prefix == "\\":
            body.append({"kind": "meta", "text": text.strip(), "old": None, "new": None})
        else:
            # Unknown line — preserve as context with the raw prefix
            body.append({"kind": "context", "text": ln, "old": old_num, "new": new_num})
            old_num += 1
            new_num += 1
    return body


def _parse_single_diff(block_lines: list[str]) -> list[dict[str, Any]]:
    """Parse one fenced diff block. Returns a list of file entries.

    File entry shape:
        {
            "path_old": str | None,
            "path_new": str | None,
            "hunks": [
                {"old_start": int, "new_start": int, "header_context": str,
                 "lines": [...], "hunk_index_in_block": int}
            ]
        }
    """
    files: list[dict[str, Any]] = []
    current_file: dict[str, Any] | None = None
    current_hunk: dict[str, Any] | None = None
    hunk_body: list[str] = []
    hunk_index_in_block = 0

    def flush_hunk() -> None:
        nonlocal current_hunk, hunk_body, hunk_index_in_block
        if current_hunk is None or current_file is None:
            current_hunk = None
            hunk_body = []
            return
        current_hunk["lines"] = _parse_hunk_body(
            hunk_body, current_hunk["old_start"], current_hunk["new_start"]
        )
        current_hunk["hunk_index_in_block"] = hunk_index_in_block
        hunk_index_in_block += 1
        current_file["hunks"].append(current_hunk)
        current_hunk = None
        hunk_body = []

    def flush_file() -> None:
        nonlocal current_file
        flush_hunk()
        if current_file:
            files.append(current_file)
            current_file = None

    for raw in block_lines:
        m_old = FILE_OLD_RE.match(raw)
        m_new = FILE_NEW_RE.match(raw)
        m_hunk = HUNK_RE.match(raw)

        if m_old:
            # New file boundary; flush previous
            flush_file()
            current_file = {"path_old": m_old.group(1), "path_new": None, "hunks": []}
            continue
        if m_new:
            if current_file is None:
                current_file = {"path_old": None, "path_new": m_new.group(1), "hunks": []}
            else:
                current_file["path_new"] = m_new.group(1)
            continue
        if m_hunk:
            flush_hunk()
            current_hunk = {
                "old_start": int(m_hunk.group(1)),
                "old_count": int(m_hunk.group(2) or 1),
                "new_start": int(m_hunk.group(3)),
                "new_count": int(m_hunk.group(4) or 1),
                "header_context": m_hunk.group(5).strip(),
                "lines": [],
            }
            continue
        if current_hunk is not None:
            hunk_body.append(raw)

    flush_file()
    return files


def parse_markdown_for_diffs(text: str, infer_unfenced: bool = False) -> dict[str, Any]:
    """Top-level: find every ```diff block and parse it.

    Returns:
        {
            "blocks": [
                {"block_index": int, "files": [...]},
                ...
            ],
            "summary": {"total_files": int, "total_hunks": int, "total_blocks": int}
        }
    """
    lines = text.splitlines()
    in_block = False
    is_diff_block = False
    block_buf: list[str] = []
    blocks: list[dict[str, Any]] = []
    block_index = 0
    block_line_starts: list[int] = []

    i = 0
    while i < len(lines):
        ln = lines[i]
        if not in_block:
            m = FENCE_OPEN_RE.match(ln)
            if m:
                in_block = True
                lang = m.group(1)
                is_diff_block = (lang == "diff")
                block_buf = []
                block_line_starts.append(i)
        else:
            if FENCE_CLOSE_RE.match(ln):
                if is_diff_block:
                    files = _parse_single_diff(block_buf)
                    blocks.append({
                        "block_index": block_index,
                        "source_line": block_line_starts[block_index],
                        "files": files,
                    })
                    block_index += 1
                elif infer_unfenced:
                    # Try to detect if this looks like a diff (starts with --- / +++ / @@)
                    head = "\n".join(block_buf[:3])
                    if "@@" in head or head.startswith("---") or head.startswith("+++"):
                        files = _parse_single_diff(block_buf)
                        blocks.append({
                            "block_index": block_index,
                            "source_line": block_line_starts[block_index],
                            "files": files,
                            "inferred": True,
                        })
                        block_index += 1
                in_block = False
                is_diff_block = False
                block_buf = []
            else:
                block_buf.append(ln)
        i += 1

    total_files = sum(len(b["files"]) for b in blocks)
    total_hunks = sum(
        sum(len(f["hunks"]) for f in b["files"]) for b in blocks
    )

    return {
        "blocks": blocks,
        "summary": {
            "total_files": total_files,
            "total_hunks": total_hunks,
            "total_blocks": len(blocks),
        },
    }


SAMPLE_MARKDOWN = """# PR Review: Add payment retry logic

Two changes worth flagging.

```diff
--- a/payments/retry.py
+++ b/payments/retry.py
@@ -10,7 +10,8 @@ def schedule_retry(payment_id, attempt):
     if attempt > MAX_ATTEMPTS:
         return None
     delay = 2 ** attempt
-    return _enqueue(payment_id, delay)
+    jitter = random.uniform(0, delay * 0.1)
+    return _enqueue(payment_id, delay + jitter)
```

> [!MAJOR]
> This `random.uniform()` call is not seeded. In test runs it'll produce
> non-deterministic retry delays — make tests flaky.

```diff
--- a/payments/queue.py
+++ b/payments/queue.py
@@ -40,3 +40,7 @@ def _enqueue(payment_id, delay):
     redis.zadd("retries", {payment_id: time.time() + delay})
     log.info("scheduled", payment_id=payment_id, delay=delay)
+
+def cancel_retries(payment_id):
+    redis.zrem("retries", payment_id)
+    log.info("cancelled retries", payment_id=payment_id)
```

> [!NIT]
> Minor — would prefer `log.info("retries.cancelled", ...)` (dotted event name).
"""


def main(argv: list[str]) -> int:
    p = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    p.add_argument("--input", help="Path to markdown file, or '-' for stdin")
    p.add_argument("--output", help="Path to write JSON output (else stdout)")
    p.add_argument("--infer-diff", action="store_true",
                   help="Also parse unfenced or language-less blocks that look like diffs")
    p.add_argument("--sample", action="store_true",
                   help="Parse a built-in sample PR-review markdown")
    args = p.parse_args(argv)

    if args.sample:
        text = SAMPLE_MARKDOWN
    elif args.input:
        text = sys.stdin.read() if args.input == "-" else Path(args.input).read_text(encoding="utf-8")
    else:
        p.print_help()
        return 0

    result = parse_markdown_for_diffs(text, infer_unfenced=args.infer_diff)
    payload = json.dumps(result, indent=2)
    if args.output:
        Path(args.output).write_text(payload, encoding="utf-8")
        print(f"wrote {args.output}: {result['summary']['total_files']} files, "
              f"{result['summary']['total_hunks']} hunks across "
              f"{result['summary']['total_blocks']} diff blocks")
    else:
        print(payload)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
````

## scripts/review_html_renderer.py (inlined — save as review_html_renderer.py to run)

```python
#!/usr/bin/env python3
"""review_html_renderer.py - Render parsed diffs + annotations into a 2-column HTML review.

Stdlib-only. Combines:
  - diff_parser.py output (hunks per file)
  - annotation_extractor.py output (severity-tagged margin notes)
  - design-system config (12-token palette + typography + design_style)

into a single-file HTML page with:

  * Top jump-nav: every annotation listed with severity badge + file:line + 1-line preview
    (Click jumps to the annotation in the right margin and highlights the hunk)
  * 2-column layout: diff on left, annotation cards on right
    (Falls back to stacked layout on viewports < 900px)
  * Per-line diff coloring: additions in success-tinted bg, deletions in warn-tinted bg
  * Severity badges: icon + color + aria-label (WCAG 1.4.1 — color is NOT the sole signal)
  * Mandatory "Reviewer:" footer (refuses to render without --reviewer)

NO LLM CALLS. Pure templating + config-driven CSS.

Single-file output: all CSS + (optional) JS inline. Only external is Google
Fonts CSS for typography (same discipline as md-document; no Prism here —
we render diff coloring ourselves with stable conventions).

Usage:
    python review_html_renderer.py \\
        --diff-blocks hunks.json \\
        --annotations annotations.json \\
        --reviewer "Jane Doe" \\
        --output review.html

    python review_html_renderer.py --sample --reviewer "Sample Reviewer" --output /tmp/review.html
"""

from __future__ import annotations

import argparse
import html
import json
import os
import sys
from pathlib import Path
from typing import Any

_DESIGN_SYSTEM_SCRIPTS = (
    Path(__file__).resolve().parent.parent.parent / "design-system" / "scripts"
)
sys.path.insert(0, str(_DESIGN_SYSTEM_SCRIPTS))
try:
    import config_loader as _cfg
    import brand_palette_validator as _bpv
except ImportError:
    _cfg = None
    _bpv = None


# ----- Severity → visual mapping (color + icon + aria-label) -------------------
# Color is NOT the sole signal (WCAG 1.4.1). Every badge has an icon and an
# aria-label that's announced by screen readers.

SEVERITY_DEFAULTS = {
    # severity_name: {token_key_in_palette, icon_text, aria_phrase}
    "BLOCKER":   {"token": "_danger", "icon": "■",  "aria": "Blocker — must fix before merge"},
    "MAJOR":     {"token": "--md-warn", "icon": "▲", "aria": "Major — strongly recommended fix"},
    "MINOR":     {"token": "--md-link", "icon": "●", "aria": "Minor — worth fixing"},
    "NIT":       {"token": "--md-text-muted", "icon": "◦", "aria": "Nit — cosmetic preference"},
}


def _derive_danger_color(palette: dict[str, str]) -> str:
    """Compute a 'danger' color by rotating the accent hue toward red.

    Falls back to a generic red if the palette is unavailable.
    """
    if not palette or _bpv is None:
        return "#D04646"
    accent_hex = palette.get("--md-accent", "#D04646")
    try:
        rgb = _bpv.parse_hex(accent_hex)
        # Rotate hue toward red (0°) — pick the shorter rotation that lands near red
        target = _bpv.shift_hue(rgb, -120)  # rotate 120° toward red
        return _bpv.rgb_to_hex(target)
    except Exception:
        return "#D04646"


def _resolve_severity_color(severity: str, palette: dict[str, str], danger: str) -> str:
    sev = severity.upper()
    spec = SEVERITY_DEFAULTS.get(sev, {"token": "--md-text-muted"})
    token = spec["token"]
    if token == "_danger":
        return danger
    return palette.get(token, "#888888")


def _palette_to_css(palette: dict[str, str]) -> str:
    if not palette:
        palette = {
            "--md-bg": "#0E1E38", "--md-surface": "#142B50", "--md-border": "#1A3868",
            "--md-text": "#F7F7F2", "--md-text-muted": "rgba(247, 247, 242, 0.68)",
            "--md-accent": "#00D4AA", "--md-accent-soft": "rgba(0, 212, 170, 0.14)",
            "--md-code-bg": "#122648",
            "--md-link": "#00D4AA", "--md-link-hover": "#08FECE",
            "--md-success": "#10A85C", "--md-warn": "#C87C10",
        }
    return "\n".join(f"    {k}: {v};" for k, v in palette.items())


def _font_url(heading: str, body: str) -> str:
    families = sorted({heading, body})
    parts = "&".join(f"family={f.replace(' ', '+')}:wght@400;600" for f in families)
    return f"https://fonts.googleapis.com/css2?{parts}&display=swap"


def _font_stack(name: str) -> str:
    fallback = ("Georgia, serif" if name in
                ("Playfair Display", "Merriweather", "Lora", "Source Serif 4")
                else "system-ui, -apple-system, sans-serif")
    return f"'{name}', {fallback}"


BASE_CSS = """
:root {
__PALETTE__
    --md-danger: __DANGER__;
    --md-font-heading: __HEADING_FONT__;
    --md-font-body: __BODY_FONT__;
    --md-font-mono: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace;
}

* { box-sizing: border-box; }
html { scroll-behavior: smooth; }
body {
    margin: 0;
    padding: 2rem 1.5rem;
    background: var(--md-bg);
    color: var(--md-text);
    font-family: var(--md-font-body);
    font-size: 16px;
    line-height: 1.55;
    max-width: 1400px;
    margin-left: auto;
    margin-right: auto;
}

h1, h2, h3 { font-family: var(--md-font-heading); color: var(--md-text); margin: 0 0 0.5em; line-height: 1.25; }
h1 { font-size: 1.75rem; }
h2 { font-size: 1.25rem; margin-top: 2rem; padding-bottom: 0.3em; border-bottom: 1px solid var(--md-border); }
a { color: var(--md-link); }

/* Severity badges (color + icon + aria-label — WCAG 1.4.1) */
.sev-badge {
    display: inline-flex;
    align-items: center;
    gap: 0.35em;
    font-family: var(--md-font-heading);
    font-weight: 600;
    font-size: 0.75rem;
    letter-spacing: 0.05em;
    padding: 0.15em 0.55em;
    border-radius: 999px;
    border: 1px solid currentColor;
    background: var(--md-bg);
}
.sev-icon { font-family: var(--md-font-mono); font-size: 0.875em; }

/* Top jump-nav */
nav.jump-nav {
    background: var(--md-surface);
    border: 1px solid var(--md-border);
    border-radius: 10px;
    padding: 1rem 1.25rem;
    margin: 1.5rem 0 2rem;
}
nav.jump-nav h2 { margin-top: 0; font-size: 1rem; border: none; padding: 0; }
nav.jump-nav ul { list-style: none; padding: 0; margin: 0.75rem 0 0; display: grid; gap: 0.4rem; }
nav.jump-nav li { display: flex; align-items: center; gap: 0.75rem; flex-wrap: wrap; }
nav.jump-nav a {
    color: var(--md-text);
    text-decoration: none;
    flex: 1;
    border-radius: 4px;
    padding: 0.2em 0.4em;
}
nav.jump-nav a:hover { background: var(--md-accent-soft); color: var(--md-accent); }
nav.jump-nav .nav-target {
    color: var(--md-text-muted);
    font-family: var(--md-font-mono);
    font-size: 0.875rem;
}
nav.jump-nav .nav-preview { color: var(--md-text-muted); font-size: 0.875rem; }

/* 2-column hunk layout */
.hunk-row {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 320px;
    gap: 1.25rem;
    margin: 1.5rem 0 2rem;
    scroll-margin-top: 1rem;
}
@media (max-width: 900px) {
    .hunk-row { grid-template-columns: 1fr; }
    .hunk-annotations { order: 2; }
}

.hunk {
    background: var(--md-code-bg);
    border: 1px solid var(--md-border);
    border-radius: 8px;
    overflow: hidden;
}
.hunk-head {
    background: var(--md-surface);
    border-bottom: 1px solid var(--md-border);
    padding: 0.5rem 0.85rem;
    font-family: var(--md-font-mono);
    font-size: 0.8125rem;
    color: var(--md-text-muted);
    display: flex;
    flex-wrap: wrap;
    gap: 0.75rem;
}
.hunk-head strong { color: var(--md-text); font-weight: 600; }
.hunk pre {
    margin: 0;
    padding: 0;
    background: transparent;
    font-family: var(--md-font-mono);
    font-size: 0.8125rem;
    line-height: 1.55;
    overflow-x: auto;
}
.hunk .line {
    display: grid;
    grid-template-columns: 3.5em 3.5em 1.25em 1fr;
    padding-right: 0.75rem;
}
.hunk .ln, .hunk .lo {
    color: var(--md-text-muted);
    padding: 0 0.5em;
    text-align: right;
    user-select: none;
    border-right: 1px solid var(--md-border);
    font-size: 0.75rem;
}
.hunk .mark { text-align: center; user-select: none; color: var(--md-text-muted); }
.hunk .src { padding-left: 0.5em; white-space: pre; overflow-wrap: normal; }
.hunk .line.addition { background: color-mix(in srgb, var(--md-success) 15%, transparent); }
.hunk .line.addition .mark { color: var(--md-success); }
.hunk .line.deletion { background: color-mix(in srgb, var(--md-warn) 12%, transparent); }
.hunk .line.deletion .mark { color: var(--md-warn); }
.hunk .line.meta { color: var(--md-text-muted); font-style: italic; padding-left: 1em; }

/* Annotation cards on the right */
.hunk-annotations { display: grid; gap: 0.75rem; align-content: start; }
.annotation {
    background: var(--md-surface);
    border: 1px solid var(--md-border);
    border-left-width: 4px;
    border-radius: 8px;
    padding: 0.75rem 0.85rem;
}
.annotation .annotation-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 0.5rem;
    margin-bottom: 0.4rem;
}
.annotation .annotation-body { font-size: 0.9375rem; line-height: 1.5; color: var(--md-text); }
.annotation .annotation-body code {
    font-family: var(--md-font-mono);
    background: var(--md-code-bg);
    padding: 0.1em 0.3em;
    border-radius: 4px;
    font-size: 0.875em;
}
.annotation.unanchored { border-left-color: var(--md-text-muted); }

/* Reviewer footer */
footer.review-footer {
    margin-top: 3rem;
    padding-top: 1.5rem;
    border-top: 1px solid var(--md-border);
    color: var(--md-text-muted);
    font-size: 0.9375rem;
    display: flex;
    align-items: center;
    gap: 1rem;
    flex-wrap: wrap;
}
footer.review-footer strong { color: var(--md-text); }

/* Approval bar (LGTM markers) */
.approval-bar {
    background: color-mix(in srgb, var(--md-success) 12%, transparent);
    border: 1px solid var(--md-success);
    color: var(--md-success);
    padding: 0.5rem 0.85rem;
    border-radius: 8px;
    margin: 1rem 0;
    font-weight: 600;
    font-family: var(--md-font-heading);
}

@media (prefers-reduced-motion: reduce) {
    * { animation: none !important; transition: none !important; }
    html { scroll-behavior: auto; }
}
"""


def _hunk_anchor(block_idx: int, file_idx: int, hunk_idx: int) -> str:
    return f"hunk-b{block_idx}-f{file_idx}-h{hunk_idx}"


def _annotation_anchor(idx: int) -> str:
    return f"ann-{idx}"


def _render_severity_badge(severity: str, palette: dict[str, str], danger: str) -> str:
    spec = SEVERITY_DEFAULTS.get(severity.upper(), {"icon": "?", "aria": severity})
    color = _resolve_severity_color(severity, palette, danger)
    icon = html.escape(spec["icon"])
    aria = html.escape(spec["aria"])
    return (
        f'<span class="sev-badge" style="color: {color}" '
        f'role="status" aria-label="{aria}">'
        f'<span class="sev-icon" aria-hidden="true">{icon}</span>'
        f'{html.escape(severity.upper())}'
        f'</span>'
    )


def _render_hunk(file_idx: int, file_entry: dict[str, Any],
                 block_idx: int, hunk_idx: int) -> str:
    h = file_entry["hunks"][hunk_idx]
    path = file_entry.get("path_new") or file_entry.get("path_old") or "(unknown)"
    anchor = _hunk_anchor(block_idx, file_idx, hunk_idx)
    head = (
        f'<div class="hunk-head">'
        f'<strong>{html.escape(path)}</strong>'
        f'<span>@{h["old_start"]}{html.escape(" → ")}@{h["new_start"]}</span>'
        f'<span>{html.escape(h.get("header_context") or "")}</span>'
        f'</div>'
    )
    body_lines = []
    for ln in h["lines"]:
        kind = ln["kind"]
        mark = {"addition": "+", "deletion": "−", "context": " ", "meta": "\\"}.get(kind, " ")
        old = "" if ln.get("old") is None else str(ln["old"])
        new = "" if ln.get("new") is None else str(ln["new"])
        body_lines.append(
            f'<div class="line {kind}">'
            f'<span class="lo">{old}</span>'
            f'<span class="ln">{new}</span>'
            f'<span class="mark" aria-hidden="true">{mark}</span>'
            f'<span class="src">{html.escape(ln["text"])}</span>'
            f'</div>'
        )
    return (
        f'<div class="hunk" id="{anchor}">'
        f'{head}<pre>{"".join(body_lines)}</pre></div>'
    )


def _render_annotation(idx: int, ann: dict[str, Any],
                       palette: dict[str, str], danger: str,
                       anchor_for_block: dict[int, str]) -> str:
    color = _resolve_severity_color(ann["severity"], palette, danger)
    anchor_target = anchor_for_block.get(ann.get("attached_block"))
    target_link = (
        f'<a href="#{anchor_target}" '
        f'style="color: var(--md-text-muted); font-size: 0.75rem; '
        f'text-decoration: none">jump to diff →</a>'
        if anchor_target else ""
    )
    body = html.escape(ann["body"])
    # Re-inflate inline `code` for readability
    body = body.replace("`", "<code>", 1)
    while "<code>" in body and body.count("<code>") > body.count("</code>"):
        body = body.replace("`", "</code>", 1)
    return (
        f'<div class="annotation{" unanchored" if anchor_target is None else ""}" '
        f'id="{_annotation_anchor(idx)}" style="border-left-color: {color}">'
        f'<div class="annotation-head">'
        f'{_render_severity_badge(ann["severity"], palette, danger)}'
        f'{target_link}'
        f'</div>'
        f'<div class="annotation-body">{body}</div>'
        f'</div>'
    )


def render(
    diff_blocks: dict[str, Any],
    annotations: dict[str, Any],
    config: dict[str, Any],
    reviewer: str,
    pr_title: str = "Code Review",
) -> str:
    palette = config.get("derived_palette") or {}
    typo = config.get("typography") or {}
    heading_font = typo.get("heading_font", "Inter")
    body_font = typo.get("body_font", "Inter")
    style = config.get("design_style", "technical")
    company_name = config.get("company_name", "")

    danger = _derive_danger_color(palette)

    css = (BASE_CSS
           .replace("__PALETTE__", _palette_to_css(palette))
           .replace("__DANGER__", danger)
           .replace("__HEADING_FONT__", _font_stack(heading_font))
           .replace("__BODY_FONT__", _font_stack(body_font)))

    # Build anchor map for jump-nav targets
    anchor_for_block: dict[int, str] = {}
    for block in diff_blocks.get("blocks", []):
        block_idx = block["block_index"]
        for file_idx, file_entry in enumerate(block["files"]):
            if file_entry["hunks"]:
                # Anchor the first hunk of the first file in each block
                anchor_for_block.setdefault(
                    block_idx, _hunk_anchor(block_idx, file_idx, 0)
                )

    # Top jump-nav (ordered by source position, which is annotation order)
    annlist = annotations.get("annotations", [])
    nav_items_html: list[str] = []
    for i, ann in enumerate(annlist):
        target_anchor = _annotation_anchor(i)
        target_diff = anchor_for_block.get(ann.get("attached_block")) or target_anchor
        preview = html.escape(ann["body"][:80] + ("…" if len(ann["body"]) > 80 else ""))
        target_label = (
            f'#{ann.get("attached_block") + 1}' if ann.get("attached_block") is not None
            else "(unanchored)"
        )
        nav_items_html.append(
            f'<li>'
            f'{_render_severity_badge(ann["severity"], palette, danger)}'
            f'<a href="#{target_anchor}">{preview}</a>'
            f'<span class="nav-target">{html.escape(target_label)}</span>'
            f'</li>'
        )

    jump_nav_html = ""
    if annlist:
        counts = annotations.get("summary", {}).get("counts_by_severity", {})
        count_summary = " · ".join(
            f"{n} {sev}" for sev, n in sorted(counts.items())
        )
        jump_nav_html = (
            '<nav class="jump-nav" aria-label="Review annotations">'
            f'<h2>Findings ({count_summary})</h2>'
            f'<ul>{"".join(nav_items_html)}</ul>'
            '</nav>'
        )

    # Approval bar (LGTM markers)
    approvals = annotations.get("approvals", [])
    approval_html = ""
    if approvals and not annlist:
        approval_html = (
            '<div class="approval-bar" role="status">'
            'LGTM — no findings flagged'
            '</div>'
        )

    # Render hunks + their attached annotations
    block_to_annotations: dict[int, list[tuple[int, dict[str, Any]]]] = {}
    unanchored: list[tuple[int, dict[str, Any]]] = []
    for i, ann in enumerate(annlist):
        if ann.get("attached_block") is not None:
            block_to_annotations.setdefault(ann["attached_block"], []).append((i, ann))
        else:
            unanchored.append((i, ann))

    sections_html: list[str] = []
    for block in diff_blocks.get("blocks", []):
        block_idx = block["block_index"]
        anns_for_block = block_to_annotations.get(block_idx, [])
        for file_idx, file_entry in enumerate(block["files"]):
            for hunk_idx in range(len(file_entry["hunks"])):
                hunk_html = _render_hunk(file_idx, file_entry, block_idx, hunk_idx)
                # All annotations for this block render alongside the first hunk
                ann_html = ""
                if file_idx == 0 and hunk_idx == 0 and anns_for_block:
                    ann_html = "".join(
                        _render_annotation(i, ann, palette, danger, anchor_for_block)
                        for i, ann in anns_for_block
                    )
                sections_html.append(
                    '<div class="hunk-row">'
                    f'{hunk_html}'
                    f'<div class="hunk-annotations">{ann_html}</div>'
                    '</div>'
                )

    if unanchored:
        sections_html.append('<h2>General comments</h2>')
        sections_html.append('<div class="hunk-annotations">')
        for i, ann in unanchored:
            sections_html.append(
                _render_annotation(i, ann, palette, danger, anchor_for_block)
            )
        sections_html.append('</div>')

    # Footer with mandatory reviewer name
    footer_html = (
        '<footer class="review-footer">'
        f'<span>Reviewer: <strong>{html.escape(reviewer)}</strong></span>'
        + (f'<span>· {html.escape(company_name)}</span>' if company_name else "")
        + '<span style="margin-left:auto">Generated by markdown-html / md-review</span>'
        '</footer>'
    )

    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{html.escape(pr_title)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com" crossorigin>
<link rel="stylesheet" href="{_font_url(heading_font, body_font)}">
<style>{css}</style>
</head>
<body class="style-{style}">
<header><h1>{html.escape(pr_title)}</h1></header>
{jump_nav_html}
{approval_html}
{"".join(sections_html)}
{footer_html}
</body>
</html>"""


def main(argv: list[str]) -> int:
    p = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    p.add_argument("--diff-blocks", help="Path to diff_parser JSON output")
    p.add_argument("--annotations", help="Path to annotation_extractor JSON output")
    p.add_argument("--reviewer", help="Reviewer name (required; refuses to render without)")
    p.add_argument("--title", default="Code Review", help="PR / review title")
    p.add_argument("--output", help="Path to write HTML (else stdout)")
    p.add_argument("--no-config", action="store_true",
                   help="Bypass design-system config (use DEFAULTS)")
    p.add_argument("--sample", action="store_true",
                   help="Render the built-in sample PR review")
    p.add_argument("--severity-convention",
                   default="BLOCKER,MAJOR,MINOR,NIT",
                   help="Comma-separated severity tier list (most → least)")
    args = p.parse_args(argv)

    if args.sample:
        sys.path.insert(0, str(Path(__file__).resolve().parent))
        import annotation_extractor
        import diff_parser
        text = diff_parser.SAMPLE_MARKDOWN
        diff_blocks = diff_parser.parse_markdown_for_diffs(text)
        sev_conv = [s.strip().upper() for s in args.severity_convention.split(",")]
        annotations = annotation_extractor.extract_annotations(text, diff_blocks, sev_conv)
        reviewer = args.reviewer or "Sample Reviewer"
        pr_title = args.title
    else:
        if not (args.diff_blocks and args.annotations):
            print("error: --diff-blocks and --annotations are required "
                  "(use --sample for a built-in demo)", file=sys.stderr)
            return 2
        diff_blocks = json.loads(Path(args.diff_blocks).read_text(encoding="utf-8"))
        annotations = json.loads(Path(args.annotations).read_text(encoding="utf-8"))
        reviewer = args.reviewer
        pr_title = args.title

    # Hard rule 1: reviewer name is mandatory (named owner per research-ops discipline)
    if not reviewer or not reviewer.strip():
        print("refusing: --reviewer is required. A code review must name a human reviewer.",
              file=sys.stderr)
        return 3

    # Hard rule 2: refuse if there are no hunks (wrong skill — route to md-document)
    if diff_blocks.get("summary", {}).get("total_hunks", 0) == 0:
        print("refusing: no diff hunks present in input. This is not a code review — "
              "route to md-document instead.", file=sys.stderr)
        return 4

    if args.no_config or os.environ.get("MARKDOWN_HTML_NO_CONFIG") == "1":
        config = _cfg.DEFAULTS if _cfg else {}
    else:
        config = _cfg.load_config() if _cfg else {}

    output = render(diff_blocks, annotations, config, reviewer, pr_title)

    if args.output and args.output != "-":
        Path(args.output).write_text(output, encoding="utf-8")
        print(f"wrote {args.output}: {len(output):,} bytes "
              f"({diff_blocks['summary']['total_hunks']} hunks, "
              f"{annotations['summary']['total_annotations']} annotations, "
              f"reviewer={reviewer})")
    else:
        print(output)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
```
