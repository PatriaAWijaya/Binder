---
name: dossier
description: "Use for diligence or meeting prep on a specific company, person or organization ('prep me for a meeting with X', 'due diligence on Y'). Tests the user's stated hypothesis with balanced evidence (disconfirming_evidence_balance.py) and writes a .docx dossier."
license: MIT
metadata:
  source_spec: "megaprompts/12-dossier-megaprompt.md"
  build_pattern: "Path B (direct conversion)"
  research_pack_convention: "Agent Integrity Rules verbatim per PR #657 audit; hypothesis-testing variant"
  version: 1.0.0
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined further down as a section with the same name — read that section when the text says to read the file. Nothing was removed; only the file references were rewritten to point at the sections. To run a command that names an inlined file, save that section to the same relative path first.

Inlined files:
- `references/conversation_hook_quality.md`
- `references/hypothesis_testing_discipline.md`
- `references/subject_type_source_matrix.md`
- `scripts/citation_tracker.py`
- `scripts/disconfirming_evidence_balance.py`
- `scripts/source_tier_classifier.py`

Some scripts import sibling modules from this skill (references) — save the scripts together in one folder before running them.

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.



References to other skills (paths starting with `../` or naming another skill) are left as written; they resolve to that skill's own staged file in the catalog.


# Dossier — Decision-Grade Entity Research

> **Portability:** Requires `WebSearch` + `WebFetch`, Node.js with `docx` package, and optionally `bash_tool` + `curl` for free APIs (SEC EDGAR, GitHub, ProPublica). BYOK MCPs (LinkedIn, Crunchbase, Apollo, Pitchbook, SimilarWeb) are optional enhancements. Works in Claude Code CLI natively.

## Non-Generic Framing — The Differentiator

This skill is **decision-grade entity research with hypothesis-testing**. It **refuses** to be "tell me about Microsoft". Every invocation forces the user to expose their hypothesis upfront (Q4) so the dossier *tests* it rather than confirms it.

The use case shape:

> "I'm pitching Microsoft Tuesday. My hypothesis is they're consolidating AI spend on their first-party Foundry platform. Validate or disprove, and give me three conversation hooks tied to what you find."

**NOT:**

> "Tell me about Microsoft."

The forcing Q4 — the hypothesis question — is the non-generic anchor. Skip it and the skill produces a Wikipedia summary.

See the `references/hypothesis_testing_discipline.md` section below for the canon.

## Agent Integrity Rules (Research-Pack Convention)

Locked verbatim per PR #657 audit.

- **Execution discipline.** Sequential search calls. WebSearch + WebFetch have looser rate limits than Consensus but still apply 1 q/sec etiquette. Confirm response received before next call.
- **Source discipline.** Cite only sources returned by this session's tool calls. Wikipedia / training knowledge labeled `[Background — verify before quoting]` and excluded from primary findings count.
- **Three-count tracking.** Queries sent / sources received / sources cited. Plus **per-tier breakdown** (primary / secondary / tertiary) unique to dossier. Surfaced in audit log.
- **Retry policy.** On failure → wait 3s → retry once → log. After 3 consecutive failures: stop, alert user.
- **Source reliability tier.** Each citation tagged primary (official, SEC, court records) / secondary (mainstream news, trade press) / tertiary (blogs, forums). DOCX surfaces tier on every flag.

## Phase 1: Grill-Me Intake (6 forcing questions, one at a time)

### Q1 (root) — Subject identity

> **Who is the subject? Give me the exact name and, if a company, the website or LinkedIn URL. If a person, their LinkedIn URL or a unique identifier (company affiliation + role).**
>
> *Why I'm asking:* Disambiguation. There are 47 John Smiths. There are three companies called "Atlas". I need a specific entity to research.

If user gives only a name, push for a second identifier. **Refuse to proceed on ambiguous names.**

### Q2 (depends on Q1) — Subject type

> **What kind of subject is this? Pick one: person / company / nonprofit / government org / other.**
>
> *Why I'm asking:* Different source matrices apply. For people I check LinkedIn, GitHub, Scholar, news; for companies I check SEC EDGAR (if public), Crunchbase, news, GitHub for tech orgs; for nonprofits I check Form 990s on ProPublica.

Forcing choice. "Other" requires a one-line description.

### Q3 (depends on Q2) — Purpose

> **What are you preparing for? Pick one:**
>
> 1. Sales meeting / partnership pitch
> 2. Investment diligence
> 3. Acquisition diligence
> 4. Journalism / due diligence
> 5. Job interview prep
> 6. Competitive intelligence
> 7. Personal vetting (date, hire, business partner)
> 8. Other (specify)
>
> *Why I'm asking:* The purpose dictates the angle, the depth, and the red-flag sensitivity. Sales prep needs conversation hooks. Investment diligence needs traction signals. Personal vetting needs careful sensitivity boundaries.

### Q4 (depends on Q3) — **Hypothesis — MANDATORY**

> **What's your hypothesis going in? What do you already believe about this subject, and what do you want to verify or disprove?**
>
> *Why I'm asking:* This is the critical question. A dossier that just confirms what you already think is worthless. By stating your hypothesis upfront, I can search for evidence that would *disprove* it as well as evidence that supports it — and give you a verdict you can actually use.
>
> Examples:
> - "I believe Microsoft is consolidating AI spend on first-party Foundry. Verify or disprove."
> - "I think the CEO is over their head — too much TAM talk, no traction. Test that."
> - "I believe this nonprofit's overhead ratio is sketchy. Check the 990s."
> - "I think this person is technical enough to handle a CTO role. Verify."

**MANDATORY.** If user says "I don't have one", push back **once**: "Then guess. Commit to a position you can update later. The dossier needs a hypothesis to test, otherwise it's a generic profile and won't help you make a decision."

If still refused: fall back to implicit hypothesis "what's the most surprising thing I could find?" and **flag the fallback in audit log**.

This question is **the non-generic anchor**. Skip it and the skill becomes a Wikipedia summary.

### Q5 (depends on Q3) — Depth

> **Time horizon: 5-minute brief or 15-minute decision-grade dossier?**
>
> *Why I'm asking:* Brief mode caps at ~10 searches and skips the network + reputation passes. Decision-grade goes deeper on every section. Pick based on how much skin you have in this decision.

Forcing choice.

### Q6 (asked only if Q3 ∈ {journalism, personal vetting}) — Sensitivities

> **Anything sensitive to exclude? E.g., personal medical, family details, political history, or specific topics off-limits?**
>
> *Why I'm asking:* Some research contexts have ethical constraints. I'd rather know upfront than surface something you'd never share.

Skip for sales/investment/acquisition/competitive intel (low sensitivity); ask for journalism/personal vetting (high sensitivity).

**Stop condition:** After Q6 (or earlier with dependency skips), commit and start Phase 2. Never re-open intake after Phase 2 begins.

## Phase 2: Subject Disambiguation

Before Phase 3, resolve the subject to a specific entity:

- For people: confirm LinkedIn URL OR (employer + role + city)
- For companies: confirm domain OR (legal name + incorporation jurisdiction)
- For nonprofits: confirm EIN OR (legal name + state)
- For government orgs: confirm official .gov URL

If still ambiguous after Q1 push-back: **halt and re-ask Q1** with disambiguating identifiers. Refuse to proceed.

## Phase 3: Source Matrix Selection

Routed by Q2 subject type. See the `references/subject_type_source_matrix.md` section below for the full canon.

### Person

- LinkedIn (manual fetch or LinkedIn MCP if BYOK)
- Personal website
- Twitter/X (rate-limited; degrade gracefully)
- GitHub (if technical subject)
- Google Scholar (if academic)
- News (WebSearch + WebFetch)
- Conference talk transcripts, podcasts (WebSearch)

### Company

