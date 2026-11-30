---
name: support-ops
description: "Use for any customer support operations question - SLA attainment and breaches (first response, resolution, business hours, weekends, tickets about to breach), how many agents to schedule per hour for a phone, chat or email queue and where the roster is short (Erlang C, service level, handle time, shrinkage, occupancy, backlog), or which ticket topics to deflect with help-center articles, automate with macros or fix as product bugs. Works from a helpdesk ticket export with stdlib scripts."
argument-hint: "<tickets.csv> [--policy sla.json] | --intervals volumes.csv --aht SECONDS"
license: MIT
metadata:
  version: 1.0.0
  build_pattern: "Three deterministic stdlib scripts over a helpdesk ticket export (business-hours SLA attainment and breach risk, Erlang C and workload staffing with shrinkage and occupancy caps, Pareto deflection finder with root-cause routing); methods cited to Erlang 1917, Gans-Koole-Mandelbaum 2003, Little 1961, the KCS v6 Practices Guide and ITIL 4"
  distinct_from: "customer-success-manager (account health, churn, expansion); chief-customer-officer-advisor (retention strategy and CS org); capacity-planner (headcount and hiring order from daily demand at target utilization; this skill schedules per interval against a roster); incident-commander (production incidents, not the support queue)"
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined further down as a section with the same name — read that section when the text says to read the file. Nothing was removed; only the file references were rewritten to point at the sections. To run a command that names an inlined file, save that section to the same relative path first.

Inlined files:
- `references/deflection_and_kcs.md`
- `references/sla_design_and_measurement.md`
- `references/staffing_and_erlang_c.md`
- `assets/intervals.example.csv`
- `assets/sla_policy.example.json`
- `assets/tickets.example.csv`
- `scripts/deflection_finder.py`
- `scripts/sla_check.py`
- `scripts/staffing_plan.py`

Save the scripts together in one folder before running them.

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.

- None. Every file in the upstream skill directory other than SKILL.md is inlined above.


# Support Ops

> **Portability:** 3 stdlib Python scripts over CSV/JSON you export from any helpdesk. No helpdesk API, no credentials.

Support teams usually argue from anecdotes: "we're swamped", "the SLA is
fine", "we need an FAQ". The ticket export settles each one. This skill
measures SLA attainment on the clock the contract actually uses, sizes the
team with queueing math instead of tickets-per-agent rules of thumb, and
separates topics an article can deflect from topics only a product fix will.

## Workflow

```bash
# 1 - Are we keeping the promise? What breaches next?
python3 the `scripts/sla_check.py` section below --tickets tickets.csv --policy sla_policy.json
# 2 - How many people, when?
python3 the `scripts/staffing_plan.py` section below --mode live --intervals volumes.csv --aht 420 --concurrency 2
python3 the `scripts/staffing_plan.py` section below --mode async --arrivals 30 --aht 600 --backlog 120
# 3 - Which contact reasons should stop reaching agents?
python3 the `scripts/deflection_finder.py` section below --tickets tickets.csv
```

**Step 1** computes first-response and resolution attainment per priority on
business or calendar hours (holidays included), p50/p90, open tickets already
breached or due within `--risk-hours`, backlog age and reopen rate. Open
tickets past target count as misses.

**Step 2** uses Erlang C for phone and chat (service level, ASA, occupancy cap,
shrinkage, chat concurrency) and workload plus backlog drain for email. With a
`staffed` column it shows the gap per interval.

**Step 3** ranks the Pareto head of contact reasons and routes each one:
DEFLECT when one answer resolves most tickets and few reopen, AUTOMATE when
agents adapt a common answer, FIX_ROOT_CAUSE when tickets reopen or describe a
defect, REVIEW otherwise.

## Hard rules

- **Ask which clock the SLA runs on** (business or calendar, timezone, holidays) before reporting attainment. Never assume.
- **Open breaches count.** Never report attainment on closed tickets only.
- **Run the `scripts/sla_check.py` section below, don't count hours by hand.** Business-hours arithmetic across evenings and weekends is where manual counts go wrong. Name each breached and at-risk ticket with the time left, and say when a clock started later than the ticket (after hours, weekend).
- **Staff to the interval, not the day.** A daily average hides the 11:00 peak.
- **Headcount and hiring order belong to capacity-planner** (business-operations). This skill schedules the agents you have, interval by interval.
- **Never write an article for a defect.** FIX_ROOT_CAUSE goes to engineering with ticket count and hours.
- **Deflection savings are an upper bound** until contact rate for the topic is measured after launch.
- **State every default** (attainment target, service level, shrinkage, occupancy cap, concurrency, Pareto cut).

## Report

Answer in the reply, not only in a file, and never edit the user's input files.
Show the working a reviewer would check: the load in Erlangs (arrivals x AHT /
3600), the agent count one below the answer and the service level it misses
with, scheduled = on line / (1 - shrinkage), and for each breached or at-risk
ticket the time used, the time left and when its clock started (a ticket that
arrives after hours or on a weekend starts at the next opening).

## Scripts

| Script | Role | Exit codes |
|---|---|---|
| the `scripts/sla_check.py` section below | Attainment, p50/p90, breached and at-risk open tickets, backlog age, reopens | 0 ok · 2 at risk / below target · 3 bad input · 4 open breaches |
| the `scripts/staffing_plan.py` section below | Agents on line and scheduled per interval, roster gap | 0 ok · 2 roster short · 3 bad input |
| the `scripts/deflection_finder.py` section below | Pareto of contact reasons with DEFLECT / AUTOMATE / FIX_ROOT_CAUSE / REVIEW | 0 none · 2 candidates · 3 bad input |

All support `--help`, `--sample` and `--output json` (`--format` is an alias).

## References and assets

- the `references/sla_design_and_measurement.md` section below: metrics, clocks, setting targets (5 sources)
- the `references/staffing_and_erlang_c.md` section below: the model, its gaps, defaults (5 sources)
- the `references/deflection_and_kcs.md` section below: deflect vs automate vs fix, KCS, honest savings claims (5 sources)
- the `assets/sla_policy.example.json` section below, the `assets/tickets.example.csv` section below, the `assets/intervals.example.csv` section below

## references/deflection_and_kcs.md (inlined)

# Deflection, automation and root-cause fixes

Confidence: 🟢 primary source, 🟡 established secondary source, 🔴 common practice.

