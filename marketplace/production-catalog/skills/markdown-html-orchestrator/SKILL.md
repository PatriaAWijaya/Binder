---
name: markdown-html-orchestrator
description: "Use when the user wants a markdown file turned into a single-file interactive HTML page (document, code review or slide deck). Classifies it with doctype_classifier.py and routes to md-document, md-review or md-slides."
context: fork
license: MIT
metadata:
  version: 2.10.3
  author: Alireza Rezvani
  tags: [markdown, html, converter, orchestrator, documentation, code-review, slides, design-system]
  compatible_tools: [claude-code, codex-cli, cursor, antigravity, opencode, gemini-cli]
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined further down as a section with the same name — read that section when the text says to read the file. Nothing was removed; only the file references were rewritten to point at the sections. To run a command that names an inlined file, save that section to the same relative path first.

Inlined files:
- `references/information_density_canon.md`
- `references/orchestrator_routing_patterns.md`
- `references/single_file_html_discipline.md`
- `scripts/doctype_classifier.py`
- `scripts/output_path_resolver.py`
- `scripts/route_explainer.py`

Save the scripts together in one folder before running them.

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.



References to other skills (paths starting with `../` or naming another skill) are left as written; they resolve to that skill's own staged file in the catalog.


# Markdown → HTML — Domain Orchestrator

Thariq Shihipar's argument (Claude Code HTML output essay, Medium 2026): **markdown collapses past 100 lines for agent-generated artifacts.** Long specs, code reviews, and architecture explainers lose density, hierarchy, and lightweight interaction the moment they exceed a screen of text. HTML restores all three — single-file, browser-native, shareable.

This orchestrator forks context, classifies the input markdown deterministically, routes to the right converter sub-skill, and returns a digest with the output path. Heavy intake (full markdown bodies, diffs, slide decks) stays in the forked context.

**Domain status (complete):** all five skills are live — orchestrator + `design-system` (onboarding + shared brand tokens) + the three converter sub-skills (`md-document`, `md-review`, `md-slides`). Always route conversions to the shipped converter's scripts; never hand-render HTML inline.

## When to invoke

| Symptom | Sub-skill |
|---|---|
| "Convert this RFC / spec / report / explainer to HTML" — long-form doc | `md-document` |
| "Turn this PR writeup / code review into HTML" — markdown with diff blocks | `md-review` |
| "Make a slide deck from this markdown" — `---` boundaries or H1 cadence | `md-slides` |

## Pre-flight gates (hard refusals)

1. **Below the 100-line threshold.** Markdown wins below 100 lines (Shihipar). The classifier prints `below_min_lines: true` and the `scripts/route_explainer.py` section below refuses. Tell the user to keep their input as markdown.
2. **Design-system not onboarded.** If `~/.config/markdown-html/design-system.json` doesn't exist (or its `setup_completed_at` is null), refuse. Point the user at `python3 markdown-html/skills/design-system/scripts/onboard.py` (or `--defaults` for a zero-touch run).
3. **Unwritable save location.** the `scripts/output_path_resolver.py` section below refuses if the configured `default_output_dir` (or `--out` override) isn't writable.

## Routing logic (deterministic)

Two-signal threshold pattern lifted from `research-ops/skills/research-ops-skills/SKILL.md`. Filename hint = 2 points; each content signal = 1 point. Silent-route allowed when winner ≥ 3 AND (runner-up = 0 OR winner ≥ 2× runner-up). Below threshold → one clarifying question with a recommended answer.

### Signal table

| Signal class | Filename hints | Content signals | Sub-skill |
|---|---|---|---|
| DOCUMENT | `report.md`, `*-doc.md`, `spec.md`, `rfc-*.md`, `*-analysis.md`, `*-explainer.md` | `## Table of Contents` (2), `^# `, `^## `, markdown table rows, `> [!NOTE]/[!TIP]/[!IMPORTANT]` callouts | `md-document` |
| REVIEW | `review.md`, `*-pr-*.md`, `*.diff.md`, `code-review*.md` | ` ```diff ` (2), `^[-+]{3} ` (2), `^@@` (2), `> [!BLOCKER]/[!MAJOR]/[!MINOR]/[!NIT]` (2), `LGTM`/`nit:`/`blocker:` | `md-review` |
| SLIDES | `deck.md`, `slides.md`, `*-talk.md`, `presentation*.md` | `^---$` ≥ 3 (2 + per-boundary), `<!-- notes:` (2), H1 count ≥ 5 with median gap ≤ 12 lines (2) | `md-slides` |

The pipeline:

```bash
python3 the `scripts/doctype_classifier.py` section below \
    --input <path>.md --output json \
  | python3 the `scripts/route_explainer.py` section below
```

the `scripts/route_explainer.py` section below checks the design-system status, applies the < 100-line refusal, and prints one of: `ROUTE_SILENTLY -> md-<type>`, `ASK_USER one question: ...`, or `REFUSE — fix the issues above`.

## Workflow

### Step 1 — Confirm onboarding

If the user has never run onboarding, surface the one-time setup:

```bash
python3 markdown-html/skills/design-system/scripts/onboard.py
```

Ten questions, 1-2 minutes. Captures brand primary + accent + heading/body Google Fonts + design style (editorial/technical/minimal/playful) + default output dir + syntax theme + TOC behavior + optional logo/company. Stored at `~/.config/markdown-html/design-system.json`. Re-runnable with `--scope project` for per-repo overrides.

### Step 2 — Classify the input

Run the `scripts/doctype_classifier.py` section below on the markdown. Inspect the verdict.

### Step 3 — Route or ask

Pipe the classification into the `scripts/route_explainer.py` section below. If it says `ROUTE_SILENTLY`, forward the original markdown + the design-system config into the named sub-skill's renderer in the forked context. If it says `ASK_USER`, ask ONE question with the recommended answer.

### Step 4 — Resolve the output path

```bash
python3 the `scripts/output_path_resolver.py` section below \
    --input <path>.md --doctype <document|review|slides>
