---
name: design-qa
description: Use when a UI screen, page or component is about to be called done, handed off or shipped, or when generated UI looks generic or half-finished. Gates the rendered result, not the design file - finds controls that do nothing, placeholder copy, removed focus rings, missing loading/empty/error states, low contrast, small targets, hidden focus and broken reflow measured in the real browser, and flags template defaults without blocking on taste.
argument-hint: "[UI source path | state matrix CSV | rendered snapshot JSON | URL to capture]"
license: MIT
metadata:
  version: 1.0.0
  build_pattern: "Three deterministic stdlib scripts (source finish lint, interaction-state matrix, rendered snapshot audit) with blocking exit codes, plus a read-only browser collector and an optional Playwright keyboard pass; WCAG 2.2 AA thresholds for contrast, focus, reflow, names and target size; template traits from Anthropic's frontend-design skill as warnings only"
  distinct_from: "accessibility-audit (browser accessibility audit: keyboard, focus, names and roles, contrast, headings); ui-design-system (generates tokens and components); ux-researcher-designer (research); epic-design (makes the design, this checks the build)"
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined further down as a section with the same name — read that section when the text says to read the file. Nothing was removed; only the file references were rewritten to point at the sections. To run a command that names an inlined file, save that section to the same relative path first.

Inlined files:
- `references/generic_ui_defaults.md`
- `references/interaction_states.md`
- `references/rendered_checks_wcag22.md`
- `assets/capture_snapshot.mjs`
- `assets/collect_snapshot.js`
- `assets/finish_signoff.md`
- `assets/snapshot.example.json`
- `assets/states.example.csv`
- `assets/waivers.example.csv`
- `scripts/finish_lint.py`
- `scripts/rendered_audit.py`
- `scripts/state_matrix_checker.py`

Save the scripts together in one folder before running them.

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.
- None.



References to other skills (paths starting with `../` or naming another skill) are left as written; they resolve to that skill's own staged file in the catalog.


# Design QA

> **Portability:** 3 stdlib Python scripts, no network. The browser collector is
> plain JavaScript; the keyboard pass needs Playwright in your own project.
> **This checks the build, not the taste.** Objective defects block; template
> defaults only warn, because the brief may ask for them.

Screens get reviewed in a static, populated, happy-path frame and ship with a
button wired to `() => {}`, an empty state that says "Lorem ipsum", and a focus
ring someone removed. Each script catches one class of these before a user does.

## Workflow

```bash
# 1 - Source: is anything unfinished in the code?
python3 the `scripts/finish_lint.py` section below src/ --output json > lint.json
# 2 - States: does every surface have loading, empty, error, busy, focus...?
python3 the `scripts/state_matrix_checker.py` section below --matrix states.csv --evidence-root .
# 3 - Rendered: what did the browser actually show? (capture 320 px and desktop)
node the `assets/capture_snapshot.mjs` section below http://localhost:3000/invoices --width 320 --out s320.json
python3 the `scripts/rendered_audit.py` section below --snapshot s320.json --waivers waivers.csv
```

**Step 1** blocks on inert handlers, dead links, placeholder copy and focus
outlines removed without a replacement. It warns on sample data, token drift and
each template trait it finds, and rates generic risk LOW, MEDIUM or HIGH.

**Step 2** derives required states from each surface's kind (`data_view`,
`form`, `action`, `control`, `media`, `page`). An unlisted state counts as
missing, and DONE without evidence is reported. Start from the `assets/states.example.csv` section below.

**Step 3** reads a snapshot of the rendered page and blocks on WCAG 2.2 AA
failures: text contrast, no focus indicator, focus obscured, reflow at 320 px,
empty accessible names and targets under 24×24 px without the spacing exception.
Contrast is composited through translucent layers and `opacity`, so a token that
passes on white but fails inside a tinted card is caught. Repeated rows are grouped.
No Playwright? Paste the `assets/collect_snapshot.js` section below into the DevTools console and
run `copy(JSON.stringify(designQaSnapshot()))`. Focus results are then
unverified rather than passed.

Capture one snapshot per key state (empty, error, long content), not just the
populated page. Fill the `assets/finish_signoff.md` section below from the three runs.

## Hard rules

- **Unlisted is missing.** A state nobody wrote down was not built.
- **Measure the render, not the CSS.** Contrast on a real background beats a declared colour pair.
- **Never block on taste.** Template traits warn. Record in the sign-off whether the brief asks for the look.
- **A waiver names the WCAG exception or a ticket.** The scripts reject a waiver or NA with no reason.
- **Unverified is not pass.** Text on a gradient or focus from script focus is checked by hand or with the keyboard pass.
- **Not an accessibility conformance claim.** The checks cover what can be measured. A screen-reader pass and `accessibility-audit` cover the rest.

## Scripts

| Script | Role | Exit codes |
|---|---|---|
| the `scripts/finish_lint.py` section below | Inert controls, dead links, placeholder copy, removed focus, template traits, token drift | 0 clean · 2 findings · 3 bad input · 4 blocked |
| the `scripts/state_matrix_checker.py` section below | Required states per surface kind, evidence and NA reasons | 0 complete · 2 · 3 · 4 blocked |
| the `scripts/rendered_audit.py` section below | Contrast, focus, target size, names, clipping, reflow from a snapshot | 0 clean · 2 · 3 · 4 blocked |

All support `--help`, `--sample` and `--output json`.

## References and assets

- the `references/rendered_checks_wcag22.md` section below: each rendered check, its WCAG 2.2 criterion and exceptions (7 sources)
- the `references/interaction_states.md` section below: required states per kind and what done looks like (7 sources)
- the `references/generic_ui_defaults.md` section below: unfinished-work patterns and the template traits (6 sources)
- the `assets/collect_snapshot.js` section below, the `assets/capture_snapshot.mjs` section below: snapshot capture
- the `assets/states.example.csv` section below, the `assets/snapshot.example.json` section below, the `assets/waivers.example.csv` section below: input formats
- the `assets/finish_signoff.md` section below: sign-off before a screen is called done

## references/generic_ui_defaults.md (inlined)

# Unfinished work and template defaults

`finish_lint.py` separates two kinds of findings, and the separation is the
point of the design:

- **Unfinished work blocks.** A handler that does nothing, a link to `#`,
  "Lorem ipsum" on screen, or a removed focus ring is a defect, whatever the
  brief says.
- **Template defaults only warn.** A purple gradient or a row of identical
  cards is a choice. It is wrong only when nobody made it. The brief may ask
  for exactly that look, and then it is right.

Confidence markers: 🟢 a standard or the source's own words · 🟡 widely
documented practice · 🔴 opinion, labelled as such.

## Unfinished work (blocking)

| Code | Pattern | Why it ships |
|---|---|---|
| `INERT_HANDLER` | `onClick={() => {}}`, `onClick={undefined}`, a handler that only logs or alerts, `@click=""`, `TODO` inside the handler | Scaffolding that a generated or hurried screen leaves behind. It looks finished in every screenshot. |
| `DEAD_LINK` | `<a href="#">`, `href=""`, `href="javascript:…"` with no handler | The same thing for links. If it performs an action it should be a `<button>`. |
| `PLACEHOLDER_COPY` | lorem ipsum, TODO, TBD, `[Insert …]`, "your text here", `$XX`, "Coming soon" | Copy is written last and often not at all. Empty and error states are where it usually survives. |
| `FOCUS_REMOVED` | `outline: none` or `outline-none` with no `:focus-visible`, ring or box-shadow replacement | Removing the default ring "because it looks ugly" is the commonest way to fail WCAG 2.4.7. 🟢 |
| `BUTTON_NO_ACTION` (HIGH) | `<button>` with no handler, no submit/reset type and no enclosing form | Often wired elsewhere (a ref, a parent handler), so it is HIGH, not BLOCKER. Suppress it with a reason when it is. |

Suppress one line when it is intentional:
`{/* design-qa: allow PLACEHOLDER_COPY (legal copy pending, ticket LEG-12) */}`.
Use a reason a reviewer can check. A suppression without one is a defect deferred.

## Template defaults (warn only)

