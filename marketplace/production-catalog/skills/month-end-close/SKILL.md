---
name: month-end-close
description: 'Use when running, planning or speeding up a month-end (or quarter-end) close — building the close checklist and calendar, reconciling a bank statement or sub-ledger to the general ledger, or writing or reviewing flux (variance) explanations. Orders close tasks by dependency and finds the critical path, proves each reconciliation and ages what is left, and refuses boilerplate explanations for material fluctuations.'
argument-hint: "[close plan JSON | GL and bank CSVs | trial balance comparison CSV]"
license: MIT
metadata:
  version: 1.0.0
  build_pattern: "Three-gate close (calendar, reconciliation proof, flux explanations) with 3 deterministic stdlib scripts and blocking exit codes; control expectations cited to COSO 2013 and PCAOB AS 2201 / AS 2305 / SAPA 11"
  distinct_from: "financial-analyst (ratios, DCF, budgets, forecasts); saas-metrics-coach (ARR, churn, unit economics); research-finance (R&D program budgets and capitalisation); this skill runs the accounting close itself"
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined further down as a section with the same name — read that section when the text says to read the file. Nothing was removed; only the file references were rewritten to point at the sections. To run a command that names an inlined file, save that section to the same relative path first.

Inlined files:
- `references/close_calendar_and_benchmarks.md`
- `references/flux_analysis_and_materiality.md`
- `references/reconciliation_standards.md`
- `assets/bank_statement.example.csv`
- `assets/close_plan.example.json`
- `assets/flux_input.example.csv`
- `assets/gl_cash.example.csv`
- `assets/reconciliation_signoff.md`
- `scripts/close_calendar_planner.py`
- `scripts/flux_analyzer.py`
- `scripts/reconciliation_matcher.py`

Save the scripts together in one folder before running them.

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.

- `agents/*.md` — EXCLUDED: not referenced by the skill text; not bundled.
- `commands/*.md` — EXCLUDED: not referenced by the skill text; not bundled.
- `.claude-plugin/` — EXCLUDED: harness manifest; not bundled.
- `README.md (plugin)` — EXCLUDED: not referenced by the skill text; not bundled.


# Month-End Close

> **Portability:** 3 stdlib scripts, no network, no ERP connection. Export CSV or JSON; the scripts plan, prove and gate.
> **Not accounting or audit advice.** Thresholds and aging limits are your policy; the scripts make you state them.

A slow close is rarely slow everywhere. One chain of dependent tasks sets the
close date, reconciliations "agree" without a proof, and flux review accepts
"timing" as a reason. Each script attacks one of those.

## Workflow

```bash
# 1 - Calendar: dependency order, critical path, owners, reviewers, load.
python3 the `scripts/close_calendar_planner.py` section below --plan close_plan.json
# 2 - Reconciliations: match, prove, age. One run per account.
python3 the `scripts/reconciliation_matcher.py` section below --gl gl_cash.csv --source bank.csv \
  --gl-balance 52708.60 --source-balance 47144.72 --as-of 2026-10-31 --preparer Sam --reviewer Lee
# 3 - Flux: every material change needs a quantified, evidenced explanation.
python3 the `scripts/flux_analyzer.py` section below --input tb_compare.csv --pct 10 --abs 10000 --reviewer Lee
```

**Step 1** schedules each task as soon as its predecessors finish, then checks
the plan against people: one person booked for 1.5 days on WD1 is a plan that
will slip. Speed up the critical path, nothing else.

**Step 2** matches by reference, then by amount within a date window, then pairs
digit transpositions (7,980 vs 7,890) into one correcting entry. What is left is
a reconciling item: in the GL only (timing) or in the source only (book a journal
entry). Opening-balance rows are balances, not transactions: when the two sides
open at different amounts, that difference came from last month and blocks
sign-off until it is traced there; it is never booked this period. The proof
must close to zero.

**Step 3** marks an account material when it passes your threshold rule, flips
sign, or appears or disappears. Its explanation fails if it is missing, stock
("timing", "in line with expectations"), or has no number in it.

## The gates block on (exit 4)

1. A task with no owner, or a key control with no reviewer or reviewed by its preparer.
2. A plan whose critical path ends after the target workday.
3. A reconciliation that does not prove, or an item older than the stale limit (default 90 days, policy).
4. Preparer and reviewer being the same person, or a flux reviewer who owns the line.
5. A material fluctuation with a missing, boilerplate or unquantified explanation.

## Hard rules

- **A sign-off is not evidence of review.** Record what was checked and where the support is.
- **Never plug a reconciliation.** An unexplained difference is a finding until someone explains it.
- **Thresholds are policy, not standards.** No auditing standard prescribes "10% and 10,000". State yours.
- **Explanations name the driver and the amount**: what moved, by how much, why, and the document behind it.
- **Do not speed up off-critical-path tasks** to shorten the close; they have slack.

## Scripts

| Script | Role | Exit codes |
|---|---|---|
| the `scripts/close_calendar_planner.py` section below | Topological order, critical path, slack, WD deadlines, calendar dates, owner load, reviewer segregation | 0 · 2 at risk · 3 bad input or cycle · 4 blocked |
| the `scripts/reconciliation_matcher.py` section below | Two-pass matching, proof, aging buckets, journal entries needed, review check | 0 · 2 items · 3 · 4 unreconciled |
| the `scripts/flux_analyzer.py` section below | Materiality by your rule, sign flips, explanation lint, evidence check, self-review | 0 · 2 evidence · 3 · 4 incomplete |

All support `--sample` and `--output json`.

## References and assets

- the `references/close_calendar_and_benchmarks.md` section below — task order, critical path, days-to-close benchmarks and their caveats (6 sources)
- the `references/reconciliation_standards.md` section below — what a reconciliation must contain, aging, segregation, review precision (6 sources)
- the `references/flux_analysis_and_materiality.md` section below — expectations, thresholds, corroboration, materiality rules of thumb (6 sources)
- the `assets/close_plan.example.json` section below, the `assets/gl_cash.example.csv` section below, the `assets/bank_statement.example.csv` section below, the `assets/flux_input.example.csv` section below — input formats
- the `assets/reconciliation_signoff.md` section below — sign-off sheet with the evidence fields a reviewer fills in

## references/close_calendar_and_benchmarks.md (inlined)

# Close calendar and benchmarks

How to order a close, why the critical path is the only place to save days,
and what the published days-to-close numbers do and do not say.

Confidence key: 🟢 read in the primary source · 🟡 secondary or vendor source · 🔴 convention or recommendation.

## 1. The close is a dependency graph

A typical group close, as one ERP vendor describes it: 🟡 [Workday]

1. Entity close: sub-ledger cut-off, journal entries, reconciliations, adjustments
2. Trial balance submitted and validated; local charts mapped to the group chart
3. Intercompany matching and elimination
4. Foreign-currency translation
5. Group top-side adjustments, after subsidiary data is consolidated and reconciled
6. Consolidation and review
7. Reporting and filing

Two orderings are stated outright: intercompany before consolidation, and
mapping before eliminations. No auditing body publishes a canonical task
sequence; the order "sub-ledgers → accruals → intercompany → reconciliations →
consolidation → flux → reporting" is industry convention. 🔴

Write your checklist as a graph (`depends_on` in the plan JSON), not a list.
`close_calendar_planner.py` refuses a cycle and an unknown dependency, because
both mean the checklist is wrong, not the calendar.

## 2. Critical path

Forward pass: each task starts when its last predecessor finishes. Backward
pass from the last finish: latest start without delaying the close. Slack =
latest start - earliest start. Tasks with zero slack form the critical path.
🔴 standard project-scheduling method (CPM)

Consequences that change behaviour:

- Automating an off-critical task (e.g. depreciation with two days of slack)
  does not move the close date at all.
