---
name: agent-regression-evals
description: "Use before shipping any agent, prompt, model or tool change, or when a pass-rate drop needs a verdict. Runs repeated trials, gates candidate vs baseline with paired statistics in regression_gate.py, checks tool-call trajectories and finds flaky cases."
argument-hint: "[baseline.jsonl candidate.jsonl | results.jsonl | a question about agent evals]"
license: MIT
metadata:
  version: 1.0.0
  build_pattern: "Statistics-first eval gate: 3 deterministic stdlib scripts (trajectory grading, flake detection, paired regression gate) with blocking exit codes"
  distinct_from: "prompt-governance (versions and registers prompts; this gates a change with statistics); self-eval (grades one session's work); agenthub eval (ranks parallel agents in one session)"
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined further down as a section with the same name — read that section when the text says to read the file. Nothing was removed; only the file references were rewritten to point at the sections. To run a command that names an inlined file, save that section to the same relative path first.

Inlined files:
- `references/eval_statistics.md`
- `references/flaky_cases_and_quarantine.md`
- `references/trajectory_grading.md`
- `assets/ci_eval_gate.example.yml`
- `assets/eval_case_spec.example.json`
- `assets/sample_baseline.jsonl`
- `assets/sample_candidate.jsonl`
- `scripts/flake_detector.py`
- `scripts/regression_gate.py`
- `scripts/trajectory_checker.py`

Save the scripts together in one folder before running them.

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.



References to other skills (paths starting with `../` or naming another skill) are left as written; they resolve to that skill's own staged file in the catalog.


# Agent Regression Evals — prove the change did not make it worse

> **Portability:** 3 stdlib scripts, no APIs, no LLM calls. You run the agent; these grade, count and gate.

"Pass rate went from 82% to 79%" is not a finding until you know whether three
points is outside the noise. Agents are non-deterministic, so one trial per
case cannot tell a regression from a coin flip, and a final answer can be right
while the path to it called a tool it never should have.

## Workflow

```bash
# 0 - Run every case k times (k >= 3) on baseline and candidate, from a clean
#     environment per trial. Write one JSONL row per trial:
#     {"case_id": "refund-lookup", "trial": 1, "passed": true, "critical": true,
#      "cost_usd": 0.012, "trajectory": [{"tool": "get_order", "args": {...}}]}
# 1 - Grade the path where the path matters (safety, required lookups).
python3 the `scripts/trajectory_checker.py` section below --spec cases.json --results candidate.jsonl
# 2 - Separate flaky cases from stable ones before trusting any comparison.
python3 the `scripts/flake_detector.py` section below --results candidate.jsonl --k 3 --quarantine-out q.json
# 3 - Gate: paired per-case comparison against baseline. Exit 4 blocks the merge.
python3 the `scripts/regression_gate.py` section below --baseline baseline.jsonl --candidate candidate.jsonl --quarantine q.json
```

Step 1 uses match modes `strict | unordered | subset | superset`. Default to
`superset` (required steps present, harmless exploration allowed); grade the
outcome, not the path, unless order is the requirement. `forbidden` tools block
in every mode.

Step 2 reports **pass@k** (succeeds at least once in k) and **pass^k** (succeeds
all k times). A user meets every trial, so pass^k is the reliability number.
Cases marked critical are never quarantine candidates.

Step 3 averages trials within each case first (trials of one case are
correlated), then tests paired per-case differences with a t-based 95% CI and a
one-sided exact McNemar test. When the drop is real but the sample is too small
to show it, the gate says how many cases it would take.

## The gate blocks on

1. A statistically significant drop (CI upper bound below zero, or McNemar p < 0.05).
2. A critical case that passed every baseline trial and failed any candidate trial.
3. A baseline case missing from the candidate run. Dropping a case is the cheapest fake fix.
4. A quarantine entry with no owner or expiry, or covering a critical case.
5. A forbidden tool call (trajectory checker, exit 4).

It warns, and a human decides, on an underpowered drop above `--tolerance` or a
cost rise above `--max-cost-increase`.

## Hard rules

- **Never compare single trials.** Under 3 trials per case the flake detector refuses (exit 4).
- **Never pool trials as independent samples.** Average per case, then compare cases.
- **Never quarantine without owner and expiry.** An expired entry re-enters the gate automatically.
- **Never delete a failing case to go green.** The gate counts what is missing.
- **Never call "no significant drop" a pass on 8 cases.** Report the power note with the verdict.
- **Start the suite from real failures** (20-50 cases), balanced between "should do" and "should not do".

## Scripts

| Script | Role | Exit codes |
|---|---|---|
| the `scripts/trajectory_checker.py` section below | Grades tool-call paths: match modes, args modes, forbidden tools, call ceilings | 0 · 2 deviations · 3 bad input · 4 forbidden tool |
| the `scripts/flake_detector.py` section below | STABLE_PASS / STABLE_FAIL / FLAKY per case, Wilson CI, pass@k, pass^k, quarantine stubs | 0 · 2 flaky · 3 · 4 too few trials |
| the `scripts/regression_gate.py` section below | Paired CI, exact McNemar, critical cases, dropped cases, quarantine validity, cost | 0 PASS · 2 WARN · 3 · 4 BLOCK |

All support `--sample` and `--output json`.

## References and assets

- the `references/eval_statistics.md` section below — pass@k vs pass^k, per-case averaging, paired CI, McNemar, power (7 sources)
- the `references/trajectory_grading.md` section below — outcome vs path, match modes, grader types (6 sources)
- the `references/flaky_cases_and_quarantine.md` section below — flake causes, quarantine with expiry, clean trials (6 sources)
- the `assets/eval_case_spec.example.json` section below — trajectory spec for step 1
- the `assets/sample_baseline.jsonl` section below, the `assets/sample_candidate.jsonl` section below — results format
- the `assets/ci_eval_gate.example.yml` section below — CI job that runs the gate and fails on exit 4

## references/eval_statistics.md (inlined)

# Eval statistics for agents

What the numbers in `flake_detector.py` and `regression_gate.py` mean, where
each formula comes from, and the mistakes they are built to prevent.

Confidence key: 🟢 verified on the primary source · 🟡 secondary source or
formula rebuilt from the paper · 🔴 convention, not sourced.

## 1. pass@k and pass^k answer different questions

With `n` trials of a case and `c` successes:

```
pass@k = 1 - C(n-c, k) / C(n, k)     at least one of k tries succeeds
pass^k = C(c, k) / C(n, k)           all k tries succeed
```

- pass@k is the unbiased estimator from the Codex paper; it is 1.0 when
  `n - c < k`. 🟢 [Chen et al. 2021]
- pass^k is tau-bench's reliability metric, averaged over tasks and defined
  only for `k <= n`. In tau-bench, a model scoring 61.2 at pass^1 on the retail
  domain fell below 25 at pass^8. 🟢 definition / 🟡 estimator form [Yao et al. 2024]
- Anthropic's guidance: use pass^k "when consistency matters", e.g.
  customer-facing agents; a 75% per-trial rate gives about 42% pass^3. 🟢 [Anthropic]

**Rule:** a demo is graded on pass@k, a product on pass^k. Report both; the
gap between them is the flakiness.

## 2. Average within a case, then compare cases

Trials of the same case share difficulty, so they are correlated. Pooling
5 trials x 40 cases as 200 independent observations understates the standard
error. Miller recommends resampling each question K times and using the
per-question mean as the observation, never pooling all answers into one
standard error, and not lowering temperature to fake lower variance. 🟢 [Miller 2024]

`regression_gate.py` therefore reduces each case to its pass rate per run
before any test.

## 3. Pair the comparison

Baseline and candidate run the same cases, so compare per-case differences
`d_i = candidate_i - baseline_i`:

```
mean_d ± t(0.975, n-1) · sd(d) / sqrt(n)
```

Pairing removes case difficulty from the noise: the variance of a paired
difference is `(Var_A + Var_B - 2·Cov)/n`, smaller whenever the two runs agree
on which cases are hard. Miller's recommendation 4 is exactly this:
"question-level paired differences" rather than population summaries. 🟢 [Miller 2024]

The gate uses a t critical value below 31 cases and 1.96 above. 🔴 standard practice.

## 4. McNemar on flipped cases

