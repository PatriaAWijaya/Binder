---
name: "named-persona-adversarial-review"
description: "Use when a PR has architectural or UX impact, or automated review feels generic, and you want it reviewed through named engineers' documented views (Torvalds, Thompson, Carmack, Beck, Jobs, Cagan). Cites the source for each persona's critique."
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined further down as a section with the same name — read that section when the text says to read the file. Nothing was removed; only the file references were rewritten to point at the sections. To run a command that names an inlined file, save that section to the same relative path first.

Inlined files:
- `references/persona_principles.md`

Save the scripts together in one folder before running them.

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.

- None. Every file in the upstream skill directory other than SKILL.md is inlined above.


# Named-Persona Adversarial Review

> **TL;DR:** Abstract roles find abstract problems. Named engineers with *documented, sourced* philosophies find problems you would actually fix — as long as you cite the real principle and never invent the quote.

**Triggers:** "review this PR with real engineers" | "named persona review" | "philosophy-grounded review"

## Example Output

```
CRITICAL [Torvalds]: Special-case error handling at auth.ts:47 duplicates the
  happy path. Torvalds' documented "good taste" principle: restructure so the
  special case disappears rather than adding a branch. (confidence: high — TED 2016)
WARNING  [Thompson]: parseConfig() does three unrelated things; the Unix
  "do one thing well" principle argues to split it. (confidence: high)
NOTE     [Jobs]: Error "EACCES:13" leaks an errno at the user surface; "start
  from the customer experience" argues for a human message. (confidence: high — WWDC 1997)
Verdict: CONCERNS — fix CRITICAL before merge.
```

## Problem

Abstract adversarial review ("act as a saboteur") produces generic findings — the model imagines what a reviewer *might* say. This skill grounds each lens in a **real, sourced engineering philosophy** documented in the `references/persona_principles.md` section below: what Ken Thompson actually argued about trust, what Linus actually demonstrated about good taste — not what an AI imagines.

**How it differs from `adversarial-reviewer`:** abstract roles → surface-level findings; named, sourced personas → findings anchored to a documented principle you can cite and defend.

**Cost:** 1 round ≈ 8-12 min. Comparable to waiting for CI.

## Attribution discipline (read this first — it is the load-bearing rule)

This skill puts named, real people's *principles* to work. That power is also its failure mode: **language models hallucinate quotes.** To stay honest:

