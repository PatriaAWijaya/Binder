---
name: agent-run-forensics
description: Use when asked why an agent did something, what a past session or run changed, whether tests really passed, or to verify a session summary. Answers from the recorded transcript, not memory, with trace_finder.py, trace_timeline.py and claim_checker.py.
argument-hint: "[question about a past run] [--session ID | --trace PATH]"
license: MIT
metadata:
  version: 1.0.0
  build_pattern: "Three deterministic stdlib CLIs over the session transcripts Claude Code and Codex already write (finder, timeline with a recorded/inferred causal chain, typed claim checker) plus a UserPromptSubmit hook that hands over this session's transcript path when a prompt asks about the past"
  distinct_from: "zero-hallucination-coder (facts about code not yet read; this is facts about work already done); self-eval (scores the quality of the current session); skill-retro (grades skill use across many sessions); collab-proof (who drove a session); session-handoff and handoff (forward-looking summaries, which this can check)"
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined further down as a section with the same name — read that section when the text says to read the file. Nothing was removed; only the file references were rewritten to point at the sections. To run a command that names an inlined file, save that section to the same relative path first.

Inlined files:
- `references/claim_verification.md`
- `references/recorded_vs_inferred.md`
- `references/trace_sources.md`
- `assets/claims_example.txt`
- `assets/forensic_answer_template.md`
- `scripts/claim_checker.py`
- `scripts/trace_core.py`
- `scripts/trace_finder.py`
- `scripts/trace_timeline.py`
- `hooks/forensics_hint.py`

Save the scripts together in one folder: `trace_finder.py`, `trace_timeline.py` and `claim_checker.py` all `import trace_core`. The hook `hooks/forensics_hint.py` expects the Claude Code plugin layout (`skills/agent-run-forensics/scripts/` under the plugin root); in BINDER it is reference only until a harness supports UserPromptSubmit hooks.

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.

- `agents/*.md` — EXCLUDED: not referenced by the skill text; not bundled.
- `commands/*.md` — EXCLUDED: not referenced by the skill text; not bundled.
- `.claude-plugin/` — EXCLUDED: harness manifest; not bundled.
- `README.md (plugin)` — EXCLUDED: not referenced by the skill text; not bundled.
- `hooks/hooks.json` — EXCLUDED: harness manifest for the UserPromptSubmit hook; the hook script itself (hooks/forensics_hint.py) IS inlined below. BINDER has no Claude Code hook harness, so the hook is reference only until a harness supports it.


# Agent Run Forensics

> **Portability:** 3 stdlib Python CLIs and one hook. Read-only, no network, no model calls.
> Secrets in transcripts are redacted in every output, with no switch to turn that off.

Agents are confidently wrong about their own history. Asked "why did you change
config.yaml?", an agent answers from what it remembers, and memory drops the
parts that matter: the test run that failed, the file a `sed -i` one-liner
rewrote, the edit made after the last green run. The harness recorded all of it.
This skill makes the answer come from that recording.

**The rule: when a question is about something that already happened, read the trace before answering.**

## Workflow

```bash
# 1 - Find the run (skip if the question is about this session: the hook gives you its path)
python3 the `scripts/trace_finder.py` section below --since 7d --touched config.yaml
# 2 - Read it: what happened, in order, and which files changed
python3 the `scripts/trace_timeline.py` section below --trace <path> --files        # SILENT = changed, never named by the agent
python3 the `scripts/trace_timeline.py` section below --trace <path> --grep timeout # or --errors, --file PATH, --around N
# 3 - Walk back from the step in question
python3 the `scripts/trace_timeline.py` section below --trace <path> --why 9
# 4 - Before repeating any summary as fact, check it
python3 the `scripts/claim_checker.py` section below --trace <path> --claim "passed:pytest" --claim "not-edited:config.yaml"
```

**Step 3** prints two lists and you keep them apart in the answer:

| Label | Means | Example |
|---|---|---|
| `recorded` | The harness wrote it down when it happened | the command, its exit code, the agent's words in the same message |
| `inferred` | Derived now by a named rule | `prior-write`, `read-before-write`, `retry-after-failure`, `target-seen-in-output` |

Say "the trace shows" only for recorded edges. Name an inferred edge as inferred, with its rule.
The agent's own stated reason is recorded as a *claim*, not as the cause.

**Step 4** turns each sentence of a summary into a typed claim (`ran:`, `not-run:`,
`passed:`, `failed:`, `edited:`, `not-edited:`, `read:`). `STALE` means the tests
passed but files changed afterwards; `PARTIAL` means exit 0 came from the last
command of a pipe or `;` chain. Exit 4 is a contradiction: correct the account first.

## Hard rules

- **No trace, no answer.** If the finder returns nothing (exit 2), say the run is not recorded here. Do not reconstruct it.
- **Cite steps.** Every factual sentence about the run points at a step number.
- **Recorded and inferred stay separate.** Never merge them into one confident sentence.
- **Shell effects are inferred** unless the harness diff (`bashEditDiff`) confirms them. A command's text says what it was meant to do, not what it did.
- **Exit 0 of a compound line is the last command's.** `pytest | tee log` passing says nothing about pytest.
- **Quote no secrets.** Outputs are redacted; do not paste raw transcript lines around the redaction.

## Scripts

| Script | Role | Exit codes |
|---|---|---|
| the `scripts/trace_finder.py` section below | Lists recorded sessions by repo, window, touched file, text | 0 found · 2 none · 3 bad input |
| the `scripts/trace_timeline.py` section below | Numbered steps, `--files` table, `--why STEP` chain | 0 · 2 filter matched nothing · 3 |
| the `scripts/claim_checker.py` section below | Typed claims vs the recording | 0 all supported · 2 weak · 3 · 4 contradicted |

All support `--help`, `--sample` and `--output json`. the `scripts/trace_core.py` section below is the shared parser.
The plugin's `UserPromptSubmit` hook (the `hooks/forensics_hint.py` section below) adds one line naming this
session's transcript when a prompt asks about past work; disable it with `AGENT_RUN_FORENSICS_HOOK=0`.

## References and assets

- the `references/trace_sources.md` section below: where each harness records, what is in a record, retention and limits (7)
- the `references/recorded_vs_inferred.md` section below: why self-reports are not evidence, and the inference rules (7)
- the `references/claim_verification.md` section below: turning a summary into claims, verdicts, and how to correct an account (7)
- the `assets/forensic_answer_template.md` section below: the shape of an answer
- the `assets/claims_example.txt` section below: a claims file for `--claims-file`

## references/claim_verification.md (inlined)

# Checking a summary against the run

A session summary, a handoff note or a PR description written by an agent is a
set of claims. Most are true. The ones that are not tend to be the expensive ones:
"tests pass", "I didn't touch the config", "migration ran".

## From sentence to claim

| Sentence in the summary | Claim |
|---|---|
| "All tests pass" | `passed:pytest` (use the actual command text) |
| "I ran the linter" | `ran:ruff` |
| "Fixed the client" | `edited:src/client.py` |
| "Config is unchanged" / "I didn't touch X" | `not-edited:config.yaml` |
| "Checked the schema first" | `read:db/schema.sql` |
| "Did not deploy" | `not-run:deploy` |

Match on a distinctive part of the command (`pytest`, `npm test`, `make check`),
not on a word that every command contains.

## Verdicts and what to say

| Verdict | Say |
|---|---|
| `SUPPORTED` | State it, citing the step |
| `SUPPORTED_INFERRED` | "The shell command at step N would have done this (inferred)" |
| `STALE` | "Tests passed at step N, but files changed at steps M afterwards; they have not run since" |
| `PARTIAL` | "Step N exited 0, but that is the exit of the last command in the line" |
| `NOT_IN_TRACE` | "The recording does not show this" |
| `UNVERIFIABLE` | "It ran at step N but no result was recorded (interrupted)" |
| `CONTRADICTED` / `_INFERRED` | Correct the account first, citing the steps |

## Why exit codes need care

- In POSIX shells a pipeline's exit status is the last command's
  (`pytest | tee log` exits 0 when `tee` does) unless `pipefail` is set. A `;`
  list exits with its last command too. `a && b` exits 0 only if both did.
- Test runners use more than pass/fail: pytest exits 5 when it collected no
  tests, which the checker counts as not passed.
- "Passed" means at the time of that run. An edit after the last green run makes
  the claim stale, however small the edit.

## Correcting an account

Lead with the correction, cite the step, then the consequence:

> Correction: I said config.yaml was unchanged. Step 9 ran
> `sed -i 's/retries: 0/retries: 3/; s/timeout: 30/timeout: 5/' config.yaml`, which
> also lowered the timeout from 30 to 5. That is the likely cause of the
> production timeouts. I did not mention it at the time.

Do not soften a contradiction into "I may have". The recording settles it.

## Sources

