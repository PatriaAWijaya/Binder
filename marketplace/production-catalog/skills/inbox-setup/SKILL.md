---
name: inbox-setup
description: "Use when setting up email triage for the first time, before inbox-triage, or when priorities change. Interviews the user one question at a time and writes the knowledge base inbox-triage reads, validated with kb_validator.py."
license: MIT
metadata:
  source_spec: "megaprompts/06-inbox-setup-megaprompt.md"
  build_pattern: "Path B (direct conversion)"
  paired_with: "inbox-triage (shared 7-file KB contract)"
  version: 1.0.0
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined further down as a section with the same name — read that section when the text says to read the file. Nothing was removed; only the file references were rewritten to point at the sections. To run a command that names an inlined file, save that section to the same relative path first.

Inlined files:
- `references/grill_me_section_walk.md`
- `references/kb_file_contract.md`
- `references/voice_calibration.md`
- `scripts/kb_validator.py`
- `scripts/section_progress_tracker.py`
- `scripts/voice_sample_analyzer.py`

Save the scripts together in one folder before running them.

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.



References to other skills (paths starting with `../` or naming another skill) are left as written; they resolve to that skill's own staged file in the catalog.


# Inbox-Setup — Email Triage Onboarding

> **Paired with `inbox-triage`.** This skill writes the 7-file knowledge base at `${WORKSPACE}/Email/` that `inbox-triage` reads on every run. The file contracts (names, sections, fields) MUST match between the two skills exactly. See the `references/kb_file_contract.md` section below.

Run once (or re-run when business/priorities change). Interview the user about their email patterns, business context, reply style, and priorities. Generate the structured knowledge base in `${WORKSPACE}/Email/` that captures everything `inbox-triage` needs to process the inbox effectively.

## Invocation Triggers

- "set up my inbox"
- "configure inbox triage"
- "set up my email system"
- "configure email triage"
- "build my email knowledge base"
- "initialize email management"
- "set up inbox triage"
- "onboard email triage"

## Conduct Discipline

**Do NOT generate all files at once.** Walk through the 8 sections one at a time. Each section commits its file(s) before moving on. Partial completion (e.g., user drops off mid-interview) still produces a usable partial KB.

Grill-me discipline applies throughout:

- **One question per turn.** Never bundle. Even across section boundaries.
- **"Why I'm asking" on every question** — so users can answer well.
- **Forcing format where possible.** Multi-choice > open-ended.
- **Dependency-ordered.** Q2 depends on Q1; downstream sections depend on upstream.

See the `references/grill_me_section_walk.md` section below for the 8-section discipline detail.

## Knowledge Base Contract — Files To Produce

Exactly these files at `${WORKSPACE}/Email/`:

| File | Purpose | Required? |
|---|---|---|
| `email-taxonomy.md` | Classification system + report preferences | **Yes** |
| `email-patterns.md` | Reply voice, tone, templates, hard rules | **Yes** |
| `evaluation-framework.md` | Decision tree for opportunity emails | Only if user receives pitches/opportunities |
| `rate-card.md` | Pricing, terms, negotiation posture | Only if user has pricing |
| `blocklist.md` | Auto-skip senders + learned decline patterns | **Yes** (seeded, grows over time) |
| `tracker.md` | Active follow-ups, overdue items, deadlines | **Yes** (starts mostly empty) |
| `triage-log/` | Directory for per-run logs | **Yes** (created empty) |

The contract is identical to what `inbox-triage` expects — see the `references/kb_file_contract.md` section below for the full spec.

## Stop Condition (Full Interview)

~25–31 questions total across the 8 sections (depending on skip-logic). Hard ceiling: 35 questions including all sub-clarifications. Section 4 (Evaluation Framework) is skipped entirely when Section 1 surfaced no opportunity-email category, dropping the total by 6 questions and the rate-card file. After Section 8's confirmation + handoff message, intake is closed — **never re-open it**. To change preferences later, the user re-runs the skill (which detects existing files and asks per-file: replace / merge / skip). The grill-me one-at-a-time rule applies across section boundaries: do NOT batch questions even when moving from S{n} to S{n+1}.

## Section 1: The Big Picture

Six grill-me questions, one at a time:

- **S1.Q1:** "What do you do? Give me your role and business in 1–2 sentences. *Why I'm asking:* Context shapes what email patterns to expect — a solo creator's inbox looks nothing like an enterprise PM's."
- **S1.Q2:** "What dominates your inbox? Pick the top 1–2: sales pitches / client work / internal team / newsletters / customer support / financial / other. *Why I'm asking:* Dominant categories drive the taxonomy."
- **S1.Q3:** "Rough volume split — e.g., '60% business inquiries, 20% ops, 20% noise'. *Why I'm asking:* The split tells me where to focus triage effort."
- **S1.Q4:** "Which email address(es) should triage cover? *Why I'm asking:* If multiple, I'll set up per-address taxonomies."
- **S1.Q5:** "Run frequency: once daily / 2x daily / 3x daily / on-demand only? *Why I'm asking:* Drives the default search window in triage (9h overlap for 2x/day)."
- **S1.Q6:** "Anyone helping manage email — assistant, VA, team — or solo? *Why I'm asking:* Persona handling differs for delegated inboxes."

**Action:** Build mental model. Do NOT write files yet. Note whether opportunity emails are a category (drives S4 skip-logic).

## Section 2: Email Categories

Propose 5–7 categories based on Section 1 — pre-recommend a subset, not the whole template menu:

- New Opportunities
- Active Conversations
- Action Required
- Financial
- Important/Personal
- Informational
- Ignore/Low Priority

Then three forcing questions, one at a time:

- **S2.Q1:** "Here's my proposed taxonomy: [list]. Does this match your inbox reality — yes / mostly / no? *Why I'm asking:* If 'no', I need to redo the taxonomy before any other section makes sense."
- **S2.Q2:** "Missing categories? List them. (Skip if none.) *Why I'm asking:* Missing categories produce uncategorized emails downstream, which hurts triage quality."
- **S2.Q3:** "Which category takes the MOST time per email? *Why I'm asking:* That's where draft-reply effort needs to focus most."

**Action:** Generate `email-taxonomy.md` with categories, signals (for each: trigger phrases / sender patterns / subject markers), and default actions per category.

## Section 3: Reply Style & Voice

Six grill-me questions plus the critical sample request:

- **S3.Q1:** "Register: formal / casual / in-between? *Why I'm asking:* Calibrates default voice; we'll refine from samples next."
- **S3.Q2:** "Three communication pet peeves — phrases you hate, openings you avoid. *Why I'm asking:* I treat these as forbidden tokens in drafts."
- **S3.Q3:** "Phrases or sign-offs you always use — list as many as come to mind. *Why I'm asking:* These are your voice fingerprints."
- **S3.Q4:** "Different persona for different contexts — e.g., assistant replies as you? *Why I'm asking:* Persona context changes pronoun + signature handling."
- **S3.Q5:** "Typical reply length — one-liner / short paragraph / longer? *Why I'm asking:* Length is the easiest voice signal to get wrong."
- **S3.Q6:** "Hard rules — never X / always Y? (E.g., never emojis, always reply within 24h, never take calls without context.) *Why I'm asking:* Hard rules are enforced as non-negotiable in every draft."

### S3.SAMPLES (the critical highest-quality input)

> **Paste 3–5 real sent emails from your inbox.**
>
> *Why I'm asking:* Self-description of voice is unreliable. Real samples are the best signal — I'll analyze them for voice patterns that supplement everything above. Use the `scripts/voice_sample_analyzer.py` section below to extract patterns deterministically.

If user runs a business: also ask about media kits, rate sheets, standard pitches, repeated replies.

