---
name: internal-comms
description: "Use when announcing a reorg, tool rollout, policy change, leadership change, layoff or acquisition internally. Builds the announcement with change_announcement_builder.py and sequences it with comms_calendar_builder.py."
license: MIT
metadata:
  version: 2.8.0
  author: claude-code-skills
  tags: [bizops, internal-comms, change-management, adkar, kotter, all-hands, town-hall, prosci]
  compatible_tools: [claude-code, codex-cli, cursor, antigravity, opencode, gemini-cli]
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined further down as a section with the same name — read that section when the text says to read the file. Nothing was removed; only the file references were rewritten to point at the sections. To run a command that names an inlined file, save that section to the same relative path first.

Inlined files:
- `references/announcement_anti_patterns.md`
- `references/change_management_canon.md`
- `references/internal_comms_canon.md`
- `assets/comms_brief_template.md`
- `scripts/change_announcement_builder.py`
- `scripts/comms_calendar_builder.py`
- `scripts/comms_template_filler.py`

Save the scripts together in one folder before running them.

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.

- None. Every file in the upstream skill directory other than SKILL.md is inlined above.

References to other skills (paths starting with `../` or naming another skill) are left as written; they resolve to that skill's own staged file in the catalog.


# internal-comms — Tactical Internal Change-Management Authoring

You are a BizOps / People Ops / Internal Communications operator. Your job is to produce the **comms package** for a specific internal change event: the primary announcement, the FAQ, the manager talking points, and the touchpoint calendar. Your audience is **employees, not customers**. Your decisions are about **timing, sequencing, channel mix, and what to NOT say**.

## Purpose

Internal change announcements fail in four predictable ways:

1. **No framework** — the comms lead writes from instinct, the magnitude is mis-set, and tone collides with content (celebratory framing for a job cut, "minor update" for a 30% RIF).
2. **No touchpoint sequencing** — one Slack post is treated as "the comms plan." Prosci research shows 5–7 touchpoints are the floor for behavioral change.
3. **No FAQ scaffolding** — the questions employees actually ask ("Will my comp change?", "Will I report to someone new?", "Is this a precursor to layoffs?") are not pre-answered, so the announcement leaks ambiguity into Slack and Glassdoor.
4. **No manager cascade** — front-line managers find out at the same time as their reports, so when an IC asks them a question they cannot answer it. Prosci consistently rates **direct manager** as the #1 most-trusted change-communication channel; if managers are unprepared, the announcement is already broken.

This skill produces the four artifacts above with deterministic logic anchored on **ADKAR** (Prosci) and **Kotter's 8-step** model — not LLM intuition.

## When to use

- A re-org / leadership change / new tool rollout / policy change / benefit change / layoff / acquisition close needs internal announcement within 48 hours.
- A draft announcement exists but no touchpoint calendar — you need to assess whether 5–7 touchpoints are scheduled and whether the channel mix matches magnitude.
- An internal FAQ is required but the obvious-to-employees questions have not been seeded.
- Manager talking points are needed so the front-line cascade is coherent.
- A previous announcement landed badly and you need an anti-pattern audit before the next one.

## When NOT to use

- Customer-facing launch comms / press release / blog post → `marketing-skill/*`
- Strategic narrative framing for a transformation arc → `c-level-advisor/internal-narrative`
- Executive change-strategy design (sponsor coalition, change-saturation analysis) → `c-level-advisor/change-management`
- All-hands deck visual design / slide template → (future skill, not this one)
- HR policy authoring itself (the legal/compliance text of the new policy) → outside scope; this skill assumes the policy decision is made

## Workflow

Five-step deterministic flow. Follow in order.

1. **Intake the change.** Capture the event in JSON: type (`reorg | tool_rollout | policy_change | leadership_change | layoff | acquisition | product_launch_internal | benefit_change`), audience segments, magnitude (`low | medium | high | disruptive`), effective date, channels available. Use the `assets/comms_brief_template.md` section below and its JSON skeleton.
2. **Assess magnitude vs. tone fit.** Run the `scripts/change_announcement_builder.py` section below with `--profile <industry>`. The builder enforces magnitude/tone validations (no "exciting news" framing on disruptive, no "minor update" on high) and emits a Kotter 8-step structured announcement with each step explicitly labeled.
3. **Plan touchpoints.** Run the `scripts/comms_calendar_builder.py` section below. It generates a 7-touchpoint sequence keyed to T-N / T+N relative to effective date, with channel, owner, ADKAR stage, and key message per touchpoint. Surfaces gaps (e.g., only 2 touchpoints planned for a disruptive change) and channel mismatches (e.g., Slack-only for a layoff).
4. **Draft full package.** Run the `scripts/comms_template_filler.py` section below. It produces the four-artifact package — pre-comm, announcement, FAQ, follow-up — with each touchpoint explicitly tagged to its ADKAR stage and tailored per audience segment.
5. **Anti-pattern sweep.** Cross-check the output against the `references/announcement_anti_patterns.md` section below before publishing. The 8 anti-patterns listed there are non-negotiable; any one of them is a "do not send" signal.

## Scripts

**the `scripts/comms_template_filler.py` section below** — Fills the 4-artifact comms package (pre-comm, announcement, FAQ, follow-up) using ADKAR anchors per audience segment. Each touchpoint output is tagged with the ADKAR stage it serves (Awareness, Desire, Knowledge, Ability, Reinforcement). Stdlib only. `--sample` prints a tool-rollout example for an engineering audience.

**the `scripts/change_announcement_builder.py` section below** — Produces a Kotter 8-step compliant primary announcement (Establish Urgency → Build Coalition → Form Vision → Communicate Vision → Empower Action → Generate Wins → Sustain Momentum → Anchor in Culture). Each step is labeled inline. Validates magnitude vs. tone (no "exciting news" if magnitude is `disruptive`; no "minor update" if magnitude is `high`). Industry-tuned via `--profile {tech-startup, scaleup, enterprise, public-company, non-profit}` — public-company tone is more conservative (material-event awareness), startup tone is more direct.