## Three different fixes for three different problems

| Signal in the tickets | What it means | Action |
|---|---|---|
| One answer resolves most tickets, few reopen | the customer could have found it | **DEFLECT**: publish where customers look (help center, in-product, the form itself) |
| A common answer exists but agents adapt it | agents need speed, customers still need a person | **AUTOMATE**: macro, structured form, workflow |
| Many reopen, or the subject names an error | the product is the problem | **FIX_ROOT_CAUSE**: a bug report with the ticket count and hours attached |
| Answers vary | unknown | **REVIEW**: read 20 tickets before deciding |

Writing an article for a defect teaches customers to work around it and hides the cost from the team that could remove it. 🔴

## KCS: capture in the workflow, improve from use

🟢 Knowledge-Centered Service (KCS) has agents capture and reuse knowledge while solving tickets (the Solve Loop), and analyses the collected knowledge and its reuse to improve content and to feed product fixes upstream (the Evolve Loop). [1] The macro column in a ticket export is a cheap proxy for reuse: the share of tickets closed with the same answer is what `deflection_finder.py` calls concentration.

## Claims to make carefully

- Deflection hours are an **upper bound**: they assume every customer who would have written finds and trusts the article. Measure after launch: contact rate for the topic per active customer, before and after. 🔴
- A help-center view is not a deflected ticket. Count only the drop in contacts for that topic. 🔴
- Customers prefer to solve simple problems themselves, and repeat contacts drive disloyalty more than slow first answers. 🟡 [2][3]
- Pareto: in most queues a handful of reasons carry most volume; rank only the head, and only reasons with enough tickets to trust the rates. 🔴 [4]

## Sources

1. Consortium for Service Innovation, *KCS v6 Practices Guide*, library.serviceinnovation.org
2. M. Dixon, K. Freeman, N. Toman, "Stop Trying to Delight Your Customers", Harvard Business Review, July-August 2010
3. M. Dixon, N. Toman, R. DeLisi, *The Effortless Experience*, Portfolio/Penguin, 2013
4. J. M. Juran, *Quality Control Handbook*, McGraw-Hill (Pareto principle as "vital few, trivial many")
5. AXELOS, *ITIL 4 Practice Guide: Problem Management*, 2020

## references/sla_design_and_measurement.md (inlined)

# SLA design and measurement

Confidence: 🟢 primary source, 🟡 established secondary source, 🔴 common practice, stated as such.

## What to measure

| Metric | Definition used by `sla_check.py` | Why it matters |
|---|---|---|
| First-response attainment | share of tickets whose first human response came within target, on the ticket's clock | the promise most contracts name |
| Resolution attainment | share resolved within target; with `--reopen-breaches`, a reopened ticket counts as missed | "closed" is not "solved" |
| p50 / p90 | median and 90th percentile elapsed hours | averages hide the tail customers remember |
| Open breached / at risk | open tickets past target, or within `--risk-hours` of it | the only numbers you can still change today |
| Backlog age | open tickets by age bucket | a growing >7d bucket means the queue is not keeping up |
| Reopen rate | reopened / tickets | first-contact resolution in reverse |

Open tickets past target count as misses in attainment. Excluding them is the most common way an SLA report looks better than the queue.

## Business hours vs calendar hours

An 8-hour target means 8 working hours (one day) on a business clock and 8 elapsed hours on a calendar clock. Mixing them is the usual cause of disputes: a ticket created Friday 16:30 with a 4-hour business target is due Monday 12:30, not Friday 20:30. Put the clock, the working days, the hours, the timezone and the holiday calendar in the policy, per priority, and in the customer contract. 🟢 ITIL 4's Service Level Management practice treats the agreed service hours as part of the SLA itself. [1]

Urgent tiers usually run on the calendar clock when someone is on call; give them a calendar clock only if someone actually is. 🔴

## Setting targets

- Start from what the queue already does (p90 over the last quarter), not from a competitor's marketing page. 🔴
- Fewer tiers are easier to keep: three priorities with clear definitions beat five that agents apply inconsistently. 🔴
- Customers judge effort more than speed: reducing repeat contacts and transfers moves loyalty more than shaving response time. 🟡 [2][3]
- A queue's average wait is set by arrivals and capacity (Little's Law, L = λW) [4]; a target the staffing cannot meet is a promise to miss. Size the team with `staffing_plan.py` before committing.

## Sources

1. AXELOS, *ITIL 4 Practice Guide: Service Level Management*, 2020
2. M. Dixon, K. Freeman, N. Toman, "Stop Trying to Delight Your Customers", Harvard Business Review, July-August 2010
3. M. Dixon, N. Toman, R. DeLisi, *The Effortless Experience*, Portfolio/Penguin, 2013
4. J. D. C. Little, "A Proof for the Queuing Formula: L = λW", Operations Research 9(3):383-387, 1961
5. N. Gans, G. Koole, A. Mandelbaum, "Telephone Call Centers: Tutorial, Review, and Research Prospects", Manufacturing & Service Operations Management 5(2):79-141, 2003

## references/staffing_and_erlang_c.md (inlined)

# Staffing with Erlang C

Confidence: 🟢 primary source, 🟡 established secondary source, 🔴 common practice.

## The model

🟢 Erlang C (M/M/N) gives the probability an arrival has to wait when contacts arrive at random at rate λ, N agents each handle one at a time, and handle times average AHT. Offered load A = λ · AHT (in erlangs). [1][2]

```
P(wait)  = ErlangC(N, A)
SL(t)    = 1 - P(wait) · exp(-(N - A) · t / AHT)        share answered within t
ASA      = P(wait) · AHT / (N - A)                         average speed of answer
occupancy = A / N
```

The script computes ErlangC through the Erlang B recursion, which is numerically stable for large N. Check: A = 2, N = 3 gives P(wait) = 4/9.

## What the formula leaves out, and what the script does about it

| Gap | Effect | Script |
|---|---|---|
| Abandonment | real queues lose impatient callers, so Erlang C over-staffs a little; Erlang A models it [2] | ignored (errs toward enough staff) |
| Shrinkage | breaks, training, meetings, absence | `--shrinkage` grosses on-line agents up to scheduled agents |
| Burnout at high occupancy | Erlang C happily plans 95% occupancy at high volume | `--max-occupancy` caps it (default 85%, 🔴) |
| Chat concurrency | one agent, several chats | `--concurrency` divides AHT; an approximation, since each chat slows when stacked 🔴 |
| Email and forms | no one abandons after 60 s; the goal is a backlog that clears | `--mode async`: workload hours plus backlog drain |
| Peaks inside the hour | a 15-minute spike can miss SL in an hour that meets it on average | use 15- or 30-minute intervals in the CSV when you have them |

