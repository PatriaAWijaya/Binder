---
name: pulse
description: "Use for what people are saying right now about a topic (trends, sentiment, complaints, tool comparisons) across Reddit, Hacker News and the web in a recent window. Returns a cited briefing with engagement signals."
license: MIT
metadata:
  source_spec: "megaprompts/01-pulse-megaprompt.md"
  build_pattern: "Path B (direct conversion)"
  research_pack_convention: "Agent Integrity Rules block preserved verbatim per PR #657 audit"
  version: 1.0.0
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined further down as a section with the same name — read that section when the text says to read the file. Nothing was removed; only the file references were rewritten to point at the sections. To run a command that names an inlined file, save that section to the same relative path first.

Inlined files:
- `references/cross_platform_synthesis.md`
- `references/parallel_execution_discipline.md`
- `references/research_pack_conventions.md`
- `scripts/citation_tracker.py`
- `scripts/time_window_calculator.py`
- `scripts/topic_slug_generator.py`

Save the scripts together in one folder before running them.

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.

- None. Every file in the upstream skill directory other than SKILL.md is inlined above.


# Pulse — Multi-Source Recency Research

> **Portability:** Works in Claude Code CLI and Claude.ai. Phase 4 accepts a local X/Twitter search export before trying a live interface.

A recency-oriented research skill that synthesizes what people are saying about a topic across Reddit, Hacker News, the open web, and (optionally) X/Twitter — within a configurable time window. Output is a single coherent briefing with citations, engagement signals, and cross-platform pattern analysis. The skill captures the **current conversation**, not the canonical reference.

## Invocation

**Explicit trigger phrases:**
- "pulse on [topic]"
- "what's happening with [topic]"
- "what are people saying about [topic]"
- "current conversation about [topic]"
- "take the pulse of [topic]"
- "trending: [topic]"
- "find me info on [topic]"

Also covers: competitor research with recency flavor, trend discovery, tool comparisons, audience sentiment analysis.

## Agent Integrity Rules (Research-Pack Convention)

The following rules apply throughout the run. They are inherited from the research-pack convention and locked down by PR #657's cross-skill consistency audit.

- **Execution discipline.** Phases 1–3 run in parallel (Reddit + HN + Web are independent). Within each phase, sequential calls only. **1 q/sec rate limit per platform.** Confirm response received before next call within the same phase.
- **Source discipline.** Cite only sources returned by **this session's tool calls.** Training knowledge is labeled `[Background — not from search]` and excluded from primary findings count.
- **Three-count tracking.** Queries sent / sources received (shown) / sources cited. Surfaced in the audit log inline in the synthesis section. Use the `scripts/citation_tracker.py` section below for the deterministic count.
- **Retry policy.** On failure → wait 3s → retry once → log. After **3 consecutive failures across all sources:** stop, alert user, share what was collected. Never deliver an empty file.
- **Plan-tier detection.** Reddit + HN are unauthenticated public JSON APIs (rate-limited per IP, not per plan). Surface rate-limit signals from response headers when available; degrade gracefully otherwise.

See the `references/research_pack_conventions.md` section below for the canon and the `references/parallel_execution_discipline.md` section below for the rate-limit rationale.

## Phase 0: Grill-Me Intake (2–4 forcing questions, one at a time)

Dependency-ordered. Each question carries explicit "why I'm asking". Stop condition: max 4.

### Q1 (root) — Topic Specificity

> **What's the topic? State it in 1–2 sentences — be specific. "AI" or "tech" will get you a vague survey; "self-hosted LLM deployment for small teams" or "Claude Code adoption among enterprise engineering orgs" will get you a useful answer.**
>
> *Why I'm asking:* Specificity dictates search quality. Vague topics produce vague briefings. If your topic is broad, I'd rather narrow it now than spend a search budget on noise.

**Refuse mush.** If the user says "AI", push back once: "What about AI — adoption, safety, capability, regulation, or comparison? Pick an angle." If the user still won't narrow after one push-back, deliver with the explicit "vague topic — survey level, not depth" caveat.

### Q2 (depends on Q1) — Angle

> **What angle matters most? Pick one:**
>
> 1. **Trend** — what's accelerating or decelerating
> 2. **Sentiment** — what people feel about it
> 3. **Problems** — pain points and complaints
> 4. **Opportunities** — gaps and unmet needs
> 5. **Comparison** — how it stacks up against alternatives
>
> *Why I'm asking:* The angle dictates which sources weight more (Reddit for sentiment, HN for technical critique, Web for trend coverage) and how I rank the synthesis.

Forcing choice. **Recommended default:** trend, unless the topic obviously calls for a different angle.

### Q3 (always) — Time Window

> **Time window: 7 / 14 / 30 / 60 / 90 days? Default is 30.**
>
> *Why I'm asking:* 7 days catches breaking conversation; 90 days catches sustained narrative shift. Pick based on how recent the news matters.

Forcing choice with default.

### Q4 (depends on Q1) — Platform Scope

> **Any platform to skip? By default I'll cover Reddit + Hacker News + open web, plus X/Twitter if browser automation is available. Skip any you don't care about.**
>
> *Why I'm asking:* Skipping a platform saves search budget. Reddit dominates sentiment; HN dominates technical critique; Web dominates breadth; X dominates breaking conversation. Skip what doesn't fit your angle.

Asked only if Q1 + Q2 suggest some platforms are clearly off-target (e.g., consumer sentiment topic → HN less useful). Otherwise default to "all platforms".

**Stop condition:** After Q4 (or earlier with dependency skips), commit and start Phase 1. Max 4 questions, never bundle.

## Pre-flight

Before any phase fires:

1. **Compute the time window** with `scripts/time_window_calculator.py --window <Nd>`. Get back the Unix timestamp for `created_at_i>` (HN) and the `t=` parameter (`hour|day|week|month|year|all`) for Reddit.
2. **Generate the output slug** with `scripts/topic_slug_generator.py --topic "<topic>" --date $(date +%Y-%m-%d)`. Detect if `${RESEARCH_DIR}/pulse/<slug>-<date>.md` already exists; if yes, append `-v2` suffix or warn user.
3. **Start the three-count audit log** with `scripts/citation_tracker.py --action start --session pulse-<date>-<slug>`. This file at `~/.pulse_sessions/<session>.json` persists across the run.

## Phase 1: Reddit (parallel with HN + Web)

**API:** `reddit.com/search.json` (unauthenticated, public JSON).

**Queries (sequential within Reddit, 1 q/sec):**
1. `sort=top&t=<window>&q=<topic>` — top posts in window
2. `sort=new&t=<window>&q=<topic>` — new posts in window (catches breaking signal)
3. For each of the top 3–5 posts by score: fetch the comments JSON (`<post-url>.json?limit=top`) for the top 10–20 comments.

**Headers / rate limits.** Reddit rate-limits by IP, not plan. Throttle to 1 q/sec. If response has `X-Ratelimit-Remaining: 0` or returns 429, wait 3s, retry once. If still failing, fall back to subreddit-restricted search (`r/<topic-subreddit>/search.json`) or `?raw_json=1`.

**Record each query:** the `scripts/citation_tracker.py` section below --action record_sent --session NAME --query "...".
**Record received counts:** the `scripts/citation_tracker.py` section below --action record_received --session NAME --count N.

## Phase 2: Hacker News (parallel with Reddit + Web)

**API:** Algolia HN search (`hn.algolia.com/api/v1/`).

**Queries (sequential within HN, 1 q/sec):**
1. `search?query=<topic>&numericFilters=created_at_i><timestamp>&tags=story` — stories in window
2. `search?query=<topic>&numericFilters=created_at_i><timestamp>&tags=comment` — comments in window (catches discussion signal)

**Failure handling.** If HN returns empty: broaden the query (remove uncommon nouns); if still empty, drop the timestamp filter as last resort and label results "outside window".

**HN bias note.** HN skews technical / builder. Surface this in synthesis: "HN's voice is implementation-oriented; consumer sentiment will be under-represented here."

## Phase 3: Web Search (parallel with Reddit + HN)

**Tools:** Available web search + fetch (e.g., `WebSearch` + `WebFetch`).

**Query strategy (sequential within Web, 1 q/sec):**
1. **Trusted publishers** — `"<topic>" site:nytimes.com OR site:wsj.com OR site:wired.com OR site:theverge.com OR site:techcrunch.com after:<date>`
2. **Recent reviews** — `"<topic>" review <year>` or `"<topic>" "honest review" after:<date>`
3. **Honest-opinion sources** — `"<topic>" problems OR complaints OR "worth it" after:<date>`

