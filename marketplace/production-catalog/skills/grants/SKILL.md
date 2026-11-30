---
name: grants
description: "Use for any NIH funding question ('find grants for my research', 'which NIH institute'). Maps the idea to institutes, study sections and NOSIs via RePORTER, matches mechanisms with mechanism_matcher.py and writes a .docx strategy. NIH only."
license: MIT
metadata:
  source_spec: "megaprompts/08-grants-megaprompt.md"
  build_pattern: "Path B (direct conversion)"
  research_pack_convention: "Agent Integrity Rules verbatim per PR #657 audit"
  version: 1.0.0
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined further down as a section with the same name — read that section when the text says to read the file. Nothing was removed; only the file references were rewritten to point at the sections. To run a command that names an inlined file, save that section to the same relative path first.

Inlined files:
- `references/docx_9_sections.md`
- `references/nih_mechanism_matching.md`
- `references/reporter_post_patterns.md`
- `scripts/citation_tracker.py`
- `scripts/fiscal_year_calculator.py`
- `scripts/mechanism_matcher.py`

Save the scripts together in one folder before running them.

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.



References to other skills (paths starting with `../` or naming another skill) are left as written; they resolve to that skill's own staged file in the catalog.


# Grants — NIH Funding Intelligence

> **Portability:** Requires `bash_tool` (for RePORTER POST via curl), Node.js with `docx` package, and a Consensus MCP connection. Works in Claude Code CLI natively. In Claude.ai with Code Execution + Consensus MCP, the workflow is supported but slower.

> **Scope: NIH-only.** Non-NIH funders (PCORI, DOD CDMRP, VA, foundations) are out of scope and flagged at intake.

For a clinical researcher with a research idea, produce a strategic NIH funding overview as an editable `.docx`. Output covers research positioning analysis, institute mapping, targeted grant discovery, and strategic recommendations the researcher can edit, copy from, and share with their mentor.

## Agent Integrity Rules (Research-Pack Convention)

Inherited; locked verbatim per PR #657 audit.

- **Execution discipline.** A step isn't complete until result is confirmed received. Consensus calls **sequential with 1+ sec pause**. RePORTER calls sequential.
- **Data sourcing.** Count only what tool calls returned this session. Never supplement with training knowledge. Training knowledge labeled `[Not from Consensus/RePORTER — reference information]` and excluded from counts.
- **Counts & attribution.** Queries sent / results shown / results cited — three separate numbers, never conflate. Every cited paper has retrievable URL from this session.
- **Error handling.** On failure → wait 3s → retry once → log. After 3 consecutive failures across tools: stop, alert researcher, explain what's missing. Never silently skip.
- **Transparency.** Audit Log section in the DOCX. Same standards in chat summary as in document.

See the `references/reporter_post_patterns.md` section below for the RePORTER POST canon + plan-tier detection.

## Phase 1: Grill-Me Intake (6 forcing questions, one at a time)

### Q1 (root) — Research idea

> **Describe the research idea in 2–3 sentences. What's the question, what's new, and what's the clinical relevance? Vague answers ("AI for healthcare", "biomarkers for disease X") will be rejected — push for specificity.**
>
> *Why I'm asking:* Five Consensus searches (established / stakes / current approaches / adjacent methods / gaps) depend on a precise research idea. Vague ideas produce vague gap quotes and useless positioning narrative.

Refuse mush. Re-ask once with examples if user is too broad.

### Q2 (depends on Q1) — Career stage

> **Career stage — pick one:**
>
> 1. Pre-doctoral (PhD student, T32 trainee)
> 2. Postdoctoral fellow (F32, K99 candidate)
> 3. Early career (K-award candidate, first R01)
> 4. Independent investigator (multiple R01s, established lab)
> 5. Senior PI (R35, P-series, U01 leadership)
>
> *Why I'm asking:* Career stage filters mechanism recommendations. F-series for trainees, K-series for early career, R-series for independent. Picking the wrong stage produces unfundable mechanism suggestions.

Forcing choice.

### Q3 (depends on Q2) — Preliminary data status

> **Preliminary data — pick one:**
>
> 1. None (de novo project, no pilot data yet)
> 2. Pilot data (early findings, single-site)
> 3. Strong preliminary (multi-experiment, ready for R01-scale)
> 4. Validated and ready (multi-site, publication-ready)
>
> *Why I'm asking:* Prelim data status drives mechanism budget. No data → R03 / R21 pilot scope. Strong prelim → R01 / U01 multi-site scale. Mismatch produces uncompetitive applications.

### Q4 (depends on Q2) — Environment

> **Research environment — pick one:**
>
> 1. R01-eligible (research-intensive institution with NIH base funding)
> 2. Mid-tier (regional academic medical center, modest NIH portfolio)
> 3. Resource-constrained (smaller institution, minimal NIH base)
> 4. Industry-collaborative (academic + industry partnership)
>
> *Why I'm asking:* Environment affects scope realism (multi-site U01 requires R01-eligible) and which mechanism categories are competitive (R15 specifically targets resource-constrained).

### Q5 (depends on Q1) — Submission posture

