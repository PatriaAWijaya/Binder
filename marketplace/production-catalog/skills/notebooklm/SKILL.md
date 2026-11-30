---
name: notebooklm
description: "Use for anything in Google NotebookLM: querying notebooks, adding sources, generating Audio or Video Overviews, reports, flashcards or slides. Drives the browser; needs browser automation."
license: MIT
metadata:
  source_spec: "megaprompts/03-notebooklm-megaprompt.md"
  build_pattern: "Path B (direct conversion)"
  shape: "browser-automation (distinct from research-pack convention)"
  version: 1.0.0
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined further down as a section with the same name — read that section when the text says to read the file. Nothing was removed; only the file references were rewritten to point at the sections. To run a command that names an inlined file, save that section to the same relative path first.

Inlined files:
- `references/async_action_discipline.md`
- `references/browser_automation_canon.md`
- `references/studio_output_custom_prompts.md`
- `scripts/action_router.py`
- `scripts/async_action_classifier.py`
- `scripts/custom_prompt_template_generator.py`

Save the scripts together in one folder before running them.

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.

- None. Every file in the upstream skill directory other than SKILL.md is inlined above.


# NotebookLM — Browser Automation

> **Requires:** A browser automation environment (Claude Code CLI with computer-use, Claude Chrome Extension, or equivalent). **Skill will gracefully fail in non-automation contexts with a clear "not supported" message.**

> **Critical:** This skill is the only browser-automation skill in the v2 collection. It does NOT follow the research-pack Agent Integrity Rules convention. Different constraints apply (UI dynamics, async generation, login walls).

## Step 0: Browser Context Setup (Mandatory)

Before any other action, verify browser automation is available:

1. Check whether browser-control tools are loaded in the harness (screenshot, click, find-element, navigate)
2. If unavailable → **halt with clear message:** "This skill requires browser automation. Currently in {context}. Cannot proceed. Use Claude Code CLI with computer-use, Claude Chrome Extension, or equivalent."
3. If available → take initial screenshot, navigate to https://notebooklm.google.com
4. **Detect login wall via screenshot.** If login screen detected: halt with "Please log in to NotebookLM in the browser, then re-invoke this skill." **Never attempt to handle login automatically.**

## Phase 0: Grill-Me Intake (Action-Routing)

Up to 4 forcing questions, one at a time, dependency-ordered. Most invocations stop at Q3.

### Q1 (root) — Action

> **What do you want me to do? Pick one:**
>
> 1. **Read / extract** — ask a question of an existing notebook
> 2. **Add a source** — push content (URL, text, file, Google Doc, or synthesized content) into a notebook
> 3. **Generate a Studio output** — Audio/Video Overview, Mind Map, Report (Briefing Doc, Study Guide, FAQ, Timeline), Flashcards, Quiz, Infographic, or Slides — the exact set comes from the live Studio panel
> 4. **Create a new notebook** — initialize with title + initial sources
>
> *Why I'm asking:* Each action takes a different path through the UI and requires different parameters. Naming the action upfront prevents wasted screenshots and lets me ask only the follow-up questions that apply.

**Forcing choice.** If the user says "open NotebookLM" without specifying an action, **refuse to start** and re-ask Q1.

### Q2 (depends on Q1) — Notebook identity

> **Which notebook?** *(asked for actions 1, 2, 3 — not for "create new")*
>
> *Why I'm asking:* If you give me a name, I'll search the homepage; if you give me a URL, I'll navigate directly. Names that are ambiguous will get a disambiguation prompt with screenshots.

For action 4 (create new): replace with "What's the title for the new notebook?"

### Q3 (depends on Q1) — Action-specific parameter

**Action 1 (read/extract):**
> "What's the question to ask the notebook? Use natural phrasing — the notebook's chat handles it best."