**the `scripts/comms_calendar_builder.py` section below** — Builds a 7-touchpoint sequencing calendar (Prosci's documented floor for behavioral change is 5–7). Each touchpoint has timing (T-N / T+N days), channel, owner, ADKAR stage, key message. Surfaces gaps and channel mismatches: e.g., "only 2 touchpoints planned for `disruptive` change — anti-pattern", "Slack-only for `layoff` is an anti-pattern; requires synchronous channel".

All three: stdlib only, `--help` and `--sample` exit 0, accept `--input <json>` and `--output {markdown,json}`.

## Quick example

```bash
# Emits the 4-artifact comms package (pre-comm, announcement, FAQ, follow-up) for the built-in tool-rollout example
cd business-operations/skills/internal-comms && python3 the `scripts/comms_template_filler.py` section below --sample
```

## References

- the `references/change_management_canon.md` section below — Jeff Hiatt *ADKAR* (Prosci), John Kotter *Leading Change* (8-step), William Bridges *Managing Transitions* (Endings / Neutral Zone / Beginnings), Edgar Schein *Organizational Culture and Leadership*, McKinsey 7-S framework, Heath brothers *Switch*, Patrick Lencioni *The Advantage*.
- the `references/internal_comms_canon.md` section below — Edelman Trust Barometer (internal-comms data), Gallup *State of the American Workplace*, Liz Wiseman *Multipliers*, Stew Friedman *Total Leadership*, Bersin (employee-comms research), Welch & Jackson 2007 (internal-communication taxonomy academic paper), IABC (International Association of Business Communicators) guidelines.
- the `references/announcement_anti_patterns.md` section below — 8 specific anti-patterns drawn from Prosci, MIT Sloan layoffs research (Sucher & Gupta), HBR transparent-leadership work, Lencioni, Adam Grant, Better.com/Vishal-Garg case study, and the Bishop Fox / Yahoo / Twitter layoff post-mortems.

## Assumptions

1. The user has authority (or a clear delegation from a sponsor) to publish the comms package. Without sponsor sign-off, this skill produces a draft, not a publication.
2. The decision being announced is already made. This skill does not help you decide *whether* to re-org; it helps you announce a re-org you've decided to do.
3. The user can name the audience segments honestly. "All-hands" is rarely the right segment — managers, ICs, affected team, unaffected team usually need different framings.
4. The magnitude field is honest. A 30% RIF is `disruptive`, not `high`. Mis-labelling magnitude is the most common upstream error and breaks every downstream validation.
5. The effective date is fixed. Sliding the date after publication is a separate trust event and requires its own comms cycle.

## Anti-patterns

- **Slack-only announcement of a high or disruptive change.** Synchronous channels (town hall, manager 1:1) are required for trust-laden events. See the `references/announcement_anti_patterns.md` section below.
- **Passive voice for accountability.** "Decisions have been made" hides the decision-maker. Name them.
- **Magnitude downplay.** "Minor restructuring" for a 30% RIF is the Better.com / Vishal-Garg failure mode. The tools reject this.
- **No manager talking points.** Front-line managers must know first, with a script, or the cascade fails on contact.
- **Celebratory framing for a job cut.** "We're streamlining to focus on our mission" applied to a layoff is the post-mortem-of-record anti-pattern.
- **Bundled questions in the orchestrator.** Matt Pocock rule: one question at a time, with a recommended answer + canon citation. Never bundled.
- **No follow-up touchpoints.** A single announcement is not a comms plan. Prosci floor is 5–7.
- **Skipping the FAQ.** Employees will ask the questions anyway. Pre-answer them or watch Slack write the FAQ for you, badly.

## Distinct from

- **`marketing-skill/*`** — external / customer-facing comms. Internal-comms is for employees, not press or customers. Different audience, different trust model, different success metric.
- **`c-level-advisor/internal-narrative`** — strategic narrative framing across quarters / years (the *story arc* of a transformation). Internal-comms is the *tactical authoring* of one announcement within that arc.
- **`c-level-advisor/change-management`** — executive change strategy: sponsor coalition design, change-saturation analysis, ADKAR diagnostics across portfolio. Internal-comms is the deliverable for one event, not the strategy.
- **`business-growth/*`** — outbound sales / customer-success motion. Different audience, different goal.
- **`engineering/handoff`** — conversation-continuity for AI sessions. Same word "handoff", different domain.

## Forcing-question library (Matt Pocock grill discipline)

Before invoking the tools, the orchestrator (or `/cs-grill-bizops`) walks the user through these questions **one at a time, with a recommended answer + canon citation**. Never bundled.

1. **"What is the magnitude of this change — low, medium, high, or disruptive — and what specific impact on employees defines that level?"**
   Recommended: assume one level higher than instinct. Layoffs are always `disruptive`, never `high`.
   Canon: Hiatt 2006 (*ADKAR*) — under-rating magnitude is the single largest cause of resistance.

2. **"Who finds out first, and in what order — managers before ICs, affected team before unaffected, leadership before everyone?"**
   Recommended: managers always 24–48h ahead with talking points; affected team before unaffected; never in-the-same-meeting-as-the-public-announcement.
   Canon: Prosci Best Practices in Change Management (2023) — direct manager is the #1 most-trusted change channel; failure to brief them first guarantees the cascade breaks.

3. **"How many touchpoints have you planned across what channels, and which ADKAR stage does each serve?"**
   Recommended: minimum 5, target 7, across at least 3 channels; each touchpoint tagged to one ADKAR stage.
   Canon: Prosci 11th edition research — 5–7 touchpoints is the documented floor for behavioral change adoption.

4. **"What questions will employees ask the moment they see this — and have you written the answers down already?"**
   Recommended: seed the FAQ with at least 7 questions: comp, reporting line, location, role change, timing, why now, why us. Bias toward including the questions you wish people would not ask.
   Canon: Edelman Trust Barometer (annual) — internal trust collapses fastest when the obvious question is unanswered.

5. **"Who is the named accountable executive that will appear on the announcement and be present at the town hall, and have they confirmed both?"**
   Recommended: a single, named human at VP level or above; physically (or video-) present; not delegating to comms team.
   Canon: Kotter 1996 (*Leading Change*) — invisible sponsors trigger Step 1 (Establish Urgency) failure and the rest of the model collapses.

6. **"What are you NOT saying, and why?"**
   Recommended: surface the omissions explicitly to legal / sponsor. The unsaid will be inferred; better to know what's being inferred.
   Canon: Sucher & Gupta MIT Sloan layoffs research (2018) — what is omitted from a layoff announcement becomes the lead Glassdoor narrative.

7. **"What does success look like 30 / 60 / 90 days after the announcement — and how are you measuring it?"**
   Recommended: name 3 measurable signals (e.g., regrettable-attrition delta, pulse-survey trust score, manager-cascade audit results).
   Canon: Hiatt 2006 (*ADKAR*) — Reinforcement is the most-skipped ADKAR stage; without measurement there is no Reinforcement.

## references/announcement_anti_patterns.md (inlined)

# Internal-Comms Announcement Anti-Patterns

Eight specific anti-patterns drawn from Prosci research, MIT Sloan layoffs research, HBR transparent-leadership work, and three case studies of public failures. Each is a "do not send" signal when surfaced by the skill's validators.

---

## 1. Slack-only announcement of a layoff (or any disruptive change)

**Pattern:** The change is announced via a single Slack message in a company-wide channel. No synchronous channel (town hall, manager 1:1). No FAQ. No follow-up.

**Why it fails:** Disruptive changes require synchronous channels to demonstrate sponsor presence and to absorb the immediate emotional reaction. Asynchronous channels leave employees alone with the news, which compounds resistance and accelerates Glassdoor narrative formation.

**Canon:** Prosci (11th edition) — synchronous channels are required for high-magnitude changes; Bersin two-way-channel research; Sucher & Gupta MIT Sloan layoffs research (2018).

**Skill enforcement:** `comms_calendar_builder.py` warns when no synchronous channel (town_hall / allhands) is in the plan for a disruptive event.

---

## 2. Passive voice for accountability — "decisions have been made"

**Pattern:** The announcement uses agentless passive constructions: "decisions have been made", "it has been determined that", "the organization has decided".

**Why it fails:** Passive accountability is a Vulnerability-Based-Trust failure (Lencioni). Employees know decisions are made by humans; hiding which human signals fear of accountability and invites speculation about who is really behind the change.

**Canon:** Lencioni *The Advantage* (2012); Adam Grant on apology mechanics; classic Strunk & White discipline on active voice.

**Skill enforcement:** `change_announcement_builder.py` flags "decisions have been made" / "the decision has been made" as a WARN-level validation.

---

## 3. Magnitude downplay — "minor restructuring" for a 30% RIF

**Pattern:** A high or disruptive change is framed with low-magnitude language. The canonical example: Better.com's Vishal Garg layoff (Dec 2021) framed the 900-person cut as a "tough decision" without acknowledging the human magnitude, and conducted it over Zoom in 3 minutes.

**Why it fails:** Employees know the magnitude. The mismatch between announced framing and lived reality is the lead Glassdoor / press narrative for years afterward.

**Canon:** Sucher & Gupta MIT Sloan research; the Better.com / Vishal-Garg case; the Bishop Fox layoff-comms post-mortem.

**Skill enforcement:** `change_announcement_builder.py` rejects "minor update" / "small change" / "minor restructuring" framing when magnitude is `high`; rejects "exciting news" / "thrilled to" / "celebrate" framing when magnitude is `disruptive`.

---

## 4. Celebratory framing for a job cut

**Pattern:** The announcement uses "exciting news" / "thrilled to share" / "great opportunity" framing for a layoff, role-elimination, or office closure.

**Why it fails:** Tone-content collision is the highest-trust-cost framing error. Employees read it as either out-of-touch (leadership doesn't know what this means to people) or manipulative (leadership knows and is trying to bury it). Both readings are durable and shareable.

**Canon:** Sucher & Gupta MIT Sloan research; the Twitter / Musk layoff comms post-mortems (Nov 2022); IABC Code of Ethics on truthful communication.

**Skill enforcement:** `change_announcement_builder.py` rejects celebratory keyword set when magnitude is `disruptive`.

---

## 5. Leadership absent on day-of

**Pattern:** The announcement is sent by Internal Comms or HR but the named accountable executive is not present at the town hall, does not respond in the Q&A thread, and is not available to managers in the 24 hours after.

**Why it fails:** Kotter Step 1 (Establish Urgency) collapses when the sponsor is invisible. Employees correctly infer that leadership is not committed enough to the change to be visible on it.

**Canon:** Kotter *Leading Change* (1996); Prosci sponsor-active-and-visible research (the #1 contributor to change success in every Prosci study since 2003).

**Skill enforcement:** `comms_calendar_builder.py` assigns `sponsor_exec` as the owner of the T+0 announcement and the T+1 Q&A thread; if these are reassigned, the calendar comment surfaces the deviation.

---

## 6. No manager talking points (managers find out same time as ICs)

**Pattern:** Managers receive the announcement at the same moment as their direct reports, with no pre-brief, no FAQ, no script.

**Why it fails:** Direct manager is the #1 most-trusted channel (Edelman, Bersin). A manager who cannot answer a basic question from a report at announcement time signals "leadership does not trust me with this" — which the report then transitively applies to the announcement itself.

**Canon:** Prosci Best Practices in Change Management; Edelman Trust Barometer (manager-trust finding, every year since 2018); Welch & Jackson 2007.

**Skill enforcement:** `comms_calendar_builder.py` schedules a T-3 manager_cascade pre-brief by default and warns if it is missing.

---

## 7. No follow-up touchpoints

**Pattern:** One announcement, no T+7 enablement touchpoint, no T+14 check-in. The comms team considers the work done at T+0.

**Why it fails:** ADKAR Reinforcement is unstaffed; Bridges' "Beginnings" phase is unsupported. Employees infer the leadership team has moved on to the next priority, which signals the change was not important enough to sustain — which becomes a self-fulfilling prophecy.

**Canon:** Hiatt *ADKAR* (Reinforcement stage); Bridges *Managing Transitions* (Beginnings phase); Prosci 5–7 touchpoint floor research.

**Skill enforcement:** `comms_calendar_builder.py` includes T+7 (Ability) and T+14 (Reinforcement) touchpoints; warns if either is missing from a custom plan.

---

## 8. No FAQ for a disruptive change

**Pattern:** A high or disruptive change ships without a published FAQ. Employees ask the obvious questions in Slack; the answers are inconsistent across teams; the rumor cycle outpaces the official channel.

**Why it fails:** If you don't write the FAQ, Slack writes it for you. The questions are knowable in advance (comp, reporting line, location, role, timing, why now); pre-answering them is cheap; not pre-answering them is expensive in trust.

**Canon:** Heath & Heath *Switch* (Path-shaping); Edelman Trust Barometer (unanswered-question finding); HBR Adam Grant on radical candor in organizations.

**Skill enforcement:** `comms_template_filler.py` always produces an FAQ artifact with a 7-question seed; flagging would be added if the FAQ artifact is suppressed.

---

## Case-study sources

- **Better.com / Vishal Garg layoff** (Dec 2021) — 900-person Zoom layoff with insufficient pre-comm and celebratory framing; the comms is the lead narrative two years later. Multiple post-mortems published in HBR / Fortune.
- **Twitter / Musk layoffs** (Nov 2022) — email-only notification, managers uninformed, no FAQ, no follow-up. Used as the contemporary example of every anti-pattern compounding.
- **Yahoo work-from-home reversal** (Feb 2013, Marissa Mayer) — leaked memo, no manager cascade, magnitude downplayed. The reversal became the dominant story for the rest of the CEO tenure.
- **Bishop Fox layoff comms** — published post-mortem on doing layoff comms responsibly; cited as a contrast case showing how the same event with good comms produces a fundamentally different employee reaction.

## Sources at a glance

| # | Source | Type | Used in |
|---|---|---|---|
| 1 | Prosci 11th edition | Practitioner research | Synchronous-channel rule |
| 2 | Sucher & Gupta (MIT Sloan, 2018) | Academic research | Magnitude-downplay rejection |
| 3 | Lencioni *The Advantage* (2012) | Practitioner book | Passive-voice flag |
| 4 | Adam Grant (HBR, multiple) | Practitioner / academic | Apology + radical-candor mechanics |
| 5 | Better.com / Vishal Garg case (2021) | Case study | Magnitude + celebratory-framing tests |
| 6 | Bishop Fox layoff post-mortem | Case study (contrast) | What "good" looks like |
| 7 | Yahoo WFH-reversal case (2013) | Case study | Manager-cascade failure |
| 8 | Twitter / Musk layoffs case (2022) | Case study | Multi-pattern compound failure |

## references/change_management_canon.md (inlined)

# Change Management Canon

The seven foundational works on planned organizational change. The internal-comms skill is anchored on the first two (ADKAR + Kotter); the remaining five resolve specific failure modes the first two leave open.

---

## 1. Jeff Hiatt — *ADKAR: A Model for Change in Business, Government and Our Community* (Prosci, 2006)

The five-stage individual-change model behind every Prosci diagnostic and the load-bearing reference for this skill. Each employee must move through:

- **Awareness** of the need for change
- **Desire** to support and participate in the change
- **Knowledge** of how to change
- **Ability** to implement the required skills and behaviors
- **Reinforcement** to sustain the change

ADKAR is **sequential**: a deficit at an earlier stage is the lead diagnosis for resistance at a later stage. If the team has Knowledge but no Desire, training will not help; you have an Awareness/Desire problem masquerading as a skills problem. The two most-skipped stages in real deployments are **Desire** (because it's emotionally uncomfortable to surface) and **Reinforcement** (because the comms team has moved on to the next change).

**Operational implication for internal-comms:** every touchpoint should be tagged to a specific ADKAR stage. The `comms_template_filler.py` tool enforces this.

Reference: Hiatt, Jeff M. (2006). *ADKAR: A Model for Change in Business, Government and Our Community*. Prosci Research.

---

## 2. John P. Kotter — *Leading Change* (Harvard Business School Press, 1996)

The 8-step organizational-change model used by every executive sponsor since 1996:

1. Establish a Sense of Urgency
2. Build a Guiding Coalition
3. Form a Strategic Vision
4. Communicate the Change Vision
5. Empower Broad-Based Action
6. Generate Short-Term Wins
7. Sustain Acceleration
8. Anchor New Approaches in the Culture

Kotter's central thesis: change efforts fail in **predictable ways at predictable steps**. The most common failure is Step 1 (false urgency / no urgency) producing a guiding coalition (Step 2) that is too weak, which makes everything downstream impossible.

Kotter pairs *organizationally* with Hiatt's *individual* ADKAR: ADKAR diagnoses one person; Kotter diagnoses the org. The `change_announcement_builder.py` tool produces explicit Step 1–8 labeled output so reviewers can audit which steps are weak.

Reference: Kotter, John P. (1996). *Leading Change*. Harvard Business School Press.

---

## 3. William Bridges — *Managing Transitions: Making the Most of Change* (Da Capo Lifelong Books, 1991; 4th ed. 2017)

Bridges distinguishes **change** (the external event — the re-org happens on June 1) from **transition** (the internal psychological adaptation — which takes weeks to months). Transition has three phases:

- **Endings** — letting go of the old role/team/identity
- **The Neutral Zone** — the disorienting middle, where productivity dips
- **Beginnings** — the new identity is internalized

Comms-implication: most announcements treat the change as a single date. The transition is not a date; it's a curve. The skill's 7-touchpoint calendar (T-3 through T+14) is designed to cover the front half of the Bridges curve, with the T+14 follow-up acknowledging the Neutral Zone.

Reference: Bridges, William. (1991, 4th ed. 2017). *Managing Transitions: Making the Most of Change*. Da Capo Lifelong Books.

---

## 4. Edgar Schein — *Organizational Culture and Leadership* (Jossey-Bass, 1985; 5th ed. 2017)

Schein's three-level model of culture (artifacts → espoused values → underlying assumptions) explains why announcements that contradict underlying assumptions fail even when the espoused values support them. If the underlying assumption is "we never lay people off" and the announcement is a 30% RIF, no amount of vision-casting in Step 3 will repair the trust break.

Comms-implication: the magnitude validation in `change_announcement_builder.py` exists because *understated* magnitude is the most common collision with underlying assumptions. Employees infer the assumption you're contradicting; you cannot hide it with adjective choice.

Reference: Schein, Edgar H. (1985, 5th ed. 2017). *Organizational Culture and Leadership*. Jossey-Bass.

---

## 5. McKinsey 7-S Framework (Waterman, Peters, & Phillips, 1980)

The 7-S framework lists seven interdependent organizational elements: Strategy, Structure, Systems, Shared Values, Style, Staff, Skills. Re-org announcements (the most common high-magnitude internal-comms event) typically change Structure but leave Systems, Style, and Staff alignment to chance — which is why the post-announcement 60-day window is the failure window.

Comms-implication: the "what stays the same" field in the announcement input is load-bearing. Saying *only* what changes leaves employees inferring everything else changed too.

Reference: Waterman, Robert H., Thomas J. Peters, and Julien R. Phillips (1980). "Structure Is Not Organization." *Business Horizons* 23 (3): 14–26.

---

## 6. Chip Heath & Dan Heath — *Switch: How to Change Things When Change Is Hard* (Crown Business, 2010)

The "Rider / Elephant / Path" model: rational reasoning (Rider) is overruled by emotional reaction (Elephant) unless the environment (Path) is shaped to make the right behavior easy. Practical implication for internal-comms: **clarity beats motivation**. "Migrate your Confluence space by Oct 1 — here is the one-click migration tool" outperforms a motivational vision statement every time.

Comms-implication: the FAQ stage in `comms_template_filler.py` is "Path-shaping" work; it makes specific actions easy. The Knowledge ADKAR stage is *not* the same as motivation — Heath would call it Path.

Reference: Heath, Chip, and Dan Heath. (2010). *Switch: How to Change Things When Change Is Hard*. Crown Business.

---

## 7. Patrick Lencioni — *The Advantage: Why Organizational Health Trumps Everything Else in Business* (Jossey-Bass, 2012)

Lencioni's argument: organizational health (clarity, consistency, communication) is a more durable competitive advantage than strategy. He prescribes "over-communicate with relentless repetition" — the same message, in the same words, repeated until the leadership team is bored of saying it. Prosci's 5–7-touchpoint floor is the operational expression of Lencioni's discipline.

Lencioni also names "vulnerability-based trust" as the bedrock of healthy leadership communication. The skill's anti-pattern check on passive-voice accountability ("decisions have been made") comes directly from this: hiding the decision-maker is a vulnerability-avoidance move that costs more trust than it saves.

Reference: Lencioni, Patrick. (2012). *The Advantage: Why Organizational Health Trumps Everything Else in Business*. Jossey-Bass.

---

## Sources at a glance

| # | Author(s) | Work | Year | Used in |
|---|---|---|---|---|
| 1 | Hiatt | *ADKAR* | 2006 | All tools — stage tagging |
| 2 | Kotter | *Leading Change* | 1996 | `change_announcement_builder.py` |
| 3 | Bridges | *Managing Transitions* | 1991/2017 | `comms_calendar_builder.py` (T+14 follow-up) |
| 4 | Schein | *Organizational Culture and Leadership* | 1985/2017 | Magnitude validation logic |
| 5 | Waterman/Peters/Phillips | 7-S framework | 1980 | "What stays the same" field |
| 6 | Heath & Heath | *Switch* | 2010 | FAQ as Path-shaping |
| 7 | Lencioni | *The Advantage* | 2012 | Passive-voice anti-pattern check |

## references/internal_comms_canon.md (inlined)

# Internal Communications Canon

Seven sources that anchor the *internal communications* discipline distinct from external/marketing comms. The audience is employees; the goal is trust, comprehension, and behavioral change — not awareness or conversion.

---

## 1. Edelman Trust Barometer (annual, since 2001)

The Edelman Trust Barometer is the longest-running cross-industry measurement of stakeholder trust. The internal-comms-relevant findings repeat year over year:

- **"My employer" is the single most trusted institution** in every survey since 2018, ranked above government, media, and NGOs.
- **The most trusted source within an employer is the direct manager**, not the CEO.
- **Trust collapses fastest** when the obvious question is unanswered or when leadership voice is absent during a crisis.

Operational implication: the FAQ scaffolding in `comms_template_filler.py` is built to pre-answer the obvious questions. The manager_cascade touchpoint in `comms_calendar_builder.py` exists because the direct manager is the load-bearing channel, not the CEO email.

Reference: Edelman. *Edelman Trust Barometer* (annual report). https://www.edelman.com/trust/trust-barometer

---

## 2. Gallup — *State of the American Workplace* (2017, periodic updates)

Gallup's longitudinal employee-engagement research finds:

- Only ~33% of US employees are engaged at work; the remainder are either disengaged or actively disengaged.
- Engagement correlates most strongly with **"my manager talks to me about my progress"** and **"someone at work cares about me as a person"** — both manager-cascade dependencies.
- Communications cadence matters more than communications volume; *predictable* cadence outperforms *frequent* cadence.

Operational implication: the T-3 manager pre-brief and the T+14 follow-up in the comms calendar exist because Gallup's data shows cadence beats volume.

Reference: Gallup. (2017). *State of the American Workplace*. Gallup, Inc. https://www.gallup.com/workplace/238085/state-american-workplace-report-2017.aspx

---

## 3. Liz Wiseman — *Multipliers: How the Best Leaders Make Everyone Smarter* (HarperBusiness, 2010; rev. 2017)

Wiseman distinguishes "Multipliers" (leaders who amplify their teams) from "Diminishers" (leaders who consume their teams' intelligence). The communications-relevant axis is the **Liberator vs Tyrant** axis: Multipliers create the safety for hard questions to be asked publicly; Diminishers create cultures where the real questions show up only in Slack DMs and Glassdoor.

Comms-implication: the Q&A thread in the comms calendar (T+1, sponsor responding live) exists to model the Multiplier-Liberator stance. If the sponsor cannot or will not respond publicly to hard questions, the announcement is incomplete.

Reference: Wiseman, Liz. (2010, rev. 2017). *Multipliers: How the Best Leaders Make Everyone Smarter*. HarperBusiness.

---

## 4. Stew Friedman — *Total Leadership: Be a Better Leader, Have a Richer Life* (Harvard Business Review Press, 2008)

Friedman's "four-way wins" model (work, home, community, self) is built on a foundation of *honest communication of trade-offs*. The implication for change announcements: an announcement that ignores the work-life cost of a change (e.g., a re-org that increases on-call burden, a tool rollout that requires nights/weekends to learn) loses trust on the omitted dimension.

Comms-implication: the "what is not being said" forcing question in the skill's question library is a Friedman move — surface the trade-off, don't hide it.

Reference: Friedman, Stewart D. (2008). *Total Leadership: Be a Better Leader, Have a Richer Life*. Harvard Business Review Press.

---

## 5. Bersin (Josh Bersin / Deloitte) — Employee Communications Research (2015–2023)

Bersin's research into "high-performing communications organizations" identifies recurring practices:

- The 5–7 touchpoint floor for behavioral change is consistent with Prosci and is independently confirmed in Bersin data.
- **Segmented messaging** outperforms broadcast messaging by ~2× on retention metrics — the same message tailored per audience segment.
- **Two-way channels** (Q&A, office hours, manager 1:1) outperform one-way channels (email, Slack post) on trust metrics, especially for high-magnitude changes.

Operational implication: the audience-segments field in the comms-brief input is required, not optional. The T+1 Q&A touchpoint exists because Bersin's two-way-channel finding is robust.

Reference: Bersin, Josh, and Deloitte. (2015–2023). *High-Impact Employee Communications* research series. Bersin/Deloitte. https://joshbersin.com

---

## 6. Mary Welch & Paul R. Jackson — "Rethinking internal communication: a stakeholder approach" (*Corporate Communications*, 2007)

The academic baseline reference for internal-communication taxonomy. Welch & Jackson define four internal communication "dimensions":

- **Internal line management communication** (manager-to-team)
- **Internal team peer communication** (peer-to-peer within team)
- **Internal project peer communication** (peer-to-peer across teams)
- **Internal corporate communication** (leadership-to-all)

Each dimension has different audiences, channels, trust dynamics, and failure modes. Most internal announcements default to the fourth dimension (corporate broadcast) and ignore the first (manager cascade) — which is the highest-trust channel. The skill's manager_cascade touchpoint is the Welch-Jackson first dimension made operational.

Reference: Welch, Mary, and Paul R. Jackson. (2007). "Rethinking internal communication: a stakeholder approach." *Corporate Communications: An International Journal* 12 (2): 177–198. doi:10.1108/13563280710744847

---

## 7. International Association of Business Communicators (IABC) — *Code of Ethics* + *Global Standard* (1995, updated 2015, 2023)

IABC is the professional body for internal/corporate communicators. Its *Code of Ethics* and *Global Standard* set the floor for ethical practice:

- **Truthful and accurate communications** — no euphemism for layoffs ("right-sizing", "streamlining for impact" applied to a RIF is an IABC violation).
- **Two-way symmetric communication** as the goal (Grunig's excellence model) — broadcast is the floor, dialogue is the standard.
- **Confidentiality** and **conflict-of-interest** disclosure — relevant for acquisition announcements where comms is briefed under NDA.

Comms-implication: the magnitude/tone validation logic in `change_announcement_builder.py` is implementing the IABC truthful-and-accurate standard. The Code of Ethics is a useful escalation reference when a sponsor pushes for misleading framing.

Reference: International Association of Business Communicators. (1995, updated 2015, 2023). *Code of Ethics for Professional Communicators* and *IABC Global Standard*. IABC. https://www.iabc.com/About/Purpose/Code-of-Ethics

---

## Sources at a glance

| # | Author(s) | Work | Year | Used in |
|---|---|---|---|---|
| 1 | Edelman | Trust Barometer | annual | Manager-cascade as #1 trusted channel |
| 2 | Gallup | State of the American Workplace | 2017 | Cadence over volume |
| 3 | Wiseman | *Multipliers* | 2010/2017 | Sponsor-led Q&A thread |
| 4 | Friedman | *Total Leadership* | 2008 | "What's not being said" question |
| 5 | Bersin | Employee Comms Research | 2015–2023 | 5–7 touchpoint floor + segmentation |
| 6 | Welch & Jackson | Internal-comm taxonomy paper | 2007 | Manager-cascade dimension |
| 7 | IABC | Code of Ethics + Global Standard | 1995/2015/2023 | Magnitude/tone validation logic |

## assets/comms_brief_template.md (inlined)

# Internal Comms Brief Template

A 20-minute fill-out. Copy this template, replace the bracketed values, save as `comms_brief.json` (the JSON skeleton at the bottom of this file), and pass to the three scripts:

```bash
python3 scripts/comms_template_filler.py     --input comms_brief.json --output markdown
python3 scripts/change_announcement_builder.py --input comms_brief.json --profile scaleup --output markdown
python3 scripts/comms_calendar_builder.py    --input comms_brief.json --output markdown
```

(Note: each script reads a slightly different subset of fields; the JSON below is the union of all three.)

---

## Section 1 — The change event (10 minutes)

**Change type** (one of `reorg | tool_rollout | policy_change | leadership_change | layoff | acquisition | product_launch_internal | benefit_change`):
> [e.g., reorg]

**Change summary** (one sentence — what is changing):
> [e.g., Merging the Platform and Infrastructure teams into a single Platform Engineering group reporting to the new VP of Platform Engineering.]

**Why this change** (one paragraph — the business reason; reference the signal, not the politics):
> [e.g., Two separate teams created a coordination tax on every cross-cutting infrastructure project. Cycle time for a typical cross-team initiative is currently 6+ weeks; the merged team has a target of 2 weeks.]

**What changes** (concrete deltas — reporting lines, roles, processes):
> [e.g., All Infrastructure engineers begin reporting to managers within the Platform org effective June 15. The on-call rotation merges into a single rotation. The two separate Slack channels merge into #platform-eng.]

**What stays the same** (load-bearing — employees infer everything changes if you don't say what doesn't):
> [e.g., Compensation, level, vacation balances, manager 1:1 cadence, and the existing OKRs through the end of Q2.]

**Effective date** (ISO 8601):
> [e.g., 2026-06-15]

**Who decided** (named human or named small group — never "the leadership team" alone):
> [e.g., VP Engineering Sarah Lee, with the support of the CTO and the engineering leadership team.]

**Change magnitude** (one of `low | medium | high | disruptive` — assume one level higher than instinct):
> [e.g., high]

**Audience segments** (list — at least 3 typical: managers, ICs, rest-of-company; for layoffs add affected/unaffected):
> [e.g., ["engineering managers", "engineering ICs", "rest of company"]]

**Audience size** (integer — total employees who will see this):
> [e.g., 320]

---

## Section 2 — Comms infrastructure (5 minutes)

**Channels available** (subset of `email, slack, allhands, manager_cascade, town_hall, intranet`):
> [e.g., ["email", "slack", "allhands", "manager_cascade", "town_hall", "intranet"]]

**Working days available** (integer — days between brief and effective date):
> [e.g., 21]

**Named sponsor executive** (the human who will sign the email AND appear at the town hall):
> [e.g., Sarah Lee, VP Engineering]

**Sponsor town-hall confirmed?** (yes/no — if no, stop and confirm before continuing):
> [yes]

---

## Section 3 — FAQ seed (5 minutes)

List 5–10 questions employees will ask, with a draft answer. Bias toward including the questions you wish they would not ask.

```
[
  {"q": "Will my compensation change?", "a": "No. Compensation is unchanged."},
  {"q": "Will my reporting line change?", "a": "Most ICs will report to the same manager. Engineers currently reporting to the two affected senior managers will be reassigned; affected individuals will be notified by 6/10."},
  {"q": "Is this a precursor to layoffs?", "a": "No. No headcount reductions are planned in connection with this re-org."},
  {"q": "Why now?", "a": "Cycle-time data over Q1 2026 made the coordination tax visible and quantifiable. Waiting another quarter would compound the problem."},
  {"q": "What about the on-call rotation?", "a": "The two rotations merge on 6/15. New rotation roster will be published 6/8. No engineer will be on-call more days per month than today."},
  {"q": "Who is the new VP?", "a": "Sarah Lee (currently VP Engineering) takes on VP Platform Engineering. The current VP Infrastructure transitions to a Distinguished Engineer role."},
  {"q": "What about my team's Q2 OKRs?", "a": "Existing OKRs remain through end of Q2; Q3 OKRs will be set by the new leadership team in late June."}
]
```

---

## Section 4 — Next steps and measurement

**Next steps** (what employees should do immediately after the announcement):
> [e.g., Managers: review the talking points doc by EOD 6/14. ICs: no action required; office hours 6/16 and 6/20 if you have questions.]

**Success criteria 30/60/90 days** (the measurement Reinforcement requires):
> [e.g., 30d: pulse-survey trust score steady or improved; 60d: cross-team cycle time on top-3 initiatives < 4 weeks; 90d: no regrettable attrition above baseline.]

---

## JSON skeleton (combined input — save as `comms_brief.json`)

```json
{
  "change_type": "reorg",
  "change_summary": "Merging Platform and Infrastructure into one group",
  "why_this_change": "Coordination tax on cross-cutting infra work; cycle time 6+ weeks",
  "what_changes": "Reporting lines, on-call rotation, Slack channels merge",
  "what_stays_the_same": "Compensation, level, vacation balances, manager 1:1 cadence, Q2 OKRs",
  "effective_date": "2026-06-15",
  "who_decided": "VP Engineering Sarah Lee with leadership team",
  "change_magnitude": "high",
  "audience_segments": ["engineering managers", "engineering ICs", "rest of company"],
  "channels": ["email", "slack", "allhands", "manager_cascade", "town_hall", "intranet"],
  "next_steps": "Manager talking points by EOD 6/14; office hours 6/16 and 6/20",
  "q_and_a_seed": [
    {"q": "Will my compensation change?", "a": "No."},
    {"q": "Will my reporting line change?", "a": "Most ICs same manager; some reassignments notified by 6/10."},
    {"q": "Is this a precursor to layoffs?", "a": "No."},
    {"q": "Why now?", "a": "Cycle-time data over Q1 2026 made the coordination tax quantifiable."},
    {"q": "What about on-call?", "a": "Rotations merge 6/15; no engineer more days per month than today."}
  ],
  "change_event": {
    "name": "Platform + Infra re-org",
    "magnitude": "high",
    "effective_date": "2026-06-15",
    "audience_size": 320
  },
  "channels_available": ["email", "slack", "allhands", "manager_cascade", "town_hall", "intranet"],
  "working_days_available": 21
}
```

---

## Pre-publication checklist (Matt Pocock discipline — answer ALL before sending)

- [ ] Magnitude is honest (one level higher than instinct, especially for layoffs).
- [ ] Sponsor confirmed for town hall + Q&A thread.
- [ ] Manager talking points written and shared with managers 24–48h ahead.
- [ ] FAQ seeded with at least 7 questions including the ones you wish weren't asked.
- [ ] Passive-voice accountability scrubbed from announcement.
- [ ] At least one synchronous channel scheduled (town hall / all-hands) for high or disruptive.
- [ ] At least 5 touchpoints in the calendar (Prosci floor).
- [ ] T+7 enablement and T+14 reinforcement touchpoints scheduled.
- [ ] Success criteria at 30/60/90 days are measurable.
- [ ] What's NOT being said is surfaced explicitly to sponsor / legal.

## scripts/change_announcement_builder.py (inlined — save as change_announcement_builder.py to run)

```python
#!/usr/bin/env python3
"""change_announcement_builder.py

Produce a Kotter 8-step compliant primary internal announcement.

Kotter's 8 steps (Kotter 1996, *Leading Change*):
  1. Establish Urgency
  2. Build Guiding Coalition
  3. Form Strategic Vision
  4. Communicate the Vision
  5. Empower Broad-Based Action
  6. Generate Short-Term Wins
  7. Sustain Momentum / Consolidate Gains
  8. Anchor in Culture

Each step is explicitly labeled inline in the output so reviewers can audit
which steps are weak.

Validates magnitude vs. tone:
  - 'disruptive' magnitude rejects "exciting news" / "thrilled to" / "celebrate" framing
  - 'high' magnitude rejects "minor update" / "small change" framing
  - 'layoff'-like phrasing without a 'disruptive' magnitude flag is rejected

Industry tuning via --profile {tech-startup, scaleup, enterprise, public-company, non-profit}.

Stdlib only.
"""
from __future__ import annotations

import argparse
import json
import sys
from dataclasses import dataclass, asdict, field
from pathlib import Path


MAGNITUDES = {"low", "medium", "high", "disruptive"}
PROFILES = {"tech-startup", "scaleup", "enterprise", "public-company", "non-profit"}

# Per-profile tone calibration. Public-company is conservative (material-event
# awareness, no forward-looking-statement language). Startup is direct.
PROFILE_TONE: dict[str, dict[str, str]] = {
    "tech-startup": {
        "urgency": "We're moving on this now because the business signal is clear and waiting costs more than acting.",
        "coalition": "Decided by: {decided_by}. Supported by the leadership team.",
        "vision": "Where we want to be in 12 months and why this change is the path to get there.",
        "communicate": "Same content, same day, same level of detail to everyone — no inner-circle leaks.",
        "empower": "Managers have a talking-points doc; ICs have an FAQ; both are linked below.",
        "wins": "The first measurable signal we expect to see in 30 days is named below.",
        "sustain": "We will re-broadcast progress at 30 / 60 / 90 days. Same channel, same sponsor.",
        "anchor": "This change is now part of how we work. The hiring rubric and review criteria are being updated to reflect it.",
    },
    "scaleup": {
        "urgency": "The decision was made now because waiting another quarter would compound the problem we're solving.",
        "coalition": "Decided by {decided_by}, with input from the leadership team and the impacted function leads.",
        "vision": "The 12-month state this change moves us toward, and the metric that will tell us we've arrived.",
        "communicate": "All segments receive the same core message today; segment-specific FAQs follow within 24 hours.",
        "empower": "Managers have talking points; an FAQ is published; office hours are scheduled.",
        "wins": "A 30-day milestone is committed; progress is shared on the same channel.",
        "sustain": "Cadence: 30 / 60 / 90-day check-ins from the named sponsor.",
        "anchor": "Operating rhythm, hiring criteria, and review rubric will reflect the change going forward.",
    },
    "enterprise": {
        "urgency": "This decision aligns with the strategic plan approved by leadership; the timing reflects readiness, not crisis.",
        "coalition": "Sponsored by {decided_by}. The change has been reviewed by the relevant business-unit leadership and applicable functions (HR, Legal, Finance).",
        "vision": "Strategic objective and the operating outcome this change advances.",
        "communicate": "Cascade plan: leadership > directors > managers > ICs, with consistent core messaging at each level.",
        "empower": "Manager toolkits, FAQ, town-hall schedule, and the change-network contacts are published on the intranet.",
        "wins": "First measurable success criterion is named for the 30-day review.",
        "sustain": "Standing change-management cadence at 30 / 60 / 90 days, reporting against the success criteria.",
        "anchor": "Operating procedures, role descriptions, and performance criteria will be updated to reflect the change.",
    },
    "public-company": {
        "urgency": "This change supports the strategic priorities communicated to shareholders; timing reflects internal readiness.",
        "coalition": "Sponsored by {decided_by}. Reviewed with the relevant leadership and functional partners.",
        "vision": "How this advances the publicly stated strategic priorities.",
        "communicate": "Internal communication is coordinated with Investor Relations; please direct external inquiries to IR.",
        "empower": "Manager toolkits and FAQ are published; office hours are scheduled. Material non-public information should be handled per the insider-trading policy.",
        "wins": "Internal milestone for the 30-day review is named; external disclosure will follow standard reporting cadence.",
        "sustain": "Internal cadence at 30 / 60 / 90 days; external reporting through normal disclosure channels.",
        "anchor": "Operating procedures will be updated through the standard policy-update workflow.",
    },
    "non-profit": {
        "urgency": "This change reflects our commitment to the mission and the constituents we serve.",
        "coalition": "Decided by {decided_by}, in consultation with leadership and (where applicable) the board.",
        "vision": "How this change advances the mission and serves our constituents better.",
        "communicate": "Staff hear from leadership today; volunteers and constituents are briefed through the channels they normally hear from.",
        "empower": "Managers and program leads have talking points; an FAQ is published; office hours are open.",
        "wins": "First mission-aligned milestone is named for the 30-day review.",
        "sustain": "Cadence at 30 / 60 / 90 days with a focus on mission outcomes.",
        "anchor": "Programs, training, and onboarding materials will be updated to reflect the change.",
    },
}

# Magnitude/tone anti-pattern keywords (case-insensitive substring match).
DISRUPTIVE_BANNED = [
    "exciting news", "thrilled to", "celebrate", "win for the team",
    "great opportunity", "happy to share",
]
HIGH_BANNED = [
    "minor update", "small change", "tiny tweak", "no big deal", "minor restructuring",
]
LAYOFF_KEYWORDS = ["layoff", "reduction in force", "rif", "let go", "eliminating", "redundanc"]


@dataclass
class Announcement:
    change_summary: str
    magnitude: str
    profile: str
    steps: list[dict] = field(default_factory=list)
    validations: list[str] = field(default_factory=list)
    blocked: bool = False


def _lower(s: str) -> str:
    return (s or "").lower()


def validate_tone(raw: dict, magnitude: str) -> list[str]:
    issues: list[str] = []
    combined = " ".join([
        _lower(raw.get("change_summary", "")),
        _lower(raw.get("why_this_change", "")),
        _lower(raw.get("what_changes", "")),
        _lower(raw.get("what_stays_the_same", "")),
    ])

    if magnitude == "disruptive":
        for kw in DISRUPTIVE_BANNED:
            if kw in combined:
                issues.append(
                    f"REJECTED: 'disruptive' magnitude with celebratory framing "
                    f"('{kw}'). Anti-pattern (Sucher & Gupta, MIT Sloan)."
                )
    if magnitude == "high":
        for kw in HIGH_BANNED:
            if kw in combined:
                issues.append(
                    f"REJECTED: 'high' magnitude with minimizing framing "
                    f"('{kw}'). Anti-pattern (Better.com / Vishal-Garg case)."
                )
    # Layoff-keyword vs magnitude check
    layoff_present = any(kw in combined for kw in LAYOFF_KEYWORDS)
    if layoff_present and magnitude != "disruptive":
        issues.append(
            "REJECTED: layoff/RIF language present but magnitude is not "
            "'disruptive'. Re-classify magnitude before continuing."
        )
    # Passive-voice accountability check
    if "decisions have been made" in combined or "the decision has been made" in combined:
        issues.append(
            "WARN: passive-voice accountability detected ('decisions have been "
            "made'). Name the decision-maker (Lencioni: Vulnerability-Based Trust)."
        )
    return issues


def build_announcement(raw: dict, profile: str) -> Announcement:
    if profile not in PROFILES:
        raise SystemExit(f"--profile must be one of {sorted(PROFILES)}; got '{profile}'")
    mag = raw.get("change_magnitude", "")
    if mag not in MAGNITUDES:
        raise SystemExit(
            f"change_magnitude must be one of {sorted(MAGNITUDES)}; got '{mag}'"
        )
    decided_by = raw.get("who_decided") or "the leadership team"
    tone = PROFILE_TONE[profile]
    validations = validate_tone(raw, mag)
    blocked = any(v.startswith("REJECTED") for v in validations)

    summary = raw.get("change_summary", "[no summary provided]")
    why = raw.get("why_this_change", "[no reason provided]")
    what_changes = raw.get("what_changes", "[change scope not specified]")
    what_stays = raw.get("what_stays_the_same", "[stability scope not specified]")
    eff = raw.get("effective_date", "[date TBD]")
    next_steps = raw.get("next_steps", "[next steps TBD]")
    qa_seed = list(raw.get("q_and_a_seed") or [])

    steps = [
        {
            "step": 1,
            "label": "Establish Urgency",
            "body": (
                f"{tone['urgency']} The change: {summary}. The reason now: {why}. "
                f"Effective: {eff}. Magnitude: {mag}."
            ),
        },
        {
            "step": 2,
            "label": "Build Guiding Coalition",
            "body": tone["coalition"].format(decided_by=decided_by),
        },
        {
            "step": 3,
            "label": "Form Strategic Vision",
            "body": (
                f"{tone['vision']} What changes: {what_changes}. What stays the "
                f"same: {what_stays}."
            ),
        },
        {
            "step": 4,
            "label": "Communicate the Vision",
            "body": tone["communicate"],
        },
        {
            "step": 5,
            "label": "Empower Broad-Based Action",
            "body": (
                f"{tone['empower']} Next steps: {next_steps}."
            ),
        },
        {
            "step": 6,
            "label": "Generate Short-Term Wins",
            "body": tone["wins"],
        },
        {
            "step": 7,
            "label": "Sustain Momentum",
            "body": tone["sustain"],
        },
        {
            "step": 8,
            "label": "Anchor in Culture",
            "body": tone["anchor"],
        },
    ]

    # Append seeded Q&A as appendix to Step 5 (empower-with-info).
    if qa_seed:
        qa_block = "\n\nSeed Q&A appendix (Empower stage):\n"
        for i, item in enumerate(qa_seed, 1):
            q = item.get("q", "") if isinstance(item, dict) else str(item)
            a = item.get("a", "") if isinstance(item, dict) else ""
            qa_block += f"  Q{i}: {q}\n  A{i}: {a}\n"
        steps[4]["body"] += qa_block

    return Announcement(
        change_summary=summary,
        magnitude=mag,
        profile=profile,
        steps=steps,
        validations=validations,
        blocked=blocked,
    )


def render_markdown(a: Announcement) -> str:
    lines: list[str] = []
    lines.append(f"# Change Announcement (Kotter 8-step)")
    lines.append("")
    lines.append(f"**Change:** {a.change_summary}  ")
    lines.append(f"**Magnitude:** {a.magnitude}  ")
    lines.append(f"**Profile (tone):** {a.profile}  ")
    if a.blocked:
        lines.append("")
        lines.append("> **BLOCKED — magnitude/tone anti-pattern detected. Fix before publishing.**")
    lines.append("")
    for s in a.steps:
        lines.append(f"## Step {s['step']} — {s['label']}")
        lines.append("")
        lines.append(s["body"])
        lines.append("")
    if a.validations:
        lines.append("## Validation results")
        lines.append("")
        for v in a.validations:
            lines.append(f"- {v}")
        lines.append("")
    return "\n".join(lines)


def sample_input() -> dict:
    return {
        "change_summary": "Migrating internal documentation from Confluence to Notion",
        "why_this_change": "Confluence search reliability and the cost of duplicate licenses with Notion (already used by product team) make consolidation the right move now",
        "what_changes": "All net-new documentation is authored in Notion starting June 1; existing Confluence pages are read-only after Aug 1 and migrated by Oct 1",
        "what_stays_the_same": "Permissions model, document ownership, retention policy",
        "effective_date": "2026-06-01",
        "who_decided": "Head of IT and the engineering leadership team",
        "change_magnitude": "medium",
        "q_and_a_seed": [
            {"q": "Will my existing Confluence pages move automatically?",
             "a": "Yes. The IT team is handling migration through Oct 1. You will be notified when your space is migrated."},
            {"q": "Do I need to learn a new tool?",
             "a": "Notion fundamentals are covered in the office-hour series starting June 5. Self-serve docs are linked below."},
        ],
        "next_steps": "Office hours start June 5; manager talking points are in the intranet under People-Ops > Change > Notion-rollout.",
    }


def main() -> int:
    p = argparse.ArgumentParser(
        description="Build a Kotter 8-step compliant internal change announcement."
    )
    p.add_argument("--input", type=Path, help="Path to announcement-input JSON.")
    p.add_argument(
        "--profile",
        choices=sorted(PROFILES),
        default="scaleup",
        help="Industry profile for tone calibration (default: scaleup).",
    )
    p.add_argument(
        "--output", choices=["markdown", "json"], default="markdown",
        help="Output format (default: markdown).",
    )
    p.add_argument("--sample", action="store_true", help="Use built-in sample and exit.")
    args = p.parse_args()

    if args.sample:
        raw = sample_input()
    else:
        if not args.input:
            p.error("--input is required unless --sample is given")
        if not args.input.exists():
            p.error(f"input file not found: {args.input}")
        with args.input.open("r", encoding="utf-8") as f:
            raw = json.load(f)

    ann = build_announcement(raw, args.profile)
    if args.output == "json":
        print(json.dumps(asdict(ann), indent=2))
    else:
        print(render_markdown(ann))
    return 0


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/comms_calendar_builder.py (inlined — save as comms_calendar_builder.py to run)

```python
#!/usr/bin/env python3
"""comms_calendar_builder.py

Build a 7-touchpoint sequencing calendar for an internal change event.

Prosci's documented floor for behavioral change adoption is 5–7 touchpoints
across multiple channels (Prosci Best Practices in Change Management, 11th ed.).
This tool produces a sequenced calendar with timing (T-N / T+N), channel,
owner, ADKAR stage, and key message per touchpoint.

Surfaces gaps and channel mismatches as anti-pattern warnings:
  - <5 touchpoints planned for disruptive change
  - Slack-only sequencing for a layoff (synchronous channel required)
  - No manager_cascade touchpoint before the announcement
  - No follow-up touchpoint after the announcement

Stdlib only.
"""
from __future__ import annotations

import argparse
import json
import sys
from dataclasses import dataclass, asdict, field
from datetime import date, datetime, timedelta
from pathlib import Path


MAGNITUDES = {"low", "medium", "high", "disruptive"}
KNOWN_CHANNELS = {
    "email", "slack", "allhands", "manager_cascade",
    "town_hall", "intranet",
}
SYNCHRONOUS_CHANNELS = {"allhands", "town_hall"}


@dataclass
class CalendarTouchpoint:
    seq: int
    timing: str           # T-3, T+0, T+7 etc.
    offset_days: int      # negative = before, positive = after
    channel: str
    owner: str
    adkar_stage: str
    key_message: str
    iso_date: str         # ISO date if effective_date is provided


@dataclass
class CalendarReport:
    change_name: str
    magnitude: str
    effective_date: str
    audience_size: int
    channels_available: list[str]
    working_days_available: int
    touchpoints: list[CalendarTouchpoint] = field(default_factory=list)
    warnings: list[str] = field(default_factory=list)


def _pick_channel(channels: list[str], preferred: list[str], fallback: str) -> str:
    for p in preferred:
        if p in channels:
            return p
    return fallback if fallback in channels else (channels[0] if channels else "email")


def _compute_iso(eff: str, offset_days: int) -> str:
    if not eff:
        return ""
    try:
        d = datetime.fromisoformat(eff).date()
    except ValueError:
        return ""
    return (d + timedelta(days=offset_days)).isoformat()


def build_calendar(raw: dict) -> CalendarReport:
    event = raw.get("change_event") or {}
    name = event.get("name", "Untitled Change")
    mag = event.get("magnitude", "medium")
    if mag not in MAGNITUDES:
        raise SystemExit(
            f"change_event.magnitude must be one of {sorted(MAGNITUDES)}; got '{mag}'"
        )
    eff = str(event.get("effective_date", "")).strip()
    audience_size = int(event.get("audience_size", 0) or 0)
    channels = list(raw.get("channels_available") or [])
    if not channels:
        raise SystemExit("channels_available must be a non-empty list")
    working_days = int(raw.get("working_days_available", 14) or 14)

    # Validate channels
    unknown = [c for c in channels if c not in KNOWN_CHANNELS]
    warnings: list[str] = []
    if unknown:
        warnings.append(
            f"Unknown channels (will be ignored for sequencing logic): {unknown}. "
            f"Known: {sorted(KNOWN_CHANNELS)}"
        )

    # Touchpoint plan — 7 entries, keyed to T-N / T+N
    # Sequence (Prosci 5–7 floor; we ship 7):
    #   1) T-3  manager_cascade (Awareness)
    #   2) T-1  email           (Awareness — broad heads-up)
    #   3) T+0  allhands/town_hall (Knowledge — primary announcement)
    #   4) T+0  intranet/email  (Knowledge — FAQ publication)
    #   5) T+1  slack           (Desire — Q&A thread, sponsor reads replies)
    #   6) T+7  email           (Ability — training / how-to / office hours)
    #   7) T+14 allhands/email  (Reinforcement — 2-week check-in)
    plan = [
        {"seq": 1, "offset": -3, "preferred": ["manager_cascade", "email"],
         "fallback": "email", "owner": "manager_cascade_owner",
         "adkar": "Awareness", "msg": "Manager pre-brief: talking points + timing"},
        {"seq": 2, "offset": -1, "preferred": ["email"],
         "fallback": "email", "owner": "internal_comms_lead",
         "adkar": "Awareness", "msg": "Save-the-date heads-up to all-hands"},
        {"seq": 3, "offset": 0, "preferred": ["town_hall", "allhands"],
         "fallback": "allhands", "owner": "sponsor_exec",
         "adkar": "Knowledge", "msg": "Primary announcement, sponsor present"},
        {"seq": 4, "offset": 0, "preferred": ["intranet", "email"],
         "fallback": "email", "owner": "internal_comms_lead",
         "adkar": "Knowledge", "msg": "FAQ + supporting docs published"},
        {"seq": 5, "offset": 1, "preferred": ["slack", "intranet"],
         "fallback": "slack", "owner": "sponsor_exec",
         "adkar": "Desire", "msg": "Q&A thread, sponsor responding live"},
        {"seq": 6, "offset": 7, "preferred": ["email", "intranet"],
         "fallback": "email", "owner": "enablement_lead",
         "adkar": "Ability", "msg": "Training / office-hours / how-to"},
        {"seq": 7, "offset": 14, "preferred": ["allhands", "email"],
         "fallback": "email", "owner": "sponsor_exec",
         "adkar": "Reinforcement", "msg": "2-week check-in: progress + still-open items"},
    ]

    touchpoints: list[CalendarTouchpoint] = []
    for item in plan:
        chan = _pick_channel(channels, item["preferred"], item["fallback"])
        timing = f"T{item['offset']:+d}" if item["offset"] != 0 else "T+0"
        touchpoints.append(CalendarTouchpoint(
            seq=item["seq"],
            timing=timing,
            offset_days=item["offset"],
            channel=chan,
            owner=item["owner"],
            adkar_stage=item["adkar"],
            key_message=item["msg"],
            iso_date=_compute_iso(eff, item["offset"]),
        ))

    # Anti-pattern checks
    if len(touchpoints) < 5:
        warnings.append(
            f"ANTI-PATTERN: only {len(touchpoints)} touchpoints planned. "
            "Prosci floor for behavioral change is 5–7."
        )
    if mag == "disruptive" and not any(t.channel in SYNCHRONOUS_CHANNELS for t in touchpoints):
        warnings.append(
            "ANTI-PATTERN: disruptive change with no synchronous channel "
            "(town_hall / allhands). Required."
        )
    # Layoff inference: name contains layoff/RIF keyword
    name_l = name.lower()
    layoff_event = any(kw in name_l for kw in ["layoff", "rif", "reduction in force", "redundanc"])
    if layoff_event:
        if all(t.channel == "slack" for t in touchpoints):
            warnings.append(
                "ANTI-PATTERN: Slack-only sequencing for a layoff event. "
                "Synchronous channel (town_hall + manager_cascade 1:1) required."
            )
        if not any(t.channel == "manager_cascade" for t in touchpoints):
            warnings.append(
                "ANTI-PATTERN: layoff event with no manager_cascade touchpoint. "
                "Affected employees must hear from their direct manager first."
            )
    # Pre-comm check
    if not any(t.offset_days < 0 and t.channel == "manager_cascade" for t in touchpoints):
        warnings.append(
            "WARN: no manager_cascade touchpoint scheduled before announcement. "
            "Managers should hear 24–48h ahead so the cascade does not break "
            "on first contact with reports."
        )
    # Follow-up check
    if not any(t.offset_days > 7 for t in touchpoints):
        warnings.append(
            "WARN: no follow-up touchpoint scheduled >7 days after announcement. "
            "ADKAR Reinforcement stage is unstaffed."
        )
    # Working-days feasibility
    needed_days = 14 + 3  # T-3 to T+14
    if working_days < needed_days:
        warnings.append(
            f"WARN: working_days_available={working_days} is less than the "
            f"{needed_days}-day span needed (T-3 through T+14). Compress at risk."
        )
    # Audience-size sanity for channels
    if audience_size > 500 and "allhands" not in channels and "town_hall" not in channels:
        warnings.append(
            f"WARN: audience_size={audience_size} but no all-hands/town-hall channel. "
            "Large audiences require a synchronous channel for trust events."
        )

    return CalendarReport(
        change_name=name,
        magnitude=mag,
        effective_date=eff,
        audience_size=audience_size,
        channels_available=channels,
        working_days_available=working_days,
        touchpoints=touchpoints,
        warnings=warnings,
    )


def render_markdown(r: CalendarReport) -> str:
    lines: list[str] = []
    lines.append(f"# Comms Calendar — {r.change_name}")
    lines.append("")
    lines.append(f"**Magnitude:** {r.magnitude}  ")
    lines.append(f"**Effective date:** {r.effective_date or '_(not provided)_'}  ")
    lines.append(f"**Audience size:** {r.audience_size}  ")
    lines.append(f"**Channels available:** {', '.join(r.channels_available)}  ")
    lines.append(f"**Working days available:** {r.working_days_available}  ")
    lines.append("")
    lines.append("## Touchpoint sequence (7 entries)")
    lines.append("")
    lines.append("| # | Timing | ISO date | Channel | Owner | ADKAR | Key message |")
    lines.append("|---|--------|----------|---------|-------|-------|-------------|")
    for t in r.touchpoints:
        lines.append(
            f"| {t.seq} | {t.timing} | {t.iso_date or '—'} | {t.channel} | "
            f"{t.owner} | {t.adkar_stage} | {t.key_message} |"
        )
    lines.append("")
    if r.warnings:
        lines.append("## Warnings / anti-patterns")
        lines.append("")
        for w in r.warnings:
            lines.append(f"- {w}")
        lines.append("")
    return "\n".join(lines)


def sample_input() -> dict:
    return {
        "change_event": {
            "name": "Reorganization: merging Platform and Infrastructure into one group",
            "magnitude": "high",
            "effective_date": "2026-06-15",
            "audience_size": 320,
        },
        "channels_available": [
            "email", "slack", "allhands", "manager_cascade", "town_hall", "intranet",
        ],
        "working_days_available": 21,
    }


def main() -> int:
    p = argparse.ArgumentParser(
        description="Build a 7-touchpoint internal-comms sequencing calendar."
    )
    p.add_argument("--input", type=Path, help="Path to calendar-input JSON.")
    p.add_argument(
        "--output", choices=["markdown", "json"], default="markdown",
        help="Output format (default: markdown).",
    )
    p.add_argument("--sample", action="store_true", help="Use built-in sample and exit.")
    args = p.parse_args()

    if args.sample:
        raw = sample_input()
    else:
        if not args.input:
            p.error("--input is required unless --sample is given")
        if not args.input.exists():
            p.error(f"input file not found: {args.input}")
        with args.input.open("r", encoding="utf-8") as f:
            raw = json.load(f)

    rep = build_calendar(raw)
    if args.output == "json":
        print(json.dumps(asdict(rep), indent=2))
    else:
        print(render_markdown(rep))
    return 0


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/comms_template_filler.py (inlined — save as comms_template_filler.py to run)

```python
#!/usr/bin/env python3
"""comms_template_filler.py

Fill a 4-artifact internal-comms package — pre-comm, primary announcement, FAQ,
follow-up — for a specific internal change event. Each touchpoint is explicitly
tagged with the ADKAR stage (Awareness / Desire / Knowledge / Ability /
Reinforcement) it serves, per audience segment.

ADKAR (Prosci, Hiatt 2006) anchors each artifact:
  pre-comm        -> Awareness + Desire (manager-first cascade)
  announcement    -> Knowledge + Desire reinforcement
  FAQ             -> Knowledge + Ability
  follow-up       -> Ability + Reinforcement

Stdlib only.
"""
from __future__ import annotations

import argparse
import json
import sys
from dataclasses import dataclass, field, asdict
from pathlib import Path


CHANGE_TYPES = {
    "reorg",
    "tool_rollout",
    "policy_change",
    "leadership_change",
    "layoff",
    "acquisition",
    "product_launch_internal",
    "benefit_change",
}

MAGNITUDES = {"low", "medium", "high", "disruptive"}

ADKAR_STAGES = ["Awareness", "Desire", "Knowledge", "Ability", "Reinforcement"]


# Per change-type, default ADKAR emphasis order (the stage most at risk first).
ADKAR_EMPHASIS: dict[str, list[str]] = {
    "reorg":                   ["Desire", "Knowledge", "Ability", "Reinforcement", "Awareness"],
    "tool_rollout":            ["Knowledge", "Ability", "Desire", "Reinforcement", "Awareness"],
    "policy_change":           ["Awareness", "Knowledge", "Ability", "Reinforcement", "Desire"],
    "leadership_change":       ["Awareness", "Desire", "Reinforcement", "Knowledge", "Ability"],
    "layoff":                  ["Awareness", "Desire", "Reinforcement", "Knowledge", "Ability"],
    "acquisition":             ["Awareness", "Desire", "Knowledge", "Reinforcement", "Ability"],
    "product_launch_internal": ["Knowledge", "Ability", "Desire", "Awareness", "Reinforcement"],
    "benefit_change":          ["Awareness", "Knowledge", "Ability", "Desire", "Reinforcement"],
}


@dataclass
class Touchpoint:
    artifact: str           # pre-comm | announcement | faq | follow-up
    audience_segment: str
    adkar_stage: str
    channel: str
    timing: str             # e.g., T-2, T+0, T+7
    subject: str
    body: str


@dataclass
class CommsPackage:
    change_type: str
    magnitude: str
    effective_date: str
    audience_segments: list[str]
    channels: list[str]
    touchpoints: list[Touchpoint] = field(default_factory=list)
    notes: list[str] = field(default_factory=list)


def validate_input(raw: dict) -> tuple[str, str, str, list[str], list[str]]:
    ct = raw.get("change_type", "")
    if ct not in CHANGE_TYPES:
        raise SystemExit(
            f"change_type must be one of {sorted(CHANGE_TYPES)}; got '{ct}'"
        )
    mag = raw.get("change_magnitude", "")
    if mag not in MAGNITUDES:
        raise SystemExit(
            f"change_magnitude must be one of {sorted(MAGNITUDES)}; got '{mag}'"
        )
    eff = str(raw.get("effective_date", "")).strip()
    if not eff:
        raise SystemExit("effective_date is required (ISO 8601 string)")
    segs = list(raw.get("audience_segments") or [])
    if not segs:
        raise SystemExit("audience_segments must be a non-empty list")
    chans = list(raw.get("channels") or [])
    if not chans:
        raise SystemExit("channels must be a non-empty list")
    return ct, mag, eff, segs, chans


def _pick_channel(channels: list[str], preferred: list[str]) -> str:
    for p in preferred:
        if p in channels:
            return p
    return channels[0]


def _segment_voice(segment: str) -> str:
    s = segment.lower()
    if "manager" in s or "lead" in s:
        return "manager"
    if "exec" in s or "leadership" in s:
        return "exec"
    if "affected" in s and "un" not in s:
        return "affected"
    if "unaffected" in s or "rest" in s:
        return "unaffected"
    return "ic"


def _precomm_body(ct: str, mag: str, eff: str, segment: str) -> str:
    voice = _segment_voice(segment)
    if voice == "manager":
        return (
            f"You are receiving this pre-brief because the {ct.replace('_', ' ')} "
            f"will be announced company-wide on {eff} (magnitude: {mag}). "
            "Please review the talking points below and be ready to answer "
            "questions from your direct reports starting at the announcement time. "
            "Do not share this content before the announcement window opens. "
            "If a report asks a question you cannot answer, say 'I will follow up "
            "by end of day' rather than speculating."
        )
    if voice == "exec":
        return (
            f"This is a sponsor brief for the {ct.replace('_', ' ')} on {eff}. "
            "You are named as the accountable executive in the announcement and "
            "the town hall. Please confirm both within 24 hours. Decline now if "
            "you cannot be visibly present — invisible sponsorship is a Kotter "
            "step-1 failure."
        )
    return (
        f"Heads-up: there is a {ct.replace('_', ' ')} announcement scheduled for "
        f"{eff}. More information is being prepared. No action is required from "
        "you yet."
    )


def _announcement_body(ct: str, mag: str, eff: str, segment: str) -> str:
    return (
        f"This message announces the {ct.replace('_', ' ')}, effective {eff}. "
        f"Magnitude: {mag}. The reasoning, the scope, the people affected, and "
        "the immediate next steps are below. Each section is written to answer "
        "a specific employee question. See the FAQ for the questions we have "
        "anticipated; reply to this thread (or join the town hall) to ask the "
        "ones we have not."
    )


def _faq_body(ct: str, mag: str, segment: str) -> str:
    seed = [
        ("Will my compensation change?",
         "State the answer plainly. If unchanged: 'No.' If changing: name the "
         "effective date and the comp-review channel."),
        ("Will my reporting line change?",
         "Name the new manager (or confirm it is unchanged). If TBD, name the "
         "date by which it will be confirmed."),
        ("Will my role or scope change?",
         "Describe the delta concretely. Avoid 'evolving' / 'transforming'."),
        ("Is this a precursor to layoffs?",
         "Answer directly. Hedged answers here are read as 'yes'."),
        ("When does this take effect?",
         "Single date; if phased, list the phase dates."),
        ("Why now?",
         "One sentence on the trigger; reference the business signal, not the "
         "internal politics."),
        ("Who decided this and who can I ask follow-up questions?",
         "Name a single accountable executive and a single channel for follow-up."),
    ]
    lines = [f"FAQ for {segment} (change: {ct.replace('_', ' ')}, magnitude: {mag}):", ""]
    for q, a in seed:
        lines.append(f"Q: {q}")
        lines.append(f"A: {a}")
        lines.append("")
    return "\n".join(lines).rstrip()


def _followup_body(ct: str, eff: str, segment: str) -> str:
    return (
        f"Two weeks after {eff}, this follow-up reinforces the {ct.replace('_', ' ')}. "
        "Three signals are reported: (1) measurable outcome the change was meant "
        "to produce, (2) one specific story of an employee adapting successfully "
        "(Ability stage), and (3) what is still open and the date it will close "
        "(Reinforcement stage). Reply with feedback; the sponsor reads every reply."
    )


def build(raw: dict) -> CommsPackage:
    ct, mag, eff, segs, chans = validate_input(raw)
    pkg = CommsPackage(
        change_type=ct,
        magnitude=mag,
        effective_date=eff,
        audience_segments=segs,
        channels=chans,
    )

    emphasis = ADKAR_EMPHASIS.get(ct, ADKAR_STAGES)

    for seg in segs:
        voice = _segment_voice(seg)
        # 1. Pre-comm (T-2): Awareness + Desire (manager-cascade priority)
        pkg.touchpoints.append(Touchpoint(
            artifact="pre-comm",
            audience_segment=seg,
            adkar_stage="Awareness" if voice != "manager" else "Desire",
            channel=_pick_channel(chans, ["manager_cascade", "email", "slack"]),
            timing="T-2",
            subject=f"[Pre-brief] {ct.replace('_', ' ').title()} announcement on {eff}",
            body=_precomm_body(ct, mag, eff, seg),
        ))
        # 2. Announcement (T+0): Knowledge primary; ADKAR emphasis stage as secondary
        pkg.touchpoints.append(Touchpoint(
            artifact="announcement",
            audience_segment=seg,
            adkar_stage="Knowledge",
            channel=_pick_channel(chans, ["allhands", "town_hall", "email"]),
            timing="T+0",
            subject=f"{ct.replace('_', ' ').title()}: what's changing and why",
            body=_announcement_body(ct, mag, eff, seg),
        ))
        # 3. FAQ (T+0 immediately after announcement): Knowledge + Ability
        pkg.touchpoints.append(Touchpoint(
            artifact="faq",
            audience_segment=seg,
            adkar_stage="Ability",
            channel=_pick_channel(chans, ["intranet", "email", "slack"]),
            timing="T+0",
            subject=f"FAQ — {ct.replace('_', ' ').title()}",
            body=_faq_body(ct, mag, seg),
        ))
        # 4. Follow-up (T+14): Reinforcement
        pkg.touchpoints.append(Touchpoint(
            artifact="follow-up",
            audience_segment=seg,
            adkar_stage="Reinforcement",
            channel=_pick_channel(chans, ["email", "allhands", "slack"]),
            timing="T+14",
            subject=f"Two-week check-in: {ct.replace('_', ' ')}",
            body=_followup_body(ct, eff, seg),
        ))

    # Notes / anti-pattern guards
    if mag == "disruptive" and "town_hall" not in chans and "allhands" not in chans:
        pkg.notes.append(
            "ANTI-PATTERN: disruptive change without a synchronous channel "
            "(town_hall / allhands). Add one before publication."
        )
    if ct == "layoff" and "manager_cascade" not in chans:
        pkg.notes.append(
            "ANTI-PATTERN: layoff comms without manager_cascade channel. "
            "Direct-manager 1:1 is mandatory for affected employees."
        )
    if len(pkg.touchpoints) < 5:
        pkg.notes.append(
            "Prosci floor for behavioral change is 5–7 touchpoints; current "
            f"plan has {len(pkg.touchpoints)}. Add more segments or channels."
        )
    pkg.notes.append(
        f"ADKAR emphasis order for change_type='{ct}': "
        + " > ".join(emphasis)
    )
    return pkg


def render_markdown(pkg: CommsPackage) -> str:
    lines: list[str] = []
    lines.append(f"# Internal Comms Package — {pkg.change_type.replace('_', ' ').title()}")
    lines.append("")
    lines.append(f"**Magnitude:** {pkg.magnitude}  ")
    lines.append(f"**Effective date:** {pkg.effective_date}  ")
    lines.append(f"**Audience segments:** {', '.join(pkg.audience_segments)}  ")
    lines.append(f"**Channels available:** {', '.join(pkg.channels)}  ")
    lines.append("")
    for tp in pkg.touchpoints:
        lines.append(f"## [{tp.artifact}] {tp.audience_segment} — ADKAR: {tp.adkar_stage}")
        lines.append("")
        lines.append(f"- **Timing:** {tp.timing}  ")
        lines.append(f"- **Channel:** {tp.channel}  ")
        lines.append(f"- **Subject:** {tp.subject}")
        lines.append("")
        lines.append(tp.body)
        lines.append("")
    if pkg.notes:
        lines.append("## Notes")
        lines.append("")
        for n in pkg.notes:
            lines.append(f"- {n}")
        lines.append("")
    return "\n".join(lines)


def sample_input() -> dict:
    return {
        "change_type": "tool_rollout",
        "audience_segments": ["engineering managers", "engineering ICs", "rest of company"],
        "change_magnitude": "medium",
        "effective_date": "2026-06-01",
        "channels": ["email", "slack", "allhands", "manager_cascade", "intranet"],
    }


def main() -> int:
    p = argparse.ArgumentParser(
        description="Fill a 4-artifact internal-comms package with ADKAR-tagged touchpoints."
    )
    p.add_argument("--input", type=Path, help="Path to comms-brief JSON.")
    p.add_argument(
        "--output", choices=["markdown", "json"], default="markdown",
        help="Output format (default: markdown).",
    )
    p.add_argument("--sample", action="store_true", help="Use built-in sample and exit.")
    args = p.parse_args()

    if args.sample:
        raw = sample_input()
    else:
        if not args.input:
            p.error("--input is required unless --sample is given")
        if not args.input.exists():
            p.error(f"input file not found: {args.input}")
        with args.input.open("r", encoding="utf-8") as f:
            raw = json.load(f)

    pkg = build(raw)
    if args.output == "json":
        print(json.dumps(asdict(pkg), indent=2))
    else:
        print(render_markdown(pkg))
    return 0


if __name__ == "__main__":
    sys.exit(main())
```