## Defaults to state

80% in 60 s (live) is a common convention, not a standard (🔴); 30% shrinkage is a planning starting point to replace with measured shrinkage. Square-root staffing (N ≈ A + β√A) explains why large teams reach the same service level at higher occupancy than small ones: pooling queues is the cheapest capacity there is. 🟢 [2][3]

## Sources

1. A. K. Erlang, "Solution of some problems in the theory of probabilities of significance in automatic telephone exchanges", Elektroteknikeren 13, 1917
2. N. Gans, G. Koole, A. Mandelbaum, "Telephone Call Centers: Tutorial, Review, and Research Prospects", Manufacturing & Service Operations Management 5(2):79-141, 2003
3. S. Halfin, W. Whitt, "Heavy-Traffic Limits for Queues with Many Exponential Servers", Operations Research 29(3):567-588, 1981
4. G. Koole, *Call Center Optimization*, MG Books, 2013
5. J. D. C. Little, "A Proof for the Queuing Formula: L = λW", Operations Research 9(3):383-387, 1961

## assets/intervals.example.csv (inlined)

```csv
interval,arrivals,staffed
08:00,40,6
09:00,95,11
10:00,130,14
11:00,140,14
12:00,110,10
13:00,120,12
14:00,105,12
15:00,80,9
16:00,50,7
```

## assets/sla_policy.example.json (inlined)

```json
{
  "timezone_offset": "+01:00",
  "business_hours": {"days": [0, 1, 2, 3, 4], "start": "09:00", "end": "17:00", "holidays": ["2026-12-24", "2026-12-25", "2026-12-26", "2027-01-01"]},
  "targets": {
    "urgent": {"first_response_h": 1, "resolution_h": 8, "clock": "calendar"},
    "high": {"first_response_h": 4, "resolution_h": 16, "clock": "business"},
    "normal": {"first_response_h": 8, "resolution_h": 40, "clock": "business"},
    "low": {"first_response_h": 16, "resolution_h": 80, "clock": "business"}
  }
}
```

## assets/tickets.example.csv (inlined)

```csv
id,priority,created_at,first_response_at,resolved_at,reopened,channel
T-101,urgent,2026-11-13T22:10:00+01:00,2026-11-13T22:40:00+01:00,2026-11-14T04:05:00+01:00,0,chat
T-102,urgent,2026-11-14T10:00:00+01:00,2026-11-14T11:25:00+01:00,2026-11-14T15:00:00+01:00,0,phone
T-103,high,2026-11-13T16:30:00+01:00,2026-11-16T09:45:00+01:00,2026-11-16T15:00:00+01:00,0,email
T-104,high,2026-11-14T09:05:00+01:00,2026-11-14T10:00:00+01:00,,0,email
T-105,normal,2026-11-10T14:00:00+01:00,2026-11-12T10:00:00+01:00,2026-11-14T12:00:00+01:00,1,email
T-106,normal,2026-11-12T09:30:00+01:00,2026-11-12T13:00:00+01:00,2026-11-13T11:00:00+01:00,0,email
T-107,normal,2026-11-16T15:00:00+01:00,,,0,email
T-108,normal,2026-11-09T11:00:00+01:00,2026-11-09T12:00:00+01:00,,0,email
T-109,high,2026-11-16T14:00:00+01:00,,,0,chat
```

## scripts/deflection_finder.py (inlined — save as deflection_finder.py to run)

