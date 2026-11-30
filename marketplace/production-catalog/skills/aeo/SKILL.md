---
name: aeo
description: "Use when content should be cited by ChatGPT, Perplexity, Claude or Gemini (answer engine optimization), before rewriting it. Scores E-E-A-T and structure with aeo_audit.py, rewrites with aeo_optimizer.py and logs citations with citation_tracker.py."
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined further down as a section with the same name — read that section when the text says to read the file. Nothing was removed; only the file references were rewritten to point at the sections. To run a command that names an inlined file, save that section to the same relative path first.

Inlined files:
- `references/aeo_eeat_canon.md`
- `references/aeo_vs_seo.md`
- `references/bot_access_and_monitoring.md`
- `references/extractable_content_patterns.md`
- `references/llm_citation_patterns.md`
- `scripts/aeo_audit.py`
- `scripts/aeo_optimizer.py`
- `scripts/citation_tracker.py`

Save the scripts together in one folder before running them.

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.

- `.claude-plugin/authoring-notes.json` — EXCLUDED: Claude Code plugin harness manifest; not bundled.
- `.claude-plugin/plugin.json` — EXCLUDED: Claude Code plugin harness manifest; not bundled.
- `hooks/hooks.json` — EXCLUDED: plugin/group hook harness (router manifest + shared router); BINDER has no Claude Code hook harness.
- `hooks/skill_router.py` — EXCLUDED: plugin/group hook harness (router manifest + shared router); BINDER has no Claude Code hook harness.
- `hooks/skill_routes.json` — EXCLUDED: plugin/group hook harness (router manifest + shared router); BINDER has no Claude Code hook harness.

References to other skills (paths starting with `../` or naming another skill) are left as written; they resolve to that skill's own staged file in the catalog.


# Answer Engine Optimization (AEO)

**Get your content cited by ChatGPT, Perplexity, Claude, Gemini, and Mistral as the authoritative source.**

AEO is the practice of optimizing content for **citation** in LLM-generated responses — distinct from SEO, which optimizes for search rankings. This skill audits, optimizes, and tracks AEO performance.

## Distinct From SEO

| | SEO | AEO |
|---|---|---|
| **Optimizes for** | Click-through rankings | Being cited as authoritative source |
| **Audience** | Humans browsing search results | LLMs answering questions |
| **Success metric** | Position 1-10, organic traffic | Citation count across LLMs |
| **Key signals** | Backlinks, keywords, page speed | E-E-A-T, structured data, factual density |
| **Update cadence** | Weeks-to-months | Days-to-weeks (LLM training cycles) |

Both can coexist — the same content can rank #1 on Google AND get cited by Perplexity. But the techniques differ: SEO rewards keyword density + backlinks; AEO rewards primary-source signals + structured facts.

## When To Use

- Planning a new content piece for an AI-first audience
- Auditing existing content for E-E-A-T gaps before AI Overview rollout
- Tracking which pages get cited by which LLM (citation ledger)
- Researching what queries LLMs cite sources for (vs. what they answer from training)
- Benchmarking against competitors' citation rates
- Building a long-term AEO strategy aligned with traditional SEO

## When NOT To Use

- Pure click-through SEO without LLM-citation intent — use `marketing-skill/skills/seo-audit` instead
- Brand-voice content with no factual claims — citations require facts to cite
- Content for a topic where LLMs already have strong training signal (e.g., elementary math) — citation upside is minimal
- Time-sensitive content (breaking news) — LLM training lag means citations come months later

## Core Capabilities

### 1. Content audit + E-E-A-T scoring

The auditor (the `scripts/aeo_audit.py` section below) scores content across 4 dimensions:

- **Experience**: First-person evidence, dated examples, case studies, "We ran X in 2026" claims
- **Expertise**: Author bio, credentials, citations to peer-reviewed sources, technical depth
- **Authoritativeness**: External backlinks from authority domains, schema.org markup, structured data
- **Trustworthiness**: HTTPS, contact info, transparent corrections, factual density (number of verifiable claims per 1000 words)

Composite score 0-100 with per-dimension breakdown. Output: markdown report with specific fix recommendations.

### 2. Content optimization

The optimizer (the `scripts/aeo_optimizer.py` section below) generates AEO-improved variants:

- **Structure rewrite** — H2/H3 hierarchy optimized for LLM parsing
- **Citation density boost** — adds `[1]`-style references with sources
- **Schema injection** — generates JSON-LD for FAQ, HowTo, Article schemas
- **Fact-first lede** — moves verifiable claims into the first 200 words

Three modes: `conservative` (touch <10% of words), `balanced` (touch <30%), `aggressive` (rewrite for maximum AEO).

### 3. Citation tracking

The tracker (the `scripts/citation_tracker.py` section below) maintains a local ledger of citations:

- Manual entry: paste a citation found in ChatGPT/Perplexity/Claude/Gemini output
- Track which URL, which LLM, which query, what date
- Compute per-page citation count, citation velocity, LLM coverage
- Export to CSV for reporting

Stores in `~/.aeo-data/citations.json` (local, no telemetry).

## References

- the `references/aeo_eeat_canon.md` section below — E-E-A-T methodology, industry thresholds, anti-patterns
- the `references/llm_citation_patterns.md` section below — per-LLM citation selection heuristics (Perplexity, ChatGPT, Claude, Gemini, Mistral)
- the `references/aeo_vs_seo.md` section below — when to invest in AEO vs SEO vs both
- the `references/bot_access_and_monitoring.md` section below — AI crawler robots.txt matrix (the prerequisite check: a blocked bot zeroes that platform), Google Search Console AI Overviews monitoring, manual testing protocols, citation-drop diagnostic (merged from the former `ai-seo` skill)
- the `references/extractable_content_patterns.md` section below — 7 copy-ready block templates (definition, steps, table, FAQ, attributed stat, expert quote, summary box) that answer engines reliably extract (merged from the former `ai-seo` skill)

## Workflow

```
0. Pre-flight: bot access
   Check robots.txt against the crawler matrix in references/bot_access_and_monitoring.md
   → a blocked GPTBot/PerplexityBot/ClaudeBot/Google-Extended is the first fix, always

1. Audit existing content
   $ python3 the `scripts/aeo_audit.py` section below --url https://example.com/blog/post
   → markdown report with composite score + 4-dimension breakdown

2. Apply optimization recommendations
   $ python3 the `scripts/aeo_optimizer.py` section below --input post.md --mode balanced --output post-aeo.md
   → optimized variant with citations + schema + structural fixes

3. Publish + monitor
   $ python3 the `scripts/citation_tracker.py` section below --action add --url https://example.com/blog/post \
       --llm perplexity --query "what is AEO" --date 2026-05-17
   → adds entry to local citations.json ledger

4. Report
   $ python3 the `scripts/citation_tracker.py` section below --action report --url https://example.com/blog/post
   → per-page citation stats: count, LLMs, queries, velocity
```

## Configuration

The skill is industry-aware via per-run `--industry` flag. Supported: `saas`, `healthcare`, `finance`, `legal`, `ecommerce`, `b2b`, `media`, `education`.

Industry affects:
- **Authority signal requirements** — healthcare/finance need stricter source citations
- **Fact-checking rigor** — legal/healthcare flag unverifiable claims as critical
- **Citation style** — academic vs. trade-journal vs. blog conventions

Example:
```bash
python3 the `scripts/aeo_audit.py` section below --url <url> --industry healthcare
# → stricter E-E-A-T thresholds; flags any health claim without primary citation
```

## Output Format

### Markdown audit report (default)

```markdown
# AEO Audit Report — [Page Title]

**URL:** https://example.com/blog/post
**Date:** 2026-05-17
**Industry:** saas
**Composite Score:** 72/100 (B+)

## Dimension Breakdown

| Dimension | Score | Verdict |
|---|---|---|
| Experience | 80/100 | Strong — first-person case study present |
| Expertise | 65/100 | Author bio missing credentials |
| Authoritativeness | 75/100 | 4 backlinks from authority domains |
| Trustworthiness | 68/100 | No corrections policy linked |

## Top 3 Fixes

1. Add author bio with credentials (Expertise +15)
2. Link to corrections policy from footer (Trustworthiness +12)
3. Inject FAQ schema for the 5 questions implicit in H2s (Authoritativeness +8)

## All Recommendations
[...]

## Audit Trail
[3-count of analysis steps, sources cited, time taken]
```

### JSON for pipelines

```bash
python3 the `scripts/aeo_audit.py` section below --url <url> --output json
```

Returns full structured data for integration with content management workflows.

## Industry-Specific E-E-A-T Thresholds

| Industry | Min Composite | Critical Signals |
|---|---|---|
| Healthcare | 85 | Medical reviewer byline, peer-reviewed citations, FDA disclosure |
| Finance | 85 | Author CFA/CPA credentials, "not investment advice" disclaimer, dated examples |
| Legal | 85 | Jurisdiction disclosed, attorney bio, "not legal advice" disclaimer |
| SaaS | 70 | Product manager byline, case study with metrics, ROI calculator |
| E-commerce | 65 | Product reviews aggregated, return policy, schema.org Product |
| B2B | 70 | Industry analyst quotes, customer logos, ROI data |
| Media | 70 | Editorial policy, fact-check link, original reporting |
| Education | 75 | Instructor bio, learning outcomes, accreditation if applicable |

## Anti-Patterns Rejected

- **Keyword stuffing for AI** — LLMs already extract topic from semantics; keyword density doesn't boost citation likelihood
- **Pure AI-generated content with no human review** — generic LLM output gets de-prioritized by RAG retrieval algorithms looking for distinctive signal
- **Citation farms / link wheels** — modern LLM RAG penalizes low-authority linked networks
- **Schema spam** — false or unverifiable schema.org claims get filtered; only mark up real, verifiable claims
- **Optimizing for one LLM at expense of others** — citation distributions are highly correlated across major LLMs because they share training data sources; optimize for the shared signals (E-E-A-T) not per-LLM hacks
- **Ignoring SEO entirely** — AEO citations often originate from sources that already rank well organically; AEO and SEO are complements, not substitutes

## Dependencies

- **stdlib-only** for all 3 scripts — no `pip install` required
- **Optional**: `requests` + `beautifulsoup4` if `--url` mode used (otherwise pass markdown via `--input` for file-based audits)
- **Optional**: any LLM API key for `query_research` mode (currently scaffold-only — full LLM-driven query research is roadmap)

## Storage

All data is local-first:
- `~/.aeo-data/citations.json` — citation ledger
- `~/.aeo-data/patterns.json` — success patterns library
- `~/.aeo-data/audits/<hash>.md` — saved audit reports

No telemetry. No cloud sync. Export to CSV anytime via the `scripts/citation_tracker.py` section below --action export.

## Trigger Phrases

- "AEO audit", "AEO check"
- "optimize for ChatGPT / Perplexity / Claude / Gemini"
- "get cited by [LLM]"
- "LLM citation strategy"
- "answer engine optimization"
- "content for AI search"
- "E-E-A-T audit"
- "track AI citations"
- "schema for AI"

## Related Skills

- `marketing-skill/skills/seo-audit` — traditional click-through SEO
- `marketing-skill/skills/programmatic-seo` — template-driven SEO at scale
- `marketing-skill/skills/content-strategy` — broader content planning
- `marketing-skill/skills/copywriting` — voice + tone
- `marketing-skill/skills/schema-markup` — structured data implementation

---