**Action 2 (add source):**
> "What source type? Pick one:
> 1. URL / website / YouTube link
> 2. Copied text (paste here or point at content)
> 3. File upload (provide absolute path)
> 4. Google Doc (link)
> 5. Synthesized content (I'll pre-process and add as 'Copied text')
>
> *Why I'm asking:* Each source type goes through a different sub-flow in the Add Source dialog. Picking upfront saves a step."

**Action 3 (Studio output):**
> "Which Studio output? As of 2026-06 the Studio panel offers Audio Overview, Video Overview, Mind Map, Reports (Briefing Doc / Study Guide / FAQ / Timeline / custom), Flashcards, Quiz, Infographic, and Slides — I'll screenshot the live panel and confirm what your account actually shows before clicking. And: any custom-prompt direction? **Default prompts produce mediocre output — I always open the customization menu and write a detailed prompt.** Tell me the angle or audience.
>
> *Why I'm asking:* The output type sets the UI button to find. The custom prompt is mandatory for quality."

**Action 4 (create new):**
> "Initial sources? Provide URLs, file paths, or 'I'll add later'."

### Q4 (depends on Q1 = action 3) — Studio custom prompt detail

> **Tell me the angle, audience, and length for the Studio output. Examples:**
>
> - **Audio Overview:** "Two-host conversation for a non-technical executive, 8–10 min, focus on business implications not technical depth"
> - **Infographic:** "Decision-tree style, action-oriented, 6 panels max, monochrome navy"
> - **Study Guide:** "Undergrad-level, definitions + 3 practice questions per concept"
>
> *Why I'm asking:* This becomes the custom prompt. **Default Studio prompts produce mediocre output — specific direction produces sharp output.**

**Asked only for Studio output generation (Q1=3). Skip otherwise.**

**Stop condition:** After Q4 (or earlier with dependency skips), commit and start the action sequence.

See the `references/studio_output_custom_prompts.md` section below for the canon.

## Notebook Discovery

For actions 1-3 (require existing notebook):

1. Navigate to homepage → screenshot
2. If user provided **URL** → navigate directly
3. If user provided **name**:
   - Use semantic find() to locate notebook card by visible title text
   - If multiple matches → screenshot homepage, list options, ask user to specify
   - If no match → ask user to provide URL or confirm spelling

For action 4 (create new):
1. Locate "New notebook" button on homepage
2. Click → set title from Q2
3. Add initial sources per Q3

## Action 1: Read / Extract

1. Open the notebook (notebook discovery above)
2. Locate chat input (semantic find or screenshot coordinates)
3. Type the question (use the user's natural phrasing from Q3)
4. Submit (Enter or send button)
5. **Wait 3–5 seconds**
6. Screenshot the response area
7. Extract and present in **clean format** (not raw chat dump)

## Action 2: Add Sources

Sub-flows per source type:

| Type | UI flow |
|---|---|
| URL / Website / YouTube | Add Source → Link → paste URL |
| Copied Text | Add Source → Copied text → paste content |
| File Upload | Use file-upload tool with absolute path + input ref (never click native file picker) |
| Google Doc | Add Source → Google Docs → Drive picker |
| Synthesized content | Pre-process content elsewhere, then add as Copied text |

**After every add:** wait for ingestion spinner, screenshot to confirm success.

**Synthesized content pattern (powerful):** instead of asking NotebookLM to ingest a raw URL with potentially noisy content, pre-process the content (extract main article, strip nav/ads/comments), then add as "Copied text". Produces dramatically better summarization.

## Action 3: Studio Outputs

**Discover, don't assume.** NotebookLM's Studio inventory changes between rollouts and account tiers. As of the last verification (2026-06) the panel offers: **Audio Overview, Video Overview, Mind Map, Reports** (Briefing Doc, Study Guide, FAQ, Timeline, custom report formats), **Flashcards, Quiz, Infographic, Slides**. Treat this list as a hint, not ground truth — the screenshot of the live Studio panel is the authority. NotebookLM's UI evolves quickly; verify against the live product and update this section when it drifts (Studio inventory last verified 2026-06).

**Mandatory workflow:**

1. Locate Studio panel (right side; may need toggle) and **screenshot it — the tiles you see are the real output types for this account**
2. Find the specific output button for the requested type (if it isn't visible, check "Discover more"/overflow before declaring it unavailable)
3. **Open customization menu** (chevron/arrow next to button) — **NOT the main button**
4. **Write detailed custom prompt** (from Q4)
5. Confirm and submit
6. **Do NOT wait for completion** — confirm generation started, notify user, return

### Custom prompt examples (4 output types)

**Audio Overview:**
> "Two-host conversation between a researcher and an experienced practitioner. Audience: non-technical executive making a budget decision. Length: 8-10 minutes. Focus on business implications, not technical depth. Include one concrete example per major point. Acknowledge counter-arguments briefly."

**Infographic:**
> "Decision-tree style. Action-oriented (each panel ends with a decision or action). 6 panels max. Monochrome navy + amber highlight. Each panel has: title (4-6 words), 1-2 sentence body, decision/action line. No filler panels."

**Study Guide:**
> "Undergraduate-level (define every technical term). Structure: 6 concepts × 4 elements each (definition / why it matters / one worked example / 3 practice questions). Practice questions Bloom-higher-order (apply/analyze), not recall."

**Slides (slide deck):**
> "12 slides max. 1-2 sentences per slide body. Presenter notes per slide with: one concrete example + one likely audience objection + how to address it. No bullet points in slide bodies — prose only. End with one-slide call-to-action."

See the `references/studio_output_custom_prompts.md` section below for more.

## Action 4: Create New Notebook

1. Navigate to homepage
2. Click "New notebook"
3. Set title from Q2
4. Add initial sources from Q3 (use Action 2 sub-flows per source type)
5. **Wait for auto-summary generation** (this one IS synchronous — usually completes in <30 sec)
6. Screenshot final state

## Critical Async Behavior

> **Async output rule:** For Studio generations (especially **Audio Overview** — 5-10 min), DO NOT wait for completion. The user's session will time out.
>
> Workflow: Click Generate → confirm generation has started via screenshot → tell the user "Generation in progress — NotebookLM will notify you when ready" → **end the task.**

This is the **fire-and-notify** pattern. Different from add-source and auto-summary (which are fast enough to wait).

Use the `scripts/async_action_classifier.py` section below to determine wait-or-notify per action:

| Action | Wait? |
|---|---|
| Add Source (URL/text/file) | Yes — wait for ingestion spinner (~5-30s) |
| Read/Extract (chat) | Yes — wait 3-5s for response |
| Studio: Audio Overview | **No** — fire and notify (5-10 min) |
| Studio: Video Overview | **No** — fire and notify (5-15 min) |
| Studio: Infographic / Slides / Mind Map | **No** — fire and notify (2-5 min) |
| Studio: Study Guide / Briefing Doc / FAQ / Flashcards / Quiz | Yes — wait ~30-60s |
| Create New Notebook | Yes — wait for auto-summary (<30s) |

```bash
# Verdict + paste-ready notify message for any action
python3 the `scripts/async_action_classifier.py` section below --action "video overview"
# -> Verdict: FIRE_AND_NOTIFY, estimated 5-15 minutes, with the exact
#    "NOT waiting in this session" message to relay to the user
```

See the `references/async_action_discipline.md` section below for the canon.

## Screenshot-First Discipline

NotebookLM is a **dynamic SPA** where UI varies by:
- Account tier (free vs Plus vs Enterprise)
- Feature rollout (some Studio types not yet available to all users)
- Recent UI changes (Google iterates the product frequently)

**Every UI action must be preceded by a screenshot.** Reasons:

1. Verify the UI matches expectations before acting
2. Catch login walls early
3. Detect unexpected layout changes
4. Audit trail for debugging

Use `screenshot()` (or equivalent in your browser-automation tool) before every meaningful UI interaction.

See the `references/browser_automation_canon.md` section below for the discipline.

## find()-Before-Click

Use **semantic element finders** before pixel coordinates wherever possible:

- ✅ `find(text="Audio Overview")` → returns element regardless of position
- ❌ `click(x=420, y=380)` → breaks when UI rearranges

Semantic finders survive minor UI changes. Pixel coordinates do not.

Only fall back to coordinates when:
- Semantic find() returns nothing
- Element has no stable text/aria-label/data-attribute
- Visual position is the only reliable signal

## Saving Outputs to Workspace

For Read/Extract actions producing useful information:

1. Extract chat response cleanly (strip UI chrome)
2. Format readably (paragraphs, lists, code blocks as appropriate)
3. If user requested → save to file (`${WORKSPACE}/notebooklm/<notebook-slug>-<action>-<date>.md`)
4. Otherwise → return in chat as final summary

For Studio outputs:
1. NotebookLM hosts the output (Audio Overview is in-app, Infographic downloadable, etc.)
2. Report the location (URL or in-app navigation path) to user
3. Don't try to download/save Studio outputs to local workspace — that's NotebookLM's job

## Reporting Back Format

After completing any action:

1. Take final screenshot if visually relevant
2. Give **clean summary** (not raw chat dump):
   - Notebook used (name)
   - Action taken (specific)
   - Result (1-2 sentences)
   - For generated outputs: what was created + where it is + when ready
3. For fire-and-notify actions: explicit "NotebookLM will notify you when ready"

## Error Handling

| Failure | Behavior |
|---|---|
| Browser automation unavailable | Fail fast with "this skill requires browser automation" message (Step 0 halt) |
| Login wall detected | Stop. Tell user to log in. Don't attempt auto-login. |
| Multiple notebooks match name | Screenshot homepage, list options, ask user to specify |
| Source ingestion spinner stuck > 60s | Note timeout, ask user if they want to retry |
| Studio button not found in panel | Scroll down or look for "Discover more"; if still missing, note feature may not be enabled for this account |
| Chat response doesn't appear in 10s | Screenshot, check for error state, retry once |
| Page layout changed unexpectedly | Screenshot, describe what's visible, ask user for guidance |

## Tooling

| Script | Role |
|---|---|
| the `scripts/action_router.py` section below | Q1-Q4 answers → action plan + UI flow + required parameters |
| the `scripts/custom_prompt_template_generator.py` section below | Studio output type + audience + length → starter custom prompt |
| the `scripts/async_action_classifier.py` section below | Action name → wait-or-notify pattern (fire-and-notify for slow generations) |

## References

- the `references/browser_automation_canon.md` section below — screenshot-first + find-before-click + tool-agnostic patterns (7+ sources)
- the `references/studio_output_custom_prompts.md` section below — why defaults are mediocre + per-output-type templates (7+ sources)
- the `references/async_action_discipline.md` section below — fire-and-notify pattern for slow UI ops (7+ sources)

## Anti-Patterns To Reject

- Tool-specific tool names without abstraction (e.g., hardcoding "Claude Chrome Extension")
- Synchronous waiting on Studio generations (especially Audio Overview)
- Skipping screenshots between actions
- Using pixel coordinates when semantic find() is available
- Attempting to handle login flows automatically
- Generating Studio outputs without opening customization menu
- Using default Studio prompts (always write custom)

---

**Version:** 1.0.0
**Source spec:** `megaprompts/03-notebooklm-megaprompt.md` (maintainer-local draft spec — gitignored, not present in the public repository)
**Build pattern:** Path B (direct conversion). Browser-automation shape — distinct from research-pack convention.

## references/async_action_discipline.md (inlined)

# Async Action Discipline — Fire-and-Notify for Slow UI Operations

This reference answers exactly one decision: **for each NotebookLM action, does the skill wait synchronously OR fire and notify the user?**

## The Core Trade-Off

Browser-automation sessions have practical time limits:

- **Claude Code CLI sessions:** typically time out after ~10 minutes of inactivity
- **Chrome Extension sessions:** depend on the user keeping the tab open
- **API contexts:** strict timeout (60s-5min depending on tier)

NotebookLM's Studio operations vary in completion time:

- **Audio Overview:** 5-10 minutes (model generation + audio synthesis)
- **Infographic / Slides / Mind Map:** 2-5 minutes (complex visual generation)
- **Study Guide / Briefing Doc / FAQ:** 30-60 seconds (text generation)
- **Add Source ingestion:** 5-30 seconds (parsing + indexing)
- **Auto-summary on new notebook:** 10-30 seconds

The mis-match between session timeout and operation time means **synchronous waiting on slow ops is a failure mode**. The skill must fire-and-notify for slow operations instead.

## The Fire-and-Notify Pattern

When triggering a slow operation:

1. Locate the trigger button (via find())
2. Click it
3. **Verify generation started** via screenshot (look for spinner / "Generating" indicator)
4. **Tell the user**: "Generation in progress — NotebookLM will notify you when ready. NotebookLM sends in-app and email notifications when complete."
5. **End the task** — return control to the user

Key: **don't loop waiting for completion**. The browser-automation session will time out before NotebookLM finishes.

The user already knows how NotebookLM works — they'll see the notification when the Audio Overview is ready. The skill's job is to confirm the generation **started**, not to babysit it to completion.

## Per-Action Timing Catalog

| Action | Type | Timing | Wait or Notify? |
|---|---|---|---|
| Chat send (Read/Extract) | Q&A | 3-10s | **Wait** (short) |
| Add Source: URL | Ingestion | 5-15s | **Wait** |
| Add Source: Text | Ingestion | 5-15s | **Wait** |
| Add Source: File upload | Ingestion | 10-30s | **Wait** (with 60s timeout) |
| Add Source: Google Doc | Ingestion | 10-30s | **Wait** (with 60s timeout) |
| Create New Notebook | Init + summary | 15-30s | **Wait** |
| Studio: Study Guide | Generation | 30-60s | **Wait** (with 90s timeout) |
| Studio: Briefing Doc | Generation | 30-60s | **Wait** (with 90s timeout) |
| Studio: FAQ | Generation | 30-60s | **Wait** (with 90s timeout) |
| Studio: Flashcards / Quiz | Generation | 30-60s | **Wait** |
| Studio: Video Overview | Generation | 5-15 min | **Fire-and-notify** |
| Studio: Timeline | Generation | 30-60s | **Wait** (with 90s timeout) |
| **Studio: Audio Overview** | Audio gen | **5-10 min** | **NOTIFY** (fire-and-notify) |
| **Studio: Infographic** | Visual gen | **2-5 min** | **NOTIFY** |
| **Studio: Slides** | Visual gen | **2-5 min** | **NOTIFY** |
| **Studio: Mind Map** | Visual gen | **2-5 min** | **NOTIFY** |

The dividing line: **>2 minutes → fire-and-notify**. Anything shorter, wait synchronously with appropriate timeout.

## Wait-Discipline Details

For "wait" actions, the discipline:

1. After clicking the trigger, **start a wait loop** with timeout
2. Poll for completion signal:
   - Spinner disappearing
   - "Done" / "Ready" indicator
   - Result content appearing
3. Take screenshot at intervals (every 10-15s) for audit
4. If timeout exceeded → screenshot, note timeout, ask user how to proceed

Example for chat (Read/Extract):

```
1. Submit question
2. Take screenshot at T+3s
3. If response present → extract, return
4. If still generating → take screenshot at T+8s
5. If response present → extract, return
6. If still not present → take screenshot at T+15s, note delay
7. If T+30s and still no response → note error, retry once
8. If second attempt fails → report failure with screenshot
```

## Notify-Discipline Details

For "notify" (fire-and-notify) actions:

1. Click Generate (in the customization menu, after custom prompt is set)
2. Take screenshot **within 5s** to verify generation started
3. Confirm via visible signal:
   - Spinner appearing
   - Status text changing to "Generating..."
   - Generate button disabled or replaced with "Cancel"
4. **Tell the user**:
   > "Generation triggered for {output_type}. NotebookLM takes ~{N} minutes for this. NOT waiting in this session — NotebookLM will notify you in-app and via email when ready. Returning control to you."
5. **End the task**. Don't loop.

## What Goes Wrong With Synchronous Waiting

### Failure 1: Session timeout

Skill clicks "Generate Audio Overview" at T+0. Browser-automation session times out at T+10min. Skill never confirms generation completed. User gets confused error message.

### Failure 2: Wasted compute

Skill loops `screenshot()` every 5s waiting for completion. 10 minutes × 12 screenshots/min = 120 wasted screenshots. Compute cost adds up.

### Failure 3: Hides errors

While waiting, if NotebookLM shows a transient error and recovers, the skill's wait loop might not catch it. Better: confirm started, hand off to NotebookLM's own error handling.

### Failure 4: Blocks user

User wanted to do something else while Audio Overview generated. Synchronous wait blocks the session.

## What Goes Wrong With Premature Notify

The opposite failure: applying fire-and-notify to a fast action.

### Anti-example: Read/Extract chat send

If the skill clicks send + immediately notifies "Response is being generated", the user has to come back later to retrieve it. But chat responses complete in 3-10s. Waiting is correct.

### Anti-example: Add Source URL

URL ingestion is 5-15s. The skill should wait for the ingestion spinner to clear, then confirm success. Premature notify means user doesn't know if the source was added successfully.

The 2-minute dividing line is empirically the right boundary. Below it, wait. Above it, notify.

## Tooling

`scripts/async_action_classifier.py` returns the wait-or-notify verdict per action:

```bash
python async_action_classifier.py --action audio_overview
# Returns: FIRE_AND_NOTIFY (estimated 5-10 min)

python async_action_classifier.py --action add_source_url
# Returns: WAIT (estimated 5-15s, timeout 60s)
```

Use this before triggering any Studio or Add-Source action so the skill applies the right pattern.

## Edge Cases

### Generation visibly fails immediately

If the Generate click results in an error toast within 5s → catch it, report, don't notify "in progress."

### Generation queued behind another generation

NotebookLM serializes Studio generations per notebook. If user requests Audio Overview while previous one is generating → either:
- Wait for previous to clear (only if previous is ~30s from completion based on visible progress)
- Notify: "Previous generation in progress; new one will queue"

### User cancels mid-generation

If user types "stop" while skill is in wait loop → stop polling, screenshot final state, report what was triggered.

## Anti-Patterns

### Synchronous wait on Audio Overview

The classic failure. 5-10 min wait exceeds session timeout.

### Fire-and-notify on chat send

Premature notify on fast action. User can't tell if it worked.

### No completion signal verification

Just clicking Generate and notifying without confirming generation started. If the click missed (semantic find on wrong element), the user thinks generation started when it didn't.

### Loop screenshot every 1s during wait

Wastes compute. 10-15s intervals are fine for waits.

### Ignore visible error toasts

If error appears, react. Don't proceed with "in progress" message if generation clearly didn't start.

## Operational Checklist (Per Action)

- [ ] Classify action via `async_action_classifier.py` (wait vs notify)
- [ ] If wait: set appropriate timeout (longer for file upload than chat)
- [ ] If notify: verify generation started via screenshot within 5s
- [ ] Tell user explicitly when fire-and-notify ("NotebookLM will notify you when ready")
- [ ] End task after notify — don't loop
- [ ] On wait timeout: screenshot + ask user how to proceed
- [ ] On visible error: report immediately

## Citations (7 sources)

1. **Anthropic API documentation — session timeout behavior.** Source for the 60s-5min API timeout ranges that motivate fire-and-notify for slow ops. https://docs.anthropic.com/

2. **Google NotebookLM Studio documentation + community findings (2024-2026).** Source for the per-output-type timing estimates (Audio Overview 5-10 min, Infographic 2-5 min, etc.). Empirical from user reports.

3. **Erlang / OTP "let it crash" philosophy (Joe Armstrong).** Source for the broader async pattern: don't wait for slow operations synchronously. Hand off + let the supervising system handle completion notifications.

4. **AWS Step Functions documentation.** Source for the fire-and-notify pattern in distributed systems. Step Functions explicitly distinguishes "Wait" tasks from "Callback" (fire-and-notify) tasks based on duration.

5. **Twelve-Factor App — Factor IX (Disposability).** Source for the "fast startup, graceful shutdown" discipline. Skills should be disposable — return control quickly rather than holding sessions open.

6. **Node.js event loop documentation.** Source for the async-event-loop discipline. Synchronous blocking on slow ops harms throughput; async handoff preserves it.

7. **Playwright + Selenium wait-strategy documentation.** Source for the polling-with-timeout pattern for "wait" actions. Both frameworks document the discipline of bounded waits with explicit timeouts.

## references/browser_automation_canon.md (inlined)

# Browser Automation Canon — Screenshot-First + find()-Before-Click

This reference answers exactly one decision: **what discipline does the notebooklm skill follow when controlling NotebookLM's UI, and why?**

## The Core Frame

NotebookLM is a **dynamic single-page application** where the UI varies significantly by:

- Account tier (free / Plus / Enterprise)
- Feature rollout (Studio types not yet GA for all users)
- Time (Google iterates the product frequently — buttons move, labels change, layouts shift)
- A/B experiments (different users see different UIs)

Hard-coded coordinates break instantly when these change. Semantic discipline survives.

## The Two Disciplines

### 1. Screenshot-First

**Every meaningful UI action must be preceded by a screenshot.**

Reasons:

1. **Verify UI matches expectations** before acting (account-tier differences, A/B variants)
2. **Catch login walls early** before attempting actions on a not-logged-in page
3. **Detect unexpected layout changes** (Google ships UI changes weekly)
4. **Audit trail** for debugging when actions fail

The performance cost is negligible (screenshots are fast). The safety benefit is large.

### 2. find()-Before-Click

**Use semantic element finders before pixel coordinates.**

Pattern preference:

| Pattern | Survives | Use when |
|---|---|---|
| `find(text="Audio Overview")` | UI rearrangements | Element has stable visible text |
| `find(aria_label="Generate")` | A11y-labeled elements | Element has stable aria-label |
| `find(data_test="studio-btn")` | Internal test IDs | Element has stable data-* attribute (rare in NotebookLM) |
| `find(role="button", name="Send")` | Accessibility tree | Element role + accessible name stable |
| `click(x=420, y=380)` | Nothing | **Last resort only** — UI must visually align exactly |

### Why coordinates break

Google rolled out a UI redesign in Q2 2025 that moved the Studio panel from right-side to a collapsible drawer. Skills using pixel coordinates broke overnight. Skills using `find(text="Studio")` adapted automatically.

## The Tool-Agnostic Vocabulary

NotebookLM skill uses generic terms — NOT hardcoded to a specific tool:

| Skill says | Tool-specific implementation examples |
|---|---|
| "browser automation tool" | Claude computer-use, Claude Chrome Extension, Playwright, Puppeteer |
| "screenshot tool" | `screenshot()`, `page.screenshot()`, `browser.captureScreenshot()` |
| "find tool" | `find_element()`, `page.locator()`, `$$(selector)` |
| "click tool" | `click()`, `page.click()`, `element.click()` |
| "navigate tool" | `navigate()`, `page.goto()`, `browser.open()` |
| "file-upload tool" | Tool-specific file-upload mechanism (not native file picker) |

Why: the skill should work across browser-automation environments. Tool-specific code locks the skill to one harness.

## Critical Discipline: Never Click Native File Pickers

When uploading a file to NotebookLM:

❌ **Do NOT click the "Choose File" button** — this opens a native OS file picker that browser automation cannot control.

✅ **Use the file-upload tool** — your browser-automation environment provides a way to attach files programmatically. Example patterns:

- Playwright: `page.set_input_files(input_ref, file_path)`
- Computer-use: `upload_file(file_input_locator, absolute_path)`
- Puppeteer: `page.$eval(input_selector, (el, path) => el.files = ...)`

The file-upload tool bypasses the native picker entirely.

## Login Wall Discipline

NotebookLM requires Google authentication. Login walls can appear:

- Initial visit (not logged in)
- Session timeout (logged in but stale)
- Account switch (multiple Google accounts)
- 2FA challenge (security verification)

**Hard rule: never attempt to handle login automatically.**

Why:
- Credentials are sensitive
- 2FA requires human interaction
- Account state varies (logged in to wrong account, etc.)
- Browser-automation handling login creates security audit nightmares

Detection pattern:

```
1. Take screenshot
2. Check for login signals: "Sign in to Google", login URL, password field visible
3. If detected → halt with clear message: "Please log in to NotebookLM in your browser, then re-invoke this skill."
4. Do not type credentials, do not click login buttons
```

## Async Wait Discipline (See Also: async_action_discipline.md)

Different actions have different timing:

- **Fast (< 5s)**: chat send, basic clicks — wait synchronously
- **Medium (5-60s)**: source ingestion, auto-summary, Study Guide / Briefing Doc — wait with timeout
- **Slow (1-10 min)**: Audio Overview, Infographic, Slides — **fire-and-notify, don't wait**

Mis-applying the timing causes:
- Session timeout (user waits 10 min for Audio Overview to complete)
- False failure reports (skill thinks it failed because it timed out waiting)
- Wasted compute

## Screenshot Audit Pattern

For debugging + transparency, the skill should produce a screenshot trail per session:

```
~/notebooklm_sessions/<date>-<action>/
  001-step0-environment-check.png
  002-homepage-loaded.png
  003-notebook-found.png
  004-chat-input-located.png
  005-question-submitted.png
  006-response-received.png
```

Per-screenshot rationale:
- Step 0 baseline (proves environment was checked)
- Each UI interaction documented
- Final state captured

This is the audit-log equivalent for browser-automation skills.

## Anti-Patterns

### "Just click where it usually is"

Pixel coordinates. Breaks on any UI change. Most common failure mode.

### "Skip screenshots to save time"

The cost of skipping is unrecoverable: when something goes wrong, no audit trail exists. Always screenshot.

### "Try to handle login programmatically"

Security risk + brittle. Always halt and ask user to log in manually.

### "Wait for Audio Overview synchronously"

5-10 minute generations exceed session timeout. Fire-and-notify pattern.

### "Use the main Studio button"

Default Studio prompts produce mediocre output. Always open the customization menu (chevron next to main button) and write a custom prompt.

### "Hardcode 'Claude Chrome Extension'"

Tool-specific. Use "browser automation tool" or equivalent generic term.

### "Click 'Choose File' for uploads"

Opens native file picker, breaks automation. Use the file-upload tool.

## Operational Checklist (Per UI Action)

- [ ] Screenshot taken before action
- [ ] Semantic find() attempted before pixel coordinates
- [ ] Login wall check after navigation
- [ ] Tool-agnostic vocabulary in skill body
- [ ] File uploads use file-upload tool, not file picker
- [ ] Async timing classified correctly (wait vs fire-and-notify)
- [ ] Screenshot trail saved for audit

## Citations (7 sources)

1. **Anthropic Computer Use documentation (Claude 3.5 Sonnet + later).** Source for the screenshot-first + semantic-find discipline in Claude's official browser automation tool. The patterns in this reference are the production patterns Anthropic recommends.

2. **Playwright documentation — playwright.dev.** Source for the semantic locator patterns (`page.locator()`, role-based selectors, accessibility tree). Playwright's locator model is the modern standard.

3. **Selenium documentation + best practices guides.** Source for the historical context: Selenium pioneered semantic finders 15+ years before Playwright; the patterns are well-established.

4. **W3C Web Driver protocol.** Source for the standardized element-locator strategies (id, name, class, link text, partial link text, tag name, css, xpath). The protocol formalized what to find by.

5. **Microsoft Power Automate Desktop UI automation guidance.** Source for the "image-based selectors are last resort" guidance. Microsoft's enterprise RPA tooling formalized the same discipline.

6. **Google A11y / ARIA patterns — w3.org/WAI/ARIA/.** Source for the role + accessible-name selector strategy. ARIA labels are the most stable selector when present.

7. **Anthropic's "Tool Use" + browser automation cookbook (docs.anthropic.com).** Source for the tool-agnostic vocabulary discipline. Anthropic explicitly recommends generic "screenshot tool" / "click tool" language to keep skills portable across harnesses.

## references/studio_output_custom_prompts.md (inlined)

# Studio Output Custom Prompts — Why Defaults Are Mediocre

This reference answers exactly one decision: **why does the notebooklm skill always open the Studio customization menu and write a detailed custom prompt, and what does a good custom prompt look like per output type?**

## The Core Claim

NotebookLM's Studio generates multiple output types from your notebook's sources. As of the last verification (2026-06):

- Audio Overview (podcast-style)
- Video Overview (narrated visual explainer; customizable format and visual style)
- Mind Map
- Reports — Briefing Doc, Study Guide, FAQ, Timeline, and custom report formats
- Flashcards
- Quiz
- Infographic
- Slides (slide deck)

The UI evolves quickly — always discover the actual inventory from the live Studio panel screenshot rather than this list, and update this doc when it drifts.

**The default prompts produce mediocre output.** They are written to work across all possible source materials → they are generic by design. Generic prompts produce generic output.

The mediocre-output failure mode:
- **Audio Overview default:** generic two-host summary, 12-15 min, undifferentiated voice
- **Infographic default:** title-and-bullet panels, no decision logic, generic palette
- **Study Guide default:** definition list + bland questions, no audience calibration

**Sharp custom prompts produce dramatically better output.** The customization menu (chevron next to the main Studio button) opens a text field where you describe: angle / audience / length / style / specific structure.

## When to Use Custom Prompts

**Always.** This is non-negotiable in the notebooklm skill.

The mandatory workflow for Action 3 (Studio output):

1. Locate the specific output button (find by text — e.g., `find(text="Audio Overview")`)
2. **Open the customization menu** — the chevron/dropdown arrow next to the main button (NOT the main button itself)
3. **Write a detailed custom prompt** in the text field
4. Submit Generate

Skipping step 2-3 (clicking the main button directly) uses the default prompt. The skill refuses to do this.

## Custom Prompt Anatomy

A good custom prompt specifies:

| Element | Why |
|---|---|
| **Audience** | Drives jargon level + assumed background |
| **Angle** | What perspective / lens to apply (e.g., business vs technical) |
| **Length** | Prevents bloat or thinness |
| **Structure** | Specific layout (panels, slides, sections) |
| **Style** | Tone, voice, formality |
| **Examples / counter-examples** | Concrete anchors |

A weak prompt has 1-2 of these. A strong prompt has 4-5.

## Per-Output-Type Custom Prompt Templates

### Audio Overview

**Default fails because:** generic two-host conversational tone, undefined audience, often 12-15 min (too long), surface-level coverage.

**Good custom prompt:**

> "Two-host conversation between a researcher and an experienced practitioner. Audience: [non-technical executive | technical lead | undergraduate student | general public]. Length: 8-10 minutes. Focus on [business implications | technical mechanism | historical evolution | practical applications]. Include one concrete example per major point. Acknowledge counter-arguments briefly. End with one specific takeaway, not a generic summary."

**Pattern:**
- Two-host setup (specify roles, not just "two hosts")
- Audience explicit
- Length tight
- Focus angle picked
- Concrete-example requirement
- Counter-argument requirement
- Specific closing instruction

### Infographic

**Default fails because:** generic title-and-bullets, no decision logic, oversize panel count, neutral palette.

**Good custom prompt:**

> "Decision-tree style. Action-oriented (each panel ends with a decision or action the viewer takes). 6 panels max. Monochrome navy with amber highlight on the action line. Each panel has: title (4-6 words), 1-2 sentence body explaining the situation, decision/action line in amber. No filler panels. Last panel: 'next step' with specific URL/contact/resource."

**Pattern:**
- Style (decision-tree vs storytelling vs comparison vs process)
- Action-orientation
- Panel count cap (6 is the sweet spot; 8+ becomes unreadable)
- Color palette
- Per-panel structure
- Closing call-to-action

### Study Guide

**Default fails because:** definition list + bland recall questions, no audience calibration, no Bloom higher-order discipline.

**Good custom prompt:**

> "[Undergraduate | Graduate | Professional] level — define every technical term if undergrad, assume fluency if grad. Structure: [N] concepts, each with 4 elements: (1) one-paragraph definition, (2) why this matters in practice (concrete example), (3) one worked problem, (4) 3 practice questions Bloom-higher-order (apply / analyze / evaluate; NO recall questions). Discussion questions tied to a specific learning outcome listed at the start of each section."

**Pattern:**
- Audience explicit (drives jargon + question complexity)
- Concept count specific
- Per-concept structure rigid
- Bloom-level discipline
- Learning-outcome anchoring

### Slides (Slide Deck)

**Default fails because:** dense slides, bullet-heavy, no presenter notes, generic structure.

**Good custom prompt:**

> "12 slides max. 1-2 sentences per slide body — NO bullet points in slide bodies (prose only). Per slide: include presenter notes with (a) one concrete example, (b) one likely audience objection, (c) how to address it. Title slide + 10 content slides + closing call-to-action slide. Closing slide: specific next step (not 'thank you')."

**Pattern:**
- Slide count cap (12 max for executive audience)
- Body density rule (1-2 sentences, no bullets)
- Presenter notes mandatory + structured
- Title + content + close structure
- Closing call-to-action (not generic 'thank you')

### Briefing Doc

**Default fails because:** generic memo structure, no key-decisions section, undifferentiated length.

**Good custom prompt:**

> "Audience: [executive / board / investor / partner]. Length: [1 page / 2 pages / 5 pages]. Structure: (1) BLUF (bottom line up front, 2 sentences max), (2) Key findings (3-5 numbered), (3) Decisions needed from this audience (numbered, with options + recommendation), (4) Open questions (3 max), (5) Suggested next step (1 specific action). Tone: [neutral analytical / persuasive / cautionary]."

### Timeline

**Default fails because:** chronological dump with no significance annotation.

**Good custom prompt:**

> "Milestone-focused (not event-dump). [N] milestones max. Per milestone: date, milestone (one phrase), significance (one sentence — why this changed the field). Order: reverse-chronological [or chronological if historical narrative]. Group into 3-4 eras with era-level summary at each boundary. Exclude minor events that don't shift the trajectory."

### FAQ

**Default fails because:** generic Q&A pairs, no audience-calibrated answer depth.

**Good custom prompt:**

> "Audience: [internal team / customer / external stakeholder]. 8-12 questions. Each answer: 2-3 sentences max. Question phrasing: how the audience would actually ask it (not how the topic owner would write it). Group into 3 categories. Include 2-3 'difficult question' entries (objections / concerns) — handle them directly, not evasively."

### Mind Map

**Default fails because:** generic radial spread with no priority hierarchy.

**Good custom prompt:**

> "Central concept: [name]. 3-5 primary branches (the major dimensions). Each branch: 2-4 sub-branches. Max depth: 3 levels (central → branch → sub-branch). Use noun phrases for branches (not full sentences). Mark 2-3 sub-branches as 'critical' (the highest-leverage points). Skip details that don't connect back to a critical sub-branch."

### Table of Contents (legacy — folded into Reports in current UI)

**Default fails because:** literal section dump, no annotation.

**Good custom prompt:**

> "Structure: section number + section title + 1-sentence summary of what the section covers. Length: 8-15 sections. Group into 2-3 parts with part-level summary at each boundary. Mark 2-3 sections as 'start here' for newcomers."

## Anti-Patterns

### Click the main Studio button (default prompt)

The most common skill failure. Always open customization menu.

### Generic custom prompt

> "Make a good infographic about my notebook."

This is a default prompt with extra words. Specify audience / angle / length / structure / style.

### Over-detailed custom prompt

> "Use exactly the color #1A3A5C for headers, then #E8F0F8 for table headers, with Arial 12pt body, then..."

NotebookLM's Studio engine doesn't honor pixel-precise design specs. Stay at the level of "monochrome navy with amber highlight," not exact hex codes.

### Custom prompt for the wrong output type

> Asked for Audio Overview, wrote a custom prompt about visual design.

Match prompt content to output type. Audio prompt → audio direction; visual prompt → visual direction.

### Custom prompt that contradicts source material

> "Generate an infographic showing my notebook's positive findings about X" — when the notebook has mixed findings.

Studio outputs source-grounded content. Custom prompts shape **how** content is presented, not what content exists. Force-skew via custom prompt produces inaccurate output.

## Operational Checklist (Per Studio Output Generation)

- [ ] Q4 (custom prompt direction) collected from user
- [ ] Studio panel located via find() (not pixel coordinates)
- [ ] Specific output button located (not the panel header)
- [ ] **Customization menu opened** (chevron, NOT main button)
- [ ] Custom prompt written: audience + angle + length + structure + style
- [ ] Custom prompt run through `scripts/custom_prompt_template_generator.py` for starter if needed
- [ ] Generate button clicked
- [ ] Confirmation screenshot taken
- [ ] User notified: "Generation in progress — NotebookLM will notify you when ready" (for slow ops)

## Citations (7 sources)

1. **Google NotebookLM documentation + product blog posts (2024-2026).** Source for the Studio output catalog and the customization menu existence. Google has progressively added customization since Audio Overview launched.

2. **Anthropic's prompt engineering guide — docs.anthropic.com.** Source for the audience-angle-length-structure-style anatomy of effective prompts. The pattern transfers from Claude prompting to NotebookLM Studio prompting.

3. **Refactoring UI — Adam Wathan & Steve Schoger (2018).** Source for visual-output design discipline (panel-count caps, palette restraint, action-orientation). The Infographic and Slides templates apply this discipline.

4. **Carmine Gallo, *Talk Like TED* (2014).** Source for the slide-deck structure (12-max, 1-2 sentences per slide, presenter notes with examples + objections). Gallo's analysis of top TED talks formalizes the discipline.

5. **Patrick Lencioni, *The Five Dysfunctions of a Team* (2002).** Source for the BLUF (bottom line up front) discipline used in Briefing Doc template. Executive briefings front-load the decision.

6. **Bloom's revised taxonomy — Anderson & Krathwohl (2001).** Source for the Study Guide's Bloom-higher-order discipline (apply / analyze / evaluate / create). Connects to research-pack's discussion question canon.

7. **Edward Tufte, *Visual Display of Quantitative Information* (1983, 2001 2nd ed.).** Source for the data-ink ratio discipline applied to Infographic + Timeline templates. Tufte's "small multiples" and "milestone discipline" inform the per-panel and per-milestone structures.

## scripts/action_router.py (inlined — save as action_router.py to run)

```python
#!/usr/bin/env python3
"""action_router.py — Q1-Q4 answers → action plan + UI flow + required parameters.

Stdlib-only. Routes notebooklm intake answers to one of 4 action flows:

  1. read_extract — chat-based extraction
  2. add_source   — push content via Add Source dialog (5 sub-types)
  3. studio       — generate Studio output (9 types) with mandatory custom prompt
  4. create_new   — new notebook with title + initial sources

Returns the action plan: required parameters, UI flow steps, mandatory checks.

NO LLM CALLS. Pure rule-based routing.

Usage:
    python action_router.py --action read_extract --notebook "Q3 prep" --question "what are recent trends?"
    python action_router.py --action add_source --notebook "Q3 prep" --source-type url --source-value "https://..."
    python action_router.py --action studio --notebook "Q3 prep" --studio-type audio_overview --custom-prompt "..."
    python action_router.py --action create_new --title "New project" --initial-sources "url1,url2"
    python action_router.py --sample
"""

import argparse
import json
import sys
from typing import Any, Dict, List, Optional


VALID_ACTIONS = ["read_extract", "add_source", "studio", "create_new"]
VALID_SOURCE_TYPES = ["url", "text", "file", "google_doc", "synthesized"]
VALID_STUDIO_TYPES = [
    "audio_overview", "study_guide", "briefing_doc", "timeline", "faq",
    "table_of_contents", "infographic", "slides", "mind_map",
]


ACTION_FLOWS = {
    "read_extract": {
        "required_params": ["notebook", "question"],
        "ui_flow": [
            "Step 0: Browser environment check",
            "Navigate to homepage → screenshot",
            "Login wall check (halt if detected)",
            "Notebook discovery (find by name or navigate URL)",
            "Open notebook → screenshot",
            "Locate chat input via find()",
            "Type question (user's natural phrasing)",
            "Submit (Enter or send button)",
            "Wait 3-5s (synchronous; chat is fast)",
            "Screenshot response area",
            "Extract response in clean format (not raw chat dump)",
            "Report to user",
        ],
        "timing": "WAIT (3-10s)",
        "screenshots_required": 4,
    },
    "add_source": {
        "required_params": ["notebook", "source_type", "source_value"],
        "ui_flow_by_source_type": {
            "url": [
                "Open notebook → screenshot",
                "Click 'Add Source' → screenshot",
                "Click 'Link' option",
                "Paste URL",
                "Submit → wait for ingestion spinner",
                "Screenshot to confirm success",
            ],
            "text": [
                "Open notebook → screenshot",
                "Click 'Add Source' → screenshot",
                "Click 'Copied text' option",
                "Paste content",
                "Submit → wait for ingestion spinner",
                "Screenshot to confirm success",
            ],
            "file": [
                "Open notebook → screenshot",
                "Click 'Add Source' → screenshot",
                "Click 'Upload file' option",
                "Use file-upload tool with absolute path (NOT native file picker)",
                "Wait for upload + ingestion",
                "Screenshot to confirm success",
            ],
            "google_doc": [
                "Open notebook → screenshot",
                "Click 'Add Source' → screenshot",
                "Click 'Google Docs' option",
                "Use Drive picker",
                "Confirm doc selection",
                "Wait for ingestion",
                "Screenshot to confirm success",
            ],
            "synthesized": [
                "Pre-process content externally (extract main content, strip nav/ads)",
                "Open notebook → screenshot",
                "Click 'Add Source' → screenshot",
                "Click 'Copied text' option",
                "Paste synthesized content",
                "Submit → wait for ingestion",
                "Screenshot to confirm success",
            ],
        },
        "timing": "WAIT (5-30s with 60s timeout)",
        "screenshots_required": 3,
    },
    "studio": {
        "required_params": ["notebook", "studio_type", "custom_prompt"],
        "ui_flow": [
            "Step 0: Browser environment check",
            "Navigate to notebook → screenshot",
            "Locate Studio panel (right side; may need toggle) → screenshot",
            "Find specific output button via find(text=studio_type)",
            "**Open customization menu** (chevron NEXT to button; NOT main button)",
            "**Write detailed custom prompt** in customization field",
            "Submit Generate",
            "**Verify generation started** via screenshot within 5s",
            "**Fire-and-notify if slow** (Audio Overview, Infographic, Slides, Mind Map = 2-10 min)",
            "Tell user: 'Generation in progress — NotebookLM will notify you when ready'",
            "End task (don't wait for completion on slow ops)",
        ],
        "timing_by_studio_type": {
            "audio_overview": "FIRE_AND_NOTIFY (5-10 min)",
            "study_guide": "WAIT (30-60s, timeout 90s)",
            "briefing_doc": "WAIT (30-60s, timeout 90s)",
            "timeline": "WAIT (30-60s, timeout 90s)",
            "faq": "WAIT (30-60s, timeout 90s)",
            "table_of_contents": "WAIT (20-40s, timeout 60s)",
            "infographic": "FIRE_AND_NOTIFY (2-5 min)",
            "slides": "FIRE_AND_NOTIFY (2-5 min)",
            "mind_map": "FIRE_AND_NOTIFY (2-5 min)",
        },
        "screenshots_required": 5,
        "critical_rule": "ALWAYS open customization menu (chevron) — NEVER click main Studio button (uses default mediocre prompt)",
    },
    "create_new": {
        "required_params": ["title"],
        "optional_params": ["initial_sources"],
        "ui_flow": [
            "Step 0: Browser environment check",
            "Navigate to homepage → screenshot",
            "Click 'New notebook' button (find via text)",
            "Set title from --title argument",
            "If initial_sources provided: add each via Action 2 sub-flow (per source type)",
            "Wait for auto-summary generation (typically <30s)",
            "Screenshot final state",
            "Report new notebook URL to user",
        ],
        "timing": "WAIT (15-30s for init + auto-summary)",
        "screenshots_required": 3,
    },
}


def route(action: str, **params) -> Dict[str, Any]:
    if action not in VALID_ACTIONS:
        raise ValueError(f"Invalid action '{action}'. Pick from: {VALID_ACTIONS}")

    flow_template = ACTION_FLOWS[action].copy()
    flow_template["action"] = action
    flow_template["parameters"] = params

    # Validate required params
    required = flow_template.get("required_params", [])
    missing = [p for p in required if not params.get(p)]
    if missing:
        flow_template["validation_errors"] = [f"Missing required parameter: {p}" for p in missing]

    # Per-action customization
    if action == "add_source":
        source_type = params.get("source_type")
        if source_type and source_type not in VALID_SOURCE_TYPES:
            flow_template["validation_errors"] = flow_template.get("validation_errors", []) + [
                f"Invalid source_type '{source_type}'. Pick from: {VALID_SOURCE_TYPES}"
            ]
        elif source_type:
            flow_template["ui_flow"] = flow_template["ui_flow_by_source_type"][source_type]
            del flow_template["ui_flow_by_source_type"]

    if action == "studio":
        studio_type = params.get("studio_type")
        if studio_type and studio_type not in VALID_STUDIO_TYPES:
            flow_template["validation_errors"] = flow_template.get("validation_errors", []) + [
                f"Invalid studio_type '{studio_type}'. Pick from: {VALID_STUDIO_TYPES}"
            ]
        elif studio_type:
            flow_template["timing"] = flow_template["timing_by_studio_type"][studio_type]
        # Custom prompt is mandatory for studio
        if not params.get("custom_prompt") or len(params.get("custom_prompt", "")) < 30:
            flow_template["validation_errors"] = flow_template.get("validation_errors", []) + [
                "Studio output requires DETAILED custom_prompt (min 30 chars). Default prompts produce mediocre output."
            ]

    return flow_template


def render_human(result: Dict[str, Any]) -> str:
    out: List[str] = []
    out.append(f"Action: {result['action']}")
    out.append("")
    out.append("Parameters:")
    for k, v in result.get("parameters", {}).items():
        if v:
            display = v if len(str(v)) < 80 else str(v)[:77] + "..."
            out.append(f"  {k}: {display}")
    out.append("")

    if result.get("validation_errors"):
        out.append("⚠️  Validation errors:")
        for err in result["validation_errors"]:
            out.append(f"  - {err}")
        out.append("")

    out.append(f"Timing: {result.get('timing', 'N/A')}")
    out.append(f"Screenshots required: {result.get('screenshots_required', 'N/A')}")
    if result.get("critical_rule"):
        out.append(f"⚠️  Critical rule: {result['critical_rule']}")
    out.append("")
    out.append("UI flow:")
    flow = result.get("ui_flow", [])
    for i, step in enumerate(flow, 1):
        out.append(f"  {i}. {step}")
    return "\n".join(out)


def main(argv: List[str]) -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--action", choices=VALID_ACTIONS)
    parser.add_argument("--notebook")
    parser.add_argument("--question")
    parser.add_argument("--source-type", choices=VALID_SOURCE_TYPES)
    parser.add_argument("--source-value")
    parser.add_argument("--studio-type", choices=VALID_STUDIO_TYPES)
    parser.add_argument("--custom-prompt")
    parser.add_argument("--title")
    parser.add_argument("--initial-sources")
    parser.add_argument("--sample", action="store_true")
    parser.add_argument("--output", choices=["human", "json"], default="human")
    args = parser.parse_args(argv)

    if args.sample:
        result = route(
            "studio",
            notebook="Q3 launch prep",
            studio_type="audio_overview",
            custom_prompt="Two-host conversation for non-technical executive, 8-10 min, focus on business implications not technical depth",
        )
    elif args.action:
        params: Dict[str, Any] = {}
        if args.notebook: params["notebook"] = args.notebook
        if args.question: params["question"] = args.question
        if args.source_type: params["source_type"] = args.source_type
        if args.source_value: params["source_value"] = args.source_value
        if args.studio_type: params["studio_type"] = args.studio_type
        if args.custom_prompt: params["custom_prompt"] = args.custom_prompt
        if args.title: params["title"] = args.title
        if args.initial_sources: params["initial_sources"] = args.initial_sources
        try:
            result = route(args.action, **params)
        except ValueError as e:
            print(f"error: {e}", file=sys.stderr); return 2
    else:
        parser.print_help(); return 0

    if args.output == "json":
        print(json.dumps(result, indent=2))
    else:
        print(render_human(result))
    return 0 if not result.get("validation_errors") else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
```

## scripts/async_action_classifier.py (inlined — save as async_action_classifier.py to run)

```python
#!/usr/bin/env python3
"""async_action_classifier.py — Classify NotebookLM action as wait-or-notify.

Stdlib-only. Given an action name, returns whether the skill should wait
synchronously OR fire-and-notify the user. The 2-minute dividing line:

  - Under 2 minutes  → WAIT (with appropriate timeout)
  - Over 2 minutes   → FIRE_AND_NOTIFY (browser session would time out)

Returns: action timing classification + estimated duration + recommended
timeout + fire-and-notify message template (if applicable).

NO LLM CALLS. Pure lookup table.

Usage:
    python async_action_classifier.py --action audio_overview
    python async_action_classifier.py --action add_source_url
    python async_action_classifier.py --output json
    python async_action_classifier.py --sample
"""

import argparse
import json
import sys
from typing import Any, Dict, List


ACTION_TIMING = {
    # Read/Extract
    "chat_send": {
        "category": "read_extract",
        "verdict": "WAIT",
        "estimated_duration_seconds": (3, 10),
        "timeout_seconds": 30,
        "polling_interval_seconds": 3,
    },
    # Add Source sub-types
    "add_source_url": {
        "category": "add_source",
        "verdict": "WAIT",
        "estimated_duration_seconds": (5, 15),
        "timeout_seconds": 60,
        "polling_interval_seconds": 5,
    },
    "add_source_text": {
        "category": "add_source",
        "verdict": "WAIT",
        "estimated_duration_seconds": (5, 15),
        "timeout_seconds": 60,
        "polling_interval_seconds": 5,
    },
    "add_source_file": {
        "category": "add_source",
        "verdict": "WAIT",
        "estimated_duration_seconds": (10, 30),
        "timeout_seconds": 90,
        "polling_interval_seconds": 5,
    },
    "add_source_google_doc": {
        "category": "add_source",
        "verdict": "WAIT",
        "estimated_duration_seconds": (10, 30),
        "timeout_seconds": 90,
        "polling_interval_seconds": 5,
    },
    "add_source_synthesized": {
        "category": "add_source",
        "verdict": "WAIT",
        "estimated_duration_seconds": (5, 15),
        "timeout_seconds": 60,
        "polling_interval_seconds": 5,
    },
    # Create New
    "create_new_notebook": {
        "category": "create_new",
        "verdict": "WAIT",
        "estimated_duration_seconds": (15, 30),
        "timeout_seconds": 60,
        "polling_interval_seconds": 5,
    },
    # Studio outputs — fast
    "study_guide": {
        "category": "studio",
        "verdict": "WAIT",
        "estimated_duration_seconds": (30, 60),
        "timeout_seconds": 120,
        "polling_interval_seconds": 10,
    },
    "briefing_doc": {
        "category": "studio",
        "verdict": "WAIT",
        "estimated_duration_seconds": (30, 60),
        "timeout_seconds": 120,
        "polling_interval_seconds": 10,
    },
    "timeline": {
        "category": "studio",
        "verdict": "WAIT",
        "estimated_duration_seconds": (30, 60),
        "timeout_seconds": 120,
        "polling_interval_seconds": 10,
    },
    "faq": {
        "category": "studio",
        "verdict": "WAIT",
        "estimated_duration_seconds": (30, 60),
        "timeout_seconds": 120,
        "polling_interval_seconds": 10,
    },
    "table_of_contents": {
        "category": "studio",
        "verdict": "WAIT",
        "estimated_duration_seconds": (20, 40),
        "timeout_seconds": 90,
        "polling_interval_seconds": 5,
    },
    "flashcards": {
        "category": "studio",
        "verdict": "WAIT",
        "estimated_duration_seconds": (30, 60),
        "timeout_seconds": 120,
        "polling_interval_seconds": 10,
    },
    "quiz": {
        "category": "studio",
        "verdict": "WAIT",
        "estimated_duration_seconds": (30, 60),
        "timeout_seconds": 120,
        "polling_interval_seconds": 10,
    },
    # Studio outputs — slow (fire-and-notify)
    "video_overview": {
        "category": "studio",
        "verdict": "FIRE_AND_NOTIFY",
        "estimated_duration_seconds": (300, 900),
        "estimated_duration_human": "5-15 minutes",
        "notify_message": (
            "Video Overview generation triggered. Estimated 5-15 minutes. "
            "NotebookLM will notify you in-app and via email when ready. "
            "NOT waiting in this session — returning control to you now."
        ),
    },
    "audio_overview": {
        "category": "studio",
        "verdict": "FIRE_AND_NOTIFY",
        "estimated_duration_seconds": (300, 600),
        "estimated_duration_human": "5-10 minutes",
        "notify_message": (
            "Audio Overview generation triggered. Estimated 5-10 minutes. "
            "NotebookLM will notify you in-app and via email when ready. "
            "NOT waiting in this session — returning control to you now."
        ),
    },
    "infographic": {
        "category": "studio",
        "verdict": "FIRE_AND_NOTIFY",
        "estimated_duration_seconds": (120, 300),
        "estimated_duration_human": "2-5 minutes",
        "notify_message": (
            "Infographic generation triggered. Estimated 2-5 minutes. "
            "NotebookLM will notify you when ready. "
            "NOT waiting in this session — returning control."
        ),
    },
    "slides": {
        "category": "studio",
        "verdict": "FIRE_AND_NOTIFY",
        "estimated_duration_seconds": (120, 300),
        "estimated_duration_human": "2-5 minutes",
        "notify_message": (
            "Slides generation triggered. Estimated 2-5 minutes. "
            "NotebookLM will notify you when ready. "
            "NOT waiting in this session — returning control."
        ),
    },
    "mind_map": {
        "category": "studio",
        "verdict": "FIRE_AND_NOTIFY",
        "estimated_duration_seconds": (120, 300),
        "estimated_duration_human": "2-5 minutes",
        "notify_message": (
            "Mind Map generation triggered. Estimated 2-5 minutes. "
            "NotebookLM will notify you when ready. "
            "NOT waiting in this session — returning control."
        ),
    },
}


def classify(action: str) -> Dict[str, Any]:
    if action not in ACTION_TIMING:
        # Try fuzzy match for synonyms
        action_lower = action.lower().replace(" ", "_").replace("-", "_")
        for known_action in ACTION_TIMING:
            if action_lower in known_action or known_action in action_lower:
                return {"action": known_action, "matched_from": action, **ACTION_TIMING[known_action]}
        raise ValueError(f"Unknown action '{action}'. Known: {sorted(ACTION_TIMING.keys())}")
    return {"action": action, **ACTION_TIMING[action]}


def render_human(result: Dict[str, Any]) -> str:
    out: List[str] = []
    out.append(f"Action:    {result['action']}")
    if result.get('matched_from'):
        out.append(f"  (matched from: {result['matched_from']})")
    out.append(f"Category:  {result['category']}")
    out.append(f"Verdict:   {result['verdict']}")
    out.append("")
    dur = result['estimated_duration_seconds']
    if isinstance(dur, (list, tuple)) and len(dur) == 2:
        out.append(f"Estimated duration: {dur[0]}-{dur[1]} seconds")
    out.append(f"Human duration:     {result.get('estimated_duration_human', f'{dur}s')}")
    out.append("")
    if result['verdict'] == "WAIT":
        out.append(f"Timeout:           {result['timeout_seconds']}s")
        out.append(f"Polling interval:  {result['polling_interval_seconds']}s")
        out.append("")
        out.append("Wait discipline:")
        out.append("  1. Click trigger (after screenshot)")
        out.append("  2. Start wait loop with timeout")
        out.append(f"  3. Poll every {result['polling_interval_seconds']}s for completion signal")
        out.append("  4. Screenshot at each poll for audit")
        out.append("  5. On timeout: screenshot, note delay, ask user")
    else:  # FIRE_AND_NOTIFY
        out.append("Fire-and-notify message (paste into skill output):")
        out.append("")
        out.append(f"  {result['notify_message']}")
        out.append("")
        out.append("Discipline:")
        out.append("  1. Click trigger (in customization menu, not main button)")
        out.append("  2. Verify generation started via screenshot WITHIN 5 seconds")
        out.append("  3. Tell user the notify message above")
        out.append("  4. END TASK — do not loop waiting for completion")
    return "\n".join(out)


def main(argv: List[str]) -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--action", help="Action name (e.g., audio_overview, chat_send, add_source_url)")
    parser.add_argument("--sample", action="store_true")
    parser.add_argument("--output", choices=["human", "json"], default="human")
    args = parser.parse_args(argv)

    if args.sample:
        result = classify("audio_overview")
    elif args.action:
        try:
            result = classify(args.action)
        except ValueError as e:
            print(f"error: {e}", file=sys.stderr); return 2
    else:
        parser.print_help(); return 0

    if args.output == "json":
        print(json.dumps(result, indent=2))
    else:
        print(render_human(result))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
```

## scripts/custom_prompt_template_generator.py (inlined — save as custom_prompt_template_generator.py to run)

```python
#!/usr/bin/env python3
"""custom_prompt_template_generator.py — Studio output type + audience → custom prompt starter.

Stdlib-only. Generates a starter custom prompt for NotebookLM Studio outputs
based on output type + audience + length + angle. Default prompts produce
mediocre output; this generator produces a sharper starter the user can refine.

Output types: audio_overview, study_guide, briefing_doc, timeline, faq,
table_of_contents, infographic, slides, mind_map.

NO LLM CALLS. Template-based prompt construction.

Usage:
    python custom_prompt_template_generator.py --output-type audio_overview --audience executive --length 8min
    python custom_prompt_template_generator.py --output-type infographic --audience consumer --angle decision-tree
    python custom_prompt_template_generator.py --sample
"""

import argparse
import json
import sys
from typing import Any, Dict, List, Optional


VALID_OUTPUT_TYPES = [
    "audio_overview", "study_guide", "briefing_doc", "timeline", "faq",
    "table_of_contents", "infographic", "slides", "mind_map",
]

VALID_AUDIENCES = [
    "executive", "technical_lead", "undergraduate", "graduate",
    "consumer", "internal_team", "investor", "general_public",
]

VALID_ANGLES = {
    "audio_overview": ["business_implications", "technical_mechanism", "historical_evolution", "practical_applications"],
    "infographic": ["decision_tree", "process_flow", "comparison", "storytelling"],
    "study_guide": ["definitions_first", "problem_solving", "case_study", "review_focused"],
    "briefing_doc": ["neutral_analytical", "persuasive", "cautionary"],
    "slides": ["narrative", "data_driven", "framework", "case_study"],
    "timeline": ["chronological", "reverse_chronological", "era_grouped"],
    "faq": ["onboarding", "objection_handling", "deep_dive", "troubleshooting"],
    "mind_map": ["hierarchical", "interconnected", "priority_marked"],
    "table_of_contents": ["sequential", "thematic", "audience_guided"],
}


def generate_audio_overview(audience: str, length: str, angle: str) -> str:
    audience_descriptions = {
        "executive": "non-technical executive making a budget or strategic decision",
        "technical_lead": "senior technical lead evaluating an implementation approach",
        "undergraduate": "undergraduate student new to the subject",
        "graduate": "graduate student doing literature review",
        "consumer": "interested general public, no specialized background",
        "internal_team": "internal team member needing context to do their work",
        "investor": "investor evaluating a thesis or opportunity",
        "general_public": "intelligent general public reader",
    }
    angle_focuses = {
        "business_implications": "business implications, ROI, market dynamics — NOT technical depth",
        "technical_mechanism": "how the mechanism works under the hood, with concrete technical detail",
        "historical_evolution": "how the field got to its current state — inflection points, paradigm shifts",
        "practical_applications": "how this gets used in practice, with concrete examples per major point",
    }
    aud = audience_descriptions.get(audience, audience)
    foc = angle_focuses.get(angle, angle)
    return (
        f"Two-host conversation between a researcher and an experienced practitioner. "
        f"Audience: {aud}. Length: {length}. Focus: {foc}. "
        "Include one concrete example per major point. Acknowledge counter-arguments briefly. "
        "End with one specific takeaway, not a generic summary."
    )


def generate_infographic(audience: str, length: str, angle: str) -> str:
    angle_structures = {
        "decision_tree": "Decision-tree style. Action-oriented (each panel ends with a decision/action). Branches lead to next panel.",
        "process_flow": "Linear process flow. Panels are sequential steps. Each panel: step name + one-sentence what-happens + visual cue.",
        "comparison": "Side-by-side comparison. 3-4 alternatives compared on 4-6 dimensions. Color-coded per alternative.",
        "storytelling": "Narrative arc. Panels tell a story: situation → complication → resolution → takeaway.",
    }
    structure = angle_structures.get(angle, angle_structures["decision_tree"])
    panel_count = "4-6 panels max" if length == "compact" else "6-8 panels"
    return (
        f"{structure} {panel_count}. "
        f"Audience: {audience}. Monochrome navy with one accent color (amber highlight on key info). "
        "Each panel: title (4-6 words), 1-2 sentence body, action/decision/next-step line. "
        "No filler panels. Last panel: specific call-to-action with concrete next step (URL/contact/resource)."
    )


def generate_study_guide(audience: str, length: str, angle: str) -> str:
    jargon_rule = (
        "Define every technical term. Assume zero specialized background."
        if audience in ("undergraduate", "general_public", "consumer")
        else "Assume technical fluency in the field. Brief context for novel concepts only."
        if audience in ("graduate", "technical_lead")
        else "Calibrate jargon to audience expertise."
    )
    concept_count = "4-6 core concepts" if length == "compact" else "6-10 core concepts"
    return (
        f"Audience: {audience}. {jargon_rule} "
        f"Structure: {concept_count}, each with 4 elements: "
        "(1) one-paragraph definition, "
        "(2) why this matters in practice (concrete example), "
        "(3) one worked problem or applied scenario, "
        "(4) 3 practice questions Bloom-higher-order (apply / analyze / evaluate; NO recall questions). "
        "Discussion questions tied to a specific learning outcome listed at the start of each section."
    )


def generate_slides(audience: str, length: str, angle: str) -> str:
    slide_count = "8-10 slides" if length == "compact" else "12-15 slides"
    return (
        f"{slide_count} max. Audience: {audience}. 1-2 sentences per slide body — "
        "NO bullet points in slide bodies (prose only). "
        "Per slide: include presenter notes with "
        "(a) one concrete example, "
        "(b) one likely audience objection, "
        "(c) how to address it. "
        "Title slide + content slides + closing call-to-action slide. "
        "Closing slide: specific next step (not generic 'thank you')."
    )


def generate_briefing_doc(audience: str, length: str, angle: str) -> str:
    tone_descriptions = {
        "neutral_analytical": "Neutral analytical tone. Present evidence, let it speak.",
        "persuasive": "Persuasive tone with explicit recommendation backed by evidence.",
        "cautionary": "Cautionary tone, surface risks and trade-offs prominently.",
    }
    tone = tone_descriptions.get(angle, tone_descriptions["neutral_analytical"])
    length_pages = "1 page" if length == "compact" else "2-3 pages" if length == "standard" else "5 pages"
    return (
        f"Audience: {audience}. Length: {length_pages}. {tone} "
        "Structure: "
        "(1) BLUF (bottom line up front, 2 sentences max), "
        "(2) Key findings (3-5 numbered), "
        "(3) Decisions needed from this audience (numbered, with options + recommendation), "
        "(4) Open questions (3 max), "
        "(5) Suggested next step (1 specific action)."
    )


def generate_timeline(audience: str, length: str, angle: str) -> str:
    milestone_count = "5-8 milestones" if length == "compact" else "8-12 milestones"
    direction = "Reverse-chronological (most recent first)" if angle == "reverse_chronological" else "Chronological (earliest first)"
    return (
        f"Milestone-focused (not event-dump). {milestone_count} max. "
        "Per milestone: date, milestone (one phrase), significance (one sentence — why this changed the field). "
        f"Order: {direction}. "
        "Group into 3-4 eras with era-level summary at each boundary. "
        "Exclude minor events that don't shift the trajectory."
    )


def generate_faq(audience: str, length: str, angle: str) -> str:
    question_count = "6-10 questions" if length == "compact" else "10-15 questions"
    return (
        f"Audience: {audience}. {question_count}. "
        "Each answer: 2-3 sentences max. "
        "Question phrasing: how the audience would actually ask it (not how the topic owner would write it). "
        "Group into 3 categories. "
        "Include 2-3 'difficult question' entries (objections / concerns) — handle them directly, not evasively."
    )


def generate_mind_map(audience: str, length: str, angle: str) -> str:
    return (
        f"Audience: {audience}. Central concept clearly named. "
        "3-5 primary branches (the major dimensions). Each branch: 2-4 sub-branches. "
        "Max depth: 3 levels (central → branch → sub-branch). "
        "Use noun phrases for branches (not full sentences). "
        "Mark 2-3 sub-branches as 'critical' (the highest-leverage points). "
        "Skip details that don't connect back to a critical sub-branch."
    )


def generate_table_of_contents(audience: str, length: str, angle: str) -> str:
    section_count = "6-10 sections" if length == "compact" else "10-15 sections"
    return (
        f"{section_count}. Each entry: section number + section title + 1-sentence summary of what the section covers. "
        f"Audience: {audience}. "
        "Group into 2-3 parts with part-level summary at each boundary. "
        "Mark 2-3 sections as 'start here' for newcomers."
    )


GENERATORS = {
    "audio_overview": generate_audio_overview,
    "infographic": generate_infographic,
    "study_guide": generate_study_guide,
    "slides": generate_slides,
    "briefing_doc": generate_briefing_doc,
    "timeline": generate_timeline,
    "faq": generate_faq,
    "mind_map": generate_mind_map,
    "table_of_contents": generate_table_of_contents,
}


def generate(output_type: str, audience: str, length: str, angle: Optional[str] = None) -> Dict[str, Any]:
    if output_type not in VALID_OUTPUT_TYPES:
        raise ValueError(f"Invalid output_type '{output_type}'. Pick from: {VALID_OUTPUT_TYPES}")
    if audience not in VALID_AUDIENCES:
        raise ValueError(f"Invalid audience '{audience}'. Pick from: {VALID_AUDIENCES}")

    valid_angles = VALID_ANGLES.get(output_type, [])
    if angle and angle not in valid_angles:
        raise ValueError(f"Invalid angle '{angle}' for output_type '{output_type}'. Pick from: {valid_angles}")
    if not angle and valid_angles:
        angle = valid_angles[0]  # default to first

    generator_fn = GENERATORS[output_type]
    prompt = generator_fn(audience, length, angle or "")

    return {
        "output_type": output_type,
        "audience": audience,
        "length": length,
        "angle": angle,
        "custom_prompt": prompt,
        "instructions": "Use this as STARTER text in the NotebookLM customization menu (chevron next to Studio output button, NOT main button). Refine the prompt further based on the specific notebook contents and user's intent.",
    }


def render_human(result: Dict[str, Any]) -> str:
    out: List[str] = []
    out.append(f"Output type:  {result['output_type']}")
    out.append(f"Audience:     {result['audience']}")
    out.append(f"Length:       {result['length']}")
    out.append(f"Angle:        {result['angle'] or '(default)'}")
    out.append("")
    out.append("Custom prompt (paste into NotebookLM customization menu):")
    out.append("")
    out.append(result['custom_prompt'])
    out.append("")
    out.append(f"📝 {result['instructions']}")
    return "\n".join(out)


def main(argv: List[str]) -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--output-type", choices=VALID_OUTPUT_TYPES)
    parser.add_argument("--audience", choices=VALID_AUDIENCES)
    parser.add_argument("--length", default="standard", choices=["compact", "standard", "deep"])
    parser.add_argument("--angle")
    parser.add_argument("--sample", action="store_true")
    parser.add_argument("--output", choices=["human", "json"], default="human")
    args = parser.parse_args(argv)

    if args.sample:
        result = generate("audio_overview", "executive", "compact", "business_implications")
    elif args.output_type and args.audience:
        try:
            result = generate(args.output_type, args.audience, args.length, args.angle)
        except ValueError as e:
            print(f"error: {e}", file=sys.stderr); return 2
    else:
        parser.print_help(); return 0

    if args.output == "json":
        print(json.dumps(result, indent=2))
    else:
        print(render_human(result))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
```
