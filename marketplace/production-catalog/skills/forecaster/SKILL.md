---
name: forecaster
description: >-
  Forecaster. Tells you what you'll close this month. Reads every open deal by stage, value and
  close date and gives three numbers: commit (contracts out), likely (each deal weighted by its
  stage's chance) and best case. Shows your real win rate and deal timing once you have history, and
  flags what makes the forecast wrong: past close dates, no close date, deals gone quiet. Use when
  the user says "forecast", "what will I close this month", "how's the month looking", or "win
  rate".
argument-hint: "[month YYYY-MM | rates | health]"
---

# forecaster

The Forecaster answers the question every owner asks on Monday: how much money is actually coming in
this month? It shows its working, so the number can be trusted or argued with.

`${CLAUDE_SKILL_DIR}` below is this skill's folder (where this SKILL.md lives). `forecast.py` is inlined in this file (see "## forecast.py (inlined — save as forecast.py to run)" below): save that block as `forecast.py` in this skill's folder first, then run the commands below against the saved file. The script reads and writes the pipeline file through the `pipeline` skill installed next to this one (`../pipeline/deals.py`).

```bash
python3 the `forecast.py` section below month --month 2026-11 --today 2026-10-29
python3 the `forecast.py` section below rates
python3 the `forecast.py` section below health --today 2026-10-29
```

## The three numbers

- **Commit:** deals at contract-sent with a close date this month. Say this number when someone asks
  what you will close.
- **Likely:** every open deal closing this month, times the chance for its stage.
- **Best case:** every open deal closing this month, if every one of them signs.

Stage chances to start with: lead 5%, contacted 10%, replied 20%, call-booked 30%, proposal 50%,
contract-sent 80%. Once there are 10 or more closed deals of the user's own, they are scaled to the user's
real win rate, and the output says so. An unsubscribe from a cold email is not counted as a lost sale.

## Steps, every Monday

1. `/record-keeper sync` first, so the board is current.
2. `forecast.py health`. Fix what it flags before forecasting: ask the user for a real close date on any
   deal without one, and move or close deals whose date has passed (`/pipeline move`).
3. `forecast.py month`. Read the three numbers, then the deals that matter most, biggest weighted first.
4. Say what would move the number: "Juniper's call on Tuesday is worth $1,436 of the likely number;
   prep it with /researcher."
5. `forecast.py rates` once a month: win rate and days to close.

## Example from the reel's board

For November 2026, on October 29: Commit $4,788 (Harbor Lane Dental, agreement out). Likely $6,474: Harbor
Lane $4,788 x 80%, Juniper Yoga Loft $4,788 x 30%, Bluebird Pet Spa $4,788 x 20%, Pine Street Fitness
$2,500 x 10%. Best case $16,864. Based on: standard stage chances (fewer than 10 closed deals of your own).
(Illustrative: the board is `../pipeline/pipeline.example.json`, every business in it is fictional.)

## What it never does

- Never calls a forecast a promise, and never hides what it is based on.
- Never changes a deal's value or close date by itself: it asks the user.

## Consent and truth

- Nothing is sent, booked or signed without the user's explicit yes for that exact message, invite or
  document. This skill only reads the board.
- Never invent a number, a result, a client or a deadline. Fill in only what is true and ask when
  something is missing.
- Forecasts are estimates, not financial advice.

## forecast.py (inlined — save as forecast.py to run)

The script the commands above call is inlined here verbatim — upstream `forecaster/forecast.py`, MIT, Jakeschincariol/closer-skill @ 0b0107690e202010710a59eb7d0b47d331255e59. Audited 28 Nov 2026 (see `audit-skrip-r5-r9.md` in the katalog-v8 log): standard library only; read-only — it prints a forecast from the pipeline file and writes nothing; no network, no subprocess, no credentials. BINDER ships skills as text only, so there is no separate `forecast.py` file: save the block below as `forecast.py` in this skill's folder first, then run the commands above against the saved file.

```python
#!/usr/bin/env python3
"""Tells you what you'll close this month. Standard library only.

  month    the forecast for one month: commit, likely (weighted) and best case, deal by deal
  rates    your real win rate from closed deals, and how long a deal takes to close
  health   deals that make the forecast wrong: past close dates, no close date, gone quiet

    python3 forecast.py month --month 2026-11 --today 2026-10-29
    python3 forecast.py rates
    python3 forecast.py health --today 2026-10-29

Commit = deals at contract-sent closing this month. Likely = every open deal closing this month,
times the chance for its stage. Best case = every open deal closing this month. With 10 or more
closed deals of your own, the stage chances are scaled to your real win rate. It is an estimate,
not a promise, and it says what it is based on.
"""

import argparse
import datetime
import importlib.util
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
STAGE_CHANCE = {"lead": 0.05, "contacted": 0.10, "replied": 0.20, "call-booked": 0.30, "proposal": 0.50,
                "contract-sent": 0.80, "won": 1.0, "lost": 0.0}
BASE_WIN = 0.25  # the win rate the stage chances above assume for a deal that reached a call
MIN_HISTORY = 10
QUIET_DAYS = 14


def _pipeline():
    path = os.path.join(HERE, "..", "pipeline", "deals.py")
    if not os.path.exists(path):
        sys.exit("The forecaster skill needs the pipeline skill next to it (../pipeline/deals.py).")
    spec = importlib.util.spec_from_file_location("closer_deals", path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


P = _pipeline()
D = datetime.date


def counted_closed(data):
    """Won and lost deals that count toward a win rate (an unsubscribe from cold email is not a lost sale)."""
    won = [d for d in data["deals"] if d["stage"] == "won"]
    lost = [d for d in data["deals"] if d["stage"] == "lost" and "unsubscribed" not in (d.get("lost_reason") or "")]
    return won, lost


def rates(data):
    won, lost = counted_closed(data)
    n = len(won) + len(lost)
    days = []
    for d in won:
        if d.get("created") and d.get("close_date"):
            days.append((D.fromisoformat(d["close_date"]) - D.fromisoformat(d["created"])).days)
    return {"won": len(won), "lost": len(lost), "win_rate": (len(won) / n) if n else None,
            "avg_days_to_close": round(sum(days) / len(days)) if days else None, "enough": n >= MIN_HISTORY}


def chances(data):
    r = rates(data)
    if not r["enough"]:
        return dict(STAGE_CHANCE), "standard stage chances (fewer than %d closed deals of your own)" % MIN_HISTORY
    scale = r["win_rate"] / BASE_WIN
    out = {k: (min(0.95, v * scale) if 0 < v < 1 else v) for k, v in STAGE_CHANCE.items()}
    return out, "stage chances scaled to your win rate of %d%% over %d closed deals" % (
        round(100 * r["win_rate"]), r["won"] + r["lost"])


def month_bounds(month):
    y, m = (int(x) for x in month.split("-"))
    start = D(y, m, 1)
    end = D(y + (m == 12), m % 12 + 1, 1) - datetime.timedelta(days=1)
    return start, end


def forecast(data, month, today):
    start, end = month_bounds(month)
    ch, basis = chances(data)
    rows, commit, likely, best = [], 0.0, 0.0, 0.0
    won_in_month = sum(d.get("value", 0) for d in data["deals"] if d["stage"] == "won" and d.get("close_date")
                       and start <= D.fromisoformat(d["close_date"]) <= end)
    for d in data["deals"]:
        if d["stage"] not in P.OPEN or not d.get("close_date"):
            continue
        close = D.fromisoformat(d["close_date"])
        if not start <= close <= end:
            continue
        v = d.get("value", 0)
        w = v * ch[d["stage"]]
        rows.append({"deal_id": d["id"], "title": d["title"], "stage": d["stage"], "value": v, "chance": ch[d["stage"]],
                     "weighted": w, "close": d["close_date"]})
        likely += w
        best += v
        if d["stage"] == "contract-sent":
            commit += v
    rows.sort(key=lambda r: -r["weighted"])
    return {"month": month, "won": won_in_month, "commit": commit, "likely": round(likely), "best": best,
            "rows": rows, "basis": basis}


def health(data, today):
    out = []
    for d in data["deals"]:
        if d["stage"] not in P.OPEN:
            continue
        if not d.get("close_date"):
            if P.STAGES.index(d["stage"]) >= P.STAGES.index("call-booked"):
                out.append((d["id"], "no close date, so it is in no month's forecast"))
        elif D.fromisoformat(d["close_date"]) < today:
            out.append((d["id"], "close date %s has passed: move it or close the deal" % d["close_date"]))
        quiet = (today - D.fromisoformat(P.last_touch(data, d))).days
        if quiet >= QUIET_DAYS and d["stage"] not in ("lead",):
            out.append((d["id"], "quiet for %d days" % quiet))
    return out


def main(argv=None):
    p = argparse.ArgumentParser(description="What you'll close this month.")
    p.add_argument("--file", default=P.DEFAULT_FILE)
    sub = p.add_subparsers(dest="cmd", required=True)
    s = sub.add_parser("month")
    s.add_argument("--month", help="YYYY-MM (default: this month)")
    s.add_argument("--today")
    sub.add_parser("rates")
    s = sub.add_parser("health")
    s.add_argument("--today")
    a = p.parse_args(argv)
    try:
        data = P.load(a.file)
        if a.cmd == "month":
            today = P.today_arg(a.today)
            f = forecast(data, a.month or today.strftime("%Y-%m"), today)
            print("%s forecast" % f["month"])
            print("  Won so far:  %s" % P.money(f["won"]))
            print("  Commit:      %s  (contracts out)" % P.money(f["commit"]))
            print("  Likely:      %s  (weighted)" % P.money(f["likely"]))
            print("  Best case:   %s  (everything closing this month)" % P.money(f["best"]))
            for r in f["rows"]:
                print("    %-30s %-13s %9s x %3d%% = %9s  close %s" % (
                    r["title"][:30], r["stage"], P.money(r["value"]), round(100 * r["chance"]),
                    P.money(r["weighted"]), r["close"]))
            print("  Based on: %s." % f["basis"])
        elif a.cmd == "rates":
            r = rates(data)
            if r["win_rate"] is None:
                print("No closed deals yet.")
            else:
                print("Won %d, lost %d: %d%% win rate.%s" % (r["won"], r["lost"], round(100 * r["win_rate"]),
                      "" if r["enough"] else " Too few to trust yet."))
            if r["avg_days_to_close"] is not None:
                print("A won deal takes %d days on average." % r["avg_days_to_close"])
        else:
            items = health(data, P.today_arg(a.today))
            for did, why in items:
                print("%-24s %s" % (did, why))
            if not items:
                print("Every open deal has a close date in the future and recent activity.")
    except (P.PipelineError, ValueError) as e:
        print(str(e), file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
```
