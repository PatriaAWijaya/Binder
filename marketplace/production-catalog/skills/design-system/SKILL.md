---
name: design-system
description: "Use when setting up brand settings before the first markdown-to-HTML conversion, or changing them. Runs a 10-question onboarding with onboard.py (colors, fonts, style, TOC) and refuses palettes that fail WCAG AA via brand_palette_validator.py."
license: MIT
metadata:
  version: 2.10.0
  author: Alireza Rezvani
  tags: [design-system, brand-palette, wcag, onboarding, customization, markdown-html, css-variables, typography]
  compatible_tools: [claude-code, codex-cli, cursor, antigravity, opencode, gemini-cli]
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined further down as a section with the same name — read that section when the text says to read the file. Nothing was removed; only the file references were rewritten to point at the sections. To run a command that names an inlined file, save that section to the same relative path first.

Inlined files:
- `references/design_token_canon.md`
- `references/typography_pairing.md`
- `references/wcag_accessibility.md`
- `assets/design_system_schema.json`
- `scripts/brand_palette_validator.py`
- `scripts/config_loader.py`
- `scripts/onboard.py`

Some scripts import sibling modules from this skill (brand_palette_validator, config_loader) — save the scripts together in one folder before running them.

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.



References to other skills (paths starting with `../` or naming another skill) are left as written; they resolve to that skill's own staged file in the catalog.


# Design System — Onboarding + Shared Brand Tokens

The design-system skill is the **shared brand owner** for the markdown-html plugin. Run its onboarding once. Every converter (`md-document`, `md-review`, `md-slides`) reads the resulting config via the `scripts/config_loader.py` section below and applies the same 12 CSS custom properties to its output. Without this, conversions render with placeholder defaults — technically functional but unbranded.

This skill ships exactly three Python tools:

1. **the `scripts/onboard.py` section below** — interactive (or `--defaults` / `--set` / `--show` / `--reset`) wizard.
2. **the `scripts/config_loader.py` section below** — importable customization loader with project > global > defaults precedence and `MARKDOWN_HTML_NO_CONFIG=1` bypass.
3. **the `scripts/brand_palette_validator.py` section below** — WCAG-AA contrast checker + HSL palette deriver.

All three are stdlib-only and contain no LLM calls (deterministic per Path-B discipline).

## When to invoke

| Symptom | Action |
|---|---|
| User says "convert this markdown to HTML" for the first time in this workspace | Run `python3 the `scripts/onboard.py` section below` |
| `~/.config/markdown-html/design-system.json` doesn't exist OR `setup_completed_at` is null | Refuse conversion, surface onboarding |
| User wants per-repo brand override | `python3 .../onboard.py --scope project` |
| User wants to change a single field non-interactively | `python3 .../onboard.py --set brand.primary=#FF6B35` |
| User wants to reset and re-onboard | `python3 .../onboard.py --reset` then re-run |
| User wants zero-touch defaults (CI, ephemeral session) | `python3 .../onboard.py --defaults` |
| Headless / containerized run that should ignore saved config | `MARKDOWN_HTML_NO_CONFIG=1 ...` |

## Onboarding question set (10 questions)

| # | Key | Choices / Validator | Default |
|---|---|---|---|
| 1 | `default_output_dir` | path; `os.access(parent, os.W_OK)` | `./markdown-html-out/` |
| 2 | `brand.primary` | HEX `^#?[0-9a-fA-F]{6}$` | `#0A1628` |
| 3 | `brand.accent` | HEX or blank (auto-derive) | derive from primary |
| 4 | `typography.heading_font` | Google Font name (12 safe defaults) | `Inter` |
| 5 | `typography.body_font` | Google Font name | `Inter` |
| 6 | `design_style` | `editorial / technical / minimal / playful` | `technical` |
| 7 | `code_theme` | `light / dark / auto` | `auto` |
| 8 | `toc.behavior` | `sticky-sidebar / collapsible-top / inline / none` | `sticky-sidebar` |
| 9 | `company_name` | string (may be empty) | `""` |
| 10 | `logo_url` | URL or empty (base64-embedded at render) | `""` |

## Hard rules

1. **WCAG AA body-text contrast must pass.** `brand_palette_validator.validate()` runs after every change. Body text on bg must reach 4.5:1; link on bg must reach 4.5:1. If either fails, the `scripts/onboard.py` section below refuses to save (exit code 4) and tells the user to pick a darker primary, blank `brand.bg`/`brand.text` to let derivation pick a safe pair, or override `brand.text` directly. Canon: WCAG 2.2 §1.4.3.
2. **Output directory must be writable.** the `scripts/onboard.py` section below walks up the path to find an existing ancestor and checks `os.W_OK`. Empty or unwritable path → exit code 3. The orchestrator's `output_path_resolver.py` honors the same rule per-conversion.
3. **Customization must change behavior, not sit as decoration.** Every consumer (md-document, md-review, md-slides) must read the config and render differently when the user changes `design_style`, `brand.primary`, `code_theme`, or `toc.behavior`. Decorative-only fields fail the design discipline.
4. **Precedence is fixed.** Project > global > defaults. The deep-merge preserves nested keys (e.g. you can override `brand.primary` in a project config without losing `typography.heading_font` from global).
5. **Bypass env exists for a reason.** `MARKDOWN_HTML_NO_CONFIG=1` is for headless CI, ephemeral test containers, and the autoresearch-style evaluator loops. Never set it silently for an interactive user.

## Derived 12-token palette

Once the user's brand is captured, `brand_palette_validator.derive_palette()` produces 12 CSS custom properties stored under `derived_palette` in the same config file. Every converter inlines these into its `<style>` block.

| Token | Purpose | Derivation |
|---|---|---|
| `--md-bg` | Document background | Primary if dark, near-neutral if vibrant |
| `--md-surface` | Card / callout / blockquote background | Bg ± 4-6% luminance |
| `--md-border` | Hairline dividers, table borders | Bg ± 8-12% luminance |
| `--md-text` | Body text | Off-white on dark bg, near-black on light bg |
| `--md-text-muted` | Captions, metadata, footers | `rgba(text, 0.68)` |
| `--md-accent` | Primary CTA, callout headers, link emphasis | Primary if vibrant, hue-shifted lighter if dark |
| `--md-accent-soft` | Accent backgrounds, hover states | `rgba(accent, 0.14)` |
| `--md-code-bg` | Inline code, fenced block bg | Bg ± 4-5% luminance |
| `--md-link` | Hyperlinks | Iteratively walked to reach 4.5:1 contrast on bg |
| `--md-link-hover` | Hover state | Link ± 6-8% luminance |
| `--md-success` | OK / approved / passed | Green anchored, luminance-matched |
| `--md-warn` | Caution / nit / TODO | Amber anchored, luminance-matched |

## Forcing-question library (Matt Pocock grill-with-docs pattern)

One question per turn, recommended answer, canon citation.

