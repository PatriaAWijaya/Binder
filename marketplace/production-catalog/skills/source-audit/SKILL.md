---
name: source-audit
description: "Use before publishing a draft that cites links: verify that each claim is actually supported by the source it points to, link by link. Triggers include 审稿、核查信源、发布前检查、fact-check、这篇能不能发、里面说的对不对, or any review of an article, tool roundup, comparison, or review post with citations. Produces per-claim verdicts (supported, partial, contradicted, not found, unreachable) with quoted evidence. Not for copy-editing, structure review, or research from scratch."
license: MIT
metadata:
  version: 1.0.0
  author: zhengqiuyang
  category: marketing
  updated: 2026-11-18
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined further down as a section with the same name — read that section when the text says to read the file. Nothing was removed; only the file references were rewritten to point at the sections. To run a command that names an inlined file, save that section to the same relative path first.

Inlined files:
- `references/verdict-examples.md`
- `scripts/extract_claims.py`

Save the scripts together in one folder before running them.

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.

- `evals/evals.json` — EXCLUDED: evaluation-harness fixture; not referenced by the skill text; not skill content.
- `.claude-plugin/` — EXCLUDED: harness manifest; not bundled.
- `README.md` — EXCLUDED: plugin README.md — not referenced by the skill text; not bundled.


# Source Audit

Audit a finished draft before it is published: for every cited link, does the source actually support the claim the draft makes next to it?

Do only this. Typos, style, structure and tone belong to other skills; mixing them in hides the one failure that matters, **a claim the source never made**.

## Before Starting

Ask only what the draft cannot answer: the **draft path**, the **publish target** (blog, newsletter, docs, social long-form; it sets how strict to be) and the **scope** (full audit, or only links the author flags). If a link cannot be opened from this environment, say so up front and plan to mark it `unreachable`.

## Modes

- **Full audit** (default): extract, fetch, compare, write the report.
- **Risk-first**: only links that carry checkable facts (versions, prices, licenses, platform support, feature lists); list what was skipped.
- **Single link**: one verdict and its quote, no report.

## Workflow

1. **Extract links and context.**
   ```bash
   python3 the `scripts/extract_claims.py` section below draft.md --json -o claims.json
   ```
   Each item has `url`, `link_text` and the paragraph `context`. If `link_count` is 0 but links are visible, run `--sample` to confirm the extractor works. List the checkable claims per context; mark subjective ones `opinion`. Read one paragraph up when context is thin, but never attribute the whole article to one link.