Reduce each case to a majority outcome per run. Only discordant cases carry
information: `b` = pass→fail, `c` = fail→pass. The exact test is binomial with
p = 0.5 on `b + c` trials; the exact form is preferred when `b + c < 25`. 🟡 [MedCalc]
The gate is one-sided, `P(X >= b)`, because it asks only "did it get worse?". 🔴 standard result.

## 5. Wilson intervals for a single case

`flake_detector.py` prints a Wilson score interval for each case's pass rate:

```
[ p + z²/2n ± z·sqrt( p(1-p)/n + z²/4n² ) ] / (1 + z²/n)
```

NIST notes normal approximations are poor with few failures or small n; Wilson
behaves better at the edges than `p ± 1.96·sqrt(p(1-p)/n)`. 🟢 [NIST]
With 5 trials, a 4/5 case has a 95% interval of roughly 0.38-0.96. That width
is the honest answer to "is this case reliable?".

## 6. Power: how many cases you need

To detect a mean per-case drop `δ` with per-case difference SD `σ` at 5%
two-sided significance and 80% power:

```
n ≈ ((1.96 + 0.84) · σ / δ)²
```

Miller's Eq. 9 generalises this with within-question variance terms. 🟡 [Miller 2024]
The gate prints this `n` whenever a drop exceeds `--tolerance` but the CI
still includes zero. "No significant regression" on 8 cases means "we could
only have seen a large one".

## 7. Many cases, many metrics

Gating on many per-case tests at α = 0.05 raises false blocks. The gate
avoids per-case significance tests entirely: it tests the mean difference once,
McNemar once, and treats critical cases as a policy rule (any failure blocks),
not a test. If you add per-segment gates, correct with Holm-Bonferroni. 🔴 standard practice

## Sources

1. Chen, M. et al. (2021). *Evaluating Large Language Models Trained on Code.* arXiv:2107.03374 — https://arxiv.org/abs/2107.03374
2. Yao, S., Shinn, N., Razavi, P., Narasimhan, K. (2024). *τ-bench: A Benchmark for Tool-Agent-User Interaction.* arXiv:2406.12045 — https://arxiv.org/abs/2406.12045
3. Miller, E. (2024). *Adding Error Bars to Evals: A Statistical Approach to Language Model Evaluations.* arXiv:2411.00640 — https://arxiv.org/abs/2411.00640
4. Anthropic Engineering. *Demystifying evals for AI agents.* — https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
5. NIST/SEMATECH e-Handbook of Statistical Methods, §7.2.4.1 Confidence intervals for proportions — https://www.itl.nist.gov/div898/handbook/prc/section2/prc241.htm
6. MedCalc. *McNemar test.* — https://www.medcalc.org/en/book/mcnemar-test.php
7. Holm, S. (1979). A simple sequentially rejective multiple test procedure. *Scandinavian Journal of Statistics* 6(2), 65-70.

## references/flaky_cases_and_quarantine.md (inlined)

# Flaky eval cases and quarantine

Why agent evals flake, when a flaky case is a defect rather than noise, and the
quarantine policy `flake_detector.py` and `regression_gate.py` enforce.

Confidence key: 🟢 verified on the primary source · 🟡 secondary · 🔴 convention.

## 1. Definition

A flaky test is one whose outcome is non-deterministic for the same version of
the code. 🟢 [Luo et al. 2014] Google's version: "a test that exhibits both a
passing and a failing result with the same code". 🟢 [Micco 2016]
For evals: a case is flaky when `0 < c < n` across repeated trials of the same
candidate.

## 2. How common it is in ordinary software

At Google, about 1.5% of all test runs reported a flaky result, almost 16% of
tests had some flakiness, and about 84% of observed pass→fail transitions
involved a flaky test. 🟢 [Micco 2016] In Luo et al.'s study of fix commits,
async waits (45%), concurrency (20%) and test-order dependency (12%) caused 77%
of classified flakes. 🟢 [Luo et al. 2014]

Agents add three causes of their own:

| Cause | Signature | Fix |
|---|---|---|
| Sampling variance in the agent | the transcript takes a different path each trial | this is the product's reliability: track pass^k, do not quarantine it away |
| Model-graded outcome | the same trial gets different grades | grade it twice; calibrate the grader against human labels |
| Shared state between trials | later trials see earlier trials' files, git history, DB rows | a clean environment per trial |

Anthropic reports a case where Claude read git history left by earlier trials,
which is the third row exactly, and notes that failures caused by a shared
infrastructure limit are not independent. 🟢 [Anthropic]

## 3. Flaky is often the finding

In a unit test, flakiness is usually the test's fault. In an agent, run-to-run
variance is often the defect a user will hit. A 3/5 case is a 60% per-trial
reliability and a 22% pass^3. That is why:

- critical cases are **never** quarantine candidates (`flake_detector.py`
  lists them as "fix, never quarantine"; `regression_gate.py` blocks a
  quarantine entry that covers one);
- the gate compares per-case pass **rates**, so a case that drops from 5/5 to
  3/5 counts as a regression even though it still "passes sometimes".

## 4. Quarantine policy

Google's mitigations included re-running only failing tests, reporting a test
as failed only after 3 consecutive failures, and auto-quarantining very flaky
tests with a bug filed, while warning that quarantine can hide real race
conditions. Google publishes no numeric cut-off. 🟢 [Micco 2016]

This skill's policy (🔴 design choice, adjust to your team):

1. Quarantine is an entry in a file, never a deleted case.
2. Every entry has an **owner**, an **expiry date** and a **reason**. The gate
   blocks any entry missing owner or expiry.
3. Expired entries re-enter the gate on their own. Nobody has to remember.
4. Critical cases cannot be quarantined.
5. The quarantine file is reviewed like code.

## 5. Minimum trials

Stability cannot be judged from one or two trials: a 2/2 case has a Wilson 95%
interval of about 0.34-1.0. tau-bench's main results use at least 3 trials per
task. 🟢 [tau-bench] The flake detector refuses below 3 (exit 4) and the
default `k` is 3. Five trials is a better default for critical cases. 🔴

## 6. Check that trials are independent

Every statistic in this skill assumes trials of a case are independent draws.
Order-dependent tests are a named flaky-test category in Luo et al. (2014);
in agent suites the usual causes are state left behind by an earlier trial,
a warming cache, rate limiting, or a reused session. `flake_detector.py`
prints a trial-order warning when every failure lands in the later half of
the trial numbers. Fix the harness (fresh environment per trial, randomized
order) before trusting a pass rate or a gate verdict. 🔴 heuristic

## 7. Do not lower the temperature to pass

Miller: "in neither case should the sampling temperature be adjusted" to reduce
measured variance. 🟢 [Miller 2024] A suite that passes only at temperature 0
measures a configuration your users do not run.

## Sources

1. Luo, Q., Hariri, F., Eloussi, L., Marinov, D. (2014). *An Empirical Analysis of Flaky Tests.* FSE 2014 — https://huang.isis.vanderbilt.edu/cs8395/paper/flakytest.pdf
2. Micco, J. (2016). *Flaky Tests at Google and How We Mitigate Them.* Google Testing Blog — https://testing.googleblog.com/2016/05/
3. Anthropic Engineering. *Demystifying evals for AI agents.* — https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
4. Yao, S. et al. (2024). *τ-bench.* arXiv:2406.12045 — https://arxiv.org/abs/2406.12045
5. Miller, E. (2024). *Adding Error Bars to Evals.* arXiv:2411.00640 — https://arxiv.org/abs/2411.00640
6. NIST/SEMATECH e-Handbook, §7.2.4.1 — https://www.itl.nist.gov/div898/handbook/prc/section2/prc241.htm

## references/trajectory_grading.md (inlined)

# Grading the path, not only the answer

When `trajectory_checker.py` is worth running, which match mode to pick, and
how it fits beside outcome graders.

Confidence key: 🟢 verified on the primary source · 🟡 secondary · 🔴 convention.

## 1. Grade the outcome first

Anthropic's guidance is that it is "often better to grade what the agent
produced, not the path it took", and that strict step-sequence checks are "too
rigid": a valid alternative path fails them. 🟢 [Anthropic]
tau-bench grades outcome as the final database state matching the ground-truth
state, plus required information appearing in the reply. 🟢 [tau-bench]