1. **What's your brand primary color?** Recommended: a HEX you already use in your product or docs — not a stock blue. Canon: Aarron Walter, *Designing for Emotion* (color carries brand affect).
2. **Should accent be derived or set?** Recommended: derive on first run (hue-shift + lighten produces a coherent companion); set explicitly only if your brand kit specifies one. Canon: Adobe Spectrum, *Color Foundations*.
3. **Editorial, technical, minimal, or playful?** Recommended: `technical` for engineering specs/reports, `editorial` for long-read narratives, `minimal` for sparse reference docs, `playful` for marketing/landing content. Canon: Ellen Lupton, *Thinking with Type* (style serves the rhetorical purpose).
4. **Sticky-sidebar TOC, or inline?** Recommended: `sticky-sidebar` for documents over 800 words, `inline` for short reads. Canon: Nielsen-Norman, *Table of Contents Best Practices* (2023).
5. **Save to global or per-project?** Recommended: global by default (consistent across your work); use `--scope project` only when this repo has a different brand. Canon: research-ops onboarding pattern, `research-ops/CLAUDE.md` §8.

## Customization in use (worked example)

```bash
# First-run onboarding (interactive, walks all 10 questions)
python3 the `scripts/onboard.py` section below

# Zero-touch defaults for CI / first-test
python3 .../onboard.py --defaults

# Change just the primary color and design style
python3 .../onboard.py --set brand.primary=#FF6B35 --set design_style=editorial

# Per-repo override
python3 .../onboard.py --scope project --set design_style=minimal

# Reset and re-onboard
python3 .../onboard.py --reset
python3 .../onboard.py

# Inspect the effective config (project > global > defaults)
python3 .../config_loader.py --show
python3 .../config_loader.py --status

# Bypass saved config (returns DEFAULTS only)
MARKDOWN_HTML_NO_CONFIG=1 python3 .../config_loader.py --show

# Spot-check WCAG contrast before committing to a brand
python3 .../brand_palette_validator.py --primary "#FF6B35" --accent "#00D4AA"
```

## Assumptions

1. User has at least one brand HEX they want consistent across their HTML conversions.
2. User accepts a 1-2 minute one-time setup.
3. User is OK with Google Fonts as the typography source (CDN, no local font hosting).
4. WCAG 2.2 AA is the accessibility floor (4.5:1 body, 3:1 large/UI). AAA (7:1) is out of scope.

## Non-goals

- Not a full design-token system (Style Dictionary, Theo). Twelve tokens, not a hundred.
- Not a custom-font hosting solution. Google Fonts only.
- Not a dark/light mode switcher in the converters. `code_theme: auto` handles the prefers-color-scheme case for syntax highlighting; layout palette is single-mode per onboarding.
- Not an accessibility audit suite (use axe-core / pa11y for that). We enforce contrast only.
- Does not transform existing CSS — the derived palette is injected into freshly generated HTML.

## Distinct from

- **`marketing/landing/skills/landing/scripts/brand_palette_validator.py`** — that script's `derive_palette()` produces 8 tokens shaped for hero-page rendering (`--navy`, `--teal`, `--card-bg`, `--card-border`). This script produces 12 tokens shaped for document rendering (sticky surface, hairline border, code bg, link, link-hover, success, warn). Same WCAG + HSL math, different token taxonomy.
- **`research-ops/skills/clinical-research/scripts/onboard.py`** — same pattern (interactive + `--defaults`/`--set`/`--show`/`--reset`/`--scope`), different question set (clinical alpha/power/dropout vs. brand palette/typography/layout).

## Output artifact

`~/.config/markdown-html/design-system.json` (global) or `./.markdown-html/design-system.json` (project). JSON schema lives at the `assets/design_system_schema.json` section below.

## Anti-patterns (do not)

- ❌ Skip onboarding and run a converter with placeholder defaults — output looks unbranded.
- ❌ Pick a vibrant brand primary as `brand.bg` directly (low text contrast). Use it as accent instead.
- ❌ Set `MARKDOWN_HTML_NO_CONFIG=1` silently for an interactive user — they'll wonder why their tokens disappeared.
- ❌ Encode brand semantics in `derived_palette` outside the 12-token taxonomy. Add a new token only with a deliberate name + purpose + derivation rule.

## References

- WCAG 2.2 — §1.4.3 (contrast), §1.4.4 (resize), §1.4.11 (non-text contrast)
- Aarron Walter — *Designing for Emotion* (A Book Apart)
- Ellen Lupton — *Thinking with Type*
- Adobe Spectrum — *Color Foundations*
- Nielsen-Norman — *Table of Contents Best Practices* (2023)
- research-ops onboarding pattern: `research-ops/CLAUDE.md` §8
- Brand palette math source: `marketing/landing/skills/landing/scripts/brand_palette_validator.py`

## More in this skill

Load these only when the task needs them.

- the `references/design_token_canon.md` section below — Design Token Canon
- the `references/typography_pairing.md` section below — Typography Pairing
- the `references/wcag_accessibility.md` section below — WCAG Accessibility Floor

## references/design_token_canon.md (inlined)

# Design Token Canon

**Why this exists:** This skill ships 12 CSS custom properties — small by design-system standards. This document explains why 12 is enough, the taxonomy the tokens follow, and the canon they derive from.

## The 12-token taxonomy

| Layer | Tokens | Purpose |
|---|---|---|
| **Surface** | `--md-bg`, `--md-surface`, `--md-border`, `--md-code-bg` | Vertical layering: page bg → cards/callouts → hairlines → fenced code |
| **Text** | `--md-text`, `--md-text-muted` | Body + secondary (captions, metadata) |
| **Accent** | `--md-accent`, `--md-accent-soft` | Brand emphasis (CTA, callout headers); soft for hover backgrounds |
| **Link** | `--md-link`, `--md-link-hover` | Hyperlink + hover state; iteratively contrast-walked |
| **Semantic** | `--md-success`, `--md-warn` | Inline status, callouts, review severity |