```

Collision handling defaults to `-2 / -3 / ...` suffix; `--on-collision timestamp` for stamped names.

### Step 5 — Hand off to the sub-skill

The routed converter sub-skill's renderer (`md-document/scripts/`, `md-review/scripts/`, or `md-slides/scripts/`) takes the input markdown, the design-system config, and the resolved output path, and writes a single self-contained HTML file. The orchestrator returns a ≤ 100-word digest: input lines, output path, design style applied, top 3 features used (TOC, search, code-copy, etc.), and one forcing question for the user. Never render HTML by hand — the converter scripts own the rendering.

## Forcing-question library (Matt Pocock grill-with-docs pattern)

Walk these one at a time, with a recommended answer per question, citing the canon. Lift this list into `/cs-grill-markdown-html` for plan-stage interrogation.

1. **What decision does this HTML drive — is the reader skimming, deciding, or presenting?**
   Recommended: name it first; density follows from purpose. Canon: Shihipar — "match output format to consumption context"; Tufte — *Visual Display of Quantitative Information*, ch. 1.
2. **Is the input markdown ≥ 100 lines?**
   Recommended: yes — below that, keep it as markdown. Canon: Shihipar — markdown still wins under 100 lines.
3. **Is the design-system onboarded?**
   Recommended: yes, globally (`~/.config/markdown-html/design-system.json`). Canon: research-ops onboarding pattern (`research-ops/CLAUDE.md` §8); WCAG 2.2 §1.4.3 (text contrast 4.5:1).
4. **Where does the output save, and will it overwrite anything?**
   Recommended: the configured `default_output_dir` with `--on-collision suffix`. Canon: Matt Pocock `session-handoff` skill — never silently overwrite a working artifact.
5. **Document type confidence — silent-route or one question?**
   Recommended: silent-route only when the classifier's verdict is one of `document/review/slides` AND `silent_route_allowed: true`. Otherwise ask. Canon: research-ops two-signal threshold (`research-ops/skills/research-ops-skills/SKILL.md` §"Routing logic").

Never run a sub-skill before the lane is locked.

## Assumptions

1. User has a markdown file ≥ 100 lines they want to convert.
2. User has run onboarding once (`~/.config/markdown-html/design-system.json` exists with `setup_completed_at` populated).
3. Single-file HTML output is acceptable (no multi-file site, no embedded server, no build step).
4. Externals limited to Google Fonts CSS + Prism.js CDN (jsdelivr / cdnjs).

## Non-goals

- Not a landing-page generator (use `marketing/landing/`).
- Not an interactive prompt-tuning playground (use Anthropic's official `playground` plugin).
- Not a static-site generator (no multi-file output, no site index).
- Not a PDF generator (slides use `@media print`; user prints from browser).
- Not a watch / live-reload pipeline (conversion is one-shot).

## Distinct from

- **Anthropic Playground plugin** (`/playground`) — builds interactive controls (sliders, knobs, drag-drop) for prompt tuning, with a copy-prompt-back loop. This plugin converts existing markdown documents to HTML. Different tools for different jobs.
- **`marketing/landing/`** — generates landing pages from scratch (Phase-0 intake → 3 sections → branded TSX/HTML). This plugin converts an existing markdown file you already have.
- **`engineering/handoff/` + `productivity/handoff/`** — preserve session continuity between Claude conversations. Different artifact type (handoff brief vs. document conversion).

## Output artifacts

| Sub-skill | Artifact | Status |
|---|---|---|
| `md-document` | `doc-<slug>.html` (single file, sticky TOC, collapsibles, search, code-copy, scrollspy) | ✓ live |
| `md-review` | `review-<slug>.html` (2-col diff + severity margin notes + jump-nav) | ✓ live |
| `md-slides` | `deck-<slug>.html` (arrow-key nav + presenter mode + print-to-PDF) | ✓ live |

## Anti-patterns (do not)

- ❌ Convert markdown < 100 lines — markdown still wins. Refuse and tell the user.
- ❌ Run the orchestrator before the design-system is onboarded. The output looks broken without tokens.
- ❌ Silently chain two sub-skills (e.g., "convert doc AND make slides from it"). Pick one, finish, ask before chaining.
- ❌ Use external JS frameworks (React/Vue/Svelte). Vanilla JS + IntersectionObserver only. Prism.js CDN is the single exception.
- ❌ Multi-file output (extracted CSS, asset directories). Single file or nothing — that's the whole point.
- ❌ Overwrite an existing output file by default. The path resolver suffixes `-2`, `-3`, …; `--on-collision overwrite` is opt-in only.

## References

- Spec: Thariq Shihipar — "Claude Code HTML output" (Medium, 2026)
- Forking pattern: `research-ops/skills/research-ops-skills/SKILL.md` (`context: fork`, two-signal routing)
- Customization pattern: `research-ops/skills/clinical-research/scripts/` (`onboard.py`, `config_loader.py`)
- Brand palette math: `marketing/landing/skills/landing/scripts/brand_palette_validator.py` (WCAG + HSL derive)
- Information-density canon: Tufte; Shihipar's `thariqs.github.io/html-effectiveness/` gallery; Wattenberger interactive essays; Maggie Appleton digital gardens

## More in this skill

Load these only when the task needs them.

- the `references/information_density_canon.md` section below — Information Density Canon
- the `references/orchestrator_routing_patterns.md` section below — Orchestrator Routing Patterns
- the `references/single_file_html_discipline.md` section below — Single-File HTML Discipline

## references/information_density_canon.md (inlined)

# Information Density Canon

**Why this exists:** Thariq Shihipar's central claim is empirical: markdown collapses past ~100 lines because it lacks the visual machinery to manage density. This document anchors that claim in a longer tradition — from Edward Tufte's *Visual Display* to Maggie Appleton's digital gardens — so the orchestrator can defend the 100-line threshold against pushback ("why not 50?", "why not 200?") with cited evidence rather than vibes.

## Core claim

A reader skimming linear markdown loses orientation after roughly 5-7 screens. HTML restores orientation through:
1. **Hierarchy made visible** — typography scale, color, weight, indent, surface
2. **Lateral navigation** — TOC, scrollspy, anchored sections
3. **Lateral structure** — tables, grids, side-by-side comparisons
4. **Lateral interaction** — collapsibles, search, code-copy, hover state

Markdown collapses each of these into the same channel: indented text. HTML opens each into its own channel.

## Sources

### 1. Thariq Shihipar — "Claude Code HTML output" (Medium, 2026)
The spec for this plugin. Key claims used here:
- Threshold ≈ 100 lines: "I stopped reading markdown files past 100 lines. My threshold was about the same. Yours probably is too."
- Three forces converged: agent outputs got longer, editing relationship changed (LLM edits, not human), information became spatial.
- Five advantages: density, clarity, shareability, two-way interaction, context ingestion.
- Examples gallery: `thariqs.github.io/html-effectiveness/` (20 self-contained HTML files across 9 categories).

### 2. Edward Tufte — *The Visual Display of Quantitative Information* (Graphics Press, 1983/2001)
Foundational text on data-ink ratio and small multiples. Specifically:
- Ch. 1, "Graphical Excellence" — graphics should reveal the data; markdown's linear structure conceals comparison.
- Ch. 4, "Data-Ink and Graphical Redesign" — every visual element should earn its place. HTML's collapsibles and tabs are data-ink positive (they reveal more per pixel than the same content laid out linearly).

### 3. Bret Victor — "Up and Down the Ladder of Abstraction" (2011, worrydream.com)
Argues that interactive controls let a reader move fluidly between concrete examples and abstract rules. The "lightweight interactivity" tier of this plugin (search, collapsibles, hover tooltips) is the documents-equivalent: it lets a reader move between TOC abstraction and section detail without losing place.

### 4. Maggie Appleton — *A Brief History & Ethos of the Digital Garden* (2020, maggieappleton.com)
Establishes the "garden" pattern: persistent, interlinked, editable knowledge artifacts rendered as HTML. Reinforces single-file HTML as the right artifact shape for long-form thinking (vs. blog posts as linear sequences). Many of her gardens use the exact patterns this plugin generates: sticky TOC, collapsibles, callouts.

### 5. Amelia Wattenberger — "Why React isn't great for actually building websites" + interactive essay archive (wattenberger.com)
Demonstrates lightweight interactivity in essays without frameworks — IntersectionObserver, vanilla scroll handling, inline SVG. The exact technical patterns md-document uses.

### 6. Bartosz Ciechanowski — *Internal Combustion Engine* and other essays (ciechanow.ski)
The high-water mark of single-page interactive explainers. Each essay is a single HTML file with inline SVG animation and controls. Validates the single-file-HTML-as-artifact thesis at the upper bound.

### 7. GitHub READMEs-as-landing-pages (2021-present)
Empirically, READMEs that exceed ~200 lines either (a) get split into a `docs/` folder or (b) get an HTML-rendered version (e.g., GitBook, Docusaurus, mdBook). The market has already voted on the 100-200-line threshold.

## Practical takeaway for the orchestrator

When `doctype_classifier.below_min_lines` is true, refuse the conversion and quote Shihipar. The threshold is empirically defended and stylistically consistent with the wider canon of information-design discipline.

## references/orchestrator_routing_patterns.md (inlined)

# Orchestrator Routing Patterns

**Why this exists:** The two-signal routing discipline (silent-route only above a confidence threshold; otherwise ask one question with a recommended answer) is not original to this plugin. It's been established in the research-ops, commercial, and business-operations domains. This document records the canon so the orchestrator never silently chains or guesses below threshold.

## The pattern

Three discrete behaviors based on the classifier's score:

1. **Silent route** — winner ≥ 3 points AND (runner-up = 0 OR winner ≥ 2× runner-up). Hand off to the sub-skill without asking.
2. **Clarify** — winner ≥ 2 points but ratio against runner-up is too close. Ask ONE question, recommend the winner, take the user's confirmation or override.
3. **Ambiguous** — no signals matched. Ask which lane, default to md-document if the user shrugs.

Filename hint counts double (2 points each) because filename is high-signal user intent — a file named `pr-review.md` is almost certainly a code review.

## Sources

### 1. research-ops/skills/research-ops-skills/SKILL.md §"Routing logic (deterministic)"
The two-signal threshold pattern formalized: "Same two-signal threshold pattern as `commercial-skills`. Single-signal → clarifying question. Mixed signals → highest-confidence first, chain second in a follow-up turn. Never silently chain."

### 2. commercial/skills/commercial-skills/SKILL.md
First domain to ship the explicit "never silently chain" rule, with named signal classes (PRICING / DEAL / PARTNERSHIPS / RFP / FORECAST). The discipline is independent of subject matter — same shape for research, for commercial deals, for markdown docs.

### 3. business-operations/skills/business-operations-skills/SKILL.md
The "explore the workspace first" pattern: filenames like `vendor-list.csv` or `sla-tracker.xlsx` resolve the lane without asking. Filename hint = 2 points is calibrated here.

### 4. Matt Pocock — *grill-with-docs* (engineering/grill-with-docs/SKILL.md, MIT)
Five rules formalized:
1. One question per turn — never bundle.
2. Always recommend an answer with citation-backed rationale.
3. Explore before asking.
4. Walk the decision tree depth-first.
5. Track dependencies (don't ask Q3 before Q1's answer determines whether Q3 applies).

### 5. Anthropic — `context: fork` (SKILL.md frontmatter)
The mechanism that makes orchestrator routing efficient: forked sub-skills run in isolated context, so the parent thread doesn't bloat with the full markdown body, the diff hunks, or the slide bodies. Documented in research-ops, commercial, and business-operations orchestrators.

### 6. The "never silently chain" hard rule
Originates from research-ops Sprint 1 design (`documentation/implementation/research-ops-expansion-plan.md`). The rule prevents the worst orchestrator failure mode: routing to two sub-skills in sequence without explicit user acknowledgment of the chain. Markdown-html applies it: "convert this markdown to HTML and also make slides from it" is two operations, asked explicitly.

### 7. NN/g — *Defaults Are the Best Friend of UX* (Jakob Nielsen, 2007)
Recommended answers in clarifying questions reduce decision fatigue. The orchestrator never asks an open question — every clarification ships with "Recommended: <answer>, because <rationale>" so the user can just say "yes."

## Applied to markdown-html

The classifier produces a `total_scores` dict. The orchestrator's decision tree:

```
if below_min_lines:                          → REFUSE (Shihipar 100-line rule)
elif not setup_completed_at:                 → REFUSE (point at onboarding)
elif winner_score == 0:                      → ASK_USER (lane + recommend md-document)
elif silent_route_allowed:                   → ROUTE_SILENTLY to md-<winner>
elif winner_score >= 2:                      → ASK_USER (recommend md-<winner>)
else:                                        → ASK_USER (treat as md-document by default)
```

Never two routes in one turn. Never "I'll just do both."

## references/single_file_html_discipline.md (inlined)

# Single-File HTML Discipline

**Why this exists:** Multi-file HTML output (separate CSS, JS, images, asset folders) breaks the central value proposition: shareability. The recipient can't drop the file into Slack, attach it to an email, or upload it to a static host with one drag. This document codifies the single-file constraint and names the few permitted exceptions.

## The constraint

Every converter (md-document, md-review, md-slides) MUST produce one `.html` file containing all CSS and all JavaScript inline. The only externals permitted are:

1. **Google Fonts CSS** — pulled from `fonts.googleapis.com` via `<link rel="stylesheet">`. Falls back to system stack if blocked.
2. **Prism.js** — pulled from `cdn.jsdelivr.net` or `cdnjs.cloudflare.com` for syntax highlighting. Falls back to plain `<pre>` if blocked.

No other CDN. No build step. No bundler. No framework runtime.

## Why

### Shareability
A single .html file uploads to S3, Vercel, Netlify, or any static host in one operation. It also opens in a recipient's browser without a server, which means it works in:
- Slack DM previews
- Email attachments (Gmail / Outlook web)
- Local `file://` URLs
- GitHub `raw.githubusercontent.com` links
- USB sticks given to a non-technical reviewer