```python
#!/usr/bin/env python3
"""Find which support contact reasons to deflect, automate or fix at the source.

Input: a tickets CSV with columns id and topic (the helpdesk's tag or
category) or subject, and optionally handle_time_min, macro (the canned reply
or resolution code used), reopened (0/1) and csat (1-5). Rows without a topic
are grouped by a normalised subject (numbers, ids and stop words removed).

Per contact reason it reports volume, share, workload hours, how concentrated
the answers are (share of the most-used macro) and the reopen rate, then
recommends one action:

  FIX_ROOT_CAUSE  reopen rate >= --max-reopen, or the topic names a defect
                  (bug, error, crash, outage, broken, not working): an
                  article will not stop a product problem
  DEFLECT         one macro answers >= --min-concentration of tickets and
                  reopen is low: the answer is known and stable, publish it
                  where customers look (help center, in-product)
  AUTOMATE        a macro answers >= half but < --min-concentration:
                  agents need a faster path (macro, form, workflow), not
                  customers
  REVIEW          answers vary: needs a person to read a sample

Only reasons inside the Pareto head (cumulative share up to --pareto, default
80%) and with at least --min-tickets are ranked. Deflection savings are an
upper bound: the share that self-service actually resolves has to be measured
after launch.

Exit codes: 0 no candidates, 2 candidates found, 3 bad input.
Deterministic, stdlib only, no network.
"""
import argparse
import csv
import io
import json
import re
import statistics
import sys
from collections import Counter, defaultdict

EXIT = {"NONE": 0, "CANDIDATES": 2, "BAD_INPUT": 3}
DEFECT = re.compile(r"\b(bug|error|crash|crashes|outage|broken|not working|fails?|failed|failing|500|down)\b", re.I)
STOP = set("a an the to my i we our is are was can cant can't not how do does for of on in with and or please help "
           "hi hello issue problem question re fw fwd".split())

SAMPLE_ROWS = [
    ("password reset", "Password reset link", "pw-reset-steps", 4, 0, 5, 140),
    ("invoice copy", "Need a copy of invoice INV-2231", "send-invoice-portal", 3, 0, 5, 95),
    ("export csv error", "CSV export fails with error 500", "export-known-issue", 11, 1, 2, 60),
    ("change plan", "How do I upgrade my plan", "plan-change-howto", 6, 0, 4, 55),
    ("sso setup", "SAML SSO configuration help", "", 25, 0, 4, 30),
    ("refund request", "Refund for duplicate charge", "refund-approve", 9, 0, 4, 28),
    ("api rate limit", "Getting 429 from the API", "rate-limit-docs", 8, 0, 4, 22),
    ("other", "Question about the roadmap", "", 12, 0, 4, 15),
]


def build_sample():
    out = io.StringIO()
    w = csv.writer(out)
    w.writerow(["id", "topic", "subject", "macro", "handle_time_min", "reopened", "csat"])
    n = 0
    for topic, subj, macro, aht, reopen_bias, csat, count in SAMPLE_ROWS:
        for i in range(count):
            n += 1
            m = macro if (macro and i % 10 < (9 if topic in ("password reset", "invoice copy") else 6)) else ("" if not macro else "custom-reply")
            reo = 1 if reopen_bias and i % 3 == 0 else 0
            w.writerow([f"T-{n}", topic, subj, m, aht + (i % 3), reo, csat])
    return out.getvalue()


def norm_subject(s):
    s = re.sub(r"[A-Z]{2,}-?\d+|\d+", " ", s or "")
    words = [w for w in re.findall(r"[a-z]+", s.lower()) if w not in STOP and len(w) > 2]
    return " ".join(words[:4]) or "(empty)"


def analyse(text, pareto, min_tickets, min_conc, max_reopen):
    rdr = csv.DictReader(io.StringIO(text))
    cols = set(rdr.fieldnames or [])
    if "id" not in cols or not ({"topic", "subject"} & cols):
        raise ValueError("tickets CSV needs id and topic (or subject)")
    groups = defaultdict(list)
    for r in rdr:
        key = (r.get("topic") or "").strip().lower() or "~" + norm_subject(r.get("subject"))
        groups[key].append(r)
    total = sum(len(v) for v in groups.values())
    if total == 0:
        raise ValueError("no tickets")
    rows = []
    cum = 0.0
    for key, items in sorted(groups.items(), key=lambda kv: -len(kv[1])):
        n = len(items)
        share = n / total
        ht = [float(x["handle_time_min"]) for x in items if (x.get("handle_time_min") or "").strip()]
        macros = Counter((x.get("macro") or "").strip() for x in items if (x.get("macro") or "").strip())
        top_macro, top_n = (macros.most_common(1)[0] if macros else ("", 0))
        conc = top_n / n
        reopen = sum((x.get("reopened") or "0").strip() in ("1", "true", "yes") for x in items) / n
        csat = [float(x["csat"]) for x in items if (x.get("csat") or "").strip()]
        label = key[1:] + " (by subject)" if key.startswith("~") else key
        in_head = cum < pareto
        cum += share
        if max_reopen <= reopen or DEFECT.search(label) or any(DEFECT.search(x.get("subject") or "") for x in items[:20]) and reopen > 0:
            action, why = "FIX_ROOT_CAUSE", f"reopen {reopen:.0%}" + (" and defect wording" if DEFECT.search(label) else "")
        elif conc >= min_conc:
            action, why = "DEFLECT", f"'{top_macro}' answers {conc:.0%}"
        elif conc >= 0.5:
            action, why = "AUTOMATE", f"'{top_macro}' answers {conc:.0%}, below {min_conc:.0%}"
        else:
            action, why = "REVIEW", "answers vary" if macros else "no macro data"
        rows.append({"reason": label, "tickets": n, "share": round(share, 3), "cumulative": round(cum, 3),
                     "workload_h": round(sum(ht) / 60, 1) if ht else None,
                     "median_handle_min": statistics.median(ht) if ht else None,
                     "top_macro": top_macro or None, "macro_concentration": round(conc, 3),
                     "reopen_rate": round(reopen, 3), "csat_avg": round(statistics.mean(csat), 2) if csat else None,
                     "action": action, "why": why, "ranked": in_head and n >= min_tickets})
    ranked = [r for r in rows if r["ranked"]]
    deflect_h = sum(r["workload_h"] or 0 for r in ranked if r["action"] == "DEFLECT")
    total_h = sum(r["workload_h"] or 0 for r in rows)
    return {"verdict": "CANDIDATES" if any(r["action"] != "REVIEW" for r in ranked) else "NONE",
            "tickets": total, "reasons": len(rows), "workload_h": round(total_h, 1),
            "deflect_upper_bound_h": round(deflect_h, 1),
            "thresholds": {"pareto": pareto, "min_tickets": min_tickets, "min_concentration": min_conc, "max_reopen": max_reopen},
            "ranked": ranked, "tail": [r for r in rows if not r["ranked"]]}


def render(res):
    out = [f"Deflection finder: {res['verdict']}  ({res['tickets']} tickets, {res['reasons']} reasons, {res['workload_h']}h handle time)", ""]
    for r in res["ranked"]:
        wl = f"{r['workload_h']}h" if r["workload_h"] is not None else "n/a"
        out.append(f"  {r['action']:15s} {r['reason'][:32]:32s} {r['tickets']:>5d} ({r['share']:.0%}, cum {r['cumulative']:.0%})  {wl:>7s}  {r['why']}")
    out.append("")
    out.append(f"Upper bound on hours DEFLECT topics take today: {res['deflect_upper_bound_h']}h. "
               "Measure what self-service actually resolves after launch before claiming savings.")
    if res["tail"]:
        out.append(f"Not ranked (outside the Pareto head or too few tickets): {len(res['tail'])} reasons")
    return "\n".join(out)


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0], epilog="Exit codes: 0 no candidates, 2 candidates, 3 bad input.")
    ap.add_argument("--tickets", help="tickets CSV (id, topic or subject [, macro, handle_time_min, reopened, csat])")
    ap.add_argument("--pareto", type=float, default=0.8, help="rank reasons inside this cumulative share (default 0.8)")
    ap.add_argument("--min-tickets", type=int, default=20, help="minimum tickets for a reason to be ranked (default 20)")
    ap.add_argument("--min-concentration", type=float, default=0.7, help="top-macro share for DEFLECT (default 0.7)")
    ap.add_argument("--max-reopen", type=float, default=0.15, help="reopen rate at or above which a reason is FIX_ROOT_CAUSE (default 0.15)")
    ap.add_argument("--sample", action="store_true", help="run on a built-in ticket set")
    ap.add_argument("--output", "--format", choices=["text", "json"], default="text")
    a = ap.parse_args(argv)
    try:
        if a.sample:
            text = build_sample()
        elif a.tickets:
            with open(a.tickets, encoding="utf-8-sig") as fh:
                text = fh.read()
        else:
            raise ValueError("give --tickets FILE or --sample")
        for v in (a.pareto, a.min_concentration, a.max_reopen):
            if not 0 < v <= 1:
                raise ValueError("--pareto, --min-concentration and --max-reopen must be in (0, 1]")
        res = analyse(text, a.pareto, a.min_tickets, a.min_concentration, a.max_reopen)
    except (OSError, ValueError) as exc:
        print(f"error: {exc}", file=sys.stderr)
        return EXIT["BAD_INPUT"]
    print(json.dumps(res, indent=2) if a.output == "json" else render(res))
    return EXIT[res["verdict"]]


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/sla_check.py (inlined — save as sla_check.py to run)

```python
#!/usr/bin/env python3
"""Support SLA attainment, breach risk and backlog health from a ticket export.

Input: a tickets CSV from any helpdesk, with columns
  id, priority, created_at, first_response_at, resolved_at
and optionally reopened (0/1), channel. Timestamps are ISO 8601; blank means
"not yet". A policy JSON gives per-priority targets in hours and the clock
they run on (business or calendar hours):

  {"timezone_offset": "+01:00",
   "business_hours": {"days": [0,1,2,3,4], "start": "09:00", "end": "17:00", "holidays": ["2026-12-25"]},
   "targets": {"urgent": {"first_response_h": 1, "resolution_h": 8, "clock": "calendar"},
               "normal": {"first_response_h": 8, "resolution_h": 40, "clock": "business"}}}

Reports per priority: first-response and resolution attainment, median and
90th percentile, open tickets already breached or due within --risk-hours,
backlog age buckets and reopen rate. A ticket that was resolved and reopened
counts as a resolution breach if --reopen-breaches is set, because the
customer's problem was not solved in time.

Exit codes: 0 all targets met and nothing at risk, 2 attainment below
--target or tickets at risk, 3 bad input, 4 open tickets already breached.
Deterministic (pass --now for a fixed clock), stdlib only, no network.
"""
import argparse
import csv
import datetime as dt
import io
import json
import statistics
import sys
from collections import defaultdict

