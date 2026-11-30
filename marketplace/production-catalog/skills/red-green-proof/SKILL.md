---
name: red-green-proof
description: "Turns a suspected bug into a proven one: verify the cause, write a test that FAILS on current code, apply the fix, watch it pass \u2014 then revert the fix and confirm the test goes red again, because a test that passes both ways proves nothing. Invoked bare after a debugging conversation, it takes the target from context. Use when fixing a bug, investigating an incident, or hardening a flaky area. Triggers on \u201c/red-green-proof\u201d, \u201cprove the bug\u201d, \u201cred-green\u201d, \u201cmake the test fail first\u201d."
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined further down as a section with the same name — read that section when the text says to read the file. Nothing was removed; only the file references were rewritten to point at the sections. To run a command that names an inlined file, save that section to the same relative path first.

Inlined files:
- `scripts/README.md`
- `scripts/red_green_evidence.py`

Save the scripts together in one folder before running them.

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.

- `README.md` — EXCLUDED: plugin README.md — not referenced by the skill text; not bundled.


# Red-Green-Proof

A bug is not fixed because the tests pass. A bug is fixed when a test **fails without your fix and passes with it**, and you have watched it do both.

## Overview

Use this skill when a bug, incident, flaky test, or unproven regression test is
under investigation. It applies a strict red-green-red loop: establish the
cause, observe a focused test fail, make the smallest fix, then remove the fix
and observe the test fail again. The final revert is the proof that the test is
actually coupled to the defect.

## Workflow

Keep evidence for each phase separate. A test command that exits zero is not
evidence that it exercised the defect; record the assertion and the observed
failure or success. Do not proceed when the current phase is unobserved.

Before changing code, identify the exact test command and expected red signal.
After the fix, run that same command without changing its assertions. During
the revert, use the same command again and preserve the failure output. Restore
the fix before running the broader suite.

## Proactive Triggers

- A pull request adds a regression test but no pre-fix failure is recorded →
  ask for the red run before calling it coverage.
- A bug fix changes production code and tests in one step → verify the test
  fails against the parent revision or label the evidence as missing.
- A test uses only mocks or call-count assertions → ask for the observable
  user-facing consequence.
- A test is described as flaky → preserve the failing seed, timing, or
  interleaving before attempting a stabilization fix.

## Output Format

Report each investigation with: (1) target and cause, labeled `Proven`,
`Inferred`, or `Unknown`; (2) the red command and actual failure before the
fix; (3) green and revert-red results with actual output; and (4) final suite
status and remaining uncertainty.

Most "regression tests" written after a fix never had the chance to fail. They are decoration. This skill is the discipline that separates a real test from a decorative one.

## Picking the target

**With an argument**, that is the target: `/red-green-proof the status endpoint reports finished runs as running`.

**With no argument, take the target from the conversation.** The usual case is that you have just spent a long stretch investigating something — the bug is already on screen. Do not ask what to work on. Scan back through the session and pick, in this order:

1. A defect just identified but not yet fixed.
2. A fix applied without a failing test to back it — the most valuable target, because the test still has to be proven load-bearing.
3. A test written but never verified red.
4. Something described as "still open", "not fixed yet", or "characterization only".

State your pick in one line and start:

> Target: the buffer discards events when the flush write fails (`checkpointBuffer.ts:271`). Verifying before writing the test.

Only ask the user if two or more candidates are genuinely equal in priority — then list them as a short numbered choice and stop. If several *related* defects came up, handle them one at a time through the full loop rather than batching; each needs its own red.

If nothing in the conversation qualifies, say so and ask for a target rather than inventing one.

## The loop

Run these in order. Do not skip 1, and never skip 4.

### 1. Verify the cause. Do not infer it.

Before you write a line of test code, establish what actually happened using evidence you can point at: the real record from the database or API, the real log line, the actual source of the function you are blaming.

Say which of these you have:

- **Proven** — I read the value / ran the code / pulled the record.
- **Inferred** — consistent with the evidence, but I have not confirmed it.
- **Unknown** — I cannot determine this from what is available.

State the label out loud. If the honest answer is Unknown, say so and name the one artifact that would settle it. A confident wrong cause costs more than an admitted gap, because it sends the fix to the wrong place.

Two traps worth naming:
- **A plausible mechanism is not the mechanism.** Rank candidates, then go rule them out one at a time by reading code, not by reasoning about it.
- **Check whether the "bug" was deliberate.** `git log -S '<the exact line>'` and read the commit. If a test already asserts the current behaviour, someone may have wanted it. Understand why before you invert it.

### 2. Write the test. Watch it fail.

The test must fail **against the code as it is right now**, before any fix exists.

Name it after the defect, not the function: `reveals bug: stale status shadows a terminal event`, not `test inferStatus`.

Assert the observable consequence a user or caller would see — the wrong status, the lost record, the 500 — not an internal call count. Call counts pass for the wrong reasons.

If it does not fail, you have not reproduced the bug. Go back to step 1.

### 3. Fix it.

Smallest change that makes the failing test pass. If the fix needs to be large, the test was probably too broad — narrow it and split.

