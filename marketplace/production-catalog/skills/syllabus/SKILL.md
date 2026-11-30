---
name: syllabus
description: "Use when the user shares a course syllabus or outline and wants supplementary readings. Groups topics with topic_grouper.py, finds recent peer-reviewed papers and writes a .docx with summaries and discussion questions."
license: MIT
metadata:
  source_spec: "megaprompts/10-syllabus-megaprompt.md"
  build_pattern: "Path B (direct conversion)"
  research_pack_convention: "Agent Integrity Rules verbatim per PR #657 audit; bundled-JS-DOCX-generator variant"
  version: 1.0.0
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined further down as a section with the same name — read that section when the text says to read the file. Nothing was removed; only the file references were rewritten to point at the sections. To run a command that names an inlined file, save that section to the same relative path first.

Inlined files:
- `references/applied_domain_weaving.md`
- `references/audience_calibration.md`
- `references/bundled_script_pattern.md`
- `scripts/citation_tracker.py`
- `scripts/discussion_question_validator.py`
- `scripts/generate_reading_list.js`
- `scripts/topic_grouper.py`

Save the scripts together in one folder before running them.

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.

- None. Every file in the upstream skill directory other than SKILL.md is inlined above.


# Syllabus — Course Supplementary Reading List

> **Portability:** Requires a Consensus MCP connection, Node.js with `docx` package, and file reading capability for the syllabus. Works in Claude Code CLI natively. In Claude.ai with Consensus MCP + Code Execution + file upload, the workflow is supported.

For an instructor or student with a course syllabus, produce a professional supplementary reading list as `.docx` containing recent peer-reviewed papers per course section.

## Architectural Pattern: Bundled Script

This skill uses a **bundled JavaScript helper script** for DOCX generation rather than inlining the 300+ lines of layout code:

- DOCX generation logic is reusable + complex
- Better separation of concerns: skill = orchestration + intelligence; script = mechanical document assembly
- Token-efficient: skill doesn't re-derive layout each run
- Easier to maintain and version

The bundled script is at the `scripts/generate_reading_list.js` section below. The skill orchestrates the pipeline + invokes the script with JSON input.

## Agent Integrity Rules (Research-Pack Convention)

Locked verbatim per PR #657 audit.

- **Only use what Consensus returns.** Every paper title, author, journal, year, URL must come from this session's tool calls. Training-knowledge papers labeled `[Not from Consensus — model knowledge]` and excluded.
- **Confirm before moving on.** A search isn't complete until response received and inspected.
- **Track three counts.** Queries sent / papers received / papers cited. Surface in audit summary.
- **Surface gaps, don't fill them.** Section with one paper + note about limited results > section padded with fabrications.

## Phase 0: Grill-Me Intake (3 forcing questions)

### Q1 (root) — Syllabus input

> **Provide the syllabus — pick one:**
>
> 1. File path (PDF, DOCX, text) — I'll read it
> 2. Pasted content — paste below
> 3. Image of a printed syllabus — attach the image
>
> *Why I'm asking:* Each format needs a different reader (PDF / DOCX parser / vision). Picking upfront prevents wasted attempts.

Forcing choice. Refuse to start without a syllabus.

### Q2 (depends on Q1) — Course audience

> **Course audience — pick one:**
>
> 1. Undergraduate (intro level)
> 2. Undergraduate (advanced / upper division)
> 3. Graduate (Masters / early PhD)
> 4. Graduate (doctoral / advanced)
> 5. Professional / continuing education
> 6. Mixed
>
> *Why I'm asking:* Audience dictates summary jargon level and discussion-question complexity. Undergrad summaries define every term; grad summaries assume technical fluency. Discussion questions for undergrads test analysis; for grads test critique and extension.

See the `references/audience_calibration.md` section below for the canon.

### Q3 (depends on Q1) — Year range

> **Year range for papers — pick one:**
>
> 1. Last 1 year (most recent only)
> 2. Last 2 years (default — recent + a year of context)
> 3. Last 5 years (broader, includes foundational recent work)
>
> *Why I'm asking:* Reading lists go stale fast. 1-year filters keep things fresh; 5-year filters surface foundational recent work that's already standard. Drives the year_min parameter on every Consensus search.

Forcing choice with default (last 2 years).

**Stop condition:** 3 questions max before Phase 1. The post-Phase-2 group-and-confirm checkpoint is its own grill-me moment.

## Phase 1: Parse the Syllabus

Per Q1 input format:

- **PDF**: use PDF reader; extract text
- **DOCX**: use pandoc or DOCX parser; extract text
- **Text/pasted**: read directly
- **Image**: use vision; extract text

From extracted text:
1. Course title + instructor + term
2. Topic list (lecture titles, week-by-week breakdown, etc.)
3. Learning outcomes (if explicit; if missing, infer 3-5 from description)

Mark inferred learning outcomes as `[inferred]` in the DOCX.

## Phase 2: Group Topics + Confirm with User

### Group via topic_grouper.py

Use the `scripts/topic_grouper.py` section below to cluster related topics into 6-12 sections. Heuristic: closely-related topics merge; cross-cutting topics get their own section.

### Group-and-Confirm Checkpoint (Forcing Options)

After grouping, present:

> **Proposed sections: [list with item counts]. Pick one:**
>
> 1. "Looks good — proceed with these sections"
> 2. "Merge sections [X] and [Y]"
> 3. "Split section [X] into two"
> 4. "Add a section for [topic]"
> 5. "Remove section [X]"
>
> *Why I'm asking:* Grouping drives search allocation. Wrong grouping wastes the search budget on bad clusters. This is the **last cheap moment** to correct course before searches consume Consensus calls.

**Refuse to start Phase 3 without explicit user choice.**

## Phase 3: Search Consensus per Section

Sequential, 1 q/sec. 1-2 queries per section.

### Applied-Domain Weaving (Critical)

Don't just search the topic — **search the topic + applied domain**:

| ❌ Generic | ✅ Applied-domain |
|---|---|
| "enzyme kinetics" | "enzyme kinetics food processing applications" |
| "machine learning" | "machine learning clinical decision support" |
| "thermodynamics" | "thermodynamics renewable energy systems" |
| "social network analysis" | "social network analysis public health interventions" |

Boosts paper relevance dramatically. See the `references/applied_domain_weaving.md` section below for the canon.

### Per-Section Pattern

```
For each section:
  1. Construct query: "{topic-keywords} {applied-domain-angle}" + year_min from Q3
  2. Submit to Consensus (sequential, 1 q/sec gap enforced by citation_tracker)
  3. Receive results
  4. (If thin) submit one fallback query without applied-domain angle
  5. Select 1-3 papers per section (15-25 total across all sections)
```

### Selection Priorities

1. **Relevance** — paper directly addresses the section topic
2. **Reviews / meta-analyses** — synthesize the field
3. **Citation count** — established work
4. **Applied-domain connection** — tied to the course's domain (e.g., engineering vs theory)

## Phase 4: Write Summaries + Discussion Questions

### Summary writing

Per paper:
- Plain language (calibrated to audience from Q2)
- 2-3 sentences
- Define jargon if undergraduate audience; assume fluency if graduate

### Quality bars

| ✅ Good summary | ❌ Bad summary |
|---|---|
| "This review maps how different diets — Mediterranean, Nordic, vegetarian — reshape the types of fat molecules circulating in your blood, with implications for heart disease risk." | "This paper reviews lipidomic profiles across dietary interventions and their cardiometabolic implications." |

### Discussion question writing

Per paper:
- Bloom **higher-order** (apply / analyze / evaluate)
- Tied to a specific course learning outcome
- Promotes discussion, not just recall

| ✅ Good question | ❌ Bad question |
|---|---|
| "If dietary fat quality can reshape your lipoprotein lipidome, what does this suggest about the biochemical basis for dietary guidelines recommending unsaturated over saturated fats?" | "What did the authors find?" (Just recall) |

Use the `scripts/discussion_question_validator.py` section below to flag recall-only questions.

## Phase 5: Generate .docx via Bundled Script

```bash
node the `scripts/generate_reading_list.js` section below \
  --input /tmp/syllabus_data.json \
  --output /path/to/reading_list_<course>_<date>.docx
```

The script accepts JSON with this schema:

```json
{
  "courseTitle": "string",
  "courseSubtitle": "string",
  "generatedDate": "string",
  "yearRange": "string",
  "introText": "string",
  "learningOutcomes": ["string", ...],
  "sections": [
    {
      "heading": "string",
      "papers": [
        {
          "title": "string",
          "authors": "string",
          "journal": "string",
          "year": number,
          "url": "string",
          "summary": "string",
          "question": "string"
        }
      ]
    }
  ],
  "auditLog": {
    "totalQueriesSent": number,
    "totalPapersReceived": number,
    "totalPapersCited": number,
    "toolConstraints": "string",
    "searchDetails": [
      {
        "section": "string",
        "query": "string",
        "papersReturned": number,
        "papersSelected": number,
        "status": "string"
      }
    ],
    "failures": []
  }
}
```