- Splitting a long critical task between two people, or starting it earlier
  with a soft cut-off, does.
- A person who owns more than half the critical path is the close date. The
  planner warns on that (C6) and on any day one person is booked above one day of work (C4).

## 3. Workday deadlines

Deadlines are written as WD+n: WD1 is the first business day after period
end. The planner skips weekends and listed holidays when it maps workdays to
dates. COSO 2013 Principle 12 lists "performs in a timely manner" and
"establishes responsibility and accountability" among the points of focus for
deploying control activities, which is what a deadline and a named owner per
task make checkable. 🟢 [COSO P12]

## 4. Days-to-close benchmarks, with caveats

- APQC's Open Standards Benchmarking measure is cycle time "from running the
  trial balance to completing consolidated financial statements". Figures
  widely quoted from it: top performers about 4.8 calendar days, median about
  6.4, bottom performers 10 or more. 🟡 — the APQC article is members-only, and
  these numbers come from vendors quoting APQC data from around 2017. [numeric, APQC]
- APQC's own annual-close article: top performers 10 days or less, median 18,
  slower performers 35. 🟢 [APQC annual]

Use benchmarks to start a conversation, not to set a target. A five-day close
with plugged reconciliations is worse than an eight-day close that proves. 🔴

## 5. Auditor's view of the close

PCAOB AS 2201 requires the auditor to evaluate the period-end financial
reporting process, including how totals are entered into the general ledger
and how recurring and non-recurring adjustments are recorded. 🟢 [AS 2201 ¶.26]
The close calendar, owner list and review evidence are what an auditor walks
through, so the plan JSON doubles as audit documentation. 🔴

## Sources

1. Workday. *Financial consolidation and close process guide.* https://blog.workday.com/en-gb/financial-consolidation-close-process-guide.html (vendor)
2. APQC. *Cycle Time to Perform the Monthly Close* (members-only). https://www.apqc.org/knowledge-base/documents/cycle-time-perform-monthly-close
3. Numeric. *How long does month-end close take?* (vendor, quoting APQC). https://www.numeric.io/blog/how-long-does-month-end-close-take
4. APQC. *How to streamline the annual closing process.* https://www.apqc.org/resources/blog/how-streamline-annual-closing-process-and-speed-year-end-close
5. COSO (2013). *Internal Control — Integrated Framework*, Principle 12, via AAA. https://aaahq.org/node/35157
6. PCAOB. *AS 2201: An Audit of Internal Control Over Financial Reporting.* https://pcaobus.org/oversight/standards/auditing-standards/details/AS2201

## references/flux_analysis_and_materiality.md (inlined)

# Flux analysis and materiality

How auditors think about investigating fluctuations, why the script's
thresholds are yours to set, and what makes an explanation acceptable.

Confidence key: 🟢 read in the primary source · 🟡 secondary or vendor source · 🔴 recommendation.

## 1. Start from an expectation

PCAOB AS 2305 on substantive analytical procedures: 🟢 [AS 2305]

- ¶.05 — expectations come from plausible relationships among data.
- ¶.17 — the expectation must be precise enough to give the desired assurance.
- ¶.20 — the amount of difference from the expectation that can be accepted
  without further investigation is influenced by materiality.
- ¶.21 — significant unexpected differences should be evaluated, and
  management's responses "should ordinarily be corroborated with other evidential matter".

AU-C 520 (AICPA) and ISA 520 follow the same shape: develop an expectation,
set an acceptable difference, investigate anything beyond it. 🟡 [AU-C 520 summary]
The PCAOB proposed replacing AS 2305 in June 2024; check its current status
before citing paragraph numbers in an audit file. 🟡 [PCAOB proposal]

Prior period is the weakest expectation; budget or a driver-based estimate
(headcount × average cost, ARR × days) is stronger. `flux_analyzer.py
--compare budget` uses the budget column when you have one. 🔴

## 2. Thresholds are policy

There is no standard flux threshold. One vendor states plainly that "there is
no single agreed-upon number" and sees teams using roughly 0.5% to 10% plus
judgment. 🟡 [Vena] The script's defaults (10% **and** 10,000) are a starting
point, not a rule:

- `--rule and` (default) avoids noise from tiny accounts with large percentages
  and large accounts with tiny percentages.
- `--rule or` is stricter; use it for high-risk accounts.
- Sign flips are always material, and new or closed balances above `--abs` are too.
- SAPA 11's warning applies: a threshold close to materiality has little
  precision. Set the absolute threshold well below planning materiality. 🟢 [SAPA 11]

## 3. Materiality rules of thumb (audit planning, not close thresholds)

Commonly quoted quantitative benchmarks: 5% of pre-tax income, 0.5-1% of
revenue, 0.5-1% of total assets, 1% of equity. 🟡 [CFI] Neither the PCAOB nor
the AICPA prescribes percentages; these are conventions auditors start from.
Use them to sanity-check that your flux `--abs` sits comfortably below what
your auditor will treat as material. 🔴

## 4. What a good explanation contains

The lint in `flux_analyzer.py` encodes a minimum: 🔴

| Status | Example | Problem |
|---|---|---|
| MISSING | (blank) | nothing to review |
| BOILERPLATE | "timing", "in line with expectations", "various" | names a category, not a cause |
| NO_DRIVER | "Higher charges" | says it moved, not why or by how much |
| NO_EVIDENCE | "Released 60k accrual" with no document | not corroborated (AS 2305 ¶.21) |
| OK | "Net new ARR 140k from 6 enterprise deals; churn -10k (2 logos); CRM export" | driver, amount, evidence |

A good explanation adds up: its drivers should roughly sum to the change. When
they do not, the remainder is the next question. 🔴

## Sources

1. PCAOB. *AS 2305: Substantive Analytical Procedures.* https://pcaobus.org/oversight/standards/auditing-standards/details/AS2305
2. PCAOB. *Proposal to replace AS 2305* (news release, June 2024). https://pcaobus.org/news-events/news-releases/news-release-detail/pcaob-continues-its-modernization-drive-with-proposal-to-replace-outdated-standard-on-substantive-analytical-procedures
3. PCAOB. *Staff Audit Practice Alert No. 11.* https://pcaobus.org/Standards/QandA/10-24-2013_SAPA_11.pdf
4. Analytical procedures (AU-C 520 / ISA 520 overview). https://en.wikipedia.org/wiki/Analytical_procedures_(finance_auditing)
5. Vena Solutions. *Flux analysis in accounting* (vendor). https://www.venasolutions.com/blog/flux-analysis-accounting
6. Corporate Finance Institute. *Materiality threshold in audits.* https://corporatefinanceinstitute.com/learn/resources/accounting/materiality-threshold-in-audits

## references/reconciliation_standards.md (inlined)

# Reconciliation standards

What a reconciliation must contain to be evidence, how to age what is left,
and why "reviewed" needs more than a signature.

Confidence key: 🟢 read in the primary source · 🟡 institutional policy or secondary source · 🔴 recommendation.

## 1. A reconciliation is a proof

Agreement of two balances is a result. A reconciliation is the proof that the
difference between them is fully explained by named items:

```
adjusted source = source balance + items in GL not yet in source   (timing)
adjusted GL     = GL balance + items in source not yet in GL       (entries to book)
unexplained     = adjusted source - adjusted GL                    → must be 0
```

`reconciliation_matcher.py` builds this proof for any pair of detail files:
bank to cash GL, AR sub-ledger to AR control, payroll register to payroll
liabilities. A non-zero unexplained difference blocks sign-off. Plugging it
with a "reconciling difference" line hides the one number someone should
investigate. 🔴

