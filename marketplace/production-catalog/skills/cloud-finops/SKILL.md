---
name: cloud-finops
description: "Use for any cloud cost question on AWS, Azure or Google Cloud - a bill that jumped or one service that spiked (NAT gateway, egress, storage), cost anomaly alert thresholds, untagged or unallocated spend and tag cleanup for showback or chargeback, Savings Plans, Reserved Instances or committed use discounts (utilization, coverage, unused commitment, effective savings rate, whether to buy more), or whether cost per order or per customer got worse. Reads a FOCUS billing export with stdlib scripts."
argument-hint: "<focus_export.csv> [--required-tags team,env] [--units units.csv]"
license: MIT
metadata:
  version: 1.0.0
  build_pattern: "Three deterministic stdlib scripts over a FOCUS 1.x CSV (allocation coverage and tag hygiene, commitment utilization/coverage/ESR with a sizing floor, robust anomaly and unit-cost detector) with typed exit codes; definitions cited to the FOCUS v1.4 specification and the FinOps Foundation Framework and ESR working-group paper"
  distinct_from: "llm-cost-optimizer (LLM API token spend); procurement-optimizer (SaaS vendor spend); aws-solution-architect, azure-cloud-architect, gcp-cloud-architect (architecture design, not billing data); cfo-advisor (company finance)"
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined further down as a section with the same name — read that section when the text says to read the file. Nothing was removed; only the file references were rewritten to point at the sections. To run a command that names an inlined file, save that section to the same relative path first.

Inlined files:
- `references/anomalies_and_unit_economics.md`
- `references/commitments_and_esr.md`
- `references/focus_and_allocation.md`
- `assets/finops_review_template.md`
- `assets/focus_export.example.csv`
- `scripts/allocation_check.py`
- `scripts/commitment_check.py`
- `scripts/cost_anomaly.py`
- `scripts/focus_common.py`

Some scripts import sibling modules from this skill (focus_common) — save the scripts together in one folder before running them.

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.

- `hooks/hooks.json` — EXCLUDED: plugin/group hook harness (router manifest + shared router); BINDER has no Claude Code hook harness.
- `hooks/skill_router.py` — EXCLUDED: plugin/group hook harness (router manifest + shared router); BINDER has no Claude Code hook harness.
- `hooks/skill_routes.json` — EXCLUDED: plugin/group hook harness (router manifest + shared router); BINDER has no Claude Code hook harness.

References to other skills (paths starting with `../` or naming another skill) are left as written; they resolve to that skill's own staged file in the catalog.


# Cloud FinOps

> **Portability:** 3 stdlib Python scripts plus a shared loader. Input is a CSV you export; no cloud credentials, no API calls.
> **Definitions verified 2026-11-17** against FOCUS v1.4 and the FinOps Foundation.

A cloud bill answers "how much"; it rarely answers "whose", "was the discount
worth it" or "is this spike real". FOCUS, the open billing schema that AWS,
Azure and Google Cloud all export, makes the three questions computable the
same way on every provider. This skill computes them and refuses the common
shortcuts: allocating by BilledCost, measuring coverage in discounted dollars,
buying commitments while existing ones sit idle, and alerting on percentages
alone.

## Workflow

```bash
# 0 - Export FOCUS: AWS Data Exports (FOCUS 1.x), Azure Cost Management export (FOCUS), GCP BigQuery FOCUS view
# 1 - Who owns the spend?
python3 the `scripts/allocation_check.py` section below --input focus.csv --required-tags team,env,cost-center
# 2 - Are the commitments earning their keep? Should we buy more?
python3 the `scripts/commitment_check.py` section below --input focus.csv --eligible Compute
# 3 - What changed, and is it the business or the bill?
python3 the `scripts/cost_anomaly.py` section below --input focus.csv --units orders.csv
```

**Step 1** reports the share of EffectiveCost carrying every required tag,
the largest unallocated resources, and tag values that split one owner
(`Prod`/`prod`). Cost with no ResourceId (shared charges, unused commitment)
needs a split rule, not a tag.

**Step 2** computes utilization, coverage in on-demand equivalent (ListCost),
and the effective savings rate with unused commitment counted as negative
savings. It names under-used commitments, says "fix utilization first" when
coverage is low and commitments are idle, and gives the lowest daily uncovered
spend as the size a new commitment would keep fully used.

**Step 3** flags a group-day only when it beats a robust z-score (median and
MAD), a relative floor and a money floor together, and compares cost per
business unit between the two halves of the period. Under 14 days it refuses.

## Hard rules

- **EffectiveCost for ownership and trends; BilledCost only for the invoice.** Purchases are spread by EffectiveCost.
- **Never recommend a commitment purchase while utilization is under target.** Move workloads onto what is paid for first.
- **Size new commitments to the floor, not the average.** Above the floor is a growth bet; say it is one.
- **Thresholds and targets are policy.** State every default you used (`--target`, `--min-coverage`, `-k`, `--min-abs`).
- **A total that rises with the business is not an anomaly.** Check unit cost before calling a spike waste.
- **Read-only.** Never change tags, buy or exchange commitments, or delete resources; produce the recommendation and its numbers.

## Scripts

| Script | Role | Exit codes |
|---|---|---|
| the `scripts/allocation_check.py` section below | Allocation coverage, spend by category and account, unallocated resources, tag hygiene | 0 at target · 2 findings · 3 bad input |
| the `scripts/commitment_check.py` section below | Utilization, coverage, ESR, per-commitment waste, sizing floor | 0 healthy · 2 findings · 3 bad input |
| the `scripts/cost_anomaly.py` section below | Robust daily anomalies by service or account, unit-cost drift | 0 none · 2 findings · 3 bad input |

All support `--help`, `--sample` and `--output json`. the `scripts/focus_common.py` section below is the shared loader.

## References and assets

- the `references/focus_and_allocation.md` section below: FOCUS columns, EffectiveCost vs BilledCost, allocation and shared costs (7 sources)
- the `references/commitments_and_esr.md` section below: coverage, utilization, ESR formulas and the decisions they drive (6 sources)
- the `references/anomalies_and_unit_economics.md` section below: the detector, its defaults, unit cost (7 sources)
- the `assets/focus_export.example.csv` section below: 14-day FOCUS sample
- the `assets/finops_review_template.md` section below: monthly review write-up

## references/anomalies_and_unit_economics.md (inlined)

# Cost anomalies and unit economics

Verified 2026-11-17. 🟢 read on the primary page this session, 🟡 primary not re-read, 🔴 convention.

## What counts as an anomaly

🟢 The Framework defines Anomaly Management as detecting, identifying, alerting on and managing unexpected cost events, where an anomaly is spend that differs from normal historical or expected spend. Crawl teams find anomalies more than a week late through budget alerts; Walk teams have automated detection with context-relevant thresholds routed to the owning team. Its KPIs are mean time to detect, mean time to notify the owner, and how long anomalies stay unresolved. [1]

## The detector in `cost_anomaly.py`

Per group and day, against the previous `--window` days (default 14):

1. **Robust z-score.** Median and MAD (scaled by 1.4826 to estimate a standard deviation under normality) instead of mean and SD, so last week's spike does not hide this week's. [2][3]
2. **Relative floor** (`--min-rel`, default 30%) so a noisy service does not fire on every wobble.
3. **Money floor** (`--min-abs`, default 50 in billing currency) so a service that went from 0.40 to 1.20 does not page anyone.

All three must hold. Defaults are judgement calls (🔴): tighten `-k` for steady services, loosen for batch workloads with weekly cycles, and set `--min-abs` to the amount worth an engineer's hour. Fewer than 14 days is refused: there is no baseline.

Weekly seasonality (weekday vs weekend) is absorbed by a 14-day window only partly; for strongly weekly services compare like weekdays or use the provider's detector, which models seasonality (AWS Cost Anomaly Detection, Azure anomaly alerts). 🟡 [4][5]

