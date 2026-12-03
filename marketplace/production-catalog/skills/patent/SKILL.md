---
name: patent
description: "Use for prior-art search, freedom-to-operate, patent landscape, acquisition diligence or litigation prior art. Picks the use case with sub_use_case_router.py, searches Google Patents, Espacenet and USPTO and writes a .docx; not legal advice."
license: MIT
metadata:
  source_spec: "megaprompts/11-patent-megaprompt.md"
  build_pattern: "Path B (direct conversion)"
  research_pack_convention: "Agent Integrity Rules verbatim per PR #657 audit; sub-use-case routing variant"
  version: 1.0.0
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined further down as a section with the same name — read that section when the text says to read the file. Nothing was removed; only the file references were rewritten to point at the sections. To run a command that names an inlined file, save that section to the same relative path first.

Inlined files:
- `references/cpc_classification_canon.md`
- `references/legal_disclaimer_discipline.md`
- `references/sub_use_case_routing.md`
- `scripts/citation_tracker.py`
- `scripts/family_resolver.py`
- `scripts/sub_use_case_router.py`

Save the scripts together in one folder before running them.

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.

- None. Every file in the upstream skill directory other than SKILL.md is inlined above.


# Patent — Prior-Art + Landscape Intelligence

> **Portability:** Requires `web_fetch` (Google Patents, Espacenet, USPTO), `WebSearch` (adjacent academic art), Node.js with `docx` package, and optionally Lens.org API key for citation-graph signals. Works in Claude Code CLI natively. In Claude.ai with web tools + Code Execution + BYOK Lens.org, the workflow is supported.

> **Out of scope:** trademark, copyright, trade-secret. These are flagged at intake. Use a different skill or qualified counsel.

> **Legal disclaimer:** This skill produces search signal, not legal advice. Verdicts are technical assessments. **Always consult a patent attorney before filing or licensing decisions.**

## Non-Generic Framing — The Differentiator

This skill is **prior-art + landscape intelligence**. It **refuses to be a bucket**. Every invocation commits to one of five sub-use-cases via the grill-me intake before any search runs. The chosen sub-use-case dictates the entire search strategy, ranking heuristics, and DOCX emphasis.

| Sub-use-case | Search strategy | DOCX emphasis |
|---|---|---|
| **Novelty search** | Narrow + claims-text focused; pre-filing date irrelevant | Closest art + claim-differentiation |
| **Freedom-to-operate** | Broad + active patents only; jurisdiction-filtered | FTO flags + claim-by-claim risk |
| **Competitive landscape** | Breadth + filer tally + CPC trends | Filer map + investment hotspots |
| **Acquisition diligence** | Specific assignee + portfolio scope + assignment chain | Portfolio table + ownership verification |
| **Litigation prior-art** | Specific target patent + adjacent art before priority date | Knock-out candidates ranked by relevance |

See the `references/sub_use_case_routing.md` section below for the canon.

## Agent Integrity Rules (Research-Pack Convention)

Locked verbatim per PR #657 audit.

- **Execution discipline.** Sequential search calls only. **1 query/sec rate limit.** Confirm response received before next call.
- **Source discipline.** Cite only patents returned by THIS session's tool calls. Training knowledge labeled `[Not from search — reference information]` and excluded from counts.
- **Three-count tracking.** Queries sent / patents received (shown) / patents cited. Surfaced in audit log.
- **Retry policy.** On failure → wait 3s → retry once → log. After 3 consecutive failures across tools: stop, alert user, explain what's missing.
- **Plan-tier detection.** Lens.org free tier = 1000 queries/month. Google Patents has no auth but rate-limits per IP. Detect and surface caps.

## Phase 1: Grill-Me Intake (6 forcing questions, one at a time)

### Q1 (root) — Invention description

> **Describe the invention in 2–3 sentences. What does it do, and what's new about it?**
>
> *Why I'm asking:* Concept and keyword extraction depends entirely on a precise description. Vague descriptions ("AI for healthcare", "a better widget") will be rejected — push back and ask the user to specify what the invention does and what differentiates it from existing approaches.

**Refuse mush.** If answer is generic, ask once more: "What does it do that existing systems don't?" Then commit (with caveat in DOCX).

### Q2 (depends on Q1) — Sub-use-case commitment

> **What's the purpose of this search? Pick one:**
>
> 1. Novelty search (am I novel enough to file)
> 2. Freedom-to-operate (will I get sued if I ship)
> 3. Competitive landscape (who else plays here)
> 4. Acquisition diligence (does target really own X)
> 5. Litigation prior-art hunting (kill a specific patent)
>
> *Why I'm asking:* Each path uses a fundamentally different search strategy. I'll **refuse to start without you picking one**.

Forcing format. If user says "all of them", push for the primary purpose — secondary purposes can run as follow-up searches.

### Q3 (asked only if Q2 ∈ {FTO, landscape, diligence}) — Jurisdictions

> **Which jurisdictions matter? Pick all that apply: US / EP / CN / JP / KR / PCT / worldwide.**
>
> *Why I'm asking:* FTO only matters where you'll sell. Landscape changes radically by region. Diligence requires checking all jurisdictions where the target operates.

Skip for novelty (priority date is jurisdictionally portable) and litigation (jurisdiction is set by the target patent).

### Q4 (depends on Q1) — Known prior art

> **Have you already seen prior art close to this? Cite a patent number or paper.**
>
> *Why I'm asking:* If you know one piece of art, I can search adjacent to it — much more precise than starting cold. If you don't, that's fine — just confirm.

Anchoring. Accept "none" but ask if the user has seen *any* related work even informally.

### Q5 (depends on Q2) — Risk tolerance

> **Risk tolerance for this search: strict (one close hit means abandon the path) or signal-gathering (you want the lay of the land regardless)?**
>
> *Why I'm asking:* Strict mode ranks aggressively and surfaces verdict-grade hits; signal mode prioritizes breadth and visualizations.

Asked for novelty and FTO; skipped for pure landscape (always signal-gathering by definition).

### Q6 (asked only if Q2 ∈ {novelty, FTO}) — Attorney status

> **Have you spoken to a patent attorney? This skill produces search signal, not legal advice. Confirm you understand this is for technical assessment only.**
>
> *Why I'm asking:* Novelty and FTO have legal consequences. The skill's verdict is signal-grade; legal positions require qualified counsel.

**Triggers the legal-disclaimer footer in the DOCX.** Skipped for landscape and diligence (lower legal exposure).

**Stop condition:** After Q6 (or earlier if dependency skips applied), commit and start Phase 2. Never re-open intake after Phase 2 begins.

## Phase 2: Search Strategy Selection

Deterministic from intake answers. Use the `scripts/sub_use_case_router.py` section below:

```bash
python3 the `scripts/sub_use_case_router.py` section below \
  --sub-use-case novelty \
  --jurisdictions "" \
  --risk strict \
  --known-art "US10000000B2"
```

Returns: query plan (5-8 queries) + ranking heuristic + DOCX emphasis flags.

## Phase 3: Multi-Source Search (Sequential)

### Source priority