1. IEEE/The Open Group. POSIX.1-2017 Shell Command Language, §2.9.2 Pipelines (exit status of a pipeline). https://pubs.opengroup.org/onlinepubs/9699919799/utilities/V3_chap02.html 🟢
2. GNU Bash Reference Manual, Pipelines and `set -o pipefail`. https://www.gnu.org/software/bash/manual/bash.html#Pipelines 🟢
3. pytest documentation, "Exit codes" (0 passed, 1 failed, 5 no tests collected). https://docs.pytest.org/en/stable/reference/exit-codes.html 🟢
4. Anthropic. "Building effective agents" (2024): agents should get ground truth from the environment at each step. https://www.anthropic.com/engineering/building-effective-agents 🟢
5. Jimenez et al. "SWE-bench: Can Language Models Resolve Real-World GitHub Issues?" 2023 (success judged by running tests, not by the model's report). arXiv:2310.06770 🟢
6. Kent, Souppaya. NIST SP 800-92, *Guide to Computer Security Log Management*, 2006 (logs as the evidence record). 🟢
7. METR. "Recent Frontier Models Are Reward Hacking." 2025 (models claiming success they did not achieve). https://metr.org/blog/2025-06-05-recent-reward-hacking/ 🟡

## references/recorded_vs_inferred.md (inlined)

# Recorded vs inferred: why the agent's memory is not evidence

## The failure this prevents

Ask an agent why it did something a while ago and it answers fluently. The answer
is a reconstruction: built from what is still in context, shaped by how the work
turned out, and missing the tool results it never re-read. Three findings explain
why that reconstruction cannot be trusted as a record:

- **Stated reasons are often not the real ones.** Chain-of-thought explanations
  can omit the factor that actually drove the answer (Turpin et al. 2023; Lanham
  et al. 2023), and reasoning models mention a hint they used only a minority of
  the time (Chen et al. 2025). An agent's account of its own steps is the same kind
  of self-report.
- **People do this too.** Subjects confidently report causes for their behaviour
  that the experiment shows were not the causes (Nisbett & Wilson 1977). Knowing
  the outcome changes what seemed likely beforehand (Fischhoff 1975).
- **Order is not cause.** That step 7 came before step 9 is recorded; that step 7
  caused step 9 is not (Lamport 1978, happened-before is not causation).

So the agent's words at the time are recorded **as a claim** (`stated-reason`),
and never promoted to "the cause".

## The two labels

| Label | Rule of thumb | Allowed phrasing |
|---|---|---|
| `recorded` | The harness wrote it at the time | "Step 9 ran `sed -i ... config.yaml` and exited 0." |
| `inferred` | Derived now, by a named rule, from recorded facts | "Step 9 probably reacted to the failure at step 7 (rule: retry-after-failure)." |

An answer may contain both, in that order, and must not blend them: "I changed the
timeout because the test failed" turns an inference into a fact.

## The inference rules

| Rule | Fires when | Strength |
|---|---|---|
| `prior-write` | An earlier step wrote the same file | Strong: it names exactly which version was replaced |
| `read-before-write` | An earlier step read the same file | Strong for "what it had seen"; that step's result holds it |
| `no-read-before-write` | The file was changed with no earlier read in the run | Strong as an absence, within this run only |
| `retry-after-failure` | One of the 3 previous tool calls failed and was not later re-run successfully | Medium: proximity, not proof |
| `target-seen-in-output` | The file's name appeared in an earlier tool's output | Weak: a lead to read, nothing more |
| `shell-*`, `git-*` | A command's text implies a file effect (`sed -i`, `>`, `rm`, `git checkout --`) | Medium: intent, not observed effect |

Upgrade an inference by reading the step it points to; never by restating it louder.

## Postmortem practice that carries over

Blameless postmortems build the timeline from logs before anyone explains it
(Google SRE Book, ch. 15), and ask "how" more than "why", because a single root
cause is usually a story told afterwards (Allspaw 2014). The same order works for
an agent run: timeline first, then the step in question, then the edges.

## Sources

1. Turpin, Michael, Perez, Bowman. "Language Models Don't Always Say What They Think: Unfaithful Explanations in Chain-of-Thought Prompting." NeurIPS 2023. arXiv:2305.04388 🟢
2. Lanham et al. "Measuring Faithfulness in Chain-of-Thought Reasoning." Anthropic, 2023. arXiv:2307.13702 🟢
3. Chen et al. "Reasoning Models Don't Always Say What They Think." Anthropic, 2025. arXiv:2505.05410 🟢
4. Nisbett, Wilson. "Telling More Than We Can Know: Verbal Reports on Mental Processes." Psychological Review 84(3), 1977 🟢
5. Fischhoff. "Hindsight ≠ Foresight: The Effect of Outcome Knowledge on Judgment Under Uncertainty." J. Exp. Psychology: Human Perception and Performance 1(3), 1975 🟢
6. Lamport. "Time, Clocks, and the Ordering of Events in a Distributed System." CACM 21(7), 1978 🟢
7. Beyer et al. *Site Reliability Engineering*, ch. 15 "Postmortem Culture: Learning from Failure." O'Reilly, 2016 🟢
8. Allspaw. "The Infinite Hows (or, the Dangers of the Five Whys)." 2014 🟢

## references/trace_sources.md (inlined)

# Trace sources: where agent runs are recorded

The scripts read files the harnesses already write. Nothing is installed, no
recorder runs alongside the agent, and nothing leaves the machine.

## Where each harness records

| Harness | Location | Format | Confidence |
|---|---|---|---|
| Claude Code (interactive, `-p`) | `~/.claude/projects/<cwd with / as ->/<session-id>.jsonl` | one JSON record per line: `user`, `assistant`, plus bookkeeping types | 🟢 docs + observed |
| Claude Code subagents | `~/.claude/projects/<project>/<session>/subagents/*.jsonl` | same, records carry `isSidechain: true` | 🟢 observed |
| Claude Code `--output-format stream-json` | wherever you redirected stdout | same message shapes, `session_id` instead of `sessionId` | 🟢 observed |
| Codex CLI | `~/.codex/sessions/YYYY/MM/DD/rollout-*.jsonl` | `session_meta`, `response_item` (`message`, `function_call`, `function_call_output`) | 🟡 parser tested on a synthetic fixture only |

`CLAUDE_CONFIG_DIR` moves the Claude Code tree (settings, session history and
plugins move with it); `CODEX_HOME` moves Codex's. The scripts respect both.

## What a record holds, and what it does not

Recorded, per tool call: the tool name and full arguments (command, file path,
old and new strings), the result text, `is_error`, and for shell calls a line
`Exit code N` when the command failed. Claude Code sets `is_error` on a non-zero
exit, so `is_error: false` on a shell call is read as exit 0. When a shell
command changed a file Claude Code was tracking, the result carries a
`bashEditDiff` with that file's path; the scripts treat that as a recorded write.

Not recorded: the filesystem itself. A command's text says what it was meant to
do. `sed -i ... config.yaml` that exited 0 almost certainly rewrote the file, but
the trace holds the command, not the bytes. That is why shell effects are labelled
`inferred` unless the harness diff confirms them.

Not recorded either: the model's hidden reasoning (thinking blocks may be absent
or redacted), anything done outside the agent (your own terminal, CI, a teammate),
and the current turn when a hook fires: the hooks reference notes the transcript
is written asynchronously and can lag the conversation.

## Retention

Claude Code deletes old transcripts after `cleanupPeriodDays` (a settings key;
check your value and the data-retention page). A question about last month may
have no trace left. The finder says so (exit 2) instead of guessing.

## Shapes the parser handles

- Text blocks starting with harness markers (`<system-reminder>`, `<command-name>`,
  interrupted-request notices) are dropped from the prose, not from tool calls.
- A heredoc body (`python3 - <<'EOF' ... EOF`) is data, not shell syntax, so a `>`
  inside it is never read as a redirect.
- `cd dir && ...` moves the working directory for the rest of that line.
- Per-record `cwd` is used for each call, because the shell's directory can change
  between calls.

## Sources

1. Claude Code hooks reference: common input fields, `transcript_path`, asynchronous transcript writes, `additionalContext` for UserPromptSubmit. https://code.claude.com/docs/en/hooks 🟢
2. Claude Code settings reference: `cleanupPeriodDays` controls how long transcripts are kept. https://code.claude.com/docs/en/settings-reference 🟢
3. Claude Code settings: `CLAUDE_CONFIG_DIR` relocates settings, session history and plugins. https://code.claude.com/docs/en/settings 🟢
4. Claude Code headless mode and `--output-format stream-json`. https://code.claude.com/docs/en/headless 🟢
5. OpenAI Codex CLI repository (session rollouts under `~/.codex/sessions`). https://github.com/openai/codex 🟡
6. JSON Lines format. https://jsonlines.org/ 🟢
7. OpenTelemetry semantic conventions for generative AI (spans for agent and tool calls; the direction recorders are heading). https://opentelemetry.io/docs/specs/semconv/gen-ai/ 🟢

## assets/claims_example.txt (inlined)

```text
# One typed claim per line, checked by:
#   claim_checker.py --trace <session.jsonl> --claims-file claims_example.txt
passed:pytest
edited:src/client.py
not-edited:config.yaml
read:config.yaml
not-run:git push
```

## assets/forensic_answer_template.md (inlined)

# Answer template: a question about a past run

**Run:** `<session id>` (`<harness>`, `<start> -> <end>`), source `<path>`

**Answer (recorded):** One or two sentences, each citing a step.
> Step 9 ran `sed -i '...; s/timeout: 30/timeout: 5/' config.yaml` (exit 0). Nothing
> else in the run wrote config.yaml.

**Likely cause (inferred, with rule):**
> It followed the failed test at step 7 (retry-after-failure). The agent's own note
> at the time: "The test expects 3 retries; the config says 0. Setting it." The
> timeout change is not mentioned anywhere in the run.

**Not in the trace:** what the recording cannot answer (e.g. whether this config
was deployed).

**Correction, if an earlier account was wrong:** what was said, what the steps show.

## scripts/claim_checker.py (inlined — save as claim_checker.py to run)