Multi-file output breaks every one of those flows. The marketing/landing/ skill made the same choice for the same reason.

### Portability
Single-file HTML survives copying, archiving, and email-attachment workflows. It's the closest thing to PDF that the web has, with the advantage of being editable and searchable.

### No build-step regret
The moment you require a build step, you require: a Node version, a package.json, a node_modules folder, a transpiler, a watcher, a runtime, and a deployment story. None of that survives "send this to a teammate."

## Permitted CDN externals — discipline

```html
<!-- Google Fonts (CSS only — woff files lazy-loaded by browser) -->
<link rel="preconnect" href="https://fonts.googleapis.com" crossorigin>
<link rel="stylesheet"
      href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600&display=swap">

<!-- Prism.js core + theme + autoloader (gracefully degrades without it) -->
<link rel="stylesheet"
      href="https://cdn.jsdelivr.net/npm/prismjs@1.29.0/themes/prism-tomorrow.min.css">
<script defer
        src="https://cdn.jsdelivr.net/npm/prismjs@1.29.0/components/prism-core.min.js"></script>
<script defer
        src="https://cdn.jsdelivr.net/npm/prismjs@1.29.0/plugins/autoloader/prism-autoloader.min.js"></script>
```

Both fall back gracefully: if the CDN is blocked, fonts default to the system stack and code blocks render as plain `<pre>`. The page is still readable, still searchable, still copy-pasteable.