EXIT = {"OK": 0, "AT_RISK": 2, "BAD_INPUT": 3, "BREACHED": 4}

SAMPLE_POLICY = {
    "timezone_offset": "+01:00",
    "business_hours": {"days": [0, 1, 2, 3, 4], "start": "09:00", "end": "17:00", "holidays": ["2026-11-11"]},
    "targets": {
        "urgent": {"first_response_h": 1, "resolution_h": 8, "clock": "calendar"},
        "high": {"first_response_h": 4, "resolution_h": 16, "clock": "business"},
        "normal": {"first_response_h": 8, "resolution_h": 40, "clock": "business"},
    },
}
SAMPLE_TICKETS = """id,priority,created_at,first_response_at,resolved_at,reopened,channel
T-101,urgent,2026-11-13T22:10:00+01:00,2026-11-13T22:40:00+01:00,2026-11-14T04:05:00+01:00,0,chat
T-102,urgent,2026-11-14T10:00:00+01:00,2026-11-14T11:25:00+01:00,2026-11-14T15:00:00+01:00,0,phone
T-103,high,2026-11-13T16:30:00+01:00,2026-11-16T09:45:00+01:00,2026-11-16T15:00:00+01:00,0,email
T-104,high,2026-11-14T09:05:00+01:00,2026-11-14T10:00:00+01:00,,0,email
T-105,normal,2026-11-10T14:00:00+01:00,2026-11-12T10:00:00+01:00,2026-11-14T12:00:00+01:00,1,email
T-106,normal,2026-11-12T09:30:00+01:00,2026-11-12T13:00:00+01:00,2026-11-13T11:00:00+01:00,0,email
T-107,normal,2026-11-16T15:00:00+01:00,,,0,email
T-108,normal,2026-11-09T11:00:00+01:00,2026-11-09T12:00:00+01:00,,0,email
T-109,high,2026-11-16T14:00:00+01:00,,,0,chat
"""
SAMPLE_NOW = "2026-11-17T11:00:00+01:00"


def parse_ts(raw, tz):
    raw = (raw or "").strip()
    if not raw:
        return None
    if raw.endswith("Z"):
        raw = raw[:-1] + "+00:00"
    t = dt.datetime.fromisoformat(raw)
    if t.tzinfo is None:
        t = t.replace(tzinfo=tz)
    return t.astimezone(tz)


def parse_offset(s):
    sign = -1 if s.startswith("-") else 1
    h, m = s.lstrip("+-").split(":")
    return dt.timezone(sign * dt.timedelta(hours=int(h), minutes=int(m)))


class Clock:
    def __init__(self, policy):
        bh = policy.get("business_hours") or {}
        self.days = set(bh.get("days", [0, 1, 2, 3, 4]))
        self.start = dt.time.fromisoformat(bh.get("start", "09:00"))
        self.end = dt.time.fromisoformat(bh.get("end", "17:00"))
        if self.end <= self.start:
            raise ValueError("business_hours end must be after start (overnight shifts: use the calendar clock)")
        self.holidays = {dt.date.fromisoformat(d) for d in bh.get("holidays", [])}

    def business_hours(self, a, b):
        """Business hours between datetimes a <= b (same tz)."""
        if b <= a:
            return 0.0
        total = 0.0
        d = a.date()
        while d <= b.date():
            if d.weekday() in self.days and d not in self.holidays:
                ws = dt.datetime.combine(d, self.start, a.tzinfo)
                we = dt.datetime.combine(d, self.end, a.tzinfo)
                lo, hi = max(a, ws), min(b, we)
                if hi > lo:
                    total += (hi - lo).total_seconds() / 3600
            d += dt.timedelta(days=1)
        return total

    def elapsed(self, a, b, clock):
        return self.business_hours(a, b) if clock == "business" else max(0.0, (b - a).total_seconds() / 3600)


def pct(xs, q):
    if not xs:
        return None
    xs = sorted(xs)
    k = (len(xs) - 1) * q
    lo, hi = int(k), min(int(k) + 1, len(xs) - 1)
    return round(xs[lo] + (xs[hi] - xs[lo]) * (k - lo), 2)