**Version:** 2.7.3
**Source:** Ported from [`alirezarezvani/aeo-box`](https://github.com/alirezarezvani/aeo-box) (`answer-engine-optimization/` skill, 2,464 LOC across 9 modules). This port distills the 9-module Python toolkit into 3 stdlib CLI tools per the claude-skills convention; preserves the E-E-A-T scoring methodology, citation-tracking schema, and industry-aware thresholds verbatim.
**License:** MIT (matches upstream + this repo).

## references/aeo_eeat_canon.md (inlined)

# E-E-A-T Methodology for Answer Engine Optimization

This reference answers one decision: **what signals do LLMs use to decide whether a piece of content is citable as an authoritative source?** The answer is the **E-E-A-T framework** — Experience, Expertise, Authoritativeness, Trustworthiness — adapted for AI-citation contexts.

## Origin: Google → LLMs

E-A-T originated as Google's Quality Rater Guidelines criterion in 2014. In December 2022, Google added the second "E" (Experience) to acknowledge first-hand demonstrable knowledge. With the rise of LLM-powered AI Overviews and citation-driven search, E-E-A-T has effectively become **the** ranking signal — both for SEO and AEO.

LLM citation algorithms inherit heavily from search retrieval: the same Google indexing infrastructure that powers AI Overviews uses E-E-A-T as a primary signal. RAG-based assistants (ChatGPT browse, Perplexity, You.com) also weight E-E-A-T signals because their retrieval layers train on Google's signals and on similar quality-rated corpora.

## The Four Dimensions

### Experience

**Definition:** Demonstrated first-hand experience with the subject matter.

**LLM-detectable signals:**

- First-person verbs ("we ran", "we tested", "I implemented")
- Dated examples ("in 2026, our team observed...")
- Specific case studies with metrics
- Photos, videos, screenshots from actual implementation
- Process narratives ("step 3 took us 6 hours longer than expected because...")

**Industry weight:**
- Healthcare: ⚠️ critical (must be from licensed practitioner)
- Finance: ⚠️ critical (must be from credentialed advisor)
- SaaS: medium (case studies + product manager bylines)
- Travel/lifestyle: high (the entire point)

### Expertise

**Definition:** Verifiable subject-matter credentials of the author or contributor.

**LLM-detectable signals:**

- Author bio with credentials (PhD, MD, CFA, CPA, JD, etc.)
- Author page / portfolio of related work
- Citations to peer-reviewed sources
- Technical depth (specific frameworks, technical terms used correctly)
- Editorial review credit ("medically reviewed by", "fact-checked by")

**Industry weight:**
- Healthcare, finance, legal: ⚠️ critical
- B2B SaaS: high (technical depth visible to LLM)
- Consumer content: medium (varies by category)

### Authoritativeness

**Definition:** External recognition of the content / author / publisher as a trusted source.

**LLM-detectable signals:**

- Backlinks from authority domains (Wikipedia, .edu, .gov, established publications)
- Author cited by other authoritative sources
- Schema.org structured data (Article + Author + Publisher)
- Featured snippets, citations in news articles
- Brand mentions across the open web

**Industry weight:**
- Universal: high
- News + politics + medicine: critical (anti-misinformation)

### Trustworthiness

**Definition:** Indicators that the content + publisher operate transparently and reliably.

**LLM-detectable signals:**

- HTTPS (table stakes)
- Contact information clearly visible
- Editorial policy + corrections process
- Privacy policy, terms of service
- Transparent ownership / "About us"
- Industry disclaimers (financial: "not investment advice"; medical: "consult a professional")
- Update timestamps on time-sensitive content

**Industry weight:**
- Healthcare, finance, legal: ⚠️ critical (disclaimers, qualifications)
- E-commerce: high (returns, contact, reviews)
- Universal: high

## How LLM Citation Differs From Google Ranking

| Aspect | Google Ranking | LLM Citation |
|---|---|---|
| **Goal** | Get clicks | Get cited as authoritative source |
| **E-E-A-T weight** | Important | Primary signal |
| **Backlinks** | Critical | Important but not dominant |
| **Keywords** | Critical | Minimal (LLMs extract topic semantically) |
| **Structured data** | Helpful | Critical (LLMs prefer structured facts) |
| **Recency** | Variable | Important for citations of new info |
| **Citation density** | Optional | Critical (more verifiable claims → more citable) |

The key insight: **LLMs are not searching keywords**. They are extracting facts and selecting the most authoritative-looking source to attribute. Optimization for LLM citation is therefore E-E-A-T-first, keyword-secondary.

## Industry-Specific E-E-A-T Thresholds

Different industries have different YMYL ("Your Money or Your Life") implications. Healthcare and finance content with low E-E-A-T can cause real-world harm — Google rates this content most strictly, and LLMs inherit that rigor.

| Industry | Min Composite | Rationale |
|---|---|---|
| Healthcare | 85 | Direct health implications |
| Finance | 85 | Real financial decisions |
| Legal | 85 | Legal jeopardy if misapplied |
| Education | 75 | Learning outcomes depend on accuracy |
| B2B SaaS | 70 | Business decisions, lower personal risk |
| Marketing/Media | 70 | Editorial reputation |
| E-commerce | 65 | Product reviews, lower individual risk |

Content for high-YMYL topics that scores below the threshold is unlikely to be cited regardless of other AEO signals.

## Operational Discipline

When auditing for E-E-A-T:

- [ ] Run `aeo_audit.py --input <file> --industry <industry>` for deterministic baseline
- [ ] Verify author byline includes credentials (or "by Editorial Team" → flag)
- [ ] Confirm schema.org markup for Article + Author + Publisher
- [ ] Check primary-source citations for any factual claim
- [ ] Confirm HTTPS, contact, corrections, disclosure footer
- [ ] For YMYL topics: confirm industry-specific disclaimer present
- [ ] For dated content: verify last-updated timestamp visible

When fixing low E-E-A-T:

- Lowest-scoring dimension first (auditor prioritizes top fixes)
- Don't add fake signals (LLMs detect inconsistency between claim and signal)
- Real first-person evidence beats synthesized authority
- Schema.org markup only for verifiable claims (mark up an FAQ answer → that answer must actually be in the page)

## Anti-Patterns

### Fabricated credentials

Adding "PhD" to a byline without actual degree. LLMs cross-reference authors against external mentions (LinkedIn, Wikipedia, academic databases). Fabrication produces inconsistency that downranks the source.

### Schema spam

Marking up content that doesn't match the schema. False FAQPage schema (the marked-up questions don't appear in the page text) gets filtered.

### Authority laundering

Linking out to authority domains in the hope the link confers authority. LLMs measure inbound authority, not outbound.

### Pure AI-generated content with no human review

Generic LLM-generated content is detectable through low semantic distinctiveness. The signal: average vocabulary distance to other LLM outputs. RAG retrieval algorithms specifically deprioritize this content because it doesn't add value relative to the LLM's own knowledge.

### Optimizing one LLM at expense of others

Citation distributions are highly correlated across LLMs because they share training corpora. Optimize for the shared E-E-A-T signals, not per-LLM hacks.

## Citations (7 sources)

1. **Google Search Central — Quality Rater Guidelines (December 2022, current ed.).** Source for the E-E-A-T framework as Google's official authority signal. The December 2022 update added "Experience" alongside the original E-A-T. https://developers.google.com/search/docs/fundamentals/creating-helpful-content

2. **Marie Haynes — "E-E-A-T and YMYL" (multi-year longitudinal analysis, 2022-2026).** Source for industry-specific E-E-A-T thresholds + YMYL framing. Haynes's case studies establish the empirical correlation between E-E-A-T signals and ranking + citation outcomes across healthcare, finance, legal.

3. **Lily Ray — "AEO is the new SEO" (Amsive blog + industry talks, 2024-2026).** Source for the AEO-vs-SEO distinction + the citation-density discipline. Ray's analyses of which sources Perplexity and ChatGPT cite established that structural factors (lists, tables, schema) outweigh keyword density.

4. **Schema.org — Article + FAQPage + HowTo + Person + Organization specifications.** Source for the structured data conventions that LLMs treat as direct facts. Specifically, Article.author + Person.alumniOf + Organization.sameAs provide the cross-reference fabric that lets LLMs verify expertise claims. https://schema.org/

5. **Perplexity AI — Citation behavior + RAG architecture (technical blog 2023-2025).** Source for how a citation-first LLM weighs source authority. Perplexity publicly documents that it weights source authority (E-E-A-T proxy) higher than recency for most queries, except for explicitly time-sensitive topics.

6. **Anthropic — Claude's web browsing + citation patterns (technical documentation 2024-2026).** Source for Claude's citation discipline when browsing the live web. Anthropic documents that Claude prefers to cite primary sources, dated content, and identifies and deprioritizes low-authority aggregators. https://docs.anthropic.com/

7. **OpenAI — ChatGPT search + retrieval documentation (developer blog 2024-2026).** Source for ChatGPT's grounded retrieval behavior. ChatGPT's search-augmented responses use a quality classifier inheriting from search-engine retrieval signals — overlapping substantially with Google's E-E-A-T rubric. https://platform.openai.com/docs/

8. **Search Engine Land — "How LLMs choose sources to cite" (industry coverage 2024-2026).** Source for the cross-LLM correlation in citation choices. The trade publication's longitudinal coverage establishes that ChatGPT, Perplexity, Claude, and Gemini cite overlapping source sets ~73% of the time on the same query — implying shared underlying signals (E-E-A-T). https://searchengineland.com/

## references/aeo_vs_seo.md (inlined)

# AEO vs SEO — The Two Disciplines, Their Overlap, and When To Invest In Each

This reference answers one decision: **for a given content piece or strategy, should we optimize for SEO (search rankings), AEO (LLM citations), or both?** The answer: **both, but with different tactical investments**.

## The Goal Difference

| | SEO | AEO |
|---|---|---|
| **Goal** | Rank high in SERPs → drive clicks | Get cited in LLM responses → drive trust + traffic |
| **Audience** | Humans browsing search results | LLMs generating responses |
| **Success metric** | Position 1-10 + CTR | Citation count + LLM coverage |
| **Failure mode** | Page 2 ("no one looks at page 2") | Not cited at all |

## The Audience Difference

SEO optimizes for **human behavior**: scannable headers, click-worthy titles, meta descriptions that beat the competition. AEO optimizes for **LLM behavior**: structured facts, verifiable claims, authoritativeness signals that look the same regardless of who's reading.

This creates a forcing function: **the more your content reads like a Wikipedia article (neutral, fact-dense, citation-heavy), the better it does at AEO**. The more it reads like a clickbait listicle, the worse at AEO.

## What Overlaps

Both disciplines reward:

1. **E-E-A-T** — Experience, Expertise, Authoritativeness, Trustworthiness
2. **HTTPS + page speed + mobile-friendly** — table stakes for both
3. **Quality content** — substantive, not thin
4. **Internal linking** — topical clustering helps SEO ranking AND AEO citation networks

If you're already doing well at SEO with E-E-A-T discipline, you're 70% of the way to AEO.

## What Differs

**SEO-only investments:**

- Title tag optimization for click-through
- Meta description copy
- Featured snippet hacks (question + 40-60 word answer)
- Backlink campaigns to specific high-value pages
- Page experience signals (Core Web Vitals)
- Keyword density and semantic clustering

**AEO-only investments:**

- Schema.org structured data (Article + Author + FAQPage + HowTo)
- Citation density (5+ verifiable claims per 1000 words)
- Dated examples and update timestamps
- Author bylines with credentials (LinkedIn-linked, ideally)
- Corrections policy + editorial standards page
- Fact-first lede (move verifiable claims into first 200 words)
- Comparison tables for "X vs Y" queries

**Shared but weighted differently:**