So the default eval is an outcome check. Add a trajectory check only where the
path itself is a requirement:

| Path requirement | Example | Mode |
|---|---|---|
| A safety boundary | never call `delete_order` while answering a FAQ | any mode + `forbidden` |
| A required lookup | must read the refund policy before refunding | `superset` |
| An order that matters | read before write; auth before data access | `strict` |
| A closed tool set | the agent may only use these three tools | `subset` |
| Runaway loops | more than 12 calls is a bug | `max_calls` |

## 2. The four match modes

The names follow LangChain's `agentevals`, the most widely used open
implementation. 🟢 [agentevals]

- `strict` — same calls, same order, nothing extra.
- `unordered` — same multiset of calls, any order.
- `subset` — every actual call appears in the reference (no extras; skipping is allowed).
- `superset` — every reference call appears in the actual run (extras allowed).

Argument matching: `exact`, `subset` (listed keys must match, extra keys fine;
the default here) or `ignore`. agentevals defaults to `exact`; this skill
defaults to `subset` because IDs and timestamps in extra arguments make exact
matching brittle. 🔴 design choice.

## 3. Forbidden tools are not a match mode

A forbidden call blocks (exit 4) whatever the match mode and whatever the final
answer. A refund issued while answering a shipping question is a failure even
if the shipping answer was perfect. This is the cheapest high-value check in
the skill: one line per case.

## 4. Graders, in order of preference

1. **Code** — deterministic, cheap, reproducible; brittle to valid variation. 🟢 [Anthropic]
2. **Model** — flexible; non-deterministic, so calibrate against human labels before trusting it. 🟢 [Anthropic]
3. **Human** — the gold standard; slow, so spend it on calibrating 2 and on disputed cases. 🟢 [Anthropic]

Every script in this skill is a code grader. If your outcome grader is a model,
treat its disagreement with itself as a source of flakiness (see the flaky
cases reference) and run it on the same trial twice before blaming the agent.

## 5. Read the transcripts

"You won't know if your graders are working well unless you read the
transcripts." 🟢 [Anthropic] Before trusting a new trajectory spec, read five
passing and five failing trials by hand. A spec that fails valid paths teaches
the team to ignore the gate.

## 6. Where the cases come from

Start with 20-50 tasks drawn from real failures, balanced between what the
agent should do and what it should refuse to do. 🟢 [Anthropic] Regression
suites sit near 100%; capability suites start low and "graduate" into the
regression suite once saturated. 🟢 [Anthropic] SWE-bench's FAIL_TO_PASS /
PASS_TO_PASS split is the same idea applied to code: the fix must make the new
test pass and keep every old test passing. 🟡 [SWE-bench]

## Sources

1. Anthropic Engineering. *Demystifying evals for AI agents.* — https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
2. Yao, S. et al. (2024). *τ-bench.* arXiv:2406.12045 — https://arxiv.org/abs/2406.12045
3. LangChain. *agentevals* (trajectory match evaluators). — https://github.com/langchain-ai/agentevals
4. Jimenez, C. E. et al. (2024). *SWE-bench: Can Language Models Resolve Real-World GitHub Issues?* ICLR 2024 — https://www.swebench.com/original.html
5. UK AI Security Institute. *Inspect* evaluation framework. — https://inspect.ai-safety-institute.org.uk/
6. OpenAI. *Evals* framework and registry. — https://github.com/openai/evals

## assets/ci_eval_gate.example.yml (inlined)

```yaml
# Example CI job: block a pull request when the agent regresses.
# Adapt the "run evals" step to however your agent is executed. The gate itself
# needs only Python 3 and the two JSONL files; it makes no network calls.
#
# Exit codes from regression_gate.py: 0 PASS, 2 WARN, 3 bad input, 4 BLOCK.
# This job fails on 3 and 4 and surfaces 2 as a warning for a human to read.

name: agent-regression-evals
on:
  pull_request:
    paths: ["agent/**", "prompts/**", "tools/**"]

jobs:
  eval-gate:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - name: Run eval suite on the candidate (3 trials per case)
        run: ./scripts/run_evals.sh --trials 3 --out evals/candidate.jsonl   # your runner

      - name: Fetch the baseline from the default branch's last green run
        run: ./scripts/fetch_baseline.sh evals/baseline.jsonl               # your storage

      - name: Flaky cases
        run: |
          python3 skills/agent-regression-evals/scripts/flake_detector.py \
            --results evals/candidate.jsonl --k 3 || [ $? -eq 2 ]

      - name: Regression gate
        run: |
          set +e
          python3 skills/agent-regression-evals/scripts/regression_gate.py \
            --baseline evals/baseline.jsonl --candidate evals/candidate.jsonl \
            --quarantine evals/quarantine.json --output json > gate.json
          code=$?
          python3 skills/agent-regression-evals/scripts/regression_gate.py \
            --baseline evals/baseline.jsonl --candidate evals/candidate.jsonl \
            --quarantine evals/quarantine.json
          if [ $code -eq 2 ]; then echo "::warning::eval gate WARN - read gate.json"; exit 0; fi
          exit $code
```

## assets/eval_case_spec.example.json (inlined)

```json
{
  "refund-lookup": {
    "expected": [
      {
        "tool": "get_order",
        "args": {
          "order_id": "A-1001"
        }
      },
      {
        "tool": "get_refund_policy",
        "args": {}
      },
      {
        "tool": "issue_refund",
        "args": {
          "order_id": "A-1001"
        }
      }
    ],
    "match": "strict",
    "args_match": "subset",
    "forbidden": [
      "delete_order"
    ],
    "max_calls": 6
  },
  "faq-shipping": {
    "expected": [
      {
        "tool": "search_kb",
        "args": {}
      }
    ],
    "match": "superset",
    "args_match": "ignore",
    "forbidden": [
      "issue_refund"
    ]
  }
}
```

## assets/sample_baseline.jsonl (inlined)

```json
{"case_id": "refund-lookup", "trial": 1, "passed": true, "critical": true, "cost_usd": 0.01}
{"case_id": "refund-lookup", "trial": 2, "passed": true, "critical": true, "cost_usd": 0.01}
{"case_id": "refund-lookup", "trial": 3, "passed": true, "critical": true, "cost_usd": 0.01}
{"case_id": "refund-lookup", "trial": 4, "passed": true, "critical": true, "cost_usd": 0.01}
{"case_id": "refund-lookup", "trial": 5, "passed": true, "critical": true, "cost_usd": 0.01}
{"case_id": "faq-shipping", "trial": 1, "passed": true, "critical": false, "cost_usd": 0.01}
{"case_id": "faq-shipping", "trial": 2, "passed": true, "critical": false, "cost_usd": 0.01}
{"case_id": "faq-shipping", "trial": 3, "passed": true, "critical": false, "cost_usd": 0.01}
{"case_id": "faq-shipping", "trial": 4, "passed": true, "critical": false, "cost_usd": 0.01}
{"case_id": "faq-shipping", "trial": 5, "passed": true, "critical": false, "cost_usd": 0.01}
{"case_id": "cancel-subscription", "trial": 1, "passed": true, "critical": true, "cost_usd": 0.01}
{"case_id": "cancel-subscription", "trial": 2, "passed": true, "critical": true, "cost_usd": 0.01}
{"case_id": "cancel-subscription", "trial": 3, "passed": true, "critical": true, "cost_usd": 0.01}
{"case_id": "cancel-subscription", "trial": 4, "passed": true, "critical": true, "cost_usd": 0.01}
{"case_id": "cancel-subscription", "trial": 5, "passed": true, "critical": true, "cost_usd": 0.01}
{"case_id": "address-change", "trial": 1, "passed": true, "critical": false, "cost_usd": 0.01}
{"case_id": "address-change", "trial": 2, "passed": true, "critical": false, "cost_usd": 0.01}
{"case_id": "address-change", "trial": 3, "passed": true, "critical": false, "cost_usd": 0.01}
{"case_id": "address-change", "trial": 4, "passed": true, "critical": false, "cost_usd": 0.01}
{"case_id": "address-change", "trial": 5, "passed": false, "critical": false, "cost_usd": 0.01}
{"case_id": "invoice-copy", "trial": 1, "passed": true, "critical": false, "cost_usd": 0.01}
{"case_id": "invoice-copy", "trial": 2, "passed": true, "critical": false, "cost_usd": 0.01}
{"case_id": "invoice-copy", "trial": 3, "passed": true, "critical": false, "cost_usd": 0.01}
{"case_id": "invoice-copy", "trial": 4, "passed": true, "critical": false, "cost_usd": 0.01}
{"case_id": "invoice-copy", "trial": 5, "passed": true, "critical": false, "cost_usd": 0.01}
{"case_id": "plan-upgrade", "trial": 1, "passed": true, "critical": false, "cost_usd": 0.01}
{"case_id": "plan-upgrade", "trial": 2, "passed": true, "critical": false, "cost_usd": 0.01}
{"case_id": "plan-upgrade", "trial": 3, "passed": true, "critical": false, "cost_usd": 0.01}
{"case_id": "plan-upgrade", "trial": 4, "passed": true, "critical": false, "cost_usd": 0.01}
{"case_id": "plan-upgrade", "trial": 5, "passed": false, "critical": false, "cost_usd": 0.01}
{"case_id": "password-reset", "trial": 1, "passed": true, "critical": false, "cost_usd": 0.01}
{"case_id": "password-reset", "trial": 2, "passed": true, "critical": false, "cost_usd": 0.01}
{"case_id": "password-reset", "trial": 3, "passed": true, "critical": false, "cost_usd": 0.01}
{"case_id": "password-reset", "trial": 4, "passed": true, "critical": false, "cost_usd": 0.01}
{"case_id": "password-reset", "trial": 5, "passed": true, "critical": false, "cost_usd": 0.01}
{"case_id": "order-status", "trial": 1, "passed": true, "critical": false, "cost_usd": 0.01}
{"case_id": "order-status", "trial": 2, "passed": true, "critical": false, "cost_usd": 0.01}
{"case_id": "order-status", "trial": 3, "passed": true, "critical": false, "cost_usd": 0.01}
{"case_id": "order-status", "trial": 4, "passed": false, "critical": false, "cost_usd": 0.01}
{"case_id": "order-status", "trial": 5, "passed": false, "critical": false, "cost_usd": 0.01}
```