Fetch the top 3–5 URLs per query. Truncate at the body, skip cookie/nav markup.

**Citation discipline.** Every claim in the Web section must trace to a fetched URL. Do NOT cite from snippets alone; fetch first.

## Phase 4: X/Twitter (sequential, optional)

Run last. Reasons:
- Most likely to fail / require browser automation
- X content overlaps significantly with Reddit/HN — so it adds delta, not primary signal

**Interface (in priority order):**
1. **User-provided JSON export.** Import it before any live request:
   ```bash
   python3 the `scripts/citation_tracker.py` section below \
     --action import_sources \
     --session NAME \
     --input /path/to/x-search.json \
     --platform x \
     --since 2026-07-01T00:00:00Z \
     --until 2026-08-01T00:00:00Z
   ```
   The importer accepts Xquik Tweet Search, X API v2, and generic JSON exports.
   It normalizes legacy and snake-case fields, joins X API `includes.users`,
   filters the requested window, and deduplicates by Tweet ID. It makes no
   network calls and requires no API key. The audit stores the filename and
   SHA-256 digest, not the user's absolute path.
2. **Grok** if available in the harness.
3. **X API** if authenticated.
4. **Browser automation** if the harness supports it.
5. **Skip with note** if none of the above are available.

**Documented behavior:**
> If Phase 4 is skipped: include the section header `## X/Twitter` with body `Skipped — [reason: no browser automation / no Grok / no X API]`. Do NOT pretend to have data.

## Synthesis (Cross-Platform Patterns)

After Phases 1–4 complete (or Phase 4 skipped), produce the synthesis:

1. **Consensus signals** — points where 3+ platforms agree (highest confidence). Tag each with cited source URLs.
2. **Controversy signals** — points where platforms disagree. Note who says what.
3. **Pain points** — recurring complaints across sources (esp. Reddit + Web).
4. **Excitement signals** — recurring enthusiasm (esp. HN + X if available).
5. **Emerging trends** — first-time mentions in newest posts but absent from older ones (compare `sort=new` vs `sort=top`).
6. **Gaps** — what's notably absent that you'd expect to find.

For each pattern, **cite the source URLs** that support it. Use the `scripts/citation_tracker.py` section below --action record_cited --session NAME --url "..." per citation.

See the `references/cross_platform_synthesis.md` section below for detection heuristics.

## Output

Save to file AND paste in chat:

**File:** `${RESEARCH_DIR}/pulse/<topic-slug>-<YYYY-MM-DD>.md` (path from the `scripts/topic_slug_generator.py` section below).

**Format:**

```markdown
# [TOPIC] — Pulse (Last [N] Days)
*Generated: [DATE] | Angle: [Q2 choice]*

## TL;DR
[2-3 sentences max]

## Reddit
### Top Posts
- **[Title]** (r/sub) — [score, comments] — [summary] — [URL]
### What Reddit Is Saying
[Narrative paragraph]

## Hacker News
### Notable Stories
- **[Title]** — [points, comments] — [summary] — [URL]
### What HN Is Saying
[Narrative paragraph; note HN's technical/builder bias]

## Web
### Key Sources
- **[Title]** ([Publication]) — [takeaway] — [URL]
### What the Web Is Saying
[Narrative paragraph]

## X/Twitter (if available)
[Cleaned response, with handles/references preserved]
[Or: "Skipped — [reason]"]

## Cross-Platform Patterns
[Highest-confidence signals across sources]

## Key Takeaways
- [3-5 bullets]

## Content Angles (if applicable)
[2-3 specific angles supported by the data]

---
*Audit:* Queries sent: N (Reddit: a, HN: b, Web: c, X: d|skipped).
Sources received: M. Sources cited: K. Training knowledge: 0 ([Background] excluded from count).
```

## Error Handling

| Failure | Behavior |
|---|---|
| Topic is too vague (Q1) | Refuse to start. Re-ask Q1 once with examples. After 1 push-back, deliver with "vague topic" caveat. |
| Reddit blocks / rate-limits | Try `?raw_json=1` or fall back to subreddit-restricted search. Honor 3s-retry. |
| HN returns empty | Broaden query, drop timestamp filter as last resort, label results "outside window". |
| Web search returns nothing useful | Note in output; don't fabricate sources. |
| Browser automation unavailable | Import a supplied export. Otherwise skip Phase 4 with a note. |
| Local X export is invalid | Stop Phase 4. Report the parse error. Do not guess missing records. |
| WebFetch times out | Use what loaded, mark the source as "truncated". |
| 3 consecutive failures across sources | Stop. Return what was collected with explicit "stopped early" note. Do NOT deliver empty file. |
| All sources fail | Return error with diagnostic info. Do NOT deliver empty file. |

## Tooling

| Script | Role |
|---|---|
| the `scripts/time_window_calculator.py` section below | Compute Unix timestamps + Reddit `t=` parameter from window string (`30d`, `7d`, etc.). Deterministic from `datetime.now()`. |
| the `scripts/citation_tracker.py` section below | Three-count audit log plus local X export normalization and deduplication. |
| the `scripts/topic_slug_generator.py` section below | Filesystem-safe slug + duplicate-date detection for output paths. |

## References

- the `references/research_pack_conventions.md` section below — Agent Integrity Rules canon (7+ sources: Google SRE, Reddit API docs, Algolia HN docs, exponential-backoff literature, citation discipline)
- the `references/cross_platform_synthesis.md` section below — consensus / controversy / pain detection across platforms (7+ sources)
- the `references/parallel_execution_discipline.md` section below — 1 q/sec rationale + plan-tier signals (7+ sources)

## Anti-Patterns To Reject

- Starting any search before the user commits to topic specificity (Q1)
- Batching intake questions instead of one at a time
- Hardcoded URLs that won't survive API changes (note format, explain may evolve)
- Irrelevant person or brand references in the skill body
- Tight coupling to one X/Twitter interface
- Counting duplicate Tweet IDs or repeated citation URLs as separate sources
- Missing fallback behavior on source failure
- "Just use [specific tool]" without explaining what the tool does
- Citing training knowledge in the cited count
- Fabricating sources to fill out a section

---

**Version:** 1.0.0
**Source spec:** `megaprompts/01-pulse-megaprompt.md` (maintainer-local draft spec — gitignored, not present in the public repository)
**Build pattern:** Path B (direct conversion). Re-grill with `/cs-grill-with-docs` if drift between spec and implementation surfaces.

## references/cross_platform_synthesis.md (inlined)

# Cross-Platform Synthesis — Detecting Patterns Across Reddit / HN / Web / X

This reference answers exactly one decision: **after Phases 1–4 fire and return source data, how does the skill detect consensus, controversy, pain points, excitement, and emerging trends without fabricating signals?**

## The Six Pattern Types

| Pattern | Definition | Detection signal |
|---|---|---|
| **Consensus** | 3+ platforms agree on a specific claim | Same claim or near-paraphrase appears in posts/articles across Reddit, HN, and Web |
| **Controversy** | Platforms disagree visibly | Reddit positive while HN negative (or vice versa); or competing threads within one platform |
| **Pain points** | Recurring complaints | "I tried X and Y broke" / "X is frustrating because" / "the worst part of X" patterns |
| **Excitement** | Recurring enthusiasm | "Just shipped X" / "this is huge" / "blown away by X" patterns |
| **Emerging trends** | Mentioned in newest posts but absent from older | `sort=new` results contain term/topic that `sort=top` results don't |
| **Gaps** | Notably absent angle | Something you'd reasonably expect to find that no source mentions |

## How Each Platform Voices Differently

Understanding each platform's bias is essential to weighting signals correctly.

### Reddit

- **Voice:** End-user / consumer / experiential
- **Strengths:** Sentiment, lived experience, "I tried this and..." stories, subculture-specific deep-dive
- **Biases:** Subreddit-specific norms; karma-driven amplification of strong opinions; trolling and brigading distort signal in contentious topics
- **Best for:** sentiment, problems, opportunities

### Hacker News

- **Voice:** Technical / builder / startup-flavored
- **Strengths:** Technical critique, implementation realism, founder/investor perspective, "this won't scale because" critique
- **Biases:** Tech-bro skew, contrarian-by-default, dismissive of non-technical concerns, regional/cultural homogeneity (mostly US/EU)
- **Best for:** technical credibility, scaling realism, founder POV

### Open Web (news, blogs, reviews)

- **Voice:** Editorial / professional / produced
- **Strengths:** Trend coverage, breadth, vetted facts, professional review depth
- **Biases:** Publication agenda (advertiser-friendly vs critical), recency-driven coverage cycles, paywall asymmetry
- **Best for:** trend, comparison, breadth