def analyse(text, policy, now, target, risk_h, reopen_breaches):
    tz = parse_offset(policy.get("timezone_offset", "+00:00"))
    clock = Clock(policy)
    targets = policy.get("targets") or {}
    if not targets:
        raise ValueError("policy has no targets")
    for p, t in targets.items():
        if t.get("clock", "business") not in ("business", "calendar"):
            raise ValueError(f"targets.{p}.clock must be business or calendar")
    rdr = csv.DictReader(io.StringIO(text))
    need = {"id", "priority", "created_at", "first_response_at", "resolved_at"}
    if not rdr.fieldnames or not need <= set(rdr.fieldnames):
        raise ValueError("tickets CSV needs columns: " + ", ".join(sorted(need)))
    now = now.astimezone(tz)
    stats = defaultdict(lambda: {"n": 0, "frt": [], "frt_met": 0, "frt_n": 0, "res": [], "res_met": 0, "res_n": 0, "reopened": 0})
    breached, at_risk, unknown = [], [], set()
    ages = {"<1d": 0, "1-3d": 0, "3-7d": 0, ">7d": 0}
    for i, r in enumerate(rdr, 2):
        pr = (r["priority"] or "").strip().lower()
        if pr not in targets:
            unknown.add(pr or "(blank)")
            continue
        t = targets[pr]
        ck = t.get("clock", "business")
        try:
            c = parse_ts(r["created_at"], tz)
            f = parse_ts(r["first_response_at"], tz)
            z = parse_ts(r["resolved_at"], tz)
        except ValueError as exc:
            raise ValueError(f"row {i} ({r['id']}): {exc}")
        if c is None:
            raise ValueError(f"row {i} ({r['id']}): created_at is empty")
        for label, x in (("first_response_at", f), ("resolved_at", z)):
            if x is not None and x < c:
                raise ValueError(f"row {i} ({r['id']}): {label} is before created_at")
        s = stats[pr]
        s["n"] += 1
        reopened = (r.get("reopened") or "0").strip() in ("1", "true", "yes")
        s["reopened"] += reopened
        for kind, end, goal in (("frt", f, t["first_response_h"]), ("res", z, t["resolution_h"])):
            if end is not None:
                e = clock.elapsed(c, end, ck)
                s[kind].append(e)
                s[kind + "_n"] += 1
                met = e <= goal and not (kind == "res" and reopened and reopen_breaches)
                s[kind + "_met"] += met
            else:
                e = clock.elapsed(c, now, ck)
                left = goal - e
                item = {"id": r["id"], "priority": pr, "stage": "first response" if kind == "frt" else "resolution",
                        "elapsed_h": round(e, 2), "target_h": goal, "clock": ck}
                if left < 0:
                    s[kind + "_n"] += 1  # counts as missed already
                    breached.append(item)
                elif left <= risk_h:
                    item["hours_left"] = round(left, 2)
                    at_risk.append(item)
        if z is None:
            age_d = (now - c).total_seconds() / 86400
            ages["<1d" if age_d < 1 else "1-3d" if age_d < 3 else "3-7d" if age_d < 7 else ">7d"] += 1
    if not stats:
        raise ValueError("no tickets with a priority named in the policy" + (f" (found {sorted(unknown)})" if unknown else ""))
    per = {}
    below = []
    for pr, s in stats.items():
        frt_att = s["frt_met"] / s["frt_n"] if s["frt_n"] else None
        res_att = s["res_met"] / s["res_n"] if s["res_n"] else None
        per[pr] = {"tickets": s["n"], "clock": targets[pr].get("clock", "business"),
                   "first_response": {"target_h": targets[pr]["first_response_h"], "attainment": None if frt_att is None else round(frt_att, 3),
                                      "p50_h": pct(s["frt"], .5), "p90_h": pct(s["frt"], .9)},
                   "resolution": {"target_h": targets[pr]["resolution_h"], "attainment": None if res_att is None else round(res_att, 3),
                                  "p50_h": pct(s["res"], .5), "p90_h": pct(s["res"], .9)},
                   "reopen_rate": round(s["reopened"] / s["n"], 3)}
        for k, v in (("first response", frt_att), ("resolution", res_att)):
            if v is not None and v < target:
                below.append(f"{pr} {k} attainment {v:.0%} < {target:.0%}")
    verdict = "BREACHED" if breached else ("AT_RISK" if (below or at_risk) else "OK")
    return {"verdict": verdict, "now": now.isoformat(), "target_attainment": target, "per_priority": per,
            "below_target": below, "open_breached": breached,
            "open_at_risk": sorted(at_risk, key=lambda x: x["hours_left"]), "backlog_age": ages,
            "ignored_priorities": sorted(unknown)}