Hints the script gives, from long-standing bookkeeping practice: 🔴
- a difference already present in the opening balances implied by each side
  (ending balance minus the period's detail) was carried in from last period:
  fix it in that reconciliation, not this one;
- a difference divisible by 9 often means transposed digits (54 for 45);
- a difference equal to an open item, or twice one, often means a posting
  missed or doubled, or entered with the wrong sign.

## 2. What it must contain

One university's published policy is a good, concrete example: 🟡 [Vanderbilt]

- a preparer and an approver who sign off and **cannot be the same person**;
- support clear enough that someone without deep knowledge of the account can
  understand the balance;
- every reconciling item identified, explained and supported;
- frequency set by risk (daily, monthly, quarterly);
- aging from the first day after month-end in buckets 0-30, 31-60, 61-90, >90 days;
- items over 90 days and over 10,000 need a documented resolution plan sent to the controller.

The 60- and 90-day limits in the script are this example's policy, not a
standard. Set `--escalate-days` and `--stale-days` to yours.

COSO 2013 Principle 10 names reconciliations among the control activities an
entity selects to mitigate risk, alongside authorizations, approvals,
verifications and business performance reviews. 🟢 [COSO P10]

## 3. Review precision

PCAOB Staff Audit Practice Alert 11 on management review controls: 🟢 [SAPA 11]

- "Verifying that a review was signed off provides little or no evidence by itself."
- Precision depends on the review's objective, level of aggregation,
  consistency, correlation to the assertion, predictability of expectations,
  and the criteria for investigation.
- A review threshold close to materiality has less precision and greater risk.

AS 2201 ¶.23 distinguishes entity-level controls that only monitor from those
designed to operate precisely enough to prevent or detect misstatements. 🟢 [AS 2201]

So the sign-off sheet in `assets/reconciliation_signoff.md` asks the reviewer
what they checked, against which document, and which items they challenged,
not just for a name. 🔴

## 4. Segregation of duties

The preparer cannot be the reviewer. `reconciliation_matcher.py` blocks when
the names match; `close_calendar_planner.py` blocks a key control whose
reviewer is its owner. In a team too small to separate, document the
compensating control (e.g. CFO review of all reconciliations above a threshold)
in the plan. 🔴

## Sources

1. Vanderbilt University. *Account Reconciliations Policy.* https://finance.vanderbilt.edu/policies/Account_Reconciliations_Policy.pdf
2. PCAOB. *Staff Audit Practice Alert No. 11: Considerations for Audits of Internal Control Over Financial Reporting.* https://pcaobus.org/Standards/QandA/10-24-2013_SAPA_11.pdf
3. PCAOB. *AS 2201.* https://pcaobus.org/oversight/standards/auditing-standards/details/AS2201
4. COSO (2013). *Internal Control — Integrated Framework*, Principle 10, via AAA. https://aaahq.org/node/35143
5. COSO (2013). Principle 12, via AAA. https://aaahq.org/node/35157
6. PCAOB. *AS 2305: Substantive Analytical Procedures.* https://pcaobus.org/oversight/standards/auditing-standards/details/AS2305

## assets/bank_statement.example.csv (inlined)

```csv
date,amount,ref,description
2026-10-04,12500.00,INV-1001,ACME CORP WIRE
2026-10-09,-4200.00,5521,CHECK 5521
2026-10-17,-860.40,5522,CHECK 5522
2026-10-31,-35.00,,MONTHLY SERVICE FEE
2026-10-31,4.12,,INTEREST PAID
```

## assets/close_plan.example.json (inlined)

```json
{
  "period": "2026-10",
  "close_start": "2026-11-02",
  "target_wd": 5,
  "holidays": [],
  "tasks": [
    {
      "id": "ap-cutoff",
      "name": "AP cut-off and invoice accrual",
      "owner": "Dana",
      "duration_days": 1,
      "depends_on": []
    },
    {
      "id": "ar-cutoff",
      "name": "AR cut-off and billing",
      "owner": "Sam",
      "duration_days": 1,
      "depends_on": []
    },
    {
      "id": "payroll",
      "name": "Payroll accrual",
      "owner": "Dana",
      "duration_days": 0.5,
      "depends_on": []
    },
    {
      "id": "bank-rec",
      "name": "Bank reconciliations",
      "owner": "Sam",
      "reviewer": "Lee",
      "duration_days": 1,
      "depends_on": [
        "ar-cutoff"
      ],
      "key_control": true,
      "deadline_wd": 2
    },
    {
      "id": "accruals",
      "name": "Accruals and prepaids",
      "owner": "Dana",
      "reviewer": "Dana",
      "duration_days": 1,
      "depends_on": [
        "ap-cutoff",
        "payroll"
      ],
      "key_control": true
    },
    {
      "id": "fixed-assets",
      "name": "Depreciation run",
      "owner": "Priya",
      "duration_days": 0.5,
      "depends_on": [
        "ap-cutoff"
      ]
    },
    {
      "id": "interco",
      "name": "Intercompany matching and eliminations",
      "owner": "Dana",
      "duration_days": 1.5,
      "depends_on": [
        "accruals",
        "bank-rec"
      ],
      "deadline_wd": 3
    },
    {
      "id": "consolidation",
      "name": "Consolidation and FX translation",
      "owner": "Lee",
      "duration_days": 1,
      "depends_on": [
        "interco",
        "fixed-assets"
      ]
    },
    {
      "id": "flux",
      "name": "Flux review",
      "owner": "Lee",
      "reviewer": "CFO",
      "duration_days": 1,
      "depends_on": [
        "consolidation"
      ],
      "key_control": true
    },
    {
      "id": "reporting",
      "name": "Management reporting pack",
      "owner": "",
      "duration_days": 0.5,
      "depends_on": [
        "flux"
      ]
    }
  ]
}
```

## assets/flux_input.example.csv (inlined)

```csv
account,name,current,prior,explanation,evidence,owner
4000,Subscription revenue,1250000,1120000,"Net new ARR 140k from 6 enterprise deals closed Sep; churn -10k (2 SMB logos)",CRM export oct-arr.xlsx,Sam
5100,Hosting costs,182000,141000,timing,,Priya
6200,Contractors,64000,61000,,,Dana
6300,Travel,18500,9200,"Two offsites (Berlin 6.1k, Lisbon 3.4k) budgeted in Q4",TE report 10/2026,Dana
2100,Accrued liabilities,-96000,-150000,"Released 60k legal accrual after settlement signed 14 Oct; new 6k audit fee accrual",Settlement agreement,Lee
1500,Prepaid expenses,-4000,22000,Reclass error suspected,,Lee
6900,Bank charges,2400,1100,"Higher charges",,Sam
```

## assets/gl_cash.example.csv (inlined)

```csv
date,amount,ref,description
2026-10-03,12500.00,INV-1001,Customer receipt Acme
2026-10-07,-4200.00,CHK-5521,Office lease
2026-10-15,-860.40,CHK-5522,Utilities
2026-10-28,-1500.00,CHK-5530,Contractor payment
2026-10-31,7300.00,DEP-1031,Deposit Beta Corp
2026-07-14,-240.00,CHK-5390,Vendor refund never cashed
```

## assets/reconciliation_signoff.md (inlined)

# Reconciliation sign-off

One sheet per account per period. Attach the `reconciliation_matcher.py --output json` result.

| Field | Value |
|---|---|
| Entity / account | |
| Period end | |
| GL balance | |
| Source (bank / sub-ledger) balance | |
| Unexplained difference (must be 0.00) | |
| Script verdict | RECONCILED / RECONCILED_WITH_ITEMS / UNRECONCILED |

## Reconciling items

| Date | Amount | Reference | Side | Action | Age (days) | Owner | Resolved by |
|---|---|---|---|---|---|---|---|
| | | | GL only / source only | timing / journal entry | | | |

Items over the escalation limit (policy: ___ days) need a resolution plan below.

## Preparer

- Name: ________ Date: ________
- Source documents used (statement, sub-ledger report, export file name):
- Journal entries raised for source-only items (entry numbers):

## Reviewer (must not be the preparer)

A signature alone is not evidence of review. Record what you did.

- Name: ________ Date: ________
- I agreed the source balance to: ________ (document)
- I agreed the GL balance to: ________ (trial balance / report)
- Items I tested or challenged, and the outcome:
- Items over the escalation limit, and the plan for each:
- Conclusion: ☐ approved ☐ returned to preparer (reason): ________

## scripts/close_calendar_planner.py (inlined — save as close_calendar_planner.py to run)

```python
#!/usr/bin/env python3
"""Turn a close checklist into a dependency-ordered calendar with a critical path.

Most close checklists are a flat list sorted by habit. The close actually runs
as a dependency graph: accruals wait on the sub-ledger cut-off, consolidation
waits on intercompany, flux review waits on everything. A flat list hides the
one chain of tasks that sets the close date, so teams speed up the wrong work.

Input JSON:
  {"period": "2026-10", "close_start": "2026-11-02", "target_wd": 5, "holidays": ["2026-11-11"],
   "tasks": [{"id": "ap-cutoff", "name": "AP cut-off", "owner": "Dana", "reviewer": "Lee",
              "duration_days": 1, "depends_on": [], "deadline_wd": 2, "key_control": false}]}

Durations are in workdays (0.5 = half a day). WD1 is the first business day of
the close. Scheduling assumes each task starts as soon as its predecessors
finish, then checks whether the people can actually carry that load.

Checks:
  C1 [BLOCKER] task without an owner
  C2 [BLOCKER] planned close finishes after target_wd (the critical path is shown)
  C3 [WARN]    task finishes after its own deadline_wd
  C4 [WARN]    an owner is booked for more than one day of work on the same workday
  C5 [BLOCKER] key control with no reviewer, or reviewed by its own preparer
  C6 [WARN]    one person owns more than half of the critical path (key-person risk)
Unknown dependencies and cycles are invalid input (exit 3).

Deterministic, stdlib only, no network.

Exit codes:
    0  on track
    2  warnings
    3  invalid input (unknown dependency, cycle, bad field)
    4  blocker
"""

import argparse
import datetime as dt
import json
import math
import sys
from collections import defaultdict

EPS = 1e-9

SAMPLE = {
    "period": "2026-10", "close_start": "2026-11-02", "target_wd": 5, "holidays": [],
    "tasks": [
        {"id": "ap-cutoff", "name": "AP cut-off and invoice accrual", "owner": "Dana", "duration_days": 1, "depends_on": []},
        {"id": "ar-cutoff", "name": "AR cut-off and billing", "owner": "Sam", "duration_days": 1, "depends_on": []},
        {"id": "payroll", "name": "Payroll accrual", "owner": "Dana", "duration_days": 0.5, "depends_on": []},
        {"id": "bank-rec", "name": "Bank reconciliations", "owner": "Sam", "reviewer": "Lee", "duration_days": 1,
         "depends_on": ["ar-cutoff"], "key_control": True, "deadline_wd": 2},
        {"id": "accruals", "name": "Accruals and prepaids", "owner": "Dana", "reviewer": "Dana", "duration_days": 1,
         "depends_on": ["ap-cutoff", "payroll"], "key_control": True},
        {"id": "fixed-assets", "name": "Depreciation run", "owner": "Priya", "duration_days": 0.5, "depends_on": ["ap-cutoff"]},
        {"id": "interco", "name": "Intercompany matching and eliminations", "owner": "Dana", "duration_days": 1.5,
         "depends_on": ["accruals", "bank-rec"], "deadline_wd": 3},
        {"id": "consolidation", "name": "Consolidation and FX translation", "owner": "Lee", "duration_days": 1,
         "depends_on": ["interco", "fixed-assets"]},
        {"id": "flux", "name": "Flux review", "owner": "Lee", "reviewer": "CFO", "duration_days": 1,
         "depends_on": ["consolidation"], "key_control": True},
        {"id": "reporting", "name": "Management reporting pack", "owner": "", "duration_days": 0.5, "depends_on": ["flux"]},
    ],
}


def _fail(message):
    print(f"error: {message}", file=sys.stderr)
    raise SystemExit(3)


def topo_order(tasks):
    ids = {t["id"] for t in tasks}
    for t in tasks:
        for d in t.get("depends_on", []):
            if d not in ids:
                _fail(f"task '{t['id']}' depends on unknown task '{d}'")
    indeg = {t["id"]: len(t.get("depends_on", [])) for t in tasks}
    children = defaultdict(list)
    for t in tasks:
        for d in t.get("depends_on", []):
            children[d].append(t["id"])
    ready = sorted(i for i, n in indeg.items() if n == 0)
    order = []
    while ready:
        cur = ready.pop(0)
        order.append(cur)
        for c in sorted(children[cur]):
            indeg[c] -= 1
            if indeg[c] == 0:
                ready.append(c)
    if len(order) != len(tasks):
        _fail("dependency cycle among: " + ", ".join(sorted(i for i, n in indeg.items() if n > 0)))
    return order, children


def workday_dates(start, count, holidays):
    dates, day = [], start
    while len(dates) < count:
        if day.weekday() < 5 and day.isoformat() not in holidays:
            dates.append(day)
        day += dt.timedelta(days=1)
    return dates


def plan(spec):
    tasks = spec.get("tasks")
    if not isinstance(tasks, list) or not tasks:
        _fail("spec needs a non-empty 'tasks' list")
    seen = set()
    for t in tasks:
        if not t.get("id") or t["id"] in seen:
            _fail(f"every task needs a unique id (problem at {t.get('id')!r})")
        seen.add(t["id"])
        if not isinstance(t.get("duration_days", 0), (int, float)) or t.get("duration_days", 0) < 0:
            _fail(f"task '{t['id']}': duration_days must be a non-negative number")
    by_id = {t["id"]: t for t in tasks}
    order, children = topo_order(tasks)

    es, ef = {}, {}
    for i in order:
        t = by_id[i]
        es[i] = max((ef[d] for d in t.get("depends_on", [])), default=0.0)
        ef[i] = es[i] + float(t.get("duration_days", 0))
    finish = max(ef.values())
    lf, ls = {}, {}
    for i in reversed(order):
        lf[i] = min((ls[c] for c in children[i]), default=finish)
        ls[i] = lf[i] - float(by_id[i].get("duration_days", 0))
    critical = [i for i in order if ls[i] - es[i] < EPS]
    # trace one critical chain from the last-finishing task backwards
    chain, cur = [], max(critical, key=lambda i: ef[i])
    while cur:
        chain.append(cur)
        preds = [d for d in by_id[cur].get("depends_on", []) if d in critical and abs(ef[d] - es[cur]) < EPS]
        cur = preds[0] if preds else None
    chain.reverse()

    wd = lambda x: max(1, math.ceil(x - EPS))
    findings = []
    target = spec.get("target_wd")
    close_wd = wd(finish)
    if target is not None and close_wd > target:
        findings.append(("C2", "BLOCKER", f"close finishes WD{close_wd}, target WD{target}; critical path: {' -> '.join(chain)}"))
    for i in order:
        t = by_id[i]
        if not str(t.get("owner", "")).strip():
            findings.append(("C1", "BLOCKER", f"'{i}' has no owner"))
        if t.get("deadline_wd") is not None and wd(ef[i]) > t["deadline_wd"]:
            findings.append(("C3", "WARN", f"'{i}' finishes WD{wd(ef[i])}, deadline WD{t['deadline_wd']}"))
        if t.get("key_control"):
            rv = str(t.get("reviewer", "")).strip()
            if not rv:
                findings.append(("C5", "BLOCKER", f"key control '{i}' has no reviewer"))
            elif rv == str(t.get("owner", "")).strip():
                findings.append(("C5", "BLOCKER", f"key control '{i}' is reviewed by its own preparer ({rv})"))

    load = defaultdict(lambda: defaultdict(float))
    for i in order:
        owner = str(by_id[i].get("owner", "")).strip()
        if not owner:
            continue
        s, e = es[i], ef[i]
        day = math.floor(s)
        while day < e - EPS:
            overlap = min(e, day + 1) - max(s, day)
            load[owner][day + 1] += overlap
            day += 1
    for owner, days in sorted(load.items()):
        over = [f"WD{d} ({v:.1f}d)" for d, v in sorted(days.items()) if v > 1 + EPS]
        if over:
            findings.append(("C4", "WARN", f"{owner} is over-booked on {', '.join(over)}; the plan is not achievable as staffed"))

    crit_total = sum(float(by_id[i].get("duration_days", 0)) for i in chain) or 1
    share = defaultdict(float)
    for i in chain:
        share[str(by_id[i].get("owner", "")).strip() or "(none)"] += float(by_id[i].get("duration_days", 0))
    for owner, d in share.items():
        if owner != "(none)" and d / crit_total > 0.5:
            findings.append(("C6", "WARN", f"{owner} owns {d / crit_total:.0%} of the critical path"))

    dates = []
    if spec.get("close_start"):
        try:
            start = dt.date.fromisoformat(spec["close_start"])
        except ValueError:
            _fail("close_start must be YYYY-MM-DD")
        dates = workday_dates(start, max(close_wd, target or 0) + 1, set(spec.get("holidays", [])))

    schedule = []
    for i in sorted(order, key=lambda x: (es[x], x)):
        t = by_id[i]
        row = {"id": i, "name": t.get("name", i), "owner": t.get("owner", ""), "start_wd": math.floor(es[i] + EPS) + 1,
               "finish_wd": wd(ef[i]), "slack_days": round(ls[i] - es[i], 2), "critical": i in critical}
        if dates:
            row["finish_date"] = dates[row["finish_wd"] - 1].isoformat()
        schedule.append(row)

    order_sev = {"BLOCKER": 0, "WARN": 1}
    findings.sort(key=lambda f: (order_sev[f[1]], f[0]))
    sev = [f[1] for f in findings]
    verdict, code = ("BLOCKED", 4) if "BLOCKER" in sev else (("AT_RISK", 2) if sev else ("ON_TRACK", 0))
    return {"verdict": verdict, "period": spec.get("period"), "close_wd": close_wd, "target_wd": target,
            "close_date": dates[close_wd - 1].isoformat() if dates else None, "critical_path": chain,
            "findings": [{"id": i, "severity": s, "message": m} for i, s, m in findings], "schedule": schedule}, code


def render(r):
    head = f"Close plan {r['period'] or ''}: {r['verdict']} - finishes WD{r['close_wd']}"
    if r["target_wd"]:
        head += f" (target WD{r['target_wd']})"
    if r["close_date"]:
        head += f", {r['close_date']}"
    out = [head, f"  critical path: {' -> '.join(r['critical_path'])}"]
    out += [f"  [{f['severity']}] {f['id']}: {f['message']}" for f in r["findings"]]
    out.append(f"  {'task':<16} {'owner':<8} {'start':>5} {'finish':>6} {'slack':>6}")
    for s in r["schedule"]:
        out.append(f"  {s['id']:<16} {s['owner'] or '-':<8} {'WD' + str(s['start_wd']):>5} {'WD' + str(s['finish_wd']):>6} "
                   f"{s['slack_days']:>6}{'  *critical' if s['critical'] else ''}")
    return "\n".join(out)


def main():
    p = argparse.ArgumentParser(description="Order close tasks by dependencies, find the critical path, and check owners, reviewers, deadlines and load.")
    p.add_argument("--plan", help="close plan JSON (see module docstring)")
    p.add_argument("--sample", action="store_true", help="run on an embedded sample close plan")
    p.add_argument("--print-sample", action="store_true", help="print the sample plan JSON and exit")
    p.add_argument("--output", choices=["text", "json"], default="text")
    a = p.parse_args()
    if a.print_sample:
        print(json.dumps(SAMPLE, indent=2))
        return 0
    if a.sample:
        spec = SAMPLE
    elif a.plan:
        try:
            with open(a.plan, encoding="utf-8") as fh:
                spec = json.load(fh)
        except (OSError, json.JSONDecodeError) as exc:
            _fail(f"cannot read {a.plan}: {exc}")
    else:
        p.error("give --plan, or --sample")
    report, code = plan(spec)
    print(json.dumps(report, indent=2) if a.output == "json" else render(report))
    return code


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/flux_analyzer.py (inlined — save as flux_analyzer.py to run)

```python
#!/usr/bin/env python3
"""Flag every material account fluctuation and refuse explanations that explain nothing.

Flux review is where a close either catches the misposting or rubber-stamps it.
The failure is rarely missing a variance; it is accepting "timing" or "in line
with expectations" as the reason. Auditing standards on analytical procedures
(PCAOB AS 2305) say the threshold for investigating a difference is driven by
materiality, and that management's explanation should ordinarily be
corroborated with other evidence. This script applies that to the close.

An account is MATERIAL when its change versus the comparison column passes the
threshold rule (both --pct and --abs by default; --rule or makes either one
enough), when it flips sign, or when it is new or gone and above --abs.
Thresholds are your policy; no standard prescribes a percentage or amount.

Every material line needs an explanation, and the explanation is linted:
  MISSING      empty
  BOILERPLATE  a stock phrase ("timing", "n/a", "in line with expectations",
               "business as usual", "various", "normal fluctuation") with no number
  NO_DRIVER    no quantified driver (no figure at all) - says that it moved, not why
  NO_EVIDENCE  explanation present but no evidence reference (a sign-off alone is
               not evidence of review) - warning only

With --reviewer, a material line whose owner is the reviewer is SELF_REVIEW and
blocks: nobody reviews their own explanation. Name a second reviewer for those lines.

CSV columns (header row required): account, name, current, prior, and optionally
budget, explanation, evidence, owner. --compare budget uses the budget column.

Deterministic, stdlib only, no network.

Exit codes:
    0  COMPLETE - every material line has a quantified, evidenced explanation
    2  NEEDS_EVIDENCE - explanations are adequate but some lack evidence references
    3  invalid input
    4  INCOMPLETE - material lines with missing, boilerplate or unquantified explanations,
                    or lines the reviewer owns
"""

import argparse
import csv
import io
import json
import re
import sys

BOILERPLATE = re.compile(r"^\s*(timing( difference)?|n/?a|none|tbd|see (above|below|prior)|in line with (expectations|budget|plan)"
                         r"|business as usual|bau|various|misc(ellaneous)?|normal (fluctuation|activity|course)|immaterial"
                         r"|as expected|no (issue|concern)s?|ok|fine|reviewed)\W*$", re.I)
HAS_NUMBER = re.compile(r"\d")

SAMPLE_CSV = """account,name,current,prior,explanation,evidence,owner
4000,Subscription revenue,1250000,1120000,"Net new ARR 140k from 6 enterprise deals closed Sep; churn -10k (2 SMB logos)",CRM export oct-arr.xlsx,Sam
5100,Hosting costs,182000,141000,timing,,Priya
6200,Contractors,64000,61000,,,Dana
6300,Travel,18500,9200,"Two offsites (Berlin 6.1k, Lisbon 3.4k) budgeted in Q4",TE report 10/2026,Dana
2100,Accrued liabilities,-96000,-150000,"Released 60k legal accrual after settlement signed 14 Oct; new 6k audit fee accrual",Settlement agreement,Lee
1500,Prepaid expenses,-4000,22000,Reclass error suspected,,Lee
6900,Bank charges,2400,1100,"Higher charges",,Sam
"""


def _fail(message):
    print(f"error: {message}", file=sys.stderr)
    raise SystemExit(3)


def num(raw, where):
    s = str(raw).strip().replace(",", "")
    neg = s.startswith("(") and s.endswith(")")
    s = s.strip("()") or "0"
    try:
        v = float(s)
    except ValueError:
        _fail(f"{where}: not a number ({raw!r})")
    return -v if neg else v


def lint_explanation(text, evidence):
    t = (text or "").strip()
    if not t:
        return "MISSING"
    if BOILERPLATE.match(t):
        return "BOILERPLATE"
    if not HAS_NUMBER.search(t):
        return "NO_DRIVER"
    if not (evidence or "").strip():
        return "NO_EVIDENCE"
    return "OK"


def analyse(text, pct, abs_thr, rule, compare, reviewer=None):
    reader = csv.DictReader(io.StringIO(text))
    cols = {c.strip().lower() for c in (reader.fieldnames or [])}
    need = {"account", "current", compare}
    if not need <= cols:
        _fail(f"CSV needs columns {sorted(need)}; has {sorted(cols)}")
    lines = []
    for n, raw in enumerate(reader, 2):
        r = {k.strip().lower(): (v or "").strip() for k, v in raw.items() if k}
        cur, base = num(r["current"], f"line {n} current"), num(r[compare], f"line {n} {compare}")
        delta = cur - base
        rel = abs(delta) / abs(base) if base else None
        reasons = []
        over_abs = abs(delta) >= abs_thr
        over_pct = rel is None or rel * 100 >= pct
        if (over_abs and over_pct) if rule == "and" else (over_abs or over_pct and abs(delta) > 0):
            reasons.append(f"{delta:+,.0f} ({'new' if rel is None else format(delta / abs(base), '+.0%')})")
        if base and cur and (base > 0) != (cur > 0):
            reasons.append("sign flip")
        if (base == 0) != (cur == 0) and abs(delta) >= abs_thr and "sign flip" not in reasons and not reasons:
            reasons.append("new or closed balance")
        material = bool(reasons)
        status = lint_explanation(r.get("explanation"), r.get("evidence")) if material else "NOT_MATERIAL"
        lines.append({"account": r["account"], "name": r.get("name", ""), "current": cur, compare: base,
                      "delta": round(delta, 2), "pct": None if rel is None else round(delta / abs(base) * 100, 1),
                      "material": material, "why_material": reasons, "explanation_status": status,
                      "owner": r.get("owner", ""), "explanation": r.get("explanation", "")})
    if not lines:
        _fail("no account rows")
    material = [l for l in lines if l["material"]]
    failing = [l for l in material if l["explanation_status"] in ("MISSING", "BOILERPLATE", "NO_DRIVER")]
    unevidenced = [l for l in material if l["explanation_status"] == "NO_EVIDENCE"]
    self_review = [l["account"] for l in material
                   if reviewer and l["owner"].strip().lower() == reviewer.strip().lower()]
    verdict, code = ("INCOMPLETE", 4) if failing or self_review else (("NEEDS_EVIDENCE", 2) if unevidenced else ("COMPLETE", 0))
    return {"verdict": verdict, "compare": compare, "threshold": {"pct": pct, "abs": abs_thr, "rule": rule},
            "accounts": len(lines), "material": len(material), "failing": len(failing), "unevidenced": len(unevidenced),
            "reviewer": reviewer, "self_review": self_review,
            "material_lines": sorted(material, key=lambda l: -abs(l["delta"])),
            "not_material": [l["account"] for l in lines if not l["material"]]}, code


def render(r):
    t = r["threshold"]
    out = [f"Flux review vs {r['compare']}: {r['verdict']}",
           f"  threshold: >= {t['pct']}% {t['rule'].upper()} >= {t['abs']:,.0f} (your policy); "
           f"{r['material']} of {r['accounts']} accounts material, {r['failing']} failing, {r['unevidenced']} without evidence"]
    for l in r["material_lines"]:
        mark = "ok " if l["explanation_status"] == "OK" else "!! "
        out.append(f"  {mark}{l['account']:<6} {l['name'][:24]:<24} {', '.join(l['why_material']):<22} "
                   f"{l['explanation_status']:<12} owner {l['owner'] or '-'}")
    if r["self_review"]:
        out.append(f"  !! {r['reviewer']} owns {', '.join(r['self_review'])} and cannot review them; name a second reviewer.")
    if r["failing"]:
        out.append("  Every '!!' line needs a quantified driver (what moved, by how much, why) before the close is signed.")
    return "\n".join(out)


def main():
    p = argparse.ArgumentParser(description="Flux analysis: flag material account changes and lint their explanations.")
    p.add_argument("--input", help="trial balance comparison CSV (account, name, current, prior[, budget, explanation, evidence, owner])")
    p.add_argument("--pct", type=float, default=10.0, help="percentage threshold (default 10; policy, not a standard)")
    p.add_argument("--abs", dest="abs_thr", type=float, default=10000.0, help="absolute threshold (default 10000; policy, not a standard)")
    p.add_argument("--rule", choices=["and", "or"], default="and", help="material when both thresholds pass (and) or either (or)")
    p.add_argument("--compare", choices=["prior", "budget"], default="prior", help="comparison column (default prior)")
    p.add_argument("--reviewer", help="name of the flux reviewer; material lines they own block as self-review")
    p.add_argument("--sample", action="store_true", help="run on an embedded sample")
    p.add_argument("--output", choices=["text", "json"], default="text")
    a = p.parse_args()
    if a.sample:
        text = SAMPLE_CSV
    elif a.input:
        try:
            text = open(a.input, encoding="utf-8-sig").read()
        except OSError as exc:
            _fail(f"cannot read {a.input}: {exc.strerror}")
    else:
        p.error("give --input, or --sample")
    report, code = analyse(text, a.pct, a.abs_thr, a.rule, a.compare, a.reviewer)
    print(json.dumps(report, indent=2) if a.output == "json" else render(report))
    return code


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/reconciliation_matcher.py (inlined — save as reconciliation_matcher.py to run)

```python
#!/usr/bin/env python3
"""Reconcile a bank statement (or any sub-ledger) to the general ledger, and prove it.

A reconciliation is not "the balances agree". It is a proof: the difference
between the two balances is fully explained by named, dated, aged items, and
someone other than the preparer has reviewed it. This script does the matching,
builds the proof, ages what is left, and refuses to call a reconciliation done
when the proof does not close or the review is missing.

Matching, in order:
  1. same reference and same amount
  2. same amount, dates within --date-window days (closest date wins)
  3. same date window, same sign, amounts that are a digit transposition of
     each other (7,980 vs 7,890): one correcting entry for the difference
Whatever is left is a reconciling item:
  in GL, not in source   timing items (deposits in transit, outstanding payments)
  in source, not in GL   items the books are missing (fees, interest, returned
                         payments): each needs a journal entry

Opening-balance rows ("Opening balance", "Balance forward", "Brought forward",
"Beginning balance") are balances, not transactions, so they are never matched
or booked. When the two sides open at different amounts, that difference was
carried in from the prior period: it is reported as such and blocks sign-off
until it is traced in last period's reconciliation. It is never an entry to
book in this period.

Proof (amounts signed from the company's side: receipts +, payments -):
  adjusted source = source balance + GL-only items
  adjusted GL     = GL balance + source-only items + transposition corrections
  unexplained     = adjusted source - adjusted GL - opening difference
                    (must be 0 within --tolerance)

Aging buckets: 0-30, 31-60, 61-90, >90 days before --as-of. The escalation and
stale thresholds are POLICY choices with defaults of 60 and 90 days; set them
to your own reconciliation policy. No standard prescribes them.

CSV columns (header row required): date (YYYY-MM-DD), amount, ref, description
(or memo).
Amounts may use thousands separators or (parentheses) for negatives.

Deterministic, stdlib only, no network.

Exit codes:
    0  RECONCILED with no open items needing action
    2  RECONCILED_WITH_ITEMS (entries to book, items to escalate, or review pending)
    3  invalid input
    4  UNRECONCILED (unexplained difference), or BLOCKED (stale items, an opening
       difference carried in from the prior period, or preparer = reviewer)
"""

import argparse
import csv
import datetime as dt
import io
import json
import re
import sys

OPENING = re.compile(r"\b(opening|beginning|starting)\s+balance\b|\bbalance\s+(forward|b/?f)\b|\bbrought\s+forward\b", re.I)

SAMPLE_GL = """date,amount,ref,description
2026-10-03,12500.00,INV-1001,Customer receipt Acme
2026-10-07,-4200.00,CHK-5521,Office lease
2026-10-15,-860.40,CHK-5522,Utilities
2026-10-28,-1500.00,CHK-5530,Contractor payment
2026-10-31,7300.00,DEP-1031,Deposit Beta Corp
2026-07-14,-240.00,CHK-5390,Vendor refund never cashed
"""
SAMPLE_BANK = """date,amount,ref,description
2026-10-04,12500.00,INV-1001,ACME CORP WIRE
2026-10-09,-4200.00,5521,CHECK 5521
2026-10-17,-860.40,5522,CHECK 5522
2026-10-31,-35.00,,MONTHLY SERVICE FEE
2026-10-31,4.12,,INTEREST PAID
"""
SAMPLE_ARGS = {"gl_balance": 52708.60, "source_balance": 47144.72, "as_of": "2026-10-31",
               "preparer": "Sam", "reviewer": ""}


def _fail(message):
    print(f"error: {message}", file=sys.stderr)
    raise SystemExit(3)


def parse_amount(raw):
    s = str(raw).strip().replace(",", "").replace("$", "").replace("€", "")
    neg = s.startswith("(") and s.endswith(")")
    s = s.strip("()")
    try:
        v = round(float(s), 2)
    except ValueError:
        _fail(f"not an amount: {raw!r}")
    return -v if neg else v


def read_rows(text, label):
    reader = csv.DictReader(io.StringIO(text))
    need = {"date", "amount"}
    if not reader.fieldnames or not need <= {f.strip().lower() for f in reader.fieldnames}:
        _fail(f"{label}: CSV needs at least date and amount columns")
    rows = []
    for n, r in enumerate(reader, 2):
        r = {k.strip().lower(): (v or "").strip() for k, v in r.items() if k}
        try:
            d = dt.date.fromisoformat(r["date"])
        except ValueError:
            _fail(f"{label} line {n}: date must be YYYY-MM-DD (got {r['date']!r})")
        desc = r.get("description") or r.get("memo", "")
        rows.append({"date": d, "amount": parse_amount(r["amount"]), "ref": r.get("ref", ""),
                     "description": desc, "line": n, "opening": bool(OPENING.search(desc))})
    return rows


def split_opening(rows):
    """Separate opening-balance rows (balances, not transactions) from transactions."""
    return [r for r in rows if r["opening"]], [r for r in rows if not r["opening"]]


def is_transposition(a, b):
    """True when two amounts are the same digits in a different order (7,980 vs 7,890)."""
    da, db = f"{abs(a):.2f}".replace(".", ""), f"{abs(b):.2f}".replace(".", "")
    return a != b and (a > 0) == (b > 0) and sorted(da) == sorted(db) and round(abs(a - b) * 100) % 9 == 0


def norm_ref(ref):
    return "".join(ch for ch in ref.upper() if ch.isdigit()) or ref.upper()


def match(gl, src, window):
    gl_open, src_open, pairs = list(gl), list(src), []
    for g in list(gl_open):
        if not g["ref"]:
            continue
        hit = next((s for s in src_open if s["ref"] and norm_ref(s["ref"]) == norm_ref(g["ref"]) and s["amount"] == g["amount"]), None)
        if hit:
            pairs.append((g, hit, "ref+amount"))
            gl_open.remove(g)
            src_open.remove(hit)
    for g in sorted(list(gl_open), key=lambda r: r["date"]):
        cands = [s for s in src_open if s["amount"] == g["amount"] and abs((s["date"] - g["date"]).days) <= window]
        if cands:
            hit = min(cands, key=lambda s: abs((s["date"] - g["date"]).days))
            pairs.append((g, hit, "amount+date"))
            gl_open.remove(g)
            src_open.remove(hit)
    transposed = []
    for g in sorted(list(gl_open), key=lambda r: r["date"]):
        cands = [s for s in src_open if is_transposition(g["amount"], s["amount"])
                 and abs((s["date"] - g["date"]).days) <= window]
        if cands:
            hit = min(cands, key=lambda s: abs((s["date"] - g["date"]).days))
            transposed.append((g, hit))
            gl_open.remove(g)
            src_open.remove(hit)
    return pairs, gl_open, src_open, transposed


def bucket(days):
    return "0-30" if days <= 30 else "31-60" if days <= 60 else "61-90" if days <= 90 else ">90"


def reconcile(gl, src, gl_balance, src_balance, as_of, window, tolerance, escalate, stale, preparer, reviewer, label):
    gl_opening, gl = split_opening(gl)
    src_opening, src = split_opening(src)
    pairs, gl_only, src_only, transposed = match(gl, src, window)
    items = []
    for side, rows in (("in GL, not in " + label, gl_only), ("in " + label + ", not in GL", src_only)):
        for r in rows:
            age = (as_of - r["date"]).days
            action = "timing - confirm it clears next period" if side.startswith("in GL") else "book a journal entry"
            items.append({"side": side, "date": r["date"].isoformat(), "amount": r["amount"], "ref": r["ref"],
                          "description": r["description"], "age_days": age, "bucket": bucket(age), "action": action})
    for g, sr in transposed:
        age = (as_of - g["date"]).days
        diff = round(sr["amount"] - g["amount"], 2)
        items.append({"side": "transposition", "date": g["date"].isoformat(), "amount": diff,
                      "ref": g["ref"] or sr["ref"], "description": g["description"] or sr["description"],
                      "age_days": age, "bucket": bucket(age),
                      "action": f"correct the GL posting: {label} shows {sr['amount']:,.2f}, GL has {g['amount']:,.2f}"})
    findings = []
    proof = None

    # Opening balances: explicit rows win; a side without one is implied from
    # its ending balance only when the other side states its opening explicitly.
    opening_diff = 0.0
    if gl_opening or src_opening:
        gl_open_bal = (sum(r["amount"] for r in gl_opening) if gl_opening
                       else (gl_balance - sum(r["amount"] for r in gl) if gl_balance is not None else None))
        src_open_bal = (sum(r["amount"] for r in src_opening) if src_opening
                        else (src_balance - sum(r["amount"] for r in src) if src_balance is not None else None))
        if gl_open_bal is not None and src_open_bal is not None:
            opening_diff = round(src_open_bal - gl_open_bal, 2)
            if abs(opening_diff) > tolerance:
                findings.append(("R5", "BLOCKER",
                                 f"opening balances differ by {opening_diff:,.2f} ({label} {src_open_bal:,.2f}, GL {gl_open_bal:,.2f}): "
                                 "carried in from the prior period, not an error in this one; trace it in last period's "
                                 "reconciliation before sign-off and do not book it as a current-period entry"))

    if gl_balance is not None and src_balance is not None:
        adj_src = round(src_balance + sum(r["amount"] for r in gl_only), 2)
        adj_gl = round(gl_balance + sum(r["amount"] for r in src_only)
                       + sum(it["amount"] for it in items if it["side"] == "transposition"), 2)
        unexplained = round(adj_src - adj_gl - opening_diff, 2)
        proof = {"source_balance": src_balance, "gl_balance": gl_balance, "adjusted_source": adj_src,
                 "adjusted_gl": adj_gl, "opening_difference": opening_diff, "unexplained_difference": unexplained}
        if abs(unexplained) > tolerance:
            hint = ""
            cents = round(abs(unexplained) * 100)
            gl_open = gl_balance - sum(r["amount"] for r in gl)
            src_open = src_balance - sum(r["amount"] for r in src)
            if not (gl_opening or src_opening) and abs(round(src_open - gl_open, 2) - unexplained) <= tolerance:
                hint = (f" (opening balances already differ: {label} implies {src_open:,.2f}, GL {gl_open:,.2f};"
                        " start from last period's reconciliation)")
            elif cents % 9 == 0:
                hint = " (divisible by 9: check for a transposed figure)"
            elif any(abs(abs(unexplained) - abs(it["amount"]) * k) <= tolerance for it in items for k in (1, 2)):
                hint = " (equals an open item or twice one: check for a missing or doubled posting)"
            findings.append(("R1", "BLOCKER", f"unexplained difference of {unexplained:,.2f}{hint}; the reconciliation does not prove"))
    else:
        findings.append(("R1", "WARN", "balances not supplied; matching only, no proof"))
    for it in items:
        if it["age_days"] > stale:
            findings.append(("R2", "BLOCKER", f"{it['ref'] or it['description']} ({it['amount']:,.2f}) is {it['age_days']} days old; write it off, correct it, or document why it stays"))
        elif it["age_days"] > escalate:
            findings.append(("R2", "WARN", f"{it['ref'] or it['description']} ({it['amount']:,.2f}) is {it['age_days']} days old; escalate to the controller"))
    entries = [it for it in items if it["action"] == "book a journal entry"]
    if entries:
        findings.append(("R3", "WARN", f"{len(entries)} {label} item(s) missing from the GL need journal entries ({sum(e['amount'] for e in entries):,.2f})"))
    for it in items:
        if it["side"] == "transposition":
            findings.append(("R3", "WARN", f"probable transposition on {it['date']} ({it['description'] or it['ref'] or 'item'}): "
                                           f"{it['action']}; correcting entry {it['amount']:,.2f}"))
    if not preparer:
        findings.append(("R4", "WARN", "no preparer recorded"))
    if not reviewer:
        findings.append(("R4", "WARN", "not yet reviewed; a reconciliation without an independent reviewer is not complete"))
    elif preparer and reviewer.strip().lower() == preparer.strip().lower():
        findings.append(("R4", "BLOCKER", f"preparer and reviewer are the same person ({reviewer}); segregation of duties fails"))

    sev = [f[1] for f in findings]
    if "BLOCKER" in sev:
        verdict, code = "UNRECONCILED" if any(f[0] == "R1" and f[1] == "BLOCKER" for f in findings) else "BLOCKED", 4
    elif sev:
        verdict, code = "RECONCILED_WITH_ITEMS", 2
    else:
        verdict, code = "RECONCILED", 0
    aging = {b: round(sum(i["amount"] for i in items if i["bucket"] == b), 2) for b in ("0-30", "31-60", "61-90", ">90")}
    return {"verdict": verdict, "as_of": as_of.isoformat(), "matched": len(pairs),
            "match_methods": {m: sum(p[2] == m for p in pairs) for m in ("ref+amount", "amount+date")},
            "proof": proof, "aging": aging, "reconciling_items": items,
            "preparer": preparer or None, "reviewer": reviewer or None,
            "findings": [{"id": i, "severity": s, "message": m} for i, s, m in sorted(findings, key=lambda f: (f[1] != "BLOCKER", f[0]))]}, code


def render(r):
    out = [f"Reconciliation as of {r['as_of']}: {r['verdict']}",
           f"  matched {r['matched']} ({r['match_methods']['ref+amount']} by reference, {r['match_methods']['amount+date']} by amount and date)"]
    if r["proof"]:
        p = r["proof"]
        opening = f"; opening difference {p['opening_difference']:,.2f}" if p.get("opening_difference") else ""
        out.append(f"  adjusted source {p['adjusted_source']:,.2f} vs adjusted GL {p['adjusted_gl']:,.2f}{opening}; unexplained {p['unexplained_difference']:,.2f}")
    out.append("  aging: " + ", ".join(f"{b} {v:,.2f}" for b, v in r["aging"].items()))
    for it in r["reconciling_items"]:
        out.append(f"    {it['date']} {it['amount']:>12,.2f}  {it['ref'] or '-':<9} {it['description'][:28]:<28} {it['side']}; {it['action']} ({it['age_days']}d)")
    out += [f"  [{f['severity']}] {f['id']}: {f['message']}" for f in r["findings"]]
    out.append(f"  preparer: {r['preparer'] or '-'}   reviewer: {r['reviewer'] or '-'}")
    return "\n".join(out)


def main():
    p = argparse.ArgumentParser(description="Match a bank statement or sub-ledger to the GL, prove the reconciliation, age open items, check review.")
    p.add_argument("--gl", help="GL detail CSV (date, amount, ref, description)")
    p.add_argument("--source", help="bank statement or sub-ledger CSV, same columns")
    p.add_argument("--source-label", default="bank", help="name for the source side (default bank)")
    p.add_argument("--gl-balance", type=float, help="GL ending balance")
    p.add_argument("--source-balance", type=float, help="statement or sub-ledger ending balance")
    p.add_argument("--as-of", help="period-end date YYYY-MM-DD (default today)")
    p.add_argument("--date-window", type=int, default=5, help="days allowed between matched dates (default 5)")
    p.add_argument("--tolerance", type=float, default=0.005, help="unexplained difference tolerated (default 0.005)")
    p.add_argument("--escalate-days", type=int, default=60, help="policy: age that triggers escalation (default 60)")
    p.add_argument("--stale-days", type=int, default=90, help="policy: age that blocks sign-off (default 90)")
    p.add_argument("--preparer", default="", help="who prepared the reconciliation")
    p.add_argument("--reviewer", default="", help="who reviewed it (must differ from preparer)")
    p.add_argument("--sample", action="store_true", help="run on an embedded sample bank reconciliation")
    p.add_argument("--output", choices=["text", "json"], default="text")
    a = p.parse_args()

    if a.sample:
        gl, src = read_rows(SAMPLE_GL, "gl"), read_rows(SAMPLE_BANK, "bank")
        s = SAMPLE_ARGS
        gl_bal, src_bal, as_of, prep, rev = s["gl_balance"], s["source_balance"], dt.date.fromisoformat(s["as_of"]), s["preparer"], s["reviewer"]
    elif a.gl and a.source:
        try:
            gl = read_rows(open(a.gl, encoding="utf-8-sig").read(), a.gl)
            src = read_rows(open(a.source, encoding="utf-8-sig").read(), a.source)
        except OSError as exc:
            _fail(f"cannot read input: {exc.strerror}")
        gl_bal, src_bal, prep, rev = a.gl_balance, a.source_balance, a.preparer, a.reviewer
        try:
            as_of = dt.date.fromisoformat(a.as_of) if a.as_of else dt.date.today()
        except ValueError:
            p.error("--as-of must be YYYY-MM-DD")
    else:
        p.error("give --gl and --source, or --sample")
    report, code = reconcile(gl, src, gl_bal, src_bal, as_of, a.date_window, a.tolerance, a.escalate_days,
                             a.stale_days, prep, rev, a.source_label)
    print(json.dumps(report, indent=2) if a.output == "json" else render(report))
    return code


if __name__ == "__main__":
    sys.exit(main())
```