## Unit economics

🟡 The Framework's Unit Economics capability ties cloud cost to a business output (cost per order, per active user, per transaction) so growth in total spend can be judged against growth in the business. [6] `--units` takes a daily `date,units` file and compares cost per unit between the two halves of the period; a rising unit cost is a finding even when no single day is anomalous.

Pick a unit the business already reports, that cloud cost actually scales with, and that the owning team can move. 🔴 [7]

## Sources

1. FinOps Foundation, "Anomaly Management" FinOps Framework capability, finops.org/framework/capabilities/anomaly-management/
2. P. J. Rousseeuw & C. Croux, "Alternatives to the Median Absolute Deviation", Journal of the American Statistical Association 88(424), 1993
3. B. Iglewicz & D. Hoaglin, *How to Detect and Handle Outliers*, ASQC Basic References in Quality Control vol. 16, 1993
4. AWS, "Detecting unusual spend with AWS Cost Anomaly Detection", docs.aws.amazon.com/cost-management/latest/userguide/manage-ad.html
5. Microsoft Learn, "Identify anomalies and unexpected changes in cost", learn.microsoft.com/azure/cost-management-billing/understand/analyze-unexpected-charges
6. FinOps Foundation, "Unit Economics" FinOps Framework capability, finops.org/framework/capabilities/unit-economics/
7. J.R. Storment & Mike Fuller, *Cloud FinOps*, 2nd ed., O'Reilly 2023, chapters on unit economics

## references/commitments_and_esr.md (inlined)

# Commitments, coverage and the effective savings rate

Verified 2026-11-17. 🟢 read on the primary page this session, 🟡 primary not re-read, 🔴 convention.

## Definitions the script uses

- 🟢 **Coverage:** "the percentage of eligible workloads that were covered by active commitments during the specified period". [1]
- 🟢 **Utilization:** "the percentage of active commitments utilized during the specified period". [1]
- 🟢 **Effective savings rate (ESR)** = savings / on-demand equivalent (ODE) spend; equivalently utilization × coverage × discount. The Foundation's worked example: 90% × 100% × 50% = 45%. [1]

FOCUS makes these computable: usage covered by a commitment has `CommitmentDiscountStatus = Used` and `PricingCategory = Committed`; capacity nobody used appears as `Unused` rows whose EffectiveCost is the waste. [2]

Formulas in `commitment_check.py`:

```
utilization = EffectiveCost(Used) / EffectiveCost(Used + Unused)
coverage    = ListCost(Used, eligible) / ListCost(eligible usage)
ESR         = (ListCost(eligible) - EffectiveCost(eligible) - EffectiveCost(Unused)) / ListCost(eligible)
```

Coverage uses ListCost because a covered hour is cheaper: measuring coverage in EffectiveCost understates it by the discount. ListCost equals the on-demand price for AWS, Azure and Google public pricing; for negotiated-rate accounts it is an approximation (🟡). ESR counts unused commitment as negative savings, which is the point: a 72% discount at 60% utilization can save less than a 40% discount at 100%.

## Decisions the numbers drive

1. **Utilization first.** Under-used commitments are sunk cost; buying more while one sits at 80% compounds the waste. The script reports `BUY_WHILE_WASTING` rather than a coverage gap in that case.
2. **Size to the floor.** The lowest daily uncovered eligible spend over the window is what a new commitment would cover every day. Above it you are betting on growth, which may be right, but say so. 🔴 (standard practice; see [3][4])
3. **Prefer flexible instruments when the floor moves.** Compute Savings Plans cover instance family, Region and some serverless; EC2 Instance Savings Plans and Standard RIs discount more but bind more. 🟡 [4][5]
4. **Commitment terms outlive architecture.** A 3-year term on a workload you plan to move to containers or ARM is a migration tax. 🔴

## Sources

1. FinOps Foundation working group, "How to Calculate Effective Savings Rate (ESR)", finops.org/wg/how-to-calculate-effective-savings-rate-esr/
2. FinOps Foundation, FOCUS v1.4 Appendix 8.2 "Examples: Commitment Discounts", focus.finops.org/docs/specification/v1-4/sections/appendix/commitment-discounts/
3. FinOps Foundation, "Rate Optimization" FinOps Framework capability, finops.org/framework/capabilities/rate-optimization/
4. AWS, Savings Plans User Guide, "What are Savings Plans?", docs.aws.amazon.com/savingsplans/latest/userguide/what-is-savings-plans.html
5. Google Cloud, "Committed use discounts", cloud.google.com/docs/cuds
6. Microsoft Learn, "What are Azure savings plans for compute?", learn.microsoft.com/azure/cost-management-billing/savings-plan/savings-plan-compute-overview

## references/focus_and_allocation.md (inlined)

# FOCUS exports and cost allocation

Verified 2026-11-17. 🟢 read on the primary page this session, 🟡 primary but not re-read, 🔴 practitioner convention.

## Why FOCUS

🟢 FOCUS (FinOps Open Cost and Usage Specification) is the FinOps Foundation's open schema for billing data; v1.4 is the current version and its Cost and Usage dataset has 65 columns (21 mandatory). [1] AWS (Data Exports), Microsoft (Cost Management exports) and Google Cloud (BigQuery FOCUS view) publish FOCUS-shaped exports, so one script works on all three. [2][3]

Columns the scripts use:

| Column | Level in v1.4 | Used for |
|---|---|---|
| BilledCost, EffectiveCost, ListCost, ContractedCost | Mandatory | invoice view, amortised view, on-demand equivalent |
| ChargeCategory (Usage, Purchase, Tax, Credit, Adjustment) | Mandatory | excluding tax, separating purchases |
| ChargePeriodStart, BillingCurrency | Mandatory | daily series, refusing mixed currencies |
| ServiceCategory, ServiceName | Mandatory | grouping |
| SubAccountName / SubAccountId | Conditional | account view |
| ResourceId | Conditional | naming unallocated resources |
| Tags | Conditional | allocation |
| PricingCategory, CommitmentDiscountId, CommitmentDiscountStatus | Conditional | commitments |

🟢 **Use EffectiveCost for allocation and trends.** On a commitment purchase row EffectiveCost is 0 and the cost is spread over the usage rows it covered; unused commitment appears as `Unused` rows that carry EffectiveCost and no resource. [4] BilledCost is the invoice view and puts a whole upfront purchase on one day.

## Allocation coverage

The script measures: EffectiveCost on rows carrying every required tag with a non-empty value, over all non-tax EffectiveCost.

🟢 The FinOps Framework's Allocation capability describes maturity qualitatively ("a significant portion" at Crawl, "a majority" at Walk, "consistently high levels" at Run) and gives **no numeric target**. [5] Figures like "80% at Walk, 90% at Run" circulate widely (🔴) but are not in the Framework text; the script's default `--target 0.9` is a policy choice, so state it as yours.

What coverage misses:
- **Shared costs** (support plans, networking, unused commitments) have no owner tag by nature. Allocate them with a split rule (proportional to direct cost, even, or fixed) agreed with finance, and report them separately. [5][6]
- **Case and spelling variants** (`Prod`, `prod`, `production`) count as tagged but split one owner into several in every report; the script flags them.
- **Tags apply forward only** on most providers: tagging today does not re-tag last month's rows. 🟡 [7]

## Sources

1. FinOps Foundation, FOCUS Specification v1.4, Cost and Usage dataset, focus.finops.org/docs/specification/v1-4/datasets/cost-and-usage/
2. Microsoft Learn, "FOCUS cost and usage details file schema", learn.microsoft.com/azure/cost-management-billing/dataset-schema/cost-usage-details-focus
3. Microsoft Learn, FinOps toolkit, "Validate FOCUS data", learn.microsoft.com/cloud-computing/finops/focus/validate
4. FinOps Foundation, FOCUS v1.4 Appendix 8.2 "Examples: Commitment Discounts", focus.finops.org/docs/specification/v1-4/sections/appendix/commitment-discounts/
5. FinOps Foundation, "Allocation" FinOps Framework capability, finops.org/framework/capabilities/allocation/
6. J.R. Storment & Mike Fuller, *Cloud FinOps*, 2nd ed., O'Reilly 2023, ch. on allocation and shared costs
7. AWS Billing User Guide, "Organizing and tracking costs using AWS cost allocation tags", docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/cost-alloc-tags.html

