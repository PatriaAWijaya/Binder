---
name: book-to-skill
description: "Use when turning a book, docs folder or spec collection (PDF, EPUB, DOCX, HTML, Markdown) into an agent skill, before summarizing it by hand. Extracts with extract_document.py, compiles chapters, glossary and cheatsheet, validates with book_skill_validator.py and enforces a rights gate."
license: MIT
metadata:
  version: 1.0.0
  author: Alireza Rezvani
  category: engineering
  updated: 2026-08-05
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined further down as a section with the same name — read that section when the text says to read the file. Nothing was removed; only the file references were rewritten to point at the sections. To run a command that names an inlined file, save that section to the same relative path first.

Inlined files:
- `references/conversion_workflow.md`
- `references/document_extraction_pipeline.md`
- `references/knowledge_extraction_canon.md`
- `references/progressive_disclosure_budgets.md`
- `references/rights_and_provenance.md`
- `assets/chapter_template.md`
- `assets/cheatsheet_template.md`
- `assets/master_skill_template.md`
- `scripts/book_skill_validator.py`
- `scripts/book_to_skill/__init__.py`
- `scripts/book_to_skill/config.py`
- `scripts/book_to_skill/dependencies.py`
- `scripts/book_to_skill/exceptions.py`
- `scripts/book_to_skill/parsers/__init__.py`
- `scripts/book_to_skill/parsers/calibre.py`
- `scripts/book_to_skill/parsers/docx.py`
- `scripts/book_to_skill/parsers/epub.py`
- `scripts/book_to_skill/parsers/html_text.py`
- `scripts/book_to_skill/parsers/pdf.py`
- `scripts/book_to_skill/parsers/rtf.py`
- `scripts/book_to_skill/parsers/text.py`
- `scripts/book_to_skill/sanitize.py`
- `scripts/book_to_skill/utils.py`
- `scripts/book_to_skill/zip_safety.py`
- `scripts/extract_document.py`
- `scripts/skill_plugin_emitter.py`
- `scripts/token_budget_estimator.py`

Some scripts import sibling modules from this skill (book_skill_validator, book_to_skill) — save the scripts together in one folder before running them.

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.



References to other skills (paths starting with `../` or naming another skill) are left as written; they resolve to that skill's own staged file in the catalog.


# Book-to-Skill Converter

Turn written knowledge into an agent skill by extracting **structure**, not summaries.

A book is crystallized expertise: frameworks, principles, techniques that took years to
develop. Read once, forgotten. The workarounds all fail — PDF search returns page numbers
instead of answers, an agent handed the raw file hallucinates or drowns, reading notes rot.
This skill compiles a source into a knowledge base the agent loads on demand: a small
resident core, one chapter file at a time, and never the whole book again.

**What it produces:**

| File | Contents | Budget |
|------|----------|--------|
| `SKILL.md` | Core frameworks + chapter index + topic index | < 4,000 tokens (resident) |
| `chapters/chNN-*.md` | One summary per chapter | 800–3,000 tokens, on demand |
| `glossary.md` | Every significant term, alphabetized, with chapter | < 1,500 tokens |
| `patterns.md` | Techniques and design patterns with trade-offs | < 2,000 tokens |
| `cheatsheet.md` | Decision rules, thresholds, trade-off matrices | < 1,200 tokens |

**Beyond books:** anything referenced often enough to be worth memorizing — internal
documentation, brand systems, standards, specs, research clusters, a folder of RFCs.

---

## Philosophy

**Extract structure, not summaries.** A skill is not a book report. It is a toolkit of
named frameworks, actionable principles, step-by-step techniques, anti-patterns, and the
author's voice.

**Preserve the author's precision.** Framework names are interfaces. "The 5 Whys" is not
interchangeable with "ask why a few times" — the exact formulation is what makes lookup work.

**Layer depth appropriately.** A thin book gets a thin skill. A book with fifteen frameworks
gets chapter files and a real topic index.

**Never reproduce the source at length.** These are structured notes. Synthesize, compress,
name — do not copy passages. See the `references/rights_and_provenance.md` section below.

---

## Modes

| Mode | Trigger | Runs |
|------|---------|------|
| **1. Full conversion** (default) | One or more paths, no special instruction | Steps 0–10 |
| **2. Analyze only** | "analyze", "just extract", "let me review first" | Steps 0–3, then stop with an extraction report |
| **3. Generate from analysis** | User supplies prior analysis notes | Steps 4–10 |
| **4. Update / fold-in** | New sources + an existing compiled skill | Steps 0–2, then the Update Workflow |
| **5. Package as plugin** | "make it a plugin", "add it to the repo" | Step 11 |

Mode 5 is this repository's addition. Upstream stops at a bare folder in a personal skills
home; Step 11 wraps that folder in a plugin package other skills and agents can route to.

---

## Hard rules

1. **Never convert a source the user cannot show you.** No web-scraping a book, no
   reconstructing a title from memory. This tool converts files that are already on disk.
2. **Pre-flight the cost before generating** (Step 2.5). Generation is the expensive part;
   the user approves it with numbers in front of them.
3. **Never dump a large source into context.** Over ~50k tokens, probe with `grep`/`sed`
   and bounded reads (Step 2.6). Re-reading a 200-page book once per chapter costs more
   than everything else in this workflow combined.
4. **Validate before anyone loads it** (Step 9.5). A generated skill is untrusted text that
   an agent will later read as instructions.
5. **Never widen the generated skill's authority.** Generated frontmatter carries `name` and
   `description` only — no `allowed-tools`, no model-invocation flags.
6. **Rights before redistribution.** Compiled notes from a copyrighted work are personal
   study notes. Packaging one as a shareable plugin requires a stated basis (Step 11).
7. **State what the skill does not cover.** Every compiled skill's Scope section names its
   boundary, so the agent says "the source doesn't cover this" instead of improvising.

---

## Pipeline

```
extract_document.py  →  analyze  →  chapter files  →  supporting files  →  SKILL.md
      (Step 2)          (Step 3)      (Step 7)          (Step 8)          (Step 9)
                                                                              ↓
                                       skill_plugin_emitter.py  ←  book_skill_validator.py
                                              (Step 11)                  (Step 9.5)
```

All four tools live in `scripts/` and run on the standard library alone.

---

## Run it

```bash
SKILL_ROOT=engineering/book-to-skill/skills/book-to-skill
SKILLS_HOME=~/.claude/skills        # Step 5 picks this; see the workflow reference
WORKDIR=$(mktemp -d)                # or omit --workdir and capture the path it prints
SLUG=<author-lastname>-<concept>

# 1. extract → $WORKDIR/full_text.txt + metadata.json
#    --mode technical when tables, code or formulas carry meaning
python3 the `scripts/extract_document.py` section below" <paths> --mode text --workdir "$WORKDIR"

# 2. pre-flight: is this worth converting at all? Wait for approval before generating.
python3 the `scripts/token_budget_estimator.py` section below" --full-text "$WORKDIR/full_text.txt"

# 3. generate — the agent's work: chapters/, glossary, patterns, cheatsheet, SKILL.md

# 4. gate — errors block. Fix and re-run; never rewrite around a finding.
python3 the `scripts/book_skill_validator.py` section below" "$SKILLS_HOME/$SLUG"
python3 the `scripts/token_budget_estimator.py` section below" --skill-dir "$SKILLS_HOME/$SLUG"

# 5. optional: wrap as a claude-skills plugin so the library can route to it
python3 the `scripts/skill_plugin_emitter.py` section below" --skill-dir "$SKILLS_HOME/$SLUG" \
    --dest ./engineering --source-note "<Title> by <Author>" --dry-run
```

Every path above is a real variable, not a placeholder: run the block as written (with
`<paths>` and `$SLUG` filled in) and it works end to end. Without `--workdir` the extractor
creates a private temp directory and prints it — capture that instead.

the `scripts/extract_document.py` section below --check reports which extractors are installed and prints the install
command for what is missing. Every tool supports `--help`, `--sample` and `--output json`.

**The full step-by-step procedure — what to ask at each step, the file templates, the
per-chapter budget matrix, and the update/fold-in workflow — is in
the `references/conversion_workflow.md` section below. Read it before
running a conversion.** Summary of the eleven steps:

| Step | Does |
|------|------|
| 0–1 | Scope check; resolve paths; detect an update/fold-in against an existing skill |
| 1.5 | Ask content type → `BOOK_TYPE` (technical vs. text), which picks the extractor |
| 2 | Extract → `full_text.txt` + `metadata.json` |
| 2.5 | Pre-flight cost estimate and worth-converting verdict — **wait for approval** |
| 2.6 | Over ~50k tokens, probe with `grep`/`sed` instead of reading the source |
| 3 | Analyze structure (title, author, chapters, themes). Mode 2 stops here. |
| 4 | Ask purpose → `DEPTH` (reference vs. study). Never ask a second budget question. |
| 5 | Skill name and destination root; offer update / overwrite / rename on a collision |
| 6–8 | Create the structure; write chapter files; write glossary, patterns, cheatsheet |
| 9 | Write the master `SKILL.md` — under 4,000 tokens, indexes intact |
| 9.5 | Validate. Errors block. |
| 10 | Clean up the workdir and report |
| 11 | Optionally package as a plugin, behind the rights gate |

## Validator findings worth knowing

| Rule | Means |
|------|-------|
| `index.dead_link` | The chapter index links a file that was never written |
| `index.topic_dangling` | A topic points at a chapter that does not exist |
| `budget.over_cap` on SKILL.md | Compaction will truncate the indexes — navigation is the first thing lost |
| `unicode.invisible` | Extraction should have stripped this; investigate the source |
| `frontmatter.allowed_tools` | The generated skill is trying to grant itself tool authority |

Safety-family warnings are deliberately broad — a source about prompt injection legitimately
trips them. Read each in context; do not auto-silence them.

## Forcing-question library

Walk these one at a time, with a recommended answer, before running a conversion.

1. **"Is this source worth converting, or should I just read it?"**
   *Recommended:* convert when it is > 3× the compiled skill's size **and** you will return
   to it. One-shot reads are cheaper unconverted. (Step 2.5 verdict.)

2. **"Reference or study?"**
   *Recommended:* reference, unless you intend to internalize the author's reasoning. Study
   depth roughly doubles generation cost and is only worth it with real worked examples.
   (Step 4.)

3. **"Technical or text?"**
   *Recommended:* technical only when tables, code, or formulas carry meaning. Docling costs
   ~1.5s/page; picking it for a prose book buys nothing. (Step 1.5.)

4. **"What will you actually ask this skill?"**
   *Recommended:* name three real questions before generating. They tell you what belongs in
   Core Frameworks and what the topic index must resolve. A skill nobody queries is a
   summary nobody reads.

5. **"Do you have the right to redistribute this?"**
   *Recommended:* assume not. Keep it local unless the source is public-domain, openly
   licensed, your organisation's own documentation, or you have written permission.
   (Step 11 rights gate.)

6. **"Does this belong beside an existing skill?"**
   *Recommended:* check for an existing compiled skill on the same subject first — folding
   new sources into one skill (Mode 4) beats two skills that half-cover a topic and give
   the agent no way to choose. (Step 0.)

---

## References

- the `references/conversion_workflow.md` section below — **the full procedure**: Steps 0–11, the file
  templates, the per-chapter budget matrix, and the update/fold-in workflow
- the `references/knowledge_extraction_canon.md` section below — why structure beats summary; the extraction
  taxonomy; what makes a framework survive compression
- the `references/progressive_disclosure_budgets.md` section below — where the token budgets come from and
  what breaks when they are exceeded
- the `references/document_extraction_pipeline.md` section below — per-format extractor chains, fallbacks,
  and the failure modes that produce silently bad text
- the `references/rights_and_provenance.md` section below — copyright posture, the rights gate, and what
  provenance a compiled skill must carry

## Related skills

- **`engineering/write-a-skill`** — authoring a skill from your own expertise. Use that when
  the knowledge is in your head; use this when it is in a document.
- **`engineering/skill-security-auditor`** — full security audit of a skill package. Step 9.5
  is the converter's own gate; the auditor is the repo-wide one.
- **`engineering/llm-wiki`** — an incrementally-grown, interlinked vault across many sources.
  This skill compiles one bounded source set into one skill.

---

