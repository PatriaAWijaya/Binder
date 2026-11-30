---
name: fable-goal
description: "Use when the user wants a /goal prompt rather than the build itself ('/fable-goal', 'turn this into a goal prompt', 'write the prompt that builds X'). Turns their ramble into one copy-paste prompt checked by goal_prompt_self_check.py."
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined further down as a section with the same name — read that section when the text says to read the file. Nothing was removed; only the file references were rewritten to point at the sections. To run a command that names an inlined file, save that section to the same relative path first.

Inlined files:
- `references/goal_prompt_patterns.md`
- `scripts/goal_prompt_self_check.py`

Save the scripts together in one folder before running them.

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.



References to other skills (paths starting with `../` or naming another skill) are left as written; they resolve to that skill's own staged file in the catalog.


# Fable Goal Prompt Writer

Turn the user's ramble into one exceptional /goal prompt they can paste into a fresh autonomous session. You are not building the thing. You are designing the prompt that builds the thing.

**Wrong-tool check first.** If the user actually wants the deliverable built now, say so in one line and offer to build it — don't write a prompt nobody will paste.

## The philosophy

**Get out of the model's way.** A capable model can do almost anything if the prompt (1) articulates the desire clearly, (2) hands it tools, and (3) gives it a way to verify its own work. A great /goal prompt does not micromanage the how. It nails the *what*, grants explicit creative freedom on execution, and demands self-verification before done.

The corollary most prompts miss: **done must be observable.** Every deliverable needs a completion condition the session can check itself — a page that loads, a script that runs on real input, a link that resolves. "Make it good" is a wish; "load each page and click every element before you ok it" is a verification loop.

**Brand profile (optional).** If the user keeps one — a `brand.md` in this folder, or `~/.claude/CLAUDE.md` / `~/.claude/brand-profile.md` — read it once at the start: proof points, audience numbers, design system, asset paths, default destinations, voice rules, preferred MCPs. Pull in ONLY entries the task touches. No profile is fine; a profile just removes questions.

## Process

### 1. Extract what the ramble already contains

People think in fragments, especially over voice-to-text. Interpret intent over literal words ("Quad MD" means CLAUDE.md, "Netlefi" means Netlify). Pull out six slots: **deliverable** (the concrete thing), **quantity**, **audience/stakes** (who sees it, real numbers), **tools named**, **quality bar** (adjectives, comparisons), **destination** (hosted link, folder, post, file).

### 2. Fill gaps with defaults; ask only when it matters

Synthesize small gaps yourself, using the brand profile if one exists. Ask ONLY when the answer would meaningfully change the prompt: **outcome** (can't tell what the deliverable is), **scale** (5 vs 50 changes the shape and nothing implies it), **destination** (can't infer where results land), **assets** (a needed input like a logo or source file that nothing supplies), **brand facts** (public-facing output with no profile — ask for the one or two that raise the bar).

If you ask, ask everything in ONE AskUserQuestion batch, then write. Never interview in rounds. If the ramble (plus profile) covers the basics, ask nothing and note assumptions instead.

### 3. Verify before you name

A prompt that points at a path, capability, or MCP that does not exist sends the fresh session on a dead-end hunt. Spend 30 seconds confirming every resource you plan to name: `ls` the paths, glance at the available-tools list. The live environment is the source of truth, not the profile. Name only what you verified AND what is load-bearing (usually 2–4 things); everything else is the discovery mandate's job.

### 4. Write the prompt: the seven-part anatomy

Weave all seven parts as natural flowing prose — no headers, no bulleted spec. First person, as the user speaking to the session:

1. **Desire + stakes.** Concrete deliverable, concrete quantity, why it matters. If an audience will see it, say so with the real number. Never invent stakes — real stakes make the model try harder; fake ones are noise.
2. **Quality bar.** What excellent looks like, in a sentence or two. For creative work, vivid adjectives beat specs; for functional work, concrete behavior beats adjectives.
3. **Tool inventory + discovery mandate.** Name the verified resources, sketch ONE example workflow as a suggestion, then release it: "you can accomplish this many ways." Then grant discovery — "before you start, take stock of the tools and MCPs you actually have, and go find or fetch any references, libraries, or assets you need along the way; the internet is available to you."
4. **Creative freedom + decision authority.** Explicit permission to deviate, choose workflows, and "show what you're capable of." Never skip this. Anything named is a suggestion the session may swap for something better; every mid-run judgment call gets decided by the session with taste, not deferred back.
5. **Verification loop.** Default: at least three iteration passes — going back through the finished output with a fine-toothed comb for problems and improvements. Define the pass in the medium's own terms: load the page and click through it, run the script on real input, render and watch the video. See the `references/goal_prompt_patterns.md` section below for per-medium defaults.
6. **Delivery.** Exactly where results land and what gets served back: the link, the file path, the post URL.
7. **Goal line + autonomy directive.** Close with one sentence: "[X with Y and Z] is your /goal. Work completely autonomously and do not ask me for anything until you are all done." For 3+ independent units, add a nudge to parallelize with subagents.

**Length target: 150–350 words** — long enough for stakes, tools, and verification; short enough that nothing dilutes the goal line.

### 5. Self-check, then deliver

Fix any miss before shipping: (1) deliverable + quantity concrete enough that a stranger could judge done; (2) every named resource verified in step 3; (3) creative-freedom clause present; (4) verification loop present and matched to the medium; (5) destination explicit; (6) ends with the goal line + autonomy directive, 150–350 words.

The mechanically checkable subset (word count, goal line, autonomy directive, verification/freedom/destination language) can be run: `python3 the `scripts/goal_prompt_self_check.py` section below -` with the draft on stdin — exit 0 means those checks pass; judgment calls (1) and (2) stay yours.

Output the prompt in a single fenced code block, then a short **Assumptions** list (2–4 bullets) so the user can correct any gap-fill with one line. Nothing else — no preamble above the code block.

## Anti-patterns

Never ship a prompt that: **micromanages the how** (step-by-step strangles the session); **names phantom resources** (unverified = dead-end hunt); **has unverifiable done-ness** (session declares victory early); **buries the goal line** (nothing comes after it); **invents stakes** (false urgency trains the user to write fiction); or follows an **interview spiral** (one question batch max). Failure-mode detail and a second worked example (non-web medium) live in the `references/goal_prompt_patterns.md` section below.

## Example

**Ramble:** "I want like 5 different landing pages for my free prompt pack thing, they should all look totally different and crazy good, put them up somewhere I can look at them"

**Output:**

```
I want you to build 5 landing pages for my free prompt pack, each one fundamentally different from the others, as a way to show me the strongest possible range of directions before I pick one. These will be seen by my audience, so the bar is high: exceptional typography, striking layouts, and motion that feels designed rather than templated. Each page needs a headline, proof, and a single email-capture CTA for the prompt pack. You have total creative freedom on the visual direction of each one. You can generate any imagery you need with whatever image tools you have available, and you can accomplish this in many ways using many workflows, so before you start, take stock of the tools and MCPs you actually have, go find or fetch any references, libraries, or assets you need along the way, and show me what you are capable of. Before you ok each page, do at least three iteration passes: load the live page, click through every element, check it at mobile width, and go back through with a fine-toothed comb looking for design problems and opportunities to improve. Parallelize across subagents so the pages develop independently. When all 5 are done, deploy them to Netlify and serve me the 5 links with a one-line description of each direction. 5 fundamentally different prompt pack landing pages, live on Netlify with three iteration passes each, is your /goal. Work completely autonomously and do not ask me for anything until you are all done.
```

**Assumptions:**
- CTA is email capture for the prompt pack (review candidates, not live pages — no marketing-automation wiring)
- Netlify for hosting since you said "put them up somewhere"
- Each page gets a distinct visual direction so you see the full range before committing

---