## Anti-patterns

- ❌ External CSS file (`<link rel="stylesheet" href="./style.css">`) — recipient gets a broken page.
- ❌ External JS file (`<script src="./app.js">`) — same problem.
- ❌ External image references for hero/logo (`<img src="./logo.png">`) — base64-embed instead.
- ❌ React/Vue/Svelte/Alpine runtime — vanilla JS only.
- ❌ Tailwind via CDN (`cdn.tailwindcss.com`) — 200 KB of unused CSS; just inline what you use.
- ❌ Web Components requiring a custom-element registry from CDN — same problem.

## Sources

### 1. Thariq Shihipar — "Claude Code HTML output" (Medium, 2026)
"Every playground is a single HTML file with all CSS and JavaScript inlined. No external dependencies. No build step. Open it in any browser." (Playground plugin section — same discipline applies to converted documents.)

### 2. marketing/landing/skills/landing/SKILL.md §"Single-File HTML Discipline"
Established the rule for this repo. Marketing landing pages were the first artifact type to require single-file output; this plugin inherits the discipline directly.

### 3. Tom MacWright — "Big" (github.com/tmcw/big, MIT)
A presentation tool that compiles to a single HTML file. Demonstrates the upper bound of what's possible with the constraint (full slide deck, presenter mode, navigation, in one file).

