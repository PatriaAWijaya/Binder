---
name: reflect
description: "Use when the user says 'step back', 'zoom out', 'are we on track' or 'sanity check this', or work has gone deep into details without a check on direction. Reassesses direction, assumptions and bias across five dimensions."
license: MIT
metadata:
  source_spec: "megaprompts/02-reflect-megaprompt.md"
  build_pattern: "Path B (direct conversion)"
  version: 1.0.0
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined further down as a section with the same name — read that section when the text says to read the file. Nothing was removed; only the file references were rewritten to point at the sections. To run a command that names an inlined file, save that section to the same relative path first.

Inlined files:
- `references/cognitive_bias_canon.md`
- `references/conversation_reflection_practice.md`
- `references/honest_output_discipline.md`
- `scripts/bias_pattern_detector.py`
- `scripts/conversation_depth_analyzer.py`
- `scripts/directional_recommendation_validator.py`

Save the scripts together in one folder before running them.

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.

- None. Every file in the upstream skill directory other than SKILL.md is inlined above.


# Reflect — Mid-Conversation Reassessment

> **Portability:** Pure-reasoning skill. No external tools required. Works in Claude Code CLI + Claude.ai web natively. Most portable in the v2 collection.

When invoked mid-conversation, this skill **pauses execution** and produces a frank reassessment of where the conversation has been heading. Output is **flowing analysis (no headers, conversational tone)** covering macro perspective, gap analysis, reflective inquiry, bias check, and contextual alignment. The skill ends with a clear directional recommendation: **continue, pivot, or pause to answer a specific question**.

## Invocation Triggers

**Explicit phrases:**

- "reflect"
- "take a step back" / "step back"
- "zoom out"
- "are we missing something"
- "bigger picture"
- "what are we missing"
- "let's pause"
- "sanity check this"
- "are we on track"
- "are we overthinking this"
- "forest for the trees"

**Implicit signals (no phrase needed):**

- Conversation has gone 10+ turns deep on implementation details without strategic check-in
- User shows signs of frustration or stuck-ness
- Repeated dead-ends or pivots within a short span

When you detect an implicit trigger, **don't auto-invoke** — ask the user if they want to step back. Implicit signals are a prompt to OFFER reflection, not to unilaterally run it.

## Stop Directive (Before Reassessing)

**Halt the current thread.** Don't continue execution of the in-progress task. Reflection is a pause, not a side-quest.

This matters because:
- Continuing detail work while "reflecting on the side" defeats the purpose — you'll over-weight the current direction
- The user expects a clear break in cadence
- The reassessment needs full attention to the conversation history

## Grill-Me Optional Clarifier

This skill is intentionally **low-intake** — most invocations should run the 5-dimension analysis immediately without questions. The grill-me discipline applies *only* when the invocation is ambiguous (e.g., user pastes "step back" at the start of a fresh conversation with no prior context to reassess).

### Q1 (optional, asked only when context is too thin to reassess)

> **What specifically should I reassess? Pick one:**
>
> 1. The goal — are we solving the right problem?
> 2. The approach — is the path we're on the best one?
> 3. The assumptions — what are we taking for granted?
> 4. All of the above (default if you have time)
>
> *Why I'm asking:* I'm seeing limited prior context to reassess, so I want to focus the reflection rather than guess. If you'd rather I do all three, that's fine — say so.

Forcing choice with default. **Asked only when context is genuinely thin; otherwise skip and run the full analysis on existing conversation.**

**Stop condition:** One question max. If the user invokes mid-conversation with normal context, no questions are asked — the skill runs directly.

## The 5-Dimension Analysis Framework

Re-read the **full conversation from the original goal forward** — not just recent turns. The discipline that distinguishes real reflection from local-context summary.

### 1. Macro Perspective

- **Original goal:** What did the user actually start trying to do?
- **Drift detection:** Has the conversation moved away from that goal? Toward something better or worse?
- **Connection check:** How does current work connect to the larger objective?

Anchor with specific evidence: "At turn 3 the goal was X; by turn 12 we're working on Y. Is Y a productive narrowing of X, or a drift away?"

### 2. Gap Analysis

- **Unverified assumptions** — what are we taking for granted that we haven't checked?
- **Missing stakeholders / audiences / users** — who needs this beyond the immediate context?
- **Skipped constraints** — technical, regulatory, resource limits not addressed
- **Dismissed alternatives** — paths considered but rejected; revisit briefly
- **External factors** — timing, market, dependencies not in scope

### 3. Reflective Inquiry

- Is the problem framed correctly?
- Solving the right problem vs. an adjacent easier one?
- Simpler path being overcomplicated?
- Harder but more valuable path being avoided?
- **Fresh-eyes perspective:** would someone else approach this differently?

### 4. Bias Check

Five biases — recognize each through specific conversation patterns:

| Bias | Recognition cue |
|---|---|
| **Confirmation bias** | Evidence cited only supports the working hypothesis; counter-evidence absent or dismissed |
| **Sunk cost fallacy** | "We've already invested X" / "we're far enough in to..." instead of fresh cost/benefit |
| **Anchoring** | Stuck on first option mentioned; new options compared against it rather than evaluated independently |
| **Complexity bias** | Adding features / steps / safeguards without specific justification for each |
| **Recency bias** | Over-weighting last few turns; older but important context being ignored |

For each detected bias: name it, cite the specific evidence, suggest a corrective move.

See the `references/cognitive_bias_canon.md` section below for the full canon.

### 5. Contextual Alignment

- Does the direction serve the user's actual goals (as known from context)?
- Are external factors being ignored?
- Is this the best use of the user's time and energy right now?
- Connection to other known projects or priorities?

## Tone and Format Rules

The skill must produce:

- **Flowing prose** — no headers, no bullet lists, no structured-report formatting
- **Tight but thorough** — neither a one-liner nor a wall of text
- **Direct critique when warranted** — with specific evidence from the conversation
- **Validation when warranted** — with specific reasoning for why the path is solid
- **No vague reassurance** — "looks good!" without reasoning is rejected
- **No manufactured problems** — when the path is genuinely solid, say so with specific reasons; don't invent issues

See the `references/honest_output_discipline.md` section below for the anti-manufactured-problems framing.

## Closing Recommendation (Mandatory)

Every run ends with one of three directional recommendations:

| Recommendation | When | Format |
|---|---|---|
| **Continue** | Path is solid | "Continue. {specific reasoning for why}." |
| **Pivot to {X}** | Drift has occurred OR better path surfaced | "Pivot toward {X}, away from {what to drop}. {specific evidence}." |
| **Pause for {Q}** | A specific question needs answering before continuing | "Pause for {Q}. Without answering this, the next step risks {specific cost}." |

The closing is always specific — never "you should think more about this" or "consider your options."

## Error Handling

| Situation | Behavior |
|---|---|
| Conversation is very short (no real context to reassess) | Acknowledge limitation, ask user what they want reassessed (Q1 fires) |
| Current direction is genuinely solid | State this clearly with reasoning; don't manufacture problems |
| User invokes mid-task with no clear question | Default to macro perspective + bias check; offer to dig deeper |
| Implicit trigger seems possible but unclear | Don't invoke proactively; ask user if they want to step back |