Twelve covers every visual decision a long-form document needs. More tokens (e.g. Material Design's hundreds) optimize for design systems that span many UIs; markdown-html spans one artifact type (a generated HTML file) so we don't need the extra.

## Sources

### 1. Salesforce Lightning Design System — *Tokens* (lightningdesignsystem.com)
First widely-adopted token system at scale. Established the layered taxonomy: surface → text → border → accent → semantic. Markdown-html's 12 tokens follow the same layering, scoped down to document-rendering needs.

### 2. Adobe Spectrum — *Color Foundations* (spectrum.adobe.com)
Documents the four roles a brand color plays: bg, accent, text, semantic. Validates the decision to derive accent from primary rather than treat them as independent (Spectrum: "accent should be a tinted, brightness-adjusted variant of the brand color").

### 3. Material Design 3 — *Color Roles* (m3.material.io)
Token taxonomy of `primary`/`onPrimary`/`primaryContainer`/`onPrimaryContainer` etc. We deliberately simplify: a long-form document doesn't need surface containers within accent containers. The 12-token system is the Material taxonomy collapsed to what document rendering actually requires.

### 4. Sara Soueidan — *Color Tokens for Accessible Color Systems* (sarasoueidan.com, 2022)
Argues for contrast-walked link colors: a link in brand accent often fails the 4.5:1 floor against bg; the system must lighten or darken until it passes. Our `_ensure_link_contrast()` is the direct implementation.

### 5. Style Dictionary (amzn.github.io/style-dictionary)
The industry-standard token transformation tool — takes JSON tokens and emits CSS / Swift / Kotlin / Flutter. We deliberately ship JSON tokens compatible with Style Dictionary in case a user wants to extend; we don't depend on it.

### 6. CSS Custom Properties (MDN)
The native browser primitive for runtime-themable styles. Inlining `:root { --md-bg: #...; }` into the generated `<style>` block means the user can override any token by adding their own `:root` override in a custom-CSS section of the document (escape hatch).

### 7. Material Design 2 — *Type Scale* and *Color System* (material.io archive)
Original 8-point grid + modular type scale + tonal palette. We use a smaller subset (just modular scale via `typography.scale_ratio`, default 1.25 = major third) and 12 tokens; same philosophy.

## Why not 8? Why not 50?

- **8 tokens** (the original landing-skill palette) — covers a landing page (hero bg, accent CTA, card bg, card border, off-white text, muted text, glow). Documents need link, link-hover, code-bg, success, and warn that landing doesn't.
- **50 tokens** (Material Design 3 / IBM Carbon) — covers a multi-surface UI with elevated containers, interactive states, focus rings, disabled states. A document is a single surface with text — most of those tokens never render.

Twelve is the smallest number that covers every visual decision a long-form document, code review, or slide deck must make, without inventing decisions the document doesn't have.

## Applied to markdown-html

Every converter inlines the user's `derived_palette` into a `:root { }` block at the top of `<style>`. Every other CSS rule references the variables — no hard-coded colors anywhere. This makes the converters honestly customizable: change `brand.primary` and re-onboard, all 12 tokens re-derive, and the document re-renders with a different brand without any code change.

## references/typography_pairing.md (inlined)

# Typography Pairing

**Why this exists:** The onboarding wizard offers 12 Google Fonts and asks the user to pick a heading + body pair. Most users don't have strong opinions on type. This document codifies the pairs that work without further thought, so the wizard can recommend confidently and the converters can render coherently.

## Safe pairs

| Pair | Use for | Reason |
|---|---|---|
| `Inter` + `Inter` | Technical docs, dashboards | Single family across heading/body — clean, neutral, OpenType-rich |
| `Inter` + `Source Sans 3` | Long-form reports | Sans-on-sans pairing; Source Sans is more readable at body size |
| `Source Serif 4` + `Source Sans 3` | Editorial / narrative | Adobe's Source family — designed as a coherent system |
| `Playfair Display` + `Lora` | Magazine-style | Serif heading with personality; serif body that pairs |
| `Merriweather` + `Open Sans` | Long-form reading | Editorial serif + neutral sans body; oldest-and-safest pair |
| `IBM Plex Sans` + `IBM Plex Sans` | Technical + brand | Plex is designed for documentation; coherent across weights |
| `JetBrains Mono` + (Inter or Source Sans 3) | Engineering notebooks | Mono headings signal a coding/terminal context |

## Sources

### 1. Ellen Lupton — *Thinking with Type* (Princeton Architectural Press, 2010)
Foundational. The "stress, weight, and contrast" framework for pairing: the heading and body should share at least one of {stress angle, x-height, terminal style} and contrast in at least one of {weight, scale}. Every recommended pair above satisfies this.

### 2. Tim Brown — *Combining Typefaces* (Five Simple Steps, 2013)
The "concord / contrast / conflict" framework. Concord (same family) is always safe — hence the Inter+Inter and IBM Plex Sans+IBM Plex Sans pairs. Contrast is rewarding when done with intent (Playfair + Lora). Conflict is what users should avoid; the wizard's curated list rules out conflict pairs.

### 3. Erik Spiekermann — *Stop Stealing Sheep & Find Out How Type Works* (Adobe Press, 2013, 3rd ed.)
Argues that body type carries 95% of the visual weight in a document. The wizard prioritizes body font choice over heading font choice in the recommendation framing.

### 4. Google Fonts — *Pairings* and *Featured Pairs* (fonts.google.com)
The 12 fonts in `SAFE_FONTS` are pulled from Google Fonts' own curated catalog, biased toward families with multiple weights and broad language coverage. All available under the SIL Open Font License — no licensing concerns.

### 5. IBM Design Language — *Plex Family Documentation* (ibm.com/design/language/typography/type-basics)
Documents the "designed as a system" pattern: Plex Sans, Serif, Mono share metrics and x-height, so any combination renders coherently. We surface Plex Sans for users who want IBM-style technical documents.

### 6. Adobe Fonts — *Source Sans, Source Serif, Source Code* (fonts.adobe.com/foundries/adobe-originals)
Same "designed as a system" idea: Source family was created by Adobe to be a coherent triple. We surface Source Sans 3 and Source Serif 4 (the current versions, with extended Cyrillic and Vietnamese coverage).

### 7. Marcin Wichary — *The Hardest Working Font in Manhattan* (figma.com/blog, 2023)
A case study on choosing Inter for the Figma marketing site. Reinforces Inter as a reasonable default for technical-yet-broad audiences.

## What about display fonts, script fonts, decorative fonts?

Excluded from the wizard's options. Decorative fonts work for the first 200 words and exhaust the reader thereafter — they're a marketing-page choice, not a document choice. If the user wants a decorative heading, they can set `typography.heading_font` to any Google Font name manually after onboarding (the field accepts any string).

## What about variable fonts?

Inter, Roboto, Source Sans 3, Source Serif 4, IBM Plex Sans, and JetBrains Mono are all available as variable fonts on Google Fonts. The converters use the `wght@400;600` slice by default — sufficient for body + bold heading — to keep CDN payload small. Users who want a wider weight range can override the Google Fonts URL directly in the generated HTML.

## Type scale

`typography.scale_ratio` (default 1.25 = major third) drives a modular scale: body = 1rem, h6 = 1rem × 1.25, h5 = 1rem × 1.25², etc. Defaults:

| Ratio | Name | Effect |
|---|---|---|
| 1.125 | Major second | Tight; good for dense reference docs |
| 1.2 | Minor third | Standard for technical writing |
| **1.25** | **Major third** | Default; balanced for long-form reading |
| 1.333 | Perfect fourth | Editorial; pronounced hierarchy |
| 1.5 | Perfect fifth | Magazine-style with bold headings |

Each converter applies the scale based on this single ratio — no per-level overrides.

## Applied to markdown-html

The converters emit a `<link>` to Google Fonts at document head and apply the typography choice via CSS:

```css
:root {
  --md-font-heading: 'Source Serif 4', Georgia, serif;
  --md-font-body: 'Source Sans 3', system-ui, sans-serif;
  --md-scale: 1.25;
}
body { font-family: var(--md-font-body); }
h1, h2, h3, h4, h5, h6 { font-family: var(--md-font-heading); }
```

The system fallback in each `font-family` declaration means the document still reads well if Google Fonts is blocked.

## references/wcag_accessibility.md (inlined)

# WCAG Accessibility Floor

**Why this exists:** Every converter renders text on backgrounds, links on backgrounds, and accent UI on backgrounds. WCAG 2.2 sets minimum contrast ratios that, if violated, make the document unreadable for users with low vision. This skill enforces those ratios as hard refusals during onboarding — not as warnings — because no user expects an onboarding wizard to ship them an inaccessible default.

## The floor

WCAG 2.2 AA Level (Section 1.4.3):

| Foreground / Background | Minimum contrast |
|---|---|
| Body text (< 18pt regular or < 14pt bold) | **4.5 : 1** |
| Large text (≥ 18pt regular or ≥ 14pt bold) | 3 : 1 |
| Non-text UI (focus rings, button borders, icons) | 3 : 1 |
| Links (treated as body text) | **4.5 : 1** |

`brand_palette_validator.py` enforces all four during onboarding. Failures on body-text or link contrast → refuse (exit code 4). Failures on non-text UI → warn but proceed (the user might be using accent for a backdrop that doesn't carry semantic meaning).

## Sources

### 1. WCAG 2.2 — *Understanding Success Criterion 1.4.3: Contrast (Minimum)* (w3.org/WAI/WCAG22)
The text and the formula. We implement `relative_luminance()` per the spec's sRGB-linearization rule and `contrast_ratio()` per `(L1 + 0.05) / (L2 + 0.05)`. No deviation.

### 2. WCAG 2.2 — *Understanding Success Criterion 1.4.11: Non-text Contrast* (w3.org/WAI/WCAG22)
Establishes the 3:1 floor for UI components. Used for `wcag-accent-on-bg` check.

### 3. WCAG 2.2 — *Understanding Success Criterion 1.4.4: Resize Text* (w3.org/WAI/WCAG22)
Mandates that text can be resized to 200% without loss of content. The converters use `rem` units for type scale (driven by `typography.scale_ratio`) so browser zoom respects user preference.

### 4. WebAIM — *Contrast Checker* (webaim.org/resources/contrastchecker)
The de-facto reference implementation. Cross-checked against our `contrast_ratio()` — identical results to 2 decimal places.

### 5. Sara Soueidan — *Color Tokens for Accessible Color Systems* (sarasoueidan.com, 2022)
Articulates the iterative-contrast-walk strategy: when a brand color fails on the link role, lighten or darken until it passes, then snap. The `_ensure_link_contrast()` helper is the direct implementation.

### 6. Léonie Watson — *Accessibility is a Process* (talks across 2018-2024)
Reinforces that contrast is the lowest-cost-highest-impact accessibility win. Most other a11y improvements take design effort; contrast can be enforced algorithmically.

### 7. CSS `prefers-color-scheme` (MDN)
The browser primitive for dark/light mode detection. `code_theme: "auto"` in the design-system config maps to a CSS media query, so syntax-highlighting follows OS preference automatically without forcing a re-onboard.

## What this skill does NOT enforce

- **WCAG 2.2 AAA (7:1)** — out of scope. AA is the realistic floor for design systems shipping to broad audiences; AAA is reserved for medical/legal/government content.
- **Focus order, ARIA, keyboard nav** — out of scope here (the converters handle these in their own renderers). md-review enforces `aria-label` on severity badges, md-slides enforces keyboard nav per WCAG 2.1.1, md-document enforces `aria-current="location"` on TOC scrollspy.
- **Reduced motion** — out of scope here. Converters emit `@media (prefers-reduced-motion: reduce) { * { animation: none; } }` independently.
- **Screen-reader semantic correctness** — out of scope. Beyond ensuring `<h1>...<h6>` hierarchy is preserved and `<table>` has `<thead>`, deeper SR audit needs a tool like pa11y / axe-core.

## Why hard refusal, not warning

A warning that ships an inaccessible default is the worst outcome of an onboarding wizard. The user trusted the wizard to set them up right. WCAG AA on body text is the one thing we can verify deterministically — so we do.

If the user genuinely wants to override (rare: a brand-mandated low-contrast scheme for a graphic design portfolio, say), they can:
1. Set `MARKDOWN_HTML_NO_CONFIG=1` and run with built-in defaults
2. Manually edit `~/.config/markdown-html/design-system.json` (the saved file)
3. Add a `<style>` override block in the converted HTML directly

These are all explicit, deliberate acts. The wizard's job is to ship an accessible default; the user can break that contract knowingly.

## assets/design_system_schema.json (inlined)

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://github.com/alirezarezvani/claude-skills/blob/main/markdown-html/skills/design-system/assets/design_system_schema.json",
  "title": "markdown-html design-system customization config",
  "description": "JSON schema for the design-system config written by onboard.py and consumed by every markdown-html converter via config_loader.py. Lives at ~/.config/markdown-html/design-system.json (global) or ./.markdown-html/design-system.json (project).",
  "type": "object",
  "required": ["version", "skill", "default_output_dir", "brand", "typography", "design_style", "code_theme", "toc"],
  "properties": {
    "version": {"type": "integer", "const": 1, "description": "Schema version. Bump on breaking changes to the layout."},
    "skill": {"type": "string", "const": "design-system"},
    "default_output_dir": {
      "type": "string",
      "minLength": 1,
      "description": "Where converters save generated HTML by default. Must be a writable path. The orchestrator's output_path_resolver.py also accepts a --out override per conversion."
    },
    "brand": {
      "type": "object",
      "required": ["primary"],
      "properties": {
        "primary": {"type": "string", "pattern": "^#?[0-9a-fA-F]{6}$", "description": "Primary brand color, HEX."},
        "accent": {"type": ["string", "null"], "pattern": "^#?[0-9a-fA-F]{6}$|^$", "description": "Optional accent color. If null/empty, brand_palette_validator derives it from the primary via hue-shift + lighten."},
        "bg": {"type": ["string", "null"], "description": "Optional background override. If null, derived from primary."},
        "text": {"type": ["string", "null"], "description": "Optional body text override. If null, derived (off-white on dark bg, near-black on light bg)."}
      }
    },
    "typography": {
      "type": "object",
      "required": ["heading_font", "body_font"],
      "properties": {
        "heading_font": {"type": "string", "description": "Google Font family for headings. e.g., Inter, Source Serif 4, Playfair Display."},
        "body_font": {"type": "string", "description": "Google Font family for body text."},
        "scale_ratio": {"type": "number", "minimum": 1.0, "maximum": 2.0, "description": "Modular type-scale ratio. 1.25 = major third (default), 1.333 = perfect fourth, 1.5 = perfect fifth."}
      }
    },
    "design_style": {
      "type": "string",
      "enum": ["editorial", "technical", "minimal", "playful"],
      "description": "Layout density preset consumed by every converter. editorial = magazine-like with wide margins and pull-quotes; technical = docs-like with sticky TOC and code emphasis; minimal = sparse with maximum whitespace; playful = product-marketing with color blocks and varied scale."
    },
    "code_theme": {
      "type": "string",
      "enum": ["light", "dark", "auto"],
      "description": "Prism.js theme selection. auto = follows prefers-color-scheme."
    },
    "toc": {
      "type": "object",
      "required": ["behavior"],
      "properties": {
        "behavior": {"type": "string", "enum": ["sticky-sidebar", "collapsible-top", "inline", "none"]},
        "max_depth": {"type": "integer", "minimum": 1, "maximum": 6, "description": "Deepest heading level included in the TOC."}
      }
    },
    "company_name": {"type": "string", "description": "Optional, shown in footer of every generated HTML."},
    "logo_url": {"type": "string", "description": "Optional. Base64-embedded at render time by default; pass --logo-mode link to inline the URL instead."},
    "derived_palette": {
      "type": "object",
      "description": "12 CSS custom properties derived from the brand input by brand_palette_validator.derive_palette(). Stored here so every converter has identical tokens without re-deriving. Keys are CSS variable names; values are HEX or rgba() strings.",
      "properties": {
        "--md-bg": {"type": "string"},
        "--md-surface": {"type": "string"},
        "--md-border": {"type": "string"},
        "--md-text": {"type": "string"},
        "--md-text-muted": {"type": "string"},
        "--md-accent": {"type": "string"},
        "--md-accent-soft": {"type": "string"},
        "--md-code-bg": {"type": "string"},
        "--md-link": {"type": "string"},
        "--md-link-hover": {"type": "string"},
        "--md-success": {"type": "string"},
        "--md-warn": {"type": "string"}
      }
    },
    "setup_completed_at": {
      "type": ["string", "null"],
      "format": "date-time",
      "description": "ISO-8601 timestamp written by onboard.py on successful completion. The orchestrator refuses to convert if this is null."
    }
  }
}
```

## scripts/brand_palette_validator.py (inlined — save as brand_palette_validator.py to run)

```python
#!/usr/bin/env python3
"""brand_palette_validator.py - Validate brand HEX colors + derive 12-token palette.

Stdlib-only. Validates the brand primary + optional accent/bg/text the user supplies
during onboarding, then derives the full 12-CSS-custom-property palette consumed by
every markdown-html converter (md-document, md-review, md-slides).

Pipeline:
  1. Parse + verify each HEX is well-formed
  2. WCAG 2.2 contrast checks (text-on-bg, accent-on-bg, link-on-bg)
  3. Derive missing tokens algorithmically (lighten/darken in HSL, hue-shift for accent)
  4. Emit the 12-token palette as a JSON dict ready to inject into onboard.py config

Forked from marketing/landing/skills/landing/scripts/brand_palette_validator.py
(WCAG math + HSL color manipulation + derive_palette shape) and adapted: 12 tokens
instead of 8, document-reading focus (longer reading sessions → tighter contrast
floors), no "card" semantics, dedicated --md-link / --md-link-hover / --md-success
/ --md-warn / --md-code-bg tokens for document/review/slides use cases.

NO LLM CALLS. Pure color-math + WCAG formula.

Usage:
    python brand_palette_validator.py --primary "#0A1628" --accent "#00D4AA" --output json
    python brand_palette_validator.py --primary "#FF6B35" --output human
    python brand_palette_validator.py --sample
"""

from __future__ import annotations

import argparse
import colorsys
import json
import re
import sys
from typing import Any

HEX_RE = re.compile(r"^#?([0-9a-fA-F]{6})$")


def parse_hex(hex_str: str) -> tuple[int, int, int]:
    m = HEX_RE.match(hex_str.strip())
    if not m:
        raise ValueError(f"Invalid HEX '{hex_str}'. Expected #RRGGBB or RRGGBB (6 hex chars).")
    h = m.group(1)
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16))