Anthropic's `frontend-design` skill lists the traits that AI-generated design
clusters around today. The list is useful because it names concrete
defaults, not because those defaults are bad. 🟢 (the source's own list)

1. A warm cream background with a high-contrast serif and a terracotta accent.
2. A near-black background with a single acid-green or vermilion accent.
3. A broadsheet layout with hairline rules and zero border radius.
4. **The SaaS card kit**: content chopped into identical rounded cards, one radius
   everywhere, the same soft grey shadow (`rgba(0,0,0,.1)`), and gradient
   washes as decoration.
5. **Template chrome**: a tracked-out ALL-CAPS eyebrow above every heading,
   meta strings joined with middle dots, "WORD — fragment" labels, `#111` for
   black, a monospace face for small labels, and `→` appended to links and buttons.

The same source also names the motion and layout defaults: a fade-and-slide-up
on every section and a hover transition on every card "read as AI-generated";
numbered `01 / 02 / 03` markers are right only for real sequences; and "a big
number with a small label, supporting stats, and a gradient accent is the
default" hero. 🟢

What the linter detects mechanically (each trait is one `TEMPLATE_DEFAULT`
warning, so the count means something):

| Trait key | Detected from |
|---|---|
| `gradient_wash` | Tailwind `from-/via-/to-` in the purple, violet, indigo, fuchsia and pink families; CSS gradients with those colours |
| `card_kit` | `rounded-xl/2xl/3xl` with `shadow-md/lg/xl`; `box-shadow … rgba(0,0,0,.1)` |
| `eyebrow_caps` | `uppercase` with `tracking-wide/wider/widest`, or `text-transform: uppercase` with `letter-spacing` |
| `arrow_suffix` | `→` before a closing tag |
| `middot_meta` | two or more ` · ` separators in one text run |
| `numbered_markers` | `01`, `02`, `03` as standalone text |
| `entrance_motion` | `fade-in-up`, `data-aos="fade-up"`, Framer `initial={{ opacity: 0, y: … }}` |
| `hover_lift` | `hover:-translate-y-*`, `hover:scale-102…105` |
| `hero_cliche` | "unlock the power", "supercharge", "revolutionise", "seamless", "elevate your", "next-gen", "all-in-one", "effortless" |

`generic_risk` is LOW (0–1 traits), MEDIUM (2–3) or HIGH (4 or more). 🔴 The
thresholds are a convention for this skill, not research. They tell you when
to stop and ask whether anyone chose this look, nothing more.

**What to do with a HIGH:** compare it with the brief. If the brief asks for the
look, record that in the sign-off and move on. If it does not, pick one
trait and replace it with a choice specific to the subject, such as the
product's own data, its users' vocabulary or a real photograph. Changing one
deliberate thing beats sanding down nine. 🔴

## Token drift (warn)

Many distinct raw hex values in component files (outside files named
`tokens`, `theme`, `colors` or `tailwind.config`) mean the screen has drifted
from the design system. The default limit is 12, which is roughly a neutral
ramp plus brand and semantic colours. Raise it with `--max-raw-colors` for
illustration-heavy pages. 🔴 Refactoring UI makes the underlying point: define
the palette first, including about 8–10 shades per colour, and pick from it
rather than inventing values per screen. 🟡

## Sources

1. Anthropic, `frontend-design` skill, `SKILL.md` (anthropics/skills, main branch, read 2026-10-30): the five trait clusters, the motion and hero defaults, and the error and empty-state guidance quoted above. https://github.com/anthropics/skills/tree/main/skills/frontend-design
2. W3C, *WCAG 2.2*, SC 2.4.7 Focus Visible, and *Understanding 2.4.7* failure F78 (styling that removes or obscures the focus indicator). https://www.w3.org/WAI/WCAG22/Understanding/focus-visible.html
3. Wathan, A. & Schoger, S. (2018). *Refactoring UI*: "Define your shades up front", limited palettes and system-first spacing. https://www.refactoringui.com/
4. Nielsen Norman Group, *Aesthetic-Usability Effect* (Moran, 2017): why a polished but generic screen gets an easy pass in review. https://www.nngroup.com/articles/aesthetic-usability-effect/
5. MDN Web Docs, `:focus-visible`: the replacement pattern for removed outlines. https://developer.mozilla.org/en-US/docs/Web/CSS/:focus-visible
6. GitHub issue #962 in this repository: the community request for a rendered-UI finish gate (generic AI UI, missing states, inert controls), which this skill answers. https://github.com/alirezarezvani/claude-skills/issues/962

## references/interaction_states.md (inlined)

# Interaction states: what each surface owes the user

`state_matrix_checker.py` derives the required states from what a surface *is*.
This file explains each requirement, why the blocking ones block, and what
"done" looks like for each.

Confidence markers: 🟢 standard or primary design-system documentation ·
🟡 well-replicated research or guidance · 🔴 practitioner convention.

## Why states, not screens

Design review shows the populated, happy-path frame. Users meet the others:
the first visit (empty), the slow network (loading), the failed request
(error), the 400-character company name (long content). Nielsen's first
heuristic, *visibility of system status*, and his ninth, *help users recognise,
diagnose and recover from errors*, are about exactly these frames. 🟡

A state is **done** when it is designed, built and evidenced: a screenshot,
a Storybook story or a test that renders it. "We'll handle it" is MISSING.

## Required states by kind

| Kind | States (blocking in bold) | Why the bold ones block |
|---|---|---|
| `data_view` | **loading**, **empty**, **error**, populated, long_content | Data arrives late, arrives empty, and fails. Each happens in production on day one. |
| `form` | default, **focus_visible**, **validation_error**, **submitting**, success, **server_error** | Without submitting, users double-submit; without server_error, a failed save loses the input. |
| `action` | default, hover, **focus_visible**, disabled, **busy**, **failure** | Async actions fail. Silence after a click is read as "broken". |
| `control` | default, hover, **focus_visible**, active, disabled | Keyboard users need to see where they are (WCAG 2.4.7). 🟢 |
| `media` | loading, **error**, populated | A broken image icon is the most visible unfinished state there is. |
| `page` | **narrow_320**, wide_1440, long_content | Reflow at 320 CSS px is WCAG 1.4.10 AA. 🟢 |

Add product-specific states with `--require kind:state`, for example
`--require data_view:offline` for a field app or `--require page:dark` when
dark mode ships.

## What good looks like

- **Loading.** Show the layout that will appear, with skeletons sized like the
  content, once the wait passes about one second. Under about 0.1 s, show
  nothing. Past about 10 s, show progress and let the user do something else.
  These are Nielsen's response-time limits (1993), which are still the cited baseline. 🟡
- **Empty.** Say why the area is empty and give the next action ("No invoices
  yet. Create your first invoice"). Separate *first use*, *no results for this
  filter* and *cleared by the user*: they need different copy. 🟡
- **Error.** Say what happened and what to do, in the interface's voice.
  Errors don't apologise, and they are never vague about what happened. Keep
  the user's input. Put field errors next to the field, and add a summary at
  the top for long forms (the GOV.UK error-summary pattern). 🟢 for the GOV.UK pattern, 🟡 for the copy guidance.
- **Disabled.** A disabled control needs a visible reason close to it, or it
  should not be disabled. Material 3 renders disabled content at 38% opacity,
  which is exempt from contrast rules and therefore often unreadable. Say why
  next to it. 🟢 for the M3 value, 🔴 for the advice.
- **Busy / submitting.** Disable the trigger *and* show progress in place
  ("Sending…"). Keep the control's width stable so the layout does not jump. 🔴
- **Long content.** Test with the longest real value (a German compound word, a
  500-row table, a 3-line product name). Wrap by default; truncate only with an
  ellipsis and a way to read the whole value. `rendered_audit.py` flags text
  that is clipped without an ellipsis. 🔴
- **Hover, focus, pressed.** Material 3 models these as *state layers*: an overlay
  with fixed opacity over the component, so every component gets them the same
  way. Whatever system you use, focus must not depend on hover. 🟢

## Evidence that holds up

| Evidence | Good for | Note |
|---|---|---|
| Screenshot path (`shots/list-empty.png`) | Every state | Use `--evidence-root` to verify the file exists. |
| Storybook story (`story:InvoiceList/Empty`) | Component states | Stories double as visual regression baselines. |
| Test name (`test:list shows empty state`) | Behaviour (submitting, failure) | Proves it works, not that it looks right. |
| Rendered snapshot (`snap:list-empty-320.json`) | Contrast, focus, reflow in that state | Run `rendered_audit.py` on it. |

## Sources

1. Nielsen, J. (1994, updated 2020/2024). *10 Usability Heuristics for User Interface Design*. Nielsen Norman Group. Heuristic 1, visibility of system status; heuristic 9, error recovery. https://www.nngroup.com/articles/ten-usability-heuristics/
2. Nielsen, J. (1993). *Usability Engineering*, ch. 5, and *Response Times: The 3 Important Limits* (NN/g). The 0.1 s, 1 s and 10 s limits. https://www.nngroup.com/articles/response-times-3-important-limits/
3. Google, *Material Design 3: States*: state layers for hover, focus, pressed and dragged, and the disabled opacity values. https://m3.material.io/foundations/interaction/states/overview
4. GOV.UK Design System, *Error message* and *Error summary* components: placement, wording and the summary-plus-inline pattern. https://design-system.service.gov.uk/components/error-summary/
5. Nielsen Norman Group, *Designing Empty States in Complex Applications* (Kaley, 2018): first-use, no-results and cleared states. https://www.nngroup.com/articles/empty-state-interface-design/
6. Anthropic, `frontend-design` skill (anthropics/skills): "Treat failure and emptiness as moments for direction, not mood… Errors don't apologize, and they are never vague about what happened. An empty screen is an invitation to act." https://github.com/anthropics/skills/tree/main/skills/frontend-design
7. W3C, *WCAG 2.2*, SC 1.4.10 Reflow and 2.4.7 Focus Visible: the two states that are also conformance requirements. https://www.w3.org/TR/WCAG22/

## references/rendered_checks_wcag22.md (inlined)

# Rendered checks and the WCAG 2.2 criteria behind them

Every blocking check in `rendered_audit.py` maps to one WCAG 2.2 success
criterion. This file states the rule as the standard writes it, what the
script measures, and where measurement and conformance can disagree.

Confidence markers: 🟢 normative text of the standard · 🟡 W3C informative
guidance or a browser spec · 🔴 practitioner convention, not a requirement.

## The checks

| Code | Criterion | Level | Threshold the script uses |
|---|---|---|---|
| `TEXT_CONTRAST` | 1.4.3 Contrast (Minimum) | AA | 4.5:1, or 3:1 for large-scale text 🟢 |
| `NO_FOCUS_INDICATOR` | 2.4.7 Focus Visible | AA | any visible change on focus 🟢 |
| `FOCUS_OBSCURED` | 2.4.11 Focus Not Obscured (Minimum) | AA, new in 2.2 | focused control not *entirely* hidden by author content 🟢 |
| `REFLOW_SCROLL` | 1.4.10 Reflow | AA | no horizontal scroll at 320 CSS px wide 🟢 |
| `NO_ACCESSIBLE_NAME` | 4.1.2 Name, Role, Value | A | computed name not empty 🟢 |
| `TARGET_TOO_SMALL` | 2.5.8 Target Size (Minimum) | AA, new in 2.2 | 24×24 CSS px, or the spacing exception 🟢 |
| `NOT_KEYBOARD_REACHED` | 2.1.1 Keyboard | A | reached by a full Tab pass 🟢 (the Tab pass is a proxy 🟡) |

### Contrast (1.4.3)

- Large-scale text is at least 18 point, or 14 point bold. In CSS pixels that is
  24 px, or 18.66 px at weight 700 and above. The script uses those numbers. 🟢
- The ratio is `(L1 + 0.05) / (L2 + 0.05)` on relative luminance, with the
  sRGB linearisation in the WCAG definition. The script implements it exactly
  and reproduces the reference values: black on white is 21:1, and #767676 on
  white is 4.54:1. 🟢
- Disabled controls and pure decoration are exempt (the "incidental" exception). The
  script skips disabled controls. It cannot tell decoration from content, so
  waive decorative text with a reason. 🟢
- **Why measure instead of reading the CSS.** A token that passes on white can fail
  where it is used. `#6b7280` is 4.83:1 on white, but 3.9:1 inside a card tinted
  `rgba(17,24,39,.06)` over `#f3f4f6`. `#4b5563` is 7.56:1, but 3.4:1 under
  `opacity: .7`. The collector composites every translucent background and every
  ancestor's `opacity` (premultiplied alpha over a white canvas), so the ratio is
  the one on screen. 🟢 (arithmetic from the WCAG definitions)
- **Where measurement and conformance disagree.** Text on an image or gradient has
  no single background. The collector reports it as unknown, and the script
  warns (`CONTRAST_UNVERIFIED`) and does not guess. Check the lightest point
  under the text by hand. 🟡

### Focus visible and not obscured (2.4.7, 2.4.11)

- 2.4.7 asks for a visible indicator. It does not set a size or a contrast for
  it; those are in 2.4.13 Focus Appearance, which is AAA. The script blocks
  on *no* visible change. A faint ring passes the script but may fail a
  usability review. 🟢
- 2.4.11 fails only when the focused component is *entirely* hidden by
  author-created content, such as sticky headers, cookie banners or chat
  launchers. The collector samples the centre and corners of the focused box
  and reports obscured only when none of those points shows the element. 🟢
- Script focus (`el.focus()`) does not always match `:focus-visible`. The HTML
  focus-visible heuristics depend on how focus last moved. That is why
  `capture_snapshot.mjs` presses real Tab keys, and why console captures report
  `FOCUS_UNVERIFIED` rather than pass when they cannot tell. 🟡

### Reflow (1.4.10)

- Content must work at a width equal to 320 CSS px (1280 px at 400% zoom)
  without two-dimensional scrolling. Data tables, maps and diagrams are
  allowed to scroll. Waive those with a reason; do not widen the viewport to
  make the finding go away. 🟢
- At wider viewports, horizontal scroll is not a WCAG failure, so the script
  reports it as `PAGE_SCROLLS_X` (HIGH, a finish defect). 🔴

### Target size (2.5.8)

The normative exceptions, all of which the script models or lets you waive: 🟢

1. **Spacing**: undersized targets pass if a 24 px diameter circle centred on each
   target's bounding box intersects no other target and no other undersized target's
   circle. The script computes this from the rendered boxes.
2. **Equivalent**: another control on the same page does the same thing. Waive with the id of that control.
3. **Inline**: the target sits in a sentence or is constrained by line height. The
   collector flags links inside running text, and the script skips them.
4. **User agent control**: the size is the browser's default and the author did not change it.
5. **Essential**: the presentation is essential or legally required.

The 44×44 figure often quoted is 2.5.5 Target Size (Enhanced), AAA, and also
Apple's HIG minimum for touch. 2.5.8 at AA is 24×24. Do not block on 44. 🟢

## What the rendered pass cannot see

- Meaning: whether alt text is *right*, whether a label describes the field. Use
  `accessibility-audit` and a human.
- Screen-reader announcements, live regions and the reading order inside complex widgets. Test those with a screen reader.
- States the page was not in when you captured it. Capture each state from
  `state_matrix_checker.py` that matters (empty, error, long content) as its
  own snapshot.

## Sources

1. W3C, *Web Content Accessibility Guidelines (WCAG) 2.2*, W3C Recommendation (5 Oct 2023, updated 12 Dec 2024). Normative text of 1.4.3, 1.4.10, 2.1.1, 2.4.7, 2.4.11, 2.5.8 and 4.1.2, and the definitions of *large scale*, *relative luminance* and *contrast ratio*. https://www.w3.org/TR/WCAG22/
2. W3C WAI, *Understanding SC 2.5.8 Target Size (Minimum)*: the spacing-circle method and its worked examples. https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html
3. W3C WAI, *Understanding SC 2.4.11 Focus Not Obscured (Minimum)*: sticky content and the "entirely hidden" test. https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum.html
4. W3C WAI, *Understanding SC 1.4.10 Reflow*: the 320 CSS px width and its exceptions for two-dimensional content. https://www.w3.org/WAI/WCAG22/Understanding/reflow.html
5. WHATWG, *HTML Living Standard*, §6.6 Focus, and CSS Selectors Level 4 `:focus-visible`: when script focus should and should not show the indicator. https://html.spec.whatwg.org/multipage/interaction.html#focus and https://www.w3.org/TR/selectors-4/#the-focus-visible-pseudo
6. W3C, *Accessible Name and Description Computation 1.2*: the order the collector approximates (aria-labelledby, aria-label, label, content, title). https://www.w3.org/TR/accname-1.2/
7. Apple, *Human Interface Guidelines: Accessibility*: 44×44 pt touch minimum. This is the source of the AAA-sized number, which is not the AA rule. https://developer.apple.com/design/human-interface-guidelines/accessibility

## assets/capture_snapshot.mjs (inlined — save as capture_snapshot.mjs to run)

```javascript
// design-qa: capture a rendered snapshot with a real keyboard focus pass.
//
// Needs Node 18+ and Playwright in the project you run it from
// (npm i -D playwright && npx playwright install chromium). Runs locally against
// the URL you give it; sends nothing anywhere else.
//
//   node capture_snapshot.mjs <url> [--width 1440] [--height 900] [--tabs 200] [--out snapshot.json]
//
// Run it at least twice: once at --width 320 (reflow, WCAG 1.4.10) and once at
// your main desktop width. Then: python scripts/rendered_audit.py --snapshot snapshot.json
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

// Resolve Playwright from the project you run this in (this file usually lives in
// a plugin cache with no node_modules of its own).
const req = createRequire(join(process.cwd(), 'noop.js'));
let chromium;
for (const mod of ['playwright', '@playwright/test', 'playwright-core']) {
  try { ({ chromium } = req(mod)); break; } catch { /* try the next one */ }
}
if (!chromium) {
  console.error('Playwright not found from ' + process.cwd() + '. Run: npm i -D playwright && npx playwright install chromium');
  process.exit(3);
}

const args = process.argv.slice(2);
const url = args.find(a => !a.startsWith('--'));
const opt = (name, dflt) => { const i = args.indexOf('--' + name); return i >= 0 ? args[i + 1] : dflt; };
if (!url) { console.error('usage: node capture_snapshot.mjs <url> [--width N] [--height N] [--tabs N] [--out FILE]'); process.exit(3); }
const width = Number(opt('width', 1440)); const height = Number(opt('height', 900));
const tabs = Number(opt('tabs', 200)); const outFile = opt('out', `snapshot-${width}.json`);
const collector = readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'collect_snapshot.js'), 'utf8');

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.addScriptTag({ content: collector });
  const snap = await page.evaluate(() => window.designQaSnapshot({ focus: false }));
  const byId = new Map(snap.elements.map(e => [e.id, e]));
  const PROPS = ['outlineStyle', 'outlineWidth', 'outlineColor', 'boxShadow', 'borderColor', 'backgroundColor', 'textDecorationLine', 'color'];
  const seen = new Set(); let wrapped = false;
  await page.mouse.move(0, 0);
  for (let i = 0; i < tabs; i++) {
    await page.keyboard.press('Tab');
    const probe = await page.evaluate(() => window.designQaFocusProbe());
    if (!probe) continue;
    if (seen.has(probe.id)) { wrapped = true; break; } // wrapped around
    seen.add(probe.id);
    const el = byId.get(probe.id);
    if (!el) continue;
    const changed = el.rest ? PROPS.filter(k => el.rest[k] !== probe.styles[k]) : [];
    el.focus = { indicator: probe.outlineOn || probe.shadowOn || changed.length > 0, obscured: probe.obscured, how: 'keyboard', changed };
  }
  for (const e of snap.elements) if (e.interactive && !e.disabled && !e.focus) e.focus = { indicator: null, obscured: null, how: 'not reached by Tab' };
  snap.keyboard_pass = { reached: seen.size, wrapped };
  writeFileSync(outFile, JSON.stringify(snap, null, 1));
  console.log(`wrote ${outFile}: ${snap.elements.length} elements, ${seen.size} reached by Tab`);
} finally {
  await browser.close();
}
```

## assets/collect_snapshot.js (inlined — save as collect_snapshot.js to run)

```javascript
/*
 * design-qa rendered snapshot collector.
 *
 * Reads computed values from the page as the browser actually rendered it and
 * returns JSON for scripts/rendered_audit.py. Read-only: it focuses elements to
 * probe the focus indicator but never clicks, types or sends anything.
 *
 * Use it one of two ways:
 *   1. DevTools console: paste this file, then run
 *        copy(JSON.stringify(designQaSnapshot(), null, 1))
 *      and save the clipboard to snapshot.json. Focus results from the console
 *      are "unverified" because script focus does not always trigger
 *      :focus-visible; use way 2 for a real keyboard pass.
 *   2. assets/capture_snapshot.mjs (Playwright) injects this file, presses Tab
 *      through the page with real key events and merges the focus results.
 */
(function (global) {
  const INTERACTIVE = 'a[href], button, input:not([type="hidden"]), select, textarea, summary, ' +
    '[role="button"], [role="link"], [role="checkbox"], [role="radio"], [role="switch"], [role="tab"], ' +
    '[role="menuitem"], [role="option"], [tabindex]:not([tabindex="-1"]), [contenteditable="true"]';
  const FOCUS_PROPS = ['outlineStyle', 'outlineWidth', 'outlineColor', 'boxShadow', 'borderColor',
    'backgroundColor', 'textDecorationLine', 'color'];

  function parseColor(c) {
    const m = c && c.match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const p = m[1].split(/[,\s/]+/).filter(Boolean).map(Number);
    return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
  }
  function rgb(c) { return `rgb(${Math.round(c.r)}, ${Math.round(c.g)}, ${Math.round(c.b)})`; }

  // Composite what the eye sees at an element: its text (optional) over its own
  // background, then each ancestor's background, with every element's `opacity`
  // applied to its whole subtree, over a white canvas. Premultiplied alpha.
  // Any background image or gradient on the way makes the result unknown.
  const pm = c => ({ r: c.r * c.a, g: c.g * c.a, b: c.b * c.a, a: c.a });
  const over = (s, d) => ({ r: s.r + d.r * (1 - s.a), g: s.g + d.g * (1 - s.a), b: s.b + d.b * (1 - s.a), a: s.a + d.a * (1 - s.a) });
  const scale = (c, o) => ({ r: c.r * o, g: c.g * o, b: c.b * o, a: c.a * o });
  function compositeAt(el, fg) {
    let acc = fg ? pm(fg) : { r: 0, g: 0, b: 0, a: 0 };
    for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
      const s = getComputedStyle(n);
      if (s.backgroundImage && s.backgroundImage !== 'none') return { value: null, reason: 'background image or gradient' };
      const c = parseColor(s.backgroundColor);
      if (c && c.a > 0) acc = over(acc, pm(c));
      acc = scale(acc, parseFloat(s.opacity));
    }
    const out = over(acc, { r: 255, g: 255, b: 255, a: 1 });
    return { value: { r: out.r, g: out.g, b: out.b, a: 1 }, reason: null };
  }

  function accessibleName(el) {
    const by = el.getAttribute('aria-labelledby');
    if (by) return by.split(/\s+/).map(id => (document.getElementById(id) || {}).textContent || '').join(' ').trim();
    const al = el.getAttribute('aria-label');
    if (al && al.trim()) return al.trim();
    if (el.labels && el.labels.length) return Array.from(el.labels).map(l => l.textContent).join(' ').trim();
    if (el.tagName === 'IMG') return (el.getAttribute('alt') || '').trim();
    const t = (el.innerText || el.textContent || '').trim();
    if (t) return t.slice(0, 120);
    const img = el.querySelector('img[alt], svg[aria-label], [aria-label]');
    if (img) return (img.getAttribute('alt') || img.getAttribute('aria-label') || '').trim();
    return (el.getAttribute('title') || el.getAttribute('placeholder') || el.value || '').toString().trim();
  }

  function selectorFor(el) {
    if (el.id) return '#' + CSS.escape(el.id);
    const parts = [];
    for (let n = el; n && n.nodeType === 1 && parts.length < 4; n = n.parentElement) {
      let p = n.tagName.toLowerCase();
      if (n.parentElement) {
        const sib = Array.from(n.parentElement.children).filter(x => x.tagName === n.tagName);
        if (sib.length > 1) p += `:nth-of-type(${sib.indexOf(n) + 1})`;
      }
      parts.unshift(p);
      if (n.id) { parts[0] = '#' + CSS.escape(n.id); break; }
    }
    return parts.join(' > ');
  }

  function visible(el, s, r) {
    return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && parseFloat(s.opacity) > 0;
  }

  function isInline(el) {
    // A target inside running text (WCAG 2.5.8 "Inline" exception).
    const p = el.parentElement;
    if (!p || el.tagName !== 'A') return false;
    const ps = getComputedStyle(p);
    const text = Array.from(p.childNodes).filter(n => n.nodeType === 3).map(n => n.textContent).join('').trim();
    return ps.display !== 'flex' && ps.display !== 'grid' && text.length > 20;
  }

  function focusProbe(el) {
    const before = {}; const s0 = getComputedStyle(el);
    FOCUS_PROPS.forEach(k => { before[k] = s0[k]; });
    el.focus({ preventScroll: false });
    if (document.activeElement !== el) return { indicator: null, obscured: null, how: 'not focusable by script' };
    const s1 = getComputedStyle(el);
    const changed = FOCUS_PROPS.filter(k => before[k] !== s1[k]);
    const outlineOn = s1.outlineStyle !== 'none' && parseFloat(s1.outlineWidth) > 0;
    const shadowOn = s1.boxShadow && s1.boxShadow !== 'none';
    let indicator = outlineOn || shadowOn || changed.length > 0;
    const how = el.matches(':focus-visible') ? 'focus-visible' : 'script-focus';
    if (!indicator && how !== 'focus-visible') indicator = null; // cannot tell without a real keyboard pass
    const r = el.getBoundingClientRect();
    const pts = [[r.left + r.width / 2, r.top + r.height / 2], [r.left + 2, r.top + 2], [r.right - 2, r.top + 2],
      [r.left + 2, r.bottom - 2], [r.right - 2, r.bottom - 2]];
    const inView = pts.filter(([x, y]) => x >= 0 && y >= 0 && x < innerWidth && y < innerHeight);
    const seen = inView.some(([x, y]) => { const t = document.elementFromPoint(x, y); return t && (t === el || el.contains(t)); });
    el.blur();
    return { indicator: indicator, obscured: inView.length ? !seen : null, how: how, changed: changed };
  }

  function snapshot(opts) {
    opts = Object.assign({ focus: true, maxText: 400 }, opts || {});
    const out = {
      tool: 'design-qa/collect_snapshot.js', version: 1, url: location.href, captured_at: new Date().toISOString(),
      viewport: { width: innerWidth, height: innerHeight },
      page: { scrollWidth: document.documentElement.scrollWidth, clientWidth: document.documentElement.clientWidth },
      elements: [],
    };
    const interactive = new Set(document.querySelectorAll(INTERACTIVE));
    const textEls = Array.from(document.body.querySelectorAll('*')).filter(el =>
      Array.from(el.childNodes).some(n => n.nodeType === 3 && n.textContent.trim().length > 0)).slice(0, opts.maxText);
    const all = Array.from(new Set([...interactive, ...textEls]));
    const scrollY = window.scrollY;
    all.forEach(el => {
      const s = getComputedStyle(el); const r = el.getBoundingClientRect();
      if (!visible(el, s, r)) return;
      const bg = compositeAt(el, null); const fg = parseColor(s.color);
      const fgOver = fg && bg.value ? compositeAt(el, fg).value : null;
      const ownText = Array.from(el.childNodes).filter(n => n.nodeType === 3).map(n => n.textContent).join(' ').trim();
      const clipX = el.scrollWidth > el.clientWidth + 1 && /hidden|clip/.test(s.overflowX);
      const clipY = el.scrollHeight > el.clientHeight + 1 && /hidden|clip/.test(s.overflowY);
      const e = {
        id: selectorFor(el), tag: el.tagName.toLowerCase(), role: el.getAttribute('role') || '',
        interactive: interactive.has(el), name: interactive.has(el) ? accessibleName(el) : '',
        text: ownText.slice(0, 80),
        rect: { x: Math.round(r.left), y: Math.round(r.top + scrollY), w: Math.round(r.width * 10) / 10, h: Math.round(r.height * 10) / 10 },
        color: fgOver ? rgb(fgOver) : null, bg: bg.value ? rgb(bg.value) : null, bg_unknown: bg.reason,
        fontSize: parseFloat(s.fontSize), fontWeight: parseInt(s.fontWeight, 10) || 400,
        clipped: (clipX || clipY) && ownText.length > 0, ellipsis: s.textOverflow === 'ellipsis' || parseInt(s.webkitLineClamp, 10) > 0,
        inline: isInline(el), disabled: !!el.disabled || el.getAttribute('aria-disabled') === 'true',
      };
      if (e.interactive) { e.rest = {}; FOCUS_PROPS.forEach(k => { e.rest[k] = s[k]; }); }
      if (e.interactive && opts.focus && !e.disabled) e.focus = focusProbe(el);
      out.elements.push(e);
    });
    window.scrollTo(0, scrollY);
    return out;
  }

  global.designQaSnapshot = snapshot;
  global.designQaFocusProbe = function () {
    const el = document.activeElement;
    if (!el || el === document.body) return null;
    const r = focusProbeActive(el);
    return Object.assign({ id: selectorFor(el) }, r);
  };
  // Probe the element that real keyboard focus is already on (no script focus).
  function focusProbeActive(el) {
    const s1 = getComputedStyle(el);
    const outlineOn = s1.outlineStyle !== 'none' && parseFloat(s1.outlineWidth) > 0;
    const shadowOn = s1.boxShadow && s1.boxShadow !== 'none';
    const after = {}; FOCUS_PROPS.forEach(k => { after[k] = s1[k]; });
    const r = el.getBoundingClientRect();
    const pts = [[r.left + r.width / 2, r.top + r.height / 2], [r.left + 2, r.top + 2], [r.right - 2, r.bottom - 2]];
    const inView = pts.filter(([x, y]) => x >= 0 && y >= 0 && x < innerWidth && y < innerHeight);
    const seen = inView.some(([x, y]) => { const t = document.elementFromPoint(x, y); return t && (t === el || el.contains(t)); });
    return { outlineOn: outlineOn, shadowOn: shadowOn, styles: after, obscured: inView.length ? !seen : null };
  }
})(typeof window !== 'undefined' ? window : this);
```

## assets/finish_signoff.md (inlined)

# UI finish sign-off

Fill this in from the script runs before a screen is called done. Paste
verdict lines, not summaries. A BLOCKED line means the screen is not done.

**Screen / flow:**
**Build or commit:**
**URL and viewports captured:** 320 × ___ and ___ × ___
**Brief or design file:**
**Reviewer (a person, not the agent):**

## 1. Finish lint (`finish_lint.py`)

- Verdict line:
- Blockers fixed:
- Suppressions added, each with its reason:
- Template traits and generic risk:
- If generic risk is MEDIUM or HIGH, does the brief ask for this look? (yes, quote it / no, and what was changed)

## 2. State matrix (`state_matrix_checker.py`)

- Verdict line and coverage %:
- States marked NA and why:
- Product-specific states added with `--require`:

## 3. Rendered audit (`rendered_audit.py`), once per viewport and per key state

| Snapshot | Viewport | State | Verdict | Blockers | Waivers |
|---|---|---|---|---|---|
| | 320 | populated | | | |
| | desktop | populated | | | |
| | 320 | empty | | | |
| | desktop | error | | | |

- Focus data came from a real keyboard pass (`capture_snapshot.mjs`): yes / no
- CONTRAST_UNVERIFIED items checked by hand, with the lowest ratio found:

## 4. Not covered by the scripts (check by hand)

- [ ] Screen reader pass on the main flow (labels make sense, errors are announced)
- [ ] Copy read aloud once: every button says what happens, every error says what to do
- [ ] Real data: longest real name, largest real list, slowest real network
- [ ] Source accessibility scan with `accessibility-audit` (alt text, labels, ARIA, headings)

## Decision

- [ ] Ship: no blockers, every waiver has a WCAG exception or a ticket
- [ ] Ship with follow-ups (list ticket ids):
- [ ] Not done: blockers remain

Signed: ______________________  Date: ____________

## assets/snapshot.example.json (inlined)

```json
{
 "tool": "design-qa/collect_snapshot.js",
 "version": 1,
 "url": "http://localhost:3000/invoices",
 "viewport": {
  "width": 320,
  "height": 640
 },
 "page": {
  "scrollWidth": 412,
  "clientWidth": 320
 },
 "keyboard_pass": {
  "reached": 3,
  "wrapped": true
 },
 "elements": [
  {
   "id": "h1",
   "tag": "h1",
   "interactive": false,
   "text": "Invoices",
   "rect": {
    "x": 16,
    "y": 20,
    "w": 288,
    "h": 32
   },
   "color": "rgb(17, 24, 39)",
   "bg": "rgb(255, 255, 255)",
   "fontSize": 28,
   "fontWeight": 700
  },
  {
   "id": "p.hint",
   "tag": "p",
   "interactive": false,
   "text": "Showing invoices from the last 30 days",
   "rect": {
    "x": 16,
    "y": 60,
    "w": 288,
    "h": 18
   },
   "color": "rgb(156, 163, 175)",
   "bg": "rgb(255, 255, 255)",
   "fontSize": 14,
   "fontWeight": 400
  },
  {
   "id": "table.invoices",
   "tag": "table",
   "interactive": false,
   "text": "INV-2026-0042",
   "rect": {
    "x": 16,
    "y": 100,
    "w": 396,
    "h": 300
   },
   "color": "rgb(17, 24, 39)",
   "bg": "rgb(255, 255, 255)",
   "fontSize": 14,
   "fontWeight": 400
  },
  {
   "id": "td.customer",
   "tag": "td",
   "interactive": false,
   "text": "Northwind Traders Internatio",
   "clipped": true,
   "ellipsis": false,
   "rect": {
    "x": 120,
    "y": 140,
    "w": 90,
    "h": 20
   },
   "color": "rgb(17, 24, 39)",
   "bg": "rgb(255, 255, 255)",
   "fontSize": 14,
   "fontWeight": 400
  },
  {
   "id": "button.send",
   "tag": "button",
   "interactive": true,
   "name": "Send",
   "text": "Send",
   "rect": {
    "x": 16,
    "y": 420,
    "w": 80,
    "h": 36
   },
   "color": "rgb(255, 255, 255)",
   "bg": "rgb(37, 99, 235)",
   "fontSize": 14,
   "fontWeight": 600,
   "focus": {
    "indicator": false,
    "obscured": false,
    "how": "keyboard"
   }
  },
  {
   "id": "button.more",
   "tag": "button",
   "interactive": true,
   "name": "",
   "text": "",
   "rect": {
    "x": 97,
    "y": 426,
    "w": 20,
    "h": 20
   },
   "color": "rgb(75, 85, 99)",
   "bg": "rgb(255, 255, 255)",
   "fontSize": 14,
   "fontWeight": 400,
   "focus": {
    "indicator": true,
    "obscured": false,
    "how": "keyboard"
   }
  },
  {
   "id": "a.export",
   "tag": "a",
   "interactive": true,
   "name": "Export",
   "text": "Export",
   "rect": {
    "x": 124,
    "y": 426,
    "w": 44,
    "h": 20
   },
   "color": "rgb(37, 99, 235)",
   "bg": "rgb(255, 255, 255)",
   "fontSize": 14,
   "fontWeight": 400,
   "focus": {
    "indicator": true,
    "obscured": true,
    "how": "keyboard"
   }
  },
  {
   "id": "div.row-menu",
   "tag": "div",
   "role": "button",
   "interactive": true,
   "name": "Row actions",
   "text": "",
   "rect": {
    "x": 280,
    "y": 140,
    "w": 24,
    "h": 24
   },
   "focus": {
    "indicator": null,
    "obscured": null,
    "how": "not reached by Tab"
   }
  },
  {
   "id": "section.hero > p",
   "tag": "p",
   "interactive": false,
   "text": "Paid on time, every time",
   "bg_unknown": "background image or gradient",
   "rect": {
    "x": 16,
    "y": 480,
    "w": 288,
    "h": 20
   },
   "color": "rgb(255, 255, 255)",
   "bg": null,
   "fontSize": 16,
   "fontWeight": 400
  }
 ]
}
```

## assets/states.example.csv (inlined)

```csv
surface,kind,state,status,evidence,note
Invoices list,data_view,loading,DONE,shots/invoices-loading.png,
Invoices list,data_view,empty,MISSING,,
Invoices list,data_view,error,PARTIAL,,toast only; table stays blank
Invoices list,data_view,populated,DONE,shots/invoices.png,
New invoice,form,default,DONE,story:InvoiceForm/Default,
New invoice,form,focus_visible,DONE,,
New invoice,form,validation_error,DONE,story:InvoiceForm/Invalid,
New invoice,form,submitting,DONE,story:InvoiceForm/Submitting,
New invoice,form,success,DONE,story:InvoiceForm/Saved,
Send invoice,action,default,DONE,story:SendButton/Default,
Send invoice,action,hover,DONE,story:SendButton/Hover,
Send invoice,action,focus_visible,DONE,story:SendButton/Focus,
Send invoice,action,disabled,NA,,
Send invoice,action,busy,DONE,story:SendButton/Sending,
Send invoice,action,failure,MISSING,,
Customer avatar,media,loading,NA,,initials render synchronously
Customer avatar,media,error,DONE,story:Avatar/BrokenImage,
Customer avatar,media,populated,DONE,story:Avatar/Photo,
Invoices page,page,narrow_320,DONE,shots/invoices-320.png,
Invoices page,page,wide_1440,DONE,shots/invoices-1440.png,
Invoices page,page,long_content,DONE,shots/invoices-500-rows.png,
```

## assets/waivers.example.csv (inlined)

```csv
id,code,reason
table.invoices,REFLOW_SCROLL,"WCAG 1.4.10 exception: data table needs two-dimensional layout; table scrolls inside its own container"
button.more,TARGET_TOO_SMALL,"WCAG 2.5.8 Equivalent: the same actions are in the row context menu (div.row-menu)"
```

## scripts/finish_lint.py (inlined — save as finish_lint.py to run)

```python
#!/usr/bin/env python3
"""Lint UI source for unfinished work: controls that do nothing, placeholder copy, removed focus rings and template defaults.

A screen can pass review in a static screenshot and still ship broken: a button
wired to `() => {}`, a link to `#`, "Lorem ipsum" in an empty state, or
`outline: none` with nothing in its place. These are objective, so they block.
Generic "template" styling is a judgment, so it only warns: the brief may ask
for exactly that look.

Findings
  INERT_HANDLER       click handler that does nothing (`() => {}`, `null`, only logs or alerts)   BLOCKER
  DEAD_LINK           <a> with href "#", "" or "javascript:" and no click handler              BLOCKER
  PLACEHOLDER_COPY    lorem ipsum, TODO, TBD, "[Insert ...]", "your text here", XX values      BLOCKER
  FOCUS_REMOVED       outline removed with no :focus-visible / ring / box-shadow replacement     BLOCKER
  BUTTON_NO_ACTION    <button> with no handler, no submit/reset type and no enclosing <form>      HIGH
  SAMPLE_DATA         John/Jane Doe, Acme, example.com addresses, 555 numbers in markup           WARN
  TOKEN_DRIFT         more distinct raw hex colors / arbitrary values than --max-raw-colors       WARN
  TEMPLATE_DEFAULT    one finding per template trait found (see references/generic_ui_defaults.md) WARN

Accessibility source checks (alt text, labels, ARIA, headings) belong to the
accessibility-audit skill; this linter does not repeat them.

Suppress a line with a comment containing `design-qa: allow CODE`.
Deterministic, stdlib only, no network.
"""
import argparse
import json
import os
import re
import sys

UI_EXT = {".html", ".htm", ".jsx", ".tsx", ".js", ".ts", ".vue", ".svelte", ".astro"}
STYLE_EXT = {".css", ".scss", ".sass", ".less"}
SKIP_DIRS = {"node_modules", "dist", "build", ".next", ".nuxt", "out", "coverage", ".git", "vendor", "__snapshots__"}
TEST_RE = re.compile(r"\.(test|spec|stories|story|fixture)\.|/(tests?|__tests__|e2e|fixtures)/", re.I)
TOKEN_FILE_RE = re.compile(r"(token|theme|variables|palette|colors?|tailwind\.config)", re.I)
SEV_ORDER = {"BLOCKER": 0, "HIGH": 1, "WARN": 2}
EXIT = {"BLOCKED": 4, "FINDINGS": 2, "CLEAN": 0}

HANDLER_ATTR = r"(?:onClick|onPress|onSubmit|onclick|@click|v-on:click|on:click|\(click\))"
INERT_PATTERNS = [
    (re.compile(HANDLER_ATTR + r"\s*=\s*\{\s*\(\s*[\w,\s]*\)\s*=>\s*(?:\{\s*\}|null|undefined|void 0|\{\s*return;?\s*\})\s*\}"), "empty arrow function"),
    (re.compile(HANDLER_ATTR + r"\s*=\s*\{\s*(?:undefined|null|noop|\(\)\s*=>\s*noop\(\))\s*\}"), "handler is undefined/null/noop"),
    (re.compile(HANDLER_ATTR + r"\s*=\s*\{\s*\(\s*[\w,\s]*\)\s*=>\s*\{?\s*(?:console\.(?:log|info|debug)|alert)\s*\([^)]*\)\s*;?\s*\}?\s*\}"), "handler only logs or alerts"),
    (re.compile(r"(?:onclick|@click|v-on:click|on:click|\(click\))\s*=\s*([\"'])\s*(?:void\(0\);?|return false;?|)\s*\1"), "empty inline handler"),
    (re.compile(HANDLER_ATTR + r"\s*=\s*\{[^}]*(?:TODO|FIXME|not implemented|coming soon)", re.I), "handler marked TODO"),
]
DEAD_HREF = re.compile(r"<a\b[^>]*\bhref\s*=\s*(?:([\"'])\s*(?:#|javascript:[^\"']*|)\s*\1|\{\s*[\"']#?[\"']\s*\})[^>]*>", re.I)
PLACEHOLDER = re.compile(
    r"lorem ipsum|dolor sit amet|\bTODO\b|\bTBD\b|\bFIXME\b|\[\s*insert[^\]]*\]|your (?:text|title|copy|headline|description) here|"
    r"placeholder (?:text|copy|title)|text goes here|\$\s?XX|\bXX(?:\.XX)?\s?%|\bXXX\b|coming soon", re.I)
SAMPLE = re.compile(r"\b(?:John|Jane) Doe\b|\bAcme(?: Inc| Corp)?\b|[\w.]+@example\.(?:com|org)|\b555[- .]\d{4}\b|\b123 Main St", re.I)
TEXT_NODE = re.compile(r">([^<>{}]+)<")
TEXT_ATTR = re.compile(r"\b(?:placeholder|alt|title|aria-label|label|value)\s*=\s*([\"'])([^\"']*)\1")
STRING_LIT = re.compile(r"([\"'`])((?:(?!\1).){3,200})\1")
CSS_RULE = re.compile(r"([^{}]+)\{([^{}]*)\}")
OUTLINE_OFF = re.compile(r"outline(?:-style)?\s*:\s*(?:none|0(?:px)?)\b", re.I)
FOCUS_REPLACEMENT = re.compile(r"box-shadow|outline-offset|border(?:-color)?\s*:|text-decoration|background(?:-color)?\s*:", re.I)
TW_OUTLINE_OFF = re.compile(r"(?<![\w-])(?:focus:)?outline-none(?![\w-])")
TW_FOCUS_OK = re.compile(r"focus(?:-visible)?:(?:ring|outline-(?!none)|shadow|border|underline|bg-)")
HEX = re.compile(r"#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b")
ARBITRARY = re.compile(r"\b(?:text|bg|border|p[xytrbl]?|m[xytrbl]?|w|h|gap|top|left|right|bottom|rounded)-\[[^\]]+\]")
SUPPRESS = re.compile(r"design-qa:\s*allow\s+([A-Z_ ,]+)")

TEMPLATE_TRAITS = [
    ("gradient_wash", "decorative gradient wash (purple/indigo/pink family)",
     re.compile(r"(?:from|via|to)-(?:purple|violet|indigo|fuchsia|pink)-\d{2,3}|linear-gradient\([^)]*(?:#(?:6366f1|8b5cf6|a855f7|7c3aed|4f46e5|ec4899)|purple|violet|indigo)", re.I)),
    ("card_kit", "identical soft-shadow rounded cards",
     re.compile(r"rounded-(?:xl|2xl|3xl)[^\"'`]*shadow-(?:md|lg|xl)|shadow-(?:md|lg|xl)[^\"'`]*rounded-(?:xl|2xl|3xl)|box-shadow:\s*0[^;]*rgba\(0,\s*0,\s*0,\s*0?\.1\)", re.I)),
    ("eyebrow_caps", "tracked-out ALL-CAPS eyebrow label",
     re.compile(r"uppercase[^\"'`]*tracking-(?:wide|wider|widest)|tracking-(?:wide|wider|widest)[^\"'`]*uppercase|text-transform:\s*uppercase[^}]*letter-spacing", re.I)),
    ("arrow_suffix", "'→' appended to link or button text", re.compile(r"\s(?:→|-&gt;|&rarr;)\s*<")),
    ("middot_meta", "meta strings joined with middle dots", re.compile(r"\w\s·\s\w[^<]*\s·\s\w")),
    ("numbered_markers", "01 / 02 / 03 numbered markers", re.compile(r">\s*0[1-3]\s*<|[\"'`]0[1-3][\"'`]")),
    ("entrance_motion", "fade-and-slide-up entrance on sections",
     re.compile(r"fade-?(?:in-?)?up|data-aos=[\"']fade-up|initial=\{\{\s*opacity:\s*0,\s*y:\s*\d+", re.I)),
    ("hover_lift", "hover lift/scale on every card", re.compile(r"hover:(?:-translate-y-\d|scale-10[2-5])")),
    ("hero_cliche", "stock hero copy",
     re.compile(r"\b(?:unlock the (?:power|potential)|supercharge|revolutioni[sz]e|seamless(?:ly)?|elevate your|empower(?:s|ing)? (?:your|teams)|next[- ]gen(?:eration)?|game[- ]chang|all-in-one|effortless(?:ly)?)\b", re.I)),
]
TRAIT_WARN_AT = 4


def _suppressed(line):
    m = SUPPRESS.search(line)
    return set(c.strip() for c in m.group(1).replace(",", " ").split()) if m else set()


def _finding(out, path, ln, code, sev, msg, fix, snippet, line):
    if code in _suppressed(line):
        return
    out.append({"file": path, "line": ln, "code": code, "severity": sev,
                "message": msg, "fix": fix, "snippet": snippet.strip()[:140]})


def _visible_text(line):
    parts = [m.group(1) for m in TEXT_NODE.finditer(line)]
    parts += [m.group(2) for m in TEXT_ATTR.finditer(line)]
    return " ".join(parts)


def _strip_comments(line):
    line = re.sub(r"<!--.*?-->|/\*.*?\*/|\{/\*.*?\*/\}", "", line)
    if re.match(r"\s*(//|\*|/\*)", line):
        return ""
    return line


def lint_markup(path, text, findings, traits, raw_colors):
    lines = text.splitlines()
    form_depth = 0
    for ln, raw in enumerate(lines, 1):
        line = _strip_comments(raw)
        if not line.strip():
            continue
        for rx, why in INERT_PATTERNS:
            if rx.search(line):
                _finding(findings, path, ln, "INERT_HANDLER", "BLOCKER", f"Control does nothing ({why}).",
                         "Wire the real action, or remove the control until it works; a disabled state needs a visible reason.",
                         line, raw)
                break
        for m in DEAD_HREF.finditer(line):
            if not re.search(HANDLER_ATTR, m.group(0)):
                _finding(findings, path, ln, "DEAD_LINK", "BLOCKER", "Link goes nowhere (href is '#', empty or javascript:).",
                         "Point it at a real route or anchor; if it performs an action, make it a <button>.", m.group(0), raw)
        visible = _visible_text(line)
        if path.endswith((".js", ".ts", ".jsx", ".tsx", ".vue", ".svelte")):
            visible += " " + " ".join(m.group(2) for m in STRING_LIT.finditer(line)
                                      if not re.search(r"[/\\.]\w+$|^[\w-]+$|className|import", m.group(2)))
        m = PLACEHOLDER.search(visible)
        if m:
            _finding(findings, path, ln, "PLACEHOLDER_COPY", "BLOCKER", f"Unfinished copy on screen: '{m.group(0)}'.",
                     "Write the real copy; for an empty state, say what happened and the next action.", line, raw)
        else:
            m = SAMPLE.search(visible)
            if m:
                _finding(findings, path, ln, "SAMPLE_DATA", "WARN", f"Sample data in markup: '{m.group(0)}'.",
                         "Confirm it is intentional demo content, otherwise bind real data.", line, raw)
        form_depth += len(re.findall(r"<form\b", line, re.I)) - len(re.findall(r"</form>", line, re.I))
        for b in re.finditer(r"<button\b([^>]*)>", line):
            attrs = b.group(1)
            if form_depth > 0 or re.search(HANDLER_ATTR + r"|type\s*=\s*[\"'](?:submit|reset)|\{\s*\.\.\.|\bdisabled\b|formAction|form=|popovertarget|commandfor|data-(?:bs-)?toggle", attrs):
                continue
            _finding(findings, path, ln, "BUTTON_NO_ACTION", "HIGH", "<button> has no handler, no submit/reset type and no enclosing form on this line range.",
                     "Attach the handler or confirm it is wired elsewhere (then suppress with design-qa: allow BUTTON_NO_ACTION).",
                     b.group(0), raw)
        if TW_OUTLINE_OFF.search(line):
            cls = " ".join(re.findall(r"(?:class|className)\s*=\s*[{\"'`]([^\"'`}]*)", line)) or line
            if not TW_FOCUS_OK.search(cls):
                _finding(findings, path, ln, "FOCUS_REMOVED", "BLOCKER", "outline-none with no focus-visible replacement on the same element.",
                         "Add a visible focus style, e.g. focus-visible:ring-2 focus-visible:ring-offset-2 (WCAG 2.4.7).", line, raw)
        _collect_traits(path, ln, line, traits)
        raw_colors.update(h.lower() for h in HEX.findall(line))
        raw_colors.update(ARBITRARY.findall(line))
    if re.search(r"<style\b", text, re.I):
        for block in re.findall(r"<style\b[^>]*>(.*?)</style>", text, re.S | re.I):
            offset = text[:text.find(block)].count("\n")
            lint_css(path, block, findings, traits, raw_colors, offset)


def lint_css(path, text, findings, traits, raw_colors, line_offset=0):
    clean = re.sub(r"/\*.*?\*/", lambda m: "\n" * m.group(0).count("\n"), text, flags=re.S)
    focus_visible_present = ":focus-visible" in clean
    for m in CSS_RULE.finditer(clean):
        selector, body = m.group(1).strip(), m.group(2)
        ln = clean[:m.start(2)].count("\n") + 1 + line_offset
        raw = text.splitlines()[min(ln - 1 - line_offset, len(text.splitlines()) - 1)] if text else ""
        if OUTLINE_OFF.search(body):
            replaced = FOCUS_REPLACEMENT.search(body) or ":focus-visible" in selector
            if not replaced and not (":focus" in selector and focus_visible_present and ":focus-visible" not in selector
                                     and ":not(:focus-visible)" in selector):
                _finding(findings, path, ln, "FOCUS_REMOVED", "BLOCKER",
                         f"Focus outline removed on '{selector[:60]}' with no replacement in the rule.",
                         "Keep the outline, or replace it in a :focus-visible rule with an outline or box-shadow of 3:1 contrast (WCAG 2.4.7).",
                         selector + " { " + body.strip()[:60], raw)
        raw_colors.update(h.lower() for h in HEX.findall(body))
        _collect_traits(path, ln, selector + "{" + body + "}", traits)


def _collect_traits(path, ln, line, traits):
    for key, label, rx in TEMPLATE_TRAITS:
        if rx.search(line):
            traits.setdefault(key, {"label": label, "hits": []})
            if len(traits[key]["hits"]) < 5:
                traits[key]["hits"].append(f"{path}:{ln}")


def iter_files(root, include_tests):
    if os.path.isfile(root):
        yield root
        return
    for d, dirs, files in os.walk(root):
        dirs[:] = sorted(x for x in dirs if x not in SKIP_DIRS and not x.startswith("."))
        for f in sorted(files):
            p = os.path.join(d, f)
            if os.path.splitext(f)[1].lower() not in UI_EXT | STYLE_EXT:
                continue
            if not include_tests and TEST_RE.search(p.replace(os.sep, "/")):
                continue
            yield p


def analyse(paths, include_tests=False, max_raw_colors=12, sources=None):
    findings, traits, raw_colors, scanned = [], {}, set(), 0
    items = sources if sources is not None else [
        (p, None) for root in paths for p in iter_files(root, include_tests)]
    for p, text in items:
        if text is None:
            try:
                with open(p, encoding="utf-8", errors="replace") as fh:
                    text = fh.read()
            except OSError as e:
                raise ValueError(f"cannot read {p}: {e}")
        scanned += 1
        colors = set() if TOKEN_FILE_RE.search(os.path.basename(p)) else raw_colors
        if os.path.splitext(p)[1].lower() in STYLE_EXT:
            lint_css(p, text, findings, traits, colors)
        else:
            lint_markup(p, text, findings, traits, colors)
    if scanned == 0:
        raise ValueError("no UI source files found (.html .jsx .tsx .vue .svelte .astro .css ...)")
    if len(raw_colors) > max_raw_colors:
        sample = sorted(raw_colors)[:10]
        findings.append({"file": "*", "line": 0, "code": "TOKEN_DRIFT", "severity": "WARN",
                         "message": f"{len(raw_colors)} distinct raw colors/arbitrary values outside token files (limit {max_raw_colors}).",
                         "fix": "Move repeated values into design tokens; one-off values usually mean the screen drifted from the system.",
                         "snippet": ", ".join(sample)})
    for key, t in sorted(traits.items()):
        findings.append({"file": t["hits"][0].rsplit(":", 1)[0], "line": int(t["hits"][0].rsplit(":", 1)[1]),
                         "code": "TEMPLATE_DEFAULT", "severity": "WARN",
                         "message": f"Template default: {t['label']} ({len(t['hits'])}+ places).",
                         "fix": "Keep it only if the brief asks for it; otherwise make a choice specific to this product.",
                         "snippet": ", ".join(t["hits"])})
    findings.sort(key=lambda f: (SEV_ORDER[f["severity"]], f["file"], f["line"]))
    counts = {s: sum(1 for f in findings if f["severity"] == s) for s in SEV_ORDER}
    verdict = "BLOCKED" if counts["BLOCKER"] else ("FINDINGS" if findings else "CLEAN")
    return {"verdict": verdict, "files_scanned": scanned, "counts": counts,
            "template_traits": len(traits),
            "generic_risk": "HIGH" if len(traits) >= TRAIT_WARN_AT else ("MEDIUM" if len(traits) >= 2 else "LOW"),
            "findings": findings}


def render(out):
    lines = [f"design-qa finish lint: {out['verdict']}  ({out['files_scanned']} files; "
             f"{out['counts']['BLOCKER']} blocker, {out['counts']['HIGH']} high, {out['counts']['WARN']} warn; "
             f"template traits {out['template_traits']} -> generic risk {out['generic_risk']})", ""]
    for f in out["findings"]:
        lines.append(f"[{f['severity']}] {f['code']}  {f['file']}:{f['line']}")
        lines.append(f"    {f['message']}")
        lines.append(f"    fix: {f['fix']}")
        if f["snippet"]:
            lines.append(f"    > {f['snippet']}")
    if not out["findings"]:
        lines.append("No finish defects found. This does not test the rendered page: run rendered_audit.py next.")
    return "\n".join(lines)


SAMPLE_SRC = [("sample/Pricing.tsx", """
export function Pricing({ plans }) {
  return (
    <section className="bg-gradient-to-br from-indigo-500 to-purple-600">
      <p className="text-xs uppercase tracking-widest">Pricing</p>
      <h1>Unlock the power of seamless billing</h1>
      {plans.map(p => (
        <div className="rounded-2xl shadow-lg hover:-translate-y-1 p-[13px]">
          <h3>{p.name}</h3>
          <p>Lorem ipsum dolor sit amet</p>
          <button className="focus:outline-none" onClick={() => {}}>Choose plan</button>
        </div>
      ))}
      <a href="#">Compare all features →</a>
      <button>Contact sales</button>
      <a href="/contact" className="outline-none focus-visible:ring-2">Talk to us</a>
    </section>
  );
}
"""), ("sample/site.css", """
button:focus { outline: none; }
a:focus { outline: none; box-shadow: 0 0 0 3px #1d4ed8; }
""")]


def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__.split("\n\n")[0],
                                epilog="Exit codes: 0 clean, 2 findings, 3 invalid input, 4 blocked.")
    p.add_argument("paths", nargs="*", help="files or directories with UI source")
    p.add_argument("--include-tests", action="store_true", help="also scan tests, stories and fixtures")
    p.add_argument("--max-raw-colors", type=int, default=12, help="distinct raw colors before TOKEN_DRIFT (default 12)")
    p.add_argument("--sample", action="store_true", help="run on a built-in example")
    p.add_argument("--output", choices=["text", "json"], default="text")
    p.add_argument("--json", action="store_true", help="shorthand for --output json")
    a = p.parse_args(argv)
    if a.json:
        a.output = "json"
    try:
        if a.sample:
            out = analyse([], sources=SAMPLE_SRC, max_raw_colors=a.max_raw_colors)
        elif a.paths:
            for x in a.paths:
                if not os.path.exists(x):
                    raise ValueError(f"path not found: {x}")
            out = analyse(a.paths, a.include_tests, a.max_raw_colors)
        else:
            p.print_usage(sys.stderr)
            print("error: give one or more paths, or --sample", file=sys.stderr)
            return 3
    except ValueError as e:
        if a.output == "json":
            print(json.dumps({"verdict": "INVALID_INPUT", "errors": [str(e)]}, indent=2))
        else:
            print(f"error: {e}", file=sys.stderr)
        return 3
    print(json.dumps(out, indent=2) if a.output == "json" else render(out))
    return EXIT[out["verdict"]]


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/rendered_audit.py (inlined — save as rendered_audit.py to run)

```python
#!/usr/bin/env python3
"""Audit a rendered-page snapshot for defects that only show up in the browser: contrast, target size, focus, clipping and reflow.

Source linters guess at what the page will look like; this reads what it did
look like. The input is a JSON snapshot taken by assets/collect_snapshot.js
(DevTools console) or assets/capture_snapshot.mjs (Playwright, with a real
keyboard focus pass), so contrast is measured on the actual background, targets
on their actual box, and focus on the actual focused style.

Findings (WCAG 2.2 Level AA unless noted)
  TEXT_CONTRAST         text below 4.5:1, or 3:1 for large text (1.4.3)                       BLOCKER
  NO_FOCUS_INDICATOR    focused control shows no visible change (2.4.7)                        BLOCKER
  FOCUS_OBSCURED        focused control entirely hidden by other content (2.4.11)              BLOCKER
  REFLOW_SCROLL         horizontal scrolling at a 320 CSS px viewport (1.4.10)                 BLOCKER
  NO_ACCESSIBLE_NAME    control with an empty computed name (4.1.2)                            BLOCKER
  TARGET_TOO_SMALL      pointer target under 24x24 CSS px without the spacing exception (2.5.8) BLOCKER
  NOT_KEYBOARD_REACHED  control never reached by a full Tab pass (2.1.1)                       HIGH
  TEXT_CLIPPED          text cut off by overflow hidden with no ellipsis                       HIGH
  PAGE_SCROLLS_X        horizontal scrolling at a wider viewport                               HIGH
  CONTRAST_UNVERIFIED   text on an image or gradient: check by eye or with a picker            WARN
  FOCUS_UNVERIFIED      focus not proven (script focus only, or not reached)                   WARN
  TRUNCATED             text truncated with an ellipsis: confirm the full value is reachable   WARN

Waive a finding the spec allows (e.g. the 2.5.8 Equivalent or Essential
exceptions) with --waivers CSV: id, code, reason. A waiver without a reason is
rejected.

Deterministic, stdlib only, no network.
"""
import argparse
import csv
import json
import math
import re
import sys

SEV_ORDER = {"BLOCKER": 0, "HIGH": 1, "WARN": 2}
EXIT = {"BLOCKED": 4, "FINDINGS": 2, "CLEAN": 0}
MIN_TARGET = 24.0


def _rgb(s):
    m = re.match(r"rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)", s or "")
    if not m:
        m2 = re.match(r"#([0-9a-fA-F]{6})$", s or "")
        if not m2:
            return None
        h = m2.group(1)
        return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))
    return tuple(float(x) for x in m.groups())


def luminance(c):
    def ch(v):
        v /= 255.0
        return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4
    r, g, b = (ch(x) for x in c)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def contrast(a, b):
    la, lb = sorted((luminance(a), luminance(b)), reverse=True)
    return (la + 0.05) / (lb + 0.05)


def is_large(px, weight):
    # 18pt = 24 CSS px; 14pt bold = 18.67 CSS px (WCAG "large scale").
    return px >= 24 or (px >= 18.66 and weight >= 700)


def _dist_point_rect(px, py, r):
    dx = max(r["x"] - px, 0, px - (r["x"] + r["w"]))
    dy = max(r["y"] - py, 0, py - (r["y"] + r["h"]))
    return math.hypot(dx, dy)


def spacing_ok(t, targets):
    """2.5.8 spacing exception: a 24 px circle centred on the target's box must not
    intersect another target, or the circle of another undersized target."""
    cx, cy = t["rect"]["x"] + t["rect"]["w"] / 2, t["rect"]["y"] + t["rect"]["h"] / 2
    for o in targets:
        if o is t:
            continue
        r = o["rect"]
        undersized = r["w"] < MIN_TARGET or r["h"] < MIN_TARGET
        if undersized:
            ox, oy = r["x"] + r["w"] / 2, r["y"] + r["h"] / 2
            if math.hypot(cx - ox, cy - oy) < MIN_TARGET:
                return False
        elif _dist_point_rect(cx, cy, r) < MIN_TARGET / 2:
            return False
    return True


def analyse(snap, waivers=None):
    if not isinstance(snap, dict) or not isinstance(snap.get("elements"), list):
        raise ValueError("not a design-qa snapshot (no 'elements' list); capture it with assets/collect_snapshot.js")
    els = snap["elements"]
    if not els:
        raise ValueError("snapshot has no elements; was the page rendered when it was captured?")
    vw = (snap.get("viewport") or {}).get("width")
    waivers = waivers or {}
    findings, used = [], set()

    def add(el_id, code, sev, msg, fix):
        key = (el_id, code)
        if key in waivers:
            used.add(key)
            return
        findings.append({"id": el_id, "code": code, "severity": sev, "message": msg, "fix": fix})

    page = snap.get("page") or {}
    if page.get("scrollWidth") and page.get("clientWidth") and page["scrollWidth"] > page["clientWidth"] + 1:
        over = page["scrollWidth"] - page["clientWidth"]
        code = "REFLOW_SCROLL" if vw and vw <= 320 else "PAGE_SCROLLS_X"
        wide = [e for e in els if e["rect"]["x"] + e["rect"]["w"] > page["clientWidth"] + 1]
        waived = [e for e in wide if (e["id"], code) in waivers]
        used.update((e["id"], code) for e in waived)
        wide = sorted((e for e in wide if e not in waived), key=lambda e: -(e["rect"]["x"] + e["rect"]["w"]))[:3]
        culprits = ", ".join(e["id"] for e in wide) or "unknown"
        if waived and not wide:
            pass  # every overflowing element carries a waiver (e.g. a data table, WCAG 1.4.10 exception)
        elif code == "REFLOW_SCROLL":
            add("page", "REFLOW_SCROLL", "BLOCKER", f"page scrolls horizontally by {over}px at {vw}px wide; widest: {culprits}",
                "Let the widest elements wrap or shrink (max-width:100%, min-width:0 on flex children, overflow-wrap:anywhere).")
        else:
            add("page", "PAGE_SCROLLS_X", "HIGH", f"page scrolls horizontally by {over}px at {vw}px wide; widest: {culprits}",
                "Find the overflowing element; it usually has a fixed width or an unbreakable string.")

    targets = [e for e in els if e.get("interactive") and not e.get("disabled")]
    pass_info = snap.get("keyboard_pass") or {}
    for e in els:
        eid = e.get("id", "?")
        if e.get("text"):
            fg, bg = _rgb(e.get("color")), _rgb(e.get("bg"))
            if e.get("bg_unknown") or not bg:
                add(eid, "CONTRAST_UNVERIFIED", "WARN", f"text '{e['text'][:40]}' sits on {e.get('bg_unknown') or 'an unknown background'}",
                    "Check the lightest and darkest point under the text with a color picker; add a scrim if it dips below the threshold.")
            elif fg and not e.get("disabled"):
                ratio = contrast(fg, bg)
                need = 3.0 if is_large(e.get("fontSize", 16), e.get("fontWeight", 400)) else 4.5
                if ratio + 1e-9 < need:
                    add(eid, "TEXT_CONTRAST", "BLOCKER",
                        f"'{e['text'][:40]}' is {ratio:.2f}:1 ({e.get('color')} on {e.get('bg')}, {e.get('fontSize')}px/{e.get('fontWeight')}); needs {need}:1",
                        "Darken the text or lighten the background until it passes; check the token, not just this element.")
        if e.get("clipped"):
            if e.get("ellipsis"):
                add(eid, "TRUNCATED", "WARN", f"'{e.get('text', '')[:40]}' is truncated with an ellipsis",
                    "Make sure the full value is reachable (title, tooltip or detail view).")
            else:
                add(eid, "TEXT_CLIPPED", "HIGH", f"'{e.get('text', '')[:40]}' is cut off by overflow hidden",
                    "Let it wrap, give the box room, or truncate deliberately with an ellipsis and a way to read the rest.")
        if not (e.get("interactive") and not e.get("disabled")):
            continue
        if not (e.get("name") or "").strip():
            add(eid, "NO_ACCESSIBLE_NAME", "BLOCKER", f"<{e.get('tag')}> has no accessible name in the rendered page",
                "Give it visible text, aria-label or aria-labelledby; icon-only buttons need a label.")
        r = e["rect"]
        if (r["w"] < MIN_TARGET or r["h"] < MIN_TARGET) and not e.get("inline") and not spacing_ok(e, targets):
            add(eid, "TARGET_TOO_SMALL", "BLOCKER",
                f"target is {r['w']:g}x{r['h']:g} CSS px and too close to its neighbours",
                "Make the hit area at least 24x24 (padding or a pseudo-element), or space targets so 24px circles do not overlap.")
        f = e.get("focus")
        if f is None:
            add(eid, "FOCUS_UNVERIFIED", "WARN", "no focus data in the snapshot",
                "Capture with assets/capture_snapshot.mjs for a real keyboard pass.")
            continue
        if f.get("how") == "not reached by Tab":
            if pass_info.get("wrapped"):
                add(eid, "NOT_KEYBOARD_REACHED", "HIGH", "a full Tab pass never reached this control",
                    "Remove tabindex=-1 or make it a native control; mouse-only controls fail WCAG 2.1.1.")
            else:
                add(eid, "FOCUS_UNVERIFIED", "WARN", "the Tab pass stopped before reaching this control",
                    "Re-run capture_snapshot.mjs with a higher --tabs.")
            continue
        if f.get("indicator") is False:
            add(eid, "NO_FOCUS_INDICATOR", "BLOCKER", f"focused <{e.get('tag')}> '{(e.get('name') or '')[:30]}' shows no visible change",
                "Add a :focus-visible outline or ring with at least 3:1 contrast against its surroundings.")
        elif f.get("indicator") is None:
            add(eid, "FOCUS_UNVERIFIED", "WARN", f"focus indicator not proven ({f.get('how', 'unknown')})",
                "Capture with assets/capture_snapshot.mjs for a real keyboard pass.")
        if f.get("obscured") is True:
            add(eid, "FOCUS_OBSCURED", "BLOCKER", "when focused, this control is entirely covered by other content",
                "Check sticky headers, cookie banners and chat widgets; add scroll-padding-top equal to the sticky header height.")

    unused = [f"{k[0]}:{k[1]}" for k in waivers if k not in used]
    groups = {}
    for f in findings:
        g = groups.setdefault((f["code"], pattern_of(f["id"])), {
            "code": f["code"], "severity": f["severity"], "pattern": pattern_of(f["id"]),
            "count": 0, "examples": [], "message": f["message"], "fix": f["fix"]})
        g["count"] += 1
        if len(g["examples"]) < 3:
            g["examples"].append(f["id"])
    findings.sort(key=lambda x: (SEV_ORDER[x["severity"]], x["code"], x["id"]))
    counts = {k: sum(1 for x in findings if x["severity"] == k) for k in SEV_ORDER}
    verdict = "BLOCKED" if counts["BLOCKER"] else ("FINDINGS" if findings else "CLEAN")
    return {"verdict": verdict, "url": snap.get("url"), "viewport": snap.get("viewport"),
            "elements": len(els), "interactive": len(targets),
            "keyboard_pass": "keyboard" if pass_info else "script-or-none",
            "counts": counts, "waived": len(used), "unused_waivers": unused,
            "groups": sorted(groups.values(), key=lambda g: (SEV_ORDER[g["severity"]], -g["count"], g["code"])),
            "findings": findings}


def pattern_of(el_id):
    """Repeated components (table rows, list items) differ only in :nth-of-type
    indices; dropping them groups 90 identical row buttons into one finding."""
    return re.sub(r":nth-of-type\(\d+\)", "", el_id)


def load_waivers(path):
    out = {}
    with open(path, newline="", encoding="utf-8-sig") as fh:
        for i, r in enumerate(csv.DictReader(fh), 2):
            r = {(k or "").strip().lower(): (v or "").strip() for k, v in r.items()}
            if not r.get("id") or not r.get("code"):
                raise ValueError(f"waivers row {i}: needs id and code")
            if not r.get("reason"):
                raise ValueError(f"waivers row {i}: a waiver needs a reason (which WCAG exception applies?)")
            out[(r["id"], r["code"].upper())] = r["reason"]
    return out


def render(out):
    vp = out.get("viewport") or {}
    lines = [f"design-qa rendered audit: {out['verdict']}  ({out.get('url')}, {vp.get('width')}x{vp.get('height')}; "
             f"{out['elements']} elements, {out['interactive']} interactive; focus data: {out['keyboard_pass']}; "
             f"{out['counts']['BLOCKER']} blocker, {out['counts']['HIGH']} high, {out['counts']['WARN']} warn; {out['waived']} waived)", ""]
    for g in out["groups"]:
        if g["count"] == 1:
            lines.append(f"[{g['severity']}] {g['code']}  {g['examples'][0]}")
            lines.append(f"    {g['message']}")
        else:
            lines.append(f"[{g['severity']}] {g['code']}  x{g['count']}  {g['pattern']}")
            lines.append(f"    e.g. {g['examples'][0]}: {g['message']}")
        lines.append(f"    fix: {g['fix']}")
    for w in out["unused_waivers"]:
        lines.append(f"[note] waiver {w} matched nothing; remove it")
    return "\n".join(lines)


SAMPLE = {
    "tool": "design-qa/collect_snapshot.js", "version": 1, "url": "http://localhost:3000/invoices",
    "viewport": {"width": 320, "height": 640}, "page": {"scrollWidth": 412, "clientWidth": 320},
    "keyboard_pass": {"reached": 3, "wrapped": True},
    "elements": [
        {"id": "h1", "tag": "h1", "interactive": False, "text": "Invoices", "rect": {"x": 16, "y": 20, "w": 288, "h": 32},
         "color": "rgb(17, 24, 39)", "bg": "rgb(255, 255, 255)", "fontSize": 28, "fontWeight": 700},
        {"id": "p.hint", "tag": "p", "interactive": False, "text": "Showing invoices from the last 30 days",
         "rect": {"x": 16, "y": 60, "w": 288, "h": 18}, "color": "rgb(156, 163, 175)", "bg": "rgb(255, 255, 255)",
         "fontSize": 14, "fontWeight": 400},
        {"id": "table.invoices", "tag": "table", "interactive": False, "text": "INV-2026-0042", "rect": {"x": 16, "y": 100, "w": 396, "h": 300},
         "color": "rgb(17, 24, 39)", "bg": "rgb(255, 255, 255)", "fontSize": 14, "fontWeight": 400},
        {"id": "td.customer", "tag": "td", "interactive": False, "text": "Northwind Traders Internatio", "clipped": True, "ellipsis": False,
         "rect": {"x": 120, "y": 140, "w": 90, "h": 20}, "color": "rgb(17, 24, 39)", "bg": "rgb(255, 255, 255)", "fontSize": 14, "fontWeight": 400},
        {"id": "button.send", "tag": "button", "interactive": True, "name": "Send", "text": "Send",
         "rect": {"x": 16, "y": 420, "w": 80, "h": 36}, "color": "rgb(255, 255, 255)", "bg": "rgb(37, 99, 235)",
         "fontSize": 14, "fontWeight": 600, "focus": {"indicator": False, "obscured": False, "how": "keyboard"}},
        {"id": "button.more", "tag": "button", "interactive": True, "name": "", "text": "",
         "rect": {"x": 97, "y": 426, "w": 20, "h": 20}, "color": "rgb(75, 85, 99)", "bg": "rgb(255, 255, 255)",
         "fontSize": 14, "fontWeight": 400, "focus": {"indicator": True, "obscured": False, "how": "keyboard"}},
        {"id": "a.export", "tag": "a", "interactive": True, "name": "Export", "text": "Export",
         "rect": {"x": 124, "y": 426, "w": 44, "h": 20}, "color": "rgb(37, 99, 235)", "bg": "rgb(255, 255, 255)",
         "fontSize": 14, "fontWeight": 400, "focus": {"indicator": True, "obscured": True, "how": "keyboard"}},
        {"id": "div.row-menu", "tag": "div", "role": "button", "interactive": True, "name": "Row actions", "text": "",
         "rect": {"x": 280, "y": 140, "w": 24, "h": 24}, "focus": {"indicator": None, "obscured": None, "how": "not reached by Tab"}},
        {"id": "section.hero > p", "tag": "p", "interactive": False, "text": "Paid on time, every time", "bg_unknown": "background image or gradient",
         "rect": {"x": 16, "y": 480, "w": 288, "h": 20}, "color": "rgb(255, 255, 255)", "bg": None, "fontSize": 16, "fontWeight": 400},
    ],
}


def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__.split("\n\n")[0],
                                epilog="Exit codes: 0 clean, 2 findings, 3 invalid input, 4 blocked.")
    p.add_argument("--snapshot", help="snapshot JSON from assets/collect_snapshot.js or capture_snapshot.mjs")
    p.add_argument("--waivers", help="CSV of allowed exceptions: id, code, reason")
    p.add_argument("--sample", action="store_true", help="run on a built-in example")
    p.add_argument("--output", choices=["text", "json"], default="text")
    p.add_argument("--json", action="store_true", help="shorthand for --output json")
    a = p.parse_args(argv)
    if a.json:
        a.output = "json"
    try:
        if a.sample:
            snap = SAMPLE
        elif a.snapshot:
            with open(a.snapshot, encoding="utf-8") as fh:
                snap = json.load(fh)
        else:
            p.print_usage(sys.stderr)
            print("error: give --snapshot FILE or --sample", file=sys.stderr)
            return 3
        out = analyse(snap, load_waivers(a.waivers) if a.waivers else None)
    except (OSError, ValueError, KeyError, TypeError) as e:
        msg = f"{type(e).__name__}: {e}" if isinstance(e, (KeyError, TypeError)) else str(e)
        if a.output == "json":
            print(json.dumps({"verdict": "INVALID_INPUT", "errors": [msg]}, indent=2))
        else:
            print(f"error: {msg}", file=sys.stderr)
        return 3
    print(json.dumps(out, indent=2) if a.output == "json" else render(out))
    return EXIT[out["verdict"]]


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/state_matrix_checker.py (inlined — save as state_matrix_checker.py to run)

```python
#!/usr/bin/env python3
"""Check that every UI surface has its required interaction states designed, built and evidenced.

Screens are reviewed in their happy state; users meet the other ones. A list
with no empty state, a form with no server-error state, or a button with no
busy state is unfinished, however good the screenshot looks. This script
derives the required states from what each surface is (its kind) and checks
the state matrix you keep for it. An unlisted state counts as missing.

Kinds and the states they require (BLOCKING states marked *)
  data_view   loading*, empty*, error*, populated, long_content
  form        default, focus_visible*, validation_error*, submitting*, success, server_error*
  action      default, hover, focus_visible*, disabled, busy*, failure*     (control that starts async work)
  control     default, hover, focus_visible*, active, disabled               (link, tab, toggle, menu item)
  media       loading, error*, populated                                     (image, video, embed)
  page        narrow_320*, wide_1440, long_content                           (whole screen layout)

Status values: DONE (needs evidence: screenshot path, story id or test name),
PARTIAL, MISSING, NA (needs a reason).

Findings
  MISSING_BLOCKING     required blocking state missing, partial or unlisted     BLOCKER
  MISSING_STATE        other required state missing, partial or unlisted        HIGH
  DONE_NO_EVIDENCE     DONE with no evidence                                     HIGH
  EVIDENCE_NOT_FOUND   evidence looks like a file path but does not exist        HIGH
  NA_NO_REASON         NA with no reason                                         HIGH
  UNKNOWN_STATE        state not in the kind's list (kept, reported)             WARN

Matrix CSV columns: surface, kind, state, status, evidence, note
Extra states per kind: --require kind:state[,kind:state]

Deterministic, stdlib only, no network.
"""
import argparse
import csv
import io
import json
import os
import sys

REQUIRED = {
    "data_view": ["loading", "empty", "error", "populated", "long_content"],
    "form": ["default", "focus_visible", "validation_error", "submitting", "success", "server_error"],
    "action": ["default", "hover", "focus_visible", "disabled", "busy", "failure"],
    "control": ["default", "hover", "focus_visible", "active", "disabled"],
    "media": ["loading", "error", "populated"],
    "page": ["narrow_320", "wide_1440", "long_content"],
}
BLOCKING = {
    "data_view": {"loading", "empty", "error"},
    "form": {"focus_visible", "validation_error", "submitting", "server_error"},
    "action": {"focus_visible", "busy", "failure"},
    "control": {"focus_visible"},
    "media": {"error"},
    "page": {"narrow_320"},
}
WHY = {
    "loading": "users see a blank or frozen screen while data arrives (Nielsen heuristic 1, visibility of system status)",
    "empty": "first-run and zero-result screens are where users decide what to do next",
    "error": "the request will fail sometimes; without this state the screen lies or breaks",
    "validation_error": "users need to know which field is wrong and how to fix it (heuristic 9)",
    "server_error": "a failed submit must keep the input and say what to do next",
    "submitting": "without it users double-submit",
    "busy": "without it users click again or think nothing happened",
    "failure": "the action will fail sometimes; say so and offer a retry",
    "focus_visible": "keyboard users cannot see where they are (WCAG 2.4.7)",
    "narrow_320": "content must reflow at 320 CSS px without horizontal scrolling (WCAG 1.4.10)",
}
STATUSES = {"DONE", "PARTIAL", "MISSING", "NA"}
SEV_ORDER = {"BLOCKER": 0, "HIGH": 1, "WARN": 2}
EXIT = {"BLOCKED": 4, "FINDINGS": 2, "COMPLETE": 0}


def _looks_like_path(s):
    return ("/" in s or "\\" in s) and os.path.splitext(s)[1].lower() in {
        ".png", ".jpg", ".jpeg", ".webp", ".gif", ".mp4", ".webm", ".pdf", ".json", ".html"}


def analyse(text, extra=None, evidence_root=None):
    rows = list(csv.DictReader(io.StringIO(text)))
    if not rows:
        raise ValueError("matrix is empty")
    need = {"surface", "kind", "state", "status"}
    missing_cols = need - set(k.strip().lower() for k in rows[0].keys() if k)
    if missing_cols:
        raise ValueError(f"missing columns: {', '.join(sorted(missing_cols))}")
    required = {k: list(v) for k, v in REQUIRED.items()}
    for item in extra or []:
        kind, _, state = item.partition(":")
        if kind not in required or not state:
            raise ValueError(f"bad --require entry '{item}' (use kind:state, kind in {', '.join(REQUIRED)})")
        required[kind].append(state)

    surfaces, errors = {}, []
    for i, r in enumerate(rows, 2):
        r = {(k or "").strip().lower(): (v or "").strip() for k, v in r.items()}
        kind, status = r["kind"].lower(), r["status"].upper()
        if kind not in required:
            errors.append(f"row {i}: unknown kind '{r['kind']}' (use {', '.join(REQUIRED)})")
            continue
        if status not in STATUSES:
            errors.append(f"row {i}: unknown status '{r['status']}' (use DONE, PARTIAL, MISSING, NA)")
            continue
        s = surfaces.setdefault(r["surface"], {"kind": kind, "states": {}})
        if s["kind"] != kind:
            errors.append(f"row {i}: surface '{r['surface']}' listed as both {s['kind']} and {kind}")
            continue
        s["states"][r["state"].lower()] = {"status": status, "evidence": r.get("evidence", ""), "note": r.get("note", "")}
    if errors:
        raise ValueError("; ".join(errors[:10]))

    findings, coverage = [], []
    for name, s in surfaces.items():
        kind, states = s["kind"], s["states"]
        done = 0
        for st in required[kind]:
            row = states.get(st)
            status = row["status"] if row else "UNLISTED"
            if status == "DONE":
                done += 1
                ev = row["evidence"]
                if not ev:
                    findings.append(_f(name, st, "DONE_NO_EVIDENCE", "HIGH", "marked DONE with no evidence",
                                       "Link a screenshot, story id or test that shows this state."))
                elif evidence_root and _looks_like_path(ev) and not os.path.exists(os.path.join(evidence_root, ev)):
                    findings.append(_f(name, st, "EVIDENCE_NOT_FOUND", "HIGH", f"evidence '{ev}' not found under {evidence_root}",
                                       "Fix the path or capture the screenshot."))
            elif status == "NA":
                done += 1
                if not (row["note"] or row["evidence"]):
                    findings.append(_f(name, st, "NA_NO_REASON", "HIGH", "marked NA with no reason",
                                       "Say why this state cannot occur (e.g. data is static and bundled)."))
            else:
                blocking = st in BLOCKING.get(kind, set())
                why = WHY.get(st, "required for this kind of surface")
                findings.append(_f(name, st, "MISSING_BLOCKING" if blocking else "MISSING_STATE",
                                   "BLOCKER" if blocking else "HIGH", f"{status.lower()}: {why}",
                                   "Design and build the state, then add evidence to the matrix."))
        for st in states:
            if st not in required[kind]:
                findings.append(_f(name, st, "UNKNOWN_STATE", "WARN", f"'{st}' is not a required {kind} state",
                                   "Fine if intentional; check for a typo of a required state."))
        coverage.append({"surface": name, "kind": kind, "done": done, "required": len(required[kind]),
                         "pct": round(100 * done / len(required[kind]))})
    findings.sort(key=lambda f: (SEV_ORDER[f["severity"]], f["surface"], f["state"]))
    counts = {k: sum(1 for f in findings if f["severity"] == k) for k in SEV_ORDER}
    total_req = sum(c["required"] for c in coverage)
    total_done = sum(c["done"] for c in coverage)
    verdict = "BLOCKED" if counts["BLOCKER"] else ("FINDINGS" if counts["HIGH"] or counts["WARN"] else "COMPLETE")
    return {"verdict": verdict, "surfaces": len(surfaces), "coverage_pct": round(100 * total_done / total_req),
            "counts": counts, "coverage": coverage, "findings": findings}


def _f(surface, state, code, sev, msg, fix):
    return {"surface": surface, "state": state, "code": code, "severity": sev, "message": msg, "fix": fix}


def render(out):
    lines = [f"design-qa state matrix: {out['verdict']}  ({out['surfaces']} surfaces, {out['coverage_pct']}% of required states covered; "
             f"{out['counts']['BLOCKER']} blocker, {out['counts']['HIGH']} high, {out['counts']['WARN']} warn)", ""]
    for c in out["coverage"]:
        lines.append(f"  {c['surface']:<28} {c['kind']:<10} {c['done']}/{c['required']}  {c['pct']}%")
    lines.append("")
    for f in out["findings"]:
        lines.append(f"[{f['severity']}] {f['code']}  {f['surface']} :: {f['state']}")
        lines.append(f"    {f['message']}")
        lines.append(f"    fix: {f['fix']}")
    return "\n".join(lines)


SAMPLE = """surface,kind,state,status,evidence,note
Invoices list,data_view,loading,DONE,shots/invoices-loading.png,
Invoices list,data_view,empty,MISSING,,
Invoices list,data_view,error,PARTIAL,,toast only; table stays blank
Invoices list,data_view,populated,DONE,shots/invoices.png,
New invoice,form,default,DONE,story:InvoiceForm/Default,
New invoice,form,focus_visible,DONE,,
New invoice,form,validation_error,DONE,story:InvoiceForm/Invalid,
New invoice,form,submitting,DONE,story:InvoiceForm/Submitting,
New invoice,form,success,DONE,story:InvoiceForm/Saved,
Send invoice,action,default,DONE,story:SendButton/Default,
Send invoice,action,hover,DONE,story:SendButton/Hover,
Send invoice,action,focus_visible,DONE,story:SendButton/Focus,
Send invoice,action,disabled,NA,,
Send invoice,action,busy,DONE,story:SendButton/Sending,
Send invoice,action,failure,MISSING,,
Customer avatar,media,loading,NA,,initials render synchronously
Customer avatar,media,error,DONE,story:Avatar/BrokenImage,
Customer avatar,media,populated,DONE,story:Avatar/Photo,
Invoices page,page,narrow_320,DONE,shots/invoices-320.png,
Invoices page,page,wide_1440,DONE,shots/invoices-1440.png,
Invoices page,page,long_content,DONE,shots/invoices-500-rows.png,
"""


def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__.split("\n\n")[0],
                                epilog="Exit codes: 0 complete, 2 findings, 3 invalid input, 4 blocked.")
    p.add_argument("--matrix", help="state matrix CSV (surface,kind,state,status,evidence,note)")
    p.add_argument("--require", action="append", default=[], help="extra required state, kind:state (repeatable)")
    p.add_argument("--evidence-root", help="check that file-path evidence exists under this directory")
    p.add_argument("--sample", action="store_true", help="run on a built-in example")
    p.add_argument("--output", choices=["text", "json"], default="text")
    p.add_argument("--json", action="store_true", help="shorthand for --output json")
    a = p.parse_args(argv)
    if a.json:
        a.output = "json"
    try:
        extra = [x for item in a.require for x in item.split(",") if x]
        if a.sample:
            text = SAMPLE
        elif a.matrix:
            with open(a.matrix, newline="", encoding="utf-8-sig") as fh:
                text = fh.read()
        else:
            p.print_usage(sys.stderr)
            print("error: give --matrix FILE or --sample", file=sys.stderr)
            return 3
        out = analyse(text, extra, a.evidence_root)
    except (OSError, ValueError) as e:
        if a.output == "json":
            print(json.dumps({"verdict": "INVALID_INPUT", "errors": [str(e)]}, indent=2))
        else:
            print(f"error: {e}", file=sys.stderr)
        return 3
    print(json.dumps(out, indent=2) if a.output == "json" else render(out))
    return EXIT[out["verdict"]]


if __name__ == "__main__":
    sys.exit(main())
```