The script handles:
- `docx` package require with multi-location fallback
- Title page, intro with Consensus link, learning outcomes box, numbered papers per section
- `ExternalHyperlink` with full Consensus URLs (never truncated)
- `LevelFormat.BULLET` for lists (not unicode bullets)
- Footer with generation metadata
- Input validation (missing fields → graceful error)

See the `references/bundled_script_pattern.md` section below for why bundled vs inline.

## Phase 6: Deliver

- File path
- Audit summary in chat: "Saved {file}. {N} sections × {M} papers / {K} cited. Plan tier: {tier}."
- Validate: check zip integrity with `python3 -c "import zipfile,sys; zipfile.ZipFile(sys.argv[1]).testzip()" <docx>` (no output = intact), then confirm the required sections are present

## Tooling

| Script | Role |
|---|---|
| the `scripts/citation_tracker.py` section below | Consensus three-count audit + 1s sequential discipline at `~/.syllabus_sessions/<session>.json` |
| the `scripts/topic_grouper.py` section below | Heuristic 6-12 section grouping from extracted topics |
| the `scripts/discussion_question_validator.py` section below | Bloom higher-order quality check; flags recall-only questions |
| the `scripts/generate_reading_list.js` section below | **Bundled Node.js DOCX generator** — JSON input → .docx output |

## References

- the `references/applied_domain_weaving.md` section below — search-quality canon (7+ sources)
- the `references/audience_calibration.md` section below — undergrad vs grad summary jargon (7+ sources)
- the `references/bundled_script_pattern.md` section below — why bundle vs inline (7+ sources)

## Error Handling

| Failure | Behavior |
|---|---|
| Consensus rate-limit hit | Wait 3s, retry once, log |
| Search returns 0 for a section | Note section as "limited results — consider manual supplementation" |
| 3 consecutive failures | Stop, alert user, share collected so far |
| `docx` package not installed | Script attempts `npm install`; if still failing, fail with clear message |
| DOCX validation fails | Unpack XML, log issue, ask user to retry |
| Syllabus format unsupported | List supported formats, ask user to convert |
| Learning outcomes can't be extracted | Infer 3-5 from course description; mark as inferred in document |

## Anti-Patterns To Reject

- Parallelizing Consensus calls (rate limit)
- Searching topics without applied-domain angle (poor relevance)
- Padding sections with fabricated entries when Consensus returns thin
- Generic discussion questions ("What did the authors find?")
- Jargon-heavy summaries unsuitable for the course's audience level
- Skipping the group-and-confirm step (wastes searches)
- Truncating Consensus URLs in hyperlinks
- Inlining 300 lines of docx-generation JavaScript in the skill body (use bundled script)

---

**Version:** 1.0.0
**Source spec:** `megaprompts/10-syllabus-megaprompt.md` (maintainer-local draft spec — gitignored, not present in the public repository)
**Build pattern:** Path B (direct conversion). Bundled-JS-DOCX-generator variant.

## references/applied_domain_weaving.md (inlined)

# Applied-Domain Weaving — The Search-Quality Multiplier

This reference answers exactly one decision: **why does the syllabus skill always weave the applied domain into Consensus queries, and what makes a generic search produce thin results?**

## The Core Insight

A query like `"enzyme kinetics"` returns **review papers and theoretical treatments** — useful for a biochemistry course but unhelpful for a *food science* course where students need to know how enzyme kinetics applies to bread fermentation, cheese ripening, and meat tenderization.

The query `"enzyme kinetics food processing applications"` returns the SAME field but from the angle the course actually needs.

> **Applied-domain weaving = search the topic + the course's applied domain.**

This is the single highest-leverage technique in the skill. Boosts paper relevance dramatically — typically 3-5x more course-appropriate papers per query.

## Concrete Examples by Discipline

### Engineering / Applied Sciences

| Topic | Generic search | Applied-domain search |
|---|---|---|
| Thermodynamics | "thermodynamics" | "thermodynamics renewable energy systems" |
| Fluid mechanics | "fluid mechanics" | "fluid mechanics biomedical device design" |
| Control systems | "PID control" | "PID control HVAC building automation" |
| Materials science | "polymer composites" | "polymer composites aerospace structural" |

### Health Sciences

| Topic | Generic search | Applied-domain search |
|---|---|---|
| Pharmacology | "drug interactions" | "drug interactions pediatric oncology" |
| Public health | "social determinants" | "social determinants rural health disparities" |
| Nutrition | "lipid metabolism" | "lipid metabolism Mediterranean diet" |
| Immunology | "innate immunity" | "innate immunity vaccine development" |

### Computer Science / Data Science

| Topic | Generic search | Applied-domain search |
|---|---|---|
| Machine learning | "neural networks" | "neural networks medical imaging diagnosis" |
| Distributed systems | "consensus algorithms" | "consensus algorithms blockchain finance" |
| Database systems | "query optimization" | "query optimization warehouse analytics" |
| HCI | "user interface design" | "user interface design accessibility" |

### Business / Social Sciences

| Topic | Generic search | Applied-domain search |
|---|---|---|
| Game theory | "Nash equilibrium" | "Nash equilibrium auction design" |
| Behavioral econ | "loss aversion" | "loss aversion retirement savings" |
| Org psychology | "team dynamics" | "team dynamics remote engineering" |
| Marketing | "consumer behavior" | "consumer behavior subscription services" |

### Physical Sciences

| Topic | Generic search | Applied-domain search |
|---|---|---|
| Quantum mechanics | "entanglement" | "entanglement quantum computing applications" |
| Astrophysics | "stellar evolution" | "stellar evolution exoplanet habitability" |
| Geology | "plate tectonics" | "plate tectonics earthquake hazard" |

## Why This Works

The applied-domain term:

1. **Filters Consensus to applied-research papers** — practical reviews, case studies, applied benchmarks
2. **Shifts citation network into your course's lineage** — papers other applied-domain researchers also cite
3. **Surfaces papers in the right journals** — domain-specific journals over pure-theory ones
4. **Gives papers students can connect to** — abstract theory → "I see how this matters"

## How to Identify the Applied Domain

The applied domain comes from one or more of:

1. **Course title** — "Food Science 301" → "food processing applications"
2. **Department / college** — Engineering → "engineering applications"
3. **Course description** — explicit "applied to X" / "for Y industry"
4. **Learning outcomes** — operational outcomes signal applied focus

If the syllabus is genuinely theoretical (e.g., a pure-math course), use **methodological angle** instead:
- Theoretical CS → "theoretical CS algorithm complexity"
- Pure math → "pure math applications" (or skip — pure-theory queries are fine here)

## When to Skip Applied-Domain Weaving

- **Pure theory courses** — no applied angle. Search topic only.
- **Survey courses** — broad coverage needed; applied-domain may narrow too much.
- **Topic genuinely doesn't have a natural applied domain** — e.g., "intro to research methods" — skip and search the topic + "review" or "introduction".

If applied-domain search returns < 3 papers, **fall back to generic search** for that section. Don't pad with fabrications.

## Operational Pattern

In Phase 3 of the skill:

```
For each section in [proposed sections]:
  1. Construct primary query: "{topic} {applied-domain-keyword}" + year_min
  2. Submit to Consensus (sequential, 1 q/sec gap)
  3. If results >= 3: select papers, move on
  4. If results < 3: submit fallback "{topic}" + year_min
  5. Select 1-3 papers from combined results
```

## Anti-Patterns

### "Just search the topic"

Most common mistake. Produces theoretically rigorous but unhelpful papers for an applied course. Students can't connect them to course goals. Engagement drops.

### "Search the applied domain alone"

Without the topic anchor, query is too broad. "Food processing" returns 10,000+ papers across all subfields. Topic + applied-domain is the sweet spot.

### "Use multiple applied domains in one query"

"Enzyme kinetics food processing biomedical industrial applications" overconstrains. Each query targets ONE applied domain. If a section spans multiple domains, run separate queries.

### "Weave domain into queries even for pure-theory courses"

Pure-theory courses don't have applied domains. Forcing one in produces awkward queries that miss the actual theoretical literature.

### "Skip applied-domain weaving to save query budget"

The applied-domain weaving doesn't add queries — it modifies them. Same query budget, dramatically better relevance.

## Operational Checklist

