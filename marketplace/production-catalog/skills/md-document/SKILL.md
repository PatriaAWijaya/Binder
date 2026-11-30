---
name: md-document
description: "Use when converting long-form markdown (spec, RFC, report, plan) into a single-file HTML page with sticky TOC, search and code-copy. Parses with markdown_parser.py and renders with html_renderer.py using the design-system brand."
license: MIT
metadata:
  version: 2.10.1
  author: Alireza Rezvani
  tags: [markdown, html, documentation, single-file, toc, scrollspy, search, code-copy, design-system]
  compatible_tools: [claude-code, codex-cli, cursor, antigravity, opencode, gemini-cli]
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined further down as a section with the same name — read that section when the text says to read the file. Nothing was removed; only the file references were rewritten to point at the sections. To run a command that names an inlined file, save that section to the same relative path first.

Inlined files:
- `references/information_density_patterns.md`
- `references/single_file_html_discipline.md`
- `references/toc_and_nav_ux.md`
- `assets/md_document_template.html`
- `scripts/html_renderer.py`
- `scripts/interactivity_injector.py`
- `scripts/markdown_parser.py`

Save the scripts together in one folder before running them.

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.



References to other skills (paths starting with `../` or naming another skill) are left as written; they resolve to that skill's own staged file in the catalog.


# md-document — Long-form Markdown to HTML

The general-purpose converter — handles the 90% case Shihipar describes (specs, plans, RFCs, reports, explainers). Three stdlib tools pipeline together:

```
markdown_parser.py  →  html_renderer.py  →  interactivity_injector.py
   (md → JSON AST)    (AST + tokens → HTML)    (HTML + JS behavior)
```

Output is one `.html` file with sticky TOC, search filter, scrollspy, code-copy buttons, and the user's 12 derived brand tokens. Externals limited to Google Fonts CSS + Prism.js CDN.

## When to invoke

| Symptom | Action |
|---|---|
| `markdown-html-orchestrator` routes input as DOCUMENT | Invoke this skill |
| User runs `/cs-md-document <path>.md` directly | Invoke this skill |
| User says "convert this spec/report/RFC/plan to HTML" | Invoke this skill |
| Input is a code review (has ` ```diff ` blocks) | Route to `md-review` instead |
| Input is a slide deck (clear `---` boundaries) | Route to `md-slides` instead |
| Input is < 100 lines | Refuse (Shihipar threshold — markdown still wins) |
| Design-system not onboarded | Refuse, surface `/cs-design-system` |

## Pipeline

```bash
# 1. Parse markdown → JSON AST
python3 the `scripts/markdown_parser.py` section below \
    --input <path>.md --output sections.json

# 2. Render AST + design-system config → single-file HTML
python3 the `scripts/html_renderer.py` section below \
    --sections sections.json --output document.html

# 3. Inject lightweight JS (search, copycode, smoothscroll, scrollspy)
python3 the `scripts/interactivity_injector.py` section below \
    --file document.html \
    --features search,copycode,smoothscroll,scrollspy
```

Or all-in-one (sample render):

```bash
python3 the `scripts/html_renderer.py` section below --sample \
  | python3 the `scripts/interactivity_injector.py` section below \
      --file /dev/stdin --output document.html
```

## What gets rendered

CommonMark subset sufficient for agent-generated artifacts:
- Headings H1-H6 (every H2+ gets an anchor id and TOC entry)
- Paragraphs with inline **bold** / *italic* / `code` / [links](url) / ![images](url)
- Fenced code blocks (` ```python `) with Prism.js highlighting on demand
- GFM tables with per-column alignment
- GFM callouts (`> [!NOTE]`, `> [!TIP]`, `> [!IMPORTANT]`, `> [!WARNING]`, `> [!CAUTION]`)
- Blockquotes, ordered + unordered lists (single-level), horizontal rules

Out of scope: nested lists, HTML inlines, footnotes, definition lists, task list checkboxes (rendered as plain text), reference-style links.

## Hard rules

1. **Refuses input < 100 lines.** Markdown wins below the threshold (Shihipar).
2. **Refuses without onboarding.** `config_loader.setup_completed()` must return `True`. Otherwise surface `/cs-design-system`.
3. **Single-file output.** All CSS + JS inline. Only externals are `fonts.googleapis.com` and `cdn.jsdelivr.net` (Prism). Anything else is a regression.
4. **Customization must change behavior.** `design_style=editorial` produces 720px-wide layout with 1.75 line-height; `playful` rounds the callouts and adds shadow; `technical` is dense with 0.875rem code. Smoke-tested.
5. **WCAG-compliant tokens.** Inherits the design-system's WCAG AA palette — body text ≥ 4.5:1 contrast, links iteratively walked to 4.5:1.
6. **Idempotent injection.** Re-injecting interactivity is a no-op (marker check). Re-rendering with a different design_style works cleanly.

## Forcing-question library (Matt Pocock grill discipline)

1. **What's the document for — skim, decide, or deep-read?** Recommended: name it; density follows. Canon: Shihipar; Tufte *Envisioning Information*.
2. **Sticky-sidebar TOC or collapsible-top?** Recommended: sticky-sidebar for > 800 words / 4+ H2s; collapsible-top for shorter mobile-first docs. Canon: NN/g *TOC Best Practices* (2023).
3. **All four interactive features, or a subset?** Recommended: all four — none of them cost more than ~1 KB. Canon: Wattenberger *Why React isn't great for actually building websites*.
4. **Code theme — light, dark, or auto?** Recommended: auto (follows OS `prefers-color-scheme`). Canon: WCAG 2.2 §1.4.3.
5. **Does the document have a clear H1 title?** Recommended: yes — H1 becomes the page `<title>` and is excluded from the TOC.

## Distinct from

- **`md-review`** — that converter renders diff blocks + severity-tagged margin annotations. This one renders prose + tables + code + callouts.
- **`md-slides`** — that converter splits on `---` boundaries into slides. This one renders one continuous document.
- **`marketing/landing/`** — that generates landing pages from scratch (no markdown input). This converts existing markdown.

## Output artifact