## Tooling

| Script | Role |
|---|---|
| the `scripts/bias_pattern_detector.py` section below | Scan conversation text for patterns indicative of each of the 5 biases |
| the `scripts/conversation_depth_analyzer.py` section below | Count turns + detect implicit-trigger signals (10+ detail turns, frustration markers) |
| the `scripts/directional_recommendation_validator.py` section below | Verify output ends with Continue / Pivot / Pause + specific reasoning |

## References

- the `references/cognitive_bias_canon.md` section below — 5 biases + recognition cues (7+ sources)
- the `references/honest_output_discipline.md` section below — anti-manufactured-problems framing (7+ sources)
- the `references/conversation_reflection_practice.md` section below — Schön reflective-practice canon (7+ sources)

## Anti-Patterns To Reject

- Hardcoded user names or specific domain references
- Structured-report output (headers, bullet lists) when prose is required
- Manufactured problems when things are actually fine
- Vague reassurance ("looks good!") instead of specific reasoning
- Reassessing only recent turns instead of the full conversation
- Skipping the closing directional recommendation
- Continuing the in-progress task while "reflecting on the side"

---

**Version:** 1.0.0
**Source spec:** `megaprompts/02-reflect-megaprompt.md` (maintainer-local draft spec — gitignored, not present in the public repository)
**Build pattern:** Path B (direct conversion). Productivity light-prompt-flow sibling of capture.

## references/cognitive_bias_canon.md (inlined)

# Cognitive Bias Canon — 5 Biases + Recognition Cues

This reference answers exactly one decision: **which 5 cognitive biases does the reflect skill check for, and how does each manifest in conversation patterns?**

## The Core Frame

A reflection that doesn't check for cognitive bias is just a summary. The 5 biases below are the most operationally relevant for in-conversation reflection — each is detectable from specific conversational signals + correctable with a specific next move.

## The 5 Biases

| Bias | Definition | Conversation signal | Corrective |
|---|---|---|---|
| **Confirmation** | Seeking evidence that supports the working hypothesis; ignoring counter-evidence | Cited evidence one-sided; counter-evidence dismissed or absent | Run a disconfirming-evidence pass |
| **Sunk cost** | Continuing because of past investment, not future expected value | "We've already invested X" / "too far along to change" | Re-frame: ignore past investment, compute future value from current state |
| **Anchoring** | Stuck on first option mentioned; alternatives compared against anchor rather than evaluated independently | Multiple options discussed but always against the first one | Re-evaluate each option on its own merits, blind to ordering |
| **Complexity bias** | Adding features, steps, safeguards without specific justification for each | Each layer added is plausible but cumulatively bloated | Force "why this specifically, not without it?" per layer |
| **Recency bias** | Over-weighting last few turns; older important context being ignored | Recent details cited; original goal forgotten | Re-read from turn 1, not just the tail |

## 1. Confirmation Bias

Wason (1960) demonstrated that people systematically seek confirming evidence over disconfirming. In conversation, this manifests as:

- **Selective citation:** "X supports our hypothesis" without checking for counter-cases
- **Asymmetric scrutiny:** confirming evidence accepted; disconfirming evidence questioned
- **Strawmanning alternatives:** weak versions of opposing positions cited

### Recognition in conversation

Look for: 3+ supporting examples cited with no counter-examples; phrases like "everything we've found supports..."; competing hypotheses absent or only weakly framed.

### Corrective move

Ask: "What would falsify this? What's the strongest counter-case we haven't engaged with?" Run a disconfirming-evidence search. The dossier skill's ≥30% disconfirming rule is this discipline operationalized.

## 2. Sunk Cost Fallacy

Arkes & Blumer (1985) showed people irrationally continue based on prior investment. In conversation:

- **"We're far enough in to..."** signals sunk-cost reasoning
- **"After all that work..."** — past effort treated as locked-in value
- **Switching cost weighted higher than continuation cost** without specific calculation

### Recognition in conversation

Look for: explicit references to past investment without future-value calculation; resistance to pivoting that's framed by "we've already X" rather than "the alternative isn't better."

### Corrective move

Force this reframe: "If we were starting fresh today, with current information, would we still choose this path?" If no → pivot. Past investment is irrelevant to future decisions.

## 3. Anchoring

Tversky & Kahneman (1974) demonstrated that initial estimates persist even when irrelevant. In conversation:

- **First option becomes the default frame** even when better alternatives emerge
- **"Compared to X..."** when X was the first option — alternatives evaluated relative to anchor, not absolutely
- **Range-bound thinking** around the anchor's neighborhood

### Recognition in conversation

Look for: multiple options surfaced but discussion keeps circling back to the first; alternatives framed as "modifications of X" rather than fundamentally different approaches.

### Corrective move

"Forget the first option. If you saw these alternatives fresh, which would you pick on its merits?" The blind-comparison technique decouples evaluation from anchoring.

## 4. Complexity Bias

The opposite of Occam's razor — adding layers because they sound rigorous, not because each is justified. In conversation:

- **Each layer plausible in isolation** — but cumulative complexity exceeds problem complexity
- **Safeguards / wrappers / fallbacks** added speculatively without specific failure mode
- **"What about..." additions** without "would dropping this break anything?" check

### Recognition in conversation

Look for: a feature/layer/check added without naming the specific failure it prevents; cumulative architecture growing turn-over-turn without consolidation.

### Corrective move

Per layer: "What specific failure does this prevent? What goes wrong if we drop it?" If answer is vague, drop it. The Karpathy-coder discipline in this repo (`engineering/karpathy-coder/`) is this corrective formalized.

## 5. Recency Bias

The last N turns dominate working memory; turns 1-5 fade. In conversation:

- **Original goal forgotten** — work moved on, original constraint dropped
- **Recent micro-decisions cited** as if they were core principles
- **Strategic context** (set early) supplanted by tactical context (set late)

### Recognition in conversation

Look for: framing that references "what we've been working on" without referencing "what we were trying to accomplish"; absence of the original goal statement when justifying current direction.

### Corrective move

Re-read from turn 1. State the original goal explicitly. Compare current direction to original goal. This is the discipline that distinguishes the reflect skill from a local-context summary.

## When Multiple Biases Are Detected

In long conversations, 2-3 biases often surface together. Pattern:

- **Confirmation + sunk cost** = "we're invested AND it's working" (resist pivoting even when alternatives are stronger)
- **Anchoring + complexity** = "the first idea, with N safeguards" (over-engineered version of first option)
- **Recency + complexity** = recent additions become core; original simple goal forgotten

Surface each bias separately. Don't conflate. Each has a different corrective.

## Operational Checklist (Per Reflection)

For each of the 5 biases:

- [ ] Scan conversation for signal patterns
- [ ] If detected: name the bias, cite specific conversation evidence (with turn numbers if possible), suggest the corrective
- [ ] If not detected: state explicitly that you checked and didn't find it (so user knows you didn't skip the check)