**Action:** Generate `email-patterns.md` with tone description (with do/don't examples), persona rules, templates, signatures, hard rules. See the `references/voice_calibration.md` section below for the sample-extraction discipline.

## Section 4: Evaluation Framework (Conditional)

**Skip-logic:** only run this section if Section 1 surfaced opportunity emails as a meaningful inbox category. Otherwise jump straight to Section 5.

Six grill-me questions, one at a time:

- **S4.Q1:** "First thing you check when pitched something — give me your gut filter. *Why I'm asking:* That's the top of the decision tree."
- **S4.Q2:** "Three instant deal-breakers — things that make you decline immediately. *Why I'm asking:* These become PASS-auto signals."
- **S4.Q3:** "Three things that make you immediately interested. *Why I'm asking:* These become TAKE-IT signals."
- **S4.Q4:** "Standard pricing / terms — or 'no fixed pricing' if you negotiate every time. *Why I'm asking:* If you have a rate card, I'll generate one; if not, I'll skip."
- **S4.Q5:** "Negotiation posture: firm / flexible / depends on context? *Why I'm asking:* Drives draft tone on counter-offers."
- **S4.Q6:** "VIP senders or organizations that always get engagement — list names or domains. *Why I'm asking:* VIP list bypasses normal PASS filters."

**Action:** Generate `evaluation-framework.md` (decision tree + recommendation categories + VIP list) AND `rate-card.md` if pricing exists.

## Section 5: Blocklist & Patterns

Three grill-me questions, one at a time:

- **S5.Q1:** "Senders or domains to always skip — list them. (Skip if none.) *Why I'm asking:* Auto-blocklist saves the most time per run."
- **S5.Q2:** "Patterns in emails you always delete — e.g., 'unsubscribe' links from specific marketers, recruiter cold outreach, newsletters? *Why I'm asking:* Patterns let triage auto-skip variants without exact-match maintenance."
- **S5.Q3:** "Specific companies / recruiters / newsletters wasting time — list any. *Why I'm asking:* These seed the blocklist; triage will add more as you override decisions."

**Action:** Generate `blocklist.md` (auto-maintained by triage thereafter).

## Section 6: Current State

Three grill-me questions, one at a time:

- **S6.Q1:** "Active threads you're tracking — list with one-line context each. (Skip if none.) *Why I'm asking:* These become tracker entries so triage knows existing context."
- **S6.Q2:** "Overdue replies — anything you should have responded to but haven't? *Why I'm asking:* Triage flags these as priority every run until resolved."
- **S6.Q3:** "Time-sensitive items with deadlines — list with dates. *Why I'm asking:* Tracker enforces deadlines and surfaces them as overdue at the right time."

**Action:** Generate `tracker.md` with active follow-ups table, overdue section, resolved section (empty), update log (empty). Also create empty `triage-log/` directory.

## Section 7: Report Preferences

Three grill-me questions, one at a time:

- **S7.Q1:** "Delivery format — pick one: email draft to self / file in workspace / chat summary only. *Why I'm asking:* The triage report goes here every run."
- **S7.Q2:** "Detail level — pick one: 30-second scan / detailed breakdown / both (scan first, expand on request). *Why I'm asking:* Affects report length."
- **S7.Q3:** "Anything always shown first — e.g., overdue payments, VIP messages? *Why I'm asking:* Custom 'top-of-report' rules surface what you care about above standard sections."

**Action:** Save these preferences into `email-taxonomy.md` under a "Report Preferences" section.

## Section 8: Confirmation & Handoff

List every file created with one-sentence summary. Then:

> Your triage system is ready. Run the **inbox-triage** skill to process your inbox. First runs need oversight — system learns from your edits and overrides.

Remind: re-run this setup anytime business/pricing/priorities change.

Run `scripts/kb_validator.py --workspace ${WORKSPACE}` to confirm the 7-file contract is satisfied before final handoff.

## Privacy Boundary

**Never persist passwords, full account numbers, SSNs, or other sensitive credentials in knowledge base files.** If the user volunteers such info during the interview, acknowledge it but don't store it; the relevant KB file gets `[stored separately by user]` in its place.

## Re-Run Behavior

Re-running on an existing setup:

1. Detect `${WORKSPACE}/Email/`
2. For each existing file, ask per-file: **replace / merge / skip**
3. Walk only the sections whose files the user chose to update
4. Skip sections whose files the user kept

## Error Handling

| Situation | Behavior |
|---|---|
| Workspace inaccessible | Stop. Tell user where files would go and ask for permission/path |
| User refuses to share samples | Use self-description; flag in patterns file that calibration may need iteration |
| User says "skip this" mid-interview | Honor it; flag the gap in the file as `[needs follow-up]` |
| Sensitive info volunteered | Acknowledge but don't persist; note in file as `[stored separately by user]` |
| Re-run on existing setup | Detect existing files; ask user per-file: replace, merge, skip |
| User has no pricing / opportunities | Skip Section 4 entirely; don't create empty files |

## Portability

- **Claude Code CLI:** Native — writes markdown files directly to filesystem.
- **Claude.ai web:** Works with project files / artifacts. Document the alternate path: generate files as artifacts, instruct user to save to their workspace, or use connected file system if available.

## Tooling

| Script | Role |
|---|---|
| the `scripts/kb_validator.py` section below | Validates the 7-file KB output (required files present, conditional files only if their sections ran, headers + structure correct). |
| the `scripts/section_progress_tracker.py` section below | JSON-backed walk state at `~/.inbox_setup_sessions/<session>.json`. Tracks active section, answered questions, committed files. |
| the `scripts/voice_sample_analyzer.py` section below | Extracts voice patterns from pasted sent-email samples — opening phrases, sign-offs, length distribution, register markers. |

## References

- the `references/kb_file_contract.md` section below — the canonical 7-file contract (write perspective; mirror lives in `inbox-triage/references/`)
- the `references/grill_me_section_walk.md` section below — 8-section discipline, skip-logic, commit-per-section
- the `references/voice_calibration.md` section below — sample-based voice extraction theory + anti-patterns

## Anti-Patterns To Reject

- Generating all files at once instead of walking through sections
- Asking all questions in one batch
- Hardcoded provider references (Gmail-only thinking)
- Persisting sensitive credentials in knowledge base
- Skipping the "why this question matters" explanation
- Skipping the sample-emails ask for voice (it's the highest-quality input)
- Overwriting existing files without consent on re-run
- Forcing creation of `rate-card.md` or `evaluation-framework.md` when they don't apply

---

**Version:** 1.0.0
**Source spec:** `megaprompts/06-inbox-setup-megaprompt.md` (maintainer-local draft spec — gitignored, not present in the public repository)
**Build pattern:** Path B (direct conversion). Paired with `inbox-triage`.

## references/grill_me_section_walk.md (inlined)

# Grill-Me Section Walk Discipline

This reference answers exactly one decision: **how does inbox-setup walk 8 sections of ~25-31 questions without violating grill-me discipline, and what makes the discipline survive heavy intake?**

## The Core Tension

Capture's grill-me is **max-1 question** per dump (light intake). Inbox-setup is **25-31 questions across 8 sections** (heavy intake). At that scale, the one-question-at-a-time rule is easy to break — the interviewer is tempted to batch, the user is tempted to dump everything at once.

The discipline survives because:

1. **Section boundaries** create natural commit points
2. **Skip-logic** removes ~6 questions when irrelevant (Section 4)
3. **Per-section file writes** make partial completion still useful
4. **Forcing format** keeps questions answerable in seconds

## The Four Rules

### Rule 1: One Question Per Turn — Across Section Boundaries

The rule does NOT relax when moving between sections. After S2.Q3 commits `email-taxonomy.md`, ask S3.Q1 alone — not "S3.Q1 and S3.Q2 since you already know your voice."

**Why:** the user is fatigued by question 18; bundling 3 at once produces shallower answers. Better to be slow than to lose answer quality on the high-leverage voice + framework questions.

### Rule 2: "Why I'm Asking" On Every Single Question

Without the rationale, users either:
- Skip past the question thinking it's optional
- Answer minimally because they don't know what's at stake
- Misunderstand the depth needed

The rationale is short (1-2 sentences) and concrete ("This becomes a forbidden token in drafts" beats "this helps me understand your style").

### Rule 3: Forcing Format > Open-Ended

| ✅ Forcing | ❌ Open-ended |
|---|---|
| "Run frequency: once daily / 2x daily / 3x daily / on-demand only?" | "How often should I run?" |
| "Does this taxonomy match: yes / mostly / no?" | "What do you think of this taxonomy?" |
| "Register: formal / casual / in-between?" | "Describe your tone." |

Open-ended works for: pet peeves (S3.Q2), sign-offs (S3.Q3), hard rules (S3.Q6), VIP list (S4.Q6), tracker entries (S6.Q1) — where the answer space is genuinely unbounded and forcing format would harm signal.

### Rule 4: Commit Per Section, Not End-Of-Interview

After Section 2's 3 questions: write `email-taxonomy.md`. Do NOT wait until Section 8 to write all files at once.

**Why:** if the user drops off after Section 4 (~16 questions in), the user has a useful partial KB (taxonomy + patterns + framework + rate card). If files were batched at the end, drop-off leaves nothing.

## The 8 Sections at a Glance

| Section | Questions | Skip-Logic | Files Written at End |
|---|---:|---|---|
| 1. The Big Picture | 6 | always run | (none — build mental model) |
| 2. Email Categories | 3 | always run | `email-taxonomy.md` |
| 3. Reply Style & Voice | 6 + samples | always run | `email-patterns.md` |
| 4. Evaluation Framework | 6 | skipped if no opportunity category in S1 | `evaluation-framework.md` + `rate-card.md` (cond) |
| 5. Blocklist & Patterns | 3 | always run | `blocklist.md` |
| 6. Current State | 3 | always run | `tracker.md` + `triage-log/` dir |
| 7. Report Preferences | 3 | always run | appended to `email-taxonomy.md` |
| 8. Confirmation & Handoff | 0 (summary) | always run | (no file write; handoff message) |

**Total: 24 + 6 conditional = 30 max** (or 24 if S4 skipped). Hard ceiling 35 includes sub-clarifications.

## Skip-Logic Detail

### Section 4 Skip

After S1.Q2 ("what dominates your inbox?"), if the answer does NOT include:
- "sales pitches" / "opportunities" / "client work proposals"

Then mark S4 as skipped. State to user:

> Skipping Section 4 (Evaluation Framework) since your inbox doesn't include pitches/opportunities. Moving to Section 5.

The user CAN override: "Actually I do get opportunity emails — run that section." Honor the override.

### Per-Question Conditional Skips

Some individual questions have "(Skip if none)" suffix:

- S2.Q2 (missing categories?) — skip if user says all listed
- S5.Q1 (skip-senders?) — skip if user has none yet
- S6.Q1 (active threads?) — skip if user has none
- S6.Q2 (overdue?) — skip if user has none
- S6.Q3 (deadlines?) — skip if user has none

These skips ALSO commit to the file (with empty section) so triage knows the section was considered, not forgotten.

## Per-Section File Commit Pattern

```
1. Ask all questions in Section N (one at a time)
2. Synthesize answers into structured file content
3. Write file(s) at ${WORKSPACE}/Email/{filename}
4. Confirm to user: "✓ Section N complete. {file(s)} committed."
5. Record in session tracker:
     python scripts/section_progress_tracker.py \
       --action record_section_done --session NAME \
       --section N --files "{filename}"
6. Move to Section N+1's first question.
```

## Re-Run Mode

Detect re-run when `${WORKSPACE}/Email/email-taxonomy.md` exists.

Walk the user through per-file consent:

```
Found email-taxonomy.md from 2026-03-04 (45 days ago).
Replace / merge / skip?
- replace: rewrite from new interview answers
- merge: keep existing categories, add new ones from this run
- skip: leave file as-is; move to next file
```

Walk only the sections whose files the user chose to replace or merge. If user chose skip for a file, do NOT re-ask that section's questions.

## Sample-Collection Discipline (S3.SAMPLES)

The sample-emails ask is **the highest-quality voice signal** the skill has. It is NOT optional from a quality standpoint, but it IS skippable by user choice.

**Discipline:**

1. Ask for 3-5 real sent emails. Frame it as "the best signal I have."
2. If user pastes them: run `scripts/voice_sample_analyzer.py` and incorporate the output into `email-patterns.md` under "Voice Patterns (Extracted from Samples)."
3. If user refuses: use S3.Q1-Q6 self-description only. Flag in `email-patterns.md`:
   > `[calibration may need iteration — voice samples not collected during setup. First few triage runs will likely produce drafts that need editing; the system learns from your edits.]`
4. Never proceed past Section 3 without either samples OR explicit user-skip + flag.

## Anti-Patterns To Reject

- Asking S1.Q1-Q3 in one message ("tell me your role, what dominates your inbox, and rough volume split")
- Asking S2.Q1 without "Why I'm asking"
- Writing all 7 files at end of S8 (no per-section commit)
- Asking S4 questions when no opportunities surfaced in S1
- Asking S5.Q1 again when user already said "I have no blocklist yet" in S1
- Forcing closed-format on genuinely open questions (e.g., "Pet peeves: a) clichés b) emojis c) other" — kills signal)
- Skipping the rationale ("Why I'm asking") to "save time"
- Skipping the sample ask in S3
- Re-running and overwriting existing files without per-file consent

## Citations

The grill-me discipline this reference enforces is canonical in this repo. See:

- [`engineering/grill-me/`](../../../../engineering/grill-me/) — the source skill that formalized the discipline
- Matt Pocock's original grill-me skill (MIT)
- This repo's PR #657 cross-skill consistency audit, which verified the discipline transfers consistently across all intake-having skills (1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13)

## references/kb_file_contract.md (inlined)

# Knowledge Base File Contract (Write Perspective)

This reference answers exactly one decision: **what 7 files must `inbox-setup` produce, in what structure, so that `inbox-triage` can read them without ambiguity?**

This is the integration boundary between the paired skills. Any drift breaks the pair. PR #657's cross-skill consistency audit verified that the 7 KB filenames align verbatim between the two megaprompts; this reference is the canonical write-side spec. A mirror lives at `inbox-triage/references/kb_file_contract.md` (read perspective).

## The 7 Files at `${WORKSPACE}/Email/`

| File | Required? | Triggered by | Triage uses for |
|---|---|---|---|
| `email-taxonomy.md` | yes | Section 2 + Section 7 | classification + report preferences |
| `email-patterns.md` | yes | Section 3 | reply voice + templates + hard rules |
| `evaluation-framework.md` | conditional | Section 4 (only if S1 surfaced opportunities) | TAKE-IT / WORTH / PASS / FLAG decisions |
| `rate-card.md` | conditional | Section 4 (only if user has pricing) | negotiation posture + counter-offers |
| `blocklist.md` | yes (seeded) | Section 5 | auto-skip senders + decline patterns |
| `tracker.md` | yes (seeded) | Section 6 | active follow-ups + deadlines |
| `triage-log/` | yes (empty dir) | Section 6 | per-run logs (populated by triage) |

## File Specs (Write Side)

### email-taxonomy.md (required)

```markdown
# Email Taxonomy

## Categories

### {Category Name}
- Signals: {trigger phrases, sender patterns, subject markers}
- Default action: {classify / draft-reply / skip / flag-for-review}
- Typical volume: {N% of inbox}

### {Category 2}
...

## Report Preferences

- Delivery format: {email-draft-to-self | file-in-workspace | chat-summary-only}
- Detail level: {30-second-scan | detailed-breakdown | both}
- Always-shown-first: {overdue payments | VIP messages | custom rules}
```

**Generated at:** end of Section 2 (categories) + appended at end of Section 7 (Report Preferences).

### email-patterns.md (required)

```markdown
# Email Patterns

## Voice Register
{formal | casual | in-between}

## Pet Peeves (Forbidden Tokens)
- {phrase 1}
- {phrase 2}
- {phrase 3}

## Sign-Offs (Voice Fingerprints)
- {sign-off 1}
- {sign-off 2}
- ...

## Persona Context
{single-user | delegated (assistant replies as user) | multi-persona}

## Typical Reply Length
{one-liner | short-paragraph | longer}

## Hard Rules (Non-Negotiable in Every Draft)
- Never: {X}
- Always: {Y}

## Voice Patterns (Extracted from Samples)
- Opening phrases observed: {list}
- Sentence length distribution: {short / medium / long mix}
- Casual / formal markers: {list}

## Templates (Repeated Replies)
- {template 1 name}: {body}
- {template 2 name}: {body}
```

**Generated at:** end of Section 3. The "Voice Patterns" subsection comes from `scripts/voice_sample_analyzer.py` if samples were provided; otherwise marked `[calibration may need iteration]`.

### evaluation-framework.md (conditional)

```markdown
# Evaluation Framework (Opportunity Emails)

## Gut Filter (First Check)
{user's gut filter from S4.Q1}

## TAKE-IT Signals
- {signal 1}
- {signal 2}
- {signal 3}

## PASS Signals (Instant Deal-Breakers)
- {deal-breaker 1}
- {deal-breaker 2}
- {deal-breaker 3}

## Decision Tree

1. If sender in VIP list → TAKE IT (skip filter)
2. If any PASS signal matches → PASS (auto-decline draft)
3. If all TAKE-IT signals match → TAKE IT (auto-engage draft)
4. If partial TAKE-IT match → WORTH CONSIDERING
5. If unusual / ambiguous → FLAG FOR REVIEW

## VIP List (Bypass PASS Filters)
- {sender / domain 1}
- {sender / domain 2}
- ...

## Negotiation Posture
{firm | flexible | depends-on-context}
```

**Generated at:** end of Section 4. Skipped entirely if S1 surfaced no opportunity-email category.

### rate-card.md (conditional)

```markdown
# Rate Card

## Standard Pricing
- {service / offering 1}: {price}
- {service / offering 2}: {price}

## Terms
- Payment: {net X days | upfront | milestone}
- Revisions included: {N}
- Rush fee: {Y%}

## Negotiation Posture
{firm | flexible | depends-on-context}

## Counter-Offer Patterns
- If they offer < {floor}: {how to counter}
- If timeline is tight: {how to counter}
```

**Generated at:** end of Section 4. Skipped if user has no fixed pricing (S4.Q4 = "no fixed pricing").

### blocklist.md (required, seeded)

```markdown
# Blocklist

## Sender / Domain Auto-Skip
- {sender 1}: {reason} — added {date}
- {domain 1}: {reason} — added {date}

## Decline Patterns (Pattern-Match Auto-Skip)
- "{pattern phrase 1}": {reason}
- "{pattern phrase 2}": {reason}

## Recently Removed (User Overrode)
- {sender}: removed on {date} — user override
```

**Generated at:** end of Section 5 (initial seed). `inbox-triage` appends new declines + observed patterns on every run.

### tracker.md (required, seeded)

```markdown
# Tracker

## Active Follow-Ups

| Item | Context | Deadline | Status |
|---|---|---|---|
| {thread} | {one-line context} | {date} | pending |
| ... | ... | ... | ... |

## Overdue
- {thread}: missed deadline {date} — {context}

## Resolved (Recent)

## Update Log
- {date}: {what changed} — by {triage run | user}
```

**Generated at:** end of Section 6 (initial seed from S6.Q1-Q3). `inbox-triage` updates on every run.

### triage-log/ (required, empty directory)

Empty directory created at end of Section 6. `inbox-triage` writes per-run logs to `triage-log/<YYYY-MM-DD>-<run-label>.md`.

## Validation

Run `scripts/kb_validator.py --workspace ${WORKSPACE}` after Section 8 confirmation. It checks:

- All required files exist
- Conditional files exist iff their triggering section ran
- Each file has the expected H1 + section structure
- `triage-log/` is a directory (not a file)

## Why This Contract Matters

`inbox-triage` halts with a clear error if any required core file is missing. The contract is the integration boundary — both skills can be developed and tested independently, but they must agree on the file shape.

When updating either skill: update both sides of the contract simultaneously, or use `/cs-grill-with-docs` to detect drift between the two megaprompts before drift reaches code.

## references/voice_calibration.md (inlined)

# Voice Calibration — Extracting Style from Sent-Email Samples

This reference answers exactly one decision: **why are real sent-email samples the highest-quality voice signal for inbox-triage's draft generation, and how does the skill extract usable patterns from them deterministically?**

Pair with `scripts/voice_sample_analyzer.py` for the deterministic extraction.

## The Core Claim

Users describe their own voice unreliably. They say "professional but warm" and their actual emails alternate between three sentences of formal hedging and "lol no" replies to colleagues. They say "I'm pretty casual" and their actual emails open with "I hope this email finds you well."

> **What users say about their voice ≠ what their voice actually is.**

Real sent emails resolve this gap. They show:

- Real opening phrases (not "I hope this email finds you well" if the user doesn't actually say that)
- Real sentence length (not "short" if the actual average is 3 paragraphs)
- Real sign-offs (not "thanks!" if the actual ratio is 80% "—Alex" and 20% no sign-off)
- Real register (the variation across recipient type that self-description misses)

## What S3.SAMPLES Asks For

> "Paste 3–5 real sent emails from your inbox."

3-5 is the operational sweet spot:

- **<3:** too few to detect patterns vs anomalies
- **3-5:** enough variance to detect baseline + adaptations
- **>5:** marginal signal, diminishing returns; takes longer to extract

The samples should span the user's typical email mix — at least one to a peer, one external, one transactional. If the user pastes 5 identical newsletters, ask for more variety.

## What `voice_sample_analyzer.py` Extracts

Deterministic stdlib analysis (no LLM):

1. **Opening phrases** — first 5-10 tokens of each sample's body. Pattern frequency.
2. **Sign-offs** — last 5-10 tokens of each sample. Pattern frequency.
3. **Sentence length distribution** — short (<10 words) / medium (10-25) / long (>25) ratio.
4. **Register markers** — counts of casual indicators ("lol", "yeah", "tbh", "btw") vs formal indicators ("I would like to", "please find", "kindly").
5. **Hedging frequency** — counts of softeners ("maybe", "I think", "perhaps", "just"). High hedging is a voice fingerprint.
6. **Personal pronouns** — "I" vs "we" frequency. Tells whether user writes as solo or representing a team.
7. **Punctuation patterns** — em-dash usage, exclamation marks, ellipses.

Output is a structured patterns block that goes into `email-patterns.md` under "Voice Patterns (Extracted from Samples)."

## How Self-Description (S3.Q1-Q6) Combines With Samples

Self-description and samples are **complementary**, not competing:

- **Self-description wins for:** hard rules (S3.Q6 — "never emojis"), forbidden tokens (S3.Q2 — "phrases I hate"), explicit sign-offs (S3.Q3 — what the user remembers using).
- **Samples win for:** baseline register, actual sentence length, opening phrases, register adaptation across recipient types.

In `email-patterns.md`, the two are combined: self-described preferences are stated as hard rules; sample-extracted patterns supplement as baseline behavior.

## When Samples Aren't Available

If the user refuses to paste samples (privacy, time, or just "I'd rather not"):

1. Honor the choice. Don't push back twice.
2. Use S3.Q1-Q6 self-description only.
3. Flag in `email-patterns.md`:

```markdown
## Voice Calibration Status

[calibration may need iteration — voice samples not collected during setup.
First few triage runs will likely produce drafts that need editing; the
system learns from your edits and overrides. Re-run inbox-setup with
samples when you're ready, OR triage will refine voice from your edit
patterns over 5+ runs.]
```

4. Inbox-triage will produce drafts in a more conservative default register (medium-formal, short-paragraph length). Drafts will need more editing on early runs.

## Common Anti-Patterns

### "I described my voice, that's enough"

Self-description has known blind spots (per the "Core Claim" above). Even high-self-awareness users overestimate their formality or underestimate their hedging frequency. Skip the samples and the first 10 triage runs produce drafts that "sound off" in a way users struggle to articulate.

### "I'll paste 5 emails that are similar"

5 emails to peers about the same project don't show register adaptation. The skill needs variance: one to a peer, one to a client/external, one transactional. If user pastes 5 similar emails, ask for one more from a different context.

### "I'll paste from my drafts folder"

Drafts may not represent voice the user actually sends — they may include rejected attempts. Ask for sent emails specifically.

### "I'll write 5 example emails for you"

Written-for-the-skill emails are self-description in disguise. Reject:

> "Examples written for me don't capture your actual voice — they capture how you describe your voice (which has known blind spots). Paste real sent emails, even short/boring ones. The mundane ones often signal voice better than carefully-crafted ones."

### "Forbidden tokens" extracted from samples instead of S3.Q2

Don't pull "forbidden tokens" from sample analysis — if a phrase appeared in a sent email, the user used it at some point. Forbidden tokens ONLY come from S3.Q2 (explicit "phrases I hate"). Voice extraction surfaces what the user DOES say, not what they DON'T.

## Operational Checklist (Per Setup Run)

- [ ] S3.Q1-Q6 asked one at a time with "why I'm asking"
- [ ] S3.SAMPLES asked AFTER Q1-Q6 (self-description first, samples second — samples calibrate the description, not replace it)
- [ ] 3-5 samples collected (or explicit user-skip + flag in patterns file)
- [ ] If collected: `scripts/voice_sample_analyzer.py` run; output incorporated into "Voice Patterns" subsection of patterns file
- [ ] Self-described hard rules + forbidden tokens preserved as authoritative
- [ ] Sample-extracted baseline preserved as descriptive (not authoritative)
- [ ] Calibration-status block included in patterns file (states whether samples were collected)

## Why This Reference Exists

The S3.SAMPLES step is the SINGLE most important question in the entire 25-31 question interview. Skipping it or doing it poorly compromises every subsequent triage run. This reference exists to make the discipline of "samples first, self-description second" explicit and operationally enforceable.

## Citations

Voice analysis canon:

1. **Brian Kernighan & Rob Pike, *The Practice of Programming* (Addison-Wesley, 1999)** — Chapter 1 on Style. The point that "names describe roles, not types" generalizes: a user's voice describes their habits, not their aspirations. Sample-based extraction captures habits.

2. **Steven Pinker, *The Sense of Style* (Viking, 2014)** — Chapter on register and the "Classic Style" trap. Self-described voice often defaults to Classic Style ideals that the user's actual voice doesn't match.

3. **Bryan Garner, *Garner's Modern English Usage* (5th ed., Oxford, 2022)** — Sections on register variation and register-adaptation across contexts. The justification for requiring sample variance (peer / external / transactional).

4. **Geoffrey Pullum, *The Cambridge Grammar of the English Language* (Cambridge, 2002), Chapter 12** — Register theory. Establishes that register is detectable from text features (sentence length, pronoun choice, hedging frequency) more reliably than from speaker self-report.

5. **Stylometric authorship attribution literature** — work by Patrick Juola, José Nilo G. Binongo, and the broader stylometry community. Establishes that text features (function-word frequency, punctuation patterns, sentence-length distribution) are robust voice signals. The features `voice_sample_analyzer.py` extracts are a subset of this canonical set.

6. **John Searle, *Speech Acts* (Cambridge, 1969)** — Performative theory. Useful framing for the "hard rules" (S3.Q6) discipline: hard rules are performatives the user commits to; voice is descriptive.

7. **Email-writing style guides at scale: *The Yahoo! Style Guide* (St. Martin's, 2010), *The Microsoft Manual of Style* (4th ed.).** Real-world style guides establish that register depends heavily on recipient + context, not on a single "professional voice." Justifies asking for sample variance.

## scripts/kb_validator.py (inlined — save as kb_validator.py to run)

```python
#!/usr/bin/env python3
"""kb_validator.py — Validate the 7-file KB contract at ${WORKSPACE}/Email/.

Stdlib-only. Confirms the inbox-setup skill produced the files inbox-triage
expects to read on every run. Used at end of Section 8 (Confirmation & Handoff)
and any time the user wants to spot-check the KB state.

Checks (per `references/kb_file_contract.md`):

  1. Required core files exist:
       - email-taxonomy.md
       - email-patterns.md
       - blocklist.md
       - tracker.md
  2. triage-log/ exists as a DIRECTORY (not a file)
  3. Conditional files exist iff their triggering section ran:
       - evaluation-framework.md (only if opportunity emails category)
       - rate-card.md (only if user has pricing)
  4. Each required file has an H1 header
  5. email-taxonomy.md has both "## Categories" + "## Report Preferences"
  6. email-patterns.md has "## Voice Calibration Status" (samples collected or not)

Output: PASS / WARN / FAIL per rule + overall verdict.

NO LLM CALLS. Pure filesystem + regex.

Usage:
    python kb_validator.py --workspace /path/to/workspace
    python kb_validator.py --workspace . --expect-evaluation --expect-rate-card
    python kb_validator.py --sample
"""

import argparse
import json
import re
import sys
from pathlib import Path
from typing import Any, Dict, List, Optional


CORE_REQUIRED = ["email-taxonomy.md", "email-patterns.md", "blocklist.md", "tracker.md"]
CONDITIONAL = ["evaluation-framework.md", "rate-card.md"]
LOG_DIR = "triage-log"


SAMPLE_KB: Dict[str, str] = {
    "email-taxonomy.md": (
        "# Email Taxonomy\n\n## Categories\n\n### New Opportunities\n"
        "- Signals: pitch / proposal / collab\n- Default action: classify + draft\n\n"
        "### Newsletters\n- Signals: unsubscribe / newsletter / digest\n"
        "- Default action: skip\n\n## Report Preferences\n\n"
        "- Delivery format: email-draft-to-self\n- Detail level: 30-second-scan\n"
    ),
    "email-patterns.md": (
        "# Email Patterns\n\n## Voice Register\nCasual\n\n## Hard Rules\n"
        "- Never: emojis in client emails\n- Always: reply within 24h\n\n"
        "## Voice Calibration Status\nSamples collected: 4 emails analyzed.\n"
    ),
    "blocklist.md": (
        "# Blocklist\n\n## Sender / Domain Auto-Skip\n"
        "- recruiter@*: cold outreach — added 2026-05-15\n\n"
        "## Decline Patterns\n- 'looking for backend engineers': cold recruiter\n"
    ),
    "tracker.md": (
        "# Tracker\n\n## Active Follow-Ups\n\n"
        "| Item | Context | Deadline | Status |\n|---|---|---|---|\n"
        "| Q3 contract | renewal due | 2026-06-15 | pending |\n\n## Overdue\n\n"
        "## Resolved (Recent)\n\n## Update Log\n"
    ),
    "evaluation-framework.md": (
        "# Evaluation Framework (Opportunity Emails)\n\n## Gut Filter (First Check)\n"
        "Is the budget realistic for the scope?\n\n## TAKE-IT Signals\n- Clear budget stated\n"
        "- VIP sender\n- Aligned to stated focus\n\n## PASS Signals (Instant Deal-Breakers)\n"
        "- Free / unpaid\n- Equity-only\n- Out-of-scope industry\n"
    ),
}


def check_file(workspace: Path, filename: str) -> Dict[str, Any]:
    p = workspace / "Email" / filename
    return {
        "filename": filename,
        "exists": p.exists() and p.is_file(),
        "path": str(p),
        "size": p.stat().st_size if p.exists() and p.is_file() else 0,
    }


def check_h1(workspace: Path, filename: str) -> Optional[str]:
    p = workspace / "Email" / filename
    if not p.exists() or not p.is_file():
        return None
    try:
        for line in p.read_text(encoding="utf-8").splitlines():
            m = re.match(r"^#\s+(.+?)\s*$", line)
            if m:
                return m.group(1).strip()
        return None
    except OSError:
        return None


def has_section(workspace: Path, filename: str, section_header: str) -> bool:
    p = workspace / "Email" / filename
    if not p.exists() or not p.is_file():
        return False
    try:
        text = p.read_text(encoding="utf-8")
        return bool(re.search(rf"^##\s+{re.escape(section_header)}\s*$", text, re.MULTILINE))
    except OSError:
        return False


def validate(
    workspace: Path,
    expect_evaluation: bool = False,
    expect_rate_card: bool = False,
) -> Dict[str, Any]:
    findings: List[Dict[str, str]] = []

    def add(rule: str, level: str, message: str) -> None:
        findings.append({"rule": rule, "level": level, "message": message})

    email_dir = workspace / "Email"
    if not email_dir.exists():
        add("workspace-email-dir", "FAIL", f"{email_dir} does not exist. Run inbox-setup first.")
        return finalize(findings)
    if not email_dir.is_dir():
        add("workspace-email-dir", "FAIL", f"{email_dir} is not a directory.")
        return finalize(findings)
    add("workspace-email-dir", "PASS", f"{email_dir} exists.")

    # Core required files
    for fn in CORE_REQUIRED:
        info = check_file(workspace, fn)
        if not info["exists"]:
            add(f"core-file:{fn}", "FAIL", f"Required file missing: Email/{fn}")
        elif info["size"] == 0:
            add(f"core-file:{fn}", "FAIL", f"Required file is empty: Email/{fn}")
        else:
            add(f"core-file:{fn}", "PASS", f"Email/{fn} present ({info['size']} bytes).")

    # H1 check on core files that exist
    for fn in CORE_REQUIRED:
        if not (workspace / "Email" / fn).exists():
            continue
        h1 = check_h1(workspace, fn)
        if h1:
            add(f"h1:{fn}", "PASS", f"Email/{fn} H1: '{h1}'")
        else:
            add(f"h1:{fn}", "FAIL", f"Email/{fn} has no H1.")

    # email-taxonomy.md must have both required subsections
    if (workspace / "Email" / "email-taxonomy.md").exists():
        if has_section(workspace, "email-taxonomy.md", "Categories"):
            add("taxonomy-categories", "PASS", "email-taxonomy.md has '## Categories' section.")
        else:
            add("taxonomy-categories", "FAIL", "email-taxonomy.md missing '## Categories' section.")
        if has_section(workspace, "email-taxonomy.md", "Report Preferences"):
            add("taxonomy-report-prefs", "PASS", "email-taxonomy.md has '## Report Preferences' section.")
        else:
            add("taxonomy-report-prefs", "WARN", "email-taxonomy.md missing '## Report Preferences' section (added at end of S7).")

    # email-patterns.md must have Voice Calibration Status
    if (workspace / "Email" / "email-patterns.md").exists():
        if has_section(workspace, "email-patterns.md", "Voice Calibration Status"):
            add("patterns-calibration", "PASS", "email-patterns.md has '## Voice Calibration Status' section.")
        else:
            add("patterns-calibration", "WARN", "email-patterns.md missing '## Voice Calibration Status' section (states whether samples were collected).")

    # Conditional files
    for fn in CONDITIONAL:
        info = check_file(workspace, fn)
        expect = (fn == "evaluation-framework.md" and expect_evaluation) or (fn == "rate-card.md" and expect_rate_card)
        if expect and not info["exists"]:
            add(f"conditional-file:{fn}", "FAIL", f"Expected (per --expect flag) but missing: Email/{fn}")
        elif not expect and info["exists"]:
            add(f"conditional-file:{fn}", "WARN", f"Email/{fn} exists but neither --expect-evaluation nor --expect-rate-card was set (may be stale from earlier setup).")
        elif expect and info["exists"]:
            add(f"conditional-file:{fn}", "PASS", f"Email/{fn} present (expected).")
        else:
            add(f"conditional-file:{fn}", "PASS", f"Email/{fn} correctly absent (not expected).")

    # triage-log/ must be a directory
    triage_log = workspace / "Email" / LOG_DIR
    if not triage_log.exists():
        add("triage-log-dir", "FAIL", f"Email/{LOG_DIR}/ missing. Must be created as empty directory at end of S6.")
    elif not triage_log.is_dir():
        add("triage-log-dir", "FAIL", f"Email/{LOG_DIR} exists but is not a directory.")
    else:
        add("triage-log-dir", "PASS", f"Email/{LOG_DIR}/ exists as directory.")

    return finalize(findings)


def finalize(findings: List[Dict[str, str]]) -> Dict[str, Any]:
    counts = {"PASS": 0, "WARN": 0, "FAIL": 0}
    for f in findings:
        counts[f["level"]] += 1
    if counts["FAIL"] > 0:
        verdict = "FAIL"
    elif counts["WARN"] > 0:
        verdict = "WARN"
    else:
        verdict = "PASS"
    return {"verdict": verdict, "counts": counts, "findings": findings}


def render_human(result: Dict[str, Any]) -> str:
    out: List[str] = []
    out.append(f"KB contract verdict: {result['verdict']}")
    counts = result["counts"]
    out.append(f"  PASS: {counts['PASS']}  WARN: {counts['WARN']}  FAIL: {counts['FAIL']}")
    out.append("")
    out.append("Findings:")
    for f in result["findings"]:
        marker = {"PASS": "[ok]", "WARN": "[warn]", "FAIL": "[FAIL]"}[f["level"]]
        out.append(f"  {marker} {f['rule']}: {f['message']}")
    return "\n".join(out)


def run_sample() -> Dict[str, Any]:
    import tempfile
    with tempfile.TemporaryDirectory() as td:
        ws = Path(td)
        email_dir = ws / "Email"
        email_dir.mkdir(parents=True)
        for name, content in SAMPLE_KB.items():
            (email_dir / name).write_text(content, encoding="utf-8")
        (email_dir / LOG_DIR).mkdir()
        return validate(ws, expect_evaluation=True, expect_rate_card=False)


def main(argv: List[str]) -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--workspace", help="Path to workspace (looks at <workspace>/Email/)")
    parser.add_argument("--expect-evaluation", action="store_true", help="Expect evaluation-framework.md to exist")
    parser.add_argument("--expect-rate-card", action="store_true", help="Expect rate-card.md to exist")
    parser.add_argument("--sample", action="store_true", help="Run on embedded sample KB")
    parser.add_argument("--output", choices=["human", "json"], default="human")
    args = parser.parse_args(argv)

    if args.sample:
        result = run_sample()
    elif args.workspace:
        ws = Path(args.workspace)
        if not ws.exists():
            print(f"error: {args.workspace} not found", file=sys.stderr)
            return 2
        result = validate(ws, args.expect_evaluation, args.expect_rate_card)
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

## scripts/section_progress_tracker.py (inlined — save as section_progress_tracker.py to run)

```python
#!/usr/bin/env python3
"""section_progress_tracker.py — JSON-backed walk state for 8-section setup.

Stdlib-only. Tracks the setup interview state at ~/.inbox_setup_sessions/<session>.json
so the skill can:

  - Know which section is currently active
  - Record each question's answer
  - Mark each section as done with the file(s) it committed
  - Detect drop-off and produce useful partial state
  - Resume later if the user drops off mid-interview

Actions:
  start                 Create a new session
  record_q              Record an answer to a question
  record_section_done   Mark section complete with files committed
  status                Show current session state
  list                  List all sessions
  close                 Mark session ended

Usage:
    python section_progress_tracker.py --action start --session inbox-setup-20260515 --user alice
    python section_progress_tracker.py --action record_q --session ... --section 1 --question 1 --answer "Solo consultant"
    python section_progress_tracker.py --action record_section_done --session ... --section 2 --files "email-taxonomy.md"
    python section_progress_tracker.py --action status --session ...
    python section_progress_tracker.py --action list
    python section_progress_tracker.py --action close --session ...
"""

import argparse
import json
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional


SESSIONS_DIR = Path.home() / ".inbox_setup_sessions"
TOTAL_SECTIONS = 8


def session_path(name: str) -> Path:
    return SESSIONS_DIR / f"{name}.json"


def load_session(name: str) -> Dict[str, Any]:
    p = session_path(name)
    if not p.exists():
        raise FileNotFoundError(f"Session not found: {name}")
    return json.loads(p.read_text(encoding="utf-8"))


def save_session(name: str, data: Dict[str, Any]) -> None:
    SESSIONS_DIR.mkdir(parents=True, exist_ok=True)
    session_path(name).write_text(json.dumps(data, indent=2), encoding="utf-8")


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def action_start(name: str, user: Optional[str]) -> Dict[str, Any]:
    if session_path(name).exists():
        raise FileExistsError(f"Session already exists: {name}")
    data: Dict[str, Any] = {
        "session": name,
        "user": user or "(anonymous)",
        "started_at": now_iso(),
        "ended_at": None,
        "active_section": 1,
        "sections": {str(i): {"status": "pending", "questions_answered": [], "files_committed": []} for i in range(1, TOTAL_SECTIONS + 1)},
        "total_questions_answered": 0,
        "skip_log": [],
    }
    save_session(name, data)
    return data


def action_record_q(name: str, section: int, question: int, answer: str) -> Dict[str, Any]:
    data = load_session(name)
    key = str(section)
    if key not in data["sections"]:
        raise ValueError(f"Invalid section: {section}")
    sec = data["sections"][key]
    if sec["status"] == "pending":
        sec["status"] = "in_progress"
        sec["started_at"] = now_iso()
    sec["questions_answered"].append({
        "question": question,
        "answer": answer,
        "at": now_iso(),
    })
    data["total_questions_answered"] += 1
    data["active_section"] = section
    save_session(name, data)
    return data


def action_record_section_done(name: str, section: int, files: List[str]) -> Dict[str, Any]:
    data = load_session(name)
    key = str(section)
    if key not in data["sections"]:
        raise ValueError(f"Invalid section: {section}")
    sec = data["sections"][key]
    sec["status"] = "done"
    sec["files_committed"] = files
    sec["ended_at"] = now_iso()
    # Advance active section
    if section < TOTAL_SECTIONS:
        data["active_section"] = section + 1
    save_session(name, data)
    return data


def action_record_skip(name: str, section: int, reason: str) -> Dict[str, Any]:
    data = load_session(name)
    key = str(section)
    sec = data["sections"][key]
    sec["status"] = "skipped"
    sec["skip_reason"] = reason
    sec["ended_at"] = now_iso()
    data["skip_log"].append({"section": section, "reason": reason, "at": now_iso()})
    if section < TOTAL_SECTIONS:
        data["active_section"] = section + 1
    save_session(name, data)
    return data


def action_status(name: str) -> Dict[str, Any]:
    return load_session(name)


def action_close(name: str) -> Dict[str, Any]:
    data = load_session(name)
    if data.get("ended_at") is None:
        data["ended_at"] = now_iso()
        save_session(name, data)
    return data


def action_list() -> List[Dict[str, Any]]:
    SESSIONS_DIR.mkdir(parents=True, exist_ok=True)
    out: List[Dict[str, Any]] = []
    for p in sorted(SESSIONS_DIR.glob("*.json")):
        try:
            data = json.loads(p.read_text(encoding="utf-8"))
            done_sections = sum(1 for s in data["sections"].values() if s["status"] == "done")
            out.append({
                "session": data["session"],
                "user": data["user"],
                "started_at": data["started_at"],
                "ended_at": data["ended_at"],
                "active_section": data["active_section"],
                "done_sections": done_sections,
                "total_questions_answered": data["total_questions_answered"],
            })
        except (OSError, json.JSONDecodeError):
            continue
    return out


def render_status_human(data: Dict[str, Any]) -> str:
    out: List[str] = []
    out.append(f"Session:          {data['session']}")
    out.append(f"User:             {data['user']}")
    out.append(f"Started:          {data['started_at']}")
    out.append(f"Ended:            {data.get('ended_at') or '(active)'}")
    out.append(f"Active section:   {data['active_section']}/{TOTAL_SECTIONS}")
    out.append(f"Total Qs answered:{data['total_questions_answered']}")
    out.append("")
    out.append("Per-section state:")
    for key in sorted(data["sections"].keys(), key=lambda k: int(k)):
        sec = data["sections"][key]
        marker = {"pending": "  ", "in_progress": "↻ ", "done": "✓ ", "skipped": "→ "}.get(sec["status"], "  ")
        files = ", ".join(sec["files_committed"]) if sec["files_committed"] else "—"
        out.append(f"  {marker}S{key}: {sec['status']:<12s} ({len(sec['questions_answered'])} Q answered, files: {files})")
    if data["skip_log"]:
        out.append("")
        out.append("Skip log:")
        for s in data["skip_log"]:
            out.append(f"  S{s['section']}: {s['reason']}")
    return "\n".join(out)


def render_list_human(rows: List[Dict[str, Any]]) -> str:
    if not rows:
        return "(no sessions)"
    out: List[str] = []
    out.append(f"{'session':<40s}  {'user':<15s}  {'active':>6s}  {'done':>4s}  {'Q':>3s}  status")
    out.append("-" * 90)
    for r in rows:
        status = "closed" if r["ended_at"] else "active"
        out.append(
            f"{r['session']:<40s}  {r['user']:<15s}  {r['active_section']:>6d}  {r['done_sections']:>4d}  {r['total_questions_answered']:>3d}  {status}"
        )
    return "\n".join(out)


def main(argv: List[str]) -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--action", required=True, choices=["start", "record_q", "record_section_done", "record_skip", "status", "list", "close"])
    parser.add_argument("--session", help="Session name")
    parser.add_argument("--user", help="(start only) user identifier")
    parser.add_argument("--section", type=int, help="Section number 1-8")
    parser.add_argument("--question", type=int, help="(record_q only) question number within section")
    parser.add_argument("--answer", help="(record_q only) answer text")
    parser.add_argument("--files", help="(record_section_done only) comma-separated filenames")
    parser.add_argument("--reason", help="(record_skip only) why section was skipped")
    parser.add_argument("--output", choices=["human", "json"], default="human")
    args = parser.parse_args(argv)

    try:
        if args.action == "start":
            if not args.session:
                print("error: --session required for start", file=sys.stderr); return 2
            result = action_start(args.session, args.user)
        elif args.action == "record_q":
            if not (args.session and args.section and args.question is not None and args.answer is not None):
                print("error: --session, --section, --question, --answer required", file=sys.stderr); return 2
            result = action_record_q(args.session, args.section, args.question, args.answer)
        elif args.action == "record_section_done":
            if not (args.session and args.section and args.files):
                print("error: --session, --section, --files required", file=sys.stderr); return 2
            files = [f.strip() for f in args.files.split(",") if f.strip()]
            result = action_record_section_done(args.session, args.section, files)
        elif args.action == "record_skip":
            if not (args.session and args.section and args.reason):
                print("error: --session, --section, --reason required", file=sys.stderr); return 2
            result = action_record_skip(args.session, args.section, args.reason)
        elif args.action == "status":
            if not args.session:
                print("error: --session required for status", file=sys.stderr); return 2
            result = action_status(args.session)
        elif args.action == "close":
            if not args.session:
                print("error: --session required for close", file=sys.stderr); return 2
            result = action_close(args.session)
        else:
            result = action_list()
    except (FileNotFoundError, FileExistsError, ValueError) as e:
        print(f"error: {e}", file=sys.stderr); return 2

    if args.output == "json":
        print(json.dumps(result, indent=2, default=str))
    else:
        if args.action == "list":
            print(render_list_human(result))
        else:
            print(render_status_human(result))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
```

## scripts/voice_sample_analyzer.py (inlined — save as voice_sample_analyzer.py to run)

```python
#!/usr/bin/env python3
"""voice_sample_analyzer.py — Extract voice patterns from sent-email samples.

Stdlib-only. Reads 3-5 sent-email samples (separated by `---` delimiters) and
extracts deterministic voice signals:

  1. Opening phrases — first 4-6 tokens of each sample body
  2. Sign-offs       — last 4-6 tokens of each sample
  3. Sentence-length distribution — short (<10 words) / medium (10-25) / long (>25) ratio
  4. Register markers — counts of casual indicators (lol, yeah, btw, tbh) vs formal
     (I would like to, please find, kindly)
  5. Hedging frequency — counts of softeners (maybe, perhaps, I think, just)
  6. Personal pronouns — "I" vs "we" ratio
  7. Punctuation patterns — em-dashes, exclamation marks, ellipses per sample

Output: a structured patterns block that gets dropped into email-patterns.md
under "Voice Patterns (Extracted from Samples)".

NO LLM CALLS. Pure regex + frequency counting.

Limitations (intentional, stdlib-only):
  - No semantic understanding (it's surface-feature stylometry)
  - English-only register markers
  - Tokenization is whitespace-based (not linguistic)

Usage:
    python voice_sample_analyzer.py --samples-file /path/to/samples.txt
    python voice_sample_analyzer.py --samples-file /path/to/samples.txt --output json
    python voice_sample_analyzer.py --sample
"""

import argparse
import json
import re
import sys
from collections import Counter
from pathlib import Path
from typing import Any, Dict, List, Tuple


SAMPLE_DELIMITER_RE = re.compile(r"^\s*---+\s*$", re.MULTILINE)
SENTENCE_END_RE = re.compile(r"[.!?]+(?:\s|$)")

CASUAL_MARKERS = {
    "lol", "lmao", "haha", "yeah", "yup", "nope", "tbh", "btw", "fwiw",
    "imo", "imho", "rn", "btw", "ok", "okay", "cool", "sure", "yep",
    "gonna", "wanna", "kinda", "sorta", "dunno",
}
FORMAL_MARKERS_PHRASES = [
    "i would like to", "please find", "kindly", "i hope this email finds you",
    "i am writing to", "as per our", "at your earliest convenience",
    "thank you for your", "i look forward to hearing", "to whom it may concern",
    "respectfully", "sincerely",
]
HEDGING_MARKERS = {
    "maybe", "perhaps", "i think", "i guess", "i suppose", "just",
    "kinda", "sorta", "might", "could", "possibly", "potentially",
    "i feel", "i believe",
}


def split_samples(text: str) -> List[str]:
    """Split combined samples text on `---` delimiters; trim each."""
    parts = SAMPLE_DELIMITER_RE.split(text)
    return [p.strip() for p in parts if p.strip()]


def first_n_tokens(text: str, n: int) -> str:
    tokens = text.split()
    return " ".join(tokens[:n])


def last_n_tokens(text: str, n: int) -> str:
    tokens = text.split()
    return " ".join(tokens[-n:])


def count_phrase_occurrences(text_lower: str, phrases: List[str]) -> int:
    return sum(text_lower.count(p) for p in phrases)


def count_word_occurrences(text_lower: str, words: set) -> int:
    pattern = re.compile(rf"\b({'|'.join(re.escape(w) for w in words)})\b", re.IGNORECASE)
    return len(pattern.findall(text_lower))


def split_sentences(text: str) -> List[str]:
    parts = SENTENCE_END_RE.split(text)
    return [s.strip() for s in parts if s.strip()]


def length_bucket(word_count: int) -> str:
    if word_count < 10:
        return "short"
    if word_count <= 25:
        return "medium"
    return "long"


def analyze_sample(sample: str) -> Dict[str, Any]:
    text_lower = sample.lower()
    sentences = split_sentences(sample)
    length_dist = Counter()
    for s in sentences:
        words = s.split()
        length_dist[length_bucket(len(words))] += 1
    return {
        "opening": first_n_tokens(sample, 6),
        "sign_off": last_n_tokens(sample, 6),
        "sentence_count": len(sentences),
        "length_distribution": dict(length_dist),
        "casual_marker_count": count_word_occurrences(text_lower, CASUAL_MARKERS),
        "formal_marker_count": count_phrase_occurrences(text_lower, FORMAL_MARKERS_PHRASES),
        "hedging_count": count_word_occurrences(text_lower, HEDGING_MARKERS),
        "i_count": count_word_occurrences(text_lower, {"i", "i'm", "i've", "i'll", "i'd"}),
        "we_count": count_word_occurrences(text_lower, {"we", "we're", "we've", "we'll", "we'd", "our", "us"}),
        "em_dash_count": sample.count("—") + sample.count(" -- "),
        "exclamation_count": sample.count("!"),
        "ellipsis_count": sample.count("...") + sample.count("…"),
    }


def aggregate(per_sample: List[Dict[str, Any]]) -> Dict[str, Any]:
    if not per_sample:
        return {"error": "no samples"}
    n = len(per_sample)
    openings = [s["opening"] for s in per_sample]
    sign_offs = [s["sign_off"] for s in per_sample]
    total_sentences = sum(s["sentence_count"] for s in per_sample)
    total_lengths: Counter = Counter()
    for s in per_sample:
        total_lengths.update(s["length_distribution"])
    casual = sum(s["casual_marker_count"] for s in per_sample)
    formal = sum(s["formal_marker_count"] for s in per_sample)
    hedging = sum(s["hedging_count"] for s in per_sample)
    i_count = sum(s["i_count"] for s in per_sample)
    we_count = sum(s["we_count"] for s in per_sample)
    em_dash = sum(s["em_dash_count"] for s in per_sample)
    exclamation = sum(s["exclamation_count"] for s in per_sample)
    ellipsis = sum(s["ellipsis_count"] for s in per_sample)

    if casual > formal * 2:
        register_verdict = "casual"
    elif formal > casual * 2:
        register_verdict = "formal"
    else:
        register_verdict = "in-between"

    if total_sentences > 0:
        short_ratio = total_lengths.get("short", 0) / total_sentences
        medium_ratio = total_lengths.get("medium", 0) / total_sentences
        long_ratio = total_lengths.get("long", 0) / total_sentences
    else:
        short_ratio = medium_ratio = long_ratio = 0.0

    if short_ratio > 0.5:
        length_verdict = "one-liner / short-paragraph"
    elif long_ratio > 0.3:
        length_verdict = "longer (multi-paragraph)"
    else:
        length_verdict = "short-paragraph (medium average)"

    return {
        "sample_count": n,
        "openings": openings,
        "sign_offs": sign_offs,
        "register_verdict": register_verdict,
        "register_signals": {"casual_markers": casual, "formal_markers": formal},
        "length_verdict": length_verdict,
        "length_distribution": {
            "short_pct": round(short_ratio * 100, 1),
            "medium_pct": round(medium_ratio * 100, 1),
            "long_pct": round(long_ratio * 100, 1),
        },
        "hedging_frequency_per_sample": round(hedging / n, 2),
        "i_vs_we": {
            "i_count": i_count,
            "we_count": we_count,
            "voice": "individual" if i_count > we_count * 2 else "team" if we_count > i_count * 2 else "mixed",
        },
        "punctuation": {
            "em_dash_per_sample": round(em_dash / n, 2),
            "exclamation_per_sample": round(exclamation / n, 2),
            "ellipsis_per_sample": round(ellipsis / n, 2),
        },
    }


def render_human(result: Dict[str, Any]) -> str:
    out: List[str] = []
    out.append(f"Voice analysis ({result['sample_count']} samples)")
    out.append("")
    out.append(f"Register verdict:    {result['register_verdict']}")
    out.append(f"  Casual markers:    {result['register_signals']['casual_markers']}")
    out.append(f"  Formal markers:    {result['register_signals']['formal_markers']}")
    out.append("")
    out.append(f"Length verdict:      {result['length_verdict']}")
    ld = result['length_distribution']
    out.append(f"  Short / Medium / Long: {ld['short_pct']}% / {ld['medium_pct']}% / {ld['long_pct']}%")
    out.append("")
    out.append(f"Hedging frequency:   {result['hedging_frequency_per_sample']} per sample")
    iw = result['i_vs_we']
    out.append(f"I vs We voice:       {iw['voice']} (I:{iw['i_count']}  We:{iw['we_count']})")
    out.append("")
    p = result['punctuation']
    out.append(f"Punctuation per sample: em-dash {p['em_dash_per_sample']}, ! {p['exclamation_per_sample']}, ... {p['ellipsis_per_sample']}")
    out.append("")
    out.append("Opening phrases (first 6 tokens):")
    for o in result['openings']:
        out.append(f"  - {o}")
    out.append("")
    out.append("Sign-offs (last 6 tokens):")
    for s in result['sign_offs']:
        out.append(f"  - {s}")
    out.append("")
    out.append("Output block for email-patterns.md:")
    out.append("---")
    out.append("## Voice Patterns (Extracted from Samples)")
    out.append("")
    out.append(f"- Register: {result['register_verdict']}")
    out.append(f"- Typical reply length: {result['length_verdict']}")
    out.append(f"- Hedging frequency: {result['hedging_frequency_per_sample']} per email")
    out.append(f"- Voice perspective: {result['i_vs_we']['voice']}")
    out.append(f"- Sentence-length distribution: short {ld['short_pct']}% / medium {ld['medium_pct']}% / long {ld['long_pct']}%")
    out.append("- Observed opening patterns:")
    for o in result['openings'][:5]:
        out.append(f"  - \"{o}\"")
    out.append("- Observed sign-off patterns:")
    for s in result['sign_offs'][:5]:
        out.append(f"  - \"{s}\"")
    return "\n".join(out)


SAMPLE_TEXT = """Hey, just looping back on the Q3 launch — pricing's mostly locked but I want to revisit the bundle option before we ship. Quick call tomorrow?

—Alex

---

Thanks for the proposal. Honestly, the timeline is tight and our team is heads-down on shipping. We'd need to push to Q4. Open to that?

Alex

---

Got it — sending the revised draft now. Couple of comments inline, mostly around the auth flow. Let me know what you think.

Best,
Alex

---

I'm going to pass on this one. Scope is too broad for what we can commit to in the next 6 weeks and the budget doesn't match the work involved.

Thanks for thinking of us though.

—Alex

---

Quick update: shipped the migration today, no incidents so far. Will keep an eye on it through the weekend. Lmk if you see anything weird.
"""


def main(argv: List[str]) -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--samples-file", help="Path to file containing sent-email samples separated by ---")
    parser.add_argument("--sample", action="store_true", help="Analyze embedded sample text")
    parser.add_argument("--output", choices=["human", "json"], default="human")
    args = parser.parse_args(argv)

    if args.sample:
        text = SAMPLE_TEXT
    elif args.samples_file:
        p = Path(args.samples_file)
        if not p.exists():
            print(f"error: {args.samples_file} not found", file=sys.stderr); return 2
        text = p.read_text(encoding="utf-8")
    else:
        parser.print_help(); return 0

    samples = split_samples(text)
    if not samples:
        print("error: no samples detected (use --- as delimiter between samples)", file=sys.stderr); return 2
    if len(samples) < 3:
        print(f"warning: only {len(samples)} sample(s) detected; recommend 3-5 for reliable patterns", file=sys.stderr)

    per_sample = [analyze_sample(s) for s in samples]
    result = aggregate(per_sample)

    if args.output == "json":
        print(json.dumps(result, indent=2))
    else:
        print(render_human(result))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
```