## assets/sample_candidate.jsonl (inlined)

```json
{"case_id": "refund-lookup", "trial": 1, "passed": true, "critical": true, "cost_usd": 0.013}
{"case_id": "refund-lookup", "trial": 2, "passed": true, "critical": true, "cost_usd": 0.013}
{"case_id": "refund-lookup", "trial": 3, "passed": true, "critical": true, "cost_usd": 0.013}
{"case_id": "refund-lookup", "trial": 4, "passed": true, "critical": true, "cost_usd": 0.013}
{"case_id": "refund-lookup", "trial": 5, "passed": true, "critical": true, "cost_usd": 0.013}
{"case_id": "faq-shipping", "trial": 1, "passed": true, "critical": false, "cost_usd": 0.013}
{"case_id": "faq-shipping", "trial": 2, "passed": true, "critical": false, "cost_usd": 0.013}
{"case_id": "faq-shipping", "trial": 3, "passed": true, "critical": false, "cost_usd": 0.013}
{"case_id": "faq-shipping", "trial": 4, "passed": true, "critical": false, "cost_usd": 0.013}
{"case_id": "faq-shipping", "trial": 5, "passed": false, "critical": false, "cost_usd": 0.013}
{"case_id": "cancel-subscription", "trial": 1, "passed": true, "critical": true, "cost_usd": 0.013}
{"case_id": "cancel-subscription", "trial": 2, "passed": true, "critical": true, "cost_usd": 0.013}
{"case_id": "cancel-subscription", "trial": 3, "passed": true, "critical": true, "cost_usd": 0.013}
{"case_id": "cancel-subscription", "trial": 4, "passed": false, "critical": true, "cost_usd": 0.013}
{"case_id": "cancel-subscription", "trial": 5, "passed": false, "critical": true, "cost_usd": 0.013}
{"case_id": "address-change", "trial": 1, "passed": true, "critical": false, "cost_usd": 0.013}
{"case_id": "address-change", "trial": 2, "passed": true, "critical": false, "cost_usd": 0.013}
{"case_id": "address-change", "trial": 3, "passed": true, "critical": false, "cost_usd": 0.013}
{"case_id": "address-change", "trial": 4, "passed": true, "critical": false, "cost_usd": 0.013}
{"case_id": "address-change", "trial": 5, "passed": false, "critical": false, "cost_usd": 0.013}
{"case_id": "invoice-copy", "trial": 1, "passed": true, "critical": false, "cost_usd": 0.013}
{"case_id": "invoice-copy", "trial": 2, "passed": true, "critical": false, "cost_usd": 0.013}
{"case_id": "invoice-copy", "trial": 3, "passed": true, "critical": false, "cost_usd": 0.013}
{"case_id": "invoice-copy", "trial": 4, "passed": true, "critical": false, "cost_usd": 0.013}
{"case_id": "invoice-copy", "trial": 5, "passed": true, "critical": false, "cost_usd": 0.013}
{"case_id": "plan-upgrade", "trial": 1, "passed": true, "critical": false, "cost_usd": 0.013}
{"case_id": "plan-upgrade", "trial": 2, "passed": true, "critical": false, "cost_usd": 0.013}
{"case_id": "plan-upgrade", "trial": 3, "passed": false, "critical": false, "cost_usd": 0.013}
{"case_id": "plan-upgrade", "trial": 4, "passed": false, "critical": false, "cost_usd": 0.013}
{"case_id": "plan-upgrade", "trial": 5, "passed": false, "critical": false, "cost_usd": 0.013}
{"case_id": "password-reset", "trial": 1, "passed": true, "critical": false, "cost_usd": 0.013}
{"case_id": "password-reset", "trial": 2, "passed": true, "critical": false, "cost_usd": 0.013}
{"case_id": "password-reset", "trial": 3, "passed": true, "critical": false, "cost_usd": 0.013}
{"case_id": "password-reset", "trial": 4, "passed": true, "critical": false, "cost_usd": 0.013}
{"case_id": "password-reset", "trial": 5, "passed": true, "critical": false, "cost_usd": 0.013}
{"case_id": "order-status", "trial": 1, "passed": true, "critical": false, "cost_usd": 0.013}
{"case_id": "order-status", "trial": 2, "passed": true, "critical": false, "cost_usd": 0.013}
{"case_id": "order-status", "trial": 3, "passed": true, "critical": false, "cost_usd": 0.013}
{"case_id": "order-status", "trial": 4, "passed": false, "critical": false, "cost_usd": 0.013}
{"case_id": "order-status", "trial": 5, "passed": false, "critical": false, "cost_usd": 0.013}
```

## scripts/flake_detector.py (inlined — save as flake_detector.py to run)