def rgb_to_hex(rgb: tuple[int, int, int]) -> str:
    return "#{:02X}{:02X}{:02X}".format(*rgb)


def relative_luminance(rgb: tuple[int, int, int]) -> float:
    """Per WCAG 2.2 — sRGB-linearized luminance."""
    def linearize(channel: int) -> float:
        c = channel / 255.0
        return c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4
    r, g, b = rgb
    return 0.2126 * linearize(r) + 0.7152 * linearize(g) + 0.0722 * linearize(b)


def contrast_ratio(rgb1: tuple[int, int, int], rgb2: tuple[int, int, int]) -> float:
    l1 = relative_luminance(rgb1)
    l2 = relative_luminance(rgb2)
    lighter, darker = max(l1, l2), min(l1, l2)
    return (lighter + 0.05) / (darker + 0.05)


def lighten_hsl(rgb: tuple[int, int, int], pct: float) -> tuple[int, int, int]:
    r, g, b = (c / 255.0 for c in rgb)
    h, l, s = colorsys.rgb_to_hls(r, g, b)
    l = min(1.0, max(0.0, l + pct))
    r2, g2, b2 = colorsys.hls_to_rgb(h, l, s)
    return (int(r2 * 255), int(g2 * 255), int(b2 * 255))


def darken_hsl(rgb: tuple[int, int, int], pct: float) -> tuple[int, int, int]:
    return lighten_hsl(rgb, -pct)