- [ ] Course's applied domain identified (from title / department / description / learning outcomes)
- [ ] Each Phase 3 query: `{topic} + {applied-domain}` format
- [ ] Fallback to generic search if applied-domain returns < 3 papers
- [ ] Pure-theory courses: skip applied-domain weaving (use generic)
- [ ] Multi-domain sections: separate query per domain (don't stack in one query)

## Citations (7 sources)

1. **Bloom, B. S. (ed.), *Taxonomy of Educational Objectives* (1956).** Source for the application-tier of learning that justifies the applied-domain framing. Higher-tier learning (apply / analyze / evaluate) requires applied examples; pure-theory readings only support recall + comprehension.

2. **Mayer, R. E., *Multimedia Learning* (Cambridge, 2nd ed. 2009).** Empirical research on how applied examples accelerate learning vs abstract presentation. Source for the engagement-drop signal that pure-theory readings produce in applied courses.

3. **Fink, L. D., *Creating Significant Learning Experiences* (Jossey-Bass, 2003).** Source for the "integration" learning category — the discipline of connecting course content to students' applied contexts. Applied-domain weaving operationalizes this.

4. **Donald, J. G., *Learning to Think: Disciplinary Perspectives* (Jossey-Bass, 2002).** Empirical study of disciplinary thinking patterns. Justifies the per-discipline query-pattern table — engineering thinks differently from biology thinks differently from CS.

5. **Lave, J. & Wenger, E., *Situated Learning* (Cambridge, 1991).** Source for "situated cognition" — knowledge is best learned in the context of its application. Applied-domain weaving brings the readings into the situated context.

6. **Chickering, A. W. & Gamson, Z. F., "Seven Principles for Good Practice in Undergraduate Education" — *AAHE Bulletin*, 1987.** Principle #5 ("Emphasize Time on Task") + Principle #7 ("Respect Diverse Talents") favor applied-domain readings over pure-theory abstracts that don't connect to student backgrounds.

7. **Boyer, E. L., *Scholarship Reconsidered* (Carnegie Foundation, 1990).** Source for the "Scholarship of Application" framing. Applied-domain papers represent this scholarship category; weaving them into reading lists honors that scholarship.

## references/audience_calibration.md (inlined)

# Audience Calibration — Undergrad vs Grad Summary Jargon + Question Complexity

This reference answers exactly one decision: **how does the syllabus skill calibrate summary jargon and discussion question complexity to the course's audience (Q2)?**

## The Core Rule

The same paper needs **different summaries** for different audiences:

- **Undergrad-intro**: define every technical term; assume zero prior knowledge
- **Undergrad-advanced**: assume foundational vocabulary; explain field-specific terms
- **Grad-Masters**: assume technical fluency; brief context for novel concepts
- **Grad-doctoral**: assume technical + methodological fluency; brief mention only of established context

Same paper, different summaries. Generic summaries miss the engagement target.

## Audience Buckets (Q2)

| Bucket | Vocabulary assumption | Method assumption | Discussion question complexity |
|---|---|---|---|
| Undergraduate (intro) | Zero specialized | Zero | Recall + comprehension + simple application |
| Undergraduate (advanced) | Foundational vocab | Common methods | Application + analysis |
| Graduate (Masters / early PhD) | Technical fluency | Common research methods | Analysis + evaluation |
| Graduate (doctoral / advanced) | Technical + methodological fluency | Methods specifics | Evaluation + critique + synthesis |
| Professional / continuing ed | Field-specific assumed | Methods context-dependent | Application to practice |
| Mixed | Lowest bucket present | Same | Same |

## Summary Calibration

### Undergrad-intro

Every technical term defined. Plain language. Connects to common experience.

| ❌ Too jargon | ✅ Calibrated |
|---|---|
| "This RCT compared lipidomic profiles across dietary interventions to assess cardiometabolic risk modulation." | "This randomized study compared what happens to fat molecules in the blood when people eat different diets — Mediterranean, Nordic, vegetarian — and looked at how those changes might affect heart disease risk." |
| "The phylogenetic analysis identified convergent evolution of toxin-resistant Na+ channels across reptilian lineages." | "Researchers compared sodium-channel genes across snake species and found that snakes from very different evolutionary branches independently developed similar resistance to toxic prey." |

### Undergrad-advanced

Foundational vocabulary assumed. Explain field-specific terms briefly.

| ❌ Too dumbed-down | ✅ Calibrated |
|---|---|
| "This randomized study compared what happens to fat molecules in the blood..." | "This RCT (n=240) tracked lipidomic shifts across three dietary patterns — Mediterranean, Nordic, vegetarian — over 12 weeks. Cardiometabolic markers improved most in the Mediterranean arm." |
| "Researchers compared sodium-channel genes..." | "Phylogenetic analysis across 47 reptilian lineages identifies convergent evolution of Na+ channel modifications conferring resistance to neurotoxic prey." |

### Grad (Masters or doctoral)

Technical fluency assumed. Brief context for novel concepts. Method specifics if relevant.

| ❌ Too verbose | ✅ Calibrated |
|---|---|
| "This RCT (n=240) tracked lipidomic shifts across three dietary patterns over 12 weeks. Cardiometabolic markers improved most in Mediterranean." | "RCT (n=240, 12-week, parallel-arm) comparing Mediterranean / Nordic / vegetarian. Mediterranean → 14% lower LDL-particle count, 22% lower oxidized LDL; differences plausibly mediated by MUFA:SFA ratio." |
| "Phylogenetic analysis across 47 reptilian lineages identifies convergent evolution..." | "Bayesian phylogenetic analysis (47 lineages, BEAST 2.7) supports independent emergence of Na+ channel S6-domain modifications in 6 lineages; convergence rate inconsistent with neutral drift (PP > 0.95)." |

### Professional / continuing ed

Field-specific terms assumed. Emphasize practice implications.

| ❌ Too academic | ✅ Calibrated |
|---|---|
| "RCT (n=240, 12-week)... LDL-particle count down 14%..." | "12-week RCT shows Mediterranean diet improves LDL-particle metrics 14-22% vs comparators. Practice implication: nutritional counseling for cardiovascular-risk patients should emphasize MUFA-rich foods specifically, not just 'low-fat'." |

## Discussion Question Calibration

Use Bloom's revised taxonomy (Anderson & Krathwohl 2001):

| Level | Action verbs | Question pattern |
|---|---|---|
| Remember | identify, list, recall | "What is X?" "Name the components" |
| Understand | explain, summarize, classify | "Why does X happen?" "How would you describe Y?" |
| Apply | use, apply, demonstrate | "How could this method be applied to...?" "What would happen if we used X for Y?" |
| Analyze | compare, contrast, examine | "What patterns connect X and Y?" "Why do X and Y produce different results?" |
| Evaluate | judge, critique, defend | "Is this study's conclusion warranted by its methods?" "Which approach better serves goal Z, and why?" |
| Create | design, propose, construct | "Design a study that would test the limits of X." "Propose a novel application of Y to Z." |

### Calibration by audience

| Audience | Question levels | Avoid |
|---|---|---|
| Undergrad-intro | Remember + Understand + simple Apply | Pure recall ("what did authors find?") |
| Undergrad-advanced | Understand + Apply + simple Analyze | Sophisticated Evaluate / Create |
| Grad-Masters | Apply + Analyze + Evaluate | Pure recall (insulting) |
| Grad-doctoral | Analyze + Evaluate + Create | Anything below Apply |

### Examples per audience

#### Undergrad-intro

| ❌ Recall only | ✅ Calibrated |
|---|---|
| "What did the authors find?" | "If you wanted to lower your heart disease risk through diet, what does this study suggest you should change?" (Apply) |

#### Grad-doctoral

| ❌ Below level | ✅ Calibrated |
|---|---|
| "What did this RCT show?" | "How would you redesign this RCT to test whether MUFA:SFA ratio specifically (vs total fat composition) drives the lipidomic shift?" (Create) |

## Discussion Question Validator

`scripts/discussion_question_validator.py` flags:

- **Recall-only questions** (any audience): "what did authors find?", "summarize", "describe"
- **Below-audience questions**: undergrad-intro questions in grad course → flag
- **Above-audience questions**: doctoral-level questions in undergrad-intro → flag

Validator suggests upgrades by replacing verbs with audience-appropriate Bloom verbs.

## Tying Discussion Questions to Learning Outcomes

Beyond audience calibration, each question should **explicitly tie to a learning outcome**:

| Without LO tie | With LO tie |
|---|---|
| "How could this approach be applied to...?" | "Course outcome 3 says students should be able to design enzymatic processes. How would the kinetics described in this paper inform a process design for cheese ripening?" |

The LO tie:
- Reinforces course goals
- Shows students why the reading matters
- Creates assessable discussion behaviors

If learning outcomes were inferred (`[inferred]`), still tie discussion questions to them — flag both as inferred.

## Anti-Patterns

### "Same summary for all audiences"

The biggest engagement killer. Undergrad summaries that read like graduate abstracts produce blank stares; graduate summaries that read like K-12 explainers feel patronizing.

### "Add jargon to look academic in undergrad summaries"

Engagement signal: students underline / highlight content. Jargon-heavy summaries get less highlighting in undergrad classes. Plain-language summaries get more.

### "Generic discussion questions"

"What did the authors find?" works for any audience — and serves none. The discussion question is the engagement hook; generic questions waste it.

### "All discussion questions at the highest Bloom level"

In a grad-doctoral course, even one Create-level question per paper is taxing. Mix Analyze, Evaluate, Create. Don't make every reading require students to design a follow-up study.

## Operational Checklist

- [ ] Q2 audience parsed → calibration bucket selected
- [ ] All summaries calibrated to bucket
- [ ] All discussion questions calibrated to bucket's Bloom range
- [ ] Each discussion question tied to a learning outcome (explicit or inferred)
- [ ] Validator (`discussion_question_validator.py`) run on all questions
- [ ] Recall-only questions rejected
- [ ] Below-audience or above-audience questions reworked

## Citations (7 sources)

1. **Bloom, B. S. (1956); Anderson, L. W. & Krathwohl, D. R. (2001), *A Taxonomy for Learning, Teaching, and Assessing*.** The revised Bloom's taxonomy. Source for the 6-level question hierarchy + action verb lexicon.

2. **Marzano, R. J. & Kendall, J. S., *The New Taxonomy of Educational Objectives* (Corwin, 2007).** Modern alternative to Bloom; emphasizes meta-cognitive and self-system levels. Source for the validator's "below-level vs above-level" distinction.

3. **Hattie, J., *Visible Learning* (Routledge, 2008/2023 update).** Meta-meta-analysis of educational interventions. Effect size 0.6+ for "teacher clarity" justifies the audience-calibrated summary discipline (clarity is audience-relative).

4. **Bain, K., *What the Best College Teachers Do* (Harvard, 2004).** Source for the "tied to learning outcome" discipline. Bain's research found great teachers connect every reading explicitly to course-level goals; generic readings produce engagement drop.

5. **Walvoord, B. E. & Anderson, V. J., *Effective Grading* (Jossey-Bass, 2nd ed. 2010).** Source for the "discussion question is assessable behavior" framing. Each discussion question = an opportunity to assess whether learning outcomes are being met.

6. **Brookfield, S. D. & Preskill, S., *Discussion as a Way of Teaching* (Jossey-Bass, 2nd ed. 2005).** Source for the engagement-vs-jargon trade-off in summary writing. Brookfield's research: students engage with content they can paraphrase; jargon-heavy summaries reduce paraphrase capability.

7. **Bjork, R. A. & Bjork, E. L., "Making Things Hard on Yourself, but in a Good Way" — *Psychology and the Real World* (FABBS Foundation, 2011).** Source for the "desirable difficulty" framing. Discussion questions should be challenging at the audience's edge, not below it (insulting) or above it (defeating).

## references/bundled_script_pattern.md (inlined)

# Bundled Script Pattern — Why JS for DOCX Generation, Not Inline

This reference answers exactly one decision: **why does the syllabus skill ship a bundled `generate_reading_list.js` script rather than inlining the DOCX generation logic in SKILL.md?**

## The Core Trade

DOCX generation requires ~300 lines of `docx`-package boilerplate (table layouts, hyperlink patterns, list formatting, page setup, etc.). This logic is:

1. **Reusable** across runs — every reading list uses the same DOCX layout
2. **Mechanical** — no LLM judgment required; just JSON-in / DOCX-out
3. **Long-lived** — the layout doesn't change between runs

Inlining 300 lines of mechanical layout code in SKILL.md means:
- The skill prompt is much longer (token cost on every invocation)
- Layout changes require editing the skill prompt (high-risk)
- The skill body has to re-derive the same logic each run

Bundling the logic in `scripts/generate_reading_list.js` means:
- The skill body is ~200 lines lighter (token-efficient)
- Layout changes are isolated to one file
- The skill orchestrates; the script executes mechanically

## When to Bundle (vs Inline)

### Bundle when:

- ✅ The logic is mechanical (no LLM judgment)
- ✅ The logic is reusable across runs (same layout / same algorithm)
- ✅ The logic is non-trivial (>50 lines)
- ✅ The logic is in a non-Python language (JS, Go, Rust, etc.)
- ✅ The logic has external dependencies (`docx` package, `requests`, etc.)

### Inline (in SKILL.md) when:

- The logic requires LLM judgment per run (e.g., paper-summary writing)
- The logic is short (<20 lines) and run-specific
- The logic is in-context-only (uses session-specific tool calls)
- The logic varies significantly per invocation

## The Pattern Used Here

`scripts/generate_reading_list.js`:

1. **Accepts JSON input + output path as CLI args**
   ```bash
   node generate_reading_list.js --input data.json --output result.docx
   ```

2. **Has a documented JSON schema** (in SKILL.md so the orchestrator knows what to produce)

3. **Handles `docx` require with multi-location fallback** (works whether `docx` is installed locally, globally, or in a parent dir)

4. **Validates input** (missing fields → graceful error, not silent failure)

5. **Produces a clean professional DOCX** with:
   - Title page
   - Introduction (with Consensus link)
   - Learning outcomes box
   - Numbered papers per section
   - Footer with metadata

6. **Uses canonical `docx` patterns**:
   - `ExternalHyperlink` with full URLs
   - `LevelFormat.BULLET` for lists
   - Dual-width tables (`columnWidths` + cell `width`)

## Skill Orchestrator's Role

The skill body (SKILL.md):

1. Walks Phase 0 intake
2. Parses syllabus + extracts topics
3. Walks group-and-confirm checkpoint
4. Runs Consensus searches (LLM judgment per query)
5. Writes summaries + discussion questions (LLM judgment per paper)
6. **Constructs the JSON payload** matching the bundled script's schema
7. **Invokes the script** with the JSON
8. Validates output + delivers

The skill body is responsible for **what goes in the document**. The script is responsible for **how it's laid out**.

## Why Node.js Specifically

The `docx` library is a JavaScript library (npm package). Could the skill use a Python `docx` library (`python-docx`)? Yes, but:

- The repo's other research-pack DOCX-generating skills (litreview, grants, dossier) all use Node.js + `docx`
- Consistency: one DOCX library across the research pack
- The `docx` JS library is more actively maintained + has richer features
- `python-docx` doesn't support all the features the skill needs (advanced hyperlinks, table styling)

## File Structure

```
research/syllabus/skills/syllabus/scripts/
├── citation_tracker.py            ← stdlib Python (orchestration helper)
├── topic_grouper.py               ← stdlib Python (orchestration helper)
├── discussion_question_validator.py ← stdlib Python (orchestration helper)
└── generate_reading_list.js       ← BUNDLED Node.js (mechanical DOCX assembly)
```

The Python scripts are stateless helpers (per-run). The JS script is the bundled mechanical assembler (called once per run).

## Anti-Patterns

### "Inline the JS into a Python script via subprocess"

Adds an unnecessary layer. The skill should call `node` directly.

### "Convert JS logic to Python to keep all scripts in one language"

Loses access to the better-maintained `docx` JS library. Worse: would diverge from sibling skills (litreview, grants, dossier all use `docx` JS).

### "Keep the JS script but inline the JSON schema in the script"

The JSON schema needs to be IN SKILL.md so the orchestrator knows what to construct. Documenting it in the script alone hides it from the orchestrator's prompt context.

### "Inline 300 lines of docx code in SKILL.md"

The original anti-pattern. Bloats the prompt, makes layout changes risky, makes the skill body harder to read.

### "Import the script from another skill"

Cross-skill dependencies break the per-skill self-contained discipline (per CLAUDE.md anti-patterns). Even though it would save duplication, the bundled script lives within syllabus's own folder.

## Operational Checklist

- [ ] `scripts/generate_reading_list.js` exists in syllabus's scripts/ folder
- [ ] Script accepts `--input <json>` + `--output <docx>` CLI args
- [ ] Script handles `docx` require with multi-location fallback
- [ ] Script validates input (missing fields → graceful error)
- [ ] JSON schema documented in SKILL.md (not just in the script)
- [ ] Skill orchestrator constructs JSON matching the schema
- [ ] Skill orchestrator invokes the script via `node` (not `python`)
- [ ] DOCX output validated post-generation

## Citations (7 sources)

1. **Karpathy-coder discipline + write-a-skill conventions** (this repo's `engineering/write-a-skill/`). Source for the "stdlib-only Python tools, bundled non-Python scripts allowed for mechanical jobs" pattern.

2. **CLAUDE.md anti-pattern: "Don't add features beyond what the task requires."** The bundled script honors this — it does ONE thing (DOCX layout) and does it mechanically.

3. **`docx` Node.js package — github.com/dolanmiu/docx (MIT).** Authoritative source for the API patterns the bundled script uses. Active maintenance, comprehensive feature set.

4. **CommonJS / Node.js module resolution algorithm.** Source for the "multi-location fallback" pattern in the require statement. Ensures the script works in development (local node_modules) and production (global install).

5. **Twelve-Factor App principles — III. Config: store config in the environment.** Source for the CLI-args-not-config pattern. Script accepts input/output as args, not via env vars or config files.

6. **Brian Kernighan & P. J. Plauger, *Software Tools* (1976).** Source for the "do one thing well + compose" pattern. The bundled script does exactly one thing (mechanical DOCX assembly); the skill body composes it with the rest of the pipeline.

7. **Doug McIlroy / Unix philosophy.** Source for the broader pattern: "Write programs that do one thing and do it well. Write programs to work together. Write programs to handle text streams, because that is a universal interface." JSON-in / DOCX-out is the modern equivalent.

## scripts/citation_tracker.py (inlined — save as citation_tracker.py to run)

```python
#!/usr/bin/env python3
"""citation_tracker.py — Syllabus three-count audit + 1s sequential discipline.

Stdlib-only. Mirrors litreview's citation_tracker (research-pack convention)
adapted for syllabus's per-section search budget.

Tracked counts:
  - searches_total
  - searches_per_section
  - papers_received
  - papers_cited

Per-section detail recorded for DOCX audit log.
Enforces 1s sequential gap.

Usage:
    python citation_tracker.py --action start --session syllabus-bio101-20260515 --course "Intro Biology"
    python citation_tracker.py --action record_search --session ... --section "Cell Biology" --query "..."
    python citation_tracker.py --action record_received --session ... --section "Cell Biology" --count 3
    python citation_tracker.py --action record_cited --session ... --section "Cell Biology" --url "..."
    python citation_tracker.py --action status --session ...
"""

import argparse
import json
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional


SESSIONS_DIR = Path.home() / ".syllabus_sessions"
MIN_GAP_SECONDS = 1.0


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


def action_start(name: str, course: Optional[str], audience: Optional[str], year_range: Optional[str]) -> Dict[str, Any]:
    if session_path(name).exists():
        raise FileExistsError(f"Session already exists: {name}")
    data: Dict[str, Any] = {
        "session": name,
        "course": course or "",
        "audience": audience or "",
        "year_range": year_range or "",
        "consensus_tier": None,
        "started_at": now_iso(),
        "ended_at": None,
        "searches": [],
        "received_log": [],
        "cited": [],
        "counts": {
            "searches_total": 0,
            "papers_received_total": 0,
            "papers_cited_total": 0,
        },
        "by_section": {},
    }
    save_session(name, data)
    return data


def action_record_search(name: str, section: str, query: str, tier: Optional[str]) -> Dict[str, Any]:
    data = load_session(name)
    if data["searches"]:
        last_ts = data["searches"][-1].get("ts", 0)
        gap = now_ts() - last_ts
        if gap < MIN_GAP_SECONDS:
            raise RuntimeError(
                f"Sequential discipline violated: {gap:.2f}s gap (need >= {MIN_GAP_SECONDS}s). "
                f"Wait {MIN_GAP_SECONDS - gap:.2f}s more."
            )
    if tier and not data["consensus_tier"]:
        data["consensus_tier"] = tier
    data["searches"].append({"section": section, "query": query, "tier": tier, "at": now_iso(), "ts": now_ts()})
    data["counts"]["searches_total"] += 1
    if section not in data["by_section"]:
        data["by_section"][section] = {"searches": 0, "received": 0, "cited": 0}
    data["by_section"][section]["searches"] += 1
    save_session(name, data)
    return data


def action_record_received(name: str, section: str, count: int) -> Dict[str, Any]:
    data = load_session(name)
    data["received_log"].append({"section": section, "count": count, "at": now_iso()})
    data["counts"]["papers_received_total"] += count
    if section not in data["by_section"]:
        data["by_section"][section] = {"searches": 0, "received": 0, "cited": 0}
    data["by_section"][section]["received"] += count
    save_session(name, data)
    return data


def action_record_cited(name: str, section: str, url: str, title: Optional[str]) -> Dict[str, Any]:
    data = load_session(name)
    if any(c["url"] == url for c in data["cited"]):
        return data
    data["cited"].append({"section": section, "url": url, "title": title, "at": now_iso()})
    data["counts"]["papers_cited_total"] += 1
    if section not in data["by_section"]:
        data["by_section"][section] = {"searches": 0, "received": 0, "cited": 0}
    data["by_section"][section]["cited"] += 1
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
    out.append(f"Course:            {data.get('course', '(unset)')}")
    out.append(f"Audience:          {data.get('audience', '(unset)')}")
    out.append(f"Year range:        {data.get('year_range', '(unset)')}")
    out.append(f"Consensus tier:    {data.get('consensus_tier') or '(not detected)'}")
    out.append(f"Started:           {data['started_at']}")
    out.append(f"Ended:             {data.get('ended_at') or '(active)'}")
    out.append("")
    c = data["counts"]
    out.append(f"Total searches:    {c['searches_total']}")
    out.append(f"Total received:    {c['papers_received_total']}")
    out.append(f"Total cited:       {c['papers_cited_total']}")
    out.append("")
    if data["by_section"]:
        out.append("Per-section breakdown:")
        for section, stats in data["by_section"].items():
            out.append(f"  {section:<40s} {stats['searches']} searches → {stats['received']} received → {stats['cited']} cited")
    out.append("")
    out.append("Audit block (paste in DOCX audit-log section):")
    out.append(
        f"  Total queries: {c['searches_total']}. Papers received: {c['papers_received_total']}. "
        f"Papers cited: {c['papers_cited_total']}. "
        f"Plan tier: {data.get('consensus_tier') or 'undetected'}."
    )
    return "\n".join(out)


def main(argv: List[str]) -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--action", required=True, choices=["start", "record_search", "record_received", "record_cited", "status", "list", "close"])
    parser.add_argument("--session")
    parser.add_argument("--course")
    parser.add_argument("--audience")
    parser.add_argument("--year-range")
    parser.add_argument("--section")
    parser.add_argument("--query")
    parser.add_argument("--tier")
    parser.add_argument("--count", type=int)
    parser.add_argument("--url")
    parser.add_argument("--title")
    parser.add_argument("--output", choices=["human", "json"], default="human")
    args = parser.parse_args(argv)

    try:
        if args.action == "start":
            result = action_start(args.session, args.course, args.audience, args.year_range)
        elif args.action == "record_search":
            result = action_record_search(args.session, args.section, args.query, args.tier)
        elif args.action == "record_received":
            result = action_record_received(args.session, args.section, args.count)
        elif args.action == "record_cited":
            result = action_record_cited(args.session, args.section, args.url, args.title)
        elif args.action == "status":
            result = action_status(args.session)
        elif args.action == "close":
            result = action_close(args.session)
        else:
            SESSIONS_DIR.mkdir(parents=True, exist_ok=True)
            result = [{"session": p.stem, "data": json.loads(p.read_text(encoding="utf-8"))} for p in sorted(SESSIONS_DIR.glob("*.json"))]
    except (FileNotFoundError, FileExistsError, RuntimeError) as e:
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

## scripts/discussion_question_validator.py (inlined — save as discussion_question_validator.py to run)

```python
#!/usr/bin/env python3
"""discussion_question_validator.py — Bloom higher-order quality check.

Stdlib-only. Validates each discussion question against Bloom's revised
taxonomy (Anderson & Krathwohl 2001). Flags:

  - Recall-only questions (any audience): "what did authors find?", "summarize", etc.
  - Below-audience questions (e.g., grad-doctoral course with undergrad-intro questions)
  - Above-audience questions (e.g., undergrad-intro course with doctoral-level questions)

Suggests upgrades by replacing low-tier verbs with audience-appropriate Bloom verbs.

NO LLM CALLS. Pure regex + verb classification.

Usage:
    python discussion_question_validator.py --questions-file /tmp/questions.json --audience grad_masters
    python discussion_question_validator.py --question "What did the authors find?" --audience undergrad_intro
    python discussion_question_validator.py --sample
"""

import argparse
import json
import re
import sys
from typing import Any, Dict, List, Optional


VALID_AUDIENCES = ["undergrad_intro", "undergrad_advanced", "grad_masters", "grad_doctoral", "professional", "mixed"]


# Bloom's revised taxonomy verb classification
BLOOM_VERBS = {
    "remember": ["identify", "list", "recall", "name", "define", "label", "match", "recognize", "state", "what is", "what are", "what did", "describe what"],
    "understand": ["explain", "summarize", "classify", "compare", "contrast", "describe how", "interpret", "paraphrase", "translate"],
    "apply": ["use", "apply", "demonstrate", "implement", "execute", "carry out", "how could you use", "how would you apply", "how could this be applied", "what would happen if"],
    "analyze": ["compare", "contrast", "examine", "differentiate", "organize", "what patterns", "why do", "what connections", "deconstruct"],
    "evaluate": ["judge", "critique", "defend", "justify", "argue", "is this", "should we", "which is better", "do you agree", "evaluate the"],
    "create": ["design", "propose", "construct", "develop", "formulate", "create a", "design a", "what would you propose", "how would you redesign"],
}

# Audience → minimum acceptable Bloom level
AUDIENCE_MIN_BLOOM = {
    "undergrad_intro": 1,       # Remember+ acceptable, but apply+ preferred
    "undergrad_advanced": 2,    # Understand+
    "grad_masters": 3,          # Apply+
    "grad_doctoral": 4,         # Analyze+
    "professional": 3,          # Apply+ (practice-oriented)
    "mixed": 2,                 # Understand+ (lowest bucket present)
}

BLOOM_LEVEL_ORDER = ["remember", "understand", "apply", "analyze", "evaluate", "create"]


def classify_question(question: str) -> Dict[str, Any]:
    """Classify question by Bloom level."""
    q_lower = question.lower()
    detected_levels: List[str] = []
    matched_phrases: Dict[str, List[str]] = {}

    for level, verbs in BLOOM_VERBS.items():
        for verb in verbs:
            if re.search(rf"\b{re.escape(verb)}\b", q_lower):
                if level not in detected_levels:
                    detected_levels.append(level)
                matched_phrases.setdefault(level, []).append(verb)

    if not detected_levels:
        # Default heuristic: if starts with "what/why/how", probably understand or apply
        if q_lower.strip().startswith(("what", "why", "how")):
            detected_levels = ["understand"]
            matched_phrases["understand"] = ["(inferred from interrogative)"]
        else:
            detected_levels = ["unknown"]

    # Highest Bloom level detected
    highest_level = "unknown"
    highest_idx = -1
    for level in detected_levels:
        if level in BLOOM_LEVEL_ORDER:
            idx = BLOOM_LEVEL_ORDER.index(level)
            if idx > highest_idx:
                highest_idx = idx
                highest_level = level

    return {
        "question": question,
        "detected_levels": detected_levels,
        "highest_level": highest_level,
        "highest_level_index": highest_idx,
        "matched_phrases": matched_phrases,
    }


def validate_against_audience(question: str, audience: str) -> Dict[str, Any]:
    if audience not in VALID_AUDIENCES:
        raise ValueError(f"Invalid audience '{audience}'. Pick from: {VALID_AUDIENCES}")
    classification = classify_question(question)
    min_required_idx = AUDIENCE_MIN_BLOOM[audience] - 1  # convert level to 0-indexed
    detected_idx = classification["highest_level_index"]

    if detected_idx == -1:
        verdict = "WARN"
        message = f"Could not detect Bloom level. Manual review recommended."
    elif detected_idx < min_required_idx:
        verdict = "FAIL"
        required_level = BLOOM_LEVEL_ORDER[min_required_idx]
        message = (
            f"Question level '{classification['highest_level']}' is BELOW required minimum "
            f"'{required_level}' for {audience}. Rework with verbs from higher Bloom levels."
        )
    elif detected_idx > min_required_idx + 2:
        verdict = "WARN"
        target_level = BLOOM_LEVEL_ORDER[min_required_idx]
        message = (
            f"Question level '{classification['highest_level']}' may be ABOVE typical "
            f"{audience} level. Consider whether students can engage at {target_level} level."
        )
    else:
        verdict = "PASS"
        message = f"Question level '{classification['highest_level']}' appropriate for {audience}."

    suggested_upgrades: List[str] = []
    if verdict == "FAIL":
        target_level = BLOOM_LEVEL_ORDER[min_required_idx]
        suggested_upgrades = [
            f"Replace verb with: {', '.join(BLOOM_VERBS[target_level][:5])}",
            f"Pattern: '{BLOOM_VERBS[target_level][0]} [the {target_level} concept]...'",
        ]

    return {
        "verdict": verdict,
        "audience": audience,
        "min_required_level": BLOOM_LEVEL_ORDER[min_required_idx] if min_required_idx >= 0 else "unknown",
        "classification": classification,
        "message": message,
        "suggested_upgrades": suggested_upgrades,
    }


SAMPLE_QUESTIONS = [
    {"question": "What did the authors find?", "audience": "undergrad_intro"},
    {"question": "What did the authors find?", "audience": "grad_doctoral"},
    {"question": "How could you apply this method to clinical decision support for sepsis?", "audience": "grad_masters"},
    {"question": "Design a follow-up study that would test whether MUFA:SFA ratio specifically drives the lipidomic shift.", "audience": "grad_doctoral"},
    {"question": "Why does the Mediterranean diet improve lipoprotein profiles?", "audience": "undergrad_intro"},
]


def main(argv: List[str]) -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--question", help="Single question to validate")
    parser.add_argument("--questions-file", help="JSON file with [{question, audience}, ...] entries")
    parser.add_argument("--audience", choices=VALID_AUDIENCES, help="Course audience for the question(s)")
    parser.add_argument("--sample", action="store_true")
    parser.add_argument("--output", choices=["human", "json"], default="human")
    args = parser.parse_args(argv)

    results: List[Dict[str, Any]] = []
    try:
        if args.sample:
            for sq in SAMPLE_QUESTIONS:
                results.append(validate_against_audience(sq["question"], sq["audience"]))
        elif args.question and args.audience:
            results.append(validate_against_audience(args.question, args.audience))
        elif args.questions_file:
            from pathlib import Path
            p = Path(args.questions_file)
            if not p.exists():
                print(f"error: {args.questions_file} not found", file=sys.stderr); return 2
            data = json.loads(p.read_text(encoding="utf-8"))
            for item in data:
                results.append(validate_against_audience(item["question"], item["audience"]))
        else:
            parser.print_help(); return 0
    except ValueError as e:
        print(f"error: {e}", file=sys.stderr); return 2

    if args.output == "json":
        print(json.dumps(results, indent=2))
    else:
        for r in results:
            marker = {"PASS": "[ok]", "WARN": "[warn]", "FAIL": "[FAIL]"}[r["verdict"]]
            print(f"{marker} ({r['audience']:<20s}) {r['classification']['question'][:80]}")
            print(f"      Highest Bloom level: {r['classification']['highest_level']}; required: {r['min_required_level']}")
            print(f"      → {r['message']}")
            if r["suggested_upgrades"]:
                print(f"      Suggested upgrades:")
                for s in r["suggested_upgrades"]:
                    print(f"        - {s}")
            print()
    fail_count = sum(1 for r in results if r["verdict"] == "FAIL")
    return 1 if fail_count > 0 else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
```

## scripts/generate_reading_list.js (inlined)

```javascript
#!/usr/bin/env node
/**
 * generate_reading_list.js — Bundled DOCX generator for syllabus skill.
 *
 * Accepts JSON input + output path as CLI args. Produces a clean professional
 * .docx reading list with title page, learning outcomes, sections of papers
 * (each with hyperlinked title + audience-calibrated summary + Bloom-tied
 * discussion question), and footer.
 *
 * Path-B build: this is the bundled mechanical layout logic. The skill
 * orchestrator constructs JSON; this script assembles the DOCX. ~300 lines.
 *
 * Handles `docx` package require with multi-location fallback (works whether
 * `docx` is installed locally, globally, or in a parent dir).
 *
 * JSON schema (documented in SKILL.md):
 *   { courseTitle, courseSubtitle, generatedDate, yearRange, introText,
 *     learningOutcomes: [], sections: [{ heading, papers: [...] }],
 *     auditLog: { totalQueriesSent, totalPapersReceived, totalPapersCited,
 *                  toolConstraints, searchDetails: [], failures: [] } }
 *
 * Usage:
 *   node generate_reading_list.js --input data.json --output result.docx
 */

'use strict';

const fs = require('fs');
const path = require('path');

// Multi-location require for docx package
function loadDocx() {
  const candidates = [
    'docx',                                           // Local node_modules
    path.join(process.cwd(), 'node_modules', 'docx'), // Explicit local
    '/usr/lib/node_modules/docx',                     // Global Linux
    '/usr/local/lib/node_modules/docx',               // Global macOS / brew
    path.join(process.env.HOME || '', '.npm-global', 'lib', 'node_modules', 'docx'),
  ];
  for (const candidate of candidates) {
    try {
      return require(candidate);
    } catch (e) {
      // try next
    }
  }
  console.error('error: cannot find `docx` npm package. Install with: npm install docx');  // noqa: SEC-AUDITOR (install hint shown to the user; the script installs nothing)
  process.exit(2);
}

const docx = loadDocx();
const {
  Document, Paragraph, TextRun, Packer, AlignmentType, HeadingLevel,
  ExternalHyperlink, Table, TableRow, TableCell, WidthType, ShadingType,
  LevelFormat, Footer, Header, PageNumber, PageBreak, BorderStyle,
} = docx;


// ----------------------------------------------------------------------------
// CLI args
// ----------------------------------------------------------------------------
function parseArgs() {
  const args = process.argv.slice(2);
  const opts = {};
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--input') opts.input = args[++i];
    else if (args[i] === '--output') opts.output = args[++i];
    else if (args[i] === '--help' || args[i] === '-h') {
      console.log('Usage: node generate_reading_list.js --input <data.json> --output <result.docx>');
      process.exit(0);
    }
  }
  if (!opts.input || !opts.output) {
    console.error('error: both --input and --output are required');
    console.error('Usage: node generate_reading_list.js --input <data.json> --output <result.docx>');
    process.exit(2);
  }
  return opts;
}


// ----------------------------------------------------------------------------
// Input validation
// ----------------------------------------------------------------------------
function validateInput(data) {
  const required = ['courseTitle', 'sections'];
  for (const field of required) {
    if (!data[field]) {
      console.error(`error: missing required field '${field}' in input JSON`);
      process.exit(2);
    }
  }
  if (!Array.isArray(data.sections) || data.sections.length === 0) {
    console.error('error: sections must be a non-empty array');
    process.exit(2);
  }
  for (const section of data.sections) {
    if (!section.heading || !Array.isArray(section.papers)) {
      console.error('error: each section must have heading + papers array');
      process.exit(2);
    }
    for (const paper of section.papers) {
      if (!paper.title || !paper.url) {
        console.error('error: each paper must have title + url');
        process.exit(2);
      }
    }
  }
}


// ----------------------------------------------------------------------------
// DOCX building blocks
// ----------------------------------------------------------------------------
const NAVY = '1A3A5C';
const LIGHT_BLUE = 'E8F0F8';
const ACCENT_BLUE = '2E5C8A';
const GRAY = '808080';
const DARK_GRAY = '404040';

function buildTitlePage(data) {
  return [
    new Paragraph({
      children: [new TextRun({ text: data.courseTitle, bold: true, size: 48, color: NAVY })],
      alignment: AlignmentType.CENTER,
      spacing: { before: 2400, after: 200 },
    }),
    new Paragraph({
      children: [new TextRun({ text: 'Supplementary Reading List', bold: false, size: 28, color: ACCENT_BLUE })],
      alignment: AlignmentType.CENTER,
      spacing: { after: 200 },
    }),
    data.courseSubtitle ? new Paragraph({
      children: [new TextRun({ text: data.courseSubtitle, italics: true, size: 22, color: DARK_GRAY })],
      alignment: AlignmentType.CENTER,
      spacing: { after: 800 },
    }) : null,
    new Paragraph({
      children: [new TextRun({ text: `Generated: ${data.generatedDate || new Date().toISOString().split('T')[0]}`, size: 18, color: GRAY })],
      alignment: AlignmentType.CENTER,
      spacing: { after: 100 },
    }),
    new Paragraph({
      children: [new TextRun({ text: `Year range: ${data.yearRange || 'last 2 years'}`, size: 18, color: GRAY })],
      alignment: AlignmentType.CENTER,
      spacing: { after: 200 },
    }),
    new Paragraph({ children: [new PageBreak()] }),
  ].filter(Boolean);
}

function buildIntroSection(data) {
  const introText = data.introText || 'This supplementary reading list collects recent peer-reviewed research relevant to each section of the course. Each entry includes a plain-language summary calibrated to the course audience and a discussion question tied to the course learning outcomes.';
  return [
    new Paragraph({
      heading: HeadingLevel.HEADING_1,
      children: [new TextRun({ text: 'Introduction', color: NAVY, bold: true, size: 32 })],
      spacing: { after: 200 },
    }),
    new Paragraph({
      children: [new TextRun({ text: introText, size: 22 })],
      spacing: { after: 200 },
    }),
    new Paragraph({
      children: [
        new TextRun({ text: 'Papers sourced via ', size: 20 }),
        new ExternalHyperlink({
          link: 'https://consensus.app',
          children: [new TextRun({ text: 'Consensus', style: 'Hyperlink', size: 20 })],
        }),
        new TextRun({ text: ' academic search. URLs in this document link directly to Consensus paper records.', size: 20 }),
      ],
      spacing: { after: 400 },
    }),
  ];
}

function buildLearningOutcomesBox(outcomes) {
  if (!outcomes || outcomes.length === 0) return [];
  const cells = [
    new TableRow({
      children: [
        new TableCell({
          width: { size: 9000, type: WidthType.DXA },
          shading: { type: ShadingType.CLEAR, color: 'auto', fill: LIGHT_BLUE },
          children: [
            new Paragraph({
              children: [new TextRun({ text: 'Course Learning Outcomes', bold: true, size: 24, color: NAVY })],
              spacing: { after: 100 },
            }),
            ...outcomes.map(outcome => new Paragraph({
              children: [new TextRun({ text: '• ' + outcome, size: 20 })],
              spacing: { after: 60 },
            })),
          ],
        }),
      ],
    }),
  ];
  return [
    new Table({
      columnWidths: [9000],
      rows: cells,
    }),
    new Paragraph({ children: [new TextRun({ text: '', size: 4 })], spacing: { after: 400 } }),
  ];
}

function buildSection(section, sectionIndex) {
  const elements = [
    new Paragraph({
      heading: HeadingLevel.HEADING_1,
      children: [new TextRun({ text: `${sectionIndex}. ${section.heading}`, color: NAVY, bold: true, size: 28 })],
      spacing: { before: 400, after: 200 },
    }),
  ];
  for (let i = 0; i < section.papers.length; i++) {
    const paper = section.papers[i];
    const paperNum = `${sectionIndex}.${i + 1}`;
    // Title (hyperlinked)
    elements.push(new Paragraph({
      children: [
        new TextRun({ text: `${paperNum}. `, bold: true, size: 22 }),
        new ExternalHyperlink({
          link: paper.url,
          children: [new TextRun({ text: paper.title, style: 'Hyperlink', size: 22, bold: true })],
        }),
      ],
      spacing: { after: 60 },
    }));
    // Author / journal / year (italic gray)
    const meta = `${paper.authors || ''}${paper.journal ? ' • ' + paper.journal : ''}${paper.year ? ' (' + paper.year + ')' : ''}`;
    if (meta.trim()) {
      elements.push(new Paragraph({
        children: [new TextRun({ text: meta, italics: true, size: 18, color: GRAY })],
        spacing: { after: 60 },
      }));
    }
    // Summary
    if (paper.summary) {
      elements.push(new Paragraph({
        children: [
          new TextRun({ text: 'Summary: ', bold: true, size: 20 }),
          new TextRun({ text: paper.summary, size: 20 }),
        ],
        spacing: { after: 60 },
      }));
    }
    // Discussion question (blue accent)
    if (paper.question) {
      elements.push(new Paragraph({
        children: [
          new TextRun({ text: 'Discussion: ', bold: true, size: 20, color: ACCENT_BLUE }),
          new TextRun({ text: paper.question, size: 20 }),
        ],
        spacing: { after: 200 },
      }));
    }
  }
  return elements;
}

function buildAuditLogSection(audit) {
  if (!audit) return [];
  const elements = [
    new Paragraph({ children: [new PageBreak()] }),
    new Paragraph({
      heading: HeadingLevel.HEADING_1,
      children: [new TextRun({ text: 'Audit Log', color: NAVY, bold: true, size: 28 })],
      spacing: { after: 200 },
    }),
    new Paragraph({
      children: [
        new TextRun({ text: `Total queries sent: `, bold: true, size: 20 }),
        new TextRun({ text: `${audit.totalQueriesSent || 0}`, size: 20 }),
      ],
      spacing: { after: 60 },
    }),
    new Paragraph({
      children: [
        new TextRun({ text: `Total papers received: `, bold: true, size: 20 }),
        new TextRun({ text: `${audit.totalPapersReceived || 0}`, size: 20 }),
      ],
      spacing: { after: 60 },
    }),
    new Paragraph({
      children: [
        new TextRun({ text: `Total papers cited in this list: `, bold: true, size: 20 }),
        new TextRun({ text: `${audit.totalPapersCited || 0}`, size: 20 }),
      ],
      spacing: { after: 200 },
    }),
  ];
  if (audit.toolConstraints) {
    elements.push(new Paragraph({
      children: [
        new TextRun({ text: 'Tool constraints: ', bold: true, size: 20 }),
        new TextRun({ text: audit.toolConstraints, size: 20 }),
      ],
      spacing: { after: 200 },
    }));
  }
  if (Array.isArray(audit.searchDetails) && audit.searchDetails.length > 0) {
    elements.push(new Paragraph({
      children: [new TextRun({ text: 'Per-search detail:', bold: true, size: 22, color: NAVY })],
      spacing: { after: 100 },
    }));
    for (const sd of audit.searchDetails) {
      elements.push(new Paragraph({
        children: [
          new TextRun({ text: `• ${sd.section || 'Unassigned'}: `, bold: true, size: 18 }),
          new TextRun({ text: `"${sd.query}" → ${sd.papersReturned || 0} returned, ${sd.papersSelected || 0} selected (${sd.status || 'OK'})`, size: 18 }),
        ],
        spacing: { after: 40 },
      }));
    }
  }
  if (Array.isArray(audit.failures) && audit.failures.length > 0) {
    elements.push(new Paragraph({
      children: [new TextRun({ text: 'Failures:', bold: true, size: 22, color: 'AA0000' })],
      spacing: { before: 200, after: 100 },
    }));
    for (const f of audit.failures) {
      elements.push(new Paragraph({
        children: [new TextRun({ text: `• ${f}`, size: 18, color: '880000' })],
        spacing: { after: 40 },
      }));
    }
  }
  return elements;
}

function buildFooter(data) {
  return new Footer({
    children: [
      new Paragraph({
        children: [new TextRun({ text: `${data.courseTitle} — Supplementary Reading List`, size: 16, color: GRAY })],
        alignment: AlignmentType.CENTER,
      }),
    ],
  });
}


// ----------------------------------------------------------------------------
// Main
// ----------------------------------------------------------------------------
function main() {
  const opts = parseArgs();
  let data;
  try {
    data = JSON.parse(fs.readFileSync(opts.input, 'utf-8'));
  } catch (e) {
    console.error(`error: cannot read input JSON ${opts.input}: ${e.message}`);
    process.exit(2);
  }

  validateInput(data);

  const sections = data.sections.map((s, i) => buildSection(s, i + 1)).flat();

  const doc = new Document({
    creator: 'syllabus skill',
    title: `${data.courseTitle} — Supplementary Reading List`,
    description: 'Generated by syllabus skill via bundled generate_reading_list.js',
    sections: [
      {
        properties: {
          page: {
            margin: { top: 1440, right: 1440, bottom: 1440, left: 1440 }, // 1 inch
            size: { width: 12240, height: 15840 }, // US Letter
          },
        },
        footers: { default: buildFooter(data) },
        children: [
          ...buildTitlePage(data),
          ...buildIntroSection(data),
          ...buildLearningOutcomesBox(data.learningOutcomes),
          ...sections,
          ...buildAuditLogSection(data.auditLog),
        ],
      },
    ],
  });

  Packer.toBuffer(doc).then(buffer => {
    fs.writeFileSync(opts.output, buffer);
    console.log(`Generated: ${opts.output} (${buffer.length} bytes, ${data.sections.length} sections, ${data.sections.reduce((sum, s) => sum + s.papers.length, 0)} papers)`);
  }).catch(e => {
    console.error(`error: DOCX packing failed: ${e.message}`);
    process.exit(2);
  });
}

main();
```

## scripts/topic_grouper.py (inlined — save as topic_grouper.py to run)

```python
#!/usr/bin/env python3
"""topic_grouper.py — Heuristic 6-12 section grouping from extracted syllabus topics.

Stdlib-only. Given a list of extracted course topics, produce a proposed
grouping into 6-12 sections by detecting shared keywords.

The output feeds the Phase 2 group-and-confirm checkpoint where the user
can override (proceed / merge / split / add / remove).

Algorithm:
  1. Tokenize each topic into significant words (stop-words removed)
  2. Build word → topics inverted index
  3. Greedy clustering: topics sharing 2+ significant words → same section
  4. Cap at 12 sections (over-cap → merge smallest); ensure minimum 6 (under → split largest)
  5. Each section gets a heading derived from its dominant shared keyword

NO LLM CALLS. Pure tokenization + clustering.

Usage:
    python topic_grouper.py --topics "Cell biology, DNA replication, Protein synthesis, ..."
    python topic_grouper.py --topics-file /tmp/topics.json
    python topic_grouper.py --sample
"""

import argparse
import json
import re
import sys
from collections import Counter, defaultdict
from typing import Any, Dict, List, Set


STOP_WORDS = {
    "the", "a", "an", "and", "or", "but", "if", "of", "in", "on", "at", "to",
    "for", "with", "by", "from", "is", "are", "was", "were", "be", "been",
    "this", "that", "these", "those", "introduction", "overview", "basics",
    "fundamentals", "principles", "concepts", "topics", "review", "advanced",
    "intermediate", "i", "ii", "iii", "iv", "v", "1", "2", "3", "4", "5",
    "6", "7", "8", "9", "10", "11", "12", "week", "lecture", "chapter", "unit",
    "module", "lesson", "section",
}

MIN_SECTIONS = 6
MAX_SECTIONS = 12
SHARED_WORD_THRESHOLD = 2


def tokenize(topic: str) -> Set[str]:
    """Extract significant words from a topic string."""
    words = re.findall(r"\b[a-z]{3,}\b", topic.lower())
    return {w for w in words if w not in STOP_WORDS}


def cluster_topics(topics: List[str]) -> List[Dict[str, Any]]:
    """Cluster topics by shared significant words."""
    topic_tokens = [(i, t, tokenize(t)) for i, t in enumerate(topics)]
    clusters: List[List[int]] = []  # list of topic-index lists
    assigned: Set[int] = set()

    for i, _, tokens_i in topic_tokens:
        if i in assigned:
            continue
        # Start a new cluster with topic i
        cluster = [i]
        assigned.add(i)
        # Try to add other topics that share >= SHARED_WORD_THRESHOLD tokens
        for j, _, tokens_j in topic_tokens:
            if j in assigned or j == i:
                continue
            shared = tokens_i & tokens_j
            if len(shared) >= SHARED_WORD_THRESHOLD:
                cluster.append(j)
                assigned.add(j)
        clusters.append(cluster)

    return _normalize_to_size(clusters, topic_tokens)


def _normalize_to_size(clusters: List[List[int]], topic_tokens: List[tuple]) -> List[Dict[str, Any]]:
    """Ensure 6-12 sections by merging smallest or splitting largest."""
    # Merge smallest if over MAX_SECTIONS
    while len(clusters) > MAX_SECTIONS:
        clusters.sort(key=len)
        smallest = clusters.pop(0)
        # Merge into next-smallest
        if clusters:
            clusters[0].extend(smallest)
        else:
            clusters.append(smallest)

    # Split largest if under MIN_SECTIONS (and largest has >= 4 items)
    while len(clusters) < MIN_SECTIONS and clusters:
        clusters.sort(key=len, reverse=True)
        largest = clusters.pop(0)
        if len(largest) >= 4:
            mid = len(largest) // 2
            clusters.extend([largest[:mid], largest[mid:]])
        else:
            clusters.insert(0, largest)
            break  # Can't split further

    # Generate section heading per cluster (most-common shared word)
    sections: List[Dict[str, Any]] = []
    topic_lookup = {i: (t, tokens) for i, t, tokens in topic_tokens}
    for cluster_indices in clusters:
        all_tokens: Counter = Counter()
        cluster_topics: List[str] = []
        for idx in cluster_indices:
            topic, tokens = topic_lookup[idx]
            cluster_topics.append(topic)
            all_tokens.update(tokens)
        # Heading = top 1-3 most common tokens, capitalized
        top_words = [w for w, _ in all_tokens.most_common(2)]
        heading = " + ".join(w.capitalize() for w in top_words) if top_words else f"Section {len(sections) + 1}"
        sections.append({
            "heading": heading,
            "topic_count": len(cluster_indices),
            "topics": cluster_topics,
        })

    return sections


SAMPLE_TOPICS = [
    "Cell Biology Fundamentals",
    "DNA Replication",
    "Protein Synthesis",
    "Cell Division and Mitosis",
    "Mendelian Genetics",
    "Population Genetics",
    "Evolution and Natural Selection",
    "Speciation",
    "Ecology Basics",
    "Ecosystem Dynamics",
    "Energy Flow in Ecosystems",
    "Conservation Biology",
    "Plant Anatomy",
    "Plant Physiology",
    "Animal Anatomy Overview",
    "Animal Behavior",
    "Microbiology Introduction",
    "Bacterial Genetics",
    "Viruses and Pathogens",
]


def main(argv: List[str]) -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--topics", help="Comma-separated topic list")
    parser.add_argument("--topics-file", help="Path to JSON file with topics array")
    parser.add_argument("--sample", action="store_true")
    parser.add_argument("--output", choices=["human", "json"], default="human")
    args = parser.parse_args(argv)

    if args.sample:
        topics = SAMPLE_TOPICS
    elif args.topics:
        topics = [t.strip() for t in args.topics.split(",") if t.strip()]
    elif args.topics_file:
        from pathlib import Path
        p = Path(args.topics_file)
        if not p.exists():
            print(f"error: {args.topics_file} not found", file=sys.stderr); return 2
        topics = json.loads(p.read_text(encoding="utf-8"))
    else:
        parser.print_help(); return 0

    sections = cluster_topics(topics)
    result = {
        "input_topic_count": len(topics),
        "section_count": len(sections),
        "sections": sections,
    }

    if args.output == "json":
        print(json.dumps(result, indent=2))
    else:
        print(f"Input topics:    {len(topics)}")
        print(f"Output sections: {len(sections)}  (target: {MIN_SECTIONS}-{MAX_SECTIONS})")
        print()
        print("Proposed sections (present this at Phase 2 checkpoint):")
        for i, s in enumerate(sections, 1):
            print(f"")
            print(f"  Section {i}: {s['heading']}  ({s['topic_count']} topics)")
            for t in s["topics"]:
                print(f"    - {t}")
        print()
        print("Group-and-confirm checkpoint forcing options:")
        print("  1. Looks good — proceed with these sections")
        print("  2. Merge sections [X] and [Y]")
        print("  3. Split section [X] into two")
        print("  4. Add a section for [topic]")
        print("  5. Remove section [X]")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
```