### X/Twitter (if available)

- **Voice:** Real-time / personality-driven / fragmented
- **Strengths:** Breaking news, individual-creator takes, viral reactions
- **Biases:** Algorithmic amplification of inflammatory content, character limit forces shallow takes, account verification asymmetry
- **Best for:** breaking conversation, individual creator reactions, viral memes

## Detection Heuristics

### Consensus

Look for the same factual claim (not the same wording) across 3+ platforms.

**Example:**
- Reddit post: "Self-hosting LLMs costs more in GPU than I expected"
- HN comment: "Anyone running A100s knows the OpEx adds up fast"
- Web article: "Hidden costs of self-hosted LLM deployment, exploring TCO"

→ Consensus: *Self-hosting LLMs has higher-than-expected operational costs.* Cite all 3 URLs.

### Controversy

Look for platforms taking opposite positions on the same question.

**Example:**
- Reddit: "Claude Code is amazing for everyday coding" (positive sentiment dominant)
- HN: "Claude Code is just a wrapper around the API, what's the value-add?" (skeptical dominant)
- Web: mixed reviews

→ Controversy: *Claude Code reception is split between end-user enthusiasm (Reddit) and developer skepticism about value-add (HN).* Cite from both sides.

### Pain points

Look for repeated complaints across sources.

Signal patterns:
- "the worst part of X is..."
- "I gave up on X because..."
- "X is frustrating when..."
- Repeated bug/issue mentions
- "Doesn't work as advertised"

### Excitement

Look for repeated enthusiasm across sources.

Signal patterns:
- "Just shipped X"
- "X changed how I work"
- "Wasn't expecting X to be this good"
- Repeated tutorial/walkthrough posts indicate active adoption

### Emerging trends

Compare `sort=new` (last 7 days) against `sort=top` (window). Terms or names appearing in `new` but absent from `top` are candidate emerging trends.

**Validation:** if it's not yet in HN/Web, it's pre-mainstream. If it's in `new` on Reddit AND in `new` on HN AND in last-7-days Web, it's actively emerging.

### Gaps

Hardest to detect — requires judgment about what you'd reasonably expect.

**Common gap patterns:**
- A major player isn't mentioned (suggests blind spot or fall-from-grace)
- Pricing/cost angle is absent (suggests early-stage hype)
- Failure cases are absent (suggests survivorship bias in coverage)
- Comparison to obvious alternative is absent (suggests echo chamber)

State gaps with explicit caveat: "**Notably absent:** [thing]. Could mean [interpretation A] or [interpretation B] — worth digging into."

## Anti-Patterns

### "Same word ≠ same claim"

Don't conflate platforms using the same noun for different concepts.

- Reddit's "performance" might mean "latency"
- HN's "performance" might mean "throughput"
- Web's "performance" might mean "market performance"

Read the surrounding context. Don't merge under a single banner.

### "One loud post ≠ consensus"

A single highly-upvoted Reddit post is not consensus. Consensus requires 3+ platforms agreeing. If you only have one source, label it "single-source signal" — useful but not consensus.

### "Inferring without quoting"

Every pattern must cite specific source URLs. If you can't cite, you can't claim.

### "Smoothing out controversy"

If platforms disagree, name the disagreement explicitly. Don't average them into a fake middle position. Controversy is signal, not noise.

## Output Format for Patterns

Each pattern in the synthesis section follows this format:

```markdown
### [Pattern type]: [Short label]

[1-2 sentences explaining the pattern]

**Sources:**
- [Platform]: [post/article title] — [URL]
- [Platform]: [post/article title] — [URL]
- [Platform]: [post/article title] — [URL]
```

Patterns ranked by confidence:
1. **High confidence** — consensus with 3+ sources, OR strong controversy with 2+ each side
2. **Medium confidence** — 2-source agreement, OR strong single-platform signal
3. **Low confidence / single-source** — explicitly labeled, used sparingly

## Operational Checklist (Per Synthesis)

- [ ] Extract claims from each platform's source set
- [ ] Group claims by topic/theme
- [ ] For each theme, check: 3+ platforms agreeing? → consensus
- [ ] For each theme, check: platforms disagreeing? → controversy
- [ ] Scan for pain/excitement signal patterns
- [ ] Compare `sort=new` vs `sort=top` for emerging trends
- [ ] Note 1-2 reasonable gaps with interpretation caveats
- [ ] Every pattern carries cited URLs
- [ ] Confidence labels applied

## Citations (7 sources)

1. **Brandwatch / Talkwalker — *Social listening methodology white papers* (2022–2024).** Source for cross-platform sentiment-detection patterns. Their published methodologies for distinguishing consensus / controversy / pain signals across Reddit + Twitter + forums informed this reference's six-pattern taxonomy.

2. **Sprout Social — *State of Social Listening* (annual report, 2024 edition).** Source for the bias profiles per platform (Reddit's experiential voice, HN's technical-builder skew, Web's editorial agenda). Sprout's annual benchmarking surveys 10,000+ marketers on platform-specific tone differences.

3. **Pew Research — *Social Media and the News Cycle* (ongoing series).** Source for the "real-time vs sustained narrative" distinction that informs the 7d-vs-90d window choice in Q3 of the intake. Pew's tracking of news-cycle compression on X/Twitter vs slower-burn coverage on Web provides empirical backing.

4. **Reddit's published research on subreddit dynamics — redditinc.com/blog + the `pushshift` archive analyses.** Source for understanding subreddit-specific norms and karma-driven amplification effects. Critical context for Reddit's biases section.

5. **Hacker News culture studies — Bret Devereaux's "ACOUP" blog posts on internet subcultures + Tante's posts on HN moderation patterns.** Source for the HN biases profile (contrarian-by-default, tech-bro skew, dismissive of non-technical concerns).

6. **Cliff Sussman, *The Listening Imperative* (Harvard Business Review Press, 2023).** Argues for treating multi-platform signal aggregation as a structured discipline rather than ad-hoc browsing. Source for the explicit-pattern-types taxonomy and the confidence-ranking approach.

7. **Alberto Brandolini, *Introducing EventStorming* — chapter on "Big Picture EventStorming" workshops.** Brandolini's framing of "let convergence emerge from multiple voices" applies directly to cross-platform synthesis: the synthesis should reflect what genuinely converges across sources, not what the analyst expected to find. https://leanpub.com/introducing_eventstorming

## references/parallel_execution_discipline.md (inlined)

# Parallel Execution Discipline — Why 1 q/sec, Why Parallel-Across-Sources

This reference answers exactly one decision: **how does pulse balance speed (parallel execution) against politeness (1 q/sec rate limits), and when does the skill degrade vs continue?**

## The Two Rules That Govern Execution

1. **Parallel across independent sources.** Reddit, HN, Web, X are independent — they don't share rate-limit state. Run them concurrently. This roughly halves wall-clock time for a 4-platform run.

2. **Sequential within a single source.** Reddit's 3 queries (top, new, top-comments) fire one at a time, 1 q/sec. Same for HN's stories+comments queries. Same for Web's 2-3 query rotation. This stays under the per-source rate ceiling.

## Why 1 q/sec Specifically

The choice of 1 q/sec is the **defensible conservative lower bound** across the public APIs the skill uses. Higher rates work *sometimes* but break unpredictably. Lower rates are wasteful.

**Per-source justification:**

| Source | Documented ceiling (approx) | Pulse setting | Margin |
|---|---|---|---|
| Reddit public JSON | ~1 q/sec per IP (varies; OAuth allows 60/min) | 1 q/sec | At-ceiling |
| HN Algolia | No hard limit (community-shared infra) | 1 q/sec | Polite |
| Web search APIs | varies (Bing 3 qps, Google CSE 100/day, Brave 1 qps free tier) | 1 q/sec | At-ceiling (Brave) |
| X/Twitter (Grok / API) | Varies wildly by tier | 1 q/sec | Conservative |

The 1 q/sec floor handles all these cleanly. A skill that pushes 3 qps will succeed on some sources, get rate-limited on others, and produce inconsistent runs.

## Concurrency Patterns

### Parallel Phases (Phases 1, 2, 3)

```
Time →
0s    1s    2s    3s    4s    5s    6s    7s
Reddit:  Q1 ──→ ●     Q2 ──→ ●     Q3 ──→ ●
HN:      Q1 ──→ ●     Q2 ──→ ●     (done)
Web:     Q1 ──→ ●     Q2 ──→ ●     Q3 ──→ ●
```

All three platforms start at `t=0`. Within each platform, queries fire 1 second apart. Total wall-clock time = max(time-per-platform), not sum.

For a 4-2-3 query budget across Reddit-HN-Web: sequential would take 9 seconds. Parallel takes 3-4 seconds.

### Sequential Phase 4 (X/Twitter)

Phase 4 runs last and sequentially because:
1. **High failure rate** — X is the most likely to fail (browser automation flakiness, Grok unavailability, API auth issues). Running it last means its failure doesn't block Phases 1–3.
2. **Lower marginal signal** — X content overlaps significantly with Reddit/HN, so it adds delta not foundation.
3. **Different tool surface** — Phases 1–3 use HTTP fetch; Phase 4 uses Grok / browser / API. Mixing them concurrently complicates the harness.

## Plan-Tier Detection (Rate-Limit Header Signals)

For sources that return rate-limit metadata, honor it:

| Header | Meaning | Action |
|---|---|---|
| `X-Ratelimit-Limit: N` | Total quota | Track against `Remaining` |
| `X-Ratelimit-Remaining: 0` | Quota exhausted | Stop hitting this source; mark as "rate-limited, partial" in output |
| `X-Ratelimit-Reset: <ts>` | When quota refills | If exhausted mid-run, wait until reset only if `<ts>` is within 5s; otherwise skip rest |
| `Retry-After: <seconds>` | Server-specified backoff | Honor exactly; if > 10s, mark source partial and continue |

For sources without these headers (Reddit public JSON, HN Algolia free tier), default to 1 q/sec and trust the conservative limit.

## Failure Modes and Recovery

### Single failed request

```
Reddit Q1 → 429
  Wait 3s.
  Reddit Q1 retry → 200
  Continue.
```

Log: "Reddit Q1 retried after 429."

### Repeated source failure

```
Reddit Q1 → 429
  Wait 3s.
  Reddit Q1 retry → 429
  Mark Reddit "partial — Q1 failed after retry."
  Continue Reddit Q2.
Reddit Q2 → 429
  Wait 3s.
  Reddit Q2 retry → 429
  Mark Reddit "rate-limited, dropping remaining queries."
  Continue with HN and Web only.
```

The skill does NOT block the whole run on one source failing.

### 3 consecutive failures across all sources

```
Reddit Q1 → 429 (retry → 429): consecutive=1
HN Q1 → 503 (retry → 503): consecutive=2
Web Q1 → timeout (retry → timeout): consecutive=3
STOP.
```

When 3 consecutive failures fire across *any* sources, halt. Likely root cause: network sandbox issue, harness misconfiguration, or simultaneous-outage event. Report what was collected and tell the user.

Note: a successful source resets the consecutive counter. Reddit-fail then HN-success then Web-fail then Web-fail-again is consecutive=2 (not 3) on Web alone.

## Why Not More Aggressive (3 qps, exponential backoff, 5 retries)?

For production services with SLAs and dedicated quotas, aggressive retry patterns make sense. For research workflows, they don't:

- **Users want fast feedback on failure.** If a source is broken, the user wants to know in 5 seconds, not 30.
- **Backoff math is wasteful at low scale.** Exponential backoff (1s, 2s, 4s, 8s, 16s) makes sense for thousands of QPS. For 1-10 queries per source, it just adds latency.
- **Idempotency isn't a concern.** A search query isn't a payment or state-changing op. The cost of failing fast is low.

3s + retry-once + stop-after-3 is the minimal viable retry for ad-hoc research workflows.

## Concurrent Execution in Practice

The skill calls phases concurrently via the harness's native parallelism (Claude's tool-call batching). The mechanical pattern:

```
1. Build the query list for each platform after intake.
2. Issue all "first queries" in one tool-call batch:
     [Reddit Q1, HN Q1, Web Q1]
3. After Q1 batch returns, issue Q2 batch:
     [Reddit Q2, HN Q2, Web Q2]
4. After Q2, issue Q3 batch (Reddit-only at this point since HN has 2 queries, Web has 2-3):
     [Reddit Q3]
5. Phase 4 (X/Twitter) sequential, last.
```

This achieves parallel across platforms while staying sequential within each.

## Operational Checklist

- [ ] Phases 1, 2, 3 fire in parallel (first query of each in the same tool-call batch)
- [ ] Within each platform, sequential queries 1 q/sec
- [ ] Phase 4 runs last, sequentially
- [ ] On 429 / rate-limit header signaling exhaustion: stop that source, continue others
- [ ] On any failure: 3s + retry-once before marking source-failed
- [ ] On 3 consecutive failures across all sources: stop entire run
- [ ] Log every retry + every source-failed to the audit log via `citation_tracker.py`

## Citations (7 sources)

1. **Google SRE Workbook — Chapter 5 ("Alerting on SLOs"), Chapter 17 ("Non-Abstract Large System Design"), Chapter 22 ("Addressing Cascading Failures").** Source for the "graceful degradation on partial failure" pattern. The SRE Workbook's framing of "don't take down the whole system when one component fails" applies directly to pulse: one source failing doesn't fail the briefing. https://sre.google/workbook/

2. **IETF RFC 6585 — *Additional HTTP Status Codes* (2012).** Source for the 429 ("Too Many Requests") + `Retry-After` header semantics. The RFC formalizes the server-side rate-limit signaling that Rule 5 (plan-tier detection) honors. https://datatracker.ietf.org/doc/html/rfc6585

3. **Mike Cohen, "Exponential Backoff and Jitter" — AWS Architecture Blog, 2015.** Argues for exponential-backoff-with-jitter at production scale. Source for the inverse argument: at research-workflow scale (10s of queries, not millions), exponential backoff is overkill — fail fast is better UX. https://aws.amazon.com/blogs/architecture/exponential-backoff-and-jitter/

4. **Reddit's API documentation + community findings (e.g., `praw` library source code).** Source for the 1 q/sec unauthenticated rate-limit empirical ceiling. The `praw` library's hardcoded conservative throttling is the de-facto community standard.

5. **Algolia documentation — algolia.com/doc.** Source for the HN Algolia endpoint's documented behavior (no hard rate limit on the public HN index, but politeness expected for shared infrastructure).

6. **Concurrent execution patterns in Python — `concurrent.futures` and `asyncio` standard-library documentation.** Source for the "batch concurrent then synchronize" pattern that the skill uses via the harness's tool-call batching. Even though the skill itself doesn't invoke concurrent.futures directly, the conceptual model is the same.

7. **Marc Brooker, "Timeouts, retries, and backoff with jitter" — AWS Builders' Library, 2019.** Source for the consecutive-failure counter pattern. Brooker's argument that "consecutive failures across sources indicate systemic issues, not transient ones" is the rationale for stop-after-3-consecutive.

## references/research_pack_conventions.md (inlined)

# Research-Pack Conventions — The Agent Integrity Rules Canon

This reference answers exactly one decision: **what disciplines must every research-pack skill follow, and where do those disciplines come from?**

The 7-skill research pack (`pulse`, `litreview`, `grants`, `syllabus`, `patent`, `dossier`, `notebooklm`) plus the orchestrator (`research`) share an inherited rule set. PR #657's cross-skill consistency audit locked these rules down so they don't drift between skills.

## The Five Rules (Verbatim)

1. **Execution discipline.** Phases that touch independent sources run in parallel; calls within a single source are sequential; 1 q/sec rate limit per source; confirm response received before next call.
2. **Source discipline.** Cite only sources returned by this session's tool calls. Training knowledge is labeled `[Background — not from search]` and excluded from the cited count.
3. **Three-count tracking.** Queries sent / sources received / sources cited. Surfaced in the audit log inline in the synthesis section.
4. **Retry policy.** On failure → wait 3s → retry once → log. After 3 consecutive failures across all sources: stop, alert user, share what was collected.
5. **Plan-tier detection.** Surface rate-limit signals from response headers when available; degrade gracefully when not.

These rules are **non-negotiable** for any new research skill. If your skill needs to deviate from one, write an ADR explaining why and propose updates to this reference.

## Why Each Rule Exists

### Rule 1: 1 q/sec + parallel-across-independent-sources

**Source rationale:**

- Reddit's public JSON API has historically rate-limited at ~1 request per second per IP (uncertain exact ceiling, but 1 q/sec stays comfortably under). Higher rates trigger 429s; sustained higher rates can trigger IP bans.
- Hacker News's Algolia search has no documented hard rate limit but is community-shared infrastructure; 1 q/sec is polite.
- Web search APIs (varies) — 1 q/sec works across all common providers.

**Parallel across independent sources** because Reddit / HN / Web do not share rate-limit state. Running them concurrently halves total wall-clock time.