def render(res):
    out = [f"SLA check: {res['verdict']}  (as of {res['now']}, attainment target {res['target_attainment']:.0%})", ""]
    out.append(f"{'priority':10s} {'n':>4s} {'clock':9s} {'FRT att':>8s} {'FRT p90':>8s} {'RES att':>8s} {'RES p90':>8s} {'reopen':>7s}")
    for pr, p in res["per_priority"].items():
        f, r = p["first_response"], p["resolution"]
        fa = "n/a" if f["attainment"] is None else f"{f['attainment']:.0%}"
        ra = "n/a" if r["attainment"] is None else f"{r['attainment']:.0%}"
        out.append(f"{pr:10s} {p['tickets']:>4d} {p['clock']:9s} {fa:>8s} {str(f['p90_h']):>8s} {ra:>8s} {str(r['p90_h']):>8s} {p['reopen_rate']:>7.0%}")
    out.append("")
    for b in res["open_breached"]:
        out.append(f"[BREACHED] {b['id']} ({b['priority']}) {b['stage']}: {b['elapsed_h']}h of {b['target_h']}h {b['clock']}")
    for a in res["open_at_risk"]:
        out.append(f"[AT RISK] {a['id']} ({a['priority']}) {a['stage']}: {a['hours_left']}h left ({a['clock']})")
    for b in res["below_target"]:
        out.append(f"[BELOW TARGET] {b}")
    out.append("Backlog age: " + ", ".join(f"{k} {v}" for k, v in res["backlog_age"].items()))
    if res["ignored_priorities"]:
        out.append(f"Ignored (no target in policy): {', '.join(res['ignored_priorities'])}")
    return "\n".join(out)


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0], epilog="Exit codes: 0 ok, 2 at risk or below target, 3 bad input, 4 open tickets breached.")
    ap.add_argument("--tickets", help="tickets CSV")
    ap.add_argument("--policy", help="SLA policy JSON (targets and business hours)")
    ap.add_argument("--now", help="ISO timestamp to evaluate at (default: current time)")
    ap.add_argument("--target", type=float, default=0.9, help="attainment target, 0-1 (default 0.9)")
    ap.add_argument("--risk-hours", type=float, default=2.0, help="flag open tickets due within this many clock hours (default 2)")
    ap.add_argument("--reopen-breaches", action="store_true", help="count reopened tickets as resolution breaches")
    ap.add_argument("--sample", action="store_true", help="run on built-in tickets and policy")
    ap.add_argument("--output", "--format", choices=["text", "json"], default="text")
    a = ap.parse_args(argv)
    try:
        if a.sample:
            text, policy, now_raw = SAMPLE_TICKETS, SAMPLE_POLICY, a.now or SAMPLE_NOW
        else:
            if not (a.tickets and a.policy):
                raise ValueError("give --tickets and --policy, or --sample")
            with open(a.tickets, encoding="utf-8-sig") as fh:
                text = fh.read()
            with open(a.policy, encoding="utf-8") as fh:
                policy = json.load(fh)
            now_raw = a.now
        if not 0 < a.target <= 1:
            raise ValueError("--target must be in (0, 1]")
        tz = parse_offset(policy.get("timezone_offset", "+00:00"))
        now = parse_ts(now_raw, tz) if now_raw else dt.datetime.now(tz)
        res = analyse(text, policy, now, a.target, a.risk_hours, a.reopen_breaches)
    except (OSError, ValueError, KeyError, json.JSONDecodeError) as exc:
        print(f"error: {exc}", file=sys.stderr)
        return EXIT["BAD_INPUT"]
    print(json.dumps(res, indent=2) if a.output == "json" else render(res))
    return EXIT[res["verdict"]]


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/staffing_plan.py (inlined — save as staffing_plan.py to run)