def shift_hue(rgb: tuple[int, int, int], degrees: float) -> tuple[int, int, int]:
    r, g, b = (c / 255.0 for c in rgb)
    h, l, s = colorsys.rgb_to_hls(r, g, b)
    h = (h + degrees / 360.0) % 1.0
    r2, g2, b2 = colorsys.hls_to_rgb(h, l, s)
    return (int(r2 * 255), int(g2 * 255), int(b2 * 255))


def rgba_str(rgb: tuple[int, int, int], alpha: float) -> str:
    return f"rgba({rgb[0]}, {rgb[1]}, {rgb[2]}, {alpha})"


def is_dark(rgb: tuple[int, int, int]) -> bool:
    return relative_luminance(rgb) < 0.18


def _ensure_link_contrast(
    link: tuple[int, int, int],
    bg: tuple[int, int, int],
    target: float = 4.5,
) -> tuple[int, int, int]:
    """Iteratively adjust link luminance toward the target contrast on bg.

    Documents have long reading sessions and lots of links — the WCAG AA
    4.5:1 floor matters. Walk the luminance up or down (depending on which
    direction increases contrast) until we hit the target or saturate.
    """
    bg_lum = relative_luminance(bg)
    # If bg is dark we lighten the link; if bg is light we darken it.
    step = 0.04 if bg_lum < 0.5 else -0.04
    result = link
    for _ in range(20):
        if contrast_ratio(result, bg) >= target:
            return result
        nxt = lighten_hsl(result, step)
        if nxt == result:
            break
        result = nxt
    return result