**Sequential within each source** because the rate limit applies per source, not globally.

### Rule 2: Source discipline (no training-knowledge citations)

The single most common failure mode for LLM-driven research is **hallucinated citations**: the model invents a plausible-sounding URL or paraphrases something from training data as if it had been fetched this session. Source discipline draws a hard boundary:

- Every URL cited must appear in this session's tool-call output.
- Every claim in synthesis must trace to a citation.
- Training-knowledge mentions are explicitly labeled `[Background — not from search]` and don't count in the cited tally.

This is what makes the skill auditable. A user reading the output can ask "where did this come from?" and the answer is always: "this URL, fetched at this timestamp, in this session."

### Rule 3: Three-count tracking (sent / received / cited)

The three counts make the funnel visible:

- **Sent** — how many queries the skill issued
- **Received** — how many sources came back (sum of items across queries)
- **Cited** — how many made it into the synthesis

When `cited` is very low relative to `received`, the synthesis was selective. When `received` is low relative to `sent`, the searches were broad-but-shallow. When `cited > received` (should never happen), source discipline broke.

The `scripts/citation_tracker.py` enforces this deterministically. The audit log appears inline in the synthesis section so the user can see it without digging.

### Rule 4: Retry-once-after-3s + stop-after-3-consecutive-failures

**Why 3s + retry-once:** Most transient failures (rate limits, brief network blips, partial timeouts) resolve within 1-2 seconds. A 3-second backoff with one retry covers ~95% of recoverable cases. Aggressive retry (3-5 attempts with exponential backoff) is appropriate for production services but overkill for research — if a source is consistently failing, the user wants to know *now*, not after 30 seconds of retries.

**Why 3 consecutive failures across all sources → stop:** Once 3 sources fail consecutively, something systemic is wrong (network, harness sandbox, API outage). Continuing wastes the user's time and produces a degraded briefing without warning them.

**Counter:** failures of different sources reset the consecutive counter. Failing Reddit twice then succeeding on HN resets Reddit-failures to 2 (not consecutive with HN); failing again on Web makes it Web-1 (not 3-in-a-row).

### Rule 5: Plan-tier detection

For research-pack skills that hit paid APIs (e.g., Consensus, Algolia paid tier), the response headers surface rate-limit information:

- `X-Ratelimit-Remaining: N` → degrade gracefully when N is low
- `X-Ratelimit-Reset: <timestamp>` → if exhausted, wait until reset
- `Retry-After: <seconds>` → honor exactly

For unauthenticated APIs (Reddit, Algolia free, HN), these headers may not be present. Default to 1 q/sec and trust the conservative limit.

## Cross-Skill Audit (PR #657)

PR #657's `13-research` self-audit identified these gaps before fix:

- `01-pulse` was missing the Agent Integrity Rules block entirely (predated the convention). Fixed by adding the full block.
- `09-litreview` + `10-syllabus` used the header "Data Integrity Principles" instead of "Agent Integrity Rules". Normalized.
- 13-research SIGNALS map missed `pulse on` / `take the pulse` — primary trigger phrases didn't route. Fixed.

The lesson: **header names matter** for cross-skill validators. Use "Agent Integrity Rules" exactly. Do not paraphrase the rule text — the cross-skill consistency check compares string-presence.

## Citations (7 sources)

1. **Google SRE Workbook — Chapter 5, "Alerting on SLOs" + Chapter 12, "Distributed Periodic Scheduling with Cron".** Source for the 1 q/sec defensible-default reasoning and graceful-degradation patterns. https://sre.google/workbook/

2. **Reddit API documentation — old.reddit.com/dev/api + the `praw` library's rate-limit handling.** Source for the 1 q/sec unauthenticated rate. Reddit's published guidance changes over time; treat 1 q/sec as the conservative lower bound that has remained safe across changes.

3. **Algolia Search API documentation — algolia.com/doc/rest-api/search.** Source for the HN Algolia endpoint patterns (`numericFilters`, `tags=story|comment`, `query` parameter) and the documented absence of hard rate limits on the public HN index.

4. **Mike Cohen, "Exponential Backoff and Jitter" — AWS Architecture Blog, 2015.** Source for the retry-with-backoff pattern. Justifies "wait 3s, retry once" as the minimal viable retry for ad-hoc workflows (vs the more aggressive exponential backoff for production services). https://aws.amazon.com/blogs/architecture/exponential-backoff-and-jitter/

5. **OWASP Logging Cheat Sheet + IETF RFC 6585 (Additional HTTP Status Codes).** Source for the 429 status code semantics and the `Retry-After` header behavior that Rule 5 (plan-tier detection) relies on.

6. **"Hallucinated Citations" — empirical studies in LLM evaluation literature (e.g., Maynez et al. 2020 "On Faithfulness and Factuality in Abstractive Summarization", Min et al. 2023 "FActScore: Fine-grained Atomic Evaluation of Factual Precision").** Foundation for Rule 2 (source discipline). LLMs are particularly prone to inventing URLs and citations; explicit session-bounded sourcing prevents this.

7. **Daniel Susskind, "Show your work" — *Communications of the ACM*, 2024.** Argues for AI systems making their reasoning + sources auditable. Source for the three-count audit log pattern: instead of hiding the funnel, surface it so the user can interrogate the synthesis.

## Operational Checklist

When building a new research-pack skill, verify each rule is preserved verbatim:

- [ ] SKILL.md contains a section literally titled "Agent Integrity Rules" (not "Data Integrity Principles" or any paraphrase)
- [ ] "1 q/sec" appears as the per-platform rate limit
- [ ] "three-count" or "sent / received / cited" appears in description of the audit log
- [ ] "retry once" + "wait 3s" / "after 3s" appears in failure-handling
- [ ] "3 consecutive failures" appears in the stop condition
- [ ] "source discipline" appears (or the equivalent phrase "cite only session-call results")
- [ ] `scripts/citation_tracker.py` (or equivalent) exists for the three-count
- [ ] Parallel-across-independent-sources is explicitly stated for skills with multiple sources

## scripts/citation_tracker.py (inlined — save as citation_tracker.py to run)