```python
#!/usr/bin/env python3
"""How many support agents each interval needs, for live and async channels.

Live channels (phone, chat): Erlang C. Given arrivals per hour, average handle
time (AHT) and a service-level goal (e.g. 80% answered within 60 s), finds the
smallest number of agents on line that meets the goal without pushing
occupancy above --max-occupancy, then grosses it up for shrinkage (breaks,
training, meetings, absence) to the number to schedule.

Async channels (email, web form): workload. Agents = arrivals x AHT / 3600,
plus enough extra to drain any --backlog over the first --drain-hours rows
(one row = one hour), grossed up for shrinkage. Erlang C does not apply: an email does not abandon after 60 s.

Chat agents handling several sessions at once: pass --concurrency; AHT is then
divided by it, which is an approximation (concurrent chats are slower each).

Input: --arrivals and --aht for one interval, or --intervals CSV with columns
interval, arrivals (per hour) [, aht_s]. Optional column staffed is the number
of paid agents rostered for that hour (before shrinkage, the same basis as
"scheduled"), and the plan is compared with it.

Exit codes: 0 plan meets the goal (and the roster, if given), 2 roster short in
at least one interval, 3 bad input. Deterministic, stdlib only, no network.
"""
import argparse
import csv
import json
import math
import sys

EXIT = {"OK": 0, "SHORT": 2, "BAD_INPUT": 3}
SAMPLE = [  # interval, chats per hour, staffed
    ("08:00", 40, 6), ("09:00", 95, 11), ("10:00", 130, 14), ("11:00", 140, 14),
    ("12:00", 110, 10), ("13:00", 120, 12), ("14:00", 105, 12), ("15:00", 80, 9), ("16:00", 50, 7),
]


def erlang_c(agents, load):
    """Probability an arrival waits (Erlang C), computed via Erlang B for stability."""
    if agents <= load:
        return 1.0
    b = 1.0
    for k in range(1, agents + 1):
        b = load * b / (k + load * b)
    return agents * b / (agents - load * (1 - b))


def service_level(agents, load, aht_s, t_s):
    if agents <= load:
        return 0.0
    pw = erlang_c(agents, load)
    return 1 - pw * math.exp(-(agents - load) * t_s / aht_s)


def asa(agents, load, aht_s):
    if agents <= load:
        return math.inf
    return erlang_c(agents, load) * aht_s / (agents - load)


def live_agents(arrivals_h, aht_s, sl, t_s, max_occ):
    load = arrivals_h * aht_s / 3600.0
    if load == 0:
        return 0, load
    n = max(1, math.ceil(load))
    while True:
        if service_level(n, load, aht_s, t_s) >= sl and load / n <= max_occ:
            return n, load
        n += 1
        if n > 100000:
            raise ValueError("no feasible staffing; check inputs")


def plan(rows, mode, sl, t_s, shrink, max_occ, conc, backlog, drain_h, default_aht):
    out = []
    short = False
    # The backlog is extra work spread over the first --drain-hours rows (one row
    # = one hour), priced at the same effective handle time as new arrivals.
    per_drain = (backlog * default_aht / conc / 3600.0) / drain_h if backlog else 0.0
    drain_rows = math.ceil(drain_h)
    for idx, r in enumerate(rows):
        aht = r.get("aht_s") or default_aht
        eff_aht = aht / conc
        if mode == "live":
            n, load = live_agents(r["arrivals"], eff_aht, sl, t_s, max_occ)
            got_sl = service_level(n, load, eff_aht, t_s) if n else 1.0
            wait = asa(n, load, eff_aht) if n else 0.0
            item = {"interval": r["interval"], "arrivals_per_h": r["arrivals"], "erlangs": round(load, 2),
                    "on_line": n, "service_level": round(got_sl, 3), "asa_s": round(wait, 1),
                    "occupancy": round(load / n, 3) if n else 0.0}
        else:
            drain = per_drain if idx < drain_rows else 0.0
            if drain and idx == drain_rows - 1 and drain_h % 1:
                drain *= drain_h % 1
            work = r["arrivals"] * eff_aht / 3600.0 + drain
            n = math.ceil(work / max_occ) if work else 0
            item = {"interval": r["interval"], "arrivals_per_h": r["arrivals"], "work_hours_per_h": round(work, 2),
                    "on_line": n, "occupancy": round(work / n, 3) if n else 0.0}
        item["scheduled"] = math.ceil(n / (1 - shrink)) if n else 0
        if r.get("staffed") is not None:
            item["staffed"] = r["staffed"]
            item["gap"] = r["staffed"] - item["scheduled"]
            if item["gap"] < 0:
                short = True
        out.append(item)
    return out, short


def read_rows(path):
    with open(path, encoding="utf-8-sig") as fh:
        rdr = csv.DictReader(fh)
        if not rdr.fieldnames or not {"interval", "arrivals"} <= set(rdr.fieldnames):
            raise ValueError("--intervals CSV needs columns interval, arrivals [, aht_s, staffed]")
        rows = []
        for i, r in enumerate(rdr, 2):
            try:
                row = {"interval": r["interval"], "arrivals": float(r["arrivals"])}
                if (r.get("aht_s") or "").strip():
                    row["aht_s"] = float(r["aht_s"])
                if (r.get("staffed") or "").strip():
                    f = float(r["staffed"])
                    if not math.isfinite(f):
                        raise ValueError
                    row["staffed"] = int(f)
            except ValueError:
                raise ValueError(f"row {i}: non-numeric value")
            if not all(math.isfinite(v) for v in (row["arrivals"], row.get("aht_s", 1), row.get("staffed", 0))):
                raise ValueError(f"row {i}: values must be finite numbers")
            if row["arrivals"] < 0 or row.get("aht_s", 1) <= 0:
                raise ValueError(f"row {i}: arrivals must be >= 0 and aht_s > 0")
            rows.append(row)
    if not rows:
        raise ValueError("no intervals")
    return rows


def render(res):
    a = res["assumptions"]
    head = (f"Staffing plan ({res['mode']}): {res['verdict']}  - goal {a['service_level']:.0%} in {a['target_s']:g}s, "
            if res["mode"] == "live" else f"Staffing plan ({res['mode']}): {res['verdict']}  - ")
    out = [head + f"AHT {a['aht_s']:g}s, shrinkage {a['shrinkage']:.0%}, max occupancy {a['max_occupancy']:.0%}"
           + (f", concurrency {a['concurrency']:g}" if a["concurrency"] != 1 else ""), ""]
    for i in res["intervals"]:
        extra = f"SL {i['service_level']:.0%} ASA {i['asa_s']:.0f}s" if res["mode"] == "live" else f"work {i['work_hours_per_h']}h/h"
        roster = f"  staffed {i['staffed']} ({i['gap']:+d})" if "staffed" in i else ""
        out.append(f"  {i['interval']:>8s}  {i['arrivals_per_h']:>6g}/h  on line {i['on_line']:>3d}  schedule {i['scheduled']:>3d}  occ {i['occupancy']:.0%}  {extra}{roster}")
    out.append("")
    out.append(f"Peak to schedule: {max(i['scheduled'] for i in res['intervals'])}; agent-hours to schedule: {sum(i['scheduled'] for i in res['intervals'])} (one row = one hour)")
    return "\n".join(out)


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0], epilog="Exit codes: 0 plan ok, 2 roster short, 3 bad input.")
    ap.add_argument("--mode", choices=["live", "async"], default="live", help="live = phone/chat (Erlang C), async = email/form (workload)")
    ap.add_argument("--arrivals", type=float, help="contacts per hour (single interval)")
    ap.add_argument("--intervals", help="CSV: interval, arrivals per hour [, aht_s, staffed = paid agents rostered, before shrinkage]")
    ap.add_argument("--aht", type=float, help="average handle time in seconds (talk/chat + wrap-up)")
    ap.add_argument("--service-level", type=float, default=0.8, help="share answered within --target-s (live; default 0.8)")
    ap.add_argument("--target-s", type=float, default=60, help="answer-time target in seconds (live; default 60)")
    ap.add_argument("--shrinkage", type=float, default=0.3, help="share of paid time not on queue (default 0.3)")
    ap.add_argument("--max-occupancy", type=float, default=0.85, help="cap on time busy while on line (default 0.85)")
    ap.add_argument("--concurrency", type=float, default=1.0, help="simultaneous chats per agent (default 1)")
    ap.add_argument("--backlog", type=int, default=0, help="async: tickets already waiting")
    ap.add_argument("--drain-hours", type=float, default=8, help="async: hours to clear --backlog (default 8)")
    ap.add_argument("--sample", action="store_true", help="run a built-in chat day with a roster")
    ap.add_argument("--output", "--format", choices=["text", "json"], default="text")
    a = ap.parse_args(argv)
    try:
        if a.sample:
            rows = [{"interval": i, "arrivals": float(n), "staffed": s} for i, n, s in SAMPLE]
            aht, conc = a.aht or 420.0, a.concurrency if a.concurrency != 1 else 2.0
        else:
            if a.aht is None or not math.isfinite(a.aht) or a.aht <= 0:
                raise ValueError("--aht (seconds, > 0) is required")
            aht, conc = a.aht, a.concurrency
            if a.intervals:
                rows = read_rows(a.intervals)
            elif a.arrivals is not None and math.isfinite(a.arrivals) and a.arrivals >= 0:
                rows = [{"interval": "interval", "arrivals": a.arrivals}]
            else:
                raise ValueError("give --arrivals N or --intervals FILE (or --sample)")
        if not 0 < a.service_level < 1 or a.target_s <= 0:
            raise ValueError("--service-level must be in (0,1) and --target-s > 0")
        if not 0 <= a.shrinkage < 1 or not 0 < a.max_occupancy <= 1 or conc < 1 or a.drain_hours <= 0:
            raise ValueError("--shrinkage in [0,1), --max-occupancy in (0,1], --concurrency >= 1, --drain-hours > 0")
        intervals, short = plan(rows, a.mode, a.service_level, a.target_s, a.shrinkage, a.max_occupancy, conc, a.backlog, a.drain_hours, aht)
    except (OSError, ValueError) as exc:
        print(f"error: {exc}", file=sys.stderr)
        return EXIT["BAD_INPUT"]
    res = {"verdict": "SHORT" if short else "OK", "mode": a.mode,
           "assumptions": {"aht_s": aht, "service_level": a.service_level, "target_s": a.target_s, "shrinkage": a.shrinkage,
                           "max_occupancy": a.max_occupancy, "concurrency": conc},
           "intervals": intervals}
    print(json.dumps(res, indent=2) if a.output == "json" else render(res))
    return EXIT[res["verdict"]]


if __name__ == "__main__":
    sys.exit(main())
```