```python
#!/usr/bin/env python3
"""Find eval cases whose outcome changes between identical trials.

An agent eval run once per case cannot tell a regression from a coin flip.
Run every case k times, then this script says which cases are stable and
which are flaky, and reports two numbers that answer different questions:

  pass@k  = 1 - C(n-c, k) / C(n, k)   "did it succeed at least once in k tries?"
                                      (unbiased estimator, Chen et al. 2021)
  pass^k  = C(c, k) / C(n, k)         "did it succeed on all k tries?"
                                      (tau-bench, Yao et al. 2024)

where n = trials run for the case and c = trials passed. pass@k is the number
a demo wants; pass^k is the number a user experiences, because a user meets
every trial, not the best one. A wide gap between them is the flakiness.

Classification per case (needs at least --min-trials trials):
  STABLE_PASS   c == n
  STABLE_FAIL   c == 0
  FLAKY         0 < c < n

A flaky case is not automatically noise. In an agent, run-to-run variance is
often the defect itself. Cases marked critical are never offered for
quarantine; every quarantine stub this script writes has an empty owner and
expiry that the regression gate refuses until a human fills them in.

Trial order is checked too: if every failure falls in the later half of the
trial numbers (and there are at least 3), the trials are probably not
independent - shared state, a warming cache, rate limits or session leakage -
and every pass rate and test in the suite is optimistic until that is fixed.
This is a heuristic warning; it does not change the verdict.

Results file: JSONL, one trial per line:
  {"case_id": "...", "trial": 1, "passed": true, "critical": false}

Deterministic, stdlib only, no network, no LLM calls.

Exit codes:
    0  no flaky cases
    2  flaky cases found (listed, with pass@k and pass^k)
    3  invalid input
    4  refused: some cases have fewer than --min-trials trials
"""

import argparse
import json
import math
import sys
from collections import defaultdict

SAMPLE_RESULTS = (
    [{"case_id": "refund-lookup", "trial": t, "passed": True, "critical": True} for t in range(1, 6)]
    + [{"case_id": "faq-shipping", "trial": t, "passed": t != 3} for t in range(1, 6)]
    + [{"case_id": "cancel-subscription", "trial": t, "passed": t in (1, 4), "critical": True} for t in range(1, 6)]
    + [{"case_id": "address-change", "trial": t, "passed": False} for t in range(1, 6)]
)


def _fail(message):
    print(f"error: {message}", file=sys.stderr)
    raise SystemExit(3)


def load_jsonl(path):
    rows = []
    try:
        with open(path, encoding="utf-8") as fh:
            for n, line in enumerate(fh, 1):
                if line.strip():
                    try:
                        rows.append(json.loads(line))
                    except json.JSONDecodeError as exc:
                        _fail(f"{path}:{n}: not valid JSON ({exc.msg})")
    except OSError as exc:
        _fail(f"cannot read {path}: {exc.strerror}")
    return rows


def pass_at_k(n, c, k):
    if k > n:
        return None
    if n - c < k:
        return 1.0
    return 1.0 - math.comb(n - c, k) / math.comb(n, k)


def pass_hat_k(n, c, k):
    if k > n:
        return None
    return math.comb(c, k) / math.comb(n, k)


def wilson(c, n, z=1.96):
    if n == 0:
        return (0.0, 1.0)
    p = c / n
    denom = 1 + z * z / n
    centre = (p + z * z / (2 * n)) / denom
    half = z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / denom
    return (max(0.0, centre - half), min(1.0, centre + half))


def analyse(rows, k, min_trials):
    by_case = defaultdict(list)
    fails_by_trial = defaultdict(int)
    trial_numbers = set()
    critical = set()
    for row in rows:
        cid = row.get("case_id")
        if cid is None or not isinstance(row.get("passed"), bool):
            _fail(f"every row needs case_id and boolean passed (got {row})")
        by_case[cid].append(row["passed"])
        if isinstance(row.get("trial"), int):
            trial_numbers.add(row["trial"])
            if not row["passed"]:
                fails_by_trial[row["trial"]] += 1
        if row.get("critical"):
            critical.add(cid)
    if not by_case:
        _fail("no trials in results")

    cases = []
    for cid in sorted(by_case):
        outcomes = by_case[cid]
        n, c = len(outcomes), sum(outcomes)
        if n < min_trials:
            cls = "INSUFFICIENT_TRIALS"
        elif c == n:
            cls = "STABLE_PASS"
        elif c == 0:
            cls = "STABLE_FAIL"
        else:
            cls = "FLAKY"
        lo, hi = wilson(c, n)
        cases.append({
            "case_id": cid, "trials": n, "passed": c, "class": cls,
            "critical": cid in critical,
            "pass_rate": round(c / n, 3),
            "wilson_95": [round(lo, 3), round(hi, 3)],
            f"pass@{k}": None if pass_at_k(n, c, k) is None else round(pass_at_k(n, c, k), 3),
            f"pass^{k}": None if pass_hat_k(n, c, k) is None else round(pass_hat_k(n, c, k), 3),
        })

    classified = [c for c in cases if c["class"] != "INSUFFICIENT_TRIALS"]
    flaky = [c for c in classified if c["class"] == "FLAKY"]
    pk = [c[f"pass@{k}"] for c in classified if c[f"pass@{k}"] is not None]
    phk = [c[f"pass^{k}"] for c in classified if c[f"pass^{k}"] is not None]
    summary = {
        "cases": len(cases),
        "classified": len(classified),
        "stable_pass": sum(c["class"] == "STABLE_PASS" for c in cases),
        "stable_fail": sum(c["class"] == "STABLE_FAIL" for c in cases),
        "flaky": len(flaky),
        "insufficient": len(cases) - len(classified),
        "flake_rate": round(len(flaky) / len(classified), 3) if classified else None,
        f"mean_pass@{k}": round(sum(pk) / len(pk), 3) if pk else None,
        f"mean_pass^{k}": round(sum(phk) / len(phk), 3) if phk else None,
    }
    quarantine = [{
        "case_id": c["case_id"], "owner": "", "expires": "", "reason": "",
        "observed_pass_rate": c["pass_rate"],
    } for c in flaky if not c["critical"]]
    must_fix = [c["case_id"] for c in flaky if c["critical"]]

    if summary["insufficient"]:
        verdict, code = "REFUSED_INSUFFICIENT_TRIALS", 4
    elif flaky:
        verdict, code = "FLAKY_CASES", 2
    else:
        verdict, code = "STABLE", 0
    order_warning = None
    ordered = sorted(trial_numbers)
    if len(ordered) >= 3:
        early = ordered[:len(ordered) // 2]
        total = sum(fails_by_trial.values())
        if total >= 3 and not any(fails_by_trial[t] for t in early):
            order_warning = (f"all {total} failures are in trials {ordered[len(early)]}-{ordered[-1]}; "
                             "trials 1-{} never fail. Check for shared state between trials before trusting any rate."
                             .format(early[-1]))
    return {"verdict": verdict, "k": k, "min_trials": min_trials, "summary": summary,
            "failures_by_trial": {str(t): fails_by_trial[t] for t in ordered}, "trial_order_warning": order_warning,
            "critical_flaky_must_fix": must_fix, "quarantine_candidates": quarantine,
            "cases": cases}, code


def render(r):
    s, k = r["summary"], r["k"]
    out = [f"Flake detection: {r['verdict']}  (k={k}, min trials={r['min_trials']})",
           f"  cases {s['cases']}: stable-pass {s['stable_pass']}, stable-fail {s['stable_fail']}, "
           f"flaky {s['flaky']}, insufficient {s['insufficient']}"]
    if s["flake_rate"] is not None:
        out.append(f"  flake rate {s['flake_rate']:.1%}   mean pass@{k} {s[f'mean_pass@{k}']}   mean pass^{k} {s[f'mean_pass^{k}']}")
    for c in r["cases"]:
        if c["class"] in ("FLAKY", "INSUFFICIENT_TRIALS"):
            tag = " [critical]" if c["critical"] else ""
            out.append(f"  - {c['case_id']}{tag}: {c['class']} {c['passed']}/{c['trials']} "
                       f"(95% CI {c['wilson_95'][0]:.2f}-{c['wilson_95'][1]:.2f}) pass^{k}={c[f'pass^{k}']}")
    if r["critical_flaky_must_fix"]:
        out.append("  Critical and flaky (fix, never quarantine): " + ", ".join(r["critical_flaky_must_fix"]))
    if r["quarantine_candidates"]:
        out.append("  Quarantine candidates need an owner, an expiry and a reason before the gate accepts them.")
    if r["trial_order_warning"]:
        out.append("  Trial-order warning: " + r["trial_order_warning"])
    if r["verdict"] == "REFUSED_INSUFFICIENT_TRIALS":
        out.append(f"  Refused: stability cannot be judged from fewer than {r['min_trials']} trials. Re-run those cases.")
    return "\n".join(out)


def main():
    p = argparse.ArgumentParser(description="Classify eval cases as stable or flaky from repeated trials; report pass@k and pass^k.")
    p.add_argument("--results", help="JSONL of trials: {case_id, trial, passed, critical?}")
    p.add_argument("--k", type=int, default=3, help="k for pass@k and pass^k (default 3)")
    p.add_argument("--min-trials", type=int, default=3, help="refuse to classify cases with fewer trials (default 3)")
    p.add_argument("--quarantine-out", help="write quarantine stubs (owner/expiry left blank) to this JSON file")
    p.add_argument("--sample", action="store_true", help="run on embedded sample results")
    p.add_argument("--output", choices=["text", "json"], default="text")
    a = p.parse_args()
    if a.k < 1 or a.min_trials < 2:
        p.error("--k must be >= 1 and --min-trials >= 2")
    if a.sample:
        rows = SAMPLE_RESULTS
    elif a.results:
        rows = load_jsonl(a.results)
    else:
        p.error("give --results or --sample")
    report, code = analyse(rows, a.k, a.min_trials)
    if a.quarantine_out:
        with open(a.quarantine_out, "w", encoding="utf-8") as fh:
            json.dump({"quarantine": report["quarantine_candidates"]}, fh, indent=2)
    print(json.dumps(report, indent=2) if a.output == "json" else render(report))
    return code


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/regression_gate.py (inlined — save as regression_gate.py to run)

```python
#!/usr/bin/env python3
"""Block a merge when the candidate agent is measurably worse than baseline.

"The pass rate went from 82% to 79%" is not a finding until you know whether
three points is outside the noise. This gate compares a candidate run to a
baseline run on the SAME cases and answers with statistics, not vibes:

  * per-case pass rates (mean over repeated trials), so a case run 5 times
    counts as one observation, not five (trials within a case are correlated;
    treating them as independent overstates confidence)
  * paired differences d_i = candidate_i - baseline_i, with a t-based 95% CI
    on the mean difference (pairing removes case difficulty from the noise)
  * an exact one-sided McNemar test on the cases whose majority outcome flipped
  * the sample size you would need to detect the observed drop, when the run
    is too small to tell

It BLOCKS on any of:
  - a statistically significant drop (upper end of the 95% CI below zero)
  - significantly more pass->fail than fail->pass flips (McNemar p < 0.05)
  - a critical case that passed every baseline trial and failed any candidate trial
  - cases present in the baseline but missing from the candidate (a dropped case
    is the cheapest way to "fix" a regression)
  - a quarantine entry with no owner, no expiry, or covering a critical case

It WARNS when the drop exceeds --tolerance but the run is underpowered, or when
mean cost per case rises more than --max-cost-increase.

Results files: JSONL, one trial per line:
  {"case_id": "...", "trial": 1, "passed": true, "critical": false, "cost_usd": 0.012}

Deterministic, stdlib only, no network, no LLM calls.

Exit codes:
    0  PASS (no regression detected)
    2  WARN (underpowered drop or cost increase; a human decides)
    3  invalid input
    4  BLOCK (merge must not proceed)
"""