## assets/finops_review_template.md (inlined)

# Monthly cloud cost review

Period: ________  Currency: ____  Prepared by: ________  Export: FOCUS ____ from ________

## 1. Headline
- Total EffectiveCost: ______ (prior period ______, change ____%)
- Unit cost: ______ per ______ (prior ______)

## 2. Ownership (allocation_check.py)
- Coverage: ____% of allocatable spend; target ____% (our policy)
- Largest unallocated resources and their likely owners:
- Shared-cost split rule used:
- Tag hygiene fixes requested (owner, due):

## 3. Commitments (commitment_check.py)
- Utilization ____% · Coverage ____% · ESR ____%
- Under-used commitments and the plan to fill them:
- Purchase recommendation (only if utilization is at target): size ______ /day, term ____, instrument ____, growth assumption stated: yes / no

## 4. Anomalies (cost_anomaly.py)
| Date | Group | Excess | Cause | Owner | Resolved |
|---|---|---|---|---|---|

## 5. Decisions and owners

## assets/focus_export.example.csv (inlined)

```csv
ChargePeriodStart,BillingCurrency,ChargeCategory,ServiceCategory,ServiceName,SubAccountName,ResourceId,PricingCategory,CommitmentDiscountId,CommitmentDiscountStatus,ListCost,BilledCost,EffectiveCost,Tags
2026-10-01T00:00:00Z,USD,Usage,Compute,Amazon EC2,prod,i-0a1,Committed,arn:aws:savingsplans::111:savingsplan/sp-1,Used,72.0,0,46.8,"{""team"": ""checkout"", ""env"": ""prod"", ""cost-center"": ""CC-410""}"
2026-10-01T00:00:00Z,USD,Usage,Compute,Amazon EC2,prod,i-0b2,Standard,,,23.89,23.89,23.89,"{""team"": ""Checkout"", ""env"": ""Prod""}"
2026-10-01T00:00:00Z,USD,Usage,Databases,Amazon RDS,prod,db-main,Standard,,,303.02,303.02,303.02,"{""team"": ""checkout"", ""env"": ""prod"", ""cost-center"": ""CC-410""}"
2026-10-01T00:00:00Z,USD,Usage,Storage,Amazon S3,shared,logs-bucket,Standard,,,95.91,95.91,95.91,
2026-10-01T00:00:00Z,USD,Usage,Networking,Amazon VPC,prod,nat-0c3,Standard,,,38.58,38.58,38.58,
2026-10-01T00:00:00Z,USD,Purchase,Compute,Savings Plans for AWS Compute usage,prod,,Committed,arn:aws:savingsplans::111:savingsplan/sp-1,,0,655.2,0,
2026-10-02T00:00:00Z,USD,Usage,Compute,Amazon EC2,prod,i-0a1,Committed,arn:aws:savingsplans::111:savingsplan/sp-1,Used,72.0,0,46.8,"{""team"": ""checkout"", ""env"": ""prod"", ""cost-center"": ""CC-410""}"
2026-10-02T00:00:00Z,USD,Usage,Compute,Amazon EC2,prod,i-0b2,Standard,,,26.43,26.43,26.43,"{""team"": ""Checkout"", ""env"": ""Prod""}"
2026-10-02T00:00:00Z,USD,Usage,Databases,Amazon RDS,prod,db-main,Standard,,,307.31,307.31,307.31,"{""team"": ""checkout"", ""env"": ""prod"", ""cost-center"": ""CC-410""}"
2026-10-02T00:00:00Z,USD,Usage,Storage,Amazon S3,shared,logs-bucket,Standard,,,93.15,93.15,93.15,
2026-10-02T00:00:00Z,USD,Usage,Networking,Amazon VPC,prod,nat-0c3,Standard,,,42.06,42.06,42.06,
2026-10-03T00:00:00Z,USD,Usage,Compute,Amazon EC2,prod,i-0a1,Committed,arn:aws:savingsplans::111:savingsplan/sp-1,Used,56.0,0,36.4,"{""team"": ""checkout"", ""env"": ""prod"", ""cost-center"": ""CC-410""}"
2026-10-03T00:00:00Z,USD,Usage,Compute,Amazon EC2,prod,,Committed,arn:aws:savingsplans::111:savingsplan/sp-1,Unused,0,0,10.4,
2026-10-03T00:00:00Z,USD,Usage,Compute,Amazon EC2,prod,i-0b2,Standard,,,15.34,15.34,15.34,"{""team"": ""Checkout"", ""env"": ""Prod""}"
2026-10-03T00:00:00Z,USD,Usage,Databases,Amazon RDS,prod,db-main,Standard,,,231.17,231.17,231.17,"{""team"": ""checkout"", ""env"": ""prod"", ""cost-center"": ""CC-410""}"
2026-10-03T00:00:00Z,USD,Usage,Storage,Amazon S3,shared,logs-bucket,Standard,,,94.02,94.02,94.02,
2026-10-03T00:00:00Z,USD,Usage,Networking,Amazon VPC,prod,nat-0c3,Standard,,,38.73,38.73,38.73,
2026-10-04T00:00:00Z,USD,Usage,Compute,Amazon EC2,prod,i-0a1,Committed,arn:aws:savingsplans::111:savingsplan/sp-1,Used,56.0,0,36.4,"{""team"": ""checkout"", ""env"": ""prod"", ""cost-center"": ""CC-410""}"
2026-10-04T00:00:00Z,USD,Usage,Compute,Amazon EC2,prod,,Committed,arn:aws:savingsplans::111:savingsplan/sp-1,Unused,0,0,10.4,
2026-10-04T00:00:00Z,USD,Usage,Compute,Amazon EC2,prod,i-0b2,Standard,,,18.82,18.82,18.82,"{""team"": ""Checkout"", ""env"": ""Prod""}"
2026-10-04T00:00:00Z,USD,Usage,Databases,Amazon RDS,prod,db-main,Standard,,,239.04,239.04,239.04,"{""team"": ""checkout"", ""env"": ""prod"", ""cost-center"": ""CC-410""}"
2026-10-04T00:00:00Z,USD,Usage,Storage,Amazon S3,shared,logs-bucket,Standard,,,95.14,95.14,95.14,
2026-10-04T00:00:00Z,USD,Usage,Networking,Amazon VPC,prod,nat-0c3,Standard,,,39.79,39.79,39.79,
2026-10-05T00:00:00Z,USD,Usage,Compute,Amazon EC2,prod,i-0a1,Committed,arn:aws:savingsplans::111:savingsplan/sp-1,Used,72.0,0,46.8,"{""team"": ""checkout"", ""env"": ""prod"", ""cost-center"": ""CC-410""}"
2026-10-05T00:00:00Z,USD,Usage,Compute,Amazon EC2,prod,i-0b2,Standard,,,27.53,27.53,27.53,"{""team"": ""Checkout"", ""env"": ""Prod""}"
2026-10-05T00:00:00Z,USD,Usage,Databases,Amazon RDS,prod,db-main,Standard,,,318.95,318.95,318.95,"{""team"": ""checkout"", ""env"": ""prod"", ""cost-center"": ""CC-410""}"
2026-10-05T00:00:00Z,USD,Usage,Storage,Amazon S3,shared,logs-bucket,Standard,,,98.66,98.66,98.66,
2026-10-05T00:00:00Z,USD,Usage,Networking,Amazon VPC,prod,nat-0c3,Standard,,,41.17,41.17,41.17,
2026-10-06T00:00:00Z,USD,Usage,Compute,Amazon EC2,prod,i-0a1,Committed,arn:aws:savingsplans::111:savingsplan/sp-1,Used,72.0,0,46.8,"{""team"": ""checkout"", ""env"": ""prod"", ""cost-center"": ""CC-410""}"
2026-10-06T00:00:00Z,USD,Usage,Compute,Amazon EC2,prod,i-0b2,Standard,,,31.72,31.72,31.72,"{""team"": ""Checkout"", ""env"": ""Prod""}"
2026-10-06T00:00:00Z,USD,Usage,Databases,Amazon RDS,prod,db-main,Standard,,,300.93,300.93,300.93,"{""team"": ""checkout"", ""env"": ""prod"", ""cost-center"": ""CC-410""}"
2026-10-06T00:00:00Z,USD,Usage,Storage,Amazon S3,shared,logs-bucket,Standard,,,101.15,101.15,101.15,
2026-10-06T00:00:00Z,USD,Usage,Networking,Amazon VPC,prod,nat-0c3,Standard,,,40.32,40.32,40.32,
2026-10-07T00:00:00Z,USD,Usage,Compute,Amazon EC2,prod,i-0a1,Committed,arn:aws:savingsplans::111:savingsplan/sp-1,Used,72.0,0,46.8,"{""team"": ""checkout"", ""env"": ""prod"", ""cost-center"": ""CC-410""}"
2026-10-07T00:00:00Z,USD,Usage,Compute,Amazon EC2,prod,i-0b2,Standard,,,21.73,21.73,21.73,"{""team"": ""Checkout"", ""env"": ""Prod""}"
2026-10-07T00:00:00Z,USD,Usage,Databases,Amazon RDS,prod,db-main,Standard,,,302.36,302.36,302.36,"{""team"": ""checkout"", ""env"": ""prod"", ""cost-center"": ""CC-410""}"
2026-10-07T00:00:00Z,USD,Usage,Storage,Amazon S3,shared,logs-bucket,Standard,,,98.65,98.65,98.65,
2026-10-07T00:00:00Z,USD,Usage,Networking,Amazon VPC,prod,nat-0c3,Standard,,,44.53,44.53,44.53,
2026-10-08T00:00:00Z,USD,Usage,Compute,Amazon EC2,prod,i-0a1,Committed,arn:aws:savingsplans::111:savingsplan/sp-1,Used,72.0,0,46.8,"{""team"": ""checkout"", ""env"": ""prod"", ""cost-center"": ""CC-410""}"
2026-10-08T00:00:00Z,USD,Usage,Compute,Amazon EC2,prod,i-0b2,Standard,,,22.17,22.17,22.17,"{""team"": ""Checkout"", ""env"": ""Prod""}"
2026-10-08T00:00:00Z,USD,Usage,Databases,Amazon RDS,prod,db-main,Standard,,,311.63,311.63,311.63,"{""team"": ""checkout"", ""env"": ""prod"", ""cost-center"": ""CC-410""}"
2026-10-08T00:00:00Z,USD,Usage,Storage,Amazon S3,shared,logs-bucket,Standard,,,101.43,101.43,101.43,
2026-10-08T00:00:00Z,USD,Usage,Networking,Amazon VPC,prod,nat-0c3,Standard,,,40.98,40.98,40.98,
2026-10-09T00:00:00Z,USD,Usage,Compute,Amazon EC2,prod,i-0a1,Committed,arn:aws:savingsplans::111:savingsplan/sp-1,Used,72.0,0,46.8,"{""team"": ""checkout"", ""env"": ""prod"", ""cost-center"": ""CC-410""}"
2026-10-09T00:00:00Z,USD,Usage,Compute,Amazon EC2,prod,i-0b2,Standard,,,26.57,26.57,26.57,"{""team"": ""Checkout"", ""env"": ""Prod""}"
2026-10-09T00:00:00Z,USD,Usage,Databases,Amazon RDS,prod,db-main,Standard,,,301.26,301.26,301.26,"{""team"": ""checkout"", ""env"": ""prod"", ""cost-center"": ""CC-410""}"
2026-10-09T00:00:00Z,USD,Usage,Storage,Amazon S3,shared,logs-bucket,Standard,,,98.76,98.76,98.76,
2026-10-09T00:00:00Z,USD,Usage,Networking,Amazon VPC,prod,nat-0c3,Standard,,,39.65,39.65,39.65,
2026-10-10T00:00:00Z,USD,Usage,Compute,Amazon EC2,prod,i-0a1,Committed,arn:aws:savingsplans::111:savingsplan/sp-1,Used,56.0,0,36.4,"{""team"": ""checkout"", ""env"": ""prod"", ""cost-center"": ""CC-410""}"
2026-10-10T00:00:00Z,USD,Usage,Compute,Amazon EC2,prod,,Committed,arn:aws:savingsplans::111:savingsplan/sp-1,Unused,0,0,10.4,
2026-10-10T00:00:00Z,USD,Usage,Compute,Amazon EC2,prod,i-0b2,Standard,,,21.12,21.12,21.12,"{""team"": ""Checkout"", ""env"": ""Prod""}"
2026-10-10T00:00:00Z,USD,Usage,Databases,Amazon RDS,prod,db-main,Standard,,,231.05,231.05,231.05,"{""team"": ""checkout"", ""env"": ""prod"", ""cost-center"": ""CC-410""}"
2026-10-10T00:00:00Z,USD,Usage,Storage,Amazon S3,shared,logs-bucket,Standard,,,101.08,101.08,101.08,
2026-10-10T00:00:00Z,USD,Usage,Networking,Amazon VPC,prod,nat-0c3,Standard,,,42.68,42.68,42.68,
2026-10-11T00:00:00Z,USD,Usage,Compute,Amazon EC2,prod,i-0a1,Committed,arn:aws:savingsplans::111:savingsplan/sp-1,Used,56.0,0,36.4,"{""team"": ""checkout"", ""env"": ""prod"", ""cost-center"": ""CC-410""}"
2026-10-11T00:00:00Z,USD,Usage,Compute,Amazon EC2,prod,,Committed,arn:aws:savingsplans::111:savingsplan/sp-1,Unused,0,0,10.4,
2026-10-11T00:00:00Z,USD,Usage,Compute,Amazon EC2,prod,i-0b2,Standard,,,19.08,19.08,19.08,"{""team"": ""Checkout"", ""env"": ""Prod""}"
2026-10-11T00:00:00Z,USD,Usage,Databases,Amazon RDS,prod,db-main,Standard,,,228.5,228.5,228.5,"{""team"": ""checkout"", ""env"": ""prod"", ""cost-center"": ""CC-410""}"
2026-10-11T00:00:00Z,USD,Usage,Storage,Amazon S3,shared,logs-bucket,Standard,,,104.77,104.77,104.77,
2026-10-11T00:00:00Z,USD,Usage,Networking,Amazon VPC,prod,nat-0c3,Standard,,,43.59,43.59,43.59,
2026-10-12T00:00:00Z,USD,Usage,Compute,Amazon EC2,prod,i-0a1,Committed,arn:aws:savingsplans::111:savingsplan/sp-1,Used,72.0,0,46.8,"{""team"": ""checkout"", ""env"": ""prod"", ""cost-center"": ""CC-410""}"
2026-10-12T00:00:00Z,USD,Usage,Compute,Amazon EC2,prod,i-0b2,Standard,,,22.93,22.93,22.93,"{""team"": ""Checkout"", ""env"": ""Prod""}"
2026-10-12T00:00:00Z,USD,Usage,Databases,Amazon RDS,prod,db-main,Standard,,,311.49,311.49,311.49,"{""team"": ""checkout"", ""env"": ""prod"", ""cost-center"": ""CC-410""}"
2026-10-12T00:00:00Z,USD,Usage,Storage,Amazon S3,shared,logs-bucket,Standard,,,103.95,103.95,103.95,
2026-10-12T00:00:00Z,USD,Usage,Networking,Amazon VPC,prod,nat-0c3,Standard,,,45.0,45.0,45.0,
2026-10-13T00:00:00Z,USD,Usage,Compute,Amazon EC2,prod,i-0a1,Committed,arn:aws:savingsplans::111:savingsplan/sp-1,Used,72.0,0,46.8,"{""team"": ""checkout"", ""env"": ""prod"", ""cost-center"": ""CC-410""}"
2026-10-13T00:00:00Z,USD,Usage,Compute,Amazon EC2,prod,i-0b2,Standard,,,28.75,28.75,28.75,"{""team"": ""Checkout"", ""env"": ""Prod""}"
2026-10-13T00:00:00Z,USD,Usage,Databases,Amazon RDS,prod,db-main,Standard,,,305.76,305.76,305.76,"{""team"": ""checkout"", ""env"": ""prod"", ""cost-center"": ""CC-410""}"
2026-10-13T00:00:00Z,USD,Usage,Storage,Amazon S3,shared,logs-bucket,Standard,,,107.48,107.48,107.48,
2026-10-13T00:00:00Z,USD,Usage,Networking,Amazon VPC,prod,nat-0c3,Standard,,,38.94,38.94,38.94,
2026-10-14T00:00:00Z,USD,Usage,Compute,Amazon EC2,prod,i-0a1,Committed,arn:aws:savingsplans::111:savingsplan/sp-1,Used,72.0,0,46.8,"{""team"": ""checkout"", ""env"": ""prod"", ""cost-center"": ""CC-410""}"
2026-10-14T00:00:00Z,USD,Usage,Compute,Amazon EC2,prod,i-0b2,Standard,,,25.02,25.02,25.02,"{""team"": ""Checkout"", ""env"": ""Prod""}"
2026-10-14T00:00:00Z,USD,Usage,Databases,Amazon RDS,prod,db-main,Standard,,,315.14,315.14,315.14,"{""team"": ""checkout"", ""env"": ""prod"", ""cost-center"": ""CC-410""}"
2026-10-14T00:00:00Z,USD,Usage,Storage,Amazon S3,shared,logs-bucket,Standard,,,103.31,103.31,103.31,
2026-10-14T00:00:00Z,USD,Usage,Networking,Amazon VPC,prod,nat-0c3,Standard,,,41.91,41.91,41.91,
```