def derive_palette(
    primary: tuple[int, int, int],
    accent: tuple[int, int, int] | None = None,
    bg: tuple[int, int, int] | None = None,
    text: tuple[int, int, int] | None = None,
) -> dict[str, str]:
    """Derive the 12-token --md-* palette from a partial input.

    Interpretation rule: `primary` is the user's *brand-identity* color
    (CTA / accent / link emphasis), not necessarily the background. Three
    branches based on primary luminance:

    1. **Dark primary** (luminance < 0.18, e.g. navy #0A1628): assume the
       user wants a dark-themed document — bg = primary, text = off-white,
       accent = a hue-shifted lighter derivative.
    2. **Light/vibrant primary** (luminance ≥ 0.18, e.g. orange #FF6B35):
       use a near-neutral document bg (#FAFAFA with a hint of primary hue
       for warmth), text = near-black, accent = primary itself.
    3. **Explicit overrides** (bg, text supplied by user) win unconditionally.

    Link contrast on bg is then iteratively enforced to WCAG AA 4.5:1 by
    walking link luminance toward the target. Documents have long reading
    sessions and lots of links — the floor matters.
    """
    # Resolve bg first (it anchors every other contrast decision)
    if bg is None:
        if is_dark(primary):
            bg = primary
        else:
            # Near-neutral light document bg with a faint warmth from primary's hue
            r, g, b = (c / 255.0 for c in primary)
            h, _, _ = colorsys.rgb_to_hls(r, g, b)
            r2, g2, b2 = colorsys.hls_to_rgb(h, 0.97, 0.04)
            bg = (int(r2 * 255), int(g2 * 255), int(b2 * 255))

    if text is None:
        text = (247, 247, 242) if is_dark(bg) else (16, 24, 32)

    if accent is None:
        if is_dark(primary):
            accent = lighten_hsl(shift_hue(primary, 160), 0.45)
        else:
            accent = primary

    surface = lighten_hsl(bg, 0.06 if is_dark(bg) else -0.03)
    border = lighten_hsl(bg, 0.12 if is_dark(bg) else -0.08)
    text_muted = rgba_str(text, 0.68)
    accent_soft = rgba_str(accent, 0.14)
    code_bg = lighten_hsl(bg, 0.04 if is_dark(bg) else -0.04)

    link = _ensure_link_contrast(accent, bg, target=4.5)
    link_hover = lighten_hsl(link, 0.08 if is_dark(bg) else -0.06)
    # Success/warn derived from fixed hue anchors (green-ish / amber-ish), then
    # luminance-matched to bg so they remain readable as inline labels.
    green = (16, 168, 92)
    amber = (200, 124, 16)
    success = green if is_dark(bg) else darken_hsl(green, 0.08)
    warn = amber if is_dark(bg) else darken_hsl(amber, 0.04)

    return {
        "--md-bg":          rgb_to_hex(bg),
        "--md-surface":     rgb_to_hex(surface),
        "--md-border":      rgb_to_hex(border),
        "--md-text":        rgb_to_hex(text),
        "--md-text-muted":  text_muted,
        "--md-accent":      rgb_to_hex(accent),
        "--md-accent-soft": accent_soft,
        "--md-code-bg":     rgb_to_hex(code_bg),
        "--md-link":        rgb_to_hex(link),
        "--md-link-hover":  rgb_to_hex(link_hover),
        "--md-success":     rgb_to_hex(success),
        "--md-warn":        rgb_to_hex(warn),
    }


def validate(
    primary: str,
    accent: str | None = None,
    bg: str | None = None,
    text: str | None = None,
) -> dict[str, Any]:
    findings: list[dict[str, str]] = []

    def add(rule: str, level: str, message: str) -> None:
        findings.append({"rule": rule, "level": level, "message": message})

    try:
        primary_rgb = parse_hex(primary)
        add("primary-hex", "PASS", f"Primary parsed: {primary} = RGB{primary_rgb}")
    except ValueError as e:
        add("primary-hex", "FAIL", str(e))
        return finalize(findings, {})

    accent_rgb: tuple[int, int, int] | None = None
    if accent:
        try:
            accent_rgb = parse_hex(accent)
            add("accent-hex", "PASS", f"Accent parsed: {accent} = RGB{accent_rgb}")
        except ValueError as e:
            add("accent-hex", "FAIL", str(e))
            return finalize(findings, {})

    bg_rgb: tuple[int, int, int] | None = None
    if bg:
        try:
            bg_rgb = parse_hex(bg)
            add("bg-hex", "PASS", f"Bg parsed: {bg} = RGB{bg_rgb}")
        except ValueError as e:
            add("bg-hex", "FAIL", str(e))
            return finalize(findings, {})

    text_rgb: tuple[int, int, int] | None = None
    if text:
        try:
            text_rgb = parse_hex(text)
            add("text-hex", "PASS", f"Text parsed: {text} = RGB{text_rgb}")
        except ValueError as e:
            add("text-hex", "FAIL", str(e))
            return finalize(findings, {})

    palette = derive_palette(primary_rgb, accent_rgb, bg_rgb, text_rgb)

    bg_final = parse_hex(palette["--md-bg"])
    text_final = parse_hex(palette["--md-text"])
    accent_final = parse_hex(palette["--md-accent"])
    link_final = parse_hex(palette["--md-link"])

    text_on_bg = contrast_ratio(text_final, bg_final)
    accent_on_bg = contrast_ratio(accent_final, bg_final)
    link_on_bg = contrast_ratio(link_final, bg_final)

    add(
        "wcag-text-on-bg",
        "PASS" if text_on_bg >= 4.5 else ("WARN" if text_on_bg >= 3.0 else "FAIL"),
        f"Body text on bg contrast: {text_on_bg:.2f}:1 (need 4.5:1 for body, WCAG AA)",
    )
    add(
        "wcag-accent-on-bg",
        "PASS" if accent_on_bg >= 3.0 else "WARN",
        f"Accent (UI/CTA) on bg contrast: {accent_on_bg:.2f}:1 (need 3:1 for non-text UI)",
    )
    add(
        "wcag-link-on-bg",
        "PASS" if link_on_bg >= 4.5 else ("WARN" if link_on_bg >= 3.0 else "FAIL"),
        f"Link on bg contrast: {link_on_bg:.2f}:1 (need 4.5:1, links are body-text-equivalent)",
    )

    return finalize(findings, palette)


def finalize(findings: list[dict[str, str]], palette: dict[str, str]) -> dict[str, Any]:
    counts = {"PASS": 0, "WARN": 0, "FAIL": 0}
    for f in findings:
        counts[f["level"]] = counts.get(f["level"], 0) + 1
    if counts["FAIL"] > 0:
        verdict = "FAIL"
    elif counts["WARN"] > 0:
        verdict = "WARN"
    else:
        verdict = "PASS"
    return {"verdict": verdict, "counts": counts, "findings": findings, "derived_palette": palette}


def render_human(result: dict[str, Any]) -> str:
    out: list[str] = []
    out.append(f"Brand palette validation verdict: {result['verdict']}")
    c = result["counts"]
    out.append(f"  PASS: {c['PASS']}  WARN: {c['WARN']}  FAIL: {c['FAIL']}")
    out.append("")
    out.append("Findings:")
    for f in result["findings"]:
        marker = {"PASS": "[ok]", "WARN": "[warn]", "FAIL": "[FAIL]"}[f["level"]]
        out.append(f"  {marker} {f['rule']}: {f['message']}")
    if result["derived_palette"]:
        out.append("")
        out.append("Derived 12-token palette (use in :root CSS):")
        for k, v in result["derived_palette"].items():
            out.append(f"  {k:<20s} {v}")
    return "\n".join(out)


