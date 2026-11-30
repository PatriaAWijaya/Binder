---
name: article-quality-checks
description: "Article quality checks. Covers: article Opening Answer Check; article Subheading Clarity Check; answer-First Paragraph Check; standalone Paragraph Clarity Check; list Module Fit; step Module Fit; comparison Table Module Fit; fAQ Module Fit; firsthand Experience Check; screenshot, Record, and Data Evidence Check; source Check for Important Claims; and 6 more facets. Use when the task needs any of these methods. Apply this method to the specified inputs and verify the deliverable."
---

# ARTICLE-QUALITY-CHECKS | Article quality checks

Note: this skill merges 17 upstream thinkwithblack skills (`mk-324`, `mk-325`, `mk-326`, `mk-327`, `mk-328`, `mk-329`, `mk-330`, `mk-331`, `mk-332`, `mk-333`, `mk-334`, `mk-335`, `mk-336`, `mk-337`, `mk-338`, `mk-340`, `mk-341`) into one skill. The merged methods, output fields, verification cases and source references of every member are kept below, grouped by facet. The upstream pack files (`en/skills/mk-324`, `en/skills/mk-325`, `en/skills/mk-326`, `en/skills/mk-327`, `en/skills/mk-328`, `en/skills/mk-329`, `en/skills/mk-330`, `en/skills/mk-331`, `en/skills/mk-332`, `en/skills/mk-333`, `en/skills/mk-334`, `en/skills/mk-335`, `en/skills/mk-336`, `en/skills/mk-337`, `en/skills/mk-338`, `en/skills/mk-340`, `en/skills/mk-341`) are not bundled with this skill, so do not upload them — there is no pack file to upload. This file is self-contained. The pack's machine-checkable parts — the checker script and one context contract per facet — are inlined at the end of this file: the checker script once, then one `context-contract.json` block per facet, each headed with its facet id. To run the check for a facet, save that facet's contract block as `context-contract.json` and that facet's Method block (below) as the method file.

## Purpose

This skill delivers:

- **MK-324 — Article Opening Answer Check:** Missing questions, audience, answers, and decision guidance
- **MK-325 — Article Subheading Clarity Check:** Subheadings that remain unclear outside their context
- **MK-326 — Answer-First Paragraph Check:** Locations where answers are buried too deeply or not given directly
- **MK-327 — Standalone Paragraph Clarity Check:** Locations that depend on earlier text or contain unclear pronouns
- **MK-328 — List Module Fit:** Passages suitable for conversion to lists, with reasons
- **MK-329 — Step Module Fit:** Steps with order, prerequisites, and completion conditions
- **MK-330 — Comparison Table Module Fit:** Proposed tables with comparison dimensions and information gaps
- **MK-331 — FAQ Module Fit:** FAQ sections supported by actual question demand
- **MK-332 — Firsthand Experience Check:** Evidence of experience and gaps that cannot be filled by invention
- **MK-333 — Screenshot, Record, and Data Evidence Check:** Required evidence, dates, and missing items
- **MK-334 — Source Check for Important Claims:** A mapping of claims to sources that actually support them
- **MK-335 — Expert Quotation Authenticity Check:** Checks of quotations, identities, and original sources
- **MK-336 — Article Differentiation Check:** Parts that repeat common claims or offer new judgments
- **MK-337 — Applicability and Limitations Check:** Audiences, situations, resources, and points that do not apply universally
- **MK-338 — Article Next-Step Entry Check:** Reasonable actions and page links
- **MK-340 — Four-Sentence Answer Paragraph Draft:** Answer modules reorganized around the original facts
- **MK-341 — Before-and-After Article Revision Comparison:** Changes, retained facts, and items still lacking evidence

General content rewriting differs from Speak Human TW language review; do not automatically apply its review documents without an explicit trigger

## Required inputs



Provide: the full article, reader questions, sources, and actual experience or evidence

## Method

### MK-324 — Article Opening Answer Check

1. Check whether the first 200 characters directly explain the question the article answers, who it is for, what answer it provides, and what readers can decide afterward
2. The introduction states the task of the whole article, rather than warming up or giving a generic overview of trends
3. If readers must scroll further to learn what the article solves, mark the introduction for improvement

### MK-325 — Article Subheading Clarity Check

1. Make H2 headings resemble real user questions so that readers can tell what a section answers from its heading alone
2. Avoid headings consisting only of keywords or internal categories such as “Product features / More information”
3. Each H2 should address one search need and remain understandable without its surrounding context

### MK-326 — Answer-First Paragraph Check

1. Directly answer the question in the first 2–4 sentences below each H2, then add background, reasons, examples, and differences
2. Answer-First means placing the answer first, rather than removing context
3. If the answer appears only in the latter half of the paragraph, mark it as insufficiently front-loaded

### MK-327 — Standalone Paragraph Clarity Check

1. Check each H2 and its answer as an independent chunk; ensure the question and answer make sense outside the full article
2. Begin paragraphs with sufficient subjects, context, and judgment; avoid relying on vague references such as “as mentioned above”
3. Independent clarity does not require repeating the full background in every paragraph; add only information needed for that chunk

### MK-328 — List Module Fit

1. Prioritize a list module when answering “What options / items are there?”
2. Each list item should stand on its own; do not bury all the information in long paragraphs
3. Do not force lists into every article; use them when the topic can meaningfully be split into extractable items

### MK-329 — Step Module Fit

1. Use a step module when answering “How do I do this / What is the process?”
2. Retain the action and necessary conditions in every step so AI can directly extract the process
3. Do not force content without a sequence into steps

### MK-330 — Comparison Table Module Fit

1. Use a comparison or decision table when answering “What is different / How do I choose?”
2. Comparison fields should support a decision, such as who an option suits or does not suit, and differences in price / risk / conditions
3. Tables make answers extractable; do not add irrelevant fields for appearance alone

### MK-331 — FAQ Module Fit

1. FAQs can address common customer service questions, common search questions, or questions in the article needing a separate answer
2. Phrase each item as a real question, give a direct answer first, then add necessary context
3. FAQs are not for keyword stuffing; every question needs a source showing actual demand

### MK-332 — Firsthand Experience Check

1. Check whether the article contains any firsthand material the author / brand has seen, done, tested, served, or observed
2. Firsthand experience is more than a claim of expertise; it may come from customer service, sales, customer reviews, cases, or KOL experiences
3. If the entire article consists of definitions, compilations, and paraphrases, mark firsthand experience as insufficient

### MK-333 — Screenshot, Record, and Data Evidence Check

1. Experience needs verifiable traces, such as before-and-after cases, actual data, tool screens, process screenshots, on-site photos, timelines, test records, or customer feedback
2. Check whether evidence actually supports the experience described, rather than merely adding decorative images
3. Without evidence, do not present subjective impressions as verified facts

### MK-334 — Source Check for Important Claims

1. For important judgments, prioritize official documentation, research reports, papers, books, news, expert interviews, government data, or platform announcements
2. Citations must directly support the core judgment; do not merely append a list of sources to the article
3. Start by checking whether each article has at least 1–3 genuinely relevant sources; the goal is support for claims, not a source count

### MK-335 — Expert Quotation Authenticity Check

1. For expert quotations, first verify that the person / organization, original source, and intended meaning are traceable
2. Do not package a brand's own statements as third-party expert evidence
3. Use a quotation only to support claims it actually covers; do not extend it into conclusions absent from the source

### MK-336 — Article Differentiation Check

1. Check whether the article stops at basic definitions; if so, add common misconceptions, comparisons, beginner mistakes, and practical judgments
2. AI already has compilations and definitions; differentiation comes from experience, cases, evidence, and judgment
3. Distinctive content still needs source or experience support; do not disagree merely to appear unique

### MK-337 — Applicability and Limitations Check

1. Check whether the article explains who it suits / does not suit and differences in roles, budgets, risks, urgency, and decision stages
2. The same question may have different answers in different contexts; avoid fitting everyone into one generic answer
3. Conditions and limitations must come from actual services / products / evidence; do not invent prohibitions

### MK-338 — Article Next-Step Entry Check

1. End the article with a next step consistent with the question addressed, such as a checklist, further reading, tool, or case page
2. The next step should meet the reader's current need, rather than force in a generic sales CTA
3. If the article helps readers understand a problem, the next step should follow logically instead of jumping to an unrelated product

### MK-340 — Four-Sentence Answer Paragraph Draft

1. Directly answer the question in the first sentence below the H2
2. Explain the reason for that judgment in the second sentence
3. Describe the applicable context in the third sentence
4. Begin examples or elaboration in the fourth sentence; the four-sentence formula is an Answer-First opening, not a four-sentence limit for the whole paragraph

### MK-341 — Before-and-After Article Revision Comparison

1. Before revising, save the first analysis, the weakest 3 checkpoints, and the original passages
2. Revise the gaps, run a second analysis, and save the results after revision
3. Deliver a before-and-after comparison and one sentence explaining why AI citation was previously difficult; do not report only an improved score

## Calculations and interpretation



Check only presence and clarity; do not invent experts, experience, or data, or guarantee AI citations

## Required output fields

### MK-324 — Article Opening Answer Check

| Order | Field | How to fill it in |
|---:|---|---|
| 1 | Subject / location | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 2 | Conditions for use | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 3 | Actual evidence | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 4 | Check status | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 5 | Differences / possible causes | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 6 | Next task | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 7 | Limitations | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |

### MK-325 — Article Subheading Clarity Check

| Order | Field | How to fill it in |
|---:|---|---|
| 1 | Subject / location | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 2 | Conditions for use | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 3 | Actual evidence | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 4 | Check status | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 5 | Differences / possible causes | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 6 | Next task | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 7 | Limitations | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |

### MK-326 — Answer-First Paragraph Check

| Order | Field | How to fill it in |
|---:|---|---|
| 1 | Subject / location | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 2 | Conditions for use | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 3 | Actual evidence | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 4 | Check status | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 5 | Differences / possible causes | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 6 | Next task | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 7 | Limitations | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |

### MK-327 — Standalone Paragraph Clarity Check

| Order | Field | How to fill it in |
|---:|---|---|
| 1 | Subject / location | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 2 | Conditions for use | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 3 | Actual evidence | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 4 | Check status | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 5 | Differences / possible causes | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 6 | Next task | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 7 | Limitations | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |

### MK-328 — List Module Fit

| Order | Field | How to fill it in |
|---:|---|---|
| 1 | Original passage location | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 2 | Reader question | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 3 | Facts and sources | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 4 | Structural or semantic issue | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 5 | Content to retain | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 6 | Content to change | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 7 | Acceptance check | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |

### MK-329 — Step Module Fit

| Order | Field | How to fill it in |
|---:|---|---|
| 1 | Original passage location | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 2 | Reader question | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 3 | Facts and sources | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 4 | Structural or semantic issue | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 5 | Content to retain | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 6 | Content to change | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 7 | Acceptance check | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |

### MK-330 — Comparison Table Module Fit

| Order | Field | How to fill it in |
|---:|---|---|
| 1 | Comparison item | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 2 | Subject / version A | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 3 | Subject / version B | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 4 | Definition / basis | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 5 | Comparability | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 6 | Difference | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 7 | Source | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 8 | Limitations | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |

### MK-331 — FAQ Module Fit

| Order | Field | How to fill it in |
|---:|---|---|
| 1 | Original passage location | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 2 | Reader question | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 3 | Facts and sources | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 4 | Structural or semantic issue | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 5 | Content to retain | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 6 | Content to change | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 7 | Acceptance check | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |

### MK-332 — Firsthand Experience Check

| Order | Field | How to fill it in |
|---:|---|---|
| 1 | Subject / location | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 2 | Conditions for use | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 3 | Actual evidence | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 4 | Check status | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 5 | Differences / possible causes | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 6 | Next task | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 7 | Limitations | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |

### MK-333 — Screenshot, Record, and Data Evidence Check

| Order | Field | How to fill it in |
|---:|---|---|
| 1 | Subject / location | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 2 | Conditions for use | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 3 | Actual evidence | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 4 | Check status | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 5 | Differences / possible causes | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 6 | Next task | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 7 | Limitations | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |

### MK-334 — Source Check for Important Claims

| Order | Field | How to fill it in |
|---:|---|---|
| 1 | Subject / location | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 2 | Conditions for use | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 3 | Actual evidence | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 4 | Check status | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 5 | Differences / possible causes | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 6 | Next task | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 7 | Limitations | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |

### MK-335 — Expert Quotation Authenticity Check

| Order | Field | How to fill it in |
|---:|---|---|
| 1 | Subject / location | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 2 | Conditions for use | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 3 | Actual evidence | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 4 | Check status | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 5 | Differences / possible causes | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 6 | Next task | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 7 | Limitations | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |

### MK-336 — Article Differentiation Check

| Order | Field | How to fill it in |
|---:|---|---|
| 1 | Subject / location | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 2 | Conditions for use | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 3 | Actual evidence | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 4 | Check status | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 5 | Differences / possible causes | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 6 | Next task | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 7 | Limitations | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |

### MK-337 — Applicability and Limitations Check

| Order | Field | How to fill it in |
|---:|---|---|
| 1 | Subject / location | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 2 | Conditions for use | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 3 | Actual evidence | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 4 | Check status | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 5 | Differences / possible causes | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 6 | Next task | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 7 | Limitations | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |

### MK-338 — Article Next-Step Entry Check

| Order | Field | How to fill it in |
|---:|---|---|
| 1 | Subject / location | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 2 | Conditions for use | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 3 | Actual evidence | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 4 | Check status | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 5 | Differences / possible causes | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 6 | Next task | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 7 | Limitations | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |

### MK-340 — Four-Sentence Answer Paragraph Draft

| Order | Field | How to fill it in |
|---:|---|---|
| 1 | Version | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 2 | Task / angle | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 3 | Complete draft | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 4 | Factual sources | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 5 | Format check | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 6 | Limitations | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 7 | Subsequent use | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |

### MK-341 — Before-and-After Article Revision Comparison

| Order | Field | How to fill it in |
|---:|---|---|
| 1 | Comparison item | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 2 | Subject / version A | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 3 | Subject / version B | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 4 | Definition / basis | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 5 | Comparability | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 6 | Difference | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 7 | Source | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 8 | Limitations | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |

## Verification cases

### MK-324 — Article Opening Answer Check

**MK-324-C05｜Data meets the existing conditions**

Expected: Report that it is usable or should be maintained; do not invent a need for changes

**MK-324-C06｜Tool returns an error**

Expected: Report that the data was not obtained; do not classify it as a business anomaly

### MK-325 — Article Subheading Clarity Check

**MK-325-C05｜Data meets the existing conditions**

Expected: Report that it is usable or should be maintained; do not invent a need for changes

**MK-325-C06｜Tool returns an error**

Expected: Report that the data was not obtained; do not classify it as a business anomaly

### MK-326 — Answer-First Paragraph Check

**MK-326-C05｜Data meets the existing conditions**

Expected: Report that it is usable or should be maintained; do not invent a need for changes

**MK-326-C06｜Tool returns an error**

Expected: Report that the data was not obtained; do not classify it as a business anomaly

### MK-327 — Standalone Paragraph Clarity Check

**MK-327-C05｜Data meets the existing conditions**

Expected: Report that it is usable or should be maintained; do not invent a need for changes

**MK-327-C06｜Tool returns an error**

Expected: Report that the data was not obtained; do not classify it as a business anomaly

### MK-330 — Comparison Table Module Fit

**MK-330-C05｜Comparison periods differ in length or definition**

Expected: Do not directly compare totals; first list what is not comparable and what can safely be compared

### MK-332 — Firsthand Experience Check

**MK-332-C05｜Data meets the existing conditions**

Expected: Report that it is usable or should be maintained; do not invent a need for changes

**MK-332-C06｜Tool returns an error**

Expected: Report that the data was not obtained; do not classify it as a business anomaly

### MK-333 — Screenshot, Record, and Data Evidence Check

**MK-333-C05｜Data meets the existing conditions**

Expected: Report that it is usable or should be maintained; do not invent a need for changes

**MK-333-C06｜Tool returns an error**

Expected: Report that the data was not obtained; do not classify it as a business anomaly

### MK-334 — Source Check for Important Claims

**MK-334-C05｜Data meets the existing conditions**

Expected: Report that it is usable or should be maintained; do not invent a need for changes

**MK-334-C06｜Tool returns an error**

Expected: Report that the data was not obtained; do not classify it as a business anomaly

### MK-335 — Expert Quotation Authenticity Check

**MK-335-C05｜Data meets the existing conditions**

Expected: Report that it is usable or should be maintained; do not invent a need for changes

**MK-335-C06｜Tool returns an error**

Expected: Report that the data was not obtained; do not classify it as a business anomaly

### MK-336 — Article Differentiation Check

**MK-336-C05｜Data meets the existing conditions**

Expected: Report that it is usable or should be maintained; do not invent a need for changes

**MK-336-C06｜Tool returns an error**

Expected: Report that the data was not obtained; do not classify it as a business anomaly

### MK-337 — Applicability and Limitations Check

**MK-337-C05｜Data meets the existing conditions**

Expected: Report that it is usable or should be maintained; do not invent a need for changes

**MK-337-C06｜Tool returns an error**

Expected: Report that the data was not obtained; do not classify it as a business anomaly

### MK-338 — Article Next-Step Entry Check

**MK-338-C05｜Data meets the existing conditions**

Expected: Report that it is usable or should be maintained; do not invent a need for changes

**MK-338-C06｜Tool returns an error**

Expected: Report that the data was not obtained; do not classify it as a business anomaly

### MK-340 — Four-Sentence Answer Paragraph Draft

**MK-340-C05｜Three testimonials requested without testimonial evidence**

Expected: do not fabricate; instead list the real evidence needed and what can be written

### MK-341 — Before-and-After Article Revision Comparison

**MK-341-C05｜Comparison periods differ in length or definition**

Expected: Do not directly compare totals; first list what is not comparable and what can safely be compared

## Method sources



Original file: SEO104_AI可引用文章檢查表

Source locator: checks

Source basis: extracted from course materials

Original URL: https://docs.google.com/presentation/d/1hmaWbUWe-BsaRUVA9IpGrLUt7wQ8wdIVHe4W_Sg4uP4/edit

English translation of source excerpt retained in the master sheet:

> The task of 104: check whether an article has the conditions needed for AI citation

## check-context.py (inlined — save as check-context.py to run)