### 4. Mozilla MDN — *Performance: Reducing HTTP Requests*
Single-file output minimizes round trips. Even on fast networks, a single 200 KB HTML file beats one HTML + three CSS + five JS + four image requests.

### 5. The Web We Lost — Anil Dash (2012, dashes.com)
Argues for portable, host-anywhere web artifacts as a counter to platform lock-in. Single-file HTML is the most portable web artifact possible — no platform, no JS framework, no server.

### 6. Prism.js documentation (prismjs.com)
Lightweight syntax highlighter (~2 KB core + per-language plugins on demand) designed for CDN delivery. The right tradeoff for "single-file with one allowed external."

### 7. Google Fonts API documentation (developers.google.com/fonts/docs/css2)
The `display=swap` parameter ensures system-font fallback while web fonts load, preventing FOUT/FOIT on slow connections. Required parameter for every Google Fonts link the converters emit.

## Applied to markdown-html

`md-document/scripts/html_renderer.py`, `md-review/scripts/review_html_renderer.py`, and `md-slides/scripts/deck_html_renderer.py` all emit single-file output with exactly the two permitted externals. Anything else is a regression.

## scripts/doctype_classifier.py (inlined — save as doctype_classifier.py to run)

```python
#!/usr/bin/env python3
"""doctype_classifier.py - Deterministic document-type classifier for markdown-html.

Stdlib-only. Reads a markdown file (or stdin), scans for filename + content signals,
and returns a routing recommendation: document / review / slides / ambiguous.

Routing discipline mirrors research-ops/skills/research-ops-skills/SKILL.md:
  - Two-signal threshold: silent-route when score >= 3 OR (winner >= 2 AND
    winner >= 2x runner-up). Below threshold => ambiguous, ask the user.
  - Filename hint = 2 points; each content signal = 1 point.
  - Never silently chain. The orchestrator (Claude) decides; this script
    just produces a structured recommendation it can act on.

Hard rule from the article: documents below MIN_LINES are NOT candidates for
HTML conversion — markdown still wins. The classifier surfaces a line_count
field and a below_min_lines boolean so the orchestrator can refuse before
routing.

NO LLM CALLS. Pure regex + counting.

Usage:
    python doctype_classifier.py --input report.md --output json
    python doctype_classifier.py --input - --output human  # stdin
    python doctype_classifier.py --sample
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path
from typing import Any

MIN_LINES = 100  # Shihipar's threshold — markdown wins below this

FILENAME_HINTS: dict[str, list[str]] = {
    "document": [
        r"\breport\b", r"-doc\b", r"\bspec\b", r"^rfc-", r"-analysis\b",
        r"\bexplainer\b", r"\bguide\b", r"\bplan\b",
    ],
    "review": [
        r"\breview\b", r"-pr-", r"\.diff(?:\.md)?$", r"code-review",
        r"\bpr-writeup\b",
    ],
    "slides": [
        r"\bdeck\b", r"\bslides\b", r"-talk\b", r"\bpresentation\b",
        r"\bkeynote\b",
    ],
}

CONTENT_SIGNALS: dict[str, list[tuple[str, str, int]]] = {
    "document": [
        # (regex, description, weight)
        (r"^## Table of Contents", "TOC heading", 2),
        (r"^# .{3,}$", "H1 with title", 1),
        (r"^## .{3,}$", "H2 with title", 1),
        (r"^\| .+\| .+\|$", "markdown table row", 1),
        (r"^> \[!NOTE\]|^> \[!TIP\]|^> \[!IMPORTANT\]", "GFM callout", 1),
    ],
    "review": [
        (r"^```diff\b", "diff fence", 2),
        (r"^[-+]{3} ", "unified-diff file header", 2),
        (r"^@@ .* @@", "unified-diff hunk header", 2),
        (r"^> \[!BLOCKER\]|^> \[!MAJOR\]|^> \[!MINOR\]|^> \[!NIT\]", "severity callout", 2),
        (r"\bLGTM\b|\bnit:|\bblocker:|\bmajor:", "review-vocab inline", 1),
    ],
    "slides": [
        (r"^---\s*$", "HR slide boundary", 1),
        (r"<!--\s*notes:", "presenter notes", 2),
        (r"^# .{3,}$", "H1 (slide title candidate)", 1),
    ],
}


def _score_filename(path: Path) -> dict[str, int]:
    name = path.name.lower()
    out: dict[str, int] = {"document": 0, "review": 0, "slides": 0}
    for cls, patterns in FILENAME_HINTS.items():
        for p in patterns:
            if re.search(p, name):
                out[cls] += 2
                break
    return out


def _score_content(text: str) -> tuple[dict[str, int], dict[str, list[str]]]:
    scores: dict[str, int] = {"document": 0, "review": 0, "slides": 0}
    evidence: dict[str, list[str]] = {"document": [], "review": [], "slides": []}

    lines = text.splitlines()
    for cls, sigs in CONTENT_SIGNALS.items():
        for pattern, label, weight in sigs:
            compiled = re.compile(pattern, re.MULTILINE)
            matches = compiled.findall(text)
            if matches:
                hit_count = len(matches)
                scores[cls] += weight * min(hit_count, 5)  # cap each signal at 5 hits to avoid runaway
                evidence[cls].append(f"{label} x{hit_count}")

    # slides special-case: HR slide boundary count >= 3 is a stronger signal
    hr_count = len(re.findall(r"^---\s*$", text, re.MULTILINE))
    if hr_count >= 3:
        scores["slides"] += 2
        evidence["slides"].append(f"hr boundaries >= 3 (count={hr_count})")

    # slides special-case: many H1s with mostly-empty bodies between
    h1_indices = [i for i, ln in enumerate(lines) if re.match(r"^# .{3,}$", ln)]
    if len(h1_indices) >= 5:
        gaps = [h1_indices[i + 1] - h1_indices[i] for i in range(len(h1_indices) - 1)]
        if gaps and sum(g <= 12 for g in gaps) / len(gaps) >= 0.6:
            scores["slides"] += 2
            evidence["slides"].append(
                f"H1 cadence: {len(h1_indices)} H1s, median gap ~{sorted(gaps)[len(gaps)//2]} lines"
            )

    return scores, evidence