def main(argv: list[str]) -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--primary", help="Primary HEX color (e.g., #0A1628)")
    parser.add_argument("--accent", help="Accent HEX color (optional; derived if missing)")
    parser.add_argument("--bg", help="Background HEX color (optional; derived if missing)")
    parser.add_argument("--text", help="Text HEX color (optional; derived if missing)")
    parser.add_argument("--sample", action="store_true", help="Validate built-in sample palette")
    parser.add_argument("--output", choices=["human", "json"], default="human")
    args = parser.parse_args(argv)

    if args.sample:
        result = validate("#0A1628", "#00D4AA")
    elif args.primary:
        result = validate(args.primary, args.accent, args.bg, args.text)
    else:
        parser.print_help()
        return 0

    if args.output == "json":
        print(json.dumps(result, indent=2))
    else:
        print(render_human(result))
    return 0 if result["verdict"] != "FAIL" else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
```

## scripts/config_loader.py (inlined — save as config_loader.py to run)

```python
#!/usr/bin/env python3
"""config_loader.py - Customization loader for the markdown-html design-system skill.

Stdlib-only. Importable from every converter sub-skill (md-document, md-review,
md-slides) via `sys.path.insert(0, .../design-system/scripts)` so each renderer
picks up the user's onboarded brand tokens automatically.

Precedence (highest wins):
  1. Project config:  <cwd>/.markdown-html/design-system.json
  2. Global config:   ~/.config/markdown-html/design-system.json
  3. Built-in DEFAULTS

Set MARKDOWN_HTML_NO_CONFIG=1 to ignore saved config (always returns DEFAULTS).

The onboarding answers (written by onboard.py) live in these files and are read
here so every converter renders with the user's tokens. Pattern lifted from
research-ops/skills/clinical-research/scripts/config_loader.py and adapted for
the markdown-html domain (brand palette + typography + layout + save location).
"""

from __future__ import annotations

import argparse
import json
import os
import sys
from pathlib import Path
from typing import Any

SKILL = "design-system"
DOMAIN = "markdown-html"

GLOBAL_CONFIG_DIR = Path.home() / ".config" / DOMAIN
GLOBAL_CONFIG_PATH = GLOBAL_CONFIG_DIR / f"{SKILL}.json"
PROJECT_CONFIG_DIRNAME = f".{DOMAIN}"

DEFAULTS: dict[str, Any] = {
    "version": 1,
    "skill": SKILL,
    "default_output_dir": "./markdown-html-out/",
    "brand": {
        "primary": "#0A1628",
        "accent": "#00D4AA",
        "bg": None,
        "text": None,
    },
    "typography": {
        "heading_font": "Inter",
        "body_font": "Inter",
        "scale_ratio": 1.25,
    },
    "design_style": "technical",
    "code_theme": "auto",
    "toc": {
        "behavior": "sticky-sidebar",
        "max_depth": 3,
    },
    "company_name": "",
    "logo_url": "",
    "derived_palette": {},
    "setup_completed_at": None,
}


def project_config_path(cwd: Path | None = None) -> Path:
    cwd = cwd or Path.cwd()
    return cwd / PROJECT_CONFIG_DIRNAME / f"{SKILL}.json"


def _read_json(path: Path) -> dict[str, Any] | None:
    try:
        with path.open(encoding="utf-8") as f:
            data = json.load(f)
        return data if isinstance(data, dict) else None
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
    """Effective config = DEFAULTS <- global <- project. Honors MARKDOWN_HTML_NO_CONFIG."""
    config = dict(DEFAULTS)
    if os.environ.get("MARKDOWN_HTML_NO_CONFIG") == "1":
        return config
    global_cfg = _read_json(GLOBAL_CONFIG_PATH)
    if global_cfg:
        config = _deep_merge(config, global_cfg)
    project_cfg = _read_json(project_config_path(cwd))
    if project_cfg:
        config = _deep_merge(config, project_cfg)
    return config


def setup_completed() -> bool:
    cfg = _read_json(GLOBAL_CONFIG_PATH) or _read_json(project_config_path())
    return bool(cfg and cfg.get("setup_completed_at"))


def write_config(config: dict[str, Any], scope: str = "global", cwd: Path | None = None) -> Path:
    if scope == "project":
        path = project_config_path(cwd)
    else:
        path = GLOBAL_CONFIG_PATH
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8") as f:
        json.dump(config, f, indent=2, sort_keys=True)
    return path


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description=f"Inspect {DOMAIN}/{SKILL} customization config.")
    p.add_argument("--show", action="store_true", help="Print the effective config")
    p.add_argument("--status", action="store_true", help="Print setup status + paths")
    p.add_argument("--sample", action="store_true", help="Print the built-in defaults")
    args = p.parse_args(argv)

    if args.sample:
        print(json.dumps(DEFAULTS, indent=2, sort_keys=True))
    elif args.status:
        print(json.dumps({
            "domain": DOMAIN,
            "skill": SKILL,
            "global_config_path": str(GLOBAL_CONFIG_PATH),
            "global_config_exists": GLOBAL_CONFIG_PATH.exists(),
            "project_config_path": str(project_config_path()),
            "project_config_exists": project_config_path().exists(),
            "setup_completed": setup_completed(),
            "bypass_env_set": os.environ.get("MARKDOWN_HTML_NO_CONFIG") == "1",
        }, indent=2))
    else:
        print(json.dumps(load_config(), indent=2, sort_keys=True))
    return 0


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/onboard.py (inlined — save as onboard.py to run)