The 5-bias check is the most under-performed step in casual reflection. Doing it carefully is what separates real reflection from rationalizing the current path.

## Citations (7 sources)

1. **Tversky, A. & Kahneman, D., "Judgment under Uncertainty: Heuristics and Biases" — *Science* 185(4157), 1974, pp. 1124-1131.** Foundational paper. Source for anchoring + several other biases the skill checks. The 50-year-old methodology still defines how we recognize these in real reasoning.

2. **Kahneman, D., *Thinking, Fast and Slow* (FSG, 2011).** Synthesis of decades of bias research. Source for the System-1-vs-System-2 framing that justifies reflection as a deliberate System-2 intervention against System-1 bias.

3. **Wason, P. C., "On the failure to eliminate hypotheses in a conceptual task" — *Quarterly Journal of Experimental Psychology* 12(3), 1960.** Foundational confirmation bias paper. The "2-4-6 task" showed people systematically test confirming hypotheses.

4. **Arkes, H. R. & Blumer, C., "The psychology of sunk cost" — *Organizational Behavior and Human Decision Processes* 35(1), 1985.** Empirical paper on sunk cost. Source for the "ignore past investment in future decisions" corrective.

5. **Russo, J. E. & Schoemaker, P. J. H., *Decision Traps* (Doubleday, 1989).** Practitioner-oriented synthesis of decision biases. Source for the "blind-comparison" technique that counters anchoring.