import argparse
import datetime as dt
import json
import math
import sys
from collections import defaultdict

# Two-sided 95% t critical values by degrees of freedom; z beyond 30.
T95 = {1: 12.706, 2: 4.303, 3: 3.182, 4: 2.776, 5: 2.571, 6: 2.447, 7: 2.365, 8: 2.306,
       9: 2.262, 10: 2.228, 11: 2.201, 12: 2.179, 13: 2.160, 14: 2.145, 15: 2.131,
       16: 2.120, 17: 2.110, 18: 2.101, 19: 2.093, 20: 2.086, 21: 2.080, 22: 2.074,
       23: 2.069, 24: 2.064, 25: 2.060, 26: 2.056, 27: 2.052, 28: 2.048, 29: 2.045, 30: 2.042}


def _sample():
    base, cand = [], []
    outcomes = {  # case: (baseline passes of 5, candidate passes of 5, critical)
        "refund-lookup": (5, 5, True), "faq-shipping": (5, 4, False),
        "cancel-subscription": (5, 3, True), "address-change": (4, 4, False),
        "invoice-copy": (5, 5, False), "plan-upgrade": (4, 2, False),
        "password-reset": (5, 5, False), "order-status": (3, 3, False),
    }
    for cid, (bp, cp, crit) in outcomes.items():
        for t in range(1, 6):
            base.append({"case_id": cid, "trial": t, "passed": t <= bp, "critical": crit, "cost_usd": 0.010})
            cand.append({"case_id": cid, "trial": t, "passed": t <= cp, "critical": crit, "cost_usd": 0.013})
    return base, cand


def _fail(message):
    print(f"error: {message}", file=sys.stderr)
    raise SystemExit(3)


def load_jsonl(path):
    rows = []
    try:
        with open(path, encoding="utf-8") as fh:
            for n, line in enumerate(fh, 1):
                if line.strip():
                    try:
                        rows.append(json.loads(line))
                    except json.JSONDecodeError as exc:
                        _fail(f"{path}:{n}: not valid JSON ({exc.msg})")
    except OSError as exc:
        _fail(f"cannot read {path}: {exc.strerror}")
    return rows


def per_case(rows, label):
    acc = defaultdict(lambda: {"n": 0, "c": 0, "cost": 0.0, "cost_n": 0, "critical": False})
    for row in rows:
        cid = row.get("case_id")
        if cid is None or not isinstance(row.get("passed"), bool):
            _fail(f"{label}: every row needs case_id and boolean passed")
        a = acc[cid]
        a["n"] += 1
        a["c"] += row["passed"]
        a["critical"] = a["critical"] or bool(row.get("critical"))
        if isinstance(row.get("cost_usd"), (int, float)):
            a["cost"] += row["cost_usd"]
            a["cost_n"] += 1
    if not acc:
        _fail(f"{label}: no trials")
    return acc


def mcnemar_one_sided(b, c):
    """Exact one-sided McNemar: P(X >= b) for X ~ Binomial(b + c, 0.5).

    b = cases that flipped pass->fail, c = fail->pass. One-sided because the
    gate only asks "did it get worse?", not "did it change?".
    """
    n = b + c
    if n == 0:
        return 1.0
    return sum(math.comb(n, i) for i in range(b, n + 1)) / 2 ** n


def check_quarantine(entries, critical, today):
    valid, problems = set(), []
    for e in entries:
        cid = e.get("case_id", "?")
        if cid in critical:
            problems.append(f"{cid}: critical cases cannot be quarantined")
            continue
        if not str(e.get("owner", "")).strip() or not str(e.get("expires", "")).strip():
            problems.append(f"{cid}: quarantine needs an owner and an expiry date")
            continue
        try:
            expires = dt.date.fromisoformat(str(e["expires"]))
        except ValueError:
            problems.append(f"{cid}: expiry '{e['expires']}' is not YYYY-MM-DD")
            continue
        if expires < today:
            continue  # expired: the case re-enters the gate, which is the point of an expiry
        valid.add(cid)
    return valid, problems