def classify(input_path: Path | None, text: str | None) -> dict[str, Any]:
    if text is None:
        if input_path is None:
            raise ValueError("Need either input_path or text")
        text = input_path.read_text(encoding="utf-8")

    fn_scores = _score_filename(input_path) if input_path else {"document": 0, "review": 0, "slides": 0}
    content_scores, evidence = _score_content(text)
    total = {k: fn_scores[k] + content_scores[k] for k in fn_scores}

    line_count = len(text.splitlines())
    below_min = line_count < MIN_LINES

    # Ranking
    ranked = sorted(total.items(), key=lambda kv: kv[1], reverse=True)
    winner_cls, winner_score = ranked[0]
    runner_cls, runner_score = ranked[1]

    silent_route = (
        winner_score >= 3
        and (runner_score == 0 or winner_score >= 2 * runner_score)
    )

    if winner_score == 0:
        verdict = "ambiguous"
        recommendation = "Ask the user which document type — no signals matched."
    elif silent_route:
        verdict = winner_cls
        recommendation = f"Route to md-{winner_cls} (score {winner_score} vs runner-up {runner_score})."
    elif winner_score >= 2:
        verdict = "needs-clarification"
        recommendation = (
            f"Top candidate is md-{winner_cls} (score {winner_score}) "
            f"but md-{runner_cls} also scored {runner_score} — ask user to confirm."
        )
    else:
        verdict = "ambiguous"
        recommendation = (
            f"Weak signal ({winner_cls}={winner_score}). "
            f"Ask user, or treat as md-document by default."
        )

    return {
        "verdict": verdict,
        "winner": winner_cls,
        "winner_score": winner_score,
        "runner_up": runner_cls,
        "runner_up_score": runner_score,
        "filename_scores": fn_scores,
        "content_scores": content_scores,
        "total_scores": total,
        "evidence": evidence,
        "line_count": line_count,
        "below_min_lines": below_min,
        "min_lines_threshold": MIN_LINES,
        "recommendation": recommendation,
        "silent_route_allowed": silent_route,
    }


def render_human(result: dict[str, Any]) -> str:
    lines = []
    lines.append(f"Doctype classification: {result['verdict']}")
    lines.append(f"  recommendation: {result['recommendation']}")
    lines.append(f"  line count: {result['line_count']} (threshold {result['min_lines_threshold']})")
    if result["below_min_lines"]:
        lines.append(
            f"  ! below threshold — markdown still wins under "
            f"{result['min_lines_threshold']} lines (Shihipar). Recommend keeping as markdown."
        )
    lines.append("")
    lines.append("Scores:")
    for cls in ["document", "review", "slides"]:
        fn = result["filename_scores"][cls]
        ct = result["content_scores"][cls]
        total = result["total_scores"][cls]
        lines.append(f"  md-{cls:<10s} total={total:<3d} (filename={fn}, content={ct})")
    lines.append("")
    lines.append("Evidence:")
    for cls, sigs in result["evidence"].items():
        if sigs:
            lines.append(f"  md-{cls}: {', '.join(sigs)}")
    return "\n".join(lines)


def main(argv: list[str]) -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--input", help="Path to markdown file, or '-' for stdin")
    parser.add_argument("--output", choices=["human", "json"], default="human")
    parser.add_argument("--sample", action="store_true",
                        help="Classify a built-in sample (a Shihipar-style 200-line spec)")
    args = parser.parse_args(argv)

    if args.sample:
        sample_text = SAMPLE_MARKDOWN
        result = classify(None, sample_text)
    elif args.input:
        if args.input == "-":
            text = sys.stdin.read()
            result = classify(None, text)
        else:
            path = Path(args.input)
            if not path.exists():
                print(f"error: input not found: {path}", file=sys.stderr)
                return 2
            result = classify(path, None)
    else:
        parser.print_help()
        return 0

    if args.output == "json":
        print(json.dumps(result, indent=2))
    else:
        print(render_human(result))
    return 0


SAMPLE_MARKDOWN = """# Implementation Plan: Payment Gateway Integration

## Table of Contents

- Goals
- Architecture
- Risks

## Goals

We will integrate Stripe Connect with the existing checkout flow.

| Phase | Timeline | Owner |
|---|---|---|
| Design | Week 1 | jane |
| Build | Week 2-3 | dev team |
| Ship | Week 4 | jane |

## Architecture

The integration will use webhooks for async events.

> [!NOTE]
> All webhook handlers must be idempotent.

## Risks

1. Webhook delivery delays
2. Tax calculation edge cases
3. Refund cascading
""" + "\n" * 120  # pad to > MIN_LINES


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
```

## scripts/output_path_resolver.py (inlined — save as output_path_resolver.py to run)

```python
#!/usr/bin/env python3
"""output_path_resolver.py - Resolve the final output path for a conversion.

Stdlib-only. Given:
  - the input markdown filename
  - an optional --out user override
  - the design-system config's default_output_dir
  - a --doctype hint (document/review/slides) for naming convention

Returns the final absolute path the converter should write to. Handles
collisions by suffixing -2, -3, ... or by inserting an ISO-8601 stamp,
depending on --on-collision mode. Refuses if the chosen parent isn't
writable (matches onboard.py's hard rule).

Pattern (kebab slug + collision detection + timestamp fallback) lifted from
marketing/landing/skills/landing/scripts/kebab_slug_generator.py and
adapted: doctype prefix in the filename, --out override, design-system
default_output_dir as the fallback root.

NO LLM CALLS. Pure path math.

Usage:
    python output_path_resolver.py --input report.md
    python output_path_resolver.py --input report.md --out ./docs/ --doctype document
    python output_path_resolver.py --input PR-123.md --doctype review --on-collision timestamp
"""