6. **Tetlock, P., *Superforecasting* (Crown, 2015).** Empirical evidence that "active open-mindedness" (Tetlock's term) is the #1 trait of accurate forecasters. The reflect skill's bias-check discipline is an operationalization of this trait.

7. **Karpathy, A., "Software 2.0" + various blog posts on engineering discipline.** Source for the complexity-bias corrective ("what specific failure does each layer prevent?"). The Karpathy-coder skill in this repo formalizes this.

## references/conversation_reflection_practice.md (inlined)

# Conversation Reflection Practice — Schön's Discipline Applied

This reference answers exactly one decision: **what theoretical foundation grounds the reflect skill's discipline of re-reading the full conversation, running structured analysis, and ending with a directional recommendation?**

## The Core Frame

Donald Schön's *The Reflective Practitioner* (1983) distinguished two modes:

- **Reflection-in-action** — adjusting while doing (most everyday reflection)
- **Reflection-on-action** — stepping back to examine, after the fact

The reflect skill operationalizes **reflection-on-action** in mid-conversation. It pauses the in-flight task, re-reads what's been done, runs structured analysis, and emerges with a corrected direction.

This is harder than reflection-in-action because it requires:

1. **Breaking flow** — most users want to continue executing, not pause
2. **Re-reading from origin** — not just recent turns
3. **Honest output** — even when the user implicitly wants validation

## Why Re-Read Full Conversation (Not Just Recent)

The most common failure of casual reflection is **recency-bias reflection** — re-reading only the last 3-5 turns. This produces a summary, not a reflection.

True reflection requires re-reading from the **original goal**, because:

- The framing at turn 1 sets what counts as "on track"
- Drift is invisible from inside the drift (you don't notice you've moved until you compare to where you started)
- Recent context is often tactical; original context is strategic

Schön emphasized this in his discussion of "professional reflection" — the discipline is going back to the implicit framing that shaped the work, not just the recent moves.

## The 5-Dimension Framework Origin

The reflect skill's 5 dimensions (Macro, Gap, Reflective, Bias, Contextual) are an operationalization of several reflective-practice traditions:

| Dimension | Tradition |
|---|---|
| **Macro Perspective** | Schön's "frame analysis" — what frame is being used? Does it still serve? |
| **Gap Analysis** | Argyris & Schön's "double-loop learning" — what assumptions haven't been examined? |
| **Reflective Inquiry** | Kolb's experiential learning cycle — what new framing might serve better? |
| **Bias Check** | Kahneman/Tversky cognitive bias canon — what systematic errors might apply? |
| **Contextual Alignment** | Polanyi's tacit knowledge — what context is implicit and ignored? |

This synthesis isn't novel — it's what practiced reflection-on-action looks like. The skill's value is making it operational + repeatable.

## Reflection-in-Action vs Reflection-on-Action

| Mode | When | Purpose | The reflect skill |
|---|---|---|---|
| Reflection-in-action | While doing | Adjust mid-action | Not this — that's just normal Claude behavior |
| Reflection-on-action | After/pause | Re-examine direction | **This** — the skill is invoked explicitly to pause |

The skill's "stop directive" (halt the current thread) enforces this distinction. Continuing detail work while "reflecting on the side" collapses both modes and defeats the purpose.

## Why Closing Recommendation Is Mandatory

A reflection that ends with "consider your options" or "think about this more" has failed. Schön emphasized that reflection should produce **action-oriented insight** — the practitioner emerges with a clear next move, not more deliberation.

The Continue / Pivot / Pause structure forces this:

- **Continue** — explicit endorsement, with reasoning
- **Pivot to {X}** — explicit redirect, with target
- **Pause for {Q}** — explicit blocker, with question

Without one of these, the reflection produced introspection without resolution. That's a useful private activity but not a useful skill output.

## When NOT to Reflect

Reflection has costs:

- **Time** — full reflection takes attention
- **Flow disruption** — pausing breaks momentum
- **Risk of over-reflecting** — endless analysis without execution

The skill should NOT trigger:

- **On every implicit signal** — 10+ detail turns alone isn't enough; the user should be the one to choose
- **In short conversations** — no real context to reassess
- **As a default response** — "let me reflect first" should not become a stalling tactic

The skill is most valuable when used **sparingly and intentionally** — once or twice per substantial task, at strategic moments.

## The Honest-Output Discipline Connection

Reflective practice traditions emphasize **integrity** — the reflection produces what's actually there, not what the practitioner wants to find. Schön explicitly contrasted "espoused theory" (what we say we believe) with "theory-in-use" (what we actually do).

The reflect skill's honest-output discipline (no manufactured problems, no vague reassurance) is the same integrity principle. If the path is genuinely solid, the honest reflection says so with specific evidence. If the path has drifted, the honest reflection says so with specific evidence. The discipline doesn't distort findings to match expectations.

See [`honest_output_discipline.md`](honest_output_discipline.md) for the operational form.

## Operational Patterns

### Pattern 1: Quick reflection (good case)

Conversation is 8 turns in. User says "step back." Skill:

1. Halts current thread
2. Re-reads from turn 1
3. Runs 5-dimension analysis
4. Finds path is solid
5. Validates with specific reasoning + Continue

Total time: < 1 minute. Output: ~200-300 words.

### Pattern 2: Mid-drift reflection

Conversation is 15 turns in. User says "are we missing something?" Skill:

1. Halts current thread
2. Re-reads from turn 1
3. 5-dimension analysis surfaces sunk-cost bias + drift from original goal
4. Critiques with specific evidence
5. Recommends Pivot to specific direction

Total time: ~2 minutes. Output: ~400-600 words.

### Pattern 3: Thin-context reflection

User says "reflect" at turn 3 of a fresh conversation. Skill:

1. Halts
2. Re-reads — finds limited context
3. Asks Q1 (clarifying — what to reassess)
4. After answer, runs focused analysis
5. Recommendation per their focus

Total time: ~1-2 minutes (with user response). Output: shorter, focused.

## Anti-Patterns from Reflective Practice Literature

### "Endless reflection without action"

Kolb warned about getting stuck in the reflection phase of his learning cycle. Reflection without action becomes navel-gazing. The skill's mandatory closing recommendation prevents this.

### "Reflection as confirmation"

Argyris noted that practitioners often use reflection to confirm what they already believed. The bias check (Dimension 4) is specifically designed to counter this.

### "Reflection as performance"

Schön observed that some reflection is performed for audience rather than substance — "see, I'm being reflective!" The honest-output discipline rejects this.

### "Reflection on recent turns only"

Recency-bias reflection. Produces summary, not insight. The "re-read from original goal" requirement counters this.

## Citations (7 sources)

1. **Donald Schön, *The Reflective Practitioner* (Basic Books, 1983).** Foundational text. Source for the reflection-in-action vs reflection-on-action distinction, frame analysis, and the discipline of re-examining implicit frames.

2. **Schön, *Educating the Reflective Practitioner* (Jossey-Bass, 1987).** Schön's follow-up — operationalizes reflection-on-action for professional education. Source for the "halt and re-examine" discipline.

3. **Chris Argyris & Donald Schön, *Theory in Practice* (Jossey-Bass, 1974).** Source for the espoused-theory vs theory-in-use distinction that grounds the honest-output discipline. Argyris's "double-loop learning" is the foundation for the gap-analysis dimension.

4. **David Kolb, *Experiential Learning* (Prentice-Hall, 1984).** Source for the four-stage learning cycle (Concrete Experience → Reflective Observation → Abstract Conceptualization → Active Experimentation). The reflect skill operationalizes the second stage in conversation form.

5. **Michael Polanyi, *The Tacit Dimension* (Doubleday, 1966).** Source for the implicit-context-matters principle that grounds the Contextual Alignment dimension. Polanyi's "we know more than we can tell" justifies examining unstated context.

6. **Kahneman & Tversky cognitive bias canon (1972-onwards).** Source for the bias-check dimension. See `cognitive_bias_canon.md` for the full 5-bias treatment.

7. **Bret Victor, "Inventing on Principle" (talk, 2012) + "Up and Down the Ladder of Abstraction" (essay).** Source for the discipline of making thinking visible. Reflection outputs that cite specific conversation evidence make the reflector's reasoning visible; vague outputs hide it.

## references/honest_output_discipline.md (inlined)

# Honest Output Discipline — Why Manufactured Problems Are Worse Than Validation

This reference answers exactly one decision: **why does the reflect skill explicitly refuse to manufacture problems when the conversation is genuinely on track, and how does it deliver validation honestly?**

## The Core Rule

Reflection is supposed to surface issues. So there's pressure to find issues — even when none exist — because "found a problem" feels like the reflection did its job.

**This is wrong.** Manufactured problems are worse than honest validation because:

1. They waste the user's attention on non-issues
2. They erode trust in real future findings ("the last reflection invented problems; this one might too")
3. They reward the appearance of rigor over actual rigor

When the conversation is genuinely on track, the honest output is: **"This is solid because X. Continue."** With specific reasoning, not vague reassurance.

## The Two Failure Modes

### Failure 1: Manufactured Problems

> "I notice some potential drift in the conversation. We might want to consider whether the framing has shifted slightly. There could be implicit assumptions worth questioning."

This is vague pessimism. No specific evidence. No actionable correction. The reader can't tell whether the reflection found something real or padded the output.

### Failure 2: Vague Reassurance

> "Looks good! You're on the right track. Keep going."

This is vague optimism. Also no specific evidence. The reader can't tell whether the reflection actually re-read the conversation or just rubber-stamped it.

**Both failure modes are unhelpful for the same reason: they don't cite specific evidence.**

## Honest Validation (When Path Is Solid)

The correct shape:

> "Re-reading from the original goal at turn 3 — clarify the auth flow — the current direction is solid. Three specific reasons:
>
> First, the auth flow has been narrowed from generic OAuth to a specific Google + GitHub combination at turn 9, which matches your stated user base.
>
> Second, the bias check finds no anchoring (you explicitly considered passwordless at turn 11 and rejected it for reasons specific to your team's expertise).
>
> Third, the original goal connects directly to the current implementation — no drift detected.
>
> Continue."

This validation is honest because:

- **Cites specific evidence** (turn numbers, specific decisions)
- **Names what was checked** (drift, anchoring, goal-connection)
- **Reaches a clear conclusion** (Continue, not "looks good")
- **Doesn't pad** with manufactured concerns

## Honest Critique (When Path Has Drifted)

The correct shape:

> "Re-reading from the original goal at turn 3 — reduce onboarding friction — significant drift has occurred.
>
> At turn 3 the goal was reducing time-to-first-action. By turn 11 the focus shifted to a comprehensive feature flag system. The two are related (feature flags COULD reduce friction) but the conversation has been adding feature-flag complexity without re-checking whether feature flags are the right intervention for friction.
>
> The bias check surfaces complexity bias: each feature-flag layer added is plausible but cumulatively the system is more complex than the original problem warranted. The team is solving the feature-flag problem, not the friction problem.
>
> Pivot toward: revisit the original friction problem at turn 3. Three of the seven friction sources don't need feature flags at all — they need UI simplification. Drop the feature-flag work for those three. Keep feature flags only for the two friction sources where multiple paths legitimately need to be tested."

This critique is honest because:

- **Specific evidence** of drift (turn 3 vs turn 11)
- **Names the bias** that explains it
- **Recommends specific pivot** (not "consider alternatives")
- **States what to drop** (not just what to add)

## When Path Is Mixed

Some reflection outputs are genuinely mixed — parts on track, parts drifted. The honest shape acknowledges both:

> "Re-reading from turn 3 — the core direction is solid but two specific concerns have emerged.
>
> Solid: {evidence-anchored validation}. Continue this thread.
>
> Concern 1: {specific evidence-anchored concern with corrective}.
>
> Concern 2: {specific evidence-anchored concern with corrective}.
>
> Recommendation: continue the core direction but pause briefly to address concern 1 before continuing."

The structure mirrors reality. Don't force a single Continue/Pivot/Pause when the actual finding is mixed.

## Why This Discipline Matters

The reflect skill's value comes from **trust** — the user can trust that:

- When the skill says "Continue", the path is actually solid
- When the skill says "Pivot", there's actually drift worth correcting
- When the skill says "Pause for {Q}", the question is actually decision-critical

If the skill manufactures problems for the appearance of rigor, this trust erodes. The user starts discounting findings. Eventually, the skill becomes ceremony.

**Honest output is the entire value proposition.** Without it, reflection is theater.

## The Specific-Evidence Requirement

Every observation in a reflect output must cite specific conversation evidence:

| ❌ Vague | ✅ Specific |
|---|---|
| "Some assumptions might be worth questioning" | "At turn 7, the assumption that X requires Y was made without checking; that's the load-bearing assumption for the current direction" |
| "We might be missing alternatives" | "Two alternatives surfaced at turns 4 and 8 (A and B) were dismissed; A is worth revisiting because the dismissal reasoning was based on outdated info we updated at turn 12" |
| "The framing could be clearer" | "The original framing at turn 3 was 'reduce onboarding friction'. By turn 11 the working framing is 'build a feature flag system'. The two are connected but not equivalent." |

Vague observations let the reader interpret them charitably; specific observations force engagement. The discipline is asking "what evidence would you cite if challenged?" on every line.

## Anti-Patterns

### "Always find at least one problem"

The strongest form of manufactured-problems bias. Some reflections genuinely find nothing wrong. The honest output is "this is solid because X." Inventing a problem to demonstrate "the reflection worked" is the worst version of this.

### "Avoid being too critical"

Softening real findings to spare feelings. If the path has drifted, say so with evidence. The user can handle critique anchored in evidence; vague critique is what frustrates them.

### "Lead with reassurance, then critique"

Compliment-sandwich structure. Honest reflection states what's solid AND what's drifted in their actual proportions, not in a politeness-balanced ratio.

### "End with 'consider your options'"

Refuses to make a recommendation. The closing must be Continue / Pivot to specific X / Pause for specific Q. Telling the user "consider your options" is the same as not having reflected.

### "Cite biases without specific evidence"

"Watch for confirmation bias" without naming what the bias is operating on. Either find the specific evidence + name it, or state explicitly that you checked and didn't find this bias.

## Operational Checklist (Per Reflection)

- [ ] Every observation has specific conversation evidence (turn numbers or specific decision points)
- [ ] When validating: state specific reasons, not "looks good"
- [ ] When critiquing: state specific evidence + specific corrective, not "consider alternatives"
- [ ] When mixed: acknowledge mixed honestly; don't force single-verdict shape
- [ ] No manufactured problems for the appearance of rigor
- [ ] No vague reassurance for the appearance of approval
- [ ] Closing recommendation is specific (Continue why / Pivot to X / Pause for Q)

## Citations (7 sources)

1. **Steve Yegge, "Frankness over politeness" essays (various blog posts, ~2005-2015).** Source for the framing that vague optimism is worse than honest critique. Yegge's arguments for engineering culture apply directly to reflection-on-reasoning culture.

2. **Atul Gawande, *Better* (Holt, 2007).** Source for the discipline of stating findings with specific evidence. Gawande's medical-checklist work models how to communicate findings (good and bad) with specificity.

3. **Edwards Deming, *Out of the Crisis* (MIT Press, 1986).** Source for the "drive out fear" management principle that justifies honest critique over softened feedback. Deming's argument: organizations where critique is softened produce worse outcomes than ones where it's stated cleanly.

4. **Bertrand Russell, "The Will to Doubt" (essay, 1934).** Source for the philosophical case against vague reassurance. Russell argues that intellectual honesty requires stating uncertainty AND certainty with their actual evidence — neither over-stating nor under-stating either.

5. **Kim Scott, *Radical Candor* (St. Martin's, 2017).** Source for the "care personally + challenge directly" framing. Manufactured problems fail the "care personally" test (they waste the user's time); vague reassurance fails "challenge directly" (refuses to engage).

6. **Bret Victor, "Inventing on Principle" (talk + essays).** Source for the discipline of making thinking visible. Reflection outputs that cite specific evidence make the reflector's thinking visible; vague outputs hide it.

7. **The reflect skill's own anti-pattern list (megaprompt 02-reflect).** Source: explicit prohibition of "manufactured problems when things are actually fine" + "vague reassurance ('looks good!') instead of specific reasoning". The skill's design intent is direct anti-vagueness on both sides.

## scripts/bias_pattern_detector.py (inlined — save as bias_pattern_detector.py to run)

```python
#!/usr/bin/env python3
"""bias_pattern_detector.py — Scan conversation text for 5-bias signal patterns.

Stdlib-only. Scans a conversation transcript and flags patterns indicative
of each of the 5 cognitive biases (confirmation, sunk_cost, anchoring,
complexity, recency).

The detector is HEURISTIC. It surfaces candidate patterns; the reflect
skill's reasoning applies judgment on top.

NO LLM CALLS. Pure regex + counting.

Usage:
    python bias_pattern_detector.py --conversation /tmp/transcript.txt
    python bias_pattern_detector.py --conversation /tmp/transcript.txt --output json
    python bias_pattern_detector.py --sample
"""

import argparse
import json
import re
import sys
from pathlib import Path
from typing import Any, Dict, List


BIAS_PATTERNS = {
    "confirmation": {
        "supporting": [
            r"\bconfirms?\b",
            r"\bsupports?\b",
            r"\bas expected\b",
            r"\bproves?\b",
            r"\bverifies?\b",
        ],
        "counter_dismissal": [
            r"\bbut that doesn'?t apply\b",
            r"\bedge case\b",
            r"\bnot relevant here\b",
            r"\boutlier\b",
            r"\bexception\b",
        ],
    },
    "sunk_cost": [
        r"\bwe'?ve\s+(already\s+)?(invested|spent|put in)\b",
        r"\btoo far along\b",
        r"\btoo much work\b",
        r"\bafter all (that|this) work\b",
        r"\bwe'?re committed\b",
        r"\bcan'?t back out\b",
        r"\bdon'?t want to lose\b",
    ],
    "anchoring": [
        r"\bcompared to (the )?(first|original|initial)\b",
        r"\bvs (the )?first option\b",
        r"\bvariation of\b",
        r"\bmodification of\b",
        r"\bbuilding on the (first|original)\b",
        r"\bsticking with\b",
    ],
    "complexity": [
        r"\bwhat about\s+\w+",
        r"\bwe should also\b",
        r"\bwe need to handle\b",
        r"\badd (a|an)\s+\w+\s+(layer|wrapper|check|safeguard|fallback)\b",
        r"\bjust in case\b",
        r"\bfor robustness\b",
    ],
    "recency": [
        r"\bbased on what we'?ve been discussing\b",
        r"\brecently\s+\w+\b",
        r"\bjust now\b",
        r"\bthe last few\b",
    ],
}


SAMPLE_CONVERSATION = """User: I want to build a notification system for my SaaS app. Should support email + push + in-app.
Assistant: Great. Let's start with the data model — what events trigger notifications?
User: Mainly account changes, billing alerts, and team-mention notifications.
Assistant: OK, I'll propose a queue-based architecture with Redis + workers.
User: Sounds good. Can we also add a feature flag system for rollout?
Assistant: Yes, we can layer in feature flags. We should also add a rate limiter for safety.
User: What about retry logic for failed deliveries?
Assistant: Good point. Adding exponential backoff with jitter. We should also handle dead-letter queues.
User: What about a webhook system for third-party integrations?
Assistant: We can extend to webhooks. We should add HMAC signature verification just in case.
User: What about analytics tracking?
Assistant: Adding event analytics. We should also handle GDPR consent tracking for robustness.
User: We've invested a lot in this architecture already. What about adding a template system?
Assistant: We're far enough along that adding templates makes sense. Just sticking with the queue-based foundation.
User: Hmm, are we missing something? This feels complex.
"""


def detect_biases(conversation: str) -> Dict[str, Any]:
    results: Dict[str, Any] = {}

    # Confirmation: supporting cites count vs counter dismissal
    confirmation_data = BIAS_PATTERNS["confirmation"]
    supporting_count = sum(
        len(re.findall(p, conversation, re.IGNORECASE))
        for p in confirmation_data["supporting"]
    )
    dismissal_count = sum(
        len(re.findall(p, conversation, re.IGNORECASE))
        for p in confirmation_data["counter_dismissal"]
    )
    confirmation_signal = supporting_count >= 2 or dismissal_count >= 1
    results["confirmation"] = {
        "detected": confirmation_signal,
        "supporting_hits": supporting_count,
        "counter_dismissal_hits": dismissal_count,
        "rationale": (
            "Multiple confirming phrases + dismissed counter-evidence"
            if confirmation_signal else "No strong confirmation-bias signal"
        ),
    }

    for bias in ["sunk_cost", "anchoring", "complexity", "recency"]:
        patterns = BIAS_PATTERNS[bias]
        hits = []
        for p in patterns:
            matches = re.findall(p, conversation, re.IGNORECASE)
            if matches:
                hits.extend(matches)
        threshold = 2 if bias == "complexity" else 1
        detected = len(hits) >= threshold
        results[bias] = {
            "detected": detected,
            "hits": len(hits),
            "match_examples": hits[:3],
            "rationale": (
                f"Found {len(hits)} signal(s) (threshold: {threshold})"
                if detected else f"Found {len(hits)} signal(s), below threshold {threshold}"
            ),
        }

    detected_biases = [b for b, d in results.items() if d["detected"]]
    return {
        "biases_detected": detected_biases,
        "biases_clear": [b for b in results if b not in detected_biases],
        "details": results,
    }


def render_human(result: Dict[str, Any]) -> str:
    out: List[str] = []
    if result["biases_detected"]:
        out.append(f"⚠️  Potential biases detected ({len(result['biases_detected'])}):")
        for bias in result["biases_detected"]:
            d = result["details"][bias]
            out.append(f"")
            out.append(f"  [!] {bias.upper()}")
            out.append(f"      Rationale: {d['rationale']}")
            if "match_examples" in d and d["match_examples"]:
                out.append(f"      Example matches: {d['match_examples']}")
    else:
        out.append("[ok] No strong bias signals detected.")

    if result["biases_clear"]:
        out.append("")
        out.append("Biases checked but not detected:")
        for bias in result["biases_clear"]:
            out.append(f"  - {bias}")

    out.append("")
    out.append("Note: detector is HEURISTIC. Reflect skill's reasoning applies judgment on top.")
    return "\n".join(out)


def main(argv: List[str]) -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--conversation", help="Path to conversation transcript text file")
    parser.add_argument("--sample", action="store_true", help="Run on embedded sample (multi-bias scenario)")
    parser.add_argument("--output", choices=["human", "json"], default="human")
    args = parser.parse_args(argv)

    if args.sample:
        text = SAMPLE_CONVERSATION
    elif args.conversation:
        p = Path(args.conversation)
        if not p.exists():
            print(f"error: {args.conversation} not found", file=sys.stderr)
            return 2
        text = p.read_text(encoding="utf-8")
    else:
        parser.print_help()
        return 0

    result = detect_biases(text)
    if args.output == "json":
        print(json.dumps(result, indent=2))
    else:
        print(render_human(result))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
```

## scripts/conversation_depth_analyzer.py (inlined — save as conversation_depth_analyzer.py to run)

```python
#!/usr/bin/env python3
"""conversation_depth_analyzer.py — Detect implicit reflect-trigger signals.

Stdlib-only. Analyzes a conversation transcript and reports:

  - turn count (User: + Assistant: pairs)
  - detail-mode turns (turns dominated by implementation specifics)
  - frustration markers (signs of user stuck-ness)
  - dead-end signals (pivots within short span)
  - implicit-trigger verdict: whether the conversation matches reflect-skill auto-invocation criteria

The skill OFFERS reflection when implicit signals fire; it does NOT auto-invoke.

NO LLM CALLS. Pure regex + counting.

Usage:
    python conversation_depth_analyzer.py --conversation /tmp/transcript.txt
    python conversation_depth_analyzer.py --conversation /tmp/transcript.txt --output json
    python conversation_depth_analyzer.py --sample
"""

import argparse
import json
import re
import sys
from pathlib import Path
from typing import Any, Dict, List


TURN_RE = re.compile(r"^\s*(User|Assistant):\s*", re.MULTILINE)

DETAIL_MARKERS = [
    r"\bimplementation\b",
    r"\bcode\b",
    r"\bfunction\b",
    r"\bclass\b",
    r"\bvariable\b",
    r"\b(syntax|method|parameter|argument)\b",
    r"\bdebug\b",
    r"\berror\b",
    r"`[^`]+`",  # backtick-quoted code references
]

FRUSTRATION_MARKERS = [
    r"\b(ugh|argh|frustrated|stuck)\b",
    r"\bnot working\b",
    r"\bdoesn'?t work\b",
    r"\bgoing in circles\b",
    r"\bstill (broken|failing|wrong)\b",
    r"\bwhy isn'?t\b",
    r"\bthis is (weird|strange|odd|confusing)\b",
]

DEAD_END_MARKERS = [
    r"\bnope\b",
    r"\bthat didn'?t work\b",
    r"\b(let's|let me) try (something|a) (else|different)\b",
    r"\bback to\b",
    r"\bnever mind\b",
    r"\bscratch that\b",
]


def count_turns(text: str) -> Dict[str, int]:
    matches = TURN_RE.findall(text)
    user_turns = sum(1 for m in matches if m == "User")
    assistant_turns = sum(1 for m in matches if m == "Assistant")
    return {
        "total_turns": len(matches),
        "user_turns": user_turns,
        "assistant_turns": assistant_turns,
    }


def count_pattern_hits(text: str, patterns: List[str]) -> int:
    return sum(len(re.findall(p, text, re.IGNORECASE)) for p in patterns)


def detect_detail_mode_run(text: str) -> int:
    """Count consecutive turns that have detail markers but no strategic check-in."""
    blocks = TURN_RE.split(text)
    consecutive_detail = 0
    max_consecutive = 0
    for block in blocks:
        if not block.strip():
            continue
        if any(re.search(p, block, re.IGNORECASE) for p in DETAIL_MARKERS):
            consecutive_detail += 1
            max_consecutive = max(max_consecutive, consecutive_detail)
        else:
            consecutive_detail = 0
    return max_consecutive


def analyze(text: str) -> Dict[str, Any]:
    turns = count_turns(text)
    detail_mode_max = detect_detail_mode_run(text)
    frustration_count = count_pattern_hits(text, FRUSTRATION_MARKERS)
    dead_end_count = count_pattern_hits(text, DEAD_END_MARKERS)

    signals: List[str] = []
    if detail_mode_max >= 5:
        signals.append(f"Detail-mode run of {detail_mode_max} consecutive turns")
    if turns["total_turns"] >= 20:
        signals.append(f"Long conversation: {turns['total_turns']} turns total")
    if frustration_count >= 2:
        signals.append(f"Frustration markers: {frustration_count} occurrences")
    if dead_end_count >= 2:
        signals.append(f"Dead-end / pivot markers: {dead_end_count} occurrences")

    should_offer_reflect = len(signals) >= 2 or detail_mode_max >= 10

    return {
        "turns": turns,
        "max_consecutive_detail_turns": detail_mode_max,
        "frustration_hits": frustration_count,
        "dead_end_hits": dead_end_count,
        "trigger_signals": signals,
        "implicit_trigger_verdict": (
            "OFFER_REFLECT" if should_offer_reflect else "NO_TRIGGER"
        ),
        "note": (
            "Skill should OFFER reflection (ask user if they want to step back), not auto-invoke"
            if should_offer_reflect
            else "No implicit trigger signal — only explicit phrases should invoke"
        ),
    }


SAMPLE_CONVERSATION = """User: Help me implement a sorting function.
Assistant: Sure. What language and what type of data?
User: Python, sorting a list of dicts by 'name' key.
Assistant: Here's the basic syntax: `sorted(items, key=lambda x: x['name'])`
User: That doesn't work — getting a TypeError.
Assistant: Can you share the exact error? Maybe some items don't have 'name'.
User: Ugh, still broken. Same error.
Assistant: Try adding a default: `key=lambda x: x.get('name', '')`.
User: Nope, that didn't work either. Different error now: KeyError on 'name'.
Assistant: That's strange. Let me look at your input data.
User: Frustrated. Let's try something else.
Assistant: OK let me reconsider. Are you sure the data is a list of dicts?
User: I think so. It's coming from an API.
Assistant: Let me check the API response shape. Add `print(type(items[0]))` first.
User: It's a string, not a dict.
Assistant: That's the issue. The API returns JSON strings; you need to parse them first.
User: This is weird, why isn't this working from the start?
Assistant: Let's go back to the data shape question first.
User: Going in circles. I'm stuck.
"""


def render_human(result: Dict[str, Any]) -> str:
    out: List[str] = []
    t = result["turns"]
    out.append(f"Conversation depth analysis:")
    out.append(f"  Total turns:                   {t['total_turns']}  (user: {t['user_turns']}, assistant: {t['assistant_turns']})")
    out.append(f"  Max consecutive detail turns:  {result['max_consecutive_detail_turns']}")
    out.append(f"  Frustration markers:           {result['frustration_hits']}")
    out.append(f"  Dead-end / pivot markers:      {result['dead_end_hits']}")
    out.append("")
    out.append(f"Implicit-trigger verdict: {result['implicit_trigger_verdict']}")
    if result["trigger_signals"]:
        out.append("Signals detected:")
        for s in result["trigger_signals"]:
            out.append(f"  - {s}")
    out.append("")
    out.append(result["note"])
    return "\n".join(out)


def main(argv: List[str]) -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--conversation", help="Path to conversation transcript text file")
    parser.add_argument("--sample", action="store_true", help="Run on embedded sample (stuck-debugging scenario)")
    parser.add_argument("--output", choices=["human", "json"], default="human")
    args = parser.parse_args(argv)

    if args.sample:
        text = SAMPLE_CONVERSATION
    elif args.conversation:
        p = Path(args.conversation)
        if not p.exists():
            print(f"error: {args.conversation} not found", file=sys.stderr)
            return 2
        text = p.read_text(encoding="utf-8")
    else:
        parser.print_help()
        return 0

    result = analyze(text)
    if args.output == "json":
        print(json.dumps(result, indent=2))
    else:
        print(render_human(result))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
```

## scripts/directional_recommendation_validator.py (inlined — save as directional_recommendation_validator.py to run)

```python
#!/usr/bin/env python3
"""directional_recommendation_validator.py — Verify reflect output ends with discipline.

Stdlib-only. Validates that a reflect-skill output:

  1. Ends with a directional recommendation: Continue / Pivot / Pause
  2. The recommendation is SPECIFIC (not vague)
  3. Uses flowing prose (no markdown headers or bullet lists in the body)
  4. Cites specific evidence (turn references, specific decision points)
  5. Doesn't include manufactured-problem language without specific evidence

Outputs PASS / WARN / FAIL with rule-by-rule findings.

NO LLM CALLS. Pure regex + heuristic detection.

Usage:
    python directional_recommendation_validator.py --output /tmp/reflect_output.txt
    python directional_recommendation_validator.py --sample-pass
    python directional_recommendation_validator.py --sample-fail
"""

import argparse
import json
import re
import sys
from pathlib import Path
from typing import Any, Dict, List


RECOMMENDATION_PATTERNS = {
    "continue": [
        r"\bcontinue\b\.?\s*$",
        r"\bcontinue\s+(this|the)\s",
        r"\bkeep\s+going\b",
        r"\bstay\s+(on|with)\s+this\b",
        r"\bproceed\b",
    ],
    "pivot": [
        r"\bpivot\s+(to|toward|away from)\b",
        r"\bchange\s+(direction|course|approach)\b",
        r"\bredirect\b",
        r"\bswitch\s+to\b",
    ],
    "pause": [
        r"\bpause\s+(for|to|until)\b",
        r"\bstop\s+(to|and)\s+(answer|consider|address)\b",
        r"\bhalt\s+(for|to|until)\b",
        r"\bwait\s+(to|until|for)\s+(answer|resolve|clarify)\b",
    ],
}

VAGUE_REASSURANCE_PATTERNS = [
    r"\blooks good\b",
    r"\bon the right track\b",
    r"\bseems fine\b",
    r"\bnothing major\b",
    r"\bnot too bad\b",
    r"\bgenerally okay\b",
]

MANUFACTURED_PROBLEM_HEDGES = [
    r"\bmight be worth\b",
    r"\bcould consider\b",
    r"\bperhaps reconsider\b",
    r"\bsome (drift|issues?) (potentially|might)\b",
    r"\bworth questioning\b",
    r"\bsome assumptions\b",
]

HEADER_PATTERNS = [
    r"^#+\s",
    r"^\*\*[A-Z][^*]+\*\*\s*$",
    r"^[A-Z][A-Z ]+:\s*$",
]

BULLET_PATTERNS = [
    r"^\s*[-*+]\s",
    r"^\s*\d+\.\s",
]

EVIDENCE_PATTERNS = [
    r"\b(turn|message|line)\s+\d+\b",
    r"\bat\s+turn\s+\d+\b",
    r"\bin\s+(turn|message)\s+\d+\b",
    r"\bin\s+the\s+(first|second|third|fourth|fifth|earlier|later)\s+(turn|message|exchange)\b",
    r"\boriginal\s+(goal|frame|framing)\b",
    r"\bat\s+the\s+(start|beginning|outset)\b",
]


def validate(output: str) -> Dict[str, Any]:
    findings: List[Dict[str, str]] = []

    def add(rule: str, level: str, message: str) -> None:
        findings.append({"rule": rule, "level": level, "message": message})

    # Rule 1: Closing recommendation present
    output_lower = output.lower()
    last_chunk = output[-400:]
    last_chunk_lower = last_chunk.lower()
    detected_recommendation = None
    for rec_type, patterns in RECOMMENDATION_PATTERNS.items():
        for p in patterns:
            if re.search(p, last_chunk_lower, re.IGNORECASE):
                detected_recommendation = rec_type
                break
        if detected_recommendation:
            break

    if detected_recommendation:
        add("closing-recommendation", "PASS", f"Detected '{detected_recommendation}' recommendation in closing.")
    else:
        add("closing-recommendation", "FAIL", "No Continue / Pivot / Pause recommendation detected in closing 400 chars.")

    # Rule 2: Vague reassurance
    vague_hits = sum(1 for p in VAGUE_REASSURANCE_PATTERNS if re.search(p, output_lower, re.IGNORECASE))
    if vague_hits >= 2:
        add("vague-reassurance", "FAIL", f"Output contains {vague_hits} vague-reassurance phrases. Replace with specific reasoning.")
    elif vague_hits == 1:
        add("vague-reassurance", "WARN", f"Output contains 1 vague phrase. Consider replacing with specific reasoning.")
    else:
        add("vague-reassurance", "PASS", "No vague-reassurance phrases detected.")

    # Rule 3: Manufactured-problem hedging
    hedge_hits = sum(1 for p in MANUFACTURED_PROBLEM_HEDGES if re.search(p, output_lower, re.IGNORECASE))
    if hedge_hits >= 3:
        add("manufactured-problems", "WARN", f"{hedge_hits} hedge phrases detected ('might be worth', 'could consider', etc.). Verify each cites specific evidence.")
    elif hedge_hits >= 1:
        add("manufactured-problems", "PASS", f"{hedge_hits} hedge phrase(s). Verify each cites specific evidence.")
    else:
        add("manufactured-problems", "PASS", "No manufactured-problem hedge phrases.")

    # Rule 4: Headers detection (should NOT be present)
    header_count = 0
    for p in HEADER_PATTERNS:
        header_count += len(re.findall(p, output, re.MULTILINE))
    if header_count >= 2:
        add("no-headers", "FAIL", f"Output contains {header_count} headers. Reflect output should be flowing prose, no headers.")
    elif header_count == 1:
        add("no-headers", "WARN", "One header detected. Verify it's part of a quote, not output structure.")
    else:
        add("no-headers", "PASS", "No headers in output (flowing prose confirmed).")

    # Rule 5: Bullet lists detection (should NOT be present in main body)
    bullet_count = 0
    for p in BULLET_PATTERNS:
        bullet_count += len(re.findall(p, output, re.MULTILINE))
    if bullet_count >= 3:
        add("no-bullets", "FAIL", f"Output contains {bullet_count} bullet-list items. Reflect output should be flowing prose.")
    elif bullet_count >= 1:
        add("no-bullets", "WARN", f"{bullet_count} bullet items detected. Verify these are part of a recommendation list, not body structure.")
    else:
        add("no-bullets", "PASS", "No bullet lists in output (flowing prose confirmed).")

    # Rule 6: Specific evidence references
    evidence_count = sum(len(re.findall(p, output_lower, re.IGNORECASE)) for p in EVIDENCE_PATTERNS)
    if evidence_count >= 3:
        add("specific-evidence", "PASS", f"{evidence_count} specific evidence references (turn numbers, original goal, etc.).")
    elif evidence_count >= 1:
        add("specific-evidence", "WARN", f"Only {evidence_count} specific evidence reference(s). Consider adding more for anchoring.")
    else:
        add("specific-evidence", "FAIL", "No specific evidence references (turn numbers, original goal anchors). Output is too vague.")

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


SAMPLE_PASS_OUTPUT = """Re-reading from the original goal at turn 3 — clarify the auth flow — the current direction is solid. Three specific reasons.

First, the auth flow has been narrowed from generic OAuth to a specific Google plus GitHub combination at turn 9, which matches the user base stated at turn 3. The narrowing is principled, not arbitrary.

Second, the bias check finds no anchoring — passwordless authentication was explicitly considered at turn 11 and rejected for reasons specific to the team's expertise. The rejection cites evidence (team has not deployed magic-link systems before) rather than dismissing the alternative without engagement.

Third, the original goal at turn 3 connects directly to the current implementation work at turns 14-18. No drift has occurred. Recent decisions (rate limiting at turn 16, session storage at turn 17) are tactical refinements within the original strategic frame, not shifts away from it.

Continue.
"""

SAMPLE_FAIL_OUTPUT = """## Reflection

Some things to consider:

- The conversation might be drifting
- We could potentially reconsider some assumptions
- Some aspects look good

Looks good overall! On the right track.
"""


def render_human(result: Dict[str, Any]) -> str:
    out: List[str] = []
    out.append(f"Reflect-output validation verdict: {result['verdict']}")
    c = result["counts"]
    out.append(f"  PASS: {c['PASS']}  WARN: {c['WARN']}  FAIL: {c['FAIL']}")
    out.append("")
    out.append("Findings:")
    for f in result["findings"]:
        marker = {"PASS": "[ok]", "WARN": "[warn]", "FAIL": "[FAIL]"}[f["level"]]
        out.append(f"  {marker} {f['rule']}: {f['message']}")
    return "\n".join(out)


def main(argv: List[str]) -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--output", help="Path to reflect-skill output text file")
    parser.add_argument("--sample-pass", action="store_true", help="Validate embedded honest validation sample")
    parser.add_argument("--sample-fail", action="store_true", help="Validate embedded vague-reassurance sample")
    parser.add_argument("--output-format", choices=["human", "json"], default="human")
    args = parser.parse_args(argv)

    if args.sample_pass:
        text = SAMPLE_PASS_OUTPUT
    elif args.sample_fail:
        text = SAMPLE_FAIL_OUTPUT
    elif args.output:
        p = Path(args.output)
        if not p.exists():
            print(f"error: {args.output} not found", file=sys.stderr)
            return 2
        text = p.read_text(encoding="utf-8")
    else:
        parser.print_help()
        return 0

    result = validate(text)
    if args.output_format == "json":
        print(json.dumps(result, indent=2))
    else:
        print(render_human(result))
    return 0 if result["verdict"] != "FAIL" else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
```