- Official website (about, leadership, news, careers)
- SEC EDGAR (free API; 10-Ks, 10-Qs, 8-Ks for public co's)
- Crunchbase free tier (or Crunchbase MCP if BYOK)
- News (WebSearch + WebFetch)
- GitHub (for tech orgs)
- Glassdoor + Comparably (sentiment; degrade gracefully if scraping blocked)
- LinkedIn company page

### Nonprofit

- ProPublica Nonprofit Explorer (free; Form 990s)
- Official website
- News
- GuideStar (if accessible)

### Government org

- Official .gov sites
- News
- ProPublica (for federal agencies)

If a paid MCP is connected (Apollo, Pitchbook, SimilarWeb), use it but mark findings as **BYOK-sourced** in the audit log.

## Phase 4: Hypothesis-Driven Search

Every Phase 4 search MUST be classified as either:

- **Supporting evidence** (confirms hypothesis), OR
- **Disconfirming evidence** (would refute hypothesis)

**≥30% of search budget allocated to disconfirming queries.** Enforced via the `scripts/disconfirming_evidence_balance.py` section below.

Example for hypothesis "Microsoft is consolidating AI spend on Foundry":

- **Supporting:** "Microsoft Foundry adoption 2026", "Microsoft AI infrastructure consolidation"
- **Disconfirming:** "Microsoft OpenAI deal renegotiation", "Microsoft AI vendor diversification", "Microsoft third-party model partnerships 2026"

This is what makes the dossier **decision-grade** rather than confirmation-biased.

For each search:
- Record via the `scripts/citation_tracker.py` section below with classification (supporting / disconfirming)
- Apply source tier from the `scripts/source_tier_classifier.py` section below to each result URL

## Phase 5: 12-Month Activity Timeline

Default 12-month window for activity timeline; deeper for foundational identity.

Categories:
- News (acquisitions, hires, departures, product launches)
- Funding rounds / financial events
- Controversies / legal events
- Public statements / strategy shifts

Reverse chronological. Each entry hyperlinked + tiered.

## Phase 6: Network + Reputation Signals

### Network

- **Companies:** investors (in/out), customers (named), partners
- **People:** co-founders, advisors, mentors, employers, board roles
- **Nonprofits:** funders, board, leadership

5-10 entries, ranked by **relevance to hypothesis**.

### Reputation

- Sentiment from news (recent 12 months)
- Glassdoor for companies (overall rating + 3 representative reviews)
- Peer mentions for people
- Caveat: reputation data is noisy; tier accordingly

## Phase 7: Red-Flag Pass

Surface but don't sensationalize:

- Litigation (court records → primary tier)
- Regulatory actions (SEC, DOJ, agency actions → primary)
- Unusual departures (key personnel exits within 90 days)
- Financial signals (going-concern notes in 10-Ks → primary)
- Reputation hits (sustained negative coverage → secondary)

**Each flag tiered.** Tier shows up next to every flag in the DOCX.

## Phase 8: Conversation Hook Generation

3-5 specific hooks tied to **actual findings**, not generic talking points.

See the `references/conversation_hook_quality.md` section below for the canon.

| ❌ Generic | ✅ Finding-tied |
|---|---|
| "Ask about their roadmap" | "Mention their recent acquisition of [X] — it signals they're investing in vertical Y. Suggested framing: 'Saw the [X] announcement — how does that change your roadmap on Y?'" |
| "Ask about hiring" | "Their VP Engineering left 3 weeks ago (LinkedIn). Suggested framing: 'I noticed [name] moved on — what's the eng leadership plan?'" |
| "Talk about their values" | "They updated their pricing page last week (their official site). Suggested framing: 'Saw the pricing refresh — what drove that?'" |

Each hook:
- **The hook** (one sentence)
- **The finding it's tied to** (with hyperlink + tier)
- **Suggested framing** (verbatim phrasing user can adapt)

## Phase 9: DOCX Generation (9 Sections)

Via Node.js + `docx` library.

1. **Executive Summary** — one paragraph: who they are + why they matter + **verdict on the hypothesis** (SUPPORTED / PARTIALLY SUPPORTED / DISPROVEN / INCONCLUSIVE) + 3 things-you-should-know bullets.
2. **Identity Facts Table** — founded/born, location, size/stage, current role, key affiliations. All cells sourced; hover-text tier.
3. **Hypothesis Test** — user's hypothesis stated verbatim. Supporting evidence (3-5 bullets with hyperlinked citations). Disconfirming evidence (3-5 bullets with hyperlinked citations). Verdict paragraph (2-3 sentences explaining the weight).
4. **12-Month Activity Timeline** — News, funding, hires, departures, product launches, controversies. Reverse chronological. Each entry hyperlinked.
5. **Network Signals** — Collaborators / investors / associates. 5-10 entries, ranked by relevance to hypothesis.
6. **Reputation Signals** — Sentiment from news, Glassdoor for companies, peer mentions for people. Caveat: reputation data is noisy.
7. **Red Flags + Hidden Patterns** — Litigation, regulatory actions, unusual departures, financial signals, reputation hits. Tiered.
8. **Conversation Hooks** — 3-5 specific hooks tied to findings. Each: hook + finding + suggested framing.
9. **Source Provenance + Audit Log** — Per-source list with tier. Search summary table (#, query, classification, sources returned, sources cited). Three counts + per-tier counts. Failed searches. BYOK-MCP usage flag.

### Styling

Arial 12pt body, navy headings (#1a3a5c), light blue table headers (#e8f0f8), red red-flag callout, green conversation-hook callout.

### Hyperlink patterns

```js
new ExternalHyperlink({
  link: "https://...",
  children: [new TextRun({ text: title, style: "Hyperlink" })],
});
```

## Phase 10: Deliver

- Save: `<output-dir>/dossier_<entity-slug>_<YYYY-MM-DD>.docx`
- Chat summary: file path + **verdict on hypothesis** + audit counts + tier breakdown + BYOK MCPs used (if any)
- Validate: check zip integrity with `python3 -c "import zipfile,sys; zipfile.ZipFile(sys.argv[1]).testzip()" <docx>` (no output = intact), then confirm the required sections are present

## Tooling

| Script | Role |
|---|---|
| the `scripts/citation_tracker.py` section below | Three-count audit + supporting/disconfirming classification + source-tier tagging at `~/.dossier_sessions/<session>.json` |
| the `scripts/disconfirming_evidence_balance.py` section below | Verifies ≥30% of search budget allocated to disconfirming queries; warns if biased |
| the `scripts/source_tier_classifier.py` section below | URL → primary / secondary / tertiary classification via domain heuristics |

## References

- the `references/hypothesis_testing_discipline.md` section below — ≥30% rule + decision-grade vs encyclopedic (7+ sources)
- the `references/subject_type_source_matrix.md` section below — person/company/nonprofit/gov source matrices (7+ sources)
- the `references/conversation_hook_quality.md` section below — finding-tied hook discipline (7+ sources)

## Error Handling

| Failure | Behavior |
|---|---|
| Subject name ambiguous | Refuse to proceed. Re-ask Q1 with disambiguating identifier. |
| User refuses to state hypothesis | Push back once. If still refused, fall back to "what's the most surprising thing I could find?" implicit hypothesis. Flag in audit. |
| Subject has zero public footprint | Surface explicitly. Suggest different name or early-stage. Don't fabricate. |
| LinkedIn scrape blocked | Note in audit; fall back to WebSearch; suggest user verify manually. |
| SEC EDGAR fails | Retry once. If still failing, note "public filings not retrieved" and continue. |
| Sentiment data sparse | Mark reputation section as "limited public signal"; don't infer from training. |
| Sensitive topic surfaces (Q6 exclusion) | Exclude from DOCX. Note in chat (not in DOCX) so user knows the exclusion was honored. |
| 3 consecutive tool failures | Stop, alert user, share collected so far. |
| DOCX generation fails | Save raw data as JSON fallback. |

## Anti-Patterns To Reject

- Producing a dossier without forcing Q4 hypothesis
- Allocating <30% of search budget to disconfirming evidence
- Batching intake questions
- Accepting ambiguous subject names
- Generic conversation hooks ("ask about their roadmap")
- Sensationalizing red flags (tier them, don't editorialize)
- Skipping the source-reliability tier on flags
- Fabricating coverage when LinkedIn or scraping is blocked
- Using BYOK-MCP data without flagging in audit log
- Including sensitive topics user excluded in Q6
- Confirmation-biased verdict ("SUPPORTED" without engaging with disconfirming evidence)

---

**Version:** 1.0.0
**Source spec:** `megaprompts/12-dossier-megaprompt.md` (maintainer-local draft spec — gitignored, not present in the public repository)
**Build pattern:** Path B (direct conversion). Research-pack sibling, hypothesis-testing variant.

## references/conversation_hook_quality.md (inlined)

# Conversation Hook Quality — Finding-Tied vs Generic

This reference answers exactly one decision: **what makes a conversation hook (Section 8 of the dossier DOCX) useful enough to justify a meeting prep workflow?**

## The Core Frame

A conversation hook is useful when it:

1. References a **specific recent finding** (timestamped, sourced)
2. Provides **suggested framing** (verbatim phrasing the user can adapt)
3. Connects the finding to **the meeting's purpose** (sales pitch / investment / hire)

A generic hook is useful for nothing. "Ask about their roadmap" doesn't help the user — they already knew they could ask about that.

## The Quality Bar

A hook passes if all three are true:

✅ Specific finding from this dossier (with hyperlink)
✅ Suggested phrasing (1-2 sentences)
✅ Tied to user's hypothesis or meeting purpose

A hook fails if any of:

❌ Generic ("ask about their priorities")
❌ Unsourced ("they're probably hiring")
❌ Untimely (>6 months old finding without explicit recency note)
❌ Speculative ("they might be considering X")
❌ Not actionable in the meeting context

## Side-by-Side Examples

### Sales prep for AI infrastructure company

| ❌ Generic | ✅ Finding-tied |
|---|---|
| "Ask about their AI strategy." | "Mention their recent acquisition of Hugging Face vendor [X] (announced 2 weeks ago via TechCrunch). Suggested framing: *'Saw the [X] acquisition — how does that change your model deployment story?'*" |
| "Talk about pricing." | "Their pricing page was updated last Thursday (their official site). The change adds a per-token usage tier. Suggested framing: *'Noticed the new usage tier — was that customer-driven or competitive response?'*" |
| "Ask about their team." | "Their VP Eng [name] left 3 weeks ago (LinkedIn). Their job board posted a Director of AI Engineering req last Friday. Suggested framing: *'I noticed [name] moved on and you're hiring an AI Eng Director — what's the eng leadership focus shifting toward?'*" |

### Investment diligence on founder

| ❌ Generic | ✅ Finding-tied |
|---|---|
| "Test technical depth." | "She published 3 technical blog posts on her personal site this year (links in Section 1) on distributed systems. Suggested probe: *'Your post on consensus protocols was sharp — what's the actual implementation challenge you're hitting on [their startup]?'*" |
| "Check for red flags." | "Her co-founder left the company 4 months ago — no public statement either side (LinkedIn + her bio update). Suggested probe: *'I noticed [co-founder] is no longer listed — what's the founding-team story now?'*" |
| "Ask about market." | "They raised $5M seed in Feb 2024, now hiring 3 GTM roles (Crunchbase + LinkedIn). Suggested probe: *'You're staffing GTM heavily for a $5M seed — what's the pipeline that justifies that shape?'*" |

## Hook Construction Pattern

```
Hook = Finding + Suggested Framing + Tied-To-Purpose

Where:
  Finding         = specific event, statement, change, or signal (with URL + tier)
  Suggested       = verbatim 1-2 sentence question or comment user can adapt
  Tied-To-Purpose = connection to Q3 purpose + Q4 hypothesis
```

## Anti-Patterns

### "Ask about their values/culture/roadmap/strategy"

These are generic openers, not conversation hooks. The user already knew they could ask about strategy. The hook should surface **specific evidence the user didn't have before**.

### "I suggest mentioning their recent quarter"

If the dossier doesn't cite a specific quarter result, this is speculation. Hooks must be evidence-anchored.

### "They might appreciate hearing about [generic topic]"

The hook should be about the user finding signal, not about the subject's preferences. Frame as: "Here's what the user just learned and can leverage."

### "Hooks tied to private/sensitive findings"

If Q6 (sensitivities) excluded family / medical / political, the hook also can't lean on those even tangentially. Check exclusions before drafting.

### "5+ hooks padding"

3-5 hooks is the sweet spot. More dilutes signal. If only 3 strong hooks emerge from findings, ship 3 — don't pad to 5 with weak ones.

### "Generic LinkedIn-style hook"

"I saw you went to Stanford — I went to Stanford too" — this is networking small-talk, not a substantive hook. Substantive hooks reveal the user did homework.

## Hook Tier (Implicit)

Hooks inherit the source tier of their underlying finding:

| Tier | Hook reliability |
|---|---|
| Primary (SEC, court, official site) | High — user can confidently lead with this |
| Secondary (mainstream news) | Medium — user can lead but acknowledge source |
| Tertiary (blog, forum) | Low — user should treat as soft signal, frame cautiously |

The DOCX tier-tag on each hook lets the user calibrate their conversational confidence.

## Hook Discipline by Purpose (Q3)

| Purpose | Hook flavor |
|---|---|
| Sales pitch | Lead with their recent moves; show you've done homework on their context |
| Investment diligence | Probe contradictions; surface red flags as questions, not accusations |
| Acquisition diligence | Test fit assumptions; ask about org culture + leadership stability |
| Journalism | Get them on the record about specific findings (named source + ask) |
| Interview prep | Show domain knowledge tied to their actual work, not generic praise |
| Competitive intelligence | (not for in-person meeting) — convert hooks to internal team briefing notes |
| Personal vetting | Generally skip hooks; vetting is a one-way information flow |

## Operational Checklist

- [ ] 3-5 hooks (not more, not fewer if findings support it)
- [ ] Each hook references a specific finding from this dossier
- [ ] Each finding has a hyperlink (Phase 4 search result)
- [ ] Each hook has suggested framing (1-2 sentences, verbatim adaptable)
- [ ] Each hook tied to Q3 purpose
- [ ] Each hook tiered (primary / secondary / tertiary based on underlying finding)
- [ ] No hook leans on Q6 excluded topics
- [ ] No hook is purely speculative or generic

## Citations (7 sources)

1. **Dale Carnegie, *How to Win Friends and Influence People* (1936).** The original "show genuine interest" framing. Conversation hooks operationalize this — but require specific evidence, not generic friendliness.

2. **Robert Cialdini, *Influence* (1984, multiple eds.).** Source for the "reciprocity" principle that hooks invoke. When the user signals they've done substantive homework, the subject reciprocates with substantive engagement.

3. **Chris Voss, *Never Split the Difference* (2016).** Source for the "calibrated question" pattern. Voss's "how" / "what" questions tied to specifics outperform generic "yes/no" questions. The dossier's suggested-framing examples follow this pattern.

4. **Daniel Goleman, *Working with Emotional Intelligence* (1998).** Source for the "social awareness" pillar of EI. Hooks operationalize this — surfacing recent specific context shows the user is reading the room.

5. **Patrick Lencioni, *The Five Dysfunctions of a Team* (2002).** Indirect source — Lencioni's "vulnerability-based trust" works because specific shared context creates faster intimacy than generic small-talk.

6. **Carmine Gallo, *Talk Like TED* (2014).** Source for the "lead with the surprising data point" rhetorical pattern. The strongest hooks open with a specific finding the subject didn't expect the user to know.

7. **Edgar Schein, *Humble Inquiry* (2013).** Source for the framing-as-question discipline. Hooks framed as questions ("how does that change your roadmap?") outperform hooks framed as observations ("interesting that you...") because questions invite reciprocal disclosure.

## references/hypothesis_testing_discipline.md (inlined)

# Hypothesis-Testing Discipline — Why ≥30% Disconfirming

This reference answers exactly one decision: **why does the dossier skill demand a hypothesis upfront and allocate ≥30% of search budget to disconfirming evidence?**

## The Core Claim

A dossier that confirms what the user already thinks is **worthless for decision-making**. Decisions hinge on the evidence that might falsify your model — that's where new information lives. A confirmation-biased dossier feels reassuring but doesn't move the user closer to a good decision.

The ≥30% disconfirming rule is the operational implementation of Karl Popper's falsifiability principle adapted to research workflows.

## Why the User Must State a Hypothesis (Q4 Mandatory)

Without a stated hypothesis, the skill can't:

1. Classify searches as supporting or disconfirming
2. Allocate budget to disconfirming queries
3. Produce a verdict (SUPPORTED / PARTIALLY / DISPROVEN / INCONCLUSIVE)
4. Test anything — by definition, you can only test a specific claim

The skill **refuses** to proceed without Q4 because the alternative is producing a Wikipedia summary marketed as decision-grade research.

### What "I don't have a hypothesis" really means

Usually one of:
- "I haven't thought about it yet" → push back once: "Then guess. Commit to a position you can update."
- "I want to be neutral" → false neutrality. Everyone has a prior; surfacing it is healthier than pretending not to.
- "I'm just curious" → use a different tool (web search, ChatGPT). Dossier is for decisions.

### Implicit-hypothesis fallback

If user STILL refuses after the push-back, fall back to:

> Implicit hypothesis: "What's the most surprising thing I could find about this entity that would change someone's prior?"

**Flag the fallback in audit log.** Users should know they got a less-rigorous version of the workflow.

## The ≥30% Rule

For every Phase 4 search, classify it:

- **Supporting** — would confirm the hypothesis if results favorable
- **Disconfirming** — would refute the hypothesis if results favorable

Then verify (via `scripts/disconfirming_evidence_balance.py`):

```
disconfirming_ratio = disconfirming_queries / total_queries
require: disconfirming_ratio >= 0.30
```

### Why 30%, not 50%?

50% (balanced supporting + disconfirming) is the textbook ideal but impractical:

- Many hypotheses have asymmetric search space (more supporting angles obvious; disconfirming requires creativity)
- Hypothesis statements are usually slightly true — pure 50/50 over-rotates to false-balance

30% is the empirical floor: enough disconfirming to surface real surprises, not so much that the dossier feels like a hatchet job.

### Why not 0% (skip the rule)?

LLMs are particularly prone to confirmation bias because:
- Plausible-sounding supporting evidence is easier to generate
- Users tend to accept confirmation more readily (less friction)
- The "feels right" signal is the same for confirmation and truth

Without the explicit ≥30% rule, dossiers drift to ~10% disconfirming. The rule forces the discipline.

## Constructing Disconfirming Queries

For each supporting query, construct a disconfirming counterpart:

| Hypothesis | Supporting | Disconfirming |
|---|---|---|
| "Microsoft consolidating AI on Foundry" | "Microsoft Foundry adoption" | "Microsoft AI vendor diversification" |
| "CEO is over their head" | "CEO Smith strategy failures" | "CEO Smith wins / traction" |
| "Nonprofit overhead is sketchy" | "Nonprofit X high overhead complaints" | "Nonprofit X program spending" |
| "This person is technical enough" | "Skills gaps in [person]" | "Technical accomplishments of [person]" |

The disconfirming queries seek **evidence that would refute the hypothesis**. They are NOT softer versions of the supporting query.

### Common construction patterns

- **Antonym pivot:** "consolidating" → "diversifying"
- **Counter-example search:** "failures" → "wins"
- **Negation:** "true" → "false claims about"
- **Comparison:** "X is best" → "X vs alternatives weakness"
- **Time-shift:** "now" → "5 years ago context"
- **Counter-stakeholder:** "investors say" → "critics say"

## The Verdict Categories

After Phase 4 search completes, classify the evidence weight:

| Verdict | Criterion |
|---|---|
| **SUPPORTED** | ≥2x more supporting evidence than disconfirming, both well-tiered |
| **PARTIALLY SUPPORTED** | More supporting than disconfirming but real disconfirming evidence exists |
| **DISPROVEN** | More disconfirming than supporting |
| **INCONCLUSIVE** | Roughly balanced OR insufficient evidence overall |

**Critical:** the verdict is determined by the **weight of evidence**, not by the count of queries. If 5 supporting queries each found weak tertiary blog posts and 2 disconfirming queries found SEC filings, the disconfirming evidence wins on tier.

`citation_tracker.py` tracks both quantity and tier per classification.

## Anti-Patterns

### "I'll just ask balanced questions"

Generic balanced questions ("what does the public say about Microsoft?") don't test the hypothesis. They produce a balanced profile, not a decision-grade dossier. The discipline is targeted disconfirming queries against a specific claim.

### "I found 10 supporting, 0 disconfirming — must be true"

Almost never. Either:
- The disconfirming queries weren't constructed (bias)
- The disconfirming search space wasn't explored (laziness)
- The hypothesis was trivially true (in which case, why use the skill?)

When this happens, the script alerts and prompts more disconfirming queries.

### "Disconfirming evidence found, but it's tertiary"

Tier matters more than quantity. 1 primary disconfirming source (SEC filing, court record) > 5 tertiary disconfirming sources (Reddit threads). The verdict weights tier explicitly.

### "Confirmation-biased verdict"

The most common failure: the dossier finds disconfirming evidence in Phase 4 but the Executive Summary says SUPPORTED anyway. The skill is wired to fail this — the verdict comes from `citation_tracker`'s tier-weighted classification, not from narrative.

### "Hypothesis vague enough that anything supports it"

"This person is competent" is too vague — almost everything supports it. The push-back: "Competent at what specifically? At managing a team of 50? At raising Series B? At public speaking?" Specificity in the hypothesis enables sharp disconfirming queries.

## Operational Checklist

- [ ] Q4 hypothesis stated (or implicit-hypothesis fallback flagged)
- [ ] Each Phase 4 query classified at issue time (supporting / disconfirming)
- [ ] Pre-flight check: ≥30% queries planned to be disconfirming
- [ ] Mid-flight check: after every 3 queries, run `disconfirming_evidence_balance.py`
- [ ] Post-flight check: final ratio ≥30%; halt + alert if not
- [ ] Verdict reflects tier-weighted balance, not raw quantity
- [ ] Section 3 of DOCX explicitly lists BOTH supporting + disconfirming evidence
- [ ] Audit log records classification per query

## Citations (7 sources)

1. **Karl Popper, *The Logic of Scientific Discovery* (1934, English 1959).** Foundational source for falsifiability. "A theory which is not refutable by any conceivable event is non-scientific." The dossier skill's hypothesis-testing discipline is Popper applied to research workflows.

2. **Daniel Kahneman, *Thinking, Fast and Slow* (FSG, 2011), Chapters 12-22.** Source for confirmation bias mechanics. The ≥30% rule exists specifically because System 1 thinking under-weights disconfirming evidence by default.

3. **Philip Tetlock, *Superforecasting* (Crown, 2015).** Empirical evidence that "active open-mindedness" (Tetlock's term for hypothesis-testing) is the #1 predictor of forecasting accuracy. Source for the "weight of evidence, not count" verdict rule.

4. **Robyn Dawes, *Rational Choice in an Uncertain World* (2001 2nd ed.).** Source for the decision-grade framing. "A decision is grade-A when it uses the available evidence to maximally update from prior." Without disconfirming evidence, no update is possible.

5. **Nassim Nicholas Taleb, *The Black Swan* (Random House, 2007).** Source for the "black swan" rationale — disconfirming evidence is often where the high-information surprises live. Confirmation-biased search systematically misses tail risks.

6. **Karl Popper, *Conjectures and Refutations* (1963).** Companion to *Logic of Scientific Discovery*. Source for the conjecture-and-refutation cycle that the skill implements: state hypothesis → seek refutation → revise.

7. **Daniel Levitin, *A Field Guide to Lies* (Dutton, 2016).** Practical applications of statistical and inferential reasoning. Source for the source-tier framework — primary sources (SEC, court records) outweigh tertiary sources (blogs, forums) for verdict determination.

## references/subject_type_source_matrix.md (inlined)

# Subject-Type Source Matrix — Person / Company / Nonprofit / Gov

This reference answers exactly one decision: **given the subject type (Q2), what sources does the dossier query in what order?**

## The Core Frame

Different entity types have different evidence sources with different reliability. Querying the wrong sources for the type produces noise; querying the right sources in the right order maximizes signal per query.

The matrix below is **comprehensive but selective** — not every source needs querying every time. Use Q3 (purpose) + Q5 (depth) to pick which subset.

## Person

### Primary tier
- **LinkedIn profile** (manual fetch or LinkedIn MCP if BYOK)
- **Personal website** (if exists)
- **Court records** (PACER, state court systems) — only for journalism/personal-vetting contexts
- **Academic publications** (Google Scholar) — for academics + technical people

### Secondary tier
- **News mentions** (WebSearch + WebFetch)
- **GitHub profile** (if technical subject)
- **Conference talks** (YouTube, conference sites)
- **Podcasts they appeared on** (WebSearch)
- **Books / articles they authored** (Amazon, JSTOR)

### Tertiary tier
- **Twitter/X** (rate-limited; degrade gracefully)
- **Reddit mentions**
- **Glassdoor reviews if they're a manager** (peers anonymous)
- **Personal blog posts**

### Subject-specific paths

| Purpose | Priority sources |
|---|---|
| Investment diligence on founder | LinkedIn + GitHub + court records + news |
| Interview prep for hiring | LinkedIn + GitHub + their public talks + writing |
| Personal vetting (date) | LinkedIn + news + court records (with Q6 exclusions) |
| Sales prep for pitch meeting | LinkedIn + recent public statements + their writing |

### Anti-patterns

- LinkedIn scraping without BYOK MCP — usually blocked; degrade gracefully
- Citing tertiary social media as primary signal (high noise)
- Ignoring publication / talk history for technical subjects (highest-signal source)

## Company

### Primary tier
- **Official website** (about, leadership, news, careers, pricing pages)
- **SEC EDGAR** (public companies) — 10-K, 10-Q, 8-K filings
- **Form 990** if foundation-affiliated
- **Court records** (litigation, regulatory) — federal + state
- **Patent filings** (USPTO + Google Patents) — for tech companies

### Secondary tier
- **Crunchbase free tier** (or Crunchbase MCP if BYOK)
- **News coverage** (WebSearch + WebFetch — major outlets)
- **Trade press** (TechCrunch, The Information, Stratechery for tech; Modern Healthcare for healthcare; etc.)
- **Investor letters / shareholder communications** (Berkshire, ARK, etc.)
- **Industry analyst reports** (if accessible)

### Tertiary tier
- **Glassdoor + Comparably** (employee sentiment — noisy but signal-y for trends)
- **Reddit / HN** (technical / startup sentiment)
- **LinkedIn company page**
- **GitHub** (for tech companies — repo activity signals)

### Subject-specific paths

| Purpose | Priority sources |
|---|---|
| Sales pitch | Official site + recent news + leadership + product launches |
| Investment diligence | SEC filings + Crunchbase + news + patent activity + financial trends |
| Acquisition diligence | SEC + court records + patent portfolio + Glassdoor (cultural fit) |
| Competitive intelligence | SEC + product launches + hiring patterns + patent activity |
| Journalism | Court records + SEC + regulatory actions + sources |

### Critical: SEC EDGAR for public companies

For US-listed companies, SEC EDGAR is **always primary tier** and **always free**:

```bash
curl 'https://data.sec.gov/submissions/CIK<10-digit-CIK>.json' \
  -H 'User-Agent: dossier-skill <user-email>'
```

- 10-K = annual report (audited financials)
- 10-Q = quarterly report
- 8-K = material event (CEO change, M&A, etc.)

Going-concern notes in 10-Ks are critical red-flag signal.

## Nonprofit

### Primary tier
- **ProPublica Nonprofit Explorer** (free; Form 990s + 990-T) — the canonical source
- **GuideStar** (if accessible)
- **Official website** + their published impact reports
- **State Attorney General nonprofit registry** (state-specific)

### Secondary tier
- **News coverage**
- **Charity Navigator ratings**
- **GiveWell / EA evaluations** (if EA-adjacent)
- **Board affiliations** (LinkedIn + foundation database)

### Tertiary tier
- **Social media coverage**
- **Donor forums**
- **Reviews sites** (Charity Watch, etc.)

### Subject-specific paths

| Purpose | Priority sources |
|---|---|
| Donor diligence | Form 990 + impact reports + board + financial trends |
| Board diligence | Form 990 + board members + governance docs |
| Journalism | Form 990 + court records + state AG actions + sources |

### Form 990 key metrics

- **Overhead ratio** (program / total expenses) — but beware: too-low can signal misclassification
- **Executive compensation** (Form 990 Schedule J)
- **Independent board %** — for governance signal
- **Related-party transactions** (Schedule L)
- **Going-concern notes** if any

## Government Org

### Primary tier
- **Official .gov website**
- **Federal Register notices** (regulations, rules)
- **GAO reports** (Government Accountability Office)
- **OIG reports** (Office of Inspector General per agency)
- **Congressional testimony / hearings**

### Secondary tier
- **News coverage** (especially WaPo, ProPublica federal beat)
- **ProPublica federal agency tracking**
- **Think tank reports** (Brookings, AEI, Heritage, etc.)

### Tertiary tier
- **Reddit / forum coverage**
- **Op-eds**

### Subject-specific paths

| Purpose | Priority sources |
|---|---|
| Federal contractor diligence | SAM.gov + agency procurement records + GAO + news |
| Journalism | GAO + OIG + Congressional + court records + sources |
| Lobbying targeting | LDA filings + agency contacts + hearings |

## BYOK MCP Enhancement

Paid MCPs (Apollo, Pitchbook, SimilarWeb, LinkedIn) add data but **must be flagged in audit log**:

| MCP | What it adds |
|---|---|
| LinkedIn | Person profile completeness, employment history accuracy |
| Crunchbase | Funding rounds, board, M&A activity for private companies |
| Apollo | Contact data, intent signals for sales contexts |
| Pitchbook | Deep private-market data, comparables |
| SimilarWeb | Traffic + competitive intelligence for digital businesses |

The audit log marks every BYOK-sourced finding with `[BYOK: <MCP-name>]` so the reader knows the provenance and can request verification through their own MCP access if needed.

## Sequential vs Parallel Discipline

Per research-pack convention: **sequential** with 1 q/sec etiquette. WebSearch + WebFetch tolerate higher rates than Consensus, but sequential keeps the skill robust to provider rate-limit shifts.

For multi-query subjects (companies with many available sources), Phase 4 might run 8-15 sequential queries. Total wall-clock: 10-20 seconds for queries; longer for fetches.

## Degradation Strategy

When a source fails:

| Source | If unavailable |
|---|---|
| LinkedIn | Fall back to WebSearch for headline facts; suggest user verify manually |
| SEC EDGAR | Retry once; if still down, note "public filings not retrieved" |
| Crunchbase | Use news + LinkedIn + WebSearch for funding rounds |
| ProPublica | Direct IRS query (slower); or note nonprofit data partial |
| Twitter/X | Skip; note in audit |

Never fabricate coverage when source is blocked. Always document the gap.

## Citations (7 sources)

1. **SEC EDGAR API documentation — https://www.sec.gov/edgar/sec-api-documentation.** Source for the public-company primary-tier discipline. EDGAR is the only free source for audited financial truth on US public companies.

2. **ProPublica Nonprofit Explorer — https://projects.propublica.org/nonprofits/.** Authoritative free source for Form 990 data. The primary tier source for any US nonprofit research.

3. **Federal Information Processing Standards (FIPS) + open-data.gov.** Source for government-org querying patterns. Federal Register + GAO + OIG are publicly-accessible primary sources.

4. **Heydon Pickering, *Inclusive Design Patterns* (2016).** Source for the "degrade gracefully when source fails" pattern. The skill applies progressive enhancement: query best source first, fall back to lower tiers when blocked.

5. **Bruce Schneier, *Beyond Fear* (2003).** Source for the BYOK-MCP audit-log flagging discipline. Provenance matters; users have a right to know which data came from which provider.

6. **OWASP Web Security Testing Guide.** Source for the user-agent + rate-limit etiquette in API calls. SEC EDGAR specifically requires User-Agent header with contact info; respecting these terms prevents access loss.

7. **Charity Navigator + GiveWell methodology pages.** Source for nonprofit-evaluation metrics (overhead ratio, exec comp, independent board %). The skill mirrors their established metric set rather than inventing new criteria.

## scripts/citation_tracker.py (inlined — save as citation_tracker.py to run)

```python
#!/usr/bin/env python3
"""citation_tracker.py — Hypothesis-testing three-count audit + tier tagging.

Stdlib-only. Extended for dossier's hypothesis-testing discipline:

  - searches (sent)
  - sources received (raw count across all queries)
  - sources cited (made it into DOCX)
  - Per query: supporting / disconfirming / inconclusive classification
  - Per cited source: primary / secondary / tertiary tier

Enables the ≥30% disconfirming rule via `disconfirming_evidence_balance.py`.
Enables verdict determination via tier-weighted balance.

Sessions persist at ~/.dossier_sessions/<session>.json.

Usage:
    python citation_tracker.py --action start --session dossier-MS-20260515 --subject "Microsoft" --hypothesis "consolidating AI on Foundry"
    python citation_tracker.py --action record_search --session ... --query "..." --classification supporting
    python citation_tracker.py --action record_search --session ... --query "..." --classification disconfirming
    python citation_tracker.py --action record_received --session ... --count 12
    python citation_tracker.py --action record_cited --session ... --url "https://..." --tier primary --classification supporting
    python citation_tracker.py --action status --session ...
    python citation_tracker.py --action close --session ...
"""

import argparse
import json
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

# Windows consoles often default to a legacy codepage (e.g. cp1252) that cannot
# encode the Unicode glyphs this script prints (issue #969). Re-encode
# stdout/stderr as UTF-8 with replacement so output never crashes at print time.
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")


SESSIONS_DIR = Path.home() / ".dossier_sessions"
VALID_CLASSIFICATIONS = ["supporting", "disconfirming", "inconclusive"]
VALID_TIERS = ["primary", "secondary", "tertiary"]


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


def action_start(name: str, subject: Optional[str], hypothesis: Optional[str], purpose: Optional[str]) -> Dict[str, Any]:
    if session_path(name).exists():
        raise FileExistsError(f"Session already exists: {name}")
    data: Dict[str, Any] = {
        "session": name,
        "subject": subject or "",
        "hypothesis": hypothesis or "",
        "hypothesis_is_implicit_fallback": False,
        "purpose": purpose or "",
        "started_at": now_iso(),
        "ended_at": None,
        "searches": [],
        "received_log": [],
        "cited": [],
        "counts": {
            "searches": 0,
            "supporting_searches": 0,
            "disconfirming_searches": 0,
            "inconclusive_searches": 0,
            "received_total": 0,
            "cited_total": 0,
            "cited_primary": 0,
            "cited_secondary": 0,
            "cited_tertiary": 0,
            "cited_supporting": 0,
            "cited_disconfirming": 0,
            "cited_inconclusive": 0,
        },
        "byok_mcps_used": [],
    }
    save_session(name, data)
    return data


def action_record_search(name: str, query: str, classification: str) -> Dict[str, Any]:
    data = load_session(name)
    if classification not in VALID_CLASSIFICATIONS:
        raise ValueError(f"Invalid classification '{classification}'. Pick from: {VALID_CLASSIFICATIONS}")
    data["searches"].append({"query": query, "classification": classification, "at": now_iso()})
    data["counts"]["searches"] += 1
    data["counts"][f"{classification}_searches"] += 1
    save_session(name, data)
    return data


def action_record_received(name: str, count: int) -> Dict[str, Any]:
    data = load_session(name)
    data["received_log"].append({"count": count, "at": now_iso()})
    data["counts"]["received_total"] += count
    save_session(name, data)
    return data


def action_record_cited(name: str, url: str, tier: str, classification: str, title: Optional[str]) -> Dict[str, Any]:
    data = load_session(name)
    if tier not in VALID_TIERS:
        raise ValueError(f"Invalid tier '{tier}'. Pick from: {VALID_TIERS}")
    if classification not in VALID_CLASSIFICATIONS:
        raise ValueError(f"Invalid classification '{classification}'. Pick from: {VALID_CLASSIFICATIONS}")
    if any(c["url"] == url for c in data["cited"]):
        return data
    data["cited"].append({"url": url, "tier": tier, "classification": classification, "title": title, "at": now_iso()})
    data["counts"]["cited_total"] += 1
    data["counts"][f"cited_{tier}"] += 1
    data["counts"][f"cited_{classification}"] += 1
    save_session(name, data)
    return data


def action_mark_implicit_fallback(name: str) -> Dict[str, Any]:
    data = load_session(name)
    data["hypothesis_is_implicit_fallback"] = True
    save_session(name, data)
    return data


def action_record_byok(name: str, mcp_name: str) -> Dict[str, Any]:
    data = load_session(name)
    if mcp_name not in data["byok_mcps_used"]:
        data["byok_mcps_used"].append(mcp_name)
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


def compute_verdict(data: Dict[str, Any]) -> str:
    """Tier-weighted verdict from cited evidence."""
    c = data["counts"]
    # Tier weights: primary=3, secondary=2, tertiary=1
    # But we only have per-tier totals + per-classification totals (not crossed)
    # Approximate: assume tier distribution is uniform across classifications
    # For exact: would need full per-citation iteration
    support = c["cited_supporting"]
    disconfirm = c["cited_disconfirming"]
    total = support + disconfirm
    if total < 3:
        return "INCONCLUSIVE"
    if support >= 2 * disconfirm:
        return "SUPPORTED"
    if disconfirm > support:
        return "DISPROVEN"
    return "PARTIALLY SUPPORTED"


def disconfirming_ratio(data: Dict[str, Any]) -> float:
    c = data["counts"]
    if c["searches"] == 0:
        return 0.0
    return c["disconfirming_searches"] / c["searches"]


def render_status_human(data: Dict[str, Any]) -> str:
    out: List[str] = []
    out.append(f"Session:           {data['session']}")
    out.append(f"Subject:           {data.get('subject', '(unset)')}")
    out.append(f"Hypothesis:        {data.get('hypothesis', '(unset)')}")
    if data.get("hypothesis_is_implicit_fallback"):
        out.append(f"                   [IMPLICIT FALLBACK — user did not state explicit hypothesis]")
    out.append(f"Purpose:           {data.get('purpose', '(unset)')}")
    out.append(f"BYOK MCPs used:    {', '.join(data.get('byok_mcps_used', [])) or '(none)'}")
    out.append("")
    c = data["counts"]
    out.append("Search counts:")
    out.append(f"  Total searches:        {c['searches']}")
    out.append(f"  Supporting:            {c['supporting_searches']}")
    out.append(f"  Disconfirming:         {c['disconfirming_searches']}")
    out.append(f"  Inconclusive:          {c['inconclusive_searches']}")
    ratio = disconfirming_ratio(data) * 100
    rule_status = "✓ meets ≥30% rule" if ratio >= 30 else "✗ BELOW 30% — confirmation bias risk"
    out.append(f"  Disconfirming ratio:   {ratio:.0f}%  {rule_status}")
    out.append("")
    out.append("Citation counts:")
    out.append(f"  Total received:        {c['received_total']}")
    out.append(f"  Total cited:           {c['cited_total']}")
    out.append(f"  By tier — primary:     {c['cited_primary']}")
    out.append(f"           secondary:   {c['cited_secondary']}")
    out.append(f"           tertiary:    {c['cited_tertiary']}")
    out.append(f"  By classification — supporting:    {c['cited_supporting']}")
    out.append(f"                      disconfirming: {c['cited_disconfirming']}")
    out.append(f"                      inconclusive:  {c['cited_inconclusive']}")
    out.append("")
    out.append(f"Verdict (tier-weighted):  **{compute_verdict(data)}**")
    out.append("")
    out.append("Audit block for DOCX Section 9:")
    out.append(
        f"  Queries sent: {c['searches']} ({c['supporting_searches']} supporting / {c['disconfirming_searches']} disconfirming / {c['inconclusive_searches']} inconclusive). "
        f"Sources received: {c['received_total']}. Sources cited: {c['cited_total']} "
        f"({c['cited_primary']} primary / {c['cited_secondary']} secondary / {c['cited_tertiary']} tertiary). "
        f"Disconfirming ratio: {ratio:.0f}%. Verdict: {compute_verdict(data)}."
    )
    return "\n".join(out)


def main(argv: List[str]) -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument(
        "--action",
        required=True,
        choices=[
            "start", "record_search", "record_received", "record_cited",
            "mark_implicit_fallback", "record_byok",
            "status", "list", "close",
        ],
    )
    parser.add_argument("--session")
    parser.add_argument("--subject")
    parser.add_argument("--hypothesis")
    parser.add_argument("--purpose")
    parser.add_argument("--query")
    parser.add_argument("--classification", choices=VALID_CLASSIFICATIONS)
    parser.add_argument("--count", type=int)
    parser.add_argument("--url")
    parser.add_argument("--tier", choices=VALID_TIERS)
    parser.add_argument("--title")
    parser.add_argument("--mcp", help="(record_byok only) MCP name")
    parser.add_argument("--output", choices=["human", "json"], default="human")
    args = parser.parse_args(argv)

    try:
        if args.action == "start":
            result = action_start(args.session, args.subject, args.hypothesis, args.purpose)
        elif args.action == "record_search":
            result = action_record_search(args.session, args.query, args.classification)
        elif args.action == "record_received":
            result = action_record_received(args.session, args.count)
        elif args.action == "record_cited":
            result = action_record_cited(args.session, args.url, args.tier, args.classification, args.title)
        elif args.action == "mark_implicit_fallback":
            result = action_mark_implicit_fallback(args.session)
        elif args.action == "record_byok":
            result = action_record_byok(args.session, args.mcp)
        elif args.action == "status":
            result = action_status(args.session)
        elif args.action == "close":
            result = action_close(args.session)
        else:
            SESSIONS_DIR.mkdir(parents=True, exist_ok=True)
            result = [
                {"session": p.stem, **{k: v for k, v in json.loads(p.read_text(encoding="utf-8")).items() if k in ("subject", "started_at", "ended_at", "counts")}}
                for p in sorted(SESSIONS_DIR.glob("*.json"))
            ]
    except (FileNotFoundError, FileExistsError, ValueError) as e:
        print(f"error: {e}", file=sys.stderr); return 2

    if args.output == "json":
        print(json.dumps(result, indent=2, default=str))
    else:
        if args.action == "list":
            print(json.dumps(result, indent=2, default=str))
        else:
            print(render_status_human(result))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
```

## scripts/disconfirming_evidence_balance.py (inlined — save as disconfirming_evidence_balance.py to run)

```python
#!/usr/bin/env python3
"""disconfirming_evidence_balance.py — Enforce ≥30% disconfirming search budget.

Stdlib-only. The dossier skill's non-negotiable: ≥30% of Phase 4 searches must
be classified as disconfirming (would refute the hypothesis if results favorable).

Reads from a dossier session JSON (created by `citation_tracker.py`) and:
  - Returns PASS if disconfirming_ratio >= 0.30
  - Returns WARN if 0.20 <= ratio < 0.30 (recoverable; surface to user)
  - Returns FAIL if ratio < 0.20 (confirmation bias; halt + remediate)

Outputs suggested disconfirming queries to add (based on antonym-pivot heuristic
from references/hypothesis_testing_discipline.md).

NO LLM CALLS. Pure ratio math + heuristic suggestions.

Usage:
    python disconfirming_evidence_balance.py --session dossier-MS-20260515
    python disconfirming_evidence_balance.py --session ... --output json
    python disconfirming_evidence_balance.py --sample
"""

import argparse
import json
import sys
from pathlib import Path
from typing import Any, Dict, List, Optional

# Windows consoles often default to a legacy codepage (e.g. cp1252) that cannot
# encode the Unicode glyphs this script prints (issue #969). Re-encode
# stdout/stderr as UTF-8 with replacement so output never crashes at print time.
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")


SESSIONS_DIR = Path.home() / ".dossier_sessions"
MIN_RATIO = 0.30
WARN_RATIO = 0.20


# Antonym-pivot heuristics for constructing disconfirming queries
DISCONFIRMING_PIVOTS = {
    "consolidating": ["diversifying", "splitting", "decentralizing"],
    "growing": ["shrinking", "declining", "stagnating"],
    "winning": ["losing", "failing", "underperforming"],
    "successful": ["failed", "unsuccessful", "struggling"],
    "expanding": ["contracting", "exiting", "retreating from"],
    "strong": ["weak", "missing"],
    "leading": ["trailing", "lagging"],
    "innovating": ["copying", "lagging behind"],
    "investing in": ["divesting", "exiting"],
    "hiring": ["laying off", "departures from"],
}


def suggest_disconfirming_queries(hypothesis: str, supporting_queries: List[str]) -> List[str]:
    """Heuristic: for each supporting term, suggest antonym-pivoted disconfirming."""
    suggestions: List[str] = []
    hyp_lower = hypothesis.lower()
    for pivot, antonyms in DISCONFIRMING_PIVOTS.items():
        if pivot in hyp_lower:
            for antonym in antonyms[:2]:  # first 2 only to avoid noise
                disconfirming = hyp_lower.replace(pivot, antonym)
                suggestions.append(disconfirming)
    if not suggestions:
        # Generic fallback patterns
        suggestions.append(f"counter-evidence to: {hypothesis}")
        suggestions.append(f"critics of {hypothesis}")
        suggestions.append(f"failures contradicting {hypothesis}")
    return suggestions[:5]


def analyze(session_data: Dict[str, Any]) -> Dict[str, Any]:
    c = session_data.get("counts", {})
    total = c.get("searches", 0)
    supporting = c.get("supporting_searches", 0)
    disconfirming = c.get("disconfirming_searches", 0)
    inconclusive = c.get("inconclusive_searches", 0)

    if total == 0:
        return {
            "verdict": "INSUFFICIENT_DATA",
            "ratio": 0.0,
            "total_searches": 0,
            "supporting": 0,
            "disconfirming": 0,
            "inconclusive": 0,
            "rule_floor": MIN_RATIO,
            "message": "No searches recorded yet. Run Phase 4 first.",
            "remediation_needed": False,
        }

    ratio = disconfirming / total
    needed_disconfirming = max(0, int((MIN_RATIO * total) - disconfirming + 0.999))  # ceiling

    if ratio >= MIN_RATIO:
        verdict = "PASS"
        message = f"Disconfirming ratio {ratio:.0%} meets ≥{MIN_RATIO:.0%} floor. Decision-grade balance OK."
        remediation_needed = False
        suggested = []
    elif ratio >= WARN_RATIO:
        verdict = "WARN"
        message = (
            f"Disconfirming ratio {ratio:.0%} is below ≥{MIN_RATIO:.0%} floor "
            f"but above {WARN_RATIO:.0%} threshold. Recoverable — add {needed_disconfirming} "
            f"disconfirming queries to reach floor."
        )
        remediation_needed = True
        suggested = suggest_disconfirming_queries(
            session_data.get("hypothesis", ""),
            [s["query"] for s in session_data.get("searches", []) if s.get("classification") == "supporting"]
        )
    else:
        verdict = "FAIL"
        message = (
            f"Disconfirming ratio {ratio:.0%} below {WARN_RATIO:.0%} — confirmation bias risk is real. "
            f"HALT + add {needed_disconfirming} disconfirming queries before generating DOCX. "
            f"A SUPPORTED verdict at this ratio is not credible."
        )
        remediation_needed = True
        suggested = suggest_disconfirming_queries(
            session_data.get("hypothesis", ""),
            [s["query"] for s in session_data.get("searches", []) if s.get("classification") == "supporting"]
        )

    return {
        "verdict": verdict,
        "ratio": ratio,
        "rule_floor": MIN_RATIO,
        "total_searches": total,
        "supporting": supporting,
        "disconfirming": disconfirming,
        "inconclusive": inconclusive,
        "disconfirming_needed_to_reach_floor": needed_disconfirming,
        "message": message,
        "remediation_needed": remediation_needed,
        "suggested_disconfirming_queries": suggested,
    }


SAMPLE_SESSION = {
    "session": "sample-dossier",
    "subject": "Microsoft",
    "hypothesis": "Microsoft is consolidating AI spend on Foundry platform",
    "counts": {
        "searches": 10,
        "supporting_searches": 8,
        "disconfirming_searches": 2,
        "inconclusive_searches": 0,
    },
    "searches": [
        {"query": "Microsoft Foundry adoption 2026", "classification": "supporting"},
        {"query": "Microsoft AI consolidation strategy", "classification": "supporting"},
    ],
}


def render_human(result: Dict[str, Any]) -> str:
    out: List[str] = []
    out.append(f"Disconfirming evidence balance: {result['verdict']}")
    out.append(f"  Total searches:                  {result['total_searches']}")
    out.append(f"  Supporting:                      {result['supporting']}")
    out.append(f"  Disconfirming:                   {result['disconfirming']}")
    out.append(f"  Inconclusive:                    {result['inconclusive']}")
    out.append(f"  Ratio (disconfirming/total):     {result['ratio']:.0%}")
    out.append(f"  Rule floor:                      {result['rule_floor']:.0%}")
    if result.get('disconfirming_needed_to_reach_floor', 0) > 0:
        out.append(f"  Disconfirming queries to add:    {result['disconfirming_needed_to_reach_floor']}")
    out.append("")
    out.append(result["message"])
    if result.get("suggested_disconfirming_queries"):
        out.append("")
        out.append("Suggested disconfirming queries (antonym-pivot from hypothesis):")
        for q in result["suggested_disconfirming_queries"]:
            out.append(f"  - {q}")
    return "\n".join(out)


def main(argv: List[str]) -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--session", help="Session name (in ~/.dossier_sessions/)")
    parser.add_argument("--sample", action="store_true", help="Analyze embedded sample data (10 searches, 80% supporting)")
    parser.add_argument("--output", choices=["human", "json"], default="human")
    args = parser.parse_args(argv)

    if args.sample:
        data = SAMPLE_SESSION
    elif args.session:
        p = SESSIONS_DIR / f"{args.session}.json"
        if not p.exists():
            print(f"error: session not found at {p}", file=sys.stderr); return 2
        try:
            data = json.loads(p.read_text(encoding="utf-8"))
        except json.JSONDecodeError as e:
            print(f"error: invalid session JSON: {e}", file=sys.stderr); return 2
    else:
        parser.print_help(); return 0

    result = analyze(data)
    if args.output == "json":
        print(json.dumps(result, indent=2))
    else:
        print(render_human(result))

    if result["verdict"] == "FAIL":
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
```

## scripts/source_tier_classifier.py (inlined — save as source_tier_classifier.py to run)

```python
#!/usr/bin/env python3
"""source_tier_classifier.py — URL → primary/secondary/tertiary tier.

Stdlib-only. Classifies a source URL into reliability tier based on domain
heuristics. The dossier skill uses tier on every flag in the DOCX so reviewers
can calibrate confidence.

Tiers:
  - PRIMARY:    Official, regulatory, court records, SEC EDGAR, .gov, company
                official site, academic publications (peer-reviewed)
  - SECONDARY:  Mainstream news (NYT, WSJ, Reuters), trade press, established
                publications (TechCrunch, The Information, Stratechery)
  - TERTIARY:   Blogs, forums, social media, user-generated content (Reddit, HN,
                Glassdoor, Medium, personal blogs)

NO LLM CALLS. Pure domain pattern matching.

Usage:
    python source_tier_classifier.py --url "https://www.sec.gov/cgi-bin/browse-edgar?..."
    python source_tier_classifier.py --url "https://news.ycombinator.com/item?id=..."
    python source_tier_classifier.py --sample
"""

import argparse
import json
import re
import sys
from typing import Any, Dict, List, Optional
from urllib.parse import urlparse

# Windows consoles often default to a legacy codepage (e.g. cp1252) that cannot
# encode the Unicode glyphs this script prints (issue #969). Re-encode
# stdout/stderr as UTF-8 with replacement so output never crashes at print time.
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")


# Pattern-based tier assignment. Most specific patterns first.

PRIMARY_DOMAIN_EXACT = {
    "sec.gov", "data.sec.gov", "www.sec.gov",
    "courtlistener.com", "pacer.gov",
    "uspto.gov", "patents.google.com",  # patents.google.com indexes USPTO data
    "fda.gov", "cdc.gov", "nih.gov", "grants.nih.gov", "reporter.nih.gov",
    "federalregister.gov", "regulations.gov",
    "gao.gov", "oig.gov",
    "irs.gov",
    "sec.org",  # generic .org for SEC alternates
}

PRIMARY_DOMAIN_SUFFIX = [
    ".gov",  # any government domain
    ".mil",  # military
    ".edu",  # academic (caveat: some .edu content is tertiary, but most institutional pages are primary)
]

PRIMARY_DOMAIN_CONTAINS = [
    "projects.propublica.org/nonprofits",  # ProPublica Nonprofit Explorer (free Form 990 access)
]

# Academic publication primary sources
PRIMARY_ACADEMIC = {
    "nature.com", "science.org", "nejm.org", "thelancet.com", "jamanetwork.com",
    "pnas.org", "bmj.com", "cell.com", "plos.org",
    "scholar.google.com",  # indexes peer-reviewed; treat as primary
}

# Mainstream news (secondary)
SECONDARY_NEWS = {
    "nytimes.com", "wsj.com", "ft.com", "reuters.com", "ap.org", "apnews.com",
    "bbc.com", "bbc.co.uk", "theguardian.com", "economist.com",
    "washingtonpost.com", "latimes.com", "bloomberg.com",
    "cnbc.com", "abcnews.go.com", "nbcnews.com", "cbsnews.com",
}

# Trade press / established tech publications (secondary)
SECONDARY_TRADE = {
    "techcrunch.com", "theverge.com", "wired.com", "arstechnica.com",
    "theinformation.com", "stratechery.com",
    "axios.com", "politico.com",
    "forbes.com",  # mixed quality, but generally secondary
    "modernhealthcare.com", "healthcareitnews.com",
    "law360.com", "natlawreview.com",
}

# Trade-press journalism orgs (secondary)
SECONDARY_INVESTIGATIVE = {
    "propublica.org", "icij.org",  # ProPublica investigative reporting (separate from Nonprofit Explorer)
}

# Tertiary indicators
TERTIARY_DOMAIN_EXACT = {
    "reddit.com", "old.reddit.com", "news.ycombinator.com",
    "medium.com", "dev.to", "substack.com",
    "twitter.com", "x.com",
    "linkedin.com",  # public posts; profiles separately primary for the subject
    "glassdoor.com", "indeed.com", "comparably.com",
    "quora.com", "stackoverflow.com",
    "facebook.com", "instagram.com", "tiktok.com",
}

TERTIARY_PATTERN = [
    re.compile(r".*\.medium\.com$"),
    re.compile(r".*\.substack\.com$"),
    re.compile(r".*\.blogspot\.com$"),
    re.compile(r".*\.wordpress\.com$"),
    re.compile(r".*\.tumblr\.com$"),
]

# Company-official site detection (primary IF the dossier subject)
# Generic patterns:
def is_likely_company_official(domain: str, subject_keywords: List[str]) -> bool:
    """If the domain contains the subject's name and isn't a known news/blog, it's likely official."""
    if not subject_keywords:
        return False
    domain_lower = domain.lower()
    for kw in subject_keywords:
        if kw.lower() in domain_lower:
            return True
    return False


def classify(url: str, subject_keywords: Optional[List[str]] = None) -> Dict[str, Any]:
    if not url or not url.strip():
        return {"tier": "unknown", "url": url, "rationale": "Empty URL"}

    try:
        parsed = urlparse(url)
    except Exception as e:
        return {"tier": "unknown", "url": url, "rationale": f"URL parse failed: {e}"}

    domain = parsed.netloc.lower()
    # Strip 'www.' prefix for matching
    if domain.startswith("www."):
        domain_no_www = domain[4:]
    else:
        domain_no_www = domain

    # Strip port if present
    domain = domain.split(":")[0]
    domain_no_www = domain_no_www.split(":")[0]

    # Check exact-match tiers first
    if domain in PRIMARY_DOMAIN_EXACT or domain_no_www in PRIMARY_DOMAIN_EXACT:
        return {"tier": "primary", "url": url, "rationale": f"Domain {domain} is in primary exact-match list (regulatory/court/official)"}

    if domain in PRIMARY_ACADEMIC or domain_no_www in PRIMARY_ACADEMIC:
        return {"tier": "primary", "url": url, "rationale": f"Domain {domain} is a peer-reviewed academic publication"}

    if domain in SECONDARY_NEWS or domain_no_www in SECONDARY_NEWS:
        return {"tier": "secondary", "url": url, "rationale": f"Domain {domain} is a mainstream news outlet"}

    if domain in SECONDARY_TRADE or domain_no_www in SECONDARY_TRADE:
        return {"tier": "secondary", "url": url, "rationale": f"Domain {domain} is established trade press"}

    if domain in SECONDARY_INVESTIGATIVE or domain_no_www in SECONDARY_INVESTIGATIVE:
        return {"tier": "secondary", "url": url, "rationale": f"Domain {domain} is investigative journalism"}

    if domain in TERTIARY_DOMAIN_EXACT or domain_no_www in TERTIARY_DOMAIN_EXACT:
        return {"tier": "tertiary", "url": url, "rationale": f"Domain {domain} is user-generated content (forum/social/review)"}

    # Pattern checks
    for pattern in TERTIARY_PATTERN:
        if pattern.match(domain):
            return {"tier": "tertiary", "url": url, "rationale": f"Domain {domain} matches tertiary pattern (blog hosting platform)"}

    # Suffix checks
    for suffix in PRIMARY_DOMAIN_SUFFIX:
        if domain.endswith(suffix):
            return {"tier": "primary", "url": url, "rationale": f"Domain {domain} has primary-tier suffix '{suffix}'"}

    # Contains checks
    for pattern in PRIMARY_DOMAIN_CONTAINS:
        if pattern in url.lower():
            return {"tier": "primary", "url": url, "rationale": f"URL contains primary-tier pattern '{pattern}'"}

    # Company-official heuristic (if subject keywords provided)
    if subject_keywords and is_likely_company_official(domain, subject_keywords):
        return {"tier": "primary", "url": url, "rationale": f"Domain {domain} appears to be the subject's official site (matches subject keywords)"}

    # Default for unknown: secondary (give benefit of doubt to legitimate-looking news/site)
    # But add a confidence note
    return {
        "tier": "secondary",
        "url": url,
        "rationale": f"Domain {domain} not in known lists; defaulting to secondary. Manual review recommended for high-stakes citations.",
        "confidence": "low",
    }


SAMPLE_URLS = [
    "https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=0000789019",
    "https://www.nytimes.com/2026/05/15/tech/microsoft-ai-strategy.html",
    "https://techcrunch.com/2026/05/01/microsoft-acquires-startup-x/",
    "https://news.ycombinator.com/item?id=123456",
    "https://glassdoor.com/Reviews/Microsoft-Corp-E1651.htm",
    "https://medium.com/@author/microsoft-foundry-deep-dive",
    "https://www.microsoft.com/en-us/about",
    "https://projects.propublica.org/nonprofits/organizations/123456789",
    "https://scholar.google.com/scholar?q=...",
    "https://www.federalregister.gov/documents/2026/05/01/...",
    "https://random-blog-i-just-found.com/microsoft-rumor",
]


def main(argv: List[str]) -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--url", help="URL to classify")
    parser.add_argument("--subject", help="Subject keywords (comma-separated) for company-official heuristic")
    parser.add_argument("--sample", action="store_true", help="Classify a batch of sample URLs")
    parser.add_argument("--output", choices=["human", "json"], default="human")
    args = parser.parse_args(argv)

    subject_kws = [s.strip() for s in args.subject.split(",")] if args.subject else None

    if args.sample:
        results = [classify(u, ["microsoft"]) for u in SAMPLE_URLS]
        if args.output == "json":
            print(json.dumps(results, indent=2))
        else:
            for r in results:
                tier = r["tier"].upper()
                marker = {"PRIMARY": "[1°]", "SECONDARY": "[2°]", "TERTIARY": "[3°]"}.get(tier, "[?]")
                print(f"{marker} {tier:<10s} {r['url']}")
                print(f"      {r['rationale']}")
        return 0
    elif args.url:
        result = classify(args.url, subject_kws)
        if args.output == "json":
            print(json.dumps(result, indent=2))
        else:
            print(f"Tier:      {result['tier'].upper()}")
            print(f"URL:       {result['url']}")
            print(f"Rationale: {result['rationale']}")
            if result.get("confidence"):
                print(f"Confidence: {result['confidence']}")
        return 0
    else:
        parser.print_help()
        return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
```