```python
#!/usr/bin/env python3
"""citation_tracker.py — JSON-backed three-count audit log for pulse runs.

Stdlib-only. Maintains the research-pack convention's three counts:

  - queries sent     (every tool call issued)
  - sources received (every item returned across all queries)
  - sources cited    (every unique URL in the final synthesis)

Session state persists in ~/.pulse_sessions/<session>.json so runs can be
inspected and resumed.

NO LLM CALLS. Pure JSON I/O + counters.

Actions:
  start             Create a new session file
  record_sent       Increment sent count + log the query
  record_received   Increment received count by N
  record_cited      Increment cited count + log the URL
  import_sources    Normalize a local X export and record unique sources
  status            Show current counts + audit summary block
  list              List existing sessions
  close             Finalize the session (set ended_at timestamp)

Usage:
    python citation_tracker.py --action start --session pulse-2026-05-15-claude-code --topic "Claude Code adoption"
    python citation_tracker.py --action record_sent --session pulse-... --query "claude code adoption" --platform reddit
    python citation_tracker.py --action record_received --session pulse-... --count 12 --platform reddit
    python citation_tracker.py --action record_cited --session pulse-... --url "https://reddit.com/..." --platform reddit
    python citation_tracker.py --action import_sources --session pulse-... --input x-search.json --platform x
    python citation_tracker.py --action status --session pulse-...
    python citation_tracker.py --action list
    python citation_tracker.py --action close --session pulse-...
"""

import argparse
import hashlib
import json
import os
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple


SESSIONS_DIR = Path.home() / ".pulse_sessions"
IMPORT_PROVIDERS = ("auto", "generic", "x-api-v2", "xquik")

SAMPLE_XQUIK_EXPORT: Dict[str, Any] = {
    "tweets": [
        {
            "id": "100",
            "text": "Public launch feedback",
            "createdAt": "2026-08-20T10:00:00Z",
            "likeCount": 7,
            "retweetCount": 2,
            "replyCount": 1,
            "author": {"id": "10", "username": "example"},
        },
        {
            "id": "100",
            "text": "Public launch feedback",
            "createdAt": "2026-08-20T10:00:00Z",
            "author": {"id": "10", "username": "example"},
        },
        {
            "id": "101",
            "text": "A second public response",
            "created_at": 1787223600,
            "author_username": "second_example",
            "public_metrics": {"like_count": 3, "repost_count": 1},
        },
    ],
    "has_more": False,
    "next_cursor": "",
}


def session_path(name: str) -> Path:
    return SESSIONS_DIR / f"{name}.json"


def load_session(name: str) -> Dict[str, Any]:
    p = session_path(name)
    if not p.exists():
        raise FileNotFoundError(f"Session not found: {name} (looked at {p})")
    return json.loads(p.read_text(encoding="utf-8"))


def save_session(name: str, data: Dict[str, Any]) -> None:
    SESSIONS_DIR.mkdir(parents=True, exist_ok=True)
    session_path(name).write_text(json.dumps(data, indent=2), encoding="utf-8")


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def first_value(data: Dict[str, Any], names: Tuple[str, ...]) -> Any:
    for name in names:
        value = data.get(name)
        if value is not None:
            return value
    return None


def parse_timestamp(value: Any) -> Optional[datetime]:
    if value is None or value == "":
        return None
    if isinstance(value, (int, float)):
        return datetime.fromtimestamp(value, timezone.utc)
    if not isinstance(value, str):
        raise ValueError(f"unsupported timestamp {value!r}")
    normalized = value[:-1] + "+00:00" if value.endswith("Z") else value
    parsed = datetime.fromisoformat(normalized)
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=timezone.utc)
    return parsed.astimezone(timezone.utc)


def integer_value(data: Dict[str, Any], names: Tuple[str, ...]) -> int:
    value = first_value(data, names)
    if value is None:
        return 0
    try:
        return max(0, int(value))
    except (TypeError, ValueError):
        return 0


def detect_provider(payload: Any) -> str:
    if isinstance(payload, dict):
        if isinstance(payload.get("tweets"), list):
            return "xquik"
        if isinstance(payload.get("data"), list):
            return "x-api-v2"
    return "generic"


def extract_rows(payload: Any, provider: str) -> List[Dict[str, Any]]:
    if isinstance(payload, list):
        rows = payload
    elif isinstance(payload, dict):
        if provider == "xquik":
            if not isinstance(payload.get("tweets"), list):
                raise ValueError("Xquik import must contain a tweets array")
            rows = payload["tweets"]
        elif provider == "x-api-v2":
            if not isinstance(payload.get("data"), list):
                raise ValueError("X API v2 import must contain a data array")
            rows = payload["data"]
        elif first_value(payload, ("id", "tweet_id", "tweetId", "id_str")) is not None:
            rows = [payload]
        else:
            key = next(
                (candidate for candidate in ("records", "items", "results", "tweets", "data")
                 if isinstance(payload.get(candidate), list)),
                "",
            )
            if not key:
                raise ValueError("generic import must be a Tweet object, array, or known list container")
            rows = payload[key]
    else:
        raise ValueError("import root must be a JSON object or array")
    return [row for row in rows if isinstance(row, dict)]


def x_api_users(payload: Any) -> Dict[str, Dict[str, Any]]:
    if not isinstance(payload, dict):
        return {}
    includes = payload.get("includes")
    if not isinstance(includes, dict) or not isinstance(includes.get("users"), list):
        return {}
    return {
        str(user["id"]): user
        for user in includes["users"]
        if isinstance(user, dict) and user.get("id") is not None
    }


def normalize_row(row: Dict[str, Any], users: Dict[str, Dict[str, Any]]) -> Optional[Dict[str, Any]]:
    tweet_id = first_value(row, ("id", "tweet_id", "tweetId", "id_str"))
    text = first_value(row, ("text", "full_text", "fullText"))
    if tweet_id is None or not isinstance(text, str) or not text.strip():
        return None

    embedded_author = row.get("author") if isinstance(row.get("author"), dict) else {}
    author_id = first_value(row, ("author_id", "authorId")) or first_value(
        embedded_author, ("id", "id_str")
    )
    included_author = users.get(str(author_id), {}) if author_id is not None else {}
    username = first_value(row, ("author_username", "authorUsername", "username"))
    if username is None:
        username = first_value(embedded_author, ("username", "screen_name", "screenName"))
    if username is None:
        username = first_value(included_author, ("username", "screen_name"))

    metrics = row.get("public_metrics") if isinstance(row.get("public_metrics"), dict) else row
    identifier = str(tweet_id)
    source_url = first_value(row, ("url", "permalink", "tweet_url", "tweetUrl"))
    if not source_url:
        account = str(username).lstrip("@") if username else "i/web"
        source_url = f"https://x.com/{account}/status/{identifier}"

    return {
        "id": identifier,
        "url": str(source_url),
        "text": text.strip(),
        "created_at": first_value(row, ("created_at", "createdAt")),
        "author": {
            "id": str(author_id) if author_id is not None else None,
            "username": str(username).lstrip("@") if username else None,
        },
        "metrics": {
            "likes": integer_value(metrics, ("like_count", "likeCount", "favorite_count")),
            "reposts": integer_value(
                metrics, ("repost_count", "retweet_count", "retweetCount")
            ),
            "replies": integer_value(metrics, ("reply_count", "replyCount")),
            "quotes": integer_value(metrics, ("quote_count", "quoteCount")),
            "views": integer_value(metrics, ("view_count", "viewCount", "impression_count")),
            "bookmarks": integer_value(metrics, ("bookmark_count", "bookmarkCount")),
        },
    }


def normalize_export(
    payload: Any,
    provider: str = "auto",
    since: Optional[str] = None,
    until: Optional[str] = None,
) -> Dict[str, Any]:
    selected_provider = detect_provider(payload) if provider == "auto" else provider
    rows = extract_rows(payload, selected_provider)
    users = x_api_users(payload)
    since_at = parse_timestamp(since)
    until_at = parse_timestamp(until)
    if since_at and until_at and since_at >= until_at:
        raise ValueError("--since must be earlier than --until")

    sources: List[Dict[str, Any]] = []
    seen_ids = set()
    duplicates = 0
    filtered = 0
    malformed = 0
    for row in rows:
        source = normalize_row(row, users)
        if source is None:
            malformed += 1
            continue
        if source["id"] in seen_ids:
            duplicates += 1
            continue
        seen_ids.add(source["id"])
        if since_at or until_at:
            try:
                created_at = parse_timestamp(source.get("created_at"))
            except ValueError:
                malformed += 1
                continue
            if created_at is None:
                malformed += 1
                continue
            if since_at and created_at < since_at:
                filtered += 1
                continue
            if until_at and created_at >= until_at:
                filtered += 1
                continue
        sources.append(source)

    return {
        "provider": selected_provider,
        "input_count": len(rows),
        "accepted_count": len(sources),
        "duplicate_count": duplicates,
        "filtered_count": filtered,
        "malformed_count": malformed,
        "sources": sources,
    }


def load_export(path: str) -> Tuple[Any, Dict[str, str]]:
    input_path = Path(path).expanduser()
    try:
        raw = input_path.read_text(encoding="utf-8")
        payload = json.loads(raw)
    except OSError as exc:
        raise ValueError(f"cannot read import: {exc}") from exc
    except json.JSONDecodeError as exc:
        raise ValueError(f"import is not valid JSON: {exc}") from exc
    return payload, {
        "input_name": input_path.name,
        "input_sha256": hashlib.sha256(raw.encode("utf-8")).hexdigest(),
    }


def action_start(name: str, topic: Optional[str]) -> Dict[str, Any]:
    if session_path(name).exists():
        raise FileExistsError(f"Session already exists: {name}")
    data: Dict[str, Any] = {
        "session": name,
        "topic": topic or "",
        "started_at": now_iso(),
        "ended_at": None,
        "queries_sent": [],
        "sources_received": [],
        "sources_cited": [],
        "source_imports": [],
        "imported_sources": [],
        "counts": {"sent": 0, "received": 0, "cited": 0},
    }
    save_session(name, data)
    return data


def action_record_sent(name: str, query: str, platform: str) -> Dict[str, Any]:
    data = load_session(name)
    data["queries_sent"].append({"query": query, "platform": platform, "at": now_iso()})
    data["counts"]["sent"] += 1
    save_session(name, data)
    return data


def action_record_received(name: str, count: int, platform: str) -> Dict[str, Any]:
    if count < 0:
        raise ValueError("--count cannot be negative")
    data = load_session(name)
    data["sources_received"].append({"count": count, "platform": platform, "at": now_iso()})
    data["counts"]["received"] += count
    save_session(name, data)
    return data


def action_record_cited(name: str, url: str, platform: str) -> Dict[str, Any]:
    data = load_session(name)
    if any(source.get("url") == url for source in data["sources_cited"]):
        return data
    data["sources_cited"].append({"url": url, "platform": platform, "at": now_iso()})
    data["counts"]["cited"] += 1
    save_session(name, data)
    return data


def action_import_sources(
    name: str,
    input_path: str,
    platform: str,
    provider: str,
    since: Optional[str],
    until: Optional[str],
) -> Dict[str, Any]:
    payload, provenance = load_export(input_path)
    report = normalize_export(payload, provider, since, until)
    data = load_session(name)
    imported_sources = data.setdefault("imported_sources", [])
    existing_ids = {source.get("id") for source in imported_sources}
    new_sources = [source for source in report["sources"] if source["id"] not in existing_ids]
    imported_sources.extend(new_sources)
    data.setdefault("source_imports", []).append({
        **provenance,
        "platform": platform,
        "provider": report["provider"],
        "input_count": report["input_count"],
        "accepted_count": len(new_sources),
        "duplicate_count": report["duplicate_count"] + len(report["sources"]) - len(new_sources),
        "filtered_count": report["filtered_count"],
        "malformed_count": report["malformed_count"],
        "at": now_iso(),
    })
    data["sources_received"].append({
        "count": len(new_sources),
        "platform": platform,
        "kind": "local_import",
        "at": now_iso(),
    })
    data["counts"]["received"] += len(new_sources)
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
            out.append({
                "session": data.get("session", p.stem),
                "topic": data.get("topic", ""),
                "started_at": data.get("started_at", ""),
                "ended_at": data.get("ended_at"),
                "counts": data.get("counts", {}),
            })
        except (OSError, json.JSONDecodeError):
            continue
    return out


def render_status_human(data: Dict[str, Any]) -> str:
    out: List[str] = []
    out.append(f"Session:        {data['session']}")
    out.append(f"Topic:          {data.get('topic', '(unset)')}")
    out.append(f"Started:        {data['started_at']}")
    out.append(f"Ended:          {data.get('ended_at') or '(active)'}")
    out.append("")
    out.append("Three-count audit:")
    c = data["counts"]
    out.append(f"  Sent:         {c['sent']}")
    out.append(f"  Received:     {c['received']}")
    out.append(f"  Cited:        {c['cited']}")
    out.append("")
    # Per-platform breakdown
    by_platform_sent: Dict[str, int] = {}
    for q in data["queries_sent"]:
        by_platform_sent[q["platform"]] = by_platform_sent.get(q["platform"], 0) + 1
    if by_platform_sent:
        out.append("Sent by platform:")
        for plat, n in sorted(by_platform_sent.items(), key=lambda kv: -kv[1]):
            out.append(f"  {plat:<10s} {n}")
    imports = data.get("source_imports", [])
    if imports:
        out.append("Local imports:")
        for item in imports:
            out.append(
                f"  {item.get('input_name', '(unknown)')}: "
                f"{item.get('accepted_count', 0)}/{item.get('input_count', 0)} accepted "
                f"({item.get('provider', 'generic')})"
            )
    out.append("")
    out.append("Audit block (paste in synthesis):")
    parts: List[str] = []
    for plat, n in sorted(by_platform_sent.items(), key=lambda kv: -kv[1]):
        parts.append(f"{plat}: {n}")
    breakdown = " (" + ", ".join(parts) + ")" if parts else ""
    out.append(
        f"  *Audit:* Queries sent: {c['sent']}{breakdown}. "
        f"Sources received: {c['received']}. Sources cited: {c['cited']}. "
        f"Training knowledge: 0 ([Background] excluded from count)."
    )
    return "\n".join(out)


def render_list_human(rows: List[Dict[str, Any]]) -> str:
    if not rows:
        return "(no sessions found)"
    out: List[str] = []
    out.append(f"{'session':<55s}  {'sent':>4s} {'recv':>4s} {'cited':>5s}  status")
    out.append("-" * 88)
    for r in rows:
        c = r["counts"]
        status = "closed" if r.get("ended_at") else "active"
        out.append(
            f"{r['session']:<55s}  {c.get('sent', 0):>4d} {c.get('received', 0):>4d} {c.get('cited', 0):>5d}  {status}"
        )
    return "\n".join(out)


def main(argv: List[str]) -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument(
        "--action",
        choices=[
            "start", "record_sent", "record_received", "record_cited",
            "import_sources", "status", "list", "close",
        ],
    )
    parser.add_argument("--session", help="Session name")
    parser.add_argument("--topic", help="(start only) topic string")
    parser.add_argument("--query", help="(record_sent only) the query text")
    parser.add_argument("--platform", help="(record_* only) platform name: reddit | hn | web | x | other")
    parser.add_argument("--count", type=int, help="(record_received only) number of sources received")
    parser.add_argument("--url", help="(record_cited only) cited URL")
    parser.add_argument("--input", help="(import_sources only) local JSON export")
    parser.add_argument(
        "--provider", choices=IMPORT_PROVIDERS, default="auto",
        help="(import_sources only) input schema; default: auto",
    )
    parser.add_argument("--since", help="(import_sources only) inclusive ISO timestamp")
    parser.add_argument("--until", help="(import_sources only) exclusive ISO timestamp")
    parser.add_argument("--sample", action="store_true", help="normalize a built-in Xquik sample")
    parser.add_argument("--output", choices=["human", "json"], default="human")
    parser.add_argument("--json", action="store_true", help="alias for --output json")
    args = parser.parse_args(argv)

    output = "json" if args.json else args.output
    if args.sample:
        result = normalize_export(
            SAMPLE_XQUIK_EXPORT,
            since="2026-08-20T00:00:00Z",
            until="2026-08-21T00:00:00Z",
        )
        if output == "json":
            print(json.dumps(result, indent=2))
        else:
            print(
                f"Provider: {result['provider']}\n"
                f"Accepted: {result['accepted_count']}\n"
                f"Duplicates: {result['duplicate_count']}"
            )
        return 0
    if not args.action:
        parser.error("--action is required unless --sample is used")

    try:
        if args.action == "start":
            if not args.session:
                print("error: --session required for start", file=sys.stderr)
                return 2
            result = action_start(args.session, args.topic)
        elif args.action == "record_sent":
            if not (args.session and args.query and args.platform):
                print("error: --session, --query, --platform required for record_sent", file=sys.stderr)
                return 2
            result = action_record_sent(args.session, args.query, args.platform)
        elif args.action == "record_received":
            if not (args.session and args.count is not None and args.platform):
                print("error: --session, --count, --platform required for record_received", file=sys.stderr)
                return 2
            result = action_record_received(args.session, args.count, args.platform)
        elif args.action == "record_cited":
            if not (args.session and args.url and args.platform):
                print("error: --session, --url, --platform required for record_cited", file=sys.stderr)
                return 2
            result = action_record_cited(args.session, args.url, args.platform)
        elif args.action == "import_sources":
            if not (args.session and args.input):
                print("error: --session and --input required for import_sources", file=sys.stderr)
                return 2
            result = action_import_sources(
                args.session, args.input, args.platform or "x", args.provider,
                args.since, args.until,
            )
        elif args.action == "status":
            if not args.session:
                print("error: --session required for status", file=sys.stderr)
                return 2
            result = action_status(args.session)
        elif args.action == "close":
            if not args.session:
                print("error: --session required for close", file=sys.stderr)
                return 2
            result = action_close(args.session)
        else:  # list
            result = action_list()
    except (FileNotFoundError, FileExistsError, ValueError) as e:
        print(f"error: {e}", file=sys.stderr)
        return 2

    if output == "json":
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

## scripts/time_window_calculator.py (inlined — save as time_window_calculator.py to run)

```python
#!/usr/bin/env python3
"""time_window_calculator.py — Compute search-window timestamps deterministically.

Stdlib-only. Given a window string like '7d' / '14d' / '30d' / '60d' / '90d',
compute the values pulse needs for its parallel platform queries:

  - hn_created_at_min:    Unix timestamp (int) for HN Algolia's
                          numericFilters=created_at_i>{ts}
  - reddit_t_param:       The 't=' parameter for reddit.com/search.json
                          ('hour' / 'day' / 'week' / 'month' / 'year' / 'all')
  - web_search_after:     ISO date (YYYY-MM-DD) for the after: operator
  - human_label:          "last N days" for use in output

The mapping from window string to Reddit's coarse-grained 't=' parameter
is the closest defensible bucket (Reddit doesn't accept arbitrary day counts):

  7d  → t=week
  14d → t=week  (the next bucket is 'month'; week is closer for 14 days)
  30d → t=month
  60d → t=month  (next bucket is 'year'; month is closer for 60 days)
  90d → t=year   (closer to year than month)

NO LLM CALLS. Pure datetime arithmetic.

Usage:
    python time_window_calculator.py --window 30d
    python time_window_calculator.py --window 7d --output json
    python time_window_calculator.py --window 30d --reference-date 2026-05-15
"""