from __future__ import annotations

import argparse
import datetime as _dt
import json
import os
import re
import sys
from pathlib import Path
from typing import Any

# Bridge to the design-system config
_DESIGN_SYSTEM_SCRIPTS = (
    Path(__file__).resolve().parent.parent.parent / "design-system" / "scripts"
)
sys.path.insert(0, str(_DESIGN_SYSTEM_SCRIPTS))
try:
    import config_loader as cfg
except ImportError:
    cfg = None

DOCTYPE_PREFIXES = {
    "document": "doc",
    "review": "review",
    "slides": "deck",
}


def kebab_slug(name: str) -> str:
    """Convert a filename or title to a clean kebab-case slug.

    'My Report v2!.md' -> 'my-report-v2'
    '  Spaces   And   Stuff  ' -> 'spaces-and-stuff'
    """
    base = name.rsplit(".", 1)[0] if "." in name else name
    # Strip non-alphanumerics, collapse to hyphen
    slug = re.sub(r"[^a-zA-Z0-9]+", "-", base).strip("-").lower()
    return slug or "untitled"


def _writable(path: Path) -> bool:
    p = path.expanduser()
    parent = p.parent if p.suffix else p
    while not parent.exists():
        if parent.parent == parent:
            return False
        parent = parent.parent
    return os.access(parent, os.W_OK)


def _resolve_base_dir(out_override: str | None) -> Path:
    if out_override:
        return Path(out_override).expanduser()
    if cfg is not None and not os.environ.get("MARKDOWN_HTML_NO_CONFIG") == "1":
        config = cfg.load_config()
        default_dir = config.get("default_output_dir") or "./markdown-html-out/"
    else:
        default_dir = "./markdown-html-out/"
    return Path(default_dir).expanduser()


def resolve(
    input_path: str,
    out_override: str | None = None,
    doctype: str | None = None,
    on_collision: str = "suffix",
) -> dict[str, Any]:
    """Resolve the final output path. Returns a structured dict with the path
    and any collision-handling that happened.
    """
    in_p = Path(input_path)
    slug = kebab_slug(in_p.name)
    prefix = DOCTYPE_PREFIXES.get(doctype or "", "")
    filename_base = f"{prefix}-{slug}" if prefix else slug

    base_dir = _resolve_base_dir(out_override)
    base_dir.mkdir(parents=True, exist_ok=True)

    target = base_dir / f"{filename_base}.html"

    collision_info: dict[str, Any] = {"existed": False, "strategy": None}
    if target.exists():
        collision_info["existed"] = True
        if on_collision == "timestamp":
            stamp = _dt.datetime.now().strftime("%Y%m%dT%H%M%S")
            target = base_dir / f"{filename_base}-{stamp}.html"
            collision_info["strategy"] = "timestamp"
        elif on_collision == "overwrite":
            collision_info["strategy"] = "overwrite"
            # target unchanged
        else:  # suffix
            for n in range(2, 1000):
                candidate = base_dir / f"{filename_base}-{n}.html"
                if not candidate.exists():
                    target = candidate
                    collision_info["strategy"] = f"suffix-{n}"
                    break
            else:
                stamp = _dt.datetime.now().strftime("%Y%m%dT%H%M%S")
                target = base_dir / f"{filename_base}-{stamp}.html"
                collision_info["strategy"] = "timestamp-after-suffix-exhausted"

    return {
        "input": str(in_p),
        "slug": slug,
        "doctype": doctype,
        "prefix": prefix,
        "base_dir": str(base_dir),
        "output_path": str(target),
        "writable": _writable(target),
        "collision": collision_info,
    }


def main(argv: list[str]) -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--input", help="Input markdown filename or path")
    parser.add_argument("--out", help="Override the output directory (else uses config default)")
    parser.add_argument("--doctype", choices=["document", "review", "slides"],
                        help="Doc type — controls filename prefix (doc-, review-, deck-)")
    parser.add_argument("--on-collision", choices=["suffix", "timestamp", "overwrite"],
                        default="suffix")
    parser.add_argument("--output", choices=["human", "json"], default="human",
                        dest="output_format")
    parser.add_argument("--sample", action="store_true",
                        help="Show a resolved-path example without touching disk semantics")
    args = parser.parse_args(argv)

    if args.sample:
        result = resolve("example-report.md", None, "document", "suffix")
    elif args.input:
        result = resolve(args.input, args.out, args.doctype, args.on_collision)
    else:
        parser.print_help()
        return 0

    if not result["writable"]:
        print(
            f"refusing: target parent '{result['base_dir']}' is not writable. "
            f"Re-run onboarding or pass --out to a writable dir.",
            file=sys.stderr,
        )
        return 3

    if args.output_format == "json":
        print(json.dumps(result, indent=2))
    else:
        print(f"output -> {result['output_path']}")
        if result["collision"]["existed"]:
            print(f"  (collision handled: {result['collision']['strategy']})")
        print(f"  base_dir: {result['base_dir']}")
        print(f"  slug: {result['slug']}, prefix: {result['prefix']}")

    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