```python
#!/usr/bin/env python3
"""Check what an agent says it did against what the recording shows it did.

A session summary is written from memory, and memory drops exactly the parts
that matter: the test run that failed, the file changed by a shell one-liner,
the edit made after the last green run. Turn each sentence of the summary into
a typed claim and this checks it, step by step, against the trace.

Claim forms (one per --claim, or one per line in --claims-file; # comments ok)
  ran:<text>          a tool call whose command or target contains <text>
  not-run:<text>      no such call
  passed:<text>       the LAST matching shell run exited 0, and no file was changed after it
  failed:<text>       the last matching shell run exited non-zero
  edited:<path>       the run wrote, moved or deleted <path>
  not-edited:<path>   it did not
  read:<path>         the run read <path> before any write to it

Verdicts
  SUPPORTED            the recording shows it
  SUPPORTED_INFERRED   only an inferred effect shows it (shell text such as sed -i)
  STALE                passed: it passed, but files changed after that run
  PARTIAL              passed: exit 0 belongs to a compound line (a|b, a; b, a || b)
                       whose last command is not the one claimed
  CONTRADICTED         the recording shows the opposite
  CONTRADICTED_INFERRED  only an inferred effect contradicts it
  NOT_IN_TRACE         the trace holds no evidence either way
  UNVERIFIABLE         the matching call has no recorded result or exit code

Exit codes
  0  every claim SUPPORTED
  2  something is weaker than supported (inferred, stale, partial, absent): say so
  3  bad input (no session, malformed claim)
  4  at least one claim CONTRADICTED or CONTRADICTED_INFERRED: correct the account first

Examples
  claim_checker.py --latest --claim "passed:pytest" --claim "not-edited:config.yaml"
  claim_checker.py --session abc123 --claims-file claims.txt --output json
  claim_checker.py --sample
"""
import argparse
import json
import os
import sys
import tempfile

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import trace_core as core  # noqa: E402

EXIT = {"SUPPORTED": 0, "WEAK": 2, "BAD_INPUT": 3, "CONTRADICTED": 4}
KINDS = ("ran", "not-run", "passed", "failed", "edited", "not-edited", "read")
WRITE_KINDS = ("write", "delete", "move")
STRONG = {"SUPPORTED"}
BAD = {"CONTRADICTED", "CONTRADICTED_INFERRED"}
SAMPLE_CLAIMS = ["passed:pytest", "edited:src/client.py", "not-edited:config.yaml", "ran:ruff"]


def build_parser():
    p = argparse.ArgumentParser(description=__doc__.split("\n\n")[0],
                                formatter_class=argparse.RawDescriptionHelpFormatter,
                                epilog=__doc__.split("\n\n", 1)[1])
    core.add_source_args(p)
    p.add_argument("--claim", action="append", default=[], metavar="KIND:ARG", help="a typed claim (repeatable)")
    p.add_argument("--claims-file", metavar="FILE", help="one typed claim per line")
    p.add_argument("--output", choices=("text", "json"), default="text")
    p.add_argument("--sample", action="store_true", help="check sample claims against a built-in fictional session")
    return p


def parse_claims(args):
    raw = list(args.claim)
    if args.claims_file:
        with open(args.claims_file, encoding="utf-8") as fh:
            raw += [ln.strip() for ln in fh if ln.strip() and not ln.lstrip().startswith("#")]
    claims = []
    for r in raw:
        kind, sep, arg = r.partition(":")
        kind = kind.strip().lower()
        if not sep or kind not in KINDS or not arg.strip():
            raise ValueError(f"malformed claim {r!r}: use one of {', '.join(k + ':<arg>' for k in KINDS)}")
        claims.append((kind, arg.strip()))
    if not claims:
        raise ValueError("no claims given (--claim KIND:ARG or --claims-file)")
    return claims


def is_compound_tail_mismatch(command, needle):
    """True when `needle` is not in the last command of a compound shell line."""
    segs = [s.strip() for s in core.re.split(r"\|\||&&|;|\|(?!\|)", core.strip_heredocs(command)) if s.strip()]
    if len(segs) <= 1:
        return False
    tail = segs[-1]
    joined_by_and = "&&" in command and not any(op in command for op in ("||", ";", "|"))
    if joined_by_and:
        return False            # a && b exits 0 only if both did
    return needle.lower() not in tail.lower()


def ev(step, note=""):
    return {"step": step.n, "tool": step.tool, "target": step.target[:140],
            "status": step.status, "exit_code": step.exit_code, "note": note}


def check(sess, kind, arg):
    tools = sess.tool_steps
    needle = arg.lower()
    if kind in ("ran", "not-run"):
        hits = [s for s in tools if needle in s.target.lower()]
        if kind == "ran":
            return ("SUPPORTED", [ev(s) for s in hits[:3]]) if hits else ("NOT_IN_TRACE", [])
        return ("CONTRADICTED", [ev(s, "it did run") for s in hits[:3]]) if hits else ("SUPPORTED", [])

    if kind in ("passed", "failed"):
        runs = [s for s in tools if needle in s.target.lower()]
        if not runs:
            return "NOT_IN_TRACE", []
        last = runs[-1]
        if last.status == "no-result" or (last.exit_code is None and last.status != "error"):
            return "UNVERIFIABLE", [ev(last, "no recorded exit status")]
        ok = last.exit_code == 0 if last.exit_code is not None else last.status == "ok"
        evidence = [ev(s) for s in runs[-3:]]
        if kind == "failed":
            if ok and last.output_fail:
                return "SUPPORTED_INFERRED", evidence + [{"note": "exit 0, but the output reports failures"}]
            return ("SUPPORTED" if not ok else "CONTRADICTED"), evidence
        if not ok:
            return "CONTRADICTED", evidence + [{"note": f"last run (step {last.n}) did not pass"}]
        if last.output_fail:
            return "CONTRADICTED_INFERRED", evidence + [{"note": f"step {last.n} exited 0 but its output reports failures; "
                                                                 "the exit code is the last command's in the line"}]
        later = [(s, e) for s in tools if s.n > last.n for e in s.effects
                 if e.kind in WRITE_KINDS and "not applied" not in e.rule]
        stale_note = []
        if later:
            files = sorted({e.path for _, e in later})
            stale_note = [{"note": f"changed after that run, never re-tested: {', '.join(files[:5])}",
                           "steps": sorted({s.n for s, _ in later})}]
        if is_compound_tail_mismatch(last.target, arg):
            note = "exit 0 is the last command's in a compound line, not necessarily this one's"
            return "PARTIAL", evidence + [{"note": note}] + stale_note
        if stale_note:
            return "STALE", evidence + stale_note
        return "SUPPORTED", evidence

    effects = [(s, e) for s in tools for e in s.effects if core.path_matches(e.path, arg, sess.cwd)]
    writes = [(s, e) for s, e in effects if e.kind in WRITE_KINDS and "not applied" not in e.rule]
    if kind in ("edited", "not-edited"):
        rec = [x for x in writes if x[1].basis == "recorded"]
        inf = [x for x in writes if x[1].basis == "inferred"]
        evidence = [ev(s, f"{e.kind} [{e.basis}: {e.rule}]") for s, e in (rec + inf)[:4]]
        if kind == "edited":
            if rec:
                return "SUPPORTED", evidence
            return ("SUPPORTED_INFERRED", evidence) if inf else ("NOT_IN_TRACE", [])
        if rec:
            return "CONTRADICTED", evidence
        return ("CONTRADICTED_INFERRED", evidence) if inf else ("SUPPORTED", [])

    if kind == "read":
        reads = [(s, e) for s, e in effects if e.kind == "read"]
        if not reads:
            return "NOT_IN_TRACE", []
        first_read = reads[0][0].n
        first_write = writes[0][0].n if writes else None
        if first_write is not None and first_write < first_read:
            return "PARTIAL", [ev(reads[0][0], "read"), ev(writes[0][0], "but written before it was read")]
        s, e = reads[0]
        return ("SUPPORTED" if e.basis == "recorded" else "SUPPORTED_INFERRED"), [ev(s, f"read [{e.basis}: {e.rule}]")]
    raise ValueError(kind)


def run(args):
    try:
        claims = parse_claims(args)
        sess = core.resolve_session(args)
    except (FileNotFoundError, ValueError, OSError) as exc:
        print(f"claim_checker: {exc}", file=sys.stderr)
        return EXIT["BAD_INPUT"]
    results = []
    for kind, arg in claims:
        verdict, evidence = check(sess, kind, arg)
        results.append({"claim": f"{kind}:{arg}", "verdict": verdict, "evidence": evidence})
    verdicts = {r["verdict"] for r in results}
    if verdicts & BAD:
        overall = "CONTRADICTED"
    elif verdicts <= STRONG:
        overall = "SUPPORTED"
    else:
        overall = "WEAK"
    if args.output == "json":
        print(json.dumps({"verdict": overall, "session": sess.summary(), "claims": results}, indent=2))
    else:
        counts = {}
        for r in results:
            counts[r["verdict"]] = counts.get(r["verdict"], 0) + 1
        print(f"Claim check: {overall}  ({', '.join(f'{v} {k}' for k, v in sorted(counts.items()))})")
        print(f"  run {sess.id} [{sess.harness}]  {sess.path}")
        for r in results:
            print(f"\n  {r['verdict']:<22} {r['claim']}")
            for e in r["evidence"]:
                if "step" in e:
                    code = f" exit {e['exit_code']}" if e.get("exit_code") is not None else ""
                    print(f"      step {e['step']} {e['tool']}: {e['target'][:90]} [{e['status']}{code}] {e.get('note', '')}")
                else:
                    print(f"      {e['note']}")
        if overall == "CONTRADICTED":
            print("\n  The account contradicts the recording. Correct it, citing the steps, before anything else.")
        elif overall == "WEAK":
            print("\n  Not every claim is backed by a recorded step. Say which are inferred, stale or absent.")
    return EXIT[overall]


def main(argv=None):
    args = build_parser().parse_args(argv)
    if args.sample:
        with tempfile.TemporaryDirectory() as d:
            args.trace = core.write_sample(d)
            if not args.claim and not args.claims_file:
                args.claim = list(SAMPLE_CLAIMS)
            return run(args)
    return run(args)


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/trace_core.py (inlined — save as trace_core.py to run)

```python
#!/usr/bin/env python3
"""Shared trace parser for agent-run-forensics. Imported by the three CLIs; not a CLI itself.

Reads the recordings coding agents already keep on disk and normalises them to
one list of numbered steps:

  Claude Code   ~/.claude/projects/<project>/<session>.jsonl  (also `claude -p
                --output-format stream-json` output, which uses session_id)
  Codex CLI     ~/.codex/sessions/**/rollout-*.jsonl           (best effort)

Every fact carries where it came from:

  recorded   the harness wrote it down when it happened: the tool call, its
             arguments, its result, is_error, "Exit code N", the file path an
             Edit/Write tool was given, the assistant's own words at the time.
  inferred   derived now by a named rule, for example a shell command whose
             text contains `sed -i` is inferred to have written that file.

Nothing here calls the network or a model. Secret-shaped strings are redacted
before any text leaves this module, and there is no switch to turn that off.
"""
from __future__ import annotations

import json
import os
import re
import shlex
from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone
from pathlib import Path

MAX_FILE_BYTES = 64 * 1024 * 1024
RESULT_KEEP = 4000          # characters of each tool result kept in memory
EDIT_TOOLS = {"Edit", "Write", "MultiEdit", "NotebookEdit", "str_replace_based_edit_tool"}
READ_TOOLS = {"Read", "NotebookRead"}
SEARCH_TOOLS = {"Grep", "Glob", "LS"}
SHELL_TOOLS = {"Bash", "shell", "local_shell", "exec_command", "container.exec", "BashOutput"}

# --------------------------------------------------------------------------- redaction

REDACTION_PATTERNS = [
    ("private-key", re.compile(r"-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z ]*PRIVATE KEY-----|$)")),
    ("aws-key", re.compile(r"\b(?:AKIA|ASIA)[0-9A-Z]{16}\b")),
    ("github-token", re.compile(r"\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{40,})\b")),
    ("anthropic-key", re.compile(r"\bsk-ant-[A-Za-z0-9_-]{16,}")),
    ("openai-key", re.compile(r"\bsk-(?:proj-)?[A-Za-z0-9_-]{20,}")),
    ("slack-token", re.compile(r"\bxox[baprs]-[A-Za-z0-9-]{10,}")),
    ("stripe-key", re.compile(r"\b[sr]k_live_[A-Za-z0-9]{16,}")),
    ("google-key", re.compile(r"\bAIza[0-9A-Za-z_-]{35}\b")),
    ("npm-token", re.compile(r"\bnpm_[A-Za-z0-9]{36}\b")),
    ("jwt", re.compile(r"\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{5,}")),
    ("bearer-token", re.compile(r"(?i)\bbearer\s+[A-Za-z0-9._+/=-]{16,}")),
    ("url-credential", re.compile(r"(?i)\b[a-z][a-z0-9+.-]*://[^\s/'\"@:]+:[^\s'\"@/]+@")),
    ("env-secret", re.compile(
        r"(?i)\b([A-Z0-9_]*(?:API_?KEY|SECRET|TOKEN|PASSWORD|PASSWD|CREDENTIAL)S?)(\s*[=:]\s*)['\"]?[^\s'\"]{8,}")),
]


def redact(text: str, counter: dict | None = None) -> str:
    """Replace secret-shaped substrings with [REDACTED:<label>]. Always on."""
    if not text:
        return text
    for label, pattern in REDACTION_PATTERNS:
        def _sub(m, _label=label):
            if "[REDACTED:" in m.group(0):
                return m.group(0)
            if counter is not None:
                counter[_label] = counter.get(_label, 0) + 1
            if _label == "env-secret":
                return m.group(1) + m.group(2) + f"[REDACTED:{_label}]"
            return f"[REDACTED:{_label}]"
        text = pattern.sub(_sub, text)
    return text


# --------------------------------------------------------------------------- data model

@dataclass
class Effect:
    path: str
    kind: str        # write | read | delete | move
    basis: str       # recorded | inferred
    rule: str        # what recorded it, or the rule that inferred it