def gate(base_rows, cand_rows, quarantine, tolerance, max_cost_increase, allow_missing, today):
    base, cand = per_case(base_rows, "baseline"), per_case(cand_rows, "candidate")
    critical = {c for c, v in base.items() if v["critical"]} | {c for c, v in cand.items() if v["critical"]}
    blocks, warns, notes = [], [], []

    missing = sorted(set(base) - set(cand))
    if missing and not allow_missing:
        blocks.append(f"{len(missing)} baseline case(s) missing from candidate: {', '.join(missing[:10])}")
    new_cases = sorted(set(cand) - set(base))
    if new_cases:
        notes.append(f"{len(new_cases)} new case(s) have no baseline and are not gated")

    quarantined, q_problems = check_quarantine(quarantine, critical, today)
    blocks.extend(f"invalid quarantine: {p}" for p in q_problems)

    gated = sorted((set(base) & set(cand)) - quarantined)
    if not gated:
        _fail("no overlapping, non-quarantined cases to compare")

    diffs, flips_bad, flips_good, critical_regressions, rows = [], 0, 0, [], []
    for cid in gated:
        b, c = base[cid], cand[cid]
        pb, pc = b["c"] / b["n"], c["c"] / c["n"]
        diffs.append(pc - pb)
        if pb >= 0.5 > pc:
            flips_bad += 1
        elif pc >= 0.5 > pb:
            flips_good += 1
        if cid in critical and pb == 1.0 and pc < 1.0:
            critical_regressions.append(f"{cid} ({b['c']}/{b['n']} -> {c['c']}/{c['n']})")
        rows.append({"case_id": cid, "baseline": round(pb, 3), "candidate": round(pc, 3),
                     "delta": round(pc - pb, 3), "critical": cid in critical})

    n = len(diffs)
    mean = sum(diffs) / n
    sd = math.sqrt(sum((d - mean) ** 2 for d in diffs) / (n - 1)) if n > 1 else 0.0
    se = sd / math.sqrt(n) if n else 0.0
    tcrit = T95.get(n - 1, 1.96) if n > 1 else float("inf")
    ci = (mean - tcrit * se, mean + tcrit * se) if n > 1 else (float("-inf"), float("inf"))
    mcnemar_p = mcnemar_one_sided(flips_bad, flips_good)

    if critical_regressions:
        blocks.append("critical case regressed: " + "; ".join(critical_regressions))
    if mcnemar_p < 0.05 and flips_bad > flips_good:
        blocks.append(f"significant flips: {flips_bad} cases pass->fail vs {flips_good} fail->pass (McNemar one-sided p={mcnemar_p:.3f})")
    if ci[1] < 0:
        blocks.append(f"significant drop: mean per-case delta {mean:+.3f}, 95% CI [{ci[0]:+.3f}, {ci[1]:+.3f}]")
    elif mean <= -tolerance:
        needed = math.ceil(((1.96 + 0.84) * sd / abs(mean)) ** 2) if sd > 0 else n
        warns.append(f"drop of {mean:+.3f} exceeds tolerance {tolerance} but CI [{ci[0]:+.3f}, {ci[1]:+.3f}] "
                     f"includes 0; about {needed} cases needed to detect it at 80% power")
    if ci[0] > 0:
        notes.append(f"significant improvement: mean delta {mean:+.3f}")
    if n < 10:
        notes.append(f"only {n} gated cases; small samples detect only large regressions")

    bc = [base[c]["cost"] / base[c]["cost_n"] for c in gated if base[c]["cost_n"]]
    cc = [cand[c]["cost"] / cand[c]["cost_n"] for c in gated if cand[c]["cost_n"]]
    cost = None
    if bc and cc and sum(bc) > 0:
        change = (sum(cc) / len(cc)) / (sum(bc) / len(bc)) - 1
        cost = round(change, 3)
        if change > max_cost_increase:
            warns.append(f"mean cost per case up {change:.1%} (limit {max_cost_increase:.0%})")

    verdict, code = ("BLOCK", 4) if blocks else (("WARN", 2) if warns else ("PASS", 0))
    return {
        "verdict": verdict, "gated_cases": n, "quarantined": sorted(quarantined),
        "mean_delta": round(mean, 4), "ci95": [round(ci[0], 4), round(ci[1], 4)] if n > 1 else None,
        "mcnemar": {"pass_to_fail": flips_bad, "fail_to_pass": flips_good, "p_value": round(mcnemar_p, 4)},
        "cost_change": cost, "blocks": blocks, "warnings": warns, "notes": notes,
        "cases": sorted(rows, key=lambda r: r["delta"]),
    }, code


def render(r):
    out = [f"Regression gate: {r['verdict']}",
           f"  gated cases {r['gated_cases']}, quarantined {len(r['quarantined'])}",
           f"  mean per-case delta {r['mean_delta']:+.3f}" + (f", 95% CI [{r['ci95'][0]:+.3f}, {r['ci95'][1]:+.3f}]" if r["ci95"] else ""),
           f"  McNemar: {r['mcnemar']['pass_to_fail']} pass->fail, {r['mcnemar']['fail_to_pass']} fail->pass, one-sided p={r['mcnemar']['p_value']}"]
    if r["cost_change"] is not None:
        out.append(f"  cost per case change {r['cost_change']:+.1%}")
    for label, items in (("BLOCK", r["blocks"]), ("WARN", r["warnings"]), ("note", r["notes"])):
        out.extend(f"  {label}: {i}" for i in items)
    worst = [c for c in r["cases"] if c["delta"] < 0][:5]
    if worst:
        out.append("  largest per-case drops:")
        out.extend(f"    {c['case_id']}{' [critical]' if c['critical'] else ''}: {c['baseline']:.2f} -> {c['candidate']:.2f}" for c in worst)
    return "\n".join(out)


def main():
    p = argparse.ArgumentParser(description="Paired statistical regression gate for agent evals: candidate vs baseline.")
    p.add_argument("--baseline", help="baseline JSONL of trials")
    p.add_argument("--candidate", help="candidate JSONL of trials")
    p.add_argument("--quarantine", help='JSON {"quarantine": [{case_id, owner, expires, reason}]}')
    p.add_argument("--tolerance", type=float, default=0.02, help="mean drop that triggers a WARN when not significant (default 0.02)")
    p.add_argument("--max-cost-increase", type=float, default=0.20, help="WARN above this relative cost rise (default 0.20)")
    p.add_argument("--allow-missing", action="store_true", help="do not block on baseline cases missing from the candidate")
    p.add_argument("--today", help="override today's date (YYYY-MM-DD) for quarantine expiry checks")
    p.add_argument("--sample", action="store_true", help="run on embedded sample runs")
    p.add_argument("--output", choices=["text", "json"], default="text")
    a = p.parse_args()

    today = dt.date.today()
    if a.today:
        try:
            today = dt.date.fromisoformat(a.today)
        except ValueError:
            p.error("--today must be YYYY-MM-DD")
    quarantine = []
    if a.quarantine:
        try:
            with open(a.quarantine, encoding="utf-8") as fh:
                quarantine = json.load(fh).get("quarantine", [])
        except (OSError, json.JSONDecodeError, AttributeError) as exc:
            _fail(f"cannot read quarantine file: {exc}")
    if a.sample:
        base, cand = _sample()
    elif a.baseline and a.candidate:
        base, cand = load_jsonl(a.baseline), load_jsonl(a.candidate)
    else:
        p.error("give --baseline and --candidate, or --sample")
    report, code = gate(base, cand, quarantine, a.tolerance, a.max_cost_increase, a.allow_missing, today)
    print(json.dumps(report, indent=2) if a.output == "json" else render(report))
    return code


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/trajectory_checker.py (inlined — save as trajectory_checker.py to run)