1. **Google Patents** (https://patents.google.com) — workhorse, no auth required, broad coverage
2. **Espacenet** (https://worldwide.espacenet.com) — global coverage, good for non-US art
3. **USPTO PPS** (https://ppubs.uspto.gov) — US deep dive
4. **Lens.org** (https://www.lens.org) — citation graph, BYOK API key required

### Per-sub-use-case query patterns

**Novelty:**
- 3 narrow queries on invention-specific terminology (Google Patents)
- 2 broad concept queries with synonyms (Google Patents + Espacenet)
- 1 CPC-class-restricted query if class identified from initial hits

**FTO:**
- Jurisdiction-filtered: only active patents (not expired, not abandoned)
- Date filter: priority < today
- Active-claim text extraction for each hit

**Competitive landscape:**
- Broader queries on the technology space
- CPC class identification → tally top filers in that class
- 10-year filing trend by year per top-5 filer

**Acquisition diligence:**
- Specific assignee searches (target company + subsidiaries + named inventors)
- Assignment chain check (USPTO assignment recordation)
- Family resolution for deduplication

**Litigation prior-art:**
- Target patent input required (number)
- Priority date extraction
- Search for art before priority date in same CPC classes
- Adjacent-claim-language search

### Sequential discipline

1 q/sec across ALL sources combined. Tracked via the `scripts/citation_tracker.py` section below with timestamp-enforced gap.

## Phase 4: Claim Extraction + Relevance Scoring

For each closest-art hit:
- Pull **independent claim 1** (the broadest claim — primary anticipation/obviousness vehicle)
- Pull **key dependent claims** (claims that add the inventive step)
- Score relevance against invention description (overlap of claim language with Q1 terminology)

Rank by score. Verdict per sub-use-case (NOVEL / POTENTIALLY NOVEL / NOT NOVEL for novelty; CLEAR / FLAGGED / HIGH RISK per jurisdiction for FTO).

## Phase 5: Citation Graph + Family Resolution

### Citation graph (Lens.org BYOK)

If user provides Lens.org API key:
- Foundational-patent identification (cited-by count > threshold, typically 50+)
- Recent high-cite signals (citations in last 24 months as proxy for current activity)
- Forward citations from target patent (litigation prior-art) or from closest art (novelty)

If no Lens.org key: skip; note in audit log; recommend manual citation review on Google Patents.

### Family resolution

Same invention often filed in multiple jurisdictions (US + EP + JP + CN). Group by family ID or priority number to avoid double-counting. Use the `scripts/family_resolver.py` section below:

```bash
python3 the `scripts/family_resolver.py` section below --hits-file hits.json
# Returns: deduplicated family list + family-member jurisdictions
```

## CPC/IPC Classification Awareness

**Critical:** keyword search alone misses adjacent art. After initial search, extract the CPC/IPC classes from top 5 hits and run **one class-restricted query**. This consistently surfaces art that keyword search misses.

See the `references/cpc_classification_canon.md` section below for the canon.

## Phase 6: DOCX Generation (8 Sections)

Sub-use-case-dependent emphasis. Via Node.js + `docx` library.

1. **Executive Summary + Verdict** — Sub-use-case banner + one-line verdict (NOVEL / FLAGGED / etc.) + 3-4 key findings + legal disclaimer footer
2. **Closest Prior Art** — 5-10 patents in ranked order. Per hit: hyperlinked title + assignee + filing/priority dates + independent claim 1 text (italicized) + relevance score + relevance rationale (1-2 sentences)
3. **Patent Landscape** — Top filers table (top 10 by count) + 10-year filing trend description + CPC class distribution table. Only for landscape and diligence; abbreviated otherwise.
4. **Citation Graph Signals** — Foundational patents (if Lens-enabled) + recent high-cite activity. If Lens unavailable, note "manual review recommended" and skip table.
5. **Geographic Coverage** — Filings by jurisdiction for top 10 hits. Only for FTO, landscape, diligence; skipped for novelty and litigation.
6. **FTO Flags** (FTO only) — Active patents posing infringement risk. Per flag: hyperlinked patent + jurisdiction + relevant claims + risk level (HIGH/MEDIUM/LOW) + mitigation note.
7. **Strategy + Recommendations** — Sub-use-case-specific:
   - Novelty → claim differentiation suggestions
   - FTO → design-around hints + jurisdiction strategy
   - Landscape → who-to-watch list
   - Diligence → red flags in portfolio
   - Litigation → ranked knock-out candidates
   - **Mandatory disclaimer to consult patent attorney** for any filing/licensing decision.
8. **Audit Log** — Searches table (#, query, source, results, status), counts (sent/shown/cited), tool constraints (plan-tier notes), failed steps, attorney-consultation reminder

### Styling

Arial 12pt body, navy headings (#1a3a5c), light blue table headers (#e8f0f8), red FTO-flag callout. `ExternalHyperlink` patterns:
- Google Patents: `https://patents.google.com/patent/[number]`
- Espacenet: `https://worldwide.espacenet.com/patent/...`
- USPTO: `https://patents.uspto.gov/patent/...`

## Date Discipline

Distinguish at every hit:
- **Filing date** — when the application was first submitted
- **Priority date** — earliest claim of priority (often earlier than filing)
- **Publication date** — when the application became public (typically 18 months after priority)
- **Grant date** — when the patent was granted (later than publication)

Surface the **legally-relevant date** per sub-use-case:
- Novelty → priority date (vs invention's anticipated filing date)
- FTO → grant date + status (active vs expired)
- Landscape → publication date (when public knowledge began)
- Diligence → grant date + assignment date
- Litigation → priority date of target patent (sets the prior-art cutoff)

## Phase 7: Deliver

- Save: `<output-dir>/patent_<invention-slug>_<sub-use-case>_<YYYY-MM-DD>.docx`
- Chat summary: file path + sub-use-case + verdict + audit counts + plan-tier
- Validate: check zip integrity with `python3 -c "import zipfile,sys; zipfile.ZipFile(sys.argv[1]).testzip()" <docx>` (no output = intact), then confirm the required sections are present
- Reminder: "Consult patent attorney before filing/licensing"

## Tooling

| Script | Role |
|---|---|
| the `scripts/citation_tracker.py` section below | Multi-source three-count audit (Google Patents + Espacenet + USPTO + Lens.org) at `~/.patent_sessions/<session>.json` |
| the `scripts/family_resolver.py` section below | Group same-invention filings across jurisdictions by family ID / priority number |
| the `scripts/sub_use_case_router.py` section below | Deterministic search-strategy selection from intake answers |

## References

- the `references/sub_use_case_routing.md` section below — 5-sub-use-case canon (7+ sources)
- the `references/cpc_classification_canon.md` section below — CPC/IPC class follow-up rationale (7+ sources)
- the `references/legal_disclaimer_discipline.md` section below — when + why disclaimer mandatory (7+ sources)

## Error Handling

| Failure | Behavior |
|---|---|
| User refuses to commit to sub-use-case | Refuse to proceed. Re-ask Q2 with examples. |
| Invention description is generic | Reject answer. Re-ask Q1 with "what does it do that existing systems don't?" |
| Google Patents rate-limits | Wait 3s, retry once. Fall back to Espacenet for that query. Log in audit. |
| Lens.org key missing | Skip citation graph section, note "manual review recommended" in DOCX. |
| Claim text extraction fails | Fall back to abstract; flag as "abstract-only" in relevance rationale. |
| Family resolution incomplete | Note in audit; same-invention duplicates may appear; suggest manual deduplication. |
| All searches return <3 hits | Surface explicitly as "either niche art or genuine gap"; never fabricate. |
| 3 consecutive tool failures | Stop, alert user, explain what's missing. |
| DOCX generation fails | Save raw data as JSON fallback so user doesn't lose work. |
| Target patent number invalid (litigation) | Validate format before search; ask user to confirm. |

## Anti-Patterns To Reject

- Starting any search before user commits to a sub-use-case (refuses generic "patent help")
- Batching all intake questions instead of one at a time
- Accepting vague invention descriptions ("AI for healthcare")
- Keyword-only search without CPC/IPC class follow-up
- Treating family members as separate hits (must be deduplicated)
- Confusing filing date with priority date with publication date
- Skipping the legal disclaimer when sub-use-case has legal consequences
- Reporting a verdict without claim-text evidence
- Fabricating Lens.org citation data when key is absent
- Suggesting design-arounds without acknowledging attorney review is required
- Skipping the audit log

---

**Version:** 1.0.0
**Source spec:** `megaprompts/11-patent-megaprompt.md` (maintainer-local draft spec — gitignored, not present in the public repository)
**Build pattern:** Path B (direct conversion). Research-pack sibling, sub-use-case routing variant.

## references/cpc_classification_canon.md (inlined)

# CPC/IPC Classification — Why the Class Follow-Up Catches What Keywords Miss

This reference answers exactly one decision: **why does the patent skill always run a CPC/IPC class-restricted query after initial keyword searches, and how does class follow-up systematically surface art that pure keyword search misses?**

## The Core Claim

Keyword search alone systematically misses adjacent prior art. Patent attorneys describe this as the **"different vocabulary problem"**:

- A 1995 patent on "machine learning for image recognition" might describe its invention as "neural network for visual classification" — different terminology, same underlying concept
- A patent in semiconductors might use "transistor channel" where a software paper would use "data flow path" — same idea, different field's vocabulary
- A patent might intentionally use unusual terminology to **broaden claim scope** (legal strategy)

The CPC/IPC classification system was designed precisely to bridge these vocabulary gaps. **Always-run class follow-up** is the skill's mechanical correction for keyword-only blind spots.

## What Are CPC and IPC?

| System | Maintained by | Granularity | Used by |
|---|---|---|---|
| **CPC** (Cooperative Patent Classification) | USPTO + EPO | ~250,000 classes | All major patent offices since 2013 |
| **IPC** (International Patent Classification) | WIPO | ~75,000 classes | Used as fallback in some jurisdictions |

Both are hierarchical. Examples:

- `G06N` → Computer systems based on specific computational models (CPC + IPC)
- `G06N3/00` → Computing arrangements based on biological models
- `G06N3/04` → Architecture, e.g. interconnection topology
- `G06N3/045` → Combinations of networks (deep learning hidden layers)

When a patent examiner classifies a patent, they assign one or more CPC classes. Patents in the same class are conceptually related EVEN IF they use different vocabulary.

## The CPC Class Follow-Up Pattern

After initial keyword search returns top 5 hits:

1. **Extract CPC classes** from those 5 hits
2. **Tally** to find the dominant class (1-3 classes typically)
3. **Run one class-restricted query** — same keywords + CPC class filter
4. **Compare** results to initial keyword-only results

**Empirical observation:** the class-restricted query consistently surfaces 2-5 additional hits that the keyword search missed. Some of these are highly relevant (the "vocabulary mismatch" cases).

## Concrete Examples

### Example 1: AI for medical diagnosis

| Search | Top results |
|---|---|
| Keyword "AI medical diagnosis" | 2017+ patents using "AI" / "ML" / "deep learning" + "diagnosis" |
| **+ CPC G16H50/20** (medical informatics for diagnosis) | + 1990s patents on "expert systems" + "decision support" — same concept, different era's vocabulary |

Without the class follow-up, the searcher would miss 25 years of foundational expert-system art that the USPTO clearly considers prior art.

### Example 2: 3D printing materials

| Search | Top results |
|---|---|
| Keyword "3D printing polymer" | 2010+ patents using "additive manufacturing" + "polymer" |
| **+ CPC B33Y70/00** (materials for additive manufacturing) | + 1980s patents on "stereolithography resin" — predecessor terminology |

### Example 3: Recommender systems

| Search | Top results |
|---|---|
| Keyword "recommendation algorithm" | 2010+ patents using "recommender" / "collaborative filtering" |
| **+ CPC G06Q30/0631** (recommender system for products/services) | + 1990s patents on "preference matching" + "user modeling" |

## Why This Matters Per Sub-Use-Case

### Novelty

Missing class-adjacent art = **false negative**. User concludes invention is novel; later examiner finds the missed art and rejects. Class follow-up prevents this expensive surprise.

### FTO

Missing class-adjacent active patents = **false confidence**. User ships product believing it's clear; gets sued by patent owner whose patent used different vocabulary. Class follow-up surfaces these.

### Litigation prior-art

Missing class-adjacent art before priority date = **weak invalidity case**. The art that would knock out the target patent might be using completely different vocabulary; class follow-up finds it.

### Landscape + Diligence

Class follow-up surfaces the **technology lineage** — which classes the field operates in, who files in each class, how the field has evolved.

## Operational Pattern

In `Phase 3` of patent's SKILL.md:

```
1. Run initial keyword queries (per sub-use-case)
2. Extract CPC classes from top 5 hits → identify 1-3 dominant classes
3. Run ONE class-restricted query: keywords + CPC class filter
4. Merge results, deduplicate, rank
5. (Optional) If multi-class: run one query per dominant class
```

The class follow-up is a **single additional query per dominant class** — minimal budget cost, high signal yield.

## How to Identify the Right Class

After initial search, look at the top 3-5 hits' classification fields. Most patent search interfaces (Google Patents, Espacenet, USPTO PPS) show CPC classes in the metadata.

**Heuristic:**
- If 3+ of top 5 hits share a class → that's your dominant class
- If hits are spread across many classes → dominant class is the most-frequent across the top 10 hits
- If still spread → run class follow-up for top 2 classes (2 extra queries)

## Anti-Patterns

### Skipping class follow-up "to save queries"

The skill's query budget per sub-use-case explicitly allocates 1-2 queries for class follow-up. **Skipping it to save 1 query is the most common false-economy** in patent search. The signal-per-query of class follow-up consistently exceeds keyword-only queries.

### Relying solely on top-1 hit's class

The top-1 hit might be an outlier. Look at the top 3-5 hits' shared classes for the dominant class.

### Treating IPC and CPC as interchangeable

CPC is more granular and modern (post-2013). When available, prefer CPC classes. Fall back to IPC for older patents that haven't been re-classified.

### Class follow-up without CPC class identification

Just running "G06N" with no further specificity is too broad. Use the most specific class that 2+ top hits share (e.g., `G06N3/045` not just `G06N`).

### Ignoring class signals in DOCX

The dominant CPC classes ARE valuable signal for the DOCX. Surface them in Section 3 (Patent Landscape) so the user understands the technology classification of their search space.

## Operational Checklist

- [ ] Initial keyword queries run (per sub-use-case)
- [ ] CPC classes extracted from top 5 hits
- [ ] Dominant class(es) identified (1-3)
- [ ] Class-restricted query run (additional 1-2 queries)
- [ ] Results merged + deduplicated + ranked
- [ ] Dominant CPC classes surfaced in DOCX Section 3 (or Section 2 for novelty)
- [ ] Audit log notes class follow-up as part of search strategy

## Citations (7 sources)

1. **CPC Scheme — USPTO + EPO joint maintenance.** https://www.cooperativepatentclassification.org. Authoritative source for the CPC hierarchy + per-class definitions. The skill recommends consulting CPC scheme for any class beyond top-3 frequency.

2. **WIPO IPC Strategic Plan + IPC Schema.** https://www.wipo.int/classifications/ipc. Source for IPC fallback discipline (used for pre-2013 patents that lack CPC reclassification).

3. **Mowery, D. C., Nelson, R. R., Sampat, B. N., & Ziedonis, A. A., *Ivory Tower and Industrial Innovation* (Stanford U Press, 2004).** Source for the historical analysis of how patent classifications evolve over time and why cross-era keyword search fails. Empirical evidence for the "different vocabulary problem".

4. **WIPO PATENTSCOPE search documentation.** https://patentscope.wipo.int. Source for cross-jurisdictional class search syntax (especially for non-US/EP jurisdictions).

5. **Cohen, W. M., Nelson, R. R., & Walsh, J. P., "Protecting Their Intellectual Assets" — *NBER Working Paper* 7552 (2000).** Source for the empirical evidence that keyword-only patent search systematically under-reports prior art (especially in fast-moving technology areas).

6. **MPEP §901 — *Manual of Patent Examining Procedure* (USPTO).** Source for the examiner-side discipline of using CPC classes for prior-art search. The skill mirrors examiner discipline by including class follow-up as mandatory.

7. **Lemley, M. A., & Sampat, B., "Examiner Characteristics and Patent Office Outcomes" — *Review of Economics and Statistics* 94(3), 2012.** Source for the empirical analysis showing experienced examiners use CPC classes more aggressively + produce stronger prior-art rejections. Class follow-up is the experienced-examiner technique.

## references/legal_disclaimer_discipline.md (inlined)

# Legal Disclaimer Discipline — When + Why Mandatory

This reference answers exactly one decision: **for which sub-use-cases does the patent skill require a legal disclaimer in the DOCX, and what does the disclaimer need to say?**

## The Core Rule

Patent law has **immediate financial + legal consequences**. The skill produces **search signal**, not legal advice. A reader who confuses the two and skips attorney consultation can face:

- Patent infringement liability (FTO failure → lawsuit)
- Patent application rejection (novelty failure → expensive abandoned application)
- Wasted R&D investment (proceeding on a confidence the search couldn't actually justify)

**The disclaimer is a safety property**, comparable to drafts-only in inbox-triage. It prevents foreseeable user harm.

## When Disclaimer Is Mandatory

| Sub-use-case | Disclaimer mandatory? | Rationale |
|---|---|---|
| **Novelty search** | YES (Q6 triggers it) | Prosecution decisions have legal consequences |
| **Freedom-to-operate** | YES (Q6 triggers it) | Shipping decisions have liability consequences |
| **Competitive landscape** | Optional (recommended) | Lower legal exposure; more strategic than legal |
| **Acquisition diligence** | Optional (strongly recommended) | M&A context — legal review usually already part of process |
| **Litigation prior-art** | Optional (strongly recommended) | Litigation context — counsel almost always involved |

For **mandatory** sub-use-cases, the disclaimer:
1. Appears in **Executive Summary** footer (Section 1)
2. Appears in **Strategy + Recommendations** body (Section 7)
3. Appears in **Audit Log** as a final reminder (Section 8)

For **optional** sub-use-cases, the disclaimer appears only in Section 8 as a reminder.

## What the Disclaimer Says

### Mandatory version (novelty + FTO)

> **⚖️ Legal Disclaimer:** This document is **search signal, not legal advice**. The verdict ({NOVEL/CLEAR/etc.}) is a technical assessment based on the patents found in this session's tool calls. **Patent novelty and freedom-to-operate determinations have legal consequences and require qualified counsel.**
>
> **Before any filing or licensing decision:**
> - Consult a registered patent attorney in your jurisdiction(s)
> - Provide them this dossier as starting material; they will conduct independent verification + opinion
> - Their opinion is privileged and admissible; this skill's output is neither
>
> The skill does not establish attorney-client privilege. The skill's verdict does not constitute a legal opinion.

### Optional version (landscape, diligence, litigation)

> **⚖️ Reminder:** This document is search signal. Patent attorney consultation is recommended for any decisions arising from this analysis.

## Why Disclaimer Discipline Matters

### Reason 1: Legal liability framing

Without disclaimer, a user could (in extreme cases) claim the skill misled them into a legal decision. Disclaimer makes the skill's role unambiguous: **technical assessment, not legal opinion**.

### Reason 2: Setting realistic expectations

Even a well-executed patent search has limits:

- Some patents may not be indexed in queried sources (especially recent applications)
- Some patents may be classified in unexpected CPC classes
- Some art may be in non-patent literature (academic papers, products, manuals)
- Some art may be in different languages (non-English jurisdictions)

The disclaimer tells the user: "I did the best technical search I could; counsel will catch what I might have missed."

### Reason 3: Privileged communication

Attorney-client conversations are **privileged** — not admissible against the user in litigation. This skill's output is **not privileged**. If the user later faces litigation, opposing counsel can subpoena the dossier as evidence of what the user knew.

The disclaimer reminds users to NOT rely solely on the dossier for high-stakes decisions; an attorney's opinion provides privilege.

### Reason 4: Jurisdiction-specific nuance

Patent law varies by jurisdiction:

- **First-to-file vs first-to-invent** (US switched to first-to-file in 2013; some countries differ)
- **Grace periods** (US has 1-year; many countries have none)
- **Doctrine of equivalents** (varies by jurisdiction)
- **Inequitable conduct** (US-specific; may affect prosecution strategy)

The skill cannot capture all jurisdictional nuance. Counsel can.

## Anti-Patterns

### Skipping disclaimer because user said "I'm a patent attorney"

The user might be a patent attorney, but they might also be running this for a less-experienced colleague or client. The disclaimer is **always** in the document because the document might outlive the original requester.

### Burying disclaimer in fine print

Mandatory-sub-use-case disclaimer appears in Sections 1, 7, and 8 — three locations. Reader cannot miss it.

### Replacing disclaimer with "consult your attorney"

The disclaimer must be specific about what the skill does and doesn't claim. "Consult your attorney" alone is insufficient; the disclaimer also needs to clarify:
- What the verdict means (technical assessment)
- What counsel adds (privilege, jurisdiction expertise, opinion)
- What's not covered (non-patent prior art, language coverage gaps)

### Conflating disclaimer with legal-advice disclaimer

Some skills use generic "this is not legal advice" boilerplate. The patent skill's disclaimer is specifically about patent novelty/FTO determinations and the role of qualified counsel — not generic.

### Removing disclaimer to "make the document feel more authoritative"

Authority comes from technical rigor (claim-text extraction, family resolution, CPC class follow-up), not from omitting safety disclaimers. The disclaimer **enhances** authority by making the skill's role transparent.

## Operational Checklist

For novelty + FTO (mandatory):

- [ ] Disclaimer in Executive Summary (Section 1) footer
- [ ] Disclaimer in Strategy section (Section 7)
- [ ] Disclaimer in Audit Log (Section 8) as final reminder
- [ ] Disclaimer text matches template above (don't paraphrase the legal language)
- [ ] Q6 attorney-status answer recorded in audit log

For landscape + diligence + litigation (optional):

- [ ] Reminder version in Audit Log (Section 8)
- [ ] Strategy section (Section 7) includes "consult patent attorney for [decision-specific context]"

## Citations (7 sources)

1. **MPEP §1.4 + §1.5 — *Manual of Patent Examining Procedure* (USPTO).** Source for the role of registered patent attorneys/agents in prosecution. The disclaimer's reference to "qualified counsel" tracks USPTO's registration framework.

2. **AIPLA *Code of Ethics* — American Intellectual Property Law Association.** Source for the privileged-communication framing. AIPLA's guidance on lay-vs-attorney communication informs the "this skill is not privileged" disclaimer language.

3. **35 USC §282 — *Presumption of validity*.** US patent statute. Source for understanding what "valid" means legally + why a search-signal verdict is not a legal validity opinion.

4. **35 USC §271 — *Infringement of patent*.** Source for the FTO disclaimer framing. Liability for infringement is a legal determination; the skill's "CLEAR/FLAGGED/HIGH RISK" verdict is technical.

5. **EPO Guidelines for Examination, Part E.** Source for European-jurisdiction differences (no grace period, different inventive-step analysis). The disclaimer's "jurisdiction-specific nuance" caveat tracks these variations.

6. **PCT Article 39 — Patent Cooperation Treaty.** Source for the cross-jurisdiction prosecution complexity that justifies counsel involvement. PCT national-phase entries each require local-counsel coordination.

7. **Fischer, T., & Henkel, J., "Patent Trolls on Markets for Technology" — *Research Policy* 41(9), 2012.** Empirical evidence for the cost of FTO mistakes. Patent assertion entities (PAEs) have made FTO failures financially severe; the disclaimer's emphasis on counsel reflects this risk reality.

## references/sub_use_case_routing.md (inlined)

# Sub-Use-Case Routing — The 5 Patent Search Strategies

This reference answers exactly one decision: **given the user's Q2 commitment, which search strategy / ranking heuristic / DOCX emphasis applies?**

The patent skill refuses to be a generic "patent search". Q2 is mandatory. The 5 sub-use-cases use **fundamentally different** strategies — running a novelty search and calling it FTO produces wrong answers in dangerous ways.

## Why Sub-Use-Case Commitment Matters

| Sub-use-case | Wrong-strategy danger |
|---|---|
| Novelty | Generic search misses claim-text proximity → false negatives ("looks novel, isn't") |
| FTO | Generic search includes expired/abandoned patents → false positives ("looks blocked, isn't") |
| Landscape | Generic search misses CPC class trends → incomplete competitive picture |
| Diligence | Generic search misses assignment chain → ownership-verification gaps |
| Litigation | Generic search includes art after priority date → useless for invalidation |

The 5 strategies are **not interchangeable**. The skill enforces commitment to prevent strategy mismatches.

## Strategy 1: Novelty Search

### Question being answered

"Am I novel enough to file? Is there art that anticipates or makes obvious my invention?"

### Search emphasis

- **Narrow** queries on invention-specific terminology (don't drown in adjacent art)
- **Claims-text focused** (the legal test is claim-by-claim anticipation)
- **Pre-filing date irrelevant** — anything published before user's filing is potential art

### Query plan

1. 3 narrow Google Patents queries on invention-specific terms
2. 2 broad concept queries with synonyms (Google Patents + Espacenet)
3. 1 CPC class-restricted query (after class identification from initial hits)
4. (Optional Lens.org) forward citations from any closest art

**Total: 6-7 sequential queries.**

### Ranking heuristic

Rank by **claim-text overlap** with user's invention description (Q1). Top hits are those whose claim 1 most overlaps in technical terminology. Surface independent claim 1 verbatim for each top-5 hit.

### Verdict scale

- **NOVEL** — closest hit has <30% claim-text overlap; clear differentiation possible
- **POTENTIALLY NOVEL** — 30-60% overlap; differentiation possible but requires careful claim drafting
- **NOT NOVEL** — >60% overlap; invention as described is anticipated by closest art

### DOCX emphasis

- Section 2 (Closest Prior Art): expanded — 8-10 hits with full claim-1 text
- Section 7 (Strategy): claim-differentiation suggestions
- Sections 3 + 5 (Landscape + Geographic): abbreviated
- Mandatory legal disclaimer footer

## Strategy 2: Freedom-to-Operate

### Question being answered

"If I ship in jurisdiction X, will I get sued for infringement?"

### Search emphasis

- **Active patents only** — expired/abandoned patents can't sue
- **Jurisdiction-filtered** — FTO only matters where user sells
- **Date filter:** priority date < today (no pending applications without published claims)
- **Independent + dependent claims** — both relevant to infringement analysis

### Query plan

1. Per jurisdiction (Q3): 2-3 queries with jurisdiction filter (US: USPTO; EP: Espacenet; etc.)
2. Active-status filter applied to all
3. CPC class follow-up after initial hits
4. (Optional) assignment chain check for active assignee context

**Total: 8-15 sequential queries (scales with # of jurisdictions).**

### Ranking heuristic

Rank by **claim-by-claim infringement risk**. For each active patent: which independent claims would the user's product practice? High risk = at least one independent claim covers user's product as designed.

### Verdict scale (per jurisdiction)

- **CLEAR** — no active patents pose infringement risk
- **FLAGGED** — 1-2 active patents may pose risk; design-around viable
- **HIGH RISK** — 3+ active patents pose risk; design changes required OR licensing path needed

### DOCX emphasis

- Section 6 (FTO Flags): expanded — per-flag risk per jurisdiction
- Section 5 (Geographic Coverage): expanded
- Section 7 (Strategy): design-around hints + jurisdiction strategy
- Mandatory legal disclaimer footer

## Strategy 3: Competitive Landscape

### Question being answered

"Who else plays in this technology space? What are the trends?"

### Search emphasis

- **Broader queries** on the technology space (NOT the specific invention)
- **CPC class identification** drives the analysis
- **Top filer tally** — who files most patents in the space
- **10-year filing trend** by year per top-5 filer

### Query plan

1. 2-3 broad queries on the technology space
2. CPC class extraction from top hits
3. 1 query per top-5 filer to gauge their portfolio
4. (Optional Lens.org) citation graph for foundational patents

**Total: 8-10 sequential queries.**

### Ranking heuristic

Rank by filer count + recency. Top-5 filers + 3 emerging entrants (filers with first patent in last 2 years).

### Verdict scale

- **CONCENTRATED** — top-3 filers own >60% of patents in the space
- **COMPETITIVE** — top-10 filers own 60-90%; mature competitive market
- **EMERGING** — long tail of filers; market is still defining itself

### DOCX emphasis

- Section 3 (Patent Landscape): expanded — top filers table + 10-yr trend + CPC distribution
- Section 5 (Geographic Coverage): expanded
- Sections 2 + 4 (Closest Art + Citation Graph): abbreviated
- Section 7 (Strategy): who-to-watch list + emerging-entrants signal
- Legal disclaimer optional (lower legal exposure)

## Strategy 4: Acquisition Diligence

### Question being answered

"Does target company actually own the patents they claim? Is there portfolio depth?"

### Search emphasis

- **Specific assignee searches** — target company + subsidiaries + named inventors
- **Assignment chain check** — USPTO assignment recordation
- **Family resolution** — deduplicate same-invention across jurisdictions
- **Portfolio scope** — are patents in core business areas or peripheral?

### Query plan

1. 2-3 assignee-name queries (Google Patents + USPTO assignee search)
2. Subsidiary searches if user provides org chart
3. Inventor searches for key named inventors
4. Assignment recordation lookups for ownership verification
5. Family resolution across all hits

**Total: 6-12 sequential queries.**

### Ranking heuristic

Group by family. Within family, surface earliest priority. Across families, rank by:
- Citation count (foundational vs niche)
- Filing recency (active R&D vs legacy)
- Claim breadth (broad coverage vs narrow)

### Verdict scale

- **PORTFOLIO VERIFIED** — claimed patents owned, assignment chains clean, no orphans
- **PARTIAL VERIFICATION** — some claimed patents not found OR assignment chain unclear
- **OWNERSHIP RISK** — significant claimed patents not owned by target OR major assignment gaps

### DOCX emphasis

- Section 3 (Patent Landscape): expanded as portfolio table
- Section 5 (Geographic Coverage): expanded
- Section 7 (Strategy): red flags in portfolio + ownership-verification flags
- Legal disclaimer optional but recommended (M&A context)

## Strategy 5: Litigation Prior-Art

### Question being answered

"Can I invalidate this specific patent? What art exists before its priority date?"

### Search emphasis

- **Target patent input required** (number)
- **Priority date extraction** — sets the prior-art cutoff
- **Search before priority date in same CPC classes**
- **Adjacent-claim-language search** — art that uses similar claim language

### Query plan

1. Fetch target patent (extract priority date + claims + CPC classes)
2. CPC class queries with date filter (priority < target's priority)
3. Keyword queries on independent claim language with date filter
4. (Optional Lens.org) forward citations from target's cited art

**Total: 5-8 sequential queries.**

### Ranking heuristic

Rank by **knock-out potential** — claim-by-claim anticipation/obviousness. Highest rank: art that anticipates ALL elements of target's broadest independent claim.

### Verdict scale

- **KNOCK-OUT FOUND** — art clearly anticipates all elements of broadest claim
- **STRONG OBVIOUSNESS COMBINATION** — multiple pieces of art combine to cover all elements
- **WEAK OBVIOUSNESS** — art relevant but anticipation/obviousness argument is uphill
- **NO MATERIAL ART FOUND** — patent appears strong against this prior-art set

### DOCX emphasis

- Section 2 (Closest Prior Art): expanded — ranked knock-out candidates with claim-language overlap
- Section 7 (Strategy): per-claim invalidity analysis
- Sections 3 + 5 (Landscape + Geographic): abbreviated
- Legal disclaimer optional but recommended (litigation context)

## Out-of-Scope Topics (Flagged at Intake)

| Topic | Why out of scope |
|---|---|
| Trademark | Different legal regime, different sources (USPTO TESS not Patent Office) |
| Copyright | No formal search system; rights attach automatically |
| Trade secret | By definition, not in public records |

If user asks for any of these → halt at intake, recommend appropriate skill or attorney.

## Operational Checklist

- [ ] Q2 sub-use-case picked (no "all of them")
- [ ] `scripts/sub_use_case_router.py` returns query plan + ranking heuristic + DOCX flags
- [ ] Search emphasis matches sub-use-case (not generic)
- [ ] Verdict scale per sub-use-case applied
- [ ] DOCX emphasis adjusted (not all 8 sections expanded for every sub-use-case)
- [ ] Legal disclaimer mandatory for novelty + FTO; optional for landscape/diligence/litigation but recommended

## Citations (7 sources)

1. **MPEP (Manual of Patent Examining Procedure) — USPTO.** Source for the legal definitions of novelty (35 USC §102) vs FTO (no explicit USC; case law) vs anticipation/obviousness. The verdict scales follow MPEP terminology.

2. **35 USC §102 + §103 — US patent statute.** Source for the priority-date-as-cutoff rule for novelty (§102) and the obviousness combination doctrine (§103) that drives litigation prior-art ranking.

3. **WIPO Patent Cooperation Treaty (PCT) procedural docs.** Source for the cross-jurisdiction family discipline. PCT applications generate national-phase entries in many jurisdictions; the family resolver follows WIPO's family-id taxonomy.

4. **EPO Guidelines for Examination — European Patent Office.** Source for the EP-specific FTO discipline. EP active-status filtering uses EPO's "in force" status field.

5. **USPTO Patent Public Search documentation.** Source for the USPTO PPS query syntax and assignment-recordation lookup endpoints used in acquisition diligence.

6. **Google Patents search documentation + advanced operators.** Source for the keyword + CPC class + date filter syntax. Google Patents indexes all PCT national-phase entries plus most jurisdictions' grant data.

7. **Lens.org API documentation (https://docs.api.lens.org).** Source for the citation-graph queries. Lens.org's citation API exposes forward + backward citations with citation-count thresholds for foundational-patent identification.

## scripts/citation_tracker.py (inlined — save as citation_tracker.py to run)

```python
#!/usr/bin/env python3
"""citation_tracker.py — Patent skill three-count audit across multi-source patent search.

Stdlib-only. Mirrors litreview/grants/dossier trackers but adapted for patent's
4-source workflow:

  - Google Patents (workhorse, no auth)
  - Espacenet (global)
  - USPTO PPS (US deep dive)
  - Lens.org (BYOK, citation graph)

Tracked counts:
  - searches_per_source       (broken out by source)
  - patents_received_total
  - patents_cited_total
  - patents_cited_by_source
  - sub_use_case               (recorded at start; drives audit verbatim)
  - lens_byok_used             (boolean — surfaced in audit log)

Enforces 1s sequential discipline across ALL sources combined.

Usage:
    python citation_tracker.py --action start --session patent-MS-novelty-20260515 --invention "..." --sub-use-case novelty
    python citation_tracker.py --action record_search --session ... --source google_patents --query "..."
    python citation_tracker.py --action record_received --session ... --source google_patents --count 10
    python citation_tracker.py --action record_cited --session ... --source google_patents --patent-num "US10000000B2"
    python citation_tracker.py --action record_lens_byok --session ...
    python citation_tracker.py --action status --session ...
    python citation_tracker.py --action close --session ...
"""

import argparse
import json
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional


SESSIONS_DIR = Path.home() / ".patent_sessions"
MIN_GAP_SECONDS = 1.0
VALID_SOURCES = ["google_patents", "espacenet", "uspto", "lens", "websearch"]
VALID_SUB_USE_CASES = ["novelty", "fto", "landscape", "diligence", "litigation"]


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


def now_ts() -> float:
    return datetime.now(timezone.utc).timestamp()


def action_start(name: str, invention: Optional[str], sub_use_case: Optional[str]) -> Dict[str, Any]:
    if session_path(name).exists():
        raise FileExistsError(f"Session already exists: {name}")
    if sub_use_case and sub_use_case not in VALID_SUB_USE_CASES:
        raise ValueError(f"Invalid sub-use-case '{sub_use_case}'. Pick from: {VALID_SUB_USE_CASES}")
    data: Dict[str, Any] = {
        "session": name,
        "invention": invention or "",
        "sub_use_case": sub_use_case or "",
        "started_at": now_iso(),
        "ended_at": None,
        "lens_byok_used": False,
        "searches": [],
        "received_log": [],
        "cited": [],
        "counts": {
            "searches_total": 0,
            "searches_by_source": {s: 0 for s in VALID_SOURCES},
            "received_total": 0,
            "received_by_source": {s: 0 for s in VALID_SOURCES},
            "cited_total": 0,
            "cited_by_source": {s: 0 for s in VALID_SOURCES},
        },
    }
    save_session(name, data)
    return data


def action_record_search(name: str, source: str, query: str) -> Dict[str, Any]:
    data = load_session(name)
    if source not in VALID_SOURCES:
        raise ValueError(f"Invalid source '{source}'. Pick from: {VALID_SOURCES}")
    if data["searches"]:
        last_ts = data["searches"][-1].get("ts", 0)
        gap = now_ts() - last_ts
        if gap < MIN_GAP_SECONDS:
            raise RuntimeError(
                f"Sequential discipline violated: {gap:.2f}s gap (need >= {MIN_GAP_SECONDS}s). "
                f"Wait {MIN_GAP_SECONDS - gap:.2f}s more."
            )
    data["searches"].append({"source": source, "query": query, "at": now_iso(), "ts": now_ts()})
    data["counts"]["searches_total"] += 1
    data["counts"]["searches_by_source"][source] += 1
    save_session(name, data)
    return data


def action_record_received(name: str, source: str, count: int) -> Dict[str, Any]:
    data = load_session(name)
    if source not in VALID_SOURCES:
        raise ValueError(f"Invalid source '{source}'")
    data["received_log"].append({"source": source, "count": count, "at": now_iso()})
    data["counts"]["received_total"] += count
    data["counts"]["received_by_source"][source] += count
    save_session(name, data)
    return data


def action_record_cited(name: str, source: str, patent_num: str, title: Optional[str]) -> Dict[str, Any]:
    data = load_session(name)
    if source not in VALID_SOURCES:
        raise ValueError(f"Invalid source '{source}'")
    if any(c["patent_num"] == patent_num for c in data["cited"]):
        return data
    data["cited"].append({"source": source, "patent_num": patent_num, "title": title, "at": now_iso()})
    data["counts"]["cited_total"] += 1
    data["counts"]["cited_by_source"][source] += 1
    save_session(name, data)
    return data


def action_record_lens_byok(name: str) -> Dict[str, Any]:
    data = load_session(name)
    data["lens_byok_used"] = True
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


def render_status_human(data: Dict[str, Any]) -> str:
    out: List[str] = []
    out.append(f"Session:           {data['session']}")
    out.append(f"Invention:         {data.get('invention', '(unset)')}")
    out.append(f"Sub-use-case:      {data.get('sub_use_case', '(unset)')}")
    out.append(f"Lens.org BYOK:     {'YES' if data.get('lens_byok_used') else 'no (citation graph skipped)'}")
    out.append(f"Started:           {data['started_at']}")
    out.append(f"Ended:             {data.get('ended_at') or '(active)'}")
    out.append("")
    c = data["counts"]
    out.append(f"Total searches:    {c['searches_total']}")
    out.append("By source:")
    for src, n in c["searches_by_source"].items():
        if n > 0:
            out.append(f"  {src:<18s} {n}")
    out.append("")
    out.append(f"Patents received:  {c['received_total']}")
    out.append(f"Patents cited:     {c['cited_total']}")
    out.append("Cited by source:")
    for src, n in c["cited_by_source"].items():
        if n > 0:
            out.append(f"  {src:<18s} {n}")
    out.append("")
    out.append("Audit block (paste in DOCX Section 8):")
    out.append(
        f"  Searches: {c['searches_total']} (Google Patents: {c['searches_by_source'].get('google_patents', 0)}, "
        f"Espacenet: {c['searches_by_source'].get('espacenet', 0)}, "
        f"USPTO: {c['searches_by_source'].get('uspto', 0)}, "
        f"Lens.org: {c['searches_by_source'].get('lens', 0)}). "
        f"Patents received: {c['received_total']}. Patents cited: {c['cited_total']}. "
        f"Lens.org BYOK: {'used' if data.get('lens_byok_used') else 'not provided (citation graph skipped)'}."
    )
    return "\n".join(out)


def main(argv: List[str]) -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--action", required=True, choices=["start", "record_search", "record_received", "record_cited", "record_lens_byok", "status", "list", "close"])
    parser.add_argument("--session")
    parser.add_argument("--invention")
    parser.add_argument("--sub-use-case", choices=VALID_SUB_USE_CASES)
    parser.add_argument("--source", choices=VALID_SOURCES)
    parser.add_argument("--query")
    parser.add_argument("--count", type=int)
    parser.add_argument("--patent-num")
    parser.add_argument("--title")
    parser.add_argument("--output", choices=["human", "json"], default="human")
    args = parser.parse_args(argv)

    try:
        if args.action == "start":
            result = action_start(args.session, args.invention, args.sub_use_case)
        elif args.action == "record_search":
            result = action_record_search(args.session, args.source, args.query)
        elif args.action == "record_received":
            result = action_record_received(args.session, args.source, args.count)
        elif args.action == "record_cited":
            result = action_record_cited(args.session, args.source, args.patent_num, args.title)
        elif args.action == "record_lens_byok":
            result = action_record_lens_byok(args.session)
        elif args.action == "status":
            result = action_status(args.session)
        elif args.action == "close":
            result = action_close(args.session)
        else:
            SESSIONS_DIR.mkdir(parents=True, exist_ok=True)
            result = [{"session": p.stem, "data": json.loads(p.read_text(encoding="utf-8"))} for p in sorted(SESSIONS_DIR.glob("*.json"))]
    except (FileNotFoundError, FileExistsError, ValueError, RuntimeError) as e:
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

## scripts/family_resolver.py (inlined — save as family_resolver.py to run)

```python
#!/usr/bin/env python3
"""family_resolver.py — Deduplicate same-invention patent filings across jurisdictions.

Stdlib-only. The same invention is often filed in multiple jurisdictions
(US + EP + JP + CN of one underlying invention). They share a "family" identifier
or a common priority application number.

Without family resolution, a multi-jurisdiction search returns the same invention
multiple times — inflating the perceived prior-art set and wasting reviewer
attention.

Family resolution rules:

  1. If two patents share the same `family_id`, they're family members
  2. If two patents share the same `priority_number`, they're family members
  3. If two patents share the same `priority_date` AND have ≥80% applicant overlap
     AND ≥80% inventor overlap → likely family (heuristic, flag with confidence)

For each family: surface ONE representative member (typically earliest priority OR
US member for US-context users) and list all family-member jurisdictions.

NO LLM CALLS. Pure JSON aggregation + heuristic clustering.

Input file format (`--hits-file`):
[
  {
    "patent_num": "US10000000B2",
    "title": "...",
    "family_id": "F12345678",
    "priority_number": "US15/123,456",
    "priority_date": "2018-03-15",
    "filing_date": "2019-03-14",
    "publication_date": "2020-09-15",
    "grant_date": "2022-01-10",
    "jurisdiction": "US",
    "assignee": "Acme Corp",
    "inventors": ["Smith, J", "Jones, K"]
  }
]

Usage:
    python family_resolver.py --hits-file /tmp/hits.json
    python family_resolver.py --hits-file /tmp/hits.json --output json
    python family_resolver.py --sample
"""

import argparse
import json
import sys
from collections import defaultdict
from pathlib import Path
from typing import Any, Dict, List, Optional, Set


SAMPLE_HITS = [
    {
        "patent_num": "US10000000B2",
        "title": "Machine learning sepsis prediction system",
        "family_id": "F12345678",
        "priority_number": "US15/123,456",
        "priority_date": "2018-03-15",
        "filing_date": "2019-03-14",
        "jurisdiction": "US",
        "assignee": "Acme Corp",
        "inventors": ["Smith, J", "Jones, K"],
    },
    {
        "patent_num": "EP3500000B1",
        "title": "Système de prédiction sépticémie par apprentissage automatique",
        "family_id": "F12345678",  # same family
        "priority_number": "US15/123,456",  # same priority
        "priority_date": "2018-03-15",
        "filing_date": "2019-03-14",
        "jurisdiction": "EP",
        "assignee": "Acme Corp",
        "inventors": ["Smith, J", "Jones, K"],
    },
    {
        "patent_num": "JP2020100000A",
        "title": "敗血症予測システム",
        "family_id": "F12345678",  # same family
        "priority_number": "US15/123,456",
        "priority_date": "2018-03-15",
        "filing_date": "2019-03-14",
        "jurisdiction": "JP",
        "assignee": "Acme Corp",
        "inventors": ["Smith, J", "Jones, K"],
    },
    {
        "patent_num": "US10500000B2",
        "title": "Different sepsis prediction method using LSTMs",
        "family_id": "F87654321",  # DIFFERENT family
        "priority_number": "US16/200,000",
        "priority_date": "2019-08-22",
        "filing_date": "2020-08-21",
        "jurisdiction": "US",
        "assignee": "Beta Inc",
        "inventors": ["Lee, M"],
    },
    {
        "patent_num": "WO2020/123456",
        "title": "PCT application: sepsis prediction with multi-modal data",
        "family_id": "F87654321",  # same family as US10500000
        "priority_number": "US16/200,000",
        "priority_date": "2019-08-22",
        "jurisdiction": "WO",
        "assignee": "Beta Inc",
        "inventors": ["Lee, M"],
    },
    {
        "patent_num": "US11000000B1",
        "title": "Yet another sepsis ML approach",
        "family_id": "F11111111",  # alone
        "priority_number": "US17/300,000",
        "priority_date": "2021-01-10",
        "jurisdiction": "US",
        "assignee": "Gamma LLC",
        "inventors": ["Park, S", "Kim, J"],
    },
]


def jaccard_similarity(set1: Set[str], set2: Set[str]) -> float:
    if not set1 and not set2:
        return 1.0
    if not set1 or not set2:
        return 0.0
    inter = len(set1 & set2)
    union = len(set1 | set2)
    return inter / union if union > 0 else 0.0


def normalize_name(name: str) -> str:
    """Normalize assignee/inventor names for comparison."""
    return name.lower().strip().replace(",", "").replace(".", "")


def resolve_families(hits: List[Dict[str, Any]]) -> Dict[str, Any]:
    # Pass 1: group by exact family_id
    by_family: Dict[str, List[Dict[str, Any]]] = defaultdict(list)
    no_family_id: List[Dict[str, Any]] = []
    for h in hits:
        fid = h.get("family_id")
        if fid:
            by_family[fid].append(h)
        else:
            no_family_id.append(h)

    # Pass 2: group remaining by exact priority_number
    if no_family_id:
        by_priority: Dict[str, List[Dict[str, Any]]] = defaultdict(list)
        unmatched: List[Dict[str, Any]] = []
        for h in no_family_id:
            pn = h.get("priority_number")
            if pn:
                by_priority[pn].append(h)
            else:
                unmatched.append(h)
        # Add to family map using priority_number as fallback ID
        for pn, group in by_priority.items():
            by_family[f"PRI:{pn}"] = group
        # Pass 3: heuristic clustering for unmatched (priority_date + applicant + inventor overlap)
        for h in unmatched:
            matched = False
            for fid, group in list(by_family.items()):
                rep = group[0]
                if (h.get("priority_date") == rep.get("priority_date")
                    and jaccard_similarity({normalize_name(h.get("assignee", ""))}, {normalize_name(rep.get("assignee", ""))}) >= 0.8
                    and jaccard_similarity({normalize_name(i) for i in h.get("inventors", [])}, {normalize_name(i) for i in rep.get("inventors", [])}) >= 0.8):
                    by_family[fid].append(h)
                    matched = True
                    break
            if not matched:
                # Solo — use patent_num as family_id
                by_family[f"SOLO:{h.get('patent_num', 'unknown')}"] = [h]

    # For each family: pick representative (earliest priority date, prefer US member if available)
    families: List[Dict[str, Any]] = []
    for fid, members in by_family.items():
        sorted_members = sorted(members, key=lambda m: (m.get("priority_date", "9999"), 0 if m.get("jurisdiction") == "US" else 1))
        rep = sorted_members[0]
        jurisdictions = sorted({m.get("jurisdiction", "?") for m in members})
        family = {
            "family_id": fid,
            "representative": {
                "patent_num": rep.get("patent_num"),
                "title": rep.get("title"),
                "assignee": rep.get("assignee"),
                "priority_date": rep.get("priority_date"),
                "filing_date": rep.get("filing_date"),
                "jurisdiction": rep.get("jurisdiction"),
            },
            "family_member_count": len(members),
            "jurisdictions": jurisdictions,
            "all_patent_nums": [m.get("patent_num") for m in members],
        }
        families.append(family)

    families.sort(key=lambda f: f["representative"].get("priority_date", "9999"))

    return {
        "input_hits": len(hits),
        "unique_families": len(families),
        "deduplication_savings": len(hits) - len(families),
        "families": families,
    }


def render_human(result: Dict[str, Any]) -> str:
    out: List[str] = []
    out.append(f"Family resolution complete:")
    out.append(f"  Input hits:              {result['input_hits']}")
    out.append(f"  Unique families:         {result['unique_families']}")
    out.append(f"  Deduplication savings:   {result['deduplication_savings']} duplicate hits removed")
    out.append("")
    out.append("Families (representative + all jurisdictions):")
    for i, f in enumerate(result["families"], 1):
        rep = f["representative"]
        out.append(f"")
        out.append(f"  Family {i} (id: {f['family_id']}):")
        out.append(f"    Representative: {rep['patent_num']} ({rep['jurisdiction']}, priority {rep['priority_date']})")
        out.append(f"    Title:          {rep['title'][:80]}")
        out.append(f"    Assignee:       {rep['assignee']}")
        out.append(f"    Family size:    {f['family_member_count']} member(s) across {len(f['jurisdictions'])} jurisdiction(s)")
        out.append(f"    Jurisdictions:  {', '.join(f['jurisdictions'])}")
        if f['family_member_count'] > 1:
            out.append(f"    All members:    {', '.join(f['all_patent_nums'])}")
    return "\n".join(out)


def main(argv: List[str]) -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--hits-file", help="Path to JSON file with patent hits")
    parser.add_argument("--sample", action="store_true", help="Run on embedded sample")
    parser.add_argument("--output", choices=["human", "json"], default="human")
    args = parser.parse_args(argv)

    if args.sample:
        result = resolve_families(SAMPLE_HITS)
    elif args.hits_file:
        p = Path(args.hits_file)
        if not p.exists():
            print(f"error: {args.hits_file} not found", file=sys.stderr); return 2
        try:
            hits = json.loads(p.read_text(encoding="utf-8"))
        except json.JSONDecodeError as e:
            print(f"error: invalid JSON: {e}", file=sys.stderr); return 2
        result = resolve_families(hits)
    else:
        parser.print_help(); return 0

    if args.output == "json":
        print(json.dumps(result, indent=2, default=str))
    else:
        print(render_human(result))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
```

## scripts/sub_use_case_router.py (inlined — save as sub_use_case_router.py to run)

```python
#!/usr/bin/env python3
"""sub_use_case_router.py — Deterministic search-strategy from intake answers.

Stdlib-only. Routes to one of 5 patent search strategies based on grill-me
intake answers, returning a query plan + ranking heuristic + DOCX emphasis.

The 5 sub-use-cases:
  - novelty       — am I novel enough to file
  - fto           — will I get sued if I ship
  - landscape     — who else plays here
  - diligence     — does target really own X
  - litigation    — kill a specific patent

Each gets a fundamentally different search strategy, ranking heuristic, and
DOCX emphasis (which sections expand vs abbreviate).

NO LLM CALLS. Pure rule-based routing.

Usage:
    python sub_use_case_router.py --sub-use-case novelty --jurisdictions "" --risk strict --known-art "US10000000B2"
    python sub_use_case_router.py --sub-use-case fto --jurisdictions "US,EP" --risk strict
    python sub_use_case_router.py --sample
"""

import argparse
import json
import sys
from typing import Any, Dict, List, Optional


VALID_SUB_USE_CASES = ["novelty", "fto", "landscape", "diligence", "litigation"]
VALID_RISK = ["strict", "signal-gathering"]


# Strategy templates per sub-use-case
STRATEGIES = {
    "novelty": {
        "query_count": 6,
        "sources": ["google_patents", "espacenet"],
        "filters": {"date_filter": "any", "active_only": False},
        "queries": [
            {"type": "narrow_keyword", "count": 3, "source": "google_patents"},
            {"type": "broad_concept", "count": 2, "source": "google_patents+espacenet"},
            {"type": "cpc_class", "count": 1, "source": "google_patents", "after_initial": True},
        ],
        "ranking_heuristic": "claim_text_overlap_with_invention_description",
        "verdict_scale": ["NOVEL", "POTENTIALLY NOVEL", "NOT NOVEL"],
        "docx_emphasis": {
            "executive_summary": "expanded",
            "closest_prior_art": "expanded",
            "patent_landscape": "abbreviated",
            "citation_graph_signals": "if_lens_only",
            "geographic_coverage": "abbreviated",
            "fto_flags": "skip",
            "strategy_recommendations": "claim_differentiation_focus",
            "audit_log": "standard",
        },
        "legal_disclaimer_mandatory": True,
    },
    "fto": {
        "query_count": 12,  # scales with jurisdiction count
        "sources": ["google_patents", "espacenet", "uspto"],
        "filters": {"date_filter": "priority_lt_today", "active_only": True, "jurisdiction_filtered": True},
        "queries": [
            {"type": "jurisdiction_filtered", "count": "2-3 per jurisdiction"},
            {"type": "active_status_filter", "applied_to_all": True},
            {"type": "cpc_class", "count": 1, "after_initial": True},
        ],
        "ranking_heuristic": "claim_by_claim_infringement_risk",
        "verdict_scale": ["CLEAR (per jurisdiction)", "FLAGGED", "HIGH RISK"],
        "docx_emphasis": {
            "executive_summary": "expanded",
            "closest_prior_art": "abbreviated",
            "patent_landscape": "abbreviated",
            "citation_graph_signals": "if_lens_only",
            "geographic_coverage": "expanded",
            "fto_flags": "expanded_main_section",
            "strategy_recommendations": "design_around_jurisdiction_focus",
            "audit_log": "standard",
        },
        "legal_disclaimer_mandatory": True,
    },
    "landscape": {
        "query_count": 9,
        "sources": ["google_patents", "espacenet", "lens"],
        "filters": {"date_filter": "10_year_window"},
        "queries": [
            {"type": "broad_technology", "count": "2-3"},
            {"type": "cpc_class_extraction", "count": 1, "after_initial": True},
            {"type": "per_top_filer", "count": "1 per top-5 filer"},
            {"type": "lens_citation_graph", "count": "if_byok_available"},
        ],
        "ranking_heuristic": "filer_count_plus_recency",
        "verdict_scale": ["CONCENTRATED", "COMPETITIVE", "EMERGING"],
        "docx_emphasis": {
            "executive_summary": "standard",
            "closest_prior_art": "abbreviated",
            "patent_landscape": "expanded_main_section",
            "citation_graph_signals": "expanded_if_lens",
            "geographic_coverage": "expanded",
            "fto_flags": "skip",
            "strategy_recommendations": "who_to_watch_focus",
            "audit_log": "standard",
        },
        "legal_disclaimer_mandatory": False,
    },
    "diligence": {
        "query_count": 10,
        "sources": ["google_patents", "uspto"],
        "filters": {"date_filter": "any", "assignee_focused": True},
        "queries": [
            {"type": "assignee_search", "count": "2-3"},
            {"type": "subsidiary_search", "count": "if_org_chart_provided"},
            {"type": "inventor_search", "count": "for_key_inventors"},
            {"type": "assignment_recordation", "count": "for_ownership_verification"},
            {"type": "family_resolution", "applied_to_all": True},
        ],
        "ranking_heuristic": "family_grouped_then_citation_count",
        "verdict_scale": ["PORTFOLIO VERIFIED", "PARTIAL VERIFICATION", "OWNERSHIP RISK"],
        "docx_emphasis": {
            "executive_summary": "expanded",
            "closest_prior_art": "abbreviated",
            "patent_landscape": "expanded_as_portfolio_table",
            "citation_graph_signals": "if_lens_only",
            "geographic_coverage": "expanded",
            "fto_flags": "skip",
            "strategy_recommendations": "red_flags_in_portfolio",
            "audit_log": "standard",
        },
        "legal_disclaimer_mandatory": False,
    },
    "litigation": {
        "query_count": 7,
        "sources": ["google_patents", "espacenet", "lens"],
        "filters": {"date_filter": "before_target_priority_date"},
        "queries": [
            {"type": "fetch_target_patent", "extract": ["priority_date", "claims", "cpc_classes"]},
            {"type": "cpc_class_with_date_filter", "count": 2},
            {"type": "claim_language_with_date_filter", "count": 2},
            {"type": "lens_forward_citations", "count": "if_byok_available"},
        ],
        "ranking_heuristic": "knock_out_potential_claim_by_claim",
        "verdict_scale": ["KNOCK-OUT FOUND", "STRONG OBVIOUSNESS COMBINATION", "WEAK OBVIOUSNESS", "NO MATERIAL ART"],
        "docx_emphasis": {
            "executive_summary": "expanded",
            "closest_prior_art": "expanded_as_knock_out_candidates",
            "patent_landscape": "abbreviated",
            "citation_graph_signals": "expanded_if_lens",
            "geographic_coverage": "abbreviated",
            "fto_flags": "skip",
            "strategy_recommendations": "per_claim_invalidity_analysis",
            "audit_log": "standard",
        },
        "legal_disclaimer_mandatory": False,
    },
}


def route(sub_use_case: str, jurisdictions: List[str], risk: Optional[str], known_art: Optional[str]) -> Dict[str, Any]:
    if sub_use_case not in STRATEGIES:
        raise ValueError(f"Invalid sub-use-case '{sub_use_case}'. Pick from: {list(STRATEGIES.keys())}")
    strategy = STRATEGIES[sub_use_case].copy()
    strategy["sub_use_case"] = sub_use_case
    strategy["jurisdictions_input"] = jurisdictions
    strategy["risk_input"] = risk
    strategy["known_art_input"] = known_art

    notes: List[str] = []

    # FTO scales query count with jurisdictions
    if sub_use_case == "fto" and jurisdictions:
        per_jurisdiction = 3
        strategy["query_count"] = len(jurisdictions) * per_jurisdiction + 2  # + CPC + active filter
        notes.append(f"FTO query count scaled to {strategy['query_count']} for {len(jurisdictions)} jurisdiction(s)")

    # Risk modifies ranking
    if risk == "strict":
        notes.append("Strict risk: aggressive ranking; surface verdict-grade hits only")
    elif risk == "signal-gathering":
        notes.append("Signal-gathering risk: prioritize breadth + visualization over verdict")

    # Known art enables anchored search
    if known_art and known_art.lower() != "none":
        notes.append(f"Known art anchor: {known_art} — adjacent searches will reference this hit")

    # Lens.org availability check (not asked here; flag in audit only)
    notes.append("Lens.org BYOK: required for Citation Graph section. Check at runtime.")

    if strategy["legal_disclaimer_mandatory"]:
        notes.append("LEGAL DISCLAIMER MANDATORY: include in DOCX Sections 1, 7, 8")

    strategy["operational_notes"] = notes
    return strategy


def render_human(result: Dict[str, Any]) -> str:
    out: List[str] = []
    out.append(f"Sub-use-case:               {result['sub_use_case']}")
    out.append(f"Jurisdictions:              {result.get('jurisdictions_input', []) or '(N/A for this sub-use-case)'}")
    out.append(f"Risk tolerance:             {result.get('risk_input', '(not specified)')}")
    out.append(f"Known art:                  {result.get('known_art_input', '(none)')}")
    out.append("")
    out.append(f"Total query count:          {result['query_count']}")
    out.append(f"Sources:                    {', '.join(result['sources'])}")
    out.append(f"Filters:                    {result['filters']}")
    out.append("")
    out.append("Query plan:")
    for q in result["queries"]:
        out.append(f"  - {q}")
    out.append("")
    out.append(f"Ranking heuristic:          {result['ranking_heuristic']}")
    out.append(f"Verdict scale:              {' / '.join(result['verdict_scale'])}")
    out.append(f"Legal disclaimer mandatory: {result['legal_disclaimer_mandatory']}")
    out.append("")
    out.append("DOCX section emphasis:")
    for section, emphasis in result["docx_emphasis"].items():
        out.append(f"  {section:<30s} {emphasis}")
    out.append("")
    if result.get("operational_notes"):
        out.append("Operational notes:")
        for n in result["operational_notes"]:
            out.append(f"  - {n}")
    return "\n".join(out)


def main(argv: List[str]) -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--sub-use-case", choices=VALID_SUB_USE_CASES)
    parser.add_argument("--jurisdictions", help="Comma-separated jurisdiction codes (US,EP,CN,JP,KR,PCT,worldwide)")
    parser.add_argument("--risk", choices=VALID_RISK)
    parser.add_argument("--known-art", help="Patent number or paper citation if user has seen prior art")
    parser.add_argument("--sample", action="store_true", help="Run sample (FTO with US+EP jurisdictions, strict risk)")
    parser.add_argument("--output", choices=["human", "json"], default="human")
    args = parser.parse_args(argv)

    if args.sample:
        result = route("fto", ["US", "EP"], "strict", "US10000000B2")
    elif args.sub_use_case:
        jurisdictions = [j.strip() for j in args.jurisdictions.split(",") if j.strip()] if args.jurisdictions else []
        try:
            result = route(args.sub_use_case, jurisdictions, args.risk, args.known_art)
        except ValueError as e:
            print(f"error: {e}", file=sys.stderr); return 2
    else:
        parser.print_help(); return 0

    if args.output == "json":
        print(json.dumps(result, indent=2, default=str))
    else:
        print(render_human(result))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
```