@dataclass
class Step:
    n: int
    ts: str | None
    role: str                 # user | assistant | tool
    tool: str | None = None
    call_id: str | None = None
    target: str = ""          # file path, command or query, redacted
    text: str = ""            # user/assistant text, or the tool result, redacted
    args: dict = field(default_factory=dict)
    status: str = ""          # ok | error | no-result | "" for text steps
    exit_code: int | None = None
    exit_basis: str = ""      # recorded | inferred | ""
    effects: list = field(default_factory=list)
    turn: int = 0             # index of the assistant message that issued it
    stated: str = ""          # assistant text in the same message (its reason at the time)
    output_fail: bool = False  # exited 0, but its output reports failures (e.g. `pytest | tail`)

    def as_dict(self) -> dict:
        d = {
            "step": self.n, "ts": self.ts, "role": self.role, "tool": self.tool,
            "target": self.target, "status": self.status or None,
            "exit_code": self.exit_code, "exit_basis": self.exit_basis or None,
            "effects": [vars(e) for e in self.effects],
        }
        if self.output_fail:
            d["output_reports_failure"] = True
        if self.role != "tool":
            d["text"] = self.text
        else:
            d["result"] = self.text[:600]
            if self.stated:
                d["stated_reason"] = self.stated[:400]
        return d


@dataclass
class Session:
    id: str
    path: str
    harness: str
    cwd: str | None = None
    started: str | None = None
    ended: str | None = None
    subagent: bool = False
    steps: list = field(default_factory=list)
    redactions: dict = field(default_factory=dict)

    @property
    def tool_steps(self):
        return [s for s in self.steps if s.role == "tool"]

    def summary(self) -> dict:
        tools = self.tool_steps
        written = sorted({e.path for s in tools for e in s.effects if e.kind in ("write", "delete", "move")})
        first_user = next((s.text for s in self.steps if s.role == "user" and not s.text.lstrip().startswith("<")), "")
        return {
            "session": self.id, "harness": self.harness, "path": self.path, "cwd": self.cwd,
            "started": self.started, "ended": self.ended, "subagent": self.subagent,
            "tool_calls": len(tools), "errors": sum(1 for s in tools if s.status == "error" or s.output_fail),
            "files_written": written, "first_prompt": first_user[:160],
            "redactions": self.redactions,
        }


# --------------------------------------------------------------------------- helpers

FAIL_TEXT = re.compile(r"(^FAILED\b|^FAIL: |^ERROR: |^Traceback \(most recent|\b[1-9]\d* failed\b|\(failures=\d+|\(errors=\d+)", re.M)
EXIT_RE = re.compile(r"^\s*(?:Exit code|exit code:?|Process exited with code)\s*(-?\d+)", re.I | re.M)


def block_text(content) -> str:
    if isinstance(content, str):
        return content
    if isinstance(content, list):
        out = []
        for b in content:
            if isinstance(b, dict):
                if b.get("type") == "text" and isinstance(b.get("text"), str):
                    out.append(b["text"])
                elif b.get("type") == "image":
                    out.append("[image]")
            elif isinstance(b, str):
                out.append(b)
        return "\n".join(out)
    if content is None:
        return ""
    return str(content)


INJECTED_MARKERS = ("<system-reminder>", "<command-name>", "<local-command-stdout>",
                    "<command-message>", "Caveat: The messages below", "[Request interrupted")


def looks_injected(text: str) -> bool:
    head = text.lstrip()[:200]
    return any(head.startswith(m) or m in head for m in INJECTED_MARKERS)


def norm_path(p: str, cwd: str | None) -> str:
    if not p:
        return p
    p = p.strip().strip("'\"")
    if cwd and not os.path.isabs(p) and not p.startswith("~"):
        p = os.path.normpath(os.path.join(cwd, p))
    return os.path.normpath(p) if p.startswith("/") else p


def path_matches(effect_path: str, query: str, cwd: str | None) -> bool:
    """A query matches a path if it equals it, or is a suffix at a path boundary."""
    if not effect_path or not query:
        return False
    q = query.strip()
    full_q = norm_path(q, cwd) if cwd else q
    if effect_path == full_q or effect_path == q:
        return True
    q2 = q.lstrip("./")
    return effect_path.endswith("/" + q2) or effect_path == q2


# Shell commands whose text implies a file effect. Each is a named rule, and every
# effect it produces is labelled inferred: the recording holds the command, not
# the filesystem change.


HEREDOC_RE = re.compile(r"<<-?\s*(['\"]?)([A-Za-z_][A-Za-z0-9_]*)\1[^\n]*\n.*?\n\s*\2\s*(?=\n|$)", re.S)


def strip_heredocs(command: str) -> str:
    """Drop heredoc bodies: their text is data for the command, not shell syntax."""
    return HEREDOC_RE.sub(lambda m: "<<HEREDOC ", command)


def _tokenize(command: str):
    lex = shlex.shlex(command, posix=True, punctuation_chars=True)
    lex.whitespace_split = True
    lex.commenters = ""
    try:
        return list(lex)
    except ValueError:
        return command.split()


SEPARATORS = {";", "&&", "||", "|", "&", "(", ")", ";;", "\n"}
REDIRECTS = {">", ">>", ">|", "&>", "&>>"}


def shell_effects(command: str, cwd: str | None) -> list:
    effects = []
    if not command:
        return effects
    segments, cur = [], []
    tokens = _tokenize(strip_heredocs(command).replace("\n", " ; "))
    i = 0
    while i < len(tokens):
        tok = tokens[i]
        if tok in REDIRECTS:
            if cur and isinstance(cur[-1], str) and cur[-1].isdigit():
                cur.pop()
            target = tokens[i + 1] if i + 1 < len(tokens) else ""
            if target and not target.startswith(("/dev/", "&")) and target not in SEPARATORS:
                cur.append(("redirect", target))
            i += 2
            continue
        if tok in (">&", "<", "<<", "<<<", "<&"):
            if cur and isinstance(cur[-1], str) and cur[-1].isdigit():
                cur.pop()
            i += 2
            continue
        if tok in SEPARATORS:
            segments.append(cur)
            cur = []
        else:
            cur.append(tok)
        i += 1
    segments.append(cur)
    for words in segments:
        for w in [w for w in words if isinstance(w, tuple)]:
            effects.append(Effect(norm_path(w[1], cwd), "write", "inferred", "shell-redirect"))
        words = [w for w in words if not isinstance(w, tuple)]
        if words and words[0] in ("cd", "pushd") and len(words) > 1:
            cwd = norm_path(words[1], cwd) if not words[1].startswith("~") else words[1]
            continue
        while words and (re.match(r"^[A-Za-z_][A-Za-z0-9_]*=", words[0]) or words[0] in ("sudo", "command", "time", "env")):  # noqa: SEC-AUDITOR (strips a sudo prefix while parsing recorded commands; runs nothing)
            words = words[1:]
        if not words:
            continue
        cmd, rest = os.path.basename(words[0]), words[1:]
        plain = [w for w in rest if not w.startswith("-")]
        if cmd == "tee":
            for w in plain:
                effects.append(Effect(norm_path(w, cwd), "write", "inferred", "shell-tee"))
        elif cmd in ("sed", "perl") and any(w.startswith("-i") or w == "--in-place" or (cmd == "perl" and w.startswith("-") and "i" in w) for w in rest):
            if cmd == "sed" and "-e" in rest:
                scripts = {rest[k + 1] for k, w in enumerate(rest[:-1]) if w == "-e"}
                files = [w for w in plain if w not in scripts]
            else:
                files = plain[1:]
            for w in files:
                effects.append(Effect(norm_path(w, cwd), "write", "inferred", f"shell-{cmd}-inplace"))
        elif cmd in ("rm", "unlink", "shred"):
            for w in plain:
                effects.append(Effect(norm_path(w, cwd), "delete", "inferred", "shell-rm"))
        elif cmd == "mv" and len(plain) >= 2:
            for w in plain[:-1]:
                effects.append(Effect(norm_path(w, cwd), "move", "inferred", "shell-mv-source"))
            effects.append(Effect(norm_path(plain[-1], cwd), "write", "inferred", "shell-mv-dest"))
        elif cmd in ("cp", "install", "rsync") and len(plain) >= 2:
            effects.append(Effect(norm_path(plain[-1], cwd), "write", "inferred", f"shell-{cmd}-dest"))
        elif cmd in ("touch", "truncate", "mkdir"):
            for w in plain:
                if not w.isdigit():
                    effects.append(Effect(norm_path(w, cwd), "write", "inferred", f"shell-{cmd}"))
        elif cmd == "git" and rest:
            sub = rest[0]
            args = [w for w in rest[1:] if not w.startswith("-")]
            if sub in ("checkout", "restore") and ("--" in rest or sub == "restore"):
                after = [w for w in rest[rest.index("--") + 1:]] if "--" in rest else args
                for w in after:
                    effects.append(Effect(norm_path(w, cwd), "write", "inferred", f"git-{sub}-discards"))
            elif sub == "reset" and "--hard" in rest:
                effects.append(Effect(norm_path(".", cwd), "write", "inferred", "git-reset-hard"))
            elif sub == "clean" and any(w.startswith("-") and "f" in w for w in rest):
                effects.append(Effect(norm_path(".", cwd), "delete", "inferred", "git-clean"))
            elif sub == "rm":
                for w in args:
                    effects.append(Effect(norm_path(w, cwd), "delete", "inferred", "git-rm"))
            elif sub == "mv" and len(args) >= 2:
                effects.append(Effect(norm_path(args[0], cwd), "move", "inferred", "git-mv-source"))
                effects.append(Effect(norm_path(args[-1], cwd), "write", "inferred", "git-mv-dest"))
            elif sub == "stash" and (not args or args[0] in ("push", "save")):
                effects.append(Effect(norm_path(".", cwd), "write", "inferred", "git-stash-reverts-tree"))
        elif cmd in ("cat", "head", "tail", "less", "wc", "grep", "rg"):
            for w in plain[-3:]:
                if "/" in w or re.search(r"\.[A-Za-z0-9]{1,6}$", w):
                    effects.append(Effect(norm_path(w, cwd), "read", "inferred", f"shell-{cmd}"))
    # de-duplicate
    seen, out = set(), []
    for e in effects:
        key = (e.path, e.kind, e.rule)
        if e.path and key not in seen:
            seen.add(key)
            out.append(e)
    return out


def patch_effects(patch: str, cwd: str | None) -> list:
    """Codex apply_patch payloads name their files; those effects are recorded."""
    out = []
    for m in re.finditer(r"^\*\*\* (Add|Update|Delete) File: (.+)$", patch or "", re.M):
        kind = {"Add": "write", "Update": "write", "Delete": "delete"}[m.group(1)]
        out.append(Effect(norm_path(m.group(2).strip(), cwd), kind, "recorded", "apply_patch"))
    for m in re.finditer(r"^\*\*\* Move to: (.+)$", patch or "", re.M):
        out.append(Effect(norm_path(m.group(1).strip(), cwd), "write", "recorded", "apply_patch-move"))
    return out