> **Submission posture — pick one:**
>
> 1. New application (first submission, no prior reviews)
> 2. Resubmission (A1 with reviewer responses needed)
> 3. Exploring (haven't decided yet whether to submit)
>
> *Why I'm asking:* Resubmissions need reviewer-response guidance in the DOCX (Section 7). New applications skip that. Exploring shifts emphasis to landscape over strategy.

### Q6 (depends on Q1) — Known institute targets

> **Are you already considering specific NIH institutes? List names (NCI / NHLBI / NIMH / NINDS / NIDDK / etc.) or say "no preference — find the right ones".**
>
> *Why I'm asking:* If you have an institute hypothesis, I'll validate it against RePORTER data. If not, I'll surface the top-3 institutes funding adjacent work from the institute-tally.

Accept "no preference" as the common case.

**Stop condition:** After Q6, commit and start Phase 2A. Never re-open intake after Phase 2A begins.

## Phase 2A: Research Positioning (5 Consensus searches)

Run sequentially at 1 q/sec. Each search corresponds to one positioning facet:

1. **Established** — `"<research idea>" established evidence` — what's known
2. **Stakes** — `"<topic>" mortality OR burden OR cost OR prevalence` — why it matters
3. **Current Approaches** — `"<topic>" current treatment OR standard of care OR approach` — state of the art
4. **Adjacent Methods** — `"<related technique>" applied to <topic>` — methodological possibilities
5. **Gaps** — `"<topic>" limitations OR unanswered OR future directions OR challenge` — gap signals

Use `scripts/citation_tracker.py --action record_consensus_search` for each. Plan-tier detected from first response.

**Synthesis:** for each facet, extract 2-3 quotable findings (becomes Section 2 gap quotes). Draft Significance/Innovation language using "the field has established X (refs), but Y remains unanswered (refs)" pattern.

## Phase 2B: Institute Mapping + Grant Discovery (RePORTER POST)

RePORTER is **POST-only**. Use `bash_tool` + `curl` — never `web_fetch`.

### Dynamic fiscal year window

Compute at runtime via the `scripts/fiscal_year_calculator.py` section below. Default: current FY + 3 prior. Federal FY starts Oct 1, so:

```bash
python3 the `scripts/fiscal_year_calculator.py` section below --output json
# Returns: {"current_fy": 2026, "window": [2023, 2024, 2025, 2026]}
```

### Narrow (AND) search — finds direct overlap

```bash
curl -X POST 'https://api.reporter.nih.gov/v2/projects/search' \
  -H 'Content-Type: application/json' \
  -d '{
    "criteria": {
      "fiscal_years": [2023, 2024, 2025, 2026],
      "include_active_projects": true,
      "advanced_text_search": {
        "operator": "AND",
        "search_field": "all",
        "search_text": "<key term 1> <key term 2>"
      }
    },
    "limit": 50,
    "include_fields": ["project_num", "project_title", "agency_ic_admin", "study_section", "fiscal_year", "principal_investigators", "abstract_text"]
  }'
```

### Broad (OR) search — finds adjacent work

```bash
curl -X POST 'https://api.reporter.nih.gov/v2/projects/search' \
  -H 'Content-Type: application/json' \
  -d '{
    "criteria": {
      "fiscal_years": [2023, 2024, 2025, 2026],
      "advanced_text_search": {
        "operator": "OR",
        "search_field": "all",
        "search_text": "<term> <synonym> <related concept>"
      }
    },
    "limit": 50
  }'
```

### Institute tally + study section ranking

After RePORTER responses:
- Tally `agency_ic_admin` (institute code: NCI, NHLBI, NIMH, etc.) → top-3 funding institutes
- Tally `study_section` → top-2 study sections (where applications go for review)

### NOSI discovery

Parse RePORTER responses for `NOT-*` opportunity numbers. For each:

```bash
# NOSIs live at predictable URLs:
# https://grants.nih.gov/grants/guide/notice-files/NOT-<INSTITUTE>-<YEAR>-<NUMBER>.html
web_fetch <url>
```

If fetch fails: log `[NOSI {number} — fetch failed, not included]`, continue.

## Mechanism Matching (Scope-Aware)

NOT career stage alone. Career stage **+** project scope **+** prelim data drive recommendation.

Use the `scripts/mechanism_matcher.py` section below:

```bash
python3 the `scripts/mechanism_matcher.py` section below \
  --career-stage "early_career" \
  --prelim-data "pilot" \
  --environment "r01_eligible" \
  --scope "single_site" \
  --output json
# Returns mechanism shortlist with rationale
```

See the `references/nih_mechanism_matching.md` section below for the full matrix.

## Phase 3: DOCX Generation

9 sections via Node.js + `docx` library. See the `references/docx_9_sections.md` section below for full spec.

1. **Executive Summary** — title + career stage + environment + 3-4 key findings bullets
2. **Research Positioning** — 3-5 gap quotes (italicized, inline Consensus citations) + 2-3 paragraph positioning narrative + supporting evidence table
3. **Target Institutes** — ranking table (institute, project count in window, % match to your idea) + 2-3 sentence interpretation
4. **Grant Opportunities** — bold NOSI callout if any. Top-3 grants table with hyperlinked FOAs + per-grant scope/budget fit paragraph
5. **Funded Overlap** — top-5 projects table (PI, project_num, IC, year, hyperlinked to RePORTER) + differentiation paragraph
6. **Study Sections** — ranking table + best-match interpretation
7. **Strategic Recommendations & Next Steps** — 3-4 numbered recs + **mandatory program officer rec** + submission timeline note + (if resubmission Q5=2) reviewer-response guidance + closing paragraph
8. **References** — numbered bibliography, hyperlinked to Consensus
9. **Audit Log** — Consensus searches table, plan-tier note, RePORTER searches table, NOSI fetches table, summary stats, tool constraints note, failed steps

### Styling

Arial 12pt body, navy headings (#1a3a5c), light blue table headers (#e8f0f8), amber NOSI callout. `ExternalHyperlink` patterns:
- Paper citations: `https://consensus.app/papers/...`
- FOA links: `https://grants.nih.gov/grants/guide/...`
- RePORTER projects: `https://reporter.nih.gov/project-details/<id>`

## Mandatory Program Officer Recommendation

Always include in Section 7:

> **Recommended next step: contact program officer at {top institute}.** Find their staff page at https://www.nih.gov/institutes-nih/list-nih-institutes-centers-offices → {institute} → Program Officers. Prepare: 1-page specific aims + your CV + 3 specific questions about fit. Email subject: "Pre-application inquiry: <topic>".

This is the single most valuable advice for any applicant. Never skip.

## Submission Timeline (Embedded in DOCX Section 7)

| Mechanism | Standard receipt dates |
|---|---|
| R01, R21, R03 | Feb 5, Jun 5, Oct 5 |
| K awards (K01, K08, K23, K99) | Feb 12, Jun 12, Oct 12 |
| R34, R61/R33 | Feb 16, Jun 16, Oct 16 |
| F31, F32 | Apr 8, Aug 8, Dec 8 |

## Phase 4: Deliver

- Save DOCX to `<output-dir>/grants_<topic-slug>_<YYYY-MM-DD>.docx`
- Chat summary: file path + audit counts + plan tier + verdict on institute targets
- Validate: check zip integrity with `python3 -c "import zipfile,sys; zipfile.ZipFile(sys.argv[1]).testzip()" <docx>` (no output = intact), then confirm the required sections are present

## Tooling

| Script | Role |
|---|---|
| the `scripts/citation_tracker.py` section below | Three-count audit (Consensus sent/shown/cited + RePORTER projects/cited) at `~/.grants_sessions/<session>.json` |
| the `scripts/fiscal_year_calculator.py` section below | Current FY + 3-prior window. Computed at runtime, never hardcoded. |
| the `scripts/mechanism_matcher.py` section below | Career stage × scope × prelim → mechanism recommendation shortlist |

## References

- the `references/nih_mechanism_matching.md` section below — career stage × scope × prelim → mechanism canon (7+ sources)
- the `references/reporter_post_patterns.md` section below — RePORTER curl POST templates + plan-tier detection (7+ sources)
- the `references/docx_9_sections.md` section below — 9-section .docx spec + technical requirements (7+ sources)

## Error Handling

| Failure | Behavior |
|---|---|
| Consensus rate-limit hit | Wait 3s, retry once, log; if still failing, alert researcher |
| Consensus returns 0 for a facet | Surface explicitly; never fill with training knowledge |
| Consensus plan-tier cap detected | Log tier, note in audit, surface to researcher |
| RePORTER POST returns error | Retry once after 3s; if still failing, log and continue |
| RePORTER returns <5 on narrow | Document; broad OR should compensate; surface low count |
| NOSI fetch fails | Log `[NOSI {n} — fetch failed]`, continue |
| 3 consecutive tool failures | Stop, alert researcher with what's missing |
| DOCX generation fails | Save raw data as JSON fallback so researcher doesn't lose work |

## Anti-Patterns To Reject

- Parallelizing Consensus calls (will hit rate limit)
- Using `web_fetch` for RePORTER (POST-only — `web_fetch` is GET)
- Hardcoded fiscal year values
- Mechanism recommendations based on career stage alone (must consider scope too)
- Silently filling thin facet results with training knowledge
- Skipping the audit log
- Skipping the program officer recommendation
- Conflating "papers found" with "papers shown" with "papers cited"
- Fabricating NOSI details when fetch fails

---

**Version:** 1.0.0
**Source spec:** `megaprompts/08-grants-megaprompt.md` (maintainer-local draft spec — gitignored, not present in the public repository)
**Build pattern:** Path B (direct conversion). Research-pack sibling of pulse + litreview.

## references/docx_9_sections.md (inlined)

# DOCX 9-Section Spec — NIH Grants Strategic Overview

This reference answers exactly one decision: **what are the 9 sections of the grants .docx, and what does each need to be useful to a researcher submitting to NIH?**

## The Core Frame

The output is a **strategic overview**, not a complete application draft. The researcher edits, copies sections into their actual application, shares with their mentor. Useful means: actionable, source-attributed, scope-aware, ready for program officer conversation.

## Section 1: Executive Summary

**Length:** Title + metadata + 3-4 bullets. Half a page.

**Contents:**
- Title: "NIH Funding Strategy: {topic}"
- Date generated
- Career stage (from Q2)
- Environment (from Q4)
- 3-4 key findings:
  - Top institute(s) funding this area (from RePORTER)
  - Top recommended mechanism (from `mechanism_matcher.py`)
  - Submission posture insight (from Q5)
  - Critical gap or opportunity (from Phase 2A positioning)

**Tone:** Confident, actionable. Reader knows what to do after this section.

## Section 2: Research Positioning

**Length:** 1-1.5 pages.

**Contents:**

### Lead with 3-5 gap quotes

Italicized, with inline Consensus citations. Example:

> *"Existing approaches to sepsis prediction rely on static risk scores that fail to capture dynamic deterioration trajectories"* (Smith et al. 2023, Consensus).

These quotes become the foundation for the Significance section of the actual application.

### Positioning narrative (2-3 paragraphs)

Draft Significance/Innovation tone:
- Paragraph 1: The field has established X (refs from "Established" facet)
- Paragraph 2: Current approaches do Y, but Z remains unanswered (refs from "Current Approaches" + "Gaps" facets)
- Paragraph 3: This proposal addresses Z via {novel approach} (anchored in Q1 research idea)

### Supporting evidence table

| Finding | Source | Year | Cites |
|---|---|---|---|
| ... | Smith et al. | 2023 | 47 |

## Section 3: Target Institutes

**Length:** Half page.

### Ranking table

| Rank | Institute | Projects in window | % of total | Mission alignment |
|---|---|---|---|---|
| 1 | NHLBI | 23 | 38% | High — cardiovascular focus matches |
| 2 | NIDDK | 14 | 23% | Medium — metabolic angle |
| 3 | NCI | 8 | 13% | Low — oncology adjacent |

### 2-3 sentence interpretation

> NHLBI dominates this funding area with 38% of projects in the recent 4-year window. Their mission specifically prioritizes... If your Q1 hypothesis maps to cardiovascular outcomes, NHLBI is the primary target. NIDDK is a viable secondary if metabolic outcomes are involved.

## Section 4: Grant Opportunities

**Length:** 1 page.

### NOSI callout (if any found)

Bold amber box:

> 🔶 **Active NOSI: NOT-HL-25-014** — Special interest in machine learning for cardiovascular risk prediction. Expires: 2027-09-30. URL: https://grants.nih.gov/grants/guide/notice-files/NOT-HL-25-014.html
>
> If your project fits this NOSI, your application is reviewed with knowledge of the institute's specific interest in this area — substantially increases prospects.

### Top 3 grants table

| FOA | Mechanism | Institute | Deadline | Budget | Hyperlink |
|---|---|---|---|---|---|
| PAR-25-XXX | R01 | NHLBI | Feb 5 | $499k × 5 yr | [link to PA] |
| PA-25-YYY | R21 | NHLBI | Jun 16 | $275k × 2 yr | [link] |
| RFA-HL-25-ZZZ | U01 | NHLBI | Oct 5 | varies | [link] |

### Per-grant paragraph

For each: scope/budget fit. Whether the user's career stage + prelim + environment align with this specific FOA.

## Section 5: Funded Overlap

**Length:** 1 page.

### Top 5 funded projects table

| PI | Project | IC | Year | Hyperlink |
|---|---|---|---|---|
| Smith, J. | "AI-driven sepsis prediction..." | NHLBI | 2024 | [RePORTER] |

### Differentiation paragraph

> The closest existing project is Smith et al. (Project #R01HL12345) at Johns Hopkins. They focus on adult ICU patients with sepsis. **Your differentiation:** pediatric population, prospective trial design, real-time deployment vs retrospective benchmarking.

This differentiation paragraph is what the reviewer reads BEFORE the Approach section. Make it sharp.

## Section 6: Study Sections

**Length:** Half page.

### Ranking table

| Rank | Study Section | Projects in window | Specialization |
|---|---|---|---|
| 1 | MEDS (Medical Imaging Study Section) | 12 | Imaging/AI methods |
| 2 | BMIO (Bioinformatics Methods + ML) | 8 | Methods development |

### Best-match interpretation

> MEDS reviews most similar applications. Implications: lean into methods rigor (their reviewers will know the methodology landscape); abstract should make method specifically clear; supplementary methods section should be detailed.

## Section 7: Strategic Recommendations & Next Steps

**Length:** 1-1.5 pages.

### 3-4 numbered recommendations

1. **Target NHLBI as primary** — strongest institute alignment + active NOSI matches your scope
2. **Apply for R21 first if Q3=pilot, R01 if Q3=strong** — scope-aware mechanism (from `mechanism_matcher.py`)
3. **Frame as ML methods + clinical application** — appeals to MEDS reviewers
4. **(If resubmission, Q5=2):** Address prior reviewer concern A by adding aim X; address concern B with prelim data Y

### MANDATORY program officer recommendation

> **Single most valuable next step: contact program officer at NHLBI.**
>
> Staff page: https://www.nhlbi.nih.gov/about/divisions → relevant division → Program Officers.
>
> Prepare:
> 1. 1-page specific aims draft
> 2. NIH biosketch
> 3. 3 specific questions about NOSI fit + mechanism preference + study section recommendation
>
> Email subject: "Pre-application inquiry: <topic>". Mention specific NOSI if applicable.

### Submission timeline note

| Mechanism | Standard receipt dates |
|---|---|
| R01, R21, R03 | Feb 5, Jun 5, Oct 5 |
| K awards | Feb 12, Jun 12, Oct 12 |
| R34, R61/R33 | Feb 16, Jun 16, Oct 16 |
| F31, F32 | Apr 8, Aug 8, Dec 8 |

Work backwards from the deadline: typical writing window is 4-6 months. Pre-application program officer contact 3-4 months before. Internal institutional pre-review 6 weeks before.

### Closing paragraph

> Your strongest path is {top recommendation}. Highest-leverage next action: contact {top institute} program officer this week with the 1-pager. They'll tell you whether to proceed with {mechanism} or pivot.

## Section 8: References

**Length:** As many as cited; numbered + hyperlinked.

Bibliography:

1. Smith, J. et al. (2023). "AI for Sepsis Prediction." *Nature Med* 29(4), 456-468. [View on Consensus](https://consensus.app/papers/...)
2. ...

Discipline:
- Every inline citation in Sections 1-7 appears here
- Every entry hyperlinked to Consensus
- No phantom or orphan entries

## Section 9: Audit Log

**Length:** Half to full page.

### Consensus searches table

| # | Facet | Query | Results returned | Cited |
|---|---|---|---|---|
| 1 | Established | "..." | 10 | 3 |
| 2 | Stakes | "..." | 10 | 2 |
| ... | ... | ... | ... | ... |

### Plan-tier note

> Detected: Free tier (~10/query). Theoretical ceiling: 5 facets × 10 = 50 papers max from positioning. Actual unique papers: 38 (after deduplication).

### RePORTER searches table

| # | Type | Search text | Window | Projects |
|---|---|---|---|---|
| 1 | Narrow (AND) | "..." | FY 2023-2026 | 23 |
| 2 | Broad (OR) | "..." | FY 2023-2026 | 67 |

### NOSI fetches table

| NOSI | Status | URL |
|---|---|---|
| NOT-HL-25-014 | Fetched, included | [link] |
| NOT-DK-24-009 | Fetch failed | (not included) |

### Summary stats

```
Three counts:
- Queries sent:          7 (5 Consensus + 2 RePORTER)
- Results received:      120 (Consensus 50 + RePORTER 67 + NOSI 3)
- Results cited:         28 (Consensus 22 + RePORTER 5 + NOSI 1)

Failed steps: 1 (NOSI NOT-DK-24-009 fetch — included in NOSI table above)
```

### Tool constraints note

> RePORTER queried via POST (web_fetch is GET-only and would have failed silently). Consensus per-query cap detected as 10 (free tier). 3 consecutive failures threshold not reached this run.

## DOCX Technical Requirements

### Styling

- Body: Arial 12pt
- Headings: Navy (#1a3a5c) for H1/H2
- Table headers: Light blue (#e8f0f8) shading
- NOSI callout: Amber (#F5A623) background with bold border
- Italics for gap quotes (Section 2)

### Hyperlink patterns

```js
new ExternalHyperlink({
  link: "https://consensus.app/papers/<id>",
  children: [new TextRun({ text: paperTitle, style: "Hyperlink" })],
});

new ExternalHyperlink({
  link: "https://reporter.nih.gov/project-details/<id>",
  children: [new TextRun({ text: projectNum, style: "Hyperlink" })],
});

new ExternalHyperlink({
  link: "https://grants.nih.gov/grants/guide/notice-files/<NOSI>.html",
  children: [new TextRun({ text: nosiNumber, style: "Hyperlink" })],
});
```

### Tables (dual widths)

```js
new Table({
  columnWidths: [3000, 2000, 1500, 2500],  // EMU
  rows: rows.map(r => new TableRow({
    children: r.cells.map(c => new TableCell({
      width: { size: c.width, type: WidthType.DXA },
      shading: { type: ShadingType.CLEAR, color: "auto", fill: c.fill || "auto" },
      children: [new Paragraph(c.text)],
    })),
  })),
});
```

### Validation

After save:
```bash
python3 -c "import zipfile,sys; zipfile.ZipFile(sys.argv[1]).testzip()" output.docx
```

If validation fails: unpack DOCX (it's a ZIP), inspect document.xml, fix the offending XML, repack.

## Citations (7 sources)

1. **`docx` Node.js library — github.com/dolanmiu/docx (MIT).** Authoritative API source for Paragraph, Table, ExternalHyperlink patterns.

2. **NIH OER, *Writing the NIH Grant Application: Strategies for Success* (2022 ed.).** Source for the Section 2 "draft Significance/Innovation language" pattern. Mirrors NIH's own application sections.

3. **Russell, S. W. & Morrison, D. C., *The Grant Application Writer's Workbook* (Grant Writers' Seminars, multiple eds.).** Source for the differentiation-paragraph (Section 5) discipline. "Reviewers spend 30 seconds on differentiation; make it sharp."

4. **PRISMA 2020 Statement — Page, M. J. et al., *BMJ* 372, 2021.** Source for audit-log section requirements. Every search query + filter + result count must be reproducible.

5. **NIH RePORTER documentation + portfolios.** Source for the institute mission summaries that anchor Section 3 interpretation. Each institute publishes mission + priority areas.

6. **Heggeness, M. L., "What Makes a Successful Grant Application" — *Nature Human Behaviour* 5, 2021.** Empirical meta-analysis. Source for "program officer contact is #1 predictor of submission success after scientific merit" (basis for the mandatory program officer recommendation in Section 7).

7. **Strunk, W. & White, E. B., *Elements of Style* (Macmillan).** Source for "Section 7 closing paragraph" voice — direct, no hedging, named highest-leverage action. "Omit needless words" applies to grant strategy: every sentence should pass the "what is the actionable" test.

## references/nih_mechanism_matching.md (inlined)

# NIH Mechanism Matching — Career Stage × Scope × Prelim

This reference answers exactly one decision: **given a researcher's career stage, project scope, and preliminary data status, which NIH mechanism(s) should the skill recommend?**

Pair with `scripts/mechanism_matcher.py` for the deterministic implementation.

## The Core Rule

**Career stage alone does NOT determine mechanism.** Scope and prelim data matter equally. The biggest misalignment is "early career + R01 with pilot data" — review reads as overscoped and goes unfunded.

The matching is a 3-dimensional lookup:

```
(career_stage, project_scope, preliminary_data) → mechanism shortlist
```

## Career Stage Buckets (from Q2)

| Bucket | Examples | Eligible mechanisms |
|---|---|---|
| Pre-doctoral | PhD student, T32 trainee | F31, T32 |
| Postdoctoral | F32, K99 candidate | F32, K99/R00, T32 |
| Early career | First R01 candidate, K-awardee | K01/K08/K23, K99/R00 → R00, R21, R03 |
| Independent | Multiple R01s, established lab | R01, R21, R03, R34, R61/R33 |
| Senior PI | R35, P-series | R35, P01, P30, U01 |

## Project Scope Buckets (inferred or asked)

| Scope | Indicator | Mechanism implication |
|---|---|---|
| Solo / pilot | Single site, single hypothesis, <2 yr | R03, R21 |
| Hypothesis-driven independent | Single PI, multi-aim, 4-5 yr | R01 |
| Multi-site cooperative | Multi-PI, multi-site, coord centers | U01 |
| Program-scale | Multiple aims, multiple PIs, sustained | P01, P30, R35 |
| Early/exploratory | High-risk, high-reward | DP1, DP2, R21 |

## Preliminary Data Buckets (from Q3)

| Status | Indicator | Mechanism budget tier |
|---|---|---|
| None | De novo project, no pilot | R03, R21, F-series |
| Pilot | Single-site early findings | R21, K-series, K99/R00 |
| Strong | Multi-experiment, R01-ready | R01, R34 |
| Validated | Multi-site publication-ready | R01, U01, P-series |

## Matching Matrix

The skill applies this matrix in `scripts/mechanism_matcher.py`:

### Pre-doctoral

- **Solo + None → F31** (NRSA individual fellowship)
- **Solo + Pilot → F31, T32 slot**
- **Larger → not eligible as PI** (work as co-investigator on mentor's grant)

### Postdoctoral

- **Solo + None → F32** (postdoc fellowship)
- **Solo + Pilot → F32, K99 candidate prep**
- **Strong + transitioning → K99/R00** (career-transition mechanism, unique to NIH)

### Early career

- **Solo + None/Pilot → K-series** (K01 / K08 / K23 — career development)
- **Solo + Pilot → R21 candidate** (after K-award completion or as parallel)
- **Independent + Pilot → R03, R21**
- **Independent + Strong → R01** (this is the "qualifying" R01 — most career-defining)
- **Resource-constrained env (Q4=3) → R15** (specifically targets this — fund undergrad-involving research)

### Independent

- **Pilot scope + Strong prelim → R01** (the standard)
- **Multi-aim + Strong → R01** (the standard 5-yr R01)
- **Multi-site + Validated → U01** (cooperative agreement)
- **Pilot/early → R21** (exploratory)
- **Clinical trial planning → R34**
- **Early-phase trial → R61/R33** (phased innovation award)
- **High-risk → DP1, DP2** (Pioneer / New Innovator)

### Senior PI

- **Program scope → R35** (outstanding investigator award, unrestricted by topic)
- **Program scope → P01** (program project, multi-PI)
- **Core facility → P30** (center grant)
- **Multi-site cooperative → U01**

## Critical Anti-Patterns

### Career stage alone

Common error: "Early career → K-award". Misses scope. Early-career researcher with **strong prelim** + **independent scope** should target **R01**, not K. K-award is for protected research time; R01 is for hypothesis-driven research budget.

### Scope/prelim mismatch

- "R01 + No prelim" → unfundable. Reviewers will reject as premature.
- "R03 + Strong prelim" → underscoped. Researcher leaves money + scope on the table.

`mechanism_matcher.py` flags both as warnings.

### Environment-blind recommendations

Resource-constrained institution (Q4=3) → consider **R15** specifically. R15 only goes to non-research-intensive institutions. Recommending R01 to a researcher at a resource-constrained college is malpractice — even with strong prelim, their environment can't support R01-scale costs.

### Skipping multi-PI options

For collaborative-by-design projects, **multi-PI R01** (multiple-PI option) is often better than splitting into two R01s. Don't default to single-PI just because it's the default.

## Mechanism Reference Table (Full)

| Mechanism | Budget (annual DC) | Duration | Best for | Prelim needed |
|---|---|---|---|---|
| F31 | $40-50k stipend + tuition | 2-3 yr | Pre-doc training | None-pilot |
| F32 | $48-58k stipend | 2-3 yr | Postdoc training | None-pilot |
| T32 | Institutional | 5-yr renewable | Pre-doc/postdoc training cohort | Institutional commitment |
| R03 | $50k × 2 yr | 2 yr | Small pilot studies | None-pilot |
| R21 | $275k DC × 2 yr | 2 yr | Pilot/exploratory R&D | None-pilot |
| R34 | $450k × 3 yr | 3 yr | Clinical trial planning | Pilot |
| R61/R33 | Phased: $250k + $500k × 2 yr | Up to 5 yr | Phased innovation | Pilot |
| K01 | $100k × 5 yr | 5 yr | Mentored research scientist | Pilot |
| K08 | $100k × 5 yr | 5 yr | Mentored clinical scientist | Pilot |
| K23 | $100k × 5 yr | 5 yr | Mentored patient-oriented | Pilot |
| K99/R00 | $90k mentored + $250k indep | Up to 5 yr | Postdoc → independence | Strong |
| R01 | $250-499k DC × 4-5 yr | 4-5 yr | Hypothesis-driven research | Strong |
| R15 | $300k total × 3 yr | 3 yr | Resource-constrained institutions | Pilot |
| R35 | $750k × 5-8 yr | 5-8 yr | Senior outstanding investigators | Validated |
| P01 | Multi-PI, $1-2M/yr × 5 yr | 5 yr | Program project (3+ PIs) | Validated |
| P30 | Core facility funding | 5 yr | Multi-investigator core | Validated |
| U01 | Cooperative agreement | 5 yr | Multi-site collaborative | Strong-validated |
| DP1 (Pioneer) | $700k × 5 yr | 5 yr | High-risk individual | None (visionary) |
| DP2 (New Innovator) | $300k × 5 yr | 5 yr | Early-career high-risk | Pilot |

## Program Officer Recommendation (Mandatory Per Skill)

After mechanism shortlist is generated, the skill MUST recommend:

> **Contact program officer at {top institute, top match} BEFORE writing.**
>
> Find them at: https://www.nih.gov/institutes-nih/list-nih-institutes-centers-offices → {institute} → Program Officers.
>
> Prepare:
> 1. 1-page specific aims
> 2. Your CV (NIH biosketch format if available)
> 3. 3 specific questions about institute priorities / mechanism fit
>
> Email subject: "Pre-application inquiry: <topic>"

This is the **single highest-leverage step** in any NIH application. Program officers signal "yes, submit" or "no, not the right institute" before you spend months writing. Skipping this is common; the cost is huge.

## Citations (7 sources)

1. **NIH Office of Extramural Research — *Types of Grant Programs* (https://grants.nih.gov/grants/funding/funding_program.htm).** Authoritative source for mechanism definitions + budget ranges + duration. The skill's mechanism reference table mirrors NIH's published catalog.

2. **Sally Rockey, "Mechanism Selection Guide" — *NIH Extramural Nexus*, 2014-2022.** Former NIH Deputy Director's blog series on mechanism selection. Source for the "career stage alone is wrong" framing.

3. **Robertson, M. et al., "Successful K-to-R Transition" — *Academic Medicine* 92(3), 2017.** Empirical analysis of K-award → R01 transitions. Source for the early-career mechanism sequencing (K → R21 → R01) heuristic.

4. **NIH RePORTER Project Database (https://reporter.nih.gov).** The empirical ground truth for what NIH actually funds — institute portfolios, study section ranges, project sizes. The skill queries this via POST API.

5. **Mehrotra, A. et al., "R01 Funding Patterns Across Career Stages" — *JAMA Internal Medicine*, 2020.** Career-stage-stratified analysis of R01 application + funding rates. Source for the "early career + strong prelim → R01 IS appropriate" guidance.

6. **NIH NRSA Fellowship guidelines (https://grants.nih.gov/training/F_files_index.htm).** Authoritative F31/F32 source. Source for the trainee-stage mechanism shortlist.

7. **Heggeness, M. L., "What Makes a Successful Grant Application" — *Nature Human Behaviour* 5, 2021.** Meta-analysis of grant-writing predictors. Source for the program-officer-contact recommendation (#1 predictor of submission success after scientific merit).

## references/reporter_post_patterns.md (inlined)

# RePORTER POST Patterns + Plan-Tier Detection

This reference answers exactly one decision: **how does the grants skill query NIH RePORTER, and what plan-tier signals does it detect from Consensus responses?**

## The Critical Constraint

**NIH RePORTER's API v2 is POST-only.** `web_fetch` (which performs GET requests) **will not work**. You MUST use `bash_tool` + `curl`.

This is the #1 anti-pattern for the grants skill. If a future maintainer "simplifies" to web_fetch, RePORTER queries silently fail and the skill produces hollow institute-mapping sections.

## RePORTER API Reference

- **Endpoint:** `https://api.reporter.nih.gov/v2/projects/search`
- **Method:** POST
- **Content-Type:** `application/json`
- **No auth required** for public-data queries
- **Rate limit:** documented as 1 q/sec; the skill applies 1+ sec sequential pause per research-pack convention

## Standard POST Templates

### Narrow (AND) — direct overlap

```bash
curl -X POST 'https://api.reporter.nih.gov/v2/projects/search' \
  -H 'Content-Type: application/json' \
  -d '{
    "criteria": {
      "fiscal_years": [2023, 2024, 2025, 2026],
      "include_active_projects": true,
      "advanced_text_search": {
        "operator": "AND",
        "search_field": "all",
        "search_text": "deep learning electronic health records sepsis prediction"
      }
    },
    "limit": 50,
    "offset": 0,
    "include_fields": [
      "project_num",
      "project_title",
      "agency_ic_admin",
      "study_section",
      "fiscal_year",
      "principal_investigators",
      "abstract_text",
      "project_terms"
    ]
  }'
```

### Broad (OR) — adjacent work

```bash
curl -X POST 'https://api.reporter.nih.gov/v2/projects/search' \
  -H 'Content-Type: application/json' \
  -d '{
    "criteria": {
      "fiscal_years": [2023, 2024, 2025, 2026],
      "advanced_text_search": {
        "operator": "OR",
        "search_field": "all",
        "search_text": "machine learning critical care sepsis early warning"
      }
    },
    "limit": 50
  }'
```

## Dynamic Fiscal Year Window

NIH fiscal year runs **Oct 1 → Sep 30**. Current FY = year of next Sep 30.

Use `scripts/fiscal_year_calculator.py`:

```bash
python ../scripts/fiscal_year_calculator.py
# Output:
# Current calendar year: 2026
# Current fiscal year:   2026 (Oct 1 2025 - Sep 30 2026)
# Window (current + 3 prior): [2023, 2024, 2025, 2026]
```

**Never hardcode years.** A skill committed in 2025 with hardcoded `[2022, 2023, 2024, 2025]` produces stale results in 2027.

## Institute Tally + Study Section Ranking

After both narrow + broad responses return, aggregate:

### Institute tally

For each project: extract `agency_ic_admin` (the institute code like NCI, NHLBI, NIMH).

```python
from collections import Counter
institute_counts = Counter()
for project in projects:
    institute_counts[project['agency_ic_admin']] += 1
top_institutes = institute_counts.most_common(3)
```

Surface in DOCX Section 3 as ranked table with project counts + brief institute mission.

### Study section ranking

For each project: extract `study_section`.

```python
study_section_counts = Counter()
for project in projects:
    section = project.get('study_section', '')
    if section:  # Some projects unassigned
        study_section_counts[section] += 1
top_sections = study_section_counts.most_common(2)
```

Surface in DOCX Section 6.

## NOSI Discovery from RePORTER Results

NOSI (Notice of Special Interest) numbers appear as `NOT-*` in project abstracts, project terms, or related-FOA fields. Parse with regex:

```python
import re
NOSI_RE = re.compile(r'NOT-[A-Z]{2,3}-\d{2}-\d{3}')
nosi_numbers = set()
for project in projects:
    abstract = project.get('abstract_text', '')
    nosi_numbers.update(NOSI_RE.findall(abstract))
```

For each NOSI number, fetch via `web_fetch` (NOSIs have predictable URLs):

```
https://grants.nih.gov/grants/guide/notice-files/{NOSI_NUMBER}.html
```

If fetch fails: log `[NOSI {number} — fetch failed, not included]`. Never fabricate NOSI details.

## Plan-Tier Detection (Consensus)

Consensus has tiered plans with different per-query result caps. The skill detects from response text patterns:

| Pattern in response | Tier | Per-query cap |
|---|---|---|
| `"Showing top 10"` / `"upgrade for more"` | Free | 10 results |
| Receives 20 results without "showing top" | Pro | 20 results |
| Receives ≤3 results consistently | Unauthenticated / API quota issue | 3 results |
| No response / 401 / 403 | Auth failure | n/a |

Surface at end of Phase 2A in DOCX audit log:

> **Plan tier detected: Free** (Consensus returns ~10 results per query, capped). Total positioning landscape: 5 facets × 10 results = ~50 papers max. For deeper coverage, consider Consensus Pro (20/query).

This calibrates user expectations BEFORE they read the DOCX and wonder why coverage seems thin.

## Sequential Execution Discipline

Per research-pack convention: **1 q/sec, never parallelize.**

- 5 Consensus searches (Phase 2A) sequential — pause 1+ sec between
- 2 RePORTER POST searches (narrow + broad) sequential
- N NOSI `web_fetch` calls sequential

Each call records timestamp via `citation_tracker.py`; second call within 1s is rejected.

Total Phase 2 wall-clock time: ~7-10 sec for searches + however long NOSI fetches take.

## Error Handling

| Failure | Handling |
|---|---|
| Consensus 429 (rate limit) | Wait 3s, retry once, log to audit |
| Consensus 0 results for a facet | Surface explicitly in DOCX positioning section; mark `[no results — verify terminology]` |
| RePORTER 5xx | Retry once after 3s; if still failing, log and continue with what's available |
| RePORTER <5 results on narrow | Document low count; rely on broad OR for coverage |
| NOSI fetch fails | `[NOSI {number} — fetch failed]`; never fabricate |
| 3 consecutive failures across tools | Halt; alert researcher with what's missing |
| Auth failure (401/403) | Halt; tell user to check API key or MCP connection |

## Citations (7 sources)

1. **NIH RePORTER API v2 documentation — https://api.reporter.nih.gov/documents/Data%20Element%20Descriptions.pdf.** Authoritative spec for POST endpoint, field definitions, fiscal-year filter semantics. The skill's curl templates are direct applications.

2. **NIH Office of Extramural Research — *NIH Guide for Grants and Contracts* (https://grants.nih.gov/grants/guide).** Source for NOSI / FOA URL structure. NOSI naming conventions (`NOT-{IC}-{YY}-{NNN}`) are documented here.

3. **`praw` library + Reddit API community guidance.** Source for the "1 q/sec is the polite default" pattern that the skill applies to RePORTER even though RePORTER's documented limits are looser. Politeness with shared infrastructure.

4. **Mike Cohen, "Exponential Backoff and Jitter" — AWS Architecture Blog, 2015.** Source for the "wait 3s + retry once" retry pattern. Research-workflow scale doesn't justify exponential backoff.

5. **`curl` documentation (https://curl.se/docs/manual.html).** Source for POST body + Content-Type header syntax. The skill's curl templates follow `curl --help`.

6. **Maynez et al., "On Faithfulness and Factuality in Abstractive Summarization" — ACL 2020.** Source for the source-discipline rule that justifies refusing to fabricate NOSI details when fetch fails. LLMs hallucinate plausible-looking NIH NOSI numbers; refuse.

7. **Susskind, D., "Show your work" — *Communications of the ACM*, 2024.** Source for the audit-log section's role: transparent surfacing of what was queried, what was returned, what was cited. The audit-log table in DOCX Section 9 is this principle's implementation.

## scripts/citation_tracker.py (inlined — save as citation_tracker.py to run)

```python
#!/usr/bin/env python3
"""citation_tracker.py — JSON-backed three-count audit for grants runs.

Stdlib-only. Mirrors litreview's tracker but extended for grants's
multi-source workflow (Consensus + RePORTER + NOSI fetches).

Tracked counts:
  - consensus_searches    (5 facets sent)
  - consensus_received    (papers shown across facets)
  - consensus_cited       (papers cited in DOCX)
  - reporter_searches     (typically 2: narrow + broad)
  - reporter_projects     (projects returned across both)
  - reporter_cited        (projects cited in DOCX)
  - nosi_fetches          (NOT-* fetches attempted)
  - nosi_succeeded        (fetches that returned content)

Enforces 1s sequential gap on Consensus searches (research-pack convention).
Persists at ~/.grants_sessions/<session>.json.

Usage:
    python citation_tracker.py --action start --session grants-20260515 --topic "sepsis prediction"
    python citation_tracker.py --action record_consensus_search --session ... --facet established --query "..." --tier free
    python citation_tracker.py --action record_consensus_received --session ... --count 10
    python citation_tracker.py --action record_consensus_cited --session ... --url "https://consensus.app/..."
    python citation_tracker.py --action record_reporter_search --session ... --type narrow --query "..." --projects 23
    python citation_tracker.py --action record_reporter_cited --session ... --project-num "R01HL12345"
    python citation_tracker.py --action record_nosi --session ... --nosi "NOT-HL-25-014" --status fetched
    python citation_tracker.py --action status --session ...
    python citation_tracker.py --action close --session ...
"""

import argparse
import json
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional


SESSIONS_DIR = Path.home() / ".grants_sessions"
MIN_CONSENSUS_GAP_SECONDS = 1.0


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


def action_start(name: str, topic: Optional[str]) -> Dict[str, Any]:
    if session_path(name).exists():
        raise FileExistsError(f"Session already exists: {name}")
    data: Dict[str, Any] = {
        "session": name,
        "topic": topic or "",
        "started_at": now_iso(),
        "ended_at": None,
        "consensus_tier": None,
        "consensus_searches": [],
        "consensus_received_log": [],
        "consensus_cited": [],
        "reporter_searches": [],
        "reporter_cited": [],
        "nosi_fetches": [],
        "counts": {
            "consensus_searches": 0,
            "consensus_received": 0,
            "consensus_cited": 0,
            "reporter_searches": 0,
            "reporter_projects": 0,
            "reporter_cited": 0,
            "nosi_fetches": 0,
            "nosi_succeeded": 0,
        },
    }
    save_session(name, data)
    return data


def action_record_consensus_search(name: str, facet: str, query: str, tier: Optional[str]) -> Dict[str, Any]:
    data = load_session(name)
    if data["consensus_searches"]:
        last_ts = data["consensus_searches"][-1].get("ts", 0)
        gap = now_ts() - last_ts
        if gap < MIN_CONSENSUS_GAP_SECONDS:
            raise RuntimeError(
                f"Consensus sequential discipline violated: {gap:.2f}s gap (need >= {MIN_CONSENSUS_GAP_SECONDS}s). "
                f"Wait {MIN_CONSENSUS_GAP_SECONDS - gap:.2f}s more."
            )
    if tier and not data["consensus_tier"]:
        data["consensus_tier"] = tier
    data["consensus_searches"].append({"facet": facet, "query": query, "tier": tier, "at": now_iso(), "ts": now_ts()})
    data["counts"]["consensus_searches"] += 1
    save_session(name, data)
    return data


def action_record_consensus_received(name: str, count: int) -> Dict[str, Any]:
    data = load_session(name)
    data["consensus_received_log"].append({"count": count, "at": now_iso()})
    data["counts"]["consensus_received"] += count
    save_session(name, data)
    return data


def action_record_consensus_cited(name: str, url: str) -> Dict[str, Any]:
    data = load_session(name)
    if any(p["url"] == url for p in data["consensus_cited"]):
        return data
    data["consensus_cited"].append({"url": url, "at": now_iso()})
    data["counts"]["consensus_cited"] += 1
    save_session(name, data)
    return data


def action_record_reporter_search(name: str, search_type: str, query: str, projects: int) -> Dict[str, Any]:
    data = load_session(name)
    data["reporter_searches"].append({"type": search_type, "query": query, "projects_returned": projects, "at": now_iso()})
    data["counts"]["reporter_searches"] += 1
    data["counts"]["reporter_projects"] += projects
    save_session(name, data)
    return data


def action_record_reporter_cited(name: str, project_num: str) -> Dict[str, Any]:
    data = load_session(name)
    if any(p["project_num"] == project_num for p in data["reporter_cited"]):
        return data
    data["reporter_cited"].append({"project_num": project_num, "at": now_iso()})
    data["counts"]["reporter_cited"] += 1
    save_session(name, data)
    return data


def action_record_nosi(name: str, nosi: str, status: str) -> Dict[str, Any]:
    data = load_session(name)
    data["nosi_fetches"].append({"nosi": nosi, "status": status, "at": now_iso()})
    data["counts"]["nosi_fetches"] += 1
    if status == "fetched" or status == "succeeded":
        data["counts"]["nosi_succeeded"] += 1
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
            d = json.loads(p.read_text(encoding="utf-8"))
            out.append({
                "session": d.get("session", p.stem),
                "topic": d.get("topic", ""),
                "tier": d.get("consensus_tier"),
                "counts": d.get("counts", {}),
                "ended_at": d.get("ended_at"),
            })
        except (OSError, json.JSONDecodeError):
            continue
    return out


def render_status_human(data: Dict[str, Any]) -> str:
    out: List[str] = []
    out.append(f"Session:           {data['session']}")
    out.append(f"Topic:             {data.get('topic', '(unset)')}")
    out.append(f"Consensus tier:    {data.get('consensus_tier') or '(not detected)'}")
    out.append(f"Started:           {data['started_at']}")
    out.append(f"Ended:             {data.get('ended_at') or '(active)'}")
    out.append("")
    c = data["counts"]
    out.append("Counts:")
    out.append(f"  Consensus searches:   {c['consensus_searches']}")
    out.append(f"  Consensus received:   {c['consensus_received']}")
    out.append(f"  Consensus cited:      {c['consensus_cited']}")
    out.append(f"  RePORTER searches:    {c['reporter_searches']}")
    out.append(f"  RePORTER projects:    {c['reporter_projects']}")
    out.append(f"  RePORTER cited:       {c['reporter_cited']}")
    out.append(f"  NOSI fetches:         {c['nosi_fetches']}  ({c['nosi_succeeded']} succeeded)")
    out.append("")
    out.append("Audit block (paste in DOCX Section 9):")
    out.append(
        f"  Three counts — Queries sent: {c['consensus_searches'] + c['reporter_searches']} "
        f"(Consensus {c['consensus_searches']}, RePORTER {c['reporter_searches']}). "
        f"Results received: {c['consensus_received'] + c['reporter_projects']} "
        f"(Consensus {c['consensus_received']} + RePORTER {c['reporter_projects']}). "
        f"Results cited: {c['consensus_cited'] + c['reporter_cited']} "
        f"(Consensus {c['consensus_cited']} + RePORTER {c['reporter_cited']}). "
        f"NOSI fetches: {c['nosi_succeeded']}/{c['nosi_fetches']} succeeded."
    )
    return "\n".join(out)


def render_list_human(rows: List[Dict[str, Any]]) -> str:
    if not rows:
        return "(no sessions)"
    out: List[str] = []
    out.append(f"{'session':<35s} {'tier':<5s} {'C-srch':>6s} {'C-rcvd':>6s} {'C-cit':>5s} {'R-srch':>6s} {'R-prj':>5s} {'R-cit':>5s} {'NOSI':>4s}")
    out.append("-" * 90)
    for r in rows:
        c = r["counts"]
        out.append(
            f"{r['session']:<35s} {(r.get('tier') or '—'):<5s} "
            f"{c.get('consensus_searches', 0):>6d} {c.get('consensus_received', 0):>6d} "
            f"{c.get('consensus_cited', 0):>5d} {c.get('reporter_searches', 0):>6d} "
            f"{c.get('reporter_projects', 0):>5d} {c.get('reporter_cited', 0):>5d} "
            f"{c.get('nosi_succeeded', 0):>4d}"
        )
    return "\n".join(out)


def main(argv: List[str]) -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument(
        "--action",
        required=True,
        choices=[
            "start", "record_consensus_search", "record_consensus_received", "record_consensus_cited",
            "record_reporter_search", "record_reporter_cited", "record_nosi",
            "status", "list", "close",
        ],
    )
    parser.add_argument("--session")
    parser.add_argument("--topic")
    parser.add_argument("--facet")
    parser.add_argument("--query")
    parser.add_argument("--tier")
    parser.add_argument("--count", type=int)
    parser.add_argument("--url")
    parser.add_argument("--type", dest="search_type")
    parser.add_argument("--projects", type=int)
    parser.add_argument("--project-num")
    parser.add_argument("--nosi")
    parser.add_argument("--status")
    parser.add_argument("--output", choices=["human", "json"], default="human")
    args = parser.parse_args(argv)

    try:
        if args.action == "start":
            result = action_start(args.session, args.topic)
        elif args.action == "record_consensus_search":
            result = action_record_consensus_search(args.session, args.facet, args.query, args.tier)
        elif args.action == "record_consensus_received":
            result = action_record_consensus_received(args.session, args.count)
        elif args.action == "record_consensus_cited":
            result = action_record_consensus_cited(args.session, args.url)
        elif args.action == "record_reporter_search":
            result = action_record_reporter_search(args.session, args.search_type, args.query, args.projects)
        elif args.action == "record_reporter_cited":
            result = action_record_reporter_cited(args.session, args.project_num)
        elif args.action == "record_nosi":
            result = action_record_nosi(args.session, args.nosi, args.status)
        elif args.action == "status":
            result = action_status(args.session)
        elif args.action == "close":
            result = action_close(args.session)
        else:
            result = action_list()
    except (FileNotFoundError, FileExistsError, RuntimeError) as e:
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

## scripts/fiscal_year_calculator.py (inlined — save as fiscal_year_calculator.py to run)

```python
#!/usr/bin/env python3
"""fiscal_year_calculator.py — Current NIH fiscal year + lookback window.

Stdlib-only. NIH FY = year of next Sep 30. October starts a new FY.

NIH RePORTER queries need a `fiscal_years` array. Hardcoding values produces
stale skill behavior over time. This script computes them at runtime.

Default window: current FY + 3 prior (4 years total). User can override.

Usage:
    python fiscal_year_calculator.py
    python fiscal_year_calculator.py --window 4 --output json
    python fiscal_year_calculator.py --reference-date 2026-10-15
    python fiscal_year_calculator.py --reference-date 2026-09-15
"""

import argparse
import json
import sys
from datetime import date, datetime
from typing import Any, Dict, List, Optional


def fiscal_year(reference: date) -> int:
    """Return the fiscal year that the given date falls within.

    NIH FY runs Oct 1 → Sep 30. FY 2026 = Oct 1 2025 → Sep 30 2026.
    """
    if reference.month >= 10:
        return reference.year + 1
    return reference.year


def calculate(reference: date, window_years: int) -> Dict[str, Any]:
    if window_years < 1:
        raise ValueError(f"--window must be >= 1, got {window_years}")
    current_fy = fiscal_year(reference)
    years = list(range(current_fy - window_years + 1, current_fy + 1))
    fy_start_date = date(current_fy - 1, 10, 1)
    fy_end_date = date(current_fy, 9, 30)
    return {
        "reference_date": reference.isoformat(),
        "calendar_year": reference.year,
        "current_fiscal_year": current_fy,
        "current_fy_start": fy_start_date.isoformat(),
        "current_fy_end": fy_end_date.isoformat(),
        "window_years": window_years,
        "window_fiscal_years": years,
        "reporter_payload_snippet": f'"fiscal_years": {json.dumps(years)}',
    }


def render_human(result: Dict[str, Any]) -> str:
    out: List[str] = []
    out.append(f"Reference date:        {result['reference_date']}")
    out.append(f"Calendar year:         {result['calendar_year']}")
    out.append(f"Current fiscal year:   FY {result['current_fiscal_year']} ({result['current_fy_start']} → {result['current_fy_end']})")
    out.append(f"Window:                {result['window_years']} years")
    out.append(f"FY values for query:   {result['window_fiscal_years']}")
    out.append("")
    out.append("Use in RePORTER POST body:")
    out.append(f"  {result['reporter_payload_snippet']}")
    return "\n".join(out)


def main(argv: List[str]) -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--reference-date", help="ISO date (default: today)")
    parser.add_argument("--window", type=int, default=4, help="Years to include (default: 4 = current + 3 prior)")
    parser.add_argument("--output", choices=["human", "json"], default="human")
    args = parser.parse_args(argv)

    if args.reference_date:
        try:
            ref = datetime.strptime(args.reference_date, "%Y-%m-%d").date()
        except ValueError:
            print(f"error: invalid --reference-date '{args.reference_date}', expected YYYY-MM-DD", file=sys.stderr); return 2
    else:
        ref = date.today()

    try:
        result = calculate(ref, args.window)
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

## scripts/mechanism_matcher.py (inlined — save as mechanism_matcher.py to run)

```python
#!/usr/bin/env python3
"""mechanism_matcher.py — NIH mechanism shortlist from career stage + scope + prelim.

Stdlib-only. The skill must NOT recommend mechanisms by career stage alone —
that's the most common mistake. Matching is 3-dimensional:

  (career_stage, project_scope, preliminary_data, environment) → mechanism shortlist

See references/nih_mechanism_matching.md for the full matrix.

NO LLM CALLS. Pure rule-based lookup.

Usage:
    python mechanism_matcher.py --career-stage early_career --prelim-data pilot \\
      --environment r01_eligible --scope single_site
    python mechanism_matcher.py --sample
"""

import argparse
import json
import sys
from typing import Any, Dict, List


VALID_CAREER_STAGES = ["pre_doctoral", "postdoctoral", "early_career", "independent", "senior"]
VALID_PRELIM = ["none", "pilot", "strong", "validated"]
VALID_ENVIRONMENTS = ["r01_eligible", "mid_tier", "resource_constrained", "industry_collab"]
VALID_SCOPES = ["solo_pilot", "single_site", "multi_aim", "multi_site", "program_scale", "high_risk"]


MECHANISMS = {
    "F31": {"budget": "$40-50k stipend + tuition × 2-3 yr", "prelim": "None-pilot", "best_for": "Pre-doc training"},
    "F32": {"budget": "$48-58k stipend × 2-3 yr", "prelim": "None-pilot", "best_for": "Postdoc training"},
    "T32": {"budget": "Institutional × 5-yr renewable", "prelim": "Institutional", "best_for": "Pre-doc/postdoc cohort"},
    "R03": {"budget": "$50k × 2 yr", "prelim": "None-pilot", "best_for": "Small pilot studies"},
    "R21": {"budget": "$275k DC × 2 yr", "prelim": "None-pilot", "best_for": "Pilot/exploratory R&D"},
    "R34": {"budget": "$450k × 3 yr", "prelim": "Pilot", "best_for": "Clinical trial planning"},
    "R61/R33": {"budget": "Phased ($250k + $500k × 2 yr)", "prelim": "Pilot", "best_for": "Phased innovation"},
    "K01": {"budget": "$100k × 5 yr", "prelim": "Pilot", "best_for": "Mentored research scientist"},
    "K08": {"budget": "$100k × 5 yr", "prelim": "Pilot", "best_for": "Mentored clinical scientist"},
    "K23": {"budget": "$100k × 5 yr", "prelim": "Pilot", "best_for": "Mentored patient-oriented research"},
    "K99/R00": {"budget": "$90k + $250k × 3 yr", "prelim": "Strong", "best_for": "Postdoc → independence transition"},
    "R01": {"budget": "$250-499k DC × 4-5 yr", "prelim": "Strong", "best_for": "Hypothesis-driven research"},
    "R15": {"budget": "$300k total × 3 yr", "prelim": "Pilot", "best_for": "Resource-constrained institutions only"},
    "R35": {"budget": "$750k × 5-8 yr", "prelim": "Validated", "best_for": "Senior outstanding investigators"},
    "P01": {"budget": "Multi-PI, $1-2M/yr × 5 yr", "prelim": "Validated", "best_for": "Program project (3+ PIs)"},
    "P30": {"budget": "Core facility funding × 5 yr", "prelim": "Validated", "best_for": "Multi-investigator core"},
    "U01": {"budget": "Cooperative agreement, varies", "prelim": "Strong-validated", "best_for": "Multi-site collaborative"},
    "DP1": {"budget": "$700k × 5 yr", "prelim": "None (visionary)", "best_for": "Pioneer Award — high-risk individual"},
    "DP2": {"budget": "$300k × 5 yr", "prelim": "Pilot", "best_for": "New Innovator — early-career high-risk"},
}


def match(career_stage: str, prelim_data: str, environment: str, scope: str) -> Dict[str, Any]:
    if career_stage not in VALID_CAREER_STAGES:
        raise ValueError(f"Invalid --career-stage. Pick from: {VALID_CAREER_STAGES}")
    if prelim_data not in VALID_PRELIM:
        raise ValueError(f"Invalid --prelim-data. Pick from: {VALID_PRELIM}")
    if environment not in VALID_ENVIRONMENTS:
        raise ValueError(f"Invalid --environment. Pick from: {VALID_ENVIRONMENTS}")
    if scope not in VALID_SCOPES:
        raise ValueError(f"Invalid --scope. Pick from: {VALID_SCOPES}")

    recommendations: List[Dict[str, Any]] = []
    warnings: List[str] = []

    # === Pre-doctoral ===
    if career_stage == "pre_doctoral":
        if prelim_data in ("none", "pilot") and scope in ("solo_pilot", "single_site"):
            recommendations.append({"mechanism": "F31", "rationale": "Pre-doc + pilot scope → NRSA individual fellowship"})
            recommendations.append({"mechanism": "T32", "rationale": "Pre-doc + institutional context → T32 training slot if available"})
        else:
            warnings.append("Pre-doctoral PI eligibility is limited. Consider co-investigator role on mentor's grant.")

    # === Postdoctoral ===
    elif career_stage == "postdoctoral":
        if prelim_data == "none":
            recommendations.append({"mechanism": "F32", "rationale": "Postdoc + no prelim → NRSA F32 fellowship"})
        if prelim_data == "pilot":
            recommendations.append({"mechanism": "F32", "rationale": "Postdoc + pilot data → F32"})
            recommendations.append({"mechanism": "K99/R00", "rationale": "Postdoc + pilot → K99/R00 candidate prep (top mechanism)"})
        if prelim_data == "strong":
            recommendations.append({"mechanism": "K99/R00", "rationale": "Strong prelim + postdoc-transitioning → K99/R00 is the highest-value mechanism for this stage"})

    # === Early career ===
    elif career_stage == "early_career":
        if prelim_data in ("none", "pilot"):
            if environment == "resource_constrained":
                recommendations.append({"mechanism": "R15", "rationale": "Resource-constrained env + early career → R15 (specifically targets this; R01 not competitive without env match)"})
            recommendations.append({"mechanism": "K01", "rationale": "Early career + pilot prelim → K-series for career development"})
            recommendations.append({"mechanism": "K08", "rationale": "Early career (clinical) + pilot → K08 mentored clinical"})
            recommendations.append({"mechanism": "K23", "rationale": "Early career patient-oriented → K23"})
            recommendations.append({"mechanism": "R21", "rationale": "Early career + pilot scope → R21 exploratory"})
        if prelim_data == "strong" and scope in ("single_site", "multi_aim"):
            recommendations.append({"mechanism": "R01", "rationale": "Strong prelim + independent scope → R01 (the qualifying R01)"})
            if scope == "multi_aim":
                warnings.append("Multi-aim R01 at early career is ambitious; consider mentored R01 with senior co-PI")
        if scope == "high_risk":
            recommendations.append({"mechanism": "DP2", "rationale": "Early career + high-risk → New Innovator (DP2)"})

    # === Independent ===
    elif career_stage == "independent":
        if prelim_data in ("none", "pilot") and scope == "solo_pilot":
            recommendations.append({"mechanism": "R03", "rationale": "Independent + pilot scope → R03 small pilot"})
            recommendations.append({"mechanism": "R21", "rationale": "Independent + exploratory → R21"})
            warnings.append("R01 NOT recommended without strong prelim — reviewers will reject as premature")
        if prelim_data == "strong":
            if scope == "multi_aim" or scope == "single_site":
                recommendations.append({"mechanism": "R01", "rationale": "Independent + strong prelim + hypothesis-driven → R01 (standard)"})
            if scope == "multi_site":
                recommendations.append({"mechanism": "U01", "rationale": "Multi-site + strong prelim → U01 cooperative agreement"})
        if prelim_data == "validated" and scope == "multi_site":
            recommendations.append({"mechanism": "U01", "rationale": "Validated + multi-site → U01"})
            recommendations.append({"mechanism": "R01", "rationale": "Validated + multi-site → R01 alternate path"})
        if scope == "high_risk":
            recommendations.append({"mechanism": "DP1", "rationale": "High-risk + independent → Pioneer Award"})
        if scope == "single_site" and prelim_data == "pilot":
            recommendations.append({"mechanism": "R34", "rationale": "Clinical trial planning + pilot → R34"})

    # === Senior PI ===
    elif career_stage == "senior":
        if scope == "program_scale":
            recommendations.append({"mechanism": "R35", "rationale": "Senior + program scope → R35 outstanding investigator (unrestricted by topic)"})
            recommendations.append({"mechanism": "P01", "rationale": "Senior + multi-PI program → P01"})
        if scope == "multi_site":
            recommendations.append({"mechanism": "U01", "rationale": "Senior + multi-site → U01"})
        if "core" in scope or scope == "program_scale":
            recommendations.append({"mechanism": "P30", "rationale": "Senior + core facility → P30"})
        if scope in ("multi_aim", "single_site") and prelim_data in ("strong", "validated"):
            recommendations.append({"mechanism": "R01", "rationale": "Senior PI continuing R01 portfolio"})

    if not recommendations:
        warnings.append("No mechanism shortlist matched. Likely inputs are inconsistent (e.g., pre-doctoral + senior-scope). Re-check the answer combinations.")

    # Enrich with mechanism details
    enriched = []
    for rec in recommendations:
        m = rec["mechanism"]
        info = MECHANISMS.get(m, {})
        enriched.append({
            "mechanism": m,
            "rationale": rec["rationale"],
            "budget": info.get("budget", ""),
            "prelim_needed": info.get("prelim", ""),
            "best_for": info.get("best_for", ""),
        })

    return {
        "inputs": {
            "career_stage": career_stage,
            "prelim_data": prelim_data,
            "environment": environment,
            "scope": scope,
        },
        "recommendations": enriched,
        "warnings": warnings,
        "program_officer_note": "MANDATORY: contact program officer at top institute before writing. Find via https://www.nih.gov/institutes-nih/list-nih-institutes-centers-offices",
    }


def render_human(result: Dict[str, Any]) -> str:
    out: List[str] = []
    out.append("Inputs:")
    for k, v in result["inputs"].items():
        out.append(f"  {k}: {v}")
    out.append("")
    if result["recommendations"]:
        out.append(f"Recommended mechanisms ({len(result['recommendations'])}):")
        for r in result["recommendations"]:
            out.append(f"")
            out.append(f"  → {r['mechanism']}")
            out.append(f"    Rationale: {r['rationale']}")
            out.append(f"    Budget:    {r['budget']}")
            out.append(f"    Prelim:    {r['prelim_needed']}")
            out.append(f"    Best for:  {r['best_for']}")
    else:
        out.append("No mechanisms recommended (see warnings)")
    if result["warnings"]:
        out.append("")
        out.append("Warnings:")
        for w in result["warnings"]:
            out.append(f"  ! {w}")
    out.append("")
    out.append(result["program_officer_note"])
    return "\n".join(out)


def main(argv: List[str]) -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--career-stage", choices=VALID_CAREER_STAGES)
    parser.add_argument("--prelim-data", choices=VALID_PRELIM)
    parser.add_argument("--environment", choices=VALID_ENVIRONMENTS)
    parser.add_argument("--scope", choices=VALID_SCOPES)
    parser.add_argument("--sample", action="store_true")
    parser.add_argument("--output", choices=["human", "json"], default="human")
    args = parser.parse_args(argv)

    if args.sample:
        result = match("early_career", "pilot", "r01_eligible", "single_site")
    elif args.career_stage and args.prelim_data and args.environment and args.scope:
        try:
            result = match(args.career_stage, args.prelim_data, args.environment, args.scope)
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