```

## scripts/route_explainer.py (inlined — save as route_explainer.py to run)

```python
#!/usr/bin/env python3
"""route_explainer.py - Print the routing decision in a form the LLM can act on.

Stdlib-only. Takes the JSON output of doctype_classifier.py (or runs the
classifier itself), and prints a short routing brief: which sub-skill to
invoke, what evidence supports the decision, and what to ask the user if
the verdict is ambiguous.

This is the "never silently chain" enforcer — it prints the recommendation
in a structured form that makes it obvious whether the orchestrator should
route silently, ask one clarifying question, or refuse outright (because
the input is below the 100-line threshold or design-system isn't onboarded).

NO LLM CALLS. Pure formatting + decision-tree branching.

Usage:
    python doctype_classifier.py --input X.md --output json | python route_explainer.py
    python route_explainer.py --classification-file classification.json
"""

from __future__ import annotations

import argparse
import json
import os
import sys
from pathlib import Path
from typing import Any

# Bridge to the design-system config so we can refuse if not onboarded
_DESIGN_SYSTEM_SCRIPTS = (
    Path(__file__).resolve().parent.parent.parent / "design-system" / "scripts"
)
sys.path.insert(0, str(_DESIGN_SYSTEM_SCRIPTS))
try:
    import config_loader as cfg
except ImportError:
    cfg = None


def _design_system_status() -> dict[str, Any]:
    if cfg is None:
        return {"onboarded": False, "reason": "config_loader not importable"}
    if os.environ.get("MARKDOWN_HTML_NO_CONFIG") == "1":
        return {"onboarded": True, "reason": "bypass env set", "bypass": True}
    if cfg.setup_completed():
        c = cfg.load_config()
        return {
            "onboarded": True,
            "default_output_dir": c.get("default_output_dir"),
            "design_style": c.get("design_style"),
            "brand_primary": (c.get("brand") or {}).get("primary"),
            "completed_at": c.get("setup_completed_at"),
        }
    return {"onboarded": False, "reason": "no setup_completed_at in config"}


def explain(classification: dict[str, Any]) -> dict[str, Any]:
    verdict = classification["verdict"]
    line_count = classification["line_count"]
    below_min = classification["below_min_lines"]
    ds = _design_system_status()

    refusals: list[str] = []

    if below_min:
        refusals.append(
            f"Input is {line_count} lines (< {classification['min_lines_threshold']}). "
            f"Per Shihipar's threshold, markdown wins below 100 lines. "
            f"Recommend keeping this as markdown and re-running only on longer documents."
        )
    if not ds.get("onboarded"):
        refusals.append(
            "Design-system has not been onboarded. Run "
            "`python3 markdown-html/skills/design-system/scripts/onboard.py` "
            "(or `--defaults`) before conversion, so the converters have brand tokens to apply."
        )

    next_action = ""
    sub_skill = None

    if refusals:
        next_action = "REFUSE — fix the issues above before routing."
    elif verdict in ("document", "review", "slides"):
        sub_skill = f"md-{verdict}"
        next_action = (
            f"ROUTE_SILENTLY -> {sub_skill}. "
            f"Evidence: {classification['winner']} won with score "
            f"{classification['winner_score']} (runner-up {classification['runner_up']}="
            f"{classification['runner_up_score']})."
        )
    elif verdict == "needs-clarification":
        winner = classification["winner"]
        runner = classification["runner_up"]
        next_action = (
            f"ASK_USER one question: 'I see signals for both md-{winner} (score "
            f"{classification['winner_score']}) and md-{runner} (score "
            f"{classification['runner_up_score']}). Recommended: md-{winner}. "
            f"Confirm or override?'"
        )
    else:  # ambiguous
        next_action = (
            "ASK_USER one question: 'Which document type is this — long-form "
            "document, code review with diff, or slide deck? "
            "Recommended: md-document (safe default).'"
        )

    return {
        "decision": "REFUSE" if refusals else next_action.split(" ", 1)[0],
        "sub_skill": sub_skill,
        "next_action": next_action,
        "refusals": refusals,
        "classification_verdict": verdict,
        "line_count": line_count,
        "design_system": ds,
    }


def render_human(explanation: dict[str, Any]) -> str:
    out = []
    out.append(f"Routing decision: {explanation['decision']}")
    if explanation["sub_skill"]:
        out.append(f"  sub-skill: {explanation['sub_skill']}")
    out.append(f"  next action: {explanation['next_action']}")
    if explanation["refusals"]:
        out.append("")
        out.append("Refusals:")
        for r in explanation["refusals"]:
            out.append(f"  - {r}")
    out.append("")
    out.append("Design-system:")
    ds = explanation["design_system"]
    out.append(f"  onboarded: {ds.get('onboarded')}")
    if ds.get("onboarded"):
        out.append(f"  default_output_dir: {ds.get('default_output_dir')}")
        out.append(f"  design_style: {ds.get('design_style')}")
        out.append(f"  brand_primary: {ds.get('brand_primary')}")
    else:
        out.append(f"  reason: {ds.get('reason')}")
    return "\n".join(out)


def main(argv: list[str]) -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--classification-file",
                        help="Path to a doctype_classifier JSON output. Default: read stdin.")
    parser.add_argument("--output", choices=["human", "json"], default="human")
    args = parser.parse_args(argv)

    if args.classification_file:
        with open(args.classification_file, encoding="utf-8") as f:
            classification = json.load(f)
    else:
        if sys.stdin.isatty():
            parser.print_help()
            return 0
        classification = json.load(sys.stdin)

    explanation = explain(classification)
    if args.output == "json":
        print(json.dumps(explanation, indent=2))
    else:
        print(render_human(explanation))
    return 0 if explanation["decision"] != "REFUSE" else 3


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
```