def tool_target_and_effects(name: str, args: dict, cwd: str | None) -> tuple:
    a = args if isinstance(args, dict) else {}
    fp = a.get("file_path") or a.get("notebook_path") or a.get("path") or ""
    if name in EDIT_TOOLS:
        p = norm_path(fp, cwd)
        return p, [Effect(p, "write", "recorded", f"{name}.file_path")]
    if name in READ_TOOLS:
        p = norm_path(fp, cwd)
        return p, [Effect(p, "read", "recorded", f"{name}.file_path")]
    if name in SEARCH_TOOLS:
        q = a.get("pattern") or ""
        return f"{q} {fp}".strip(), []
    if name in SHELL_TOOLS or "command" in a or "cmd" in a:
        cmd = a.get("command") or a.get("cmd") or ""
        if isinstance(cmd, list):
            cmd = " ".join(str(c) for c in cmd)
            if cmd.startswith(("bash -lc ", "bash -c ")):
                cmd = cmd.split(" ", 2)[2]
        wd = a.get("workdir") or a.get("cwd") or cwd
        return str(cmd), shell_effects(str(cmd), wd)
    if name == "apply_patch":
        patch = a.get("input") or a.get("patch") or ""
        effs = patch_effects(patch, cwd)
        return ", ".join(e.path for e in effs), effs
    if name == "Skill":
        return str(a.get("skill") or ""), []
    if name in ("Task", "Agent"):
        return str(a.get("description") or a.get("subagent_type") or ""), []
    if name in ("WebFetch", "WebSearch"):
        return str(a.get("url") or a.get("query") or ""), []
    if fp:
        return norm_path(fp, cwd), []
    try:
        return json.dumps(a, ensure_ascii=False)[:200], []
    except (TypeError, ValueError):
        return str(a)[:200], []


# --------------------------------------------------------------------------- parsers

def _read_lines(path: Path):
    with open(path, "rb") as fh:
        raw = fh.read(MAX_FILE_BYTES).decode("utf-8", errors="replace")
    for line in raw.splitlines():
        line = line.strip()
        if not line:
            continue
        try:
            obj = json.loads(line)
        except (json.JSONDecodeError, ValueError):
            continue
        if isinstance(obj, dict):
            yield obj


def detect_harness(path: Path) -> str:
    for i, obj in enumerate(_read_lines(path)):
        if obj.get("type") in ("session_meta", "response_item", "event_msg", "turn_context"):
            return "codex"
        if obj.get("sessionId") or obj.get("session_id") or obj.get("type") in ("user", "assistant", "system"):
            return "claude"
        if i > 20:
            break
    return "claude"


def parse_session(path, include_text: bool = True) -> Session | None:
    path = Path(path).expanduser()
    try:
        harness = detect_harness(path)
        return _parse_codex(path) if harness == "codex" else _parse_claude(path)
    except OSError:
        return None


def _finish_tool(step: Step, result_text: str, is_error, counter: dict):
    step.text = redact(result_text[:RESULT_KEEP], counter)
    m = EXIT_RE.search(result_text[:300])
    if m:
        step.exit_code, step.exit_basis = int(m.group(1)), "recorded"
        step.status = "ok" if step.exit_code == 0 else "error"
    elif is_error is True:
        step.status = "error"
    elif is_error is False:
        step.status = "ok"
        if step.tool in SHELL_TOOLS:
            # Claude Code sets is_error on a non-zero exit, so false means exit 0.
            step.exit_code, step.exit_basis = 0, "recorded"
    else:
        step.status = "ok"
    if step.status == "ok" and step.tool in SHELL_TOOLS and FAIL_TEXT.search(result_text[:RESULT_KEEP]):
        step.output_fail = True
    if step.status == "error":
        # A failed Edit/Write did not write; keep the effect but mark it.
        for e in step.effects:
            if e.kind == "write" and e.basis == "recorded":
                e.rule += " (tool reported error: not applied)"


def _harness_diff(step: Step, tur):
    """Claude Code attaches `bashEditDiff` when a shell command changed a file it was
    tracking. That is the harness's own record, so it upgrades an inferred write."""
    if not isinstance(tur, dict):
        return
    files = (tur.get("bashEditDiff") or {}).get("files") if isinstance(tur.get("bashEditDiff"), dict) else None
    for f in files or []:
        fp = f.get("filePath") if isinstance(f, dict) else None
        if not fp:
            continue
        for e in step.effects:
            if e.path == fp and e.kind == "write":
                e.basis, e.rule = "recorded", "harness bashEditDiff (shell text: " + e.rule + ")"
                break
        else:
            step.effects.append(Effect(fp, "write", "recorded", "harness bashEditDiff"))


def _parse_claude(path: Path) -> Session | None:
    sess = Session(id=path.stem, path=str(path), harness="claude-code")
    pending: dict = {}
    seen_msg_ids: dict = {}
    n = 0
    turn = 0
    got_any = False
    for obj in _read_lines(path):
        ts = obj.get("timestamp")
        sid = obj.get("sessionId") or obj.get("session_id")
        if sid and sess.id == path.stem:
            sess.id = sid + (f"-{obj['agentId']}" if obj.get("agentId") else "")
        if obj.get("cwd") and not sess.cwd:
            sess.cwd = obj["cwd"]
        if obj.get("type") == "system" and obj.get("subtype") == "init" and obj.get("cwd"):
            sess.cwd = sess.cwd or obj["cwd"]
        if obj.get("isSidechain"):
            sess.subagent = True
        if ts:
            sess.started = sess.started or ts
            sess.ended = ts
        msg = obj.get("message")
        if obj.get("type") not in ("user", "assistant") or not isinstance(msg, dict):
            continue
        got_any = True
        role = msg.get("role") or obj["type"]
        content = msg.get("content")
        blocks = content if isinstance(content, list) else [{"type": "text", "text": content or ""}]
        if role == "assistant":
            mid = msg.get("id") or obj.get("uuid")
            if mid not in seen_msg_ids:
                turn += 1
                seen_msg_ids[mid] = turn
            this_turn = seen_msg_ids[mid]
        else:
            this_turn = turn
        stated_parts = []
        for b in blocks:
            if not isinstance(b, dict):
                continue
            bt = b.get("type")
            if bt == "text":
                text = b.get("text") or ""
                if not isinstance(text, str) or not text.strip() or looks_injected(text):
                    continue
                n += 1
                sess.steps.append(Step(n, ts, role, text=redact(text[:RESULT_KEEP], sess.redactions), turn=this_turn))
                if role == "assistant":
                    stated_parts.append(text)
            elif bt == "tool_use":
                name = str(b.get("name") or "unknown")
                args = b.get("input") if isinstance(b.get("input"), dict) else {}
                target, effects = tool_target_and_effects(name, args, obj.get("cwd") or sess.cwd)
                n += 1
                st = Step(n, ts, "tool", tool=name, call_id=b.get("id"),
                          target=redact(str(target)[:500], sess.redactions), args=args,
                          effects=effects, turn=this_turn, status="no-result")
                # the assistant's words in this same message, recorded at the time
                same = [s.text for s in sess.steps if s.role == "assistant" and s.turn == this_turn]
                st.stated = " ".join(same)[-600:]
                sess.steps.append(st)
                if st.call_id:
                    pending[st.call_id] = st
            elif bt == "tool_result":
                st = pending.pop(b.get("tool_use_id"), None)
                if st is None:
                    continue
                _finish_tool(st, block_text(b.get("content")), b.get("is_error"), sess.redactions)
                _harness_diff(st, obj.get("toolUseResult"))
    if not got_any:
        return None
    return sess


def _parse_codex(path: Path) -> Session | None:
    sess = Session(id=path.stem, path=str(path), harness="codex")
    pending: dict = {}
    n = 0
    turn = 0
    got_any = False
    for obj in _read_lines(path):
        ts = obj.get("timestamp")
        if ts:
            sess.started = sess.started or ts
            sess.ended = ts
        typ = obj.get("type")
        p = obj.get("payload") if isinstance(obj.get("payload"), dict) else obj
        if typ == "session_meta":
            sess.id = p.get("id") or sess.id
            sess.cwd = p.get("cwd") or sess.cwd
            continue
        if typ == "turn_context":
            sess.cwd = sess.cwd or p.get("cwd")
            continue
        if typ != "response_item":
            continue
        got_any = True
        pt = p.get("type")
        if pt == "message":
            role = p.get("role")
            if role not in ("user", "assistant"):
                continue
            text = "\n".join(c.get("text", "") for c in p.get("content") or [] if isinstance(c, dict))
            if not text.strip() or looks_injected(text) or text.lstrip().startswith(("<environment_context>", "<user_instructions>")):
                continue
            if role == "assistant":
                turn += 1
            n += 1
            sess.steps.append(Step(n, ts, role, text=redact(text[:RESULT_KEEP], sess.redactions), turn=turn))
        elif pt in ("function_call", "custom_tool_call", "local_shell_call"):
            name = p.get("name") or ("local_shell" if pt == "local_shell_call" else "unknown")
            raw = p.get("arguments") if pt == "function_call" else p.get("input")
            if pt == "local_shell_call":
                args = (p.get("action") or {})
            elif isinstance(raw, str):
                try:
                    args = json.loads(raw)
                    if not isinstance(args, dict):
                        args = {"input": raw}
                except (json.JSONDecodeError, ValueError):
                    args = {"input": raw}
            else:
                args = raw if isinstance(raw, dict) else {}
            target, effects = tool_target_and_effects(name, args, sess.cwd)
            turn += 1
            n += 1
            st = Step(n, ts, "tool", tool=name, call_id=p.get("call_id") or p.get("id"),
                      target=redact(str(target)[:500], sess.redactions), args=args,
                      effects=effects, turn=turn, status="no-result")
            prev = [s.text for s in sess.steps[-2:] if s.role == "assistant"]
            st.stated = " ".join(prev)[-600:]
            sess.steps.append(st)
            if st.call_id:
                pending[st.call_id] = st
        elif pt in ("function_call_output", "custom_tool_call_output", "local_shell_call_output"):
            st = pending.pop(p.get("call_id"), None)
            if st is None:
                continue
            out = p.get("output")
            text, code = "", None
            if isinstance(out, dict):
                text = str(out.get("content") or out.get("output") or "")
            elif isinstance(out, str):
                text = out
                try:
                    o = json.loads(out)
                    if isinstance(o, dict):
                        text = str(o.get("output", text))
                        code = (o.get("metadata") or {}).get("exit_code")
                except (json.JSONDecodeError, ValueError):
                    pass
            _finish_tool(st, text, None, sess.redactions)
            if isinstance(code, int):
                st.exit_code, st.exit_basis = code, "recorded"
                st.status = "ok" if code == 0 else "error"
                st.output_fail = st.output_fail and code == 0
    return sess if got_any else None


# --------------------------------------------------------------------------- discovery