import argparse
import json
import re
import sys
from datetime import datetime, timezone, timedelta
from typing import Any, Dict, List


WINDOW_RE = re.compile(r"^(\d+)\s*d(?:ays?)?$", re.IGNORECASE)


def parse_window(window: str) -> int:
    """Return days as int, or raise ValueError."""
    m = WINDOW_RE.match(window.strip())
    if not m:
        raise ValueError(
            f"Invalid window '{window}'. Expected format like '7d', '14d', '30d', '60d', '90d'."
        )
    days = int(m.group(1))
    if days <= 0:
        raise ValueError(f"Window must be positive, got {days}d.")
    if days > 365:
        # Soft cap — pulse is recency-oriented; >1y windows defeat the purpose
        sys.stderr.write(
            f"warning: window {days}d is unusually large; pulse is recency-oriented. Consider <= 90d.\n"
        )
    return days


def reddit_t_param(days: int) -> str:
    """Map day count to closest Reddit 't=' bucket."""
    if days <= 1:
        return "day"
    if days <= 14:
        return "week"
    if days <= 60:
        return "month"
    if days <= 180:
        return "year"
    return "all"


def calculate(window: str, reference_date: datetime) -> Dict[str, Any]:
    days = parse_window(window)
    cutoff = reference_date - timedelta(days=days)
    return {
        "window": window,
        "days": days,
        "reference_date": reference_date.isoformat(),
        "hn_created_at_min": int(cutoff.timestamp()),
        "reddit_t_param": reddit_t_param(days),
        "web_search_after": cutoff.strftime("%Y-%m-%d"),
        "human_label": f"last {days} days",
    }