## scripts/allocation_check.py (inlined — save as allocation_check.py to run)

```python
#!/usr/bin/env python3
"""Measure how much cloud spend can be allocated to an owner, from a FOCUS export.

Allocation coverage = EffectiveCost of rows carrying every required tag with a
non-empty value / allocatable EffectiveCost (all rows except Tax). Reports
spend by service category and sub account, the largest unallocated resources,
and tag-value hygiene problems that split one owner into several (Prod vs prod).

Findings
  BELOW_TARGET     coverage below --target                                  FINDING
  CASE_VARIANTS    one tag key has values differing only in case/spacing    FINDING
  EMPTY_VALUE      tag present with an empty value (counts as untagged)     FINDING
  NO_RESOURCE_ID   unallocated cost on rows with no ResourceId (shared or
                   commitment waste): needs a split rule, not a tag         INFO

EffectiveCost is used, not BilledCost, so prepaid commitments are spread over
the usage they covered (FOCUS sets EffectiveCost to 0 on purchase rows).

Exit codes: 0 at or above target, 2 findings, 3 bad input.
Deterministic, stdlib only, no network.
"""
import argparse
import json
import os
import sys
from collections import defaultdict

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from focus_common import RULES_VERIFIED, load, read_input, sample_csv  # noqa: E402

EXIT = {"OK": 0, "FINDINGS": 2, "BAD_INPUT": 3}


def norm(v):
    return " ".join(v.lower().replace("_", "-").split())


def analyse(rows, required, target, top):
    allocatable = [r for r in rows if r.get("ChargeCategory") != "Tax"]
    total = sum(r["EffectiveCost"] for r in allocatable)
    if total <= 0:
        raise ValueError("allocatable EffectiveCost is zero; is this a FOCUS cost export?")
    tagged = 0.0
    by_cat, by_acct = defaultdict(float), defaultdict(float)
    untagged_res = defaultdict(float)
    no_res_cost = 0.0
    values = defaultdict(lambda: defaultdict(float))
    empty = defaultdict(float)
    for r in allocatable:
        c = r["EffectiveCost"]
        by_cat[r.get("ServiceCategory") or "(none)"] += c
        by_acct[r.get("SubAccountName") or r.get("SubAccountId") or "(none)"] += c
        tags = r["_tags"]
        for k, v in tags.items():
            if v.strip():
                values[k][v] += c
            else:
                empty[k] += c
        if all(tags.get(k, "").strip() for k in required):
            tagged += c
        else:
            rid = (r.get("ResourceId") or "").strip()
            if rid:
                untagged_res[(rid, r.get("ServiceName", ""))] += c
            else:
                no_res_cost += c
    cov = tagged / total
    findings = []
    if cov < target:
        findings.append({"code": "BELOW_TARGET", "message": f"allocation coverage {cov:.1%} < target {target:.0%}"})
    for k in sorted(values):
        groups = defaultdict(list)
        for v in values[k]:
            groups[norm(v)].append(v)
        for vs in groups.values():
            if len(vs) > 1:
                findings.append({"code": "CASE_VARIANTS", "message": f"tag '{k}' has {sorted(vs)}: one owner counted as {len(vs)}; normalise in the tag policy"})
    for k, c in sorted(empty.items()):
        if c > 0:
            findings.append({"code": "EMPTY_VALUE", "message": f"tag '{k}' present but empty on {c:,.2f} of cost"})
    info = []
    if no_res_cost > 0:
        info.append({"code": "NO_RESOURCE_ID", "message": f"{no_res_cost:,.2f} unallocated cost has no ResourceId (shared charges or unused commitment): allocate it by a split rule (proportional, even or fixed), not by tagging"})
    near = []
    lower_req = {k.lower(): k for k in required}
    for k in values:
        if k not in required and k.lower() in lower_req:
            near.append(f"'{k}' (required key is '{lower_req[k.lower()]}')")
    if near:
        findings.append({"code": "CASE_VARIANTS", "message": "tag key spelled differently from the required key: " + ", ".join(near)})
    return {
        "verdict": "OK" if not findings else "FINDINGS",
        "rules_verified": RULES_VERIFIED,
        "currency": rows[0].get("BillingCurrency"),
        "period": [str(min(r["_day"] for r in rows)), str(max(r["_day"] for r in rows))],
        "required_tags": required,
        "allocatable_effective_cost": round(total, 2),
        "allocated_effective_cost": round(tagged, 2),
        "coverage": round(cov, 4),
        "target": target,
        "by_service_category": {k: round(v, 2) for k, v in sorted(by_cat.items(), key=lambda x: -x[1])},
        "by_sub_account": {k: round(v, 2) for k, v in sorted(by_acct.items(), key=lambda x: -x[1])},
        "top_unallocated_resources": [{"resource": rid, "service": svc, "effective_cost": round(c, 2)}
                                      for (rid, svc), c in sorted(untagged_res.items(), key=lambda x: -x[1])[:top]],
        "findings": findings,
        "info": info,
    }


def render(res):
    cur = res["currency"]
    out = [f"Allocation check: {res['verdict']}  ({res['period'][0]} to {res['period'][1]}, {cur})",
           f"Coverage {res['coverage']:.1%} of {res['allocatable_effective_cost']:,.2f} allocatable EffectiveCost "
           f"carries all of {', '.join(res['required_tags'])} (target {res['target']:.0%})", "",
           "By service category:"]
    out += [f"  {k:20s} {v:>12,.2f}" for k, v in res["by_service_category"].items()]
    out.append("Largest unallocated resources:")
    out += [f"  {x['resource']:20s} {x['service']:24s} {x['effective_cost']:>12,.2f}" for x in res["top_unallocated_resources"]] or ["  none"]
    out.append("")
    out += [f"[FINDING] {f['code']}: {f['message']}" for f in res["findings"]]
    out += [f"[INFO] {f['code']}: {f['message']}" for f in res["info"]]
    return "\n".join(out)


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0], epilog="Exit codes: 0 at or above target, 2 findings, 3 bad input.")
    ap.add_argument("--input", help="FOCUS cost-and-usage CSV export")
    ap.add_argument("--required-tags", default="team,env,cost-center", help="comma-separated tag keys every row must carry (default team,env,cost-center)")
    ap.add_argument("--target", type=float, default=0.9, help="coverage target, 0-1 (default 0.9; set your own policy)")
    ap.add_argument("--top", type=int, default=10, help="unallocated resources to list (default 10)")
    ap.add_argument("--sample", action="store_true", help="run on a built-in synthetic export")
    ap.add_argument("--output", choices=["text", "json"], default="text")
    a = ap.parse_args(argv)
    try:
        if not 0 < a.target <= 1:
            raise ValueError("--target must be in (0, 1]")
        text = sample_csv() if a.sample else (read_input(a.input) if a.input else None)
        if text is None:
            raise ValueError("give --input FILE or --sample")
        required = [t.strip() for t in a.required_tags.split(",") if t.strip()]
        if not required:
            raise ValueError("--required-tags is empty")
        res = analyse(load(text), required, a.target, a.top)
    except (OSError, ValueError) as exc:
        print(f"error: {exc}", file=sys.stderr)
        return EXIT["BAD_INPUT"]
    print(json.dumps(res, indent=2) if a.output == "json" else render(res))
    return EXIT[res["verdict"]]


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/commitment_check.py (inlined — save as commitment_check.py to run)

```python
#!/usr/bin/env python3
"""Commitment discounts (Savings Plans, Reserved Instances, CUDs) from a FOCUS export.

Computes, per FinOps Foundation definitions:
  utilization  share of commitment cost that covered usage
               = EffectiveCost(Used) / EffectiveCost(Used + Unused)
  coverage     share of eligible usage covered by commitments, on-demand
               equivalent = ListCost(committed usage) / ListCost(eligible usage)
  ESR          effective savings rate = savings / on-demand equivalent spend
               = (ListCost(eligible usage) - EffectiveCost(eligible usage)
                  - EffectiveCost(Unused)) / ListCost(eligible usage)

ListCost stands in for the on-demand equivalent; that is exact where the
provider's list price is its on-demand price, and an approximation otherwise.
"Eligible" usage is usage in the --eligible service categories (default
Compute) plus any row that already carries a CommitmentDiscountId.

It also gives the steady floor of uncovered eligible usage (the lowest daily
on-demand spend in the window), which is the most that a new commitment could
cover every day. Sizing above that floor bets on growth; say so if you do it.

Findings
  LOW_UTILIZATION   a commitment below --min-utilization (wasted spend)     FINDING
  UNUSED_COST       total Unused EffectiveCost > 0                           FINDING
  COVERAGE_GAP      coverage below --min-coverage while utilization is at or
                    above --min-utilization (buy more only now)             FINDING
  BUY_WHILE_WASTING coverage gap AND low utilization: fix utilization first  FINDING

Exit codes: 0 healthy, 2 findings, 3 bad input.
Deterministic, stdlib only, no network.
"""
import argparse
import json
import os
import sys
from collections import defaultdict

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from focus_common import RULES_VERIFIED, load, read_input, sample_csv  # noqa: E402