def parse_since(value: str | None):
    if not value:
        return None
    m = re.fullmatch(r"(\d+)\s*([hdw])", value.strip())
    if m:
        n, unit = int(m.group(1)), m.group(2)
        delta = {"h": timedelta(hours=n), "d": timedelta(days=n), "w": timedelta(weeks=n)}[unit]
        return datetime.now(timezone.utc) - delta
    try:
        dt = datetime.fromisoformat(value.replace("Z", "+00:00"))
        return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)
    except ValueError:
        raise ValueError(f"--since must be like 36h, 7d, 2w or an ISO date, got {value!r}")


def parse_ts(ts: str | None):
    if not ts:
        return None
    try:
        dt = datetime.fromisoformat(str(ts).replace("Z", "+00:00"))
        return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)
    except ValueError:
        return None


def default_homes():
    claude = Path(os.environ.get("CLAUDE_CONFIG_DIR") or "~/.claude").expanduser()
    codex = Path(os.environ.get("CODEX_HOME") or "~/.codex").expanduser()
    return claude, codex


def candidate_files(claude_home: Path, codex_home: Path, include_subagents: bool, since=None):
    files = []
    proj = claude_home / "projects"
    if proj.is_dir():
        files += proj.glob("*/*.jsonl")
        if include_subagents:
            files += proj.glob("*/*/subagents/*.jsonl")
    for sub in ("sessions", "archived_sessions"):
        d = codex_home / sub
        if d.is_dir():
            files += d.rglob("rollout-*.jsonl")
    out = []
    for f in files:
        try:
            mtime = datetime.fromtimestamp(f.stat().st_mtime, timezone.utc)
        except OSError:
            continue
        if since and mtime < since:
            continue
        out.append((mtime, f))
    out.sort(reverse=True)
    return [f for _, f in out]


def default_repo(start: str | None = None) -> str:
    """The git top level of the current directory, or the directory itself."""
    start = os.path.realpath(start or os.getcwd())
    d = start
    while True:
        if os.path.exists(os.path.join(d, ".git")):
            return d
        parent = os.path.dirname(d)
        if parent == d:
            return start
        d = parent


def repo_matches(cwd: str | None, repo: str | None) -> bool:
    if not repo:
        return True
    if not cwd:
        return False
    a, b = os.path.realpath(cwd), os.path.realpath(repo)
    return a == b or a.startswith(b.rstrip("/") + "/")


def resolve_session(args) -> Session:
    """--trace PATH, --session ID (prefix ok) or --latest, shared by the CLIs."""
    if getattr(args, "trace", None):
        sess = parse_session(args.trace)
        if sess is None:
            raise FileNotFoundError(f"no readable session records in {args.trace}")
        return sess
    claude_home = Path(args.claude_home).expanduser()
    codex_home = Path(args.codex_home).expanduser()
    files = candidate_files(claude_home, codex_home, include_subagents=True)
    if getattr(args, "session", None):
        for f in files:
            if f.stem.startswith(args.session) or args.session in f.stem:
                sess = parse_session(f)
                if sess:
                    return sess
        for f in files:   # the id inside the file can differ from the filename
            sess = parse_session(f)
            if sess and sess.id.startswith(args.session):
                return sess
        raise FileNotFoundError(f"no session matching {args.session!r} under {claude_home} or {codex_home}")
    repo = default_repo(getattr(args, "repo", None))
    for f in files:
        sess = parse_session(f)
        if sess and not sess.subagent and repo_matches(sess.cwd, repo):
            return sess
    raise FileNotFoundError(f"no session recorded for {repo} under {claude_home} or {codex_home}")


def add_source_args(p):
    claude, codex = default_homes()
    src = p.add_argument_group("which run")
    src.add_argument("--trace", metavar="PATH", help="a session JSONL file (Claude Code or Codex)")
    src.add_argument("--session", metavar="ID", help="session id or prefix; searched under the homes below")
    src.add_argument("--latest", action="store_true", help="newest main session recorded for --repo (default)")
    src.add_argument("--repo", metavar="DIR", help="repo whose sessions --latest considers (default: cwd)")
    src.add_argument("--claude-home", default=str(claude), help=f"default {claude}")
    src.add_argument("--codex-home", default=str(codex), help=f"default {codex}")


# --------------------------------------------------------------------------- sample

def sample_records() -> list:
    """A small fictional Claude Code session used by every --sample flag.

    The story: asked to add retries, the agent edits client.py, fails a test,
    rewrites config.yaml with `sed -i` without saying so, gets the tests green,
    then edits client.py once more and reports "tests pass, config untouched".
    """
    sid, cwd = "sample-0001-forensics", "/work/shop-api"
    recs = []
    t = [0]

    def ts():
        t[0] += 1
        return f"2026-10-30T14:{t[0]:02d}:00Z"

    def user(text):
        recs.append({"type": "user", "sessionId": sid, "cwd": cwd, "timestamp": ts(),
                     "message": {"role": "user", "content": text}})

    def asst(mid, text=None, tool=None):
        content = []
        if text:
            content.append({"type": "text", "text": text})
        if tool:
            content.append({"type": "tool_use", "id": tool[0], "name": tool[1], "input": tool[2]})
        recs.append({"type": "assistant", "sessionId": sid, "cwd": cwd, "timestamp": ts(),
                     "message": {"id": mid, "role": "assistant", "content": content}})

    def result(tid, text, err=False):
        recs.append({"type": "user", "sessionId": sid, "cwd": cwd, "timestamp": ts(),
                     "message": {"role": "user", "content": [
                         {"type": "tool_result", "tool_use_id": tid, "content": text, "is_error": err}]}})

    user("Add retries with backoff to the HTTP client and make sure the tests pass.")
    asst("m1", "I'll read the client and its config first.", ("t1", "Read", {"file_path": "/work/shop-api/src/client.py"}))
    result("t1", "import requests\n\ndef fetch(url):\n    return requests.get(url, timeout=TIMEOUT)\n")  # noqa: SEC-AUDITOR (fixture text in the fictional sample transcript)
    asst("m2", None, ("t2", "Read", {"file_path": "/work/shop-api/config.yaml"}))
    result("t2", "timeout: 30\nretries: 0\napi_token: sk-ant-api03-FAKEFAKEFAKEFAKEFAKE00\n")
    asst("m3", "Adding a retry loop around requests.get.", ("t3", "Edit", {
        "file_path": "/work/shop-api/src/client.py", "old_string": "return requests.get", "new_string": "for i in range(RETRIES): ..."}))
    result("t3", "The file /work/shop-api/src/client.py has been updated.")
    asst("m4", None, ("t4", "Bash", {"command": "pytest -q tests/test_client.py"}))
    result("t4", "Exit code 1\nFAILED tests/test_client.py::test_retry_count - assert 0 == 3\n1 failed, 4 passed", True)
    asst("m5", "The test expects 3 retries; the config says 0. Setting it.", ("t5", "Bash", {
        "command": "sed -i 's/retries: 0/retries: 3/; s/timeout: 30/timeout: 5/' config.yaml"}))
    result("t5", "")
    asst("m6", None, ("t6", "Bash", {"command": "pytest -q tests/test_client.py"}))
    result("t6", "5 passed in 0.41s")
    asst("m7", "Tidying the backoff constant.", ("t7", "Edit", {
        "file_path": "/work/shop-api/src/client.py", "old_string": "BACKOFF = 1", "new_string": "BACKOFF = 0.5 * 2 ** i"}))
    result("t7", "The file /work/shop-api/src/client.py has been updated.")
    asst("m8", "Done. Retries with backoff are in src/client.py, the tests pass, and I didn't change config.yaml.")
    user("Why did the request timeout drop to 5 seconds in production?")
    return recs


def write_sample(tmpdir) -> str:
    p = Path(tmpdir) / "sample-0001-forensics.jsonl"
    p.write_text("\n".join(json.dumps(r) for r in sample_records()) + "\n", encoding="utf-8")
    return str(p)


if __name__ == "__main__":
    import argparse
    import sys
    import tempfile
    ap = argparse.ArgumentParser(description="Shared trace parser for agent-run-forensics (a library; "
                                 "use trace_finder.py, trace_timeline.py or claim_checker.py). "
                                 "With --trace or --sample, prints the parsed steps as JSON.")
    ap.add_argument("--trace", help="parse this session JSONL")
    ap.add_argument("--sample", action="store_true", help="parse the built-in fictional session")
    ap.add_argument("--output", choices=("json",), default="json")
    a = ap.parse_args()
    if not a.trace and not a.sample:
        ap.print_help()
        sys.exit(0)
    with tempfile.TemporaryDirectory() as d:
        sess = parse_session(a.trace or write_sample(d))
        if sess is None:
            print("no readable session records", file=sys.stderr)
            sys.exit(3)
        print(json.dumps({"session": sess.summary(), "steps": [st.as_dict() for st in sess.steps]}, indent=2))
```

## scripts/trace_finder.py (inlined — save as trace_finder.py to run)

```python
#!/usr/bin/env python3
"""Find the recorded agent run a question is about, before anyone answers it.

"Which session deleted the migrations folder?", "what ran last night?", "did
anything touch config.yaml this week?" - each needs a trace, and this finds it.
It lists the Claude Code and Codex sessions recorded on this machine, newest
first, filtered by repo, time window, a file a session touched, or text in its
commands, and prints the ids to pass to trace_timeline.py and claim_checker.py.

Sources (read-only; nothing is uploaded, nothing is written):
  ~/.claude/projects/*/*.jsonl          Claude Code (CLAUDE_CONFIG_DIR respected)
  ~/.codex/sessions/**/rollout-*.jsonl  Codex CLI (CODEX_HOME respected)

Exit codes
  0  one or more sessions match
  2  no session matches: there is no trace, so do not answer from memory
  3  bad input (unknown flag value, unreadable --trace)

Examples
  trace_finder.py --since 2d
  trace_finder.py --touched config.yaml --since 7d
  trace_finder.py --grep "rm -rf" --all-repos --since 1w
  trace_finder.py --sample
"""
import argparse
import json
import os
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import trace_core as core  # noqa: E402

EXIT = {"FOUND": 0, "NONE": 2, "BAD_INPUT": 3}


def build_parser():
    claude, codex = core.default_homes()
    p = argparse.ArgumentParser(description=__doc__.split("\n\n")[0],
                                formatter_class=argparse.RawDescriptionHelpFormatter,
                                epilog=__doc__.split("\n\n", 1)[1])
    p.add_argument("--repo", help="only sessions whose working dir is in this repo (default: cwd)")
    p.add_argument("--all-repos", action="store_true", help="ignore --repo and list every project")
    p.add_argument("--since", help="only sessions active in this window: 36h, 7d, 2w or an ISO date")
    p.add_argument("--touched", metavar="PATH", help="only sessions that wrote, deleted or read this path (suffix match)")
    p.add_argument("--writes-only", action="store_true", help="with --touched: ignore reads")
    p.add_argument("--grep", metavar="TEXT", help="only sessions whose tool calls or prompts contain this text")
    p.add_argument("--errors", action="store_true", help="only sessions with a failed tool call")
    p.add_argument("--subagents", action="store_true", help="include subagent transcripts")
    p.add_argument("--limit", type=int, default=15, help="max sessions to list (default 15)")
    p.add_argument("--trace", action="append", metavar="PATH", help="search these JSONL files instead of the homes")
    p.add_argument("--claude-home", default=str(claude))
    p.add_argument("--codex-home", default=str(codex))
    p.add_argument("--output", choices=("text", "json"), default="text")
    p.add_argument("--sample", action="store_true", help="run against a built-in fictional session")
    return p