`{default_output_dir}/doc-{slug}.html` (path resolved by orchestrator's `output_path_resolver.py`; collision suffix `-2`, `-3`, … by default).

## References

- Shihipar — *Claude Code HTML output* (Medium, 2026)
- Tufte — *Envisioning Information* (1990), ch. 2 "Micro/Macro Readings"
- NN/g — *Table of Contents Best Practices* (2023)
- WCAG 2.2 — §1.4.3 contrast, §2.4.5 multiple ways
- Wattenberger — *Why React isn't great for actually building websites*
- See `references/` for full citations

## More in this skill

Load these only when the task needs them.

- the `references/information_density_patterns.md` section below — Information Density Patterns for Long-form Documents
- the `references/single_file_html_discipline.md` section below — Single-File HTML Discipline (md-document edition)
- the `references/toc_and_nav_ux.md` section below — Table-of-Contents and Navigation UX

## references/information_density_patterns.md (inlined)

# Information Density Patterns for Long-form Documents

**Why this exists:** The `md-document` converter renders long-form markdown (specs, RFCs, reports, explainers) — typically 100-2000 lines of prose, code, tables, and callouts. Past 100 lines the linear flow loses orientation. This document codifies the patterns that restore it.

## The four density patterns

### 1. Hierarchy made visible

Linear markdown shows hierarchy through indented `#` characters. HTML shows hierarchy through typography scale, color, weight, spacing, and surface. The renderer uses a modular type scale (`typography.scale_ratio`, default 1.25 = major third) so each heading level is visibly proportional. H2 sections get a hairline `border-bottom` for visual chunking. Callouts get a 4px accent border that signals "stop and read."

### 2. Lateral navigation

Linear reading is one channel — top to bottom. The renderer adds:
- **Sticky-sidebar TOC** (default) — always visible, jumps to any H2/H3 in one click.
- **Scrollspy** — the current section's TOC entry gets `aria-current="location"` as the reader scrolls, so they always know where they are.
- **Anchored headings** — every H2-H6 gets an `id` derived from the heading text, so deep links work without further effort.
- **Smooth scroll** — TOC clicks animate, not jump, so the reader keeps spatial context.

### 3. Lateral structure

Side-by-side comparison is impossible in linear markdown. HTML provides:
- **Tables** — rendered with `<table>`, semantic `<thead>/<tbody>`, per-column alignment from the GFM delimiter row.
- **Collapsible sections** — `<details>` blocks for content the reader can skip on first pass. (TOC variant `collapsible-top` uses this for the TOC itself.)
- **Callouts** — `<aside class="callout">` for NOTE/TIP/IMPORTANT/WARNING/CAUTION. Distinct from paragraphs because they interrupt flow with intent.

### 4. Lateral interaction

Lightweight, no-framework:
- **Search filter** — `<input type="search">` filters H2 sections by heading + body text. Vanilla JS, no debouncing needed because typical documents have under 30 H2 sections.
- **Code-copy buttons** — appear on hover over `<pre>`, copy the entire `<code>` text. `navigator.clipboard` with `document.execCommand` fallback.
- **Smooth scroll** — already covered above.

## What's deliberately excluded

- **Slider/knob controls** — that's Anthropic's official Playground plugin's lane.
- **Real-time collaboration** — documents are read artifacts, not edit surfaces.
- **Multi-page navigation** — single-file is the discipline (see `single_file_html_discipline.md`).
- **Dark mode toggle** — the user picked `code_theme` once; switching mid-document violates the shipped-as-onboarded contract. (`code_theme: auto` does follow `prefers-color-scheme` for syntax highlighting.)

## Sources

### 1. Thariq Shihipar — "Claude Code HTML output" (Medium, 2026)
The spec. Five advantages mapped here: density, clarity, shareability, two-way interaction, context ingestion. The four-pattern taxonomy above is the implementation answer.

### 2. Edward Tufte — *Envisioning Information* (Graphics Press, 1990)
Ch. 2, "Micro/Macro Readings" — argues that effective information design lets the reader move between overview (TOC) and detail (paragraph) without losing context. The scrollspy + sticky TOC implements this micro/macro discipline for documents.

### 3. Amelia Wattenberger — *Why React isn't great for actually building websites* (wattenberger.com, 2022) + interactive essay archive
Argues that documents are not apps; framework runtimes are overhead. Validates the vanilla-JS + IntersectionObserver implementation choice.

### 4. Jakob Nielsen / NN/g — *How Users Read on the Web* (1997, updated 2024)
Establishes the F-shaped reading pattern: users scan headings + first sentences. The sticky-sidebar TOC + bold heading typography + H2 hairline border-bottom optimize for this pattern.

### 5. Maggie Appleton — *Digital Gardens* (maggieappleton.com, 2020)
The single-page-document-with-lightweight-interactivity pattern at scale. Her own gardens use exactly the techniques this converter emits.

### 6. Bartosz Ciechanowski — interactive essay archive (ciechanow.ski, 2017-present)
The upper bound of what vanilla-JS + inline SVG can produce in a single HTML file. Demonstrates that "lightweight" doesn't mean "low-quality."

### 7. Bret Victor — "Up and Down the Ladder of Abstraction" (worrydream.com, 2011)
Argues for letting the reader move fluidly between concrete and abstract. The TOC (abstract) + section detail (concrete) + scrollspy (the link between them) is the documents-shaped implementation.

## Applied to `md-document`

The converter emits exactly these patterns. `markdown_parser.py` extracts the structure; `html_renderer.py` renders it with the design-system tokens; `interactivity_injector.py` adds the four interactive behaviors. None of these need a JS framework or a build step.

## references/single_file_html_discipline.md (inlined)

# Single-File HTML Discipline (md-document edition)

**Why this exists:** The orchestrator's single-file discipline document (`markdown-html-orchestrator/references/single_file_html_discipline.md`) establishes the rule. This document records how `md-document` specifically honors it — and what trade-offs the implementation makes.

## The contract

Every md-document output is one `.html` file. The only external HTTP requests it triggers are:

1. **`fonts.googleapis.com`** — Google Fonts CSS for the user's chosen heading + body families.
2. **`cdn.jsdelivr.net`** — Prism.js core + autoloader for syntax highlighting.

Both have graceful fallbacks:
- Google Fonts blocked → system font stack (Georgia/serif fallback for serif families; system-ui/sans-serif fallback for sans families; ui-monospace fallback for mono).
- Prism CDN blocked → `<pre><code>` renders as plain monospaced text (no colors, but still legible).

No other CDN. No web fonts hosted elsewhere. No analytics. No tracking pixels. No CMS framework runtime.

## Why these two externals?

### Google Fonts CSS (not woff files)

We link the Google Fonts CSS endpoint (`fonts.googleapis.com/css2?family=...&display=swap`). The CSS file is < 1 KB; the woff2 font files are lazy-loaded by the browser when they're actually needed for rendering. `display=swap` ensures system fonts show during the loading window, preventing FOIT (Flash of Invisible Text).

Alternative: base64-embed the woff2 files directly in the HTML. We rejected this because:
- A single Inter family at 4 weights is ~280 KB base64-encoded
- Most readers already have it cached from another site
- The CSS-link approach lets Google serve a smaller, browser-specific subset

### Prism.js (not highlight.js or shiki)

| Library | Core size | Why we chose Prism |
|---|---|---|
| Prism.js | ~2 KB core + per-language | Smallest core; autoloader fetches languages on demand |
| highlight.js | ~25 KB | More languages out-of-the-box but bigger initial payload |
| shiki | ~150 KB | VS-Code-fidelity output; oversized for documents |

Prism's autoloader pattern means a Python-heavy spec only fetches the Python language file, not the whole package. The result: most documents add ~5-10 KB of JS for syntax highlighting.

## What `md-document` does NOT externalize

- **CSS** — All styles inline in `<style>` block. The full BASE_CSS + style-overrides + palette is ~6 KB.
- **JavaScript** — Search/copy/scrollspy code is ~3 KB inline. No external bundle.
- **Images** — Logo (if supplied as local path) is base64-embedded. Inline SVG remains inline.
- **Icons** — Callout indicators use plain text characters (`i`, `*`, `!`) rather than icon fonts. Trade-off: less visual richness, no extra CDN entry.

## Footprint by document size

Empirically (from the smoke tests):

| Input markdown | Output HTML (no JS) | Output HTML (with JS) |
|---|---|---|
| ~150 lines (sample spec) | ~11 KB | ~15 KB |
| ~470 lines (markdown-html/CLAUDE.md) | ~17 KB | ~23 KB |

For a typical 100-500-line spec, the user gets a ~15-25 KB artifact they can email, drop in Slack, or upload to any static host. By contrast, a comparable Notion / Confluence / GitBook export would be 200 KB+ of CSS chrome + analytics scripts.

## Anti-patterns

- ❌ `<link rel="stylesheet" href="./style.css">` — separate file = shareability broken.
- ❌ `<script src="./app.js">` — same problem.
- ❌ `cdn.tailwindcss.com` — 200 KB of unused atomic CSS.
- ❌ `<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/some-icons">` — adds a third external; we don't need it.
- ❌ Service worker registration — single-file artifacts aren't apps.

## Sources

### 1. Thariq Shihipar — "Claude Code HTML output" (Medium, 2026)
"Every playground is a single HTML file with all CSS and JavaScript inlined."

### 2. marketing/landing/skills/landing/SKILL.md
Established the single-file rule in this repo. md-document inherits the discipline.

### 3. Tom MacWright — "Big" (github.com/tmcw/big, MIT)
A single-file presentation tool — full slide deck with keyboard nav in one file. Demonstrates the upper bound.

### 4. Google Fonts API documentation (developers.google.com/fonts/docs/css2)
The `display=swap` parameter behavior and CSS-vs-direct-woff trade-off.

### 5. Prism.js documentation (prismjs.com/extending.html#autoloader)
The autoloader pattern — fetch only the language plugins the document actually uses.

### 6. MDN — "Performance: Reducing HTTP Requests" (developer.mozilla.org)
Articulates why a single file beats N files even on fast networks.

### 7. Anil Dash — "The Web We Lost" (dashes.com, 2012)
The portability argument: a single self-contained HTML file is the most platform-independent web artifact possible.

## Applied to `md-document`

The renderer emits the canonical shape: `<!DOCTYPE html><html><head>...inline-style/font-link/prism-link...</head><body>...rendered-blocks...<inline-script></body></html>`. Anything that tries to externalize CSS, JS, images, or fonts beyond the two permitted endpoints is a regression.

## references/toc_and_nav_ux.md (inlined)

# Table-of-Contents and Navigation UX

**Why this exists:** The TOC is the single highest-leverage navigation aid in a long document. The design-system config offers four behaviors (`sticky-sidebar`, `collapsible-top`, `inline`, `none`); this document explains when each is right and what UX patterns the renderer implements.

## The four TOC variants

| Behavior | Use when | Renderer detail |
|---|---|---|
| **`sticky-sidebar`** (default) | Document > 800 words / 4+ H2 sections; landscape reading on desktop | Two-column CSS grid; nav is `position: sticky; top: 1.5rem`; collapses to top-of-page on viewports < 800px via media query |
| **`collapsible-top`** | Document ≤ 800 words but with > 3 sections; mobile-first | `<details open>` at top of document; user can collapse to recover vertical space |
| **`inline`** | Document is its own TOC (the bullet list at top IS the navigation) | TOC nav is suppressed; the markdown's own list serves the purpose |
| **`none`** | Short documents, focused single-section pieces | No TOC rendered at all |

Default is `sticky-sidebar` because the median document this converter sees is a multi-section spec or RFC, and the sidebar serves both as TOC and as "you are here" indicator (via scrollspy).

## Scrollspy implementation

`interactivity_injector.py` uses `IntersectionObserver` with this rootMargin:

```js
{ rootMargin: "-20% 0px -70% 0px", threshold: 0 }
```

A heading is considered "current" only when it's in the **upper-middle** of the viewport (between 20% from top and 30% from top). This matches the F-shape reading pattern (Nielsen/NN-g): users fixate on text just below the fold-line, not at the very top.

When the observer fires, the matching TOC link gets `aria-current="location"`. CSS then highlights it via:

```css
nav.toc a[aria-current="location"] {
    color: var(--md-accent);
    font-weight: 600;
    background: var(--md-accent-soft);
}
```

Both the attribute and the visual highlight are semantic — screen readers announce "current location" without us needing an extra ARIA-live region.

## Search-as-filter (not search-as-jump)

The search bar filters which H2 sections are visible. It does NOT scroll-to-match the way GitHub's `?text=foo` URL does. Reason: in a filtered view, the reader can see the structure of what survives the filter (which sections matched). A jump-to-first-match loses that structural information.

Esc clears the filter. Sticky positioning ensures the search bar stays visible during scroll.

## Sources

### 1. Jakob Nielsen / NN/g — *Table of Contents Best Practices* (2023)
The canonical reference. Establishes:
- TOC should appear at the top OR persist sticky (not just mid-document)
- Anchored links should scroll, not full-page navigate
- Current-location indication is required for documents over ~1000 words
- Depth cap at H3 (max_depth=3 default) is a usability finding — deeper hierarchies become noise

### 2. WCAG 2.2 — *Success Criterion 2.4.5: Multiple Ways* (w3.org/WAI/WCAG22)
Mandates that long pages provide more than one way to find content. The TOC + scrollspy + search trio satisfies this for any single document.

### 3. ARIA Authoring Practices — *aria-current attribute* (w3.org/WAI/ARIA/apg/practices/feedback/)
Documents the `aria-current="location"` pattern as the standard for "current page/section" indication. Screen readers (NVDA, JAWS, VoiceOver) announce it appropriately.

### 4. Vitepress / Docusaurus / mdBook — sticky-sidebar TOC implementations
All three of these documentation systems converged on the sticky-sidebar pattern as the right default for technical documents. We mirror their behavior (left or right column, sticky-positioned, scrollspy-enabled) rather than reinventing it.

### 5. GOV.UK Design System — *Inline navigation* (design-system.service.gov.uk)
For shorter pages, GOV.UK uses an inline anchor list rather than a sidebar. Validates the `inline` and `collapsible-top` behaviors as legitimate alternatives for shorter documents.

### 6. MDN Web Docs — *IntersectionObserver API* (developer.mozilla.org)
The browser primitive that makes scrollspy possible without scroll-event throttling. Available since 2017, ~95% browser support today.

## Applied to `md-document`

The renderer emits the right nav variant based on `toc.behavior`. The injector wires up scrollspy + search behavior. Every section heading H2-H{max_depth+1} gets an anchor + TOC entry; H1 is the document title (not navigation).

## assets/md_document_template.html (inlined)

```html
<!DOCTYPE html>
<!--
  md_document_template.html — Reference shape for html_renderer.py output.

  This file documents the canonical output structure. The renderer generates
  this same shape dynamically from a section AST + design-system config.

  Token slots ({{TITLE}}, {{PALETTE}}, etc.) are illustrative — the actual
  renderer interpolates Python values directly into the HTML string.

  See: html_renderer.py for the live implementation.
-->
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{{TITLE}}</title>

<!-- Google Fonts CDN — the user's heading + body Google Fonts -->
<link rel="preconnect" href="https://fonts.googleapis.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family={{HEADING_FONT}}:wght@400;600&family={{BODY_FONT}}:wght@400;600&display=swap">

<!-- Prism.js CDN — auto-loads per-language plugins on demand -->
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/prismjs@1.29.0/themes/prism.min.css">

<style>
:root {
    /* 12 CSS custom properties derived from the user's brand by
       brand_palette_validator.derive_palette() */
    --md-bg: {{BG}};
    --md-surface: {{SURFACE}};
    --md-border: {{BORDER}};
    --md-text: {{TEXT}};
    --md-text-muted: {{TEXT_MUTED}};
    --md-accent: {{ACCENT}};
    --md-accent-soft: {{ACCENT_SOFT}};
    --md-code-bg: {{CODE_BG}};
    --md-link: {{LINK}};
    --md-link-hover: {{LINK_HOVER}};
    --md-success: {{SUCCESS}};
    --md-warn: {{WARN}};
    --md-scale: {{SCALE}};                    /* e.g. 1.25 */
    --md-font-heading: '{{HEADING_FONT}}', system-ui, sans-serif;
    --md-font-body: '{{BODY_FONT}}', system-ui, sans-serif;
}
/* ... BASE_CSS ... STYLE_CSS_OVERRIDES[design_style] ... */
</style>
</head>

<!-- Body class: style-{editorial|technical|minimal|playful} and toc-{behavior} -->
<body class="style-{{DESIGN_STYLE}} toc-{{TOC_BEHAVIOR}}">

<!-- TOC (variants: sidebar / collapsible-top / inline / none) -->
<nav class="toc" aria-label="Table of contents">
    <ol>
        <li><a href="#first-section">First Section</a></li>
        <!-- ... -->
    </ol>
</nav>

<main>
    <!-- Search bar (sticky; hidden when search feature is not injected) -->
    <div class="md-search">
        <input type="search" id="md-search-input"
               placeholder="Filter sections… (Esc to clear)"
               aria-label="Filter document sections">
    </div>

    <!-- Rendered blocks from the section AST -->
    <h1>{{TITLE}}</h1>

    <h2 id="first-section">First Section</h2>
    <p>Paragraph with <strong>bold</strong>, <em>italic</em>, <code>inline code</code>, and <a href="#">link</a>.</p>

    <aside class="callout callout-note" role="note">
        <div class="callout-label"><span class="callout-icon" aria-hidden="true">i</span>NOTE</div>
        <div class="callout-body">Important contextual information.</div>
    </aside>

    <pre><button class="code-copy" type="button" aria-label="Copy code">Copy</button><code class="language-python">def hello():
    return "world"</code></pre>

    <table>
        <thead><tr><th>Header A</th><th>Header B</th></tr></thead>
        <tbody><tr><td>Cell 1</td><td>Cell 2</td></tr></tbody>
    </table>

    <!-- Footer with company_name + logo (base64-embedded) -->
    <footer class="md-footer">
        <img src="data:image/png;base64,...{{LOGO_BASE64}}" alt="{{COMPANY_NAME}}">
        <span>{{COMPANY_NAME}}</span>
        <span style="margin-left:auto">Generated by markdown-html</span>
    </footer>
</main>

<!-- Prism.js (deferred; doesn't block first paint) -->
<script defer src="https://cdn.jsdelivr.net/npm/prismjs@1.29.0/components/prism-core.min.js"></script>
<script defer src="https://cdn.jsdelivr.net/npm/prismjs@1.29.0/plugins/autoloader/prism-autoloader.min.js"></script>

<!-- Interactivity script injected by interactivity_injector.py
     when features are enabled. Marked with id="md-document-interactivity-v1"
     for idempotency. Contains:
       - search filter on H2 sections
       - code-copy button handlers (navigator.clipboard + execCommand fallback)
       - smooth-scroll for TOC anchors
       - scrollspy via IntersectionObserver (sets aria-current on TOC links) -->
</body>
</html>
```

## scripts/html_renderer.py (inlined — save as html_renderer.py to run)

```python
#!/usr/bin/env python3
"""html_renderer.py - Render a parsed-markdown section tree to single-file HTML.

Stdlib-only. Reads a JSON section tree (from markdown_parser.py) plus the
design-system config (from config_loader.py), emits a complete self-contained
.html file with:

  - <title> from the document's H1
  - Google Fonts CDN link (per typography.heading_font + typography.body_font)
  - Prism.js CDN link (per code_theme: light/dark/auto)
  - <style> block with :root { --md-bg: ...; } from the derived 12-token palette
  - Base CSS scaled by typography.scale_ratio and design_style
  - TOC per toc.behavior (sticky-sidebar / collapsible-top / inline / none)
  - Rendered blocks: headings, paragraphs, lists, tables, code, callouts, quotes
  - Footer with company_name + logo (base64-embedded if data: URL or local file)

NO LLM CALLS. Pure templating + config-driven CSS.

The output is one HTML file. Externals are limited to:
  - fonts.googleapis.com (Google Fonts CSS)
  - cdn.jsdelivr.net (Prism.js)
Falls back to system fonts + plain <pre> if either CDN is blocked.

Usage:
    python html_renderer.py --sections sections.json --output report.html
    python html_renderer.py --sample
    python html_renderer.py --sections - --output - --no-config  # full pipe
"""

from __future__ import annotations

import argparse
import base64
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
except ImportError:
    _cfg = None

# Re-export from markdown_parser so html_renderer can self-sample
sys.path.insert(0, str(Path(__file__).resolve().parent))
try:
    import markdown_parser as _mp
except ImportError:
    _mp = None


# ----- Design-style presets ----------------------------------------------------

STYLE_CSS_OVERRIDES: dict[str, str] = {
    "editorial": """
        body.style-editorial { max-width: 720px; line-height: 1.75; }
        body.style-editorial main h2 { font-size: calc(1rem * var(--md-scale) * var(--md-scale) * var(--md-scale)); margin-top: 4rem; }
        body.style-editorial p { font-size: 1.0625rem; }
    """,
    "technical": """
        body.style-technical { max-width: 960px; line-height: 1.6; }
        body.style-technical main h2 { font-size: calc(1rem * var(--md-scale) * var(--md-scale)); margin-top: 2.5rem; }
        body.style-technical pre { font-size: 0.875rem; line-height: 1.5; }
    """,
    "minimal": """
        body.style-minimal { max-width: 680px; line-height: 1.65; }
        body.style-minimal main h2 { font-size: calc(1rem * var(--md-scale)); margin-top: 3rem; font-weight: 400; }
        body.style-minimal .callout { background: transparent; border-left: 2px solid var(--md-border); }
    """,
    "playful": """
        body.style-playful { max-width: 880px; line-height: 1.7; }
        body.style-playful main h2 { font-size: calc(1rem * var(--md-scale) * var(--md-scale) * var(--md-scale)); margin-top: 3.5rem; }
        body.style-playful .callout { border-radius: 1rem; box-shadow: 0 4px 16px rgba(0,0,0,0.04); }
    """,
}


# ----- CSS template ------------------------------------------------------------

BASE_CSS = """
:root {
__PALETTE__
    --md-scale: __SCALE__;
    --md-font-heading: __HEADING_FONT__;
    --md-font-body: __BODY_FONT__;
}

* { box-sizing: border-box; }
html { scroll-behavior: smooth; -webkit-text-size-adjust: 100%; }
body {
    margin: 0;
    padding: 2rem 1.5rem;
    background: var(--md-bg);
    color: var(--md-text);
    font-family: var(--md-font-body);
    font-size: 16px;
    line-height: 1.6;
    max-width: 960px;
    margin-left: auto;
    margin-right: auto;
}

main h1, main h2, main h3, main h4, main h5, main h6 {
    font-family: var(--md-font-heading);
    color: var(--md-text);
    line-height: 1.25;
    margin: 1.5em 0 0.5em;
    font-weight: 600;
    scroll-margin-top: 1rem;
}
main h1 { font-size: calc(1rem * var(--md-scale) * var(--md-scale) * var(--md-scale) * var(--md-scale)); margin-top: 0; }
main h2 { font-size: calc(1rem * var(--md-scale) * var(--md-scale) * var(--md-scale)); border-bottom: 1px solid var(--md-border); padding-bottom: 0.3em; }
main h3 { font-size: calc(1rem * var(--md-scale) * var(--md-scale)); }
main h4 { font-size: calc(1rem * var(--md-scale)); }
main h5, main h6 { font-size: 1rem; color: var(--md-text-muted); }

p { margin: 0.5em 0 1em; }
a { color: var(--md-link); text-decoration: underline; text-underline-offset: 2px; }
a:hover { color: var(--md-link-hover); }

strong { font-weight: 600; }
em { font-style: italic; }

code {
    font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace;
    background: var(--md-code-bg);
    padding: 0.15em 0.35em;
    border-radius: 4px;
    font-size: 0.9em;
}
pre {
    background: var(--md-code-bg);
    border: 1px solid var(--md-border);
    border-radius: 8px;
    padding: 1rem 1.25rem;
    overflow-x: auto;
    font-size: 0.875rem;
    line-height: 1.55;
    margin: 1.5em 0;
    position: relative;
}
pre code { background: transparent; padding: 0; font-size: 1em; }

table {
    width: 100%;
    border-collapse: collapse;
    margin: 1.5em 0;
    font-size: 0.9375rem;
}
th, td {
    border: 1px solid var(--md-border);
    padding: 0.5em 0.75em;
    text-align: left;
}
th { background: var(--md-surface); font-weight: 600; }
td.align-center, th.align-center { text-align: center; }
td.align-right, th.align-right { text-align: right; }

blockquote {
    border-left: 3px solid var(--md-border);
    margin: 1.5em 0;
    padding: 0.5em 0 0.5em 1.25em;
    color: var(--md-text-muted);
    font-style: italic;
}

ul, ol { padding-left: 1.5em; margin: 0.5em 0 1em; }
li { margin: 0.25em 0; }

hr {
    border: 0;
    border-top: 1px solid var(--md-border);
    margin: 3em 0;
}

.callout {
    border-left: 4px solid var(--md-accent);
    background: var(--md-accent-soft);
    padding: 0.75rem 1rem 0.75rem 1.25rem;
    margin: 1.5em 0;
    border-radius: 0 8px 8px 0;
}
.callout .callout-label {
    font-family: var(--md-font-heading);
    font-weight: 600;
    font-size: 0.8125rem;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    margin-bottom: 0.25em;
    color: var(--md-accent);
    display: flex;
    align-items: center;
    gap: 0.5em;
}
.callout .callout-icon {
    display: inline-flex;
    width: 1.125em;
    height: 1.125em;
    align-items: center;
    justify-content: center;
}
.callout-note { border-left-color: var(--md-link); }
.callout-note .callout-label { color: var(--md-link); }
.callout-tip { border-left-color: var(--md-success); }
.callout-tip .callout-label { color: var(--md-success); }
.callout-important { border-left-color: var(--md-accent); }
.callout-warning { border-left-color: var(--md-warn); }
.callout-warning .callout-label { color: var(--md-warn); }
.callout-caution { border-left-color: var(--md-warn); }
.callout-caution .callout-label { color: var(--md-warn); }
.callout p:last-child { margin-bottom: 0; }
.callout p:first-child { margin-top: 0; }

/* TOC */
nav.toc { font-size: 0.9375rem; line-height: 1.5; }
nav.toc ol, nav.toc ul { padding-left: 1.25em; }
nav.toc a {
    color: var(--md-text-muted);
    text-decoration: none;
    display: block;
    padding: 0.15em 0.25em;
    border-radius: 3px;
}
nav.toc a:hover { color: var(--md-link); background: var(--md-accent-soft); }
nav.toc a[aria-current="location"] {
    color: var(--md-accent);
    font-weight: 600;
    background: var(--md-accent-soft);
}

/* TOC variants */
body.toc-sticky-sidebar { display: grid; grid-template-columns: 220px 1fr; gap: 2.5rem; max-width: 1200px; }
body.toc-sticky-sidebar nav.toc {
    position: sticky;
    top: 1.5rem;
    align-self: start;
    max-height: calc(100vh - 3rem);
    overflow-y: auto;
    border-right: 1px solid var(--md-border);
    padding-right: 1rem;
}
@media (max-width: 800px) {
    body.toc-sticky-sidebar { display: block; }
    body.toc-sticky-sidebar nav.toc { position: static; border-right: none; max-height: none; margin-bottom: 2rem; }
}

body.toc-collapsible-top nav.toc {
    background: var(--md-surface);
    border: 1px solid var(--md-border);
    border-radius: 8px;
    padding: 1rem 1.25rem;
    margin-bottom: 2rem;
}
body.toc-collapsible-top nav.toc summary { cursor: pointer; font-weight: 600; font-family: var(--md-font-heading); }

body.toc-none nav.toc { display: none; }

/* Search */
.md-search {
    position: sticky;
    top: 0;
    background: var(--md-bg);
    padding: 0.5rem 0 0.75rem;
    z-index: 10;
    border-bottom: 1px solid var(--md-border);
    margin-bottom: 1rem;
}
.md-search input {
    width: 100%;
    padding: 0.5rem 0.75rem;
    border: 1px solid var(--md-border);
    border-radius: 6px;
    font-size: 0.9375rem;
    background: var(--md-surface);
    color: var(--md-text);
    font-family: inherit;
}
.md-search input:focus {
    outline: 2px solid var(--md-accent);
    outline-offset: 2px;
}
main section[hidden] { display: none; }

/* Code-copy button */
.code-copy {
    position: absolute;
    top: 0.5rem;
    right: 0.5rem;
    background: var(--md-surface);
    color: var(--md-text-muted);
    border: 1px solid var(--md-border);
    border-radius: 5px;
    padding: 0.2em 0.5em;
    font-size: 0.75rem;
    cursor: pointer;
    opacity: 0;
    transition: opacity 0.15s ease;
    font-family: inherit;
}
pre:hover .code-copy { opacity: 1; }
.code-copy:hover { color: var(--md-text); background: var(--md-bg); }
.code-copy.copied { color: var(--md-success); }

/* Footer */
footer.md-footer {
    margin-top: 4rem;
    padding-top: 1.5rem;
    border-top: 1px solid var(--md-border);
    color: var(--md-text-muted);
    font-size: 0.875rem;
    display: flex;
    align-items: center;
    gap: 1rem;
}
footer.md-footer img { max-height: 24px; max-width: 120px; }

@media (prefers-reduced-motion: reduce) {
    * { animation: none !important; transition: none !important; }
    html { scroll-behavior: auto; }
}
"""


# ----- Helpers -----------------------------------------------------------------

CALLOUT_ICONS: dict[str, str] = {
    "NOTE": "i",
    "TIP": "*",
    "IMPORTANT": "!",
    "WARNING": "!",
    "CAUTION": "!",
}


def _palette_to_css(palette: dict[str, str]) -> str:
    if not palette:
        # Fallback dark-mode defaults so an un-onboarded render still works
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


def _font_stack(name: str, kind: str) -> str:
    fallback = ("Georgia, serif" if "serif" in name.lower() or name in
                ("Playfair Display", "Merriweather", "Lora", "Source Serif 4")
                else "system-ui, -apple-system, sans-serif")
    if "Mono" in name or "Code" in name:
        fallback = "ui-monospace, SFMono-Regular, Menlo, monospace"
    return f"'{name}', {fallback}"


def _prism_theme_link(code_theme: str) -> str:
    # auto: load both light + dark prefers-color-scheme variants
    if code_theme == "dark":
        return ('<link rel="stylesheet" '
                'href="https://cdn.jsdelivr.net/npm/prismjs@1.29.0/themes/prism-tomorrow.min.css">')
    if code_theme == "light":
        return ('<link rel="stylesheet" '
                'href="https://cdn.jsdelivr.net/npm/prismjs@1.29.0/themes/prism.min.css">')
    return (
        '<link rel="stylesheet" media="(prefers-color-scheme: light)" '
        'href="https://cdn.jsdelivr.net/npm/prismjs@1.29.0/themes/prism.min.css">\n'
        '<link rel="stylesheet" media="(prefers-color-scheme: dark)" '
        'href="https://cdn.jsdelivr.net/npm/prismjs@1.29.0/themes/prism-tomorrow.min.css">'
    )


def _embed_logo(logo_url: str) -> str:
    """Return a usable src attribute for the logo. Base64-embed local paths;
    leave URLs as-is (recipient's browser will fetch them)."""
    if not logo_url:
        return ""
    if logo_url.startswith(("data:", "http://", "https://")):
        return logo_url
    p = Path(logo_url).expanduser()
    if p.exists() and p.is_file():
        ext = p.suffix.lstrip(".").lower() or "png"
        data = base64.b64encode(p.read_bytes()).decode("ascii")
        mime = {"png": "image/png", "jpg": "image/jpeg", "jpeg": "image/jpeg",
                "svg": "image/svg+xml", "gif": "image/gif", "webp": "image/webp"}.get(
            ext, f"image/{ext}")
        return f"data:{mime};base64,{data}"
    return logo_url  # let the browser handle the broken reference visibly


def _render_block(block: dict[str, Any]) -> str:
    t = block["type"]
    if t == "heading":
        level = block["level"]
        anchor = block["anchor"]
        text = _mp.render_inline_html(block["text"]) if _mp else html.escape(block["text"])
        return f'<h{level} id="{anchor}">{text}</h{level}>'
    if t == "paragraph":
        return f"<p>{_mp.render_inline_html(block['text']) if _mp else html.escape(block['text'])}</p>"
    if t == "hr":
        return "<hr>"
    if t == "code":
        lang = block.get("language") or "text"
        # Prism class convention
        body = html.escape(block["body"])
        return f'<pre><button class="code-copy" type="button" aria-label="Copy code">Copy</button><code class="language-{html.escape(lang)}">{body}</code></pre>'
    if t == "list":
        tag = "ol" if block.get("ordered") else "ul"
        items = "".join(
            f"<li>{_mp.render_inline_html(item) if _mp else html.escape(item)}</li>"
            for item in block["items"]
        )
        return f"<{tag}>{items}</{tag}>"
    if t == "table":
        headers = block["headers"]
        aligns = block.get("aligns") or ["left"] * len(headers)
        rows = block["rows"]
        thead = "<thead><tr>" + "".join(
            f'<th class="align-{a}">{_mp.render_inline_html(h) if _mp else html.escape(h)}</th>'
            for h, a in zip(headers, aligns)
        ) + "</tr></thead>"
        tbody = "<tbody>" + "".join(
            "<tr>" + "".join(
                f'<td class="align-{aligns[i] if i < len(aligns) else "left"}">'
                f'{_mp.render_inline_html(cell) if _mp else html.escape(cell)}</td>'
                for i, cell in enumerate(row)
            ) + "</tr>"
            for row in rows
        ) + "</tbody>"
        return f"<table>{thead}{tbody}</table>"
    if t == "callout":
        kind = (block.get("kind") or "NOTE").upper()
        icon = CALLOUT_ICONS.get(kind, "i")
        body = "<br>".join(
            _mp.render_inline_html(ln) if _mp else html.escape(ln)
            for ln in (block.get("body_lines") or []) if ln
        )
        klass = kind.lower()
        return (
            f'<aside class="callout callout-{klass}" role="note">'
            f'<div class="callout-label"><span class="callout-icon" aria-hidden="true">{icon}</span>'
            f'{html.escape(kind)}</div>'
            f'<div class="callout-body">{body}</div>'
            f'</aside>'
        )
    if t == "blockquote":
        body = "<br>".join(
            _mp.render_inline_html(ln) if _mp else html.escape(ln)
            for ln in block.get("body_lines") or [] if ln
        )
        return f"<blockquote>{body}</blockquote>"
    return ""


def _render_toc(blocks: list[dict[str, Any]], max_depth: int, behavior: str) -> str:
    if behavior == "none":
        return ""

    items = [b for b in blocks if b["type"] == "heading" and 2 <= b["level"] <= max_depth + 1]
    if not items:
        return ""

    # Group H2..H{max_depth+1} into a nested <ol> structure
    out: list[str] = []
    out.append('<nav class="toc" aria-label="Table of contents">')
    if behavior == "collapsible-top":
        out.append('<details open><summary>Contents</summary>')
    out.append("<ol>")
    last_level = 2
    for h in items:
        lvl = h["level"]
        if lvl > last_level:
            out.append("<ol>" * (lvl - last_level))
        elif lvl < last_level:
            out.append("</ol>" * (last_level - lvl))
        last_level = lvl
        out.append(f'<li><a href="#{h["anchor"]}">{html.escape(h["text"])}</a></li>')
    if last_level > 2:
        out.append("</ol>" * (last_level - 2))
    out.append("</ol>")
    if behavior == "collapsible-top":
        out.append("</details>")
    out.append("</nav>")
    return "\n".join(out)


def render(sections: dict[str, Any], config: dict[str, Any]) -> str:
    meta = sections.get("meta", {})
    blocks = sections.get("blocks", [])

    title = meta.get("title") or "Document"
    palette = config.get("derived_palette") or {}
    typo = config.get("typography") or {}
    heading_font = typo.get("heading_font", "Inter")
    body_font = typo.get("body_font", "Inter")
    scale = typo.get("scale_ratio", 1.25)
    style = config.get("design_style", "technical")
    code_theme = config.get("code_theme", "auto")
    toc_cfg = config.get("toc") or {}
    toc_behavior = toc_cfg.get("behavior", "sticky-sidebar")
    toc_max_depth = toc_cfg.get("max_depth", 3)
    company_name = config.get("company_name", "")
    logo_url = _embed_logo(config.get("logo_url", "") or "")

    css = (BASE_CSS
           .replace("__PALETTE__", _palette_to_css(palette))
           .replace("__SCALE__", str(scale))
           .replace("__HEADING_FONT__", _font_stack(heading_font, "heading"))
           .replace("__BODY_FONT__", _font_stack(body_font, "body")))
    css += STYLE_CSS_OVERRIDES.get(style, "")

    toc_html = _render_toc(blocks, toc_max_depth, toc_behavior)
    body_html = "\n".join(_render_block(b) for b in blocks)

    footer_parts: list[str] = []
    if logo_url:
        footer_parts.append(f'<img src="{html.escape(logo_url)}" alt="{html.escape(company_name or "Logo")}">')
    if company_name:
        footer_parts.append(f"<span>{html.escape(company_name)}</span>")
    footer_parts.append(f'<span style="margin-left:auto">Generated by markdown-html</span>')
    footer_html = ("<footer class=\"md-footer\">" + "".join(footer_parts) + "</footer>"
                   if footer_parts else "")

    search_html = (
        '<div class="md-search">'
        '<input type="search" id="md-search-input" '
        'placeholder="Filter sections… (Esc to clear)" '
        'aria-label="Filter document sections">'
        '</div>'
    )

    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{html.escape(title)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com" crossorigin>
<link rel="stylesheet" href="{_font_url(heading_font, body_font)}">
{_prism_theme_link(code_theme)}
<style>{css}</style>
</head>
<body class="style-{style} toc-{toc_behavior}">
{toc_html}
<main>
{search_html}
{body_html}
{footer_html}
</main>
<script defer src="https://cdn.jsdelivr.net/npm/prismjs@1.29.0/components/prism-core.min.js"></script>
<script defer src="https://cdn.jsdelivr.net/npm/prismjs@1.29.0/plugins/autoloader/prism-autoloader.min.js"></script>
</body>
</html>"""


def main(argv: list[str]) -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--sections", help="Path to sections JSON, or '-' for stdin")
    parser.add_argument("--output", help="Path to write HTML, or '-' for stdout")
    parser.add_argument("--sample", action="store_true",
                        help="Render a built-in sample document")
    parser.add_argument("--no-config", action="store_true",
                        help="Bypass design-system config (use DEFAULTS)")
    args = parser.parse_args(argv)

    if args.sample:
        if _mp is None:
            print("error: markdown_parser not importable", file=sys.stderr)
            return 2
        sections = _mp.parse_markdown(_mp.SAMPLE_MARKDOWN)
    elif args.sections:
        raw = sys.stdin.read() if args.sections == "-" else Path(args.sections).read_text(encoding="utf-8")
        sections = json.loads(raw)
    else:
        parser.print_help()
        return 0

    if args.no_config or os.environ.get("MARKDOWN_HTML_NO_CONFIG") == "1":
        config = _cfg.DEFAULTS if _cfg else {}
    else:
        config = _cfg.load_config() if _cfg else {}

    output = render(sections, config)

    if args.output and args.output != "-":
        Path(args.output).write_text(output, encoding="utf-8")
        print(f"wrote {args.output}: {len(output):,} bytes, "
              f"{sections['meta'].get('section_count', 0)} sections")
    else:
        print(output)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
```

## scripts/interactivity_injector.py (inlined — save as interactivity_injector.py to run)

```python
#!/usr/bin/env python3
"""interactivity_injector.py - Inject vanilla-JS interactivity into rendered HTML.

Stdlib-only. Takes an HTML file produced by html_renderer.py and injects a
<script> block (immediately before </body>) that wires up:

  - search       Client-side filter on the search input — hides H2 sections
                 whose heading or body text doesn't match the query. Esc clears.
  - copycode     Click handler on every .code-copy button. Copies the <code>
                 text to clipboard, toggles a "copied" state for 1.2s.
  - smoothscroll Click handler on TOC links — smooth-scrolls to the target
                 anchor. Complements CSS scroll-behavior: smooth as a fallback.
  - scrollspy    IntersectionObserver on every <h2 id="..."> — sets
                 aria-current="location" on the matching TOC link as the user
                 reads. Foundation for "you are here" navigation.

NO LLM CALLS. Pure script template + HTML insertion.

The injected JS:
  - Uses no frameworks (vanilla DOM API + IntersectionObserver only)
  - Total payload ~3 KB minified-ish
  - Degrades gracefully: if IntersectionObserver is missing (very old browsers),
    scrollspy is silently skipped; the rest still works.

Idempotent: if the script block is already present (by ID), the file is
left unchanged.

Usage:
    python interactivity_injector.py --file report.html \\
        --features search,copycode,smoothscroll,scrollspy
    python interactivity_injector.py --sample
"""

from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path

INJECT_MARKER_ID = "md-document-interactivity-v1"


# JavaScript payload. Indented carefully so the produced HTML is still readable.
JS_PAYLOAD_TEMPLATE = """\
<script id="__MARKER__">
(function () {
  "use strict";
  var ENABLED = __FEATURES__;

  // ----- Section grouping (used by search) -----
  // Each H2 + everything until the next H2 forms a "section" for filter purposes.
  function groupSections(root) {
    var groups = [];
    var current = null;
    Array.prototype.forEach.call(root.children, function (el) {
      if (el.tagName === "H2") {
        if (current) groups.push(current);
        current = { heading: el, elements: [el], text: el.textContent.toLowerCase() };
      } else if (current) {
        current.elements.push(el);
        current.text += " " + (el.textContent || "").toLowerCase();
      }
    });
    if (current) groups.push(current);
    return groups;
  }

  // ----- Search -----
  function wireSearch(root) {
    var input = document.getElementById("md-search-input");
    if (!input || !ENABLED.search) return;
    var groups = groupSections(root);
    function apply() {
      var q = input.value.trim().toLowerCase();
      groups.forEach(function (g) {
        var visible = !q || g.text.indexOf(q) !== -1;
        g.elements.forEach(function (el) { el.hidden = !visible; });
      });
    }
    input.addEventListener("input", apply);
    input.addEventListener("keydown", function (e) {
      if (e.key === "Escape") { input.value = ""; apply(); }
    });
  }

  // ----- Code-copy -----
  function wireCopy() {
    if (!ENABLED.copycode) return;
    Array.prototype.forEach.call(
      document.querySelectorAll("pre .code-copy"),
      function (btn) {
        btn.addEventListener("click", function () {
          var pre = btn.parentElement;
          var code = pre.querySelector("code");
          if (!code) return;
          var text = code.textContent;
          var done = function () {
            btn.classList.add("copied");
            var original = btn.textContent;
            btn.textContent = "Copied";
            setTimeout(function () {
              btn.classList.remove("copied");
              btn.textContent = original === "Copied" ? "Copy" : original;
            }, 1200);
          };
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).then(done, function () {
              // Fallback to execCommand on older browsers
              fallbackCopy(text);
              done();
            });
          } else {
            fallbackCopy(text);
            done();
          }
        });
      }
    );
  }

  function fallbackCopy(text) {
    var ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); } catch (e) {}
    document.body.removeChild(ta);
  }

  // ----- Smooth-scroll for TOC links -----
  function wireSmoothScroll() {
    if (!ENABLED.smoothscroll) return;
    Array.prototype.forEach.call(
      document.querySelectorAll("nav.toc a[href^=\\\"#\\\"]"),
      function (a) {
        a.addEventListener("click", function (e) {
          var id = a.getAttribute("href").slice(1);
          var target = document.getElementById(id);
          if (!target) return;
          e.preventDefault();
          target.scrollIntoView({ behavior: "smooth", block: "start" });
          history.replaceState(null, "", "#" + id);
        });
      }
    );
  }

  // ----- Scrollspy -----
  function wireScrollSpy() {
    if (!ENABLED.scrollspy || !("IntersectionObserver" in window)) return;
    var tocLinks = {};
    Array.prototype.forEach.call(
      document.querySelectorAll("nav.toc a[href^=\\\"#\\\"]"),
      function (a) {
        var id = a.getAttribute("href").slice(1);
        tocLinks[id] = a;
      }
    );
    var headings = document.querySelectorAll("main h2[id], main h3[id]");
    if (!headings.length) return;

    function clearActive() {
      Object.keys(tocLinks).forEach(function (k) {
        tocLinks[k].removeAttribute("aria-current");
      });
    }

    var observer = new IntersectionObserver(function (entries) {
      // Pick the topmost entry currently intersecting
      var visible = entries.filter(function (e) { return e.isIntersecting; });
      if (visible.length === 0) return;
      visible.sort(function (a, b) { return a.boundingClientRect.top - b.boundingClientRect.top; });
      var id = visible[0].target.id;
      var link = tocLinks[id];
      if (link) { clearActive(); link.setAttribute("aria-current", "location"); }
    }, { rootMargin: "-20% 0px -70% 0px", threshold: 0 });

    Array.prototype.forEach.call(headings, function (h) { observer.observe(h); });
  }

  // ----- Boot -----
  function init() {
    var main = document.querySelector("main");
    if (!main) return;
    wireSearch(main);
    wireCopy();
    wireSmoothScroll();
    wireScrollSpy();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
</script>
"""

ALL_FEATURES = ("search", "copycode", "smoothscroll", "scrollspy")


def _features_dict(features: list[str]) -> str:
    enabled = set(features)
    parts = ",".join(f'"{f}": {"true" if f in enabled else "false"}' for f in ALL_FEATURES)
    return "{" + parts + "}"


def inject(html_text: str, features: list[str]) -> tuple[str, bool]:
    """Return (new_text, was_modified). Idempotent: no-op if marker already present."""
    if f'id="{INJECT_MARKER_ID}"' in html_text:
        return (html_text, False)

    payload = (JS_PAYLOAD_TEMPLATE
               .replace("__MARKER__", INJECT_MARKER_ID)
               .replace("__FEATURES__", _features_dict(features)))

    # Inject immediately before </body>
    closing = re.compile(r"</body\s*>", re.IGNORECASE)
    m = closing.search(html_text)
    if not m:
        # No </body> tag — append at end
        return (html_text + "\n" + payload, True)
    new_text = html_text[:m.start()] + payload + html_text[m.start():]
    return (new_text, True)


def main(argv: list[str]) -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--file", help="Path to HTML file to modify in place")
    parser.add_argument("--features",
                        default="search,copycode,smoothscroll,scrollspy",
                        help="Comma-separated subset of: search, copycode, smoothscroll, scrollspy")
    parser.add_argument("--output",
                        help="Write to this path instead of in-place. '-' for stdout.")
    parser.add_argument("--sample", action="store_true",
                        help="Inject into a fresh render of the built-in sample doc")
    args = parser.parse_args(argv)

    feats = [f.strip() for f in args.features.split(",") if f.strip()]
    invalid = [f for f in feats if f not in ALL_FEATURES]
    if invalid:
        print(f"error: unknown feature(s): {invalid}. "
              f"Valid: {list(ALL_FEATURES)}", file=sys.stderr)
        return 2

    if args.sample:
        # Render the sample on the fly so the injector can be exercised standalone
        sys.path.insert(0, str(Path(__file__).resolve().parent))
        import html_renderer
        import markdown_parser
        sections = markdown_parser.parse_markdown(markdown_parser.SAMPLE_MARKDOWN)
        sample_html = html_renderer.render(sections, {})
        modified, was = inject(sample_html, feats)
        out = args.output or "-"
        if out == "-":
            print(modified)
        else:
            Path(out).write_text(modified, encoding="utf-8")
            print(f"wrote {out}: {len(modified):,} bytes "
                  f"(injected: {feats})")
        return 0

    if not args.file:
        parser.print_help()
        return 0

    src = Path(args.file)
    if not src.exists():
        print(f"error: file not found: {src}", file=sys.stderr)
        return 2
    original = src.read_text(encoding="utf-8")
    modified, was = inject(original, feats)

    if args.output:
        if args.output == "-":
            print(modified)
            return 0
        Path(args.output).write_text(modified, encoding="utf-8")
        target = args.output
    else:
        src.write_text(modified, encoding="utf-8")
        target = str(src)

    if was:
        print(f"injected: {feats} -> {target} "
              f"({len(modified) - len(original):+,} bytes)")
    else:
        print(f"no-op: marker '{INJECT_MARKER_ID}' already present in {target}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
```

## scripts/markdown_parser.py (inlined — save as markdown_parser.py to run)

````python
#!/usr/bin/env python3
"""markdown_parser.py - CommonMark-subset parser for the md-document converter.

Stdlib-only. Reads a markdown file (or stdin), produces a structured section
tree as JSON that the html_renderer can consume. NO LLM CALLS — pure regex
+ state-machine line tokenization.

Scope (CommonMark subset sufficient for agent-generated specs/reports/RFCs):
  - Headings: # / ## / ### / #### / ##### / ######  (1-6 levels)
  - Paragraphs (lines separated by blank lines)
  - Fenced code blocks (``` with optional language tag)
  - Tables (GFM: header row + delimiter row + body rows)
  - GFM-style callouts: > [!NOTE], > [!TIP], > [!IMPORTANT], > [!WARNING], > [!CAUTION]
  - Plain blockquotes: > text
  - Ordered lists: 1. / 2. / 3. (single-level only)
  - Unordered lists: - / * / + (single-level only)
  - Horizontal rules: --- / *** / ___
  - Inline: **bold** / *italic* / `code` / [text](url) / ![alt](url)

Out of scope: nested lists, HTML inlines, footnotes, definition lists, task
list checkboxes (rendered as plain text), reference-style links, hard line
breaks (two-space). These can be added later if a real document needs them.

The output is a JSON object with two keys:
  - meta:   {title, line_count, heading_count, section_count}
  - blocks: ordered list of block nodes; each section H2+ is also stored as
            a structural anchor for the TOC + scrollspy.

Usage:
    python markdown_parser.py --input report.md
    python markdown_parser.py --input - --output sections.json
    python markdown_parser.py --sample
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path
from typing import Any

CALLOUT_RE = re.compile(r"^>\s*\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*$", re.IGNORECASE)
HEADING_RE = re.compile(r"^(#{1,6})\s+(.+?)\s*#*\s*$")
FENCE_RE = re.compile(r"^```(\S*)\s*$")
HR_RE = re.compile(r"^(-{3,}|\*{3,}|_{3,})\s*$")
ORDERED_LI_RE = re.compile(r"^(\d+)\.\s+(.+)$")
UNORDERED_LI_RE = re.compile(r"^[-*+]\s+(.+)$")
TABLE_DELIM_RE = re.compile(r"^\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$")
TABLE_ROW_RE = re.compile(r"^\|.*\|\s*$")
BLOCKQUOTE_RE = re.compile(r"^>\s?(.*)$")

INLINE_CODE_RE = re.compile(r"`([^`]+)`")
BOLD_RE = re.compile(r"\*\*([^*]+)\*\*")
ITALIC_RE = re.compile(r"(?<!\*)\*([^*]+)\*(?!\*)")
LINK_RE = re.compile(r"\[([^\]]+)\]\(([^)]+)\)")
IMAGE_RE = re.compile(r"!\[([^\]]*)\]\(([^)]+)\)")


def slugify(text: str) -> str:
    """Convert a heading text to a URL-safe anchor slug."""
    text = re.sub(r"<[^>]+>", "", text)  # strip any HTML tags
    text = re.sub(r"[^a-zA-Z0-9\s-]", "", text)
    text = re.sub(r"\s+", "-", text.strip())
    return text.lower() or "section"


def render_inline_html(text: str) -> str:
    """Convert inline markdown markup to HTML, with HTML-escaping for safety."""
    # HTML-escape first, then re-introduce markup via tokens that won't collide
    # with user content. We use placeholder tokens to avoid double-substitution.
    out = text
    out = out.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")

    # Images first (so the ! prefix isn't eaten by link)
    out = IMAGE_RE.sub(lambda m: f'<img src="{m.group(2)}" alt="{m.group(1)}">', out)
    # Links
    out = LINK_RE.sub(lambda m: f'<a href="{m.group(2)}">{m.group(1)}</a>', out)
    # Inline code (before bold/italic so backticks short-circuit emphasis)
    out = INLINE_CODE_RE.sub(lambda m: f"<code>{m.group(1)}</code>", out)
    # Bold
    out = BOLD_RE.sub(lambda m: f"<strong>{m.group(1)}</strong>", out)
    # Italic (single * not adjacent to another *)
    out = ITALIC_RE.sub(lambda m: f"<em>{m.group(1)}</em>", out)
    return out


def parse_table(lines: list[str], start: int) -> tuple[dict[str, Any], int]:
    """Parse a GFM table starting at lines[start]. Returns (node, next_index)."""
    header_line = lines[start]
    delim_line = lines[start + 1]
    body_lines: list[str] = []
    i = start + 2
    while i < len(lines) and TABLE_ROW_RE.match(lines[i]):
        body_lines.append(lines[i])
        i += 1

    def split_row(row: str) -> list[str]:
        cells = row.strip().strip("|").split("|")
        return [c.strip() for c in cells]

    headers = split_row(header_line)
    aligns = []
    for cell in split_row(delim_line):
        s = cell.strip()
        if s.startswith(":") and s.endswith(":"):
            aligns.append("center")
        elif s.endswith(":"):
            aligns.append("right")
        else:
            aligns.append("left")
    rows = [split_row(r) for r in body_lines]

    return ({"type": "table", "headers": headers, "aligns": aligns, "rows": rows}, i)


def parse_list(lines: list[str], start: int) -> tuple[dict[str, Any], int]:
    """Parse a single-level ordered or unordered list starting at start."""
    first = lines[start]
    ordered = bool(ORDERED_LI_RE.match(first))
    items: list[str] = []
    i = start
    while i < len(lines):
        if ordered:
            m = ORDERED_LI_RE.match(lines[i])
            if not m:
                break
            items.append(m.group(2))
        else:
            m = UNORDERED_LI_RE.match(lines[i])
            if not m:
                break
            items.append(m.group(1))
        i += 1
    return ({"type": "list", "ordered": ordered, "items": items}, i)


def parse_callout(lines: list[str], start: int) -> tuple[dict[str, Any], int]:
    """Parse a GFM-style callout starting at start.

    Pattern:
        > [!NOTE]
        > Body line 1
        > Body line 2
    """
    m = CALLOUT_RE.match(lines[start])
    kind = m.group(1).upper() if m else "NOTE"
    body: list[str] = []
    i = start + 1
    while i < len(lines):
        bq = BLOCKQUOTE_RE.match(lines[i])
        if not bq:
            break
        body.append(bq.group(1))
        i += 1
    return ({"type": "callout", "kind": kind, "body_lines": body}, i)


def parse_blockquote(lines: list[str], start: int) -> tuple[dict[str, Any], int]:
    """Parse a plain blockquote (no callout marker)."""
    body: list[str] = []
    i = start
    while i < len(lines):
        bq = BLOCKQUOTE_RE.match(lines[i])
        if not bq:
            break
        body.append(bq.group(1))
        i += 1
    return ({"type": "blockquote", "body_lines": body}, i)


def parse_code_block(lines: list[str], start: int) -> tuple[dict[str, Any], int]:
    """Parse a fenced code block starting at start (which is the opening fence)."""
    m = FENCE_RE.match(lines[start])
    language = m.group(1).strip() if m else ""
    body: list[str] = []
    i = start + 1
    while i < len(lines):
        if FENCE_RE.match(lines[i]):
            i += 1
            break
        body.append(lines[i])
        i += 1
    return ({"type": "code", "language": language, "body": "\n".join(body)}, i)


def parse_paragraph(lines: list[str], start: int) -> tuple[dict[str, Any], int]:
    """Collect consecutive non-empty, non-block lines into a paragraph."""
    body: list[str] = []
    i = start
    while i < len(lines):
        ln = lines[i]
        if not ln.strip():
            break
        # Stop if we hit a block-level construct
        if (HEADING_RE.match(ln) or FENCE_RE.match(ln) or HR_RE.match(ln) or
                CALLOUT_RE.match(ln) or BLOCKQUOTE_RE.match(ln) or
                ORDERED_LI_RE.match(ln) or UNORDERED_LI_RE.match(ln) or
                TABLE_ROW_RE.match(ln)):
            break
        body.append(ln)
        i += 1
    text = " ".join(s.strip() for s in body)
    return ({"type": "paragraph", "text": text}, i)


def parse_markdown(text: str) -> dict[str, Any]:
    """Top-level parse — returns {meta, blocks}."""
    lines = text.splitlines()
    blocks: list[dict[str, Any]] = []
    i = 0
    title = ""
    heading_count = 0
    section_count = 0

    while i < len(lines):
        line = lines[i]

        if not line.strip():
            i += 1
            continue

        # Heading
        h = HEADING_RE.match(line)
        if h:
            level = len(h.group(1))
            text_inline = h.group(2).strip()
            anchor = slugify(text_inline)
            heading_count += 1
            if level == 1 and not title:
                title = text_inline
            if level >= 2:
                section_count += 1
            blocks.append({
                "type": "heading",
                "level": level,
                "text": text_inline,
                "anchor": anchor,
            })
            i += 1
            continue

        # HR
        if HR_RE.match(line):
            blocks.append({"type": "hr"})
            i += 1
            continue

        # Fenced code
        if FENCE_RE.match(line):
            node, next_i = parse_code_block(lines, i)
            blocks.append(node)
            i = next_i
            continue

        # Callout (more specific than blockquote — must match first)
        if CALLOUT_RE.match(line):
            node, next_i = parse_callout(lines, i)
            blocks.append(node)
            i = next_i
            continue

        # Plain blockquote
        if BLOCKQUOTE_RE.match(line):
            node, next_i = parse_blockquote(lines, i)
            blocks.append(node)
            i = next_i
            continue

        # Table (header row + delim row check ahead)
        if TABLE_ROW_RE.match(line) and i + 1 < len(lines) and TABLE_DELIM_RE.match(lines[i + 1]):
            node, next_i = parse_table(lines, i)
            blocks.append(node)
            i = next_i
            continue

        # Lists
        if ORDERED_LI_RE.match(line) or UNORDERED_LI_RE.match(line):
            node, next_i = parse_list(lines, i)
            blocks.append(node)
            i = next_i
            continue

        # Paragraph (fallback)
        node, next_i = parse_paragraph(lines, i)
        blocks.append(node)
        i = next_i

    return {
        "meta": {
            "title": title,
            "line_count": len(lines),
            "heading_count": heading_count,
            "section_count": section_count,
        },
        "blocks": blocks,
    }


SAMPLE_MARKDOWN = """# Sample Specification

## Table of Contents

- Goals
- Architecture
- Risks

## Goals

We will integrate **Stripe Connect** with the existing checkout flow.

| Phase | Timeline | Owner |
|-------|----------|-------|
| Design | Week 1 | jane |
| Build | Week 2-3 | dev team |
| Ship | Week 4 | jane |

## Architecture

The integration uses webhooks for async events.

```python
def handle_webhook(event):
    if event.type == "payment.succeeded":
        mark_paid(event.data.object.id)
```

> [!NOTE]
> All webhook handlers must be idempotent.

> [!WARNING]
> Tax calculation has edge cases for digital goods in the EU.

## Risks

1. Webhook delivery delays
2. Tax calculation edge cases for VAT
3. Refund cascading across multi-party transfers

See [Stripe Connect docs](https://stripe.com/docs/connect) for details.
"""


def main(argv: list[str]) -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--input", help="Path to markdown file, or '-' for stdin")
    parser.add_argument("--output", help="Path to write JSON output (else stdout)")
    parser.add_argument("--sample", action="store_true",
                        help="Parse a built-in sample markdown document")
    args = parser.parse_args(argv)

    if args.sample:
        text = SAMPLE_MARKDOWN
    elif args.input:
        if args.input == "-":
            text = sys.stdin.read()
        else:
            path = Path(args.input)
            if not path.exists():
                print(f"error: input not found: {path}", file=sys.stderr)
                return 2
            text = path.read_text(encoding="utf-8")
    else:
        parser.print_help()
        return 0

    result = parse_markdown(text)
    payload = json.dumps(result, indent=2)

    if args.output:
        Path(args.output).write_text(payload, encoding="utf-8")
        print(f"wrote {args.output}: {result['meta']['heading_count']} headings, "
              f"{len(result['blocks'])} blocks")
    else:
        print(payload)

    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
````