1. **Cite the principle, not a fabricated verbatim quote.** Prefer paraphrasing a documented position ("Thompson's *Reflections on Trusting Trust* argues you can't trust code you didn't fully create") over inventing quotation marks around words the person may never have said.
2. **Attach a confidence level to every attribution** — `high` (documented, in the `references/persona_principles.md` section below with a source), `moderate` (widely attributed, source not pinned), `low`/`unknown` (you're inferring). Mirrors `productivity/andreessen`'s citation discipline.
3. **If you cannot ground a persona's lens in a real source, drop that persona.** A confidently-wrong quote attributed to a living engineer is worse than one fewer reviewer. Never fabricate a citation to hit the "≥1 finding" bar.
4. **The finding must stand on its own technical merit.** The persona is a *lens that directs attention*, not the authority that makes the finding true. A real bug found "through Carmack's lens" is real because it's a bug, not because Carmack said so.

## Rules

- **Ground before role-play.** Anchor each persona in the `references/persona_principles.md` section below (or a verifiable search) first. Ungrounded = invalid.
- **Findings stand on technical merit**, with the persona's principle as the lens — see the discipline above.
- **Product persona mandatory every round.** Engineers miss UX. Always include one.
- **Honesty over quantity.** Don't fabricate findings *or* citations. Clean dimensions get reported clean (with the zero-finding burden below).
- **Zero-finding burden.** "Looks fine" is only valid if you name 3+ principles the code demonstrably satisfies, and how. Non-findings are as expensive as findings.

## Persona Pools

Each persona's documented principles + sources + confidence live in the `references/persona_principles.md` section below.

**Product** (pick 1 per round — mandatory):

| Persona | Documented principle | Best for |
|---------|----------------------|----------|
| Steve Jobs | Start from the customer experience, work back to the tech | UX, onboarding |
| Marty Cagan | Fall in love with the problem, not the solution | PRDs, feature specs, scope creep |
| Des Traynor (Intercom) | The first 30 seconds decide adoption | Docs, READMEs, quick starts |

**Engineers** (pick 2 per round):

| Persona | Documented principle | Best for | Blind spot |
|---------|----------------------|----------|------------|
| Ken Thompson | Trust boundaries; do one thing well | Architecture, supply chain, API | UX, docs |
| Linus Torvalds | Eliminate the special case ("good taste"); never break userspace | Logic, data structures, compat | User empathy, DX |
| John Carmack | Measure before you optimize; performance as craft | Algorithms, hot paths | Minimalism |
| Kent Beck | Simple design; make it work → right → fast | Process, testability | Performance, security |
| Fred Brooks | Essential vs. accidental complexity | System design, estimation | Low-level perf |

**Routing (which personas when):**
- Code correctness → Torvalds + Carmack + Jobs
- Architecture / design → Thompson + Brooks + Cagan
- Documentation / API → Thompson + Beck + Traynor
- Performance → Carmack + Torvalds + Jobs
- Security / supply chain → Thompson + Torvalds + Cagan
- 1st round on any PR → Torvalds + Thompson + Jobs (broadest coverage)

## Severity Levels

| Level | Definition | Action |
|-------|-----------|--------|
| BLOCKER | 2+ personas concur on a CRITICAL, or security / data-loss risk | Fix before any further work |
| CRITICAL | Wrong result, data loss, security hole, or violated core invariant | Fix before merge |
| WARNING | Fragile, misleading, or likely to cause future bugs | Fix, or explain if deferred |
| NOTE | Improvement that doesn't affect correctness | Optional; record for follow-up |

**Promotion:** NOTE → WARNING → CRITICAL → BLOCKER. Two personas independently finding the same issue promotes it one level (concurrence is signal). BLOCKER is the ceiling.

## The Process

### Step 0: Read twice
1. **Top-down** (comprehension): what changed, and why.
2. **Bottom-up** (adversarial): read function by function, last to first. Ask what each function *actually* guarantees vs. what its name implies, where it can fail, and what it assumes about callers. Reading bottom-up breaks the author's mental model. Multi-file → trace one end-to-end path.

### Step 1: Ground the principles first
For each persona, pull their documented principles from the `references/persona_principles.md` section below (or search `"[Name] engineering philosophy principles"` and extract only sourced positions) **before** looking at the code, so you apply the principle rather than retrofitting one to an opinion you already formed.

### Step 2: Review (3 independent — 2 engineers + 1 product)
Each persona gets: **Mindset** (one sentence from their principles), **Priorities** (3-5 criteria), **Findings** (each mapped to a documented principle + confidence level), or the **zero-finding burden** (3+ principles the code satisfies, with how).

### Step 3: Synthesize & post
Merge duplicates; count concurrences; promote per the rule; flag single-lens findings (often the most interesting). Post the report as a PR comment (default) or save to `.claude/review-[timestamp].md`.

## Integrity Check (Feynman)

> "The first principle is that you must not fool yourself — and you are the easiest person to fool." — Richard Feynman, *Cargo Cult Science* (Caltech commencement, 1974)

After each round, ask:
1. Would this person's *documented* philosophy actually direct attention here — or am I projecting?
2. Did I cite a real, sourced principle (confidence marked), or dress generic advice in a famous name?
3. Are my findings true on technical merit independent of the name attached?
4. All NOTE-level? Then I'm narrating one perspective in different voices. Switch ≥2 personas and re-review.

## Exit Condition

- **1 round minimum** for any PR.
- **BLOCKER/CRITICAL found** → fix, then 1 re-review round.
- **CONCERNS (WARNING)** → fix or accept risk, then 1 more round.
- **CLEAN on 2 consecutive rounds** → done.
- **CLEAN on round 1 for a low-impact PR** → done (1 round is enough).

## When to Use

- You want deeper coverage than standard automated checks alone.
- A self-authored PR needs pre-submit hardening.
- `adversarial-reviewer` findings feel generic and you want sourced specificity.
- Reviewing methodologies or docs (product personas excel here).
- Auth, data, architecture, or public-API changes.

## When NOT to Use

- Low-impact PR (cosmetic only, no logic change) → use `adversarial-reviewer`.
- No web access AND the persona isn't covered in the `references/persona_principles.md` section below → you can't ground it; don't fabricate.
- Throwaway / prototype code.

## Anti-Patterns

Inherits all from `adversarial-reviewer`. Plus:

| Anti-Pattern | Why wrong |
|-------------|----------|
| Inventing a verbatim quote to sound authoritative | Fabricated attribution to a real person. Cite the sourced principle + confidence, or drop it. |
| "As a senior engineer" without grounding | Not a named, sourced lens. Ground first. |
| Same 3 personas every time | Rotate per problem type — see Routing. |
| Product person skipped | Product catches what engineers miss. |
| Fabricating a finding to hit "≥1 issue" | The bar is honesty, not quota. Use the zero-finding burden instead. |
| Skipping the integrity check | Verification without verification = rubber-stamp. |
| 3 rounds for a trivial change | Low-impact PRs: 1 round is enough. |

## Cross-References

- **Extends:** [`engineering-team/adversarial-reviewer`](../adversarial-reviewer/SKILL.md) — abstract-role adversarial review (simpler, faster, no grounding needed)
- **Related:** [`engineering-team/code-reviewer`](../code-reviewer/SKILL.md), [`engineering-team/senior-security`](../senior-security/SKILL.md)
- **Sibling discipline:** the `andreessen` plugin — the confidence-level / never-fabricate-a-citation pattern this skill adopts
- **Sources & confidence per persona:** the `references/persona_principles.md` section below
- **Theory:** Edward de Bono, *Six Thinking Hats* (1985); Daniel Kahneman, *Thinking, Fast and Slow* (2011) — System-2 forcing via role switching

---

**Attribution:** Concept contributed by [@YuhaoLin2005](https://github.com/YuhaoLin2005) (PR #866). Hardened for this repo: consolidated to one location, anti-fabrication/confidence discipline added, principles sourced in `references/`.

## references/persona_principles.md (inlined)

# Persona Principles — sourced, with confidence levels

This file is the anti-fabrication backbone of the skill. Each persona's review lens must be grounded
in a **documented** principle listed here (or an equally verifiable source you find). Every attribution
carries a confidence level:

- **high** — the person is documented saying/demonstrating this, with the source named below.
- **moderate** — widely attributed and consistent with their body of work, but the exact wording/source
  is not pinned. Paraphrase; do not put it in quotation marks as if verbatim.
- **low / unknown** — you are inferring from their general reputation. Usable as a *lens* to direct
  attention, but label it, and never present it as a quote.

> **Rule:** cite the principle, not an invented verbatim quote. If you cannot reach at least *moderate*
> confidence for a persona on the point you're making, drop that persona rather than fabricate.

---

## Engineers

### Linus Torvalds
- **"Good taste": eliminate the special case.** In his 2016 TED talk he walks through a linked-list
  deletion example where restructuring removes the conditional branch entirely — the special case
  *disappears* rather than being handled. Use as a lens on branchy logic and data structures.
  *(confidence: high — TED, "The mind behind Linux," Feb 2016)*
- **"Never break userspace."** A long-standing, repeatedly stated kernel rule: a change that breaks
  existing user-space programs is a regression, full stop. Lens on backward compatibility / public APIs.
  *(confidence: high — documented across LKML; e.g. the 2012 "we do not break userspace" thread)*

### Ken Thompson
- **Trust boundaries — "you can't trust code you didn't totally create yourself."** The central thesis
  of his 1984 Turing Award lecture *Reflections on Trusting Trust* (compiler backdoor). Lens on supply
  chain, third-party code, and input you didn't write. *(confidence: high — CACM, Aug 1984)*
- **Do one thing well.** The Unix philosophy of small, composable tools (McIlroy's formulation; Thompson
  co-created Unix and embodies it). Lens on functions/modules doing too much. *(confidence: high for the
  Unix philosophy; moderate as a *direct* Thompson quote — it is McIlroy's phrasing)*

### John Carmack
- **Measure before you optimize; optimization is craft, not guesswork.** Consistent across his .plan
  files, QuakeCon talks, and interviews — profile the real hot path rather than speculate. Lens on
  performance claims made without data. *(confidence: high as a documented stance; moderate on any
  specific verbatim wording)*

### Kent Beck
- **Simple design + "make it work, make it right, make it fast" (in that order).** From *Extreme
  Programming Explained* (1999) and the XP simple-design rules (passes tests, reveals intent, no
  duplication, fewest elements). Lens on premature complexity and testability. *(confidence: high —
  *XP Explained*, Addison-Wesley, 1999)*

### Fred Brooks
- **Essential vs. accidental complexity.** From *No Silver Bullet* (1986) and *The Mythical Man-Month*
  (1975): some complexity is inherent to the problem; some is self-inflicted by tooling/design. Lens on
  whether complexity in the diff is essential or accidental. *(confidence: high — IEEE Computer, 1987;
  MMM, 1975)*

---

## Product

### Steve Jobs
- **"Start with the customer experience and work backwards to the technology."** Stated on stage at
  WWDC 1997. Also "Design is not just what it looks like — design is how it works" (NYT Magazine, 2003).
  Lens on error surfaces, onboarding, and complexity the user is forced to absorb. *(confidence: high —
  WWDC 1997; NYT Magazine, Nov 30, 2003)*

### Marty Cagan
- **"Fall in love with the problem, not the solution."** Core theme of *Inspired* (2008/2017) and
  *Empowered* (2020), SVPG. Lens on scope creep, feature-first thinking, and goal misalignment.
  *(confidence: high — SVPG / *Inspired*)*

### Des Traynor (Intercom)
- **The first-run experience decides adoption; onboarding and messaging are product.** Documented across
  Intercom's *Onboarding* writing and his talks. Lens on READMEs, quick-starts, first 30 seconds.
  *(confidence: high as Intercom's documented position; moderate on exact attribution to Traynor
  personally)*

---

## Theory basis (why multiple named lenses work)

- **Edward de Bono, *Six Thinking Hats* (1985)** — deliberately switching perspective surfaces issues a
  single stance misses. The named personas are "hats" with documented content. *(confidence: high)*
- **Daniel Kahneman, *Thinking, Fast and Slow* (2011)** — forcing an explicit, effortful (System 2)
  pass counters the fast, confirmation-biased read. Grounding + the integrity check are System-2 forcing.
  *(confidence: high)*
- **Richard Feynman, *Cargo Cult Science* (Caltech commencement, 1974)** — "you must not fool yourself,
  and you are the easiest person to fool." The integrity check operationalizes this. *(confidence: high)*

---

## How to use this file during a review

1. Pick the personas per the Routing table in `SKILL.md`.
2. For each, take the principle(s) above as the lens **before** reading the code.
3. Every finding names the principle and a confidence level. If your point isn't covered here and you
   can't verify it by search to at least *moderate*, either find a persona whose documented principle
   *does* cover it, or report the finding on its own technical merit without a name attached.