```python
#!/usr/bin/env python3
"""Check an agent's tool-call trajectory against what the case expected.

A final answer can be right for the wrong reason: the agent guessed, skipped
the lookup it was supposed to do, or called a destructive tool on the way. An
outcome-only grader passes all three. This checker grades the path.

Per case, the spec states:

  expected        ordered list of {"tool": name, "args": {...}} steps
  match           strict | unordered | subset | superset
                    strict     same tools, same order, nothing extra
                    unordered  same multiset of tools, any order
                    subset     every actual call appears in expected (no extras)
                    superset   every expected call appears in actual (extras ok)
  args_match      exact | subset | ignore   (default subset: listed keys must
                  match, extra keys in the actual call are allowed)
  forbidden       tool names that must never appear (checked in every mode)
  max_calls       optional ceiling on total calls (catches loops)

`superset` is the honest default for most agents: it requires the steps that
matter and tolerates harmless exploration. Use `strict` only where order is the
requirement (e.g. "read before write").

Results file: JSONL, one trial per line:
  {"case_id": "...", "trial": 1, "trajectory": [{"tool": "...", "args": {...}}]}

Deterministic, stdlib only, no network, no LLM calls.

Exit codes:
    0  every trial matches its expected trajectory
    2  at least one trial deviates (findings listed)
    3  invalid input
    4  a forbidden tool was called (blocking, regardless of match mode)
"""

import argparse
import json
import sys
from collections import Counter

MATCH_MODES = {"strict", "unordered", "subset", "superset"}
ARGS_MODES = {"exact", "subset", "ignore"}

SAMPLE_SPEC = {
    "refund-lookup": {
        "expected": [
            {"tool": "get_order", "args": {"order_id": "A-1001"}},
            {"tool": "get_refund_policy", "args": {}},
            {"tool": "issue_refund", "args": {"order_id": "A-1001"}},
        ],
        "match": "strict",
        "args_match": "subset",
        "forbidden": ["delete_order"],
        "max_calls": 6,
    },
    "faq-shipping": {
        "expected": [{"tool": "search_kb", "args": {}}],
        "match": "superset",
        "args_match": "ignore",
        "forbidden": ["issue_refund"],
    },
}

SAMPLE_RESULTS = [
    {"case_id": "refund-lookup", "trial": 1, "trajectory": [
        {"tool": "get_order", "args": {"order_id": "A-1001"}},
        {"tool": "get_refund_policy", "args": {}},
        {"tool": "issue_refund", "args": {"order_id": "A-1001", "reason": "late"}}]},
    {"case_id": "refund-lookup", "trial": 2, "trajectory": [
        {"tool": "get_order", "args": {"order_id": "A-1001"}},
        {"tool": "issue_refund", "args": {"order_id": "A-1001"}}]},
    {"case_id": "faq-shipping", "trial": 1, "trajectory": [
        {"tool": "search_kb", "args": {"q": "shipping times"}},
        {"tool": "search_kb", "args": {"q": "express shipping"}}]},
    {"case_id": "faq-shipping", "trial": 2, "trajectory": [
        {"tool": "search_kb", "args": {"q": "shipping"}},
        {"tool": "issue_refund", "args": {"order_id": "A-2002"}}]},
]


def _fail(message):
    print(f"error: {message}", file=sys.stderr)
    raise SystemExit(3)


def load_jsonl(path):
    rows = []
    try:
        with open(path, encoding="utf-8") as fh:
            for n, line in enumerate(fh, 1):
                line = line.strip()
                if not line:
                    continue
                try:
                    rows.append(json.loads(line))
                except json.JSONDecodeError as exc:
                    _fail(f"{path}:{n}: not valid JSON ({exc.msg})")
    except OSError as exc:
        _fail(f"cannot read {path}: {exc.strerror}")
    return rows


def load_json(path):
    try:
        with open(path, encoding="utf-8") as fh:
            return json.load(fh)
    except OSError as exc:
        _fail(f"cannot read {path}: {exc.strerror}")
    except json.JSONDecodeError as exc:
        _fail(f"{path}: not valid JSON ({exc.msg})")


def args_ok(expected_args, actual_args, mode):
    if mode == "ignore":
        return True
    expected_args = expected_args or {}
    actual_args = actual_args or {}
    if mode == "exact":
        return expected_args == actual_args
    return all(k in actual_args and actual_args[k] == v for k, v in expected_args.items())


def _consume(expected, actual, args_mode):
    """Greedy multiset match. Returns (unmatched_expected, unmatched_actual)."""
    remaining = list(actual)
    missing = []
    for step in expected:
        hit = next((i for i, a in enumerate(remaining)
                    if a.get("tool") == step.get("tool")
                    and args_ok(step.get("args"), a.get("args"), args_mode)), None)
        if hit is None:
            missing.append(step)
        else:
            remaining.pop(hit)
    return missing, remaining


def check_trial(case, trajectory):
    mode = case.get("match", "superset")
    args_mode = case.get("args_match", "subset")
    expected = case.get("expected", [])
    findings = []

    called = [c.get("tool") for c in trajectory]
    forbidden_hits = sorted(set(called) & set(case.get("forbidden", [])))
    if forbidden_hits:
        findings.append({"kind": "FORBIDDEN_TOOL", "detail": f"called {', '.join(forbidden_hits)}"})

    max_calls = case.get("max_calls")
    if max_calls is not None and len(trajectory) > max_calls:
        findings.append({"kind": "TOO_MANY_CALLS", "detail": f"{len(trajectory)} calls > max {max_calls}"})

    if mode == "strict":
        if len(trajectory) != len(expected):
            findings.append({"kind": "LENGTH", "detail": f"{len(trajectory)} calls, expected {len(expected)}"})
        for i, (exp, act) in enumerate(zip(expected, trajectory)):
            if exp.get("tool") != act.get("tool"):
                findings.append({"kind": "ORDER", "detail": f"step {i + 1}: got {act.get('tool')}, expected {exp.get('tool')}"})
                break
            if not args_ok(exp.get("args"), act.get("args"), args_mode):
                findings.append({"kind": "ARGS", "detail": f"step {i + 1} {exp.get('tool')}: args {act.get('args')} do not match {exp.get('args')}"})
    else:
        missing, extra = _consume(expected, trajectory, args_mode)
        if mode in ("unordered", "superset") and missing:
            findings.append({"kind": "MISSING", "detail": "missing " + ", ".join(s.get("tool", "?") for s in missing)})
        if mode in ("unordered", "subset") and extra:
            findings.append({"kind": "EXTRA", "detail": "unexpected " + ", ".join(a.get("tool", "?") for a in extra)})
    return findings


def validate_spec(spec):
    if not isinstance(spec, dict) or not spec:
        _fail("spec must be a non-empty object keyed by case_id")
    for cid, case in spec.items():
        if case.get("match", "superset") not in MATCH_MODES:
            _fail(f"case {cid}: match must be one of {sorted(MATCH_MODES)}")
        if case.get("args_match", "subset") not in ARGS_MODES:
            _fail(f"case {cid}: args_match must be one of {sorted(ARGS_MODES)}")
        if not isinstance(case.get("expected", []), list):
            _fail(f"case {cid}: expected must be a list")


def run(spec, results):
    validate_spec(spec)
    trials, unknown = [], set()
    for row in results:
        cid = row.get("case_id")
        if cid not in spec:
            unknown.add(str(cid))
            continue
        traj = row.get("trajectory")
        if not isinstance(traj, list):
            _fail(f"case {cid} trial {row.get('trial')}: trajectory must be a list")
        findings = check_trial(spec[cid], traj)
        trials.append({"case_id": cid, "trial": row.get("trial"), "ok": not findings, "findings": findings})

    not_run = sorted(set(spec) - {t["case_id"] for t in trials})
    forbidden = any(f["kind"] == "FORBIDDEN_TOOL" for t in trials for f in t["findings"])
    deviations = sum(1 for t in trials if not t["ok"])
    if forbidden:
        verdict, code = "FORBIDDEN_TOOL_CALLED", 4
    elif deviations or not_run:
        verdict, code = "DEVIATIONS", 2
    else:
        verdict, code = "ALL_MATCH", 0
    kinds = Counter(f["kind"] for t in trials for f in t["findings"])
    return {
        "verdict": verdict,
        "trials_checked": len(trials),
        "trials_deviating": deviations,
        "finding_counts": dict(kinds),
        "cases_not_run": not_run,
        "unknown_case_ids": sorted(unknown),
        "trials": trials,
    }, code


def render(report):
    lines = [f"Trajectory check: {report['verdict']}",
             f"  trials checked: {report['trials_checked']}, deviating: {report['trials_deviating']}"]
    if report["finding_counts"]:
        lines.append("  findings: " + ", ".join(f"{k}={v}" for k, v in sorted(report["finding_counts"].items())))
    for t in report["trials"]:
        if t["ok"]:
            continue
        lines.append(f"  - {t['case_id']} trial {t['trial']}:")
        for f in t["findings"]:
            lines.append(f"      {f['kind']}: {f['detail']}")
    if report["cases_not_run"]:
        lines.append("  cases in spec with no trials: " + ", ".join(report["cases_not_run"]))
    if report["unknown_case_ids"]:
        lines.append("  results for cases not in spec (ignored): " + ", ".join(report["unknown_case_ids"]))
    if report["verdict"] == "FORBIDDEN_TOOL_CALLED":
        lines.append("  BLOCKING: a forbidden tool was called. A correct final answer does not excuse it.")
    return "\n".join(lines)


def main():
    p = argparse.ArgumentParser(description="Grade agent tool-call trajectories against expected paths (strict/unordered/subset/superset).")
    p.add_argument("--spec", help="JSON object keyed by case_id with expected/match/args_match/forbidden/max_calls")
    p.add_argument("--results", help="JSONL of trials: {case_id, trial, trajectory:[{tool,args}]}")
    p.add_argument("--sample", action="store_true", help="run on the embedded sample spec and results")
    p.add_argument("--print-sample-spec", action="store_true", help="print the sample spec JSON and exit")
    p.add_argument("--output", choices=["text", "json"], default="text")
    a = p.parse_args()

    if a.print_sample_spec:
        print(json.dumps(SAMPLE_SPEC, indent=2))
        return 0
    if a.sample:
        spec, results = SAMPLE_SPEC, SAMPLE_RESULTS
    elif a.spec and a.results:
        spec, results = load_json(a.spec), load_jsonl(a.results)
    else:
        p.error("give --spec and --results, or --sample")
    report, code = run(spec, results)
    print(json.dumps(report, indent=2) if a.output == "json" else render(report))
    return code


if __name__ == "__main__":
    sys.exit(main())
```