### 4. Revert the fix. Confirm red. ← the whole point

Put the buggy code back, run the test, and **watch it fail**. Then restore the fix.

```bash
cp path/to/fixed.ts /tmp/fix.bak
# revert the fix (edit, patch, or git stash the single file)
<run the specific test>          # MUST fail here
cp /tmp/fix.bak path/to/fixed.ts
<run the specific test>          # green again
```

If it stayed green, **the test is fake**. Not "probably fine" — fake. Rewrite it and repeat.

This is not paranoia. It catches a specific, common failure: a test that exercises a path adjacent to the bug rather than the bug. Two real examples:

- A concurrency test modelled two writers but had no `await` between each writer's read and its write. Both ran to completion atomically, never interleaved, and the test passed with the lock removed. Fix: add latency between read and write, mirroring the real network gap.
- A fault-isolation test asserted "no 500 when the store fails", but the injected failure was a *missing* record, which the loader turns into `null` rather than throwing. The error path never ran. Fix: inject a real 500.

Both looked correct on the page. Only the revert exposed them.

### 5. Run everything.

The full suite, plus type checks. A fix that corrects one behaviour often contradicts a test that pinned the old one — which is a finding, not an annoyance. Go read that test and decide deliberately (see step 1).

## When you cannot get a true red

Sometimes the buggy code cannot be invoked: it is a closure inside a 3,000-line factory, a route handler, a private method. Do not fake a behavioural test. Pick one of these and **label it in the file header**:

| Type | Use when | Honesty requirement |
|---|---|---|
| **Extract, then test** | The logic can be moved to a module with injected dependencies | Preferred. Do this if the extraction is small. |
| **Structural test** | The call site cannot be reached, but the invariant is visible in the source | Scan the source and assert the property (e.g. "every write cycle sits inside the lock"). It will name offenders itself. Say in the header that it is structural and should be replaced when the code becomes reachable. |
| **Model test** | Testing an interaction between components you cannot both instantiate | Mirror the real code field-for-field, cite the file:line it models, and note in the header that it is a model. Extra important to run step 4 — models are where fake tests hide. |
| **Characterization test** | Documenting current behaviour you are not fixing yet | Name it as such. Do not call it a regression test. Flag that it will invert when the bug is fixed. |

## Reporting

When you present the work, include:

- What you **proved** vs **inferred** vs still do not know.
- The **revert output** — the actual failure line, not a claim that it failed.
- Which tests are behavioural, structural, model, or characterization.
- Anything you got wrong earlier in the investigation, corrected explicitly.

Do not describe a test as "revealing the bug" unless you have seen it red.

## Anti-patterns

- Writing the test after the fix and never reverting → decoration.
- Asserting a mock was called instead of the user-visible outcome → passes for the wrong reason.
- Widening a test until it passes → deleting the signal.
- Inverting a pre-existing test because it blocks you → check the history first; it may encode a decision.
- Reporting "all green" as success when nothing was ever red.

## One-line version

Red first, green second, **red again on purpose**, then green — and say which parts you actually proved.

## Attribution and License

Originally created and maintained by **RooAGI** as the `rooagi-red-green-proof`
skill. Copyright © 2026 RooAGI. Contributed under the MIT License.

## More in this skill

Load these only when the task needs them.

- the `scripts/red_green_evidence.py` section below --help — Check that a red-green-red evidence record is complete

## scripts/README.md (inlined)

# Scripts

This skill is intentionally script-free. Its evidence comes from the project’s
own test runner and version-control workflow, so no language-specific or
third-party automation is bundled here.

## scripts/red_green_evidence.py (inlined — save as red_green_evidence.py to run)

```python
#!/usr/bin/env python3
"""Check that a red-green-red evidence record is complete."""

import argparse
import json
import sys


MARKERS = {
    "red_before_fix": "RED_BEFORE_FIX",
    "green_after_fix": "GREEN_AFTER_FIX",
    "red_after_revert": "RED_AFTER_REVERT",
}


def inspect(record):
    """Return marker status for an evidence record."""
    present = {name: marker in record for name, marker in MARKERS.items()}
    missing = [name for name, found in present.items() if not found]
    return {"status": "ok" if not missing else "incomplete", "markers": present, "missing": missing}


def main(argv=None):
    parser = argparse.ArgumentParser(
        description="Check red-green-red evidence markers in a test record."
    )
    parser.add_argument("--file", metavar="PATH", help="Read the record from PATH.")
    parser.add_argument("--json", action="store_true", help="Print JSON output.")
    args = parser.parse_args(argv)

    try:
        if args.file:
            with open(args.file, encoding="utf-8") as handle:
                record = handle.read()
        else:
            record = sys.stdin.read()
    except OSError as exc:
        parser.error(str(exc))

    result = inspect(record)
    if args.json:
        print(json.dumps(result, indent=2))
    else:
        print(f"Evidence: {result['status']}")
        for name, found in result["markers"].items():
            print(f"  {'present' if found else 'missing'}: {name}")
    return 0 if result["status"] == "ok" else 1


if __name__ == "__main__":
    raise SystemExit(main())
```