EXIT = {"OK": 0, "FINDINGS": 2, "BAD_INPUT": 3}


def analyse(rows, eligible_cats, min_util, min_cov):
    if not any("CommitmentDiscountStatus" in r for r in rows):
        raise ValueError("no CommitmentDiscountStatus column: the provider export has no commitment data")
    usage = [r for r in rows if r.get("ChargeCategory") == "Usage"]
    used = [r for r in usage if (r.get("CommitmentDiscountStatus") or "") == "Used"]
    unused = [r for r in usage if (r.get("CommitmentDiscountStatus") or "") == "Unused"]
    per = defaultdict(lambda: {"used": 0.0, "unused": 0.0})
    for r in used:
        per[r.get("CommitmentDiscountId") or "(unnamed)"]["used"] += r["EffectiveCost"]
    for r in unused:
        per[r.get("CommitmentDiscountId") or "(unnamed)"]["unused"] += r["EffectiveCost"]
    used_c = sum(v["used"] for v in per.values())
    unused_c = sum(v["unused"] for v in per.values())
    util = used_c / (used_c + unused_c) if used_c + unused_c > 0 else None

    def eligible(r):
        return (r.get("ServiceCategory") in eligible_cats or (r.get("CommitmentDiscountId") or "").strip()) and r.get("CommitmentDiscountStatus") != "Unused"
    elig = [r for r in usage if eligible(r)]
    list_elig = sum(r["ListCost"] for r in elig)
    list_committed = sum(r["ListCost"] for r in elig if (r.get("CommitmentDiscountStatus") or "") == "Used")
    eff_elig = sum(r["EffectiveCost"] for r in elig)
    cov = list_committed / list_elig if list_elig > 0 else None
    esr = (list_elig - eff_elig - unused_c) / list_elig if list_elig > 0 else None

    daily_od = defaultdict(float)
    for r in elig:
        if (r.get("CommitmentDiscountStatus") or "") != "Used":
            daily_od[r["_day"]] += r["EffectiveCost"]
    days = sorted({r["_day"] for r in rows})
    floor = min(daily_od.get(d, 0.0) for d in days) if days else 0.0

    findings = []
    low = []
    for cid, v in sorted(per.items()):
        tot = v["used"] + v["unused"]
        u = v["used"] / tot if tot else None
        if u is not None and u < min_util:
            low.append(cid)
            findings.append({"code": "LOW_UTILIZATION", "message": f"{cid}: utilization {u:.1%} < {min_util:.0%}; {v['unused']:,.2f} unused"})
    if unused_c > 0:
        findings.append({"code": "UNUSED_COST", "message": f"{unused_c:,.2f} of commitment cost went unused in the period"})
    if cov is not None and cov < min_cov:
        if low:
            findings.append({"code": "BUY_WHILE_WASTING", "message": f"coverage {cov:.1%} < {min_cov:.0%} but commitments are under-used: move or reshape workloads onto the existing commitments before buying more"})
        else:
            findings.append({"code": "COVERAGE_GAP", "message": f"coverage {cov:.1%} < {min_cov:.0%}; uncovered eligible spend never fell below {floor:,.2f}/day in this window, which bounds a new commitment that would stay fully used"})
    return {
        "verdict": "OK" if not findings else "FINDINGS",
        "rules_verified": RULES_VERIFIED,
        "currency": rows[0].get("BillingCurrency"),
        "period": [str(days[0]), str(days[-1])],
        "eligible_service_categories": sorted(eligible_cats),
        "utilization": None if util is None else round(util, 4),
        "coverage": None if cov is None else round(cov, 4),
        "effective_savings_rate": None if esr is None else round(esr, 4),
        "on_demand_equivalent_eligible": round(list_elig, 2),
        "effective_cost_eligible": round(eff_elig, 2),
        "unused_commitment_cost": round(unused_c, 2),
        "uncovered_daily_floor": round(floor, 2),
        "commitments": {cid: {"used": round(v["used"], 2), "unused": round(v["unused"], 2),
                              "utilization": round(v["used"] / (v["used"] + v["unused"]), 4) if v["used"] + v["unused"] else None}
                        for cid, v in per.items()},
        "findings": findings,
    }