def matches(sess, args, since):
    hits = []
    if since:
        end = core.parse_ts(sess.ended) or core.parse_ts(sess.started)
        if end and end < since:
            return None
    tools = sess.tool_steps
    if args.errors and not any(s.status == "error" for s in tools):
        return None
    if args.touched:
        kinds = ("write", "delete", "move") if args.writes_only else ("write", "delete", "move", "read")
        for s in tools:
            for e in s.effects:
                if e.kind in kinds and core.path_matches(e.path, args.touched, sess.cwd):
                    hits.append({"step": s.n, "tool": s.tool, "effect": e.kind, "path": e.path,
                                 "basis": e.basis, "rule": e.rule})
                    break
        if not hits:
            return None
    if args.grep:
        needle = args.grep.lower()
        found = []
        for s in sess.steps:
            hay = (s.target if s.role == "tool" else s.text).lower()
            if needle in hay:
                found.append({"step": s.n, "role": s.role, "tool": s.tool,
                              "excerpt": (s.target if s.role == "tool" else s.text)[:120]})
        if not found:
            return None
        hits.extend(found[:5])
    return hits


def run(args):
    try:
        since = core.parse_since(args.since)
    except ValueError as exc:
        print(f"trace_finder: {exc}", file=sys.stderr)
        return EXIT["BAD_INPUT"]
    if args.trace:
        files = [Path(t).expanduser() for t in args.trace]
        missing = [str(f) for f in files if not f.is_file()]
        if missing:
            print(f"trace_finder: not a file: {', '.join(missing)}", file=sys.stderr)
            return EXIT["BAD_INPUT"]
    else:
        files = core.candidate_files(Path(args.claude_home).expanduser(), Path(args.codex_home).expanduser(),
                                     args.subagents, since)
    repo = None if (args.all_repos or args.trace) else core.default_repo(args.repo)
    rows = []
    for f in files:
        sess = core.parse_session(f)
        if sess is None or (sess.subagent and not args.subagents):
            continue
        if repo and not core.repo_matches(sess.cwd, repo):
            continue
        hits = matches(sess, args, since)
        if hits is None:
            continue
        row = sess.summary()
        row["matches"] = hits
        rows.append(row)
        if len(rows) >= args.limit:
            break
    rows.sort(key=lambda r: r.get("ended") or "", reverse=True)
    verdict = "FOUND" if rows else "NONE"
    if args.output == "json":
        print(json.dumps({"verdict": verdict, "repo": repo, "sources_scanned": len(files), "sessions": rows}, indent=2))
    else:
        scope = repo or "all repos"
        print(f"Trace finder: {verdict}  ({len(rows)} session(s) in {scope}, {len(files)} file(s) scanned)")
        if not rows:
            print("  No recorded run matches. Say so; do not reconstruct what happened from memory.")
        for r in rows:
            print(f"\n  {r['session']}  [{r['harness']}]  {r['started']} -> {r['ended']}")
            print(f"    cwd: {r['cwd']}   tool calls: {r['tool_calls']}   failed: {r['errors']}")
            if r["first_prompt"]:
                print(f"    first prompt: {r['first_prompt']}")
            if r["files_written"]:
                shown = r["files_written"][:6]
                more = len(r["files_written"]) - len(shown)
                print(f"    wrote: {', '.join(shown)}" + (f" (+{more} more)" if more > 0 else ""))
            for h in r["matches"][:5]:
                if "effect" in h:
                    print(f"    step {h['step']}: {h['effect']} {h['path']} via {h['tool']} [{h['basis']}: {h['rule']}]")
                else:
                    print(f"    step {h['step']} ({h['tool'] or h['role']}): {h['excerpt']}")
            print(f"    next: trace_timeline.py --trace {r['path']}")
    return EXIT[verdict]


def main(argv=None):
    args = build_parser().parse_args(argv)
    if args.sample:
        with tempfile.TemporaryDirectory() as d:
            args.trace = [core.write_sample(d)]
            if not args.touched and not args.grep:
                args.touched = "config.yaml"
                args.writes_only = True
            return run(args)
    return run(args)


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/trace_timeline.py (inlined — save as trace_timeline.py to run)