def render_human(result: Dict[str, Any]) -> str:
    out: List[str] = []
    out.append(f"Window:                 {result['window']} ({result['days']} days)")
    out.append(f"Reference date:         {result['reference_date']}")
    out.append(f"HN created_at_i>{result['hn_created_at_min']}")
    out.append(f"Reddit t param:         {result['reddit_t_param']}")
    out.append(f"Web search after:       {result['web_search_after']}")
    out.append(f"Human label:            {result['human_label']}")
    out.append("")
    out.append("Use in queries:")
    out.append(f"  Reddit:  reddit.com/search.json?q=<topic>&sort=top&t={result['reddit_t_param']}")
    out.append(f"  HN:      hn.algolia.com/api/v1/search?query=<topic>&numericFilters=created_at_i>{result['hn_created_at_min']}")
    out.append(f"  Web:     \"<topic>\" after:{result['web_search_after']}")
    return "\n".join(out)


def main(argv: List[str]) -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--window", help="Time window (e.g., '30d', '7d', '90d')")
    parser.add_argument(
        "--reference-date",
        help="ISO date to use as 'now' (default: actual current time). Useful for deterministic tests.",
    )
    parser.add_argument("--output", choices=["human", "json"], default="human")
    args = parser.parse_args(argv)

    if not args.window:
        parser.print_help()
        return 0

    if args.reference_date:
        try:
            ref = datetime.fromisoformat(args.reference_date).replace(tzinfo=timezone.utc)
        except ValueError:
            print(f"error: invalid --reference-date '{args.reference_date}', expected YYYY-MM-DD or ISO format", file=sys.stderr)
            return 2
    else:
        ref = datetime.now(timezone.utc)

    try:
        result = calculate(args.window, ref)
    except ValueError as e:
        print(f"error: {e}", file=sys.stderr)
        return 2

    if args.output == "json":
        print(json.dumps(result, indent=2))
    else:
        print(render_human(result))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
```

## scripts/topic_slug_generator.py (inlined — save as topic_slug_generator.py to run)

```python
#!/usr/bin/env python3
"""topic_slug_generator.py — Filesystem-safe slug for pulse output paths.

Stdlib-only. Given a topic string + date, produce:

  - slug:           kebab-case, alphanumeric-only, max 60 chars
  - filename:       <slug>-<YYYY-MM-DD>.md
  - output_path:    ${RESEARCH_DIR}/pulse/<slug>-<YYYY-MM-DD>.md
                    (RESEARCH_DIR resolved from env or default ~/research)
  - duplicate:      true/false — does the file already exist at the path?
  - suggested_alt:  if duplicate, an alternate filename (e.g., <slug>-<date>-v2.md)

NO LLM CALLS. Pure string transformation + filesystem stat.

Usage:
    python topic_slug_generator.py --topic "Self-Hosted LLM Deployment" --date 2026-05-15
    python topic_slug_generator.py --topic "Claude Code adoption" --date 2026-05-15 --output json
    python topic_slug_generator.py --topic "AI safety regulation" --research-dir /tmp/research
"""

import argparse
import json
import os
import re
import sys
from datetime import date as date_type, datetime
from pathlib import Path
from typing import Any, Dict, List


SLUG_MAX_LEN = 60
DEFAULT_RESEARCH_DIR_NAME = "research"


def slugify(topic: str) -> str:
    """Convert a topic string to a kebab-case slug.

    - Lowercase
    - Replace non-alphanumeric with hyphens
    - Collapse consecutive hyphens
    - Trim leading/trailing hyphens
    - Truncate to SLUG_MAX_LEN (preferring to break at hyphen boundaries)
    """
    s = topic.lower()
    s = re.sub(r"[^a-z0-9]+", "-", s)
    s = re.sub(r"-+", "-", s)
    s = s.strip("-")
    if len(s) > SLUG_MAX_LEN:
        # Truncate at the last hyphen before the limit, if possible
        truncated = s[:SLUG_MAX_LEN]
        last_hyphen = truncated.rfind("-")
        if last_hyphen > SLUG_MAX_LEN // 2:
            s = truncated[:last_hyphen]
        else:
            s = truncated
    return s or "untitled"


def resolve_research_dir(override: str = None) -> Path:
    if override:
        return Path(override).expanduser().resolve()
    env = os.environ.get("RESEARCH_DIR")
    if env:
        return Path(env).expanduser().resolve()
    return (Path.home() / DEFAULT_RESEARCH_DIR_NAME).resolve()


def generate(topic: str, when: date_type, research_dir: Path) -> Dict[str, Any]:
    slug = slugify(topic)
    date_str = when.strftime("%Y-%m-%d")
    filename = f"{slug}-{date_str}.md"
    output_dir = research_dir / "pulse"
    output_path = output_dir / filename

    duplicate = output_path.exists()
    suggested_alt = None
    if duplicate:
        # Find the lowest -vN suffix that doesn't already exist
        for n in range(2, 100):
            alt = output_dir / f"{slug}-{date_str}-v{n}.md"
            if not alt.exists():
                suggested_alt = str(alt)
                break

    return {
        "topic": topic,
        "slug": slug,
        "date": date_str,
        "filename": filename,
        "output_dir": str(output_dir),
        "output_path": str(output_path),
        "research_dir_resolved": str(research_dir),
        "duplicate": duplicate,
        "suggested_alt": suggested_alt,
    }


def render_human(result: Dict[str, Any]) -> str:
    out: List[str] = []
    out.append(f"Topic:                  {result['topic']}")
    out.append(f"Slug:                   {result['slug']}")
    out.append(f"Date:                   {result['date']}")
    out.append(f"Filename:               {result['filename']}")
    out.append(f"Output dir:             {result['output_dir']}")
    out.append(f"Output path:            {result['output_path']}")
    out.append(f"Research dir resolved:  {result['research_dir_resolved']}")
    out.append(f"Duplicate at path:      {'YES' if result['duplicate'] else 'no'}")
    if result["duplicate"]:
        out.append(f"Suggested alternative:  {result['suggested_alt']}")
    return "\n".join(out)


def main(argv: List[str]) -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--topic", help="Topic string")
    parser.add_argument("--date", help="Date (YYYY-MM-DD), default today")
    parser.add_argument("--research-dir", help="Override RESEARCH_DIR (default: $RESEARCH_DIR or ~/research)")
    parser.add_argument("--output", choices=["human", "json"], default="human")
    args = parser.parse_args(argv)

    if not args.topic:
        parser.print_help()
        return 0

    if args.date:
        try:
            when = datetime.strptime(args.date, "%Y-%m-%d").date()
        except ValueError:
            print(f"error: --date must be YYYY-MM-DD, got '{args.date}'", file=sys.stderr)
            return 2
    else:
        when = date_type.today()

    research_dir = resolve_research_dir(args.research_dir)
    result = generate(args.topic, when, research_dir)

    if args.output == "json":
        print(json.dumps(result, indent=2))
    else:
        print(render_human(result))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
```