def pct(x):
    return "n/a" if x is None else f"{x:.1%}"


def render(res):
    out = [f"Commitment check: {res['verdict']}  ({res['period'][0]} to {res['period'][1]}, {res['currency']}; eligible = {', '.join(res['eligible_service_categories'])})",
           f"Utilization {pct(res['utilization'])} · Coverage {pct(res['coverage'])} · Effective savings rate {pct(res['effective_savings_rate'])}",
           f"On-demand equivalent {res['on_demand_equivalent_eligible']:,.2f}, paid {res['effective_cost_eligible']:,.2f} + unused {res['unused_commitment_cost']:,.2f}",
           f"Uncovered eligible spend floor: {res['uncovered_daily_floor']:,.2f}/day", ""]
    for cid, v in res["commitments"].items():
        out.append(f"  {cid}: used {v['used']:,.2f}, unused {v['unused']:,.2f}, utilization {pct(v['utilization'])}")
    out.append("")
    out += [f"[FINDING] {f['code']}: {f['message']}" for f in res["findings"]] or ["No findings."]
    return "\n".join(out)


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0], epilog="Exit codes: 0 healthy, 2 findings, 3 bad input.")
    ap.add_argument("--input", help="FOCUS cost-and-usage CSV export")
    ap.add_argument("--eligible", default="Compute", help="ServiceCategory values commitments can cover, comma-separated (default Compute)")
    ap.add_argument("--min-utilization", type=float, default=0.95, help="utilization floor per commitment (default 0.95)")
    ap.add_argument("--min-coverage", type=float, default=0.7, help="coverage target (default 0.7; your policy)")
    ap.add_argument("--sample", action="store_true", help="run on a built-in synthetic export")
    ap.add_argument("--output", choices=["text", "json"], default="text")
    a = ap.parse_args(argv)
    try:
        for v in (a.min_utilization, a.min_coverage):
            if not 0 <= v <= 1:
                raise ValueError("--min-utilization and --min-coverage must be in [0, 1]")
        text = sample_csv() if a.sample else (read_input(a.input) if a.input else None)
        if text is None:
            raise ValueError("give --input FILE or --sample")
        cats = {c.strip() for c in a.eligible.split(",") if c.strip()}
        res = analyse(load(text), cats, a.min_utilization, a.min_coverage)
    except (OSError, ValueError) as exc:
        print(f"error: {exc}", file=sys.stderr)
        return EXIT["BAD_INPUT"]
    print(json.dumps(res, indent=2) if a.output == "json" else render(res))
    return EXIT[res["verdict"]]


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/cost_anomaly.py (inlined — save as cost_anomaly.py to run)