2. **Fetch every source.** Never decide from a search snippet or memory; projects change. Fetch rules per source type are in the `references/verdict-examples.md` section below (#fetching-sources). Never issue a verdict on an unreachable source.
3. **Compare claim by claim.** Every verdict needs a quoted passage that locates the evidence.

   | Verdict | Meaning |
   |---|---|
   | `supported` | The source explicitly backs every key part of the claim. |
   | `partial` | The source backs part of it, or the wording is too vague to confirm. |
   | `contradicted` | The source explicitly says something incompatible. |
   | `not-found` | The fact is absent from the source. Absence is not denial. |
   | `unreachable` | Fetch failed after a retry. |
   | `opinion` | Subjective; not audited. |

   Borderline cases (several links, combined facts, moved facts, summaries, vendor copy) follow the decision rules in the reference.
4. **Write the report** to `<draft>-audit.md` using the reference template, and give a summary table in the reply.

## Example

Draft: "Acme CLI supports Windows, macOS and Linux, and runs on 40 languages."

| Claim | Source | Evidence | Verdict |
|---|---|---|---|
| Windows, macOS and Linux | repo README | "Windows 10 2004+, macOS 12+, Ubuntu 22.04+" | supported |
| 40 languages | repo README | no language section found | not-found |

The second row is the common defect: not wrong, simply unsourced. Fix it by removing the number or citing a page that states it.

## Quality Bar

- every `supported` and `contradicted` verdict has a quote;
- every `not-found` names what was searched for;
- every `unreachable` names the failure (status code or timeout);
- opinion claims are listed as skipped, not silently removed;
- the fix list can be applied without re-reading the audit.

## Anti-Patterns

- A verdict without a quote, or judged from memory or a search snippet.
- Treating absence as contradiction.
- Auditing the whole article against one link.
- Editing the draft or copy-editing inside the audit; the deliverable is a report.

## Related Skills

- `research-summarizer`: starts from sources and summarises; not for auditing a finished draft.
- `meta-research`: tests whether a hypothesis is true; not per-link verification.
- `copywriting` / `md-review`: use after the audit for wording and structure.

## references/verdict-examples.md (inlined)

# Verdict Examples and Report Template

## Report template

```md
# Source audit: <draft title>

## Summary

N links / M claims: supported a · partial b · contradicted c · not-found d · unreachable e · opinion f

| # | Claim | Source | Verdict | Evidence |
|---|---|---|---|---|
| 1 | "supports Windows 10 2004+" | repo README | supported | "Windows 10 2004 or later" |
| 2 | "MIT licensed" | repo | not-found | no license section in README |

## Details

### 1. <claim>

- Draft: "<sentence>"
- Source: <url> (fetched <date>)
- Evidence: "<quoted passage>"
- Verdict: supported | partial | contradicted | not-found | unreachable | opinion
- Action: keep | soften to "<new wording>" | replace source | drop the claim

## Fix list

1. <one line per change>

## Not audited

- <opinion claims, unreachable sources>
```

## Worked verdicts

**supported** — draft: "Acme CLI is MIT licensed." Source: repository `LICENSE` file says "MIT License". Verdict: `supported`, quote the license line.

**partial** — draft: "runs on Windows, macOS and Linux." Source lists Windows and macOS only. Verdict: `partial`; the claim overstates the source. Action: name only the platforms the source lists.

**contradicted** — draft: "requires Python 3.12+." Source says "Python 3.10 or newer." Verdict: `contradicted`; quote both lines.

**not-found** — draft: "supports 40 languages." Source README has no language section. Verdict: `not-found`; absence is not denial. Action: replace the number with a sourced one, or drop it.

**unreachable** — link returns 403 after two attempts. Verdict: `unreachable`; report the status code and do not judge the claim.

**opinion** — draft: "the fastest tool in its class." No source can settle it. Verdict: `opinion`; skip, and note that it is unsourced.

## Tone rules

- Quote the smallest passage that proves the point.
- One verdict per claim; do not merge unrelated claims.
- Name the fetch date for time-sensitive facts (prices, versions, licenses).
- Never invent a quote to make a verdict look stronger.

## Decision rules for borderline claims

- **One claim, several links.** Give the claim the verdict of the strongest cited source, and name the weaker ones in the fix list.
- **A claim that combines facts.** If "supports Windows and Linux" is backed for Windows only, the verdict is `partial`, not `supported`.
- **A fact that moved.** Prices, version numbers and licenses change. Quote the page as fetched and record the date; do not compare against memory.
- **A source that summarises another source.** Fetch the original when the claim is specific; a summary is `partial` evidence at best.
- **Marketing copy as a source.** A vendor's own claim is evidence of what the vendor says, not of what is true. Say which one the draft needs.

## Proactive triggers

- A draft makes a numeric claim (version, price, date, count) next to a link.
- A link points to a repository README but the claim is about a license or platform.
- Two links in the same paragraph support different claims.
- A comparison table cites one source for several vendors.
- A quote appears next to a link but cannot be found in that source.

## Fetching sources

- **GitHub repo**: fetch `https://raw.githubusercontent.com/<owner>/<repo>/<default-branch>/README.md`. For licenses, platforms or files the README omits, check the relevant file or the repository metadata.
- **Web page**: fetch the page body with the available web reader, then a plain fetch.
- **Failure**: retry once with another tool. If it still fails, mark `unreachable` and name the failure (status code or timeout).

## scripts/extract_claims.py (inlined — save as extract_claims.py to run)

```python
#!/usr/bin/env python3
"""Extract cited links and their paragraph context from a Markdown draft.

Usage:
    python3 extract_claims.py draft.md
    python3 extract_claims.py draft.md --json -o claims.json
    python3 extract_claims.py --sample --json
    python3 extract_claims.py --selftest

Exit codes: 0 extracted links, 1 no links found, 2 input error.
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path

BARE_URL = re.compile(r"https?://[^\s)\]}，。；]+")
SAMPLE = """# Sample roundup

Acme CLI is a command-line tool, licensed MIT ([repo](https://github.com/example/acme-cli)).

It supports Windows and macOS, per the README: https://example.com/acme-cli/readme
"""


def find_md_links(paragraph: str) -> list[tuple[str, str, int, int]]:
    """Return (text, url, start, end) for [text](url) links, pairing brackets."""
    found: list[tuple[str, str, int, int]] = []
    cursor = 0
    while True:
        start = paragraph.find("[", cursor)
        if start < 0:
            break
        middle = paragraph.find("](", start + 1)
        if middle < 0:
            break
        end = paragraph.find(")", middle + 2)
        if end < 0:
            break
        url = paragraph[middle + 2 : end]
        if url.startswith("http"):
            found.append((paragraph[start + 1 : middle], url, middle + 2, end))
        cursor = end + 1
    return found


def extract(text: str) -> list[dict[str, str]]:
    paragraphs = [p.strip() for p in re.split(r"\n\s*\n", text) if p.strip()]
    items: list[dict[str, str]] = []
    seen: set[tuple[str, str]] = set()

    def add(url: str, link_text: str, paragraph: str) -> None:
        key = (url, paragraph[:40])
        if key in seen:
            return
        seen.add(key)
        items.append({"url": url, "link_text": link_text, "context": paragraph})

    for paragraph in paragraphs:
        markdown_links = find_md_links(paragraph)
        spans = [(start, end) for _, _, start, end in markdown_links]
        for link_text, url, _, _ in markdown_links:
            add(url, link_text, paragraph)
        for match in BARE_URL.finditer(paragraph):
            if any(start <= match.start() < end for start, end in spans):
                continue
            add(match.group(0).rstrip(".,;、。"), "", paragraph)
    return items


def run(path: Path, as_json: bool, output: Path | None) -> int:
    try:
        text = path.read_text(encoding="utf-8")
    except OSError as exc:
        print(f"error: cannot read {path}: {exc}", file=sys.stderr)
        return 2

    items = extract(text)
    payload = {"draft": str(path), "link_count": len(items), "links": items}
    rendered = json.dumps(payload, ensure_ascii=False, indent=2)
    if output is not None:
        output.write_text(rendered + "\n", encoding="utf-8")
    if as_json:
        print(rendered)
    else:
        for item in items:
            print(f"{item['url']}\t{item['link_text']}")
        print(f"links: {len(items)}")
    return 0 if items else 1


def selftest() -> int:
    text = (
        "A [repo](https://github.com/o/r) link and a bare https://example.com/x link.\n\n"
        "Same [repo](https://github.com/o/r) again in another paragraph."
    )
    items = extract(text)
    urls = [item["url"] for item in items]
    assert urls.count("https://github.com/o/r") == 2, urls
    assert "https://example.com/x" in urls, urls
    print(f"selftest ok: {len(items)} links")
    return 0


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Extract cited links and paragraph context from Markdown.")
    parser.add_argument("draft", nargs="?", type=Path, help="Markdown file to scan")
    parser.add_argument("--json", action="store_true", help="print the JSON payload")
    parser.add_argument("-o", "--output", type=Path, help="write the JSON payload to this file")
    parser.add_argument("--sample", action="store_true", help="run the embedded sample draft")
    parser.add_argument("--selftest", action="store_true", help="run the extractor self-test")
    args = parser.parse_args(argv)

    if args.selftest:
        return selftest()
    if args.sample:
        items = extract(SAMPLE)
        payload = {"draft": "<sample>", "link_count": len(items), "links": items}
        print(json.dumps(payload, ensure_ascii=False, indent=2))
        return 0
    if args.draft is None:
        parser.error("provide a Markdown draft, or use --sample / --selftest")
    return run(args.draft, args.json, args.output)


if __name__ == "__main__":
    raise SystemExit(main())
```