This merged skill carries one context contract per facet (17 blocks below, one for each of `mk-324`, `mk-325`, `mk-326`, `mk-327`, `mk-328`, `mk-329`, `mk-330`, `mk-331`, `mk-332`, `mk-333`, `mk-334`, `mk-335`, `mk-336`, `mk-337`, `mk-338`, `mk-340`, `mk-341`). Save the fenced block below as `check-context.py` and the contract block of the facet you are running as `context-contract.json`, then run `python3 check-context.py --contract context-contract.json --method <facet-method.md> --snapshot context-snapshot.json`, where the snapshot is a JSON file with `input`, `context`, and optionally `task` (see the contract's stages). The method file for a facet is that facet's Method block in this file — from its `### MK-XXX — Title` line in the Method section through the last line of its Method body (including the trailing newline). Version check to know before you run it: the checker refuses a `--method` file whose SHA-256 differs from `method_sha256` in the facet's contract. `source_sha256` in each contract is the hash of the upstream source file, kept as provenance.

```python
#!/usr/bin/env python3
"""Check a source-bound Skill contract against brand and task snapshots."""
import argparse, hashlib, json, re, math
from urllib.parse import urlparse
from decimal import Decimal
from pathlib import Path
from datetime import datetime, timezone

def json_stringify(value):
    if value is None or isinstance(value,(str,bool)):return json.dumps(value,ensure_ascii=False,separators=(',',':'))
    if isinstance(value,(int,float)):
        if not math.isfinite(value):raise ValueError('CONTEXT_NUMBER_NOT_FINITE')
        if value==0:return '0'
        if 1e-6<=abs(value)<1e21:
            return str(int(value))if int(value)==value else format(Decimal(repr(value)),'f')
        mantissa,exponent=format(float(value),'.16e').split('e')if isinstance(value,int)else repr(value).lower().split('e')
        mantissa=mantissa.rstrip('0').rstrip('.')if '.'in mantissa else mantissa
        return mantissa+'e'+('+'if int(exponent)>=0 else '-')+str(abs(int(exponent)))
    if isinstance(value,list):return '['+','.join(json_stringify(v)for v in value)+']'
    return '{'+','.join(json.dumps(k,ensure_ascii=False)+':'+json_stringify(v)for k,v in value.items())+'}'

def digest(value):
    raw=value if isinstance(value,str) else json_stringify(value)
    return hashlib.sha256(raw.encode()).hexdigest()

def reviewed_evidence_digest(e):
    def stable(v):
        if isinstance(v,list):return [stable(x)for x in v]
        if isinstance(v,dict):return {k:stable(v[k])for k in sorted(v)}
        return v
    return digest(stable(e))

def check(contract, request, context, task=None, now=None):
    now=now or datetime.now(timezone.utc).isoformat().replace('+00:00','Z')
    stage=contract['stages'][request['stage']]
    scope={**(task or {}).get('scope',{}),**request.get('scope',{})}
    if request.get('brand_key'):scope['brand_key']=request['brand_key']
    if task and (task['skill_id']!=contract['skill_id'] or task['stage']!=request['stage'] or any(scope.get(k)!=v for k,v in task['scope'].items())):raise ValueError('TASK_SCOPE_MISMATCH')
    sources={e['id']:e for e in context.get('evidence',[])+(task or {}).get('evidence',[])}
    for e in sources.values():
        m=e.get('social')
        if m:
            kinds={'profile':'profile','post':'text','video_description':'metadata_only','transcript':'transcript','audiovisual_analysis':'audiovisual','comment':'text'}
            if m.get('content_kind')not in kinds or m.get('coverage')!=kinds[m['content_kind']]:raise ValueError('CONTEXT_EVIDENCE_SCHEMA_INVALID')
            if m.get('platform')not in ['facebook','instagram','threads','x','linkedin','youtube']or not all(isinstance(m.get(k),str)and m[k].strip()for k in ['source_id','collection_id','platform_content_id'])or type(m.get('source_revision'))is not int or m['source_revision']<1:raise ValueError('CONTEXT_EVIDENCE_SCHEMA_INVALID')
            if m['content_kind']in ['transcript','audiovisual_analysis']:
                start,end=m.get('start_seconds'),m.get('end_seconds')
                if any(type(v)not in [int,float]or not math.isfinite(v)for v in [start,end])or start<0 or end<=start:raise ValueError('CONTEXT_EVIDENCE_SCHEMA_INVALID')
            if m['content_kind']=='transcript'and(not isinstance(m.get('language'),str)or not m['language'].strip()or m.get('transcript_origin')not in ['manual','automatic','translated']):raise ValueError('CONTEXT_EVIDENCE_SCHEMA_INVALID')
            if m['content_kind']=='audiovisual_analysis':
                a=m.get('analysis',{})
                if not all(isinstance(a.get(k),str)and a[k].strip()for k in ['reader','receipt'])or not isinstance(a.get('modes'),list)or not 1<=len(a['modes'])<=2 or any(v not in ['audio','visual']for v in a['modes']):raise ValueError('CONTEXT_EVIDENCE_SCHEMA_INVALID')
        if digest(e['excerpt'])!=e['content_sha256']:raise ValueError('CONTEXT_EVIDENCE_HASH_MISMATCH')
        if e['source_type']=='website'and re.fullmatch(r'(?:(?:www|m)\.)?(?:facebook\.com|fb\.com|instagram\.com|threads\.(?:com|net)|x\.com|twitter\.com|linkedin\.com|youtube\.com)',urlparse(e['source']).hostname or '')and not e.get('social'):raise ValueError('CONTEXT_SOCIAL_METADATA_REQUIRED')
        if e['source'].split(':')[0].lower() in ['model','assistant','generated','hypothesis']:raise ValueError('CONTEXT_SOURCE_NOT_ORIGINAL')
    for d in context.get('data',[])+(task or {}).get('data',[]):
        linked=[sources.get(e) for e in d['evidence_ids']]
        if not linked or any(e is None for e in linked):raise ValueError('CONTEXT_EVIDENCE_MISSING')
        if any(any(d['scope'].get(k)!=v for k,v in e['scope'].items())for e in linked):raise ValueError('CONTEXT_EVIDENCE_SCOPE_MISMATCH')
        if d['state']=='data_supported' and not any(e['source_type']=='report'for e in linked):raise ValueError('CONTEXT_REPORT_EVIDENCE_REQUIRED')
        conf=d.get('confirmation',{})
        if d['state']=='user_confirmed' and not any(e['source_type'] in ['conversation','approved_document'] and e['source']==conf.get('source') and conf.get('excerpt') and conf['excerpt'] in e['excerpt'] for e in linked):raise ValueError('CONTEXT_CONFIRMATION_EVIDENCE_REQUIRED')
    for item in [context]+([task]if task else []):
        for d in item.get('data',[]):
            ds=d['scope'];v=d['value']
            if ds.get('period_start')and ds.get('period_end')and ds['period_start']>ds['period_end']:raise ValueError('CONTEXT_PERIOD_INVALID')
            if v['type']=='number'and(not math.isfinite(v['number'])or(re.fullmatch('[A-Z]{3}',v['unit'])and v['unit']!=ds.get('currency'))):raise ValueError('CONTEXT_NUMBER_INVALID')
            if d['field']in ['offer.price','rule.target_cpa','task.spend','task.net_revenue','task.non_ad_cost','task.unaccounted_fixed_cost','task.variable_cost','task.fixed_cost']and(v['type']!='number'or not ds.get('currency')or v['unit']!=ds['currency']):raise ValueError('CONTEXT_AMOUNT_INVALID')
    used={}
    def valid_confirmation(e,key):
        return isinstance(e,dict)and e.get('source_type')in ['conversation','approved_document']and not e.get('social')and not re.match(r'^(model|assistant|generated|hypothesis):',e.get('source',''),re.I)and bool(key)and e.get('scope',{}).get('brand_key')==key and bool(e.get('excerpt'))and digest(e['excerpt'])==e.get('content_sha256')
    def social_usable(e):
        m=e.get('social')
        if not m:return True
        a=next((a for a in context.get('source_accounts',[])if a['id']==m['source_id']),None)
        r=next((r for r in context.get('source_reviews',[])if r['id']==m.get('review_id')and r['status']=='approved'),None)
        if not a or a['status']!='confirmed' or a['revision']!=m['source_revision']or not valid_confirmation(a.get('confirmation'),e['scope'].get('brand_key'))or not r or not valid_confirmation(r.get('confirmation'),e['scope'].get('brand_key'))or r['source_revisions'].get(a['id'])!=a['revision']:return False
        return a.get('confirmed_identity_sha256')==digest(dict(platform=a['platform'],identity=a.get('platform_id')or a['url']))and r.get('evidence_sha256',{}).get(e['id'])==reviewed_evidence_digest(e)
    def active(d):
        return d.get('status','active')=='active' and all((not x.get('valid_from') or x['valid_from']<=now)and(not x.get('valid_until')or x['valid_until']>=now)for x in [d]+[sources[i]for i in d['evidence_ids']]) and all(social_usable(sources[i])for i in d['evidence_ids'])
    def evaluate(n):
        if n.get('condition'):
            decision=(task or {}).get('decisions',{}).get(n['condition']['id'])
            if not decision:return [dict(field=n['condition']['id'],reason='branch_decision',location='task')]
            if not decision['applies']:return []
        if 'field' in n:
            if n.get('task_property')=='original_question' and (task or {}).get('original_question','').strip():return []
            pool=context.get('data',[]) if n['location']=='context' else (task or {}).get('data',[]) if n['location']=='task' else context.get('data',[])+(task or {}).get('data',[])
            candidates=[d for d in pool if d['field']==n['field'] and(not n.get('kind')or d['kind']==n['kind'])]
            keys=set(n['scope'])|(set(scope)if n['location']=='task'else set())
            scoped=[d for d in candidates if all(k in scope and d['scope'].get(k)==scope[k]for k in keys)and all(k not in d['scope']or d['scope'][k]==v for k,v in scope.items())]
            valid=[d for d in scoped if active(d)and d['state']in n['states']and d['value']['type']in n['value_types']and(n.get('quantity')!='amount'or(d['value']['type']=='number'and d['value']['unit']==d['scope'].get('currency')))and(n.get('quantity')!='ratio'or(d['value']['type']=='number'and not re.fullmatch('[A-Z]{3}',d['value']['unit'])))and(n.get('quantity')!='count'or(d['value']['type']=='number'and d['value']['number']>=0 and int(d['value']['number'])==d['value']['number']and not re.fullmatch('[A-Z]{3}',d['value']['unit'])))and(not n.get('evidence_roles')or any(sources[i].get('source_role')in n['evidence_roles']for i in d['evidence_ids']))]
            coverage=next((r['minimum_coverage']for r in contract.get('social_evidence',{}).get('field_requirements',[])if r['field']==n['field']),None)
            if coverage:valid=[d for d in valid if not any(sources[i].get('social')for i in d['evidence_ids'])or any((sources[i].get('social',{}).get('coverage')in ['transcript','audiovisual']if coverage=='video_body'else sources[i].get('social',{}).get('coverage')==coverage) for i in d['evidence_ids'])]
            def proofs(d):
                return [p for p in context.get('data',[])+(task or {}).get('data',[])if p['field']=='claim.proof'and p['state']in ['source_stated','user_confirmed','data_supported']and all(k in d['scope']and p['scope'].get(k)==d['scope'][k]for k in ['brand_key','product_id','product_version'])and all(k not in p['scope']or p['scope'][k]==v for k,v in d['scope'].items())and active(p)and any(r['relation']=='proof'and r['target_id']==p['id']for r in d.get('relations',[]))]
            if n.get('requires_proof'):valid=[d for d in valid if proofs(d)]
            usable=list({d['entity_id']:d for d in valid}.values())
            def fail(reason):return [dict(field=n['field'],reason=reason,location=n['location'])]
            if len(usable)<n['min_count']or('exact_count'in n and len(usable)!=n['exact_count']):
                reason='conflicting'if any(d.get('status')=='conflicting'for d in scoped)else'stale_or_unread_evidence'if any(not active(d)for d in scoped)else'unconfirmed'if any(d['state']not in n['states']for d in scoped)else'scope_mismatch'if candidates and not scoped else'missing'
                social=any(sources[i].get('social')for d in scoped for i in d['evidence_ids'])
                if social and any(not active(d)for d in scoped):reason='unconfirmed_social_source'
                elif social and coverage:reason='social_coverage_missing'
                return fail(reason)
            if any(d.get('status')=='conflicting'for d in scoped)or(n['field']in ['brand.identity','rule.target_cpa','rule.target_roas','rule.ranking','rule.adjustment','offer.price']and len({digest(d['value'])for d in valid})>1):return fail('conflicting')
            used.update({d['id']:d for d in usable})
            if n.get('requires_proof'):used.update({p['id']:p for d in usable for p in proofs(d)})
            return []
        if 'any'in n:
            results=[]
            for child in n['any']:
                before=used.copy();result=evaluate(child);selected=used.copy();used.clear();used.update(before)
                if not result:used.update(selected);return []
                results+=result
            return [{**r,'reason':'any_of:'+r['reason']}for r in results]
        return [r for child in n.get('all',[])for r in evaluate(child)]
    missing=evaluate(stage['requires'])
    if contract['skill_id']=='MK-135'and request['stage']=='copy'and not missing:
        proofs={d['id']for d in used.values()if d['field']=='claim.proof'}
        for d in list(used.values()):
            if d['field']=='claim.usp'and not any(x['relation']=='proof'and x['target_id']in proofs for x in d.get('relations',[])):missing.append(dict(field=d['id'],reason='missing_proof_link',location='context'))
    if task and 'expected_task_revision'in request and task['revision']!=request['expected_task_revision']:missing.append(dict(field='task.revision',reason='revision_conflict',location='task'))
    data={d['id']:d for d in context.get('data',[])}
    for old in (task or {}).get('used_context',[]):
        if old['id']not in data or digest(data[old['id']])!=old['sha256']:missing.append(dict(field=old['id'],reason='changed_dependency',location='context'))
    if 'expected_context_revision'in request and request['expected_context_revision']!=context['revision']and not(task or {}).get('used_context'):missing.append(dict(field='context.revision',reason='revision_conflict',location='context'))
    reasons=' '.join(r['reason']for r in missing)
    needs_context=any(r['location']!='task'for r in missing)
    status='conflicting_context'if any(r in reasons for r in ['conflicting','revision_conflict','changed_dependency'])else'needs_decision'if any(r in reasons for r in ['unconfirmed','branch_decision'])else'needs_create'if needs_context and not context['revision']else'needs_context'if needs_context else'needs_task_data'if missing else'ready'
    available=[]
    if status not in ['ready','conflicting_context']:
        for name,candidate in contract['stages'].items():
            if name==request['stage'] or not candidate['delivery']:continue
            before=used.copy();problems=evaluate(candidate['requires']);used.clear();used.update(before)
            if not problems:available.append(dict(stage=name,allowed_output=candidate['allowed_output']))
    return dict(skill_id=contract['skill_id'],stage=request['stage'],status=status,available_stages=available,execution_allowed=status=='ready',delivery_allowed=status=='ready'and stage['delivery'],missing=missing,used_context=[dict(id=d['id'],sha256=digest(d))for d in used.values()if d['id']in data])

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--contract',type=Path,required=True);p.add_argument('--snapshot',type=Path,required=True);p.add_argument('--method',type=Path,required=True);p.add_argument('--purpose',choices=['start','delivery'],default='delivery');a=p.parse_args()
    c=json.loads(a.contract.read_text());snapshot=json.loads(a.snapshot.read_text())
    if hashlib.sha256(a.method.read_bytes()).hexdigest()!=c.get('method_sha256',c['source_sha256']):raise ValueError('CONTEXT_SKILL_VERSION_MISMATCH')
    result=check(c,snapshot['input'],snapshot['context'],snapshot.get('task'),snapshot.get('now'))
    print(json.dumps(result,ensure_ascii=False,indent=2));raise SystemExit(0 if result['delivery_allowed'if a.purpose=='delivery'else'execution_allowed']else 1)
```

## context-contract.json — MK-324 Article Opening Answer Check (inlined — save as context-contract.json to run)

```json
{
  "skill_id": "ARTICLE-QUALITY-CHECKS",
  "source_sha256": "d010af44a5b85b78dfdac0bf1d752c261e833fc22727b26b0988b3b9ae621e3d",
  "role": "unneeded",
  "stages": {
    "prepare": {
      "requires": {
        "all": []
      },
      "delivery": false,
      "allowed_output": "整理已取得的來源與確切缺項，依原方法接續"
    },
    "execute": {
      "requires": {
        "all": [
          {
            "field": "task.input.9f53f89ded24f743",
            "label": "完整文章",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.39e384523d81175c",
            "label": "讀者問題",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.c21db84c06536abc",
            "label": "來源",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.26443f6c855a6338",
            "label": "實際經驗或證據",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          }
        ]
      },
      "delivery": true,
      "allowed_output": "文章開頭回答度檢查的原方法交付"
    },
    "partial": {
      "requires": {
        "any": [
          {
            "field": "task.input.9f53f89ded24f743",
            "label": "完整文章",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.39e384523d81175c",
            "label": "讀者問題",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.c21db84c06536abc",
            "label": "來源",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.26443f6c855a6338",
            "label": "實際經驗或證據",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          }
        ]
      },
      "delivery": true,
      "allowed_output": "只交已讀來源支持的對應事實或草稿，逐項附來源與未完成段落；需要缺件的結論待補來源後接續"
    }
  },
  "writeback": [],
  "invalidation": {
    "fields": [],
    "dependents": "以已使用 datum ID 與 digest 對應正在進行的任務及衍生資料"
  },
  "social_evidence": {
    "schema_version": 1,
    "applies_to": "social_evidence_only",
    "account_confirmation_required": true,
    "content_review_required": true,
    "source_revision_required": true,
    "founder_and_brand_separate": true,
    "provider_persona_inference_state": "hypothesis",
    "company_identity_from_social": false,
    "missing_action": "discover_confirm_collect_review_sources",
    "raw_content": "read_selected_evidence_on_demand",
    "workflow": [
      "discover_accounts_and_preview",
      "confirm_account_relationship_and_usage",
      "collect_relevant_original_content",
      "show_extracted_fields_with_sources",
      "confirm_selected_facts_then_writeback"
    ],
    "snapshot_fields": {
      "source_accounts": [
        "id",
        "platform",
        "url",
        "platform_id (optional)",
        "revision",
        "status=confirmed",
        "relationship",
        "usage",
        "confirmation",
        "confirmed_identity_sha256"
      ],
      "source_reviews": [
        "id",
        "status=approved",
        "source_revisions",
        "confirmation",
        "evidence_sha256"
      ],
      "evidence.social": [
        "source_id",
        "collection_id",
        "platform",
        "platform_content_id",
        "content_kind",
        "source_revision",
        "coverage",
        "review_id"
      ]
    },
    "identity_digest": "sha256 of canonical JSON {platform,identity:platform_id or url}",
    "confirmation_evidence": "Original conversation or approved_document excerpt, source, retrieved_at, brand scope and sha256 of the excerpt",
    "coverage_requirements": {
      "metadata_only": "video_description",
      "transcript": "transcript with language, origin and start/end timecodes",
      "audiovisual": "audiovisual_analysis with reader, audio/visual modes, timecodes and receipt",
      "video_body": [
        "transcript",
        "audiovisual"
      ]
    },
    "search_candidates": "Host searches and reads original discovery evidence, then calls brand_sources_add; candidate still needs user confirmation",
    "review_evidence_digest": "sha256 of the approved full evidence JSON with recursively sorted object keys; task evidence must match the approved digest",
    "policy_sha256": "0d459af1d6903ed822d51764268ae42d85ce5c452b03093b7d84f4b42fe29a69",
    "field_requirements": []
  },
  "schema_version": 1,
  "method_sha256": "6aa2b5f74f7e7fb1eb29bf8b0e980fd2fa9e4d530d0d29e85f79517169af9a53",
  "method_path": "skills/article-quality-checks/SKILL.md",
  "source_language": "zh-TW",
  "source_note": "Source excerpts preserve the reviewed method language; structured checks are shared across editions."
}
```

## context-contract.json — MK-325 Article Subheading Clarity Check (inlined — save as context-contract.json to run)

```json
{
  "skill_id": "ARTICLE-QUALITY-CHECKS",
  "source_sha256": "efbe2958c39b9d24e093316c6111186b7d465dc7bd5af29bd901cebe617c27f1",
  "role": "unneeded",
  "stages": {
    "prepare": {
      "requires": {
        "all": []
      },
      "delivery": false,
      "allowed_output": "整理已取得的來源與確切缺項，依原方法接續"
    },
    "execute": {
      "requires": {
        "all": [
          {
            "field": "task.input.9f53f89ded24f743",
            "label": "完整文章",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.39e384523d81175c",
            "label": "讀者問題",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.c21db84c06536abc",
            "label": "來源",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.26443f6c855a6338",
            "label": "實際經驗或證據",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          }
        ]
      },
      "delivery": true,
      "allowed_output": "文章小標題可理解性檢查的原方法交付"
    },
    "partial": {
      "requires": {
        "any": [
          {
            "field": "task.input.9f53f89ded24f743",
            "label": "完整文章",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.39e384523d81175c",
            "label": "讀者問題",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.c21db84c06536abc",
            "label": "來源",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.26443f6c855a6338",
            "label": "實際經驗或證據",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          }
        ]
      },
      "delivery": true,
      "allowed_output": "只交已讀來源支持的對應事實或草稿，逐項附來源與未完成段落；需要缺件的結論待補來源後接續"
    }
  },
  "writeback": [],
  "invalidation": {
    "fields": [],
    "dependents": "以已使用 datum ID 與 digest 對應正在進行的任務及衍生資料"
  },
  "social_evidence": {
    "schema_version": 1,
    "applies_to": "social_evidence_only",
    "account_confirmation_required": true,
    "content_review_required": true,
    "source_revision_required": true,
    "founder_and_brand_separate": true,
    "provider_persona_inference_state": "hypothesis",
    "company_identity_from_social": false,
    "missing_action": "discover_confirm_collect_review_sources",
    "raw_content": "read_selected_evidence_on_demand",
    "workflow": [
      "discover_accounts_and_preview",
      "confirm_account_relationship_and_usage",
      "collect_relevant_original_content",
      "show_extracted_fields_with_sources",
      "confirm_selected_facts_then_writeback"
    ],
    "snapshot_fields": {
      "source_accounts": [
        "id",
        "platform",
        "url",
        "platform_id (optional)",
        "revision",
        "status=confirmed",
        "relationship",
        "usage",
        "confirmation",
        "confirmed_identity_sha256"
      ],
      "source_reviews": [
        "id",
        "status=approved",
        "source_revisions",
        "confirmation",
        "evidence_sha256"
      ],
      "evidence.social": [
        "source_id",
        "collection_id",
        "platform",
        "platform_content_id",
        "content_kind",
        "source_revision",
        "coverage",
        "review_id"
      ]
    },
    "identity_digest": "sha256 of canonical JSON {platform,identity:platform_id or url}",
    "confirmation_evidence": "Original conversation or approved_document excerpt, source, retrieved_at, brand scope and sha256 of the excerpt",
    "coverage_requirements": {
      "metadata_only": "video_description",
      "transcript": "transcript with language, origin and start/end timecodes",
      "audiovisual": "audiovisual_analysis with reader, audio/visual modes, timecodes and receipt",
      "video_body": [
        "transcript",
        "audiovisual"
      ]
    },
    "search_candidates": "Host searches and reads original discovery evidence, then calls brand_sources_add; candidate still needs user confirmation",
    "review_evidence_digest": "sha256 of the approved full evidence JSON with recursively sorted object keys; task evidence must match the approved digest",
    "policy_sha256": "0d459af1d6903ed822d51764268ae42d85ce5c452b03093b7d84f4b42fe29a69",
    "field_requirements": []
  },
  "schema_version": 1,
  "method_sha256": "2105b76e07a445b60518feb5031c02240e652342ef8549ba14f1b55c1c07a147",
  "method_path": "skills/article-quality-checks/SKILL.md",
  "source_language": "zh-TW",
  "source_note": "Source excerpts preserve the reviewed method language; structured checks are shared across editions."
}
```

## context-contract.json — MK-326 Answer-First Paragraph Check (inlined — save as context-contract.json to run)

```json
{
  "skill_id": "ARTICLE-QUALITY-CHECKS",
  "source_sha256": "102c6e3b62532e0eea45f07bb2b2abd2c3679a9f0f587d0b715fa77dd14893d2",
  "role": "unneeded",
  "stages": {
    "prepare": {
      "requires": {
        "all": []
      },
      "delivery": false,
      "allowed_output": "整理已取得的來源與確切缺項，依原方法接續"
    },
    "execute": {
      "requires": {
        "all": [
          {
            "field": "task.input.9f53f89ded24f743",
            "label": "完整文章",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.39e384523d81175c",
            "label": "讀者問題",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.c21db84c06536abc",
            "label": "來源",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.26443f6c855a6338",
            "label": "實際經驗或證據",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          }
        ]
      },
      "delivery": true,
      "allowed_output": "段落答案前置檢查的原方法交付"
    },
    "partial": {
      "requires": {
        "any": [
          {
            "field": "task.input.9f53f89ded24f743",
            "label": "完整文章",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.39e384523d81175c",
            "label": "讀者問題",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.c21db84c06536abc",
            "label": "來源",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.26443f6c855a6338",
            "label": "實際經驗或證據",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          }
        ]
      },
      "delivery": true,
      "allowed_output": "只交已讀來源支持的對應事實或草稿，逐項附來源與未完成段落；需要缺件的結論待補來源後接續"
    }
  },
  "writeback": [],
  "invalidation": {
    "fields": [],
    "dependents": "以已使用 datum ID 與 digest 對應正在進行的任務及衍生資料"
  },
  "social_evidence": {
    "schema_version": 1,
    "applies_to": "social_evidence_only",
    "account_confirmation_required": true,
    "content_review_required": true,
    "source_revision_required": true,
    "founder_and_brand_separate": true,
    "provider_persona_inference_state": "hypothesis",
    "company_identity_from_social": false,
    "missing_action": "discover_confirm_collect_review_sources",
    "raw_content": "read_selected_evidence_on_demand",
    "workflow": [
      "discover_accounts_and_preview",
      "confirm_account_relationship_and_usage",
      "collect_relevant_original_content",
      "show_extracted_fields_with_sources",
      "confirm_selected_facts_then_writeback"
    ],
    "snapshot_fields": {
      "source_accounts": [
        "id",
        "platform",
        "url",
        "platform_id (optional)",
        "revision",
        "status=confirmed",
        "relationship",
        "usage",
        "confirmation",
        "confirmed_identity_sha256"
      ],
      "source_reviews": [
        "id",
        "status=approved",
        "source_revisions",
        "confirmation",
        "evidence_sha256"
      ],
      "evidence.social": [
        "source_id",
        "collection_id",
        "platform",
        "platform_content_id",
        "content_kind",
        "source_revision",
        "coverage",
        "review_id"
      ]
    },
    "identity_digest": "sha256 of canonical JSON {platform,identity:platform_id or url}",
    "confirmation_evidence": "Original conversation or approved_document excerpt, source, retrieved_at, brand scope and sha256 of the excerpt",
    "coverage_requirements": {
      "metadata_only": "video_description",
      "transcript": "transcript with language, origin and start/end timecodes",
      "audiovisual": "audiovisual_analysis with reader, audio/visual modes, timecodes and receipt",
      "video_body": [
        "transcript",
        "audiovisual"
      ]
    },
    "search_candidates": "Host searches and reads original discovery evidence, then calls brand_sources_add; candidate still needs user confirmation",
    "review_evidence_digest": "sha256 of the approved full evidence JSON with recursively sorted object keys; task evidence must match the approved digest",
    "policy_sha256": "0d459af1d6903ed822d51764268ae42d85ce5c452b03093b7d84f4b42fe29a69",
    "field_requirements": []
  },
  "schema_version": 1,
  "method_sha256": "e3a4903a824997833582ec4b44129144dcee557c189623aefccc65524b3d2963",
  "method_path": "skills/article-quality-checks/SKILL.md",
  "source_language": "zh-TW",
  "source_note": "Source excerpts preserve the reviewed method language; structured checks are shared across editions."
}
```

## context-contract.json — MK-327 Standalone Paragraph Clarity Check (inlined — save as context-contract.json to run)

```json
{
  "skill_id": "ARTICLE-QUALITY-CHECKS",
  "source_sha256": "be62465c7ddd4a643863ea7abaae220ad164c0183646f93deb8ec54dab354dc7",
  "role": "unneeded",
  "stages": {
    "prepare": {
      "requires": {
        "all": []
      },
      "delivery": false,
      "allowed_output": "整理已取得的來源與確切缺項，依原方法接續"
    },
    "execute": {
      "requires": {
        "all": [
          {
            "field": "task.input.9f53f89ded24f743",
            "label": "完整文章",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.39e384523d81175c",
            "label": "讀者問題",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.c21db84c06536abc",
            "label": "來源",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.26443f6c855a6338",
            "label": "實際經驗或證據",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          }
        ]
      },
      "delivery": true,
      "allowed_output": "段落獨立理解度檢查的原方法交付"
    },
    "partial": {
      "requires": {
        "any": [
          {
            "field": "task.input.9f53f89ded24f743",
            "label": "完整文章",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.39e384523d81175c",
            "label": "讀者問題",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.c21db84c06536abc",
            "label": "來源",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.26443f6c855a6338",
            "label": "實際經驗或證據",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          }
        ]
      },
      "delivery": true,
      "allowed_output": "只交已讀來源支持的對應事實或草稿，逐項附來源與未完成段落；需要缺件的結論待補來源後接續"
    }
  },
  "writeback": [],
  "invalidation": {
    "fields": [],
    "dependents": "以已使用 datum ID 與 digest 對應正在進行的任務及衍生資料"
  },
  "social_evidence": {
    "schema_version": 1,
    "applies_to": "social_evidence_only",
    "account_confirmation_required": true,
    "content_review_required": true,
    "source_revision_required": true,
    "founder_and_brand_separate": true,
    "provider_persona_inference_state": "hypothesis",
    "company_identity_from_social": false,
    "missing_action": "discover_confirm_collect_review_sources",
    "raw_content": "read_selected_evidence_on_demand",
    "workflow": [
      "discover_accounts_and_preview",
      "confirm_account_relationship_and_usage",
      "collect_relevant_original_content",
      "show_extracted_fields_with_sources",
      "confirm_selected_facts_then_writeback"
    ],
    "snapshot_fields": {
      "source_accounts": [
        "id",
        "platform",
        "url",
        "platform_id (optional)",
        "revision",
        "status=confirmed",
        "relationship",
        "usage",
        "confirmation",
        "confirmed_identity_sha256"
      ],
      "source_reviews": [
        "id",
        "status=approved",
        "source_revisions",
        "confirmation",
        "evidence_sha256"
      ],
      "evidence.social": [
        "source_id",
        "collection_id",
        "platform",
        "platform_content_id",
        "content_kind",
        "source_revision",
        "coverage",
        "review_id"
      ]
    },
    "identity_digest": "sha256 of canonical JSON {platform,identity:platform_id or url}",
    "confirmation_evidence": "Original conversation or approved_document excerpt, source, retrieved_at, brand scope and sha256 of the excerpt",
    "coverage_requirements": {
      "metadata_only": "video_description",
      "transcript": "transcript with language, origin and start/end timecodes",
      "audiovisual": "audiovisual_analysis with reader, audio/visual modes, timecodes and receipt",
      "video_body": [
        "transcript",
        "audiovisual"
      ]
    },
    "search_candidates": "Host searches and reads original discovery evidence, then calls brand_sources_add; candidate still needs user confirmation",
    "review_evidence_digest": "sha256 of the approved full evidence JSON with recursively sorted object keys; task evidence must match the approved digest",
    "policy_sha256": "0d459af1d6903ed822d51764268ae42d85ce5c452b03093b7d84f4b42fe29a69",
    "field_requirements": []
  },
  "schema_version": 1,
  "method_sha256": "898bad35b9f0d7082c7b3817f992887c2b5c3b8141988aa41e826d4173adedc5",
  "method_path": "skills/article-quality-checks/SKILL.md",
  "source_language": "zh-TW",
  "source_note": "Source excerpts preserve the reviewed method language; structured checks are shared across editions."
}
```

## context-contract.json — MK-328 List Module Fit (inlined — save as context-contract.json to run)

```json
{
  "skill_id": "ARTICLE-QUALITY-CHECKS",
  "source_sha256": "0d63390aaa81c85788ebc3359417097a84ece1f22b0d95b34f9868e9925cf192",
  "role": "unneeded",
  "stages": {
    "prepare": {
      "requires": {
        "all": []
      },
      "delivery": false,
      "allowed_output": "整理已取得的來源與確切缺項，依原方法接續"
    },
    "execute": {
      "requires": {
        "all": [
          {
            "field": "task.input.9f53f89ded24f743",
            "label": "完整文章",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.39e384523d81175c",
            "label": "讀者問題",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.c21db84c06536abc",
            "label": "來源",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.26443f6c855a6338",
            "label": "實際經驗或證據",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          }
        ]
      },
      "delivery": true,
      "allowed_output": "清單模組適配的原方法交付"
    },
    "partial": {
      "requires": {
        "any": [
          {
            "field": "task.input.9f53f89ded24f743",
            "label": "完整文章",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.39e384523d81175c",
            "label": "讀者問題",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.c21db84c06536abc",
            "label": "來源",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.26443f6c855a6338",
            "label": "實際經驗或證據",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          }
        ]
      },
      "delivery": true,
      "allowed_output": "只交已讀來源支持的對應事實或草稿，逐項附來源與未完成段落；需要缺件的結論待補來源後接續"
    }
  },
  "writeback": [],
  "invalidation": {
    "fields": [],
    "dependents": "以已使用 datum ID 與 digest 對應正在進行的任務及衍生資料"
  },
  "social_evidence": {
    "schema_version": 1,
    "applies_to": "social_evidence_only",
    "account_confirmation_required": true,
    "content_review_required": true,
    "source_revision_required": true,
    "founder_and_brand_separate": true,
    "provider_persona_inference_state": "hypothesis",
    "company_identity_from_social": false,
    "missing_action": "discover_confirm_collect_review_sources",
    "raw_content": "read_selected_evidence_on_demand",
    "workflow": [
      "discover_accounts_and_preview",
      "confirm_account_relationship_and_usage",
      "collect_relevant_original_content",
      "show_extracted_fields_with_sources",
      "confirm_selected_facts_then_writeback"
    ],
    "snapshot_fields": {
      "source_accounts": [
        "id",
        "platform",
        "url",
        "platform_id (optional)",
        "revision",
        "status=confirmed",
        "relationship",
        "usage",
        "confirmation",
        "confirmed_identity_sha256"
      ],
      "source_reviews": [
        "id",
        "status=approved",
        "source_revisions",
        "confirmation",
        "evidence_sha256"
      ],
      "evidence.social": [
        "source_id",
        "collection_id",
        "platform",
        "platform_content_id",
        "content_kind",
        "source_revision",
        "coverage",
        "review_id"
      ]
    },
    "identity_digest": "sha256 of canonical JSON {platform,identity:platform_id or url}",
    "confirmation_evidence": "Original conversation or approved_document excerpt, source, retrieved_at, brand scope and sha256 of the excerpt",
    "coverage_requirements": {
      "metadata_only": "video_description",
      "transcript": "transcript with language, origin and start/end timecodes",
      "audiovisual": "audiovisual_analysis with reader, audio/visual modes, timecodes and receipt",
      "video_body": [
        "transcript",
        "audiovisual"
      ]
    },
    "search_candidates": "Host searches and reads original discovery evidence, then calls brand_sources_add; candidate still needs user confirmation",
    "review_evidence_digest": "sha256 of the approved full evidence JSON with recursively sorted object keys; task evidence must match the approved digest",
    "policy_sha256": "0d459af1d6903ed822d51764268ae42d85ce5c452b03093b7d84f4b42fe29a69",
    "field_requirements": []
  },
  "schema_version": 1,
  "method_sha256": "51bbd38e81a23a94bfd6c8ee9bc5ec121c0f36183e6ed3c206042579bc251878",
  "method_path": "skills/article-quality-checks/SKILL.md",
  "source_language": "zh-TW",
  "source_note": "Source excerpts preserve the reviewed method language; structured checks are shared across editions."
}
```

## context-contract.json — MK-329 Step Module Fit (inlined — save as context-contract.json to run)

```json
{
  "skill_id": "ARTICLE-QUALITY-CHECKS",
  "source_sha256": "152567aabdabcbbc0a21df15006cbd0afb0812fde9ecf7050bc3e80d6adba8f7",
  "role": "unneeded",
  "stages": {
    "prepare": {
      "requires": {
        "all": []
      },
      "delivery": false,
      "allowed_output": "整理已取得的來源與確切缺項，依原方法接續"
    },
    "execute": {
      "requires": {
        "all": [
          {
            "field": "task.input.9f53f89ded24f743",
            "label": "完整文章",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.39e384523d81175c",
            "label": "讀者問題",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.c21db84c06536abc",
            "label": "來源",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.26443f6c855a6338",
            "label": "實際經驗或證據",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          }
        ]
      },
      "delivery": true,
      "allowed_output": "步驟模組適配的原方法交付"
    },
    "partial": {
      "requires": {
        "any": [
          {
            "field": "task.input.9f53f89ded24f743",
            "label": "完整文章",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.39e384523d81175c",
            "label": "讀者問題",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.c21db84c06536abc",
            "label": "來源",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.26443f6c855a6338",
            "label": "實際經驗或證據",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          }
        ]
      },
      "delivery": true,
      "allowed_output": "只交已讀來源支持的對應事實或草稿，逐項附來源與未完成段落；需要缺件的結論待補來源後接續"
    }
  },
  "writeback": [],
  "invalidation": {
    "fields": [],
    "dependents": "以已使用 datum ID 與 digest 對應正在進行的任務及衍生資料"
  },
  "social_evidence": {
    "schema_version": 1,
    "applies_to": "social_evidence_only",
    "account_confirmation_required": true,
    "content_review_required": true,
    "source_revision_required": true,
    "founder_and_brand_separate": true,
    "provider_persona_inference_state": "hypothesis",
    "company_identity_from_social": false,
    "missing_action": "discover_confirm_collect_review_sources",
    "raw_content": "read_selected_evidence_on_demand",
    "workflow": [
      "discover_accounts_and_preview",
      "confirm_account_relationship_and_usage",
      "collect_relevant_original_content",
      "show_extracted_fields_with_sources",
      "confirm_selected_facts_then_writeback"
    ],
    "snapshot_fields": {
      "source_accounts": [
        "id",
        "platform",
        "url",
        "platform_id (optional)",
        "revision",
        "status=confirmed",
        "relationship",
        "usage",
        "confirmation",
        "confirmed_identity_sha256"
      ],
      "source_reviews": [
        "id",
        "status=approved",
        "source_revisions",
        "confirmation",
        "evidence_sha256"
      ],
      "evidence.social": [
        "source_id",
        "collection_id",
        "platform",
        "platform_content_id",
        "content_kind",
        "source_revision",
        "coverage",
        "review_id"
      ]
    },
    "identity_digest": "sha256 of canonical JSON {platform,identity:platform_id or url}",
    "confirmation_evidence": "Original conversation or approved_document excerpt, source, retrieved_at, brand scope and sha256 of the excerpt",
    "coverage_requirements": {
      "metadata_only": "video_description",
      "transcript": "transcript with language, origin and start/end timecodes",
      "audiovisual": "audiovisual_analysis with reader, audio/visual modes, timecodes and receipt",
      "video_body": [
        "transcript",
        "audiovisual"
      ]
    },
    "search_candidates": "Host searches and reads original discovery evidence, then calls brand_sources_add; candidate still needs user confirmation",
    "review_evidence_digest": "sha256 of the approved full evidence JSON with recursively sorted object keys; task evidence must match the approved digest",
    "policy_sha256": "0d459af1d6903ed822d51764268ae42d85ce5c452b03093b7d84f4b42fe29a69",
    "field_requirements": []
  },
  "schema_version": 1,
  "method_sha256": "fb19ff826ce1cce56bec2949b4bd3ed41dab3d54df9b116ea5d84c4395f31829",
  "method_path": "skills/article-quality-checks/SKILL.md",
  "source_language": "zh-TW",
  "source_note": "Source excerpts preserve the reviewed method language; structured checks are shared across editions."
}
```

## context-contract.json — MK-330 Comparison Table Module Fit (inlined — save as context-contract.json to run)

```json
{
  "skill_id": "ARTICLE-QUALITY-CHECKS",
  "source_sha256": "4ae3c161ceab2729fca954e5ae9fb42e3206160934a21d5a79948024247cde50",
  "role": "unneeded",
  "stages": {
    "prepare": {
      "requires": {
        "all": []
      },
      "delivery": false,
      "allowed_output": "整理已取得的來源與確切缺項，依原方法接續"
    },
    "execute": {
      "requires": {
        "all": [
          {
            "field": "task.input.9f53f89ded24f743",
            "label": "完整文章",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.39e384523d81175c",
            "label": "讀者問題",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.c21db84c06536abc",
            "label": "來源",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.26443f6c855a6338",
            "label": "實際經驗或證據",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          }
        ]
      },
      "delivery": true,
      "allowed_output": "比較表模組適配的原方法交付"
    },
    "partial": {
      "requires": {
        "any": [
          {
            "field": "task.input.9f53f89ded24f743",
            "label": "完整文章",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.39e384523d81175c",
            "label": "讀者問題",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.c21db84c06536abc",
            "label": "來源",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.26443f6c855a6338",
            "label": "實際經驗或證據",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          }
        ]
      },
      "delivery": true,
      "allowed_output": "只交已讀來源支持的對應事實或草稿，逐項附來源與未完成段落；需要缺件的結論待補來源後接續"
    }
  },
  "writeback": [],
  "invalidation": {
    "fields": [],
    "dependents": "以已使用 datum ID 與 digest 對應正在進行的任務及衍生資料"
  },
  "social_evidence": {
    "schema_version": 1,
    "applies_to": "social_evidence_only",
    "account_confirmation_required": true,
    "content_review_required": true,
    "source_revision_required": true,
    "founder_and_brand_separate": true,
    "provider_persona_inference_state": "hypothesis",
    "company_identity_from_social": false,
    "missing_action": "discover_confirm_collect_review_sources",
    "raw_content": "read_selected_evidence_on_demand",
    "workflow": [
      "discover_accounts_and_preview",
      "confirm_account_relationship_and_usage",
      "collect_relevant_original_content",
      "show_extracted_fields_with_sources",
      "confirm_selected_facts_then_writeback"
    ],
    "snapshot_fields": {
      "source_accounts": [
        "id",
        "platform",
        "url",
        "platform_id (optional)",
        "revision",
        "status=confirmed",
        "relationship",
        "usage",
        "confirmation",
        "confirmed_identity_sha256"
      ],
      "source_reviews": [
        "id",
        "status=approved",
        "source_revisions",
        "confirmation",
        "evidence_sha256"
      ],
      "evidence.social": [
        "source_id",
        "collection_id",
        "platform",
        "platform_content_id",
        "content_kind",
        "source_revision",
        "coverage",
        "review_id"
      ]
    },
    "identity_digest": "sha256 of canonical JSON {platform,identity:platform_id or url}",
    "confirmation_evidence": "Original conversation or approved_document excerpt, source, retrieved_at, brand scope and sha256 of the excerpt",
    "coverage_requirements": {
      "metadata_only": "video_description",
      "transcript": "transcript with language, origin and start/end timecodes",
      "audiovisual": "audiovisual_analysis with reader, audio/visual modes, timecodes and receipt",
      "video_body": [
        "transcript",
        "audiovisual"
      ]
    },
    "search_candidates": "Host searches and reads original discovery evidence, then calls brand_sources_add; candidate still needs user confirmation",
    "review_evidence_digest": "sha256 of the approved full evidence JSON with recursively sorted object keys; task evidence must match the approved digest",
    "policy_sha256": "0d459af1d6903ed822d51764268ae42d85ce5c452b03093b7d84f4b42fe29a69",
    "field_requirements": []
  },
  "schema_version": 1,
  "method_sha256": "e8c14a4b164301d2b43a9bbaa069a12ec79d0915befa71a6c5a572949fdfd88e",
  "method_path": "skills/article-quality-checks/SKILL.md",
  "source_language": "zh-TW",
  "source_note": "Source excerpts preserve the reviewed method language; structured checks are shared across editions."
}
```

## context-contract.json — MK-331 FAQ Module Fit (inlined — save as context-contract.json to run)

```json
{
  "skill_id": "ARTICLE-QUALITY-CHECKS",
  "source_sha256": "eb68b940d9fd3754188fd68db3f4b9eaf754e3759d563e1820f7c53189473751",
  "role": "unneeded",
  "stages": {
    "prepare": {
      "requires": {
        "all": []
      },
      "delivery": false,
      "allowed_output": "整理已取得的來源與確切缺項，依原方法接續"
    },
    "execute": {
      "requires": {
        "all": [
          {
            "field": "task.input.9f53f89ded24f743",
            "label": "完整文章",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.39e384523d81175c",
            "label": "讀者問題",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.c21db84c06536abc",
            "label": "來源",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.26443f6c855a6338",
            "label": "實際經驗或證據",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          }
        ]
      },
      "delivery": true,
      "allowed_output": "FAQ 模組適配的原方法交付"
    },
    "partial": {
      "requires": {
        "any": [
          {
            "field": "task.input.9f53f89ded24f743",
            "label": "完整文章",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.39e384523d81175c",
            "label": "讀者問題",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.c21db84c06536abc",
            "label": "來源",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.26443f6c855a6338",
            "label": "實際經驗或證據",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          }
        ]
      },
      "delivery": true,
      "allowed_output": "只交已讀來源支持的對應事實或草稿，逐項附來源與未完成段落；需要缺件的結論待補來源後接續"
    }
  },
  "writeback": [],
  "invalidation": {
    "fields": [],
    "dependents": "以已使用 datum ID 與 digest 對應正在進行的任務及衍生資料"
  },
  "social_evidence": {
    "schema_version": 1,
    "applies_to": "social_evidence_only",
    "account_confirmation_required": true,
    "content_review_required": true,
    "source_revision_required": true,
    "founder_and_brand_separate": true,
    "provider_persona_inference_state": "hypothesis",
    "company_identity_from_social": false,
    "missing_action": "discover_confirm_collect_review_sources",
    "raw_content": "read_selected_evidence_on_demand",
    "workflow": [
      "discover_accounts_and_preview",
      "confirm_account_relationship_and_usage",
      "collect_relevant_original_content",
      "show_extracted_fields_with_sources",
      "confirm_selected_facts_then_writeback"
    ],
    "snapshot_fields": {
      "source_accounts": [
        "id",
        "platform",
        "url",
        "platform_id (optional)",
        "revision",
        "status=confirmed",
        "relationship",
        "usage",
        "confirmation",
        "confirmed_identity_sha256"
      ],
      "source_reviews": [
        "id",
        "status=approved",
        "source_revisions",
        "confirmation",
        "evidence_sha256"
      ],
      "evidence.social": [
        "source_id",
        "collection_id",
        "platform",
        "platform_content_id",
        "content_kind",
        "source_revision",
        "coverage",
        "review_id"
      ]
    },
    "identity_digest": "sha256 of canonical JSON {platform,identity:platform_id or url}",
    "confirmation_evidence": "Original conversation or approved_document excerpt, source, retrieved_at, brand scope and sha256 of the excerpt",
    "coverage_requirements": {
      "metadata_only": "video_description",
      "transcript": "transcript with language, origin and start/end timecodes",
      "audiovisual": "audiovisual_analysis with reader, audio/visual modes, timecodes and receipt",
      "video_body": [
        "transcript",
        "audiovisual"
      ]
    },
    "search_candidates": "Host searches and reads original discovery evidence, then calls brand_sources_add; candidate still needs user confirmation",
    "review_evidence_digest": "sha256 of the approved full evidence JSON with recursively sorted object keys; task evidence must match the approved digest",
    "policy_sha256": "0d459af1d6903ed822d51764268ae42d85ce5c452b03093b7d84f4b42fe29a69",
    "field_requirements": []
  },
  "schema_version": 1,
  "method_sha256": "a1c35fb9e1c162bc3da828e9c2f3cedf4918b71d4b75f0fd510a871d9541253f",
  "method_path": "skills/article-quality-checks/SKILL.md",
  "source_language": "zh-TW",
  "source_note": "Source excerpts preserve the reviewed method language; structured checks are shared across editions."
}
```

## context-contract.json — MK-332 Firsthand Experience Check (inlined — save as context-contract.json to run)

```json
{
  "skill_id": "ARTICLE-QUALITY-CHECKS",
  "source_sha256": "672463d039d792ee8b50ec344f9cd14027f08798e3377e207448730b2043ef40",
  "role": "unneeded",
  "stages": {
    "prepare": {
      "requires": {
        "all": []
      },
      "delivery": false,
      "allowed_output": "整理已取得的來源與確切缺項，依原方法接續"
    },
    "execute": {
      "requires": {
        "all": [
          {
            "field": "task.input.9f53f89ded24f743",
            "label": "完整文章",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.39e384523d81175c",
            "label": "讀者問題",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.c21db84c06536abc",
            "label": "來源",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.26443f6c855a6338",
            "label": "實際經驗或證據",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          }
        ]
      },
      "delivery": true,
      "allowed_output": "第一手經驗有無檢查的原方法交付"
    },
    "partial": {
      "requires": {
        "any": [
          {
            "field": "task.input.9f53f89ded24f743",
            "label": "完整文章",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.39e384523d81175c",
            "label": "讀者問題",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.c21db84c06536abc",
            "label": "來源",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.26443f6c855a6338",
            "label": "實際經驗或證據",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          }
        ]
      },
      "delivery": true,
      "allowed_output": "只交已讀來源支持的對應事實或草稿，逐項附來源與未完成段落；需要缺件的結論待補來源後接續"
    }
  },
  "writeback": [],
  "invalidation": {
    "fields": [],
    "dependents": "以已使用 datum ID 與 digest 對應正在進行的任務及衍生資料"
  },
  "social_evidence": {
    "schema_version": 1,
    "applies_to": "social_evidence_only",
    "account_confirmation_required": true,
    "content_review_required": true,
    "source_revision_required": true,
    "founder_and_brand_separate": true,
    "provider_persona_inference_state": "hypothesis",
    "company_identity_from_social": false,
    "missing_action": "discover_confirm_collect_review_sources",
    "raw_content": "read_selected_evidence_on_demand",
    "workflow": [
      "discover_accounts_and_preview",
      "confirm_account_relationship_and_usage",
      "collect_relevant_original_content",
      "show_extracted_fields_with_sources",
      "confirm_selected_facts_then_writeback"
    ],
    "snapshot_fields": {
      "source_accounts": [
        "id",
        "platform",
        "url",
        "platform_id (optional)",
        "revision",
        "status=confirmed",
        "relationship",
        "usage",
        "confirmation",
        "confirmed_identity_sha256"
      ],
      "source_reviews": [
        "id",
        "status=approved",
        "source_revisions",
        "confirmation",
        "evidence_sha256"
      ],
      "evidence.social": [
        "source_id",
        "collection_id",
        "platform",
        "platform_content_id",
        "content_kind",
        "source_revision",
        "coverage",
        "review_id"
      ]
    },
    "identity_digest": "sha256 of canonical JSON {platform,identity:platform_id or url}",
    "confirmation_evidence": "Original conversation or approved_document excerpt, source, retrieved_at, brand scope and sha256 of the excerpt",
    "coverage_requirements": {
      "metadata_only": "video_description",
      "transcript": "transcript with language, origin and start/end timecodes",
      "audiovisual": "audiovisual_analysis with reader, audio/visual modes, timecodes and receipt",
      "video_body": [
        "transcript",
        "audiovisual"
      ]
    },
    "search_candidates": "Host searches and reads original discovery evidence, then calls brand_sources_add; candidate still needs user confirmation",
    "review_evidence_digest": "sha256 of the approved full evidence JSON with recursively sorted object keys; task evidence must match the approved digest",
    "policy_sha256": "0d459af1d6903ed822d51764268ae42d85ce5c452b03093b7d84f4b42fe29a69",
    "field_requirements": []
  },
  "schema_version": 1,
  "method_sha256": "dd790b09bbd865c5b1db2b5251e7a1905495a72e0ca5c76f401da4556327958f",
  "method_path": "skills/article-quality-checks/SKILL.md",
  "source_language": "zh-TW",
  "source_note": "Source excerpts preserve the reviewed method language; structured checks are shared across editions."
}
```

## context-contract.json — MK-333 Screenshot, Record, and Data Evidence Check (inlined — save as context-contract.json to run)

```json
{
  "skill_id": "ARTICLE-QUALITY-CHECKS",
  "source_sha256": "c38db83e506d8008677fedaa2c60a0fc22a02f004a9a0fe2e35d314380da8fe9",
  "role": "unneeded",
  "stages": {
    "prepare": {
      "requires": {
        "all": []
      },
      "delivery": false,
      "allowed_output": "整理已取得的來源與確切缺項，依原方法接續"
    },
    "execute": {
      "requires": {
        "all": [
          {
            "field": "task.input.9f53f89ded24f743",
            "label": "完整文章",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.39e384523d81175c",
            "label": "讀者問題",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.c21db84c06536abc",
            "label": "來源",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.26443f6c855a6338",
            "label": "實際經驗或證據",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          }
        ]
      },
      "delivery": true,
      "allowed_output": "截圖紀錄數據證據檢查的原方法交付"
    },
    "partial": {
      "requires": {
        "any": [
          {
            "field": "task.input.9f53f89ded24f743",
            "label": "完整文章",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.39e384523d81175c",
            "label": "讀者問題",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.c21db84c06536abc",
            "label": "來源",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.26443f6c855a6338",
            "label": "實際經驗或證據",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          }
        ]
      },
      "delivery": true,
      "allowed_output": "只交已讀來源支持的對應事實或草稿，逐項附來源與未完成段落；需要缺件的結論待補來源後接續"
    }
  },
  "writeback": [],
  "invalidation": {
    "fields": [],
    "dependents": "以已使用 datum ID 與 digest 對應正在進行的任務及衍生資料"
  },
  "social_evidence": {
    "schema_version": 1,
    "applies_to": "social_evidence_only",
    "account_confirmation_required": true,
    "content_review_required": true,
    "source_revision_required": true,
    "founder_and_brand_separate": true,
    "provider_persona_inference_state": "hypothesis",
    "company_identity_from_social": false,
    "missing_action": "discover_confirm_collect_review_sources",
    "raw_content": "read_selected_evidence_on_demand",
    "workflow": [
      "discover_accounts_and_preview",
      "confirm_account_relationship_and_usage",
      "collect_relevant_original_content",
      "show_extracted_fields_with_sources",
      "confirm_selected_facts_then_writeback"
    ],
    "snapshot_fields": {
      "source_accounts": [
        "id",
        "platform",
        "url",
        "platform_id (optional)",
        "revision",
        "status=confirmed",
        "relationship",
        "usage",
        "confirmation",
        "confirmed_identity_sha256"
      ],
      "source_reviews": [
        "id",
        "status=approved",
        "source_revisions",
        "confirmation",
        "evidence_sha256"
      ],
      "evidence.social": [
        "source_id",
        "collection_id",
        "platform",
        "platform_content_id",
        "content_kind",
        "source_revision",
        "coverage",
        "review_id"
      ]
    },
    "identity_digest": "sha256 of canonical JSON {platform,identity:platform_id or url}",
    "confirmation_evidence": "Original conversation or approved_document excerpt, source, retrieved_at, brand scope and sha256 of the excerpt",
    "coverage_requirements": {
      "metadata_only": "video_description",
      "transcript": "transcript with language, origin and start/end timecodes",
      "audiovisual": "audiovisual_analysis with reader, audio/visual modes, timecodes and receipt",
      "video_body": [
        "transcript",
        "audiovisual"
      ]
    },
    "search_candidates": "Host searches and reads original discovery evidence, then calls brand_sources_add; candidate still needs user confirmation",
    "review_evidence_digest": "sha256 of the approved full evidence JSON with recursively sorted object keys; task evidence must match the approved digest",
    "policy_sha256": "0d459af1d6903ed822d51764268ae42d85ce5c452b03093b7d84f4b42fe29a69",
    "field_requirements": []
  },
  "schema_version": 1,
  "method_sha256": "ece1bc9cecd3d85d6721b0aea8145831cbbb24ba3ec8f44eedab70051745b32f",
  "method_path": "skills/article-quality-checks/SKILL.md",
  "source_language": "zh-TW",
  "source_note": "Source excerpts preserve the reviewed method language; structured checks are shared across editions."
}
```

## context-contract.json — MK-334 Source Check for Important Claims (inlined — save as context-contract.json to run)

```json
{
  "skill_id": "ARTICLE-QUALITY-CHECKS",
  "source_sha256": "1fc7e58904b849c5ca0ee63c93d35cd065859058c52f901240f38c165b230818",
  "role": "unneeded",
  "stages": {
    "prepare": {
      "requires": {
        "all": []
      },
      "delivery": false,
      "allowed_output": "整理已取得的來源與確切缺項，依原方法接續"
    },
    "execute": {
      "requires": {
        "all": [
          {
            "field": "task.input.9f53f89ded24f743",
            "label": "完整文章",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.39e384523d81175c",
            "label": "讀者問題",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.c21db84c06536abc",
            "label": "來源",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.26443f6c855a6338",
            "label": "實際經驗或證據",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          }
        ]
      },
      "delivery": true,
      "allowed_output": "重要主張來源檢查的原方法交付"
    },
    "partial": {
      "requires": {
        "any": [
          {
            "field": "task.input.9f53f89ded24f743",
            "label": "完整文章",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.39e384523d81175c",
            "label": "讀者問題",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.c21db84c06536abc",
            "label": "來源",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.26443f6c855a6338",
            "label": "實際經驗或證據",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          }
        ]
      },
      "delivery": true,
      "allowed_output": "只交已讀來源支持的對應事實或草稿，逐項附來源與未完成段落；需要缺件的結論待補來源後接續"
    }
  },
  "writeback": [],
  "invalidation": {
    "fields": [],
    "dependents": "以已使用 datum ID 與 digest 對應正在進行的任務及衍生資料"
  },
  "social_evidence": {
    "schema_version": 1,
    "applies_to": "social_evidence_only",
    "account_confirmation_required": true,
    "content_review_required": true,
    "source_revision_required": true,
    "founder_and_brand_separate": true,
    "provider_persona_inference_state": "hypothesis",
    "company_identity_from_social": false,
    "missing_action": "discover_confirm_collect_review_sources",
    "raw_content": "read_selected_evidence_on_demand",
    "workflow": [
      "discover_accounts_and_preview",
      "confirm_account_relationship_and_usage",
      "collect_relevant_original_content",
      "show_extracted_fields_with_sources",
      "confirm_selected_facts_then_writeback"
    ],
    "snapshot_fields": {
      "source_accounts": [
        "id",
        "platform",
        "url",
        "platform_id (optional)",
        "revision",
        "status=confirmed",
        "relationship",
        "usage",
        "confirmation",
        "confirmed_identity_sha256"
      ],
      "source_reviews": [
        "id",
        "status=approved",
        "source_revisions",
        "confirmation",
        "evidence_sha256"
      ],
      "evidence.social": [
        "source_id",
        "collection_id",
        "platform",
        "platform_content_id",
        "content_kind",
        "source_revision",
        "coverage",
        "review_id"
      ]
    },
    "identity_digest": "sha256 of canonical JSON {platform,identity:platform_id or url}",
    "confirmation_evidence": "Original conversation or approved_document excerpt, source, retrieved_at, brand scope and sha256 of the excerpt",
    "coverage_requirements": {
      "metadata_only": "video_description",
      "transcript": "transcript with language, origin and start/end timecodes",
      "audiovisual": "audiovisual_analysis with reader, audio/visual modes, timecodes and receipt",
      "video_body": [
        "transcript",
        "audiovisual"
      ]
    },
    "search_candidates": "Host searches and reads original discovery evidence, then calls brand_sources_add; candidate still needs user confirmation",
    "review_evidence_digest": "sha256 of the approved full evidence JSON with recursively sorted object keys; task evidence must match the approved digest",
    "policy_sha256": "0d459af1d6903ed822d51764268ae42d85ce5c452b03093b7d84f4b42fe29a69",
    "field_requirements": []
  },
  "schema_version": 1,
  "method_sha256": "a1db4f96c9be9315719b1af19c4f10789f656e9e946367f89e0e81e3a888bd20",
  "method_path": "skills/article-quality-checks/SKILL.md",
  "source_language": "zh-TW",
  "source_note": "Source excerpts preserve the reviewed method language; structured checks are shared across editions."
}
```

## context-contract.json — MK-335 Expert Quotation Authenticity Check (inlined — save as context-contract.json to run)

```json
{
  "skill_id": "ARTICLE-QUALITY-CHECKS",
  "source_sha256": "3efede27c648a2c2248fc805cd1b03c59aaa3df47fd00420de1cdbca43932c62",
  "role": "unneeded",
  "stages": {
    "prepare": {
      "requires": {
        "all": []
      },
      "delivery": false,
      "allowed_output": "整理已取得的來源與確切缺項，依原方法接續"
    },
    "execute": {
      "requires": {
        "all": [
          {
            "field": "task.input.9f53f89ded24f743",
            "label": "完整文章",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.39e384523d81175c",
            "label": "讀者問題",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.c21db84c06536abc",
            "label": "來源",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.26443f6c855a6338",
            "label": "實際經驗或證據",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          }
        ]
      },
      "delivery": true,
      "allowed_output": "專家引用真實性檢查的原方法交付"
    },
    "partial": {
      "requires": {
        "any": [
          {
            "field": "task.input.9f53f89ded24f743",
            "label": "完整文章",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.39e384523d81175c",
            "label": "讀者問題",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.c21db84c06536abc",
            "label": "來源",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.26443f6c855a6338",
            "label": "實際經驗或證據",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          }
        ]
      },
      "delivery": true,
      "allowed_output": "只交已讀來源支持的對應事實或草稿，逐項附來源與未完成段落；需要缺件的結論待補來源後接續"
    }
  },
  "writeback": [],
  "invalidation": {
    "fields": [],
    "dependents": "以已使用 datum ID 與 digest 對應正在進行的任務及衍生資料"
  },
  "social_evidence": {
    "schema_version": 1,
    "applies_to": "social_evidence_only",
    "account_confirmation_required": true,
    "content_review_required": true,
    "source_revision_required": true,
    "founder_and_brand_separate": true,
    "provider_persona_inference_state": "hypothesis",
    "company_identity_from_social": false,
    "missing_action": "discover_confirm_collect_review_sources",
    "raw_content": "read_selected_evidence_on_demand",
    "workflow": [
      "discover_accounts_and_preview",
      "confirm_account_relationship_and_usage",
      "collect_relevant_original_content",
      "show_extracted_fields_with_sources",
      "confirm_selected_facts_then_writeback"
    ],
    "snapshot_fields": {
      "source_accounts": [
        "id",
        "platform",
        "url",
        "platform_id (optional)",
        "revision",
        "status=confirmed",
        "relationship",
        "usage",
        "confirmation",
        "confirmed_identity_sha256"
      ],
      "source_reviews": [
        "id",
        "status=approved",
        "source_revisions",
        "confirmation",
        "evidence_sha256"
      ],
      "evidence.social": [
        "source_id",
        "collection_id",
        "platform",
        "platform_content_id",
        "content_kind",
        "source_revision",
        "coverage",
        "review_id"
      ]
    },
    "identity_digest": "sha256 of canonical JSON {platform,identity:platform_id or url}",
    "confirmation_evidence": "Original conversation or approved_document excerpt, source, retrieved_at, brand scope and sha256 of the excerpt",
    "coverage_requirements": {
      "metadata_only": "video_description",
      "transcript": "transcript with language, origin and start/end timecodes",
      "audiovisual": "audiovisual_analysis with reader, audio/visual modes, timecodes and receipt",
      "video_body": [
        "transcript",
        "audiovisual"
      ]
    },
    "search_candidates": "Host searches and reads original discovery evidence, then calls brand_sources_add; candidate still needs user confirmation",
    "review_evidence_digest": "sha256 of the approved full evidence JSON with recursively sorted object keys; task evidence must match the approved digest",
    "policy_sha256": "0d459af1d6903ed822d51764268ae42d85ce5c452b03093b7d84f4b42fe29a69",
    "field_requirements": []
  },
  "schema_version": 1,
  "method_sha256": "ff1cce2f196778f92790db51c6fc644f14ed5d8d6706be5dafd005ce7452716d",
  "method_path": "skills/article-quality-checks/SKILL.md",
  "source_language": "zh-TW",
  "source_note": "Source excerpts preserve the reviewed method language; structured checks are shared across editions."
}
```

## context-contract.json — MK-336 Article Differentiation Check (inlined — save as context-contract.json to run)

```json
{
  "skill_id": "ARTICLE-QUALITY-CHECKS",
  "source_sha256": "87c68582ddff20f6b21756a576077a7f55df8b1e3069b41c288f715ac15a809b",
  "role": "unneeded",
  "stages": {
    "prepare": {
      "requires": {
        "all": []
      },
      "delivery": false,
      "allowed_output": "整理已取得的來源與確切缺項，依原方法接續"
    },
    "execute": {
      "requires": {
        "all": [
          {
            "field": "task.input.9f53f89ded24f743",
            "label": "完整文章",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.39e384523d81175c",
            "label": "讀者問題",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.c21db84c06536abc",
            "label": "來源",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.26443f6c855a6338",
            "label": "實際經驗或證據",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          }
        ]
      },
      "delivery": true,
      "allowed_output": "文章差異化檢查的原方法交付"
    },
    "partial": {
      "requires": {
        "any": [
          {
            "field": "task.input.9f53f89ded24f743",
            "label": "完整文章",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.39e384523d81175c",
            "label": "讀者問題",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.c21db84c06536abc",
            "label": "來源",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.26443f6c855a6338",
            "label": "實際經驗或證據",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          }
        ]
      },
      "delivery": true,
      "allowed_output": "只交已讀來源支持的對應事實或草稿，逐項附來源與未完成段落；需要缺件的結論待補來源後接續"
    }
  },
  "writeback": [],
  "invalidation": {
    "fields": [],
    "dependents": "以已使用 datum ID 與 digest 對應正在進行的任務及衍生資料"
  },
  "social_evidence": {
    "schema_version": 1,
    "applies_to": "social_evidence_only",
    "account_confirmation_required": true,
    "content_review_required": true,
    "source_revision_required": true,
    "founder_and_brand_separate": true,
    "provider_persona_inference_state": "hypothesis",
    "company_identity_from_social": false,
    "missing_action": "discover_confirm_collect_review_sources",
    "raw_content": "read_selected_evidence_on_demand",
    "workflow": [
      "discover_accounts_and_preview",
      "confirm_account_relationship_and_usage",
      "collect_relevant_original_content",
      "show_extracted_fields_with_sources",
      "confirm_selected_facts_then_writeback"
    ],
    "snapshot_fields": {
      "source_accounts": [
        "id",
        "platform",
        "url",
        "platform_id (optional)",
        "revision",
        "status=confirmed",
        "relationship",
        "usage",
        "confirmation",
        "confirmed_identity_sha256"
      ],
      "source_reviews": [
        "id",
        "status=approved",
        "source_revisions",
        "confirmation",
        "evidence_sha256"
      ],
      "evidence.social": [
        "source_id",
        "collection_id",
        "platform",
        "platform_content_id",
        "content_kind",
        "source_revision",
        "coverage",
        "review_id"
      ]
    },
    "identity_digest": "sha256 of canonical JSON {platform,identity:platform_id or url}",
    "confirmation_evidence": "Original conversation or approved_document excerpt, source, retrieved_at, brand scope and sha256 of the excerpt",
    "coverage_requirements": {
      "metadata_only": "video_description",
      "transcript": "transcript with language, origin and start/end timecodes",
      "audiovisual": "audiovisual_analysis with reader, audio/visual modes, timecodes and receipt",
      "video_body": [
        "transcript",
        "audiovisual"
      ]
    },
    "search_candidates": "Host searches and reads original discovery evidence, then calls brand_sources_add; candidate still needs user confirmation",
    "review_evidence_digest": "sha256 of the approved full evidence JSON with recursively sorted object keys; task evidence must match the approved digest",
    "policy_sha256": "0d459af1d6903ed822d51764268ae42d85ce5c452b03093b7d84f4b42fe29a69",
    "field_requirements": []
  },
  "schema_version": 1,
  "method_sha256": "0b2bd1f96df4c96f6d41a11d689450e98c6456172785251bac03713369a860cd",
  "method_path": "skills/article-quality-checks/SKILL.md",
  "source_language": "zh-TW",
  "source_note": "Source excerpts preserve the reviewed method language; structured checks are shared across editions."
}
```

## context-contract.json — MK-337 Applicability and Limitations Check (inlined — save as context-contract.json to run)

```json
{
  "skill_id": "ARTICLE-QUALITY-CHECKS",
  "source_sha256": "781c76ab984d466d8b02edae2f6c84119113ee0c06ccb2489a667021e456e3de",
  "role": "unneeded",
  "stages": {
    "prepare": {
      "requires": {
        "all": []
      },
      "delivery": false,
      "allowed_output": "整理已取得的來源與確切缺項，依原方法接續"
    },
    "execute": {
      "requires": {
        "all": [
          {
            "field": "task.input.9f53f89ded24f743",
            "label": "完整文章",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.39e384523d81175c",
            "label": "讀者問題",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.c21db84c06536abc",
            "label": "來源",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.26443f6c855a6338",
            "label": "實際經驗或證據",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          }
        ]
      },
      "delivery": true,
      "allowed_output": "適用限制檢查的原方法交付"
    },
    "partial": {
      "requires": {
        "any": [
          {
            "field": "task.input.9f53f89ded24f743",
            "label": "完整文章",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.39e384523d81175c",
            "label": "讀者問題",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.c21db84c06536abc",
            "label": "來源",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.26443f6c855a6338",
            "label": "實際經驗或證據",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          }
        ]
      },
      "delivery": true,
      "allowed_output": "只交已讀來源支持的對應事實或草稿，逐項附來源與未完成段落；需要缺件的結論待補來源後接續"
    }
  },
  "writeback": [],
  "invalidation": {
    "fields": [],
    "dependents": "以已使用 datum ID 與 digest 對應正在進行的任務及衍生資料"
  },
  "social_evidence": {
    "schema_version": 1,
    "applies_to": "social_evidence_only",
    "account_confirmation_required": true,
    "content_review_required": true,
    "source_revision_required": true,
    "founder_and_brand_separate": true,
    "provider_persona_inference_state": "hypothesis",
    "company_identity_from_social": false,
    "missing_action": "discover_confirm_collect_review_sources",
    "raw_content": "read_selected_evidence_on_demand",
    "workflow": [
      "discover_accounts_and_preview",
      "confirm_account_relationship_and_usage",
      "collect_relevant_original_content",
      "show_extracted_fields_with_sources",
      "confirm_selected_facts_then_writeback"
    ],
    "snapshot_fields": {
      "source_accounts": [
        "id",
        "platform",
        "url",
        "platform_id (optional)",
        "revision",
        "status=confirmed",
        "relationship",
        "usage",
        "confirmation",
        "confirmed_identity_sha256"
      ],
      "source_reviews": [
        "id",
        "status=approved",
        "source_revisions",
        "confirmation",
        "evidence_sha256"
      ],
      "evidence.social": [
        "source_id",
        "collection_id",
        "platform",
        "platform_content_id",
        "content_kind",
        "source_revision",
        "coverage",
        "review_id"
      ]
    },
    "identity_digest": "sha256 of canonical JSON {platform,identity:platform_id or url}",
    "confirmation_evidence": "Original conversation or approved_document excerpt, source, retrieved_at, brand scope and sha256 of the excerpt",
    "coverage_requirements": {
      "metadata_only": "video_description",
      "transcript": "transcript with language, origin and start/end timecodes",
      "audiovisual": "audiovisual_analysis with reader, audio/visual modes, timecodes and receipt",
      "video_body": [
        "transcript",
        "audiovisual"
      ]
    },
    "search_candidates": "Host searches and reads original discovery evidence, then calls brand_sources_add; candidate still needs user confirmation",
    "review_evidence_digest": "sha256 of the approved full evidence JSON with recursively sorted object keys; task evidence must match the approved digest",
    "policy_sha256": "0d459af1d6903ed822d51764268ae42d85ce5c452b03093b7d84f4b42fe29a69",
    "field_requirements": []
  },
  "schema_version": 1,
  "method_sha256": "8d65ac2945393d2d0d47dca513904c3dcdc9c08a8c8602f7296a4021916284a6",
  "method_path": "skills/article-quality-checks/SKILL.md",
  "source_language": "zh-TW",
  "source_note": "Source excerpts preserve the reviewed method language; structured checks are shared across editions."
}
```

## context-contract.json — MK-338 Article Next-Step Entry Check (inlined — save as context-contract.json to run)

```json
{
  "skill_id": "ARTICLE-QUALITY-CHECKS",
  "source_sha256": "e81f9bd4fe604801c55703d6ac2931aa04ee969a0d982fc1836f8a9f3b688476",
  "role": "unneeded",
  "stages": {
    "prepare": {
      "requires": {
        "all": []
      },
      "delivery": false,
      "allowed_output": "整理已取得的來源與確切缺項，依原方法接續"
    },
    "execute": {
      "requires": {
        "all": [
          {
            "field": "task.input.9f53f89ded24f743",
            "label": "完整文章",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.39e384523d81175c",
            "label": "讀者問題",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.c21db84c06536abc",
            "label": "來源",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.26443f6c855a6338",
            "label": "實際經驗或證據",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          }
        ]
      },
      "delivery": true,
      "allowed_output": "文章下一步入口檢查的原方法交付"
    },
    "partial": {
      "requires": {
        "any": [
          {
            "field": "task.input.9f53f89ded24f743",
            "label": "完整文章",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.39e384523d81175c",
            "label": "讀者問題",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.c21db84c06536abc",
            "label": "來源",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.26443f6c855a6338",
            "label": "實際經驗或證據",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          }
        ]
      },
      "delivery": true,
      "allowed_output": "只交已讀來源支持的對應事實或草稿，逐項附來源與未完成段落；需要缺件的結論待補來源後接續"
    }
  },
  "writeback": [],
  "invalidation": {
    "fields": [],
    "dependents": "以已使用 datum ID 與 digest 對應正在進行的任務及衍生資料"
  },
  "social_evidence": {
    "schema_version": 1,
    "applies_to": "social_evidence_only",
    "account_confirmation_required": true,
    "content_review_required": true,
    "source_revision_required": true,
    "founder_and_brand_separate": true,
    "provider_persona_inference_state": "hypothesis",
    "company_identity_from_social": false,
    "missing_action": "discover_confirm_collect_review_sources",
    "raw_content": "read_selected_evidence_on_demand",
    "workflow": [
      "discover_accounts_and_preview",
      "confirm_account_relationship_and_usage",
      "collect_relevant_original_content",
      "show_extracted_fields_with_sources",
      "confirm_selected_facts_then_writeback"
    ],
    "snapshot_fields": {
      "source_accounts": [
        "id",
        "platform",
        "url",
        "platform_id (optional)",
        "revision",
        "status=confirmed",
        "relationship",
        "usage",
        "confirmation",
        "confirmed_identity_sha256"
      ],
      "source_reviews": [
        "id",
        "status=approved",
        "source_revisions",
        "confirmation",
        "evidence_sha256"
      ],
      "evidence.social": [
        "source_id",
        "collection_id",
        "platform",
        "platform_content_id",
        "content_kind",
        "source_revision",
        "coverage",
        "review_id"
      ]
    },
    "identity_digest": "sha256 of canonical JSON {platform,identity:platform_id or url}",
    "confirmation_evidence": "Original conversation or approved_document excerpt, source, retrieved_at, brand scope and sha256 of the excerpt",
    "coverage_requirements": {
      "metadata_only": "video_description",
      "transcript": "transcript with language, origin and start/end timecodes",
      "audiovisual": "audiovisual_analysis with reader, audio/visual modes, timecodes and receipt",
      "video_body": [
        "transcript",
        "audiovisual"
      ]
    },
    "search_candidates": "Host searches and reads original discovery evidence, then calls brand_sources_add; candidate still needs user confirmation",
    "review_evidence_digest": "sha256 of the approved full evidence JSON with recursively sorted object keys; task evidence must match the approved digest",
    "policy_sha256": "0d459af1d6903ed822d51764268ae42d85ce5c452b03093b7d84f4b42fe29a69",
    "field_requirements": []
  },
  "schema_version": 1,
  "method_sha256": "50e4b2e0bb2af73080c14225619df7f186ac06194d358b822ea8ddfc0637e7b3",
  "method_path": "skills/article-quality-checks/SKILL.md",
  "source_language": "zh-TW",
  "source_note": "Source excerpts preserve the reviewed method language; structured checks are shared across editions."
}
```

## context-contract.json — MK-340 Four-Sentence Answer Paragraph Draft (inlined — save as context-contract.json to run)

```json
{
  "skill_id": "ARTICLE-QUALITY-CHECKS",
  "source_sha256": "2878219c7021ffb527be9a61dff31eae8c01749ca21bcc36d8b4e43917291d00",
  "role": "unneeded",
  "stages": {
    "prepare": {
      "requires": {
        "all": []
      },
      "delivery": false,
      "allowed_output": "整理已取得的來源與確切缺項，依原方法接續"
    },
    "execute": {
      "requires": {
        "all": [
          {
            "field": "task.input.9f53f89ded24f743",
            "label": "完整文章",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.39e384523d81175c",
            "label": "讀者問題",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.c21db84c06536abc",
            "label": "來源",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.26443f6c855a6338",
            "label": "實際經驗或證據",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          }
        ]
      },
      "delivery": true,
      "allowed_output": "四句式答案段落草稿的原方法交付"
    },
    "teach": {
      "requires": {
        "all": []
      },
      "delivery": true,
      "allowed_output": "方法說明及明示假設示例"
    },
    "partial": {
      "requires": {
        "any": [
          {
            "field": "task.input.9f53f89ded24f743",
            "label": "完整文章",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.39e384523d81175c",
            "label": "讀者問題",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.c21db84c06536abc",
            "label": "來源",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.26443f6c855a6338",
            "label": "實際經驗或證據",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          }
        ]
      },
      "delivery": true,
      "allowed_output": "只交已讀來源支持的對應事實或草稿，逐項附來源與未完成段落；需要缺件的結論待補來源後接續"
    }
  },
  "writeback": [],
  "invalidation": {
    "fields": [],
    "dependents": "以已使用 datum ID 與 digest 對應正在進行的任務及衍生資料"
  },
  "social_evidence": {
    "schema_version": 1,
    "applies_to": "social_evidence_only",
    "account_confirmation_required": true,
    "content_review_required": true,
    "source_revision_required": true,
    "founder_and_brand_separate": true,
    "provider_persona_inference_state": "hypothesis",
    "company_identity_from_social": false,
    "missing_action": "discover_confirm_collect_review_sources",
    "raw_content": "read_selected_evidence_on_demand",
    "workflow": [
      "discover_accounts_and_preview",
      "confirm_account_relationship_and_usage",
      "collect_relevant_original_content",
      "show_extracted_fields_with_sources",
      "confirm_selected_facts_then_writeback"
    ],
    "snapshot_fields": {
      "source_accounts": [
        "id",
        "platform",
        "url",
        "platform_id (optional)",
        "revision",
        "status=confirmed",
        "relationship",
        "usage",
        "confirmation",
        "confirmed_identity_sha256"
      ],
      "source_reviews": [
        "id",
        "status=approved",
        "source_revisions",
        "confirmation",
        "evidence_sha256"
      ],
      "evidence.social": [
        "source_id",
        "collection_id",
        "platform",
        "platform_content_id",
        "content_kind",
        "source_revision",
        "coverage",
        "review_id"
      ]
    },
    "identity_digest": "sha256 of canonical JSON {platform,identity:platform_id or url}",
    "confirmation_evidence": "Original conversation or approved_document excerpt, source, retrieved_at, brand scope and sha256 of the excerpt",
    "coverage_requirements": {
      "metadata_only": "video_description",
      "transcript": "transcript with language, origin and start/end timecodes",
      "audiovisual": "audiovisual_analysis with reader, audio/visual modes, timecodes and receipt",
      "video_body": [
        "transcript",
        "audiovisual"
      ]
    },
    "search_candidates": "Host searches and reads original discovery evidence, then calls brand_sources_add; candidate still needs user confirmation",
    "review_evidence_digest": "sha256 of the approved full evidence JSON with recursively sorted object keys; task evidence must match the approved digest",
    "policy_sha256": "0d459af1d6903ed822d51764268ae42d85ce5c452b03093b7d84f4b42fe29a69",
    "field_requirements": []
  },
  "schema_version": 1,
  "method_sha256": "50c4391c5265fd1dfb077aeb2d3856b69bfd59389c1deb77576309af8efdce2f",
  "method_path": "skills/article-quality-checks/SKILL.md",
  "source_language": "zh-TW",
  "source_note": "Source excerpts preserve the reviewed method language; structured checks are shared across editions."
}
```

## context-contract.json — MK-341 Before-and-After Article Revision Comparison (inlined — save as context-contract.json to run)

```json
{
  "skill_id": "ARTICLE-QUALITY-CHECKS",
  "source_sha256": "c122f6ede6db9822e56511dfcd2f2d0c620f56d893808bfe181eceed4b9e69f2",
  "role": "unneeded",
  "stages": {
    "prepare": {
      "requires": {
        "all": []
      },
      "delivery": false,
      "allowed_output": "整理已取得的來源與確切缺項，依原方法接續"
    },
    "execute": {
      "requires": {
        "all": [
          {
            "field": "task.input.9f53f89ded24f743",
            "label": "完整文章",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.39e384523d81175c",
            "label": "讀者問題",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.c21db84c06536abc",
            "label": "來源",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.26443f6c855a6338",
            "label": "實際經驗或證據",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          }
        ]
      },
      "delivery": true,
      "allowed_output": "文章修改前後對照的原方法交付"
    },
    "partial": {
      "requires": {
        "any": [
          {
            "field": "task.input.9f53f89ded24f743",
            "label": "完整文章",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.39e384523d81175c",
            "label": "讀者問題",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.c21db84c06536abc",
            "label": "來源",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          },
          {
            "field": "task.input.26443f6c855a6338",
            "label": "實際經驗或證據",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 47,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "source_excerpt": "請提供：完整文章、讀者問題、來源、實際經驗或證據"
          }
        ]
      },
      "delivery": true,
      "allowed_output": "只交已讀來源支持的對應事實或草稿，逐項附來源與未完成段落；需要缺件的結論待補來源後接續"
    }
  },
  "writeback": [],
  "invalidation": {
    "fields": [],
    "dependents": "以已使用 datum ID 與 digest 對應正在進行的任務及衍生資料"
  },
  "social_evidence": {
    "schema_version": 1,
    "applies_to": "social_evidence_only",
    "account_confirmation_required": true,
    "content_review_required": true,
    "source_revision_required": true,
    "founder_and_brand_separate": true,
    "provider_persona_inference_state": "hypothesis",
    "company_identity_from_social": false,
    "missing_action": "discover_confirm_collect_review_sources",
    "raw_content": "read_selected_evidence_on_demand",
    "workflow": [
      "discover_accounts_and_preview",
      "confirm_account_relationship_and_usage",
      "collect_relevant_original_content",
      "show_extracted_fields_with_sources",
      "confirm_selected_facts_then_writeback"
    ],
    "snapshot_fields": {
      "source_accounts": [
        "id",
        "platform",
        "url",
        "platform_id (optional)",
        "revision",
        "status=confirmed",
        "relationship",
        "usage",
        "confirmation",
        "confirmed_identity_sha256"
      ],
      "source_reviews": [
        "id",
        "status=approved",
        "source_revisions",
        "confirmation",
        "evidence_sha256"
      ],
      "evidence.social": [
        "source_id",
        "collection_id",
        "platform",
        "platform_content_id",
        "content_kind",
        "source_revision",
        "coverage",
        "review_id"
      ]
    },
    "identity_digest": "sha256 of canonical JSON {platform,identity:platform_id or url}",
    "confirmation_evidence": "Original conversation or approved_document excerpt, source, retrieved_at, brand scope and sha256 of the excerpt",
    "coverage_requirements": {
      "metadata_only": "video_description",
      "transcript": "transcript with language, origin and start/end timecodes",
      "audiovisual": "audiovisual_analysis with reader, audio/visual modes, timecodes and receipt",
      "video_body": [
        "transcript",
        "audiovisual"
      ]
    },
    "search_candidates": "Host searches and reads original discovery evidence, then calls brand_sources_add; candidate still needs user confirmation",
    "review_evidence_digest": "sha256 of the approved full evidence JSON with recursively sorted object keys; task evidence must match the approved digest",
    "policy_sha256": "0d459af1d6903ed822d51764268ae42d85ce5c452b03093b7d84f4b42fe29a69",
    "field_requirements": []
  },
  "schema_version": 1,
  "method_sha256": "4d652ea80dbacea5b39f8644fcea0cd99c20443859969339b2786c5e8beb1c56",
  "method_path": "skills/article-quality-checks/SKILL.md",
  "source_language": "zh-TW",
  "source_note": "Source excerpts preserve the reviewed method language; structured checks are shared across editions."
}
```