```python
#!/usr/bin/env python3
"""Find cost anomalies and unit-cost drift in a FOCUS export.

For each group (ServiceName by default) and day, compares EffectiveCost with
the median of the previous --window days. A day is an anomaly when it is
above median + k * 1.4826 * MAD (a robust z-score, not swayed by earlier
spikes) AND at least --min-rel above the median AND at least --min-abs in
money. All three are needed: a z-score alone flags cents on a quiet service,
a percentage alone flags noise, a money floor alone misses small services
that tripled.

With --units (CSV: date,units, e.g. orders or active users per day) it also
reports cost per unit for the first and second half of the period, because a
total that grows with the business is not a problem and a unit cost that
grows is.

Findings
  ANOMALY          group-day above all three thresholds                     FINDING
  UNIT_COST_UP     cost per unit up more than --min-rel half over half     FINDING
  SHORT_HISTORY    fewer than --window days before the first judged day    INFO

Refuses (exit 3) with fewer than 14 days of data: there is no baseline.
Exit codes: 0 none, 2 findings, 3 bad input.
Deterministic, stdlib only, no network.
"""
import argparse
import csv
import datetime as dt
import io
import json
import os
import statistics
import sys
from collections import defaultdict

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from focus_common import RULES_VERIFIED, load, read_input, sample_csv  # noqa: E402

EXIT = {"OK": 0, "FINDINGS": 2, "BAD_INPUT": 3}
MIN_DAYS = 14


def series(rows, by):
    s = defaultdict(lambda: defaultdict(float))
    for r in rows:
        if r.get("ChargeCategory") == "Tax":
            continue
        s[r.get(by) or "(none)"][r["_day"]] += r["EffectiveCost"]
    return s


def analyse(rows, by, window, k, min_rel, min_abs, units):
    days = sorted({r["_day"] for r in rows})
    span = (days[-1] - days[0]).days + 1
    if span < MIN_DAYS:
        raise ValueError(f"only {span} days of data; need at least {MIN_DAYS} for a baseline")
    all_days = [days[0] + dt.timedelta(days=i) for i in range(span)]
    findings, info = [], []
    for grp, s in sorted(series(rows, by).items()):
        vals = [s.get(d, 0.0) for d in all_days]
        for i in range(max(7, 1), len(vals)):
            hist = vals[max(0, i - window):i]
            if len(hist) < 7:
                continue
            med = statistics.median(hist)
            mad = statistics.median([abs(x - med) for x in hist])
            thr = med + k * 1.4826 * mad
            v = vals[i]
            if v > thr and v >= med * (1 + min_rel) and v - med >= min_abs:
                z = (v - med) / (1.4826 * mad) if mad > 0 else float("inf")
                findings.append({"code": "ANOMALY", "group": grp, "date": str(all_days[i]),
                                 "cost": round(v, 2), "baseline_median": round(med, 2),
                                 "excess": round(v - med, 2), "robust_z": None if z == float("inf") else round(z, 1),
                                 "message": f"{grp} on {all_days[i]}: {v:,.2f} vs median {med:,.2f} (+{v - med:,.2f})"})
    if span < window + 7:
        info.append({"code": "SHORT_HISTORY", "message": f"{span} days of data; the first judged days use a baseline shorter than --window {window}"})
    unit = None
    if units:
        total = defaultdict(float)
        for r in rows:
            if r.get("ChargeCategory") != "Tax":
                total[r["_day"]] += r["EffectiveCost"]
        common = [d for d in all_days if units.get(d)]
        if len(common) < MIN_DAYS:
            raise ValueError(f"--units covers {len(common)} days of the period; need {MIN_DAYS}")
        half = len(common) // 2
        a, b = common[:half], common[half:]
        ua = sum(total[d] for d in a) / sum(units[d] for d in a)
        ub = sum(total[d] for d in b) / sum(units[d] for d in b)
        unit = {"first_half": round(ua, 6), "second_half": round(ub, 6), "change": round((ub - ua) / ua, 4) if ua else None}
        if ua and (ub - ua) / ua > min_rel:
            findings.append({"code": "UNIT_COST_UP", "message": f"cost per unit {ua:.4f} -> {ub:.4f} ({(ub - ua) / ua:+.1%}) half over half"})
    return {"verdict": "OK" if not findings else "FINDINGS", "rules_verified": RULES_VERIFIED,
            "currency": rows[0].get("BillingCurrency"), "period": [str(days[0]), str(days[-1])],
            "grouped_by": by, "thresholds": {"window": window, "k": k, "min_rel": min_rel, "min_abs": min_abs},
            "unit_cost": unit, "findings": findings, "info": info}


def load_units(path):
    with open(path, encoding="utf-8-sig") as fh:
        rdr = csv.DictReader(fh)
        if not rdr.fieldnames or not {"date", "units"} <= set(rdr.fieldnames):
            raise ValueError("--units CSV needs columns date,units")
        out = {}
        for r in rdr:
            out[dt.date.fromisoformat(r["date"][:10])] = float(r["units"])
        return out


def sample_units():
    start = dt.date(2026, 10, 1)
    return {start + dt.timedelta(days=i): 5200.0 - (i * 20 if i > 14 else 0) for i in range(28)}


def render(res):
    t = res["thresholds"]
    out = [f"Cost anomalies: {res['verdict']}  ({res['period'][0]} to {res['period'][1]}, {res['currency']}, by {res['grouped_by']})",
           f"Rule: above median of previous {t['window']} days + {t['k']} robust SD, and +{t['min_rel']:.0%}, and +{t['min_abs']:,.0f}", ""]
    for f in res["findings"]:
        out.append(f"[FINDING] {f['code']}: {f['message']}")
    if not res["findings"]:
        out.append("No anomalies.")
    if res["unit_cost"]:
        u = res["unit_cost"]
        out.append(f"Unit cost: {u['first_half']:.4f} -> {u['second_half']:.4f}")
    out += [f"[INFO] {i['code']}: {i['message']}" for i in res["info"]]
    return "\n".join(out)


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0], epilog="Exit codes: 0 none, 2 findings, 3 bad input.")
    ap.add_argument("--input", help="FOCUS cost-and-usage CSV export, daily granularity or finer")
    ap.add_argument("--by", default="ServiceName", help="column to group by (default ServiceName; e.g. SubAccountName)")
    ap.add_argument("--window", type=int, default=14, help="baseline days (default 14)")
    ap.add_argument("-k", type=float, default=3.0, help="robust SDs above the median (default 3)")
    ap.add_argument("--min-rel", type=float, default=0.3, help="minimum relative excess (default 0.3 = 30%%)")
    ap.add_argument("--min-abs", type=float, default=50.0, help="minimum excess in billing currency (default 50)")
    ap.add_argument("--units", help="CSV with date,units for unit cost (orders, users, requests)")
    ap.add_argument("--sample", action="store_true", help="run on a built-in synthetic export with one spike")
    ap.add_argument("--output", choices=["text", "json"], default="text")
    a = ap.parse_args(argv)
    try:
        if a.window < 7 or a.k <= 0 or a.min_rel < 0 or a.min_abs < 0:
            raise ValueError("--window >= 7, -k > 0, --min-rel and --min-abs >= 0")
        text = sample_csv() if a.sample else (read_input(a.input) if a.input else None)
        if text is None:
            raise ValueError("give --input FILE or --sample")
        units = sample_units() if a.sample else (load_units(a.units) if a.units else None)
        rows = load(text)
        if a.by not in rows[0]:
            raise ValueError(f"column {a.by} not in the export")
        res = analyse(rows, a.by, a.window, a.k, a.min_rel, a.min_abs, units)
    except (OSError, ValueError) as exc:
        print(f"error: {exc}", file=sys.stderr)
        return EXIT["BAD_INPUT"]
    print(json.dumps(res, indent=2) if a.output == "json" else render(res))
    return EXIT[res["verdict"]]


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/focus_common.py (inlined — save as focus_common.py to run)

```python
"""Shared FOCUS loading and the sample dataset for the cloud-finops scripts.

FOCUS (FinOps Open Cost and Usage Specification) is the open billing-data
format that AWS, Microsoft Azure, Google Cloud and Oracle Cloud export. Column
names follow FOCUS 1.x (verified against v1.4 on 2026-11-17). Stdlib only.
"""
import csv
import datetime as dt
import io
import json
import random