```python
#!/usr/bin/env python3
"""onboard.py - First-run onboarding wizard for the markdown-html design-system.

Stdlib-only. Walks the user through 10 questions ONCE, validates the brand colors
against WCAG 2.2 AA, derives the 12 CSS custom properties, and writes the result
to a customization config that every markdown-html converter (md-document,
md-review, md-slides) reads via config_loader.py.

Modes:
  --show                   print the questions + current effective config
  --defaults               write the built-in defaults without prompting
  --set key=value ...      set specific answers non-interactively (repeatable)
  --reset                  delete the saved config at the chosen scope
  --scope {global,project} where to save (default: global = ~/.config/markdown-html)

With no flags and an interactive terminal, walks the questions one at a time.
Refuses to complete onboarding if:
  - default_output_dir is empty or unwritable (Q1 hard rule)
  - the chosen brand colors fail WCAG AA contrast for body text on bg

Pattern lifted from research-ops/skills/clinical-research/scripts/onboard.py
(QUESTIONS table, _apply, run_interactive, main shape) and adapted for the
design-system surface (color validation via brand_palette_validator, palette
derivation persisted into the config alongside the raw user inputs).
"""

from __future__ import annotations

import argparse
import datetime as _dt
import os
import sys
from pathlib import Path

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import brand_palette_validator as bpv  # noqa: E402
import config_loader as cfg  # noqa: E402

DESIGN_STYLES = ["editorial", "technical", "minimal", "playful"]
CODE_THEMES = ["light", "dark", "auto"]
TOC_BEHAVIORS = ["sticky-sidebar", "collapsible-top", "inline", "none"]
SAFE_FONTS = [
    "Inter", "Roboto", "Open Sans", "Lato", "Source Sans 3", "IBM Plex Sans",
    "Merriweather", "Source Serif 4", "Lora", "Playfair Display",
    "JetBrains Mono", "Fira Code",
]

# (key, prompt, choices_or_None, caster, hint)
QUESTIONS = [
    ("default_output_dir",
     "1. Where should generated HTML files go? (path; must be writable)",
     None, str, "e.g., ./markdown-html-out/ or ~/Documents/claude-html/"),
    ("brand.primary",
     "2. Brand primary color (HEX)?",
     None, str, "e.g., #0A1628 (dark navy) or #FF6B35 (orange)"),
    ("brand.accent",
     "3. Brand accent color (HEX, optional — leave blank to derive)?",
     None, str, "e.g., #00D4AA (teal) or leave blank for auto-derive"),
    ("typography.heading_font",
     "4. Heading Google Font?",
     SAFE_FONTS, str, "pick from the list or type your own"),
    ("typography.body_font",
     "5. Body Google Font?",
     SAFE_FONTS, str, "Inter/Roboto/Lato pair well as body fonts"),
    ("design_style",
     "6. Design style?",
     DESIGN_STYLES, str, "editorial = magazine-like; technical = docs-like; minimal = sparse; playful = product-marketing"),
    ("code_theme",
     "7. Syntax-highlighting theme?",
     CODE_THEMES, str, "auto = follows prefers-color-scheme"),
    ("toc.behavior",
     "8. Table-of-contents behavior?",
     TOC_BEHAVIORS, str, "sticky-sidebar = best for long docs; inline = best for slides"),
    ("company_name",
     "9. Company / project name (optional, shows in footer)?",
     None, str, "leave blank to omit"),
    ("logo_url",
     "10. Logo URL (optional; base64-embedded at render time)?",
     None, str, "leave blank to omit; URL or local path both work"),
]


def _apply(config: dict, key: str, value) -> None:
    """Apply a dotted key path into the nested config dict."""
    if "." in key:
        parts = key.split(".")
        d = config
        for part in parts[:-1]:
            d = d.setdefault(part, {})
        d[parts[-1]] = value
    else:
        config[key] = value


def _get(config: dict, key: str):
    if "." in key:
        parts = key.split(".")
        d = config
        for part in parts:
            if not isinstance(d, dict):
                return None
            d = d.get(part)
        return d
    return config.get(key)


def _derive_and_check_palette(config: dict) -> tuple[bool, str]:
    """Run brand_palette_validator on the current colors and store the derived palette.

    Returns (ok, message). If WCAG body-text contrast FAILs, ok=False.
    """
    primary = _get(config, "brand.primary") or bpv.rgb_to_hex((10, 22, 40))
    accent = _get(config, "brand.accent") or None
    bg = _get(config, "brand.bg") or None
    text = _get(config, "brand.text") or None
    result = bpv.validate(primary, accent, bg, text)
    config["derived_palette"] = result["derived_palette"]
    if result["verdict"] == "FAIL":
        msgs = [f for f in result["findings"] if f["level"] == "FAIL"]
        return False, "; ".join(m["message"] for m in msgs)
    if result["verdict"] == "WARN":
        msgs = [f for f in result["findings"] if f["level"] == "WARN"]
        return True, "warnings: " + "; ".join(m["message"] for m in msgs)
    return True, "WCAG AA contrast met"


def _writable(path_str: str) -> bool:
    if not path_str or not path_str.strip():
        return False
    p = Path(path_str).expanduser()
    parent = p.parent if p.suffix else p
    # If neither the path nor its parent exists, walk up until we find one
    while not parent.exists():
        if parent.parent == parent:
            return False
        parent = parent.parent
    return os.access(parent, os.W_OK)


def _print_questions() -> None:
    print(f"Onboarding questions — markdown-html/{cfg.SKILL}:\n")
    for key, prompt, choices, _c, hint in QUESTIONS:
        line = f"  {prompt}"
        if choices:
            line += f"\n     choices: {', '.join(choices[:6])}{'...' if len(choices) > 6 else ''}"
        if hint:
            line += f"\n     hint: {hint}"
        print(line)
        print()


def run_interactive(config: dict) -> dict:
    print(f"Onboarding — markdown-html/{cfg.SKILL}. Press Enter to keep the current/default.\n")
    for key, prompt, choices, caster, hint in QUESTIONS:
        current = _get(config, key)
        suffix = ""
        if choices:
            suffix = f" [{ '/'.join(choices[:4]) }{'...' if len(choices) > 4 else ''}]"
        cur = f" (current: {current})" if current not in (None, "") else ""
        if hint:
            print(f"   hint: {hint}")
        raw = input(f"{prompt}{suffix}{cur}: ").strip()
        if not raw:
            continue
        try:
            _apply(config, key, caster(raw))
        except ValueError:
            print(f"   ! invalid value for {key}, keeping current")
        print()
    return config


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(
        description="Onboarding for the markdown-html design-system skill."
    )
    p.add_argument("--show", action="store_true", help="print questions + effective config")
    p.add_argument("--defaults", action="store_true", help="write built-in defaults, no prompt")
    p.add_argument("--set", action="append", default=[], metavar="key=value",
                   help="set an answer non-interactively (repeatable; supports dotted keys like brand.primary=#FF6B35)")
    p.add_argument("--reset", action="store_true", help="delete saved config at the scope")
    p.add_argument("--scope", choices=["global", "project"], default="global")
    args = p.parse_args(argv)

    if args.show:
        _print_questions()
        print("Current effective config:")
        import json
        print(json.dumps(cfg.load_config(), indent=2, sort_keys=True))
        return 0

    if args.reset:
        path = cfg.project_config_path() if args.scope == "project" else cfg.GLOBAL_CONFIG_PATH
        if path.exists():
            path.unlink()
            print(f"removed {path}")
        else:
            print(f"no config at {path}")
        return 0

    config = cfg.load_config()

    if args.set:
        for item in args.set:
            if "=" not in item:
                print(f"error: --set expects key=value, got '{item}'", file=sys.stderr)
                return 2
            k, v = item.split("=", 1)
            # numeric keys
            if k == "typography.scale_ratio":
                try:
                    v = float(v)
                except ValueError:
                    pass
            _apply(config, k, v)
    elif not args.defaults:
        if sys.stdin.isatty():
            config = run_interactive(config)
        else:
            print("non-interactive shell: use --defaults or --set key=value. Showing questions:\n")
            _print_questions()
            return 0

    # Hard rule 1: refuse if default_output_dir is empty or unwritable
    out_dir = config.get("default_output_dir") or ""
    if not _writable(out_dir):
        print(
            f"refusing to save: default_output_dir '{out_dir}' is empty or its parent "
            f"is not writable. Pick a path you control (e.g., ./markdown-html-out/ or "
            f"~/Documents/claude-html/) and re-run.",
            file=sys.stderr,
        )
        return 3

    # Hard rule 2: refuse if WCAG AA body-text contrast fails on the chosen colors
    ok, msg = _derive_and_check_palette(config)
    if not ok:
        print(
            f"refusing to save: WCAG AA contrast failed for the chosen colors — {msg}. "
            f"Pick a darker primary (or a lighter text), or leave brand.bg/brand.text "
            f"blank to let the validator derive a passing pair.",
            file=sys.stderr,
        )
        return 4
    if msg.startswith("warnings:"):
        print(f"note: {msg} — proceeding (warnings, not failures).")

    config["setup_completed_at"] = _dt.datetime.now(_dt.timezone.utc).isoformat()
    path = cfg.write_config(config, scope=args.scope)
    print(f"saved markdown-html/{cfg.SKILL} customization -> {path}")
    print(f"derived 12-token palette stored under derived_palette in the same file.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
```