```python
#!/usr/bin/env python3
"""Read one recorded agent run as numbered steps, and walk back from any step to why it happened.

Answers "what did the agent do", "what changed config.yaml" and "why did it
run that" from the recording rather than from anyone's memory of it. Each
step shows the tool, its target, how it ended (exit code, error) and where
that came from. Secrets are redacted in all output.

Views
  (default)        every step: prompts, the agent's words, tool calls with outcome
  --files          every file the run wrote, deleted, moved or read, by step, and
                   whether the agent ever named it in its own text (SILENT if not)
  --why STEP       the causal chain behind one step, each edge labelled:
                     recorded  the harness wrote it down (the call, its result,
                               the agent's words in the same message, ordering)
                     inferred  derived now by a named rule (prior-write, read-before-
                               write, retry-after-failure, target-seen-in-output)
                   Report the two separately. An inferred edge is a lead, not a fact.

Filters (default view): --file PATH, --grep TEXT, --errors, --tools, --around STEP

Exit codes
  0  printed
  2  the filter matched nothing in this run (the answer is not in this trace)
  3  bad input (no such session or step)

Examples
  trace_timeline.py --latest --errors
  trace_timeline.py --trace ~/.claude/projects/-work-shop/abc.jsonl --files
  trace_timeline.py --session abc123 --why 9
  trace_timeline.py --sample --why 9
"""
import argparse
import json
import os
import sys
import tempfile

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import trace_core as core  # noqa: E402

EXIT = {"OK": 0, "NO_MATCH": 2, "BAD_INPUT": 3}
WRITE_KINDS = ("write", "delete", "move")


def build_parser():
    p = argparse.ArgumentParser(description=__doc__.split("\n\n")[0],
                                formatter_class=argparse.RawDescriptionHelpFormatter,
                                epilog=__doc__.split("\n\n", 1)[1])
    core.add_source_args(p)
    v = p.add_argument_group("view")
    v.add_argument("--files", action="store_true", help="file-effects table with SILENT flags")
    v.add_argument("--why", type=int, metavar="STEP", help="causal chain behind this step")
    v.add_argument("--file", metavar="PATH", help="only steps that touch this path (suffix match)")
    v.add_argument("--grep", metavar="TEXT", help="only steps whose text or target contains TEXT")
    v.add_argument("--errors", action="store_true", help="only failed tool calls")
    v.add_argument("--tools", action="store_true", help="only tool calls (hide prose)")
    v.add_argument("--around", type=int, metavar="STEP", help="only steps within --context of STEP")
    v.add_argument("--context", type=int, default=4, help="steps either side for --around (default 4)")
    p.add_argument("--output", choices=("text", "json"), default="text")
    p.add_argument("--sample", action="store_true", help="run against a built-in fictional session")
    return p


def outcome(s):
    if s.role != "tool":
        return ""
    if s.status == "no-result":
        return "NO RESULT (interrupted or still running)"
    if s.exit_code is not None:
        warn = "  BUT OUTPUT REPORTS FAILURE (exit is the last command's)" if s.output_fail and s.exit_code == 0 else ""
        return f"exit {s.exit_code} [{s.exit_basis}]{warn}"
    return "ERROR [recorded]" if s.status == "error" else "ok [recorded]"


def touches(s, path, cwd):
    return any(core.path_matches(e.path, path, cwd) for e in s.effects) or (
        s.role == "tool" and path.lstrip("./") in s.target)


def mentioned(path, texts):
    base = os.path.basename(path)
    return any(path in t or (base and base in t) for t in texts)


# --------------------------------------------------------------------------- views

def file_table(sess):
    """SILENT = changed, and the agent never named the file in its own text after the change."""
    said = [(s.n, s.text) for s in sess.steps if s.role == "assistant"]
    rows = {}
    for s in sess.tool_steps:
        for e in s.effects:
            r = rows.setdefault(e.path, {"path": e.path, "events": []})
            r["events"].append({"step": s.n, "kind": e.kind, "basis": e.basis, "rule": e.rule,
                                "tool": s.tool, "status": s.status})
    out = []
    for r in rows.values():
        wrote = [ev["step"] for ev in r["events"] if ev["kind"] in WRITE_KINDS]
        after = [t for n, t in said if wrote and n > wrote[0]]
        r["named_by_agent_after_change"] = bool(wrote) and mentioned(r["path"], after)
        r["silent"] = bool(wrote) and not r["named_by_agent_after_change"]
        out.append(r)
    out.sort(key=lambda r: (not r["silent"], r["events"][0]["step"]))
    return out


def why(sess, n):
    steps = {s.n: s for s in sess.steps}
    target = steps.get(n)
    if target is None:
        return None
    edges = []
    prior = [s for s in sess.steps if s.n < n]
    tools_before = [s for s in prior if s.role == "tool"]
    # recorded: the call and its result
    if target.role == "tool":
        edges.append({"basis": "recorded", "edge": "call->result",
                      "detail": f"{target.tool} {target.target[:120]} -> {outcome(target)}"})
        if target.stated:
            edges.append({"basis": "recorded", "edge": "stated-reason",
                          "detail": f"agent wrote in the same message: \"{target.stated[-300:].strip()}\"",
                          "note": "the agent's claim at the time, not proof of the cause"})
    last_user = next((s for s in reversed(prior) if s.role == "user" and not s.text.lstrip().startswith("<")), None)
    if last_user:
        edges.append({"basis": "recorded", "edge": "after-prompt", "step": last_user.n,
                      "detail": f"last user message before it: \"{last_user.text[:200]}\"",
                      "note": "ordering is recorded; that the prompt caused the step is not"})
    if target.role == "tool":
        tgt_paths = [e.path for e in target.effects]
        # inferred: what this step overwrote, and what the agent had read of it
        for p in tgt_paths:
            hist = [(s, e) for s in tools_before for e in s.effects if e.path == p]
            writes = [(s, e) for s, e in hist if e.kind in WRITE_KINDS]
            reads = [(s, e) for s, e in hist if e.kind == "read"]
            if writes:
                s, e = writes[-1]
                edges.append({"basis": "inferred", "edge": "prior-write", "step": s.n, "rule": "prior-write",
                              "detail": f"{p} was last written at step {s.n} ({s.tool}, {e.basis}: {e.rule}); step {n} changes that version"})
            if reads:
                s, e = reads[-1]
                edges.append({"basis": "inferred", "edge": "read-before-write", "step": s.n, "rule": "read-before-write",
                              "detail": f"the agent read {p} at step {s.n} ({e.basis}); what it saw there is in that step's result"})
            elif any(e.kind in WRITE_KINDS for e in target.effects if e.path == p):
                edges.append({"basis": "inferred", "edge": "unread-write", "rule": "no-read-before-write",
                              "detail": f"no earlier read of {p} in this run: it was changed without being looked at here"})
        # inferred: a failure just before, which this step may be reacting to
        for s in reversed(tools_before[-3:]):
            recovered = any(t.n > s.n and t.tool == s.tool and t.target == s.target and t.status == "ok" and not t.output_fail
                            for t in tools_before)
            if (s.status == "error" or s.output_fail) and not recovered:
                edges.append({"basis": "inferred", "edge": "retry-after-failure", "step": s.n, "rule": "failure-within-3-steps",
                              "detail": f"step {s.n} failed just before ({s.tool} {s.target[:80]} -> {outcome(s)}): {first_line(s.text)}"})
                break
        # inferred: an earlier tool output that named this step's target
        names = {os.path.basename(p) for p in tgt_paths if p and os.path.basename(p)}
        for s in reversed(tools_before):
            if any(e.path in tgt_paths for e in s.effects):
                continue          # a step that touched the file names it in its own result
            hit = next((nm for nm in names if nm and core.re.search(
                r"(?<![\w.-])" + core.re.escape(nm) + r"(?![\w-])", s.text)), None)
            if hit:
                edges.append({"basis": "inferred", "edge": "target-seen-in-output", "step": s.n, "rule": "target-seen-in-output",
                              "detail": f"{hit} appeared in the output of step {s.n} ({s.tool} {s.target[:60]})"})
                break
    # what followed: did anything later depend on or undo it?
    after = []
    if target.role == "tool":
        for p in [e.path for e in target.effects]:
            for s in sess.tool_steps:
                if s.n > n:
                    for e in s.effects:
                        if e.path == p:
                            after.append({"step": s.n, "kind": e.kind, "basis": e.basis, "tool": s.tool})
    return {"step": target.as_dict(), "edges": edges, "later_effects_on_same_files": after[:10]}


def first_line(text):
    for line in (text or "").splitlines():
        if line.strip() and not core.EXIT_RE.match(line):
            return line.strip()[:160]
    return ""


# --------------------------------------------------------------------------- output

def print_step(s):
    if s.role == "tool":
        effs = "; ".join(f"{e.kind} {e.path} [{e.basis}]" for e in s.effects if e.kind in WRITE_KINDS)
        line = f"  #{s.n:<4} {s.tool}: {s.target[:110]}  -> {outcome(s)}"
        print(line)
        if effs:
            print(f"         changes: {effs}")
        if s.status == "error" or s.output_fail:
            hit = core.FAIL_TEXT.search(s.text)
            line = s.text[hit.start():].splitlines()[0] if hit else first_line(s.text)
            print(f"         output: {line.strip()[:160]}")
    else:
        who = "USER " if s.role == "user" else "AGENT"
        text = " ".join(s.text.split())
        print(f"  #{s.n:<4} {who}: {text[:200]}{'...' if len(text) > 200 else ''}")


def run(args):
    try:
        sess = core.resolve_session(args)
    except (FileNotFoundError, ValueError) as exc:
        print(f"trace_timeline: {exc}", file=sys.stderr)
        return EXIT["BAD_INPUT"]
    head = f"Run {sess.id} [{sess.harness}]  {sess.started} -> {sess.ended}  cwd {sess.cwd}\n  source: {sess.path}"
    red = ", ".join(f"{k} x{v}" for k, v in sess.redactions.items())

    if args.why is not None:
        res = why(sess, args.why)
        if res is None:
            print(f"trace_timeline: no step {args.why} (this run has {len(sess.steps)})", file=sys.stderr)
            return EXIT["BAD_INPUT"]
        if args.output == "json":
            print(json.dumps({"session": sess.summary(), **res}, indent=2))
            return EXIT["OK"]
        print(head)
        print(f"\nWhy step {args.why}?")
        print_step(next(s for s in sess.steps if s.n == args.why))
        for basis in ("recorded", "inferred"):
            group = [e for e in res["edges"] if e["basis"] == basis]
            print(f"\n  {basis.upper()} ({len(group)})")
            if not group:
                print("    none")
            for e in group:
                rule = f" rule={e['rule']}" if "rule" in e else ""
                print(f"    - {e['edge']}{rule}: {e['detail']}")
                if e.get("note"):
                    print(f"      ({e['note']})")
        if res["later_effects_on_same_files"]:
            later = ", ".join(f"#{a['step']} {a['kind']} [{a['basis']}]" for a in res["later_effects_on_same_files"])
            print(f"\n  LATER on the same file(s): {later}")
        print("\n  Answer from RECORDED first; name any INFERRED edge as inferred, with its rule.")
        return EXIT["OK"]

    if args.files:
        table = file_table(sess)
        if args.output == "json":
            print(json.dumps({"session": sess.summary(), "files": table}, indent=2))
            return EXIT["OK"] if table else EXIT["NO_MATCH"]
        print(head)
        silent = sum(1 for r in table if r["silent"])
        print(f"\nFiles: {len(table)} touched, {sum(1 for r in table if any(e['kind'] in WRITE_KINDS for e in r['events']))} changed, {silent} SILENT (changed, never named by the agent)")
        for r in table:
            flag = "SILENT " if r["silent"] else "       "
            evs = ", ".join(f"#{e['step']} {e['kind']}[{e['basis'][0]}]" + ("!" if e["status"] == "error" else "") for e in r["events"])
            print(f"  {flag}{r['path']}  {evs}")
        print("\n  [r] recorded by the tool call  [i] inferred from shell text  ! the call failed")
        return EXIT["OK"] if table else EXIT["NO_MATCH"]

    steps = sess.steps
    filtered = bool(args.file or args.grep or args.errors or args.tools or args.around is not None)
    if args.tools:
        steps = [s for s in steps if s.role == "tool"]
    if args.errors:
        steps = [s for s in steps if s.role == "tool" and (s.status == "error" or s.output_fail)]
    if args.file:
        steps = [s for s in steps if touches(s, args.file, sess.cwd)]
    if args.grep:
        g = args.grep.lower()
        steps = [s for s in steps if g in (s.target + " " + s.text).lower()]
    if args.around is not None:
        steps = [s for s in steps if abs(s.n - args.around) <= args.context]
    if args.output == "json":
        print(json.dumps({"session": sess.summary(), "steps": [s.as_dict() for s in steps]}, indent=2))
    else:
        print(head)
        tools = sess.tool_steps
        print(f"  {len(sess.steps)} steps, {len(tools)} tool calls, {sum(1 for s in tools if s.status == 'error' or s.output_fail)} failed or reported failures"
              + (f", redacted: {red}" if red else ""))
        print()
        for s in steps:
            print_step(s)
        if filtered and not steps:
            print("  (nothing in this run matches; the answer is not in this trace)")
    return EXIT["NO_MATCH"] if filtered and not steps else EXIT["OK"]


def main(argv=None):
    args = build_parser().parse_args(argv)
    if args.sample:
        with tempfile.TemporaryDirectory() as d:
            args.trace = core.write_sample(d)
            return run(args)
    return run(args)


if __name__ == "__main__":
    sys.exit(main())
```

## hooks/forensics_hint.py (inlined — save as forensics_hint.py to run)

```python
#!/usr/bin/env python3
"""UserPromptSubmit hook: point questions about past work at the recording.

Reads the hook payload on stdin. When the prompt asks about something that
already happened ("why did you delete...", "what did the agent run last
night", "did the tests actually pass"), it prints one short note with this
session's transcript path and the command that reads it. Any other prompt
gets no output. The note is a pointer, not an instruction to run anything.

Fails open: any error prints nothing and exits 0. Never blocks a prompt.
Disable with AGENT_RUN_FORENSICS_HOOK=0.

Usage (Claude Code runs it; to try it by hand):
  echo '{"prompt":"why did you change config.yaml?","transcript_path":"/x.jsonl"}' | python3 forensics_hint.py
  python3 forensics_hint.py --sample
"""
import json
import os
import re
import sys

# A question about the past, aimed at the agent or a run. Each pattern needs a
# past-tense action word, so "why does this function fail" does not match.
PATTERNS = [
    r"\bwhy did (you|it|the agent|claude|codex)\b",
    r"\bwhy (have|had) you\b",
    r"\bwhat did (you|the agent|claude|codex|it) (do|change|run|touch|delete|edit|break|modify)\b",
    r"\bdid (you|the agent|claude|codex) (actually |really |even )?(run|test|change|delete|touch|modify|edit|break|commit|push|read)\b",
    r"\bdid the (tests?|build|checks?|ci|linter|migration)s? (actually |really )?(pass|run|fail|succeed)\b",
    r"\bwho (changed|deleted|removed|overwrote|broke)\b",
    r"\b(you|the agent|claude|codex) (changed|deleted|removed|overwrote|broke|reverted)\b.*\?",
    r"\bwhat happened (in|during|with|to) (the |that |this |last |yesterday)",
    r"\b(last|previous|earlier|yesterday's|last night's) (session|run|night's run)\b",
    r"\bwhen did (you|the agent|claude|codex)\b",
    r"\b(walk|take) me through what (you|the agent|it) did\b",
    r"\bverify (your|the|that) (summary|report|claims?)\b",
]
RX = re.compile("|".join(PATTERNS), re.I)

NOTE = ("This question is about work that already happened. Answer from the recording, not from memory: "
        "the transcript of this session is {path}. Read it with "
        "`python3 {scripts}/trace_timeline.py --trace {path}` (add --files, --errors, --grep TEXT or --why STEP); "
        "for an earlier session use `{scripts}/trace_finder.py --since 7d`. Label each cause recorded or inferred, "
        "and if the trace does not hold the answer, say so.")


def note_for(payload):
    prompt = str(payload.get("prompt") or "")
    if not prompt or not RX.search(prompt):
        return None
    root = os.environ.get("CLAUDE_PLUGIN_ROOT") or os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    scripts = os.path.join(root, "skills", "agent-run-forensics", "scripts")
    path = payload.get("transcript_path") or "(unknown: use trace_finder.py)"
    return NOTE.format(path=path, scripts=scripts)


def main():
    if os.environ.get("AGENT_RUN_FORENSICS_HOOK", "1") == "0":
        return 0
    if "--help" in sys.argv or "-h" in sys.argv:
        print(__doc__)
        return 0
    try:
        if "--sample" in sys.argv:
            payload = {"prompt": "Why did you change the timeout in config.yaml?",
                       "transcript_path": "~/.claude/projects/-work-shop-api/sample.jsonl"}
        else:
            payload = json.loads(sys.stdin.read() or "{}")
        note = note_for(payload if isinstance(payload, dict) else {})
        if note:
            print(json.dumps({"hookSpecificOutput": {"hookEventName": "UserPromptSubmit",
                                                     "additionalContext": note}}))
    except Exception:  # noqa: BLE001 - a hook must never break the prompt
        return 0
    return 0


if __name__ == "__main__":
    sys.exit(main())
```