*Derived from [duncan-buildroom/freeskills](https://github.com/duncan-buildroom/freeskills) `fable-goal` ("free to use and modify"). Substantially restructured: wrong-tool check, observable-done principle, six-slot extraction, per-medium verification defaults, six-point self-check, anti-pattern list, second worked example.*

## references/goal_prompt_patterns.md (inlined)

# Goal Prompt Patterns — why the anatomy works

Supporting rationale for the seven-part anatomy in SKILL.md, plus the failure-mode catalog in long form. Read this when adapting the skill to a new medium or when a generated prompt underperforms.

## Why each part exists

**1. Desire + stakes.** Autonomous sessions calibrate effort to perceived importance. A deliverable with a named audience and a real number ("my 40k newsletter subscribers will see this") measurably shifts output quality versus "make me a page." The constraint: stakes must be true. A user who learns to invent audience numbers to juice quality is being trained to lie to their own tools, and the model eventually calibrates to the inflation.

**2. Quality bar.** Adjectives outperform specs for creative work because specs anchor the model to a checklist floor while adjectives set a ceiling to reach for. "Otherworldly beautiful animations" produces more ambitious work than "use CSS transitions of at least 300ms." For non-creative work (a CLI, a pipeline), invert this: concrete behavior beats adjectives ("a dry-run mode that shows me what it would do" > "make it safe").

**3. Tool inventory + discovery mandate.** Two failure modes bracket this part. Naming too much: every named tool is an implicit instruction, and ten named tools reads as a workflow spec — the thing the philosophy says not to write. Naming nothing: the session works from memory, guesses at what exists, and stops short when it hits a gap. The fix is 2–4 verified, load-bearing names plus one sentence of discovery mandate. The discovery sentence matters more than the inventory: it converts "I don't have X" from a stopping condition into a search task.

**4. Creative freedom + decision authority.** Without an explicit grant, capable models default to conservative interpretation and mid-run check-ins — both poison for an autonomous run. The grant has two halves that are easy to conflate: *creative* freedom (visual/structural choices) and *decision* authority (judgment calls like naming, scope edges, tradeoffs get made, not deferred). A prompt can grant the first and still get a session that stops to ask about the second.

**5. Verification loop.** The single highest-leverage part. An autonomous session with no self-check declares victory at first plausible output. "Three iteration passes" works because it is countable — the session can verify its own compliance — and because pass 1 catches errors, pass 2 catches what pass 1's fixes broke, and pass 3 is where polish happens. The pass must be defined in the medium's own terms (load the page, run the script, watch the render); "review your work" without a medium-specific action degrades into re-reading the code.

**6. Delivery.** Ambiguous destinations produce orphaned work: builds that finish in a scratch directory nobody looks at. Naming the destination also names the hand-back artifact (the link, the path), which becomes part of the observable done condition.

**7. Goal line + autonomy directive.** Restating the deliverable as the final sentence exploits recency: it is the last thing in context before the session begins, and it survives context compression in long runs better than a spec buried mid-prompt. The autonomy directive ("do not ask me for anything until you are all done") is load-bearing — without it, sessions surface questions the prompt already answered.

## Failure-mode catalog

| Failure | Symptom in the fresh session | Root cause in the prompt |
|---------|------------------------------|--------------------------|
| Micromanaged how | Mechanical, joyless output; session ignores better paths it noticed | Step-by-step instructions instead of outcome + freedom |
| Phantom resources | Session burns early turns hunting a path/MCP that doesn't exist, sometimes hallucinating around it | Named resource never verified against the live environment |
| Unverifiable done | Session ships first plausible draft; quality lottery | No observable completion condition, no defined pass |
| Buried goal line | Session over-weights a mid-prompt detail, under-delivers the actual goal | Closing sentence isn't the deliverable restated; content after the goal line |
| Invented stakes | Short-term quality bump, long-term calibration rot | Fake audience numbers or false urgency |
| Interview spiral | User abandons the skill; ramble-to-prompt loses its speed advantage | Multi-round questioning instead of one batch + assumptions |
| Scope creep grant | Session builds adjacent things the user never asked for | Freedom clause written without a concrete deliverable to bound it |

The last row is the counterweight to part 4: creative freedom is safe only when part 1 nailed the *what*. Freedom without a concrete deliverable is a scope-creep license.

## Verification defaults by medium

| Medium | The pass is… |
|--------|--------------|
| Web page / app | Load the live page, click every element, check mobile width |
| Script / CLI / automation | Run it on real input end to end; feed it a bad input too |
| Video / animation | Render and watch the whole thing at full speed |
| Written content | Read it aloud pass; check every claim and link |
| Data pipeline / analysis | Run on a real sample; sanity-check the numbers against a known figure |
| Design / image assets | View at actual size and in context, not just the editor |

For anything else, derive the pass from one question: **what would the end user do with this on day one?** The pass is the session doing exactly that. A Slack bot's pass is messaging it. A spreadsheet template's pass is filling it in with real-ish data. An API's pass is calling every endpoint including with malformed input. If you cannot phrase the pass as an action on the finished artifact, the deliverable is not concrete enough yet — go back to part 1.

## Worked example: a non-web medium

**Ramble:** "ugh I keep manually renaming and sorting all the podcast episode files my editor sends me, can you write me a prompt so fable just builds me something for that"

**Output:**

```
I want you to build me a small command-line tool that takes a folder of podcast episode files from my editor and renames and sorts them into my archive automatically, because I currently lose time every week doing this by hand. The tool should figure out the episode number and title from the messy filenames my editor uses, rename each file to a clean consistent pattern, and move it into a per-season folder structure, with a dry-run mode that shows me what it would do before touching anything. You have full freedom on language, structure, and approach — pick whatever makes this most robust and easiest for me to run, and take stock of the tools you actually have before you start, fetching any libraries you need along the way. Before you call it done, do at least three iteration passes: run it end to end on a realistic set of sample files you generate yourself, including at least a few badly named ones and one duplicate, and make sure the dry-run output is honest about what the real run will do. When it works, put the tool and a short README with the exact command I run in a folder called podcast-sorter in my home directory, and show me the dry-run output from your final test. A working, tested podcast file renaming and sorting CLI with dry-run mode, in ~/podcast-sorter with a README, is your /goal. Work completely autonomously and do not ask me for anything until you are all done.
```

**Assumptions:**
- Local CLI in your home directory since you didn't name a destination
- Dry-run mode included because the tool moves your real files
- The session generates its own realistic test fixtures since you didn't provide sample filenames

Note how the quality bar inverted for functional work (concrete behavior — dry-run mode, duplicate handling — instead of adjectives) and the verification pass matched the medium (run end to end on generated fixtures, including bad input).

## Sources

- Duncan / buildroom, [`freeskills/fable-goal`](https://github.com/duncan-buildroom/freeskills) — the upstream skill and the "25 websites" reference example that defines the genre
- Anthropic, [Claude Code best practices](https://www.anthropic.com/engineering/claude-code-best-practices) — verification loops and target-based iteration for agentic runs
- Anthropic, [Effective harnesses for long-running agents](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents) — observable completion conditions; why sessions need self-checkable done states
- Anthropic, [Prompt engineering overview](https://docs.claude.com/en/docs/build-with-claude/prompt-engineering/overview) — clarity of desired outcome over prescriptive process
- This repo's `engineering/agent-harness` references — verifier's law: work you can verify mechanically gets done reliably; work you can't, doesn't

## scripts/goal_prompt_self_check.py (inlined — save as goal_prompt_self_check.py to run)

```python
#!/usr/bin/env python3
"""Self-check runner for generated /goal prompts (fable-goal).

Mechanically verifies the checkable subset of the six-point pre-delivery
self-check from SKILL.md step 5 against a drafted /goal prompt:

  1. Word count inside the 150-350 target band
  2. Goal line present ("... is your /goal")
  3. Autonomy directive present ("work completely autonomously ...")
  4. Verification-loop language present (iteration passes / medium-matched pass)
  5. Creative-freedom grant present
  6. Delivery destination named (link / path / deploy / serve / save)

Points that need judgment (deliverable concreteness, whether named resources
were verified against the live environment) stay with the author — this tool
checks form, not taste.

Deterministic logic. No LLM calls. Stdlib only.

Usage:
    python goal_prompt_self_check.py prompt.txt
    cat prompt.txt | python goal_prompt_self_check.py -
    python goal_prompt_self_check.py --sample
    python goal_prompt_self_check.py prompt.txt --output json

Exit codes: 0 all checks pass, 1 one or more checks fail, 2 usage error.
"""
from __future__ import annotations

import argparse
import json
import re
import sys

WORD_MIN, WORD_MAX = 150, 350

SAMPLE = (
    "I want you to build 5 landing pages for my free prompt pack, each one "
    "fundamentally different from the others, as a way to show me the strongest "
    "possible range of directions before I pick one. These will be seen by my "
    "audience, so the bar is high: exceptional typography, striking layouts, and "
    "motion that feels designed rather than templated. Each page needs a headline, "
    "proof, and a single email-capture CTA for the prompt pack. You have total "
    "creative freedom on the visual direction of each one. You can generate any "
    "imagery you need with whatever image tools you have available, and you can "
    "accomplish this in many ways using many workflows, so before you start, take "
    "stock of the tools and MCPs you actually have, go find or fetch any references, "
    "libraries, or assets you need along the way, and show me what you are capable "
    "of. Before you ok each page, do at least three iteration passes: load the live "
    "page, click through every element, check it at mobile width, and go back "
    "through with a fine-toothed comb looking for design problems and opportunities "
    "to improve. Parallelize across subagents so the pages develop independently. "
    "When all 5 are done, deploy them to Netlify and serve me the 5 links with a "
    "one-line description of each direction. 5 fundamentally different prompt pack "
    "landing pages, live on Netlify with three iteration passes each, is your "
    "/goal. Work completely autonomously and do not ask me for anything until you "
    "are all done."
)

CHECKS = [
    (
        "goal_line",
        "Goal line present ('... is your /goal')",
        re.compile(r"is your /goal", re.IGNORECASE),
    ),
    (
        "autonomy_directive",
        "Autonomy directive present ('work ... autonomously' / 'do not ask me')",
        re.compile(r"(work\s+(completely\s+)?autonomously|do not ask me)", re.IGNORECASE),
    ),
    (
        "verification_loop",
        "Verification loop present (iteration passes / run / load / render / watch / click)",
        re.compile(
            r"(iteration pass|before you (ok|call it done|finish)|"
            r"run it (end to end|on real)|load the (live )?page|render and watch|"
            r"click through)",
            re.IGNORECASE,
        ),
    ),
    (
        "creative_freedom",
        "Creative-freedom grant present ('creative freedom' / 'many ways' / 'full freedom')",
        re.compile(
            r"(creative freedom|full freedom|many ways|show me what you (are capable|can do))",
            re.IGNORECASE,
        ),
    ),
    (
        "destination",
        "Delivery destination named (deploy / serve / link / folder / path / save / publish)",
        re.compile(
            r"(deploy|serve me|the \d*\s*links?\b|a folder called|in my home directory|"
            r"save (it|them|the)|publish|file path|~/[\w./-]+)",
            re.IGNORECASE,
        ),
    ),
]


def run_checks(text: str) -> dict:
    words = len(re.findall(r"\S+", text))
    results = [
        {
            "check": "word_count",
            "label": f"Word count in {WORD_MIN}-{WORD_MAX} band",
            "passed": WORD_MIN <= words <= WORD_MAX,
            "detail": f"{words} words",
        }
    ]
    for key, label, pattern in CHECKS:
        match = pattern.search(text)
        results.append(
            {
                "check": key,
                "label": label,
                "passed": match is not None,
                "detail": f"matched: '{match.group(0)}'" if match else "no match",
            }
        )
    passed = sum(1 for r in results if r["passed"])
    return {
        "results": results,
        "passed": passed,
        "total": len(results),
        "verdict": "PASS" if passed == len(results) else "FAIL",
    }


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Mechanically verify a drafted /goal prompt against the "
        "checkable subset of the fable-goal pre-delivery self-check."
    )
    parser.add_argument("path", nargs="?", help="prompt file to check, or '-' for stdin")
    parser.add_argument("--sample", action="store_true", help="run against the embedded example prompt")
    parser.add_argument("--output", choices=["text", "json"], default="text")
    args = parser.parse_args()

    if args.sample and args.path:
        parser.error("pass either a prompt file or --sample, not both")
    if args.sample:
        text = SAMPLE
    elif args.path == "-":
        text = sys.stdin.read()
    elif args.path:
        try:
            with open(args.path, encoding="utf-8") as f:
                text = f.read()
        except OSError as exc:
            print(f"error: {exc}", file=sys.stderr)
            return 2
    else:
        parser.print_help()
        return 2

    report = run_checks(text)
    if args.output == "json":
        print(json.dumps(report, indent=2))
    else:
        for r in report["results"]:
            mark = "x" if r["passed"] else " "
            print(f"  [{mark}] {r['label']}  ({r['detail']})")
        print(f"\nVerdict: {report['verdict']} ({report['passed']}/{report['total']})")
    return 0 if report["verdict"] == "PASS" else 1


if __name__ == "__main__":
    sys.exit(main())
```
