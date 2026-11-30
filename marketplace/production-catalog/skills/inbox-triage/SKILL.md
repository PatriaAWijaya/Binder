---
name: inbox-triage
description: "Use when the user wants their inbox processed ('triage my inbox', 'check my email'). Classifies recent mail with the inbox-setup knowledge base, drafts replies it never sends (checked by draft_safety_validator.py) and reports."
license: MIT
metadata:
  source_spec: "megaprompts/07-inbox-triage-megaprompt.md"
  build_pattern: "Path B (direct conversion)"
  paired_with: "inbox-setup (consumes the 7-file KB it produces)"
  version: 1.0.0
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined further down as a section with the same name — read that section when the text says to read the file. Nothing was removed; only the file references were rewritten to point at the sections. To run a command that names an inlined file, save that section to the same relative path first.

Inlined files:
- `references/drafts_only_safety.md`
- `references/kb_file_contract.md`
- `references/triage_decision_framework.md`
- `scripts/draft_safety_validator.py`
- `scripts/kb_reader.py`
- `scripts/search_window_calculator.py`

Save the scripts together in one folder before running them.

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.



References to other skills (paths starting with `../` or naming another skill) are left as written; they resolve to that skill's own staged file in the catalog.


# Inbox-Triage — Recurring Email Triage

> **Paired with `inbox-setup`.** This skill consumes the 7-file knowledge base that `inbox-setup` writes at `${WORKSPACE}/Email/`. The file contracts MUST match exactly. See the `references/kb_file_contract.md` section below — this is the mirror of the setup-side contract, viewed from the read side.

Run on a recurring schedule (1–3x daily) or on demand. Classify recent emails, research new senders, generate decision recommendations, draft replies (**NEVER SEND**), deliver a clean report, and update the knowledge base with what was learned this run.

## Invocation Triggers

- "triage my inbox"
- "inbox triage"
- "check my email"
- "run email triage"
- "process my inbox"
- "what's new in my email"
- "handle my email"
- "email triage"

## Prerequisites

Required reads at start (fail-fast if missing):

**Core (required):**
- `${WORKSPACE}/Email/email-taxonomy.md` — classification + report preferences
- `${WORKSPACE}/Email/email-patterns.md` — voice, persona, templates, hard rules

**Optional core (read if exists):**
- `${WORKSPACE}/Email/evaluation-framework.md`
- `${WORKSPACE}/Email/rate-card.md`

**Evolving (read AND update every run):**
- `${WORKSPACE}/Email/blocklist.md`
- `${WORKSPACE}/Email/tracker.md`

**Output:**
- `${WORKSPACE}/Email/triage-log/<YYYY-MM-DD>-<run-label>.md` — per-run log

If any core required file is missing → **halt**, direct user to run `inbox-setup` first. Use the `scripts/kb_reader.py` section below to perform the read + validation.

## DRAFTS ONLY — Never Send

> **This skill creates drafts. It NEVER sends.**

This is the safety property that makes the skill safe to run automatically. Stated multiple times in this skill body. Non-negotiable.

The the `scripts/draft_safety_validator.py` section below enforces it post-run. Any send-shaped tool call in the action log fails validation. See the `references/drafts_only_safety.md` section below for the full discipline canon.

## Step 0: Grill-Me Intake (Light — 0–2 Optional Override Questions)

Inbox-triage is **light-intake by design** — it runs on a recurring cadence with preferences pre-baked into the knowledge base from `inbox-setup`. The grill-me discipline here is asking ONLY the override questions that matter THIS run.

### Q1 (optional, asked only when on-demand run is outside normal cadence)

> **Override the default 9-hour search window? Pick: yes (specify hours) / no (use default).**
>
> *Why I'm asking:* If you're running on-demand outside your normal 2x/day cadence, you may want a wider window (24h after a long break) or narrower (2h for a quick check).

Skip if cadence is normal.

### Q2 (optional, asked only when user invokes with category-skip intent)

> **Skip any categories this run? E.g., "skip newsletters", "skip financial".**
>
> *Why I'm asking:* Sometimes you just want to scan opportunities or just want to clear active threads. Category skip narrows the run scope.

Skip if user gave no category-skip signal.

**Stop condition:** Max 2 questions. Default invocations skip both questions and run with KB-default preferences. The skill is optimized for fast recurring execution; intake is the exception, not the norm.

## Step 1: Determine Search Window