RULES_VERIFIED = "2026-11-17"
NEEDED = ["BilledCost", "EffectiveCost", "ListCost", "ChargeCategory", "ChargePeriodStart", "BillingCurrency"]


def num(v):
    v = (v or "").strip()
    if not v:
        return 0.0
    return float(v)


def parse_tags(raw):
    raw = (raw or "").strip()
    if not raw:
        return {}
    try:
        val = json.loads(raw)
    except json.JSONDecodeError:
        # tolerate key=value;key=value exports
        out = {}
        for part in raw.replace(",", ";").split(";"):
            if "=" in part:
                k, v = part.split("=", 1)
                out[k.strip()] = v.strip()
        return out
    return {str(k): ("" if v is None else str(v)) for k, v in val.items()} if isinstance(val, dict) else {}


def day(raw):
    raw = (raw or "").strip()
    if not raw:
        raise ValueError("empty ChargePeriodStart")
    return dt.date.fromisoformat(raw[:10])


def load(text, need=NEEDED):
    reader = csv.DictReader(io.StringIO(text))
    cols = reader.fieldnames or []
    missing = [c for c in need if c not in cols]
    if missing:
        raise ValueError("not a FOCUS export, missing column(s): " + ", ".join(missing))
    rows = []
    for i, r in enumerate(reader, 2):
        try:
            for c in ("BilledCost", "EffectiveCost", "ListCost", "ContractedCost"):
                if c in r:
                    r[c] = num(r[c])
            r["_day"] = day(r.get("ChargePeriodStart"))
        except ValueError as exc:
            raise ValueError(f"row {i}: {exc}")
        r["_tags"] = parse_tags(r.get("Tags"))
        rows.append(r)
    if not rows:
        raise ValueError("no rows")
    currencies = {r.get("BillingCurrency") for r in rows}
    if len(currencies) > 1:
        raise ValueError(f"mixed billing currencies {sorted(currencies)}; split the export per currency")
    return rows


def read_input(path):
    with open(path, encoding="utf-8-sig") as fh:
        return fh.read()


def sample_csv(days=28, seed=7, spike_day=24):
    """Deterministic synthetic FOCUS export: compute with a savings plan, storage, a database, untagged items and one spike."""
    rng = random.Random(seed)
    start = dt.date(2026, 10, 1)
    cols = ["ChargePeriodStart", "BillingCurrency", "ChargeCategory", "ServiceCategory", "ServiceName", "SubAccountName",
            "ResourceId", "PricingCategory", "CommitmentDiscountId", "CommitmentDiscountStatus",
            "ListCost", "BilledCost", "EffectiveCost", "Tags"]
    out = io.StringIO()
    w = csv.writer(out)
    w.writerow(cols)
    tags_ok = json.dumps({"team": "checkout", "env": "prod", "cost-center": "CC-410"})
    tags_case = json.dumps({"team": "Checkout", "env": "Prod"})
    sp = "arn:aws:savingsplans::111:savingsplan/sp-1"
    for d in range(days):
        date = (start + dt.timedelta(days=d)).isoformat() + "T00:00:00Z"
        weekend = (start + dt.timedelta(days=d)).weekday() >= 5
        load = 0.75 if weekend else 1.0
        # compute: 24 instance-hours/day; 18 covered by the savings plan on weekdays, fewer on weekends
        covered = 18 if not weekend else 14
        w.writerow([date, "USD", "Usage", "Compute", "Amazon EC2", "prod", "i-0a1", "Committed", sp, "Used",
                    round(covered * 4.0, 2), 0, round(covered * 2.6, 2), tags_ok])
        if covered < 18:
            w.writerow([date, "USD", "Usage", "Compute", "Amazon EC2", "prod", "", "Committed", sp, "Unused",
                        0, 0, round((18 - covered) * 2.6, 2), ""])
        od = round(rng.uniform(5, 8) * 4.0 * load, 2)
        w.writerow([date, "USD", "Usage", "Compute", "Amazon EC2", "prod", "i-0b2", "Standard", "", "", od, od, od, tags_case])
        db = round(310 * load + rng.uniform(-10, 10), 2)
        w.writerow([date, "USD", "Usage", "Databases", "Amazon RDS", "prod", "db-main", "Standard", "", "", db, db, db, tags_ok])
        st = round(95 + d * 0.8 + rng.uniform(-3, 3), 2)
        w.writerow([date, "USD", "Usage", "Storage", "Amazon S3", "shared", "logs-bucket", "Standard", "", "", st, st, st, ""])
        nat = round(42 + rng.uniform(-4, 4), 2)
        if d == spike_day:
            nat = round(nat * 6.5, 2)
        w.writerow([date, "USD", "Usage", "Networking", "Amazon VPC", "prod", "nat-0c3", "Standard", "", "", nat, nat, nat, ""])
        if d == 0:
            w.writerow([date, "USD", "Purchase", "Compute", "Savings Plans for AWS Compute usage", "prod", "", "Committed", sp, "",
                        0, round(18 * 2.6 * days, 2), 0, ""])
    return out.getvalue()
```