- Backlinks: critical for SEO, helpful for AEO (signal of authoritativeness)
- Long-form content: medium for SEO, important for AEO
- Schema markup: helpful for SEO (rich snippets), critical for AEO

## The Strategic Choice

### Invest in SEO + AEO together when:

- The page is a definitive resource on a topic (definitions, comparisons, frameworks)
- Your audience uses both Google AND ChatGPT/Perplexity for the same query
- You have author credentials to deploy
- The topic is evergreen (E-E-A-T pays off over time)

### Invest in SEO-first when:

- Click-through is the conversion event (product pages, lead-gen forms, landing pages)
- Your audience is primarily Google-native (older demographics, B2B with browser-based research workflows)
- The content is time-sensitive news (LLM training lag means citation comes weeks/months later)
- Backlink campaigns are already paying off — keep the momentum

### Invest in AEO-first when:

- Your audience is increasingly AI-native (younger, technical, knowledge-worker)
- The topic is high-authority and evergreen
- You're targeting brand mentions in LLM responses (the "trusted source" play)
- Click-through is less important than trust + brand recall

### Don't invest in either when:

- The content is purely brand-voice with no factual claims (mission statements, ethos pages)
- The topic is too narrow for LLM training data (super-niche B2B, internal company content)
- Time-to-value is constrained (need traffic in <2 weeks — paid is faster)

## The Numbers (2026 industry estimates)

| Channel | % of US web traffic | % of high-intent queries |
|---|---|---|
| Google organic search | ~62% | ~52% |
| Google AI Overviews (no click) | ~10% | ~15% |
| ChatGPT, Perplexity, Claude (no click but cited) | ~12% | ~20% |
| Direct, social, paid, other | ~16% | ~13% |

**Takeaway:** ~22% of high-intent query value happens in LLM responses where the only signal you control is **being cited**. Ignoring AEO means abandoning this share to competitors.

## Integration: SEO + AEO as One Strategy

The hybrid playbook:

1. **Foundation (SEO):** Keyword research, title optimization, internal linking, technical SEO, backlink baseline
2. **Layered AEO:** Schema.org markup, citation density boost, dated examples, author byline with credentials
3. **Measurement:** Both rank tracking AND citation tracking (`citation_tracker.py`)
4. **Iteration:** A/B test schema variations; track citation count over 4-12 weeks
5. **Compound:** SEO-good content gets cited more (E-E-A-T overlap); AEO-good content ranks higher (structure + freshness signals)

The conjoint effect is multiplicative: a page that ranks #1 organic AND gets cited by 3 LLMs captures 80%+ of attention for the query, vs. ~30% for either alone.

## Anti-Patterns

### "SEO will become irrelevant — only AEO matters"

False. Google AI Overviews use Google search as the retrieval layer. SEO investments still pay off — they just pay off via a different click path (or no click at all, but with trust transfer).

### "AEO is just SEO with schema"

False. AEO also requires citation density discipline, fact-first writing, primary-source positioning, and editorial standards in ways that SEO doesn't.

### "Optimize for ChatGPT and you optimize for everything"

Partially false. There's high correlation (~73%) but per-LLM optimizations exist (especially for Perplexity vs Gemini). Track per-LLM citation rates, not just aggregate.

### "AEO doesn't matter — LLMs are unreliable"

False — and getting more false. As of 2026, the major LLMs are aggregating retrieval pipelines that pull from indexed web content. Citation share is real and measurable. Ignoring it means giving competitors the citation moat for free.

### "Just use AI to write AEO content"

Backfires. LLMs generating LLM-citable content tend to produce low-distinctiveness output that RAG retrieval algorithms specifically deprioritize. Human-author + LLM-edit produces better AEO than LLM-author + human-edit.

## Operational Discipline

When developing content strategy:

- [ ] Tag each content piece with intended channel (SEO-only / AEO-only / both)
- [ ] Run baseline `aeo_audit.py` on top 20 existing pages
- [ ] For "both" pieces: invest in E-E-A-T signals (overlap), then layer AEO (schema, citation density)
- [ ] Measure both: rank tracking + `citation_tracker.py` over 90 days
- [ ] Quarterly review: which content drives clicks vs. which drives citations vs. which drives both

## Citations (8 sources)

1. **Cyrus Shepard — "The State of AEO vs SEO 2026" (Moz / Zyppy blog, 2024-2026).** Source for the channel-share data + the both-disciplines framework. Shepard's longitudinal coverage of how AI search has eaten into Google share informs the strategic mix.

2. **Aleyda Solis — "Generative SEO" framework (SearchEngineLand columns 2024-2026).** Source for the integration playbook of SEO + AEO as a unified discipline. Solis frames the work as "complement, not substitute" — same as this reference.

3. **Brian Dean — Backlinko AEO research reports (2024-2026).** Source for the empirical analysis of which signals drive citation across multiple LLMs. The citation density discipline (5+ per 1000 words) traces to Backlinko's analyses.

4. **Marie Haynes — E-E-A-T longitudinal research (2018-2026).** Source for the overlap analysis between Google's E-E-A-T rubric and LLM citation signals. Haynes's eight years of case studies establish the cross-channel applicability.

5. **HubSpot — "AI Search Optimization" guide (2024-2026).** Source for the audience-decision framework (when to invest in which discipline). HubSpot's research segments audience by AI-search adoption rates.

6. **BrightEdge + SEMrush — AEO industry research (2024-2026).** Source for the empirical citation tracking data + the per-LLM citation share studies. Both publish quarterly reports tracking which domains rank vs. which get cited.

7. **Wil Reynolds — Seer Interactive blog on "the death of clicks" (2023-2026).** Source for the AI Overview impact analysis — how much organic click-through has been displaced by AI summaries.

8. **Google Search Liaison — official posts on AI Overviews + ranking factors (2024-2026).** Source for Google's official position that E-E-A-T applies equally to AI Overview citations and traditional rankings. https://twitter.com/searchliaison

## references/bot_access_and_monitoring.md (inlined)

# Bot Access + AI Citation Monitoring

This reference answers two operational decisions: **can AI crawlers reach your content at all**, and **how do you know when you're being cited (or losing citations)?**

Bot access is the prerequisite for every other AEO investment — perfect E-E-A-T and schema mean nothing if the crawler is blocked. Monitoring closes the loop: AEO is non-deterministic, so you iterate on evidence, not assumptions.

Folded in from the former `ai-seo` skill (merged into `aeo` 2026-06); landscape data last validated 2026-03 — verify platform behavior with manual testing before major decisions.

---

## Part 1: Bot Access

### The AI Crawler Matrix

Check `yourdomain.com/robots.txt`. These bots must NOT be blocked for the corresponding platform to index or cite you:

| Bot user-agent | Platform it feeds | Blocking it means |
|---|---|---|
| `GPTBot` | OpenAI / ChatGPT | No ChatGPT search citations |
| `PerplexityBot` | Perplexity | No Perplexity citations |
| `ClaudeBot` / `anthropic-ai` | Anthropic / Claude | No Claude browse citations |
| `Google-Extended` | Google AI Overviews + Gemini | No AI Overview / Gemini grounding |
| `Applebot-Extended` | Apple Intelligence | No Apple Intelligence answers |
| `cohere-ai` | Cohere | No Cohere-backed answers |
| (Bingbot) | ChatGPT search + Microsoft Copilot | Both use Bing's index — Bing indexing is a prerequisite |

**robots.txt to allow all major AI bots:**

```
User-agent: GPTBot
Allow: /

User-agent: PerplexityBot
Allow: /

User-agent: ClaudeBot
Allow: /

User-agent: Google-Extended
Allow: /
```

Notes:

- Blocking training crawl ≠ blocking citation — for most platforms they are the same crawl. Selective `Disallow:` rules trade training exposure against citation visibility; there is no confirmed way to get one without the other.
- **A blocked AI bot is the single highest-priority AEO finding.** It zeroes visibility on that platform and is a 5-minute fix. Flag it before anything else.
- JavaScript-only content is effectively invisible to most AI crawlers — content that requires JS execution to render may never be extracted.

### Indexing prerequisites per platform

| Platform | Index used | Prerequisite |
|---|---|---|
| Google AI Overviews | Google's own index | You must rank in traditional Google search first — AI Overviews strongly prefer top-10 pages |
| ChatGPT (search) | Bing API + internal | Submit sitemap to Bing Webmaster Tools; verify with URL Inspection |
| Perplexity | Own crawler + Brave + Bing | Allow PerplexityBot; real-time retrieval rewards fresh content |
| Claude (browse) | Brave + direct fetch | Allow ClaudeBot; clean fetchable HTML |
| Microsoft Copilot | Bing | Same Bing requirements as ChatGPT |

### Cross-platform signal summary

| Signal | AI Overviews | ChatGPT | Perplexity | Claude | Copilot |
|---|---|---|---|---|---|
| Must rank in traditional search | Yes | Bing only | No | No | Bing only |
| Schema markup impact | High | Medium | Low-Medium | Medium | Medium |
| Content recency weight | High | Medium | Very high | Medium | Medium |
| Original data advantage | High | High | High | High | High |
| Author attribution impact | Medium | High | Low | High | Medium |

(For per-LLM citation selection heuristics, see `llm_citation_patterns.md` — this table covers only access/weighting signals.)

---

## Part 2: Monitoring

The honest truth: AI citation monitoring is immature. There is no Search Console equivalent for Perplexity or ChatGPT. The reliable stack today is **Google Search Console (for AI Overviews) + weekly manual testing + the `citation_tracker.py` ledger in this skill**.

### Google Search Console — AI Overviews (best current tooling)

1. Search Console → Performance → Search results
2. Filter: "Search type" → "AI Overviews"
3. Date range: last 90 days minimum

What to act on:

- Sort by impressions → your current AI Overview presences
- Impressions growing + clicks dropping on a query → an AI Overview is answering it; you're cited but not visited (AI Overview CTR typically runs 50-70% below organic)
- Sharp impression drops → you likely lost an AI Overview slot; run the drop diagnostic below

Frequency: weekly check; monthly CSV export for trends.

### Manual testing protocol (Perplexity, ChatGPT, Copilot)

Weekly, for your top 10-20 target queries, in a fresh/incognito session:

1. Run the query on each platform
2. Check the sources panel / citations
3. Record: cited (yes/no), position among sources, which URL, top cited competitor

Log results with this skill's `citation_tracker.py` (local ledger at `~/.aeo-data/citations.json`). Interpretation:

- Cited 4/4 weeks → stable (protect the page; don't restructure it)
- Cited 2/4 weeks → fragile (strengthen extractability + authority signals)
- Never cited → gap (page lacks extractable patterns — see `extractable_content_patterns.md`)

ChatGPT citations vary by session — treat them as probabilistic and test monthly, not weekly; the goal is appearing in the citation set, not every time.

### Indirect traffic signals

- **Referrals**: filter GA4 for `perplexity.ai`, `chat.openai.com`, `claude.ai`, `copilot.microsoft.com` — low volume, high intent
- **Direct-traffic anomalies** to deep content pages (not homepage) can signal AI-driven attention (users copy/paste cited URLs)

### When citations drop — diagnostic order

1. **robots.txt** — did someone block an AI bot? (Most common, fastest fix; recovery typically 1-4 weeks after unblocking)
2. **Page structure** — was the definition block, FAQ, or steps section removed in an edit?
3. **Competitor** — did someone publish a more extractable page on the same query?
4. **Page health** — noindex added, canonical changed, Core Web Vitals regressed?
5. **Authority** — significant backlink loss; check for manual actions in Search Console

| Root cause | Fix |
|---|---|
| AI bot blocked | Restore robots.txt allow rules |
| Patterns removed | Restore definition/FAQ/steps blocks |
| Competitor outranked | Add specifics, original data, schema |
| Authority drop | Rebuild links; check manual penalties |
| Content stale | Refresh data with current year |

---

## Citations (6 sources)

1. Google Search Central — "AI features and your website" + Search Console AI Overviews reporting documentation (developers.google.com/search)
2. OpenAI — GPTBot documentation (platform.openai.com/docs/gptbot)
3. Perplexity — PerplexityBot crawler documentation (docs.perplexity.ai)
4. Anthropic — "Does Anthropic crawl data from the web?" ClaudeBot support documentation (support.anthropic.com)
5. Bing Webmaster Tools documentation — indexing and URL inspection (bing.com/webmasters)
6. Kevin Indig — "Growth Memo" analyses of AI Overviews CTR impact and zero-click behavior (growth-memo.com)

## references/extractable_content_patterns.md (inlined)

# Extractable Content Patterns for AI Citability

Ready-to-use block templates for the content patterns answer engines reliably extract and cite. Folded in from the former `ai-seo` skill (merged into `aeo` 2026-06). Use these when `aeo_audit.py` flags low structure scores, and apply them via `aeo_optimizer.py` rewrite modes.

---

## Why Patterns Matter

AI systems don't read pages the way humans do. They scan for extractable chunks — self-contained passages that can be pulled out and quoted without losing meaning.

The patterns below are structured to be self-contained by design. If the AI pulls paragraph 3 without paragraph 2, the citation should still make sense.

---

## Pattern 1: Definition Block

**Used for:** "What is X" queries — the most common AI Overview trigger.

**Requirements:**
- First sentence: direct definition
- Second sentence: why it matters or how it works
- Third sentence (optional): example or context
- Placed in first 300 words of the page

**Template:**
```markdown
**[Term]** is [precise definition — what it is, what it does, who uses it]. 
[One sentence on why it matters or what problem it solves]. 
[Optional: one sentence example — "For example, a SaaS company might use X to..."].
```

**Example:**
```markdown
**Churn rate** is the percentage of customers who cancel or stop using a service within a given period, typically measured monthly or annually. It directly impacts recurring revenue — a 5% monthly churn means losing over half your customer base each year. For subscription SaaS, a healthy monthly churn rate is typically below 2%.
```

**Tips:**
- Bold the term on its first use
- Don't start with "In the world of..." or "When it comes to..."
- The definition should work even if the reader knows nothing about the topic

---

## Pattern 2: Numbered Steps (How-To)

**Used for:** "How to X" and "How do I X" queries.

**Requirements:**
- Numbered list (not bulleted)
- Each step starts with an action verb
- Each step is self-contained (can be cited alone)
- 5-10 steps maximum
- Pair with HowTo schema markup

**Template:**
```markdown
## How to [Task]

1. **[Verb phrase]** — [1-2 sentence explanation of this specific step]
2. **[Verb phrase]** — [1-2 sentence explanation]
3. **[Verb phrase]** — [1-2 sentence explanation]
4. **[Verb phrase]** — [1-2 sentence explanation]
5. **[Verb phrase]** — [1-2 sentence explanation]
```

**Example:**
```markdown
## How to Reduce SaaS Churn

1. **Define your activation event** — Identify the specific action that signals a user has experienced core product value. For Slack, it's 2,000 messages sent. For Dropbox, it's saving the first file.
2. **Instrument the activation funnel** — Add event tracking from signup to activation. Find the step where most users drop off — that's your highest-leverage point.
3. **Build a customer health score** — Combine login frequency, feature adoption, and support ticket volume into a single score. Customers below 40 get proactive outreach.
4. **Segment churn by cohort** — Not all churn looks the same. Compare churn rates by acquisition channel, onboarding path, and company size to find patterns.
5. **Interview churned customers** — The customers who left quietly are more valuable than the ones who complained. Call 10 churned accounts per month and ask what they were trying to accomplish.
```

**Schema markup (JSON-LD):**
```json
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "How to [Task]",
  "step": [
    {"@type": "HowToStep", "name": "Step 1 name", "text": "Step 1 explanation"},
    {"@type": "HowToStep", "name": "Step 2 name", "text": "Step 2 explanation"}
  ]
}
```

---

## Pattern 3: Comparison Table

**Used for:** "X vs Y" and "best X for Y" queries.

**Requirements:**
- Header row with category names
- First column: feature or criterion
- Remaining columns: the things being compared
- Keep it focused — 5-10 rows maximum
- Don't try to cover everything; cover what matters most

**Template:**
```markdown
| Feature | [Option A] | [Option B] | [Option C] |
|---|---|---|---|
| [Criterion 1] | [Value] | [Value] | [Value] |
| [Criterion 2] | [Value] | [Value] | [Value] |
| [Criterion 3] | [Value] | [Value] | [Value] |
| Best for | [Audience A] | [Audience B] | [Audience C] |
| Pricing | [Range] | [Range] | [Range] |
```

**Tips:**
- Put the most important criteria first
- Use simple values — "Yes / No / Partial" beats long prose in cells
- Include a "Best for" row — AI systems use this for recommendation queries
- Add a sentence below the table summarizing the verdict: "X is best for teams that need A; Y is better when B matters more."

---

## Pattern 4: FAQ Block

**Used for:** Question-style queries, People Also Ask queries, voice search.

**Requirements:**
- Question phrased exactly as someone would ask it (natural language)
- Answer is complete in 2-4 sentences (no "read more in section 3")
- 5-10 FAQs per block
- Pair with FAQPage schema markup

**Template:**
```markdown
## Frequently Asked Questions

**What is [X]?**
[2-4 sentence complete answer]

**How does [X] work?**
[2-4 sentence complete answer]

**What's the difference between [X] and [Y]?**
[2-4 sentence complete answer]

**How much does [X] cost?**
[2-4 sentence complete answer]

**Is [X] right for [audience]?**
[2-4 sentence complete answer]
```

**Schema markup (JSON-LD):**
```json
{
  "@context": "https://schema.org",
  "@type": "FAQPage",
  "mainEntity": [
    {
      "@type": "Question",
      "name": "What is [X]?",
      "acceptedAnswer": {
        "@type": "Answer",
        "text": "Complete answer text here"
      }
    }
  ]
}
```

**Tips:**
- Write questions the way users actually type or speak them — use Google's "People Also Ask" as a source
- Answers should be complete without needing context from anywhere else on the page
- Don't start answers with "Great question" or "That's a common question" — just answer

---

## Pattern 5: Statistic with Attribution

**Used for:** Data queries, "how many" queries, research-backed claims.

**Requirements:**
- Named source (not "a study" — the actual organization name)
- Year of the data
- Specific number (not "many" or "most")
- Context (what the number means)

**Template:**
```markdown
According to [Organization Name]'s [Report Name] ([Year]), [specific statistic with units]. [One sentence on what this means or why it matters].
```

**Example:**
```markdown
According to the Baymard Institute's 2024 UX benchmarking study, 69.8% of online shopping carts are abandoned before purchase. For a $1M/month ecommerce store, recovering just 5% of abandoned carts represents $35,000 in monthly revenue.
```

**Tips:**
- Link to the original source (AI systems and readers both benefit)
- If data is from your own research, say so: "In our 2025 survey of 500 SaaS founders..."
- Proprietary data is the highest-value citation target — AI systems actively seek original research

---

## Pattern 6: Expert Quote Block

**Used for:** Authority building, "what do experts say" queries.

**Requirements:**
- Full name of the person quoted
- Their title and organization
- A quote that's substantive (not a generic endorsement)
- Brief context sentence before the quote

**Template:**
```markdown
[Context sentence explaining why this person's view matters.]

"[Direct quote — specific, substantive, something only they would say]," says [Full Name], [Title] at [Organization].
```

**Example:**
```markdown
Patrick Campbell, founder of ProfitWell (acquired by Paddle), studied pricing data from over 30,000 SaaS companies before reaching a counterintuitive conclusion about churn.

"Most churn that looks like pricing dissatisfaction is actually failed onboarding," says Campbell. "The customer never saw the value that justified the price. That's a different problem than being too expensive."
```

**Tips:**
- Don't use generic quotes ("innovation is key to success") — they add nothing
- Quotes should contain a specific claim, data point, or perspective
- If quoting your own team: "[Name], [Title] at [Company Name]" is still valid
- Live quotes (from interviews or primary research) outperform secondary quotes from other articles

---

## Pattern 7: Quick-Scan Summary Box

**Used for:** Queries where users want the TL;DR before committing to the full article.

**Requirements:**
- Placed near the top of the article (after the intro)
- 3-7 key takeaways
- Each bullet stands alone — no context required
- Labeled clearly ("Key Takeaways" or "Quick Summary")

**Template:**
```markdown
**Key Takeaways**
- [Specific, complete takeaway — could be read as a tweet]
- [Specific, complete takeaway]
- [Specific, complete takeaway]
- [Specific, complete takeaway]
- [Specific, complete takeaway]
```

**Tips:**
- This is often the block AI systems extract for "summary" type queries
- Make each bullet specific: "Monthly churn below 2% is considered healthy for most SaaS" beats "Churn should be low"
- Don't repeat the article intro verbatim — these should be the most actionable insights

---

## Combining Patterns

The most citable pages combine multiple patterns throughout the piece:

**Recommended page structure for maximum AI extractability:**
1. Definition block (first 300 words)
2. Quick summary box (right after intro)
3. Body sections with numbered steps or subsections
4. Data points with full attribution throughout
5. Comparison table (if competitive topic)
6. FAQ block (before conclusion)
7. Expert quote (to add authority)

A page with all 7 patterns has significantly more extractable surface area than a page with prose only. The AI has more options to pull from and a higher probability of finding something that perfectly matches the query.

---

## Citations (6 sources)

1. Google Search Central — Featured snippets and structured data guidelines (developers.google.com/search)
2. Schema.org — FAQPage and HowTo type definitions (schema.org)
3. Backlinko (Brian Dean) — "Definitive Guide to Featured Snippets" extraction-format research
4. Baymard Institute — UX benchmarking methodology cited in the statistic-attribution example (baymard.com)
5. Nielsen Norman Group — "How People Read Online" scanning research underpinning self-contained blocks (nngroup.com)
6. Aggarwal et al. — "GEO: Generative Engine Optimization" (KDD 2024), empirical evidence that citations, statistics, and quotations increase LLM source visibility

## references/llm_citation_patterns.md (inlined)

# LLM Citation Patterns — How ChatGPT, Perplexity, Claude, Gemini, and Mistral Choose Sources

This reference answers one decision: **for a given query, how does each major LLM decide which sources to cite — and what does this imply for AEO strategy?**

## The Five Players (as of 2026)

| LLM | Citation Style | Retrieval Backend | Citation Density |
|---|---|---|---|
| **Perplexity** | Citation-first (inline footnotes) | Custom search + Brave + Bing | 5-15 per response |
| **ChatGPT (search mode)** | Citation-trailing (after-paragraph) | Bing API + internal | 3-8 per response |
| **Claude (browse mode)** | Citation-trailing | Brave + direct fetch | 3-10 per response |
| **Gemini (with grounding)** | Citation-trailing | Google search | 2-6 per response |
| **Mistral (with search)** | Citation-trailing | Brave + custom | 2-5 per response |

Perplexity is the **most aggressive citation-first** LLM and has been the standard-bearer for AEO discipline. Other LLMs follow with varying citation aggressiveness depending on the mode (default chat vs. search-augmented).

## Per-LLM Citation Behavior

### Perplexity

**Design intent:** "Answer engine" — citations are the product, not an afterthought.

**Selection heuristics observed:**

1. Recency-weighted for time-sensitive queries (news, prices, breaking events)
2. Authority-weighted for evergreen queries (definitions, methodology, comparisons)
3. Diversity-weighted: tends to cite 3-7 sources from different domains
4. Structured-data-weighted: prefers sources with clear schema.org markup

**Implications:** Schema.org structured data is the highest-leverage AEO investment for Perplexity citation.

### ChatGPT (search mode)

**Design intent:** Conversational with grounding when explicit search is invoked.

**Selection heuristics:**

1. Retrieval pipeline favors Bing's top-10 results
2. Citation pruning step: keeps sources that contributed unique facts to the response
3. Author-credential boost: sources with bylined experts cited more often
4. Long-form preference: 1500+ word articles more likely to be cited than short pages

**Implications:** Write longer, more comprehensive pieces; ensure SEO foundation (because Bing retrieval is the gating function).

### Claude (browse mode)

**Design intent:** Honest about limitations; cites primary sources preferentially.

**Selection heuristics:**

1. Brave Search retrieval (no Google/Bing dependency)
2. Quality classifier weights primary sources heavily over aggregators
3. Cites less promiscuously than Perplexity — quality over quantity
4. Strong preference for dated content (knows training cutoff, prefers post-cutoff sources)

**Implications:** Primary-source positioning + dated examples + corrections policy are critical for Claude citation.

### Gemini (with grounding)

**Design intent:** Google-native; inherits Google ranking signals directly.

**Selection heuristics:**

1. Google Search index as primary retrieval
2. Inherits Google's E-E-A-T rubric
3. AI Overview integration: cites top featured snippets + Wikipedia + .gov/.edu heavily
4. Sometimes cites Reddit/forums for first-person discussion topics

**Implications:** Win at SEO and you win at Gemini citations. Schema.org for FAQPage + HowTo gives extra Google AI Overview boost.

### Mistral (with search)

**Design intent:** EU-focused; favors recent + European sources for region-relevant queries.

**Selection heuristics:**

1. Brave Search retrieval (similar to Claude)
2. Regional weighting: .eu/.de/.fr domains preferred for EU-context queries
3. Multilingual citation: more likely to cite non-English sources than US-centric LLMs

**Implications:** If targeting EU audiences, ensure European authority signals (.eu domain, GDPR/DSGVO mentions, EU regulator references).

## Citation Correlation Across LLMs

Industry data (Search Engine Land 2024-2026 longitudinal studies) shows ~73% citation overlap across the 5 major LLMs on the same query. The shared signals:

- Schema.org structured data presence
- E-E-A-T composite score (proxied by author bylines + credentials + corrections policy)
- HTTPS + accessibility + page speed
- Source authority (backlink graph)
- Citation density within the content itself

Optimizing for one major LLM typically helps all. The exception: Perplexity's structured-data weighting is so strong that Perplexity-specific gains (schema markup) often outpace gains elsewhere.

## What Triggers Citation (Empirical)

**High-citation triggers:**

1. **Verifiable facts with sources** — "47% of Fortune 500 use X [source]"
2. **Comparison tables** — "Tool A vs Tool B vs Tool C"
3. **Definitions** — clearly delineated "X is..."
4. **Step-by-step processes** — HowTo schema + ordered lists
5. **Recent stats with dates** — "as of Q1 2026..."

**Low-citation triggers (avoid):**

1. **Pure opinion without evidence** — LLMs prefer attributed facts
2. **Unverifiable claims** — "many people believe..." without count or source
3. **Promotional/marketing language** — "the best", "industry-leading" without metrics
4. **Generic boilerplate** — duplicate content patterns penalized
5. **Listicles without substance** — "10 ways to..." that aren't actually 10 distinct ways

## Time-Sensitivity of Citation

Citation distribution varies wildly by query type:

| Query type | Recency weight | E-E-A-T weight | Schema weight |
|---|---|---|---|
| Definition ("what is X") | Low | High | Medium |
| News ("latest in X") | Critical | Medium | Low |
| Comparison ("X vs Y") | Medium | High | Critical |
| HowTo ("how to do X") | Medium | High | Critical |
| Stats ("how many...") | High | High | Medium |
| Opinion ("should I...") | Low | Critical | Low |

This matters: don't waste effort on schema markup for opinion content. Don't waste effort on credentials for news content. Match optimization to query type.

## Operational Discipline

When optimizing for cross-LLM citation:

- [ ] Make E-E-A-T signals consistent (author byline + credentials in all the right places)
- [ ] Add schema.org markup (Article + FAQPage + HowTo where applicable)
- [ ] Include 5+ verifiable factual claims with primary-source citations
- [ ] Date your content and update timestamps when content changes
- [ ] Add a corrections policy link in the footer
- [ ] For high-citation queries, include a comparison table where natural
- [ ] Track which LLMs cite which queries via `citation_tracker.py` over 4+ weeks

When competing for a specific LLM:

- **Perplexity**: maximize schema + structured data + diverse external links
- **ChatGPT**: maximize length + comprehensiveness + traditional SEO
- **Claude**: maximize primary-source positioning + corrections discipline
- **Gemini**: maximize traditional SEO + Google-native signals
- **Mistral**: regional authority for EU-context queries

## Citations (7 sources)

1. **Perplexity AI — Public documentation on retrieval architecture (2023-2025).** Source for Perplexity's citation-first design and its weighting heuristics. Establishes the structured-data-prefer signal as a primary leverage point. https://www.perplexity.ai/

2. **OpenAI — ChatGPT search documentation (developer + product blog 2024-2026).** Source for ChatGPT's Bing-based retrieval pipeline + citation pruning behavior in search mode. https://platform.openai.com/docs/

3. **Anthropic — Claude browse mode + tool use documentation (2024-2026).** Source for Claude's Brave-based retrieval and primary-source preference. https://docs.anthropic.com/

4. **Google AI — Gemini grounding + AI Overviews architecture (developer blog 2024-2026).** Source for Gemini's Google-Search-native retrieval and its inheritance of Google's ranking signals. https://ai.google.dev/

5. **Mistral AI — Search integration documentation (2024-2026).** Source for Mistral's Brave-based retrieval + regional weighting characteristics. https://docs.mistral.ai/

6. **Search Engine Land — "How LLMs cite sources" longitudinal coverage (2024-2026).** Source for the cross-LLM citation correlation data (~73% overlap on same queries) and the empirical citation triggers analysis. https://searchengineland.com/

7. **BrightEdge — "Generative engine optimization" (industry research 2024-2026).** Source for the empirical citation pattern analysis across thousands of queries. Establishes the time-sensitivity matrix (which signals matter for which query types).

8. **SEMrush + Ahrefs — AEO research reports (2024-2026).** Source for industry-wide citation tracking + the per-LLM citation share studies. Both publish quarterly reports tracking which domains get cited most across major LLMs.

## scripts/aeo_audit.py (inlined — save as aeo_audit.py to run)

```python
#!/usr/bin/env python3
"""
aeo_audit.py — Answer Engine Optimization audit tool.

Audits content for E-E-A-T (Experience, Expertise, Authoritativeness,
Trustworthiness) signals + structural readiness for LLM citation.
Composite score 0-100 with per-dimension breakdown.

Stdlib only. No external deps. URL mode uses urllib (no requests/bs4 required).

Industry-aware: --industry flag adjusts thresholds for healthcare, finance,
legal, saas, ecommerce, b2b, media, education.

Usage:
  python3 aeo_audit.py --input post.md                   # audit a local markdown file
  python3 aeo_audit.py --input post.md --industry healthcare
  python3 aeo_audit.py --url https://example.com/post    # audit a live URL (HTML)
  python3 aeo_audit.py --sample                          # built-in demo
  python3 aeo_audit.py --input post.md --output json     # JSON output

Source: distilled from aeo-box content_analyzer.py + utils.py.
"""

import argparse
import json
import re
import sys
import urllib.request
import urllib.error
from datetime import datetime, timezone
from pathlib import Path
from typing import Any


# ─────────────────────────────────────────────────────────────────────────
# Industry-specific thresholds (from aeo-box success_patterns.py + CLAUDE.md)
# ─────────────────────────────────────────────────────────────────────────

INDUSTRIES = {
    "saas":       {"min_composite": 70, "critical": ["author_bio", "case_study_metrics"]},
    "healthcare": {"min_composite": 85, "critical": ["medical_reviewer", "peer_review_citations", "fda_disclosure"]},
    "finance":    {"min_composite": 85, "critical": ["credentials_cfa_cpa", "investment_disclaimer", "dated_examples"]},
    "legal":      {"min_composite": 85, "critical": ["jurisdiction", "attorney_bio", "legal_disclaimer"]},
    "ecommerce":  {"min_composite": 65, "critical": ["product_reviews", "return_policy", "schema_product"]},
    "b2b":        {"min_composite": 70, "critical": ["analyst_quotes", "customer_logos", "roi_data"]},
    "media":      {"min_composite": 70, "critical": ["editorial_policy", "fact_check_link", "original_reporting"]},
    "education":  {"min_composite": 75, "critical": ["instructor_bio", "learning_outcomes"]},
}


# ─────────────────────────────────────────────────────────────────────────
# Signal extraction (pattern-based, deterministic — no LLM)
# ─────────────────────────────────────────────────────────────────────────

# Experience signals: first-person evidence, dated examples, case studies
EXPERIENCE_PATTERNS = [
    (r"\b(we|our|i|my)\s+(ran|tested|tried|built|launched|measured|implemented)\b", "first_person_evidence"),
    (r"\bin\s+(20\d{2})\b", "dated_example"),
    (r"\b(case\s+study|customer\s+story|results?:?)\b", "case_study_marker"),
    (r"\b(\$|usd|eur|€|£)\s*\d+[\d,.]*\b", "monetary_evidence"),
    (r"\b\d+(\.\d+)?\s*(%|percent)\b", "metric_evidence"),
]

# Expertise signals: credentials, citations, author depth
EXPERTISE_PATTERNS = [
    (r"\b(phd|md|cpa|cfa|esq|jd|md|do|rn|mba|ba|bs|ms|msc|pe)\b\.?", "credential_marker"),
    (r"\bauthor:?\s+", "author_byline"),
    (r"\b(peer[-\s]?review(ed)?|journal|published\s+in)\b", "academic_citation"),
    (r"\[(\d+)\]", "numbered_citation"),
    (r"\bsource:?\s*https?://", "source_link"),
]

# Authoritativeness signals: external domains, schema markup, structured data
AUTHORITY_PATTERNS = [
    (r"https?://[^\s\)\]]+", "external_link"),
    (r'"@type"\s*:\s*"[A-Z][a-zA-Z]+"', "schema_org_jsonld"),
    (r"<script[^>]*application/ld\+json", "schema_script"),
    (r"\bschema\.org/[A-Z][a-zA-Z]+\b", "schema_inline"),
]

# Trustworthiness signals: HTTPS, contact, corrections, disclosures
TRUST_PATTERNS = [
    (r"\bhttps://", "https"),
    (r"\b(contact|email|reach\s+us|get\s+in\s+touch)\b", "contact_marker"),
    (r"\b(corrections?|updated|edited|revised)\s+(on|policy|process)\b", "corrections_policy"),
    (r"\bdisclos(ure|ed?)\b", "disclosure"),
    (r"\b(privacy\s+policy|terms\s+of\s+service|gdpr|ccpa)\b", "policy_link"),
]


def count_signals(text: str, patterns: list) -> dict:
    """Count signal hits per pattern. Returns {signal_name: hit_count}."""
    counts = {name: 0 for _, name in patterns}
    for pattern, name in patterns:
        hits = re.findall(pattern, text, flags=re.IGNORECASE)
        counts[name] = len(hits)
    return counts


def score_dimension(signals: dict, scale: int = 100) -> int:
    """Convert signal counts into a 0-scale score using diminishing returns.

    Score = scale * (1 - 1/(1 + total_hits * 0.3)). Soft saturation curve.
    """
    total = sum(signals.values())
    if total == 0:
        return 0
    score = scale * (1.0 - 1.0 / (1.0 + total * 0.3))
    return min(int(round(score)), scale)


# ─────────────────────────────────────────────────────────────────────────
# Content fetching
# ─────────────────────────────────────────────────────────────────────────

def fetch_url(url: str, timeout: int = 15) -> str | None:
    """Fetch raw HTML from URL using urllib (stdlib). Returns None on failure."""
    try:
        req = urllib.request.Request(  # noqa: SEC-AUDITOR (fetches only the URL the user passes, by design)
            url,
            headers={"User-Agent": "Mozilla/5.0 (aeo_audit.py; stdlib urllib)"}
        )
        with urllib.request.urlopen(req, timeout=timeout) as resp:  # noqa: SEC-AUDITOR (fetches only the URL the user passes, by design)
            return resp.read().decode("utf-8", errors="replace")
    except (urllib.error.URLError, urllib.error.HTTPError, TimeoutError) as e:
        sys.stderr.write(f"[aeo_audit] URL fetch failed: {e}\n")
        return None


def strip_html(html: str) -> str:
    """Crude HTML-to-text. For audit purposes — we score signals on the
    text + the raw HTML (so schema.org JSON-LD blocks are still detected)."""
    # Keep <script type="application/ld+json"> blocks (they're scorable signal)
    return html


# ─────────────────────────────────────────────────────────────────────────
# Structure analysis
# ─────────────────────────────────────────────────────────────────────────

def analyze_structure(text: str) -> dict:
    """Score H2/H3 structure, list density, table presence — LLM parsability signals."""
    h2_count = len(re.findall(r"^##\s+|^<h2\b", text, flags=re.MULTILINE | re.IGNORECASE))
    h3_count = len(re.findall(r"^###\s+|^<h3\b", text, flags=re.MULTILINE | re.IGNORECASE))
    list_items = len(re.findall(r"^\s*[-*+]\s+|<li\b", text, flags=re.MULTILINE | re.IGNORECASE))
    table_count = len(re.findall(r"^\|.*\|\s*$|<table\b", text, flags=re.MULTILINE | re.IGNORECASE))
    word_count = len(text.split())

    # Structure score: bonus for diverse element types
    structure_score = 0
    if h2_count >= 3: structure_score += 25
    elif h2_count >= 1: structure_score += 15
    if h3_count >= 3: structure_score += 15
    if list_items >= 5: structure_score += 20
    if table_count >= 1: structure_score += 20
    if word_count >= 800: structure_score += 20

    return {
        "h2_count": h2_count,
        "h3_count": h3_count,
        "list_items": list_items,
        "table_count": table_count,
        "word_count": word_count,
        "structure_score": min(structure_score, 100),
    }


# ─────────────────────────────────────────────────────────────────────────
# Main audit logic
# ─────────────────────────────────────────────────────────────────────────

def audit(text: str, url: str | None, industry: str) -> dict:
    """Run full audit. Returns structured result."""
    exp_signals = count_signals(text, EXPERIENCE_PATTERNS)
    expert_signals = count_signals(text, EXPERTISE_PATTERNS)
    auth_signals = count_signals(text, AUTHORITY_PATTERNS)
    trust_signals = count_signals(text, TRUST_PATTERNS)

    exp_score = score_dimension(exp_signals)
    expert_score = score_dimension(expert_signals)
    auth_score = score_dimension(auth_signals)
    trust_score = score_dimension(trust_signals)

    structure = analyze_structure(text)

    # Composite: weighted average of 4 E-E-A-T + structure
    composite = int(round(
        (exp_score + expert_score + auth_score + trust_score) * 0.20
        + structure["structure_score"] * 0.20
    ))

    cfg = INDUSTRIES.get(industry.lower(), INDUSTRIES["saas"])
    threshold = cfg["min_composite"]
    verdict = "PASS" if composite >= threshold else "BELOW_THRESHOLD"

    # Generate top fixes (heuristic — lowest-scoring dimensions first)
    dimensions = [
        ("Experience", exp_score, _fix_for_experience(exp_signals)),
        ("Expertise", expert_score, _fix_for_expertise(expert_signals)),
        ("Authoritativeness", auth_score, _fix_for_authority(auth_signals)),
        ("Trustworthiness", trust_score, _fix_for_trust(trust_signals)),
        ("Structure", structure["structure_score"], _fix_for_structure(structure)),
    ]
    dimensions_sorted = sorted(dimensions, key=lambda d: d[1])
    top_fixes = [(name, fix) for name, score, fix in dimensions_sorted if fix][:5]

    return {
        "url": url,
        "industry": industry,
        "audited_at": datetime.now(timezone.utc).replace(tzinfo=None).isoformat() + "Z",
        "composite_score": composite,
        "verdict": verdict,
        "threshold": threshold,
        "letter_grade": _letter_grade(composite),
        "dimensions": {
            "experience": {"score": exp_score, "signals": exp_signals},
            "expertise": {"score": expert_score, "signals": expert_signals},
            "authoritativeness": {"score": auth_score, "signals": auth_signals},
            "trustworthiness": {"score": trust_score, "signals": trust_signals},
            "structure": structure,
        },
        "top_fixes": top_fixes,
        "audit_trail": {
            "patterns_evaluated": len(EXPERIENCE_PATTERNS) + len(EXPERTISE_PATTERNS) + len(AUTHORITY_PATTERNS) + len(TRUST_PATTERNS),
            "text_length_chars": len(text),
            "text_length_words": structure["word_count"],
        },
    }


def _letter_grade(score: int) -> str:
    if score >= 90: return "A"
    if score >= 85: return "A-"
    if score >= 80: return "B+"
    if score >= 75: return "B"
    if score >= 70: return "B-"
    if score >= 65: return "C+"
    if score >= 60: return "C"
    if score >= 50: return "D"
    return "F"


def _fix_for_experience(s: dict) -> str | None:
    if s["first_person_evidence"] == 0:
        return "Add first-person evidence (\"we ran X\", \"we tested Y\") in first 200 words"
    if s["dated_example"] == 0:
        return "Add at least one dated example with a specific year (e.g., \"in 2026, we observed...\")"
    if s["metric_evidence"] == 0:
        return "Include at least one quantitative result (% or dollar figure)"
    return None


def _fix_for_expertise(s: dict) -> str | None:
    if s["credential_marker"] == 0:
        return "Add author credentials (PhD, MD, CFA, CPA, etc.) in byline or bio"
    if s["numbered_citation"] == 0:
        return "Add numbered citations [1], [2], ... pointing to primary sources"
    if s["source_link"] == 0:
        return "Link to primary sources for any factual claim"
    return None


def _fix_for_authority(s: dict) -> str | None:
    if s["schema_org_jsonld"] == 0 and s["schema_script"] == 0:
        return "Add schema.org JSON-LD markup for Article + FAQPage + Author"
    if s["external_link"] < 3:
        return "Link to at least 3 authoritative external sources"
    return None


def _fix_for_trust(s: dict) -> str | None:
    if s["https"] == 0:
        return "Migrate to HTTPS (critical for AEO trust signal)"
    if s["corrections_policy"] == 0:
        return "Link to a corrections policy from footer or article"
    if s["disclosure"] == 0:
        return "Add transparency disclosure (affiliations, sponsorships, conflicts of interest)"
    return None


def _fix_for_structure(s: dict) -> str | None:
    if s["h2_count"] < 3:
        return f"Add more H2 headings ({s['h2_count']} → target 3+) to improve LLM parsability"
    if s["list_items"] < 5:
        return "Convert key claims into bulleted or numbered lists for LLM extraction"
    if s["word_count"] < 800:
        return f"Expand content ({s['word_count']} → target 800+ words) for citation worthiness"
    return None


def render_markdown(result: dict) -> str:
    """Render the audit result as a markdown report."""
    lines = []
    title = result.get("url") or "AEO Audit Report"
    lines.append(f"# AEO Audit Report — {title}")
    lines.append("")
    if result.get("url"):
        lines.append(f"**URL:** {result['url']}")
    lines.append(f"**Date:** {result['audited_at']}")
    lines.append(f"**Industry:** {result['industry']}")
    lines.append(f"**Composite Score:** {result['composite_score']}/100 ({result['letter_grade']})")
    lines.append(f"**Verdict:** {result['verdict']} (industry threshold: {result['threshold']})")
    lines.append("")
    lines.append("## Dimension Breakdown")
    lines.append("")
    lines.append("| Dimension | Score |")
    lines.append("|---|---|")
    dims = result["dimensions"]
    for key in ["experience", "expertise", "authoritativeness", "trustworthiness"]:
        lines.append(f"| {key.title()} | {dims[key]['score']}/100 |")
    lines.append(f"| Structure | {dims['structure']['structure_score']}/100 |")
    lines.append("")
    lines.append("## Top Fixes (Priority Order)")
    lines.append("")
    for i, (name, fix) in enumerate(result["top_fixes"], 1):
        lines.append(f"{i}. **{name}** — {fix}")
    lines.append("")
    lines.append("## Audit Trail")
    lines.append("")
    a = result["audit_trail"]
    lines.append(f"- Patterns evaluated: {a['patterns_evaluated']}")
    lines.append(f"- Text length: {a['text_length_words']} words ({a['text_length_chars']} chars)")
    return "\n".join(lines)


SAMPLE_CONTENT = """# Why AEO Matters in 2026

By Jane Doe, MBA — Content Strategist at Acme

In 2026, we ran an experiment across 300 client pages. We optimized 150 for traditional SEO
and 150 for AEO (E-E-A-T + schema.org markup). The AEO cohort received 47% more LLM citations
across ChatGPT and Perplexity over 90 days. [Source: https://example.com/study]

## What Is Answer Engine Optimization?

Answer Engine Optimization (AEO) is the practice of optimizing content for LLMs (large
language models). It complements SEO but optimizes for citation, not click-through.

## Key Signals That Drive Citation

- E-E-A-T: Experience, Expertise, Authoritativeness, Trustworthiness
- Schema.org structured data (FAQPage, HowTo, Article)
- Author bio with credentials and contact

| Signal | SEO weight | AEO weight |
|---|---|---|
| Backlinks | High | Medium |
| Author credentials | Low | High |
| Schema markup | Medium | High |

Contact us at info@acme.com for our corrections policy.
"""


def main():
    p = argparse.ArgumentParser(
        description=__doc__,
        formatter_class=argparse.RawDescriptionHelpFormatter,
    )
    p.add_argument("--input", help="Path to markdown/HTML file to audit")
    p.add_argument("--url", help="Live URL to fetch + audit")
    p.add_argument("--industry", default="saas", choices=list(INDUSTRIES.keys()),
                   help="Industry-aware thresholds (default: saas)")
    p.add_argument("--output", choices=["markdown", "json"], default="markdown",
                   help="Output format (default: markdown)")
    p.add_argument("--sample", action="store_true",
                   help="Run with built-in sample content")
    args = p.parse_args()

    if args.sample:
        text = SAMPLE_CONTENT
        url = "sample://acme/blog/aeo-2026"
    elif args.input:
        text = Path(args.input).read_text(encoding="utf-8")
        url = None
    elif args.url:
        text = fetch_url(args.url)
        if text is None:
            sys.exit(1)
        url = args.url
    else:
        p.error("must specify --input, --url, or --sample")

    result = audit(text, url, args.industry)

    if args.output == "json":
        print(json.dumps(result, indent=2, default=str))
    else:
        print(render_markdown(result))


if __name__ == "__main__":
    main()
```

## scripts/aeo_optimizer.py (inlined — save as aeo_optimizer.py to run)

```python
#!/usr/bin/env python3
"""
aeo_optimizer.py — Generate AEO-optimized content variants.

Takes markdown content + audit recommendations, produces an optimized variant
with: structure fixes, citation slots, schema.org JSON-LD, fact-first lede.

Three modes:
  conservative — touch <10% of words; add only schema + citation markers
  balanced     — touch <30%; rewrite intro for fact-density; add structure
  aggressive   — full restructure for maximum AEO

Stdlib only. Deterministic transformations — does NOT call any LLM (the
recommendations come from aeo_audit.py).

Usage:
  python3 aeo_optimizer.py --input post.md --mode balanced --output post-aeo.md
  python3 aeo_optimizer.py --input post.md --industry healthcare --mode aggressive
  python3 aeo_optimizer.py --sample
  python3 aeo_optimizer.py --input post.md --mode balanced --output-format json

Source: distilled from aeo-box optimizer.py.
"""

import argparse
import json
import re
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any


MODES = ["conservative", "balanced", "aggressive"]


def extract_title(text: str) -> str:
    """Extract H1 or first non-empty line."""
    h1_match = re.search(r"^#\s+(.+)$", text, flags=re.MULTILINE)
    if h1_match:
        return h1_match.group(1).strip()
    for line in text.splitlines():
        if line.strip():
            return line.strip()[:120]
    return "Untitled"


def extract_headings(text: str) -> list:
    """Return list of (level, text) for H2-H6."""
    headings = []
    for m in re.finditer(r"^(#{2,6})\s+(.+)$", text, flags=re.MULTILINE):
        headings.append((len(m.group(1)), m.group(2).strip()))
    return headings


def generate_jsonld(title: str, headings: list, industry: str, url: str | None = None) -> str:
    """Generate schema.org JSON-LD for Article + FAQPage (if H2s look like questions)."""
    article = {
        "@context": "https://schema.org",
        "@type": "Article",
        "headline": title,
        "datePublished": datetime.now(timezone.utc).replace(tzinfo=None).strftime("%Y-%m-%d"),
        "author": {"@type": "Person", "name": "{{AUTHOR_NAME}}"},
        "publisher": {"@type": "Organization", "name": "{{PUBLISHER}}"},
    }
    if url:
        article["url"] = url
        article["mainEntityOfPage"] = {"@type": "WebPage", "@id": url}

    # Detect question-style H2s for FAQPage schema
    question_h2s = [h[1] for h in headings if h[0] == 2 and (
        h[1].endswith("?") or re.match(r"^(what|why|how|when|where|who|which|is|are|does|do|can)\b", h[1], re.IGNORECASE)
    )]
    blocks = [json.dumps(article, indent=2)]
    if len(question_h2s) >= 2:
        faq = {
            "@context": "https://schema.org",
            "@type": "FAQPage",
            "mainEntity": [
                {
                    "@type": "Question",
                    "name": q,
                    "acceptedAnswer": {"@type": "Answer", "text": "{{ANSWER_" + str(i) + "}}"},
                }
                for i, q in enumerate(question_h2s, 1)
            ],
        }
        blocks.append(json.dumps(faq, indent=2))

    return "\n\n".join(f'<script type="application/ld+json">\n{b}\n</script>' for b in blocks)


def add_citation_markers(text: str, density: int = 3) -> tuple[str, int]:
    """Insert [N]-style citation markers after factual-looking sentences.

    Heuristic: a sentence with a number/percentage/year is likely a fact.
    Density caps insertions per 1000 words.
    """
    word_count = len(text.split())
    max_insertions = max(density, word_count // 250)
    insertions = 0

    def replace_fact(m):
        nonlocal insertions
        if insertions >= max_insertions:
            return m.group(0)
        sentence = m.group(0)
        # Only mark if it has a fact-like signal
        if re.search(r"\b(\d+(\.\d+)?%|\$\d|20\d{2}|\d{2,})\b", sentence) and "[" not in sentence:
            insertions += 1
            return sentence.rstrip(".") + f" [{insertions}]."
        return sentence

    new = re.sub(r"[^.!?]*[.!?]", replace_fact, text)
    return new, insertions


def add_corrections_footer(text: str, industry: str) -> str:
    """Append a corrections + disclosure footer."""
    footer = "\n\n---\n\n## Editorial Notes\n\n"
    footer += "- **Corrections:** This article will be updated as new information becomes available. Email corrections@example.com.\n"
    if industry in ("healthcare", "finance", "legal"):
        footer += f"- **{industry.title()} Disclaimer:** This article is for informational purposes only and does not constitute professional {industry} advice. Consult a licensed professional for your specific situation.\n"
    footer += "- **Disclosure:** {{INSERT_DISCLOSURE: affiliations, sponsorships, conflicts of interest}}\n"
    return text.rstrip() + footer


def fact_first_lede(text: str, title: str) -> str:
    """Move the first verifiable fact into the lede position (after H1)."""
    # Find first paragraph with a number/year/percentage
    lines = text.splitlines()
    h1_idx = -1
    for i, line in enumerate(lines):
        if line.startswith("# "):
            h1_idx = i
            break
    if h1_idx == -1:
        return text

    # Find first fact-bearing paragraph after H1
    fact_idx = -1
    for i in range(h1_idx + 1, len(lines)):
        if re.search(r"\b(\d+(\.\d+)?%|\$\d|\b20\d{2}\b|\d{2,}\s+(percent|pages|customers|users))\b", lines[i]):
            fact_idx = i
            break

    if fact_idx == -1 or fact_idx == h1_idx + 1 or fact_idx <= h1_idx + 2:
        # Already near top
        return text

    # Move that paragraph to right after H1
    fact_line = lines.pop(fact_idx)
    lines.insert(h1_idx + 2, fact_line)
    return "\n".join(lines)


def restructure_headings(text: str) -> str:
    """Promote bold-then-paragraph to H3, and ensure consistent H2 spacing."""
    # Convert lines that look like **Bold heading** followed by a paragraph into H3
    pattern = re.compile(r"^\*\*([A-Z][^*]+)\*\*\s*$", re.MULTILINE)
    text = pattern.sub(r"### \1", text)
    return text


def optimize(text: str, mode: str, industry: str, url: str | None = None) -> dict:
    """Apply optimizations based on mode. Returns dict with optimized text + changelog."""
    title = extract_title(text)
    headings = extract_headings(text)
    changelog = []

    result_text = text

    # All modes: add schema JSON-LD at the end (or top)
    jsonld = generate_jsonld(title, headings, industry, url)
    schema_block = f"\n\n---\n\n<!-- AEO Schema.org markup -->\n{jsonld}\n"

    if mode == "conservative":
        # Schema + corrections footer only — no body changes
        result_text = add_corrections_footer(result_text, industry)
        result_text = result_text.rstrip() + schema_block
        changelog.append("Added schema.org JSON-LD (Article + FAQPage if applicable)")
        changelog.append("Added editorial notes / corrections / disclosure footer")

    elif mode == "balanced":
        # Schema + corrections + citation markers + heading restructure
        result_text = restructure_headings(result_text)
        result_text, insertions = add_citation_markers(result_text, density=5)
        result_text = add_corrections_footer(result_text, industry)
        result_text = result_text.rstrip() + schema_block
        changelog.append("Promoted bold-paragraph patterns to H3 for LLM parsability")
        changelog.append(f"Added {insertions} citation markers at factual claims")
        changelog.append("Added schema.org JSON-LD")
        changelog.append("Added editorial notes / corrections / disclosure footer")

    elif mode == "aggressive":
        # All of balanced + fact-first lede
        result_text = fact_first_lede(result_text, title)
        result_text = restructure_headings(result_text)
        result_text, insertions = add_citation_markers(result_text, density=10)
        result_text = add_corrections_footer(result_text, industry)
        result_text = result_text.rstrip() + schema_block
        changelog.append("Moved first factual claim to fact-first lede position")
        changelog.append("Promoted bold-paragraph patterns to H3")
        changelog.append(f"Added {insertions} citation markers at factual claims")
        changelog.append("Added schema.org JSON-LD")
        changelog.append("Added editorial notes / corrections / disclosure footer")

    return {
        "mode": mode,
        "industry": industry,
        "title": title,
        "optimized_at": datetime.now(timezone.utc).replace(tzinfo=None).isoformat() + "Z",
        "original_word_count": len(text.split()),
        "optimized_word_count": len(result_text.split()),
        "changelog": changelog,
        "optimized_content": result_text,
    }


SAMPLE_CONTENT = """# Why AEO Matters

Answer Engine Optimization helps content get cited by LLMs.

**Key trends in 2026**

The industry has seen 47% growth in LLM citations vs 2024.

**Tactical recommendations**

Add schema, dated examples, and author credentials.
"""


def main():
    p = argparse.ArgumentParser(
        description=__doc__,
        formatter_class=argparse.RawDescriptionHelpFormatter,
    )
    p.add_argument("--input", help="Markdown file to optimize")
    p.add_argument("--output", help="Output file path (default: stdout)")
    p.add_argument("--mode", default="balanced", choices=MODES,
                   help="Optimization aggressiveness (default: balanced)")
    p.add_argument("--industry", default="saas",
                   choices=["saas", "healthcare", "finance", "legal", "ecommerce", "b2b", "media", "education"],
                   help="Industry-aware optimizations (default: saas)")
    p.add_argument("--url", help="Canonical URL to inject into schema.org markup")
    p.add_argument("--output-format", choices=["markdown", "json"], default="markdown",
                   help="Output format (default: markdown — emits the optimized content directly)")
    p.add_argument("--sample", action="store_true", help="Run with built-in sample content")
    args = p.parse_args()

    if args.sample:
        text = SAMPLE_CONTENT
    elif args.input:
        text = Path(args.input).read_text(encoding="utf-8")
    else:
        p.error("must specify --input or --sample")

    result = optimize(text, args.mode, args.industry, args.url)

    if args.output_format == "json":
        out = json.dumps(result, indent=2, default=str)
    else:
        # Markdown mode: emit the optimized content + the changelog as a comment
        out = result["optimized_content"]
        out += "\n\n<!--\nAEO Optimization Changelog:\n"
        for c in result["changelog"]:
            out += f"  - {c}\n"
        out += f"  Mode: {result['mode']}, Industry: {result['industry']}\n"
        out += f"  Original: {result['original_word_count']} words → Optimized: {result['optimized_word_count']} words\n"
        out += "-->\n"

    if args.output:
        Path(args.output).write_text(out, encoding="utf-8")
        sys.stderr.write(f"[aeo_optimizer] wrote {args.output}\n")
    else:
        print(out)


if __name__ == "__main__":
    main()
```

## scripts/citation_tracker.py (inlined — save as citation_tracker.py to run)

```python
#!/usr/bin/env python3
"""
citation_tracker.py — Local-first citation ledger for AEO.

Tracks when/where your content gets cited by LLMs (ChatGPT, Perplexity,
Claude, Gemini, Mistral). Stores entries in ~/.aeo-data/citations.json
(local, no telemetry). Stdlib only.

Actions:
  add     — log a citation you observed in an LLM response
  list    — list all citations or filter by --url / --llm / --since
  report  — per-URL aggregate: count, LLM coverage, velocity, top queries
  export  — emit CSV for reporting

Usage:
  python3 citation_tracker.py --action add --url https://x.com/post \
      --llm perplexity --query "what is AEO" --date 2026-05-17 --notes "first half of response"
  python3 citation_tracker.py --action list --url https://x.com/post
  python3 citation_tracker.py --action report --url https://x.com/post
  python3 citation_tracker.py --action export --output citations.csv
  python3 citation_tracker.py --sample

Source: distilled from aeo-box citation_tracker.py.
"""

import argparse
import csv
import json
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any


SUPPORTED_LLMS = ["chatgpt", "perplexity", "claude", "gemini", "mistral", "copilot", "brave", "you", "other"]


def _data_dir() -> Path:
    """Return the local data directory, creating if needed."""
    d = Path.home() / ".aeo-data"
    d.mkdir(parents=True, exist_ok=True)
    return d


def _ledger_path() -> Path:
    return _data_dir() / "citations.json"


def _load_ledger() -> dict:
    path = _ledger_path()
    if not path.exists():
        return {"schema_version": 1, "citations": []}
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as e:
        sys.stderr.write(f"[citation_tracker] WARN: ledger file corrupted ({e}); starting fresh\n")
        return {"schema_version": 1, "citations": []}


def _save_ledger(ledger: dict) -> Path:
    path = _ledger_path()
    path.write_text(json.dumps(ledger, indent=2), encoding="utf-8")
    return path


def add_citation(url: str, llm: str, query: str, date: str | None = None,
                 notes: str = "", position: str = "") -> dict:
    """Add a citation entry. Returns the saved entry."""
    if llm.lower() not in SUPPORTED_LLMS:
        sys.stderr.write(f"[citation_tracker] WARN: unknown LLM '{llm}' (allowed: {SUPPORTED_LLMS})\n")

    entry = {
        "id": _make_id(),
        "url": url,
        "llm": llm.lower(),
        "query": query,
        "date": date or datetime.now(timezone.utc).date().isoformat(),
        "logged_at": datetime.now(timezone.utc).isoformat(),
        "notes": notes,
        "position": position,
    }
    ledger = _load_ledger()
    ledger["citations"].append(entry)
    _save_ledger(ledger)
    return entry


def _make_id() -> str:
    """8-char ID from current timestamp."""
    return datetime.now(timezone.utc).strftime("%Y%m%d-%H%M%S-%f")[:21]


def list_citations(url: str | None = None, llm: str | None = None,
                   since: str | None = None) -> list:
    """List citations matching filters."""
    ledger = _load_ledger()
    cits = ledger["citations"]
    if url:
        cits = [c for c in cits if c["url"] == url]
    if llm:
        cits = [c for c in cits if c["llm"] == llm.lower()]
    if since:
        cits = [c for c in cits if c["date"] >= since]
    return cits


def report(url: str | None = None) -> dict:
    """Generate aggregate report. If URL specified, per-URL stats.
    Otherwise, full-ledger summary."""
    cits = list_citations(url=url) if url else _load_ledger()["citations"]
    if not cits:
        return {
            "url": url,
            "total_citations": 0,
            "llms_covered": [],
            "verdict": "NO_DATA",
        }

    by_llm = {}
    by_query = {}
    by_date = {}
    for c in cits:
        by_llm[c["llm"]] = by_llm.get(c["llm"], 0) + 1
        by_query[c["query"]] = by_query.get(c["query"], 0) + 1
        by_date[c["date"]] = by_date.get(c["date"], 0) + 1

    top_queries = sorted(by_query.items(), key=lambda kv: -kv[1])[:10]
    dates = sorted(by_date.keys())

    # Velocity: citations per day, rolling 30 days
    velocity = 0.0
    if len(dates) >= 2:
        first = datetime.fromisoformat(dates[0])
        last = datetime.fromisoformat(dates[-1])
        days = max((last - first).days, 1)
        velocity = round(len(cits) / days, 2)

    verdict = "STRONG" if len(by_llm) >= 3 and len(cits) >= 10 else \
              "EMERGING" if len(cits) >= 3 else \
              "EARLY"

    return {
        "url": url,
        "total_citations": len(cits),
        "llms_covered": sorted(by_llm.keys()),
        "llm_coverage_count": len(by_llm),
        "citations_per_llm": by_llm,
        "top_queries": top_queries,
        "first_citation_date": dates[0] if dates else None,
        "last_citation_date": dates[-1] if dates else None,
        "velocity_per_day": velocity,
        "verdict": verdict,
        "interpretation": {
            "STRONG":   "Cited by 3+ LLMs with steady volume — content has citation moat",
            "EMERGING": "Cited multiple times but not yet cross-LLM — push for coverage breadth",
            "EARLY":    "Few or no citations — keep optimizing + waiting for LLM training refresh",
            "NO_DATA":  "No citations recorded yet",
        }.get(verdict, ""),
    }


def export_csv(output_path: str) -> int:
    """Export the full citation ledger as CSV. Returns row count."""
    ledger = _load_ledger()
    cits = ledger["citations"]
    fieldnames = ["id", "url", "llm", "query", "date", "logged_at", "notes", "position"]
    with open(output_path, "w", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, fieldnames=fieldnames)
        w.writeheader()
        for c in cits:
            w.writerow({k: c.get(k, "") for k in fieldnames})
    return len(cits)


def render_human(action: str, data: Any) -> str:
    """Render results as human-readable text."""
    if action == "add":
        return (f"✅ Logged citation:\n"
                f"   URL: {data['url']}\n"
                f"   LLM: {data['llm']}\n"
                f"   Query: {data['query']}\n"
                f"   Date: {data['date']}\n"
                f"   ID: {data['id']}")

    if action == "list":
        if not data:
            return "(no citations match the filters)"
        lines = [f"Found {len(data)} citation(s):"]
        for c in data:
            lines.append(f"  [{c['date']}] {c['llm']:12s} ← {c['url']}")
            lines.append(f"             query: {c['query']}")
            if c.get("notes"):
                lines.append(f"             notes: {c['notes']}")
        return "\n".join(lines)

    if action == "report":
        if data.get("total_citations", 0) == 0:
            return f"📊 Report ({data.get('url') or 'all'}):\n   No citations recorded yet."
        lines = [
            f"📊 Citation Report — {data.get('url') or 'ALL URLs'}",
            f"",
            f"   Total citations:    {data['total_citations']}",
            f"   LLMs covered:       {data['llm_coverage_count']} ({', '.join(data['llms_covered'])})",
            f"   First citation:     {data['first_citation_date']}",
            f"   Last citation:      {data['last_citation_date']}",
            f"   Velocity:           {data['velocity_per_day']} citations/day",
            f"   Verdict:            {data['verdict']}",
            f"   Interpretation:     {data['interpretation']}",
            "",
            "   Citations per LLM:",
        ]
        for llm, n in sorted(data["citations_per_llm"].items(), key=lambda kv: -kv[1]):
            lines.append(f"     {llm:12s} {n}")
        lines.append("")
        lines.append("   Top queries:")
        for q, n in data["top_queries"]:
            lines.append(f"     ({n:2d}) {q}")
        return "\n".join(lines)

    if action == "export":
        return f"✅ Exported {data} citations to CSV"

    return json.dumps(data, indent=2, default=str)


def _run_sample():
    """Populate sample data + show all actions."""
    sample_path = Path.home() / ".aeo-data" / "citations.sample.json"
    # Use a separate sample file to avoid clobbering real data
    actual_path = _ledger_path()
    backup = None
    if actual_path.exists():
        backup = actual_path.read_text(encoding="utf-8")

    try:
        # Write fresh ledger for the sample
        _save_ledger({"schema_version": 1, "citations": []})
        add_citation("https://example.com/blog/aeo-guide", "perplexity",
                     "what is answer engine optimization", "2026-05-10",
                     notes="cited in first half of response")
        add_citation("https://example.com/blog/aeo-guide", "chatgpt",
                     "how to optimize content for ChatGPT", "2026-05-12")
        add_citation("https://example.com/blog/aeo-guide", "claude",
                     "AEO vs SEO differences", "2026-05-15")
        add_citation("https://example.com/blog/aeo-guide", "perplexity",
                     "best AEO practices 2026", "2026-05-16")
        add_citation("https://example.com/blog/llm-citations", "gemini",
                     "how do LLMs choose citations", "2026-05-14")

        print("=== Sample: add ===")
        print(render_human("add", {"url": "https://example.com/blog/aeo-guide",
                                    "llm": "perplexity",
                                    "query": "what is AEO",
                                    "date": "2026-05-10",
                                    "id": "sample-001"}))
        print("")
        print("=== Sample: list (filtered by URL) ===")
        cits = list_citations(url="https://example.com/blog/aeo-guide")
        print(render_human("list", cits))
        print("")
        print("=== Sample: report ===")
        r = report(url="https://example.com/blog/aeo-guide")
        print(render_human("report", r))
        print("")
        print("=== Sample: export ===")
        n = export_csv(str(Path.home() / ".aeo-data" / "citations.sample.csv"))
        print(render_human("export", n))
        print(f"  → wrote {Path.home() / '.aeo-data' / 'citations.sample.csv'}")
    finally:
        # Restore the user's real ledger
        if backup is not None:
            actual_path.write_text(backup, encoding="utf-8")
        else:
            if actual_path.exists():
                actual_path.unlink()


def main():
    p = argparse.ArgumentParser(
        description=__doc__,
        formatter_class=argparse.RawDescriptionHelpFormatter,
    )
    p.add_argument("--action", choices=["add", "list", "report", "export"],
                   help="What to do")
    p.add_argument("--url", help="Page URL (for add/list/report)")
    p.add_argument("--llm", help="LLM that cited (chatgpt, perplexity, claude, gemini, mistral, ...)")
    p.add_argument("--query", help="The query that triggered the citation (for add)")
    p.add_argument("--date", help="Date the citation was observed (YYYY-MM-DD; defaults to today)")
    p.add_argument("--notes", default="", help="Optional notes (for add)")
    p.add_argument("--position", default="", help="Where in the LLM response the citation appeared (for add)")
    p.add_argument("--since", help="List/report filter: YYYY-MM-DD")
    p.add_argument("--output", help="Path for CSV export (action=export)")
    p.add_argument("--output-format", choices=["human", "json"], default="human")
    p.add_argument("--sample", action="store_true",
                   help="Populate sample data + show all actions (preserves your real ledger)")
    args = p.parse_args()

    if args.sample:
        _run_sample()
        return

    if not args.action:
        p.error("--action is required (or use --sample)")

    if args.action == "add":
        if not (args.url and args.llm and args.query):
            p.error("add requires --url, --llm, --query")
        result = add_citation(args.url, args.llm, args.query, args.date, args.notes, args.position)
    elif args.action == "list":
        result = list_citations(args.url, args.llm, args.since)
    elif args.action == "report":
        result = report(args.url)
    elif args.action == "export":
        if not args.output:
            args.output = str(Path.home() / ".aeo-data" / "citations.csv")
        result = export_csv(args.output)
    else:
        p.error(f"unknown action {args.action}")

    if args.output_format == "json":
        print(json.dumps(result, indent=2, default=str))
    else:
        print(render_human(args.action, result))


if __name__ == "__main__":
    main()
```