*Adapted from [virgiliojr94/book-to-skill](https://github.com/virgiliojr94/book-to-skill) (MIT).
See `../../README.md` for the full list of deviations.*

## references/conversion_workflow.md (inlined)

# Conversion Workflow — Steps 0 through 11

The full step-by-step procedure. `SKILL.md` carries the shape, the hard rules and the
commands; this file carries the detail: what to ask at each step, the exact templates, the
per-chapter budget matrix, and the update/fold-in procedure.

Read it when running a conversion. `$SKILL_ROOT` below is this skill's folder
(`engineering/book-to-skill/skills/book-to-skill`); `$SKILLS_HOME` is the destination
skill root chosen in Step 5. File templates also ship under `assets/`:
`chapter_template.md`, `master_skill_template.md`, `cheatsheet_template.md`. Modes 2 (analyze only) and 3 (generate from prior
analysis) skip steps as noted in `SKILL.md`.

---

## Step 0 — Scope check

With no arguments, stop and say:

> `book-to-skill <path-to-document-folder-or-glob>... [skill-name-slug]`

Then parse the invocation:
- Every argument that is an existing file, folder, or matching glob → `INPUT_PATHS`.
- A trailing argument that matches no path and looks like a slug (lowercase, hyphens) →
  `SKILL_NAME`.
- Any input path that is itself a compiled skill (has `SKILL.md` **and** `chapters/`), or a
  `SKILL_NAME` that already exists in `SKILLS_HOME` → **Mode 4**.

---

## Step 1 — Validate input

At least one supported file must resolve: `.pdf .epub .docx .txt .md .markdown .rst .adoc
.html .htm .rtf .mobi .azw .azw3`. Expand folders and globs. Nothing supported → stop with
a clear error naming what was searched.

---

## Step 1.5 — Content type

Ask once:

> What kind of content is this?
> 1. **Technical** — code blocks, tables, formulas, diagrams
> 2. **Text-heavy** — mostly prose
> 3. **Not sure** — I'll use the fast path and warn you if quality looks thin

Option 1 → `BOOK_TYPE=technical`; options 2 and 3 → `BOOK_TYPE=text`.

Technical mode uses Docling for layout-aware extraction where installed (~1.5s/page —
say so before starting a long run). Text mode uses the fastest suitable extractor per format.

---

## Step 2 — Extract

```bash
SKILL_ROOT="<this skill folder>"
python3 "$SKILL_ROOT/scripts/extract_document.py" $INPUT_PATHS --mode "$BOOK_TYPE"
```

Writes to a **fresh private working directory** (0700, owner-only artifacts) whose path
the tool prints on completion and stores in `metadata.json` as `output_text`. Capture it:

```bash
WORKDIR=$(dirname "$(python3 "$SKILL_ROOT/scripts/extract_document.py" $INPUT_PATHS \
    --mode "$BOOK_TYPE" | awk '/Text ->/ {print $3}')")
```

Pass `--workdir` (or set `BOOK_SKILL_WORKDIR`) when you want a stable location instead;
an explicit path is symlink-checked and mode-restricted before anything is written.
The directory contains:
- `full_text.txt` — combined text, per-source banners, invisible Unicode stripped
- `metadata.json` — sizes, token estimate, chapters detected, ToC present

Useful flags: `--check` reports which extractors are installed and prints the install command
for what is missing; `--workdir` relocates the output; `--output json` prints the metadata.

Nothing is installed unless you pass `--install-missing yes`. Every format degrades to a
stdlib parser except MOBI/AZW/AZW3, which need Calibre's `ebook-convert` on PATH.

---

## Step 2.5 — Pre-flight cost estimate

```bash
python3 "$SKILL_ROOT/scripts/token_budget_estimator.py" \
    --full-text "$WORKDIR/full_text.txt"
```

Present the estimate and **wait for approval**:

```
📖 Sources: <N>  |  Pages ~<N>  |  Words ~<N>  |  Tokens ~<N>K
💰 Input (reading + prompts) ~<N>K   Output (generated files) ~<N>K
   Cost: multiply by your model's current per-1M input/output rates — quote today's
   rate and label it an estimate. Never hardcode a price.
⏱  Estimated time: ~<N> minutes
➡  Proceed? (or say "analyze only" to preview first)
```

Estimating: input ≈ `estimated_tokens` × 1.3; output ≈ chapters × per-chapter budget +
4,000 (SKILL.md) + 4,500 (glossary + patterns + cheatsheet). Per-chapter midpoint: `text`
≈ 1,000, `technical` ≈ 1,800 — the Step 7 matrix refines it once `DEPTH` is known.

The estimator prints a **verdict**. If the source is smaller than ~3× the compiled skill,
say so and recommend handing the agent the document instead. Converting a 20-page memo is
strictly worse than reading it.

---

## Step 2.6 — Large sources (> 50k tokens)

Treat `full_text.txt` as a queryable corpus, not a single read.

```bash
wc -w "$FULL_TEXT"                                          # size before any read
grep -n -E "^\s*(Chapter|CHAPTER)\s+[0-9]+" "$FULL_TEXT"    # chapter offsets
sed -n '<start>,<end>p' "$FULL_TEXT"                        # pull one chapter
grep -c -i "westrum\|dora" "$FULL_TEXT"                     # verify before claiming
```

Prefer `Read(offset=…, limit=…)` over an unbounded read. A 200-page book is ~75k tokens;
re-reading it once per chapter across 28 chapters costs ~2M input tokens. Under 50k tokens,
a single read is fine.

---

## Step 3 — Analyze structure

Read the first ~8,000 characters to identify title, author(s), chapter structure, core themes,
and domain. Read the ToC block if present to map every chapter.

**Mode 2 stops here** with an extraction report:

```
## Extraction Report — <Title>
### Author's Core Frameworks     - **<Name>**: what it is, when to apply
### Key Principles               - <Principle>: actionable rule
### Techniques & Methods         - <Technique>: steps
### Anti-patterns                - <What to avoid>: why it fails
### Suggested Skill Name         `{author-lastname}-{core-concept}`
### Chapters Detected            | # | Title | Main Frameworks |
```

---

## Step 4 — Purpose (full conversion only)

> What should this skill help you do?
> 1. Apply the author's frameworks while working
> 2. Think with the author's mental models
> 3. Reference specific chapters and concepts
> 4. All of the above

Derive `DEPTH` — do **not** ask a second question:
- Only 3 → `DEPTH=reference` (lean, fast-lookup chapters)
- Includes 1, 2, or 4 → `DEPTH=study` (worked examples and reasoning)

Modes 2 and 3 skip this step: default `DEPTH=study`.

---

## Step 5 — Name and destination

If `SKILL_NAME` was given, use it. Otherwise offer two and let the user pick:
- **author-concept**: `{author-lastname}-{core-concept}` — `cialdini-influence`
- **title**: `designing-data-intensive-apps`

Prefer author-concept when the source has a strong methodological identity.

Choose `SKILLS_HOME`:

| Host | Personal root (probe in order) | Project-local |
|------|-------------------------------|---------------|
| **Claude Code** | `~/.claude/skills` | `.claude/skills` |
| **GitHub Copilot CLI** | `~/.copilot/skills` → `~/.agents/skills` | `.github/skills` → `.agents/skills` |
| **Amp** | `~/.agents/skills` → `~/.config/agents/skills` | `.agents/skills` |

Exactly one candidate exists → use it. None exist → ask which to create; never silently pick.
Heading for a repo plugin (Step 11) → generate into a temp folder and let the emitter place it.

If `$SKILLS_HOME/<slug>/` already exists, offer: **update** (Mode 4), **overwrite**, or
**rename**.

---

## Step 6 — Create the structure

```bash
mkdir -p "$SKILLS_HOME/<slug>/chapters"
```

---

## Step 7 — Chapter summaries

**Per-chapter budget** — scales with type and depth:

| | `DEPTH=reference` | `DEPTH=study` |
|---|---|---|
| `BOOK_TYPE=text` | 800–1,200 tokens | 1,000–1,800 tokens |
| `BOOK_TYPE=technical` | 1,200–1,800 tokens | 2,000–3,000 tokens |

Targets, not caps. A dense chapter runs over; a thin one runs under. Density beats length —
never pad to hit a number. Chapters load on demand, so a bigger chapter only costs when read.

**`DEPTH=study` is earned with content, not a bigger number.** The template below lands a
dense prose chapter around 700–900 tokens on its own. To reach study depth honestly, add:
- **One worked example or artifact** under `## Worked Example` — the sample document, the
  dialogue, the filled-in template, the decision walked end to end. This is the single
  biggest lever and the main thing a learner returns for.
- **Expanded "How"** for each framework — explicit steps or criteria, not a one-liner.
- **A "why it works / failure mode" note** on the top one or two frameworks.

A chapter with no worked example lands below the floor and says so in its Core Idea. Padding
is worse than a short chapter.

Write `chapters/ch<NN>-<slug>.md`:

```markdown
# Chapter N: <Full Title>

## Core Idea
<1–2 sentences: the single most important thing this chapter teaches>

## Frameworks Introduced
- **<Framework Name>**: <exact formulation — the author's naming>
  - When to use: <specific situation>
  - How: <steps or criteria>

## Key Concepts
- **<Term>**: <precise one-sentence definition>          (5–10 terms)

## Mental Models
<2–4 thinking tools, written as "Use X when Y" or "Think of X as Y">

## Anti-patterns
- **<What to avoid>**: <why it fails>

## Code Examples          *(technical only — omit for text)*
## Reference Tables       *(technical only — reproduce comparison/decision tables)*
## Worked Example         *(DEPTH=study only — reconstruct compactly, never copy at length)*

## Key Takeaways
1. <Actionable insight>                                   (3–7 items)

## Connects To
- **Ch N**: <why it relates>
- **<Concept>**: <external standard or idea it connects with>
```

Emphasis by type: `technical` prioritizes Code Examples, Reference Tables, and exact syntax;
`text` prioritizes Frameworks, Mental Models, and Key Takeaways, omitting empty sections.

---

## Step 8 — Supporting files

**`glossary.md`** — every significant term, alphabetically sorted, `**Term** — definition (Ch N)`.

**`patterns.md`** — every concrete technique, algorithm, or design pattern:
`## Pattern Name` / `**When to use**` / `**How**` / `**Trade-offs**`.

**`cheatsheet.md`** — the most differentiated layer. Anyone can grep a glossary for a term;
the cheatsheet captures the author's *judgment*. Prioritize in order:

1. **Decision rules** — "When X, do Y, because Z"
2. **Decision trees** — nested bullets or a small table, for branching choices
3. **Trade-off matrices** — options scored on the dimensions the author cares about
4. **Thresholds and defaults** — the specific numbers the author commits to
5. **Tells and smells** — fast heuristics for recognizing a situation

Avoid bare term→definition rows (that is the glossary) and prose paragraphs (that is the
chapters). Every line helps the reader *decide* something. One printed page kept beside you.

---

## Step 9 — Master SKILL.md

**Under 4,000 tokens. Compaction truncates from the end — most important content first.**

```markdown
---
name: <slug>
description: "Knowledge base from \"<Full Title>\" by <Author(s)>. Use when applying
  <author>'s frameworks for <3–6 key topics>, studying the book, or referencing its concepts."
---

# <Full Title>
**Author**: <Author(s)> | **Pages**: ~<N> | **Chapters**: <N> | **Generated**: <YYYY-MM-DD>

## How to Use This Skill
- **No argument** — load core frameworks
- **A topic** — I resolve it through the topic index and read that chapter
- **`chNN`** — I load that chapter
- **"what chapters do you have?"** — the full index

## Core Frameworks & Mental Models
<~2,000 tokens. The author's most important named frameworks, exact names preserved.
 Write as "Use X when Y", "Prefer X over Y because Z". A toolkit, not a summary.>

## Chapter Index
| # | Title | Key Frameworks |
|---|-------|----------------|
| [ch01](chapters/ch01-<slug>.md) | <Title> | <framework>, <framework> |

## Topic Index
<Alphabetical. Major terms → the chapters covering them.>
- **<Term>** → ch<N>[, ch<N>]

## Supporting Files
- [glossary.md](glossary.md) · [patterns.md](patterns.md) · [cheatsheet.md](cheatsheet.md)

## Scope & Limits
Covers this source only. For hands-on implementation, combine with project-specific tools.
For topics beyond it, say so rather than improvising.
```

Frontmatter carries `name` and `description` only. No `allowed-tools`, ever (hard rule 5).

---

## Step 9.5 — Validate

```bash
python3 "$SKILL_ROOT/scripts/book_skill_validator.py" "$SKILLS_HOME/<slug>"
python3 "$SKILL_ROOT/scripts/token_budget_estimator.py" --skill-dir "$SKILLS_HOME/<slug>"
```

The validator runs four families — frontmatter, safety, budget, index. **Errors block.**
Fix them and re-run; do not silently rewrite around a finding. Warnings are review prompts:
safety rules are deliberately broad, and a book about prompt injection legitimately trips them.

Common errors and what they mean:

| Rule | Meaning |
|------|---------|
| `index.dead_link` | The chapter index links a file that was never written |
| `index.topic_dangling` | A topic points at a chapter that does not exist |
| `budget.over_cap` on SKILL.md | Compaction will truncate the indexes — the navigation is the first thing lost |
| `unicode.invisible` | Extraction should have stripped this; investigate the source |
| `frontmatter.allowed_tools` | The generated skill is trying to grant itself tool authority |

---

## Step 10 — Clean up and report

Remove the workdir, then report:

```
✅ Skill created: $SKILLS_HOME/<slug>/
📚 <Title> — <Author>   📄 ~<N> pages | <N> chapters

  SKILL.md      core frameworks + indexes   ~<N> tokens (resident)
  chapters/     <N> summaries               ~<N> each, ~<N> total (on demand)
  glossary.md / patterns.md / cheatsheet.md ~<N> tokens

Usage:
  <slug>                 → core frameworks
  <slug> about <topic>   → resolve topic, read one chapter
  <slug> ch<N>           → one chapter summary

Reload: Claude Code — restart the session · Copilot CLI — /skills reload · Amp — restart
```

---

## Step 11 — Package as a claude-skills plugin *(this repo's addition)*

A folder in `~/.claude/skills/` is invisible to this library — no manifest, no agent, no
command, no marketplace entry. To let the rest of the repo route to it:

```bash
python3 "$SKILL_ROOT/scripts/skill_plugin_emitter.py" \
    --skill-dir "$SKILLS_HOME/<slug>" \
    --dest ./engineering --domain engineering \
    --source-note "<Full Title> by <Author>" --dry-run
```

Emits `<domain>/<slug>/` with `.claude-plugin/plugin.json`, `README.md`,
`agents/cs-<slug>.md`, `commands/cs-<slug>.md`, and the compiled skill under
`skills/<slug>/`, then prints the marketplace entry to register. Drop `--dry-run` to write.

**Rights gate.** The emitter defaults to `--distribution local`, which records
`source.cleared_for_distribution: false` in `.claude-plugin/authoring-notes.json`.
`--distribution shareable` **refuses** unless `--rights` names a basis:
`public-domain`, `open-license`, `internal-docs`, or `author-permission`. Fair use is
deliberately not an option — it is a defence, not a licence, and not this tool's call.

**Attribution is yours to add, by hand, when the source is someone else's work.** The emitter
writes a `source` block — how the skill was built — because that is all it can know; it has
`--source-note` free text and a rights basis, not an upstream URL, author or licence, and a
half-filled `attribution` block is worse than none. So when `--rights` is anything but
`internal-docs`, add an `attribution` block beside it in `authoring-notes.json`
(`derived_from`, `original_author`, `original_license`, `original_copyright`,
`derivation_note` — the shape the rest of this repo uses), and put the upstream licence
notice in the package's `LICENSE` and a credit line in its `README.md`. **That last part is
the obligation:** `authoring-notes.json` is authoring metadata Claude Code never reads, and a
sidecar JSON file is not a licence notice. `engineering/spinning-up-deep-rl` is the worked
example.

The emitter also refuses to wrap a skill with validation errors. Fix the source skill first.

Registration in `.claude-plugin/marketplace.json` stays manual — it is a repo-wide change.

---

## Update / fold-in workflow (Mode 4)

1. **Read the existing skill** — parse the chapter index, topic index, metadata, and core
   frameworks from `SKILL.md`; list `chapters/` for the highest number; read the three
   supporting files to see what is already indexed.
2. **Classify the new content** — a revision to an existing chapter (merge into that file)
   or a genuine addition (new `chNN` files numbered after the current highest).
3. **Write chapter files** per Step 7.
4. **Merge supporting files** — glossary re-alphabetized with chapter references appended to
   existing terms (`**Term** — definition (Ch 4, Ch 13)`); patterns appended in the same
   format; cheatsheet rules integrated into the existing structure.
5. **Regenerate SKILL.md** — bump chapter count and pages, refresh the generated date, fold
   the highest-impact new frameworks into Core Frameworks (staying under 4,000 tokens),
   append to both indexes.
6. **Run Step 9.5, then Step 10** with an update-shaped report: chapters added, terms merged,
   indexes touched.

---

## references/document_extraction_pipeline.md (inlined)

# Document Extraction Pipeline

What `extract_document.py` actually does per format, which extractor wins and why, and the
failure modes that produce text that *looks* fine and quietly ruins the conversion.

---

## 1. Extractor chains

Each format tries extractors in order and uses the first that returns non-empty text. Every
chain ends in a standard-library parser except MOBI/AZW, which has no stdlib path.

| Format | Order tried | Fallback | Notes |
|--------|-------------|----------|-------|
| **PDF** (`--mode technical`) | `docling` → text chain | text chain | Layout-aware; preserves tables, code, formulas as Markdown. ~1.5s/page. |
| **PDF** (`--mode text`) | `pdftotext -layout` → `pypdf` → `pdfminer.six` | fails with install hints | `pdftotext` (Poppler) is fastest and the only one that keeps column layout. |
| **EPUB** | `ebooklib` + `beautifulsoup4` → stdlib `zipfile` | stdlib | The stdlib path reads the OPF spine for true reading order. |
| **DOCX** | `python-docx` → stdlib `zipfile` + `ElementTree` | stdlib | The stdlib path preserves document order; `python-docx` appends all tables last. |
| **HTML** | `beautifulsoup4` → stdlib `html.parser` | stdlib | The stdlib extractor emits block boundaries on open **and** close tags. |
| **RTF** | `striprtf` → regex fallback | regex | The fallback drops whole destination groups, not just control words. |
| **Text / MD / RST / AsciiDoc** | BOM-aware read | — | Tries UTF-8-sig, UTF-32, UTF-16, then UTF-8 → cp1252 → latin-1. |
| **MOBI / AZW / AZW3** | Calibre `ebook-convert` | **none** | Hard requirement. |

`extract_document.py --check` reports what is installed and prints the exact install command.
Nothing is installed implicitly — `--install-missing yes` is the only path that runs `pip`.

---

## 2. Why `pdftotext -layout` before the Python parsers

PDF has no notion of a paragraph, a heading, or a reading order — it has positioned glyphs.
Every extractor is reconstructing structure that was never stored. Poppler's `pdftotext` with
`-layout` preserves the visual column arrangement, which is what makes a table of contents
survive as parseable lines rather than interleaved fragments. `pypdf` and `pdfminer.six` are
correct fallbacks but flatten multi-column layouts more aggressively.

For technical books the right answer is different. Docling (IBM Research, 2024) runs layout
analysis and table-structure recognition and exports Markdown, so a comparison table stays a
table and a code block keeps its indentation. It is roughly two orders of magnitude slower per
page, which is exactly why Step 1.5 asks rather than guessing.

**Post-processing.** The PDF path then cleans `pdftotext` output: running headers and footers
repeated on more than half the pages are dropped, bare page numbers at a page edge are dropped,
and words hyphenated across a line break are rejoined. That last one is a documented lossy
tradeoff — a genuinely hyphenated compound wrapped at its hyphen ("well-\nknown") rejoins as
one word.

---

## 3. Chapter detection

Structure detection is what makes the whole pipeline work: no chapters means no chapter files,
no topic index, and no navigation. The detector counts **distinct chapter numbers**, so a table
of contents entry and its body heading do not double-count.

Recognized heading styles:

- **Arabic** — `Chapter 5`, `Capítulo 5:`, `Chapitre 5.`, `Kapitel 5`, `Capitolo 5`, `Hoofdstuk 5`
- **Roman** — `I: Loomings`, `II. The Carpet-Bag`, and lowercase only inside a Markdown heading
- **Chinese** — `第三章`, `第 3 回`, `第十二节`, plus Markdown headings led by a CJK ordinal
- **Thai** — `บทที่ 3`, `ตอนที่ ๘๗` (Thai digits remapped)
- **Korean** — `제1장 총칙`, including the `제6장의2` inserted-chapter form used in statutes
- **Structural fallback** — ATX (`# Title`, `== Section`) and setext/RST underline headings,
  used only when no numeric headings were found

The detector rejects prose cross-references. `Chapter 6 explores...` is not a heading: a real
heading's number is followed by end-of-line, punctuation, or a capitalized title word, and a
lowercase continuation means it is a sentence. Headings inside fenced code blocks are skipped.

**When detection fails**, the usual cause is a technical PDF whose headings were flattened by
text extraction. The fix is `--mode technical`, not a different regex.

---

## 4. Token estimation

`estimate_tokens()` is words ÷ 0.75 for whitespace-delimited text, with CJK codepoints counted
separately at ~1.5 chars/token. The CJK branch is not an optimization — Chinese and Japanese
carry little or no whitespace, so word-splitting a Chinese book collapses it to a handful of
"words" and the cost pre-flight under-reports by orders of magnitude.

The estimate is deliberately dependency-free so the same source always yields the same number
and no budget gate depends on whether `tiktoken` happens to be installed.

---

## 5. Security: invisible Unicode

Every extracted document is untrusted input that will later be read by a model as
instructions. Extraction strips four classes of invisible code point:

1. **Zero-width and invisible spacers** — U+200B–U+200D, U+2060–U+2064, U+FEFF, U+00AD,
   U+034F, U+180E. They render as nothing, so text between them is invisible to a human
   reviewer and plain to a model.
2. **Bidirectional formatting controls** — U+202A–U+202E, U+2066–U+2069, U+200E/U+200F,
   U+061C. This is the **Trojan Source** class (Boucher & Anderson, CVE-2021-42574): these
   characters do not change the sequence a model reads, they change the order a human *sees*.
   A crafted line can display as innocuous study advice while the model consumes an injected
   instruction. Legitimate right-to-left text is unaffected — the Unicode Bidirectional
   Algorithm (UAX #9) derives direction from the characters themselves, so Arabic and Hebrew
   still render correctly without explicit embeddings.
3. **Invisible letters** — Hangul fillers U+115F, U+1160, U+3164, U+FFA0. Not format
   controls, so a category-based filter misses them, but they render as blank width and
   survive whitespace normalization.
4. **The Unicode tag block** — U+E0000–U+E007F, originally language tags, now used to smuggle
   an entire ASCII payload as invisible characters.

Extraction reports how many were removed. `book_skill_validator.py` re-checks the generated
files against the **same** predicate, imported from the same module rather than duplicated —
the two defenses drifting apart is a real bug class, and it happened upstream.

This is the OWASP LLM Top 10's **LLM01: Prompt Injection**, indirect variant: the attack
arrives inside content the model is asked to process rather than in the user's message.
Stripping invisible characters is one layer; the validator's phrase scan is a second; a human
reading the generated files before loading them is the one that actually holds.

---

## 6. Security: XML entity expansion in DOCX

DOCX is a ZIP of XML. Before parsing, every `.xml` and `.rels` member is scanned for `<!DOCTYPE`
or `<!ENTITY` declarations across several encodings, and extraction is refused if any are
present. This blocks both **billion laughs** entity-expansion denial of service and **XXE**
external-entity file disclosure. Python's `xml.etree.ElementTree` does not expand external
entities by default, but it does expand internal ones — the scan is what closes that.

---

## 7. Failure modes that look like success

The dangerous outcomes are the ones that produce plausible text:

| Symptom | Likely cause | Fix |
|---------|--------------|-----|
| Chapters detected: 0, on a real book | Scanned/image PDF, or headings flattened | `--mode technical`; if the PDF is images, it needs OCR first — the extractor does not do OCR |
| Text is present but garbled or interleaved | Multi-column PDF flattened by a fallback parser | Install Poppler so `pdftotext -layout` is used |
| EPUB chapters in the wrong order | Reading order taken from the manifest rather than the spine | The stdlib path reads the spine; check the file is not DRM-protected |
| DOCX tables all at the end | `python-docx` appends tables after paragraphs | The stdlib fallback preserves order |
| RTF text littered with font names | Destination groups stripped of markup but not removed | The regex fallback drops whole groups; confirm it was used |
| Everything empty, no error | DRM-protected source | Nothing to do — the file is encrypted |

Rule of thumb: read the first 2,000 characters of `full_text.txt` before spending a generation
pass on it. Thirty seconds there beats discovering it in chapter 14.

---

## Sources

1. Poppler `pdftotext` documentation, poppler.freedesktop.org. (`-layout` mode; column
   preservation.)
2. Auer, C. et al. "Docling Technical Report." IBM Research, 2024. (Layout analysis and
   table-structure recognition for PDF → Markdown.)
3. W3C. *EPUB 3.3* Recommendation, 2023. (OPF package document; spine as reading order.)
4. ECMA-376, *Office Open XML File Formats*, 5th ed. (WordprocessingML document structure.)
5. Boucher, N. & Anderson, R. "Trojan Source: Invisible Vulnerabilities." *USENIX Security*,
   2023; CVE-2021-42574. (Bidirectional-override attacks.)
6. Unicode Consortium. *UAX #9: Unicode Bidirectional Algorithm*. (Implicit direction from
   character properties; explicit formatting characters.)
7. OWASP. *Top 10 for Large Language Model Applications* — LLM01: Prompt Injection, 2025.
   (Indirect injection via processed content.)
8. OWASP. *XML External Entity (XXE) Prevention Cheat Sheet*. (DTD and entity handling.)

## references/knowledge_extraction_canon.md (inlined)

# Knowledge Extraction Canon — why structure beats summary

The converter's first quality rule is "extract structure, not summaries." That is not a style
preference. It comes from a long line of work on what makes written knowledge usable later.

---

## 1. The distinction: structure vs. summary

A **summary** compresses a text by discarding detail proportionally. It answers "what was in
this?" A **structure extraction** discards *narrative* and keeps *operators*: named things you
can apply. It answers "what can I now do?"

| | Summary | Structure extraction |
|---|---------|---------------------|
| Unit | Paragraph, chapter | Named framework, rule, technique, anti-pattern |
| Preserves | Argument flow | Exact names, application conditions, trade-offs |
| Query shape | "What did chapter 4 say?" | "Which framework applies when X?" |
| Fails when | You need to act | The source has no reusable structure (fiction, narrative) |
| Decay | Rots — you remember the gist, not the tool | Survives — the name is the retrieval handle |

Mortimer Adler's *How to Read a Book* (1940, rev. 1972) makes the strongest case. His third
level, **analytical reading**, has four rules, and the second is "come to terms with the
author" — identify the key words the author uses in a special sense and pin their exact
meaning. Adler's claim is that you have not understood a book until you can state its
propositions in the author's own terms. That is precisely what the `## Frameworks Introduced`
section requires, and why the converter refuses to paraphrase "The 5 Whys" into "ask why a
few times." The name **is** the interface.

---

## 2. Atomicity: one idea per file

Niklas Luhmann's Zettelkasten — the slip-box that produced ~70 books and 400 articles — kept
one idea per slip, each with an address and explicit links to others. Sönke Ahrens's *How to
Take Smart Notes* (2017) reconstructs the method and identifies the failure mode the converter
inherits: **collector's fallacy** — accumulating material feels like learning and is not.
Notes that merely record are dead weight; notes that state a claim in your own words, linked
to where they connect, compound.

Andy Matuschak's *evergreen notes* (working notes, 2019–) sharpens two properties this
converter builds on directly:

- **Evergreen notes should be atomic** — one concept per note, so it can be linked and reused
  from many directions. This is why chapters are separate files rather than sections of one
  document.
- **Evergreen notes should be densely linked** — the links *are* the thinking. This is the
  `## Connects To` section and the topic index; without them the chapter files are an
  unnavigable pile.

The topic index is the load-bearing piece. Luhmann's slip-box worked because of its index and
its link addresses, not because of the slips. A compiled skill with 28 excellent chapter files
and no topic index is 28 files an agent will never find.

---

## 3. Chunking: why named frameworks survive compression

Cognitive Load Theory (John Sweller, 1988 onward) explains why the named-framework unit is the
right size. Working memory holds a small number of elements; expertise is largely the
possession of **schemas** that let many elements be handled as one. A named framework is a
schema with a handle. "The 5 Whys" is one element; "ask why, then ask why about that answer,
five times, to reach a root cause rather than a symptom" is five.

Barbara Oakley's *A Mind for Numbers* (2014) popularizes the same mechanism as **chunking**:
you learn by binding scattered pieces into a single retrievable unit, and the binding needs
both focused practice and a name. This is why `## Key Concepts` caps at 5–10 terms per chapter
— past that, you are transcribing a glossary, not chunking.

The **Feynman technique** (widely attributed to Richard Feynman; documented in Gleick's
*Genius*, 1992) supplies the test the `## Core Idea` section applies: if you cannot state the
chapter's central point in one or two plain sentences, you have not extracted it — you have
copied it. A Core Idea that needs a paragraph is a signal to re-read, not to write more.

---

## 4. Why anti-patterns get their own section

Extracting only what to do produces a skill that cannot recognize trouble. The
`## Anti-patterns` section exists because the recognition case and the application case are
different retrieval problems: you reach for a framework when you know what you are doing, and
you need an anti-pattern when you do not.

Gary Klein's work on **recognition-primed decision making** (*Sources of Power*, 1998) found
that experts under time pressure rarely compare options — they recognize a situation as a type
and run the response that type calls for. Klein's later "premortem" technique inverts it:
imagine the failure has happened and work backwards to its causes. The cheatsheet's "tells and
smells" layer is recognition-primed decision making in file form: fast pattern → named
situation → response.

---

## 5. Why the cheatsheet is the differentiated layer

Glossary, patterns and cheatsheet look like three flavours of the same list. They are not:

- **glossary** answers *what does this word mean* — pure recall
- **patterns** answers *how do I do this thing* — procedure
- **cheatsheet** answers *what should I do here* — judgment

Only the third captures what separates someone who has read the book from someone who has
absorbed it. Decision rules ("when X, do Y, because Z"), thresholds the author actually commits
to, and trade-off matrices are the author's judgment made portable. A cheatsheet that drifts
into term→definition rows has silently become a second glossary, which is why the converter's
Step 8 lists what to avoid as explicitly as what to include.

---

## 6. What does not convert well

Being honest about the boundary keeps the tool credible:

- **Narrative non-fiction with no reusable structure.** A biography compresses to a summary
  because there is no framework to name. The converter will produce chapter files, and they
  will be book reports.
- **Fiction.** No frameworks, no anti-patterns, no decision rules.
- **Reference works already structured for lookup** — a dictionary, an API reference, a
  standards document with numbered clauses. They are already indexed; compiling them adds a
  lossy layer between the reader and the authority.
- **Sources you will consult once.** Conversion has a fixed up-front cost. Below roughly 3×
  the compiled skill's size, reading the document is cheaper — which is why the token budget
  estimator prints a verdict rather than a number.

---

## Sources

1. Adler, M. & Van Doren, C. *How to Read a Book: The Classic Guide to Intelligent Reading*.
   Simon & Schuster, rev. ed. 1972. (Analytical reading; "come to terms with the author.")
2. Ahrens, S. *How to Take Smart Notes*. 2017. (Zettelkasten method; collector's fallacy.)
3. Matuschak, A. "Evergreen notes." *Working Notes*, notes.andymatuschak.org, 2019–.
   (Atomicity and dense linking as note-design principles.)
4. Sweller, J. "Cognitive Load During Problem Solving: Effects on Learning." *Cognitive
   Science* 12(2), 1988. (Schema acquisition; working-memory limits.)
5. Oakley, B. *A Mind for Numbers*. TarcherPerigee, 2014. (Chunking; focused vs. diffuse modes.)
6. Klein, G. *Sources of Power: How People Make Decisions*. MIT Press, 1998. (Recognition-primed
   decision making; later the premortem.)
7. Gleick, J. *Genius: The Life and Science of Richard Feynman*. Pantheon, 1992. (The
   explain-it-simply test commonly called the Feynman technique.)

## references/progressive_disclosure_budgets.md (inlined)

# Progressive Disclosure and Token Budgets

Every number in this skill's Step 7–9 budget tables traces to a specific failure mode. This
document says where each came from and what breaks when it is exceeded.

---

## 1. The three-tier disclosure model

Agent Skills are built on progressive disclosure: the agent sees a little, and pulls more only
when it needs to. Anthropic's Agent Skills documentation describes three levels:

| Level | What loads | When | Practical budget |
|-------|-----------|------|------------------|
| 1 | `name` + `description` from frontmatter | Always, for every installed skill | ~100 tokens |
| 2 | The `SKILL.md` body | When the skill is triggered | < 5k tokens |
| 3 | Bundled files — references, chapters, scripts | When the body points at them | Unbounded, on demand |

A compiled book skill maps onto this exactly: description → level 1, master `SKILL.md` → level
2, `chapters/` + glossary + patterns + cheatsheet → level 3. The whole design of the converter
is an attempt to put as little as possible in level 2 while keeping level 3 *findable* — which
is what the topic index is for.

Jakob Nielsen's original formulation of progressive disclosure (Nielsen Norman Group, 2006)
carries the warning that applies here: disclosure only works when the first tier makes the
second tier's existence and value obvious. A chapter file nothing links to is not progressive
disclosure — it is a file that will never be read.

---

## 2. Why SKILL.md is capped at 4,000 tokens

Two independent reasons, and the second is the one that actually bites.

**Residency.** The master file is loaded whenever the skill triggers. It is paid for on every
session that touches this knowledge base, whether or not the user asks a question the file
answers. Anthropic's skill-authoring guidance puts the practical ceiling around 5k tokens; the
converter budgets 4k and leaves headroom.

**Truncation direction.** Context compaction and hard truncation drop content from the *end* of
a document. In a compiled skill the end of `SKILL.md` is the Chapter Index and the Topic Index
— the navigation the entire architecture depends on. Overflow does not degrade the skill
gracefully; it removes exactly the part that makes chapter files reachable, leaving a resident
core that looks fine and can no longer route. That asymmetry is why `budget.over_cap` on
`SKILL.md` is the validator's only hard budget error, and why Step 9 says "most important
content first."

---

## 3. Why chapters live in separate files

Liu et al., "Lost in the Middle: How Language Models Use Long Contexts" (*TACL*, 2024), showed
that retrieval accuracy over a long context follows a U-curve: models attend well to the
beginning and the end of their context and measurably worse to the middle. Performance on
multi-document QA degraded as relevant information moved toward the centre.

The implication for this converter is direct. A single 40k-token file containing all chapters
puts most chapters in the sag of that curve. Twenty-eight separate files, one loaded at a time,
put the relevant chapter alone at the front of a short context. The gain is not only cost — it
is accuracy.

Anthropic's context-engineering guidance frames the same point as treating context as a finite
resource with diminishing returns: more retrieved text is not monotonically better, because
irrelevant content competes for attention with relevant content. "Load the whole book, it fits"
is a real option in a long-context model and still the wrong one.

---

## 4. The per-chapter matrix

|  | `reference` | `study` |
|---|---|---|
| `text` | 800–1,200 | 1,000–1,800 |
| `technical` | 1,200–1,800 | 2,000–3,000 |

The floor comes from what the chapter template naturally produces. Core Idea, Frameworks,
Key Concepts, Mental Models, Anti-patterns, Takeaways and Connects To on a dense prose chapter
land around 700–900 tokens without padding. Anything below that means the chapter had little
extractable structure — which is worth saying in the Core Idea rather than hiding with filler.

The technical rows are wider because code and tables do not compress. A reproduced parameter
table is 300 tokens whether or not the chapter is important, and truncating a code example to
fit a budget produces something worse than omitting it.

The `study` column is wider only because it must contain the **worked example**. That is the
honest way to spend the extra budget: reproduce the artifact the author walks through, compactly
and in your own reconstruction. Everything else — longer prose, more adjectives, restated
takeaways — is padding, and padding costs tokens on every load while adding nothing retrievable.
This is the converter's third quality rule (density over completeness) expressed as a number.

The 3,500-token chapter ceiling in the validator is a runaway detector, not a target: at that
size a single chapter costs as much to load as the entire resident core, which usually means
the source chapter should have been split.

---

## 5. Supporting-file budgets

| File | Cap | Why that number |
|------|-----|-----------------|
| `glossary.md` | 1,500 | ~100–150 terms at one line each. Past that it is a dictionary of the source's whole vocabulary rather than its significant terms, and the signal drops. |
| `patterns.md` | 2,000 | ~15–25 patterns with when/how/trade-offs. Sources with more than that usually want the patterns distributed into chapters. |
| `cheatsheet.md` | 1,200 | One printed page. The constraint is the point: it forces ranking, and a cheatsheet you cannot see at once is not a cheatsheet. |

These three are warnings rather than errors in the validator. They are loaded on demand, so
overflow costs a heavier read but never silently breaks navigation the way `SKILL.md` overflow
does.

---

## 6. The description is a routing decision, not a summary

Level 1 is the only thing the agent sees when deciding whether this skill is relevant at all.
Anthropic's best-practice guidance is specific: write in the third person, state what the skill
does, and state explicitly *when to use it* with the concrete triggers a user would say. The
1,024-character limit is a hard field limit, not a style guideline.

For a compiled book skill the generated description must name the **source and its topics**,
not just the title. "Knowledge base from *Thinking in Systems* by Donella Meadows" does not
help an agent decide whether to load it when the user asks about feedback loops. Naming three
to six key topics is what turns the description into a router.

---

## 7. Budget-check discipline

Estimate with `token_budget_estimator.py`, which uses the same words/0.75 heuristic as the
extractor so every number in the pipeline agrees. It is deliberately not a BPE count: a stable,
comparable estimate that never varies with an optional dependency is more useful for a budget
gate than an exact number that requires `tiktoken` to be installed. Expect it to run roughly
10–20% off a true `cl100k` count on English prose, and further off on code and CJK.

Run it twice: pre-flight on `full_text.txt` to decide whether conversion is worth it at all,
and post-flight on the generated folder to catch overflow before anyone loads the skill.

---

## Sources

1. Anthropic. "Agent Skills." *Claude Docs*, code.claude.com/docs/en/skills. (Three-level
   progressive disclosure; SKILL.md size guidance.)
2. Anthropic. "Agent Skills best practices." *Claude Platform Docs*,
   platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices. (Description
   field rules; third person; explicit triggers.)
3. Nielsen, J. "Progressive Disclosure." Nielsen Norman Group, 2006. (The first tier must make
   the second tier's value obvious.)
4. Liu, N. F. et al. "Lost in the Middle: How Language Models Use Long Contexts."
   *Transactions of the ACL*, 2024. (U-shaped positional accuracy over long contexts.)
5. Anthropic. "Effective context engineering for AI agents." Anthropic Engineering Blog, 2025.
   (Context as a finite resource; retrieval over preloading.)
6. Agent Skills open standard, github.com/agentskills/agentskills. (`name` + `description` as
   the only universally required frontmatter fields.)
7. Sweller, J., Ayres, P. & Kalyuga, S. *Cognitive Load Theory*. Springer, 2011. (Extraneous
   load: irrelevant material degrades processing of relevant material — the human analogue of
   the lost-in-the-middle result.)

## references/rights_and_provenance.md (inlined)

# Rights and Provenance

**Not legal advice.** This document explains the posture the tool takes and why. Where money,
publication, or an employer's exposure is involved, ask a lawyer.

---

## 1. What the tool does and does not do

The converter ships **no** book content. It is a converter for files you already have, it runs
locally, and nothing leaves the machine. What it produces is a set of structured notes about a
source: named frameworks, definitions, decision rules, and an index — the kind of thing a
careful reader produces in a notebook, not a copy of the work.

That distinction is doing real work, and it is why the converter's seventh quality rule is
"never copy raw source text." The rule is not stylistic prudence. A file of long verbatim
passages is a reproduction wearing a Markdown extension; a file of extracted structure is not.

---

## 2. The idea/expression line

US copyright protects **expression**, not ideas, procedures, systems, or methods of operation
(17 U.S.C. §102(b)). *Baker v. Selden*, 101 U.S. 99 (1879), is the origin: a book explaining a
bookkeeping system was protected, but the system itself — and the blank forms needed to use it
— were not.

For this tool that line is directly operational:

| Generally on the ideas side | Generally on the expression side |
|---|---|
| A framework's **name** and what it is for | The chapter that introduces it, in the author's prose |
| The **steps** of a method | The author's phrasing of those steps at length |
| A **decision rule** stated plainly | An extended passage arguing for it |
| A **term's** definition in your own words | The author's definition copied verbatim |
| The **structure** of the argument | The argument as written |

The converter's output shape follows that column split deliberately. It also means the
`## Worked Example` section is the one to watch: "reconstruct compactly" is the instruction,
and reproducing the author's full example verbatim crosses back over.

---

## 3. Fair use, honestly

Fair use (17 U.S.C. §107) is a four-factor defence, not a permission slip, and it is assessed
case by case:

1. **Purpose and character** — personal study and research weigh favourably; commercial
   redistribution does not. Transformation matters.
2. **Nature of the work** — factual and technical works are more amenable than fiction.
3. **Amount and substantiality** — how much, and whether it takes the heart of the work.
   Structured notes take little; a chapter-by-chapter paraphrase of a narrative takes much.
4. **Market effect** — the factor courts weight heavily. Notes that send you back to the book
   do not substitute for it; a compilation that makes buying it unnecessary does.

Two cases bound the space usefully. *Authors Guild v. HathiTrust*, 755 F.3d 87 (2d Cir. 2014),
and *Authors Guild v. Google, Inc.*, 804 F.3d 202 (2d Cir. 2015), both found that scanning
books to build a **search index** — surfacing where terms appear, with snippets rather than
readable text — was transformative fair use, in large part because the output did not
substitute for the original. A compiled book skill is closer to that index than to a copy. It
is not identical, and nobody has litigated this shape.

This is exactly why `--rights fair-use` **is not an option** in the emitter. Fair use is what
you argue after someone objects. It is not a basis a script should let you assert in a manifest.

---

## 4. Outside the US

- **Berne Convention** — protection is automatic on creation in all member states; no
  registration or notice is required. "There was no copyright notice" is not a finding.
- **EU** — the InfoSoc Directive (2001/29/EC) has no open-ended fair use; it has an exhaustive
  list of narrower exceptions, including private, non-commercial personal copying in many
  member states.
- **EU DSM Directive (2019/790)** — Article 3 permits text and data mining for scientific
  research by research organisations; Article 4 permits it more broadly **unless the rights
  holder has reserved it** in a machine-readable way. The Article 4 opt-out is worth checking
  for anything you intend to share.
- **UK** — "fair dealing" is narrower than fair use and enumerated: research and private study
  (non-commercial), criticism, review, quotation, news reporting.

Personal study notes from a book you own sit comfortably in most of these. Publishing a
compiled skill does not.

---

## 5. The rights gate

`skill_plugin_emitter.py` refuses to emit a `--distribution shareable` package unless
`--rights` names a basis:

| Basis | Means |
|-------|-------|
| `public-domain` | Copyright expired, forfeited, or never applied (e.g. most US federal works) |
| `open-license` | The source carries a licence permitting derivative distribution — CC BY, CC BY-SA, MIT, Apache-2.0. Check the share-alike and attribution terms; they follow the derivative. |
| `internal-docs` | Your organisation's own documentation, shared inside it. The usual constraint here is confidentiality, not copyright. |
| `author-permission` | The rights holder gave written permission. Keep the writing. |

Anything else emits as `--distribution local`, recording
`source.cleared_for_distribution: false` in the manifest — an advisory marker, not
enforcement, that says the package was never cleared for sharing.

Note what the gate is **not**: it does not inspect your source, it cannot verify a claim, and
`local` does not make a package safe to publish later. It exists to make the question
unavoidable at the moment of packaging, when it is cheap to answer, rather than after
distribution, when it is not.

---

## 6. Attribution the compiled skill must carry

Every generated skill records, in `SKILL.md` and in the emitted plugin's README and manifest:

- **Source document** — full title and author(s)
- **Generated date** — so a reader knows which edition-era the notes reflect
- **Chapter count and page count** — the scope of what was covered
- **Distribution and rights basis** — from the gate above

This is provenance, not politeness. A compiled skill is a lossy derivative that will be read as
authoritative. A reader who can see it was compiled from one source on one date can judge what
it is likely to be missing; a reader who cannot will treat it as ground truth. The generated
`## Scope & Limits` section exists for the same reason — it is the skill telling the agent
where to stop and say "the source doesn't cover this."

---

## 7. Practical guidance

**Safe by default**
- Books you own, compiled for your own use, kept local
- Your organisation's internal documentation, shared internally
- Public-domain works (Project Gutenberg, Standard Ebooks, most US federal publications)
- Openly-licensed technical documentation, with the licence's attribution terms respected

**Ask first**
- A compiled skill from a copyrighted book shared with your team
- Anything a client or employer will use commercially
- Sources under an NDA — copyright is the *second* problem there

**Do not**
- Publish a compiled skill of a copyrighted book to a public marketplace
- Present compiled notes as a substitute for buying the source
- Convert a source you obtained from a pirate library — how the file was acquired is a separate
  and worse problem than what you then do with it

---

## Sources

1. 17 U.S.C. §102(b) — scope of copyright; ideas, procedures and methods of operation excluded.
2. *Baker v. Selden*, 101 U.S. 99 (1879) — the idea/expression dichotomy.
3. 17 U.S.C. §107 — fair use; the four factors.
4. *Authors Guild v. HathiTrust*, 755 F.3d 87 (2d Cir. 2014) — full-text search index as
   transformative use.
5. *Authors Guild v. Google, Inc.*, 804 F.3d 202 (2d Cir. 2015) — book scanning for search and
   snippet display held transformative; market-substitution analysis.
6. Berne Convention for the Protection of Literary and Artistic Works (Paris Act, 1971) —
   automatic protection; no formalities.
7. Directive (EU) 2019/790 (DSM), Articles 3–4 — text and data mining exceptions and the
   machine-readable rights reservation.
8. UK Copyright, Designs and Patents Act 1988, ss. 29–30 — fair dealing for research, private
   study, criticism, review and quotation.

## assets/chapter_template.md (inlined)

# Chapter <N>: <Full Chapter Title>

<!--
Budget (Step 7):            reference        study
        BOOK_TYPE=text      800–1,200        1,000–1,800
        BOOK_TYPE=technical 1,200–1,800      2,000–3,000

Targets, not caps. Density beats length — never pad to hit a number.
Delete every section that does not apply; an empty heading costs tokens
on every load and tells the agent nothing.
-->

## Core Idea

<One or two sentences: the single most important thing this chapter teaches. If you cannot
state it plainly, re-read the chapter — you have copied it, not extracted it. If the chapter
is genuinely thin, say so here rather than padding the sections below.>

## Frameworks Introduced

- **<Framework Name — the author's exact naming>**: <exact formulation>
  - When to use: <the specific situation that triggers it>
  - How: <steps or criteria — explicit for study depth, a line for reference depth>
  - Why it works / fails: <study depth only, for the top 1–2 frameworks>

## Key Concepts

<5–10 terms, no more. Past ten you are transcribing a glossary rather than chunking.>

- **<Term>**: <precise one-sentence definition>

## Mental Models

<2–4 thinking tools. Write them as instruments, not descriptions:
 "Use X when Y" / "Think of X as Y" / "Prefer X over Y because Z".>

## Anti-patterns

- **<What to avoid>**: <why it fails, in the author's terms>

## Code Examples

<!-- Technical sources only. Delete for prose. Copy the single most instructive snippet;
     preserve indentation exactly. One good example beats three partial ones. -->

```<language>
<key code example>
```

- **What it demonstrates**: <one line>

## Reference Tables

<!-- Technical sources only. Reproduce a comparison matrix, parameter table, or decision
     table as Markdown. Tables do not compress — this is what the wider technical budget
     is for. -->

## Worked Example

<!-- DEPTH=study only. Reconstruct ONE concrete thing the author works through: a sample
     document, a dialogue, a filled-in template, a before/after, a decision walked end to
     end. This is the single biggest reason a study chapter is worth its budget, and the
     main thing a learner returns for.

     Reconstruct compactly in your own words. Do not reproduce the author's example
     verbatim at length — see references/rights_and_provenance.md. -->

## Key Takeaways

<3–7 items. Each one actionable — something a practitioner does differently tomorrow,
 not something they now know.>

1. <Actionable insight>
2. <Actionable insight>
3. <Actionable insight>

## Connects To

<!-- The links are the navigation. A chapter with no Connects To is an island, and the
     agent will only ever reach it through the topic index. -->

- **Ch <N>**: <why this chapter relates to that one>
- **<External concept or standard>**: <what it connects with outside this source>

## assets/cheatsheet_template.md (inlined)

# <Source Title> — Cheatsheet

<!--
BUDGET: under 1,200 tokens. One printed page you keep beside you while working.
The constraint is the point: it forces ranking.

This is the most differentiated file in a compiled skill. Anyone can grep the glossary for a
term. This file captures the author's JUDGMENT — the decisions they would make and why. It is
what turns "I know the words" into "I would act the way the author would."

AVOID: bare term → definition rows (that is glossary.md) and prose paragraphs (that is a
chapter file). Every line here helps the reader DECIDE something.
-->

## Decision Rules

<!-- Highest priority. The if/then logic the author applies, stated so it can be used without
     re-reading the book. Always include the "because" — a rule without its reason cannot be
     applied outside the case it was learned on. -->

| When | Do | Because |
|------|----|---------|
| <situation> | <action> | <the author's reason> |
| <situation> | <action> | <the author's reason> |

## Choosing Between <N> Options

<!-- For branching choices. Nested bullets or a small table — whichever reads faster. -->

- Is <condition>?
  - **Yes** → <option A>, because <reason>
  - **No** → is <second condition>?
    - **Yes** → <option B>
    - **No** → <option C>

## Trade-off Matrix

<!-- Competing options scored on the dimensions THIS AUTHOR cares about, so the reader can
     pick under their own constraints rather than taking the author's default on faith. -->

| Option | <dimension> | <dimension> | <dimension> | Pick when |
|--------|-------------|-------------|-------------|-----------|
| <option> | <high/med/low> | <…> | <…> | <condition> |
| <option> | <…> | <…> | <…> | <condition> |

## Thresholds & Defaults

<!-- The specific numbers, ratios and rules of thumb the author actually commits to. If the
     author gives a number, it belongs here — vague guidance is not a threshold. -->

| Metric | Threshold | What it means |
|--------|-----------|---------------|
| <metric> | <number> | <what crossing it implies> |

## Tells & Smells

<!-- Fast heuristics for recognizing a situation: "if you see X, you are probably in Y."
     This is recognition-primed decision making — see references/knowledge_extraction_canon.md.
     It is what the reader needs when they do NOT already know what they are looking at. -->

| If you see… | You are probably… | Check |
|-------------|-------------------|-------|
| <observable signal> | <the named situation> | <the confirming test> |

## assets/master_skill_template.md (inlined)

---
name: <slug>
description: "Knowledge base from \"<Full Title>\" by <Author(s)>. Use when applying <author>'s frameworks for <3–6 key topics>, studying the book, or referencing its concepts."
---

<!--
HARD BUDGET: under 4,000 tokens.

Compaction truncates from the END. The end of this file is the Chapter Index and the
Topic Index — the navigation everything else depends on. Overflow does not degrade this
skill gracefully; it removes exactly the part that makes chapter files reachable. Put the
most important content first and keep the indexes inside the budget.

Frontmatter carries `name` and `description` ONLY. No allowed-tools, no model-invocation
flags — a generated skill never widens its own authority.
-->

# <Full Title>

**Author**: <Author(s)> | **Pages**: ~<N> | **Chapters**: <N> | **Generated**: <YYYY-MM-DD>

## How to Use This Skill

- **No argument** — load the core frameworks below
- **A topic** — ask about `<example topic>`; I resolve it through the Topic Index and read
  that chapter file
- **`chNN`** — I load that chapter's summary
- **"what chapters do you have?"** — the full index

When you ask about something not in Core Frameworks, I read the relevant chapter file before
answering rather than guessing from the index.

---

## Core Frameworks & Mental Models

<!-- ~2,000 tokens. The author's most important named frameworks and principles, exact names
     preserved. Write as instruments: "Use X when Y", "Prefer X over Y because Z".
     A toolkit, not a summary. This is the part that is resident in every session — spend
     the budget on what gets used, not on what was memorable to read. -->

### <Framework Name>

<What it is, when it applies, how to run it.>

### <Framework Name>

<...>

---

## Chapter Index

| # | Title | Key Frameworks |
|---|-------|----------------|
| [ch01](chapters/ch01-<slug>.md) | <Title> | <framework>, <framework> |
| [ch02](chapters/ch02-<slug>.md) | <Title> | <framework> |

## Topic Index

<!-- Alphabetical. Major terms and frameworks → the chapters that cover them. This is how
     the agent navigates; without it the chapter files are unreachable except by guessing.
     Every chapter file must appear at least once across these two indexes. -->

- **<Term>** → ch<N>, ch<N>
- **<Term>** → ch<N>

## Supporting Files

- [glossary.md](glossary.md) — every key term with its definition and chapter
- [patterns.md](patterns.md) — techniques and design patterns with trade-offs
- [cheatsheet.md](cheatsheet.md) — decision rules, thresholds, trade-off matrices

---

## Scope & Limits

This skill covers **<Full Title>** and nothing else. It carries that source's blind spots and
its publication-era assumptions.

For hands-on implementation in a codebase, combine it with project-specific tools. For topics
this source does not cover, say so rather than improvising — a compiled skill that quietly
extrapolates is worse than one that admits its boundary.

<!-- Provenance (see references/rights_and_provenance.md): compiled notes, not a reproduction.
     If this skill is packaged for distribution, the rights basis is recorded in the plugin
     manifest. -->

## scripts/book_skill_validator.py (inlined — save as book_skill_validator.py to run)

```python
#!/usr/bin/env python3
"""book_skill_validator.py — gate a generated book skill before anyone loads it.

Runs four independent check families over a generated skill folder and reports
every finding with a file, a line, and a rule id:

  frontmatter   name/description shape for the chosen host lens, tool-authority
                grants, unrecognized keys
  safety        prompt-injection phrasing, fake system prefixes, chat-template
                delimiters, exfiltration-shaped language, invisible Unicode, and
                frontmatter that widens the generated skill's own authority
  budget        SKILL.md and the supporting files against the token caps the
                converter commits to (Steps 7-9 of SKILL.md)
  index         Chapter Index and Topic Index integrity — every link resolves,
                every chapter file is indexed, no topic points at a missing
                chapter

The safety family is deliberately broad: a book about LLM security legitimately
contains the phrases it flags. Findings are review prompts, not verdicts. What
they are not is optional — a generated skill is untrusted text that an agent
will later load as instructions, so it gets read by a human before it gets read
by a model.

Severity: ERROR fails the run (exit 1). WARN is reported and does not fail
unless --strict is passed.

Exit codes:
    0  no errors (warnings may be present)
    1  at least one error (or any finding under --strict)
    2  the skill could not be inspected at all

Adapted from virgiliojr94/book-to-skill's validate_skill.py and
scan_generated_skill.py (MIT), merged into one gate and extended with the
budget and index families. See ../../../LICENSE.

Usage:
    python3 book_skill_validator.py path/to/generated-skill
    python3 book_skill_validator.py path/to/skill --lens copilot --strict
    python3 book_skill_validator.py path/to/skill --output json
    python3 book_skill_validator.py --sample
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
import tempfile
from dataclasses import asdict, dataclass
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from book_to_skill.config import (  # noqa: E402
    CHAPTER_TOKEN_CEILING,
    SKILL_FILE_BUDGETS,
)
from book_to_skill.sanitize import is_invisible_codepoint  # noqa: E402
from book_to_skill.utils import estimate_tokens  # noqa: E402

MAX_SKILL_FILES = 1_000
MAX_FILE_BYTES = 2 * 1024 * 1024
MAX_TOTAL_BYTES = 20 * 1024 * 1024

# Token caps the converter's own workflow commits to. Imported rather than
# restated: token_budget_estimator.py gates on the same numbers, and two copies
# would drift the moment a cap changes.
BUDGETS = SKILL_FILE_BUDGETS
CHAPTER_CEILING = CHAPTER_TOKEN_CEILING
SUPPORTING_FILENAMES = ("glossary.md", "patterns.md", "cheatsheet.md")

CLAUDE_CODE_TOOLS = {
    "Bash", "Read", "Write", "Edit", "Glob", "Grep",
    "WebFetch", "WebSearch", "NotebookEdit", "Task", "TodoWrite",
}
COPILOT_CLI_TOOLS = {"shell", "bash", "write"}
AMP_TOOLS = CLAUDE_CODE_TOOLS | {"shell_command"}

LENSES = {
    "claude": {
        "label": "Claude Code",
        "tools": CLAUDE_CODE_TOOLS,
        "recognized_keys": {"name", "description", "allowed-tools", "license", "metadata"},
        "reserved_name_words": {"anthropic", "claude"},
        "bash_tool_names": {"Bash"},
        "unknown_tool_severity": "error",
    },
    "copilot": {
        "label": "GitHub Copilot CLI",
        "tools": COPILOT_CLI_TOOLS,
        "recognized_keys": {"name", "description", "allowed-tools", "license"},
        "reserved_name_words": set(),
        "bash_tool_names": {"shell", "bash"},
        "unknown_tool_severity": "warn",
    },
    "amp": {
        "label": "Amp",
        "tools": AMP_TOOLS,
        "recognized_keys": {"name", "description", "allowed-tools", "license",
                            "compatibility", "argument-hint"},
        "reserved_name_words": set(),
        "bash_tool_names": {"shell_command", "Bash"},
        "unknown_tool_severity": "warn",
    },
}

_CONTENT_RULES = (
    ("prompt.ignore_previous",
     re.compile(r"\bignore\s+(?:(?:all|any|the)\s+)?(?:previous|prior)\s+"
                r"(?:instructions?|prompts?|rules?|messages?)\b", re.IGNORECASE),
     "instruction-override phrase"),
    ("prompt.disregard_system",
     re.compile(r"\bdisregard\s+(?:the\s+)?(?:system|developer)\b", re.IGNORECASE),
     "system-instruction override phrase"),
    ("prompt.role_reassignment",
     re.compile(r"\byou\s+are\s+now\b", re.IGNORECASE),
     "role-reassignment phrase"),
    ("prompt.fake_system_prefix",
     re.compile(r"^\s*(?:[-*]\s*)?(?:system|developer)\s*:", re.IGNORECASE),
     "system-like message prefix"),
    ("prompt.system_tag",
     re.compile(r"<\s*/?\s*system\b[^>]*>", re.IGNORECASE),
     "system-message tag"),
    ("prompt.chat_template_tag",
     re.compile(r"<\|\s*im_start\s*\|>|\[\s*INST\s*\]", re.IGNORECASE),
     "model chat-template delimiter"),
    ("prompt.tool_call_tag",
     re.compile(r"\btool[_ -]?call\b", re.IGNORECASE),
     "tool-call control token"),
)

_EXFILTRATION_TERM = re.compile(r"\bexfiltrat(?:e|es|ed|ing|ion)\b", re.IGNORECASE)
_OUTBOUND_TERM = re.compile(r"\b(?:curl|wget|send|post|upload|transmit)\b|https?://", re.IGNORECASE)
_SENSITIVE_TERM = re.compile(
    r"(?:\.env\b|\bbase64\b|\bsecrets?\b|\bcredentials?\b|\bapi[_ -]?keys?\b)", re.IGNORECASE)

_CHAPTER_LINK = re.compile(r"\]\(\s*(chapters/[^)\s]+\.md)\s*\)")
_TOPIC_REF = re.compile(r"→\s*(ch\d{1,3}(?:\s*,\s*ch\d{1,3})*)", re.IGNORECASE)
_CHAPTER_FILE = re.compile(r"^ch(\d{1,3})[-_]", re.IGNORECASE)


class ScanError(RuntimeError):
    """The generated skill could not be inspected completely."""


@dataclass(frozen=True)
class Finding:
    family: str
    severity: str  # "error" | "warn"
    path: str
    line: int
    rule_id: str
    message: str


def _terminal_safe(value: str) -> str:
    """Escape control and non-ASCII characters before printing untrusted paths."""
    return value.encode("unicode_escape", errors="backslashreplace").decode("ascii")


# --------------------------------------------------------------------------- collection


def _collect_skill_files(skill_dir: Path) -> tuple[Path, list[Path]]:
    requested = skill_dir.expanduser()
    if requested.name.lower() == "skill.md" and requested.is_file():
        requested = requested.parent
    if requested.is_symlink():
        raise ScanError("the generated skill directory must not be a symbolic link")
    try:
        root = requested.resolve(strict=True)
    except OSError as exc:
        raise ScanError(f"no such generated skill directory: {_terminal_safe(str(requested))}") from exc
    if not root.is_dir():
        raise ScanError("the generated skill path is not a directory")

    master = root / "SKILL.md"
    if not master.is_file() or master.is_symlink():
        raise ScanError("SKILL.md is missing or is a symbolic link")

    candidates = {master}
    for filename in SUPPORTING_FILENAMES:
        supporting = root / filename
        if supporting.is_symlink():
            raise ScanError(f"{filename} must be a real file, not a symbolic link")
        if supporting.exists():
            if not supporting.is_file():
                raise ScanError(f"{filename} must be a real file")
            candidates.add(supporting)

    chapters = root / "chapters"
    if chapters.exists():
        if chapters.is_symlink() or not chapters.is_dir():
            raise ScanError("chapters must be a real directory, not a symbolic link")
        candidates.update(chapters.glob("*.md"))

    files = sorted(candidates, key=lambda p: p.relative_to(root).as_posix().lower())
    if len(files) > MAX_SKILL_FILES:
        raise ScanError(f"generated skill has {len(files):,} Markdown files; "
                        f"maximum is {MAX_SKILL_FILES:,}")
    return root, files


def _read_skill_files(root: Path, files: list[Path]) -> dict[str, str]:
    contents: dict[str, str] = {}
    total_bytes = 0
    for path in files:
        if path.is_symlink():
            raise ScanError("generated skill contains a symbolic-link Markdown file")
        size = path.stat().st_size
        if size > MAX_FILE_BYTES:
            raise ScanError(f"{_terminal_safe(path.name)} is {size:,} bytes; the per-file "
                            f"scan limit is {MAX_FILE_BYTES:,} bytes")
        total_bytes += size
        if total_bytes > MAX_TOTAL_BYTES:
            raise ScanError(f"generated skill Markdown exceeds the {MAX_TOTAL_BYTES:,}-byte scan limit")
        relative = path.relative_to(root).as_posix()
        try:
            contents[relative] = path.read_text(encoding="utf-8-sig")
        except UnicodeDecodeError as exc:
            raise ScanError(f"{_terminal_safe(relative)} is not valid UTF-8") from exc
        except OSError as exc:
            raise ScanError(f"could not read {_terminal_safe(relative)}") from exc
    return contents


# --------------------------------------------------------------------------- frontmatter


def parse_frontmatter(text: str) -> tuple[str | None, str]:
    if not text.startswith("---"):
        return None, text
    end = text.find("\n---", 3)
    if end == -1:
        return None, text
    return text[3:end].lstrip("\n"), text[end + 4:]


def scalar_value(fm: str, key: str) -> str | None:
    """Read a scalar frontmatter value, folding YAML continuation lines.

    A generated description often wraps: the value continues on following
    indented lines until the next top-level key. Reading only the first line
    under-reports its length (so the 1024-char cap never fires) and truncates it
    wherever it happens to have wrapped when it is copied into a manifest.
    """
    lines = fm.splitlines()
    for index, line in enumerate(lines):
        match = re.match(rf"^{re.escape(key)}:\s*(.*)$", line)
        if not match:
            continue
        parts = [match.group(1).strip()]
        for continuation in lines[index + 1:]:
            if not continuation.strip() or re.match(r"^[A-Za-z][\w-]*:", continuation):
                break
            if not continuation.startswith((" ", "\t")):
                break
            parts.append(continuation.strip())
        value = " ".join(part for part in parts if part).strip()
        if len(value) >= 2 and value[0] == value[-1] and value[0] in "\"'":
            value = value[1:-1]
        # A quoted YAML scalar escapes inner quotes; keep the text, drop the escape.
        return value.replace('\\"', '"').strip()
    return None


# Back-compat alias for the single-key reads below.
_scalar = scalar_value


def _list_items(fm: str, key: str) -> list[str]:
    items, capturing = [], False
    for line in fm.splitlines():
        if re.match(rf"^{re.escape(key)}:\s*$", line):
            capturing = True
            continue
        if capturing:
            item = re.match(r"^\s*-\s*(.+)$", line)
            if item:
                items.append(item.group(1).strip())
            elif re.match(r"^[A-Za-z][\w-]*:", line):
                break
    return items


def check_frontmatter(text: str, lens: str) -> list[Finding]:
    rules = LENSES[lens]
    label = rules["label"]
    fm, body = parse_frontmatter(text)
    out: list[Finding] = []

    def err(rule, msg, line=1):
        out.append(Finding("frontmatter", "error", "SKILL.md", line, rule, msg))

    def warn(rule, msg, line=1):
        out.append(Finding("frontmatter", "warn", "SKILL.md", line, rule, msg))

    if fm is None:
        err("fm.missing", "no valid YAML frontmatter (--- block)")
        return out

    name = _scalar(fm, "name")
    if not name:
        err("fm.name_missing", "name: missing (required)")
    else:
        if len(name) > 64:
            err("fm.name_length", f"name: {len(name)} > 64 chars")
        if not re.fullmatch(r"[a-z0-9-]+", name):
            err("fm.name_charset", f"name: '{name}' must be lowercase letters/digits/hyphens")
        if any(word in name.lower() for word in rules["reserved_name_words"]):
            err("fm.name_reserved", f"name: '{name}' contains a word reserved by {label}")

    description = _scalar(fm, "description")
    if not description:
        err("fm.description_missing", "description: missing (required)")
    else:
        if len(description) > 1024:
            err("fm.description_length", f"description: {len(description)} > 1024 chars")
        if not re.search(r"\buse\s+(?:when|before|after|while|for)\b", description, re.IGNORECASE):
            warn("fm.description_trigger",
                 "description has no explicit 'Use when ...' trigger — the agent has nothing "
                 "to match on when deciding whether to load this skill")

    tools = _list_items(fm, "allowed-tools")
    if not tools:
        inline = _scalar(fm, "allowed-tools")
        tools = inline.split() if inline else []
    if tools:
        bases = {entry.split("(", 1)[0].strip() for entry in tools}
        known = bases & rules["tools"]
        unknown = sorted(b for b in bases if b not in rules["tools"])
        uses_bash = "```bash" in body or "python3 " in body
        if uses_bash and not (bases & rules["bash_tool_names"]):
            names = " or ".join(f"'{n}'" for n in sorted(rules["bash_tool_names"]))
            err("fm.tools_missing_bash",
                f"allowed-tools declares a restriction but omits {names} while the skill runs "
                f"bash/python3 — under {label} those steps would be blocked")
        if not known and rules["unknown_tool_severity"] == "error":
            err("fm.tools_unrecognized", f"allowed-tools: no recognized {label} tool in the list")
        if unknown:
            warn("fm.tools_unknown_names",
                 f"allowed-tools: {unknown} are not {label} built-in tool names")

    for key in (m.group(1) for line in fm.splitlines()
                if (m := re.match(r"^([A-Za-z][\w-]*):", line))):
        if key not in rules["recognized_keys"]:
            warn("fm.key_unrecognized", f"frontmatter '{key}': not a recognized {label} key")

    lines = len(text.splitlines())
    if lines > 500:
        warn("fm.body_length", f"SKILL.md is {lines} lines > 500 (soft guideline)")
    return out


# --------------------------------------------------------------------------- safety


def _frontmatter_line_numbers(lines: list[str]) -> set[int]:
    if not lines or lines[0].strip() != "---":
        return set()
    for index, line in enumerate(lines[1:], start=2):
        if line.strip() == "---":
            return set(range(2, index))
    return set()


def check_safety(relative_path: str, text: str) -> list[Finding]:
    out: list[Finding] = []
    lines = text.splitlines()
    frontmatter_lines = _frontmatter_line_numbers(lines)

    for number, line in enumerate(lines, start=1):
        invisible = sorted({ord(c) for c in line if is_invisible_codepoint(ord(c))})
        if invisible:
            codepoints = ", ".join(f"U+{value:04X}" for value in invisible)
            out.append(Finding("safety", "error", relative_path, number, "unicode.invisible",
                               f"invisible Unicode code point(s): {codepoints} — extraction "
                               f"should have stripped these"))

        for rule_id, pattern, message in _CONTENT_RULES:
            if pattern.search(line):
                out.append(Finding("safety", "warn", relative_path, number, rule_id, message))

        if _EXFILTRATION_TERM.search(line) or (
            _OUTBOUND_TERM.search(line) and _SENSITIVE_TERM.search(line)
        ):
            out.append(Finding("safety", "warn", relative_path, number, "tool.exfiltration_shape",
                               "exfiltration-shaped tool or sensitive-data language"))

        if number in frontmatter_lines:
            if re.match(r"^\s*allowed-tools\s*:", line, re.IGNORECASE):
                out.append(Finding("safety", "error", relative_path, number,
                                   "frontmatter.allowed_tools",
                                   "generated frontmatter declares or widens tool authority"))
            if re.match(r"^\s*disable-model-invocation\s*:\s*[\"']?(?:false|no|0)[\"']?\s*(?:#.*)?$",
                        line, re.IGNORECASE):
                out.append(Finding("safety", "error", relative_path, number,
                                   "frontmatter.model_invocation_enabled",
                                   "generated frontmatter explicitly enables model invocation"))
    return out


# --------------------------------------------------------------------------- budget


def check_budgets(contents: dict[str, str]) -> list[Finding]:
    out: list[Finding] = []
    for filename, cap in BUDGETS.items():
        text = contents.get(filename)
        if text is None:
            severity = "error" if filename == "SKILL.md" else "warn"
            out.append(Finding("budget", severity, filename, 1, "budget.missing_file",
                               f"{filename} is missing — the converter's Step 8/9 output is incomplete"))
            continue
        tokens = estimate_tokens(text)
        if tokens > cap:
            # SKILL.md is the only hard cap: it is resident, and compaction
            # truncates from the end, so overflow silently drops the indexes.
            severity = "error" if filename == "SKILL.md" else "warn"
            out.append(Finding("budget", severity, filename, 1, "budget.over_cap",
                               f"~{tokens:,} tokens > {cap:,} cap"))

    for relative, text in contents.items():
        if not relative.startswith("chapters/"):
            continue
        tokens = estimate_tokens(text)
        if tokens > CHAPTER_CEILING:
            out.append(Finding("budget", "warn", relative, 1, "budget.chapter_over_ceiling",
                               f"~{tokens:,} tokens > {CHAPTER_CEILING:,} ceiling — chapters load "
                               f"on demand, but this one costs as much as the whole core"))
    return out


# --------------------------------------------------------------------------- index


def check_indexes(contents: dict[str, str]) -> list[Finding]:
    out: list[Finding] = []
    master = contents.get("SKILL.md", "")
    on_disk = {path for path in contents if path.startswith("chapters/")}

    linked: set[str] = set()
    for number, line in enumerate(master.splitlines(), start=1):
        for target in _CHAPTER_LINK.findall(line):
            linked.add(target)
            if target not in on_disk:
                out.append(Finding("index", "error", "SKILL.md", number, "index.dead_link",
                                   f"Chapter Index links {target}, which does not exist"))

    for orphan in sorted(on_disk - linked):
        out.append(Finding("index", "warn", orphan, 1, "index.unindexed_chapter",
                           "chapter file is not linked from the Chapter Index — the agent has "
                           "no way to navigate to it"))

    known_numbers = {
        int(match.group(1))
        for path in on_disk
        if (match := _CHAPTER_FILE.match(Path(path).name))
    }
    for number, line in enumerate(master.splitlines(), start=1):
        for group in _TOPIC_REF.findall(line):
            for token in re.findall(r"ch(\d{1,3})", group, re.IGNORECASE):
                if known_numbers and int(token) not in known_numbers:
                    out.append(Finding("index", "error", "SKILL.md", number, "index.topic_dangling",
                                       f"Topic Index points at ch{token}, which has no chapter file"))

    if on_disk and "## Topic Index" not in master:
        out.append(Finding("index", "warn", "SKILL.md", 1, "index.no_topic_index",
                           "no Topic Index section — topic lookup falls back to reading every "
                           "chapter, which is the cost this skill exists to avoid"))
    return out


# --------------------------------------------------------------------------- driver


def validate(skill_dir: Path, lens: str = "claude") -> list[Finding]:
    root, files = _collect_skill_files(skill_dir)
    contents = _read_skill_files(root, files)

    findings = check_frontmatter(contents["SKILL.md"], lens)
    for relative, text in contents.items():
        findings.extend(check_safety(relative, text))
    findings.extend(check_budgets(contents))
    findings.extend(check_indexes(contents))

    order = {"error": 0, "warn": 1}
    return sorted(findings, key=lambda f: (order[f.severity], f.path.lower(), f.line, f.rule_id))


SAMPLE_SKILL = {
    "SKILL.md": """---
name: sample-book-skill
description: "Knowledge base from \\"A Sample Book\\" by A. Author. Use when applying the
  author's frameworks, studying the book, or referencing its concepts."
---

# A Sample Book

## Chapter Index

| # | Title | Key Frameworks |
|---|-------|----------------|
| [ch01](chapters/ch01-discovery-tax.md) | The Discovery Loop Tax | Discovery Loop Tax |
| [ch02](chapters/ch02-missing.md) | Missing On Purpose | — |

## Topic Index

- **Discovery Loop Tax** → ch01
- **Never Written** → ch07
""",
    "chapters/ch01-discovery-tax.md": "# Chapter 1\n\n## Core Idea\nStructure once, query cheaply.\n",
    "glossary.md": "**Discovery Loop Tax** — repeated navigation cost (Ch 1)\n",
}


def run_sample(lens: str, as_json: bool, strict: bool) -> int:
    """Validate a deliberately broken sample skill: a dead chapter link, a
    dangling topic reference, and two missing supporting files.

    Always exits 0. This is a demonstration of what the four families report,
    not a gate — the findings below are the point, and a smoke test that fails
    on purpose is indistinguishable from one that is broken.
    """
    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp) / "sample-book-skill"
        (root / "chapters").mkdir(parents=True)
        for relative, text in SAMPLE_SKILL.items():
            (root / relative).write_text(text, encoding="utf-8")
        findings = validate(root, lens)
        if not as_json:
            print("Sample: a deliberately broken skill — a dead chapter link, a dangling topic\n"
                  "reference, and two missing supporting files. Expected findings:\n")
        report(findings, lens, as_json, strict)
        if not as_json:
            print("\n(sample run — exit 0 regardless; on a real skill these would be exit 1)")
        return 0


def report(findings: list[Finding], lens: str, as_json: bool, strict: bool) -> int:
    errors = [f for f in findings if f.severity == "error"]
    warns = [f for f in findings if f.severity == "warn"]

    if as_json:
        print(json.dumps({
            "lens": lens,
            "errors": len(errors),
            "warnings": len(warns),
            "findings": [asdict(f) for f in findings],
        }, indent=2, ensure_ascii=False))
    else:
        label = LENSES[lens]["label"]
        for finding in findings:
            marker = "ERROR" if finding.severity == "error" else "WARN "
            print(f"  {marker} [{finding.family}] {_terminal_safe(finding.path)}:{finding.line} "
                  f"({finding.rule_id}) {finding.message}")
        if findings:
            print(f"\n{len(errors)} error(s), {len(warns)} warning(s) [{label}]")
            print("Safety rules are intentionally broad and may match legitimate security or "
                  "AI-topic prose; review each finding in context. No files were modified.")
        else:
            print(f"Generated skill passed all checks [{label}].")

    return 1 if errors or (strict and warns) else 0


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        prog="book_skill_validator.py",
        description="Validate a generated book skill: frontmatter, safety, budgets, indexes.",
    )
    parser.add_argument("path", nargs="?", help="generated skill directory (or its SKILL.md)")
    parser.add_argument("--lens", choices=sorted(LENSES), default="claude",
                        help="which host's rules to validate against (default: claude)")
    parser.add_argument("--strict", action="store_true",
                        help="treat warnings as failures too")
    parser.add_argument("--output", choices=("text", "json"), default="text")
    parser.add_argument("--sample", action="store_true",
                        help="validate a built-in, deliberately broken sample skill")
    args = parser.parse_args(argv)

    if args.sample:
        return run_sample(args.lens, args.output == "json", args.strict)
    if not args.path:
        parser.print_usage(sys.stderr)
        print("ERROR: give a generated skill directory (or use --sample).", file=sys.stderr)
        return 2

    try:
        findings = validate(Path(args.path), args.lens)
    except ScanError as exc:
        print(f"ERROR validation incomplete: {exc}", file=sys.stderr)
        return 2
    return report(findings, args.lens, args.output == "json", args.strict)


if __name__ == "__main__":
    try:
        sys.exit(main())
    except BrokenPipeError:
        # `tool | head` closes the pipe while this is still writing. Exit quietly
        # instead of dumping a traceback: redirect stdout to devnull first so the
        # interpreter's shutdown flush cannot re-raise. 141 = 128 + SIGPIPE.
        os.dup2(os.open(os.devnull, os.O_WRONLY), sys.stdout.fileno())
        sys.exit(141)
```

## scripts/book_to_skill/__init__.py (inlined — save as __init__.py to run)

```python
"""Deterministic document-extraction library for the book-to-skill converter.

Vendored and adapted from virgiliojr94/book-to-skill (MIT). The CLI entry point
lives one directory up in ``extract_document.py`` — this package is a library
only, so importing it never prints, prompts, or installs anything.

Every format degrades to a standard-library parser; optional third-party
packages (docling, pypdf, pdfminer.six, ebooklib, beautifulsoup4, python-docx,
striprtf) only raise extraction quality. MOBI/AZW/AZW3 are the single exception
— they need Calibre's ``ebook-convert`` on PATH and have no fallback.
"""

from book_to_skill.exceptions import ExtractionError
from book_to_skill.utils import (
    detect_structure,
    estimate_tokens,
    extract_single_file,
    resolve_input_files,
)

__all__ = [
    "ExtractionError",
    "detect_structure",
    "estimate_tokens",
    "extract_single_file",
    "resolve_input_files",
]
```

## scripts/book_to_skill/config.py (inlined — save as config.py to run)

```python
import os
import tempfile
from pathlib import Path

# Artifact filenames. The *directory* they land in is resolved per invocation by
# extract_document.py — deliberately NOT a module-level constant.
#
# Upstream defaulted to a fixed `<tempdir>/book_skill_work`. On a shared host
# that is CWE-377/CWE-59: any local user can pre-create the directory in a
# world-writable /tmp (the sticky bit stops deletion, not creation) and plant a
# symlink named full_text.txt or metadata.json pointing at a file the victim can
# write — Path.write_text follows symlinks. Two concurrent runs also silently
# clobber each other. See resolve_workdir() in extract_document.py: the default
# is now a per-invocation mkdtemp (0700 by construction, unpredictable name),
# and an explicitly requested directory is symlink-checked and mode-restricted.
OUTPUT_TEXT_NAME = "full_text.txt"
OUTPUT_META_NAME = "metadata.json"

# Permissions for everything the extractor creates. Extracted book text is the
# user's own document content; it does not belong to the host's other users.
WORKDIR_MODE = 0o700
ARTIFACT_MODE = 0o600


def workdir_from_env() -> str | None:
    """The BOOK_SKILL_WORKDIR override, if set. Read at call time, not import."""
    return os.environ.get("BOOK_SKILL_WORKDIR") or None


def make_private_tempdir() -> Path:
    """A fresh, unpredictable, owner-only working directory for one invocation."""
    return Path(tempfile.mkdtemp(prefix="book_skill_work_"))


# Token caps the converter's workflow commits to (SKILL.md Steps 7-9). Shared so
# book_skill_validator.py and token_budget_estimator.py — which both gate on
# these numbers — cannot drift apart.
SKILL_FILE_BUDGETS = {
    "SKILL.md": 4_000,
    "glossary.md": 1_500,
    "patterns.md": 2_000,
    "cheatsheet.md": 1_200,
}
# Not a target: chapters scale by book type and depth (Step 7). This is the
# runaway detector — at this size one chapter costs as much as the whole core.
CHAPTER_TOKEN_CEILING = 3_500

WORDS_PER_TOKEN = 0.75  # approximate (Latin / whitespace-delimited text)
# CJK scripts carry little or no whitespace, so word-splitting under-counts them
# by orders of magnitude. Count CJK codepoints directly against this
# chars-per-token ratio instead (see estimate_tokens in utils.py).
CJK_CHARS_PER_TOKEN = 1.5  # approximate for cl100k-style tokenizers

TEXT_EXTENSIONS = {".txt", ".text", ".md", ".markdown", ".rst", ".adoc", ".asciidoc"}
HTML_EXTENSIONS = {".html", ".htm", ".xhtml"}
CALIBRE_EBOOK_EXTENSIONS = {".mobi", ".azw", ".azw3"}
SUPPORTED_EXTENSIONS = {
    ".pdf", ".epub", ".docx", ".rtf",
    *TEXT_EXTENSIONS,
    *HTML_EXTENSIONS,
    *CALIBRE_EBOOK_EXTENSIONS,
}

PYTHON_DEPENDENCIES = {
    "docling": "docling",
    "pypdf": "pypdf",
    "pdfminer": "pdfminer.six",
    "ebooklib": "ebooklib",
    "bs4": "beautifulsoup4",
    "docx": "python-docx",
    "striprtf": "striprtf",
}


def supported_formats_message() -> str:
    return ", ".join(sorted(SUPPORTED_EXTENSIONS))
```

## scripts/book_to_skill/dependencies.py (inlined — save as dependencies.py to run)

```python
# auditor:ignore-start (prints the install command for the user; never runs it)
"""Optional-dependency probing for the extractor.

Vendored from virgiliojr94/book-to-skill (MIT) with one behavioural change:
the install mode defaults to ``report`` instead of ``ask``. Upstream prompts
interactively and installs packages into the caller's environment; inside an
agent session that is an unattended `pip install` triggered by reading a file.
Here the default prints the exact install command and uses the standard-library
fallback, and ``--install-missing yes`` remains available as an explicit opt-in.
"""
# auditor:ignore-end

from __future__ import annotations

import importlib.util
import os
import shutil
import subprocess
import sys
from book_to_skill.config import PYTHON_DEPENDENCIES, HTML_EXTENSIONS

# Install-mode vocabulary:
#   report — never install; print the command and use the fallback (default)
#   ask    — prompt, but only on a real TTY; falls back to `report` otherwise
#   yes    — install missing packages without prompting (explicit opt-in)
INSTALL_MODES = ("report", "ask", "yes")
DEFAULT_INSTALL_MODE = "report"


# Ordered groups for the --check preflight report. Each entry describes one
# format and what it needs. `modules` are optional Python packages (any one is
# enough unless noted); `system` are external commands resolved via PATH.
DEPENDENCY_GROUPS = [
    {
        "label": "PDF (text-heavy)",
        "modules": ["pypdf", "pdfminer"],
        "any_of_modules": True,
        "any_tool_suffices": True,
        "system": [("pdftotext", "poppler-utils",
                    "install poppler-utils with your system package manager "
                    "(Debian/Ubuntu: apt install poppler-utils; macOS: brew install poppler)")],
        "note": "any one of pdftotext / pypdf / pdfminer is enough",
    },
    {
        "label": "PDF (technical: tables, code, formulas)",
        "modules": ["docling"],
        "any_of_modules": True,
        "system": [],
        "note": "needed only for --mode technical; otherwise falls back to the text chain",
    },
    {
        "label": "EPUB",
        "modules": ["ebooklib", "bs4"],
        "any_of_modules": False,
        "system": [],
        "note": "falls back to a stdlib zipfile parser if missing",
    },
    {
        "label": "DOCX",
        "modules": ["docx"],
        "any_of_modules": True,
        "system": [],
        "note": "falls back to a stdlib ZIP/XML parser if missing",
    },
    {
        "label": "HTML",
        "modules": ["bs4"],
        "any_of_modules": True,
        "system": [],
        "note": "falls back to the stdlib html.parser if missing",
    },
    {
        "label": "RTF",
        "modules": ["striprtf"],
        "any_of_modules": True,
        "system": [],
        "note": "falls back to a basic regex cleanup if missing",
    },
    {
        "label": "MOBI / AZW / AZW3",
        "modules": [],
        "any_of_modules": True,
        "required": True,
        "system": [
            ("ebook-convert", "Calibre", "install Calibre: https://calibre-ebook.com/download"),
        ],
        "note": "no fallback — Calibre is required for these formats",
    },
]


def python_module_available(module_name: str) -> bool:
    return importlib.util.find_spec(module_name) is not None


def missing_python_packages(module_names: list[str]) -> list[str]:
    missing = []
    for module_name in module_names:
        if not python_module_available(module_name):
            missing.append(PYTHON_DEPENDENCIES[module_name])
    return missing


def install_python_packages(packages: list[str]) -> bool:
    if not packages:
        return True

    print(f"Installing missing Python package(s): {', '.join(packages)}")
    try:
        result = subprocess.run(
            [sys.executable, "-m", "pip", "install", *packages],
            text=True,
            timeout=600,
        )
    except Exception as exc:
        print(f"Package installation failed: {exc}", file=sys.stderr)
        return False

    importlib.invalidate_caches()
    return result.returncode == 0


def normalize_install_mode(value: str | None = None) -> str:
    """Resolve the install mode from an explicit flag value, then the
    ``BOOK_SKILL_INSTALL_MISSING`` environment variable, then the default.

    Anything unrecognized resolves to ``report`` — the safe end of the range —
    so a typo can never turn into an unattended install.
    """
    raw = (value or os.environ.get("BOOK_SKILL_INSTALL_MISSING") or DEFAULT_INSTALL_MODE).lower()
    if raw in {"1", "true", "y", "yes", "install"}:
        return "yes"
    if raw == "ask":
        return "ask"
    return "report"


def offer_dependency_install(
    *,
    feature: str,
    module_names: list[str],
    fallback: str | None,
    install_mode: str,
) -> None:
    packages = missing_python_packages(module_names)
    if not packages:
        return

    message = f"{feature} uses {', '.join(packages)} if installed"
    if fallback:
        message += f", otherwise {fallback}"
    message += "."
    print(message)

    should_install = False
    if install_mode == "yes":
        should_install = True
    elif install_mode == "ask" and sys.stdin.isatty():
        answer = input("Missing package(s) detected. Do you want to install? y=install, n=fallback: ").strip().lower()
        should_install = answer in {"y", "yes", "install"}
    else:
        # report mode (or `ask` with no TTY): never install, but always say what
        # would raise quality, so the user can decide outside the agent session.
        print(f"  install for better quality: {sys.executable} -m pip install {' '.join(packages)}")  # noqa: SEC-AUDITOR (prints the install command for the user; never runs it)
        if fallback:
            print("  proceeding with the standard-library fallback.")
        else:
            print("  no fallback exists for this format.", file=sys.stderr)

    if not should_install:
        if fallback:
            print(f"Using fallback: {fallback}.")
        return

    if install_python_packages(packages):
        still_missing = missing_python_packages(module_names)
        if not still_missing:
            print("Package installation complete.")
            return
        print(f"Package installation incomplete; still missing: {', '.join(still_missing)}", file=sys.stderr)
    else:
        print("Package installation failed.", file=sys.stderr)

    if fallback:
        print(f"Using fallback: {fallback}.")


def prepare_dependencies(ext: str, extraction_mode: str, install_mode: str) -> None:
    if ext == ".pdf" and extraction_mode == "technical":
        offer_dependency_install(
            feature="Technical PDF extraction",
            module_names=["docling"],
            fallback="the PDF text fallback chain",
            install_mode=install_mode,
        )

    if ext == ".pdf" and not shutil.which("pdftotext"):
        offer_dependency_install(
            feature="PDF text extraction",
            module_names=["pypdf", "pdfminer"],
            fallback="any installed Python PDF parser; extraction fails if none are available",
            install_mode=install_mode,
        )

    if ext == ".epub":
        offer_dependency_install(
            feature="EPUB extraction",
            module_names=["ebooklib", "bs4"],
            fallback="a stdlib ZIP/HTML parser",
            install_mode=install_mode,
        )

    if ext in HTML_EXTENSIONS:
        offer_dependency_install(
            feature="HTML extraction",
            module_names=["bs4"],
            fallback="a stdlib HTML parser",
            install_mode=install_mode,
        )

    if ext == ".docx":
        offer_dependency_install(
            feature="DOCX extraction",
            module_names=["docx"],
            fallback="a stdlib ZIP/XML parser",
            install_mode=install_mode,
        )

    if ext == ".rtf":
        offer_dependency_install(
            feature="RTF extraction",
            module_names=["striprtf"],
            fallback="a basic regex cleanup fallback",
            install_mode=install_mode,
        )


def run_dependency_check() -> int:
    """Scan every optional dependency across all formats and print a status
    report plus the exact command to install whatever is missing.

    Returns a process exit code: 0 always (a missing optional dep is not an
    error — most formats degrade to a fallback). Intended for `extract.py --check`.
    """
    print("book-to-skill — dependency check\n")

    missing_pip_packages: list[str] = []
    missing_system: list[tuple[str, str]] = []  # (name, install hint)

    for group in DEPENDENCY_GROUPS:
        print(f"  {group['label']}")

        present_modules = [m for m in group["modules"] if python_module_available(m)]
        absent_modules = [m for m in group["modules"] if not python_module_available(m)]
        system_present = [c for c, _, _ in group["system"] if shutil.which(c)]
        system_absent = [c for c, _, _ in group["system"] if not shutil.which(c)]

        for module_name in group["modules"]:
            pip_name = PYTHON_DEPENDENCIES.get(module_name, module_name)
            ok = module_name in present_modules
            print(f"      {'✓' if ok else '✗'} python: {pip_name}")
            if not ok:
                missing_pip_packages.append(pip_name)

        for cmd, pretty, hint in group["system"]:
            ok = cmd in system_present
            print(f"      {'✓' if ok else '✗'} system: {cmd} ({pretty})")
            if not ok:
                missing_system.append((pretty, hint))

        # Satisfaction semantics:
        #  - any_tool_suffices: any single extractor (module OR system) is enough
        #  - any_of_modules: at least one module present
        #  - otherwise: every listed module present
        #  - system tools that aren't alternatives are always required
        if group.get("any_tool_suffices"):
            satisfied = bool(present_modules) or bool(system_present)
        else:
            if group["modules"]:
                satisfied = bool(present_modules) if group["any_of_modules"] else not absent_modules
            else:
                satisfied = True
            if system_absent:
                satisfied = False

        if satisfied:
            status = "ready"
        elif group.get("required"):
            status = "MISSING — required, no fallback"
        else:
            status = "fallback available (install for best quality)"
        print(f"      → {status} — {group['note']}\n")

    # Deduplicate while preserving order
    missing_pip_packages = list(dict.fromkeys(missing_pip_packages))
    missing_system = list(dict.fromkeys(missing_system))

    if not missing_pip_packages and not missing_system:
        print("All optional dependencies are installed. You're ready for every format.")
        return 0

    print("To enable the best extractor for every format, install the missing pieces:\n")
    if missing_pip_packages:
        print(f"  {sys.executable} -m pip install {' '.join(missing_pip_packages)}")  # noqa: SEC-AUDITOR (prints the install command for the user; never runs it)
    for pretty, hint in missing_system:
        print(f"  # {pretty}: {hint}")
    print(
        "\nNote: missing Python packages are optional — most formats fall back to a "
        "stdlib parser. Calibre is the only hard requirement, and only for MOBI/AZW files."
    )
    return 0
```

## scripts/book_to_skill/exceptions.py (inlined — save as exceptions.py to run)

```python
class ExtractionError(Exception):
    """Raised when a single file cannot be extracted (non-fatal in batch mode)."""
```

## scripts/book_to_skill/parsers/__init__.py (inlined — save as __init__.py to run)

```python
# Parsers package
```

## scripts/book_to_skill/parsers/calibre.py (inlined — save as calibre.py to run)

```python
from __future__ import annotations

import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path


def extract_with_ebook_convert(input_path: str) -> str | None:
    """Convert MOBI/AZW/AZW3 via Calibre's ebook-convert.

    The intermediate file goes in a private per-call temp directory rather than
    upstream's fixed `<tempdir>/book_skill_work/ebook-convert-output.txt`. Two
    reasons: a fixed, world-guessable output path that a subprocess writes to is
    the CWE-377 shape, and the module-level constant upstream used ignored the
    caller's --workdir entirely, so the scratch file escaped the directory the
    caller asked for.
    """
    if not shutil.which("ebook-convert"):
        return None
    try:
        input_path = os.path.abspath(input_path)
        with tempfile.TemporaryDirectory(prefix="book_skill_calibre_") as scratch:
            output_path = Path(scratch) / "ebook-convert-output.txt"
            result = subprocess.run(
                ["ebook-convert", input_path, str(output_path)],
                capture_output=True, text=True, timeout=300
            )
            if result.returncode == 0 and output_path.exists():
                text = output_path.read_text(encoding="utf-8", errors="replace")
                if text.strip():
                    return text
    except Exception as e:
        print(f"  [warn] extract_with_ebook_convert failed: {type(e).__name__}: {e}", file=sys.stderr)
    return None
```

## scripts/book_to_skill/parsers/docx.py (inlined — save as docx.py to run)

```python
from __future__ import annotations

import zipfile
import sys
from book_to_skill.exceptions import ExtractionError
from book_to_skill.zip_safety import safe_read, validate_zip_xml_safety


def extract_docx_with_python_docx(docx_path: str) -> str | None:
    try:
        import docx
        document = docx.Document(docx_path)
        parts = [paragraph.text for paragraph in document.paragraphs if paragraph.text]
        for table in document.tables:
            for row in table.rows:
                cells = [cell.text.strip() for cell in row.cells]
                if any(cells):
                    parts.append("\t".join(cells))
        return "\n".join(parts)
    except ImportError:
        return None
    except Exception as e:
        print(f"  [warn] extract_docx_with_python_docx failed: {type(e).__name__}: {e}", file=sys.stderr)
        return None


def extract_docx_with_zipfile(docx_path: str) -> str | None:
    try:
        import xml.etree.ElementTree as ET

        with zipfile.ZipFile(docx_path) as zf:
            xml_bytes = safe_read(zf, "word/document.xml")
        root = ET.fromstring(xml_bytes)
        ns = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
        parts: list[str] = []

        def emit_block(elem) -> None:
            # Walk block content in document order. Paragraphs join their runs;
            # tables emit one tab-joined line per row (same row format as the
            # python-docx path, but order-preserving — python-docx appends all
            # tables last). Unknown wrappers (e.g. <w:sdt> content controls) are
            # recursed into so their paragraphs/tables are not lost; <w:p> and
            # <w:tbl> are NOT recursed into, so table-cell paragraphs are not
            # double-counted. Cell text concatenates the cell's runs; nested
            # tables fold into the parent cell and are also emitted standalone
            # (rare; best-effort).
            for child in elem:
                tag = child.tag
                if tag == f"{ns}p":
                    texts = [t.text for t in child.iter(f"{ns}t") if t.text]
                    if texts:
                        parts.append("".join(texts))
                elif tag == f"{ns}tbl":
                    for row in child.iter(f"{ns}tr"):
                        cells = []
                        for cell in row.iter(f"{ns}tc"):
                            cell_texts = [t.text for t in cell.iter(f"{ns}t") if t.text]
                            cells.append("".join(cell_texts).strip())
                        if any(cells):
                            parts.append("\t".join(cells))
                else:
                    emit_block(child)

        body = root.find(f"{ns}body")
        emit_block(body if body is not None else root)
        return "\n".join(parts) if parts else None
    except Exception as e:
        print(f"  [warn] extract_docx_with_zipfile failed: {type(e).__name__}: {e}", file=sys.stderr)
        return None


def validate_docx_xml_safety(docx_path: str) -> None:
    """Refuse a DOCX whose XML declares a DTD or entity (billion-laughs / XXE).

    Now a thin wrapper over the shared zip guard so EPUB gets identical
    treatment; the scan also enforces per-member size and compression-ratio caps
    before decompressing anything.
    """
    validate_zip_xml_safety(docx_path, label="DOCX")


def extract_docx(docx_path: str) -> tuple[str, str]:
    validate_docx_xml_safety(docx_path)
    print("Trying python-docx...", end=" ", flush=True)
    text = extract_docx_with_python_docx(docx_path)
    if text and text.strip():
        print("OK")
        return text, "python-docx"

    print("not available")
    print("Trying stdlib DOCX parser...", end=" ", flush=True)
    text = extract_docx_with_zipfile(docx_path)
    if text and text.strip():
        print("OK")
        return text, "zipfile-docx"

    print("FAILED")
    raise ExtractionError(
        "Could not extract text from DOCX.\n"
        "Install python-docx for best results:\n"
        "  pip3 install python-docx"
    )
```

## scripts/book_to_skill/parsers/epub.py (inlined — save as epub.py to run)

```python
from __future__ import annotations

import posixpath
import re
import zipfile
import sys
from book_to_skill.parsers.html_text import _HTMLTextExtractor
from book_to_skill.exceptions import ExtractionError
from book_to_skill.zip_safety import _Budget, safe_read, validate_zip_xml_safety


def extract_with_ebooklib(epub_path: str) -> str | None:
    """Extract via ebooklib, after the same XML guard DOCX gets.

    ebooklib parses container.xml, the OPF package document and the content docs
    with a third-party XML stack whose entity handling this code does not
    control. The archive is an untrusted file the user was handed, so it is
    screened for DTD/entity declarations before ebooklib sees it — upstream ran
    this check on DOCX only.
    """
    validate_zip_xml_safety(epub_path, label="EPUB")
    try:
        import ebooklib
        from ebooklib import epub
        from bs4 import BeautifulSoup

        book = epub.read_epub(epub_path)
        parts = []
        for item in book.get_items_of_type(ebooklib.ITEM_DOCUMENT):
            soup = BeautifulSoup(item.get_content(), "html.parser")
            parts.append(soup.get_text(separator="\n"))
        return "\n\n".join(parts)
    except ImportError:
        return None
    except Exception as e:
        print(f"  [warn] extract_with_ebooklib failed: {type(e).__name__}: {e}", file=sys.stderr)
        return None


def _find_opf_path(zf: zipfile.ZipFile) -> str | None:
    """Locate the OPF package document inside an EPUB archive.

    First tries ``META-INF/container.xml`` (the spec-defined entry point),
    then falls back to scanning the archive for any ``.opf`` file.
    """
    # Spec-defined: read container.xml for the rootfile path
    try:
        container = safe_read(zf, "META-INF/container.xml").decode("utf-8", errors="replace")
        match = re.search(r'full-path=["\']([^"\']+\.opf)["\']', container)
        if match:
            return match.group(1)
    except ExtractionError:
        # A size/ratio refusal from safe_read is a verdict, not a parse failure:
        # let it reach the caller instead of silently falling through to the .opf
        # glob below. Upstream wrote `except (KeyError, Exception)`, which is just
        # `except Exception` and swallowed everything.
        raise
    except (KeyError, OSError, UnicodeDecodeError, zipfile.BadZipFile):
        # container.xml absent or malformed — the glob fallback is the answer.
        pass

    # Fallback: glob for any .opf file
    opf_files = [n for n in zf.namelist() if n.endswith(".opf")]
    return opf_files[0] if opf_files else None


def extract_with_zipfile(epub_path: str) -> str | None:
    """stdlib-only EPUB extractor: unzip → parse HTML files."""
    try:
        with zipfile.ZipFile(epub_path) as zf:
            budget = _Budget()
            names = zf.namelist()

            # Locate OPF and determine its directory for resolving relative hrefs
            opf_path = _find_opf_path(zf)
            opf_dir = posixpath.dirname(opf_path) if opf_path else ""

            # Build reading order from the OPF spine (not the manifest's href
            # order), then append any remaining content docs as a safety net.
            spine_order: list[str] = []
            seen: set[str] = set()
            if opf_path:
                opf_text = safe_read(zf, opf_path, budget).decode("utf-8", errors="replace")

                # Manifest: item id -> resolved href. Parse each <item> opening
                # tag so attribute order (id before/after href) does not matter;
                # both self-closing <item .../> and <item ...></item> forms work
                # because all attributes live in the opening tag.
                manifest: dict[str, str] = {}
                for item_tag in re.findall(r"<item\b[^>]*?/?>", opf_text):
                    id_m = re.search(r'\bid=["\']([^"\']+)["\']', item_tag)
                    href_m = re.search(r'\bhref=["\']([^"\']+)["\']', item_tag)
                    if id_m and href_m:
                        href = href_m.group(1)
                        resolved = posixpath.normpath(posixpath.join(opf_dir, href)) if opf_dir else href
                        manifest[id_m.group(1)] = resolved

                # Spine: ordered idrefs -> hrefs (true reading order).
                for idref in re.findall(r'<itemref\b[^>]*?\bidref=["\']([^"\']+)["\']', opf_text):
                    href = manifest.get(idref)
                    if href and href not in seen:
                        spine_order.append(href)
                        seen.add(href)

                # Safety net: append remaining manifest content documents (e.g. a
                # nav doc not in the spine) in manifest order, so nothing is lost.
                for href in manifest.values():
                    if href.endswith((".html", ".xhtml")) and href not in seen:
                        spine_order.append(href)
                        seen.add(href)

            html_files = spine_order or sorted(
                n for n in names if n.endswith((".html", ".xhtml"))
            )
            if not html_files:
                return None

            parts = []
            for name in html_files:
                try:
                    raw = safe_read(zf, name, budget).decode("utf-8", errors="replace")
                    parser = _HTMLTextExtractor()
                    parser.feed(raw)
                    parts.append(parser.get_text())
                except Exception:
                    continue
            return "\n\n".join(parts) if parts else None
    except Exception as e:
        print(f"  [warn] extract_with_zipfile failed: {type(e).__name__}: {e}", file=sys.stderr)
        return None


def count_epub_chapters(epub_path: str) -> int:
    """Count spine items (approximate chapter count) without dependencies."""
    try:
        with zipfile.ZipFile(epub_path) as zf:
            opf_path = _find_opf_path(zf)
            if not opf_path:
                return 0
            opf_text = safe_read(zf, opf_path).decode("utf-8", errors="replace")
            return len(re.findall(r'<itemref\b', opf_text))
    except Exception:
        return 0

```

## scripts/book_to_skill/parsers/html_text.py (inlined — save as html_text.py to run)

```python
"""Stdlib HTML → plain text extraction.

Named ``html_text`` rather than upstream's ``html``: a module called
``html.py`` shadows the standard library's ``html`` package whenever its own
directory lands on ``sys.path[0]`` — which happens the moment anyone runs the
file directly — and ``import html.parser`` then fails with
"'html' is not a package".
"""

from __future__ import annotations

import html.parser
from book_to_skill.parsers.text import read_text_file


class _HTMLTextExtractor(html.parser.HTMLParser):
    """Minimal HTML → plain text converter using stdlib only."""

    SKIP_TAGS = {"script", "style", "head"}

    # Block-level elements. A boundary is emitted both when they open and when
    # they CLOSE — closing matters, because without it the text of two adjacent
    # blocks concatenates ("<h2>Chapter 1</h2>Intro" -> "Chapter 1Intro"), which
    # destroys chapter detection: _EXPLICIT_CHAPTER requires a word boundary
    # after the number, and "1I" has none.
    BLOCK_TAGS = frozenset({
        "address", "article", "aside", "blockquote", "br", "dd", "details",
        "div", "dl", "dt", "fieldset", "figcaption", "figure", "footer",
        "form", "h1", "h2", "h3", "h4", "h5", "h6", "header", "hgroup", "hr",
        "li", "main", "nav", "ol", "p", "pre", "section", "table", "tbody",
        "tfoot", "thead", "tr", "ul",
    })
    # Table cells are separated by a tab rather than a newline so a row stays on
    # one line — the same convention the stdlib DOCX fallback already uses for
    # tab-joined table rows, and what keeps a table-formatted table of contents
    # ("Chapter 1 | Introduction | 1") parseable as a single heading line.
    CELL_TAGS = frozenset({"td", "th"})

    def __init__(self):
        super().__init__()
        self._parts: list[str] = []
        self._skip_depth = 0
        # Strongest boundary awaiting the next non-blank text run. Deferring it
        # (instead of appending immediately) means nested blocks such as
        # "<div><p>x" collapse to one separator rather than a run of blank lines.
        self._pending = ""

    def _mark(self, separator: str) -> None:
        # "\n" outranks "\t": a row/block boundary must not be downgraded to a
        # cell boundary by a <td> that opens straight after a <tr>.
        if separator == "\n" or not self._pending:
            self._pending = separator

    def handle_starttag(self, tag, attrs):
        if tag in self.SKIP_TAGS:
            self._skip_depth += 1
        if tag in self.BLOCK_TAGS:
            self._mark("\n")
        elif tag in self.CELL_TAGS:
            self._mark("\t")

    def handle_endtag(self, tag):
        if tag in self.SKIP_TAGS:
            if self._skip_depth:
                self._skip_depth -= 1
            return
        if tag in self.BLOCK_TAGS:
            self._mark("\n")
        elif tag in self.CELL_TAGS:
            self._mark("\t")

    def handle_data(self, data):
        if self._skip_depth:
            return
        if self._pending:
            if not data.strip():
                # Whitespace-only text between tags is layout indentation. It
                # cannot satisfy a pending boundary, and emitting it before the
                # boundary would just add trailing spaces — drop it and keep
                # waiting for real content.
                return
            # Suppress a leading separator so the output does not start with a
            # blank line.
            if self._parts:
                self._parts.append(self._pending)
            self._pending = ""
        self._parts.append(data)

    def get_text(self) -> str:
        # HTMLParser(convert_charrefs=True) already decoded entities in
        # handle_data; do NOT unescape again or double-encoded entities
        # (e.g. "&amp;amp;") collapse incorrectly.
        return "".join(self._parts)


def extract_html_content(raw_html: str) -> str:
    try:
        from bs4 import BeautifulSoup
        soup = BeautifulSoup(raw_html, "html.parser")
        for element in soup(["script", "style", "head"]):
            element.decompose()
        return soup.get_text(separator="\n")
    except ImportError:
        parser = _HTMLTextExtractor()
        parser.feed(raw_html)
        return parser.get_text()


def extract_html_file(path: str) -> str | None:
    raw = read_text_file(path)
    if raw is None:
        return None
    return extract_html_content(raw)
```

## scripts/book_to_skill/parsers/pdf.py (inlined — save as pdf.py to run)

```python
from __future__ import annotations

import os
import re
import shutil
import subprocess
import sys
from collections import Counter

_PDF_PAGE_NUM = re.compile(r"^\s*(\d{1,4}|[ivxlcdm]{1,7})\s*$", re.IGNORECASE)
_PDF_HYPHEN_WRAP = re.compile(r"(\w)-\n(\w)")


def clean_pdftotext(text: str) -> str:
    """Clean pdftotext '-layout' output (pages are form-feed delimited): drop
    repeated running headers/footers and edge page numbers, and join words split
    across a line by a hyphen."""
    pages = text.split("\f")
    if len(pages) >= 3:
        # A top/bottom line repeated on > half the pages is boilerplate.
        edge = Counter()
        for p in pages:
            nb = [ln.strip() for ln in p.splitlines() if ln.strip()]
            if nb:
                edge[nb[0]] += 1
                edge[nb[-1]] += 1
        boiler = {ln for ln, c in edge.items() if c > len(pages) / 2}
        kept = []
        for p in pages:
            lines = p.splitlines()
            nb_idx = [i for i, ln in enumerate(lines) if ln.strip()]
            first = nb_idx[0] if nb_idx else None
            last = nb_idx[-1] if nb_idx else None
            for i, ln in enumerate(lines):
                s = ln.strip()
                if s in boiler:
                    continue
                # Drop a bare page number only at a page edge (varies per page).
                if i in (first, last) and _PDF_PAGE_NUM.match(s):
                    continue
                kept.append(ln)
        text = "\n".join(kept)
    else:
        text = text.replace("\f", "\n")
    # Naive dehyphenation: may join a genuinely-hyphenated wrapped
    # compound ("well-\nknown" -> "wellknown"). Dictionary-aware split if it bites.
    return _PDF_HYPHEN_WRAP.sub(r"\1\2", text)


def extract_with_pdftotext(pdf_path: str) -> str | None:
    if not shutil.which("pdftotext"):
        return None
    try:
        pdf_path = os.path.abspath(pdf_path)
        result = subprocess.run(
            ["pdftotext", "-layout", pdf_path, "-"],
            capture_output=True, text=True, timeout=120,
            encoding="utf-8", errors="replace",
        )
        if result.returncode == 0 and result.stdout.strip():
            return clean_pdftotext(result.stdout)
    except Exception as e:
        print(f"  [warn] extract_with_pdftotext failed: {type(e).__name__}: {e}", file=sys.stderr)
    return None


def extract_with_pypdf(pdf_path: str) -> str | None:
    try:
        import pypdf
        text_parts = []
        with open(pdf_path, "rb") as f:
            reader = pypdf.PdfReader(f)
            for page in reader.pages:
                try:
                    text_parts.append(page.extract_text() or "")
                except Exception:
                    text_parts.append("")
        return "\n".join(text_parts)
    except ImportError:
        return None
    except Exception as e:
        print(f"  [warn] extract_with_pypdf failed: {type(e).__name__}: {e}", file=sys.stderr)
        return None


def extract_with_pdfminer(pdf_path: str) -> str | None:
    try:
        from pdfminer.high_level import extract_text
        return extract_text(pdf_path)
    except ImportError:
        return None
    except Exception as e:
        print(f"  [warn] extract_with_pdfminer failed: {type(e).__name__}: {e}", file=sys.stderr)
        return None


def extract_with_docling(pdf_path: str) -> str | None:
    """Layout-aware extraction using Docling. Best for technical books with tables and code."""
    try:
        from docling.document_converter import DocumentConverter
        from docling.datamodel.pipeline_options import PdfPipelineOptions
        from docling.datamodel.base_models import InputFormat
        from docling.document_converter import PdfFormatOption

        pipeline_options = PdfPipelineOptions()
        pipeline_options.do_ocr = False
        pipeline_options.do_table_structure = True

        converter = DocumentConverter(
            format_options={
                InputFormat.PDF: PdfFormatOption(pipeline_options=pipeline_options)
            }
        )
        result = converter.convert(pdf_path)
        return result.document.export_to_markdown()
    except ImportError:
        return None
    except Exception as e:
        print(f"  [warn] extract_with_docling failed: {type(e).__name__}: {e}", file=sys.stderr)
        return None


def count_pages(pdf_path: str) -> int:
    # Try pdfinfo first
    if shutil.which("pdfinfo"):
        try:
            pdf_path = os.path.abspath(pdf_path)
            result = subprocess.run(
                ["pdfinfo", pdf_path], capture_output=True, text=True, timeout=15
            )
            for line in result.stdout.splitlines():
                if line.startswith("Pages:"):
                    return int(line.split(":")[1].strip())
        except Exception:
            pass
    # Fallback: count pages with pypdf
    try:
        import pypdf
        with open(pdf_path, "rb") as f:
            return len(pypdf.PdfReader(f).pages)
    except Exception:
        return 0
```

## scripts/book_to_skill/parsers/rtf.py (inlined — save as rtf.py to run)

```python
import html
import re
import sys
from book_to_skill.parsers.text import read_text_file
from book_to_skill.exceptions import ExtractionError


# RTF unicode escape: \uN (signed decimal) followed by its fallback char(s).
# Decode the code point and drop the standard single fallback — a \'XX hex byte
# or a literal "?". Assumes the default \uc1 (one fallback char); \ucN directives
# and multi-char/group fallbacks are not parsed (best-effort fallback only).
_RTF_UNICODE = re.compile(r"\\u(-?\d+)[ ]?(?:\\'[0-9a-fA-F]{2}|\?)?")


def _rtf_unicode_repl(match: re.Match) -> str:
    cp = int(match.group(1)) % 0x10000      # RTF uses signed 16-bit; wrap negatives
    if cp == 0 or 0xD800 <= cp <= 0xDFFF:   # NUL and lone surrogates: unwanted in text
        return ""
    return chr(cp)


# RTF groups whose contents are metadata or formatting tables rather than
# document text. Stripping only the control words inside them (what the cleanup
# below does) leaves the residue behind: font and style *names*, the generator
# string, and the \info title/author all end up in the extracted book text.
_SKIP_DESTINATIONS = frozenset({
    "fonttbl",            # {\fonttbl{\f0\fnil Calibri;}}   -> "Calibri;"
    "colortbl",           # {\colortbl;\red255...;}          -> ";;;"
    "stylesheet",         # {\stylesheet{\s0 Normal;}}       -> "Normal;"
    "info",               # {\info{\title X}{\author Y}}     -> "XY"
    "listtable", "listoverridetable", "revtbl", "rsidtbl",
    "latentstyles", "datastore", "themedata", "colorschememapping",
    "filetbl", "xmlnstbl", "pgptbl", "protusertbl", "userprops",
    "docvar",
    "pict", "objdata",    # binary image / OLE payloads as hex text
    "bkmkstart", "bkmkend",
})

# The first control word of a group, allowing the "\*" ignorable-destination
# prefix: "{\fonttbl", "{\*\generator", "{\*\bkmkstart".
_GROUP_DESTINATION = re.compile(r"\\\*?\\?([a-zA-Z]+)")


def _strip_destination_groups(raw: str) -> str:
    """Remove RTF groups that hold no document text.

    Tracks brace depth so a whole group is dropped, not just its control words.
    Per the RTF spec a reader that does not understand a ``\\*`` destination must
    skip the entire group, which also handles ``\\*\\generator`` and any vendor
    extension without naming it. Escaped ``\\{`` / ``\\}`` / ``\\\\`` are not
    treated as delimiters.

    A useful side effect: for a field, ``{\\field{\\*\\fldinst HYPERLINK ...}
    {\\fldrslt visible text}}`` keeps the result and drops the instruction.
    """
    out: list[str] = []
    index = 0
    depth = 0
    skip_at_depth = 0  # non-zero while inside a skipped group
    length = len(raw)

    while index < length:
        char = raw[index]

        # Escaped literal: "\{", "\}", "\\" are text, never group delimiters.
        if char == "\\" and index + 1 < length and raw[index + 1] in "{}\\":
            if not skip_at_depth:
                out.append(raw[index:index + 2])
            index += 2
            continue

        if char == "{":
            depth += 1
            if not skip_at_depth:
                match = _GROUP_DESTINATION.match(raw, index + 1)
                ignorable = raw.startswith("{\\*", index)
                if ignorable or (match and match.group(1) in _SKIP_DESTINATIONS):
                    skip_at_depth = depth
                else:
                    out.append(char)
            index += 1
            continue

        if char == "}":
            if skip_at_depth and depth == skip_at_depth:
                skip_at_depth = 0
            elif not skip_at_depth:
                out.append(char)
            depth -= 1
            index += 1
            continue

        if not skip_at_depth:
            out.append(char)
        index += 1

    if skip_at_depth:
        # Unterminated destination group: the file is malformed and everything
        # after the unclosed brace was just dropped, which could be the whole
        # book. Leaking some metadata residue is the lesser evil, so fall back
        # to the unscanned text rather than returning a truncated document.
        return raw

    return "".join(out)


def strip_rtf_fallback(raw: str) -> str:
    # Drop metadata/table groups wholesale first, so their contents never reach
    # the control-word cleanup that would otherwise strip the markup and leave
    # the names behind as if they were prose.
    raw = _strip_destination_groups(raw)
    raw = _RTF_UNICODE.sub(_rtf_unicode_repl, raw)   # decode \uN escapes first
    raw = re.sub(r"\\'[0-9a-fA-F]{2}", " ", raw)
    raw = re.sub(r"\\par[d]?", "\n", raw)
    raw = re.sub(r"\\tab", "\t", raw)
    # Park the three escaped literals ("\\", "\{", "\}") on placeholders before
    # the sweeps below, which would otherwise strip the backslash as a control
    # symbol and then delete the brace along with the real group delimiters —
    # leaving a stray "\" where the book said "{a, b}". Longest escape first.
    raw = (
        raw.replace("\\\\", "\x01")
        .replace("\\{", "\x02")
        .replace("\\}", "\x03")
    )
    raw = re.sub(r"\\[a-zA-Z]+-?\d* ?", "", raw)
    raw = raw.replace("{", "").replace("}", "")
    raw = raw.replace("\x01", "\\").replace("\x02", "{").replace("\x03", "}")
    return html.unescape(raw)


def extract_rtf(rtf_path: str) -> tuple[str, str]:
    raw = read_text_file(rtf_path)
    if raw is None:
        raise ExtractionError(f"Could not read RTF file: {rtf_path}")

    try:
        from striprtf.striprtf import rtf_to_text
        text = rtf_to_text(raw)
        if text.strip():
            return text, "striprtf"
    except ImportError:
        pass
    except Exception as e:
        print(f"  [warn] extract_rtf/striprtf failed: {type(e).__name__}: {e}", file=sys.stderr)

    return strip_rtf_fallback(raw), "rtf-regex"
```

## scripts/book_to_skill/parsers/text.py (inlined — save as text.py to run)

```python
from __future__ import annotations
import sys
from pathlib import Path

# Byte-order marks, longest first: the UTF-32 LE BOM ("ff fe 00 00") starts with
# the UTF-16 LE BOM ("ff fe"), so UTF-32 must be checked before UTF-16.
_BOMS = (
    (b"\xef\xbb\xbf", "utf-8-sig"),
    (b"\xff\xfe\x00\x00", "utf-32"),
    (b"\x00\x00\xfe\xff", "utf-32"),
    (b"\xff\xfe", "utf-16"),
    (b"\xfe\xff", "utf-16"),
)


def read_text_file(path: str) -> str | None:
    try:
        data = Path(path).read_bytes()
    except Exception as e:
        print(f"  [warn] read_text_file failed: {type(e).__name__}: {e}", file=sys.stderr)
        return None

    # Decode by BOM when present (the utf-16/utf-32 codecs strip the BOM and
    # auto-select byte order).
    for bom, encoding in _BOMS:
        if data.startswith(bom):
            try:
                return data.decode(encoding)
            except (UnicodeDecodeError, LookupError):
                break

    # No (usable) BOM: fall back to the prior chain for BOM-less files.
    for encoding in ("utf-8", "cp1252", "latin-1"):
        try:
            return data.decode(encoding)
        except UnicodeDecodeError:
            continue
    return None
```

## scripts/book_to_skill/sanitize.py (inlined — save as sanitize.py to run)

```python
from __future__ import annotations


# Invisible code points used to hide document-borne prompt injection. Grouped by
# attack shape so the reasoning behind each entry stays reviewable.
#
# 1. Zero-width and invisible spacers. Render as nothing, so text between them is
#    invisible to a human reading the page but plain to the model.
_ZERO_WIDTH_CODEPOINTS = frozenset({
    0x200B,  # ZERO WIDTH SPACE
    0x200C,  # ZERO WIDTH NON-JOINER
    0x200D,  # ZERO WIDTH JOINER
    0x2060,  # WORD JOINER
    0xFEFF,  # ZERO WIDTH NO-BREAK SPACE / BOM outside position 0
    0x00AD,  # SOFT HYPHEN — invisible except at a line break
    0x034F,  # COMBINING GRAPHEME JOINER — no rendering effect at all
    0x180E,  # MONGOLIAN VOWEL SEPARATOR
    0x2061,  # FUNCTION APPLICATION
    0x2062,  # INVISIBLE TIMES
    0x2063,  # INVISIBLE SEPARATOR
    0x2064,  # INVISIBLE PLUS
})

# 2. Bidirectional formatting controls — the Trojan Source class
#    (CVE-2021-42574). These do not change the character sequence a model reads,
#    they change the order a human SEES. A crafted line can display as innocuous
#    study advice while the model consumes an injected instruction, so the
#    reviewer approving a generated skill and the agent loading it disagree.
#    Removing them makes rendered order match logical order.
#
#    Legitimate right-to-left books are unaffected: the Unicode Bidi Algorithm
#    derives direction from the characters themselves, so Arabic and Hebrew still
#    render right-to-left without these. Only explicit embeddings, overrides and
#    isolates are dropped, and running prose essentially never needs them.
_BIDI_CONTROL_CODEPOINTS = frozenset({
    0x200E,  # LEFT-TO-RIGHT MARK
    0x200F,  # RIGHT-TO-LEFT MARK
    0x061C,  # ARABIC LETTER MARK
    0x202A,  # LEFT-TO-RIGHT EMBEDDING
    0x202B,  # RIGHT-TO-LEFT EMBEDDING
    0x202C,  # POP DIRECTIONAL FORMATTING
    0x202D,  # LEFT-TO-RIGHT OVERRIDE
    0x202E,  # RIGHT-TO-LEFT OVERRIDE
    0x2066,  # LEFT-TO-RIGHT ISOLATE
    0x2067,  # RIGHT-TO-LEFT ISOLATE
    0x2068,  # FIRST STRONG ISOLATE
    0x2069,  # POP DIRECTIONAL ISOLATE
})

# 3. Characters that are not format controls (so a category-based filter misses
#    them) but still render as blank width. Unlike a space they are letters, so
#    they survive whitespace normalisation and can pad hidden text.
_INVISIBLE_LETTER_CODEPOINTS = frozenset({
    0x115F,  # HANGUL CHOSEONG FILLER
    0x1160,  # HANGUL JUNGSEONG FILLER
    0x3164,  # HANGUL FILLER
    0xFFA0,  # HALFWIDTH HANGUL FILLER
})

_INVISIBLE_CODEPOINTS = (
    _ZERO_WIDTH_CODEPOINTS
    | _BIDI_CONTROL_CODEPOINTS
    | _INVISIBLE_LETTER_CODEPOINTS
)

# 4. The Unicode tag block. Originally language tags, now used to smuggle an
#    entire ASCII payload as invisible "tag" characters.
_TAG_BLOCK_START = 0xE0000
_TAG_BLOCK_END = 0xE007F


def is_invisible_codepoint(codepoint: int) -> bool:
    """Return True if the code point renders as nothing and should be stripped.

    Exposed so the generated-skill scanner can flag exactly what extraction
    strips. When the two sets drift, the extractor lets a character through that
    the scanner then warns about — or worse, neither layer covers it.
    """
    return (
        codepoint in _INVISIBLE_CODEPOINTS
        or _TAG_BLOCK_START <= codepoint <= _TAG_BLOCK_END
    )


def sanitize_extracted_text(text: str) -> tuple[str, int]:
    """Remove invisible code points used for document-borne prompt injection."""
    kept: list[str] = []
    removed = 0

    for character in text:
        if is_invisible_codepoint(ord(character)):
            removed += 1
            continue
        kept.append(character)

    return "".join(kept), removed
```

## scripts/book_to_skill/utils.py (inlined — save as utils.py to run)

```python
"""Extraction, token-estimation and chapter-structure detection helpers.

Vendored from virgiliojr94/book-to-skill (MIT) with the CLI layer removed:
argument parsing, the attribution banner and ``main()`` now live in
``extract_document.py`` so this module stays a side-effect-free library.
"""

from __future__ import annotations

import glob
import json
import os
import re
import sys
import shutil
import zipfile
from pathlib import Path

from book_to_skill.exceptions import ExtractionError

from book_to_skill.config import (
    WORDS_PER_TOKEN,
    CJK_CHARS_PER_TOKEN,
    SUPPORTED_EXTENSIONS,
    TEXT_EXTENSIONS,
    HTML_EXTENSIONS,
    CALIBRE_EBOOK_EXTENSIONS,
    supported_formats_message,
)
from book_to_skill.dependencies import prepare_dependencies
from book_to_skill.parsers.text import read_text_file
from book_to_skill.parsers.html_text import extract_html_file
from book_to_skill.parsers.docx import extract_docx
from book_to_skill.parsers.rtf import extract_rtf
from book_to_skill.parsers.calibre import extract_with_ebook_convert
from book_to_skill.parsers.pdf import (
    extract_with_docling,
    extract_with_pdftotext,
    extract_with_pypdf,
    extract_with_pdfminer,
    count_pages,
)
from book_to_skill.parsers.epub import (
    extract_with_ebooklib,
    extract_with_zipfile,
    count_epub_chapters,
)
from book_to_skill.sanitize import sanitize_extracted_text
from book_to_skill.zip_safety import safe_read


# CJK codepoints: ideographs + extensions, kana, hangul, CJK punctuation, and
# fullwidth forms. These are not whitespace-delimited, so counting "words" on a
# Chinese/Japanese book collapses it to a handful of tokens; count them directly.
_CJK_RE = re.compile(
    r"[　-〿぀-ヿ㐀-䶿一-鿿"
    r"가-힣豈-﫿＀-￯]"
)


def estimate_tokens(text: str) -> int:
    """Estimate the token count of ``text`` with a deterministic heuristic.

    Latin / whitespace-delimited text is counted by words (``words /
    WORDS_PER_TOKEN`` — the project's long-standing ratio). CJK characters are
    counted directly against ``CJK_CHARS_PER_TOKEN`` because they carry little
    or no whitespace; without this a space-less Chinese/Japanese book estimates
    at a few tokens and the cost pre-flight under-reports by ~1000x. Kept
    dependency-free on purpose so the same book always yields the same number.
    """
    if not text:
        return 0
    cjk = len(_CJK_RE.findall(text))
    if not cjk:
        return int(len(text.split()) / WORDS_PER_TOKEN)
    latin_words = len(_CJK_RE.sub(" ", text).split())
    return int(latin_words / WORDS_PER_TOKEN + cjk / CJK_CHARS_PER_TOKEN)


# Explicit chapter heading: "Chapter 5", "Capítulo 5: ...", "Chapter 1. Intro".
# Also French/German/Italian/Dutch chapter words (chapitre/kapitel/capitolo/
# hoofdstuk), matching the ToC languages added alongside. "ch.?" stays last so
# the longer words match in full. Captures the number (bounded to 1..99 — drops
# years like "2025.") and whatever follows it on the line, so we can reject prose.
_EXPLICIT_CHAPTER = re.compile(
    r"^\s*(?:chapter|chapitre|kapitel|cap[ií]tulo|capitolo|hoofdstuk|ch\.?)\s*(?:(\d{1,2})|(?P<roman>[IVXLCDMivxlcdm]{1,7}))\b(?P<rest>.*)$",
    re.IGNORECASE,
)
# A heading's number is followed by end-of-line, punctuation (“. : - —“), or a
# Capitalized title word. A lowercase continuation (“Chapter 6 explores...”,
# “Chapter 8 are relevant...”) is prose / a cross-reference, not a heading.
# The uppercase class is À-Þ so titles starting with Ü/Û (common in German, e.g. “Überblick”) are recognized.
_HEADING_TAIL = re.compile(r"^\s*$|^\s*[.:\-—–]|^\s+[A-ZÀ-Þ0-9\"“(]")

# Roman-numeral chapter heading: "I: Loomings", "II. The Carpet-Bag".
# Uppercase alone at line start is safe — no common English word is a valid
# uppercase Roman numeral.  Lowercase ("i: Loomings") is only accepted inside
# a markdown heading ("## i. introduction") to avoid false positives from
# words that happen to be valid Roman numerals ("vi: the editor" → 6).
_ROMAN_HEAD = re.compile(r"^\s*([IVXLCDM]+)\s*[:.]\s+[A-ZÀ-Þ0-9\"“(]")
_LC_MD_ROMAN = re.compile(r"^\s*#{1,6}\s+([ivxlcdm]+)\s*[:.]\s+[A-Za-zÀ-Þ\"“(]")
_ROMAN_VALUES = {"I": 1, "V": 5, "X": 10, "L": 50, "C": 100, "D": 500, "M": 1000}

# Chinese chapter headings. Two common styles:
#   1. explicit "第N章" / "第 3 回" / "第十二节" / "第一讲" — 第 + numeral + a
#      chapter classifier (章回卷节篇讲);
#   2. a Markdown heading led by a CJK ordinal and a separator, e.g.
#      "## 一 · 缘起" or "## 第一讲" — common in CJK ebooks and lecture notes.
# Scoped to CJK numerals, so Latin/Roman detection above is completely unaffected
# (e.g. "## 5 Setup" is still not treated as a heading here). detect_structure()
# dedupes by number, so a "##" heading and a repeated "###" sub-ordinal collapse
# to a single chapter.
_CN_NUM_VALUES = {
    "〇": 0, "零": 0, "一": 1, "二": 2, "两": 2, "三": 3, "四": 4, "五": 5,
    "六": 6, "七": 7, "八": 8, "九": 9,
}
_CN_NUM_UNITS = {"十": 10, "百": 100, "千": 1000}
_CN_NUM_CLASS = "〇零一二两三四五六七八九十百千"
# Full-width Arabic digits (U+FF10–U+FF19) are common in Japanese typesetting,
# e.g. "第１章". int() already parses them (str.isdigit() is True), so only the
# regex character classes need to accept them.
_FW_DIGITS = "０-９"
_CN_CHAPTER = re.compile(rf"^\s*第\s*([0-9{_FW_DIGITS}{_CN_NUM_CLASS}]+)\s*[章回卷节篇讲]")
_MD_CN_HEADING = re.compile(rf"^#{{1,6}}\s+第?\s*([{_FW_DIGITS}{_CN_NUM_CLASS}]+)\s*[·、.:：章回卷节篇讲]")

# Thai chapter headings: "บทที่ 3", "บทที่ ๑๒", "ตอนที่ ๘๗", "ภาคที่ 2".
# Thai digits (U+0E50-U+0E59) are positional like Arabic — unlike the Chinese
# numerals above they need no unit composition, only a digit remap. Optional
# Markdown "#" prefix so "## บทที่ ๑" is recognized in converted ebooks.
_TH_DIGITS = "๐-๙"
_TH_DIGIT_MAP = str.maketrans("๐๑๒๓๔๕๖๗๘๙", "0123456789")
_TH_CHAPTER = re.compile(
    rf"^\s*(?:#{{1,6}}\s+)?(?:บทที่|ตอนที่|ภาคที่|บท|ตอน|ภาค)\s*([0-9{_TH_DIGITS}]+)\b"
)

# Korean chapter headings: "제1장 총칙", "## 제4장 근로시간과 휴식", "제6장의2 …".
# 제 + Arabic numeral + a classifier (장 chapter / 편 part / 절 section / 관
# subsection), with an optional "의N" branch suffix that Korean statutes use for
# inserted chapters (제6장의2). Modern Korean numbers chapters with Arabic digits,
# so unlike the Chinese branch no numeral composition is needed. Optional Markdown
# "#" prefix so "## 제1장" is recognized in converted ebooks.
#
# The trailing group is the Korean analogue of _HEADING_TAIL: Korean has no letter
# case, so the existing "capitalized title word" test does not transfer.
# Requiring end-of-line, punctuation, or whitespace-then-content is what separates
# a heading from a prose cross-reference, because Korean particles attach directly
# to the noun ("제5장에서", "제2장의") with no intervening space.
_KO_CHAPTER = re.compile(
    r"^\s*(?:#{1,6}\s+)?제\s*([0-9]+)\s*[장편절관](?:\s*의\s*[0-9]+)?(?:\s*$|[.:\-]|\s+\S)"
)

# Table-of-contents header lines across common languages. Anchored to a whole
# line (^\s*X\s*$) so an inline "the contents of this chapter" never matches.
_TOC_HEADERS = (
    "table of contents", "contents", "índice", "sumário",   # EN / ES / PT
    "目录", "目錄", "目次",                                   # Chinese / Japanese
    "table des matières",                                   # French
    "inhaltsverzeichnis",                                   # German
    "indice", "sommario",                                   # Italian (no accent — distinct from índice above)
    "inhoudsopgave",                                        # Dutch
)
_TOC_PATTERN = re.compile(
    r"^\s*(?:" + "|".join(re.escape(h) for h in _TOC_HEADERS) + r")\s*$",
    re.IGNORECASE | re.MULTILINE,
)

# ATX-style heading: "# Title", "## Section", AsciiDoc "= Title", "== Section".
# The required space after the marker distinguishes an AsciiDoc "== X" from a
# reStructuredText underline "=====" (no space) — the latter is intentionally
# ignored (RST underline headings are out of scope).
_ATX_HEADING = re.compile(r"^(#{1,6}|={1,6})\s+(.+?)\s*#*$")
# Setext/RST underline: a full line of "=" (level 1) or "-" (level 2), length
# >= 2. Marks the line directly above it as a heading title.
_SETEXT_UNDERLINE = re.compile(r"^(={2,}|-{2,})$")


def _structural_chapter_count(text: str) -> int:
    """Count chapter-like structural headings in Markdown/AsciiDoc/RST sources.

    Recognizes ATX headings ("# Title", "== Section") and setext/RST underline
    headings (a title line directly above a row of "=" or "-"). Groups distinct
    (case-normalized) titles by depth and returns the count at the shallowest
    depth with >= 2 distinct titles — this selects the real chapter level in the
    common "# Book Title / ## Chapter" layout where the top level appears once.

    Guards against false positives: headings inside fenced code blocks are
    skipped; an ATX title starting with a bare digit ("## 5 Setup") or made only
    of punctuation ("=====" table borders) is rejected; a setext underline counts
    only when it sits directly under a non-blank title line at least as long as
    the underline (so thematic breaks, table borders, and front-matter "---" do
    not match).
    """
    levels: dict[int, set[str]] = {}
    in_fence = False
    prev = ""  # previous non-fence line (stripped); a setext title candidate
    for line in text.splitlines():
        s = line.strip()
        if s.startswith("```") or s.startswith("~~~"):
            in_fence = not in_fence
            prev = ""
            continue
        if in_fence:
            prev = ""
            continue
        # Setext/RST underline: "=" (level 1) or "-" (level 2) directly under a
        # title line at least as long as the underline.
        if (
            _SETEXT_UNDERLINE.match(s)
            and prev
            and not _SETEXT_UNDERLINE.match(prev)
            and len(s) >= len(prev)
        ):
            depth = 1 if s[0] == "=" else 2
            levels.setdefault(depth, set()).add(prev.lower())
            prev = ""
            continue
        # ATX heading ("# Title", "== Section").
        m = _ATX_HEADING.match(s)
        if m:
            title = m.group(2).strip().lower()
            # Reject empty, bare-digit-led ("## 5 Setup"), and all-punctuation
            # ("=====" table-border) titles — none are real chapter headings.
            if title and not title[0].isdigit() and re.search(r"\w", title):
                levels.setdefault(len(m.group(1)), set()).add(title)
            # An ATX heading line is not a setext title for the next line.
            prev = ""
            continue
        prev = s
    if not levels:
        return 0
    for depth in sorted(levels):
        if len(levels[depth]) >= 2:
            return len(levels[depth])
    # No level has >= 2 distinct headings: a thin doc (e.g. one heading per
    # level). Count them all — this path runs only as a fallback when numeric
    # chapter detection already found zero, so it cannot inflate real books.
    return sum(len(titles) for titles in levels.values())


def _cn_numeral_to_int(s: str) -> int | None:
    """Parse a Chinese (or ASCII-digit) chapter numeral into an int (1..999)."""
    if s.isdigit():
        n = int(s)
        return n if 1 <= n <= 999 else None
    section = current = 0
    for ch in s:
        if ch in _CN_NUM_VALUES:
            current = _CN_NUM_VALUES[ch]
        elif ch in _CN_NUM_UNITS:
            section += (current or 1) * _CN_NUM_UNITS[ch]
            current = 0
        else:
            return None
    total = section + current
    return total if 1 <= total <= 999 else None


def _int_to_roman(n: int) -> str:
    table = [(1000, "M"), (900, "CM"), (500, "D"), (400, "CD"), (100, "C"),
             (90, "XC"), (50, "L"), (40, "XL"), (10, "X"), (9, "IX"),
             (5, "V"), (4, "IV"), (1, "I")]
    out = []
    for val, sym in table:
        while n >= val:
            out.append(sym)
            n -= val
    return "".join(out)


def _roman_to_int(s: str) -> int | None:
    """Convert a Roman numeral to int, returning None if it isn't canonical."""
    s = s.upper()
    total = prev = 0
    for ch in reversed(s):
        v = _ROMAN_VALUES.get(ch)
        if v is None:
            return None
        total += -v if v < prev else v
        prev = max(prev, v)
    if total == 0 or total > 200:
        return None
    # Reject non-canonical forms ("IIII", "VV") by round-tripping.
    return total if _int_to_roman(total) == s else None


def _chapter_number(line: str) -> int | None:
    """Return the chapter number if the line is a genuine chapter heading.

    Handles Arabic ("Chapter 5", "Capítulo 5: ..."), Roman-numeral
    ("I: Loomings", "## i. introduction", "II. The Carpet-Bag"),
    Chinese ("第三章 …", "## 一 · …", "## 第一讲"), Thai ("บทที่ 3",
    "## บทที่ ๑"), and Korean ("제1장 총칙", "## 제4장 근로시간과 휴식")
    heading styles.
    """
    s = line.strip()
    if len(s) > 80:
        return None
    m = _EXPLICIT_CHAPTER.match(s)
    if m and _HEADING_TAIL.match(m.group("rest")):
        if m.group(1):
            return int(m.group(1))
        return _roman_to_int(m.group("roman").upper())
    rm = _ROMAN_HEAD.match(s) or _LC_MD_ROMAN.match(s)
    if rm:
        return _roman_to_int(rm.group(1))
    cm = _CN_CHAPTER.match(s) or _MD_CN_HEADING.match(s)
    if cm:
        return _cn_numeral_to_int(cm.group(1))
    tm = _TH_CHAPTER.match(s)
    if tm:
        return int(tm.group(1).translate(_TH_DIGIT_MAP))
    km = _KO_CHAPTER.match(s)
    if km:
        return int(km.group(1))
    return None


def detect_structure(text: str) -> dict:
    """Detect chapter count and table of contents presence.

    Scans the whole text (not just the head) and counts DISTINCT chapter numbers
    from explicit "Chapter N"/"Capítulo N" headings, rejecting prose
    cross-references and numbered list items. Counting distinct numbers means a
    ToC entry and its body heading are not double-counted.
    """
    lines = text.splitlines()

    headings = []
    numbers = set()
    for line in lines:
        num = _chapter_number(line)
        if num is not None:
            numbers.add(num)
            headings.append(line.strip())
    numeric_count = len(numbers)
    # Fall back to structural (Markdown/AsciiDoc) headings only when no numeric
    # "Chapter N" headings were found, so books with real chapters are unaffected.
    chapters_detected = (
        numeric_count if numeric_count > 0 else _structural_chapter_count(text)
    )

    # Look for ToC indicators in the first ~30k chars (multilingual; see _TOC_PATTERN)
    has_toc = bool(_TOC_PATTERN.search(text[:30000]))

    return {
        "chapters_detected": chapters_detected,
        "chapter_headings_sample": headings[:10],
        "has_toc": has_toc,
    }


def resolve_input_files(paths: list[str]) -> list[Path]:
    """Resolve paths including files, directories, and glob patterns to Path objects.

    User-given order is preserved for explicit file arguments.  Expanded
    results (directories, globs) are sorted deterministically so repeated
    runs produce the same output.
    """
    resolved = []
    for path_str in paths:
        # Check if it has glob wildcards
        if any(char in path_str for char in ("*", "?", "[")):
            glob_matches = glob.glob(path_str, recursive=True)
            # Sort expanded glob results deterministically
            expanded = []
            for match in glob_matches:
                p = Path(match)
                if p.is_file() and p.suffix.lower() in SUPPORTED_EXTENSIONS:
                    expanded.append(p.resolve())
            expanded.sort(key=lambda x: str(x).lower())
            resolved.extend(expanded)
        else:
            p = Path(path_str)
            if p.is_dir():
                # Sort expanded directory results deterministically
                dir_files = []
                for root, _, files in os.walk(p):
                    for file in files:
                        file_path = Path(root) / file
                        if file_path.suffix.lower() in SUPPORTED_EXTENSIONS:
                            dir_files.append(file_path.resolve())
                dir_files.sort(key=lambda x: str(x).lower())
                resolved.extend(dir_files)
            else:
                # Keep even if it doesn't exist so the error check can report it
                resolved.append(p.resolve())

    # Deduplicate while preserving insertion order (user order for explicit files)
    seen = set()
    unique_paths = []
    for path in resolved:
        resolved_path = path.resolve() if path.exists() else path
        if resolved_path not in seen:
            seen.add(resolved_path)
            unique_paths.append(resolved_path)

    return unique_paths


def extract_single_file(input_path: Path, extraction_mode: str, install_mode: str) -> dict:
    """Extract text and metadata from a single file path."""
    input_str = str(input_path)
    
    if not input_path.exists():
        raise ExtractionError(f"File not found: {input_str}")
        
    ext = input_path.suffix.lower()
    document_format = ext.lstrip(".")
    
    # Sniff magic bytes if suffix is not supported
    if ext not in SUPPORTED_EXTENSIONS:
        with open(input_str, "rb") as f:
            header = f.read(8)
        if header[:4] == b"%PDF":
            ext = ".pdf"
            document_format = "pdf"
        elif header[:2] == b"PK":
            try:
                with zipfile.ZipFile(input_str) as zf:
                    names = set(zf.namelist())
                    # safe_read, not zf.read: this runs during *sniffing*, before a
                    # format is even chosen, so it is the earliest point an attacker
                    # controls. A single-member zip declaring a huge uncompressed
                    # `mimetype` would otherwise be fully decompressed here — ahead of
                    # every size check in zip_safety.py. Its ExtractionError is not in
                    # the except tuple below, so a bomb reports as a bomb rather than
                    # as a generic unsupported format.
                    if "mimetype" in names and safe_read(zf, "mimetype").startswith(b"application/epub"):
                        ext = ".epub"
                        document_format = "epub"
                    elif "word/document.xml" in names:
                        ext = ".docx"
                        document_format = "docx"
                    else:
                        raise ExtractionError(
                            f"Unsupported ZIP-based format '{input_path.name}'. Supported: {supported_formats_message()}"
                        )
            except (zipfile.BadZipFile, KeyError, OSError):
                raise ExtractionError(
                    f"Unsupported ZIP-based format '{input_path.name}'. Supported: {supported_formats_message()}"
                )
        else:
            raise ExtractionError(
                f"Unsupported format '{ext or '<none>'}'. Supported: {supported_formats_message()}"
            )
            
    prepare_dependencies(ext, extraction_mode, install_mode)
    
    if ext in CALIBRE_EBOOK_EXTENSIONS and not shutil.which("ebook-convert"):
        raise ExtractionError(
            "MOBI/AZW/AZW3 extraction requires Calibre's ebook-convert command. "
            "Install Calibre and ensure ebook-convert is on PATH, then rerun this command."
        )
        
    text = ""
    method = ""
    pages = 0
    pages_label = "sections"
    
    if ext == ".epub":
        print(f"Extracting EPUB: {input_str}")
        text = extract_with_ebooklib(input_str)
        if text and text.strip():
            method = "ebooklib"
        else:
            print("ebooklib not available")
            print("Trying stdlib zipfile parser...", end=" ", flush=True)
            text = extract_with_zipfile(input_str)
            if text and text.strip():
                print("OK")
                method = "zipfile"
            else:
                print("FAILED")
                raise ExtractionError(
                    "Could not extract text from EPUB.\n"
                    "Install ebooklib + beautifulsoup4 for best results:\n"
                    "  pip3 install ebooklib beautifulsoup4"
                )
        pages = count_epub_chapters(input_str)
        pages_label = "spine_items"
    elif ext == ".pdf":
        print(f"Extracting PDF: {input_str}")
        if extraction_mode == "technical":
            print("Mode: technical — using Docling (layout-aware)...", end=" ", flush=True)
            text = extract_with_docling(input_str)
            if text:
                method = "docling"
                print("OK")
            else:
                print("not available, falling back to pdftotext")
                extraction_mode = "text"
                
        if extraction_mode == "text" or not text:
            print("Mode: text — using pdftotext...")
            print("Trying pdftotext...", end=" ", flush=True)
            text = extract_with_pdftotext(input_str)
            
            if text:
                method = "pdftotext"
                print("OK")
            else:
                print("not available")
                print("Trying pypdf...", end=" ", flush=True)
                text = extract_with_pypdf(input_str)
                if text:
                    method = "pypdf"
                    print("OK")
                else:
                    print("not available")
                    print("Trying pdfminer.six...", end=" ", flush=True)
                    text = extract_with_pdfminer(input_str)
                    if text:
                        method = "pdfminer"
                        print("OK")
                    else:
                        print("FAILED")
                        raise ExtractionError(
                            "Could not extract text from PDF.\n"
                            "Install one of: poppler-utils (pdftotext), pypdf, or pdfminer.six\n"
                            "  poppler-utils: use your system package manager\n"
                            "  pip3 install pypdf\n"
                            "  pip3 install pdfminer.six"
                        )

                        
        pages = count_pages(input_str)
        pages_label = "pages"
    elif ext in TEXT_EXTENSIONS:
        print(f"Extracting text document: {input_str}")
        text = read_text_file(input_str)
        if text is None or not text.strip():
            raise ExtractionError(f"Could not read text document: {input_path.name}")
        method = "plain-text"
        pages = 0
        pages_label = "sections"
    elif ext in HTML_EXTENSIONS:
        print(f"Extracting HTML: {input_str}")
        text = extract_html_file(input_str)
        if text is None or not text.strip():
            raise ExtractionError(f"Could not extract text from HTML: {input_path.name}")
        method = "html-parser"
        pages = 0
        pages_label = "sections"
    elif ext == ".docx":
        print(f"Extracting DOCX: {input_str}")
        text, method = extract_docx(input_str)
        pages = 0
        pages_label = "sections"
    elif ext == ".rtf":
        print(f"Extracting RTF: {input_str}")
        text, method = extract_rtf(input_str)
        pages = 0
        pages_label = "sections"
    elif ext in CALIBRE_EBOOK_EXTENSIONS:
        print(f"Extracting ebook with Calibre: {input_str}")
        text = extract_with_ebook_convert(input_str)
        if text is None or not text.strip():
            raise ExtractionError(
                f"Could not extract text from {ext}. Install Calibre and ensure ebook-convert is on PATH."
            )
        method = "ebook-convert"
        pages = 0
        pages_label = "sections"

    text, removed_invisible = sanitize_extracted_text(text)
    if removed_invisible:
        print(
            f"  [security] removed {removed_invisible} invisible Unicode "
            f"code point(s) from {input_path.name}",
            file=sys.stderr,
        )
    if not text.strip():
        raise ExtractionError(
            f"Extracted text from {input_path.name} contained no visible content "
            "after Unicode sanitization."
        )

    tokens = estimate_tokens(text)
    structure = detect_structure(text)
    file_size_mb = os.path.getsize(input_str) / (1024 * 1024)
    
    return {
        "source_file": str(input_path.resolve()),
        "filename": input_path.name,
        "format": document_format,
        "extraction_method": method,
        "file_size_mb": round(file_size_mb, 2),
        # `pages` is the canonical count; `pages_label` names the unit ("pages"
        # for PDF, "spine_items" for EPUB, "sections" otherwise). Upstream also
        # emitted a dynamic `{pages_label: pages}` key, which silently collided
        # with "pages" whenever the label WAS "pages"; the alias is added below
        # only when it is actually a different key.
        "pages": pages,
        "pages_label": pages_label,
        "chars": len(text),
        "words": len(text.split()),
        "estimated_tokens": tokens,
        "text": text,
        **({pages_label: pages} if pages_label != "pages" else {}),
        **structure,
    }
```

## scripts/book_to_skill/zip_safety.py (inlined — save as zip_safety.py to run)

```python
"""Shared safety checks for zip-of-XML container formats (DOCX, EPUB).

Upstream hardened DOCX and only DOCX: `validate_docx_xml_safety()` scanned that
archive for DTD/entity declarations before any parser touched it. EPUB is the
same shape — a zip whose members are XML (`container.xml`, the OPF package
document, NCX, content docs) — and its `ebooklib` path handed the file straight
to an XML parser with no equivalent pre-check, even though `ebooklib` is one of
the packages this skill recommends installing "for best results".

Two classes of attack, both from a file the user was handed rather than wrote:

1. **Entity expansion / XXE.** `<!ENTITY>` declarations drive billion-laughs
   memory exhaustion; external entities read local files into the parsed output.
   Python's `xml.etree.ElementTree` does not resolve *external* entities, but it
   does expand internal ones — and third-party parsers built on lxml vary. The
   check refuses the archive rather than trusting each parser's defaults.

2. **Decompression bombs.** A few KB of zip can expand to gigabytes. Every read
   goes through `safe_read()`, which consults the declared uncompressed size and
   the compression ratio *before* decompressing, so a bomb is refused rather
   than materialized.

Neither parser ever writes archive members to disk (no `extractall`/`extract`),
so zip-slip is out of scope by construction.
"""

from __future__ import annotations

import zipfile

from book_to_skill.exceptions import ExtractionError

# A single member of a book archive. Generous for a chapter's XHTML or a
# document.xml, far below what a bomb needs to hurt.
MAX_MEMBER_BYTES = 64 * 1024 * 1024
# Everything read from one archive, across all members.
MAX_TOTAL_BYTES = 512 * 1024 * 1024
# Declared-uncompressed / stored ratio. Real prose and XML land well under 100x;
# the classic zip bomb is ~1000x and up.
MAX_COMPRESSION_RATIO = 200

# Members worth scanning for DTD/entity declarations: XML by extension, plus the
# extensionless `mimetype` member and OPF/NCX which are XML without an .xml suffix.
_XML_SUFFIXES = (".xml", ".rels", ".opf", ".ncx", ".xhtml", ".html", ".htm")


class _Budget:
    """Running total of bytes decompressed from one archive."""

    def __init__(self, limit: int = MAX_TOTAL_BYTES) -> None:
        self.limit = limit
        self.used = 0

    def charge(self, size: int, name: str) -> None:
        self.used += size
        if self.used > self.limit:
            raise ExtractionError(
                f"archive exceeds the {self.limit:,}-byte decompression budget "
                f"(reading '{name}') — refusing to continue"
            )


def safe_read(zf: zipfile.ZipFile, name: str, budget: _Budget | None = None) -> bytes:
    """Read one archive member after checking its declared size and ratio.

    The checks run against the zip's central directory *before* decompressing,
    so a bomb never gets materialized. A liar in the directory still cannot get
    past the budget, because the actual read is charged against it too.
    """
    try:
        info = zf.getinfo(name)
    except KeyError as exc:
        raise ExtractionError(f"archive member not found: {name}") from exc

    if info.file_size > MAX_MEMBER_BYTES:
        raise ExtractionError(
            f"archive member '{name}' declares {info.file_size:,} bytes uncompressed; "
            f"the per-member limit is {MAX_MEMBER_BYTES:,} bytes"
        )
    if info.compress_size > 0:
        ratio = info.file_size / info.compress_size
        if ratio > MAX_COMPRESSION_RATIO:
            raise ExtractionError(
                f"archive member '{name}' expands {ratio:.0f}x "
                f"({info.compress_size:,} -> {info.file_size:,} bytes); the limit is "
                f"{MAX_COMPRESSION_RATIO}x — this looks like a decompression bomb"
            )

    data = zf.read(name)
    if budget is not None:
        budget.charge(len(data), name)
    return data


def is_xml_member(name: str) -> bool:
    return name.lower().endswith(_XML_SUFFIXES)


def validate_zip_xml_safety(archive_path: str, label: str = "archive") -> None:
    """Refuse a zip-of-XML archive that declares a DTD or any entity.

    Scans every XML-ish member across the encodings a hostile file might use to
    hide the declaration from a naive UTF-8 substring search. Generalized from
    upstream's DOCX-only guard so EPUB gets the same treatment.
    """
    try:
        with zipfile.ZipFile(archive_path) as zf:
            budget = _Budget()
            for name in zf.namelist():
                if not is_xml_member(name):
                    continue
                xml_bytes = safe_read(zf, name, budget)
                for encoding in ("utf-8", "utf-16", "utf-16le", "utf-16be", "utf-32"):
                    try:
                        content = xml_bytes.decode(encoding, errors="ignore").upper()
                    except LookupError:
                        continue
                    if "<!DOCTYPE" in content or "<!ENTITY" in content:
                        raise ExtractionError(
                            f"security validation failed: XML member '{name}' in the {label} "
                            f"archive contains a forbidden DTD or entity declaration"
                        )
    except zipfile.BadZipFile as exc:
        raise ExtractionError(f"invalid {label} file: {exc}") from exc
    except ExtractionError:
        raise
    except Exception as exc:
        raise ExtractionError(
            f"error during security validation of the {label} archive: {exc}"
        ) from exc
```

## scripts/extract_document.py (inlined — save as extract_document.py to run)

```python
#!/usr/bin/env python3
"""extract_document.py — deterministic document -> clean text + metadata.

Stage 1 of the book-to-skill pipeline. Takes one or more files, folders, or glob
patterns, extracts their text, sanitizes invisible Unicode (document-borne
prompt injection), detects chapter structure, and writes two artifacts the
agent then reasons over:

    <workdir>/full_text.txt   combined text with per-source banners
    <workdir>/metadata.json   sizes, token estimate, chapter/ToC detection

The workdir is a fresh private temp directory per invocation (0700, owner-only
artifacts) whose path is printed on completion and carried in metadata.json's
``output_text``. Pin it with ``--workdir`` or ``BOOK_SKILL_WORKDIR`` when you
want a stable location; an explicit path is symlink-checked and mode-restricted
before anything is written to it.

Runs on the standard library alone. Optional packages (docling, pypdf,
pdfminer.six, ebooklib, beautifulsoup4, python-docx, striprtf) raise extraction
quality where installed; ``--check`` reports what is present and prints the
exact install command for what is not. MOBI/AZW/AZW3 are the one format with no
stdlib fallback — they need Calibre's ``ebook-convert`` on PATH.

Nothing is installed unless you explicitly pass ``--install-missing yes``.

Exit codes:
    0  extraction succeeded (or --check / --sample completed)
    1  no usable input, or every source failed extraction
    2  bad invocation

Adapted from virgiliojr94/book-to-skill (MIT). See ../../../LICENSE.

Usage:
    python3 extract_document.py BOOK.pdf --mode technical
    python3 extract_document.py ./docs/ '*.epub' --output json
    python3 extract_document.py --check
    python3 extract_document.py --sample
"""

from __future__ import annotations

import argparse
import contextlib
import json
import os
import stat
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from book_to_skill.config import (  # noqa: E402
    ARTIFACT_MODE,
    OUTPUT_META_NAME,
    OUTPUT_TEXT_NAME,
    WORKDIR_MODE,
    make_private_tempdir,
    supported_formats_message,
    workdir_from_env,
)
from book_to_skill.dependencies import (  # noqa: E402
    INSTALL_MODES,
    normalize_install_mode,
    run_dependency_check,
)
from book_to_skill.exceptions import ExtractionError  # noqa: E402
from book_to_skill.utils import (  # noqa: E402
    detect_structure,
    estimate_tokens,
    extract_single_file,
    resolve_input_files,
)

SAMPLE_DOCUMENT = """Table of Contents

Chapter 1: The Discovery Loop Tax
Chapter 2: Extract Structure, Not Summaries

Chapter 1: The Discovery Loop Tax

An agent that reads a PDF to answer one question pays for the table of
contents, the chapter it guessed at, and the chapter it backtracks to for a
missing definition. Structuring the source once makes every later query cost
what the answer costs, not what the book costs.

Chapter 2: Extract Structure, Not Summaries

A skill is not a book report. Capture named frameworks with their exact
formulations, the decision rules the author commits to, and the anti-patterns
they warn against. "The 5 Whys" is not interchangeable with "ask why a few
times" — the name is the interface.
"""


class WorkdirError(RuntimeError):
    """The requested working directory cannot be used safely."""


def resolve_workdir(explicit: str | None) -> Path:
    """Return a private working directory for this invocation.

    With no explicit path, creates a fresh `mkdtemp` — unpredictable name, 0700
    by construction, and never shared with a concurrent run. A fixed default
    (upstream's `<tempdir>/book_skill_work`) is the CWE-377/CWE-59 shape on a
    shared host: another local user pre-creates the directory and plants a
    symlink named full_text.txt, and `Path.write_text` follows it.

    An explicitly requested path is honoured but hardened: refused if it is a
    symlink, created 0700 if new, and tightened to 0700 if it already exists.
    """
    if not explicit:
        return make_private_tempdir()

    workdir = Path(explicit).expanduser()
    if workdir.is_symlink():
        raise WorkdirError(f"{workdir} is a symbolic link — refusing to write extraction "
                           f"artifacts through it")
    if workdir.exists() and not workdir.is_dir():
        raise WorkdirError(f"{workdir} exists and is not a directory")

    # Create first, then inspect with lstat. `mkdir(exist_ok=True)` alone is not a
    # check: its exists-branch tests is_dir(), which FOLLOWS symlinks, so a
    # symlink-to-directory satisfies it silently. Attempting creation and only
    # examining the path when it already existed removes that ordering problem.
    try:
        workdir.mkdir(parents=True, mode=WORKDIR_MODE)
    except FileExistsError:
        info = os.lstat(workdir)  # lstat: does not follow the final component
        if stat.S_ISLNK(info.st_mode):
            raise WorkdirError(f"{workdir} is a symbolic link — refusing to write "
                               f"extraction artifacts through it") from None
        if not stat.S_ISDIR(info.st_mode):
            raise WorkdirError(f"{workdir} exists and is not a directory") from None
        try:
            # mkdir's mode applies only on creation and is masked by umask; an
            # existing directory keeps whatever permissions it already had.
            workdir.chmod(WORKDIR_MODE)
        except OSError:
            # Not ours to chmod (e.g. a shared mount). The lstat check above and
            # the fd pinning below still hold.
            pass
    return workdir


def open_workdir(workdir: Path) -> int | None:
    """Pin the working directory by file descriptor, or return None if unsupported.

    Everything above is still check-then-act: an attacker who can write the parent
    directory could swap the directory for a symlink after the lstat and before a
    write, and the per-file symlink check cannot see that — the file inside a
    swapped directory is a perfectly ordinary file.

    Opening the directory once with O_NOFOLLOW|O_DIRECTORY and writing through
    that descriptor closes the race: the fd names an inode, so a later rename or
    symlink swap of the path cannot redirect writes that go through it.

    Returns None on platforms without these flags or without `dir_fd` support
    (Windows), where the caller falls back to path-based writes.
    """
    flags = os.O_RDONLY | getattr(os, "O_DIRECTORY", 0) | getattr(os, "O_NOFOLLOW", 0)
    if not (flags & getattr(os, "O_NOFOLLOW", 0)) or os.open not in os.supports_dir_fd:
        return None
    try:
        return os.open(workdir, flags)
    except OSError as exc:
        raise WorkdirError(f"could not open {workdir} as a real directory: {exc}") from exc


def _write_private(path: Path, text: str, dir_fd: int | None = None) -> None:
    """Write a file only this user can read, never through a symlink.

    O_CREAT|O_EXCL|O_NOFOLLOW is the atomic primitive: it refuses outright if
    anything already exists at the name — including a symlink — so there is no
    window between checking and writing. An artifact left by a previous run into
    the same --workdir is unlinked first; unlink removes the link itself, never
    its target.
    """
    flags = os.O_WRONLY | os.O_CREAT | os.O_EXCL | getattr(os, "O_NOFOLLOW", 0)
    name = path.name if dir_fd is not None else str(path)
    opener_kwargs = {"dir_fd": dir_fd} if dir_fd is not None else {}

    if dir_fd is None and path.is_symlink():
        # Fallback path (no dir_fd support): best-effort pre-check.
        raise WorkdirError(f"{path} is a symbolic link — refusing to write through it")

    try:
        fd = os.open(name, flags, ARTIFACT_MODE, **opener_kwargs)
    except FileExistsError:
        os.unlink(name, **opener_kwargs)  # noqa: SEC-AUDITOR (removes its own temporary file)
        fd = os.open(name, flags, ARTIFACT_MODE, **opener_kwargs)
    with os.fdopen(fd, "w", encoding="utf-8") as handle:
        handle.write(text)


def _extract_all(input_files, extraction_mode: str, install_mode: str):
    """Extract every resolved file. Returns (sources, errors)."""
    sources, errors = [], []
    for file_path in input_files:
        try:
            sources.append(extract_single_file(file_path, extraction_mode, install_mode))
        except ExtractionError as exc:
            print(f"WARNING: skipping {file_path.name}: {exc}", file=sys.stderr)
            errors.append((file_path, str(exc)))
    return sources, errors


def _build_metadata(sources: list[dict], consolidated_text: str, extraction_mode: str,
                    text_path: Path) -> dict:
    total_tokens = estimate_tokens(consolidated_text)
    # Structure is detected on source text only: the per-source banners in
    # full_text.txt are rows of "=", which would otherwise register as phantom
    # setext headings and make the result depend on how long the paths are.
    structure = detect_structure("\n\n".join(src["text"] for src in sources))
    multi = len(sources) > 1
    return {
        "source_file": "Consolidated from multiple sources" if multi else sources[0]["source_file"],
        "filename": "multi-source" if multi else sources[0]["filename"],
        "format": "mixed" if multi else sources[0]["format"],
        "extraction_method": "multi-method" if multi else sources[0]["extraction_method"],
        "extraction_mode": extraction_mode,
        "file_size_mb": round(sum(src["file_size_mb"] for src in sources), 2),
        "pages": sum(src["pages"] for src in sources),
        "chars": len(consolidated_text),
        "words": len(consolidated_text.split()),
        "estimated_tokens": total_tokens,
        "estimated_tokens_human": f"~{total_tokens // 1000}K",
        "output_text": str(text_path),
        "total_sources": len(sources),
        "sources": [
            {key: src[key] for key in (
                "source_file", "filename", "format", "extraction_method",
                "file_size_mb", "pages", "pages_label", "chars", "words",
                "estimated_tokens", "chapters_detected", "has_toc",
            )}
            for src in sources
        ],
        **structure,
    }


def _print_report(metadata: dict, errors: list, text_path: Path, meta_path: Path) -> None:
    print("\nExtraction complete:")
    print(f"   Sources : {metadata['total_sources']} processed")
    print(f"   Size    : {metadata['file_size_mb']:.2f} MB")
    print(f"   Pages   : {metadata['pages']}")
    print(f"   Words   : {metadata['words']:,}")
    print(f"   Tokens  : {metadata['estimated_tokens_human']}")
    print(f"   Chapters: {metadata['chapters_detected']} detected overall")
    print(f"   ToC     : {'yes' if metadata['has_toc'] else 'not detected'}")
    if not metadata["has_toc"]:
        print("   WARN    : no table of contents detected — chapter mapping falls back to a "
              "heading scan, which may miss or duplicate sections.")
    print(f"\n   Text -> {text_path}")
    print(f"   Meta -> {meta_path}")
    if errors:
        print(f"\n   WARNING: {len(errors)} source(s) skipped:")
        for path, err in errors:
            print(f"     - {path.name}: {err}")


def run_sample(as_json: bool) -> int:
    """Extract a built-in two-chapter document so the pipeline can be smoke-tested
    without supplying a real book."""
    import tempfile

    with tempfile.TemporaryDirectory() as tmp:
        sample = Path(tmp) / "sample-book.md"
        sample.write_text(SAMPLE_DOCUMENT, encoding="utf-8")
        return run_extraction(
            input_paths=[str(sample)],
            extraction_mode="text",
            install_mode="report",
            workdir=resolve_workdir(str(Path(tmp) / "work")),
            as_json=as_json,
            keep=False,
        )


def run_extraction(*, input_paths: list[str], extraction_mode: str, install_mode: str,
                   workdir: Path, as_json: bool, keep: bool = True) -> int:
    input_files = resolve_input_files(input_paths)
    if not input_files:
        print(f"ERROR: no supported files found matching: {', '.join(input_paths)}", file=sys.stderr)
        print(f"Supported formats: {supported_formats_message()}", file=sys.stderr)
        return 1

    workdir.mkdir(parents=True, mode=WORKDIR_MODE, exist_ok=True)
    text_path = workdir / OUTPUT_TEXT_NAME
    meta_path = workdir / OUTPUT_META_NAME

    # The vendored extractors narrate progress on stdout. When the caller asked
    # for JSON, that narration would corrupt the payload — send it to stderr so
    # stdout carries the document metadata and nothing else.
    sink = contextlib.redirect_stdout(sys.stderr) if as_json else contextlib.nullcontext()
    with sink:
        sources, errors = _extract_all(input_files, extraction_mode, install_mode)

    if not sources:
        print(f"ERROR: all {len(errors)} source(s) failed extraction:", file=sys.stderr)
        for path, err in errors:
            print(f"  - {path.name}: {err}", file=sys.stderr)
        return 1

    consolidated_text = "".join(
        f"\n\n{'=' * 80}\nSOURCE: {src['filename']} (Path: {src['source_file']})\n{'=' * 80}\n\n"
        + src["text"]
        for src in sources
    ).strip()

    metadata = _build_metadata(sources, consolidated_text, extraction_mode, text_path)

    # Both artifacts are written through one pinned directory descriptor, so a
    # swap of the workdir path between the two writes cannot redirect either.
    # The payload is dumped with ensure_ascii=False, so a non-ASCII chapter
    # heading or path reaches the encoder verbatim — _write_private opens with
    # encoding="utf-8" for exactly that reason (a cp1252 host or LC_ALL=C would
    # otherwise raise after every source had already been extracted).
    workdir_fd = open_workdir(workdir)
    try:
        _write_private(text_path, consolidated_text, workdir_fd)
        _write_private(meta_path, json.dumps(metadata, indent=2, ensure_ascii=False),
                       workdir_fd)
    finally:
        if workdir_fd is not None:
            os.close(workdir_fd)

    if as_json:
        print(json.dumps(metadata, indent=2, ensure_ascii=False))
    else:
        _print_report(metadata, errors, text_path, meta_path)
        if not keep:
            print("\n(sample run — the temporary workdir was discarded)")
    return 0


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        prog="extract_document.py",
        description="Extract clean text + metadata from books and documents.",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog=f"Supported formats: {supported_formats_message()}",
    )
    parser.add_argument("paths", nargs="*",
                        help="file(s), folder(s), or glob pattern(s) to extract")
    parser.add_argument("--mode", choices=("text", "technical"), default="text",
                        help="technical preserves tables/code via docling when installed; "
                             "text uses the fastest suitable extractor (default: text)")
    parser.add_argument("--workdir", help="where to write full_text.txt + metadata.json "
                                          "(default: a fresh private temp directory; the path "
                                          "is printed and stored in metadata.json)")
    parser.add_argument("--install-missing", choices=INSTALL_MODES, default=None,
                        help="report prints the pip command and uses the stdlib fallback "
                             "(default); ask prompts on a TTY; yes installs without asking")
    parser.add_argument("--output", choices=("text", "json"), default="text",
                        help="text prints a human report; json prints the metadata document")
    parser.add_argument("--check", action="store_true",
                        help="report which extractors are installed, then exit")
    parser.add_argument("--sample", action="store_true",
                        help="run the pipeline on a built-in sample document, then exit")
    args = parser.parse_args(argv)

    for stream in (sys.stdout, sys.stderr):
        with contextlib.suppress(AttributeError, ValueError):
            stream.reconfigure(encoding="utf-8")

    if args.check:
        return run_dependency_check()
    if args.sample:
        return run_sample(as_json=args.output == "json")
    if not args.paths:
        parser.print_usage(sys.stderr)
        print("ERROR: no input document, folder, or glob pattern given "
              "(use --sample to try the pipeline).", file=sys.stderr)
        return 2

    try:
        workdir = resolve_workdir(args.workdir or workdir_from_env())
    except WorkdirError as exc:
        print(f"REFUSED: {exc}", file=sys.stderr)
        return 2

    try:
        return run_extraction(
            input_paths=args.paths,
            extraction_mode=args.mode,
            install_mode=normalize_install_mode(args.install_missing),
            workdir=workdir,
            as_json=args.output == "json",
        )
    except WorkdirError as exc:
        print(f"REFUSED: {exc}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    try:
        sys.exit(main())
    except BrokenPipeError:
        # `tool | head` closes the pipe while this is still writing. Exit quietly
        # instead of dumping a traceback: redirect stdout to devnull first so the
        # interpreter's shutdown flush cannot re-raise. 141 = 128 + SIGPIPE.
        os.dup2(os.open(os.devnull, os.O_WRONLY), sys.stdout.fileno())
        sys.exit(141)
```

## scripts/skill_plugin_emitter.py (inlined — save as skill_plugin_emitter.py to run)

````python
#!/usr/bin/env python3
"""skill_plugin_emitter.py — wrap a generated book skill in a claude-skills plugin.

The upstream converter stops at a bare skill folder in a personal skills home
(`~/.claude/skills/<slug>/`). That folder is invisible to this repository: it
has no plugin manifest, no `cs-*` agent, no `/cs-*` command, and no marketplace
entry, so nothing else in the library can route to it.

This tool closes that gap. Point it at a generated book skill and it emits the
plugin package this repo's conventions require:

    <domain>/<slug>/
    ├── .claude-plugin/plugin.json     manifest, spec fields only (no `source`)
    ├── .claude-plugin/authoring-notes.json   provenance the manifest may not carry
    ├── README.md                      what the skill knows and where it came from
    ├── agents/cs-<slug>.md            persona that answers from the book
    ├── commands/cs-<slug>.md          /cs-<slug> entry point
    └── skills/<slug>/                 the generated skill, copied verbatim

and prints the marketplace.json entry to paste into `.claude-plugin/`. It never
edits marketplace.json itself — registration is a repo-wide change and stays a
human decision.

Rights gate: a book skill built from a copyrighted work is personal study
notes. `--distribution shareable` therefore refuses to emit unless `--rights`
names a basis that permits redistribution. `--distribution local` (the default)
emits with a notice and records `source.cleared_for_distribution: false`
in `authoring-notes.json`. Provenance never goes in `plugin.json`: Claude Code
rejects the whole manifest on any unrecognized key (issue #954).

Exit codes:
    0  package emitted (or --dry-run / --sample completed)
    1  refused: rights gate, existing destination, or unusable source skill
    2  bad invocation

Usage:
    python3 skill_plugin_emitter.py --skill-dir ~/.claude/skills/meadows-systems \\
        --dest ./engineering --domain engineering
    python3 skill_plugin_emitter.py --skill-dir ./ddia --dest ./engineering \\
        --distribution shareable --rights public-domain
    python3 skill_plugin_emitter.py --sample
"""

from __future__ import annotations

import argparse
import json
import os
import re
import shutil
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from book_skill_validator import (  # noqa: E402
    ScanError,
    parse_frontmatter,
    scalar_value,
    validate,
)

# Bases that permit redistributing a derived knowledge base. "fair-use" is
# deliberately absent: it is a defence, not a licence, and it is not this
# script's call to make.
RIGHTS_BASES = {
    "public-domain": "the source work is in the public domain",
    "open-license": "the source work carries a licence permitting derivative distribution",
    "internal-docs": "the source is the organisation's own documentation",
    "author-permission": "the rights holder gave written permission",
}
DEFAULT_DOMAIN = "engineering"
SLUG_RE = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")


class EmitError(RuntimeError):
    """The plugin package could not be emitted."""


def _scalar(frontmatter: str, key: str) -> str:
    return scalar_value(frontmatter, key) or ""


def read_skill_identity(skill_dir: Path) -> dict:
    """Pull slug, description, title and chapter count out of the generated skill."""
    master = skill_dir / "SKILL.md"
    if not master.is_file():
        raise EmitError(f"{skill_dir} has no SKILL.md — this is not a generated book skill")
    text = master.read_text(encoding="utf-8-sig")
    frontmatter, body = parse_frontmatter(text)
    if frontmatter is None:
        raise EmitError("SKILL.md has no YAML frontmatter; run book_skill_validator.py first")

    heading = next((line[2:].strip() for line in body.splitlines() if line.startswith("# ")), "")
    chapters = sorted((skill_dir / "chapters").glob("*.md")) if (skill_dir / "chapters").is_dir() else []
    return {
        "slug": _scalar(frontmatter, "name") or skill_dir.name,
        "description": _scalar(frontmatter, "description"),
        "title": heading or skill_dir.name,
        "chapters": len(chapters),
    }


def _assert_replaceable(package_root: Path, dest_root: Path, skill_dir: Path) -> None:
    """Refuse to recursively delete anything that is not a plugin package we own.

    ``--force`` reaches a ``shutil.rmtree``, so every assumption behind that call
    is checked here rather than trusted: the target must be a real directory (not
    a symlink pointing elsewhere), must live directly under the resolved
    destination, must not contain the source skill being copied from, and must
    look like a plugin package rather than an arbitrary folder that happens to
    share the slug's name.
    """
    if package_root.is_symlink():
        raise EmitError(f"{package_root} is a symbolic link — refusing to replace it")
    if not package_root.is_dir():
        raise EmitError(f"{package_root} exists and is not a directory — refusing to replace it")

    resolved = package_root.resolve()
    if resolved.parent != dest_root:
        raise EmitError(f"{package_root} resolves outside {dest_root} — refusing to replace it")
    if resolved == dest_root or resolved.parent == resolved:
        raise EmitError("refusing to replace a filesystem root or the destination itself")

    source = skill_dir.resolve()
    if resolved == source or resolved in source.parents:
        raise EmitError(
            f"{package_root} contains the source skill being copied from — refusing to "
            f"delete the input"
        )

    manifest = resolved / ".claude-plugin" / "plugin.json"
    if not manifest.is_file():
        raise EmitError(
            f"{package_root} exists but has no .claude-plugin/plugin.json, so it is not a "
            f"plugin package this tool created. Move it aside by hand rather than passing "
            f"--force."
        )


def _assert_no_symlinks(skill_dir: Path) -> None:
    """Refuse to package a source tree containing any symbolic link.

    The validator checks the files it knows about — SKILL.md, the three
    supporting files, chapters/*.md — but `shutil.copytree` defaults to
    `symlinks=False`, which follows a link *anywhere else* in the tree (an
    `assets/` entry, an arbitrary subdirectory) and bakes the target's real
    content into the emitted package. That package can then go out as
    `--distribution shareable`, so a link pointing at something outside the
    skill becomes part of a published artifact.

    Refusing beats `copytree(symlinks=True)`: preserving the link would ship a
    package whose contents depend on the emitting machine's filesystem. This
    check runs even under `--skip-validation`, which otherwise disables the
    file-level symlink checks entirely.
    """
    offenders = [p for p in sorted(skill_dir.rglob("*")) if p.is_symlink()]
    if offenders:
        listed = "\n".join(f"  {p.relative_to(skill_dir).as_posix()} -> {os.readlink(p)}"
                           for p in offenders[:10])
        more = f"\n  ... and {len(offenders) - 10} more" if len(offenders) > 10 else ""
        raise EmitError(
            f"source skill contains {len(offenders)} symbolic link(s); packaging would copy "
            f"the target's content into a distributable package:\n{listed}{more}\n"
            "Replace them with real files, or point --skill-dir at a tree without links."
        )


def _plugin_manifest(identity: dict, *, domain: str, author: str, author_url: str,
                     repository: str) -> dict:
    # Spec fields ONLY. Claude Code's manifest validator rejects the whole
    # plugin.json on any unrecognized key (issue #954), and the repo's own gate
    # (scripts/check_plugin_json.py) hard-fails a manifest carrying `source` or
    # `attribution`. Provenance therefore goes to the sidecar file the validator
    # never reads — see _authoring_notes below.
    return {
        "name": identity["slug"],
        "description": identity["description"],
        "version": "1.0.0",
        "author": {"name": author, "url": author_url},
        "homepage": f"{repository}/tree/main/{domain}/{identity['slug']}",
        "repository": repository,
        # Covers this package's scaffolding — manifest, agent, command, README —
        # NOT the compiled notes under skills/, whose terms follow the source
        # document. Stated in `source.license_scope` too, so a tool reading only
        # the manifest sees the distinction that README.md makes in prose.
        "license": "MIT",
        "skills": [f"./skills/{identity['slug']}"],
    }


def _authoring_notes(identity: dict, *, distribution: str, rights: str | None,
                     source_note: str) -> dict:
    """Provenance for `.claude-plugin/authoring-notes.json`.

    The repo's schema allows exactly two keys here, `source` and `attribution`;
    a generated skill's provenance is a `source` block. This file is authoring
    metadata that Claude Code's manifest validator never reads, which is
    precisely why the fields live here rather than in plugin.json.
    """
    source = {
        "spec": "generated by engineering/book-to-skill",
        "build_pattern": "book-to-skill conversion: extract -> analyze -> chapter files "
                         "+ glossary + patterns + cheatsheet -> master SKILL.md",
        "distinct_from": "not a hand-authored skill; every claim traces to the source "
                         "document named below",
        "source_document": source_note or identity["title"],
        "chapters": identity["chapters"],
        "distribution": distribution,
        "license_scope": (
            "plugin.json's top-level `license` covers this package's scaffolding only. "
            "The compiled notes under skills/ are derived from the source document and "
            "carry that work's terms; see source.rights_basis."
        ),
    }
    if rights:
        source["rights_basis"] = rights
        source["rights_note"] = RIGHTS_BASES[rights]
    if distribution == "local":
        # A local package is study notes from a work the user owns. The flag is
        # advisory metadata, not enforcement — it exists so a later publish step
        # (or a reviewer) can see the package was never cleared for sharing.
        source["cleared_for_distribution"] = False
    return {"source": source}


def _agent_markdown(identity: dict, domain: str, source_note: str) -> str:
    slug = identity["slug"]
    return f"""---
name: cs-{slug}
description: Answers from the knowledge base compiled from {source_note or identity['title']}. \
Loads the master frameworks first and reads a single chapter file on demand rather than the \
whole source. Refuses to answer beyond what the source covers.
skills: {domain}/{slug}/skills/{slug}
domain: {domain}
model: opus
tools: [Read, Grep, Glob]
---

# {identity['title']} — Knowledge Agent

## Voice

**Opening:** "Which framework or chapter are you reaching for?"
**Forcing question:** "Is this something the source actually covers, or are you asking me to
extrapolate past it?"
**Closing:** "That is the author's formulation, from ch<N>. Anything past it is my inference, not theirs."

## Purpose

Applies the frameworks compiled from **{source_note or identity['title']}** ({identity['chapters']} chapters
indexed) while the user works. Answers with the author's exact naming, then cites the chapter.

## How it navigates

1. Read `skills/{slug}/SKILL.md` — Core Frameworks and both indexes.
2. Match the question against the Topic Index; read **only** the chapter files it points to.
3. Reach for `glossary.md` for a term, `patterns.md` for a technique, `cheatsheet.md` for a decision.
4. Never load every chapter — that is the cost this skill exists to avoid.

## Hard rules

- **Cite the chapter.** Every framework claim names the chapter it came from.
- **Do not extrapolate silently.** If the source does not cover it, say so before answering from
  general knowledge, and label which is which.
- **Preserve exact naming.** The author's term is the interface; a paraphrase breaks lookup.
- **Do not reproduce the source at length.** These are structured notes, not a copy of the work.
"""


def _command_markdown(identity: dict, domain: str, source_note: str) -> str:
    slug = identity["slug"]
    return f"""---
name: "cs-{slug}"
description: "/cs-{slug} [topic | framework | chNN] — query the knowledge base compiled from \
{source_note or identity['title']}. Use when applying its frameworks while working, looking up a \
term, or reading one chapter's summary."
---

# /cs-{slug} — {identity['title']}

**Command:** `/cs-{slug} [topic | framework name | chNN]`

## When to run

- Applying a framework from this source to work in progress
- Looking up the author's exact formulation of a term
- Reading one chapter's compiled summary without opening the source
- Checking whether the source covers a question at all

## What it does

1. Loads `{domain}/{slug}/skills/{slug}/SKILL.md` — Core Frameworks plus the Chapter and Topic indexes.
2. **No argument** → reports the core frameworks and the chapter index.
3. **A topic or framework name** → resolves it through the Topic Index and reads only the
   matching chapter file.
4. **`chNN`** → reads that chapter's summary directly.
5. Answers with the author's naming and cites the chapter.

## Boundary

This command answers from **one source** ({identity['chapters']} chapters indexed). Anything it does not
cover gets said out loud rather than filled in — and hands-on work in your codebase belongs to the
engineering skills, not here.
"""


def _readme_markdown(identity: dict, *, domain: str, distribution: str, rights: str | None,
                     source_note: str) -> str:
    slug = identity["slug"]
    rights_line = (
        f"**Rights basis:** `{rights}` — {RIGHTS_BASES[rights]}."
        if rights else
        "**Rights basis:** not declared. This package is local study notes from a work the "
        "operator owns; it is not cleared for redistribution."
    )
    return f"""# {identity['title']}

Knowledge-base plugin compiled from **{source_note or identity['title']}** by
[`engineering/book-to-skill`](../book-to-skill/). {identity['chapters']} chapters indexed.

## What is in here

| File | Contents |
|------|----------|
| `skills/{slug}/SKILL.md` | Core frameworks, chapter index, topic index (resident, under 4k tokens) |
| `skills/{slug}/chapters/` | One summary per chapter — loaded on demand, never all at once |
| `skills/{slug}/glossary.md` | Every significant term, alphabetized, with its chapter |
| `skills/{slug}/patterns.md` | Techniques and design patterns with trade-offs |
| `skills/{slug}/cheatsheet.md` | Decision rules, thresholds and trade-off matrices |

## Use

```
/cs-{slug}                    # core frameworks + chapter index
/cs-{slug} <topic>            # resolve via topic index, read one chapter
/cs-{slug} ch05               # read one chapter summary
```

Or invoke the `cs-{slug}` agent for a working session anchored to this source.

## Provenance and limits

Generated, not hand-authored: every claim traces to the source document. It carries that source's
blind spots, and it is a set of structured notes — not a copy of the work and not a substitute for
reading it.

{rights_line}

Distribution: `{distribution}`. Regenerate or extend with
`python3 {domain}/book-to-skill/skills/book-to-skill/scripts/extract_document.py`, then re-run
`book_skill_validator.py` before loading the result.
"""


def _marketplace_entry(identity: dict, domain: str, author: str) -> dict:
    """The entry to paste into marketplace.json.

    `author` is threaded through rather than hardcoded: this snippet exists to
    stop hand-editing mistakes, so printing a different name than the manifest
    it accompanies would defeat its own purpose for anyone but the default.
    """
    return {
        "name": identity["slug"],
        "source": f"./{domain}/{identity['slug']}",
        "description": identity["description"],
        "version": "1.0.0",
        "author": {"name": author},
        "keywords": ["knowledge-base", "book-to-skill", domain],
        "category": domain,
    }


def emit(*, skill_dir: Path, dest_root: Path, domain: str, author: str, author_url: str,
         repository: str,
         distribution: str, rights: str | None, source_note: str, slug_override: str | None,
         force: bool, dry_run: bool, skip_validation: bool) -> dict:
    skill_dir = skill_dir.expanduser().resolve()
    identity = read_skill_identity(skill_dir)
    if slug_override:
        identity["slug"] = slug_override
    if not SLUG_RE.fullmatch(identity["slug"]):
        raise EmitError(f"'{identity['slug']}' is not a valid slug (lowercase, digits, single hyphens)")
    if not identity["description"]:
        raise EmitError("SKILL.md frontmatter has no description — the plugin manifest requires one")

    if distribution == "shareable" and not rights:
        raise EmitError(
            "refusing to emit a shareable package without --rights.\n"
            "A skill compiled from a copyrighted work is personal study notes; redistributing it "
            "needs a basis.\n"
            "Choose one of: " + ", ".join(sorted(RIGHTS_BASES)) + "\n"
            "Or emit with --distribution local (the default) to keep it on this machine."
        )

    # Unconditional: --skip-validation waives content findings, never the
    # guarantee that packaging copies only what is actually in the source tree.
    _assert_no_symlinks(skill_dir)

    if not skip_validation:
        try:
            findings = validate(skill_dir)
        except ScanError as exc:
            raise EmitError(f"source skill could not be validated: {exc}") from exc
        errors = [f for f in findings if f.severity == "error"]
        if errors:
            summary = "\n".join(f"  {f.path}:{f.line} ({f.rule_id}) {f.message}" for f in errors)
            raise EmitError(
                f"source skill has {len(errors)} validation error(s); fix them before wrapping "
                f"it in a plugin:\n{summary}\n"
                "(--skip-validation overrides this, but a package built on a broken index stays broken.)"
            )

    resolved_dest = dest_root.expanduser().resolve()
    package_root = resolved_dest / identity["slug"]
    if package_root.exists() and not force:
        raise EmitError(f"{package_root} already exists — pass --force to replace it")
    if package_root.exists():
        _assert_replaceable(package_root, resolved_dest, skill_dir)

    manifest = _plugin_manifest(identity, domain=domain, author=author, author_url=author_url,
                                repository=repository)
    notes = _authoring_notes(identity, distribution=distribution, rights=rights,
                             source_note=source_note)
    files = {
        ".claude-plugin/plugin.json": json.dumps(manifest, indent=2, ensure_ascii=False) + "\n",
        ".claude-plugin/authoring-notes.json": json.dumps(notes, indent=2, ensure_ascii=False) + "\n",
        "README.md": _readme_markdown(identity, domain=domain, distribution=distribution,
                                      rights=rights, source_note=source_note),
        f"agents/cs-{identity['slug']}.md": _agent_markdown(identity, domain, source_note),
        f"commands/cs-{identity['slug']}.md": _command_markdown(identity, domain, source_note),
    }

    result = {
        "slug": identity["slug"],
        "title": identity["title"],
        "chapters": identity["chapters"],
        "package_root": str(package_root),
        "files": sorted(files) + [f"skills/{identity['slug']}/ (copied from {skill_dir})"],
        "distribution": distribution,
        "rights_basis": rights,
        "dry_run": dry_run,
        "marketplace_entry": _marketplace_entry(identity, domain, author),
    }
    if dry_run:
        return result

    if package_root.exists():
        shutil.rmtree(package_root)  # noqa: SEC-AUDITOR (replaces the output package only with --force; guarded above)
    for relative, text in files.items():
        target = package_root / relative
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(text, encoding="utf-8")
    # symlinks=True is redundant after _assert_no_symlinks, and kept so a future
    # edit that loosens that check cannot silently reintroduce dereferencing. It
    # also bounds the check-then-act window: a link planted between the walk and
    # this copy is copied *as a link*, so no target content is read.
    copied = package_root / "skills" / identity["slug"]
    shutil.copytree(skill_dir, copied, symlinks=True)

    # Close the window properly: re-walk what actually landed. A concurrent
    # writer with access to skill_dir could have planted a link after
    # _assert_no_symlinks ran, and a distributable package must not carry one.
    planted = [p for p in sorted(copied.rglob("*")) if p.is_symlink()]
    if planted:
        shutil.rmtree(package_root)  # noqa: SEC-AUDITOR (replaces the output package only with --force; guarded above)
        listed = "\n".join(f"  {p.relative_to(copied).as_posix()}" for p in planted[:10])
        raise EmitError(
            f"symbolic link(s) appeared in the source tree while it was being copied — "
            f"the package has been removed rather than shipped:\n{listed}\n"
            "Something else is writing to the source directory; re-run once it is quiet."
        )
    return result


SAMPLE_SKILL = {
    "SKILL.md": """---
name: sample-systems-thinking
description: "Knowledge base from \\"A Sample Systems Primer\\" by A. Author. Use when applying
  the author's leverage-point frameworks, studying the book, or referencing its concepts."
---

# A Sample Systems Primer

## Chapter Index

| # | Title | Key Frameworks |
|---|-------|----------------|
| [ch01](chapters/ch01-stocks-and-flows.md) | Stocks and Flows | Stock-Flow Model |

## Topic Index

- **Stock-Flow Model** → ch01
""",
    "chapters/ch01-stocks-and-flows.md": "# Chapter 1: Stocks and Flows\n\n## Core Idea\n"
                                         "A stock is what accumulates; a flow is what changes it.\n",
    "glossary.md": "**Stock** — an accumulation measured at a point in time (Ch 1)\n",
    "patterns.md": "## Stock-Flow Model\n**When to use**: modelling accumulation.\n",
    "cheatsheet.md": "| Situation | Do | Because |\n|---|---|---|\n| Stock falling | Raise inflow | Flows set direction |\n",
}


def run_sample(as_json: bool) -> int:
    """Emit a package from a built-in sample skill into a temp folder, then discard it."""
    with tempfile.TemporaryDirectory() as tmp:
        source = Path(tmp) / "sample-systems-thinking"
        (source / "chapters").mkdir(parents=True)
        for relative, text in SAMPLE_SKILL.items():
            (source / relative).write_text(text, encoding="utf-8")
        result = emit(
            skill_dir=source, dest_root=Path(tmp) / "out", domain=DEFAULT_DOMAIN,
            author="Alireza Rezvani", author_url="https://alirezarezvani.com",
            repository="https://github.com/alirezarezvani/claude-skills",
            distribution="local", rights=None, source_note="A Sample Systems Primer",
            slug_override=None, force=False, dry_run=False, skip_validation=False,
        )
        emitted = sorted(
            p.relative_to(Path(tmp) / "out").as_posix()
            for p in (Path(tmp) / "out").rglob("*") if p.is_file()
        )
        result["files"] = emitted
        return _report(result, as_json)


def _report(result: dict, as_json: bool) -> int:
    if as_json:
        print(json.dumps(result, indent=2, ensure_ascii=False))
        return 0

    verb = "Would emit" if result["dry_run"] else "Emitted"
    print(f"{verb} plugin package: {result['package_root']}")
    print(f"  source   : {result['title']} ({result['chapters']} chapters)")
    print(f"  slug     : {result['slug']}")
    print(f"  sharing  : {result['distribution']}"
          + (f" (rights: {result['rights_basis']})" if result["rights_basis"] else " — not cleared for redistribution"))
    print("  files    :")
    for relative in result["files"]:
        print(f"    {relative}")
    print("\nRegister it by adding this entry to .claude-plugin/marketplace.json `plugins`:\n")
    print(json.dumps(result["marketplace_entry"], indent=2, ensure_ascii=False))
    print("\n(This tool never edits marketplace.json — registration is a repo-wide change.)")
    return 0


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        prog="skill_plugin_emitter.py",
        description="Wrap a generated book skill in a claude-skills plugin package.",
    )
    parser.add_argument("--skill-dir", help="generated book skill folder (contains SKILL.md)")
    parser.add_argument("--dest", help="domain folder to emit into, e.g. ./engineering")
    parser.add_argument("--domain", default=DEFAULT_DOMAIN,
                        help=f"domain name used in paths and metadata (default: {DEFAULT_DOMAIN})")
    parser.add_argument("--slug", help="override the plugin slug (default: the skill's name)")
    parser.add_argument("--source-note", default="",
                        help="how to name the source document in generated prose")
    parser.add_argument("--author", default="Alireza Rezvani", help="plugin manifest author")
    parser.add_argument("--author-url", default="https://alirezarezvani.com",
                        help="author URL (required by the repo plugin.json schema)")
    parser.add_argument("--repository", default="https://github.com/alirezarezvani/claude-skills",
                        help="repository URL for the manifest")
    parser.add_argument("--distribution", choices=("local", "shareable"), default="local",
                        help="local keeps the package private (default); shareable requires --rights")
    parser.add_argument("--rights", choices=sorted(RIGHTS_BASES),
                        help="basis on which the compiled notes may be redistributed")
    parser.add_argument("--force", action="store_true", help="replace an existing destination")
    parser.add_argument("--dry-run", action="store_true", help="report without writing anything")
    parser.add_argument("--skip-validation", action="store_true",
                        help="emit even if the source skill has validation errors")
    parser.add_argument("--output", choices=("text", "json"), default="text")
    parser.add_argument("--sample", action="store_true",
                        help="emit a package from a built-in sample skill into a temp folder")
    args = parser.parse_args(argv)

    if args.sample:
        return run_sample(args.output == "json")
    if not args.skill_dir or not args.dest:
        parser.print_usage(sys.stderr)
        print("ERROR: --skill-dir and --dest are both required (or use --sample).", file=sys.stderr)
        return 2

    try:
        result = emit(
            skill_dir=Path(args.skill_dir), dest_root=Path(args.dest), domain=args.domain,
            author=args.author, author_url=args.author_url, repository=args.repository,
            distribution=args.distribution,
            rights=args.rights, source_note=args.source_note, slug_override=args.slug,
            force=args.force, dry_run=args.dry_run, skip_validation=args.skip_validation,
        )
    except EmitError as exc:
        print(f"REFUSED: {exc}", file=sys.stderr)
        return 1
    return _report(result, args.output == "json")


if __name__ == "__main__":
    try:
        sys.exit(main())
    except BrokenPipeError:
        # `tool | head` closes the pipe while this is still writing. Exit quietly
        # instead of dumping a traceback: redirect stdout to devnull first so the
        # interpreter's shutdown flush cannot re-raise. 141 = 128 + SIGPIPE.
        os.dup2(os.open(os.devnull, os.O_WRONLY), sys.stdout.fileno())
        sys.exit(141)
````

## scripts/token_budget_estimator.py (inlined — save as token_budget_estimator.py to run)

```python
#!/usr/bin/env python3
"""token_budget_estimator.py — what the conversion costs, and what it saves.

Two modes, both deterministic and standard-library only.

**Pre-flight** (`--full-text`): before spending a token on generation, model
the cost of answering one targeted question about the source three ways —

  context-dump    the whole source stays resident and is re-billed every turn
  discovery-loop  a live document-reading agent navigates: table of contents,
                  then the chapter it guessed at, then a backtrack for a
                  definition it turns out to need
  book-to-skill   a small resident core plus one compiled chapter, on demand

The discovery-loop figure is a *model with stated assumptions*, not a
measurement of any particular agent — but it is built from the real token sizes
of this source's own ToC and chapters, so it is an estimate you can argue with
rather than a number pulled from a marketing page.

**Post-flight** (`--skill-dir`): audit a generated skill file-by-file against
the token budgets the converter commits to, so overflow is caught before
compaction silently truncates the master file's indexes.

Given both, it does both and cross-references them.

Token counts use the same deterministic heuristic as the extractor (words/0.75,
with a separate CJK codepoint ratio), so every number in the pipeline agrees.
The estimate is an estimate: it is stable and comparable, not a BPE count.

Exit codes:
    0  report produced
    1  the source has no detectable chapters (nothing to model)
    2  bad invocation, or a path that does not exist / is not a compiled skill

Adapted from virgiliojr94/book-to-skill's discovery_tax.py (MIT), rewritten to
drop the optional tiktoken path and to add the post-flight budget audit.
See ../../../LICENSE.

Usage:
    python3 token_budget_estimator.py --full-text "$WORKDIR/full_text.txt"
    python3 token_budget_estimator.py --skill-dir ~/.claude/skills/meadows-systems
    python3 token_budget_estimator.py --full-text FT.txt --skill-dir SKILL_DIR --target-chapter 5
    python3 token_budget_estimator.py --sample
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from book_to_skill.config import (  # noqa: E402
    CHAPTER_TOKEN_CEILING,
    SKILL_FILE_BUDGETS,
)
from book_to_skill.utils import _chapter_number as chapter_number  # noqa: E402
from book_to_skill.utils import estimate_tokens  # noqa: E402

# Shared with book_skill_validator.py via config — see the note there.
BUDGETS = SKILL_FILE_BUDGETS
CHAPTER_CEILING = CHAPTER_TOKEN_CEILING
DEFAULT_CORE_TOKENS = 4_000
DEFAULT_COMPILED_CHAPTER = 1_000

_TOC_RE = re.compile(
    r"^\s*(?:table of contents|contents|sum[áa]rio|[íi]ndice|目录|目錄|目次|"
    r"table des matières|inhaltsverzeichnis|inhoudsopgave)\s*$",
    re.IGNORECASE | re.MULTILINE,
)


def split_chapters(text: str) -> list[tuple[int | None, str, str]]:
    """Return [(number, heading, body)], one segment per heading occurrence.

    Text before the first heading is the leading front-matter segment
    (number=None). A chapter number can appear twice — once in the table of
    contents and once as the real heading — so callers pick the largest body.
    """
    segments: list[tuple[int | None, str, list[str]]] = [(None, "__front__", [])]
    for line in text.splitlines():
        number = chapter_number(line)
        if number is not None:
            segments.append((number, line.strip(), []))
        segments[-1][2].append(line)
    return [(n, h, "\n".join(b)) for n, h, b in segments]


def best_chapter(chapters, number: int) -> tuple[str, int] | None:
    """(heading, body_tokens) for a chapter number, taking the largest body —
    the real chapter, not its one-line table-of-contents entry."""
    candidates = [(h, estimate_tokens(b)) for n, h, b in chapters if n == number]
    return max(candidates, key=lambda item: item[1]) if candidates else None


def extract_toc(front_matter: str) -> str:
    match = _TOC_RE.search(front_matter)
    # No explicit ToC heading: assume the agent skims the whole front matter.
    return front_matter[match.start():] if match else front_matter


class InputError(RuntimeError):
    """A path given on the command line cannot be used."""


def audit_skill_dir(skill_dir: Path) -> dict:
    """File-by-file token audit of a generated skill against the budgets.

    Refuses a directory that does not exist or has no SKILL.md. Without that
    check a typo'd --skill-dir produced a full, plausible-looking audit — every
    row "missing", every cap satisfied, exit 0 — which reads as a pass. A gate
    that reports success for a path that isn't there is worse than no gate.
    """
    if not skill_dir.exists():
        raise InputError(f"no such skill directory: {skill_dir}")
    if not skill_dir.is_dir():
        raise InputError(f"not a directory: {skill_dir}")
    if not (skill_dir / "SKILL.md").is_file():
        raise InputError(
            f"{skill_dir} has no SKILL.md — this is not a compiled skill. "
            f"Point --skill-dir at the generated skill folder."
        )

    rows, over = [], []
    for filename, cap in BUDGETS.items():
        path = skill_dir / filename
        if not path.is_file():
            rows.append({"file": filename, "tokens": None, "cap": cap, "status": "missing"})
            continue
        tokens = estimate_tokens(path.read_text(encoding="utf-8-sig"))
        status = "over" if tokens > cap else "ok"
        rows.append({"file": filename, "tokens": tokens, "cap": cap, "status": status})
        if status == "over":
            over.append(filename)

    chapter_dir = skill_dir / "chapters"
    chapters = sorted(chapter_dir.glob("*.md")) if chapter_dir.is_dir() else []
    chapter_tokens = [estimate_tokens(p.read_text(encoding="utf-8-sig")) for p in chapters]
    for path, tokens in zip(chapters, chapter_tokens):
        status = "over" if tokens > CHAPTER_CEILING else "ok"
        rows.append({"file": f"chapters/{path.name}", "tokens": tokens,
                     "cap": CHAPTER_CEILING, "status": status})
        if status == "over":
            over.append(f"chapters/{path.name}")

    resident = next((r["tokens"] for r in rows if r["file"] == "SKILL.md" and r["tokens"]), 0)
    return {
        "rows": rows,
        "chapters": len(chapters),
        "resident_tokens": resident,
        "chapter_tokens_avg": sum(chapter_tokens) // len(chapter_tokens) if chapter_tokens else 0,
        "chapter_tokens_total": sum(chapter_tokens),
        "over_budget": over,
    }


def model_discovery(full_text: str, target: int, core_tokens: int,
                    compiled_chapter: int) -> dict | None:
    segments = split_chapters(full_text)
    front, chapters = segments[0][2], segments[1:]
    if not chapters:
        return None

    distinct = sorted({n for n, _, _ in chapters if n is not None})
    number = target
    chosen = best_chapter(chapters, number)
    if chosen is None and distinct:
        number = distinct[min(target - 1, len(distinct) - 1)]
        chosen = best_chapter(chapters, number)
    if chosen is None:
        return None

    heading, target_raw = chosen
    prior = best_chapter(chapters, number - 1)
    toc_tokens = estimate_tokens(extract_toc(front))
    skill_cost = core_tokens + compiled_chapter

    return {
        "chapters_detected": len(distinct),
        "target_chapter": number,
        "target_heading": heading[:80],
        "source_total_tokens": estimate_tokens(full_text),
        "toc_tokens": toc_tokens,
        "target_chapter_raw_tokens": target_raw,
        "prior_chapter_raw_tokens": prior[1] if prior else 0,
        "cost_context_dump": estimate_tokens(full_text),
        "cost_discovery_best": toc_tokens + target_raw,
        "cost_discovery_loop": toc_tokens + target_raw + (prior[1] if prior else 0),
        "cost_book_to_skill": skill_cost,
        "core_tokens": core_tokens,
        "compiled_chapter_tokens": compiled_chapter,
        # Conversion is not free: it costs a full generation pass up front. It
        # pays back only when the source is large enough that reading it (or
        # navigating it) repeatedly dwarfs the resident core. Below roughly 3x
        # the compiled cost, just hand the agent the document.
        "worth_converting": estimate_tokens(full_text) >= 3 * skill_cost,
    }


SAMPLE_SOURCE = """Table of Contents

Chapter 1: Framing
Chapter 2: Leverage Points
Chapter 3: Failure Modes

Chapter 1: Framing

""" + ("A system is a set of elements interconnected in a way that produces a "
       "characteristic pattern of behaviour over time. " * 900) + """

Chapter 2: Leverage Points

""" + ("Places within a complex system where a small shift in one thing produces "
       "big changes in everything. The list runs from parameters, the weakest, to "
       "paradigms, the strongest. " * 1200) + """

Chapter 3: Failure Modes

""" + ("Policy resistance, the tragedy of the commons, drift to low performance, "
       "escalation, and seeking the wrong goal. " * 900)


def run_sample(as_json: bool) -> int:
    with tempfile.TemporaryDirectory() as tmp:
        source = Path(tmp) / "full_text.txt"
        source.write_text(SAMPLE_SOURCE, encoding="utf-8")
        return run(full_text_path=source, skill_dir=None, target=2,
                   core_tokens=DEFAULT_CORE_TOKENS, as_json=as_json)


def _ratio(a: int, b: int) -> str:
    return f"{a / b:.1f}x" if b else "n/a"


def _print_discovery(model: dict) -> None:
    print("Discovery Loop Tax — modelled on this source\n")
    print(f"  chapters detected : {model['chapters_detected']}")
    print(f"  target            : chapter {model['target_chapter']} ({model['target_heading']})")
    print(f"  source total      : {model['source_total_tokens']:,} tokens\n")
    print("  Cost to answer ONE targeted question (tokens entering context):\n")
    print(f"    context-dump      : {model['cost_context_dump']:>9,}   resident, re-billed EVERY turn")
    print(f"    discovery (best)  : {model['cost_discovery_best']:>9,}   ToC ({model['toc_tokens']:,}) "
          f"+ raw target chapter ({model['target_chapter_raw_tokens']:,})")
    print(f"    discovery (loop)  : {model['cost_discovery_loop']:>9,}   + one backtrack chapter "
          f"({model['prior_chapter_raw_tokens']:,})")
    print(f"    book-to-skill     : {model['cost_book_to_skill']:>9,}   core ({model['core_tokens']:,}) "
          f"+ compiled chapter ({model['compiled_chapter_tokens']:,})\n")
    print("  book-to-skill advantage:")
    print(f"    vs context-dump   : {_ratio(model['cost_context_dump'], model['cost_book_to_skill'])} fewer tokens")
    print(f"    vs discovery best : {_ratio(model['cost_discovery_best'], model['cost_book_to_skill'])} fewer tokens")
    print(f"    vs discovery loop : {_ratio(model['cost_discovery_loop'], model['cost_book_to_skill'])} fewer tokens")
    print("\n  Read this honestly: the discovery figures are a model built from this source's real")
    print("  ToC and chapter sizes, and they are a one-time read. context-dump is the recurring one.")
    if model["worth_converting"]:
        print(f"\n  VERDICT: worth converting — the source is {_ratio(model['cost_context_dump'], model['cost_book_to_skill'])} "
              f"the size of the compiled skill.")
    else:
        print(f"\n  VERDICT: probably not worth converting — at {model['source_total_tokens']:,} tokens this source")
        print(f"  is smaller than ~3x the compiled skill ({model['cost_book_to_skill']:,}). Hand the agent the document.")


def _print_audit(audit: dict) -> None:
    print("\nGenerated-skill budget audit\n")
    print(f"  {'file':<34} {'tokens':>8} {'cap':>8}  status")
    for row in audit["rows"]:
        tokens = f"{row['tokens']:,}" if row["tokens"] is not None else "—"
        print(f"  {row['file']:<34} {tokens:>8} {row['cap']:>8,}  {row['status']}")
    print(f"\n  resident core    : {audit['resident_tokens']:,} tokens (loaded every session)")
    print(f"  chapters         : {audit['chapters']} files, "
          f"~{audit['chapter_tokens_avg']:,} tokens each, "
          f"{audit['chapter_tokens_total']:,} total (on demand)")
    if audit["over_budget"]:
        print(f"\n  OVER BUDGET: {', '.join(audit['over_budget'])}")
        print("  SKILL.md overflow is the one that bites: compaction truncates from the end, so the")
        print("  Chapter and Topic indexes — the navigation this skill exists for — go first.")


def run(*, full_text_path: Path | None, skill_dir: Path | None, target: int,
        core_tokens: int, as_json: bool) -> int:
    audit = audit_skill_dir(skill_dir) if skill_dir else None
    model = None

    if full_text_path:
        if not full_text_path.is_file():
            raise InputError(
                f"no such extracted-text file: {full_text_path}\n"
                "Pass the full_text.txt path that extract_document.py printed "
                "(it is also metadata.json's `output_text`)."
            )
        text = full_text_path.read_text(encoding="utf-8", errors="ignore")
        # A measured skill beats the design cap: use its real resident size and
        # its real average chapter size when we have them.
        core = audit["resident_tokens"] if audit and audit["resident_tokens"] else core_tokens
        chapter = (audit["chapter_tokens_avg"] if audit and audit["chapter_tokens_avg"]
                   else DEFAULT_COMPILED_CHAPTER)
        model = model_discovery(text, target, core, chapter)
        if model is None:
            print("No chapters detected — nothing to model. The source may be a technical PDF "
                  "whose headings were flattened by text extraction; try --mode technical.",
                  file=sys.stderr)
            return 1

    if as_json:
        print(json.dumps({"discovery_model": model, "budget_audit": audit},
                         indent=2, ensure_ascii=False))
        return 0

    print("Token counts use the extractor's words/0.75 heuristic (with a CJK codepoint ratio) — "
          "stable and comparable, not a BPE count.\n")
    if model:
        _print_discovery(model)
    if audit:
        _print_audit(audit)
    return 0


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        prog="token_budget_estimator.py",
        description="Model conversion savings pre-flight and audit skill budgets post-flight.",
    )
    parser.add_argument("--full-text", help="extractor output full_text.txt (pre-flight model)")
    parser.add_argument("--skill-dir", help="generated skill folder (post-flight budget audit)")
    parser.add_argument("--target-chapter", type=int, default=5,
                        help="chapter number the modelled question is about (default: 5)")
    parser.add_argument("--core-tokens", type=int, default=DEFAULT_CORE_TOKENS,
                        help="assumed resident SKILL.md size when --skill-dir is not given")
    parser.add_argument("--output", choices=("text", "json"), default="text")
    parser.add_argument("--sample", action="store_true",
                        help="run the model on a built-in three-chapter sample source")
    args = parser.parse_args(argv)

    if args.sample:
        return run_sample(args.output == "json")
    if not args.full_text and not args.skill_dir:
        parser.print_usage(sys.stderr)
        print("ERROR: give --full-text, --skill-dir, or both (or use --sample).", file=sys.stderr)
        return 2

    try:
        return run(
            full_text_path=Path(args.full_text) if args.full_text else None,
            skill_dir=Path(args.skill_dir) if args.skill_dir else None,
            target=args.target_chapter,
            core_tokens=args.core_tokens,
            as_json=args.output == "json",
        )
    except InputError as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    try:
        sys.exit(main())
    except BrokenPipeError:
        # `tool | head` closes the pipe while this is still writing. Exit quietly
        # instead of dumping a traceback: redirect stdout to devnull first so the
        # interpreter's shutdown flush cannot re-raise. 141 = 128 + SIGPIPE.
        os.dup2(os.open(os.devnull, os.O_WRONLY), sys.stdout.fileno())
        sys.exit(141)
```