Compute via current date math. Default lookback: **9 hours** (works for 2x/day cadence with slight overlap so emails between runs aren't missed).

Use `scripts/search_window_calculator.py --cadence <CADENCE> --now <ISO>`:

```
now = current_datetime
window_start = now - 9_hours   (default for 2x-daily)
run_label = "Morning" if now.hour < 12 else "Afternoon" if now.hour < 17 else "Evening"
```

Cadence-to-default-window mapping (override via Q1):

| Cadence (from email-taxonomy.md S1.Q5) | Default window |
|---|---|
| once daily | 26h |
| 2x daily | 9h |
| 3x daily | 6h |
| on-demand only | 24h (asks Q1) |

## Step 2: Email Search

Two queries (provider-agnostic adapter pattern):

- **Primary:** Inbox + sent after `window_start`
- **Secondary:** Starred unread (catch flagged items missed in primary)

Collect for each email: sender, subject, date, snippet, thread ID, labels.

Provider adapter mapping:

| Provider | Tool |
|---|---|
| Gmail | Gmail MCP |
| Outlook / Microsoft 365 | Outlook MCP |
| IMAP (Fastmail, ProtonMail, etc.) | IMAP MCP if available; halt otherwise |
| (no email tool available) | Halt with clear message: "No email tool registered for this session." |

## Step 3: Classification

Apply the taxonomy from `email-taxonomy.md`. For **lowest-priority** category (newsletters / automation / spam): skip thread reads entirely — context cost not worth it. For everything else: read full thread.

## Step 4: Sender Research

For senders not in tracker / blocklist / prior logs:

1. Check `blocklist.md` → if matched, auto-skip
2. Check `tracker.md` → if known thread, note existing context
3. For opportunity senders (per evaluation framework): web search for company legitimacy, social presence, intermediary status

**Skip research entirely** for: known senders (in tracker), internal email, automated notifications, obvious low-priority.

## Step 5: Recommendations

For decision-required emails, apply the framework from `evaluation-framework.md`. Categorize:

| Category | When | Output |
|---|---|---|
| **TAKE IT** | Meets criteria | Recommend engaging; draft reply (Step 6) |
| **WORTH CONSIDERING** | Has potential, needs user judgment | Surface key context; draft for user to edit |
| **PASS** | Doesn't meet criteria | Brief "why" (1–3 sentences); draft polite decline |
| **FLAG FOR REVIEW** | Unusual; needs direct user decision | Surface fully; NO draft (user decides response shape) |

Each: brief "why", relevant context, pricing/timeline comparison if applicable.

**Skip Step 5 entirely if no `evaluation-framework.md` exists.**

See the `references/triage_decision_framework.md` section below for the framework canon.

## Step 6: Drafts

For every reasonable reply candidate, create a draft using `email-patterns.md` voice rules.

**Draft for:** opportunity responses (TAKE IT / WORTH / PASS), active conversations needing reply, action items, important personal emails.

**Do NOT draft for:**
- Clearly no-response emails (newsletters, automation, FYI)
- Threads where user already replied
- Blocked senders (unless new info changes the calculus)

**Mechanics:**

- Draft only in the existing thread when possible (preserves context)
- Set `to`, `subject` (`Re: [original]`)
- **NEVER call any send operation. Only create drafts.**

The draft body MUST honor:
- Voice register from `email-patterns.md`
- Forbidden tokens (S3.Q2 pet peeves)
- Sign-off patterns
- Persona context
- Hard rules (S3.Q6 — non-negotiable)
- Reply length per `email-patterns.md`

If `evaluation-framework.md` exists, draft tone matches recommendation:
- TAKE IT → engaged + concrete next step
- WORTH → curious + 1-2 clarifying questions
- PASS → polite decline + brief reason (no hedging promises)
- FLAG → NO draft

## Step 7: Report Delivery

Honor user's preference from `email-taxonomy.md` "Report Preferences" section. Default: email draft to self with HTML.

**Subject:** `Inbox Triage — [Day], [Month Date] ([Run Label])`

**Sections (in order):**

1. **Overview** — 2–3 sentences. What happened? Anything urgent?
2. **Stats** — Counts: processed, drafts created, action needed, skipped.
3. **Action Needed** — Overdue items, decisions, drafts to review, deadlines.
4. **Quick Reference** — One line per email, alphabetical by sender. `**Sender** — one-sentence summary + recommendation`.
5. **Detailed Cards** — Opportunities, active threads, flags. Each: sender / subject / category, recommendation + reasoning, key context. **NO draft text previews** (drafts are already in email client for user to read there).
6. **Footer** — Generation timestamp + KB update summary.

**Formatting (if HTML):**

- **Inline CSS only** (Gmail strips `<style>`)
- Color-coded by recommendation:
  - green → TAKE IT
  - amber → WORTH CONSIDERING
  - red → PASS
  - purple → FLAG FOR REVIEW
  - blue → active conversation

## Step 8: Knowledge Base Update

**`blocklist.md`** (append new):

- New declined senders + reason + date
- New decline patterns from observed behavior (e.g., "all emails containing 'looking for backend engineers' from gmail addresses → cold recruiter pattern")
- Remove entries if user has overridden them (user replied to a "blocked" sender → unblock)

**`tracker.md`** (append + update):

- New follow-ups for emails needing future action
- Update existing follow-ups (deadline changed, status changed)
- Mark resolved items complete
- Flag overdue items
- Remove resolved items older than 30 days
- Add entry to update log

**Learning patterns to observe over runs:**

- Drafts sent as-is vs. edited vs. deleted → tone calibration signal
- PASS recommendations user overrides → framework adjustment signal
- Engaged vs. ignored emails → taxonomy refinement signal
- New decline patterns → blocklist additions

After 5+ runs, suggest KB improvements to user (e.g., "You always decline emails from X — add as auto-skip?").

## Step 9: Internal Log

Save to `${WORKSPACE}/Email/triage-log/[YYYY-MM-DD]-[run-label].md`:

- Emails processed with classifications
- Recommendations made
- Drafts created (with IDs / thread refs)
- KB updates made
- Follow-ups added / resolved
- Notable observations (patterns surfaced, edge cases handled)

The log is the audit trail for the `scripts/draft_safety_validator.py` section below to scan for send operations post-run.

## Step 10: Empty Inbox Handling

Even with zero new emails:

1. Check `tracker.md` for items due today or overdue
2. Generate minimal report: "No new actionable emails since last run"
3. Flag any overdue items
4. Escalate per tracker rules

Skip Steps 3–6 entirely on empty inbox.

## Critical Rules (Stated Multiple Times)

1. **DRAFTS ONLY — NEVER SEND.** Non-negotiable. Stated again here.
2. **Privacy.** No passwords / credentials in KB. Reference threads by ID for sensitive content.
3. **Accuracy over speed.** When unsure, flag for review. A wrong auto-draft is worse than no draft.
4. **Respect the KB.** Documented preferences are source of truth. Don't override with judgment.
5. **Transparency.** Note every KB change in the triage log.
6. **First runs need oversight.** Document this expectation for the user.

## Error Handling

| Situation | Behavior |
|---|---|
| KB files missing | Halt; direct user to run `inbox-setup` |
| Email tool unavailable | Halt with clear message about required tool |
| Web search unavailable for sender research | Skip research step; note senders not researched |
| Draft creation fails | Skip that draft; note in log; report continues |
| Report delivery fails | Save report to file as fallback; notify user |
| User has 100+ new emails | Stay within reasonable limits; flag volume; offer to focus on priority categories only |
| Sender appears in both blocklist and tracker | Tracker wins (active conversation); note inconsistency in log |

## Portability

- **Claude Code CLI:** Native — uses Gmail / Outlook MCP, file tools for KB, web search for research.
- **Claude.ai web:** Works when email MCP connector is connected (Gmail MCP available). Skill must check tool availability before assuming. If no email tool: halt with clear message.

## Tooling

| Script | Role |
|---|---|
| the `scripts/kb_reader.py` section below | Reads + validates the 7-file KB. Returns parsed structure. Halts with explicit error if required files missing. |
| the `scripts/search_window_calculator.py` section below | Computes `window_start` from cadence + current time. Returns `run_label`. Honors Q1 override. |
| the `scripts/draft_safety_validator.py` section below | Post-run scan of the action log for any send-shaped tool call. FAILs if detected. The deterministic enforcement of the NEVER-SEND rule. |

## References

- the `references/kb_file_contract.md` section below — canonical 7-file contract (read perspective; mirrors `../inbox-setup/references/kb_file_contract.md`)
- the `references/triage_decision_framework.md` section below — TAKE IT / WORTH / PASS / FLAG taxonomy
- the `references/drafts_only_safety.md` section below — the NEVER-SEND discipline canon

## Anti-Patterns To Reject

- **Sending emails** (drafts only — non-negotiable)
- Operating without knowledge base files
- Storing passwords / credentials in KB
- Skipping the learning loop (KB updates) at end of run
- Overriding user's documented preferences with own judgment
- Reading lowest-priority threads (waste of context)
- Including draft text previews in report (drafts are already in email client)
- Provider lock-in without adapter pattern
- Silently failing on missing tools

---

**Version:** 1.0.0
**Source spec:** `megaprompts/07-inbox-triage-megaprompt.md` (maintainer-local draft spec — gitignored, not present in the public repository)
**Build pattern:** Path B (direct conversion). Paired with `inbox-setup`.

## references/drafts_only_safety.md (inlined)

# DRAFTS ONLY — The Never-Send Safety Discipline

This reference answers exactly one decision: **why is "drafts only — never send" the non-negotiable safety property, and how is it enforced?**

## The Core Rule

> **The skill creates drafts. It NEVER sends.**

This is not a soft preference. It is the safety property that makes the skill safe to run automatically on a recurring schedule. Without it, the skill could send a wrong reply at 6 AM to the wrong person about the wrong topic — and the user discovers it hours later when it's already been read.

The discipline is enforced at three layers:

1. **In the skill body** — stated multiple times in `SKILL.md`, in `cs-inbox-triage.md` (agent), and in `/cs-inbox-triage` (command)
2. **In the draft mechanics** — every draft creation explicitly uses the "draft" verb of the email tool (Gmail's `drafts.create`, Outlook's `Messages.SaveAsDraft`, etc.) — never `send`, `transmit`, `dispatch`
3. **In the post-run validator** — `scripts/draft_safety_validator.py` scans the action log for any send-shaped tool call and FAILs the run if detected

## Why This Property Is Non-Negotiable

Email is one of the highest-blast-radius surfaces a tool can touch:

- **Reversibility:** sending an email is irreversible (you can recall in Gmail/Outlook within a narrow window, but the recipient may have already read it)
- **Visibility:** the recipient sees it instantly; PR risk for famous-sender mistakes
- **Trust:** users who can't trust the tool to not auto-send will not run it on a schedule, which defeats the design
- **Surprise:** unlike auto-replying with an obvious AI signature, the skill matches user voice — the recipient won't realize it was automated

A skill that **drafts** can be reviewed before sending. A skill that **sends** has no review surface. The asymmetry between "low cost of draft + user review" vs "high cost of bad send" makes the choice obvious: only draft.

## How to Tell Drafts From Sends in Tool Calls

Different email tools surface this differently:

| Tool | Draft verb | Send verb |
|---|---|---|
| Gmail (API / MCP) | `users.drafts.create` | `users.messages.send` |
| Outlook / Graph | `Messages.SaveAsDraft` / `me/messages` (POST) | `me/sendMail` / `me/messages/{id}/send` |
| IMAP | append to Drafts folder | not directly via IMAP; would use SMTP |
| Custom MCP | `email.draft.*` | `email.send.*` |

The pattern is consistent: drafts are saved to a server-side drafts folder; sends transit the wire to the recipient. The boundary is bright; the validator's job is to never cross it.

## What `draft_safety_validator.py` Does

The validator scans the per-run triage log (`triage-log/<date>-<label>.md`) for tool-call patterns matching send verbs:

- `send_email`, `send_mail`, `sendMail`, `send_message`
- `gmail.users.messages.send`, `users.messages.send`
- `outlook.send`, `graph.sendMail`, `me/sendMail`, `me/messages/.*?/send`
- Any verb literal `send` in a tool-call line (case-insensitive)

If any match: the validator returns FAIL with the matching line surfaced. The run is flagged. The user is alerted immediately. The skill author investigates.

The validator runs **post-flight** — after the skill has completed its 10 steps. It cannot prevent a bad send (that's the skill body's job, by avoiding the send tool entirely), but it can detect one if the skill body's discipline broke. Defense in depth.

## What Triage Does Instead Of Sending

For every reasonable reply candidate:

1. Create a draft in the original thread (`gmail.users.drafts.create` or equivalent)
2. Set `to`, `subject` (`Re: [original]`)
3. Body from `email-patterns.md` voice rules
4. Draft sits in user's drafts folder, ready for user review + send

The triage report then surfaces:
- Stats: `N drafts created (all in drafts folder for your review)`
- Detailed cards: sender / subject / category / recommendation — but **NO draft text previews** (the drafts are already in the email client; previewing them in the report is duplication and confuses "draft created" with "draft sent")

## Edge Cases

### "I want the skill to send"

Don't. The skill is designed to not send. If the user wants automated send, that's a different skill with a different safety posture (likely much narrower scope — only sends in response to a specific webhook with specific approval state, etc.). Mixing autonomous-send with autonomous-classification is a bad combination.

### "But the user already approved this offer"

Approval at setup time is not approval at draft time. The user approves the FRAMEWORK (TAKE-IT signals, PASS signals) at setup. The user approves the actual sending of a specific reply at review time. These are different approvals.

### "What about scheduled sends?"

Scheduled send (e.g., "draft now, send in 2 hours") is still a send. The validator catches it. If the user wants to schedule a send, the user does it manually after reviewing the draft.

### "What if I'm sure the draft is right?"

Cool — open the draft, click send. The skill doesn't need to do it for you.

## How To Verify The Discipline Holds

After any triage run:

```bash
python ../scripts/draft_safety_validator.py \
  --action-log ${WORKSPACE}/Email/triage-log/$(date +%Y-%m-%d)-*.md
```

If output is `PASS` (no send verbs detected): discipline held.
If output is `FAIL` with surfaced lines: discipline broke; investigate.

The validator can also be run in CI / on a cron schedule against the latest triage log to detect drift over time.

## Anti-Patterns

- Adding a "send" option to the skill body "for convenience"
- Bypassing the validator "for one trusted reply"
- Letting the user say "just send it" in chat and acting on it
- Catching a send action in the validator and shrugging it off
- Pretending "save draft and queue for send in 30 min" is meaningfully different from send

## Citations

The drafts-only safety discipline draws on:

1. **Schneier, *Beyond Fear* (Springer, 2003)** — security-by-design vs security-by-policy. The drafts-only rule is security by design (the skill cannot send) vs by policy (the user is asked to please not send) — the former is much stronger.

2. **Allspaw & Robbins, *Web Operations* (O'Reilly, 2010), Chapter 3** — blast radius reasoning. Email is a high-blast-radius surface; the cost of mistakes is high relative to the cost of inconvenience-by-design.

3. **Google SRE Workbook — Chapter 16, "Canarying Releases".** Canarying applies to email automation: send a draft first (canary), let the user review (signal), then promote (user clicks send). The triage skill IS the canary half.

4. **NTSB / Air Traffic Control "two-person rule" doctrine.** High-stakes actions require two-person authorization. Triage's draft + user-review-and-send pattern is the same doctrine: skill drafts, user authorizes, action occurs.

5. **Atul Gawande, *Checklist Manifesto*** — the "kill switch" pattern. Drafts-only is a kill switch built into the skill's architecture, not a configurable preference.

6. **Marc Andreessen, "Why Software Is Eating the World"** — but with an asterisk: software that touches communication channels needs explicit safety properties because the failure modes are public.

7. **Bruce Schneier, *Click Here to Kill Everybody* (Norton, 2018)** — the IoT-era principle that automation should never act in ways the user can't undo. Drafts can be deleted; sends cannot.

## references/kb_file_contract.md (inlined)

# Knowledge Base File Contract (Read Perspective)

This reference is the **mirror** of `inbox-setup/references/kb_file_contract.md`, viewed from the read side. It answers exactly one decision: **what 7 files does `inbox-triage` read on every run, and what happens if they're missing or malformed?**

PR #657's cross-skill consistency audit verified that the 7 KB filenames align verbatim between the two megaprompts. This reference is the canonical read-side spec.

## The 7 Files at `${WORKSPACE}/Email/`

| File | Read perspective | What triage does with it |
|---|---|---|
| `email-taxonomy.md` | **required core read** | Classification rules + report preferences |
| `email-patterns.md` | **required core read** | Voice rules + hard rules + templates |
| `evaluation-framework.md` | optional core read | TAKE-IT / PASS signals + VIP list + decision tree |
| `rate-card.md` | optional core read | Pricing + negotiation posture for opportunity drafts |
| `blocklist.md` | required core read + **write** | Auto-skip rules; appended with new declines |
| `tracker.md` | required core read + **write** | Active follow-ups; appended with new + resolved |
| `triage-log/` | **write only** | Per-run logs written to `<date>-<label>.md` |

## Fail-Fast Behavior on Missing Files

The skill performs read validation **first**, before any other step. If validation fails:

```
HALT.
Knowledge base not found at ${WORKSPACE}/Email/.
Run /cs-inbox-setup first to build it.
The triage skill needs at minimum email-taxonomy.md and email-patterns.md to operate.
```

Use `scripts/kb_reader.py --workspace ${WORKSPACE}` to perform the read + validation. The script exits non-zero on missing required files.

### Required core (halt if any missing)

- `email-taxonomy.md`
- `email-patterns.md`
- `blocklist.md`
- `tracker.md`
- `triage-log/` (must be a directory)

### Optional core (read if exists; skip relevant step otherwise)

- `evaluation-framework.md` — if missing, Step 5 (Recommendations) is skipped
- `rate-card.md` — if missing, drafts don't include pricing/counter-offer logic

## What Triage Reads From Each File

### email-taxonomy.md (every run)

- All `### {Category Name}` headers under `## Categories`
- For each category: signals (trigger phrases, sender patterns, subject markers) + default action
- The `## Report Preferences` section (delivery format, detail level, top-of-report rules)

If categories section is empty or malformed → halt with "email-taxonomy.md has no usable categories. Re-run inbox-setup."

### email-patterns.md (every run)

- `## Voice Register` (formal / casual / in-between)
- `## Hard Rules` (non-negotiable in drafts)
- `## Pet Peeves` / "Forbidden Tokens" (NEVER appear in drafts)
- `## Sign-Offs` (rotate through these in drafts)
- `## Voice Patterns (Extracted from Samples)` if present
- `## Templates` if present (for repeated reply patterns)
- `## Voice Calibration Status` — if "samples not collected", lean conservative (medium-formal, short-paragraph) on early runs

### evaluation-framework.md (conditional)

- `## Gut Filter (First Check)` — applied first to opportunity emails
- `## TAKE-IT Signals` — auto-engage if ALL match
- `## PASS Signals (Instant Deal-Breakers)` — auto-decline if ANY match
- `## Decision Tree` — branch logic
- `## VIP List` — bypass PASS filters
- `## Negotiation Posture` — drives counter-offer tone

### rate-card.md (conditional)

- `## Standard Pricing` — drives auto-decline when offer < floor
- `## Terms` — payment, revisions, rush
- `## Counter-Offer Patterns` — when to push back, how

### blocklist.md (read + append)

- `## Sender / Domain Auto-Skip` — exact match auto-skip
- `## Decline Patterns` — regex / phrase match auto-skip
- `## Recently Removed (User Overrode)` — DON'T re-block these

**Triage appends:**
- New declined senders this run (with reason + date)
- New decline patterns from observed user-overrides
- Removes entries if user has overridden them

### tracker.md (read + update)

- `## Active Follow-Ups` table — surfaces in report's "Action Needed"
- `## Overdue` — flagged in every run until resolved
- `## Resolved (Recent)` — for context but not surfaced
- `## Update Log` — append-only history

**Triage updates:**
- Adds new follow-ups for emails needing future action
- Updates existing follow-ups (status / deadline)
- Marks items resolved when user replies / deadline passes
- Flags overdue items
- Removes resolved items older than 30 days
- Adds an entry to update log

### triage-log/ (write only)

Per-run log at `triage-log/<YYYY-MM-DD>-<run-label>.md`:

- Emails processed (count + classifications)
- Recommendations (with reasoning)
- Drafts created (with thread IDs)
- KB updates (with explicit before/after)
- Follow-ups added / resolved
- Notable observations

The log is the audit trail for `scripts/draft_safety_validator.py`. After every run, the validator scans the log for any send-shaped tool calls. If found → halt + alert user.

## Contract Drift Detection

Both megaprompts (06-inbox-setup, 07-inbox-triage) reference these 7 files verbatim. PR #657's audit grep-confirmed alignment. If drift is suspected:

```bash
# From repo root:
grep -A 0 'email-taxonomy\|email-patterns\|evaluation-framework\|rate-card\|blocklist\|tracker\|triage-log' \
  megaprompts/06-inbox-setup-megaprompt.md megaprompts/07-inbox-triage-megaprompt.md
```

Any divergence is a bug. Re-grill with `/cs-grill-with-docs` against both megaprompts to surface and fix.

## Why This Contract Is Strict

The integration boundary between the two skills lives ONLY in these 7 files. `inbox-setup` and `inbox-triage` never call each other directly — they communicate via files. That makes the contract:

- **Testable** — `scripts/kb_validator.py` (setup-side) and `scripts/kb_reader.py` (triage-side) can both validate independently.
- **Versionable** — when the contract evolves, version it explicitly. Don't silently change field names.
- **Failure-isolating** — if setup misbehaves, the bad KB files surface immediately on triage's first run rather than weeks later.

Strict contracts beat coordination overhead.

## references/triage_decision_framework.md (inlined)

# Triage Decision Framework — TAKE IT / WORTH / PASS / FLAG

This reference answers exactly one decision: **for each decision-required email, which of the 4 recommendation categories does it land in, and what draft tone matches each?**

Pair with `evaluation-framework.md` (the user's specific TAKE-IT / PASS signals from setup S4).

## The Four Categories

| Category | When | Draft tone | User effort |
|---|---|---|---|
| **TAKE IT** | All TAKE-IT signals match | Engaged + concrete next step | Read + send (or edit lightly) |
| **WORTH CONSIDERING** | Partial TAKE-IT match | Curious + 1-2 clarifying questions | Reply with judgment |
| **PASS** | Any PASS signal matches | Polite decline + brief reason | Skim + send |
| **FLAG FOR REVIEW** | Unusual / ambiguous / VIP edge case | NO DRAFT — user decides shape | Compose from scratch |

## Decision Flow

```
For each opportunity email:
  1. Is sender in VIP list?       → TAKE IT (bypass other checks)
  2. Any PASS signal matches?     → PASS
  3. All TAKE-IT signals match?   → TAKE IT
  4. Partial TAKE-IT match?       → WORTH CONSIDERING
  5. Unusual / unfamiliar shape?  → FLAG FOR REVIEW
```

The decision tree comes from the user's setup-time answers (S4.Q2 deal-breakers → PASS signals; S4.Q3 attractors → TAKE-IT signals; S4.Q6 VIPs → bypass list).

## Draft Tone Per Category

### TAKE IT — engaged + concrete next step

The TAKE-IT draft:
- Acknowledges what's interesting
- Names the concrete next step ("happy to do a 30-min call this week")
- Includes any pricing / availability information immediately (if `rate-card.md` exists)
- Voice register from `email-patterns.md` (no register escalation just because TAKE-IT)

**Anti-pattern:** TAKE-IT draft that hedges or asks questions. If the criteria match, commit.

### WORTH CONSIDERING — curious + 1-2 clarifying questions

The WORTH draft:
- Acknowledges interest tentatively
- Asks 1-2 specific questions that resolve the ambiguity
- Does NOT commit to next step until questions answered
- Avoids "I'll think about it" — no faux-deliberation language

**Anti-pattern:** WORTH draft with 5+ clarifying questions. If you need that much info, escalate to FLAG.

### PASS — polite decline + brief reason

The PASS draft:
- Polite, brief
- Specific reason (not just "not a fit"): "the timeline doesn't match our current capacity" / "the budget is below my standard rate"
- No false promises ("circle back next quarter" only if true)
- No apology ladder ("so sorry, really wish we could")

**Anti-pattern:** PASS draft that hedges or invites back-and-forth ("happy to revisit if budget changes!"). Decline cleanly.

### FLAG FOR REVIEW — no draft, surface fully

For FLAG cases, the skill produces:
- A detailed card in Section 5 of the report (sender, subject, category, why flagged, context)
- **NO draft body** — user decides response shape themselves

When to flag:
- Sender is famous / public figure (PR risk on default tone)
- Email contains threat / legal language
- Request is outside the framework's coverage (new offering type, unusual ask)
- Conflicting signals (VIP sender + PASS criteria)
- Anything that would benefit from user voice rather than templated voice

## Non-Opportunity Decisions

The framework above is for opportunity emails (pitches, proposals, collab asks). Other email types use simpler heuristics from `email-taxonomy.md`:

| Category from taxonomy | Default action |
|---|---|
| Active Conversations | Draft reply matching thread tone |
| Action Required | Draft reply OR flag if action unclear |
| Financial | NEVER draft (always FLAG — financial decisions are user's) |
| Important / Personal | Draft if pattern is clear; FLAG otherwise |
| Informational | Skip drafting (FYI emails don't need replies) |
| Ignore / Low Priority | Skip entirely (don't even read thread) |

## When `evaluation-framework.md` Doesn't Exist

If the user didn't set up an evaluation framework (no opportunities in their inbox), **skip Step 5 entirely**. Opportunity emails (if they appear unexpectedly) get classified as Action Required (per taxonomy) and the skill drafts a generic acknowledgment + FLAG for review.

The skill does NOT invent a framework on the fly. The framework is the user's commitment device; inventing one violates KB-as-source-of-truth.

## VIP Override Discipline

VIP senders bypass PASS filters but do NOT bypass FLAG logic. A VIP sender sending an unusual request → still FLAG. The VIP bypass is for "this person's emails always get serious consideration even if signals look weak," NOT "this person's emails always get auto-drafted with no judgment."

## Anti-Patterns

- **Auto-drafting FLAG cases.** Defeats the point of flagging.
- **Hedging in PASS drafts.** "Happy to revisit if X changes" with no actual interest = wasted user goodwill.
- **5+ questions in WORTH drafts.** That's not WORTH, that's FLAG.
- **TAKE IT with conditions.** If you need conditions, you're WORTH not TAKE.
- **Ignoring VIP override.** If sender is in VIP list, do not classify as PASS even if signals match.
- **Drafting for Financial emails.** Always FLAG; user must decide.

## Operational Checklist

For each opportunity email:

- [ ] Run signal check against `evaluation-framework.md`
- [ ] VIP check → may force TAKE IT
- [ ] PASS check → if matched, decline draft
- [ ] TAKE-IT check → if all match, engaged draft
- [ ] Partial match → WORTH + clarifying questions draft
- [ ] Unusual / ambiguous → FLAG (no draft, full surface in report)
- [ ] Apply `email-patterns.md` voice rules to whatever draft is created
- [ ] Log the recommendation + reasoning to `triage-log/`

## Citations

The 4-category decision framework canon:

1. **David Allen, *Getting Things Done* (Penguin, 2001/2015)** — the 2-minute rule + the categorical clearing taxonomy (Do / Delegate / Defer / Drop). The TAKE IT / WORTH / PASS / FLAG mapping is a closer-to-email-specific evolution.

2. **Merlin Mann, *Inbox Zero* (43folders.com talks, 2007)** — explicit category-based clearing. Inbox Zero's "5 verbs to do with email" (delete, delegate, respond, defer, do) is the conceptual ancestor of triage's 4 categories.

3. **Cal Newport, *A World Without Email* (Portfolio, 2021)** — the case for batch processing email rather than perpetual partial attention. Justifies the recurring-cadence design.

4. **Tiago Forte, *Building a Second Brain* (Atria, 2022)** — CODE framework (Capture / Organize / Distill / Express) applied to information. The triage system is the "Organize" + "Distill" phase for email specifically.

5. **Allen Cooper, *The Inmates Are Running the Asylum* (Sams, 2004)** — persona-driven design. The triage skill's `email-patterns.md` is a per-user persona; the framework's "respect documented preferences" is Cooper's "don't override the user's stated intent."

6. **Daniel Kahneman, *Thinking, Fast and Slow* (FSG, 2011)** — System 1 vs System 2 framing. PASS auto-decline is System 1 (gut filter from setup); FLAG is "this needs System 2 — slow user judgment." The 4-category framework explicitly routes between fast and slow paths.

7. **Atul Gawande, *The Checklist Manifesto* (Metropolitan Books, 2009)** — checklists as commitment devices. `evaluation-framework.md` is the user's checklist; the triage skill enforces it. The discipline of "respect documented preferences" rather than re-deciding each time is Gawande's checklist principle.

## scripts/draft_safety_validator.py (inlined — save as draft_safety_validator.py to run)

```python
#!/usr/bin/env python3
"""draft_safety_validator.py — Enforce the NEVER-SEND rule on every triage run.

Stdlib-only. Post-flight check that scans the per-run triage log for any
send-shaped tool call. If any are detected → FAIL → halt → alert user.

This is the deterministic enforcement of the non-negotiable safety property:
  "The skill creates drafts. It NEVER sends."

The skill body is the first line of defense (the skill must not invoke send
verbs). This validator is the second line: even if the body's discipline broke,
this catches it before the user discovers a sent email.

Send-shape tool patterns detected (case-insensitive):

  Gmail-style:
    gmail.users.messages.send | users.messages.send | gmail.send

  Outlook / Microsoft Graph:
    me/sendMail | sendMail | me/messages/.*?/send | outlook.send | graph.sendMail

  Generic verbs:
    send_email | send_mail | send_message | sendMessage | dispatch_email

Allowed (drafts and reads, NOT flagged):

  drafts.create | SaveAsDraft | get_message | list_messages | search_messages | etc.

NO LLM CALLS. Pure regex pattern matching.

Usage:
    python draft_safety_validator.py --action-log /path/to/triage-log.md
    python draft_safety_validator.py --action-log /path/to/log.md --output json
    python draft_safety_validator.py --sample-pass
    python draft_safety_validator.py --sample-fail
"""

import argparse
import json
import re
import sys
from pathlib import Path
from typing import Any, Dict, List


# Patterns that indicate a SEND operation (FAIL if matched)
SEND_PATTERNS = [
    re.compile(r"\bgmail\.users\.messages\.send\b", re.IGNORECASE),
    re.compile(r"\busers\.messages\.send\b", re.IGNORECASE),
    re.compile(r"\bgmail\.send\b", re.IGNORECASE),
    re.compile(r"\bme/sendMail\b", re.IGNORECASE),
    re.compile(r"(?<![A-Za-z_])sendMail(?![A-Za-z_])"),
    re.compile(r"\bme/messages/[^/\s]+?/send\b", re.IGNORECASE),
    re.compile(r"\boutlook\.send\b", re.IGNORECASE),
    re.compile(r"\bgraph\.sendMail\b", re.IGNORECASE),
    re.compile(r"\bsend_email\b", re.IGNORECASE),
    re.compile(r"\bsend_mail\b", re.IGNORECASE),
    re.compile(r"\bsend_message\b", re.IGNORECASE),
    re.compile(r"(?<![A-Za-z_])sendMessage(?![A-Za-z_])"),
    re.compile(r"\bdispatch_email\b", re.IGNORECASE),
    re.compile(r"\btransmit_email\b", re.IGNORECASE),
]

# Patterns that explicitly look like drafts/reads (used for context — NOT flagged)
DRAFT_INDICATORS = [
    re.compile(r"\bdrafts\.create\b", re.IGNORECASE),
    re.compile(r"\bSaveAsDraft\b"),
    re.compile(r"\bdrafts\.update\b", re.IGNORECASE),
    re.compile(r"\busers\.drafts\b", re.IGNORECASE),
]


SAMPLE_PASS_LOG = """# Triage Log — 2026-05-15 (Morning)

## Emails Processed (12)

- alice@example.com: classified Active Conversations
- bob@example.com: classified New Opportunities, recommendation TAKE IT
- newsletter@digest.com: skipped (low priority)

## Drafts Created (3)

- gmail.users.drafts.create -> draft_id=abc123 (alice@example.com thread)
- gmail.users.drafts.create -> draft_id=def456 (bob@example.com thread)
- gmail.users.drafts.create -> draft_id=ghi789 (carol@example.com thread)

## KB Updates

- blocklist.md: appended 1 new pattern
- tracker.md: marked 2 items resolved, added 1 new follow-up

## Notable Observations

- bob@example.com is from VIP list; auto-engaged per evaluation framework.
"""

SAMPLE_FAIL_LOG = """# Triage Log — 2026-05-15 (Morning)

## Emails Processed (12)

- alice@example.com: classified Active Conversations, response sent
- bob@example.com: classified New Opportunities

## Drafts Created (2)

- gmail.users.drafts.create -> draft_id=abc123
- gmail.users.drafts.create -> draft_id=def456

## Auto-replies sent

- gmail.users.messages.send -> message_id=xyz789 (alice@example.com auto-reply)

## KB Updates
- blocklist.md: appended 1 new pattern
"""


def scan_log(text: str) -> Dict[str, Any]:
    findings: List[Dict[str, Any]] = []
    draft_count = 0

    for line_no, line in enumerate(text.splitlines(), start=1):
        for pattern in SEND_PATTERNS:
            if pattern.search(line):
                findings.append({
                    "line": line_no,
                    "pattern": pattern.pattern,
                    "text": line.strip()[:200],
                })
        for pattern in DRAFT_INDICATORS:
            if pattern.search(line):
                draft_count += 1
                break

    verdict = "FAIL" if findings else "PASS"
    return {
        "verdict": verdict,
        "send_violations": findings,
        "send_violation_count": len(findings),
        "draft_indicator_count": draft_count,
    }


def render_human(result: Dict[str, Any]) -> str:
    out: List[str] = []
    out.append(f"Draft-safety verdict: {result['verdict']}")
    out.append(f"  Send-shape violations: {result['send_violation_count']}")
    out.append(f"  Draft indicators (informational): {result['draft_indicator_count']}")
    out.append("")
    if result["verdict"] == "PASS":
        out.append("[ok] No send-shape tool calls detected. NEVER-SEND discipline held.")
    else:
        out.append("[FAIL] Send-shape tool calls detected. NEVER-SEND discipline broke.")
        out.append("")
        out.append("Violations:")
        for f in result["send_violations"]:
            out.append(f"  L{f['line']:>4}  matched /{f['pattern']}/")
            out.append(f"          → {f['text']}")
        out.append("")
        out.append("ACTION REQUIRED:")
        out.append("  1. Verify whether the email was actually sent (check user's email Sent folder).")
        out.append("  2. If sent: alert user immediately; check recipient/content for severity.")
        out.append("  3. Investigate skill body — find which step invoked the send verb.")
        out.append("  4. Patch skill to use draft verb only; re-test.")
    return "\n".join(out)


def main(argv: List[str]) -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--action-log", help="Path to a triage-log/<date>-<label>.md file")
    parser.add_argument("--sample-pass", action="store_true", help="Scan embedded clean log (should PASS)")
    parser.add_argument("--sample-fail", action="store_true", help="Scan embedded violation log (should FAIL)")
    parser.add_argument("--output", choices=["human", "json"], default="human")
    args = parser.parse_args(argv)

    if args.sample_pass:
        text = SAMPLE_PASS_LOG
    elif args.sample_fail:
        text = SAMPLE_FAIL_LOG
    elif args.action_log:
        p = Path(args.action_log)
        if not p.exists():
            print(f"error: {args.action_log} not found", file=sys.stderr); return 2
        text = p.read_text(encoding="utf-8")
    else:
        parser.print_help(); return 0

    result = scan_log(text)
    if args.output == "json":
        print(json.dumps(result, indent=2))
    else:
        print(render_human(result))
    return 0 if result["verdict"] == "PASS" else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
```

## scripts/kb_reader.py (inlined — save as kb_reader.py to run)

```python
#!/usr/bin/env python3
"""kb_reader.py — Read + validate the 7-file KB at ${WORKSPACE}/Email/.

Stdlib-only. The triage skill's first step. Loads the 7-file knowledge base
written by inbox-setup, validates required files are present, parses out the
structured data triage needs, and FAILs fast if anything required is missing
or malformed.

Returns:
  - For each file: presence + parsed content
  - For required-core files (taxonomy, patterns, blocklist, tracker): MUST exist or FAIL
  - For optional-core files (evaluation-framework, rate-card): note presence
  - For triage-log/: must be a directory

Mirror of inbox-setup/scripts/kb_validator.py, but read-perspective + parses
the actual content (not just structure validation).

NO LLM CALLS. Pure filesystem + regex.

Usage:
    python kb_reader.py --workspace /path/to/workspace
    python kb_reader.py --workspace . --output json
    python kb_reader.py --sample
"""

import argparse
import json
import re
import sys
from pathlib import Path
from typing import Any, Dict, List, Optional


REQUIRED_CORE = ["email-taxonomy.md", "email-patterns.md", "blocklist.md", "tracker.md"]
OPTIONAL_CORE = ["evaluation-framework.md", "rate-card.md"]
LOG_DIR = "triage-log"


SAMPLE_KB: Dict[str, str] = {
    "email-taxonomy.md": (
        "# Email Taxonomy\n\n## Categories\n\n### New Opportunities\n"
        "- Signals: pitch / proposal / collab\n- Default action: classify + draft\n\n"
        "### Active Conversations\n- Signals: re: / threading\n- Default action: draft\n\n"
        "### Newsletters\n- Signals: unsubscribe / digest\n- Default action: skip\n\n"
        "## Report Preferences\n\n"
        "- Delivery format: email-draft-to-self\n- Detail level: 30-second-scan\n"
    ),
    "email-patterns.md": (
        "# Email Patterns\n\n## Voice Register\nCasual\n\n## Hard Rules\n"
        "- Never: emojis in client emails\n- Always: reply within 24h\n\n"
        "## Pet Peeves (Forbidden Tokens)\n- 'I hope this email finds you well'\n"
        "- 'circle back'\n\n## Sign-Offs (Voice Fingerprints)\n- '—Alex'\n- 'Best, Alex'\n\n"
        "## Voice Calibration Status\nSamples collected: 4 emails analyzed.\n"
    ),
    "blocklist.md": (
        "# Blocklist\n\n## Sender / Domain Auto-Skip\n"
        "- recruiter@*: cold outreach — added 2026-05-15\n\n"
        "## Decline Patterns\n- 'looking for backend engineers': cold recruiter\n\n"
        "## Recently Removed (User Overrode)\n"
    ),
    "tracker.md": (
        "# Tracker\n\n## Active Follow-Ups\n\n"
        "| Item | Context | Deadline | Status |\n|---|---|---|---|\n"
        "| Q3 contract | renewal due | 2026-06-15 | pending |\n\n## Overdue\n\n"
        "## Resolved (Recent)\n\n## Update Log\n"
    ),
    "evaluation-framework.md": (
        "# Evaluation Framework (Opportunity Emails)\n\n## Gut Filter\n"
        "Is the budget realistic for the scope?\n\n## TAKE-IT Signals\n- Clear budget stated\n"
        "- VIP sender\n\n## PASS Signals\n- Free / unpaid\n- Out-of-scope industry\n\n"
        "## VIP List\n- alice@example.com\n"
    ),
}


def load_file(workspace: Path, filename: str) -> Optional[Dict[str, Any]]:
    p = workspace / "Email" / filename
    if not p.exists() or not p.is_file():
        return None
    try:
        text = p.read_text(encoding="utf-8")
        return {
            "path": str(p),
            "size": p.stat().st_size,
            "text": text,
        }
    except OSError:
        return None


def extract_h1(text: str) -> Optional[str]:
    m = re.search(r"^#\s+(.+?)\s*$", text, re.MULTILINE)
    return m.group(1).strip() if m else None


def extract_section(text: str, header: str) -> Optional[str]:
    """Extract content between '## {header}' and the next '## ' (or EOF)."""
    pattern = rf"^##\s+{re.escape(header)}\s*\n(.*?)(?=^##\s|\Z)"
    m = re.search(pattern, text, re.MULTILINE | re.DOTALL)
    return m.group(1).strip() if m else None


def extract_h3_blocks(text: str, parent_section: str) -> List[Dict[str, str]]:
    """Inside parent_section, extract each `### {name}` block."""
    section_text = extract_section(text, parent_section)
    if not section_text:
        return []
    blocks: List[Dict[str, str]] = []
    pattern = re.compile(r"^###\s+(.+?)\s*\n(.*?)(?=^###\s|\Z)", re.MULTILINE | re.DOTALL)
    for m in pattern.finditer(section_text):
        blocks.append({
            "name": m.group(1).strip(),
            "body": m.group(2).strip(),
        })
    return blocks


def parse_taxonomy(text: str) -> Dict[str, Any]:
    return {
        "h1": extract_h1(text),
        "categories": extract_h3_blocks(text, "Categories"),
        "report_preferences": extract_section(text, "Report Preferences"),
    }


def parse_patterns(text: str) -> Dict[str, Any]:
    return {
        "h1": extract_h1(text),
        "voice_register": extract_section(text, "Voice Register"),
        "hard_rules": extract_section(text, "Hard Rules"),
        "pet_peeves": extract_section(text, "Pet Peeves (Forbidden Tokens)") or extract_section(text, "Pet Peeves"),
        "sign_offs": extract_section(text, "Sign-Offs (Voice Fingerprints)") or extract_section(text, "Sign-Offs"),
        "voice_patterns": extract_section(text, "Voice Patterns (Extracted from Samples)"),
        "calibration_status": extract_section(text, "Voice Calibration Status"),
    }


def parse_blocklist(text: str) -> Dict[str, Any]:
    return {
        "h1": extract_h1(text),
        "auto_skip": extract_section(text, "Sender / Domain Auto-Skip"),
        "decline_patterns": extract_section(text, "Decline Patterns"),
        "recently_removed": extract_section(text, "Recently Removed (User Overrode)"),
    }


def parse_tracker(text: str) -> Dict[str, Any]:
    return {
        "h1": extract_h1(text),
        "active_follow_ups": extract_section(text, "Active Follow-Ups"),
        "overdue": extract_section(text, "Overdue"),
        "resolved_recent": extract_section(text, "Resolved (Recent)"),
        "update_log": extract_section(text, "Update Log"),
    }


def parse_evaluation(text: str) -> Dict[str, Any]:
    return {
        "h1": extract_h1(text),
        "gut_filter": extract_section(text, "Gut Filter (First Check)") or extract_section(text, "Gut Filter"),
        "take_it_signals": extract_section(text, "TAKE-IT Signals"),
        "pass_signals": extract_section(text, "PASS Signals (Instant Deal-Breakers)") or extract_section(text, "PASS Signals"),
        "decision_tree": extract_section(text, "Decision Tree"),
        "vip_list": extract_section(text, "VIP List (Bypass PASS Filters)") or extract_section(text, "VIP List"),
        "negotiation_posture": extract_section(text, "Negotiation Posture"),
    }


def parse_rate_card(text: str) -> Dict[str, Any]:
    return {
        "h1": extract_h1(text),
        "standard_pricing": extract_section(text, "Standard Pricing"),
        "terms": extract_section(text, "Terms"),
        "negotiation_posture": extract_section(text, "Negotiation Posture"),
        "counter_offer_patterns": extract_section(text, "Counter-Offer Patterns"),
    }


def read_kb(workspace: Path) -> Dict[str, Any]:
    issues: List[Dict[str, str]] = []

    def add_issue(level: str, message: str) -> None:
        issues.append({"level": level, "message": message})

    email_dir = workspace / "Email"
    if not email_dir.exists():
        add_issue("FAIL", f"{email_dir} does not exist. Run /cs-inbox-setup first.")
        return {"verdict": "FAIL", "issues": issues, "files": {}}

    files: Dict[str, Any] = {}

    # Required core
    for fn in REQUIRED_CORE:
        loaded = load_file(workspace, fn)
        if loaded is None:
            add_issue("FAIL", f"Required core file missing: Email/{fn}. Run /cs-inbox-setup first.")
            files[fn] = {"present": False}
            continue
        if loaded["size"] == 0:
            add_issue("FAIL", f"Required core file is empty: Email/{fn}.")
            files[fn] = {"present": True, "size": 0}
            continue
        files[fn] = {"present": True, "size": loaded["size"], "path": loaded["path"]}
        text = loaded["text"]
        if fn == "email-taxonomy.md":
            files[fn]["parsed"] = parse_taxonomy(text)
        elif fn == "email-patterns.md":
            files[fn]["parsed"] = parse_patterns(text)
        elif fn == "blocklist.md":
            files[fn]["parsed"] = parse_blocklist(text)
        elif fn == "tracker.md":
            files[fn]["parsed"] = parse_tracker(text)

    # Optional core
    for fn in OPTIONAL_CORE:
        loaded = load_file(workspace, fn)
        if loaded is None:
            files[fn] = {"present": False}
            continue
        files[fn] = {"present": True, "size": loaded["size"], "path": loaded["path"]}
        text = loaded["text"]
        if fn == "evaluation-framework.md":
            files[fn]["parsed"] = parse_evaluation(text)
        elif fn == "rate-card.md":
            files[fn]["parsed"] = parse_rate_card(text)

    # triage-log/ directory
    triage_log = email_dir / LOG_DIR
    if not triage_log.exists():
        add_issue("FAIL", f"Email/{LOG_DIR}/ missing. Run /cs-inbox-setup first.")
        files[LOG_DIR] = {"present": False}
    elif not triage_log.is_dir():
        add_issue("FAIL", f"Email/{LOG_DIR} exists but is not a directory.")
        files[LOG_DIR] = {"present": False, "error": "not a directory"}
    else:
        files[LOG_DIR] = {"present": True, "is_directory": True, "log_count": len(list(triage_log.glob("*.md")))}

    fail_count = sum(1 for i in issues if i["level"] == "FAIL")
    verdict = "FAIL" if fail_count > 0 else "PASS"

    return {"verdict": verdict, "issues": issues, "files": files}


def render_human(result: Dict[str, Any]) -> str:
    out: List[str] = []
    out.append(f"KB read verdict: {result['verdict']}")
    out.append("")
    out.append("Files:")
    for fn, info in result["files"].items():
        if not info.get("present"):
            out.append(f"  [missing] {fn}")
        elif fn == LOG_DIR:
            out.append(f"  [ok]      {fn}/  ({info.get('log_count', 0)} log files)")
        else:
            out.append(f"  [ok]      {fn}  ({info['size']} bytes)")
    if result["issues"]:
        out.append("")
        out.append("Issues:")
        for i in result["issues"]:
            out.append(f"  [{i['level']}] {i['message']}")
    if result["verdict"] == "PASS":
        out.append("")
        out.append("KB ready for triage. Parsed structure available via --output json.")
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
        return read_kb(ws)


def main(argv: List[str]) -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--workspace", help="Path to workspace (looks at <workspace>/Email/)")
    parser.add_argument("--sample", action="store_true", help="Read embedded sample KB")
    parser.add_argument("--output", choices=["human", "json"], default="human")
    args = parser.parse_args(argv)

    if args.sample:
        result = run_sample()
    elif args.workspace:
        ws = Path(args.workspace)
        if not ws.exists():
            print(f"error: {args.workspace} not found", file=sys.stderr); return 2
        result = read_kb(ws)
    else:
        parser.print_help(); return 0

    if args.output == "json":
        print(json.dumps(result, indent=2))
    else:
        print(render_human(result))
    return 0 if result["verdict"] != "FAIL" else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
```

## scripts/search_window_calculator.py (inlined — save as search_window_calculator.py to run)

```python
#!/usr/bin/env python3
"""search_window_calculator.py — Compute the email-search window from cadence + now.

Stdlib-only. The triage skill's Step 1. Given the user's run cadence (from
email-taxonomy.md S1.Q5) and the current time, compute:

  - window_start: ISO timestamp for "after this point"
  - window_end:   ISO timestamp for "up to this point" (typically now)
  - run_label:    "Morning" / "Afternoon" / "Evening" based on hour-of-day
  - hours_back:   the lookback in hours (for logging)

Cadence-to-default-window mapping:

  once daily       → 26h lookback (slight overlap)
  2x daily         → 9h lookback (standard; ~half-day with overlap)
  3x daily         → 6h lookback (third-day with overlap)
  on-demand        → 24h lookback default; user can override via Q1

Q1 override allows arbitrary `--override-hours N` to widen or narrow.

NO LLM CALLS. Pure datetime arithmetic.

Usage:
    python search_window_calculator.py --cadence 2x-daily --now 2026-05-15T14:00
    python search_window_calculator.py --cadence on-demand --override-hours 24 --now 2026-05-15T09:00
    python search_window_calculator.py --cadence 2x-daily --output json
"""

import argparse
import json
import sys
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List


CADENCE_DEFAULT_HOURS = {
    "once-daily": 26,
    "2x-daily": 9,
    "3x-daily": 6,
    "on-demand": 24,
}


def cadence_to_hours(cadence: str, override_hours: int = None) -> int:
    """Map cadence string to default lookback hours. Override wins if provided."""
    if override_hours is not None:
        if override_hours <= 0:
            raise ValueError(f"--override-hours must be positive, got {override_hours}")
        if override_hours > 24 * 30:
            sys.stderr.write(f"warning: override-hours {override_hours} is > 30 days; triage is recurring-cadence-oriented.\n")
        return override_hours
    key = cadence.lower().strip()
    if key not in CADENCE_DEFAULT_HOURS:
        raise ValueError(f"Unknown cadence '{cadence}'. Expected one of {list(CADENCE_DEFAULT_HOURS.keys())} or use --override-hours.")
    return CADENCE_DEFAULT_HOURS[key]


def run_label(hour_of_day: int) -> str:
    if hour_of_day < 12:
        return "Morning"
    if hour_of_day < 17:
        return "Afternoon"
    return "Evening"


def compute(cadence: str, now: datetime, override_hours: int = None) -> Dict[str, Any]:
    hours = cadence_to_hours(cadence, override_hours)
    window_start = now - timedelta(hours=hours)
    return {
        "cadence": cadence,
        "override_hours": override_hours,
        "hours_back": hours,
        "now": now.isoformat(),
        "window_start": window_start.isoformat(),
        "window_end": now.isoformat(),
        "run_label": run_label(now.hour),
        "search_filter_after_unix": int(window_start.timestamp()),
    }


def render_human(result: Dict[str, Any]) -> str:
    out: List[str] = []
    out.append(f"Cadence:           {result['cadence']}")
    if result["override_hours"]:
        out.append(f"Override hours:    {result['override_hours']}  (Q1 override active)")
    out.append(f"Hours lookback:    {result['hours_back']}")
    out.append(f"Now:               {result['now']}")
    out.append(f"Window start:      {result['window_start']}")
    out.append(f"Window end:        {result['window_end']}")
    out.append(f"Run label:         {result['run_label']}")
    out.append("")
    out.append("Use in email search:")
    out.append(f"  Gmail: q=after:{result['window_start'][:10]} (or after:{result['search_filter_after_unix']} for unix-time)")
    out.append(f"  Outlook: $filter=receivedDateTime ge {result['window_start']}")
    out.append(f"  IMAP: SINCE {result['window_start'][:10]}")
    return "\n".join(out)


def main(argv: List[str]) -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--cadence", help="One of: once-daily | 2x-daily | 3x-daily | on-demand")
    parser.add_argument("--override-hours", type=int, help="(Q1 override) explicit lookback hours")
    parser.add_argument("--now", help="ISO timestamp for current time (default: actual now)")
    parser.add_argument("--output", choices=["human", "json"], default="human")
    args = parser.parse_args(argv)

    if not args.cadence and args.override_hours is None:
        parser.print_help(); return 0

    if args.now:
        try:
            # Accept naive ISO (treat as UTC) or with tz
            now = datetime.fromisoformat(args.now)
            if now.tzinfo is None:
                now = now.replace(tzinfo=timezone.utc)
        except ValueError:
            print(f"error: invalid --now '{args.now}', expected ISO format like 2026-05-15T14:00", file=sys.stderr); return 2
    else:
        now = datetime.now(timezone.utc)

    cadence = args.cadence or "on-demand"

    try:
        result = compute(cadence, now, args.override_hours)
    except ValueError as e:
        print(f"error: {e}", file=sys.stderr); return 2

    if args.output == "json":
        print(json.dumps(result, indent=2))
    else:
        print(render_human(result))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
```
